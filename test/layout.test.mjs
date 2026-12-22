import { test } from 'node:test'
import assert from 'node:assert/strict'
import {eastStreet,eastShift,garages,parking,bend,onCourtDrive} from '../src/aerial.ts'
import {groundLevel,walkGrade} from '../src/layout.ts'
import {
  backHalls,
  diningHalls,
  dormEntrances,
  hallHeight,
  southCourt,
  spineRoad,
  northRoads, southRoads, westGardens, fenceTrees, crabapples, fieldRise, terrace, onCampusRoad,
  bleachers,
  fieldLinks,
  fieldEdge,
  flagCourt,
  southPools,
  southMouth,
  southFoot,
  yardGrade,
  buildings,
  pools,
  statue, venus, training,
  campuses,
  courts,
  fields,
  gym,
  gardens, southRearBeds,
  frontageBeds,
  onYellowPath,
  yellowPaths,
  plazaTrees,
  inBounds,
  landmarks,
  locationName,
  surface,
} from '../src/layout.ts'

function intersects(a, b) {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2
}
for (const roads of [northRoads, southRoads]) test((roads===northRoads?'north':'south') + ' asphalt lanes join the gate and spine without crossing sports grounds', () => {
  const queue=[roads.find(b=>(b.s===-8.5 || b.n===8.5) && b.l<-204 && b.r>-204)]
  for(const a of queue) for(const b of roads) {
    if(queue.includes(b))continue
    const w=Math.min(a.r,b.r)-Math.max(a.l,b.l),d=Math.min(a.s,b.s)-Math.max(a.n,b.n)
    if(Math.min(w,d)===0 && Math.max(w,d)>=4)queue.push(b)
  }
  assert.equal(queue.length,roads.length)
  assert(queue.some(b=>b.r===spineRoad.x-spineRoad.width/2))
  for(const segment of roads) {
    const {l,r,n,s}=segment
    if(segment===eastStreet){
      for(let z=n+.25;z<s;z+=.5){
        const x=(l+r)/2+eastShift(z)
        assert.equal(surface(x,z),'柏油路')
        assert(onCampusRoad(x-2.95,z)&&onCampusRoad(x+2.95,z))
        const slice={x,z,w:r-l,d:.5}
        for(const b of [...buildings,...fields,...courts,...gardens,gym]) assert(!intersects(slice,b),JSON.stringify([slice,b]))
      }
      continue
    }
    const road={x:(l+r)/2,z:(n+s)/2,w:r-l,d:s-n}
    assert.equal(surface(road.x,road.z),'柏油路')
    for(const b of [...buildings,...fields,...courts,...gardens,gym]) assert(!intersects(road,b),JSON.stringify([road,b]))
  }
  const sign = roads === northRoads ? -1 : 1
  for (const distance of [16, 238]) assert.equal(surface(spineRoad.x, sign * distance), '柏油路')
})
test('the south basketball courts meet the track without an asphalt lane',()=>{
  for(let x=-192; x<=-114; x++) for(let z=56; z<=63; z++)
    assert(!onCampusRoad(x,z))
})
test('street verges stay clear of asphalt and the raised terrace',()=>{
  for(const {x,z} of fenceTrees) assert(Math.abs(z) > 10 && Math.abs(z) < 12.2 && !onCampusRoad(x,z,0.85))
  assert.equal(yardGrade(-140,-157),fieldRise)
  assert.equal(yardGrade(-240,-18),terrace.height)
  assert.equal(yardGrade(-240,-14.5),0)
})
test('the two paved gardens have clear door axes and two evenly spaced rows each',()=>{
  assert.equal(westGardens.length,2)
  for(const {walk,l,r,n,s,bed} of westGardens) {
    for(let x=l+0.5;x<r;x++)for(let z=n+0.5;z<s;z++)assert.equal(surface(x,z),'石板路')
    const trees=crabapples.filter(p=>p.z>=n&&p.z<=s)
    assert.equal(trees.length,8)
    for(const side of [-1,1]) {
      const row=trees.filter(p=>side*(p.z-walk)>4)
      assert.equal(row.length,4)
      assert.equal(new Set(row.map(p=>p.z)).size,1)
      for(const [i,p] of row.entries()){
        if(i)assert.equal(p.x-row[i-1].x,8.5)
        assert(Math.abs(p.z-bed)>2.5)
      }
    }
  }
})
test('the two fields, six basketball courts and single tennis court have distinct play areas', () => {
  assert.equal(fields.length, 2)
  assert.equal(courts.filter((c) => !c.tennis).length, 6)
  assert.equal(courts.filter((c) => c.tennis).length, 1)
  for (const c of courts) {
    assert.equal(surface(c.x, c.z), '跑道')
    assert.ok(locationName(c.x, c.z).endsWith(c.tennis ? '网球场' : '篮球场'))
  }
  const sites = [...fields, ...courts, gym, ...buildings.filter((b) => b.x < 125)]
  for (const [i, a] of sites.entries())
    for (const b of sites.slice(i + 1)) assert(!intersects(a, b), JSON.stringify([a, b]))
})
test('south approaches line up with the road and never fall below the bank', () => {
  assert.deepEqual(fieldLinks.map(l => l.z), [157, 82])
  for (const {z, name, start, rise, steps, tread, level} of fieldLinks) {
    assert.equal(locationName(spineRoad.x, z), name)
    assert.equal(yardGrade(fieldEdge, z), 0)
    for (let x = spineRoad.x; x >= fieldEdge; x -= 0.1) assert.equal(surface(x, z), x >= spineRoad.x-spineRoad.width/2 ? '柏油路' : '石板路')
    const base = yardGrade(spineRoad.x, z)
    for (let i = 1; i <= steps; i++)
      assert.ok(base + i * rise >= yardGrade(-start - i * tread, z))
    if (!level) assert.equal(base + steps * rise, 0)
  }
})
test('the north dais stands just inside the football touchline, keeps the running lanes clear and retains the map destination', () => {
  assert.deepEqual(bleachers.map(b => b.name), ['南区操场看台'])
  assert.equal(landmarks[14].name,flagCourt.name)
  assert.equal(flagCourt.z,fields[0].z)
  const north=fields[0],line=north.x-north.fw/2
  assert.ok(Math.abs(flagCourt.x-flagCourt.w/2-line-.3)<1e-8)
  assert.ok(flagCourt.x+flagCourt.w/2<north.x)
  assert.equal(surface(flagCourt.x,flagCourt.z),'石板路')
  assert.equal(locationName(landmarks[14].x,landmarks[14].z),flagCourt.name)
})
test('Venus is between the south pools and faces the flat approach', () => {
  assert.equal(venus.x, 0)
  for (const b of southPools) {
    assert.equal(b.z, venus.z)
    assert(Math.abs(b.x) > 16 + venus.radius)
  }
  assert.equal(yardGrade(venus.x, venus.z), 0)
  assert.equal(locationName(0,venus.z), venus.name)
})
test('Training strip is clear of the north courts, gym and spine road', () => {
  for (const court of courts.filter(c => c.z < 0)) {
    assert(training.x - training.w/2 > court.x + court.w/2)
    assert(Math.abs(court.z-training.z) < training.d/2)
  }
  assert(training.x + training.w/2 < spineRoad.x-spineRoad.width/2)
  assert(!intersects(gym,training))
  assert.equal(surface(training.x,training.z),'跑道')
})
test('North court is centered on the statue with two bridges and paired gables', () => {
  assert.equal(pools.length, 2)
  const towers = buildings.filter((b) => Math.abs(b.x) < 25 && b.z === -118 && b.floors === 5)
  assert.equal(towers.length, 2)
  for (const pool of pools) {
    assert.equal(pool.z, statue.z)
    assert(Math.abs(pool.bridge - pool.x) < 14)
    assert.equal(locationName(pool.x, pool.z), pool.side < 0 ? '西水院' : '东水院')
    assert(towers.some((t) => Math.sign(t.x) === pool.side && t.z < pool.z))
  }
  for (const site of landmarks.slice(17)) assert.equal(locationName(site.x, site.z), site.name)
  assert(courts.find((c) => c.tennis).z < 0)
})
test('rear passages identify both campuses and do not label the solid walls as entrances', () => {
  for (const side of [-1, 1]) {
    const suffix = side < 0 ? '西通道' : '东通道'
    assert.equal(locationName(side * 35, -129), '北区' + suffix)
    assert.equal(locationName(side * 35, 133.5), '南区' + suffix)
    assert.equal(locationName(side * 15.6, -113), side < 0 ? '西水院' : '东水院')
    assert.equal(locationName(side * 33.25, 153), '南区' + suffix)
    assert.equal(yardGrade(side * 33.25, -145), 0)
    for (const z of [117, 129, 133.5, southMouth]) assert.equal(yardGrade(side * 33.25, z), 0)
    for (const z of [southFoot, 153, 157, 193, 233]) assert.equal(yardGrade(side * 33.25, z), -southCourt.height)
    for (const x of [23.5, 46]) {
      const wing = buildings.find((b) => b.x === side * x && b.z > 129)
      assert.equal(wing.z - wing.d / 2, southCourt.back)
      assert(wing.z + wing.d / 2 > southFoot)
    }
    for (const z of [-129, 133.5]) assert.equal(surface(35 * side, z), '石板路')
  }
})
test('both single-storey dining halls leave a three-bay entrance court between the dorms', () => {
  assert.equal(diningHalls.length, 2)
  for (const h of diningHalls) {
    const dorms = backHalls.filter((b) => b.x > 0 && Math.sign(b.z) === Math.sign(h.z))
    assert.equal(dorms.length, 2)
    assert.equal(h.floors, 1)
    for (const b of dorms) {
      assert.equal(h.height, (2 * hallHeight(b.floors)) / b.floors)
      assert.equal(Math.abs(h.z - b.z), (b.d + h.d) / 2)
    }
    for (const dorm of dorms) {
      const pitch = dorm.w / Math.round(dorm.w / 4)
      const exposed = (h.x - h.w / 2 - (dorm.x - dorm.w / 2)) / pitch
      assert.ok(Math.abs(exposed - 3) < 0.1, h.name + ' visible bays: ' + exposed)
    }
    assert.equal(h.x + h.w / 2, Math.min(...dorms.map((b) => b.x + b.w / 2)))
    for (let x = -66; x < h.x - h.w / 2; x++)
      for (const offset of [-h.approachHalf, 0, h.approachHalf]) assert.equal(surface(x, h.approachZ + offset), '石板路')
  }
})
test('each dorm has a street entrance and an entrance within the three exposed bays', () => {
  assert.equal(dormEntrances.length, 8)
  for (const hall of diningHalls) {
    for (const b of backHalls.filter((b) => b.x > 0 && Math.sign(b.z) === Math.sign(hall.z))) {
      const end = b.x - b.w / 2
      const direction = Math.sign(hall.z - b.z)
      assert.equal(
        dormEntrances.filter((p) => p.dx === -1 && p.x === end && Math.abs(p.z - b.z) < b.d / 2 - 2).length,
        1,
      )
      assert.equal(
        dormEntrances.filter(
          (p) =>
            p.dz === direction &&
            p.z === b.z + (direction * b.d) / 2 &&
            p.x > end + 2 &&
            p.x < hall.x - hall.w / 2 - 2,
        ).length,
        1,
      )
    }
  }
})
test('main teaching wings meet the bridge and leave the centre clear', () => {
  for (const { front, gap, span, floors } of campuses) {
    const wings = buildings.filter((b) => b.z === front)
    assert.equal(wings.length, 2)
    for (const b of wings) {
      assert.equal(b.floors, floors)
      assert.equal(Math.abs(b.x) - b.w / 2, gap)
      assert.equal(Math.abs(b.x) + b.w / 2, span)
    }
  }
})
test('planted islands leave buildings, sport surfaces and spawn points clear', () => {
  for (const garden of gardens) {
    assert.equal(surface(garden.x, garden.z), '草地')
    for (const item of [
      ...buildings,
      ...fields,
      ...courts,
      gym,
      ...landmarks.map((p) => ({ ...p, w: 0.8, d: 0.8 })),
    ]) {
      assert(!intersects(garden, item), JSON.stringify([garden, item]))
    }
  }
})

