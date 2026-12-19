import { bleachers, buildings, fields, gym, courts } from './layout.ts'
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Block, Seat } from './motion.ts'

function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, linear = false) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = linear ? T.NoColorSpace : T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function campus(scene: T.Scene, editable = false) {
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
  const bronzeSet = new Set(['#513d31', '#3b2d24', '#271f22', '#967042', '#8e6a3f'])
  const metalSet = new Set(['#354455', '#7e8b94', '#a8b4bd', '#536776', '#2e5d47', '#3f6b56', '#8d979f', '#31566b'])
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
        Object.assign(base, { roughness: 0.36, metalness: 0.72, bumpMap: grainBump, bumpScale: 0.018 })
      else if (metalSet.has(key)) Object.assign(base, { roughness: 0.36, metalness: 0.62, envMapIntensity: 1.1 })
      else if (key === '#d4281a') Object.assign(base, { roughness: 0.24, metalness: 0.28, envMapIntensity: 1.25 })
      else if (key === '#fff6c6')
        Object.assign(base, { roughness: 0.22, emissive: '#ffe6a0', emissiveIntensity: 0.45 })
      else if (stoneSet.has(key))
        Object.assign(base, { roughness: 0.84, metalness: 0.02, bumpMap: grainBump, bumpScale: 0.012 })
      else if (key === '#93502e' || key === '#684936')
        Object.assign(base, { roughness: 0.78, bumpMap: grainBump, bumpScale: 0.016 })
    }
    return new T.MeshStandardMaterial({ ...base, ...opts })
  }
  const colors = new Map<string, T.Material>()
  const batches = new Map<T.Material, T.BufferGeometry[]>()
  function part(g: T.BufferGeometry, m: string | T.Material, x: number, y: number, z: number) {
    if (typeof m === 'string') {
      if (!colors.has(m)) colors.set(m, mat(m))
      m = colors.get(m)!
    }
    if (!batches.has(m)) batches.set(m, [])
    g.name = section
    batches.get(m)!.push(g.translate(x, y, z))
  }
  function block(x: number, z: number, w: number, d: number, top: number, bottom = 0) {
    blocks.push({ x, z, w, d, top, bottom })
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
    if (solid) block(x, z, w, d, y + h / 2, Math.max(0, y - h / 2))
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
    mesh.position.set(x, y, z)
    scene.add(mesh)
    return mesh
  }
  scene.background = new T.Color('#dbe8ec')
  scene.fog = new T.FogExp2('#dbe8ec', 0.0021)
  const sun = new T.DirectionalLight('#ffe4b5', 2.85)
  sun.position.set(64, 90, 54)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -72, right: 72, top: 72, bottom: -72, near: 1, far: 290 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 2.4
  sun.shadow.normalBias = 0.023
  sun.shadow.bias = -0.00024
  scene.add(sun.target, sun, new T.HemisphereLight('#e5f2ff', '#bfa58b', 1.15))
  const sky = new T.Mesh(
    new T.SphereGeometry(1250, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 v;
    float hash(vec2 p){return fract(sin(dot(p,vec2(41.31,289.3)))*14824.13);}
    float noise(vec2 p){
      vec2 a=floor(p),b=fract(p); b=b*b*(3.-2.*b);
      return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1,1)),b.x),b.y);
    }
    void main(){
      vec3 d=normalize(v);float h=max(d.y,0.);
      vec3 col=mix(vec3(.83,.885,.9),vec3(.22,.616,.89),smoothstep(.0,.61,h));
      vec2 p=vec2(d.x,d.z)/(h+.055)*2.4;
      float n=noise(p)*.56+noise(2.7*p)*.25+noise(p*5.5)*.13+noise(p*13.)*.06;
      col=mix(col,vec3(1.,.971,.913),smoothstep(.48,.69,n)*smoothstep(.0,.23,h)*.89);
      float r=distance(d,normalize(vec3(.37,.37,-1.)));
      col+=vec3(1.,.69,.32)*(.085/(r+.17)+.35*exp(-9.*r));
      gl_FragColor=vec4(col,1.);
    }`,
    }),
  )
  scene.add(sky)
  function tiles() {
    const rows = 6,
      cols = 4
    const tileTones: number[] = []
    for (let k = 0; k < rows * (cols + 1); k++) tileTones.push(rand())
    const t = paint(512, 512, (c) => {
      c.fillStyle = '#8b806e'
      c.fillRect(0, 0, 512, 512)
      let idx = 0
      for (let j = 0; j < rows; j++)
        for (let i = -1; i < cols; i++) {
          const r = tileTones[idx++] * 18
          const x0 = ((i + (j % 2) / 2) * 512) / cols,
            y0 = (j * 512) / rows,
            tw = 512 / cols - 2.2,
            th = 512 / rows - 2.2
          c.fillStyle = 'rgb(' + (194 + r) + ',' + (182 + r) + ',' + (160 + r) + ')'
          c.fillRect(x0, y0, tw, th)
          c.fillStyle = '#ffffff16'
          c.fillRect(x0, y0, tw, 2.5)
          c.fillStyle = '#3a2d1b16'
          c.fillRect(x0, y0 + th - 2.5, tw, 2.5)
        }
      for (let i = 0; i < 32000; i++) {
        c.fillStyle = rand() < 0.5 ? '#ffffff13' : '#35231214'
        c.fillRect(rand() * 512, rand() * 512, rand() * 3, rand() * 3)
      }
    })
    const bump = paint(
      512,
      512,
      (c) => {
        c.fillStyle = '#262626'
        c.fillRect(0, 0, 512, 512)
        for (let j = 0; j < rows; j++)
          for (let i = -1; i < cols; i++) {
            const x0 = ((i + (j % 2) / 2) * 512) / cols,
              y0 = (j * 512) / rows
            c.fillStyle = '#d4d4d4'
            c.fillRect(x0 + 1, y0 + 1, 512 / cols - 3.2, 512 / rows - 3.2)
          }
        for (let i = 0; i < 14000; i++) {
          const v = 175 + Math.floor(rand() * 50)
          c.fillStyle = `rgb(${v},${v},${v})`
          c.fillRect(rand() * 512, rand() * 512, 2, 2)
        }
      },
      true,
    )
    const rough = paint(
      512,
      512,
      (c) => {
        c.fillStyle = '#f2f2f2'
        c.fillRect(0, 0, 512, 512)
        let idx = 0
        for (let j = 0; j < rows; j++)
          for (let i = -1; i < cols; i++) {
            const v = 165 + Math.floor(tileTones[idx++] * 45)
            c.fillStyle = `rgb(${v},${v},${v})`
            c.fillRect(((i + (j % 2) / 2) * 512) / cols, (j * 512) / rows, 512 / cols - 2.2, 512 / rows - 2.2)
          }
      },
      true,
    )
    for (const tex of [t, bump, rough]) tex.wrapS = tex.wrapT = T.RepeatWrapping
    return mat('#ffffff', t, { bumpMap: bump, bumpScale: 0.024, roughnessMap: rough, roughness: 0.95 })
  }
  const asphaltMap = paint(256, 256, (c) => {
    c.fillStyle = '#62676b'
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
      c.fillStyle = rand() < 0.5 ? '#ffffff14' : '#181a1d22'
      c.fillRect(rand() * 256, rand() * 256, 1 + rand() * 2, 1 + rand() * 2)
    }
  })
  asphaltMap.wrapS = asphaltMap.wrapT = T.RepeatWrapping
  const asphalt = mat('#ffffff', asphaltMap, { bumpMap: grainBump, bumpScale: 0.02, roughness: 0.88 })
  const roofMap = paint(256, 256, (c) => {
    c.fillStyle = '#254a70'
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i % 2 ? '#2b557f' : '#1f4062'
      c.fillRect(i * 16, 0, 14, 256)
      c.fillStyle = '#152c44'
      c.fillRect(i * 16 + 14, 0, 2, 256)
    }
    for (let j = 0; j < 8; j++) {
      c.fillStyle = '#16314a60'
      c.fillRect(0, j * 32, 256, 2)
    }
  })
  const roofBump = paint(
    256,
    256,
    (c) => {
      c.fillStyle = '#b0b0b0'
      c.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 16; i++) {
        c.fillStyle = '#f0f0f0'
        c.fillRect(i * 16 + 13, 0, 3, 256)
      }
      for (let j = 0; j < 8; j++) {
        c.fillStyle = '#484848'
        c.fillRect(0, j * 32, 256, 2)
      }
    },
    true,
  )
  roofMap.wrapS = roofMap.wrapT = roofBump.wrapS = roofBump.wrapT = T.RepeatWrapping
  const roofMat = mat('#ffffff', roofMap, {
    bumpMap: roofBump,
    bumpScale: 0.032,
    roughness: 0.54,
    metalness: 0.16,
  })
  const cream = '#f5ebd2',
    iron = '#354455',
    wood = '#93502e',
    gold = '#e4ab60',
    navy = '#254a70'
  const paving = tiles()
  function pavingAt(x: number, z: number, w: number, d: number, y = 0) {
    const g = new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2)
    const uv = g.getAttribute('uv')
    for (let j = 0; j < uv.count; j++) uv.setXY(j, (uv.getX(j) * w) / 4, (uv.getY(j) * d) / 4)
    part(g, paving, x, y, z)
  }
  function asphaltAt(x: number, z: number, w: number, d: number, y = 0) {
    const g = new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2)
    const uv = g.getAttribute('uv')
    for (let j = 0; j < uv.count; j++) uv.setXY(j, (uv.getX(j) * w) / 14, (uv.getY(j) * d) / 14)
    part(g, asphalt, x, y, z)
  }
  box('#829e56', -16, -0.17, 0, editable ? 580 : 4800, 0.3, editable ? 600 : 4800)
  box('#656a6e', -15, -0.047, 0, editable ? 560 : 2300, 0.09, 17)
  asphaltAt(-15, 0, editable ? 560 : 2300, 17, 0.001)
  for (const x of [-291, 246]) {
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
  for (const x of [-273, -204, -78, 79]) pavingAt(x, 0, 8, 492, -0.008)
  // Gym forecourt & perimeter connector linking west road, north track, and east road (above track apron corner).
  pavingAt(-138, -160.6, 114, 5.2, 0.032)
  for (const bl of bleachers) pavingAt(bl.x, bl.z, bl.w + 5.2, bl.d + 8, 0.004)
  for (const s of [-1, 1]) {
    pavingAt(0, s * 133, 146, 212, -0.012)
    pavingAt(-82, s * 19, 394, 20, 0.001)
    for (const z of [82, 157, 237]) {
      pavingAt(-239, s * z, 80, 6, 0.004)
      pavingAt(16, s * z, 193, 6, 0.004)
    }
    // Paved courtyard connectors from the west dorm U-courts to the x = -204 spine road.
    for (const z of [43, 119, 195]) pavingAt(-231, s * z, 52, 9, 0.004)
    // East garden paths connecting the greenbelt blocks cleanly to the x = 79 road.
    for (const x of [101.5, 120.5]) pavingAt(x, s * 63, 3.2, 84, 0.004)
    for (const x of [92, 111])
      for (const z of [35, 63, 91]) {
        box('#b7b893', x, 0, z * s, 16, 0.026, 24)
        box('#83984b', x, 0.035, z * s, 14, 0.05, 22)
        for (const k of [-1, 1]) box('#5a833f', x + k * 6.5, 0.26, z * s, 1, 0.48, 21, true)
      }
    for (const x of [-67, 68, -4]) pavingAt(x, s * 164, 5, 156, 0.008)
    // Roadside curbs along central avenue (step-able 0.14m, flush open at x = 0 and x = -204 crosswalks).
    for (const [cx, cw] of [
      [67, 122],
      [-101.5, 191],
      [-246.5, 71],
    ])
      box('#c7bea9', cx, 0.07, s * 8.65, cw, 0.14, 0.34, true)
    // Roadside decorative shrubs kept clear of the x = -204 west gate opening.
    for (const x of [-228, -220, -191, -183, 215, 222, 229]) box('#64833a', x, 0.33, s * 12, 6.4, 0.64, 1.1)
    // Roadside perimeter fences aligned cleanly to east/west walls with openings at Main Gate (x=0) and West Gate (x=-204).
    for (const [fx, fw] of [
      [84, 88],
      [-118.5, 157],
      [-246.5, 71],
    ]) {
      box(cream, fx, 0.33, s * 9.7, fw, 0.66, 0.45, true)
      box(iron, fx, 1.16, s * 9.7, fw, 1.06, 0.14, true)
      const count = Math.max(2, Math.floor(fw / 14))
      for (let i = 0; i <= count; i++) box(cream, fx - fw / 2 + (i * fw) / count, 0.9, s * 9.7, 0.56, 1.8, 0.56)
    }
    // [APPROXIMATE/REPLACEABLE] West campus secondary pedestrian gate (x = -204) linking north & south west zones.
    section = s < 0 ? '北区西便门' : '南区西便门'
    for (const px of [-211, -197]) {
      box(cream, px, 1.7, s * 9.7, 1.2, 3.4, 1.2, true)
      box(navy, px, 3.52, s * 9.7, 1.44, 0.24, 1.44)
    }
    box(cream, -204, 3.66, s * 9.7, 15.2, 0.52, 1.0, true)
    box(navy, -204, 4.0, s * 9.7, 15.6, 0.18, 1.16)
    box('#f6e9d4', -213.6, 1.55, s * 13.2, 3.6, 3.1, 3.2, true)
    box('#52778a', -211.75, 1.65, s * 13.2, 0.12, 1.3, 2.2)
    roof(-213.6, 3.15, s * 13.2, 4.4, 4.0, 0.72)
    section = '场地与道路'
    for (const side of [-1, 1]) {
      const x = side * 76
      box('#a9be70', x, 0.006, s * 56, 9, 0.016, 47)
    }
  }
  // High-detail PBR masonry bay: ceramic wall tiles, recessed shadow box, reflective glass panes, mullions, and stone sill.
  const facadeMap = paint(512, 512, (c) => {
    c.fillStyle = '#e4b26b'
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = '#beb8a4'
    c.fillRect(46, 0, 420, 512)
    // Subtle tile variation and recessed mortar lines.
    for (let row = 0; row < 12; row++)
      for (let col = 0; col < 10; col++) {
        const shade = (rand() - 0.5) * 14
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
      grad.addColorStop(0.32, '#6289a1')
      grad.addColorStop(0.55, '#89afc2')
      grad.addColorStop(0.72, '#436478')
      grad.addColorStop(1, '#2d4757')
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
  for (const tex of [facadeMap, facadeBump, facadeRough, facadeMetal]) tex.wrapS = tex.wrapT = T.RepeatWrapping
  const facade = mat('#ffffff', facadeMap, {
    bumpMap: facadeBump,
    bumpScale: 0.055,
    roughnessMap: facadeRough,
    roughness: 1,
    metalnessMap: facadeMetal,
    metalness: 0.55,
    envMapIntensity: 1.4,
  })
  function roof(x: number, y: number, z: number, w: number, d: number, h: number) {
    const a = w / 2,
      b = d / 2,
      rx = Math.max(0.015, a - b),
      rz = Math.max(0.015, b - a)
    const p = [
      [-a, 0, -b],
      [a, 0, -b],
      [a, 0, b],
      [-a, 0, b],
      [-rx, h, -rz],
      [rx, h, -rz],
      [rx, h, rz],
      [-rx, h, rz],
    ]
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(p.flat(), 3))
    g.setAttribute(
      'uv',
      new T.Float32BufferAttribute(
        p.flatMap(([u, , v]) => [u, v]),
        2,
      ),
    )
    g.setIndex([4, 7, 6, 4, 6, 5, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0])
    const flat = g.toNonIndexed()
    flat.computeVertexNormals()
    const uv = flat.getAttribute('uv')
    for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) / 3.2, uv.getY(j) / 3.2)
    part(flat, roofMat, x, y, z)
    box('#49729a', x, y + h, z, rx * 2 + 0.16, 0.14, rz * 2 + 0.16)
    box('#244658', x, y - 0.12, z, w, 0.27, d)
    box(cream, x, y - 0.49, z, w - 0.48, 0.52, d - 0.48)
  }
  function hall(x: number, z: number, w: number, d: number, n: number) {
    const h = n * 3.68 + 0.78
    block(x, z, w, d, h + 1.8)
    const g = new T.BoxGeometry(w, h, d),
      uv = g.getAttribute('uv')
    const nx = Math.round(w / 4),
      nz = Math.round(d / 4)
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (i < 8 ? nz : nx), uv.getY(i) * n)
    part(g, facade, x, h / 2, z)
    box('#968e7f', x, 0.34, z, w + 0.27, 0.68, d + 0.27)
    box('#e2d8c3', x, 0.71, z, w + 0.36, 0.08, d + 0.36)
    // Horizontal floor stringcourse ledges giving crisp 3D shadow depth between storeys.
    for (let f = 1; f < n; f++) box(cream, x, f * 3.68 + 0.38, z, w + 0.34, 0.2, d + 0.34)
    for (const side of [-1, 1]) {
      for (let j = 0; j <= nx; j++)
        box(
          gold,
          x - w / 2 + (j * w) / nx,
          h / 2,
          z + (side * d) / 2,
          j === 0 || j === nx ? 0.91 : 0.88,
          h,
          0.5,
        )
      for (let j = 1; j < nz; j++)
        box(gold, x + (side * w) / 2, h / 2, z - d / 2 + (j * d) / nz, 0.48, h, 0.92)
      // Exterior AC condenser units mounted high above walkways on every 3rd bay of upper floors.
      if (nx >= 8)
        for (let f = 1; f < n; f++)
          for (let j = 1; j < nx; j += 3) {
            const ax = x - w / 2 + ((j + 0.5) * w) / nx
            box('#d8d5cb', ax, f * 3.68 + 0.86, z + side * (d / 2 + 0.16), 0.72, 0.48, 0.26)
            box('#3b464f', ax - 0.12, f * 3.68 + 0.86, z + side * (d / 2 + 0.3), 0.34, 0.34, 0.04)
          }
    }
    roof(x, h, z, w + 1.45, d + 1.45, Math.min(w, d) * 0.174)
    // Rooftop mechanical/stairwell housing for realistic architectural silhouettes on major halls.
    if (w >= 42 && n >= 4) {
      const rh = Math.min(w, d) * 0.174
      box(cream, x, h + rh + 0.45, z, Math.min(w * 0.18, 7.2), 1.15, Math.min(d * 0.28, 3.8))
      box(navy, x, h + rh + 1.08, z, Math.min(w * 0.18, 7.2) + 0.3, 0.14, Math.min(d * 0.28, 3.8) + 0.3)
    }
  }
  buildings.forEach((b, i) => {
    section =
      (b.x > 130
        ? '东侧参考'
        : (b.z < 0 ? '北区' : '南区') + (b.x < -200 ? '西楼' : Math.abs(b.z) < 150 ? '教学组团' : '后院')) +
      '_' +
      String(i + 1).padStart(2, '0')
    hall(b.x, b.z, b.w, b.d, b.floors)
  })
  const gateSign = paint(1536, 192, (c) => {
    c.fillStyle = '#f5ebd2'
    c.fillRect(0, 0, 1536, 192)
    c.strokeStyle = '#c89b52'
    c.lineWidth = 8
    c.strokeRect(10, 10, 1516, 172)
    c.fillStyle = '#1e3c5a'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 94px STKaiti,KaiTi,serif'
    c.fillText('北京师范大学庆阳实验学校', 768, 98)
  })
  // Symmetrical gate canopies, school signage, open galleries and the two central courtyards.
  for (const s of [-1, 1]) {
    section = s < 0 ? '北区正门' : '南区正门'
    const z = s * 21,
      front = s < 0 ? -82 : 91
    // Central main gate lintel, monumental piers, school nameplate, and retracted electric gate.
    box(cream, 0, 6.18, z, 13.4, 1.66, 4.2, true)
    box(navy, 0, 7.12, z, 13.8, 0.24, 4.6)
    const signMesh = label(0, 6.18, z - s * 2.16, 11.4, 1.24, gateSign)
    if (s > 0) signMesh.rotation.y = Math.PI
    // Flush floor track for the retractable electric gate, parked open on the west pier so x = 0 stays unobstructed.
    box('#8d979f', 0, 0.015, z, 10.6, 0.018, 0.16)
    box('#a8b4bd', -4.65, 0.72, z, 1.2, 1.44, 0.48, true)
    box(iron, -4.65, 1.48, z, 1.28, 0.1, 0.56)
    for (const side of [-1, 1]) {
      section = s < 0 ? '北区正门' : '南区正门'
      const x = side * 21
      box(gold, side * 6.1, 2.7, z, 1.6, 5.4, 6.8, true)
      box('#cfc4ae', side * 6.1, 0.34, z, 1.84, 0.68, 7.04)
      roof(x, 7.7, z, 30, 10, 1.54)
      box(cream, x, 6.2, z, 29, 1.8, 8, true)
      for (const dx of [-12, 0, 12])
        for (const dz of [-2.9, 2.9]) box('#f2f0e5', x + dx, 2.8, z + dz, 1.12, 5.6, 1.12, true)
      for (const bx of [14, 17.5]) {
        pole('#7e8b94', side * bx, 0, z, 0.09, 0.92, 0.08)
        block(side * bx, z, 0.2, 0.2, 0.95)
      }
      box('#f6e9d4', side * 33, 1.95, z - 6 * s, 12, 3.9, 6, true)
      box('#52778a', side * 33, 2.1, z - 9.05 * s, 10, 1.6, 0.24)
      roof(side * 33, 4.1, z - 6 * s, 14, 7, 1.1)
      section = s < 0 ? '北区连廊' : '南区连廊'
      box(gold, side * 5.25, 4.6, front, 2.05, 9.2, 8, true)
      box(cream, side * 5.25, 0.36, front, 2.27, 0.72, 8.18)
      for (const off of [0, 1, 2, 3])
        box(cream, side * 5.25, 6.1 + off * 0.68, front - 4.04 * s, 0.54, 0.38, 0.14)
      // Side bridge window strips on the elevated corridor wings linking left/right teaching halls.
      for (const face of [-1, 1]) {
        box('#5e8296', side * 10.2, 5.45, front + face * 3.04, 7.2, 0.88, 0.08)
        for (const mx of [-2.4, 0, 2.4]) box('#354456', side * 10.2 + mx, 5.45, front + face * 3.08, 0.08, 0.94, 0.08)
      }
      for (const depth of [19, 25, 32]) {
        box(gold, side * 56, 2.54, front + s * depth, 1.16, 5.08, 1.16, true)
      }
      box(cream, side * 56, 5, front + s * 24, 4.4, 0.88, 21, true)
      // Inner courtyard planters with granite curbs and solid collision.
      for (const dz of [12, 25]) {
        const hz = front + dz * s
        box('#c5baa4', side * 21, 0.16, hz, 26.2, 0.32, 9.2, true)
        box('#5a8538', side * 21, 0.42, hz, 25.2, 0.52, 8.2, true)
        box('#6e973e', side * 21, 0.64, hz, 24.4, 0.16, 7.4)
      }
      for (const u of [-1, 1]) {
        const band = new T.BoxGeometry(59, 0.022, 2.5).rotateY(u * 0.54)
        part(band, '#f4d9b5', side * 36, 0.027, s * 50)
      }
      for (const x of [12, 26, 40, 54]) {
        const px = x * side
        pole('#536776', px, 0, s * 65, 0.13, 6.8)
        pole('#e05137', px, 1.3, s * 65, 0.22, 5.8)
        pole('#f5c75a', px, 6.94, s * 65, 0.45, 0.32, 0.23)
        block(px, s * 65, 0.4, 0.4, 7)
      }
    }
    box(cream, 0, 5.45, front, 31, 1.88, 6, true)
    box('#58817c', 0, 6.44, front, 31, 0.26, 6.23)
    box(gold, 0, 8, front, 12, 3.54, 7.92, true)
    roof(0, 10, front, 14, 10, 1.76)
    // Upper corridor windows on BOTH plaza-facing and courtyard-facing facades.
    for (const face of [-1, 1]) {
      box('#638496', 0, 7.63, front + face * 4, 7.8, 1.53, 0.17)
      for (let i = -3; i <= 3; i++) box('#354456', i, 7.63, front + face * 4.12, 0.063, 1.61, 0.12)
    }
    // Symmetrical open pillared connectors on the side of the inner court.
    for (const side of [-1, 1]) {
      const rear = s < 0 ? -129 : 143
      const cx = side * 36,
        cz = rear - 6 * s
      box('#f3e6c9', cx, 4.6, cz, 22, 1.1, 5, true)
      for (const dx of [-7, 0, 7]) box(gold, cx + side * dx, 2, cz, 0.78, 4, 0.78, true)
    }
  }
  // Abstract red ribbons on the tapered plinth seen in the four-storey plaza.
  section = '南区红色雕塑'
  const red = '#d4281a'
  box('#b5aa94', 0, 0.006, 54.5, 12.2, 0.014, 17.5)
  box('#ded3bd', 0, 0.009, 54.5, 11.4, 0.014, 16.7)
  box('#cfc4ae', 0, 0.08, 52, 9.2, 0.16, 6.2, true)
  box('#778882', 0, 0.24, 52, 8, 0.32, 5, true)
  pole('#66838a', 0, 0.4, 52, 0.72, 3.75, 1.72)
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
  // North plaza centerpiece: granite plinth, motto stone, traditional bronze bell, and stone-curbed planters.
  section = '北区校训石'
  const graniteLight = '#cfc4ae',
    graniteMid = '#b5aa94',
    graniteDark = '#7d766b',
    graniteCap = '#e2d8c3'
  // Flush ceremonial granite border framing the motto stone and bell axis.
  box(graniteMid, 0, 0.006, -54.75, 12.2, 0.014, 18.5)
  box('#ded3bd', 0, 0.009, -54.75, 11.4, 0.014, 17.7)
  // Two-step granite pedestal under the motto stone (both steps <= 0.221m so players can step onto the apron).
  box(graniteLight, 0, 0.08, -53.85, 12.16, 0.16, 3.24, true)
  box(graniteDark, 0, 0.165, -52.27, 12.16, 0.02, 0.08)
  box(graniteDark, 0, 0.165, -55.43, 12.16, 0.02, 0.08)
  box(graniteMid, 0, 0.25, -53.85, 11.68, 0.18, 2.48, true)
  box(graniteDark, 0, 0.355, -53.85, 11.42, 0.04, 2.2)
  const stone = new T.Shape()
  stone.moveTo(-5.7, 0)
  stone.lineTo(-5.2, 1.21)
  stone.lineTo(-4.73, 1.82)
  stone.lineTo(-0.62, 2.52)
  stone.lineTo(3.42, 2.27)
  stone.lineTo(5.01, 1.82)
  stone.lineTo(5.65, 0.18)
  stone.lineTo(5.2, 0)
  stone.closePath()
  part(
    new T.ExtrudeGeometry(stone, { depth: 1.6, bevelThickness: 0.21, bevelSize: 0.18, bevelSegments: 3 }),
    '#e7d4b3',
    0,
    0.5,
    -54.6,
  )
  // Sculpted stone backing shoulder so the rear face has natural depth when viewed from the bell side.
  const stoneBack = new T.Shape()
  stoneBack.moveTo(-4.2, 0)
  stoneBack.lineTo(-3.6, 1.05)
  stoneBack.lineTo(-0.7, 1.82)
  stoneBack.lineTo(2.8, 1.62)
  stoneBack.lineTo(4.0, 0.92)
  stoneBack.lineTo(4.3, 0)
  stoneBack.closePath()
  part(
    new T.ExtrudeGeometry(stoneBack, { depth: 0.26, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 2 }),
    '#dcc7a4',
    0,
    0.46,
    -54.82,
  )
  block(0, -53.8, 11.4, 2.1, 3.22, 0.34)
  const motto = paint(1536, 250, (c) => {
    c.fillStyle = '#30271f'
    c.textAlign = 'center'
    c.font = 'bold 148px STKaiti,KaiTi,serif'
    c.fillText('守正出新  止于至善', 768, 174)
  })
  label(0, 1.6, -52.73, 9.9, 1.6, motto)

  section = '北区铜钟'
  const bellZ = -60,
    bellBaseY = 0.68,
    bronzeDark = '#271f22',
    bronzeTrim = '#3b2d24',
    bronzeBody = '#513d31',
    bronzeStud = '#967042'
  // Octagonal two-step stone platform (flat edges aligned to N/S/E/W) plus bronze seating collar.
  part(new T.CylinderGeometry(2.86, 2.96, 0.18, 8).rotateY(Math.PI / 8), graniteLight, 0, 0.09, bellZ)
  block(0, bellZ, 5.26, 5.26, 0.18)
  part(new T.CylinderGeometry(2.36, 2.46, 0.2, 8).rotateY(Math.PI / 8), graniteMid, 0, 0.28, bellZ)
  block(0, bellZ, 4.34, 4.34, 0.38)
  part(new T.CylinderGeometry(1.94, 2.04, 0.24, 16), graniteDark, 0, 0.5, bellZ)
  part(new T.CylinderGeometry(1.78, 1.84, 0.08, 16), bronzeDark, 0, 0.65, bellZ)
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const px = sx * 1.68,
        pz = bellZ + sz * 1.68
      box(graniteMid, px, 0.4, pz, 0.32, 0.44, 0.32, true)
      box(graniteCap, px, 0.65, pz, 0.38, 0.06, 0.38)
    }
  // Flared-mouth traditional bronze bell body using LatheGeometry.
  const bellProfile = [
    [1.82, 0.0],
    [1.86, 0.08],
    [1.79, 0.32],
    [1.66, 0.64],
    [1.56, 1.65],
    [1.41, 2.95],
    [1.22, 4.18],
    [1.04, 4.92],
    [0.82, 5.22],
    [0.44, 5.34],
    [0.02, 5.36],
  ].map(([r, y]) => new T.Vector2(r, y))
  part(new T.LatheGeometry(bellProfile, 20), bronzeBody, 0, bellBaseY, bellZ)
  // Bell rim flare band and scalloped lotus-petal tabs around the lower skirt.
  part(new T.CylinderGeometry(1.81, 1.88, 0.14, 20), bronzeTrim, 0, bellBaseY + 0.09, bellZ)
  for (let j = 0; j < 16; j++) {
    const a = (2 * Math.PI * j) / 16,
      r = 1.81
    part(
      new T.BoxGeometry(0.32, 0.26, 0.07).rotateY(a),
      bronzeStud,
      Math.sin(a) * r,
      bellBaseY + 0.3,
      bellZ + Math.cos(a) * r,
    )
  }
  // Four horizontal chord ribs and four cardinal vertical ribs dividing the bell panels.
  const ribs: [number, number][] = [
    [0.72, 1.69],
    [1.92, 1.54],
    [3.18, 1.39],
    [4.42, 1.19],
  ]
  for (const [ry, rr] of ribs) part(new T.CylinderGeometry(rr, rr + 0.02, 0.13, 20), bronzeDark, 0, bellBaseY + ry, bellZ)
  for (let j = 0; j < 4; j++) {
    const a = (Math.PI * j) / 2
    part(
      new T.BoxGeometry(0.11, 3.72, 0.1).rotateZ(0).rotateX(-0.125).rotateY(a),
      bronzeTrim,
      Math.sin(a) * 1.43,
      bellBaseY + 2.58,
      bellZ + Math.cos(a) * 1.43,
    )
    // Cardinal striking medallions (撞钟花座) on N/S/E/W faces.
    part(
      new T.CylinderGeometry(0.25, 0.28, 0.08, 12).rotateX(Math.PI / 2).rotateY(a),
      bronzeStud,
      Math.sin(a) * 1.62,
      bellBaseY + 1.16,
      bellZ + Math.cos(a) * 1.62,
    )
    part(
      new T.CylinderGeometry(0.14, 0.15, 0.1, 10).rotateX(Math.PI / 2).rotateY(a),
      bronzeDark,
      Math.sin(a) * 1.64,
      bellBaseY + 1.16,
      bellZ + Math.cos(a) * 1.64,
    )
  }
  // Three tiers of bronze bosses (钟乳) seated cleanly on the tapered body.
  const bossRows: [number, number][] = [
    [1.34, 1.59],
    [2.56, 1.45],
    [3.8, 1.28],
  ]
  for (const [by, br] of bossRows)
    for (let j = 0; j < 16; j++) {
      if (j % 4 === 0) continue
      const a = (2 * Math.PI * j) / 16
      part(
        new T.SphereGeometry(0.115, 8, 6),
        bronzeStud,
        Math.sin(a) * br,
        bellBaseY + by,
        bellZ + Math.cos(a) * br,
      )
    }
  // Crown collar and traditional arched suspension loop (钟钮 / 提梁) atop the bell.
  part(new T.CylinderGeometry(0.66, 0.84, 0.18, 16), bronzeTrim, 0, bellBaseY + 5.36, bellZ)
  part(new T.TorusGeometry(0.46, 0.115, 8, 16, Math.PI), bronzeTrim, 0, bellBaseY + 5.44, bellZ)
  part(new T.TorusGeometry(0.46, 0.115, 8, 16, Math.PI).rotateY(Math.PI / 2), bronzeTrim, 0, bellBaseY + 5.44, bellZ)
  part(new T.CylinderGeometry(0.11, 0.19, 0.34, 10), bronzeStud, 0, bellBaseY + 6.02, bellZ)
  part(new T.SphereGeometry(0.13, 8, 6), bronzeStud, 0, bellBaseY + 6.22, bellZ)
  block(0, bellZ, 3.68, 3.68, bellBaseY + 6.3, 0.38)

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
        for (const dz of [-len / 2 + 0.1, len / 2 - 0.1]) box(graniteCap, x + dx, 0.45, cz + dz, 0.22, 0.08, 0.22)
      // Dark soil and layered clipped hedge core inside the curb.
      box('#5b4a3a', x, 0.36, cz, w - 0.32, 0.08, len - 0.32)
      box('#5c8535', x, 0.46, cz, w - 0.38, 0.16, len - 0.42)
      box('#6e973e', x, 0.55, cz, w - 0.58, 0.1, len - 0.72)
      block(x, cz, w + 0.04, len + 0.04, 0.58)
      for (let j = 0; j < 40; j++) {
        const fz = cz - (len / 2 - 0.6) + (j / 39) * (len - 1.2) + (rand() - 0.5) * 0.24
        const fx = x + (rand() - 0.5) * 0.68
        const r = 0.15 + rand() * 0.1
        const c = j % 5 === 0 ? '#ffc855' : j % 3 === 0 ? '#d85c2a' : j % 4 === 0 ? '#5d8a35' : '#b53b23'
        part(new T.IcosahedronGeometry(r, 0), c, fx, 0.58 + rand() * 0.09, fz)
      }
    }
  // Two unequal oval tracks, with regulation-style pitch markings sized to each field.
  for (const f of fields) {
    const { x, z, w, d, fw, fd, lanes } = f
    section = z < 0 ? '北区运动场' : '南区运动场'
    const tex = paint(1024, 2048, (c) => {
      c.scale(1024 / w, 2048 / d)
      c.translate(w / 2, d / 2)
      c.fillStyle = '#518269'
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
      oval(r, '#ba5141')
      c.lineWidth = 0.095
      c.strokeStyle = '#ffded0'
      for (let i = 0; i <= lanes; i++) oval(r - 0.2 - i * 1.12, '')
      oval(r - lanes * 1.12 - 0.32, '#528758')
      for (let i = 0; i < 16; i++) {
        c.fillStyle = i % 2 ? '#50894a' : '#428047'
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
    part(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat('#ffffff', tex), x, 0.029, z)
    for (const s of [-1, 1]) {
      const gz0 = z + (s * fd) / 2,
        gzBack = gz0 + s * 1.4
      for (const j of [-1, 1]) {
        pole(cream, x + 3.66 * j, 0, gz0, 0.075, 2.44)
        block(x + 3.66 * j, gz0, 0.15, 0.15, 2.44)
        pole(cream, x + 3.66 * j, 0, gzBack, 0.055, 2.38)
        box(cream, x + 3.66 * j, 2.4, (gz0 + gzBack) / 2, 0.09, 0.09, 1.4)
        box(cream, x + 3.66 * j, 0.06, (gz0 + gzBack) / 2, 0.09, 0.09, 1.4)
      }
      box(cream, x, 2.44, gz0, 7.48, 0.15, 0.15, true)
      box(cream, x, 2.38, gzBack, 7.42, 0.09, 0.09)
      box(cream, x, 0.06, gzBack, 7.42, 0.09, 0.09)
      block(x, gzBack, 7.36, 0.14, 2.4)
      for (let k = -3; k <= 3; k++) pole('#e9ece8', x + k * 1.05, 0.08, gzBack, 0.018, 2.3)
    }
    // Low trackside guardrail along straight edges with wide open central & end access gaps.
    for (const side of [-1, 1]) {
      const rx = x + side * (w / 2 + 1.0)
      for (const dz of [-0.27, 0.27]) {
        const rz = z + d * dz,
          segLen = d * 0.18
        box('#3f6b56', rx, 0.92, rz, 0.08, 0.07, segLen, true)
        box('#3f6b56', rx, 0.48, rz, 0.06, 0.05, segLen)
        for (let k = -2; k <= 2; k++) pole('#3f6b56', rx, 0, rz + (k * segLen) / 4, 0.045, 0.96)
      }
    }
    for (const side of [-1, 1])
      for (const dz of [-0.26, 0.26]) {
        const px = x + side * (w / 2 + 2),
          pz = z + d * dz
        pole(iron, px, 0, pz, 0.17, 19, 0.088)
        block(px, pz, 0.34, 0.34, 19)
        box(iron, px, 19, pz, 0.44, 1.2, 3.1)
        for (const dd of [-1, 0, 1]) box(cream, px - side * 0.26, 19, pz + dd, 0.12, 0.96, 0.8)
      }
  }
  // [APPROXIMATE/REPLACEABLE] Stepped walk-up spectator bleachers & covered rostrums along the west side of both tracks.
  for (const bl of bleachers) {
    section = bl.name
    const tierW = bl.tiers === 5 ? 1.15 : 1.05,
      frontX = bl.x + bl.w / 2,
      backX = bl.x - bl.w / 2,
      topY = bl.tiers * 0.2
    for (let t = 0; t < bl.tiers; t++) {
      const h = 0.2 * (t + 1),
        tx = frontX - (t + 0.5) * tierW
      box(t % 2 === 0 ? graniteLight : graniteMid, tx, h / 2, bl.z, tierW, h, bl.d, true)
      box(['#d45a3a', '#3c6e91', '#e4ab60'][t % 3], tx - 0.16, h + 0.03, bl.z, 0.32, 0.06, bl.d - 2.4)
    }
    const deckW = bl.w - bl.tiers * tierW
    const deckX = backX + deckW / 2
    box(graniteLight, deckX, topY / 2, bl.z, deckW, topY, bl.d, true)
    // Solid rear retaining wall and north/south end guard walls on top deck.
    box(cream, backX + 0.22, topY + 0.95, bl.z, 0.44, 1.9, bl.d, true)
    box(graniteDark, backX + 0.22, topY + 1.94, bl.z, 0.54, 0.12, bl.d + 0.1)
    for (const end of [-1, 1]) {
      const ez = bl.z + end * (bl.d / 2 - 0.16)
      box(graniteMid, bl.x, topY / 2 + 0.32, ez, bl.w, topY + 0.64, 0.32, true)
    }
    // Central covered rostrum canopy (主席台顶棚) with clear walk-under height.
    const canopyLen = bl.tiers === 5 ? 20 : 14
    const canopyY = topY + 3.45
    for (const dz of [-canopyLen / 2 + 0.8, -canopyLen / 6, canopyLen / 6, canopyLen / 2 - 0.8]) {
      box(navy, backX + 0.68, topY + 1.72, bl.z + dz, 0.34, 3.44, 0.34, true)
      box(iron, bl.x + 0.3, canopyY - 0.24, bl.z + dz, bl.w * 0.82, 0.16, 0.16)
    }
    box(cream, bl.x + 0.25, canopyY, bl.z, bl.w * 0.96, 0.26, canopyLen, true)
    box(navy, bl.x + 0.25, canopyY + 0.2, bl.z, bl.w * 1.0, 0.16, canopyLen + 0.4)
    // Twin rostrum front guardrails flanking a 2.2m central walk-up entrance onto the covered deck.
    for (const side of [-1, 1]) {
      box(iron, frontX - bl.tiers * tierW + 0.12, topY + 0.52, bl.z + side * 2.8, 0.08, 1.04, 3.2, true)
      box(cream, frontX - bl.tiers * tierW + 0.12, topY + 1.04, bl.z + side * 2.8, 0.14, 0.06, 3.24)
    }
  }
  const sports = mat(
    '#ffffff',
    paint(400, 800, (c) => {
      c.fillStyle = '#c57561'
      c.fillRect(0, 0, 400, 800)
      c.fillStyle = '#4b9487'
      c.fillRect(19, 42, 362, 716)
      c.strokeStyle = '#fff2d6'
      c.lineWidth = 4
      c.strokeRect(19, 42, 362, 716)
      for (const s of [-1, 1]) {
        c.beginPath()
        c.arc(200, 400 + 304 * s, 159, 0, Math.PI * 2)
        c.stroke()
        c.fillStyle = '#c96444'
        c.fillRect(140, 400 + s * 358, 120, -s * 144)
        c.strokeRect(140, 400 + s * 358, 120, -s * 144)
      }
      c.strokeRect(19, 400, 362, 1)
      c.beginPath()
      c.arc(200, 400, 46, 0, Math.PI * 2)
      c.stroke()
    }),
  )
  for (const { x, z } of courts) {
    section = z < 0 ? '北区球场' : '南区球场'
    part(new T.PlaneGeometry(17, 31).rotateX(-Math.PI / 2), sports, x, 0.031, z)
    for (const s of [-1, 1]) {
      box(iron, x, 1.67, z + s * 14.25, 0.16, 3.34, 0.16, true)
      box(cream, x, 3.54, z + s * 13.8, 1.82, 1.04, 0.1)
      box(iron, x, 3.3, z + s * 14.03, 0.13, 0.12, 0.46)
      part(new T.TorusGeometry(0.23, 0.026, 6, 24).rotateX(Math.PI / 2), red, x, 3.09, z + s * 13.49)
    }
  }
  // [APPROXIMATE/REPLACEABLE] Outer steel court fence frames with wide open walk-in entrances facing campus roads.
  const fenceGreen = '#2e5d47'
  section = '北区球场'
  for (const dz of [-149, -53]) {
    box(fenceGreen, -101, 3.15, dz, 17.6, 0.08, 0.08)
    box(fenceGreen, -101, 0.18, dz, 17.6, 0.1, 0.08)
    for (let i = -2; i <= 2; i++) {
      pole(fenceGreen, -101 + i * 4.4, 0, dz, 0.05, 3.2)
      block(-101 + i * 4.4, dz, 0.14, 0.14, 3.2)
    }
    block(-101, dz, 17.6, 0.12, 3.2)
  }
  // West fence separating North courts from North track (leave east side open toward x = -78 road).
  for (const cz of [-133, -101, -69]) {
    box(fenceGreen, -109.8, 3.15, cz, 0.08, 0.08, 30)
    box(fenceGreen, -109.8, 0.18, cz, 0.08, 0.1, 30)
    for (let k = -3; k <= 3; k++) pole(fenceGreen, -109.8, 0, cz + k * 5, 0.05, 3.2)
    block(-109.8, cz, 0.14, 30, 3.2)
  }
  section = '南区球场'
  // West & east end fences of South 5-court bank (north & south sides stay open for free walk-in).
  for (const fx of [-196.8, -107.2]) {
    box(fenceGreen, fx, 3.15, 40, 0.08, 0.08, 31.4)
    box(fenceGreen, fx, 0.18, 40, 0.08, 0.1, 31.4)
    for (let k = -3; k <= 3; k++) pole(fenceGreen, fx, 0, 40 + k * 5.2, 0.05, 3.2)
    block(fx, 40, 0.14, 31.4, 3.2)
  }
  section = '体育馆'
  const { x: gx, z: gz, w: gw, d: gd } = gym
  // Seal the narrow vertical seam between the two folded-roof halves above the entrance lobby.
  box(gold, gx, 8.8, gz, 1.0, 5.8, gd, true)
  // Folded pair of roof planes over tall glass bays, facing the smaller pitch.
  for (const s of [-1, 1]) {
    const x = gx + (s * gw) / 4
    box(gold, x, 5.8, gz, gw / 2 - 0.8, 11.6, gd, true)
    const profile = new T.Shape()
    profile.moveTo(-22.6, 0)
    profile.lineTo(22.6, 0)
    profile.lineTo(22.6, 3.4 + s * 3.1)
    profile.lineTo(-22.6, 3.4 - s * 3.1)
    profile.closePath()
    part(new T.ExtrudeGeometry(profile, { depth: gd, bevelEnabled: false }), gold, x, 11.6, gz - gd / 2)
    part(new T.BoxGeometry(47.5, 0.54, gd + 2).rotateZ(s * 0.136), navy, x, 15.3, gz)
    for (let i = -4; i <= 4; i++) {
      const h = 13 + i * s * 0.61
      box('#6c90a2', x + i * 4.35, 1 + h / 2, gz + gd / 2, 3.34, h, 0.23)
      box('#31566b', x + i * 4.35, 1 + h / 2, gz + gd / 2 + 0.13, 0.12, h, 0.12)
      for (let j = 1; j < h / 2.3; j++)
        box('#27485e', x + i * 4.35, j * 2.3 + 1, gz + gd / 2 + 0.13, 3.36, 0.1, 0.16)
    }
  }
  box(iron, gx, 3, gz + gd / 2, 7, 6, 1, true)
  for (const dx of [-2.4, -0.8, 0.8, 2.4]) {
    box('#528198', gx + dx, 1.69, gz + gd / 2 + 0.54, 1.48, 3.26, 0.07)
    box('#d6d6c6', gx + dx + 0.54, 1.28, gz + gd / 2 + 0.63, 0.08, 0.73, 0.09)
  }
  // Two-step granite entrance platform, canopy support columns, and fascia sign for the gymnasium.
  box(graniteLight, gx, 0.08, gz + gd / 2 + 1.4, 11.4, 0.16, 3.0, true)
  box(graniteMid, gx, 0.24, gz + gd / 2 + 1.1, 10.4, 0.16, 2.1, true)
  box(cream, gx, 3.62, gz + gd / 2 + 0.73, 8.7, 0.24, 2.3, true)
  for (const dx of [-3.9, 3.9]) box(cream, gx + dx, 1.97, gz + gd / 2 + 1.65, 0.42, 3.3, 0.42, true)
  const gymSign = paint(512, 128, (c) => {
    c.fillStyle = '#f5ebd2'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 74px STKaiti,KaiTi,serif'
    c.fillText('体  育  馆', 256, 66)
  })
  label(gx, 4.95, gz + gd / 2 + 0.54, 4.6, 1.15, gymSign)
  for (const s of [-1, 1]) {
    section = s < 0 ? '北区台阶' : '南区台阶'
    const edge = s < 0 ? -122.5 : 136.5
    for (let j = 0; j < 6; j++) {
      const h = 0.17 * (j + 1)
      box('#e2d6be', 0, h / 2, edge - s * (4.2 - 0.4 * j), 10, h, 0.4, true)
    }
    box(cream, 0, 0.51, edge - s, 10, 1.02, 2, true)
    for (const dx of [-3, -1, 1, 3]) {
      box(iron, dx, 2.95, edge - s * 0.28, 1.97, 3.87, 0.61, true)
      box('#668d9f', dx, 3.03, edge - s * 0.62, 1.81, 3.5, 0.12)
      box(cream, dx + 0.64, 2.47, edge - s * 0.72, 0.07, 0.76, 0.09)
    }
    box(cream, 0, 5.18, edge - 1.28 * s, 11, 0.32, 3, true)
    // Portico columns supporting the entrance canopy and cheek walls flanking the 6 steps.
    for (const side of [-1, 1]) {
      box(cream, side * 4.68, 3.05, edge - s * 1.85, 0.56, 4.06, 0.56, true)
      box(graniteMid, side * 5.2, 0.62, edge - s * 3.1, 0.4, 1.24, 2.6, true)
      box(graniteCap, side * 5.2, 1.27, edge - s * 3.1, 0.46, 0.06, 2.66)
    }
  }
  // [APPROXIMATE/REPLACEABLE] Exterior entrance canopies & doors for rear yard halls and west dormitory courtyards.
  for (const s of [-1, 1]) {
    section = s < 0 ? '北区后院入口' : '南区后院入口'
    const rearEntrances: [number, number, number][] = [
      [-42, s * 163.5, -s],
      [36, s * 159.0, -s],
      [-38, s * 205.5, -s],
      [36, s * 203.5, -s],
    ]
    for (const [ex, ez, dir] of rearEntrances) {
      box(graniteLight, ex, 0.08, ez + dir * 0.6, 7.2, 0.16, 1.2, true)
      box(iron, ex, 1.85, ez + dir * 0.18, 5.4, 3.4, 0.36, true)
      for (const dx of [-1.6, 0, 1.6]) box('#5d869b', ex + dx, 1.75, ez + dir * 0.38, 1.38, 2.9, 0.08)
      box(cream, ex, 3.72, ez + dir * 0.72, 6.8, 0.26, 1.44, true)
      for (const side of [-1, 1]) box(cream, ex + side * 2.9, 1.9, ez + dir * 1.05, 0.34, 3.48, 0.34, true)
    }
    section = s < 0 ? '北区西楼入口' : '南区西楼入口'
    for (const cz of [43, 119, 195]) {
      const ex = -254.5,
        ez = s * cz
      box(graniteLight, ex + 1.0, 0.08, ez, 2.0, 0.16, 6.8, true)
      box(iron, ex + 0.18, 1.8, ez, 0.36, 3.3, 4.8, true)
      for (const dz of [-1.2, 0, 1.2]) box('#5d869b', ex + 0.38, 1.7, ez + dz, 0.08, 2.8, 1.05)
      box(cream, ex + 1.0, 3.58, ez, 2.0, 0.24, 6.2, true)
      for (const side of [-1, 1]) box(cream, ex + 1.78, 1.82, ez + side * 2.65, 0.32, 3.32, 0.32, true)
    }
  }
  section = '场地围墙'
  for (const x of [-282, 128]) for (const s of [-1, 1]) box(cream, x, 1.1, s * 128, 0.7, 2.2, 235, true)
  for (const s of [-1, 1]) box(cream, -77, 1.1, s * 248, 410, 2.2, 0.6, true)
  section = '路灯和长椅'
  function bench(x: number, z: number, facing = (-Math.sign(x || 1) * Math.PI) / 2) {
    seats.push({ x, z, heading: facing })
    const backX = -Math.sin(facing) * 0.285,
      backZ = Math.cos(facing) * 0.285
    const vertical = Math.abs(Math.sin(facing)) > 0.7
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
  for (const x of [-15, 15]) for (const z of [-49, -60, 49, 60]) bench(x, z)
  // Additional campus resting benches: courtside, west dorm courtyards, rear yards, and gym forecourt.
  for (const z of [-133, -101, -69]) bench(-84.5, z, -Math.PI / 2)
  for (const x of [-170, -134]) bench(x, 22.8, Math.PI)
  for (const s of [-1, 1]) {
    for (const cz of [43, 119, 195]) bench(-222, s * (cz - 6.5), s < 0 ? Math.PI : 0)
    bench(-10, s * 154.5, s < 0 ? 0 : Math.PI)
    bench(10, s * 154.5, s < 0 ? 0 : Math.PI)
  }
  bench(-125, -161.2, Math.PI)
  bench(-151, -161.2, Math.PI)
  function lamp(x: number, z: number) {
    pole(iron, x, 0, z, 0.17, 0.58, 0.11)
    pole(iron, x, 0.57, z, 0.068, 3.16, 0.045)
    pole(iron, x, 3.68, z, 0.11, 0.16, 0.225)
    pole('#fff6c6', x, 3.84, z, 0.19, 0.45, 0.235)
    pole(iron, x, 4.29, z, 0.31, 0.22, 0.03)
    block(x, z, 0.25, 0.25, 4.5)
  }
  for (const x of [-8.6, 8.6]) for (const z of [-68, -57, -46, -35, 35, 46, 57, 68]) lamp(x, z)
  // Streetlights along central avenue, west/east campus spine roads, and rear yards.
  for (const s of [-1, 1]) {
    for (const x of [-256, -228, -176, -142, -108, -74, -46, 46, 74, 106]) lamp(x, s * 9.0)
    for (const z of [43, 82, 119, 157, 195, 232]) lamp(-200.2, s * z)
    for (const z of [48, 96, 144, 192]) lamp(-74.2, s * z)
  }

  // Campus street props, road decals, bulletin boards, wayfinding signs, bike sheds, and parked roadside cars.
  section = '校园设施与街道细节'
  // Road decals: yellow-black speed bumps flanking crosswalks, manhole covers, and curb storm grates.
  for (const sx of [-10.5, 10.5, -214.5, -193.5])
    for (let k = -8; k <= 8; k++) box(k % 2 ? '#e6b834' : '#2a2f34', sx, 0.018, k * 0.9, 0.38, 0.036, 0.88)
  for (let x = -260; x <= 110; x += 28) {
    if (Math.abs(x) < 12 || Math.abs(x + 204) < 12) continue
    part(new T.CylinderGeometry(0.4, 0.42, 0.02, 12), '#485056', x, 0.01, -2.2)
    for (const s of [-1, 1]) box('#3a4248', x + 4, 0.01, s * 8.1, 0.72, 0.02, 0.4)
  }
  // Dual-compartment street trash bins placed cleanly near plaza benches, gates, and dorm walkways.
  function trashBin(x: number, z: number) {
    box('#3c4b57', x, 0.46, z, 0.84, 0.92, 0.44, true)
    box('#3f7f4c', x - 0.2, 0.46, z, 0.36, 0.76, 0.46)
    box('#356794', x + 0.2, 0.46, z, 0.36, 0.76, 0.46)
    box(iron, x, 0.96, z, 0.9, 0.08, 0.5)
  }
  for (const s of [-1, 1]) {
    for (const side of [-1, 1]) {
      trashBin(side * 15.2, s * 46.8)
      trashBin(side * 15.2, s * 62.2)
      trashBin(side * 10.4, s * 23.6)
    }
    trashBin(-224.2, s * 36.5)
    trashBin(-224.2, s * 112.5)
  }
  trashBin(-122.4, -161.2)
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
      c.fillStyle = '#ffffffcc'
      c.fillRect(cx + 12, 174, 124, 14)
      c.fillRect(cx + 12, 196, 92, 12)
      c.fillStyle = '#fffaf0'
      c.font = 'bold 20px sans-serif'
      c.fillText(txt, cx + 74, 118)
    }
  })
  function noticeBoard(x: number, z: number, facingSouth: boolean) {
    for (const dx of [-2.0, 2.0]) box(iron, x + dx, 1.28, z, 0.14, 2.56, 0.14, true)
    box(iron, x, 1.48, z, 4.1, 1.65, 0.18, true)
    box('#528198', x, 1.48, z + (facingSouth ? 0.1 : -0.1), 3.84, 1.44, 0.04)
    const m = label(x, 1.48, z + (facingSouth ? 0.13 : -0.13), 3.76, 1.38, posterTex)
    if (!facingSouth) m.rotation.y = Math.PI
    box(navy, x, 2.58, z, 4.6, 0.18, 0.88, true)
    box(cream, x, 2.46, z, 4.4, 0.1, 0.72)
  }
  noticeBoard(-14.2, -37.5, true)
  noticeBoard(14.2, -37.5, true)
  noticeBoard(-14.2, 37.5, false)
  noticeBoard(14.2, 37.5, false)
  noticeBoard(-94, -162.2, true)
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
    for (const [i, line] of ['↑ 教学楼组团', '← 运动场 / 看台', '← 体育馆 / 西楼', '↓ 校区间主路'].entries()) {
      c.fillText(line, 128, 145 + i * 86)
      c.fillStyle = '#ffffff30'
      c.fillRect(28, 174 + i * 86, 200, 2)
      c.fillStyle = '#f5ebd2'
    }
  })
  function signpost(x: number, z: number, rotY = 0) {
    box(graniteMid, x, 0.12, z, 0.92, 0.24, 0.42, true)
    box(navy, x, 1.32, z, 0.82, 2.16, 0.18, true)
    box(gold, x, 2.44, z, 0.88, 0.1, 0.24)
    const f = label(x + Math.sin(rotY) * 0.1, 1.34, z + Math.cos(rotY) * 0.1, 0.72, 1.88, guideTex)
    f.rotation.y = rotY
  }
  signpost(6.8, -32.2, 0)
  signpost(6.8, 32.2, Math.PI)
  signpost(-197.5, -155.2, Math.PI / 2)
  signpost(-197.5, 22.0, Math.PI / 2)
  // [APPROXIMATE/REPLACEABLE] Bicycle/e-bike parking sheds tucked near the main gate flanks.
  function bikeShed(x: number, z: number) {
    const len = 14
    box(graniteLight, x, 0.04, z, len + 0.6, 0.08, 3.6)
    for (const dx of [-6.4, -2.1, 2.1, 6.4]) {
      box(iron, x + dx, 1.25, z - 1.35, 0.14, 2.5, 0.14, true)
      box(iron, x + dx, 2.52, z, 0.12, 0.12, 3.2)
    }
    box('#3d6d8e', x, 2.66, z, len + 0.4, 0.14, 3.4, true)
    box(iron, x, 0.14, z - 1.0, len - 0.8, 0.12, 0.14, true)
    // Stylized parked bicycles/scooters inside the shed.
    const bikeColors = ['#3b6d94', '#c94c38', '#e2a83e', '#4a5560', '#5a8f6a']
    for (let i = 0; i < 8; i++) {
      const bx = x - 5.4 + i * 1.55
      const bc = bikeColors[i % bikeColors.length]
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
    const carMat = mat(paintColor, null, { roughness: 0.22, metalness: 0.45, envMapIntensity: 1.35 })
    box(carMat, x, 0.58, z, 4.35, 0.62, 1.78, true)
    box(carMat, x - dir * 0.22, 1.12, z, 2.25, 0.54, 1.54, true)
    box('#528198', x - dir * 0.22, 1.13, z, 2.32, 0.42, 1.44)
    box('#528198', x - dir * 0.22, 1.13, z, 1.98, 0.42, 1.58)
    for (const dx of [-1.32, 1.32])
      for (const dz of [-0.88, 0.88]) {
        part(new T.CylinderGeometry(0.32, 0.32, 0.2, 12).rotateX(Math.PI / 2), '#222629', x + dx, 0.32, z + dz)
        part(new T.CylinderGeometry(0.18, 0.18, 0.22, 10).rotateX(Math.PI / 2), '#a8b4bd', x + dx, 0.32, z + dz)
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

  // Instanced leaf sprays (upgraded 256x256 organic foliage clusters). Alpha-cut leaves also cast soft shadows.
  const stencil = paint(256, 256, (c) => {
    for (let i = 0; i < 165; i++) {
      const a = rand() * 6.28,
        r = Math.sqrt(rand()) * 108,
        tone = 205 + Math.floor(rand() * 50)
      c.fillStyle = `rgb(${tone},${tone},${tone})`
      c.beginPath()
      c.ellipse(
        128 + Math.cos(a) * r,
        128 + Math.sin(a) * r,
        7 + rand() * 12,
        3.5 + rand() * 5.5,
        a + rand(),
        0,
        Math.PI * 2,
      )
      c.fill()
    }
  })
  const leafMat = mat('#ffffff', stencil, { roughness: 0.88, metalness: 0 })
  leafMat.alphaTest = 0.42
  leafMat.side = T.DoubleSide
  const leaves = new T.InstancedMesh(new T.PlaneGeometry(1, 1), leafMat, 64000)
  let count = 0
  const o = new T.Object3D(),
    color = new T.Color()
  function tuft(x: number, y: number, z: number, r: number, shade: string) {
    if (count >= 64000) return
    o.position.set(x, y, z)
    o.rotation.set(rand() * 3, rand() * 6, rand() * 6)
    o.scale.setScalar(r)
    o.updateMatrix()
    leaves.setMatrixAt(count, o.matrix)
    leaves.setColorAt(count++, color.set(shade).multiplyScalar(0.68 + rand() * 0.56))
  }
  function treeClear(x: number, z: number) {
    if (Math.abs(x + 204) < 8 && Math.abs(z) < 22) return false
    if (x > -192 && x < -84 && z < -152) return false
    if (courts.some((p) => Math.abs(x - p.x) < 10.5 && Math.abs(z - p.z) < 17)) return false
    if (bleachers.some((bl) => Math.abs(x - bl.x) < bl.w / 2 + 2.2 && Math.abs(z - bl.z) < bl.d / 2 + 2.5))
      return false
    if (buildings.some((b) => Math.abs(x - b.x) < b.w / 2 + 1.8 && Math.abs(z - b.z) < b.d / 2 + 1.8)) return false
    return true
  }
  function tree(x: number, z: number, h: number, autumn: boolean) {
    if (!treeClear(x, z)) return
    section = '绿化'
    const bark = '#684936'
    // Granite tree pit & dark soil collar for trees standing on paved plazas and main avenues.
    if ((Math.abs(x) < 73 && Math.abs(z) < 75) || Math.abs(z) < 22) {
      box(graniteMid, x, 0.045, z, 1.46, 0.09, 1.46)
      box('#4c4034', x, 0.055, z, 1.2, 0.08, 1.2)
    }
    pole(bark, x, 0, z, h * 0.052, h * 0.78, h * 0.016)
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
    for (let j = 0; j < 8; j++) {
      const a = j * 2.4,
        dx = Math.cos(a) * h * 0.24,
        dz = Math.sin(a) * h * 0.24,
        dy = h * (0.22 + rand() * 0.19)
      const len = Math.hypot(dx, dy, dz),
        base = h * (0.38 + j * 0.025)
      const g = new T.CylinderGeometry(0.049, h * 0.018, len, 7)
      g.applyQuaternion(
        new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dx, dy, dz).normalize()),
      )
      part(g, bark, x + dx / 2, base + dy / 2, z + dz / 2)
      const shade = autumn
        ? ['#d88824', '#edae26', '#f4c43a', '#ffda46']
        : ['#466c27', '#678626', '#8baa36', '#aec03d']
      for (let k = 0; k < (Math.abs(x) < 67 && Math.abs(z) < 70 ? 26 : 12); k++) {
        const p = rand() * 6.28,
          r = Math.sqrt(rand()) * h * 0.195,
          v = rand()
        tuft(
          x + dx + Math.sin(p) * r,
          base + dy + (v - 0.45) * h * 0.33,
          z + dz + Math.cos(p) * r,
          h * (0.17 + rand() * 0.15),
          shade[Math.floor(v * 4)],
        )
      }
    }
  }
  for (const s of [-1, 1]) {
    for (const side of [-1, 1]) {
      for (const x of [18, 27, 36, 45, 54, 63])
        for (const z of [34, 43, 54, 64]) tree(side * x, s * z, 6 + rand() * 2.8, rand() < 0.26)
      for (const z of [32, 41, 51, 60, 69]) tree(side * 10.4, s * z, 6.9 + rand(), z === 41 || z === 60)
      if (side === 1)
        for (const x of [-272, -209, 84])
          for (let j = 0; j < 12; j++) tree(x, s * (26 + j * 18), 6.3 + rand() * 3, rand() < 0.25)
    }
    for (const x of [-260, -237, -214, -191, -168, -145, -122, -99, -76, -53, 53, 76, 99, 122])
      tree(x, s * 15, 7 + rand() * 2, false)
    for (let i = 0; i < 30; i++) tree(i * 14 - 278, s * 244, 7 + rand() * 3, i % 4 === 0)
  }
  for (const x of [-194, -88, 106])
    for (const s of [-1, 1])
      for (let i = 0; i < 16; i++) tree(x, s * (30 + 13.2 * i), 7.3 + rand() * 1.8, i % 4 === 0)
  leaves.count = count
  leaves.castShadow = true
  leaves.receiveShadow = true
  if (!editable) scene.add(leaves)
  for (let i = 0; i < (editable ? 0 : 720); i++) {
    const x = (rand() - 0.5) * 22,
      z = rand() * 38 - 71
    part(
      new T.CircleGeometry(0.03 + rand() * 0.065, 5)
        .scale(1, 0.53, 1)
        .rotateX(-1.54)
        .rotateY(rand() * 6)
        .toNonIndexed(),
      ['#d08024', '#deac34', '#b28728', '#d8ac41'][i % 4],
      x,
      0.017,
      z,
    )
  }
  const groups = new Map<string, T.Group>()
  for (const [m, geos] of batches) {
    const parts = new Map<string, T.BufferGeometry[]>()
    for (const g of geos) {
      const name = editable ? g.name : '校园'
      if (!parts.has(name)) parts.set(name, [])
      parts.get(name)!.push(g.index ? g.toNonIndexed() : g)
    }
    for (const [name, items] of parts) {
      const mesh = new T.Mesh(mergeGeometries(items), m)
      mesh.castShadow = mesh.receiveShadow = true
      if (!groups.has(name)) {
        const group = new T.Group()
        group.name = name
        groups.set(name, group)
        scene.add(group)
      }
      groups.get(name)!.add(mesh)
    }
  }
  if (editable)
    for (const group of groups.values()) {
      const center = new T.Box3().setFromObject(group).getCenter(new T.Vector3())
      center.y = 0
      group.position.copy(center)
      for (const child of group.children) child.position.sub(center)
    }
  const fall = new T.InstancedMesh(new T.CircleGeometry(0.064, 5), mat('#eaa12e'), 50)
  fall.material.side = T.DoubleSide
  if (!editable) scene.add(fall)
  function animate(t: number, camera: T.Camera) {
    sky.position.copy(camera.position)
    const focus = sun.target.position
    const wide = camera.position.y > 65
    const r = wide ? 373 : 72,
      shadow = sun.shadow.camera
    if (shadow.right !== r) {
      Object.assign(shadow, { left: -r, right: r, top: r, bottom: -r, far: wide ? 1100 : 290 })
      shadow.updateProjectionMatrix()
      sun.shadow.normalBias = wide ? 0.18 : 0.023
    }
    if (wide) focus.set(-56, 0, 0)
    else if (Math.hypot(camera.position.x - focus.x, camera.position.z - focus.z) > 22)
      focus.set(Math.round(camera.position.x), 0, Math.round(camera.position.z))
    sun.position
      .set(64, 90, 54)
      .multiplyScalar(wide ? 4 : 1)
      .add(focus)
    if (scene.fog instanceof T.FogExp2) {
      scene.fog.color.set('#dbe8ec')
      scene.fog.density = 0.0026 / (1 + Math.max(0, camera.position.y - 18) / 50)
    }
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
  }
  return { blocks, seats, animate }
}
