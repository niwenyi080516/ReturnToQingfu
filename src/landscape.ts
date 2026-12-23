import {fieldBotany} from './field-botany.ts'
import { eastWing } from './aerial.ts'
import * as T from 'three'
import {weather} from './outdoor-light.ts'
import {clippedShrub, shrubMaterial, understory} from './understory.ts'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  venus, ancientTree, buildings, onYellowPath, campuses, westCourts, fields, gardens, yardGrade, heritageGate, courtTrees, southTrees,
  westAisles, fieldVerge, eastEntries, southEntries, entryWidth, clearApproach, onCampusRoad, inWestGarden, onTerrace, sportDeckAt,
} from './layout.ts'
import { nearOpening } from './crossings.ts'

// Render an irregular, sunlit crown into a cut-out once. Multiple intersecting
// planes keep a full silhouette when viewed from the air and from the ground.
export function groveGeometry(tree = false) {
  // A crown consists of several arched sprays. Avoid the old horizontal card
  // running through the crown at eye level. Keep roadside shrubs inexpensive.
  const sprays = []
  const count = tree ? 6 : 4
  for(let i=0;i<count;i++) {
    const azimuth = i*2.39996
    const a = tree ? 2 : 1
    const g = new T.PlaneGeometry(tree?1.89:2.05,1.97,a,2)
    const p = g.getAttribute('position')
    for(let j=0;j<p.count;j++) {
      const x=p.getX(j), y=p.getY(j)
      p.setZ(j,.39 - .37*x*x - .31*y*y + .058*Math.sin(3*j+i))
    }
    g.computeVertexNormals()
    const elevation = i < count-1 ? .11+Math.sin(i*4)*.37 : -1.19
    g.rotateZ(Math.sin(i*13)*.36).rotateX(elevation)
    g.translate(0,i===count-1 ? .33 : .025, tree ? .28 : .17).rotateY(azimuth)
    sprays.push(g)
  }
  return mergeGeometries(sprays)
}
function fallbackSpray() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 384
  const c = canvas.getContext('2d')!
  let seed = 917
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  // A forked shoot, not a filled disc. Light between adjacent sprays is as
  // important as the lobed outline; it breaks up intersecting planes close
  // to the street and leaves individually readable leaves in the hedges.
  function leaflet(x:number,y:number,a:number,l:number,w:number,shade:number){
    const dx=Math.cos(a),dy=Math.sin(a),s=shade|0
    c.fillStyle='rgb('+s+','+Math.min(255,s+3)+','+Math.max(0,s-8)+')'
    c.beginPath();c.moveTo(x,y)
    c.quadraticCurveTo(x+dx*l*.37-dy*w,y+dy*l*.37+dx*w,x+dx*l,y+dy*l)
    c.quadraticCurveTo(x+dx*l*.55+dy*w*.82,y+dy*l*.55-dx*w*.82,x,y);c.fill()
  }
  for(let j=0;j<28;j++){
    const a=j*2.39996+.17*rand(), len=107+rand()*61, bend=(rand()-.5)*.81
    const originX=190+(rand()-.5)*49,originY=196+(rand()-.5)*43
    const at=(t:number)=>[originX+Math.cos(a+bend*t)*len*t,originY+Math.sin(a+bend*t)*len*t]
    let tail=at(0)
    for(let k=1;k<=10;k++){
      const t=k/10, head=at(t)
      c.strokeStyle='rgb(137,134,122)';c.lineWidth=2.4-1.45*t
      c.beginPath();c.moveTo(tail[0],tail[1]);c.lineTo(head[0],head[1]);c.stroke()
      for(const side of [-1,1]){
        const heading=a+bend*t+side*(.49+.40*rand()), reach=(15+rand()*20)*(1-t*.30)
        const tipX=head[0]+Math.cos(heading)*reach,tipY=head[1]+Math.sin(heading)*reach
        c.lineWidth=1.15;c.beginPath();c.moveTo(head[0],head[1]);c.lineTo(tipX,tipY);c.stroke()
        const sun=(216-head[1])*.12+12*Math.cos(heading)
        for(let i=1;i<=4;i++)for(const hand of [-1,1]){
          const f=(i-.6+rand()*.25)/4,theta=heading+hand*(.42+rand()*.51)
          leaflet(head[0]+(tipX-head[0])*f,head[1]+(tipY-head[1])*f,theta,
            7+rand()*9,2.0+rand()*2.6,Math.min(252,151+sun+rand()*75))
        }
      }
      tail=head
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}
export function groveMaterial(atlas?:T.Texture) {
  const map=atlas??weather.foliage.value??fallbackSpray()
  const mat = new T.MeshStandardMaterial({
    map,
    alphaTest: 0.31,
    alphaToCoverage: true,
    roughness: 1,
    side: T.DoubleSide,
    shadowSide: T.FrontSide,
  })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.leafSun=weather.sun
    shader.vertexShader='varying vec3 vGroveRadial;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
        vec3 radial=position;
        #ifdef USE_INSTANCING
          radial=mat3(instanceMatrix)*radial;
        #endif
        vGroveRadial=mat3(viewMatrix)*normalize(normalize(radial+vec3(0.,.001,0.))+vec3(0.,.62,0.));`)
    shader.fragmentShader = 'uniform vec3 leafSun; varying vec3 vGroveRadial;\n'+shader.fragmentShader
      .replace(
        '#include <alphatest_fragment>',
        `#include <alphatest_fragment>
      // Fade crown cards edge-on at street height.
      float edgeView=abs(dot(normalize(vNormal),normalize(vViewPosition)));
      if(diffuseColor.a*smoothstep(.08,.25,edgeView)<.19) discard;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      vec3 up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;

      float blade=texture2D(map,vMapUv).g;
      // Shade the whole clump, not each plane as a separate mirror. A little
      // upward wrap simulates skylight on the backs of the thin leaves.
      normal=normalize(up*.35+vGroveRadial*.84+normal*.095);
      diffuseColor.rgb*=mix(vec3(.84,.93,.92),vec3(1.12,1.07,.92),blade);
      float rim=smoothstep(.13,.78,dot(normalize(vGroveRadial),normalize(mat3(viewMatrix)*leafSun)));
      float against=smoothstep(.32,.94,-dot(normalize(vViewPosition),normalize(mat3(viewMatrix)*leafSun)));
      diffuseColor.rgb*=1.+vec3(.19,.12,.015)*rim*against;`,
      )
  }
  return mat
}

// Planting follows the existing raised beds, verge strips and circulation
// axes. These clumps are visual ground cover, never extra solid barriers.
export function shrubLayout() {
  const sets = new Map<string, number[][]>()
  const colors = ['#467344', '#728844', '#80914a', '#345d40', '#577546', '#5d7541', '#a8854d', '#91a658']
  let seed = 8125
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function bush(x: number, z: number, ground: number, r: number, h: number, tone: number) {
    if (eastWing.some(b=>Math.abs(x-b.x)<b.w/2+r && Math.abs(z-b.z)<b.d/2+r))return
    if (x>-201 && x<-195 && westAisles.some(v=>Math.abs(v-z)<2+r))return
    if (x>82 && x<126 && [20,101,139,195,229].some(v=>Math.abs(Math.abs(z)-v)<1.5+r)) return
    if (onCampusRoad(x, z, r * 1.16) || nearOpening(x, z, r + 0.65) || inWestGarden(x, z, r) || onTerrace(x, z)) return
    if (clearApproach(x, z, r + 0.48)) return
    if (onYellowPath(x, z, r + 0.24)) return
    if (buildings.some(b => Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r)) return
    const tag = Math.floor((x + 60) / 110) + '/' + Math.floor(z / 110)
    if (!sets.has(tag)) sets.set(tag, [])
    sets
      .get(tag)!
      .push([x, ground + yardGrade(x, z) + h * 0.3, z, r, h * 0.94, r * (0.69 + rand() * 0.42), tone, rand() * 6.28])
  }
  function row(
    x: number,
    z: number,
    length: number,
    horizontal: boolean,
    ground: number,
    radius: number,
    h: number,
  ) {
    const n = Math.ceil(length / (radius * 1.24))
    for (let i = 0; i < n; i++) {
      const u = ((i - (n - 1) / 2) * length) / n
      const v = (rand() - 0.5) * radius * 0.8
      const rad = radius * (0.68 + rand() * 0.5)
      const rhythm=.88+.18*Math.sin(i*1.92+x*.41)
      bush(
        x + (horizontal ? u : v),
        z + (horizontal ? v : u),
        ground,
        rad,
        h * (.94 + rand() * .47) * rhythm,
        i % 9 < 2 ? 5 : Math.floor(rand() * 5),
      )
    }
  }
  for (const { sign: s } of campuses) {
    for (const side of [-1, 1]) {
      row(side * 6.85, 54.5 * s, 15.4, false, 0.39, 0.59, 0.5)
    }
    for (const { z, half } of westCourts) {
      row(-278, s * z, half * 2 + 10, false, 0.01, 1.65, 0.92)
    }
    // The gate apron and the fans of yellow paving are hardscape. Group
    // their low plantings on the planted strip east of the two plazas.
    for(const z of [38,50,65])row(72.3,s*z,8.5,false,.012,.85,.56)
    row(85, s * 120, 30, false, 0.01, 1.34, 1.76)
    row(-277, s * 134, 210, false, 0, 1.6, 1.25)
    row(-88, s < 0 ? -242 : 244.5, 366, true, 0, 1.4, 0.92)
    if (s === -1) {
      row(-199, -32, 11, false, 0, 0.85, 0.83)
      row(-199, -141, 181, false, 0, 0.85, 0.83)
    } else row(-199, s * 129, 205, false, 0, 0.85, 0.83)
    if (s>0) row(-87, 66, 19, false, 0, 1.05, 1.1)
  }
  // Layer clipped boxwood along the retaining edge. Leave each flight unobstructed.
  for (const east of [true,false]) {
    for(let t=east?-157:-200;t<(east?-26:-79);t+=.69) {
      if((east?eastEntries:southEntries).some(v=>Math.abs(v-t)<entryWidth/2+.65))continue
      for(const offset of [.91,1.66]) {
        const x=east?-81.5+offset:t,z=east?t:-26+offset
        if(fieldVerge(x,z)==='草地')bush(x,z,.05,.54,.52+rand()*.13,rand()>.5?0:3)
      }
    }
  }
  for (const { x, z, d, w } of gardens) {
    row(
      x,
      z,
      Math.max(w, d) - 0.9,
      w > d,
      0.065,
      Math.min(1.58, Math.min(w, d) * 0.34),
      Math.min(.96,.54 + Math.min(w,d)*.087),
    )
    if (Math.min(w, d) > 4)
      row(
        x + (w > d ? 0 : 1.62),
        z + (w > d ? 1.62 : 0),
        Math.max(w, d) - 1.3,
        w > d,
        0.065,
        0.83,
        0.48,
      )
  }
  for (const side of [-1, 1]) {
    const z = heritageGate.z + side * 9.8
    row(heritageGate.x + 2, z, 9.6, true, 0.04, 1.03, 1.35)
    for (let i = 0; i < 4; i++) bush(heritageGate.x + 2 + i * 0.9, z, 0.05, 1.38, 1.9 + rand() * 0.79, i % 3)
  }
  for (let i = 0; i < 165; i++) {
    const a = i * 2.4, r = i < 78 ? venus.radius - .29 : 1.13 + rand() * 1.32
    bush(venus.x + Math.sin(a)*r, venus.z + Math.cos(a)*r, .13, .39, .59 + rand()*.07, i%3===0 ? 7 : 2)
  }
  for (let i = 0; i < 156; i++) {
    const r = i < 85 ? 2.76 : Math.sqrt(rand()) * 2.5,
      a = i * 2.4
    bush(Math.sin(a) * r, -105 + Math.cos(a) * r, 0.26, 0.339, 0.56 + rand() * 0.16, 5)
  }
  for (const side of [-1, 1])
    for (const [x, z] of [...courtTrees, [10, -111], ...southTrees, [10, 119]]) {
      for (let i = 0; i < 18; i++) {
        const u=rand()*3.69-1.84, v=rand()*2.39-1.19
        if(Math.hypot(u,v)>1.1) bush(side*x+u,z+v,0.59,0.61,0.52,5)
      }
    }
  for (const { x, z, d, w } of fields) {
    for (const side of [-1, 1]) {
      for (const along of [-1, 1]) {
        const start = z + (along * (d - w)) / 2
        for (let i = 0; i < 13; i++) {
          const angle = 0.34 + 0.064 * i
          const radius = w / 2 + 2
          const bx=x+side*Math.cos(angle)*radius,bz=start+along*Math.sin(angle)*radius
          // Foliage at oval ends belongs only on soil beyond the hard deck.
          if(!sportDeckAt(bx,bz,.75))bush(bx,bz,0,1.3,.46,2)
        }
      }
    }
  }
  // Underplant the raised soil of the ancient tree with a broken ring.
  for(let i=0;i<30;i++){
    const a=i*2.39996, r=2.05+1.57*rand()
    const dx=r*Math.cos(a),dz=r*Math.sin(a)
    if(Math.hypot(dx-1.62,dz-3.25)<1.5)continue
    bush(ancientTree.x+dx,ancientTree.z+dz,.245,.54+rand()*.29,.48+rand()*.41,i%5)
  }
  return { sets, colors }
}

// A botanical low-poly clump is used only near pedestrians. Each small leaf
// has an actual asymmetric lamina and curled midrib, not a billboard or sphere.
export function shrubLeaves() {
  const p:number[]=[],uv:number[]=[],colors:number[]=[],idx:number[]=[]
  const color=new T.Color()
  let seed=372
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const shape=[[-.22,0],[0,-.52],[.26,-.03],[.21,.34],[0,.62],[-.19,.36]]
  const center=new T.Vector3(),horizontal=new T.Vector3(),normal=new T.Vector3(),v=new T.Vector3()
  // Several overlapping domes supply the darker interior. Leaves extend
  // from their surfaces, so the hedge retains a continuous, rounded volume.
  const lobes=Array.from({length:6},(_,i)=>{
    const a=i*2.39996,r=i===5?0:.39+.13*random()
    return {x:Math.cos(a)*r,y:i===5?.37:.24+random()*.1,z:Math.sin(a)*r,rx:.46+random()*.12,ry:.50+random()*.12,rz:.46+random()*.13}
  })
  const core:T.BufferGeometry[]=[]
  for(const {x,y,z,rx,ry,rz} of lobes){
    const g=new T.IcosahedronGeometry(1,2).scale(rx*.91,ry*.86,rz*.91).translate(x,y-.20,z)
    const shade=new Float32Array(g.getAttribute('position').count*3)
    for(let i=0;i<shade.length;i+=3){
      const a=.51+.13*random()
      shade.set([a,a,a*.95],i)
    }
    g.setAttribute('color',new T.BufferAttribute(shade,3));core.push(g)
  }
  for(let i=0;i<432;i++){
    const l=lobes[i%lobes.length],phi=i*2.39996,ny=-.08+.98*random(),rr=Math.sqrt(1-ny*ny)
    const r=.91+.13*random()
    center.set(l.x+Math.cos(phi)*rr*l.rx*r,l.y+ny*l.ry*r-.20,l.z+Math.sin(phi)*rr*l.rz*r)
    normal.set(Math.cos(phi)*rr,ny+.28,Math.sin(phi)*rr).normalize()
    horizontal.set(-Math.sin(phi),0,Math.cos(phi))
    const vertical=new T.Vector3().crossVectors(horizontal,normal).normalize()
    const yaw=random()*6.283, h=horizontal.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(vertical,Math.sin(yaw))
    const a=normal.clone().cross(h).normalize()
    const length=.11+.095*random(),width=length*(.7+.39*random())
    const from=p.length/3
    const shade=.68+.25*Math.max(0,ny)+.16*random()
    for(const [x,y] of [...shape,[0,.03]]){
      v.copy(center).addScaledVector(h,x*width).addScaledVector(a,y*length)
      v.addScaledVector(normal,x===0&&y===.03?.024:0)
      p.push(v.x,v.y,v.z);uv.push(x+.5,y+.5)
      color.setRGB(shade,shade,shade*.94)
      colors.push(color.r,color.g,color.b)
    }
    for(let j=0;j<6;j++)idx.push(from+j,from+(j+1)%6,from+6)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(idx);g.computeVertexNormals()
  return mergeGeometries([g.toNonIndexed(),...core])
}
export function planting(scene: T.Scene, material: T.MeshStandardMaterial, {sets,colors}:ReturnType<typeof shrubLayout>) {
  const geometry=groveGeometry()
  const solidA=fieldBotany('Hedge0'),solidB=fieldBotany('Hedge1')
  const variants=understory ? [solidA??clippedShrub(),...understory.shrubs,solidB??clippedShrub(55)] : [shrubLeaves()]
  const loose=understory && shrubMaterial(understory.willow,false)
  const clipped=understory && shrubMaterial(understory.privet,true)
  const leaves=solidA&&solidB?new T.MeshStandardMaterial({name:'Pruned evergreen interior and folded leaves',vertexColors:true,side:T.DoubleSide,roughness:.94}):clipped
  const materials=understory ? [leaves!,loose!,loose!,leaves!] :
    [new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.91})]
  const baseTint=new T.Color(.13,.26,.13), balance=new T.Color(4.85,3.92,5.63)
  const temp = new T.Object3D(), tint = new T.Color()
  const cells=new Map<string,number[][]>()
  for(const entries of sets.values()) for(const sample of entries){
    const key=[Math.floor(sample[0]/21),Math.floor(sample[2]/21)].join('/')
    if(!cells.has(key))cells.set(key,[])
    cells.get(key)!.push(sample)
  }
  const groups: {far:T.InstancedMesh,near:T.InstancedMesh[]}[]=[]
  for (const entries of cells.values()) {
    const far=new T.InstancedMesh(geometry,material,entries.length)
    const near=variants.map((g,i)=>new T.InstancedMesh(g,materials[i],entries.length))
    for(const mesh of near)mesh.count=0
    for (const [i, [x,y,z,w,h,d,c,a]] of entries.entries()) {
      temp.position.set(x,y,z);temp.rotation.y=a;temp.scale.set(w,h,d);temp.updateMatrix()
      tint.set(colors[c])
      far.setMatrixAt(i,temp.matrix);far.setColorAt(i,tint)
      // Narrow, clipped beds stay compact. Mix loose sprays in broader ones.
      const variant=!understory ? 0 : w<=.66 ? 3 : a<2.75 ? (a<1.36?1:2) : 0
      const mesh=near[variant]
      if(understory)tint.lerp(baseTint,.33).multiply(balance)
      if(variant===1||variant===2){
        // The scanned shoots are open at their base. Nest them in lower
        // foliage, keeping the lowest buds on the same soil plane.
        temp.position.y=y-h*.105
        temp.scale.set(w*.82,h*.68,d*.82)
        temp.updateMatrix()
        const lower=near[3]
        lower.setMatrixAt(lower.count,temp.matrix)
        lower.setColorAt(lower.count++,tint)
        tint.multiplyScalar(1.34)
        temp.position.y=y
        temp.scale.set(w*.9,h,d*.9)
        temp.updateMatrix()
      }
      mesh.setMatrixAt(mesh.count,temp.matrix)
      mesh.setColorAt(mesh.count++,tint)
    }
    const used=near.filter(mesh=>mesh.count>0)
    for(const mesh of [far,...used]){
      mesh.computeBoundingSphere();mesh.receiveShadow=true;mesh.matrixAutoUpdate=false
      mesh.visible=mesh===far
      scene.add(mesh)
    }
    far.castShadow=true
    groups.push({far,near:used})
  }
  scene.userData.shrubCells=groups.length
  return (quality:number,eye:T.Vector3) => {
    for(const {far,near} of groups){
      const distance=far.boundingSphere!.distanceToPoint(eye)
      const close=distance<[2,10,18][quality]+(near[0].visible?1.4:0) && eye.y<18
      for(const mesh of near)mesh.visible=close
      far.visible=!close && distance<[115,330,680][quality]
    }
  }
}
