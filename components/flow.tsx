import type { CSSProperties } from "react"
import type { Work } from "@/content/projects"

const Y = 78
const X = (i: number) => 22 + i * 200
const line = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1}C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`

/**
 * How a system is built. The red ball is one request: it goes through every step
 * and stops where a person decides.
 */
export function Flow({ steps }: { steps: NonNullable<Work["steps"]> }) {
  const { list, back } = steps
  const rows = (i: number) => {
    const n = list[i].many ?? 1
    return Array.from({ length: n }, (_, k) => Y + (k - (n - 1) / 2) * 42)
  }
  const you = list.findIndex((s) => s.you)
  const lines = list.slice(1).flatMap((_, i) => rows(i).flatMap((a) => rows(i + 1).map((b) => line(X(i), a, X(i + 1), b))))
  const loop = `M${X(3)} ${Y}C${X(3)} ${Y + 78} ${X(2)} ${Y + 78} ${X(2)} ${Y}`
  // One way through for each of the parallel workers
  const split = list.findIndex((s) => s.many)
  const lanes = split < 0 ? [Y] : rows(split)
  const ways = lanes.map((y) => {
    const part = Array.from({ length: you }, (_, i) => line(X(i), i === split ? y : Y, X(i + 1), i + 1 === split ? y : Y))
    if (back) part.splice(3, 0, loop, line(X(2), Y, X(3), Y))
    return part.join("")
  })
  return (
    <div className="flow">
      <svg viewBox="0 0 1000 168" aria-hidden="true">
        {lines.map((d) => <path key={d} d={d} />)}
        {back && <path d={loop} strokeDasharray="4 6" />}
        {list.map((s, i) => rows(i).map((y) => <circle key={`${i}-${y}`} cx={X(i)} cy={y} r={s.you ? 14 : 8} className={s.you ? "you" : undefined} />))}
        {ways.map((d) => <circle key={d} r="6.5" className="ball" style={{ offsetPath: `path("${d}")` } as CSSProperties} />)}
        {back && <text x={(X(2) + X(3)) / 2} y={Y + 84} textAnchor="middle">{back}</text>}
      </svg>
      <ol>
        {list.map((s) => (
          <li key={s.name} data-you={s.you}>
            <i aria-hidden="true" />
            <strong>{s.many ? `${s.many} ${s.name.toLowerCase()}` : s.name}</strong>
            <span>{s.note}</span>
          </li>
        ))}
      </ol>
      {back && <p className="back">{back}</p>}
    </div>
  )
}
