"use client"
import { useEffect, useRef } from "react"
import { isCalm } from "@/lib/device"

const HALF = 7 // half the distance between the two rails

/**
 * The rail from the machine goes on down the page. Every element with data-rail is a straight
 * piece; the curves between them are calculated. The ball follows the scroll position.
 */
export function Rail() {
  const svg = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const el = svg.current
    const main = el?.parentElement
    if (!el || !main) return
    const [left, right, ties, ball] = [...el.children] as [SVGPathElement, SVGPathElement, SVGPathElement, SVGGElement]
    let points: { x: number; y: number }[] = []
    let at = 0
    let frame = 0
    const calm = isCalm()

    const draw = () => {
      const top = main.getBoundingClientRect()
      const runs = [...main.querySelectorAll<HTMLElement>("[data-rail]")].filter((r) => r.offsetParent).map((r) => {
        const b = r.getBoundingClientRect()
        return { x: b.left + b.width / 2 - top.left, from: b.top - top.top, to: b.bottom - top.top }
      })
      el.setAttribute("viewBox", `0 0 ${main.clientWidth} ${main.clientHeight}`)
      el.toggleAttribute("data-off", runs.length < 2)
      if (runs.length < 2) return void (points = [])
      const line = document.createElementNS("http://www.w3.org/2000/svg", "path")
      line.setAttribute("d", runs.map((r, i) => {
        const before = runs[i - 1]
        const bend = before && (before.to + r.from) / 2
        return `${before ? `C${before.x} ${bend} ${r.x} ${bend} ${r.x} ${r.from}` : `M${r.x} ${r.from}`}L${r.x} ${r.to}`
      }).join(""))
      const length = line.getTotalLength()
      const n = Math.round(length / 8)
      points = Array.from({ length: n + 1 }, (_, i) => line.getPointAtLength((length * i) / n))
      const side = (s: number) => points.map((p, i) => {
        const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(n, i + 1)]]
        const d = Math.hypot(b.x - a.x, b.y - a.y) || 1
        return [p.x - (s * HALF * (b.y - a.y)) / d, p.y + (s * HALF * (b.x - a.x)) / d].map((v) => v.toFixed(1)).join(" ")
      })
      const [l, r] = [side(1), side(-1)]
      left.setAttribute("d", `M${l.join("L")}`)
      right.setAttribute("d", `M${r.join("L")}`)
      ties.setAttribute("d", l.map((p, i) => (i % 5 === 2 ? `M${p}L${r[i]}` : "")).join(""))
      at = goal()
      put()
    }
    /** Where on the rail the ball belongs: a little below the middle of the window. */
    const goal = () => {
      const y = innerHeight * 0.56 - main.getBoundingClientRect().top
      let [a, b] = [0, points.length - 1]
      while (a < b) {
        const m = (a + b) >> 1
        if (points[m].y < y) a = m + 1
        else b = m
      }
      return a
    }
    const put = () => {
      const p = points[Math.round(at)]
      if (!p) return
      ball.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`)
      ball.style.opacity = at < 2 ? "0" : "1" // on the first screen the ball is still in the machine
    }
    const roll = () => {
      frame = 0
      if (!points.length) return
      const far = goal() - at
      at += calm || Math.abs(far) < 0.3 ? far : far * 0.14
      put()
      if (Math.abs(goal() - at) > 0.3) frame = requestAnimationFrame(roll)
    }
    const onScroll = () => { frame ||= requestAnimationFrame(roll) }
    const size = new ResizeObserver(draw)
    size.observe(main)
    addEventListener("scroll", onScroll, { passive: true })
    return () => {
      size.disconnect()
      removeEventListener("scroll", onScroll)
      cancelAnimationFrame(frame)
    }
  }, [])
  return (
    <svg ref={svg} className="rail" aria-hidden="true" data-off="">
      <path /><path /><path className="ties" />
      <g><circle r="15" fill="url(#ball)" /></g>
      <defs><radialGradient id="ball" cx=".36" cy=".3" r=".75"><stop stopColor="#ffa79d" /><stop offset=".22" stopColor="#ec3222" /><stop offset=".6" stopColor="#d81808" /><stop offset="1" stopColor="#8d0f08" /></radialGradient></defs>
    </svg>
  )
}
