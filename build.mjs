import { build } from 'esbuild'
import { pagesPlugin } from './tools/pages-assets.mjs'
import { resolve } from 'node:path'
import { kitPlugin } from './bundle.mjs'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n')
const web=process.argv.indexOf('--pages'),out=web>=0?resolve(process.argv[web+1]||'dist/pages'):'dist',pages=web>=0?pagesPlugin(out):null
const { outputFiles } = await build({
  entryPoints: ['src/boot.ts'],
  plugins: pages?[pages.plugin,kitPlugin]:[kitPlugin],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  target: 'es2022',
})
const html = read('src/index.html')
  .replace('/*css*/', () => read('src/style.css'))
  .replace('/*app*/', () => outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
  .replace('<!--license-->', () => '<!--\n' + read('node_modules/three/LICENSE')+'\n'+read('node_modules/meshoptimizer/LICENSE.md') + '\n-->')
mkdirSync(out, { recursive: true })
writeFileSync(resolve(out,'index.html'), html)
if(pages)writeFileSync(resolve(out,'manifest.json'),JSON.stringify({entry:'index.html',assets:pages.records.sort((a,b)=>a.file.localeCompare(b.file))},null,2))
if (process.argv.includes('--serve'))
  createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(html)
  }).listen(5173, '127.0.0.1', () => console.log('http://127.0.0.1:5173/'))
