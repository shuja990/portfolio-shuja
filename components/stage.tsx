"use client"
import { useEffect } from "react"
import { canShow3D, isCalm } from "@/lib/device"

/** Starts the one 3D canvas of the page. It never takes a click. */
export function Stage() {
  useEffect(() => {
    let clean = () => {}
    let gone = false
    const load = async () => {
      if (!canShow3D()) return
      try {
        const { Layers } = await import("@/three/layers")
        await document.fonts.ready
        if (gone) return
        // Hidden: it only draws the pictures that stand in the page.
        const test = "OffscreenCanvas" in window && "ImageBitmapRenderingContext" in window && new OffscreenCanvas(1, 1).getContext("webgl2")
        const direct = !!test
        if (test) test.getExtension("WEBGL_lose_context")?.loseContext()
        const c = direct ? new OffscreenCanvas(1, 1) : document.createElement("canvas")
        const stage = new Layers(c, isCalm(), () => clean())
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
        })
        size.observe(document.body)
        addEventListener("resize", () => stage.resize(), on)
        let scene: HTMLElement | null | undefined // the one with a part that is pointed at
        addEventListener("scroll", () => {
          if (scene) delete scene.dataset.over
          scene = null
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
          const next = part?.closest<HTMLElement>("[data-scene]")
          if (!next && !scene) return
          if (scene && scene !== next) delete scene.dataset.over
          scene = next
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
  return null
}
