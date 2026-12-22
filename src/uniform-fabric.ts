import { dermis } from './portrait-finish.ts'
import type { MeshStandardMaterial } from 'three'

// Shared by all three actors. Coordinates are from the bind pose so the
// knit follows the skinned mesh instead of sliding as arms and knees bend.
export function uniformFabric(source: MeshStandardMaterial) {
  const fabric = source.clone()
  fabric.name = 'School uniform · matte knit and ribbing'
  fabric.customProgramCacheKey = () => 'qingfu-uniform-knit-v3'
  fabric.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 fabricRest;\nvarying vec3 fabricRestNormal; varying float armPanel;')
      .replace('#include <begin_vertex>',
        '#include <begin_vertex>\nfabricRest = position;\nfabricRestNormal = normal;\narmPanel = step(2.5,skinIndex.x)*(1.-step(6.5,skinIndex.x));')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 fabricRest;
        varying vec3 fabricRestNormal; varying float armPanel;
        ${dermis}
        float qfWeave(vec2 uv) {
          vec2 threads = uv * vec2(275.0, 230.0);
          vec2 fade = 1.0 - smoothstep(vec2(0.22), vec2(0.71), fwidth(threads));
          vec2 waves = sin(threads * 6.2831853) * fade;
          return (waves.x + waves.y) * 0.28 + waves.x * waves.y * 0.34;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // The shared mesh contains skin and shoes as well as clothing.
        // Continuous pigment stripe in the rest coordinates of the weighted
        // shell. It bends with the sleeve/leg and never detaches or tears.
        float outer = abs(fabricRest.x);
        // Tracksuit joints 3..6 are the two arm / elbow pairs. A spatial
        // mask alone also paints the waist where the cuff meets the hips.
        float sleeveMask = max(smoothstep(.32,.68,armPanel),
          smoothstep(.147,.187,outer)*smoothstep(1.28,1.34,fabricRest.y));
        float cuff = sleeveMask*smoothstep(.811,.82,fabricRest.y)*(1.-smoothstep(.877,.882,fabricRest.y));
        float seam=1.329+.015*smoothstep(.01,.09,abs(fabricRest.z));
        float upper=smoothstep(seam-.0015,seam+.0015,fabricRest.y);
        float redBleed=1.-smoothstep(.09,.53,diffuseColor.g);
        float whiteBleed=smoothstep(.04,.25,diffuseColor.g);
        float sleeveWhite=sleeveMask*smoothstep(.878,.883,fabricRest.y)*(1.-upper);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.325,.011,.040),max(cuff,sleeveMask*upper)*whiteBleed);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.87,.85,.81),sleeveWhite*redBleed);
        float hipBand=(1.-sleeveMask)*smoothstep(.855,.869,fabricRest.y)*(1.-smoothstep(.91,.914,fabricRest.y));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.013,.023,.061),hipBand*whiteBleed);
        float sleeve = sleeveWhite*smoothstep(.205,.231,outer);
        float piping=1.-smoothstep(.0007,.0018+fwidth(fabricRest.y),abs(fabricRest.y-seam));
        diffuseColor.rgb*=1.-.20*piping*sleeveMask;
        float sleeveStripe=0.;
        for(int q=-1;q<=1;q++) {
          float sd=abs(fabricRest.z-float(q)*.021)-.0032;
          sleeveStripe=max(sleeveStripe,1.-smoothstep(-fwidth(sd),fwidth(sd)+.0002,sd));
        }
        float leg = smoothstep(.005,.022,diffuseColor.b-diffuseColor.r)*smoothstep(.132,.147,outer)*smoothstep(.098,.117,fabricRest.y)*(1.-smoothstep(.845,.874,fabricRest.y));
        float legSd=abs(fabricRest.z)-.008;
        float legStripe=leg*(1.-smoothstep(-fwidth(legSd),fwidth(legSd)+.0002,legSd));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.018,.039),sleeve*sleeveStripe*.94);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.74,.78),legStripe*.95);
        vec3 pigment = diffuseColor.rgb;
        float warmSkin = smoothstep(0.12, 0.29, pigment.r)
          * smoothstep(0.017, 0.059, pigment.g - pigment.b)
          * smoothstep(0.043, 0.16, pigment.r - pigment.g);
        float shoe = 1. - smoothstep(.108, .155, fabricRest.y);
        float knit = smoothstep(0.126, 0.16, fabricRest.y) * (1.0 - warmSkin);
        vec3 weights = abs(normalize(fabricRestNormal)) + vec3(0.002);
        weights *= weights;
        weights /= weights.x + weights.y + weights.z;
        float yarn = qfWeave(fabricRest.yz) * weights.x
          + qfWeave(fabricRest.xz) * weights.y
          + qfWeave(fabricRest.xy) * weights.z;
        // Low-frequency fabric tone survives at normal walking distance.
        float dye = 0.5 + 0.5 * sin(fabricRest.y * 51.0 + fabricRest.x * 23.0)
          * sin(fabricRest.z * 39.0 - fabricRest.x * 34.0);
        diffuseColor.rgb *= 1.0 + knit * (0.084 * yarn - 0.044 * dye);
        vec2 skinGrain = qfSkin(fabricRest);
        float skinPore = skinGrain.x;
        float knuckle=warmSkin*exp(-pow(abs(fabricRest.y-.744)/.018,2.));
        diffuseColor.rgb *= 1.+vec3(.056,-.11,-.08)*knuckle+.079*skinGrain.y*warmSkin;
        float leatherGrain = qfWeave(fabricRest.xz*2.5);
        float knitHeight = knit * yarn * 0.000075 + sleeveMask*piping*.00031 + warmSkin*skinPore*.000074 + shoe*leatherGrain*.000065;
        diffuseColor.rgb *= 1.0 + warmSkin*skinPore*.056 + shoe*leatherGrain*.034;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float trackFabric = 1.0 - smoothstep(0.83, 0.96, fabricRest.y);
        roughnessFactor = mix(roughnessFactor, 0.57 + .036*skinPore, warmSkin);
        roughnessFactor = mix(roughnessFactor, 0.62 + .085*leatherGrain, shoe);
        roughnessFactor = mix(roughnessFactor, 0.83 - 0.11 * trackFabric + 0.05 * yarn, knit);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 qfDx = dFdx(-vViewPosition);
        vec3 qfDy = dFdy(-vViewPosition);
        vec3 qfR1 = cross(qfDy, normal);
        vec3 qfR2 = cross(normal, qfDx);
        float qfDet = dot(qfDx, qfR1) * faceDirection;
        vec3 qfGrad = dFdx(knitHeight) * qfR1 + dFdy(knitHeight) * qfR2;
        if (abs(qfDet) > 1e-10) {
          normal = normalize(abs(qfDet) * normal - sign(qfDet) * qfGrad);
        }`)
  }
  return fabric
}
