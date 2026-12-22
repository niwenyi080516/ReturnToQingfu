import * as T from 'three'
// Continuous bark geometry: slightly flared roots and irregular longitudinal
// ridges, with a gently curved taper instead of stacked cylinders.
export function taperedBough(points:T.Vector3[],radii:number[],sides=9){
  const positions:number[]=[],uv:number[]=[],index:number[]=[]
  const side=new T.Vector3(),other=new T.Vector3(),tangent=new T.Vector3()
  let distance=0
  for(let i=0;i<points.length;i++){
    if(i>0)distance+=points[i].distanceTo(points[i-1])
    tangent.subVectors(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)]).normalize()
    side.crossVectors(tangent,new T.Vector3(0,0,1))
    if(side.lengthSq()<1e-5)side.crossVectors(tangent,new T.Vector3(1,0,0))
    side.normalize();other.crossVectors(tangent,side).normalize()
    for(let j=0;j<=sides;j++){
      const a=(j%sides)*2*Math.PI/sides
      const r=radii[i]*(1+.09*Math.sin(a*5+i*.49)+.045*Math.sin(a*3-i*.61))
      const p=points[i].clone().addScaledVector(side,Math.cos(a)*r).addScaledVector(other,Math.sin(a)*r)
      positions.push(p.x,p.y,p.z);uv.push(j/sides*2,distance)
      if(i>0&&j<sides){const u=(i-1)*(sides+1)+j,v=i*(sides+1)+j;index.push(u,u+1,v,u+1,v+1,v)}
    }
  }
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3));mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2));mesh.setIndex(index)
  mesh.computeVertexNormals()
  return mesh
}
export function broadleafTrunk(h:number){
  const rows=13,p=[],r=[]
  for(let i=0;i<=rows;i++){
    const f=i/rows
    p.push(new T.Vector3(.013*h*Math.sin(f*8)*f,h*.78*f,.012*h*Math.sin(f*5+1)*f))
    r.push(h*(.013+.019*(1-f))+h*.011*Math.exp(-f*28))
  }
  return taperedBough(p,r,12)
}
// Curved laminae with a raised midrib and physically different front/back
// orientations. Each shared cluster costs <300 triangles and only appears
// when close to the high-quality camera.
export function broadleafSpray(){
  const pos:number[]=[],colors:number[]=[],uv:number[]=[],indices:number[]=[]
  let seed=211
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const leaf=[[-.06,-.46],[-.36,-.13],[-.31,.29],[0,.62],[.31,.28],[.35,-.12],[.06,-.46],[0,.075]]
  for(let k=0;k<44;k++){
    const phi=k*2.39996,ny=rand()*2-1,rr=Math.sqrt(1-ny*ny),r=.2+.29*rand()
    const c=new T.Vector3(Math.cos(phi)*rr*r,ny*r,Math.sin(phi)*rr*r)
    const n=c.clone().normalize().add(new T.Vector3(0,.45,0)).normalize()
    const u=new T.Vector3(-Math.sin(phi),.4,Math.cos(phi)).normalize(),v=n.clone().cross(u).normalize()
    const len=.045+.058*rand(),width=len*(.54+.26*rand()),start=pos.length/3,hue=.74+.30*rand()
    for(const [i,[a,b]]of leaf.entries()){
      const p=c.clone().addScaledVector(u,a*width).addScaledVector(v,b*len).addScaledVector(n,i===7?len*.13:0)
      pos.push(...p.toArray());uv.push(a+.5,b+.5);colors.push(hue,hue,hue*.94)
    }
    for(let i=0;i<7;i++)indices.push(start+i,start+(i+1)%7,start+7)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g
}
