// Local metres. The median is z = 0. The street runs about 8.5° north of east.
// Relative block sizes are estimates, including roof overhangs, not survey data.
export const limits = { left: -279, right: 125, north: -245, south: 245 }
export const ancientTree = { x: -69.5, z: -69 }
// First U-court north of the west crossing. The arch faces the track.
export const heritageGate = { name: '附中老校门', x: -216, z: -44, w: 16, d: 18 }
export const statue = { x: 0, z: -105, radius: 3.15 }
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
export const flagCourt = { name: '北区升旗台', x: -195.8, z: -92, w: 6.4, d: 11.2 }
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
  { name: '体育馆前', x: -138, z: -158.5, heading: 0 },
  { name: '北区长椅', x: -13.75, z: -49, heading: -Math.PI / 2 },
  { name: '西侧楼群', x: -205, z: 96, heading: -Math.PI / 2 },
  { name: '南区连廊', x: 9, z: 72, heading: Math.PI },
  { name: '校区间主路', x: 0, z: 0, heading: 0 },
  { name: '西侧便门', x: -204, z: 0, heading: 0 },
  { name: '南区看台', x: -187.2, z: 150, heading: -Math.PI / 2 },
  { name: '北区后院', x: 0, z: -162, heading: 0 },
  { name: '南梁古树', x: -68, z: -59, heading: -0.15 },
  { name: '北区网球场', x: -101, z: -56, heading: 0 },
  { name: flagCourt.name, x: -175, z: flagCourt.z, heading: -Math.PI / 2 },
  { name: '北区拱廊', x: 0, z: -66, heading: 0 },
  { name: heritageGate.name, x: heritageGate.x + 14, z: heritageGate.z, heading: -Math.PI / 2 },
  { name: '孔子像', x: 4.6, z: -95, heading: -0.431 },
  { name: '西水院', x: -15, z: -100, heading: -1.25 },
  { name: '东水院', x: 15, z: -100, heading: 1.25 },
  { name: '黄砖林荫路', x: 12.6, z: -50, heading: Math.PI / 2 },
  { name: '南区东通道', x: 33.25, z: 153, heading: 0 },
  { name: '北区西通道', x: -35, z: -112, heading: 0 },
]
export const bleachers = [
  { name: '南区操场看台', x: -193.2, z: 150, w: 8.4, d: 64, tiers: 5 },
]
export const fields = [
  { x: -155, z: -92, w: 73, d: 132, fw: 49, fd: 92, lanes: 6 },
  { x: -140, z: 150, w: 91, d: 174, fw: 65, fd: 106, lanes: 8 },
]
// The school's sports centre lists six basketball courts and one tennis court.
// Their allocation between the two visible banks is an estimate.
export const courts = [
  ...[-187, -166, -145, -113].map((x) => ({ x, z: 41, w: 17, d: 31, tennis: false })),
  ...[-133, -101].map((z) => ({ x: -101, z, w: 17, d: 31, tennis: false })),
  { x: -101, z: -67, w: 18, d: 36, tennis: true },
]
export const campuses = [
  { sign: -1, front: -82, rear: -129, floors: 4, gap: 11.5, span: 64, returnDepth: 25 },
  { sign: 1, front: 91, rear: 135.5, floors: 4, gap: 14, span: 66, returnDepth: 30.5 },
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
export const southCourt = { half: 54, front: 98.5, back: campuses[1].rear - 6.5, height: 2.48 }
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
// The gate, front arch and water gardens share one level. Only the side lanes
// descend in the open. Under the court, a level slab spans the lower ground.
export const sideGrade = { start: 108, end: southCourt.back, inner: 82, outer: 88 }
export const spineRoad = { x: -76, width: 4 }
// Two paved stubs meet the same street. Only the rear one is below field level.
export const fieldLinks = [
  { name: '南区后院石阶', z: 157, width: 5.4, steps: 16, rise: southCourt.height / 16, start: 81.76, tread: 0.38, level: false },
  { name: '南区广场石阶', z: 82, width: 5.4, steps: 4, rise: 0.15, start: 80.7, tread: 0.4, level: true },
]
export const fieldEdge = fields[1].x + fields[1].w / 2
export const roseWalk = { name: '临街蔷薇', x: -56, z: -12.6, heading: Math.PI }
export function clearApproach(x: number, z: number, pad: number) {
  return (x <= spineRoad.x && x >= fieldEdge - pad &&
    fieldLinks.some(l => Math.abs(z - l.z) < l.width / 2 + pad)) ||
    (Math.abs(x - flagCourt.x) <= flagCourt.w / 2 + pad && Math.abs(z - flagCourt.z) <= flagCourt.d / 2 + pad)
}
export function groundLevel(x: number, z: number) {
  const { start, end, inner, outer } = sideGrade
  if (z <= start || Math.abs(x) >= outer) return 0
  const drop = Math.min(1, (z - start) / (end - start))
  const edge = Math.min(1, (outer - Math.abs(x)) / (outer - inner))
  return -southCourt.height * drop * edge
}
export function yardGrade(x: number, z: number) {
  const ax = Math.abs(x)
  if (z <= southCourt.back && ax <= southCourt.half) return 0
  if (ax >= southPassage.inner && ax <= southPassage.outer && z > southCourt.back && z <= southMouth)
    return 0
  return groundLevel(x, z)
}
export const southPools = pools.map(({ side, x }) => ({
  side, x, z: 113, bridge: side * (southPassage.inner + southPassage.outer) / 2,
}))
export const southTrees = courtTrees.map(([x, z]) => [x, 8 - z])
export const passages = [northPassage, southPassage]
export const westCourts = [
  { z: 44, half: 21, near: -220, far: -211 },
  { z: 119, half: 15, near: -212, far: -212 },
  { z: 195, half: 21, near: -211, far: -221 },
]
// Closed doors face the paths that terminate at the links.
export const westLinks = westCourts.slice(1).map((court, i) => {
  const start = westCourts[i].z + westCourts[i].half + 6
  const end = court.z - court.half - 6
  return { x: -225, z: (start + end) / 2, d: end - start, w: 4.2, door: i === 0 ? 82 : 157 }
})
export type Footprint = { x: number; z: number; w: number; d: number; floors: number }
export const buildings: Footprint[] = []
function add(x: number, z: number, w: number, d: number, floors: number) {
  buildings.push({ x, z, w, d, floors })
}
for (const { sign: s, floors: n, front, rear, span, gap, returnDepth } of campuses) {
  // Continuous wings with a set-back outer return and inward-facing end bay.
  for (const side of [-1, 1]) {
    add((side * (span + gap)) / 2, front, span - gap, 15, n)
    if (s < 0) {
      add(side * (span - 6), (rear + 6.5 + front - 7.5) / 2, 12, front - rear - 14, n)
      add(side * 15.6, -118, 10, 9, 5)
      continue
    }
    add(side * (span - 6), front + s * (7.5 + returnDepth / 2), 12, returnDepth, n)
    // Both wings start flush with the courtyard facade and project toward the dorms.
    const tip = rear + 14
    const depth = tip - southCourt.back
    const mid = southCourt.back + depth / 2
    add(side * 46, mid, 16, depth, n)
    add(side * 23.5, mid, 10, depth, n)
  }
  add(0, rear, s < 0 ? span * 2 : 37, 13, n)
  // Three open courts per side in the west-facing aerial. Separate the
  // wings at the spine so roofs no longer pass through each other.
  for (const { z, half, near, far } of westCourts) {
    add(-261, s * z, 13, 2 * half + 12, 5)
    for (const [end, tip] of [
      [-1, near],
      [1, far],
    ]) {
      add((tip - 254.5) / 2, s * (z + end * half), tip + 254.5, 12, 5)
    }
  }
}
// Align each entrance with its own facade, including the lower southern wing.
export const backHalls = [
  { x: -39, z: -217, w: 51, d: 22, floors: 5 },
  { x: 36, z: -216, w: 67, d: 25, floors: 5 },
  { x: 36, z: -172, w: 68, d: 24, floors: 5 },
  { x: -42, z: -174, w: 48, d: 21, floors: 2 },
  { x: -43, z: 214, w: 49, d: 23, floors: 4 },
  { x: 34, z: 219, w: 70, d: 21, floors: 5 },
  { x: 34, z: 174, w: 70, d: 21, floors: 5 },
  { x: -43, z: 174, w: 49, d: 18, floors: 2 },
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
// Low eastern courtyard, shown separately from the two main quadrangles.
add(181, -89, 87, 13, 3)
add(142, -69, 12, 30, 3)
add(174, -37, 59, 13, 3)
add(214, -57, 14, 31, 3)
export const gym = { x: -138, z: -196, w: 92, d: 67 }
// Low, walkable planting islands in the open apron, with gaps for all
// existing doors, crossings and links between the quadrangles.
export const gardens: { x: number; z: number; w: number; d: number }[] = []
for (const s of [-1, 1]) {
  for (const side of [-1, 1]) {
    for (const x of [24, 45]) gardens.push({ x: side * x, z: s * 232, w: 16, d: 3.4 })
    for (const z of s < 0 ? [34, 62] : [31, 69]) gardens.push({ x: side * 46, z: s * z, w: 27, d: 5.2 })
    for (const z of s < 0 ? [34, 62] : [31, 69]) gardens.push({ x: side * 22, z: s * z, w: 13, d: 5.2 })
    if (side > 0) for (const j of [1, -1]) gardens.push({ x: 91.8, z: s * (177 + j * 32), w: 6, d: 47 })
  }
  for (const z of [129, 168, 208]) gardens.push({ x: 111, z: s * z, w: 16, d: 29 })
}
// Leave a paved gap between the bed and the facade. Break the beds at the doors.
export const frontageBeds = [
  { from: -61, to: -47, wall: -206, side: 1 },
  { from: -32, to: -12, wall: -206, side: 1 },
  { from: -63, to: -48, wall: -163.5, side: 1 },
  { from: -36, to: -21, wall: -163.5, side: 1 },
  { from: 5, to: 29, wall: -160, side: 1 },
  { from: 43, to: 66, wall: -160, side: 1 },
  ...[-1, 1].flatMap((side) => [
    { from: Math.min(side * 6, side * 28), to: Math.max(side * 6, side * 28), wall: -135.5, side: -1 },
    { from: Math.min(side * 41, side * 61), to: Math.max(side * 41, side * 61), wall: -135.5, side: -1 },
  ]),
  { from: -64, to: -49, wall: 183, side: 1 },
  { from: -37, to: -24, wall: 183, side: 1 },
  { from: -61, to: -49, wall: 202.5, side: -1 },
  { from: -37, to: -28, wall: 202.5, side: -1 },
].map(({ from, to, wall, side }) => {
  const d = wall > 0 ? 2.1 : 2.7
  const gap = 2.3
  return { x: (from + to) / 2, w: to - from, z: wall + side * (gap + d / 2), d }
})
gardens.push(...frontageBeds)
export function inBounds(x: number, z: number) {
  return x >= limits.left && x <= limits.right && z >= limits.north && z <= limits.south
}
export function locationName(x: number, z: number) {
  if (Math.abs(z - flagCourt.z) <= 6 && x >= -201 && x <= -174) return flagCourt.name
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
export function surface(x: number, z: number) {
  if (clearApproach(x, z, 0)) return '石板路'
  if (onYellowPath(x, z)) return '石板路'
  if (gardens.some((g) => Math.abs(x - g.x) < g.w / 2 && Math.abs(z - g.z) < g.d / 2)) return '草地'
  if (bleachers.some((b) => Math.abs(x - b.x) < b.w / 2 + 2.5 && Math.abs(z - b.z) < b.d / 2 + 2))
    return '石板路'
  if (x >= -190 && x <= -84 && z >= -164 && z <= -153) return '石板路'
  for (const f of fields) {
    const r = f.w / 2,
      d = Math.hypot(x - f.x, Math.max(0, Math.abs(z - f.z) - (f.d - f.w) / 2))
    if (d < r) return d > r - f.lanes * 1.12 ? '跑道' : '草地'
  }
  if (courts.some((p) => Math.abs(x - p.x) < p.w / 2 && Math.abs(z - p.z) < p.d / 2)) return '跑道'
  const az = Math.abs(z)
  return az < 12 ||
    (Math.abs(x - heritageGate.x) < heritageGate.w / 2 &&
      Math.abs(z - heritageGate.z) < heritageGate.d / 2) ||
    westLinks.some((l) => Math.abs(x - l.x) < l.w / 2 && Math.abs(az - l.z) < l.d / 2) ||
    (az > 9 && az < 29 && x > -279 && x < 115) ||
    (x < -200 && westCourts.some((c) => Math.abs(az - c.z) < 4.5)) ||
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
