import { eastStreet, eastShift, garages, inside, onNewPaving, parking, onCourtDrive, eastWing } from './aerial.ts'
// Local metres. The median is z = 0. The street runs about 8.5° north of east.
// Relative block sizes are estimates, including roof overhangs, not survey data.
import { crossings, mouth, passageAt } from './crossings.ts'
export const limits = { left: -279, right: 125, north: -251.6, south: 245 }
// Shared roadside datum, mirrored at the median. Move the complete gate rather
// than skewing a roof, a pier, or its collision footprint independently.
export const roadsideFenceZ = 9.7
export const mainGate = {
  sourceWallZ: 14.24,
  wallX: 46.5, wallWidth: 18.8, wallDepth: .49,
  // Seat the brick end post 0.05 m into the masonry (no visible seam or gap).
  fenceJoinX: 56.10,
  lampX: 12.6, lampZ: 10.8,
  planterX: 10.3, planterZ: 22.2, planterStride: 1.3, planterCount: 5,
  markingFront: 9.2, markingBack: 14.65, markingHalfWidth: 3,
}
export function entranceZ(sign: number, northPlanZ: number) {
  return -sign * (northPlanZ + mainGate.sourceWallZ - roadsideFenceZ)
}
export const roadsideFenceSpans = [[-282, -211], [-197, -mainGate.fenceJoinX], [mainGate.fenceJoinX, 128]] as const
// Viewed from inside the north campus toward the street (south): vehicle
// opening is screen-left, RFID pedestrian lanes are middle, lodge screen-right.
export const northWestGate = {
  z:-roadsideFenceZ, westJoin:-212.15, eastJoin:-198.8,
  boothX:-209.97, boothZ:-11.2, boothW:4.08, boothD:3,
  readers:[-207.65,-206.35,-205.15], laneCenters:[-207,-205.75],
  carLeft:-204.70, carRight:-199.27, carCenter:-201.985,
  approachNorth:-19.1, approachSouth:-8.5,
}
export function frontFenceSpans(sign:number) {
  return sign<0?[[ -282,northWestGate.westJoin],[northWestGate.eastJoin,-mainGate.fenceJoinX],[mainGate.fenceJoinX,128]]:roadsideFenceSpans
}
// The northern termination of the x=-204 internal street in the user's view.
// A short exterior landing extends just beyond the new openable gate.
export const northRearGate={name:'北区北侧小门',x:-204,z:-248,left:-205.6,right:-202.4,roadZ:-241.2,outerZ:-251.6,width:3.2}
export function northWestGateClear(x:number,z:number,pad=0) {
  return x>=northWestGate.westJoin-.25-pad&&x<=northWestGate.eastJoin+.25+pad&&z>=-16.8-pad&&z<=northWestGate.approachSouth+pad
}
export function rearGateClear(x:number,z:number,pad=0) {
  return Math.abs(x-northRearGate.x)<=northRearGate.width/2+pad&&z>=northRearGate.outerZ-pad&&z<=northRearGate.roadZ+pad
}
export const ancientTree = { x: -69.5, z: -69 }
// First U-court north of the west crossing. The arch faces the track.
export const heritageGate = { name: '附中老校门', x: -216, z: -44, w: 16, d: 18 }
export const statue = { x: 0, z: -105, radius: 3.15 }
export const venus = { name: '断臂维纳斯', x: 0, z: 113, radius: 3.05 }
export const training = { name: '北区田径器械区', x: -86.5, z: -99, w: 10, d: 108 }
export function inTraining(x: number, z: number) {
  return Math.abs(x - training.x) <= training.w/2 && Math.abs(z - training.z) <= training.d/2
}
export const courtTrees = [
  [18, -95],
  [29, -95],
  [43, -95],
  [22, -116],
  [41, -116],
  [26, -99.37],
  [39, -110.62],
]
export const pools = [-1, 1].map((side) => ({ side, x: side * 29, z: -105, bridge: side * 35 }))
// The original dais is replaced by a pair of trees and an open west access.
export const oldFlagCourt = { x: -195.8, z: -92, w: 6.4, d: 11.2 }
// 0.30 m inside the football touchline (x=-179.5), retaining the midfield axis.
export const flagCourt = { name: '北区升旗台', x: -176, z: -92, w: 6.4, d: 11.2 }
export const oldFlagTrees = [{x:-196.2,z:-96.7},{x:-196.2,z:-87.3}]
// Separate tree pits inside the south plaza. Leave the gate apron open.
export const plazaTrees = [
  [27, 38], [34, 38], [41, 38], [48, 38],
  [15, 43], [34, 44], [39, 44], [56, 43], [61, 45],
  [18, 46], [23, 46], [49, 46],
  [18, 55], [23, 54], [50, 54], [58, 55],
  [34, 56], [39, 56], [61, 59],
  [26, 61], [33, 61], [42, 61], [49, 62],
]
export const yellowPaths = [-1, 1].flatMap((sign) =>
  [-36, 36].flatMap((x) => [
    { x, z: sign * 50, length: 55.4, width: 3.03, angle: -0.519 },
    { x, z: sign * 50, length: 55.4, width: 3.03, angle: 0.519 },
    { x, z: sign * 50, length: 53, width: 4.08, angle: 0 },
  ]),
)
export function onYellowPath(x: number, z: number, margin = 0) {
  return yellowPaths.some((path) => {
    if (Math.sign(z) !== Math.sign(path.z)) return false
    const dx = x - path.x, dz = z - path.z
    const cos = Math.cos(path.angle), sin = Math.sin(path.angle)
    return Math.abs(dx * cos - dz * sin) <= path.length / 2 + margin &&
      Math.abs(dx * sin + dz * cos) <= path.width / 2 + margin
  })
}
export const landmarks = [
  { name: '北区广场', x: 2.6, z: -33, heading: 0 },
  { name: '南区广场', x: 3.3, z: 34, heading: Math.PI + 0.09 },
  { name: '北区操场', x: -161, z: -52, heading: 0 },
  { name: '南区操场', x: -140, z: 205, heading: 0 },
  { name: '体育馆前', x: -138, z: -161.5, heading: 0 },
  { name: '北区长椅', x: -13.75, z: -49, heading: -Math.PI / 2 },
  { name: '西侧楼群', x: -205, z: 96, heading: -Math.PI / 2 },
  { name: '南区连廊', x: 9, z: 72, heading: Math.PI },
  { name: '校区间主路', x: 0, z: 0, heading: 0 },
  { name: '西侧便门', x: -204, z: 0, heading: 0 },
  { name: '南区看台', x: -187.2, z: 150, heading: -Math.PI / 2 },
  { name: '北区后院', x: 0, z: -162, heading: 0 },
  { name: '南梁古树', x: -68, z: -59, heading: -0.15 },
  { name: '北区网球场', x: -101, z: -56, heading: 0 },
  { name: flagCourt.name, x: flagCourt.x + flagCourt.w/2 + 2.2, z: flagCourt.z, heading: -Math.PI / 2 },
  { name: '北区拱廊', x: 0, z: -66, heading: 0 },
  { name: heritageGate.name, x: heritageGate.x + 14, z: heritageGate.z, heading: -Math.PI / 2 },
  { name: '孔子像', x: 4.6, z: -95, heading: -0.431 },
  { name: '西水院', x: -15, z: -100, heading: -1.25 },
  { name: '东水院', x: 15, z: -100, heading: 1.25 },
  { name: '黄砖林荫路', x: 12.6, z: -50, heading: Math.PI / 2 },
  { name: '南区东通道', x: 33.25, z: 153, heading: 0 },
  { name: '北区西通道', x: -35, z: -112, heading: 0 },
]
// Estimated from the risers and the two field-side views, in metres.
export const westRise = 1.44
export const westAisles = [69,108,150,192,219]
export const bleachers = [
  { name: '南区操场看台', x: -191.6, z: 144, w: 6.8, d: 162, tiers: 8 },
]
export const fields = [
  { x: -155, z: -92, w: 73, d: 132, fw: 49, fd: 92, lanes: 6 },
  { x: -140, z: 150, w: 91, d: 174, fw: 65, fd: 106, lanes: 8 },
]
// Raised track decks cover their full bounding rectangles: the green
// corners outside the oval are rubber aprons, not exposed soil.
export const northTrackWalk = {x: -114.1, z: fields[0].z, w: 8.85, d: 119}
function inSportDeck(x: number, z: number, f: {x:number;z:number;w:number;d:number}, pad = 0) {
  return Math.abs(x - f.x) <= f.w / 2 + pad && Math.abs(z - f.z) <= f.d / 2 + pad
}
// Sports aprons stop at the planted verge and the west retaining wall.
// North basketball forecourt, looking east from the green track deck:
// the gym cross street (-158.2) is to the left and the north fence (-149)
// to the right. Join, but never overlap, the two existing green strips.
export const northBasketballApron = {x:-100,z:-153.6,w:37,d:9.2}
// Sparse shade trees across the entire photographed rubber apron between the court
// fence and gym street. Approximate planting positions, not survey coordinates.
export const northApronTrees = [
  {x:-84.3,z:-155.0,h:5.4}, {x:-90.7,z:-154.5,h:5.9},
  {x:-96.8,z:-152.7,h:5.5}, {x:-103.2,z:-154.1,h:6.15},
  {x:-109.9,z:-152.9,h:5.65}, {x:-116.1,z:-154.3,h:5.85},
] as const
export const trackRoadAprons = [
  northBasketballApron,
  {x:-84.75,z:-38.75,w:13.5,d:12.5}, // short link south of the training pad
  {x:-193.75,z:39.45,w:2.5,d:34.1}, // retaining wall (-195) to court (-192.5)
  {x:-190.25,z:59.75,w:9.5,d:6.5}, // court end to south track apron
  {x:-186.85,z:144,w:2.7,d:162}, // west terrace foot
]
export function sportDeckAt(x: number,z: number,pad=0) {
  return onPitch(x,z) || [northTrackWalk,...trackRoadAprons,...fields].some(f=>inSportDeck(x,z,f,pad))
}
// The school's sports centre lists six basketball courts and one tennis court.
// Their allocation between the two visible banks is an estimate.
export const courts = [
  ...[-184, -164, -144, -124].map((x) => ({ x, z: 41, w: 17, d: 31, tennis: false })),
  ...[-133, -101].map((z) => ({ x: -101, z, w: 17, d: 31, tennis: false })),
  { x: -101, z: -67, w: 18, d: 36, tennis: true },
]
export const campuses = [
  { sign: -1, front: -82, depth: 15, rear: -129, floors: 4, gap: 11.5, span: 64, returnDepth: 25 },
  { sign: 1, front: 81.5, depth: 17, rear: 135.5, floors: 4, gap: 12, span: 66, returnDepth: 39 },
]
// Through routes behind each court. The north opening follows the facade bays.
const northBay = (2 * campuses[0].span) / 30
export const northPassage = {
  steps: 0,
  tread: 0,
  width: 2 * northBay,
  inner: 7 * northBay,
  outer: 9 * northBay,
  z: campuses[0].rear,
  d: 13,
}
// From the dorms (-Z), climb one flight to the link, then cross level into the court.
export const southCourt = { half: 54, front: campuses[1].front + campuses[1].depth / 2, back: campuses[1].rear - 6.5, height: 2.48 }
export const southPassage = {
  inner: 28.5,
  outer: 38,
  z: southCourt.back + 4.5,
  d: 9,
  steps: 16,
  tread: 0.39,
  width: 5.28,
}
export const southMouth = southPassage.z + southPassage.d / 2
export const southFoot = southMouth + southPassage.steps * southPassage.tread
// Actual entry treads, shared by the collision boxes and legacy save recovery.
export function entranceTreads(edge:number,sign:number) {
  return Array.from({length:6},(_,i)=>({
    z:edge-sign*(4.2-.4*i),w:10,d:.4,h:.17*(i+1),
  }))
}
// The gate, front arch and water gardens share one level. Only the side lanes
// descend in the open. Under the court, a level slab spans the lower ground.
export const sideGrade = { start: 92, end: southCourt.back, inner: 82, west: 94.5, east: 119 }
export const rearBank = { start: 237.05, end: 238.2, outer: 120 }
export const spineRoad = { x: -76, width: 4 }
// Shared bounds for the road mesh, map, surface sounds and plant clearances.
// Contiguous strips share edges without rendering two coplanar surfaces.
export const northRoads = [
  { l: -276.2, r: 82, n: -241.2, s: -234.8 },
  { l: -276.2, r: -269.8, n: -234.8, s: -12.2 },
  { l: -207.4, r: -200.6, n: -234.8, s: -8.5 },
  { l: -200.6, r: -78, n: -164.8, s: -158.2 },
  { l: -269.8, r: -207.4, n: -16.8, s: -12.2 },
  { l: -200.6, r: -78, n: -19.1, s: -13.3 },
  { l: 76, r: 82, n: -234.8, s: -14 },
  { l: -74, r: 76, n: -164.8, s: -158.2 },
  { l: -78, r: -74, n: -234.8, s: -13.3 },
  // The independently split vehicle apron adjoins, rather than overlaps, the old road.
  { l: -200.6, r: -199.2, n: -13.3, s: -8.5 },
]
export const southRoads = [
  { l: -276.2, r: 82, n: 238.2, s: 244.2 },
  { l: -276.2, r: -269.8, n: 12.2, s: 238.2 },
  { l: -207.4, r: -200.6, n: 8.5, s: 238.2 },
  { l: -269.8, r: -207.4, n: 12.2, s: 16.4 },
  { l: -200.6, r: -78, n: 13.3, s: 19.1 },
  { l: -78, r: -74, n: 13.3, s: 238.2 },
  eastStreet,
  { l: -74, r: 76, n: 154.2, s: 159.8 },
]
export const campusRoads = [...northRoads, ...southRoads]
// A single 1.54 m sports platform. The two requested east stairs align
// with the clear space between sand pit / parallel bars and the tennis boundary.
export const fieldRise = 1.54
export const highRoad = .72
export const gymRoadExtra = .54
export const northDeck = {l:-191.5, r:-81.5, n:-158.2, s:-26}
export const eastEntries = [-143, -121.1, -85.25, -62, -36] // keep the photographed entry; restore the adjacent verge
export const southEntries = [-179, -151, -122, -96]
export const westEntries = [-135, -92, -52]
// The basketball side of the gym street is one continuous retaining wall, without stairs.
export const northEntries: number[] = []
export const entryWidth = 3.6
export type FieldSide = 'east'|'south'|'west'|'north'
export type FieldAccess = {side:FieldSide; center:number; width:number; axisX:boolean; dir:number;
  edge:number; road:number; foot:number; crest:number; steps:number; tread:number; low:number; rise:number}
