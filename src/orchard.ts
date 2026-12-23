import * as T from 'three'
import { courtTrees, southTrees, gardens, groundLevel, surface } from './layout.ts'

export type TreeSite = { x: number, y: number, z: number, paved?: boolean }
const V = T.Vector3
const up = new V(0, 1, 0)
const tau = 2 * Math.PI
const radial = (a: number, r: number, h = 0) => new V(Math.cos(a) * r, h, Math.sin(a) * r)

export function instances(scene: T.Scene, name: string, geometry: T.BufferGeometry, matrices: T.Matrix4[]) {
  if (!matrices.length) return
  const mesh = new T.InstancedMesh(geometry, new T.MeshStandardMaterial({
    vertexColors: true, roughness: 0.84, side: T.DoubleSide,
  }), matrices.length)
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
  mesh.name = name
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
  return mesh
}

// One indexed mesh per botanical variation, shared in the browser and GLB.
class Branches {
  vertices: number[] = []
  colors: number[] = []
  faces: number[] = []
  shade = new T.Color()
  point(v: T.Vector3, tint: string, value = 1) {
    this.shade.set(tint).multiplyScalar(value)
    this.colors.push(...this.shade.toArray())
    this.vertices.push(...v.toArray())
    return this.vertices.length / 3 - 1
  }
  stem(a: T.Vector3, b: T.Vector3, r: number, s: number, n: number, tint: string) {
    const q = new T.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize())
    const first = this.vertices.length / 3
    for (let i = 0; i < n; i++) {
      const v = radial(tau * i / n, 1).applyQuaternion(q)
      this.point(a.clone().addScaledVector(v, r), tint, 0.55 + 0.24 * Math.cos(i * 7))
      this.point(b.clone().addScaledVector(v, s), tint, 0.97 + 0.17 * Math.sin(i * 4))
      const j = first + 2 * i, k = first + 2 * ((i + 1) % n)
      this.faces.push(j, j + 1, k, k, j + 1, k + 1)
    }
  }
  leaf(p: T.Vector3, a: number, r: number, rise: number, color: string, k: number) {
    const v = radial(a, r, rise), d = radial(a + Math.PI / 2, r * 0.28)
    const c = p.clone().addScaledVector(v, 0.46)
    const i = this.point(p, color, k * 0.47)
    this.point(c.clone().sub(d), color, k)
    this.point(c.clone().add(d), color, k * 0.79)
    this.point(p.clone().add(v), color, k * 1.35)
    this.faces.push(i, i + 2, i + 1, i + 1, i + 2, i + 3)
  }
  bloom(p: T.Vector3, a: number, r: number, tint: string) {
    const q = new T.Quaternion().setFromUnitVectors(up, radial(a, 0.93, 0.66 + Math.sin(14 * a)).normalize())
    const i = this.point(p, tint, 0.55)
    for (let j = 0; j < 5; j++) {
      const angle = j * tau / 5
      const petal = (t: number, scale: number, y: number, lum: number) =>
        this.point(radial(t, scale * r, y * r).applyQuaternion(q).add(p), tint, lum)
      const l = petal(angle - 0.57, 0.75, 0.21, 0.94)
      petal(angle, 1, 0.37, 1.3)
      petal(angle + 0.57, 0.75, 0.21, 1.08)
      this.faces.push(i, l + 2, l, l, l + 2, l + 1)
    }
    for (let j = 0; j < 3; j++) this.point(radial(j * tau / 3, 0.24 * r, 0.23 * r).applyQuaternion(q).add(p), '#ffba43', 1.4)
    this.faces.push(i + 16, i + 18, i + 17)
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setIndex(this.faces)
    g.computeVertexNormals()
    return g
  }
}

