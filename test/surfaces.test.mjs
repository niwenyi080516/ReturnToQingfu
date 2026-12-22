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
