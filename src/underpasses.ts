import * as T from 'three'
import type { buildSiteworks } from './siteworks.ts'
import { axisAt, crossings, depth, flights, halfWidth, landing, mouth, portal, rise, run, soffit, steps, treads } from './crossings.ts'

// Use one cross-section for the surfaces, handrails and collision boundaries.
// Horizontal stations are measured on z so both portal joints are exactly flush.
export function buildUnderpasses({part, box, block, section, paint, grain}: Parameters<typeof buildSiteworks>[0]) {
  const width = 2*halfWidth, length = mouth-portal
  const metal = new T.MeshStandardMaterial({color:'#a4b4bd', metalness:.5, roughness:.31, emissive:'#282f35'})
  const stone = new T.MeshStandardMaterial({color:'#d2cbbd', bumpMap:grain, bumpScale:.008, emissive:'#413e38'})
  const tread = new T.MeshStandardMaterial({color:'#b9b6ac', bumpMap:grain, bumpScale:.012, emissive:'#49463f'})
  const light = new T.MeshStandardMaterial({color:'#fff9dc', emissive:'#fff1cb', emissiveIntensity:2.3, side:T.DoubleSide})
  const blue = '#263c51', gold = '#d6ac61'
  const canopy = new T.MeshStandardMaterial({color:'#9ebcca', transparent:true,opacity:.45,roughness:.21,depthWrite:false})
  const V = T.Vector3, up = new V(0,1,0)
  function rod(a:T.Vector3,b:T.Vector3,r=.037) {
    const v = b.clone().sub(a)
    const g = new T.CylinderGeometry(r,r,v.length()+.012,10)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,v.normalize()))
    part(g,metal,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2)
  }
  // Baked pools of light keep the passage readable with the outdoor shadow map,
  // without adding dynamic lights to the low-end WebGL renderer.
  function lining(draw:(ctx:CanvasRenderingContext2D)=>void, panels=1) {
    const map = paint(1024*panels,512,draw)
    map.wrapS = map.wrapT = T.RepeatWrapping
    return new T.MeshStandardMaterial({map,emissiveMap:map, emissive:0xffffff,
      emissiveIntensity:.56, side:T.DoubleSide,roughness:.76})
  }
  function joints(c:CanvasRenderingContext2D, cols:number, rows:number) {
    c.strokeStyle='rgba(39,51,55,.25)'
    c.lineWidth=1.6
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)
      c.strokeRect(i*1024/cols,j*512/rows,1024/cols,512/rows)
  }
  const floor = lining(c=>{
    const g=c.createLinearGradient(0,0,1024,0)
    for(const [i,v] of ['#665d53','#b1a89a','#d4cec1','#b1a89a','#665d53'].entries()) g.addColorStop(i/4,v)
    c.fillStyle=g
    c.fillRect(0,0,1024,512)
    for (const i of [60,922]) {
      c.fillStyle='#565d62'
      c.fillRect(i,0,42,512)
      c.fillStyle='#dfbc79'
      c.fillRect(i+6,0,6,512)
    }
    for(let i=0;i<4;i++){
      c.fillStyle='#c9a45b'
      c.fillRect(479+i*17,0,10,512)
      c.fillStyle='#edce8c'
      c.fillRect(479+i*17,0,3,512)
    }
    joints(c,8,4)
  })
  const ceiling=lining(c=>{
    c.fillStyle='#bbb7ad'
    c.fillRect(0,0,1024,512)
    joints(c,4,2)
    for(let i=0;i<16;i++) {
      c.fillStyle='#666862'
      c.fillRect(0,32*i,1024,3)
    }
  })
  for(const route of crossings) {
    const {x,accent,name} = route
    section(name+' · 地下连廊')
    const wall=lining(c=>{
      const span=c.canvas.width
      const g=c.createLinearGradient(0,0,0,512)
      for(const [i,v] of ['#fffae6','#f3e7d3','#e4ded2','#bdb5a8','#807a70'].entries())g.addColorStop(i/4,v)
      c.fillStyle=g
      c.fillRect(0,0,span,512)
      c.fillStyle='#dba758'
      c.beginPath()
      c.arc(span*.58,169,56,0,Math.PI*2)
      c.fill()
      for(let layer=0;layer<3;layer++){
        c.fillStyle=accent
        c.globalAlpha=[.28,.57,.94][layer]
        c.beginPath()
        c.moveTo(0,433)
        for(let i=0;i<=span;i+=4) {
          const a=i/1230*Math.PI*2
          c.lineTo(i,239+layer*47+27*Math.sin(a*.62)+39*Math.sin(2*a+layer)+13*Math.cos(a*5-layer)+6*Math.sin(a*13))
        }
        c.lineTo(span,433)
        c.fill()
      }
      c.globalAlpha=1
      c.fillStyle=gold
      c.fillRect(0,428,span,7)
      c.fillStyle='#465359'
      c.fillRect(0,435,span,77)
      if(route.motif==='星河') {
        for(let i=0;i<75;i++){
          const u=40+((i*171)%(span-80)),v=48+((i*81)%116)
          c.fillStyle='#bd9345'
          c.fillRect(u-1,v-7,2,14)
          c.fillRect(u-6,v-1,12,2)
        }
      } else {
        c.strokeStyle='#475655'
        c.lineWidth=3
        for(const [u,v] of [[865,130],[911,112],[949,100],[985,118],[1472,132],[1510,116],[1550,123],[2976,107],[3015,124],[3052,116]]) {
          c.beginPath()
          c.moveTo(u-16,v-7)
          c.quadraticCurveTo(u-5,v-6,u,v)
          c.quadraticCurveTo(u+6,v-10,u+16,v-10)
          c.stroke()
        }
      }
      for (let i=0;i<4;i++){
        joints(c,8,8)
        c.translate(1024,0)
      }
    },4)
    function strip(m:T.Material, a:number, y:number, b:number, h:number, repeat:number) {
      const g = new T.PlaneGeometry(1,1,1,58)
      const pos=g.getAttribute('position'), uv=g.getAttribute('uv')
      for(let i=0;i<=58;i++){
        const z=i*.5-portal, u=axisAt(route,z)
        pos.setXYZ(i*2,u+a,y,z)
        pos.setXYZ(i*2+1,u+b,h,z)
        if(y===h) {
          uv.setXY(i*2,0,repeat*i/58)
          uv.setXY(i*2+1,1,repeat*i/58)
        } else {
          uv.setXY(i*2,repeat*i/58,0)
          uv.setXY(i*2+1,repeat*i/58,1)
        }
      }
      g.computeVertexNormals()
      part(g,m,0,0,0)
    }
    strip(floor,-halfWidth,-depth,halfWidth,-depth,12)
    strip(ceiling,halfWidth,soffit,-halfWidth,soffit,12)
    block(x+route.bend/2,0,width+Math.abs(route.bend)+.5,portal*2,0,soffit)
    for(const side of [-1,1]) {
      const edge=side*halfWidth
      strip(wall,edge,-depth,edge,soffit,1)
      strip(light,edge-side*.22,soffit-.027,edge-side*.12,soffit-.027,1)
      for(let i=0;i<58;i++) {
        const z=i*.5-portal
        const a=axisAt(route,z)+edge,b=axisAt(route,z+.5)+edge
        block((a+b)/2+side*.075,z+.25,.25+Math.abs(b-a),.5,soffit,-depth-.2)
        rod(new V(a-side*.115,.91-depth,z),new V(b-side*.115,.91-depth,z+.5))
        if(i%3===0) rod(new V(a,.91-depth,z),new V(a-side*.115,.91-depth,z),.022)
      }
    }
    for(let i=-4;i<=4;i++){
      const z=i*3.3, u=axisAt(route,z)
      box(blue,u,soffit-.055,z,2.28,.11,.28)
      box(light,u,soffit-.117,z,2.14,.024,.2)
    }

    for(const s of [-1,1]) {
      section(name+(s<0?' · 北口':' · 南口'))
      const center=s*(mouth+portal)/2
      const end = s*(portal-.13)
      // A solid end parapet at the deck only. Leave clear headroom below it.
      box(stone,x,(1.05+soffit)/2,end,width+.56,1.05-soffit,.26,true)
      box(blue,x,1.09,end,width+.64,.08,.32)
      box(blue,x,soffit-.04,end,width,.08,.25)
      box(light,x,soffit-.09,end,width-.54,.026,.115)
      box(stone,x,-rise/2,s*(mouth+.05),width,rise,.1)
      // Flush landing strips, and a continuous marker at each change of flight.
      for(let row=0;row<3;row++) for(let col=-15;col<=15;col++)
        box(gold,x+col*.14,.009,s*(mouth+.26+row*.09),.086,.015,.056)
      for (const t of treads.filter(t=>t.flat)) {
        box(gold,x,t.y+.005,s*(mouth-t.start-t.length+.062),width-.19,.012,.092)
      }
      const direction=paint(1024,128,c=>{
        c.fillStyle=accent
        c.fillRect(0,0,1024,128)
        c.fillStyle='#ffefcd'
        c.textAlign='center'
        c.font='bold 66px "Microsoft YaHei",sans-serif'
        c.fillText(s<0?'↓    南区广场    ·    南区操场    ↓':'↓    北区广场    ·    体育馆    ↓',512,89)
      })
      part(new T.PlaneGeometry(4.12,.515).rotateY(s<0?Math.PI:0),
        new T.MeshBasicMaterial({map:direction}),x,.225,s*(portal+.004))
      for(const t of treads) {
        const z=s*(mouth-t.start-t.length/2)
        box(t.flat?stone:tread,x,t.y-.105,z,width,.21,t.length)
        if(!t.flat) {
          const lip=s*(mouth-t.start-t.length+.049)
          box(blue,x,t.y+.004,lip,width-.18,.009,.04)
          box(metal,x,t.y-.025,lip-s*.044,width-.18,.047,.014)
          if(t.start===0 || t.start+run>=length-.001)
            box(gold,x,t.y+.003,lip+s*.06,width-.18,.006,.055)
        }
      }
      for(const side of [-1,1]) {
        const edge=x+side*halfWidth, post=edge+side*.14, rail=edge-side*.115
        box(stone,post,(.25-depth)/2,center,.28,depth+.42,length,true)
        block(post,center,.45,length,1.2,-depth-.08)
        box(blue,post,.39,center,.36,.11,length+.1)
        for(let i=0;i<=24;i++)box(blue,post,.785,s*(mouth-i*length/24),.038,.72,.038)
        for (const h of [.56,1.15]) box(blue,post,h,center,.075,.073,length)
        for(let f=0;f<flights;f++) {
          const start=mouth-f*(steps*run+landing), end=start-steps*run
          const y=.91-f*steps*rise, low=y-steps*rise
          rod(new V(rail,y,s*start),new V(rail,low,s*end))
          if(f<flights-1)rod(new V(rail,low,s*end),new V(rail,low,s*(end-landing)))
          for(const d of [.18,.83]) {
            const z=s*(start-d*steps*run), h=y-d*steps*rise
            rod(new V(rail,h,z),new V(rail,h-.14,z),.021)
            rod(new V(rail,h-.14,z),new V(edge,h-.14,z),.021)
          }
        }
        // Slender posts and glazing leave the plaza visible from the landings.
        for(let i=0;i<=3;i++) {
          const z=s*(mouth-.09-i*(length-.18)/3)
          box(blue,post,1.68,z,.14,2.68,.15,true)
          box(metal,post,.48,z,.2,.17,.22)
        }
        box(blue,post,3,center,.19,.19,length+1)
        box(light,edge-side*.07,2.95,center,.063,.064,length+.4)
      }
      for(let i=0;i<=9;i++) {
        const z=s*(mouth+.44-i*(length+.88)/9)
        box(blue,x,3.09,z,width+1,.105,.09)
      }
      for(const side of [-1,1]) {
        box(canopy,x+side*1.43,3.167,center,2.86,.05,length+.96)
        box(blue,x+side*2.88,3.16,center,.09,.16,length+1)
      }
      box(blue,x,3.16,center,.09,.16,length+1)
      block(x,center,width+.98,length+1,3.2,3.03)
      const fascia=paint(1536,192,c=>{
        c.fillStyle=accent
        c.fillRect(0,0,1536,192)
        c.fillStyle=gold
        c.fillRect(0,180,1536,12)
        c.fillStyle='#fff9e7'
        c.font='bold 95px "Microsoft YaHei",sans-serif'
        c.fillText('↘  '+name,105,124)
        c.font='bold 70px "Microsoft YaHei",sans-serif'
        c.fillText(s<0?'通往南校区':'通往北校区',1015,119)
        c.fillRect(916,40,3,98)
      })
      box(blue,x,2.764,s*(mouth+.31),5.22,.66,.14,true)
      part(new T.PlaneGeometry(5.12,.64).rotateY(s<0?Math.PI:0),
        new T.MeshBasicMaterial({map:fascia}),x,2.764,s*(mouth+.389))
    }
  }
}
