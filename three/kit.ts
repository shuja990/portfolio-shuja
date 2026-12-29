import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"

/** Black metal, bare steel, and one red thing: the visitor's question. */
export const COLORS = { question: "#e01b0c", black: "#141517", graphite: "#2a2c2f", steel: "#d4d6d8", light: "#ffffff" }
export type MaterialName = "black" | "graphite" | "plate" | "steel" | "mirror" | "question"

export class Kit {
  readonly materials: Record<MaterialName, THREE.MeshPhysicalMaterial>
  constructor() {
    const make = (color: string, roughness: number, extra: THREE.MeshPhysicalMaterialParameters = {}) =>
      new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0, ...extra })
    // The frame is a little lighter on a dark page, or nobody would see it.
    const frame = getComputedStyle(document.documentElement).getPropertyValue("--frame").trim() || COLORS.black
    this.materials = {
      black: make(frame, 0.42, { metalness: 0.35 }),
      graphite: make(COLORS.graphite, 0.55, { metalness: 0.5 }),
      plate: make("#dfe1e3", 0.5, { metalness: 0.15 }),
      steel: make("#f0f1f2", 0.3, { metalness: 1 }),
      mirror: make("#eceeef", 0.09, { metalness: 1 }),
      question: make(COLORS.question, 0.12, { clearcoat: 1, clearcoatRoughness: 0.03 }),
    }
  }
  dispose() {
    for (const m of Object.values(this.materials)) {
      m.map?.dispose()
      m.dispose()
    }
  }
}

/** Collects many small parts and joins the ones with the same material, so the whole model is a few draw calls. */
export class Builder {
  private parts = new Map<MaterialName, THREE.BufferGeometry[]>()
  constructor(private kit: Kit) {}

  add(material: MaterialName, geometry: THREE.BufferGeometry, at: THREE.Matrix4 | [number, number, number] = [0, 0, 0], turn: [number, number, number] = [0, 0, 0]) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone()
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name)
    if (at instanceof THREE.Matrix4) g.applyMatrix4(at)
    else g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1)))
    const list = this.parts.get(material) ?? []
    list.push(g)
    this.parts.set(material, list)
    geometry.dispose()
    return this
  }
  box(material: MaterialName, size: [number, number, number], at: [number, number, number], turn?: [number, number, number], round = 0.04) {
    return this.add(material, new RoundedBoxGeometry(...size, 3, Math.min(round, ...size.map((s) => s / 2.01))), at, turn)
  }
  rod(material: MaterialName, from: THREE.Vector3, to: THREE.Vector3, radius: number, sides = 12) {
    const along = to.clone().sub(from)
    const g = new THREE.CylinderGeometry(radius, radius, along.length(), sides)
    const q = new THREE.Quaternion().setFromUnitVectors(UP, along.clone().normalize())
    return this.add(material, g, new THREE.Matrix4().compose(from.clone().addScaledVector(along, 0.5), q, new THREE.Vector3(1, 1, 1)))
  }
  build(): THREE.Group {
    const group = new THREE.Group()
    for (const [name, list] of this.parts) {
      const merged = mergeGeometries(list)
      list.forEach((g) => g.dispose())
      const mesh = new THREE.Mesh(merged, this.kit.materials[name])
      mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh)
    }
    this.parts.clear()
    return group
  }
}

export const UP = new THREE.Vector3(0, 1, 0)
export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const smooth = (t: number) => t * t * (3 - 2 * t)
export const path = (...points: [number, number, number][]) => new THREE.CatmullRomCurve3(points.map((p) => v(...p)), false, "centripetal")

export const BIG = 0.27
export const SMALL = 0.18

