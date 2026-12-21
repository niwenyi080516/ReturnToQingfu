import {test} from 'node:test'
import assert from 'node:assert/strict'
import {crossings, axisAt, halfWidth, depth, treads, mouth, portal, passageFloor, cutOpenings, wells, rise} from '../src/crossings.ts'
import {groundLevel, surface, campusRoads, onCampusRoad, locationName, landmarks} from '../src/layout.ts'

test('the gym axis stays straight and no two asphalt meshes overlap', () => {
  for (const [i,a] of campusRoads.entries()) for (const b of campusRoads.slice(i+1)) {
    const width = Math.min(a.r,b.r)-Math.max(a.l,b.l)
    const depth = Math.min(a.s,b.s)-Math.max(a.n,b.n)
    assert.ok(width<=0 || depth<=0, 'overlapping asphalt '+JSON.stringify([a,b]))
  }
  for (const z of [-164,-161.5,-159])
    for (let x=-204;x<80;x+=.25) assert.ok(onCampusRoad(x,z), 'gap along gym axis at '+[x,z])
})

test('both map entries align with their stairwells and the bend clears a straight walk', () => {
  for (const route of crossings) {
    const start = landmarks.find(p=>p.name===route.name)
    assert.ok(start.z < -mouth)
    assert.equal(locationName(start.x,start.z),route.name)
    assert.equal(start.heading,Math.PI)
    for(let z=-mouth;z<mouth;z+=.1) assert.ok(Math.abs(axisAt(route,z)-start.x)<halfWidth-.5)
    assert.equal(surface(start.x,0,0),'柏油路')
    assert.equal(surface(start.x,0,-depth),'石板路')
  }
})

test('the two side streets, rear lane and eastern paths ease into flat landings',()=>{
  for(const profile of [
    ...[-76,79].map(x=>t=>groundLevel(x,92+37*t)),
    t=>groundLevel(-120+38*t,241.2),
    t=>groundLevel(119-37*t,139),
  ]){
    assert.ok(Math.abs(profile(0))<.0001)
    assert.equal(profile(1),-2.48)
    for(let i=0;i<370;i++){
      const drop=profile(i/370)-profile((i+1)/370)
      assert.ok(drop>=0 && drop<.008)
      if(i===0 || i===369)assert.ok(drop<.0001)
    }
  }
})

test('plaza clipping removes just the four stairwells and preserves the street deck',()=>{
  let area=0
  const measure=b=>(b.r-b.l)*(b.s-b.n)
  const site={l:-200,r:200,n:-30,s:30}
  cutOpenings(site,b=>{
    assert.ok(b.l<b.r && b.n<b.s)
    assert.ok(wells.every(w=>w.l>=b.r||w.r<=b.l||w.n>=b.s||w.s<=b.n))
    area+=measure(b)
  })
  assert.ok(Math.abs(area+wells.reduce((sum,b)=>sum+measure(b),0)-measure(site))<.0001)
  assert.equal(wells.length,4)
})

test('each portal has three flights with two landings and one continuous curved floor',()=>{
  assert.deepEqual(treads.filter(t=>t.flat).map(t=>t.y),[-8*rise,-16*rise])
  assert.equal(treads.filter(t=>!t.flat).length,24)
  for(const c of crossings) {
    assert.equal(axisAt(c,-portal),c.x)
    assert.equal(axisAt(c,portal),c.x)
    assert.equal(axisAt(c,0),c.x+c.bend)
    for(const sign of [-1,1])for(const t of treads){
      const z=sign*(mouth-t.start-t.length/2)
      assert.equal(passageFloor(c.x,z,t.y),t.y)
    }
    for(let z=-portal+.1;z<portal;z+=.08){
      const x=axisAt(c,z)
      assert.equal(passageFloor(x,z,0),undefined)
      assert.equal(passageFloor(x,z,-depth),-depth)
      assert.equal(locationName(x,z,-depth),c.name)
      assert.notEqual(locationName(x,z,0),c.name)
    }
  }
})
