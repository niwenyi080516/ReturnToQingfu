import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { glazing, siteLight } from '../src/surfaces.ts'
import { southCourt } from '../src/layout.ts'

test('a window has one stable seed and physical dimensions on either side of a corner', () => {
  const front = new T.BoxGeometry(3, 2, 0.04).translate(10, 3, -40)
  const side = new T.BoxGeometry(0.04, 2, 3).translate(12, 3, -42)
  const duplicate = front.clone()
  glazing(new T.MeshStandardMaterial(), [front, side, duplicate], { value: 1 })
  const id = (g) => g.getAttribute('bay').getZ(0)
  assert.equal(id(front), id(duplicate))
  assert.notEqual(id(front), id(side))
  for (const g of [front, side]) {
    const data = g.getAttribute('bay')
    assert.equal(data.count, g.getAttribute('position').count)
    for (let i = 0; i < data.count; i++) {
      assert.equal(data.getX(i), 3)
      assert.equal(data.getY(i), 2)
      assert.equal(data.getZ(i), id(g))
    }
  }
})

test('the south court stays lit while fixtures on either grade cast contact shadows', () => {
  const platform = { x: 0, z: 113, w: 80, d: 24, bottom: -southCourt.height, top: 0 }
  const blocks = [
    platform,
    ...[113, 157].map((z) => {
      const bottom = z === 113 ? 0 : -southCourt.height
      return { x: 10, z, w: 2, d: 2, bottom, top: bottom + 1 }
    }),
  ]
  const { data, width } = siteLight(blocks, [[0, 113]]).image
  const read = (x, z, c) =>
    data[2 * (Math.floor(((x + 336) * width) / 640) + width * Math.floor(((z + 320) * width) / 640)) + c]
  assert.equal(read(0, 113, 0), 0)
  assert(read(0, 113, 1) > 200)
  assert(read(10, 113, 0) > 100)
  assert.equal(read(10, 113, 0), read(10, 157, 0))
})

test('packed Blender finish tile is true RGB data and remains shared by facade families', async () => {
  const {readFileSync}=await import('node:fs')
  const {installFinishTile,stoneFinish,classrooms}=await import('../src/surfaces.ts')
  const data=readFileSync(new URL('../assets/campus-finish.png',import.meta.url))
  assert.equal(data.toString('ascii',1,4),'PNG')
  assert.equal(data.readUInt32BE(16),192); assert.equal(data.readUInt32BE(20),192)
  assert.equal(data[25],2) // three independent 8-bit RGB channels; no alpha card
  const texture=new T.Texture();installFinishTile(texture)
  assert.equal(texture.colorSpace,T.NoColorSpace)
  const config={atlas:new T.Texture(),glow:{value:0},detail:{value:1}}
  for(const family of ['plaster','pillar','stone','brick','bark','teaching','residence']){
    const material=new T.MeshStandardMaterial()
    if(family==='teaching'||family==='residence')classrooms(material,config.glow,config.detail,family==='residence')
    else stoneFinish(material,config,family)
    const shader={uniforms:{},vertexShader:'',fragmentShader:'#include <map_fragment>\n#include <emissivemap_fragment>'}
    material.onBeforeCompile(shader,{})
    assert.equal(shader.uniforms.finishTile.value,texture)
    assert.match(shader.fragmentShader,/texture2D\(finishTile,/)
  }
})

test('physical relief atlas stores guarded, distinct, linear material families (sports withheld)',async()=>{
  const {readFileSync}=await import('node:fs')
  const {inflateSync}=await import('node:zlib')
  const data=readFileSync(new URL('../assets/physical-surfaces.png',import.meta.url))
  assert.equal(data.readUInt32BE(16),640)
  assert.equal(data.readUInt32BE(20),480)
  assert.equal(data[24],8)
  assert.equal(data[25],6) // packed RG normal slopes, B roughness, A tone
  const idat=[]
  for(let pos=8;pos<data.length;){
    const size=data.readUInt32BE(pos),tag=data.toString('ascii',pos+4,pos+8)
    if(tag==='IDAT')idat.push(data.subarray(pos+8,pos+8+size))
    pos+=size+12
  }
  const bytes=inflateSync(Buffer.concat(idat))
  assert.equal(bytes.length,480*(640*4+1))
  const sample=(id,x,y)=>{
    const tx=id%4*160+16+x,ty=479-(Math.floor(id/4)*160+16+y)
    assert.equal(bytes[ty*(640*4+1)],0)
    const index=ty*(640*4+1)+1+tx*4
    return [...bytes.subarray(index,index+4)]
  }
  for(let id=0;id<12;id++){
    for(let y=0;y<128;y+=7){
      for(let x=0;x<16;x+=3){
        assert.deepEqual(sample(id,-16+x,y),sample(id,112+x,y))
        assert.deepEqual(sample(id,128+x,y),sample(id,x,y))
        assert.deepEqual(sample(id,y,-16+x),sample(id,y,112+x))
      }
    }
    const a=sample(id,34,33),b=sample(id,85,83)
    if([2,4].includes(id)){assert.deepEqual(a,[128,128,200,128]);assert.deepEqual(a,b)}
    else assert.notDeepEqual(a,b)
  }
  const means=[0,1,3,5,6,7,8,9,10,11].map(id=>{
    let sum=0
    for(let y=0;y<128;y+=4)for(let x=0;x<128;x+=4)sum+=sample(id,x,y)[2]
    return sum/1024/255
  })
  assert(means[0]>.82);assert(means[4]>.34&&means[4]<.61);assert(means[5]>.88)
  assert(means[7]<.67);assert(means[8]>.82)
})

test('physical material callback fades filtered relief; sports retain previous branches',async()=>{
  const {installPhysicalSurfaces,stoneFinish,classrooms}=await import('../src/surfaces.ts')
  const texture=new T.Texture()
  installPhysicalSurfaces(texture)
  assert.equal(texture.colorSpace,T.NoColorSpace)
  assert.equal(texture.minFilter,T.LinearMipmapLinearFilter)
  const config={atlas:new T.Texture(),glow:{value:0},detail:{value:1}}
  for(const family of ['road','tile','stone','pillar','roof','bark','wood','metal','plaster','brick','classroom','grass','track']){
    const mat=new T.MeshStandardMaterial()
    if(family==='classroom')classrooms(mat,config.glow,config.detail)
    else stoneFinish(mat,config,family)
    const shader={uniforms:{},vertexShader:'',fragmentShader:'#include <map_fragment>\n#include <normal_fragment_maps>\n#include <emissivemap_fragment>\n#include <roughnessmap_fragment>'}
    // Existing track shader expects a field only when supplied.
    mat.onBeforeCompile(shader,{})
    assert.equal(shader.uniforms.physicalAtlas.value,texture)
    assert.equal(shader.uniforms.physicalReady.value,1)
    assert.match(shader.fragmentShader,/textureGrad\(physicalAtlas/)
    assert.match(shader.fragmentShader,/float fade=1.-smoothstep/)
    if(family!=='classroom')assert.match(shader.fragmentShader,/#if SURFACE != 2 && SURFACE != 4/)
  }
})
