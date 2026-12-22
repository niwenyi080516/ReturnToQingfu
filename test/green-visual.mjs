import {build} from 'esbuild'
import {kitPlugin} from '../bundle.mjs'
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Fixed views of the production world before screen-space effects.
const shots={
  avenue:[[-5.4,1.58,-41],[-9,3.4,-57],64],
  hedge:[[19,1.24,-28.1],[22,.67,-32],60],
  garden:[[31,1.54,28.5],[22,1.7,35],62],
  field:[[-155,3.1,-89.6],[-155,1.65,-96],64],
  blades:[[-154,1.99,-90.7],[-155,1.56,-92.4],55],
  south:[[-189,29,184],[-138,0,150],64],
  north:[[-125,36,-32],[-155,1.54,-92],64],
  verge:[[-194.6,1.6,-57],[-199.4,2.6,-93],60],
  lawn:[[20,.72,-29.3],[21,.31,-31.6],54],
  gate:[[1,1.7,29],[8,3.2,54],60],
  willow:[[35,1.4,-28.8],[36,.72,-32.1],61],
  ancient:[[-68,1.7,-59],[-69.5,3.4,-69],61],
  southbed:[[32,1.7,155],[42,1.3,152],62],
  border:[[-157,2.35,-162.3],[-161,1.3,-165.4],60],
  centre:[[-142,.57,151.4],[-139,0,146],56],
  canopy:[[16,1.66,44],[28,5.2,49],59],
  boulevard:[[-121,1.72,-14.5],[-184,4,-14.5],55],
  corner:[[-109,1.4,201],[-107.85,0,202.8],70],
  southTrees:[[30,1.7,42],[16,3.9,48],63],
}
const out=process.argv[2]||'renders/green'
mkdirSync(out,{recursive:true})
const code=await build({stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {loadCourt} from './src/court-kit.ts'
import {prepareOutdoorLight} from './src/outdoor-light.ts'
import {prepareSkyTransport} from './src/sky-transport.ts'
import {inscriptionsReady} from './src/inscriptions.ts'
import {campus} from './src/world.ts'
import {daylight} from './src/light.ts'
import {backdrop} from './src/backdrop.ts'
window.ready=Promise.all([loadCourt(),prepareOutdoorLight(),prepareSkyTransport(),inscriptionsReady]).then(()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,innerWidth/innerHeight,.045,2000)
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
 renderer.setSize(innerWidth,innerHeight)
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.04
 renderer.shadowMap.type=T.PCFSoftShadowMap
 const lighting=daylight(scene),world=campus(scene)
 backdrop(scene)
 world.illuminate(lighting.select(renderer,0))
 window.frame=({shot:[pos,target,fov],quality})=>{
   renderer.shadowMap.enabled=quality>0
   world.quality(quality)
   lighting.shadowSize(quality===2?2048:1024)
   camera.position.fromArray(pos);camera.lookAt(...target)
   camera.fov=fov;camera.updateProjectionMatrix()
   lighting.follow(camera);world.animate(2.2,camera.position)
   renderer.render(scene,camera)
   return {stats:renderer.info.render,jpeg:renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]}
 }
})`},plugins:[kitPlugin],bundle:true,write:false,format:'iife',target:'es2022'})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error'||m.text().includes('未加载')){errors.push(m.text());console.error(m.text())}})
 await page.addScriptTag({content:code.outputFiles[0].text})
 await page.evaluate(()=>window.ready)
 for(const [name,shot] of Object.entries(shots)){
   if(process.argv[3]&&!process.argv[3].split(',').includes(name))continue
   const {jpeg,stats}=await page.evaluate(args=>window.frame(args),{shot,quality:Number(process.env.QUALITY??1)})
   assert.deepEqual(errors,[])
   writeFileSync(out+'/'+name+'.jpg',Buffer.from(jpeg,'base64'))
   console.log(name,stats.calls,stats.triangles)
 }
}finally{await browser.close()}
