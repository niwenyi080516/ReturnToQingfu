import type { Walker, Point } from './motion.ts'
import { garages, inside } from './aerial.ts'
import { axisAt, crossings, depth, halfWidth, mouth, nearOpening, passageAt, passageFloor, portal, soffit } from './crossings.ts'
import {
  ancientTree, campuses, entranceTreads, flagCourt, oldFlagCourt, inBounds, mainGate, northWestGate, roadsideFenceZ,
  schoolmates, southCourt, southFoot, southMouth, southPassage, southRearBeds, statue, training,
  venus, westLinks, yardGrade,
} from './layout.ts'

type Save = Point & { heading:number; pitch:number }
const lowest = -Math.max(depth,...garages.map(g=>g.depth))
const entries=campuses.flatMap(c=>entranceTreads(c.rear-c.sign*6.5,c.sign))

// Always match on the original coordinates. A landing next to the east
// passage is also in the gate rectangle, but must never be remapped by it.
export function recoverPosition(player:Walker, raw:unknown):Save|null {
  if (!raw || typeof raw!=='object') return null
  const saved=raw as Save
  const {x,y,z,heading,pitch}=saved
  if (![x,y,z,heading,pitch].every(Number.isFinite) || !inBounds(x,z)) return null
  if (player.canRestore(saved)) return saved
  if (y<lowest-.001 || y>4) return null

  function accept(u:number,v:number,h=yardGrade(u,v)){
    const point={x:u,y:h,z:v,heading,pitch}
    return player.canRestore(point) ? point : null
  }

  function atGrade(u:number,v:number) {
    let grade=yardGrade(u,v)
    const entry=entries.find(t=>Math.abs(u)<=t.w/2 && Math.abs(v-t.z)<=t.d/2)
    if(entry) grade+=entry.h
    const {inner,outer,width,steps,tread}=southPassage
    if(v>southMouth && v<southFoot && Math.abs(Math.abs(u)-(inner+outer)/2)<=width/2){
      const step=Math.min(steps,1+Math.floor((southFoot-v)/tread))
      grade=(step/steps-1)*southCourt.height
    }
    return player.supportHeight(u,v,grade)
  }

  // Stay on the same level when a tree, lamp or raised edge blocks the
  // chosen spot. Only probe nearby ground. Never jump onto a roof or rail.
  function landing(u:number,v:number,reach=2):Save|null {
    const level=atGrade(u,v)
    const exact=accept(u,v,level)
    if (exact) return exact
    for(let r=.5;r<=reach;r+=.5) for(let i=0;i<8;i++){
      const a=u+Math.cos(i*Math.PI/4)*r,b=v+Math.sin(i*Math.PI/4)*r
      const h=atGrade(a,b)
      if(Math.abs(h-level)>.35 || nearOpening(a,b,.3)) continue
      const safe=accept(a,b,h)
      if(safe) return safe
    }
    return null
  }

  const sign=Math.sign(z),ax=Math.abs(x),az=Math.abs(z)
  if (y===0 && nearOpening(x,z,.5)) {
    const exit=sign*(mouth+2.4)
    const route=crossings.find(c=>Math.abs(x-c.x)<=halfWidth+.5)!
    return accept(x,exit) ?? landing(route.x,exit)
  }
  const passage=passageAt(x,z,y)
  if (passage) {
    const floor=passageFloor(x,z,y)!
    return accept(x,z,floor) ?? accept(axisAt(passage,z),z,floor)
  }
  // The older straight tunnel footprint extends outside today's bends.
  if (az<portal && y<=soffit) {
    const route=crossings.find(c=>Math.abs(x-c.x)<=halfWidth)
    if (route) return accept(axisAt(route,z),z,-depth)
  }
  const ramp=garages.find(g=>inside(g,x,z))
  if (ramp) return accept(x,z) ?? accept((ramp.l+ramp.r)/2,z) ?? landing((ramp.l+ramp.r)/2,ramp.n-1)
  if (y < -southCourt.height-.001) return null

  for (const link of westLinks) {
    const dx=x-link.x
    if (Math.abs(dx)<link.w/2+.75 && Math.abs(az-link.z)<link.d/2)
      return landing(link.x+(dx<0?-1:1)*(link.w/2+2),sign*link.door)
  }
  if (x>=northWestGate.westJoin-.5 && x<=northWestGate.eastJoin+.5 && z>=-15 && z<=-8.5)
    return landing(northWestGate.carCenter,-15.6)
  if (az>roadsideFenceZ-.8 && az<28.4 && ax<mainGate.fenceJoinX+.9)
    return landing(0,sign*12)
  // The west stand's stairs partly overlap the footprint of the old dais.
  if (Math.abs(x-oldFlagCourt.x)<oldFlagCourt.w/2+1 && Math.abs(z-oldFlagCourt.z)<oldFlagCourt.d/2+1)
    return accept(x,z,atGrade(x,z)) ?? landing(oldFlagCourt.x,oldFlagCourt.z)
  if (Math.abs(x-flagCourt.x)<flagCourt.w/2+.5 && Math.abs(z-flagCourt.z)<flagCourt.d/2+.5)
    return landing(flagCourt.x+flagCourt.w/2+2.2,flagCourt.z)
  const npc=schoolmates.find(site=>Math.hypot(x-site.x,z-site.z)<.8)
  if (npc) return landing(x,npc.z+2)
  if (y===0 && z>=-193 && z< -184 && x>=-67 && x<=72) return landing(x,-198.5,5)
  if (Math.hypot(x-venus.x,z-venus.z)<venus.radius+1) return landing(x,venus.z-6)
  if (Math.hypot(x-statue.x,z-statue.z)<statue.radius+1) return landing(x,statue.z+6)
  if (Math.abs(x-ancientTree.x)<4 && Math.abs(z-ancientTree.z)<4)
    return landing(ancientTree.x,ancientTree.z+(z<ancientTree.z?-5:5))
  if (z>=72 && z<=91 && ax<=67) return landing(x,65.8)
  if (southRearBeds.some(b=>Math.abs(x-b.x)<=b.w/2 && Math.abs(z-b.z)<=b.d/2))
    return landing(x,157)

  // Old grades include flat lawns, the former deck and the lowered court.
  // First try a vertical correction without losing the original plan position.
  const sameColumn=accept(x,z,atGrade(x,z))
  if (sameColumn) return sameColumn
  if (z>121 && z<130 && ax<21) {
    const support=player.supportHeight(x,z,y)
    return accept(x,z,support) ?? landing(x,117)
  }
  if (z< -45 && z> -153 && Math.abs(x-training.x)<6) return landing(training.x,-75)
  return landing(x,z)
}
