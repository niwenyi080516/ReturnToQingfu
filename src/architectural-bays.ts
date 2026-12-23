import * as T from 'three'
import {envelopePiece} from './envelope-kit.ts'
export const openingId=(end:boolean,side:number,bay:number,level:number)=>[+end,side,bay,level].join('/')
type Attr=T.BufferAttribute|T.InterleavedBufferAttribute
/** Stamp an 18-triangle, metre-authored Blender opening only into originally
 * exposed, non-door atlas bays. Solid covered rows stay broad planes. */
export function wallChambers(w:number,d:number,h:number,floors:number,nx:number,nz:number,west:boolean,allowed:Set<string>){
 const src=envelopePiece(west?'DormChamber':'HallChamber')?.geometry
 if(!src||allowed.size===0)return
 const P=src.attributes.position,N=src.attributes.normal,I=src.index!
 const vertices:number[]=[],normals:number[]=[],uvs:number[]=[],indices:number[]=[]
 let openings=0
 for(const [end,side,ux,uz,cx,cz,length,count] of [
   [0,1,1,0,0,d/2,w,nx],[0,-1,-1,0,0,-d/2,w,nx],[1,1,0,-1,w/2,0,d,nz],[1,-1,0,1,-w/2,0,d,nz],
 ]){
  const ox=-uz,oz=ux,reverse=ux<0||uz<0,pitch=length/count,story=h/floors
  const cut=(j:number,k:number)=>allowed.has(openingId(!!end,side,reverse?count-j-1:j,k))
  const occupied=Array.from({length:floors},(_,f)=>Array.from({length:count},(_,j)=>cut(j,f)).some(Boolean))
  for(let f=0;f<floors;f++){
   let height=1;if(!occupied[f])while(f+height<floors&&!occupied[f+height])height++
   for(let j=0;j<count;j++){
    const b=vertices.length/3
    function point(x:number,y:number,z:number,nx:number,ny:number,nz:number) {
      const u=x/4+.5,v=y/3.84,t=-length*.5+(j+u)*pitch
      vertices.push(cx+ux*t+ox*z,-h/2+(f+v)*story,cz+uz*t+oz*z);uvs.push(j+u,f+v)
      const dx=4*nx/pitch,dy=3.84*ny/story,L=Math.hypot(dx,dy,nz)||1
      normals.push((dx*ux+nz*ox)/L,dy/L,(dx*uz+nz*oz)/L)
    }
    if(cut(j,f)){
     openings++
     for(let i=0;i<P.count;i++){const s=N.getZ(i)<0?-1:1;point(P.getX(i),P.getY(i),P.getZ(i),s*N.getX(i),s*N.getY(i),s*N.getZ(i))}
     for(let i=0;i<I.count;i+=3){
       const a=I.getX(i),c=I.getX(i+1),e=I.getX(i+2)
       const sign=(P.getX(c)-P.getX(a))*(P.getY(e)-P.getY(a))-(P.getY(c)-P.getY(a))*(P.getX(e)-P.getX(a))
       if(sign>=0)indices.push(b+a,b+c,b+e);else indices.push(b+a,b+e,b+c)
     }
    }else{
     let span=1;while(j+span<count&&!cut(j+span,f))span++
     for(const [x,y] of [[-2,0],[-2+4*span,0],[-2+4*span,3.84*height],[-2,3.84*height]])point(x,y,0,0,0,1)
     indices.push(b,b+1,b+2,b,b+2,b+3);j+=span-1
    }
   }f+=height-1
  }
 }
 // Existing game's top and underside keep original orientation and UV scale.
 const cap=new T.BoxGeometry(w,h,d),p=cap.attributes.position,n=cap.attributes.normal,uv=cap.attributes.uv
 for(const group of cap.groups.slice(2,4)){
  const remap=new Map<number,number>()
  for(let i=group.start;i<group.start+group.count;i++){
   const k=cap.index!.getX(i)
   if(!remap.has(k)){remap.set(k,vertices.length/3);vertices.push(p.getX(k),p.getY(k),p.getZ(k));normals.push(n.getX(k),n.getY(k),n.getZ(k));uvs.push(uv.getX(k)*nx,uv.getY(k)*floors)}
   indices.push(remap.get(k)!)
  }
 }
 cap.dispose()
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.userData.windowChambers=openings
 return g
}
export function chamberSet(scene:T.Scene){
 const items:{mesh:T.Mesh,far:T.BufferGeometry,near:T.BufferGeometry,bounds:T.Box3,nearby:boolean}[]=[]
 const last=new T.Vector3(Infinity,0,0);let lastQ=-1
 function add(near:T.BufferGeometry,far:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number,west:boolean){
   const mesh=new T.Mesh(far,mat);mesh.position.set(x,y,z);mesh.updateMatrix();mesh.matrixAutoUpdate=false;mesh.castShadow=mesh.receiveShadow=true;mesh.name=west?'宿舍外墙真实凹窗':'教学楼外墙真实凹窗';scene.add(mesh)
   far.computeBoundingBox();const bounds=far.boundingBox!.clone().translate(mesh.position)
   items.push({mesh,far,near,bounds,nearby:false})
   const stats=scene.userData.chamberEvidence??={teaching:0,dorms:0,teachingBays:0,dormBays:0}
   if(west){stats.dorms++;stats.dormBays+=near.userData.windowChambers}else{stats.teaching++;stats.teachingBays+=near.userData.windowChambers}
 }
 function update(eye:T.Vector3,q:number){
  if(lastQ===q&&eye.distanceToSquared(last)<1)return false
  last.copy(eye);lastQ=q;let change=false
  for(const i of items){
   const show=i.bounds.distanceToPoint(eye)<([17,36,64][q]??36)+(i.nearby?2:-2)
   if(show!==i.nearby){i.nearby=show;i.mesh.geometry=show?i.near:i.far;change=true}
  }return change
 }
 return {add,update}
}
