// Render the same Three.js scene and camera tracks as the in-game tour.
// No screen recording or real-time frame pacing is needed.
import { build } from 'esbuild'
import { kitPlugin } from './bundle.mjs'
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const out = process.argv.slice(2).find((a) => !a.startsWith('--')) || 'renders'
const audit = process.argv.includes('--inspect')
const video = process.argv.includes('--video')
const preview = process.argv.includes('--preview')
const width = preview ? 960 : 1920
const height = preview ? 408 : 816
const fps = 24
mkdirSync(out, { recursive: true })
const program = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
    import * as T from 'three'
    import {loadCourt} from './src/court-kit.ts'
    import {campus} from './src/world.ts'
    import {daylight} from './src/light.ts'
    import {film} from './src/film.ts'
    import {backdrop} from './src/backdrop.ts'
    import {shots, compose, seconds} from './src/tour.ts'
    const inspect=${audit}
    if(inspect) for(const [name,start,target,light] of [
      ['教学楼',[16,1.65,-66],[27,5,-74],1],
      ['林荫道',[8.4,1.65,-34],[10,2.8,-57],0],
      ['石刻',[-5,1.8,-48],[0,1.6,-53],1],
      ['庭院',[4,1.65,-98],[19,3,-118],0],
      ['教学楼夜景',[16,1.65,-66],[27,5,-74],2],
      ['看台',[-182,1.65,142],[-193,2.3,150],1],
      ['南区全景',[-212,77,237],[-81,0,83],1],
      ['中轴',[-235,66,18],[14,1,0],0],
      ['西侧楼群',[-353,43,-18],[-246,5,-98],1],
      ['教学区',[114,72,-14],[-8,1,-92],1],
      ['夜航',[-255,86,-155],[-44,0,-21],2],
      ['校门',[7,1.74,-2],[0,4.2,-21],0],
      ['拱廊灯下',[1.1,1.3,-70],[0,4.1,-82],3],
      ['雨后正门',[-2.2,1.35,1],[1,4.5,-21],3],
      ['中庭回望',[-3,1.7,-113],[0,2.15,-105],1],
      ['西水院',[-39,1.61,-101.2],[-35,0.65,-105],0],
      ['东桥头',[35,1.68,-99.7],[35,0.38,-106],1],
      ['窗沿',[24,1.7,-120],[21,3.4,-122.5],0],
      ['雕像细节',[1.76,2.89,-101.6],[0,2.87,-105],1],
      ['水院夜色',[26.3,0.86,-103.35],[36,1.55,-105.7],2],
      ['雕像原位',[5.8,1.59,-94.6],[-1.1,5.37,-105],0],
      ['后院登场',[-75.8,-0.9,157],[-84.1,-0.93,157],0],
      ['广场登场',[-75.3,1.68,80.6],[-85,0.7,82],0],
      ['后院回望',[-94.3,2.3,161.3],[-83.2,-0.88,157],0],
      ['升旗台',[-176,2.15,-86],[-195.8,7.45,-93],0],
      ['五星红旗',[-189.9,13.5,-92.5],[-195.8,13,-93.8],0],
      ['临街铁艺',[-51.25,1.44,-4.8],[-56,1.2,-9.7],0],
      ['近看蔷薇',[-55.3,1.48,-8.3],[-56,1.33,-9.7],1]
    ]) shots.push({name,start,end:start,target,fov:52,light})
    window.ready=loadCourt().then(()=>{
    const renderer=new T.WebGLRenderer({antialias:true})
    renderer.info.autoReset=false
    renderer.setSize(innerWidth,innerHeight)
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.shadowMap.enabled=true
    renderer.shadowMap.autoUpdate=false
    renderer.shadowMap.type=T.PCFSoftShadowMap
    const scene=new T.Scene(), camera=new T.PerspectiveCamera(42,innerWidth/innerHeight,.1,2000)
    const lighting=daylight(scene)
    const world=campus(scene)
    if(inspect) console.log('Blender',JSON.stringify(scene.userData.court))
    const picture=film(renderer,scene,camera,world.pavement)
    backdrop(scene)
    picture.resize(2)
    let light=-1
    window.shotNames=shots.map(s=>s.name)
    window.duration=seconds
    window.draw=(index,progress)=>{
      const shot=shots[index]
      if(light!==shot.light) {
        light=shot.light
        world.illuminate(lighting.select(renderer,light),light===3)
      }
      picture.focus(compose(camera,shot,progress))
      if(lighting.follow(camera)) renderer.shadowMap.needsUpdate=true
      world.animate((index+progress)*seconds,camera.position)
      renderer.info.reset()
      picture.render()
      if(inspect){
        renderer.info.reset()
        picture.render()
        const {calls,triangles}=renderer.info.render
        console.log(shot.name, calls, triangles)
      }
      return renderer.domElement.toDataURL('image/jpeg',.965).split(',')[1]
    }
    })`,
  },
  plugins: [kitPlugin],
  bundle: true,
  write: false,
  format: 'iife',
})
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
let encoder
try {
  const page = await browser.newPage({ viewport: { width, height } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (audit && m.type() === 'log') console.log(m.text())
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addScriptTag({ content: program.outputFiles[0].text })
  await page.evaluate(() => window.ready)
  const { names, seconds } = await page.evaluate(() => ({ names: window.shotNames, seconds: window.duration }))
  if (!names) throw Error(errors.join('\n') || 'Scene initialization failed')
  const frames = seconds * fps
  let finished
  if (video) {
    const total = seconds * names.length
    encoder = spawn(
      process.env.FFMPEG || 'ffmpeg',
      [
        '-n',
        '-hide_banner',
        '-loglevel',
        'error',
        '-f',
        'image2pipe',
        '-framerate',
        String(fps),
        '-c:v',
        'mjpeg',
        '-i',
        '-',
        '-vf',
        `fade=in:d=0.55,fade=out:st=${total - 0.78}:d=0.75`,
        '-an',
        '-c:v',
        'libx264',
        '-crf',
        '16',
        '-preset',
        'fast',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        join(out, 'ReturnToQingfu.mp4'),
      ],
      { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true },
    )
    await once(encoder, 'spawn')
    finished = once(encoder, 'close')
  }
  for (const [index, name] of names.entries()) {
    for (const f of video ? Array.from({ length: frames }, (_, i) => i) : [frames / 2]) {
      const jpg = Buffer.from(await page.evaluate(([i, t]) => window.draw(i, t), [index, f / frames]), 'base64')
      if (errors.length) throw Error(errors.join('\n'))
      if (f === frames / 2) writeFileSync(join(out, `${index + 1}-${name}.jpg`), jpg)
      if (encoder && !encoder.stdin.write(jpg)) await once(encoder.stdin, 'drain')
    }
    if (!audit) console.log(name)
  }
  if (encoder) {
    encoder.stdin.end()
    if ((await finished)[0] !== 0) throw Error('Video encoding failed')
  }
} finally {
  if (encoder && encoder.exitCode === null) encoder.kill()
  await browser.close()
}
