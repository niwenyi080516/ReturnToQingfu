"""Blender reference rays for the campus glass broad phase and low-frequency
ground-return model. Compare actual intersections against untouched geometry,
not against the generator arrays or screenshots. No FPS/photometric claim."""
from pathlib import Path
import math,json,zlib,random,sys
import numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
P=Path(__file__).resolve().parents[1]
def image(name):
 p=P/'assets'/name;b=p.read_bytes();q=8;pay=[]
 while q<len(b):
  n=int.from_bytes(b[q:q+4],'big')
  if b[q+4:q+8]==b'IDAT':pay.append(b[q+8:q+8+n])
  q+=12+n
 w=int.from_bytes(b[16:20],'big');h=int.from_bytes(b[20:24],'big')
 rows=np.frombuffer(zlib.decompress(b''.join(pay)),np.uint8).reshape(h,4*w+1)
 a=rows[:,1:].reshape(h,w,4);return np.cumsum(a,axis=1,dtype=np.uint8) if rows[0,0]==1 else a
I=image('campus-optics.png');C=np.array(json.loads((P/'art/skylight-proxies.json').read_text())['solids']);K=len(C)
Q=[]
for k in range(2):
 b=(I[256+2*k,:K,:3].astype(float)*256+I[257+2*k,:K,:3])/65535
 Q.append(np.array([-326.,-8.,-288.])+b*np.array([576.,48.,576.]))
bpy.ops.wm.open_mainfile(filepath=str(P/'assets/SkyTransport.blend'));dg=bpy.context.evaluated_depsgraph_get()
def bv(pre):return BVHTree.FromObject(next(o for o in bpy.context.scene.objects if o.name.startswith(pre)),dg)
walls=bv('Static building massing');trees=bv('Porous broadleaf crowns')
def vec(p):return Vector((p[0],-p[2],p[1]))
def dda(p,d):
 grid=(p[[0,2]]+[326,288])/16.;c=np.floor(grid).astype(int);step=np.sign(d[[0,2]]).astype(int)
 inv=1./np.where(np.abs(d)<1e-7,1e-7,d);tt=(c+(d[[0,2]]>=0)-grid)*16*inv[[0,2]]
 delta=abs(16*inv[[0,2]]);t0=0.
 for _ in range(11):
  if np.min(c)<0 or np.max(c)>=36:return None
  t=min(tt[0],tt[1],96);nearest=t+.016
  x,z=c;ids=np.concatenate([I[264+z,36*b+x,:3] for b in range(3)]);ids=ids[ids>0].astype(int)-1;hit=False
  for k in ids:
   a=(Q[0][k]-p)*inv;b=(Q[1][k]-p)*inv;en=max(np.minimum(a,b));ex=min(np.maximum(a,b))
   if en>=max(t0-.025,.04) and ex>=en and en<nearest:nearest=en;hit=True
  if hit:return nearest
  if t>=96:return None
  i=0 if tt[0]<tt[1] else 1;c[i]+=step[i];tt[i]+=delta[i];t0=t
 return None
rng=random.Random(313095);n=0;agree=0;ds=[];bins=[]
for x,z,w,d,b,t in C:
 if min(w,d)<3 or t-b<5:continue
 for nx,nz in [(1,0),(-1,0),(0,1),(0,-1)]:
  normal=np.array([nx,0.,nz]);side=np.array([nz,0.,-nx])
  for j in range(17):
   origin=np.array([x+nx*(w/2+1.1),rng.uniform(b+.35,t-.3),z+nz*(d/2+1.1)])+side*rng.uniform(-.44,.44)*(d if nz==0 else w)
   if any(np.all(origin>Q[0][k]) and np.all(origin<Q[1][k]) for k in range(K)):continue
   ray=normal*rng.uniform(.03,1.24)+side*rng.uniform(-1,1)+np.array([0,rng.uniform(-.5,.6),0]);ray=ray/np.linalg.norm(ray)
   real=walls.ray_cast(vec(origin),vec(ray),96)[3];est=dda(origin,ray)
   n+=1;agree+=((real is None)==(est is None))
   if real is not None and est is not None:ds.append(abs(est-real))
  # Plane receivers for independent diffuse ground evaluation.
  p=np.array([x+nx*(w/2+.35),min(t-.25,b+rng.uniform(1.,6.4)),z+nz*(d/2+.35)])
  if not any(np.all(p>Q[0][k]) and np.all(p<Q[1][k]) for k in range(K)):bins.append((p,normal))
G=I[320:576].astype(float)/255
def sample(x,z):
 uv=np.clip((np.array([x,z])+[326,288])/576*256-.5,0.,255);i,j=uv.astype(int);a,b=uv-[i,j];i2=min(255,i+1);j2=min(255,j+1)
 p=(1-b)*((1-a)*G[j,i]+a*G[j,i2])+b*((1-a)*G[j2,i]+a*G[j2,i2]);return p[:3]**2,p[3]*24.-6.
# Use the *actual* authored runtime linear radiance scales for both paths.
# Do not treat diffuse fill colours as surveyed site lux.
import re
def col(x):
 c=np.array([int(x[i:i+2],16)/255 for i in (1,3,5)]);return np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4)
def mix(a,b,f):return a+(b-a)*f
looks=(P/'src/light.ts').read_text().split('const looks = [',1)[1].split('export function daylight',1)[0]
L=[];oldAtlas=image('sky-transport.png')/255.;depth=image('solar-depth.png')
for sec in re.findall(r'\{(.*?)\}',looks,re.S):
 v={}
 for k in ('sun','power','zenith','haze','ground','ambient','glow'):
  m=re.search(r'\b'+k+r":\s*('[^']+'|[\d.]+)",sec)
  if m:v[k]=col(m[1][1:-1]) if m[1][0]=="'" else float(m[1])
 if len(v)==7:L.append(v)
