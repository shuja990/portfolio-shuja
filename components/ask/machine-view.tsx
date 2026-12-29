"use client"
import { forwardRef, useEffect, useRef, type RefObject } from "react"
import { pieces } from "@/content/knowledge"
import index from "@/content/vectors.json"
import { canShow3D, isCalm } from "@/lib/device"
import { sound } from "@/lib/sound"
import type { Machine } from "@/three/machine"
import { find, type Turn } from "./use-ask"

export const pins = pieces.map((p, i) => ({ id: p.id, title: p.title, x: index.pins[i][0], y: index.pins[i][1] }))

/** Loads the 3D machine after the page is readable and keeps its size right. */
export function useMachine(canvas: RefObject<HTMLCanvasElement | null>, overlay: RefObject<HTMLElement | null>, opts: { onReady: () => void; onPin: (id: string) => void; onFail: () => void }) {
  const machine = useRef<Machine | null>(null)
  const latest = useRef(opts)
  useEffect(() => {
    latest.current = opts
  })
  useEffect(() => {
    let gone = false
    let clean = () => {}
    const c = canvas.current
    if (!c) return
    const load = async () => {
      try {
        if (!canShow3D()) return latest.current.onFail()
        const { Machine } = await import("@/three/machine")
        await document.fonts.ready
        if (gone || !overlay.current) return
        const m = new Machine(c, overlay.current, pins, isCalm())
        const fit = () => {
          const { clientWidth: w, clientHeight: h } = c
          if (w && h) m.resize(w, h, { x: 0.02, y: 0.02, w: 0.92, h: 0.95 })
        }
        fit()
        const size = new ResizeObserver(fit)
        size.observe(c)
        const eye = new IntersectionObserver(([e]) => (e.isIntersecting ? m.start() : m.stop()))
        const fail = () => {
          clean()
          latest.current.onFail()
        }
        m.onTooSlow = fail
        m.onPin = (id) => latest.current.onPin(id)
        m.onSound = sound
        c.addEventListener("webglcontextlost", fail)
        clean = () => {
          machine.current = null
          size.disconnect()
          eye.disconnect()
          c.removeEventListener("webglcontextlost", fail)
          m.dispose()
        }
        await m.ready()
        if (gone) return clean()
        machine.current = m
        m.draw(0.016)
        eye.observe(c)
        c.dataset.ready = "true"
        latest.current.onReady()
      } catch (e) {
        console.warn("The 3D machine could not start:", e)
        if (!gone) latest.current.onFail()
      }
    }
    // After the first paint, so the text never waits for the 3D part.
    const idle = "requestIdleCallback" in window ? requestIdleCallback(load, { timeout: 1200 }) : Number(setTimeout(load, 200))
    return () => {
      gone = true
      if ("cancelIdleCallback" in window) cancelIdleCallback(idle as number)
      clean()
    }
  }, [canvas, overlay])
  return machine
}

/** A plain drawing of the board for devices that cannot show the 3D machine. */
export const Drawing = forwardRef<SVGSVGElement, { turn: Turn; onPin: (id: string) => void }>(function Drawing({ turn, onPin }, ref) {
  const searches = find(turn, "search")
  const hits = new Map(searches.flatMap((s) => s.hits.map((h, i) => [h.id, i] as const)))
  // The three best names, spread out so they never cover each other
  const top = pins.filter((p) => (hits.get(p.id) ?? 9) < 3).sort((a, b) => b.y - a.y)
    .reduce<{ id: string; title: string; x: number; line: number }[]>((all, p) => [...all, { ...p, line: Math.max((all.at(-1)?.line ?? -9) + 0.14, -p.y - 0.12) }], [])
  const best = pins.find((p) => p.id === searches.at(-1)?.hits[0]?.id)
  return (
    <svg ref={ref} className="drawing" viewBox="-1.5 -1.32 3 2.64" role="img" aria-label="A board with one pin for each note. The pins that match your question are lit.">
      <circle r="1.2" fill="#141517" stroke="#a9adb0" strokeWidth=".03" />
      {pins.map((p) => <circle key={p.id} cx={p.x} cy={-p.y} r={hits.has(p.id) ? 0.075 : 0.045} fill={hits.has(p.id) ? "#fff" : "#7b7f83"} onClick={() => onPin(p.id)}><title>{p.title}</title></circle>)}
      {best && <circle className="dot" cx={best.x + 0.13} cy={-best.y + 0.1} r=".085" fill="#e01b0c" />}
      {top.map((p) => <text key={p.id} x={p.x > 0 ? p.x - 0.13 : p.x + 0.13} y={p.line} textAnchor={p.x > 0 ? "end" : "start"}>{p.title}</text>)}
    </svg>
  )
})
