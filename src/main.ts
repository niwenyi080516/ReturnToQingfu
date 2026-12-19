import * as T from 'three'
import { campus } from './world.ts'
import { Walker, armFraction, clamp, landmarks, locationName, surface } from './motion.ts'
import { student } from './student.ts'
import { Footsteps } from './audio.ts'
import { el, icon, defaults, keyLabel, load, store, toast, touchControls } from './ui.ts'

const canvas = el('game') as HTMLCanvasElement
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(62, 1, 0.045, 250)
function init() {
  try {
    return new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  } catch (err) {
    el('loading').textContent = '无法启动 3D 场景，请使用开启硬件加速的新版 Chrome 或 Edge。'
    throw err
  }
}
const renderer = init()
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false
const world = campus(scene),
  hero = student(scene),
  player = new Walker(world.blocks, world.seats)
const audio = new Footsteps()
const mobile = matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints > 0 && innerWidth < 1050)
document.body.classList.toggle('mobile', mobile)
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
const prefs = {
  sensitivity: 100,
  volume: 55,
  fov: 62,
  bob: !reduced,
  quality: mobile ? 1 : 2,
  third: true,
  ...load('settings'),
}
const validCode = /^(Key[A-Z]|Digit\d|Space|ShiftLeft|ControlLeft|Arrow(Up|Down|Right|Left))$/
const binds = { ...defaults }
const custom = load('keys')
if (custom && Object.keys(defaults).every((action) => validCode.test(custom[action]))) {
  for (const action of Object.keys(binds)) binds[action] = custom[action]
}
let saved = load('position')
if (!saved || !player.restore(saved)) saved = null
player.reset()
let home = true,
  playing = false,
  hideUI = false,
  dialog = '',
  binding = '',
  wasLocked = false,
  pointerReady = 0
let footY = 0,
  eye = 1.59,
  arm = 3.65,
  zoom = 3.65,
  clock = 0,
  saveTimer = 0,
  showHints = 0
const held = new Set<string>()
const touch = touchControls(look)
const hud = el('hud'),
  body = el('body'),
  menu = el('modal')
