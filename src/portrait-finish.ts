import type { MeshStandardMaterial } from 'three'

// Filter by pixel footprint before shading. The same field is sampled in
// bind-space on faces, necks and hands, independent of joint rotation.
export const dermis = `
  float qfGrain(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    // Hash the eight corners in two groups of four.
    vec4 cell = dot(mod(i, 251.), vec3(1.,57.,113.)) + vec4(0.,1.,57.,58.);
    vec4 lo = fract((cell+17.)*.1031), hi = fract((cell+130.)*.1031);
    lo *= lo+33.33;
    hi *= hi+33.33;
    vec4 v = mix(fract(lo*(lo+lo)),fract(hi*(hi+hi)),f.z);
    return dot(mix(v.xy,v.zw,f.y),vec2(1.-f.x,f.x))-.5;
  }
  vec2 qfSkin(vec3 p) {
    float footprint=length(fwidth(p));
    float pores = qfGrain(p*1120.)*(1.-smoothstep(.00048,.00165,footprint));
    float variation = qfGrain(p*206.)*(1.-smoothstep(.002,.007,footprint));
    return vec2(pores,variation);
  }`

export function portraitFinish(source: MeshStandardMaterial, role: 'skin' | 'ni' | 'hair' | 'wang') {
  const material = source.clone()
  material.customProgramCacheKey = () => 'qingfu-portrait-120-' + role
  const hair = role === 'hair', wang = role === 'wang'
  const eyes = !hair && !wang
  const iris = eyes ? 'varying float irisMask;' : ''
  const lit = wang
    ? 'outgoingLight=mix(diffuseColor.rgb*vec3(1.02,.96,.90),outgoingLight,.44);'
    : role === 'ni' ? 'outgoingLight=mix(diffuseColor.rgb*.87,outgoingLight,.60);' : ''
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 portraitRest;
        ${iris} ${eyes?'attribute float _iris;':''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        portraitRest = position;
        ${eyes?'irisMask=_iris;':''}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 portraitRest;
        ${iris}
        ${hair?'':dermis}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${hair ? `
        float u=atan(portraitRest.x,portraitRest.z-.008);
        float phase=120.*u + 18.*sin(portraitRest.y*82.+u*2.1);
        float strand=(sin(phase)*.62 + sin(phase*1.76+.65)*.22)
          * (1.-smoothstep(.18,.7,fwidth(phase)*.15915494));
        diffuseColor.rgb *= 1.+.063*strand;
        float relief=strand*.000044;
        float finishRough=.59+.058*strand;` : `
        vec3 p = portraitRest ${wang?'+vec3(0.,1.622,0.)':''};
        float front=smoothstep(.039,.075,${wang?'p.z':'-p.z'});
        vec2 face=vec2(abs(p.x),p.y-1.622);
        vec2 cheek=(face-vec2(.043,-.028))/vec2(.023,.017);
        vec2 lip=vec2(face.x/.025,(face.y+.069)/.007);
        vec2 socket=(face-vec2(.032,.001))/vec2(.020,.010);
        vec2 nose=vec2(face.x/.014,(face.y+.034)/.016);
        float flush=front*exp(-dot(cheek,cheek));
        float mouth=front*exp(-dot(lip,lip));
        float bridge=front*exp(-dot(nose,nose));
        float orbit=front*exp(-dot(socket,socket));
        float eye=${eyes?'irisMask':'orbit'};
        float skin=(1.-eye)*(1.-mouth)*smoothstep(.07,.28,diffuseColor.r);
        vec2 grain=qfSkin(p);
        float relief=skin*(grain.x*.000075+grain.y*.000046);
        diffuseColor.rgb *= 1.+skin*(
          vec3(.039,-.081,-.064)*(flush+.42*bridge)
          - vec3(.088,.147,.135)*orbit
          + vec3(.102,.081,.073)*grain.y + .061*grain.x);
        float finishRough=mix(.535+.11*grain.y+.095*grain.x-.085*bridge,.39,max(eye,mouth));
        ${eyes ? `
        // Draw the limbal ring and dark pupil on the actual eye islands.
        // The original 21-vertex eye loses its iris to vertex interpolation.
        vec2 d=face-vec2(.0315,.00165);
        float radius=length(d);
        float aa=max(.00024,fwidth(radius)*.48);
        float ring=1.-smoothstep(.0060-aa,.0060+aa,radius);
        float pupil=1.-smoothstep(.0031-aa,.0031+aa,radius);
        float band=exp(-pow(abs(radius-.0042)/.0011,2.));
        vec3 brown=mix(vec3(.018,.009,.008)+vec3(.046,.022,.010)*band,vec3(.006,.004,.006),pupil);
        vec3 sclera=vec3(.54,.489,.454)*(1.-.26*smoothstep(.001,.005,d.y));
        vec2 glint=d-vec2(sign(p.x)*.002,.0023);
        vec3 pigment=mix(sclera,brown,ring)+.78*exp(-dot(glint,glint)/.00000047);
        diffuseColor.rgb=mix(diffuseColor.rgb,pigment,eye*(1.-smoothstep(.003,.009,aa)));
        ` : ''}`}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = finishRough;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 dpx=dFdx(-vViewPosition), dpy=dFdy(-vViewPosition);
        vec3 r1=cross(dpy,normal),r2=cross(normal,dpx);
        float det=dot(dpx,r1)*faceDirection;
        vec3 grad=dFdx(relief)*r1+dFdy(relief)*r2;
        if(abs(det)>1e-10) normal=normalize(abs(det)*normal-sign(det)*grad);`)
      .replace('#include <opaque_fragment>', `${lit}
        ${hair?'':'outgoingLight+=diffuseColor.rgb*vec3(.036,.014,.009)*skin;'}
        #include <opaque_fragment>`)
  }
  return material
}
