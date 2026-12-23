import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {student} from '../src/student.ts'
import {Walker} from '../src/motion.ts'
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1})
test('tailored sleeves and trousers are independently animated sparse Blender sculpts at both LODs',async()=>{
  const bytes=readFileSync(new URL('../assets/students.glb',import.meta.url))
  const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12))),oldCount=gltf.extras.QF_GarmentMotion[0]
  for(const name of ['Uniform','UniformFar']){
    const mesh=gltf.meshes[gltf.nodes.find(n=>n.name===name).mesh]
    for(const target of mesh.primitives[0].targets.slice(-4)){
      for(const k of ['NORMAL','POSITION']){const a=gltf.accessors[target[k]];assert.ok(a.sparse.count>180&&a.sparse.count<1200);assert.ok(target[k]>=oldCount)}
    }
  }
  const models=(await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')).scene
  const a=student(new Scene(),models),p=new Walker([],[])
  let maxAsymmetry=0
  for(let i=0;i<125;i++){
    p.step(1/120,{right:0,forward:1,low:false,up:false,run:true});a.pose(p,i/120,1/120,p.y)
    const [near,far]=a.root.getObjectByName('WeightedUniformLOD').levels.map(x=>x.object)
    for(const k of ['SleeveL','SleeveR','TrouserL','TrouserR']){
      const v=near.morphTargetInfluences[near.morphTargetDictionary[k]];assert.ok(v>=0&&v<=1)
      assert.equal(v,far.morphTargetInfluences[far.morphTargetDictionary[k]])
    }
    maxAsymmetry=Math.max(maxAsymmetry,Math.abs(near.morphTargetInfluences[near.morphTargetDictionary.TrouserL]-near.morphTargetInfluences[near.morphTargetDictionary.TrouserR]))
  }
  assert.ok(maxAsymmetry>.75)
})
