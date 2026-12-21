import * as T from 'three'
import { plantGeometry } from './planting.ts'

type Rect = {l: number; r: number; n: number; s: number}
type Sample = {x: number; y: number; z: number; width: number; depth: number; height: number; variant: number; yaw: number; dx:number; dz:number}
const tile = .64

export function lawnSamples({l,r,n,s}: Rect, grade:(x:number,z:number)=>number): Sample[] {
  const border = .095
  const w = r-l-2*border, d = s-n-2*border
  if (w < .22 || d < .22) return []
  const cols = Math.ceil(w/tile), rows = Math.ceil(d/tile)
  const width=w/cols, depth=d/rows
  const samples: Sample[] = []
  const fract=(n:number)=>n-Math.floor(n)
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const x=l+border+(i+.5)*width, z=n+border+(j+.5)*depth
    const a=fract(Math.sin(x*74.13+z*27.7)*19021.29)
    // A half-turn preserves unequal tile dimensions at narrow verges.
    const y=grade(x,z)-.009
    const dx=(grade(x+.10,z)-grade(x-.10,z))/.20
    const dz=(grade(x,z+.10)-grade(x,z-.10))/.20
    samples.push({ x, y, z, dx, dz, width:width/tile, depth:depth/tile, height:.78+a*.44,
      variant:a<.5?0:1, yaw:a<.29?0:Math.PI })
  }
  return samples
}

export function lawnKit() {
  const blades=[plantGeometry('Lawn0'),plantGeometry('Lawn1')]
  const stats={beds:0,north:0,south:0,openNorth:0,openSouth:0}
  const groups=new Map<string,Sample[]>()
  const batches: T.InstancedMesh[]=[]
  const gust={value:0}, reach={value:24}
  function cover(rect: Rect, y: (x:number,z:number)=>number) {
    if (!blades[0]||!blades[1]) return
    const tiles=lawnSamples(rect,y)
    if (!tiles.length) return
    stats.beds++
    for(const s of tiles) put(s)
  }
  function put(s:Sample) {
    const key=[Math.floor(s.x/9),Math.floor(s.z/9),s.variant].join('/')
    if(!groups.has(key))groups.set(key,[])
    groups.get(key)!.push(s)
    if(s.z<0)stats.north++
    else stats.south++
  }
  function coverExposed(rect:Rect,grade:(x:number,z:number)=>number,clear:(x:number,z:number)=>boolean) {
    if (!blades[0]||!blades[1]) return
    const step=1.13, margin=.47
    for(let x=rect.l+.65;x<rect.r-.65;x+=step)for(let z=rect.n+.65;z<rect.s-.65;z+=step){
      // With a full-cell margin the blades cannot grow through a street, hard
      // court or doorstep even when the wind nudges them past their pivots.
      if(!clear(x,z)||!clear(x-margin,z-margin)||!clear(x+margin,z-margin)||
        !clear(x-margin,z+margin)||!clear(x+margin,z+margin))continue
      const a=.5+.5*Math.sin(x*17.71+z*.93)
      put({x,y:grade(x,z)-.012,z,width:1.36,height:.74+.58*a,depth:1.36,
        variant:a<.5?0:1,yaw:a<.29?0:Math.PI,
        dx:(grade(x+.10,z)-grade(x-.10,z))/.2,dz:(grade(x,z+.10)-grade(x,z-.10))/.2})
      if(z<0)stats.openNorth++
      else stats.openSouth++
    }
  }
  function mount(scene:T.Scene,editable:boolean) {
    const material=new T.MeshStandardMaterial({
      name:'Folded lawn blades', vertexColors:true, side:T.DoubleSide, roughness:.94,
    })
    if (!editable) material.onBeforeCompile=shader=>{
      shader.uniforms.lawnClock=gust
      shader.uniforms.lawnReach=reach
      shader.vertexShader='uniform float lawnClock;\nuniform float lawnReach;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 grassOrigin=(modelMatrix*instanceMatrix[3]).xyz;
        float weight=1.0-smoothstep(lawnReach*.72,lawnReach,distance(grassOrigin,cameraPosition));
        float wave=sin(grassOrigin.x*.64+grassOrigin.z*.38+lawnClock*1.7)
                  +.32*sin(grassOrigin.z*1.81-grassOrigin.x*.7+lawnClock*2.6);
        transformed.x+=wave*transformed.y*.13*weight;
        transformed.y=transformed.y*weight-(1.0-weight)*.011;`,
      )
    }
    const o=new T.Object3D(), up=new T.Vector3(0,1,0), normal=new T.Vector3(), rotation=new T.Quaternion()
    for(const [key, tiles] of groups) {
      const mesh=new T.InstancedMesh(blades[tiles[0].variant]!,material,tiles.length)
      mesh.name='Lawn_'+key.replaceAll('/','_')
      tiles.forEach(({x,y,z,width,height,depth,yaw,dx,dz},i)=>{
        o.position.set(x,y,z)
        normal.set(-dx,1,-dz).normalize()
        o.quaternion.setFromUnitVectors(up,normal).multiply(rotation.setFromAxisAngle(up,yaw))
        o.scale.set(width,height,depth)
        o.updateMatrix()
        mesh.setMatrixAt(i,o.matrix)
      })
      mesh.computeBoundingSphere()
      mesh.receiveShadow=true
      mesh.visible=editable
      scene.add(mesh)
      batches.push(mesh)
    }
    scene.userData.lawnGeometry=stats
    groups.clear()
  }
  function animate(t:number, eye:T.Vector3, quality:number) {
    gust.value=t
    reach.value=[15,23,32][quality]
    for(const mesh of batches)mesh.visible=mesh.boundingSphere!.distanceToPoint(eye)<reach.value+.3
  }
  return {cover,coverExposed,mount,animate}
}
