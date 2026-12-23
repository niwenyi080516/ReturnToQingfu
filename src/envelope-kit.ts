import * as T from 'three'
export type SurfacePiece=T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
const parts=new Map<string,SurfacePiece>()
export function registerEnvelope(g:T.Group){
  const fresh=new Map<string,SurfacePiece>()
  g.updateMatrixWorld(true);g.traverse(o=>{
    if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial))return
    if(!o.geometry.attributes.normal||!o.geometry.attributes.uv||!o.geometry.attributes.color)throw Error('Invalid campus envelope: '+o.name)
    const result=new T.Mesh(o.geometry.clone().applyMatrix4(o.matrixWorld),o.material);fresh.set(o.name,result)
  })
  for(const n of ['HallChamber','DormChamber','RoofPanMaster','FoldedEave','CastSpandrel','DoorPullReturn','RainLouvre','RoadGrid','CourtGrid','TrackGrid','CopingCourse'])if(!fresh.has(n))throw Error('Missing envelope part: '+n)
  parts.clear();for(const [k,v] of fresh)parts.set(k,v)
}
export const envelopePiece=(n:string)=>parts.get(n)
type Part=(g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number)=>void
export function sectionAt(part:Part,name:string,x:number,y:number,z:number,angle:number,sx=1,sy=1,sz=1){
  const p=envelopePiece(name);if(!p)return false
  const g=p.geometry.clone().scale(sx,sy,sz).rotateY(angle);part(g,p.material,x,y,z);return true
}
/** A proper captured pan cross-section, in metres. Ignore drip-lip and use the
 * leading row's maximum at each x. Keep actual silhouette; radiance normal is
 * supplied by the mip-filtered tile normal map once, never multiplied twice. */
export function panSection():[number,number][]|undefined{
  const mesh=parts.get('RoofPanMaster');if(!mesh)return
  const p=mesh.geometry.attributes.position,map=new Map<number,number>()
  for(let i=0;i<p.count;i++){const x=Math.round(p.getX(i)*1e5)/1e5;map.set(x,Math.max(p.getY(i),map.get(x)??0))}
  const keys=[...map].sort((a,b)=>a[0]-b[0]),base=Math.min(...keys.map(q=>q[1]))
  return keys.map(([x,y])=>[x/.4,y-base])
}
/** Default fallback when optional source data isn't resident. Deeper faces
 * never narrow a real pass-through; only exterior backing edges move. */
export function insetBacking(cx:number,w:number,mainX:number,fullWidth:number,depth:number,s:number){
 const l=cx-w/2,r=cx+w/2,L=l+(Math.abs(l-(mainX-fullWidth/2))<1e-4?s:0),R=r-(Math.abs(r-(mainX+fullWidth/2))<1e-4?s:0)
 return {x:(L+R)/2,w:R-L,d:depth-2*s}
}
