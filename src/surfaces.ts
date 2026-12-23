import * as T from 'three'
import {bindPaneOptics,opticBase,optics} from './pane-optics.ts'
import { roomPlateShader,weather } from './outdoor-light.ts'
import { pitchSize,pitchGLSL } from './pitch.ts'
import { fields, yardGrade, southCourt, sideGrade, rearBank, southPassage, southMouth, diningHalls } from './layout.ts'
import type { Block } from './motion.ts'

// The same metre-scale Blender swatches are sampled after mesh batching, so a
// wall keeps its grain across a doorway; maps are linear data, never sRGB.
const neutral = new T.DataTexture(new Uint8Array([128,128,128,255]),1,1)
neutral.needsUpdate=true
export const sward={value:neutral as T.Texture}
export function installSward(t:T.Texture) {
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=8
  t.colorSpace=T.NoColorSpace
  sward.value=t
}
const finishTile:{value:T.Texture}={value:neutral}
export function installFinishTile(texture:T.Texture){
  texture.colorSpace=T.NoColorSpace
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.anisotropy=4
  texture.needsUpdate=true
  finishTile.value=texture
}


// Shared Blender-authored material relief library. One linear-data texture
// serves ten non-sports surface families without extra geometry or draw calls.
const physicalAtlas:{value:T.Texture}={value:neutral}
const physicalReady={value:0}
export function installPhysicalSurfaces(tile:T.Texture){
  tile.colorSpace=T.NoColorSpace
  tile.wrapS=tile.wrapT=T.ClampToEdgeWrapping
  tile.minFilter=T.LinearMipmapLinearFilter
  tile.magFilter=T.LinearFilter
  tile.anisotropy=2
  tile.needsUpdate=true
  physicalAtlas.value=tile
  physicalReady.value=1
}
const physicalShader = `
  uniform sampler2D physicalAtlas;
  uniform float physicalReady;
  vec2 physicalPeriod(float family){
    if(family==0.) return vec2(.46);
    if(family==1.) return vec2(.54);
    if(family==3.) return vec2(.52);
    if(family==5.) return vec2(.57);
    if(family==6.) return vec2(.55);
    if(family==7.) return vec2(.42,1.26);
    if(family==8.) return vec2(1.25,.42);
    if(family==9.) return vec2(.45);
    if(family==10.)return vec2(.58);
    return vec2(.64);
  }
  // Gradients use the continuous coordinates rather than fract(), so a
  // repeating tile seam doesn't select the coarsest mip on a nearby pixel.
  // Fade before a pixel covers more than the 16-texel wrap gutter.
  vec4 physicalSample(vec2 p,vec3 site,float family,float quality,out float weight){
    vec2 uv=p/physicalPeriod(family);
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    float footprint=max(length(dx),length(dy));
    float fade=1.-smoothstep(.045,.11,footprint);
    weight=physicalReady*step(.5,quality)*fade*
      (1.-smoothstep(22.,72.,length(cameraPosition-site)));
    if(weight<.001) return vec4(0.);
    vec2 tile=vec2(mod(family,4.),floor(family/4.));
    vec2 scale=128./vec2(640.,480.);
    vec2 coord=(tile*160.+16.+fract(uv)*128.)/vec2(640.,480.);
    vec4 encoded=textureGrad(physicalAtlas,coord,dx*scale,dy*scale);
    // Height gradients in RG are signed; B is perceptual roughness,
    // A is a small zero-centred albedo variation, not opacity.
    return vec4(encoded.rg-vec2(128./255.),encoded.b,encoded.a-(128./255.));
  }
`

