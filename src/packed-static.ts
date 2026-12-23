import * as T from 'three'
// Native signed-short normal precision; untouched positions, UV seams, authored colors and rig.
export function packNormals(g:T.BufferGeometry){
 const a=g.getAttribute('normal');if(!(a instanceof T.BufferAttribute)||!(a.array instanceof Float32Array)||a.normalized||a.itemSize!==3||a.count<96)return 0
 const src=a.array;for(let i=0;i<src.length;i+=3){const x=src[i],y=src[i+1],z=src[i+2],d=x*x+y*y+z*z
  if(!(d>.9999&&d<1.0001&&Math.max(Math.abs(x),Math.abs(y),Math.abs(z))<1.00002))return 0}
 const packed=new Int16Array(src.length);for(let i=0;i<src.length;i++)packed[i]=Math.round(src[i]*32767)
 g.setAttribute('normal',new T.BufferAttribute(packed,3,true));return src.byteLength-packed.byteLength
}
