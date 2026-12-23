import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {compactGLB,glbParts} from '../tools/meshopt.mjs'
import {MeshoptDecoder} from 'meshoptimizer'
test('every view in a packed Blender student including skin and face decodes to unchanged bytes',async()=>{
const original=readFileSync(new URL('../assets/students.glb',import.meta.url)),a=glbParts(original),packed=await compactGLB(original),b=glbParts(gunzipSync(packed));await MeshoptDecoder.ready
assert.ok(packed.length<gzipSync(original,{level:9}).length)
for(let i=0;i<a.json.bufferViews.length;i++){const v=a.json.bufferViews[i],w=b.json.bufferViews[i],x=w.extensions?.EXT_meshopt_compression,src=a.bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength)
const restored=x?await MeshoptDecoder.decodeGltfBufferAsync(x.count,x.byteStride,b.bin.subarray(x.byteOffset,x.byteOffset+x.byteLength),x.mode):b.bin.subarray(w.byteOffset,w.byteOffset+w.byteLength)
assert(Buffer.from(restored).equals(src),'view '+i)}
assert.deepEqual(b.json.accessors,a.json.accessors);assert.deepEqual(b.json.skins,a.json.skins);assert.deepEqual(b.json.meshes,a.json.meshes)
})
