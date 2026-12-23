// Identical single-pass frustum census over each of the native touring cameras.
// Does not create a WebGL renderer; these figures are not GPU/CPU frame times.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {createServer} from 'node:http'
import {createHash} from 'node:crypto'
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const cwd=resolve(process.argv[2]??'.'),dest=resolve(process.argv[3]??'scene-metrics.json')
const {kitPlugin}=await import(pathToFileURL(cwd+'/bundle.mjs'))
const snippet=`import * as T from 'three';import {loadCourt}from'./src/court-kit.ts';import {campus}from'./src/world.ts';import{shots,compose}from'./src/tour.ts';(async()=>{
 await loadCourt();const scene=new T.Scene(),start=performance.now(),w=campus(scene),buildMs=performance.now()-start,c=new T.PerspectiveCamera(55,16/9,.1,1100),f=new T.Frustum(),m=new T.Matrix4(),b=new Set(),kerbs=[],q=[];
 function census(){let calls=0,tris=0;scene.traverseVisible(o=>{if(!o.isMesh||!o.material||!o.material.visible||(o.frustumCulled&&!f.intersectsObject(o)))return;
 const g=o.geometry,num=(g.index?.count||g.attributes.position.count),a=Math.max(0,g.drawRange.start),n=Math.max(0,Math.min(num-a,g.drawRange.count));if(!n)return;calls++;tris+=(o.isInstancedMesh?o.count:1)*n/3;});return {calls,tris}}
 scene.traverse(o=>{if(o.geometry){for(const at of [o.geometry.index,...Object.values(o.geometry.attributes),o.instanceMatrix,o.instanceColor])if(at)b.add((at.array??at.data?.array)?.buffer);
 if(o.name.startsWith('Concrete_Edge_'))for(let i=0;i<o.count;i++)kerbs.push([...o.instanceMatrix.array.subarray(i*16,i*16+16),...o.instanceColor.array.subarray(i*3,i*3+3)].join(','))}})
 for(let tier=0;tier<=2;tier++){w.quality(tier);const views=[];for(const shot of shots){compose(c,shot,.4);c.updateMatrixWorld();w.animate(0,c.position);scene.updateMatrixWorld(true);f.setFromProjectionMatrix(m.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));w.solidCells?.begin(c);views.push({view:shot.name,...census()});w.solidCells?.end()}q.push({tier,views})}
 window.res={buildMs,geometryBytes:[...b].reduce((v,a)=>v+(a?.byteLength||0),0),q,kerbs:kerbs.sort(),blocks:w.blocks,seats:w.seats}
 })().catch(e=>window.err=e.stack)`;
const js=(await build({stdin:{contents:snippet,resolveDir:cwd},plugins:[kitPlugin],bundle:true,format:'iife',minify:true,write:false,target:'es2022'})).outputFiles[0].text
const html='<meta charset=utf-8><script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>',server=createServer((q,r)=>{r.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});r.end(html)})
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.QINGFU_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']})
try{const p=await browser.newPage();p.on('pageerror',e=>console.error(e));console.log('sampling',cwd);await p.goto('http://127.0.0.1:'+server.address().port,{timeout:180000});await p.waitForFunction(()=>window.res||window.err,null,{timeout:180000});const t=await p.evaluate(()=>window.res??window.err);if(typeof t==='string')throw Error(t);
 for(const key of ['kerbs','blocks','seats']){const x=t[key];t[key]={count:x.length,sha256:createHash('sha256').update(JSON.stringify(x)).digest('hex')}}
 for(const row of t.q)row.total=row.views.reduce((s,v)=>({calls:s.calls+v.calls,tris:s.tris+v.tris}),{calls:0,tris:0})
 writeFileSync(dest,JSON.stringify(t,null,2));console.log(JSON.stringify({...t,q:t.q.map(v=>[v.tier,v.total])}))}finally{await browser.close();server.close()}
