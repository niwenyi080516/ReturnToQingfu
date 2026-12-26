// Smoke the exact GH Pages subpath, MIME, user gestures and immutable resources,
// without using editor-only camera/teleport hooks. No assertion of hardware FPS.
import {chromium} from 'playwright-core'
import {createServer} from 'node:http'
import {readFileSync,writeFileSync,existsSync,statSync} from 'node:fs'
import {resolve,extname} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {landmarks,yardGrade} from '../src/layout.ts'
const dir=resolve(process.argv[2]),report=resolve(process.argv[3]),prefix='/ReturnToQingfu/',manifest=JSON.parse(readFileSync(dir+'/manifest.json')),files=Object.fromEntries(manifest.assets.map(a=>[a.file,a])),hits=[],errors=[]
for(const [key,a]of Object.entries(files)){const bytes=readFileSync(dir+'/'+key);assert.equal(a.sha256,createHash('sha256').update(bytes).digest('hex'));assert(bytes.length<25*1024*1024)}
const http=createServer((req,r)=>{const url=new URL(req.url,'http://127.0.0.1');if(!url.pathname.startsWith(prefix)){r.writeHead(404);return r.end()}const name=url.pathname.slice(prefix.length)||'index.html';if(!files[name]&&name!=='index.html'){r.writeHead(404);return r.end()}const bytes=readFileSync(dir+'/'+name);hits.push([name,bytes.length]);r.writeHead(200,{'Content-Type':({'.html':'text/html; charset=utf-8','.png':'image/png','.webp':'image/webp'})[extname(name)]||'application/octet-stream','Cache-Control':files[name]?'public, max-age=31536000, immutable':'no-cache','Content-Length':bytes.length});r.end(bytes)})
await new Promise(r=>http.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.QINGFU_CHROMIUM,headless:true,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{const ctx=await browser.newContext({viewport:{width:730,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'});const p=await ctx.newPage(),cdp=await ctx.newCDPSession(p)
p.setDefaultTimeout(110000);p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error'||/未加载|使用内置中庭模型|校园启动失败|WebGLProgram: Shader Error/.test(e.text()))errors.push(e.text().slice(0,350))})
await p.addInitScript(()=>{localStorage.setItem('qingfu-v1-settings',JSON.stringify({quality:0,volume:0}));let fn,time=0,gl;const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(...args){const c=get.apply(this,args);if(this.id==='game'&&args[0]==='webgl2')gl=c;return c};window.requestAnimationFrame=f=>(fn=f,1);window.tick=(n=1)=>{for(let i=0;i<n;i++)fn(time+=100);return document.querySelector('#mode').textContent};
window.info=()=>({renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),glError:gl.getError(),solar:JSON.parse(document.querySelector('#game').dataset.daylightTransport),size:[gl.drawingBufferWidth,gl.drawingBufferHeight]})})
const url='http://127.0.0.1:'+http.address().port+prefix
async function load(){
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000})
  await p.waitForFunction(()=>document.querySelector('#game')?.dataset.daylightTransport,null,{polling:150,timeout:150000})
  // Reduced motion limits the home screen to 8 FPS. The initial 100 ms
  // tick alone leaves the loading overlay on top of the start button.
  await p.evaluate(()=>tick(2))
  await p.locator('#loading').waitFor({state:'hidden'})
}
await load();const cold=hits.slice(),data=await p.evaluate(()=>info());assert.equal(data.glError,0);assert(JSON.stringify(data.solar).includes('true'));const near=manifest.assets.find(x=>x.phase==='near-pine');assert(near&&!cold.some(x=>x[0]===near.file))
await p.locator('#start').tap({force:true});await p.evaluate(()=>tick(2));await p.tap('#lowBtn',{force:true});assert.match(await p.evaluate(()=>tick(2)),/蹲/);await p.tap('#lowBtn',{force:true});await p.tap('#runBtn',{force:true});assert(await p.locator('#runBtn').evaluate(b=>b.classList.contains('on')));await p.tap('#jumpBtn',{force:true});await p.evaluate(()=>tick(2))
const box=await p.locator('#stick').boundingBox(),touch={x:box.x+box.width*.5,y:box.y+box.height*.18,id:0};await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch]});await p.evaluate(()=>tick(4));await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.evaluate(()=>tick())
const places=[]
for(const [name,zone] of [['北区田径器械区','北区田径器械区'],['南区操场','南区运动场'],['东地下通道','东地下通道'],['西地下通道','西地下通道']]){
  await p.tap('#mapBtn',{force:true})
  await p.getByRole('button',{name,exact:true}).tap({force:true})
  await p.evaluate(()=>tick(2))
  const label=await p.locator('#loc').innerText()
  assert.equal(label,zone,name)
  const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('qingfu-v1-position-layout')))
  const {x,z}=landmarks.find(l=>l.name===name)
  assert.deepEqual([saved.x,saved.y,saved.z],[x,yardGrade(x,z),z],name)
  places.push(label)
}
const offset=hits.length;await load();const warm=hits.slice(offset);assert.equal(warm.filter(x=>files[x[0]]).length,0);assert.deepEqual(errors,[])
writeFileSync(report,JSON.stringify({version:await p.title(),browser:browser.version(),client:'emulated touch Chromium; software GPU, not a phone',data,places,assetsVerified:manifest.assets.length,coldRequests:cold.length,coldBytes:cold.reduce((p,x)=>p+x[1],0),warmRequests:warm,warmAssetRequests:0,deferred:near.file,errors},null,2));console.log('Pages launch + mobile controls + caching passed',cold.length,places)
}finally{await browser.close();http.close()}
