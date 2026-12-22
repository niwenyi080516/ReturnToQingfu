import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { perimeter } from '../src/ironwork.ts'
import { Walker } from '../src/motion.ts'
import { northWestGate as g,northRearGate as rear,frontFenceSpans,roadsideFenceZ,
  northWestGateClear,rearGateClear,landmarks,locationName,surface,groundLevel,limits,fenceTrees } from '../src/layout.ts'

test('the north west gateway is attached to both adjacent spans, with two people lanes and a separate vehicle lane',()=>{
 assert.ok(g.boothX-g.boothW/2<g.westJoin+.23)
 assert.ok(g.boothX-g.boothW/2>g.westJoin-.1)
 assert.ok(Math.abs(g.boothZ+g.boothD/2+roadsideFenceZ)<1e-8)
 assert.ok(g.boothX+g.boothW/2<g.readers[0]-.17)
 for(let i=0;i<2;i++){
   assert.ok(g.readers[i+1]-g.readers[i]-.34>.82)
   assert.ok(g.laneCenters[i]-g.readers[i]>.52&&g.readers[i+1]-g.laneCenters[i]>.52)
 }
 assert.ok(g.carLeft>g.readers[2]+.2&&g.carRight-g.carLeft>5)
 assert.equal(frontFenceSpans(-1)[0][1],g.westJoin)
 assert.equal(frontFenceSpans(-1)[1][0],g.eastJoin)
 assert.equal(frontFenceSpans(1)[0][1],-211)
 assert.ok(fenceTrees.every(p=>!northWestGateClear(p.x,p.z,.7)))
 assert.equal(surface(g.carCenter,-12),'柏油路')
 assert.equal(surface(g.laneCenters[0],-12),'石板路')
})
test('the rear gate splits real ironwork geometry and leaves an exterior landing but not other fence gaps',()=>{
 const scene=new T.Scene(),blocks=[]
 perimeter(scene,blocks,true,new T.Texture())
 for(const x of [rear.left,rear.right])assert.ok(blocks.some(b=>Math.abs(b.x-x)<1e-8&&b.z===rear.z&&b.d===.5&&b.top>2.6))
 assert.ok(limits.north<rear.z-2)
 const pos=landmarks.find(s=>s.name===rear.name)
 assert.equal(locationName(pos.x,pos.z),rear.name)
 assert.equal(surface(pos.x,pos.z),'石板路')
 assert.ok(rearGateClear(rear.x,rear.roadZ-1))
 const run=(x,goal)=>{
   const w=new Walker(blocks,[])
   assert.ok(w.restore({x,z:-242.5,y:groundLevel(x,-242.5),heading:0,pitch:0}))
   for(let i=0;i<500&&w.z>goal;i++)w.step(1/120,{right:0,forward:1,run:true,low:false,up:false})
   return w.z
 }
 assert.ok(run(rear.x,rear.z-1.7)<rear.z-1.6)
 assert.ok(run(rear.left-2,rear.z-1.7)>rear.z+.38)
})