type Strength = { value: number }
const yard = { value: new T.Vector4(southCourt.half, southCourt.front, southCourt.back, southCourt.height) }
const halls = { value: diningHalls.map((h) => new T.Vector4(h.x, h.z, h.w, h.d)) }
const gradeShader = `
  uniform vec4 yard;
  float easedGrade(float t) {
    if (t<0.16) return t*t/0.2688;
    if (t>0.84) return 1.-(1.-t)*(1.-t)/0.2688;
    return (t-.08)/.84;
  }
  float localHeight(vec3 site) {
    float x=abs(site.x);
    float slope=clamp((site.z-${sideGrade.start.toFixed(2)})/(yard.z-${sideGrade.start.toFixed(2)}),0.,1.);
    float bank=site.x<0. ? ${sideGrade.west.toFixed(2)} : ${sideGrade.east.toFixed(2)};
    float edge=clamp((bank-x)/(bank-${sideGrade.inner.toFixed(2)}),0.,1.);
    if(x<=yard.x && site.z<=yard.z) return site.y;
    if(x>=${southPassage.inner.toFixed(2)} && x<=${southPassage.outer.toFixed(2)} && site.z<=${southMouth.toFixed(2)}) return site.y;
    edge=easedGrade(edge);
    if(site.x < -${sideGrade.inner.toFixed(2)} && site.z>${rearBank.start.toFixed(2)})
      edge=mix(edge,easedGrade(clamp((site.x+${rearBank.outer.toFixed(2)})/${(rearBank.outer-sideGrade.inner).toFixed(2)},0.,1.)),
        easedGrade(clamp((site.z-${rearBank.start.toFixed(2)})/${(rearBank.end-rearBank.start).toFixed(2)},0.,1.)));
    return site.y+easedGrade(slope)*edge*yard.w;
  }
`
const worldPosition = `
  varying vec3 vSite;
  varying vec3 vFace;
`
function project(shader: T.WebGLProgramParametersWithUniforms) {
  shader.vertexShader =
    worldPosition +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
    vSite=(modelMatrix*vec4(position,1.)).xyz;
    vFace=normal;`,
    )
  shader.fragmentShader = worldPosition + shader.fragmentShader
}

// Keep a constant room identity across each pane, independent of its orientation
// and of the subsequent mesh batching. The box UVs still span the full pane.
export function glazing(material: T.MeshStandardMaterial, panes: T.BufferGeometry[], quality: Strength) {
  for (const pane of panes) {
    pane.computeBoundingBox()
    const center = pane.boundingBox!.getCenter(new T.Vector3())
    const size = pane.boundingBox!.getSize(new T.Vector3())
    const seed = Math.abs(Math.sin(center.x * 21.17 + center.y * 93.45 + center.z * 17.3) * 4321) % 1
    const values = new T.BufferAttribute(new Float32Array(pane.getAttribute('position').count * 3), 3)
    for (let i = 0; i < values.count; i++) values.setXYZ(i, Math.max(size.x, size.z), size.y, seed)
    pane.setAttribute('bay', values)
  }
  material.onBeforeCompile = (shader) => {
    project(shader)
    shader.uniforms.detail = quality
    shader.uniforms.roomPlates=weather.rooms; shader.uniforms.roomPlatesReady=weather.ready;shader.uniforms.bayNight=weather.night
    const vary = 'varying vec2 paneUV; varying vec3 room;\n'
    shader.vertexShader =
      vary +
      'attribute vec3 bay;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        paneUV=uv;
        room=bay;`,
      )
    shader.fragmentShader =
      vary +
      roomPlateShader()+'\nuniform float detail,bayNight;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
      vec2 edge=min(paneUV,1.-paneUV)*room.xy;
      float inset=smoothstep(0.,.135,min(edge.x,edge.y));
      float id=room.z;
      vec3 view=normalize(cameraPosition-vSite);
      float facing=max(.12,dot(view,vFace));
      vec2 parallax=vec2(dot(view,vec3(vFace.z,0.,-vFace.x)),view.y)/facing;
      vec2 local=(paneUV-.5)*room.xy;
      float ceiling=clamp((room.y*.5+.35-local.y)/max(.001,-parallax.y),0.,8.);
      float across=local.x-ceiling*parallax.x;
      float shade=.48+.22*id+.18*paneUV.y;
      float fresnel=pow(1.-facing,3.);
      float reflectedSky=smoothstep(.17,.9,paneUV.y+.22*parallax.y);
      // Pane tint, interior and reflected sky are different components. At
      // grazing angles the reflection wins instead of opaque blue plastic.
      vec3 reflected=mix(vec3(.096,.132,.144),vec3(.32,.43,.53),reflectedSky);
      float spill=0.;
      if(detail>.5){
        float tube=1.-smoothstep(.032,.089,abs(fract(across*.48)-.5));
        tube*=1.-smoothstep(.27,.34,abs(fract(ceiling*.415)-.5));
        tube*=1.-smoothstep(4.5,5.5,ceiling);
        float drape=step(.55,id)*(1.-smoothstep(.12,.19,edge.x/room.x));
        float folds=.74+.19*cos((local.x-parallax.x*.09)*30.);
        float blind=step(id,.25)*smoothstep(.46+id,.48+id,paneUV.y);
        float fabric=mix(folds,.72+.14*sin(103.*local.y),blind);
        float cover=max(drape,blind);
        shade=mix(shade+.25*(1.-smoothstep(3.2,5.,ceiling)),fabric,cover);
        spill=tube*(1.-cover);
        diffuseColor.rgb+=vec3(.09,.084,.066)*cover*fabric;
      }
      if(detail>.5 && inset>.01 && facing>.13){
        float which=step(.5,id);
        vec3 inside=furnishedBay(vec2(local.x,local.y+room.y*.5),vec3(-parallax.x,-parallax.y,1.),which,bayNight,vec3(.09,.105,.116));
        diffuseColor.rgb=mix(diffuseColor.rgb,inside,.36*inset*(1.-fresnel));
        totalEmissiveRadiance+=inside*(.04+.29*bayNight)*inset;
      }
      float activeRoom=mix(.025,.68+id*.77,smoothstep(.26,.29,id));
      if(room.y>2.5) activeRoom=1.;
      totalEmissiveRadiance*=activeRoom*vec3(1.,.76+.23*id,.52+.4*id)*
        (shade+spill*3.7)*(.51+.49*inset)*(.45+.55*facing);
      diffuseColor.rgb*=shade*(.5+.5*inset);
      float fallbackPane=1.-opticsAvailable*step(.5,detail)*(1.-smoothstep(19.,41.,distance(cameraPosition,vSite)));
      diffuseColor.rgb=mix(diffuseColor.rgb,reflected,(.12+.36*fresnel)*inset*fallbackPane);
      totalEmissiveRadiance+=reflected*(.035+.12*fresnel)*inset*fallbackPane;
      totalEmissiveRadiance+=vec3(.023,.036,.053)*(.33+paneUV.y)*inset+
        vec3(.17,.165,.15)*spill*activeRoom;
      roughnessFactor=.12+.1*id;
      metalnessFactor=(.19+.1*id)*fallbackPane;paneCoverage=inset;`,
      )
  }
  bindPaneOptics(material,quality,'room')
}

// Intersect the viewing ray with a virtual room behind each set of four panes.
// No additional rooms, lights or draw calls are needed for the distant buildings.
export function classrooms(material: T.MeshStandardMaterial, glow: Strength, quality: Strength, west=false) {
  material.onBeforeCompile = (shader) => {
    project(shader)
    shader.uniforms.aggregate = { value: (aggregate ??= aggregateMap()) }
    shader.uniforms.finishTile = finishTile
    shader.uniforms.physicalAtlas = physicalAtlas
    shader.uniforms.physicalReady = physicalReady
    shader.uniforms.windowGlow = glow
    shader.uniforms.roomPlates=weather.rooms;shader.uniforms.roomPlatesReady=weather.ready
    shader.uniforms.westBay = { value: west ? 1 : 0 }
    shader.uniforms.yard = yard
    shader.uniforms.detail = quality
    shader.fragmentShader =
      `
    ${roomPlateShader()}
    ${gradeShader}
    ${renderCoat}
    ${physicalShader}
    uniform float windowGlow,detail,westBay;
    float randomBay(vec2 key) {
      vec3 q=fract(key.xyx*vec3(.137,.259,.197));
      q+=dot(q,q.zxy+21.1);
      return fract((q.x+q.z)*q.y);
    }
    float edgeBand(float d,float w,float aa){return 1.-smoothstep(w-aa,w+aa,abs(d));}
    ` +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
      vec2 pane=fract(vMapUv);
      vec2 pixel=max(fwidth(vMapUv),vec2(.0004));
      vec3 tangentX=vec3(vFace.z,0.,-vFace.x);
      // A continuous room ID on each face, including at oblique angles.
      vec2 seed=floor(vMapUv)+floor(dot(vFace,vSite)+.25)*vec2(17.,-3.);
      float room=randomBay(seed);
      float lit=smoothstep(.43,.5,room)*windowGlow;
      vec3 viewRay=vSite-cameraPosition;
      float distanceToEye=length(viewRay);
      vec3 ray=vec3(dot(viewRay,tangentX),viewRay.y,-dot(viewRay,vFace))/distanceToEye;
      float edge=min(pane.x,1.-pane.x);
      float ao=smoothstep(.085,.21,edge)*smoothstep(.015,.2,pane.y);
      diffuseColor.rgb*=mix(.68,1.,ao)*(.96+.07*room)*mix(.64,1.,smoothstep(.5,2.65,localHeight(vSite)));
      vec2 uv=vec2(pane.x,1.-pane.y)*512.;
      // West wings have a narrower three-light opening with a lower head.
      vec4 bay=mix(vec4(202.,197.,144.,142.),vec4(153.,224.,118.,159.),westBay);
      float inFrame=edgeBand(uv.x-256.,bay.x,pixel.x*256.)*edgeBand(uv.y-bay.y,bay.z,pixel.y*256.);
      vec4 coat=sandFinish(vec2(dot(tangentX,vSite),vSite.y),detail);
      vec2 facadeMetres=vec2(dot(tangentX,vSite),vSite.y);
      float surfaceHeight=detail>.5 ? texture2D(finishTile,facadeMetres*vec2(.65,1.18)).r-.5 : 0.;
      float masonry=(1.-inFrame)*(1.-abs(vFace.y));
      float drip=smoothstep(.66,.81,pane.y)*(1.-smoothstep(.81,.95,pane.y));
      // Narrow streaks start at actual sill ends; they decay down the
      // render, not through the window opening or under every roof.
      float sillCorner=bay.x/512.;
      float lowerSill=1.-(bay.y+bay.z)/512.;
      float below=lowerSill-pane.y;
      float offset=abs(abs(pane.x-.5)-sillCorner);
      float stain=(1.-smoothstep(.004,.027+pixel.x,offset))*smoothstep(.00,.018,below)
        *(1.-smoothstep(.06,.23,below))*(.50+.45*randomBay(seed+19.));
      diffuseColor.rgb*=1.+masonry*(coat.z-.065*drip*ao-.17*stain);
      // Teaching wings have shallow scored render courses; residence bays have
      // a darker weathered sill. Leave the glass and window frames untouched.
      float row=fract(vMapUv.y);
      float courseWidth=max(.004,fwidth(vMapUv.y));
      float course=(1.-smoothstep(.005,.005+courseWidth,abs(row-.055)))
        *(1.-smoothstep(.032,.10,courseWidth));
      float sill=(1.-smoothstep(.02,.13,abs(row-.18)))*smoothstep(.1,.22,edge);
      diffuseColor.rgb*=1.+masonry*(surfaceHeight*.42-.23*course*(1.-westBay)-.13*sill*westBay);
      float materialWeight;
      vec4 materialMicro=physicalSample(facadeMetres,vSite,10.,detail,materialWeight);
      materialWeight*=masonry;
      diffuseColor.rgb*=1.+materialMicro.w*materialWeight*.95;
      roughnessFactor=mix(roughnessFactor,clamp(.91-.19*coat.w+.10*surfaceHeight,.73,.99),masonry);
      roughnessFactor=mix(roughnessFactor,materialMicro.b,materialWeight*.70);
      vec2 renderRelief=mix(coat.xy,materialMicro.xy,materialWeight*.72);
      normal=normalize(normal+mat3(viewMatrix)*(tangentX*renderRelief.x+vec3(0.,renderRelief.y,0.))*masonry);
      float spacing=mix(98.,97.,westBay);
      float mullion=edgeBand(mod(uv.x-mix(57.,108.5,westBay)+spacing*.5,spacing)-spacing*.5,4.,pixel.x*230.);
      float transom=edgeBand(uv.y-bay.w,4.,pixel.y*230.);
      float glass=inFrame*(1.-max(mullion,transom))*smoothstep(.04,.16,metalnessFactor);
      float closeView=(1.-smoothstep(64.,155.,distanceToEye))*step(.5,detail);
      vec3 lightColor=mix(vec3(1.,.52,.18),vec3(.96,.91,.78),randomBay(seed+7.1)*.74);
      if(inFrame>.002 && abs(vFace.y)<.1) {
        vec2 pos=vec2((pane.x-.5)*4.,pane.y*3.84);
        vec3 origin=vec3(pos,0.);
        vec3 bounds=vec3(ray.x<0.?-2.:2.,ray.y<0.?.06:3.67,4.6+room*2.);
        vec3 t=abs((bounds-origin)/max(abs(ray),vec3(.00001)));
        vec3 hit=origin+min(t.x,min(t.y,t.z))*ray;
        float ceiling=step(3.65,hit.y);
        float depth=clamp(hit.z*.15,0.,1.);
        float facing=pow(max(.0,1.-ray.z),3.);
        float curtain=step(.62,randomBay(seed+3.8))*(1.-smoothstep(.09,.13,edge-.1-room*.11));
        float slat=step(.70,room)*smoothstep(.42,.45,pane.y-.28*randomBay(seed+3.));
        float fold=.76+.21*cos(pos.x*23.);
        float blind=.74+.19*sin(132.*pane.y);
        float shade=mix(.64,1.,ceiling)*(.98-.46*depth);
        // Fluorescent strips, pale ceiling panels and a muted board at the rear.
        float tube=edgeBand(abs(hit.x)-.94,.095,.045)*edgeBand(mod(hit.z,2.)-1.,.64,.055)*ceiling;
        float board=step(t.z,min(t.x,t.y))*step(.98,hit.y)*step(hit.y,2.5)*step(abs(hit.x),1.7);
        shade*=1.-.77*board;
        shade=mix(shade,fold,curtain);
        shade=mix(shade,blind,slat);
        float clearPane=(1.-curtain)*(1.-slat);
        float frameShadow=smoothstep(.09,.2,edge)*smoothstep(.32,.39,pane.y);
        vec3 roomCol=(shade*.59+tube*clearPane*2.7)*lightColor;
        vec3 daytime=mix(vec3(.066,.108,.149),vec3(.21,.30,.36),facing)*shade;
        daytime+=vec3(.136,.144,.146)*(curtain*fold+slat*blind+.73*tube*clearPane);
        if(closeView>.001 && clearPane>.001 && ray.z>.10){
          float set=2.*westBay+step(.5,room);
          vec3 modeled=furnishedBay(pos,ray,set,lit,daytime);
          daytime=mix(daytime,modeled,.83*clearPane*closeView);
          roomCol=mix(roomCol,modeled*(1.16+.18*room)+lightColor*tube*.53,.70*clearPane);
        }
        float haze = smoothstep(-.12,.47,ray.y+.032*ray.x);
        vec3 reflection=mix(vec3(.028,.049,.052),vec3(.225,.32,.405),haze);
        float oldWindow=1.-opticsAvailable*step(.5,detail)*(1.-smoothstep(19.,41.,distance(cameraPosition,vSite)));
        float sheen=(.20+.48*facing)*(1.-.8*windowGlow)*oldWindow;
        daytime=mix(daytime,reflection,sheen);
        diffuseColor.rgb=mix(diffuseColor.rgb,daytime,glass*closeView*.84);
        totalEmissiveRadiance+=reflection*glass*sheen*.42*closeView;
        float cool=1.-.66*windowGlow;
        totalEmissiveRadiance+=glass*lit*mix(vec3(.4,.275,.146),roomCol,closeView)*
          (.45+room*1.25)*(.56+.44*frameShadow)*(1.-.6*facing);
        totalEmissiveRadiance+=glass*vec3(.016,.024,.039)*cool*ceiling*closeView*clearPane;
        paneCoverage=glass;roughnessFactor=mix(roughnessFactor,.078+.1*room,glass*closeView);
      }`,
      )
  }
  bindPaneOptics(material,quality,'room')
}

