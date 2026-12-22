// Actual first-person positions restored through the game's existing save contract.
// No custom inspection camera or material overrides.
import {chromium} from 'playwright-core'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
const [file,out]=process.argv.slice(2);mkdirSync(out,{recursive:true})
const html=readFileSync(file),server=createServer((q,s)=>{s.writeHead(200,{'Content-Type':'text/html'});s.end(html)})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const chrome=process.env.QINGFU_CHROMIUM,browser=await chromium.launch({...(chrome?{executablePath:chrome}:{channel:'chrome'}),headless:true,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
 for(const [name,x,y,z,heading,pitch,light] of [
     ['classroom',-34.1,0,-71.30,-.33,.18,1],
     ['rain',-3,0,-37,-.09,-.115,3],
     ['twilight',-27.1,0,-68.1,.42,.136,2],
 ]){
   const p=await browser.newPage({viewport:{width:960,height:576},reducedMotion:'reduce'}),errors=[]
   p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   await p.addInitScript(({x,y,z,heading,pitch,light})=>{
      localStorage.setItem('qingfu-v1-settings',JSON.stringify({quality:2,volume:0,light,third:false,fov:61}))
      localStorage.setItem('qingfu-v1-position-layout',JSON.stringify({x,y,z,heading,pitch}))
      let fn,t=0;window.requestAnimationFrame=f=>{fn=f;return 1};window.step=()=>fn(t+=140)
   },{x,y,z,heading,pitch,light})
   await p.goto('http://127.0.0.1:'+server.address().port+'/',{timeout:180000,waitUntil:'domcontentloaded'})
   await p.waitForFunction(()=>document.querySelector('#game')?.dataset.daylightTransport,undefined,{polling:150,timeout:180000})
   await p.evaluate(()=>window.step())
   assert.match(await p.locator('#start').textContent(),/继续探索/)
   await p.locator('#start').evaluate(e=>e.click());await p.evaluate(()=>{window.step();window.step()})
   await p.screenshot({path:out+'/'+name+'.jpg',quality:94,timeout:180000,style:'#hud,#tools,#home,#tourBar,#talk,#toast,#modal{visibility:hidden!important}'})
   // Check the actual accepted save, not just the requested pose. Character may settle against a nearby step.
   await p.keyboard.press('Escape');await p.getByRole('button',{name:'保存位置',exact:true}).evaluate(e=>e.click())
   const loc=await p.evaluate(()=>JSON.parse(localStorage.getItem('qingfu-v1-position-layout')))
   assert.ok(Math.hypot(loc.x-x,loc.z-z)<.5,'camera rejected '+name+': '+JSON.stringify(loc))
   assert.deepEqual(errors,[]);console.log(name,JSON.stringify(loc));await p.close()
 }
}finally{await browser.close();server.close()}
