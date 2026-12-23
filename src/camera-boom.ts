import { armFraction,clamp,type Block,type Point } from './motion.ts'
import { passageFloor } from './crossings.ts'
import { yardGrade } from './layout.ts'
/** Cover all four near-plane corners rather than just the centre of a ray. */
export function lensRadius(fov:number,aspect:number,near=.065){
  return clamp(.064+near*Math.tan(fov*Math.PI/360)*Math.hypot(aspect,1),.13,.29)
}
export function boomFraction(a:Point,b:Point,blocks:Block[],y:number,pad:number,ground=(x:number,z:number,y:number)=>passageFloor(x,z,y)??yardGrade(x,z)){
  const wall=armFraction(a,b,blocks,pad),dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)*wall/.27))
  const clear=(t:number)=>a.y+dy*t>=ground(a.x+dx*t,a.z+dz*t,y)+pad
  for(let i=1;i<=steps;i++){
    const t=wall*i/steps
    if(clear(t))continue
    let lo=wall*(i-1)/steps,hi=t
    for(let k=0;k<7;k++){const mid=(lo+hi)*.5;if(clear(mid))lo=mid;else hi=mid}
    return lo
  }
  return wall
}
export class BoomSpring {
  private hold=0
  reset(){this.hold=0}
  update(distance:number,limit:number,dt:number) {
    if(limit<distance){this.hold=.035;return limit}
    const wait=Math.min(this.hold,dt);this.hold-=wait
    return limit+(distance-limit)*Math.exp(-9*(dt-wait))
  }
}
