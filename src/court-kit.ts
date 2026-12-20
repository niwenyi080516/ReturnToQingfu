import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import archive from '../assets/north.glb'

type Piece = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
const names = ['Figure', 'Bridge', 'Rock', 'Bay'] as const
type Family = typeof names[number]
let parts: Map<Family, Piece[]> | undefined

export async function loadCourt() {
  const buffer = await new Response(
    new Blob([archive]).stream().pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer()
  const { scene } = await new GLTFLoader().parseAsync(buffer, '')
  const library = new Map<Family, Piece[]>()
  for (const name of names) {
    const pieces = scene.children.filter((o): o is Piece =>
      o instanceof T.Mesh && o.name.startsWith(name + '_'),
    )
    if (!pieces.length) throw Error('Missing court module ' + name)
    for (const m of pieces) {
      if (!m.geometry.hasAttribute('uv') || !m.geometry.hasAttribute('normal')) throw Error(m.name)
    }
    library.set(name, pieces)
  }
  parts = library
}

type Place = (name: Family, x: number, y: number, z: number, angle?: number, width?: number) => boolean
export type PlaceKit = Place

export function courtKit(section: () => string) {
  const placements: { family: Family; parent: string; matrix: T.Matrix4 }[] = []
  const trim: T.InstancedMesh[] = []
  const place: Place = (family, x, y, z, angle = 0, width = 1) => {
    if (!parts) return false
    // Blender lays the families out on a workbench. Their geometry is pivot-local.
    const matrix = new T.Matrix4().makeRotationY(angle).scale(new T.Vector3(width, 1, 1))
    placements.push({ family, parent: section(), matrix: matrix.setPosition(x, y, z) })
    return true
  }

  function mount(scene: T.Scene, groups: Map<string, T.Group>, editable: boolean) {
    if (!parts) return
    for (const [family, meshes] of parts) {
      const sites = placements.filter((site) => site.family === family)
      if (!sites.length) continue
      for (const piece of meshes) {
        if (editable) {
          for (const { matrix, parent } of sites) {
            const copy = new T.Mesh(piece.geometry, piece.material)
            copy.name = piece.name
            copy.applyMatrix4(matrix)
            groups.get(parent)!.add(copy)
          }
        } else {
          const instances = new T.InstancedMesh(piece.geometry, piece.material, sites.length)
          sites.forEach(({ matrix }, i) => instances.setMatrixAt(i, matrix))
          instances.name = piece.name
          instances.castShadow = instances.receiveShadow = true
          if (family === 'Bay') trim.push(instances)
          scene.add(instances)
        }
      }
    }
    scene.userData.court = Object.fromEntries(names.map((n) => [n, placements.filter((p) => p.family === n).length]))
  }

  function update(eye: T.Vector3, quality: number) {
    const close = Math.hypot(eye.x, eye.y, eye.z + 105) < [69, 92, 125][quality]
    for (const mesh of trim) mesh.visible = close
  }
  return { place, mount, update }
}
