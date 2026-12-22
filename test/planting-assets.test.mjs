import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Box3 } from 'three'
import { lawnSamples } from '../src/lawn.ts'

// Node can validate the GLB's embedded PNG and material in this test; the
// real bitmap is separately decoded by the WebGL browser smoke test.
globalThis.self = globalThis
globalThis.createImageBitmap = async blob => {
  const bytes = Buffer.from(await blob.arrayBuffer())
  assert.equal(bytes.subarray(1,4).toString(), 'PNG')
  return {width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)}
}

async function model(name) {
  const bytes = readFileSync(new URL('../assets/' + name + '.glb', import.meta.url))
  return (await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')).scene
}

test('Blender plant modules use local pivots, bounded geometry and game-ready attributes', async () => {
  const scene = await model('planting')
  for (const [prefix, count, attribute, maxTriangles] of [
    ['Flower', 4, 'color', 150], ['Grass', 2, 'color', 60], ['Lawn', 2, 'color', 408], ['LawnMid', 2, 'color', 100], ['Crown', 2, 'uv', 55],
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
    if (prefix.startsWith('Lawn')) {
      assert.ok(box.max.y>.12 && box.max.y<.185)
      assert.ok(box.max.x-box.min.x>.5 && box.max.z-box.min.z>.5)
      assert.equal(part.material.transparent,false)
      assert.ok(part.geometry.index.count / 3 >= (prefix === 'Lawn' ? 390 : 90))
    }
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
  assert.ok(uniform.geometry.index.count / 3 <= 36100)
  const weights = uniform.geometry.getAttribute('skinWeight')
  for (let i=0;i<weights.count;i++)
    assert.ok(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1)<.001)
  for (const name of ['PlayerHead','NiHead','NiHeadFar','NiHair','NiHairFar','NiFrames','NiFramesFar'])
    assert.ok(scene.getObjectByName(name)?.isMesh, name)
  const crest=scene.getObjectByName('SchoolCrest')
  assert.ok(crest?.isMesh)
  assert.ok(crest.geometry.hasAttribute('uv'))
  assert.ok(crest.material.alphaTest > .4 && !crest.material.transparent)
  assert.equal(crest.material.map.image.width,416)
  assert.equal(crest.material.map.image.height,502)
})


test('three-dimensional lawns cover the interior and keep away from paving, following grade', () => {
  const bed={l:5,r:12,n:-19,s:-15}
  const grade=(x,z)=>.068+x*.04+z*.1
  const plants=lawnSamples(bed,grade)
  assert.ok(plants.length>=60)
  const center=plants.filter(p=>p.x>7&&p.x<10&&p.z>-18&&p.z<-16)
  assert.ok(center.length>=12)
  for(const p of plants){
    assert.ok(p.x-.32*p.width>bed.l && p.x+.32*p.width<bed.r)
    assert.ok(p.z-.32*p.depth>bed.n && p.z+.32*p.depth<bed.s)
    assert.ok(Math.abs(p.y-grade(p.x,p.z)+.009)<.0001)
    assert.ok(Math.abs(p.dx-.04)<.0001 && Math.abs(p.dz-.1)<.0001)
  }
  assert.deepEqual(plants,lawnSamples(bed,grade))
  assert.equal(lawnSamples({...bed,r:5.2},grade).length,0)
})

test('near lawn adds standing shoots without re-seeding the mid LOD; far crowns stay quarter-budget', async () => {
  const scene=await model('planting')
  const positions=name=>{
    const a=scene.getObjectByName(name).geometry.getAttribute('position')
    return new Set(Array.from({length:a.count},(_,i)=>
      [a.getX(i),a.getY(i),a.getZ(i)].map(n=>Math.round(n*1e5)).join(',')))
  }
  for(const v of [0,1]){
    const near=positions('Lawn'+v),mid=positions('LawnMid'+v)
    for(const p of mid)assert.ok(near.has(p),'mid-range leaves must persist when approaching')
    const tips=[...near].filter(k=>Number(k.split(',')[1])>6500)
    assert.ok(tips.length>200,'individually modelled leaves, not crossed rectangles')
    const crown=scene.getObjectByName('Crown'+v).geometry
    const far=scene.getObjectByName('CrownFar'+v).geometry
    assert.equal(far.index.count/crown.index.count,.25)
    assert.ok(far.hasAttribute('uv'))
    far.computeBoundingBox();crown.computeBoundingSphere()
    const pos=far.getAttribute('position')
    for(let i=0;i<pos.count;i++){
      const d=(pos.getX(i)-crown.boundingSphere.center.x)**2+(pos.getY(i)-crown.boundingSphere.center.y)**2+(pos.getZ(i)-crown.boundingSphere.center.z)**2
      assert.ok(d<=crown.boundingSphere.radius**2,'near-cell bound must also enclose coarse canopy')
    }
  }
  const trunk=scene.getObjectByName('Trunk').geometry
  assert.ok(trunk.hasAttribute('uv') && trunk.index.count/3<=48)
  trunk.computeBoundingBox()
  assert.ok(Math.abs(trunk.boundingBox.min.y)<.001 && Math.abs(trunk.boundingBox.max.y-1)<.001)
})
