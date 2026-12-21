import * as T from 'three'
import { fieldEdge, fieldLinks, flagCourt, groundLevel, spineRoad } from './layout.ts'

type Finish = string | T.Material
type Tools = {
  part(g: T.BufferGeometry, m: Finish, x: number, y: number, z: number): void
  box(m: Finish, x: number, y: number, z: number, w: number, h: number, d: number, solid?: boolean): void
  block(x: number, z: number, w: number, d: number, top: number, bottom?: number): void
  section(name: string): void
  paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): T.CanvasTexture
  grain: T.Texture
}

// Longitudinal distances increase westward, from the asphalt to the athletics apron.
export function buildSiteworks({ part, box, block, section, paint, grain }: Tools) {
  const limestone = (color: string) => new T.MeshStandardMaterial({
    color, bumpMap: grain, bumpScale: 0.006, roughness: 0.72,
  })
  const white = limestone('#edeae1'), edge = limestone('#d7d5d0'), shadow = limestone('#a6a6a4')
  const enamel = new T.MeshStandardMaterial({ color: '#fbfaf3', metalness: 0.23, roughness: 0.28 })
  const metal = new T.MeshStandardMaterial({ color: '#c9d0d1', metalness: 0.78, roughness: 0.25 })
  const brass = new T.MeshStandardMaterial({ color: '#daa65a', metalness: 0.69, roughness: 0.32 })
  const V = T.Vector3
  const up = new V(0, 1, 0)
  function rod(m: Finish, a: T.Vector3, b: T.Vector3, r: number, end = r, n = 10) {
    const axis = b.clone().sub(a)
    const g = new T.CylinderGeometry(end, r, axis.length(), n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, axis.normalize()))
    part(g, m, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  }
  function plate(x: number, y: number, z: number, size: number) {
    part(new T.CylinderGeometry(size, size * 1.07, 0.026, 20), metal, x, y + 0.013, z)
    for (let i = 0; i < 4; i++) {
      const a = 0.7854 + i * Math.PI / 2
      part(new T.CylinderGeometry(0.011, 0.011, 0.015, 6), metal,
        x + Math.cos(a) * size * 0.8, y + 0.031, z + Math.sin(a) * size * 0.8)
    }
  }
  for (const link of fieldLinks) {
    section(link.name)
    const { z, width, steps, rise, tread, start, level } = link
    const street = -spineRoad.x + spineRoad.width / 2
    const base = groundLevel(-street, z)
    const top = base + steps * rise
    const crest = start + steps * tread
    const end = level ? 89.3 : crest
    const runOut = end - steps * tread
    // A tiled wearing course over a continuous concrete bed, with matching collision tops.
    function deck(a: number, b: number, y: number, bottom: number) {
      const mid = -(a + b) / 2, length = b - a, n = Math.ceil(length / 0.95)
      box(shadow, mid, (y - 0.055 + bottom) / 2, z, length, y - 0.055 - bottom, width)
      for (let i = 0; i < n; i++) {
        const x = -a - (i + 0.5) * length / n
        for (let k = -2; k <= 2; k++)
          box((k + i) % 4 ? white : edge, x, y - 0.03, z + k * width / 5,
            length / n - 0.007, 0.06, width / 5 - 0.007)
      }
      block(mid, z, length, width, y, bottom)
    }
    deck(street, start, base + 0.024, base - 0.15)
    if (level) deck(crest, runOut, top, -0.1)
    deck(end, -fieldEdge, 0.03, level ? -0.13 : base-0.13)
    // Rounded projecting nose, dark anti-slip inserts and independent stone joints.
    const profile = new T.Shape()
    profile.moveTo(-tread, 0)
    profile.lineTo(0.01, 0)
    profile.quadraticCurveTo(0.028, 0, 0.028, -0.018)
    profile.lineTo(0.028, -0.048)
    profile.lineTo(0.016, -0.061)
    profile.lineTo(-tread, -0.061)
    profile.closePath()
    const cap = new T.ExtrudeGeometry(profile, { depth: width / 5 - 0.005, bevelEnabled: false, curveSegments: 3 })
    for (const dir of level ? [1, -1] : [1]) {
      for (let i = 0; i < steps; i++) {
        const u = (dir > 0 ? start : end) + dir * i * tread
        const x = -u - dir * tread / 2, y = base + (i + 1) * rise
        const bottom = level ? y-.33 : base-.13
        box(edge,x,(bottom+y-.058)/2,z,tread,y-.058-bottom,width)
        for (let j = -2; j <= 2; j++) {
          const g = cap.clone()
          if (dir < 0) g.rotateY(Math.PI)
          part(g, (i + j) % 5 ? white : edge, -u, y, z + (j - dir / 2) * width / 5 + dir * 0.0025)
        }
        for (const inset of [0.047, 0.078])
          box('#767876', -u - dir * inset, y + 0.001, z, 0.014, 0.003, width - 0.54)
        block(x, z, tread, width, y, bottom)
      }
    }
    // Drain between asphalt and first riser.
    box('#414951', -start + 0.5, base + 0.026, z, 0.17, 0.007, width - 0.13)
    for (let i = -47; i <= 47; i++)
      box(metal, -start + 0.5, base + 0.031, z + i * 0.055, 0.17, 0.01, 0.016)
    for (const side of [-1, 1]) {
      const rz = z + side * (width / 2 - 0.17)
      const run: [number, number][] = [[start - 0.85, base + 0.024], [start, base + rise * 0.5],
        [crest, top + rise * 0.5]]
      if (level) run.push([runOut, top + rise * 0.5], [end, rise * 0.5])
      run.push([end + 0.85, 0.03])
      // Interpolate hardware along the rail, seat each foot on its actual tread.
      function stepY(u: number) {
        if (u < start) return base + 0.024
        if (u >= end) return 0.03
        const dist = level ? Math.min(u - start, end - u) : u - start
        return base + rise * Math.min(steps, Math.floor(dist / tread) + 1)
      }
      for (let k = 1; k < run.length; k++) {
        const [a, ya] = run[k - 1], [b, yb] = run[k]
        const rail = (u: number, h: number) => new V(-u, h + ya + (yb - ya) * (u - a) / (b - a), rz)
        for (const high of [0.18, 0.69, 0.98]) {
          const r = high === 0.98 ? 0.038 : 0.022
          rod(enamel, rail(a, high), rail(b, high), r, r, 14)
          part(new T.SphereGeometry(r, 12, 8), enamel, -b, yb + high, rz)
        }
        block(-(a + b) / 2, rz, b - a, 0.105, Math.max(ya, yb) + 1.02, Math.min(ya, yb) - 0.12)
        const panels = Math.ceil((b - a) / 1.48)
        for (let i = 0; i < panels; i++) {
          const u = a + (b - a) * i / panels
          const foot = stepY(u)
          rod(enamel, new V(-u, foot, rz), rail(u, 0.986), 0.038)
          plate(-u, foot, rz, 0.091)
          rod(metal, rail(u, 0.84), rail(u, 0.88), 0.041)
          const bars = Math.ceil((b - a) / panels / 0.147)
          for (let j = 1; j < bars; j++) {
            const v = u + j * (b - a) / panels / bars
            rod(enamel, rail(v, 0.18), rail(v, 0.69), 0.013, 0.013, 6)
          }
        }
      }
      for (const dir of [-1, 1]) {
        const [u, y] = dir < 0 ? run[0] : run[run.length - 1]
        if (dir > 0) {
          plate(-u, y, rz, 0.091)
          rod(enamel, new V(-u, y, rz), new V(-u, y + 0.98, rz), 0.038)
        }
        const loop = Array.from({ length: 13 }, (_, i) =>
          new V(-u - dir * Math.sin(i * Math.PI / 12) * 0.145, y + 0.835 + Math.cos(i * Math.PI / 12) * 0.145, rz))
        part(new T.TubeGeometry(new T.CatmullRomCurve3(loop), 16, 0.035, 10), enamel, 0, 0, 0)
      }
    }
  }

  const { x, z, w, d, name } = flagCourt
  section(name)
  const granite = limestone('#80483e'), border = limestone('#474745')
  for (let i = 0; i < 4; i++) {
    const h = 0.16 * (i + 1), width = w - i * 0.72, depth = d - i * 0.72
    box(i === 3 ? granite : shadow, x, h - 0.113, z, width - 0.06, 0.116, depth - 0.06)
    box(i === 3 ? granite : edge, x, h - 0.03, z, width, 0.06, depth)
    block(x, z, width, depth, h)
    for (const s of [-1, 1]) {
      box(border, x + s * (width / 2 - 0.078), h + 0.001, z, 0.036, 0.004, depth - 0.12)
      box(border, x, h + 0.001, z + s * (depth / 2 - 0.078), width - 0.18, 0.004, 0.036)
    }
  }
  for (let i = -2; i <= 2; i++) for (let j = -5; j <= 5; j++)
    box(granite, x + i * 0.78, 0.646, z + j * 0.79, 0.775, 0.012, 0.785)
  // Side rails and open front steps facing the track.
  for (const side of [-1, 1]) {
    const pz = z + side * 4.26
    for (let k = -2; k <= 2; k++) {
      const px = x + k * 0.9
      plate(px, 0.65, pz, 0.1)
      rod(metal, new V(px, 0.65, pz), new V(px, 1.59, pz), 0.034)
      part(new T.SphereGeometry(0.055, 12, 8), brass, px, 1.6, pz)
    }
    for (const h of [0.84, 1.12, 1.55])
      rod(metal, new V(x - 1.8, h, pz), new V(x + 1.8, h, pz), h > 1.5 ? 0.04 : 0.018)
    block(x, pz, 3.68, 0.1, 1.62, 0.64)
  }
  const pole = (h: number, dz = 0) => new V(x, h, z + dz)
  box(border, x, 0.71, z, 1.43, 0.12, 1.43)
  box(granite, x, 0.96, z, 1.24, 0.4, 1.24)
  box(border, x, 1.187, z, 1.33, 0.06, 1.33)
  block(x, z, 1.42, 1.42, 1.22)
  rod(metal, pole(1.21), pole(14.76), 0.146, 0.064, 24)
  block(x, z, 0.26, 0.26, 14.94, 1.2)
  for (const [h, r, len] of [[1.22, 0.32, 0.08], [1.3, 0.2, 0.29], [1.59, 0.17, 0.04], [14.66, 0.094, 0.1]])
    rod(metal, pole(h), pole(h + len), r, r, 24)
  for (let i = 0; i < 8; i++)
    part(new T.CylinderGeometry(0.023, 0.023, 0.049, 6), metal,
      x + Math.sin(i * Math.PI / 4) * 0.263, 1.316, z + Math.cos(i * Math.PI / 4) * 0.263)
  part(new T.SphereGeometry(0.147, 24, 16), brass, x, 14.85, z)
  rod(metal, pole(2.03), pole(2.03, -0.21), 0.022)
  rod(metal, pole(14.61), pole(14.61, -0.178), 0.021)
  rod(white, pole(2.03, -0.19), pole(14.61, -0.16), 0.008)
  for (const h of [12.12, 14.48]) rod(metal, pole(h), pole(h, -0.193), 0.019)
  const fabric = paint(1536, 1024, c => {
    c.scale(1536 / 30, 1024 / 20)
    c.fillStyle = '#ee181e'
    c.fillRect(0, 0, 30, 20)
    c.fillStyle = '#ffdf13'
    for (const [cx, cy, r] of [[5, 5, 3], [10, 2, 1], [12, 4, 1], [12, 7, 1], [10, 9, 1]]) {
      const rotation = r === 3 ? -Math.PI / 2 : Math.atan2(5 - cy, 5 - cx)
      c.beginPath()
      for (let i = 0; i < 10; i++) {
        const angle = rotation + i * Math.PI / 5, len = r * (i % 2 ? 0.381966 : 1)
        c.lineTo(cx + len * Math.cos(angle), cy + len * Math.sin(angle))
      }
      c.closePath()
      c.fill()
    }
    c.strokeStyle = '#f7998055'
    c.lineWidth = 0.022
    c.setLineDash([0.058, 0.026])
    c.strokeRect(0.14, 0.12, 29.74, 19.76)
  })
  const cloth = new T.PlaneGeometry(3.6, 2.4, 48, 24)
  const pos = cloth.getAttribute('position'), uv = cloth.getAttribute('uv')
  // The hoist stays fixed. Animate the actual mesh so front, reverse and shadows agree.
  function wind(t: number) {
    for (let i = 0; i < pos.count; i++) {
      const u = uv.getX(i), v = uv.getY(i), wave = 10 * u - 3.7 * t + 1.4 * v
      const billow = (0.09 + 0.14 * u) * Math.sin(wave) + 0.045 * Math.sin(wave * 2.3 + v)
      pos.setXYZ(i, u * (billow + 0.41 * Math.sin(1.54 * t - 2 * u)),
        (v - 0.5) * 2.4 + u * (-0.19 + 0.075 * Math.sin(wave * 0.7)),
        -u * (3.46 + 0.036 * Math.cos(wave)))
    }
    pos.needsUpdate = true
    cloth.computeVertexNormals()
  }
  wind(0)
  const flag = new T.Mesh(cloth, new T.MeshStandardMaterial({
    name: '五星红旗', map: fabric, side: T.DoubleSide, roughness: 0.87, bumpMap: grain, bumpScale: 0.003,
  }))
  flag.name = '五星红旗'
  flag.position.set(x, 13.3, z - 0.17)
  flag.castShadow = flag.receiveShadow = true
  return { flag, wind }
}
