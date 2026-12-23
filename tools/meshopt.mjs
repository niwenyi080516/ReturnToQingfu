// Pack unchanged primitive/index order. No normal/position/texture quantization.
// Every encoded view is decoded and byte-compared before writing a production GLB.
import { MeshoptEncoder as enc, MeshoptDecoder as dec } from 'meshoptimizer'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
const align=n=>(n+3)&~3,ext='EXT_meshopt_compression'
export function glbParts(input){const b=Buffer.from(input.buffer,input.byteOffset,input.byteLength),n=b.readUInt32LE(12)
 return {json:JSON.parse(b.toString('utf8',20,20+n)),bin:b.subarray(28+n)}}
export function makeGlb(json,bin){const j=Buffer.from(JSON.stringify(json,(k,v)=>typeof v==='number'&&Object.is(v,-0)?JSON.rawJSON('-0'):v)),jl=align(j.length),bl=align(bin.length),b=Buffer.alloc(28+jl+bl);b.write('glTF');b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8);b.writeUInt32LE(jl,12);b.write('JSON',16);b.fill(32,20,20+jl);j.copy(b,20);b.writeUInt32LE(bl,20+jl);b.writeUInt32LE(0x004e4942,24+jl);bin.copy(b,28+jl);return b}
const cache=new Map()
export async function compactGLB(src){const key=createHash('sha256').update(src).digest('hex');if(cache.has(key))return cache.get(key)
const fallback=gzipSync(src,{level:9}),{json,bin}=glbParts(src);if(json.buffers.length!==1||json.extensionsRequired?.includes(ext))return fallback
await Promise.all([enc.ready,dec.ready]);const output=[],all=json.bufferViews,indices=new Set(json.meshes.flatMap(m=>m.primitives.map(p=>p.indices)).filter(i=>i!==undefined)),wrapped=[]
let off=0,virtual=0;const append=bytes=>{const offset=off;const padded=Buffer.alloc(align(bytes.byteLength));Buffer.from(bytes).copy(padded);off+=padded.byteLength;output.push(padded);return offset}
for(let id=0;id<all.length;id++){const v=all[id],raw=bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength),uses=json.accessors.map((a,i)=>a.bufferView===id?[a,i]:null).filter(Boolean);let ok=false
 if(!v.extensions&&uses.length&&raw.length>=256){const [a,ai]=uses[0],comp=({5120:1,5121:1,5122:2,5123:2,5125:4,5126:4})[a.componentType],dim=({SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16})[a.type],ind=uses.length===1&&indices.has(ai),mode=ind?'INDICES':'ATTRIBUTES',stride=v.byteStride??(comp*dim),count=raw.length/stride
 if(Number.isInteger(count)&&stride>0&&stride<=256&&(ind?(stride===2||stride===4):stride%4===0)){const data=enc.encodeGltfBuffer(raw,count,stride,mode)
 if(data.length<raw.length*.93){const check=Buffer.alloc(raw.length);dec.decodeGltfBuffer(check,count,stride,data,mode);if(!check.equals(raw))throw Error('non-identical Meshopt decoding, view '+id)
 v.extensions={[ext]:{buffer:0,byteOffset:append(data),byteLength:data.length,byteStride:stride,count,mode}};v.buffer=1;v.byteOffset=virtual;virtual+=align(raw.length);ok=true;wrapped.push(id)}}}
 if(!ok){v.buffer=0;v.byteOffset=append(raw)}
}
let result=fallback
if(wrapped.length){json.buffers=[{byteLength:off},{byteLength:virtual,extensions:{[ext]:{fallback:true}}}];json.extensionsUsed=[...new Set([...(json.extensionsUsed??[]),ext])];json.extensionsRequired=[...new Set([...(json.extensionsRequired??[]),ext])];const packed=gzipSync(makeGlb(json,Buffer.concat(output)),{level:9});if(packed.length<fallback.length*.99)result=packed}
cache.set(key,result);return result}
