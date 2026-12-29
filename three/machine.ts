import * as THREE from "three"
import type { MachineEvent } from "@/lib/events"
import { Actors, play } from "./actors"
import { BIG, Builder, COLORS, Kit, SMALL, UP, clamp, daylight, makeRenderer, path, rail, rollTo, sunlight, table, v } from "./kit"

export type Pin = { id: string; title: string; x: number; y: number }
export type Place = { x: number; y: number; w: number; h: number } // the part of the canvas for the machine, 0 to 1

// ---------- Where things stand ----------
const BOARD = v(0.2, 5.75, -0.2)
const BOARD_R = 2.75
const RING = 2.38
const PINS = 2.0
const U = v(1, 0, 0)
const N = v(0, 0.72, 0.694).normalize()
const W = N.clone().cross(U).normalize() // up along the board
const onBoard = (a: number, b: number, lift = 0) => BOARD.clone().addScaledVector(U, a).addScaledVector(W, b).addScaledVector(N, lift)
const ringAt = (angle: number) => onBoard(Math.cos(angle) * RING, Math.sin(angle) * RING, BIG)

const FUNNELS = [v(-2.65, 3.0, 1.9), v(0, 2.72, 2.0), v(2.65, 2.44, 1.9)]
const FUNNEL_R = 1.05
const HOLE = 0.31
const DEPTH = 0.95
const depthAt = (r: number) => -DEPTH + DEPTH * Math.pow(clamp((r - HOLE) / (FUNNEL_R - HOLE)), 1 / 2.7)

const BEAM = v(0, 1.02, 1.95)
const BEAM_HALF = 3.55
const LIFT_X = 4.15
const LIFT_LOW = 0.75
const LIFT_HIGH = 8.25
const CUPS = 18
const LEFT_IN = (128 * Math.PI) / 180
const RIGHT_IN = (52 * Math.PI) / 180
const GATE = v(2.5, 0.72, 4.05)

const into = (p: THREE.Vector3): [number, number, number] => [p.x, p.y, p.z]
const lip = onBoard(0, -BOARD_R + 0.1, BIG)
const T1 = path([-3.3, 8.35, 0.2], [-3.25, 8.02, 0.08], [-2.85, 7.82, -0.5], [-2.25, 7.65, -1.05], into(ringAt(LEFT_IN)))
const R2 = path(into(lip), [0.12, 3.66, 2.05], [-0.6, 3.52, 1.75], [-1.6, 3.42, 1.15], [-2.65, 3.3, 1.08])
const LINKS = [
  path([-2.65, 3.2, 2.76], [-1.6, 3.12, 2.95], [-0.95, 3.06, 2.98], [0, 2.94, 2.86]),
  path([0, 2.92, 2.86], [1.0, 2.86, 3.0], [1.7, 2.8, 2.95], [2.65, 2.66, 2.76]),
]
const R3 = path([3.55, 1.0, 1.95], [3.95, 0.92, 1.72], [LIFT_X, 0.86, 1.2], [LIFT_X, 0.82, 0.62])
const R4 = path([LIFT_X, 8.2, 0.55], [3.85, 8.02, -0.2], [3.1, 7.8, -0.85], into(ringAt(RIGHT_IN)))
const R5 = path([LIFT_X, 4.5, 0.62], [3.7, 4.36, 1.25], [2.7, 4.12, 1.75], [1.4, 3.86, 2.1], [0.12, 3.66, 2.05])
const R6 = path([3.55, 1.0, 1.95], [4.05, 0.92, 2.5], [3.95, 0.82, 3.5], [3.3, 0.76, 4.05], into(GATE))
const TO_BOX = path(into(GATE), [1.7, 0.7, 4.05], [0.95, 0.72, 4.05])
const TRAY = v(-4.45, 0.62, 2.25)

type Actor = { ball: THREE.Mesh; radius: number }
type Tag = { el: HTMLElement; group: string; at: () => THREE.Vector3; until: number; y: number }

export class Machine {
  private kit = new Kit()
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(24, 1, 1, 80)
  private actors = new Actors()
  private feed: MachineEvent[] = []
  private read = 0
  private balls: Actor[] = []
  private hero!: Actor
  private pinMesh!: THREE.InstancedMesh
  private headMesh!: THREE.InstancedMesh
  private pinUp: number[]
  private pinTo: number[]
  private pinGlow: number[]
  private cups!: THREE.InstancedMesh
  private belt = 0
  private beltSpeed = 0.35
  private beltWanted = 0.35
  private beam = new THREE.Group()
  private beamTo = 0
  private lids: THREE.Object3D[] = []
  private lidTo = [0, 0, 0]
  private lamps: THREE.MeshPhysicalMaterial[] = []
  private arms: THREE.Object3D[] = []
  private armTo = [0, 0]
  private bar!: THREE.Object3D
  private barTo = 0
  private stopper!: THREE.Object3D
  private stopTo = 0
  private gateBall: Actor | null = null
  private broken = { model: false, search: false }
  private tags = new Map<string, Tag>()
  private place: Place = { x: 0, y: 0, w: 1, h: 1 }
  private size = { w: 1, h: 1 }
  private view = { yaw: -0.2, pitch: 0.34, yawTo: 0, pitchTo: 0, x: 0, y: 0, dist: 30, zoom: 0, zoomTo: 0 }
  private look = v(0, 4.4, 0.6)
  private lookTo = v(0, 4.4, 0.6)
  private frame = 0
  private last = 0
  private clock = 0
  private visible = true
  private slowFrames = { n: 0, sum: 0, level: 0 }
  private hover = -1
  private gone = false
  detailed = false
  onArrive: () => void = () => {}
  onPin: (id: string) => void = () => {}
  onTooSlow: () => void = () => {}
  onSound: (kind: "roll" | "click" | "bell" | "pin", power: number) => void = () => {}

