import * as THREE from "three"
import { toolbox } from "@/content/cv"
import { work, type Part } from "@/content/projects"
import { pieces } from "@/content/knowledge"
import { find, textOf } from "@/components/ask/use-ask"
import { listen, now } from "@/lib/live"
import { H, W, drawChat, drawIdea, drawPart } from "./draw"

/**
 * One product in 3D: its screen in front, and behind it the parts that make it
 * work. The same object moves through the whole page. Every `[data-app]` in the
 * page is a place where it can stand, and scrolling decides which one, how far
 * it is open and which part is lifted out.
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

/** The prints have a little more detail than the screen can show, so that text stays sharp. */
const DETAIL = 1600 / W
const DETAIL_PHONE = 1.25

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const mix = (a: number, b: number, t: number) => a + (b - a) * t

type Place = { slot: HTMLElement; scene: HTMLElement; app: string; parts: HTMLElement[] }
type Pose = { x: number; y: number; w: number; h: number; open: number; step: number; app: string }
type Panel = { group: THREE.Group; face: THREE.MeshLambertMaterial; body: THREE.MeshLambertMaterial; up: number; out: number; bright: number }
type Prints = { list: THREE.CanvasTexture[]; used: number; source?: HTMLImageElement | HTMLVideoElement | null; frame: number }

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
  private size = { w: 0, h: 0 }
  private open = 0
  private at = 0 // where the ball is, counted in layers
  private pointer = { x: 0, y: 0, sx: 0, sy: 0 }
  private app = ""
  private going = false
  private last = 0
  private shown = false
  private slow = 0
  private before: number[] = []
  private stopListening: () => void
  private frameId = 0

  constructor(private canvas: HTMLCanvasElement, private calm: boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
    // Turned text needs more pixels than flat text, also on an ordinary screen.
    this.renderer.setPixelRatio(clamp(devicePixelRatio, 1.5, 2))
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
      const [face, body] = [new THREE.MeshLambertMaterial(), new THREE.MeshLambertMaterial()]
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
      this.prints.get(what === "turn" ? "site" : "idea")?.list.forEach((_, i) => this.print(what === "turn" ? "site" : "idea", i))
      this.go()
    })
  }

  /** Finds the places again. Call it when the page has changed. */
  look() {
    this.places = [...document.querySelectorAll<HTMLElement>("[data-app]")].map((slot) => {
      const scene = slot.closest<HTMLElement>("[data-scene]")!
      return { slot, scene, app: slot.dataset.app!, parts: [...scene.querySelectorAll<HTMLElement>("[data-part]")] }
    })
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (!w || !h || (w === this.size.w && h === this.size.h)) return
    this.size = { w, h }
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.go()
  }
  move(x: number, y: number) {
    this.pointer.x = (x / this.size.w) * 2 - 1
    this.pointer.y = (y / this.size.h) * 2 - 1
    this.go()
  }
  go = () => {
    if (this.going) return
    this.going = true
    this.last = performance.now()
    this.frameId = requestAnimationFrame(this.tick)
  }
  dispose() {
    cancelAnimationFrame(this.frameId)
    this.going = true
    this.stopListening()
    this.prints.forEach((p) => p.list.forEach((t) => t.dispose()))
    this.renderer.dispose()
  }

  private tick = (time: number) => {
    const took = time - this.last
    const dt = clamp(took / 1000, 0.001, 0.05)
    this.last = time
    // A weak graphics chip gets fewer pixels, but never so few that text gets blurred.
    this.slow = took > 45 ? this.slow + 1 : Math.max(0, this.slow - 3)
    const least = devicePixelRatio > 1 ? 1.5 : 1
    if (this.slow > 60 && this.renderer.getPixelRatio() > least) {
      this.slow = 0
      this.renderer.setPixelRatio(least)
      this.renderer.setSize(this.size.w, this.size.h, false)
    }
    const seen = this.draw(dt)
    this.going = seen && !document.hidden
    if (this.going) this.frameId = requestAnimationFrame(this.tick)
  }

  /** How one place wants the product to look at this scroll position. */
  private wish(p: Place): Pose {
    const box = p.slot.getBoundingClientRect()
    const scene = p.scene.getBoundingClientRect()
    const { h } = this.size
    const n = Math.max(1, p.parts.length)
    let step = 0
    let open = 1
    if (p.app === "site") step = -1
    else if (p.app === "idea") {
      step = -1
      open = 1 - smooth((h * 0.75 - box.top) / (h * 0.55))
    } else if (scene.height > h * 1.4 && getComputedStyle(p.slot.parentElement!).position === "sticky") {
      // The section stands still while the parts are shown one after the other.
      const through = clamp(-scene.top / (scene.height - h))
      step = Math.min(n - 1, Math.floor(through * n))
      if (p.app !== "skills") open = smooth((through * n - 0.72) / 0.5)
    } else {
      // The texts scroll by next to the product, or under it on a phone.
      const beside = p.parts[0]?.getBoundingClientRect().left > box.left + box.width / 2
      const line = beside ? h * 0.55 : box.bottom + (h - box.bottom) * 0.5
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
      const u = 1 - clamp((start - h * 0.12) / (h * 0.76))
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
    const seen = pose.y + pose.h > -40 && pose.y - pose.h < h + 40
    if (!seen) {
      if (this.shown) this.renderer.clear()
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
      panel.bright = ease(panel.bright, pose.step > 0 && !active ? 0.95 : 1, 7)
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
    const perPixel = (2 * FAR * Math.tan(((FOV / 2) * Math.PI) / 180)) / h
    const size = unit * perPixel
    this.body.scale.setScalar(size)
    this.body.position.set((-(box.l + box.r) / 2) * size, (-(box.t + box.b) / 2) * size, 0)
    this.camera.position.set(0, 0, FAR)
    this.camera.setViewOffset(w, h, w / 2 - pose.x, h / 2 - pose.y, w, h)

    const live = pose.app === "site"
    this.rod.visible = this.ball.visible = live && this.open > 0.3
    this.rod.position.set(0.66, -0.4, 0)
    this.rod.scale.setZ(deep + 0.5)
    this.ball.position.set(0.66, -0.4, deep / 2 - this.at * gap + 0.02)
    this.renderer.render(this.scene, this.camera)
    // Rest when nothing moves any more. Scrolling, pointing and playing start it again.
    const moved = [this.open, p.sx, p.sy, pose.x, pose.y, size, ...this.panels.slice(0, n).flatMap((x) => [x.out, x.bright])]
    const still = moved.every((v, k) => Math.abs(v - (this.before[k] ?? 9)) < 1e-4) && moved.length === this.before.length
    this.before = moved
    const source = this.prints.get(pose.app)?.source
    const playing = source instanceof HTMLVideoElement ? !source.paused : Boolean(source && !source.complete)
    return !still || playing || (live && !this.calm)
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

  private dress(app: string) {
    let set = this.prints.get(app)
    if (!set) {
      set = { list: APPS[app].map(() => this.paper()), used: 0, frame: 0 }
      this.prints.set(app, set)
      APPS[app].forEach((_, i) => this.print(app, i))
      // Only the last few products stay in the memory of the graphics chip.
      const old = [...this.prints].sort((x, y) => x[1].used - y[1].used).filter(([k]) => k !== app)
      while (old.length > 2) {
        const [name, gone] = old.shift()!
        gone.list.forEach((t) => t.dispose())
        this.prints.delete(name)
      }
    }
    set.used = performance.now()
    this.panels.forEach((p, i) => {
      const t = set.list[i]
      if (t && p.face.map !== t) {
        const first = !p.face.map
        p.face.map = t
        p.face.needsUpdate = first
      }
    })
    // A recording keeps playing on the first layer.
    const s = set.source
    if (s instanceof HTMLVideoElement && !s.paused && performance.now() - set.frame > 60) this.print(app, 0)
    else if (s && set.frame === 0) this.print(app, 0)
  }
  private paper() {
    const c = document.createElement("canvas")
    const detail = this.size.w < 900 ? DETAIL_PHONE : DETAIL
    c.width = W * detail
    c.height = H * detail
    const pen = c.getContext("2d")!
    pen.scale(detail, detail)
    pen.imageSmoothingQuality = "high"
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = this.renderer.capabilities.getMaxAnisotropy()
    return t
  }
  private print(app: string, i: number) {
    const set = this.prints.get(app)
    const t = set?.list[i]
    if (!set || !t) return
    const c = (t.image as HTMLCanvasElement).getContext("2d")!
    const part = APPS[app][i]
    if (app === "site") this.printSite(c, i)
    else if (app === "idea" && i === 0) drawIdea(c, now().message)
    else if (i === 0 && app !== "skills") {
      const source = (set.source ??= this.places.find((p) => p.app === app)?.slot.querySelector<HTMLImageElement | HTMLVideoElement>("video, img"))
      if (!source) return
      const video = source instanceof HTMLVideoElement
      const [sw, sh] = video ? [source.videoWidth, source.videoHeight] : [source.naturalWidth, source.naturalHeight]
      if (!sw || (video && source.readyState < 2)) {
        // Not loaded yet. A recording shows its first picture until it plays.
        if (!video) {
          source.loading = "eager"
          return
        }
        const poster = this.poster(source)
        if (!poster.naturalWidth) return
        c.drawImage(poster, 0, 0, W, H)
      } else {
        c.drawImage(source, 0, 0, sw, Math.min(sh, (sw * H) / W), 0, 0, W, H)
        set.frame = performance.now()
      }
    } else drawPart(c, part)
    t.needsUpdate = true
  }
  private posters = new Map<string, HTMLImageElement>()
  private poster(v: HTMLVideoElement) {
    let img = this.posters.get(v.poster)
    if (!img) {
      img = new Image()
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
