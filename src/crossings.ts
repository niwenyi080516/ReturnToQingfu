import { garages } from './aerial.ts'
// Both routes are local interpretations of the player's screenshots.
// The deck carries surface traffic. Only the four stairwells cut the plaza.
export const crossings = [
  { name: '西地下通道', x: -64, bend: 2.38, accent: '#216760', motif: '陇原' },
  { name: '东地下通道', x: 43.3, bend: -2.38, accent: '#275889', motif: '星河' },
]
export type Crossing = typeof crossings[number]
export const halfWidth = 2.4
export const portal = 14.5
export const rise = 0.16, run = 0.345, landing = 1.3, steps = 8, flights = 3
export const depth = flights * steps * rise
export const mouth = portal + flights * steps * run + (flights - 1) * landing
export const soffit = -0.68
export const wells = crossings.flatMap(route => [-1, 1].map(sign => ({
  route, sign, l: route.x - halfWidth, r: route.x + halfWidth,
  n: sign < 0 ? -mouth : portal, s: sign < 0 ? -portal : mouth,
})))
export function nearOpening(x: number, z: number, margin = 0) {
  return wells.some(b => x >= b.l-margin && x <= b.r+margin && z >= b.n-margin && z <= b.s+margin)
}
export function axisAt(route: Crossing, z: number) {
  return Math.abs(z) >= portal ? route.x : route.x + route.bend * (1 + Math.cos(Math.PI * z / portal)) / 2
}
// All distances in the flights increase downhill, from the plaza towards the road.
export const treads = Array.from({length: flights}, (_, f) => {
  const start = f*(steps*run + landing)
  const flight = Array.from({length: steps}, (_, i) => ({
    start: start + i*run, length: run, y: -(f*steps + i + 1)*rise, flat: false,
  }))
  if (f < flights-1) flight.push({start: start + steps*run, length: landing, y: -(f+1)*steps*rise, flat: true})
  return flight
}).flat()

// A coordinate under the road has two possible floors. Use the current altitude
// to choose the one the walker occupies, including when reloading a saved game.
export function passageAt(x: number, z: number, y: number) {
  const az = Math.abs(z)
  if (az >= mouth || (az < portal && y > soffit)) return
  return crossings.find(c => Math.abs(x - axisAt(c,z)) <= halfWidth)
}
export function passageFloor(x: number, z: number, y: number) {
  if (!passageAt(x,z,y)) return undefined
  const travel = mouth - Math.abs(z)
  return treads.find(t => travel < t.start + t.length)?.y ?? -depth
}

type Rect = { l: number, r: number, n: number, s: number }
// Split only affected rectangles. The calling renderer uses world-aligned UVs
// so the seams and the stone courses continue across each cut.
export const surfaceCuts = [...wells,...garages]
export function cutOpenings(rect: Rect, draw: (r: Rect) => void, cuts: readonly Rect[] = wells) {
  const hole = cuts.find(b => b.l < rect.r && b.r > rect.l && b.s > rect.n && b.n < rect.s)
  if (!hole) return draw(rect)
  if (rect.l < hole.l) cutOpenings({...rect, r: hole.l}, draw,cuts)
  if (rect.r > hole.r) cutOpenings({...rect, l: hole.r}, draw,cuts)
  const l = Math.max(rect.l, hole.l), r = Math.min(rect.r, hole.r)
  if (rect.n < hole.n) cutOpenings({l,r,n:rect.n,s:hole.n}, draw,cuts)
  if (rect.s > hole.s) cutOpenings({l,r,n:hole.s,s:rect.s}, draw,cuts)
}
