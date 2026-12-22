// Optional offline asset build. See GREENERY.md for the CC0 originals.
// Node 24, three and sharp. Runtime builds use the committed GLB and maps.
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import * as T from 'three'
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'
const sharp=createRequire(import.meta.url)('sharp')
const source=name=>join(process.argv[2],name)
const byte=x=>Math.max(0,Math.min(255,Math.round(x)))
const webp=(image,name)=>image.webp({quality:90,alphaQuality:95}).toFile('assets/'+name+'.webp')

// These glTF files have one binary buffer of densely packed attributes.
// Read the original UVs and rotations, excluding the catalogue display offsets.
function read(name){
  const d=JSON.parse(readFileSync(source(name+'_1k.gltf'),'utf8'))
  const buf=readFileSync(source(name+'.bin'))
  if(buf.length!==d.buffers[0].byteLength) throw Error(name+' binary size')
  function attr(index){
    const a=d.accessors[index],view=d.bufferViews[a.bufferView]
    const size={VEC3:3,VEC2:2,SCALAR:1}[a.type]
    const Type={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType]
    if(view.byteStride||!size||!Type)throw Error('Unexpected vertex layout')
    return new T.BufferAttribute(new Type(buf.buffer,buf.byteOffset+view.byteOffset+(a.byteOffset??0),a.count*size),size)
  }
  return d.nodes.flatMap(n=>d.meshes[n.mesh].primitives.map(pr=>{
    const g=new T.BufferGeometry()
    g.setIndex(attr(pr.indices))
    for(const [k,v] of Object.entries({POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv'}))
      g.setAttribute(v,attr(pr.attributes[k]))
    if(n.rotation)g.applyQuaternion(new T.Quaternion().fromArray(n.rotation))
    g.computeBoundingBox()
    g.name=n.name
    return g
  }))
}

const batch=new T.Group()
const plain=new T.MeshStandardMaterial({side:T.DoubleSide})
for(const g of [...read('shrub_02'),...read('grass_bermuda_01')]){
  if(!/shrub_02_[bd]$|_(small|medium)_[abce]$/.test(g.name)) continue
  const b=g.boundingBox, size=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3())
  if(g.name.startsWith('shrub')){
    g.translate(-c.x,-b.min.y,-c.z).scale(1.93/size.x,1.22/size.y,1.93/size.z)
    g.translate(0,-.34,0)
  }
  const mesh=new T.Mesh(g,plain)
  mesh.name=g.name
  batch.add(mesh)
}
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer()
    this.onloadend()
  }
}
const binary=await new GLTFExporter().parseAsync(batch,{binary:true})
writeFileSync('assets/understory.glb',new Uint8Array(binary))
for(const [id,name] of [['shrub_02','willow'],['shrub_04','privet'],['grass_bermuda_01','bermuda']]){
  const alpha=await sharp(source(id+'_alpha_1k.png')).greyscale().raw().toBuffer()
  const img=sharp(source(id+'_diff_1k.jpg')).joinChannel(alpha,{raw:{width:1024,height:1024,channels:1}})
  await webp(img,name)
}

// R carries local contrast, G and B encode two signed slopes. A wrapped
// high-pass suppresses the repeating dry patches in the original field.
const s=768, diffuse=await sharp(source('grass_ground_diff_1k.jpg')).greyscale().resize(s).raw().toBuffer()
const at=(x,y)=>diffuse[(y+s)%s*s+(x+s)%s]
const tile=Buffer.alloc(s*s*3)
for(let y=0;y<s;y++)for(let x=0;x<s;x++){
  const i=(y*s+x)*3
  let mean=0
  for(let j=-8;j<=8;j+=4)for(let k=-8;k<=8;k+=4)mean+=at(x+j,y+k)/25
  tile[i]=byte(128+2.8*(at(x,y)-mean))
  tile[i+1]=byte(128+1.8*(at(x-1,y)-at(x+1,y)))
  tile[i+2]=byte(128+1.8*(at(x,y-1)-at(x,y+1)))
}
await webp(sharp(tile,{raw:{width:s,height:s,channels:3}}),'sward')

// Orthographic depth bake of a real crown. Keep the upper branches and the
// open space between leaves. Runtime lighting and species tint are applied
// separately, so the baked spray stays useful in every time of day.
const [branches,leaves]=read('tree_small_02')
const lum=await sharp(source('tree_small_02_leaves_diff_1k.jpg')).greyscale().raw().toBuffer()
const mask=await sharp(source('tree_small_02_leaves_alpha_1k.png')).greyscale().raw().toBuffer()
const n=1536, depth=new Float32Array(n*n).fill(-Infinity), rgba=Buffer.alloc(n*n*4)
for(const g of [branches,leaves]){
  const {position:p,normal:norm,uv}=g.attributes
  const v=new Float32Array(p.count*6)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    v[6*i]=n*(.5+(z-.69)/4.47)
    v[6*i+1]=n*(.5-(y-3.11)/3.48)
    v[6*i+2]=x
    v[6*i+3]=uv.getX(i)*1024
    v[6*i+4]=uv.getY(i)*1024
    v[6*i+5]=Math.abs(.25*norm.getX(i)+.83*norm.getY(i)+.4*norm.getZ(i))
  }
  const index=g.index.array
  for(let k=0;k<index.length;k+=3){
    const a=6*index[k],b=6*index[k+1],c=6*index[k+2]
    const x=v[a],y=v[a+1],bx=v[b]-x,by=v[b+1]-y,cx=v[c]-x,cy=v[c+1]-y
    const det=bx*cy-by*cx
    if(Math.abs(det)<1e-6)continue
    const l=Math.max(0,Math.ceil(x+Math.min(0,bx,cx))),r=Math.min(n-1,x+Math.max(0,bx,cx))
    const t=Math.max(0,Math.ceil(y+Math.min(0,by,cy))),end=Math.min(n-1,y+Math.max(0,by,cy))
    for(let j=t;j<=end;j++)for(let i=l;i<=r;i++){
      const u=((i-x)*cy-(j-y)*cx)/det,w=((j-y)*bx-(i-x)*by)/det,h=1-u-w
      if(h<0||u<0||w<0)continue
      const id=j*n+i, z=h*v[a+2]+u*v[b+2]+w*v[c+2]
      if(depth[id]>=z)continue
      const tx=Math.floor(h*v[a+3]+u*v[b+3]+w*v[c+3])&1023
      const ty=Math.floor(h*v[a+4]+u*v[b+4]+w*v[c+4])&1023
      if(g===leaves&&mask[ty*1024+tx]<128)continue
      depth[id]=z
      const light=h*v[a+5]+u*v[b+5]+w*v[c+5]
      const f=g===leaves?byte(90+lum[ty*1024+tx]*.92+light*52+z*21):90
      rgba[4*id]=f;rgba[4*id+1]=f;rgba[4*id+2]=f;rgba[4*id+3]=255
    }
  }
}
await webp(sharp(rgba,{raw:{width:n,height:n,channels:4}}).resize(768),'canopy')
