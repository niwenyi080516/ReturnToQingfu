"""Bake a world-registered daylight atlas. Existing SkyTransport.blend ONLY;
no collision, layout or mesh mutation. blender -b -t 2 -P art/solar_depth.py
New rays are measured in metres in each sun's orthographic light frame."""
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import bpy,struct,zlib,json,math,re
import numpy as np
P=Path(__file__).resolve().parents[1];N=256
bpy.ops.wm.open_mainfile(filepath=str(P/'assets/SkyTransport.blend'))
dg=bpy.context.evaluated_depsgraph_get()
def b(pre):return BVHTree.FromObject(next(o for o in bpy.context.scene.objects if o.name.startswith(pre)),dg)
walls=b('Static building massing');trees=b('Porous broadleaf crowns')
def game(v):return Vector((v[0],-v[2],v[1]))
def unit(v):return v/np.linalg.norm(v)
def chunk(k,d):return struct.pack('>I',len(d))+k+d+struct.pack('>I',zlib.crc32(k+d)&0xffffffff)
old=(P/'assets/sky-transport.png').read_bytes();pos=8;chunks=[]
while pos<len(old):
 n=int.from_bytes(old[pos:pos+4],'big')
 if old[pos+4:pos+8]==b'IDAT':chunks.append(old[pos+8:pos+8+n])
 pos+=12+n
raw=np.frombuffer(zlib.decompress(b''.join(chunks)),np.uint8).reshape(6*N,4*N+1);assert not raw[:N,0].any()
out=np.zeros((6*N,N,4),np.uint8);out[:N]=raw[:N,1:].reshape(N,N,4)
bounds=np.array([[x,y,z] for x in [-316,256] for y in [-7,35] for z in [-280,274]])
frames=[];sunDirs=re.findall(r'dir:\s*\[([^\]]+)\]',(P/'src/light.ts').read_text())[:5];assert len(sunDirs)==5
for k,ls in enumerate(sunDirs):
 s=unit(np.array([float(x) for x in ls.split(',')]));u=unit(np.cross([0,1,0],s));v=np.cross(s,u);p=bounds@np.stack((u,v,s)).T
 lo=p.min(0)-4;span=p.max(0)+4-lo;top=lo[2]+span[2]+2
 frames.append({key:val.tolist() for key,val in [('u',u),('v',v),('s',s),('min',lo),('span',span)]})
 o=game(u*lo[0]+v*lo[1]+s*top);du=game(u*span[0]/N);dv=game(v*span[1]/N);direction=-game(s)
 for j in range(N):
  row=o+(j+.5)*dv+.5*du
  for i in range(N):
   p=row+i*du;dst=out[N*(1+k)+j,i];dist=walls.ray_cast(p,direction,span[2]+8)[3]
   if dist is not None:
    q=1+round((top-dist-lo[2])/span[2]*65534);q=max(1,min(65535,q));dst[0]=q>>8;dst[1]=q&255
   hit=trees.ray_cast(p,direction,span[2]+8)
   if hit[0] is None:continue
   front=top-hit[3];dst[2]=min(255,max(1,1+round((front-lo[2])/span[2]*254)))
   origin=hit[0]+direction*.018;entrySign=-1 if hit[1].dot(direction)<0 else 1
   active=1;thickness=0.
   for _ in range(18):
    hit=trees.ray_cast(origin,direction,86)
    if hit[0] is None:break
    thickness+=min(2,active)*(hit[3]+.018);side=-1 if hit[1].dot(direction)<0 else 1
    active+=1 if side==entrySign else -1
    if active<=0:break
    origin=hit[0]+direction*.018
   dst[3]=min(253,max(1,round(255*math.exp(-.174*min(12.5,max(.36,thickness))))))
 print('Sun frame',k,flush=True)
delta=out.copy();delta[:,1:]-=out[:,:-1]
scan=np.concatenate((np.ones((6*N,1),np.uint8),delta.reshape(6*N,4*N)),1).tobytes()
# Unlike a display image, zero alpha does not erase opaque depth in RG.
(P/'assets/solar-depth.png').write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',N,6*N,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(scan,9))+chunk(b'IEND',b''))
(P/'art/solar-frames.json').write_text(json.dumps(frames,separators=(',',':'))+'\n')