test('south rear planting follows both wings and keeps the stairs and rear drive clear', () => {
  for (const side of [-1, 1]) {
    for (const [x, z] of [[12,153],[24,153],[46,153],[59,144],[65,150]])
      assert.equal(surface(side*x,z), '草地')
    for (const bed of southRearBeds) {
      assert(bed.z + bed.d/2 < 154)
      assert(!intersects(bed, {x: side*33.25, z: 149, w: 10, d: 16}))
      assert(gardens.includes(bed))
      assert(!gardens.some(other => other !== bed && intersects(bed,other)))
    }
  }
})
test('landmarks are unique and in the playable area', () => {
  assert.equal(new Set(landmarks.map((l) => l.name)).size, landmarks.length)
  for (const point of landmarks) assert(inBounds(point.x, point.z), point.name)
  for (const name of ['南梁古树', '北区网球场']) {
    const p = landmarks.find((l) => l.name === name)
    assert.equal(locationName(p.x, p.z), name)
  }
})

test('front arch and twin water gardens stay level above the south dorms', () => {
  assert.equal(spineRoad.width, 4)
  for (const x of [-9, 0, 9, 33]) {
    for (let z = 68; z <= 128; z++) assert.equal(yardGrade(x, z), 0)
  }
  assert.equal(southPools.length, 2)
  for (const basin of southPools) {
    assert.equal(yardGrade(basin.x, basin.z), 0)
    assert.equal(basin.bridge, basin.side * 33.25)
  }
  for (const x of [spineRoad.x, 79]) {
    assert.equal(yardGrade(x, 92), 0)
    assert.equal(yardGrade(x, 142), -southCourt.height)
    for (let z = 92; z < 129; z++) assert(yardGrade(x, z) > yardGrade(x, z + 1))
  }
  for (const s of [-1, 1])
    for (let z = 165; z <= 226; z++) assert.equal(surface(-9.5, s * z), '石板路')
})

