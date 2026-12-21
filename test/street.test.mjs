import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const bytes = readFileSync(new URL('../assets/street.glb', import.meta.url))
const { nodes, meshes, accessors } = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))

// The GLB stage translations are for the workbench. The game mounts local
// geometry directly at a pavement, storey or threshold origin, in metres.
function bounds(name) {
  const node = nodes.find(n => n.name === name)
  assert.ok(node, name)
  return accessors[meshes[node.mesh].primitives[0].attributes.POSITION]
}

test('street library keeps independently mountable parts and their baked finishes', () => {
  for (const node of nodes) {
    assert.ok(!node.rotation && !node.scale && !node.matrix, node.name)
    const [part] = meshes[node.mesh].primitives
    for (const key of ['NORMAL','TEXCOORD_0','COLOR_0']) {
      assert.equal(accessors[part.attributes[key]]?.count, bounds(node.name).count, node.name+' '+key)
    }
  }
})

test('wheels, lamp and bench meet grade and window trim stays within each bay', () => {
  for (const name of ['Bicycle_Tyres_grips','Sedan_Wheels','Lamp_Fluted_post','Bench_Cast_iron']) {
    assert.ok(Math.abs(bounds(name).min[1]) < 0.001, name)
  }
  for (const name of ['Quad_Reveals','West_Reveals']) {
    const {min, max} = bounds(name)
    assert.ok(min[0] > -2 && max[0] < 2 && min[1] > 0 && max[1] < 3.84, name)
    assert.ok(min[2] <= 0 && max[2] > 0.2, name+' sill depth')
  }
  const door = bounds('Door_Storefront'), glass = bounds('Door_Blue_glass')
  assert.ok(glass.min.every((v,i) => v >= door.min[i]) && glass.max.every((v,i) => v <= door.max[i]))
})
