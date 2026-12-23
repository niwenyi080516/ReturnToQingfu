import { BrakeSupport } from './brake-support.ts'
import { StanceGround,supportOffset } from './stance-ground.ts'
import { sunActors,makeShadowRig } from './actor-sun.ts'
import { makeFootContact } from './foot-contact.ts'
import { blinkWeight, TravelBalance,ankle, runWeight, stepScale, jumpPose, airChannel, groundChannel, strideAngle, airPhase, clipAngle, jumpAngle, FootPlant, performanceAngle as perf, performanceChannel as pc } from './gait.ts'
import { wang, yardGrade } from './layout.ts'
import * as T from 'three'
import type { Point, Walker } from './motion.ts'
import { uniformFabric } from './uniform-fabric.ts'
import { portraitFinish } from './portrait-finish.ts'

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
      if (/^Wang(Hair|Locks)/.test(source.name)) part.material = portraitFinish(source.material as T.MeshStandardMaterial, 'hair')
      const mat = part.material as T.MeshStandardMaterial
      part.castShadow = part.receiveShadow = !mat.transparent
      if (source.name === 'WangLocks') {
        mat.transparent = true
        mat.opacity = .68
      }
      if (mat.transparent) mat.depthWrite = false
      if (/^Wang(Skin|Ear)/.test(source.name)) part.material = portraitFinish(mat, 'wang')
      group.add(part)
    }
    detail.addLevel(group, far ? 5.8 : 0, .1)
  }
  detail.levels[1].object.visible = false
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
  const bodies: T.SkinnedMesh[] = [], eyes: T.Mesh[] = []
  function fitCloth() {
    // Independent knee/elbow drives on the existing armature. The student
    // face, fingers, crest and skeleton bind matrices are never morphed here.
    for(const mesh of bodies){
      const targets=mesh.morphTargetDictionary!,v=mesh.morphTargetInfluences!
      if(targets.SleeveL===undefined)continue
      v[targets.SleeveL]=T.MathUtils.smoothstep(limbs[0].forearm.rotation.x,.23,1.48)
      v[targets.SleeveR]=T.MathUtils.smoothstep(limbs[1].forearm.rotation.x,.23,1.48)
      v[targets.TrouserL]=T.MathUtils.smoothstep(-limbs[0].calf.rotation.x,.31,1.53)
      v[targets.TrouserR]=T.MathUtils.smoothstep(-limbs[1].calf.rotation.x,.31,1.53)
    }
  }
  function expression(grip: number, blink = 0) {
    // Update both LODs so crossing a camera threshold never resets the pose.
    for (const mesh of bodies) {
      const values = mesh.morphTargetInfluences!
      values[mesh.morphTargetDictionary!.Grip] = grip
    }
    for (const mesh of eyes) mesh.morphTargetInfluences![mesh.morphTargetDictionary!.Blink] = blink
  }
  if (models) {
    const uniform = models.getObjectByName('Uniform')
    const distant = models.getObjectByName('UniformFar')
    if (!(uniform instanceof T.SkinnedMesh) || !(distant instanceof T.SkinnedMesh)) throw Error('Missing student mesh')
    const bones = uniform.skeleton.bones.map(({name}) => {
      const bone = root.getObjectByName(name)
      if (!(bone instanceof T.Bone)) throw Error('Missing joint '+name)
      return bone
    })
    const body = new T.LOD()
    body.name = 'WeightedUniformLOD'
    for (const [source, distance] of [[uniform, 0], [distant, face === 'PlayerHead' ? 3.15 : 8.8]] as const) {
      let material = source.material
      if (material instanceof T.MeshStandardMaterial) {
        let finish = npcUniform.get(material)
        if (!finish) { finish = uniformFabric(material); npcUniform.set(material, finish) }
        material = finish
      }
      const mesh = new T.SkinnedMesh(source.geometry, material)
      // Both levels use identical bind coordinates and bones. Only the
      // vertex count changes; contacts and stride are independent of LOD.
      if (typeof face !== 'string') {
        mesh.geometry = source.geometry.clone()
        const position = mesh.geometry.getAttribute('position')
        const color = mesh.geometry.getAttribute('color')
        for (let i = 0; i < position.count; i++) {
          if (position.getY(i) > 1.48 && color.getY(i) > .15 && Math.abs(position.getX(i)) < .065)
            color.setXYZ(i, .46, .21, .16)
        }
      }
      mesh.morphTargetDictionary = source.morphTargetDictionary
      mesh.morphTargetInfluences![mesh.morphTargetDictionary!.Tailoring] = 1
      bodies.push(mesh)
      body.addLevel(mesh, distance, .12)
      root.add(body)
      root.updateMatrixWorld(true)
      mesh.bind(new T.Skeleton(bones))
      mesh.castShadow = face !== 'PlayerHead'
      mesh.receiveShadow = true
    }
    body.levels[1].object.visible = false
    function mount(name: string) {
      const source = models!.getObjectByName(name)
      if (!(source instanceof T.Mesh)) throw Error('Missing portrait part '+name)
      const part = source.clone()
      part.castShadow = part.receiveShadow = true
      if (/^(Ni|Player)Head/.test(name)) {
        part.material = portraitFinish(source.material, name.startsWith('Ni') ? 'ni' : 'skin')
        eyes.push(part)
      }
      if (/^(Ni|Player)Hair/.test(name)) part.material = portraitFinish(source.material, 'hair')
      return part
    }
    const crest=mount('SchoolCrest')
    crest.position.y=-.92
    crest.castShadow=false
    chest.add(crest)
    if (typeof face !== 'string') {
      head.add(mountWang(face))
      root.scale.copy(wangBuild)
    } else if (face === 'PlayerHead') {
      const detail = new T.LOD()
      for (const [suffix, distance] of [['', 0], ['Far', 2.55]] as const) {
        const group = new T.Group()
        group.position.y = -1.56
        for (const name of ['PlayerHead','PlayerHair']) {
          const part = mount(name+suffix)
          part.castShadow = false
          group.add(part)
        }
        detail.addLevel(group, distance, .12)
      }
      detail.levels[1].object.visible = false
      head.add(detail)
    } else {
      const detail = new T.LOD()
      for (const [suffix, distance] of [['', 0], ['Far', 5.8]] as const) {
        const group = new T.Group()
        group.position.y = -1.56
        for (const name of ['NiHead', 'NiHair', 'NiFrames']) group.add(mount(name+suffix))
        detail.addLevel(group, distance, .1)
      }
      detail.levels[1].object.visible = false
      head.add(detail)
    }
  }
  limbs[0].shoe.name = 'leftAnkle'
  limbs[1].shoe.name = 'rightAnkle'
  const shadow = makeFootContact(limbs[0].shoe, limbs[1].shoe)
  scene.add(shadow)
  sunActors(scene).add(makeShadowRig(root,hips,chest,head,limbs))
  return { root, hips, chest, head, limbs, shadow, expression, fitCloth }
}


