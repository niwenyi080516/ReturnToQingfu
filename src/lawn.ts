import {fieldBotany} from './field-botany.ts'
import * as T from 'three'
import { plantGeometry } from './planting.ts'

type Rect = {l: number; r: number; n: number; s: number}
type Root = {x:number;z:number}

// Encode distances to planted trees on the same 640 m grid as siteLight.
// Interpolate squared distances and compensate the sub-texel bias in the
// shader. This leaves round, clean soil collars even on sloping lawns.
export function collarMap(roots:Root[]){
  const size=1024,step=640/size
  const data=new Uint8Array(size*size).fill(255)
  for(const root of roots){
    const cx=(root.x+336)/step-.5,cz=(root.z+320)/step-.5
    for(let z=Math.ceil(cz-3);z<=cz+3;z++)for(let x=Math.ceil(cx-3);x<=cx+3;x++){
      if(x<0||x>=size||z<0||z>=size)continue
      const d2=((x-cx)**2+(z-cz)**2)*step*step
      const i=z*size+x
      data[i]=Math.min(data[i],Math.round(d2*64))
    }
  }
  const map=new T.DataTexture(data,size,size,T.RedFormat)
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}
type Sample = {x: number; y: number; z: number; width: number; depth: number; height: number; variant: number; yaw: number; dx:number; dz:number}
const tile = .64
export const openStep = .87
export const openScale = (openStep + .018) / tile
export function lawnRadius(quality: number) {
  return [11, 15, 19][quality]
}

export function lawnSamples({l,r,n,s}: Rect, grade:(x:number,z:number)=>number): Sample[] {
  const border = .095
  const w = r-l-2*border, d = s-n-2*border
  if (w < .22 || d < .22) return []
  const cols = Math.ceil(w/tile), rows = Math.ceil(d/tile)
  const width=w/cols, depth=d/rows
  const samples: Sample[] = []
  const fract=(n:number)=>n-Math.floor(n)
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const x=l+border+(i+.5)*width, z=n+border+(j+.5)*depth
    const a=fract(Math.sin(x*74.13+z*27.7)*19021.29)
    // A half-turn preserves unequal tile dimensions at narrow verges.
    const y=grade(x,z)-.009
    const dx=(grade(x+.10,z)-grade(x-.10,z))/.20
    const dz=(grade(x,z+.10)-grade(x,z-.10))/.20
    samples.push({ x, y, z, dx, dz, width:width/tile, depth:depth/tile, height:.78+a*.44,
      variant:a<.5?0:1, yaw:a<.29?0:Math.PI })
  }
  return samples
}

