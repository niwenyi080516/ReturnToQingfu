import {closeCrownState,crownSection,crownSurface,foregroundCrown} from './field-canopy.ts'
import {plantPoplar} from './field-botany.ts'
import { aerialDetails } from './aerial-model.ts'
import { eastStreet, eastShift, eastWing, onNewPaving } from './aerial.ts'
import {reflectiveGlazing} from './pane-optics.ts'
import { groundSurvey, mountEdges, rectAt } from './ground-edges.ts'
import { lawnKit } from './lawn.ts'
import { footballGrass, pitchLevel } from './pitch.ts'
import { bermudaClump, understory } from './understory.ts'
import { rubberFinish, rubberRoughness } from './rubber.ts'
import { motto } from './inscriptions.ts'
import {
  bleachers, limits, westGardens,
  flagCourt, oldFlagCourt, oldFlagTrees,
  clearApproach,
  gardens, southRearBeds,
  terraces,
  plazaTrees,
  onYellowPath,
  buildings,
  fields, northTrackWalk, trackRoadAprons,
  gym,
  courts,
  ancientTree,
  statue, venus, training, inTraining,
  backHalls,
  diningHalls,
  dormEntrances,
  hallHeight,
  facadeBays,
  campuses, mainGate, entranceZ, roadsideFenceZ, northWestGate, northRearGate,
  westCourts,
  westLinks,
  heritageGate,
  courtTrees,
  southCourt,
  sideGrade,
  spineRoad,
  northRoads, campusRoads, onCampusRoad, rearBank, fenceTrees, fieldRise, terrace, onTerrace, inWestGarden,
  groundLevel, gradeX, gradeZ, westRise, westAisles, northDeck, eastEntries, southEntries, entryWidth, fieldVerge,
  northApronTrees, northFieldAccessAt, northFieldAccesses, northDeckPieces, fieldAccessRect, fieldStairTreads, trackRailSegments,
  southFoot,
  southTrees,
  northPassage,
  yardGrade,
} from './layout.ts'
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { groveGeometry, groveMaterial, planting, shrubLayout } from './landscape.ts'
import { crownCells, flowerGeometry, plantGeometry, windInLeaves } from './planting.ts'
import { buildHeritageGate } from './heritage.ts'
import { buildSiteworks } from './siteworks.ts'
import { cutOpenings, nearOpening, surfaceCuts } from './crossings.ts'
import { buildUnderpasses } from './underpasses.ts'
import { buildDrives } from './drives.ts'
import { treeWells, type TreeSite } from './orchard.ts'
import { perimeter } from './ironwork.ts'
import { buildAccessGates } from './access-gates.ts'
import { streetModels } from './street.ts'
import { siteDetail } from './site-detail.ts'
import { facilityKit, type FacilityPlace } from './facilities.ts'
import { courtKit } from './court-kit.ts'
import { northCampus } from './north.ts'
import { portico } from './portico.ts'
import { wetPavement } from './reflections.ts'
import { massing } from './massing.ts'
import { hippedTiles } from './roofing.ts'
import {sectionAt,envelopePiece} from './envelope-kit.ts'
import {glazedRoof} from './envelope-roof.ts'
import {roofSet} from './envelope-lod.ts'
import {wallChambers,chamberSet} from './architectural-bays.ts'
import {sportsTextile} from './sports-textiles.ts'
import {gymCurtain,gymFlashing,gymStandingSeam} from './gym-envelope.ts'
import { cinematicPines, mottoGeometry, stoneTextures } from './cinematic-models.ts'
import { paverMaterial } from './paver-material.ts'
import { taperedBough, broadleafSpray, broadleafTrunk } from './tree-detail.ts'
import { season } from './season.ts'
import {SolidCells} from './solid-cells.ts'
import {packNormals} from './packed-static.ts'
import { staticBatch,spatialInstances } from './scene-batches.ts'
import { classrooms, glazing, siteLight, stoneFinish, sward } from './surfaces.ts'
import type { Block, Seat } from './motion.ts'

function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, linear = false) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = linear ? T.NoColorSpace : T.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

