import * as T from 'three'
import {ProbeCache} from './probe-cache.ts'
import { slabGLSL,slabUniforms,weather } from './outdoor-light.ts'
import {opticalDay} from './pane-optics.ts'
import skySH from '../art/sky-irradiance-sh.json'
import { sceneTransport } from './sky-transport.ts'

// Direction, sky radiance, reflections and shadows come from the same sun.
const looks = [
  {
    dir: [-86, 86, 72],
    sun: '#fff4e8',
    power: 2.8,
    zenith: '#175c97',
    haze: '#c2d9e8',
    cloud: '#f5f4ed',
    ground: '#aba28f',
    ambient: 0.78,
    env: 0.48,
    exposure: 0.93,
    glow: 0,
  },
  {
    dir: [97, 35, 76],
    sun: '#ffdeb4',
    power: 3.9,
    zenith: '#255a91',
    haze: '#e6d9c8',
    cloud: '#f6e9db',
    ground: '#998675',
    ambient: 0.75,
    env: 0.48,
    exposure: 0.97,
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
  {
    dir: [120, 25, -22],
    sun: '#ffd1a1',
    power: 4.35,
    zenith: '#265b99',
    haze: '#dfc1a7',
    cloud: '#ffe5c8',
    ground: '#9b8a74',
    ambient: .64,
    env: .51,
    exposure: 0.98,
    glow: .17,
  },
]
export function daylight(scene: T.Scene) {
  const installTransport=sceneTransport(scene)
  const sun = new T.DirectionalLight()
  const fill = new T.HemisphereLight(),angularSky=new T.LightProbe()
  const uniforms = {
    ...slabUniforms, cloudEye:weather.eye, cloudReady:weather.ready,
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
      uniform float power,altitude,cloudReady;
      uniform vec3 cloudEye;
      ${slabGLSL}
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
        // Approximate the longer atmospheric path near the horizon.
        // A clear zenith stays richer blue while haze gently blends into it.
        float air=1.-exp(-h*3.7);
        vec3 col=mix(haze,zenith,air);
        col+=sunlight*power*.013*exp(-h*9.)*(.4+.6*pow(max(dot(d,direction),0.),4.));
        // Preintegrated through a 3-D cloud volume in Blender. Relief, light-
        // facing lobes and optical thickness stay distinct as the sun turns.
        vec2 airUV=cloudUV(cloudEye,d);
        vec3 slab=texture2D(weatherSlab,airUV).rgb;
        vec2 sunStep=direction.xz*.018;
        vec3 towards=texture2D(weatherSlab,airUV+sunStep).rgb;
        float billows=texture2D(weatherSlab,airUV*2.73+vec2(.22,.07)).g-.5;
        float thick=clamp(slab.r+billows*.075,0.,1.), top=slab.g;
        float edge=smoothstep(.09,.46,thick)*(1.-smoothstep(.53,.87,thick));
        float mask=smoothstep(.12,.89,thick)*smoothstep(.038,.205,d.y)*cloudReady;
        float sunward=clamp(.48+(top-towards.g)*2.7+(thick-towards.r)*.73,0.,1.);
        float forward=pow(max(dot(d,direction),0.),8.);
        vec3 scattering=sunlight*power;
        // Thin high ice clouds do not cast the dark shadow of cumulus.
        float high=texture2D(weatherSlab,airUV*.89+vec2(.38,.27)).b;
        float ice=high*smoothstep(.045,.36,d.y)*(.07+.14*forward)*cloudReady;
        col=mix(col,cloud*1.13,ice);
        col+=scattering*(.009/(r+.068)+.105*exp(-6.7*r));
        vec3 shadowCol=mix(haze*.64,zenith*.51+cloud*.19,.43);
        vec3 litCol=cloud*(1.26+.42*sunward)+scattering*(.045+.12*forward);
        vec3 cloudLight=mix(shadowCol,litCol,clamp(.25+.53*sunward+.27*top-.32*thick+.32*edge+.07*billows,0.,1.));
        cloudLight+=sunlight*(.16+.35*forward)*edge;
        col=mix(col,cloudLight,mask);
        col+=scattering*(.54*exp(-41.*r)+14.*(1.-smoothstep(.0040,.0053,r)))*(1.-mask*.87);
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
  scene.add(sky, sun.target, sun, fill, angularSky)
  const studio = new T.Scene()
  const probe = sky.clone(false)
  probe.material = sky.material.clone()
  probe.material.defines = { CAMPUS_HORIZON: 1 }
  probe.material.uniforms = uniforms
  studio.add(probe)
  const environments=new ProbeCache<T.WebGLRenderTarget>(2)
  let owner:T.WebGLRenderer|undefined, pendingReset=false
  let look = looks[1]
  function select(renderer: T.WebGLRenderer, index: number) {
    if(!owner){owner=renderer
      renderer.domElement.addEventListener('webglcontextlost',()=>{pendingReset=true;environments.clear();scene.environment=null})
      renderer.domElement.addEventListener('webglcontextrestored',()=>{if(pendingReset){pendingReset=false;select(renderer,looks.indexOf(look))}})
    }
    look = looks[index] ?? looks[1]
    installTransport(looks.indexOf(look))
    uniforms.altitude.value = 0
    uniforms.direction.value.fromArray(look.dir).normalize()
    weather.sun.value.copy(uniforms.direction.value)
    weather.eye.value.set(0,0,0)
    weather.night.value=look.glow
    weather.amount.value=[.18,.225,.085,.27,.20][looks.indexOf(look)]
    uniforms.zenith.value.set(look.zenith)
    uniforms.haze.value.set(look.haze)
    uniforms.cloud.value.set(look.cloud)
    uniforms.earth.value.set(look.ground)
    uniforms.power.value = sun.intensity = look.power
    sun.color.set(look.sun)
    // Diffuse open-sky light follows the actual horizon and zenith; the
    // second hemisphere represents weaker, warmer reflected ground radiance.
    fill.color.copy(uniforms.haze.value).lerp(uniforms.zenith.value,look.glow>.8?.29:.38).lerp(new T.Color('#c9dfff'),look.glow>.8?.17:.40)
    fill.groundColor.copy(uniforms.earth.value).lerp(sun.color,.13).multiplyScalar(.80)
    fill.intensity = look.ambient * 1.23
    // The land and sky keep their calibrated exposure; east/west-facing
    // façades now receive different irradiance from this actual sky. No
    // screen-space colour adjustment or extra texture/shader pass.
    angularSky.visible=weather.ready.value>.5
    fill.visible=!angularSky.visible
    if(angularSky.visible)angularSky.sh.fromArray(skySH[looks.indexOf(look)])
    scene.userData.directionalSkylight=angularSky.visible
    opticalDay(weather.sun.value,sun.color,look.power,uniforms.haze.value,uniforms.zenith.value,fill.color,fill.groundColor,fill.intensity)
    fog.color.set(look.haze)
    renderer.toneMappingExposure = look.exposure
    // Bake just the dome, once per change. Keep the play scene out of the cubemap.
    const environment = environments.get(looks.indexOf(look),()=>{
      const pmrem = new T.PMREMGenerator(renderer),time=weather.time.value
      try{weather.time.value=0;return pmrem.fromScene(studio,0,.1,sky.geometry.parameters.radius+1)}finally{weather.time.value=time;pmrem.dispose()}
    })
    scene.environment = environment.texture
    scene.environmentIntensity = look.env
    renderer.shadowMap.needsUpdate = true
    return look.glow
  }
  function follow(camera: T.Camera) {
    const p = camera.position,
      wide = p.y > 58,
      focus = sun.target.position
    sky.position.copy(p)
    weather.eye.value.copy(p)
    const r = wide ? 389 : 48,
      shadow = sun.shadow.camera
    const changed = shadow.right !== r || (!wide && Math.hypot(p.x - focus.x, p.z - focus.z) > 12)
    if (changed) {
      Object.assign(shadow, { left: -r, right: r, top: r, bottom: -r, near: 1, far: wide ? 1140 : 360 })
      shadow.updateProjectionMatrix()
      sun.shadow.normalBias = wide ? 0.21 : 0.022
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
  return { select, follow, shadowSize, sunDir:uniforms.direction.value,sunTint:sun.color,fogTint:fog.color }
}
