import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { writeFileSync } from 'node:fs'

// Exercise the real built offline game, with genuine pointer/key input and WebAudio.
// Only rAF timing is fixed to avoid variability from software-GPU frame rates.
const chrome=process.env.QINGFU_CHROMIUM
const browser=await chromium.launch({...(chrome?{executablePath:chrome}:{channel:'chrome'}),headless:true,args:['--enable-unsafe-swiftshader','--no-sandbox','--no-zygote','--in-process-gpu','--use-angle=swiftshader','--disable-dev-shm-usage']})
const cases=[]
try {
 for(const mobile of [false,true]) {
  const page=await browser.newPage({viewport:mobile?{width:700,height:390}:{width:640,height:360},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(()=>{
   localStorage.setItem('qingfu-v1-settings',JSON.stringify({quality:0,volume:70}))
   let pending,t
   window.requestAnimationFrame=fn=>(pending=fn,1)
   window.audioClock=0
   window.tick=(n=1)=>{t??=performance.now();for(let i=0;i<n;i++){const next=pending;pending=null;window.audioClock+=.1;next?.(t+=100)}}
   const trace=window.audioTrace={buffers:[],oscillators:0,contexts:[]}
   const audioClass=window.AudioContext
   window.AudioContext=class extends audioClass{constructor(...a){super(...a);trace.contexts.push(this)}}
   const start=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){
    const b=this.buffer,off=args[1]??0,len=args[2]??(b?b.duration-off:0)
    let rms=0,peak=0,hash=2166136261,count=0
    if(b){
      const a=b.getChannelData(0)
      const from=Math.max(0,Math.floor(off*b.sampleRate)),to=Math.min(a.length,Math.ceil((off+len)*b.sampleRate))
      for(let i=from;i<to;i+=3){const v=a[i];rms+=v*v;peak=Math.max(peak,Math.abs(v));hash=Math.imul(hash^(Math.round(v*32767)&65535),16777619);count++}
    }
    trace.buffers.push({loop:this.loop,sim:window.audioClock,state:this.context.state,rms:Math.sqrt(rms/Math.max(count,1)),peak,hash,bytes:count*3*4,rate:this.playbackRate.value,offset:off,duration:len,sampleRate:b?.sampleRate})
    return start.apply(this,args)
   }
   const osc=OscillatorNode.prototype.start
   OscillatorNode.prototype.start=function(...args){trace.oscillators++;return osc.apply(this,args)}
  })
  page.setDefaultTimeout(120000)
  await page.goto(pathToFileURL('dist/index.html').href)
  await page.waitForFunction(()=>document.querySelector('#game').dataset.campusPolish,undefined,{polling:100,timeout:180000})
  const tick=n=>page.evaluate(n=>window.tick(n),n)
  await tick(2)
  console.log(mobile?'phone scene ready':'desktop scene ready')
  const press=async s=>mobile?page.locator(s).tap():page.locator(s).click()
  await press('#start')
  await page.waitForFunction(()=>window.audioTrace.contexts.some(c=>c.state==='running'),undefined,{polling:100})
  // Give asynchronous decoding (if used) time to complete before motion.
  await page.waitForTimeout(600)
  console.log(mobile?'phone audio unlocked':'desktop audio unlocked')
  const trace=()=>page.evaluate(()=>({buffers:window.audioTrace.buffers.filter(x=>!x.loop),oscillators:window.audioTrace.oscillators,sim:window.audioClock}))
  const count=async()=>(await trace()).buffers.length
  await tick(3);assert.equal(await count(),0,'no startup/standing footfalls')
  let touch
  if(mobile)touch=await page.context().newCDPSession(page)
  async function forward(down){
   if(!mobile){if(down)await page.keyboard.down('w');else await page.keyboard.up('w');return}
   if(!down){await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});return}
   const r=await page.locator('#stick').boundingBox()
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width*.5,y:r.y+r.height*.18,id:1}]})
  }
  async function phaseWalk(n){
    const start=await count();await forward(true);await tick(n);await forward(false);await tick(5)
    return (await trace()).buffers.slice(start)
  }
  const walk=await phaseWalk(14)
  assert.ok(walk.length>=2&&walk.length<=8,`walk cadence: ${walk.length}`)
  assert.ok(walk.every(e=>e.state==='running'&&e.rms>0.0001&&e.peak>0.003&&e.duration>.04),'decoded nonzero shoe recordings')
  assert.ok(new Set(walk.map(e=>e.hash)).size>=2,'not a single repeated waveform')
  let settled=await count();await tick(3);assert.equal(await count(),settled,'no standing footsteps')
  console.log(mobile?'phone walk verified':'desktop walk verified',walk.length,new Set(walk.map(e=>e.hash)).size)

  // Jump while stationary; no step during takeoff or in-air ticks, one landing on floor.
  settled=await count()
  if(mobile)await page.locator('#jumpBtn').tap();else await page.keyboard.press('Space')
  await tick(3);assert.equal(await count(),settled,'no airborne step')
  await tick(9);const landing=await count()-settled
  assert.equal(landing,1,'one landing sound')
  await tick(3);assert.equal(await count(),settled+1,'no landing retrigger')
  console.log(mobile?'phone jump verified':'desktop jump verified')

  // The home-page sound control is the game's actual setting, not a mocked volume setter.
  if(mobile)await press('#pauseBtn');else await page.keyboard.press('Escape')
  await page.getByRole('button',{name:'返回主菜单',exact:true}).evaluate(e=>e.click())
  await tick(2)
  await press('#sound')
  assert.equal(await page.locator('#sound').getAttribute('title'),'开启声音')
  await press('#start')
  await tick(2)
  const beforeMute=await count()
  await forward(true);await tick(10);await forward(false);await tick(5)
  assert.equal(await count(),beforeMute,'mute schedules no recorded footsteps')
  const everything=await trace()
  assert.equal(everything.oscillators,0,'old synthetic bass oscillator removed')
  assert.deepEqual(errors,[])
  cases.push({mobile,walk,landing,muted:true,oscillators:everything.oscillators})
  console.log(mobile?'phone PASS':'desktop PASS','native decoded buffers, cadence, jump, mute')
  await page.close()
 }
 if(process.env.QINGFU_AUDIO_TRACE)writeFileSync(process.env.QINGFU_AUDIO_TRACE,JSON.stringify(cases,null,2))
}finally{await browser.close()}
