import { byId, pieces } from "@/content/knowledge"
import index from "@/content/vectors.json"

const unpacked = index.vectors.map((b64) => {
  const v = Float32Array.from(new Int8Array(Buffer.from(b64, "base64")))
  const length = Math.hypot(...v)
  return v.map((x) => x / length)
})

export type Found = { id: string; score: number }
/** Waiting longer than this for the search by meaning is worse than searching by words. */
export const SEARCH_LIMIT_MS = 1800

const STOP = new Set("a an and any are as at be been but by can could did do does for from good has have he her him his how i if in into is it its me my of on or our she shuja so tell that the their them there they this to use used was we were what when where which who why will with work worked would you your know experience".split(" "))
const stem = (w: string) => w.replace(/(ings?|ed|es|s)$/, "")
const words = (text: string) => (text.toLowerCase().match(/[a-z0-9.+#]{2,}/g) ?? []).map((w) => w.replace(/^\.+|\.+$/g, "")).filter((w) => w && !STOP.has(w)).map(stem)

const docs = pieces.map((p) => ({ id: p.id, title: new Set(words(p.title)), body: words(`${p.title} ${p.text}`) }))
const seenIn = new Map<string, number>()
for (const d of docs) for (const w of new Set(d.body)) seenIn.set(w, (seenIn.get(w) ?? 0) + 1)

/** Plain word matching (BM25). Needs no AI at all, so it always works. */
export function searchByWords(query: string, count: number): Found[] {
  const asked = [...new Set(words(query))]
  const average = docs.reduce((s, d) => s + d.body.length, 0) / docs.length
  const scored = docs.map((d) => {
    let score = 0
    for (const w of asked) {
      const times = d.body.filter((x) => x === w).length
      if (!times) continue
      const rare = Math.log(1 + docs.length / (seenIn.get(w) ?? 1))
      score += rare * ((times * 2.2) / (times + 1.2 * (0.25 + (0.75 * d.body.length) / average))) * (d.title.has(w) ? 1.6 : 1)
    }
    return { id: d.id, score }
  })
  const best = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, count)
  const top = best[0]?.score ?? 1
  return best.map((b) => ({ id: b.id, score: +(b.score / top).toFixed(3) }))
}

async function embed(query: string, signal: AbortSignal, paid: boolean): Promise<Float32Array> {
  // The same Google model through either service gives the same numbers.
  const viaOpenRouter = paid && Boolean(process.env.OPENROUTER_API_KEY)
  const url = viaOpenRouter ? "https://openrouter.ai/api/v1/embeddings" : "https://generativelanguage.googleapis.com/v1beta/openai/embeddings"
  const res = await fetch(url, {
    method: "POST",
    signal,
    headers: { "content-type": "application/json", authorization: `Bearer ${viaOpenRouter ? process.env.OPENROUTER_API_KEY : process.env.GEMINI_API_KEY}` },
    body: JSON.stringify({ model: viaOpenRouter ? "google/gemini-embedding-001" : "gemini-embedding-001", dimensions: index.dims, input: query }),
  })
  if (!res.ok) throw new Error(`search by meaning refused with ${res.status}`)
  const json = (await res.json()) as { data: { embedding: number[] }[] }
  const v = Float32Array.from(json.data[0].embedding)
  const length = Math.hypot(...v)
  return v.map((x) => x / length)
}

export async function search(query: string, count: number, opts: { ai: boolean; paid: boolean; slow?: boolean }) {
  const started = Date.now()
  if (!opts.ai) return { by: "words" as const, found: searchByWords(query, count), ms: Date.now() - started }
  try {
    const signal = AbortSignal.timeout(SEARCH_LIMIT_MS)
    // The "slow search" switch really makes it wait, and the time limit really cuts it off.
    if (opts.slow) await new Promise((_, no) => signal.addEventListener("abort", () => no(signal.reason)))
    const q = await embed(query, signal, opts.paid)
    const found = unpacked
      .map((v, i) => ({ id: index.ids[i], score: +v.reduce((s, x, d) => s + x * q[d], 0).toFixed(3) }))
      .filter((f) => byId.has(f.id))
      .sort((a, b) => b.score - a.score)
      .slice(0, count)
    return { by: "meaning" as const, found, ms: Date.now() - started }
  } catch (error) {
    const slow = error instanceof Error && error.name === "TimeoutError"
    if (!slow) console.warn("[ask] search:", error instanceof Error ? error.message : error)
    return {
      by: "words" as const,
      found: searchByWords(query, count),
      ms: Date.now() - started,
      why: slow ? "Search by meaning was too slow" : "Search by meaning did not answer",
    }
  }
}
