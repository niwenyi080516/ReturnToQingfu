// Actual native gameplay layout, landed grass geometry plus individual tip positions,
// not just a list of authored mathematical exclusion rectangles. CPU test, no renderer.
import {build} from 'esbuild'
import {kitPlugin} from '../bundle.mjs'
import {chromium} from 'playwright-core'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const program=await build({stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three';import {loadCourt} from './src/court-kit.ts';import {campus} from './src/world.ts';import {inscriptionsReady} from './src/inscriptions.ts'
 import {fields,courts,training,groundLevel,northDeckPieces,northApronTrees,trackRoadAprons} from './src/layout.ts';import {plantGeometry} from './src/planting.ts'
 window.readout=Promise.all([loadCourt(),inscriptionsReady]).then(()=>{const scene=new T.Scene(),w=campus(scene);w.quality(2);const parent=scene.getObjectByName('Campus lawn'),stats=scene.userData.lawnGeometry
 const found=new Set,m=new T.Matrix4(),v=new T.Vector3(),e=new T.Vector3(),problems=[],diagnostics={total:0,near:0,tips:0,roots:0,tipEncroach:0}
 const zones=[...northDeckPieces(),...[...trackRoadAprons.filter(p=>p.z>0),...fields,...courts,training].map(p=>({l:p.x-p.w/2,r:p.x+p.w/2,n:p.z-p.d/2,s:p.z+p.d/2}))]
 const contains=(x,z,rect,tol)=>x>=rect.l-tol&&x<=rect.r+tol&&z>=rect.n-tol&&z<=rect.s+tol
 for(let z=-275;z<=265;z+=15)for(let x=-300;x<235;x+=15){w.animate(0,e.set(x,groundLevel(x,z)+1.61,z))
  for(const o of parent.children){if(!o.visible||!o.isInstancedMesh||found.has(o.name))continue;found.add(o.name);const k=Number(o.name.split('_').at(-1));const neo=plantGeometry('Lawn'+k),mid=plantGeometry('LawnMid'+k)
   if(o.geometry!==neo&&o.geometry!==mid) throw Error('Unexpected lawn geometry '+o.name)
   if(!neo||!mid)throw Error('Missing live Blender lawn assets '+k)
   for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);const b=m.elements,xx=b[12],yy=b[13],zz=b[14];diagnostics.total++
    const nears=zones.filter(r=>contains(xx,zz,r,.75));if(!nears.length)continue;diagnostics.near++
    if(nears.some(r=>contains(xx,zz,r,-.008))&&yy>groundLevel(xx,zz)+.008){diagnostics.roots++;if(problems.length<3)problems.push(['root',xx,yy,zz])}
    for(const g of [neo,mid]){const pos=g.attributes.position;for(let j=0;j<pos.count;j++){if(pos.getY(j)<=.025)continue;diagnostics.tips++;v.fromBufferAttribute(pos,j).applyMatrix4(m);if(nears.some(r=>contains(v.x,v.z,r,-.008))&&v.y>groundLevel(v.x,v.z)+.008){diagnostics.tipEncroach++;if(problems.length<3)problems.push(['tip',v.x,v.y,v.z,xx,yy,zz])}}}
   }
  }
 }
 w.animate(1,e.set(-101,3,-154))
 const six=northApronTrees.map(a=>({x:a.x,z:a.z,wells:0}));scene.traverse(o=>{if(!o.isInstancedMesh||!o.name.startsWith('石材树池与透水箅'))return;for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);for(const t of six)if(Math.hypot(t.x-m.elements[12],t.z-m.elements[14])<.001)t.wells++}})
 return {stats,found:found.size,diagnostics,six,problems,blocks:w.blocks.length,seats:w.seats.length}
 })`},plugins:[kitPlugin],bundle:true,write:false,format:'iife',target:'es2022'})
const b=await chromium.launch({headless:true,...(process.env.QINGFU_CHROMIUM?{executablePath:process.env.QINGFU_CHROMIUM}:{channel:'chrome'}),args:['--no-sandbox','--disable-dev-shm-usage']})
try{const p=await b.newPage();p.on('pageerror',console.error);await p.addScriptTag({content:program.outputFiles[0].text});const r=await p.evaluate(()=>window.readout);console.log(JSON.stringify(r));if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(r,null,2));assert.equal(r.diagnostics.total,r.stats.north+r.stats.south);assert.ok(r.diagnostics.near>0&&r.diagnostics.tips>10000);assert.equal(r.diagnostics.roots,0);assert.equal(r.diagnostics.tipEncroach,0);assert.ok(r.six.every(t=>t.wells===1))}finally{await b.close()}
