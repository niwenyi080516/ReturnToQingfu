import { eastStreet,eastShift,canopy,garages,parking,eastWing,bend,garageApron } from './aerial.ts'
import { backdrop } from './backdrop.ts'
import { sunActors } from './actor-sun.ts'
import { weather } from './outdoor-light.ts'
import { daylight } from './light.ts'
import { shots, seconds, compose } from './tour.ts'
import { crossings, axisAt, mouth, nearOpening, passageFloor } from './crossings.ts'
import { film } from './film.ts'
import {
  bleachers, westAisles, northDeck, northFieldAccesses, fieldAccessRect, fieldStairTreads, fieldRise,
  campusRoads, westGardens, crabapples, fenceTrees, onPitch, onTerrace,
  flagCourt, oldFlagCourt, oldFlagTrees,
  fieldLinks,
  fieldEdge,
  buildings,
  diningHalls,
  courts,
  fields,
  gym,
  gardens, southRearBeds,
  terraces,
  yellowPaths,
  campuses, mainGate, entranceZ, roadsideFenceZ, frontFenceSpans, northWestGate, northRearGate,
  westCourts,
  westLinks,
  heritageGate,
  pools,
  southPools,
  southTrees,
  passages,
  yardGrade,
  statue, venus, training, classmate, wang, schoolmates, schoolmatePhoto,
} from './layout.ts'
import * as T from 'three'
import {localBenchmark} from './local-benchmark.ts'
import { campusInteractive } from './world.ts'
import { BoomSpring, boomFraction, lensRadius } from './camera-boom.ts'
import { Walker, armFraction, clamp, landmarks, locationName, surface } from './motion.ts'
import { models, wangPortrait } from './court-kit.ts'
import { student, wangZhinan } from './student.ts'
import { wangDialogue, type WangTopic } from './wang-dialogue.ts'
import { Companion, stops } from './companion.ts'
import { Footsteps } from './audio.ts'
import { footContact } from './footstep-model.ts'
import { el, icon, defaults, keyLabel, load, store, toast, touchControls } from './ui.ts'

export async function startGame(){
const canvas = el('game') as HTMLCanvasElement
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(62, 1, 0.045, 2000)
function init() {
  try {
    return new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  } catch (err) {
    el('loading').textContent = '无法启动 3D 场景，请使用开启硬件加速的新版 Chrome 或 Edge。'
    throw err
  }
}
const renderer = init()
renderer.outputColorSpace = T.SRGBColorSpace
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.04
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false
const lighting = daylight(scene)
scene.matrixAutoUpdate=false
const world = await campusInteractive(scene,phase=>{el('loading').textContent=phase+'…'}),
  hero = student(scene, models),
  ni = student(scene, models, 'NiHead'),
  updateWang = wangZhinan(scene, models, wangPortrait),
  blocks = [...world.blocks, wang],
  companion = new Companion(blocks, load('companion-stamps')),
  player = new Walker(blocks, world.seats)
canvas.dataset.court = scene.userData.court ? 'blender' : 'procedural'
if (scene.userData.siteDetail) canvas.dataset.siteDetail = JSON.stringify(scene.userData.siteDetail)
canvas.dataset.blenderPlanting = JSON.stringify(scene.userData.blenderPlanting)
canvas.dataset.lawnGeometry = JSON.stringify(scene.userData.lawnGeometry)
canvas.dataset.groundEdges=JSON.stringify(scene.userData.groundEdges)
canvas.dataset.campusPolish=JSON.stringify({crownCells:scene.userData.crownCells,shrubCells:scene.userData.shrubCells,seasonLeaves:scene.userData.seasonLeaves,cinematicPines:scene.userData.cinematicPines})
const picture = film(renderer, scene, camera, world.pavement,world.solidCells)
canvas.dataset.filmHDR=String(picture.supported)
backdrop(scene)
const audio = new Footsteps(world.audioTrees)
const mobile = matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints > 0 && innerWidth < 1050)
document.body.classList.toggle('mobile', mobile)
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
const prefs = {
  sensitivity: 100,
  volume: 55,
  ambience:75,
  lastVolume:55,
  fov: 62,
  bob: !reduced,
  light: 1,
  quality: mobile ? 1 : 2,
  third: true,
  ...load('settings'),
}
function relight() {
  world.illuminate(lighting.select(renderer, prefs.light), prefs.light === 3)
  picture.atmosphere(lighting.sunDir,lighting.sunTint,lighting.fogTint)
}
relight()
canvas.dataset.daylightTransport=JSON.stringify(scene.userData.daylightTransport??null)
canvas.dataset.facilityKit=JSON.stringify(scene.userData.facilityKit??null)
const validCode = /^(Key[A-Z]|Digit\d|Space|ShiftLeft|ControlLeft|Arrow(Up|Down|Right|Left))$/
const binds = { ...defaults }
const custom = load('keys')
if (custom && Object.keys(defaults).every((action) => validCode.test(custom[action]))) {
  for (const action of Object.keys(binds)) binds[action] = custom[action]
}
let saved = load('position-layout')
if (saved && !player.restore(saved)) {
  if (nearOpening(saved.x, saved.z, 0.5) && saved.y === 0)
    saved = { ...saved, z: Math.sign(saved.z)*(mouth+2.4) }
  if ((onPitch(saved.x, saved.z) || onTerrace(saved.x, saved.z) || yardGrade(saved.x,saved.z)>0) && (saved.y===0 || saved.y===.15))
    saved = { ...saved, y: yardGrade(saved.x, saved.z) }
  // Saves on the previous 0.9 m deck, flag dais and climbing roads retain
  // their location at the new ground level when it is still unobstructed.
  if(saved.x>-209&&saved.x<-70&&saved.z>=-184&&saved.z<=-19.1&&saved.y>=0&&saved.y<yardGrade(saved.x,saved.z))
    saved={...saved,y:yardGrade(saved.x,saved.z)}
  if(Math.abs(saved.x-oldFlagCourt.x)<oldFlagCourt.w/2+1&&Math.abs(saved.z-oldFlagCourt.z)<oldFlagCourt.d/2+1)
    saved={...saved,x:oldFlagCourt.x,z:oldFlagCourt.z,y:yardGrade(oldFlagCourt.x,oldFlagCourt.z)}
  if(Math.abs(saved.x-flagCourt.x)<flagCourt.w/2+.5&&Math.abs(saved.z-flagCourt.z)<flagCourt.d/2+.5)
    saved={...saved,x:flagCourt.x+flagCourt.w/2+2.2,z:flagCourt.z,y:fieldRise}
  const npc = schoolmates.find(site => Math.hypot(saved.x-site.x, saved.z-site.z) < .8)
  if (npc) saved = { ...saved, z: npc.z + 2, y: 0 }
  // The former lane along the northern dining room is now inside a dorm.
  if (saved.y === 0 && saved.z >= -193 && saved.z < -184 && saved.x >= -67 && saved.x <= 72)
    saved = { ...saved, z: -198.5 }
  // Only migrate a formerly valid elevation within the rebuilt south precinct.
  if (saved.z > 83 && saved.z <= 245 && Math.abs(saved.x) <= 120 && saved.y >= -2.48 && saved.y <= 4)
    saved = { ...saved, y: yardGrade(saved.x, saved.z) }
  // A save made beneath an old open link resumes on the nearer doorstep.
  for (const link of westLinks) {
    const dx = saved.x - link.x
    if (Math.abs(dx) < link.w / 2 + 0.75 && Math.abs(Math.abs(saved.z) - link.z) < link.d / 2)
      saved = { ...saved, x: link.x + (dx < 0 ? -1 : 1) * (link.w / 2 + 2), z: Math.sign(saved.z) * link.door, y: 0 }
  }
  if(saved.x>=northWestGate.westJoin-.5&&saved.x<=northWestGate.eastJoin+.5&&saved.z>=-15&&saved.z<=-8.5)
    saved={...saved,x:northWestGate.carCenter,z:-15.6,y:yardGrade(northWestGate.carCenter,-15.6)}
  // Move legacy saves out of the new gate piers, gables and equipment.
  if (Math.abs(saved.z) > roadsideFenceZ-.8 && Math.abs(saved.z) < 28.4 && Math.abs(saved.x)<mainGate.fenceJoinX+.9) saved={...saved,x:0,z:Math.sign(saved.z)*12,y:0}
  if (saved.z > 121 && saved.z < 130 && Math.abs(saved.x) < 21) saved={...saved,z:117,y:0}
  if (saved.z < -45 && saved.z > -153 && Math.abs(saved.x-training.x)<6) saved={...saved,x:training.x,z:-75,y:fieldRise}
  if (Math.hypot(saved.x - venus.x, saved.z - venus.z) < venus.radius+1)
    saved = { ...saved, z: venus.z - 6, y: 0 }
  // The front wings now cover part of the old open plaza.
  if (saved.z >= 72 && saved.z <= 91 && Math.abs(saved.x) <= 67)
    saved = { ...saved, z: 65.8, y: 0 }
  // A tree may now occupy a previously walkable patch. Keep a valid save in
  // place, or step out to the parallel drive on the same side of the stairs.
  if (southRearBeds.some(b => Math.abs(saved.x-b.x) <= b.w/2 && Math.abs(saved.z-b.z) <= b.d/2))
    saved = { ...saved, z: 157, y: yardGrade(saved.x, 157) }
  if (!player.restore(saved)) saved = null
}
player.reset()
let home = true,
  playing = false,
  hideUI = false,
  dialog = '',
  binding = '',
  wasLocked = false,
  pointerReady = 0
