import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import test from 'node:test'

// The manifest captures v1.16 face source bytes and the v1.17.0 bytes of
// every non-face primitive. Test exact accessor bytes, not just visual bounds.
const baseline=JSON.parse(readFileSync(new URL('./face-restore-fingerprints.json',import.meta.url),'utf8'))
const size={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4},width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}
const sha=data=>createHash('sha256').update(data).digest('hex')
function asset(name){
  const buffer=readFileSync(new URL('../assets/'+name+'.glb',import.meta.url))
  const head=buffer.readUInt32LE(12),g=JSON.parse(buffer.subarray(20,20+head)),data=buffer.subarray(28+head)
  const view=i=>{const v=g.bufferViews[i],j=v.byteOffset||0;return data.subarray(j,j+v.byteLength)}
  const raw=i=>{const a=g.accessors[i],start=a.byteOffset||0;return view(a.bufferView).subarray(start,start+a.count*size[a.componentType]*width[a.type])}
  function part(name){
    const node=g.nodes.find(n=>n.name===name);assert.ok(node,name)
    const [p]=g.meshes[node.mesh].primitives
    return {...Object.fromEntries(Object.entries(p.attributes).map(([key,i])=>[key,sha(raw(i))])),indices:sha(raw(p.indices)),material:g.materials[p.material]}
  }
  return {part,image:i=>sha(view(g.images[i].bufferView))}
}
for(const name of ['students','wang']){
  test(`${name}: restored published face topology/material and untouched v1.17 model pieces`,()=>{
    const file=asset(name),expected=baseline[name]
    for(const group of ['restored','preserved']) for(const [part,hashes] of Object.entries(expected[group]))assert.deepEqual(file.part(part),hashes,part)
    if(name==='wang'){
      assert.equal(file.image(1),expected.skinImage,'original skin atlas exact bytes')
      assert.equal(file.image(0),expected.hairImage,'current hair atlas exact bytes')
    }
  })
}
