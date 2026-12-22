import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { kitPlugin } from '../bundle.mjs'
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// The same campus, Blender kits, daylight, materials and physics as the game;
// only the inspection camera is externally positioned to match the reference.
const program=await build({stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {loadCourt} from './src/court-kit.ts'
import {inscriptionsReady} from './src/inscriptions.ts'
import {campus} from './src/world.ts'
import {daylight} from './src/light.ts'
import {backdrop} from './src/backdrop.ts'
import {Walker} from './src/motion.ts'
import {fieldRise,flagCourt,groundLevel,walkGrade,oldFlagTrees,northDeck,northApronTrees,northFieldAccesses,trackRailSegments,fields,northWestGate,northRearGate,fieldVerge} from './src/layout.ts'
import {garages,eastWing,canopy,parking,eastShift,bend} from './src/aerial.ts'
window.ready=Promise.all([loadCourt(),inscriptionsReady]).then(()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,innerWidth/innerHeight,.065,2000)
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.AgXToneMapping;renderer.toneMappingExposure=1.04
  renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFSoftShadowMap
  const lighting=daylight(scene),world=campus(scene)
  backdrop(scene);world.quality(1);lighting.shadowSize(1024)
  world.illuminate(lighting.select(renderer,0))
  document.body.append(renderer.domElement)
  const cases={
    'aerial-garage': [[-92,7,14],[-92,-.7,30],65],
    'aerial-low-wing': [[66,12,-80],[101,3,-55],62],
    'aerial-south-canopy': [[-156,11,144],[-191.6,4,144],54],
    'terrace-tennis-overview': [[-70.6,5,-84.0],[-81.25,1.35,-85.25],56],
    'north-west-gate': [[-204.2,4.25,-23.0],[-205.2,1.95,-9.7],62],
    'north-west-gate-card': [[-206.6,2.3,-13.7],[-206.3,1.25,-9.6],75],
    'north-rear-small-gate': [[-204,3.6,-227.5],[-204,1.15,-248],54],
    'north-rear-small-gate-open': [[-204,2.8,-245.1],[-204,1.1,-250.4],65],
    'terrace-training-overview': [[-70.6,5.15,-120.3],[-81.25,1.5,-121.1],56],
    'terrace-tennis': [[-75,3.38,-85.25],[-87,1.3,-85.25],62],
    'terrace-training': [[-75,3.68,-121.1],[-87,1.55,-121.1],62],
    'flag-touchline': [[-150,fieldRise+3,-92],[flagCourt.x,fieldRise+5.2,flagCourt.z],60],
    'west-trees': [[-196.7,4.6,-154.3],[-196.5,2.3,-91],64],
    'basketball-apron-and-gym-street': [[-100.5,24.6,-169.2],[-100.5,1.55,-152.8],65],
    'gym-rising-road': [[-111,3.6,-161.5],[-199,2.7,-161.5],60],
    'open-track-verge': [[-124,fieldRise+2.8,-120],[-108,fieldRise+1.3,-73],62],
    'south-greenbelt': [[-200.2,4.15,-20.2],[-125,1.5,-23.2],65],
    'football-flag-old-trees': [[-185,13.2,-72],[-186,2,-92],56],
  }
  window.shotNames=Object.keys(cases)
  window.draw=name=>{
    const [pos,target,fov]=cases[name];camera.position.fromArray(pos);camera.lookAt(...target)
    camera.fov=fov;camera.updateProjectionMatrix()
    lighting.follow(camera);world.animate(2.2,camera.position);renderer.shadowMap.needsUpdate=true
    renderer.render(scene,camera)
    return renderer.domElement.toDataURL('image/png').split(',')[1]
  }
  window.verify=()=>{
    function check(ok,msg){if(!ok)throw Error(msg)}
    const steps=[]
    // Actual colliders from campus(scene), rather than only test fixtures.
    for(const z of [-85.25,-121.1])for(const run of [false,true]){
      const a=northFieldAccesses.find(a=>a.side==='east'&&a.center===z)
      const w=new Walker(world.blocks,world.seats)
      check(w.restore({x:-76.8,z,y:groundLevel(-76.8,z),heading:-Math.PI/2,pitch:0}),'east stair start blocked '+z)
      const start={x:w.x,y:w.y,z:w.z}
      const input={right:0,forward:1,run,low:false,up:false}
      for(let i=0;i<900&&w.x>a.crest-1.05;i++)w.step(1/120,input)
      check(w.x<=a.crest-1.05&&Math.abs(w.y-fieldRise)<.002,'ascend failed '+JSON.stringify([z,run,w.x,w.y]))
      const top={x:w.x,y:w.y,z:w.z}
      w.heading=Math.PI/2
      for(let i=0;i<900&&w.x<a.road+.8;i++)w.step(1/120,input)
      for(let i=0;i<120;i++)w.step(1/120,{...input,forward:0})
      check(w.x>a.road+.8&&Math.abs(w.y-groundLevel(w.x,w.z))<.02,'descend failed '+JSON.stringify([z,run,w.x,w.y]))
      steps.push({z,run,start,top,end:{x:w.x,y:w.y,z:w.z}})
    }
    // Check the assembled scene, including the unbroken sidewall and all six
    // physically present trunks, not just the placement data.
    for(const x of [-112.5,-85.5]){
      const w=new Walker(world.blocks,world.seats),z=northDeck.n-1.2
      check(w.restore({x,z,y:groundLevel(x,z),heading:Math.PI,pitch:0}),'gym street wall approach')
      for(let i=0;i<360;i++)w.step(1/120,{right:0,forward:1,run:true,low:false,up:false})
      check(w.z<northDeck.n&&w.y<fieldRise-.35,'retired stair collider still climbable '+x)
      check(world.blocks.some(b=>Math.abs(b.x-x)<b.w/2&&Math.abs(b.z-(northDeck.n+.6))<b.d/2&&Math.abs(b.top-fieldRise)<.001),'missing deck support '+x)
    }
    for(const {x,z,h} of northApronTrees)check(world.blocks.some(b=>
      Math.abs(b.x-x)<.001&&Math.abs(b.z-z)<.001&&Math.abs(b.bottom-fieldRise)<.001&&Math.abs(b.top-fieldRise-.77*h)<.001),'missing apron tree '+x)
    const road=new Walker(world.blocks,world.seats),startX=-110,z=-161.5
    check(road.restore({x:startX,z,y:groundLevel(startX,z),heading:-Math.PI/2,pitch:0}),'gym road start')
    const startY=road.y
    for(let i=0;i<4000&&road.x>-195;i++)road.step(1/120,{right:0,forward:1,run:true,low:false,up:false})
    check(road.x<=-195&&road.y-startY>.2,'actual road climb failed '+JSON.stringify([road.x,road.y]))
    const flag=scene.getObjectByName('五星红旗');check(flag&&Math.abs(flag.position.x-flagCourt.x)<1e-6,'flag not at field edge')
    check(Math.abs(flag.position.y-(13.3+fieldRise))<1e-6,'flag cloth detached from pole')
    for(const p of oldFlagTrees)check(world.blocks.some(b=>Math.abs(b.x-p.x)<.03&&Math.abs(b.z-p.z)<.03&&b.top>4),'old flag tree missing')
    check(!world.blocks.some(b=>Math.abs(b.x-(fields[0].x+fields[0].w/2+1))<.02&&b.w<.1&&b.d>5&&b.top<fieldRise+1.1),'old court-side rail collision still present')
    check(world.blocks.some(b=>Math.abs(b.x+109.8)<.01&&b.d>20&&b.top>fieldRise+3),'court high net missing')
    check(fieldVerge(-80,-92)==='草地'&&!northFieldAccesses.some(a=>a.side==='east'&&a.center===-92),'duplicate right stair not removed')
    const pass=[]
    for(const [name,x]of [['car',northWestGate.carCenter],...northWestGate.laneCenters.map((x,i)=>['card-'+i,x])]){
      const w=new Walker(world.blocks,world.seats),z=-14.5
      check(w.restore({x,z,y:groundLevel(x,z),heading:Math.PI,pitch:0}),'west gate start '+name)
      for(let i=0;i<900&&w.z<-7.6;i++)w.step(1/120,{right:0,forward:1,run:false,low:false,up:false})
      check(w.z>=-7.6,'west gate obstructed '+JSON.stringify([name,w.x,w.y,w.z]))
      pass.push({name,x:w.x,z:w.z,y:w.y})
    }
    const booth=world.blocks.find(b=>Math.abs(b.x-northWestGate.boothX)<.01&&Math.abs(b.z-northWestGate.boothZ)<.01&&b.top>3)
    check(!!booth,'lodge collider missing')
    check(!world.blocks.some(b=>Math.abs(b.x+213.6)<.01&&Math.abs(b.z+22)<.01&&b.top>2.5),'old isolated lodge still exists')
    for(const x of [northRearGate.x,northRearGate.left-2]){
      const w=new Walker(world.blocks,world.seats)
      check(w.restore({x,z:-242.5,y:0,heading:0,pitch:0}),'rear gate approach blocked')
      for(let i=0;i<600&&w.z>-250.05;i++)w.step(1/120,{right:0,forward:1,run:true,low:false,up:false})
      if(x===northRearGate.x){
        check(w.z<=-250,'rear opening not traversable '+w.z);pass.push({name:'rear-outside',x:w.x,z:w.z})
        w.heading=Math.PI
        for(let i=0;i<600&&w.z<-241.5;i++)w.step(1/120,{right:0,forward:1,run:true,low:false,up:false})
        check(w.z>=-241.5,'rear gate could not reenter '+w.z);pass.push({name:'rear-return',x:w.x,z:w.z})
      }else check(w.z>-247.65,'abutting fence became permeable '+w.z)
    }
    const car=scene.getObjectByName('北区西门车辆伸缩栏'),card=scene.getObjectByName('北区西门刷卡叶-1-左'),small=scene.getObjectByName('北区北侧小门左扇')
    check(car&&card&&small,'missing actual gate mesh')
    world.animate(0,new T.Vector3(-180,1.8,-66))
    check(car.scale.x>.98&&Math.abs(card.rotation.y)<.02&&Math.abs(small.rotation.y)<.02,'far gates not closed')
    world.animate(1,new T.Vector3(northWestGate.carCenter,1.7,-12.0))
    check(car.scale.x<.12,'car gate does not open')
    world.animate(1,new T.Vector3(northWestGate.laneCenters[0],1.7,-11.8))
    check(Math.abs(card.rotation.y)>1.3,'sensor leaves do not open')
    world.animate(1,new T.Vector3(northRearGate.x,1.7,-246.0))
    check(Math.abs(small.rotation.y)>1.3,'rear leaves do not open')
    // Regression of the collaborator's aerial corrections, using actual
    // campus colliders and the merged slope function. Both garage ramps
    // remain traversable to their visible closed door, not invented interiors.
    const aerial=[]
    for(const g of garages){
      const x=(g.l+g.r)/2,z=g.n-1.2,start=walkGrade(x,z),w=new Walker(world.blocks,world.seats)
      check(w.restore({x,z,y:start,heading:Math.PI,pitch:0}),'garage approach '+g.name)
      for(let i=0;i<1800&&w.z<g.s-.8;i++)w.step(1/120,{right:0,forward:1,run:false,low:false,up:false})
      check(w.z>=g.s-.8&&w.y<start-.85,'garage ramp collision '+JSON.stringify([g.name,w.x,w.y,w.z]))
      const bottom={z:w.z,y:w.y}
      for(let i=0;i<300;i++)w.step(1/120,{right:0,forward:1,run:true,low:false,up:false})
      check(w.z<g.s-.19,'closed rear door was lost: '+g.name)
      w.heading=0
      for(let i=0;i<2300&&w.z>g.n-1;i++)w.step(1/120,{right:0,forward:1,run:true,low:false,up:false})
      check(w.z<=g.n-1&&Math.abs(w.y-walkGrade(x,w.z))<.04,'garage return '+JSON.stringify([g.name,w.y,w.z]))
      aerial.push({name:g.name,start,bottom,end:{z:w.z,y:w.y}})
    }
    for(const b of eastWing)check(world.blocks.some(k=>Math.abs(k.x-b.x)<.01&&Math.abs(k.z-b.z)<.01&&k.top>b.h),'east wing missing')
    check(world.blocks.some(b=>Math.abs(b.x-(canopy.x-2.96))<.02&&Math.abs(b.z-canopy.z)<.02&&b.top>4),'canopy post missing')
    for(const p of parking)check(world.blocks.some(b=>Math.abs(b.x-p.x)<.02&&Math.abs(b.z-p.z)<.02&&b.top>groundLevel(p.x,p.z)+1),'parking cars missing '+p.name)
    return {steps,road:{startX,startY,endX:road.x,endY:road.y},flag:{x:flag.position.x,y:flag.position.y,z:flag.position.z},access:pass,aerial,assets:scene.userData.blenderPlanting}
  }
})
`},plugins:[kitPlugin],bundle:true,write:false,format:'iife',target:'es2022'})
const chrome=process.env.QINGFU_CHROMIUM, out=process.env.QINGFU_CAPTURES||'../qingfu-field-delivery'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({...(chrome?{executablePath:chrome}:{channel:'chrome'}),headless:true,args:['--enable-unsafe-swiftshader',...(chrome?['--no-zygote','--in-process-gpu','--use-angle=swiftshader','--disable-dev-shm-usage']:[])]})
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:1160,height:652},reducedMotion:'reduce'})
  page.setDefaultTimeout(180000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'||/使用内置中庭模型|题字贴图加载失败/.test(m.text()))errors.push(m.text())})
  await page.addScriptTag({content:program.outputFiles[0].text})
  await page.evaluate(()=>window.ready)
  const result=await page.evaluate(()=>window.verify())
  writeFileSync(join(out,'actual-collision-qa.json'),JSON.stringify(result,null,2))
  console.log('Actual campus renderer/walker verification:',JSON.stringify(result))
  for(const name of (await page.evaluate(()=>window.shotNames)).filter(n=>!process.env.QINGFU_FIELD_SHOTS||process.env.QINGFU_FIELD_SHOTS.split(',').includes(n))){
    const png=await page.evaluate(name=>window.draw(name),name)
    writeFileSync(join(out,name+'.png'),Buffer.from(png,'base64'))
    console.log('Captured real campus scene:',name)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