const cameraBoom=new BoomSpring()
let footY = 0,
  eye = 1.59,
  arm = 3.65,
  zoom = 3.65,
  clock = 0,
  saveTimer = 0,
  showHints = 0,
  accumulator = 0
const held = new Set<string>()
const touch = touchControls(look)
const hud = el('hud'),
  body = el('body'),
  menu = el('modal')
function resize() {
  // iOS and embedded browsers may keep the viewport portrait even in fullscreen.
  const rotated = mobile && innerHeight > innerWidth
  if (rotated !== document.body.classList.contains('rotated')) touch.reset()
  document.body.classList.toggle('rotated', rotated)
  const width = rotated ? innerHeight : innerWidth
  const height = rotated ? innerWidth : innerHeight
  camera.aspect = width / height
  const pixelBudget = Math.sqrt(3300000 / Math.max(1, innerWidth * innerHeight))
  renderer.setPixelRatio(Math.min(pixelBudget, devicePixelRatio, [0.78, 1.12, 1.35][prefs.quality]))
  renderer.setSize(width, height, false)
  picture.resize(prefs.quality)
  world.quality(prefs.quality)
  lighting.shadowSize(prefs.quality === 2 ? 2048 : 1024)
  renderer.shadowMap.enabled = prefs.quality !== 0
  renderer.shadowMap.needsUpdate = true
  camera.updateProjectionMatrix()
}
function setVolume() {
  audio.volume = prefs.volume / 100
  audio.ambience=prefs.ambience/100
  el('sound').innerHTML = icon(audio.volume ? 'sound' : 'mute')
  el('sound').title = audio.volume ? '关闭声音' : '开启声音'
}
function fullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen()
  else if (document.fullscreenEnabled)
    void document.documentElement.requestFullscreen().catch(() => toast('浏览器不允许全屏'))
  else toast('当前浏览器不支持全屏')
}
el('sound').onclick = () => {
  if(prefs.volume){prefs.lastVolume=prefs.volume;prefs.volume=0}else prefs.volume=Math.max(1,Math.min(100,Number(prefs.lastVolume)||55))
  setVolume()
  store('settings', prefs)
  audio.unlock()
}
document.addEventListener('fullscreenchange', () => {
  if (!mobile || !document.fullscreenElement) return
  const orientation = screen.orientation as ScreenOrientation & {lock?: (mode: string) => Promise<void>}
  void orientation?.lock?.('landscape').catch(() => { /* CSS rotation remains available. */ })
})
el('full').onclick = fullscreen
window.addEventListener('resize', resize)
resize()
setVolume()
function save() {
  if (home || !player.grounded) return false
  const { x, y, z } = player,
    { heading, pitch } = player.walkingView
  const data = { x, y, z, heading, pitch }
  if (store('position-layout', data)) {
    saved = data
    return true
  }
  return false
}
function resetInput() {
  accumulator = 0
  held.clear()
  touch.reset()
  player.jumpTime = 0
  player.vx = player.vz = player.speed = 0
}
function updateStart() {
  el('start').querySelector('span')!.textContent = saved ? '继续探索' : '进入校园'
}
function showHome() {
  audio.scene('off')
  home = true
  playing = false
  dialog = ''
  menu.hidden = hud.hidden = true
  player.reset()
  companion.home()
  footY = 0
  eye = 1.59
  el('home').hidden = el('tools').hidden = false
  updateStart()
  renderer.shadowMap.needsUpdate = true
}
function look(dx: number, dy: number) {
  if (!playing) return
  player.heading += dx * prefs.sensitivity * 0.000023
  player.pitch = clamp(player.pitch - dy * prefs.sensitivity * 0.000023, -1.46, 1.46)
}
function lock() {
  if (mobile || !playing || document.pointerLockElement) return
  if (!canvas.requestPointerLock) return
  try {
    canvas.requestPointerLock()?.catch(() => {})
  } catch {}
}
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas
  if (wasLocked && !locked && playing) openMenu('pause')
  wasLocked = locked
  if (locked && !playing) document.exitPointerLock()
})
document.addEventListener('pointerlockerror', () => {
  if (playing) toast('按住鼠标拖动可转动视角')
})
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas && performance.now() > pointerReady)
    look(e.movementX, e.movementY)
})
canvas.addEventListener('click', lock)
canvas.onwheel = (e) => {
  if (playing && prefs.third) zoom = clamp(zoom + Math.sign(e.deltaY) * 0.4, 1.5, 6)
}
function resume() {
  el('talk').hidden = true
  if (home) {
    if (saved) player.restore(saved)
    footY = player.y
    showHints = 11
  }
  audio.unlock()
  audio.scene('explore')
  menu.hidden = el('home').hidden = el('tools').hidden = true
  dialog = ''
  home = false
  playing = true
  hideUI = false
  pointerReady = performance.now() + 100
  canvas.focus()
  lock()
  if (mobile && showHints > 10 && !canChat()) toast('左侧摇杆移动，右侧滑动转向')
}
function teleport(i: number) {
  audio.stopShoes()
  accumulator = 0
  touch.reset()
  if (companion.mode !== 'idle') toast('这段同行已结束，倪文一回校训石旁了。')
  companion.home()
  player.reset(landmarks[i])
  if (landmarks[i].name.endsWith('地下通道')) player.pitch = -0.32
  if (landmarks[i].name.endsWith('食堂')) player.pitch = prefs.third ? 0.15 : 0.12
  if (landmarks[i].name === '南区东通道') player.pitch = prefs.third ? 0.19 : 0.31
  if (landmarks[i].name === '北区西通道') player.pitch = 0.11
  if (landmarks[i].name === '孔子像') player.pitch = prefs.third ? 0.064 : 0.056
  if (landmarks[i].name === heritageGate.name) player.pitch = prefs.third ? 0.07 : 0.17
  footY = player.y
  eye = 1.59
  arm = zoom
  cameraBoom.reset()
  renderer.shadowMap.needsUpdate = true
  save()
}
function switchView() {
  if (player.fly) {
    touch.reset()
    toggleFlight()
    return
  }
  prefs.third = !prefs.third
  store('settings', prefs)
  toast(prefs.third ? '第三人称' : '第一人称')
}
function shot() {
  picture.render()
  canvas.toBlob((blob) => {
    if (!blob) return toast('截取画面失败')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = '重返庆附-' + Date.now() + '.png'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10000)
    toast('已截取无界面画面')
  })
}
// A tour owns only the camera and light, never the player's save.
let touring = false,
  paused = false,
  shotIndex = 0,
  elapsed = 0,
  tourLight = -1
