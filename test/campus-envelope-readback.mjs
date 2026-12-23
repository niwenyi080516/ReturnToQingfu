// CPU scene readback from the actual Three+Blender asset-loading path; no WebGL
// context, no material shader edits. Also usable on an unmodified base worktree.
import {build} from 'esbuild'
import {kitPlugin} from '../bundle.mjs'
import {chromium} from 'playwright-core'
import {createServer} from 'node:http'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import {resolve} from 'node:path'
const root=resolve(process.argv[2]??'.'),out=process.argv[3],program=await build({stdin:{resolveDir:root,contents:`
import * as T from 'three';import {loadCourt} from './src/court-kit.ts';import {campus} from './src/world.ts'
loadCourt().then(()=>{const s=new T.Scene(),w=campus(s);w.quality(1)
const renderPaths=[[-8,4,-81,0,8,-105],[-255,3,71,-254,8,90],[-138,27,-163,-138,9,-205],[53,47,103,0,15,105],[-78,4,-98,-101,2,-87],[9,4,186,-2,9,201]]
const views=renderPaths.map(v=>{const cam=new T.PerspectiveCamera(58,16/10,.08,1500);cam.position.set(...v.slice(0,3));cam.lookAt(...v.slice(3));cam.updateMatrixWorld();s.updateMatrixWorld(true);w.animate(2,cam.position);const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));let objects=0,faces=0;s.traverseVisible(o=>{if(!o.isMesh||o.frustumCulled&&!f.intersectsObject(o))return;objects++;faces+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.isInstancedMesh?o.count:1)/3});return {objects,faces}})
window.proof={blocks:w.blocks,seats:w.seats,roofs:s.userData.envelopeRoofs,openings:s.userData.chamberEvidence,sports:s.userData.sportsTextiles,sites:s.userData.siteDetail,views}}).catch(e=>window.problem=String(e&&e.stack||e))
`},plugins:[kitPlugin],bundle:true,write:false,minify:true,format:'iife',target:'es2022'})
const html='<meta charset=utf-8><script>'+program.outputFiles[0].text+'</script>';const server=createServer((q,s)=>{s.writeHead(200,{'content-type':'text/html'});s.end(html)});await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.QINGFU_CHROMIUM??'/usr/bin/chromium',args:['--no-sandbox','--no-zygote','--disable-dev-shm-usage']})
try{
 const page=await browser.newPage(),warnings=[];page.on('console',msg=>{if(msg.type()==='error'||msg.type()==='warning')warnings.push(msg.text())})
 await page.goto('http://127.0.0.1:'+server.address().port,{timeout:180000});await page.waitForFunction(()=>window.proof||window.problem,null,{timeout:180000})
 const w=await page.evaluate(()=>window.proof??window.problem);if(typeof w==='string')throw Error(w)
 for(const k of ['blocks','seats'])w[k]={count:w[k].length,sha256:createHash('sha256').update(JSON.stringify(w[k])).digest('hex')}
 w.warnings=warnings;if(warnings.some(s=>/Missing|未加载|could not make geometry|requires all geometries|Invalid campus/.test(s)))throw Error(JSON.stringify(warnings))
 if(out)fs.writeFileSync(out,JSON.stringify(w,null,2));console.log(JSON.stringify(w))
}finally{await browser.close();server.close()}
