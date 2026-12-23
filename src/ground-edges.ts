import * as T from 'three'
import { plantGeometry } from './planting.ts'

export type Bounds = {l:number;r:number;n:number;s:number}
export const rectAt=(x:number,z:number,w:number,d:number):Bounds=>({l:x-w/2,r:x+w/2,n:z-d/2,s:z+d/2})
type Kind = 'road' | 'walk' | 'bed' | 'solid' | 'rubber' | 'existing' | 'clear' | 'cross'
type Surface={kind:Kind; rect:Bounds; y:(x:number,z:number)=>number}
const flat=()=>0
const inside=(x:number,z:number,b:Bounds)=>x>=b.l&&x<=b.r&&z>=b.n&&z<=b.s
type Edge={ax:number;az:number;bx:number;bz:number;ay:number;by:number;style:'bed'|'road'|'walk'|'flush'}
const top={bed:.104,road:.090,walk:.077,flush:.012}
const order={road:1,bed:2,walk:3,solid:4,rubber:4,cross:5,clear:6,existing:7}

export function groundSurvey() {
  const faces:Surface[]=[]
  const replacements:{rect:Bounds;y:Surface['y']}[]=[]
  const cells=new Map<string,Surface[]>()
  const key=(x:number,z:number)=>Math.floor(x/10)+'/'+Math.floor(z/10)
  function add(kind:Kind,rect:Bounds,y:(x:number,z:number)=>number=flat) {
    if(rect.r<=rect.l||rect.s<=rect.n)return
    const face={kind,rect,y}
    faces.push(face)
    // Keep masks spatially local; the base meadow is never registered as a mask.
    for(let x=Math.floor(rect.l/10);x<=Math.floor(rect.r/10);x++)
      for(let z=Math.floor(rect.n/10);z<=Math.floor(rect.s/10);z++) {
        const k=x+'/'+z
        if(!cells.has(k))cells.set(k,[])
        cells.get(k)!.push(face)
      }
  }
  function has(x:number,z:number,...kinds:Kind[]) {
    return (cells.get(key(x,z))??[]).some(f=>kinds.includes(f.kind)&&inside(x,z,f.rect))
  }
  function replaceFlatEdge(rect:Bounds,y:Surface['y']) {
    add('existing',rect)
    replacements.push({rect,y})
  }
  const meadow=(x:number,z:number)=>!has(x,z,'road','walk','bed','solid','rubber','existing','clear')
  function trace(bounds:Bounds,exclude:(x:number,z:number)=>boolean=()=>false) {
    const out:Edge[]=[]
    const used=new Set<string>()
    // Trace the outside of the real rendered surface unions. A shared internal
    // seam between asphalt rectangles must never grow a curb.
    for(const {kind,rect:b,y} of [...faces].sort((a,b)=>order[a.kind]-order[b.kind])){
      if(kind!=='road'&&kind!=='bed'&&kind!=='walk')continue
      const {l,r,n,s}=b
      for(const [x1,z1,x2,z2,nx,nz] of [[l,n,r,n,0,-1],[l,s,r,s,0,1],[l,n,l,s,-1,0],[r,n,r,s,1,0]]){
        const len=Math.hypot(x2-x1,z2-z1)
        if(len<.32)continue
        const count=Math.ceil(len/1.20)
        for(let j=0;j<count;j++){
          const a=j/count,c=(j+1)/count,q=(a+c)/2
          const x=x1+(x2-x1)*q,z=z1+(z2-z1)*q
          if(!inside(x,z,bounds))continue
          const dx=x2-x1,dz=z2-z1
          const ax=x1+dx*a,az=z1+dz*a,bx=x1+dx*c,bz=z1+dz*c
          const samples=[[x,z],[ax,az],[bx,bz]]
          // Existing modelled curbs (and their collision blocks) are left as-is.
          if(samples.some(([u,v])=>exclude(u,v)||has(u,v,'solid','clear','existing')))continue
          const ox=x+nx*.13,oz=z+nz*.13
          const ix=x-nx*.13,iz=z-nz*.13
          if (kind==='road' && samples.some(([u,v])=>has(u+nx*.12,v+nz*.12,'road')))continue
          if (kind==='walk' && (!meadow(ox,oz)||has(ix,iz,'road','bed')))continue
          if (kind==='bed' && (has(ox,oz,'bed','road')||!has(ix,iz,'bed')))continue
          const crosses=(cells.get(key(x,z))??[]).some(f=>f.kind==='cross'&&
            inside(x+nx*1.1,z+nz*1.1,f.rect)&&inside(x-nx*1.1,z-nz*1.1,f.rect))
          const style=kind==='road'&&crosses?'flush':kind
          const k=[Math.round(x*5),Math.round(z*5),nx!==0?0:1].join(':')
          if(used.has(k))continue
          used.add(k)
          out.push({ax,az,bx,bz,ay:y(ax,az),by:y(bx,bz),style})
        }
      }
    }
    // The old raised-strip planes on the spine road had no sides. Replace
    // those exact centerlines with a full concrete profile, split at paths.
    for(const {rect:b,y} of replacements){
      const longX=b.r-b.l>b.s-b.n
      const count=Math.ceil((longX?b.r-b.l:b.s-b.n)/1.2)
      for(let i=0;i<count;i++){
        const f=i/count,g=(i+1)/count
        const ax=longX?b.l+(b.r-b.l)*f:(b.l+b.r)/2
        const bx=longX?b.l+(b.r-b.l)*g:ax
        const az=longX?(b.n+b.s)/2:b.n+(b.s-b.n)*f
        const bz=longX?az:b.n+(b.s-b.n)*g
        const x=(ax+bx)/2,z=(az+bz)/2
        if(!inside(x,z,bounds)||[[ax,az],[x,z],[bx,bz]].some(([u,v])=>
          exclude(u,v)||has(u,v,'clear','solid')))continue
        const nx=longX?0:1,nz=longX?1:0
        const crossing=(cells.get(key(x,z))??[]).some(f=>f.kind==='cross'&&
          inside(x+nx*1.1,z+nz*1.1,f.rect)&&inside(x-nx*1.1,z-nz*1.1,f.rect))
        out.push({ax,az,bx,bz,ay:y(ax,az),by:y(bx,bz),style:crossing?'flush':'road'})
      }
    }
    return out
  }
  return {add,meadow,has,trace,replaceFlatEdge}
}

