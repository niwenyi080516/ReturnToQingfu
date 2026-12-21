import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { groundLevel, sideGrade, rearBank } from './layout.ts'
import type { Block } from './motion.ts'

const V = T.Vector3
const bay = 3.06
const bars = 17
const pitch = bay / (bars + 1)
function tint(geometry: T.BufferGeometry, hex: string) {
  const count = geometry.getAttribute('position').count, rgb = new Float32Array(count * 3)
  const color = new T.Color(hex)
  for (let i = 0; i < count; i++) color.toArray(rgb, i * 3)
  geometry.setAttribute('color', new T.BufferAttribute(rgb, 3))
  return geometry
}

function ironBay() {
  const frame: T.BufferGeometry[] = [], trim: T.BufferGeometry[] = [], masonry: T.BufferGeometry[] = []
  const iron = '#303b40', lip = '#495054', bronze = '#be9657'
  const cube = (w: number, h: number, d: number, x: number, y: number) => new T.BoxGeometry(w, h, d).translate(x, y, 0)
  const post = -bay / 2
  masonry.push(tint(cube(bay, 0.34, 0.32, 0, 0.08), '#92897c'),
    tint(cube(bay - 0.005, 0.066, 0.395, 0, 0.28), '#d2c9b7'))
  frame.push(tint(cube(0.124, 1.99, 0.124, post, 1.29), iron))
  for (const [h, w, depth, color] of [
    [0.353, 0.228, 0.074, iron], [0.421, 0.177, 0.062, lip], [0.467, 0.161, 0.03, bronze],
    [2.12, 0.16, 0.035, bronze], [2.17, 0.18, 0.056, lip], [2.22, 0.22, 0.048, iron],
  ] as const) trim.push(tint(cube(w, depth, w, post, h), color))
  trim.push(tint(new T.CylinderGeometry(0.045, 0.147, 0.095, 4).rotateY(Math.PI / 4).translate(post, 2.29, 0), lip),
    tint(new T.SphereGeometry(0.069, 10, 8).translate(post, 2.39, 0), bronze))
  for (const h of [0.478, 1.72, 1.95])
    frame.push(tint(cube(bay - 0.09, h === 1.72 ? 0.039 : 0.061, 0.072, 0, h), iron))
  for (let i = 1; i <= bars; i++) {
    const x = post + i * pitch, top = 2.023 + 0.052 * Math.cos(x * 1.98)
    frame.push(tint(cube(0.032, top - 0.391, 0.032, x, (top + 0.391) / 2), iron))
    trim.push(tint(new T.OctahedronGeometry(1).scale(0.043, 0.119, 0.039).translate(x, top + 0.071, 0), lip),
      tint(cube(0.056, 0.028, 0.056, x, top - 0.006), bronze))
    if (i % 2) {
      trim.push(tint(new T.TorusGeometry(0.089, 0.012, 5, 14).translate(x, 1.829, 0), lip),
        tint(new T.SphereGeometry(0.025, 7, 5).translate(x, 1.829, 0), bronze))
    }
    if (i % 3 === 0)
      for (const y of [0.63, 1.55]) {
        trim.push(tint(cube(0.056, 0.07, 0.056, x, y), lip),
          tint(cube(0.06, 0.015, 0.06, x, y), bronze))
      }
  }
  // Octahedral tips come without an index, unlike the procedural cylinders.
  return [masonry, frame, trim].map(group => mergeGeometries(group.map(g => g.index ? g.toNonIndexed() : g)))
}

// Indexed, two-sided sheets. Each petal rolls back near its rim, with a darker throat.
class Foliage {
  xyz: number[] = []
  rgb: number[] = []
  triangles: number[] = []
  sheet(rows: number, cols: number, sample: (u: number, v: number) => [T.Vector3, T.Color]) {
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const [p, c] = sample(i / cols, j / rows)
      const k = this.xyz.length / 3
      this.xyz.push(p.x, p.y, p.z)
      this.rgb.push(c.r, c.g, c.b)
      if (i && j) this.triangles.push(k - cols - 2, k - cols - 1, k, k, k - 1, k - cols - 2)
    }
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    g.setIndex(this.triangles)
    g.computeVertexNormals()
    return g
  }
}

