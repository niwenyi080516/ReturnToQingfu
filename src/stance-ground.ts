// Presentation only: the Walker still decides whether a tread may be climbed.
import { passageFloor } from './crossings.ts'
import { walkGrade } from './layout.ts'
import { nearbyBlocks, clamp, type Block } from './motion.ts'
export class StanceGround {
  private source?:Block[]
  private nearby:Block[]=[]
  private i=Infinity
  private j=Infinity
  prepare(blocks:Block[],x:number,z:number) {
    const i=Math.floor(x),j=Math.floor(z)
    if(this.source===blocks&&this.i===i&&this.j===j)return
    this.i=i;this.j=j;this.source=blocks
    this.nearby=nearbyBlocks(blocks,i-1,i+2,j-1,j+2).filter(b=>Math.abs(b.x-(i+.5))<=b.w*.5+1.5&&Math.abs(b.z-(j+.5))<=b.d*.5+1.5)
  }
  level(x:number,z:number,y:number) {
    let surface=passageFloor(x,z,y)??walkGrade(x,z)
    for(const b of this.nearby)if(b.top>surface&&b.top<=y+.265&&b.top>=y-.51&&
      Math.abs(x-b.x)<=b.w*.5+.0001&&Math.abs(z-b.z)<=b.d*.5+.0001)surface=b.top
    return surface
  }
  sole(x:number,z:number,y:number,angle:number) {
    const dx=Math.sin(angle),dz=-Math.cos(angle),rx=-dz,rz=dx
    const height=this.level(x,z,y)
    const front=this.level(x+.10*dx,z+.10*dz,y),back=this.level(x-.065*dx,z-.065*dz,y)
    const right=this.level(x+.045*rx,z+.045*rz,y),left=this.level(x-.045*rx,z-.045*rz,y)
    // A discontinuity belongs to a vertical riser, never tilt a shoe to its face.
    return {height,pitch:Math.abs(front-back)<=.052?Math.atan2(front-back,.165):0,
      bank:Math.abs(right-left)<=.032?Math.atan2(right-left,.09):0}
  }
}
export function supportOffset(height:number,rootY:number){return clamp(height-rootY,-.38,.26)}
