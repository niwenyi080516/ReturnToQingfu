import * as T from 'three'

// All looks use the same metric projection on sky and receivers. Light and
// shader time are shared, so walking/turning does not move the cloud shadow.
export const weather={map:{value:null as T.Texture|null},rooms:{value:null as T.Texture|null},foliage:{value:null as T.Texture|null},ready:{value:0},
  time:{value:0},sun:{value:new T.Vector3(.57,.54,.62)},amount:{value:.19},night:{value:0},eye:{value:new T.Vector3()}}
export const slabHeight=760,slabPeriod=5400
export const slabGLSL=`
  uniform sampler2D weatherSlab;
  uniform float weatherTime, weatherAmount;
  vec2 cloudUV(vec3 site,vec3 ray) {
    float travel=max(80.,${slabHeight.toFixed(1)}-site.y)/max(.028,ray.y);
    return (site.xz+ray.xz*travel+vec2(weatherTime*1.45,weatherTime*.76))/${slabPeriod.toFixed(1)}+vec2(.413,.571);
  }`
export const slabUniforms={weatherSlab:weather.map,weatherTime:weather.time,weatherAmount:weather.amount}
export async function prepareOutdoorLight(){
  const loader=new T.TextureLoader()
  const load=(a:Promise<{default:string}>)=>a.then(({default:url})=>loader.loadAsync(url))
  const [slab,rooms,foliage]=await Promise.all([load(import('../assets/weather-slab.png')),load(import('../assets/room-plates.png')),load(import('../assets/leaf-spray.png'))])
  slab.name='Cloud optical depth / top height / high ice';slab.flipY=false;slab.colorSpace=T.NoColorSpace
  slab.wrapS=slab.wrapT=T.RepeatWrapping;slab.minFilter=T.LinearMipmapLinearFilter
  rooms.name='Blender room plates / 4 rooms × 2 depth layers';rooms.flipY=false;rooms.colorSpace=T.SRGBColorSpace
  rooms.anisotropy=4
  foliage.name='Blender broadleaf spray';foliage.colorSpace=T.SRGBColorSpace;foliage.anisotropy=4;weather.foliage.value=foliage
  weather.rooms.value=rooms;weather.map.value=slab;weather.ready.value=1
}
export function roomPlateShader(){
  return `uniform sampler2D roomPlates;
  uniform float roomPlatesReady;
  vec4 readRoomPlate(vec2 met, float set,float layer) {
    // Atlas is top-down, as are the baked RGB and alpha rows. Inset by a
    // texel and reject out-of-plate rays; never bleed the next classroom.
    vec2 uv=vec2(met.x/4.5+.5,1.-met.y/3.76);
    vec2 q=clamp(uv,vec2(.008),vec2(.992));
    vec4 plate=texture2D(roomPlates,(q+vec2(set,layer))/vec2(4.,2.));
    vec2 inside=smoothstep(vec2(0.),vec2(.024),min(uv,1.-uv));
    plate.a*=inside.x*inside.y*roomPlatesReady;
    return plate;
  }
  vec3 furnishedBay(vec2 origin,vec3 ray,float set,float night,vec3 interior){
    float depth=max(.12,ray.z);
    // The second layer is only 1.5m behind the glass. Seats translate against
    // the deeper board/walls instead of sliding together as one sticker.
    vec2 back=origin+ray.xy*(4.23/depth)+vec2(0.,.12*4.23-.13);
    vec2 near=origin+ray.xy*(1.5/depth)+vec2(0.,.12*1.5-.13);
    vec4 a=readRoomPlate(back,set,0.);
    vec4 b=readRoomPlate(near,set,1.);
    vec3 lamplight=mix(vec3(.56,.62,.67),vec3(1.25,.98,.69),night);
    vec3 col=mix(interior,a.rgb*lamplight,a.a);
    return mix(col,b.rgb*lamplight*.82,b.a);
  }`
}
