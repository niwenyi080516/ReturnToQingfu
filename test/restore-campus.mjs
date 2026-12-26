// Use the actual campus colliders and the same NPC as the playable game.
// No rendered frames or existing browser profiles are needed for this sweep.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {kitPlugin} from '../bundle.mjs'
import {recoverPosition} from '../src/saved-position.ts'
import {Walker} from '../src/motion.ts'
import {garages} from '../src/aerial.ts'
import {axisAt,crossings,depth,mouth,treads} from '../src/crossings.ts'
import {
  ancientTree,campuses,courts,entranceTreads,fields,fieldStairTreads,flagCourt,gardens,
  inBounds,landmarks,locationName,northFieldAccesses,northWestGate,oldFlagCourt,schoolmates,
  southFoot,southPassage,southRearBeds,statue,terraces,training,venus,walkGrade,wang,westLinks,yardGrade,
} from '../src/layout.ts'

const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {loadCourt} from './src/court-kit.ts'
import {inscriptionsReady} from './src/inscriptions.ts'
import {campus} from './src/world.ts'
import {plantGeometry} from './src/planting.ts'
import {understory} from './src/understory.ts'
window.ready=Promise.all([loadCourt(),inscriptionsReady]).then(()=>{
  const scene=new T.Scene(),world=campus(scene),kit=understory
  world.quality(2)
  world.animate(0,new T.Vector3(20,1.6,-30))
  const used=new Set()
  scene.traverse(m=>{
    if(!m.isMesh)return
    for(const key of ['canopy','willow','privet','bermuda'])if(m.material.map===kit[key])used.add(key)
    if(m.name.startsWith('西府海棠花枝'))used.add('crabapple')
    if(m.name.startsWith('Lawn_')&&[0,1].some(i=>m.geometry===plantGeometry('Lawn'+i)))used.add('lawn')
    if(m.name==='Football turf')used.add('football')
  })
  return JSON.stringify({blocks:world.blocks,roots:world.audioTrees,used:[...used]})
})`},plugins:[kitPlugin],bundle:true,write:false,format:'iife',target:'es2022'})
async function loadSite(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try {
    const page=await browser.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||m.text().includes('未加载'))errors.push(m.text().slice(0,200))})
    await page.addScriptTag({content:bundle.outputFiles[0].text})
    const site=JSON.parse(await page.evaluate(()=>window.ready))
    assert.deepEqual(errors,[])
    return site
  } finally { await browser.close() }
}
const {blocks,roots,used}=await loadSite()
assert.deepEqual(used.sort(),['bermuda','canopy','crabapple','football','lawn','privet','willow'])
const player=new Walker([...blocks,wang],[])
const totals={}
const idle={forward:0,right:0,low:false,run:false,up:false}
function check(group,x,z,y=0){
  const p=Object.freeze({x,y,z,heading:-.56,pitch:.23})
  const valid=player.canRestore(p)
  const q=recoverPosition(player,p)
  const msg=group+' '+JSON.stringify(p)+' -> '+JSON.stringify(q)
  assert.ok(q&&player.restore(q),msg)
  if(valid)assert.deepEqual(q,p,msg)
  assert.deepEqual([q.heading,q.pitch],[p.heading,p.pitch],msg)
  assert.deepEqual(recoverPosition(player,q),q,msg)
  player.step(1/120,idle)
  assert.ok(player.grounded&&Math.abs(player.y-q.y)<.001,msg)
  totals[group]=(totals[group]??0)+1
  return q
}
for(const l of landmarks){
  const y=yardGrade(l.x,l.z)
  const q=check('landmarks',l.x,l.z,y)
  assert.deepEqual([q.x,q.y,q.z],[l.x,y,l.z],l.name)
}
for(const route of crossings)for(const s of [-1,1])for(const dx of [-2,-1,0,1,2]){
  for(const tread of treads){
    const z=s*(mouth-tread.start-tread.length/2)
    const q=check('legacy stair openings',route.x+dx,z)
    assert.equal(q.z,s*(mouth+2.4))
    assert.equal(locationName(q.x,q.z,q.y),route.name)
    const r=check('current stair saves',route.x+dx,z,tread.y)
    assert.equal(r.y,tread.y)
  }
  for(let i=0;i<14;i++){
    const z=i*s
    for (const x of new Set([axisAt(route,z)+dx,route.x+dx])){
      const q=check('tunnel bends',x,z,-depth)
      assert.equal(q.y,-depth)
      assert.equal(locationName(q.x,q.z,q.y),route.name)
    }
  }
}
for(const g of garages)for(let i=1;i<=9;i++){
  const x=(g.l+g.r)/2,z=g.n+(g.s-g.n)*i/10,y=walkGrade(x,z)
  assert.equal(check('garage ramps',x,z).y,y)
  check('garage ramps',x,z,y)
}
for(const link of westLinks)for(const s of [-1,1])for(let dx=-5;dx<=5;dx++){
  const q=check('west links',link.x+dx,link.z*s)
  assert.equal(q.z,s*link.door)
  assert.equal(q.y,yardGrade(q.x,q.z))
}
function stair(x,z){
  const q=check('raised stairs',x,z)
  assert.deepEqual([q.x,q.z],[x,z])
}
for(const t of northFieldAccesses.flatMap(fieldStairTreads))stair(t.x,t.z)
for(const c of campuses) for(const t of entranceTreads(c.rear-c.sign*6.5,c.sign))stair(0,t.z)
for(const s of [-1,1])for(let i=0;i<southPassage.steps;i++){
  stair(s*(southPassage.inner+southPassage.outer)/2,southFoot-(i+.5)*southPassage.tread)
}
for(const {x,z} of roots) if(inBounds(x,z))check('tree sites',x,z,yardGrade(x,z))
for(const p of [...fields,...courts,...terraces,...gardens,...southRearBeds,...schoolmates,
  ancientTree,statue,venus,oldFlagCourt,flagCourt,training])check('courts and gardens',p.x,p.z)
for(let x=-67;x<=72;x++)check('north dorm frontage',x,-187)
for(let x=-67;x<=67;x++)check('south front wings',x,77)
for(const s of [-1,1])for(const x of [-46.5,46.5])check('gates',x,s*9.7)
check('gates',northWestGate.boothX,northWestGate.boothZ)
console.log('Restored foliage:',used.join(', '))
console.log('Site checks:',Object.values(totals).reduce((a,b)=>a+b),totals)
