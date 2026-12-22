import { releaseVersion } from './release-version.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
import { northWestGate as gate,northRearGate as rear,groundLevel,landmarks } from '../src/layout.ts'
const chrome=process.env.QINGFU_CHROMIUM,out=process.env.QINGFU_CAPTURES
if(out)mkdirSync(out,{recursive:true})
const browser=await chromium.launch({...(chrome?{executablePath:chrome}:{channel:'chrome'}),headless:true,args:['--enable-unsafe-swiftshader',...(chrome?['--no-zygote','--in-process-gpu','--use-angle=swiftshader','--disable-dev-shm-usage']:[])]})
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:840,height:472},reducedMotion:'reduce'})
  page.setDefaultTimeout(180000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'||/使用内置中庭模型|题字贴图加载失败/.test(m.text()))errors.push(m.text())})
  const x=gate.laneCenters[0],z=-13.5
  await page.addInitScript(p=>{
    localStorage.setItem('qingfu-v1-settings',JSON.stringify({quality:0,volume:0,third:false,fov:64,light:0}))
    localStorage.setItem('qingfu-v1-position-layout',JSON.stringify(p))
    let pending=null,t
    window.requestAnimationFrame=fn=>{pending=fn;return 1}
    window.tick=(n=1)=>{t??=performance.now();for(let i=0;i<n;i++){const next=pending;pending=null;next?.(t+=160)}}
  },{x,z,y:groundLevel(x,z),heading:Math.PI,pitch:0})
  await page.goto(pathToFileURL('dist/index.html').href,{timeout:180000})
  await page.waitForFunction(()=>document.querySelector('#game').dataset.campusPolish,undefined,{polling:100,timeout:180000})
  assert.equal(await page.locator('#home footer span').first().textContent(),releaseVersion)
  const tick=(n=1)=>page.evaluate(n=>window.tick(n),n)
  const click=s=>page.locator(s).evaluate(e=>e.click())
  await click('#start');await tick()
  async function position(){
    await page.keyboard.press('Escape')
    await page.getByRole('button',{name:'保存位置',exact:true}).evaluate(e=>e.click())
    const p=await page.evaluate(()=>JSON.parse(localStorage.getItem('qingfu-v1-position-layout')))
    await page.getByRole('button',{name:'继续探索',exact:true}).evaluate(e=>e.click())
    return p
  }
  async function go(key,frames,run=false){
    if(run)await page.keyboard.down('Shift')
    await page.keyboard.down(key);await tick(frames);await page.keyboard.up(key)
    if(run)await page.keyboard.up('Shift')
  }
  const initial=await position()
  assert.ok(Math.abs(initial.x-x)<.01&&Math.abs(initial.z-z)<.01,JSON.stringify(initial))
  await go('w',11)
  assert.match(await page.locator('#toast').textContent(),/校园卡感应成功/)
  if(out)await page.screenshot({path:out+'/live-rfid.png',timeout:180000})
  await go('w',13)
  const cardPassed=await position()
  assert.ok(cardPassed.z>-8.3&&Math.abs(cardPassed.x-x)<.05,JSON.stringify(cardPassed))
  console.log('Actual UI campus card sensed and walked out',cardPassed)
  await click('#mapBtn')
  const dots=await page.locator('.map button').evaluateAll(n=>n.map(e=>{const b=e.getBoundingClientRect();return {name:e.title,x:b.x,y:b.y,w:b.width,h:b.height}}))
  assert.equal(dots.length,landmarks.length)
  for(const [i,a]of dots.entries())for(const b of dots.slice(i+1))
    assert.ok(Math.abs(a.x-b.x)>=Math.min(a.w,b.w)-.5||Math.abs(a.y-b.y)>=Math.min(a.h,b.h)-.5,'marker overlap '+a.name+'/'+b.name)
  await page.locator('.mapSearch').fill(rear.name)
  assert.equal(await page.locator('.sites button:visible').count(),1)
  await click('.sites button[aria-label="'+rear.name+'"]');await tick()
  const before=await position()
  assert.ok(Math.abs(before.x-rear.x)<.01&&before.z<rear.roadZ,JSON.stringify(before))
  await go('w',13,true)
  const outside=await position()
  assert.ok(outside.z<rear.z-1,JSON.stringify(outside))
  console.log('Actual UI rear gate outside',outside)
  if(out)await page.screenshot({path:out+'/live-rear-outside.png',timeout:180000})
  await go('s',20)
  const inside=await position()
  assert.ok(inside.z>rear.z+.75,JSON.stringify(inside))
  console.log('Actual UI rear gate reentered',inside)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
