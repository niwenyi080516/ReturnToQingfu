// Same scene builder, headless WebGL renderer and daylight as the game. A fixed
// inspection camera, never a studio replacement or an image-generation step.
import {build} from 'esbuild'
import {kitPlugin} from '../bundle.mjs'
import {chromium} from 'playwright-core'
import {createServer} from 'node:http'
import fs from 'node:fs'
import {resolve} from 'node:path'
const path=resolve(process.argv[2]),out=resolve(process.argv[3]),choose=(process.argv[4]??'dorm,goal,roof').split(',')
fs.mkdirSync(out,{recursive:true})
const source=`
import * as T from 'three';import {campus} from './src/world.ts';import {loadCourt} from './src/court-kit.ts';import {daylight} from './src/light.ts';import {backdrop} from './src/backdrop.ts';import {inscriptionsReady} from './src/inscriptions.ts';
Promise.all([loadCourt(),inscriptionsReady]).then(()=>{
const sc=new T.Scene(),cam=new T.PerspectiveCamera(53,920/550,.08,1800),render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});render.setSize(920,550);render.outputColorSpace=T.SRGBColorSpace;render.toneMapping=T.AgXToneMapping;render.toneMappingExposure=1.04;render.shadowMap.enabled=true;render.shadowMap.type=T.PCFSoftShadowMap;render.shadowMap.autoUpdate=false;render.info.autoReset=false;document.body.append(render.domElement);
const light=daylight(sc),w=campus(sc);backdrop(sc);w.quality(2);light.shadowSize(1024);w.illuminate(light.select(render,0));
const views={gym:[[-153,5,-147],[-139,9,-169.4]],dorm:[[.3,3,-165.1],[17,5.3,-170.6]],goal:[[-144,1.95,99.1],[-138.8,1.3,96]],roof:[[68,38,-38],[4,14,-59]],court:[[9,3.3,-83.5],[1,7.5,-62.5]]};
window.draw=k=>{const [o,t]=views[k];cam.position.fromArray(o);cam.lookAt(...t);cam.updateMatrixWorld();light.follow(cam);for(let i=0;i<3;i++)w.animate(2,cam.position);render.shadowMap.needsUpdate=true;render.info.reset();render.render(sc,cam);return {data:render.domElement.toDataURL('image/jpeg',.91).split(',')[1],calls:render.info.render.calls,triangles:render.info.render.triangles,o,t}};window.ready=true
}).catch(e=>{window.problem=String(e?.stack||e)})
`;const js=await build({stdin:{resolveDir:path,contents:source},plugins:[kitPlugin],bundle:true,write:false,minify:true,format:'iife',target:'es2022'}),html='<meta charset="utf-8"><script>'+js.outputFiles[0].text+'</script>'
const server=createServer((q,s)=>{s.writeHead(200,{'content-type':'text/html'});s.end(html)});await new Promise(r=>server.listen(0,'127.0.0.1',r))
const b=await chromium.launch({executablePath:process.env.QINGFU_CHROMIUM??'/usr/bin/chromium',args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
 const p=await b.newPage({viewport:{width:920,height:550}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await p.goto('http://127.0.0.1:'+server.address().port,{timeout:180000,waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.ready||window.problem,null,{timeout:180000});const error=await p.evaluate(()=>window.problem);if(error)throw Error(error)
 const jobs={};for(const k of choose){const {data,...stats}=await p.evaluate(k=>window.draw(k),k);fs.writeFileSync(out+'/'+k+'.jpg',Buffer.from(data,'base64'));jobs[k]=stats;console.log(k,JSON.stringify(stats))}
 if(errors.length)throw Error(errors.join('\n'));fs.writeFileSync(out+'/stats.json',JSON.stringify(jobs,null,2))
}finally{await b.close();server.close()}
