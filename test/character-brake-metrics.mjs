import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';import {resolve,join} from 'node:path'
const root=resolve(process.argv[2]||'.'),T=createRequire(join(root,'package.json'))('three')
const {Walker}=await import(pathToFileURL(join(root,'src/motion.ts')).href),{student}=await import(pathToFileURL(join(root,'src/student.ts')).href)
for(const run of [false,true]){let mean=0,high=0,raw=[]
 for(let k=0;k<18;k++){
  const a=student(new T.Scene()),p=new Walker([],[]);p.z=18
  const shoes=['leftAnkle','rightAnkle'].map(n=>a.root.getObjectByName(n));let contact=null,idx=0,delta=0,groundAnchor=null
  const pivs=[new T.Vector3(0,-.067,.072),new T.Vector3(0,-.067,-.172)]
  for(let i=0;i<212+k*3;i++){const go=i<150+k*3
    if(!go&&!contact){const pos=shoes.flatMap(o=>pivs.map(v=>o.localToWorld(v.clone())));idx=pos.reduce((best,v,j)=>v.y<pos[best].y?j:best,0);contact=pos[idx]}
    p.step(1/120,{right:0,forward:+go,low:false,run,up:false});a.pose(p,i/120,1/120,p.y)
    if(contact){const n=shoes[Math.floor(idx/2)].localToWorld(pivs[idx%2].clone());if(process.argv.includes('--grounded')){if(n.y<=.035){groundAnchor??=n.clone();delta=Math.max(Math.hypot(n.x-groundAnchor.x,n.z-groundAnchor.z),delta)}else groundAnchor=null}else delta=Math.max(Math.hypot(n.x-contact.x,n.z-contact.z),delta)}
  }
  raw.push(Math.round(1000*delta));mean+=delta;high=Math.max(high,delta)
 }
 console.log(run?'run':'walk','mean support drift mm',Math.round(1000*mean/18),'max mm',Math.round(1000*high),raw)
}