function climber(seed: number, close = true) {
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const leaves = new Foliage(), petals = new Foliage(), wood: T.BufferGeometry[] = []
  function leaf(base: T.Vector3, dir: T.Vector3, size: number) {
    const side = dir.clone().cross(new V(0.15, 1, 0)).normalize()
    const normal = side.clone().cross(dir).normalize()
    const green = new T.Color(['#3f6b29', '#53752a', '#62843a', '#2a5429', '#7b9233'][Math.floor(rand() * 5)])
    const curl = (rand() - 0.5) * 0.6
    leaves.sheet(close ? 8 : 2, close ? 2 : 1, (u, v) => {
      const w = (u - 0.5) * (0.018 + Math.pow(Math.sin(v * Math.PI), 0.86)) * (Math.round(v * 8) % 2 ? 0.59 : 0.49)
      const p = base.clone().addScaledVector(dir, v * size)
        .addScaledVector(side, w * size)
        .addScaledVector(normal, size * (curl * v * v + Math.abs(w) * 0.35 + 0.12 * Math.sin(v * Math.PI)))
      return [p, green.clone().multiplyScalar(0.56 + v * 0.45 + (u === 0.5 ? 0.34 : 0))]
    })
  }
  function bloom(base: T.Vector3, direction: T.Vector3, size: number, bud: boolean) {
    const basis = new T.Quaternion().setFromUnitVectors(new V(0, 0, 1), direction)
    const lip = new T.Color(['#ff3548', '#fb1132', '#ee1627', '#f62a34'][Math.floor(rand() * 4)])
    const phase = rand() * 6.28
    for (let i = 0; i < (bud ? 6 : 18); i++) {
      const ring = i < 5 ? 0 : i < 11 ? 1 : 2, angle = phase + i * 2.4
      const spread = (bud ? 0.33 : 1.04 - ring * 0.312) * (0.89 + rand() * 0.19)
      if (!close && i > 4) continue
      petals.sheet(close ? 4 : 1, close ? 6 : 2, (u, v) => {
        const t = (u - 0.5) * 2, a = angle + t * (0.58 + 0.38 * v) + 0.34 * v
        const r = spread * (0.12 + 0.88 * v) * (1 - 0.2 * t * t)
        const h = v * (0.86 + 0.13 * ring - 0.18 * t * t) - (bud ? 0.1 : 0.47 * spread) * v ** 4
          + 0.04 * Math.sin(9 * u + angle) * v
        const p = new V(Math.cos(a) * r, Math.sin(a) * r, h).multiplyScalar(size).applyQuaternion(basis).add(base)
        return [p, new T.Color('#76051b').lerp(lip, v ** 1.6 * (1 - ring * 0.12))]
      })
    }
    if (!bud && close) {
      for (let i = 0; i < 6; i++) {
        const a = phase + i * 1.047
        const p = new V(Math.cos(a) * 0.071, Math.sin(a) * 0.071, 0.95).multiplyScalar(size).applyQuaternion(basis).add(base)
        wood.push(tint(new T.SphereGeometry(size * 0.065, 5, 3).translate(p.x, p.y, p.z), '#ffb324'))
      }
    }
  }
  // Canes weave between pickets and fan across the upper rail. Secondary shoots
  // carry paired leaflets and clusters of open flowers, half-open cups and buds.
  const rootX = (rand() - 0.5) * 0.72
  for (let k = 0; k < 6; k++) {
    const side = k % 2 ? 1 : -1, face = k % 3 ? 1 : -1
    const reach = 0.48 + 0.94 * rand(), height = 1.51 + rand() * 0.73
    const points = Array.from({length: 13}, (_, i) => {
      const t = i / 12
      return new V(rootX + side * (reach * t ** 1.55 + Math.sin(t * 8 + k) * 0.1),
        0.15 + height * Math.sin(t * (1.31 + 0.18 * k)),
        face * (i === 0 ? 0.292 : 0.155 + 0.137 * Math.sin(11 * t + k) + 0.072 * Math.cos(18 * t)))
    })
    const vine = new T.CatmullRomCurve3(points)
    wood.push(tint(new T.TubeGeometry(vine, 24, 0.013, 5), '#554524'))
    for (let j = 0; j < 10; j++) {
      const t = 0.08 + j * 0.096
      const base = vine.getPoint(t), sign = j % 2 ? -1 : 1
      const tip = base.clone().add(new V(sign * (0.12 + rand() * 0.16), 0.04 + rand() * 0.23, face * (0.05 + rand() * 0.14)))
      const shoot = new T.QuadraticBezierCurve3(base, base.clone().lerp(tip, 0.5).add(new V(0, -0.053, 0)), tip)
      if (close) wood.push(tint(new T.TubeGeometry(shoot, 4, 0.006, 4), '#48622c'))
      for (let n = 1; n <= 3; n++) for (const s of [-1, 1]) {
        const dir = new V(sign * 0.45 + s * 0.68, rand() - 0.19 - s * 0.4, face * (rand() - 0.22)).normalize()
        leaf(shoot.getPoint(n / 3.4), dir, 0.105 + rand() * 0.095)
      }
      if (j > 1 && rand() < 0.76) {
        const bud = rand() < 0.21
        bloom(tip, new V(rand() - 0.5, rand() * 0.92, face).normalize(), bud ? 0.057 : 0.062 + rand() * 0.039, bud)
      }
    }
  }
  const stems = mergeGeometries(wood)
  stems.deleteAttribute('uv')
  return mergeGeometries([leaves.geometry(), petals.geometry(), stems])
}

