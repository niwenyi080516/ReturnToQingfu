import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  venus, buildings, onYellowPath, campuses, westCourts, fields, gardens, yardGrade, heritageGate, courtTrees, southTrees,
  clearApproach, onCampusRoad, inWestGarden, onTerrace,
} from './layout.ts'
import { nearOpening } from './crossings.ts'

// Render an irregular, sunlit crown into a cut-out once. Multiple intersecting
// planes keep a full silhouette when viewed from the air and from the ground.
export function groveGeometry(tree = false) {
  // A crown consists of several arched sprays. Avoid the old horizontal card
  // running through the crown at eye level. Keep roadside shrubs inexpensive.
  const sprays = []
  const count = tree ? 6 : 4
  for(let i=0;i<count;i++) {
    const azimuth = i*2.39996
    const a = tree ? 2 : 1
    const g = new T.PlaneGeometry(tree?1.89:2.05,1.97,a,2)
    const p = g.getAttribute('position')
    for(let j=0;j<p.count;j++) {
      const x=p.getX(j), y=p.getY(j)
      p.setZ(j,.39 - .37*x*x - .31*y*y + .058*Math.sin(3*j+i))
    }
    g.computeVertexNormals()
    const elevation = i < count-1 ? .11+Math.sin(i*4)*.37 : -1.19
    g.rotateZ(Math.sin(i*13)*.36).rotateX(elevation)
    g.translate(0,i===count-1 ? .33 : .025, tree ? .28 : .17).rotateY(azimuth)
    sprays.push(g)
  }
  return mergeGeometries(sprays)
}
export function groveMaterial() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 384
  const c = canvas.getContext('2d')!
  let seed = 917
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  // Lobes, then individual sprays. Lighten the upper envelope and leave
  // negative space around the edges so the skyline doesn't look spherical.
  const lobes = Array.from({ length: 132 }, (_, i) => {
    const theta = i * 2.39996
    const r = Math.sqrt(rand()) * 152
    return [192 + Math.cos(theta) * r, 190 + Math.sin(theta) * r, 12 + rand() * 28, rand()]
  }).sort((a, b) => b[1] - a[1])
  for (const [x, y, r, f] of lobes) {
    for (let j = 0; j < 119; j++) {
      const a = rand() * 6.28,
        t = r * Math.sqrt(rand())
      const k = Math.min(
        255,
        Math.round(82 + f * 49 + rand() * 61 + (384 - y) * 0.26 - Math.sin(a) * t * 0.8),
      )
      c.fillStyle = 'rgb(' + k + ',' + k + ',' + k + ')'
      c.beginPath()
      c.ellipse(x + t * Math.cos(a), y + t * Math.sin(a), 2 + rand() * 5.5, 1.3 + rand() * 3.4, a, 0, 6.29)
      c.fill()
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshStandardMaterial({
    map,
    alphaTest: 0.31,
    alphaToCoverage: true,
    roughness: 1,
    side: T.DoubleSide,
    shadowSide: T.FrontSide,
  })
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <alphatest_fragment>',
        `#include <alphatest_fragment>
      // Fade crown cards edge-on at street height.
      float edgeView=abs(dot(normalize(vNormal),normalize(vViewPosition)));
      if(diffuseColor.a*smoothstep(.08,.25,edgeView)<.19) discard;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      vec3 up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;
      vec2 xy=vMapUv*2.-1.;
      float blade=texture2D(map,vMapUv).g;
      normal=normalize(up*.77+normal*.24+vec3(xy*.77,blade-.46));
      diffuseColor.rgb*=mix(vec3(.72,.88,.91),vec3(1.12,1.05,.87),blade);`,
      )
  }
  return mat
}

