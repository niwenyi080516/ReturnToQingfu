import { build } from 'esbuild'
import { kitPlugin } from './bundle.mjs'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n')
const { outputFiles } = await build({
  entryPoints: ['src/boot.ts'],
  plugins: [kitPlugin],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  target: 'es2022',
})
const html = read('src/index.html')
  .replace('/*css*/', () => read('src/style.css'))
  .replace('/*app*/', () => outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
  .replace('<!--license-->', () => '<!--\n' + read('node_modules/three/LICENSE') + '\n-->')
mkdirSync('dist', { recursive: true })
writeFileSync('dist/index.html', html)
if (process.argv.includes('--serve'))
  createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(html)
  }).listen(5173, '127.0.0.1', () => console.log('http://127.0.0.1:5173/'))
