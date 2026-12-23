import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {groundSurvey,rectAt,mountEdges} from '../src/ground-edges.ts'
import {registerPlanting} from '../src/planting.ts'
import {Scene,Vector3} from 'three'
const bounds={l:-90,r:90,n:-80,s:80}
function center(e){return [(e.ax+e.bx)/2,(e.az+e.bz)/2]}
test('the union of road segments leaves crossings and existing kerbs clear',()=>{
 const s=groundSurvey()
 const tide=(x,z)=>x*.012
 s.add('road',rectAt(-4,-4,8,6),tide)
 s.add('road',rectAt(4,-4,8,6),tide)
 s.add('road',rectAt(4,-.5,2,1),tide)
 s.add('walk',rectAt(-4,0,8,2),()=>0)
 s.add('cross',rectAt(-4,-1,2,4))
 s.add('cross',rectAt(1,-7,3,.75))
 s.add('existing',rectAt(6,-7,2.5,.4))
 s.add('clear',rectAt(-7,-7,1.9,.8))
 const edges=s.trace(bounds)
 assert.ok(edges.some(e=>e.style==='road'))
 assert.ok(edges.some(e=>e.style==='flush'))
 for(const e of edges){
  const [x,z]=center(e)
  assert.ok(!s.has(x,z,'clear','existing'))
  assert.ok(!(e.style==='road'&&Math.abs(x)<1e-7&&z>-7&&z<-1))
  assert.ok(!(e.style==='road'&&z===-1&&x>3.2&&x<4.8))
  if(e.style==='road'||e.style==='flush'){
   assert.ok(Math.abs(e.ay-e.ax*.012)<1e-7)
   assert.ok(Math.abs(e.by-e.bx*.012)<1e-7)
  }
 }
})
test('replace a strip plane with raised concrete, except where a walkway crosses it',()=>{
 const s=groundSurvey()
 s.replaceFlatEdge(rectAt(3,0,.44,14),(x,z)=>z*.04)
 s.add('cross',rectAt(3,0,6,1.8))
 s.add('cross',rectAt(3,4,.8,6))
 const edges=s.trace(bounds)
 assert.ok(edges.some(e=>e.style==='flush'))
 assert.ok(edges.some(e=>e.style==='road'&&center(e)[1]>3))
 assert.ok(edges.every(e=>Math.abs(e.ay-e.az*.04)<1e-7))
})

test('hard courts, paths and raised lawns mask the ground cover; accessible gaps do not grow raised concrete',()=>{
 const s=groundSurvey()
 s.add('bed',rectAt(-4,7,6,3),()=>.067)
 s.add('walk',rectAt(-4,11,11,4),()=>.02)
 s.add('solid',rectAt(6,6,5,5))
 s.add('road',rectAt(4,-3,8,3))
 for(const [x,z] of [[-4,7],[-4,11],[6,6],[4,-3]])assert.ok(!s.meadow(x,z))
 assert.ok(s.meadow(3,13))
 const gap=x=>Math.abs(x+4)<1.25
 const edges=s.trace(bounds,gap)
 assert.ok(edges.some(e=>e.style==='bed'))
 assert.ok(edges.some(e=>e.style==='walk'))
 assert.ok(edges.every(e=>!gap(e.ax)&&!gap(e.bx)))
})
test('Blender edge is a bevelled concrete mesh and supports matching slope', async ()=>{
 const bytes=readFileSync(new URL('../assets/planting.glb',import.meta.url))
 const gltf=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')
 const kerb=gltf.scene.getObjectByName('Kerb')
 assert.ok(kerb?.geometry.hasAttribute('color'))
 assert.ok(kerb.geometry.index.count/3>=20)
 registerPlanting(gltf.scene)
 const scene=new Scene()
 mountEdges(scene,[{ax:0,az:-2,bx:1,bz:-2,ay:0,by:.15,style:'road'}],false)
 assert.equal(scene.userData.groundEdges.north,1)
 const batch=scene.children[0]
 assert.ok(batch.isInstancedMesh&&batch.receiveShadow)
 const v=new Vector3().setFromMatrixPosition({elements:batch.instanceMatrix.array})
 assert.deepEqual(v.toArray().map(x=>Math.round(x*1000)),[500,75,-2000])
})

test('rubber stops grass but does not erase the curb along the road',()=>{
  const survey=groundSurvey()
  survey.add('road',rectAt(0,0,12,4))
  survey.add('rubber',rectAt(0,5,12,6))
  assert.equal(survey.meadow(0,5),false)
  assert.ok(survey.trace(bounds).some(e=>e.az===2&&e.bz===2&&e.style==='road'))
})

test('far Blender kerbs keep the surveyed transform, return to the chamfer nearby and never affect editing',async()=>{
 const {registerKerbDistance}=await import('../src/ground-edges.ts');const load=async path=>(await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(new URL(path,import.meta.url))).buffer,'')).scene
 registerPlanting(await load('../assets/planting.glb'));registerKerbDistance(await load('../assets/kerb-distance.glb'))
 const E=[{ax:0,az:0,bx:1,bz:0,ay:0,by:.05,style:'road'}],scene=new Scene(),update=mountEdges(scene,E,false),m=scene.children[0],geometry=m.geometry
 const matrix=Array.from(m.instanceMatrix.array),color=Array.from(m.instanceColor.array)
 update(new Vector3(235,2,-5),1);assert.equal(m.geometry.index.count,36);assert.deepEqual([...m.instanceMatrix.array],matrix);assert.deepEqual([...m.instanceColor.array],color)
 update(new Vector3(0,1,0),1);assert.equal(m.geometry,geometry)
 const editor=new Scene();mountEdges(editor,E,true)(new Vector3(180,10,0),0);assert.equal(editor.children[0].geometry,geometry)
})
