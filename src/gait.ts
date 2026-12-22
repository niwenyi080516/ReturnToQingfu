import clips from '../assets/locomotion.json' with {type:'json'}

// 33 samples per clip: a duplicate endpoint for cyclic actions and a held
// endpoint for the jump. Exported from the actual Blender pose curves.
export const groundChannel={shoulder:0,elbow:1,twist:2,roll:3,pitch:4,
  abduction:5,pronation:6,headPitch:7,headYaw:8,headRoll:9} as const
export const airChannel={hip:0,knee:2,shoulder:4,elbow:6,foot:8,pitch:10} as const
export function clipAngle(clip:keyof typeof clips,phase:number,channel:number){
  const table=clips[clip], frame=Math.max(0,Math.min(1,phase))*(table.length-1)
  const row=Math.min(table.length-2,Math.floor(frame)), a=table[row][channel]
  const b=table[row+1][channel], last=table.length-1
  if(frame===last) return b
  // Monotone Hermite slopes preserve the contact poses without introducing
  // a velocity step at each sample or at the seam of a loop.
  const cyclic=clip==='Walk'||clip==='Run'||clip==='Idle'||clip==='Talk'||clip==='CrouchWalk'
  const prev=table[row>0?row-1:cyclic?last-1:0][channel]
  const next=table[row+1<last?row+2:cyclic?1:last][channel]
  return curve(frame-row,1,a,b,slope(a-prev,b-a),slope(b-a,next-b))
}
function slope(a:number,b:number){
  return a*b>0 ? 2*a*b/(a+b) : 0
}

export function blinkWeight(t:number){
  // Short closure, gentler reopening. Unequal intervals avoid a ticking rhythm.
  const phase=t%12.7
  const elapsed=phase-(phase>=10.2?10.2:phase>=5.6?5.6:2.35)
  return ease(elapsed/.068)*(1-ease((elapsed-.082)/.115))
}
export type Performance = 'Idle' | 'CrouchWalk' | 'Sit' | 'HighFive' | 'Talk' | 'Photo'
export const performanceChannel={chestPitch:0,chestYaw:1,chestRoll:2,headPitch:3,headYaw:4,headRoll:5,
  leftArm:6,leftSpread:7,leftElbow:8,leftTwist:9,rightArm:10,rightSpread:11,rightElbow:12,rightTwist:13,pelvisRoll:14} as const
export function performanceAngle(clip:Performance,phase:number,channel:number){
  return clipAngle(clip,phase,channel)
}
export function strideAngle(phase:number,channel:number,run:number){
  return mix(clipAngle('Walk',phase,channel),clipAngle('Run',phase,channel),run)
}
export function jumpAngle(phase:number,pairedChannel:number,lead:number){
  return mix(clipAngle('Jump',phase,pairedChannel+1),clipAngle('Jump',phase,pairedChannel),lead)
}
// The 16 m/s² acceleration matches Walker. An unpowered curb fall skips
// the push-off poses and opens straight into its landing preparation.
export function airPhase(time:number,vy:number){
  const launch=vy+16*time
  return launch<1.4 ? .70+.30*ease(-vy/5.3) : Math.max(0,Math.min(1,8*time/launch))
}

// One stride spans two heel strikes. All distances are metres in the character frame.
const mix = (a: number, b: number, t: number) => a + (b - a) * t
function ease(t: number) {
  t = Math.min(1, Math.max(0, t))
  return t * t * (3 - 2 * t)
}

export const runWeight = (speed: number) => ease((speed - 2.75) / 2.75)
const walkStep = 0.91
const runStep = 1.75
const crouchStep = 0.58
export const stepScale = (speed: number) => 0.38 + 0.62 * ease(speed / 1.45)
export function stepLength(speed: number, low: boolean) {
  const length = low ? crouchStep : mix(walkStep, runStep, runWeight(speed))
  return length * stepScale(speed)
}

// Cubic segment with endpoint velocities, measured per full leg cycle.
function curve(t: number, duration: number, a: number, b: number, va: number, vb: number) {
  return mix(a, b, ease(t)) + duration * t * (1 - t) * ((1 - t) * va - t * vb)
}

function footPath(phase: number, running: boolean) {
  // Walk with a short double support. Running leaves a flight interval between contacts.
  const support = running ? 0.226 : 0.515
  const distance = 2 * (running ? runStep : walkStep)
  const front = running ? 0.31 : 0.419
  const heel = running ? 0.048 : 0.192
  const toe = running ? 0.91 : 0.55
  if (phase <= support) {
    const s = phase / support
    return {
      forward: front - distance * phase,
      clearance: 0,
      pitch: heel * (1 - ease(s / 0.21)) - toe * ease((s - 0.63) / 0.37),
    }
  }
  const duration = 1 - support
  const t = (phase - support) / duration
  const behind = front - distance * support
  // The runner folds the trailing leg earlier, then reaches the knee forward.
  const passing = running ? 0.535 : 0.49
  const back = running ? 0.16 : 0.095,
    ahead = running ? 0.84 : 0.884
  const farBack = running ? -0.65 : -0.497,
    farFront = running ? 0.473 : 0.467
  const speed = running ? 3.2 : 3.15
  let forward
  if (t < back) forward = curve(t / back, back * duration, behind, farBack, -distance, 0)
  else if (t < passing)
    forward = curve((t - back) / (passing - back), (passing - back) * duration, farBack, 0, 0, speed)
  else if (t < ahead)
    forward = curve((t - passing) / (ahead - passing), (ahead - passing) * duration, 0, farFront, speed, 0)
  else forward = curve((t - ahead) / (1 - ahead), (1 - ahead) * duration, farFront, front, 0, -distance)
  const peak = running ? 0.307 : 0.41
  const lift = t < peak ? ease(t / peak) : 1 - ease((t - peak) / (1 - peak))
  const pitch = -toe - (running ? 0.35 : 0.1) * lift + (toe + heel) * ease((t - 0.31) / 0.56)
  return { forward, clearance: lift * (running ? 0.348 : 0.054), pitch }
}

