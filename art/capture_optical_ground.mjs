// Offline-only. Raster horizontal triangles in the actual game geometry with
// their existing UV mapping into low-frequency ground reflectance & elevation.
// Pure Canvas2D + TypedArrays; does not create or render a WebGL scene.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {kitPlugin} from '../bundle.mjs'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {deflateSync} from 'node:zlib'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
const src=`
import * as T from 'three'
import {campus} from './src/world.ts'
import {loadStudents,loadCourt} from './src/court-kit.ts'
import {inscriptionsReady} from './src/inscriptions.ts'
import {surface,yardGrade} from './src/layout.ts'
await Promise.all([loadStudents(),loadCourt(),inscriptionsReady])
const scene=new T.Scene();campus(scene);scene.updateMatrixWorld(true)
const N=512,spacing=576/N,sizes=N*N,H=new Float32Array(sizes),elev=new Float32Array(sizes),rgb=new Float32Array(sizes*3),covered=new Uint8Array(sizes)
const xw=i=>-326+(i+.5)*spacing,zw=j=>-288+(j+.5)*spacing
for(let j=0;j<N;j++)for(let i=0;i<N;i++){
 const k=j*N+i,x=xw(i),z=zw(j),y=yardGrade(x,z),mat=surface(x,z,y);H[k]=y-1.0;elev[k]=y
 const C=mat==='柏油路'?[.078,.08,.085]:mat==='跑道'?[.084,.18,.153]:mat==='草地'?[.144,.217,.071]:[.34,.31,.266]
 rgb.set(C,k*3)
}
const invSRGB=Array.from({length:256},(_,i)=>T.ColorManagement.toWorkingColorSpace(new T.Color(i/255,0,0),T.SRGBColorSpace).r)
const uv=new T.Vector2(),stripe=new Map(),scale=T.Vector3.prototype
function pic(tex){
 if(!tex?.image)return null;if(stripe.has(tex))return stripe.get(tex)
 const im=tex.image
 let v;try{const cn=document.createElement('canvas');cn.width=Math.min(256,im.width);cn.height=Math.min(256,im.height)
 const ctx=cn.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,cn.width,cn.height);v=ctx.getImageData(0,0,cn.width,cn.height)}catch{v=null}
 tex.updateMatrix();stripe.set(tex,v);return v
}
let tris=0
scene.traverse(o=>{
 const kind=o.material?.userData?.opticsGround
 if(!o.isMesh||o.isInstancedMesh||!['stone','tile','brick','track','grass','road'].includes(kind))return
 const geom=o.geometry,pos=geom.getAttribute('position'),coord=geom.getAttribute('uv'),ix=geom.index
 const m=o.material,tex=m.map,im=pic(tex),vs=[new T.Vector3(),new T.Vector3(),new T.Vector3()]
 for(let n=0;n<(ix?.count??pos.count);n+=3){
  const ids=[0,1,2].map(s=>ix?ix.getX(n+s):n+s)
  vs.forEach((v,h)=>v.fromBufferAttribute(pos,ids[h]).applyMatrix4(o.matrixWorld));const [a,b,c]=vs
  const ux=b.x-a.x,uz=b.z-a.z,vx=c.x-a.x,vz=c.z-a.z,det=ux*vz-uz*vx
  if(det>=-.004||Math.max(a.y,b.y,c.y)>5.5||Math.min(a.y,b.y,c.y)<-7)continue
  tris++
  const X0=Math.max(0,Math.ceil((Math.min(a.x,b.x,c.x)+326)/spacing-.5)),X1=Math.min(N-1,Math.floor((Math.max(a.x,b.x,c.x)+326)/spacing-.5))
  const Z0=Math.max(0,Math.ceil((Math.min(a.z,b.z,c.z)+288)/spacing-.5)),Z1=Math.min(N-1,Math.floor((Math.max(a.z,b.z,c.z)+288)/spacing-.5))
  for(let j=Z0;j<=Z1;j++)for(let i=X0;i<=X1;i++){
   const x=xw(i)-a.x,z=zw(j)-a.z,u=(x*vz-z*vx)/det,v=(ux*z-uz*x)/det
   if(u<0||v<0||u+v>1)continue
   const k=j*N+i,y=a.y+u*(b.y-a.y)+v*(c.y-a.y);if(y<H[k]-.0008||y>elev[k]+.55)continue
   H[k]=y;covered[k]=1
   let px=-1
   if(tex&&im&&coord){
    uv.set((1-u-v)*coord.getX(ids[0])+u*coord.getX(ids[1])+v*coord.getX(ids[2]),(1-u-v)*coord.getY(ids[0])+u*coord.getY(ids[1])+v*coord.getY(ids[2]))
    tex.transformUv(uv);px=4*(Math.min(im.height-1,Math.floor(im.height*uv.y))*im.width+Math.min(im.width-1,Math.floor(im.width*uv.x)))
   }
   for(let c=0;c<3;c++){const l=[m.color.r,m.color.g,m.color.b][c],q=px>=0?im.data[px+c]:255
    rgb[3*k+c]=l*(tex?.colorSpace===T.SRGBColorSpace?invSRGB[q]:q/255)}
  }
 }
})
const n=256,out=new Uint8Array(n*n*4)
for(let j=0;j<n;j++)for(let i=0;i<n;i++){
 const k=j*n+i,ids=[2*j*N+2*i,2*j*N+2*i+1,(2*j+1)*N+2*i,(2*j+1)*N+2*i+1]
 for(let c=0;c<3;c++)out[4*k+c]=Math.round(255*Math.sqrt(Math.min(1,ids.reduce((s,id)=>s+rgb[3*id+c],0)/4)))
 out[4*k+3]=Math.round(255*Math.max(0,Math.min(1,(6+ids.reduce((s,id)=>s+(covered[id]?H[id]:elev[id]),0)/4)/24)))
}
let data='';for(let i=0;i<out.length;i+=16000)data+=String.fromCharCode(...out.subarray(i,i+16000))
window.done={data:btoa(data),coverage:covered.reduce((a,b)=>a+b,0),total:covered.length,triangles:tris}`
const temp=mkdtempSync(join(tmpdir(),'qfl-ground-'))
const tag={name:'tag-existing-ground',setup(b){b.onLoad({filter:/src\/surfaces\.ts$/},async a=>{
 let s=readFileSync(a.path,'utf8').replace('  const surface = {','  material.userData.opticsGround=kind\n  const surface = {')
 return {contents:s,loader:'ts',resolveDir:resolve('src')}
})}}
const js=await build({stdin:{contents:src,resolveDir:process.cwd(),loader:'ts'},format:'esm',bundle:true,write:false,minify:true,plugins:[tag,kitPlugin]})
writeFileSync(join(temp,'index.html'),'<script type=module>'+js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>')
const b=await chromium.launch({executablePath:process.env.QINGFU_CHROMIUM,args:['--no-sandbox','--disable-gpu']})
try{const p=await b.newPage();p.on('pageerror',e=>console.error(e.message));await p.goto(pathToFileURL(join(temp,'index.html')).href)
 await p.waitForFunction(()=>window.done,undefined,{timeout:180000});const {data,...stats}=await p.evaluate(()=>window.done)
 if(stats.coverage<100000||stats.triangles<1000)throw Error('Incomplete near-ground capture: '+JSON.stringify(stats))
 writeFileSync('art/ground-reflectance.deflate',deflateSync(Buffer.from(data,'base64'),{level:9}));console.log(stats)
}finally{await b.close();rmSync(temp,{recursive:true,force:true})}
