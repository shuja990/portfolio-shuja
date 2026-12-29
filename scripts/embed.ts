/**
 * Turns every piece of knowledge into numbers (an embedding) and works out
 * where its pin stands on the board. Run it after changing content/knowledge.ts:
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
const dot = (a: number[], b: number[]) => a.reduce((sum, x, i) => sum + x * b[i], 0)

// ---- Where the pins stand: similar pieces pull each other close ----
const n = vectors.length
const mean = vectors[0].map((_, d) => vectors.reduce((s, v) => s + v[d], 0) / n)
const centred = vectors.map((v) => v.map((x, d) => x - mean[d]))
const near = centred.map((a, i) =>
  centred
    .map((b, j) => ({ j, s: j === i ? -1 : dot(a, b) / (Math.hypot(...a) * Math.hypot(...b)) }))
    .sort((x, y) => y.s - x.s)
    .slice(0, 6),
)
let seed = 7
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const pos = vectors.map(() => {
  const a = random() * Math.PI * 2
  const r = Math.sqrt(random())
  return [Math.cos(a) * r, Math.sin(a) * r]
})
const GAP = 0.182
const STEPS = 6000
for (let step = 0; step < STEPS; step++) {
  const heat = 1 - step / STEPS
  for (let i = 0; i < n; i++) {
    for (const { j, s } of near[i]) {
      if (s <= 0) continue
      for (const axis of [0, 1]) {
        const pull = (pos[j][axis] - pos[i][axis]) * s * 0.05 * heat
        pos[i][axis] += pull
        pos[j][axis] -= pull
      }
    }
  }
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = pos[i][0] - pos[j][0]
      const dy = pos[i][1] - pos[j][1]
      const d = Math.hypot(dx, dy) || 1e-6
      const wanted = GAP * (1 + heat * 0.6)
      if (d < wanted) {
        const push = ((wanted - d) / d) * 0.5
        pos[i][0] += dx * push
        pos[i][1] += dy * push
        pos[j][0] -= dx * push
        pos[j][1] -= dy * push
      }
    }
    const r = Math.hypot(pos[i][0], pos[i][1])
    if (r > 1) {
      pos[i][0] /= r
      pos[i][1] /= r
    }
  }
}

// Spread the group over the whole round board without changing who stands next to whom.
const centre = [0, 1].map((axis) => pos.reduce((s, p) => s + p[axis], 0) / n)
const order = pos.map((p, i) => ({ i, a: Math.atan2(p[1] - centre[1], p[0] - centre[0]), r: Math.hypot(p[0] - centre[0], p[1] - centre[1]) })).sort((x, y) => x.r - y.r)
order.forEach(({ i, a }, rank) => {
  const r = Math.sqrt((rank + 0.5) / n)
  pos[i] = [Math.cos(a) * r, Math.sin(a) * r]
})
for (let step = 0; step < 800; step++) {
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = pos[i][0] - pos[j][0]
      const dy = pos[i][1] - pos[j][1]
      const d = Math.hypot(dx, dy) || 1e-6
      if (d >= 0.205) continue
      const push = ((0.205 - d) / d) * 0.25
      pos[i] = [pos[i][0] + dx * push, pos[i][1] + dy * push]
      pos[j] = [pos[j][0] - dx * push, pos[j][1] - dy * push]
    }
    const r = Math.hypot(pos[i][0], pos[i][1])
    if (r > 1) pos[i] = [pos[i][0] / r, pos[i][1] / r]
  }
}

const out = {
  dims: DIMS,
  ids: pieces.map((p) => p.id),
  pins: pos.map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]),
  // One byte per number is plenty for ranking and keeps the file small.
  vectors: vectors.map((v) => {
    const max = Math.max(...v.map(Math.abs))
    return Buffer.from(Int8Array.from(v, (x) => Math.round((x / max) * 127)).buffer).toString("base64")
  }),
}
writeFileSync(new URL("../content/vectors.json", import.meta.url), JSON.stringify(out))
let closest = 9
for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) closest = Math.min(closest, Math.hypot(pos[i][0] - pos[j][0], pos[i][1] - pos[j][1]))
console.log(`${n} pieces, closest pins ${closest.toFixed(3)} apart`)
