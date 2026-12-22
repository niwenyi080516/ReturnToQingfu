// Fixed camera, light and game timestep: run against an unmodified worktree and then the new build.
// QINGFU_CHROMIUM=/path/to/chrome node test/actor-visual.mjs . ../actor-evidence/current
// Uses the same loadStudents, student, wangZhinan and Walker as production; isolated scene only.
// Triangle/call counts include floor/contact shadow and are not FPS or campus-wide measurements.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = resolve(process.argv[2] || '.'), out=resolve(process.argv[3] || '../actor-evidence/current'); mkdirSync(out,{recursive:true});
const require=createRequire(join(root,'package.json'));
const {build}=require('esbuild'), {chromium}=require('playwright-core');
const {kitPlugin}=await import(pathToFileURL(join(root,'bundle.mjs')));
const source=`
import * as T from 'three'
import { student, wangZhinan } from './src/student.ts'
import { Walker } from './src/motion.ts'
import { loadStudents, models, wangPortrait } from './src/court-kit.ts'
import { wang } from './src/layout.ts'
const scene=new T.Scene()
scene.background=new T.Color('#626f77')
const camera=new T.PerspectiveCamera(37,512/640,.05,100)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.setSize(512,640)
renderer.setPixelRatio(1)
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.10
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
document.body.appendChild(renderer.domElement)
scene.add(new T.HemisphereLight(0xebf5ff,0xb2a99c,1.85))
scene.add(new T.AmbientLight(0xffffff,.46))
const key=new T.DirectionalLight(0xffeddc,2.35); key.position.set(-3,6,-4); scene.add(key);
const fill=new T.DirectionalLight(0xdcefff,.70); fill.position.set(3,1.1,-1.3); scene.add(fill);
const rim=new T.DirectionalLight(0xfff6da,1.45); rim.position.set(1,4,3); scene.add(rim);
const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:'#8f9290',roughness:.97}))
floor.rotation.x=-Math.PI/2; scene.add(floor)
await loadStudents()
window.draw=(kind,shot='full',mode='idle',time=0)=>{
  const original=Array.from(scene.children)
  const p=new Walker([],[]); p.x=0;p.y=0;p.z=0;p.heading=p.facing=0
  let root,pose
  if(kind==='wang'){
    const update=wangZhinan(scene,models,wangPortrait);root=scene.getObjectByName(wang.name)
    p.x=wang.x;p.z=wang.z+2;update(p,time,false)
  }else{
    const a=student(scene,models,kind==='ni'?'NiHead':'PlayerHead');root=a.root;pose=a.pose
    if(mode!=='idle'){
      for(let i=0;i<=Math.round(time*120);i++){
        if(mode==='jump'&&i===12) p.jump()
        p.step(1/120,{forward:mode==='seat'||mode==='gesture'?0:1,right:0,run:mode==='run',low:mode==='crouch',up:false})
        if(mode==='seat'){p.seat={x:0,z:0,heading:0}}
        pose(p,i/120,1/120,p.y,p,p.floor,undefined,mode==='gesture'?Math.max(0,1.35-i/120):0)
      }
    }else pose(p,time,1/60,0)
  }
  scene.updateMatrixWorld(true);
  const origin=root.position.clone();
  const rot=root.rotation.y;
  floor.position.y=mode==='jump'?p.floor:(kind==='wang'?root.position.y-.018:root.position.y);
  const offsets={
   full:[1.38,.16,-3.2,.89],
   profile:[3.3,.15,.12,.89],
   back:[-1.25,.15,3.2,.89],
   face:[.18,.062,-.77,1.64],
   faceSide:[.84,.062,-.23,1.64],
   hands:[.64,.025,-1.15,.98],
   shoes:[.65,.07,-1.18,.25],
   far:[3.6,.16,-9.6,.9],
  };
  const a=offsets[shot], center=origin.clone().add(new T.Vector3(0,a[3],0));
  camera.position.copy(center).add(new T.Vector3(a[0],a[1],a[2]).applyAxisAngle(new T.Vector3(0,1,0),rot));
  camera.lookAt(center);renderer.render(scene,camera)
  const metrics={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
  for(const o of scene.children.slice())if(!original.includes(o))scene.remove(o);
  return metrics;
}
window.ready=true
`;
const {outputFiles}=await build({stdin:{contents:source,resolveDir:root,sourcefile:'actor-render.ts',loader:'ts'},bundle:true,format:'esm',plugins:[kitPlugin],target:'es2022',write:false});
const code=outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const html=join(out,'review.html');
writeFileSync(html,'<!doctype html><html><style>html,body{margin:0;overflow:hidden}</style><script type="module">'+code+'</script></html>');
const browser=await chromium.launch({...(process.env.QINGFU_CHROMIUM ? {executablePath:process.env.QINGFU_CHROMIUM}:{channel:'chrome'}),headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--no-sandbox','--no-zygote','--in-process-gpu']})
try{
const errors=[]; const page=await browser.newPage({viewport:{width:512,height:640},deviceScaleFactor:1});
page.on('pageerror',e=>{errors.push(String(e));console.error(e)}); page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
await page.goto(pathToFileURL(html).href);
await page.waitForFunction(()=>window.ready,undefined,{timeout:120000});
const metrics={};
for(const kind of ['player','ni','wang']) for(const shot of ['full','face','faceSide','back','hands','shoes','far']){
  const label=kind+'-'+shot;
  metrics[label]=await page.evaluate(([a,b])=>window.draw(a,b),[kind,shot]);
  await page.screenshot({path:join(out,label+'.png')}); console.log(label,metrics[label])
}
for(const [mode,times] of Object.entries({walk:[.45,.70,.95],run:[.45,.70,.95],crouch:[.8],jump:[.12,.27,.44,.60,.8],seat:[.65],gesture:[.60]})){
 for(const time of times){const label=mode+'-'+time;
  metrics[label]=await page.evaluate(([a,b])=>window.draw('player','profile',a,b),[mode,time]);
  await page.screenshot({path:join(out,label+'.png')}); console.log(label,metrics[label])
 }
}
writeFileSync(join(out,'metrics.json'),JSON.stringify(metrics,null,2)+'\n');
if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close()}
