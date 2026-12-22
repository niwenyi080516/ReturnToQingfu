import * as T from 'three'

// Twelve tapered capsules follow the rendered bones, independent of the
// cached static shadow map. Their light-space endpoints fit in 1.1 KiB and
// update once per frame, not once per material or per screen pixel.
const segments=12,characters=3
type End={bone:T.Object3D,local:T.Vector3}
type Capsule={a:End,b:End,ra:number,rb:number}
type ArmLeg={arm:T.Bone,forearm:T.Bone,thigh:T.Bone,calf:T.Bone,shoe:T.Bone}
export function makeShadowRig(root:T.Object3D,hips:T.Bone,chest:T.Bone,head:T.Bone,limbs:ArmLeg[]){
  const list:Capsule[]=[]
  function end(bone:T.Object3D,y=0,z=0){return {bone,local:new T.Vector3(0,y,z)}}
  function cap(a:End,b:End,ra:number,rb=ra){list.push({a,b,ra,rb})}
  cap(end(head,.075),end(head,.19),.104,.086)
  cap(end(hips,.015),end(chest,.40),.147,.18)
  for(const l of limbs){
    cap(end(l.thigh),end(l.calf),.105,.084)
    cap(end(l.calf),end(l.shoe),.081,.049)
    cap(end(l.shoe,-.046,.035),end(l.shoe,-.06,-.14),.055,.054)
    cap(end(l.arm),end(l.forearm),.075,.060)
    cap(end(l.forearm),end(l.forearm,-.31,-.012),.057,.038)
  }
  const joints=new Set<T.Object3D>()
  const collect=(o:T.Object3D)=>{if(o===root||joints.has(o))return;if(o.parent)collect(o.parent);joints.add(o)}
  for(const {a,b} of list){collect(a.bone);collect(b.bone)}
  return {root,list,joints:[...joints]}
}
const systems=new WeakMap<T.Scene,ReturnType<typeof actorSolarSystem>>()
export function sunActors(scene:T.Scene){
  let system=systems.get(scene)
  if(!system){system=actorSolarSystem();systems.set(scene,system)}
  return system
}
export function actorSolarSystem(){
  const rigs:ReturnType<typeof makeShadowRig>[]=[]
  const data=new Float32Array(segments*2*characters*4)
  const texture=new T.DataTexture(data,segments*2,characters,T.RGBAFormat,T.FloatType)
  texture.name='Articulated sun occluders';texture.needsUpdate=true
  const origins=Array.from({length:characters},()=>new T.Vector4(0,0,0,0))
  const axisX=new T.Vector3(),axisY=new T.Vector3(),sun=new T.Vector3(),worldUp=new T.Vector3(0,1,0)
  const scratch=new T.Vector3(),center=new T.Vector3()
  const uniforms={personBones:{value:texture},personOrigin:{value:origins},personX:{value:axisX},personY:{value:axisY},personSun:{value:sun}}
  function update(direction:T.Vector3,eye:T.Vector3,quality:number){
    sun.copy(direction).normalize();axisX.crossVectors(worldUp,sun)
    if(axisX.lengthSq()<1e-7)axisX.set(1,0,0)
    axisX.normalize();axisY.crossVectors(sun,axisX)
    let used=0
    for(let i=0;i<characters;i++){
      const rig=rigs[i],o=origins[i]
      if(!rig||quality===0||(!rig.root.visible&&!rig.root.userData.shadowOnly)||rig.root.position.distanceToSquared(eye)>52**2){o.w=0;continue}
      // Refresh only the contributing bone hierarchy, not all clothing, hair,
      // skin and small mesh descendants that the renderer will visit anyway.
      rig.root.updateWorldMatrix(true,false)
      for(const bone of rig.joints)bone.updateWorldMatrix(false,false)
      center.setFromMatrixPosition(rig.root.matrixWorld)
      o.set(center.x,center.y,center.z,1);used++
      rig.list.forEach(({a,b,ra,rb},j)=>{
        const offset=(i*segments+j)*8
        for(let k=0;k<2;k++){
          const end=k===0?a:b
          scratch.copy(end.local).applyMatrix4(end.bone.matrixWorld).sub(center)
          data[offset+2*k]=scratch.dot(axisX);data[offset+2*k+1]=scratch.dot(axisY)
          data[offset+4+k]=scratch.dot(sun)
        }
        data[offset+6]=ra;data[offset+7]=rb
      })
    }
    if(used)texture.needsUpdate=true
    return used
  }
  function add(rig:ReturnType<typeof makeShadowRig>){if(rigs.length<characters)rigs.push(rig)}
  return {add,update,uniforms}
}
export const actorShadowGLSL=`
 uniform sampler2D personBones;
 uniform vec4 personOrigin[3];
 uniform vec3 personX,personY,personSun;
 float actorSunVisibility(vec3 receiver) {
   float shadow=0.;
   for(int i=0;i<3;i++){
     vec3 rel=receiver-personOrigin[i].xyz;
     if(personOrigin[i].w<=0. || abs(rel.x)>13. || abs(rel.z)>13. || rel.y>2.72 || rel.y< -3.2) continue;
     vec2 at=vec2(dot(rel,personX),dot(rel,personY));
     // A narrow light-space bounding strip eliminates nearly all receivers
     // before any per-bone lookup, including the ground alongside the shadow.
     if(abs(at.x)>1.12 || at.y<-.90 || at.y>2.53) continue;
     float z=dot(rel,personSun);
     for(int j=0;j<12;j++){
       vec4 line=texelFetch(personBones,ivec2(j*2,i),0);
       vec2 v=line.zw-line.xy;
       float u=clamp(dot(at-line.xy,v)/max(dot(v,v),.0000001),0.,1.);
       vec4 shape=texelFetch(personBones,ivec2(j*2+1,i),0);
       float radius=mix(shape.z,shape.w,u);
       float gap=mix(shape.x,shape.y,u)-z;
       if(gap<-.02 || gap>15.) continue;
       float aa=min(.075,.009+max(0.,gap)*.010);
       float dist=length(at-line.xy-v*u);
       float occ=(1.-smoothstep(radius-aa,radius+aa,dist))*smoothstep(-.02,.075,gap);
       shadow=max(shadow,occ);
     }
   }
   return 1.-.86*shadow;
 }`
