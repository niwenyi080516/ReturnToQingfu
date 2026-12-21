import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'

const browser=await chromium.launch({
 ...(process.env.QINGFU_CHROME ? {executablePath:process.env.QINGFU_CHROME} : {channel:'chrome'}),
 args:['--enable-unsafe-swiftshader',...(process.env.QINGFU_CHROME ? ['--no-sandbox','--use-angle=swiftshader'] : [])],
})
try {
 const page=await browser.newPage({viewport:{width:440,height:265},hasTouch:true,isMobile:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(()=>{
   localStorage.setItem('qingfu-v1-settings',JSON.stringify({quality:0,volume:0}))
   let pending=null
   window.requestAnimationFrame=fn=>{pending=fn;return 1}
   let t
   window.tick=(n=1)=>{t??=performance.now();for(let i=0;i<n;i++){const next=pending;pending=null;next?.(t+=100)}}
 })
 await page.goto(pathToFileURL('dist/index.html').href)
 const click=s=>page.locator(s).evaluate(e=>e.click())
 const reply=name=>page.locator('#replies').getByRole('button',{name:new RegExp(name)}).evaluate(e=>e.click())
 const tick=(n=1)=>page.evaluate(n=>window.tick(n),n)
 await page.waitForFunction(()=>document.querySelector('#game').dataset.lawnGeometry,undefined,{polling:50,timeout:120000})
 await tick()
 assert.equal(await page.locator('#loading').isVisible(),false)
 await click('#start')
 await tick()
 assert.equal(await page.locator('#actBtn').isVisible(),false)
 await click('#mapBtn')
 await click('.sites button[aria-label="倪文一"]')
 await tick()
 await click('#actBtn')
 assert.match(await page.locator('#line').textContent(),/我是倪文一/)
 await reply('邀请倪文一同行')
 await tick()
 assert.match(await page.locator('#buddyBtn').textContent(),/同行中/)
 await click('#actBtn')
 await reply('校训石留念')
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('qingfu-v1-companion-stamps'))),['motto'])
 await tick()
 await click('#buddyBtn')
 assert.match(await page.locator('#journalStatus').textContent(),/1\/5/)
 await page.getByRole('button',{name:'标记 · 黄砖林荫路',exact:true}).evaluate(e=>e.click())
 await tick()
 assert.match(await page.locator('#buddyBtn').textContent(),/黄砖林荫路/)
 await click('#mapBtn')
 const before=await page.locator('.buddyMapPin').getAttribute('style')
 assert.equal(await page.locator('.buddyMapGoal').count(),1)
 await click('#close')
 await page.keyboard.down('s')
 await tick(21)
 await page.keyboard.up('s')
 await tick(2)
 await click('#mapBtn')
 const after=await page.locator('.buddyMapPin').getAttribute('style')
 assert.notEqual(after,before)
 await click('#close')
 await tick()
 await click('#buddyBtn')
 await page.getByRole('button',{name:'让他原地等我',exact:true}).evaluate(e=>e.click())
 await tick()
 assert.match(await page.locator('#buddyBtn').textContent(),/等候/)
 await click('#mapBtn')
 const waiting=await page.locator('.buddyMapPin').getAttribute('style')
 await click('#close')
 await page.keyboard.down('s')
 await tick(7)
 await page.keyboard.up('s')
 await click('#mapBtn')
 assert.equal(await page.locator('.buddyMapPin').getAttribute('style'),waiting)
 await click('.sites button[aria-label="南区广场"]')
 await tick()
 assert.equal(await page.locator('#buddyBtn').isVisible(),false)
 assert.deepEqual(errors,[])
 console.log('Production WebGL: invite, trail, stamp, journal, destination, wait, teleport verified')
}finally{await browser.close()}