test('marked frontage beds leave the paved strip between planting and walls clear', () => {
  for (const bed of frontageBeds) {
    const wall = buildings
      .filter((b) => Math.abs(b.x - bed.x) < b.w / 2)
      .map((b) => Math.abs(b.z - bed.z) - (b.d + bed.d) / 2)
      .filter((gap) => gap >= 0)
      .sort((a, b) => a - b)[0]
    assert(Math.abs(wall - 2.3) < 0.01, JSON.stringify(bed))
  }
})
test('both plazas share the same straight and diagonal yellow paving', () => {
  for (const path of yellowPaths) {
    const x = path.x + Math.cos(path.angle) * 18
    const z = path.z - Math.sin(path.angle) * 18
    assert(onYellowPath(x, z))
    assert.equal(surface(x, z), '石板路')
    assert.equal(locationName(x, z), path.z < 0 ? '黄砖林荫路' : '南区黄砖路')
  }
})

test('south entrance is paved and the teaching wings meet the planted plaza edge', () => {
  const south = campuses.find(c => c.sign === 1)
  for (const side of [-1, 1]) {
    for (const [x, z] of plazaTrees) {
      assert(z > 36)
      assert(!onYellowPath(x * side, z, 1.15), JSON.stringify([x,z]))
    }
    for (let x = 12; x <= 62; x++)
      for (let z = 27; z <= 36; z++) assert.equal(surface(x * side, z), '石板路')
    for (const x of [20, 40, 55]) {
      const bed = gardens.find(g => Math.abs(x * side - g.x) < g.w/2 && g.z > 60 && g.z < 75)
      const gap = south.front - south.depth/2 - (bed.z + bed.d/2)
      assert(gap >= 1.5 && gap <= 3)
    }
  }
  assert.equal(south.front + south.depth/2, southCourt.front)
})

