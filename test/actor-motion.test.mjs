import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { clipAngle, FootPlant, performanceAngle as sample, performanceChannel as c } from '../src/gait.ts'
import { Walker } from '../src/motion.ts'
import { student } from '../src/student.ts'

test('Blender performance actions wrap smoothly or settle, and have individual timing',()=>{
  for(const clip of ['Idle','CrouchWalk','Talk','Sit','HighFive','Photo']){
    for(const channel of Object.values(c)){
      if(['Idle','CrouchWalk','Talk','HighFive'].includes(clip))
        assert.equal(sample(clip,0,channel),sample(clip,1,channel),clip)
      for(let i=1;i<=128;i++)
        assert.ok(Math.abs(sample(clip,i/128,channel)-sample(clip,(i-1)/128,channel))<.13,clip)
    }
  }
  assert.ok(sample('Sit',.375,c.chestPitch)<-.5,'sit-down forward weight transfer')
  assert.ok(sample('CrouchWalk',.25,c.chestPitch)<-.4)
  assert.ok(sample('HighFive',.5,c.rightArm)>1.7,'full arm extension at contact')
  assert.ok(Math.abs(sample('HighFive',.5,c.leftArm))<.5,'other arm maintains balance')
  assert.ok(sample('Talk',.25,c.leftElbow)>sample('Talk',.625,c.leftElbow)+.5)
})

test('turn/acceleration contact anchor reduces horizontal skating and safely releases',()=>{
  const pin=new FootPlant(),side=-1,anchor=.25
  let rawError=0,pinnedError=0,start
  // Sample the same changing world root and nominal footprint twice.
  // At low speed an upcoming turn otherwise drags the supporting shoe.
  for(let i=0;i<24;i++){
    const x=i*.004,z=i*.002,heading=i*.010
    const a=new T.Vector2(x+.095*side*Math.cos(heading)+anchor*Math.sin(heading),
      z+.095*side*Math.sin(heading)-anchor*Math.cos(heading))
    start??=a.clone()
    const lock=pin.sample(x,z,heading,side,anchor,1,1,1/120,true)
    const b=a.clone().add(new T.Vector2(lock.forward*Math.sin(heading)+lock.lateral*Math.cos(heading),
      -lock.forward*Math.cos(heading)+lock.lateral*Math.sin(heading)))
    rawError=Math.max(rawError,start.distanceTo(a))
    pinnedError=Math.max(pinnedError,start.distanceTo(b))
  }
  assert.ok(rawError>.15)
  assert.ok(pinnedError<.045 && pinnedError<rawError*.32)
  for(let i=0;i<40;i++)pin.sample(.1,.05,.4,side,anchor,0,0,1/120,true)
  const end=pin.sample(.1,.05,.4,side,anchor,0,0,1/120,true)
  assert.ok(Math.hypot(end.forward,end.lateral)<1e-5)
  assert.deepEqual(pin.sample(100,100,0,side,anchor,1,1,1/120,false),{forward:0,lateral:0})
})

test('sitting bends through the hips, maintains floor contact and stands smoothly',()=>{
  const p=new Walker([],[]),hero=student(new T.Scene())
  const hips=hero.root.getObjectByName('Hips')
  const shoes=['leftAnkle','rightAnkle'].map(name=>hero.root.getObjectByName(name))
  let previous=.88,largestStep=0
  for(let i=0;i<100;i++){
    if(i===3)p.seat={x:p.x,z:p.z,heading:p.facing}
    if(i===60)p.seat=null
    hero.pose(p,i/120,1/120,0)
    const y=hips.position.y
    largestStep=Math.max(largestStep,Math.abs(y-previous));previous=y
    const ankleHeights=shoes.map(shoe=>shoe.getWorldPosition(new T.Vector3()).y)
    assert.ok(ankleHeights.every(height=>height>=.082 && height<=.089))
    if(i===59)assert.ok(Math.abs(.49-y)<.001)
  }
  assert.ok(largestStep<.018)
  assert.ok(Math.abs(hips.position.y-.88)<.001)
  assert.equal(p.z,14,'pose transitions do not move player physics')
})

test('gesture eases into/out of the raised hand, and dialogue gestures vary',()=>{
  const p=new Walker([],[]),hero=student(new T.Scene())
  const arm=hero.root.getObjectByName('ArmR'),elbow=hero.root.getObjectByName('ElbowL')
  let prev=0,max=0,highest=0
  for(let i=0;i<180;i++){
    hero.pose(p,i/120,1/120,0,p,0,undefined,Math.max(0,1.35-i/120))
    if(i>0)max=Math.max(max,Math.abs(arm.rotation.x-prev))
    prev=arm.rotation.x;highest=Math.max(highest,prev)
    if(i===81){
      // The hand extends forward/up, not behind the shoulder (model faces -Z).
      const hand=hero.root.getObjectByName('ElbowR').localToWorld(new T.Vector3(0,-.37,0))
      const shoulder=arm.getWorldPosition(new T.Vector3())
      assert.ok(hand.z<shoulder.z-.25&&hand.y>shoulder.y+.15)
    }
  }
  assert.ok(max<.07 && highest>1.72)
  assert.ok(Math.abs(arm.rotation.x)<.3)
  let min=10,high=0
  for(let i=180;i<650;i++){
    hero.pose(p,i/120,1/120,0,p,0,undefined,0,true)
    min=Math.min(min,elbow.rotation.x);high=Math.max(high,elbow.rotation.x)
  }
  assert.ok(high-min>.55)
})

test('a landing rapidly re-establishes the sole contact without jolting the joints',()=>{
  const p=new Walker([],[]),hero=student(new T.Scene())
  const ankle=hero.root.getObjectByName('leftAnkle')
  let landing=0,jumpSeen=false,settled=false
  for(let i=0;i<180;i++){
    if(i===30)p.jump()
    p.step(1/120,{forward:1,right:0,run:true,low:false,up:false})
    hero.pose(p,i/120,1/120,p.y)
    jumpSeen ||= !p.grounded
    if(p.landed)landing=i
    if(landing && i===landing+14){
      // One supporting foot reaches the floor again by 117ms after impact.
      const height=Math.min(ankle.getWorldPosition(new T.Vector3()).y,
        hero.root.getObjectByName('rightAnkle').getWorldPosition(new T.Vector3()).y)
      assert.ok(height>.061 && height<.10)
      settled=true
    }
  }
  assert.ok(jumpSeen&&settled)
})

test('cyclic Blender channels cross the seam without a speed discontinuity',()=>{
  const h=1e-6
  for(const action of ['Walk','Run','Idle','CrouchWalk','Talk']){
    for(let i=0;i<(action==='Run'||action==='Walk'?10:15);i++){
      const value=t=>clipAngle(action,t,i)
      assert.equal(value(0),value(1))
      assert.ok(Math.abs((value(1)-value(1-h))-(value(h)-value(0)))/h<.003,action+' channel '+i)
    }
  }
})