// Planting follows the existing raised beds, verge strips and circulation
// axes. These clumps are visual ground cover, never extra solid barriers.
export function shrubLayout() {
  const sets = new Map<string, number[][]>()
  const colors = ['#49662c', '#668339', '#7c903d', '#304a26', '#566926', '#7f4428', '#ae6b2d', '#8da14d']
  let seed = 8125
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function bush(x: number, z: number, ground: number, r: number, h: number, tone: number) {
    if (x>82 && x<126 && [20,101,139,195,229].some(v=>Math.abs(Math.abs(z)-v)<1.5+r)) return
    if (onCampusRoad(x, z, r * 1.16) || nearOpening(x, z, r + 0.65) || inWestGarden(x, z, r) || onTerrace(x, z)) return
    if (clearApproach(x, z, r + 0.48)) return
    if (onYellowPath(x, z, r + 0.24)) return
    if (buildings.some(b => Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r)) return
    const tag = Math.floor((x + 60) / 110) + '/' + Math.floor(z / 110)
    if (!sets.has(tag)) sets.set(tag, [])
    sets
      .get(tag)!
      .push([x, ground + yardGrade(x, z) + h * 0.3, z, r, h * 0.72, r * (0.69 + rand() * 0.42), tone, rand() * 6.28])
  }
  function row(
    x: number,
    z: number,
    length: number,
    horizontal: boolean,
    ground: number,
    radius: number,
    h: number,
  ) {
    const n = Math.ceil(length / (radius * 1.24))
    for (let i = 0; i < n; i++) {
      const u = ((i - (n - 1) / 2) * length) / n
      const v = (rand() - 0.5) * radius * 0.8
      const rad = radius * (0.74 + rand() * 0.59)
      bush(
        x + (horizontal ? u : v),
        z + (horizontal ? v : u),
        ground,
        rad,
        h * (0.6 + rand() * 0.61),
        i % 9 < 2 ? 5 : Math.floor(rand() * 5),
      )
    }
  }
  for (const { sign: s } of campuses) {
    for (const side of [-1, 1]) {
      if (s < 0) {
        for (const [u,v] of [[22,45],[27,52],[33,39],[41,41],[43,59],[55,53],[59,47]])
          row(side * u, -v, 4.8, true, .04, 1.16, .55)
      }
      row(side * 6.85, 54.5 * s, 15.4, false, 0.39, 0.59, 0.5)
    }
    for (const { z, half } of westCourts) {
      row(-278, s * z, half * 2 + 10, false, 0.01, 1.65, 0.92)
    }
    // Keep the lettering on both gate walls free of shrubs.
    row(76, s * 15, 34, true, .01, 1, .8)
    row(85, s * 120, 30, false, 0.01, 1.34, 1.76)
    row(-277, s * 134, 210, false, 0, 1.6, 1.25)
    row(-88, s < 0 ? -242 : 244.5, 366, true, 0, 1.4, 0.92)
    if (s === -1) {
      row(-199, -32, 11, false, 0, 0.85, 0.83)
      row(-199, -141, 181, false, 0, 0.85, 0.83)
    } else row(-199, s * 129, 205, false, 0, 0.85, 0.83)
    if (s < 0) row(-80, -120, 157, false, 0, 1.05, 1.1)
    else row(-87, 66, 19, false, 0, 1.05, 1.1)
  }
  for (const { x, z, d, w } of gardens) {
    row(
      x,
      z,
      Math.max(w, d) - 0.9,
      w > d,
      0.065,
      Math.min(1.58, Math.min(w, d) * 0.34),
      0.67,
    )
    if (Math.min(w, d) > 4)
      row(
        x + (w > d ? 0 : 1.62),
        z + (w > d ? 1.62 : 0),
        Math.max(w, d) - 1.3,
        w > d,
        0.065,
        0.83,
        0.48,
      )
  }
  for (const side of [-1, 1]) {
    const z = heritageGate.z + side * 9.8
    row(heritageGate.x + 2, z, 9.6, true, 0.04, 1.03, 1.35)
    for (let i = 0; i < 4; i++) bush(heritageGate.x + 2 + i * 0.9, z, 0.05, 1.38, 1.9 + rand() * 0.79, i % 3)
  }
  for (let i = 0; i < 165; i++) {
    const a = i * 2.4, r = i < 78 ? venus.radius - .29 : 1.13 + rand() * 1.32
    bush(venus.x + Math.sin(a)*r, venus.z + Math.cos(a)*r, .13, .39, .59 + rand()*.07, i%3===0 ? 7 : 2)
  }
  for (let i = 0; i < 156; i++) {
    const r = i < 85 ? 2.76 : Math.sqrt(rand()) * 2.5,
      a = i * 2.4
    bush(Math.sin(a) * r, -105 + Math.cos(a) * r, 0.26, 0.339, 0.56 + rand() * 0.16, 5)
  }
  for (const side of [-1, 1])
    for (const [x, z] of [...courtTrees, [10, -111], ...southTrees, [10, 119]]) {
      for (let i = 0; i < 18; i++) {
        const u=rand()*3.69-1.84, v=rand()*2.39-1.19
        if(Math.hypot(u,v)>1.1) bush(side*x+u,z+v,0.59,0.61,0.52,5)
      }
    }
  for (const { x, z, d, w } of fields) {
    for (const side of [-1, 1]) {
      for (const along of [-1, 1]) {
        const start = z + (along * (d - w)) / 2
        for (let i = 0; i < 13; i++) {
          const angle = 0.34 + 0.064 * i
          const radius = w / 2 + 2
          bush(x + side * Math.cos(angle) * radius, start + along * Math.sin(angle) * radius, 0, 1.3, 0.46, 2)
        }
      }
    }
  }
  return { sets, colors }
}

export function planting(scene: T.Scene, material: T.MeshStandardMaterial) {
  const geometry = groveGeometry()
  const { sets, colors } = shrubLayout()
  const temp = new T.Object3D(),
    tint = new T.Color()
  const groups: T.InstancedMesh[] = []
  for (const entries of sets.values()) {
    const bank = new T.InstancedMesh(geometry, material, entries.length)
    for (const [i, [x, y, z, w, h, d, c, a]] of entries.entries()) {
      temp.position.set(x, y, z)
      temp.rotation.y = a
      temp.scale.set(w, h, d)
      temp.updateMatrix()
      bank.setMatrixAt(i, temp.matrix)
      bank.setColorAt(i, tint.set(colors[c]))
    }
    bank.receiveShadow = bank.castShadow = true
    scene.add(bank)
    groups.push(bank)
  }
  return (quality: number) => {
    for (const g of groups) g.visible = quality > 0
  }
}