// Static occlusion from the same ground footprints as movement. A single
// inexpensive, linearly sampled atlas also holds the light pools after dusk.
export function siteLight(blocks: Block[], lamps: number[][], shrubs?:Map<string,number[][]>) {
  const size = 2048,
    scale = size / 640
  const data = new Uint8Array(size * size * 2)
  function stamp(x: number, z: number, w: number, d: number, reach: number, amount: number, channel: number) {
    const cx = (x + 336) * scale - 0.5,
      cz = (z + 320) * scale - 0.5
    const rx = w * scale * 0.5,
      rz = d * scale * 0.5,
      r = reach * scale
    const minX = Math.max(0, Math.floor(cx - rx - r)),
      maxX = Math.min(size - 1, Math.ceil(cx + rx + r))
    const minZ = Math.max(0, Math.floor(cz - rz - r)),
      maxZ = Math.min(size - 1, Math.ceil(cz + rz + r))
    for (let j = minZ; j <= maxZ; j++) {
      const dy = Math.max(0, Math.abs(j - cz) - rz)
      for (let i = minX; i <= maxX; i++) {
        const dx = Math.max(0, Math.abs(i - cx) - rx)
        const falloff = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / r)
        const k = 2 * (j * size + i) + channel
        data[k] = Math.max(data[k], Math.round(amount * falloff * falloff))
      }
    }
  }
  for (const { x, z, w, d, top, bottom } of blocks) {
    const grade = yardGrade(x, z)
    if (bottom > grade + 0.42 || top < grade + 0.13) continue
    const broad = Math.min(w, d) > 2 && top - grade > 3
    stamp(x, z, w, d, broad ? 5.7 : Math.min(2.1, 0.64 + (top - grade) * 0.43), broad ? 132 : 103, 0)
    stamp(x, z, w, d, broad ? 1.35 : 0.55, 170, 0)
  }
  for (const [x, z] of lamps) stamp(x, z, 0.22, 0.22, 5.6, 255, 1)
  // Reuse the contact channel for persistent shade beneath the foliage.
  // Elevated planters have their own soil, which shields the pavement.
  if(shrubs)for(const group of shrubs.values())for(const [x,y,z,w,h,d] of group){
    if(y-h*.32-yardGrade(x,z)>.28)continue
    stamp(x,z,w*.57,d*.57,Math.max(.54,(w+d)*.51),207,0)
  }
  const atlas = new T.DataTexture(data, size, size, T.RGFormat)
  atlas.magFilter = atlas.minFilter = T.LinearFilter
  atlas.needsUpdate = true
  return atlas
}

