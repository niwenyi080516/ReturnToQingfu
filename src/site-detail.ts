import {envelopePiece} from './envelope-kit.ts'
import * as T from 'three'
import { detailParts, siteDetails, type DetailPart, type DetailSite } from './detail-sites.ts'

type Piece = { geometry: T.BufferGeometry; material: T.Material | T.Material[] }
let models: Map<DetailPart, Piece[]> | undefined

export function registerSiteDetail(scene: T.Group) {
  scene.updateMatrixWorld(true)
  models = new Map(detailParts.map(name => {
    const root = scene.getObjectByName(name)
    const pieces: Piece[] = []
    root?.traverse(mesh => {
      if (mesh instanceof T.Mesh && mesh.geometry.hasAttribute('normal')) {
        pieces.push({ geometry: mesh.geometry.clone().applyMatrix4(mesh.matrixWorld), material: mesh.material })
      }
    })
    if (!pieces.length) throw Error('Missing site detail '+name)
    return [name,pieces]
  }))
}

export function siteDetail() {
  const downpipes: DetailSite[] = []
  const batches: T.InstancedMesh[] = []
  const addPipe = (x: number, y: number, z: number, height: number, angle: number) => {
    downpipes.push({part:'Downpipe',x,y,z,sy:height,angle})
  }
  function mount(scene: T.Scene, editable: boolean) {
    if (!models) return
    const groups = new Map<string, DetailSite[]>()
    for (const item of [...siteDetails(),...downpipes]) {
      // Trade a small number of batches for whole-quadrant culling.
      const key = [item.part, Math.floor((item.x+300)/90),Math.floor((item.z+305)/90)].join(':')
      if (!groups.has(key)) groups.set(key,[])
      groups.get(key)!.push(item)
    }
    const m = new T.Matrix4()
    for (const sites of groups.values()) {
      const name = sites[0].part
      const replace=({RoadDrain:'RoadGrid',CourtDrain:'CourtGrid',TrackDrain:'TrackGrid',GardenCoping:'CopingCourse',Downpipe:''} as const)[name]
      const detail=replace&&envelopePiece(replace)
      const pieces=detail?[{geometry:detail.geometry,material:detail.material}]:models.get(name)!
      pieces.forEach((source, part) => {
        const mesh = new T.InstancedMesh(source.geometry, source.material, sites.length)
        sites.forEach(({x,y,z,angle=0,sx=1,sy=1},i) => {
          m.makeRotationY(angle).scale(new T.Vector3(sx,sy,1)).setPosition(x,y,z)
          mesh.setMatrixAt(i,m)
        })
        mesh.name = name+'_'+part
        mesh.castShadow = name === 'Downpipe'
        mesh.receiveShadow = true
        mesh.computeBoundingSphere()
        scene.add(mesh)
        if (!editable) batches.push(mesh)
      })
    }
    scene.userData.siteDetail = {
      total:[...groups.values()].reduce((n,s)=>n+s.length,0),
      north:[...groups.values()].flat().filter(s=>s.z<0).length,
      south:[...groups.values()].flat().filter(s=>s.z>0).length,
    }
  }
  function update(eye: T.Vector3, quality: number) {
    for (const mesh of batches) {
      const sphere = mesh.boundingSphere!
      mesh.visible = sphere.center.distanceTo(eye) <= sphere.radius + [40,66,96][quality]
    }
  }
  return { addPipe, mount, update }
}