// Both the offline GLB exporter and the interactive game drain exactly this iterator.
export function campus(scene:T.Scene,editable=false){const job=assembleCampus(scene,editable);let s=job.next();while(!s.done)s=job.next();return s.value}
export async function campusInteractive(scene:T.Scene,progress:(phase:string)=>void=()=>{}){
  const job=assembleCampus(scene,false);let mark=performance.now(),s=job.next()
  while(!s.done){if(performance.now()-mark>=22){progress(s.value);await new Promise<void>(resolve=>setTimeout(resolve,0));mark=performance.now()}s=job.next()}
  return s.value
}
function* assembleCampus(scene:T.Scene,editable:boolean){
  let section = '场地与道路'
  const blocks: Block[] = [],
    seats: Seat[] = []
  let seed = 77
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const grainBump = paint(
    128,
    128,
    (c) => {
      c.fillStyle = '#808080'
      c.fillRect(0, 0, 128, 128)
      for (let i = 0; i < 4200; i++) {
        const v = 96 + Math.floor(rand() * 64)
        c.fillStyle = `rgb(${v},${v},${v})`
        c.fillRect(rand() * 128, rand() * 128, 1 + rand() * 2, 1 + rand() * 2)
      }
    },
    true,
  )
  grainBump.wrapS = grainBump.wrapT = T.RepeatWrapping
  const glassSet = new Set(['#528198', '#6c90a2', '#668d9f', '#638496', '#5e8296', '#52778a', '#5d869b'])
  const bronzeSet = new Set(['#513d31', '#3b2d24', '#271f22', '#634435', '#967042', '#8e6a3f'])
  const metalSet = new Set([
    '#354455',
    '#7e8b94',
    '#a8b4bd',
    '#536776',
    '#2e5d47',
    '#3f6b56',
    '#8d979f',
    '#31566b',
    '#303c42',
    '#93a5a7',
    '#aab2b6',
    '#65787a',
  ])
  const stoneSet = new Set([
    '#e7d4b3',
    '#dcc7a4',
    '#cfc4ae',
    '#b5aa94',
    '#7d766b',
    '#e2d8c3',
    '#f5ebd2',
    '#e4ab60',
    '#c7bea9',
    '#e2d6be',
    '#c5baa4',
    '#968e7f',
  ])
  const mat = (
    color: string,
    map: T.Texture | null = null,
    opts: T.MeshStandardMaterialParameters = {},
  ): T.MeshStandardMaterial => {
    const key = color.toLowerCase()
    const base: T.MeshStandardMaterialParameters = { color, map, roughness: 0.86, metalness: 0 }
    if (!map) {
      if (glassSet.has(key)) Object.assign(base, { roughness: 0.14, metalness: 0.35, envMapIntensity: 1.55 })
      else if (bronzeSet.has(key))
        Object.assign(base, {
          roughness: 0.31,
          metalness: 0.69,
          envMapIntensity: 1.6,
          bumpMap: grainBump,
          bumpScale: 0.018,
        })
      else if (metalSet.has(key))
        Object.assign(base, { roughness: 0.36, metalness: 0.62, envMapIntensity: 1.1 })
      else if (key === '#d4281a')
        Object.assign(base, { roughness: 0.24, metalness: 0.28, envMapIntensity: 1.25 })
      else if (key === '#fff6c6')
        Object.assign(base, { roughness: 0.22, emissive: '#ffe6a0', emissiveIntensity: 0.45 })
      else if (key === '#dec8a3' || key === '#477c80') Object.assign(base, { roughness: 0.43 })
      else if (stoneSet.has(key))
        Object.assign(base, { roughness: 0.84, metalness: 0.02, bumpMap: grainBump, bumpScale: 0.012 })
      else if (key === '#93502e' || key === '#684936')
        Object.assign(base, { roughness: 0.65, bumpMap: grainBump, bumpScale: 0.016 })
    }
    return new T.MeshStandardMaterial({ ...base, ...opts })
  }
  const colors = new Map<string, T.Material>()
  const solidCells=new SolidCells()
  const batches = new Map<T.Material, T.BufferGeometry[]>()
  // Elevate a whole object together, including geometry which extends past its footprint.
  let baseY = 0
  function atGrade(x: number, z: number, build: () => void) {
    const previous = baseY
    baseY = yardGrade(x, z)
    build()
    baseY = previous
  }
  function part(g: T.BufferGeometry, m: string | T.Material, x: number, y: number, z: number) {
    if (typeof m === 'string') {
      if (!colors.has(m)) colors.set(m, mat(m))
      m = colors.get(m)!
    }
    if (!batches.has(m)) batches.set(m, [])
    g.name = section
    batches.get(m)!.push(g.translate(x, y + baseY, z))
  }
  function block(x: number, z: number, w: number, d: number, top: number, bottom = 0) {
    blocks.push({ x, z, w, d, top: top + baseY, bottom: bottom + baseY })
  }
  function box(
    m: string | T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    solid = false,
  ) {
    part(new T.BoxGeometry(w, h, d), m, x, y, z)
    if (solid) block(x, z, w, d, y + h / 2, y - h / 2)
  }
  function pole(m: string, x: number, y: number, z: number, r: number, h: number, rt = r) {
    part(new T.CylinderGeometry(rt, r, h, 10), m, x, y + h / 2, z)
  }
  function label(x: number, y: number, z: number, w: number, h: number, texture: T.Texture) {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: texture, transparent: true }),
    )
    mesh.name = section + '题字'
    mesh.position.set(x, y + baseY, z)
    scene.add(mesh)
    return mesh
  }
  function tiles() {
    const channels=paverMaterial({base:'#b9b2a3',joint:'#8b8579',cols:4,rows:6,seed:9572})
    return mat('#ffffff',channels.map,{bumpMap:channels.bumpMap,bumpScale:.019,
      roughnessMap:channels.roughnessMap,roughness:.92})
  }
  const asphaltMap = paint(256, 256, (c) => {
    c.fillStyle = '#5d6063'
    c.fillRect(0, 0, 256, 256)
    // Subtle wheel-track wear darkening across lanes.
    for (const y of [44, 88, 168, 212]) {
      const g = c.createLinearGradient(0, y - 16, 0, y + 16)
      g.addColorStop(0, '#00000000')
      g.addColorStop(0.5, '#26292c34')
      g.addColorStop(1, '#00000000')
      c.fillStyle = g
      c.fillRect(0, y - 16, 256, 32)
    }
    for (let i = 0; i < 20000; i++) {
      c.fillStyle = rand() < 0.5 ? '#ffffff07' : '#181a1d0b'
      c.fillRect(rand() * 256, rand() * 256, 1 + rand() * 2, 1 + rand() * 2)
    }
  })
  asphaltMap.wrapS = asphaltMap.wrapT = T.RepeatWrapping
  const asphalt = mat('#ffffff', asphaltMap, { roughness: 0.88 })
  // Only broad tyre wear and dust use lane-local UVs. The aggregate is continuous
  // in world space across all joins. Fade the tyre paths into each junction.
  const wear = paint(256, 256, c => {
    c.fillStyle = '#5b5e61'
    c.fillRect(0, 0, 256, 256)
    const bands = c.createLinearGradient(0, 0, 0, 256)
    for (const [edge, color] of [
      [0, '#beaa8955'], [.04, '#b4a78a19'], [.14, '#aaa08700'],
      [.26, '#26272a00'], [.33, '#26272a38'], [.42, '#26272a00'],
      [.58, '#26272a00'], [.67, '#26272a38'], [.74, '#26272a00'],
      [.86, '#aaa08700'], [.96, '#b4a78a19'], [1, '#beaa8955'],
    ] as const) bands.addColorStop(edge, color)
    c.fillStyle = bands
    c.fillRect(0, 0, 256, 256)
    const join = c.createLinearGradient(0,0,256,0)
    join.addColorStop(0,'#5b5e61')
    join.addColorStop(.05,'#5b5e6100')
    join.addColorStop(.95,'#5b5e6100')
    join.addColorStop(1,'#5b5e61')
    c.fillStyle = join
    c.fillRect(0,0,256,256)
  })
  const internalRoad = mat('#ffffff', wear, { roughness: 0.9 })
  // Eight tiles per 3.2m texture. The profile is now modeled; the texture
  // adds individual course edges, the ceramic glaze and small kiln variations.
  const roofMap = paint(512, 512, (c) => {
    c.fillStyle = '#294960'
    c.fillRect(0,0,512,512)
    for(let row=0;row<9;row++)for(let col=0;col<8;col++){
      const x=col*64,y=row*512/9,shade=.5+.5*Math.sin((row*17+col*37)*2.39996)
      const gr=c.createLinearGradient(x,0,x+64,0)
      gr.addColorStop(0,'#263e54')
      gr.addColorStop(.22,'#526f91')
      gr.addColorStop(.52,`rgb(${48+shade*12},${76+shade*13},${106+shade*16})`)
      gr.addColorStop(.82,'#3b5e82')
      gr.addColorStop(1,'#304960')
      c.fillStyle=gr;c.fillRect(x,y,64,512/9-1.4)
      c.fillStyle='#a0b6c125';c.fillRect(x+1,y+1,61,1.5)
      c.fillStyle='#172a3960';c.fillRect(x,y+512/9-2.4,64,2.4)
    }
  })
  const roofBump=paint(256,256,c=>{
    c.fillStyle='#b0b0b0';c.fillRect(0,0,256,256)
    for(let j=0;j<9;j++){c.fillStyle='#686868';c.fillRect(0,j*256/9,256,1.2)}
  },true)
  roofMap.wrapS=roofMap.wrapT=roofBump.wrapS=roofBump.wrapT=T.RepeatWrapping
  const lightRoof=mat('#a7cee4',null,{bumpMap:roofBump,bumpScale:.021,roughness:.51,metalness:.13})
  const roofMat=mat('#ffffff',roofMap,{bumpMap:roofBump,bumpScale:.019,roughness:.41,metalness:.08})
  const roofLOD=roofSet(scene,editable),hallLOD=chamberSet(scene)
  const roofBaked=glazedRoof(roofMat)
  const cream = '#f5ebd2',
    iron = '#354455',
    wood = '#93502e',
    gold = '#d9ad7b',
    navy = '#254a70'
  const volumes = massing(part, box, roof)
  const pavement = wetPavement()
  const paving = tiles()
  const lawn = new Set<T.MeshStandardMaterial>()
  const tracks = new Map<T.MeshStandardMaterial, (typeof fields)[number]>()
  const floodPanel = mat('#e5ebed', null, { emissive: '#fff4cc', roughness: 0.39 })
  const stones = new Set<T.MeshStandardMaterial>()
  const detail = { value: 2 }
  const survey=groundSurvey()
  const grounds={l:limits.left,r:limits.right,n:limits.north,s:limits.south}
  const noEdge=(x:number,z:number)=>onNewPaving(x,z,.28)||nearOpening(x,z,1.15)||clearApproach(x,z,1.05)||
    (Math.abs(z)<12 && (Math.abs(x)<6.1||Math.abs(x+204)<5.4))||
    (z>southCourt.back-1&&z<southFoot+1.8&&[33.25,-33.25].some(a=>Math.abs(x-a)<3.25))
  for(const b of [...buildings,gym,...bleachers,...eastWing])survey.add('solid',rectAt(b.x,b.z,b.w+.6,b.d+.6))
  for(const b of westGardens)survey.add('solid',b)
  survey.add('solid',terrace)
  survey.add('solid',rectAt(0,(southCourt.back+southCourt.front)/2,southCourt.half*2,southCourt.back-southCourt.front))
  survey.add('solid',rectAt(0,-105,116,44))
  survey.add('solid',northDeck)
  for(const f of [...fields,northTrackWalk])survey.add('solid',rectAt(f.x,f.z,f.w,f.d))
  for(const p of trackRoadAprons)survey.add('rubber',rectAt(p.x,p.z,p.w,p.d))
  for(const c of courts)survey.add('walk',rectAt(c.x,c.z,c.w,c.d),()=>c.z<0?fieldRise+.031:.031)
  survey.add('walk',rectAt(training.x,training.z,training.w,training.d),()=>fieldRise+.039)
  function registerWalk(b:ReturnType<typeof rectAt>,y:(x:number,z:number)=>number) {
    survey.add('walk',b,y)
    if(Math.min(b.r-b.l,b.s-b.n)<=6.01 && Math.max(b.r-b.l,b.s-b.n)>6.5)survey.add('cross',b)
  }
  function turfBed(b:ReturnType<typeof rectAt>,y:(x:number,z:number)=>number) {
    survey.add('bed',b,y)
    lawnCover?.(b,y)
  }
  function pavingAt(x: number, z: number, w: number, d: number, y = 0) {
    const finishY=y+baseY
    cutOpenings(rectAt(x,z,w,d), ({l,r,n,s}) => {
      registerWalk({l,r,n,s},()=>finishY)
      const g = new T.PlaneGeometry(r-l,s-n).rotateX(-Math.PI / 2)
      const uv = g.getAttribute('uv')
      for (let j = 0; j < uv.count; j++) uv.setXY(j,(l+uv.getX(j)*(r-l))/4,(-s+uv.getY(j)*(s-n))/4)
      part(g,paving,(l+r)/2,y,(n+s)/2)
    },surfaceCuts)
  }
  const samples = (a:number,b:number,n:number) => Array.from({ length:n+1 }, (_,i) => a+(b-a)*i/n)
  const cols = [...gradeX,...samples(-rearBank.outer,-sideGrade.west,32).slice(0,-1),
    ...samples(-sideGrade.west,-sideGrade.inner,18),...samples(sideGrade.inner,sideGrade.east,40)].sort((a,b)=>a-b)
  const rows = [...new Set([...gradeZ,...samples(sideGrade.start,sideGrade.end,40),...samples(rearBank.start,rearBank.end,5)])].sort((a,b)=>a-b)
  let grassySurface: T.Material | undefined
  let lawnCover: ReturnType<typeof lawnKit>['cover'] | undefined
  function sitePlane(m:T.Material,x:number,z:number,w:number,d:number,y:number,tile=4) {
    cutOpenings({l:x-w/2,r:x+w/2,n:z-d/2,s:z+d/2}, rect=>{
      patch(m,rect,y,tile)
      const surface=(a:number,b:number)=>y+groundLevel(a,b)
      if(grassySurface===m)turfBed(rect,surface)
      else if(m===internalRoad)survey.add('road',rect,surface)
      else if(m===paving)registerWalk(rect,surface)
    },surfaceCuts)
  }
  function patch(m:T.Material,{l,r,n,s}:{l:number,r:number,n:number,s:number},y:number,tile:number) {
    const xs = [l,...cols.filter(v=>v>l+1e-6 && v<r-1e-6),r]
    const zs = [n,...rows.filter(v=>v>n+1e-6 && v<s-1e-6),s]
    const w=r-l,d=s-n
    const g = new T.PlaneGeometry(w, d, xs.length - 1, zs.length - 1)
    const pos = g.getAttribute('position'), uv = g.getAttribute('uv')
    for (let i = 0; i < pos.count; i++) {
      const a = xs[i % xs.length], b = zs[Math.floor(i / xs.length)]
      pos.setXYZ(i, a, groundLevel(a, b), b)
      if (m === internalRoad) {
        const u = (a-l)/w, v = (b-n)/d
        uv.setXY(i, w > d ? u : v, w > d ? v : u)
      } else uv.setXY(i, a / tile, -b / tile)
    }
    g.computeVertexNormals()
    part(g, m, 0, y, 0)
  }
  function asphaltAt(x: number, z: number, w: number, d: number, y = 0) {
    const g = new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2)
    const uv = g.getAttribute('uv')
    for (let j = 0; j < uv.count; j++) {
      const u = uv.getX(j)*w/14, v = uv.getY(j)*d/14
      uv.setXY(j, w>d ? u : v, w>d ? v : u)
    }
    part(g, asphalt, x, y, z)
    // The through road uses its existing paired hard curbs. Limit the survey
    // to the campus footprint, not the decorative city ring.
    if(z===0 && d===17)survey.add('road',rectAt(x,z,w,d),()=>y)
  }
  const lawnMesh = lawnKit()
  lawnCover = lawnMesh.cover
  const grass = paint(512, 512, (c) => {
    c.fillStyle = '#667c43'
    c.fillRect(0, 0, 512, 512)
    const grassTone = ['#9ba75a72','#3649276e','#818e5090','#566a398e','#9c986456','#41593266']
    for (let i = 0; i < 42000; i++) {
      const x=rand()*512, z=rand()*512, w=rand(), h=rand()
      c.fillStyle=grassTone[i%grassTone.length]
      // Weave clusters of fine crooked blades rather than disconnected flecks.
      c.beginPath()
      c.moveTo(x,z)
      c.quadraticCurveTo(x+(w-.5)*5,z-1-h*2,x+(w-.5)*7,z-2-h*6)
      c.lineTo(x+.9+w*1.5,z+.3)
      c.fill()
    }
  })
  grass.wrapS = grass.wrapT = T.RepeatWrapping
  grass.repeat.set(68, 70)
  const turfMaterial = mat('#ffffff', grass, { bumpMap: grass, bumpScale: 0.006 })
  lawn.add(turfMaterial)
  sitePlane(turfMaterial, -22, 0, 592, 600, -0.02, 584)
  const gardenTexture = grass.clone()
  gardenTexture.repeat.set(1, 1)
  const groundCover = mat('#dbe4b4', gardenTexture, { roughness: 0.97 })
  lawn.add(groundCover)
  grassySurface=groundCover
  section = '校园绿岛'
  const gardenBorder = mat('#968e7f')
  for (const { x, z, w, d } of gardens) {
    if ((Math.abs(x)>sideGrade.inner && Math.abs(x)<sideGrade.east && z>sideGrade.start) || (z<0&&x<-191.5&&x>-200.6&&z>-158.2&&z<-26)) {
      sitePlane(gardenBorder,x,z,w+.39,d+.39,.054)
      sitePlane(groundCover,x,z,w,d,.068,5)
      continue
    }
    const grade = yardGrade(x, z)
    box('#968e7f', x, grade + 0.012, z, w + 0.39, 0.085, d + 0.39)
    const surface = new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2)
    const uv = surface.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 5, (uv.getY(i) * d) / 5)
    part(surface, groundCover, x, grade + 0.068, z)
    turfBed(rectAt(x,z,w,d),()=>grade+.068)
  }
  section = '场地与道路'
  box('#656a6e', -15, -0.047, 0, editable ? 560 : 2300, 0.09, 17)
  asphaltAt(-15, 0, editable ? 560 : 2300, 17, 0.001)
  for (const x of [-305, 246]) {
    box('#616568', x, -0.048, 0, 21, 0.09, editable ? 600 : 2300)
    asphaltAt(x, 0, 21, editable ? 600 : 2300, 0.001)
  }
  for (const z of [-259, 259]) {
    box('#63676b', -20, -0.048, z, editable ? 565 : 2300, 0.09, 19)
    asphaltAt(-20, z, editable ? 565 : 2300, 19, 0.001)
  }
  for (let i = -279; i < 232; i += 8) for (const z of [-4, 4]) box(cream, i, 0.003, z, 3, 0.01, 0.14)
  box('#f4c455', -20, 0.005, 0, 540, 0.01, 0.22)
  for (let i = -8; i <= 8; i++) {
    box(cream, 0, 0.01, i * 0.93, 10, 0.01, 0.43)
    box(cream, -204, 0.01, i * 0.93, 9, 0.01, 0.43)
  }
  for (const road of campusRoads) {
    const {l,r,n,s}=road
    const spans=road===eastStreet?[[n,94],[154,s]]:[[n,s]]
    for(const [a,b] of spans) sitePlane(internalRoad,(l+r)/2,(a+b)/2,r-l,b-a,.018,7)
  }
  for (const s of [-1,1]) {
    for (const edge of [-78.12,-73.88,75.88,82.12])
      for (const [a,b] of [[28,78],[86,153],[s<0?166:161,233]])
        {
          if(s>0 && edge>0 && a===86)continue
          const z=s*(a+b)/2
          survey.replaceFlatEdge(rectAt(edge,z,.43,b-a),(x,z)=>groundLevel(x,z)+.014)
        }
    for (const z of [s<0?234.68:238.08,s<0?241.32:244.32])
      {
        survey.replaceFlatEdge(rectAt(1,s*z,149,.43),(x,z)=>groundLevel(x,z)+.014)
      }
  }
  yield "铺设道路和跑道"
  // Keep the track level while the rear lane descends to the lower yard.
  for (let i=0;i<38;i++) {
    const x=-119.5+i, base=groundLevel(x+0.5,rearBank.end)
    box('#9b9281',x,base/2,237.62,1,0.19-base,1.12)
    box('#cec7b9',x,0.115,237.62,0.992,0.086,1.15)
  }
  block(-101,237.62,38,1.15,1.06,-2.5)
  for (let i=0;i<=25;i++) box('#384c52',-120+i*1.52,0.61,237.65,0.055,0.95,0.055)
  for (const h of [0.48,0.77,1.07]) box('#455b62',-101,h,237.65,38.08,0.052,0.052)
  // Below the outer road, retain the cut behind the south fence.
  box('#978f84',0,-1.26,249.7,240,2.5,.42)
  // Gym forecourt & perimeter connector linking west road, north track, and east road (above track apron corner).
  sitePlane(paving,-138, -166.9, 104, 4.2, 0.008)
  const roots: TreeSite[] = []
  const {granite, updatePlanting,green} = buildDrives({scene, part, box, block, paint, grain: grainBump, roots,
    groundCover, coverLawn:turfBed, existingCurb:b=>survey.add('existing',b), editable, section: name => { section = name }})
  buildUnderpasses({part,box,block,paint,grain:grainBump,section:name=>{section=name}})
  section = '场地与道路'
  sitePlane(paving,-197.8,144,5.6,162,.004)
  // The former flag pavement is now part of the west woodland verge.
  for (const s of [-1, 1]) {
    sitePlane(paving, 0, s * 133, 146, 212, -0.012)
    if (s>0) sitePlane(paving,-82,19,394,20,.001)
    else {
      // End the street paving at the asphalt. Leave the south verge open to soil.
      sitePlane(paving,-239.8,-19,78.4,20,.001)
      sitePlane(paving,-139.3,-11.15,122.6,4.3,.001)
      sitePlane(paving,18.5,-19,193,20,.001)
    }
    sitePlane(paving,73.7,s*132,4.6,206,-0.006)
    sitePlane(paving,-73.5,s*132,1,206,-.009)
    for (const z of [82, 157, 237]) {
      if (s > 0) sitePlane(paving,-239, s * z, 80, 6, 0.004)
      else if (z < 237) {
        const link = westLinks.find(l => l.door === z)!
        const start = link.x + link.w / 2, end = northRoads[2].l
        pavingAt((start + end) / 2, -z, end - start, 6, 0.004)
      }
      sitePlane(paving, 16, s * z, 193, 6, 0.004)
    }
    // Paved courtyard connectors from the west dorm U-courts to the x = -204 spine road.
    for (const { z, half } of westCourts) sitePlane(paving,-231, s * z, 52, 2 * half - 12, 0.004)
    // East gardens have a stepped paved apron and a narrow peripheral path.
    pavingAt(123, s * 129, 4, 215, 0.004)
    for (const z of [20, 101, 139, 195, 229]) sitePlane(paving, 103.5, s * z, 43, 3, 0.006)
    for (const x of [-67, 68, -4]) sitePlane(paving, x, s * 164, 5, 156, 0.008)
    // Roadside curbs along central avenue (step-able 0.14m, flush open at x = 0 and x = -204 crosswalks).
    for (const [cx, cw] of [
      [67, 122],
      s<0?[(northWestGate.eastJoin-6)/2,-6-northWestGate.eastJoin]:[-101.5,191],
      s<0?[(-282+northWestGate.westJoin)/2,northWestGate.westJoin+282]:[-246.5,71],
    ])
      {
        survey.add('existing',rectAt(cx,s*8.54,cw+.13,.55))
        box('#c7bea9', cx, 0.07, s * 8.65, cw, 0.14, 0.34, true)
      }
    // Roadside decorative shrubs kept clear of the x = -204 west gate opening.
    for (const x of [215, 222, 229]) {
      if(editable)box('#64833a', x, 0.33, s * 12, 6.4, 0.64, 1.1)
      else for(let j=-4;j<=4;j++)green.push(new T.Matrix4().makeRotationY(j*2.4)
        .scale(new T.Vector3(.92,.7,.92)).setPosition(x+.71*j,0,s*12))
    }
    // North west access is rebuilt below; the southern gate stays as it was.
    if(s>0){
    // [APPROXIMATE/REPLACEABLE] West campus secondary pedestrian gate (x = -204) linking north & south west zones.
    section = '南区西便门'
    for (const px of [-211, -197]) {
      box('#a93620', px, 1.7, s * roadsideFenceZ, 1.2, 3.4, 1.2, true)
      box(navy, px, 3.52, s * roadsideFenceZ, 1.44, 0.24, 1.44)
    }
    box(cream, -204, 3.66, s * roadsideFenceZ, 15.2, 0.52, 1.0, true)
    box(navy, -204, 4.0, s * roadsideFenceZ, 15.6, 0.18, 1.16)
    const lodge = s * 22
    baseY = groundLevel(-213.6,lodge)
    box('#f6e9d4', -213.6, 1.55, lodge, 3.6, 3.1, 3.2, true)
    box('#52778a', -211.75, 1.65, lodge, 0.12, 1.3, 2.2)
    roof(-213.6, 3.15, lodge, 4.4, 4.0, 0.72)
    }
    baseY = 0
    section = '场地与道路'
    // Planted verge follows the edge of the east walk, leaving its full width clear.
    sitePlane(groundCover, 72.5, s * 54, 4.6, 43, 0.012)
  }
  const accessGates = buildAccessGates({scene,editable,part,box,block,roof,paint,label,
    paved:(x,z,w,d,y)=>sitePlane(paving,x,z,w,d,y),section:name=>{section=name}})
  section = '东侧庭园铺地'
  for (const { x, z, w, d } of terraces) {
    pavingAt(x, z, w, d, 0.009)
    for (let u = -w/2 + 6; u < w/2 - 1; u += 6)
      box('#bdae97', x + u, 0.01, z, 0.16, 0.005, d)
    for (let v = -d/2 + 6; v < d/2 - 1; v += 6)
      box('#baac99', x, 0.011, z + v, w, 0.006, 0.15)
    for (const side of [-1, 1]) {
      box('#ab9983', x + side * (w / 2 - 0.24), 0.013, z, 0.48, 0.016, d)
      box('#c9b79d', x, 0.016, z + side * (d / 2 - 0.24), w, 0.014, 0.48)
    }
  }
  yield "制作建筑材质"
  // High-detail PBR masonry bay: ceramic wall tiles, recessed shadow box, reflective glass panes, mullions, and stone sill.
  const facadeMap = paint(512, 512, (c) => {
    c.fillStyle = '#c99f79'
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = '#b5b0a7'
    c.fillRect(46, 0, 420, 512)
    // Subtle tile variation and recessed mortar lines.
    for (let row = 0; row < 12; row++)
      for (let col = 0; col < 10; col++) {
        const shade = (rand() - 0.5) * 18
        c.fillStyle = shade > 0 ? `rgba(255,250,235,${shade / 255})` : `rgba(60,44,24,${-shade / 255})`
        c.fillRect(col * 51.2, row * 42.6, 50, 41)
      }
    c.strokeStyle = '#51391742'
    c.lineWidth = 2
    for (let i = 0; i <= 12; i++) {
      c.beginPath()
      c.moveTo(0, i * (512 / 12))
      c.lineTo(512, i * (512 / 12))
      c.stroke()
    }
    for (let i = 0; i <= 10; i++) {
      c.beginPath()
      c.moveTo(i * 51.2, 0)
      c.lineTo(i * 51.2, 512)
      c.stroke()
    }
    // Deep recessed window box & aluminum frame.
    c.fillStyle = '#1b2d38'
    c.fillRect(52, 52, 408, 290)
    c.fillStyle = '#29404f'
    c.fillRect(58, 58, 396, 278)
    for (let j = 0; j < 4; j++) {
      const x = 62 + j * 98
      // Upper transom pane + lower tall pane with subtle interior depth & sky reflection band.
      const grad = c.createLinearGradient(0, 62, 0, 330)
      grad.addColorStop(0, '#36566c')
      grad.addColorStop(0.32, '#48647b')
      grad.addColorStop(0.55, '#567382')
      grad.addColorStop(0.72, '#283d52')
      grad.addColorStop(1, '#1c2d41')
      c.fillStyle = grad
      c.fillRect(x, 62, 88, 76)
      c.fillRect(x, 146, 88, 184)
      // Faint warm classroom ceiling glow inside upper glass and diagonal glass highlight.
      c.fillStyle = '#f5e4bc22'
      c.fillRect(x + 4, 66, 80, 26)
      c.fillStyle = '#e8f5ff38'
      c.fillRect(x + 3, 148, 5, 180)
      c.fillStyle = '#12202a45'
      c.fillRect(x, 146, 88, 7)
    }
    // Protruding chamfered window sill + cast shadow & subtle rainwater weathering underneath.
    const underShadow = c.createLinearGradient(0, 356, 0, 386)
    underShadow.addColorStop(0, '#2e221444')
    underShadow.addColorStop(1, '#2e221400')
    c.fillStyle = underShadow
    c.fillRect(46, 356, 420, 30)
    c.fillStyle = '#8b7d64'
    c.fillRect(44, 342, 424, 15)
    c.fillStyle = '#f5dfb2'
    c.fillRect(42, 340, 428, 7)
  })
  const facadeBump = paint(
    512,
    512,
    (c) => {
      c.fillStyle = '#b8b8b8'
      c.fillRect(0, 0, 512, 512)
      c.strokeStyle = '#707070'
      c.lineWidth = 2
      for (let i = 0; i <= 12; i++) {
        c.beginPath()
        c.moveTo(0, i * (512 / 12))
        c.lineTo(512, i * (512 / 12))
        c.stroke()
      }
      for (let i = 0; i <= 10; i++) {
        c.beginPath()
        c.moveTo(i * 51.2, 0)
        c.lineTo(i * 51.2, 512)
        c.stroke()
      }
      // Deeply recessed window cavity.
      c.fillStyle = '#202020'
      c.fillRect(52, 52, 408, 290)
      // Raised mullions and protruding sill.
      c.fillStyle = '#787878'
      for (let j = 0; j <= 4; j++) c.fillRect(54 + j * 98, 56, 8, 282)
      c.fillRect(56, 138, 400, 8)
      c.fillStyle = '#ffffff'
      c.fillRect(42, 340, 428, 16)
    },
    true,
  )
  const facadeRough = paint(
    512,
    512,
    (c) => {
      c.fillStyle = '#d8d8d8'
      c.fillRect(0, 0, 512, 512)
      c.fillStyle = '#242424'
      for (let j = 0; j < 4; j++) {
        const x = 62 + j * 98
        c.fillRect(x, 62, 88, 76)
        c.fillRect(x, 146, 88, 184)
      }
    },
    true,
  )
  const facadeMetal = paint(
    512,
    512,
    (c) => {
      c.fillStyle = '#000000'
      c.fillRect(0, 0, 512, 512)
      c.fillStyle = '#707070'
      c.fillRect(52, 52, 408, 290)
    },
    true,
  )
  for (const tex of [facadeMap, facadeBump, facadeRough, facadeMetal])
    tex.wrapS = tex.wrapT = T.RepeatWrapping
  const facade = mat('#ffffff', facadeMap, {
    bumpMap: facadeBump,
    bumpScale: 0.055,
    roughnessMap: facadeRough,
    roughness: 1,
    metalnessMap: facadeMetal,
    metalness: 0.55,
    envMapIntensity: 1.4,
  })
  // Preserve the window grid at dusk: alternating bays and drawn curtains
  // emit light, while the masonry and mullions stay unlit.
  const monument = new T.SpotLight('#ffd6a0', 0, 15, 0.88, 0.86, 2)
  monument.position.set(-1, 1.2, -47)
  monument.target.position.set(0.5, 2.1, -54)
  if (!editable) scene.add(monument, monument.target)
  const windowGlow = { value: 0 }
  classrooms(facade, windowGlow, detail)
  const cladding = paint(256, 256, (c) => {
    c.fillStyle = '#cfad8b'
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 4; i++) {
      c.fillStyle = '#63442166'
      c.fillRect(0, i * 64, 256, 1.6)
      c.fillRect(i * 64, 0, 1.2, 256)
      c.fillStyle = '#fff1cf88'
      c.fillRect(0, i * 64 + 2, 256, 1.3)
    }
  })
  cladding.wrapS = cladding.wrapT = T.RepeatWrapping
  const ochre = mat('#ffffff', cladding, { roughness: 0.78, bumpMap: cladding, bumpScale: 0.018 })
  function pier(x: number, z: number, w: number, h: number, d: number) {
    const geo = new T.BoxGeometry(w, h, d)
    const uv = geo.getAttribute('uv')
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (uv.getX(i) * (i < 8 ? d : w)) / 2.9, (uv.getY(i) * h) / 2.32)
    part(geo, ochre, x, h / 2, z)
  }
  function roof(x: number, y: number, z: number, w: number, d: number, h: number, light=false) {
    volumes.seams(x, y, z, w, d, h)
    const a = w / 2,
      b = d / 2,
      rx = Math.max(0.015, a - b),
      rz = Math.max(0.015, b - a)
    if(roofBaked&&!light&&!editable)roofLOD.add(x,y+baseY,z,w,d,h,roofMat)
    else part(hippedTiles(w,d,h,0,roofBaked&&!light),light?lightRoof:roofMat,x,y,z)
    // Fascia and the shadowed eave return add a visible roof thickness rather
    // than leaving a paper-thin edge on the tiled surface.
    for(const face of [-1,1]){
      if(envelopePiece('FoldedEave')){
        sectionAt(part,'FoldedEave',x,y-.16,z+face*(b-.065),face>0?0:Math.PI,w);
        sectionAt(part,'FoldedEave',x+face*(a-.065),y-.16,z,face*Math.PI/2,d);continue
      }
      box('#395364',x,y-.16,z+face*(b-.065),w,.17,.13)
      box('#395364',x+face*(a-.065),y-.16,z,.13,.17,d)
      box('#6f8794',x,y-.236,z+face*(b-.08),w,.038,.15)
      box('#6f8794',x+face*(a-.08),y-.236,z,.15,.038,d)
    }
    box('#49729a', x, y + h, z, rx * 2 + 0.16, 0.14, rz * 2 + 0.16)
    box('#244658', x, y - 0.12, z, w, 0.27, d)
    box(cream, x, y - 0.49, z, w - 0.48, 0.52, d - 0.48)
  }
  yield "装配教学楼与宿舍"
  // The six western courts have far more solid wall than the teaching blocks.
  const residenceWall = paint(512, 512, (c) => {
    c.fillStyle = '#d8ba91'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 12; i++) {
      c.fillStyle = '#7d47252b'
      c.fillRect(0, (i * 512) / 12, 512, 1.5)
    }
    c.fillStyle = '#674c36'
    c.fillRect(103, 106, 306, 236)
    const glass = c.createLinearGradient(0, 108, 0, 336)
    glass.addColorStop(0, '#2f4049')
    glass.addColorStop(0.36, '#748d97')
    glass.addColorStop(1, '#23343e')
    for (const x of [112, 209, 306]) {
      c.fillStyle = glass
      c.fillRect(x, 116, 90, 215)
      c.fillStyle = '#e5dac4'
      c.fillRect(x, 157, 90, 5)
    }
    c.fillStyle = '#77533c63'
    c.fillRect(97, 337, 318, 28)
    c.fillStyle = '#fff0d5'
    c.fillRect(93, 333, 326, 12)
  })
  residenceWall.wrapS = residenceWall.wrapT = T.RepeatWrapping
  const westMap = paint(
    128,
    128,
    (c) => {
      c.fillStyle = '#000'
      c.fillRect(0, 0, 128, 128)
      c.fillStyle = '#808080'
      for (let j = 0; j < 3; j++) c.fillRect(28 + j * 24.25, 29, 22, 53)
    },
    true,
  )
  westMap.wrapS = westMap.wrapT = T.RepeatWrapping
  const residenceMat = mat('#fff6e2', residenceWall, {
    metalness: 0.55,
    metalnessMap: westMap,
    roughness: 0.74,
  })
  classrooms(residenceMat, windowGlow, detail, true)
  function hall(x: number, z: number, w: number, d: number, n: number) {
    const h = hallHeight(n)
    block(x, z, w, d, h + 1.8)
    const g = new T.BoxGeometry(w, h, d),
      uv = g.getAttribute('uv')
    const nx = facadeBays(w),
      nz = facadeBays(d)
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (i < 8 ? nz : nx), uv.getY(i) * n)
    // Continue the outside wall down to the pavement of each sloping lane.
    if (z > southCourt.front && z < southCourt.back && Math.abs(x) - w / 2 === southCourt.half)
      box('#968e7f', x, -southCourt.height / 2, z, w + 0.27, southCourt.height, d + 0.27, true)
    const accepted=street.elevation(x,z,w,d,n,h,baseY)
    const envelope=wallChambers(w,d,h,n,nx,nz,x< -200,accepted),finish=x< -200?residenceMat:facade
    if(envelope&&!editable)hallLOD.add(envelope,g,finish,x,baseY+h/2,z,x< -200)
    else part(envelope||g,finish,x,h/2,z)
    box('#968e7f', x, 0.34, z, w + 0.27, 0.68, d + 0.27)
    box('#e2d8c3', x, 0.71, z, w + 0.36, 0.08, d + 0.36)
    const residence = x < -200
    const lowHall = n === 2
    for (const side of [-1, 1]) {
      for (let j = 0; j <= nx; j++) {
        const px = x - w / 2 + (j * w) / nx
        const corner = j === 0 || j === nx
        if (!residence || corner || j % 3 === 0)
          pier(px, z + (side * d) / 2, corner ? 1.16 : residence ? 0.6 : 0.94, h, corner ? 0.76 : 0.59)
        if (j === nx) continue
        const center = px + w / nx / 2
        // Shaded full-height louvres along the low, rear service volumes.
        if (lowHall && j % 3 === 1) {
          box(iron, center, h / 2, z + side * (d / 2 + 0.08), 2.98, h - 0.65, 0.17)
          for (let k = 0; k < 31; k++)
            box('#49515a', center, 0.73 + k * 0.223, z + side * (d / 2 + 0.19), 2.9, 0.116, 0.13)
        }
      }
      for (let j = 1; j < nz; j += residence ? 3 : 1)
        pier(x + (side * w) / 2, z - d / 2 + (j * d) / nz, 0.52, h, 0.92)
      for (let f = 0; f < n; f++) {
        if (residence && w < d) continue
        const level = ((f + 0.33) * h) / n
        box('#bdb6a7', x, level, z + side * (d / 2 + 0.12), w, 0.105, 0.32)
        box('#bdb6a7', x + side * (w / 2 + 0.12), level, z, 0.32, 0.105, d)
        if (residence && f > 0) {
          box(iron, x, level + 0.41, z + side * (d / 2 + 0.28), w, 0.052, 0.045)
          box(iron, x, level + 0.2, z + side * (d / 2 + 0.28), w, 0.032, 0.042)
        }
      }
      box('#efe5d2', x, h - 0.88, z + side * (d / 2 + 0.19), w + 0.82, 0.18, 0.56)
    }
    roof(x, h, z, w + 1.45, d + 1.45, Math.min(w, d) * 0.174,lowHall)
    volumes.hall(x, z, w, d, n, h)

  }
  const lamps: number[][] = []
  const street = streetModels(() => section)
  const fittings = siteDetail()
  const facility=facilityKit(()=>section)
  const install:FacilityPlace=(name,x,y,z,angle=0,sx=1,sy=1,sz=1)=>facility.place(name,x,y+baseY,z,angle,sx,sy,sz)
  const kit = courtKit(() => section)
  const pines=cinematicPines(scene,editable)
  const north = northCampus({ attachPools: pavement.attachPools, place: kit.place, part, box, block, paint, roof, roofMat, lamps, roots, placePine:(x,y,z,h)=>pines.place(x,y+baseY,z,h) })
  const diningSign = paint(512, 128, (c) => {
    c.fillStyle = '#723128'
    c.fillRect(0, 0, 512, 128)
    c.strokeStyle = '#e9c68d'
    c.lineWidth = 3
    c.strokeRect(7, 7, 498, 114)
    c.fillStyle = '#ffedc2'
    c.font = 'bold 78px "Microsoft YaHei",sans-serif'
    c.textAlign = 'center'
    c.fillText('学 生 食 堂', 256, 93)
  })
  const plaster = mat('#f1e5d0', null, { emissive: '#514435', emissiveIntensity: 0.58 })
  function diningRoom({ x, z, w, d, height: h }: (typeof diningHalls)[number]) {
    const front = x - w / 2,
      rear = x + w / 2,
      opening = 4.8
    // The parapet, not a mid-floor slab, meets the second storey line.
    box(plaster, x, h - 0.54, z, w, 0.34, d, true)
    box('#54616a', x, h - 0.335, z, w, 0.08, d)
    for (const side of [-1, 1]) {
      box('#b7afa1', x, h - 0.15, z + side * (d / 2 - 0.14), w, 0.3, 0.28)
      // Line the inward dorm elevations to conceal the lower two rows of windows.
      box(plaster, x, 3.47, z + side * (d / 2 - 0.89), w, 6.94, 1.78, true)
      box('#809c96', x, 0.68, z + side * (d / 2 - 1.8), w, 1.36, 0.12)
      box('#b17a48', x, 1.38, z + side * (d / 2 - 1.81), w, 0.07, 0.15)
      for (let i = 0; i < 8; i++)
        box('#aab6c1', x - w / 2 + 4 + ((w - 8) * i) / 7, h - 0.27, z + side * d * 0.26, 0.08, 0.08, d * 0.47)
    }
    pavingAt(x, z, w, d, 0.021)
    // A full-height glazed frontage and a quieter service facade toward the road.
    for (const dir of [-1, 1]) {
      const face = x + dir * (w / 2 - 0.19)
      const strip = (
        m: string | T.Material,
        out: number,
        y: number,
        u: number,
        t: number,
        H: number,
        l: number,
      ) => box(m, face + dir * out, y, z + u, t, H, l)
      strip(cream, 0.025, h - 0.6, 0, 0.58, 1.2, d)
      strip('#b8ae9d', 0.28, h - 0.98, 0, 0.2, 0.09, d)
      strip('#efe5d2', 0.12, h - 0.095, 0, 0.72, 0.19, d + 0.18)
      strip(iron, 0.12, 5.99, 0, 0.29, 0.15, d)
      const bay = (d - opening) / 4
      for (const side of [-1, 1]) {
        const length = (d - opening) / 2
        block(face, z + (side * (opening + length)) / 2, 0.65, length, h)
        for (let j = 0; j < 2; j++) {
          const u = side * (opening / 2 + (j + 0.5) * bay)
          strip(cream, 0, 3, u, 0.37, 6, bay)
          strip('#978e81', 0.18, 0.44, u, 0.17, 0.88, bay)
          if (dir > 0) {
            strip(iron, 0.21, 2.15, u, 0.12, 2.58, bay * 0.49)
            for (let i = 0; i < 12; i++) if(!sectionAt(part,'RainLouvre',face+dir*.29,1.05+i*.199,z+u,dir*Math.PI/2,bay*.48)) strip('#68757a',0.29,1.05+i*.199,u,0.1,0.069,bay*.48)
          } else {
            strip(iron, 0.2, 3.5, u, 0.13, 5.28, bay - 0.59)
            strip(north.glass, 0.29, 3.5, u, 0.062, 5.04, bay - 0.79)
            for (const k of [-1, 1]) strip(iron, 0.34, 3.5, u + (k * (bay - 0.75)) / 6, 0.07, 5.13, 0.067)
            strip(iron, 0.34, 4.91, u, 0.08, 0.085, bay - 0.71)
            strip('#dfd7c5', 0.26, 0.86, u, 0.33, 0.11, bay - 0.5)
          }
          pier(face + dir * 0.13, z + side * (opening / 2 + j * bay), 0.6, 6.55, 0.56)
        }
      }
      strip(iron, 0.02, 4.96, 0, 0.4, 2.75, opening)
      strip(north.glass, 0.25, 4.99, 0, 0.08, 2.38, opening - 0.6)
      for (const k of [-1, 0, 1]) strip(iron, 0.32, 4.99, k * 1.05, 0.09, 2.48, 0.076)
      block(face, z, 0.69, opening, h, 3.56)
      if (dir > 0) {
        strip('#66747c', 0.03, 1.8, 0, 0.32, 3.61, opening)
        for (let i = 0; i < 22; i++) strip('#89979e', 0.24, 0.12 + i * 0.161, 0, 0.08, 0.034, opening - 0.46)
        block(face, z, 0.55, opening, 3.6)
      }
    }
    box('#485962', front - 0.96, 3.54, z, 2.66, 0.24, 6.22, true)
    box(cream, front - 0.96, 3.7, z, 2.79, 0.1, 6.35)
    box('#733529', front - 0.68, 4.36, z, 0.17, 1.06, 4.17)
    label(front - 0.78, 4.36, z, 4.12, 1.03, diningSign).rotation.y = -Math.PI / 2
    for (const side of [-1, 1]) {
      box('#fff6c6', front - 1.48, 3.407, z + side * 1.36, 0.3, 0.05, 1.67)
      box(iron, front - 0.58, 1.67, z + side * 2.08, 1.46, 3.34, 0.1, true)
      box(north.glass, front - 0.58, 1.72, z + side * 2.08, 1.3, 3.02, 0.14)
      box('#a8b4bd', front - 1.06, 1.12, z + side * 1.97, 0.049, 0.73, 0.047)
    }
    // Approximate furniture, one continuous central aisle and no mezzanine.
    for (let i = 0; i < 8; i++) {
      const cx = front + 4.5 + (i * (w - 12)) / 8
      box('#d2c5b4', cx, 6.75, z, 0.38, 0.49, d - 3.55)
      for (const side of [-1, 1]) {
        lamps.push([cx, z + side * d * 0.18])
        box('#dda970', cx, 3.29, z + side * (d / 2 - 1.91), 0.44, 6.58, 0.36)
        for (const row of [0.155, 0.33]) {
          const cz = z + side * d * row
          box('#78878a', cx, 6.05, cz, 0.091, 1.65, 0.091)
          box('#65787a', cx, 5.29, cz, 2.86, 0.13, 0.39)
          box('#fff6c6', cx, 5.19, cz, 2.78, 0.09, 0.32)
        }
      }
    }
    for (let i = 0; i < 12; i++) {
      const cx = front + 6 + (i * (w - 19)) / 11
      for (const side of [-1, 1])
        // The north dining room is narrower after the dorm shift.
        for (const row of d < 17 ? [0.22] : [0.155, 0.31]) {
          const cz = z + side * d * row
          box('#dec8a3', cx, 0.77, cz, 0.88, 0.095, 2.38)
          for (const dir of [-1, 1]) {
            box(iron, cx, 0.38, cz + dir * 0.79, 0.1, 0.74, 0.12)
            box(iron, cx, 0.21, cz + dir * 0.79, 1.92, 0.095, 0.098)
            box('#477c80', cx + dir * 0.9, 0.43, cz, 0.37, 0.1, 2.23)
            seats.push({ x: cx + dir * 0.9, z: cz, heading: (-dir * Math.PI) / 2 })
            for (const k of [-1, 1]) box(iron, cx + dir * 0.9, 0.24, cz + k * 0.79, 0.09, 0.45, 0.095)
          }
          block(cx, cz, 2.17, 2.38, 0.82)
        }
    }
    const counter = rear - 7
    box(plaster, counter + 3.5, 3.44, z, 7, 6.88, d - 3.6, true)
    for (let k = -2; k <= 2; k++) {
      const bw = (d - 4.6) / 5,
        cz = z + k * bw
      box('#354455', counter - 0.08, 1.92, cz, 0.19, 2.13, bw - 0.3)
      for (const level of [1.17, 1.88, 2.64])
        box('#93a5a7', counter - 0.24, level, cz, 0.16, 0.045, bw - 0.34)
      for (const n of [-1, 1]) {
        box('#d1ddd9', counter - 0.24, 1.54, cz + n * bw * 0.34, 0.067, 0.75, 0.058)
        box('#aab2b6', counter - 0.41, 1.126, cz + n * bw * 0.16, 0.41, 0.073, bw * 0.26)
      }
      box('#417778', counter - 0.14, 3.31, cz, 0.29, 0.64, bw - 0.26)
      box('#fff6c6', counter - 0.22, 2.83, cz, 0.21, 0.06, bw - 0.54)
      box('#9baba8', counter - 0.28, 0.51, cz, 0.56, 1.02, bw - 0.11, true)
      box('#e1dcd2', counter - 0.37, 1.04, cz, 0.81, 0.09, bw - 0.1)
    }
  }
  buildings.forEach((b, i) => {
    section =
      (b.x > 130
        ? '东侧参考'
        : (b.z < 0 ? '北区' : '南区') + (b.x < -200 ? '西楼' : Math.abs(b.z) < 150 ? '教学组团' : '后院')) +
      '_' +
      String(i + 1).padStart(2, '0')
    const dining = diningHalls.find((h) => h === b)
    if (dining) {
      section = dining.name
      atGrade(b.x, b.z, () => diningRoom(dining))
    } else if (
      (b.z < 0 && b.z > -150 && Math.abs(b.x) < 70) ||
      (b.z === 125.5 && b.floors === 5) ||
      (b.z >= southCourt.back && b.z < 150 && Math.abs(b.x) < 67)
    )
      atGrade(b.x, b.z, () => north.hall(b))
    else if (backHalls.includes(b) || onTerrace(b.x,b.z) || (b.x < -208 && b.z>0)) atGrade(b.x, b.z, () => hall(b.x, b.z, b.w, b.d, b.floors))
    else hall(b.x, b.z, b.w, b.d, b.floors)
    if (!dining && b.x <= 130) {
      const grade = yardGrade(b.x,b.z)
      // End piers are clear of the passage and of the central door bays.
      for (const side of [-1,1]) {
        const x=b.x+side*(b.w/2+.065), z=b.z-b.d/2+Math.min(1.15,b.d*.14)
        if (!nearOpening(x,z,1) && !buildings.some(q=>q!==b &&
          Math.abs(x-q.x)<q.w/2+.05 && Math.abs(z-q.z)<q.d/2+.05))
          fittings.addPipe(x,grade,z,hallHeight(b.floors)*.97,side*Math.PI/2)
      }
    }
  })
  yield "装配校园街景"
  // The east parcel is beyond the walking boundary. The curved glazed front and
  // cantilever are estimates from the design video and the satellite footprint.
  section = '幼儿园庭院与活动场'
  pavingAt(173, -63, 100, 99, 0.011)
  box('#497b57', 174, 0.03, -67, 62, 0.03, 40)
  box('#428286', 177, 0.026, -22, 89, 0.026, 16)
  box('#517696', 220, 0.033, -64, 6, 0.036, 91)
  for (const x of [145, 206]) box('#537394', x, 0.052, -22, 16, 0.02, 11)
  for (const radius of [5, 4.25, 3.5]) {
    const track = new T.Shape()
    track.moveTo(-10, -radius)
    track.absarc(10, 0, radius, -Math.PI / 2, Math.PI / 2, false)
    track.absarc(-10, 0, radius, Math.PI / 2, 1.5 * Math.PI, false)
    part(new T.ShapeGeometry(track).rotateX(-Math.PI/2), radius === 5 ? cream : radius === 4.25 ? '#5b74ad' : '#638391', 176, 0.12 - radius * 0.01, -22)
  }
  section = '东北地块与东南林地'
  pavingAt(170, -181, 82, 73, 0.014)
  for (const x of [155, 185, 208])
    box('#aaa69c', x, 0.09, -182, 0.42, 0.19, 69)
  for (const z of [-210, -182, -153]) box('#b6afa2', 170, 0.12, z, 78, 0.14, 0.42)
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) {
    const x = 137 + i * 13, z = -209 + j * 13
    box('#b1ada2', x, 0.19, z, 1.6, 0.38, 1.6)
  }
  pavingAt(170, -112, 89, 5, 0.015)
  pavingAt(126, -177, 5, 136, 0.018)
  pavingAt(130, 68, 6, 111, 0.018)
  for (let i = 0; i < 6; i++) box(i % 2 ? '#b2af81' : '#c0b690', 145, 0.01, 166 + i * 12, 28, 0.04, 10)
  for (const [x, z, w, d, h] of [[197, 180, 58, 21, 5], [190, 171, 9, 12, 7], [179, 213, 8, 28, 4]]) {
    box('#c5bca7', x, h / 2, z, w, h, d)
    box('#8296a4', x, h, z, w + 1, 0.24, d + 1)
  }
  section = '东侧弧形楼远景'
  pavingAt(181, 70, 96, 104, 0.012)
  const curtain = mat('#407da7', null, { metalness: 0.33, roughness: 0.23 })
  const bronzeWall = '#bd7741'
  box(bronzeWall, 169, 9.2, 78, 40, 18.4, 49)
  box('#b4845d', 196, 8.5, 84, 34, 17, 36)
  box('#e1ded2', 169, 18.51, 78, 40.4, 0.22, 49.4)
  box('#d9d7d0', 196, 17.14, 84, 34.4, 0.28, 36.4)
  box(curtain, 181, 9.16, 53.6, 66, 18.32, 26.8)
  box(iron, 181, 18.43, 53.6, 66.6, 0.22, 27.4)
  box('#e4e5df', 181, 18.6, 53.6, 66.2, 0.15, 27.2)
  box(iron, 146, 9.35, 50, 17, 0.6, 36)
  box('#d2d7d7', 146, 9.72, 50, 17.14, 0.14, 36.14)
  for (const z of [36, 42, 48, 54, 60]) {
    box(iron, 145, 4.55, z, 0.42, 9.1, 0.42)
    box(iron, 147.94, 4.55, z, 0.23, 9.1, 0.25)
  }
  const curve = (t: number) => 33 + 7.5 * (1 - t * t)
  for (let i = 0; i < 32; i++) {
    const t = i / 16 - 1,
      a = curve(t),
      b = curve(t + 1 / 16)
    const x = 148 + ((i + 0.5) * 66) / 32,
      z = (a + b) / 2
    const angle = -Math.atan2(b - a, 66 / 32)
    const span = Math.hypot(66 / 32, b - a) + 0.06
    part(new T.BoxGeometry(span, 18.4, 0.21).rotateY(angle), curtain, x, 9.2, z)
    box(iron, x - 66 / 64, 9.27, a, 0.18, 18.54, 0.42)
    for (const y of [4.52, 9.14, 13.76, 18.38])
      part(new T.BoxGeometry(span, 0.22, 0.48).rotateY(angle), iron, x, y, z)
    // Close the variable gap between the straight roof and the bowed facade.
    box('#d6dbd9', x, 18.54, (z + 41) / 2, 66 / 32, 0.14, 41 - z)
  }
  for (const z of [35, 39, 43, 47, 51, 55, 59, 63, 67]) {
    box(iron, 214.05, 9.2, z, 0.27, 18.4, 0.23)
    box(iron, 147.95, 13.99, z, 0.29, 8.82, 0.22)
  }
  for (const x of [148, 214]) {
    box(curtain, x, 9.2, 36.75, 0.17, 18.4, 7.5)
    for (const y of [4.52, 9.14, 13.76, 18.38]) box(iron, x, y, 50, 0.4, 0.22, 34)
  }
  // Ochre cladding and dark lettering on the west wall facing the campus.
  for (let i=0;i<17;i++) box('#966139',148.97,9.2,54+i*3,.055,18.4,.034)
  for (let i=0;i<10;i++) box('#966139',148.96,1.8+i*1.8,78,.05,.033,48.9)
  label(148.89,14,81,24,3.4,paint(1536,224,c=>{
    c.fillStyle='#1f314a'
    c.font='bold 112px KaiTi,serif'
    c.textAlign='center'
    c.fillText('北京师范大学  庆阳实验学校',768,118)
    c.font='bold 40px Georgia,serif'
    c.fillText('Qingyang Experimental School of Beijing Normal University',768,186)
  })).rotation.y=-Math.PI/2
  // The theatre has two offset roof masses behind the curved street frontage.
  box(bronzeWall, 193, 7.5, 103, 45, 15, 22)
  box('#8c8780', 193, 15.14, 103, 45.6, 0.3, 22.5)
  for (const [x,z,w,d,h] of [[181,54,48,23,18.7],[168,82,34,33,18.7],[198,82,28,30,17.3],[193,103,42,21,15.3]]) {
    box('#867f77', x, h, z, w, 0.22, d)
    for (const side of [-1,1]) {
      box('#bcb8ae', x + side*w/2, h + 0.14, z, 0.43, 0.47, d)
      box('#bcb8ae', x, h + 0.14, z + side*d/2, w, 0.47, 0.43)
    }
    for (let u = -w/2 + 2; u < w/2; u += 2.8)
      box('#9f9890', x + u, h + .13, z, .07, .07, d)
    box('#a49e93', x + w*.18, h + .6, z - d*.17, w*.24, 1.2, d*.23)
  }
  for (const x of [151, 177, 203]) {
    box(groundCover, x, 0.05, 24, 19, 0.14, 6)
    turfBed(rectAt(x,24,19,6),()=>.12)
  }
  section = '北区附中老校门'
  pavingAt(heritageGate.x, heritageGate.z, heritageGate.w, heritageGate.d, 0.019)
  buildHeritageGate(part, block, paint)
  // Closed ground-floor doors on both faces. The link is solid across the lane.
  const galleryGlass = mat('#47606b', null, { metalness: 0.35, roughness: 0.23 })
  const linkHeight = hallHeight(5), storey = linkHeight / 5
  for (const s of [-1, 1]) {
    section = s < 0 ? '北区西楼连廊' : '南区西楼连廊'
    baseY = s>0 ? westRise : 0
    for (const { x, z, w, d, door } of westLinks) {
      const mid = s * z, entry = s * door, halfDoor = 1.76
      block(x, mid, w, d, linkHeight)
      box('#a99e87',x,linkHeight,mid,w+.8,.2,d)
      for(const edge of [-1,1]){
        box('#e9e0cc',x+edge*w/2,linkHeight+.23,mid,.52,.37,d)
        box('#e9e0cc',x,linkHeight+.23,mid+edge*(d/2-.28),w,.37,.55)
      }
      box('#5e6769',x+1.8,linkHeight+.12,mid,2.3,.06,d*.65)
      for (let level = 0; level < 5; level++) {
        const y = level * storey
        box(cream, x, y + storey - 0.18, mid, w + 0.36, 0.36, d)
        const spans = level ? [[mid - d / 2, mid + d / 2]] : [
          [mid - d / 2, entry - halfDoor], [entry + halfDoor, mid + d / 2],
        ]
        for (const [a, b] of spans) {
          const length = b - a, center = (a + b) / 2
          const count = Math.round(length / 3.8)
          box(gold, x, y + 0.45, center, w, 0.9, length)
          box(galleryGlass, x, y + 2.18, center, w - 0.1, storey - 1.19, length)
          for (const side of [-1, 1]) {
            const face = x + side * w / 2
            box(cream, face, y + 0.91, center, 0.32, 0.12, length)
            box(iron, face, y + 2.91, center, 0.1, 0.07, length)
            for (let k = 0; k <= count * 3; k++) {
              const post = k % 3 === 0
              box(post ? gold : iron, face, y + 1.75, a + k * length / (count * 3),
                post ? 0.38 : 0.106, 3.5, post ? 0.33 : 0.06)
            }
          }
        }
      }
      box(gold, x, 1.75, entry, w, 3.5, halfDoor * 2)
      for (const side of [-1, 1]) north.glazedDoor(x + side * w / 2, entry, side, 0, 0, true)
    }
    // Slim vertical fins on the track-facing ends of the western courts.
    for (const { z, half, near, far } of westCourts) {
      for (const [x, center] of [
        [near, s * (z - half)],
        [far, s * (z + half)],
      ]) {
        const inset = s < 0 && z === westCourts[0].z && x === near ? 1.25 : 0
        baseY = inset ? terrace.height : s>0 ? westRise : 0
        for (const dz of [-5.5 + inset, -2, 2, 5.5 - inset]) {
          pier(x + 0.3, center - inset + dz, 0.72, 18.72, 0.64)
          box(cream, x + 0.59, 18.62, center - inset + dz, 0.59, 0.16, 0.73)
        }
        box(cream, x + 0.42, 18.88, center - inset, 1.24, 0.26, 12.88 - 2*inset)
        baseY = 0
      }
    }
  }
  yield "装配庭院"
  // Ochre cladding and inset window strips in the photographed courtyard.
  for (const side of [-1, 1]) {
    const edge = heritageGate.z + side * 15
    baseY = side > 0 ? terrace.height : 0
    const bays = side === -1 ? 11 : 9
    const pitch = (254.5 + (side === -1 ? westCourts[0].far : westCourts[0].near)) / bays
    for (let j = 0; j < bays; j++) {
      const x = -254.5 + (j + 0.5) * pitch
      if (j === Math.floor(bays * 0.55)) continue // projecting stair bays
      for (let k = 0; k < 2; k++) {
        const px = x + ((k - 0.5) * pitch) / 2
        if ((j === 0 && k === 0) || (j === bays - 1 && k === 1)) continue
        box('#92836e', px, 9.55, edge - side * 0.24, pitch / 2, 17.52, 0.12)
        for (let floor = 0; floor < 5; floor++) {
          const y = 2.18 + floor * 3.84
          box(iron, px, y, edge - side * 0.34, 1.13, 1.99, 0.12)
          box(galleryGlass, px, y, edge - side * 0.42, 1.01, 1.85, 0.05)
          box(iron, px, y, edge - side * 0.46, 0.047, 1.86, 0.04)
          box(iron, px, y + 0.52, edge - side * 0.46, 1.04, 0.067, 0.045)
          box('#c7b99e', px, y - 1, edge - side * 0.41, 1.26, 0.1, 0.35)
        }
        pier(px - pitch / 4, edge - side * 0.32, 0.71, 18.48, 0.61)
      }
    }
    box(cream, -254.5 + (pitch * bays) / 2, 18.53, edge - side * 0.51, pitch * bays, 0.18, 0.68)
    baseY = 0
  }
  const arcade = portico(box, part, ochre)
  yield "装配校门"
  // Use the north campus plan coordinates for both gates. A half turn keeps
  // the plaques legible and the same left/right order viewed from the street.
  const gates: { section: string; foldingGate: T.Group }[] = []
  function mainEntrance(sign: number) {
    const turn = -sign, angle = sign > 0 ? Math.PI : 0
    const zAt = (z: number) => entranceZ(sign, z)
    const piece: typeof box = (m,x,y,z,w,h,d,solid) => box(m,turn*x,y,zAt(z),w,h,d,solid)
    function inscription(x: number, y: number, z: number, w: number, h: number, texture: T.Texture) {
      label(turn*x,y,zAt(z),w,h,texture).rotation.y = angle
    }
    const pale = '#eeeae3', joint = '#b1a99f', foot = '#344863', gilded = '#bf8b31'
    function eave(x: number, z: number, y: number, w: number, d: number, rise: number) {
      piece(pale, x, y - .41, z, w + .22, .42, d + .18)
      piece(joint, x, y - .62, z, w, .066, d)
      roof(turn * x, y, zAt(z), w, d, rise)
      piece(pale, x, y + rise + .06, z, w - d + .45, .21, .38)
    }
    function pier(x: number, z: number, h: number, w: number) {
      piece(pale, x, h/2, z, w, h, w, true)
      piece(foot, x, .48, z, w + .17, .96, w + .17)
      piece('#23344c', x, 1.02, z, w + .28, .16, w + .28)
      install('PierSkirt',turn*x,0,zAt(z),angle,w+.26,1,w+.26)
      for (const side of [-1,1])
        piece('#fcf9f1', x + side*(w/2 - .11), (h+1)/2, z + w/2, .14, h-1, .09)
    }
    function plaque(x: number, name: string) {
      piece('#694c29', x, 3.66, -17.59, .72, 4.48, .1)
      piece(gilded, x, 3.66, -17.51, .66, 4.42, .08)
      inscription(x, 3.66, -17.458, .59, 4.31, paint(128,1024,c=>{
        c.font = 'bold 75px KaiTi,serif'
        c.fillStyle = '#422c16'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        Array.from(name).forEach((v,i)=>c.fillText(v,64,512+79*(i-(name.length-1)/2)))
      }))
    }
    piece(pale,0,7.73,-21.6,43,2.36,6.8,true)
    for (const face of [-1,1]) {
      const edge = -21.6 + face*3.41
      for (let i=-14;i<=14;i++) piece(joint,i*1.48,7.75,edge,.017,2.31,.028)
      for(const y of [6.83,7.69,8.55]) piece(joint,0,y,edge,43,.025,.032)
      piece(pale,0,6.6,edge,43.3,.19,.23)
      piece(foot,0,8.75,edge,43,.13,.18)
    }
    eave(0,-21.6,9.44,45,10.6,1.71)
    piece(foot,0,11.28,-21.6,35,.98,2.8)
    piece(pale,0,11.86,-21.6,35.44,.21,3.14)
    for(let i=-8;i<=8;i++) piece(pale,i*2.16,11.31,-21.6,.13,1,2.99)
    for(let i=-5;i<=5;i++) if(!install('CeilingLight',turn*i*3.67,6.50,zAt(-21.6),angle))piece('#fff6c6',i*3.67,6.52,-21.6,1.1,.07,.25)
    for (const side of [-1,1]) {
      for (const z of [-24.2,-18.62]) {
        pier(side*9.6,z,8.91,1.88)
        pier(side*14.4,z,8.91,1.58)
      }
      plaque(side*9.6, side<0?'北京师范大学庆阳实验学校':'北京师范大学庆阳附属学校')
      // Recessed duty windows behind the lower five-pier pedestrian wings.
      piece(pale,side*18.17,3.28,-21.6,6.85,6.56,6.8,true)
      for(const face of [-1,1]) {
        const v=-21.6+face*3.49
        piece(foot,side*18.17,1.92,v,4.73,1.54,.19)
        for(let i=-2;i<=2;i++) piece(north.glass,side*18.17+i*.9,1.91,v+face*.11,.83,1.37,.06)
        piece(joint,side*18.17,1.11,v,5,.14,.48)
      }
      eave(side*28,-16.18,6.22,20,5.9,1.09)
      for(const v of [-17.95,-14.27]) {
        for(let i=0;i<5;i++) pier(side*(19.1+i*4.4),v,5.65,1.28)
        piece(pale,side*27.9,4.69,v,18.94,.96,1.24,true)
        piece(joint,side*27.9,4.22,v,19,.09,1.34)
      }
      for (let i=0;i<4;i++) {
        const x=side*(10.94+i*.78)
        piece(foot,x,.52,-19,.22,1.04,1.1,true)
        piece('#9aafbb',x,1.05,-19,.24,.09,1.12)
        piece('#bf3530',x+side*.18,.77,-18.63,.32,.38,.07)
      }
      const wallX = side * mainGate.wallX, wallZ = -mainGate.sourceWallZ
      piece(pale,wallX,1.84,wallZ,mainGate.wallWidth,3.68,mainGate.wallDepth,true)
      piece('#d4cfc1',wallX,3.72,wallZ,mainGate.wallWidth+.2,.16,.66)
      piece(foot,wallX,.13,wallZ,mainGate.wallWidth+.2,.26,.57)
      inscription(wallX,2,wallZ+mainGate.wallDepth/2+.03,16,1.36,paint(2048,192,c=>{
        c.font='bold 119px KaiTi,serif'
        c.textAlign='center'
        const words=side>0?'明德尚学能群力行':'北京师范大学庆阳实验学校'
        Array.from(words).forEach((ch,i)=>{
          const u=(i+.5)*2048/words.length
          c.fillStyle='#887f74'
          c.fillText(ch,u+3,141)
          c.fillStyle='#fffdf5'
          c.fillText(ch,u,137)
        })
      }))
    }
    // The curb crossing stays fixed; the keep-clear paint is trimmed to
    // the newly shorter apron and stops before the translated gate track.
    pavingAt(0, sign * 9.15, 12, 1.32, .014)
    const {markingFront, markingBack, markingHalfWidth} = mainGate
    const markDepth = markingBack - markingFront, markZ = (markingFront + markingBack) / 2
    for (const x of [-markingHalfWidth, markingHalfWidth])
      box('#d6a039',x,.026,sign*markZ,.09,.014,markDepth)
    for(const dir of [-1,1]) for(let i=-3;i<=3;i++){
      const v=i*1.8, l=Math.max(-markingHalfWidth,-markDepth/2-v), r=Math.min(markingHalfWidth,markDepth/2-v)
      if (r <= l) continue
      part(new T.BoxGeometry((r-l)*Math.SQRT2,.012,.082).rotateY(-dir*Math.PI/4),
        '#d6a039',turn*dir*(l+r)/2,.026,sign*(markZ-v-(l+r)/2))
    }
    piece('#7b8793',0,.018,-19.48,17.3,.019,.22)
    const bars = []
    for(let i=0;i<32;i++){
      const x=(i+.5)*.53
      for(const dir of [-1,1]) bars.push(new T.BoxGeometry(.061,1.46,.059)
        .rotateZ(dir*.39).translate(x,.83,dir*.054))
      bars.push(new T.BoxGeometry(.055,1.54,.15).translate(x,.85,0))
    }
    bars.push(new T.BoxGeometry(16.96,.21,.33).translate(8.48,1.61,0))
    for (const x of [-8.47,8.47]) {
      piece(foot,x,.78,-19.48,.31,1.56,.58,true)
      piece('#8f9da5',x,1.59,-19.48,.36,.1,.63)
    }
    const grille = new T.Mesh(mergeGeometries(bars),mat('#243447'))
    grille.castShadow = true
    const foldingGate = new T.Group()
    foldingGate.name = section + '伸缩栏'
    foldingGate.add(grille)
    foldingGate.rotation.y = angle
    gates.push({ section, foldingGate })
    foldingGate.position.set(-8.48 * turn, 0, zAt(-19.48))
    foldingGate.scale.x = editable ? .18 : 1
  }
  for (const { sign: s, front, gap } of campuses) {
    section = s < 0 ? '北区正门' : '南区正门'
    mainEntrance(s)
    north.gateLights(s)
    for (const side of [-1, 1]) {
      section = s < 0 ? '北区连廊' : '南区连廊'
      block(side * 5.25, front, 2.05, 8, 9.2)
      box(cream, side * 5.25, 0.36, front, 2.27, 0.72, 8.18)
      // Deep lintels and two continuous cream bands on the plaza bridge.
      const span = gap - 6.25
      box(cream, side * (6.25 + span / 2), 5.65, front, span + 0.15, 2.46, 6.1, true)
      for (const face of [-1, 1]) {
        for (const h of [5.62, 6.9])
          box('#fff5e3', side * (6.25 + span / 2), h, front + face * 3.13, span + 0.15, 0.22, 0.27)
        box(cream, side * 5.25, 7.75, front + face * 4.06, 0.34, 1.85, 0.16)
      }
      if (s < 0) continue
      for (const depth of [14, 19])
        box(gold, side * 49, 2.54, front + depth, 1.16, 5.08, 1.16, true)
      box(cream, side * 49, 5, front + 17, 4.4, 0.88, 18, true)
      for (const x of [12, 26, 40, 54]) {
        const px = x * side
        pole('#536776', px, 0, s * 65, 0.13, 6.8)
        pole('#e05137', px, 1.3, s * 65, 0.22, 5.8)
        pole('#f5c75a', px, 6.94, s * 65, 0.45, 0.32, 0.23)
        block(px, s * 65, 0.4, 0.4, 7)
      }
    }
    // The arch has an actual opening through both faces and a recessed soffit.
    const arch = new T.Shape()
    arch.moveTo(-4.225, 4.35)
    arch.absarc(0, 4.35, 4.225, Math.PI, 0, true)
    arch.lineTo(4.225, 9.2)
    arch.lineTo(-4.225, 9.2)
    arch.closePath()
    part(new T.ExtrudeGeometry(arch, { depth: 8, bevelEnabled: false }), ochre, 0, 0, front - 4)
    block(0, front, 8.45, 8, 9.2, 8.5)
    arcade.arch(front)
    box(cream, 0, 9.47, front, 12.55, 0.63, 8.3)
    roof(0, 10.35, front, 14, 10, 1.6)
    // Elevated gallery set back behind the arch. Keep the ground passage open.
    const bridge = front + s * 5.65
    box(gold, 0, 8.1, bridge, 2 * gap + 1, 4.32, 3.15, true)
    box(cream, 0, 10.33, bridge, 2 * gap + 1, 0.22, 3.38)
    for (const face of [-1, 1])
      for (let i = -4; i <= 4; i++) {
        box('#52778a', i * 2.48, 8.44, bridge + face * 1.61, 2.15, 2.22, 0.1)
        box(iron, i * 2.48, 8.44, bridge + face * 1.68, 0.07, 2.22, 0.06)
      }
  }
  section = '北区穿楼通道'
  for (const side of [-1, 1]) {
    const { inner, outer, z, d } = northPassage
    const x = (side * (inner + outer)) / 2
    pavingAt(x, z, outer - inner, d + 6, 0.043)
    for (const dx of [-2.2, 2.2]) box('#968e7f', x + dx, 0.048, z, 0.14, 0.009, d + 6)
  }
  section = '南区穿楼通道'
  for (const side of [-1, 1]) atGrade(0, southFoot, () => north.stairBridge(side))
  section = '南区教学楼中庭'
  const { half: courtHalf, front: lip, back, height } = southCourt
  const yardZ = (lip + back) / 2
  box('#968e7f', 0, -height / 2, yardZ, courtHalf * 2, height, back - lip, true)
  pavingAt(0, yardZ, courtHalf * 2, back - lip, 0.012)
  section = '南区双水院'
  north.court(true)
  section = '南区断臂维纳斯'
  const marble = new T.MeshStandardMaterial({color:'#f9f5ee', roughness:.65, bumpMap:grainBump, bumpScale:.002})
  const {x:vx,z:vz,radius:vr} = venus
  part(new T.CylinderGeometry(vr,vr,.16,64), '#c4bca9',vx,.11,vz)
  part(new T.CylinderGeometry(vr-.31,vr-.21,.28,64), '#56692e',vx,.29,vz)
  for (let i=-5;i<=5;i++) {
    const r = vr / 5.5
    block(vx,vz+i*r,2*Math.sqrt(vr*vr-(i*r)**2),r,.64)
  }
  for (const [y,h,w] of [[.43,.32,1.9],[.665,.15,1.72],[.93,.4,1.51],[1.18,.11,1.65],[1.29,.12,1.35]]) {
    box(marble,vx,y,vz,w,h,w*.87)
  }
  block(vx,vz,1.85,1.65,4.26)
  section = '北区孔子像'
  north.monument()
  section = '北区双水院'
  north.court()
  section = '北区门厅与坡道'
  north.gateway()
  section = '北区黄砖林荫路'
  north.avenue(-1)
  section = '南区黄砖路'
  north.avenue(1)
  section = '北区东侧花架'
  north.gardenWalk()
  // Abstract red ribbons on the tapered plinth seen in the four-storey plaza.
  section = '南区红色雕塑'
  const red = '#d4281a'
  box('#b5aa94', 0, 0.006, 54.5, 12.2, 0.014, 17.5)
  box('#ded3bd', 0, 0.009, 54.5, 11.4, 0.014, 16.7)
  box('#cfc4ae', 0, 0.08, 52, 9.2, 0.16, 6.2, true)
  box('#778882', 0, 0.24, 52, 8, 0.32, 5, true)
  const plinth = mat('#697b76', null, {
    roughness: 0.47,
    metalness: 0.18,
    bumpMap: grainBump,
    bumpScale: 0.03,
  })
  stones.add(plinth)
  part(new T.CylinderGeometry(1.72, 0.72, 3.75, 32), plinth, 0, 2.275, 52)
  for (const y of [0.49, 0.69, 1.52, 2.35, 3.18, 4.03]) {
    const radius = 0.739 + (y - 0.4) / 3.75
    part(
      new T.CylinderGeometry(radius + 0.008, radius, y > 4 ? 0.12 : 0.04, 32),
      y > 4 ? '#967042' : '#354455',
      0,
      y,
      52,
    )
  }
  block(0, 52, 2.6, 2.1, 8.1)
  function flame(points: number[][], width: number) {
    const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
    const sections = 30
    const pos: number[] = [],
      uv: number[] = [],
      idx: number[] = []
    for (let i = 0; i <= sections; i++) {
      const t = i / sections,
        p = path.getPoint(t),
        v = path.getTangent(t)
      const a = width * (0.03 + Math.sin(t * Math.PI) ** 0.65),
        b = 0.18
      for (const [u, w] of [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ]) {
        pos.push(p.x + u * v.y * a, p.y - u * v.x * a, p.z + w * b)
        uv.push(u, w)
      }
      if (i > 0)
        for (let k = 0; k < 4; k++) {
          const j = (i - 1) * 4 + k,
            l = (i - 1) * 4 + ((k + 1) % 4)
          idx.push(j, j + 4, l, l, j + 4, l + 4)
        }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    const m = mat(red)
    m.side = T.DoubleSide
    part(g.rotateY(Math.PI), m, 0, 0, 52)
  }
  flame(
    [
      [-1.6, 4, 0],
      [0.14, 4.5, 0.12],
      [0.85, 6.8, 0],
      [-0.18, 8.1, -0.32],
      [-1.72, 8.15, 0],
      [-2.14, 9.36, 0.12],
    ],
    0.76,
  )
  flame(
    [
      [-0.9, 4.15, 0.1],
      [1.83, 4.64, 0.17],
      [2.12, 5.76, 0.32],
      [1.6, 6.87, 0],
      [1.94, 7.58, 0.08],
    ],
    0.52,
  )
  flame(
    [
      [0.5, 4.3, 0.38],
      [-1.45, 4.32, 0.42],
      [-1.65, 5.66, 0],
      [-1.27, 6.43, 0.13],
      [-2.19, 7.37, 0.3],
    ],
    0.34,
  )
  const blossoms = [0, 1, 2, 3].map(i => plantGeometry('Flower' + i) ?? flowerGeometry(i))
  const petals = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.89 })
  const flowerRows: T.Mesh[] = []
  const blades = understory ? [bermudaClump(understory,0),bermudaClump(understory,1)] :
    [plantGeometry('Grass0'), plantGeometry('Grass1')]
  const grassMaterial = new T.MeshStandardMaterial({
    name:'Meadow grass',vertexColors:!understory,side:T.DoubleSide,roughness:.95,
    map:understory?.bermuda??null,alphaTest:understory ? .32 : 0,alphaToCoverage:true,
  })
  const greenery = { north: 0, south: 0, crowns: 0 }
  function grasses(x: number, y: number, z: number, i: number) {
    const tuft = blades[Math.abs(i) % 2]
    if (!tuft) return
    const k = .88 + .31 * (1 + Math.sin(i * 3.17))
    part(tuft.clone().scale(k, k, k).rotateY(i * 2.39996), grassMaterial, x, y, z)
    if (z < 0) greenery.north++
    else greenery.south++
  }
  section = '校园绿岛'
  for (const {x,z,w,d} of gardens) {
    // Stay inside the grass polygon. The same grade calculation as the bed keeps
    // tufts out of the road and prevents floating geometry on sloped gardens.
    const alongX = w >= d
    const length = Math.max(w, d), width = Math.min(w, d)
    const count = Math.min(24, Math.floor(length / .85))
    for (let i = 0; i < count; i++) {
      const u = (i+.5)/count * (length-.6) - (length-.6)/2
      const v = (i%2 ? 1 : -1) * width * (.25+.1*Math.sin(i*3.18+z))
      const gx = x + (alongX ? u : v), gz = z + (alongX ? v : u)
      const sloped = Math.abs(x)>sideGrade.inner && Math.abs(x)<sideGrade.east && z>sideGrade.start
      const soil=.066 + (sloped ? yardGrade(gx,gz) : yardGrade(x,z))
      grasses(gx,soil,gz,i+Math.round(z))
      // Repeat small, staggered drifts along the sunny face of the plaza
      // gardens. Preserve the existing paths, rear doors and bare tree pits.
      if(alongX && width>=3 && Math.abs(x)<67 && Math.abs(z)<=70 && i%5===1){
        const side=z<0?1:-1
        for(let k=0;k<9;k++){
          const a=k*2.4+i,r=.12*Math.sqrt(k)
          const fx=gx+r*Math.cos(a),fz=z+side*(width*.34+r*Math.sin(a))
          const scale=.62+.26*Math.sin(i+k*1.36)**2
          const flower=blossoms[(i+k)%5===0?3:0].clone().scale(scale,scale,scale)
          flower.rotateY(a).rotateZ(.19*Math.sin(a))
          part(flower,petals,fx,soil,fz)
        }
      }
    }
  }
  function florets(x: number, y: number, z: number) {
    for (let k = 0; k < 5; k++) {
      const a = k * 2.4,
        h = 0.09 + rand() * 0.18
      const px = x + 0.11 * Math.sin(a),
        pz = z + 0.11 * Math.cos(a)
      const size = 0.79 + rand() * 0.44
      const variety = Math.floor(rand() * 4)
      const sprig = blossoms[variety]
        .clone()
        .scale(size, 0.59 + h * 2.1, size)
        .rotateY(a + z)
        .rotateZ(0.24 * Math.sin(a + x))
      part(sprig, petals, px, y - 0.164, pz)
    }
  }
  // Flower heads grow from the raised bed. Avoid consuming the tree placement seed.
  section = '北区孔子像'
  for (let j = 0; j < 255; j++) {
    const angle = j * 2.4
    const radius = 1.17 + 1.57 * Math.sqrt(j / 255)
    const stem = blossoms[j % 9 < 5 ? 2 : j % 4].clone()
    stem.scale(0.86, 0.86 + 0.19 * Math.cos(33 * angle), 0.86)
      .rotateY(angle).rotateZ(0.19 * Math.sin(angle * 7))
    part(stem, petals, statue.x + Math.cos(angle) * radius, 0.54, statue.z + Math.sin(angle) * radius)
  }
  // North plaza centerpiece: granite plinth, motto stone, traditional bronze bell, and stone-curbed planters.
  section = '北区校训石'
  const graniteLight = '#cfc4ae',
    graniteMid = '#b5aa94',
    graniteDark = '#7d766b',
    graniteCap = '#e2d8c3'
  // Flush ceremonial granite border framing the motto stone and bell axis.
  box(graniteMid, 0, 0.025, -54.75, 12.2, 0.04, 18.5)
  box('#ded3bd', 0, 0.047, -54.75, 11.4, 0.014, 17.7)
  // Two-step granite pedestal under the motto stone (both steps <= 0.221m so players can step onto the apron).
  box(graniteLight, 0, 0.08, -53.85, 12.16, 0.16, 3.24, true)
  box(graniteDark, 0, 0.165, -52.27, 12.16, 0.02, 0.08)
  box(graniteDark, 0, 0.165, -55.43, 12.16, 0.02, 0.08)
  box(graniteMid, 0, 0.25, -53.85, 11.68, 0.18, 2.48, true)
  box(graniteDark, 0, 0.355, -53.85, 11.42, 0.04, 2.2)
  // A sculpted, engraved stone instead of the flat extruded sign and hovering
  // decal. The original brush artwork is baked into the mineral PBR albedo.
  const mineral=stoneTextures(motto.texture.image)
  const stone=mottoGeometry()
  const frontMaterial=mat('#ffffff',mineral.color,{name:'Engraved limestone',roughness:.86,roughnessMap:mineral.rough,bumpMap:mineral.bump,bumpScale:.017,side:T.DoubleSide})
  const edgeMaterial=mat('#ffffff',mineral.edge,{name:'Weathered limestone',roughness:.94,roughnessMap:mineral.rough,bumpMap:grainBump,bumpScale:.018,side:T.DoubleSide})
  part(stone.face,frontMaterial,0,.5,-54.6)
  part(stone.edge,edgeMaterial,0,.5,-54.6)
  block(0,-53.8,11.4,2.1,3.22,.34)
  // The flush-stone apron previously intersected adjacent paving. Keep the
  // plinth unchanged but eliminate z-fighting between thin overlapping faces.
  // Render only the visible grain following the modeled surface.
  stones.add(edgeMaterial)

  section = '北区铜钟'
  // In the school's front view the dark monument is an open, tapered
  // framework with three suspended registers, visible above the stone.
  const bellZ = -60,
    bronze = '#634435'
  for (let level = 0; level < 3; level++) {
    const radius = 2.72 - level * 0.36
    part(
      new T.CylinderGeometry(radius, radius + 0.04, 0.18, 8).rotateY(Math.PI / 8),
      level === 1 ? graniteMid : graniteLight,
      0,
      0.09 + level * 0.18,
      bellZ,
    )
    block(0, bellZ, radius * 1.84, radius * 1.84, 0.18 * (level + 1))
  }
  block(0, bellZ, 2.96, 2.96, 8.35, 0.54)
  part(new T.CylinderGeometry(1.52, 1.7, 0.56, 32), bronze, 0, 0.82, bellZ)
  const ringRadius = (y: number) => 1.59 - 0.091 * y
  for (const y of [1.2, 3.55, 5.83, 8.1]) {
    const radius = ringRadius(y)
    part(new T.CylinderGeometry(radius, radius + 0.045, 0.36, 40, 1, true), bronze, 0, y, bellZ)
    for (const dy of [-0.17, 0.17])
      part(new T.TorusGeometry(radius + 0.02, 0.037, 6, 40).rotateX(Math.PI / 2), '#513d31', 0, y + dy, bellZ)
  }
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4
    const rib = new T.BoxGeometry(j % 2 ? 0.115 : 0.36, 7.22, 0.115).rotateX(-0.091).rotateY(a)
    part(rib, bronze, Math.sin(a) * 1.18, 4.65, bellZ + Math.cos(a) * 1.18)
    for (const y of [3.55, 5.83, 8.1]) {
      const t = a + Math.PI / 8,
        radius = ringRadius(y) - 0.05
      const x = Math.sin(t) * radius,
        z = bellZ + Math.cos(t) * radius
      pole(bronze, x, y - 0.91, z, 0.02, 0.75)
      part(new T.CylinderGeometry(0.091, 0.159, 0.29, 10), '#967042', x, y - 0.94, z)
      pole('#967042', x, y - 1.14, z, 0.045, 0.075)
    }
  }
  // A low planting strip softens the granite plinth without hiding the writing.
  box('#51402c', 0, 0.122, -51.92, 11.85, 0.24, 0.56, true)
  for (let i = 0; i < 115; i++) {
    const x = ((i + 0.16 + 0.68 * rand()) / 115 - 0.5) * 11.56,
      z = -51.92 + (rand() - 0.5) * 0.38
    const size = 0.74 + 0.39 * rand(),
      yaw = rand() * Math.PI * 2
    const sprig = blossoms[i % 4]
      .clone()
      .scale(size, 1.05 + size * 0.2, size)
      .rotateY(yaw)
    part(sprig, petals, x, 0.242, z)
    if (i % 3 === 0) florets(x, 0.43, z)
  }
  box('#564733', 0, 0.194, -51.627, 11.94, 0.14, 0.061)
  box(graniteLight, 0, 0.112, -51.58, 12.02, 0.221, 0.11)
  section = '广场花坛'
  // Both North and South plazas: stone-curbed planters with soil bed, clipped greenery, and layered flowers.
  for (const s of [-1, 1])
    for (const side of [-1, 1]) {
      const x = side * 6.85,
        cz = s * 54.5,
        len = 16,
        w = 1.42
      box(graniteMid, x, 0.19, cz, w, 0.38, len)
      // Raised stone coping rim along all four edges and corner cap posts.
      for (const dx of [-w / 2 + 0.08, w / 2 - 0.08]) box(graniteCap, x + dx, 0.41, cz, 0.16, 0.06, len)
      for (const dz of [-len / 2 + 0.08, len / 2 - 0.08]) box(graniteCap, x, 0.41, cz + dz, w, 0.06, 0.16)
      for (const dx of [-w / 2 + 0.1, w / 2 - 0.1])
        for (const dz of [-len / 2 + 0.1, len / 2 - 0.1])
          box(graniteCap, x + dx, 0.45, cz + dz, 0.22, 0.08, 0.22)
      // Dark soil and layered clipped hedge core inside the curb.
      box('#5b4a3a', x, 0.36, cz, w - 0.32, 0.08, len - 0.32)
      box('#404825', x, 0.46, cz, w - 0.54, 0.16, len - 0.58)
      if(editable)box('#6e973e', x, 0.55, cz, w - 0.58, 0.1, len - 0.72)
      block(x, cz, w + 0.04, len + 0.04, 0.58)
      for (let j = 0; j < 40; j++) {
        const fz = cz - (len / 2 - 0.6) + (j / 39) * (len - 1.2) + (rand() - 0.5) * 0.24
        const fx = x + (rand() - 0.5) * 0.68
        if(editable)part(new T.IcosahedronGeometry(0.22, 1), '#446837', fx, 0.58, fz)
        florets(fx, 0.65, fz)
        if (j % 2 === 0) grasses(x + (j % 4 ? .31 : -.31), .58, fz, j + (s < 0 ? 1 : 0))
      }
    }
  const footballNet = paint(64, 64, (c) => {
    c.lineWidth = 3.8
    c.strokeStyle = '#fffbe9'
    c.strokeRect(0, 0, 64, 64)
  })
  footballNet.wrapS = footballNet.wrapT = T.RepeatWrapping
  const cord = mat('#fffbee', footballNet, {
    transparent: true,
    opacity: 0.85,
    alphaTest: 0.015,
    depthWrite: false,
    side: T.DoubleSide,
  })
  function weave(w: number, h: number) {
    const panel = new T.PlaneGeometry(w, h, 10, 6)
    const uv = panel.getAttribute('uv')
    for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * w * 7.4, uv.getY(j) * h * 7.4)
    return panel
  }
  const textiles=sportsTextile(scene,editable)
  function goalMesh(x: number, z: number, side: number) {
    if(textiles.add('Goal',x,baseY,z,side,cord))return
    const back = weave(7.32, 2.27)
    const p = back.getAttribute('position')
    for (let i = 0; i < p.count; i++)
      p.setZ(i, side * 0.24 * (1 - (p.getX(i) / 3.66) ** 2) * (1 - (p.getY(i) / 1.135) ** 2))
    back.computeVertexNormals()
    part(back, cord, x, 1.22, z + side * 1.4)
    part(weave(7.32, 1.4).rotateX(-Math.PI / 2), cord, x, 2.37, z + side * 0.7)
    for (const dx of [-3.66, 3.66])
      part(weave(1.4, 2.28).rotateY(Math.PI / 2), cord, x + dx, 1.22, z + side * 0.7)
  }
  section = '运动场塑胶边带'
  // The pull-up equipment floor is the color reference for all green EPDM.
  const greenRubber = '#27935e'
  const rubber = mat(greenRubber,null,{name:'Green sports rubber',roughness:rubberRoughness})
  for(const p of trackRoadAprons) if (p.z>0) sitePlane(rubber,p.x,p.z,p.w,p.d,.003,2.17)
  const deck = northDeck
  const edgeStone = mat('#c2bcae',null,{roughness:.88,bumpMap:grainBump,bumpScale:.014})
  const stairStone = mat('#c5c4bd',null,{roughness:.84,bumpMap:grainBump,bumpScale:.009})
  // Retain the deck with a full stone sidewall and a thin EPDM wearing
  // course. The basketball apron stays continuous up to the gym street.
  section='北区运动场高台'
  for(const b of northDeckPieces()){
    const x=(b.l+b.r)/2,z=(b.n+b.s)/2,w=b.r-b.l,d=b.s-b.n
    // Seat the rubber on the concrete, with a distinct depth separation.
    // Never stack a nearly coplanar stone top beneath the visible EPDM.
    const foundationTop=fieldRise-.085, wearTop=fieldRise-.018
    box(edgeStone,x,(foundationTop-.05)/2,z,w,foundationTop+.05,d)
    box(rubber,x,(foundationTop+wearTop)/2,z,w,wearTop-foundationTop,d)
    block(x,z,w,d,fieldRise,-.05)
  }
  // Grounded, planted shoulders on three sides and open, flush approach
  // landings at every stair. Each path is excluded from lawn generation.
  section='北区运动场绿化带'
  for(const side of ['east','south','west'] as const){
    const axisX=side!=='south'
    const lo=axisX?deck.n:-200.6,hi=axisX?deck.s:deck.r
    const access=northFieldAccesses.filter(a=>a.side===side)
    const edge=access[0].edge,road=access[0].road
    const edgeLo=Math.min(edge,road),edgeHi=Math.max(edge,road)
    function verge(a:number,b:number){
      if(b<=a)return
      const rect=axisX?{l:edgeLo,r:edgeHi,n:a,s:b}:{l:a,r:b,n:edgeLo,s:edgeHi}
      sitePlane(groundCover,(rect.l+rect.r)/2,(rect.n+rect.s)/2,rect.r-rect.l,rect.s-rect.n,.036,4)
    }
    let from=lo
    for(const a of access){
      verge(from,a.center-a.width/2)
      const p=fieldAccessRect(a,a.road,a.foot)
      if(p.r>p.l+.01&&p.s>p.n+.01)
        sitePlane(paving,(p.l+p.r)/2,(p.n+p.s)/2,p.r-p.l,p.s-p.n,.035)
      from=a.center+a.width/2
    }
    verge(from,hi)
  }
  // Cap the exposed retaining walls between the wide open flights. Keep
  // the north coping on the deck side of the asphalt.
  section='北区运动场挡土墙'
  for(const side of ['east','south','west','north'] as const){
    const axisX=side==='east'||side==='west'
    const start=axisX?deck.n:deck.l,end=axisX?deck.s:deck.r
    const group=northFieldAccesses.filter(a=>a.side===side)
    // Even a side with no flights has a retaining face and a continuous coping.
    const edge=side==='east'?deck.r:side==='west'?deck.l:side==='south'?deck.s:deck.n
    const dir=side==='east'||side==='south'?-1:1
    let from=start
    function cap(a:number,b:number){
      if(b-a<.015)return
      const p=(a+b)/2,c=edge+dir*.1,len=b-a
      box(graniteLight,axisX?c:p,fieldRise-.025,axisX?p:c,axisX?.23:len,.05,axisX?len:.23)
      for(let u=a+1.35;u<b-.1;u+=1.35){
        const x=axisX?edge-dir*.002:u,z=axisX?u:edge-dir*.002
        box('#9a958a',x,fieldRise/2,z,axisX?.009:.012,fieldRise-.13,axisX?.012:.009)
      }
    }
    for(const a of group){cap(from,a.center-a.width/2);from=a.center+a.width/2}
    cap(from,end)
  }
  // Full-depth masonry and fine pale tread nosings: no rail or bollard
  // intersects these stairs. Collision tops are the visible stone levels.
  section='北区运动场无扶手入口'
  for(const access of northFieldAccesses)for(const t of fieldStairTreads(access)){
    const h=t.top-t.bottom
    box(edgeStone,t.x,t.bottom+(h-.048)/2,t.z,t.w,h-.048,t.d)
    box(stairStone,t.x,t.top-.024,t.z,t.w,.048,t.d)
    block(t.x,t.z,t.w,t.d,t.top,t.bottom)
    const dx=access.axisX?-access.dir*(access.tread/2-.065):0
    const dz=access.axisX?0:-access.dir*(access.tread/2-.065)
    box('#767b76',t.x+dx,t.top+.001,t.z+dz,access.axisX?.023:t.w-.16,.003,access.axisX?t.d-.16:.023)
    for(let k=-2;k<=2;k++){
      const offset=k*access.width/6
      box('#97978e',t.x+(access.axisX?0:offset),t.top+.001,t.z+(access.axisX?offset:0),
        access.axisX?t.w:.007,.002,access.axisX?.007:t.d)
    }
  }
  // Two unequal oval tracks, with regulation-style pitch markings sized to each field.
  const updateTurf=editable ? undefined : footballGrass(scene,sward.value)
  for (const f of fields) {
    const { x, z, w, d, fw, fd, lanes } = f
    section = z < 0 ? '北区运动场' : '南区运动场'
    const tex = paint(1024, 2048, (c) => {
      c.scale(1024 / w, 2048 / d)
      c.translate(w / 2, d / 2)
      c.fillStyle = greenRubber
      c.fillRect(-w / 2, -d / 2, w, d)
      const r = w / 2,
        a = (d - w) / 2
      function oval(radius: number, fill: string) {
        c.beginPath()
        c.arc(0, -a, radius, Math.PI, Math.PI * 2)
        c.arc(0, a, radius, 0, Math.PI)
        c.closePath()
        if (fill) {
          c.fillStyle = fill
          c.fill()
        } else c.stroke()
      }
      oval(r, '#a65951')
      c.lineWidth = 0.095
      c.strokeStyle = '#ffded0'
      for (let i = 0; i <= lanes; i++) oval(r - 0.2 - i * 1.12, '')
      oval(r - lanes * 1.12 - 0.32, z < 0 ? '#698c5b' : '#a74e47')
      // The GLB export needs flat paint. In WebGL, pitchGLSL draws the
      // lines in metres, so avoid a second blurred outline under the paint.
      if (!editable) {
        for (const s of [-1, 1])
          for (let j=0;j<lanes;j++) c.strokeRect(r-(j+1)*1.12,s*a,1.12,.11)
        return
      }
      for (let i = 0; i < 16; i++) {
        c.fillStyle = i % 2 ? '#6d8d55' : '#557c4c'
        c.fillRect(-fw / 2, -fd / 2 + (i * fd) / 16, fw, fd / 16 + 0.02)
      }
      c.strokeStyle = '#fbffdf'
      c.lineWidth = 0.17
      c.strokeRect(-fw / 2, -fd / 2, fw, fd)
      c.beginPath()
      c.moveTo(-fw / 2, 0)
      c.lineTo(fw / 2, 0)
      c.stroke()
      c.beginPath()
      c.arc(0, 0, fd * 0.085, 0, Math.PI * 2)
      c.stroke()
      for (const s of [-1, 1]) {
        c.strokeRect(-fw * 0.3, (s * fd) / 2, fw * 0.6, -s * fd * 0.16)
        c.strokeRect(-fw * 0.145, (s * fd) / 2, fw * 0.29, -s * fd * 0.055)
        for (let j = 0; j < lanes; j++) c.strokeRect(r - (j + 1) * 1.12, s * a, 1.12, 0.11)
      }
    })
    const pitch = mat('#ffffff', tex, { name: 'Track and rubber apron' })
    tracks.set(pitch, f)
    baseY = 0
    part(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), pitch, x, pitchLevel(f), z)
    if (z < 0) {
      // All north athletics fixtures use the same raised deck.
      baseY = fieldRise
      for (const side of [-1, 1]) {
        const cx = x + side * 15,
          cz = z + fd / 2 - 3.4
        for (const dx of [-1.55, 1.55]) {
          box(cream, cx + dx, 0.96, cz, 0.078, 1.92, 0.078, true)
          box(cream, cx + dx, 0.9, cz + 0.89, 0.066, 1.8, 0.066)
          box(cream, cx + dx, 1.82, cz + 0.45, 0.066, 0.08, 1)
        }
        box(cream, cx, 1.91, cz, 3.18, 0.085, 0.085)
        box(cream, cx, 1.81, cz + 0.91, 3.18, 0.085, 0.085)
        part(weave(3.1, 1.8), cord, cx, 0.91, cz + 0.91)
        block(cx, cz + 0.91, 3.18, 0.09, 1.8)
      }
    }
    for (const s of [-1, 1]) {
      const gz0 = z + (s * fd) / 2,
        gzBack = gz0 + s * 1.4
      for (const j of [-1, 1]) {
        pole(cream, x + 3.66 * j, 0, gz0, 0.075, 2.44)
        install('GoalSocket',x+3.66*j,0,gz0)
        block(x + 3.66 * j, gz0, 0.15, 0.15, 2.44)
        pole(cream, x + 3.66 * j, 0, gzBack, 0.055, 2.38)
        box(cream, x + 3.66 * j, 2.4, (gz0 + gzBack) / 2, 0.09, 0.09, 1.4)
        box(cream, x + 3.66 * j, 0.06, (gz0 + gzBack) / 2, 0.09, 0.09, 1.4)
      }
      box(cream, x, 2.44, gz0, 7.48, 0.15, 0.15, true)
      box(cream, x, 2.38, gzBack, 7.42, 0.09, 0.09)
      box(cream, x, 0.06, gzBack, 7.42, 0.09, 0.09)
      block(x, gzBack, 7.36, 0.14, 2.4)
      goalMesh(x, gz0, s)
    }
    baseY = 0
    // The north court-side low rail is gone. Remaining west rails stop
    // at the new stairs and follow the actual slope instead of floating.
    baseY=0
    for(const {x:rx,lo,hi} of trackRailSegments(f)){
      const count=Math.ceil((hi-lo)/4.2)
      for(let k=0;k<count;k++){
        const a=lo+(hi-lo)*k/count,b=lo+(hi-lo)*(k+1)/count
        const ya=yardGrade(rx,a),yb=yardGrade(rx,b),len=Math.hypot(b-a,yb-ya)
        for(const level of [.48,.92])
          part(new T.BoxGeometry(level>.5?.08:.06,level>.5?.07:.05,len+.012).rotateX(-Math.atan2(yb-ya,b-a)),
            '#3f6b56',rx,(ya+yb)/2+level,(a+b)/2)
        block(rx,(a+b)/2,.08,b-a,Math.max(ya,yb)+.955,Math.min(ya,yb)+.885)
        atGrade(rx,a,()=>pole('#3f6b56',rx,0,a,.045,.96))
      }
      atGrade(rx,hi,()=>pole('#3f6b56',rx,0,hi,.045,.96))
    }
    for (const side of [-1, 1])
      for (const dz of [-0.26, 0.26]) {
        const px = x + side * (w / 2 + 2),
          pz = z + d * dz
        baseY=yardGrade(px,pz)
        pole(iron, px, 0, pz, 0.17, 19, 0.088)
        block(px, pz, 0.34, 0.34, 19)
        box(iron, px, 19, pz, 0.44, 1.2, 3.1)
        for (const dd of [-1, 0, 1]) box(floodPanel, px - side * 0.26, 19, pz + dd, 0.12, 0.96, 0.8)
      }
  }
  baseY=0
  const ceremony = buildSiteworks({ part, box, block, paint, grain: grainBump, section: name => {
    section = name
    baseY = name===flagCourt.name ? fieldRise : 0
  } })
  ceremony.flag.position.y+=fieldRise
  baseY=0
  // Open, painted terraces connect directly to the higher west campus walk.
  for (const bl of bleachers) {
    section = bl.name
    const tread=bl.w/bl.tiers, rise=westRise/bl.tiers, front=bl.x+bl.w/2
    const green=mat('#429069',null,{roughness:.94,bumpMap:grainBump,bumpScale:.016})
    const red=mat('#ba5243',null,{roughness:.94,bumpMap:grainBump,bumpScale:.016})
    for(let i=0;i<bl.tiers;i++){
      const x=front-(i+.5)*tread,h=(i+1)*rise
      block(x,bl.z,tread,bl.d,h)
      let z=bl.z-bl.d/2
      for(const aisle of westAisles){
        const end=aisle-1.6
        box(green,x,h/2,(z+end)/2,tread,h,end-z)
        box(red,x,h/2,aisle,tread,h,3.2)
        z=aisle+1.6
      }
      const last=bl.z+bl.d/2
      box(green,x,h/2,(z+last)/2,tread,h,last-z)
      box('#adc1a5',x+tread/2,h-.018,bl.z,.016,.025,bl.d)
    }
    // Return wall behind the high ball net. The lane climbs from the west gate.
    for(let z=23;z<63;z++){
      const h=groundLevel(-195,z+.5)
      box(graniteMid,-195,h/2,z+.5,.34,h+.08,1,true)
      box(graniteLight,-195,h+.06,z+.5,.41,.065,1)
    }
  }
  const sports = mat(
    '#ffffff',
    paint(400, 800, (c) => {
      c.fillStyle = '#c55253'
      c.fillRect(0, 0, 400, 800)
      c.fillStyle = greenRubber
      c.fillRect(19, 42, 362, 716)
      c.strokeStyle = '#fff2d6'
      c.lineWidth = 4
      c.strokeRect(19, 42, 362, 716)
      for (const s of [-1, 1]) {
        c.beginPath()
        c.arc(200, 400 + 304 * s, 159, 0, Math.PI * 2)
        c.stroke()
        c.fillStyle = '#c9494d'
        c.fillRect(140, 400 + s * 358, 120, -s * 144)
        c.strokeRect(140, 400 + s * 358, 120, -s * 144)
      }
      c.strokeRect(19, 400, 362, 1)
      c.beginPath()
      c.arc(200, 400, 46, 0, Math.PI * 2)
      c.fill()
      c.stroke()
    }),
  )
  const netMap = paint(64, 64, (c) => {
    c.strokeStyle = '#ffffff'
    c.lineWidth = 4
    c.strokeRect(0, 0, 64, 64)
  })
  netMap.wrapS = netMap.wrapT = T.RepeatWrapping
  const wire = mat('#364348', netMap, {
    alphaTest: 0.03,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
  })
  function net(x: number, y: number, z: number, width: number, height: number, across = false) {
    const geo = new T.PlaneGeometry(width, height)
    const uv = geo.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width * 11, uv.getY(i) * height * 11)
    if (across) geo.rotateY(Math.PI / 2)
    part(geo, wire, x, y, z)
  }
  const tennis = mat(
    '#ffffff',
    paint(512, 1024, (c) => {
      c.scale(512 / 18, 1024 / 36)
      c.translate(9, 18)
      c.fillStyle = '#c04c59'
      c.fillRect(-9, -18, 18, 36)
      c.fillStyle = '#428dd2'
      c.fillRect(-5.485, -11.885, 10.97, 23.77)
      c.strokeStyle = '#f3f2df'
      c.lineWidth = 0.08
      c.strokeRect(-5.485, -11.885, 10.97, 23.77)
      c.strokeRect(-4.115, -11.885, 8.23, 23.77)
      c.strokeRect(-4.115, -6.4, 8.23, 12.8)
      c.fillStyle = '#f3f2df'
      c.fillRect(-0.04, -6.4, 0.08, 12.8)
    }),
  )
  for (const { x, z, w, d, tennis: isTennis } of courts) {
    baseY=z<0?fieldRise:0
    section = z < 0 ? '北区球场' : '南区球场'
    if (isTennis) section = '北区网球场'
    part(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), isTennis ? tennis : sports, x, 0.031, z)
    if (isTennis) {
      if(!textiles.add('Tennis',x,baseY,z,1,wire)){
      net(x, 0.53, z, 12.8, 0.96)
      box(cream, x, 1.01, z, 12.8, 0.065, 0.055)
      }
      for (const side of [-1, 1]) if(!install('TennisPost',x+side*6.4,0,z,side<0?0:Math.PI))pole(iron, x + side * 6.4, 0, z, 0.064, 1.08)
      block(x, z, 12.92, 0.12, 1.07)
      continue
    }
    for (const s of [-1, 1]) {
      if(install('Basketball',x,0,z+s*14.25,s>0?0:Math.PI)){
        block(x,z+s*14.25,.16,.16,1.67+3.34/2,1.67-3.34/2)
        continue
      }
      box(iron, x, 1.67, z + s * 14.25, 0.16, 3.34, 0.16, true)
      box(cream, x, 3.54, z + s * 13.8, 1.82, 1.04, 0.1)
      box(iron, x, 3.3, z + s * 14.03, 0.13, 0.12, 0.46)
      part(new T.TorusGeometry(0.23, 0.026, 6, 24).rotateX(Math.PI / 2), red, x, 3.09, z + s * 13.49)
    }
  }
  // [APPROXIMATE/REPLACEABLE] Outer steel court fence frames with wide open walk-in entrances facing campus roads.
  const fenceGreen = '#2e5d47'
  section = '北区球场'
  baseY=fieldRise
  for (const dz of [-149, -85, -49]) {
    net(-101, 1.66, dz, 17.6, 2.94)
    box(fenceGreen, -101, 3.15, dz, 17.6, 0.08, 0.08)
    box(fenceGreen, -101, 0.18, dz, 17.6, 0.1, 0.08)
    for (let i = -2; i <= 2; i++) {
      pole(fenceGreen, -101 + i * 4.4, 0, dz, 0.05, 3.2)
      install('FenceFoot',-101+i*4.4,0,dz)
      block(-101 + i * 4.4, dz, 0.14, 0.14, 3.2)
    }
    block(-101, dz, 17.6, 0.12, 3.2)
  }
  yield "装配运动设施"
  // West fence separating North courts from North track (leave east side open toward x = -78 road).
  for (const cz of [-133, -101, -69, -53]) {
    if (cz === -53) {
      net(-109.8, 1.66, -51.5, 5, 2.94, true)
      box(fenceGreen, -109.8, 3.15, -51.5, 0.08, 0.08, 5)
      block(-109.8, -51.5, 0.14, 5, 3.2)
      continue
    }
    net(-109.8, 1.66, cz, 30, 2.94, true)
    box(fenceGreen, -109.8, 3.15, cz, 0.08, 0.08, 30)
    box(fenceGreen, -109.8, 0.18, cz, 0.08, 0.1, 30)
    for (let k = -3; k <= 3; k++){pole(fenceGreen, -109.8, 0, cz + k * 5, 0.05, 3.2);install('FenceFoot',-109.8,0,cz+k*5)}
    block(-109.8, cz, 0.14, 30, 3.2)
  }
  // East net with a walk-in gap for each of the three courts.
  for (const [lo,hi] of [[-149,-136],[-133,-103],[-100,-85],[-85,-59],[-56,-49]]) {
    const z=(hi+lo)/2, d=hi-lo
    net(-92,1.66,z,d,2.94,true)
    for (const h of [.18,3.15]) box(fenceGreen,-92,h,z,.08,.08,d)
    const n=Math.ceil(d/4)
    for(let j=0;j<=n;j++){pole(fenceGreen,-92,0,lo+j*d/n,.055,3.24);install('FenceFoot',-92,0,lo+j*d/n)}
    block(-92,z,.14,d,3.2)
  }
  section = training.name
  const tx = training.x
  box(rubber,tx,.02,training.z,training.w,.038,training.d)
  // Shared approach between the two sand beds, with inset take-off boards.
  box('#c54b3f',tx,.045,-85,1.48,.012,48)
  for(const side of [-1,1]){
    box(cream,tx+side*.71,.054,-85,.053,.007,48)
    for(const distance of [9,11,13]){
      box(cream,tx,.057,-85+side*(24-distance),1.36,.01,.21)
      box(iron,tx,.058,-85+side*(24.15-distance),1.36,.01,.074)
    }
  }
  const sand = mat('#ffffff',paint(256,512,c=>{
    c.fillStyle='#dfbe87'
    c.fillRect(0,0,256,512)
    for(let i=0;i<12000;i++){
      c.fillStyle=i%2?'#8c603637':'#fff4cc5a'
      c.fillRect(128+128*Math.cos(i*47.16),256+256*Math.sin(i*7.3),2,1)
    }
  }),{bumpMap:grainBump,bumpScale:.025})
  for(const [z,w,d] of [[-114,4,10],[-53,7,14]]) {
    box('#a3997f',tx,.06,z,w+.32,.063,d+.32)
    box(iron,tx,.099,z,w+.12,.026,d+.12)
    box(sand,tx,.119,z,w,.024,d)
    for(let i=0;i<=d;i++)
      box(cream,tx+w/2+.1,.114,z-d/2+i,.17,.016,.046)
  }
  const enamel='#20728d', bar='#cad4da', collar='#e7af36'
  function stand(x:number,z:number,h:number) {
    pole(enamel,x,.04,z,.064,h)
    if(!install('FitnessBase',x,.04,z))pole(iron,x,.04,z,.154,.08)
    if(!install('FitnessCap',x,h,z))pole(collar,x,h-.09,z,.083,.14)
    block(x,z,.15,.15,h+.05)
  }
  for(const z of [-148,-143,-138]){
    for(let j=0;j<4;j++){
      const x=tx+(j-1.5)*2.32, h=2.52-j*.25
      stand(x,z,h)
      if(j===3) continue
      part(new T.CylinderGeometry(.033,.033,2.32,12).rotateZ(Math.PI/2),bar,x+1.16,h-.21,z)
      pole(collar,x,h-.27,z,.08,.12)
      block(x+1.16,z,2.32,.08,h-.17,h-.25)
    }
  }
  for(const z of [-132,-125]) for(const offset of [-3,0,3]) for(const side of [-1,1]) {
    const x=tx+offset+side*.305
    for(const dir of [-1,1]) stand(x,z+dir*1.13,1.42)
    part(new T.CylinderGeometry(.04,.04,3.58,12).rotateX(Math.PI/2),bar,x,1.49,z)
    block(x,z,.09,3.58,1.53,1.44)
  }
  baseY=0
  section = '南区球场'
  for (const fx of [-194, -154, -114]) {
    const length = 31.4
    net(fx, 1.66, 41, length, 2.94, true)
    for (const h of [0.18, 3.15]) box(fenceGreen, fx, h, 41, 0.08, 0.09, length)
    for (let k = -3; k <= 3; k++){pole(fenceGreen, fx, 0, 41 + (k * length) / 6, 0.05, 3.2);install('FenceFoot',fx,0,41+(k*length)/6)}
    block(fx, 41, 0.14, length, 3.2)
  }
  section = '体育馆'
  const { x: gx, z: gz, w: gw, d: gd } = gym
  // The sports centre photograph shows two raised ridges, a shared
  // valley over the lobby and lower outside aisles.
  yield "装配体育馆"
  const gymGlass = mat(
    '#a8bfcd',
    paint(128, 512, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 512)
      for (const [j, tone] of ['#253d55', '#415e7a', '#92b2c9', '#577381', '#254354', '#18323d'].entries())
        g.addColorStop(j / 5, tone)
      c.fillStyle = g
      c.fillRect(0, 0, 128, 512)
      for (let i = 0; i < 3; i++) {
        c.fillStyle = '#cce1ed44'
        c.fillRect(4 + i * 42, 0, 4, 512)
        c.fillStyle = '#0c192b'
        c.fillRect(i * 42, 0, 3, 512)
      }
    }),
    { roughness: 0.17, metalness: 0.045, envMapIntensity: 0.92 },
  )
  gymGlass.emissiveMap = gymGlass.map
  reflectiveGlazing(gymGlass,detail)
  const half = gw / 2,
    ridge = half * 0.7
  const front = gz+gd/2
  box(gold,gx,5.8,gz-.55,gw,11.6,gd-1.1,true)
  for(const side of [-1,1]) box(gold,gx+side*(gw+10)/4,5.8,front-.55,(gw-10)/2,11.6,1.1,true)
  for (const side of [-1, 1]) {
    const profile = new T.Shape()
    profile.moveTo(0, 0)
    profile.lineTo(half * side, 0)
    profile.lineTo(half * side, 1.2)
    profile.lineTo(ridge * side, 6.8)
    profile.lineTo(0, 1.65)
    profile.closePath()
    part(new T.ExtrudeGeometry(profile, { depth: gd, bevelEnabled: false }), gold, gx, 11.6, gz - gd / 2)
    for (const [a, b, y1, y2] of [
      [0, ridge, 13.25, 18.4],
      [ridge, half, 18.4, 12.8],
    ]) {
      const length = Math.hypot(b - a, y2 - y1) + 1.25,
        angle = side * Math.atan2(y2 - y1, b - a)
      const x = gx + (side * (a + b)) / 2,
        y = (y1 + y2) / 2 + 0.24
      part(new T.BoxGeometry(length, 0.46, gd + 2.35).rotateZ(angle), '#5381af', x, y, gz)
      for (const face of [-1,1]){
        const edgeZ=gz+face*(gd/2+1.2)
        if(!gymFlashing(part,x,y+.03,edgeZ,length,angle,face))
          part(new T.BoxGeometry(length,.2,.24).rotateZ(angle),iron,x,y,edgeZ)
      }
      for(let j=0;j<28;j++){
        const seamZ=gz-gd/2+j*gd/27
        if(!gymStandingSeam(part,x,y+.22,seamZ,length,angle))
          part(new T.BoxGeometry(length,.065,.09).rotateZ(angle),'#49729a',x,y+.245,seamZ)
      }
    }
    for (let i = 0; i < 9; i++) {
      const dx = 9 + i * 4.13,
        x = gx + side * dx
      const h =
        (dx < ridge ? 13.25 + (5.15 * dx) / ridge : 18.4 - (5.6 * (dx - ridge)) / (half - ridge)) - 2.45
      for (const face of [-1, 1]) {
        const z = gz + (face * gd) / 2
        box(gymGlass, x, 1 + h / 2, z, 2.64, h, 0.24)
        const rows=Array.from({length:Math.max(0,Math.ceil(h/2.25)-1)},(_,j)=>(j+1)*2.25-h/2)
        if(!gymCurtain(part,x,1+h/2,z,face>0?0:Math.PI,2.64,h,rows,true)){
          box('#31566b', x, 1 + h / 2, z + face * 0.15, 0.09, h, 0.12)
          for (let j=1;j<h/2.25;j++)box('#27485e',x,j*2.25+1,z+face*.16,2.67,.1,.14)
        }
        pier(x + side * 1.86, z, 1.06, h + 1.62, 0.82)
      }
    }
    for (let j = -6; j <= 6; j++) {
      box(gymGlass, gx + side * half, 6.5, gz + j * 4.8, 0.21, 8.9, 3.53)
      if(!gymCurtain(part,gx+side*half,6.5,gz+j*4.8,side*Math.PI/2,3.53,8.9,[4.3-6.5,7.4-6.5,9.6-6.5],false))
        for (const h of [4.3,7.4,9.6])box(iron,gx+side*(half+.12),h,gz+j*4.8,.12,.12,3.55)
    }
  }
  volumes.gym(gx, gz, gw, gd)
  // Recessed lobby. The last tread ends just inside the north kerb.
  const steps=13, rise=.16, run=.29, foot=front+4.15
  const gymFoot=groundLevel(gx,foot),landing=gymFoot+steps*rise, topZ=foot-steps*run
  const steel=mat('#78818a',null,{metalness:.52,roughness:.31})
  const gymTiles=mat('#ab7d61',null,{bumpMap:grainBump,bumpScale:.012,roughness:.83})
  const graniteStep=mat('#c6c9cf',null,{bumpMap:grainBump,bumpScale:.018,roughness:.8})
  const frame='#243140'
  box(graniteStep,gx,landing/2,(topZ+front-1.1)/2,10,landing,topZ-front+1.1,true)
  for(let i=0;i<steps;i++){
    const y=landing-i*rise,z=topZ+run*(i+.5)
    box('#9ca1a9',gx,y/2,z,9.6,y,run,true)
    box(graniteStep,gx,y-.023,z+.015,9.62,.048,run+.03)
    for(const dx of [-3.2,-1.6,0,1.6,3.2]) box('#898f98',gx+dx,y+.002,z,.009,.003,run)
  }
  for(const dx of [-4.74,-1.6,1.6,4.74]){
    const x=gx+dx
    for(let i=0;i<steps;i++){
      const z=topZ+run*(i+.5)
      part(new T.CylinderGeometry(.025,.025,.93,8),steel,x,landing-i*rise+.465,z)
      block(x,z,.052,run,landing-i*rise+.93)
    }
    part(new T.CylinderGeometry(.039,.039,steps*Math.hypot(run,rise),12)
      .rotateX(Math.PI/2+Math.atan2(rise,run)),steel,x,landing+.93-(steps-1)*rise/2,(topZ+foot)/2)
  }
  box('#654c40',gx,landing+4.4,front-1,10,8.8,.2,true)
  for(let j=0;j<9;j++) for(let k=-2;k<=2;k++)
    box(gymTiles,gx+k*2,landing+.48+j*.96,front-.87,1.985,.942,.08)
  for(const side of [-1,1]){
    for(let j=0;j<13;j++)
      box(gymTiles,gx+side*5.04,.48+j*.96,front+.09,.45,.946,2.24,true)
    box(frame,gx+side*3.55,landing+1.94,front-.76,.68,.67,.14)
    box('#46556c',gx+side*3.55,landing+1.94,front-.68,.58,.57,.04)
    box('#b69e68',gx+side*3.55,landing+1.86,front-.65,.35,.025,.015)
  }
  box(frame,gx,landing+1.75,front-.745,5.24,3.5,.2,true)
  const doorGlass=mat('#a8c2df',paint(64,128,c=>{
    const g=c.createLinearGradient(0,0,14,128)
    g.addColorStop(0,'#304c6c')
    g.addColorStop(.58,'#86a7c0')
    g.addColorStop(1,'#455d73')
    c.fillStyle=g
    c.fillRect(0,0,64,128)
    c.fillStyle='#cfedff31'
    c.fillRect(2,0,1,128)
  }),{roughness:.23,metalness:.17})
  for(let j=0;j<4;j++){
    const x=gx+(j-1.5)*1.27
    for(const [y,h] of [[.69,1.19],[2.03,1.28],[3.12,.56],[5.22,2.75]])
      box(doorGlass,x,landing+y,front-.605,1.155,h,.09)
    box(steel,x+(j%2?-.44:.44),landing+1.46,front-.493,.052,.56,.085)
  }
  box(frame,gx,landing+3.65,front+.13,6.12,.24,2.2,true)
  box('#dedbd0',gx,10.55,front+1.22,11.82,4.12,.42)
  box('#37383b',gx,10.55,front+1.46,11.42,3.77,.11)
  for (const { sign: s, rear } of campuses) {
    section = s < 0 ? '北区台阶' : '南区台阶'
    const edge = rear - s * 6.5
    atGrade(0, edge, () => {
      for (let j = 0; j < 6; j++) {
        const h = 0.17 * (j + 1)
        box('#e2d6be', 0, h / 2, edge - s * (4.2 - 0.4 * j), 10, h, 0.4, true)
      }
      box(cream, 0, 0.51, edge - s, 10, 1.02, 2, true)
      for (const dx of [-3, -1, 1, 3]) {
        box(iron, dx, 2.95, edge - s * 0.28, 1.97, 3.87, 0.61, true)
        arcade.door(dx, 3.03, edge - s * 0.62, 1.84, 3.5, -s)
        box(cream, dx + 0.64, 2.47, edge - s * 0.72, 0.07, 0.76, 0.09)
      }
      box(cream, 0, 5.18, edge - 1.28 * s, 11, 0.32, 3, true)
      if (s > 0) {
        // The covered teaching entrance and railings behind the Venus garden.
        box('#e9e0d1',0,5.42,edge-2.04,20.9,.58,4.6,true)
        box('#c9bda8',0,5.82,edge-2.04,21.26,.21,4.85)
        box('#f7eedc',0,6.1,edge-2.04,21.58,.36,5)
        for(const dir of [-1,1]) {
          const x=dir*8.86
          box(ochre,x,2.56,edge-3.34,1.73,5.12,1.92,true)
          box('#908579',x,.55,edge-3.34,1.9,1.1,2.03)
          box(iron,x,.52,edge-5.1,1.1,.64,1.1,true)
          pole('#64554a',x,.78,edge-5.1,.56,.12,.66)
          if(editable)part(new T.IcosahedronGeometry(.65,1).scale(1,.83,1),'#637b3c',x,1.07,edge-5.1)
          else green.push(new T.Matrix4().makeScale(1.03,.82,1.03).setPosition(x,baseY+.89,edge-5.1))
          for (let j=0;j<7;j++) pole('#74818a',dir*4.32,.17*j,edge-4.4+.4*j,.034,.94)
          for(const y of [.42,.93]) part(new T.CylinderGeometry(.042,.042,2.65,12)
            .rotateX(Math.atan2(2.4,1.02)),'#99a6b3',dir*4.32,y+.51,edge-3.2)
          block(dir*4.32,edge-3.2,.1,2.6,2)
        }
      }
      // Portico columns supporting the entrance canopy and cheek walls flanking the 6 steps.
      for (const side of [-1, 1]) {
        box(cream, side * 4.68, 3.05, edge - s * 1.85, 0.56, 4.06, 0.56, true)
        box(graniteMid, side * 5.2, 0.62, edge - s * 3.1, 0.4, 1.24, 2.6, true)
        box(graniteCap, side * 5.2, 1.27, edge - s * 3.1, 0.46, 0.06, 2.66)
      }
    })
  }
  for (const { x, z, dx, dz } of dormEntrances) {
    section = z < 0 ? '北区食堂旁宿舍门' : '南区食堂旁宿舍门'
    atGrade(x, z, () => north.glazedDoor(x, z, dx, dz, 0, true))
  }
  // [APPROXIMATE/REPLACEABLE] Exterior entrance canopies & doors for rear yard halls and west dormitory courtyards.
  for (const s of [-1, 1]) {
    section = s < 0 ? '北区后院入口' : '南区后院入口'
    for (const { x: ex, z, d } of backHalls) {
      if (Math.sign(z) !== s) continue
      atGrade(ex, z, () => {
        // Keep the dorm entrance on the outside of the dining-room footprint.
        const dir = ex > 0 && Math.abs(z) > 200 ? s : -s,
          ez = z + (dir * d) / 2
        box(graniteLight, ex, 0.08, ez + dir * 0.6, 7.2, 0.16, 1.2, true)
        box(iron, ex, 1.85, ez + dir * 0.18, 5.4, 3.4, 0.36, true)
        if (!street.place('Door',ex,baseY,ez+dir*.36,dir>0?0:Math.PI))
          for (const dx of [-1.6, 0, 1.6]) box('#5d869b', ex + dx, 1.75, ez + dir * 0.38, 1.38, 2.9, 0.08)
        box(cream, ex, 3.72, ez + dir * 0.72, 6.8, 0.26, 1.44, true)
        for (const side of [-1, 1]) box(cream, ex + side * 2.9, 1.9, ez + dir * 1.05, 0.34, 3.48, 0.34, true)
      })
    }
    section = s < 0 ? '北区西楼入口' : '南区西楼入口'
    baseY = s>0 ? westRise : 0
    for (const { z: cz } of westCourts) {
      const ex = -254.5,
        ez = s * cz
      box(graniteLight, ex + 1.0, 0.08, ez, 2.0, 0.16, 6.8, true)
      box(iron, ex + 0.18, 1.8, ez, 0.36, 3.3, 4.8, true)
      if (!street.place('Door',ex+.36,baseY,ez,Math.PI/2,.949,.979))
        for (const dz of [-1.2, 0, 1.2]) box('#5d869b', ex + 0.38, 1.7, ez + dz, 0.08, 2.8, 1.05)
      box(cream, ex + 1.0, 3.58, ez, 2.0, 0.24, 6.2, true)
      for (const side of [-1, 1]) box(cream, ex + 1.78, 1.82, ez + side * 2.65, 0.32, 3.32, 0.32, true)
    }
  }
  baseY = 0
  const fenceDetail = perimeter(scene, blocks, editable, grainBump)
  section = '路灯和长椅'
  function bench(x: number, z: number, facing = (-Math.sign(x || 1) * Math.PI) / 2) {
    seats.push({ x, z, heading: facing })
    const backX = -Math.sin(facing) * 0.285,
      backZ = Math.cos(facing) * 0.285
    const vertical = Math.abs(Math.sin(facing)) > 0.7
    if (street.place('Bench',x,baseY,z,-facing)) {
      block(x,z,vertical ? .54 : 2.35, vertical ? 2.35 : .54,.48)
      block(x+backX,z+backZ,vertical ? .12 : 2.35, vertical ? 2.35 : .12,.97)
      return
    }
    if (vertical) {
      const s = -Math.sign(Math.sin(facing))
      for (let i = -2; i <= 2; i++) box(wood, x + i * 0.105, 0.435, z, 0.092, 0.09, 2.36)
      for (let i = 0; i < 3; i++) box(wood, x + s * 0.285, 0.65 + 0.13 * i, z, 0.09, 0.106, 2.36)
      for (const j of [-0.86, 0.86]) {
        box(iron, x, 0.21, z + j, 0.44, 0.41, 0.085)
        box(iron, x + s * 0.25, 0.485, z + j, 0.065, 0.89, 0.065)
      }
      block(x, z, 0.54, 2.35, 0.48)
      block(x + backX, z + backZ, 0.08, 2.35, 0.97)
    } else {
      const s = Math.sign(Math.cos(facing))
      for (let i = -2; i <= 2; i++) box(wood, x, 0.435, z + i * 0.105, 2.36, 0.09, 0.092)
      for (let i = 0; i < 3; i++) box(wood, x, 0.65 + 0.13 * i, z + s * 0.285, 2.36, 0.106, 0.09)
      for (const j of [-0.86, 0.86]) {
        box(iron, x + j, 0.21, z, 0.085, 0.41, 0.44)
        box(iron, x + j, 0.485, z + s * 0.25, 0.065, 0.89, 0.065)
      }
      block(x, z, 2.35, 0.54, 0.48)
      block(x + backX, z + backZ, 2.35, 0.08, 0.97)
    }
  }
  for (const x of [-15, 15]) for (const z of [x < 0 ? -49 : -44, -60, 45, 55]) bench(x, z)
  // Additional campus resting benches: courtside, west dorm courtyards, rear yards, and gym forecourt.
  for (const z of [-133, -101, -69]) atGrade(-82,z,()=>bench(-82,z,-Math.PI/2))
  for (const x of [-164, -144]) bench(x, 22.8, Math.PI)
  for (const s of [-1, 1]) {
    for (const { z: cz } of westCourts) atGrade(-222,s*(cz-6.5),()=>bench(-222,s*(cz-6.5),s<0?Math.PI:0))
    for (const x of [-10, 10]) atGrade(x, s * 152, () => bench(x, s * 152, s < 0 ? 0 : Math.PI))
  }
  for(const x of [-125,-151]) atGrade(x,-167.4,()=>bench(x,-167.4,Math.PI))
  const lightMap = paint(128, 128, (c) => {
    const glow = c.createRadialGradient(64, 64, 2, 64, 64, 64)
    glow.addColorStop(0, '#fff0c1')
    glow.addColorStop(0.19, '#ffcd865e')
    glow.addColorStop(1, '#f5b87200')
    c.fillStyle = glow
    c.fillRect(0, 0, 128, 128)
  })
  const lampLight = new T.MeshBasicMaterial({
    map: lightMap,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })

  for (const { front, sign, rear } of campuses) {
    for (const face of [-1, 1]) {
      for (const side of [-1, 1]) {
        lamps.push(
          [5.25 * side, front + face * 4.98],
          [6.1 * side, entranceZ(sign,-21) + 3.8 * face],
          [18 * side, entranceZ(sign,-21)],
          [28 * side, entranceZ(sign,-21)],
        )
      }
    }
    lamps.push([0, front], [0, entranceZ(sign,-21)], [0, rear - 8 * sign])
  }
  function lamp(x: number, z: number) {
    lamps.push([x, z])
    if (!editable) part(new T.PlaneGeometry(7.8, 7.8).rotateX(-Math.PI / 2), lampLight, x, 0.055, z)
    if (street.place('Lamp',x,baseY,z)) {
      block(x,z,.28,.28,4.56)
      return
    }
    pole(iron, x, 0, z, 0.17, 0.58, 0.11)
    pole(iron, x, 0.57, z, 0.068, 3.16, 0.045)
    pole(iron, x, 3.68, z, 0.11, 0.16, 0.225)
    pole('#fff6c6', x, 3.84, z, 0.19, 0.45, 0.235)
    pole(iron, x, 4.29, z, 0.286, 0.105, 0.3)
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3
      pole(iron, x + Math.cos(a) * 0.217, 3.84, z + Math.sin(a) * 0.217, 0.018, 0.46)
    }
    block(x, z, 0.25, 0.25, 4.5)
  }
  for (const x of [-8.6, 8.6]) for (const z of [-68, -57, -46, -35, 35, 46, 57, 68]) lamp(x, z)
  // Streetlights along central avenue, west/east campus spine roads, and rear yards.
  for (const s of [-1, 1]) {
    for (const x of [-256, -228, -176, -142, -108, -74, -46, 46, 74, 106]) lamp(x, s * 9.0)
    for (const z of [43,82,119,157,195,232]) {
      const p=s<0 && z===43?-32:s*z
      atGrade(-200.2,p,()=>lamp(-200.2,p))
    }
    for (const z of [48, 96, 144, 192]) atGrade(-73.5, s * z, () => lamp(-73.5, s * z))
  }

  // Campus street props, road decals, bulletin boards, wayfinding signs, bike sheds, and parked roadside cars.
  section = '校园设施与街道细节'
  // Road decals: yellow-black speed bumps flanking crosswalks, manhole covers, and curb storm grates.
  for (const sx of [-10.5, 10.5, -214.5, -193.5])
    for (let k = -8; k <= 8; k++) if(!install(k%2?'SpeedGold':'SpeedDark',sx,0,k*.9))box(k % 2 ? '#e6b834' : '#2a2f34', sx, 0.018, k * 0.9, 0.38, 0.036, 0.88)
  for (let x = -260; x <= 110; x += 28) {
    if (Math.abs(x) < 12 || Math.abs(x + 204) < 12) continue
    if(!install('Manhole',x,0,-2.2))part(new T.CylinderGeometry(0.4, 0.42, 0.02, 12), '#485056', x, 0.01, -2.2)
    for (const s of [-1, 1]) box('#3a4248', x + 4, 0.01, s * 8.1, 0.72, 0.02, 0.4)
  }
  // Dual-compartment street trash bins placed cleanly near plaza benches, gates, and dorm walkways.
  function trashBin(x: number, z: number) {
    const along = Math.abs(x)<20
    const panel = (m:string,u:number,y:number,v:number,w:number,h:number,d:number) =>
      box(m,x+(along?v:u),y,z+(along?u:v),along?d:w,h,along?w:d)
    block(x,z,along ? .48 : .88, along ? .88 : .48,1.05)
    if(install('RecyclingBin',x,0,z,along?Math.PI/2:0))return
    panel(iron,0,.066,0,.82,.132,.405)
    panel('#42505a',0,.401,0,.866,.63,.432)
    for(const u of [-.42,0,.42]) panel(iron,u,.57,0,.044,.88,.462)
    for(const s of [-1,1]) {
      const color=s<0?'#306889':'#52846c'
      const u=s*.208
      panel('#162733',u,.786,0,.384,.236,.30)
      for(const side of [-1,1]) {
        panel(color,u,.373,side*.22,.363,.517,.023)
        panel('#7d959b',u,.66,side*.219,.376,.036,.051)
        panel('#cdd5c8',u,.53,side*.235,.122,.024,.012)
        for(let j=-2;j<=2;j++)panel('#243847',u+j*.05,.265,side*.233,.017,.138,.008)
      }
    }
    panel('#9da9ab',0,.925,0,.95,.041,.53)
    panel(iron,0,.984,0,.923,.081,.512)
  }
  for (const s of [-1, 1]) {
    for (const side of [-1, 1]) {
      trashBin(side * 15.2, s * 46.8)
      trashBin(side * 15.2, s * 58.5)
      trashBin(side * 13, s * 24.2)
    }
    atGrade(-224.2,s * 36.5,()=>trashBin(-224.2,s * 36.5))
    atGrade(-224.2,s * 112.5,()=>trashBin(-224.2,s * 112.5))
  }
  atGrade(-122.4,-167.45,()=>trashBin(-122.4,-167.45))
  // Glass campus notice boards (校园宣传栏) with colorful poster display texture.
  const posterTex = paint(512, 256, (c) => {
    c.fillStyle = '#f6efe0'
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = '#254a70'
    c.fillRect(0, 0, 512, 42)
    c.fillStyle = '#f5ebd2'
    c.font = 'bold 24px STKaiti,KaiTi,sans-serif'
    c.textAlign = 'center'
    c.fillText('守正教育 · 庆附校园风采', 256, 30)
    const cards: [number, string, string][] = [
      [20, '#d45a3a', '校园文化'],
      [182, '#3d7c68', '科技竞赛'],
      [344, '#d99a32', '阳光体育'],
    ]
    for (const [cx, col, txt] of cards) {
      c.fillStyle = col
      c.fillRect(cx, 58, 148, 108)
      c.save()
      c.beginPath(); c.rect(cx,58,148,108); c.clip()
      c.fillStyle='#fff5d435'
      c.beginPath(); c.arc(cx+118,83,43,0,2*Math.PI); c.fill()
      c.fillStyle='#0c2a4a58'
      c.beginPath(); c.moveTo(cx,157); c.lineTo(cx+52,124); c.lineTo(cx+98,144)
      c.lineTo(cx+137,121); c.lineTo(cx+164,151); c.lineTo(cx+148,166); c.lineTo(cx,166); c.fill()
      c.strokeStyle='#fff9ddaa'; c.lineWidth=1.5
      for(let j=0;j<3;j++){
        c.beginPath(); c.moveTo(cx,74+j*7); c.quadraticCurveTo(cx+47,95+j*5,cx+141,60+j*4); c.stroke()
      }
      c.restore()
      c.fillStyle = '#425364'
      c.font = '13px "Microsoft YaHei", sans-serif'
      c.fillText(col==='#d45a3a'?'书香校园  ·  晨读':col==='#3d7c68'?'观察  ·  探索  ·  实践':'奔跑在阳光下',cx+74,190)
      c.fillStyle=col
      c.fillRect(cx+50,202,48,2)
      c.fillStyle = '#fffaf0'
      c.font = 'bold 20px sans-serif'
      c.fillText(txt, cx + 74, 118)
    }
  })
  function noticeBoard(x: number, z: number, facingSouth: boolean) {
    if(install('NoticeBoard',x,0,z)){
      for(const dx of [-2,2])block(x+dx,z,.14,.14,1.28+2.56/2,1.28-2.56/2)
      block(x,z,4.1,.18,1.48+1.65/2,1.48-1.65/2)
      block(x,z,4.6,.88,2.58+.18/2,2.58-.18/2)
      const m=label(x,1.48,z+(facingSouth?.13:-.13),3.76,1.38,posterTex)
      if(!facingSouth)m.rotation.y=Math.PI
      return
    }
    for (const dx of [-2.0, 2.0]) box(iron, x + dx, 1.28, z, 0.14, 2.56, 0.14, true)
    box(iron, x, 1.48, z, 4.1, 1.65, 0.18, true)
    box('#528198', x, 1.48, z + (facingSouth ? 0.1 : -0.1), 3.84, 1.44, 0.04)
    const m = label(x, 1.48, z + (facingSouth ? 0.13 : -0.13), 3.76, 1.38, posterTex)
    if (!facingSouth) m.rotation.y = Math.PI
    for(const side of [-1,1]) {
      box(iron,x+side*2,.12,z,.32,.24,.31)
      box(iron,x+side*1.72,2.382,z,.108,.25,.47)
      box('#ba935f',x+side*2,.285,z,.157,.051,.153)
    }
    box(navy, x, 2.58, z, 4.6, 0.18, 0.88, true)
    box(cream, x, 2.46, z, 4.4, 0.1, 0.72)
  }
  noticeBoard(-18, -40.5, true)
  noticeBoard(18, -40.5, true)
  noticeBoard(-18, 31, false)
  noticeBoard(18, 31, false)
  atGrade(-88,-167.1,()=>noticeBoard(-88,-167.1, true))
  // Campus wayfinding signposts (校园指示牌) at key intersections.
  const guideTex = paint(256, 512, (c) => {
    c.fillStyle = '#203f5e'
    c.fillRect(0, 0, 256, 512)
    c.fillStyle = '#e4ab60'
    c.fillRect(0, 0, 256, 76)
    c.fillStyle = '#1b3147'
    c.font = 'bold 34px sans-serif'
    c.textAlign = 'center'
    c.fillText('校园导览', 128, 50)
    c.fillStyle = '#f5ebd2'
    c.font = 'bold 26px sans-serif'
    for (const [i, line] of [
      '↑ 教学楼组团',
      '← 运动场 / 西路',
      '← 体育馆 / 西楼',
      '↓ 校区间主路',
    ].entries()) {
      c.fillText(line, 128, 145 + i * 86)
      c.fillStyle = '#ffffff30'
      c.fillRect(28, 174 + i * 86, 200, 2)
      c.fillStyle = '#f5ebd2'
    }
  })
  function signpost(x: number, z: number, rotY = 0) {
    if(install('Wayfinding',x,0,z,rotY)){
      block(x,z,.92,.42,.12+.24/2,.12-.24/2)
      block(x,z,.82,.18,1.32+2.16/2,1.32-2.16/2)
      label(x+Math.sin(rotY)*.1,1.34,z+Math.cos(rotY)*.1,.72,1.88,guideTex).rotation.y=rotY
      return
    }
    box(graniteMid, x, 0.12, z, 0.92, 0.24, 0.42, true)
    box(navy, x, 1.32, z, 0.82, 2.16, 0.18, true)
    box(gold, x, 2.44, z, 0.88, 0.1, 0.24)
    const f = label(x + Math.sin(rotY) * 0.1, 1.34, z + Math.cos(rotY) * 0.1, 0.72, 1.88, guideTex)
    f.rotation.y = rotY
  }
  signpost(6.8, -32.2, 0)
  signpost(6.8, 32.2, Math.PI)
  atGrade(-197.5,-155.2,()=>signpost(-197.5,-155.2, Math.PI / 2))
  atGrade(-197.5,22.0,()=>signpost(-197.5,22.0, Math.PI / 2))
  // [APPROXIMATE/REPLACEABLE] Bicycle/e-bike parking sheds tucked near the main gate flanks.
  function bikeShed(x: number, z: number) {
    const len = 14
    box(graniteLight, x, 0.04, z, len + 0.6, 0.08, 3.6)
    const post = '#335062', trim = '#94a5a8'
    const direction = Math.sign(z)
    const girder = (px:number,a:number,h:number,b:number,k:number,thickness:number) => {
      const pitch = new T.BoxGeometry(thickness,thickness,Math.hypot(b-a,k-h))
      pitch.rotateX(-Math.atan2(k-h,b-a))
      part(pitch,post,px,(h+k)/2,z+(a+b)/2)
    }
    for(const dx of [-5.99,-1.525,1.525,5.99]) {
      const u=x+dx, foot=-direction*1.37
      if(!install('CanopyAnchor',u,.08,z+foot)){
        box(post,u,.129,z+foot,.37,.098,.34)
        for(const a of [-.12,.12]) for(const b of [-.105,.105])pole(trim,u+a,.175,z+foot+b,.019,.025)
      }
      box(post,u,1.317,z+foot,.13,2.395,.16,true)
      girder(u,-1.65,2.53-.064*direction,1.65,2.53+.064*direction,.116)
      girder(u,foot,1.79,.07*direction,2.53,.082)
      box(trim,u,.45,z+foot,.144,.15,.17)
    }
    const panel = new T.BoxGeometry(len+.4,.095,3.43).rotateX(-direction*.039)
    part(panel,'#437396',x,2.64,z)
    block(x,z,len+.4,3.43,2.76,2.42)
    for(let i=0;i<=36;i++) part(new T.BoxGeometry(.03,.036,3.43).rotateX(-direction*.039),
      '#77a3bb',x-7.18+i*14.36/36,2.694,z)
    for(const s of [-1,1]) {
      box(post,x,2.62+s*.067,z+direction*s*1.703,len+.52,.163,.069)
      box(trim,x,2.646+s*.067,z+direction*s*1.74,len+.52,.019,.012)
      box(post,x,2.438+.035*s,z+direction*s*1.07,len+.1,.098,.102)
    }
    box(iron,x,.139,z-direction*1.03,len-.8,.118,.115,true)
    // Galvanized wheel guides meet the rack on the low side of the canopy.
    const bikeColors = ['#3b6d94', '#c94c38', '#e2a83e', '#4a5560', '#5a8f6a']
    for (let i = 0; i < 8; i++) {
      const bx = x - 5.4 + i * 1.55
      const bc = bikeColors[i % bikeColors.length]
      const offset = (-.068+.025*Math.sin(i*4))*direction
      if(street.place('Bicycle',bx,.08,z+offset, direction===1?Math.PI:0,1,1,bc)) {
        for(const side of [-1,1]) {
          const bar=new T.CatmullRomCurve3([new T.Vector3(0,.135,-1.04*direction),
            new T.Vector3(0,.46,-1.04*direction),new T.Vector3(0,.475,-.93*direction),
            new T.Vector3(0,.097,-.685*direction)])
          part(new T.TubeGeometry(bar,10,.016,6),trim,bx+side*.067,0,z)
        }
        block(bx,z+offset,.61,1.805,1.155)
        continue
      }
      part(new T.TorusGeometry(0.3, 0.045, 6, 12).rotateY(Math.PI / 2), '#262b30', bx, 0.34, z - 0.55)
      part(new T.TorusGeometry(0.3, 0.045, 6, 12).rotateY(Math.PI / 2), '#262b30', bx, 0.34, z + 0.55)
      box(bc, bx, 0.68, z, 0.08, 0.34, 1.05)
      box(iron, bx, 0.96, z + 0.44, 0.56, 0.06, 0.06)
      block(bx, z, 0.55, 1.65, 1.05)
    }
  }
  bikeShed(54, -24.5)
  bikeShed(54, 24.5)
  // Stylized parked sedans along the central avenue curb margins (clear of both crosswalks and traffic lanes).
  function parkedCar(x: number, z: number, paintColor: string, dir = 1) {
    if(street.place('Sedan',x,.001,z,dir===1?0:Math.PI,1,1,paintColor)) {
      block(x,z,4.35,1.79,.95,.18)
      block(x-dir*.22,z,2.79,1.54,1.5,.89)
      return
    }
    const carMat = mat(paintColor, null, { roughness: 0.22, metalness: 0.45, envMapIntensity: 1.35 })
    box(carMat, x, 0.58, z, 4.35, 0.62, 1.78, true)
    box(carMat, x - dir * 0.22, 1.12, z, 2.25, 0.54, 1.54, true)
    box('#528198', x - dir * 0.22, 1.13, z, 2.32, 0.42, 1.44)
    box('#528198', x - dir * 0.22, 1.13, z, 1.98, 0.42, 1.58)
    for (const dx of [-1.32, 1.32])
      for (const dz of [-0.88, 0.88]) {
        part(
          new T.CylinderGeometry(0.32, 0.32, 0.2, 12).rotateX(Math.PI / 2),
          '#222629',
          x + dx,
          0.32,
          z + dz,
        )
        part(
          new T.CylinderGeometry(0.18, 0.18, 0.22, 10).rotateX(Math.PI / 2),
          '#a8b4bd',
          x + dx,
          0.32,
          z + dz,
        )
      }
    for (const dz of [-0.62, 0.62]) {
      box('#fff6c6', x + dir * 2.19, 0.64, z + dz, 0.06, 0.16, 0.32)
      box('#d4281a', x - dir * 2.19, 0.64, z + dz, 0.06, 0.16, 0.32)
    }
  }
  parkedCar(-72, -6.3, '#dce1e6', -1)
  parkedCar(-132, 6.3, '#2d4b6e', 1)
  parkedCar(62, -6.3, '#8e3832', -1)
  parkedCar(94, 6.3, '#4c565e', 1)
  parkedCar(-244, -6.3, '#c8b288', -1)

  const parkingSign=paint(768,72,c=>{
    c.fillStyle='#143c53'
    c.fillRect(0,0,768,72)
    c.fillStyle='#ffffff'
    c.font='bold 44px "Microsoft YaHei",sans-serif'
    c.textAlign='center'
    c.textBaseline='middle'
    c.fillText('P     地 下 车 库      ↓',384,36)
  })
  aerialDetails({
    part,box,block,facade,asphalt:internalRoad,section:name=>{section=name},
    car:(x,y,z,angle,tint)=>street.place('Sedan',x,y,z,angle,1,1,tint),
    fitting:install,
    sign:(x,y,z)=>{label(x,y,z,6.65,.59,parkingSign).rotation.y=Math.PI}
  })

  // Instanced leaf sprays (upgraded 256x256 organic foliage clusters). Alpha-cut leaves also cast soft shadows.
  const stencil = paint(256, 256, (c) => {
    for (let i = 0; i < 165; i++) {
      const a = rand() * 6.28,
        r = Math.sqrt(rand()) * 102,
        tone = 205 + Math.floor(rand() * 50)
      c.fillStyle = `rgb(${tone},${tone},${tone})`
      c.beginPath()
      const x=128+Math.cos(a)*r, y=128+Math.sin(a)*r
      const length=3.5+rand()*8.1, width=1.9+rand()*4.1, heading=a+rand()
      c.save(); c.translate(x,y); c.rotate(heading)
      c.moveTo(-length,0)
      c.quadraticCurveTo(-length*.2,-width*1.56,length,.6)
      c.quadraticCurveTo(length*.2,width*1.28,-length,0)
      c.closePath()
      c.fill()
      c.fillStyle=`rgb(${tone*.83},${tone*.87},${tone*.81})`
      c.beginPath();c.moveTo(-length,0);c.lineTo(length,.6)
      c.quadraticCurveTo(length*.2,width*1.28,-length,0);c.fill()
      c.restore()
    }
  })
  const leafMat = mat('#ffffff', stencil, { roughness: 0.88, metalness: 0 })
  const breeze = windInLeaves(leafMat)
  leafMat.alphaTest = 0.42
  leafMat.side = T.DoubleSide
  const contact=closeCrownState(),volume=editable?undefined:crownSurface(breeze,contact),crownMat=volume?.m??groveMaterial(understory?.canopy)
  const shrubPlan=editable ? undefined : shrubLayout()
  // The roadside boxwood kit has its origin on the soil, while the common
  // LOD system uses a pivot one third of the way up each shrub.
  shrubPlan?.sets.set('boxwood',green.map(({elements:e},i)=>{
    const r=Math.hypot(e[0],e[2])*.62,h=e[5]*.89
    return [e[12],e[13]+h*.32,e[14],r,h,r,i%5,Math.atan2(e[8],e[0])]
  }))
  const crownShape = (volume&&crownSection(0))??plantGeometry('Crown0')
  const crowns = new T.InstancedMesh(crownShape ?? groveGeometry(true), crownMat, 7500)
  const variedShape = (volume&&crownSection(1))??plantGeometry('Crown1')
  const variedCrowns = variedShape && new T.InstancedMesh(variedShape, crownMat, 7500)
  for (const mesh of variedCrowns ? [crowns, variedCrowns] : [crowns]) {
    if(volume)mesh.customDepthMaterial=volume.depth
    mesh.count = 0
    mesh.receiveShadow = mesh.castShadow = true
  }
  const sprays = new Map<string, number[]>()
  const leafCells: {card:T.InstancedMesh,detail?:T.InstancedMesh}[] = []
  const o = new T.Object3D(),
    color = new T.Color()
  function tuft(x: number, y: number, z: number, r: number, shade: string) {
    const key = Math.floor(x / 24) + '/' + Math.floor(z / 24)
    if (!sprays.has(key)) sprays.set(key, [])
    o.position.set(x, y + baseY, z)
    o.rotation.set(rand() * 3, rand() * 6, rand() * 6)
    o.scale.setScalar(r)
    o.updateMatrix()
    color.set(shade).multiplyScalar(0.77 + rand() * 0.56)
    sprays.get(key)!.push(...o.matrix.elements, color.r, color.g, color.b)
  }
  function treeClear(x: number, z: number) {
    if (x>82 && x<126 && [20,101,139,195,229].some(v=>Math.abs(Math.abs(z)-v)<2.45)) return false
    if (onCampusRoad(x,z,0.93) || nearOpening(x,z,1.65) || onTerrace(x,z) || inWestGarden(x,z,0.85)) return false
    if (roots.some(p => Math.abs(x - p.x) < 1.56 && Math.abs(z - p.z) < 1.56)) return false
    if (Math.abs(x+213.6)<3 && Math.abs(Math.abs(z)-22)<2.6) return false
    if (inTraining(x,z) || (x<-185 && z>60 && z<226 && x>-195)) return false
    if (fieldVerge(x,z)==='石板路'||northFieldAccessAt(x,z,.85)) return false
    if (!northFieldAccessAt(x,z,2.35)&&clearApproach(x,z,2.35)) return false
    if (onYellowPath(x, z, 1.15)) return false
    if (Math.abs(x - spineRoad.x) < spineRoad.width / 2 + 0.5) return false
    if (x > 67 && x < 75 && z < -88 && z > -130) return false
    if (Math.hypot(x - ancientTree.x, z - ancientTree.z) < 6) return false
    if (x === -209 && (Math.abs(z) < 32 || [82, 157].some((lane) => Math.abs(Math.abs(z) - lane) < 4)))
      return false
    if ((x === -209 || x === -194) && Math.abs(z - heritageGate.z) < 9) return false
    if (Math.abs(x + 204) < 8 && Math.abs(z) < 22 && Math.abs(z) !== 11.03) return false
    if (Math.abs(x - gym.x) < gym.w / 2 + 1.5 && Math.abs(z - gym.z) < gym.d / 2 + 1.5) return false
    if (fields.some(f => Math.hypot(x - f.x, Math.max(0, Math.abs(z - f.z) - (f.d - f.w)/2)) < f.w/2 + 1)) return false
    if (eastWing.some(b=>Math.abs(x-b.x)<b.w/2+1.6 && Math.abs(z-b.z)<b.d/2+1))return false
    if (terraces.some(t => Math.abs(x - t.x) < t.w/2 && Math.abs(z - t.z) < t.d/2)) return false
    if (courts.some((p) => Math.abs(x - p.x) < p.w / 2 + 2 && Math.abs(z - p.z) < p.d / 2 + 1.5)) return false
    if (bleachers.some((bl) => Math.abs(x - bl.x) < bl.w / 2 + 2.2 && Math.abs(z - bl.z) < bl.d / 2 + 2.5))
      return false
    if (buildings.some((b) => Math.abs(x - b.x) < b.w / 2 + 1.8 && Math.abs(z - b.z) < b.d / 2 + 1.8))
      return false
    return true
  }
  // Limewash follows the actual irregular trunk instead of intersecting it
  // with a cylindrical shell. A component holds local metres for one bole,
  // independent of campus grade and the eventual spatial batch translation.
  const whitewashedBark=mat('#684936')
  function tree(x: number, z: number, h: number, autumn: boolean, paved=false) {
    if (!treeClear(x, z)) return
    section = '绿化'
    const bark = '#684936'
    roots.push(paved ? {x,z,y:baseY,paved} : {x,z,y:baseY})
    const bole=plantGeometry('Trunk')
    const trunk=bole?bole.clone().rotateY(x*.22+z*.19).scale(h*.032,h*.78,h*.032):broadleafTrunk(h)
    const ring=!!((z < 0 && z > -124 && Math.abs(x) < 69) || fieldVerge(x,z))
    if(editable){
      part(trunk,bark,x,0,z)
      pole('#dfdcd1',x,0,z,h*.033,1.04,h*.029)
      if(ring)pole('#8e2320',x,1.038,z,h*.0293,.13,h*.029)
    }else{
      const pos=trunk.getAttribute('position'),wash=new Float32Array(pos.count*2)
      for(let k=0;k<pos.count;k++){wash[2*k]=pos.getY(k);wash[2*k+1]=ring?1:0}
      trunk.setAttribute('barkWash',new T.BufferAttribute(wash,2))
      part(trunk,whitewashedBark,x,0,z)
    }
    block(x, z, h * 0.073, h * 0.073, h * 0.77)
    if (editable) {
      part(
        new T.IcosahedronGeometry(h * 0.377, 1).scale(0.9, 1.1, 0.9),
        autumn ? '#e6a334' : '#779d42',
        x,
        h * 0.77,
        z,
      )
      return
    }
    // Rotate the branch system as a unit. Spreading elms, rounded courtyard
    // trees and ascending leaders reuse the same two resident canopy meshes.
    const habit=Math.abs(Math.round(x*3.73+z*1.17))%3
    const spread=[1.14,.92,.76][habit]
    const turn=x*3.173+z*1.87
    const tones=[['#486637','#54713b','#6d893c','#8a9d4f'],
      ['#355b42','#4b7546','#638549','#829953'],['#485c39','#5b7842','#718d44','#889f5e']]
    for (let j = 0; j < 4; j++) {
      const a = j * 2.4+turn,reach=(j===3?.07:.21)*spread
      o.position.set(
        x + Math.cos(a) * h * reach,
        baseY + h * (.715+.062*j+rand()*.116+habit*.023),
        z + Math.sin(a) * h * reach,
      )
      o.scale.set(h*.292*spread,h*(.241+.045*habit),h*.265*spread)
      o.rotation.set(.13*Math.cos(a),a,.28*Math.sin(a))
      o.updateMatrix()
      const batch = variedCrowns && ((Math.round(x+z)+j) & 1) ? variedCrowns : crowns
      batch.setMatrixAt(batch.count, o.matrix)
      batch.setColorAt(
        batch.count++,
        color
          .set(
            autumn
              ? z < 0 && Math.abs(x) < 66 && z > -124
                ? z === -46 || z === -95
                  ? '#ae6e3d'
                  : '#b69352'
                : '#c3a55d'
              : tones[habit][j],
          )
          .multiplyScalar(0.82 + rand() * 0.54),
      )
    }
    if (x <= -276 || x === 119 || Math.abs(z) >= 244 || x > 125) return
    for (let j = 0; j < 8; j++) {
      const a = j * 2.4+turn,
        dx = Math.cos(a) * h * .258*spread,
        dz = Math.sin(a) * h * .258*spread,
        dy = h * (.255 + rand() * .13+habit*.023)
      const base = h * (.355 + j * .025)
      // Curved, tapering branches visibly connect the leaf clusters. The
      // foliage end point and collision layout remain the original ones.
      const g=taperedBough([
        new T.Vector3(0,base,0),new T.Vector3(dx*.27-dz*.11,base+dy*.46,dz*.27+dx*.11),
        new T.Vector3(dx*.68-dz*.06,base+dy*.75,dz*.68+dx*.06),new T.Vector3(dx,base+dy,dz)
      ],[h*.016,h*.010,h*.005,.018],6)
      part(g,bark,x,0,z)
      // Fork the primary bough into a fine upturned lateral below the leaves.
      const hand=j%2?1:-1
      part(taperedBough([
        new T.Vector3(dx*.27-dz*.11,base+dy*.46,dz*.27+dx*.11),
        new T.Vector3(dx*.57-dz*hand*.38,base+dy*.69,dz*.57+dx*hand*.38),
        new T.Vector3(dx*.78-dz*hand*.59,base+dy*.89,dz*.78+dx*hand*.59)
      ],[h*.007,h*.004,.012],4),bark,x,0,z)
      const shade = autumn
        ? ['#b77b3d', '#c9a056', '#ddaf5e', '#e0bb6e']
        : ['#486139', '#68864c', '#80964d', '#a5ad6b']
      for (let k = 0; k < (Math.abs(x) < 67 && Math.abs(z) < 70 ? 26 : 12); k++) {
        const p = rand() * 6.28,
          r = Math.sqrt(rand()) * h * .166*spread,
          v = rand()
        tuft(
          x + dx + Math.sin(p) * r,
          base + dy + (v - 0.36) * h * .253,
          z + dz + Math.cos(p) * r,
          h * (.11 + rand() * .136),
          shade[Math.floor(v * 4)],
        )
      }
    }
  }
  // Loosely interpret the outdoor museum planting in the official gallery.
  section = '南梁古树'
  yield "种植乔木"
  const { x: ax, z: az } = ancientTree
  part(new T.CylinderGeometry(4.6, 4.72, 0.18, 40), '#c5baa4', ax, 0.1, az)
  part(new T.CylinderGeometry(4.48, 4.48, 0.14, 40), '#70813c', ax, 0.18, az)
  block(ax, az, 6.7, 6.7, 0.25)
  const bark = '#584332'
  const originalPollard=plantPoplar(scene,ax,baseY,az)
  if(!originalPollard){pole(bark, ax, 0, az, 1.04, 1.58, 0.61);pole(bark, ax, 1.55, az, 0.61, 3.35, 0.51)}
  block(ax, az, 1.5, 1.5, 5)
  for (let j = 0; j < 7; j++) {
    const a = j * 2.4,
      dx = Math.cos(a),
      dz = Math.sin(a)
    const branch = new T.CatmullRomCurve3([
      new T.Vector3(0, 3.25 + 0.14 * j, 0),
      new T.Vector3(dx * 0.93, 4.25 + 0.15 * j, dz * 0.93),
      new T.Vector3(dx * 1.75, 5.1 + 0.26 * j, dz * 1.75),
      new T.Vector3(dx * 2, 6.35 + j * 0.36, dz * 2),
    ])
    if(!originalPollard)part(new T.TubeGeometry(branch, 8, 0.215, 8), bark, ax, 0, az)
    if (editable)
      part(
        new T.IcosahedronGeometry(1.75, 1).scale(0.89, 1.36, 0.83),
        '#688143',
        ax + dx * 2,
        6.62 + j * 0.36,
        az + dz * 2,
      )
    else {
      o.position.set(ax + dx * 2, 6.62 + j * 0.36, az + dz * 2)
      o.scale.set(1.6, 2.4, 1.5)
      o.updateMatrix()
      crowns.setMatrixAt(crowns.count, o.matrix)
      crowns.setColorAt(crowns.count++, color.set('#688143'))
    }
    if (!editable)
      for (let k = 0; k < 86; k++)
        tuft(
          ax + dx * 2 + rand() * 2.6 - 1.3,
          5.86 + j * 0.36 + rand() * 3,
          az + dz * 2 + rand() * 2.6 - 1.3,
          1.36,
          k % 2 ? '#52733a' : '#7c9942',
        )
  }
  if(editable)for (let j = 0; j < 40; j++) {
    const a = j * 2.4,
      rad = 2 + rand() * 1.64
    part(
      new T.IcosahedronGeometry(0.44 + rand() * 0.42, 1).scale(1, 0.8, 1),
      j % 2 ? '#608037' : '#789240',
      ax + Math.cos(a) * rad,
      0.57,
      az + Math.sin(a) * rad,
    )
  }
  part(
    new T.DodecahedronGeometry(1.18, 1).scale(0.87, 1.2, 0.59).rotateZ(0.12),
    graniteMid,
    ax + 1.62,
    0.96,
    az + 3.25,
  )
  block(ax + 1.62, az + 3.25, 1.96, 1.35, 2.34)
  const badge = paint(192, 192, (c) => {
    c.fillStyle = '#b8352c'
    c.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5,
        radius = i % 2 ? 39 : 88
      c.lineTo(96 + Math.sin(a) * radius, 96 - Math.cos(a) * radius)
    }
    c.fill()
  })
  label(ax + 1.62, 1.28, az + 3.98, 1, 1, badge)
  // Layout must not depend on how many branch and leaf samples the renderer uses.
  let treeSeed = 77
  const treeRandom = () => (treeSeed = (Math.imul(1664525, treeSeed) + 1013904223) >>> 0) / 4294967296
  for (const s of [-1, 1]) {
    for (const side of [-1, 1]) {
      if (s < 0) {
        for (const x of [21, 26, 32, 40, 46, 52, 58]) {
          for (const z of [-46, -54]) {
            if (Math.abs(x - 36) < 9) continue
            tree(side * x, z, 4.5 + treeRandom() * 1.7, x !== 52)
          }
        }
        for (const [x, z] of courtTrees) tree(side * x, z, 5.9 + treeRandom(), true)
      }
      if (s > 0) {
        // Sparse tree pits between the spokes. No continuous hedge inside the gate.
        for (const [x, z] of plazaTrees)
          tree(side * x, z, 4 + treeRandom() * 2.9, treeRandom() < 0.14)
      }
      for (const z of s < 0 ? [32, 41, 60, 69] : [41, 60, 69])
        tree(side * 10.4, s * z, 6.2 + treeRandom(), z === 41 || z === 60)
      if (side === 1)
        for (const x of [-209, 84])
          for (let j = 0; j < 12; j++) {
            const z = s * (26 + j * 18)
            atGrade(x, z, () => tree(x, z, 6.3 + treeRandom() * 3, treeRandom() < 0.25))
          }
    }
    for (const x of [-260, -237, -214, -191, -168, -145, -122, -99, -76, -60, 60, 76, 99, 122])
      tree(x, s * 15, 7 + treeRandom() * 2, false)
    for (let i = 0; i < 30; i++) {
      const x = i * 14 - 278
      const z = s > 0 && x < -78 ? 244.6 : s * 244
      atGrade(x, z, () => tree(x, z, 7 + treeRandom() * 3, i % 4 === 0))
    }
  }
  for (const {x,z} of fenceTrees) tree(x, z, 5.7 + treeRandom() * 1.3, false)
  for (const z of [-11.65,11.65]) for (let x=-191; x<-80; x+=10) atGrade(x,z,()=>tree(x, z, 6.4+treeRandom()*1.6, false))
  for (const x of [144, 151, 158, 170, 177, 184, 196, 203, 210]) tree(x, 24, 5.3 + treeRandom() * 2, false)
  for (const x of [134, 223]) for (const z of [31, 46, 61, 76, 91, 106]) tree(x, z, 6 + treeRandom() * 2, false)
  for (const dz of [-10.4, 10.4]) tree(heritageGate.x + 3.8, heritageGate.z + dz, 6.5, false)
  // The former flag dais is now a pair of broadleaf shade trees, leaving
  // the new midfield walkway open. Preserve the rest of both tree avenues.
  for(const p of oldFlagTrees)atGrade(p.x,p.z,()=>tree(p.x,p.z,7.2+treeRandom()*.8,false))
  for (const x of [-194, -88])
    for (const s of [-1, 1])
      for (let i = 0; i < 16; i++) {
        const z = s * (30 + 13.2 * i)
        if(s<0&&x===-194&&Math.abs(z-oldFlagCourt.z)<10)continue
        atGrade(x,z,()=>tree(x,z,7.3+treeRandom()*1.8,i%4===0))
      }
  for (let k = -4; k <= 4; k++) {
    if (Math.abs(k) < 2) continue
    atGrade(gx+k*9.2,-166.95,()=>tree(gx+k*9.2,-166.95,5.5+treeRandom()*1.2,false))
  }
  for (const side of [-1, 1]) {
    for (const [x, z, h] of [
      [10, -111, 6.5],
      [30, -41.3, 7.7],
      [30, -58.7, 7.7],
      [50, -39.5, 9.2],
      [50, -60.5, 9.2],
    ]) {
      for (let j = 0; j < 92; j++) {
        const a = j * 2.4,
          t = j / 92,
          r = h * (0.192 - 0.168 * t)
        o.position.set(x * side + r * Math.sin(a) * 0.73, h * (0.23 + t * 0.72), z + r * Math.cos(a) * 0.73)
        o.rotation.set(0.19, a, 0.13)
        o.scale.set(r * 0.58, h * 0.047, r * 0.67)
        o.updateMatrix()
        crowns.setMatrixAt(crowns.count, o.matrix)
        crowns.setColorAt(crowns.count++, color.set(j % 3 ? '#3d6645' : '#315543'))
      }
    }
  }
  for (let j=0;j<21;j++) {
    const z=-154+j*6.15
    if (eastEntries.every(v=>Math.abs(v-z)>entryWidth/2+.85)) atGrade(-79.55,z,()=>tree(-79.55,z,6.7+treeRandom()*1.2,false))
  }
  for(let x=-197.5;x<-79;x+=6.1) if(southEntries.every(v=>Math.abs(x-v)>entryWidth/2+.85))
    atGrade(x,-22.5,()=>tree(x,-22.5,6.8+treeRandom()*1.3,false))
  for (let j = 0; j < 15; j++) atGrade(-114,-143+j*6.6,()=>tree(-114,-143+j*6.6,7.9+treeRandom()*1.6,j%4===0))
  for (const { sign } of campuses) {
    for (const side of [-1, 1]) {
      if (sign < 0) continue
      for (const [x, z] of southTrees) tree(side * x, z, 5.9 + treeRandom(), true)
    }
    // West court aprons are mostly hardscape. Trees concentrate against
    // Longdong Avenue, the field edge and in pockets between the blocks.
    for (const { z, half } of westCourts) if (half > 16)
      for (const x of [-229, -246]) atGrade(x,sign*(z+10),()=>tree(x,sign*(z+10),4.4+treeRandom(),false))
    // The belt lies outside the red piers, between the wall and Longdong Avenue.
    for(let i=0;i<45;i++)for(let j=0;j<3;j++){
      const z=sign*(15+5.1*i+j*1.46+treeRandom()*1.2)
      tree(-284.7-j*3.65+treeRandom()*1.1,z,8.9+treeRandom()*4,false)
    }
    for (let i = 0; i < 23; i++) tree(119, sign * (107 + i * 5.8), 5 + treeRandom() * 3, false)
    for (let i = 0; i < 17; i++) {
      const z = sign * (113 + i * 7.5)
      atGrade(85, z, () => tree(85, z, 5 + treeRandom() * 3, i % 6 === 1))
    }
  }
  // Tree groups at the corners of the sport grounds and east garden.
  for (const [cx, cz, nx, nz] of [
    [-190,-221,1,8],
    [-85,-224,1,8],
    [92,-107,6,2], [110,-89,3,3], [91,-150,5,2], [91,136,6,3],
    [92,88,1,3], [116,88,1,3], [66,34,2,5], [66,-56,2,5],
  ]) {
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = cx + 4.8 * i + (treeRandom() - .5) * 2, z = cz + 5.4 * j + (treeRandom() - .5) * 2
      if (Math.abs(Math.abs(z) - 157) > 3 && Math.abs(Math.abs(z) - 82) > 3)
        atGrade(x, z, () => tree(x, z, 4.9 + treeRandom() * 3.7, treeRandom() < .08))
    }
  }
  for (let i = 0; i < 19; i++) {
    const z=-45-i*5.8
    if(Math.abs(z-oldFlagCourt.z)<10)continue
    atGrade(-197.5,z,()=>tree(-197.5,z,8.5+treeRandom(),false))
  }
  for (let z=53;z<225;z+=7) if(westAisles.every(aisle=>Math.abs(aisle-z)>2.3)) atGrade(-198,z,()=>tree(-198,z,6+treeRandom(),false))
  // Larger crowns at the bends, leaving the track, steps and sand pits clear.
  for (const [x,z] of [[-197,-39],[-194,-32],[-197,-28],[-83,-30],[-93,-29],[-88,-31],
      [-195,230],[-189,233],[-196,235],[-101,48],[-96,49],[-88,49],[-83,46]]){
    atGrade(x,z,()=>tree(x,z,7.3+treeRandom()*1.7,false))
  }
  for(let i=0;i<6;i++)for(let j=0;j<9;j++){
    const x=91+i*5.3+treeRandom()*1.9,z=96+j*6.4+treeRandom()*2.7
    atGrade(x,z,()=>tree(x,z,6+treeRandom()*3.9,false))
  }
  for(const s of [-1,1])for(let x=-186.5;x<-81;x+=10)atGrade(x,s*11.65,()=>tree(x,s*11.65,5.8+treeRandom(),false))
  for(let x=-63;x<72;x+=6.6)atGrade(x,245.9,()=>tree(x,245.9,4.8+treeRandom(),false))
  // Infill the pockets between the diagonal paths, clear of the four pines.
  for (const side of [-1, 1]) {
    for (const [x, z] of [[23,39],[36,39],[43,39],[56,44],[56,56],[22,60],[36,62],[43,60]])
      tree(side*x, -z, 6.7 + treeRandom()*1.9, false)
  }
  // Aerial tree masses outside the walking boundary use the same instanced
  // crowns without close-up leaves. Jitter keeps canopy edges irregular.
  for (const [left,right,near,far,spacing] of [
    [131,224,-242,-223,5.8], [215,230,-218,-145,5.6], [130,226,-139,-119,5.2],
    [128,129,-213,-164,7], [128,129,-98,-28,6], [133,207,-115,-113,6],
    [226,232,-104,-22,8], [227,232,19,116,10], [129,228,126,155,5.4],
    [128,131,165,234,6], [162,165,163,236,6], [132,229,236,245,7],
    [185,228,199,228,10], [225,231,158,193,7],
  ]) {
    for (let x = left; x <= right; x += spacing)
      for (let z = near; z <= far; z += spacing)
        tree(x + (treeRandom() - .5) * spacing * .78, z + (treeRandom() - .5) * spacing * .78, 5 + treeRandom() * 5.7, treeRandom() < .06)
  }
  for (const bed of gardens) {
    const { x, z, w, d } = bed
    const rear = southRearBeds.includes(bed)
    const spacing = rear ? 4.6 : 6.7
    const n = Math.floor(Math.max(w, d) / spacing)
    for (let k = 0; k < n; k++) {
      const u = (k - (n - 1) / 2) * spacing
      const tx = x + (w >= d ? u : 0), tz = z + (d > w ? u : 0)
      if (!rear && roots.some(p => (p.x - tx)**2 + (p.z - tz)**2 < 3.8**2)) continue
      const height = rear ? 4.9 + treeRandom() * 1.1 : 4.3 + treeRandom() * 2.7
      atGrade(tx, tz, () => tree(tx, tz, height, !rear && k % 6 === 2))
    }
  }
  // Plant last: avoid perturbing the deterministic planting of the rest of campus.
  for (const {x,z,h} of northApronTrees) atGrade(x,z,()=>tree(x,z,h,false,true))
  for (const mesh of variedCrowns ? [crowns, variedCrowns] : [crowns])
    if (mesh.count > mesh.instanceMatrix.count) throw Error('Tree crown instance capacity exceeded')
  greenery.crowns = editable || !crownShape ? 0 : crowns.count + (variedCrowns?.count ?? 0)
  const frontLeaves=volume?foregroundCrown(scene,[crowns,variedCrowns],contact,breeze):undefined
  const groves:Array<(eye:T.Vector3,quality:number)=>void>=[]
  if(!editable)for(const [i,source]of [crowns,variedCrowns].entries()){
    if(!source||!source.count)continue
    const distant=(volume&&crownSection(i,true))??plantGeometry('CrownFar'+i)
    if(distant)groves.push(crownCells(source,distant,scene))
    else{
      const cells=spatialInstances(source)
      for(const grove of cells)scene.add(grove)
      scene.userData.crownCells=(scene.userData.crownCells??0)+cells.length
      source.dispose()
    }
  }
  scene.userData.blenderPlanting = greenery
  yield "装配树池与绿化"
  const updateTreeWells=treeWells(scene,roots,editable)
  // Reserve room for the circular soil collars in the planting islands.
  if(shrubPlan)for(const [key,samples] of shrubPlan.sets){
    if(key==='boxwood')continue
    shrubPlan.sets.set(key,samples.filter(([x,,z,r])=>!roots.some(p=>
      Math.abs(p.x-x)<2 && (p.x-x)**2+(p.z-z)**2 < (.61+r*.37)**2)))
  }
  const shrubs=shrubPlan && planting(scene,groveMaterial(),shrubPlan)
  if (!editable) {
    const card = new T.PlaneGeometry(1, 1)
    const detailed=broadleafSpray()
    const foliageMaterial=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.9,metalness:0})
    for (const [key,data] of sprays.entries()) {
      const leaf = new T.InstancedMesh(card, leafMat, data.length / 19)
      for (let j = 0; j < leaf.count; j++) {
        leaf.setMatrixAt(j, o.matrix.fromArray(data, j * 19))
        leaf.setColorAt(j, color.fromArray(data, j * 19 + 16))
      }
      leaf.receiveShadow = true
      leaf.computeBoundingSphere()
      scene.add(leaf)
      const center=leaf.boundingSphere!.center
      let detailMesh:T.InstancedMesh|undefined
      // The prominent central plaza avenues merit a fully geometric close
      // layer; peripheral trees retain the existing inexpensive cards.
      if(Math.abs(center.x)<70&&Math.abs(center.z)<140){
        detailMesh=new T.InstancedMesh(detailed,foliageMaterial,leaf.count)
        for(let j=0;j<leaf.count;j++){leaf.getMatrixAt(j,o.matrix);detailMesh.setMatrixAt(j,o.matrix);leaf.getColorAt(j,color);detailMesh.setColorAt(j,color)}
        detailMesh.computeBoundingSphere();detailMesh.receiveShadow=true;detailMesh.visible=false
        scene.add(detailMesh)
      }
      leafCells.push({card:leaf,detail:detailMesh})
    }
    sprays.clear()
  }
  yield "计算校园环境"
  const updateSeason=editable?undefined:season(scene)
  const atlas=editable ? undefined : siteLight(blocks,lamps,shrubPlan?.sets)
  if (atlas) {
    const finishes = { atlas, glow: windowGlow, detail }
    for (const m of lawn) stoneFinish(m, finishes, 'grass')
    for (const [m, field] of tracks) {
      stoneFinish(m, finishes, 'track', field)
      rubberFinish(m,field)
    }
    for(const m of [rubber,sports,tennis])rubberFinish(m)
    for (const m of stones) stoneFinish(m, finishes, 'stone')
    for (const [name, m] of colors)
      if (m instanceof T.MeshStandardMaterial) {
        if (stoneSet.has(name) || name === '#ded3bd' || name === '#66838a')
          stoneFinish(m, finishes, 'stone')
        if (name === wood || name === '#dec8a3' || name === '#96613b') stoneFinish(m, finishes, 'wood')
        if (metalSet.has(name) || bronzeSet.has(name)) stoneFinish(m, finishes, 'metal')
        if (['#99918a', '#809c96', '#477c80', '#dda970', '#d2c5b4', '#dfbc82', '#e8c58e',
          '#d3a572', '#92836e', '#f6e9d4', gold, '#bcb3a6', '#c4bcad', '#978977'].includes(name))
          stoneFinish(m, finishes, 'plaster')
        if (name === '#684936' || name === '#584332') stoneFinish(m, finishes, 'bark')
      }
    stoneFinish(whitewashedBark,finishes,'bark')
    const baseWash=whitewashedBark.onBeforeCompile, washKey=whitewashedBark.customProgramCacheKey()
    whitewashedBark.onBeforeCompile=(shader,r)=>{
      baseWash.call(whitewashedBark,shader,r)
      shader.vertexShader='attribute vec2 barkWash; varying vec2 vBarkWash;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vBarkWash=barkWash;')
      shader.fragmentShader='varying vec2 vBarkWash;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        float brush=field(vSite.xz*15.+vBarkWash.x*2.);
        float localH=vBarkWash.x+.044*(brush-.5);
        float pale=1.-smoothstep(1.031,1.051,localH);
        float redBand=vBarkWash.y*(1.-pale)*(1.-smoothstep(1.146,1.175,localH));
        float ridges=field(vec2(vSite.x*44.+vSite.z*28.,localH*4.));
        float grainShade=.64+.27*ridges+.09*brush;
        float exposed=smoothstep(.14,.36,ridges);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.67,.61)*grainShade,pale*(.79+.21*exposed));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.265,.024,.019)*grainShade,redBand*.97);
        roughnessFactor=mix(roughnessFactor,.91,max(pale,redBand));`)
    }
    whitewashedBark.customProgramCacheKey=()=>washKey+'-limewash'
    glazing(north.glass, batches.get(north.glass)!, detail)
    stoneFinish(north.tile, finishes, 'pillar')
    stoneFinish(north.pavers, finishes, 'brick')
    stoneFinish(north.grey, finishes, 'brick')
    stoneFinish(plaster, finishes, 'plaster')
    stoneFinish(asphalt, finishes, 'road')
    stoneFinish(internalRoad, finishes, 'road')
    pavement.attach(internalRoad,true)
    stoneFinish(granite, finishes, 'stone')
    pavement.attach(granite)
    stoneFinish(ochre, finishes, 'pillar')
    stoneFinish(paving, finishes, 'tile')
    pavement.attach(paving)
    pavement.attach(asphalt,true)
    stoneFinish(roofMat, finishes, 'roof')
  }
  const groups = new Map<string, T.Group>()
  for (const [m, geos] of batches) {
    yield "整理空间网格"
    const parts = new Map<string, T.BufferGeometry[]>()
    const split = !editable && (geos.length > 950 || m === roofMat || m === petals || m === grassMaterial)
    for (const g of geos) {
      // Cull dense batches by quadrant while retaining building parents in GLB.
      let name = editable ? g.name : '校园'
      if (split) {
        const p = g.getAttribute('position')
        name += Math.floor((p.getX(0) + 290) / 143) + '/' + Math.floor((p.getZ(0) + 260) / 132)
      }
      if (!parts.has(name)) parts.set(name, [])
      parts.get(name)!.push(g)
    }
    for (const [name, items] of parts) {
      const geometry=staticBatch(items);if(!editable)packNormals(geometry)
      const mesh = new T.Mesh(geometry, m);if(!editable){mesh.matrixAutoUpdate=false;solidCells.track(mesh)}
      mesh.castShadow = mesh.receiveShadow = m !== lampLight
      if (m === cord) mesh.castShadow = false
      if (m === petals || m === grassMaterial) {
        mesh.geometry.computeBoundingSphere()
        flowerRows.push(mesh)
        mesh.castShadow = false
      }
      if (!groups.has(name)) {
        const group = new T.Group()
        group.name = name
        if(!editable)group.matrixAutoUpdate=false
        groups.set(name, group)
        scene.add(group)
      }
      groups.get(name)!.add(mesh)
    }
  }
  batches.clear()
  groups.get(editable ? flagCourt.name : '校园')!.add(ceremony.flag)
  for (const gate of gates) groups.get(editable ? gate.section : '校园')!.add(gate.foldingGate)
  kit.mount(scene, groups, editable)
  street.mount(scene,groups,editable)
  fittings.mount(scene,editable)
  facility.mount(scene,editable)
  // The actual facade/wall blocks refine the exposed soil. Track decks
  // and their connector are already masked above; never seed them again.
  for(const b of blocks)if(b.top-b.bottom>.52&&b.bottom<yardGrade(b.x,b.z)+.31)
    survey.add('solid',rectAt(b.x,b.z,b.w+.18,b.d+.18))
  const canGrass=(x:number,z:number)=>survey.meadow(x,z)&&!(z>93 && z<155 && Math.abs(x-79-eastShift(z))<3.3)&&!noEdge(x,z)&&!onYellowPath(x,z,.28)
  lawnMesh.coverExposed(grounds,(x,z)=>groundLevel(x,z)-.014,canGrass)
  lawnMesh.mount(scene,editable,atlas,roots)
  yield "铺设道路边缘"
  const edgeDistance=mountEdges(scene,survey.trace(grounds,(x,z)=>(z>93 && z<155 && Math.abs(x-79-eastShift(z))<3.3)||noEdge(x,z)||onYellowPath(x,z,.21)),editable,solidCells)
  if (editable) {
    // Keep inscriptions attached when their parent is moved in a DCC.
    for (const child of [...scene.children]) {
      if (child.name.endsWith('题字')) groups.get(child.name.slice(0, -2))?.add(child)
    }
    for (const group of groups.values()) {
      const center = new T.Box3().setFromObject(group).getCenter(new T.Vector3())
      center.y = 0
      group.position.copy(center)
      for (const child of group.children) child.position.sub(center)
    }
  }
  const fall = new T.InstancedMesh(new T.CircleGeometry(0.064, 5), mat('#eaa12e'), 50)
  fall.material.side = T.DoubleSide
  if (!editable) scene.add(fall)
  function illuminate(glow: number, wet = false) {
    pavement.select(wet)
    windowGlow.value = glow
    street.illuminate(glow)
    arcade.illuminate(glow)
    north.glass.emissiveIntensity = 0.42 * glow
    floodPanel.emissiveIntensity = glow * 7
    gymGlass.emissive.set('#ffcd86')
    gymGlass.emissiveIntensity = glow * 0.85
    monument.intensity = 80 * glow
    const bulbs = colors.get('#fff6c6') as T.MeshStandardMaterial
    if (bulbs) bulbs.emissiveIntensity = 1.3 + glow * 6
    lampLight.opacity = glow * 0.17
  }
  const gateSteps = new Map<T.Group, number>()
  function animate(t: number, eye: T.Vector3) {
    let shadowChanged = false
    for(const select of groves) select(eye,detail.value)
    const altitude = eye.y
    // Open before either a first-person or trailing camera reaches the track.
    for (const { foldingGate } of gates) {
      const opened = T.MathUtils.smoothstep(
        Math.max(Math.abs(eye.z - foldingGate.position.z), Math.abs(eye.x) - 5, altitude - 3), 5, 13)
      foldingGate.scale.x = .02 + .98 * opened
      const step = Math.round(opened * 5)
      if (gateSteps.get(foldingGate) !== step) {
        gateSteps.set(foldingGate, step)
        shadowChanged = true
      }
    }

    shadowChanged=accessGates.update(eye)||shadowChanged
    fenceDetail(eye, detail.value)
    updatePlanting(eye, detail.value)
    updateTreeWells(eye,detail.value)
    updateSeason?.(eye,detail.value)
    pines.update(eye,detail.value)
    shrubs?.(detail.value,eye)
    updateTurf?.(eye,detail.value)
    edgeDistance?.(eye,detail.value)
    if (!editable) lawnMesh.animate(t, eye, detail.value)
    if (eye.distanceTo(ceremony.flag.position) < 190) ceremony.wind(t)
    kit.update(eye, detail.value)
    street.update(eye,detail.value)
    textiles.update(eye,detail.value)
    fittings.update(eye,detail.value)
    shadowChanged=roofLOD.update(eye,detail.value)||shadowChanged
    shadowChanged=hallLOD.update(eye,detail.value)||shadowChanged
    pavement.waterClock.value = t
    breeze.value = t;frontLeaves?.(t,eye,detail.value)
    for (const row of flowerRows)
      row.visible = row.geometry.boundingSphere!.distanceToPoint(eye) < (detail.value === 0 ? 27 : 76)
    const range = [0, 30, 70][detail.value]
    for(const {card,detail:detailMesh} of leafCells){
      const distance=card.boundingSphere!.distanceToPoint(eye)
      const near=detailMesh && detail.value===2 && distance<10 && eye.y<13
      if(detailMesh)detailMesh.visible=!!near
      card.visible=range>0 && distance<range
    }
    fall.visible = altitude < 20
    if (!fall.visible) return shadowChanged
    for (let i = 0; i < 50; i++) {
      o.position.set(
        5.2 * Math.sin(i * 23) + Math.sin(t + i),
        7 - ((i * 0.779 + t * 0.65) % 7),
        ((i * 7.33) % 34) - 70,
      )
      o.rotation.set(t + i, 2 * t + i, i)
      o.scale.set(0.96, 0.58, 1)
      o.updateMatrix()
      fall.setMatrixAt(i, o.matrix)
    }
    fall.instanceMatrix.needsUpdate = true
    return shadowChanged
  }
  function quality(level: number) {
    detail.value = level
    // Grove LOD follows the camera in animate().
  }
  return { blocks, seats, animate, illuminate, quality, pavement, solidCells, audioTrees:roots }
}
