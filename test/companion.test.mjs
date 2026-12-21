import test from 'node:test'
import assert from 'node:assert/strict'
import { Companion, stops } from '../src/companion.ts'
import { Walker } from '../src/motion.ts'
import { classmate } from '../src/layout.ts'

const dt=1/120
const idle={forward:0,right:0,low:false,up:false,run:false}
function setup(blocks=[],saved){
 const p=new Walker(blocks,[])
 p.reset({name:'校训石旁',x:classmate.x-2,z:classmate.z,heading:-Math.PI/2})
 return {p, c:new Companion(blocks,saved)}
}
function tick(p,c,seconds,input=idle){
 for(let i=0;i<Math.round(seconds/dt);i++){
   p.step(dt,input);c.step(p,dt)
 }
}
test('starts alone, only follows by invitation, can wait, reunite and leave',()=>{
 const {p,c}=setup()
 const start=c.walker.x
 tick(p,c,.2)
 assert.equal(c.mode,'idle')
 assert.equal(c.walker.x,start)
 assert.equal(c.invite(p),true)
 tick(p,c,2.6,{...idle,forward:1})
 assert.ok(c.walker.x<start-4)
 assert.ok(p.x<c.walker.x-1.1)
 c.wait()
 const wait=c.walker.x
 tick(p,c,1.3,{...idle,forward:1})
 assert.equal(c.walker.x,wait)
 assert.equal(c.invite(p),false)
 tick(p,c,1.45,{...idle,forward:-1})
 assert.equal(c.invite(p),true)
 c.leave()
 assert.equal(c.mode,'idle')
 assert.equal(c.walker.x,wait)
 c.home()
 assert.equal(c.walker.x,start)
})
test('footprints require a physically present companion and persist without duplicates',()=>{
 const {p,c}=setup([],['flag','flag','unknown'])
 assert.deepEqual([...c.stamps],['flag'])
 assert.equal(c.claim(p),undefined)
 assert.ok(c.invite(p))
 c.goal='motto'
 assert.equal(c.claim(p).id,'motto')
 assert.equal(c.goal,null)
 assert.equal(c.claim(p),undefined)
 assert.equal(c.stamps.size,2)
 assert.ok(c.gesture>1)
 c.home()
 assert.deepEqual([...c.stamps],['flag','motto'])
 assert.equal(stops.length,5)
})
test('a wall blocks interaction, but NPC can follow a walked route around it',()=>{
 const wall={x:3.7,z:-52,w:.2,d:5.7,bottom:0,top:3}
 const {p,c}=setup([wall])
 assert.equal(c.invite(p),false)
 p.reset({name:'inside',x:4.9,z:-48.9,heading:Math.PI})
 assert.equal(c.invite(p),true)
 tick(p,c,1.6,{...idle,forward:1})
 p.heading=-Math.PI/2
 tick(p,c,1.2,{...idle,forward:1})
 p.heading=0
 tick(p,c,2.3,{...idle,forward:1})
 assert.equal(c.mode,'following')
 assert.ok(c.walker.x<3.2 && c.walker.z<-48.4)
})
test('losing the player waits instead of warping',()=>{
 const {p,c}=setup()
 c.invite(p)
 p.z+=31
 c.step(p,dt)
 assert.equal(c.mode,'waiting')
 assert.equal(c.walker.z,classmate.z)
 assert.equal(c.separation,true)
 c.takeNotice()
 assert.equal(c.separation,false)
})
