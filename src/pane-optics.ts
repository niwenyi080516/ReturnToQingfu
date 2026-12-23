import * as T from 'three'
import {decodeSolarAtlas} from './solar-depth.ts'
const site={value:null as T.Texture|null}
export const optics={siteOptics:site,opticsAvailable:{value:0},opticalSun:{value:new T.Vector3()},opticalBeam:{value:new T.Color()},opticalHaze:{value:new T.Color()},opticalZenith:{value:new T.Color()},opticalSkyFill:{value:new T.Color()},opticalFloorFill:{value:new T.Color()}}
export async function preparePaneOptics(){
 const {default:url}=await import('../assets/campus-optics.png'),r=await fetch(url)
 if(!r.ok)throw Error('Local window reflection map missing')
 const bytes=await decodeSolarAtlas(new Uint8Array(await r.arrayBuffer()),256,576)
 const t=new T.DataTexture(bytes,256,576,T.RGBAFormat,T.UnsignedByteType)
 t.name='Existing campus optical site / envelope and ground reflectance';t.flipY=false;t.colorSpace=T.NoColorSpace;t.generateMipmaps=false
 t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;site.value=t;optics.opticsAvailable.value=1
}
export function opticalDay(dir:T.Vector3,sun:T.Color,power:number,haze:T.Color,zen:T.Color,sky:T.Color,lower:T.Color,ambient:number){
 optics.opticalSun.value.copy(dir);optics.opticalBeam.value.copy(sun).multiplyScalar(power)
 optics.opticalHaze.value.copy(haze);optics.opticalZenith.value.copy(zen)
 optics.opticalSkyFill.value.copy(sky).multiplyScalar(ambient);optics.opticalFloorFill.value.copy(lower).multiplyScalar(ambient)
}
export const opticBase=`
#ifndef QF_SITE_OPTICS
#define QF_SITE_OPTICS
uniform sampler2D siteOptics;
uniform float opticsAvailable;
uniform vec3 opticalSun,opticalBeam,opticalHaze,opticalZenith,opticalSkyFill,opticalFloorFill;
vec4 siteGround(vec2 xz){
 vec2 uv=clamp((xz+vec2(326.,288.))/576.,.5/256.,1.-.5/256.);
 vec4 g=textureLod(siteOptics,vec2(uv.x,(320.+uv.y*256.)/576.),0.);
 return vec4(g.rgb*g.rgb,g.a*24.-6.);
}
vec3 floorRadiance(vec3 p){
 vec4 sampleFloor=siteGround(p.xz);vec3 foot=vec3(p.x,sampleFloor.a+.14,p.z);
 #ifdef QF_METRIC_SUN
  float sky=campusAccess(foot,0.),sun=solarTransmittance(foot,vec3(0.,1.,0.));
  float cloud=1.-weatherAmount*smoothstep(.13,.85,texture2D(weatherSlab,cloudUV(foot,opticalSun)).r);
 #else
  float sky=.85,sun=.8,cloud=1.;
 #endif
 return sampleFloor.rgb*(sky*opticalSkyFill+opticalBeam*max(0.,opticalSun.y)*sun*cloud);
}
#endif`
const reflectedSite=`
${opticBase}
float paneCoverage=0.;
vec3 unpackSite(int code,int k){
 vec3 hi=floor(texelFetch(siteOptics,ivec2(code-1,256+2*k),0).rgb*255.+.5);
 vec3 lo=floor(texelFetch(siteOptics,ivec2(code-1,257+2*k),0).rgb*255.+.5);
 return vec3(-326.,-8.,-288.)+(hi*256.+lo)*(vec3(576.,48.,576.)/65535.);
}
void opticalBox(int code,vec3 s,vec3 d,vec3 inv,float startT,inout float closest,inout vec3 hitN,inout float occupied){
 vec3 a=unpackSite(code,0),b=unpackSite(code,1);
 vec3 dtA=(a-s)*inv,dtB=(b-s)*inv,nearV=min(dtA,dtB),farV=max(dtA,dtB);
 float en=max(nearV.x,max(nearV.y,nearV.z)),ex=min(farV.x,min(farV.y,farV.z));
 if(en<max(startT-.025,.04)||ex<en||en>=closest)return;
 closest=en;hitN=vec3(0.);
 if(nearV.x>=nearV.y && nearV.x>=nearV.z)hitN.x=-sign(d.x);
 else if(nearV.z>=nearV.y)hitN.z=-sign(d.z);else hitN.y=-sign(d.y);
 occupied=smoothstep(3.,8.,b.y-a.y)*smoothstep(3.,6.,min(b.x-a.x,b.z-a.z));
}
vec3 paneSky(vec3 d){
 float h=max(d.y,0.),a=max(dot(d,opticalSun),0.);
 return mix(opticalHaze,opticalZenith,1.-exp(-h*3.7))+opticalBeam*(.009/(distance(d,opticalSun)+.068)+.008*a*a);
}
vec3 reflectedField(vec3 origin,vec3 n,vec3 incidence){
 vec3 d=normalize(reflect(incidence,n)),s=origin+n*1.05;
 float reach=96.,groundT=1e4;
 if(d.y<-.018){
  float t=(siteGround(s.xz).a-s.y)/d.y;
  for(int k=0;k<2;k++)t=(siteGround(s.xz+d.xz*clamp(t,0.,reach)).a-s.y)/d.y;
  if(t>.025){groundT=t;reach=min(reach,t);}
 }
 vec3 colour=vec3(0.);float trans=1.;
 vec3 safe=mix(vec3(1.),sign(d),greaterThan(abs(d),vec3(.00001)))*max(abs(d),vec3(.00001)),inv=1./safe;
 vec2 grid=(s.xz+vec2(326.,288.))/16.;ivec2 cell=ivec2(floor(grid)),stepC=ivec2(sign(d.xz));
 vec2 next=(vec2(cell)+step(vec2(0.),d.xz)-grid)*16.*inv.xz,delta=abs(16.*inv.xz);
 float t0=0.;
 for(int j=0;j<11;j++){
  if(any(lessThan(cell,ivec2(0)))||any(greaterThanEqual(cell,ivec2(36))))break;
  float last=min(reach,min(next.x,next.y)),nearT=last+.016,building=0.;vec3 hitN=vec3(0.);
  for(int block=0;block<3;block++){
   ivec3 ids=ivec3(floor(texelFetch(siteOptics,ivec2(36*block,264)+cell,0).rgb*255.+.5));if(ids.x==0)break;
   for(int k=0;k<3;k++){if(ids[k]==0)break;opticalBox(ids[k],s,d,inv,t0,nearT,hitN,building);}
   if(ids.z==0)break;
  }
  float stop=min(last,nearT),len=max(0.,stop-t0);
  if(len>.08 && min(s.y+d.y*t0,s.y+d.y*stop)<18.&&max(s.y+d.y*t0,s.y+d.y*stop)>-.1){
   // Only nearby trees represent several metres per landscape pixel. Integrate
   // a small finite segment; don't turn the first touched leaf into a wall.
   int count=int(clamp(ceil(len/4.5),1.,4.));float stride=len/float(count);
   for(int k=0;k<4;k++){if(k>=count)break;
    vec3 q=s+d*(t0+(float(k)+.5)*stride);vec2 uv=clamp((q.xz+vec2(326.,288.))/576.,vec2(.5/256.),vec2(1.-.5/256.));
    vec3 c=textureLod(siteOptics,vec2(uv.x,uv.y*256./576.),0.).rgb;
    float cov=c.b*smoothstep(48.*c.g-8.6,48.*c.g-7.5,q.y)*(1.-smoothstep(48.*c.r-8.5,48.*c.r-7.4,q.y));
    float a=1.-exp(-.29*cov*stride);
    colour+=trans*a*vec3(.103,.182,.074)*(opticalSkyFill*.68+opticalBeam*(.07+.23*max(0.,dot(-d,opticalSun))));
    trans*=1.-a;
   }
  }
  if(dot(hitN,hitN)>.5){
   vec3 q=s+d*nearT;float roof=max(hitN.y,0.);vec2 bay=abs(fract(vec2(dot(q.xz,vec2(hitN.z,-hitN.x))*.25,(q.y+.32)/3.84))-.5);
   float windowed=(1.-smoothstep(.27,.33,bay.x))*(1.-smoothstep(.20,.27,bay.y))*building*(1.-roof);
   vec3 wall=mix(mix(vec3(.35,.33,.30),vec3(.51,.36,.24),building),vec3(.086,.141,.18),windowed);wall=mix(wall,vec3(.083,.18,.26),roof*building);
   float visibility=1.;
   #ifdef QF_METRIC_SUN
   if(dot(hitN,opticalSun)>.003)visibility=solarTransmittance(q+hitN*.15,hitN);
   #endif
   colour+=trans*wall*(opticalSkyFill*.65+opticalBeam*max(0.,dot(hitN,opticalSun))*.31*visibility);
   trans=0.;break;
  }
  if(last>=reach||trans<.04)break;t0=last;
  if(next.x<next.y){cell.x+=stepC.x;next.x+=delta.x;}else{cell.y+=stepC.y;next.y+=delta.y;}
 }
 vec3 tail=groundT<=96.?floorRadiance(s+d*groundT)*.31831:paneSky(d);
 return colour+trans*tail;
}`
type Scalar={value:number}
export function bindPaneOptics(m:T.MeshStandardMaterial,quality:Scalar,mode:'room'|'gym'){
 const orig=m.onBeforeCompile,key=m.customProgramCacheKey()
 m.onBeforeCompile=(s,r)=>{
  orig.call(m,s,r);Object.assign(s.uniforms,optics,{opticDetail:quality})
  if(mode==='gym'){
   s.vertexShader='varying vec3 vSite,vFace;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     vSite=(modelMatrix*vec4(position,1.)).xyz;vFace=normalize(mat3(modelMatrix)*normal);`)
   s.fragmentShader='varying vec3 vSite,vFace;\n'+s.fragmentShader
  }
  s.fragmentShader=reflectedSite+'\nuniform float opticDetail;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   float opticalDistance=distance(cameraPosition,vSite);
   float applyField=${mode==='gym'?'1.':'paneCoverage'}*opticsAvailable*step(.5,opticDetail)*(1.-smoothstep(19.,41.,opticalDistance));
   if(applyField>.01 && abs(vFace.y)<.25){
    vec3 n=normalize(vFace),ray=normalize(vSite-cameraPosition);float facing=clamp(-dot(n,ray),0.,1.);
    if(facing>.015){vec3 response=reflectedField(vSite,n,ray);
     // Two dielectric air/glass interfaces including internal returns. Only
     // redistribute the existing exiting radiance, not mirror + diffuse sum.
     float f=.041+.959*pow(1.-facing,5.);float pair=2.*f/(1.+f);
     // Native dielectric PMREM is already an interface reflection.
     // Remove its local contribution before replacing it with this ray.
     vec3 transmission=max(vec3(0.),outgoingLight-applyField*reflectedLight.indirectSpecular);
     outgoingLight=mix(transmission,response,applyField*pair);
    }
   }
   #include <opaque_fragment>`)
 }
 m.customProgramCacheKey=()=>key+'-registered-pane-'+mode
}
export function reflectiveGlazing(material:T.MeshStandardMaterial,quality:Scalar){bindPaneOptics(material,quality,'gym')}
