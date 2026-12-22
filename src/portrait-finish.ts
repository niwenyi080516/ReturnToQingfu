import type { MeshStandardMaterial } from 'three'

// Submillimetre pores and hair striation on the Blender surface, filtered by
// screen footprint. Use the bind/local position: the finish does not slide
// when a character turns their head. No extra draws or downloaded textures.
export function portraitFinish(source: MeshStandardMaterial, role: 'skin' | 'mixed' | 'hair' | 'wang') {
  const material = source.clone()
  material.customProgramCacheKey = () => 'qingfu-portrait-pbr-117-' + role
  const wang = role === 'wang'
  const hair = role === 'hair'
  const mixed = role === 'mixed'
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 portraitRest;\nvarying vec3 portraitNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nportraitRest = position;\nportraitNormal = normal;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 portraitRest;
        varying vec3 portraitNormal;
        float skinField(vec3 p) {
          vec3 q=p*vec3(1180.,1370.,1230.);
          vec3 aa=1.-smoothstep(vec3(.18),vec3(.65),fwidth(q)*.15915494);
          return sin(q.x+sin(q.z*1.21)*1.8)*cos(q.y+sin(q.x*.91))*sin(q.z+cos(q.y*.84))*aa.x*aa.y*aa.z;
        }
        float fibreField(vec3 p) {
          float u=atan(p.x, p.z + ${wang ? '.008' : '-.008'});
          float phase=120.*u + 18.*sin(p.y*82.+u*2.1);
          return (sin(phase)*.62 + sin(phase*1.76+.65)*.22)
            * (1.-smoothstep(.18,.7,fwidth(phase)*.15915494));
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 basePigment = diffuseColor.rgb;
        float hairMask = ${hair ? '1.' : mixed ? '(1.-smoothstep(.045,.10,basePigment.r))*smoothstep(1.63,1.655,portraitRest.y)' : '0.'};
        float localY=portraitRest.y${wang ? '+1.622' : ''};
        float frontness=smoothstep(.047,.085,${wang ? 'portraitRest.z' : '-portraitRest.z'});
        float eyeArea=frontness*exp(-pow(abs((abs(portraitRest.x)-.032)/.017),4.)-pow(abs((localY-1.624)/.007),4.));
        float mouthArea=frontness*exp(-pow(abs(portraitRest.x/.025),4.)-pow(abs((localY-1.553)/.006),4.));
        float skinMask=(1.-hairMask)*(1.-eyeArea)*(1.-.82*mouthArea);
        float pores=skinField(portraitRest);
        float fibre=fibreField(portraitRest);
        float naturalTone=sin(portraitRest.x*259.+portraitRest.y*121.)*sin(portraitRest.y*193.-portraitRest.z*107.);
        float toneWeight=skinMask*.022;
        diffuseColor.rgb *= (1.+toneWeight*naturalTone + skinMask*.017*pores + hairMask*.040*fibre);
        float relief=skinMask*pores*.000028+hairMask*fibre*.000044;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(.54 + .09*naturalTone + .04*pores, .62 + .049*fibre, hairMask);
        roughnessFactor = mix(roughnessFactor,.39,eyeArea*(1.-hairMask));
        roughnessFactor = mix(roughnessFactor,.40,mouthArea*(1.-hairMask));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 dpx=dFdx(-vViewPosition), dpy=dFdy(-vViewPosition);
        vec3 r1=cross(dpy,normal),r2=cross(normal,dpx);
        float det=dot(dpx,r1)*faceDirection;
        vec3 grad=dFdx(relief)*r1+dFdy(relief)*r2;
        if(abs(det)>1e-10) normal=normalize(abs(det)*normal-sign(det)*grad);`)
      // A small warm bounce approximates superficial scattering in shadow.
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * vec3(.029,.017,.012) * skinMask;\n#include <opaque_fragment>`)
  }
  return material
}
