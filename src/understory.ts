import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

type PlantKit = {
  shrubs:T.BufferGeometry[]
  grass:T.BufferGeometry[]
  willow:T.Texture
  privet:T.Texture
  bermuda:T.Texture
  canopy:T.Texture
}
export let understory:PlantKit|undefined

export function registerUnderstory(group:T.Group,willow:T.Texture,privet:T.Texture,bermuda:T.Texture,canopy:T.Texture){
  const read=(name:string)=>{
    const obj=group.getObjectByName(name)
    if(!(obj instanceof T.Mesh)||!obj.geometry.hasAttribute('uv'))throw Error('Missing '+name)
    return obj.geometry as T.BufferGeometry
  }
  for(const tex of [willow,privet,bermuda,canopy]){
    tex.colorSpace=T.SRGBColorSpace
    tex.anisotropy=4
    tex.flipY=tex===canopy
  }
  const shrubs=['b','d'].map(k=>read('shrub_02_'+k))
  const grass=['small','medium'].flatMap(size=>['a','b','c','e'].map(k=>read('grass_bermuda_01_'+size+'_'+k)))
  understory={shrubs,grass,willow,privet,bermuda,canopy}
}

// UV windows on the Shrub 04 atlas. Each shoot opens from a common bud.
// Two whorls of folded leaves overlap a darker, more tightly clipped interior.
const blades=[
  [.04,.080,.25,.34],[.456,.033,.63,.40],[.225,.634,.348,.93],
  [.366,.687,.498,.92],[.536,.664,.65,.90],[.58,.376,.702,.59],
]
export function clippedShrub(count=116){
  const pos:number[]=[],colors:number[]=[],uv:number[]=[],indices:number[]=[]
  let seed=359
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const n=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),bud=new T.Vector3()
  const along=new T.Vector3(),side=new T.Vector3(),point=new T.Vector3()
  for(let i=0;i<count;i++){
    const phi=i*2.39996,ny=(i+.5)/count*1.42-.42,rr=Math.sqrt(1-ny*ny)
    n.set(Math.cos(phi)*rr,ny,Math.sin(phi)*rr)
    u.set(-Math.sin(phi),0,Math.cos(phi))
    v.crossVectors(n,u)
    const radius=.644+.098*rnd()+.043*Math.sin(phi*4)
    bud.copy(n).multiplyScalar(radius)
    bud.y=.041+ny*radius*.87
    // Sample the woody strip on the right of the atlas for tapered twigs.
    const root=pos.length/3
    for(const h of [0,.64,1])for(const sign of [-1,1]){
      point.copy(bud).multiplyScalar(h).addScaledVector(u,sign*(.016-.010*h))
      point.y-=.36*(1-h)
      pos.push(point.x,point.y,point.z)
      colors.push(.49,.39,.31)
      uv.push(.87+sign*.027,.84-h*.73)
    }
    for(const a of [root,root+2])indices.push(a,a+1,a+2,a+2,a+1,a+3)
    for(let k=0;k<7;k++){
      const angle=k*2.4+phi+.31*rnd(),ca=Math.cos(angle),sa=Math.sin(angle)
      along.copy(u).multiplyScalar(ca).addScaledVector(v,sa)
      side.copy(u).multiplyScalar(-sa).addScaledVector(v,ca)
      const [l,t,r,b]=blades[Math.floor(rnd()*blades.length)]
      const len=(count<100 ? .255 : .21)+.121*rnd(),width=len*(.215+.058*rnd())
      const lift=k<5?.10+.075*rnd():.19+.084*rnd(),start=pos.length/3
      const tint=(.8+.39*rnd())*(.76+.4*ny)
      for(const row of [0,.52,1])for(const col of [-1,0,1]){
        point.copy(bud).addScaledVector(along,len*row*(k<5?1:.52))
          .addScaledVector(side,width*col).addScaledVector(n,lift*row+row*(1-row)*.235-Math.abs(col)*.038)
        point.y+=.038*row
        pos.push(point.x,Math.max(-.36,point.y),point.z)
        uv.push(l+(r-l)*(col+1)*.5,b+(t-b)*row)
        const light=tint*(.35+.74*row)*(col===0?1.14:.96)
        colors.push(light*.61,light*.94,light*1.04)
      }
      for(const j of [0,1,3,4]){
        const a=start+j
        indices.push(a,a+1,a+3,a+3,a+1,a+4)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function shrubMaterial(map:T.Texture,clipped:boolean){
  const m=new T.MeshStandardMaterial({name:clipped?'Clipped broadleaf':'Willow leaf shrub',
    map,side:T.DoubleSide,vertexColors:clipped,roughness:.88,alphaTest:.4,alphaToCoverage:true})
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vShoot;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
      vShoot=mat3(instanceMatrix)*position;`)
    shader.fragmentShader='varying vec3 vShoot;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      vec3 skyN=mat3(viewMatrix)*normalize(vShoot+vec3(.001,.37,.001));
      normal=normalize(normal*.62+skyN*.69);
      diffuseColor.rgb*=mix(vec3(.40,.52,.46),vec3(1.22,1.20,1.07),smoothstep(-.22,.42,vShoot.y));`)
  }
  return m
}

// Each variant is planted as one clump, using the eight original Bermuda
// growth habits. Root-space coordinates are reused on either side of a slope.
export function bermudaClump(kit:PlantKit,index:number){
  const stems:T.BufferGeometry[]=[]
  for(let i=0;i<7;i++){
    const a=i*2.39996+index*.91, r=.12*Math.sqrt(i/6)
    const stem=kit.grass[(3*i+index)%kit.grass.length].clone()
    stem.scale(1.96,2.16+.4*Math.sin(i),1.96).rotateY(a)
      .translate(r*Math.cos(a),-.004,r*Math.sin(a))
    stems.push(stem)
  }
  return mergeGeometries(stems)
}
