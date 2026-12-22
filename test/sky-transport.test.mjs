import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
const get=p=>readFileSync(new URL('../'+p,import.meta.url))
const snapshot=JSON.parse(get('art/skylight-proxies.json'))
const buffer=get('assets/sky-transport.png'),width=buffer.readUInt32BE(16),height=buffer.readUInt32BE(20)
const chunks=[]
for(let p=8;p+12<=buffer.length;){
 const n=buffer.readUInt32BE(p)
 if(buffer.toString('ascii',p+4,p+8)==='IDAT')chunks.push(buffer.subarray(p+8,p+8+n))
 p+=12+n
}
const pixels=inflateSync(Buffer.concat(chunks))
const sample=(x,z,band,level)=>{
 const i=Math.floor((x+326)*256/576),j=Math.floor((z+288)*256/576)+band*256
 return pixels[(4*width+1)*j+1+4*i+level]
}
test('Blender campus atlas contains 6 usable radiance-access fields with 4 height slices',()=>{
 assert.deepEqual([width,height,buffer[24],buffer[25]],[256,1536,8,6])
 assert.equal(pixels.length,(4*width+1)*height)
 for(let j=0;j<height;j++)assert.equal(pixels[(4*width+1)*j],0)
 assert.ok(snapshot.solids.length>80 && snapshot.grove.length>1300)
 for(let band=0;band<6;band++){
   assert.ok(sample(-304,260,band,0)>220,'open north-west sky/solar access')
   assert.ok(sample(-37.75,-82,band,0)<50,'north school building mass occludes')
   assert.ok(sample(-37.75,-82,band,3)>230,'rooftop sky is not darkened by the solid below')
 }
 assert.ok(sample(-110,128,0,0)>220,'southern open sports court has sky access')
 assert.ok(new Set([1,2,3,4,5].map(b=>sample(6.8,-32.2,b,0))).size>=3,'preset solar directions differ')
})
test('Bake and renderer use the same solar bearings; only remote cast shadows use the fallback',()=>{
 const src=get('src/light.ts').toString(), bake=get('art/sky_transport.py').toString(), shader=get('src/sky-transport.ts').toString()
 const angles=[...src.matchAll(/dir:\s*\[([^\]]+)\]/g)].map(m=>m[1].replaceAll(' ',''))
 assert.equal(angles.length,5)
 for(const angle of angles)assert.ok(bake.includes('('+angle+')'))
 assert.match(shader,/vDirectionalShadowCoord\[0\]/);assert.match(shader,/reflectedLight\.indirectDiffuse\*=/)
 assert.match(shader,/\.flipY=false/);assert.match(shader,/old\.call\(m,shader,r\)/)
})

