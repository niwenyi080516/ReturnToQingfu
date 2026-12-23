// Preserve original triangle order, transparent ordering and the complete
// shadow/reflection scene. Conservative bounds permit only leading and
// trailing wholly invisible primitive spans to be skipped on the direct pass.
import * as T from 'three'
type Span={box:T.Box3,first:number,end:number}
export function indexSpans(g:T.BufferGeometry,tri=384):Span[]{
 const p=g.getAttribute('position'),cnt=g.index?.count??p.count
 if(cnt<tri*12||cnt%3||!(p instanceof T.BufferAttribute)||p.itemSize!==3||p.normalized)return []
 const spans=[],P=p.array,I=g.index?.array
 for(let first=0;first<cnt;first+=3*tri){const end=Math.min(cnt,first+3*tri);let a=Infinity,b=Infinity,c=Infinity,A=-Infinity,B=-Infinity,C=-Infinity
  for(let j=first;j<end;j++){const i=3*(I?I[j]:j),x=P[i],y=P[i+1],z=P[i+2];if(x<a)a=x;if(y<b)b=y;if(z<c)c=z;if(x>A)A=x;if(y>B)B=y;if(z>C)C=z}
  spans.push({box:new T.Box3(new T.Vector3(a,b,c),new T.Vector3(A,B,C)).expandByScalar(.65),first,end})
 }return spans
}
export class SolidCells{
 private cells:{mesh:T.Mesh,box:T.Box3,spans:Span[]}[]=[]
 private hidden:T.Mesh[]=[];private sliced:T.BufferGeometry[]=[]
 private frustum=new T.Frustum();private matrix=new T.Matrix4()
 trackInstance(mesh:T.InstancedMesh,box:T.Box3){this.cells.push({mesh,box,spans:[]})}
 track(mesh:T.Mesh){const g=mesh.geometry;if((g.index?.count??g.getAttribute('position').count)<192)return;g.computeBoundingBox();const m=mesh.material
  if(g.boundingBox)this.cells.push({mesh,box:g.boundingBox.clone().expandByScalar(.65),spans:!Array.isArray(m)&&!m.transparent&&m.depthWrite?indexSpans(g):[]})}
 begin(camera:T.Camera){this.end();camera.updateWorldMatrix(true,false);const f=this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,camera.reversedDepth)
  for(const {mesh,box,spans} of this.cells){if(!mesh.visible)continue;if(!f.intersectsBox(box)){this.hidden.push(mesh);mesh.visible=false;continue}
   if(!spans.length)continue;let a=0,z=spans.length-1;while(a<=z&&!f.intersectsBox(spans[a].box))a++
   if(a>z){this.hidden.push(mesh);mesh.visible=false;continue}while(z>a&&!f.intersectsBox(spans[z].box))z--
   if(a||z!==spans.length-1){mesh.geometry.setDrawRange(spans[a].first,spans[z].end-spans[a].first);this.sliced.push(mesh.geometry)}
  }}
 end(){for(const g of this.sliced)g.setDrawRange(0,Infinity);this.sliced.length=0;for(const m of this.hidden)m.visible=true;this.hidden.length=0}
}
