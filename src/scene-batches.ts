import {mergeAttributes} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as T from 'three'

// Split the two very large tree-crown instance buffers into coarse spatial
// cells, so the camera and sun can reject whole groves independently.
export function spatialInstances(source:T.InstancedMesh,cell=72){
  const grid=new Map<string,number[]>(), m=new T.Matrix4(), c=new T.Color()
  for(let i=0;i<source.count;i++){
    source.getMatrixAt(i,m)
    const key=[Math.floor(m.elements[12]/cell),Math.floor(m.elements[14]/cell)].join('/')
    if(!grid.has(key))grid.set(key,[])
    grid.get(key)!.push(i)
  }
  return [...grid.entries()].map(([key,indices])=>{
    const mesh=new T.InstancedMesh(source.geometry,source.material,indices.length)
    mesh.name='Tree crown '+key
    indices.forEach((i,j)=>{
      source.getMatrixAt(i,m);mesh.setMatrixAt(j,m)
      if(source.instanceColor){source.getColorAt(i,c);mesh.setColorAt(j,c)}
    })
    mesh.castShadow=source.castShadow;mesh.receiveShadow=source.receiveShadow
    mesh.computeBoundingSphere();mesh.matrixAutoUpdate=false
    return mesh
  })
}

// Preserve Blender vertices, UV seams, colors and corner order. Do not
// expand each source into vertex soup simply to mix indexed/nonindexed data.
export function staticBatch(items:T.BufferGeometry[]) {
 if(!items.length)throw Error('Empty static batch')
 const keys=Object.keys(items[0].attributes),vertices=items.reduce((n,g)=>n+g.getAttribute('position').count,0)
 const indexed=items.some(g=>g.index),out=new T.BufferGeometry()
 for(const g of items)if(Object.keys(g.attributes).length!==keys.length||Object.keys(g.morphAttributes).length)throw Error('Incompatible static attributes')
 for(const name of keys){const attrs=items.map(g=>g.getAttribute(name));if(attrs.some(a=>!a))throw Error('Missing static attribute '+name)
  const a=mergeAttributes(attrs as T.BufferAttribute[]);if(!a)throw Error('Cannot merge '+name);out.setAttribute(name,a)}
 if(indexed){
  const n=items.reduce((s,g)=>s+(g.index?.count??g.getAttribute('position').count),0),ix=vertices<=65535?new Uint16Array(n):new Uint32Array(n)
  let k=0,base=0;for(const g of items){const n=g.getAttribute('position').count
   if(g.index){for(let i=0;i<g.index.count;i++)ix[k++]=base+g.index.getX(i)}else for(let i=0;i<n;i++)ix[k++]=base+i
   base+=n}
  out.setIndex(new T.BufferAttribute(ix,1))
 }
 return out
}
