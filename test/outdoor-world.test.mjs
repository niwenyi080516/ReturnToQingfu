import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import * as T from 'three'
import {actorSolarSystem,makeShadowRig} from '../src/actor-sun.ts'
import {TravelBalance} from '../src/gait.ts'
import {outerPlateau,plateauSample} from '../src/outer-plateau.ts'
import {treeWells} from '../src/orchard.ts'
import {roomPlateShader,slabHeight,slabPeriod} from '../src/outdoor-light.ts'
const read=path=>readFileSync(new URL('../'+path,import.meta.url))
function png(path){
 const b=read('assets/'+path),w=b.readUInt32BE(16),h=b.readUInt32BE(20),channels=b[25]===6?4:3
 const parts=[];for(let i=8;i<b.length;){const n=b.readUInt32BE(i),key=b.toString('ascii',i+4,i+8);if(key==='IDAT')parts.push(b.subarray(i+8,i+8+n));i+=12+n}
 const raw=inflateSync(Buffer.concat(parts)),stride=w*channels+1;assert.equal(raw.length,stride*h)
 assert.ok(Array.from({length:h},(_,j)=>raw[j*stride]).every(x=>x===0))
 return {w,h,c:channels,at:(x,y,k)=>raw[y*stride+1+x*channels+k]}
}
test('cloud volume uses three nonuniform linear-data channels; horizon projection discards grazing rays',()=>{
 const a=png('weather-slab.png');assert.equal(a.w,a.h);assert.equal(a.c,3)
 for(let k=0;k<3;k++){let min=255,max=0;for(let i=0;i<a.h;i+=3)for(let j=0;j<a.w;j+=3){const t=a.at(j,i,k);min=Math.min(min,t);max=Math.max(max,t)}assert.ok(max-min>85)}
 assert.ok(slabHeight>200&&slabPeriod>slabHeight)
 assert.match(read('src/light.ts').toString(),/smoothstep\(\.038,\.205,d\.y\)/)
})
test('all four rooms have opaque back walls and partial foreground cutouts at separated depths',()=>{
 const a=png('room-plates.png');assert.equal(a.c,4);assert.ok(a.w%4===0 && a.h%2===0)
 const signatures=new Set();for(let k=0;k<4;k++){
   let front=0,back=0,total=0,color=0
   for(let j=0;j<a.h/2;j+=3)for(let i=k*a.w/4;i<(k+1)*a.w/4;i+=3){back+=a.at(i,j,3)>32;front+=a.at(i,j+a.h/2,3)>32;color+=a.at(i,j,0)+3*a.at(i,j+a.h/2,1);total++}
   assert.ok(back/total>.6);assert.ok(front/total>.04 && front/total<.88);signatures.add(color)
 }assert.equal(signatures.size,4);assert.match(roomPlateShader(),/4\.23\/depth/);assert.match(roomPlateShader(),/1\.5\/depth/)
})
test('Blender leaf spray contains divided light and perforated edges rather than a filled circular billboard',()=>{
 const a=png('leaf-spray.png');assert.equal(a.c,4)
 let cut=0,solid=0,light=0,dark=0
 for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){let alpha=a.at(x,y,3);if(alpha<8)cut++;if(alpha>240){solid++;let v=a.at(x,y,1);if(v>205)light++;if(v<157)dark++}}
 assert.ok(cut>a.w*a.h*.39&&solid>a.w*a.h*.25);assert.ok(light>300&&dark>300)
})
test('animated projections respond to a specific moving bone, daytime camera and motion budget',()=>{
 const f=()=>new T.Bone(),root=new T.Group(),hips=f(),chest=f(),head=f()
 root.add(hips);hips.add(chest);chest.add(head);head.position.y=1.48
 const limbs=[0,1].map(i=>{const arm=f(),forearm=f(),thigh=f(),calf=f(),shoe=f();chest.add(arm);arm.position.set((i?1:-1)*.22,1.2,0);arm.add(forearm);forearm.position.y=-.3;hips.add(thigh);thigh.add(calf);calf.add(shoe);return {arm,forearm,thigh,calf,shoe}})
 const sys=actorSolarSystem();sys.add(makeShadowRig(root,hips,chest,head,limbs));const eye=new T.Vector3(0,1,0),sun=new T.Vector3(.5,.64,.5)
 assert.equal(sys.update(sun,eye,1),1);const tex=sys.uniforms.personBones.value
 assert.equal(tex.image.width,24);assert.equal(tex.image.height,3);const b=Array.from(tex.image.data)
 limbs[0].arm.rotation.z=1;sys.update(sun,eye,1);assert.notDeepEqual(Array.from(tex.image.data),b)
 assert.equal(sys.update(sun,eye,0),0);assert.equal(sys.uniforms.personOrigin.value[0].w,0)
 eye.x=77;assert.equal(sys.update(sun,eye,2),0);root.visible=false;eye.x=0;assert.equal(sys.update(sun,eye,2),0)
 root.userData.shadowOnly=true;assert.equal(sys.update(sun,eye,2),1)
})
test('tree well LOD preserves every authored transform including graded height and sparse paved wells',()=>{
 const sites=[{x:0,y:0,z:-11.03},{x:-28,y:0,z:42},{x:185,y:0,z:100},{x:-106,y:0,z:-175}]
 const mirrored=new T.Scene();treeWells(mirrored,sites,true)
 const data=scene=>scene.children.flatMap(m=>Array.from({length:m.count},(_,i)=>{const matrix=new T.Matrix4();m.getMatrixAt(i,matrix);return JSON.stringify(matrix.elements)})).sort()
 const expected=data(mirrored);assert.equal(expected.length,sites.length)
 const scene=new T.Scene(),update=treeWells(scene,sites)
 for(const v of [new T.Vector3(0,0,-11),new T.Vector3(180,0,102),new T.Vector3(250,200,250)]){
  update(v,2);assert.deepEqual(data(scene),expected)
 }
 for(const far of scene.children.filter(m=>m.name.includes('远景'))){
   const near=scene.children.find(m=>m.name===far.name.split(' · ')[0]);assert.ok(far.geometry.index.count<near.geometry.index.count*.35)
 }
})
test('horizon additions are outside play bounds, have skyward normals and a continuous azimuth seam',()=>{
 const m=outerPlateau(),p=m.geometry.getAttribute('position'),n=m.geometry.getAttribute('normal')
 for(let i=0;i<p.count;i++){assert.ok(Math.hypot(p.getX(i),p.getZ(i))>830);assert.ok(Number.isFinite(n.getY(i))&&n.getY(i)>.1)}
 for(const f of [0,.15,.38,.7,1])assert.ok(Math.abs(plateauSample(0,f)-plateauSample(2*Math.PI,f))<1e-7)
})

test('start, braking and disabled/teleported states give bounded secondary motion without steady-speed drift',()=>{
 const b=new TravelBalance()
 for(let j=1;j<=15;j++)b.update(j*.25,1/60,true)
 assert.ok(b.front>0&&b.front<.08)
 for(let j=15;j>=0;j--)b.update(j*.25,1/60,true)
 assert.ok(b.front<0&&b.front>-.08)
 for(let j=0;j<120;j++)b.update(0,1/60,true)
 assert.ok(Math.abs(b.front)<1e-7)
 assert.equal(b.update(6,1,true),0);assert.equal(b.update(0,1/60,true,false),0)
})
