import * as T from 'three'
// A shared, repeatable material atlas for fired brick, granite paving and
// pre-cast exterior tiles. All three channels describe the same tile geometry,
// mineral grains and mortar; albedo isn't incorrectly reused as a height map.
export type PaverOptions={base:string,joint:string,cols:number,rows:number,size?:number,stagger?:boolean,seed?:number}
export function paverMaterial({base,joint,cols,rows,size=1024,stagger=true,seed=391}:PaverOptions){
  const canvas=()=>{
    const t=document.createElement('canvas');t.width=t.height=size;return t
  }
  const albedo=canvas(),relief=canvas(),rough=canvas()
  const a=albedo.getContext('2d')!,b=relief.getContext('2d')!,r=rough.getContext('2d')!
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const tileColor=new T.Color(base),c=new T.Color()
  a.fillStyle=joint;a.fillRect(0,0,size,size)
  b.fillStyle='#444';b.fillRect(0,0,size,size)
  r.fillStyle='#f0f0f0';r.fillRect(0,0,size,size)
  const dw=size/cols,dh=size/rows,seam=Math.max(1.5,size/512)
  for(let row=0;row<rows;row++)for(let col=-1;col<cols;col++){
    const x=(col+(stagger?row%2*.5:0))*dw,y=row*dh
    const shade=.9+random()*.22
    const border=.6+random()*1.8
    c.copy(tileColor).multiplyScalar(shade)
    a.fillStyle=c.getStyle()
    a.fillRect(x+seam*.5,y+seam*.5,dw-seam,dh-seam)
    b.fillStyle='#939393';b.fillRect(x+.5*seam,y+.5*seam,dw-seam,dh-seam)
    b.fillStyle='#b6b6b6';b.fillRect(x+seam*.5+border,y+seam*.5+border,dw-seam-border*2,dh-seam-border*2)
    const t=178+Math.floor(random()*42);r.fillStyle=`rgb(${t},${t},${t})`
    r.fillRect(x+.5*seam,y+.5*seam,dw-seam,dh-seam)
    a.fillStyle='#fff4d328';a.fillRect(x+seam*.5,y+seam*.5,dw-seam,border)
    a.fillStyle='#352b232b';a.fillRect(x+seam*.5,y+dh-seam*.5-border,dw-seam,border)
    // Small local colour variations resemble kiln variation/mineral clusters,
    // preserving recognizable tile sizes and keeping grime away from the centre.
    for(let j=0;j<6;j++){
      const px=x+random()*dw,py=y+random()*dh,rad=Math.min(dw,dh)*(.1+random()*.2)
      const gr=a.createRadialGradient(px,py,0,px,py,rad)
      gr.addColorStop(0,j%2?'#e8dbc530':'#685d472e');gr.addColorStop(1,'#96877500')
      a.save();a.beginPath();a.rect(x+seam*.5,y+seam*.5,dw-seam,dh-seam);a.clip()
      a.fillStyle=gr;a.fillRect(px-rad,py-rad,rad*2,rad*2);a.restore()
    }
    for(let j=0;j<5200/(cols*rows);j++){
      const u=x+seam+random()*(dw-2*seam),v=y+seam+random()*(dh-2*seam),s=.5+random()*2
      const dark=random()<.42
      a.fillStyle=dark?'#4e45372d':'#fff3dd4d';a.fillRect(u,v,s,s*.69)
      b.fillStyle=dark?'#77777783':'#e0e0e07b';b.fillRect(u,v,s,s*.69)
      r.fillStyle=dark?'#a2a2a21a':'#e9e9e91f';r.fillRect(u,v,s,s*.69)
    }
    if(random()<.23){
      // A sporadic hairline and chipped edge. This is a visual microdetail,
      // not a large crack or a displacement that affects walking collisions.
      const u=x+dw*.27+random()*dw*.43,v=y+seam
      for(const [ctx,style] of [[a,'#59483752'],[b,'#60606072']] as const){
        ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(u+dw*.032,v+dh*.11);ctx.lineTo(u-dw*.024,v+dh*.19);ctx.lineTo(u+dw*.036,v+dh*.28)
        ctx.strokeStyle=style;ctx.lineWidth=.9;ctx.stroke()
      }
    }
  }
  const texture=(c:HTMLCanvasElement,linear=false)=>{
    const t=new T.CanvasTexture(c);t.colorSpace=linear?T.NoColorSpace:T.SRGBColorSpace
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t
  }
  return {map:texture(albedo), bumpMap:texture(relief,true), roughnessMap:texture(rough,true)}
}
