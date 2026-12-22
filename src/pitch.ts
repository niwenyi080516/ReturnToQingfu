import * as T from 'three'
import { fields, fieldRise, flagCourt } from './layout.ts'

type Field = (typeof fields)[number]
export const pitchLevel = (f:Field) => f.z < 0 ? fieldRise : .029
export const pitchSize = (f:Field) => new T.Vector4(f.x,f.z,f.fw/2,f.fd/2)

// Both the substrate and the individual blades carry the same field paint.
// Fold into one quadrant to keep the two goals exactly symmetric. All distances
// are metres, with the stripe count and boxes scaled to the two existing pitches.
export const pitchGLSL = `
uniform vec4 pitchRect;
uniform sampler2D sward;
float pitchEdge(vec2 pt) {
  vec2 edge=abs(pt)-pitchRect.zw;
  return max(edge.x,edge.y);
}
float markings(vec2 pt, float footprint) {
  vec2 p=abs(pt), size=pitchRect.zw;
  float line=min(abs(pitchEdge(pt)),p.y);
  float radius=size.y*.17;
  line=min(line,abs(length(p)-radius));
  line=min(line,length(p)-.105);
  vec2 goal=vec2(p.x,size.y-p.y);
  vec2 box=vec2(size.x*.6,size.y*.32);
  line=min(line,abs(max(goal.x-box.x,goal.y-box.y)));
  line=min(line,abs(max(goal.x-size.x*.29,goal.y-size.y*.11)));
  float pen=length(goal-vec2(0.,size.y*.215));
  line=min(line,pen-.065);
  line=min(line,max(abs(pen-radius),box.y-goal.y));
  line=min(line,abs(length(size-p)-.87));
  float aa=max(.003,footprint*.52);
  return (1.-smoothstep(.064-aa,.064+aa,line))*min(1.,.14/aa);
}
float rowDirection(vec2 p) {
  float wave=sin((p.y/pitchRect.w)*25.13274123);
  return smoothstep(-.088,.088,wave);
}
vec3 pitchColor(vec2 p, float row, float paint, float grain) {
  vec2 goal=vec2(p.x,abs(p.y)-pitchRect.w);
  float wear=exp(-dot(goal*vec2(.205,.37),goal*vec2(.205,.37)))
            +.48*exp(-dot(p,p)*.14);
  vec3 turf=mix(vec3(.053,.149,.050),vec3(.096,.211,.067),row);
  turf*=mix(vec3(.55,.67,.72),vec3(1.46,1.28,1.1),grain);
  turf=mix(turf,vec3(.228,.225,.094),wear*(.14+.26*grain));
  return mix(turf,vec3(.80,.83,.75),paint);
}
`

