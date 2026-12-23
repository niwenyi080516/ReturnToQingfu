import * as T from 'three'
import frames from '../art/solar-frames.json' with {type:'json'}

// RG = nearest opaque depth (16-bit), B = top canopy depth, A = transmitted
// beam. Do not decode through a colour-managed / premultiplied <img>.
export async function decodeSolarAtlas(bytes:Uint8Array<ArrayBuffer>,w=256,h=1536){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 if(bytes.length<60||v.getUint32(0)!==0x89504e47||v.getUint32(16)!==w||v.getUint32(20)!==h||
 bytes[24]!==8||bytes[25]!==6||v.getUint32(37)!==0x49444154)throw Error('Invalid campus light atlas')
 const count=v.getUint32(33)
 if(count>bytes.length-45)throw Error('Incomplete campus light atlas')
 const stream=new Blob([bytes.subarray(41,41+count)]).stream().pipeThrough(new DecompressionStream('deflate'))
 const rows=new Uint8Array(await new Response(stream).arrayBuffer()),stride=4*w
 if(rows.length!==(stride+1)*h)throw Error('Unexpected light atlas size')
 const out=new Uint8Array(w*h*4)
 for(let y=0;y<h;y++){
  const s=y*(stride+1),t=y*stride
  if(rows[s]!==1)throw Error('Unexpected light atlas encoding')
  out.set(rows.subarray(s+1,s+5),t)
  for(let x=4;x<stride;x++)out[t+x]=out[t+x-4]+rows[s+1+x]
 }
 return out
}
export const sunBasis={metricSolar:{value:0},sunU:{value:new T.Vector3()},sunV:{value:new T.Vector3()},sunS:{value:new T.Vector3()},sunMin:{value:new T.Vector3()},sunSpan:{value:new T.Vector3()}}
export function sunFrame(i:number){
 const f=frames[i]??frames[1]
 sunBasis.sunU.value.fromArray(f.u);sunBasis.sunV.value.fromArray(f.v);sunBasis.sunS.value.fromArray(f.s)
 sunBasis.sunMin.value.fromArray(f.min);sunBasis.sunSpan.value.fromArray(f.span)
}
export async function fetchTransport(){
 let t:T.Texture
 try{
  const {default:url}=await import('../assets/solar-depth.png'),r=await fetch(url)
  if(!r.ok)throw Error('Primary light resource missing')
  const pixels=await decodeSolarAtlas(new Uint8Array(await r.arrayBuffer()))
  t=new T.DataTexture(pixels,256,1536,T.RGBAFormat,T.UnsignedByteType);sunBasis.metricSolar.value=1
 }catch{
  const {default:url}=await import('../assets/sky-transport.png')
  t=await new T.TextureLoader().loadAsync(url);sunBasis.metricSolar.value=0
 }
 t.name='Campus sunlight and sky access';t.flipY=false;t.premultiplyAlpha=false
 t.colorSpace=T.NoColorSpace;t.generateMipmaps=false;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
 return t
}
// Receiver-plane bias in metres. Bilinear interpolation occurs AFTER testing
// each neighbouring depth, never between unrelated trees, walls or sky.
export const sunDepthGLSL=`
 uniform float metricSolar; uniform vec3 sunU,sunV,sunS,sunMin,sunSpan;
 float sunTest(ivec2 ij,vec2 diff,vec2 slope,float t0){
  ivec2 q=clamp(ij,ivec2(0),ivec2(255));q.y+=256*(1+int(transportLook+.1));
  vec4 p=floor(texelFetch(campusTransportAtlas,q,0)*255.+.5);
  float wall=p.r*256.+p.g,t=t0-dot(slope,diff*sunSpan.xy/256.)+.07;
  if(wall>.5 && t<sunMin.z+(wall-1.)*sunSpan.z/65534.)return 0.;
  if(p.b<.5)return 1.;
  float crown=sunMin.z+(p.b-1.)*sunSpan.z/254.;
  return mix(1.,p.a/255.,clamp((crown-t)/max(1.4,sunSpan.z/254.),0.,1.));
 }
 float solarTransmittance(vec3 p,vec3 n){
  if(metricSolar<.5)return mix(.18,1.,campusAccess(p,1.+transportLook));
  vec2 uv=(vec2(dot(p,sunU),dot(p,sunV))-sunMin.xy)/sunSpan.xy;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return 1.;
  float a=dot(n,sunS);
  vec2 slope=clamp(vec2(dot(n,sunU),dot(n,sunV))/((a<0.?-1.:1.)*max(.12,abs(a))),vec2(-5.),vec2(5.));
  float t=dot(p,sunS);vec2 at=uv*256.-.5,f=fract(at);ivec2 ij=ivec2(floor(at));
  #ifndef USE_SHADOWMAP
   ivec2 off=ivec2(floor(f+.5));return sunTest(ij+off,vec2(off)-f,slope,t);
  #else
   return mix(mix(sunTest(ij,-f,slope,t),sunTest(ij+ivec2(1,0),vec2(1,0)-f,slope,t),f.x),
              mix(sunTest(ij+ivec2(0,1),vec2(0,1)-f,slope,t),sunTest(ij+ivec2(1),1.-f,slope,t),f.x),f.y);
  #endif
 }`
