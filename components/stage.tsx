"use client"
import { useEffect, useRef } from "react"
import { canShow3D, isCalm } from "@/lib/device"

/** The one 3D canvas of the page. It lies over everything and never takes a click. */
export function Stage() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = canvas.current
    if (!c) return
    let clean = () => {}
    let gone = false
    const load = async () => {
      if (!canShow3D()) return
      try {
        const { Layers } = await import("@/three/layers")
        await document.fonts.ready
        if (gone) return
        const stage = new Layers(c, isCalm())
        const stop = new AbortController()
        const on = { passive: true, signal: stop.signal } as const
        const root = document.documentElement
        clean = () => {
          stop.abort()
          size.disconnect()
          delete root.dataset.stage
          stage.dispose()
        }
        const size = new ResizeObserver(() => {
          stage.resize()
          stage.go()
        })
        size.observe(c)
        size.observe(document.body)
        addEventListener("scroll", () => {
          document.querySelectorAll<HTMLElement>("[data-over]").forEach((s) => delete s.dataset.over)
          stage.go()
        }, on)
        addEventListener("load", stage.go, { ...on, capture: true }) // pictures that arrive late
        addEventListener("play", stage.go, { ...on, capture: true })
        document.addEventListener("visibilitychange", stage.go, on)
        addEventListener("pointermove", (e) => e.pointerType === "mouse" && stage.move(e.clientX, e.clientY), on)
        c.addEventListener("webglcontextlost", clean, on)

        // Pointing at a part lifts it out.
        const over = (e: Event) => {
          const part = (e.target as Element).closest?.<HTMLElement>("[data-part]")
          const scene = part?.closest<HTMLElement>("[data-scene]")
          document.querySelectorAll<HTMLElement>("[data-over]").forEach((s) => s !== scene && delete s.dataset.over)
          if (scene) scene.dataset.over = part!.dataset.part
          stage.go()
        }
        if (matchMedia("(hover: hover)").matches) addEventListener("pointerover", over, on)

        stage.look()
        stage.resize()
        root.dataset.stage = "on"
        stage.go()
      } catch (e) {
        console.warn("The 3D part could not start:", e)
        clean()
      }
    }
    // After the first paint, so the text never waits for the 3D part.
    const idle = "requestIdleCallback" in window ? requestIdleCallback(load, { timeout: 1000 }) : Number(setTimeout(load, 200))
    return () => {
      gone = true
      if ("cancelIdleCallback" in window) cancelIdleCallback(idle as number)
      clean()
    }
  }, [])
  return <canvas ref={canvas} className="stage" aria-hidden="true" />
}