export function lawnKit() {
  const blades=[fieldBotany('LawnN0')??plantGeometry('Lawn0'),fieldBotany('LawnN1')??plantGeometry('Lawn1')]
  const mid=[fieldBotany('LawnM0')??plantGeometry('LawnMid0'),fieldBotany('LawnM1')??plantGeometry('LawnMid1')]
  const stats={beds:0,north:0,south:0,openNorth:0,openSouth:0}
  const groups=new Map<string,Sample[]>()
  type Batch = { mesh:T.InstancedMesh; variant:number; close:boolean }
  const batches = new Map<string,Batch[]>()
  const parent = new T.Group()
  parent.name = 'Campus lawn'
  const active = new Set<Batch>(), next = new Set<Batch>()
  const lastEye = new T.Vector3(Infinity, Infinity, Infinity)
  let lastQuality = -1
  const cell = 4
  const gust={value:0}, reach={value:24}
  function cover(rect: Rect, y: (x:number,z:number)=>number) {
    if (!blades[0]||!blades[1]) return
    const tiles=lawnSamples(rect,y)
    if (!tiles.length) return
    stats.beds++
    for(const s of tiles) put(s)
  }
  function put(s:Sample) {
    const key=[Math.floor(s.x/cell),Math.floor(s.z/cell),s.variant].join('/')
    if(!groups.has(key))groups.set(key,[])
    groups.get(key)!.push(s)
    if(s.z<0)stats.north++
    else stats.south++
  }
  function coverExposed(rect:Rect,grade:(x:number,z:number)=>number,clear:(x:number,z:number)=>boolean) {
    if (!blades[0]||!blades[1]) return
    const step=openStep, margin=.55
    for(let x=rect.l+.65;x<rect.r-.65;x+=step)for(let z=rect.n+.65;z<rect.s-.65;z+=step){
      // With a full-cell margin the blades cannot grow through a street, hard
      // court or doorstep even when the wind nudges them past their pivots.
      if(!clear(x,z)||!clear(x-margin,z-margin)||!clear(x+margin,z-margin)||
        !clear(x-margin,z+margin)||!clear(x+margin,z+margin))continue
      const a=.5+.5*Math.sin(x*17.71+z*.93)
      put({x,y:grade(x,z)-.012,z,width:openScale,height:.77+.39*a,depth:openScale,
        variant:a<.5?0:1,yaw:a<.29?0:Math.PI,
        dx:(grade(x+.10,z)-grade(x-.10,z))/.2,dz:(grade(x,z+.10)-grade(x,z-.10))/.2})
      if(z<0)stats.openNorth++
      else stats.openSouth++
    }
  }
  function mount(scene:T.Scene,editable:boolean,atlas?:T.Texture,roots:Root[]=[]) {
    scene.add(parent)
    const material=editable
      ? new T.MeshStandardMaterial({name:'Lawn blades', vertexColors:true, side:T.DoubleSide, roughness:.94})
      : new T.MeshLambertMaterial({name:'Lawn blades', vertexColors:true, side:T.DoubleSide})
    const collars=editable ? null : collarMap(roots)
    if (!editable) material.onBeforeCompile=shader=>{
      shader.uniforms.lawnClock=gust
      shader.uniforms.lawnReach=reach
      shader.uniforms.lawnLight={value:atlas}
      shader.uniforms.collars={value:collars}
      const varyings='varying float grassHeight, grassPatch, grassShade;\n'
      shader.vertexShader=varyings+'uniform sampler2D lawnLight,collars; uniform float lawnClock,lawnReach;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 grassOrigin=(modelMatrix*instanceMatrix[3]).xyz;
        float weight=1.0-smoothstep(lawnReach*.73,lawnReach,distance(grassOrigin,cameraPosition));
        grassHeight=clamp(transformed.y*13.,0.,1.);
        vec2 bladeSite=(instanceMatrix*vec4(position,1.)).xz;
        vec2 lawnUv=(bladeSite+vec2(336.,320.))/640.;
        vec2 f=fract(lawnUv*1024.-.5);
        float d2=texture2D(collars,lawnUv).r*(255./64.)-dot(f,1.-f)*.625*.625;
        weight*=smoothstep(.77*.77,.87*.87,d2);
        grassShade=1.-.86*texture2D(lawnLight,lawnUv).r;
        grassPatch=.5+.5*sin(bladeSite.x*.69+sin(bladeSite.y*.72)*1.4+bladeSite.y*.31);
        float wave=sin(grassOrigin.x*.64+grassOrigin.z*.38+lawnClock*1.7)
                  +.32*sin(grassOrigin.z*1.81-grassOrigin.x*.7+lawnClock*2.6);
        transformed.x+=wave*transformed.y*.16*weight;
        transformed.z+=.071*sin(grassOrigin.z*.41+lawnClock*1.21)*transformed.y*weight;
        transformed.y=transformed.y*weight-(1.0-weight)*.011;`,
      )
      // Thin, translucent leaves receive light on both sides. Redirect a
      // portion of the diffuse normal upward rather than turning away-facing
      // ground cover black or making it self-lit at night.
      shader.fragmentShader=varyings+shader.fragmentShader.replace('#include <color_fragment>',
        `#include <color_fragment>
          float tip=smoothstep(.05,.82,grassHeight);
          diffuseColor.rgb*=mix(vec3(.61,.75,.68),vec3(1.03,1.06,.92),tip)*grassShade;
          diffuseColor.rgb*=mix(vec3(.87,.94,1.00),vec3(1.12,1.02,.90),grassPatch);
        `).replace('#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         normal=normalize(normal*.44+mat3(viewMatrix)*vec3(0.,.87,0.));`)
    }
    const o=new T.Object3D(), up=new T.Vector3(0,1,0), normal=new T.Vector3(), rotation=new T.Quaternion()
    for(const [key, tiles] of groups) {
      const mesh=new T.InstancedMesh(blades[tiles[0].variant]!,material,tiles.length)
      mesh.name='Lawn_'+key.replaceAll('/','_')
      tiles.forEach(({x,y,z,width,height,depth,yaw,dx,dz},i)=>{
        o.position.set(x,y,z)
        normal.set(-dx,1,-dz).normalize()
        o.quaternion.setFromUnitVectors(up,normal).multiply(rotation.setFromAxisAngle(up,yaw))
        o.scale.set(width,height,depth)
        o.updateMatrix()
        mesh.setMatrixAt(i,o.matrix)
      })
      mesh.computeBoundingSphere()
      mesh.receiveShadow=true
      mesh.matrixAutoUpdate=false
      if (editable) parent.add(mesh)
      else {
        const coords=key.slice(0,key.lastIndexOf('/'))
        const list=batches.get(coords) ?? []
        list.push({mesh,variant:tiles[0].variant,close:true})
        batches.set(coords,list)
      }
    }
    scene.userData.lawnGeometry=stats
    groups.clear()
  }
  function animate(t:number, eye:T.Vector3, quality:number) {
    gust.value=t
    if (lastQuality === quality && lastEye.distanceToSquared(eye) < .32 ** 2) return
    lastEye.copy(eye)
    lastQuality=quality
    reach.value=lawnRadius(quality)
    const near=[4.5,6.1,7.4][quality]
    const radius=reach.value+1
    next.clear()
    if (eye.y < 65) for(let x=Math.floor((eye.x-radius)/cell);x<=Math.floor((eye.x+radius)/cell);x++)
      for(let z=Math.floor((eye.z-radius)/cell);z<=Math.floor((eye.z+radius)/cell);z++) {
        for(const batch of batches.get(x+'/'+z) ?? []) {
          const {mesh,variant}=batch
          const bound=mesh.boundingSphere!
          const d2=bound.center.distanceToSquared(eye)
          if(d2>(radius+bound.radius)**2) continue
          next.add(batch)
          const threshold=near+(batch.close?.62:-.62)
          const close=d2<threshold**2
          if(batch.close!==close && mid[variant]) {
            batch.close=close
            mesh.geometry=(close?blades:mid)[variant]!
          }
          if(!active.has(batch)) parent.add(mesh)
        }
      }
    for(const batch of active) if(!next.has(batch)) parent.remove(batch.mesh)
    active.clear()
    for(const batch of next) active.add(batch)
  }
  return {cover,coverExposed,mount,animate}
}
