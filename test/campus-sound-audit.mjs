// Same fixed gesture, surfaces and poses, both actual production play() methods.
// Only the destination and its clock are injected; no filtering, panning or gain
// is reimplemented, normalized or boosted for the audition.
import {execFileSync as run} from 'node:child_process'
import {writeFileSync as write,readFileSync as read,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
const rev='436e16313d4433a91cdd417473a96a640aec3127'
const base=(p)=>run('git',['show',rev+':'+p],{maxBuffer:4e6})
const browser=await chromium.launch({executablePath:process.env.QINGFU_CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']})
try{
const p=await browser.newPage(),dir=resolve(process.env.QINGFU_AUDIO_DIR||'/tmp/qingfu-audio');mkdirSync(dir,{recursive:true})
await p.setContent('<button id="ok">audio</button>')
for(const before of [true,false]){
 const paths={'audio.ts':'src/audio.ts','footstep-model.ts':'src/footstep-model.ts','footstep-clips.json':'src/footstep-clips.json','footsteps.wav':'assets/footsteps.wav'}
 const code="export {Footsteps} from './src/audio.ts'; export {readShoeAtlas} from './src/footstep-model.ts'; export {default as shoes} from './assets/footsteps.wav';"+(before?'':"export {fieldPcm} from './src/ima-wave.ts'; export {surface} from './src/layout.ts'; export {footContact} from './src/footstep-model.ts';")
 const rules=before?[{name:'old',setup(b){b.onResolve({filter:/.*/},a=>({path:paths[a.path.split('/').at(-1)],namespace:'old'}));b.onLoad({filter:/.*/,namespace:'old'},a=>({contents:base(a.path),loader:a.path.endsWith('wav')?'binary':a.path.endsWith('json')?'json':'ts'}))}}]:[]
 const bundle=await build({stdin:{contents:code,resolveDir:process.cwd()},format:'iife',globalName:before?'old':'fresh',loader:{'.wav':'binary'},bundle:true,write:false,plugins:rules})
 await p.addScriptTag({content:bundle.outputFiles[0].text})
}
const field=await p.evaluate(async()=>{
 const raw=AudioBufferSourceNode.prototype.start,starts=[]
 AudioBufferSourceNode.prototype.start=function(...a){starts.push({loop:this.loop,rate:this.buffer?.sampleRate,dur:this.buffer?.duration});return raw.apply(this,a)}
 const e=new fresh.Footsteps([{x:3,y:0,z:0},{x:6,y:0,z:1}]);let err
 document.querySelector('#ok').onclick=()=>{try{e.unlock();e.scene('explore')}catch(x){err=String(x)}}
 window.engine=e;window.starts=starts;return {beforeGesture:starts.length}
})
await p.locator('#ok').click()
await p.waitForFunction(()=>starts.filter(e=>e.loop).length===2,undefined,{timeout:6000})
const live=await p.evaluate(async()=>{
 const m={speed:2.75,crouching:false,impact:0},a={x:0,y:0,z:0,facing:0,stride:Math.PI}
 const listen=(x,z)=>engine.listen({x,y:1.7,z},{x:0,y:0,z:0,w:1},{x,y:0,z})
 const c=starts.length;listen(0,0);engine.play('step',m,a);const own=starts.length-c
 engine.play('step',m,{...a,x:80},false);const outOfRange=starts.length-c-own
 engine.play('step',m,{...a,x:2},false);const companion=starts.length-c-own-outOfRange
 engine.volume=0;const n=starts.length;engine.play('step',m,a);const muted=starts.length-n
 engine.sleep();await new Promise(r=>setTimeout(r,70));return {loops:starts.filter(x=>x.loop),own,outOfRange,companion,muted,state:engine.ctx.state}
})
assert.deepEqual([field.beforeGesture,live.own,live.outOfRange,live.companion,live.muted,live.state],[0,1,0,1,0,'suspended'])
assert.equal(live.loops.length,2)
const runA=await p.evaluate(async()=>{
 const rate=24000,seconds=12,count=Math.round(rate*seconds),sets=[],coords=[[2.6,-33],[-86.5,-75],[-189,-161.5],[-140,205]]
 let plan=[],t=.30
 for(let i=0;i<4;i++){for(let j=0;j<3;j++){plan.push({i,t,speed:2.7,land:false});t+=.52}}
 for(const i of [0,3,0,3,0,3]){plan.push({i,t,speed:5.5,land:false});t+=.35}
 t+=.35;for(const i of [0,3,1]){plan.push({i,t,speed:0,land:true});t+=.74}
 for(const [label,mod] of [['v1.20.1',old],['rebuilt',fresh]]){
  const c=new OfflineAudioContext(2,count,rate),m=c.createGain(),e=new mod.Footsteps(),pcm=mod.readShoeAtlas(mod.shoes),b=c.createBuffer(1,pcm.samples.length,pcm.rate)
  b.copyToChannel(pcm.samples,0);m.gain.value=.55;m.connect(c.destination)
  let clock=0
  Object.defineProperty(c,'state',{get:()=> 'running'});Object.defineProperty(c,'currentTime',{get:()=>clock})
  e.ctx=c;e.master=m;e.atlas=b;e.mode='explore'
  let seed=34987564;const nativeRandom=Math.random
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const surfaces=[]
  try{for(const [j,v] of plan.entries()){const [x,z]=coords[v.i],act={x,z,y:0,facing:0,stride:Math.PI*(j+1)+.03},surf=fresh.surface(x,z,0),mode={speed:v.speed,impact:v.land?.7:0,crouching:false};surfaces.push(surf)
    clock=v.t;e.ear={x,y:1.63,z,rx:1,rz:0}
    if(label==='rebuilt'){e.play(v.land?'land':'step',mode,act);e.active.clear()}else e.play(surf,v.land?'land':'step',mode)
  }}finally{Math.random=nativeRandom}
  const result=await c.startRendering(),l=result.getChannelData(0),r=result.getChannelData(1);let sum=0,max=0,ons=[]
  for(let i=0;i<count;i++){sum+=l[i]**2+r[i]**2;max=Math.max(max,Math.abs(l[i]),Math.abs(r[i]))}
  for(const v of plan){const at=Math.round(v.t*rate),end=Math.min(l.length,at+Math.round(rate*.30));let top=0
   for(let i=at;i<end;i++)top=Math.max(top,Math.abs(l[i]),Math.abs(r[i]));let onset=at
   for(;onset<end;onset++)if(Math.max(Math.abs(l[onset]),Math.abs(r[onset]))>=top*.10)break
   ons.push((onset-at)*1000/rate)}
  let bin='',block=new Uint8Array(count*4);const view=new DataView(block.buffer)
  for(let i=0;i<count;i++){view.setInt16(i*4,Math.round(32767*l[i]),true);view.setInt16(i*4+2,Math.round(32767*r[i]),true)}
  for(let i=0;i<block.length;i+=16384)bin+=String.fromCharCode(...block.subarray(i,Math.min(block.length,i+16384)))
  sets.push({label,n:plan.length,rate,channels:2,seconds,surfaces:[...new Set(surfaces)],peakDb:20*Math.log10(max),rmsDb:10*Math.log10(sum/(2*count)),median10pctMs:ons.sort((a,b)=>a-b)[ons.length>>1],pcm:btoa(bin)})
 }
 return sets
})
assert.deepEqual(runA[1].surfaces,['石板路','跑道','柏油路','草地'])
for(const t of runA){assert.equal(t.n,21);assert(t.peakDb< -12 && t.rmsDb< -35)}
assert(runA[1].rmsDb<=runA[0].rmsDb+.3);assert(runA[1].median10pctMs<runA[0].median10pctMs)
const audio=Buffer.concat([Buffer.from(runA[0].pcm,'base64'),Buffer.alloc(24000*4),Buffer.from(runA[1].pcm,'base64')]);const h=Buffer.alloc(44)
h.write('RIFF',0);h.writeUInt32LE(36+audio.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22);h.writeUInt32LE(24000,24);h.writeUInt32LE(96000,28);h.writeUInt16LE(4,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(audio.length,40)
write(join(dir,'重返庆附-真实脚步同音量对比.wav'),Buffer.concat([h,audio]))
const ref=await p.evaluate(()=>navigator.userAgent)
const decoder=[]
for(const file of ['campus-air.wav','campus-leaves.wav']){
 const src='assets/'+file,raw=run('ffmpeg',['-v','error','-i',src,'-f','s16le','-'],{maxBuffer:4e6})
 const m=await p.evaluate(([s,r])=>{const b=(x)=>Uint8Array.from(atob(x),c=>c.charCodeAt(0)),data=fresh.fieldPcm(b(s)),v=b(r),d=new DataView(v.buffer);let max=0,bad=0
 for(let i=0;i<data.samples.length;i++){const n=Math.abs(Math.round(data.samples[i]*32768)-d.getInt16(i*2,true));max=Math.max(max,n);if(n)bad++}
 return {frames:data.samples.length,rate:data.rate,maxAbsolutePcm16Difference:max,nonIdenticalSamples:bad}},[read(src).toString('base64'),raw.toString('base64')])
 assert.equal(m.maxAbsolutePcm16Difference,0);decoder.push({file,...m})
}
const summary={userAgent:ref,conditions:'Two actual production Footsteps.play() paths, .55 master, identical fixed-time, unnormalized, 4 surfaces/21 contacts, no ambience in A/B, headless desktop audio subsystem + independent live gesture/loop/near/far/mute/suspend test; not microphone or hardware-speaker test.',gameplay:live,decoder,renders:runA.map(({pcm,...other})=>other)}
write(join(dir,'audio-audit.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2))
}finally{await browser.close()}
