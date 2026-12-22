import { jumpPose } from '../src/gait.ts'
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

test('jump pose tucks at apex, extends to land and recovers from contact', () => {
  const launch = jumpPose(.015, 5.2, 3, 10, 0)
  const apex = jumpPose(.32, .2, 3, 10, 0)
  const fall = jumpPose(.61, -5.1, 3, 10, 0)
  assert.ok(launch.blend < .06 && apex.blend === 1)
  assert.ok(apex.tuck > .9 && fall.tuck < .3 && fall.reach > .9)
  assert.equal(jumpPose(0,0,3,0,1).impact,0)
  assert.equal(jumpPose(0,0,3,.055,1).impact,1)
  assert.equal(jumpPose(0,0,3,.28,1).impact,0)
})

test('editable Blender walk/run and jump keep cyclic and anatomically distinct poses', async () => {
  const {clipAngle,strideAngle,groundChannel:g,airChannel:a,airPhase,jumpAngle}=await import('../src/gait.ts')
  for(const clip of ['Walk','Run'])for(const c of Object.values(g)){
    assert.equal(clipAngle(clip,0,c),clipAngle(clip,1,c))
    for(let n=1;n<=128;n++)
      assert.ok(Math.abs(clipAngle(clip,n/128,c)-clipAngle(clip,(n-1)/128,c))<.065)
  }
  assert.ok(strideAngle(.125,g.shoulder,1)<strideAngle(.125,g.shoulder,0)-.25)
  assert.ok(strideAngle(.625,g.elbow,1)>strideAngle(.625,g.elbow,0)+.65)
  assert.ok(jumpAngle(.5,a.hip,1)>jumpAngle(.5,a.hip,0)+.32)
  assert.ok(jumpAngle(.5,a.knee,0)<jumpAngle(.5,a.knee,1)-.22)
  assert.ok(jumpAngle(1,a.knee,1)>jumpAngle(.5,a.knee,1)+.7)
  for(const dt of [1/120,1/60,1/30]){
    const launch=5.4
    for(let t=0;t<launch/8;t+=dt)assert.ok(Math.abs(airPhase(t,launch-16*t)-8*t/launch)<1e-8)
  }
  assert.ok(airPhase(.1,-1.6)>.7,'stepping off a ledge is not a new push-off')
})
