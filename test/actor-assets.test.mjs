import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Box3, Scene, PerspectiveCamera } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Walker } from '../src/motion.ts'
import { student } from '../src/student.ts'

globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
const assets=async()=> (await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(new URL('../assets/students.glb',import.meta.url))).buffer,'')).scene

test('near and far Blender uniforms share complete skinning and bounded silhouette',async()=>{
  const scene=await assets(), near=scene.getObjectByName('Uniform'), far=scene.getObjectByName('UniformFar')
  assert.ok(near?.isSkinnedMesh && far?.isSkinnedMesh)
  assert.deepEqual(near.skeleton.bones.map(b=>b.name),far.skeleton.bones.map(b=>b.name))
  const tris=m=>m.geometry.index.count/3
  assert.ok(tris(far)>8500 && tris(far)<tris(near)*.39)
  for(const m of [near,far]){
    const weights=m.geometry.getAttribute('skinWeight')
    for(let i=0;i<weights.count;i++)assert.ok(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1)<.001)
  }
  const a=new Box3().setFromObject(near,true),b=new Box3().setFromObject(far,true)
  assert.ok(a.max.distanceTo(b.max)<.025 && a.min.distanceTo(b.min)<.025)
})

test('player facial topology and hair are independent Blender meshes with matching distant models',async()=>{
  const models=await assets()
  for(const role of ['PlayerHead','PlayerHair']){
    const near=models.getObjectByName(role),far=models.getObjectByName(role+'Far')
    assert.ok(near?.isMesh && far?.isMesh)
    if(role==='PlayerHead'){
      // The exact original face-only mesh is cheaper than either v1.17 face
      // LOD, so the original shape can remain identical at every distance.
      assert.equal(near.geometry.index.count/3,2306)
      assert.equal(far.geometry.index.count/3,2306)
    }else{
      assert.ok(near.geometry.index.count/3>10000)
      assert.ok(far.geometry.index.count/3<near.geometry.index.count/3*.30)
    }
    assert.ok(near.geometry.hasAttribute('color')&&far.geometry.hasAttribute('normal'))
  }
  const scene=new Scene(), actor=student(scene,models),body=actor.root.getObjectByName('WeightedUniformLOD')
  assert.equal(body.levels.length,2)
  const camera=new PerspectiveCamera(55,1,.1,100)
  camera.position.set(0,1.1,2.0);scene.updateMatrixWorld(true);camera.updateMatrixWorld()
  body.update(camera);assert.ok(body.levels[0].object.visible && !body.levels[1].object.visible)
  camera.position.set(0,1.7,3.65);camera.updateMatrixWorld();body.update(camera)
  assert.ok(!body.levels[0].object.visible && body.levels[1].object.visible,'ordinary 3rd person')
  camera.position.set(0,1.4,2.7);camera.updateMatrixWorld();body.update(camera)
  assert.ok(body.levels[1].object.visible,'hysteresis suppresses toggling around threshold')
  camera.position.set(0,1.1,2.0);camera.updateMatrixWorld();body.update(camera)
  assert.ok(body.levels[0].object.visible,'portrait zoom resolves near mesh')
})

test('both levels flex the fingers together without moving the torso or another actor',async()=>{
  const models=await assets(),scene=new Scene(),player=student(scene,models),ni=student(scene,models,'NiHead')
  const walker=new Walker([],[])
  const uniforms=actor=>actor.root.getObjectByName('WeightedUniformLOD').levels.map(l=>l.object)
  ni.pose(walker,0,1/60,0)
  for(let i=0;i<90;i++){
    walker.step(1/120,{forward:1,right:0,run:true,low:false,up:false})
    player.pose(walker,i/120,1/120,0)
  }
  for(const mesh of uniforms(player)){
    const {Grip,Tailoring}=mesh.morphTargetDictionary
    assert.ok(mesh.morphTargetInfluences[Grip]>.76)
    assert.equal(mesh.morphTargetInfluences[Tailoring],1)
    const shifts=mesh.geometry.morphAttributes.position[Grip],pos=mesh.geometry.getAttribute('position')
    let bent=0
    for(let i=0;i<shifts.count;i++){
      const d=Math.hypot(shifts.getX(i),shifts.getY(i),shifts.getZ(i))
      if(!d)continue
      assert.ok(pos.getY(i)<.816 && pos.getY(i)>.64 && Math.abs(pos.getX(i))>.12)
      if(d>.02)bent++
    }
    assert.ok(bent>50)
  }
  for(const mesh of uniforms(ni))assert.equal(mesh.morphTargetInfluences[mesh.morphTargetDictionary.Grip],.25)
  const idle=new Walker([],[])
  player.pose(idle,2.42,1,0,idle,0,undefined,.68)
  for(const mesh of uniforms(player))assert.equal(mesh.morphTargetInfluences[mesh.morphTargetDictionary.Grip],0)
})

test('blink drives only eye islands, with both eyes open for a photo',async()=>{
  const models=await assets()
  for(const face of ['NiHead','PlayerHead']){
    const actor=student(new Scene(),models,face),p=new Walker([],[])
    const t=face==='NiHead'?.95:2.42
    for(const photo of [false,true]){
      actor.pose(p,t,1,0,p,0,undefined,0,false,photo)
      for(const suffix of ['','Far']){
        const mesh=actor.root.getObjectByName(face+suffix)
        const index=mesh.morphTargetDictionary.Blink,weight=mesh.morphTargetInfluences[index]
        assert.ok(photo?weight<.001:weight>.99)
        const pos=mesh.geometry.getAttribute('position'),delta=mesh.geometry.morphAttributes.position[index]
        const sides=new Set()
        for(let i=0;i<pos.count;i++)if(delta.getY(i)){
          assert.ok(Math.abs(pos.getY(i)-1.622)<.01 && pos.getZ(i)<-.058)
          sides.add(Math.sign(pos.getX(i)))
        }
        assert.equal(sides.size,2)
      }
    }
  }
})
