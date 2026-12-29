import type { Turn } from "@/components/ask/use-ask"

/** What the 3D products need to know about the page: the question being answered and the message being typed. */
type Live = { turn: Turn | null; message: string }
const live: Live = { turn: null, message: "" }
const listeners = new Set<(what: keyof Live) => void>()

export const now = (): Readonly<Live> => live
export function tell(change: Partial<Live>) {
  Object.assign(live, change)
  for (const l of listeners) for (const k of Object.keys(change)) l(k as keyof Live)
}
export function listen(l: (what: keyof Live) => void) {
  listeners.add(l)
  return () => void listeners.delete(l)
}