export function crabapple(seed: number) {
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296
  const m = new Branches()
  const bark = '#704c3e'
  const fork = new V(-0.09, 1.27, 0.05), knee = new V(0.03, 0.34, 0.02)
  m.stem(new V(), knee, 0.196, 0.114, 11, bark)
  m.stem(knee, fork, 0.121, 0.095, 11, bark)
  for (let i = 0; i < 6; i++) {
    const root = radial(i * 2.4, 0.182 + rand() * 0.038, 0.112)
    m.stem(new V(0, 0.225 + rand() * 0.061, 0), root, 0.078, 0.04, 6, bark)
    m.stem(root, radial(i * 2.4 + 0.17, 0.288 + rand() * 0.04, 0.028), 0.042, 0.017, 5, bark)
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + rand() * 0.35
    const height = i / 9
    const arm = fork.clone().add(radial(a, 0.36 + rand() * 0.31, 0.48 + height * 0.93 + rand() * 0.32))
    const elbow = fork.clone().lerp(arm, 0.43).add(radial(a + 0.7, rand() * 0.16, rand() * 0.11))
    m.stem(fork, elbow, 0.064, 0.05, 7, bark)
    m.stem(elbow, arm, 0.052, 0.038, 7, bark)
    for (let j = -1; j <= 1; j++) {
      const t = a + j * 0.84 + rand() * 0.36
      const twig = arm.clone().add(radial(t, 0.64 + rand() * 0.48 - height * 0.38, 0.4 + rand() * 0.68))
      m.stem(arm, twig, 0.041, 0.018, 5, bark)
      for (let k = 0; k < 5; k++) {
        const angle = t + k * 2.4
        const tip = twig.clone().add(radial(angle, 0.35 + rand() * 0.49, rand() * 0.87 - 0.12))
        m.stem(twig, tip, 0.018, 0.004, 4, '#864534')
        for (let h = 0; h < 7; h++) {
          const dir = rand() * tau
          const joint = twig.clone().lerp(tip, 0.16 + h * 0.14)
          const bud = joint.clone().add(radial(dir, 0.108 + rand() * 0.132, rand() * 0.23 - 0.07))
          m.leaf(joint, dir, Math.hypot(joint.x - bud.x, joint.z - bud.z), bud.y - joint.y, h % 3 ? '#739440' : '#b3ab48', 0.67 + rand() * 0.49)
          m.leaf(bud, dir + 1, 0.124, 0.06, '#769643', 0.74)
          const color = ['#f58aab', '#ffd3d4', '#fff2e8', '#ed6d91', '#ffb6c5'][Math.floor(rand() * 5)]
          m.bloom(bud, dir, 0.044 + rand() * 0.046, color)
          if (h % 2) m.bloom(bud.clone().add(radial(dir + 2, 0.091, 0.056)), dir + 0.47, 0.052, '#fff1eb')
        }
      }
    }
  }
  return m.geometry()
}

// Clipped evergreen forms with leaf tips above the shaded core.
export function boxwood() {
  const m = new Branches()
  for (let i = 0; i < 195; i++) {
    const a = i * 2.4, y = (i / 195) * 1.4 - 0.4
    const p = radial(a, Math.sqrt(1 - y * y) * 0.46, y * 0.48 + 0.35)
    const color = ['#44642a', '#547c37', '#7b9a3d', '#315936'][i % 4]
    m.leaf(p, a, 0.183, 0.148, color, 0.77 + 0.41 * y)
    m.leaf(p, a + 1, 0.135, 0.224, color, 0.94 + 0.46 * y)
  }
  const core = new T.IcosahedronGeometry(0.464, 1).translate(0, 0.35, 0)
  const p = core.getAttribute('position')
  for (let i = 0; i < p.count; i += 3) {
    const a = m.point(new V().fromBufferAttribute(p, i), '#2f5323')
    m.point(new V().fromBufferAttribute(p, i + 1), '#44652a')
    m.point(new V().fromBufferAttribute(p, i + 2), '#344f27')
    m.faces.push(a, a + 1, a + 2)
  }
  return m.geometry()
}

