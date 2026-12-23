import * as T from 'three'
const names=['PoplarPollard','LawnN0','LawnN1','LawnM0','LawnM1','Hedge0','Hedge1'] as const
type Name=(typeof names)[number]
let library:Map<Name,T.BufferGeometry>|undefined
export function registerFieldBotany(scene:T.Group){
 const batch=new Map<Name,T.BufferGeometry>()
 for(const name of names){const m=scene.getObjectByName(name)
  if(!(m instanceof T.Mesh)||!m.geometry.index||!['position','normal','uv','color'].every(a=>m.geometry.hasAttribute(a)))throw Error('Missing original Blender botanical mesh '+name)
  batch.set(name,m.geometry)
 }library=batch
}
export const fieldBotany=(name:Name)=>library?.get(name)
export function plantPoplar(scene:T.Scene,x:number,grade:number,z:number){
 const g=fieldBotany('PoplarPollard');if(!g)return false
 const m=new T.Mesh(g,new T.MeshStandardMaterial({name:'Pruned poplar bark and healing wood',vertexColors:true,roughness:.95}))
 m.name='南梁古树 · 根颈与修剪伤口';m.position.set(x,grade,z);m.castShadow=m.receiveShadow=true;scene.add(m)
 return true
}
