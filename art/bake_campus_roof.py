"""Bake pan shape once into mip-filterable tangent normals and sRGB glaze.
Eight pan pitches fit exactly in the game's 3.2 m repeat. No outside images.
"""
import bpy,numpy as np,math,struct,zlib
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils import Vector
root=Path(__file__).resolve().parents[1]/'assets'
bpy.ops.wm.open_mainfile(filepath=str(root/'CampusEnvelope.blend'))
o=bpy.data.objects['RoofPanMaster'];m=o.data
tree=BVHTree.FromPolygons([v.co for v in m.vertices],[p.vertices[:] for p in m.polygons],all_triangles=False)
N=64;h=np.empty((N,N));cs=np.empty((N,N,3))
def srgb(x):return np.where(x>.0031308,1.055*x**(1/2.4)-.055,12.92*x)
for y in range(N):
 for x in range(N):
  t=tree.ray_cast(Vector(((x+.5)/N*.4,((y+.5)/N-.5)*.384+.0001,1)),Vector((0,0,-1)),2)
  assert t[0] is not None
  h[y,x]=t[0].z;face=m.polygons[t[2]];cs[y,x]=srgb(np.array(m.color_attributes['COLOR_0'].data[face.loop_start].color[:3]))
gx=(np.roll(h,-1,axis=1)-np.roll(h,1,axis=1))/(.8/N);gy=(np.roll(h,-1,axis=0)-np.roll(h,1,axis=0))/(.768/N)
vec=np.stack([-gx,-gy,np.ones_like(gx)],axis=-1);vec/=np.linalg.norm(vec,axis=-1)[:,:,None]
def png(path,arr):
 a=np.ascontiguousarray(np.clip(arr,0,255).astype(np.uint8));height,width=a.shape[:2];rows=[]
 for row in a:
  flat=row.reshape(-1);diff=flat.copy();diff[3:]=flat[3:]-flat[:-3];rows.append(b'\1'+diff.tobytes())
 def chunk(name,b):return struct.pack('>I',len(b))+name+b+struct.pack('>I',zlib.crc32(name+b)&0xffffffff)
 path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',width,height,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(rows),9))+chunk(b'IEND',b''))
v=np.tile(vec,(8,8,1));cs=np.tile(cs,(8,8,1));H=N*8;Y,X=np.indices((H,H));seed=np.random.default_rng(2026341);tint=np.repeat(np.repeat(seed.uniform(-.045,.045,(8,8)),N,axis=0),N,axis=1);cov=1-.052*np.exp(-((Y%N-1)/1.9)**2);cs*=((1+tint)*cov)[:,:,None]
png(root/'envelope-roof-color.png',np.round(255*cs));png(root/'envelope-roof-normal.png',np.round(255*(v*.5+.5)))
rough=.49+.115*(1-v[:,:,2])+.05*np.exp(-((Y%N-1)/2.6)**2)+tint*.35
png(root/'envelope-roof-orm.png',np.stack([np.ones_like(rough)*255,255*rough,np.zeros_like(rough)],axis=-1));print('Baked three toroid-periodic 512px channels from',len(m.polygons),'actual high-master faces')
