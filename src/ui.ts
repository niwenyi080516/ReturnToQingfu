export const el = (id: string) => document.getElementById(id)!
const paths: Record<string, string> = {
  play: '<path fill="currentColor" d="M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z"/>',
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  keys: '<rect x="1.5" y="5" width="21" height="14" rx="3"/><path d="M5 9h.1M9 9h.1M13 9h.1M17 9h.1M5 12h.1M9 12h.1M13 12h.1M17 12h.1M8 15.5h8"/>',
  settings:
    '<path d="M10 2h4l.7 2.6 2 .9 2.6-.8 2 3.6-2 2v3.4l2 2-2 3.6-2.6-.8-2 .9L14 22h-4l-.7-2.6-2-.9-2.6.8-2-3.6 2-2v-3.4l-2-2 2-3.6 2.6.8 2-.9Z"/><circle cx="12" cy="12" r="3.4"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8M19 5q6 7 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5"/>',
  full: '<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  pause: '<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  map: '<path d="M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6-12v15"/>',
}
export const icon = (name: string) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  paths[name] +
  '</svg>'
document.querySelectorAll<HTMLElement>('[data-icon]').forEach((i) => (i.outerHTML = icon(i.dataset.icon!)))
export const defaults: Record<string, string> = {
  前进: 'KeyW',
  后退: 'KeyS',
  向左: 'KeyA',
  向右: 'KeyD',
  奔跑: 'ShiftLeft',
  跳跃: 'Space',
  蹲下: 'ControlLeft',
  切换蹲姿: 'KeyC',
  切换视角: 'KeyV',
  坐下起身: 'KeyE',
  自由航拍: 'KeyF',
  全校俯瞰: 'KeyB',
  校园地图: 'KeyM',
  隐藏界面: 'KeyH',
  拍照: 'KeyP',
  回到起点: 'KeyR',
}
export function keyLabel(code: string) {
  return (
    ({ Space: '空格', ControlLeft: 'Ctrl', ShiftLeft: 'Shift' } as Record<string, string>)[code] ??
    code.replace(/^Key|^Digit/, '')
  )
}
export function load(key: string) {
  try {
    return JSON.parse(localStorage.getItem('qingfu-v1-' + key) ?? 'null')
  } catch {
    return null
  }
}
export function store(key: string, value: unknown) {
  try {
    localStorage.setItem('qingfu-v1-' + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
let timer = 0
export function toast(text: string) {
  el('toast').textContent = text
  el('toast').hidden = false
  clearTimeout(timer)
  timer = window.setTimeout(() => (el('toast').hidden = true), 2100)
}
export function touchControls(look: (dx: number, dy: number) => void) {
  const stick = el('stick'),
    knob = stick.firstElementChild as HTMLElement
  const state = { x: 0, z: 0, run: false, low: false, up: false }
  let thumb = -1,
    finger = -1,
    px = 0,
    py = 0
  function axes(x: number, y: number) {
    return document.body.classList.contains('rotated') ? [y,-x] : [x,y]
  }
  function move(e: PointerEvent) {
    if (e.pointerId !== thumb) return
    const rect = stick.getBoundingClientRect()
    const [dx,dy] = axes(e.clientX - rect.x - rect.width / 2, e.clientY - rect.y - rect.height / 2)
    const travel = rect.width * 0.3
    const mag = Math.max(travel, Math.hypot(dx, dy))
    state.x = dx / mag
    state.z = -dy / mag
    knob.style.transform = 'translate(' + travel * state.x + 'px,' + -travel * state.z + 'px)'
  }
  function release() {
    thumb = -1
    state.x = state.z = 0
    knob.style.transform = ''
  }
  stick.onpointerdown = (e) => {
    thumb = e.pointerId
    stick.setPointerCapture(thumb)
    move(e)
  }
  stick.onpointermove = move
  stick.onlostpointercapture = release
  const canvas = el('game')
  canvas.onpointerdown = (e) => {
    if (document.pointerLockElement || finger !== -1) return
    finger = e.pointerId
    px = e.clientX
    py = e.clientY
    canvas.setPointerCapture(finger)
  }
  canvas.onpointermove = (e) => {
    if (e.pointerId !== finger || document.pointerLockElement) return
    const [dx,dy] = axes(e.clientX - px, e.clientY - py)
    look(dx * 1.8, dy * 1.8)
    px = e.clientX
    py = e.clientY
  }
  canvas.onlostpointercapture = () => {
    finger = -1
  }
  el('runBtn').onclick = () => {
    state.run = !state.run
    el('runBtn').classList.toggle('on', state.run)
  }
  return {
    state,
    reset() {
      release()
      finger = -1
      state.low = state.run = state.up = false
      el('runBtn').classList.remove('on')
      el('lowBtn').classList.remove('on')
    },
  }
}