type DeckRect = {l:number;r:number;n:number;s:number}
// Keep the west-side low edge rail where it does not cross a stair, and
// remove only the east low rail between the north oval and ball courts.
export function trackRailSegments(f:typeof fields[number]) {
  const out:{x:number;lo:number;hi:number}[]=[]
  for(const side of [-1,1]){
    if((f.z<0&&side>0)||(f.z>0&&side<0))continue
    const x=f.x+side*(f.w/2+1)
    for(const offset of [-.27,.27]){
      const center=f.z+f.d*offset,half=f.d*.09
      let spans=[[center-half,center+half]]
      if(f.z<0)for(const access of westEntries){
        const a=access-entryWidth/2-.16,b=access+entryWidth/2+.16
        spans=spans.flatMap(([lo,hi])=>b<=lo||a>=hi?[[lo,hi]]:[[lo,Math.min(a,hi)],[Math.max(b,lo),hi]].filter(([l,r])=>r-l>.1))
      }
      for(const [lo,hi] of spans)out.push({x,lo,hi})
    }
  }
  return out
}
export function fieldVerge(x:number,z:number) {
  const {l,r,n,s} = northDeck
  if (x>r && x<-78 && z>=n && z<=s) return eastEntries.some(v=>Math.abs(z-v)<entryWidth/2) ? '石板路' : '草地'
  if (x>=-200.6 && x<-78 && z>s && z<-19.1) return southEntries.some(v=>Math.abs(x-v)<entryWidth/2) ? '石板路' : '草地'
  if (x<l && x>-200.6 && z>=n && z<=s) return westEntries.some(v=>Math.abs(z-v)<entryWidth/2) ? '石板路' : '草地'
}
export const terrace = { l: -268.3, r: -218.8, n: -29.6, s: -17, height: 1.08 }
export function onCampusRoad(x: number, z: number, margin = 0) {
  return onNewPaving(x,z,margin) || campusRoads.some(b => inside(b,b===eastStreet ? x-eastShift(z) : x,z,margin))
}
export function onPitch(x: number, z: number) {
  const {l,r,n,s} = northDeck
  return x>=l && x<=r && z>=n && z<=s
}
export function onTerrace(x: number, z: number) {
  return x >= terrace.l && x <= terrace.r && z >= terrace.n && z <= terrace.s
}
// Two paved stubs meet the same street. Only the rear one is below field level.
export const fieldLinks = [
  { name: '南区后院石阶', z: 157, width: 5.4, steps: 16, rise: southCourt.height / 16, start: 81.76, tread: 0.38, level: false },
  { name: '南区广场石阶', z: 82, width: 5.4, steps: 4, rise: 0.15, start: 80.7, tread: 0.4, level: true },
]
export const fieldEdge = fields[1].x + fields[1].w / 2
export const roseWalk = { name: '临街蔷薇', x: -70, z: -12.6, heading: Math.PI }
export function clearApproach(x: number, z: number, pad: number) {
  return northWestGateClear(x,z,pad)||rearGateClear(x,z,pad)||northFieldAccessAt(x,z,pad) || (x <= spineRoad.x && x >= fieldEdge - pad &&
    fieldLinks.some(l => Math.abs(z - l.z) < l.width / 2 + pad)) ||
    (Math.abs(x - flagCourt.x) <= flagCourt.w / 2 + pad && Math.abs(z - flagCourt.z) <= flagCourt.d / 2 + pad)
}
// Short parabolic transitions join a constant grade at both ends.
function eased(t: number) {
  const a = 0.16
  if (t <= 0 || t >= 1) return t <= 0 ? 0 : 1
  if (t < a) return t*t / (2*a*(1-a))
  if (t > 1-a) return 1-(1-t)**2 / (2*a*(1-a))
  return (t-a/2) / (1-a)
}
// Break lines shared by the ground mesh and walkable road profile.
// Keep asphalt, planted banks, and physical ground on the same sampled profile.
export const gradeX = [-280,-269.8,-218,-209,-207.4,-200.6,-199.35,-195,-194.65,-192.6,-191.5,
  ...Array.from({length:13},(_,i)=>-190+i*8),-81.5,-78,-74,-70].sort((a,b)=>a-b)
