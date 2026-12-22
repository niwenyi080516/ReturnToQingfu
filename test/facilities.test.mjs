import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { facilityKit,facilityNames,registerFacilities } from '../src/facilities.ts'

test('Blender equipment library has validated geometry and one shared physical finish', async()=>{
  const raw=fs.readFileSync(new URL('../assets/facilities.glb',import.meta.url))
  const content=JSON.parse(raw.subarray(20,20+raw.readUInt32LE(12)).toString())
  assert.deepEqual(content.nodes.map(n=>n.name).sort(),[...facilityNames].sort())
  assert.equal(content.materials.length,1)
  const material=content.materials[0].pbrMetallicRoughness
  assert.ok(material.metallicFactor>0&&material.roughnessFactor>.5)
  for(const mesh of content.meshes){
    assert.equal(mesh.primitives.length,1)
    const {attributes,indices}=mesh.primitives[0]
    assert.equal(content.accessors[indices].count%3,0)
    assert.ok(content.accessors[indices].count<=3*2800)
    assert.equal(content.accessors[attributes.POSITION].count,content.accessors[attributes.NORMAL].count)
    assert.equal(content.accessors[attributes.POSITION].count,content.accessors[attributes.COLOR_0].count)
    assert.ok(content.accessors[attributes.POSITION].min.every(Number.isFinite))
  }
  const asset=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'')
  registerFacilities(asset.scene)
  const kit=facilityKit(()=> 'fixture')
  const scene=new T.Scene()
  for(const name of facilityNames){
    assert.ok(kit.place(name,-90,0,-100))
    assert.ok(kit.place(name,-90,1,100,Math.PI*.5,.8,1,1))
  }
  kit.mount(scene,false)
  const stats=scene.userData.facilityKit
  assert.equal(stats.total,facilityNames.length*2)
  assert.equal(stats.north,stats.south)
  assert.equal(stats.batches,2)
  assert.equal(scene.children.length,2)
  for(const mesh of scene.children){
    assert.ok(mesh.castShadow&&mesh.receiveShadow)
    const box=new T.Box3().setFromObject(mesh)
    assert.ok(box.min.toArray().every(Number.isFinite)&&box.max.toArray().every(Number.isFinite))
  }
  const editable=new T.Scene()
  kit.mount(editable,true)
  assert.equal(editable.children.length,stats.total)
  assert.ok(editable.children.every(m=>m.name.startsWith('fixture · ')))
})
