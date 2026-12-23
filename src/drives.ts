import {floweringLod} from './field-orchard.ts'
import type { Bounds } from './ground-edges.ts'
import * as T from 'three'
import type { lawnKit } from './lawn.ts'
import { groundLevel, westEntries, entryWidth, northWestGate, westGardens, crabapples, terrace, fields, northRoads, southRoads } from './layout.ts'
import { boxwood, crabapple, instances, type TreeSite } from './orchard.ts'
import { flowerGeometry } from './planting.ts'
import type { buildSiteworks } from './siteworks.ts'

type Site = Parameters<typeof buildSiteworks>[0] & {
  scene: T.Scene, roots: TreeSite[], editable: boolean, groundCover: T.Material, coverLawn: ReturnType<typeof lawnKit>['cover']; existingCurb: (rect:Bounds)=>void
}

export function buildDrives({ scene, part, box, block, section, paint, grain, roots, groundCover, coverLawn, existingCurb, editable }: Site) {
  let seed = 95471
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296
  const slabs = paint(768, 768, c => {
    c.fillStyle = '#73716c'
    c.fillRect(0, 0, 768, 768)
    for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) {
      const x = i * 192, y = j * 128, v = 184 + Math.round(rand() * 22)
      c.fillStyle = '#ecece6'
      c.fillRect(x + 1, y + 1, 190, 126)
      c.fillStyle = 'rgb(' + v + ',' + (v + 1) + ',' + (v - 3) + ')'
      c.fillRect(x + 2, y + 2, 189, 125)
    }
    for (let i = 0; i < 125000; i++) {
      c.fillStyle = rand() < 0.55 ? '#34313c17' : '#ffffff34'
      c.fillRect(rand() * 768, rand() * 768, rand() * 2.6, 1.5)
    }
  })
  slabs.wrapS = slabs.wrapT = T.RepeatWrapping
  const granite = new T.MeshStandardMaterial({ map: slabs, roughness: 0.69, bumpMap: grain, bumpScale: 0.008 })
  const veins = paint(512, 256, c => {
    const data = c.createImageData(512, 256)
    for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) {
      const a = x * 0.032 + y * 0.054
      const fold = Math.sin(a + Math.sin(y * 0.07) * 0.58 + 0.15 * Math.sin(x * 0.18 + y * 0.12) + Math.sin(x * 0.67) * 0.034)
      const v = 224 + 6 * Math.sin(a * 0.78) + rand() * 6 - 32 * Math.exp(-Math.abs(fold) * 18) - 8 * Math.exp(-Math.abs(fold) * 4)
      data.data.set([v, v - 2, v - 9, 255], (y * 512 + x) * 4)
    }
    c.putImageData(data, 0, 0)
  })
  const marble = new T.MeshStandardMaterial({ map: veins, roughness: 0.34, bumpMap: grain, bumpScale: 0.003 })
  const coping = new T.MeshStandardMaterial({ color: '#dad6c7', bumpMap: grain, bumpScale: 0.01 })
  const steel = new T.MeshStandardMaterial({ color: '#475158', metalness: 0.53, roughness: 0.38 })
  const soil = new T.MeshStandardMaterial({ color: '#584332', bumpMap: grain, bumpScale: 0.04 })
  function paving(l: number, r: number, n: number, s: number, y: number) {
    const g = new T.PlaneGeometry(r - l, s - n).rotateX(-Math.PI / 2)
    const uv = g.getAttribute('uv')
    for (let i = 0; i < 4; i++) uv.setXY(i, (r - l) * uv.getX(i) / 4.8, (s - n) * uv.getY(i) / 4.8)
    part(g, granite, (l + r) / 2, y, (n + s) / 2)
  }

  // A chamfer catches sunlight along the two upper edges of every kerb.
  function curb(l: number, r: number, z: number, d: number, h: number, cross = false) {
    if (r-l<.2)return
    const pad=d*.5+.18
    existingCurb(cross?{l:z-pad,r:z+pad,n:l-.1,s:r+.1}:{l:l-.1,r:r+.1,n:z-pad,s:z+pad})
    const count = Math.max(1,Math.round((r - l) / 1.28)), w = (r - l) / count, a = d / 2
    const shape = new T.Shape()
    shape.moveTo(-a, -0.04)
    shape.lineTo(a, -0.04)
    shape.lineTo(a, h - 0.019)
    shape.lineTo(a - 0.019, h)
    shape.lineTo(-a + 0.019, h)
    shape.lineTo(-a, h - 0.019)
    shape.closePath()
    const g = new T.ExtrudeGeometry(shape, { depth: w - 0.008, bevelEnabled: false })
    if (!cross) g.rotateY(Math.PI / 2)
    for (let i = 0; i < count; i++) {
      const u = l + w * i + 0.004
      part(g.clone(), i % 7 === 2 ? '#c9c6b8' : coping, cross ? z : u, cross?groundLevel(z,u+w/2):groundLevel(u+w/2,z), cross ? u : z)
    }
  }
  function grate(x: number, z: number) {
    const grade=groundLevel(x,z)
    box('#272d2e', x, grade+0.019, z, 0.62, 0.008, 0.28)
    for (const t of [-1, 1]) box(steel, x, grade+0.025, z + t * 0.13, 0.62, 0.008, 0.02)
    for (let j = -7; j <= 7; j++) box(steel, x + j * 0.042, grade+0.024, z, 0.025, 0.009, 0.26)
  }
  const green: T.Matrix4[] = [], flowers: T.Matrix4[][] = [[], [], [], []]
  function plant(x: number, y: number, z: number, scale: number, stretch = 1) {
    return new T.Matrix4().makeRotationY(rand() * Math.PI * 2)
      .scale(new T.Vector3(scale, scale * stretch, scale)).setPosition(x, y, z)
  }
  function border(left: number, right: number, z: number, tall = false) {
    const w = right - left, d = tall ? 2.8 : 1.26
    const soilTop=(x:number)=>tall?.625:groundLevel(x,z)+.108
    if(tall)box(soil,(left+right)/2,.625/2,z,w,.625,d)
    else {
      const cells=Math.ceil(w/1.2)
      for(let j=0;j<cells;j++){
        const cell=w/cells,x=left+(j+.5)*cell,y=soilTop(x),base=groundLevel(x,z)-.08
        box(soil,x,(y+base)/2,z,cell,y-base,d)
        block(x,z,cell,d,y+.042,base)
      }
    }
    for (const side of [-1, 1]) {
      const edge = z + side * d / 2
      if (tall) {
        const n = Math.round(w / 1.6)
        for (let i = 0; i < n; i++) {
          const x = left + (i + 0.5) * w / n
          box(marble, x, 0.36, edge, w / n - 0.009, 0.56, 0.19)
          box(coping, x, 0.681, edge, w / n - 0.005, 0.087, 0.265)
        }
        box('#887e72', (left + right) / 2, 0.051, edge, w, 0.1, 0.183)
        const end = side === 1 ? right : left
        box(marble, end, 0.32, z, 0.18, 0.64, d - 0.17)
        box(coping, end, 0.681, z, 0.225, 0.087, d - 0.26)
      } else {
        curb(left, right, edge, 0.115, 0.155)
        const x=side===1?right:left
        box(coping,x,groundLevel(x,z)+.077,z,.11,.154,d-.12)
      }
    }
    if(tall)block((left+right)/2,z,w,d,.72)
    const spacing = tall ? 0.76 : 0.46
    for (let x = left + spacing * 0.65; x < right - spacing * 0.5; x += spacing) {
      const size = tall ? 0.85 + rand() * 0.47 : 0.45 + rand() * 0.25
      green.push(plant(x, soilTop(x), z - (tall ? 0.48 : 0.19), size, tall ? 1.15 : 0.72))
      if (tall) green.push(plant(x + 0.15, soilTop(x), z + 0.25, 0.65 + rand() * 0.27, 0.7))
    }
    for (let x = left + 0.23; x < right - 0.16; x += 0.148) {
      for (let row = 0; row < (tall ? 3 : 2); row++) {
        const k = (Math.floor((x - left) * 0.49) + Math.floor(rand() * 1.3)) % 4
        flowers[k].push(plant(x + rand() * 0.092, soilTop(x)-.012, z + (tall ? 1.08 : 0.41) - 0.174 * row - rand() * 0.105,
          0.68 + rand() * 0.59 + row * 0.18))
      }
    }
  }

  section('体育馆花境与北场路缘')
  border(-184, -145, -165.55)
  border(-131, -92, -165.55)
  const f = fields[0]
  curb(f.x - f.w / 2, f.x + f.w / 2, f.z - f.d / 2 - 0.1, 0.2, 0.19)
  for (let x = -186; x < -119; x += 17) grate(x, -158.45)
  section('西楼环路与临街树带')
  for (const sign of [-1, 1]) {
    const roads = sign < 0 ? northRoads : southRoads
    const [, west, spine] = roads
    const [front, east] = roads.slice(sign < 0 ? 4 : 3)
    const cross = northRoads[3]
    curb(sign < 0 ? west.n : front.s + 0.2, sign < 0 ? front.n - 0.2 : west.s, west.l - 0.095, 0.19, 0.145, true)
    // Leave breaks at junctions and pedestrian approaches.
    const spans = sign < 0
      ? [[spine.n, cross.n - 0.2], ...[cross.s+.2,...westEntries.map(z=>z+entryWidth/2+.18)].map((a,i)=>[a,i<westEntries.length?westEntries[i]-entryWidth/2-.18:east.n-.2])]
      : [[east.s + 0.2, 78], [86, 146], [158, spine.s]]
    for (const [a, b] of spans) curb(a, b, spine.r + 0.095, 0.19, 0.14, true)
    for (const road of [front, east]) {
      const n = sign < 0 ? road.s : road.n
      // Terminate the roadside beds and curb at the remodelled gate opening.
      const west=northWestGate.westJoin-.28,east=northWestGate.eastJoin+.28
      const greenSpans=sign<0?[[road.l,Math.min(road.r,west)],[Math.max(road.l,east),road.r]].filter(([a,b])=>b-a>.1):[[road.l,road.r]]
      for(const [a,b]of greenSpans){
      const fence = sign * 10.04, depth = Math.abs(n - fence)
      const lawn = new T.PlaneGeometry(b-a,depth,Math.ceil((b-a)/1.6),1).rotateX(-Math.PI/2)
      const pos=lawn.getAttribute('position'),uv=lawn.getAttribute('uv')
      for(let i=0;i<pos.count;i++){
        const x=(a+b)/2+pos.getX(i),z=(n+fence)/2+pos.getZ(i)
        pos.setY(i,groundLevel(x,z))
        uv.setXY(i,x/5,-z/5)
      }
      lawn.computeVertexNormals()
      part(lawn,groundCover,(a+b)/2,.043,(n+fence)/2)
      coverLawn({l:a,r:b,n:Math.min(n,fence),s:Math.max(n,fence)},(x,z)=>groundLevel(x,z)+.043)
      curb(a, b, n - sign * 0.105, 0.21, 0.156)
      for (let x = a + 6; x < b - 2; x += 18) grate(x, n + sign * 0.23)
      for (let x = a + 0.45; x < b - 0.45; x += 0.47) {
        if (Math.abs(x + 211) < 0.9 || Math.abs(x + 197) < 0.9) continue
        green.push(plant(x, groundLevel(x,n-sign*.49)+.035, n - sign * 0.49, 0.38 + rand() * 0.18, 0.66))
      }
      }
    }
  }

  section('临街教学楼台地')
  const { l, r, n, s, height: h } = terrace
  const cx = (l + r) / 2
  box('#978977', cx, h / 2 - 0.033, (s + n) / 2, r - l, h + 0.054, s - n)
  block(cx, (s + n) / 2, r - l, s - n, h, -0.08)
  paving(l, r, n, s, h)
  for (let i = 0; i < 33; i++) {
    const x = l + 0.75 + 1.5 * i
    box(i % 4 ? '#bcb3a6' : '#c4bcad', x, h / 2, s, 1.486, h - 0.2, 0.127)
    box(coping, x, h - 0.056, s, 1.495, 0.12, 0.25)
  }
  box('#827564', cx, 0.07, s, r - l, 0.14, 0.19)
  // Walkable staircase at the end by the west gate. Retain the full carriageway.
  for (let i = 0; i < 6; i++) {
    const y = h * (6 - i) / 6, x = r + 0.18 + i * 0.36
    box(coping, x, (y - 0.042) / 2, -18.3, 0.36, y - 0.042, 2.55)
    box('#e3decd', x + 0.01, y - 0.021, -18.3, 0.38, 0.042, 2.59)
    block(x, -18.3, 0.36, 2.55, y)
  }

  section('西楼海棠庭院')
  for (const g of westGardens) {
    paving(g.l, g.r, g.n, g.s, 0.016)
    for (const side of [-1, 1]) {
      const length = g.r - g.l, center = g.l + length / 2
      box('#898982', center, 0.018, g.walk + side * 3.05, length, 0.006, 0.25)
      box('#a19884', center, 0.018, g.walk + side * 3.36, length, 0.006, 0.075)
    }
    border(-263.25, -231.75, g.bed, true)
  }
  const bloomLods:((eye:T.Vector3,q:number)=>void)[]=[]
  for (const k of [0, 1, 2]) {
    const trees: T.Matrix4[] = []
    crabapples.forEach(({ x, z }, i) => {
      if (i % 3 !== k) return
      trees.push(plant(x, 0.017, z, 0.94 + 0.12 * rand(), 0.95 + rand() * 0.12))
      block(x, z, 0.28, 0.28, 3.4)
      roots.push({ x, y: 0, z })
    })
    const mature=floweringLod(scene,k,trees,editable);if(mature)bloomLods.push(mature)
    else instances(scene, '西府海棠花枝' + (k + 1), crabapple(590 + k * 17), trees)
  }
  const rows: T.InstancedMesh[] = []
  function planting(name: string, g: T.BufferGeometry, list: T.Matrix4[]) {
    const groups = new Map<string, T.Matrix4[]>()
    for (const m of list) {
      const key = editable ? '' : Math.floor(m.elements[12] / 55) + '/' + Math.floor(m.elements[14] / 50)
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push(m)
    }
    for (const items of groups.values()) {
      const mesh = instances(scene, name, g, items)!
      mesh.computeBoundingSphere()
      rows.push(mesh)
    }
  }
  if(editable)planting('常青黄杨', boxwood(), green)
  flowers.forEach((list, i) => planting('花境宿根花卉' + (i + 1), flowerGeometry(i), list))
  function updatePlanting(eye: T.Vector3, level: number) {
    for(const lod of bloomLods)lod(eye,level)
    for (const row of rows) row.visible = row.boundingSphere!.distanceToPoint(eye) < [40, 85, 140][level]
  }
  return { granite, updatePlanting,green }
}
