// Snapshot actual geometry-derived collision silhouettes before Blender visibility baking.
// QINGFU_CHROMIUM=/path/to/chrome node art/capture_skylight.mjs
import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { kitPlugin } from '../bundle.mjs'
const src=`
import * as THREE from 'three'
import { loadStudents, loadCourt } from './src/court-kit.ts'
import { inscriptionsReady } from './src/inscriptions.ts'
import { campus } from './src/world.ts'
await Promise.all([loadStudents(), loadCourt(), inscriptionsReady])
const {blocks}=campus(new THREE.Scene())
const round=v=>Math.round(v*100)/100
const solids=blocks.filter(b=>b.top-b.bottom>=2 && Math.min(b.w,b.d)>2)
const grove=blocks.filter(b=>Math.abs(b.w-b.d)<.001 && b.w>.15 && Math.abs((b.top-b.bottom)/b.w-.77/.073)<.001)
window.proxy={solids:solids.map(b=>[b.x,b.z,b.w,b.d,b.bottom,b.top].map(round)),grove:grove.map(b=>[b.x,b.z,b.bottom,b.w/.073].map(round))}
`
const root=resolve('.'), {outputFiles}=await build({absWorkingDir:root,stdin:{contents:src,resolveDir:root,loader:'ts'},bundle:true,write:false,format:'esm',minify:true,plugins:[kitPlugin]})
const folder=mkdtempSync(join(tmpdir(),'qingfu-sky-')), file=join(folder,'snapshot.html')
writeFileSync(file,'<!doctype html><script type=module>'+outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>')
const browser=await chromium.launch({...(process.env.QINGFU_CHROMIUM?{executablePath:process.env.QINGFU_CHROMIUM}:{channel:'chrome'}),args:['--no-sandbox']})
try {
 const page=await browser.newPage();page.on('pageerror',e=>console.error(e))
 await page.goto(pathToFileURL(file).href);await page.waitForFunction(()=>window.proxy,undefined,{timeout:180000})
 const snapshot=await page.evaluate(()=>window.proxy)
 if(snapshot.solids.length<30||snapshot.grove.length<100)throw Error('Incomplete campus proxy')
 writeFileSync('art/skylight-proxies.json',JSON.stringify(snapshot)+'\n')
 console.log('Actual building masses:',snapshot.solids.length,'broadleaf crowns:',snapshot.grove.length)
} finally {await browser.close();rmSync(folder,{recursive:true,force:true})}

