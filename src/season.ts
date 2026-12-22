import * as T from 'three'
import { yellowPaths } from './layout.ts'

export type LeafSite={x:number,y:number,z:number,scale:number,yaw:number,tint:number}
export function leafSites():LeafSite[]{
  let seed=326145
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const result:LeafSite[]=[]
  for(const path of yellowPaths){
    if(path.angle!==0)continue
    for(let group=0;group<12;group++){
      const u=(group+.5)*path.length/12-path.length/2
      const side=group%2===0?1:-1
      const center=path.z+side*(path.width/2-.22)
      for(let j=0;j<28;j++){
        const x=path.x+u+(rand()-.5)*3.4,z=center+(rand()-.5)*.8
        // Match the topmost visible paving face at a crossing.
        let height=.015
        for(const q of yellowPaths){
          const dx=x-q.x,dz=z-q.z,c=Math.cos(q.angle),s=Math.sin(q.angle)
          if(Math.abs(dx*c-dz*s)<q.length/2&&Math.abs(dx*s+dz*c)<q.width/2+.22)
            height=Math.max(height,q.angle?.032+Math.sign(q.angle)*.005:.047)
        }
        result.push({x,z,y:height+.006,scale:.065+rand()*.088,yaw:rand()*Math.PI*2,tint:Math.floor(rand()*5)})
      }
    }
  }
  // Gather a few windblown leaves against the apron; keep the central stone
  // pedestal and flowerbeds clear. Leaves never enter collision geometry.
  for(let j=0;j<230;j++){
    const x=(rand()-.5)*20,z=-36-rand()*14
    result.push({x,z,y:.009,scale:.065+rand()*.07,yaw:rand()*Math.PI*2,tint:j%5})
  }
  return result
}
export function fallenLeaf(){
  // Creased lance-shaped lamina, with its raised midrib as a real vertex.
  const p=[0,.02,-.58, -.23,.08,-.23, -.32,.15,.18, -.19,.06,.46, 0,.03,.72,
    .21,.07,.43,.34,.19,.12,.2,.095,-.24, 0,.21,.07]
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute([.5,0,.1,.2,0,.5,.12,.8,.5,1,.86,.78,1,.5,.9,.19,.5,.52],2))
  g.setIndex([0,8,1,1,8,2,2,8,3,3,8,4,4,8,5,5,8,6,6,8,7,7,8,0])
  g.computeVertexNormals()
  return g
}
export function season(scene:T.Scene){
  const sites=leafSites(), bins=new Map<string,LeafSite[]>()
  const palette=['#c2a052','#a57035','#a05c3f','#daaf66','#87794d']
  for(const site of sites){
    const key=[Math.floor(site.x/16),Math.floor(site.z/16)].join('/')
    if(!bins.has(key))bins.set(key,[])
    bins.get(key)!.push(site)
  }
  const g=fallenLeaf()
  const m=new T.MeshStandardMaterial({color:'#ffffff',side:T.DoubleSide,roughness:.91})
  const cells:T.InstancedMesh[]=[]
  const o=new T.Object3D(),color=new T.Color()
  for(const [key,group] of bins){
    const mesh=new T.InstancedMesh(g,m,group.length)
    mesh.name='Fallen leaves '+key
    group.forEach(({x,y,z,scale,yaw,tint},i)=>{
      o.position.set(x,y,z);o.rotation.y=yaw;o.scale.setScalar(scale);o.updateMatrix()
      mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,color.set(palette[tint]))
    })
    mesh.receiveShadow=true;mesh.computeBoundingSphere();scene.add(mesh);cells.push(mesh)
  }
  scene.userData.seasonLeaves=sites.length
  return (eye:T.Vector3,quality:number)=>{
    for(const mesh of cells)mesh.visible=mesh.boundingSphere!.distanceToPoint(eye)<[28,54,85][quality]
  }
}
