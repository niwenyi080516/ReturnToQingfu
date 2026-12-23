import floweringForms from '../assets/field-orchard-far.glb'
import {registerFlowering} from './field-orchard.ts'
import * as T from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import kerbLod from '../assets/kerb-distance.glb'
import { registerKerbDistance } from './ground-edges.ts'
import students from '../assets/students.glb'
import wangAsset from '../assets/wang.glb'
import venusAsset from '../assets/venus.glb'
import { venus } from './layout.ts'
import archive from '../assets/north.glb'
import streetAsset from '../assets/street.glb'
import { registerStreetModels } from './street.ts'
import {loadRoofChannels} from './envelope-roof.ts'
import envelopeArchive from '../assets/campus-envelope.glb'
import {registerEnvelope} from './envelope-kit.ts'
import detailAsset from '../assets/site-detail.glb'
import { registerSiteDetail } from './site-detail.ts'
import plantingAsset from '../assets/planting.glb'
import fieldBotanyAsset from '../assets/field-botany.glb'
import canopyLayers from '../assets/field-crown-carriers.glb'
import canopyPigment from '../assets/field-crown-atlas.webp'
import {registerCrownLayers} from './field-canopy.ts'
import {registerFieldBotany} from './field-botany.ts'
import finishTile from '../assets/campus-finish.png'
import { installFinishTile, installPhysicalSurfaces, installSward } from './surfaces.ts'
import swardAsset from '../assets/sward.webp'
import { registerUnderstory } from './understory.ts'
import understoryAsset from '../assets/understory.glb'
import willow from '../assets/willow.webp'
import privet from '../assets/privet.webp'
import bermuda from '../assets/bermuda.webp'
import canopy from '../assets/canopy.webp'
import physicalSurfaceAsset from '../assets/physical-surfaces.png'
import facilitiesAsset from '../assets/facilities.glb'
import { registerFacilities } from './facilities.ts'
import { registerPlanting } from './planting.ts'
import PineAsset from '../assets/cinematic-pine.glb'
import { registerPine, deferPineDetail } from './cinematic-models.ts'

type Piece = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
const names = ['Figure', 'Bridge', 'Rock', 'Bay'] as const
type Family = typeof names[number]
let parts: Map<Family, Piece[]> | undefined

let cast: [Piece, Piece] | undefined

export let models: T.Group, wangPortrait: T.Group
export async function loadStudents() {
  const [uniforms, portrait] = await Promise.all([decode(students), decode(wangAsset)])
  // Tuck the shared white sleeves into the ribbed cuffs after Blender decimation.
  const uniform = uniforms.getObjectByName('Uniform')
  if (uniform instanceof T.SkinnedMesh) {
    const position = uniform.geometry.getAttribute('position')
    const color = uniform.geometry.getAttribute('color')
    const joints = uniform.geometry.getAttribute('skinIndex')
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
      if (y < .825 || y > .876 || color.getY(i) < .48) continue
      if (!uniform.skeleton.bones[joints.getX(i)].name.startsWith('Elbow')) continue
      const wrist = Math.sign(x)*.182
      const fit = Math.max(1, Math.hypot((x-wrist)/.041, z/.045))
      position.setXYZ(i, wrist+(x-wrist)/fit, y, z/fit)
    }
  }
  models = uniforms
  wangPortrait = portrait
}

export async function decode(archive: Uint8Array<ArrayBuffer>|string) {
  let stream:ReadableStream<Uint8Array<ArrayBuffer>>
  if(typeof archive==='string'){
    const res=await fetch(archive)
    if(!res.ok||!res.body)throw Error('HTTP '+res.status+' '+archive)
    stream=res.body
  }else stream=new Blob([archive]).stream()
  const buffer=await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buffer, '')).scene
}

