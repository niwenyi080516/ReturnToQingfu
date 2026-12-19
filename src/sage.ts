import * as T from 'three'
import { statue } from './layout.ts'

type Part = (g: T.BufferGeometry, m: string | T.Material, x: number, y: number, z: number) => void
// Static stone carving facing the passage. Profiles run from hem to collar.
export function carveStatue(part: Part) {
  const stone = '#e4e0d8',
    rim = '#f0ebe0',
    shade = '#b6afa3',
    recess = '#888176'
  const place = (g: T.BufferGeometry, m: string, x = 0, y = 0, z = 0) =>
    part(g, m, x + statue.x, y + 0.7, z + statue.z)
  function oval(x: number, y: number, z: number, w: number, h: number, d: number, m = stone, tilt = 0) {
    place(new T.SphereGeometry(1, 18, 12).scale(w, h, d).rotateX(tilt), m, x, y, z)
  }
  function line(points: number[][], r: number, m = rim) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    place(new T.TubeGeometry(path, 14, r, 6), m)
  }
  function drape(rings: number[][], fold: number, m = stone) {
    const p: number[] = [],
      idx: number[] = [],
      uv: number[] = []
    const n = 56
    rings.forEach(([y, x, z, rx, rz], i) => {
      for (let j = 0; j <= n; j++) {
        const a = (j * 2 * Math.PI) / n
        const k = 1 + fold * (0.66 * Math.cos(12 * a + 0.6 * y) + 0.34 * Math.sin(8 * a - 0.3 * y))
        p.push(x + rx * Math.sin(a) * k, y, z + rz * Math.cos(a) * k)
        uv.push(j / n, i / (rings.length - 1))
        const v = i * (n + 1) + j
        if (i && j) idx.push(v - n - 2, v - n - 1, v, v - n - 2, v, v - 1)
      }
    })
    const g = new T.BufferGeometry()
    g.setIndex(idx)
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.computeVertexNormals()
    place(g, m)
  }
  place(new T.BoxGeometry(1.68, 0.2, 1.18), stone, 0, -0.09)
  drape(
    [
      [0, 0, 0, 0.75, 0.47],
      [0.13, 0, 0, 0.73, 0.46],
      [0.32, 0, 0, 0.63, 0.4],
      [1.25, 0, 0, 0.48, 0.34],
      [1.63, 0, 0.03, 0.47, 0.33],
      [2.12, 0, 0.08, 0.55, 0.33],
      [2.36, 0, 0.11, 0.52, 0.32],
      [2.55, 0, 0.12, 0.32, 0.26],
      [2.61, 0, 0.13, 0.12, 0.1],
    ],
    0.055,
  )
  for (const s of [-1, 1]) {
    oval(s * 0.29, 0.076, 0.38, 0.15, 0.115, 0.19)
    line(
      [
        [0, 0.34, 0.434],
        [s * 0.27, 0.52, 0.361],
        [s * 0.24, 1.36, 0.313],
        [s * 0.27, 1.87, 0.34],
        [s * 0.31, 2.33, 0.38],
        [s * 0.16, 2.55, 0.344],
      ],
      0.032,
    )
    line(
      [
        [s * 0.19, 2.57, 0.32],
        [s * 0.32, 2.38, 0.388],
        [-s * 0.12, 1.84, 0.412],
      ],
      0.035,
    )
    for (let j = 0; j < 3; j++)
      line(
        [
          [0, 0.06 + j * 0.042, 0.48],
          [s * 0.27, 0.16 + j * 0.05, 0.43],
          [s * 0.54, 0.05 + j * 0.045, 0.31],
          [s * 0.69, 0.085 + j * 0.047, 0.18],
        ],
        0.014,
      )
    // Hanging sleeves wrap around the forearms and close above the folded hands.
    drape(
      [
        [0.81, s * 0.49, 0.23, 0.002, 0.002],
        [0.86, s * 0.5, 0.22, 0.15, 0.19],
        [1.04, s * 0.514, 0.21, 0.21, 0.31],
        [1.53, s * 0.492, 0.22, 0.205, 0.34],
        [1.88, s * 0.476, 0.218, 0.214, 0.366],
        [2.24, s * 0.424, 0.18, 0.217, 0.345],
        [2.41, s * 0.39, 0.117, 0.185, 0.28],
        [2.52, s * 0.29, 0.08, 0.102, 0.18],
        [2.54, s * 0.277, 0.08, 0.01, 0.02],
      ],
      0.073,
    )
    const sleeve = [
      [s * 0.46, 1.91, 0.26],
      [s * 0.5, 1.93, 0.45],
      [s * 0.37, 2.06, 0.589],
      [s * 0.183, 2.21, 0.643],
    ]
    line(sleeve, 0.19, stone)
    for (let j = 0; j < 4; j++) {
      const t = j * 0.049
      line(
        [
          [s * (0.21 + t), 2.397 - t * 0.87, 0.662],
          [s * (0.24 + t), 2.228 - t * 0.88, 0.825],
          [s * (0.295 + t), 1.98 - t, 0.704],
          [s * (0.41 + t * 0.65), 1.57 - t, 0.539],
          [s * (0.46 + t * 0.47), 1.1, 0.525 - t * 0.22],
        ],
        j === 0 ? 0.026 : 0.014,
      )
    }
    oval(s * 0.079, 2.29, 0.693, 0.139, 0.127, 0.111)
    for (let j = 0; j < 4; j++)
      line(
        [
          [s * 0.167, 2.258 + j * 0.036, 0.725],
          [s * 0.075, 2.244 + j * 0.036, 0.804],
          [s * 0.004, 2.209 + j * 0.036, 0.796],
        ],
        0.021,
      )
    line(
      [
        [s * 0.146, 2.355, 0.72],
        [s * 0.079, 2.396, 0.765],
        [-s * 0.017, 2.369, 0.794],
      ],
      0.029,
    )
  }
  oval(0, 2.539, 0.224, 0.192, 0.211, 0.184)
  oval(0, 2.779, 0.283, 0.217, 0.295, 0.233, stone, 0.16)
  oval(0, 2.932, 0.252, 0.233, 0.16, 0.224, shade)
  oval(0, 3.1, 0.177, 0.121, 0.092, 0.11)
  for (let j = 0; j < 4; j++)
    oval(0, 2.955 + j * 0.03, 0.246, 0.229 - j * 0.012, 0.06, 0.224 - j * 0.015, stone)
  drape(
    [
      [2.052, 0.015, 0.463, 0.008, 0.02],
      [2.18, 0, 0.454, 0.084, 0.077],
      [2.411, 0, 0.429, 0.133, 0.108],
      [2.61, 0, 0.398, 0.165, 0.116],
      [2.677, 0, 0.396, 0.133, 0.076],
    ],
    0.077,
  )
  oval(0, 2.732, 0.507, 0.04, 0.09, 0.049, stone, -0.32)
  oval(0, 2.683, 0.547, 0.049, 0.035, 0.04)
  for (const s of [-1, 1]) {
    oval(s * 0.205, 2.732, 0.274, 0.039, 0.068, 0.041)
    oval(s * 0.088, 2.772, 0.493, 0.063, 0.02, 0.018, shade)
    line(
      [
        [s * 0.038, 2.774, 0.512],
        [s * 0.085, 2.766, 0.507],
        [s * 0.14, 2.78, 0.468],
      ],
      0.009,
      recess,
    )
    line(
      [
        [s * 0.021, 2.804, 0.514],
        [s * 0.089, 2.827, 0.508],
        [s * 0.171, 2.8, 0.434],
      ],
      0.02,
    )
    line(
      [
        [s * 0.009, 2.645, 0.532],
        [s * 0.075, 2.633, 0.534],
        [s * 0.154, 2.54, 0.46],
      ],
      0.024,
    )
    for (let j = 0; j < 4; j++)
      line(
        [
          [s * (0.025 + 0.029 * j), 2.58, 0.515 - 0.009 * j],
          [s * (0.02 + 0.022 * j), 2.36, 0.539 - 0.011 * j],
          [s * 0.015 * j, 2.13 + 0.03 * j, 0.507],
        ],
        0.009,
      )
  }
}