// One instanced patch follows the camera in whole metres. The same square of
// ground always gets the same blade roots. The perimeter dies away before
// the patch is shifted. Even the largest setting needs only one draw call.
export function pitchBlades() {
  const vertices:number[]=[], tones:number[]=[]
  let seed=8675
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  // Each pass covers the full tile so a draw-range change only adds shoots.
  for(let pass=0;pass<3;pass++)for(let i=0;i<26;i++)for(let j=0;j<26;j++){
    const x=(i+random())/26-.5,z=(j+random())/26-.5
    const turn=random()*Math.PI*2
    for(let k=0;k<2;k++){
      const angle=turn+2.4*k, w=.0017+random()*.0022
      const dx=w*Math.sin(angle),dz=w*Math.cos(angle)
      const height=.012+random()*.024,lean=.004+.016*random()
      vertices.push(x-dx,-.001,z-dz,x+dx,-.001,z+dz,
        x+Math.cos(angle)*lean,height,z-Math.sin(angle)*lean)
      const tint=.80+random()*.57
      tones.push(tint*.78,tint*.81,tint*1.68)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('tone',new T.Float32BufferAttribute(tones,1))
  g.computeVertexNormals()
  return g
}

const ranges=[3,4,4]
export function pitchTiles(x:number,z:number,quality:number){
  const tiles=[], radius=ranges[quality]
  const cx=Math.round(x),cz=Math.floor(z)+.5
  for(const f of fields) {
    if(Math.abs(x-f.x)>f.fw/2+radius || Math.abs(z-f.z)>f.fd/2+radius)continue
    for(let i=cx-radius;i<=cx+radius;i++)for(let j=cz-radius;j<=cz+radius;j++){
      if((i-cx)**2+(j-cz)**2>(radius+1)**2)continue
      if(Math.abs(i-f.x)+.5>f.fw/2 || Math.abs(j-f.z)+.5>f.fd/2)continue
      if(Math.abs(i-flagCourt.x)<flagCourt.w/2-.5 && Math.abs(j-flagCourt.z)<flagCourt.d/2-.5)continue
      tiles.push({x:i,z:j,f})
    }
  }
  return tiles
}

export function footballGrass(scene:T.Scene, texture:T.Texture){
  const mat=new T.MeshLambertMaterial({name:'Football turf blades',side:T.DoubleSide})
  const reach={value:0},rect={value:new T.Vector4()}
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{pitchRect:rect,sward:{value:texture},pitchReach:reach})
    shader.vertexShader='attribute float tone; varying float vTone; varying vec2 vPitch; uniform float pitchReach;\n'+pitchGLSL+
      shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vec3 root=(instanceMatrix*vec4(position,1.)).xyz;
        vPitch=root.xz-pitchRect.xy;
        float fade=1.-smoothstep(pitchReach*.61,pitchReach,distance(cameraPosition,root));
        fade*=smoothstep(.0,.045,-pitchEdge(vPitch));
        transformed.y=mix(-.012,position.y,fade);
        vTone=tone;`).replace('#include <project_vertex>',`#include <project_vertex>
        mvPosition+=viewMatrix*vec4(0.,0.,max(0.,transformed.y)*(.46*rowDirection(vPitch)-.23),0.);
        gl_Position=projectionMatrix*mvPosition;`)
    shader.fragmentShader='varying float vTone; varying vec2 vPitch;\n'+pitchGLSL+
      shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float fleck=texture2D(sward,vPitch*.52).r;
        diffuseColor.rgb=pitchColor(vPitch,rowDirection(vPitch),markings(vPitch,.008),fleck)*vTone;
      `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=normalize(mat3(viewMatrix)*vec3(0.,1.,0.)+.21*normal);`)
  }
  const mesh=new T.InstancedMesh(pitchBlades(),mat,(ranges[2]*2+1)**2)
  mesh.name='Football turf'
  mesh.visible=false
  mesh.receiveShadow=true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const m=new T.Matrix4()
  let lastX=Infinity,lastZ=Infinity,lastQ=-1
  return (eye:T.Vector3,q:number)=>{
    const x=Math.round(eye.x),z=Math.floor(eye.z)+.5
    if(eye.y>pitchLevel(fields[0])+ranges[q]){
      mesh.visible=false
      return
    }
    if(x!==lastX||z!==lastZ||q!==lastQ){
      lastX=x;lastZ=z;lastQ=q
      reach.value=ranges[q]
      mesh.geometry.setDrawRange(0,mesh.geometry.getAttribute('position').count*(q+1)/3)
      const tiles=pitchTiles(x,z,q)
      mesh.count=tiles.length
      if(tiles.length){
        rect.value.copy(pitchSize(tiles[0].f))
        tiles.forEach(({x,z,f},i)=>{
          m.makeRotationY(((x*31+z*17+x*Math.floor(z))&3)*Math.PI*.5)
          m.setPosition(x,pitchLevel(f),z)
          mesh.setMatrixAt(i,m)
        })
        mesh.instanceMatrix.needsUpdate=true
        mesh.computeBoundingSphere()
      }
    }
    mesh.visible=mesh.count>0
  }
}
