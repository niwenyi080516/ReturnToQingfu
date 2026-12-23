import * as T from 'three'
import {envelopePiece} from './envelope-kit.ts'
/** The opaque physical filaments replace (not overlay) their matching coarse
 * net surface up close. In the GLB authoring export use the true near asset. */
export function sportsTextile(scene:T.Scene,editable:boolean){
 const items:{mesh:T.Mesh,cord:T.Mesh,bb:T.Box3,enabled:boolean}[]=[]
 const numbers={goals:0,tennis:0},last=new T.Vector3(Infinity,0,0);let previous=-1
 function add(kind:'Goal'|'Tennis',x:number,y:number,z:number,s:number,material:T.Material){
  const yarn=envelopePiece(kind+'Yarn'),sheet=envelopePiece(kind+'Sheet'),band=kind==='Tennis'?envelopePiece('TennisRibbon'):undefined
  if(!yarn||!sheet||kind==='Tennis'&&!band)return false
  function at(g:T.BufferGeometry,m:T.Material,label:string){
   const a=new T.Mesh(g,m);a.position.set(x,y,z);a.rotation.y=s<0?Math.PI:0;a.updateMatrix();a.matrixAutoUpdate=false;a.name=kind+' '+label;a.receiveShadow=true;a.castShadow=label==='Head tape';scene.add(a);return a
  }
  const cord=at(yarn.geometry,yarn.material,'Physical woven cord');if(band)at(band.geometry,band.material,'Head tape')
  numbers[kind==='Goal'?'goals':'tennis']++;scene.userData.sportsTextiles=numbers
  if(editable)return true
  const mesh=at(sheet.geometry,material,'Distance net');cord.visible=false;mesh.geometry.computeBoundingBox()
  items.push({mesh,cord,bb:mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrix),enabled:false});return true
 }
 function update(eye:T.Vector3,q:number){
  if(previous===q&&eye.distanceToSquared(last)<.25)return
  last.copy(eye);previous=q
  for(const i of items){const visible=q>0&&i.bb.distanceToPoint(eye)<([0,4.8,9.8][q]??4.8)+(i.enabled?.65:-.2);if(i.enabled!==visible){i.cord.visible=i.enabled=visible;i.mesh.visible=!visible}}
 }
 return {add,update}
}
