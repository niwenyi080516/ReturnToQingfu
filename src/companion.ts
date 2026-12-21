import { classmate, flagCourt, landmarks } from './layout.ts'
import { armFraction, clamp, Walker, type Block, type Point } from './motion.ts'

export const stops = [
  { id: 'motto', name: '校训石', x: classmate.x - 1.94, z: classmate.z + 1.89, radius: 6, action: '一起在校训石留念', line: '当年天天从这儿过，还真没停下来好好看过这八个字。' },
  { id: 'shade', name: '黄砖林荫路', x: 12.6, z: -50, radius: 6, action: '停下来听树叶声', line: '你听，风一来，整条路的树都在响。' },
  ...[
    ['flag', flagCourt.name, '在国旗广场留念', '站在这里，总会想起升旗结束后大家挤着往教室跑。'],
    ['gallery', '南区连廊', '一起看南区连廊', '下雨时最喜欢走这条路，能听见雨砸在顶棚上。'],
    ['track', '南区操场', '在跑道旁碰个拳', '以前总说再跑一圈就走，一转眼天就黑了。'],
  ].map(([id, name, action, line]) => {
    const {x,z}=landmarks.find(p=>p.name===name)!
    return {id,name,x,z,radius:9,action,line}
  }),
]
type Mode = 'idle' | 'following' | 'waiting'
type Trace = Point & { low: boolean; hop?: boolean }
const gap = (a: Point, b: Point) => Math.hypot(a.x-b.x,a.z-b.z)
const snap = (p: Walker): Trace => ({x:p.x,y:p.y,z:p.z,low:p.crouch})

export class Companion {
  readonly walker: Walker
  readonly stamps: Set<string>
  mode: Mode = 'idle'
  goal: string | null = null
  gesture = 0
  private trail: Trace[] = []
  private takeoff: Trace | null = null
  private stuck = 0
  private progress = Infinity
  private waitReason = false

  readonly blocks: Block[]
  constructor(blocks: Block[], saved: unknown = []) {
    this.blocks = blocks
    this.walker = new Walker(blocks, [])
    this.stamps = new Set(Array.isArray(saved) ? saved.filter(v=>stops.some(s=>s.id===v)) : [])
    this.home()
  }
  home() {
    this.leave()
    this.walker.reset({ ...classmate, name: '倪文一', heading: -Math.PI + .26 })
  }
  leave() {
    this.mode = 'idle'
    this.goal = null
    this.gesture = 0
    this.clearTrail()
  }
  private clearTrail() {
    this.trail.length=0
    this.takeoff=null
    this.stuck=0
    this.progress=Infinity
    this.walker.speed=this.walker.vx=this.walker.vz=0
    this.walker.jumpTime=0
  }
  wait() {
    if(this.mode === 'idle') return
    this.mode='waiting'
    this.clearTrail()
    this.gesture = 0
  }
  close(p: Walker, limit=3.35) {
    const n=this.walker
    return p.grounded && !p.fly && !p.seat && n.grounded &&
      gap(n,p)<=limit && Math.abs(n.y-p.y)<.85 &&
      armFraction({x:n.x,y:n.y+1.04,z:n.z},{x:p.x,y:p.y+1.04,z:p.z},this.blocks)>.97
  }
  invite(p: Walker) {
    if (!this.close(p)) return false
    this.clearTrail()
    this.mode='following'
    this.trail.push(snap(p))
    return true
  }
  cheer(p: Walker) {
    if (!this.close(p, 2.6) || this.gesture>.45) return false
    this.gesture = 1.35
    return true
  }
  nearbyStop(p: Walker) {
    if(this.mode!=='following'||!this.close(p, 4.4))return undefined
    return stops.find(s=>!this.stamps.has(s.id) && Math.hypot(p.x-s.x,p.z-s.z)<=s.radius
      && Math.hypot(this.walker.x-s.x,this.walker.z-s.z)<=s.radius+1.5)
  }
  claim(p: Walker) {
    const s=this.nearbyStop(p)
    if (!s) return undefined
    this.stamps.add(s.id)
    if(this.goal===s.id)this.goal=null
    this.gesture=1.35
    return s
  }
  get destination(){ return stops.find(s=>s.id===this.goal) }
  get separation(){ return this.waitReason }
  takeNotice() { this.waitReason=false }

  step(p:Walker,dt:number) {
    const n=this.walker
    this.gesture=Math.max(0,this.gesture-dt)
    if(this.mode!=='following' || p.fly || this.gesture>.28) {
      if(!n.grounded)n.step(dt,{forward:0,right:0,run:false,low:n.crouch,up:false})
      return
    }
    const distance=gap(p,n)
    if(distance>28 || this.trail.length>85) {
      this.wait()
      this.waitReason=true
      return
    }
    const last=this.trail.at(-1)
    if(!p.grounded) {
      this.takeoff??=last ?? snap(p)
    } else if (this.takeoff) {
      // A missed edge is not a mandatory hop. Mark only meaningful air gaps.
      const jump = gap(this.takeoff,p)>1.05 || p.y-this.takeoff.y>.23
      if(jump) {
        const launch=this.takeoff
        if (last!==launch && gap(last??launch,launch)>.2)this.trail.push(launch)
        this.trail.push({...snap(p),hop:true})
      } else if (!last || gap(p,last)>.35) this.trail.push(snap(p))
      this.takeoff=null
    } else if(!last || gap(p,last)>.58 || p.crouch!==last.low) {
      this.trail.push(snap(p))
    }
    let target = this.trail[0]
    while(target && this.trail.length>1 && gap(n,target)<.31 && Math.abs(n.y-target.y)<.6){
      this.trail.shift()
      target=this.trail[0]
      this.progress=Infinity
      this.stuck=0
    }
    let forward=0, run=false
    if(target && distance>1.48) {
      const d=gap(n,target)
      if(d>.14){
        n.heading=Math.atan2(target.x-n.x,n.z-target.z)
        run=distance>4.25||!!target.hop
        forward=clamp(d/(run?.68:.42),.27,1)
        if(target.hop && n.grounded && d>1.0 && d<4.2 && n.speed>1.5 && !target.low) {
          n.jump()
          target.hop=false
        }
      }
      if (d < this.progress - .085) { this.progress=d; this.stuck=0 }
      else if(forward>0) this.stuck+=dt
      if(this.stuck>2.7) {
        this.wait()
        this.waitReason=true
        return
      }
    }
    n.step(dt,{forward,right:0,run,low:!!target?.low,up:false})
  }
}
