import { ankle, runWeight, stepScale } from './gait.ts'
import { classmate, yardGrade } from './layout.ts'
import * as T from 'three'
import type { Walker } from './motion.ts'

function rig(scene: T.Scene, models: T.Group | undefined, face: 'NiHead' | 'PlayerHead') {
  const root = new T.Group()
  scene.add(root)
  function joint(parent: T.Object3D, name: string, x: number, y: number) {
    const bone = new T.Bone()
    bone.name = name
    bone.position.set(x, y, 0)
    parent.add(bone)
    return bone
  }
  // Preserve the IK solver's axes while reusing Blender's continuous skin weights.
  const hips = joint(root, 'Hips', 0, .88)
  const chest = joint(hips, 'Chest', 0, .04)
  const head = joint(chest, 'Head', 0, .64)
  const limbs = [-1, 1].map(s => {
    const side = s < 0 ? 'L' : 'R'
    const thigh = joint(hips, 'Thigh'+side, .095*s, 0)
    const calf = joint(thigh, 'Knee'+side, 0, -.406)
    const shoe = joint(calf, 'Foot'+side, 0, -.394)
    const arm = joint(chest, 'Arm'+side, .182*s, .495)
    const forearm = joint(arm, 'Elbow'+side, 0, -.303)
    return { s, thigh, calf, shoe, arm, forearm }
  })
  if (models) {
    const uniform = models.getObjectByName('Uniform')
    if (!(uniform instanceof T.SkinnedMesh)) throw Error('Missing student mesh')
    const mesh = new T.SkinnedMesh(uniform.geometry, uniform.material)
    const bones = uniform.skeleton.bones.map(({name}) => {
      const bone = root.getObjectByName(name)
      if (!(bone instanceof T.Bone)) throw Error('Missing joint '+name)
      return bone
    })
    root.add(mesh)
    root.updateMatrixWorld(true)
    mesh.bind(new T.Skeleton(bones))
    mesh.castShadow = mesh.receiveShadow = true
    function mount(name: string) {
      const source = models!.getObjectByName(name)
      if (!(source instanceof T.Mesh)) throw Error('Missing portrait part '+name)
      const part = source.clone()
      part.castShadow = part.receiveShadow = true
      if (name.startsWith('NiHead')) {
        // Soften the shadow cast by the fringe during dialogue.
        const material = source.material.clone() as T.MeshStandardMaterial
        material.onBeforeCompile = shader => {
          shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
            'outgoingLight = mix(diffuseColor.rgb * 0.87, outgoingLight, 0.56);\n#include <opaque_fragment>')
        }
        part.material = material
      }
      return part
    }
    const crest=mount('SchoolCrest')
    crest.position.y=-.92
    crest.castShadow=false
    chest.add(crest)
    if (face === 'PlayerHead') {
      const playerHead = mount(face)
      playerHead.position.y = -1.56
      head.add(playerHead)
    } else {
      const detail = new T.LOD()
      for (const [suffix, distance] of [['', 0], ['Far', 5.8]] as const) {
        const group = new T.Group()
        group.position.y = -1.56
        for (const name of ['NiHead', 'NiHair', 'NiFrames']) group.add(mount(name+suffix))
        detail.addLevel(group, distance, .1)
      }
      head.add(detail)
    }
  }
  limbs[0].shoe.name = 'leftAnkle'
  limbs[1].shoe.name = 'rightAnkle'
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.36, 28),
    new T.MeshBasicMaterial({ color: '#311e30', transparent: true, opacity: 0.24, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  scene.add(shadow)
  return { root, hips, chest, head, limbs, shadow }
}


export function niWenyi(scene: T.Scene, models: T.Group) {
  const { root, chest, head, limbs, shadow } = rig(scene, models, 'NiHead')
  const { x, z } = classmate
  root.position.set(x, .018, z)
  shadow.position.set(x, .026, z)
  root.rotation.y = Math.PI - .26
  for (const {s,arm,forearm,shoe} of limbs) {
    arm.rotation.z = s*.062
    arm.rotation.x = -.085 + s*.023
    forearm.rotation.x = .22 + s*.06
    shoe.rotation.y = -s*.105
  }
  return (p: Walker, t: number, talking: boolean) => {
    const dx = x-p.x, dz = p.z-z
    const near = Math.max(0,Math.min(1,(8-Math.hypot(dx,dz))/4))
    const yaw = talking ? 0 : T.MathUtils.clamp(Math.atan2(dx,dz),-1.2,1.2)
    chest.position.y = .04 + .003*Math.sin(t*2.7)
    chest.rotation.y = talking ? .14 : -.29*yaw*near
    head.rotation.y = .26 - chest.rotation.y - near*yaw + .021*Math.sin(t*1.7)
    head.rotation.x = -.04 + (talking ? .035 : .009)*Math.sin(t*3.7)
    head.rotation.z = .023*Math.sin(t*1.3)
  }
}

export function student(scene: T.Scene, models?: T.Group) {
  const { root, hips, chest, head, limbs, shadow } = rig(scene, models, 'PlayerHead')
  let pace = 0,
    low = 0,
    jog = 0,
    turn = 0,
    previousAngle = 0
  function pose(p: Walker, t: number, dt: number, footY: number) {
    const sit = !!p.seat,
      air = !p.grounded
    const angle = p.seat?.heading ?? p.facing
    const moving = !air && !sit && !p.fly && p.speed > 0.08
    const run = p.crouch ? 0 : runWeight(p.speed)
    const amount = moving ? stepScale(p.speed) * Math.min(1, p.speed / 0.7) : 0
    const delta = angle - previousAngle
    previousAngle = angle
    const yawRate = Math.atan2(Math.sin(delta), Math.cos(delta)) / Math.max(dt, 0.001)
    if (sit || p.fly || (p.stride === 0 && !moving)) pace = jog = turn = 0
    pace = T.MathUtils.damp(pace, amount, moving ? 19 : 16, dt)
    jog = T.MathUtils.damp(jog, run, 15, dt)
    low = T.MathUtils.damp(low, p.crouch ? 1 : 0, 16, dt)
    turn = T.MathUtils.damp(turn, moving ? T.MathUtils.clamp(yawRate * 0.045, -0.18, 0.18) : 0, 12, dt)
    root.rotation.y = -angle
    root.position.set(p.seat?.x ?? p.x, p.seat ? yardGrade(p.seat.x, p.seat.z) : footY, p.seat?.z ?? p.z)
    shadow.visible = p.grounded && !sit
    shadow.position.set(p.x, p.y + 0.028, p.z)

    const cycle = (p.stride / (2 * Math.PI)) % 1
    const swing = -Math.cos(p.stride + 0.09 + 0.39 * jog) * pace
    const transfer = -Math.sin(p.stride + 0.18) * pace
    const weight = air || sit ? 0 : pace
    const strideHeight = T.MathUtils.lerp(
      0.82 - 0.047 * Math.cos(2 * p.stride - 0.19),
      0.812 - 0.063 * Math.cos(2 * p.stride - 1.16),
      jog,
    )
    const pelvis = T.MathUtils.lerp(0.88, strideHeight, weight)
    hips.position.y = sit
      ? 0.51
      : T.MathUtils.lerp(pelvis, 0.505 + 0.023 * weight * Math.sin(2 * p.stride), low)
    hips.position.z = low * 0.13
    const left = ankle(cycle, weight, jog, low)
    const right = ankle((cycle + 0.5) % 1, weight, jog, low)
    const sway = transfer * (0.023 - 0.012 * jog)
    chest.position.x = sway
    chest.position.y = 0.04 + Math.sin(t * 2.5) * 0.004
    chest.rotation.x = sit ? -0.06 : -0.48 * low - (0.061 + 0.175 * jog) * pace
    chest.rotation.y = -swing * (0.088 + 0.085 * jog)
    chest.rotation.z = -turn * pace - transfer * 0.031
    head.rotation.x = -chest.rotation.x * 0.78 - p.pitch * 0.34
    head.rotation.y = -chest.rotation.y * 0.8
    head.rotation.z = -chest.rotation.z * 0.65
    for (const { s, thigh, calf, shoe, arm, forearm } of limbs) {
      const target = s < 0 ? left : right
      const reach = target.reach + hips.position.z
      // Keep the knee flexed as the swing foot passes under the body.
      const maxLength = 0.798 - weight * (0.003 + 0.012 * jog)
      const maxDrop = Math.sqrt(Math.max(0, maxLength ** 2 - reach ** 2))
      const desired = hips.position.y - target.height
      // Round the extension limit to avoid snapping the knee to full lock.
      const margin = 0.015 + 0.016 * jog
      const softness = Math.max(0, margin - Math.abs(desired - maxDrop))
      const drop = Math.min(desired, maxDrop) - softness ** 2 / (4 * margin)
      const length = Math.hypot(reach, drop)
      const knee = Math.acos(
        T.MathUtils.clamp((length ** 2 - 0.406 ** 2 - 0.394 ** 2) / (2 * 0.406 * 0.394), -1, 1),
      )
      const hip = Math.atan2(reach, drop) + Math.atan2(0.394 * Math.sin(knee), 0.406 + 0.394 * Math.cos(knee))
      thigh.rotation.x = sit ? 1.57 : air ? 0.57 + 0.35 * s : hip
      calf.rotation.x = sit ? -1.57 : air ? -0.88 : -knee
      shoe.rotation.x = air ? 0 : target.pitch - thigh.rotation.x - calf.rotation.x
      const drive = -s * swing
      arm.rotation.z = s * (0.078 + (air ? 0.74 : 0.036 * pace))
      arm.rotation.x = sit ? 0.29 : air ? -0.48 * s : drive * (0.4 + 0.33 * jog) - 0.11 - 0.205 * jog * pace
      forearm.rotation.x = sit
        ? 1.21
        : 0.23 + (0.24 + 0.86 * jog) * pace + low * 0.63 + drive * (0.12 + 0.17 * jog)
    }
  }
  return { root, pose, shadow }
}
