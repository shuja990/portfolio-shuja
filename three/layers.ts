import * as THREE from "three"
import { toolbox } from "@/content/cv"
import { work, type Part } from "@/content/projects"
import { pieces } from "@/content/knowledge"
import { find, textOf } from "@/components/ask/use-ask"
import { listen, now } from "@/lib/live"
import { H, TONES, W, drawChat, drawIdea, drawPart } from "./draw"

/**
 * One product in 3D: its screen in front, and behind it the parts that make it
 * work. The same object moves through the whole page. Every `[data-app]` in the
 * page is a place where it can stand, and scrolling decides which one, how far
 * it is open and which part is lifted out. The page itself always scrolls.
 */
type Printed = Omit<Part, "text">
const screen = (name = "The screen"): Printed => ({ name, tone: "paper" })

/** What stands on the layers of each app. The text of the first one is the picture on the page. */
const APPS: Record<string, Printed[]> = {
  site: [screen(), { name: "Server", tone: "ink" }, { name: "AI", tone: "red" }, { name: "My notes", tone: "steel" }],
  skills: toolbox.map((g) => ({ name: g.name, tone: g.tone, lines: g.list.slice(0, 6) })),
  idea: [screen(), { name: "Server", tone: "ink" }, { name: "AI", tone: "red" }, { name: "Data", tone: "steel" }],
  ...Object.fromEntries(work.map((w) => [w.id, w.parts])),
}
const MOST = Math.max(...Object.values(APPS).map((a) => a.length))
const WIDE = 1.6
const DEEP = 0.034
const TURN = -0.8 // how far an open product is turned, so that every layer can be seen
const TILT = 0.3
const FOV = 28
const FAR = 10

/** The colour of a layer seen from the side. */
const EDGES = { paper: "#cfd6d9", ink: "#4a3039", red: "#a5190b", steel: "#87959b" }

/** Screens are printed with all the detail of the pictures. The other layers have large text and need less. */
const DETAIL = 1600 / W
const DETAIL_LESS = 1.25
/** How many pixels the 3D part may have at most, so that a large screen does not get slow. */
const MOST_PIXELS = 3.4e6

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const mix = (a: number, b: number, t: number) => a + (b - a) * t

type Place = { slot: HTMLElement; scene: HTMLElement; app: string; parts: HTMLElement[] }
type Pose = { x: number; y: number; w: number; h: number; open: number; step: number; app: string }
type Panel = { group: THREE.Group; face: THREE.MeshLambertMaterial | THREE.MeshBasicMaterial; body: THREE.MeshLambertMaterial; up: number; out: number; bright: number }
type Prints = { list: (THREE.CanvasTexture | null)[]; keys: string[]; source?: HTMLImageElement | HTMLVideoElement | null; film?: THREE.VideoTexture; film_at?: number }

function plate(w: number, h: number, r: number) {
  const s = new THREE.Shape()
  const [x, y] = [-w / 2, -h / 2]
  s.moveTo(x + r, y).lineTo(x + w - r, y).absarc(x + w - r, y + r, r, -Math.PI / 2, 0)
  s.lineTo(x + w, y + h - r).absarc(x + w - r, y + h - r, r, 0, Math.PI / 2)
  s.lineTo(x + r, y + h).absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI)
  s.lineTo(x, y + r).absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5)
  return s
}

export class Layers {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(FOV, 1, 1, 40)
  private body = new THREE.Group()
  private panels: Panel[] = []
  private rod: THREE.Mesh
  private ball: THREE.Mesh
  private prints = new Map<string, Prints>()
  private places: Place[] = []
  private size = { w: 0, h: 0, cw: 0, ch: 0 }
  private open = 0
  private at = 0 // where the ball is, counted in layers
  private pointer = { x: 0, y: 0, sx: 0, sy: 0 }
  private app = ""
  private going = false
  private last = 0
  private shown = false
  private times: number[] = []
  private level = 0
  private sharp = false // a slow computer draws all pixels only while the page stands still
  private input = 0 // when the visitor last scrolled or pointed
  private drawn = 0
  private dirty = true
  private before: number[] = []
  private blanks = new Map<string, THREE.CanvasTexture>()
  private waiting = 0
  private idea: ReturnType<typeof setTimeout> | null = null
  private stopListening: () => void
  private frameId = 0

