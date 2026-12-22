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
