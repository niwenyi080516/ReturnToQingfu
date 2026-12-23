// Grounded movement is driven by the same half-stride crossings as the animated
// soles. No metronome, scheduled loop or input-key timer to continue on air/walls.
export type StepContact='step'|'land'
type Feet={grounded:boolean, fly:unknown, seat:unknown, speed:number, stride:number, landed:boolean}
export function footContact(p:Feet,priorHalfStride:number):StepContact|undefined {
  if(!p.grounded || p.fly || p.seat)return
  if(p.landed)return 'land'
  if(p.speed>.08 && Math.floor(p.stride/Math.PI)>priorHalfStride)return 'step'
}

export type Clip={offset:number,length:number}
export type Group='hard'|'grass'|'land'|'grassLand'|'rubber'|'asphalt'|'hardRun'|'grassRun'
export type StepGroups=Record<Group,Clip[]>
export type StepMode={speed:number,crouching:boolean,impact:number}
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
export function soundProfile(surface:string,contact:StepContact,mode:StepMode,hasLand:boolean){
  const grass=surface==='草地',rubber=surface==='跑道',asphalt=surface==='柏油路'
  const run=clamp((mode.speed-2.75)/3.25),fast=mode.speed>=4.35&&!mode.crouching
  const group:Group=contact==='land'?(grass?'grassLand':rubber?'rubber':hasLand?'land':'hard'):
    grass?(fast?'grassRun':'grass'):rubber?'rubber':asphalt?'asphalt':fast?'hardRun':'hard'
  const strength=contact==='land'?.66+.17*clamp(mode.impact):mode.crouching?.26:
    (.43+.12*clamp(mode.speed/2.75)+.14*run)
  // Footfall mix trim (-6.02 dB); keep the saved volume and material balance intact.
  const gain=.5*strength*(grass?.85:rubber?.80:asphalt?.92:1)
  // Leave a texture's actual attack intact; never turn a shoe into bass/noise.
  const cutoff=(grass?11200:rubber?3550:asphalt?6200:11700)*(mode.crouching?.78:1)
  const rate=(contact==='land'?.97:mode.crouching?.965:1+.025*run)*(rubber?.98:1)
  return {group,gain,cutoff,rate}
}

// Each natural take plays once per bag; don't repeat across shuffle boundaries.
export class TakeBag{
  private bag:number[]=[]
  private last=-1
  next(n:number,rnd=Math.random){
    if(!Number.isInteger(n)||n<1)throw Error('Empty footfall set')
    if(!this.bag.length){
      this.bag=Array.from({length:n},(_,i)=>i)
      for(let i=n-1;i>0;i--){const j=Math.min(i,Math.floor(rnd()*(i+1)));[this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]]}
      if(n>1&&this.bag[n-1]===this.last)[this.bag[0],this.bag[n-1]]=[this.bag[n-1],this.bag[0]]
    }
    return this.last=this.bag.pop()!
  }
}

// Native PCM: offline, gesture-safe, and no decoder/sample-rate dependent cuts.
// One copy on initial unmute, zero allocations proportional to clip size on step.
export function readShoeAtlas(bytes:Uint8Array){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const tag=(i:number)=>String.fromCharCode(...bytes.subarray(i,i+4))
  if(tag(0)!=='RIFF'||tag(8)!=='WAVE')throw Error('Invalid campus shoe atlas')
  let rate=0, start=-1, size=0
  for(let i=12;i+8<=v.byteLength;){
    const len=v.getUint32(i+4,true),at=i+8
    if(len>v.byteLength-at)throw Error('Truncated campus shoe atlas')
    if(tag(i)==='fmt '){
      if(len<16||v.getUint16(at,true)!==1||v.getUint16(at+2,true)!==1||v.getUint16(at+14,true)!==16)throw Error('Expected mono PCM16')
      rate=v.getUint32(at+4,true)
    }else if(tag(i)==='data'){start=at;size=len}
    i=at+len+(len%2)
  }
  if(start<0||size<2||size%2||rate<8000||rate>96000)throw Error('Missing campus shoe data')
  const samples=new Float32Array(size/2)
  for(let i=0;i<samples.length;i++)samples[i]=v.getInt16(start+2*i,true)/32768
  return {samples,rate}
}