export const gradeZ = [-184,-169,-158.2,-156.2,-28,-26,-19.1,-13.3,-10.04,16.4,17,19.1,50,63,225,238.2,
  ...westEntries.flatMap(z=>[z-3,z-entryWidth/2,z+entryWidth/2,z+3])].sort((a,b)=>a-b)
const ramp = (v:number, a:number, b:number) => Math.min(1,Math.max(0,(v-a)/(b-a)))
export function groundLevel(x: number, z: number) {
  if (z < -10.04 && z > -184 && x > -209 && x < -70) {
    // The two streets climb away from the same southeast corner.
    const eastGrade = ramp(-z,19.1,158.2), westGrade = ramp(-x,78,191.5)
    // At the gym the road climbs gently westward; the 54 cm extra rise
    // eases in and out over the 122.6 m block, rather than tilting a rigid road.
    const extra = gymRoadExtra * eased(ramp(-x,78,200.6)) * eased(eastGrade)
    const road = (highRoad * Math.max(westGrade,eastGrade) + extra)
      * ramp(x,-209,-200.6) * ramp(x,-70,-74) * ramp(z,-184,-169) * ramp(z,-10.04,-13.3)
    if(x>-200.6&&x<northDeck.l&&z>northDeck.n&&z<northDeck.s){
      const shoulders=eased((x+200.6)/1.25)*eased((northDeck.l-x)/1.1)
      const ends=eased((z-northDeck.n)/2)*eased((northDeck.s-z)/2)
      const paths=Math.min(...westEntries.map(v=>eased((Math.abs(z-v)-entryWidth/2)/1.2)))
      return road+Math.max(0,Math.min(.36,fieldRise-.08-road))*shoulders*ends*paths
    }
    return road
  }
  if (x < -194.65 && x > -280 && z>16.4 && z<238.2) {
    // The west road climbs from the gate beside the raised building foundations.
    const lane = ramp(z,19.1,50)
    const base = lane + (ramp(z,16.4,17) - lane) * ramp(x,-207.4,-218)
    return westRise * base * ramp(x,-280,-269.8) * ramp(x,-194.65,-195) * ramp(z,238.2,225)
  }
  const { start, end, inner, east, west } = sideGrade
  const outer = x < 0 ? west : east
  if (z <= start || x >= east || x <= -rearBank.outer) return 0
  const drop = eased((z - start) / (end - start))
  let edge = eased((outer - Math.abs(x)) / (outer - inner))
  if (x < -inner && z > rearBank.start) {
    const lane = eased((x + rearBank.outer) / (rearBank.outer - inner))
    edge += (lane - edge) * eased((z - rearBank.start) / (rearBank.end - rearBank.start))
  }
  return edge ? -southCourt.height * drop * edge : 0
}
// Keep the lip flush across the bank, then ease the crossfall out on descent.
export function walkGrade(x:number,z:number) {
  const g = garages.find(b=>inside(b,x,z))
  if(!g)return groundLevel(x,z)
  const t=(z-g.n)/(g.s-g.n)
  return (1-t)*groundLevel(x,g.n)-t*g.depth
}
// Shared staircase geometry, collision and map footprints. An inset is only cut if a flight is authored.
function makeFieldAccess(side:FieldSide,center:number):FieldAccess {
  const axisX=side==='east'||side==='west', dir=side==='east'||side==='south'?-1:1
  const edge=side==='east'?northDeck.r:side==='west'?northDeck.l:side==='south'?northDeck.s:northDeck.n
  const road=side==='east'?-78:side==='west'?-200.6:side==='south'?-19.1:northDeck.n
  const low=groundLevel(axisX?road:center,axisX?center:road)
  const steps=Math.ceil((fieldRise-low)/.17), tread=.36, rise=(fieldRise-low)/steps
  const foot=side==='north'?edge:edge-dir*steps*tread
  return {side,center,width:entryWidth,axisX,dir,edge,road,foot,crest:foot+dir*steps*tread,steps,tread,low,rise}
}
export const northFieldAccesses:FieldAccess[]=[
  ...eastEntries.map(z=>makeFieldAccess('east',z)), ...southEntries.map(x=>makeFieldAccess('south',x)),
  ...westEntries.map(z=>makeFieldAccess('west',z)), ...northEntries.map(x=>makeFieldAccess('north',x)),
]
export function fieldAccessRect(a:FieldAccess,from=a.road,to=a.crest):DeckRect {
  const lo=Math.min(from,to),hi=Math.max(from,to),left=a.center-a.width/2,right=a.center+a.width/2
  return a.axisX?{l:lo,r:hi,n:left,s:right}:{l:left,r:right,n:lo,s:hi}
}
export function northFieldAccessAt(x:number,z:number,pad=0) {
  return northFieldAccesses.some(a=>{
    const b=fieldAccessRect(a)
    return x>=b.l-pad&&x<=b.r+pad&&z>=b.n-pad&&z<=b.s+pad
  })
}
export function fieldStairTreads(a:FieldAccess) {
  return Array.from({length:a.steps},(_,i)=>{
    const along=a.foot+a.dir*(i+.5)*a.tread
    return {x:a.axisX?along:a.center,z:a.axisX?a.center:along,w:a.axisX?a.tread:a.width,d:a.axisX?a.width:a.tread,
      top:a.low+a.rise*(i+1),bottom:-.05}
  })
}
export function fieldStairGrade(x:number,z:number) {
  for(const a of northFieldAccesses){
    const along=a.axisX?x:z,cross=a.axisX?z:x,dist=(along-a.foot)*a.dir
    if(Math.abs(cross-a.center)<=a.width/2&&dist>=0&&dist<a.steps*a.tread)
      return a.low+a.rise*Math.min(a.steps,1+Math.floor(dist/a.tread))
  }
}
export function northDeckPieces() {
  let pieces:DeckRect[]=[northDeck]
  for(const a of northFieldAccesses.filter(a=>a.side==='north')){
    const cut=fieldAccessRect(a,a.foot,a.crest)
    pieces=pieces.flatMap(b=>{
      if(cut.r<=b.l||cut.l>=b.r||cut.s<=b.n||cut.n>=b.s)return [b]
      const lo=Math.max(b.l,cut.l),hi=Math.min(b.r,cut.r),n=Math.max(b.n,cut.n),s=Math.min(b.s,cut.s)
      return [
        {...b,r:lo},{...b,l:hi},{l:lo,r:hi,n:b.n,s:n},{l:lo,r:hi,n:s,s:b.s}
      ].filter(q=>q.r>q.l&&q.s>q.n)
    })
  }
  return pieces
}
export function yardGrade(x: number, z: number) {
  const step=fieldStairGrade(x,z)
  if(step!==undefined)return step
  if (onPitch(x, z)) return fieldRise
  const b = bleachers[0]
  if (inSportDeck(x,z,b)) return westRise * Math.min(b.tiers,1+Math.floor((b.x+b.w/2-x)*b.tiers/b.w))/b.tiers
  if (onTerrace(x, z)) return terrace.height
  const ax = Math.abs(x)
  if (z <= southCourt.back && ax <= southCourt.half) return 0
  if (ax >= southPassage.inner && ax <= southPassage.outer && z > southCourt.back && z <= southMouth)
    return 0
  return walkGrade(x, z)
}
export const southPools = pools.map(({ side, x }) => ({
  side, x, z: 113, bridge: side * (southPassage.inner + southPassage.outer) / 2,
}))
export const southTrees = courtTrees.map(([x, z]) => [x, 8 - z])
export const passages = [northPassage, southPassage]
export const westCourts = [
  { z: 44, half: 21, near: -223, far: -209 },
  { z: 119, half: 15, near: -210, far: -210 },
  { z: 197, half: 22, near: -209, far: -223 },
]
// Closed doors face the paths that terminate at the links.
export const westLinks = westCourts.slice(1).map((court, i) => {
  const start = westCourts[i].z + westCourts[i].half + 6
  const end = court.z - court.half - 6
  return { x: -225, z: (start + end) / 2, d: end - start, w: 11, door: i === 0 ? 82 : 157 }
})
export const westGardens = westLinks.map(link => ({
  l: -269.8, r: link.x - link.w / 2, n: -link.z - link.d / 2, s: -link.z + link.d / 2,
  walk: -link.door, bed: -link.z - link.d / 2 + 2.64,
}))
export const crabapples = westGardens.flatMap(g =>
  [-260, -251.5, -243, -234.5].flatMap(x => [-1, 1].map(side => ({x, z: g.walk + side * 5.45}))))
