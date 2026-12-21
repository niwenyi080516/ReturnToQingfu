import * as T from 'three'
import type { wetPavement } from './reflections.ts'

// One linear HDR scene pass, two quarter-size separable glow passes and a
// single display transform. Other presets keep the native MSAA framebuffer.
export function film(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  pavement: ReturnType<typeof wetPavement>,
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
    },
    fragmentShader: `varying vec2 vUv;
      uniform sampler2D frame,glow,zMap;
      uniform mat4 inverseProjection;
      uniform vec2 pixel;
      uniform float focus,lens;
      vec3 unproject(vec2 uv) {
        vec4 v=inverseProjection*vec4(uv*2.-1.,texture2D(zMap,uv).x*2.-1.,1.);
        return v.xyz/v.w;
      }
      // Use a view-space radius so contact shading stays local in close-ups.
      float contact(vec3 p) {
        vec3 n=cross(dFdx(p),dFdy(p));
        n/=max(length(n),1.e-8);
        if(p.z < -230.) return 1.;
        float radius=clamp(-p.z*.04,.36,4.);
        float span=clamp(radius*focus/max(.2,-p.z),2.,42.);
        vec2 dir=vec2(.92388,.38268);
        float sum=0.;
        for(int j=0;j<10;j++){
          vec3 q=unproject(vUv+pixel*dir*(1.+span*(float(j)+.4)*.096))-p;
          float r=length(q);
          sum+=max(dot(n,q)/max(r,.001)-.098,0.)*(1.-smoothstep(.05*radius,radius,r));
          dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
        }
        return 1.-min(.41,sum*.16)*(1.-smoothstep(55.,230.,-p.z));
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
        if(lens>0. && lens<100.) {
          float coc=clamp(abs(1.+lens/p.z)*1.05,0.,1.65)*focus/970.;
          if(coc>.65){
            vec2 dir=vec2(1.,0.);
            float weight=1.;
            for(int i=0;i<12;i++){
              vec2 uv=vUv+pixel*dir*coc*sqrt((float(i)+.5)/12.);
              float w=smoothstep(.72,1.,unproject(uv).z/p.z);
              c+=texture2D(frame,uv).rgb*w;
              weight+=w;
              dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
            }
            c/=weight;
          }
        }
        c*=contact(p);
        c+=.092*texture2D(glow,vUv).rgb;
        vec2 q=vUv-.5;
        c*=1.-.62*dot(q,q);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float l=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
        gl_FragColor.rgb=mix(vec3(l),gl_FragColor.rgb,1.018);
        gl_FragColor.rgb+=vec3(-.012,.004,.022)*(1.-smoothstep(.06,.52,l));
        gl_FragColor.rgb+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.;
      }`,
  })
  let enabled = false
  function resize(quality: number) {
    const { width, height } = renderer.domElement
    enabled = supported && quality === 2
    hdr.setSize(enabled ? width : 1, enabled ? height : 1)
    ping.setSize(Math.ceil(hdr.width / 4), Math.ceil(hdr.height / 4))
    pong.setSize(ping.width, ping.height)
    composite.uniforms.pixel.value.set(1 / width, 1 / height)
  }
  function render(cinematic = true) {
    // Exploration is one scene pass, even with the Film preset selected.
    // Full HDR, depth effects and reflections are kept for photos and tours.
    const effects = enabled && cinematic
    pavement.update(renderer, scene, camera, effects)
    if (!effects) return renderer.render(scene, camera)
    renderer.setRenderTarget(hdr)
    renderer.render(scene, camera)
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
  function focus(distance: number) {
    composite.uniforms.lens.value = distance
  }
  return { render, resize, focus }
}
