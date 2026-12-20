import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Walker } from '../src/motion.ts'
import { student } from '../src/student.ts'
import { stepLength } from '../src/gait.ts'

// Measure the rounded outsole in world space, including the heel/toe pivot.
function contact(shoe) {
  const pitch = shoe.getWorldQuaternion(new T.Quaternion())
  const pivot = pitch.x > 0 ? -0.072 : 0.172
  const v = shoe.localToWorld(new T.Vector3(0, -0.067, -pivot))
  return { height: v.y - 0.016, anchor: -v.z - pivot }
}

for (const [mode, speed, stance] of [
  ['walk', 2.75, 0.515],
  ['run', 6, 0.226],
  ['crouch', 1.45, 0.515],
]) {
  test(mode + ' keeps the supporting foot planted across a complete cycle', () => {
    const p = new Walker([], [])
    const hero = student(new T.Scene())
    const feet = ['leftAnkle', 'rightAnkle'].map((n) => hero.root.getObjectByName(n))
    p.crouch = mode === 'crouch'
    p.speed = speed
    let anchor,
      flight = 0,
      lastY
    for (let i = 0; i <= 500; i++) {
      const phase = i / 500
      p.stride = phase * Math.PI * 2
      p.z = -2 * phase * stepLength(speed, p.crouch)
      hero.pose(p, phase, 1, 0)
      const [a, b] = feet.map(contact)
      if (i === 0) anchor = a.anchor
      assert(Math.min(a.height, b.height) > -1e-5)
      if (phase <= stance) {
        assert(Math.abs(a.anchor - anchor) < 0.001)
        assert(a.height < 0.002)
      }
      if (Math.min(a.height, b.height) > 0.005) flight++
      const y = hero.root.children[0].position.y
      if (i) assert(Math.abs(y - lastY) < 0.003)
      lastY = y
    }
    if (mode === 'run') assert(flight > 80)
    else assert.equal(flight, 0)
  })
}

test('walk to run, landing and a wall stop advance strides only on grounded displacement', () => {
  const p = new Walker([{ x: 0, z: 4, w: 6, d: 0.2, bottom: 0, top: 4 }], [])
  const hero = student(new T.Scene())
  let landed = false,
    airborne = false
  for (let tick = 0; tick < 390; tick++) {
    const phase = p.stride,
      wasGrounded = p.grounded
    if (tick === 95) p.jump()
    p.step(1 / 120, { forward: 1, right: 0, low: false, up: false, run: tick >= 65 })
    hero.pose(p, tick / 120, 1 / 120, p.y)
    assert(p.stride >= phase && p.stride - phase < 0.13)
    if (!wasGrounded || !p.speed) assert.equal(p.stride, phase)
    airborne ||= !p.grounded
    landed ||= p.landed
  }
  assert(airborne && landed)
  assert.equal(p.speed, 0)
  for (const name of ['leftAnkle', 'rightAnkle']) {
    const shoe = hero.root.getObjectByName(name)
    assert(Math.abs(shoe.getWorldPosition(new T.Vector3()).z - p.z) < 0.001)
  }
})
