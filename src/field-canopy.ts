import * as T from 'three'
import {weather} from './outdoor-light.ts'
type Datum={value:number}
type Pair=[T.BufferGeometry,T.BufferGeometry]
let sections:Pair|undefined,skyline:Pair|undefined,pigment:T.Texture|undefined,native:Pair|undefined,decodeNative:(()=>Promise<T.Group>)|undefined,opening:Promise<boolean>|undefined
function pair(scene:T.Group,key:string):Pair{
 return [0,1].map(i=>{const m=scene.getObjectByName(key+i)
  if(!(m instanceof T.Mesh)||!m.geometry.index||!m.geometry.attributes.uv)throw Error('Missing Blender crown '+key+i)
  return m.geometry}) as Pair
}
export function registerCrownLayers(scene:T.Group,map:T.Texture,loader:()=>Promise<T.Group>){
 sections=pair(scene,'CrownVolume');skyline=pair(scene,'CrownFar')
 map.flipY=false;map.colorSpace=T.NoColorSpace;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.anisotropy=4;map.needsUpdate=true
 pigment=map;decodeNative=loader
}
export async function openRealLeaf(){
 if(native)return true;if(!decodeNative)return false
 return opening??=decodeNative().then(g=>{const p=pair(g,'RealCrown')
  if(p.some(v=>v.index!.count<12000||v.index!.count>30000))return false
  native=p;return true}).catch(()=>false)
}
export function closeCrownState(){return {sockets:{value:Array.from({length:3},()=>new T.Vector4())},inUse:{value:0}}}
type State=ReturnType<typeof closeCrownState>
export const crownSection=(i:number,far=false)=>(far?skyline:sections)?.[i]
const vertexPlane=`varying float vCrownGate;
 float coverageAxis(vec2 q,vec3 ray){
  mat3 m=mat3(modelMatrix);
  #ifdef USE_INSTANCING
  m=m*mat3(instanceMatrix);
  #endif
  vec3 v=normalize(vec3(dot(ray,m[0])/max(.00001,dot(m[0],m[0])),dot(ray,m[1])/max(.00001,dot(m[1],m[1])),dot(ray,m[2])/max(.00001,dot(m[2],m[2]))));
  vec4 a=abs(vec4(dot(v,vec3(.991562,0.,-.129634)),dot(v,vec3(.383516,0.,-.923534)),dot(v,vec3(-.608046,0.,-.793902)),v.y));
  float slot=mod(floor(q.x*8.)+8.*floor(q.y*4.),16.);
  int axis=int(slot<12.?floor(slot/3.):slot-12.);float best=max(max(a.x,a.y),max(a.z,a.w));
  return smoothstep(best-.18,best,a[axis]);
 }\n`
const leafAlpha=`float artLeafAlpha(vec4 d,float w){float local=clamp(.5+(d.r-.5)*.7+(d.g-.5)*.35+(d.b-.63)*1.05,.03,.97);
 return d.a*smoothstep(local-.20,local+.20,w);}\n`
const nativeLookup=`uniform vec4 nativeSockets[3];uniform float nativeCount;
 float socketWeight(vec3 world){float w=0.;if(nativeCount<.5)return w;
 for(int i=0;i<3;i++){vec3 d=world-nativeSockets[i].xyz;if(dot(d,d)<.00001)w=max(w,nativeSockets[i].w);}return w;}\n`
