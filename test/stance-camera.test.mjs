import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Walker } from '../src/motion.ts'
import {student} from '../src/student.ts'
import {StanceGround} from '../src/stance-ground.ts'
import {lensRadius,boomFraction,BoomSpring} from '../src/camera-boom.ts'
const ledge={x:-.2,z:15,w:.4,d:3,top:.165,bottom:0}, ceiling={x:0,z:15,w:8,d:8,top:3,bottom:2.5}
test('independent stance shoes land on their respective surfaces, not on the collider centre or ceiling',()=>{
  const p=new Walker([ledge,ceiling],[]);p.x=0;p.z=15;p.y=.165
  const model=student(new T.Scene())
  for(let i=0;i<120;i++)model.pose(p,i/120,1/120,p.y)
  const heights=['leftAnkle','rightAnkle'].map(n=>model.root.getObjectByName(n).getWorldPosition(new T.Vector3()).y)
  assert.ok(Math.abs(heights[0]-.165-.083)<.01,JSON.stringify(heights))
  assert.ok(Math.abs(heights[1]-.083)<.01,JSON.stringify(heights))
  const g=new StanceGround();g.prepare(p.blocks,0,15)
  assert.equal(g.sole(.015,15,.165,0).bank,0,'a vertical kerb is not a shoe inclination')
  assert.equal(p.y,.165)
})
test('camera trim protects a wide-screen near rectangle and intervening raised ground, not only the endpoint',()=>{
  assert.ok(lensRadius(93,2.5)>lensRadius(50,.56))
  const a={x:0,y:1,z:0},b={x:0,y:1,z:3},f=(x,z)=>z>=1.2&&z<=1.8?.94:0
  const t=boomFraction(a,b,[],0,.14,f)
  assert.ok(t>.39&&t<=.40)
  const block={x:.25,z:1.2,w:.15,d:.3,bottom:0,top:2}
  assert.equal(boomFraction(a,b,[block],0,.13,()=>0),1)
  assert.ok(boomFraction(a,b,[block],0,.205,()=>0)<.31)
})
test('retraction is immediate, release debounced then monotonic and frame interval independent',()=>{
  function run(hz){const s=new BoomSpring();let a=s.update(4,1.5,1/hz);assert.equal(a,1.5)
    for(let i=0;i<hz;i++){const v=s.update(a,4,1/hz);assert.ok(v>=a&&v<=4);a=v}return a}
  assert.ok(Math.abs(run(30)-run(120))<1e-7)
})
test('heel/toe support survives the final deceleration without moving the actual player or leaving a stale pin on warp',()=>{
  const a=student(new T.Scene()),p=new Walker([],[]);p.z=18
  const shoes=['leftAnkle','rightAnkle'].map(n=>a.root.getObjectByName(n))
  const tips=[new T.Vector3(0,-.067,.072),new T.Vector3(0,-.067,-.172)]
  let pinned,idx=0,max=0
  for(let i=0;i<211;i++){
    if(i===150){const probes=shoes.flatMap(s=>tips.map(v=>s.localToWorld(v.clone())));idx=probes.reduce((best,v,j)=>v.y<probes[best].y?j:best,0);pinned=probes[idx]}
    p.step(1/120,{right:0,forward:i<150?1:0,run:false,low:false,up:false})
    const pos=[p.x,p.y,p.z];a.pose(p,i/120,1/120,p.y);assert.deepEqual([p.x,p.y,p.z],pos)
    if(pinned){const q=shoes[Math.floor(idx/2)].localToWorld(tips[idx%2].clone());max=Math.max(max,Math.hypot(q.x-pinned.x,q.z-pinned.z))}
  }
  assert.ok(max<.045,String(max))
  p.x+=23;p.z-=8;a.pose(p,3,1/60,p.y)
  for(const s of shoes){const q=s.getWorldPosition(new T.Vector3());assert.ok(Math.hypot(q.x-p.x,q.z-p.z)<.8)}
})
test('an extended sprint foot lifts into a last step and actually lands rather than skating or hovering',()=>{
  for(const k of [2,3,4,5,16,17]){
    const p=new Walker([],[]),a=student(new T.Scene());p.z=18
    const shoes=['leftAnkle','rightAnkle'].map(n=>a.root.getObjectByName(n)),pivots=[new T.Vector3(0,-.067,.072),new T.Vector3(0,-.067,-.172)]
    let idx=-1,last=0,apex=0,maxSlip=0,anchor
    for(let i=0;i<212+3*k;i++){
      const go=i<150+3*k
      if(!go&&idx===-1){const probes=shoes.flatMap(s=>pivots.map(v=>s.localToWorld(v.clone())));idx=probes.reduce((best,v,j)=>v.y<probes[best].y?j:best,0)}
      p.step(1/120,{right:0,forward:Number(go),low:false,run:true,up:false});a.pose(p,i/120,1/120,p.y)
      if(idx>=0){
        const q=shoes[idx>>1].localToWorld(pivots[idx%2].clone());last=q.y;apex=Math.max(apex,q.y)
        if(q.y<=.035){anchor??=q.clone();maxSlip=Math.max(maxSlip,Math.hypot(q.x-anchor.x,q.z-anchor.z))}else anchor=undefined
      }
    }
    assert.ok(apex>.115&&apex<.22&&last>=.013&&last<.024&&maxSlip<.018,JSON.stringify({k,apex,last,maxSlip}))
  }
})
