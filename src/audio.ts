import bytes from '../assets/footsteps.wav'
import air from '../assets/campus-air.wav'
import leaves from '../assets/campus-leaves.wav'
import bank from './footstep-clips.json' with {type:'json'}
import {readShoeAtlas,soundProfile,TakeBag,type Group,type StepContact,type StepMode,type StepGroups} from './footstep-model.ts'
import {Canopy,bound,contactPoint,transfer,type Ear,type Ped,type Site} from './campus-acoustics.ts'
import {fieldPcm} from './ima-wave.ts'
import {surface} from './layout.ts'
const groups:StepGroups=bank.groups
type Scene='off'|'explore'|'tour'|'talk'
type Bed={s:AudioBufferSourceNode,g:GainNode,f:BiquadFilterNode,p?:StereoPannerNode,disconnect:()=>void}
export class Footsteps{
 private ctx?:AudioContext;private master?:GainNode;private atlas?:AudioBuffer;private field?:AudioBuffer[]
 private level=.55;private wind=.75;private mode:Scene='off';private pending=false;private failed=false
 private last=-1;private bed:Bed[]=[];private area:Canopy;private ear:Ear={x:0,y:1.6,z:0,rx:1,rz:0}
 private place={air:.025,leaf:0,cut:10400,pan:0}
 private active=new Set<()=>void>()
 private bags=Object.fromEntries(Object.keys(groups).map(k=>[k,new TakeBag()])) as Record<Group,TakeBag>
 constructor(roots:readonly Site[]=[]){this.area=new Canopy(roots)}
 get volume(){return this.level}
 set volume(v:number){this.level=Number.isFinite(v)?bound(v):0;if(this.ctx&&this.master)this.master.gain.setTargetAtTime(this.level,this.ctx.currentTime,.008);this.sync()}
 set ambience(v:number){this.wind=Number.isFinite(v)?bound(v):0;this.sync()}
 unlock(){
  const AC=window.AudioContext??(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext
  if(!AC||!this.level)return
  if(!this.ctx||this.ctx.state==='closed'){
   let c:AudioContext|undefined
   try{c=new AC();const {rate,samples}=readShoeAtlas(bytes);if(rate!==bank.sampleRate)throw Error('Shoe rate mismatch')
   this.atlas=c.createBuffer(1,samples.length,rate);this.atlas.copyToChannel(samples,0)
   this.master=c.createGain();this.master.gain.value=this.level;this.master.connect(c.destination)
   this.field=undefined;this.failed=false;this.ctx=c;c.addEventListener('statechange',()=>this.sync())}
   catch{if(c&&c.state!=='closed')void c.close().catch(()=>{});return}
  }
  if(this.ctx.state!=='running')void this.ctx.resume().catch(()=>{});this.sync()
 }
 scene(m:Scene){if(this.mode===m)return;this.mode=m;this.last=-1;this.sync()}
 sleep(){this.mode='off';this.stopShoes();this.stopBed(true);if(this.ctx?.state==='running')void this.ctx.suspend().catch(()=>{})}
 stopShoes(){for(const stop of this.active)stop();this.active.clear()}
 private stopBed(now=false){const c=this.ctx;if(!c)return;for(const v of this.bed){v.g.gain.cancelScheduledValues(c.currentTime)
 if(now){v.g.gain.setValueAtTime(0,c.currentTime);v.s.stop();v.disconnect()}else{v.g.gain.setTargetAtTime(0,c.currentTime,.018);v.s.stop(c.currentTime+.13)}}this.bed=[]}
 private sync(){
  const c=this.ctx,ok=c?.state==='running'&&this.level>0&&!document.hidden
  if(!ok||this.mode!=='explore')this.stopShoes()
  if(!c||!this.master)return
  if(!ok||!this.wind||this.mode==='off'){this.stopBed(!ok);return}
  if(this.failed)return
  if(!this.field){if(!this.pending){this.pending=true;setTimeout(()=>{this.pending=false
   if(this.mode==='off'||this.ctx!==c||c.state!=='running'||!this.wind||!this.level||document.hidden)return
   try{this.field=[air,leaves].map(raw=>{const {rate,samples}=fieldPcm(raw),b=c.createBuffer(1,samples.length,rate);b.copyToChannel(samples,0);return b});this.sync()}catch{this.failed=true}
  },0)}return}
  if(!this.bed.length){const main=this.master;this.bed=this.field.map((b,i)=>{
   const s=c.createBufferSource(),g=c.createGain(),f=c.createBiquadFilter(),p=i&&typeof c.createStereoPanner==='function'?c.createStereoPanner():undefined
   s.buffer=b;s.loop=true;g.gain.value=0;f.type='lowpass';f.Q.value=Math.SQRT1_2
   s.connect(f).connect(g);if(p)g.connect(p).connect(main);else g.connect(main)
   let disposed=false;const disconnect=()=>{if(disposed)return;disposed=true;s.disconnect();f.disconnect();g.disconnect();p?.disconnect()}
   s.onended=disconnect;s.start(0,Math.random()*b.duration);return {s,g,f,p,disconnect}
  })}
  this.mix()
 }
 private mix(){if(!this.ctx)return;const t=this.ctx.currentTime,k=this.wind*(this.mode==='talk'?.4:this.mode==='tour'?.65:1)
 this.bed.forEach((v,i)=>{v.g.gain.setTargetAtTime((i?this.place.leaf:this.place.air)*k,t,.32);v.f.frequency.setTargetAtTime(Math.min(this.ctx!.sampleRate*.46,this.place.cut),t,.26);v.p?.pan.setTargetAtTime(this.place.pan,t,.22)})}
 listen(p:Site,q:{x:number,y:number,z:number,w:number},feet:Site){
  if(!this.ctx||this.mode==='off'||!this.level)return
  const e=this.ear;e.x=p.x;e.y=p.y;e.z=p.z;e.rx=1-2*(q.y*q.y+q.z*q.z);e.rz=2*(q.x*q.z-q.y*q.w)
  const t=this.ctx.currentTime;if(!this.wind||t-this.last<.18)return;this.last=t;this.place=this.area.sample(e,feet);this.mix()
 }
 play(contact:StepContact,mode:StepMode,actor:Ped,self=true){
  const c=this.ctx;if(!c||c.state!=='running'||!this.level||!this.master||!this.atlas||this.mode!=='explore'||document.hidden)return
  const foot=contactPoint(actor,mode.speed,mode.crouching,contact==='land'),sp=transfer(this.ear,foot,self);if(sp.gain<.012)return
  const p=soundProfile(surface(foot.x,foot.z,actor.y),contact,mode,true),seq=groups[p.group],clip=seq[this.bags[p.group].next(seq.length)]
  if(this.active.size>=8)this.active.values().next().value?.()
  const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),pan=typeof c.createStereoPanner==='function'?c.createStereoPanner():undefined
  s.buffer=this.atlas;s.playbackRate.value=p.rate*(.985+Math.random()*.030);f.type='lowpass';f.Q.value=Math.SQRT1_2;f.frequency.value=Math.min(c.sampleRate*.45,p.cutoff*sp.cut)
  const trim=pan?Math.SQRT2/Math.sqrt(1+Math.abs(Math.sin(Math.PI*.5*sp.pan))):1
  g.gain.value=p.gain*sp.gain*(.95+.05*Math.random())*trim
  s.connect(f).connect(g);if(pan){pan.pan.value=sp.pan;g.connect(pan).connect(this.master)}else g.connect(this.master)
  let done=false;const clean=()=>{if(done)return;done=true;s.disconnect();f.disconnect();g.disconnect();pan?.disconnect();this.active.delete(stop)}
  const stop=()=>{if(!done){s.stop();clean()}};s.onended=clean
  this.active.add(stop);s.start(c.currentTime,clip.offset/bank.sampleRate,clip.length/bank.sampleRate)
 }
}
