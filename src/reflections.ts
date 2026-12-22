import * as T from 'three'
import { yardGrade } from './layout.ts'

// A shallow puddle plane is shared by the plazas and roads. Its reflected
// camera uses the original frustum with an oblique near plane at ground level.
export function reflectionView(source: T.PerspectiveCamera, mirror: T.PerspectiveCamera, height = 0) {
  source.updateMatrixWorld()
  mirror.matrixAutoUpdate = false
  mirror.matrix
    .makeTranslation(0, 2 * height, 0)
    .scale(new T.Vector3(1, -1, 1))
    .multiply(source.matrixWorld)
    .scale(new T.Vector3(-1, 1, 1))
  mirror.updateMatrixWorld(true)
  const p = mirror.projectionMatrix.copy(source.projectionMatrix)
  const plane = new T.Plane(new T.Vector3(0, 1, 0), -height - 0.045).applyMatrix4(mirror.matrixWorldInverse)
  const cp = new T.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
  const corner = new T.Vector4(Math.sign(cp.x), Math.sign(cp.y), 1, 1).applyMatrix4(
    source.projectionMatrixInverse,
  )
  const dot = cp.dot(corner)
  if (dot < 0.0001) return false
  cp.multiplyScalar(2 / dot)
  p.elements[2] = cp.x
  p.elements[6] = cp.y
  p.elements[10] = cp.z + 1
  p.elements[14] = cp.w
  mirror.projectionMatrixInverse.copy(p).invert()
  return true
}

