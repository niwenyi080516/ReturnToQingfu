import { build } from 'esbuild'
import { kitPlugin } from './bundle.mjs'
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const program = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
  import * as T from 'three'
  import {inscriptionsReady} from './src/inscriptions.ts'
  import {loadCourt} from './src/court-kit.ts'
  import {prepareFlowering} from './src/field-orchard.ts'
  import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'
  import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
  import {campus} from './src/world.ts'
  import {westRise,entranceZ,southRearBeds,heritageGate,westLinks,spineRoad,yellowPaths,southPools,southCourt,southMouth,southFoot,diningHalls,dormEntrances,yardGrade} from './src/layout.ts'
  import {crossings, axisAt, depth, mouth, portal, treads, passageFloor} from './src/crossings.ts'
  import {Walker,landmarks} from './src/motion.ts'
  import {fieldLinks,flagCourt,fieldEdge,fieldRise,terrace,westGardens,campusRoads,onCampusRoad,crabapples,inBounds,fenceTrees} from './src/layout.ts'
  import {shrubLayout} from './src/landscape.ts'
  // The web foliage shader is unavailable in DCCs. Use linked, folded leaves
  // with the same sizes, centres, rotation and colours as the game.
  function exportShrubs(root) {
    const {sets,colors}=shrubLayout()
    const hedge=new T.Group(), trs=new T.Object3D()
    hedge.name='运动场与校园绿篱'
    root.add(hedge)
    const layout=[...sets.values()].flat()
    const positions=[], shades=[]
    let seed=34522
    const random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
    for(let k=0;k<82;k++){
      const a=k*2.39996, y=random()*1.45-.5, r=Math.sqrt(1-y*y)*(.54+random()*.37)
      const branch=new T.Vector3(r*Math.cos(a),y,r*Math.sin(a))
      for(let i=0;i<16;i++){
        const p=branch.clone().add(new T.Vector3(random()-.5,random()-.5,random()-.5).multiplyScalar(.36))
        const t=random()*6.283, size=.058+random()*.079
        const u=new T.Vector3(Math.cos(t),random()-.34,Math.sin(t)).multiplyScalar(size)
        const v=new T.Vector3(-Math.sin(t),0,Math.cos(t)).multiplyScalar(size*.55)
        const hue=.53+.47*random()+p.y*.44
        for(const side of [-1,1]){
          const tip=p.clone().addScaledVector(v,side)
          tip.y+=.028
          const l=p.clone().addScaledVector(u,side), b=p.clone().addScaledVector(u,-side)
          positions.push(...l.toArray(),...tip.toArray(),...b.toArray())
          for(const shade of [hue,hue*1.18,hue*.72])shades.push(shade,shade,shade)
        }
      }
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(shades,3))
    geometry.computeVertexNormals()
    for(const [i,color] of colors.entries()){
      const entries=layout.filter(row=>row[6]===i)
      if(!entries.length)continue
      const leaf=new T.MeshStandardMaterial({color,side:T.DoubleSide,vertexColors:true,roughness:.79})
      const bank=new T.InstancedMesh(geometry,leaf,entries.length)
      bank.name='绿篱叶簇'+i
      entries.forEach(([x,y,z,w,h,d,c,a],index)=>{
        trs.position.set(x,y,z)
        trs.scale.set(w,h,d)
        trs.rotation.y=a
        trs.updateMatrix()
        bank.setMatrixAt(index,trs.matrix)
      })
      hedge.add(bank)
    }
  }
  window.writeModel=async function(sceneOnly=false){
    await Promise.all([loadCourt(), inscriptionsReady]);await prepareFlowering()
    const scene=new T.Scene()
    const {blocks,seats}=campus(scene,true)
    const player=new Walker(blocks,seats)
    for(const site of landmarks){
      if(!player.restore({...site,y:yardGrade(site.x,site.z),pitch:0}))throw Error('Blocked landmark: '+site.name)
    }
    if(!sceneOnly){
    const tennis = landmarks.find(s=>s.name==='北区网球场')
    player.reset(tennis)
    for(let i=0;i<520;i++)player.step(1/120,{forward:1,right:0,run:true,up:false,low:false})
    if(player.z< -66.7||player.z> -66.55)throw Error('Tennis net collision at '+player.z)
    // Cross the shared road on both the central pedestrian axis (x = 0) and west campus gate (x = -204).
    const input={forward:1,right:0,run:true,up:false,low:false}
    for(const cx of [0,-204]){
      player.reset({x:cx,z:-34,heading:Math.PI})
      for(let i=0;i<1380;i++)player.step(1/120,input)
      if(player.z<33)throw Error('Crossing blocked at x='+cx+' z='+player.z)
    }
    console.log('All destinations and north-south crossings passed')
    // Full-map walkability routes across west dorms, sports fields, bleachers, gym forecourt, corridors, and rear yards.
    const routes=[
      {name:'North central arch',from:{x:0,z:-66,heading:0},steps:810,ok:p=>p.z<-101 && p.z>-102 && p.y===0},
      {name:'East pergolas',from:{x:71,z:-85,heading:0},steps:910,ok:p=>p.z< -129 && p.y===0},
      {name:'West access ramp',from:{x:-6.47,z:-109,heading:0},steps:310,ok:p=>p.z< -120.7 && Math.abs(p.y-1.02)<.01},
      ...[-1,1].flatMap(s=>[
        {name:'Water edge '+s,from:{x:s*22,z:-98,heading:0},steps:240,ok:p=>p.z< -102&&p.z> -102.6&&p.y===0},
        {name:'Water crossing '+s,from:{x:s*35,z:-98,heading:0},steps:300,ok:p=>p.z<-111&&p.y===0},
        {name:'Around statue '+s,from:{x:s*4.45,z:-91,heading:0},steps:410,ok:p=>p.z<-110&&p.y===0},
        {name:'Yellow path '+s,from:{x:s*17,z:-50,heading:s*Math.PI/2},steps:870,ok:p=>s*p.x>54&&p.y===0},
      ]),
      {name:'South statue planter',from:{x:0,z:103,heading:Math.PI},steps:280,ok:p=>p.z>109&&p.z<110},
      ...[-1,1].map(s=>({name:'South statue bypass '+s,from:{x:4.4*s,z:103,heading:Math.PI},steps:340,ok:p=>p.z>119&&p.y===0})),
      {name:'Jump approach',from:{x:-86.5,z:-49,heading:0},steps:1390,ok:p=>p.z<-116&&Math.abs(p.y-yardGrade(p.x,p.z))<.02},
      {name:'Training area to tennis',from:{x:-85,z:-57,heading:-Math.PI/2},steps:280,ok:p=>p.x<-97},
      {name:'South central arch',from:{x:0,z:68,heading:Math.PI},steps:770,ok:p=>p.z>104&&p.y===0},
      {name:'Gym forecourt to east road',from:{x:-186,z:-158.5,heading:Math.PI/2},steps:2400,ok:p=>p.x>-80&&p.y===0},
      {name:'South bleacher walk-up',from:{x:-187.2,z:150,heading:-Math.PI/2},steps:420,ok:p=>p.y===1&&p.x<-194&&p.x>-197},
      {name:'Flag dais walk-up',from:{x:-191,z:flagCourt.z,heading:-Math.PI/2},steps:185,ok:p=>Math.abs(p.y-.64)<.001&&Math.abs(p.x-flagCourt.x-1)<.08},
      {name:'Behind the flagpole',from:{x:-191,z:flagCourt.z+2,heading:-Math.PI/2},steps:210,ok:p=>p.x < -200 && p.y===0},
      {name:'North fence',from:{x:-56,z:-12.6,heading:Math.PI},steps:150,ok:p=>p.z < -10 && p.z > -10.5},
      {name:'South fence',from:{x:-56,z:12.6,heading:0},steps:150,ok:p=>p.z > 10 && p.z < 10.5},
      {name:'North rear yard east-west',from:{x:-78,z:-157,heading:Math.PI/2},steps:3200,ok:p=>p.x>70&&p.y===0},
      {name:'South rear yard east-west',from:{x:-78,z:157,heading:Math.PI/2},steps:3260,ok:p=>p.x>77&&p.y===yardGrade(p.x,p.z)},
      {name:'West spine full north-south',from:{x:-204,z:-230,heading:Math.PI},steps:9600,ok:p=>p.z>220&&p.y===0},
      {name:'West dorm courtyard entry',from:{x:-204,z:119,heading:-Math.PI/2},steps:1200,ok:p=>p.x<-248&&p.x>-254},
      {name:'Gym entrance step-up',from:{x:-138,z:-158.5,heading:0},steps:360,ok:p=>Math.abs(p.y-0.32)<0.01&&p.z<-161.2},
    ]
    // Sweep every carriageway in both directions, including the entrances at each end.
    for(const [i,road] of campusRoads.entries()) {
      const {l,r,n,s}=road
      const horizontal=r-l>s-n
      for(const dir of [-1,1]) for(const offset of [-1.5,0,1.5]) {
        const start=horizontal?l:n,end=horizontal?r:s
        const from=(dir>0?start:end)+dir*0.5
        routes.push({name:'Campus road '+[i,dir,offset],
          from:horizontal?{x:from,z:(n+s)/2+offset,heading:dir*Math.PI/2}
                         :{x:(l+r)/2+offset,z:from,heading:dir>0?Math.PI:0},
          steps:Math.ceil(20*(end-start)),check:p=>{if(Math.abs(p.y-yardGrade(p.x,p.z))>.001)throw Error('Raised road '+i+' '+p.x+' '+p.z)},
          ok:p=>Math.abs((horizontal?p.x:p.z)-(dir>0?end:start))<0.75})
      }
    }
    for(const g of westGardens) routes.push({name:'Crabapple door '+g.walk,
      from:{x:-273,z:g.walk,heading:Math.PI/2},steps:945,ok:p=>p.x>g.r-1 && p.x<g.r})
    routes.push({name:'Terrace ascent',from:{x:-215.3,z:-18.31,heading:-Math.PI/2},
      steps:950,ok:p=>p.x<-261&&p.y===terrace.height})
    routes.push({name:'Terrace descent',from:{x:-260,z:-18.31,heading:Math.PI/2},
      steps:908,ok:p=>p.x>-216&&p.y===0})
    routes.push({name:'Gym to elevated track',from:{x:-138,z:-161.5,heading:Math.PI},
      steps:121,ok:p=>p.y===fieldRise&&p.z>-156.5})
    for (const link of fieldLinks) for (const dir of [-1,1]) for (const offset of [-1.95,0,1.95]) {
      const x=dir<0 ? spineRoad.x+2 : fieldEdge-1, z=link.z+offset
      const levels=new Set()
      routes.push({name:link.name+' '+dir+' '+offset,from:{x,z,heading:dir*Math.PI/2},steps:440,
        check:p=>{
          if(!p.grounded || p.crouch)throw Error('Broken stair surface '+p.x+' '+p.z)
          levels.add(Math.round(p.y*1000))
        },
        ok:p=>dir*(p.x-x)>21 && levels.size >= link.steps+1 && Math.abs(p.y-yardGrade(p.x,z))<.001})
    }
    for(const offset of [-4.53,0,4.53,-6.38,-2.55,2.55,6.38]){
      const open = offset===0 || Math.abs(offset)===4.53
      routes.push({name:'Heritage gate '+offset,from:{x:heritageGate.x+10,z:heritageGate.z+offset,heading:-Math.PI/2},
        steps:360,ok:p=>p.y===0 && (open ? p.x<heritageGate.x-6 : p.x>heritageGate.x && p.x<heritageGate.x+3)})
    }
    for(const sign of [-1,1]) for(const link of westLinks){
      const z=sign*link.door
      for (const dir of [-1,1]) {
        routes.push({name:'Closed west door '+z+' '+dir,from:{x:link.x-dir*9,z,heading:dir*Math.PI/2},
          steps:370,ok:p=>Math.abs(p.y-.096)<.001 && Math.abs(dir*(link.x-p.x)-link.w/2-.705)<.08})
        routes.push({name:'West wall '+z+' '+dir,from:{x:link.x-dir*9,z:z+4,heading:dir*Math.PI/2},
          steps:240,ok:p=>dir*(p.x-link.x)<-2})
      }
    }
    for(const x of [spineRoad.x,79])for(const dir of [-1,1]){
      routes.push({name:'South side slope '+x+' '+dir,from:{x,z:dir>0?96:141,heading:dir>0?Math.PI:0},
        steps:922,check:p=>{if(!p.grounded||Math.abs(p.y-yardGrade(x,p.z))>.001)throw Error('Slope mismatch '+x+' '+p.z)},
        ok:p=>dir>0?p.z>140:p.z<97})
    }
    for(const {bridge,x,z} of southPools){
      routes.push({name:'South bridge '+x,from:{x:bridge,z:z-6,heading:Math.PI},steps:260,
        ok:p=>p.z>z+6&&p.y===0})
      routes.push({name:'South basin '+x,from:{x,z:z-6,heading:Math.PI},steps:180,
        ok:p=>p.z<z-2.4&&p.z>z-3&&p.y===0})
    }
    for(const sign of [-1,1])routes.push({name:'Clear dorm lane '+sign,
      from:{x:-9.5,z:sign*161,heading:sign>0?Math.PI:0},steps:1330,ok:p=>sign*p.z>225})
    for(const x of [-9,9])routes.push({name:'Level front passage '+x,
      from:{x,z:72,heading:Math.PI},steps:720,check:p=>{if(p.y!==0)throw Error('Uneven arch '+p.z)},ok:p=>p.z>106})
    for(const {x,z,angle,length} of yellowPaths.filter(path=>path.z>0)){
      const dx=Math.cos(angle), dz=-Math.sin(angle)
      for(const dir of [-1,1]){
        const half=length/2-.6
        routes.push({name:'South yellow path '+x+' '+angle+' '+dir,
          from:{x:x-dir*half*dx,z:z-dir*half*dz,y:0,heading:Math.atan2(dir*dx,-dir*dz)},
          steps:Math.ceil(half*2*120/6)+15,
          ok:p=>Math.hypot(p.x-(x+dir*half*dx),p.z-(z+dir*half*dz))<2 && p.y===0})
      }
    }
    for (const dir of [-1,1]) {
      routes.push({name:'South open forecourt '+dir,from:{x:-58*dir,z:33.5,y:0,heading:dir*Math.PI/2},
        steps:2400,ok:p=>dir*p.x>57 && p.y===0})
    }
    // Test both directions at the former doors and on the bridge centreline.
    // A second, independent ray check catches leftover glass or facade geometry.
    scene.updateMatrixWorld(true)
    const entrances = ['北区正门','南区正门'].map(name => {
      const gate = scene.getObjectByName(name)
      const track = gate.getObjectByName(name+'伸缩栏')
      const pos = track.getWorldPosition(new T.Vector3())
      if (Math.abs(pos.z - entranceZ(name.startsWith('北')?-1:1,-19.48)) > .01)
        throw Error('Incorrect gate track '+name)
      return new T.Box3().setFromObject(gate).getSize(new T.Vector3())
    })
    if (entrances[0].distanceTo(entrances[1]) > .01) throw Error('Gate dimensions differ')
    for (const dir of [-1,1]) {
      for (const x of [-4.5, 4.5]) routes.push({
        name:'Main gate crossing '+[dir,x], from:{x,z:-dir*30,heading:dir>0?Math.PI:0},
        steps:1220, ok:p=>dir*p.z>29 && p.y===0})
      routes.push({name:'East-west beside the rear beds '+dir,
        from:{x:dir*-66,z:155.8,heading:dir*Math.PI/2,y:-southCourt.height},
        steps:2680,ok:p=>dir*p.x>65 && p.y===-southCourt.height})
    }
    const wells=[]
    for(const name of ['石材树池与透水箅','草地树池与覆盖土']) {
      const mesh=scene.getObjectByName(name)
      for(let j=0;j<mesh.count;j++){
        const matrix=new T.Matrix4()
        mesh.getMatrixAt(j,matrix)
        const p=new T.Vector3().setFromMatrixPosition(matrix)
        if(onCampusRoad(p.x,p.z,.81))throw Error('Tree well in traffic lane '+p.toArray())
        if(wells.some(q=>Math.abs(p.x-q.x)<1.54 && Math.abs(p.z-q.z)<1.54))throw Error('Overlapping wells '+p.toArray())
        wells.push(p)
      }
    }
    for(const {x,z} of [...crabapples,...fenceTrees]) if(!wells.some(p=>Math.hypot(p.x-x,p.z-z)<.01))throw Error('Missing tree well at '+[x,z])
    for(const bed of southRearBeds) {
      const trees=wells.filter(p=>Math.abs(p.x-bed.x)<bed.w/2 && Math.abs(p.z-bed.z)<bed.d/2)
      if(!trees.length || trees.some(p=>Math.abs(p.y+southCourt.height-.07)>.001))
        throw Error('Incorrect rear planting '+JSON.stringify(bed))
    }
    console.log('Tree wells',wells.length,'playable',wells.filter(p=>inBounds(p.x,p.z)).length)
    const walkableMeshes=[]
    scene.traverse(o=>{if(o.isMesh)walkableMeshes.push(o)})
    for(const c of crossings) {
      const x=c.x+c.bend/2
      const probe=(u,z,from,expected)=>{
        const ray=new T.Raycaster(new T.Vector3(u,from,z),new T.Vector3(0,-1,0))
        const hit=ray.intersectObjects(walkableMeshes,false)[0]
        if(!hit||Math.abs(hit.point.y-expected)>.012)
          throw Error(c.name+' floor at '+[u,z]+' expected '+expected+' saw '+hit?.point.y+' on '+hit?.object.parent.name)
      }
      for(const s of [-1,1]){
        for(const t of treads)probe(c.x,s*(mouth-t.start-t.length/2),1.8,t.y)
        const levels=new Set()
        player.reset({x,z:-s*(mouth+2.45),heading:s>0?Math.PI:0})
        for(let i=0;i<1140;i++){
          player.step(1/120,input)
          const floor=passageFloor(player.x,player.z,player.y)??0
          if(Math.abs(player.y-floor)>.001||!player.grounded||player.crouch)
            throw Error('Passage obstruction '+[c.name,player.z,player.y,floor])
          levels.add(Math.round(player.y*100))
        }
        if(player.z*s<mouth+1||levels.size!==25)throw Error(c.name+' incomplete crossing '+[player.z,levels.size])
      }
      for(let z=-portal+.1;z<portal;z+=2.4)probe(axisAt(c,z),z,-1,-depth)
      for(const y of [0,-depth])if(!player.restore({x,y,z:0,pitch:0,heading:0}))
        throw Error(c.name+' restore failed y='+y)
    }
    console.log('Both underpasses: all treads, four crossings, curved floors and surface/underground saves passed')
    for(const link of westLinks)for(const s of [-1,1])for(const side of [-1,1]){
      const face=link.x+side*link.w/2, z=s*link.door
      const ray=new T.Raycaster(new T.Vector3(face+4*side,(s>0?westRise:0)+1.56,z+.55),new T.Vector3(-side,0,0),0,4)
      const hit=ray.intersectObjects(walkableMeshes,false)[0]
      if(!hit||Math.abs(hit.distance-(4-.322))>.02)throw Error('Missing closed west door '+z+' '+side)
    }
    for(const {x,z,dx,dz} of dormEntrances){
      const y=yardGrade(x,z), label='Dorm door '+x+','+z
      const ray=new T.Raycaster(new T.Vector3(x+4*dx-.55*dz,y+1.56,z+4*dz+.55*dx),
        new T.Vector3(-dx,0,-dz),0,4)
      const hit=ray.intersectObjects(walkableMeshes,false)[0]
      if(!hit||Math.abs(hit.distance-(4-.322))>.02)throw Error(label+' missing glazing')
      routes.push({name:label,from:{x:x+4*dx,z:z+4*dz,y,heading:Math.atan2(-dx,dz)},steps:110,
        ok:p=>Math.abs(Math.hypot(p.x-x,p.z-z)-.705)<.08&&Math.abs(p.y-y-.096)<.001})
    }
    for(const h of diningHalls){
      const y=yardGrade(h.x,h.z),z=h.z,door=h.x-h.w/2,counter=h.x+h.w/2-7
      const ray=new T.Raycaster(new T.Vector3(-65,y+1.6,z),new T.Vector3(1,0,0),0,counter+64)
      if(ray.intersectObjects(walkableMeshes,false).length)throw Error('Blocked dining aisle '+h.name)
      const check=p=>{if(Math.abs(p.y-y)>.001 || p.crouch)throw Error('Invalid grade '+h.name)}
      routes.push({name:h.name+' approach and serve',from:{x:-65,y,z,heading:Math.PI/2},steps:2700,
        check,ok:p=>p.x>counter-1 && p.x<counter-.5})
      routes.push({name:h.name+' exit',from:{x:counter-2,y,z,heading:-Math.PI/2},steps:2500,
        check,ok:p=>p.x<-60})
      for(const dz of [-h.approachHalf,h.approachHalf])routes.push({name:h.name+' paved lane '+dz,
        from:{x:-64,y,z:h.approachZ+dz,heading:Math.PI/2},steps:1130,check,ok:p=>p.x>-10})
      // Walk up to both recessed windows and across the newly exposed forecourt.
      for(const side of [-1,1]){
        const lane=z+side*(h.d/2-2)
        const sightline=new T.Raycaster(new T.Vector3(door-13,y+1.6,lane),new T.Vector3(1,0,0),0,14)
        const hit=sightline.intersectObjects(walkableMeshes,false)[0]
        if(!hit||Math.abs(hit.point.x-door)>.4)throw Error('Incorrect dining frontage '+h.name)
        routes.push({name:h.name+' front '+side,from:{x:door-13,y,z:lane,heading:Math.PI/2},steps:310,
          check,ok:p=>p.x>door-.55&&p.x<door-.33})
        const span=Math.min(7,h.d/2-1.5)
        routes.push({name:h.name+' forecourt '+side,from:{x:door-9.8,y,z:z-span*side,heading:side>0?Math.PI:0},
          steps:Math.ceil(span*40)+8,check,ok:p=>(p.z-z)*side>span-.2})
      }
      const seatZ=z+h.d*(h.d<17?.22:.155)
      if(!player.restore({x:door+4,y,z:seatZ,pitch:0,heading:Math.PI/2}))throw Error('Blocked table approach')
      player.interact()
      if(!player.seat||player.y!==y)throw Error('Meal seat unavailable '+h.name)
      player.interact()
    }
    for(const side of [-1,1]){
      for(const area of [-1,1]){
        const north=area<0
        const near=north?-113:119,far=north?-143:153
        const grade=0
        // A lateral ray must hit each closed door before the structural wall.
        const axis=side*(north?128/30*8:33.25)
        const wall=north?128/30:2.95,doorZ=north?-124.85:southMouth-2.35
        for(const dir of [-1,1]){
          const label='Side door at '+axis+' facing '+dir
          const ray=new T.Raycaster(new T.Vector3(axis,grade+1.56,doorZ+.55),new T.Vector3(dir,0,0),0,wall)
          const hit=ray.intersectObjects(walkableMeshes,false)[0]
          if(!hit || Math.abs(hit.distance-(wall-.322))>.02)throw Error(label+' missing glazing')
          routes.push({name:label,from:{x:axis,z:doorZ,y:grade,heading:dir*Math.PI/2},
            steps:130,ok:p=>Math.abs(dir*(p.x-axis)-(wall-.705))<.08&&Math.abs(p.y-grade)<.001})
        }
        for(const distance of north?[31,35,37]:[31.65,33.25,34.85]){
          const x=side*distance
          for(const dir of [area,-area]){
            const z=dir===area?near:far
            const end=dir===area?far:near
            const label='Passage x='+x+' z='+z+' to '+end
            const ray=new T.Raycaster(new T.Vector3(x,grade+1.6,z),new T.Vector3(0,0,dir),0,Math.abs(end-z))
            const hit=ray.intersectObjects(walkableMeshes,false)[0]
            if(hit)throw Error(label+' still has a wall at '+hit.point.z+' in '+hit.object.parent.name)
            routes.push({name:label,from:{x,z,y:yardGrade(x,z),heading:dir<0?0:Math.PI},
              steps:Math.ceil(Math.abs(end-z)*120/6)+12,
              check:p=>{
                const expected=north ? 0 : -southCourt.height*Math.min(1,Math.max(0,(p.z-southMouth)/(southFoot-southMouth)))
                const stairs=!north && p.z>southMouth && p.z<southFoot+.32
                if(p.crouch || Math.abs(p.y-expected)>(stairs ? .30 : .001))throw Error(label+' wrong clearance/grade '+p.z+' '+p.y)
              },
              ok:p=>dir*(p.z-end)>-.35&&Math.abs(p.y-yardGrade(x,end))<.001})
          }
        }
      }
      routes.push({name:'Window below north gable '+side,from:{x:side*15.6,z:-109,heading:0},
        steps:165,ok:p=>Math.abs(p.z+113)<.12&&p.y===0})
      routes.push({name:'Window below south gable '+side,from:{x:side*15.6,z:117,heading:Math.PI},
        steps:180,ok:p=>Math.abs(p.z-121.47)<.15&&p.y===0})
      routes.push({name:'South wall '+side,from:{x:side*6.7,z:126,heading:Math.PI},
        steps:255,ok:p=>Math.abs(p.z-128.47)<.15&&p.y===0})
    }
    for(const r of routes){
      if(r.from.y!==undefined) {
        if(!player.restore({...r.from,pitch:0}))throw Error('Blocked start: '+r.name)
      } else player.reset(r.from)
      for(let i=0;i<r.steps;i++){
        player.step(1/120,input)
        r.check?.(player)
      }
      if(!r.ok(player))throw Error('Route failed: '+r.name+' ended at '+JSON.stringify({x:player.x,y:player.y,z:player.z}))
    }
    console.log('Full-map walkability and collision routes passed ('+routes.length+' routes)')
    for(const s of [-1,1]){
      player.reset({x:0,z:s<0?-110:118,heading:s<0?0:Math.PI})
      for(let i=0;i<600;i++)player.step(1/120,input)
      if(Math.abs(player.y-yardGrade(0,s*110)-1.02)>.001||Math.abs(Math.abs(player.z)-(s<0?121.6:southCourt.back-.88))>.14)throw Error('Invalid stair or door '+player.y+' '+player.z)
    }
    console.log('Both staircases and doors passed')
    }else if(blocks.length!==3489 || seats.length!==169){throw Error('Unexpected v1.21 placement inventory')}
    const root=new T.Group()
    root.name='庆附 · 双校区外景'
    exportShrubs(root)
    for(const obj of scene.children.slice()){
      if(obj.isGroup||obj.name)root.add(obj)
    }
    const materials=new Map()
    root.traverse(o=>{
      if(!o.isMesh)return
      const m=o.material
      if(materials.has(m)){
        o.material=materials.get(m)
        return
      }
      o.material=new T.MeshStandardMaterial({
        name:m.name,
        emissive:m.emissive??0,
        emissiveMap:m.emissiveMap??null,
        emissiveIntensity:m.emissiveIntensity??1,
        normalMap:m.normalMap??null,
        normalScale:m.normalScale??new T.Vector2(1,1),
        map:m.map,
        vertexColors:m.vertexColors,
        color:m.color,
        side:m.side,
        roughness:m.roughness??.85,
        roughnessMap:m.roughnessMap??null,
        metalnessMap:m.metalnessMap??null,
        alphaTest:m.alphaTest,
        opacity:m.opacity,
        metalness:m.metalness??0,
        transparent:m.transparent,
      })
      materials.set(m,o.material)
    })
    const out=await new GLTFExporter().parseAsync(root,{binary:true,onlyVisible:true})
    const reloaded=await new GLTFLoader().parseAsync(out,'')
    const size=new T.Box3().setFromObject(reloaded.scene).getSize(new T.Vector3())
    if(!(size.x>400&&size.z>480&&size.y>20))throw Error('Model check failed')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([out],{type:'model/gltf-binary'}))
    a.download='campus.glb'
    document.body.append(a)
    a.click()
    return {size:size.toArray(),groups:root.children.length}
  }
  `,
  },
  plugins: [kitPlugin],
  bundle: true,
  write: false,
  format: 'iife',
})
const browser = await chromium.launch(process.env.QINGFU_CHROMIUM?{executablePath:process.env.QINGFU_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']}: {channel:'chrome'})
try {
  const page = await browser.newPage();page.setDefaultTimeout(200000)
  page.on('console', (m) => console.log(m.text().slice(0, 140)))
  await page.addScriptTag({ content: program.outputFiles[0].text })
  const [stats, download] = await Promise.all([
    page.evaluate(sceneOnly => window.writeModel(sceneOnly),process.argv.includes('--scene-only')),
    page.waitForEvent('download'),
  ])
  console.log(stats)
  await download.saveAs('dist/campus.glb')
  const bytes = readFileSync('dist/campus.glb')
  assert.equal(bytes.readUInt32LE(8), bytes.length)
  const json = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)))
  if(process.argv.includes('--scene-only')){
    for(const name of ['北区运动场','南区运动场','南梁古树','北区正门','南区正门','体育馆'])assert(json.nodes.some(n=>n.name===name),name)
    assert(json.meshes.length>1000 && json.images.length>30,'incomplete campus geometry or textures')
    assert(json.materials.some(m=>m.normalTexture),'missing normal-mapped materials')
    assert(!json.nodes.some(n=>n.name==='北区操场看台'),'former north stand must not be present')
  }else{
  for (const name of [
    '校园绿岛',
    '南区红色雕塑',
    '北区校训石',
    '北区铜钟',
    '北区网球场',
    '南梁古树',
    '北区连廊',
    '南区连廊',
    '南区运动场',
    '北区运动场',
    '体育馆',
    '北区正门', '南区断臂维纳斯', '北区田径器械区',
    '南区正门',
    '北区升旗台','五星红旗','南区后院石阶','南区广场石阶',
    '双校区铁艺围栏','铁栅立柱与横档','铸铁环饰与铜箍','红蔷薇花枝1',
    '运动场与校园绿篱',
    '南区操场看台',
    '东侧弧形楼远景',
    '北区东侧花架','北区孔子像','北区双水院','北区黄砖林荫路','南区黄砖路','北区门厅与坡道',
    '北区附中老校门',
    '北区西楼连廊',
    '西楼海棠庭院','临街教学楼台地','体育馆花境与北场路缘','西楼环路与临街树带',
    '西府海棠花枝1','石材树池与透水箅','草地树池与覆盖土',
    '南区西楼连廊',
    '北区穿楼通道','南区穿楼通道','南区教学楼中庭','南区双水院',
    '北区西便门',
    '南区西便门',
  ]) {
    assert(
      json.nodes.some((n) => n.name === name),
      name,
    )
  }
  assert(
    json.materials.some((m) => m.pbrMetallicRoughness?.metallicRoughnessTexture),
    'PBR facade maps',
  )
  assert(
    json.meshes.some((m) => m.primitives.some((p) => p.attributes.COLOR_0 !== undefined)),
    'Flower vertex colours',
  )
  assert(json.materials.some(m=>m.normalTexture && m.name==='Fangshan'), 'Blender statue normal map')
  const cast=json.nodes.find(n=>n.name==='Venus_KAS434')
  assert(cast && json.accessors[json.meshes[cast.mesh].primitives[0].indices].count===58000*3, 'High-detail Venus export')
  assert(json.nodes.some(n=>n.name?.startsWith('Bridge_')), 'Blender bridge')
  for (const [prefix,expected] of Object.entries({
    Bicycle_Wheelsets:16, Bench_Cast_iron:25, Lamp_Opal:56, Door_Storefront:14,
    Sedan_Body:5, Quad_Reveals:1709, West_Reveals:1661
  })) {
    const copies=json.nodes.filter(n=>n.name?.startsWith(prefix)).reduce((count,node)=>{
      const id=node.extensions?.EXT_mesh_gpu_instancing?.attributes.TRANSLATION
      return count+(id===undefined ? 1 : json.accessors[id].count)
    },0)
    assert.equal(copies,expected,prefix)
  }
  assert(!json.nodes.some(n=>n.name==='北区操场看台'), 'Remove former north stand')
  }
  console.log(json.meshes.length + ' meshes, ' + json.images.length + ' textures, ' + bytes.length + ' bytes')
} finally {
  await browser.close()
}
