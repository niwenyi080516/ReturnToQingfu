import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { northWestGate as gate, northRearGate as rear, groundLevel } from './layout.ts'
type Finish=string|T.Material
type Tools={
  scene:T.Scene; editable:boolean
  part:(g:T.BufferGeometry,m:Finish,x:number,y:number,z:number)=>void
  box:(m:Finish,x:number,y:number,z:number,w:number,h:number,d:number,solid?:boolean)=>void
  block:(x:number,z:number,w:number,d:number,top:number,bottom?:number)=>void
  roof:(x:number,y:number,z:number,w:number,d:number,h:number)=>void
  paved:(x:number,z:number,w:number,d:number,y:number)=>void
  section:(name:string)=>void
  paint:(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void)=>T.CanvasTexture
  label:(x:number,y:number,z:number,w:number,h:number,tex:T.Texture)=>T.Mesh
}

// Two local entrace designs, not replacements of the school's two main gates.
// Hinges and telescoping meshes are retained individually for Blender export.
export function buildAccessGates({scene,editable,part,box,block,roof,paved,section,paint,label}:Tools){
  const motion=new T.Group()
  motion.name='北区门禁可动构件'
  scene.add(motion)
  const pale='#eeeae3', stone='#b3b6b4', navy='#344b66', steel='#7f8b94'
  const iron=new T.MeshStandardMaterial({color:'#233747',metalness:.65,roughness:.39})
  const brushed=new T.MeshStandardMaterial({color:'#9eafb7',metalness:.73,roughness:.32})
  const glass=new T.MeshStandardMaterial({color:'#6097a8',roughness:.23,metalness:.16,transparent:true,opacity:.6,depthWrite:false})
  const window=new T.MeshStandardMaterial({color:'#54747f',metalness:.23,roughness:.23,emissive:'#f5d7af',emissiveIntensity:.12})
  function sign(text:string,x:number,y:number,z:number,w:number,h:number,back=false){
    const tex=paint(640,160,c=>{
      c.fillStyle='#2a4059';c.fillRect(0,0,640,160)
      c.strokeStyle='#98a8b3';c.lineWidth=3;c.strokeRect(9,9,622,142)
      c.font='bold 78px sans-serif';c.fillStyle='#f6eee0';c.textAlign='center';c.textBaseline='middle';c.fillText(text,320,80)
    })
    box(navy,x,y,z,w,h,.095)
    const mesh=label(x,y,z+(back?.054:-.054),w-.03,h-.025,tex)
    mesh.rotation.y=back?0:Math.PI
  }
  function attachMesh(parent:T.Group,geom:T.BufferGeometry,mat:T.Material){
    const m=new T.Mesh(geom,mat)
    m.castShadow=m.receiveShadow=true
    parent.add(m);return m
  }
  const swings:{root:T.Group;centerX:number;z:number;angle:number;indicator?:T.MeshStandardMaterial;radius:number}[]=[]
  // Actual leaf geometry, broad glass panels on the RFID gates and steel
  // pickets at the rear pedestrian gate. The axes are at the hinges.
  function swing(name:string,x:number,z:number,dir:number,length:number,card:boolean,centerX:number,indicator?:T.MeshStandardMaterial){
    const root=new T.Group()
    root.name=name;root.position.set(x,0,z)
    const h=card?.78:2.12, bottom=card?.28:.08
    const frame: T.BufferGeometry[]=[]
    const cx=dir*length/2, y=bottom+h/2
    for(const at of [0,dir*length]){
      frame.push(new T.BoxGeometry(.046,h,.052).translate(at,y,0))
    }
    for(const level of [bottom+.025,bottom+h-.025]){
      frame.push(new T.BoxGeometry(length,.045,.052).translate(cx,level,0))
    }
    if(card){
      attachMesh(root,new T.BoxGeometry(length-.065,h-.07,.023).translate(cx,y,0),glass)
      frame.push(new T.BoxGeometry(length,.039,.06).translate(cx,bottom+.09,0))
    } else {
      for(let j=1;j<10;j++)frame.push(new T.BoxGeometry(.03,h-.08,.038).translate(dir*length*j/10,y,0))
      for(const level of [.64,1.55])
        frame.push(new T.BoxGeometry(length,.05,.06).translate(cx,level,0))
      frame.push(new T.BoxGeometry(.105,.18,.075).translate(dir*(length-.1),1.10,0))
    }
    attachMesh(root,mergeGeometries(frame),card?brushed:iron)
    root.rotation.y=editable?(card?dir:-dir)*Math.PI/2:0
    motion.add(root)
    swings.push({root,centerX,z,angle:(card?dir:-dir)*Math.PI/2,indicator,radius:card?1.4:2.4})
  }

  section('北区西门 · 值班室')
  // Set the street-facing wall precisely on the ironwork datum. The red
  // terminal post intentionally seats a few centimetres into its side wall.
  const {boothX:x,boothZ:z,boothW:w,boothD:d}=gate
  box(pale,x,1.55,z,w,3.1,d,true)
  box(stone,x,.15,z,w+.08,.3,d+.08)
  box('#d9d8d0',x,3.12,z,w+.12,.16,d+.12)
  roof(x,3.27,z,w+.65,d+.65,.65)
  for(const face of [-1,1]){
    const zz=z+face*(d/2+.048)
    box(navy,x-.72,1.77,zz,1.82,1.26,.12)
    box(window,x-.72,1.77,zz+face*.067,1.66,1.09,.055)
    box(steel,x-.72,1.77,zz+face*.102,.055,1.10,.036)
    box(steel,x-.72,1.77,zz+face*.102,1.66,.05,.036)
    box(stone,x-.72,1.08,zz,1.98,.12,.35)
  }
  const doorX=x+1.13,doorZ=z-d/2-.055
  box(navy,doorX,1.18,doorZ,.93,2.24,.14)
  box(window,doorX,1.46,doorZ-.078,.78,1.45,.047)
  box(stone,doorX,.52,doorZ-.079,.78,.53,.045)
  box(steel,doorX-.29,1.13,doorZ-.116,.055,.28,.055)
  box(stone,doorX,.06,doorZ-.16,1.09,.12,.36)
  // Broad service window facing the pedestrian gate.
  const bx=x+w/2+.035
  box(navy,bx,1.78,z,.12,1.35,2.06)
  box(window,bx+.068,1.78,z,.06,1.17,1.88)
  for(const dz of [-.64,0,.64])box(steel,bx+.106,1.78,z+dz,.055,1.17,.045)
  box(stone,bx,1.05,z,.35,.13,2.24)
  sign('值班室',x,2.76,z-d/2-.08,1.46,.37,false)
  sign('值班室',x,2.76,z+d/2+.08,1.46,.37,true)

  section('北区西门 · 校园卡与车辆分流')
  const gz=gate.z, divider=-204.96, east=-199.04
  const low=gate.approachNorth,high=gate.approachSouth
  paved(-206.43,(low+high)/2,2.74,high-low,.04)
  // A light, coherent blue-capped lintel joins the booth to the end pillar.
  const beamL=x+w/2-.045,beamR=gate.eastJoin+.06
  box(pale,(beamL+beamR)/2,3.47,gz,beamR-beamL,.38,.84,true)
  box(navy,(beamL+beamR)/2,3.71,gz,beamR-beamL+.08,.13,.94)
  for(const px of [divider,east]){
    box(pale,px,1.64,gz,.46,3.28,.66,true)
    box(navy,px,.24,gz,.5,.48,.71)
    box(stone,px,3.30,gz,.55,.12,.75)
  }
  for(const side of [-1,1]){
    sign('校园卡通道',-206.46,3.47,gz+side*.49,2.35,.33,side>0)
    sign('车辆通道',gate.carCenter,3.47,gz+side*.49,2.9,.34,side>0)
  }

  // Three stainless reader pedestals make two normal-width card lanes.
  const indicators:T.MeshStandardMaterial[]=[]
  for(const [i,px] of gate.readers.entries()){
    box(brushed,px,.53,gz,.34,1.06,1.03,true)
    box(navy,px,.16,gz,.38,.31,1.08)
    const top=new T.BoxGeometry(.34,.105,.48).rotateX(-.18)
    part(top,brushed,px,1.105,gz-.23)
    box('#243440',px,1.17,gz-.23,.24,.043,.31)
    box('#b9c6cc',px,1.195,gz-.24,.11,.012,.098)
    const led=new T.MeshStandardMaterial({color:'#bc3c36',emissive:'#bc271f',emissiveIntensity:.8})
    box(led,px,1.143,gz-.475,.20,.021,.026)
    box(led,px,1.143,gz+.475,.20,.021,.026)
    indicators.push(led)
  }
  for(const [lane,cx]of gate.laneCenters.entries()){
    const left=gate.readers[lane]+.17,right=gate.readers[lane+1]-.17
    const wing=(right-left)/2-.025
    swing('北区西门刷卡叶-'+(lane+1)+'-左',left,gz,1,wing,true,cx,indicators[lane])
    swing('北区西门刷卡叶-'+(lane+1)+'-右',right,gz,-1,wing,true,cx,indicators[lane+1])
  }
  // Vehicle gate folds to the divider, like a stainless telescoping school gate.
  const car=new T.Group(),len=gate.carRight-gate.carLeft-.06
  car.name='北区西门车辆伸缩栏'
  car.position.set(gate.carLeft+.03,0,gz)
  const bars:T.BufferGeometry[]=[],count=12
  for(let i=0;i<=count;i++){
    const u=i*len/count
    bars.push(new T.BoxGeometry(.049,1.22,.13).translate(u,.73,0))
    bars.push(new T.CylinderGeometry(.083,.083,.065,12).rotateX(Math.PI/2).translate(u,.10,0))
    if(i<count)for(const dir of [-1,1])
      bars.push(new T.BoxGeometry(.056,Math.hypot(len/count,.84),.044).rotateZ(dir*Math.atan2(len/count,.84)).translate(u+len/(2*count),.76,dir*.075))
  }
  bars.push(new T.BoxGeometry(len,.09,.17).translate(len/2,1.37,0))
  attachMesh(car,mergeGeometries(bars),brushed)
  attachMesh(car,new T.BoxGeometry(.19,1.32,.43).translate(len-.095,.73,0),iron)
  car.scale.x=editable?.12:1
  motion.add(car)
  box(steel,gate.carCenter,.019,gz,len+.13,.029,.10)
  for(const xx of [gate.carLeft-.1,gate.carRight+.08])
    box(navy,xx,.49,gz,.22,.98,.46,true)
  // Lane edge markings extend along the legitimate asphalt approach.
  for(const k of [0,1,2,3]){
    const zz=-12.0-k*1.32,y=groundLevel(-204.86,zz)+.04
    box('#d4b85d',-204.86,y,zz,.07,.015,.91)
  }

  section('北区北侧小门 · 林荫步道')
  paved(rear.x,(rear.roadZ+rear.outerZ)/2,rear.width,rear.roadZ-rear.outerZ,.02)
  const inset=.25, left=rear.left+inset,right=rear.right-inset
  const wing=(right-left)/2-.035
  for(const px of [left,right])box(iron,px,1.12,rear.z,.085,2.24,.12,true)
  swing('北区北侧小门左扇',left,rear.z,1,wing,false,rear.x)
  swing('北区北侧小门右扇',right,rear.z,-1,wing,false,rear.x)
  sign('北区便门',rear.left-.02,2.02,rear.z+.31,.67,.21,true)

  // No permanent leaf collider: normal pedestrian movement opens card /
  // side gates ahead of a first- or third-person player. Fixed bollards
  // and posts remain physical, so nobody can walk through the lodge/walls.
  const steps=new Map<T.Group,number>()
  function update(eye:T.Vector3){
    let changed=false
    const distance=(x:number,z:number,r:number)=>Math.max(Math.abs(eye.z-z),Math.abs(eye.x-x)-r,eye.y-2.8)
    const close=T.MathUtils.smoothstep(distance(gate.carCenter,gz,2.5),3.7,10)
    car.scale.x=.06+.94*close
    const c=Math.round(close*6)
    if(steps.get(car)!==c){steps.set(car,c);changed=true}
    for(const led of indicators){led.color.set('#bc3c36');led.emissive.set('#bc271f')}
    for(const leaf of swings){
      const t=1-T.MathUtils.smoothstep(distance(leaf.centerX,leaf.z,leaf.radius),2.5,6)
      leaf.root.rotation.y=leaf.angle*t
      const step=Math.round(t*6)
      if(steps.get(leaf.root)!==step){steps.set(leaf.root,step);changed=true}
      if(leaf.indicator&&t>.55){leaf.indicator.color.set('#49ca7d');leaf.indicator.emissive.set('#27b05b')}
    }
    return changed
  }
  return {update}
}
