"use client"
import { useEffect } from "react"
import { canShow3D, isCalm } from "@/lib/device"

/** Starts the 3D products of the page. They never take a click. */
export function Stage() {
  useEffect(() => {
    let clean = () => {}
    let gone = false
    const load = async () => {
      if (!canShow3D()) return
      const { Stacks } = await import("@/stack/stack")
      await document.fonts.ready
      if (gone) return
      const root = document.documentElement
      root.dataset.stage = "on"
      const stacks = new Stacks(isCalm())
      const stop = new AbortController()
      const on = { passive: true, signal: stop.signal } as const
      const size = new ResizeObserver(() => stacks.resize())
      document.querySelectorAll("[data-app]").forEach((e) => size.observe(e))
      size.observe(document.body)
      addEventListener("resize", () => stacks.resize(), on)
      clean = () => {
        stop.abort()
        size.disconnect()
        delete root.dataset.stage
        stacks.dispose()
      }

      let scene: HTMLElement | null | undefined // the one with a part that is pointed at
      addEventListener("scroll", () => {
        if (scene) delete scene.dataset.over
        scene = null
        stacks.go()
      }, on)
      // Pointing at a part lifts it out.
      const over = (e: Event) => {
        const part = (e.target as Element).closest?.<HTMLElement>("[data-part]")
        const next = part?.closest<HTMLElement>("[data-scene]")
        if (!next && !scene) return
        if (scene && scene !== next) delete scene.dataset.over
        scene = next
        if (scene) scene.dataset.over = part!.dataset.part
        stacks.go()
      }
      if (matchMedia("(hover: hover)").matches) addEventListener("pointerover", over, on)
      stacks.resize()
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