function setShot(i: number) {
  shotIndex = (i + shots.length) % shots.length
  elapsed = reduced ? seconds * 0.5 : 0
  const shot = shots[shotIndex]
  if (shot.light !== tourLight) {
    tourLight = shot.light
    world.illuminate(lighting.select(renderer, tourLight), tourLight === 3)
    picture.atmosphere(lighting.sunDir,lighting.sunTint,lighting.fogTint)
  }
  renderer.shadowMap.needsUpdate = true
  el('shotName').textContent = shotIndex + 1 + ' / ' + shots.length + '  ' + shot.name
  el('shotName').title=shot.chapter??'校园纪行'
  el('shotChapter').textContent=shot.chapter??''
  el('shotChapter').hidden=!shot.chapter
}
function pauseTour(value: boolean) {
  if (!value && elapsed >= seconds) setShot(0)
  paused = value
  el('tourPause').innerHTML = icon(paused ? 'play' : 'pause')
}
el('tour').onclick = () => {
  touring = true
  el('home').hidden = el('tools').hidden = true
  el('tourBar').hidden = false
  pauseTour(reduced)
  setShot(0)
}
el('tourPause').onclick = () => pauseTour(!paused)
el('next').onclick = () => setShot(shotIndex + 1)
el('previous').onclick = () => setShot(shotIndex - 1)
el('still').onclick = shot
function endTour() {
  touring = false
  tourLight = -1
  el('tourBar').hidden = true
  picture.focus(0)
  relight()
  showHome()
}
el('endTour').onclick = endTour
function tourFrame(dt: number) {
  if (!paused) {
    elapsed += dt
    if (elapsed >= seconds) {
      if (shotIndex === shots.length - 1) {
        pauseTour(true)
        elapsed = seconds
      } else setShot(shotIndex + 1)
    }
  }
  hero.root.visible = hero.shadow.visible = false
  picture.focus(compose(camera, shots[shotIndex], elapsed / seconds),shots[shotIndex].aperture??4)
  if (lighting.follow(camera)) renderer.shadowMap.needsUpdate = true
  if (world.animate(reduced ? 0 : shotIndex * seconds + elapsed, camera.position)) renderer.shadowMap.needsUpdate = true
}
function button(name: string, fn: () => void, primary = false) {
  const b = document.createElement('button')
  b.textContent = name
  b.onclick = fn
  if (primary) b.className = 'gold'
  body.append(b)
  return b
}
function guide() {
  body.innerHTML =
    '<p>鼠标转动视角，滚轮调整跟随距离。按 Esc 暂停或返回。点击按键可改绑，重复按键会互换。蹲行建议用切换键，避免浏览器截获 Ctrl + W 关闭标签页。</p>'
  body.innerHTML += '<p>在北区校训石旁走近王志楠或倪文一，按互动键或点互动按钮。可以找王志楠拍双人合影，邀请倪文一同行，或在「同行手帐」标记目的地、看收藏的足迹。</p>'
  if (mobile) body.innerHTML += '<p>横握手机。左手摇杆移动，右手滑动转向。点按奔跑或蹲下切换状态。航拍时长按升降。</p>'
  for (const [action, code] of Object.entries(binds)) {
    const row = document.createElement('div')
    row.className = 'row'
    row.textContent = action === '坐下起身' ? '互动 / 坐下起身' : action
    const b = document.createElement('button')
    b.className = 'bind'
    b.textContent = binding === action ? '请按新键' : keyLabel(code)
    b.onclick = () => {
      binding = action
      guide()
    }
    row.append(b)
    body.append(row)
  }
  const note = document.createElement('p')
  note.textContent =
    '航拍模式下，跳跃键上升，蹲下键下降。再次按航拍键可返回人物原位。拍照会保存无界面的 PNG。'
  body.append(note)
  button('恢复默认按键', () => {
    binding = ''
    Object.assign(binds, defaults)
    store('keys', binds)
    guide()
  })
}
function settings() {
  function range(text: string, name: string, min: number, max: number, unit: string) {
    return `<label class="row">${text}<input data-pref="${name}" type="range" min="${min}" max="${max}" value="${prefs[name]}"><output>${prefs[name]}${unit}</output></label>`
  }
  body.innerHTML =
    range('视角灵敏度', 'sensitivity', 25, 200, '%') +
    range('视野角度', 'fov', 48, 90, '°') +
    range('游戏音量', 'volume', 0, 100, '%') +
    range('风声与树叶声','ambience',0,100,'%') +
    '<label class="row">第一人称走路晃动<input data-pref="bob" type="checkbox" ' +
    (prefs.bob ? 'checked' : '') +
    '></label>' +
    '<label class="row">画质<select data-pref="quality"><option value="0">流畅</option><option value="1">均衡</option><option value="2">电影</option></select></label>' +
    '<label class="row">校园光线<select data-pref="light"><option value="0">晴昼</option><option value="1">斜阳</option><option value="2">暮蓝</option><option value="3">雨后</option><option value="4">放学金光</option></select></label>'
  body.querySelectorAll<HTMLSelectElement>('select').forEach((select) => {
    select.value = String(prefs[select.dataset.pref!])
  })
  body.querySelectorAll<HTMLInputElement>('[data-pref]').forEach((input) => {
    input.oninput = () => {
      const name = input.dataset.pref!
      prefs[name] = input.type === 'checkbox' ? input.checked : Number(input.value)
      if (input.type === 'range')
        input.nextElementSibling!.textContent = input.value + (name === 'fov' ? '°' : '%')
      setVolume()
      if (name === 'quality') resize()
      if (name === 'light') relight()
      store('settings', prefs)
    }
  })
  button('操作与按键', () => openMenu('guide'))
  button('切换全屏', fullscreen)
}
function toggleFlight() {
  if(!player.fly && companion.mode==='following') {
    companion.wait()
    toast('倪文一：你先飞，我在原地等你。')
  }
  player.toggleFlight()
}
function overview() {
  const angled = player.fly && player.fly.y > 230 && player.pitch < -1.39
  if (player.fly) toggleFlight()
  toggleFlight()
  const height = Math.min(1020, Math.max(302, 253 / camera.aspect) / Math.tan((prefs.fov * Math.PI) / 360))
  player.fly = { x: -65, y: height, z: height * 0.11 }
  player.heading = 0
  player.pitch = -1.46
  if (angled) {
    // Looking along the separating street, as in the west-side panorama.
    player.fly = { x: -455, y: 135, z: 0 }
    player.heading = Math.PI / 2
    player.pitch = -0.36
  }
  showHints = 8
}
function map() {
  const chart = document.createElement('div')
  chart.className = 'map'
  const plan = document.createElement('canvas')
  plan.width = 1000
  plan.height = 1040
  const c = plan.getContext('2d')!
  c.scale(2, 2)
  c.translate(320, 260)
  function rect(x: number, z: number, w: number, d: number, color: string) {
    c.fillStyle = color
    c.fillRect(x - w / 2, z - d / 2, w, d)
  }
  rect(-70, 0, 500, 520, '#c8d7bc')
  for (const s of [-1, 1]) {
    rect(0, 131 * s, 150, 223, '#eee5d3')
    rect(-78, s * 18, 404, 14, '#eee5d3')
    rect(0, entranceZ(s,-21.6), 45, 10.6, '#53738a')
    rect(0, entranceZ(s,-21.6), 35, 3, '#eceee8')
    for (const side of [-1, 1]) {
      rect(side * 28, entranceZ(s,-16.18), 20, 5.9, '#718da1')
      rect(side * mainGate.wallX, s * roadsideFenceZ, mainGate.wallWidth+.2, 1, '#98978a')
    }
    rect(0, s * 54, 8, 15, '#d97639')
  }
  for (const { sign, front } of campuses) {
    rect(0, front, 30, 8, '#ab977c')
    for (const link of westLinks) {
      rect(link.x, sign * link.z, link.w, link.d, '#ab977c')
      for (const side of [-1, 1]) rect(link.x + side * link.w / 2, sign * link.door, 0.9, 3, '#51473e')
    }
    for (const c of westCourts) rect(-231, sign * c.z, 52, 2 * c.half - 12, '#eee5d3')
    if (sign > 0)
      for (const side of [-1, 1])
        for (const [x, z] of southTrees) rect(side * x, z, 4.6, 3.25, '#7d995a')
  }
  rect(-305,0,21,520,'#89918c')
  for(const s of [-1,1])rect(-288,129*s,11,229,'#507651')
  for (const t of terraces) rect(t.x, t.z, t.w, t.d, '#d1bb99')
  for (const g of gardens) rect(g.x, g.z, g.w, g.d, '#789b60')
  for (const road of campusRoads){
    const {l,r,n,s}=road
    if(road===eastStreet){
      for(let z=n;z<s;z++)rect(79+eastShift(z),z+.5,6,1.1,'#666d76')
    } else rect((l+r)/2,(n+s)/2,r-l,s-n,'#666d76')
  }
  c.beginPath()
  c.moveTo(bend.x-bend.r,19.1)
  c.arc(bend.x,bend.z,bend.r,Math.PI,Math.PI/2,true)
  c.lineTo(-78,bend.z+bend.r)
  c.lineWidth=bend.half*2
  c.strokeStyle='#666d76'
  c.stroke()
  for(const b of [garageApron,...parking])rect((b.l+b.r)/2,(b.n+b.s)/2,b.r-b.l,b.s-b.n,'#747d86')
  for(const b of garages)rect((b.l+b.r)/2,(b.n+b.s)/2,b.r-b.l,b.s-b.n,'#3c676f')
  for(const b of eastWing)rect(b.x,b.z,b.w,b.d,'#a37b5e')
  for (const g of westGardens) {
    rect((g.l+g.r)/2, (g.n+g.s)/2, g.r-g.l, g.s-g.n, '#ebe6db')
    rect(-247.5, g.bed, 32, 3, '#547852')
  }
  for (const p of crabapples) rect(p.x, p.z, 3.4, 3.4, '#c8788a')
  for (const p of fenceTrees) rect(p.x, p.z, 2.4, 2.4, '#567348')
  rect(-70, 0, 500, 15, '#89918c')
  for (const s of [-1,1]) for(const [a,b] of frontFenceSpans(s))
    rect((a+b)/2,s*roadsideFenceZ,b-a,.65,'#4b5151')
  // Northern west access: lodge, separate RFID passage and vehicle lane.
  rect(northWestGate.boothX,northWestGate.boothZ,northWestGate.boothW,northWestGate.boothD,'#718da1')
  rect(-206.45,-13.8,2.7,10.6,'#eae2ce')
  for (const x of northWestGate.readers)rect(x,northWestGate.z,.42,1.0,'#526575')
  rect(northWestGate.carCenter,northWestGate.z,northWestGate.carRight-northWestGate.carLeft,.32,'#506a77')
  rect((-282+northRearGate.left)/2,northRearGate.z,northRearGate.left+282,.65,'#4b5151')
  rect((128+northRearGate.right)/2,northRearGate.z,128-northRearGate.right,.65,'#4b5151')
  rect(northRearGate.x,(northRearGate.roadZ+northRearGate.outerZ)/2,northRearGate.width,northRearGate.roadZ-northRearGate.outerZ,'#eae2ce')
  for (const route of crossings) {
    for (let z = -24; z <= 24; z += 3) rect(axisAt(route,z), z, 2, 1.8, route.accent)
    for (const sign of [-1,1]) rect(route.x, sign*20, 5, 11, route.accent)
  }
  for (const x of [0, -204]) rect(x, 0, 10, 15, '#eae2ce')
  for (const b of buildings.filter((b) => b.x < 125)) rect(b.x, b.z, b.w, b.d, '#617c8d')
  for (const h of diningHalls) rect(h.x, h.z, h.w, h.d, '#b46738')
  for (const p of passages) {
    const { inner, outer, z, d } = p
    for (const side of [-1, 1]) {
      const x = (side * (inner + outer)) / 2
      rect(x, z, outer - inner, d + 0.6, '#d2c3a6')
      rect(x, z, 6, d + 1, '#f9f0dc')
      if (p.steps) {
        for (let i = 0; i < p.steps; i += 4)
          rect(x, z + d / 2 + (i + 2) * p.tread, p.width, p.tread * 4, i % 8 ? '#f9f0dc' : '#baa98b')
      }
    }
  }
  rect(heritageGate.x, heritageGate.z, heritageGate.w, heritageGate.d, '#eee5d3')
  rect(heritageGate.x, heritageGate.z, 3, 14, '#615951')
  for (const z of [-120, -98]) rect(71, z, 6.6, 18, '#b38b61')
  for (const pool of [...pools, ...southPools]) {
    rect(pool.x, pool.z, 32, 5, '#447881')
    rect(pool.bridge, pool.z, 2.2, 6, '#eae2ce')
  }
  for (const { x, z, length, width, angle } of yellowPaths) {
    c.save()
    c.translate(x, z)
    c.rotate(-angle)
    rect(0, 0, length, width, '#d29c53')
    c.restore()
  }
  c.beginPath()
  c.arc(venus.x,venus.z,venus.radius,0,Math.PI*2)
  c.fillStyle='#648647'
  c.fill()
  c.beginPath()
  c.arc(statue.x, statue.z, statue.radius, 0, Math.PI * 2)
  c.fillStyle = '#834236'
  c.fill()
  for(const bl of bleachers){
    rect(bl.x,bl.z,bl.w,bl.d,'#428d6c')
    for(const z of westAisles)rect(bl.x,z,bl.w,3.2,'#ba5243')
  }
  rect(canopy.x,canopy.z,canopy.w,canopy.d,'#fcfbf4')
  const deckDepth=northDeck.s-northDeck.n,deckCenter=(northDeck.n+northDeck.s)/2
  rect((northDeck.r-78)/2,deckCenter,-78-northDeck.r,deckDepth,'#719355')
  rect((northDeck.l-200.6)/2,deckCenter,northDeck.l+200.6,deckDepth,'#719355')
  rect((-200.6+northDeck.r)/2,-22.55,northDeck.r+200.6,6.9,'#719355')
  for(const t of oldFlagTrees)rect(t.x,t.z,2.5,2.5,'#567348')
  rect(gym.x,-166.9,9.6,4.2,'#e7ddc9')
  for (const link of fieldLinks) {
    rect((fieldEdge - 78) / 2, link.z, -78 - fieldEdge, link.width, '#fff8e7')
    for (let i = 0; i < link.steps; i += 2)
      rect(-link.start - link.tread * i, link.z, link.tread, link.width, '#928c83')
  }
  rect(gym.x, gym.z, gym.w, gym.d, '#496987')
  for (const f of fields) {
    c.beginPath()
    c.roundRect(f.x - f.w / 2, f.z - f.d / 2, f.w, f.d, f.w / 2)
    c.fillStyle = '#b87c68'
    c.fill()
    rect(f.x, f.z, f.fw, f.fd, '#72986a')
  }
  for (const p of courts) rect(p.x, p.z, p.w, p.d, p.tennis ? '#3489b2' : '#c78360')
  rect(training.x,training.z,training.w,training.d,'#359261')
  rect(training.x,-85,2,48,'#c74e42')
  for (const z of [-53,-114]) rect(training.x,z,6,11,'#dbba7b')
  for(const a of northFieldAccesses){
    const b=fieldAccessRect(a)
    rect((b.l+b.r)/2,(b.n+b.s)/2,b.r-b.l,b.s-b.n,'#e7ddc9')
    for(const t of fieldStairTreads(a))rect(t.x,t.z,t.w,t.d,'#b9b3a7')
  }
  rect(flagCourt.x,flagCourt.z,flagCourt.w,flagCourt.d,'#ab4436')
  chart.append(plan)
  body.append(chart)
  const destinations=document.createElement('section')
  destinations.className='mapDestinations'
  const caption=document.createElement('div')
  caption.className='mapTitle'
  caption.innerHTML='<strong>校园漫游路线</strong><span>选择一处，即刻抵达</span>'
  const search=document.createElement('input')
  search.type='search';search.placeholder='搜索地点或同学';search.setAttribute('aria-label','搜索校园地点')
  search.className='mapSearch'
  const list = document.createElement('div')
  list.className = 'sites'
  const empty=document.createElement('p');empty.className='mapEmpty';empty.textContent='没有匹配地点';empty.hidden=true
  destinations.append(caption,search,list,empty)
  body.append(destinations)
  function place(node: HTMLElement, x: number, z: number) {
    node.style.left = (x + 320) / 5 + '%'
    node.style.top = (z + 260) / 5.2 + '%'
    chart.append(node)
  }
  // Separate crowded labels while keeping the actual destination on the map.
  const anchors: Record<string, number[]> = {
    [heritageGate.name]: [-225, -48],
    倪文一: [86, -78],
    王志楠: [93, -42],
    北区长椅: [-46, -39],
    南区连廊: [0, 92],
    北区食堂: [32, -202],
    南区食堂: [32, 198],
    南区东通道: [44, 151],
    北区西通道: [-55, -165],
    南梁古树: [-83, -79],
    北区拱廊: [3, -85],
    [venus.name]: [0,130],
    [training.name]: [-89,-129],
    孔子像: [3, -123],
    西水院: [-39, -114],
    东水院: [45, -114],
    黄砖林荫路: [46, -48],
    [flagCourt.name]: [-185, -102],
    南区后院石阶: [-83, 157],
    南区广场石阶: [-85, 82],
    临街蔷薇: [-91, -15],
    西地下通道: [-49, 3],
    东地下通道: [54, 0],
    西侧楼群: [-232, 90],
    [northRearGate.name]: [-204,-232],
    北区网球场: [-124, -75],
    北区广场: [3, -46],
    南区广场: [3, 46],
  }
  const destinationsByName:{button:HTMLButtonElement,dot:HTMLButtonElement,name:string}[]=[]
  landmarks.forEach((site, i) => {
    const go = () => {
      teleport(i)
      resume()
    }
    const b = button(site.name, go)
    b.setAttribute('aria-label', site.name)
    b.textContent = i + 1 + '  ' + site.name
    list.append(b)
    const dot = button(String(i + 1), go)
    dot.title = site.name
    const [x, z] = anchors[site.name] ?? [site.x, site.z]
    c.strokeStyle = '#193547'
    c.lineWidth = 2.5
    c.beginPath()
    c.moveTo(site.x, site.z)
    c.lineTo(x, z)
    c.stroke()
    place(dot, x, z)
    destinationsByName.push({button:b,dot,name:site.name})
  })
  search.addEventListener('input',()=>{
    let found=0
    for(const item of destinationsByName){
      const match=item.name.toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase())
      item.button.hidden=!match
      item.dot.classList.toggle('mutedMarker',!match)
      if(match)found++
    }
    empty.hidden=found>0
  })
  const legend=document.createElement('div')
  legend.className='mapCompass'
  legend.innerHTML='<span>↑ N</span><small>北区</small><small>南区</small>'
  chart.append(legend)
  const pin = document.createElement('b')
  place(pin, player.x, player.z)
  const buddy = document.createElement('b')
  buddy.className='buddyMapPin'
  buddy.title='倪文一 · '+companionStatus()
  place(buddy,companion.walker.x,companion.walker.z)
  const destination=companion.destination
  if(destination){
    const dot=document.createElement('b')
    dot.className='buddyMapGoal'
    dot.title='同行目的地 · '+destination.name
    place(dot,destination.x,destination.z)
  }
  const p = document.createElement('p')
  p.textContent = '蓝点是你，金点是倪文一，空心圈是同行目的地。传送会结束本次同行。'
  p.className='mapLegend'
  body.append(p)
  button(
    '俯瞰两校区',
    () => {
      resume()
      overview()
    },
    true,
  )
}
function companionStatus() {
  return companion.mode==='following'?'同行中':companion.mode==='waiting'?'原地等候':'独自活动'
}
function journal() {
  const status=document.createElement('p')
  status.id='journalStatus'
  status.textContent='倪文一 · '+companionStatus()+'　｜　同行足迹 '+companion.stamps.size+'/'+stops.length
  body.append(status)
  if(companion.mode==='idle') {
    const hint=document.createElement('p')
    hint.textContent='先到北区广场校训石旁找倪文一，见面后邀请他同行。'
    if(Math.hypot(companion.walker.x-classmate.x,companion.walker.z-classmate.z)>1)
      hint.textContent='倪文一留在上次分别的地方。地图上的金点标着他的位置。'
    body.append(hint)
    if(companion.close(player))button('邀请倪文一同行',inviteCompanion,true)
  }else if(companion.mode==='following') {
    button('让他原地等我',()=>{companion.wait();resume();toast('倪文一：我在这儿等你。')})
  }else if(companion.close(player)){
    button('继续同行',inviteCompanion,true)
  }else{
    const hint=document.createElement('p')
    hint.textContent='到地图的金点和他会合，再邀请他继续走。'
    body.append(hint)
  }
  if(companion.mode!=='idle')button('结束本次同行',()=>{companion.leave();resume();toast('倪文一：那就先逛到这儿，回头见！')})
  for(const stop of stops){
    if(companion.stamps.has(stop.id)) {
      const done=document.createElement('p')
      done.className='stamped'
      done.textContent='✓ '+stop.name+' · '+stop.line
      body.append(done)
    } else if(companion.mode!=='idle') {
      button((companion.goal===stop.id?'取消标记 · ':'标记 · ')+stop.name,()=>{
        companion.goal=companion.goal===stop.id?null:stop.id
        resume()
        if(companion.goal)toast('已标记 '+stop.name+'，去那儿和倪文一一起打卡。')
      })
    }
  }
  button('打开校园地图',()=>openMenu('map'))
}
function openMenu(name: string) {
  audio.scene('off')
  if (playing) {
    save()
    resetInput()
  }
  playing = false
  binding = ''
  dialog = name
  menu.hidden = false
  hud.hidden = el('talk').hidden = true
  if (document.pointerLockElement) document.exitPointerLock()
  el('heading').textContent = (
    { pause: '已暂停', guide: '操作指南', options: '游戏设置', map: '校园地图', companion: '同行手帐' } as Record<string, string>
  )[name]
  body.replaceChildren()
  if (name === 'guide') guide()
  if (name === 'options') settings()
  if (name === 'map') map()
  if (name === 'companion') journal()
  if (name === 'pause') {
    button('继续探索', resume, true)
    button('校园地图', () => openMenu('map'))
    button('同行手帐', () => openMenu('companion'))
    button(player.fly ? '返回人物' : '自由航拍', () => {
      toggleFlight()
      resume()
    })
    button('操作指南', () => openMenu('guide'))
    button('游戏设置', () => openMenu('options'))
    button('保存位置', () =>
      toast(save() ? '已保存到此浏览器' : player.grounded ? '无法写入本地存储' : '落地后才能保存'),
    )
    button('回到起点', () => {
      teleport(0)
      resume()
    })
    button('返回主菜单', () => {
      save()
      showHome()
    })
  }
  el('panel').scrollTop = 0
  el('close').focus()
}
function back() {
  if (binding) {
    binding = ''
    guide()
    return
  }
  if (home) {
    menu.hidden = true
    dialog = ''
    return
  }
  if (dialog === 'pause' || dialog === 'map' || dialog === 'talk' || dialog === 'companion') resume()
  else openMenu('pause')
}
el('close').onclick = back
menu.onclick = (e) => {
  if (e.target === menu) back()
}
el('start').onclick = resume
el('aerial').onclick = () => {
  resume()
  overview()
}
el('guide').onclick = () => openMenu('guide')
el('options').onclick = () => openMenu('options')
el('mapBtn').onclick = () => openMenu('map')
el('pauseBtn').onclick = () => openMenu('pause')
el('camBtn').onclick = switchView
el('buddyBtn').onclick = () => openMenu('companion')
function canChat() {
  const mate = companion.walker
  const distance = Math.hypot(player.x-wang.x, player.z-wang.z)
  const niClose = companion.close(player)
  if (player.grounded && !player.fly && !player.seat && player.y < .4 && distance <= 2.9 &&
      (!niClose || distance < Math.hypot(player.x-mate.x, player.z-mate.z)) &&
      armFraction({x:wang.x, y:1.1, z:wang.z}, {x:player.x, y:1.1, z:player.z}, world.blocks) > .97)
    return wang
  if (niClose) return classmate
}
function inviteCompanion() {
  if(!companion.invite(player))return
  resume()
  toast('倪文一：走吧，你带路！想分头逛就让我等你。')
}
function claimTogether() {
  const stop=companion.claim(player)
  if(!stop)return
  store('companion-stamps',[...companion.stamps])
  resume()
  toast('足迹 +1 · '+stop.name+'（已收入手帐）')
}