export const fenceTrees = [-265, -256, -247, -238, -229, -220, -211.5].flatMap(x => [{x,z:-11.03}, {x,z:11.03}]).filter(p=>!northWestGateClear(p.x,p.z,.7))
export function inWestGarden(x: number, z: number, pad = 0) {
  return westGardens.some(g => x >= g.l - pad && x <= g.r + pad && z >= g.n - pad && z <= g.s + pad)
}
export type Footprint = { x: number; z: number; w: number; d: number; floors: number }
export const buildings: Footprint[] = []
function add(x: number, z: number, w: number, d: number, floors: number) {
  buildings.push({ x, z, w, d, floors })
}
for (const { sign: s, floors: n, front, depth: frontDepth, rear, span, gap, returnDepth } of campuses) {
  // Continuous wings with a set-back outer return and inward-facing end bay.
  for (const side of [-1, 1]) {
    add((side * (span + gap)) / 2, front, span - gap, frontDepth, n)
    if (s < 0) {
      add(side * (span - 6), (rear + 6.5 + front - 7.5) / 2, 12, front - rear - 14, n)
      add(side * 15.6, -118, 10, 9, 5)
      continue
    }
    add(side * (span - 6), southCourt.front + returnDepth / 2, 12, returnDepth, n)
    add(side * 15.6, 125.5, 10, 7, 5)
    // Both wings start flush with the courtyard facade and project toward the dorms.
    const tip = rear + 14
    const depth = tip - southCourt.back
    const mid = southCourt.back + depth / 2
    add(side * 60, southCourt.back + 5, 12, 10, n)
    add(side * 46, mid, 16, depth, n)
    add(side * 23.5, mid, 10, depth, n)
  }
  // The middle of each rear elevation projects past the two passage mouths.
  if (s < 0) {
    add(0, rear, span * 2, 13, n)
    add(0, rear - 11.5, 54, 10, n)
  } else add(0, southCourt.back + 11, 37, 22, n)
  // Three open courts per side in the west-facing aerial. Separate the
  // wings at the spine so roofs no longer pass through each other.
  for (const { z, half, near, far } of westCourts) {
    const setback = s === -1 && z === 44 ? 2.5 : 0
    add(-261, s * (z + setback / 2), 13, 2 * half + 12 - setback, 5)
    for (const [end, tip] of [
      [-1, near],
      [1, far],
    ]) {
      const inset = end < 0 ? setback : 0
      add((tip - 254.5) / 2, s * (z + end * half + inset / 2), tip + 254.5, 12 - inset, 5)
    }
  }
}
// Align each entrance with its own facade, including the lower southern wing.
export const backHalls = [
  { x: -40, z: -218, w: 56, d: 23, floors: 5 },
  { x: 35, z: -217, w: 72, d: 25, floors: 5 },
  { x: 35, z: -181.5, w: 72, d: 22, floors: 5 },
  { x: -42, z: -181, w: 49, d: 19, floors: 2 },
  { x: -41, z: 216, w: 55, d: 24, floors: 4 },
  { x: 35, z: 218, w: 72, d: 24, floors: 5 },
  { x: 35, z: 173, w: 72, d: 23, floors: 5 },
  { x: -42, z: 173, w: 50, d: 20, floors: 2 },
]
// Measure the entrance court from each dorm's end wall using its own window spacing.
// Its one open volume reaches exactly two of the dorm facade's storeys.
export const facadeBays = (length: number) => Math.round(length / 4)
export const hallHeight = (floors: number) => floors * 3.68 + 0.78
const thirdBay = (b: Footprint) => b.x - b.w / 2 + (3 * b.w) / facadeBays(b.w)
export const diningHalls = [-1, 1].map((sign) => {
  const [a, b] = backHalls.filter((h) => h.x > 0 && Math.sign(h.z) === sign).sort((a, b) => a.z - b.z)
  const left = Math.max(thirdBay(a), thirdBay(b)),
    right = Math.min(a.x + a.w / 2, b.x + b.w / 2)
  const near = a.z + a.d / 2,
    far = b.z - b.d / 2
  return {
    approachZ: sign < 0 ? -197 : 193,
    approachHalf: sign < 0 ? 3.5 : 5,
    name: sign < 0 ? '北区食堂' : '南区食堂',
    x: (left + right) / 2,
    z: (near + far) / 2,
    w: right - left,
    d: far - near,
    floors: 1,
    height: (2 * hallHeight(a.floors)) / a.floors,
  }
})
// Each dorm has one entrance on the street end and one facing the dining court.
// Centre each doorway within a window bay so it clears the structural piers.
export const dormEntrances = diningHalls.flatMap((hall) =>
  backHalls
    .filter((b) => b.x > 0 && Math.sign(b.z) === Math.sign(hall.z))
    .flatMap((b) => {
      const nx = facadeBays(b.w),
        nz = facadeBays(b.d)
      const end = b.x - b.w / 2,
        towardCourt = Math.sign(hall.z - b.z)
      const wall = b.z + (towardCourt * b.d) / 2
      const streetBay = Math.floor((nz - 1) / 2) + 0.5
      return [
        { x: end, z: wall - (towardCourt * streetBay * b.d) / nz, dx: -1, dz: 0 },
        { x: end + (1.5 * b.w) / nx, z: wall, dx: 0, dz: towardCourt },
      ]
    }),
)
buildings.push(...backHalls, ...diningHalls)
for (const hall of diningHalls) landmarks.push({ name: hall.name, x: -13, z: hall.z, heading: Math.PI / 2 })
for (const { name, z } of fieldLinks) landmarks.push({ name, z, x: spineRoad.x, heading: -Math.PI / 2 })
landmarks.push(roseWalk)
landmarks.push(
  { name: '西楼海棠庭院', x: -265, z: -157, heading: Math.PI / 2 },
  { name: '临街校道', x: -266, z: -14.5, heading: Math.PI / 2 },
  { name: '体育馆前路', x: -189, z: -161.5, heading: Math.PI / 2 },
  { name: venus.name, x: 2.2, z: venus.z - 10, heading: Math.PI + .217 },
  { name: training.name, x: training.x, z: -75, heading: 0 },
  ...crossings.map(c => ({name:c.name, x:c.x + c.bend / 2, z:-mouth-2.45, heading:Math.PI})),
)
// Low eastern courtyard, shown separately from the two main quadrangles.
add(172, -95, 82, 13, 3)
add(137.5, -72.5, 13, 32, 3)
add(150, -54.5, 12, 19, 3)
add(178, -38.5, 76, 13, 3)
add(205, -57, 21, 24, 1)
export const gym = { x: -138, z: -201, w: 94, d: 64 }
// Areas distinguishable in the 50 m crops, registered to the street and tracks.
// The pale stepped surfaces by the east gardens have uncertain heights.
export const terraces = [
  {x: 102, z: 44, w: 34, d: 46},
  {x: 104, z: 75, w: 29, d: 16}, {x: 105, z: 88, w: 19, d: 10},
]
// Low, walkable planting islands in the open apron, with gaps for all
// existing doors, crossings and links between the quadrangles.
export const gardens: { x: number; z: number; w: number; d: number }[] = []
for (const s of [-1, 1]) {
  for (const side of [-1, 1]) {
    for (const x of [24, 45]) gardens.push({ x: side * x, z: s * 232, w: 16, d: 3.4 })
    // South gate opens directly onto paving. Planting on that side is confined
    // to individual tree pits further inside the fans of yellow paths.
    for (const z of s < 0 ? [32, 69] : [69]) {
      if (side > 0 && z === 32) {
        // Keep a full-width pedestrian link to the eastern stair mouth.
        gardens.push({x:35,z:-32,w:8,d:4}, {x:54,z:-32,w:14,d:4})
      } else gardens.push({ x: side * 46, z: s * z, w: 30, d: 4 })
      gardens.push({ x: side * 21, z: s * z, w: 14, d: 4 })
    }
  }
  // The northern links now face the two stone crabapple courtyards.
  if (s > 0) for (const link of westLinks)
    for (const dz of [-6, 6])
      gardens.push({ x: -248, z: s * (link.door + dz), w: 25, d: 4 })
  gardens.push({ x: -214.5, z: s * 28, w: 7.4, d: 4 })
  gardens.push({ x: -216, z: s * 216, w: 9, d: 8 })
}
for (const x of [94, 112]) {
  for (const z of [-212, -178]) gardens.push({ x, z, w: 12, d: 26 })
  gardens.push({ x: x===94?97:x, z: 116, w: x===94?12:14, d: 24 })
}
// South teaching block, viewed from the dorms. The two wings stop short
// of the centre. Split the outer lawns by paving and leave both stair axes open.
export const southRearBeds = [-1, 1].flatMap(side => [
  { x: side * 11.7, z: 153, w: 14.2, d: 1.75 },
  { x: side * 23.9, z: 152.65, w: 7.8, d: 1.9 },
  { x: side * 46.4, z: 152.65, w: 14, d: 1.9 },
  ...[143.7, 150.4].flatMap(z => [58.6, 64.6].map(x => ({ x: side * x, z, w: 4.6, d: 5 }))),
])
gardens.push(...southRearBeds)
// Planted courts, track margins and the sheltered strips visible around the gym.
// Short islands stop at east-west paths and at the gaps between dormitories.
for (const sign of [-1, 1]) {
  for (const z of [54, 207]) gardens.push({ x: -237, z: sign * z, w: 26, d: 3.1 })
  gardens.push(
    { x: -214, z: sign * 187, w: 7.6, d: 8.4 },
    { x: 109, z: sign * 147.5, w: 16, d: 8 },
    { x: sign>0?87.5:85, z: sign * 178, w: 2.8, d: 27 },
    { x: sign>0?87.5:85, z: sign * 213, w: 2.8, d: 24 },
  )
}
gardens.push(
  { x: -191, z: -202, w: 5.4, d: 55 },
  { x: -86.5, z: -201, w: 4.6, d: 54 },
  // Split the former continuous west beds at the new access paths. The
  // former flag court is planted on either side of the midfield crossing.
  ...[[-149.5,-137.35],[-132.65,-110.5],[-74,-54.35],[-49.65,-40]].map(([a,b])=>({x:-197.5,z:(a+b)/2,w:3.5,d:b-a})),
  ...oldFlagTrees.map(p=>({...p,w:4.2,d:4.0})),
  { x: -87, z: 119.5, w: 4.4, d: 61 },
  { x: -87, z: 184, w: 4.4, d: 43 },
  { x: -198.4, z: 95, w: 2.4, d: 18 },
  { x: -198.4, z: 208, w: 2.4, d: 35 },
  { x: -246, z: 228.8, w: 35, d: 3.4 },
  { x: 106, z: -105.5, w: 22, d: 5 },
  { x: 93, z: -94.8, w: 13, d: 4.6 },
  { x: 108, z: 172, w: 14, d: 16 },
)
// Separate planting beds leave the cross-path at z=195 open.
gardens.push({x: 93, z: 175, w: 5, d: 32}, {x: 93, z: 211.5, w: 5, d: 27}, {x: -100.6, z: 34, w: 6.8, d: 25})
// Leave a paved gap between the bed and the facade. Break the beds at the doors.
export const frontageBeds = [
  { from: -64, to: -47, wall: -206.5, side: 1 },
  { from: -33, to: -15, wall: -206.5, side: 1 },
  { from: -64, to: -48, wall: -171.5, side: 1 },
  { from: -36, to: -21, wall: -171.5, side: 1 },
  { from: 3, to: 29, wall: -170.5, side: 1 },
  { from: 41, to: 67, wall: -170.5, side: 1 },
  ...[-1, 1].flatMap((side) => [
    { from: Math.min(side * 6, side * 26), to: Math.max(side * 6, side * 26), wall: -145.5, side: -1 },
    { from: Math.min(side * 41, side * 61), to: Math.max(side * 41, side * 61), wall: -135.5, side: -1 },
  ]),
  { from: -64, to: -49, wall: 183, side: 1 },
  { from: -37, to: -24, wall: 183, side: 1 },
  { from: -61, to: -49, wall: 204, side: -1 },
  { from: -37, to: -28, wall: 204, side: -1 },
].map(({ from, to, wall, side }) => {
  const d = wall > 0 ? 2.1 : 2.7
  const gap = 2.3
  return { x: (from + to) / 2, w: to - from, z: wall + side * (gap + d / 2), d }
})
gardens.push(...frontageBeds)
export function inBounds(x: number, z: number) {
  return x >= limits.left && x <= limits.right && z >= limits.north && z <= limits.south
}
export function locationName(x: number, z: number, y = 0) {
  const crossing = passageAt(x,z,y) ?? crossings.find(c =>
    Math.abs(x-c.x) < 2.8 && Math.abs(Math.abs(z)-mouth) < 3)
  if (crossing) return crossing.name
  for (const g of garages) if(inside(g,x,z,1.2))return g.name
  for (const p of parking) if(inside(p,x,z,1.6))return p.name
  if(onCourtDrive(x,z))return '篮球场东侧车道'
  if(eastWing.some(b=>Math.abs(x-b.x)<b.w/2+2 && Math.abs(z-b.z)<b.d/2+2))return '北区东侧小楼'
  const student = nearestSchoolmate(x, z)
  if (student) return student.name
  if (inWestGarden(x, z)) return '西楼海棠庭院'
  if (x < -207.4 && z > 12 && z < 17 && onCampusRoad(x, z)) return '南区临街校道'
  if (x < -207.4 && z > -17 && z < -12 && onCampusRoad(x, z)) return '临街校道'
  if (x < -150 && x > -201 && z < -158 && z > -165 && onCampusRoad(x, z)) return '体育馆前路'
  if (Math.abs(x-northRearGate.x)<5.2 && Math.abs(z-northRearGate.z)<9.5) return northRearGate.name
  if (northWestGateClear(x,z) && z<-11) return '北区西便门'
  if (inTraining(x,z)) return training.name
  if (Math.hypot(x - venus.x, z - venus.z) < 10.5) return venus.name
  if (Math.abs(z-flagCourt.z)<=flagCourt.d/2+1.5 && Math.abs(x-flagCourt.x)<=flagCourt.w/2+4.5) return flagCourt.name
  if (Math.abs(z - roseWalk.z) <= 2.8 && Math.abs(x - roseWalk.x) < 6) return roseWalk.name
  for (const link of fieldLinks)
    if (x >= fieldEdge && x <= spineRoad.x + 2 && Math.abs(z - link.z) < link.width / 2) return link.name
  if (Math.abs(z) < 11) return '校区间道路'
  const area = z < 0 ? '北区' : '南区'
  for (const hall of diningHalls)
    if (x >= -15 && x <= hall.x + hall.w / 2 && Math.abs(z - hall.z) < hall.d / 2) return hall.name
  if (Math.hypot(x - ancientTree.x, z - ancientTree.z) < 11) return '南梁古树'
  for (const c of courts)
    if (Math.abs(x - c.x) < c.w / 2 + 1 && Math.abs(z - c.z) < c.d / 2 + 2)
      return area + (c.tennis ? '网球场' : '篮球场')
  if (Math.abs(x - heritageGate.x) < 16 && Math.abs(z - heritageGate.z) < 9) return heritageGate.name
  if (
    passages.some(
      (p) =>
        z <= (p.steps ? southFoot + 10 : p.z + p.d / 2 + 10.5) &&
        z >= p.z - p.d / 2 - (p.steps ? 6 : 1) &&
        Math.abs(Math.abs(x) - (p.inner + p.outer) / 2) < p.width / 2,
    )
  )
    return area + (x < 0 ? '西通道' : '东通道')
  if (z >= southCourt.front && z <= southCourt.back && Math.abs(x) < southCourt.half) return '南区教学楼中庭'
  if (z < -90 && z > -122.5 && Math.abs(x) < 52)
    return Math.abs(x) < 10 ? '孔子像' : x < 0 ? '西水院' : '东水院'
  if (x > 66 && x < 76 && z < -88 && z > -130) return '东侧花架'
  if (onYellowPath(x, z)) return z < 0 ? '黄砖林荫路' : '南区黄砖路'
  if (x < -204) return area + '西楼群'
  if (x < -78) return z < -154 ? '体育馆' : area + '运动场'
  if (Math.abs(z) < 30) return area + '校门'
  if (Math.abs(z) < 75) return area + '广场'
  return area + (Math.abs(z) < 151 ? '教学楼' : '后院')
}
export function surface(x: number, z: number, y = 0) {
  if (passageAt(x,z,y)) return '石板路'
  // The street deck shares its map coordinates with the two stone passages.
  // Keep the existing hard footfall at the two painted crossings.
  if (Math.abs(z) < 8.5 && Math.abs(x) > 5 && Math.abs(x + 204) > 4.5) return '柏油路'
  if(rearGateClear(x,z)||northFieldAccessAt(x,z)||inSportDeck(x,z,flagCourt))return '石板路'
  if(northWestGateClear(x,z)&&x<northWestGate.readers[2]-.02)return '石板路'
  if (inTraining(x,z) || inSportDeck(x,z,northTrackWalk)) return '跑道'
  if (terraces.some(t => Math.abs(x-t.x) < t.w/2 && Math.abs(z-t.z) < t.d/2)) return '石板路'
  if (onCampusRoad(x, z)) return '柏油路'
  const verge = fieldVerge(x,z)
  if (verge) return verge
  if (trackRoadAprons.some(p=>inSportDeck(x,z,p))) return '跑道'
  if (inWestGarden(x, z) || onTerrace(x, z)) return '石板路'
  if (clearApproach(x, z, 0)) return '石板路'
  if (onYellowPath(x, z)) return '石板路'
  if (gardens.some((g) => Math.abs(x - g.x) < g.w / 2 && Math.abs(z - g.z) < g.d / 2)) return '草地'
  if (bleachers.some((b) => Math.abs(x - b.x) < b.w / 2 + 2.5 && Math.abs(z - b.z) < b.d / 2 + 2))
    return '石板路'
  if (x >= -190 && x <= -84 && z >= -169 && z < -164) return '石板路'
  for (const f of fields) {
    const r = f.w / 2,
      d = Math.hypot(x - f.x, Math.max(0, Math.abs(z - f.z) - (f.d - f.w) / 2))
    if (inSportDeck(x,z,f)) return d >= r - f.lanes*1.12 - .32 ? '跑道' : '草地'
  }
  if (courts.some((p) => Math.abs(x - p.x) < p.w / 2 && Math.abs(z - p.z) < p.d / 2)) return '跑道'
  if(onPitch(x,z)) return '跑道'
  const az = Math.abs(z)
  return az < 12 ||
    (Math.abs(x - heritageGate.x) < heritageGate.w / 2 &&
      Math.abs(z - heritageGate.z) < heritageGate.d / 2) ||
    westLinks.some((l) => Math.abs(x - l.x) < l.w / 2 && Math.abs(az - l.z) < l.d / 2) ||
    (az > 9 && az < 29 && x > -279 && x < 115) ||
    (x >= -255 && x < -204 && westCourts.some((c) => Math.abs(az - c.z) < c.half - 6)) ||
    Math.abs(az - 82) < 4 ||
    Math.abs(az - 157) < 4 ||
    Math.abs(az - 237) < 4 ||
    Math.abs(x) < 73 ||
    Math.abs(x + 273) < 5 ||
    Math.abs(x + 204) < 5 ||
    Math.abs(x - spineRoad.x) <= spineRoad.width / 2 ||
    Math.abs(x - 79) < 5
    ? '石板路'
    : '草地'
}

