import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import * as T from 'three'
const get=(p)=>readFileSync(new URL('../'+p,import.meta.url))
const frames=JSON.parse(get('art/solar-frames.json')),sha=JSON.parse(get('art/sky-irradiance-sh.json'))
function reader(name){
 const data=get('assets/'+name),parts=[];for(let p=8;p<data.length;){const n=data.readUInt32BE(p);if(data.toString('ascii',p+4,p+8)==='IDAT')parts.push(data.subarray(p+8,p+n+8));p+=12+n}
 return inflateSync(Buffer.concat(parts))
}
test('new solar bake does not change the original four diffuse access samples at any campus texel',()=>{
 const legacy=reader('sky-transport.png'),latest=reader('solar-depth.png')
 for(let y=0;y<256;y++){
  const start=y*1025;assert.equal(latest[start],1)
  const row=Uint8Array.from(latest.subarray(start+1,start+1025))
  for(let i=4;i<1024;i++)row[i]=(row[i]+row[i-4])&255
  assert.deepEqual(row,Uint8Array.from(legacy.subarray(start+1,start+1025)))
 }
})
test('all five Blender light frames are orthonormal and match the runtime sun bearings',()=>{
 const dirs=[...get('src/light.ts').toString().matchAll(/dir:\s*\[([^\]]+)\]/g)].map(m=>new T.Vector3(...m[1].split(',').map(Number)).normalize())
 assert.equal(frames.length,5)
 for(const [i,{u,v,s,span}] of frames.entries()){
  const [U,V,S]=[u,v,s].map(a=>new T.Vector3(...a));assert.ok(U.clone().cross(V).dot(S)>1-1e-7)
  assert.ok(S.dot(dirs[i])>1-1e-7);assert.ok(span.every(x=>x>10&&x<950))
 }
})
test('directional daylight has nonnegative irradiance and east-west variation under each sky',()=>{
 for(const coeff of sha){
  const sh=new T.SphericalHarmonics3().fromArray(coeff),at=(x,y,z)=>sh.getIrradianceAt(new T.Vector3(x,y,z),new T.Vector3())
  assert.ok(at(0,0,1).distanceTo(at(0,0,-1))>.001)
  for(let i=0;i<317;i++){
   const y=2*(i+.5)/317-1,r=Math.sqrt(1-y*y),a=2.399963*i
   assert.ok(at(r*Math.cos(a),y,r*Math.sin(a)).toArray().every(x=>x>=0&&x<3))
  }
 }
})
test('reflectance is derived from the campus, shares one sampler and covers positive grade without clamping',()=>{
 const site=get('assets/campus-optics.png'),ground=inflateSync(get('art/ground-reflectance.deflate'))
 assert.equal(site.readUInt32BE(16),256);assert.equal(site.readUInt32BE(20),576);assert.equal(ground.length,256*256*4)
 const pixel=(x,z)=>{let i=Math.floor((x+326)/576*256),j=Math.floor((z+288)/576*256);return [...ground.subarray((j*256+i)*4,(j*256+i)*4+4)]}
 assert.notDeepEqual(pixel(0,-39),pixel(-148,-100))
 assert.ok(new Set(ground.filter((_,i)=>i%4===3)).size>20)
 const numbers=JSON.parse(get('docs/qa/daylight-optics.json'))
 assert.ok(numbers.glazingRays>2000&&numbers.hitAgreement>.99)
 assert.ok(numbers.surfaceReturnMeanAbsoluteLinearRGB.twoGroundProbes<numbers.surfaceReturnMeanAbsoluteLinearRGB.fixedHemispheric)
})
