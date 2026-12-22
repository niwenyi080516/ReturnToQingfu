import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
const target=process.env.QINGFU_CAPTURES
if(target)mkdirSync(target,{recursive:true})
const chrome=process.env.QINGFU_CHROMIUM
const browser=await chromium.launch({
 ...(chrome?{executablePath:chrome}:{channel:'chrome'}),
 headless:true,args:['--enable-unsafe-swiftshader',...(chrome?['--no-zygote','--in-process-gpu','--use-angle=swiftshader','--disable-dev-shm-usage']:[])]
})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1120,height:630},reducedMotion:'reduce'})
 page.setDefaultTimeout(180000)
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
 await page.addInitScript(()=>{
   localStorage.setItem('qingfu-v1-settings',JSON.stringify({quality:2,volume:0}))
   let pending=null,t
   window.requestAnimationFrame=fn=>{pending=fn;return 1}
   window.tick=()=>{t??=performance.now();const next=pending;pending=null;next?.(t+=160)}
 })
 await page.goto((process.env.QINGFU_TEST_URL||pathToFileURL('dist/index.html').href),{timeout:180000})
 await page.waitForFunction(()=>document.querySelector('#game').dataset.campusPolish,undefined,{polling:100,timeout:180000})
 const tick=()=>page.evaluate(()=>window.tick())
 const click=s=>page.locator(s).evaluate(e=>e.click())
 const snap=async n=>{if(target)await page.screenshot({path:target+'/'+n+'.png',timeout:180000});console.log('captured '+n)}
 const stats=JSON.parse(await page.locator('#game').getAttribute('data-campus-polish'))
 assert.ok(stats.cinematicPines>8,JSON.stringify(stats))
 console.log('assets ready',stats,'HDR',await page.locator('#game').evaluate(el=>el.dataset.filmHDR))
 await tick()
 assert.equal(await page.locator('#loading').isVisible(),false)
 // The actual dataset name contains a hyphen before the HDR acronym.
 assert.equal(await page.locator('#game').evaluate(el=>el.dataset.filmHDR),'true')
 await snap('film-home')
 await click('#tour')
 await tick();await snap('film-aerial')
 await click('#next');await tick();await snap('film-motto')
 for(let i=1;i<4;i++)await click('#next')
 await tick();await snap('film-yellow-path')
 if(target){
   const [download]=await Promise.all([page.waitForEvent('download',{timeout:180000}),click('#still')])
   assert.match(download.suggestedFilename(),/\.png$/)
   await download.saveAs(target+'/film-yellow-path-photo.png')
 }
 await click('#next');await click('#next')
 await tick();await snap('film-water')
 // Jump directly to blue roofs using the public previous/next tour controls.
 for(let i=6;i<22;i++)await click('#next')
 await tick();await snap('film-roofs')
 // Final blue-hour sequence via the existing tour buttons.
 for(let i=22;i<29;i++)await click('#next')
 await tick();await snap('film-dusk')
 assert.deepEqual(errors,[])
 console.log('cinema shots: HDR render, six tour locations, no WebGL errors')
}finally{await browser.close()}
