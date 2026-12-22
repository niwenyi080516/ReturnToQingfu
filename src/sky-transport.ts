import * as T from 'three'
import { actorShadowGLSL,sunActors } from './actor-sun.ts'
import { slabGLSL,slabUniforms,weather } from './outdoor-light.ts'
import atlasURL from '../assets/sky-transport.png'

// A single linear-data atlas: hemispherical sky access + 5 directional visibilities,
// RGBA = receiver heights of .38, 3.3, 10.5 and 24 m. Baked in Blender from the
// collision-defined building volumes and porous tree crowns, not camera depth.
let atlas:T.Texture|undefined
let pending:Promise<void>|undefined
export function prepareSkyTransport() {
  return pending??=new T.TextureLoader().loadAsync(atlasURL).then(t=>{
    t.name='Campus daylight transport · metres';t.flipY=false;t.premultiplyAlpha=false
    t.colorSpace=T.NoColorSpace;t.generateMipmaps=false
    t.minFilter=t.magFilter=T.LinearFilter;atlas=t
  })
}
const vert=`
  vec4 transportReceiver=vec4(transformed,1.);
  #ifdef USE_BATCHING
    transportReceiver=batchingMatrix*transportReceiver;
  #endif
  #ifdef USE_INSTANCING
    transportReceiver=instanceMatrix*transportReceiver;
  #endif
  vTransportWorld=(modelMatrix*transportReceiver).xyz;
`
const sample=`
  ${slabGLSL}
  #ifdef ACTOR_RECEIVER
  ${actorShadowGLSL}
  #endif
  uniform vec3 weatherSun;
  uniform sampler2D campusTransportAtlas;
  uniform float transportLook;
  varying vec3 vTransportWorld;
  float transportHeight(vec4 values,float y) {
    float low=mix(values.r,values.g,clamp((y-.38)/2.92,0.,1.));
    low=mix(low,values.b,clamp((y-3.3)/7.2,0.,1.));
    low=mix(low,values.a,clamp((y-10.5)/13.5,0.,1.));
    return mix(low,1.,smoothstep(24.,36.,y));
  }
  float campusAccess(vec3 pos,float band) {
    vec2 uv=clamp((pos.xz+vec2(326.,288.))/576.,vec2(.5/256.),vec2(1.-.5/256.));
    vec4 values=texture2D(campusTransportAtlas,vec2(uv.x,(band+uv.y)/6.));
    return transportHeight(values,pos.y);
  }`
const shade=`
  #include <aomap_fragment>
  // Move the sample just off outward-facing walls to avoid sampling behind
  // the solid envelope; keep floors pinned to their measured elevation.
  vec3 exteriorN=inverseTransformDirection(geometryNormal,viewMatrix);
  vec3 recv=vTransportWorld+vec3(exteriorN.x,.06*exteriorN.y,exteriorN.z)*1.15;
  float access=campusAccess(recv,0.);
  float daylightDiffuse=mix(.44,1.,access); // residual ground/multiple bounce
  reflectedLight.indirectDiffuse*=daylightDiffuse;
  reflectedLight.indirectSpecular*=mix(1.,daylightDiffuse,.38+.62*material.roughness);
  // Inside the live shadow map, let the real animated meshes win. Outside it,
  // blend to the corresponding far solar mask instead of abruptly losing shade.
  // Atmospheric extinction modulates the direct beam, never shadow, diffuse
  // skylight or emission. It uses the same ray/height/direction as the dome.
  float cloudDepth=texture2D(weatherSlab,cloudUV(recv,weatherSun)).r;
  float directThroughCloud=1.-weatherAmount*smoothstep(.13,.85,cloudDepth);
  #ifdef ACTOR_RECEIVER
  directThroughCloud*=actorSunVisibility(vTransportWorld);
  #endif
  reflectedLight.directDiffuse*=directThroughCloud;
  reflectedLight.directSpecular*=directThroughCloud;
  // Outdoor bounced light is cooler beneath cover, warmer close to masonry;
  // the atlas carries actual sky access rather than using a screen vignette.
  reflectedLight.indirectDiffuse*=mix(vec3(.89,.96,1.07),vec3(1.),access);
  float farMix=1.;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    vec3 projectedSun=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
    float border=max(abs(projectedSun.x-.5),abs(projectedSun.y-.5))*2.;
    farMix=projectedSun.z<0.||projectedSun.z>1. ? 1. : smoothstep(.92,1.,border);
  #endif
  if(farMix>.001){
    float sunAccess=campusAccess(recv,1.+transportLook);
    // Porous crowns already transmit light in the bake; residual direct
    // allowance softens coarse horizon silhouettes, not the near-map shadow.
    float farSun=mix(1.,mix(.18,1.,sunAccess),farMix);
    reflectedLight.directDiffuse*=farSun;
    reflectedLight.directSpecular*=farSun;
  }
`
export function sceneTransport(scene:T.Scene){
  const look={value:0},seen=new WeakSet<T.Material>()
  let installed=false
  return (index:number)=>{
    look.value=index
    if(installed || !atlas)return
    let count=0
    const people=sunActors(scene)
    scene.traverse(obj=>{
      if(!(obj instanceof T.Mesh))return
      for(const m of (Array.isArray(obj.material)?obj.material:[obj.material])){
        if(!(m instanceof T.MeshStandardMaterial)||seen.has(m))continue
        seen.add(m)
        // Emissive signage, alpha-blended pools and the sky retain their own shaders.
        if(m.transparent && !m.alphaTest)continue
        const old=m.onBeforeCompile
        const key=m.customProgramCacheKey()
        // Actor skin never self-projects. Receive on solid scene surfaces
        // (including walls and ramps); alpha cards are not useful receivers.
        const receives=m.alphaTest===0 && !(obj instanceof T.SkinnedMesh) && !m.name.match(/^(Wang|Player|Ni)/) && !function(){
          for(let p:T.Object3D|null=obj;p;p=p.parent)if(p instanceof T.Bone || p.name==='WeightedUniformLOD')return true
          return false
        }()
        m.onBeforeCompile=(shader,r)=>{
          old.call(m,shader,r)
          shader.uniforms.campusTransportAtlas={value:atlas};shader.uniforms.transportLook=look
          Object.assign(shader.uniforms,slabUniforms,{weatherSun:weather.sun})
          shader.vertexShader='varying vec3 vTransportWorld;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+vert)
          if(receives){shader.uniforms={...shader.uniforms,...people.uniforms}}
          shader.fragmentShader=(receives?'#define ACTOR_RECEIVER\n':'')+sample+'\n'+shader.fragmentShader.replace('#include <aomap_fragment>',shade)
        }
        m.customProgramCacheKey=()=>key+'-campus-transport-v2-'+Number(receives)
        m.needsUpdate=true
        count++
      }
    })
    scene.userData.daylightTransport={bands:6,levels:4,materials:count}
    installed=true
  }
}

