import {test} from 'node:test'
import assert from 'node:assert/strict'
import { Walker } from '../src/motion.ts'
import { fieldRise, highRoad, gymRoadExtra, northDeck, northDeckPieces, northFieldAccesses,
  fieldAccessRect, fieldStairTreads, fieldStairGrade, northFieldAccessAt, groundLevel, yardGrade,
  oldFlagCourt, oldFlagTrees, flagCourt, fields, northApronTrees, northBasketballApron, courts, inTraining, trackRailSegments, surface, onCampusRoad } from '../src/layout.ts'
import { shrubLayout } from '../src/landscape.ts'
const eps=1e-8
const area=b=>(b.r-b.l)*(b.s-b.n)
const overlap=(a,b)=>Math.min(a.r,b.r)-Math.max(a.l,b.l)>eps&&Math.min(a.s,b.s)-Math.max(a.n,b.n)>eps
const slabs=northDeckPieces().map(b=>({x:(b.l+b.r)/2,z:(b.n+b.s)/2,w:b.r-b.l,d:b.s-b.n,top:fieldRise,bottom:-.05}))
const stairs=northFieldAccesses.flatMap(fieldStairTreads)
const blocks=[...slabs,...stairs]
test('one elevated deck with an uninterrupted gym-street edge and unchanged accesses on all three other sides',()=>{
  const pieces=northDeckPieces(), cuts=northFieldAccesses.filter(a=>a.side==='north').map(a=>fieldAccessRect(a,a.foot,a.crest))
  for(const [i,a]of pieces.entries()){
    for(const b of pieces.slice(i+1))assert.ok(!overlap(a,b))
    for(const b of cuts)assert.ok(!overlap(a,b))
  }
  assert.ok(Math.abs(pieces.reduce((s,b)=>s+area(b),0)+cuts.reduce((s,b)=>s+area(b),0)-area(northDeck))<eps)
  assert.ok(northFieldAccesses.some(a=>a.side==='east'&&a.center===-85.25))
  assert.ok(northFieldAccesses.some(a=>a.side==='east'&&a.center===-121.1))
  assert.deepEqual(cuts,[])
  assert.deepEqual(pieces,[northDeck])
  assert.deepEqual(['east','south','west'].map(side=>northFieldAccesses.filter(a=>a.side===side).length),[5,4,3])
  assert.ok(!northFieldAccesses.some(a=>a.side==='east'&&a.center===-92))
  assert.equal(surface(-80,-92),'草地')
  for(const a of northFieldAccesses){
    assert.ok(a.rise>0&&a.rise<=.17+eps)
    assert.ok(a.width>=3.6&&a.tread>=.36)
    const ts=fieldStairTreads(a)
    assert.ok(Math.abs(ts.at(-1).top-fieldRise)<eps)
    for(const [i,t]of ts.entries()){
      assert.ok(Math.abs(t.top-(i===0?a.low:ts[i-1].top)-a.rise)<eps)
      assert.equal(fieldStairGrade(t.x,t.z),t.top)
      assert.ok(t.top>groundLevel(t.x,t.z),'step buried '+[a.side,a.center,i])
      assert.ok(!onCampusRoad(t.x,t.z),'step on road '+[a.side,a.center,i])
      assert.equal(surface(t.x,t.z),'石板路')
    }
  }
})
test('every authored rail-free flight is walkable and runnable in both directions with the real Walker collider code',()=>{
  for(const a of northFieldAccesses){
    for(const run of [false,true]){
      const w=new Walker(blocks,[])
      const heading=a.axisX?a.dir*Math.PI/2:a.dir>0?Math.PI:0
      const start=a.road-a.dir*.65,x=a.axisX?start:a.center,z=a.axisX?a.center:start
      assert.ok(w.restore({x,z,y:groundLevel(x,z),heading,pitch:0}),JSON.stringify([a.side,a.center,start]))
      const ahead=()=>a.axisX?w.x:w.z
      const input={right:0,forward:1,run,low:false,up:false}
      for(let i=0;i<1800&&(ahead()-a.crest)*a.dir<.75;i++)w.step(1/120,input)
      assert.ok((ahead()-a.crest)*a.dir>=.75,JSON.stringify(['up',a,run,ahead(),w.y]))
      assert.ok(Math.abs(w.y-fieldRise)<.002,JSON.stringify(['up height',a,run,w.y]))
      w.heading=heading+Math.PI
      for(let i=0;i<1800&&(ahead()-a.road)*a.dir>-.75;i++)w.step(1/120,input)
      assert.ok((ahead()-a.road)*a.dir<=-.75,JSON.stringify(['down',a,run,ahead(),w.y]))
      for(let i=0;i<120;i++)w.step(1/120,{...input,forward:0,run:false})
      assert.ok(Math.abs(w.y-groundLevel(w.x,w.z))<.003,JSON.stringify(['land',a,run,w.y]))
    }
  }
})
test('the gym street has a gentle continuous westward climb and the planted shoulder rises clear of stair approaches',()=>{
  const z=-161.5
  let y=groundLevel(-78,z)
  assert.ok(Math.abs(y-highRoad)<eps)
  let greatest=0
  for(let i=1;i<=1226;i++){
    const x=-78-i*.1, next=groundLevel(x,z)
    assert.ok(next>=y-eps)
    greatest=Math.max(greatest,(next-y)/.1)
    y=next
  }
  assert.ok(Math.abs(y-(highRoad+gymRoadExtra))<eps)
  assert.ok(greatest<.012,'slope too steep '+greatest)
  // Raised tree belt beside the west road, flattening to the crossing mouth.
  assert.ok(groundLevel(-196.2,-98.6)>groundLevel(-196.2,-92)+.23)
  assert.ok(groundLevel(-196.2,-98.6)<fieldRise)
  for(const p of oldFlagTrees){
    assert.equal(surface(p.x,p.z),'草地')
    assert.ok(!northFieldAccessAt(p.x,p.z,.85))
  }
  assert.equal(surface(-199,-24),'草地')
  assert.ok(oldFlagCourt.x<fields[0].x-fields[0].w/2)
  assert.ok(flagCourt.x-flagCourt.w/2>fields[0].x-fields[0].fw/2)
})
test('no shrub clump grows into the open stair landings, and the court-side low rail only is removed',()=>{
  for(const [,plants]of shrubLayout().sets)for(const [x,y,z,r]of plants)
    assert.ok(!northFieldAccessAt(x,z,Math.min(r,.65)),JSON.stringify([x,y,z,r]))
  const [north,south]=fields
  assert.ok(trackRailSegments(north).every(s=>s.x<north.x))
  assert.ok(trackRailSegments(south).every(s=>s.x>south.x))
  for(const rail of trackRailSegments(north))for(const a of northFieldAccesses.filter(a=>a.side==='west'))
    assert.ok(rail.hi<=a.center-a.width/2||rail.lo>=a.center+a.width/2)
})