// Soil sits inside a bevelled collar. Four granite lintels on paving,
// a round mulch lip on turf. The radial slots leave the trunk open.
export function well(paved: boolean, distant=false) {
  const m = new Branches()
  const soil = '#624532'
  const center = m.point(new V(0, 0.032, 0), soil, 0.42)
  const sides = distant ? (paved ? 8 : 12) : 32
  for (let j = 0; j < sides; j++) {
    const a = tau * j / sides, b = tau * (j + 1) / sides
    const edge = (t: number) => paved ? 0.73 / Math.max(Math.abs(Math.sin(t)), Math.abs(Math.cos(t))) : 0.77
    const ring = (t: number, offset: number, y: number, c: string, k: number) => m.point(radial(t, edge(t) - offset, y), c, k)
    const shade = 0.79 + 0.13 * Math.sin(37 * j)
    const i = ring(a, 0.092, 0.051, soil, shade)
    ring(b, 0.092, 0.051, soil, shade)
    m.faces.push(center, i + 1, i)
    const rim = paved ? '#b4aea0' : '#826551'
    const cross = distant?[[.103,.052,.72],[.104,.100,.97],[.001,.100,1],[.001,-.048,.61]]:[[0.105, 0.044, 0.46], [0.105, 0.09, 0.82], [0.093, 0.105, 1.18], [0.012, 0.105, 1], [0, 0.091, 0.83], [0, -0.052, 0.44]]
    for (const [k, [offset, y, v]] of cross.entries()) {
      const l = ring(a, offset, y, rim, v)
      ring(b, offset, y, rim, v)
      if (k) m.faces.push(l - 2, l - 1, l, l, l - 1, l + 1)
    }
    if(distant)continue
    if (paved) {
      const t = a + 0.13
      const slot = m.point(radial(a, 0.34, 0.065), '#413f39')
      m.point(radial(t, 0.34, 0.065), '#595956')
      ring(a, 0.105, 0.066, '#615e57', 1)
      ring(t, 0.105, 0.066, '#625f57', 1)
      m.faces.push(slot, slot + 1, slot + 2, slot + 2, slot + 1, slot + 3)
    } else {
      m.leaf(radial(a, 0.54 + 0.056 * Math.cos(j * 8), 0.05), a + 0.74, 0.075, 0.074, '#78833a', shade)
    }
  }
  return m.geometry()
}

// At long range the fastener slots and bevels project below a pixel. Preserve
// the real outside wall and the step between soil/curb; the paved variant uses
// its exact four corners instead of rounding them into a disc.
export function outerWell(paved:boolean) {
  const m=new Branches(),n=paved?4:8,outer=paved?.73*Math.SQRT2:.77
  const c=m.point(new V(0,.047,0),'#624532',.69)
  const rim=paved?'#b4aea0':'#826551'
  for(let j=0;j<n;j++){
    const a=tau*j/n+(paved?Math.PI/4:0),b=a+tau/n
    const pt=(angle:number,r:number,y:number,color:string,g:number)=>m.point(radial(angle,r,y),color,g)
    const q=pt(a,outer*(paved?.87:.88),.051,'#624532',.86);pt(b,outer*(paved?.87:.88),.051,'#624532',.86)
    pt(a,outer,.10,rim,.94);pt(b,outer,.10,rim,.94)
    pt(a,outer,-.048,rim,.62);pt(b,outer,-.048,rim,.62)
    m.faces.push(c,q+1,q,q,q+1,q+3,q,q+3,q+2,q+2,q+3,q+5,q+2,q+5,q+4)
  }
  return m.geometry()
}