export const classmate = { name: '倪文一', x: 4.2, z: -50.4, w: .48, d: .36, bottom: 0, top: 1.76 }
export const wang = { name: '王志楠', x: 2.78, y: 0, z: -50.4, w: .46, d: .37, bottom: 0, top: 1.82 }
export const schoolmates = [classmate, wang]

export function nearestSchoolmate(x: number, z: number) {
  let closest: typeof classmate | undefined
  let distance = 2.9
  for (const site of schoolmates) {
    const d = Math.hypot(x-site.x, z-site.z)
    if (d <= distance) {
      distance = d
      closest = site
    }
  }
  return closest
}

landmarks.push({ name: classmate.name, x: classmate.x + .70, z: classmate.z + 2.07, heading: -.32 })
landmarks.push({ name: wang.name, x: wang.x - .64, z: wang.z + 2.07, heading: .30 })
landmarks.push({name:northRearGate.name,x:northRearGate.x,z:northRearGate.roadZ-1.8,heading:0})

// The camera looks toward -Z: smaller X projects to the left. Keep the
// resting positions for both free roam and the photo (no actor teleport).
export function schoolmatePhoto(aspect: number) {
  const x = (wang.x + classmate.x) * .5
  const fov = 37
  const horizontalSpan = (classmate.x - wang.x) * .5 + .28
  const distance = Math.max(2.56, horizontalSpan / (Math.tan(fov * Math.PI / 360) * Math.max(.35, aspect) * .78))
  return { x, z: wang.z, cameraY: 1.53, aimY: 1.18, distance, fov }
}
