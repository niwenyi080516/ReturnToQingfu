import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {registerEnvelope,envelopePiece,panSection,insetBacking} from '../src/envelope-kit.ts'
import {roofSet} from '../src/envelope-lod.ts'
const raw=fs.readFileSync(new URL('../assets/campus-envelope.glb',import.meta.url))
const loaded=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'')
registerEnvelope(loaded.scene)
test('authored pieces carry independent UVs, physically useful section depth and compile as PBR surfaces',()=>{
 for(const name of ['HallChamber','DormChamber','CopingCourse','CourtGrid','TrackGrid','RoadGrid','DoorPullReturn','CastSpandrel','FoldedEave','RainLouvre','RoofPanMaster']){
  const mesh=envelopePiece(name);assert.ok(mesh?.material.isMeshStandardMaterial);const g=mesh.geometry;g.computeBoundingBox()
  const p=g.attributes.position;assert.ok(g.index.count>=30&&g.attributes.color.count===p.count&&g.attributes.uv.count===p.count)
  assert.ok(g.boundingBox.getSize(new T.Vector3()).toArray().every(n=>n>.001),name)
 }
 for(const [n,d] of [['HallChamber',.162],['DormChamber',.131]])assert.ok(Math.abs(envelopePiece(n).geometry.boundingBox.min.z+d)<1e-5)
 const p=panSection();assert.ok(p.length>=12&&p.some(([x,y])=>x>.73&&x<.9&&y>.04))
})
test('physical roof changes LOD without disappearing, changing location or losing shadows',()=>{
 const scene=new T.Scene(),set=roofSet(scene,false);set.add(13,21,101,38,15,3,new T.MeshStandardMaterial());set.add(-88,8,90,38,15,3,new T.MeshStandardMaterial())
 const [deck,other]=scene.children;const far=deck.geometry;assert.equal(far,other.geometry);assert.equal(far.index.count,30)
 set.update(new T.Vector3(12,25,100),2);const near=deck.geometry;assert.ok(near.index.count>3000)
 for(const g of [near,far]){g.computeBoundingBox();const b=g.boundingBox;assert.ok(Math.abs(b.max.x-19)<1e-5&&Math.abs(b.min.z+7.5)<1e-5&&Math.abs(b.max.y-3)<.05)}
 set.update(new T.Vector3(13,27,163),2);assert.ok(deck.geometry.index.count>far.index.count&&deck.geometry.index.count<near.index.count)
 set.update(new T.Vector3(13,27,400),2);assert.equal(deck.geometry,far);assert.ok(deck.visible&&deck.castShadow&&deck.position.equals(new T.Vector3(13,21,101)))
})
test('only exterior backing moves and the existing portal never narrows',()=>{
 assert.deepEqual(insetBacking(0,20,0,20,10,.25),{x:0,w:19.5,d:9.5})
 assert.deepEqual(insetBacking(7.5,5,0,20,10,.25),{x:7.375,w:4.75,d:9.5})
 assert.deepEqual(insetBacking(0,6,0,20,10,.25),{x:0,w:6,d:9.5})
})
test('three original baked textures are 512x512 and compact enough to ship together',()=>{
 let bytes=0;for(const n of ['color','normal','orm']){
  const b=fs.readFileSync(new URL('../assets/envelope-roof-'+n+'.png',import.meta.url));assert.equal(b.readUInt32BE(16),512);assert.equal(b.readUInt32BE(20),512);bytes+=b.byteLength
 }assert.ok(bytes<40000)
})
test('solid west walls preserve every former bay mask and face outward on all four orientations',async()=>{
 const {wallChambers,openingId,chamberSet}=await import('../src/architectural-bays.ts')
 const w=40,d=18,h=16,mask=new Set([[false,-1,2,0],[false,1,0,1],[true,1,1,1],[true,-1,2,3]].map(a=>openingId(...a)))
 const g=wallChambers(w,d,h,4,10,4,true,mask),p=g.attributes.position,N=g.attributes.normal
 assert.equal(g.userData.windowChambers,4)
 for(const [end,side]of [[true,1],[true,-1],[false,1],[false,-1]]){
  const horizontal=end?'getX':'getZ',depth=(end?w:d)*.5
  assert.ok(Array.from({length:p.count},(_,k)=>k).some(k=>Math.abs(p[horizontal](k)*side-(depth-.131))<.0001&&N[horizontal](k)*side>.95))
 }
 const s=new T.Scene(),manager=chamberSet(s),far=new T.BoxGeometry(w,h,d)
 manager.add(g,far,new T.MeshStandardMaterial(),2,8,30,true);manager.update(new T.Vector3(2,4,22),2);assert.equal(s.children[0].geometry,g)
 manager.update(new T.Vector3(2,4,-390),2);assert.equal(s.children[0].geometry,far)
 assert.deepEqual(s.userData.chamberEvidence,{teaching:0,dorms:1,teachingBays:0,dormBays:4})
})
test('Blender goal & tennis cords are open at playable side and have muted geometry/LOD budgets',async()=>{
 const {sportsTextile}=await import('../src/sports-textiles.ts')
 const sc=new T.Scene(),cloth=sportsTextile(sc,false);const mat=new T.MeshStandardMaterial({side:T.DoubleSide})
 assert.equal(cloth.add('Goal',2,1,7,-1,mat),true);assert.equal(cloth.add('Tennis',14,1,20,1,mat),true)
 assert.deepEqual(sc.userData.sportsTextiles,{goals:1,tennis:1})
 const solid=sc.getObjectByName('Goal Physical woven cord'),sheet=sc.getObjectByName('Goal Distance net'),tape=sc.getObjectByName('Tennis Head tape');assert.ok(tape.visible&&!solid.visible&&sheet.visible);assert.ok(solid.geometry.index.count/3<8500&&sheet.geometry.index.count/3<400)
 const pos=solid.geometry.attributes.position;let mouth=true,deep=0
 for(let i=0;i<pos.count;i++){deep=Math.max(deep,pos.getZ(i));if(Math.abs(pos.getX(i))<3.5&&pos.getY(i)>.2&&pos.getY(i)<2.22&&pos.getZ(i)<1.30)mouth=false}
 assert.ok(mouth&&deep>1.61)
 const p=tape.geometry.attributes.position;let center=-Infinity,end=-Infinity;for(let i=0;i<p.count;i++){if(Math.abs(p.getX(i))<.025)center=Math.max(center,p.getY(i));if(p.getX(i)>6.3)end=Math.max(end,p.getY(i))}
 assert.ok(end-center>.08&&end-center<.11);cloth.update(new T.Vector3(2,1.8,7),2);assert.ok(solid.visible&&!sheet.visible);cloth.update(new T.Vector3(2,1.8,45),2);assert.ok(!solid.visible&&sheet.visible&&tape.visible)
})
test('gym keeps its twin pitches and curtain/glass clear opening, with physical gasket and folded projection',async()=>{
 const {gymCurtain,gymFlashing,gymStandingSeam}=await import('../src/gym-envelope.ts')
 const parts=[];const add=(g,m,x,y,z)=>parts.push({g,m,x,y,z})
 assert.ok(gymCurtain(add,8,6,-161,Math.PI,2.64,10,[-2,1,3],true));assert.equal(parts.length,8)
 assert.ok(parts.every(p=>p.m.isMeshStandardMaterial&&p.z< -161.12))
 assert.ok(gymFlashing(add,2,15,20,29,.2,-1));assert.ok(gymStandingSeam(add,2,15,7,29,.2))
 for(const o of parts.slice(-2)){o.g.computeBoundingBox();assert.ok(o.g.boundingBox.getSize(new T.Vector3()).y>5.7)}
 const cap=envelopePiece('GymGlazingCap').geometry;cap.computeBoundingBox();assert.ok(cap.boundingBox.max.z>.065&&cap.boundingBox.min.z<0);assert.ok(cap.index.count/3<125)
})