export function wangZhinan(scene: T.Scene, models: T.Group, portrait: T.Group) {
  const { root, chest, head, limbs, shadow, expression, fitCloth } = rig(scene, models, portrait)
  const { x, z } = wang
  root.name = wang.name
  root.traverse(part=>{part.castShadow=false})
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
  let talkingWeight=0, photoWeight=0, previousT=0, gaze=0
  return (p: Walker, t: number, talking: boolean, posing = false) => {
    const raw=t
    const dt=previousT>0?T.MathUtils.clamp(raw-previousT,0,.1):1/60
    previousT=raw
    t += 1.73
    const dx = x-p.x, dz = p.z-z
    const near = Math.max(0,Math.min(1,(8-Math.hypot(dx,dz))/4))
    root.rotation.y = posing ? Math.PI + .12 : Math.PI - turn
    // Photo framing needs the face on the first rendered frame, but the
    // shoulders and hands still settle rather than snapping into a pose.
    const yaw = posing || talking ? 0 : T.MathUtils.clamp(Math.atan2(dx,dz),-1.05,1.05)
    talkingWeight=T.MathUtils.damp(talkingWeight,Number(talking&&!posing),8,dt)
    photoWeight=T.MathUtils.damp(photoWeight,Number(posing),13,dt)
    const idle=(t/3.8)%1,talk=(t/3.15)%1
    const sample=(channel:number)=>T.MathUtils.lerp(T.MathUtils.lerp(perf('Idle',idle,channel),perf('Talk',talk,channel),talkingWeight),
      perf('Photo',1,channel),photoWeight)
    expression(.26-.16*talkingWeight-.09*photoWeight)
    gaze=T.MathUtils.damp(gaze,near*yaw,8,dt)
    chest.position.y = .04 + .003*Math.sin(2*Math.PI*idle)
    chest.rotation.x = sample(pc.chestPitch)*.64
    chest.rotation.y = posing ? -.035 : talking ? turn*.54+sample(pc.chestYaw)*.36 : -.29*gaze+sample(pc.chestYaw)*.5
    chest.rotation.z = sample(pc.chestRoll)
    head.rotation.y = posing ? -.085 : turn - chest.rotation.y - gaze + sample(pc.headYaw)*.5
    head.rotation.x = sample(pc.headPitch)-.018
    head.rotation.z = sample(pc.headRoll)
    for(const {s,arm,forearm} of limbs){
      const i=s<0?pc.leftArm:pc.rightArm
      arm.rotation.x=sample(i)*.8
      arm.rotation.z=sample(i+1)
      forearm.rotation.x=sample(i+2)*.8
      forearm.rotation.y=sample(i+3)
    }
    fitCloth()
  }
}

