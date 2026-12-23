import * as T from 'three'

let kit: Map<string, T.BufferGeometry> | undefined

export function registerPlanting(scene: T.Group) {
  const plants = new Map<string, T.BufferGeometry>()
  for (const name of ['Flower0', 'Flower1', 'Flower2', 'Flower3', 'Grass0', 'Grass1', 'Lawn0', 'Lawn1', 'LawnMid0', 'LawnMid1', 'Crown0', 'Crown1', 'CrownFar0', 'CrownFar1', 'Trunk', 'Kerb']) {
    const part = scene.getObjectByName(name)
    const attr = (name.startsWith('Crown') || name==='Trunk') ? 'uv' : 'color'
    if (!(part instanceof T.Mesh) || !part.geometry.hasAttribute(attr) || !part.geometry.hasAttribute('normal'))
      throw Error('Missing planting module ' + name)
    plants.set(name, part.geometry)
  }
  kit = plants
}

export function plantGeometry(name: string) {
  return kit?.get(name)
}

// Construct folded leaves and petals around an actual stem. Negative and
// positive bends give the two layers different silhouettes at eye level.
export function flowerGeometry(seed: number) {
  const xyz: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const color = new T.Color()
  const main = ['#ffbf36', '#f45728', '#be1e25', '#f98a2b'][seed]
  function point(x: number, y: number, z: number, c: string, k: number) {
    color.set(c).multiplyScalar(k)
    colors.push(color.r, color.g, color.b)
    xyz.push(x, y, z)
    return xyz.length / 3 - 1
  }
  function blade(angle: number, y: number, span: number, rise: number, width: number, c: string, petal: boolean) {
    const dx = Math.cos(angle),
      dz = Math.sin(angle)
    const add = (u: number, lift: number, v: number, k: number) =>
      point(dx * u * span - dz * v * width, y + rise * lift, dz * u * span + dx * v * width, c, k)
    const a = add(0, 0, 0, 0.32),
      b = add(0.54, petal ? 0.12 : 0.8, 0, 0.72)
    const left = add(0.62, 0.65, -1, 1.13),
      right = add(0.62, 0.65, 1, 0.91),
      tip = add(1, 1, 0, 1.38)
    indices.push(a, b, left, a, right, b, b, tip, left, b, right, tip)
  }
  for (let k = 0; k < 4; k++) {
    const angle = (k * Math.PI) / 2
    const x = 0.006 * Math.cos(angle),
      z = 0.006 * Math.sin(angle)
    point(x, 0, z, '#253114', 0.8)
    point(x, 0.34, z, '#5a753b', 1)
    const a = 2 * k,
      b = (a + 2) % 8
    indices.push(a, a + 1, b, b, a + 1, b + 1)
  }
  for (let i = 0; i < 9; i++)
    blade(
      2.4 * i,
      0.019 + 0.025 * i,
      0.122 - 0.004 * i,
      0.082 + 0.018 * Math.sin(3.4 * i),
      0.043,
      i % 2 ? '#527b27' : '#83a33d',
      false,
    )
  for (let i = 0; i < 11; i++) blade(2.4 * i, 0.323, 0.091 - i * 0.003, 0.019 + 0.0036 * i, 0.033, main, true)
  const top = point(0, 0.371, 0, '#ffda51', 1.6)
  for (let i = 0; i < 7; i++) {
    const a = (i * 2 * Math.PI) / 7
    point(0.031 * Math.cos(a), 0.345, 0.031 * Math.sin(a), '#ffad26', 1.12)
    indices.push(top, top + 1 + ((i + 1) % 7), top + i + 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// A locally coherent wave field keeps nearby sprays moving together.
// Only card tips flex, leaving branches, roots and distant tree masses fixed.
export function windInLeaves(material: T.MeshStandardMaterial) {
  const clock = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.leafClock = clock
    shader.vertexShader =
      'uniform float leafClock;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 center=instanceMatrix[3].xyz;
        float phase=dot(center.xz,vec2(.84,.32))+center.y*.65;
        float breeze=sin(phase+leafClock*1.7)+.37*sin(3.2*phase+leafClock*3.1);
        transformed.x+=.041*breeze*(uv.y-.2);
        transformed.y+=.019*breeze*uv.x;`,
      )
  }
  return clock
}


// Partition the old campus-wide instance mesh once. Street-level frusta now
// reject whole groves, and far trees keep their silhouette on cheaper sprays.
// The LOD decision uses the closest point of a horizontal cell, with hysteresis.
export function crownCells(source:T.InstancedMesh, far:T.BufferGeometry, scene:T.Scene) {
  const span=76, index=new Map<string,number[]>(), m=new T.Matrix4(), tint=new T.Color()
  for(let i=0;i<source.count;i++){
    source.getMatrixAt(i,m)
    const key=Math.floor(m.elements[12]/span)+'/'+Math.floor(m.elements[14]/span)
    const cell=index.get(key)
    if(cell) cell.push(i); else index.set(key,[i])
  }
  const cells=Array.from(index,([key,ids])=>{
    const [gx,gz]=key.split('/').map(Number)
    const mesh=new T.InstancedMesh(source.geometry,source.material,ids.length)
    mesh.name='Grove '+key;mesh.receiveShadow=mesh.castShadow=true;mesh.customDepthMaterial=source.customDepthMaterial
    for(let j=0;j<ids.length;j++){
      source.getMatrixAt(ids[j],m); mesh.setMatrixAt(j,m)
      source.getColorAt(ids[j],tint);mesh.setColorAt(j,tint)
    }
    mesh.matrixAutoUpdate=false;mesh.computeBoundingSphere()
    scene.add(mesh)
    return {mesh,x:(gx+.5)*span,z:(gz+.5)*span,near:true}
  })
  scene.userData.crownCells=(scene.userData.crownCells??0)+cells.length
  const nearGeometry=source.geometry
  source.removeFromParent()
  source.dispose()
  let lastX=Infinity,lastZ=Infinity,lastY=Infinity,lastQuality=-1
  return (eye:T.Vector3,quality:number)=>{
    if(Math.abs(eye.x-lastX)+Math.abs(eye.z-lastZ)+Math.abs(eye.y-lastY)<2 && lastQuality===quality)return
    lastX=eye.x;lastZ=eye.z;lastY=eye.y;lastQuality=quality
    for(const c of cells){
      const dx=Math.max(0,Math.abs(eye.x-c.x)-span/2), dz=Math.max(0,Math.abs(eye.z-c.z)-span/2)
      const cutoff=[36,59,78][quality]+(c.near?5:-5)
      const near=dx*dx+dz*dz+Math.max(0,eye.y-12)**2<cutoff*cutoff
      if(near!==c.near){c.mesh.geometry=near?nearGeometry:far;c.near=near}
    }
  }
}
