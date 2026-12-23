"""Blender optical site for near window panes: actual opaque construction
envelopes in a uniform broad phase, plus porous canopy columns. No models
are moved/placed. Rebuild: blender -b -t 2 -P art/optical_site.py."""
from pathlib import Path
from mathutils.bvhtree import BVHTree
import bpy, json,numpy as np,struct,zlib
P=Path(__file__).resolve().parents[1];bpy.ops.wm.open_mainfile(filepath=str(P/'assets/SkyTransport.blend'))
dg=bpy.context.evaluated_depsgraph_get();o=next(x for x in bpy.context.scene.objects if x.name.startswith('Porous broadleaf crowns'));forest=BVHTree.FromObject(o,dg)
site=json.loads((P/'art/skylight-proxies.json').read_text());W=site['solids'];assert len(W)<128
n=256;baseX=-326;baseZ=-288;span=576;out=np.zeros((576,n,4),np.uint8);out[:,:,3]=255
# Height columns at a real 2.25m pitch with four anti-aliased subcells.
for j in range(n):
 for i in range(n):
  highs=[];lows=[]
  for a,b in ((.25,.25),(.25,.75),(.75,.25),(.75,.75)):
   x=baseX+span*(i+a)/n;z=baseZ+span*(j+b)/n
   ht=forest.ray_cast((x,-z,36),(0,0,-1),48)[0]
   if ht is not None:
    low=forest.ray_cast((x,-z,-8),(0,0,1),48)[0]
    highs.append(ht.z);lows.append(low.z if low else ht.z-3)
  if len(highs):
   Y=lambda y:min(255,max(1,round((y+8)/48*255)))
   out[j,i,:3]=[Y(np.mean(highs)),Y(np.mean(lows)),round(255*len(highs)/4)]
def packed(x,z,a,b):
 v=np.array([(x-baseX)/span,(a+8)/48,(z-baseZ)/span]);u=np.clip(np.rint(v*65535),0,65535).astype(int)
 return u
# 94*3 texels: xyz bounds in paired 16-bit x,y,z texels; data hidden under
# alpha is avoided since the delivery image uses RGB channels + opaque alpha.
for i,(x,z,w,d,b,t) in enumerate(W):
 for k,(px,pz,py) in enumerate([(x-w/2,z-d/2,b),(x+w/2,z+d/2,t)]):
  xyz=packed(px,pz,py,0);out[256+2*k,i,:3]=xyz>>8;out[257+2*k,i,:3]=xyz&255
for j in range(36):
 for i in range(36):
  L=baseX+16*i;N=baseZ+16*j
  ids=[k+1 for k,(x,z,w,d,b,t) in enumerate(W) if x+w/2>=L and x-w/2<=L+16 and z+d/2>=N and z-d/2<=N+16]
  assert len(ids)<=9
  ids+=([0]*(9-len(ids)))
  for a in range(3):out[264+j,36*a+i,:3]=ids[3*a:3*a+3]
out[320:576]=np.frombuffer(zlib.decompress((P/'art/ground-reflectance.deflate').read_bytes()),np.uint8).reshape(256,256,4)
def chunk(k,d):return struct.pack('>I',len(d))+k+d+struct.pack('>I',zlib.crc32(k+d)&0xffffffff)
# Packed analytical records: decode bytes without gamma or premultiplication.
raw=b''.join(b'\1'+(row-np.vstack((np.zeros((1,4),np.uint8),row[:-1]))).tobytes() for row in out)
path=P/'assets/campus-optics.png';path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',256,576,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b''))
print('Optical campus:',len(W),'envelopes;',len(site['grove']),'porous crowns;',path.stat().st_size,'bytes')
