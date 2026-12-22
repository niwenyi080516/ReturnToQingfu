import {mkdirSync} from 'node:fs'
const out=process.env.QINGFU_CAPTURES
if (out) mkdirSync(out,{recursive:true})
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  ...(process.env.QINGFU_CHROMIUM ? {executablePath: process.env.QINGFU_CHROMIUM} : {channel: 'chrome'}),
  headless: true,
  args: ['--enable-unsafe-swiftshader', ...(process.env.QINGFU_CHROMIUM
    ? ['--no-zygote','--single-process','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist'] : [])],
})
const errors = []
const target = process.argv[2] || 'dist/index.html'
const url = /^https?:\/\//.test(target) ? target : pathToFileURL(target).href
try {

const cases = [[752,426,true],[1280,720,false],[390,700,true]]
for (const [width,height,phone] of cases.filter(([w]) => !process.env.QINGFU_TEST_WIDTH || w === +process.env.QINGFU_TEST_WIDTH)) {
 const page=await browser.newPage({viewport:{width,height},hasTouch:phone,isMobile:phone,deviceScaleFactor:1})
 page.setDefaultTimeout(65000)
 if (process.env.QINGFU_LOW_GPU) await page.addInitScript(() => {
   localStorage.setItem('qingfu-v1-settings', JSON.stringify({quality:0}))
   const next = window.requestAnimationFrame.bind(window)
   window.requestAnimationFrame = callback => setTimeout(() => next(callback), 180)
 })
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}})
 const shot=async name=>{if(!out) return;await page.waitForTimeout(520);await page.screenshot({path:out+'/'+name+width+'.jpg',quality:95})}
 const click=async s=>phone?page.tap(s):page.click(s)
 await page.goto(url)
 await page.waitForSelector('#loading',{state:'hidden'})
 console.log(width,'scene ready')
 await click('#start')
 await page.waitForSelector('#hud')
 assert.equal(await page.locator('#actBtn').isVisible(),false)
 if(phone)await click('#mapBtn')
 else await page.keyboard.press('m')
 await page.waitForSelector('.map button')
 const dots=await page.locator('.map button').evaluateAll(nn=>nn.map(n=>{const a=n.getBoundingClientRect();return [n.title,a.x,a.y,a.width,a.height]}))
 for(const [i,a] of dots.entries())for(const b of dots.slice(i+1)){
 if(Math.abs(a[1]-b[1])<a[3]&&Math.abs(a[2]-b[2])<a[4])assert.fail('overlap '+a[0]+b[0])
 }
 assert.equal(dots.length,37)
 await click('.sites button[aria-label="倪文一"]')
 await page.waitForSelector('#nameTag')
 await shot('plaza')
 if(phone)await click('#actBtn')
 else await page.keyboard.press('e')
 await page.waitForSelector('#talk')
 await shot('talk')
 assert.match(await page.textContent('#line'),/我是倪文一/)
 if(phone)await click('#replies button:nth-child(2)')
 else await page.keyboard.press('1')
 assert.match(await page.textContent('#line'),phone?/快门/:/篮球场/)
 await click('#replies button')
 assert.match(await page.textContent('#line'),/篮筐/)
 if(phone)await click('#replies button:last-child')
 else await page.keyboard.press('Escape')
 await page.waitForSelector('#hud')
 if(phone)await click('#actBtn')
 else await page.keyboard.press('e')
 await page.waitForSelector('#talk')
 assert.match(await page.textContent('#line'),/又碰到/)
 await click('#replies button:last-child')
 await page.waitForSelector('#hud')
 if (phone) await click('#mapBtn')
 else await page.keyboard.press('m')
 await click('.sites button[aria-label="王志楠"]')
 await page.waitForSelector('#wangTag')
 await page.waitForFunction(()=>document.querySelector('#actBtn').textContent==='和王志楠对话')
 await shot('wangPlaza')
 const interact=()=>phone?click('#actBtn'):page.keyboard.press('e')
 const choose=n=>phone?click('#replies button:nth-child('+n+')'):page.keyboard.press(String(n))
 await interact()
 await page.waitForSelector('#talk')
 assert.equal(await page.textContent('#speaker'),'王志楠')
 assert.match(await page.textContent('#line'),/我是王志楠/)
 await shot('wangTalk')
 const option = label => {
   const button = page.locator('#replies button').filter({hasText:label}).first()
   return phone ? button.tap() : button.click()
 }
 await choose(1)
 assert.match(await page.textContent('#line'),/传一下/)
 await choose(1)
 assert.match(await page.textContent('#line'),/书包/)
 await option('聊点别的')
 for (const [label,snippet] of [
   ['去黄砖路', /树影/], ['下雨时', /南区连廊/], ['操场上', /跑道外圈/], ['下次回来', /校训石旁等/],
 ]) {
   await option(label)
   assert.match(await page.textContent('#line'),snippet)
   await option('聊点别的')
 }
 await option('给你俩拍张合影吧')
 await page.waitForSelector('#talk.pair')
 await shot('pair')
 if(!phone){
   const [download]=await Promise.all([page.waitForEvent('download'),choose(1)])
   assert.match(download.suggestedFilename(),/\.png$/)
   if(out) await download.saveAs(out+'/schoolmates.png')
   if(process.env.QINGFU_PHOTO_PATH) await download.saveAs(process.env.QINGFU_PHOTO_PATH)
 }
 await choose(2)
 assert.match(await page.textContent('#line'),/回来了/)
 await option('回头见')
 await page.waitForSelector('#hud')
 await interact()
 await page.waitForSelector('#talk')
 assert.match(await page.textContent('#line'),/回来了/)
 await option('给你俩拍张合影吧')
 await page.waitForSelector('#talk.pair')
 await choose(3)
 await page.waitForSelector('#hud')
 if (!phone){
   await page.keyboard.down('s')
   await page.waitForFunction(()=>!document.querySelector('#tip').textContent)
   await page.keyboard.up('s')
   await page.keyboard.press('e')
   assert.equal(await page.isVisible('#talk'),false)
 }
 console.log(width,'OK',errors)
 await page.close()
}
assert.deepEqual(errors,[])
} finally {await browser.close()}
