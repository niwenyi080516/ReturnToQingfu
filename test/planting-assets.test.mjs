import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Box3 } from 'three'

async function model(name) {
  const bytes = readFileSync(new URL('../assets/' + name + '.glb', import.meta.url))
  return (await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')).scene
}

test('Blender plant modules use local pivots, bounded geometry and game-ready attributes', async () => {
  const scene = await model('planting')
  for (const [prefix, count, attribute, maxTriangles] of [
    ['Flower', 4, 'color', 150], ['Grass', 2, 'color', 60], ['Crown', 2, 'uv', 55],
  ]) for (let i = 0; i < count; i++) {
    const part = scene.getObjectByName(prefix + i)
    assert.ok(part?.isMesh)
    assert.ok(part.geometry.hasAttribute(attribute))
    assert.ok(part.geometry.hasAttribute('normal'))
    assert.ok(part.geometry.index.count / 3 <= maxTriangles)
    const local = part.clone()
    local.position.set(0, 0, 0)
    const box = new Box3().setFromObject(local)
    if (prefix !== 'Crown') assert.ok(box.min.y >= -.001 && box.max.y <= .42)
    else assert.ok(box.min.y < -.5 && box.max.y > .5)
  }
})

test('refined Blender uniform preserves both characters and the shared walking rig', async () => {
  const scene = await model('students')
  const uniform = scene.getObjectByName('Uniform')
  assert.ok(uniform?.isSkinnedMesh)
  assert.deepEqual(uniform.skeleton.bones.map(b => b.name).sort(), [
    'ArmL', 'ArmR', 'Chest', 'ElbowL', 'ElbowR', 'FootL', 'FootR', 'Head', 'Hips',
    'KneeL', 'KneeR', 'ThighL', 'ThighR',
  ])
  assert.ok(uniform.geometry.hasAttribute('color'))
  assert.ok(uniform.geometry.index.count / 3 <= 33100)
  const weights = uniform.geometry.getAttribute('skinWeight')
  for (let i=0;i<weights.count;i++)
    assert.ok(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1)<.001)
  for (const name of ['PlayerHead','NiHead','NiHeadFar','NiHair','NiHairFar','NiFrames','NiFramesFar'])
    assert.ok(scene.getObjectByName(name)?.isMesh, name)
})
