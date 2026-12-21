import {test} from 'node:test'
import assert from 'node:assert/strict'
import {crossings, axisAt, depth, treads, mouth, portal, passageFloor, cutOpenings, wells, rise} from '../src/crossings.ts'
import {groundLevel, surface, buildings, fields, gym, courts, southRoads, northRoads, onRoad, locationName} from '../src/layout.ts'

test('both networks meet the west gate without cutting through a building or field',()=>{
  for(const roads of [southRoads,northRoads]){
    const group=new Set(roads.filter(b=>b.l < -204 && b.r > -204 && Math.min(Math.abs(b.n),Math.abs(b.s))===8.5))
    for(const a of group)for(const b of roads) {
      if(a===b)continue
      const w=Math.min(a.r,b.r)-Math.max(a.l,b.l), d=Math.min(a.s,b.s)-Math.max(a.n,b.n)
      assert.ok(w<=0 || d<=0,'coplanar asphalt')
      if(Math.min(w,d)===0 && Math.max(w,d)>=4) group.add(b)
    }
    assert.equal(group.size,roads.length)
    for(const r of group) {
      assert.equal(surface((r.l+r.r)/2,(r.n+r.s)/2),'柏油路')
      for(const b of [...buildings,...fields,gym,...courts]) {
        assert.ok(b.x+b.w/2<=r.l || b.x-b.w/2>=r.r || b.z+b.d/2<=r.n || b.z-b.d/2>=r.s,JSON.stringify([b,r]))
      }
    }
  }
  for(let x=-204;x<80;x+=.25)assert.ok(onRoad(x,-161.5),'gap along the gym axis at '+x)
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