let met = false, metWang = false, pair = false
let speaker = classmate
type Reply = (label: string, next: () => void) => void
type NiTopic = 'hello' | 'photo' | 'court' | 'memory'
const niTopics: ReadonlySet<string> = new Set<NiTopic>(['hello', 'photo', 'court', 'memory'])

function niChat(topic: NiTopic, reply: Reply) {
  const lines = {
    hello: met ? '又碰到了！今天是去打球，还是来这儿拍照？' : '嘿，我是倪文一！刚才远远看你往这边走，我还以为是来找我打球的。',
    court: '走啊！背对校门往左看，跑道旁边就是篮球场。咱俩先说好，最后一球，谁投丢了谁去捡。',
    photo: '往校门那边退几步，把石头上的八个字都拍进去。等风把树叶吹起来再按快门，我帮你数三、二、一！',
    memory: '我总说再投一个就回去。结果天都快黑了，还能听见球砸在篮筐上的声音。你有没有也舍不得走的时候？',
  }
  el('line').textContent = lines[topic]
  if (topic === 'hello') {
    reply('去篮球场？', () => chat('court'))
    reply('聊聊校训石旁怎么拍照。', () => chat('photo'))
    if(companion.mode!=='following')
      reply(companion.mode==='waiting'?'继续同行':'邀请倪文一同行',inviteCompanion)
    else {
      const stop=companion.nearbyStop(player)
      if(stop) reply(stop.action,claimTogether)
      reply('击个掌！',()=>{if(companion.cheer(player)){resume();toast('击掌！')}})
      reply('在这儿等我',()=>{companion.wait();resume();toast('倪文一：好，我在原地等你。')})
    }
    reply('打开同行手帐',()=>openMenu('companion'))
  } else {
    if (topic !== 'memory') reply('你最怀念这里的什么？', () => chat('memory'))
    reply('再聊点别的。', () => chat('hello'))
  }
}

