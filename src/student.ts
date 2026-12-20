import { yardGrade } from './layout.ts'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Walker } from './motion.ts'

export function student(scene: T.Scene) {
  const root = new T.Group()
  scene.add(root)
  const navy = '#162a50',
    maroon = '#93243c',
    white = '#fff8eb',
    hair = '#271d23',
    skin = '#eda87d',
    bag = '#25395b',
    edge = '#14253e'
  function joint(parent: T.Group, x: number, y: number, z: number) {
    const g = new T.Group()
    g.position.set(x, y, z)
    parent.add(g)
    return g
  }
  function piece(p: T.Group, g: T.BufferGeometry, c: string, x: number, y: number, z: number) {
    const mesh = new T.Mesh(g, new T.MeshStandardMaterial({ color: c, roughness: 0.8 }))
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    p.add(mesh)
    return mesh
  }
  function soft(
    p: T.Group,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.023,
  ) {
    return piece(p, new RoundedBoxGeometry(w, h, d, 2, r), c, x, y, z)
  }
  function oval(p: T.Group, c: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = piece(p, new T.SphereGeometry(1, 16, 12), c, x, y, z)
    mesh.scale.set(w, h, d)
    return mesh
  }
  const hips = joint(root, 0, 0.88, 0),
    chest = joint(hips, 0, 0.04, 0)
  soft(hips, navy, 0, 0, 0, 0.355, 0.21, 0.23, 0.089)
  soft(chest, white, 0, 0.26, 0, 0.396, 0.58, 0.251, 0.09)
  soft(chest, maroon, 0, 0.43, 0, 0.445, 0.166, 0.265, 0.06)
  soft(chest, navy, 0, 0.022, 0, 0.38, 0.081, 0.24)
  soft(chest, maroon, 0, 0.286, -0.13, 0.013, 0.47, 0.014)
  oval(chest, skin, 0, 0.59, 0, 0.079, 0.123, 0.086)
  oval(chest, maroon, 0, 0.545, 0, 0.139, 0.065, 0.129)
  const head = joint(chest, 0, 0.64, 0)
  oval(head, skin, 0, 0.076, -0.013, 0.125, 0.157, 0.129)
  oval(head, hair, 0, 0.139, 0.021, 0.142, 0.142, 0.15)
  oval(head, hair, 0, 0.078, 0.072, 0.125, 0.113, 0.09)
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4
    oval(
      head,
      i % 3 ? hair : '#352629',
      Math.cos(a) * 0.099,
      0.144 + 0.022 * Math.sin(i * 14),
      Math.sin(a) * 0.111,
      0.055,
      0.079,
      0.055,
    ).rotation.z = 0.45
  }
  for (const s of [-1, 1]) {
    oval(head, skin, 0.12 * s, 0.051, -0.006, 0.02, 0.038, 0.028)
    oval(head, hair, 0.049 * s, 0.067, -0.133, 0.011, 0.016, 0.008)
    oval(head, hair, 0.052 * s, 0.096, -0.132, 0.025, 0.006, 0.007)
  }
  oval(head, '#ac604f', 0, 0.004, -0.127, 0.023, 0.004, 0.005)
  // School bag with straps, an outer pocket and a stitched name patch.
  for (const s of [-1, 1]) {
    soft(chest, edge, s * 0.154, 0.43, 0.01, 0.06, 0.228, 0.317, 0.029).rotation.z = s * 0.14
    soft(chest, bag, s * 0.163, 0.266, -0.11, 0.052, 0.28, 0.04).rotation.z = s * 0.15
  }
  soft(chest, edge, 0, 0.31, 0.19, 0.334, 0.458, 0.19, 0.081)
  soft(chest, bag, 0, 0.31, 0.208, 0.321, 0.442, 0.194, 0.08)
  soft(chest, edge, 0, 0.234, 0.296, 0.276, 0.2, 0.08, 0.035)
  soft(chest, '#405477', 0, 0.226, 0.304, 0.266, 0.17, 0.078, 0.032)
  soft(chest, '#efab52', 0, 0.394, 0.307, 0.083, 0.052, 0.012, 0.006)
  soft(chest, white, 0, 0.39, 0.315, 0.044, 0.009, 0.006)
  soft(chest, '#e5893e', 0.103, 0.289, 0.35, 0.015, 0.065, 0.012)
  const limbs = [-1, 1].map((s) => {
    const thigh = joint(hips, 0.095 * s, 0, 0),
      calf = joint(thigh, 0, -0.406, 0)
    const arm = joint(chest, s * 0.235, 0.455, 0),
      forearm = joint(arm, 0, -0.303, 0)
    soft(thigh, navy, 0, -0.17, 0, 0.174, 0.519, 0.205, 0.078)
    soft(calf, navy, 0, -0.171, 0, 0.152, 0.438, 0.161, 0.066)
    soft(thigh, white, s * 0.086, -0.193, 0, 0.009, 0.397, 0.023)
    soft(calf, white, s * 0.075, -0.178, 0, 0.009, 0.354, 0.023)
    const shoe = joint(calf, 0, -0.394, 0)
    soft(shoe, white, 0, -0.007, -0.049, 0.156, 0.125, 0.269, 0.051)
    soft(shoe, edge, 0, -0.064, -0.05, 0.161, 0.038, 0.276, 0.016)
    soft(shoe, maroon, 0, 0.005, 0.077, 0.092, 0.036, 0.016)
    soft(arm, white, 0, -0.104, 0, 0.151, 0.396, 0.177, 0.072)
    soft(arm, maroon, 0, 0.012, 0, 0.16, 0.195, 0.188, 0.069)
    soft(arm, maroon, s * 0.071, -0.161, 0, 0.015, 0.255, 0.012)
    soft(forearm, white, 0, -0.108, 0, 0.13, 0.33, 0.141, 0.061)
    soft(forearm, maroon, s * 0.062, -0.116, 0, 0.012, 0.24, 0.012)
    for (const stripe of [-0.028, 0.028]) {
      soft(arm, maroon, s * 0.071, -0.159, stripe, 0.012, 0.258, 0.014)
      soft(forearm, maroon, s * 0.061, -0.116, stripe, 0.012, 0.24, 0.014)
    }
    soft(forearm, maroon, 0, -0.247, 0, 0.124, 0.056, 0.13)
    oval(forearm, skin, 0, -0.313, 0, 0.05, 0.083, 0.055)
    return { s, thigh, calf, shoe, arm, forearm }
  })
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.36, 28),
    new T.MeshBasicMaterial({ color: '#311e30', transparent: true, opacity: 0.24, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  scene.add(shadow)
  let pace = 0,
    low = 0,
    jog = 0
  function pose(p: Walker, t: number, dt: number, footY: number) {
    const sit = !!p.seat,
      air = !p.grounded,
      run = p.speed > 3.5
    const approach = 1 - Math.exp(-dt * 14)
    pace += ((air || sit ? 0 : Math.min(1, p.speed * 0.65)) - pace) * approach
    low += ((p.crouch ? 1 : 0) - low) * approach
    jog += ((run ? 1 : 0) - jog) * approach
    const angle = p.seat?.heading ?? p.facing
    root.rotation.y = -angle
    root.position.set(p.seat?.x ?? p.x, p.seat ? yardGrade(p.seat.x,p.seat.z) : footY, p.seat?.z ?? p.z)
    shadow.visible = p.grounded && !sit
    shadow.position.set(p.x, p.y + 0.028, p.z)
    const extension = pace * Math.sin(p.stride) ** 2
    hips.position.y = sit
      ? 0.57
      : 0.88 - 0.375 * low - extension * (0.084 + 0.047 * jog) * (1 - low) + jog * 0.038 * (1 - extension)
    hips.position.z = low * 0.13
    chest.rotation.x = sit ? -0.06 : -0.48 * low - (0.072 + 0.138 * jog) * pace
    chest.position.y = 0.04 + Math.sin(t * 2.5) * 0.004
    head.rotation.x = -chest.rotation.x * 0.75 - p.pitch * 0.34
    for (const { s, thigh, calf, shoe, arm, forearm } of limbs) {
      const swing = s * Math.sin(p.stride) * pace
      // Solve hip and knee angles for the target foot position.
      const reach = swing * (0.368 + 0.108 * jog - 0.129 * low) + hips.position.z
      const lift = Math.max(0, s * Math.cos(p.stride)) * pace * (0.131 + 0.175 * jog)
      const drop = hips.position.y - 0.083 - lift
      const length = Math.min(0.8, Math.hypot(reach, drop))
      const knee = Math.acos(
        T.MathUtils.clamp((length ** 2 - 0.406 ** 2 - 0.394 ** 2) / (2 * 0.406 * 0.394), -1, 1),
      )
      const hip = Math.atan2(reach, drop) + Math.atan2(0.394 * Math.sin(knee), 0.406 + 0.394 * Math.cos(knee))
      thigh.rotation.x = sit ? 1.57 : air ? 0.57 + 0.35 * s : hip
      calf.rotation.x = sit ? -0.06 : air ? -0.88 : -knee
      shoe.rotation.x = air ? 0 : -thigh.rotation.x - calf.rotation.x
      arm.rotation.z = s * (0.078 + (air ? 0.74 : 0.03 * pace))
      arm.rotation.x = sit ? 0.29 : air ? -0.48 * s : -swing * (0.56 + 0.27 * jog) - 0.11 - 0.41 * jog * pace
      forearm.rotation.x = sit ? 1.21 : 0.23 + (0.31 + 0.77 * jog) * pace + low * 0.63
    }
  }
  return { root, pose, shadow }
}
