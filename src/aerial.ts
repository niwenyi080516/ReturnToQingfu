// Coordinates in the game's local metres. Letters match the aerial review.
export const eastWing = [
  {x:93,z:-86,w:16,d:10,h:5.2},
  {x:98,z:-72,w:26,d:18,h:7.9},
  {x:102,z:-42,w:34,d:42,h:5.6},
]
export const canopy = { x:-191.6, z:144, w:8.2, d:32 }
export const garages = [
  {name:'南区篮球场地下车库入口',l:-95.5,r:-88.5,n:19.1,s:42,depth:3.35},
  {name:'南区田径场地下车库入口',l:-89,r:-82,n:216,s:236,depth:5.35},
]
export type Bounds = {l:number,r:number,n:number,s:number}
export const inside = (b:Bounds,x:number,z:number,m=0) =>
  x>=b.l-m && x<=b.r+m && z>=b.n-m && z<=b.s+m

// The original eastern street is straight at both junctions. Between them
// its centreline bows out toward the woods and returns to the rear crossing.
export const eastStreet = {l:76,r:82,n:14,s:238.2}
export function eastShift(z:number) {
  return z>94 && z<154 ? 3*(1-Math.cos((z-94)*Math.PI/30)) : 0
}
export const bend = {x:-99,z:47,r:9,half:2.85}
export const garageApron = {l:-89,r:-78,n:208,s:216}
export function onCourtDrive(x:number,z:number,m=0) {
  const {x:cx,z:cz,r,half} = bend
  if(x < cx-r-half-m || x > -78+m || z<19.1-m || z>cz+r+half+m)return false
  if(z<=cz)return Math.abs(x-cx+r)<=half+m
  if(x>=cx)return Math.abs(z-cz-r)<=half+m
  return Math.abs(Math.hypot(x-cx,z-cz)-r)<=half+m
}

// Preserve the clear ends of the bays, dorm entrances and cross paths.
export const parking = [
  {name:'篮球场北停车带',x:-189,z:22,dx:2.65,dz:0,w:2.65,d:5,count:28},
  {name:'宿舍东停车带',x:74.35,z:167,dx:0,dz:5.9,w:2.45,d:5.9,count:10},
  {name:'宿舍东停车带',x:83.55,z:167,dx:0,dz:5.9,w:2.45,d:5.9,count:10},
  {name:'南墙路边停车位',x:-57,z:236.45,dx:6,dz:0,w:6,d:2.45,count:8},
  {name:'南墙路边停车位',x:6,z:236.45,dx:6,dz:0,w:6,d:2.45,count:10},
].map(p=>({...p,l:p.x-p.w/2,r:p.x+p.dx*(p.count-1)+p.w/2,
  n:p.z-p.d/2,s:p.z+p.dz*(p.count-1)+p.d/2}))
export function onNewPaving(x:number,z:number,m=0) {
  return z>=13-m && (onCourtDrive(x,z,m) || inside(garageApron,x,z,m) ||
    garages.some(g=>inside(g,x,z,m)) || parking.some(p=>inside(p,x,z,m)))
}