export function perimeter(scene: T.Scene, blocks: Block[], editable: boolean, grain: T.Texture) {
  const parent = new T.Group()
  parent.name = '双校区铁艺围栏'
  scene.add(parent)
  const placements: T.Matrix4[] = [], roses: T.Matrix4[][] = [[], [], []]
  const capStone = new T.MeshStandardMaterial({
    name: '石材压顶', vertexColors: true, roughness: 0.8, bumpMap: grain, bumpScale: 0.007,
  })
  const iron = new T.MeshStandardMaterial({
    name: '铸铁与铜饰', vertexColors: true, metalness: 0.53, roughness: 0.37, bumpMap: grain, bumpScale: 0.002,
  })
  const rose = new T.MeshStandardMaterial({
    name: '攀援红蔷薇', vertexColors: true, side: T.DoubleSide, roughness: 0.66,
  })
  const boundaries: T.BufferGeometry[] = []
  function span(from: number, to: number, axis: number, alongX: boolean, roadside = false, sloping = false) {
    const count = Math.max(sloping ? 6 : 1, Math.round((to - from) / bay)), stride = (to - from) / count
    const point = (u: number) => new V(alongX ? u : axis, 0, alongX ? axis : u)
    const yaw = alongX ? 0 : -Math.PI / 2
    for (let i = 0; i < count; i++) {
      const p = point(from + (i + 0.5) * stride)
      const y = groundLevel(p.x, p.z)
      const m = new T.Matrix4().makeRotationY(yaw).scale(new V(stride / bay, 1, 1)).setPosition(p.x, y, p.z)
      placements.push(m)
      if (sloping) {
        boundaries.push(tint(new T.BoxGeometry(stride, 0.38, 0.31).translate(p.x, y - 0.22, p.z), '#92897c'))
      } else if (i > 0 && i < count - 1 &&
        (roadside ? (i % 7 < 3 || Math.abs(p.x + 56) < 1.65) : i % 9 === 3)) {
        const slot = (i + count) % 3
        roses[slot].push(m.clone().multiply(new T.Matrix4().makeRotationY((i + slot) % 2 ? Math.PI : 0)))
      }
    }
    const a = point(from), b = point(to)
    const lo = groundLevel(a.x, a.z), hi = groundLevel(b.x, b.z)
    blocks.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2,
      w: alongX ? to - from : 0.39, d: alongX ? 0.39 : to - from,
      bottom: Math.min(lo, hi) - 0.1, top: Math.max(lo, hi) + 2.31 })
    if (roadside) boundaries.push(tint(new T.BoxGeometry(0.152, 2.32, 0.152).translate(b.x, hi + 1.15, b.z), '#303b40'))
  }
  for (const s of [-1, 1]) {
    for (const [a, b] of [[-282, -211], [-197, -40], [40, 128]]) span(a, b, s * 9.7, true, true)
    for (const x of [-282, 128]) span(s < 0 ? -248 : 9.7, s < 0 ? -9.7 : 248, x, false)
  }
  span(-282, 128, -248, true)
  const { inner, east } = sideGrade
  const breaks = [-282, -rearBank.outer, -inner, inner, east, 128]
  for (let i = 1; i < breaks.length; i++)
    span(breaks[i - 1], breaks[i], 248, true, false, i === 2 || i === 4)
  parent.add(new T.Mesh(mergeGeometries(boundaries), capStone))

  // Retain actual open bars even in aerial views. Only the filigree and flowers
  // need distance culling. The editable GLB always receives the complete set.
  const update: ((eye: T.Vector3, level: number) => void)[] = []
  function instances(name: string, g: T.BufferGeometry, mat: T.Material, matrices: T.Matrix4[], range?: number[], inner = [0, 0, 0]) {
    const mesh = new T.InstancedMesh(g, mat, matrices.length)
    mesh.name = name
    mesh.receiveShadow = mesh.castShadow = true
    parent.add(mesh)
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.computeBoundingSphere()
    if (!editable && range) {
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      const p = new V()
      update.push((eye, level) => {
        const r2 = range[level] ** 2, r1 = inner[level] ** 2
        mesh.count = 0
        for (const m of matrices) {
          const d2 = p.setFromMatrixPosition(m).distanceToSquared(eye)
          if (d2 >= r1 && d2 < r2) mesh.setMatrixAt(mesh.count++, m)
        }
        mesh.visible = mesh.count > 0
        mesh.instanceMatrix.needsUpdate = true
      })
    }
  }
  const [foot, frame, scroll] = ironBay()
  instances('围栏石基', foot, capStone, placements)
  const chunk = editable ? placements.length : 54
  for (let i = 0; i < placements.length; i += chunk)
    instances('铁栅立柱与横档', frame, iron, placements.slice(i, i + chunk))
  instances('铸铁环饰与铜箍', scroll, iron, placements, [17, 33, 56])
  const bed = mergeGeometries([-1, 1].flatMap(side => [
    tint(new T.BoxGeometry(1.48, 0.28, 0.32).translate(0, 0.065, side * 0.32), '#8c8276'),
    tint(new T.BoxGeometry(1.52, 0.041, 0.35).translate(0, 0.214, side * 0.32), '#c9beaa'),
    tint(new T.BoxGeometry(1.38, 0.009, 0.245).translate(0, 0.236, side * 0.32), '#4c3926'),
  ]))
  instances('蔷薇种植槽', bed, capStone, roses.flat())
  const close = [7, 11, 16]
  roses.forEach((set, i) => {
    const seed = 177 + i * 704
    instances('红蔷薇花枝' + (i + 1), climber(seed), rose, set, close)
    if (!editable) instances('远处蔷薇', climber(seed, false), rose, set, [24, 42, 68], close)
  })
  const previous = new V(Infinity, 0, 0)
  let quality = -1
  return (eye: T.Vector3, level: number) => {
    if (quality === level && previous.distanceToSquared(eye) < 1) return
    previous.copy(eye)
    quality = level
    for (const refresh of update) refresh(eye, level)
  }
}
