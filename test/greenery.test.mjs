import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { fields, flagCourt, fieldRise, ancientTree, onYellowPath } from '../src/layout.ts'
import { pitchBlades, pitchTiles, footballGrass, pitchLevel } from '../src/pitch.ts'
import { clippedShrub, bermudaClump, registerUnderstory, understory } from '../src/understory.ts'
import { shrubLayout, planting } from '../src/landscape.ts'
import { collarMap } from '../src/lawn.ts'

test('tree wells keep clear soil across texel boundaries without losing the surrounding lawn',()=>{
  const roots=[{x:19.9,z:-32.41},{x:-181.05,z:142.78}]
  const map=collarMap(roots)
  const {data,width}=map.image
  assert.equal(map.magFilter,T.LinearFilter)
  assert.equal(map.format,T.RedFormat)
  // Mirror the shader's bilinear lookup and sub-texel correction in metres.
  function sample(x,z){
    const step=640/width, u=(x+336)/step-.5, v=(z+320)/step-.5
    const a=u-Math.floor(u), b=v-Math.floor(v)
    const i=Math.floor(u)+Math.floor(v)*width
    const lo=data[i]*(1-a)+data[i+1]*a
    const hi=data[i+width]*(1-a)+data[i+width+1]*a
    return ((1-b)*lo+b*hi)/64-(a*(1-a)+b*(1-b))*step**2
  }
  for(const {x,z} of roots){
    for(let k=0;k<16;k++){
      const dx=Math.cos(k*Math.PI/8),dz=Math.sin(k*Math.PI/8)
      for(const r of [0,.75,.89,1.1])
        assert.ok(Math.abs(sample(x+dx*r,z+dz*r)-r*r)<.009)
    }
  }
  assert.ok(sample(0,0)>3)
})

test('football tiles stay inside both touchlines and never occupy the full flag podium',()=>{
  for(const f of fields){
    const tiles=new Set()
    for(let i=-5;i<=5;i++)for(let j=-9;j<=9;j++){
      for(const tile of pitchTiles(f.x+6*i,f.z+6*j,2)){
        assert.equal(tile.f,f)
        assert.ok(Math.abs(tile.x-f.x)+.5<=f.fw/2 && Math.abs(tile.z-f.z)+.5<=f.fd/2)
        assert.ok(Math.abs(tile.x-flagCourt.x)+.5>=flagCourt.w/2 || Math.abs(tile.z-flagCourt.z)+.5>=flagCourt.d/2)
        tiles.add(tile.x+'/'+tile.z)
      }
    }
    assert.equal(tiles.size,f.fw*f.fd-(f.z<0?50:0))
    assert.equal(pitchLevel(f),f.z<0?fieldRise:.029)
  }
  const g=pitchBlades(),p=g.attributes.position
  for(let i=0;i<p.count;i+=3){
    assert.ok(p.getY(i)<0 && p.getY(i+2)>.011 && p.getY(i+2)<.037)
  }
})

test('one bounded grass patch survives quality changes, aerial mode and teleporting between fields',()=>{
  const scene=new T.Scene(), update=footballGrass(scene,new T.Texture())
  const patch=scene.getObjectByName('Football turf')
  assert.equal(scene.children.length,1)
  for(const f of fields){
    const eye=new T.Vector3(f.x,pitchLevel(f)+1.6,f.z)
    let last=0
    for(const q of [0,1,2]){
      update(eye,q)
      assert.ok(patch.visible && patch.count<=patch.instanceMatrix.count)
      const count=patch.geometry.drawRange.count*patch.count/3
      assert.ok(count>last && count<330000)
      last=count
      const before=patch.instanceMatrix.array.slice()
      update(eye.clone().addScalar(.1),q)
      assert.deepEqual(patch.instanceMatrix.array,before)
      update(eye.clone().setY(99),q)
      assert.equal(patch.visible,false)
      update(eye,q)
      assert.ok(patch.visible && patch.boundingSphere.containsPoint(eye.clone().setY(pitchLevel(f))))
    }
    update(new T.Vector3(f.x+f.fw/2+8,1.5,f.z),2)
    assert.equal(patch.visible,false)
  }
})

test('offline plant kit has two rooted shrubs, eight grasses and live near/far groups',async()=>{
  const b=readFileSync(new URL('../assets/understory.glb',import.meta.url))
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(b).buffer,'')
  assert.equal(scene.getObjectsByProperty('isMesh',true).length,10)
  registerUnderstory(scene,...Array.from({length:4},()=>new T.Texture()))
  assert.equal(understory.canopy.flipY,true)
  assert.equal(understory.willow.flipY,false)
  for(const g of [clippedShrub(),clippedShrub(55),...understory.shrubs]){
    g.computeBoundingBox()
    assert.ok(g.boundingBox.min.y<=-.32&&g.boundingBox.max.y<1.2)
    assert.ok(g.index.count/3<7000)
    assert.equal(g.attributes.position.count,g.attributes.uv.count)
  }
  for(const index of [0,1]){
    const g=bermudaClump(understory,index)
    g.computeBoundingBox()
    assert.ok(g.boundingBox.min.y<0 && g.boundingBox.max.y<.32)
    assert.ok(g.index.count/3<=175)
  }
  const plan=shrubLayout(),samples=[...plan.sets.values()].flat()
  assert.ok(samples.filter(([x,,z])=>Math.hypot(x-ancientTree.x,z-ancientTree.z)<4.5).length>16)
  assert.ok(samples.every(([x,,z])=>!onYellowPath(x,z)))
  const world=new T.Scene(),far=new T.MeshStandardMaterial()
  const update=planting(world,far,plan)
  update(2,new T.Vector3(35,1.6,-31))
  const shown=()=>world.children.filter(m=>m.visible && m.material!==far)
  assert.ok(shown().some(m=>m.material.map===understory.willow))
  assert.ok(shown().some(m=>m.material.map===understory.privet))
  assert.ok(world.children.every(m=>m.count>0 && m.count<=m.instanceMatrix.count))
  update(2,new T.Vector3(35,86,-31))
  assert.equal(shown().length,0)
  assert.ok(world.children.some(m=>m.visible&&m.material===far))
})
