import * as THREE from "three"
import { toolbox } from "@/content/cv"
import { work, type Part } from "@/content/projects"
import { pieces } from "@/content/knowledge"
import { find, textOf } from "@/components/ask/use-ask"
import { listen, now } from "@/lib/live"
import { H, TONES, W, drawChat, drawIdea, drawPart } from "./draw"

/**
 * One product in 3D: its screen in front, and behind it the parts that make it
 * work. Every `[data-app]` in the page is a place with its own picture, so the
 * browser scrolls the products together with the text. One hidden 3D canvas
 * draws the places that can be seen. Scrolling only decides what a product
 * should do next. The movement itself always takes its own time.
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

/** Something that moves softly: it starts slowly, ends slowly and never jumps. */
type Soft = { x: number; v: number }
const soft = (x = 0): Soft => ({ x, v: 0 })
function follow(s: Soft, to: number, speed: number, dt: number) {
  const off = s.x - to
  const push = (s.v + speed * off) * dt
  const fade = Math.exp(-speed * dt)
  s.x = to + (off + push) * fade
  s.v = (s.v - speed * push) * fade
  if (Math.abs(s.x - to) < 0.003 && Math.abs(s.v) < 0.04) [s.x, s.v] = [to, 0]
  return s.x
}

type Place = {
  slot: HTMLElement; scene: HTMLElement; app: string; parts: HTMLElement[]
  canvas: HTMLCanvasElement; pen: ImageBitmapRenderingContext | CanvasRenderingContext2D
  open: Soft; turn: Soft; layers: { up: Soft; out: Soft; bright: Soft }[]
  before: number[]; painted: boolean; dirty: boolean
}
type Pose = { open: number; turn: number; step: number }
type Panel = { group: THREE.Group; face: THREE.MeshLambertMaterial | THREE.MeshBasicMaterial; body: THREE.MeshLambertMaterial }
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
  private at = 0 // where the ball is, counted in layers
  private pointer = { x: 0, y: 0, sx: soft(), sy: soft() }
  private only = false // only the product at the top of the page can be seen
  private going = false
  private last = 0
  private times: number[] = []
  private level = 0
  private sharp = false // a slow computer draws all pixels only while the page stands still
  private input = 0 // when the visitor last scrolled or pointed
  private drawn = 0
  private scrolled = 0
  private rush = 0 // until when the page counts as being flicked
  private speed = 0
  /** The picture the graphics chip is working on. The page never waits for it. */
  private pending: { place: Place; fence: WebGLSync | null; since: number } | null = null
  private next: Place | null = null // a place further down that is ready for its first picture
  private latest = -1 // the place that was drawn last
  private settled = false // no product is moving any more
  private effort = 16 // how long the last picture took
  private flowed = 0 // when the page last moved
  private main = 0 // the place nearest to the middle of the window
  private over = false
  private blanks = new Map<string, THREE.CanvasTexture>()
  private waiting = 0
  private idea: ReturnType<typeof setTimeout> | null = null
  private stopListening: () => void
  private frameId = 0

  constructor(private canvas: HTMLCanvasElement | OffscreenCanvas, private calm: boolean, private giveUp: () => void) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: canvas instanceof HTMLCanvasElement })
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
      this.panels.push({ group, face, body })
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
        if (this.only) this.go()
        else this.wake()
      }, what === "turn" ? 90 : 140)
    })
  }

  /** Finds the places and gives each one its own picture. */
  look() {
    this.places = [...document.querySelectorAll<HTMLElement>("[data-app]")].map((slot) => {
      const scene = slot.closest<HTMLElement>("[data-scene]")!
      const canvas = document.createElement("canvas")
      canvas.className = "stage"
      canvas.setAttribute("aria-hidden", "true")
      slot.append(canvas)
      const app = slot.dataset.app!
      return {
        slot, scene, app, parts: [...scene.querySelectorAll<HTMLElement>("[data-part]")],
        canvas, pen: canvas.getContext(this.canvas instanceof HTMLCanvasElement ? "2d" : "bitmaprenderer") as Place["pen"],
        open: soft(), turn: soft(), layers: APPS[app].map(() => ({ up: soft(), out: soft(), bright: soft(1) })),
        before: [], painted: false, dirty: true,
      }
    })
  }
  /** The 3D canvas is only as large as the largest place, not as large as the window. */
  resize() {
    const [w, h] = [document.documentElement.clientWidth, innerHeight]
    const boxes = this.places.map((p) => this.room(p.slot))
    const cw = Math.max(...boxes.map((b) => b[0]))
    const ch = Math.max(...boxes.map((b) => b[1]))
    if (!cw || !ch) return
    const same = Math.abs(cw - this.size.cw) < 2 && Math.abs(ch - this.size.ch) < 2
    this.size = same ? { ...this.size, w, h } : { w, h, cw, ch }
    if (!same) this.sharpen()
    this.camera.aspect = w / h
    this.pending = null
    this.places.forEach((p) => (p.dirty = true))
    this.go()
  }
  /** How large the picture of a place is: a little larger than the place, for what sticks out. */
  private room(slot: HTMLElement) {
    return [Math.min(document.documentElement.clientWidth, Math.ceil(slot.clientWidth * 1.06)), Math.ceil(slot.clientHeight * 1.08)]
  }
  /** Sets how many pixels are drawn. A slow computer gets fewer while the page moves. */
  private sharpen() {
    const { cw, ch } = this.size
    // Turned text needs more pixels than flat text, also on an ordinary screen.
    const best = Math.min(2, Math.max(1.5, Math.sqrt(MOST_PIXELS / (cw * ch))))
    this.renderer.setPixelRatio(this.sharp ? best : [best, Math.max(1.25, best * 0.8), devicePixelRatio > 1 ? 1.25 : 1][this.level])
    this.renderer.setSize(cw, ch, false)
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
    this.over = true
    if (this.idea) clearTimeout(this.idea)
    this.going = true
    this.stopListening()
    this.prints.forEach((_, app) => this.forget(app))
    this.renderer.dispose()
    this.places.forEach((p) => {
      p.canvas.remove()
      delete p.slot.dataset.drawn
    })
  }

  private tick = (time: number) => {
    const took = this.last ? time - this.last : 16
    this.last = time
    this.collect(time)
    if (this.level > 2) return
    // While the page moves, the finished pictures just move with it. Scrolling needs the graphics chip for itself.
    this.speed = mix(this.speed, Math.abs(scrollY - this.scrolled) / Math.max(8, took), 0.5)
    if (this.scrolled !== scrollY) this.flowed = time
    this.scrolled = scrollY
    if (this.speed > (this.level ? 0.02 : 0.3)) this.rush = time + (this.level ? 120 : 80)
    const rushing = time < this.rush
    if (rushing) this.settled = false

    // The sharp picture comes when the movement is over, not in the middle of it.
    const rest = this.level > 0 && !this.only && !rushing && this.settled
    if (rest !== this.sharp && !rushing && !this.pending) {
      this.sharp = rest
      this.sharpen()
      if (rest) this.places.forEach((p) => (p.dirty = true))
    }
    // The ball alone does not need every frame. That leaves time for the rest of the page.
    const quiet = time - this.input > 400 && this.only
    let on = true
    if (!rushing && time - this.drawn > (rest ? clamp(this.effort * 1.5, 33, 250) : quiet || this.level > 1 ? 30 : 0)) {
      on = this.draw(clamp((time - this.drawn) / 1000, 0.001, 0.05))
      this.drawn = time
    }
    // A slow computer still has the sharp picture to draw.
    if (this.level > 0 && !rest && !this.only) on = true
    this.going = (on || !!this.pending) && !document.hidden
    if (this.going) this.frameId = requestAnimationFrame(this.tick)
  }
  /** Puts the picture into the page as soon as it is finished. */
  private collect(time: number) {
    if (!this.pending) return
    const { place, fence, since } = this.pending
    const gl = this.renderer.getContext() as WebGL2RenderingContext
    if (gl.isContextLost()) return // the page shows flat pictures now
    if (fence && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED && time - since < 2000) return
    if (fence) gl.deleteSync(fence)
    this.pending = null
    this.show(place)
    this.effort = time - since
    this.watch(this.effort)
  }
  /** Counts how long pictures take and makes the 3D part lighter when it is too much for this computer. */
  private watch(took: number) {
    if (this.sharp) return void (this.times = [])
    this.times.push(took)
    if (this.times.length < 12) return
    const middle = [...this.times].sort((a, b) => a - b)[6]
    this.times = []
    if (middle < [24, 42, 400][this.level]) return
    this.level++
    if (this.level > 2) return this.giveUp()
    if (this.level === 2) {
      this.renderer.shadowMap.enabled = false
      this.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.material.needsUpdate = true })
    }
    this.sharpen()
    this.places.forEach((p) => (p.dirty = true))
  }

  /** How one place wants the product to look at this scroll position. */
  private wish(p: Place, box: DOMRect): Pose {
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
    // It arrives a little turned and faces you when it is in its place.
    const turn = p.app === "site" || p.app === "idea" ? 0 : -0.55 * smooth((box.top / h - 0.28) / 0.6)
    return { open, turn, step }
  }

  /** Moves and draws the places that can be seen. Says if there is more to do. */
  private draw(dt: number): boolean {
    const { h } = this.size
    if (!this.places.length || !h) return false
    const boxes = this.places.map((p) => p.slot.getBoundingClientRect())
    const seen = this.places.map((_, i) => i).filter((i) => boxes[i].bottom > -60 && boxes[i].top < h + 60)
    const middle = (i: number) => Math.abs(boxes[i].top + boxes[i].height / 2 - h / 2)
    const main = boxes.reduce((a, _, i) => (middle(i) < middle(a) ? i : a), 0)
    this.only = seen.length === 1 && this.places[seen[0]].app === "site"
    this.prepare(main)

    const p = this.pointer
    follow(p.sx, p.x, 6, dt)
    follow(p.sy, p.y, 6, dt)
    let more = false
    this.settled = true
    if (this.next && !this.pending) {
      const { next } = this
      this.next = null
      if (!next.painted && this.ready(next.app)) this.step(next, this.wish(next, next.slot.getBoundingClientRect()), 0)
    }
    // One picture at a time. If two products can be seen, they take turns.
    if (seen[0] === this.latest) seen.push(seen.shift()!)
    for (const i of seen) {
      const place = this.places[i]
      // The picture that is there stays until everything new is ready.
      if (!this.ready(place.app)) {
        this.printOne(place.app)
        this.settled = false
        more = true
        continue
      }
      if (this.step(place, this.wish(place, boxes[i]), place.painted && !this.calm ? dt : 0)) more = true
    }
    return more
  }

  /** Moves one product a little and draws it if anything changed. Without time it is there at once. */
  private step(place: Place, pose: Pose, dt: number): boolean {
    const { app, layers } = place
    const n = layers.length
    const go = (s: Soft, to: number, speed: number) => {
      if (dt) return follow(s, to, speed, dt)
      s.v = 0
      return (s.x = to)
    }
    const open = go(place.open, pose.open, 11)
    const gap = mix(0.045, app === "site" ? 0.62 : n > 4 ? 0.34 : 0.52, open)
    const { sx, sy } = this.pointer
    const turn = mix(-0.1, app === "site" ? TURN - 0.12 : TURN, open) + go(place.turn, pose.turn * (1 - open), 8) + (this.calm ? 0 : sx.x * 0.06)
    const tilt = mix(0.02, TILT, open) + (this.calm ? 0 : sy.x * 0.04)
    const live = app === "site"
    if (live) this.travel(dt, n, !dt)
    layers.forEach((l, k) => {
      const active = pose.step === k && k > 0
      go(l.out, active ? 1 : 0, 10)
      go(l.up, live ? clamp(1 - Math.abs(this.at - k) * 1.6) * 0.09 : 0, 12)
      go(l.bright, pose.step > 0 && !active && k > 0 ? 0.95 : 1, 10)
    })

    // Draw only when something is different. Scrolling alone moves the finished picture with the page.
    const moved = [open, turn, tilt, live && open > 0.3 ? this.at : 0, ...layers.flatMap((l) => [l.out.x, l.up.x, l.bright.x])]
    const still = moved.length === place.before.length && moved.every((v, k) => Math.abs(v - place.before[k]) < 1e-4)
    if (!still) this.settled = false
    const set = this.prints.get(app)
    const frame = set?.film?.version
    const film = frame !== undefined && frame !== set!.film_at
    this.dress(place)
    const fresh = place.dirty
    const changed = !still || fresh || film
    if (changed && !this.pending) {
      this.latest = this.places.indexOf(place)
      place.before = moved
      place.dirty = false
      if (film) set!.film_at = frame
      this.paint(place, open, gap, turn, tilt)
    }
    const source = set?.source
    const playing = source instanceof HTMLVideoElement && !source.paused
    return changed || playing || (live && !this.calm)
  }

  /** Starts to draw one product. */
  private paint(place: Place, open: number, gap: number, turn: number, tilt: number) {
    const { w, h } = this.size
    const { app, layers, slot } = place
    const n = layers.length
    const deep = gap * (n - 1)
    this.body.rotation.set(tilt, turn, 0)
    this.panels.forEach((panel, k) => {
      panel.group.visible = k < n
      if (k >= n) return
      const l = layers[k]
      // The active layer comes out to the side like a drawer.
      panel.group.position.set(l.out.x * (n > 4 ? 1 : 1.06) * open, l.up.x * open, deep / 2 - k * gap)
      panel.face.color.setScalar(l.bright.x)
      panel.body.color.set(EDGES[APPS[app][k].tone])
    })

    // As large as the place allows, open or closed, with everything inside it
    const box = { l: 9, r: -9, t: -9, b: 9 }
    const spot = new THREE.Vector3()
    for (const { group } of this.panels.slice(0, n)) for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      spot.set(group.position.x + sx * 0.81, group.position.y + sy * 0.51, group.position.z).applyEuler(this.body.rotation)
      const near = FAR / (FAR - spot.z * 2)
      box.l = Math.min(box.l, spot.x * near)
      box.r = Math.max(box.r, spot.x * near)
      box.b = Math.min(box.b, spot.y * near)
      box.t = Math.max(box.t, spot.y * near)
    }
    const unit = Math.min(slot.clientWidth / (box.r - box.l + 0.06), slot.clientHeight / (box.t - box.b + 0.1))
    const size = (unit * 2 * FAR * Math.tan(((FOV / 2) * Math.PI) / 180)) / h
    this.body.scale.setScalar(size)
    this.body.position.set((-(box.l + box.r) / 2) * size, (-(box.t + box.b) / 2) * size, 0)

    this.rod.visible = this.ball.visible = app === "site" && open > 0.3
    this.rod.position.set(0.66, -0.4, 0)
    this.rod.scale.setZ(deep + 0.5)
    this.ball.position.set(0.66, -0.4, deep / 2 - this.at * gap + 0.02)

    // Every picture is as large as the 3D canvas, with the product in the middle.
    const { cw, ch } = this.size
    this.camera.position.set(0, 0, FAR)
    this.camera.setViewOffset(w, h, (w - cw) / 2, (h - ch) / 2, cw, ch)
    this.renderer.render(this.scene, this.camera)

    const gl = this.renderer.getContext() as WebGL2RenderingContext
    this.pending = { place, fence: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), since: performance.now() }
    gl.flush()
  }
  private show(place: Place) {
    const { canvas, slot } = place
    const { cw, ch } = this.size
    canvas.style.width = `${cw}px`
    canvas.style.height = `${ch}px`
    canvas.style.transform = `translate(${Math.round((slot.clientWidth - cw) / 2)}px, ${Math.round((slot.clientHeight - ch) / 2)}px)`
    if (place.pen instanceof CanvasRenderingContext2D) {
      // Only for old browsers: copies the picture
      canvas.width = this.canvas.width
      canvas.height = this.canvas.height
      place.pen.drawImage(this.canvas, 0, 0)
    } else if (!(this.canvas instanceof HTMLCanvasElement)) {
      // Hands the picture over without copying it
      place.pen.transferFromImageBitmap(this.canvas.transferToImageBitmap())
    }
    if (!place.painted) {
      place.painted = true
      slot.dataset.drawn = ""
    }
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
  private ready(app: string) {
    return !this.set(app).list.includes(null)
  }
  /** Puts the prints of an app on the layers. */
  private dress(place: Place) {
    const { app } = place
    const set = this.set(app)
    const { source } = set
    if (source instanceof HTMLVideoElement && !source.paused && source.readyState > 1 && !set.film) {
      // The graphics chip takes the recording directly, without a copy in between.
      const film = new THREE.VideoTexture(source)
      this.fine(film)
      set.film = film
      place.dirty = true
    }
    this.panels.forEach((p, i) => {
      if (i >= set.list.length) return
      const t = (i === 0 && set.film) || set.list[i] || this.blank(APPS[app][i].tone)
      if (p.face.map === t) return
      // A recording needs another way to read its colours, or it looks washed out.
      if (!p.face.map || t instanceof THREE.VideoTexture !== p.face.map instanceof THREE.VideoTexture) p.face.needsUpdate = true
      p.face.map = t
    })
  }
  /**
   * While nothing else is going on: prints the neighbours, one layer at a time,
   * and draws a first picture of every place, so that a flick through the page
   * never meets an empty one. Prints that are far away are forgotten.
   */
  private prepare(at: number) {
    this.main = at
    if (this.waiting) return
    const near = [at, at + 1, at - 1].map((i) => this.places[i]?.app).filter(Boolean)
    const first = this.places.find((p) => !p.painted && !near.includes(p.app)) ?? null
    // A computer keeps all prints, so nothing has to be made again. A phone has less memory for them.
    if (this.size.w < 900) this.prints.forEach((_, app) => !near.includes(app) && app !== first?.app && this.forget(app))
    const todo = near.find((a) => !this.ready(a)) ?? this.places.find((p) => !p.painted || (this.size.w >= 900 && !this.ready(p.app)))?.app
    if (!todo) return
    const work = () => {
      this.waiting = 0
      if (this.over) return
      // Never while the page moves
      if (performance.now() - this.flowed < 300) return later(150)
      const t = this.printOne(todo)
      if (t) this.renderer.initTexture(t)
      const place = this.places.find((p) => p.app === todo)!
      const done = this.ready(todo)
      if (done && !place.painted) {
        this.next = place
        this.wake()
        return later(40)
      }
      // A picture that is still loading gets some time.
      if (t || done) this.prepare(this.main)
      else later(200)
    }
    const later = (ms: number) => {
      this.waiting = Number(setTimeout(() => { this.waiting = 0; this.prepare(this.main) }, ms))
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
      // Unpacked in the background, because that takes long for a large picture.
      if (!this.unpacked.has(picture)) {
        if (this.unpacking.has(picture)) return
        const img = picture
        this.unpacking.add(img)
        img.loading = "eager"
        void img.decode().then(() => { this.unpacked.add(img); this.wake() }, () => {}).finally(() => this.unpacking.delete(img))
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
    // Once it is on the graphics chip, the copy in memory is not needed. Only these two can change later.
    if (app !== "site" && app !== "idea") t.onUpdate = () => { c.canvas.width = c.canvas.height = 0; t.onUpdate = () => {} }
    this.places.forEach((p) => { if (p.app === app) p.dirty = true })
  }
  private unpacked = new WeakSet<HTMLImageElement>()
  private unpacking = new WeakSet<HTMLImageElement>()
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
