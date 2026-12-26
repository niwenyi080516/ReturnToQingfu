import { releaseVersion } from './release-version.mjs'
import { southCourt, southMouth, yardGrade, landmarks } from '../src/layout.ts'
import { mouth } from '../src/crossings.ts'
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  ...(process.env.QINGFU_CHROME ? { executablePath: process.env.QINGFU_CHROME } : { channel: 'chrome' }),
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
const target = process.argv[2] || 'dist/index.html'
const url = /^https?:\/\//.test(target) ? target : pathToFileURL(target).href
async function launch(mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 880, height: 560 },
    hasTouch: mobile,
    isMobile: mobile,
  })
  page.setDefaultTimeout(Number(process.env.QINGFU_ACTION_TIMEOUT || 18000))
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('题字贴图加载失败')) errors.push(m.text())
  })
  await page.goto(url)
  // Compiling the first frame on software WebGL can exceed the interaction timeout.
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
  assert.equal(await page.locator('#game').getAttribute('data-court'), 'blender')
  assert.equal(await page.locator('#home footer span').first().innerText(), releaseVersion)
  const detail = JSON.parse(await page.locator('#game').getAttribute('data-site-detail'))
  assert.ok(detail.north > 100 && detail.south > 100 && detail.total === detail.north + detail.south)
  const planting = JSON.parse(await page.locator('#game').getAttribute('data-blender-planting'))
  assert.ok(planting.north > 40 && planting.south > 40 && planting.crowns > 1000)
  const lawns=JSON.parse(await page.locator('#game').getAttribute('data-lawn-geometry'))
  assert.ok(lawns.beds>65 && lawns.north>2000 && lawns.south>2000)
  assert.ok(lawns.openNorth>5000 && lawns.openSouth>5000)
  const edges=JSON.parse(await page.locator('#game').getAttribute('data-ground-edges'))
  assert.ok(edges.north>500 && edges.south>500 && edges.road>200 && edges.bed>200 && edges.flush>10)
  return page
}
try {
  const page = await launch(false)
  const click = (text) => page.getByRole('button', { name: text, exact: true }).click()
  const key = (k) => page.keyboard.press(k)
  const wait = (text) => page.locator('#mode').getByText(text, { exact: true }).waitFor()
  if (process.env.SHOTS) {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.waitForTimeout(850)
    await page.screenshot({ path: '../cover.jpg', quality: 93 })
    await page.setViewportSize({ width: 880, height: 560 })
  }
  await click('光影漫游')
  await page.locator('#shotName').getByText('双区晨光').waitFor()
  await key('Space')
  await key('ArrowLeft')
  await page.locator('#shotName').getByText('华灯初上').waitFor()
  for (const name of [
    '双区灯火',
    '雨后广场',
    '向阳',
    '断臂维纳斯',
    '北区田径器械区',
    '穿过拱廊',
    '蓝顶庭院',
    '跑道尽头',
    '南区缓坡',
    '陇原长廊',
    '广场下行',
    '后院直路',
    '海棠庭院',
    '海棠映窗',
    '临街校道',
    '体育馆花径',
    '北场国旗',
    '南场斜阳',
    '广场石阶',
    '后院登场',
    '蔷薇花篱',
    '沿街向东',
    '水院小桥',
    '孔子像',
    '黄砖林荫路',
    '附中老校门',
    '校门回望',
    '守正出新',
    '双区晨光',
  ]) {
    await key('ArrowLeft')
    await page.locator('#shotName').getByText(name).waitFor()
  }
  await key('Escape')
  assert.equal(await page.evaluate(() => localStorage.getItem('qingfu-v1-position-layout')), null)
  await click('游戏设置')
  await page.selectOption('[data-pref="light"]', '3')
  for (const value of ['1', '2', '0']) {
    await page.selectOption('[data-pref="quality"]', value)
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  }
  assert.equal(await page.locator('[data-pref="light"]').inputValue(), '3')
  await page.selectOption('[data-pref="light"]', '2')
  await click('操作与按键')
  await page.locator('.bind').first().click()
  await key('i')
  await click('关闭')
  await click('进入校园')
  await wait('第三人称')
  await page.keyboard.down('i')
  await page.waitForTimeout(1100)
  await page.keyboard.up('i')
  await key('Escape')
  await click('保存位置')
  const position = await page.evaluate(() => JSON.parse(localStorage.getItem('qingfu-v1-position-layout')))
  assert(position.z < -33)
  console.log('移动、改键、暂停、保存', position)
  await click('继续探索')
  await key('v')
  await wait('第一人称')
  await key('c')
  await wait('蹲下')
  await key('c')
  await key('b')
  await wait('自由航拍')
  await key('b')
  await wait('自由航拍')
  await key('f')
  await key('m')
  const markers = await page.locator('.map button').evaluateAll((nodes) =>
    nodes.map((n) => {
      const a = n.getBoundingClientRect()
      return { x: a.left, y: a.top, width: a.width, height: a.height }
    }),
  )
  assert.equal(markers.length, landmarks.length)
  for (const [i, a] of markers.entries())
    for (const b of markers.slice(i + 1))
      assert(
        Math.abs(a.x - b.x) >= a.width || Math.abs(a.y - b.y) >= a.height,
        'Map marker overlap at ' + (i + 1),
      )
  await click('附中老校门')
  await page.locator('#loc').getByText('附中老校门').waitFor()
  await key('m')
  for (const site of [
    '西地下通道',
    '东地下通道',
    '西楼海棠庭院',
    '临街校道',
    '体育馆前路',
    '北区升旗台',
    '南区后院石阶',
    '南区广场石阶',
    '临街蔷薇',
    '北区北侧小门',
    '北区食堂',
    '南区食堂',
    '南区东通道',
    '北区西通道',
    '西水院',
    '东水院',
    '孔子像',
    '黄砖林荫路',
    '断臂维纳斯',
    '北区田径器械区',
    '北区网球场',
  ]) {
    await click(site)
    await page.locator('#loc').getByText(site).waitFor()
    if (site !== '北区网球场') await key('m')
  }
  await key('m')
  await click('北区长椅')
  await key('e')
  await wait('就座')
  await key('e')
  await wait('第一人称')
  await key('v')
  await key('h')
  await page.waitForSelector('#hud', { state: 'hidden' })
  await key('h')
  await page.waitForSelector('#hud')
  const download = page.waitForEvent('download')
  await key('p')
  assert.match((await download).suggestedFilename(), /png$/)
  await key('Escape')
  await click('返回主菜单')
  await page.reload()
  await click('继续探索')
  await page.waitForSelector('#tip:not(:empty)')
  console.log('视角、蹲下、航拍、传送、就座、截图、刷新续玩通过')
  await key('m')
  await click('南区东通道')
  await page.keyboard.down('Shift')
  await page.keyboard.down('i')
  await page.waitForTimeout(4700)
  await page.keyboard.up('i')
  await page.keyboard.up('Shift')
  await key('Escape')
  await click('保存位置')
  const landing = await page.evaluate(() => JSON.parse(localStorage.getItem('qingfu-v1-position-layout')))
  console.log('宿舍侧上楼到南区中庭', landing)
  assert(landing.z < southMouth && landing.y === 0)
  await key('Escape')
  await key('m')
  await click('南区连廊')
  await page.keyboard.down('Shift')
  await page.keyboard.down('i')
  await page.waitForTimeout(2300)
  await page.keyboard.up('i')
  await page.keyboard.up('Shift')
  await key('Escape')
  await click('保存位置')
  const door = await page.evaluate(() => JSON.parse(localStorage.getItem('qingfu-v1-position-layout')))
  console.log('穿过南区连廊', door)
  assert(door.z > 80 && door.z < 92 && Math.abs(door.y - yardGrade(door.x, door.z)) < 0.1)
  for (const [x, z, oldY, expectedX, expected, expectedZ = z] of [
    [-45, -187, 0, -45, 0, -198.5],
    [-64, -19, 0, -64, 0, -(mouth+2.4)],
    [43.3, 19, 0, 43.3, 0, mouth+2.4],
    [43.3, -19, 0, 43.3, 0, -(mouth+2.4)],
    [-64, 19, 0, -64, 0, mouth+2.4],
    [-62.81, 0, -3.84, -62.81, -3.84],
    [42.11, 0, -3.84, 42.11, -3.84],
    [79, 104, 0, 79, yardGrade(79,104)],
    [33.25, 123, southCourt.height, 33.25, 0],
    [33.25, 157, 0, 33.25, -southCourt.height],
    [-225, 82, 0, -217.5, yardGrade(-217.5,82)],
    [-225, -82, 0, -217.5, yardGrade(-217.5,-82)],
    [32, 77, 0, 32, 0, 65.8],
    [-151, -112, 0,  -151, yardGrade(-151,-112)],
    [-241, -18.3, 0, -241, yardGrade(-241,-18.3)],
    [0, 113, 0, 0, 0, 107],
    [18, 21, 0, 18, 0, 21], // former gatehouse footprint is now clear
    [46.5, 9.7, 0, 0, 0, 12],
    [-46.5, -9.7, 0, 0, 0, -12],
    [11.7, 153, -southCourt.height, 11.7, -southCourt.height, 157],
  ]) {
    await click('返回主菜单')
    await page.evaluate((p) => localStorage.setItem('qingfu-v1-position-layout', JSON.stringify(p)), {
      x, y: oldY, z, heading: 0, pitch: 0,
    })
    await page.reload()
    await click('继续探索')
    await page.waitForSelector('#hud')
    await key('Escape')
    await click('保存位置')
    const restored = await page.evaluate(() => JSON.parse(localStorage.getItem('qingfu-v1-position-layout')))
    assert.equal(restored.x, expectedX)
    assert.equal(restored.z, expectedZ)
    assert.equal(restored.y, expected)
  }
  console.log('南区正门、中庭、宿舍侧、西楼连廊、北操场和临街台地旧存档校正通过')
  await page.close()
  const m = await launch(true)
  await m.waitForTimeout(800)
  if (process.env.SHOTS) await m.screenshot({ path: '../mobile.jpg' })
  await m.tap('#options')
  await m.selectOption('[data-pref="light"]', '3')
  await m.getByRole('button', { name: '关闭', exact: true }).tap()
  await m.tap('#tour')
  await m.tap('#next')
  await m.locator('#shotName').filter({hasText:'守正出新'}).waitFor()
  await m.tap('#endTour')
  await m.tap('#start')
  await m.waitForSelector('#stick')
  for (const [width,height] of [[568,320],[320,568],[390,844],[844,390],[390,844]]) {
    await m.setViewportSize({width,height})
    await m.waitForSelector(width<height?'body.rotated #stick':'body:not(.rotated) #stick')
    assert(await m.evaluate(()=>{
      const boxes = [...document.querySelectorAll('#stick, #gameTools button, #touchBtns button, #place')]
        .map(el=>el.getBoundingClientRect())
      return boxes.every((a,i)=>a.left>0 && a.top>0 && a.right<innerWidth && a.bottom<innerHeight &&
        boxes.slice(i+1).every(b=>a.right<=b.left || a.left>=b.right || a.bottom<=b.top || a.top>=b.bottom))
    }), 'mobile controls overlap or clip at '+width+'x'+height)
  }
  await m.tap('#camBtn')
  await m.tap('#lowBtn')
  await m.waitForFunction(() => document.querySelector('#mode').textContent === '蹲下')
  await m.tap('#lowBtn')
  await m.tap('#jumpBtn')
  await m.tap('#runBtn')
  assert(await m.locator('#runBtn').evaluate(b=>b.classList.contains('on')))
  const cdp = await m.context().newCDPSession(m)
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  for (const rotated of [true,false]) {
    if (!rotated) {
      await m.setViewportSize({width:844,height:390})
      await m.waitForSelector('body.mobile:not(.rotated) #stick')
    }
    assert(await m.evaluate(() => {
      const canvas=document.querySelector('#game')
      return Math.abs(canvas.width / canvas.height - 844/390)<.01
    }))
    const r = await m.locator('#stick').boundingBox()
    const thumb = { x: r.x + r.width * (rotated ? .83 : .5), y: r.y + r.height * (rotated ? .5 : .17), id: 0 }
    const point = (x,y) => rotated ? {x:390-y,y:x,id:1} : {x,y,id:1}
    await send('touchStart', [thumb])
    await send('touchStart', [thumb, point(580,155)])
    await send('touchMove', [thumb, point(520,180)])
    await m.waitForTimeout(1100)
    await send('touchEnd', [])
    if (process.env.SHOTS) await m.screenshot({ path: rotated?'../portraitplay.jpg':'../mobileplay.jpg' })
    await m.tap('#pauseBtn')
    await m.getByRole('button', { name: '保存位置' }).waitFor()
    const mp = await m.evaluate(() => JSON.parse(localStorage.getItem('qingfu-v1-position-layout')))
    console.log(rotated?'竖屏锁定下的横向操作':'手机横屏操作', mp)
    assert(mp.z < -33 && mp.heading < 0)
    await m.getByRole('button',{name:'回到起点'}).tap()
  }
  await m.tap('#mapBtn')
  await m.waitForTimeout(250)
  if(process.env.SHOTS) await m.screenshot({path:'../mobilemap.jpg'})
  assert(await m.evaluate(()=>[...document.querySelectorAll('.map button')].every(b=>{
    const r=b.getBoundingClientRect()
    return r.bottom <= innerHeight && r.top > 0
  })))
  await m.getByRole('button',{name:'断臂维纳斯',exact:true}).tap()
  await m.locator('#loc').getByText('断臂维纳斯').waitFor()
  await m.tap('#mapBtn')
  await m.getByRole('button',{name:'北区田径器械区',exact:true}).tap()
  await m.locator('#loc').getByText('北区田径器械区').waitFor()
  assert.deepEqual(errors, [])
  console.log('浏览器测试通过')
} finally {
  await browser.close()
}
