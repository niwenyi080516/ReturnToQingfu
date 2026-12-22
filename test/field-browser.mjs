import { releaseVersion } from './release-version.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
import { fieldRise, groundLevel, flagCourt } from '../src/layout.ts'
const chrome=process.env.QINGFU_CHROMIUM,out=process.env.QINGFU_CAPTURES
if(out)mkdirSync(out,{recursive:true})
const browser=await chromium.launch({...(chrome?{executablePath:chrome}:{channel:'chrome'}),headless:true,args:['--enable-unsafe-swiftshader',...(chrome?['--no-zygote','--in-process-gpu','--use-angle=swiftshader','--disable-dev-shm-usage']:[])]})
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:840,height:472},reducedMotion:'reduce'})
  page.setDefaultTimeout(180000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'||/使用内置中庭模型|题字贴图加载失败/.test(m.text()))errors.push(m.text())})
  const start={x:-76.8,z:-85.25,y:groundLevel(-76.8,-85.25),heading:-Math.PI/2,pitch:0}
  await page.addInitScript(p=>{
    localStorage.setItem('qingfu-v1-settings',JSON.stringify({quality:0,volume:0,third:false,fov:64,light:0}))
    localStorage.setItem('qingfu-v1-position-layout',JSON.stringify(p))
    let pending=null,t
    window.requestAnimationFrame=fn=>{pending=fn;return 1}
    window.tick=(n=1)=>{t??=performance.now();for(let i=0;i<n;i++){const next=pending;pending=null;next?.(t+=160)}}
  },start)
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
  const initial=await position()
  assert.ok(Math.abs(initial.x-start.x)<.01&&Math.abs(initial.y-start.y)<.01)
  await page.keyboard.down('Shift');await page.keyboard.down('w');await tick(11);await page.keyboard.up('w');await page.keyboard.up('Shift')
  const atop=await position()
  assert.ok(atop.x<-82.1&&Math.abs(atop.y-fieldRise)<.02,JSON.stringify(atop))
  console.log('Actual game: ascended from',initial,'to',atop)
  if(out)await page.screenshot({path:out+'/live-stair-top.png',timeout:180000})
  await page.keyboard.down('s');await tick(25);await page.keyboard.up('s');await tick(5)
  const below=await position()
  assert.ok(below.x>-77.8&&Math.abs(below.y-groundLevel(below.x,below.z))<.04,JSON.stringify(below))
  console.log('Actual game: walked down to',below)
  await click('#mapBtn')
  await page.locator('.mapSearch').fill(flagCourt.name)
  assert.equal(await page.locator('.sites button:visible').count(),1)
  await click('.sites button[aria-label="'+flagCourt.name+'"]');await tick()
  assert.equal(await page.locator('#loc').textContent(),flagCourt.name)
  const flag=await position()
  assert.ok(Math.abs(flag.x-(flagCourt.x+flagCourt.w/2+2.2))<.01&&Math.abs(flag.y-fieldRise)<.02,JSON.stringify(flag))
  if(out)await page.screenshot({path:out+'/live-flag-map-destination.png',timeout:180000})
  console.log('Actual game: relocated map destination and elevation',flag)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
