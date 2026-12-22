import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { perimeter } from '../src/ironwork.ts'
import { entranceZ, mainGate, roadsideFenceZ, roadsideFenceSpans, roseWalk, groundLevel } from '../src/layout.ts'
import { portal, wells, crossings, axisAt, depth, passageFloor } from '../src/crossings.ts'
import { Walker } from '../src/motion.ts'

test('both full entrance groups use the same roadside datum and maintain the carriageway and stairwell clearances', () => {
  for (const sign of [-1,1]) {
    assert.equal(entranceZ(sign,-mainGate.sourceWallZ),sign*roadsideFenceZ)
    assert.ok(Math.abs(entranceZ(sign,-21.6)-sign*17.06)<1e-8)
    assert.ok(Math.abs(entranceZ(sign,-19.48)-sign*14.94)<1e-8)
    for(const depth of [-24.2,-18.62,-17.95,-14.27,-14.24,-19.48,-16.18])
      assert.equal(entranceZ(sign,depth),-entranceZ(-sign,depth))
    // The largest street-side pier foot and wall coping are behind the curb.
    assert.ok(Math.abs(entranceZ(sign,-14.27))-(1.28+.28)/2>8.82)
    assert.ok(roadsideFenceZ-.33>8.82)
    assert.ok(mainGate.lampZ-.17>8.82)
    assert.ok(mainGate.markingFront>8.5)
    assert.ok(mainGate.markingBack<Math.abs(entranceZ(sign,-19.48))-.11)
    assert.ok(mainGate.planterZ-.625>Math.abs(entranceZ(sign,-24.2))+(1.88+.28)/2)
    // The nearest gate-wing roof is outside both stairwell x extents;
    // the inscription wall is in front of the portal, never over an open well.
    for (const well of wells.filter(w=>w.sign===sign)) {
      assert.ok(roadsideFenceZ+.33<portal)
      assert.ok(well.r<-38 || well.l>38)
    }
  }
  assert.ok(roseWalk.x < -mainGate.fenceJoinX-5)
  assert.ok(roseWalk.z < -roadsideFenceZ-.6)
})

test('the real ironwork mesh and colliders meet all four wall ends with a small intentional overlap', () => {
  const scene = new T.Scene(), blocks = []
  perimeter(scene,blocks,true,new T.Texture())
  const fence=scene.getObjectByName('双校区铁艺围栏')
  const stone=fence.getObjectByName('围栏石基')
  assert.ok(stone?.isInstancedMesh)
  const matrix=new T.Matrix4(),center=new T.Vector3()
  for(const sign of [-1,1]) {
    for(const [from,to] of roadsideFenceSpans) {
      const z=sign*roadsideFenceZ
      const span=blocks.find(b=>b.x===(from+to)/2&&b.z===z&&Math.abs(b.w-(to-from))<1e-7)
      assert.ok(span)
      assert.ok(span.bottom<.001)
      assert.ok(span.top>2)
    }
    for(const side of [-1,1]) {
      const x=side*mainGate.fenceJoinX,z=sign*roadsideFenceZ
      const post=blocks.find(b=>b.x===x && b.z===z && b.d===.5&&b.top>2.6)
      assert.ok(post,'missing actual post collider '+[x,z])
      const innerEdge=Math.abs(x)-post.w/2,wallEdge=mainGate.wallX+mainGate.wallWidth/2
      assert.ok(wallEdge-innerEdge>.025 && wallEdge-innerEdge<.09)
      // Real rendered bays, including their stone base, stop at the new
      // end-post centre, not at the old overlapped x=40/-40 points.
      let nearest=Infinity
      for(let i=0;i<stone.count;i++){
        stone.getMatrixAt(i,matrix);center.setFromMatrixPosition(matrix)
        if(Math.abs(center.z-z)>1e-6 || side*center.x<0)continue
        nearest=Math.min(nearest,Math.abs(center.x))
      }
      assert.ok(nearest>mainGate.fenceJoinX+1.5 && nearest<mainGate.fenceJoinX+2.5)
      // Walk towards the actual junction, testing the end pieces on both sides.
      const wall={x:side*mainGate.wallX,z,w:mainGate.wallWidth,d:mainGate.wallDepth,top:3.68,bottom:0}
      for(const probeX of [side*(wallEdge-.1),side*wallEdge,x,side*(mainGate.fenceJoinX+.5)]) {
        const walker=new Walker([...blocks,wall],[])
        assert.ok(walker.restore({x:probeX,y:0,z:sign*12,heading:sign<0?Math.PI:0,pitch:0}))
        for(let n=0;n<540;n++)walker.step(1/120,{right:0,forward:1,run:true,low:false,up:false})
        assert.ok(Math.abs(walker.z)>roadsideFenceZ+.39 && Math.abs(walker.z)<11,
          JSON.stringify([probeX,walker.z,z]))
      }
    }
    // Both principal vehicle entrances and the west pedestrian gates still
    // have completely open paths in the fence collision array.
    for(const x of [0,-204]) assert.ok(!blocks.some(b=>Math.abs(b.z-sign*roadsideFenceZ)<.01&&Math.abs(b.x-x)<b.w/2+.29))
  }
  // Passage-level walking remains below the above-ground end posts and fences.
  for (const cross of crossings) for (const z of [-roadsideFenceZ,roadsideFenceZ]) {
    const x=axisAt(cross,z)
    assert.equal(passageFloor(x,z,-depth),-depth)
    assert.ok(blocks.filter(b=>Math.abs(b.z-z)<.25&&Math.abs(b.x-x)<b.w/2+.29).every(b=>b.bottom>-depth+1.79))
  }
})
