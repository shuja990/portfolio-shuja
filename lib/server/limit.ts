import { createHash } from "node:crypto"
import { type Store, memoryStore, vercelStore } from "./store"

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

type Visitor = { minute: number; inMinute: number; today: number }
/** Everything for one month in one file, so one read and one write are enough to decide. */
type Month = { dollars: number; day: string; dollarsToday: number; visitors: Record<string, Visitor> }
const MOST_VISITORS = 2000 // in one day. More than that is an attack, not an audience.

const local = memoryStore()
const open = () => (process.env.NODE_ENV !== "production" || process.env.LOCAL_LIMITS === "1" ? local : vercelStore)

/**
 * Changes the numbers safely. When two answers finish at the same moment, one of
 * them sees that the file moved and tries again, so nothing is lost.
 */
function change(store: Store, key: string, edit: (old: Month | null) => Month | null): Promise<void> {
  // Inside one server they also simply wait for each other.
  const turn = queue.then(() => tryChange(store, key, edit))
  queue = turn.catch(() => {})
  return turn
}
let queue: Promise<void> = Promise.resolve()

async function tryChange(store: Store, key: string, edit: (old: Month | null) => Month | null) {
  for (let i = 0; i < 12; i++) {
    const old = await store.read(key)
    const next = edit((old?.data as Month) ?? null)
    if (!next || (await store.write(key, next, old?.version ?? null))) return
    await new Promise((r) => setTimeout(r, 15 + Math.random() * 60))
  }
  throw new Error("the counter is too busy")
}

/** The address is never stored, only a code made from it that changes every day. */
function code(address: string, day: string) {
  const home = address.includes(":") ? address.split(":").slice(0, 4).join(":") : address
  return createHash("sha256").update(`${day} ${home} ${process.env.OPENROUTER_API_KEY ?? process.env.GEMINI_API_KEY ?? ""}`).digest("hex").slice(0, 16)
}

export async function check(address: string, now = new Date(), store: Store = open()): Promise<Verdict> {
  const date = now.toISOString().slice(0, 10)
  const key = `limits/${date.slice(0, 7)}.json`
  const minute = Math.floor(now.getTime() / 60_000)
  let verdict: "paid" | "free" | "visitor" | "fast" = "free"
  let day = date
  let left = 0
  try {
    await change(store, key, (old) => {
      verdict = "free"
      left = 0
      // If another server's clock is already in the next day, stay there.
      day = old && old.day > date ? old.day : date
      const m: Month = old?.day === day ? old : { dollars: old?.dollars ?? 0, day, dollarsToday: 0, visitors: {} }
      const id = code(address, day)
      const v = m.visitors[id] ?? { minute, inMinute: 0, today: 0 }
      const inMinute = v.minute === minute ? v.inMinute : 0
      if (v.today >= LIMITS.perDay) {
        verdict = "visitor"
        return null
      }
      if (inMinute >= LIMITS.perMinute) {
        verdict = "fast"
        return null
      }
      if (!m.visitors[id] && Object.keys(m.visitors).length >= MOST_VISITORS) return null
      left = LIMITS.perDay - v.today - 1
      const visitors = { ...m.visitors, [id]: { minute, inMinute: inMinute + 1, today: v.today + 1 } }

      // Take the money out first. An answer that would go over a limit never starts.
      const affordable = m.dollarsToday + HOLD <= LIMITS.dollarsPerDay && m.dollars + HOLD <= LIMITS.dollarsPerMonth
      if (!affordable) return { ...m, visitors }
      verdict = "paid"
      return { ...m, visitors, dollars: m.dollars + HOLD, dollarsToday: m.dollarsToday + HOLD }
    })
  } catch (error) {
    // Without a working counter nothing is paid for.
    console.error("[ask] limits do not work, so no paid model:", error instanceof Error ? error.message : error)
    return { mode: "free", left: 0 }
  }
  const result = verdict as "paid" | "free" | "visitor" | "fast"
  if (result === "visitor" || result === "fast") return { mode: "none", left, why: result }
  if (result === "free") return { mode: "free", left }
  return {
    mode: "paid",
    left,
    settle: async (dollars) => {
      const back = HOLD - dollars
      // If this fails the full amount stays counted, which is the safe side.
      await change(store, key, (m) => m && {
        ...m,
        dollars: Math.max(0, m.dollars - back),
        dollarsToday: m.day === day ? Math.max(0, m.dollarsToday - back) : m.dollarsToday,
      }).catch((e) => console.warn("[ask] settle:", e))
    },
  }
}