function wangChat(topic: WangTopic, reply: Reply) {
  const mate = companion.walker
  // Only offer the shared shot when Ni is actually standing next to Wang.
  const together = Math.hypot(mate.x-classmate.x, mate.z-classmate.z) < .12 && mate.grounded && !mate.crouch
  const { line, options } = wangDialogue(topic, metWang, together)
  el('line').textContent = line
  if (topic === 'pair') {
    reply('保存合影', () => { view(0); shot() })
    reply('继续聊天', () => chat('wang'))
  } else {
    for (const option of options) reply(option.label, () => chat(option.to))
  }
}

function chat(topic: WangTopic | NiTopic) {
  pair = topic === 'pair'
  el('talk').classList.toggle('pair', pair)
  const replies = el('replies')
  replies.replaceChildren()
  function reply(label: string, next: () => void) {
    const btn = document.createElement('button')
    const key = document.createElement('b')
    key.textContent = String(replies.childElementCount + 1)
    btn.append(key, label)
    btn.onclick = next
    replies.append(btn)
  }
  if (niTopics.has(topic)) niChat(topic as NiTopic, reply)
  else wangChat(topic as WangTopic, reply)
  reply('回头见！', resume)
  replies.querySelector('button')!.focus({preventScroll: true})
}

function interact() {
  if (!playing) return
  const nearby = canChat()
  if (!nearby) return player.interact()
  speaker = nearby
  el('speaker').textContent = speaker.name
  resetInput()
  playing = false
  dialog = 'talk'
  hud.hidden = true
  if (document.pointerLockElement) document.exitPointerLock()
  el('toast').hidden = true
  el('talk').hidden = false
  if (speaker === wang) {
    el('speakerPlace').textContent = '北区广场 · 校训石旁'
    chat('wang')
    metWang = true
  } else {
    el('speakerPlace').textContent = companionStatus()
    chat('hello')
    met = true
  }
  renderer.shadowMap.needsUpdate = true
}
el('actBtn').onclick = interact
el('jumpBtn').onpointerdown = (e) => {
  el('jumpBtn').setPointerCapture(e.pointerId)
  touch.state.up = true
  player.jump()
}
el('jumpBtn').onlostpointercapture = () => (touch.state.up = false)
el('lowBtn').onpointerdown = (e) => {
  el('lowBtn').setPointerCapture(e.pointerId)
  touch.state.low = player.fly ? true : !touch.state.low
  el('lowBtn').classList.toggle('on', touch.state.low)
}
el('lowBtn').onlostpointercapture = () => {
  if (player.fly) {
    touch.state.low = false
    el('lowBtn').classList.remove('on')
  }
}
const normalize = (code: string) => code.replace(/^(Shift|Control)Right$/, '$1Left')
window.addEventListener('keydown', (e) => {
  const code = normalize(e.code)
  if (touring) {
    if (e.metaKey || e.altKey || e.repeat) return
    if (code === 'Escape') endTour()
    else if (code === 'ArrowLeft') setShot(shotIndex - 1)
    else if (code === 'ArrowRight') setShot(shotIndex + 1)
    else if (code === 'Space') pauseTour(!paused)
    else if (code === binds.拍照) shot()
    else if (code === binds.隐藏界面) el('tourBar').hidden = !el('tourBar').hidden
    else return
    e.preventDefault()
    return
  }
  if (code === 'Escape') {
    if (!e.repeat) {
      if (dialog) back()
      else if (playing) openMenu('pause')
    }
    return
  }
  if (dialog === 'talk') {
    if (!e.repeat && !e.metaKey && !e.altKey && !e.ctrlKey && /^Digit[1-9]$/.test(code)) {
      e.preventDefault()
      el('replies').querySelectorAll('button')[Number(code.slice(-1))-1]?.click()
    }
    return
  }
  if (binding) {
    e.preventDefault()
    if (!validCode.test(code)) {
      toast('请使用字母、数字、方向键、空格、Shift 或 Ctrl')
      return
    }
    const prev = Object.keys(binds).find((a) => binds[a] === code)
    if (prev) binds[prev] = binds[binding]
    binds[binding] = code
    binding = ''
    store('keys', binds)
    guide()
    return
  }
  if (!playing) return
  if (e.metaKey || e.altKey) return
  if (!Object.values(binds).includes(code)) return
  e.preventDefault()
  if (e.repeat) return
  held.add(code)
  if (code === binds.跳跃) player.jump()
  if (code === binds.切换蹲姿 && !player.fly) touch.state.low = !touch.state.low
  if (code === binds.切换视角) switchView()
  if (code === binds.自由航拍) {
    touch.reset()
    toggleFlight()
    showHints = 6
  }
  if (code === binds.全校俯瞰) overview()
  if (code === binds.坐下起身) interact()
  if (code === binds.校园地图) openMenu('map')
  if (code === binds.隐藏界面) hideUI = !hideUI
  if (code === binds.拍照) shot()
  if (code === binds.回到起点) teleport(0)
})
window.addEventListener('keyup', (e) => held.delete(normalize(e.code)))
window.addEventListener('blur', () => {
  if (playing) openMenu('pause')
})
document.addEventListener('visibilitychange', () => {
  if(document.hidden)audio.sleep()
  if (document.hidden && touring) pauseTour(true)
  if (document.hidden && playing) openMenu('pause')
})
window.addEventListener('pagehide',()=>{audio.sleep();save()})
function updateHUD() {
  hud.hidden = hideUI || !playing
  if (hud.hidden) return
  const p = player.active
  function display(id: string, text: string) {
    if (el(id).textContent !== text) el(id).textContent = text
  }
  const place = locationName(p.x, p.z, p.y)
  display('loc', schoolmates.some(site => site.name === place) ? '校训石旁' : place)
  display(
    'mode',
    player.fly
      ? '自由航拍'
      : player.seat
        ? '就座'
        : player.crouch
          ? '蹲下'
          : prefs.third
            ? '第三人称'
            : '第一人称',
  )
  el('dot').hidden = prefs.third && !player.fly
  const nearby = canChat()
  const interaction = nearby === wang ? '和王志楠对话'
    : nearby ? (companion.nearbyStop(player) ? '倪文一 · 可打卡' : '和倪文一互动')
    : player.seat ? '起身' : player.nearby ? '坐下' : ''
  const active=companion.mode!=='idle'
  el('buddyBtn').hidden=!active || !!player.fly
  const destination=companion.destination
  const detail=companion.mode==='waiting'
    ? '等候 '+Math.round(Math.hypot(p.x-companion.walker.x,p.z-companion.walker.z))+' m'
    : destination ? destination.name+' · '+Math.round(Math.hypot(p.x-destination.x,p.z-destination.z))+' m'
    : '同行中'
  display('buddyBtn','倪文一 · '+detail)
  display('tip', interaction ? keyLabel(binds.坐下起身) + ' · ' + interaction : '')
  el('actBtn').hidden = !interaction
  hud.classList.toggle('nearStudent', !!nearby)
  display('actBtn', interaction)
  display('lowBtn', player.fly ? '下降' : '蹲下')
  display('jumpBtn', player.fly ? '上升' : '跳跃')
  display('camBtn', player.fly ? '返回' : '视角')
  const key = (action: string) => '<kbd>' + keyLabel(binds[action]) + '</kbd>'
  const hint =
    showHints <= 0 || nearby
      ? ''
      : player.fly
        ? key('跳跃') + '上升 ' + key('蹲下') + '下降 ' + key('全校俯瞰') + '全景 ' + key('自由航拍') + '返回'
        : '<kbd>' +
          ['前进', '向左', '后退', '向右'].map((a) => keyLabel(binds[a])).join(' ') +
          '</kbd>移动 ' +
          key('奔跑') +
          '跑 ' +
          (innerWidth >= 700 ? key('跳跃') + '跳跃 ' : '') +
          key('切换视角') +
          '视角 ' +
          key('校园地图') +
          '地图 <kbd>Esc</kbd>暂停'
  if (el('hint').innerHTML !== hint) el('hint').innerHTML = hint
}
let westCardNear=false
function simulate(dt: number) {
  const down = (action: string) => held.has(binds[action])
  const joy = touch.state
  const input = {
    right: Number(down('向右')) - Number(down('向左')) + joy.x,
    forward: Number(down('前进')) - Number(down('后退')) + joy.z,
    low: down('蹲下') || joy.low,
    up: down('跳跃') || joy.up,
    run: down('奔跑') || joy.run,
  }
  const step = Math.floor(player.stride / Math.PI)
  player.step(dt, input)
  const cardNear=!player.fly&&player.grounded&&Math.abs(player.z-northWestGate.z)<1.85 &&
    northWestGate.laneCenters.some(x=>Math.abs(player.x-x)<.45)
  if(cardNear&&!westCardNear)toast('校园卡感应成功 · 请通行')
  westCardNear=cardNear
  const peer=companion.walker,oldPeer=Math.floor(peer.stride/Math.PI),wasGrounded=peer.grounded
  companion.step(player,dt)
  if(companion.separation) {
    companion.takeNotice()
    toast('倪文一：我在原地等你，地图上找金点。')
  }
  const contact=footContact(player,step)
  if(contact)audio.play(contact,{speed:player.speed,crouching:player.crouch,impact:player.landingForce},player)
  const peerContact=footContact(peer,oldPeer)
  if(!player.fly&&peerContact&&(peerContact!=='land'||!wasGrounded))audio.play(peerContact,{speed:peer.speed,crouching:peer.crouch,impact:peer.landingForce},peer,false)
  saveTimer += dt
  if (saveTimer >= 3) {
    saveTimer = 0
    save()
  }
  showHints -= dt
}
const anchor = new T.Vector3(),
  end = new T.Vector3(),
  forward = new T.Vector3()
