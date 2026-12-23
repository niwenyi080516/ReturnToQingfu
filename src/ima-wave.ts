// The public IMA ADPCM WAVE layout. Decode at the original 16kHz without
// resampling or duplicating a buffer for every tree; no browser codec required.
const table=[7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767]
export function fieldPcm(b:Uint8Array){
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength),tag=(i:number)=>String.fromCharCode(...b.subarray(i,i+4))
 if(tag(0)!=='RIFF'||tag(8)!=='WAVE')throw Error('Invalid field RIFF')
 let rate=0,frame=0,block=0,at=0,size=0
 for(let k=12;k+8<=b.length;){const n=v.getUint32(k+4,true),j=k+8;if(j+n>b.length)throw Error('Truncated field WAVE')
 if(tag(k)==='fmt '){if(n<20||v.getUint16(j,true)!==17||v.getUint16(j+2,true)!==1)throw Error('Expected mono IMA')
 rate=v.getUint32(j+4,true);block=v.getUint16(j+12,true)}
 if(tag(k)==='fact'&&n>=4)frame=v.getUint32(j,true)
 if(tag(k)==='data'){at=j;size=n}k=j+n+(n%2)}
 if(rate!==16000||block<=4||!at||!frame||frame>Math.floor(size/block)*(1+2*(block-4)))throw Error('Invalid field dimensions')
 const out=new Float32Array(frame);let i=0
 for(let p=at;p+block<=at+size&&i<frame;p+=block){let a=v.getInt16(p,true),idx=b[p+2];if(idx>88)throw Error('Invalid predictor');out[i++]=a/32768
 for(let k=p+4;k<p+block;k++){for(let shift=0;shift<=4&&i<frame;shift+=4){const h=(b[k]>>shift)&15,s=table[idx],delta=((2*(h&7)+1)*s)>>3
 a=Math.max(-32768,Math.min(32767,a+((h&8)?-delta:delta)));idx=Math.max(0,Math.min(88,idx+[-1,-1,-1,-1,2,4,6,8][h&7]));out[i++]=a/32768}}}
 return {rate,samples:out}
}
