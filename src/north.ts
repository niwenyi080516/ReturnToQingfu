import {sectionAt,envelopePiece,insetBacking} from './envelope-kit.ts'
import * as T from 'three'
import { courtTrees, pools, southPools, southTrees, statue, type Footprint, northPassage, yellowPaths, southPassage, southCourt, southMouth, southFoot, mainGate } from './layout.ts'
import type { PlaceKit } from './court-kit.ts'
import type { TreeSite } from './orchard.ts'
import { carveStatue } from './sage.ts'
import { paverMaterial } from './paver-material.ts'

type Finish = string | T.Material
type Parts = {
  roots: TreeSite[]
  attachPools: (m: T.MeshStandardMaterial, ponds: typeof pools) => void
  place: PlaceKit
  part: (g: T.BufferGeometry, m: Finish, x: number, y: number, z: number) => void
  box: (m: Finish, x: number, y: number, z: number, w: number, h: number, d: number, solid?: boolean) => void
  block: (x: number, z: number, w: number, d: number, top: number, bottom?: number) => void
  paint: (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => T.CanvasTexture
  roof: (x: number, y: number, z: number, w: number, d: number, h: number) => void
  roofMat: T.Material
  lamps: number[][]
  placePine:(x:number,y:number,z:number,h:number)=>boolean
}
export function northCampus({
  attachPools, place, part, box, block, paint, roof, roofMat, lamps, roots, placePine,
}: Parts) {
  const limestone = '#d7cdbb',
    slate = '#424a4f',
    steel = '#303c42',
    stone = '#88847c',
    edge = '#bcb8ad'
  const glass = new T.MeshStandardMaterial({
    color: '#59717c',
    envMapIntensity: 1.72,
    roughness: 0.2,
    metalness: 0.26,
    emissive: '#ffdca1',
    emissiveIntensity: 0,
  })
  function tiled(base: string, w: number, h: number, step: number, rows: number, joint: string) {
    const channels=paverMaterial({base,joint,cols:step,rows,size:1024,seed:289+step*11+rows})
    for(const t of [channels.map,channels.bumpMap,channels.roughnessMap])t.repeat.set(1/w,1/h)
    return new T.MeshStandardMaterial({...channels,bumpScale:.011,roughness:.88})
  }
  const tile = tiled('#d4af8a', 3.4, 3.84, 3, 8, '#9f856d')
  const pavers = tiled('#d4ae76', 3.2, 3.2, 10, 20, '#98866d')
  const grey = tiled('#a1a49b', 3.2, 3.2, 10, 20, '#777b74')
  function clad(x: number, z: number, w: number, d: number, h: number) {
    const g = new T.BoxGeometry(w, h, d),
      uv = g.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (i < 8 ? d : w), uv.getY(i) * h)
    part(g, tile, x, h / 2, z)
  }
  function beam(a: number[], b: number[], r: number, m: Finish) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      axis = end.clone().sub(start)
    const g = new T.BoxGeometry(r, axis.length(), r)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()))
    const mid = start.lerp(end, 0.5)
    part(g, m, mid.x, mid.y, mid.z)
  }
  function ground(m: Finish, x: number, z: number, w: number, d: number, y: number, a = 0) {
    const g = new T.PlaneGeometry(w, d)
    const uv = g.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d)
    part(g.rotateX(-Math.PI / 2).rotateY(a), m, x, y, z)
  }
  function towerRoof(x: number, z: number, h: number, w: number, d: number) {
    // Two perpendicular ridges meet above a square stairwell. Each valley runs out to a corner.
    const rise = 3.52
    for (let k = 0; k < 4; k++) {
      const angle = (k * Math.PI) / 2,
        s = Math.sin(angle),
        c = Math.cos(angle)
      const a = (k % 2 ? d : w) / 2,
        b = (k % 2 ? w : d) / 2
      const profile = new T.Shape()
      profile.moveTo(-a, 0)
      profile.lineTo(0, rise + 0.37)
      profile.lineTo(a, 0)
      profile.closePath()
      const wall = new T.ExtrudeGeometry(profile, { depth: 0.87, bevelEnabled: false }).translate(0, 0, -0.49)
      part(wall.rotateY(angle), tile, x + s * b, h, z + c * b)
      const soffit = new T.Shape()
      soffit.moveTo(-a - 0.56, -0.36)
      soffit.lineTo(0, rise + 0.19)
      soffit.lineTo(a + 0.56, -0.36)
      soffit.lineTo(a + 0.56, -0.14)
      soffit.lineTo(0, rise + 0.28)
      soffit.lineTo(-a - 0.56, -0.14)
      soffit.closePath()
      part(
        new T.ExtrudeGeometry(soffit, { depth: 0.7, bevelEnabled: false }).rotateY(angle),
        limestone,
        x + s * (b - 0.14),
        h,
        z + c * (b - 0.14),
      )
      for (const sign of [-1, 1]) {
        const p = sign * (a + 0.56),
          q = b + 0.56
        const tri = new T.BufferGeometry()
        tri.setAttribute(
          'position',
          new T.Float32BufferAttribute([0, rise + 0.25, 0, 0, rise + 0.25, q, p, -0.16, q], 3),
        )
        tri.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 0, q / 3.2, p / 3.2, q / 3.2], 2))
        tri.setIndex(sign > 0 ? [0, 1, 2] : [0, 2, 1])
        tri.computeVertexNormals()
        part(tri.rotateY(angle), roofMat, x, h, z)
        beam(
          [x + s * q, h + rise + 0.17, z + c * q],
          [x + s * q + c * p, h - 0.25, z + c * q - s * p],
          0.31,
          limestone,
        )
      }
      beam(
        [x, h + rise + 0.31, z],
        [x + s * (b + 0.55), h + rise + 0.31, z + c * (b + 0.55)],
        0.16,
        '#345574',
      )
    }
  }
  // Place the same door assembly on an X or Z wall, facing along its outward normal.
  function glazedDoor(x: number, z: number, dx: number, dz: number, grade: number, canopy = false) {
    const panel = (m: Finish, offset: number, y: number, u: number, depth: number, h: number, w: number) =>
      box(m, x + dx * offset - dz * u, grade + y, z + dz * offset + dx * u, dx ? depth : w, h, dx ? w : depth)
    if (canopy) {
      // Cover the sill and the window baked into the dorm facade.
      panel(limestone, 0.085, 1.77, 0, 0.19, 3.54, 3.38)
      panel(steel, 0.21, 3.14, 0, 0.16, 0.24, 2.88)
      panel(slate, 0.74, 3.34, 0, 1.64, 0.17, 3.72)
      panel(edge, 0.74, 3.46, 0, 1.69, 0.07, 3.8)
      panel('#fff6c6', 0.95, 3.23, 0, 0.18, 0.05, 1.62)
      panel(stone, 0.63, 0.048, 0, 1.28, 0.096, 3.17)
      block(x + dx * 0.63, z + dz * 0.63, dx ? 1.28 : 3.17, dx ? 3.17 : 1.28, grade + 0.096, grade)
      block(x + dx * 0.74, z + dz * 0.74, dx ? 1.68 : 3.8, dx ? 3.8 : 1.68, grade + 3.5, grade + 3.2)
    }
    // Deep stone reveals with a glazed transom, two leaves and brushed metal pulls.
    panel('#252e33', 0.13, 1.46, 0, 0.32, 2.92, 2.84)
    panel(limestone, 0.19, 2.965, 0, 0.48, 0.15, 3.18)
    panel(stone, 0.23, 0.046, 0, 0.56, 0.092, 3.09)
    panel(steel, 0.33, 2.365, 0, 0.08, 0.094, 2.82)
    for (const leaf of [-1, 1]) {
      const center = leaf * 0.682
      panel(edge, 0.18, 1.48, leaf * 1.475, 0.44, 2.96, 0.16)
      panel(steel, 0.31, 1.47, leaf * 1.37, 0.12, 2.86, 0.1)
      panel(glass, 0.302, 2.65, center, 0.04, 0.397, 1.235)
      panel(glass, 0.302, 1.26, center, 0.04, 2.03, 1.218)
      panel(steel, 0.334, 1.2, leaf * 0.042, 0.074, 2.32, 0.065)
      panel('#a8b4bd', 0.335, 0.184, center, 0.048, 0.142, 1.28)
      panel('#b8c4bf', 0.329, 1.36, center, 0.012, 0.051, 1.216)
      if(!sectionAt(part,'DoorPullReturn',x+dx*.454-dz*leaf*.146,grade+1.124,z+dz*.454+dx*leaf*.146,Math.atan2(dx,dz))){
        panel(rail, .454, 1.124, leaf*.146,.042,.76,.046)
        for (const y of [.794,1.454]) panel(rail,.397,y,leaf*.146,.129,.033,.035)
      }
    }

    block(
      x + dx * 0.2,
      z + dz * 0.2,
      dx ? 0.43 : 3.12,
      dx ? 3.12 : 0.43,
      grade + (canopy ? 3.3 : 3.04),
      grade,
    )
  }
  function sideDoors(cx: number, entrance: number, opening: number, grade: number, dir: number) {
    for (const j of [-1, 1]) glazedDoor(cx + (j * opening) / 2, entrance + dir * 2.35, -j, 0, grade)
  }
  function hall({ x, z, w, d, floors }: Footprint) {
    const tower = floors === 5,
      h = floors * 3.84 + 0.72
    const passage = z === northPassage.z ? northPassage : undefined
    const setback=envelopePiece('CastSpandrel')?(tower?.15:.205):0
    const clearance = 3.84
    const top = h + (tower ? 3.55 : 2)
    const solid = (cx: number, width: number, height: number) => {
      block(cx, z, width + 0.48, d + 0.48, height === h ? top : height)
      const b=insetBacking(cx,width,x,w,d,setback)
      box('#99918a',b.x,height/2,z,b.w,height,b.d)
      box(stone, cx, 0.52, z, width + 0.6, 1.04, d + 0.6)
    }
    if (!passage) solid(x, w, h)
    else {
      // Keep the upper floor slab continuous. Only the wall segments on either
      // side of the opening reach the ground, including their plinths.
      const { inner, outer } = passage
      block(x, z, w + 0.48, d + 0.48, top, clearance)
      box('#99918a',x,(h+clearance)/2,z,w-2*setback,h-clearance,d-2*setback)
      solid(0, 2 * inner, clearance)
      for (const s of [-1, 1]) {
        const finish = w / 2
        solid((s * (finish + outer)) / 2, finish - outer, clearance)
        const mid = (s * (inner + outer)) / 2,
          width = outer - inner
        box(limestone, mid, clearance - 0.08, z, width, 0.16, d + 0.56, true)
        for (const dir of [-1, 1]) {
          box(edge, mid, clearance - 0.18, z + dir * (d / 2 + 0.09), width, 0.19, 0.44, true)
          box(slate, mid, clearance - 0.015, z + dir * (d / 2 + 0.34), width, 0.093, 0.12)
        }
        for (const dz of [-3.4, 0, 3.4]) {
          box(steel, mid, 3.65, z + dz, 2.35, 0.06, 0.35)
          box('#fff6c6', mid, 3.602, z + dz, 2.23, 0.04, 0.276)
        }
        sideDoors(mid, z + d / 2, width, 0, -1)
        lamps.push([mid, z])
      }
    }
    for (const side of [-1, 1])
      for (const end of [false, true]) {
        const len = end ? d : w,
          depth = end ? w : d
        const count = Math.round(len / (tower ? 2.3 : 4.27)),
          pitch = len / count
        const px = (u: number, v: number) => x + (end ? side * (depth / 2 + v) : u)
        const pz = (u: number, v: number) => z + (end ? u : side * (depth / 2 + v))
        const strip = (m: Finish, u: number, y: number, v: number, l: number, H: number, t: number) =>
          box(m, px(u, v), y, pz(u, v), end ? t : l, H, end ? l : t)
        if (!tower) {
          strip(limestone, 0, h - 0.8, 0.16, len, 0.15, 0.35)
          strip(slate, 0, h - 0.43, 0.07, len, 0.51, 0.17)
        }
        const base = !end && side < 0 && z - d / 2 === southCourt.back ? southCourt.height : 0
        if (base) strip(stone, 0, base + 0.4, 0.31, len, 0.8, 0.14)
        const open = (v: number) =>
          passage && !end && Math.abs(x + v) > passage.inner + 0.01 && Math.abs(x + v) < passage.outer - 0.01
        // The inner return beside the south stair is solid. The outer wall has windows.
        if (z > 0 && end && Math.abs(x) + w / 2 === southPassage.inner && side === Math.sign(x)) {
          clad(px(0, 0.1), z, 0.22, d, h - 0.9)
          strip(stone, 0, 0.59, 0.24, d, 1.18, 0.15)
          continue
        }
        for (let j = 0; j <= count; j++) {
          const u = j * pitch - len / 2
          const width = j === 0 || j === count ? 0.7 : tower ? 0.78 : 0.93
          const top = tower ? h + 3.46 * (1 - (Math.abs(u) * 2) / len) : h - 0.74
          if (open(u)) {
            strip(tile, u, (top + clearance) / 2, 0.12, width, top - clearance, 0.47)
          } else {
            clad(px(u, 0.12), pz(u, 0.12), end ? 0.47 : width, end ? width : 0.47, top)
            strip(stone, u, 0.46, 0.35, width, 0.92, 0.13)
          }
          if (j === count) continue
          const center = u + pitch / 2
          for (let f = open(center) ? 1 : 0; f < floors; f++) {
            const y = base + (2.24 + f * 3.84) * (1 - base / (floors * 3.84))
            const width = pitch - (tower ? 1.15 : 1.19)
            const faceAngle=end?side*Math.PI/2:side>0?0:Math.PI
            if(setback) sectionAt(part,'CastSpandrel',px(center,.035),y-1.49,pz(center,.035),faceAngle,pitch-(tower?.76:.92),.73,.86)
            strip(steel, center, y, 0.047-setback, width, 2.04, 0.112)
            strip(glass, center, y, 0.112-setback, width - 0.15, 1.91, 0.033)
            strip(steel, center, y + 0.56, 0.151-setback, width, 0.074, 0.05)
            strip(steel, center, y - 0.69, 0.151-setback, width, 0.051, 0.05)
            if (!tower)
              for (const mullion of [-0.28, 0, 0.28])
                strip(steel, center + mullion * width, y, 0.149-setback, mullion === 0 ? 0.12 : 0.052, 2, 0.056)
            const inside = z < 0 && (tower || (end ? side * x < 0 : side * (z + 105) < 0))
            const angle = end ? side * Math.PI / 2 : side > 0 ? 0 : Math.PI
            if (!inside || !place('Bay', px(center, 0), y, pz(center, 0), angle, width / 3)) {
              strip(edge, center, y - 1.055, 0.18, width + 0.19, 0.105, 0.35)
              strip(limestone, center, y + 1.071, 0.15, width + .16, .13, .29)
              for(const t of [-1,1])strip('#b9b6a9',center+t*(width/2+.017),y,.1,.065,2.09,.20)
            }
          }
        }
      }
    if (tower) towerRoof(x, z, h, w, d)
    else roof(x, h, z, w + 1.64, d + 1.64, Math.min(w, d) * 0.154)
  }
  const rail = new T.MeshStandardMaterial({ color: '#f3f3e9', metalness: 0.44, roughness: 0.26 })
  // The stairs face the dorms (+Z), with the upper landing on the court side.
  // Each enclosed link has four bays, with daylight visible below the first beam.
  function stairBridge(side: number) {
    const { inner, outer, z, d, steps, tread, width } = southPassage
    const x = (side * (inner + outer)) / 2,
      span = outer - inner
    const landing = southCourt.height,
      mouth = southMouth,
      run = tread * steps,
      start = southFoot
    const clear = landing + 3.56,
      top = 16.76
    const granite = '#c9c6bf',
      trim = '#ded9cb'
    const opening = 5.9
    box('#b3afa3', x, (top + clear) / 2, z, span, top - clear, d, true)
    box(trim, x, clear + 0.09, z, span, 0.18, d + 0.54)
    box(trim, x, top, z, span, 0.35, d + 0.76)
    box('#485969', x, top + 0.22, z, span, 0.09, d + 0.65)
    for (const dir of [-1, 1]) {
      const face = z + (dir * d) / 2
      for (const y of [clear + 0.36, top - 0.33]) {
        box(limestone, x, y, face, span, 0.37, 0.55)
        box(trim, x, y + 0.19, face, span, 0.11, 0.88)
      }
      for (let i = 0; i < 4; i++) {
        const cx = x + (i - 1.5) * 1.65
        for (let f = 0; f < 3; f++) {
          const y = clear + 2.05 + f * 3.19
          box(steel, cx, y, face + dir * 0.055, 1.29, 1.89, 0.13)
          box(glass, cx, y, face + dir * 0.13, 1.16, 1.76, 0.031)
          box(steel, cx, y, face + dir * 0.16, 0.062, 1.83, 0.062)
          box(steel, cx, y + 0.54, face + dir * 0.16, 1.26, 0.07, 0.062)
          box(edge, cx, y - 0.97, face + dir * 0.14, 1.33, 0.105, 0.32)
        }
      }
      for (const u of [-1.65, 0, 1.65])
        box('#dca877', x + u, (clear + top) / 2, face + dir * 0.16, 0.49, top - clear - 0.78, 0.4)
      box(limestone, x, clear - 0.13, face, opening, 0.26, 0.49, true)
    }
    for (const dz of [-2.8, 0, 2.8]) {
      box(trim, x, clear - 0.085, z + dz, opening, 0.17, 0.32)
      part(new T.CylinderGeometry(0.145, 0.145, 0.05, 12), '#fff6c6', x, clear - 0.19, z + dz)
    }
    lamps.push([x, z])
    // A single uninterrupted walkable surface from the last riser to the inner court.
    box(stone, x, landing / 2, z, opening, landing, d, true)
    ground(grey, x, z, opening, d, landing + 0.012)
    sideDoors(x, mouth, opening, landing, -1)
    for (let i = 0; i < steps; i++) {
      const y = (landing * (i + 1)) / steps,
        cz = start - (i + 0.5) * tread
      box(granite, x, y / 2, cz, width, y, tread, true)
      box('#d1cec5', x, y - 0.019, cz + 0.026, width + 0.045, 0.038, tread)
      for (const dz of [0.132, 0.095]) box('#898884', x, y + 0.003, cz + dz, width - 0.13, 0.006, 0.014)
    }
    for (const j of [-1, 1]) {
      const px = x + (j * (span + opening)) / 4,
        pw = (span - opening) / 2
      clad(px, z, pw, d, clear)
      block(px, z, pw, d, clear)
      for (const dir of [-1, 1]) {
        clad(x + j * (span / 2 - 0.73), z + dir * (d / 2 + 0.12), 1.46, 0.29, top - 0.48)
        box(stone, px, 0.57, z + dir * (d / 2 + 0.16), pw, 1.14, 0.33)
      }
      box(stone, x + (j * opening) / 2, landing + 0.19, z, 0.08, 0.38, d)
      const rx = x + j * (width / 2 - 0.12)
      const railPoint = (t: number, dy = 0) => [rx, 1.025 + landing * t + dy, start - run * t]
      for (const dy of [0, -0.16, -0.83])
        beam(railPoint(0, dy), railPoint(1, dy), dy === 0 ? 0.068 : 0.036, rail)
      for (let i = 0; i <= steps * 2; i++) {
        const t = i / (steps * 2)
        box(rail, rx, landing * t + 0.5, start - run * t, i % 8 === 0 ? 0.058 : 0.027, 1.04, 0.036)
      }
      // Flush return at the foot and short guard rail across the top of the side bed.
      beam([rx, 1.025, start + 0.27], railPoint(0), 0.068, rail)
      beam([rx, 1.025, start + 0.27], [rx, 0.92, start + 0.38], 0.068, rail)
      box(rail, rx, 0.46, start + 0.38, 0.067, 0.94, 0.067)
      block(rx, start - run / 2 + 0.18, 0.095, run + 0.5, landing + 1.04)
      const ledge = x + (j * (width + span)) / 4,
        gap = (span - width) / 2
      box(stone, ledge, landing / 2, mouth + 0.1, gap, landing, 0.2, true)
      box(rail, ledge, landing + 1.025, mouth + 0.24, gap + 0.23, 0.065, 0.065)
      for (let i = 0; i < 11; i++)
        box(rail, rx + j * i * 0.18, landing + 0.5, mouth + 0.24, 0.034, 1.04, 0.034)
      box(slate, ledge, 0.165, start - run / 2, gap, 0.33, run, true)
      box('#514b3c', ledge, 0.34, start - run / 2, gap - 0.17, 0.034, run - 0.24)
      box(stone, ledge, 0.22, start + 0.45, 1.25, 0.44, 0.42, true)
      box(edge, ledge, 0.45, start + 0.45, 1.64, 0.13, 0.56, true)
      for (let i = 0; i < 9; i++) {
        const bx = ledge + Math.sin(i * 4) * 0.52,
          bz = mouth + 0.52 + i * 0.33
        const h = 1.25 + 0.87 * Math.sin(i * 2.18)
        beam([bx, 0.31, bz], [bx + 0.08, 0.31 + h, bz], 0.026, '#88934a')
        for (let k = 0; k < 8; k++) {
          const a = k * 2.4 + i
          const leaf = new T.OctahedronGeometry(1).scale(0.049, 0.023, 0.23).rotateX(-0.32).rotateY(a)
          part(
            leaf,
            k % 2 ? '#819345' : '#537438',
            bx + 0.06 + Math.sin(a) * 0.18,
            0.34 + h - k * 0.096,
            bz + Math.cos(a) * 0.18,
          )
        }
      }
      if (j === -side)
        for (let i = 0; i < 3; i++)
          part(
            new T.DodecahedronGeometry(0.47 - i * 0.089).scale(0.82, 1.68, 0.88).rotateZ(0.21 - i * 0.31),
            stone,
            ledge + i * 0.21,
            0.88 - 0.13 * i,
            start - 2.1 + i * 0.48,
          )
    }
  }
  function entry(x: number, z: number, side: number) {
    const along = side === 0
    const strip = (
      m: Finish,
      y: number,
      v: number,
      w: number,
      h: number,
      d: number,
      solid = false,
      off = 0,
    ) =>
      box(m, x + (along ? off : side * v), y, z + (along ? v : off), along ? w : d, h, along ? d : w, solid)
    for (let k = 0; k < 3; k++)
      strip(edge, 0.073 * (k + 1), 1.98 - 0.42 * k, 5.4, 0.146 * (k + 1), 0.43, true)
    strip(edge, 0.219, 0.42, 5.4, 0.438, 1.04, true)
    strip(steel, 2.21, 0.42, 3.52, 3.62, 0.38, true)
    for (const f of [-1, 1]) {
      strip(glass, 2.22, 0.63, 1.5, 3.38, 0.05, false, 0.82 * f)
      strip(limestone, 1.76, 0.69, 0.055, 0.52, 0.07, false, 0.19 * f)
    }
    strip(slate, 4.17, 1.14, 5.65, 0.22, 2.91, true)
    strip(stone, 4.29, 1.14, 5.78, 0.07, 3)
  }
  function gateway() {
    // Side ramp and shallow, flat roof encasing the existing walkable central steps.
    box(limestone, 0, 5.08, -120.94, 21.4, 0.53, 3.95, true)
    box('#bfb6a7', 0, 5.49, -120.94, 21.6, 0.32, 4.1)
    for (const s of [-1, 1]) {
      clad(s * 8.98, -120.92, 1.65, 3.3, 4.82)
      block(s * 8.98, -120.92, 1.65, 3.3, 4.82)
      entry(s * 51.98, -99, -s)
      entry(s * 51.98, -114, -s)
    }
    // Ramp along west cheek, ascending toward the landing.
    for (let i = 0; i < 17; i++) {
      const y = (i + 1) * 0.06
      box(edge, -6.47, y / 2, -110.52 - i * 0.604, 1.96, y, 0.612, true)
    }
    box(edge, -6.24, 0.51, -121.51, 2.48, 1.02, 2.04, true)
    for (const x of [-7.43, -5.52]) {
      for (let j = 0; j <= 24; j++) box(slate, x, 0.47 + j / 24, -110.3 - j * 0.42, 0.041, 0.94, 0.041)
      for (const y of [0.22, 0.97]) beam([x, y, -110.3], [x, y + 1, -120.38], 0.062, slate)
      block(x, -115.31, 0.065, 10.22, 1.96)
    }
  }
  function greenery(x: number, z: number, w: number, d: number, y: number, autumn = false) {
    box('#45392f', x, y + 0.08, z, w, 0.16, d)
    const count = Math.ceil(w * d * 1.75)
    for (let i = 0; i < count; i++) {
      const u = (((i * 0.61803) % 1) - 0.5) * (w - 0.42),
        v = (((i * 0.4142) % 1) - 0.5) * (d - 0.44)
      if (Math.hypot(u, v) < 1.12) continue
      const g = new T.IcosahedronGeometry(0.36 + 0.08 * Math.sin(i * 3.45), 1).scale(1.28, 0.83, 1.23)
      part(
        g,
        autumn ? (i % 2 ? '#73392f' : '#66322a') : i % 2 ? '#607331' : '#485c30',
        x + u,
        y + 0.24,
        z + v,
      )
    }
  }
  function monument() {
    const { x, z, radius } = statue
    part(new T.CylinderGeometry(radius - 0.14, radius, 0.21, 64), edge, x, 0.108, z)
    part(new T.CylinderGeometry(radius - 0.31, radius - 0.25, 0.46, 64), '#562d22', x, 0.39, z)
    for (let i = 0; i < 155; i++) {
      const a = i * 2.4,
        r = Math.sqrt((i + 0.5) / 155) * 2.66
      const g = new T.IcosahedronGeometry(0.308 + 0.033 * Math.sin(19 * i), 1).scale(1, 0.72, 1)
      part(
        g,
        ['#602f22', '#813d2a', '#713822', '#773223'][i % 4],
        x + Math.cos(a) * r,
        0.51,
        z + Math.sin(a) * r,
      )
    }
    for (let i = 0; i < 130; i++) {
      const a = i * 2.4,
        r = 2.77 + 0.12 * Math.sin(i)
      part(
        new T.IcosahedronGeometry(0.19, 1).scale(1, 1.46, 1),
        i % 2 ? '#662620' : '#572b24',
        x + r * Math.cos(a),
        0.41,
        z + r * Math.sin(a),
      )
    }
    for (let i = -6; i <= 6; i++) {
      const u = i * 0.44
      block(x + u, z, 0.45, 2 * Math.sqrt(2.89 ** 2 - u ** 2), 0.68)
    }
    block(x, z, 1.64, 1.12, 3.95)
    if (!place('Figure', x, 0, z)) carveStatue(part)
  }
  function pine(x: number, z: number, h: number) {
    roots.push({ x, z, y: 0 })
    if(placePine(x,0,z,h)){block(x,z,.26,.26,h*.74);return}
    box('#584333', x, h * 0.37, z, 0.26, h * 0.74, 0.26, true)
    for (let i = 0; i < 13; i++) {
      const r = h * (0.168 - i * 0.01)
      const g = new T.ConeGeometry(r, h * 0.28, 13).rotateY(i * 2.7)
      const p = g.getAttribute('position')
      for (let j = 0; j < p.count; j++) {
        const k = 1 + 0.17 * Math.sin(i + j * 8.41)
        p.setXYZ(j, k * p.getX(j), p.getY(j) + 0.11 * Math.cos(j * 4 + i), k * p.getZ(j))
      }
      g.normalizeNormals()
      part(g, i % 2 ? '#294c3d' : '#375e46', x, h * (0.29 + i * 0.05), z)
    }
  }
  function court(south = false) {
    const basins = south ? southPools : pools
    const trees = south ? southTrees : courtTrees
    const cz = south ? (southCourt.front + southCourt.back) / 2 : -105.7
    const depth = south ? southCourt.back - southCourt.front - 0.5 : 32
    const pineZ = south ? 119 : -111
    const lampZ = south ? 105.8 : -97.8
    const wave = paint(512, 128, (c) => {
      for (let i = 0; i < 1300; i++) {
        c.fillStyle = i % 3 ? '#456977' : '#688490'
        c.fillRect((i * 51.31) % 512, (i * 77.65) % 128, 6 + (i % 25), 1)
      }
    })
    wave.colorSpace = T.NoColorSpace
    const water = new T.MeshStandardMaterial({
      color: '#36555d',
      bumpMap: wave,
      bumpScale: 0.032,
      metalness: 0.27,
      roughness: 0.15,
    })
    attachPools(water, basins)
    const rock = '#252e33'
    ground(grey, 0, cz, 104, depth, 0.018)
    for (let i = -8; i <= 8; i++) {
      box(edge, i * 6, 0.027, cz, 0.27, 0.013, depth)
    }
    for (let j = 0; j < (south ? 7 : 6); j++) box(edge, 0, 0.027, south ? southCourt.front + 1 + j * 6.1 : -91 - j * 6, 103, 0.013, 0.24)
    for (const { side: s, x, z, bridge } of basins) {
      for (const [u, v] of [...trees, [10, pineZ]]) {
        box(slate, u * s, 0.18, v, 4.6, 0.36, 3.25, true)
        box(edge, u * s, 0.362, v, 4.68, 0.13, 3.33)
        greenery(u * s, v, 4.26, 2.97, 0.435, true)
      }
      pine(10 * s, pineZ, 6.5)
      // Two basalt-lined channels open into the wider end basin at the stone crossing.
      box(rock, x, 0.12, z, 32, 0.21, 4.7)
      box(water, x, 0.229, z, 31.75, 0.055, 4.49)
      for (const dz of [-2.31, 2.31]) box(rock, x, 0.17, z + dz, 32, 0.34, 0.2)
      for (const t of [-1, 1]) box(rock, x + t * 15.93, 0.17, z, 0.2, 0.34, 4.7)
      // Round the rill towards the crossing, continuing the line of fountain jets.
      const bend = (u: number) => 0.72 * (Math.tanh((u - 30) * 0.67) + 1)
      for (const [height, base, width, finish] of [
        [0.34, 0.01, 0.56, rock],
        [0.052, 0.35, 0.43, edge],
      ] as const) {
        // Sweep paired edges instead of triangulating a long, nearly collinear
        // outline. Local UVs stay regular even on the straight part of the rill.
        const length = Math.abs(bridge) - 14.08
        const strip = new T.BoxGeometry(length, height, width, 80)
        const positions = strip.attributes.position
        for (let i = 0; i < positions.count; i++) {
          const u = 13 + length / 2 + s * positions.getX(i)
          positions.setZ(i, positions.getZ(i) + bend(u))
        }
        strip.computeVertexNormals()
        part(strip, finish, s * (13 + length / 2), base + height / 2, z)
      }
      for (let k = 0; k < 12; k++)
        part(
          new T.CylinderGeometry(0.032, 0.052, 0.108, 8),
          slate,
          s * (14.4 + k * 1.62),
          0.45,
          z + bend(14.4 + k * 1.62),
        )
      const crossing = Math.abs(bridge)
      block(s * (13 + crossing - 1.22) / 2, z, crossing - 1.22 - 13, 4.72, 0.36)
      block(s * (45 + crossing + 1.22) / 2, z, 45 - crossing - 1.22, 4.72, 0.36)
      // Graduated treads stay below the player's 22 cm step limit.
      const deck = place('Bridge', bridge, 0, z)
      for (let k = -7; k <= 7; k++) {
        const h = 0.15 + 0.46 * Math.cos((Math.PI * k) / 14)
        if (deck) block(bridge, z + k * 0.49, 2.45, 0.472, h)
        else box(limestone, bridge, h / 2, z + k * 0.49, 2.45, h, 0.472, true)
      }
      if (!place('Rock', s * 40.2, 0.24, z, s === 1 ? 0 : Math.PI)) {
        for (let k = 0; k < 3; k++) {
          const height = 0.91 + 0.41 * k
          const g = new T.IcosahedronGeometry(1, 2)
          const pos = g.getAttribute('position')
          for (let j = 0; j < pos.count; j++) {
            const u = pos.getX(j),
              v = pos.getY(j),
              w = pos.getZ(j)
            const rough = 1 + 0.15 * Math.sin(u * 7 + v * 6 + k) * Math.cos(w * 12)
            pos.setXYZ(j, u * 0.36 * rough * (1 - 0.32 * v), v * height * 0.52, w * 0.41 * rough)
          }
          g.computeVertexNormals()
          g.rotateZ(0.16 - 0.12 * k)
          part(g, edge, (39 + k * 1.26) * s, 0.245 + height * 0.49, z - 0.7 + 0.5 * k)
        }
      }
      for (const dz of [-3.32, 3.32]) {
        box('#6f736f', s * 23, 0.05, z + dz, 20, 0.04, 1.66)
        for (let k = 0; k < 35; k++) {
          box(edge, s * (13.34 + 0.57 * k), 0.074, z + dz, 0.36, 0.03, 1.57)
          for (let j = 0; j < 8; j++) {
            part(
              new T.IcosahedronGeometry(0.085, 0).scale(1, 0.36, 1.3),
              j % 3 ? limestone : slate,
              s * (13.61 + 0.57 * k),
              0.076,
              z + dz - 0.68 + 0.19 * j,
            )
          }
        }
      }
      for (const u of [12.4, south ? 30 : 32, 45.5]) {
        const a = u * s
        box(steel, a, 1.86, lampZ, 0.16, 3.72, 0.16, true)
        part(new T.CylinderGeometry(0.34, 0.47, 0.143, 18), slate, a, 3.78, lampZ)
        part(new T.CylinderGeometry(0.42, 0.32, 0.067, 18), '#fff6c6', a, 3.68, lampZ)
        lamps.push([a, lampZ])
      }
    }
  }
  const pattern = paint(128, 512, (c) => {
    c.fillStyle = '#454c53'
    c.fillRect(0, 0, 128, 512)
    c.fillStyle = '#e6e2cc'
    for (const s of [-1, 1]) {
      c.save()
      c.translate(64, 0)
      c.scale(s, 1)
      for (let j = 0; j < 14; j++) {
        const y = 509 - j * 31
        c.beginPath()
        c.moveTo(6, y)
        c.bezierCurveTo(49, y - 25, 39, y - 58, 60, y - 73)
        c.bezierCurveTo(42, y - 25, 62, y - 33, 6, y + 12)
        c.fill()
      }
      c.restore()
    }
  })
  const decoration = new T.MeshStandardMaterial({ map: pattern })
  function lantern(x: number, z: number) {
    box(slate, x, 0.61, z, 0.69, 1.22, 0.69, true)
    box(stone, x, 1.23, z, 0.8, 0.095, 0.8)
    box(decoration, x, 3.23, z, 0.495, 3.98, 0.495, true)
    box(steel, x, 5.29, z, 0.55, 0.19, 0.55)
    part(new T.CylinderGeometry(1.05, 0.38, 0.82, 4).rotateY(Math.PI / 4), slate, x, 5.8, z)
    box('#fff6c6', x, 5.38, z, 0.58, 0.11, 0.58)
    box(steel, x, 6.23, z, 1.54, 0.085, 1.54)
    for (const sign of [-1, 1])
      for (let j = 0; j < 4; j++) {
        const y = 5.52 + j * 0.177,
          v = sign * (0.35 + j * 0.102)
        for (let k = -2; k <= 2; k++) {
          const offset = k * (0.13 + j * 0.061)
          box('#c5b787', x + v, y, z + offset, 0.034, 0.052, 0.046)
          box('#c5b787', x + offset, y, z + v, 0.046, 0.052, 0.034)
        }
      }
    lamps.push([x, z])
  }
  function avenue(sign: number) {
    for (const x of [-36, 36]) ground(grey, x, sign * 50, 53, 32, 0.015)
    for (const { x, z, length, width, angle } of yellowPaths) {
      if (Math.sign(z) !== sign) continue
      const y = angle ? 0.032 + Math.sign(angle) * 0.005 : 0.047
      // Only draw the two kerbs. A second full plane under the bricks shimmered from above.
      for (const side of [-1, 1]) {
        const offset = side * (width / 2 + 0.11)
        ground(slate, x + Math.sin(angle) * offset, z + Math.cos(angle) * offset, length, 0.22, y, angle)
      }
      ground(pavers, x, z, length, width, y, angle)
    }
    if (sign > 0) return
    for (const s of [-1, 1]) {
      for (const n of [0, 1, 2]) {
        const u = [18.7, 36, 55][n] * s
        lantern(u, -53.35)
      }
      for (const i of [-1, 1]) {
        pine(30 * s, -50 + 8.7 * i, 7.7)
        pine(50 * s, -50 + 10.5 * i, 9.2)
      }
      // Slim equipment pole seen next to the pierced lantern.
      const post = 18.7 * s
      const z = -52.56
      part(new T.CylinderGeometry(0.045, 0.082, 4.44, 12), limestone, post, 2.22, z)
      block(post, z, 0.15, 0.15, 4.5)
      box(limestone, post, 4.42, z + 0.28, 0.079, 0.068, 0.62)
      part(new T.CylinderGeometry(0.13, 0.2, 0.21, 12), edge, post, 4.26, z + 0.53)
      part(new T.SphereGeometry(0.188, 12, 8), steel, post, 4.116, z + 0.53)
      box('#24556a', post - s * 0.086, 3.57, z, 0.04, 0.18, 0.62)
      box(edge, post - s * 0.14, 2.76, z, 0.23, 0.6, 0.47)
    }
  }
  function gateLights(sign: number) {
    const z = sign * mainGate.lampZ
    for (const s of [-1, 1]) {
      // Retain a forecourt light, but keep its base behind the curb.
      const x = s * mainGate.lampX
      lamps.push([x,z])
      part(new T.CylinderGeometry(0.096, 0.17, 7.3, 12), '#c19239', x, 3.65, z)
      block(x, z, 0.28, 0.28, 7.4)
      for (let k = 0; k < 7; k++) {
        const a = (k * 6.283) / 7,
          dx = Math.cos(a),
          dz = Math.sin(a)
        beam([x, 6.1, z], [x + dx, 7.56, z + dz], 0.087, '#d39e41')
        part(
          new T.SphereGeometry(1, 8, 6).scale(0.16, 0.42, 0.16).rotateZ(-0.72).rotateY(-a),
          '#fff6c6',
          x + dx,
          7.6,
          z + dz,
        )
      }
      // The flower boxes flank the inner approach, beyond the rear piers.
      for (let j = 0; j < mainGate.planterCount; j++) {
        const px = s * mainGate.planterX, pz = sign * (mainGate.planterZ + mainGate.planterStride * j)
        box('#a74b23', px, 0.24, pz, 0.68, 0.48, 1.25, true)
        for (let k = -2; k <= 2; k++)
          part(new T.IcosahedronGeometry(0.22, 1), '#b93828', px, 0.52, pz + k * 0.245)
      }
    }
  }
  function gardenWalk() {
    for (const center of [-120, -98]) {
      ground(grey, 71, center, 8.4, 19.5, 0.022)
      for (const s of [-1, 1]) {
        box(steel, 71 + s * 2.5, 3.58, center, 0.24, 0.36, 18)
        for (let j = -2; j <= 2; j++) {
          box(limestone, 71 + s * 2.5, 1.78, center + j * 4.4, 0.41, 3.56, 0.41, true)
          box(stone, 71 + s * 2.5, 0.35, center + j * 4.4, 0.54, 0.7, 0.54)
        }
      }
      for (let j = -17; j <= 17; j++) box('#96613b', 71, 3.86, center + j * 0.52, 6.6, 0.21, 0.15)
      block(71, center, 6.6, 18.1, 4, 3.39)
    }
    for (const x of [91, 108])
      for (const z of [-124, -115]) {
        box(edge, x, 0.19, z, 14.1, 0.38, 7, true)
        box('#654632', x, 0.39, z, 13.6, 0.11, 6.51)
        for (let j = -3; j <= 3; j++)
          box(j % 2 ? '#647e33' : '#899648', x + j * 1.84, 0.53, z, 1.32, 0.23, 6.2)
      }
  }
  return { hall, glazedDoor, stairBridge, gateway, monument, court, avenue, gateLights, glass, tile, pavers, grey, gardenWalk }
}
