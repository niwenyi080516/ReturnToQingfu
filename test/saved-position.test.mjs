import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Walker} from '../src/motion.ts'
import {crossings,mouth,depth,axisAt} from '../src/crossings.ts'
import {westLinks,yardGrade,walkGrade,limits} from '../src/layout.ts'
import {garages} from '../src/aerial.ts'
import {recoverPosition} from '../src/saved-position.ts'

const at=(x,z,y=0)=>({x,y,z,heading:1.25,pitch:-.35})
const barrier=(x,z,w=.36,d=.36)=>({x,z,w,d,bottom:0,top:6})

test('flat saves over either stairwell exit on the original side and survive a second load',()=>{
  const w=new Walker([],[])
  for(const c of crossings)for(const side of [-1,1]){
    for(const dx of [-1.6,0,1.6]){
      const old=Object.freeze(at(c.x+dx,19*side))
      const landing=at(old.x,(mouth+2.4)*side)
      assert.deepEqual(recoverPosition(w,old),landing)
      assert.deepEqual(recoverPosition(w,landing),landing)
    }
    const underground=at(axisAt(c,0),0,-depth)
    assert.deepEqual(recoverPosition(w,underground),underground)
  }
})

test('west links use the grade of each doorstep and choose the side matching the old position',()=>{
  for(const l of westLinks)for(const s of [-1,1])for(const dx of [-1,0,1]){
    const w=new Walker([barrier(l.x,l.z*s,l.w,l.d)],[])
    const x=l.x+(dx<0?-1:1)*(l.w/2+2),z=s*l.door
    assert.deepEqual(recoverPosition(w,at(l.x+dx,l.z*s)),at(x,z,yardGrade(x,z)))
  }
})

test('garage ramps use their sloped surface and valid underground positions stay underground',()=>{
  for(const g of garages){
    const x=(g.l+g.r)/2,z=(g.n+g.s)/2,sloped=at(x,z,walkGrade(x,z))
    const w=new Walker([],[])
    assert.deepEqual(recoverPosition(w,at(x,z)),sloped)
    assert.deepEqual(recoverPosition(w,sloped),sloped)
  }
})

test('occupied destinations are checked before use and corrupt saves stay invalid',()=>{
  const w=new Walker([barrier(43.3,mouth+2.4),barrier(12,-59)],[])
  const p=recoverPosition(w,at(43.3,19))
  assert.ok(p && w.restore(p) && p.z>mouth && Math.abs(p.x-43.3)<=2.4)
  const q=recoverPosition(w,at(12,-59))
  assert.ok(q && w.restore(q) && Math.hypot(q.x-12,q.z+59)<2)
  for(const bad of [null,{},[],at(NaN,19),at(0,19,Infinity),at(limits.right+1,25),at(0,113,90),
    {...at(43.3,19),x:'43.3'},{...at(43.3,19),pitch:null}])
    assert.equal(recoverPosition(w,bad),null)
})
