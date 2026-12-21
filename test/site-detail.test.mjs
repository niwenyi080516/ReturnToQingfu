import test from 'node:test'
import assert from 'node:assert/strict'
import { siteDetails, detailParts } from '../src/detail-sites.ts'
import { onCampusRoad, fields, groundLevel } from '../src/layout.ts'
import { nearOpening } from '../src/crossings.ts'

test('the Blender detail kit is placed in both campus halves, outside openings', () => {
  const all=siteDetails()
  for (const part of detailParts.filter(p=>p!=='Downpipe')) {
    assert.ok(all.some(p=>p.part===part && p.z<0), part+' north')
    assert.ok(all.some(p=>p.part===part && p.z>0), part+' south')
  }
  const ids=new Set()
  for (const p of all) {
    assert.ok([p.x,p.y,p.z].every(Number.isFinite))
    assert.ok(!nearOpening(p.x,p.z,.2), JSON.stringify(p))
    const id=[p.part,p.x,p.z].join(':')
    assert.ok(!ids.has(id), id)
    ids.add(id)
    if (p.part==='RoadDrain') {
      assert.ok(onCampusRoad(p.x,p.z))
      assert.ok(Math.abs(p.y-groundLevel(p.x,p.z)-.020)<.0001)
    }
    if (p.part==='TrackDrain') {
      const f=fields.find(f=>Math.sign(f.z)===Math.sign(p.z))
      assert.ok(Math.abs(p.x-f.x)<f.w/2)
      assert.ok(Math.abs(p.z-f.z)<(f.d-f.w)/2)
    }
  }
})
