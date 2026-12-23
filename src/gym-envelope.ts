import * as T from 'three'
import {envelopePiece} from './envelope-kit.ts'
type Part=(g:T.BufferGeometry,mat:string|T.Material,x:number,y:number,z:number)=>void
/** Large original curtain bays, not extra windows. Two 12 mm gaskets, rolled
 * pressure plate and actual stepped drainage flashing stay at the measured
 * window opening. Existing opaque daylight glass remains a separate material. */
export function gymCurtain(part:Part,x:number,y:number,z:number,face:number,w:number,h:number,ts:number[],divider:boolean){
 const cap=envelopePiece('GymGlazingCap'),sill=envelopePiece('GymSillDrip');if(!cap||!sill)return false
 const nx=Math.sin(face),nz=Math.cos(face)
 const place=(item:typeof cap,u:number,v:number,len:number,vertical:boolean)=>{
  const g=item.geometry.clone().scale(len,1,1)
  if(vertical)g.rotateZ(Math.PI/2)
  g.rotateY(face);const faceOffset=.129
  part(g,item.material,x+u*nz+nx*faceOffset,y+v,z-u*nx+nz*faceOffset)
 }
 for(const s of [-1,1])place(cap,s*(w/2-.035),0,h,true)
 if(divider)place(cap,0,0,h,true)
 place(cap,0,h/2-.026,w,false);place(sill,0,-h/2+.012,w+.055,false)
 for(const row of ts)if(row>-.5*h+.075&&row<.5*h-.075)place(cap,0,row,w-.09,false)
 return true
}
export function gymFlashing(part:Part,x:number,y:number,z:number,len:number,angle:number,front:number){
 const p=envelopePiece('FoldedEave');if(!p)return false
 const g=p.geometry.clone().scale(len,1,1)
 // Roof/slope angle always uses world X, even for the rear gutter.
 if(front<0)g.rotateY(Math.PI)
 g.rotateZ(angle);part(g,p.material,x,y,z);return true
}
export function gymStandingSeam(part:Part,x:number,y:number,z:number,len:number,angle:number){
 const p=envelopePiece('GymStandingSeam');if(!p)return false
 part(p.geometry.clone().scale(len,1,1).rotateZ(angle),p.material,x,y,z);return true
}
