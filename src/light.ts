import * as T from 'three'

// Direction, sky radiance, reflections and shadows come from the same sun.
const looks = [
  {
    dir: [-82, 94, 64],
    sun: '#fff2d9',
    power: 3.15,
    zenith: '#1f63af',
    haze: '#bfdff3',
    cloud: '#fff8ea',
    ground: '#ac917b',
    ambient: 0.66,
    env: 0.48,
    exposure: 0.95,
    glow: 0,
  },
  {
    dir: [97, 57, 59],
    sun: '#ffd19a',
    power: 4.35,
    zenith: '#3169a6',
    haze: '#f0d9c2',
    cloud: '#ffe4c7',
    ground: '#a67857',
    ambient: 0.72,
    env: 0.48,
    exposure: 1.03,
    glow: 0.09,
  },
  {
    dir: [-98, 19, -60],
    sun: '#ffad7d',
    power: 0.78,
    zenith: '#172e64',
    haze: '#797895',
    cloud: '#bc93a4',
    ground: '#645069',
    ambient: 0.5,
    env: 0.38,
    exposure: 1.1,
    glow: 1,
  },
  {
    dir: [-68, 15, -100],
    sun: '#ffc995',
    power: 0.84,
    zenith: '#244574',
    haze: '#acb8c9',
    cloud: '#d4c3c2',
    ground: '#526582',
    ambient: 0.56,
    env: 0.43,
    exposure: 1.04,
    glow: 0.87,
  },
]
export function daylight(scene: T.Scene) {
  const sun = new T.DirectionalLight()
  const fill = new T.HemisphereLight()
  const uniforms = {
    direction: { value: new T.Vector3() },
    haze: { value: new T.Color() },
    zenith: { value: new T.Color() },
    cloud: { value: new T.Color() },
    earth: { value: new T.Color() },
    sunlight: { value: sun.color },
    power: { value: 1 },
    altitude: { value: 0 },
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(1890, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `varying vec3 ray;
      uniform vec3 direction,haze,zenith,cloud,earth,sunlight;
      uniform float power,altitude;
      float hash(vec2 p) {
        vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float billow(vec2 p) {
        float n=0., a=.5;
        for(int i=0;i<6;i++) {
          n+=a*noise(p);
          p=mat2(1.7,1.2,-1.2,1.7)*p+13.5;
          a*=.51;
        }
        return n;
      }
      void main() {
        vec3 d=normalize(ray);
        float h=max(0.,d.y+altitude), r=distance(d,direction);
        vec3 col=mix(haze, zenith, 1.-exp(-h*4.45));
        vec2 p=d.xz*vec2(1.42,2.25)/(h+.092);
        float n=billow(p+vec2(13.,-2.));
        float mask=smoothstep(.493,.655,n)*smoothstep(.005,.115,h);
        float shade=smoothstep(.44,.81,n+.34*(noise(p*.8)-.5)-.19*h);
        float rim=(1.-smoothstep(.46,.61,n))*(.35+.65*exp(-3.*r));
        vec3 scattering=sunlight*power;
        col+=scattering*(.019/(r+.06)+.21*exp(-6.*r));
        col=mix(col, mix(cloud*(1.58+rim),haze*.62,shade)+scattering*.15*exp(-r), mask*.91);
        col+=scattering*(.78*exp(-35.*r)+9.*(1.-smoothstep(.006,.012,r)))*(1.-mask*.85);
        col=mix(earth*.68,col,smoothstep(-.32,-.02,d.y+altitude));
        #ifdef CAMPUS_HORIZON
          // A stylised distant roofline in the lighting probe only. No per-window render pass.
          float az=atan(d.z,d.x)*.15915494+.5;
          float wing=floor(az*12.);
          float rise=.14+.28*hash(vec2(wing,3.));
          vec2 cell=vec2(az*96.,(d.y-rise)*12.);
          vec2 bay=abs(fract(cell)-.5);
          float pane=(1.-smoothstep(.29,.34,bay.x))*(1.-smoothstep(.23,.28,bay.y));
          vec3 building=mix(cloud*vec3(.45,.38,.32),zenith*.34,pane);
          building+=vec3(.73,.42,.18)*step(.55,hash(floor(cell)))*pane*(1.-smoothstep(.8,2.,power));
          float block=step(.18,hash(vec2(wing,8.)))*step(d.y,rise)*step(-.16,d.y);
          col=mix(col,building,block);
          float trees=.22*noise(d.xz*16.)+.09*noise(d.xz*63.)-.055;
          col=mix(col,earth*vec3(.22,.38,.26),step(d.y,trees)*step(-.19,d.y));
        #endif
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = 100
  const fog = new T.FogExp2(0xffffff)
  scene.fog = fog
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00018
  scene.add(sky, sun.target, sun, fill)
  const studio = new T.Scene()
  const probe = sky.clone(false)
  probe.material = sky.material.clone()
  probe.material.defines = { CAMPUS_HORIZON: 1 }
  probe.material.uniforms = uniforms
  studio.add(probe)
  let environment: T.WebGLRenderTarget | undefined
  let look = looks[1]
  function select(renderer: T.WebGLRenderer, index: number) {
    look = looks[index] ?? looks[1]
    uniforms.altitude.value = 0
    uniforms.direction.value.fromArray(look.dir).normalize()
    uniforms.zenith.value.set(look.zenith)
    uniforms.haze.value.set(look.haze)
    uniforms.cloud.value.set(look.cloud)
    uniforms.earth.value.set(look.ground)
    uniforms.power.value = sun.intensity = look.power
    sun.color.set(look.sun)
    fill.color.set(look.glow > 0.8 ? '#83acff' : '#c4dcff')
    fill.groundColor.set(look.ground)
    fill.intensity = look.ambient
    fog.color.set(look.haze)
    renderer.toneMappingExposure = look.exposure
    // Bake just the dome, once per change. Keep the play scene out of the cubemap.
    const pmrem = new T.PMREMGenerator(renderer)
    environment?.dispose()
    environment = pmrem.fromScene(studio, 0, 0.1, sky.geometry.parameters.radius + 1)
    scene.environment = environment.texture
    scene.environmentIntensity = look.env
    pmrem.dispose()
    renderer.shadowMap.needsUpdate = true
    return look.glow
  }
  function follow(camera: T.Camera) {
    const p = camera.position,
      wide = p.y > 58,
      focus = sun.target.position
    sky.position.copy(p)
    const r = wide ? 389 : 66,
      shadow = sun.shadow.camera
    const changed = shadow.right !== r || (!wide && Math.hypot(p.x - focus.x, p.z - focus.z) > 15)
    if (changed) {
      Object.assign(shadow, { left: -r, right: r, top: r, bottom: -r, near: 1, far: wide ? 1140 : 360 })
      shadow.updateProjectionMatrix()
      sun.shadow.normalBias = wide ? 0.21 : 0.027
      focus.set(wide ? -66 : Math.round(p.x), 0, wide ? 0 : Math.round(p.z))
    }
    sun.position
      .copy(uniforms.direction.value)
      .multiplyScalar(wide ? 535 : 166)
      .add(focus)
    uniforms.altitude.value = Math.min(0.11, Math.max(0, p.y - 22) * 0.00078)
    fog.density = (look.glow > 0.8 ? 0.00315 : 0.00224) / (1 + Math.max(0, p.y - 20) / 64)
    return changed
  }
  function shadowSize(size:number) {
    if (sun.shadow.mapSize.x === size) return
    sun.shadow.mapSize.set(size,size)
    sun.shadow.map?.dispose()
    sun.shadow.map = null
  }
  return { select, follow, shadowSize }
}
