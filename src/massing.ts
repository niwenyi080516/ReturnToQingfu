import * as T from 'three'
import { campuses } from './layout.ts'

type Part = (g: T.BufferGeometry, m: string | T.Material, x: number, y: number, z: number) => void
type Box = (m: string | T.Material, x: number, y: number, z: number, w: number, h: number, d: number) => void
type Roof = (x: number, y: number, z: number, w: number, d: number, rise: number) => void

// Art-directed additions inside the existing building footprints or above
// pedestrian clearance. Exterior stairs and collision stay with the hall.
export function massing(part: Part, box: Box, roof: Roof) {
  const cornice = '#e2d8c3',
    clay = '#d3a572',
    sill = '#b9af9c',
    deep = '#3b505a',
    slate = '#315774'
  const glazing = new T.MeshStandardMaterial({ color: '#456478', metalness: 0.42, roughness: 0.21 })
  function beam(a: number[], b: number[], width: number, color: string) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      axis = end.clone().sub(start)
    const g = new T.BoxGeometry(width, axis.length() + 0.05, width * 0.8)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()))
    const mid = start.lerp(end, 0.5)
    part(g, color, mid.x, mid.y, mid.z)
  }
  function seams(x: number, y: number, z: number, w: number, d: number, h: number) {
    if (Math.max(w, d) < 11) return
    const a = w / 2,
      b = d / 2,
      rx = Math.max(0, a - b),
      rz = Math.max(0, b - a)
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        beam([x + i * a, y + 0.045, z + j * b], [x + i * rx, y + h + 0.05, z + j * rz], 0.24, '#547bac')
    if (Math.max(rx, rz) > 2) {
      box(slate, x, y + h + 0.09, z, 2 * rx + 0.38, 0.18, 2 * rz + 0.38)
      box('#779abd', x, y + h + 0.196, z, 2 * rx + 0.2, 0.055, 2 * rz + 0.2)
    }
  }

  function hall(x: number, z: number, w: number, d: number, n: number, h: number) {
    const west = x < -200,
      front = campuses.find((c) => c.front === z),
      rear = campuses.find((c) => c.rear === z)
    const side = z < 0 ? 1 : -1
    const eave = Math.min(w, d) * 0.174
    const span = Math.round(w / 4)
    // At the western edge, contrast the broad end walls with the returning
    // wings. The stair bays run up through the eave and meet the main ridge.
    if (west) {
      const spine = d > w
      const along = spine ? d : w,
        bays = Math.round(along / 4),
        bay = along / bays
      const band = (
        m: string | T.Material,
        u: number,
        v: number,
        y: number,
        a: number,
        b: number,
        height: number,
      ) => box(m, x + (spine ? v : u), y, z + (spine ? u : v), spine ? b : a, height, spine ? a : b)
      const width = spine ? w : d
      const sides = spine ? [-1] : [-1, 1]
      for (const face of sides) {
        for (const j of spine ? [1, bays - 2] : [Math.floor(bays * 0.55)]) {
          const u = -along / 2 + (j + 0.5) * bay
          const faceAt = width * 0.5
          band('#dfbc82', u, face * faceAt, h * 0.5, bay + 0.42, 1.26, h + 0.22)
          band(deep, u, face * (faceAt + 0.645), h * 0.51, bay * 0.53, 0.12, h - 1.56)
          for (let k = 0; k < n; k++) {
            band(glazing, u, face * (faceAt + 0.76), ((k + 0.55) * h) / n, bay * 0.47, 0.13, 2.45)
            band(cornice, u, face * (faceAt + 0.85), ((k + 0.21) * h) / n, bay * 0.6, 0.26, 0.19)
          }
          band(cornice, u, face * (faceAt - 0.14), h + 0.08, bay + 0.89, 2.15, 0.31)
          band(slate, u, face * (faceAt - 0.14), h + 0.29, bay + 1.06, 2.41, 0.15)
        }
        for (const u of [-1, 1])
          band('#e8c58e', u * (along / 2 - 1), (face * width) / 2, h * 0.5, 2.24, 0.95, h - 0.08)
      }
      if (spine) {
        for (let level = 1; level < n; level++)
          band('#eecf9c', 0, -width / 2 - 0.27, (h * level) / n, d, 0.3, 0.36)
        band(cornice, 0, -width / 2 - 0.38, h - 0.41, d + 0.63, 0.65, 0.31)
      }
    } else if (front || rear || (Math.abs(z) > 150 && n > 2 && w > 34)) {
      const sign = front ? side : rear ? side : Math.sign(196 - Math.abs(z)) * Math.sign(z)
      const plane = z + (sign * d) / 2
      const rhythms = front
        ? [-Math.sign(x) * (w / 2 - (w / span) * 1.5), Math.sign(x) * (w / 2 - (w / span) * 2.5)]
        : [0]
      for (const shift of rhythms) {
        const u = x + shift,
          width = front ? (w / span) * 1.26 : 10.6
        const height = h + (front ? 0.54 : 1.2),
          base = front ? 1.05 : 5.32
        const core = (
          m: string | T.Material,
          dx: number,
          level: number,
          offset: number,
          sw: number,
          sh: number,
          sd: number,
        ) => box(m, u + dx, level, plane + offset * sign, sw, sh, sd)
        // Projecting double-height bays, with splayed shoulders and a blue
        // cross roof. Keep the central entrance below the canopy unobstructed.
        core(clay, 0, (base + height) / 2, 0, width + 0.82, height - base, front ? 1.06 : 2.32)
        const outer = front ? 0.56 : 1.23
        core(deep, 0, (height + base) / 2, outer, width - 0.5, height - base - 0.64, 0.2)
        for (const sx of [-1, 1]) {
          core(cornice, sx * (width / 2 - 0.16), (height + base) / 2, outer, 0.39, height - base, 0.49)
        }
        for (let j = front ? 0 : 1; j < n; j++) {
          const floor = (j * h) / n
          const start = Math.max(base + 0.44, floor + 0.44),
            end = ((j + 1) * h) / n - 0.38
          if (end <= start) continue
          core(glazing, 0, (start + end) / 2, outer + 0.11, width - 0.92, end - start, 0.13)
          core(sill, 0, start - 0.24, outer + 0.13, width - 0.72, 0.25, 0.43)
        }
        for (let k = -1; k <= 1; k++)
          core('#d4c5ab', (k * (width - 0.6)) / 4, (height + base) / 2, outer + 0.21, 0.098, height - base, 0.16)
        core(cornice, 0, height, 0, width + 1.27, 0.45, outer * 2 + 1.05)
        roof(u, height + 0.55, plane - sign * 1.35, width + 1.62, 6.96, 1.38)
      }
    } else if (n === 2) {
      // Lower public volumes have a broad horizontal cornice.
      for (const face of [-1, 1]) {
        box(cornice, x, h - 0.9, z + face * (d / 2 + 0.29), w + 0.84, 0.34, 1.12)
        box(deep, x, h - 1.16, z + face * (d / 2 + 0.28), w + 0.66, 0.14, 0.74)
      }
    }
    // Rows of pale vent caps on the dorm roofs shown behind the gym.
    if (!west && n >= 4 && Math.abs(z) > 150 && w >= 42) {
      for (const face of [-1,1]) {
        for (let i = -2; i <= 2; i++) {
          const u = x + i * (w - d - 2) / 4, v = z + face * d * .23
          const y = h + eave * .57
          box('#e3e4de', u, y + .32, v, 1.02, 1.34, .92)
          box(deep, u, y + .97, v, 1.03, .19, .93)
          box('#f0eee6', u, y + 1.13, v, 1.26, .16, 1.16)
        }
      }
    } else if (w >= 42 && n >= 4 && !west) {
      const width = Math.min(9.6, w * 0.18)
      box(clay, x, h + eave + 0.25, z, width, 1.86, 4.6)
      for (const face of [-1, 1]) box(deep, x, h + eave + 0.73, z + face * 2.34, width - 0.85, 0.6, 0.21)
      roof(x, h + eave + 1.36, z, width + 0.72, 5.35, 1.04)
    }
  }
  function gym(x: number, z: number, w: number, d: number) {
    const front = z + d * 0.5
    // Folded gym roof with a continuous glazed lantern along each ridge.
    for (const s of [-1, 1]) {
      const ridge = x + s * w * 0.35
      box(slate, ridge, 18.65, z, 4.7, 0.52, d - 4)
      box(glazing, ridge, 19.1, z, 3.9, 0.74, d - 5.1)
      box('#668bb3', ridge, 19.54, z, 4.28, 0.19, d - 4.7)
      for (let n = -4; n <= 4; n++) box(cornice, ridge, 19.14, z + n * 6.75, 4.34, 0.93, 0.18)
      for (let a = 0; a < 4; a++) {
        const u = x + s * (9 + a * 8.26)
        box(deep, u, 0.62, front + 0.11, 8.24, 1.24, 0.36)
        box(sill, u, 1.24, front + 0.25, 8.25, 0.18, 0.55)
      }
      box(clay, x + s * 6.3, 6.72, front + 0.16, 1.87, 13.18, 1.34)
      box(cornice, x + s * 6.3, 13.29, front + 0.26, 2.38, 0.24, 1.75)
      for (const face of [-1, 1])
        beam(
          [x + s * 5.28, 6.61, front + 0.66],
          [x + s * (face === 1 ? 6.48 : 4.12), 4.07, front + 3.32],
          0.096,
          deep,
        )
    }
    box(deep, x, 3.93, front + 1.46, 15.32, 0.21, 4.1)
    box(cornice, x, 4.09, front + 1.52, 15.6, 0.2, 4.13)
  }
  return { hall, seams, gym }
}
