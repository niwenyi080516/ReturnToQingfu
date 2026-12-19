import * as T from 'three'
import { fields } from './layout.ts'
import type { Block } from './motion.ts'

type Strength = { value: number }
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

// Intersect the viewing ray with a virtual room behind each set of four panes.
// No additional rooms, lights or draw calls are needed for the distant buildings.
export function classrooms(material: T.MeshStandardMaterial, glow: Strength, quality: Strength) {
  material.onBeforeCompile = (shader) => {
    project(shader)
    shader.uniforms.windowGlow = glow
    shader.uniforms.detail = quality
    shader.fragmentShader =
      `
    uniform float windowGlow,detail;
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
      diffuseColor.rgb*=mix(.68,1.,ao)*(.96+.07*room)*mix(.64,1.,smoothstep(.5,2.65,vSite.y));
      vec2 uv=vec2(pane.x,1.-pane.y)*512.;
      float inFrame=edgeBand(uv.x-256.,202.,pixel.x*256.)*edgeBand(uv.y-197.,144.,pixel.y*256.);
      float mullion=edgeBand(mod(uv.x-57.+49.,98.)-49.,4.8,pixel.x*230.);
      float transom=edgeBand(uv.y-142.,4.8,pixel.y*230.);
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
        vec3 daytime=mix(vec3(.057,.094,.13),vec3(.24,.33,.37),facing)*shade;
        daytime+=vec3(.065,.069,.064)*(curtain*fold+slat*blind+.36*tube*clearPane);
        diffuseColor.rgb=mix(diffuseColor.rgb,daytime,glass*closeView*.84);
        float cool=1.-.66*windowGlow;
        totalEmissiveRadiance+=glass*lit*mix(vec3(.4,.275,.146),roomCol,closeView)*
          (.45+room*1.25)*(.56+.44*frameShadow)*(1.-.6*facing);
        totalEmissiveRadiance+=glass*vec3(.016,.024,.039)*cool*ceiling*closeView*clearPane;
        roughnessFactor=mix(roughnessFactor,.125+.12*room,glass*closeView);
      }`,
      )
  }
}

// Static occlusion from the same ground footprints as movement. A single
// inexpensive, linearly sampled atlas also holds the light pools after dusk.
export function siteLight(blocks: Block[], lamps: number[][]) {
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
    if (bottom > 0.42 || top < 0.13) continue
    const broad = Math.min(w, d) > 2 && top > 3
    stamp(x, z, w, d, broad ? 5.7 : Math.min(2.1, 0.64 + top * 0.43), broad ? 132 : 103, 0)
    stamp(x, z, w, d, broad ? 1.35 : 0.55, 170, 0)
  }
  for (const [x, z] of lamps) stamp(x, z, 0.22, 0.22, 5.6, 255, 1)
  const atlas = new T.DataTexture(data, size, size, T.RGFormat)
  atlas.magFilter = atlas.minFilter = T.LinearFilter
  atlas.needsUpdate = true
  return atlas
}

export function stoneFinish(
  material: T.MeshStandardMaterial,
  atlas: T.Texture,
  glow: Strength,
  kind: 'road' | 'tile' | 'grass' | 'stone' | 'track' | 'pillar' | 'roof' | 'bark',
  pitch?: (typeof fields)[number],
) {
  const surface = { road: 0, tile: 1, grass: 2, stone: 3, track: 4, pillar: 5, roof: 6, bark: 7 }[kind]
  material.customProgramCacheKey = () => 'site-detail-' + surface
  material.onBeforeCompile = (shader) => {
    project(shader)
    shader.uniforms.lightField = { value: atlas }
    shader.uniforms.lampPower = glow
    if (pitch)
      shader.uniforms.pitchBounds = { value: new T.Vector4(pitch.x, pitch.z, pitch.w * 0.5, pitch.d * 0.5) }
    shader.fragmentShader =
      `
      #define SURFACE ` +
      surface +
      `
      uniform sampler2D lightField;
      uniform float lampPower;
      uniform vec4 pitchBounds;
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
      float fade=1.-smoothstep(.018,.09,length(fwidth(p)));
      float speckle=(seedValue(floor(p*111.))-.5)*fade;
      float variation=.91+.17*grain;
      #if SURFACE == 2 || SURFACE == 4
        variation=.74+.5*grain+speckle*.26;
        diffuseColor.rgb*=mix(vec3(.86,.96,.9),vec3(1.11,1.02,.8),grain);
      #elif SURFACE == 1 || SURFACE == 0
        variation=.77+.36*grain+.17*speckle;
        #if SURFACE == 1
          vec2 tileID=floor(vec2(p.x+mod(floor(p.y*1.5),2.)*.5,p.y*1.5));
          variation+=.12*(seedValue(tileID)-.5);
        #endif
      #elif SURFACE == 3 || SURFACE == 5
        float layer=field(p*vec2(.5,4.)+grain*2.);
        variation=.75+.22*grain+.18*layer+.16*speckle;
        variation*=mix(.58,1.,smoothstep(-.04,.66+grain*.31,vSite.y));
        #if SURFACE == 3
          float vein=abs(fract(layer*.8+grain*1.2)-.5);
          variation-=.115*(1.-smoothstep(.003,.029,vein));
        #endif
      #elif SURFACE == 6
        variation=.64+grain*.61+.14*field(p*vec2(4.,.1));
      #elif SURFACE == 7
        variation=.44+.59*grain+.63*field(p*vec2(31.,2.4)+grain*4.);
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
      float nearGround=1.-smoothstep(.035,.95,vSite.y);
      diffuseColor.rgb*=1.-occ.r*nearGround*.84;
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.57,.21)*occ.g*lampPower*1.65*
          (1.-smoothstep(.3,3.2,vSite.y));`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.26*(grain-.5)+.04*speckle,.13,.99);`,
        )
  }
}
