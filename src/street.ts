import {openingId} from './architectural-bays.ts'
import * as T from 'three'
import { buildings, dormEntrances, facadeBays } from './layout.ts'

const families = ['West','Quad','Door','Lamp','Bench','Bicycle','Sedan'] as const
type Family = typeof families[number]
type Detail = T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
type Library = Map<Family, Detail[]>
let library: Library | undefined

export function registerStreetModels(source: T.Group) {
  const parts: Library = new Map()
  for (const family of families) {
    const matches = source.children.filter((o): o is Detail =>
      o instanceof T.Mesh && o.name.startsWith(family+'_'))
    if (!matches.length || matches.some(o => !o.geometry.hasAttribute('color')))
      throw Error('Missing Blender detail or finish: '+family)
    parts.set(family,matches)
  }
  library = parts
}

type Site = { parent: string, transform: T.Matrix4, tint?: string }
export function streetModels(section: () => string) {
  const sites = new Map<Family,Site[]>()
  const windows: T.InstancedMesh[] = []
  const furniture: T.InstancedMesh[] = []
  let light: T.MeshStandardMaterial | undefined
  const place = (family: Family, x:number, y:number, z:number, angle=0, sx=1, sy=1, tint?:string) => {
    if (!library) return false
    const transform = new T.Matrix4().makeRotationY(angle)
      .scale(new T.Vector3(sx,sy,1)).setPosition(x,y,z)
    if (!sites.has(family)) sites.set(family,[])
    sites.get(family)!.push({parent:section(),transform,tint})
    return true
  }

  // Match each sill to the wall UV grid. Reject faces inside shared walls,
  // stair towers, full-height ventilation screens and doorway clearances.
  function elevation(x:number, z:number, w:number, d:number, n:number, h:number, base:number) {
    const exposed=new Set<string>()
    if (!library || x > 125) return exposed
    const west = x < -200
    for (const end of [false,true]) for (const sign of [-1,1]) {
      const length = end ? d : w
      const count = facadeBays(length), pitch = length/count
      const angle = end ? sign*Math.PI/2 : sign===1 ? 0 : Math.PI
      for (let i=0; i<count; i++) {
        const u = (i+.5)*pitch-length/2
        const px = x+(end ? sign*w/2 : u)
        const pz = z+(end ? u : sign*d/2)
        if (west && end===(d>w)) {
          if (d>w ? sign<0 && (i===1 || i===count-2) : i===Math.floor(count*.55)) continue
          if ((d<=w || sign<0) && (i===0 || i===count-1)) continue
        }
        if (n===2 && !end && i%3===1) continue
        const fx = px+(end ? sign*.24 : 0), fz = pz+(end ? 0 : sign*.24)
        const door = dormEntrances.some(t=>Math.hypot(px-t.x,pz-t.z)<1.55)
          || (!end && Math.abs(z)>150 && !west && Math.abs(u)<3.8 &&
              sign===(x>0 && Math.abs(z)>200 ? Math.sign(z) : -Math.sign(z)))
          || (west && end && px===-254.5 && Math.abs(u)<3.7)
        const adjoining = buildings.filter(b=>Math.abs(fx-b.x)<b.w/2 && Math.abs(fz-b.z)<b.d/2)
        for (let f=0; f<n; f++) {
          if (door && f===0) continue
          if (adjoining.some(b=>b.floors>=f+1 || ('height' in b && f<2))) continue
          exposed.add(openingId(end,sign,i,f))
          place(west?'West':'Quad',px,base+f*h/n,pz,angle,pitch/4,h/n/3.84)
        }
      }
    }
    return exposed
  }

  function mount(scene:T.Scene,groups:Map<string,T.Group>,editable:boolean) {
    if (!library) return
    const counts: Record<string,number>={}
    for (const [family,entries] of sites) {
      counts[family]=entries.length
      const trim = family==='Quad' || family==='West'
      const small = family==='Bicycle' || family==='Bench' || family==='Sedan'
      const size = trim ? 34 : 90
      const bins=new Map<string,Site[]>()
      for(const entry of entries) {
        const p=entry.transform.elements
        const key=editable ? entry.parent : (trim || small ? Math.floor(p[12]/size)+'_'+Math.floor(p[14]/size) : family)
        if(!bins.has(key)) bins.set(key,[])
        bins.get(key)!.push(entry)
      }
      for(const mesh of library.get(family)!) {
        const paint = mesh.name==='Bicycle_Frame_and_fenders' || mesh.name==='Sedan_Body'
        if(paint) {
          // Use the site paint colour alone, including on re-import in Blender.
          mesh.material.vertexColors=false
          mesh.geometry.deleteAttribute('color')
        }
        if(mesh.name==='Lamp_Opal') light=mesh.material
        for(const [key,bin] of bins) {
          // GLB keeps the assemblies with their building; runtime culls by street block.
          if(editable && !groups.has(key)) {
            const group = new T.Group()
            group.name=key
            scene.add(group)
            groups.set(key,group)
          }
          const parent=editable ? groups.get(key)! : scene
          if(editable && !trim) {
            for(const site of bin) {
              const part=new T.Mesh(mesh.geometry,mesh.material)
              part.name=mesh.name
              if(paint) {
                part.material=mesh.material.clone()
                part.material.color.set(site.tint!)
              }
              part.applyMatrix4(site.transform)
              parent.add(part)
            }
            continue
          }
          const batch=new T.InstancedMesh(mesh.geometry,mesh.material,bin.length)
          batch.name=mesh.name+'_'+key
          bin.forEach((site,i)=>{
            batch.setMatrixAt(i,site.transform)
            if(paint) batch.setColorAt(i,new T.Color(site.tint!))
          })
          batch.computeBoundingSphere()
          batch.castShadow=batch.receiveShadow=true
          parent.add(batch)
          if(trim) windows.push(batch)
          if(small) furniture.push(batch)
        }
      }
    }
    scene.userData.street=counts
  }

  function update(eye:T.Vector3,quality:number) {
    const radius=[22,46,85][quality]
    const range=[95,155,245][quality]
    for (const batch of furniture)
      batch.visible=batch.boundingSphere!.distanceToPoint(eye)<range
    for (const batch of windows)
      batch.visible=batch.boundingSphere!.distanceToPoint(eye)<radius
  }
  function illuminate(glow:number) {
    if(light) light.emissiveIntensity=.46+glow*5
  }
  return { place, elevation, mount, update, illuminate }
}
