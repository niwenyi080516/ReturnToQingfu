import * as T from 'three'
import {instances} from './orchard.ts'
type ThreeForms=[T.BufferGeometry,T.BufferGeometry,T.BufferGeometry]
let far:ThreeForms|undefined,close:ThreeForms|undefined,source:(()=>Promise<T.Group>)|undefined,opening:Promise<boolean>|undefined
const read=(group:T.Group,prefix:string)=>[0,1,2].map(i=>{let o=group.getObjectByName(prefix+i);if(!(o instanceof T.Mesh)||!o.geometry.index||!o.geometry.attributes.color||!o.geometry.attributes.uv||!o.geometry.attributes.normal)throw Error('Incomplete original flowering tree: '+prefix+i);return o.geometry}) as ThreeForms
export function registerFlowering(group:T.Group,high:()=>Promise<T.Group>){far=read(group,'BloomF');source=high}
export async function prepareFlowering(){if(close)return true;if(!source)return false;return opening??=source().then(g=>{close=read(g,'BloomN');return true}).catch(()=>false)}
export function floweringLod(scene:T.Scene,k:number,matrices:T.Matrix4[],editable:boolean){
 const initial=editable?close?.[k]:far?.[k];if(!initial||!matrices.length)return
 const label='西府海棠花枝'+(k+1),lower=instances(scene,label,initial,matrices)!;lower.computeBoundingSphere()
 if(editable)return ()=>{}
 const originalBounds=lower.boundingSphere!.clone()
 let high:T.InstancedMesh|undefined,requested=false,ready=false,previous=-1
 const last=new T.Vector3(Infinity,Infinity,Infinity),states=new Uint8Array(matrices.length).fill(255)
 return (eye:T.Vector3,q:number)=>{
  if(last.distanceToSquared(eye)<.8**2&&previous===q&&ready===!!close)return
  last.copy(eye);previous=q;ready=!!close
  const radius=[7,17,29][q],from=lower.boundingSphere!.center.distanceTo(eye)
  if(!requested&&from<radius+originalBounds.radius+1){requested=true;void prepareFlowering()}
  if(!ready)return
  if(!high){high=new T.InstancedMesh(close![k],lower.material,matrices.length);high.name=label+' · 五瓣花近景';high.count=0;high.boundingSphere=originalBounds.clone();high.castShadow=high.receiveShadow=true;scene.add(high);lower.instanceMatrix.setUsage(T.DynamicDrawUsage);high.instanceMatrix.setUsage(T.DynamicDrawUsage)}
  let changed=false
  for(let i=0;i<matrices.length;i++){const b=matrices[i].elements,ds=Math.hypot(b[12]-eye.x,b[13]-eye.y,b[14]-eye.z),tier=ds<radius+(states[i]===1?2:-2)?1:0;if(tier!==states[i]){states[i]=tier;changed=true}}
  if(!changed)return
  let n=0,m=0;for(let i=0;i<states.length;i++)if(states[i])high.setMatrixAt(n++,matrices[i]);else lower.setMatrixAt(m++,matrices[i])
  lower.count=m;high.count=n;lower.visible=!!m;high.visible=!!n;lower.instanceMatrix.needsUpdate=high.instanceMatrix.needsUpdate=true
 }
}