// Seamless relief for organic and painted finishes. RG encodes height slopes,
// B irregular mineral clusters and A the fine aggregate. Mips filter subpixel grit.
function reliefMap() {
  const n = 256,
    mask = n - 1
  const pixels = new Uint8Array(n * n * 4)
  let seed = 43167
  const heights = Float32Array.from(
    { length: n * n },
    () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  )
  const at = (x: number, y: number) => heights[(x & mask) + n * (y & mask)]
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const k = 4 * (x + n * y)
      const u = at(x + 1, y),
        v = at(x - 1, y),
        a = at(x, y + 1),
        b = at(x, y - 1)
      pixels[k] = 128 + 127 * (v - u)
      pixels[k + 1] = 128 + 127 * (b - a)
      pixels[k + 2] = 255 * (0.48 * at(x, y) + 0.13 * (u + v + a + b))
      pixels[k + 3] = 255 * at(x, y)
    }
  return packedRelief(pixels, n)
}

// Rasterize irregular chips and small voids once. Wrap the height field before
// taking derivatives so that normals match at tile edges, including in the mips.
function aggregateMap() {
  const n = 512
  let seed = 24917
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const index = (x: number, y: number) => (x & (n - 1)) + n * (y & (n - 1))
  const heights = Float32Array.from({length:n*n}, () => .24 + random() * .32)
  const tones = new Float32Array(n*n).fill(.44)
  for (let i = 0; i < 48000; i++) {
    const cx = random()*n, cy = random()*n, pit = random() < .14
    const r = .72 + random() ** 3 * (pit ? 1.1 : 2.95)
    const slant = random() - .5, aspect = 1 + random() * .9
    const height = pit ? -.36 : .12 + .38 * random()
    const tint = pit ? .08 : .24 + .74 * random()
    for (let y = Math.floor(cy-r); y <= cy+r; y++)
      for (let x = Math.floor(cx-r*1.5); x <= cx+r*1.5; x++) {
        const dy = (y-cy)/r, dx = (x-cx)/r+slant*dy
        const k = index(x,y)
        const shape = 1 - dx*dx - aspect*dy*dy + .4*(heights[k]-.5)
        if (shape <= 0) continue
        const weight = Math.min(1,shape*1.7)
        heights[k] += (.38 + height - heights[k]) * weight * .82
        tones[k] += (tint - tones[k]) * weight
      }
  }
  const pixels = new Uint8ClampedArray(n*n*4)
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    const k = index(x,y)
    pixels[4*k] = 128 + 196*(heights[index(x-1,y)] - heights[index(x+1,y)])
    pixels[4*k+1] = 128 + 196*(heights[index(x,y-1)] - heights[index(x,y+1)])
    pixels[4*k+2] = 255*heights[k]
    pixels[4*k+3] = 255*tones[k]
  }
  return packedRelief(new Uint8Array(pixels.buffer), n)
}

