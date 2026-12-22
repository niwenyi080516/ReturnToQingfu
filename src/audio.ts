import bytes from '../assets/footsteps.wav'
import bank from './footstep-clips.json' with {type:'json'}
import {readShoeAtlas,soundProfile,TakeBag,type StepContact,type StepMode,type StepGroups} from './footstep-model.ts'

const groups:StepGroups=bank.groups
export class Footsteps {
  private ctx?:AudioContext
  private atlas?:AudioBuffer
  private master?:GainNode
  private level=.55
  private bags={hard:new TakeBag(),grass:new TakeBag(),land:new TakeBag()}
  get volume(){return this.level}
  set volume(v:number){
    this.level=Number.isFinite(v)?Math.min(1,Math.max(0,v)):0
    if(this.master&&this.ctx)this.master.gain.setTargetAtTime(this.level,this.ctx.currentTime,.004)
  }
  unlock(){
    if(!window.AudioContext||!this.level)return
    if(!this.ctx){
      const c=new AudioContext()
      const {samples,rate}=readShoeAtlas(bytes)
      if(rate!==bank.sampleRate)throw Error('Footstep index rate mismatch')
      this.atlas=c.createBuffer(1,samples.length,rate)
      this.atlas.copyToChannel(samples,0)
      this.master=c.createGain();this.master.gain.value=this.level
      this.master.connect(c.destination);this.ctx=c
    }
    if(this.ctx.state!=='running')void this.ctx.resume().catch(()=>{})
  }
  play(surface:string,contact:StepContact,mode:StepMode){
    const c=this.ctx
    if(!c||c.state!=='running'||!this.level||!this.atlas||!this.master)return
    const p=soundProfile(surface,contact,mode,!!groups.land?.length)
    const clips=groups[p.group]!
    const clip=clips[this.bags[p.group].next(clips.length)]
    const src=c.createBufferSource(),lp=c.createBiquadFilter(),amp=c.createGain()
    src.buffer=this.atlas
    src.playbackRate.value=p.rate*(.985+.030*Math.random())
    lp.type='lowpass';lp.Q.value=Math.SQRT1_2
    lp.frequency.value=Math.min(c.sampleRate*.45,p.cutoff)
    amp.gain.value=p.gain*(.96+.08*Math.random())
    src.connect(lp).connect(amp).connect(this.master)
    src.onended=()=>{src.disconnect();lp.disconnect();amp.disconnect()}
    src.start(c.currentTime,clip.offset/bank.sampleRate,clip.length/bank.sampleRate)
  }
}
