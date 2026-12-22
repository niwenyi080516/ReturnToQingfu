import * as T from 'three'
import { spatialInstances } from './scene-batches.ts'
import { outerPlateau } from './outer-plateau.ts'
import { groveGeometry, groveMaterial } from './landscape.ts'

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
  // Vary plot widths and planting directions across the plateau.
  const crop = [
    '#727d37',
    '#867230',
    '#8d974c',
    '#789045',
    '#6f8342',
    '#708141',
    '#95a151',
    '#857f46',
    '#a79862',
    '#617838',
  ]
  for (let x = 0; x < 1536; ) {
    const span = 41 + Math.floor(random() * 90)
    for (let z = 0; z < 1536; ) {
      const w = 15 + Math.floor(65 * random())
      ctx.fillStyle = crop[Math.floor(random() * crop.length)]
      ctx.fillRect(x, z, span - 1, w - 1)
      const along = random() > 0.45
      for (let j = 0; j < (along ? w : span); j += 2) {
        ctx.fillStyle = random() > 0.4 ? '#27331930' : '#eddf9b2b'
        ctx.fillRect(x + (along ? 0 : j), z + (along ? j : 0), along ? span : 1, along ? 1 : w)
      }
      ctx.fillStyle = '#3938225c'
      ctx.fillRect(x, z, span, 1.4)
      if (random() < 0.5) {
        for (let i = 1; i < span; i += 5)
          for (let j = 2; j < w; j += 5) {
            ctx.fillStyle = '#2d401d75'
            ctx.fillRect(x + i, z + j, 3.4, 3.5)
            ctx.fillStyle = '#adbb6955'
            ctx.fillRect(x + i, z + j, 2, 2)
          }
      }
      z += w
    }
    x += span
  }
  for (let i = 0; i < 42000; i++) {
    ctx.fillStyle = random() < 0.5 ? '#eee2b433' : '#262f262b'
    ctx.fillRect(random() * 1536, random() * 1536, 1 + random() * 3, 1 + random() * 3)
  }
  const farmland = new T.CanvasTexture(ground)
  farmland.colorSpace = T.SRGBColorSpace
  farmland.wrapS = farmland.wrapT = T.RepeatWrapping
  farmland.anisotropy = 8
  farmland.repeat.set(4, 4)
  // Keep the fields at grade outside the campus. The central cutout leaves
  // the lower yard and both underground corridors free of backdrop geometry.
  const groundMesh = new T.PlaneGeometry(4500,4500,3,3).rotateX(-Math.PI/2)
  const vertices=groundMesh.getAttribute('position'), uv=groundMesh.getAttribute('uv')
  for(let i=0;i<vertices.count;i++){
    const x=[-2250,-290,245,2250][i%4], z=[-2250,-259,259,2250][Math.floor(i/4)]
    vertices.setXYZ(i,x,0,z)
    uv.setXY(i,.5+x/4500,.5-z/4500)
  }
  const faces=Array.from(groundMesh.getIndex()!.array)
  faces.splice(4*6,6)
  groundMesh.setIndex(faces)
  const landscape = new T.Mesh(
    groundMesh,
    new T.MeshStandardMaterial({ map: farmland }),
  )
  landscape.position.y = -0.07
  landscape.receiveShadow = true
  scene.add(landscape)

  const dummy = new T.Object3D()
  const tint = new T.Color()
  const batches:T.InstancedMesh[]=[]
  function batch(geometry: T.BufferGeometry, material: T.Material, max: number) {
    const mesh = new T.InstancedMesh(geometry, material, max)
    mesh.count = 0
    mesh.receiveShadow = true
    mesh.castShadow = true
    batches.push(mesh)
    return (x: number, y: number, z: number, w: number, h: number, d: number, color: string) => {
      if (mesh.count >= max) throw Error('Landscape batch capacity exceeded')
      dummy.position.set(x, y, z)
      dummy.scale.set(w, h, d)
      dummy.updateMatrix()
      mesh.setMatrixAt(mesh.count, dummy.matrix)
      mesh.setColorAt(mesh.count++, tint.set(color).multiplyScalar(0.82 + random() * 0.23))
    }
  }
  const outerLeaves=groveMaterial()
  const foliage = batch(groveGeometry(), outerLeaves, 15000)
  const mass = batch(new T.BoxGeometry(), new T.MeshStandardMaterial(), 8000)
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
    const size = 2.4 + random() * 3.6
    mass(x, size * 0.58, z, 0.44, size * 1.2, 0.44, '#655034')
    for (let j = 0; j < 3; j++)
      foliage(
        x + random() * 3 - 1.5,
        size * (1.4 + random() * 0.55),
        z + random() * 3 - 1.5,
        size * 0.87,
        size,
        size * 0.83,
        ['#4f813e', '#6e9145', '#779144'][j],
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
    // Orchards and small, low-rise clusters. Keep the broad east horizon
    // open, with the taller apartment group off the south-east corner.
    for (let z = 19; z < 244; z += 6.1) {
      grove(-323 - random() * 12, z * sign)
      grove(-344 - random() * 8, z * sign)
    }
    for (let i = 0; i < 53; i++) {
      const east = i < 24
      const x = east ? 315 + random() * 698 : random() * 1200 - 580
      const z = sign * (east ? 50 + random() * 620 : 318 + random() * 480)
      for (let j = 0; j < 4; j++) {
        const u = x + (j % 2) * 22,
          v = z + Math.floor(j / 2) * 23
        const h = 4 + random() * 6
        mass(u, h / 2, v, 16, h, 11, '#d9caa8')
        mass(u, h + 0.22, v, 17, 0.6, 12, j % 3 ? '#756d59' : '#627995')
        grove(u - 8, v - 8)
      }
    }
    for (let x = 267; x < 975; x += 12) {
      grove(x, sign * (13 + random() * 6))
      if (x % 3 === 0) grove(x, sign * (184 + random() * 11))
    }
    for (let z = 14; z < 720; z += 11) grove(528 + random() * 4, sign * z)
    for (let x = -436; x <= 204; x += 8) if (Math.abs(x + 291) > 14) grove(x, sign * (288 + random() * 4))
  }
  // An asphalt apron and markings on the surrounding streets replace the
  // sharp seam between the farmland and the campus perimeter.
  const street = batch(new T.BoxGeometry(), new T.MeshStandardMaterial({ roughness: 0.87 }), 3000)
  for (const edge of [-291, 246]) {
    for (const side of [-1, 1]) {
      // End the outer sidewalk before the west boundary's tree wells.
      const width = edge === -291 && side === 1 ? 1.16 : 2.52
      street(edge + side * (10.6 + width / 2), 0, 0, width, 0.15, 498, '#baad9f')
      street(edge + side * 9.76, 0.018, 0, 0.16, 0.015, 496, '#efedcc')
      for (let j = 0; j < 31; j++) {
        const z = side * (16 + j * 7.7)
        street(edge + side * 4.8, 0.014, z, 0.18, 0.016, 3.8, '#fffbe4')
        street(edge + side * 0.17, 0.022, z, 0.14, 0.015, 7.72, '#d6a53f')
      }
      for (let j = -8; j <= 8; j++) street(edge + j * 1.12, 0.026, side * 11.2, 0.53, 0.016, 4.2, '#fff9e9')
      for (let j = -6; j <= 6; j++) street(edge + side * 13.6, 0.028, j * 1.21, 4.5, 0.015, 0.6, '#fff9e9')
    }
  }
  for (const s of [-1, 1]) {
    for (const x of [-291, 246])
      for (const edge of [-1, 1]) {
        street(x + edge * 10.45, 0.11, s * 133, 0.24, 0.23, 229, '#c7b9a5')
      }
    for (let j = 0; j < 63; j++) {
      const x = -270 + j * 8
      street(x, 0.012, 259 * s, 8.02, 0.02, 0.22, '#e9b648')
      for (const v of [-5, 5]) street(x, 0.018, 259 * s + v, 4, 0.016, 0.18, '#ece7cc')
    }
    for (let j = 0; j < 20; j++) {
      const x = -315 - j * 8
      street(x, 0.012, 0, 8.02, 0.02, 0.22, '#e9b648')
      street(x, 0.014, s * 4, 3.6, 0.02, 0.17, '#fffbe4')
      street(x, 0.015, s * 8, 8, 0.018, 0.14, '#fffbe4')
    }
  }
  for (const [cx, cz, count] of [
    [223, 388, 5],
    [-310, -675, 3],
    [505, 643, 4],
  ]) {
    for (let i = 0; i < count; i++) {
      const h = 49 + random() * 21,
        x = cx + (i - count / 2) * 46,
        z = cz + random() * 35
      tower(x, h / 2, z, 31, h, 19, '#f7f1e9')
      mass(x, h, z, 32, 1.45, 20, '#aa9981')
      mass(x, h + 2, z, 11, 4, 9, '#ccc1ae')
    }
  }
  // Whole city batches used to submit every off-site tree to a pedestrian's
  // camera. Coarse cells can be rejected by both the lens and the shadow frustum.
  // All original instances (including colors and seeded positions) are retained.
  for(const source of batches){
    // A house or road stripe is a twelve-triangle box. Splitting these cheap
    // draws cost more driver work than it saved in matched pedestrian views.
    if(source.material!==outerLeaves||source.count<96){source.computeBoundingSphere();scene.add(source);continue}
    for(const cell of spatialInstances(source,440)){
      cell.name='City horizon '+cell.name
      // Playable ground is handled by actual campus casters. Outer trees still
      // cast when the aerial shadow frustum reaches their cell.
      scene.add(cell)
    }
    source.dispose()
  }
  scene.add(outerPlateau())

}
