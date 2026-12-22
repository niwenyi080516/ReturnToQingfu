// Matched game-entry photographs and actual WebGL submissions. Use the same viewport, quality, and camera for baseline and candidate.
// QINGFU_CHROMIUM=/path/to/chrome node test/global-visual.mjs dist/index.html ../captures
import { chromium } from 'playwright-core'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
const html=readFileSync(resolve(process.argv[2]??'dist/index.html')),output=resolve(process.argv[3]??'../captures')
mkdirSync(output,{recursive:true})
const server=createServer((req,res)=>{if(req.url==='/favicon.ico'){res.writeHead(204);res.end();return}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html)})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const chrome=process.env.QINGFU_CHROMIUM
const browser=await chromium.launch({...(chrome?{executablePath:chrome}:{channel:'chrome'}),headless:true,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
 const page=await browser.newPage({viewport:{width:1000,height:600},reducedMotion:'reduce',deviceScaleFactor:1})
 const errors=[],report={}
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
 await page.addInitScript(()=>{
   localStorage.setItem('qingfu-v1-settings',JSON.stringify({quality:1,volume:0}))
   let fn,at=0,count=0,tris=0
   window.requestAnimationFrame=f=>{fn=f;return 1}
   const gl=WebGL2RenderingContext.prototype
   for(const [key,bytes,mult] of [['drawArrays',2,null],['drawElements',1,null],['drawArraysInstanced',2,3],['drawElementsInstanced',1,4]]){
    const previous=gl[key];gl[key]=function(...args){if(args[0]===4){count++;tris+=args[bytes]*(mult===null?1:args[mult])/3}return previous.apply(this,args)}
   }
   window.step=()=>{count=tris=0;fn(at+=170);return {calls:count,triangles:tris}}
 })
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{timeout:180000,waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>document.querySelector('#game')?.dataset.daylightTransport,undefined,{polling:180,timeout:180000})
 await page.evaluate(()=>window.step())
 const tick=()=>page.evaluate(()=>window.step())
 const click=sel=>page.locator(sel).evaluate(e=>e.click())
 async function grab(name){
  await tick()
  report[name]=await tick()
  await page.screenshot({path:output+'/'+name+'.jpg',quality:91,style:'#hud,#tools,#home,#tourBar,#talk,#toast,#modal{visibility:hidden!important}',timeout:180000})
  console.log(name,report[name])
 }
 await grab('plaza')
 await click('#tour')
 for(let i=0;i<=5;i++){
   if(i)await click('#next')
   if(i===0)await grab('aerial')
   if(i===2)await grab('gate')
   if(i===4)await grab('trees')
 }
 await click('#endTour');await click('#start');await grab('walk')
 await click('#mapBtn')
 const names=await page.locator('.sites button').evaluateAll(n=>n.map(b=>b.getAttribute('aria-label')))
 for(const [key,pattern] of [['south',/南区.*(庭院|广场|连廊|操场)/],['sport',/北区.*(操场|跑道|田径)/]]){
   const name=names.find(x=>pattern.test(x));assert.ok(name,'missing '+pattern+': '+names)
   await click('.sites button[aria-label="'+name+'"]');await grab(key);await click('#mapBtn')
 }
 await click('.sites button[aria-label="王志楠"]');await tick()
 await page.keyboard.press('e');await tick();assert.match(await page.locator('#line').textContent(),/王志楠/)
 await grab('conversation')
 assert.deepEqual(errors,[])
 writeFileSync(output+'/report.json',JSON.stringify(report,null,2))
}finally{await browser.close();server.close()}
