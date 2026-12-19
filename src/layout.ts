// Local metres. The median is z = 0. The street runs about 8.5° north of east.
// Relative block sizes are estimates, including roof overhangs, not survey data.
export const limits = { left: -279, right: 125, north: -245, south: 245 }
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
]
export const bleachers = [
  { name: '北区操场看台', x: -195.8, z: -92, w: 5.2, d: 44, tiers: 3 },
  { name: '南区操场看台', x: -193.2, z: 150, w: 8.4, d: 64, tiers: 5 },
]
export const fields = [
  { x: -155, z: -92, w: 73, d: 132, fw: 49, fd: 92, lanes: 6 },
  { x: -140, z: 150, w: 91, d: 174, fw: 65, fd: 106, lanes: 8 },
]
export const courts = [
  ...[-188, -170, -152, -134, -116].map((x) => ({ x, z: 40 })),
  ...[-133, -101, -69].map((z) => ({ x: -101, z })),
]
export type Footprint = { x: number; z: number; w: number; d: number; floors: number }
export const buildings: Footprint[] = []
function add(x: number, z: number, w: number, d: number, floors: number) {
  buildings.push({ x, z, w, d, floors })
}
for (const s of [-1, 1]) {
  const n = s < 0 ? 5 : 4
  const front = s < 0 ? 82 : 91
  const rear = s < 0 ? 129 : 143
  for (const side of [-1, 1]) {
    add(side * 39, s * front, 50, 15, n)
    add(side * 59, s * (front + 13), 10.5, 25, n)
    add(side * 44, s * (front + 31), 14, 11, n - 1)
  }
  add(0, s * rear, 57, 13, n)
  add(-38, s * 217, 50, 23, 5)
  add(36, s * 216, 67, 25, 5)
  add(36, s * 171, 68, 24, 5)
  add(-42, s * 174, 48, 21, 2)
  // Three groups around courts, open to the playing fields.
  for (const [i, z] of [43, 119, 195].entries()) {
    const half = i === 1 ? 15 : 20
    add(-261, s * z, 13, 2 * half + 10, 6)
    for (const end of [-1, 1]) {
      const long = i === 1 || end === -1
      add(long ? -238 : -243, s * (z + end * half), long ? 53 : 43, 12, 6)
    }
    if (i !== 1) add(-214, s * (z - half + 4), 13, 17, 5)
  }
}
// Low eastern courtyard, shown separately from the two main quadrangles.
add(181, -89, 87, 13, 3)
add(142, -69, 12, 30, 3)
add(174, -37, 59, 13, 3)
add(214, -57, 14, 31, 3)
export const gym = { x: -138, z: -196, w: 92, d: 67 }
export function inBounds(x: number, z: number) {
  return x >= limits.left && x <= limits.right && z >= limits.north && z <= limits.south
}
export function locationName(x: number, z: number) {
  if (Math.abs(z) < 11) return '校区间道路'
  const area = z < 0 ? '北区' : '南区'
  if (x < -204) return area + '西楼群'
  if (x < -78) return z < -154 ? '体育馆' : area + '运动场'
  if (Math.abs(z) < 30) return area + '校门'
  if (Math.abs(z) < 75) return area + '广场'
  return area + (Math.abs(z) < 151 ? '教学楼' : '后院')
}
export function surface(x: number, z: number) {
  if (bleachers.some((b) => Math.abs(x - b.x) < b.w / 2 + 2.5 && Math.abs(z - b.z) < b.d / 2 + 2)) return '石板路'
  if (x >= -190 && x <= -84 && z >= -164 && z <= -153) return '石板路'
  for (const f of fields) {
    const r = f.w / 2,
      d = Math.hypot(x - f.x, Math.max(0, Math.abs(z - f.z) - (f.d - f.w) / 2))
    if (d < r) return d > r - f.lanes * 1.12 ? '跑道' : '草地'
  }
  if (courts.some((p) => Math.abs(x - p.x) < 8.5 && Math.abs(z - p.z) < 15.5)) return '跑道'
  const az = Math.abs(z)
  return az < 12 ||
    (az > 9 && az < 29 && x > -279 && x < 115) ||
    Math.abs(az - 82) < 4 ||
    Math.abs(az - 157) < 4 ||
    Math.abs(az - 237) < 4 ||
    Math.abs(x) < 73 ||
    Math.abs(x + 273) < 5 ||
    Math.abs(x + 204) < 5 ||
    Math.abs(x + 78) < 5 ||
    Math.abs(x - 79) < 5
    ? '石板路'
    : '草地'
}
