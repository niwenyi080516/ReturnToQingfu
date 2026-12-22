import { campusRoads, fields, fieldRise, groundLevel, gardens, sideGrade, yardGrade } from './layout.ts'
import { nearOpening } from './crossings.ts'

export const detailParts = ['RoadDrain', 'CourtDrain', 'TrackDrain', 'GardenCoping', 'Downpipe'] as const
export type DetailPart = typeof detailParts[number]
export type DetailSite = { part: DetailPart; x: number; y: number; z: number; angle?: number; sx?: number; sy?: number }

// All details are visual overlays of the existing scene, not new obstacles.
export function siteDetails(): DetailSite[] {
  const sites: DetailSite[] = []
  for (const {l,r,n,s} of campusRoads) {
    const horizontal = r-l > s-n
    const length = horizontal ? r-l : s-n
    const count = Math.max(1, Math.floor(length/21))
    for (let i=0;i<count;i++) {
      const along = ((i+.5)/count)*length
      const x = horizontal ? l+along : r-.48
      const z = horizontal ? n+.48 : n+along
      if (nearOpening(x,z,1.5)) continue
      if (campusRoads.some(q => q.l<=x+.5 && q.r>=x-.5 && q.n<=z+.5 && q.s>=z-.5 &&
        (q.l!==l || q.r!==r || q.n!==n || q.s!==s))) continue
      sites.push({part:'RoadDrain',x,y:groundLevel(x,z)+.020,z,angle:horizontal?0:Math.PI/2})
    }
  }
  for (const {x,z,w,d} of fields) {
    const straight = (d-w)/2
    for (const side of [-1,1]) for(let i=-2;i<=2;i++){
      const px=x+side*(w/2-.08), pz=z+i*straight/3
      sites.push({part:'TrackDrain',x:px,y:z<0?fieldRise+.001:.030,z:pz,angle:Math.PI/2})
    }
  }
  // Existing cast-stone garden edges and opposite end plazas.
  for (const {x,z,w,d} of gardens) {
    const grade = yardGrade(x,z)
    if (Math.abs(x)>sideGrade.inner && Math.abs(x)<sideGrade.east && z>sideGrade.start) continue
    const count = Math.ceil(w)
    for (const side of [-1,1]) for(let i=0;i<count;i++){
      sites.push({part:'GardenCoping',x:x-w/2+(i+.5)*w/count,y:grade+.056,z:z+side*(d/2+.066),sx:w/count})
    }
  }
  for (const z of [-65,64,-181,178]) for (const x of [-4.1,4.1]) {
    if (!nearOpening(x,z,1.5)) sites.push({part:'CourtDrain',x,y:groundLevel(x,z)+.035,z})
  }
  return sites
}
