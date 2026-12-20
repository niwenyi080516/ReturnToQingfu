import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { reflectionView, wetPavement } from '../src/reflections.ts'

test('the virtual camera reflects height, respects the horizon and clips below-grade objects', () => {
  for (const aspect of [2.35, 0.55, 1]) {
    const eye = new T.PerspectiveCamera(54, aspect, 0.1, 2000)
    const mirror = new T.PerspectiveCamera()
    eye.position.set(-2, 1.46, -28)
    eye.lookAt(0.15, 2.13, -54)
    assert(reflectionView(eye, mirror))
    const eye2 = mirror.getWorldPosition(new T.Vector3())
    assert(Math.abs(eye2.y + 1.46) < 0.00001)
    assert.equal(eye2.z, -28)
    for (const x of [-3, 0, 3]) {
      const point = new T.Vector3(x, 0, -44)
      const a = point.clone().project(eye)
      const b = point.clone().project(mirror)
      assert(Math.abs(a.x + b.x) < 1e-6)
      assert(Math.abs(a.y - b.y) < 1e-6)
      const lit = point.clone().setY(2).project(mirror).z
      assert(lit > -1 && lit < 1)
      assert(point.clone().setY(-0.2).project(mirror).z < -1)
    }
  }
})

test('the extra view is limited to wet cinematic ground shots and restores materials on error', () => {
  const rain = wetPavement()
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera()
  camera.position.set(0, 2, 0)
  const mat = new T.MeshStandardMaterial()
  rain.attach(mat)
  let calls = 0,
    current = null
  const renderer = {
    domElement: { width: 800, height: 480 },
    shadowMap: { needsUpdate: false },
    getRenderTarget: () => current,
    setRenderTarget: (t) => (current = t),
    render() {
      assert.equal(mat.visible, false)
      calls++
    },
  }
  const update = (cinema = true) => rain.update(renderer, scene, camera, cinema)
  update()
  rain.select(true)
  update(false)
  camera.position.y = 45
  update()
  assert.equal(calls, 0)
  camera.position.y = 1.3
  update()
  update()
  assert.equal(calls, 1)
  camera.position.z = -1
  update()
  assert.equal(calls, 2)
  camera.position.set(0, -0.9, 157)
  update()
  assert.equal(calls, 3)
  assert.equal(current, null)
  assert(mat.visible)
  renderer.render = () => {
    throw Error('draw failed')
  }
  camera.position.set(0, 1.3, 2)
  assert.throws(() => update(), /draw failed/)
  assert.equal(current, null)
  assert(mat.visible)
})

test('the two courtyard basins share one view, clipped to the waterline, only when visible', () => {
  const views = wetPavement()
  const camera = new T.PerspectiveCamera(52, 2, 0.1, 200)
  const surface = new T.MeshStandardMaterial()
  const scene = new T.Scene()
  views.attachPools(surface, [{ x: -29, z: -105 }, { x: 29, z: -105 }])
  let passes = 0
  const renderer = {
    domElement: { width: 960, height: 408 },
    shadowMap: { needsUpdate: false },
    getRenderTarget: () => null,
    setRenderTarget() {},
    render(_world, mirrored) {
      assert.equal(surface.visible, false)
      const h = mirrored.getWorldPosition(new T.Vector3()).y
      assert(Math.abs(h - (passes ? -1.6 : -1.6 + 2 * 0.2565)) < 1e-6)
      passes++
    },
  }
  camera.position.set(24, 1.6, -100)
  camera.lookAt(24, 1, -80)
  views.update(renderer, scene, camera, true)
  camera.lookAt(24, 1, -105)
  views.update(renderer, scene, camera, false)
  assert.equal(passes, 0)
  views.update(renderer, scene, camera, true)
  views.update(renderer, scene, camera, true)
  assert.equal(passes, 1)
  views.select(true)
  views.update(renderer, scene, camera, true)
  assert.equal(passes, 2)
  assert(surface.visible)
})
