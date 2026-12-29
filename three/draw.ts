import type { Part } from "@/content/projects"

/** Everything that is printed on a layer. Drawn once into a picture, then put on the 3D panel. */
export const W = 1024
export const H = 640
type Ctx = CanvasRenderingContext2D

export const TONES = {
  paper: { back: "#ffffff", text: "#1f0c12", soft: "#8a7a80", line: "#e2e6e7" },
  ink: { back: "#1f0c12", text: "#ffffff", soft: "#b9a3a9", line: "#4a2a34" },
  red: { back: "#d3200f", text: "#ffffff", soft: "#ffd2cb", line: "#ee6a5c" },
  steel: { back: "#aeb9bd", text: "#1f0c12", soft: "#47545a", line: "#8d9ba0" },
} as const

export const family = () => getComputedStyle(document.body).fontFamily
function type(c: Ctx, size: number, weight: number, wide = false) {
  c.font = `${weight} ${size}px ${family()}`
  if ("fontStretch" in c) c.fontStretch = wide ? "expanded" : "normal"
  if ("letterSpacing" in c) c.letterSpacing = wide ? `${-size * 0.018}px` : "0px"
}
function wrap(c: Ctx, text: string, width: number, most: number) {
  const lines: string[] = []
  let line = ""
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (c.measureText(next).width <= width || !line) line = next
    else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  if (lines.length <= most) return lines
  return [...lines.slice(0, most - 1), `${lines[most - 1].replace(/\W+$/, "")} …`]
}
const fit = (c: Ctx, text: string, width: number) => {
  if (c.measureText(text).width <= width) return text
  let t = text
  while (t && c.measureText(`${t}…`).width > width) t = t.slice(0, -1)
  return `${t.trimEnd()}…`
}

/**
 * The panel in front covers the left third of the one behind it. So the name
 * and the list stand on the right, and the big sign on the left shows up when
 * the panel is lifted out.
 */
const LEFT = 400

export function drawPart(c: Ctx, part: Omit<Part, "text">, marks: { on?: number; bad?: number } = {}) {
  const t = TONES[part.tone]
  c.fillStyle = t.back
  c.fillRect(0, 0, W, H)
  c.fillStyle = t.text
  c.textBaseline = "alphabetic"
  c.textAlign = "right"
  type(c, 78, 520, true)
  c.fillText(fit(c, part.name, W - 80), W - 44, 104)
  c.textAlign = "left"
  if (part.big) {
    let size = 190
    do type(c, (size -= 6), 460, true)
    while (c.measureText(part.big).width > LEFT - 80 && size > 40)
    c.fillText(part.big, 40, H - 48)
  }
  if (part.art === "team") return team(c, t)
  if (part.art === "dots") return dots(c, t)
  const lines = part.lines ?? []
  const step = Math.min(92, 460 / lines.length)
  lines.forEach((l, i) => {
    const y = H - 48 - (lines.length - 1 - i) * step
    c.fillStyle = t.line
    c.fillRect(LEFT, y - step * 0.72, W - LEFT - 44, 2)
    type(c, Math.min(42, step * 0.56), marks.on === i ? 640 : 460)
    c.fillStyle = marks.bad === i ? t.soft : t.text
    c.fillText(fit(c, l, W - LEFT - 44), LEFT, y)
  })
}

/** One agent gives the work to four, their results come together again. */
function team(c: Ctx, t: (typeof TONES)["red"] | (typeof TONES)[keyof typeof TONES]) {
  const first = [LEFT + 40, 400]
  const four = [0, 1, 2, 3].map((i) => [LEFT + 250, 218 + i * 121])
  const last = [W - 90, 400]
  c.strokeStyle = t.soft
  c.lineWidth = 5
  for (const [x, y] of four) for (const [a, b] of [first, last]) {
    c.beginPath()
    c.moveTo(a, b)
    c.bezierCurveTo((a + x) / 2, b, (a + x) / 2, y, x, y)
    c.stroke()
  }
  c.fillStyle = t.text
  for (const [x, y, r] of [[...first, 34], ...four.map((p) => [...p, 34]), [...last, 46]]) {
    c.beginPath()
    c.arc(x, y, r, 0, 7)
    c.fill()
  }
  type(c, 190, 460, true)
  c.fillText("4", 40, H - 48)
}