export async function loadCourt() {
  const loader=new T.TextureLoader()
  const [scene, sculpture, street] = await Promise.all([
    decode(archive), decode(venusAsset), decode(streetAsset),
    loader.loadAsync(swardAsset).then(installSward).catch(error=>console.warn('未加载草地纹理',error)),
    Promise.all([decode(understoryAsset),loader.loadAsync(willow),loader.loadAsync(privet),
      loader.loadAsync(bermuda),loader.loadAsync(canopy)]).then(parts=>registerUnderstory(...parts))
      .catch(error=>console.warn('未加载灌木和草丛',error)),
    new T.TextureLoader().loadAsync(physicalSurfaceAsset).then(installPhysicalSurfaces).catch(error=>console.warn('未加载物理表面样板',error)),
    decode(kerbLod).then(registerKerbDistance).catch(error=>console.warn('使用近景路沿',error)),
    decode(facilitiesAsset).then(registerFacilities).catch(error=>console.warn('未加载设施模型',error)),
    loadRoofChannels(loader).catch(error=>console.warn('保留兼容屋面',error)),
    decode(envelopeArchive).then(registerEnvelope).catch(error=>console.warn('未加载建筑实物截面',error)),
    decode(detailAsset).then(registerSiteDetail).catch(error=>console.warn('未加载场地细节',error)),
    new T.TextureLoader().loadAsync(finishTile).then(installFinishTile).catch(error=>console.warn('未加载饰面样板',error)),
    decode(floweringForms).then(g=>registerFlowering(g,()=>import('../assets/field-orchard-close.glb').then(({default:asset})=>decode(asset)))).catch(error=>console.warn('未加载海棠枝系',error)),
    Promise.all([decode(canopyLayers),loader.loadAsync(canopyPigment)]).then(([g,t])=>registerCrownLayers(g,t,()=>import('../assets/field-crown-native.glb').then(({default:asset})=>decode(asset)))).catch(error=>console.warn('未加载深度树冠',error)),
    decode(fieldBotanyAsset).then(registerFieldBotany).catch(error=>console.warn('未加载精细植物',error)),
    decode(plantingAsset).then(registerPlanting).catch(error=>console.warn('未加载植被细节',error)),
    (async()=>{
      const asset=PineAsset as Uint8Array<ArrayBuffer>|{core:string,close:string}
      if('core' in asset){registerPine(await decode(asset.core));deferPineDetail(()=>decode(asset.close))}
      else registerPine(await decode(asset))
    })().catch(error=>console.warn('未加载针叶树模型',error)),
  ])
  registerStreetModels(street)
  function model(name: string): Piece {
    const mesh = sculpture.getObjectByName(name)
    if (!(mesh instanceof T.Mesh) || !mesh.geometry.hasAttribute('color')) throw Error('Missing baked statue '+name)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh as Piece
  }
  cast = [model('Venus_KAS434'), model('Venus_Distant')]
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
  let sculpture: Piece | undefined
  const place: Place = (family, x, y, z, angle = 0, width = 1) => {
    if (!parts) return false
    // Blender lays the families out on a workbench. Their geometry is pivot-local.
    const matrix = new T.Matrix4().makeRotationY(angle).scale(new T.Vector3(width, 1, 1))
    placements.push({ family, parent: section(), matrix: matrix.setPosition(x, y, z) })
    return true
  }

  function mount(scene: T.Scene, groups: Map<string, T.Group>, editable: boolean) {
    if (cast) {
      sculpture = cast[0].clone()
      sculpture.position.set(venus.x, 1.349, venus.z)
      groups.get(editable ? '南区断臂维纳斯' : '校园')!.add(sculpture)
    }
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
    if (cast && sculpture) {
      const far = eye.distanceToSquared(sculpture.position) > [18, 30, 48][quality] ** 2
      sculpture.geometry = cast[far ? 1 : 0].geometry
    }
    const close = Math.hypot(eye.x, eye.y, eye.z + 105) < [69, 92, 125][quality]
    for (const mesh of trim) mesh.visible = close
  }
  return { place, mount, update }
}