test('neither old gym-street opening admits a walking player through the now continuous wall',()=>{
  for(const x of [-112.5,-85.5]){
    const z=northDeck.n-1.1,w=new Walker(blocks,[])
    assert.equal(fieldStairGrade(x,northDeck.n+.5),undefined)
    assert.equal(surface(x,northDeck.n+.5),'跑道')
    assert.ok(w.restore({x,z,y:groundLevel(x,z),heading:Math.PI,pitch:0}))
    for(let j=0;j<360;j++)w.step(1/120,{forward:1,right:0,run:true,low:false,up:false})
    assert.ok(w.z<northDeck.n,'walker passed through the filled edge')
    assert.ok(w.y<fieldRise-.35)
  }
})
test('six spaced shade trees span the basketball-side rubber apron without entering the street, courts or bars',()=>{
  const a=northBasketballApron,q=northApronTrees
  assert.equal(q.length,6)
  const xs=q.map(p=>p.x)
  assert.ok(Math.max(...xs)-Math.min(...xs)>a.w*.8)
  for(const [i,p]of q.entries()){
    assert.equal(surface(p.x,p.z),'跑道')
    assert.equal(yardGrade(p.x,p.z),fieldRise)
    assert.ok(Math.abs(p.x-a.x)<a.w/2-.75 && Math.abs(p.z-a.z)<a.d/2-.75)
    assert.ok(!inTraining(p.x,p.z)&&!onCampusRoad(p.x,p.z,1)&&!northFieldAccessAt(p.x,p.z,1))
    assert.ok(courts.every(c=>Math.abs(p.x-c.x)>c.w/2+1||Math.abs(p.z-c.z)>c.d/2+1))
    assert.ok(q.slice(i+1).every(o=>Math.hypot(o.x-p.x,o.z-p.z)>5))
  }
})