export function wetPavement() {
  const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, minFilter: T.LinearFilter })
  const virtual = new T.PerspectiveCamera()
  const planeY = { value: 0 }
  const wet = { value: 0 },
    strength = { value: 0 }
  const transform = { value: new T.Matrix4() }
  const materials: T.Material[] = []
  const cached = new T.Matrix4()
  let valid = false
  function attach(m: T.MeshStandardMaterial,porous=false) {
    materials.push(m)
    const before = m.onBeforeCompile
    const key = m.customProgramCacheKey()
    m.customProgramCacheKey = () => key + '-after-rain-'+Number(porous)
    m.onBeforeCompile = (shader, renderer) => {
      before.call(m, shader, renderer)
      Object.assign(shader.uniforms, {
        damp: wet, planeY, pavementPorosity:{value:porous?1:0},
        reflectionIntensity: strength,
        reflectionView: transform,
        reflected: { value: target.texture },
      })
      shader.fragmentShader =
        `
        uniform float damp,reflectionIntensity,planeY,pavementPorosity;
        uniform sampler2D reflected;
        uniform mat4 reflectionView;
      ` +
        shader.fragmentShader
          .replace(
            '#include <metalnessmap_fragment>',
            `#include <metalnessmap_fragment>
        float puddle=0.;
        vec2 wetNoise=vec2(.5);
        if(damp>.0){
          wetNoise=vec2(field(p*vec2(1.22,3.8)),field(p*vec2(5.,14.)));
          float channels=field(p*vec2(.43,3.1)+vec2(grain*2.7));
          float water=grain+.077*(wetNoise.x-.5)+.032*(wetNoise.y-.5)+.07*(channels-.5)-pavementPorosity*.027;
          puddle=smoothstep(.422,.565,water);
          diffuseColor.rgb*=mix(.62,.28,puddle)*vec3(.79,.88,1.);
          roughnessFactor=mix(.40+pavementPorosity*.16,.10+.036*pavementPorosity,puddle);
        }`,
          )
          .replace(
            '#include <opaque_fragment>',
            `
        if(damp>.0 && reflectionIntensity>.001){
          vec4 pos=reflectionView*vec4(vSite.x,planeY,vSite.z,1.);
          vec2 uv=.5+.5*pos.xy/max(.01,pos.w);
          vec2 grad=(wetNoise-.5);
          uv+=grad*vec2(.003,.012)*(.7+.5*(1.-puddle));
          float dist=length(cameraPosition-vSite);
          float facing=clamp((cameraPosition.y-planeY)/max(.1,dist),0.,1.);
          float fresnel=.055+.77*pow(1.-facing,4.);
          float spread=.0011+(.006+.003*pavementPorosity)*(1.-puddle);
          // Fade to the scene's roughness-filtered environment at the edge
          // of the mirror view, rather than smearing its last row of pixels.
          vec2 margin=min(uv,1.-uv);float inMirror=smoothstep(.004,.044,min(margin.x,margin.y))*step(.01,pos.w);
          vec3 mirror=.4*texture2D(reflected,uv).rgb;
          for(int j=-1;j<=1;j+=2){
            vec2 off=vec2(.25,1.)*spread*float(j);
            mirror+=.2*texture2D(reflected,uv+off).rgb+.1*texture2D(reflected,uv-off*2.6).rgb;
          }
          float amount=inMirror*(1.-smoothstep(.1,.6,abs(vSite.y-planeY)))*reflectionIntensity*fresnel*(.18+.76*puddle)*(1.-smoothstep(48.,105.,dist));
          outgoingLight=mix(outgoingLight,min(mirror,vec3(4.)),amount);
        }
        #include <opaque_fragment>`,
          )
    }
  }
  const waterClock = { value: 0 }
  const basins: T.Box3[] = []
  const frustum = new T.Frustum()
  const current = new T.Matrix4()
  const waterline = 0.2565
  function attachPools(m: T.MeshStandardMaterial, pools: {x: number; z: number}[]) {
    materials.push(m)
    for (const {x, z} of pools)
      basins.push(new T.Box3().setFromCenterAndSize(new T.Vector3(x,waterline,z), new T.Vector3(32,.08,4.6)))
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        poolCenter: { value: pools[0].z }, waterClock, reflectionIntensity: strength, reflected: {value: target.texture},
        reflectionView: transform, rainy: wet,
      })
      shader.vertexShader = 'varying vec3 vPool;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\n vPool=(modelMatrix * vec4(position,1.)).xyz;')
      shader.fragmentShader = `
        varying vec3 vPool;
        uniform float poolCenter,waterClock,reflectionIntensity,rainy;
        uniform sampler2D reflected;
        uniform mat4 reflectionView;
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec2 q=vPool.xz;
        vec2 smallWave=vec2(sin(q.x*12.4+q.y*3.5+waterClock*1.8),sin(q.y*17.-q.x*4.3+waterClock*1.15));
        vec2 ripple=smallWave + .38*vec2(cos(q.y*39.+waterClock*2.),sin(q.x*35.-waterClock*3.));
        float edge=1.-smoothstep(1.91,2.25,abs(q.y-poolCenter));
        outgoingLight*=.54+.4*edge+.12*smallWave.x*smallWave.y;
        if(reflectionIntensity>.001 && vPool.y>.25) {
          vec4 p=reflectionView*vec4(q.x,mix(.2565,0.,rainy),q.y,1.);
          vec2 coord=.5+.5*p.xy/max(.01,p.w)+ripple*vec2(.002,.006);
          float facing=clamp(normalize(cameraPosition-vPool).y,0.,1.);
          float fresnel=.13+.78*pow(1.-facing,3.);
          vec3 sky=texture2D(reflected,clamp(coord,.001,.999)).rgb;
          outgoingLight=mix(outgoingLight,sky,reflectionIntensity*fresnel*(.64+.36*edge));
        }
        #include <opaque_fragment>`)
    }
  }
  function select(value: boolean) {
    wet.value = value ? 1 : 0
    valid = false
    if (!value) target.setSize(1, 1)
  }
  function update(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera, cinema: boolean) {
    strength.value = 0
    // Reuse one reflection pass. Rain uses the plaza plane for both surfaces.
    const height = wet.value ? yardGrade(camera.position.x, camera.position.z) : waterline
    planeY.value = height
    const allow = cinema && camera.position.y < 24 && camera.position.y > height + 0.08
    if (allow) {
      camera.updateMatrixWorld()
      current.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(current)
    }
    if (!allow || (!wet.value && !basins.some(b =>
        b.distanceToPoint(camera.position) < 36 && frustum.intersectsBox(b)))) {
      if (target.width !== 1) target.setSize(1, 1)
      valid = false
      return
    }
    const canvas = renderer.domElement
    const w = Math.min(1024, Math.ceil(canvas.width * 0.55)),
      h = Math.ceil((w * canvas.height) / canvas.width)
    strength.value = 1 - T.MathUtils.smoothstep(camera.position.y, 10, 24)
    if (
      valid &&
      target.width === w &&
      target.height === h &&
      current.equals(cached) &&
      !renderer.shadowMap.needsUpdate
    )
      return
    if (!reflectionView(camera, virtual, height)) {
      strength.value = 0
      valid = false
      return
    }
    target.setSize(w, h)
    transform.value.multiplyMatrices(virtual.projectionMatrix, virtual.matrixWorldInverse)
    const previous = renderer.getRenderTarget()
    const visible = materials.map((m) => m.visible)
    try {
      // Never sample a texture while drawing into it.
      for (const m of materials) m.visible = false
      renderer.setRenderTarget(target)
      renderer.render(scene, virtual)
      cached.copy(current)
      valid = true
    } finally {
      materials.forEach((m, i) => (m.visible = visible[i]))
      renderer.setRenderTarget(previous)
    }
  }
  return { attach, attachPools, waterClock, select, update }
}