const namePoint = new T.Vector3()
const tags = [[companion.walker, el('nameTag')], [wang, el('wangTag')]] as const
function showName() {
  for (const [, tag] of tags) tag.hidden = true
  if (hud.hidden || player.fly) return
  let previous: { x: number, distance: number, tag: HTMLElement } | undefined
  for (const [site, tag] of tags) {
    const distance = Math.hypot(player.x-site.x, player.z-site.z)
    if (distance > 12) continue
    if (armFraction(camera.position, {x:site.x,y:site.y+1.55,z:site.z}, world.blocks) < .95) continue
    camera.updateMatrixWorld()
    const { x, y, z } = namePoint.set(site.x,site.y+(site === wang ? 2.01 : 1.96),site.z).project(camera)
    if (Math.abs(x) > .9 || y > .83 || y < -.86 || Math.abs(z)>1) continue
    if (previous && Math.abs(x - previous.x) * canvas.clientWidth < 152) {
      if (distance > previous.distance) continue
      previous.tag.hidden = true
    }
    tag.style.left = (1+x)*50 + '%'
    tag.style.top = (1-y)*50 + '%'
    tag.hidden = false
    previous = { x, distance, tag }
  }
}
function view(dt: number) {
  const p = player
  const point = playing ? p.sample(clamp(accumulator * 120, 0, 1)) : p
  const groundedFloor = p.grounded ? p.y : p.floor
  footY = T.MathUtils.damp(footY, point.y, p.grounded ? 24 : 42, dt)
  eye = T.MathUtils.damp(eye, p.seat ? 1.31 : p.crouch ? 1.01 : 1.59, 14, dt)
  const wantsSprintLens=playing && prefs.third && !reduced && !p.fly && !p.seat && !dialog
  sprintLens=T.MathUtils.damp(sprintLens,wantsSprintLens ? 2.55*T.MathUtils.smoothstep(p.speed,3.6,6.6):0,3.5,dt)
  const mate=companion.walker, gesture=companion.gesture
  const gesturing=gesture>.05 && Math.hypot(p.x-mate.x,p.z-mate.z)<4.4
  hero.pose(p, clock, dt, footY, point, groundedFloor, gesturing?mate:undefined,gesturing?gesture:0)
  hero.root.visible = true
  hero.root.userData.shadowOnly=playing&&!dialog&&!home&&!touring&&!p.fly
  const portrait = camera.aspect < 1
  const talking=dialog==='talk'
  const matePoint=playing&&companion.mode==='following'?mate.sample(clamp(accumulator*120,0,1)):mate
  const wangTalking = talking && speaker === wang
  updateWang(p, reduced ? 0 : clock, wangTalking, wangTalking && pair)
  const look = talking || gesturing || (mate.speed<.15 && Math.hypot(p.x-mate.x,p.z-mate.z)<4) ? p : undefined
  ni.pose(mate,reduced?0:clock,dt,matePoint.y,matePoint,mate.grounded?mate.y:mate.floor,look,gesture,talking&&!wangTalking,wangTalking&&pair)
  ni.root.visible = !wangTalking || pair
  if (!ni.root.visible) ni.shadow.visible = false
  if (wangTalking) {
    hero.root.visible = hero.shadow.visible = false
    if (pair) {
      // Face the lens immediately, even when saving on the first frame.
      ni.root.rotation.y = Math.PI - .12
      const frame = schoolmatePhoto(camera.aspect)
      camera.fov = frame.fov
      camera.position.set(frame.x, frame.cameraY, frame.z + frame.distance)
      camera.lookAt(frame.x, frame.aimY, frame.z)
    } else {
      camera.fov = portrait ? 48 : 27
      camera.position.set(wang.x, 1.68, wang.z+1.32)
      const offset = portrait ? 0 : .15*camera.aspect
      camera.lookAt(wang.x+offset, portrait ? 1.28 : 1.58, wang.z)
    }
  } else if (talking) {
    hero.root.visible = hero.shadow.visible = false
    camera.fov = portrait ? 48 : 27
    const dx=p.x-mate.x,dz=p.z-mate.z,d=Math.max(.1,Math.hypot(dx,dz))
    const x=dx/d,z=dz/d
    anchor.set(mate.x,mate.y+1.58,mate.z)
    end.set(mate.x+x*1.44,mate.y+1.62,mate.z+z*1.44)
    camera.position.copy(anchor).lerp(end,Math.max(.14,armFraction(anchor,end,blocks)-.025))
    const offset=portrait?0:.14*camera.aspect
    camera.lookAt(mate.x+z*offset,mate.y+(portrait?1.24:1.53),mate.z-x*offset)
  } else if (home) {
    // A calm, asymmetric establishing shot: the campus itself is the cover,
    // not the player's back. The two classmates remain visible at the stone.
    hero.root.visible=hero.shadow.visible=false
    camera.fov = portrait ? 64 : 49
    camera.position.set(portrait ? -1.0 : -4.1, 1.72, portrait ? -29.4 : -32.7)
    camera.lookAt(portrait ? -.6 : -6.1, 2.83, -56)
    if(!reduced)camera.rotateY(Math.sin(clock*.24)*.006)
  } else {
    const third = prefs.third && !p.fly
    camera.fov = prefs.fov + (third && !reduced ? Math.round(sprintLens*64)/64:0)
    const tilt = third ? clamp(p.pitch - 0.086, -1.36, 1.14) : p.pitch
    camera.rotation.set(tilt, -p.heading, 0, 'YXZ')
    camera.getWorldDirection(forward)
    anchor.set(p.seat?.x ?? point.x, footY + eye, p.seat?.z ?? point.z)
    if (p.fly) camera.position.copy(p.fly)
    else if (!third) {
      hero.root.visible = false
      camera.position.copy(anchor)
      if (prefs.bob && !reduced && p.grounded)
        camera.position.y += 0.025 * Math.sin(p.stride * 2) * Math.min(1, p.speed / 2)
    } else {
      anchor.y -= 0.16
      end.copy(anchor).addScaledVector(forward, -zoom)
      const limit = zoom * boomFraction(anchor,end,blocks,p.y,lensRadius(camera.fov,camera.aspect))
      arm = cameraBoom.update(arm,limit,dt)
      camera.position.copy(anchor).addScaledVector(forward, -arm)
      const {x, z} = camera.position
      const floor = passageFloor(x, z, p.y) ?? yardGrade(x, z)
      camera.position.y = Math.max(floor + 0.16, camera.position.y)
      hero.root.visible = arm > 0.54
    }
  }
  if(talking) picture.focus(wangTalking?(pair?schoolmatePhoto(camera.aspect).distance:1.32):1.44,5.6)
  else if(home)picture.focus(camera.position.distanceTo(namePoint.set(0,1.64,-54)),4)
  else picture.focus(0)
  camera.near = p.fly ? Math.max(0.08, (camera.position.y - 25) * 0.1) : 0.065
  if (camera.fov !== projectedFov || camera.near !== projectedNear) {
    projectedFov = camera.fov
    projectedNear = camera.near
    camera.updateProjectionMatrix()
  }
  showName()
  if (lighting.follow(camera)) renderer.shadowMap.needsUpdate = true
  if (world.animate(reduced ? 0 : clock, camera.position)) renderer.shadowMap.needsUpdate = true
}
let sprintLens=0
let last = 0, lastHud = -1, projectedFov = NaN, projectedNear = NaN
const bench=localBenchmark(canvas,()=>({version:document.querySelector('footer span')?.textContent,quality:['低','中','高'][prefs.quality],mode:playing?'walk':touring?'tour':'other'}))
function frame(now: number) {
  requestAnimationFrame(frame)
  if (!playing && !touring && dialog !== 'talk' && now - last < 1000 / (home && !dialog && !reduced ? 30 : 8)) return
  const prior = last
  const dt = clamp((now - last) * 0.001, 0, 0.1)
  last = now
  if (playing || dialog === 'talk' || (home && !dialog)) clock += dt
  if (playing) {
    accumulator += dt
    while (accumulator >= 1 / 120) {
      simulate(1 / 120)
      accumulator -= 1 / 120
    }
    if (clock - lastHud >= .095 || now - prior > 180) {
      updateHUD()
      lastHud = clock
    }
  }
  weather.time.value=reduced?0:touring?shotIndex*seconds+elapsed:clock
  if (touring) {
    projectedFov = NaN
    tourFrame(dt)
  } else view(dt)
  audio.scene(document.hidden?'off':playing?'explore':dialog==='talk'?'talk':touring&&!paused?'tour':'off')
  audio.listen(camera.position,camera.quaternion,touring||player.fly?camera.position:player)
  sunActors(scene).update(lighting.sunDir,camera.position,prefs.quality)
  picture.render(!playing)
  bench?.(performance.now())
  el('loading').hidden = true
}
showHome()
requestAnimationFrame(frame)

}