function packedRelief(pixels: Uint8Array, n: number) {
  const map = new T.DataTexture(pixels, n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}
let relief: T.DataTexture | undefined
let aggregate: T.DataTexture | undefined

// Use metres instead of facade UVs so sand grain size survives resizing a bay.
const renderCoat = `
  uniform sampler2D aggregate,finishTile;
  vec4 sandFinish(vec2 coord, float quality) {
    if (quality < .5) return vec4(0.);
    vec4 fine = texture2D(aggregate,coord*.86)-.5;
    vec4 coarse = texture2D(aggregate,coord*.237)-.5;
    vec2 slope = fine.rg*.86 + coarse.rg*.32;
    float tone = dot(fine.ba,vec2(.51,.39)) + dot(coarse.ba,vec2(.18,.14));
    return vec4(slope,tone,fine.b);
  }
`

export function stoneFinish(
  material: T.MeshStandardMaterial,
  { atlas, glow, detail }: { atlas: T.Texture; glow: Strength; detail: Strength },
  kind:
    | 'road'
    | 'tile'
    | 'grass'
    | 'stone'
    | 'track'
    | 'pillar'
    | 'roof'
    | 'bark'
    | 'wood'
    | 'metal'
    | 'plaster'
    | 'brick',
  pitch?: (typeof fields)[number],
) {
  const surface = {
    road: 0,
    tile: 1,
    grass: 2,
    stone: 3,
    track: 4,
    pillar: 5,
    roof: 6,
    bark: 7,
    wood: 8,
    metal: 9,
    plaster: 10,
    brick: 11,
  }[kind]
  material.customProgramCacheKey = () => 'site-detail-' + surface
  material.onBeforeCompile = (shader) => {
    project(shader)
    Object.assign(shader.uniforms,optics)
    shader.uniforms.lightField = { value: atlas }
    shader.uniforms.finishTile = finishTile
    shader.uniforms.physicalAtlas = physicalAtlas
    shader.uniforms.physicalReady = physicalReady
    shader.uniforms.lampPower = glow
    if (['road','tile','stone','pillar','plaster','brick'].includes(kind))
      shader.uniforms.aggregate = { value: (aggregate ??= aggregateMap()) }
    shader.uniforms.relief = { value: (relief ??= reliefMap()) }
    shader.uniforms.halls = halls
    shader.uniforms.yard = yard
    shader.uniforms.detail = detail
    if (surface===2||surface===4) shader.uniforms.sward=sward
    if (pitch) {
      shader.uniforms.pitchBounds = { value: new T.Vector4(pitch.x, pitch.z, pitch.w * 0.5, pitch.d * 0.5) }
      shader.uniforms.pitchRect={value:pitchSize(pitch)}
    }
    shader.fragmentShader =
      `
      ${opticBase}
      #define SURFACE ` +
      surface +
      `
      uniform sampler2D lightField,relief;
      ${renderCoat}
    ${physicalShader}
      ${gradeShader}
      uniform vec4 halls[2];
      uniform float detail;
      uniform float lampPower;
      uniform vec4 pitchBounds;
      #if SURFACE == 4
        ${pitchGLSL}
      #elif SURFACE == 2
        uniform sampler2D sward;
      #endif
      float seedValue(vec2 q){
        vec3 v=fract(q.xyx*vec3(.143,.187,.397));
        v+=dot(v,v.zxy+39.31);
        return fract((v.x+v.z)*v.y);
      }
      float field(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(seedValue(i),seedValue(i+vec2(1.,0.)),f.x),mix(seedValue(i+vec2(0.,1.)),seedValue(i+1.),f.x),f.y);
      }
    ` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
      vec2 p=vSite.xz;
      if(abs(vFace.y)<.6) p=vec2(abs(vFace.x)>.6?vSite.z:vSite.x,vSite.y);
      vec2 occ=texture2D(lightField,(vSite.xz+vec2(336.,320.))/640.).rg;
      float grain=field(p*1.49)*.28+field(p*.273)*.42+field(p*.097)*.3;
      float elevation=localHeight(vSite);
      vec2 uvFine=p*.51;
      #if SURFACE == 2 || SURFACE == 4
        uvFine=p*vec2(.32,.18);
      #elif SURFACE == 7 || SURFACE == 8 || SURFACE == 9
        uvFine=p*vec2(1.35,.14);
      #endif
      vec4 grit=vec4(0.);
      float cluster=0.;
      if(detail>.5) grit=texture2D(relief,uvFine)-.5;
      if(detail>1.5) cluster=texture2D(relief,p*.085).b-.5;
      float speckle=grit.a*.9+cluster*.82;
      vec4 coating=vec4(0.);
      float reliefDepth=.115;
      float variation=.91+.17*grain;
      #if SURFACE == 2 || SURFACE == 4
        variation=.63+.69*grain+speckle*.63+.26*cluster;
        reliefDepth=.38;
        #if SURFACE == 4
          // Outer green rubber shares the training area's base paint. Only
          // the oval running lanes and pitch get the turf/track grading.
          vec2 apronLocal=abs(vSite.xz-pitchBounds.xy);
          vec2 apronSize=pitchBounds.zw;
          float apronRadius=length(vec2(apronLocal.x,max(0.,apronLocal.y-apronSize.y+apronSize.x)));
          float grassGrade=1.-smoothstep(apronSize.x-.095,apronSize.x+.095,apronRadius);
          variation=mix(1.,variation,grassGrade);
          reliefDepth*=grassGrade;
          diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.79,.9,.94),vec3(1.15,1.05,.9),grain),grassGrade);
          vec2 pitchP=p-pitchRect.xy;
          float footprint=max(fwidth(pitchP.x),fwidth(pitchP.y));
          float insidePitch=1.-smoothstep(.065,.107+footprint*.45,pitchEdge(pitchP));
          float paint=markings(pitchP,footprint);
          float row=rowDirection(pitchP);
          vec3 cutGrass=texture2D(sward,pitchP*.52).rgb;
          vec3 fineGrass=texture2D(sward,mat2(.87,.5,-.5,.87)*pitchP*.29).rgb;
          float clippings=(cutGrass.r-.5)*1.14+(fineGrass.r-.5)*.78;
          clippings+=.39*speckle+.085*(field(p*vec2(3.,13.))-.5);
          vec3 turf=pitchColor(pitchP,row,paint,grain)*max(.27,.98+clippings);
          diffuseColor.rgb=mix(diffuseColor.rgb,turf,insidePitch);
          variation=mix(variation,1.,insidePitch);
          reliefDepth*=1.-insidePitch;
          coating.xy=(cutGrass.gb+fineGrass.gb-1.)*.68*insidePitch;
        #else
          diffuseColor.rgb*=mix(vec3(.79,.9,.94),vec3(1.15,1.05,.9),grain);
        #endif
      #elif SURFACE == 1 || SURFACE == 0 || SURFACE == 11
        variation=.79+.37*grain+.14*speckle;
        reliefDepth=.10;
        #if SURFACE != 0
          coating=sandFinish(p,detail)*.54;
          variation+=coating.z;
        #endif
        #if SURFACE == 1
          vec2 grid=vec2(p.x+mod(floor(p.y*1.5),2.)*.5,p.y*1.5);
          float slab=seedValue(floor(grid))-.5;
          variation+=.16*slab+.04*field(p*3.5);
          diffuseColor.rgb*=vec3(1.+slab*.05,1.,1.-slab*.105);
          // The actual atlas has matched grout colour, height and roughness.
          // A duplicate procedural seam would moire against its mip levels.
        #elif SURFACE == 0
          // Dark binder with mineral flecks and broader patches of worn tar.
          vec4 chips=vec4(0.), stones=vec4(0.);
          if(detail>.5) {
            chips=texture2D(aggregate,p*.48)-.5;
            stones=texture2D(aggregate,p*.164)-.5;
          }
          coating.xy=chips.rg*.69+stones.rg*.31;
          coating.w=chips.b*.8+stones.b*.4;
          float tar=smoothstep(.48,.86,grain+.16*field(p*3.7));
          variation=.92+.23*grain-.11*tar+.07*speckle;
          variation+=dot(chips.ba,vec2(.33,.74))+dot(stones.ba,vec2(.13,.27));
          diffuseColor.rgb*=mix(vec3(1.03,1.,.96),vec3(.96,.98,1.02),tar);
          reliefDepth=.07;
        #endif
      #elif SURFACE == 3 || SURFACE == 5
        float layer=field(p*vec2(.5,4.)+grain*2.);
        variation=.78+.23*grain+.17*layer+.09*speckle;
        variation-=.12*field(p*vec2(6.,.22))*smoothstep(.75,.98,layer);
        variation*=mix(.58,1.,smoothstep(-.04,.66+grain*.31,elevation));
        #if SURFACE == 3
          float vein=abs(fract(layer*.8+grain*1.2)-.5);
          variation-=.115*(1.-smoothstep(.003,.029,vein));
        #endif
      #elif SURFACE == 6
        variation=.91+.17*grain+.08*field(p*vec2(4.,.1))+.09*speckle;
        reliefDepth=.045;
      #elif SURFACE == 7
        // Axial fissures, sampled in world metres; lack of UV seams matters on
        // the oblique branch sections just as much as on the main bole.
        variation=.44+.59*grain+.63*field(p*vec2(31.,2.4)+grain*4.);
        float fissure=detail>.5?texture2D(finishTile,p*vec2(1.42,.46)).b-.5:0.;
        variation+=fissure*.61;
        diffuseColor.rgb*=mix(vec3(.90,.86,.80),vec3(1.06,1.05,1.01),clamp(.5+fissure*1.8,0.,1.));
        reliefDepth=.32;
      #elif SURFACE == 8
        float ring=p.x*52.+field(p*vec2(2.,.95))*3.+grain*6.;
        float fibre=sin(ring)*.075+sin(ring*2.07)*.044;
        variation=.71+.44*grain+.26*grit.b+fibre*(1.-smoothstep(.02,.065,fwidth(p.x)));
        diffuseColor.rgb*=vec3(1.04,.97,.89);
      #elif SURFACE == 9
        reliefDepth=.048;
        variation=.83+.29*grain+.16*grit.b;
        if(diffuseColor.r>diffuseColor.b*1.18) {
          float patina=smoothstep(.54,.89,grain+.20*cluster);
          diffuseColor.rgb=mix(diffuseColor.rgb*1.45,vec3(.076,.112,.097),patina);
        }
      #elif SURFACE == 10
        variation=.86+.28*grain;
      #endif
      #if SURFACE == 3 || SURFACE == 5 || SURFACE == 10
        coating=sandFinish(p,detail);
        #if SURFACE == 3
          coating*=.52;
        #endif
        float streaks=field(p*vec2(10.,.38)+grain);
        float splash=1.-smoothstep(.04,.48+.29*streaks,elevation);
        variation*=1.+coating.z-.075*(streaks-.45)-.14*splash;
        diffuseColor.rgb*=mix(vec3(1.),vec3(.95,.92,.88),splash);
      #endif
      #if SURFACE == 3 || SURFACE == 5 || SURFACE == 10 || SURFACE == 11
        if(detail>.5){
          vec2 fac=vec2(p.x,p.y);
          vec3 sampleCoat=texture2D(finishTile,fac*vec2(.72,1.14)).rgb-.5;
          #if SURFACE == 3
            variation+=.35*sampleCoat.g;
            coating.w+=.26*sampleCoat.g;
          #elif SURFACE == 11
            variation+=.27*sampleCoat.g+.18*sampleCoat.r;
          #else
            variation+=.41*sampleCoat.r;
            coating.w+=.19*sampleCoat.r;
          #endif
        }
      #endif
      #if SURFACE == 2
        // Mown swaths stay on the ground as the true blades recede. Keep them
        // broad, slightly irregular, and in the same palette as living leaves.
        float swath=sin(p.x*1.43+p.y*.44+grain*.85);
        float sunPatch=smoothstep(.25,.76,field(p*.23+vec2(29.7,11.3))*.66+grain*.34);
        vec3 meadow=texture2D(sward,p*.36).rgb;
        variation*=1.+(meadow.r-.5)*.87;
        coating.xy=(meadow.gb-.5)*.76;
        variation*=(.90+.13*sunPatch)*(.98+.042*swath);
        diffuseColor.rgb*=mix(vec3(.82,.95,.96),vec3(1.08,1.00,.84),sunPatch);
        diffuseColor.rgb*=mix(vec3(.86,.96,.98),vec3(1.07,1.,.91),grain);
      #endif
      #if SURFACE != 2 && SURFACE != 4
        float materialWeight;
        vec4 materialMicro=physicalSample(p,vSite,float(SURFACE),detail,materialWeight);
        variation*=1.+materialMicro.w*materialWeight*1.2;
      #endif
      diffuseColor.rgb*=variation;
      #if SURFACE == 4
        // The pairs of high masts face the two ends of each pitch.
        vec2 local=abs(vSite.xz-pitchBounds.xy);
        vec2 size=pitchBounds.zw;
        vec2 beam=(local-size*vec2(.65,.46))/(size*vec2(.78,.52));
        float radial=length(vec2(local.x,max(0.,local.y-size.y+size.x)));
        float fieldLight=1.-smoothstep(size.x*.83,size.x+2.,radial);
        totalEmissiveRadiance+=lampPower*diffuseColor.rgb*vec3(.86,.94,1.)*fieldLight*(.09+.75*exp(-dot(beam,beam)));
      #endif
      #if SURFACE == 1 || SURFACE == 8 || SURFACE == 10 || SURFACE == 9 || SURFACE == 5
        // Approximate diffuse bounce below the pendant rows, in both dining halls.
        vec4 hallBounds=vSite.z<0.?halls[0]:halls[1];
        vec2 hallPos=vSite.xz-hallBounds.xy;
        if(all(lessThan(abs(hallPos),hallBounds.zw*.5)) && elevation<7.25) {
          float pitch=(hallBounds.z-12.)/8.;
          float dx=mod(hallPos.x+hallBounds.z*.5-4.5+pitch*.5,pitch)-pitch*.5;
          float dz=abs(hallPos.y)-.155*hallBounds.w;
          dz=min(abs(dz),abs(dz-.175*hallBounds.w));
          float pool=exp(-.21*dx*dx-.15*dz*dz);
          float bounce=.102+.38*pool;
          if(elevation<1.4) bounce*=mix(.46,1.,smoothstep(.0,.78,elevation));
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.88,.72)*bounce*(1.-.43*occ.r);
        }
      #endif
      float nearGround=1.-smoothstep(.035,1.12,elevation);
      float contactAccess=1.-occ.r*nearGround*.84;
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.57,.21)*occ.g*lampPower*1.65*
          (1.-smoothstep(.3,3.2,elevation));`,
        )
        .replace('#include <aomap_fragment>',`#include <aomap_fragment>
        // Occlusion belongs to *missing ambient radiance*. Sunlit stone at a
        // wall foot must keep its albedo, and direct lamps must not be dulled.
        reflectedLight.indirectDiffuse*=contactAccess;
        reflectedLight.indirectSpecular*=mix(1.,contactAccess,.27+.62*roughnessFactor);
        #if SURFACE == 1 || SURFACE == 3 || SURFACE == 5 || SURFACE == 8 || SURFACE == 9 || SURFACE == 10
        vec3 wallN=normalize(vFace);float lowerShare=.5*(1.-wallN.y);
        float localWeight=step(.5,detail)*opticsAvailable*(1.-smoothstep(34.,62.,distance(vSite,cameraPosition)))*
           (1.-smoothstep(7.,17.,elevation))*smoothstep(-.22,.45,elevation)*lowerShare;
        if(localWeight>.015){
         vec2 foot=vSite.xz+wallN.xz*(.52+.92*max(.12,elevation));
         vec3 returned=floorRadiance(vec3(foot.x,0.,foot.y));
         if(detail>1.5 && elevation>1.4){
          vec2 other=vSite.xz+wallN.xz*(1.1+min(24.,elevation*2.6));
          returned=mix(returned,floorRadiance(vec3(other.x,0.,other.y)),.38);
         }
         float shelter=1.;
         #ifdef QF_METRIC_SUN
          shelter=mix(.44,1.,campusAccess(vSite+wallN*.62,0.));
         #endif
         vec3 diff=returned-opticalFloorFill*shelter;
         reflectedLight.indirectDiffuse=max(vec3(0.),reflectedLight.indirectDiffuse+
           RECIPROCAL_PI*material.diffuseColor*diff*localWeight*contactAccess);
        }
        #endif`)
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
        #if SURFACE == 0 || SURFACE == 5 || SURFACE == 10
          roughnessFactor=clamp(.89+.16*(grain-.5)-.25*coating.w,.69,.99);
        #else
          roughnessFactor=clamp(roughnessFactor+.32*(grain-.5)+.21*speckle,.13,.99);
        #endif
        #if SURFACE == 4
          roughnessFactor=mix(roughnessFactor,.95,insidePitch);
        #endif
        #if SURFACE != 2 && SURFACE != 4
          // The metal family includes bare metal and painted steel; retain
          // the original substrate's roughness with its new fine texture.
          #if SURFACE == 9
            float targetRoughness=clamp(roughnessFactor+materialMicro.b-.53,.19,.8);
          #else
            float targetRoughness=materialMicro.b;
          #endif
          roughnessFactor=mix(roughnessFactor,targetRoughness,materialWeight*.73);
        #endif`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          grit.rg=grit.rg*reliefDepth+coating.xy;
          #if SURFACE != 2 && SURFACE != 4
            grit.rg=mix(grit.rg,materialMicro.xy,materialWeight*.68);
          #endif
          vec3 slope=abs(vFace.y)>.6?vec3(grit.r,0.,grit.g):
            (abs(vFace.x)>.6?vec3(0.,grit.g,grit.r):vec3(grit.r,grit.g,0.));
          normal=normalize(normal+mat3(viewMatrix)*slope);`,
        )
  }
}