assert len(L)==5
F=[{k:np.array(v) for k,v in f.items()} for f in json.loads((P/'art/solar-frames.json').read_text())]
suns=np.array([f['s'] for f in F]);floorCols=np.array([mix(mix(l['haze'],l['zenith'],.29 if l['glow']>.8 else .38),col('#c9dfff'),.17 if l['glow']>.8 else .40)*l['ambient']*1.23 for l in L])
beamCols=np.array([l['sun']*l['power'] for l in L])*suns[:,1,None]
Rg=np.array([mix(l['ground'],l['sun'],.13)*(.80*l['ambient']*1.23) for l in L])
def diffuse(pos):
 x,y,z=pos;pix=np.clip((np.array([x,z])+[326,288])/576*256-.5,0,255);i,j=pix.astype(int);f,g=pix-[i,j];a=oldAtlas
 v=mix(mix(a[j,i],a[j,min(i+1,255)],f),mix(a[min(j+1,255),i],a[min(j+1,255),min(i+1,255)],f),g)
 return np.interp(y,[.38,3.3,10.5,24],v)
def bakedBeam(pos,f,n):
 p=np.array(pos);u,v,s=f['u'],f['v'],f['s'];lo,sp=f['min'],f['span']
 at=(np.array([p@u,p@v])-lo[:2])/sp[:2]*256-.5;i,j=np.floor(at).astype(int);fx,fy=at-[i,j]
 sl=np.clip(np.array([u[1],v[1]])/max(.12,s[1]),-5,5);out=0.
 for a,b in [(0,0),(0,1),(1,0),(1,1)]:
  R,G,B,A=[int(x) for x in depth[256*(1+n)+min(255,max(0,j+b)),min(255,max(0,i+a))]]
  z=p@s+.07-sl@((np.array([a-fx,b-fy]))*sp[:2]/256);wall=R*256+G
  if wall and z<lo[2]+(wall-1)*sp[2]/65534:continue
  t=1 if not B else 1+(A/255-1)*np.clip((lo[2]+(B-1)*sp[2]/254-z)/max(1.4,sp[2]/254),0.,1.)
  out+=t*(fx if a else 1-fx)*(fy if b else 1-fy)
 return out
def E(x,z,ref=True):
 alb,y=sample(x,z);p=(x,y+.14,z);pos=vec(p);beam=[]
 if not ref:
  b=np.array([bakedBeam(p,f,n) for n,f in enumerate(F)])
  return alb*(floorCols*diffuse(p)+beamCols*b[:,None])
 for sun in suns:beam.append(0 if walls.ray_cast(pos,vec(sun),700)[3] is not None else .5 if trees.ray_cast(pos,vec(sun),700)[3] is not None else 1)
 sky=0
 for k in range(24):
  yy=math.sqrt((k+.5)/24);a=2.39996*(k+.43);e=(math.cos(a)*math.sqrt(1-yy*yy),yy,math.sin(a)*math.sqrt(1-yy*yy));v=vec(e)
  sky+=0 if walls.ray_cast(pos,v,82)[3] is not None else .48 if trees.ray_cast(pos,v,82)[3] is not None else 1
 return alb*(floorCols*(sky/24)+beamCols*np.array(beam)[:,None])
ground=[]
for p,u in bins[::2]:
 x,y,z=p;groundH=sample(x,z)[1];h=y-groundH
 if h<.4:continue
 est=[E(*(p[[0,2]]+u[[0,2]]*d),ref=False) for d in (.52+.92*h,1.1+min(24.,2.6*h))]
 value=np.zeros((5,3));weight=0.
 for i in range(88):
  yy=-(i+.34)/88;a=(i+.5)*2.399963+.721;r=math.sqrt(1-yy*yy);d=np.array([math.cos(a)*r,yy,math.sin(a)*r])
  k=max(0.,u@d)
  if k<=0:continue
  weight+=k;t=(groundH-y)/yy
  for _ in range(2):t=(sample(x+d[0]*t,z+d[2]*t)[1]-y)/yy
  if t<.03 or t>105 or walls.ray_cast(vec(p),vec(d),t-.02)[3] is not None:continue
  shade=.48 if trees.ray_cast(vec(p),vec(d),t)[3] is not None else 1
  value+=k*shade*E(x+t*d[0],z+t*d[2])
 ref=value/max(.001,weight);ground.append([Rg*(.44+.56*diffuse(p+u*.62)),est[0],est[0]*.62+est[1]*.38,ref])
a=np.array(ground);e=abs(a[:,:3]-a[:,3,None]).mean(axis=(0,2,3))
report={'method':'Blender held-out optical proxy validation. Building hit/range vs exact retained BVH; diffuse comparison independently samples 88 Lambertian rays per receiver under five actual linear sky/sun light presets, 24 independent skyward visibility rays at each reference ground hit, with cloud motion excluded. Not HDR measurements or GPU timing.','glazingRays':n,'hitAgreement':agree/n,'hitCount':len(ds),'medianRangeErrorMetres':float(np.median(ds)),'p95RangeErrorMetres':float(np.percentile(ds,95)),'groundReceivers':len(ground),'surfaceReturnMeanAbsoluteLinearRGB':dict(zip(['fixedHemispheric','oneGroundProbe','twoGroundProbes'],e.tolist()))}
print(json.dumps(report,indent=2));assert agree/n>.988
if '--' in sys.argv:Path(sys.argv[sys.argv.index('--')+1]).write_text(json.dumps(report,indent=2)+'\n')
