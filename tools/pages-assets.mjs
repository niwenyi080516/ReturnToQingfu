// Pages uses immutable relative asset URLs. Preserve the standalone file:// build.
// Only the full-detail cine-pine is delayed; it never changes the tree's placement.
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {basename,join,extname} from 'node:path'
import {compactGLB,glbParts,makeGlb} from './meshopt.mjs'
// Match the published Linux builds on Windows as well. The OS byte in
// the gzip header is metadata, but changing it invalidates every asset URL.
async function webGLB(source) {
  const bytes=await compactGLB(source)
  if(bytes[0]!==0x1f || bytes[1]!==0x8b || bytes[9]===3) return bytes
  const normalized=Buffer.from(bytes)
  normalized[9]=3
  return normalized
}
export function pineChunks(source){
 const {json:j,bin}=glbParts(source);if(j.nodes.map(x=>x.name).sort().join('/')!=='CinePine_Far/CinePine_Near/CinePine_Trunk'||j.skins||j.animations||j.images||j.accessors.some(a=>a.sparse))return
 const cut=(near)=>{const nodes=j.nodes.filter(n=>!near||n.name==='CinePine_Near').map(n=>({...n})),far=j.nodes.find(n=>n.name==='CinePine_Far').mesh
 if(!near)nodes.find(n=>n.name==='CinePine_Near').mesh=far
 const map=new Map(),am=new Map(),vm=new Map(),meshes=[],accessors=[],bufferViews=[],parts=[];let off=0
 function view(id){if(vm.has(id))return vm.get(id);const v={...j.bufferViews[id]},next=bufferViews.length;vm.set(id,next);const size=(v.byteLength+3)&~3,b=Buffer.alloc(size);bin.copy(b,0,v.byteOffset||0,(v.byteOffset||0)+v.byteLength);v.byteOffset=off;v.buffer=0;parts.push(b);off+=size;bufferViews.push(v);return next}
 function acc(id){if(am.has(id))return am.get(id);const a={...j.accessors[id]},next=accessors.length;am.set(id,next);a.bufferView=view(a.bufferView);accessors.push(a);return next}
 for(const n of nodes){if(!map.has(n.mesh)){const mesh=structuredClone(j.meshes[n.mesh]);for(const p of mesh.primitives){for(const k of Object.keys(p.attributes))p.attributes[k]=acc(p.attributes[k]);if(p.indices!==undefined)p.indices=acc(p.indices)}
 map.set(n.mesh,meshes.length);meshes.push(mesh)}n.mesh=map.get(n.mesh)}
 return makeGlb({...j,nodes,scenes:[{nodes:nodes.map((n,i)=>i)}],scene:0,meshes,accessors,bufferViews,buffers:[{byteLength:off}]},Buffer.concat(parts))}
 return {core:cut(false),close:cut(true)}}
export function pagesPlugin(dir){const records=[]
 async function save(bytes,source,ext=extname(source),phase='startup'){const digest=createHash('sha256').update(bytes).digest('hex'),name=basename(source,extname(source)).replace(/[^A-Za-z0-9_-]/g,'-')+'-'+digest.slice(0,20)+ext;await mkdir(join(dir,'assets'),{recursive:true});await writeFile(join(dir,'assets',name),bytes);records.push({source:basename(source),file:'assets/'+name,bytes:bytes.length,sha256:digest,phase});return './assets/'+name}
 return {records,plugin:{name:'pages-asset-url',setup(build){build.onLoad({filter:/\.(webp|png|glb)$/},async({path})=>{const raw=await readFile(path);if(path.endsWith('.glb')){const pc=basename(path)==='cinematic-pine.glb'&&pineChunks(raw)
 const value=pc?{core:await save(await webGLB(pc.core),'pine-base.glb','.pglb'),close:await save(await webGLB(pc.close),'pine-near.glb','.pglb','near-pine')}:await save(await webGLB(raw),path,'.pglb')
 return {contents:'export default '+JSON.stringify(value),loader:'js'}}return {contents:'export default '+JSON.stringify(await save(raw,path)),loader:'js'}})}}}}
