import { createHash } from "node:crypto"
import { getStore } from "@netlify/blobs"

/**
 * What stops this site from costing real money. Every number is a hard stop.
 * On top of this, the key itself should have a credit limit at OpenRouter.
 */
export const LIMITS = {
  perMinute: 4, // questions from one visitor
  perDay: 15, // questions from one visitor
  dollarsPerDay: 0.1, // everyone together
  dollarsPerMonth: 1.5, // everyone together
}
/** Held back before every answer and corrected to the real price afterwards. A normal answer costs about 0.0002. */
export const HOLD = 0.006

export type Verdict =
  | { mode: "paid"; left: number; settle: (dollars: number) => Promise<void> }
  | { mode: "free"; left: number }
  | { mode: "none"; left: number; why: "visitor" | "fast" }

type Counter = { minute: number; inMinute: number; day: number }
type Store = {
  getWithMetadata(key: string, o: { type: "json" }): Promise<{ data: unknown; etag?: string } | null>
  setJSON(key: string, value: unknown, o?: { onlyIfMatch?: string; onlyIfNew?: boolean }): Promise<{ modified: boolean }>
}

/** On a developer's machine there is no Netlify store, so the numbers live in memory. */
const memory = new Map<string, { data: unknown; etag: string }>()
const local: Store = {
  async getWithMetadata(key) {
    return structuredClone(memory.get(key)) ?? null
  },
  async setJSON(key, value, o = {}) {
    const now = memory.get(key)
    if ((o.onlyIfNew && now) || (o.onlyIfMatch && now?.etag !== o.onlyIfMatch)) return { modified: false }
    memory.set(key, { data: structuredClone(value), etag: String(Math.random()) })
    return { modified: true }
  },
}
function open(): Store {
  if (process.env.NODE_ENV !== "production" || process.env.LOCAL_LIMITS === "1") return local
  return getStore({ name: "limits", consistency: "strong" }) as unknown as Store
}

/**
 * Changes a stored number safely. When two answers finish at the same moment, one of
 * them sees that the number moved and tries again, so nothing is lost.
 */
function change<T>(store: Store, key: string, edit: (old: T | null) => T | null): Promise<boolean> {
  // Inside one server they also simply wait for each other.
  const turn = (queue.get(key) ?? Promise.resolve()).then(() => tryChange(store, key, edit))
  const settled = turn.then(() => {}, () => {})
  queue.set(key, settled)
  void settled.then(() => queue.get(key) === settled && queue.delete(key))
  return turn
}
const queue = new Map<string, Promise<void>>()

async function tryChange<T>(store: Store, key: string, edit: (old: T | null) => T | null): Promise<boolean> {
  for (let i = 0; i < 12; i++) {
    const old = await store.getWithMetadata(key, { type: "json" })
    const next = edit((old?.data as T) ?? null)
    if (next === null) return false
    const saved = await store.setJSON(key, next, old?.etag ? { onlyIfMatch: old.etag } : { onlyIfNew: true })
    if (saved.modified) return true
    await new Promise((r) => setTimeout(r, 15 + Math.random() * 60))
  }
  throw new Error("the counter is too busy")
}

/** The address is never stored, only a code made from it that changes every day. */
function visitor(address: string, day: string) {
  const home = address.includes(":") ? address.split(":").slice(0, 4).join(":") : address
  return createHash("sha256").update(`${day} ${home} ${process.env.OPENROUTER_API_KEY ?? process.env.GEMINI_API_KEY ?? ""}`).digest("hex").slice(0, 24)
}

export async function check(address: string, now = new Date(), given?: Store): Promise<Verdict> {
  const day = now.toISOString().slice(0, 10)
  const month = day.slice(0, 7)
  const minute = Math.floor(now.getTime() / 60_000)
  let left = 0
  let why: "visitor" | "fast" = "visitor"
  try {
    const store = given ?? open()
    const allowed = await change<Counter>(store, `visitors/${day}/${visitor(address, day)}`, (old) => {
      const c = old ?? { minute, inMinute: 0, day: 0 }
      const inMinute = c.minute === minute ? c.inMinute : 0
      if (c.day >= LIMITS.perDay) return null
      if (inMinute >= LIMITS.perMinute) {
        why = "fast"
        return null
      }
      left = LIMITS.perDay - c.day - 1
      return { minute, inMinute: inMinute + 1, day: c.day + 1 }
    })
    if (!allowed) return { mode: "none", left, why }

    // Take the money out first. An answer that would go over the limit never starts.
    const take = (key: string, limit: number) => change<number>(store, key, (old) => ((old ?? 0) + HOLD > limit ? null : (old ?? 0) + HOLD))
    const give = (key: string, dollars: number) => change<number>(store, key, (old) => Math.max(0, (old ?? 0) - dollars))
    if (!(await take(`dollars/${day}`, LIMITS.dollarsPerDay))) return { mode: "free", left }
    if (!(await take(`dollars/${month}`, LIMITS.dollarsPerMonth))) {
      await give(`dollars/${day}`, HOLD)
      return { mode: "free", left }
    }
    return {
      mode: "paid",
      left,
      settle: async (dollars) => {
        const back = HOLD - dollars
        // If this fails the full amount stays counted, which is the safe side.
        await Promise.all([give(`dollars/${day}`, back), give(`dollars/${month}`, back)]).catch((e) => console.warn("[ask] settle:", e))
      },
    }
  } catch (error) {
    // Without a working counter nothing is paid for.
    console.error("[ask] limits do not work, so no paid model:", error instanceof Error ? error.message : error)
    return { mode: "free", left }
  }
}
