import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

type PinePart=T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
let pine: {trunk:PinePart,near:PinePart,far:PinePart}|undefined
let nearLoad:(()=>Promise<T.Group>)|undefined
export function deferPineDetail(f:()=>Promise<T.Group>){nearLoad=f}
function requestHighPine(){
  const loader=nearLoad;if(!loader)return;nearLoad=undefined
  void loader().then(scene=>{const m=scene.getObjectByName('CinePine_Near')
    if(pine&&m instanceof T.Mesh&&m.geometry.hasAttribute('normal')&&m.geometry.hasAttribute('color'))pine.near.geometry=m.geometry
  }).catch(err=>console.warn('保留雪松中景',err))
}
export function registerPine(source:T.Group){
  function get(name:string){
    const p=source.getObjectByName(name)
    if(!(p instanceof T.Mesh)||!p.geometry.hasAttribute('color')||!p.geometry.hasAttribute('normal'))throw Error('Missing pine mesh '+name)
    return p as PinePart
  }
  pine={trunk:get('CinePine_Trunk'),near:get('CinePine_Near'),far:get('CinePine_Far')}
  // Needles are a diffuse dielectric with a low specular response and
  // transmitted sunlight approximated by mild vertex-color irradiance.
  for(const part of [pine.near,pine.far]){
    const m=part.material
    m.side=T.DoubleSide;m.roughness=.79;m.metalness=0;m.envMapIntensity=.7
  }
}

export function cinematicPines(scene:T.Scene,editable:boolean){
  const instances:{root:T.Group,leaves:PinePart}[]=[]
  function place(x:number,y:number,z:number,h:number){
    if(!pine)return false
    const root=new T.Group()
    root.name='雪松 · 独立针叶与枝干'
    root.position.set(x,y,z);root.scale.setScalar(h)
    root.rotation.y=x*1.19+z*.76
    const trunk=new T.Mesh(pine.trunk.geometry,pine.trunk.material)
    const leaves=new T.Mesh((editable?pine.near:pine.far).geometry,pine.near.material)
    for(const m of [trunk,leaves]){m.castShadow=m.receiveShadow=true;root.add(m)}
    scene.add(root)
    instances.push({root,leaves})
    scene.userData.cinematicPines=instances.length
    return true
  }
  function update(eye:T.Vector3,quality:number){
    if(!pine||editable)return
    for(const {root,leaves}of instances){
      const dist=root.position.distanceTo(eye)
      const high=quality>0&&dist<[0,20,38][quality];if(high&&nearLoad)requestHighPine()
      const geometry=high?pine.near.geometry:pine.far.geometry
      if(leaves.geometry!==geometry)leaves.geometry=geometry
    }
  }
  return {place,update}
}

// Shape of the familiar motto stone: preserve the surveyed silhouette and
// collision bounds, but sculpt a continuous rounded mineral surface.
const silhouette=[[-5.7,0],[-5.2,1.21],[-4.73,1.82],[-.62,2.52],[3.42,2.27],[5.01,1.82],[5.65,.18],[5.2,0]]
const center=new T.Vector2(-.04,1.02)
export function stoneFace(x:number,y:number){
  // Engraving face remains much smoother than the natural fieldstone margins.
  const edge=T.MathUtils.smoothstep(Math.abs(x),3.8,5.8)+T.MathUtils.smoothstep(y,1.8,2.7)
  return 1.746+(0.017+edge*.027)*Math.sin(x*1.53+y*2.6)+edge*.021*Math.sin(x*3.78-y*3.2)
}
export const stoneCanvas={left:-5.95,right:5.95,bottom:-.21,top:2.83}
export function mottoGeometry(){
  const ring:T.Vector2[]=[]
  for(let i=0;i<silhouette.length;i++){
    const a=silhouette[i],b=silhouette[(i+1)%silhouette.length]
    const count=Math.max(4,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.21))
    for(let j=0;j<count;j++){
      const t=j/count,x=T.MathUtils.lerp(a[0],b[0],t),y=T.MathUtils.lerp(a[1],b[1],t)
      const ripple=(.026*Math.sin((i*29+j)*2.39996)+.018*Math.sin(j*1.13+i)) * Math.sin(Math.PI*t)
      ring.push(new T.Vector2(x+ripple*(x-center.x)*.18,y+ripple*(y-center.y)*.8))
    }
  }
  const N=ring.length,geometry=(rows:{scale:number,z:number,front?:boolean}[],capFront:boolean)=>{
    const p:number[]=[],uv:number[]=[],idx:number[]=[]
    for(const [row,{scale,z,front}]of rows.entries()){
      for(const [i,v]of ring.entries()){
        const x=center.x+(v.x-center.x)*scale,y=center.y+(v.y-center.y)*scale
        const lift=front?stoneFace(x,y):z+.034*Math.sin(i*1.53+row*2.11)+.026*Math.cos(i*.41+row)
        p.push(x,y,lift)
        uv.push((x-stoneCanvas.left)/(stoneCanvas.right-stoneCanvas.left),(y-stoneCanvas.bottom)/(stoneCanvas.top-stoneCanvas.bottom))
      }
      if(row>0)for(let i=0;i<N;i++){
        const a=(row-1)*N+i,b=(row-1)*N+(i+1)%N,c=row*N+i,d=row*N+(i+1)%N
        idx.push(a,b,c,b,d,c)
      }
    }
    if(capFront){
      const top=p.length/3;p.push(center.x,center.y,stoneFace(center.x,center.y))
      uv.push((center.x-stoneCanvas.left)/(stoneCanvas.right-stoneCanvas.left),(center.y-stoneCanvas.bottom)/(stoneCanvas.top-stoneCanvas.bottom))
      for(let i=0;i<N;i++)idx.push(top,(i+1)%N,i)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx)
    // The input outline is clockwise in XY. Explicitly orient toward the
    // player side on the engraved front, then outward along the deep edge.
    g.computeVertexNormals()
    return g
  }
  const face=geometry([.08,.24,.45,.67,.87,.96].map(scale=>({scale,z:0,front:true})),true)
  // Reverse individual triangles if the clockwise face normals face inward.
  if(face.getAttribute('normal').getZ(0)<0){
    const i=face.index!
    for(let j=0;j<i.count;j+=3){const a=i.getX(j);i.setX(j,i.getX(j+1));i.setX(j+1,a)}
    face.computeVertexNormals()
  }
  const edge=geometry([{scale:.96,z:1.74,front:true},{scale:1.02,z:1.49},{scale:1.025,z:1.16},
    {scale:.99,z:.53},{scale:.945,z:.14},{scale:.89,z:-.065},{scale:.03,z:-.085}],false)
  // The edge is rendered on both sides; stone is opaque with no alpha surface.
  return {face,edge}
}

