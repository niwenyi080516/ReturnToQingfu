import { releaseVersion } from './release-version.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
const out=process.env.QINGFU_CAPTURES
if(out)mkdirSync(out,{recursive:true})
const chrome=process.env.QINGFU_CHROMIUM
const browser=await chromium.launch({
 ...(chrome?{executablePath:chrome}:{channel:'chrome'}),
 headless:true,args:['--enable-unsafe-swiftshader',...(chrome?['--no-zygote','--in-process-gpu','--use-angle=swiftshader','--disable-dev-shm-usage']:[])]
})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:936,height:526},reducedMotion:'reduce'})
 page.setDefaultTimeout(180000)
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 page.on('console',m=>{
   if(m.type()==='error'||/未加载饰面样板|未加载植被细节|未加载针叶树模型|使用内置中庭模型/.test(m.text())){
     console.error(m.text());errors.push(m.text())
   }
 })
 await page.addInitScript(()=>{
   localStorage.setItem('qingfu-v1-settings',JSON.stringify({quality:0,volume:0}))
   let pending=null,t
   window.requestAnimationFrame=fn=>{pending=fn;return 1}
   window.tick=(n=1)=>{t??=performance.now();for(let i=0;i<n;i++){const next=pending;pending=null;next?.(t+=160)}}
 })
 await page.goto((process.env.QINGFU_TEST_URL||pathToFileURL('dist/index.html').href),{timeout:180000})
 await page.waitForFunction(()=>document.querySelector('#game').dataset.campusPolish,undefined,{polling:100,timeout:180000})
 const tick=(n=1)=>page.evaluate(n=>window.tick(n),n)
 const click=s=>page.locator(s).evaluate(e=>e.click())
 const button=name=>page.getByRole('button',{name,exact:true}).evaluate(e=>e.click())
 const snap=async n=>{if(out)await page.screenshot({path:out+'/'+n+'.png',timeout:180000})}
 const stats=JSON.parse(await page.locator('#game').getAttribute('data-campus-polish'))
 assert.ok(stats.cinematicPines===12&&stats.crownCells>10&&stats.seasonLeaves>1200)
 await tick()
 assert.equal(await page.locator('#loading').isVisible(),false)
 assert.equal(await page.locator('#home footer span').first().textContent(),releaseVersion)
 console.log('loaded both model libraries',stats)
 await click('#start');await tick()
 // Save to obtain the genuine Walker position at each stage rather than
 // asserting synthetic animation values or modifying physics in the test.
 async function position(){
   await page.keyboard.press('Escape')
   await button('保存位置')
   const position=await page.evaluate(()=>JSON.parse(localStorage.getItem('qingfu-v1-position-layout')))
   assert.ok(position && Number.isFinite(position.x)&&Number.isFinite(position.z))
   await button('继续探索')
   return position
 }
 await page.keyboard.press('v');await tick(2)
 assert.equal(await page.locator('#mode').textContent(),'第一人称')
 await page.keyboard.press('v');await tick(2)
 assert.equal(await page.locator('#mode').textContent(),'第三人称')
 await page.keyboard.press('c');await tick(2)
 assert.equal(await page.locator('#mode').textContent(),'蹲下')
 await page.keyboard.press('c');await tick(2)
 const start=await position()
 await page.keyboard.down('w');await tick(5);await page.keyboard.up('w')
 const walked=await position()
 assert.ok(walked.z<start.z-.3)
 await page.keyboard.down('Shift');await page.keyboard.down('w');await tick(5);await page.keyboard.up('w');await page.keyboard.up('Shift')
 const ran=await position()
 assert.ok(ran.z<walked.z-.5)
 await page.keyboard.press('Space');await tick(3);await snap('jump');await tick(12)
 const landed=await position()
 assert.ok(Math.abs(landed.y-walked.y)<.04)
 console.log('walk/run/jump/land and real save verified',start,walked,ran,landed)
 await click('#mapBtn');await click('.sites button[aria-label="北区长椅"]');await tick()
 await page.keyboard.press('e');await tick(3);assert.equal(await page.locator('#mode').textContent(),'就座')
 await page.keyboard.press('e');await tick(3);assert.equal(await page.locator('#mode').textContent(),'第三人称')
 await click('#mapBtn')
 await page.locator('.mapSearch').fill('王志楠')
 assert.equal(await page.locator('.sites button:visible').count(),1)
 await click('.sites button[aria-label="王志楠"]');await tick()
 await page.keyboard.press('e')
 assert.match(await page.locator('#line').textContent(),/王志楠/)
 const reply=label=>page.locator('#replies button').filter({hasText:label}).first().evaluate(e=>e.click())
 await reply('聊点别的。')
 for(const [label,phrase]of [['去黄砖路',/树影/],['下雨时',/南区连廊/],['操场上',/跑道外圈/],['下次回来',/校训石旁等/]]){
   await reply(label);assert.match(await page.locator('#line').textContent(),phrase);await reply('聊点别的。')
 }
 await reply('给你俩拍张合影吧。');await tick()
 const saveButton=await page.locator('#replies button').filter({hasText:'保存合影'}).boundingBox();assert.ok(saveButton)
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:180000}),page.mouse.click(saveButton.x+saveButton.width/2,saveButton.y+saveButton.height/2)])
 assert.match(download.suggestedFilename(),/\.png$/)
 if(out)await download.saveAs(out+'/classmates.png')
 await reply('继续聊天');await page.keyboard.press('Escape');await tick()
 await click('#mapBtn');await click('.sites button[aria-label="倪文一"]');await tick()
 await page.keyboard.press('e');assert.match(await page.locator('#line').textContent(),/倪文一/)
 await reply('邀请倪文一同行');await tick()
 assert.match(await page.locator('#buddyBtn').textContent(),/同行中/)
 await tick(4);await page.keyboard.press('e')
 await reply('击个掌！');await tick(4)
 assert.ok(!(await page.locator('#talk').isVisible()))
 assert.match(await page.locator('#toast').textContent(),/击掌/)
 assert.deepEqual(errors,[])
 console.log('integrated desktop PASS: camera switch, crouch, movement, sit/stand, NPC four branches, actual PNG, companion invite and high-five; no asset or WebGL errors')
}finally{await browser.close()}
