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
  const h = southCourt.height
  const platform = { x: 0, z: 113, w: 80, d: 24, bottom: 0, top: h }
  const blocks = [
    platform,
    ...[-1, 1].map((sign) => {
      const bottom = sign > 0 ? h : 0
      return { x: 10, z: 113 * sign, w: 2, d: 2, bottom, top: bottom + 1 }
    }),
  ]
  const { data, width } = siteLight(blocks, [[0, 113]]).image
  const read = (x, z, c) =>
    data[2 * (Math.floor(((x + 336) * width) / 640) + width * Math.floor(((z + 320) * width) / 640)) + c]
  assert.equal(read(0, 113, 0), 0)
  assert(read(0, 113, 1) > 200)
  assert(read(10, 113, 0) > 100)
  assert.equal(read(10, 113, 0), read(10, -113, 0))
})
