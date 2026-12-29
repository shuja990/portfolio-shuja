"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import savedAnswers from "@/content/saved.json"
import type { Ask, MachineEvent } from "@/lib/events"
import { tell } from "@/lib/live"

export type Timed = { at: number; e: MachineEvent }
export type Turn = {
  id: number
  question: string
  /** "example" is on the page from the start, "saved" replaces a live answer that was not possible. */
  from: "live" | "saved" | "example"
  events: Timed[]
  /** The first words are there. */
  shown: boolean
  done: boolean
  /** The server could not be reached at all. */
  lost?: boolean
}
type Saved = { question: string; events: Timed[] }
const saved = savedAnswers as unknown as { date: string; answers: Saved[] }
export const savedOn = saved.date
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
export const findSaved = (q: string) => saved.answers.find((s) => same(s.question, q))

export const example: Turn = { id: 0, question: saved.answers[0].question, from: "example", events: saved.answers[0].events, shown: true, done: true }

export const textOf = (t: Turn) => t.events.map((x) => (x.e.type === "text" ? x.e.text : "")).join("")
export function find<T extends MachineEvent["type"]>(t: Turn, type: T) {
  return t.events.map((x) => x.e).filter((e): e is Extract<MachineEvent, { type: T }> => e.type === type)
}

export function useAsk() {
  const [turn, setTurn] = useState<Turn>(example)
  const [breaks, setBreaks] = useState({ model: false, search: false })
  const now = useRef(0)
  const past = useRef<{ question: string; answer: string }[]>([])
  const stop = useRef<AbortController | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  const change = useCallback((id: number, edit: (t: Turn) => Turn) => setTurn((t) => (t.id === id ? edit(t) : t)), [])

  const clear = () => {
    stop.current?.abort()
    timers.current.forEach(clearTimeout)
    timers.current = []
  }
  const begin = (question: string, from: Turn["from"]) => {
    clear()
    const id = ++now.current
    setTurn({ id, question, from, events: [], shown: false, done: false })
    return id
  }
  const receive = (id: number, timed: Timed) => {
    if (id !== now.current) return
    const { type } = timed.e
    change(id, (t) => ({ ...t, events: [...t.events, timed], shown: t.shown || type === "text" || type === "off", done: t.done || type === "end" }))
  }
  const replay = (id: number, events: Timed[]) => events.forEach((x) => timers.current.push(setTimeout(() => receive(id, x), x.at)))

  const ask = useCallback(async (question: string) => {
    const q = question.trim()
    if (!q) return
    const id = begin(q, "live")
    const control = (stop.current = new AbortController())
    const began = performance.now()
    let answer = ""
    const known = findSaved(q)
    const fallBack = (why: () => void) => {
      if (!known) return why()
      const again = begin(q, "saved")
      replay(again, known.events)
    }
    try {
      const body: Ask = { question: q, history: past.current.filter((x) => !same(x.question, q)).slice(-2), breaks }
      const res = await fetch("/api/ask", { method: "POST", signal: control.signal, headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      if (!res.ok || !res.body) throw new Error(String(res.status))
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
      let rest = ""
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        rest += value
        const lines = rest.split("\n")
        rest = lines.pop() ?? ""
        for (const line of lines) {
          const { t, ...e } = JSON.parse(line) as MachineEvent & { t: number }
          if (e.type === "off" && known) return fallBack(() => {})
          if (e.type === "text") answer += e.text
          receive(id, { at: t, e }) // the server's clock, because lines can arrive together
        }
      }
      change(id, (t) => ({ ...t, done: true }))
      if (answer) past.current.push({ question: q.slice(0, 600), answer: answer.slice(0, 1200) })
    } catch {
      if (control.signal.aborted) return
      fallBack(() => {
        receive(id, { at: Math.round(performance.now() - began), e: { type: "off", why: "busy" } })
        change(id, (t) => ({ ...t, shown: true, done: true, lost: true }))
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [breaks])

  useEffect(() => tell({ turn }), [turn]) // the 3D product shows the same question
  useEffect(() => clear, [])
  return { turn, ask, breaks, setBreaks }
}
