import type { MeshStandardMaterial } from 'three'

// Shared by the two classmates. Coordinates are from the bind pose so the
// knit follows the skinned mesh instead of sliding as arms and knees bend.
export function uniformFabric(source: MeshStandardMaterial) {
  const fabric = source.clone()
  fabric.name = 'School uniform · matte knit and ribbing'
  fabric.customProgramCacheKey = () => 'qingfu-uniform-knit-v1'
  fabric.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 fabricRest;\nvarying vec3 fabricRestNormal;')
      .replace('#include <begin_vertex>',
        '#include <begin_vertex>\nfabricRest = position;\nfabricRestNormal = normal;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 fabricRest;
        varying vec3 fabricRestNormal;
        float qfWeave(vec2 uv) {
          vec2 threads = uv * vec2(275.0, 230.0);
          vec2 fade = 1.0 - smoothstep(vec2(0.22), vec2(0.71), fwidth(threads));
          vec2 waves = sin(threads * 6.2831853) * fade;
          return (waves.x + waves.y) * 0.28 + waves.x * waves.y * 0.34;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // The shared mesh contains skin and shoes as well as clothing.
        vec3 pigment = diffuseColor.rgb;
        float warmSkin = smoothstep(0.12, 0.29, pigment.r)
          * smoothstep(0.017, 0.059, pigment.g - pigment.b)
          * smoothstep(0.043, 0.16, pigment.r - pigment.g);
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
        float knitHeight = knit * yarn * 0.000075;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float trackFabric = 1.0 - smoothstep(0.83, 0.96, fabricRest.y);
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
