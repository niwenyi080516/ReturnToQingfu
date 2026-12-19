import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Block, Seat } from './motion.ts'

function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function campus(scene: T.Scene) {
  const blocks: Block[] = [],
    seats: Seat[] = []
  let seed = 77
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const mat = (color: string, map: T.Texture | null = null) => new T.MeshLambertMaterial({ color, map })
  const colors = new Map<string, T.Material>()
  const batches = new Map<T.Material, T.BufferGeometry[]>()
  function part(g: T.BufferGeometry, m: string | T.Material, x: number, y: number, z: number) {
    if (typeof m === 'string') {
      if (!colors.has(m)) colors.set(m, mat(m))
      m = colors.get(m)!
    }
    if (!batches.has(m)) batches.set(m, [])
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
    mesh.position.set(x, y, z)
    scene.add(mesh)
  }
  scene.background = new T.Color('#ffedd1')
  scene.fog = new T.FogExp2('#ffead1', 0.011)
  const sun = new T.DirectionalLight('#ffdda3', 2.5)
  sun.position.set(45, 34, 12)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 45, bottom: -45, near: 1, far: 122 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.023
  sun.shadow.bias = -0.00024
  scene.add(sun, new T.HemisphereLight('#fffaff', '#f1bcb3', 1.72))
  const sky = new T.Mesh(
    new T.SphereGeometry(175, 48, 32),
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
      vec3 col=mix(vec3(1.,.868,.669),vec3(.22,.616,.89),smoothstep(.0,.61,h));
      vec2 p=vec2(d.x,d.z)/(h+.055)*2.4;
      float n=noise(p)*.56+noise(2.7*p)*.25+noise(p*5.5)*.13+noise(p*13.)*.06;
      col=mix(col,vec3(1.,.971,.913),smoothstep(.48,.69,n)*smoothstep(.0,.23,h)*.89);
      float r=distance(d,normalize(vec3(.37,.37,-1.)));
      col+=vec3(1.,.69,.32)*(.16/(r+.17)+.35*exp(-9.*r));
      gl_FragColor=vec4(col,1.);
    }`,
    }),
  )
  scene.add(sky)
  function tiles(stone: boolean) {
    const t = paint(512, 512, (c) => {
      c.fillStyle = stone ? '#978b78' : '#955442'
      c.fillRect(0, 0, 512, 512)
      const rows = stone ? 6 : 24,
        cols = stone ? 4 : 12
      for (let j = 0; j < rows; j++)
        for (let i = -1; i < cols; i++) {
          const r = rand() * 16
          c.fillStyle = stone
            ? `rgb(${195 + r},${183 + r},${161 + r})`
            : `rgb(${176 + r},${83 + r},${59 + r})`
          c.fillRect(((i + (j % 2) / 2) * 512) / cols, (j * 512) / rows, 512 / cols - 1.3, 512 / rows - 1.5)
        }
      for (let i = 0; i < 32000; i++) {
        c.fillStyle = rand() < 0.5 ? '#ffffff12' : '#35231211'
        c.fillRect(rand() * 512, rand() * 512, rand() * 3, rand() * 3)
      }
    })
    t.wrapS = t.wrapT = T.RepeatWrapping
    return mat('#ffffff', t)
  }
  const paving = tiles(true),
    brick = tiles(false)
  function tiled(m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const g = new T.BoxGeometry(w, h, d),
      uv = g.getAttribute('uv')
    for (let j = 0; j < uv.count; j++) {
      const side = Math.floor(j / 8)
      uv.setXY(j, (uv.getX(j) * (side === 0 ? d : w)) / 4, (uv.getY(j) * (side === 1 ? d : h)) / 4)
    }
    part(g, m, x, y, z)
  }
  const cream = '#ffecd2',
    rim = '#e4ceac',
    iron = '#324052',
    wood = '#a0572d'
  box('#91ad58', 0, -0.15, 0, 175, 0.26, 148)
  tiled(paving, 0, -0.055, 4, 8.8, 0.11, 52)
  for (const x of [-2.9, 2.9, -4.12, 4.12]) box('#ad8361', x, 0.003, 4, 0.12, 0.006, 52)
  for (const x of [-4.39, 4.39]) box(cream, x, 0.035, 8.25, 0.16, 0.07, 21.5)
  tiled(paving, 0, -0.051, 0, 65, 0.11, 5)
  tiled(paving, 0, -0.05, -16.55, 59, 0.11, 11.1)
  tiled(paving, 0, -0.057, 22.5, 58, 0.11, 7)
  // The front portico and six steps share their dimensions with the colliders.
  for (let k = 0; k < 6; k++) {
    const top = 0.17 * (k + 1)
    box(rim, 0, top / 2, -14.45 - k * 0.4, 10, top, 0.4, true)
    box(cream, 0, top - 0.028, -14.425 - k * 0.4, 10, 0.056, 0.43)
  }
  box(cream, 0, 0.51, -18.35, 12, 1.02, 3.4, true)
  box(cream, 0, 5.06, -18.38, 12, 0.35, 4.6, true)
  box('#aa6044', 0, 5.32, -18.37, 12.25, 0.2, 4.7)
  for (const x of [-5.4, -3.5, 3.5, 5.4]) {
    box(cream, x, 2.91, -17.2, 0.42, 4.02, 0.42, true)
    box(rim, x, 1.26, -17.2, 0.59, 0.52, 0.59)
  }
  const glass = ['#44708a', '#5b8290', '#7699a2', '#456275', '#658391']
  function windowAt(x: number, y: number, z: number, w: number, h: number) {
    box(cream, x, y, z, w + 0.22, h + 0.24, 0.18)
    box(iron, x, y, z + 0.1, w + 0.055, h + 0.065, 0.07)
    for (let j = -1; j <= 1; j++)
      box(glass[Math.floor(rand() * 5)], x + (j * w) / 3, y, z + 0.15, w / 3 - 0.045, h, 0.04)
    box(rim, x, y + 0.42, z + 0.18, w, 0.063, 0.075)
    box(cream, x, y - h / 2 - 0.11, z + 0.08, w + 0.38, 0.14, 0.49)
  }
  function hall(x: number, z: number, w: number, floors: number) {
    const h = floors * 3.42 + 0.72
    tiled(brick, x, h / 2, z - 4.5, w, h, 9)
    block(x, z - 4.5, w, 9, h)
    box(rim, x, 0.41, z - 4.5, w + 0.13, 0.82, 9.16)
    for (let j = 0; j < floors; j++) {
      box(rim, x, 3.42 * (j + 1) + 0.37, z - 4.5, w + 0.32, 0.16, 9.38)
      for (let i = 0; i < Math.floor(w / 3.5); i++)
        windowAt(x + (i - (Math.floor(w / 3.5) - 1) / 2) * 3.5, 2.13 + j * 3.42, z, 2.42, 2.07)
    }
    for (const sign of [-1, 1]) {
      box(cream, x + sign * (w / 2 - 0.32), h / 2, z, 0.42, h, 0.32)
      for (let j = 0; j < floors; j++)
        for (let l = 0; l < 3; l++) {
          const xx = x + (sign * w) / 2,
            yy = 2.13 + j * 3.42
          box(cream, xx, yy, z - 1.5 - l * 3, 0.16, 2.25, 2.1)
          box(glass[(l + j) % 5], xx + sign * 0.1, yy, z - 1.5 - l * 3, 0.07, 2, 1.87)
        }
    }
    box(cream, x, h, z - 4.5, w + 0.7, 0.38, 9.65)
    box('#465266', x, h + 0.3, z - 4.5, w + 0.95, 0.24, 9.82)
  }
  for (const s of [-1, 1]) hall(s * 15, -21.5, 21, 4)
  hall(0, -20.1, 9, 5)
  box(cream, 0, 2.8, -19.76, 6, 4, 0.36)
  for (const x of [-1.8, -0.6, 0.6, 1.8]) {
    box(iron, x, 2.68, -19.5, 1.19, 3.35, 0.24, true)
    box('#517488', x, 2.74, -19.36, 1.08, 3.03, 0.07)
    box(cream, x + 0.43, 2.41, -19.28, 0.04, 0.59, 0.07)
  }
  box('#97452f', 0, 5.25, -16.01, 11, 0.99, 0.23)
  label(
    0,
    5.27,
    -15.88,
    10.2,
    0.85,
    paint(2048, 168, (c) => {
      c.fillStyle = '#ffefb4'
      c.font = 'bold 115px KaiTi,serif'
      c.textAlign = 'center'
      c.fillText('北京师范大学庆阳实验学校', 1024, 122)
    }),
  )
  tiled(brick, 0, 15.37, -20.23, 5.42, 6.7, 1.4)
  box(cream, 0, 18.7, -20.55, 5.95, 0.3, 2.7)
  box(iron, 0, 18.95, -20.55, 6.16, 0.24, 2.94)
  label(
    0,
    15.53,
    -19.49,
    4.22,
    4.22,
    paint(512, 512, (c) => {
      c.translate(256, 256)
      c.fillStyle = '#fff4d8'
      c.strokeStyle = '#303949'
      c.lineWidth = 17
      c.beginPath()
      c.arc(0, 0, 242, 0, Math.PI * 2)
      c.fill()
      c.stroke()
      for (let i = 0; i < 60; i++) {
        c.rotate(Math.PI / 30)
        c.fillStyle = '#303949'
        c.fillRect(-4, -222, 8, i % 5 ? 11 : 33)
      }
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(-94, -75)
      c.lineTo(0, 0)
      c.lineTo(151, -85)
      c.stroke()
    }),
  )
  hall(-22, 13, 10, 3)
  hall(-22, -2.9, 10, 3)
  hall(38, -21, 21, 3)
  // Sports surface, lane markings and goals.
  box('#c76249', 35.5, 0, 5, 35, 0.045, 36)
  box('#50987e', 35.5, 0.024, 5, 26, 0.02, 31)
  for (const x of [19, 20, 21, 22, 23, 48, 49, 50, 51, 52]) box(cream, x, 0.036, 5, 0.068, 0.01, 35)
  for (const z of [-10, 5, 20]) box(cream, 35.5, 0.036, z, 25, 0.01, 0.09)
  part(new T.RingGeometry(3.9, 4, 64).rotateX(-Math.PI / 2).toNonIndexed(), cream, 35.5, 0.044, 5)
  for (const z of [-9.9, 19.9]) {
    for (const x of [32, 39]) {
      pole(cream, x, 0, z, 0.078, 2.5)
      block(x, z, 0.16, 0.16, 2.5)
    }
    box(cream, 35.5, 2.5, z, 7.16, 0.16, 0.16, true)
  }
  for (const x of [-29.5, 53.5]) box(rim, x, 0.77, -2, 0.7, 1.57, 56, true)
  for (const z of [-30.5, 25.5]) box(rim, 12, 0.77, z, 83, 1.57, 0.7, true)

  function bench(x: number, z: number) {
    const s = Math.sign(x)
    seats.push({ x, z, heading: (-s * Math.PI) / 2 })
    for (let i = -2; i <= 2; i++) box(wood, x + i * 0.105, 0.435, z, 0.092, 0.09, 2.36)
    for (let i = 0; i < 3; i++) box(wood, x + s * 0.285, 0.65 + 0.13 * i, z, 0.09, 0.106, 2.36)
    for (const j of [-0.86, 0.86]) {
      box(iron, x, 0.21, z + j, 0.44, 0.41, 0.085)
      box(iron, x + s * 0.25, 0.485, z + j, 0.065, 0.89, 0.065)
    }
    block(x, z, 0.54, 2.35, 0.48)
    block(x + s * 0.285, z, 0.08, 2.35, 0.97)
  }
  for (const x of [-4.88, 4.88]) for (const z of [-6, 5, 13.6]) bench(x, z)
  for (const x of [-4.14, 4.14])
    for (const z of [-9, 2.92, 11, 19.2]) {
      pole(iron, x, 0, z, 0.17, 0.58, 0.11)
      pole(iron, x, 0.57, z, 0.068, 3.16, 0.045)
      pole(iron, x, 3.68, z, 0.11, 0.16, 0.225)
      pole('#fff6c6', x, 3.84, z, 0.19, 0.45, 0.235)
      pole(iron, x, 4.29, z, 0.31, 0.22, 0.03)
      block(x, z, 0.25, 0.25, 4.5)
    }

  // Instanced leaf sprays. Alpha-cut leaves also cast the shadows on the path.
  const stencil = paint(128, 128, (c) => {
    c.fillStyle = 'white'
    for (let i = 0; i < 95; i++) {
      const a = rand() * 6.28,
        r = Math.sqrt(rand()) * 56
      c.beginPath()
      c.ellipse(
        64 + Math.cos(a) * r,
        64 + Math.sin(a) * r,
        4 + rand() * 7,
        2 + rand() * 3,
        a + rand(),
        0,
        Math.PI * 2,
      )
      c.fill()
    }
  })
  const leafMat = mat('#ffffff', stencil)
  leafMat.alphaTest = 0.45
  leafMat.side = T.DoubleSide
  const leaves = new T.InstancedMesh(new T.PlaneGeometry(1, 1), leafMat, 26000)
  let count = 0
  const o = new T.Object3D(),
    color = new T.Color()
  function tuft(x: number, y: number, z: number, r: number, shade: string) {
    if (count >= 26000) return
    o.position.set(x, y, z)
    o.rotation.set(rand() * 3, rand() * 6, rand() * 6)
    o.scale.setScalar(r)
    o.updateMatrix()
    leaves.setMatrixAt(count, o.matrix)
    leaves.setColorAt(count++, color.set(shade).multiplyScalar(0.65 + rand() * 0.6))
  }
  function tree(x: number, z: number, h: number, autumn: boolean) {
    const bark = '#684936'
    pole(bark, x, 0, z, h * 0.045, h * 0.78, h * 0.016)
    block(x, z, h * 0.073, h * 0.073, h * 0.77)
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
        : ['#50762b', '#759028', '#99b53b', '#bbca42']
      for (let k = 0; k < 29; k++) {
        const p = rand() * 6.28,
          r = Math.sqrt(rand()) * h * 0.186,
          v = rand()
        tuft(
          x + dx + Math.sin(p) * r,
          base + dy + (v - 0.45) * h * 0.32,
          z + dz + Math.cos(p) * r,
          h * (0.16 + rand() * 0.14),
          shade[Math.floor(v * 4)],
        )
      }
    }
  }
  for (const s of [-1, 1]) {
    for (const z of [-11.5, -4, 3.1, 10, 17.3, 23.8])
      tree(s * 5.95, z, 7.7 + rand() * 2, z === 10 || z === -4)
    for (const z of [-9, 6, 15, 22]) tree(s * 13, z, 7 + rand() * 3, rand() < 0.4)
    for (let j = 0; j < 220; j++) {
      const z = rand() * 30 - 11
      if (Math.abs(z) > 2.95)
        tuft(s * (5.85 + rand() * 0.8), 0.34 + rand() * 0.4, z, 0.82, rand() > 0.5 ? '#709229' : '#afbd41')
    }
  }
  for (let i = 0; i < 15; i++) {
    tree(-34 + 6.4 * i, 29 + rand() * 5, 7 + rand() * 5, i % 4 === 1)
    tree(-34 + 6.4 * i, -36, 8 + rand() * 6, i % 4 === 0)
    box('#b0a797', -42 + i * 8, 3, -48 - rand() * 8, 7, 8 + rand() * 25, 7)
  }
  for (let i = 0; i < 9; i++) {
    tree(57, -25 + i * 6, 9 + rand() * 3, false)
    tree(-34, -25 + i * 6, 10 + rand() * 3, false)
  }
  leaves.count = count
  leaves.castShadow = true
  leaves.receiveShadow = true
  scene.add(leaves)
  for (let i = 0; i < 720; i++) {
    const x = (rand() - 0.5) * 11,
      z = rand() * 34 - 12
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
  for (const [m, geos] of batches) {
    const normalized = geos.map((g) => (g.index ? g.toNonIndexed() : g))
    const mesh = new T.Mesh(mergeGeometries(normalized), m)
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
  }
  const fall = new T.InstancedMesh(new T.CircleGeometry(0.064, 5), mat('#eaa12e'), 50)
  fall.material.side = T.DoubleSide
  scene.add(fall)
  function animate(t: number, camera: T.Camera) {
    sky.position.copy(camera.position)
    for (let i = 0; i < 50; i++) {
      o.position.set(
        5.2 * Math.sin(i * 23) + Math.sin(t + i),
        7 - ((i * 0.779 + t * 0.65) % 7),
        ((i * 7.33) % 34) - 12,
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
