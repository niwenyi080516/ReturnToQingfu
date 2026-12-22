import test from 'node:test'
import assert from 'node:assert/strict'
import { Bone, Scene, ShaderLib } from 'three'
import { makeFootContact } from '../src/foot-contact.ts'

test('contact patch follows each sole independently with no second shadow draw',()=>{
  const scene = new Scene(), a = new Bone(), b = new Bone()
  a.position.set(-.14,.083,-.4);b.position.set(.1,.085,.35);scene.add(a,b)
  const patch=makeFootContact(a,b);scene.add(patch);patch.position.y=.026
  const shader={...ShaderLib.basic,uniforms:{}}
  patch.material.onBeforeCompile(shader)
  const samples=shader.uniforms.qfSole.value
  scene.updateMatrixWorld(true);patch.onBeforeRender()
  assert.equal(patch.geometry.index.count,6);assert.equal(patch.children.length,0)
  assert.equal(samples.length,2);assert.ok(samples.every(v=>v.z>.85))
  assert.ok(Math.abs(samples[0].x+.14)<1e-7&&samples[0].y<-.4)
  a.position.y+=.30;a.rotation.y=Math.PI/2;scene.updateMatrixWorld(true);patch.onBeforeRender()
  assert.equal(samples[0].z,0);assert.ok(samples[1].z>.85)
  assert.ok(shader.uniforms.qfToe.value[0].x<-.99)
  assert.equal(patch.geometry,makeFootContact(a,b).geometry)
})
