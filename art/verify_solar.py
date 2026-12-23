"""With Blender 4.x: -b -P art/verify_solar.py -- /path/results.json.
Independent (not training) ground, wall and roof rays for all five times.
Measures the baker's retained opaque/crown envelopes, not surveyed lux."""
import bpy,sys,zlib,json,math,random
import numpy as np
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
P=Path(__file__).resolve().parents[1];N=256
bpy.ops.wm.open_mainfile(filepath=str(P/'assets/SkyTransport.blend'));dg=bpy.context.evaluated_depsgraph_get()
def bv(n):return BVHTree.FromObject(next(o for o in bpy.context.scene.objects if o.name.startswith(n)),dg)
w=bv('Static building massing');c=bv('Porous broadleaf crowns')
frame=[{k:np.array(v) for k,v in f.items()} for f in json.loads((P/'art/solar-frames.json').read_text())]
def ims(name):
 b=(P/'assets'/name).read_bytes();p=8;pay=[]
 while p<len(b):
  n=int.from_bytes(b[p:p+4],'big')
  if b[p+4:p+8]==b'IDAT':pay.append(b[p+8:p+8+n])
  p+=n+12
 a=np.frombuffer(zlib.decompress(b''.join(pay)),np.uint8).reshape(6*N,4*N+1)
 im=a[:,1:].reshape(6*N,N,4)
 if a[0,0]==1:im=np.cumsum(im,1,dtype=np.uint8)
 return im
legacy=ims('sky-transport.png');new=ims('solar-depth.png')
def game(p):return Vector((p[0],-p[2],p[1]))
def sun(p,n,k):
 f=frame[k];S,U,V=(f[b] for b in ('s','u','v'));lo=f['min'];sp=f['span']
 uv=(np.array([p@U,p@V])-lo[:2])/sp[:2]
 if np.any(uv<0) or np.any(uv>1):return 1.
 cr=uv*N-.5;ij=np.floor(cr).astype(int);frac=cr-ij
 r=n@S;slope=np.array([n@U,n@V])/math.copysign(max(.12,abs(r)),r);slope=slope.clip(-5,5)
 t=p@S;v=0.
 for a,b in ((0,0),(0,1),(1,0),(1,1)):
  i,j=np.clip(ij+[a,b],0,N-1);R,G,B,A=[int(x) for x in new[(1+k)*N+j,i]];d=256*R+G
  t0=t-np.dot(slope,(np.array([a,b])-frac)*sp[:2]/N)+.07
  if d and t0<lo[2]+(d-1)*sp[2]/65534:continue
  fac=1 if not B else 1+(float(A)/255-1)*np.clip((lo[2]+(B-1)*sp[2]/254-t0)/max(1.4,sp[2]/254),0.,1.)
  v+=fac*(frac[0] if a else 1-frac[0])*(frac[1] if b else 1-frac[1])
 return v
def old(p,k):
 x,y,z=p;cr=((np.array([x+326,z+288])/576*N)-.5).clip(0,N-1);i,j=cr.astype(int);fx,fz=cr-[i,j]
 def at(i,j):return legacy[(k+1)*N+min(N-1,j),min(i,N-1)].astype(float)
 v=((1-fz)*((1-fx)*at(i,j)+fx*at(i+1,j))+fz*((1-fx)*at(i,j+1)+fx*at(i+1,j+1)))/255
 return .18+.82*np.interp(y,[.38,3.3,10.5,24],v)
rng=random.Random(491307);rows=[];groups={};W=json.loads((P/'art/skylight-proxies.json').read_text())['solids']
def add(g,p,n):
 p=np.array(p);n=np.array(n)
 for k,f in enumerate(frame):
  dt=w.ray_cast(game(p),game(f['s']),900)[3];leaf=c.ray_cast(game(p),game(f['s']),900)[3]
  truth=0. if dt is not None else .5 if leaf is not None else 1.
  r=[truth,old(p+np.array([n[0],n[1]*.06,n[2]])*1.15,k),sun(p+.035*n,n,k)]
  groups.setdefault(g,[]).append(r);rows.append(r)
for _ in range(2200):
 x,z=rng.uniform(-280,204),rng.uniform(-228,228)
 if any(abs(x-xc)<wi/2 and abs(z-zc)<di/2 and b<.4<t for xc,zc,wi,di,b,t in W):continue
 add('ground',(x,.4,z),(0.,1.,0.))
for xc,zc,wi,di,b,t in W:
 if t-b<3:continue
 for _ in range(6):
  add('roof',(xc+rng.uniform(-.46,.46)*wi,t+.16,zc+rng.uniform(-.46,.46)*di),(0.,1.,0.))
  for nx,nz in ((1.,0.),(-1.,0.),(0.,1.),(0.,-1.)):
   a=rng.uniform(-.45,.45);p=(xc+nx*(wi/2+.2)+nz*a*wi,rng.uniform(b+.15,t-.15),zc+nz*(di/2+.2)+nx*a*di)
   if any(abs(p[0]-x)<ww/2 and abs(p[2]-z)<dd/2 and lo<p[1]<hi for x,z,ww,dd,lo,hi in W):continue
   add('facade',p,(nx,0.,nz))
res={'note':'Mean absolute visibility error; old displayed far mask vs per-texel metric solar depth and PCF4. Reference translucent crown is 50% (individual leaves not measured).'}
for name,rr in dict(groups,all=rows).items():
 a=np.array(rr);res[name]={'samples':len(a),'baseline':np.mean(abs(a[:,0]-a[:,1])),'candidate':np.mean(abs(a[:,0]-a[:,2]))}
assert res['all']['candidate'] < res['all']['baseline']*.65
print(json.dumps(res,indent=2))
if '--' in sys.argv:Path(sys.argv[sys.argv.index('--')+1]).write_text(json.dumps(res,indent=2)+'\n')
