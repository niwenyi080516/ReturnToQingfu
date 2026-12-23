// Real game, ordinary saved player, native draw/readback. No patched shaders
// or simulated submissions. Calls/triangles aren't FPS; software != RTX.
import {chromium} from 'playwright-core'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
const [html,out,mode='plaza',quality='1']=process.argv.slice(2);mkdirSync(out,{recursive:true})
const h=readFileSync(html),server=createServer((req,res)=>{if(req.url.startsWith('/favicon')){res.writeHead(204);res.end();return}res.writeHead(200,{'content-type':'text/html;charset=utf-8'});res.end(h)})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const browser=await chromium.launch({executablePath:process.env.QINGFU_CHROMIUM,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const shots={plaza:[2.1,0,-37,-.17,.205,0],window:[-34.1,0,-71.3,-.33,.18,1],wet:[-3,0,-37,-.09,-.115,3],sport:[-94.1,1.54,-154.8,-.72,.17,4]}
try{
 const page=await browser.newPage({viewport:{width:480,height:288},deviceScaleFactor:1}),errors=[]
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,800))}});page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(({a,q})=>{
  const [x,y,z,heading,pitch,light]=a
  localStorage.setItem('qingfu-v1-settings',JSON.stringify({quality:q,light,volume:0,third:false,fov:61}))
  localStorage.setItem('qingfu-v1-position-layout',JSON.stringify({x,y,z,heading,pitch}))
  let raf,at=0,calls=0,tris=0,gl
  window.requestAnimationFrame=f=>{raf=f;return 1}
  const proto=WebGL2RenderingContext.prototype,programs=new Set(),link=proto.linkProgram
  proto.linkProgram=function(p){programs.add(p);return link.call(this,p)}
  for(const [n,count,inst] of [['drawArrays',2,-1],['drawElements',1,-1],['drawArraysInstanced',2,3],['drawElementsInstanced',1,4]]){
   const orig=proto[n];proto[n]=function(...a){gl=this;calls++;if(a[0]===this.TRIANGLES)tris+=a[count]/3*(inst<0?1:a[inst]);return orig.apply(this,a)}
  }
  window.frame=()=>{calls=tris=0;const t=performance.now();raf(at+=140);const submit=performance.now()-t
   const rgba=new Uint8Array(4);gl.readPixels(gl.drawingBufferWidth/2,gl.drawingBufferHeight/2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
   const base={calls,triangles:Math.round(tris),cpuSubmissionMs:submit,syncFrameReadMs:performance.now()-t,rgba:[...rgba],renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}
   let sh=0,location=0;for(const p of programs)if(gl.isProgram(p)){if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('shader failed')
    if(gl.getUniformLocation(p,'lightProbe[0]'))sh++;if(gl.getUniformLocation(p,'metricSolar'))location++}
   return {...base,shPrograms:sh,solarPrograms:location,glError:gl.getError()}
  }
 },{a:shots[mode],q:+quality})
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:240000})
 await page.waitForFunction(()=>document.querySelector('#game')?.dataset.daylightTransport,undefined,{polling:156,timeout:360000})
 const transport=await page.locator('#game').evaluate(g=>JSON.parse(g.dataset.daylightTransport))
 await page.locator('#start').evaluate(b=>b.click());const m=await page.evaluate(()=>window.frame())
 await page.screenshot({path:out+'/'+mode+'.jpg',quality:94,style:'#hud,#tools,#home,#tourBar,#talk,#toast,#modal,#touchUI{visibility:hidden!important}',timeout:300000})
 assert.deepEqual(errors,[]);assert.equal(m.glError,0);assert.ok(m.calls>10&&m.triangles>10000)
 writeFileSync(out+'/'+mode+'.json',JSON.stringify({viewport:[480,288],mode,quality:+quality,transport,...m},null,2));console.log(mode,JSON.stringify(m))
}finally{await browser.close();server.close()}