/** Two steel rails with cross pieces. The curve is where the middle of a marble goes, so marble and rail always match. */
export function rail(b: Builder, curve: THREE.Curve<THREE.Vector3>, opts: { gap?: number; thick?: number; ties?: number; from?: number; to?: number; material?: MaterialName } = {}) {
  const { gap = 0.17, thick = 0.026, ties = 1.15, from = 0, to = 1, material = "steel" } = opts
  const length = curve.getLength() * (to - from)
  const n = Math.max(6, Math.round(length * 7))
  const below = Math.sqrt((BIG + thick) ** 2 - gap ** 2)
  const left: THREE.Vector3[] = []
  const right: THREE.Vector3[] = []
  for (let i = 0; i <= n; i++) {
    const t = from + ((to - from) * i) / n
    const p = curve.getPointAt(t)
    const forward = curve.getTangentAt(t)
    const side = forward.clone().cross(UP).normalize()
    const down = side.clone().cross(forward).normalize().multiplyScalar(-below)
    left.push(p.clone().add(down).addScaledVector(side, gap))
    right.push(p.clone().add(down).addScaledVector(side, -gap))
  }
  for (const side of [left, right]) {
    b.add(material, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(side), n, thick, 8))
    for (const end of [side[0], side[n]]) b.add(material, new THREE.SphereGeometry(thick, 8, 6), [end.x, end.y, end.z])
  }
  const count = Math.max(1, Math.round(length / ties))
  for (let i = 0; i <= count; i++) {
    const k = Math.round(((i + 0.02) / (count + 0.04)) * n)
    const drop = v(0, -0.07, 0)
    b.rod(material, left[k].clone().add(drop), right[k].clone().add(drop), thick * 0.8, 6)
    b.rod(material, left[k], left[k].clone().add(drop), thick * 0.8, 6)
    b.rod(material, right[k], right[k].clone().add(drop), thick * 0.8, 6)
  }
}

/** A photo studio: big soft lamps, and dark walls between them so that steel gets clear edges. */
export function daylight(renderer: THREE.WebGLRenderer): THREE.Texture {
  const room = new THREE.Scene()
  const panel = (power: number, size: [number, number], at: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffffff").multiplyScalar(power), side: THREE.DoubleSide }))
    m.position.set(...at)
    m.lookAt(0, 0, 0)
    room.add(m)
  }
  const shell = new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffffff").multiplyScalar(0.42), side: THREE.BackSide }))
  room.add(shell)
  panel(7.5, [7, 13], [-12, 6, 6])
  panel(3.2, [16, 9], [1, 14, -1])
  panel(4.2, [2.2, 14], [12, 4, 8])
  panel(1.1, [12, 6], [4, 3, 14])
  panel(1.0, [30, 30], [0, -13, 0])
  const pmrem = new THREE.PMREMGenerator(renderer)
  const texture = pmrem.fromScene(room, 0.03).texture
  pmrem.dispose()
  room.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose()
      ;(o.material as THREE.Material).dispose()
    }
  })
  return texture
}

export function sunlight(scene: THREE.Scene, size: number, mapSize = 2048) {
  const sun = new THREE.DirectionalLight("#ffffff", 2.2)
  sun.position.set(-7, 14, 9)
  sun.castShadow = true
  sun.shadow.mapSize.set(mapSize, mapSize)
  sun.shadow.radius = 10
  sun.shadow.blurSamples = 12
  sun.shadow.bias = -0.0002
  sun.shadow.normalBias = 0.02
  const c = sun.shadow.camera
  c.left = c.bottom = -size
  c.right = c.top = size
  c.near = 1
  c.far = 40
  scene.add(sun, sun.target)
  return sun
}

/** The table is the page itself: this plane only shows shadows. */
export function table(size = 60) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ color: "#000000", opacity: 0.15 }))
  m.rotation.x = -Math.PI / 2
  m.receiveShadow = true
  return m
}

export function makeRenderer(canvas?: HTMLCanvasElement) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" })
  r.setClearColor(0, 0)
  r.toneMapping = THREE.NeutralToneMapping
  r.toneMappingExposure = 0.98
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.VSMShadowMap
  return r
}

/** Rolls a ball by the distance it moved since the last frame. */
export function rollTo(ball: THREE.Object3D, to: THREE.Vector3, radius: number) {
  const moved = to.clone().sub(ball.position)
  const d = moved.length()
  const axis = UP.clone().cross(moved)
  // Falling straight down has no rolling direction.
  if (axis.length() > 1e-5) ball.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis.normalize(), d / radius)).normalize()
  ball.position.copy(to)
}
