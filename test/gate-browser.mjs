import { releaseVersion } from './release-version.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
import { roadsideFenceZ, mainGate } from '../src/layout.ts'
import { crossings, axisAt, depth } from '../src/crossings.ts'

const out=process.env.QINGFU_CAPTURES
if(out)mkdirSync(out,{recursive:true})
const chrome=process.env.QINGFU_CHROMIUM, url=pathToFileURL('dist/index.html').href
const browser=await chromium.launch({
  ...(chrome?{executablePath:chrome}:{channel:'chrome'}),
  headless:true,args:['--enable-unsafe-swiftshader',...(chrome?['--no-zygote','--in-process-gpu','--use-angle=swiftshader','--disable-dev-shm-usage']:[])]
})
const errors=[]
async function launch(p, visual=false){
  const page=await browser.newPage({viewport:visual?{width:1200,height:675}:{width:640,height:360},reducedMotion:'reduce'})
  page.setDefaultTimeout(180000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'||/使用内置中庭模型|题字贴图加载失败/.test(m.text())){errors.push(m.text());console.error(m.text())}})
  await page.addInitScript(({p,visual})=>{
    localStorage.setItem('qingfu-v1-settings',JSON.stringify({quality:visual?1:0,volume:0,third:false,fov:66,light:0}))
    localStorage.setItem('qingfu-v1-position-layout',JSON.stringify({y:0,pitch:0,...p}))
    let pending=null,t
    window.requestAnimationFrame=fn=>{pending=fn;return 1}
    window.tick=(n=1)=>{t??=performance.now();for(let i=0;i<n;i++){const next=pending;pending=null;next?.(t+=160)}}
  },{p,visual})
  await page.goto(url,{timeout:180000})
  await page.waitForFunction(()=>document.querySelector('#game').dataset.campusPolish,undefined,{polling:100,timeout:180000})
  const tick=(n=1)=>page.evaluate(n=>window.tick(n),n)
  // This is the real start action and the normal save/restore path, not a
  // second viewer or a synthetic model. Tick one frame after each UI event.
  assert.equal(await page.locator('#home footer span').first().textContent(),releaseVersion)
  await page.locator('#start').evaluate(e=>e.click());await tick()
  assert.equal(await page.locator('#loading').isVisible(),false)
  async function position(){
    await page.keyboard.press('Escape')
    await page.getByRole('button',{name:'保存位置',exact:true}).evaluate(e=>e.click())
    const pos=await page.evaluate(()=>JSON.parse(localStorage.getItem('qingfu-v1-position-layout')))
    await page.getByRole('button',{name:'继续探索',exact:true}).evaluate(e=>e.click())
    return pos
  }
  async function travel(frames,run=false){
    if(run)await page.keyboard.down('Shift')
    await page.keyboard.down('w');await tick(frames);await page.keyboard.up('w')
    if(run)await page.keyboard.up('Shift')
    return position()
  }
  return {page,tick,position,travel}
}
try {
  if (!process.env.QINGFU_GATE_VERIFY_ONLY) for(const [name,p] of [
    ['east',{x:73,z:0,heading:-Math.PI/2}],
    ['west',{x:-73,z:0,heading:Math.PI/2}],
  ]){
    const {page,tick}=await launch(p,true)
    await page.keyboard.press('f');await tick()
    await page.keyboard.down('Space');await tick(2);await page.keyboard.up('Space');await tick()
    if(out)await page.screenshot({path:out+'/aligned-'+name+'.png',timeout:180000})
    assert.equal(await page.locator('#mode').textContent(),'自由航拍')
    console.log('Actual gate alignment view:',name)
    await page.close()
  }
  if(!process.env.QINGFU_GATE_VISUAL_ONLY){
    // Enter the north and south gates from the plaza. Both translated
    // folding tracks must open and remain traversable with the real walker.
    for(const sign of [-1,1]){
      const {page,position,travel}=await launch({x:0,z:sign*16.2,heading:sign<0?Math.PI:0})
      const start=await position()
      assert.ok(Math.abs(start.z-sign*16.2)<.05)
      const passed=await travel(16,true)
      assert.ok(Math.abs(passed.x)<.1 && Math.abs(passed.z)<roadsideFenceZ-.6,JSON.stringify(passed))
      console.log('actual walking through shifted gate:',sign,start.z,passed.z)
      await page.close()
    }
    for(const [sign,side] of [[-1,-1],[1,1]]){
      const x=side*mainGate.fenceJoinX
      const {page,position,travel}=await launch({x,z:sign*12,heading:sign<0?Math.PI:0})
      const start=await position()
      assert.ok(Math.abs(start.x-x)<.01&&Math.abs(start.z-sign*12)<.05,JSON.stringify(start))
      const stopped=await travel(12,true)
      assert.ok(Math.abs(stopped.z)>roadsideFenceZ+.39&&Math.abs(stopped.z)<11,JSON.stringify(stopped))
      console.log('actual collision at gate-to-railing junction:',sign,side,stopped)
      await page.close()
    }
    // Both tunnels remain usable beneath the street and the new fence line.
    for(const cross of crossings){
      const z=-roadsideFenceZ-1.25
      const {page,position,travel}=await launch({x:axisAt(cross,z),z,y:-depth,heading:Math.PI})
      const start=await position()
      assert.ok(Math.abs(start.y+depth)<.01)
      const after=await travel(8)
      assert.ok(after.z>-roadsideFenceZ+.15&&Math.abs(after.y+depth)<.01,JSON.stringify(after))
      console.log('actual underground passage beneath street:',cross.name,after)
      await page.close()
    }
  }
  assert.deepEqual(errors,[])
  console.log('Gate alignment browser regression passed')
}finally{await browser.close()}
