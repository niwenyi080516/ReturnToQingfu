import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Box3, Scene } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { classmate, wang, landmarks, nearestSchoolmate } from '../src/layout.ts'
import { student, wangZhinan } from '../src/student.ts'
import { Walker, armFraction } from '../src/motion.ts'
import { Companion } from '../src/companion.ts'

// WebGL tests decode the actual bitmaps. Here we inspect the assembled skeleton.
globalThis.self = globalThis
globalThis.createImageBitmap = async () => ({width: 1, height: 1})
async function load(name) {
  const bytes = readFileSync(new URL('../assets/'+name+'.glb', import.meta.url))
  return (await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')).scene
}

test('Wang has a fitted shared uniform, a taller silhouette and glasses at both distances', async () => {
  const [models, portrait] = await Promise.all([load('students'), load('wang')])
  const scene = new Scene()
  const ni = student(scene, models, 'NiHead')
  const update = wangZhinan(scene, models, portrait)
  const root = scene.getObjectByName(wang.name)
  const mate = new Companion([wang]).walker
  const p = new Walker([wang], [])
  p.reset(landmarks.find(l => l.name === wang.name))
  ni.pose(mate, 0, .1, 0)
  update(p, 0, true)
  scene.updateMatrixWorld(true)
  const box = object => new Box3().setFromObject(object, true)
  const niBox = box(ni.root)
  const wangBox = box(root)
  const difference = wangBox.max.y - niBox.max.y
  assert.ok(difference > .035 && difference < .075, 'height difference '+difference)
  assert.ok(Math.abs(wangBox.min.y - .016) < .02, 'shoe height '+wangBox.min.y)
  assert.ok(root.scale.x < ni.root.scale.x)
  assert.ok(root.getObjectByName('SchoolCrest'))
  const lod = root.getObjectByProperty('isLOD', true)
  assert.equal(lod.levels.length, 2)
  for (const {object, distance} of lod.levels) {
    const suffix = distance ? 'Far' : ''
    const face = box(object.getObjectByName('WangSkin'+suffix))
    const rim = object.getObjectByName('WangRim'+suffix)
    assert.ok(rim.material.transparent)
    assert.ok(box(rim).max.z > face.max.z-.025)
    assert.ok(face.max.y > box(rim).max.y && face.min.y < box(rim).min.y)
    assert.ok(object.getObjectByName('WangHair'+suffix))
    const triangles = object.children.reduce((n,m) => n + m.geometry.index.count/3, 0)
    assert.ok(triangles < (distance ? 9000 : 72000))
  }
  for (const offset of [-2, 0, 2]) {
    p.x = wang.x + offset
    update(p, 1, false)
    scene.updateMatrixWorld(true)
    assert.ok(!box(root).intersectsBox(niBox))
  }
})

test('each map shortcut selects its own speaker, and Wang blocks walkers and cameras', () => {
  for (const site of [classmate, wang]) {
    const {x,z} = landmarks.find(l => l.name === site.name)
    assert.equal(nearestSchoolmate(x,z),site)
    assert.ok(x < 6.14-.29, 'clear of flower bed')
  }
  const blocks = [wang]
  const walker = new Walker(blocks, [])
  walker.reset({name:'plaza',x:wang.x,z:wang.z+2,heading:0})
  for (let i=0; i<160; i++)
    walker.step(1/120, {forward:1,right:0,low:false,up:false,run:true})
  assert.ok(walker.z >= wang.z + .29 + wang.d/2 - .001)
  assert.ok(armFraction({x:wang.x,y:1.6,z:wang.z+1},{x:wang.x,y:1.6,z:wang.z-1},blocks)<.5)
})
