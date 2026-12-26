import { stepLength } from './gait.ts'
export type Point = { x: number; y: number; z: number }
export type Block = { x: number; z: number; w: number; d: number; top: number; bottom: number }
export type Seat = { x: number; z: number; heading: number }
export type Input = { right: number; forward: number; run: boolean; low: boolean; up: boolean }
import { limits, inBounds, yardGrade, walkGrade } from './layout.ts'
export { landmarks, locationName, surface } from './layout.ts'
import { landmarks } from './layout.ts'
import { passageFloor } from './crossings.ts'
const floorAt = (p: Point) => passageFloor(p.x, p.z, p.y) ?? walkGrade(p.x,p.z)
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const radius = 0.29
const stepHeight = 0.221
const cellSize = 8
const cellAt = (v: number) => Math.floor(v / cellSize)
// Immutable block arrays are shared by the camera and walker. Buckets retain
// authored order; order matters for the existing stair/wall resolution.
const indexes = new WeakMap<Block[], Map<number, Map<number, number[]>>>()
export function nearbyBlocks(blocks: Block[], left: number, right: number, north: number, south: number) {
  let index = indexes.get(blocks)
  if (!index) {
    index = new Map()
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i]
      for (let x = cellAt(b.x - b.w / 2); x <= cellAt(b.x + b.w / 2); x++) {
        let row = index.get(x)
        if (!row) index.set(x, row = new Map())
        for (let z = cellAt(b.z - b.d / 2); z <= cellAt(b.z + b.d / 2); z++) {
          let cell = row.get(z)
          if (!cell) row.set(z, cell = [])
          cell.push(i)
        }
      }
    }
    indexes.set(blocks, index)
  }
  const x = cellAt(left), z = cellAt(north), r = cellAt(right), s = cellAt(south)
  if (x === r && z === s) return (index.get(x)?.get(z) ?? []).map(i => blocks[i])
  const ids = new Set<number>()
  for (let i = x; i <= r; i++) for (let j = z; j <= s; j++)
    for (const id of index.get(i)?.get(j) ?? []) ids.add(id)
  return [...ids].sort((a, b) => a - b).map(i => blocks[i])
}
function overlaps(x: number, z: number, b: Block) {
  const dx = Math.max(0, Math.abs(x - b.x) - b.w / 2),
    dz = Math.max(0, Math.abs(z - b.z) - b.d / 2)
  return dx * dx + dz * dz < radius * radius
}
export class Walker {
  x = 0
  y = 0
  z = 14
  vy = 0
  vx = 0
  vz = 0
  heading = 0
  pitch = 0
  facing = 0
  grounded = true
  crouch = false
  seat: Seat | null = null
  fly: Point | null = null
  stride = 0
  speed = 0
  jumpTime = 0
  grace = 0.09
  landed = false
  floor = 0
  airTime = 0
  landingTime = 1
  landingForce = 0
  private previous: Point | null = null
  sample(alpha: number) {
    const p = this.previous
    return !p || this.fly || this.seat ? this : {
      x: p.x + (this.x - p.x) * alpha,
      y: p.y + (this.y - p.y) * alpha,
      z: p.z + (this.z - p.z) * alpha,
    }
  }
  blocks: Block[]
  seats: Seat[]
  private originalView = { heading: 0, pitch: 0 }
  constructor(blocks: Block[], seats: Seat[]) {
    this.blocks = blocks
    this.seats = seats
  }
  get height() {
    return this.crouch ? 1.24 : 1.79
  }
  get walkingView() {
    return this.fly ? this.originalView : { heading: this.heading, pitch: this.pitch }
  }
  get active(): Point {
    return this.fly ?? this
  }
  get nearby() {
    return this.grounded && !this.fly
      ? this.seats.find((s) => Math.hypot(this.x - s.x, this.z - s.z) < 1.68)
      : undefined
  }
  reset(p = landmarks[0]) {
    Object.assign(this, new Walker(this.blocks, this.seats), {
      x: p.x,
      y: yardGrade(p.x, p.z),
      z: p.z,
      heading: p.heading,
      facing: p.heading,
    })
  }
  // The walker's footprint can already touch the next step even when its
  // centre is still on the lower tread. Use the same limit as horizontal travel.
  supportHeight(x:number,z:number,base:number) {
    let height=base
    for(const b of nearbyBlocks(this.blocks,x-radius,x+radius,z-radius,z+radius)){
      if(b.top>height && b.top-base<=stepHeight && overlaps(x,z,b)) height=b.top
    }
    return height
  }
  canRestore(p: Point & { heading: number; pitch: number }) {
    if (
      ![p.x, p.y, p.z, p.heading, p.pitch].every(Number.isFinite) ||
      !inBounds(p.x, p.z) ||
      p.y < floorAt(p) - 0.001 ||
      p.y > 4
    )
      return false
    const under = nearbyBlocks(this.blocks,p.x-radius,p.x+radius,p.z-radius,p.z+radius)
      .filter((b) => overlaps(p.x, p.z, b))
    if (
      under.some((b) => b.top > p.y + 0.001 && b.bottom < p.y + 1.79) ||
      (p.y > floorAt(p) + 0.001 && !under.some((b) => Math.abs(b.top - p.y) < 0.001))
    )
      return false
    return true
  }
  restore(p: Point & { heading: number; pitch: number }) {
    if (!this.canRestore(p)) return false
    this.reset()
    this.x = p.x
    this.z = p.z
    this.y = p.y
    this.heading = this.facing = p.heading
    this.pitch = clamp(p.pitch, -1.46, 1.46)
    return true
  }
  interact() {
    this.previous = null
    if (this.seat) {
      this.seat = null
      return
    }
    const seat = this.nearby
    if (!seat) return
    this.seat = seat
    this.heading = seat.heading
    this.pitch = 0
    this.crouch = false
    this.vx = this.vz = this.speed = this.jumpTime = 0
  }
  toggleFlight() {
    this.previous = null
    this.seat = null
    if (this.fly) {
      this.fly = null
      this.heading = this.originalView.heading
      this.pitch = this.originalView.pitch
    } else {
      this.originalView = { heading: this.heading, pitch: this.pitch }
      this.fly = { x: this.x, y: this.y + 4, z: this.z }
      this.pitch = -0.32
    }
    this.vx = this.vz = this.speed = this.jumpTime = 0
  }
  jump() {
    if (!this.fly && !this.seat) this.jumpTime = 0.13
  }
  step(dt: number, i: Input) {
    this.landed = false
    const sin = Math.sin(this.heading),
      cos = Math.cos(this.heading)
    const length = Math.max(1, Math.hypot(i.forward, i.right))
    const dx = (sin * i.forward + cos * i.right) / length,
      dz = (sin * i.right - cos * i.forward) / length
    if (this.fly) {
      const m = dt * (i.run ? 36 : 10) * Math.min(5, 1 + this.fly.y / 88)
      this.fly.x = clamp(this.fly.x + dx * m, -460, 400)
      this.fly.z = clamp(this.fly.z + dz * m, -460, 460)
      this.fly.y = clamp(this.fly.y + (Number(i.up) - Number(i.low)) * m, yardGrade(this.fly.x, this.fly.z) + 1.1, 1020)
      return
    }
    if (this.seat) return
    const wasGrounded = this.grounded
    this.previous = { x: this.x, y: this.y, z: this.z }
    this.landingTime += dt
    const blocks = nearbyBlocks(this.blocks, this.x - 1, this.x + 1, this.z - 1, this.z + 1).filter(
      (b) => Math.abs(this.x - b.x) < b.w / 2 + 1 && Math.abs(this.z - b.z) < b.d / 2 + 1,
    )
    this.crouch =
      i.low ||
      blocks.some((b) => b.bottom >= this.y + 1.24 && b.bottom < this.y + 1.79 && overlaps(this.x, this.z, b))
    const speed = this.crouch ? 1.45 : i.run ? 6 : 2.75
    const response = 1 - Math.exp(-(this.grounded ? 17 : 4.2) * dt)
    this.vx += (dx * speed - this.vx) * response
    this.vz += (dz * speed - this.vz) * response
    this.grace = this.grounded ? 0.09 : this.grace - dt
    if (this.jumpTime > 0 && this.grace > 0 && !this.crouch) {
      this.vy = 5.5
      this.grounded = false
      this.jumpTime = this.grace = 0
    }
    this.jumpTime -= dt
    const x0 = this.x,
      z0 = this.z
    // Resolve the two axes independently so diagonal motion slides along walls.
    for (const axis of ['x', 'z'] as const) {
      const old = this[axis]
      this[axis] += dt * (axis === 'x' ? this.vx : this.vz)
      this[axis] =
        axis === 'x' ? clamp(this.x, limits.left, limits.right) : clamp(this.z, limits.north, limits.south)
      let stepTop = this.y
      for (const b of blocks) {
        if (b.bottom >= this.y + this.height || b.top <= this.y || !overlaps(this.x, this.z, b)) continue
        if (this.grounded && b.top - this.y <= stepHeight) stepTop = Math.max(stepTop, b.top)
        else {
          this[axis] = old
          stepTop = this.y
          break
        }
      }
      if (
        !blocks.some(
          (b) =>
            b.bottom >= this.y + this.height &&
            b.bottom < stepTop + this.height &&
            overlaps(this.x, this.z, b),
        )
      )
        this.y = stepTop
      else this[axis] = old
    }
    this.speed = Math.hypot(this.x - x0, this.z - z0) / dt
    if (this.speed > 0.08) {
      const angle = Math.atan2(this.x - x0, z0 - this.z) - this.facing
      this.facing += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-16 * dt))
      if (this.grounded) this.stride += (this.speed * dt * Math.PI) / stepLength(this.speed, this.crouch)
    }
    let floor = floorAt(this),
      ceiling = Infinity
    for (const b of blocks)
      if (overlaps(this.x, this.z, b)) {
        if (b.top <= this.y + 0.0001) floor = Math.max(floor, b.top)
        if (b.bottom >= this.y + this.height) ceiling = Math.min(ceiling, b.bottom - this.height)
      }
    this.floor = floor
    this.vy -= 16 * dt
    this.y += this.vy * dt
    if (this.y > ceiling) {
      this.y = ceiling
      this.vy = 0
    }
    if (this.y <= floor || (this.grounded && this.y - floor <= 0.225)) {
      this.landed = this.vy < -3
      if (!wasGrounded && this.vy < -1.3) {
        this.landingForce = clamp(-this.vy / 5.5, 0, 1)
        this.landingTime = 0
      }
      this.y = floor
      this.vy = 0
      this.grounded = true
    } else this.grounded = false
    this.airTime = this.grounded ? 0 : this.airTime + dt
  }
}

// Shorten the third-person camera arm against padded scene obstacles.
export function armFraction(a: Point, b: Point, blocks: Block[], pad=.13) {
  let fraction = 1
  for (const box of nearbyBlocks(blocks, Math.min(a.x, b.x) - pad, Math.max(a.x, b.x) + pad,
    Math.min(a.z, b.z) - pad, Math.max(a.z, b.z) + pad)) {
    let start = 0,
      end = fraction
    for (const k of ['x', 'y', 'z'] as const) {
      const center = k === 'y' ? (box.top + box.bottom) / 2 : box[k]
      const half = (k === 'y' ? box.top - box.bottom : k === 'x' ? box.w : box.d) / 2 + pad
      const delta = b[k] - a[k]
      if (Math.abs(delta) < 1e-7) {
        if (Math.abs(a[k] - center) > half) end = -1
        continue
      }
      const t = (center - a[k]) / delta,
        r = half / Math.abs(delta)
      start = Math.max(start, t - r)
      end = Math.min(end, t + r)
      if (end < start) break
    }
    if (end >= start) fraction = start
  }
  return fraction
}
