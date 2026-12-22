import * as T from 'three'

// A fictional distant Loess Plateau backdrop, not surveyed school terrain.
// Only outside the existing city ring: no buildings, playable positions,
// paths or collision elevations move.
export function plateauSample(angle:number,f:number){
  const t=T.MathUtils.smoothstep(f,.00,.32)
  const roll=.50+.23*Math.sin(3*angle+.6)+.14*Math.sin(6*angle+1.9)+.13*Math.cos(11*angle+.65)
  const warp=Math.sin(angle*8+f*3)*.64+Math.sin(angle*17-.74)*.25
  const edge=Math.sin(angle*22+warp+f*7)
  const gullies=Math.pow(1-Math.abs(edge),2.7)
  const band=Math.max(0,Math.sin(f*8.4+roll*1.7))
  return t*(11+roll*63+band*(15+roll*24)-gullies*15+Math.sin(35*angle+f*5)*4)
}
export function outerPlateau(){
  const cols=232,rows=20,p:number[]=[],normColors:number[]=[],idx:number[]=[]
  const green=new T.Color('#85836a'),clay=new T.Color('#b6a187'),col=new T.Color()
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const a=i/cols*Math.PI*2,f=j/rows
    const r=(965+78*Math.cos(a*4+.2)+45*Math.sin(a*7))*(1-f)+2250*f
    const y=plateauSample(a,f)
    p.push(r*Math.cos(a),y-.135,r*Math.sin(a))
    const slope=Math.abs(plateauSample(a+.006,f)-y)/Math.max(1,r*.006)
    col.copy(green).lerp(clay,T.MathUtils.clamp(.12+slope*1.7+f*.21,0,1))
    normColors.push(col.r,col.g,col.b)
    if(i<cols&&j<rows){const k=j*(cols+1)+i;idx.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(normColors,3))
  g.setIndex(idx);g.computeVertexNormals()
  const m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.FrontSide}))
  m.name='Distant loess plateau';m.matrixAutoUpdate=false
  return m
}
