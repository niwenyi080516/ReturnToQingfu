import * as T from 'three'
import { heritageGate } from './layout.ts'

type Finish = string | T.Material
type Part = (g: T.BufferGeometry, m: Finish, x: number, y: number, z: number) => void
type Block = (x: number, z: number, w: number, d: number, top: number, bottom?: number) => void
type Paint = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => T.CanvasTexture

// Local elevation in metres, viewed from the track. u goes right, v comes toward the viewer.
export function buildHeritageGate(part: Part, block: Block, paint: Paint) {
  const { x, z } = heritageGate
  const trim = '#c9beab',
    shadow = '#645d54',
    iron = '#393637'
  // Speckled grey render on the inset panels and moulded capitals.
  const patina = paint(512, 512, (c) => {
    let seed = 115
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    c.fillStyle = '#ece9e6'
    c.fillRect(0, 0, 512, 512)
    for (let size = 56; size >= 1; size /= 3) {
      for (let i = 0; i < 3e5 / (size * size); i++) {
        const u = random() * 512,
          v = random() * 512
        c.fillStyle = random() > 0.47 ? '#5d54460d' : '#fff9f51c'
        c.beginPath()
        c.ellipse(u, v, size * 0.58, size, random() * Math.PI, 0, 2 * Math.PI)
        c.fill()
      }
    }
  })
  patina.wrapS = patina.wrapT = T.RepeatWrapping
  const stone = new T.MeshStandardMaterial({ map: patina, color: '#beb7ad', roughness: 0.94 })
  const shaft = new T.MeshStandardMaterial({ map: patina, color: '#958c80', roughness: 0.85 })
  const masonry = paint(512, 512, (c) => {
    c.fillStyle = '#655f5b'
    c.fillRect(0, 0, 512, 512)
    let seed = 217
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let row = 0; row < 32; row++)
      for (let col = -1; col < 8; col++) {
        const g = 119 + Math.floor(random() * 24)
        c.fillStyle = 'rgb(' + g + ',' + (g + 1) + ',' + (g + 4) + ')'
        c.fillRect(64 * col + 32 * (row % 2), 16 * row + 1, 62.6, 14.5)
      }
    const pixels = c.getImageData(0, 0, 512, 512)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const variation = (random() - 0.5) * 27
      for (let j = 0; j < 3; j++) pixels.data[i + j] += variation
    }
    c.putImageData(pixels, 0, 0)
  })
  masonry.wrapS = masonry.wrapT = T.RepeatWrapping
  const brick = new T.MeshStandardMaterial({
    map: masonry,
    bumpMap: masonry,
    bumpScale: 0.018,
    roughness: 0.94,
  })
  const plaque = new T.MeshStandardMaterial({
    map: paint(1536, 304, (c) => {
      c.fillStyle = '#b5aa9b'
      c.fillRect(0, 0, 1536, 304)
      c.lineWidth = 7
      c.strokeStyle = '#756c63'
      c.strokeRect(16, 16, 1504, 272)
      c.fillStyle = '#332e29'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'bold 159px KaiTi, STKaiti, serif'
      c.shadowColor = '#ede0c8'
      c.shadowOffsetY = 5
      Array.from('校學中屬附').forEach((ch, i) => c.fillText(ch, 218 + i * 275, 160))
    }),
  })
  function place(g: T.BufferGeometry, m: Finish, u: number, y: number, v: number) {
    if (m === brick) {
      const pos = g.getAttribute('position'),
        uv = g.getAttribute('uv'),
        n = g.getAttribute('normal')
      for (let i = 0; i < pos.count; i++) {
        const across = Math.abs(n.getX(i)) > 0.6 ? pos.getZ(i) + v : pos.getX(i) + u
        uv.setXY(i, across / 2.4, (pos.getY(i) + y) / 2.4)
      }
    }
    part(g.rotateY(Math.PI / 2), m, x + v, y, z - u)
  }
  function box(m: Finish, u: number, y: number, v: number, w: number, h: number, d: number) {
    place(new T.BoxGeometry(w, h, d), m, u, y, v)
  }
  function relief(shape: T.Shape, m: Finish, u: number, y: number, v: number, d: number) {
    const g = new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 22 })
    place(g, m, u, y, v - d / 2)
  }
  function arch(u: number, r: number, spring: number, top: number, depth: number) {
    const shape = new T.Shape()
    shape.moveTo(-r, 0)
    shape.absarc(0, 0, r, Math.PI, 0, true)
    shape.lineTo(r, top - spring)
    shape.lineTo(-r, top - spring)
    relief(shape, brick, u, spring, 0, depth)
    // Stair-step the underside of the collision ceiling, leaving all three openings clear.
    const step = r / 8
    for (let i = -8; i < 8; i++) {
      const edge = Math.max(Math.abs(i), Math.abs(i + 1)) * step
      block(
        x,
        z - u - (i + 0.5) * step,
        depth,
        step,
        top,
        spring + Math.sqrt(Math.max(0, r * r - edge * edge)),
      )
    }
    const border = new T.Shape()
    border.absarc(0, 0, r + 0.21, 0, Math.PI, false)
    border.absarc(0, 0, r - 0.018, Math.PI, 0, true)
    relief(border, trim, u, spring, 0, depth + 0.19)
    for (const face of [-1, 1]) {
      const v = face * (depth / 2 + 0.06)
      const panel = new T.Shape()
      const angle = Math.acos(r / (r + 0.29))
      panel.absarc(0, 0, r + 0.29, Math.PI - angle, angle, true)
      panel.lineTo(r, top - spring - 0.18)
      panel.lineTo(-r, top - spring - 0.18)
      relief(panel, stone, u, spring, v, 0.1)
      box(shadow, u, top - 0.1, v, 2 * r, 0.06, 0.13)
      const key = new T.Shape()
      key.moveTo(-0.12, 0)
      key.lineTo(-0.21, 0.5)
      key.lineTo(0.21, 0.5)
      key.lineTo(0.12, 0)
      relief(key, trim, u, spring + r - 0.04, v, 0.21)
    }
  }
  arch(0, 1.94, 2.96, 5.56, 1.12)
  for (const side of [-1, 1]) {
    arch(side * 4.53, 1.37, 2.7, 5.16, 0.92)
    for (const center of [false, true]) {
      const u = side * (center ? 2.55 : 6.38),
        w = center ? 1.22 : 0.96,
        d = center ? 1.22 : 1.04
      const h = center ? 6.8 : 5.16,
        spring = center ? 2.96 : 2.7
      box(brick, u, h / 2, 0, w, h, d)
      block(x, z - u, d + 0.13, w + 0.1, h)
      box(stone, u, 0.14, 0, w + 0.15, 0.28, d + 0.13)
      for (const [dy, height, offset] of [
        [-0.14, 0.1, 0.12],
        [0, 0.2, 0.24],
        [0.15, 0.09, 0.34],
      ])
        box(dy === 0 ? stone : trim, u, spring + dy, 0, w + offset, height, d + offset)
      for (const face of [-1, 1]) {
        const v = face * (d / 2 + 0.17)
        const a = u - side * 0.23
        box(iron, a, 2.37, v * 0.89, 0.1, 0.28, 0.25)
        box(iron, a, 2.36, v + face * 0.11, 0.16, 0.27, 0.16)
        box('#ead7af', a, 2.37, v + face * 0.11, 0.17, 0.17, 0.17)
        place(
          new T.CylinderGeometry(0.036, 0.18, 0.126, 4).rotateY(Math.PI / 4),
          iron,
          a,
          2.55,
          v + face * 0.11,
        )
      }
    }
    for (const [y, w, h, d] of [
      [5.16, 3.83, 0.15, 1.23],
      [5.29, 4.04, 0.12, 1.38],
      [5.38, 4.13, 0.066, 1.49],
    ])
      box(y === 5.29 ? trim : stone, side * 5.01, y, 0, w, h, d)
    // The two tall round shafts stand proud of the rectangular masonry piers.
    const u = side * 2.77
    block(x + 0.72, z - u, 0.92, 0.93, 8.7)
    for (const [base, h, r0, r1] of [
      [0, 0.35, 0.54, 0.5],
      [0.35, 6.94, 0.44, 0.415],
      [7.29, 0.08, 0.465, 0.485],
      [7.37, 0.1, 0.52, 0.51],
      [7.47, 0.37, 0.44, 0.49],
      [7.84, 0.1, 0.52, 0.56],
      [7.94, 0.11, 0.55, 0.6],
      [8.05, 0.12, 0.6, 0.65],
      [8.17, 0.11, 0.66, 0.66],
      [8.28, 0.07, 0.6, 0.46],
      [8.35, 0.35, 0.31, 0.105],
    ]) {
      place(new T.CylinderGeometry(r1, r0, h, 36), h < 0.12 ? stone : shaft, u, base + h / 2, 0.72)
    }
  }
  box(stone, 0, 6.18, 0, 4.02, 1.24, 1.11)
  for (const face of [-1, 1]) {
    box(shadow, 0, 6.18, 0.565 * face, 3.86, 1.03, 0.16)
    box(trim, 0, 6.18, 0.666 * face, 3.75, 0.925, 0.095)
    place(new T.PlaneGeometry(3.61, 0.81).rotateY(face < 0 ? Math.PI : 0), plaque, 0, 6.18, 0.72 * face)
    for (const side of [-1, 1]) {
      const u = side * 2.12
      box(shadow, u, 6.16, 0.63 * face, 0.22, 0.77, 0.14)
      for (const y of [5.87, 6.46]) box(trim, u, y, 0.687 * face, 0.3, 0.12, 0.15)
    }
  }
  // Shallow bowed pediment, with separate stone mouldings following the silhouette.
  function pediment(w: number, h: number, y: number, d: number, m: Finish) {
    const shape = new T.Shape()
    shape.moveTo(-w, 0)
    shape.quadraticCurveTo(0, 2 * h, w, 0)
    shape.lineTo(-w, 0)
    relief(shape, m, 0, y, 0, d)
  }
  pediment(2.58, 1.16, 6.8, 1.22, shadow)
  pediment(2.48, 1.04, 6.81, 1.32, trim)
  pediment(2.29, 0.94, 6.81, 1.37, stone)
  box(shadow, 0, 6.79, 0, 5.13, 0.14, 1.47)
  box(trim, 0, 6.88, 0, 5.18, 0.08, 1.52)
  box(shadow, 2.17, 1.53, 0.644, 0.41, 0.82, 0.098)
  box(trim, 2.17, 1.53, 0.7, 0.36, 0.76, 0.048)
  for (let i = 0; i < 5; i++) box(stone, 2.17, 1.77 - i * 0.075, 0.727, 0.25, 0.013, 0.012)
  for (const side of [-1, 1]) {
    const u = side * 2.84
    block(x + 1.73, z - u, 0.75, 1.03, 0.63)
    box('#874427', u, 0.31, 1.73, 1.03, 0.53, 0.75)
    for (const y of [0.12, 0.56]) box('#a35a34', u, y, 1.73, 1.13, 0.095, 0.84)
    for (let j = -4; j <= 4; j++) {
      const a = j * 2.4
      box('#a35a34', u + j * 0.118, 0.32, 2.112, 0.026, 0.39, 0.018)
      const stem = u + j * 0.095,
        h = 1.32 + Math.cos(a) * 0.33
      box('#758044', stem, 0.58 + h / 2, 1.73, 0.021, h, 0.021)
      for (let k = 0; k < 9; k++) {
        const angle = a + 2.4 * k
        const leaf = new T.OctahedronGeometry(1)
          .scale(0.047, 0.24, 0.03)
          .rotateZ(1.02)
          .translate(-0.16, 0, 0)
          .rotateY(angle)
        place(leaf, k % 3 ? '#71813d' : '#a5a456', stem, 0.58 + h * (0.5 + k / 16), 1.73)
      }
    }
  }
}
