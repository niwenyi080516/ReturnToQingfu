import { ankle, runWeight, stepScale, jumpPose, airChannel, groundChannel, strideAngle, airPhase, clipAngle, jumpAngle } from './gait.ts'
import { wang, yardGrade } from './layout.ts'
import * as T from 'three'
import type { Point, Walker } from './motion.ts'
import { uniformFabric } from './uniform-fabric.ts'

const npcUniform = new WeakMap<T.MeshStandardMaterial, T.MeshStandardMaterial>()

const wangBuild = new T.Vector3(.94, 1.03, .95)

function mountWang(portrait: T.Group) {
  const detail = new T.LOD()
  // Portrait coordinates are in metres relative to the eyes. The uniform faces -Z.
  detail.rotation.y = Math.PI
  detail.position.set(0, .071, -.005)
  detail.scale.set(1.035, .98, 1).divide(wangBuild)
  for (const far of [false, true]) {
    const group = new T.Group()
    for (const source of portrait.children) {
      if (!(source instanceof T.Mesh) || source.name.endsWith('Far') !== far) continue
      const part = source.clone()
      const mat = part.material as T.MeshStandardMaterial
      part.castShadow = part.receiveShadow = !mat.transparent
      if (source.name === 'WangLocks') {
        mat.transparent = true
        mat.opacity = .62
      }
      if (mat.transparent) mat.depthWrite = false
      if (/^Wang(Skin|Ear)/.test(source.name)) {
        // Preserve the soft portrait lighting when under the fringe or in campus shade.
        mat.onBeforeCompile = shader => {
          shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
            'outgoingLight = mix(diffuseColor.rgb * vec3(1.02, 0.96, 0.90), outgoingLight, 0.40);\n#include <opaque_fragment>')
        }
      }
      group.add(part)
    }
    detail.addLevel(group, far ? 5.8 : 0, .1)
  }
  return detail
}

function rig(scene: T.Scene, models: T.Group | undefined, face: 'NiHead' | 'PlayerHead' | T.Group) {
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
    let material = uniform.material
    if (face !== 'PlayerHead' && material instanceof T.MeshStandardMaterial) {
      let finish = npcUniform.get(material)
      if (!finish) { finish = uniformFabric(material); npcUniform.set(material, finish) }
      material = finish
    }
    const mesh = new T.SkinnedMesh(uniform.geometry, material)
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
    if (face === 'PlayerHead') mesh.castShadow = false
    const crest=mount('SchoolCrest')
    crest.position.y=-.92
    crest.castShadow=false
    chest.add(crest)
    if (typeof face !== 'string') {
      // Fit this uniform locally, leaving the other students' rest meshes untouched.
      mesh.geometry = uniform.geometry.clone()
      const position = mesh.geometry.getAttribute('position')
      const color = mesh.geometry.getAttribute('color')
      for (let i = 0; i < position.count; i++) {
        if (position.getY(i) > 1.48 && color.getY(i) > .15 && Math.abs(position.getX(i)) < .065)
          color.setXYZ(i, .46, .21, .16)
      }
      head.add(mountWang(face))
      root.scale.copy(wangBuild)
    } else if (face === 'PlayerHead') {
      const playerHead = mount(face)
      playerHead.castShadow = false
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
  const alpha = new Uint8Array(32 * 32)
  for (let i = 0; i < alpha.length; i++) {
    const r = Math.hypot((i % 32 - 15.5) / 15.5, (Math.floor(i / 32) - 15.5) / 15.5)
    alpha[i] = Math.round(255 * (1 - T.MathUtils.smoothstep(r, .12, .98)) ** 2)
  }
  const mask = new T.DataTexture(alpha, 32, 32, T.RedFormat)
  mask.minFilter = mask.magFilter = T.LinearFilter
  mask.needsUpdate = true
  const material = new T.MeshBasicMaterial({ color: '#281e29', alphaMap: mask, transparent: true, opacity: .47, depthWrite: false })
  // Three normally reads green in alphaMap; this single-channel mask is red.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <alphamap_fragment>',
      '#ifdef USE_ALPHAMAP\n diffuseColor.a *= texture2D(alphaMap, vAlphaMapUv).r;\n #endif')
  }
  const shadow = new T.Mesh(new T.PlaneGeometry(1.35, 1.06), material)
  shadow.rotation.x = -Math.PI / 2
  scene.add(shadow)
  return { root, hips, chest, head, limbs, shadow }
}


