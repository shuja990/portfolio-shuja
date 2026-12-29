/**
 * Turns every piece of knowledge into numbers (an embedding).
 * Run it after changing content/knowledge.ts:
 *
 *   GEMINI_API_KEY=... npm run embed
 */
import { writeFileSync } from "node:fs"
import { pieces } from "../content/knowledge.ts"

const DIMS = 256
const KEY = process.env.GEMINI_API_KEY
if (!KEY) throw new Error("GEMINI_API_KEY is not set")

const res = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/embeddings", {
  method: "POST",
  headers: { "content-type": "application/json", authorization: `Bearer ${KEY}` },
  body: JSON.stringify({ model: "gemini-embedding-001", dimensions: DIMS, input: pieces.map((p) => `${p.title}. ${p.text}`) }),
})
if (!res.ok) throw new Error(`${res.status} ${await res.text()}`)
const { data } = (await res.json()) as { data: { embedding: number[]; index?: number }[] }
if (data.length !== pieces.length) throw new Error("some pieces are missing")

const vectors = data.map(({ embedding }) => {
  const length = Math.hypot(...embedding)
  return embedding.map((x) => x / length)
})
const out = {
  dims: DIMS,
  ids: pieces.map((p) => p.id),
  // One byte per number is plenty for ranking and keeps the file small.
  vectors: vectors.map((v) => {
    const max = Math.max(...v.map(Math.abs))
    return Buffer.from(Int8Array.from(v, (x) => Math.round((x / max) * 127)).buffer).toString("base64")
  }),
}
writeFileSync(new URL("../content/vectors.json", import.meta.url), JSON.stringify(out))
console.log(`${pieces.length} pieces`)
