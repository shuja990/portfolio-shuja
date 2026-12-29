import type { MachineEvent } from "@/lib/events"

/** `price` is dollars for a million tokens in and out (December 2026). */
export type Model = { name: string; maker: string; from: "google" | "openrouter"; price: [number, number] }

const SERVICES = {
  google: { url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", key: () => process.env.GEMINI_API_KEY, extra: { reasoning_effort: "low" } },
  openrouter: { url: "https://openrouter.ai/api/v1/chat/completions", key: () => process.env.OPENROUTER_API_KEY, extra: { reasoning: { effort: "low", exclude: true } } },
}

/**
 * Tried in this order: three companies, so one of them being down does not stop
 * the machine. scripts/compare-models.mts shows how they were picked.
 */
const ALL: Model[] = [
  { name: "openai/gpt-6-luna", maker: "OpenAI", from: "openrouter", price: [0.1, 0.5] },
  { name: "anthropic/claude-haiku-5.5", maker: "Anthropic", from: "openrouter", price: [0.1, 0.5] },
  { name: "google/gemini-3.5-flash-lite", maker: "Google", from: "openrouter", price: [0.3, 2.5] },
]
/** Google's free plan. Slower and with small daily limits, but it cannot cost anything. */
const FREE: Model[] = [
  { name: "gemini-3.5-flash-lite", maker: "Google", from: "google", price: [0, 0] },
  { name: "gemini-3.1-flash-lite", maker: "Google", from: "google", price: [0, 0] },
  { name: "gemini-3-flash-preview", maker: "Google", from: "google", price: [0, 0] },
]
export const hasPaid = () => Boolean(process.env.OPENROUTER_API_KEY)
export const hasFree = () => Boolean(process.env.GEMINI_API_KEY)
/** With both keys the last backup does not depend on OpenRouter either. */
export const paidModels = () => (hasFree() ? [ALL[0], ALL[1], FREE[0]] : ALL)
export const freeModels = () => FREE

/** No single answer may be longer than this, thinking included. */
const MAX_TOKENS = 1000
/** If a model has not started by then, the next one starts too and the faster one wins. */
const PATIENCE_MS = 2500

export type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string }; extra_content?: unknown }
export type Message =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string }

type Chunk = {
  choices?: { delta?: { content?: string; tool_calls?: (Partial<ToolCall> & { index?: number })[] } }[]
  usage?: { prompt_tokens?: number; total_tokens?: number }
  error?: { message?: string }
}

async function* read(res: Response): AsyncGenerator<Chunk> {
  let rest = ""
  const decoder = new TextDecoder()
  for await (const bytes of res.body as unknown as AsyncIterable<Uint8Array>) {
    rest += decoder.decode(bytes, { stream: true })
    const lines = rest.split("\n")
    rest = lines.pop() ?? ""
    for (const line of lines) {
      if (line.startsWith("data: ") && !line.includes("[DONE]")) yield JSON.parse(line.slice(6)) as Chunk
    }
  }
}

type Started = { index: number; first: IteratorResult<Chunk>; chunks: AsyncGenerator<Chunk> }

/** Asks the first model, and brings in the others when it fails or is slow. */
export async function ask(
  messages: Message[],
  tools: unknown[],
  opts: { models: Model[]; firstIsOff?: boolean; signal: AbortSignal; send: (e: MachineEvent) => void },
): Promise<{ text: string; calls: ToolCall[]; tokens: { in: number; out: number }; usd: number }> {
  const began = Date.now()
  const list = opts.models
  const stops = list.map(() => new AbortController())
  const told = new Set<number>()
  const tell = (i: number, why: string) => {
    if (told.has(i)) return
    told.add(i)
    opts.send({ type: "model", name: list[i].name, maker: list[i].maker, ok: false, ms: Date.now() - began, why })
  }

  const start = async (i: number): Promise<Started> => {
    if (i === 0 && opts.firstIsOff) throw new Error("switched off by you")
    const service = SERVICES[list[i].from]
    const res = await fetch(service.url, {
      method: "POST",
      signal: AbortSignal.any([opts.signal, stops[i].signal]),
      headers: { "content-type": "application/json", authorization: `Bearer ${service.key()}` },
      body: JSON.stringify({
        model: list[i].name, messages, tools: tools.length ? tools : undefined,
        stream: true, stream_options: { include_usage: true }, temperature: 0.3, max_tokens: MAX_TOKENS, ...service.extra,
      }),
    })
    if (!res.ok) throw new Error(res.status === 429 ? "its free limit is used up" : res.status === 503 ? "too busy" : `error ${res.status}`)
    const chunks = read(res)
    const first = await chunks.next()
    if (first.done) throw new Error("no answer")
    return { index: i, first, chunks }
  }

  const running = new Map<number, Promise<Started | { index: number; failed: string }>>()
  let next = 0
  const launch = () => {
    const i = next++
    running.set(i, start(i).catch((e: unknown) => ({ index: i, failed: e instanceof Error ? e.message : "failed" })))
  }
  launch()
  let winner: Started | undefined
  while (!winner) {
    if (running.size === 0) throw new Error("no model answered")
    let timer: ReturnType<typeof setTimeout> | undefined
    const late = new Promise<"late">((ok) => { timer = setTimeout(() => ok("late"), next < list.length ? PATIENCE_MS : 20_000) })
    const result = await Promise.race([...running.values(), late])
    clearTimeout(timer)
    if (result === "late") {
      if (next >= list.length) throw new Error("no model answered in time")
      launch()
    } else if ("failed" in result) {
      running.delete(result.index)
      console.warn(`[ask] ${list[result.index].name}: ${result.failed}`)
      tell(result.index, result.failed)
      if (next < list.length && running.size === 0) launch()
    } else winner = result
  }
  // A model that was too slow may still charge for reading the question.
  const size = JSON.stringify(messages).length / 3 + 700
  let usd = 0
  for (const i of running.keys()) {
    if (i === winner.index) continue
    usd += (size * list[i].price[0] + 100 * list[i].price[1]) / 1e6
    if (i < winner.index) tell(i, "too slow to start")
    stops[i].abort()
  }
  opts.send({ type: "model", name: list[winner.index].name, maker: list[winner.index].maker, ok: true, ms: Date.now() - began })

  let text = ""
  let tokens = { in: 0, out: 0 }
  const calls: ToolCall[] = []
  const take = (chunk: Chunk) => {
    if (chunk.error) throw new Error(chunk.error.message ?? "the model stopped")
    if (chunk.usage) {
      const asked = chunk.usage.prompt_tokens ?? 0
      tokens = { in: asked, out: (chunk.usage.total_tokens ?? asked) - asked }
    }
    const delta = chunk.choices?.[0]?.delta
    if (delta?.content) {
      text += delta.content
      opts.send({ type: "text", text: delta.content })
    }
    for (const c of delta?.tool_calls ?? []) {
      const open = c.id ? undefined : calls[c.index ?? calls.length - 1]
      if (open) open.function.arguments += c.function?.arguments ?? ""
      else calls.push({ id: c.id ?? `call_${calls.length}`, type: "function", function: { name: c.function?.name ?? "", arguments: c.function?.arguments ?? "" }, ...(c.extra_content ? { extra_content: c.extra_content } : {}) })
    }
  }
  take(winner.first.value as Chunk)
  for await (const chunk of winner.chunks) take(chunk)
  const [priceIn, priceOut] = list[winner.index].price
  return { text, calls, tokens, usd: usd + (tokens.in * priceIn + tokens.out * priceOut) / 1e6 }
}