test('rubber surrounds the oval and covers the planted walkway, not the pitch', async () => {
  const { fields, northTrackWalk, trackRoadAprons, sportDeckAt, surface } = await import('../src/layout.ts')
  for (const f of fields) {
    const x = f.x + f.w/2 - 1, z = f.z + f.d/2 - 1
    assert.equal(sportDeckAt(x,z), true)
    assert.equal(surface(x,z), '跑道')
    assert.equal(surface(f.x,f.z), '草地')
    // South green apron now runs all the way to the west steps.
    assert.equal(sportDeckAt(f.x-f.w/2-2,f.z), f.z>0)
    assert.equal(sportDeckAt(f.x-f.w/2-4,f.z), false)
  }
  assert.equal(sportDeckAt(northTrackWalk.x,northTrackWalk.z),true)
  assert.equal(surface(northTrackWalk.x,northTrackWalk.z),'跑道')
  for(const p of trackRoadAprons) {
    assert.equal(sportDeckAt(p.x,p.z),true)
    assert.equal(surface(p.x,p.z),'跑道')
  }
  assert.equal(surface(-204,40),'柏油路')
  assert.equal(surface(-76,-70),'柏油路')
  assert.equal(surface(-199,-70),'草地')
})

test('north basketball forecourt joins the green deck without changing the gym road', async () => {
  const { sportDeckAt, surface, northFieldAccessAt } = await import('../src/layout.ts')
  for (const x of [-118.4,-113,-101,-92,-86,-81.6]) {
    for (const z of [-158.1,-155,-151]) {
      assert.ok(sportDeckAt(x,z),`${x},${z}`)
      assert.equal(surface(x,z),northFieldAccessAt(x,z)?'石板路':'跑道')
    }
    assert.equal(surface(x,-161.5),'柏油路')
  }
  assert.equal(surface(-155,-92),'草地')
})

