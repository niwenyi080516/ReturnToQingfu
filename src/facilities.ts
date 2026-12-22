import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const facilityNames = [
  'RecyclingBin','NoticeBoard','Wayfinding','Manhole','Basketball','FenceFoot',
  'TennisPost','FitnessBase','FitnessCap','GoalSocket','CanopyAnchor','CeilingLight',
  'PierSkirt','GarageAnchor','SpeedDark','SpeedGold','RooftopVent',
] as const
export type Facility = typeof facilityNames[number]
export type FacilityPlace = (name:Facility,x:number,y:number,z:number,angle?:number,sx?:number,sy?:number,sz?:number)=>boolean
let library: Map<Facility,T.BufferGeometry>|undefined
let sharedMaterial:T.MeshStandardMaterial|undefined

export function registerFacilities(scene:T.Group) {
  scene.updateMatrixWorld(true)
  const data=new Map<Facility,T.BufferGeometry>()
  for(const name of facilityNames) {
    const mesh=scene.getObjectByName(name)
    if(!(mesh instanceof T.Mesh)||!(mesh.material instanceof T.MeshStandardMaterial)||
      !mesh.geometry.hasAttribute('position')||!mesh.geometry.hasAttribute('normal')||
      !mesh.geometry.hasAttribute('color'))throw Error('Missing facility asset: '+name)
    data.set(name,mesh.geometry.clone().applyMatrix4(mesh.matrixWorld))
    sharedMaterial ??= mesh.material.clone()
  }
  if(sharedMaterial)sharedMaterial.name='Baked facility enamel and cast stone'
  library=data
}

/** Bake each installation matrix once into small static spatial cells; all
 * variants share one PBR material. No per-object render/update work, and no
 * extra collision surfaces. In the editable export each object retains its
 * campus section and assembly identity. */
export function facilityKit(section:()=>string) {
  type Site={name:Facility,x:number,y:number,z:number,angle:number,sx:number,sy:number,sz:number,section:string}
  const installed:Site[]=[]
  const place:FacilityPlace=(name,x,y,z,angle=0,sx=1,sy=1,sz=1)=>{
    if(!library?.has(name))return false
    installed.push({name,x,y,z,angle,sx,sy,sz,section:section()})
    return true
  }
  function mount(scene:T.Scene,editable:boolean) {
    if(!library||!sharedMaterial)return
    const buckets=new Map<string,T.BufferGeometry[]>()
    let triangles=0
    const counts:Record<string,number>={}
    for(const site of installed){
      const {name,x,y,z,angle,sx,sy,sz}=site
      const source=library.get(name)!
      const m=new T.Matrix4().makeRotationY(angle).scale(new T.Vector3(sx,sy,sz)).setPosition(x,y,z)
      const g=source.clone().applyMatrix4(m)
      if(editable){
        const mesh=new T.Mesh(g,sharedMaterial)
        mesh.name=site.section+' · '+name
        mesh.castShadow=mesh.receiveShadow=true
        scene.add(mesh)
      }else{
        const cell=Math.floor((x+290)/145)+'/'+Math.floor((z+260)/132)
        if(!buckets.has(cell))buckets.set(cell,[])
        buckets.get(cell)!.push(g)
      }
      counts[name]=(counts[name]??0)+1
      triangles+=(g.index?.count??g.getAttribute('position').count)/3
    }
    for(const [cell,geometries] of buckets){
      const merged=mergeGeometries(geometries)
      if(!merged)throw Error('Facility buffer alignment: '+cell)
      merged.computeBoundingSphere()
      const mesh=new T.Mesh(merged,sharedMaterial)
      mesh.name='设施模型 / '+cell
      mesh.castShadow=mesh.receiveShadow=true
      mesh.matrixAutoUpdate=false
      scene.add(mesh)
      geometries.forEach(g=>g.dispose())
    }
    scene.userData.facilityKit={total:installed.length,north:installed.filter(s=>s.z<0).length,
      south:installed.filter(s=>s.z>0).length,batches:buckets.size,triangles,counts}
  }
  return {place,mount}
}
