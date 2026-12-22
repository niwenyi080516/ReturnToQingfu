import * as T from 'three'

type Field = {x:number;z:number;w:number;d:number;fw:number;fd:number;lanes:number}
export const rubberTileSize = .49
export const rubberRoughness = .99

// Closely packed, millimetre-scale EPDM chips. Periodic jitter keeps the
// atlas seamless; paired surface slopes come from the same chip heights.
export function rubberPixels(size = 256, cells = 54) {
  let seed = 0x66d705
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const dots = Array.from({length:cells*cells},()=>[.11+.78*rand(),.11+.78*rand(),rand(),rand()])
  const loop = (v:number,n:number)=>(v+n)%n
  const heights = new Float32Array(size*size), tones = new Float32Array(size*size)
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    const fx=(x+.5)*cells/size,fz=(z+.5)*cells/size,gx=Math.floor(fx),gz=Math.floor(fz)
    let d1=10,d2=10,chip=dots[0]
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const dot=dots[loop(gz+j,cells)*cells+loop(gx+i,cells)]
      const a=fx-gx-i-dot[0],b=fz-gz-j-dot[1]
      const d=a*a+b*b
      if(d<d1){d2=d1;d1=d;chip=dot}else if(d<d2)d2=d
    }
    const edge=Math.min(1,Math.max(0,(d2-d1)*4.7))
    const rounded=edge*edge*(3-2*edge)
    const idx=z*size+x
    heights[idx]=rounded*(.48+.42*chip[3])*(.91-.17*Math.min(1,d1))
    tones[idx]=(.18 + chip[2]*.64)*(.51+.59*rounded)
  }
  const bytes=new Uint8Array(size*size*4), byte=(v:number)=>Math.round(255*Math.max(0,Math.min(1,v)))
  const at=(x:number,z:number)=>heights[loop(z,size)*size+loop(x,size)]
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    const i=z*size+x,k=i*4
    bytes.set([
      byte(.5+(at(x-1,z)-at(x+1,z))*.39),
      byte(.5+(at(x,z-1)-at(x,z+1))*.39),
      byte(tones[i]),
      byte(.27+.68*heights[i]),
    ],k)
  }
  return bytes
}

let chipMap: T.DataTexture | undefined
function rubberMap() {
  if (chipMap) return chipMap
  const side=256
  chipMap=new T.DataTexture(rubberPixels(side),side,side)
  chipMap.name='Seamless EPDM chips'
  chipMap.wrapS=chipMap.wrapT=T.RepeatWrapping
  chipMap.magFilter=T.LinearFilter
  chipMap.minFilter=T.LinearMipmapLinearFilter
  chipMap.generateMipmaps=true
  chipMap.anisotropy=4
  chipMap.needsUpdate=true
  return chipMap
}

// Preserve the underlying red/green paint and markings. This is one shared
// mipmapped sample, rather than millions of extra pieces of geometry.
export function rubberFinish(material:T.MeshStandardMaterial, field?:Field){
  if(!field) material.roughness=rubberRoughness
  material.metalness=0
  const before=material.onBeforeCompile, key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+'-EPDM-'+(field?'field':'plain')
  material.onBeforeCompile=(shader,renderer)=>{
    before.call(material,shader,renderer)
    shader.uniforms.epdmMap={value:rubberMap()}
    shader.uniforms.epdmMeters={value:rubberTileSize}
    if(field){
      shader.uniforms.epdmBounds={value:new T.Vector4(field.x,field.z,(field.d-field.w)/2,field.w/2-field.lanes*1.12-.32)}
      shader.uniforms.epdmPitch={value:new T.Vector2(field.fw/2,field.fd/2)}
    }
    shader.vertexShader='varying vec3 vEpdm;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vEpdm=(modelMatrix*vec4(position,1.)).xyz;',
    )
    shader.fragmentShader=`
      varying vec3 vEpdm;
      uniform sampler2D epdmMap;
      uniform float epdmMeters;
      ${field?'uniform vec4 epdmBounds; uniform vec2 epdmPitch;':''}
      `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float epdmUse = 1.;
      ${field?`
        vec2 epdmLocal=abs(vEpdm.xz-epdmBounds.xy);
        float epdmRadius=length(vec2(epdmLocal.x,max(0.,epdmLocal.y-epdmBounds.z)));
        float epdmOutside=max(epdmLocal.x-epdmPitch.x,epdmLocal.y-epdmPitch.y);
        epdmUse=smoothstep(-.085,.085,epdmRadius-epdmBounds.w)*smoothstep(-.03,.05,epdmOutside);
      `:''}
      vec4 epdmChip=texture2D(epdmMap,vEpdm.xz/epdmMeters);
      diffuseColor.rgb*=1.+epdmUse*(epdmChip.b-.42)*.67;
      `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.973+epdmChip.a*.025,epdmUse);
      `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=normalize(normal+epdmUse*(mat3(viewMatrix)*vec3(epdmChip.r-.5,0.,epdmChip.g-.5))*1.25);
      `)
  }
}