export function crownSurface(clock:Datum,state:State){
 if(!sections||!skyline||!pigment)return
 const m=new T.MeshStandardMaterial({map:pigment,alphaTest:.23,alphaToCoverage:true,roughness:.92,side:T.DoubleSide,shadowSide:T.DoubleSide})
 m.name='Multi-depth original Blender leaves'
 m.onBeforeCompile=s=>{
  s.uniforms.leafClock=clock;s.uniforms.nativeSockets=state.sockets;s.uniforms.nativeCount=state.inUse
  s.vertexShader=vertexPlane+nativeLookup+'uniform float leafClock;varying vec3 crownLobe;varying float coreReplace;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec3 body=position;coreReplace=0.;vCrownGate=1.;
   #ifdef USE_INSTANCING
   vec3 site=(modelMatrix*instanceMatrix[3]).xyz;
   float d=distance(site,cameraPosition);if(d<11.)coreReplace=socketWeight(site);
   vCrownGate=coverageAxis(uv,cameraPosition-site);
   vec3 tip=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
   float wind=(sin(dot(tip.xz,vec2(.42,.24))+site.y*.24+leafClock*1.34)+.26*sin(dot(tip.xz,vec2(1.12,-.59))+leafClock*2.5))
     *smoothstep(.16,1.,length(position))*(1.-smoothstep(25.,65.,d));
   transformed.xz+=vec2(.014,.006)*wind;body=mat3(instanceMatrix)*position;
   #endif
   transformed*=step(.002,vCrownGate)*(1.-step(.999,coreReplace));
   crownLobe=mat3(viewMatrix)*normalize(body+vec3(0.,.13,0.));`)
  s.fragmentShader=leafAlpha+'varying float vCrownGate,coreReplace;varying vec3 crownLobe;\n'+s.fragmentShader
   .replace('#include <map_fragment>',`vec4 flora=texture2D(map,vMapUv);
     float organ=clamp(.5+(flora.r-.50)*.69+(flora.g-.50)*.35+(flora.b-.64)*.55,.02,.98);
     diffuseColor.rgb*=.45+.57*flora.b;diffuseColor.a*=artLeafAlpha(flora,vCrownGate)*(1.-smoothstep(.005+.75*organ,.215+.75*organ,coreReplace));`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 d1=dFdx(-vViewPosition),d2=dFdy(-vViewPosition);vec2 f1=dFdx(vMapUv)*vec2(8.,4.),f2=dFdy(vMapUv)*vec2(8.,4.);
      vec3 a=cross(d2,normal),b=cross(normal,d1);vec3 tangent=a*f1.x+b*f2.x,bit=a*f1.y+b*f2.y;
      vec2 xy=(flora.rg*2.-1.)*.94;vec3 folded=normal*sqrt(max(.05,1.-dot(xy,xy)));
      if(min(dot(tangent,tangent),dot(bit,bit))>1e-14)folded+=normalize(tangent)*xy.x-normalize(bit)*xy.y;
      vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);normal=normalize(.34*normalize(folded)+.70*normalize(crownLobe+.27*up)+.16*up);`)
 }
 m.customProgramCacheKey=()=>'field-native-multidepth-v1'
 const depth=new T.MeshDepthMaterial({map:pigment,alphaTest:.23,depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
 depth.onBeforeCompile=s=>{
  s.uniforms.crownSun=weather.sun
  s.vertexShader='uniform vec3 crownSun;\n'+vertexPlane+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vCrownGate=coverageAxis(uv,crownSun);transformed*=step(.002,vCrownGate);')
  s.fragmentShader=leafAlpha+'varying float vCrownGate;\n'+s.fragmentShader.replace('#include <map_fragment>','diffuseColor.a*=artLeafAlpha(texture2D(map,vMapUv),vCrownGate);')
 }
 depth.customProgramCacheKey=()=>'field-native-multidepth-sun-v1'
 return {m,depth}
}

type Site={v:Float32Array,t:Float32Array,index:number,k:number,x:number,y:number,z:number,r:number}
export function foregroundCrown(scene:T.Scene,source:(T.InstancedMesh|undefined)[],state:State,clock:Datum){
 const streams=source.map(s=>s?{n:s.count,v:s.instanceMatrix.array as Float32Array,t:s.instanceColor?.array as Float32Array}:null)
 let bins:Map<string,Site[]>|undefined,launched=false,meshes:T.InstancedMesh[]|undefined
 const stats={active:0,maximum:0,requests:0,triangles:0};scene.userData.physicalLeafLod=stats
 const slots:{site?:Site,w:number,goal:number}[]=Array.from({length:3},()=>({w:0,goal:0}))
 const last=new T.Vector3(Infinity,Infinity,Infinity);let oq=-1,ot=-1,readyLast=false,dirty=true
 const registry:(Site|undefined)[][]=[[],[]],temp=new T.Matrix4(),color=new T.Color()
 const nearMat=new T.MeshStandardMaterial({name:'Native rolled leaves and branches',vertexColors:true,roughness:.92,alphaTest:.2,alphaToCoverage:true,side:T.DoubleSide})
 nearMat.onBeforeCompile=s=>{
  s.uniforms.nativeSockets=state.sockets;s.uniforms.nativeCount=state.inUse;s.uniforms.leafClock=clock
  s.vertexShader=nativeLookup+'uniform float leafClock;varying vec3 shapeN;varying vec2 branchFade;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec3 site=(modelMatrix*instanceMatrix[3]).xyz;branchFade=vec2(socketWeight(site),uv.x);
    vec3 tip=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
    float wind=(sin(dot(tip.xz,vec2(.42,.24))+site.y*.24+leafClock*1.34)+.26*sin(dot(tip.xz,vec2(1.12,-.59))+leafClock*2.5))*smoothstep(.16,1.,length(position));
    transformed.xz+=vec2(.014,.006)*wind;transformed.z+=.002*uv.y*sin(2.11*leafClock+tip.x);
    shapeN=mat3(viewMatrix)*normalize(mat3(instanceMatrix)*position+vec3(0.,.13,0.));`)
  s.fragmentShader='varying vec3 shapeN;varying vec2 branchFade;\n'+s.fragmentShader
   .replace('#include <alphatest_fragment>','diffuseColor.a*=smoothstep(.005+.75*branchFade.y,.215+.75*branchFade.y,branchFade.x);\n#include <alphatest_fragment>')
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n if(branchFade.y>.015){vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);normal=normalize(normal*.46+.61*normalize(shapeN+.25*up)+.13*up);}')
 };nearMat.customProgramCacheKey=()=>'field-folded-foreground-v1'
 function clear(i:number){slots[i]={w:0,goal:0};state.sockets.value[i].w=0}
 return (t:number,eye:T.Vector3,q:number)=>{
  const step=t===ot?1:Math.min(.14,Math.max(.001,t-ot))*3.8;ot=t
  const limit=eye.y<20?([0,1,3][q]??0):0
  if(!limit){if(oq!==q||state.inUse.value){slots.forEach((_,i)=>clear(i));if(meshes)for(const m of meshes){m.visible=false;m.count=0};state.inUse.value=stats.active=stats.triangles=0};oq=q;last.set(Infinity,Infinity,Infinity);return}
  if(!bins){bins=new Map();streams.forEach((src,k)=>{if(!src?.t)return;for(let i=0;i<src.n;i++){
   const v=src.v,j=i*16,x=v[j+12],y=v[j+13],z=v[j+14],r=.5*(Math.hypot(v[j],v[j+1],v[j+2])+Math.hypot(v[j+8],v[j+9],v[j+10]))
   const key=Math.floor(x/12)+'/'+Math.floor(z/12),site={x,y,z,r,k,index:i,v,t:src.t},row=bins!.get(key);if(row)row.push(site);else bins!.set(key,[site])
  }})}
  const ready=Boolean(native),check=last.distanceToSquared(eye)>.22**2||oq!==q||ready!==readyLast||dirty
  if(check){
   if(last.distanceToSquared(eye)>15**2)slots.forEach((_,i)=>clear(i))
   last.copy(eye);oq=q;readyLast=ready;dirty=false
   const near:{s:Site,d:number,rank:number}[]=[]
   for(let i=Math.floor((eye.x-10)/12);i<=Math.floor((eye.x+10)/12);i++)for(let j=Math.floor((eye.z-10)/12);j<=Math.floor((eye.z+10)/12);j++)for(const s of bins.get(i+'/'+j)??[]){
    const raw=(s.x-eye.x)**2+(s.y-eye.y)**2+(s.z-eye.z)**2;if(raw>100)continue
    const d=Math.sqrt(raw)-.7*Math.min(3.3,s.r);if(d<=5.5)near.push({s,d,rank:d-(slots.some(k=>k.site===s)?.45:0)})
   }
   near.sort((a,b)=>a.rank-b.rank);near.length=Math.min(limit,near.length)
   if(!ready){if(!launched&&near.length){launched=true;stats.requests++;void openRealLeaf()}return}
   for(let i=0;i<3;i++){const p=slots[i];if(i>=limit){clear(i);continue}const n=near.find(a=>a.s===p.site);p.goal=n?1-T.MathUtils.smoothstep(n.d,2.6,5.5):0;if(!p.goal&&!p.w)clear(i)}
   for(const n of near){if(slots.some(k=>k.site===n.s))continue;const i=slots.findIndex((s,j)=>!s.site&&j<limit);if(i>=0)slots[i]={site:n.s,w:0,goal:1-T.MathUtils.smoothstep(n.d,2.6,5.5)}}
  }
  if(!ready||(!check&&slots.every(s=>s.w===s.goal)))return
  if(!meshes)meshes=native!.map((g,i)=>{const m=new T.InstancedMesh(g,nearMat,3);m.name='实叶近景 '+i;m.count=0;m.receiveShadow=true;m.castShadow=false;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.matrixAutoUpdate=false;scene.add(m);return m})
  const n=[0,0],updates=[false,false]
  for(let i=0;i<3;i++){const p=slots[i],s=p.site;if(!s)continue;p.w+=Math.sign(p.goal-p.w)*Math.min(step,Math.abs(p.goal-p.w));if(!p.goal&&p.w<.001){clear(i);dirty=true;continue}
   state.sockets.value[i].set(s.x,s.y,s.z,p.w);const j=n[s.k]++;if(registry[s.k][j]!==s){registry[s.k][j]=s;temp.fromArray(s.v,16*s.index);meshes[s.k].setMatrixAt(j,temp);meshes[s.k].setColorAt(j,color.fromArray(s.t,3*s.index));updates[s.k]=true}}
  let faces=0;meshes.forEach((m,k)=>{m.count=n[k];m.visible=m.count>0;registry[k].length=m.count;faces+=m.count*m.geometry.index!.count/3;if(updates[k]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}})
  state.inUse.value=stats.active=n[0]+n[1];stats.triangles=faces;stats.maximum=Math.max(stats.active,stats.maximum)
 }
}