let distant:T.BufferGeometry|undefined
export function registerKerbDistance(root:T.Group){const m=root.getObjectByName('FarKerb');if(m instanceof T.Mesh&&m.geometry.hasAttribute('color')&&m.geometry.index?.count===36)distant=m.geometry}
export function mountEdges(scene:T.Scene,edges:Edge[],editable:boolean,cellIndex?:{trackInstance(m:T.InstancedMesh,b:T.Box3):void}) {
  const part=plantGeometry('Kerb')
  if(!part)return
  const metrics={north:0,south:0,flush:0,bed:0,walk:0,road:0}
  const far=editable?undefined:distant, cellSize=far?64:24
  const lod:{mesh:T.InstancedMesh,box:T.Box3,near:boolean}[]=[]
  const cells=new Map<string,Edge[]>()
  for(const e of edges){
    const x=(e.ax+e.bx)/2,z=(e.az+e.bz)/2
    const k=Math.floor(x/cellSize)+'_'+Math.floor(z/cellSize)
    if(!cells.has(k))cells.set(k,[])
    cells.get(k)!.push(e)
    metrics[z<0?'north':'south']++
    metrics[e.style]++
  }
  const material=new T.MeshStandardMaterial({name:'Ochre concrete / chamfered curb',vertexColors:true,roughness:.96})
  const obj=new T.Object3D(), c=new T.Color()
  const axis=new T.Vector3(1,0,0)
  for(const [k,items] of cells){
    const batch=new T.InstancedMesh(part,material,items.length)
    batch.name='Concrete_Edge_'+k
    batch.receiveShadow=true
    items.forEach(({ax,az,bx,bz,ay,by,style},i)=>{
      const d=new T.Vector3(bx-ax, by-ay, bz-az)
      obj.position.set((ax+bx)/2,(ay+by)/2,(az+bz)/2)
      obj.quaternion.setFromUnitVectors(axis,d.clone().normalize())
      // 6 mm mortar joints, even on curved-grade strips. No new collision walls.
      obj.scale.set(d.length()-.006,top[style]/.10,style==='flush'?1.16:1)
      obj.updateMatrix()
      batch.setMatrixAt(i,obj.matrix)
      const v=.89+(.5+.5*Math.sin(ax*63.1+bz*23.9))*.12
      batch.setColorAt(i,c.setScalar(v))
    })
    batch.computeBoundingSphere()
    batch.computeBoundingBox()
    if(batch.boundingBox){const box=batch.boundingBox.clone().expandByScalar(.04);if(far)lod.push({mesh:batch,box,near:true});if(!editable)cellIndex?.trackInstance(batch,box)}
    if(editable)batch.userData.module='ConcreteKerb'
    scene.add(batch)
  }
  scene.userData.groundEdges=metrics
  const last=new T.Vector3(Infinity,Infinity,Infinity);let prev=-1
  return (eye:T.Vector3,q:number)=>{if(!far||(q===prev&&last.distanceToSquared(eye)<1))return;last.copy(eye);prev=q
    const cut=[34,62,95][q]??62
    for(const l of lod){const near=l.box.distanceToPoint(eye)<cut+(l.near?4:-4);if(l.near!==near){l.mesh.geometry=near?part:far;l.near=near}}
  }
}
