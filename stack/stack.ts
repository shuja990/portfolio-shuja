import { toolbox } from "@/content/cv"
import { work, type Part } from "@/content/projects"
import { pieces } from "@/content/knowledge"
import { find, textOf } from "@/components/ask/use-ask"
import { listen, now } from "@/lib/live"
import { H, W, drawChat, drawIdea, drawPart } from "./draw"

/**
 * One product in 3D: its screen in front, and behind it the parts that make it
 * work. Every layer is an element of the page, and the browser itself turns and
 * moves them (CSS 3D). This file only decides where they should go. So nothing
 * is drawn while something moves, and it stays smooth on a slow computer.
 */
type Printed = Omit<Part, "text">
const screen = (name = "The screen"): Printed => ({ name, tone: "paper" })

/** What stands on the layers of each app. The first one is the picture or recording in the page. */
const APPS: Record<string, Printed[]> = {
  site: [screen(), { name: "Server", tone: "ink" }, { name: "AI", tone: "red" }, { name: "My notes", tone: "steel" }],
  skills: toolbox.map((g) => ({ name: g.name, tone: g.tone, lines: g.list.slice(0, 6) })),
  idea: [screen(), { name: "Server", tone: "ink" }, { name: "AI", tone: "red" }, { name: "Data", tone: "steel" }],
  ...Object.fromEntries(work.map((w) => [w.id, w.parts])),
}
const EDGES = { paper: "#cfd6d9", ink: "#4a3039", red: "#a5190b", steel: "#87959b" }
const EDGE = 24 // how thick a layer is, in the units of the print
const ROUND = 30
const TURN = -0.8 // how far an open product is turned, so that every layer can be seen
const TILT = 0.3
const BALL = [0.66, 0.4] // where the ball runs, seen from the middle of a layer
const STEP = 1300 // ms the ball takes from one layer to the next

/** Seen exactly from the side: the turn at which one product becomes the next one */
const SIDE = [-84, 96]
const smooth = (x: number) => x * x * (3 - 2 * x)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const make = (name: string, parent: Element) => {
  const e = document.createElement("div")
  e.className = name
  parent.append(e)
  return e
}

type Place = {
  slot: HTMLElement; scene: HTMLElement; app: string; parts: HTMLElement[]
  box: HTMLElement; plates: HTMLElement[]; faces: (CanvasRenderingContext2D | null)[]; keys: string[]; busy: Set<number>
  fly: HTMLElement; turn: HTMLElement; tall: number; pose: string; ball?: HTMLElement; rod?: HTMLElement; running: Animation[]
}

/** Between these two scroll positions product `a` flies to the place of `b`. */
type Flight = { a: Place; b: Place; from: number; to: number }

export class Stacks {
  private flights: Flight[] = []
  private moves: Animation[] = []
  private timeline: AnimationTimeline | null = null
  /** Where every place and its texts are, measured once, so that scrolling only has to calculate. */
  private map: { x: number; tall: number; middle: (scroll: number) => number; lines: number[]; beside: boolean }[] = []
  private long = 1 // how far the page can be scrolled
  private places: Place[] = []
  private frame = 0
  private words: ReturnType<typeof setTimeout> | null = null
  private stopListening: () => void
  private eye: IntersectionObserver
  private size = ""
  private height = 0

  constructor(private calm: boolean) {
    this.places = [...document.querySelectorAll<HTMLElement>("[data-app]")].map((slot) => this.build(slot))
    this.stopListening = listen((what) => {
      // Words can arrive or be typed faster than it makes sense to print them.
      this.words ??= setTimeout(() => {
        this.words = null
        for (const p of this.places) if (p.app === "site" || p.app === "idea") this.print(p)
        this.run()
      }, what === "turn" ? 90 : 140)
    })
    // The ball rests while nobody can see it.
    this.eye = new IntersectionObserver((all) => {
      for (const e of all) for (const p of this.places) if (p.slot === e.target) p.running.forEach((a) => (e.isIntersecting ? a.play() : a.pause()))
    })
    this.places.forEach((p) => p.ball && this.eye.observe(p.slot))
  }

