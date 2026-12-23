import * as T from 'three'
import {panSection} from './envelope-kit.ts'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Formed blue ceramic tiles follow each fall of the hipped roof rather than
// projecting a single flat XZ pattern over all four slopes. A shallow physical
// profile catches the sun at the eaves and meets the hip/ridge caps cleanly.
export const roofTile = 0.4
const repeat = 3.2
export function hippedTiles(w: number, d: number, rise: number, tier:0|1|2=0, captured=false) {
  const a = w / 2, b = d / 2
  const rx = Math.max(.015, a - b), rz = Math.max(.015, b - a)
  const faces = [
    { x:-a,z:-b, ux:1,uz:0, vx:0,vz:1, len:w, ridge:2*rx, run:b-rz },
    { x:a,z:-b, ux:0,uz:1, vx:-1,vz:0, len:d, ridge:2*rz, run:a-rx },
    { x:a,z:b, ux:-1,uz:0, vx:0,vz:-1, len:w, ridge:2*rx, run:b-rz },
    { x:-a,z:b, ux:0,uz:-1, vx:1,vz:0, len:d, ridge:2*rz, run:a-rx },
  ]
  const surfaces: T.BufferGeometry[] = []
  const source=captured?panSection():undefined
  const candidate=(u:number)=>source!.reduce((a,b)=>Math.abs(a[0]-u)<Math.abs(b[0]-u)?a:b)
  const profile=source&&((tier===0?[0,.10,.47,.68,.77,.81,.86,.945]:[0,.47,.77,.81,.945]).map(candidate))

  for (const {x,z,ux,uz,vx,vz,len,ridge,run} of faces) {
    const p:number[] = [], uv:number[] = [], indices:number[] = []
    const tileCount = Math.max(1, Math.round(len / roofTile)), pitch = len / tileCount
    const inset = (len-ridge)/2
    const span = Math.hypot(rise, run)
    // Non-uniform cross section leaves broad, gently rounded pans and narrow
    // high rolls. The small profile tapers at the hip and does not alter bounds.
    const stops = profile?profile.map(v=>v[0]):[0,.18,.46,.72,.88]
    const crest = profile?profile.map(v=>Math.min(.0455,v[1])):[0,.024,.009,.012,.045]
    const rows = [0,.87,1]
    if(tier===2){
      for(const [s,f]of [[0,0],[inset,1],[len-inset,1],[len,0]]){
        p.push(x+ux*s+vx*run*f,rise*f,z+uz*s+vz*run*f);uv.push(s/(pitch*8),span*f/repeat)
      }
      indices.push(0,1,2,0,2,3)
    }else for(let i=0;i<=tileCount*stops.length;i++){
      const tile=Math.floor(i/stops.length), k=i%stops.length
      const s=(tile+stops[k])*pitch
      const end=Math.min(1,s/inset,(len-s)/inset)
      for(const t of rows){
        const f=Math.max(0,end)*t
        const lift=crest[k]*Math.min(1,Math.max(0,end)*4)*(t===1?0:t===.87?.85:1)
        p.push(x+ux*s+vx*run*f,rise*f+lift,z+uz*s+vz*run*f)
        uv.push((tile+stops[k])/8,span*f/repeat)
      }
      if(i>0) for(let j=0;j<rows.length-1;j++){
        const m=(i-1)*rows.length+j,n=i*rows.length+j
        if(i>1) indices.push(m,m+1,n+1)
        if(i<tileCount*stops.length) indices.push(m,n+1,n)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    if(profile){
      const norm=new T.Vector3(-vx*rise,run,-vz*rise).normalize()
      const values=new Float32Array(p.length);for(let i=0;i<values.length;i+=3){values[i]=norm.x;values[i+1]=norm.y;values[i+2]=norm.z}
      g.setAttribute('normal',new T.BufferAttribute(values,3))
    }else g.computeVertexNormals()
    surfaces.push(g)
  }
  // Small square at the summit is covered by the continuous glazed ridge cap.
  const cap=new T.PlaneGeometry(2*rx,2*rz).rotateX(-Math.PI/2).translate(0,rise,0)
  surfaces.push(cap)
  return mergeGeometries(surfaces)
}
