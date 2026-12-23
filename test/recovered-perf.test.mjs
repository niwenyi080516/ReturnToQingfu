import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {staticBatch} from '../src/scene-batches.ts'
import {SolidCells} from '../src/solid-cells.ts'
import {packNormals} from '../src/packed-static.ts'
test('an indexed and non-indexed batch has the same exact corners and UVs as the originals',()=>{
 const p=new T.BoxGeometry(1,2,3),q=new T.BoxGeometry(2,3,4).translate(4,2,1).toNonIndexed(),g=staticBatch([p,q]),f=g.toNonIndexed(),a=p.toNonIndexed()
 for(const k of ['normal','position','uv'])assert.deepEqual([...f.attributes[k].array],[...a.attributes[k].array,...q.attributes[k].array])
 assert.equal(g.index.count,72);assert.equal(g.attributes.position.count,60)
})
test('opaque ranges are narrowed only in the direct view and restored for shadow/reflection',()=>{
 const g=new T.PlaneGeometry(260,100,260,50),m=new T.Mesh(g,new T.MeshBasicMaterial()),c=new T.PerspectiveCamera(20,1,.1,40),cells=new SolidCells()
 c.position.set(70,10,20);c.lookAt(70,10,0);cells.track(m);cells.begin(c);assert(g.drawRange.count<g.index.count);cells.end();assert.equal(g.drawRange.count,Infinity);assert(m.visible)
 const n=g.attributes.normal;assert(packNormals(g)>0);for(let j=0;j<n.count;j++)assert(Math.abs(g.attributes.normal.getZ(j)-n.getZ(j))<.00003)
})
