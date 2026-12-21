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
    import {inscriptionsReady} from './src/inscriptions.ts'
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
      ['近看蔷薇',[-55.3,1.48,-8.3],[-56,1.33,-9.7],1],
      ['体育馆前路',[-191,2.66,-161.5],[-151,0.14,-161.5],0],
      ['西便门直路',[-204,3.1,-214],[-204,0,-167],0],
      ['北围栏',[-251,2.94,-238],[-187,0,-238],0],
      ['西围栏',[-273,2.64,-231],[-273,0,-195],0],
      ['海棠庭院',[-266,2.8,-155.5],[-226,1.8,-155.5],0],
      ['临街校道',[-267,2.85,-14.5],[-231,0,-14.5],0],
      ['西便门路口',[-209.6,3.6,-15],[-178,0,-42],0],
      ['海棠花池',[-265,2.62,-87.3],[-253.5,1.73,-95.1],0],
      ['树池细节',[-262.1,2.13,-161.2],[-259.5,0.05,-162.4],0],
      ['北区俯瞰',[-194,257,-100],[-187,0,-118],0]
    ]) shots.push({name,start,end:start,target,fov:52,light})
    if(inspect && ${process.argv.includes('--district')}) shots.splice(0,shots.length-10)
    if(inspect && ${process.argv.includes('--links')}) {
      shots.length=0
      for(const [name,start,target,light=0] of [
        ['体育馆北路',[-81,3,-238],[-46,.3,-238]],
        ['后院东路',[79,3.1,-238],[79,.5,-202]],
        ['东西直路',[-86,3.5,-161.5],[-52,.3,-161.5]],
        ['西通道北口',[-64,2.25,-32.5],[-64,.4,-19]],
        ['西通道南口',[-67.5,3.1,33.7],[-63.5,.65,20]],
        ['东通道北口',[43,2.35,-33],[43,.6,-20]],
        ['东通道南口',[45.3,2.15,32.5],[43.2,.6,20]],
        ['弯道',[-63.6,-2.2,-12.3],[-61.45,-2.4,0]],
        ['南区缓坡',[79,2.65,92],[79,-1.6,124]],
        ['南区后路',[-123,4.3,241.3],[-85,-1.43,241.2]],
        ['东口下行',[43.33,1.7,-26.5],[43.33,-2.4,-17]],
        ['东口出站',[43,-2.3,12.5],[43,.44,23.5]],
        ['北区俯瞰',[-88,338,-148],[-84,0,-131]],
        ['地道全景',[-21,116,41],[-14,0,2]],
        ['南区俯瞰',[-88,338,148],[-84,0,131]],
      ]) shots.push({name,start,end:start,target,fov:52,light})
    }
    if(${process.argv.includes('--roads')}) {
      const select = name => shots.find(s => s.name === name)
      shots.splice(0, shots.length,
        {name:'体育馆北路',start:[-84,3.65,-238],end:[-71,2.45,-238],target:[-43,.8,-238],fov:52,light:0},
        {name:'后院东路',start:[79,3.1,-239],end:[79,2.4,-226],target:[79,.94,-199],fov:52,light:0},
        select('后院直路'),select('广场下行'),select('陇原长廊'),
        {name:'东通道南口',start:[47.7,3,36],end:[43.3,2.3,32.3],target:[43.3,.6,20],fov:52,light:0},
        {name:'东口下行',start:[43.3,1.74,26.4],end:[43.3,.35,22.3],target:[43.3,-2.55,15.4],fov:56,light:0},
        select('南区缓坡'))
    }
    if(inspect && ${process.argv.includes('--detail')}) {
      shots.length=0
      for(const [name,start,target,light=0,fov=48] of [
        ['车棚与东通道',[46.2,2.22,-18.6],[49.8,1.15,-24.3]],
        ['自行车',[46.57,1.13,-22.38],[49.12,.81,-24.48],0,42],
        ['长椅',[-11.45,1.34,-46.83],[-15,.59,-49],0,37],
        ['海棠院',[-262.3,1.9,-157.3],[-239,4.25,-172.6]],
        ['北墙宿舍',[-76.7,2.08,-238],[-41,3,-232]],
        ['宿舍近窗',[-61.5,1.8,-233.6],[-54.5,2.71,-229]],
        ['南区东路',[79,2.36,93],[76,.94,115]],
        ['西楼侧墙',[-268.5,2.34,-120],[-258,3.2,-113]],
        ['路灯暮色',[-11.5,2.55,-32.5],[-8.6,3.35,-35],2,54],
        ['东通道南口',[42,2.4,31.5],[47,.95,23.5]],
        ['北区校道',[-193,2.14,-161.5],[-158,2,-162]],
        ['北区广场',[-18,2.1,-36],[-1,3,-63],1],
        ['西楼日暮',[-269,2.13,-124],[-261,5,-117],2],
        ['后院门厅',[-35,2,-166],[-42,1.75,-171.5],0,44],
        ['南区反向',[66,2.4,19],[50,1.4,25.5],1],
        ['车架近景',[46.39,1.09,-25.42],[49.08,.696,-24.55],0,38],
        ['北区车棚',[50.2,1.48,-29.41],[53,.984,-24.5],1,45],
        ['校道林荫',[-203.5,1.72,-149],[-202.6,3.1,-110],0,55],
        ['门前路口',[-65.3,1.6,-9.27],[-74,1.13,-5.68],1,39],
      ]) shots.push({name,start,end:start,target,fov,light})
    }
    if(${process.argv.includes('--precision')}) {
      shots.length=0
      for(const [name,start,end,target,fov,light] of [
        ['东通道南口',[39,2.6,32],[43,2.16,31],[47,.95,23.5],48,0],
        ['车架近景',[46.24,1.34,-25.98],[46.54,.89,-24.86],[49.08,.696,-24.55],38,0],
        ['广场长椅',[-11.95,1.48,-46.25],[-10.95,1.2,-47.41],[-15,.59,-49],37,0],
        ['校道树影',[-203.5,1.95,-154],[-203.5,1.69,-144],[-202.6,3.1,-110],55,0],
        ['宿舍窗台',[-62.9,1.65,-234],[-60.1,1.95,-233.2],[-54.5,2.71,-229],48,0],
        ['后院门厅',[-33.5,2.32,-166],[-36.5,1.68,-166],[-42,1.75,-171.5],44,0],
        ['门前路口',[-64.2,1.8,-9.12],[-66.4,1.4,-9.42],[-74,1.13,-5.68],39,1],
        ['路灯暮色',[-12.1,2.33,-33.3],[-10.9,2.77,-31.7],[-8.6,3.35,-35],54,2],
      ]) shots.push({name,start,end,target,fov,light})
    }
    window.ready=Promise.all([loadCourt(), inscriptionsReady]).then(()=>{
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
