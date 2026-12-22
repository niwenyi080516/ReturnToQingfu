import * as T from 'three'

// One physical-space contact decal per student, not per limb. Drawn after
// animation evaluation: the supporting sole darkens the ground at its actual
// world position while the swinging foot's imprint smoothly disappears.
const quad = new T.PlaneGeometry(2.15, 2.15)
const scratch = new T.Vector3()
export function makeFootContact(left: T.Bone, right: T.Bone) {
  const feet = [left, right] as const
  const samples = [new T.Vector4(), new T.Vector4()]
  const headings = [new T.Vector2(), new T.Vector2()]
  const center = new T.Vector2()
  const material = new T.MeshBasicMaterial({
    color: '#30272b', transparent: true, depthWrite: false, opacity: .47,
  })
  material.name='Animated shoe contact'
  material.customProgramCacheKey=()=>'qingfu-foot-contact-v1'
  material.onBeforeCompile=(s)=>{
    s.uniforms.qfSole={value:samples}
    s.uniforms.qfToe={value:headings}
    s.uniforms.qfBase={value:center}
    s.vertexShader=s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 qfGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nqfGround=(modelMatrix*vec4(position,1.)).xz;')
    s.fragmentShader=s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 qfGround;
      uniform vec4 qfSole[2];
      uniform vec2 qfToe[2];
      uniform vec2 qfBase;
      float qfFoot(int i) {
        vec2 delta = qfGround-qfSole[i].xy, dir = qfToe[i];
        vec2 uv = vec2(dot(delta,vec2(-dir.y,dir.x))/.072,dot(delta,dir)/.169) / qfSole[i].w;
        return (1.-smoothstep(.16,1.,dot(uv,uv))) * qfSole[i].z;
      }`)
      .replace('#include <alphamap_fragment>', `
        vec2 body = (qfGround-qfBase)/vec2(.52,.39);
        float broad = .47 * pow(1.-smoothstep(0.,1.,length(body)),1.55);
        float coverage = 1.-(1.-broad)*(1.-qfFoot(0))*(1.-qfFoot(1));
        if(coverage < .003) discard;
        diffuseColor.a *= coverage;
      `)
  }
  const shadow = new T.Mesh(quad, material)
  shadow.name='Student contact shadow'
  shadow.rotation.x=-Math.PI/2
  shadow.onBeforeRender=()=>{
    center.set(shadow.matrixWorld.elements[12],shadow.matrixWorld.elements[14])
    for (let i=0;i<2;i++) {
      // Ankle origin is 8 cm off the ground in the authored rig. Use a
      // mid-sole point, including ankle pitch, rather than the hip projection.
      scratch.set(0,-.069,-.049).applyMatrix4(feet[i].matrixWorld)
      const e=feet[i].matrixWorld.elements
      headings[i].set(-e[8],-e[10]).normalize()
      const h=Math.max(0,scratch.y - (shadow.matrixWorld.elements[13]-.026))
      samples[i].set(scratch.x,scratch.z,.87*(1-T.MathUtils.smoothstep(h,.028,.24)),1+.72*T.MathUtils.smoothstep(h,.018,.20))
    }
  }
  return shadow
}