export function ankle(phase: number, pace: number, run: number, low: number) {
  const walk = footPath(phase, false),
    sprint = footPath(phase, true)
  const scale = pace * mix(1, crouchStep / walkStep, low)
  const forward = mix(walk.forward, sprint.forward, run) * scale
  const pitch = mix(walk.pitch, sprint.pitch, run) * scale
  const clearance = mix(walk.clearance, sprint.clearance, run) * pace * mix(1, 0.66, low)
  // Roll around the rounded sole's heel or toe instead of rotating through the floor.
  const pivot = pitch > 0 ? -0.072 : 0.172
  const sin = Math.sin(pitch),
    cos = Math.cos(pitch)
  return {
    reach: forward + pivot * (1 - cos) - 0.067 * sin,
    height: clearance + 0.016 + 0.067 * cos - pivot * sin,
    pitch,
    anchor: forward,
    contact: mix(Number(phase <= .515),Number(phase <= .226),run),
    release: mix(ease((.515-phase)/.075),ease((.226-phase)/.045),run)
  }
}

// Preserve a shoe's world-space ground anchor while the character accelerates
// or changes direction. At heel strike capture the virtual floor pivot;
// release it gradually before toe-off. Never impose root motion or collision.
export class FootPlant {
  private worldX=0
  private worldZ=0
  private holding=false
  private blend=0
  private forward=0
  private lateral=0
  reset(){this.holding=false;this.blend=0;this.forward=0;this.lateral=0}
  sample(x:number,z:number,heading:number,side:number,anchor:number,contact:number,release:number,dt:number,enabled:boolean){
    if(!enabled || dt<1e-6 || dt>.12){this.reset();return {forward:0,lateral:0}}
    const sin=Math.sin(heading),cos=Math.cos(heading),support=contact>.52
    const localX=.095*side
    const vx=x+cos*localX+sin*anchor,vz=z+sin*localX-cos*anchor
    if(support&&!this.holding){this.worldX=vx;this.worldZ=vz;this.holding=true}
    if(!support)this.holding=false
    if(support){
      const dx=this.worldX-vx,dz=this.worldZ-vz
      // A cap allows an extreme mouse rotation or a wall collision without
      // crossing the feet or popping into knee hyperextension.
      this.forward=Math.max(-.19,Math.min(.19,dx*sin-dz*cos))
      this.lateral=Math.max(-.115,Math.min(.115,dx*cos+dz*sin))
    }
    this.blend+=( (support?release*contact:0)-this.blend )*(1-Math.exp(-36*dt))
    return {forward:this.forward*this.blend,lateral:this.lateral*this.blend}
  }
}

// A short push-off, a relaxed tuck at the apex and feet reaching for the
// floor. Landing compression is separate so stepping off a curb also works.
export function jumpPose(airTime: number, vy: number, speed: number, landingTime: number, force: number) {
  const blend = ease(airTime / .115)
  const tuck = ease(airTime / .24) * (1 - .83 * ease((-vy - .5) / 4))
  const reach = ease((-vy + .4) / 4.5)
  const travel = ease(speed / 5)
  const impact = landingTime < .27
    ? force * ease(landingTime / .055) * (1 - ease((landingTime - .055) / .215)) : 0
  return { blend, tuck, reach, travel, impact }
}

// A bounded, critically damped visual response to horizontal acceleration.
// The world-space capsule, planted ankle targets and original animation clips
// are not driven by this secondary motion. A teleport/restart resets it.
export class TravelBalance {
  private speed=0
  front=0
  private derivative=0
  update(speed:number,dt:number,grounded:boolean,enabled=true){
    if(!enabled||dt<=0||dt>.20){this.speed=speed;this.front=this.derivative=0;return 0}
    const accel=Math.max(-9,Math.min(9,(speed-this.speed)/Math.max(1/240,dt)))
    this.speed=speed
    const goal=grounded?Math.max(-.075,Math.min(.066,accel*.0086)):0
    const w=12,t=Math.exp(-w*dt),x=this.front-goal,k=this.derivative+w*x
    this.front=goal+(x+k*dt)*t
    this.derivative=(this.derivative-w*k*dt)*t
    return this.front
  }
}
