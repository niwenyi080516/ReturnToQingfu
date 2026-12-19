import * as T from 'three'

// A lightweight, fictional edge of town. Nothing here is part of the playable
// site, the map, collision data or the architectural model.
export function backdrop(scene: T.Scene) {
  let seed = 463
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const ground = document.createElement('canvas')
  ground.width = ground.height = 1536
  const ctx = ground.getContext('2d')!
  ctx.fillStyle = '#8b8f58'
  ctx.fillRect(0, 0, 1536, 1536)
  for (let x = 0; x < 1536; x += 96) {
    for (let z = 0; z < 1536; ) {
      const w = 12 + Math.floor(50 * random())
      const hue = 43 + 51 * random()
      ctx.fillStyle = `hsl(${hue} 29% ${36 + 17 * random()}%)`
      ctx.fillRect(x + 1, z, 94, w - 1)
      ctx.fillStyle = '#39472729'
      for (let j = 0; j < 93; j += 3) ctx.fillRect(x + j, z, 1, w)
      z += w
    }
  }
  for (let i = 0; i < 42000; i++) {
    ctx.fillStyle = random() < 0.5 ? '#eee2b433' : '#262f262b'
    ctx.fillRect(random() * 1536, random() * 1536, 1 + random() * 3, 1 + random() * 3)
  }
  const farmland = new T.CanvasTexture(ground)
  farmland.colorSpace = T.SRGBColorSpace
  farmland.wrapS = farmland.wrapT = T.RepeatWrapping
  farmland.repeat.set(3, 3)
  const landscape = new T.Mesh(
    new T.PlaneGeometry(4500, 4500).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ map: farmland }),
  )
  landscape.position.y = -0.125
  landscape.receiveShadow = true
  scene.add(landscape)

  const dummy = new T.Object3D()
  const tint = new T.Color()
  function batch(geometry: T.BufferGeometry, material: T.Material, max: number) {
    const mesh = new T.InstancedMesh(geometry, material, max)
    mesh.count = 0
    mesh.receiveShadow = true
    scene.add(mesh)
    return (x: number, y: number, z: number, w: number, h: number, d: number, color: string) => {
      dummy.position.set(x, y, z)
      dummy.scale.set(w, h, d)
      dummy.updateMatrix()
      mesh.setMatrixAt(mesh.count, dummy.matrix)
      mesh.setColorAt(mesh.count++, tint.set(color).multiplyScalar(0.82 + random() * 0.23))
    }
  }
  const foliage = batch(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ flatShading: true }), 12000)
  const mass = batch(new T.BoxGeometry(), new T.MeshStandardMaterial(), 2600)
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 512
  const c = canvas.getContext('2d')!
  c.fillStyle = '#eadfcc'
  c.fillRect(0, 0, 128, 512)
  for (let y = 0; y < 512; y += 23) {
    c.fillStyle = '#a49984'
    c.fillRect(0, y, 128, 2)
    for (let x = 5; x < 126; x += 16) {
      c.fillStyle = random() > 0.8 ? '#9aa4ab' : '#505e68'
      c.fillRect(x, y + 4, 10, 13)
    }
  }
  const windows = new T.CanvasTexture(canvas)
  windows.colorSpace = T.SRGBColorSpace
  const tower = batch(new T.BoxGeometry(), new T.MeshStandardMaterial({ map: windows }), 96)
  function grove(x: number, z: number) {
    const size = 2 + random() * 2.8
    mass(x, size * 0.58, z, 0.44, size * 1.2, 0.44, '#655034')
    for (let j = 0; j < 4; j++)
      foliage(
        x + random() * 3 - 1.5,
        size * (1.4 + random() * 0.55),
        z + random() * 3 - 1.5,
        size * 0.75,
        size,
        size * 0.73,
        ['#415b36', '#526b40', '#788240', '#6c7932'][j],
      )
  }
  for (const sign of [-1, 1]) {
    for (let x = -760; x < 750; x += 7 + random() * 4) {
      if (Math.abs(x + 291) < 16 || Math.abs(x - 246) < 16) continue
      grove(x, sign * (275 + random() * 5))
      grove(x, sign * (364 + random() * 16))
    }
    for (let z = 18; z < 610; z += 7 + random() * 4) {
      if (Math.abs(z - 259) < 16) continue
      grove(-307 - random() * 5, sign * z)
      grove(262 + random() * 5, sign * z)
      grove(390 + random() * 8, sign * z)
    }
    for (let i = 0; i < 120; i++) {
      const x = random() * 1280 - 640
      const z = sign * (308 + random() * 500)
      const h = 4 + random() * 9
      mass(x, h / 2, z, 10 + random() * 25, h, 10 + random() * 11, '#c2b098')
      grove(x + 18, z + 13)
    }
  }
  for (const [cx, cz, count] of [
    [195, 352, 6],
    [432, 187, 4],
    [-167, -480, 3],
    [735, -181, 5],
    [468, -552, 5],
  ]) {
    for (let i = 0; i < count; i++) {
      const h = 54 + random() * 37,
        x = cx + (i - count / 2) * 46,
        z = cz + random() * 35
      tower(x, h / 2, z, 31, h, 19, '#f7f1e9')
      mass(x, h, z, 32, 1.45, 20, '#aa9981')
      mass(x, h + 2, z, 11, 4, 9, '#ccc1ae')
    }
  }
}
