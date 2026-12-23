import * as T from 'three'
import {hippedTiles} from './roofing.ts'
/** A distant slope is still opaque and casts the complete roof shadow. Camera
 * distance is measured to actual geometry, not just a building origin. */
export function roofSet(scene:T.Scene,editable:boolean) {
  type Family={tiers:T.BufferGeometry[]}
  const cache=new Map<string,Family>(),items:{mesh:T.Mesh,bounds:T.Box3,section:string,full:Family,tier:number}[]=[]
  const previous=new T.Vector3(Infinity,Infinity,Infinity);let last=-1
  function add(x:number,y:number,z:number,w:number,d:number,h:number,mat:T.Material) {
    const key=[w,d,h].join('/');let f=cache.get(key)
    if(!f){const tiers=([0,1,2]as const).map(q=>hippedTiles(w,d,h,q,true));f={tiers};cache.set(key,f)}
    const mesh=new T.Mesh(f.tiers[2],mat);mesh.position.set(x,y,z);mesh.updateMatrix();mesh.matrixAutoUpdate=false;mesh.castShadow=mesh.receiveShadow=true;mesh.name='Campus / glazed tile deck';scene.add(mesh)
    const bounds=new T.Box3(new T.Vector3(x-w/2,y,z-d/2),new T.Vector3(x+w/2,y+h,z+d/2))
    items.push({mesh,bounds,section:key,full:f,tier:2});scene.userData.envelopeRoofs={count:items.length,sourceShapes:cache.size}
  }
  function update(eye:T.Vector3,q:number){
    if(editable||q===last&&eye.distanceToSquared(previous)<2.25)return false
    previous.copy(eye);last=q;let changed=false
    for(const item of items){
     const r=item.bounds.distanceToPoint(eye),near=[0,17,38][q]??17,mid=[35,67,115][q]??67,hyst=3
     const next=near>0&&r<near+(item.tier===0?hyst:-hyst)?0:r<mid+(item.tier<2?hyst:-hyst)?1:2
     if(item.tier!==next){item.tier=next;item.mesh.geometry=item.full.tiers[next];changed=true}
    }return changed
  }
  return {add,update}
}
