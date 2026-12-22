import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mottoGeometry,stoneFace,stoneCanvas } from '../src/cinematic-models.ts'
import { Box3,PerspectiveCamera } from 'three'
import { compose,shots } from '../src/tour.ts'
test('Blender pine includes game-ready near and far needle meshes and a separate trunk',async()=>{
  const bytes=readFileSync(new URL('../assets/cinematic-pine.glb',import.meta.url))
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')
  const triangles={}
  for(const part of ['Trunk','Near','Far']){
    const m=scene.getObjectByName('CinePine_'+part)
    assert.ok(m?.isMesh && m.geometry.hasAttribute('color')&&m.geometry.hasAttribute('normal'))
    triangles[part]=(m.geometry.index?.count??m.geometry.getAttribute('position').count)/3
    const b=new Box3().setFromObject(m)
    assert.ok(b.min.y>=-.03&&b.max.y<=1.1)
  }
  assert.ok(triangles.Near>30000&&triangles.Near<40000)
  assert.ok(triangles.Far>7000&&triangles.Far<12000)
  assert.ok(triangles.Near>3*triangles.Far)
})
test('sculpted motto stone has matching front and edge rings and bounded face projection',()=>{
  const {face,edge}=mottoGeometry(),p=face.getAttribute('position'),u=face.getAttribute('uv')
  assert.ok(p.count>300&&edge.getAttribute('position').count>300)
  for(let i=0;i<p.count;i++){
    assert.ok(Math.abs(p.getZ(i)-stoneFace(p.getX(i),p.getY(i)))<1e-4)
    assert.ok(u.getX(i)>=0&&u.getX(i)<=1&&u.getY(i)>=0&&u.getY(i)<=1)
  }
  for(let i=0;i<p.count;i++)assert.ok(face.getAttribute('normal').getZ(i)>0)
  assert.ok(stoneCanvas.right>5.075&&stoneCanvas.top>2.02)
})
test('cinematic dolly endpoints and viewing lens are stable at desktop and mobile aspect ratios',()=>{
  const cam=new PerspectiveCamera(45,1.7,.1,2000)
  for(const shot of shots){
    const focus=compose(cam,shot,0)
    assert.ok(focus>0)
    assert.deepEqual(cam.position.toArray(),shot.start)
    compose(cam,shot,1)
    assert.ok(cam.position.distanceTo({x:shot.end[0],y:shot.end[1],z:shot.end[2]})<1e-6)
    cam.aspect=.6;compose(cam,shot,.5)
    assert.ok(cam.fov<=86&&cam.near>=.1)
    cam.aspect=1.7
  }
})
