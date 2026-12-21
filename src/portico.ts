import * as T from 'three'
type Part = (g: T.BufferGeometry, material: string | T.Material, x: number, y: number, z: number) => void
type Box = (m: string | T.Material, x: number, y: number, z: number, w: number, h: number, d: number) => void

// The same paired piers, lintel and arch proportions are used in both courts.
// Keep decorative profiles clear of all existing walking and flight paths.
export function portico(box: Box, part: Part, clay: T.MeshStandardMaterial) {
  const trim = '#e2d8c3',
    cream = '#f5ebd2',
    base = '#968e7f',
    dark = '#354455',
    brass = '#967042'
  const glass = new T.MeshStandardMaterial({
    color: '#254659',
    roughness: 0.18,
    metalness: 0.49,
    emissive: '#fed59a',
  })
  const warm = new T.MeshStandardMaterial({ color: '#f7e5cb', emissive: '#ffd09b', roughness: 0.36 })
  const slate = new T.MeshStandardMaterial({ color: '#525d63', roughness: 0.47, metalness: 0.28 })
  const tile = (x: number, y: number, z: number, w: number, h: number, d: number) => {
    const g = new T.BoxGeometry(w, h, d),
      uv = g.getAttribute('uv')
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) * Math.max(1, Math.round((i < 8 ? d : w) / 2.9)), (uv.getY(i) * h) / 2.32)
    part(g, clay, x, y, z)
  }
  function sconce(x: number, y: number, z: number) {
    box(dark, x, y, z, 0.36, 1.31, 0.21)
    box(warm, x, y, z, 0.295, 1.16, 0.26)
    for (const sign of [-1, 1]) {
      box(brass, x + sign * 0.157, y, z, 0.033, 1.26, 0.29)
      box(brass, x, y + sign * 0.56, z, 0.37, 0.062, 0.32)
    }
  }
  function arch(front: number) {
    for (const side of [-1, 1]) {
      const x = side * 5.25
      tile(x, 4.6, front, 2.05, 9.2, 8)
      for (const [y, sw, h] of [
        [0.755, 0.16, 0.12],
        [4.2, 0.12, 0.14],
        [4.37, 0.19, 0.19],
        [4.54, 0.11, 0.12],
        [8.94, 0.13, 0.12],
      ]) {
        box(y === 4.2 ? base : trim, x, y, front, 2.05 + sw, h, 8 + sw)
      }
      for (const face of [-1, 1]) {
        const z = front + face * 4.09
        box(trim, x + side * 0.79, 2.46, z, 0.21, 3.37, 0.18)
        box(trim, x - side * 0.78, 2.46, z, 0.25, 3.37, 0.18)
        box(base, x, 2.59, z, 1.01, 2.35, 0.085)
        tile(x, 2.59, z + face * 0.04, 0.86, 2.19, 0.094)
        sconce(x, 2.63, z + face * 0.18)
      }
      box(trim, side * 4.18, 0.42, front, 0.21, 0.84, 8.22)
      for (let i = -2; i <= 2; i++) {
        const z = front + i * 1.56
        box(base, side * 4.22, 2.46, z, 0.038, 3.18, 1.44)
        tile(side * 4.19, 2.46, z, 0.045, 3.09, 1.35)
      }
    }
    for (const face of [-1, 1]) {
      const frontZ = front + face * 4.04
      // Individual wedge stones with radial joints, plus a projecting key.
      for (let i = 0; i < 27; i++) {
        const a = (i * Math.PI) / 27 + 0.0027,
          b = ((i + 1) * Math.PI) / 27 - 0.0027
        const outer = i === 13 ? 4.78 : 4.59,
          inner = i === 13 ? 4.052 : 4.125
        const shape = new T.Shape()
        shape.moveTo(inner * Math.cos(a), inner * Math.sin(a))
        shape.absarc(0, 0, inner, a, b, false)
        shape.lineTo(outer * Math.cos(b), outer * Math.sin(b))
        shape.absarc(0, 0, outer, b, a, true)
        shape.closePath()
        const depth = i === 13 ? 0.31 : 0.215
        const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 2 })
        part(
          g,
          i === 13 ? cream : i % 3 === 0 ? '#cfc4ae' : trim,
          0,
          4.35,
          frontZ + (face > 0 ? -0.054 : 0.054 - depth),
        )
      }
      box(trim, 0, 9.11, frontZ, 12.76, 0.18, 0.32)
      box(slate, 0, 9.23, frontZ, 12.79, 0.074, 0.29)
    }
    for (let k = -2; k <= 2; k++) {
      const z = front + 1.88 * k
      part(new T.TorusGeometry(4.19, 0.095, 6, 44, Math.PI), trim, 0, 4.35, z)
      if (Math.abs(k) === 1) {
        box(dark, 0, 8.26, z, 1.26, 0.18, 0.42)
        box(warm, 0, 8.14, z, 1.17, 0.09, 0.36)
      }
    }
  }
  function door(x: number, y: number, z: number, width: number, height: number, sign: number) {
    box(glass, x, y, z, width, height, 0.055)
    for (const dir of [-1, 1]) {
      box(dark, x + dir * (width * 0.5 - 0.039), y, z + sign * 0.043, 0.09, height, 0.085)
      box(trim, x, y + dir * (height * 0.5 - 0.058), z + sign * 0.052, width, 0.109, 0.088)
    }
    box(dark, x, y + 0.22 * height, z + sign * 0.049, width, 0.09, 0.08)
    box(slate, x, y - 0.34 * height, z + sign * 0.041, width, 0.18, 0.08)
  }
  function illuminate(amount: number) {
    warm.emissiveIntensity = 0.09 + amount * 4.6
    glass.emissiveIntensity = 0.018 + amount * 0.29
  }
  return { arch, illuminate, door }
}
