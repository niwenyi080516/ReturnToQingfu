// Matched input workload. Software timings are NOT a hardware FPS prediction.
import {chromium} from 'playwright-core'
import {readFileSync,writeFileSync} from 'node:fs'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
const [base,candidate,destination]=process.argv.slice(2)
if(!candidate||!destination)throw Error('node test/global-frame.mjs before/index.html after/index.html comparison.json')
const pages=[readFileSync(base),readFileSync(candidate)]
const server=createServer((q,s)=>{s.writeHead(200,{'Content-Type':'text/html'});s.end(pages[q.url.startsWith('/candidate')?1:0])})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const chrome=process.env.QINGFU_CHROMIUM,browser=await chromium.launch({...(chrome?{executablePath:chrome}:{channel:'chrome'}),headless:true,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const results={},passes=Number(process.env.QINGFU_FRAME_PASSES??2)
const median=a=>[...a].sort((x,y)=>x-y).filter((_,i)=>i===Math.floor((a.length-1)/2)||i===Math.ceil((a.length-1)/2)).reduce((p,v,_,ar)=>p+v/ar.length,0)
try{
 for(let round=0;round<passes;round++)for(const build of (round%2?['candidate','base']:['base','candidate'])){
   const page=await browser.newPage({viewport:{width:660,height:396},deviceScaleFactor:1,reducedMotion:'no-preference'}),errors=[]
   page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   await page.addInitScript(()=>{
      localStorage.setItem('qingfu-v1-settings',JSON.stringify({quality:1,volume:0}))
      let fn,now=0,gl
      const glInit=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(...args){let c=glInit.apply(this,args);if(args[0]==='webgl2'&&this.id==='game')gl=c;return c}
      window.requestAnimationFrame=f=>{fn=f;return 1}
      const bytes=new Uint8Array(4)
      window.runFrame=()=>{gl.finish();const start=performance.now();fn(now+=100);const submit=performance.now()-start;
        // Read a pixel to force a completed render and avoid proxy/IPC queue times.
        gl.readPixels(30,30,1,1,gl.RGBA,gl.UNSIGNED_BYTE,bytes);gl.finish()
        return [submit,performance.now()-start]}
   })
   console.log('loading',build,round);await page.goto('http://127.0.0.1:'+server.address().port+'/'+build,{timeout:180000,waitUntil:'domcontentloaded'})
   await page.waitForFunction(()=>document.querySelector('#game')?.dataset.daylightTransport,undefined,{polling:200,timeout:180000})
   console.log('ready',build,round);await page.evaluate(()=>window.runFrame());const box=await page.locator('#start').boundingBox();await page.mouse.click(box.x+box.width/2,box.y+box.height/2);console.log('entered',build,round);await page.waitForFunction(()=>document.pointerLockElement===document.querySelector('#game'),undefined,{polling:100,timeout:12000});await page.waitForTimeout(250)
   await page.keyboard.down('w');await page.keyboard.down('Shift')
   const samples=[]
   for(let i=0;i<12;i++){
     if(i>=5)await page.locator('#game').evaluate((e,i)=>document.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:i%3?8:3,movementY:0})),i)
     if(i===8)await page.keyboard.press('Space')
     const v=await page.evaluate(()=>window.runFrame())
     if(i>=3)samples.push(v);if(i%3===0)console.log('sample',build,i,v)
   }
   assert.deepEqual(errors,[]); (results[build]??=[]).push({submitMedianMs:median(samples.map(x=>x[0])),completedMedianMs:median(samples.map(x=>x[1])),samples})
   console.log(build,round,JSON.stringify(results[build].at(-1)));writeFileSync(destination,JSON.stringify(results,null,2));await page.close()
 }
}finally{await browser.close();server.close()}