  private build(slot: HTMLElement): Place {
    const app = slot.dataset.app!
    const scene = slot.closest<HTMLElement>("[data-scene]")!
    const box = slot.querySelector<HTMLElement>(".box")!
    const plates = APPS[app].map(({ tone }, i) => {
      const plate = (i === 0 && box.querySelector<HTMLElement>(".plate")) || make("plate made", box)
      plate.style.setProperty("--edge", EDGES[tone])
      plate.setAttribute("aria-hidden", String(plate.classList.contains("made")))
      return plate
    })
    // It is hidden until it flies in, and by then its picture has to be there.
    const picture = plates[0].querySelector("img")
    if (picture) picture.loading = "eager"
    const faces = plates.map((plate) => (plate.classList.contains("made") ? document.createElement("canvas").getContext("2d") : null))
    const place: Place = { fly: slot.querySelector<HTMLElement>(".fly")!, turn: slot.querySelector<HTMLElement>(".turn")!, slot, scene, app, box, plates, faces, keys: [], busy: new Set(), tall: 0, pose: "", running: [], parts: [...scene.querySelectorAll<HTMLElement>("[data-part]")] }
    if (app === "site") {
      place.rod = make("rod made", box)
      place.ball = make("ball made", box)
    }
    return place
  }

  /** Measures again. Prints again only if the size is really different. */
  resize() {
    const size = [document.documentElement.clientWidth, innerHeight, devicePixelRatio, ...this.places.map((p) => `${p.slot.clientWidth}x${p.slot.clientHeight}`)].join()
    if (size === this.size) {
      // The page got longer or shorter: an answer, a list that was opened
      if (document.documentElement.scrollHeight !== this.height) this.plan()
      return
    }
    this.size = size
    for (const p of this.places) {
      p.fly.style.perspective = `${this.far()}px`
      p.tall = Math.round(this.fit(p, p.app === "site" || p.app === "skills", 0).unit)
      p.slot.style.setProperty("--tall", `${p.tall}px`)
      p.pose = ""
      this.print(p)
    }
    this.plan()
    this.look()
    this.run()
  }
  dispose() {
    this.moves.forEach((m) => m.cancel())
    cancelAnimationFrame(this.frame)
    if (this.words) clearTimeout(this.words)
    this.stopListening()
    this.eye.disconnect()
    for (const p of this.places) {
      p.running.forEach((a) => a.cancel())
      p.slot.querySelectorAll(".made").forEach((e) => e.remove())
      delete p.slot.dataset.flying
      delete p.slot.dataset.off
      for (const e of [p.slot, p.fly, p.box, ...p.plates]) e.removeAttribute("style")
    }
  }
  /** Looks once in the next frame, no matter how often it is called. */
  go = () => {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0
      this.look()
    })
  }

  /**
   * The way of every product over the whole page. A product flies to the next
   * section, turns until only its side is left, and arrives as the next product.
   * All of it hangs on the scroll position, so the browser can do it alone.
   */
  private plan() {
    const root = document.documentElement
    this.moves.forEach((m) => m.cancel())
    this.moves = []
    this.flights = []
    this.height = root.scrollHeight
    const h = root.clientHeight
    const y = scrollY
    this.long = Math.max(1, root.scrollHeight - h)
    this.map = this.places.map((p) => {
      const box = p.slot.getBoundingClientRect()
      const style = getComputedStyle(p.slot)
      const texts = p.parts.map((e) => e.getBoundingClientRect())
      const x = box.left + box.width / 2
      const known = { x, tall: box.height, lines: texts.map((t) => t.top + y), beside: texts[0]?.left > x }
      if (style.position !== "sticky") return { ...known, middle: (s: number) => box.top + y + box.height / 2 - s }
      // A place that sticks: where it would be without that, and where it has to stop
      const pin = p.slot.parentElement!
      const [outer, pad, top] = [pin.getBoundingClientRect(), getComputedStyle(pin), parseFloat(style.top)]
      const first = outer.top + y + parseFloat(pad.paddingTop)
      const last = outer.bottom + y - parseFloat(pad.paddingBottom) - box.height
      return { ...known, middle: (s: number) => Math.max(first, Math.min(s + top, last)) + box.height / 2 - s }
    })
    this.go()
    if (this.calm) return
    const stands = this.map
    const scenes = this.places.map((p) => p.scene.getBoundingClientRect())
    const sizes = this.places.map((p) => this.fit(p, false, 0).unit)
    const ways = this.places.map(() => ({ fly: [] as Keyframe[], turn: [] as Keyframe[] }))
    const offset = (s: number) => clamp(s / this.long)
    const away = "-400vw 0px"
    this.places.forEach((p, i) => {
      const { fly, turn } = ways[i]
      const at = stands[i].middle
      const start = scenes[i].top + y
      const before = i > 0 && start - (scenes[i - 1].bottom + y) < h * 0.7
      if (before) {
        const a = ways[i - 1]
        const [from, to] = [start - h * 0.88, start - h * 0.12]
        this.flights.push({ a: this.places[i - 1], b: p, from, to })
        const steps = 16
        for (let k = 0; k <= steps; k++) {
          const s = mix(from, to, k / steps)
          const t = smooth(k / steps)
          const [dx, dy] = [stands[i].x - stands[i - 1].x, at(s) - stands[i - 1].middle(s)]
          if (k <= steps / 2) {
            a.fly.push({ offset: offset(s), translate: `${dx * t}px ${dy * t}px`, scale: String(mix(1, sizes[i] / sizes[i - 1], t)) })
            a.turn.push({ offset: offset(s), rotate: `y ${mix(4, SIDE[0], t * 2)}deg` })
          }
          if (k === steps / 2) {
            a.fly.push({ offset: offset(s), translate: away, scale: "1" }, { offset: 1, translate: away, scale: "1" })
            fly.push({ offset: 0, translate: away, scale: "1" }, { offset: offset(s), translate: away, scale: "1" })
          }
          if (k >= steps / 2) {
            fly.push({ offset: offset(s), translate: `${-dx * (1 - t)}px ${-dy * (1 - t)}px`, scale: String(mix(sizes[i - 1] / sizes[i], 1, t)) })
            turn.push({ offset: offset(s), rotate: `y ${mix(SIDE[1], -4, t * 2 - 1)}deg` })
          }
        }
      } else if (i > 0) turn.push({ offset: offset(start - h), rotate: "y -14deg" }, { offset: offset(start), rotate: "y -4deg" })
      if (i > 0 && !before) ways[i - 1].turn.push({ offset: offset(scenes[i - 1].bottom + y - h * 0.8), rotate: "y 4deg" }, { offset: offset(scenes[i - 1].bottom + y), rotate: "y 20deg" })
    })
    // Newer browsers tie the movement to the scrollbar. In the others look() does it.
    const Timeline = (window as { ScrollTimeline?: new (o: object) => AnimationTimeline }).ScrollTimeline
    this.timeline = Timeline ? new Timeline({ source: root, axis: "block" }) : null
    this.places.forEach((p, i) => {
      for (const [e, frames] of [[p.fly, ways[i].fly], [p.turn, ways[i].turn]] as const) {
        if (!frames.length) continue
        const move = e.animate(frames, this.timeline ? { fill: "both", timeline: this.timeline } : { fill: "both", duration: 1000 })
        if (!this.timeline) move.pause()
        this.moves.push(move)
      }
    })
  }

  /** How far away the visitor is, in pixels */
  private far = () => innerHeight * 2

  /** What each product should do at this scroll position. The browser does the movement. */
  private look() {
    const h = innerHeight
    if (!this.timeline) for (const m of this.moves) m.currentTime = clamp(scrollY / this.long) * 1000
    const flying = new Set<Place>()
    const closed = new Set<Place>()
    const gone = new Set<Place>()
    for (const { a, b, from, to } of this.flights) {
      const way = (scrollY - from) / (to - from)
      if (way > 0 && way < 1) flying.add(way < 0.5 ? a : b)
      // It closes a little before it leaves.
      if (way > -0.15) closed.add(a)
      if (way < 0.85) closed.add(b)
      if (way > 0.8) gone.add(a)
      if (way < 0.2) gone.add(b)
    }
    // What nobody can see now still costs time in every frame.
    this.places.forEach((p, i) => {
      const middle = this.map[i].middle(scrollY)
      const off = gone.has(p) || (!flying.has(p) && Math.abs(middle - h / 2) > h * 1.4)
      if (off !== ("off" in p.slot.dataset)) p.slot.toggleAttribute("data-off", off)
    })
    for (const p of this.places) if (flying.has(p) !== ("flying" in p.slot.dataset)) p.slot.toggleAttribute("data-flying", flying.has(p))
    const y = scrollY
    const wishes = this.places.map((p, i) => {
      const { tall, middle, lines, beside } = this.map[i]
      const [top, bottom] = [middle(y) - tall / 2, middle(y) + tall / 2]
      if (p.pose && (bottom < -h * 0.3 || top > h * 1.3)) return null
      let step = -1
      let open = true
      if (p.app === "idea") open = top > h * 0.5
      else if (p.app !== "site") {
        // The texts scroll by next to the product, or under it on a phone.
        const line = beside ? h * (p.app === "skills" ? 0.55 : 0.5) : bottom + (h - bottom) * 0.5
        step = Math.max(0, lines.filter((t) => t - y < line).length - 1)
        if (p.app !== "skills") open = step > 0
      }
      const over = p.scene.dataset.over
      if (over) {
        step = Number(over)
        if (step > 0) open = true
      }
      return { step, open: open && !closed.has(p), out: closed.has(p) ? -1 : step }
    })
    wishes.forEach((w, i) => {
      if (!w) return
      const p = this.places[i]
      if (p.scene.dataset.step !== String(w.step)) p.scene.dataset.step = String(w.step)
      this.pose(p, w.open, w.out)
    })
  }

  private gap(p: Place, open: boolean) {
    return !open ? 0.045 : p.app === "site" ? 0.62 : p.plates.length > 4 ? 0.34 : 0.52
  }
  /** As large as the place allows, open or closed, with everything inside it. */
  private fit(p: Place, open: boolean, step: number) {
    const n = p.plates.length
    const gap = this.gap(p, open)
    const turn = open ? (p.app === "site" ? TURN - 0.12 : TURN) : -0.1
    const tilt = open ? TILT : 0.02
    const [sw, sh] = [p.slot.clientWidth, p.slot.clientHeight]
    const far = this.far()
    const [ct, st, cx, sx] = [Math.cos(turn), Math.sin(turn), Math.cos(tilt), Math.sin(tilt)]
    let unit = sh * 0.8
    let [x, y] = [0, 0]
    for (let round = 0; round < 6; round++) {
      const b = { l: 1e9, r: -1e9, t: 1e9, b: -1e9 }
      for (let k = 0; k < n; k++) for (const i of [-1, 1]) for (const j of [-1, 1]) {
        const px = i * 0.81 + (open && step === k && k > 0 ? this.out(n) : 0)
        const [py, pz] = [j * 0.51, (n - 1) * gap / 2 - k * gap]
        // First around the upright axis, then towards the visitor
        const [ax, az] = [px * ct + pz * st, pz * ct - px * st]
        const [by, bz] = [py * cx + az * sx, az * cx - py * sx]
        const near = far / (far - bz * unit)
        b.l = Math.min(b.l, ax * near)
        b.r = Math.max(b.r, ax * near)
        b.t = Math.min(b.t, by * near)
        b.b = Math.max(b.b, by * near)
      }
      unit = Math.min(sw / (b.r - b.l + 0.06), sh / (b.b - b.t + 0.1))
      ;[x, y] = [(-(b.l + b.r) / 2) * unit, (-(b.t + b.b) / 2) * unit]
    }
    return { unit, x, y, gap, turn, tilt }
  }
  private out = (n: number) => (n > 4 ? 1 : 1.06)

  /** Tells the browser where the layers go. */
  private pose(p: Place, open: boolean, step: number) {
    const key = `${open} ${step}`
    if (p.pose === key || !p.tall) return
    const first = !p.pose
    const other = p.slot.dataset.open !== String(open)
    p.pose = key
    const n = p.plates.length
    const f = this.fit(p, open, step)
    const u = p.tall
    if (first) p.slot.dataset.still = ""
    p.slot.dataset.open = String(open)
    p.box.style.transform = `translate3d(${f.x.toFixed(1)}px, ${f.y.toFixed(1)}px, 0) scale3d(${[f.unit, f.unit, f.unit].map((v) => (v / u).toFixed(4)).join()}) rotateX(${-f.tilt}rad) rotateY(${f.turn}rad)`
    p.plates.forEach((plate, k) => {
      // The active layer comes out to the side like a drawer.
      const x = open && step === k && k > 0 ? this.out(n) * u : 0
      plate.style.transform = `translate3d(${x.toFixed(1)}px, 0, ${this.depth(p, k).toFixed(1)}px)`
    })
    if (p.ball && p.rod) {
      p.ball.style.transform = `rotateY(${-f.turn}rad) rotateX(${f.tilt}rad)`
      p.rod.style.width = `${(((n - 1) * f.gap + 0.5) * u).toFixed(1)}px`
      p.rod.style.transform = `translate3d(${BALL[0] * u}px, ${BALL[1] * u}px, 0) rotateY(90deg)`
    }
    if (first) {
      void p.box.offsetWidth
      delete p.slot.dataset.still
    }
    if (p.ball && other && !first) this.run()
  }
  private depth(p: Place, k: number) {
    const gap = this.gap(p, p.slot.dataset.open === "true")
    return (((p.plates.length - 1) * gap) / 2 - k * gap) * p.tall
  }

  /** The question on its way: screen, server, notes, AI, and back to the screen. */
  private run() {
    const p = this.places.find((x) => x.app === "site")
    if (!p?.ball || !p.tall) return
    const { ball, plates } = p
    const turn = now().turn
    const spot = (k: number) => `${BALL[0] * p.tall}px ${BALL[1] * p.tall}px ${this.depth(p, k) + 0.03 * p.tall}px`
    const lift = `0 ${-0.09 * p.tall}px`
    p.running.forEach((a) => a.cancel())
    p.running = []
    const closed = p.slot.dataset.open === "false"
    const waiting = !turn || turn.from === "example"
    const last = turn?.events.at(-1)?.e.type
    const at = waiting || turn.done ? 0 : !last ? 1 : last === "search" ? 3 : last === "model" || last === "tools" ? 2 : 0
    ball.style.translate = spot(at)
    plates.forEach((e, k) => (e.style.translate = !waiting && !closed && k === at ? lift : ""))
    if (!waiting || this.calm || closed) return
    // Before the first question it shows the way again and again.
    const n = plates.length
    const time = { duration: STEP * n, iterations: Infinity, direction: "alternate" } as const
    const when = (k: number) => (k + 0.5) / n
    p.running.push(ball.animate([{ translate: spot(0), offset: 0 }, ...plates.map((_, k) => ({ translate: spot(k), offset: when(k), easing: "cubic-bezier(0.6, 0, 0.3, 1)" })), { translate: spot(n - 1), offset: 1 }], time))
    plates.forEach((e, k) => {
      const [a, b] = [when(k) - 0.16, when(k) + 0.16]
      const ends = [...(a > 0 ? [{ translate: "0 0", offset: 0 }, { translate: "0 0", offset: a, easing: "ease-in-out" }] : [{ translate: lift, offset: 0 }]), { translate: lift, offset: when(k), easing: "ease-in-out" }]
      p.running.push(e.animate([...ends, ...(b < 1 ? [{ translate: "0 0", offset: b }, { translate: "0 0", offset: 1 }] : [{ translate: lift, offset: 1 }])], time))
    })
  }

  // ---- What is printed on the layers ----

  private print(p: Place) {
    if (!p.tall) return
    const turn = now().turn
    // As many pixels as the layer has on the screen, so it is sharp from the start.
    const detail = clamp((p.tall * Math.max(1.25, devicePixelRatio)) / H, 0.75, 2)
    p.faces.forEach((c, i) => {
      if (!c) return
      // The same text is never printed twice.
      let key = "once"
      if (p.app === "site") key = JSON.stringify((turn && (i === 0 ? [turn.question, textOf(turn)] : i === 1 ? 0 : i === 2 ? find(turn, "model") : find(turn, "search").at(-1)?.hits)) ?? 0)
      else if (p.app === "idea" && i === 0) key = now().message
      key += ` ${detail}`
      if (p.keys[i] === key) return
      p.keys[i] = key
      c.canvas.width = Math.round((W + EDGE) * detail)
      c.canvas.height = Math.round((H + EDGE) * detail)
      c.scale(detail, detail)
      c.translate(0, EDGE)
      // The side of the layer is printed too. As a layer of its own it would cost a lot of time.
      c.fillStyle = EDGES[APPS[p.app][i].tone]
      c.beginPath()
      for (let e = EDGE; e >= 0; e -= 2) c.roundRect(e, e * -0.4, W, H, ROUND)
      c.fill()
      c.beginPath()
      c.roundRect(0, 0, W, H, ROUND)
      c.clip()
      if (p.app === "site") this.printSite(c, i)
      else if (p.app === "idea" && i === 0) drawIdea(c, now().message)
      else drawPart(c, APPS[p.app][i])
      void this.picture(p, i)
    })
  }
  /**
   * What was printed goes on the layer as a plain picture. A canvas is handed
   * over again by the browser in every frame, and with twenty of them scrolling
   * gets slow. The old picture stays until the new one is ready.
   */
  private async picture(p: Place, i: number) {
    if (p.busy.has(i)) return
    p.busy.add(i)
    let done
    while (done !== p.keys[i]) {
      done = p.keys[i]
      const blob = await new Promise<Blob | null>((ready) => p.faces[i]!.canvas.toBlob(ready))
      if (!blob) break
      const img = new Image()
      img.alt = ""
      img.className = "print made"
      img.src = URL.createObjectURL(blob)
      await img.decode().catch(() => {})
      URL.revokeObjectURL(img.src)
      if (!p.plates[i].isConnected) break
      p.plates[i].querySelector(".print")?.remove()
      p.plates[i].append(img)
    }
    p.busy.delete(i)
  }
  /** This site, with the real numbers of the last answer. */
  private printSite(c: CanvasRenderingContext2D, i: number) {
    const turn = now().turn
    const [name, tone] = [APPS.site[i].name, APPS.site[i].tone]
    if (i === 0) return drawChat(c, turn?.question ?? "", turn ? textOf(turn).replace(/\s*\[[\d,\s]+\]/g, "") : "")
    if (i === 1) return drawPart(c, { name, tone, big: "OK", lines: ["Is it this site?", "4 questions a minute", "15 questions a day", "$0.10 a day in total"] })
    if (i === 2) {
      const tried = turn ? find(turn, "model") : []
      const lines = tried.slice(-3).map((m) => (m.ok ? `${m.name.replace(/^.*\//, "")}, ${m.ms} ms` : `${m.name.replace(/^.*\//, "")} failed`))
      return drawPart(c, { name, tone, big: "AI", lines: lines.length ? [...lines, "Writes with sources"] : ["Reads the notes", "Writes the answer", "Names its sources"] }, { bad: tried.findIndex((m) => !m.ok) })
    }
    const titles = new Map(pieces.map((p) => [p.id, p.title]))
    const hits = turn ? (find(turn, "search").at(-1)?.hits ?? []) : []
    drawPart(c, { name, tone, big: String(pieces.length), lines: hits.length ? hits.slice(0, 5).map((x) => titles.get(x.id) ?? "") : ["My work, my projects", "Found by meaning"] }, { on: 0 })
  }
}