export function wangZhinan(scene: T.Scene, models: T.Group, portrait: T.Group) {
  const { root, chest, head, limbs, shadow } = rig(scene, models, portrait)
  const { x, z } = wang
  root.name = wang.name
  const turn = .22
  root.position.set(x, .018, z)
  shadow.position.set(x, .026, z)
  root.rotation.y = Math.PI - turn
  for (const {s,arm,forearm,shoe} of limbs) {
    arm.rotation.z = s*.062
    arm.rotation.x = -.085 + s*.023
    forearm.rotation.x = .22 + s*.06
    shoe.rotation.y = -s*.105
  }
  return (p: Walker, t: number, talking: boolean, posing = false) => {
    t += 1.73
    const dx = x-p.x, dz = p.z-z
    const near = Math.max(0,Math.min(1,(8-Math.hypot(dx,dz))/4))
    root.rotation.y = posing ? Math.PI + .12 : Math.PI - turn
    const yaw = posing || talking ? 0 : T.MathUtils.clamp(Math.atan2(dx,dz),-1.05,1.05)
    chest.position.y = .04 + .003*Math.sin(t*2.7)
    chest.rotation.y = posing ? -.035 : talking ? turn*.54 : -.29*yaw*near
    head.rotation.y = posing ? -.085 : turn - chest.rotation.y - near*yaw + .021*Math.sin(t*1.7)
    limbs[0].forearm.rotation.x = talking && !posing ? .50 + .17*Math.sin(t*2.8) : .23
    limbs[1].arm.rotation.z = .075 + .012*Math.sin(t*2.1)
    head.rotation.x = -.018 + (talking ? .035 : .009)*Math.sin(t*3.7)
    head.rotation.z = .023*Math.sin(t*1.3)
  }
}

