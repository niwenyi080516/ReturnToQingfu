import * as T from 'three'
import { bend, canopy, eastShift, eastWing, garageApron, garages, parking } from './aerial.ts'
import { groundLevel, walkGrade, westRise } from './layout.ts'

import type { FacilityPlace } from './facilities.ts'

type Finish = string | T.Material
type Site = {
  section:(name:string)=>void
  part:(g:T.BufferGeometry,m:Finish,x:number,y:number,z:number)=>void
  box:(m:Finish,x:number,y:number,z:number,w:number,h:number,d:number,solid?:boolean)=>void
  block:(x:number,z:number,w:number,d:number,top:number,bottom?:number)=>void
  car:(x:number,y:number,z:number,angle:number,color:string)=>boolean
  sign:(x:number,y:number,z:number)=>void
  fitting?:FacilityPlace
  asphalt:T.Material
  facade:T.Material
}

// Local geometry is merged into the same material and distance batches as
// the rest of the campus. U follows the road and V spans the wheel tracks.
export function aerialDetails({section,part,box,block,car,sign,fitting,asphalt,facade}:Site) {
  const steel='#354455',stone='#b5aa94',white='#f1eee6',gold='#f1ba47'
  type Surface = (u:number,v:number)=>[number,number,number]
  function sheet(m:Finish,n:number,d:number,point:Surface) {
    const g=new T.PlaneGeometry(1,1,n,d)
    const {position:p,uv}=g.attributes
    for(let i=0;i<p.count;i++){
      const u=(i%(n+1))/n,v=Math.floor(i/(n+1))/d
      p.setXYZ(i,...point(u,v))
      uv.setXY(i,v,u)
    }
    g.computeVertexNormals()
    part(g,m,0,0,0)
  }
  function beam(m:Finish,a:number[],b:number[],width:number,height=width){
    const from=new T.Vector3(...a),to=new T.Vector3(...b),dir=to.clone().sub(from)
    const mid=from.lerp(to,.5)
    const geo=new T.BoxGeometry(width,height,dir.length())
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),dir.normalize()))
    part(geo,m,mid.x,mid.y,mid.z)
  }
  section('南区东侧林荫弯道')
  // Only this span replaces the straight road. Both ends have zero lateral slope.
  const east=(u:number,v:number):[number,number,number]=>{
    const z=94+60*v,x=76+6*u+eastShift(z)
    return [x,groundLevel(x,z)+.018,z]
  }
  sheet(asphalt,8,96,east)
  for(const edge of [0,1])for(let i=0;i<60;i++){
    if(i>=6&&i<9||i>=43&&i<47)continue
    const a=east(edge,i/60),b=east(edge,(i+1)/60)
    a[1]+=.045;b[1]+=.045
    beam('#c8b99e',a,b,.16,.11)
  }
  section('篮球场东侧弧形车道')
  const {x:cx,z:cz,r,half}=bend
  const turn=(u:number,v:number):[number,number,number]=>{
    const a=v*Math.PI/2, radius=r+half-u*2*half
    return [cx-Math.cos(a)*radius,.018,cz+Math.sin(a)*radius]
  }
  sheet(asphalt,1,1,(u,v)=>[cx-r-half+u*2*half,.018,19.1+(cz-19.1)*v])
  sheet(asphalt,1,32,turn)
  sheet(asphalt,1,1,(u,v)=>[cx+(-78-cx)*u,.018,cz+r-half+v*2*half])
  for(const e of [0,1]){
    for(let i=0;i<24;i++){
      const a=turn(e,i/24),b=turn(e,(i+1)/24)
      a[1]=b[1]=.08
      beam(stone,a,b,.19,.15)
    }
    const [x,,z]=turn(e,0)
    box(stone,x,.08,(19.1+z)/2,.19,.15,z-19.1)
    box(stone,(cx-78)/2,.08,turn(e,1)[2],-78-cx,.15,.19)
  }
  const apron=garageApron
  sheet(asphalt,20,1,(u,v)=>{
    const x=apron.l+u*(apron.r-apron.l),z=apron.n+v*(apron.s-apron.n)
    return [x,groundLevel(x,z)+.018,z]
  })

  const paint=['#dbe1e5','#36465b','#f7f7f0','#939ba6','#f6f3e8','#852c2a','#26343d','#efede5']
  for(const p of parking){
    section(p.name)
    sheet(asphalt,p.dx?p.count:5,1,(u,v)=>{
      const x=p.l+(p.r-p.l)*u,z=p.n+(p.s-p.n)*v
      return [x,groundLevel(x,z)+.021,z]
    })
    for(let i=0;i<p.count;i++){
      const x=p.x+i*p.dx,z=p.z+i*p.dz,y=groundLevel(x,z)+.029
      const vertical=p.d>p.w
      for(const s of [-1,1]){
        const a=x+s*(p.w/2-.04),b=z+s*(p.d/2-.04)
        box(white,a,groundLevel(a,z)+.028,z,.065,.011,p.d-.07)
        box(white,x,y,b,p.w-.09,.011,.066)
      }
      if(i%5===2||i===p.count-1)continue
      const c=paint[(i*3+Math.round(Math.abs(p.x)))%paint.length]
      if(!car(x,y,z,(vertical?Math.PI/2:0)+(i%3?0:Math.PI),c)){
        box(c,x,y+.55,z,vertical?1.8:4.34,.69,vertical?4.34:1.8)
        box('#528198',x,y+1.09,z,vertical?1.6:2.55,.49,vertical?2.55:1.6)
      }
      block(x,z,vertical?1.84:4.4,vertical?4.4:1.84,y+1.45,y-.08)
    }
  }

  for(const g of garages){
    section(g.name)
    const {l,r,n,s,depth}=g,x=(l+r)/2,z=(n+s)/2,w=r-l,d=s-n
    const h=groundLevel(l,n)+3.22
    // The excavation terminates at a closed sectional door. The source
    // only identifies the entrances, not an underground floor plan.
    sheet(asphalt,14,12,(u,v)=>{
      const a=l+u*w,b=n+v*d
      return [a,walkGrade(a,b)+.018,b]
    })
    for(const edge of [l,r]){
      box('#948c80',edge,(h-2.55-depth)/2,z,.31,h-2.55+depth,d,true)
      box('#ded6bc',edge,h-2.52,z,.38,.12,d)
      for(let i=0;i<=6;i++){
        const a=n+.2+(d-.4)*i/6
        box(steel,edge,h-1.22,a,.17,2.55,.17,true)
        fitting?.('GarageAnchor',edge,h-2.48,a)
        if(edge===l)box(steel,x,h,a,w+.15,.15,.16)
      }
      box(steel,edge,h,z,.22,.21,d+.42)
      for(let j=0;j<14;j++){
        const a=n+1+j*(d-2)/14
        box(j%2?gold:steel,edge+(edge===l?.16:-.16),walkGrade(edge,a)+.36,a,.045,.31,(d-2)/14)
      }
    }
    const panel=new T.MeshStandardMaterial({color:'#679299',roughness:.32,metalness:.24,side:T.DoubleSide})
    sheet(panel,14,1,(u,v)=>[l-.24+(w+.48)*u,h+.53*Math.sin(u*Math.PI),n-.22+v*(d+.44)])
    for(let i=0;i<=12;i++)for(let j=0;j<10;j++){
      const arch=(k:number)=>[l-.24+(w+.48)*k/10,h+.055+.53*Math.sin(k*Math.PI/10),n-.22+i*(d+.44)/12]
      beam('#94a6a6',arch(j),arch(j+1),.073)
    }
    for(const a of [x-1.65,x+1.65]){
      for(let j=1;j<=4;j++)fitting?.('CeilingLight',a,h-.15,n+j*d/5,Math.PI/2)
      box(white,a,h-.13,z,.085,.045,d-.4)
    }
    box(steel,x,h-.29,n,w,.62,.22)
    sign(x,h-.285,n-.12)
    box('#34444b',x,(h-depth)/2,s,w,h+depth,.34,true)
    for(let j=0;j<20;j++)box('#78898d',x,-depth+.1+.15*j,s-.2,w-.5,.124,.048)
    for(let j=0;j<10;j++){
      const a=n+1+j*(d-2)/10
      box(gold,x,walkGrade(x,a)+.026,a,.11,.016,.78)
    }
    block(x,z,w,d,h+.6,h-.1)
  }

  section('南区看台中央白棚')
  const {x,z,w,d}=canopy
  const post=x-2.96,low=westRise+3.3
  const cloth=new T.MeshStandardMaterial({color:'#f4f5ee',roughness:.72,side:T.DoubleSide})
  sheet(cloth,12,64,(u,v)=>[x-w/2+u*w,low+.66*u+.43*Math.sin(Math.PI*u)+.41*Math.abs(Math.sin(4*Math.PI*v)),z-d/2+v*d])
  for(let j=-2;j<=2;j++){
    const a=z+j*8
    box(steel,post,low/2,a,.21,low,.21,true)
    box('#afa79a',post,westRise+.18,a,.44,.36,.44,true)
    beam(white,[post,low-1.25,a],[x+.6,low+.14,a],.14)
    beam(white,[x-w/2,low-.08,a],[x+w/2,low+.58,a],.15,.2)
  }
  for(const side of [-1,1])box(white,x+side*w/2,low+.33*(side+1)-.08,z,.14,.26,d)

  section('北区东侧低层建筑')
  for(const {x,z,w,d,h} of eastWing){
    block(x,z,w,d,h+.34)
    const g=new T.BoxGeometry(w,h,d)
    const uv=g.getAttribute('uv')
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*Math.round((i<8?d:w)/4),uv.getY(i)*Math.round(h/4))
    part(g,facade,x,h/2,z)
    box('#978c7b',x,.31,z,w+.14,.62,d+.14)
    box('#976a54',x,h,z,w+.33,.2,d+.33)
    for(const side of [-1,1]){
      box('#d3bda6',x+side*w/2,h+.17,z,.23,.35,d+.22)
      box('#e7d2b8',x,h+.17,z+side*d/2,w,.35,.23)
      for(let a=-d/2+.25;a<d/2;a+=4)box('#b88865',x+side*w/2,h/2,z+a,.32,h,.31)
    }
    for(let i=1;i<w/3;i++)box('#b4856b',x-w/2+i*3,h+.12,z,.058,.05,d)
    for(const side of [-1,1])if(!fitting?.('RooftopVent',x+w*.23,h+.055,z+side*d*.22,0,1,.79,1))box('#8e9899',x+w*.23,h+.26,z+side*d*.22,2,.41,1.55)
    box(steel,x-w/2-.16,1.51,z,.28,3,3.4)
    for(const side of [-1,1])box('#528198',x-w/2-.32,1.47,z+.79*side,.09,2.7,1.47)
    box('#685648',x-w/2-.91,3.18,z,2,.21,4.6)
  }
}
