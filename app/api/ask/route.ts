import type { Ask } from "@/lib/events"
import { runAgent } from "@/lib/server/agent"
import { check } from "@/lib/server/limit"
import { freeModels, hasFree, hasPaid, paidModels } from "@/lib/server/model"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 30

const MAX_QUESTION = 4000 // long enough for a pasted job ad

function parse(body: unknown): Ask | null {
  const b = body as Partial<Ask> | null
  if (!b || typeof b.question !== "string" || !b.question.trim()) return null
  const history = (Array.isArray(b.history) ? b.history : [])
    .slice(-2)
    .filter((t) => typeof t?.question === "string" && typeof t?.answer === "string" && t.answer)
    .map((t) => ({ question: t.question.slice(0, 600), answer: t.answer.slice(0, 1200) }))
  return { question: b.question.trim().slice(0, MAX_QUESTION), history, breaks: { model: b.breaks?.model === true, search: b.breaks?.search === true } }
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin")
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  if (!origin || !host || new URL(origin).host !== host) return Response.json({ error: "Only this site can ask." }, { status: 403 })

  const input = parse(await request.json().catch(() => null))
  if (!input) return Response.json({ error: "Type a question first." }, { status: 400 })

  const address = request.headers.get("x-real-ip") ?? "unknown" // set by Vercel, a visitor cannot change it
  const verdict = hasPaid() || hasFree() ? await check(address) : null
  const paid = verdict?.mode === "paid" && hasPaid()
  const models = paid ? paidModels() : verdict && verdict.mode !== "none" && hasFree() ? freeModels() : []
  const why = verdict?.mode === "none" && verdict.why === "fast" ? "fast" : "limit"

  const stop = new AbortController()
  const signal = AbortSignal.any([stop.signal, AbortSignal.timeout(28_000)])
  const encoder = new TextEncoder()
  const began = Date.now()
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: object) => {
        if (!stop.signal.aborted) controller.enqueue(encoder.encode(`${JSON.stringify({ ...event, t: Date.now() - began })}\n`))
      }
      let dollars = 0
      try {
        dollars = await runAgent(input, { models, why, left: verdict?.left ?? null, signal, send })
      } catch (error) {
        console.error("[ask]", error)
        send({ type: "off", why: "busy" })
      }
      if (verdict?.mode === "paid") await verdict.settle(paid ? dollars : 0)
      if (!stop.signal.aborted) controller.close()
    },
    cancel() { stop.abort() },
  })
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } })
}
