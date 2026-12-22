import test from 'node:test'
import assert from 'node:assert/strict'
import { MeshStandardMaterial, PerspectiveCamera, ShaderLib, Vector3 } from 'three'
import { wang, classmate, schoolmatePhoto, landmarks, nearestSchoolmate } from '../src/layout.ts'
import { wangDialogue } from '../src/wang-dialogue.ts'
import { uniformFabric } from '../src/uniform-fabric.ts'

test('four new conversation groups branch back and the camera option requires both classmates', () => {
  const topics = ['shade', 'rain', 'run', 'promise']
  const menu = wangDialogue('topics', true, false)
  assert.deepEqual(menu.options.slice(0,4).map(o => o.to), topics)
  for (const topic of ['wang', 'last', 'wait', 'topics', ...topics]) {
    const away = wangDialogue(topic, true, false)
    assert.ok(!away.options.some(o => o.to === 'pair'))
    assert.ok(wangDialogue(topic, true, true).options.some(o => o.to === 'pair'))
    if (topics.includes(topic)) {
      assert.ok(away.options.some(o => o.to === 'topics'))
      assert.ok(away.options.some(o => o.to !== 'topics'))
    }
  }
  assert.match(wangDialogue('last', false, true).line, /传一下/)
  assert.notEqual(wangDialogue('wang', false, false).line, wangDialogue('wang', true, false).line)
})

test('Wang stays camera-left and Ni camera-right, with clearance across photo formats', () => {
  assert.ok(classmate.x - wang.x > 1.3)
  assert.equal(wang.z, classmate.z)
  for (const aspect of [390/700, 4/3, 16/9, 2.2]) {
    const frame = schoolmatePhoto(aspect)
    const camera = new PerspectiveCamera(frame.fov, aspect, .05, 100)
    camera.position.set(frame.x, frame.cameraY, frame.z + frame.distance)
    camera.lookAt(frame.x, frame.aimY, frame.z)
    camera.updateMatrixWorld()
    const x = (worldX, height=1.65) => new Vector3(worldX,height,frame.z).project(camera)
    assert.ok(x(wang.x + .28).x < -.15)
    assert.ok(x(classmate.x - .28).x > .15)
    assert.ok(x(wang.x - .28).x > -.83)
    assert.ok(x(classmate.x + .28).x < .83)
    assert.ok(x(wang.x, 1.89).y < .97)
  }
  for (const actor of [wang, classmate]) {
    const point = landmarks.find(x => x.name === actor.name)
    assert.equal(nearestSchoolmate(point.x, point.z), actor)
  }
})

test('fabric leaves original material alone and attaches rest-space shading to Three standard shader', () => {
  const source = new MeshStandardMaterial({roughness:.76, vertexColors:true})
  const fabric = uniformFabric(source)
  assert.notEqual(fabric, source)
  assert.equal(source.name, '')
  assert.equal(fabric.vertexColors, true)
  assert.notEqual(fabric.customProgramCacheKey(), source.customProgramCacheKey())
  const shader = {...ShaderLib.standard}
  fabric.onBeforeCompile(shader)
  assert.match(shader.vertexShader, /fabricRest = position/)
  assert.match(shader.fragmentShader, /fwidth\(threads\)/)
  assert.match(shader.fragmentShader, /warmSkin/)
  assert.match(shader.fragmentShader, /dFdx\(knitHeight\)/)
  assert.match(shader.fragmentShader, /roughnessFactor = mix/)
})
