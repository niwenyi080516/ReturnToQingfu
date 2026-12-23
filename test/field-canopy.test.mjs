import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {registerCrownLayers,crownSection,crownSurface,foregroundCrown,openRealLeaf,closeCrownState} from '../src/field-canopy.ts'
const load=async n=>(await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(new URL('../assets/field-crown-'+n+'.glb',import.meta.url))).buffer,'')).scene
const carriers=await load('carriers'),solids=await load('native');let fetches=0
registerCrownLayers(carriers,new T.Texture(),async()=>{++fetches;return solids})
function bodies(){
 return [0,1].map(k=>{const m=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),4);for(let i=0;i<4;i++){m.setMatrixAt(i,new T.Matrix4().makeTranslation(k*1.3,2,Math.floor(i/2)*95+i%2*1.1));m.setColorAt(i,new T.Color(.3,.6,.45))}return m})
}
test('original three-dimensional leaves and matched carriers incl overhead share two distinct masters',()=>{
 for(let k=0;k<2;k++){const ob=solids.getObjectByName('RealCrown'+k);assert.equal(ob.userData.originalLeafCount,1190);assert.equal(ob.geometry.index.count/3,9316);ob.geometry.computeBoundingBox();const span=ob.geometry.boundingBox.getSize(new T.Vector3());assert.ok(Math.min(...span.toArray())>1.84);assert.ok(Math.max(...span.toArray())<1.96);assert.equal(crownSection(k).index.count/3,48);assert.equal(crownSection(k,true).index.count/3,8)}
 const m=crownSurface({value:0},closeCrownState());assert.ok(m?.m.map);assert.equal(m.depth.map,m.m.map)
})
test('native crowns request on encounter only; real triangles bounded per tier; no repeated upload or stale teleport',async()=>{
 const s=new T.Scene(),c=closeCrownState(),w=foregroundCrown(s,bodies(),c,{value:0}),eye=new T.Vector3(0,2,0),stats=s.userData.physicalLeafLod
 w(0,eye,0);w(0,new T.Vector3(0,65,0),2);w(0,new T.Vector3(-245,2,-230),2);assert.equal(fetches,0)
 w(.3,eye,1);await openRealLeaf();assert.equal(fetches,1);w(.4,eye,1);w(.4,eye,1);assert.equal(stats.active,1);assert.equal(stats.triangles,9316)
 w(.5,eye,2);w(.5,eye,2);assert.equal(stats.active,3);assert.equal(stats.triangles,3*9316);const meshes=s.children.filter(o=>o.name.startsWith('实叶近景 '));const versions=meshes.map(m=>m.instanceMatrix.version);w(.6,eye,2);assert.deepEqual(meshes.map(m=>m.instanceMatrix.version),versions)
 w(.7,new T.Vector3(0,2,94),2);w(.7,new T.Vector3(0,2,94),2);assert.equal(stats.active,3);assert.ok(c.sockets.value.filter(v=>v.w>0).every(v=>v.z>=95))
 w(1,eye,0);assert.equal(stats.active,0);assert.ok(meshes.every(m=>!m.visible));assert.equal(stats.requests,1)
})
test('native asset failure cannot remove the original depth shells',async()=>{
 const lib=await import('../src/field-canopy.ts?missing');lib.registerCrownLayers(carriers,new T.Texture(),async()=>new T.Group())
 const s=new T.Scene(),c=lib.closeCrownState(),w=lib.foregroundCrown(s,bodies(),c,{value:0});for(let i=0;i<3;i++)w(i,new T.Vector3(0,2,0),2);assert.equal(await lib.openRealLeaf(),false);assert.equal(s.userData.physicalLeafLod.active,0);assert.ok(c.sockets.value.every(v=>!v.w));assert.ok(lib.crownSection(0))
})