  constructor(private canvas: HTMLCanvasElement, private overlay: HTMLElement, private pins: Pin[], private calm: boolean) {
    this.renderer = makeRenderer(canvas)
    this.pinUp = pins.map(() => 0)
    this.pinTo = pins.map(() => 0)
    this.pinGlow = pins.map(() => 0)
    this.scene.environment = daylight(this.renderer)
    this.scene.environmentIntensity = 0.62
    const sun = sunlight(this.scene, 8.4)
    sun.target.position.set(0, 3.6, 0.6)
    this.scene.add(table())
    this.build()
    this.hero = this.newBall(BIG)
    this.hero.ball.position.set(-3.3, 9.0, 0.2)
    canvas.addEventListener("pointermove", this.move)
    canvas.addEventListener("pointerleave", this.leave)
    canvas.addEventListener("click", this.click)
  }

  // ---------- Building ----------
  private build() {
    const b = new Builder(this.kit)
    const post = (x: number, z: number, top: number, r = 0.045, foot = 0.2) => {
      b.rod("black", v(x, foot, z), v(x, top, z), r)
      b.add("steel", new THREE.CylinderGeometry(r * 2.4, r * 2.4, 0.04, 28), [x, foot + 0.02, z])
    }

    // Base: one black plate
    const shape = new THREE.Shape()
    const [bw, bd, br] = [5.35, 3.35, 0.14]
    shape.moveTo(-bw + br, -bd)
    shape.lineTo(bw - br, -bd).absarc(bw - br, -bd + br, br, -Math.PI / 2, 0, false)
    shape.lineTo(bw, bd - br).absarc(bw - br, bd - br, br, 0, Math.PI / 2, false)
    shape.lineTo(-bw + br, bd).absarc(-bw + br, bd - br, br, Math.PI / 2, Math.PI, false)
    shape.lineTo(-bw, -bd + br).absarc(-bw + br, -bd + br, br, Math.PI, Math.PI * 1.5, false)
    const slab = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 8 })
    slab.rotateX(-Math.PI / 2)
    b.add("plate", slab, [-0.1, 0.04, 1.25])

    // Hopper
    const cone = [[0.3, -0.75], [0.33, -0.45], [0.62, 0], [0.8, 0.28], [0.84, 0.3], [0.86, 0.27], [0.68, -0.02], [0.38, -0.47], [0.35, -0.75], [0.3, -0.75]].map(([x, y]) => new THREE.Vector2(x, y))
    b.add("steel", new THREE.LatheGeometry(cone, 48), [-3.3, 8.95, 0.2])
    post(-3.3, -0.75, 8.5)
    b.rod("black", v(-3.3, 8.45, -0.75), v(-3.3, 8.45, -0.12), 0.06)

    // Board
    const face = new THREE.Matrix4().makeBasis(U, N, W.clone().negate()).setPosition(BOARD)
    const disc = (r1: number, r2: number, h: number, lift: number) => new THREE.CylinderGeometry(r1, r2, h, 96).applyMatrix4(new THREE.Matrix4().makeTranslation(0, lift, 0))
    b.add("steel", disc(BOARD_R + 0.12, BOARD_R + 0.12, 0.12, -0.085), face)
    b.add("black", disc(BOARD_R, BOARD_R, 0.03, -0.005), face)
    const rim = new THREE.TorusGeometry(BOARD_R + 0.08, 0.045, 12, 120, Math.PI * 2 - 0.46).applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2 + 0.23)))
    b.add("steel", rim, face)
    b.add("graphite", new THREE.TorusGeometry(PINS + 0.14, 0.01, 8, 120).applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2)), face)
    for (const x of [-1.5, 1.9]) {
      post(x, -1.35, 6.05, 0.06)
      b.rod("black", v(x, 6.0, -1.35), onBoard(x - BOARD.x, 0.5, -0.25), 0.07)
      b.rod("black", v(x, 1.4, -1.35), onBoard(x - BOARD.x, -1.7, -0.25), 0.05)
    }
    b.rod("black", v(-1.5, 2.6, -1.35), v(1.9, 2.6, -1.35), 0.05)

    // Rails
    rail(b, T1, { from: 0.1, to: 0.9 })
    rail(b, R2, { from: 0.17, to: 0.93 })
    LINKS.forEach((l) => rail(b, l, { from: 0.2, to: 0.8, ties: 0.4 }))
    rail(b, R3, { from: 0.06, to: 0.85 })
    rail(b, R4, { from: 0.1, to: 0.9 })
    rail(b, R5, { from: 0.09, to: 0.95 })
    rail(b, R6, { from: 0.08, to: 1 })
    rail(b, TO_BOX, { to: 0.78 })
    post(-2.3, -1.6, 7.3, 0.05)
    post(3.1, -1.5, 7.45, 0.05)
    b.rod("black", v(3.1, 7.42, -1.5), v(3.1, 7.42, -0.9), 0.04)
    b.rod("black", v(-2.3, 7.27, -1.6), v(-2.3, 7.27, -1.1), 0.04)
    post(2.7, 1.2, 3.75, 0.045)
    b.rod("black", v(2.7, 3.75, 1.2), v(2.7, 3.75, 1.75), 0.04)
    for (const [x, z, y] of [[3.98, 3.4, 0.5], [2.9, 4.05, 0.42], [1.7, 4.05, 0.4]] as const) post(x, z, y, 0.04)

    // Three funnels, one for each AI model
    const profile: THREE.Vector2[] = []
    for (let i = 0; i <= 26; i++) {
      const r = HOLE + ((FUNNEL_R - HOLE) * i) / 26
      profile.push(new THREE.Vector2(r, depthAt(r)))
    }
    profile.push(new THREE.Vector2(FUNNEL_R + 0.06, 0.05), new THREE.Vector2(FUNNEL_R + 0.12, 0.0))
    const outside = [...profile].slice(0, 27).reverse().map((p) => new THREE.Vector2(p.x + 0.075, p.y - 0.05))
    const spout = [new THREE.Vector2(HOLE + 0.05, -DEPTH - 0.28), new THREE.Vector2(HOLE, -DEPTH - 0.28), new THREE.Vector2(HOLE, -DEPTH)]
    FUNNELS.forEach((c, i) => {
      b.add("mirror", new THREE.LatheGeometry([...profile].reverse(), 72), into(c))
      b.add("black", new THREE.LatheGeometry([new THREE.Vector2(FUNNEL_R + 0.12, 0), ...outside, ...spout], 72), into(c))
      post(c.x, c.z - 1.5, c.y - 0.2, 0.045)
      b.rod("black", v(c.x, c.y - 0.25, c.z - 1.5), v(c.x, c.y - 0.25, c.z - 0.85), 0.06)
      const lamp = new THREE.MeshPhysicalMaterial({ color: "#8b8f92", emissive: COLORS.light, emissiveIntensity: 0.1, roughness: 0.3, clearcoat: 1 })
      this.lamps.push(lamp)
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), lamp)
      bulb.position.set(c.x, c.y + 0.42, c.z - 1.24)
      b.rod("black", v(c.x, c.y - 0.2, c.z - 1.5), v(c.x, c.y + 0.3, c.z - 1.24), 0.045)
      this.scene.add(bulb)
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.05, 48), this.kit.materials.black)
      lid.castShadow = true
      lid.position.set(c.x, c.y - 0.42, c.z)
      lid.scale.setScalar(0.001)
      this.lids.push(lid)
      this.scene.add(lid)
      if (i < 2) {
        const arm = new Builder(this.kit).box("steel", [0.04, 0.14, 0.62], [0, 0.02, 0.31], undefined, 0.01).add("steel", new THREE.CylinderGeometry(0.075, 0.075, 0.34, 16), [0, 0, 0]).build()
        arm.position.set(c.x + 0.7, c.y + 0.24, c.z + 0.92)
        this.arms.push(arm)
        this.scene.add(arm)
      }
    })

    // The beam that tips to one side: answer on the left, tools on the right
    const bb = new Builder(this.kit)
    bb.box("black", [BEAM_HALF * 2, 0.06, 0.62], [0, -BIG - 0.05, 0])
    for (const z of [-0.33, 0.33]) bb.box("steel", [BEAM_HALF * 2, 0.12, 0.03], [0, -BIG, z], undefined, 0.01)
    bb.add("steel", new THREE.CylinderGeometry(0.08, 0.08, 0.95, 20), [0, -BIG - 0.12, 0], [Math.PI / 2, 0, 0])
    this.beam.add(bb.build())
    this.beam.position.copy(BEAM)
    this.scene.add(this.beam)
    for (const z of [-0.45, 0.45]) b.add("black", new THREE.CylinderGeometry(0.05, 0.3, 0.52, 3), [BEAM.x, 0.45, BEAM.z + z], [0, Math.PI, 0])

    // Tray for answers
    b.box("graphite", [1.3, 0.05, 1.5], [TRAY.x, 0.4, TRAY.z], undefined, 0.01)
    for (const z of [-0.75, 0.75]) b.box("steel", [1.3, 0.2, 0.03], [TRAY.x, 0.46, TRAY.z + z], undefined, 0.01)
    b.box("steel", [0.03, 0.2, 1.53], [TRAY.x - 0.64, 0.46, TRAY.z], undefined, 0.01)
    for (const x of [-0.45, 0.45]) for (const z of [-0.55, 0.55]) b.rod("steel", v(TRAY.x + x, 0.2, TRAY.z + z), v(TRAY.x + x, 0.4, TRAY.z + z), 0.03)

    // The lift
    for (const x of [LIFT_X - 0.44, LIFT_X + 0.44]) {
      b.box("black", [0.05, LIFT_HIGH + 0.45, 0.26], [x, (LIFT_HIGH + 0.45) / 2 + 0.33, 0.1])
    }
    b.box("black", [0.93, 0.05, 0.26], [LIFT_X, LIFT_HIGH + 0.82, 0.1])
    for (const y of [LIFT_LOW + 0.1, LIFT_HIGH]) b.add("steel", new THREE.CylinderGeometry(0.27, 0.27, 0.5, 48), [LIFT_X, y, 0.1], [0, 0, Math.PI / 2])
    for (const z of [0.385, -0.185]) b.box("graphite", [0.16, LIFT_HIGH - LIFT_LOW - 0.1, 0.02], [LIFT_X, (LIFT_HIGH + LIFT_LOW + 0.1) / 2, z], undefined, 0.005)
    const cup = new THREE.LatheGeometry([[0.0, -0.2], [0.16, -0.18], [0.25, -0.08], [0.28, 0.08], [0.255, 0.08], [0.22, -0.06], [0.14, -0.14], [0, -0.16]].map(([x, y]) => new THREE.Vector2(x, y)), 28)
    this.cups = new THREE.InstancedMesh(cup, this.kit.materials.steel, CUPS)
    this.cups.castShadow = this.cups.receiveShadow = true
    this.scene.add(this.cups)

    // Gate, and the box behind it that an email goes into
    post(GATE.x - 0.42, GATE.z - 0.42, 1.25, 0.035)
    this.bar = new Builder(this.kit).box("steel", [0.04, 0.05, 1.0], [0, 0, 0.5], undefined, 0.01).add("steel", new THREE.CylinderGeometry(0.07, 0.07, 0.1, 24), [0, 0, 0], [0, 0, Math.PI / 2]).build()
    this.bar.position.set(GATE.x - 0.42, GATE.y + 0.3, GATE.z - 0.42)
    this.scene.add(this.bar)
    b.box("black", [1.0, 1.02, 0.95], [0.5, 0.74, 4.05], undefined, 0.03)
    b.add("steel", new THREE.TorusGeometry(0.33, 0.025, 12, 48), [1.005, 0.74, 4.05], [0, Math.PI / 2, 0])
    b.add("graphite", new THREE.CircleGeometry(0.32, 40), [1.006, 0.74, 4.05], [0, Math.PI / 2, 0])

    // Stopper on the board's outer ring, for "slow search"
    this.stopper = new Builder(this.kit).box("steel", [0.07, 0.62, 0.7], [0, 0.31, 0], undefined, 0.01).build()
    this.stopper.setRotationFromMatrix(new THREE.Matrix4().makeBasis(U, N, W.clone().negate()))
    this.scene.add(this.stopper)

    this.scene.add(b.build())
    this.buildPins()
    // A few old answers in the tray
    for (const [x, z] of [[-0.36, -0.45], [-0.36, 0.0], [-0.28, 0.46]]) {
      const old = new THREE.Mesh(new THREE.SphereGeometry(0.2, 48, 32), this.kit.materials.mirror)
      old.position.set(TRAY.x + x, 0.68, TRAY.z + z)
      old.castShadow = old.receiveShadow = true
      this.scene.add(old)
    }
  }

  private buildPins() {
    const stem = new THREE.CylinderGeometry(0.036, 0.036, 1, 10).translate(0, -0.5, 0)
    const head = new THREE.CylinderGeometry(0.07, 0.07, 0.05, 28)
    this.pinMesh = new THREE.InstancedMesh(stem, this.kit.materials.steel, this.pins.length)
    const m = this.kit.materials.steel.clone()
    m.color.set("#ffffff")
    m.metalness = 0.6
    this.headMesh = new THREE.InstancedMesh(head, m, this.pins.length)
    this.pinMesh.castShadow = this.headMesh.castShadow = this.headMesh.receiveShadow = true
    this.scene.add(this.pinMesh, this.headMesh)
    this.drawPins()
  }
  private drawPins() {
    const q = new THREE.Quaternion().setFromUnitVectors(UP, N)
    const m = new THREE.Matrix4()
    const color = new THREE.Color()
    const [off, on, over] = [new THREE.Color("#8e9296"), new THREE.Color("#ffffff").multiplyScalar(1.6), new THREE.Color("#ffffff")]
    this.pins.forEach((p, i) => {
      const h = 0.045 + this.pinUp[i]
      m.compose(onBoard(p.x * PINS, p.y * PINS, h), q, v(1, h, 1))
      this.pinMesh.setMatrixAt(i, m)
      const s = 1 + this.pinGlow[i] * 0.9
      m.compose(onBoard(p.x * PINS, p.y * PINS, h), q, v(s, 1, s))
      this.headMesh.setMatrixAt(i, m)
      this.headMesh.setColorAt(i, color.copy(off).lerp(i === this.hover && this.pinGlow[i] < 0.5 ? over : on, i === this.hover ? 1 : this.pinGlow[i]))
    })
    this.pinMesh.instanceMatrix.needsUpdate = this.headMesh.instanceMatrix.needsUpdate = true
    if (this.headMesh.instanceColor) this.headMesh.instanceColor.needsUpdate = true
  }

  private newBall(radius: number): Actor {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 40), this.kit.materials.question)
    ball.castShadow = ball.receiveShadow = true
    this.scene.add(ball)
    const actor = { ball, radius }
    this.balls.push(actor)
    return actor
  }
  private drop(actor: Actor) {
    this.scene.remove(actor.ball)
    actor.ball.geometry.dispose()
    this.balls = this.balls.filter((a) => a !== actor)
  }

  // ---------- Moves ----------
  private along(a: Actor, curve: THREE.Curve<THREE.Vector3>, speed = 3.4, from = 0, to = 1) {
    const seconds = (curve.getLength() * (to - from)) / speed
    this.onSound("roll", seconds)
    return this.actors.tween(seconds, (t) => rollTo(a.ball, curve.getPointAt(from + (to - from) * t), a.radius), (t) => 0.55 * t + 0.45 * t * t)
  }
  private fall(a: Actor, to: THREE.Vector3, seconds = 0.22) {
    const from = a.ball.position.clone()
    return this.actors.tween(seconds, (t) => rollTo(a.ball, from.clone().lerp(to, t).setY(from.y + (to.y - from.y) * t * t), a.radius))
  }

  /** Rolls round the edge of the board until the search is back, then to the best match. */
  private async visitBoard(a: Actor, enter: number, found: () => Extract<MachineEvent, { type: "search" }> | undefined, key: string) {
    const turn = enter === LEFT_IN ? -1 : 1
    const wall = Math.PI / 2 - turn * 0.17
    let angle = enter
    let speed = 2.6
    let laps = 0
    await this.actors.until((dt) => {
      speed = Math.min(3.6, speed + dt * 2)
      let next = angle + turn * speed * dt
      const stuck = this.broken.search && this.stopTo > 0 && (turn < 0 ? next <= wall : next >= wall) && laps < 1
      if (stuck) next = wall + Math.sin(this.clock * 38) * 0.008
      laps += Math.abs(next - angle) / (Math.PI * 2)
      angle = next
      rollTo(a.ball, ringAt(angle), a.radius)
      return found() !== undefined && (stuck || laps > 0.42)
    })
    const event = found()!
    if (event.why) this.tag(`${key}-why`, event.why.includes("slow") ? "Search too slow, matching words instead" : "Search failed, matching words instead", () => ringAt(Math.PI / 2), "bad", 2.8)
    const hits = event.hits.map((h) => ({ ...h, i: this.pins.findIndex((p) => p.id === h.id) })).filter((h) => h.i >= 0)
    const best = hits[0] ? this.pins[hits[0].i] : { x: 0, y: 0 }
    const second = hits[1] ? this.pins[hits[1].i] : { x: 0, y: 0 }
    const away = new THREE.Vector2(second.x - best.x, second.y - best.y)
    if (away.length() < 0.01) away.set(0.3, -1)
    away.setLength(0.42)
    const stop = onBoard(best.x * PINS + away.x, best.y * PINS + away.y, a.radius)
    const from = a.ball.position.clone()
    const ahead = ringAt(angle + turn * 0.75)
    const curve = new THREE.QuadraticBezierCurve3(from, ahead, stop)
    hits.forEach((h, k) => {
      play(this.actors.wait(0.18 + k * 0.09).then(() => {
        this.pinTo[h.i] = 1 - k * 0.11
        this.onSound("pin", 1 - k * 0.1)
        if (k < 3 || this.detailed) {
          const p = this.pins[h.i]
          const score = this.detailed ? ` ${event.by === "words" ? "words " : ""}${h.score.toFixed(2)}` : ""
          this.tag(`${key}-${h.id}`, p.title + score, () => onBoard(p.x * PINS, p.y * PINS, 0.85), "found", 3.6)
        }
      }))
    })
    await this.actors.tween(0.75, (t) => rollTo(a.ball, curve.getPoint(t), a.radius), (t) => 1 - (1 - t) ** 2)
    if (this.detailed) this.tag(`${key}-ms`, `Search by ${event.by}: ${event.ms} ms`, () => ringAt(-0.35), "plain", 4)
    await this.actors.wait(0.45)
    const out = new THREE.QuadraticBezierCurve3(stop, onBoard(best.x * PINS * 0.4 + away.x, -1.5, a.radius), lip)
    await this.actors.tween(0.6, (t) => rollTo(a.ball, out.getPoint(t), a.radius), (t) => 0.4 * t + 0.6 * t * t)
  }

  private inFunnel(i: number, angle: number, r: number, radius: number) {
    const c = FUNNELS[i]
    return v(c.x + Math.cos(angle) * r, c.y + depthAt(r) + radius * 0.92, c.z + Math.sin(angle) * r)
  }

  /** Circles in a funnel until that model starts. Goes on to the next funnel when it fails. */
  private async tryModels(a: Actor): Promise<boolean> {
    for (let i = 0; i < FUNNELS.length; i++) {
      let r = i === 0 ? 0.84 : 0.86
      let angle = i === 0 ? -Math.PI / 2 : Math.PI / 2
      let turned = 0
      const peek = () => this.feed.slice(this.read).find((e) => e.type === "model" || e.type === "off")
      const minimum = () => (peek() && !(peek() as { ok?: boolean }).ok ? 0.5 : 0.62)
      await this.actors.until((dt) => {
        const speed = 4.6 + (0.86 - r) * 6
        angle -= speed * dt
        turned += (speed * dt) / (Math.PI * 2)
        r = Math.max(0.58, r - dt * 0.12)
        rollTo(a.ball, this.inFunnel(i, angle, r, a.radius), a.radius)
        return peek() !== undefined && turned > minimum()
      })
      const event = peek()!
      if (event.type === "off") {
        this.lidTo = [1, 1, 1]
      } else {
        this.read = this.feed.indexOf(event) + 1
        if (event.ok) {
          this.lamps[i].emissiveIntensity = 1.6
          this.tag("model", this.detailed ? `${event.name} started in ${event.ms} ms` : i === 0 ? "Reading what it found" : `${event.maker}'s AI takes over`, () => FUNNELS[i].clone().add(v(0, 0.75, -0.6)), i ? "good" : "plain", 1.7)
          // Stay in the bowl until it is clear where to go next.
          await this.actors.until((dt) => {
            const speed = 5 + (0.86 - r) * 7
            angle -= speed * dt
            r = Math.max(0.5, r - dt * 0.16)
            rollTo(a.ball, this.inFunnel(i, angle, r, a.radius), a.radius)
            return this.feed.slice(this.read).some((e) => ["tools", "text", "end", "off"].includes(e.type))
          })
          const start = r
          await this.actors.until((dt) => {
            r -= dt * 0.72
            angle -= dt * (6 + (start - r) * 16)
            rollTo(a.ball, this.inFunnel(i, angle, Math.max(r, 0.02), a.radius), a.radius)
            return r <= 0.06
          })
          return true
        }
        this.lidTo[i] = 1
        this.lamps[i].emissiveIntensity = 0
        this.lamps[i].color.set("#7d8a85")
        this.tag("model", `${event.maker}'s AI: ${event.why ?? "failed"}`, () => FUNNELS[i].clone().add(v(0, 0.75, -0.6)), "bad", 2.2)
      }
      if (i === FUNNELS.length - 1) return false
      this.armTo[i] = 1
      this.onSound("click", 1)
      const last = angle
      await this.actors.until((dt) => {
        angle -= 5.4 * dt
        r = Math.min(0.86, r + dt * 0.9)
        rollTo(a.ball, this.inFunnel(i, angle, r, a.radius), a.radius)
        const front = Math.floor((last - Math.PI / 2) / (Math.PI * 2)) * Math.PI * 2 + Math.PI / 2
        return angle <= (last - front < 0.8 ? front - Math.PI * 2 : front)
      })
      const start = LINKS[i].getPointAt(0)
      const here = a.ball.position.clone()
      await this.actors.tween(0.12, (t) => rollTo(a.ball, here.clone().lerp(start, t), a.radius))
      await this.along(a, LINKS[i], 4)
      if (event.type === "off") continue
    }
    return false
  }

  private onBeam(x: number, radius: number) {
    return this.beam.localToWorld(v(x, radius - BIG, 0))
  }
  private async beamRoll(a: Actor, side: 1 | -1) {
    this.beamTo = -side * 0.085
    await this.fall(a, this.onBeam(a.ball.position.x, a.radius), 0.26)
    this.onSound("click", 0.8)
    let x = a.ball.position.x
    let speed = 0.6
    await this.actors.until((dt) => {
      speed += dt * 6.5
      x += side * speed * dt
      rollTo(a.ball, this.onBeam(clamp(x, -BEAM_HALF, BEAM_HALF), a.radius), a.radius)
      return Math.abs(x) >= BEAM_HALF && Math.sign(x) === side
    })
  }

  private cupAt(i: number) {
    // Position on the loop: up at the front, over the top, down at the back.
    const high = LIFT_HIGH - LIFT_LOW - 0.1
    const total = high * 2 + Math.PI * 0.56 * 2
    let s = (((this.belt + (i * total) / CUPS) % total) + total) % total
    const mid = LIFT_LOW + 0.1
    if (s < high) return { p: v(LIFT_X, mid + s, 0.1 + 0.56), s, high, total }
    s -= high
    const half = Math.PI * 0.56
    if (s < half) return { p: v(LIFT_X, mid + high + Math.sin(s / 0.56) * 0.56, 0.1 + Math.cos(s / 0.56) * 0.56), s: s + high, high, total }
    s -= half
    if (s < high) return { p: v(LIFT_X, mid + high - s, 0.1 - 0.56), s: s + high + half, high, total }
    s -= high
    return { p: v(LIFT_X, mid - Math.sin(s / 0.56) * 0.56 * 0.55, 0.1 - Math.cos(s / 0.56) * 0.56), s: s + high * 2 + half, high, total }
  }
  private taken = new Set<number>()
  private async ride(a: Actor, exit: number) {
    this.beltWanted = 7
    let cup = -1
    await this.actors.until(() => {
      for (let i = 0; i < CUPS; i++) {
        const c = this.cupAt(i)
        if (!this.taken.has(i) && c.s < 0.3) {
          cup = i
          return true
        }
      }
      return false
    })
    this.taken.add(cup)
    const from = a.ball.position.clone()
    let t = 0
    await this.actors.until((dt) => {
      t = Math.min(1, t + dt / 0.12)
      const p = this.cupAt(cup).p.add(v(0, 0.06, 0))
      a.ball.position.copy(from).lerp(p, t)
      return p.y >= exit
    })
    this.taken.delete(cup)
  }

  // ---------- The script ----------
  /** A new question: everything goes back to its place and the marble drops in. */
  begin() {
    this.actors.stopAll()
    this.feed = []
    this.read = 0
    this.pinTo.fill(0)
    for (const a of [...this.balls]) if (a !== this.hero) this.drop(a)
    this.gateBall = null
    this.taken.clear()
    this.lidTo = [this.broken.model ? 1 : 0, 0, 0]
    this.armTo = [0, 0]
    this.beamTo = 0
    this.barTo = 0
    this.beltWanted = 0.35
    this.lamps.forEach((l, i) => {
      l.emissiveIntensity = 0.15
      l.color.set(i === 0 && this.broken.model ? "#333638" : COLORS.light)
    })
    for (const key of [...this.tags.keys()]) this.untag(key)
    this.hero.ball.visible = true
    this.hero.ball.scale.setScalar(1)
    this.hero.ball.position.set(-3.3, 9.0, 0.2)
    if (this.calm) return
    this.view.zoomTo = 1
    play(this.story())
  }
  push(event: MachineEvent) {
    this.feed.push(event)
    if (this.calm) this.still(event)
  }

  /** For people who asked for less motion: the same facts, without the ride. */
  private still(event: MachineEvent) {
    if (event.type === "search") {
      event.hits.forEach((h, k) => {
        const i = this.pins.findIndex((p) => p.id === h.id)
        if (i < 0) return
        this.pinTo[i] = 1 - k * 0.11
        if (k < 3) this.tag(`s-${h.id}`, this.pins[i].title, () => onBoard(this.pins[i].x * PINS, this.pins[i].y * PINS, 0.85), "found", 6)
      })
    } else if (event.type === "text" || event.type === "off") {
      this.hero.ball.position.copy(TRAY).add(v(0.2, 0.13, 0))
      this.onArrive()
    } else if (event.type === "email") {
      const a = this.gateBall ?? this.newBall(SMALL)
      a.ball.position.copy(GATE)
      this.gateBall = a
    }
  }

  private async story() {
    const a = this.hero
    const { actors } = this
    await actors.wait(0.12)
    this.onSound("click", 1)
    await this.fall(a, T1.getPointAt(0), 0.34)
    await this.along(a, T1, 4)
    const first = () => this.feed.find((e): e is Extract<MachineEvent, { type: "search" }> => e.type === "search")
    await this.visitBoard(a, LEFT_IN, first, "q")
    this.read = this.feed.indexOf(first()!) + 1
    for (let round = 0; round < 3; round++) {
      await this.along(a, R2, 4.4)
      const answered = await this.tryModels(a)
      const next = this.feed.slice(this.read).find((e) => ["tools", "text", "end", "off"].includes(e.type))
      if (answered && next?.type === "tools") {
        this.read = this.feed.indexOf(next) + 1
        await this.beamRoll(a, 1)
        await this.useTools(a, next.names)
        continue
      }
      if (!answered) await this.fall(a, this.onBeam(2.65, a.radius), 0.4)
      await this.beamRoll(a, -1)
      break
    }
    const down = path(into(a.ball.position), [-3.95, 0.95, 2.05], into(TRAY.clone().add(v(0.22, 0.13, 0.05))))
    await actors.tween(0.36, (t) => rollTo(a.ball, down.getPoint(t), a.radius))
    this.onSound("bell", 1)
    this.view.zoomTo = 0
    this.lookTo.set(0, 4.4, 0.6)
    this.onArrive()
    // The model may ask for an email after it started to write.
    if (this.feed.some((e) => e.type === "email") && !this.gateBall) await this.toGate(this.spawn(v(3.55, 1.0, 1.95)))
  }

  private spawn(at: THREE.Vector3) {
    const a = this.newBall(SMALL)
    a.ball.position.copy(at)
    return a
  }

  /** One small marble for every job the model asked for, all at the same time. */
  private async useTools(a: Actor, names: string[]) {
    const jobs = names.slice(0, 5)
    const words: Record<string, string> = { search_work: "search again", compare_job_ad: "compare with the CV", show_project: "show a project", write_email: "write an email" }
    this.tag("tools", this.detailed ? `Tools: ${jobs.join(", ")}` : `Next: ${[...new Set(jobs)].map((n) => words[n] ?? n).join(", ")}`, () => v(3.6, 1.7, 2.1), "plain", 2)
    a.ball.visible = false
    this.onSound("click", 1)
    let nth = 0
    const from = this.read
    const small = jobs.map((name, k) => {
      const ball = this.spawn(a.ball.position.clone().add(v(0, 0, (k - (jobs.length - 1) / 2) * 0.3)))
      const order = name === "search_work" ? nth++ : -1
      return { ball, name, order, k }
    })
    await Promise.all(small.map(async ({ ball, name, order, k }) => {
      await this.actors.wait(k * 0.24)
      if (name === "write_email") {
        await this.toGate(ball)
        if (jobs.length > 1) return
        ball = this.spawn(v(3.55, 1.0, 1.95))
      }
      await this.along(ball, R3, 3.6)
      const mine = () => this.feed.slice(from).filter((e): e is Extract<MachineEvent, { type: "search" }> => e.type === "search")[order]
      if (name === "search_work") {
        await this.ride(ball, 8.2)
        await this.along(ball, R4, 4.2)
        await this.visitBoard(ball, RIGHT_IN, mine, `t${k}`)
      } else {
        await this.ride(ball, 4.5)
        await this.along(ball, R5, 4.2)
      }
      await this.fall(ball, R2.getPointAt(0.16), 0.14)
      this.drop(ball)
    }))
    this.beltWanted = 0.35
    this.read = Math.max(this.read, this.feed.findLastIndex((e, i) => i >= from && ["search", "job", "show", "email"].includes(e.type)) + 1)
    a.ball.position.copy(R2.getPointAt(0))
    a.ball.visible = true
    await this.actors.tween(0.18, (t) => a.ball.scale.setScalar(0.66 + 0.34 * t))
  }

  private async toGate(a: Actor) {
    this.gateBall = a
    await this.along(a, R6, 3.2)
    this.onSound("click", 0.7)
    this.tag("gate", "Waiting for your yes", () => GATE.clone().add(v(0, 0.95, 0)), "found", 900)
  }
  /** The visitor pressed Yes or No on the email. */
  gate(yes: boolean) {
    this.untag("gate")
    const a = this.gateBall
    if (!a) return
    this.gateBall = null
    if (!yes) {
      play(this.actors.tween(0.3, (t) => a.ball.scale.setScalar(1 - t * 0.999)).then(() => this.drop(a)))
      return
    }
    this.barTo = 1
    play((async () => {
      await this.actors.wait(0.3)
      await this.along(a, TO_BOX, 2.4)
      this.drop(a)
      this.onSound("bell", 0.6)
      this.tag("gate", "Sent", () => v(0.55, 2.0, 4.05), "good", 4)
      await this.actors.wait(1)
      this.barTo = 0
    })())
  }
  /** Shows names, scores and times on the machine. */
  lookInside(on: boolean) {
    this.detailed = on
  }
  setBroken(b: { model: boolean; search: boolean }) {
    this.broken = { ...b }
    this.stopTo = b.search ? 1 : 0
    this.lidTo[0] = b.model ? 1 : 0
    this.lamps[0].color.set(b.model ? "#333638" : COLORS.light)
    if (b.model) this.lamps[0].emissiveIntensity = 0
  }

  // ---------- Notes next to the machine ----------
  private tag(key: string, text: string, at: () => THREE.Vector3, kind: "plain" | "found" | "good" | "bad", seconds: number) {
    this.untag(key)
    const el = document.createElement("span")
    el.className = `tag tag-${kind}`
    el.textContent = text
    el.style.visibility = "hidden" // until it has a place
    this.overlay.append(el)
    this.tags.set(key, { el, group: kind === "found" && key !== "gate" ? key.split("-")[0] : "", at, until: this.clock + seconds, y: NaN })
  }
  private untag(key: string) {
    this.tags.get(key)?.el.remove()
    this.tags.delete(key)
  }
  private toScreen(p: THREE.Vector3) {
    const q = p.clone().project(this.camera)
    return { x: ((q.x + 1) / 2) * this.size.w, y: ((1 - q.y) / 2) * this.size.h }
  }
  private drawTags() {
    const used: { x1: number; x2: number; y: number }[] = []
    const hoverPin = this.hover >= 0 ? this.pins[this.hover] : null
    if (hoverPin && this.tags.get("hover")?.el.textContent !== hoverPin.title) {
      this.tag("hover", hoverPin.title, () => onBoard(hoverPin.x * PINS, hoverPin.y * PINS, 0.35), "hover" as "plain", 1e9)
    } else if (!hoverPin) this.untag("hover")
    // Names of found pins stand in one column to the left of the pins, so they never cover them.
    const edge = new Map<string, number>()
    for (const t of this.tags.values()) if (t.group) edge.set(t.group, Math.min(edge.get(t.group) ?? 1e9, this.toScreen(t.at()).x))
    const list = [...this.tags.entries()].map(([key, t]) => ({ key, t, s: this.toScreen(t.at()) })).sort((a, b) => a.s.y - b.s.y)
    for (const { key, t, s } of list) {
      if (this.clock > t.until) {
        this.untag(key)
        continue
      }
      const w = t.el.offsetWidth
      const h = t.el.offsetHeight + 5
      const left = this.place.x * this.size.w + 4
      const x = clamp(t.group ? edge.get(t.group)! - 16 - w / 2 : s.x, left + w / 2, this.size.w - w / 2 - 8)
      let y = t.group ? s.y : s.y - h * 0.7
      for (const u of used) if (x - w / 2 < u.x2 && x + w / 2 > u.x1 && y - u.y < h) y = u.y + h
      used.push({ x1: x - w / 2, x2: x + w / 2, y })
      t.y = Number.isNaN(t.y) ? y : t.y + (y - t.y) * 0.3
      t.el.style.visibility = ""
      t.el.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${(t.y - h / 2).toFixed(1)}px)`
    }
  }

  // ---------- Pointer ----------
  private move = (e: PointerEvent) => {
    const r = this.canvas.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * 2 - 1
    const y = 1 - ((e.clientY - r.top) / r.height) * 2
    if (e.pointerType === "mouse") {
      this.view.yawTo = x * 0.13
      this.view.pitchTo = -y * 0.05
    }
    this.hover = this.pinAt(e.clientX, e.clientY)
    this.canvas.style.cursor = this.hover >= 0 ? "pointer" : ""
  }
  private leave = () => {
    this.hover = -1
    this.view.yawTo = this.view.pitchTo = 0
  }
  private click = (e: MouseEvent) => {
    const i = this.pinAt(e.clientX, e.clientY)
    if (i >= 0) this.onPin(this.pins[i].id)
  }
  private pinAt(cx: number, cy: number) {
    const r = this.canvas.getBoundingClientRect()
    let best = -1
    let near = 15
    this.pins.forEach((p, i) => {
      const s = this.toScreen(onBoard(p.x * PINS, p.y * PINS, this.pinUp[i]))
      const d = Math.hypot(s.x - (cx - r.left), s.y - (cy - r.top))
      if (d < near) {
        near = d
        best = i
      }
    })
    return best
  }
  /** Where the hopper is on the page, so the question can fly there. */
  hopper() {
    const r = this.canvas.getBoundingClientRect()
    const s = this.toScreen(v(-3.3, 9.2, 0.2))
    return { x: r.left + s.x, y: r.top + s.y }
  }

  // ---------- Frame ----------
  resize(w: number, h: number, place: Place) {
    this.size = { w, h }
    this.place = place
    const most = [2, 1.5, 1.1, 1][this.slowFrames.level]
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, most))
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.setViewOffset(w, h, (0.5 - place.x - place.w / 2) * w, (0.5 - place.y - place.h / 2) * h, w, h)
    this.camera.updateProjectionMatrix()
    this.fit()
    this.setCamera(1)
  }
  /** Finds the distance at which the whole machine just fits. */
  private fit() {
    const cam = new THREE.PerspectiveCamera(this.camera.fov, this.camera.aspect, 1, 200)
    const corners: THREE.Vector3[] = []
    for (const x of [-5.2, 5.0]) for (const [y, z] of [[0, 4.6], [0, -1.8], [9.6, 0.2]]) corners.push(v(x * (y > 1 ? 0.88 : 1), y, z))
    let [near, far] = [12, 160]
    for (let i = 0; i < 24; i++) {
      const d = (near + far) / 2
      this.orbit(cam, v(0, 4.4, 0.6), -0.2, 0.34, d)
      const fits = corners.every((c) => {
        const p = c.clone().project(cam)
        return Math.abs(p.x) <= this.place.w && Math.abs(p.y) <= this.place.h
      })
      if (fits) far = d
      else near = d
    }
    this.view.dist = far
  }
  private orbit(cam: THREE.PerspectiveCamera, at: THREE.Vector3, yaw: number, pitch: number, d: number) {
    cam.position.set(at.x + Math.sin(yaw) * Math.cos(pitch) * d, at.y + Math.sin(pitch) * d, at.z + Math.cos(yaw) * Math.cos(pitch) * d)
    cam.lookAt(at)
    cam.updateMatrixWorld()
  }
  private setCamera(k: number) {
    const s = this.view
    s.x += (s.yawTo - s.x) * k
    s.y += (s.pitchTo - s.y) * k
    s.zoom += (s.zoomTo - s.zoom) * k * 0.5
    if (s.zoomTo && this.hero) {
      const at = this.hero.ball.visible ? this.hero.ball.position : (this.balls.at(-1)?.ball.position ?? this.lookTo)
      this.lookTo.set(at.x * 0.06, 4.4 + (at.y - 4.4) * 0.07, 0.6)
    }
    this.look.lerp(this.lookTo, k * 0.4)
    this.orbit(this.camera, this.look, s.yaw + s.x, s.pitch + s.y, s.dist * (1 - 0.05 * s.zoom))
  }
  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick)
    const real = (now - this.last) / 1000
    this.last = now
    this.draw(Math.min(real, 0.05))
    this.watchSpeed(real)
  }
  /** One step of time. Public so that tests can move the clock themselves. */
  draw(dt: number) {
    this.clock += dt
    // When real events are already waiting, the marble hurries to catch up.
    const behind = this.feed.length - this.read
    this.actors.pace = this.feed.some((e) => e.type === "end") ? 1.95 : behind > 1 ? 1.6 : 1.3
    const k = 1 - Math.exp(-dt * 11)
    this.beltSpeed += (this.beltWanted - this.beltSpeed) * k * 0.6
    if (!this.calm) this.belt += this.beltSpeed * dt * (this.beltWanted > 1 ? this.actors.pace : 1)
    this.beam.rotation.z += (this.beamTo - this.beam.rotation.z) * k
    this.beam.updateMatrixWorld()
    this.actors.update(dt)

    const m = new THREE.Matrix4()
    for (let i = 0; i < CUPS; i++) this.cups.setMatrixAt(i, m.makeTranslation(this.cupAt(i).p))
    this.cups.instanceMatrix.needsUpdate = true
    let moved = false
    this.pins.forEach((_, i) => {
      const goal = this.pinTo[i] * 0.72
      const glow = this.pinTo[i] > 0 ? 1 : 0
      if (Math.abs(goal - this.pinUp[i]) + Math.abs(glow - this.pinGlow[i]) > 0.002) {
        this.pinUp[i] += (goal - this.pinUp[i]) * (1 - Math.exp(-dt * 16))
        this.pinGlow[i] += (glow - this.pinGlow[i]) * k
        moved = true
      }
    })
    if (moved || this.hover !== this.lastHover) this.drawPins()
    this.lastHover = this.hover
    this.lids.forEach((lid, i) => {
      const c = FUNNELS[i]
      const y = c.y - 0.42 + (1 - this.lidTo[i]) * 0.9
      lid.position.y += (y - lid.position.y) * k
      const s = Math.max(0.001, lid.scale.x + (this.lidTo[i] - lid.scale.x) * k)
      lid.scale.setScalar(s)
      lid.visible = s > 0.03
    })
    this.arms.forEach((arm, i) => (arm.rotation.y += (0.95 - this.armTo[i] * 1.9 - arm.rotation.y) * k))
    this.bar.rotation.x += (-this.barTo * 1.25 - this.bar.rotation.x) * k
    this.stopper.position.lerp(onBoard(0, RING, this.stopTo ? 0 : -0.75), k)
    this.stopper.visible = this.stopTo > 0 || this.stopper.position.distanceTo(onBoard(0, RING, -0.75)) > 0.05
    this.setCamera(1 - Math.exp(-dt * 5))
    this.drawTags()
    this.renderer.render(this.scene, this.camera)
  }
  private lastHover = -1

  private watchSpeed(real: number) {
    const s = this.slowFrames
    if (real > 0.4 || document.hidden) return
    s.n++
    s.sum += real
    if (s.n < 45) return
    const average = s.sum / s.n
    s.n = s.sum = 0
    if (average < 0.026) return
    if (s.level < 3) {
      s.level++
      if (s.level === 2) this.renderer.shadowMap.type = THREE.PCFShadowMap
      if (s.level === 3) this.renderer.shadowMap.enabled = false
      this.scene.traverse((o) => o instanceof THREE.Mesh && ((o.material as THREE.Material).needsUpdate = true))
      this.resize(this.size.w, this.size.h, this.place)
    } else if (average > 0.075) this.onTooSlow()
  }
  start() {
    if (this.frame || this.gone) return
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }
  stop() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }
  /** Compiles the materials before the first frame is shown. */
  ready() {
    return this.renderer.compileAsync(this.scene, this.camera)
  }
  dispose() {
    this.gone = true
    this.stop()
    this.actors.stopAll()
    this.canvas.removeEventListener("pointermove", this.move)
    this.canvas.removeEventListener("pointerleave", this.leave)
    this.canvas.removeEventListener("click", this.click)
    this.overlay.replaceChildren()
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose()
    })
    this.scene.environment?.dispose()
    this.kit.dispose()
    this.renderer.dispose()
  }
}
