import {passageAt} from './crossings.ts'
import {ankle,runWeight,stepScale} from './gait.ts'
export type Site={x:number,y:number,z:number}
export type Ear=Site & {rx:number,rz:number}
export type Ped=Site & {facing:number,stride:number}
export const bound=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x))
export function contactPoint(p:Ped,speed:number,low:boolean,land:boolean):Site{
 const sign=land?0:(Math.floor(p.stride/Math.PI)%2?.095:-.095)
 const ahead=land?0:ankle(0,stepScale(speed)*Math.min(1,speed/.7),low?0:runWeight(speed),low?1:0).anchor
 const c=Math.cos(p.facing),s=Math.sin(p.facing)
 return {x:p.x+c*sign+s*ahead,y:p.y+.035,z:p.z+s*sign-c*ahead}
}
export function transfer(e:Ear,s:Site,self:boolean){
 const x=s.x-e.x,z=s.z-e.z,d=Math.hypot(x,z,s.y-e.y)
 return {pan:bound((x*e.rx+z*e.rz)/Math.max(1.35,d),-1,1)*(self?.52:.88),
 gain:self?1/(1+.075*Math.max(0,d-1.75)):d>=22?0:.48*bound((22-d)/5)/(1+.22*Math.max(0,d-1.1)),
 cut:self?1:1/(1+.035*d)}
}
const cell=18,key=(x:number,z:number)=>(x+100)*256+z+100
export class Canopy {
 private grid=new Map<number,Site[]>()
 constructor(trees:readonly Site[]){for(const t of trees){const k=key(Math.floor(t.x/cell),Math.floor(t.z/cell)),v=this.grid.get(k);if(v)v.push(t);else this.grid.set(k,[t])}}
 sample(e:Ear,p:Site){
  let density=0,direction=0
  const x0=Math.floor(e.x/cell),z0=Math.floor(e.z/cell)
  for(let x=x0-1;x<=x0+1;x++)for(let z=z0-1;z<=z0+1;z++)for(const t of this.grid.get(key(x,z))??[]){
   const dx=t.x-e.x,dz=t.z-e.z,dy=t.y+4.3-e.y,d=dx*dx+dz*dz+dy*dy
   if(d>=324)continue
   const w=(1-d/324)**3/(1+.014*d);density+=w;direction+=w*(dx*e.rx+dz*e.rz)/Math.max(1,Math.sqrt(d))
  }
  const cover=passageAt(p.x,p.z,p.y)?bound((-p.y-.06)/2.9):0,open=1-.93*cover,green=1-Math.exp(-1.45*density)
  return {air:(.02+.009*(1-green))*open,leaf:.047*green*open,cut:10400-8600*cover,pan:density?bound(direction/density,-1,1)*.83:0}
 }
}
