import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Walker, armFraction, surface, landmarks } from '../src/motion.ts'
const wall = (x, z, w, d, top, bottom = 0) => ({ x, z, w, d, top, bottom })
function advance(p, sec, input = {}) {
  const cmd = { forward: 0, right: 0, run: false, low: false, up: false, ...input }
  for (let i = 0; i < Math.round(sec * 120); i++) p.step(1 / 120, cmd)
}
const walk = { forward: 1 },
  run = { ...walk, run: true }
test('speed, normalization and diagonal movement', () => {
  const distances = [walk, { ...walk, right: 1 }, run, { ...run, low: true }].map((cmd) => {
    const p = new Walker([], [])
    advance(p, 1, cmd)
    return Math.hypot(p.x, p.z - 14)
  })
  assert(Math.abs(distances[0] - distances[1]) < 1e-6)
  assert(distances[2] > distances[0] * 2 && distances[3] < distances[0])
})
test('jump clears a seat and cannot repeat in air', () => {
  const p = new Walker([wall(0, 12.25, 2, 0.42, 0.48)], [])
  advance(p, 0.12, run)
  p.jump()
  advance(p, 0.23, run)
  assert(!p.grounded && p.y > 0.65)
  p.jump()
  advance(p, 0.16, run)
  assert(p.vy < 0 && p.z < 11.8)
  advance(p, 0.42)
  assert(p.grounded && p.y === 0)
})
test('wall stops sprint, permits sliding, and blocks camera', () => {
  const p = new Walker([wall(0, 10, 24, 0.08, 3)], [])
  advance(p, 1.3, { ...run, right: 1 })
  assert(p.z >= 10.33 && p.z < 10.38 && p.x > 4)
  const arm = armFraction({ x: 0, y: 1, z: 11 }, { x: 0, y: 2, z: 7 }, p.blocks)
  assert(arm > 0.18 && arm < 0.22)
  assert.equal(armFraction({ x: 0, y: 1, z: 11 }, { x: 0, y: 1, z: 13 }, p.blocks), 1)
})
test('walk up and back down the portico steps', () => {
  const steps = Array.from({ length: 6 }, (_, k) => wall(0, -14.45 - k * 0.4, 10, 0.4, 0.17 * (k + 1)))
  const p = new Walker([...steps, wall(0, -18.35, 12, 3.4, 1.02), wall(0, -19.5, 5, 0.24, 4, 1.005)], [])
  p.reset(landmarks[1])
  advance(p, 2, run)
  assert.equal(p.y, 1.02)
  assert(p.z >= -19.1 && p.z < -19)
  advance(p, 1.5, { forward: -1, run: true })
  assert.equal(p.y, 0)
  assert(p.grounded)
})
test('low ceiling forces crouch and limits jumps', () => {
  const p = new Walker([wall(0, 10, 6, 3, 2, 1.4)], [])
  advance(p, 1.5, walk)
  assert(p.z > 11.7)
  advance(p, 0.85, { ...walk, low: true })
  advance(p, 0.2)
  assert(p.crouch && p.z < 11)
  advance(p, 2, walk)
  assert(!p.crouch)
  const q = new Walker([wall(0, 14, 3, 3, 3, 2.1)], [])
  q.jump()
  advance(q, 0.12)
  assert(q.y <= 0.311 && q.vy <= 0)
})
test('seat and aerial controls preserve walking position', () => {
  const p = new Walker([], [{ x: -4.88, z: 5, heading: Math.PI / 2 }])
  p.reset(landmarks[3])
  p.interact()
  assert(p.seat)
  advance(p, 1, run)
  p.interact()
  assert(!p.seat)
  const beforeFlight = p.heading
  p.toggleFlight()
  advance(p, 1, { ...run, up: true })
  assert(p.active.y > 10)
  p.heading = 1
  p.toggleFlight()
  assert.equal(p.heading, beforeFlight)
  assert.deepEqual([p.x, p.y, p.z], [-3.48, 0, 5])
})
test('restore validates ground and obstacles', () => {
  const p = new Walker([wall(0, 0, 1, 1, 2)], [])
  const good = { x: 0, y: 0, z: 14, heading: 1, pitch: 0.5 }
  assert(!p.restore({ ...good, z: 0 }))
  assert(!p.restore({ ...good, y: 1 }))
  assert(!p.restore({ ...good, x: NaN }))
  assert(p.restore(good))
  assert.equal(p.heading, 1)
  assert.equal(surface(p.x, p.z), '石板路')
  assert.equal(surface(31, 4), '跑道')
  assert.equal(surface(-6, 5), '草地')
})