export function student(scene: T.Scene, models?: T.Group, face: 'NiHead' | 'PlayerHead' = 'PlayerHead') {
  const { root, hips, chest, head, limbs, shadow, expression, fitCloth } = rig(scene, models, face)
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
    travel = 0, seated = 0, talkBlend = 0, photoBlend=0, turnStep=0, turnCarry=0, facingReady=false
  const travelBalance=new TravelBalance()
  let brakeDip=0
  const brake=new BrakeSupport(),shoes=limbs.map(l=>l.shoe)
  const plants=limbs.map(()=>new FootPlant())
  const ground=new StanceGround(),soles=limbs.map(()=>({offset:0,pitch:0,bank:0})),axisZ=new T.Vector3(0,0,1)
  const twistOrientation=new T.Quaternion(), calfOrientation=new T.Quaternion(), soleOrientation=new T.Quaternion()
  const axisX=new T.Vector3(1,0,0),axisY=new T.Vector3(0,1,0)
  function pose(p: Walker, t: number, dt: number, footY: number, point: Point = p, floor = p.y, lookAt?: Point, gesture = 0, talking=false, photo=false) {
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
    const delta = facingReady ? angle - previousAngle : 0
    facingReady=true
    previousAngle = angle
    const yawRate = Math.atan2(Math.sin(delta), Math.cos(delta)) / Math.max(dt, 0.001)
    if (sit || p.fly || (p.stride === 0 && !moving)) {
      pace = jog = turn = 0
      plants.forEach(plant=>plant.reset())
    }
    const activeMotion = !sit && !p.fly
    // Stop and directional pivot animations are visual-only. They never
    // introduce additional root displacement or affect Walker's collision.
    const idleTurn=activeMotion&&!moving&&!air ? Math.min(1,Math.abs(yawRate)/3) : 0
    turnCarry=T.MathUtils.damp(turnCarry,idleTurn,14,dt)
    if(turnCarry>.005)turnStep=(turnStep+dt*3.6*(.30+.7*turnCarry))%1
    else turnStep=0
    seated=T.MathUtils.clamp(seated+dt*(sit?2.6:-3.3),0,1)
    if(p.fly)seated=0
    const seatWeight=T.MathUtils.smoothstep(seated,0,1)
    talkBlend=T.MathUtils.damp(talkBlend,Number(talking&&!moving&&!air&&!sit&&!photo),9,dt)
    photoBlend=T.MathUtils.damp(photoBlend,Number(photo),14,dt)
    pace = T.MathUtils.damp(pace, amount, moving ? 24 : 18, dt)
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
    const legAir = air ? inAir : inAir*Math.exp(-p.landingTime*16)
    const tuck = poseY * inAir
    const impact = sit || p.fly ? 0 : jump.impact
    brake.update(p.speed,dt,angle,activeMotion&&!air&&seatWeight<.01&&inAir<.15&&!talking&&!photo,shoes)
    root.rotation.y = -angle
    root.position.set(p.seat?.x ?? point.x, p.seat ? yardGrade(p.seat.x, p.seat.z) : footY, p.seat?.z ?? point.z)
    const height = Math.max(0, footY - floor)
    shadow.visible = !p.fly && (sit || height < 2)
    shadow.position.set(p.seat?.x ?? point.x,(p.seat ? yardGrade(p.seat.x,p.seat.z) : floor)+.026,p.seat?.z ?? point.z)
    shadow.scale.setScalar(1 + height * .5)
    shadow.material.opacity = .48 / (1 + 2 * height)

    const cycle = (p.stride / (2 * Math.PI)) % 1
    const transfer = -Math.sin(p.stride + 0.18) * pace
    const accelLean=travelBalance.update(p.speed,dt,p.grounded,!sit&&!p.fly&&!talking&&!photo)
    const carry = sit || p.fly ? 0 : pace * (1-inAir) * (1-.77*low)
    const weight = sit ? 0 : pace * (1 - inAir)
    const strideHeight = T.MathUtils.lerp(
      0.82 - 0.047 * Math.cos(2 * p.stride - 0.19),
      0.812 - 0.063 * Math.cos(2 * p.stride - 1.16),
      jog,
    )
    const pelvis = T.MathUtils.lerp(0.88, strideHeight, weight)
    const seatHeight=.49
    hips.position.y = T.MathUtils.lerp(
      T.MathUtils.lerp(pelvis, 0.505 + 0.023 * weight * Math.sin(2 * p.stride), low) - .105 * impact - .029 * tuck,
      seatHeight,seatWeight)
    hips.position.z = low * 0.13*(1-seatWeight)
    const left = ankle(cycle, weight, jog, low)
    const right = ankle((cycle + 0.5) % 1, weight, jog, low)
    const idle=(t/3.8+(face==='NiHead'?.37:0))%1,talk=(t/3.15+.25)%1
    const high=T.MathUtils.clamp(1-gesture/1.35,0,1)
    const handBlend=activeMotion&&!air&&gesture>.001?
      T.MathUtils.smoothstep(high,0,.13)*(1-T.MathUtils.smoothstep(high,.84,1)):0
    const gaitW=pace*(1-seatWeight),lowW=low*(1-seatWeight),talkW=talkBlend*(1-low)
    const posture=(channel:number,groundValue:number)=>{
      let v=gaitW>=1?groundValue:T.MathUtils.lerp(perf('Idle',idle,channel),groundValue,gaitW)
      if(lowW>1e-6)v=T.MathUtils.lerp(v,perf('CrouchWalk',cycle,channel),lowW)
      if(talkW>1e-6)v=T.MathUtils.lerp(v,perf('Talk',talk,channel),talkW)
      if(photoBlend>1e-6)v=T.MathUtils.lerp(v,perf('Photo',1,channel),photoBlend)
      if(handBlend>1e-6)v=T.MathUtils.lerp(v,perf('HighFive',high,channel),handBlend)
      return seated>1e-6?T.MathUtils.lerp(v,perf('Sit',seated,channel),Math.min(1,seated*4)):v
    }
    const grip = .25 + .58*jog*pace + .11*low + .10*impact
    expression(Math.min(1,grip)*(1-handBlend)*(1-.57*talkBlend)*(1-.4*photoBlend)*(1-.65*inAir),
      blinkWeight(t+(face==='NiHead'?1.47:0))*(1-photoBlend))
    // Transfer weight over the supporting foot. IK compensates for the
    // lateral pelvis motion, while the upper body follows a moment later.
    const sway = transfer * (.022-.010*jog)*(1-inAir)*(1-seatWeight)
    hips.position.x=posture(pc.pelvisRoll,0)*.35*(1-inAir)+sway*.73
    chest.position.x = -.006*Math.sin(p.stride-.15)*carry
    chest.position.y = .04 + .0035*Math.sin(2*Math.PI*idle)*(1-weight)
    chest.rotation.x = T.MathUtils.lerp(posture(pc.chestPitch,strideAngle(cycle,groundChannel.pitch,jog)),
        clipAngle('Jump',jumpPhase,airChannel.pitch)*(.63+.37*travel),inAir) - .17*impact - accelLean*(1-low*.62)
    chest.rotation.y = posture(pc.chestYaw,strideAngle(cycle,groundChannel.twist,jog))*(1-inAir)
    chest.rotation.z = posture(pc.chestRoll,strideAngle(cycle,groundChannel.roll,jog))*(1-inAir) - turn*carry
    head.rotation.x = T.MathUtils.lerp(posture(pc.headPitch,strideAngle(cycle,groundChannel.headPitch,jog)),
      -chest.rotation.x*.63,inAir) - p.pitch*.34
    // Eyes/head lead a running turn, rather than the body turning as a block.
    // Do not disturb the authored portraits, gestures or two-person framing.
    head.rotation.x+=accelLean*.52+.093*impact
    head.rotation.y = posture(pc.headYaw,strideAngle(cycle,groundChannel.headYaw,jog)) - (!talking&&!photo ? turn*carry*.43:0)
    head.rotation.z = posture(pc.headRoll,strideAngle(cycle,groundChannel.headRoll,jog)) + turn*carry*.65
    const grounded=activeMotion&&p.grounded&&seatWeight<.01&&inAir<.16
    let lower=0
    if(grounded)ground.prepare(p.blocks,point.x,point.z)
    for(let j=0;j<limbs.length;j++) {
      const s=limbs[j].s,t=s<0?left:right,o=soles[j]
      if(!grounded){o.offset=o.pitch=o.bank=0;continue}
      const lateral=.095*s
      // Probe the planted sole pivot, not the centre of the capsule which
      // may already be one tread above or below the trailing heel.
      const u=ground.sole(point.x+lateral*Math.cos(angle)+t.anchor*Math.sin(angle),
        point.z+lateral*Math.sin(angle)-t.anchor*Math.cos(angle),p.y,angle)
      const alpha=1-Math.exp(-40*dt)
      o.offset+=alpha*(supportOffset(u.height,footY)-o.offset)
      o.pitch+=alpha*(u.pitch-o.pitch);o.bank+=alpha*(u.bank-o.bank)
      lower=Math.min(lower,o.offset*(1-weight+weight*t.contact))
    }
    hips.position.y+=Math.max(-.25,lower)
    const braking=limbs.map(({s},j)=>brake.sample(j,root.position,angle,s,(s<0?left:right).pitch+soles[j].pitch,root.position.y+soles[j].offset))
    let dip=0
    for(const b of braking)if(b){
      const horiz=Math.hypot(b.reach+hips.position.z,b.lateral)
      const maxHip=b.y+Math.sqrt(Math.max(.20,.792**2-horiz**2))
      dip=Math.max(dip,Math.min(.20,Math.max(0,hips.position.y-maxHip))*b.weight)
    }
    brakeDip+=T.MathUtils.clamp(dip-brakeDip,-dt*1.45,dt*1.85)
    if(!grounded)brakeDip=0
    hips.position.y-=brakeDip
    for (let index=0;index<limbs.length;index++) {
      const { s, thigh, calf, shoe, arm, forearm }=limbs[index]
      const target = s < 0 ? left : right
      const lock=plants[index].sample(root.position.x,root.position.z,angle,s,target.anchor,target.contact,target.release,dt,
        activeMotion&&!air&&p.grounded&&moving&&pace>.22&&inAir<.18&&seatWeight<.01)
      // Pivoting in place shifts only the free shoe. A crouch or seating
      // transition remains constrained by the same anatomical leg lengths.
      const pivotPhase=(turnStep+(index===1?.5:0))%1
      const pivotLift=Math.sin(Math.PI*T.MathUtils.clamp((pivotPhase-.52)/.48,0,1))*turnCarry*.045
      const pivotReach=Math.sin(Math.PI*2*pivotPhase)*turnCarry*.055
      const b=braking[index],bw=b?.weight??0
      const baseReach = T.MathUtils.lerp(T.MathUtils.lerp(target.reach,.405,seatWeight) + hips.position.z + pivotReach,(b?.reach??0)+hips.position.z,bw)
      const desired = Math.max(.03,hips.position.y - T.MathUtils.lerp(T.MathUtils.lerp(target.height+soles[index].offset,.083,seatWeight),b?.y??0,bw) - pivotLift - (b?.lift??0))
      const lateral = T.MathUtils.lerp(lock.lateral,b?.lateral??0,bw) - hips.position.x
      // Keep the knee flexed as the swing foot passes under the body.
      const maxLength = 0.798 - weight * (0.003 + 0.012 * jog)
      // Do not stretch the leg to chase an unreachable world anchor. Keep
      // at least the authored sagittal range, then allow only feasible pin correction.
      const feasible=Math.sqrt(Math.max(0,maxLength**2-desired**2-lateral**2))
      const limit=Math.max(Math.abs(baseReach),feasible)
      const reach=T.MathUtils.clamp(baseReach + lock.forward*(1-bw),-limit,limit)
      const maxDrop = Math.sqrt(Math.max(0, maxLength ** 2 - reach ** 2))
      const roll = Math.atan2(lateral,desired)*(1-legAir)
      const projectedDrop = Math.hypot(desired,lateral)
      // Round the extension limit to avoid snapping the knee to full lock.
      const margin = 0.015 + 0.016 * jog
      const softness = Math.max(0, margin - Math.abs(projectedDrop - maxDrop))
      const drop = Math.min(projectedDrop, maxDrop) - softness ** 2 / (4 * margin)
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
      thigh.rotation.order='ZXY'
      thigh.rotation.set(T.MathUtils.lerp(hip, airborneHip, legAir),0,roll,'ZXY')
      calf.rotation.x = T.MathUtils.lerp(-knee, airborneKnee, legAir)
      // Cancel the femur/calf swing and side roll at the ankle. Shoe pitch
      // comes from its rolling sole geometry, not the orientation of the thigh.
      const footPitch=T.MathUtils.lerp(T.MathUtils.lerp(target.pitch,0,seatWeight),
        (inAir>.0001 ? jumpAngle(jumpPhase,airChannel.foot,bias):0)+airborneHip+airborneKnee, legAir)
      calfOrientation.copy(calf.quaternion)
      soleOrientation.setFromAxisAngle(axisX,footPitch+soles[index].pitch)
      if(Math.abs(soles[index].bank)>1e-5)soleOrientation.premultiply(twistOrientation.setFromAxisAngle(axisZ,soles[index].bank))
      // Slight toe-out in standing poses gives a more natural base.
      if(weight<.1&&seatWeight<.2)soleOrientation.premultiply(twistOrientation.setFromAxisAngle(axisY,-s*.075*(1-weight/.1)*(1-seatWeight)*(1-inAir)))
      shoe.quaternion.copy(thigh.quaternion).multiply(calfOrientation).invert().multiply(soleOrientation)
      const armPhase=s<0 ? cycle : (cycle+.5)%1
      const channel=s<0 ? pc.leftArm : pc.rightArm
      const shoulder=posture(channel,strideAngle(armPhase,groundChannel.shoulder,jog))
      const elbow=posture(channel+2,strideAngle(armPhase,groundChannel.elbow,jog))
      const swing=Math.sin(2*Math.PI*armPhase-.53)
      arm.rotation.y=s*(.034+.081*jog)*swing*carry*(1-handBlend)
      arm.rotation.z = posture(channel+1,-s*strideAngle(armPhase,groundChannel.abduction,jog)) + s*(.14*tuck+.086*impact)
      arm.rotation.x=(inAir>.0001 ? T.MathUtils.lerp(shoulder,jumpAngle(jumpPhase,airChannel.shoulder,bias),inAir) : shoulder)-.21*impact
      forearm.rotation.x=(inAir>.0001 ? T.MathUtils.lerp(elbow,jumpAngle(jumpPhase,airChannel.elbow,bias),inAir) : elbow)+.21*impact
      forearm.rotation.y=posture(channel+3,-s*strideAngle(armPhase,groundChannel.pronation,jog))*(1-inAir)
    }
    fitCloth()
  }
  return { root, pose, shadow }
}