// Deterministic multiscale mineral atlas, metres not arbitrary per-object noise.
// Quartz flecks, feldspar clusters, dark mica and tiny fissures remain in the
// same place across albedo, roughness and relief maps. Text is baked directly
// onto the sculpted front so it receives the same physically-based light.
export function stoneTextures(inscription:CanvasImageSource){
  const W=2048,H=512
  const make=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c}
  const color=make(),height=make(),rough=make()
  const c=color.getContext('2d')!,b=height.getContext('2d')!,r=rough.getContext('2d')!
  let seed=7907
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  c.fillStyle='#c4b9a7';c.fillRect(0,0,W,H)
  b.fillStyle='#989898';b.fillRect(0,0,W,H)
  r.fillStyle='#d0d0d0';r.fillRect(0,0,W,H)
  for(let i=0;i<440;i++){
    const x=rand()*W,y=rand()*H,a=12+rand()*47,grain=rand()
    const g=c.createRadialGradient(x,y,0,x,y,a)
    g.addColorStop(0,grain>.5?'#e4d9c077':'#8c75644e');g.addColorStop(1,'#b2a79900')
    c.fillStyle=g;c.fillRect(x-a,y-a,a*2,a*2)
  }
  for(let i=0;i<94000;i++){
    const x=rand()*W,y=rand()*H,a=.7+rand()*3.2,h=.5+rand()*1.8,k=rand()
    c.fillStyle=k<.12?'#5c514bb0':k<.61?'#a0978838':'#f1ead15a'
    c.fillRect(x,y,a,h)
    b.fillStyle=k<.12?'#55555567':k<.61?'#75757546':'#d4d4d481'
    b.fillRect(x,y,a,h)
    r.fillStyle=k<.12?'#a9a9a984':k<.61?'#e1e1e14a':'#bdbdbd5a'
    r.fillRect(x,y,a,h)
  }
  for(let i=0;i<44;i++){
    const x=rand()*W,y=rand()*H,span=8+rand()*85
    for(const [target,style] of [[c,'#75604b26'],[b,'#6666664d']] as const){
      target.strokeStyle=style;target.lineWidth=.7+rand()*1.5
      target.beginPath();target.moveTo(x,y);target.lineTo(x+span*.32,y-8);target.lineTo(x+span*.63,y+6);target.lineTo(x+span,y+12);target.stroke()
    }
  }
  const plain=color.cloneNode() as HTMLCanvasElement;plain.width=W;plain.height=H;plain.getContext('2d')!.drawImage(color,0,0)
  const {left,right,bottom,top}=stoneCanvas
  const x=(-5.075-left)/(right-left)*W, y=(top-2.02)/(top-bottom)*H, w=10.15/(right-left)*W,h=1.76/(top-bottom)*H
  c.drawImage(inscription,x,y,w,h)
  // The same ink shapes enter the height channel at a small depth to suggest
  // actual carved brush strokes without adding millions of text vertices.
  b.globalAlpha=.66;b.drawImage(inscription,x,y,w,h);b.globalAlpha=1
  const texture=(canvas:HTMLCanvasElement,linear=false)=>{
    const t=new T.CanvasTexture(canvas);t.colorSpace=linear?T.NoColorSpace:T.SRGBColorSpace;t.anisotropy=8;return t
  }
  return {color:texture(color),edge:texture(plain),bump:texture(height,true),rough:texture(rough,true)}
}
