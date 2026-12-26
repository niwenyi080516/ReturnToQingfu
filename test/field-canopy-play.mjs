// Executes the real packaged game entry point, checks the restored near and distant canopy draws and saves its canvas.
import {chromium} from 'playwright-core'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
const [html,out,mode='high']=process.argv.slice(2),bytes=readFileSync(html);mkdirSync(out,{recursive:true})
const server=createServer((q,s)=>{s.writeHead(q.url==='/favicon.ico'?204:200,{'Content-Type':'text/html'});s.end(q.url==='/favicon.ico'?'':bytes)});await new Promise(r=>server.listen(0,'127.0.0.1',r))
const chrome=process.env.QINGFU_CHROMIUM,b=await chromium.launch({...(chrome?{executablePath:chrome}:{channel:'chrome'}),headless:true,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{const p=await b.newPage({viewport:{width:800,height:500},deviceScaleFactor:1,reducedMotion:'reduce'}),errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'||m.text().includes('未加载')){errors.push(m.text());console.error(m.text().slice(0,600))}})
 await p.addInitScript(q=>{localStorage.setItem('qingfu-v1-settings',JSON.stringify({quality:q==='low'?0:2,volume:0,fov:61,light:0,third:false}));localStorage.setItem('qingfu-v1-position-layout',JSON.stringify({x:-86.26,y:1.54,z:-151.8,heading:.57,pitch:.60}))
 let f,t=0,calls=0,triangles=0,solid=0,near=0,far=0;window.requestAnimationFrame=cb=>(f=cb,1);for(const [k,idx,mul]of [['drawArrays',2],['drawElements',1],['drawArraysInstanced',2,3],['drawElementsInstanced',1,4]]){const orig=WebGL2RenderingContext.prototype[k];WebGL2RenderingContext.prototype[k]=function(...args){if(args[0]===this.TRIANGLES){let n=mul?args[mul]:1;calls++;triangles+=args[idx]*n/3;if(k==='drawElementsInstanced'){if(args[idx]===9316*3)solid+=n;if(args[idx]===144)near+=n;if(args[idx]===36)far+=n}}return orig.apply(this,args)}}
 window.swap=(save)=>{calls=triangles=solid=near=far=0;f(t+=120);const canvas=document.querySelector('#game');return {calls,triangles,solid,near,far,...(save?{jpg:canvas.toDataURL('image/jpeg',.94).split(',')[1]}:{})}}
 },mode)
 await p.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded',timeout:120000});await p.waitForFunction(()=>document.querySelector('#game')?.dataset.daylightTransport,undefined,{timeout:120000,polling:120});await p.locator('#start').evaluate(e=>e.click())
 let a=await p.evaluate(()=>window.swap(false));await p.waitForTimeout(550);a=await p.evaluate(()=>window.swap(false));await p.waitForTimeout(280);const {jpg,...metrics}=await p.evaluate(()=>window.swap(true))
 writeFileSync(out+'/native-apron.jpg',Buffer.from(jpg,'base64'));writeFileSync(out+'/native-metrics.json',JSON.stringify({metrics,previous:a,errors},null,2));console.log('APRON native proof',metrics,'errors',errors.length)
 // The restored planting.glb uses 48 triangles per close crown and 12 per
 // distant crown. The replaced 9,316-triangle clumps must not draw over it.
 assert.deepEqual(errors,[])
 assert.ok(metrics.near>0 && metrics.far>0,'missing crown LOD draws near the basketball apron')
 assert.equal(metrics.solid,0,'overlapping native canopy')
}finally{await b.close();server.close()}