/** Many pieces of text, and the few that are closest to the question. */
function dots(c: Ctx, t: (typeof TONES)[keyof typeof TONES]) {
  let seed = 11
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const at = [LEFT + 330, 390]
  const all = Array.from({ length: 210 }, () => [LEFT + 10 + random() * (W - LEFT - 70), 170 + random() * 420]).map(([x, y]) => ({ x, y, d: Math.hypot(x - at[0], y - at[1]) })).sort((a, b) => a.d - b.d)
  c.strokeStyle = "#fff"
  c.lineWidth = 3
  all.forEach(({ x, y }, i) => {
    const near = i < 6
    if (near) {
      c.beginPath()
      c.moveTo(at[0], at[1])
      c.lineTo(x, y)
      c.stroke()
    }
    c.fillStyle = near ? t.text : t.soft
    c.globalAlpha = near ? 1 : 0.55
    c.beginPath()
    c.arc(x, y, near ? 13 : 6, 0, 7)
    c.fill()
    c.globalAlpha = 1
  })
  c.fillStyle = "#e8301d"
  c.beginPath()
  c.arc(at[0], at[1], 19, 0, 7)
  c.fill()
}

/** This site's own screen: the question and the answer, as they are on the page. */
export function drawChat(c: Ctx, question: string, answer: string) {
  c.fillStyle = "#fff"
  c.fillRect(0, 0, W, H)
  c.textBaseline = "alphabetic"
  c.textAlign = "left"
  type(c, 46, 520)
  const asked = wrap(c, question, W - 260, 3)
  const wide = Math.max(...asked.map((l) => c.measureText(l).width))
  const tall = asked.length * 58 + 50
  c.fillStyle = "#1f0c12"
  c.beginPath()
  c.roundRect(W - wide - 116, 44, wide + 72, tall, 34)
  c.fill()
  c.fillStyle = "#fff"
  asked.forEach((l, i) => c.fillText(l, W - wide - 80, 110 + i * 58))
  c.fillStyle = "#1f0c12"
  type(c, 42, 440)
  const top = tall + 124
  if (answer) wrap(c, answer, W - 110, Math.floor((H - top) / 58)).forEach((l, i) => c.fillText(l, 50, top + i * 58))
  else for (let i = 0; i < 3; i++) {
    c.globalAlpha = 0.35
    c.beginPath()
    c.arc(66 + i * 44, top - 12, 13, 0, 7)
    c.fill()
    c.globalAlpha = 1
  }
}

/** The product at the end of the page is still empty. What the visitor types appears on it. */
export function drawIdea(c: Ctx, message: string) {
  c.fillStyle = "#fff"
  c.fillRect(0, 0, W, H)
  c.textBaseline = "alphabetic"
  c.textAlign = "left"
  c.fillStyle = "#1f0c12"
  if (!message.trim()) {
    type(c, 104, 480, true)
    c.fillText("Your idea", 56, 160)
    c.fillStyle = "#d3200f"
    c.fillRect(56, 226, 9, 92)
    return
  }
  let size = 92
  let lines: string[] = []
  do {
    type(c, (size -= 6), 480, true)
    lines = wrap(c, message, W - 112, 40)
  } while (lines.length * size * 1.15 > H - 110 && size > 34)
  lines = lines.slice(0, Math.floor((H - 90) / (size * 1.15)))
  lines.forEach((l, i) => c.fillText(l, 56, 70 + size * 0.75 + i * size * 1.15))
  const end = lines.length - 1
  c.fillStyle = "#d3200f"
  c.fillRect(62 + c.measureText(lines[end]).width, 70 + end * size * 1.15 - size * 0.08, 8, size)
}