export function treeWells(scene: T.Scene, sites: TreeSite[], editable=false) {
  const types: T.Matrix4[][] = [[], []]
  const water = [...courtTrees, ...southTrees, [10, -111], [10, 119]]
  for (const { x, y, z, paved } of sites) {
    const raised = water.some(([u, v]) => u === Math.abs(x) && v === z)
    const island = gardens.some(b => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2)
    const stone = !raised && !island && (paved || surface(x, z) === '石板路' || z === -11.03 || z === -11.65)
    const matrix = new T.Matrix4()
    if (y < 0 && y === groundLevel(x, z)) {
      const normal = new V(groundLevel(x - 0.5, z) - groundLevel(x + 0.5, z), 1, groundLevel(x, z - 0.5) - groundLevel(x, z + 0.5)).normalize()
      matrix.makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(up, normal))
    }
    matrix.setPosition(x, y + (raised ? 0.595 : island ? 0.07 : stone ? 0.02 : 0), z)
    types[Number(stone)].push(matrix)
  }
  type Group={mesh:T.InstancedMesh,ids:number[]}
  const lod:{near:T.InstancedMesh,far:T.InstancedMesh,matrices:T.Matrix4[],tiers:Uint8Array,horizon:Group[],sector:Uint16Array}[]=[]
  types.forEach((matrices,i)=>{
    const name=i?'石材树池与透水箅':'草地树池与覆盖土'
    const near=instances(scene,name,well(!!i),matrices)
    if(!near || editable)return
    const far=new T.InstancedMesh(well(!!i,true),near.material,matrices.length);far.name=name+' · 远景';far.receiveShadow=true;far.castShadow=false
    near.instanceMatrix.setUsage(T.DynamicDrawUsage);far.instanceMatrix.setUsage(T.DynamicDrawUsage)
    near.computeBoundingSphere();far.boundingSphere=near.boundingSphere!.clone()
    near.count=far.count=0;scene.add(far)
    const bins=new Map<string,number[]>(),sector=new Uint16Array(matrices.length),geom=outerWell(!!i)
    matrices.forEach((m,n)=>{const e=m.elements,key=Math.floor(e[12]/125)+'/'+Math.floor(e[14]/125),v=bins.get(key);if(v)v.push(n);else bins.set(key,[n])})
    const horizon=Array.from(bins,([key,ids],bin)=>{
      const mesh=new T.InstancedMesh(geom,near.material,ids.length);mesh.name=name+' · 天际远景 '+key;mesh.receiveShadow=true;mesh.castShadow=false
      ids.forEach((id,j)=>{mesh.setMatrixAt(j,matrices[id]);sector[id]=bin});mesh.computeBoundingSphere();mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.count=0;scene.add(mesh);return {mesh,ids}
    })
    lod.push({near,far,matrices,tiers:new Uint8Array(matrices.length).fill(255),horizon,sector})
  })
  let old=-1
  const last=new T.Vector3(Infinity,Infinity,Infinity)
  return (eye:T.Vector3,quality:number)=>{
    if(last.distanceToSquared(eye)<2.5**2&&old===quality)return
    last.copy(eye);old=quality;const detail=[17,28,42][quality],sight=[68,83,98][quality]
    for(const {near,far,matrices,tiers,horizon,sector} of lod){
      const bins=new Set<number>();let resetNear=false,resetMid=false
      for(let i=0;i<matrices.length;i++){
        const v=matrices[i].elements,prior=tiers[i],ds=(v[12]-eye.x)**2+(v[13]-eye.y)**2+(v[14]-eye.z)**2
        const tier=ds<(detail+(prior===0?2.5:-2.5))**2?0:ds<(sight+(prior===1?5:-5))**2?1:2
        if(tier!==prior){tiers[i]=tier;if(!tier||!prior)resetNear=true;if(tier===1||prior===1)resetMid=true;if(tier===2||prior===2)bins.add(sector[i])}
      }
      function pack(mesh:T.InstancedMesh,t:number,ids?:number[]){let j=0;if(ids){for(const i of ids)if(tiers[i]===t)mesh.setMatrixAt(j++,matrices[i])}else for(let i=0;i<matrices.length;i++)if(tiers[i]===t)mesh.setMatrixAt(j++,matrices[i]);mesh.count=j;mesh.visible=j>0;mesh.instanceMatrix.needsUpdate=true}
      if(resetNear)pack(near,0);if(resetMid)pack(far,1);for(const k of bins)pack(horizon[k].mesh,2,horizon[k].ids)
    }
  }
}