function resize() {
  camera.aspect = innerWidth / innerHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio, [0.78, 1.15, 1.75][prefs.quality]))
  renderer.setSize(innerWidth, innerHeight, false)
  renderer.shadowMap.enabled = prefs.quality !== 0
  renderer.shadowMap.needsUpdate = true
  camera.updateProjectionMatrix()
}
function setVolume() {
  audio.volume = prefs.volume / 100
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
  prefs.volume = prefs.volume ? 0 : 55
  setVolume()
  store('settings', prefs)
  audio.unlock()
}
el('full').onclick = fullscreen
window.addEventListener('resize', resize)
resize()
setVolume()
function save() {
  if (home || !player.grounded) return false
  const { x, y, z } = player,
    { heading, pitch } = player.walkingView
  const data = { x, y, z, heading, pitch }
  if (store('position', data)) {
    saved = data
    return true
  }
  return false
}
function resetInput() {
  held.clear()
  touch.reset()
  player.jumpTime = 0
  player.vx = player.vz = player.speed = 0
}
function updateStart() {
  el('start').querySelector('span')!.textContent = saved ? '继续探索' : '进入校园'
}
function showHome() {
  home = true
  playing = false
  dialog = ''
  menu.hidden = hud.hidden = true
  player.reset()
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
  if (home) {
    if (saved) player.restore(saved)
    footY = player.y
    showHints = 11
  }
  audio.unlock()
  menu.hidden = el('home').hidden = el('tools').hidden = true
  dialog = ''
  home = false
  playing = true
  hideUI = false
  pointerReady = performance.now() + 100
  canvas.focus()
  lock()
  if (mobile && showHints > 10) toast('左侧摇杆移动，右侧滑动转向')
}
function teleport(i: number) {
  touch.reset()
  player.reset(landmarks[i])
  footY = player.y
  eye = 1.59
  arm = zoom
  renderer.shadowMap.needsUpdate = true
  save()
}
function switchView() {
  if (player.fly) {
    touch.reset()
    player.toggleFlight()
    return
  }
  prefs.third = !prefs.third
  store('settings', prefs)
  toast(prefs.third ? '第三人称' : '第一人称')
}
function shot() {
  renderer.render(scene, camera)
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
  if (mobile) body.innerHTML += '<p>左手摇杆移动，右手滑动转向。点按奔跑或蹲下切换状态。航拍时长按升降。</p>'
  for (const [action, code] of Object.entries(binds)) {
    const row = document.createElement('div')
    row.className = 'row'
    row.textContent = action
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
    range('脚步音量', 'volume', 0, 100, '%') +
    '<label class="row">第一人称走路晃动<input data-pref="bob" type="checkbox" ' +
    (prefs.bob ? 'checked' : '') +
    '></label>' +
    '<label class="row">画质<select data-pref="quality"><option value="0">流畅</option><option value="1">均衡</option><option value="2">高清</option></select></label>'
  body.querySelector('select')!.value = String(prefs.quality)
  body.querySelectorAll<HTMLInputElement>('[data-pref]').forEach((input) => {
    input.oninput = () => {
      const name = input.dataset.pref!
      prefs[name] = input.type === 'checkbox' ? input.checked : Number(input.value)
      if (input.type === 'range')
        input.nextElementSibling!.textContent = input.value + (name === 'fov' ? '°' : '%')
      setVolume()
      if (name === 'quality') resize()
      store('settings', prefs)
    }
  })
  button('操作与按键', () => openMenu('guide'))
  button('切换全屏', fullscreen)
}
function map() {
  const chart = document.createElement('div')
  chart.className = 'map'
  body.append(chart)
  const percent = (n: number) => n + '%'
  landmarks.forEach((site, i) => {
    const b = button(site.name, () => {
      teleport(i)
      resume()
    })
    b.style.left = percent([40, 39, 77, 18][i])
    b.style.top = percent([82, 19, 52, 54][i])
    chart.append(b)
  })
  const pin = document.createElement('b')
  pin.style.left = percent(clamp(((player.x + 32) / 84) * 100, 3, 97))
  pin.style.top = percent(clamp(((player.z + 30) / 55) * 100, 3, 97))
  chart.append(pin)
  const p = document.createElement('p')
  p.textContent = '蓝点为人物位置。选择地点即可传送。'
  body.append(p)
}
function openMenu(name: string) {
  if (playing) {
    save()
    resetInput()
  }
  playing = false
  binding = ''
  dialog = name
  menu.hidden = false
  hud.hidden = true
  if (document.pointerLockElement) document.exitPointerLock()
  el('heading').textContent = (
    { pause: '已暂停', guide: '操作指南', options: '游戏设置', map: '校园地图' } as Record<string, string>
  )[name]
  body.replaceChildren()
  if (name === 'guide') guide()
  if (name === 'options') settings()
  if (name === 'map') map()
  if (name === 'pause') {
    button('继续探索', resume, true)
    button('校园地图', () => openMenu('map'))
    button(player.fly ? '返回人物' : '自由航拍', () => {
      player.toggleFlight()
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
  if (dialog === 'pause' || dialog === 'map') resume()
  else openMenu('pause')
}
el('close').onclick = back
menu.onclick = (e) => {
  if (e.target === menu) back()
}
el('start').onclick = resume
el('guide').onclick = () => openMenu('guide')
el('options').onclick = () => openMenu('options')
el('mapBtn').onclick = () => openMenu('map')
el('pauseBtn').onclick = () => openMenu('pause')
el('camBtn').onclick = switchView
el('actBtn').onclick = () => player.interact()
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
  if (code === 'Escape') {
    if (!e.repeat) {
      if (dialog) back()
      else if (playing) openMenu('pause')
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
    player.toggleFlight()
    showHints = 6
  }
  if (code === binds.坐下起身) player.interact()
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
  if (document.hidden && playing) openMenu('pause')
})
window.addEventListener('pagehide', save)
function updateHUD() {
  hud.hidden = hideUI || !playing
  if (hud.hidden) return
  const p = player.active
  function display(id: string, text: string) {
    if (el(id).textContent !== text) el(id).textContent = text
  }
  display('loc', locationName(p.x, p.z))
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
  const interaction = player.seat ? '起身' : player.nearby ? '坐下' : ''
  display('tip', interaction ? keyLabel(binds.坐下起身) + ' · ' + interaction : '')
  el('actBtn').hidden = !interaction
  display('actBtn', interaction)
  display('lowBtn', player.fly ? '下降' : '蹲下')
  display('jumpBtn', player.fly ? '上升' : '跳跃')
  display('camBtn', player.fly ? '返回' : '视角')
  const key = (action: string) => '<kbd>' + keyLabel(binds[action]) + '</kbd>'
  const hint =
    showHints <= 0
      ? ''
      : player.fly
        ? key('跳跃') + '上升 ' + key('蹲下') + '下降 ' + key('自由航拍') + '返回'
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
  if (!player.fly && (player.landed || Math.floor(player.stride / Math.PI) !== step))
    audio.play(surface(player.x, player.z), player.landed)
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
function view(dt: number) {
  const p = player
  footY = T.MathUtils.damp(footY, p.y, p.grounded ? 22 : 55, dt)
  eye = T.MathUtils.damp(eye, p.seat ? 1.31 : p.crouch ? 1.01 : 1.59, 14, dt)
  hero.pose(p, clock, dt, footY)
  hero.root.visible = true
  const portrait = camera.aspect < 1
  if (home) {
    camera.fov = portrait ? 63 : 50
    camera.position.set(portrait ? 0 : -1.54, 1.46, portrait ? 18.15 : 18.99)
    camera.rotation.set(
      0.105 + (reduced ? 0 : Math.sin(clock * 0.27) * 0.006),
      portrait ? Math.atan(camera.aspect * 0.35) : 0.018,
      0,
      'YXZ',
    )
  } else {
    const third = prefs.third && !p.fly
    camera.fov = prefs.fov
    const tilt = third ? clamp(p.pitch - 0.086, -1.36, 1.14) : p.pitch
    camera.rotation.set(tilt, -p.heading, 0, 'YXZ')
    camera.getWorldDirection(forward)
    anchor.set(p.seat?.x ?? p.x, footY + eye, p.seat?.z ?? p.z)
    if (p.fly) camera.position.copy(p.fly)
    else if (!third) {
      hero.root.visible = false
      camera.position.copy(anchor)
      if (prefs.bob && p.grounded)
        camera.position.y += 0.025 * Math.sin(p.stride * 2) * Math.min(1, p.speed / 2)
    } else {
      anchor.y -= 0.16
      end.copy(anchor).addScaledVector(forward, -zoom)
      const limit = zoom * armFraction(anchor, end, world.blocks)
      arm = Math.min(limit, T.MathUtils.damp(arm, limit, 10, dt))
      camera.position.copy(anchor).addScaledVector(forward, -arm)
      camera.position.y = Math.max(0.16, camera.position.y)
      hero.root.visible = arm > 0.54
    }
  }
  camera.updateProjectionMatrix()
  world.animate(reduced ? 0 : clock, camera)
}
let last = 0,
  accumulator = 0,
  lastShadow = -1
function frame(now: number) {
  requestAnimationFrame(frame)
  if (!playing && now - last < 1000 / (home && !dialog && !reduced ? 30 : 8)) return
  const dt = clamp((now - last) * 0.001, 0, 0.1)
  last = now
  if (playing || (home && !dialog)) clock += dt
  if (playing) {
    accumulator += dt
    while (accumulator >= 1 / 120) {
      simulate(1 / 120)
      accumulator -= 1 / 120
    }
    updateHUD()
  }
  view(dt)
  if (playing && clock - lastShadow > 0.05) {
    renderer.shadowMap.needsUpdate = true
    lastShadow = clock
  }
  renderer.render(scene, camera)
  el('loading').hidden = true
}
showHome()
requestAnimationFrame(frame)
