import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { hippedTiles, roofTile } from '../src/roofing.ts'
import { fallenLeaf, leafSites } from '../src/season.ts'
import { spatialInstances } from '../src/scene-batches.ts'
import { shrubLeaves } from '../src/landscape.ts'
import { yellowPaths } from '../src/layout.ts'

test('ceramic roof mesh covers both ridge directions with a real positive profile and upward-facing faces',()=>{
  for(const [w,d,h] of [[52.45,15.4,2.05],[14,39,2.5],[8,8,1.2]]){
    const mesh=hippedTiles(w,d,h)
    mesh.computeBoundingBox()
    const min=mesh.boundingBox.min,max=mesh.boundingBox.max
    assert.ok(Math.abs(min.x+w/2)<1e-4 && Math.abs(max.x-w/2)<1e-4)
    assert.ok(Math.abs(min.z+d/2)<1e-4 && Math.abs(max.z-d/2)<1e-4)
    assert.ok(min.y>=-1e-4 && max.y<=h+.046)
    const pos=mesh.getAttribute('position'),norm=mesh.getAttribute('normal'),uv=mesh.getAttribute('uv')
    assert.equal(uv.count,pos.count)
    assert.ok(pos.count>Math.floor((w+d)/roofTile)*20)
    for(let i=0;i<pos.count;i++)assert.ok(Number.isFinite(norm.getX(i))&&Number.isFinite(norm.getY(i))&&Number.isFinite(norm.getZ(i)))
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
    let area=0
    for(let i=0;i<mesh.index.count;i+=3){
      a.fromBufferAttribute(pos,mesh.index.getX(i));b.fromBufferAttribute(pos,mesh.index.getX(i+1));c.fromBufferAttribute(pos,mesh.index.getX(i+2))
      const normal=b.sub(a).cross(c.sub(a));assert.ok(normal.y>=-1e-6)
      area+=normal.y/2
    }
    assert.ok(Math.abs(area-w*d)<w*d*.001,'no uncovered roof slope')
  }
})
test('both school lawns and paths receive deterministic, grounded autumn leaves (not collision obstacles)',()=>{
  const sites=leafSites()
  assert.deepEqual(sites,leafSites())
  assert.ok(sites.length>1200)
  assert.ok(sites.some(s=>s.z>45)&&sites.some(s=>s.z<-45))
  for(const s of sites){
    assert.ok(s.scale>.06&&s.scale<.16)
    assert.ok(s.y>=.006&&s.y<=.06)
    const local=yellowPaths.filter(p=>p.angle===0&&Math.abs(s.x-p.x)<=p.length/2+1.8&&Math.abs(s.z-p.z)<=p.width/2+.5)
    assert.ok(local.length>0||Math.abs(s.x)<=10&&s.z>=-50&&s.z<=-36)
  }
  const g=fallenLeaf()
  g.computeBoundingBox()
  assert.ok(g.boundingBox.max.y>.1)
  assert.ok(g.getAttribute('position').count===9)
})
test('near shrub is made from separate curled leaves, with finite normals and vertex tonal variation',()=>{
  const g=shrubLeaves(),p=g.getAttribute('position'),n=g.getAttribute('normal'),c=g.getAttribute('color')
  assert.ok(p.count>432*6*3);assert.equal(c.count,p.count)
  for(let i=0;i<n.count;i++) assert.ok(Number.isFinite(n.getY(i)))
  assert.ok(new Set(Array.from({length:c.count},(_,i)=>c.getX(i))).size>100)
})
test('spatial crown batches preserve all instance transforms, colors and shadow flags',()=>{
  const source=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),5)
  const m=new T.Matrix4(),color=new T.Color()
  source.castShadow=source.receiveShadow=true
  const expected=[]
  for(let i=0;i<5;i++){
    m.makeTranslation(i*61-122,i+2,i*20)
    color.setRGB(i/5,.5,.7)
    source.setMatrixAt(i,m);source.setColorAt(i,color)
    expected.push([m.elements[12],Math.fround(color.r)])
  }
  const cells=spatialInstances(source)
  assert.ok(cells.length>=4)
  const actual=[]
  for(const cell of cells){
    assert.ok(cell.boundingSphere.radius<80&&cell.castShadow&&cell.receiveShadow)
    for(let i=0;i<cell.count;i++){
      cell.getMatrixAt(i,m);cell.getColorAt(i,color)
      actual.push([m.elements[12],color.r])
    }
  }
  assert.deepEqual(actual.sort((a,b)=>a[0]-b[0]),expected)
})
