import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {TakeBag,readShoeAtlas,footContact,soundProfile} from '../src/footstep-model.ts'
import {Walker} from '../src/motion.ts'

test('all recorded footfalls are finite, distinct feathered takes fitting the offline PCM atlas',()=>{
 const raw=readFileSync(new URL('../assets/footsteps.wav',import.meta.url))
 const meta=JSON.parse(readFileSync(new URL('../src/footstep-clips.json',import.meta.url)))
 const {samples,rate}=readShoeAtlas(raw)
 assert.equal(rate,meta.sampleRate);assert.ok(raw.length<350*1024)
 let end=0;const unique=new Set()
 assert.ok(meta.groups.hard.length>=4&&meta.groups.grass.length>=4)
 for(const clips of Object.values(meta.groups))for(const {offset,length} of clips){
  assert.equal(offset,end);end+=length;assert.ok(length/rate>.10&&length/rate<.55)
  const seq=samples.subarray(offset,end);let sum=0,pk=0
  for(const v of seq){sum+=v*v;pk=Math.max(pk,Math.abs(v))}
  assert.ok(pk<.96&&Math.sqrt(sum/seq.length)>.009)
  assert.ok(Math.abs(seq[0])<.002&&Math.abs(seq.at(-1))<.002)
  const h=createHash('sha256').update(Buffer.from(seq.buffer,seq.byteOffset,seq.byteLength)).digest('hex')
  assert.ok(!unique.has(h),'distinct authored take per event');unique.add(h)
 }
 assert.equal(end,samples.length)
 assert.throws(()=>readShoeAtlas(raw.subarray(0,raw.byteLength-16)),/Truncated/)
})

test('a set rotates every take before reuse, including at the seam',()=>{
 const bag=new TakeBag();let seed=57
 const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
 let prev=-1
 for(let round=0;round<12;round++){
  const cycle=[]
  for(let i=0;i<6;i++){const n=bag.next(6,rand);assert.notEqual(n,prev);prev=n;cycle.push(n)}
  assert.deepEqual(cycle.sort(),[0,1,2,3,4,5])
 }
 const one=new TakeBag();assert.equal(one.next(1),0);assert.equal(one.next(1),0)
})

test('surface and exertion change tone and loudness without fake repeated impulses',()=>{
 const m={speed:2.75,crouching:false,impact:.9}
 const p=(surf,motion=m,action='step')=>soundProfile(surf,action,motion,true)
 assert.equal(p('草地').group,'grass');assert.equal(p('草地',m,'land').group,'grassLand')
 assert.equal(p('石板路',m,'land').group,'land')
 const h=p('石板路'), road=p('柏油路'), rubber=p('跑道')
 assert.ok(Math.abs(h.gain-.275)<1e-9,'walking reference: -6 dB at the event, independent of the slider')
 assert.ok(Math.abs(p('石板路',{...m,impact:1},'land').gain-.415)<1e-9,'landing has the same mix trim')
 assert.ok(h.cutoff>road.cutoff&&road.cutoff>rubber.cutoff)
 assert.ok(h.gain>road.gain&&road.gain>rubber.gain)
 assert.ok(p('石板路',{...m,crouching:true,speed:1.45}).gain<h.gain*.6)
 assert.ok(p('石板路',{...m,speed:6}).gain>h.gain)
 assert.ok(p('石板路',m,'land').gain>h.gain)
})

test('actual physics emits grounded half-strides only; idle, airborne, seat and flight are silent',()=>{
 const w=new Walker([],[]);const kinds=[]
 for(let i=0;i<520;i++){
  if(i===215)w.jump()
  const prev=Math.floor(w.stride/Math.PI)
  w.step(1/120,{forward:i>=85&&i<190?1:0,right:0,low:false,up:false,run:false})
  const c=footContact(w,prev)
  if(c)kinds.push([i,c])
  if(!w.grounded||i<85||i>360)assert.equal(c,undefined)
 }
 assert.ok(kinds.filter(k=>k[1]==='step').length>=2)
 assert.equal(kinds.filter(k=>k[1]==='land').length,1)
 for(const blocked of [{fly:{}},{seat:{}},{grounded:false}]){
  assert.equal(footContact({grounded:true,speed:2,stride:Math.PI,landed:true,...blocked},0),undefined)
 }
})
