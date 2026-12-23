import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {registerFieldBotany,fieldBotany,plantPoplar} from '../src/field-botany.ts'
const data=Uint8Array.from(readFileSync(new URL('../assets/field-botany.glb',import.meta.url))).buffer
const root=(await new GLTFLoader().parseAsync(data,'')).scene
registerFieldBotany(root)
test('both lawn species are native, bounded to their permitted tile and thinner in the middle ring',()=>{
 for(const v of [0,1]){const near=fieldBotany('LawnN'+v),mid=fieldBotany('LawnM'+v);for(const g of [near,mid]){g.computeBoundingBox();const b=g.boundingBox;assert.ok(b.min.x>=-.32001&&b.max.x<=.32001&&b.min.z>=-.32001&&b.max.z<=.32001);assert.ok(b.max.y>.07&&b.max.y<.14)}assert.ok(near.index.count>=320*3&&near.index.count<=450*3);assert.ok(mid.index.count*2<near.index.count)}
})
test('landmark uses actual relief, original ground anchor and seven original angular cut branches',()=>{
 const s=new T.Scene();assert.ok(plantPoplar(s,11,1.54,-72));const o=s.children[0];assert.deepEqual(o.position.toArray(),[11,1.54,-72]);assert.ok(o.geometry.index.count/3>4400&&o.castShadow)
 const pos=o.geometry.attributes.position,v=new T.Vector3()
 for(let j=0;j<7;j++){const want=new T.Vector3(2*Math.cos(j*2.4),6.35+j*.36,2*Math.sin(j*2.4));let d=Infinity;for(let i=0;i<pos.count;i++)d=Math.min(d,v.fromBufferAttribute(pos,i).distanceTo(want));assert.ok(d<.06)}
 for(const n of ['Hedge0','Hedge1']){const g=fieldBotany(n);assert.ok(g.index.count/3>1600&&g.index.count/3<3000);assert.ok(g.attributes.color.count===g.attributes.position.count)}
})

test('distant open soil preserves collared square/round rims and no static instance buffer is re-uploaded unnecessarily',async()=>{
 const {outerWell,well,treeWells}=await import('../src/orchard.ts')
 for(const paved of [false,true]){const g=outerWell(paved);assert.equal(g.index.count/3,paved?20:40);assert.ok(g.index.count<well(paved,true).index.count*.5);g.computeBoundingBox();assert.ok(Math.abs(g.boundingBox.max.x-(paved?.73:.77))<.0001);assert.ok(g.boundingBox.max.y>.099)}
 const mesh=new T.Scene(),w=treeWells(mesh,[{x:-220,z:-130,y:0},{x:131,z:112,y:0}]);w(new T.Vector3(0,100,0),2);const changes=mesh.children.map(m=>m.instanceMatrix.version);w(new T.Vector3(8,100,0),2);assert.deepEqual(mesh.children.map(m=>m.instanceMatrix.version),changes)
 const real=mesh.children.filter(m=>m.count>0);assert.equal(real.length,2);assert.ok(real.every(m=>m.name.includes('天际远景')&&m.boundingSphere.radius<2))
})

test('exact original flowering tree root sites persist across two true branch and flower LODs',async()=>{
 const {registerFlowering,floweringLod,prepareFlowering}=await import('../src/field-orchard.ts'),{crabapple}=await import('../src/orchard.ts')
 const load=async n=>(await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(new URL('../assets/field-orchard-'+n+'.glb',import.meta.url))).buffer,'')).scene
 const far=await load('far'),close=await load('close');let calls=0;registerFlowering(far,async()=>{calls++;return close})
 const s=new T.Scene(),M=(x,z)=>new T.Matrix4().makeTranslation(x,0,z),mats=[M(-231,82),M(-248,142),M(-235,161)],up=floweringLod(s,1,mats,false),get=()=>s.children.flatMap(m=>Array.from({length:m.count},(_,i)=>{const a=new T.Matrix4();m.getMatrixAt(i,a);return a.elements.slice(12,15).join(',')})).sort()
 for(let k=0;k<3;k++){const h=close.getObjectByName('BloomN'+k).geometry,l=far.getObjectByName('BloomF'+k).geometry,original=crabapple(590+k*17);h.computeBoundingBox();original.computeBoundingBox();assert.ok(h.index.count/3===15726&&l.index.count/3===3702&&h.index.count<original.index.count)
 for(let axis of ['x','y','z'])for(let prop of ['min','max'])assert.ok(Math.abs(h.boundingBox[prop][axis]-original.boundingBox[prop][axis])<.03)}
 const positions=get();up(new T.Vector3(150,100,90),2);assert.equal(calls,0);up(new T.Vector3(-230,2,84),2);await prepareFlowering();assert.equal(calls,1);up(new T.Vector3(-230,2,84),2);assert.equal(s.children.find(m=>m.name.includes('五瓣')).count,1);assert.deepEqual(get(),positions);up(new T.Vector3(100,30,30),2);assert.deepEqual(get(),positions);assert.equal(s.children.find(m=>m.name.includes('五瓣')).count,0)
})
