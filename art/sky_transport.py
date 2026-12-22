"""Offline campus sky visibility and far-sun atlas. Blender 4.x:
QINGFU_CHROMIUM=/path/to/chrome node art/capture_skylight.mjs
blender -b --factory-startup -P art/sky_transport.py
Receivers and ray origins are in campus metres, not camera/screen coordinates.
The editable .blend holds the exact low-frequency solid and porous canopy proxies.
"""
from pathlib import Path
import bpy, math, struct, zlib, json, time
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT=Path(__file__).resolve().parents[1]
DATA=json.loads((ROOT/'art/skylight-proxies.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
bpy.context.scene.unit_settings.system='METRIC'
def make_proxy(name,verts,faces):
    mesh=bpy.data.meshes.new(name); mesh.from_pydata(verts,[],faces); mesh.update()
    obj=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(obj)
    return BVHTree.FromPolygons(verts, faces, all_triangles=False)
verts,faces=[],[]
for x,z,w,d,b,t in DATA['solids']:
    i=len(verts)
    verts.extend((x+s*w/2,-z+p*d/2,y) for y in (b,t) for p,s in ((-1,-1),(-1,1),(1,1),(1,-1)))
    faces.extend(tuple(i+k for k in f) for f in ((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)))
mass=make_proxy('Static building massing / from playable campus',verts,faces)
verts,faces=[],[]
for x,z,b,h in DATA['grove']:
    i=len(verts)
    # Closed canopy envelope approximating four overlapping crown instancers, not the trunk.
    verts.append((x,-z,b+.48*h))
    for y,r in ((.67,.30),(.88,.34),(1.04,.22)):
        verts.extend((x+.94*r*h*math.cos(k*math.pi/4),-z+r*h*math.sin(k*math.pi/4),b+y*h) for k in range(8))
    verts.append((x,-z,b+1.15*h))
    for k in range(8):
        a=i+1+k;c=i+1+(k+1)%8
        faces.extend(((i,c,a),(a,c,c+8,a+8),(a+8,c+8,c+16,a+16),(a+16,c+16,i+25)))
canopies=make_proxy('Porous broadleaf crowns / from playable campus',verts,faces)
bpy.context.scene['Bake note']='Scene metres; blockers opaque, canopy permeable. Four world-space height slices, not screen-space ambient occlusion or real-time path tracing.'
bpy.context.scene['EPDM note']='This lighting asset does not place vegetation or change materials.'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D': area.spaces.active.region_3d.view_distance=490
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/SkyTransport.blend'),compress=True)
N=256; LEVELS=(.38,3.3,10.5,24.0); X=-326;Z=-288; SPAN=576; STEP=SPAN/N
# Directions are the same five authored compass bearings/elevations used by daylight().
presets=((-86,86,72),(97,35,76),(-98,19,-60),(-68,15,-100),(120,25,-22))
suns=[Vector((x,-z,y)).normalized() for x,y,z in presets]
K=28
dirs=[Vector((math.sqrt((i+.5)/K)*math.cos(i*2.3999632297),math.sqrt((i+.5)/K)*math.sin(i*2.3999632297),math.sqrt(1-(i+.5)/K))) for i in range(K)]
bands=[bytearray(N*N*4) for _ in range(6)]
def quant(x):return max(5,min(255,round(x*255))) # alpha is data, not transparency
def access(org,d,far,tree_strength,falloff):
    dist=mass.ray_cast(org,d,far)[3]
    if dist is not None:
        return min(.8,.02+dist*falloff)
    leaf=canopies.ray_cast(org,d,far)[3]
    if leaf is not None:return min(.96,1-tree_strength+leaf*falloff)
    return 1.
start=time.time()
for j in range(N):
    z=Z+(j+.5)*STEP
    for i in range(N):
        x=X+(i+.5)*STEP
        for k,h in enumerate(LEVELS):
            org=(x,-z,h); p=4*(j*N+i)+k
            bands[0][p]=quant(sum(access(org,d,58,.57,.0064) for d in dirs)/K)
            for u,d in enumerate(suns,1): bands[u][p]=quant(access(org,d,190,.50,.00035))
    if j%64==0: print('Sky/sun row',j,round(time.time()-start,1),flush=True)
# Lossless data texture: +x columns, +z rows ascending, flipY=false in WebGL.
def chunk(tag,d):return struct.pack('>I',len(d))+tag+d+struct.pack('>I',zlib.crc32(tag+d)&0xffffffff)
raw=b''.join(b'\0'+band[y*N*4:(y+1)*N*4] for band in bands for y in range(N))
png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',N,N*6,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b'')
(ROOT/'assets/sky-transport.png').write_bytes(png)
print('Baked', len(DATA['solids']),'masses,',len(DATA['grove']),'crowns;',len(png),'bytes,',round(time.time()-start),'s')

