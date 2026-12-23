import type {SolidCells} from './solid-cells.ts'
import * as T from 'three'
import type { wetPavement } from './reflections.ts'

// One linear HDR scene pass, two quarter-size separable glow passes and a
// single display transform. Other presets keep the native MSAA framebuffer.
export function film(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  pavement: ReturnType<typeof wetPavement>,
  cells?:SolidCells,
) {
  const supported = renderer.extensions.has('EXT_color_buffer_float')
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2))
  const screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const vertexShader = `varying vec2 vUv;
    void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`
  const hdr = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1),
    samples: Math.min(4, renderer.capabilities.maxSamples),
  })
  const ping = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const pong = ping.clone()
  const blur = new T.ShaderMaterial({
    vertexShader,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: { source: { value: hdr.texture }, delta: { value: new T.Vector2() } },
    fragmentShader: `varying vec2 vUv;
      uniform sampler2D source;
      uniform vec2 delta;
      vec3 sampleLight(float t){
        vec3 c=texture2D(source,vUv+delta*t).rgb;
        if(delta.x>0.) c*=smoothstep(.8,2.,max(max(c.r,c.g),c.b));
        return min(c,vec3(5.));
      }
      void main(){
        vec3 c=.227*sampleLight(0.);
        c+=.3162*(sampleLight(1.385)+sampleLight(-1.385));
        c+=.0703*(sampleLight(3.231)+sampleLight(-3.231));
        gl_FragColor=vec4(c,1.);
      }`,
  })
  const composite = new T.ShaderMaterial({
    vertexShader,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      frame: { value: hdr.texture },
      glow: { value: pong.texture },
      zMap: { value: hdr.depthTexture },
      inverseProjection: { value: camera.projectionMatrixInverse },
      lens: { value: 0 },
      pixel: { value: new T.Vector2() },
      focus: { value: 1 },
      aperture: { value: 3.2 },
      sensor: { value: .024 },
      cameraWorld: { value: camera.matrixWorld },
      sunDir: { value: new T.Vector3(1,.5,.6).normalize() },
      sunTint: { value: new T.Color('#fff1d4') },
      fogTint: { value: new T.Color('#d1dfed') },
    },
    fragmentShader: `varying vec2 vUv;
      uniform sampler2D frame,glow,zMap;
      uniform mat4 inverseProjection,cameraWorld;
      uniform vec2 pixel;
      uniform float focus,lens,aperture,sensor;
      uniform vec3 sunDir,sunTint,fogTint;
      vec3 unproject(vec2 uv) {
        vec4 v=inverseProjection*vec4(uv*2.-1.,texture2D(zMap,uv).x*2.-1.,1.);
        return v.xyz/v.w;
      }
      // View-space ambient occlusion. Multi-radius angular sampling gives
      // contact depth to window recesses, mouldings, leaves and stone edges.
      float contact(vec3 p) {
        vec3 n=cross(dFdx(p),dFdy(p));
        n/=max(length(n),1.e-8);
        if(p.z < -140. || p.z > -.07) return 1.;
        float radius=clamp(-p.z*.038,.17,2.6);
        float span=clamp(radius*focus/max(.2,-p.z),2.,37.);
        vec2 dir=vec2(.92388,.38268);
        float sum=0.;
        for(int j=0;j<14;j++){
          vec2 uv=clamp(vUv+pixel*dir*(1.+span*sqrt((float(j)+.55)/14.)),pixel,1.-pixel);
          vec3 q=unproject(uv)-p;
          float r=length(q);
          float horizon=max(dot(n,q)/max(r,.001)-.11,0.);
          sum+=horizon*(1.-smoothstep(.03*radius,radius,r));
          dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
        }
        return 1.-min(.43,sum*.14)*(1.-smoothstep(43.,140.,-p.z));
      }
      // Lens-calibrated depth of field: focal length from a 24mm-high film
      // sensor, actual subject distance in metres, and an authored aperture.
      float cocPixels(float distance){
        float focal=focus*pixel.y*sensor;
        float diameter=focal*focal/max(.001,aperture*(lens-focal))*abs(1.-lens/max(distance,.06));
        return min(9.,diameter/(sensor*pixel.y));
      }
      void main(){
        vec3 p=unproject(vUv);
        vec3 c=texture2D(frame,vUv).rgb;
        // Recover fine edges after MSAA. Limit contrast so bright trim won't halo.
        vec2 dx=vec2(pixel.x,0.), dy=vec2(0.,pixel.y);
        vec3 mean=.25*(texture2D(frame,vUv+dx).rgb+texture2D(frame,vUv-dx).rgb+
                       texture2D(frame,vUv+dy).rgb+texture2D(frame,vUv-dy).rgb);
        vec3 limit=.068*c+.001;
        c+=clamp((c-mean)*.265,-limit,limit);
        if(lens>.25 && lens<140.) {
          float coc=cocPixels(-p.z);
          if(coc>.55){
            vec2 dir=vec2(1.,0.);
            float weight=1.;
            for(int i=0;i<12;i++){
              vec2 uv=clamp(vUv+pixel*dir*coc*sqrt((float(i)+.5)/12.),pixel,1.-pixel);
              float sampleDepth=-unproject(uv).z;
              // Do not borrow bright background pixels across a sharply
              // focused character silhouette; bokeh follows the far surface.
              float w=smoothstep(.86,1.,sampleDepth/max(.1,-p.z));
              w*=smoothstep(.18,.85,cocPixels(sampleDepth));
              c+=texture2D(frame,uv).rgb*w;
              weight+=w;
              dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
            }
            c/=weight;
          }
        }
        c*=contact(p);
        c+=.062*texture2D(glow,vUv).rgb;
        // Subtle directional aerial perspective in the linear HDR buffer.
        // Existing world fog is still in charge of visibility; this pass only
        // adds the weak forward-scattered light of the surrounding atmosphere.
        vec3 ray=normalize(mat3(cameraWorld)*p);
        float forward=pow(max(0.,dot(ray,sunDir)),13.);
        float aerial=1.-exp(-min(-p.z,700.)*.0015);
        float distance=min(-p.z,180.);
        float eyeHeight=max(cameraWorld[3].y,0.);
        float positionHeight=max(eyeHeight+ray.y*distance,0.);
        float heightDensity=exp(-.12*(eyeHeight+positionHeight)*.5);
        float groundHaze=(1.-exp(-distance*.0012))*heightDensity;
        c+=aerial*(fogTint*.024+sunTint*forward*.072);
        c=mix(c,fogTint*.48+sunTint*forward*.13,groundHaze*.34);
        vec2 q=(vUv-.5)*vec2(1.08,1.);
        c*=1.-.31*dot(q,q);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float l=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
        gl_FragColor.rgb=mix(vec3(l),gl_FragColor.rgb,1.075);
        gl_FragColor.rgb=clamp((gl_FragColor.rgb-.5)*1.045+.5,0.,1.);
        gl_FragColor.rgb+=vec3(-.004,.002,.006)*(1.-smoothstep(.06,.52,l));
        gl_FragColor.rgb+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.;
      }`,
  })
  let enabled = false
  let coldFrames=0,wantedWidth=1,wantedHeight=1
  function targets(active:boolean){const w=active?wantedWidth:1,h=active?wantedHeight:1;if(hdr.width===w&&hdr.height===h)return;hdr.setSize(w,h);ping.setSize(Math.ceil(w/4),Math.ceil(h/4));pong.setSize(ping.width,ping.height)}
  function resize(quality: number) {
    const { width, height } = renderer.domElement
    enabled=supported&&quality===2;wantedWidth=width;wantedHeight=height
    if(!enabled)targets(false)
    composite.uniforms.pixel.value.set(1/width,1/height)
  }
  function drawCampus(){
    if(!cells || renderer.shadowMap.enabled&&(renderer.shadowMap.needsUpdate||renderer.shadowMap.autoUpdate))return renderer.render(scene,camera)
    cells.begin(camera);try{return renderer.render(scene,camera)}finally{cells.end()}
  }
  function render(cinematic = true) {
    // Exploration is one scene pass, even with the Film preset selected.
    // Full HDR, depth effects and reflections are kept for photos and tours.
    const effects = enabled && cinematic
    pavement.update(renderer, scene, camera, effects)
    if (!effects){if(++coldFrames===90)targets(false);return drawCampus()}
    coldFrames=0;targets(true)
    renderer.setRenderTarget(hdr)
    drawCampus()
    quad.material = blur
    blur.uniforms.source.value = hdr.texture
    blur.uniforms.delta.value.set(1 / ping.width, 0)
    renderer.setRenderTarget(ping)
    renderer.render(quad, screen)
    blur.uniforms.source.value = ping.texture
    blur.uniforms.delta.value.set(0, 1 / ping.height)
    renderer.setRenderTarget(pong)
    renderer.render(quad, screen)
    composite.uniforms.focus.value = (hdr.height * camera.projectionMatrix.elements[5]) / 2
    quad.material = composite
    renderer.setRenderTarget(null)
    renderer.render(quad, screen)
  }
  function focus(distance: number,aperture=3.2) {
    composite.uniforms.lens.value=distance
    composite.uniforms.aperture.value=aperture
  }
  function atmosphere(direction:T.Vector3,color:T.Color,haze:T.Color){
    composite.uniforms.sunDir.value.copy(direction)
    composite.uniforms.sunTint.value.copy(color)
    composite.uniforms.fogTint.value.copy(haze)
  }
  return { render, resize, focus, atmosphere, supported }
}