test('the north field stays above both climbing streets, with planting between the stairs',async()=>{
  const {groundLevel,surface,sportDeckAt,fieldRise,highRoad,eastEntries,southEntries}=await import('../src/layout.ts')
  for(const east of [false,true]){
    let last=-1
    for(let i=0;i<=100;i++){
      const x=east?-76:-78-i*1.135, z=east?-19.1-i*1.391:-16
      const y=groundLevel(x,z)
      assert.ok(y>last && y<fieldRise)
      assert.equal(surface(x,z),'柏油路')
      last=y
    }
    assert.equal(last,highRoad)
  }
  for(const z of eastEntries)assert.equal(surface(-80,z),'石板路')
  for(const x of southEntries)assert.equal(surface(x,-22),'石板路')
  for(const [x,z] of [[-80,-151],[-80,-72],[-110,-22],[-167,-21]]){
    assert.equal(surface(x,z),'草地')
    assert.ok(!sportDeckAt(x,z))
  }
  for(const x of [-180,-114,-101,-86])assert.equal(yardGrade(x,-75),fieldRise)
})
test('south west terraces join the upper walk and building courts',async()=>{
  const {westRise}=await import('../src/layout.ts')
  for(const z of [69,108,150,192,219]){
    let last=0
    for(let i=0;i<8;i++){
      const top=yardGrade(-188.6-i*.85,z)
      assert.ok(top>last && top-last<=.221)
      last=top
    }
    for(const x of [-197,-204,-222])assert.equal(yardGrade(x,z),westRise)
  }
})

test('aerial revisions retain a continuous curved street, parking access and garage grades',()=>{
  assert.equal(eastShift(94),0)
  assert.equal(eastShift(124),6)
  assert.equal(eastShift(154),0)
  assert(!onCampusRoad(79,124))
  for(let i=0;i<=32;i++){
    const a=i*Math.PI/64
    assert(onCourtDrive(bend.x-Math.cos(a)*bend.r,bend.z+Math.sin(a)*bend.r))
  }
  for(const p of parking)for(let i=0;i<p.count;i++){
    assert(onCampusRoad(p.x+i*p.dx,p.z+i*p.dz))
  }
  for(const g of garages){
    const x=(g.l+g.r)/2
    assert.equal(walkGrade(x,g.n),groundLevel(x,g.n))
    assert.equal(walkGrade(x,g.s),-g.depth)
    assert(walkGrade(x,(g.n+g.s)/2)<walkGrade(x,g.n))
    assert.equal(surface(x,(g.n+g.s)/2),'柏油路')
    assert.equal(walkGrade(g.r+.5,g.s-1),groundLevel(g.r+.5,g.s-1))
  }
})