  constructor(private canvas: HTMLCanvasElement, private home: HTMLElement, private calm: boolean, private giveUp: () => void) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap

    this.scene.add(new THREE.AmbientLight(0xffffff, 2.2), this.body)
    const sun = new THREE.DirectionalLight(0xffffff, 1.5)
    sun.position.set(2.2, 3.4, 6)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.2, bottom: -2.2, near: 1, far: 14 })
    sun.shadow.radius = 5
    sun.shadow.normalBias = 0.02
    this.scene.add(sun)

    const front = new THREE.ShapeGeometry(plate(WIDE, 1, 0.045), 8)
    const uv = front.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, front.attributes.position.getX(i) / WIDE + 0.5, front.attributes.position.getY(i) + 0.5)
    const back = new THREE.ExtrudeGeometry(plate(WIDE + 0.022, 1.022, 0.055), { depth: DEEP, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -DEEP - 0.002)
    const steel = new THREE.MeshLambertMaterial({ color: "#d5dbdd" })
    for (let i = 0; i < MOST; i++) {
      // The screen in front glows by itself, like a real one. Light and shadow would make its white grey.
      const [face, body] = [i ? new THREE.MeshLambertMaterial() : new THREE.MeshBasicMaterial(), new THREE.MeshLambertMaterial()]
      // Takes the sharper of the two picture sizes the graphics chip would mix.
      face.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", THREE.ShaderChunk.map_fragment.replace("texture2D( map, vMapUv )", "texture2D( map, vMapUv, -0.7 )"))
      }
      const group = new THREE.Group()
      const [a, b] = [new THREE.Mesh(front, face), new THREE.Mesh(back, body)]
      a.receiveShadow = b.castShadow = true
      group.add(a, b)
      this.body.add(group)
      this.panels.push({ group, face, body, up: 0, out: 0, bright: 1 })
    }
    this.rod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 10).rotateX(Math.PI / 2), steel)
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.058, 28, 20), new THREE.MeshPhongMaterial({ color: "#e8230f", emissive: "#7a0d04", shininess: 90 }))
    this.ball.castShadow = true
    this.body.add(this.rod, this.ball)
    this.stopListening = listen((what) => {
      // Words can arrive or be typed faster than it makes sense to print them.
      this.idea ??= setTimeout(() => {
        this.idea = null
        for (const app of ["site", "idea"]) this.prints.get(app)?.list.forEach((t, i) => t && this.print(app, i))
        if (this.app === "site") this.go()
        else this.wake()
      }, what === "turn" ? 90 : 140)
    })
  }

  /** Finds the places again. Call it when the page has changed. */
  look() {
    this.places = [...document.querySelectorAll<HTMLElement>("[data-app]")].map((slot) => {
      const scene = slot.closest<HTMLElement>("[data-scene]")!
      return { slot, scene, app: slot.dataset.app!, parts: [...scene.querySelectorAll<HTMLElement>("[data-part]")] }
    })
  }
  /** The canvas is only as large as the largest place, not as large as the window. */
  resize() {
    const [w, h] = [document.documentElement.clientWidth, innerHeight]
    const boxes = this.places.map((p) => [p.slot.clientWidth, p.slot.clientHeight])
    const cw = Math.min(w, Math.ceil(Math.max(...boxes.map((b) => b[0])) * 1.06))
    const ch = Math.ceil(Math.max(...boxes.map((b) => b[1])) * 1.08)
    if (!cw || !ch) return
    const same = Math.abs(cw - this.size.cw) < 2 && Math.abs(ch - this.size.ch) < 2
    this.size = same ? { ...this.size, w, h } : { w, h, cw, ch }
    if (!same) this.sharpen()
    this.camera.aspect = w / h
    this.dirty = true
    this.go()
  }
  /** Sets how many pixels are drawn. A slow computer gets fewer while the page moves. */
  private sharpen() {
    const { cw, ch } = this.size
    // Turned text needs more pixels than flat text, also on an ordinary screen.
    const best = Math.min(2, Math.max(1.5, Math.sqrt(MOST_PIXELS / (cw * ch))))
    this.renderer.setPixelRatio(this.sharp ? best : [best, Math.max(1.25, best * 0.8), devicePixelRatio > 1 ? 1.25 : 1][this.level])
    this.renderer.setSize(cw, ch)
    this.dirty = true
  }
  move(x: number, y: number) {
    if (this.level > 0) return
    this.pointer.x = (x / this.size.w) * 2 - 1
    this.pointer.y = (y / this.size.h) * 2 - 1
    this.go()
  }
  go = () => {
    this.input = performance.now()
    this.wake()
  }
  private wake() {
    if (this.going) return
    this.going = true
    this.last = 0
    this.frameId = requestAnimationFrame(this.tick)
  }
  dispose() {
    cancelAnimationFrame(this.frameId)
    clearTimeout(this.waiting)
    if (this.idea) clearTimeout(this.idea)
    this.going = true
    this.stopListening()
    this.prints.forEach((_, app) => this.forget(app))
    this.renderer.dispose()
    this.canvas.remove()
  }

  private tick = (time: number) => {
    const took = this.last ? time - this.last : 16
    this.last = time
    this.watch(took)
    if (this.level > 2) return
    const rest = this.level > 0 && this.app !== "site" && time - this.input > 250
    if (rest !== this.sharp) {
      this.sharp = rest
      this.sharpen()
    }
    // The ball alone does not need every frame. That leaves time for the rest of the page.
    const quiet = time - this.input > 400 && this.app === "site"
    let on = true
    if (this.dirty || time - this.drawn > (rest ? 120 : quiet ? 30 : 0)) {
      on = this.draw(clamp((time - this.drawn) / 1000, 0.001, rest ? 0.12 : 0.05))
      this.drawn = time
    }
    // A slow computer still has the sharp picture to draw.
    if (this.level > 0 && !rest && this.shown && this.app !== "site") on = true
    this.going = on && !document.hidden
    if (this.going) this.frameId = requestAnimationFrame(this.tick)
  }
  /** Counts how long frames take and makes the 3D part lighter when it is too much for this computer. */
  private watch(took: number) {
    if (this.sharp) return void (this.times = [])
    if (took > 400) return // another tab, or the page was still loading
    this.times.push(took)
    if (this.times.length < 30) return
    const middle = [...this.times].sort((a, b) => a - b)[15]
    this.times = []
    if (this.level < 2 ? middle < 27 : middle < 120) return
    this.level++
    if (this.level > 2) return this.giveUp()
    this.renderer.shadowMap.enabled = false
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.material.needsUpdate = true })
    this.sharpen()
  }

  /** How one place wants the product to look at this scroll position. */
  private wish(p: Place): Pose {
    const box = p.slot.getBoundingClientRect()
    const { h } = this.size
    let step = 0
    let open = 1
    if (p.app === "site") step = -1
    else if (p.app === "idea") {
      step = -1
      open = 1 - smooth((h * 0.75 - box.top) / (h * 0.55))
    } else {
      // The texts scroll by next to the product, or under it on a phone.
      const beside = p.parts[0]?.getBoundingClientRect().left > box.left + box.width / 2
      const line = beside ? h * (p.app === "skills" ? 0.55 : 0.42) : box.bottom + (h - box.bottom) * 0.5
      step = Math.max(0, p.parts.filter((e) => e.getBoundingClientRect().top < line).length - 1)
      if (p.app !== "skills") open = step > 0 ? 1 : 0
    }
    const over = p.scene.dataset.over
    if (over) {
      step = Number(over)
      if (step > 0) open = 1
    }
    if (p.scene.dataset.step !== String(step)) p.scene.dataset.step = String(step)
    return { x: box.left + box.width / 2, y: box.top + box.height / 2, w: box.width, h: box.height, open, step, app: p.app }
  }

  private draw(dt: number): boolean {
    const { w, h } = this.size
    if (!w || !this.places.length) return false
    // Which place is it now, and is it on the way to the next one?
    let i = 0
    this.places.forEach((p, k) => { if (p.scene.getBoundingClientRect().top <= h * 0.5) i = k })
    let from = i
    let way = 0
    for (const k of [i - 1, i]) {
      const [a, b] = [this.places[k], this.places[k + 1]]
      if (!a || !b) continue
      const [end, start] = [a.scene.getBoundingClientRect().bottom, b.scene.getBoundingClientRect().top]
      if (start - end > h * 0.7) continue
      const u = 1 - clamp((start - h * 0.24) / (h * 0.64))
      if (u > 0 && u < 1) [from, way] = [k, u]
    }
    if (way === 0) from = i
    const a = this.wish(this.places[from])
    let pose = a
    let spin = 0
    if (way > 0) {
      const b = this.wish(this.places[from + 1])
      const t = this.calm ? Math.round(way) : smooth(way)
      const closed = 1 - Math.sin(Math.PI * t) ** 0.7
      pose = {
        x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: mix(a.w, b.w, t), h: mix(a.h, b.h, t),
        open: (t < 0.5 ? a.open : b.open) * closed, step: t < 0.5 ? (t > 0.15 ? -1 : a.step) : t < 0.85 ? -1 : b.step, app: t < 0.5 ? a.app : b.app,
      }
      // It turns until only its edge is left, and comes back as the next product.
      spin = this.calm ? 0 : (t < 0.5 ? -t : 1 - t) * Math.PI
    }
    const seen = pose.y + pose.h / 2 > -60 && pose.y - pose.h / 2 < h + 60
    this.stand(way > 0 ? null : this.places[from].slot, pose)
    this.prepare(from)
    if (!seen) {
      this.shown = false
      return false
    }

    const parts = APPS[pose.app]
    const n = parts.length
    const jump = this.calm || !this.shown
    const ease = (v: number, to: number, speed: number) => (jump ? to : mix(v, to, 1 - Math.exp(-dt * speed)))
    this.shown = true
    this.open = ease(this.open, pose.open, 9)
    if (this.app !== pose.app) {
      this.app = pose.app
      this.panels.forEach((p) => { p.up = p.out = 0; p.bright = 1 })
      APPS[pose.app].forEach(({ tone }, k) => this.panels[k].body.color.set(EDGES[tone]))
    }
    this.dress(pose.app)

    const gap = mix(0.045, pose.app === "site" ? 0.62 : n > 4 ? 0.34 : 0.52, this.open)
    const deep = gap * (n - 1)
    const p = this.pointer
    p.sx = ease(p.sx, p.x, 4)
    p.sy = ease(p.sy, p.y, 4)
    const turn = mix(-0.1, pose.app === "site" ? TURN - 0.12 : TURN, this.open) + (this.calm ? 0 : p.sx * 0.06)
    const tilt = mix(0.02, TILT, this.open) + (this.calm ? 0 : p.sy * 0.04)
    this.body.rotation.set(tilt, turn + spin, 0)

    this.travel(dt, n, jump)
    this.panels.forEach((panel, k) => {
      panel.group.visible = k < n
      if (k >= n) return
      const active = pose.step === k && k > 0
      const near = clamp(1 - Math.abs(this.at - k) * 1.6)
      panel.out = ease(panel.out, active ? 1 : 0, 6)
      panel.up = ease(panel.up, pose.app === "site" ? near * 0.09 : 0, 7)
      panel.bright = ease(panel.bright, pose.step > 0 && !active && k > 0 ? 0.95 : 1, 7)
      // The active layer comes out to the side like a drawer.
      panel.group.position.set(panel.out * (n > 4 ? 1 : 1.06) * this.open, panel.up * this.open, deep / 2 - k * gap)
      panel.face.color.setScalar(panel.bright)
    })

    // As large as the place allows, open or closed, with everything inside it
    const box = { l: 9, r: -9, t: -9, b: 9 }
    const spot = new THREE.Vector3()
    const pull = new THREE.Euler(tilt, turn, 0)
    for (const { group } of this.panels.slice(0, n)) for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      spot.set(group.position.x + sx * 0.81, group.position.y + sy * 0.51, group.position.z).applyEuler(pull)
      const near = FAR / (FAR - spot.z * 2)
      box.l = Math.min(box.l, spot.x * near)
      box.r = Math.max(box.r, spot.x * near)
      box.b = Math.min(box.b, spot.y * near)
      box.t = Math.max(box.t, spot.y * near)
    }
    const unit = Math.min(pose.w / (box.r - box.l + 0.06), pose.h / (box.t - box.b + 0.1))
    const { cw, ch } = this.size
    const perPixel = (2 * FAR * Math.tan(((FOV / 2) * Math.PI) / 180)) / h
    const size = unit * perPixel
    this.body.scale.setScalar(size)
    this.body.position.set((-(box.l + box.r) / 2) * size, (-(box.t + box.b) / 2) * size, 0)
    this.camera.position.set(0, 0, FAR)
    this.camera.setViewOffset(w, h, (w - cw) / 2, (h - ch) / 2, cw, ch)

    const live = pose.app === "site"
    this.rod.visible = this.ball.visible = live && this.open > 0.3
    this.rod.position.set(0.66, -0.4, 0)
    this.rod.scale.setZ(deep + 0.5)
    this.ball.position.set(0.66, -0.4, deep / 2 - this.at * gap + 0.02)
    // Draw only when something is different. Scrolling alone moves the finished picture with the page.
    const moved = [this.open, p.sx, p.sy, spin, size, n, this.rod.visible ? this.at : 0, ...this.panels.slice(0, n).flatMap((x) => [x.out, x.up, x.bright])]
    const still = moved.length === this.before.length && moved.every((v, k) => Math.abs(v - this.before[k]) < 1e-4)
    const set = this.prints.get(pose.app)
    const frame = set?.film?.version
    const film = frame !== undefined && frame !== set!.film_at
    const fresh = this.dirty
    if (!still || fresh || film) {
      this.before = moved
      this.dirty = false
      if (film) set!.film_at = frame
      this.renderer.render(this.scene, this.camera)
    }
    const source = set?.source
    const playing = source instanceof HTMLVideoElement && !source.paused
    return !still || playing || fresh || (live && !this.calm)
  }

  /** In its place the canvas is part of the page and scrolls with it. Between two places it lies over the page. */
  private stand(slot: HTMLElement | null, pose: Pose) {
    const { canvas } = this
    const { cw, ch } = this.size
    const parent = slot ?? this.home
    if (canvas.parentElement !== parent) parent.append(canvas)
    canvas.style.position = slot ? "absolute" : "fixed"
    const [x, y] = slot ? [(slot.clientWidth - cw) / 2, (slot.clientHeight - ch) / 2] : [pose.x - cw / 2, pose.y - ch / 2]
    const place = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
    if (canvas.style.transform !== place) canvas.style.transform = place
  }

  /** The question on its way: screen, server, notes, AI, and back to the screen. */
  private travel(dt: number, n: number, jump: boolean) {
    const turn = now().turn
    let to: number
    if (!turn || turn.from === "example" || turn.done) {
      const t = (performance.now() / 5200) % 2
      to = this.calm ? 0 : smooth(((t > 1 ? 2 - t : t) - 0.12) / 0.76) * (n - 1)
      if (turn?.done && turn.from !== "example") to = 0
    } else {
      const last = turn.events.at(-1)?.e.type
      to = !last ? 1 : last === "search" ? 3 : last === "model" || last === "tools" ? 2 : 0
    }
    const step = to - this.at
    this.at = jump ? to : this.at + clamp(step, -dt * 5, dt * 5) * (Math.abs(step) < 0.4 ? 0.5 : 1)
  }

  // ---- What is printed on the layers ----

  private set(app: string) {
    let set = this.prints.get(app)
    if (!set) this.prints.set(app, (set = { list: APPS[app].map(() => null), keys: [] }))
    return set
  }
  private dress(app: string) {
    const set = this.set(app)
    // Normally everything is ready. After a jump the layers are printed one per frame, the screen first.
    this.printOne(app)
    const { source } = set
    if (source instanceof HTMLVideoElement && !source.paused && source.readyState > 1 && !set.film) {
      // The graphics chip takes the recording directly, without a copy in between.
      const film = new THREE.VideoTexture(source)
      this.fine(film)
      set.film = film
    }
    this.panels.forEach((p, i) => {
      if (i >= set.list.length) return
      const t = (i === 0 && set.film) || set.list[i] || this.blank(APPS[app][i].tone)
      if (p.face.map === t) return
      // A recording needs another way to read its colours, or it looks washed out.
      if (!p.face.map || t instanceof THREE.VideoTexture !== p.face.map instanceof THREE.VideoTexture) p.face.needsUpdate = true
      p.face.map = t
      this.dirty = true
    })
  }
  /** Prints the neighbours while nothing else is going on, one layer at a time, and forgets the ones far away. */
  private prepare(at: number) {
    if (this.waiting) return
    const near = [at, at + 1, at - 1].map((i) => this.places[i]?.app).filter(Boolean)
    this.prints.forEach((_, app) => !near.includes(app) && this.forget(app))
    if (!near.some((a) => this.set(a).list.includes(null))) return
    const work = () => {
      this.waiting = 0
      for (const app of near) {
        const t = this.printOne(app)
        if (!t) continue
        this.renderer.initTexture(t)
        return this.prepare(at)
      }
    }
    this.waiting = "requestIdleCallback" in window ? requestIdleCallback(work, { timeout: 600 }) : Number(setTimeout(work, 60))
  }
  /** Prints the next layer that is still empty. A picture that is not loaded yet comes later. */
  private printOne(app: string) {
    const { list } = this.set(app)
    for (let i = 0; i < list.length; i++) {
      if (list[i]) continue
      this.print(app, i)
      if (list[i]) return list[i]
    }
  }
  private forget(app: string) {
    const set = this.prints.get(app)
    set?.list.forEach((t) => t?.dispose())
    set?.film?.dispose()
    this.prints.delete(app)
  }
  private fine(t: THREE.Texture) {
    t.colorSpace = THREE.SRGBColorSpace
    t.generateMipmaps = true
    t.minFilter = THREE.LinearMipmapLinearFilter
    t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
  }
  /** What a layer looks like for the moment before it is printed. */
  private blank(tone: Part["tone"]) {
    let t = this.blanks.get(tone)
    if (!t) {
      const c = document.createElement("canvas")
      c.width = c.height = 4
      const pen = c.getContext("2d")!
      pen.fillStyle = TONES[tone].back
      pen.fillRect(0, 0, 4, 4)
      t = new THREE.CanvasTexture(c)
      t.colorSpace = THREE.SRGBColorSpace
      this.blanks.set(tone, t)
    }
    return t
  }
  private paper(app: string, i: number) {
    const c = document.createElement("canvas")
    const detail = i === 0 && app !== "skills" && this.size.w >= 900 ? DETAIL : DETAIL_LESS
    c.width = W * detail
    c.height = H * detail
    const pen = c.getContext("2d")!
    pen.scale(detail, detail)
    pen.imageSmoothingQuality = "high"
    const t = new THREE.CanvasTexture(c)
    this.fine(t)
    return t
  }
  private print(app: string, i: number) {
    const set = this.set(app)
    const part = APPS[app][i]
    // What will be on it. The same text is never printed twice.
    let picture: HTMLImageElement | null = null
    let key = "once"
    if (app === "site") {
      const turn = now().turn
      const seen = turn ? (i === 0 ? [turn.question, textOf(turn)] : i === 1 ? 0 : i === 2 ? find(turn, "model") : find(turn, "search").at(-1)?.hits) : 0
      key = JSON.stringify(seen ?? 0)
    } else if (app === "idea" && i === 0) key = now().message
    else if (i === 0 && app !== "skills") {
      const source = (set.source ??= this.places.find((p) => p.app === app)?.slot.querySelector<HTMLImageElement | HTMLVideoElement>("video, img"))
      if (!source) return
      // A recording shows its first picture until it plays.
      picture = source instanceof HTMLVideoElement ? this.poster(source) : source
      if (!picture.complete || !picture.naturalWidth) {
        picture.loading = "eager"
        return
      }
    }
    if (set.keys[i] === key) return
    set.keys[i] = key
    const t = (set.list[i] ??= this.paper(app, i))
    const c = (t.image as HTMLCanvasElement).getContext("2d")!
    if (app === "site") this.printSite(c, i)
    else if (app === "idea" && i === 0) drawIdea(c, now().message)
    else if (picture) c.drawImage(picture, 0, 0, picture.naturalWidth, Math.min(picture.naturalHeight, (picture.naturalWidth * H) / W), 0, 0, W, H)
    else drawPart(c, part)
    t.needsUpdate = true
    this.dirty = true
  }
  private posters = new Map<string, HTMLImageElement>()
  private poster(v: HTMLVideoElement) {
    let img = this.posters.get(v.poster)
    if (!img) {
      img = new Image()
      img.onload = this.go
      img.src = v.poster
      this.posters.set(v.poster, img)
    }
    return img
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
