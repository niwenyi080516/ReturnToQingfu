import { releaseVersion } from './release-version.mjs'
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const path=process.env.QINGFU_CAPTURES
if(path)mkdirSync(path,{recursive:true})
const chrome=process.env.QINGFU_CHROMIUM
const browser=await chromium.launch({
 ...(chrome?{executablePath:chrome}:{channel:'chrome'}),
 headless:true,args:['--enable-unsafe-swiftshader',...(chrome?['--no-zygote','--in-process-gpu','--use-angle=swiftshader','--disable-dev-shm-usage']:[])]
})
const errors=[]
const url=(process.env.QINGFU_TEST_URL||pathToFileURL('dist/index.html').href)
async function launch(mobile){
 const page=await browser.newPage({viewport:mobile?{width:390,height:700}:{width:1280,height:720},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1,reducedMotion:'reduce'})
 page.setDefaultTimeout(150000)
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
 await page.addInitScript(mobile=>{
   localStorage.setItem('qingfu-v1-settings',JSON.stringify({quality:mobile?0:1,volume:0}))
   // Advance animation only around actual UI events and visual assertions.
   // This avoids saturating the software GPU with discarded idle frames.
   let pending=null,t
   window.requestAnimationFrame=fn=>{pending=fn;return 1}
   window.tick=()=>{t??=performance.now();const next=pending;pending=null;next?.(t+=160)}
 },mobile)
 await page.goto(url,{timeout:150000})
 await page.waitForFunction(()=>document.querySelector('#game').dataset.campusPolish,undefined,{polling:100,timeout:150000})
 const tick=()=>page.evaluate(()=>window.tick())
 const click=selector=>page.locator(selector).evaluate(e=>e.click())
 const snap=async name=>{if(path)await page.screenshot({path:path+'/'+name+'.png',timeout:150000})}
 const reply=label=>page.locator('#replies button').filter({hasText:label}).first().evaluate(e=>e.click())
 const stats=JSON.parse(await page.locator('#game').getAttribute('data-campus-polish'))
 assert.ok(stats.crownCells>10 && stats.shrubCells>10 && stats.seasonLeaves>1200)
 await tick()
 assert.equal(await page.locator('#loading').isVisible(),false)
 assert.equal(await page.locator('#home footer span').first().textContent(),releaseVersion)
 await snap(mobile?'mobile-home':'final-home')
 console.log('scene ready',mobile?'mobile':'desktop',stats)
 return {page,tick,click,snap,reply}
}
async function checkMap(page,click,snap,name){
 await click('#mapBtn')
 const dots=await page.locator('.map button').evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return {name:n.title,x:b.left,y:b.top,w:b.width,h:b.height}}))
 assert.equal(dots.length,38)
 for(const [i,a]of dots.entries())for(const b of dots.slice(i+1)){
   assert.ok(Math.abs(a.x-b.x)>=Math.min(a.w,b.w)-.5 || Math.abs(a.y-b.y)>=Math.min(a.h,b.h)-.5,'marker overlap '+a.name+' '+b.name)
 }
 await page.locator('.mapSearch').fill('王志楠')
 assert.equal(await page.locator('.sites button:visible').count(),1)
 assert.equal(await page.locator('.sites button:visible').getAttribute('aria-label'),'王志楠')
 await snap(name)
 await page.locator('.mapSearch').fill('ZZZ')
 assert.equal(await page.locator('.mapEmpty').isVisible(),true)
 await page.locator('.mapSearch').fill('')
}
try {
  if(!process.env.QINGFU_ONLY_MOBILE){
    const {page,tick,click,snap,reply}=await launch(false)
    await click('#tour')
    for(let i=0;i<4;i++)await click('#next')
    await tick();await snap('final-path')
    console.log('path captured')
    await click('#endTour');await click('#start');await tick()
    await checkMap(page,click,snap,'final-map-search')
    await click('.sites button[aria-label="王志楠"]')
    await tick()
    await page.keyboard.press('e');await tick();await snap('final-dialogue')
    assert.match(await page.locator('#line').textContent(),/王志楠/)
    await reply('聊点别的。')
    for(const [label,phrase]of [['去黄砖路',/树影/],['下雨时',/南区连廊/],['操场上',/跑道外圈/],['下次回来',/校训石旁等/]]){
      await reply(label)
      assert.match(await page.locator('#line').textContent(),phrase)
      await reply('聊点别的。')
    }
    await reply('给你俩拍张合影吧。');await tick();await snap('final-pair')
    const saveButton=await page.locator('#replies button').filter({hasText:'保存合影'}).boundingBox();assert.ok(saveButton)
    const [photo]=await Promise.all([page.waitForEvent('download',{timeout:150000}),page.mouse.click(saveButton.x+saveButton.width/2,saveButton.y+saveButton.height/2)])
    assert.match(photo.suggestedFilename(),/\.png$/)
    if(path)await photo.saveAs(path+'/final-schoolmates.png')
    await reply('继续聊天');assert.match(await page.locator('#line').textContent(),/回来了/)
    await page.keyboard.press('Escape');await tick()
    await click('#mapBtn');await click('.sites button[aria-label="倪文一"]');await tick()
    await page.keyboard.press('e')
    assert.match(await page.locator('#line').textContent(),/倪文一/)
    await reply('邀请倪文一同行');await tick()
    assert.match(await page.locator('#buddyBtn').textContent(),/同行中/)
    console.log('desktop: search, four topics, PNG pair, Ni interaction and invite PASS')
    await page.close()
  }
  if(!process.env.QINGFU_ONLY_DESKTOP){
    const {page,tick,click,snap,reply}=await launch(true)
    assert.equal(await page.locator('body.rotated').count(),1)
    await click('#start');await tick()
    await checkMap(page,click,snap,'mobile-map-search')
    await click('.sites button[aria-label="王志楠"]');await tick()
    assert.equal(await page.locator('#actBtn').isVisible(),true)
    await click('#actBtn');assert.match(await page.locator('#line').textContent(),/王志楠/)
    await reply('聊点别的。');await reply('下雨时');assert.match(await page.locator('#line').textContent(),/连廊/)
    await tick();await snap('mobile-dialogue')
    console.log('rotated phone: mapping, search, tap interaction PASS')
    await page.close()
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