export function student(scene: T.Scene, models?: T.Group, face: 'NiHead' | 'PlayerHead' = 'PlayerHead') {
  const { root, hips, chest, head, limbs, shadow } = rig(scene, models, face)
  // Moving characters use a soft contact shadow; never bake them into the map.
  if (face === 'NiHead') root.traverse(object => { object.castShadow = false })
  let pace = 0,
    low = 0,
    jog = 0,
    turn = 0,
    previousAngle = 0,
    airborne = 0,
    takeoffLead = 1,
    poseY = 0,
    jumpPhase = 0,
    travel = 0
  function pose(p: Walker, t: number, dt: number, footY: number, point: Point = p, floor = p.y, lookAt?: Point, gesture = 0) {
    const sit = !!p.seat,
      air = !p.grounded && !p.fly && !sit
    const targetAngle = lookAt && Math.hypot(lookAt.x-p.x,lookAt.z-p.z) > .1
      ? Math.atan2(lookAt.x-p.x,p.z-lookAt.z) : undefined
    const want = p.seat?.heading ?? targetAngle ?? p.facing
    const turnDelta = want + root.rotation.y
    const angle = targetAngle === undefined ? want : -root.rotation.y +
      Math.atan2(Math.sin(turnDelta), Math.cos(turnDelta)) * (1-Math.exp(-18*dt))
    const moving = !sit && !p.fly && p.speed > 0.08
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
    const jump = jumpPose(air ? p.airTime : 0, p.vy, p.speed, p.landingTime, p.landingForce)
    // Hold the takeoff foot for the whole jump; the gait phase must not
    // reassign the lead while the character is in the air.
    if (air && airborne < .001) takeoffLead = Math.sin(p.stride + .3) < 0 ? -1 : 1
    airborne = air ? jump.blend : T.MathUtils.damp(airborne, 0, 29, dt)
    if (sit || p.fly) airborne = 0
    const inAir = airborne
    if (air) {
      poseY = jump.tuck
      // Cache the last airborne pose through first contact. Reading a freshly
      // zeroed vy/airTime there would snap both knees back to push-off.
      jumpPhase=airPhase(p.airTime,p.vy)
      travel=jump.travel
    }
    const tuck = poseY * inAir
    const impact = sit || p.fly ? 0 : jump.impact
    root.rotation.y = -angle
    root.position.set(p.seat?.x ?? point.x, p.seat ? yardGrade(p.seat.x, p.seat.z) : footY, p.seat?.z ?? point.z)
    const height = Math.max(0, footY - floor)
    shadow.visible = !sit && !p.fly && height < 2
    shadow.position.set(point.x, floor + .026, point.z)
    shadow.scale.setScalar(1 + height * .5)
    shadow.material.opacity = .48 / (1 + 2 * height)

    const cycle = (p.stride / (2 * Math.PI)) % 1
    const transfer = -Math.sin(p.stride + 0.18) * pace
    const carry = sit || p.fly ? 0 : pace * (1-inAir) * (1-.77*low)
    const weight = sit ? 0 : pace * (1 - inAir)
    const strideHeight = T.MathUtils.lerp(
      0.82 - 0.047 * Math.cos(2 * p.stride - 0.19),
      0.812 - 0.063 * Math.cos(2 * p.stride - 1.16),
      jog,
    )
    const pelvis = T.MathUtils.lerp(0.88, strideHeight, weight)
    hips.position.y = sit
      ? 0.51
      : T.MathUtils.lerp(pelvis, 0.505 + 0.023 * weight * Math.sin(2 * p.stride), low) - .105 * impact - .029 * tuck
    hips.position.z = low * 0.13
    const left = ankle(cycle, weight, jog, low)
    const right = ankle((cycle + 0.5) % 1, weight, jog, low)
    const sway = transfer * (0.023 - 0.012 * jog)
    chest.position.x = sway
    chest.position.y = 0.04 + Math.sin(t * 2.5) * 0.004
    chest.rotation.x = sit ? -.06 : -.48*low + strideAngle(cycle,groundChannel.pitch,jog)*carry
      + clipAngle('Jump',jumpPhase,airChannel.pitch)*inAir*(.63+.37*travel) - .17*impact
    chest.rotation.y = strideAngle(cycle,groundChannel.twist,jog)*carry
    chest.rotation.z = -turn*carry + strideAngle(cycle,groundChannel.roll,jog)*carry
    head.rotation.x = -chest.rotation.x * 0.78 - p.pitch * 0.34
    head.rotation.y = -chest.rotation.y * 0.8
    head.rotation.z = -chest.rotation.z * 0.65
    const raised = Math.sin(Math.PI * T.MathUtils.clamp(gesture/1.35,0,1)) ** .85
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
      const lead = .5 + .5 * s * takeoffLead
      // Standing jumps are nearly bilateral. In a travelling jump the foot
      // leading at lift-off keeps its own asymmetric hip/arm arc to landing.
      const bias=(lead-.5)*(.18+.82*travel)+.5
      const airborneHip=inAir>.0001 ? jumpAngle(jumpPhase,airChannel.hip,bias) : 0
      const airborneKnee=inAir>.0001 ? jumpAngle(jumpPhase,airChannel.knee,bias) : 0
      thigh.rotation.x = sit ? 1.57 : T.MathUtils.lerp(hip, airborneHip, inAir)
      calf.rotation.x = sit ? -1.57 : T.MathUtils.lerp(-knee, airborneKnee, inAir)
      shoe.rotation.x = T.MathUtils.lerp(target.pitch, (inAir>.0001 ? jumpAngle(jumpPhase,airChannel.foot,bias):0)+airborneHip+airborneKnee, inAir)
        - thigh.rotation.x - calf.rotation.x
      const armPhase=s<0 ? cycle : (cycle+.5)%1
      arm.rotation.z = s * (.078 + .036 * pace + .14 * tuck + .086 * impact)
      const armSwing=T.MathUtils.lerp(-.10,strideAngle(armPhase,groundChannel.shoulder,jog),pace)
      const elbow=T.MathUtils.lerp(.23,strideAngle(armPhase,groundChannel.elbow,jog),pace)+low*.55
      arm.rotation.x=sit ? .29 : (inAir>.0001 ? T.MathUtils.lerp(armSwing,jumpAngle(jumpPhase,airChannel.shoulder,bias),inAir) : armSwing)-.21*impact
      forearm.rotation.x=sit ? 1.21 : (inAir>.0001 ? T.MathUtils.lerp(elbow,jumpAngle(jumpPhase,airChannel.elbow,bias),inAir) : elbow)+.21*impact
      if (s === 1 && raised > 0.001 && !air && !sit) {
        arm.rotation.x = T.MathUtils.lerp(arm.rotation.x, -1.79, raised)
        arm.rotation.z = T.MathUtils.lerp(arm.rotation.z, -.17, raised)
        forearm.rotation.x = T.MathUtils.lerp(forearm.rotation.x, .78, raised)
      }
    }
  }
  return { root, pose, shadow }
}
