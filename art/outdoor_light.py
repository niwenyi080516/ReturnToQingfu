"""Original, reproducible environmental art: rooms and cloud slab.
blender -b --factory-startup -P art/outdoor_light.py
Model units are metres. Rooms are illustrative set dressing, not surveyed interiors.
Room plates are ray-cast from actual authored Blender geometry, with skylight
occlusion and directional shadows. No reference photographs or external assets.
The cloud texture is *data*, not a sky photo: a periodic 3D optical-depth field.
"""
import bpy, math, random, struct, zlib
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
def png(path,arr):
    rows,cols,c=arr.shape
    chunk=lambda tag,data:struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data)&0xffffffff)
    data=b''.join(b'\0'+row.tobytes() for row in arr)
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',cols,rows,8,6 if c==4 else 2,0,0,0))+chunk(b'IDAT',zlib.compress(data,9))+chunk(b'IEND',b''))

# Four 4m-wide rooms, each with independent foreground & rear plates.
# x across room, +y into room, z up; geometric plates share one projection.
rooms=['Teaching / paired desks','Teaching / demonstration','Residence / blue quilts','Residence / ochre quilts']
materials={}
def mat(hex):
    if hex in materials:return materials[hex]
    rgb=tuple(int(hex[i:i+2],16)/255 for i in (0,2,4))
    m=bpy.data.materials.new(hex);m.diffuse_color=tuple(v**2.2 for v in rgb)+(1,)
    materials[hex]=m
    return m
N=224;H=184
atlas=np.zeros((H*2,N*4,4),np.uint8)
for i,title in enumerate(rooms):
    coll=bpy.data.collections.new(title);sc.collection.children.link(coll)
    buckets=[[],[]]
    def box(label,p,s,hex,front=False):
        x,y,z=p;w,d,h=[n/2 for n in s]
        vertices=[(x+a*w,y+b*d,z+c*h) for c in (-1,1) for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))]
        faces=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
        m=bpy.data.meshes.new(label);m.from_pydata(vertices,[],faces);m.update()
        obj=bpy.data.objects.new(label,m);coll.objects.link(obj);obj.location.x=i*5.4
        m.materials.append(mat(hex));buckets[int(front)].append((vertices,faces,hex))
    def shelf(x,y,z,w,d,h):
        for a in (-1,1):box('Shelf side',(x+a*(w/2-.027),y,z+h/2),(.054,d,h),'ad8860')
        for j in range(4):
            box('Shelf board',(x,y,z+j*h/3),(w,d,.048),'b69571')
            if j==3:continue
            for k in range(7):
                height=.23+.09*((k+j)%3)
                box('Book',(x+(k-3)*w*.115,y-.005,z+j*h/3+height/2+.02),(w*.083,d*.78,height),['4b6673','9f745f','657857','d3b896','b68b55','77755d','ab6767'][(k+2*j)%7])
    box('Rear plaster',(0,4.42,1.76),(4.14,.10,3.7),'e2dece')
    box('Painted dado',(0,4.35,.59),(4.12,.04,1.12),'b5c1b5')
    box('Kick plate',(0,4.32,.095),(4.12,.045,.17),'766d60')
    # Common doorway, lintel and ceiling recess.
    box('Door jamb',(1.54,4.32,1.07),(.78,.09,2.12),'82664c')
    box('Door', (1.54,4.245,1.04),(.68,.04,2.02),'a68768')
    box('Door light',(1.54,4.217,1.56),(.40,.019,.51),'93aaac')
    box('Handle',(1.30,4.195,.96),(.12,.045,.032),'c4ba9a')
    box('Ceiling return',(0,4.34,3.49),(4.09,.18,.10),'c0bbb0')
    if i<2:
        box('Board / aluminium surround',(-.40,4.31,1.82),(2.55,.10,1.10),'8e9a95')
        box('Board',(-.40,4.24,1.82),(2.47,.045,1.03),'3b5752' if not i else '667b78')
        box('Chalk tray',(-.40,4.20,1.27),(2.63,.11,.035),'a5ada4')
        for k in range(18):
            rx=random.Random(207*i+k)
            box('Chalk trace',(-1.36+(k%4)*.42+rx.random()*.1,4.213,2.11-(k//4)*.134),(.09+.20*rx.random(),.005,.008+rx.random()*.008),'a7bcac')
        box('Wall clock',(1.02,4.255,2.87),(.26,.055,.26),'a99a81')
        box('Clock face',(1.02,4.221,2.87),(.216,.012,.216),'eee7d2')
        for x in (-1.32,-.39,.56,1.47):
            for row in range(2):
                y=1.55+row*1.15
                wood=['b38c64','bf9971','9b7757','c1a074'][(int((x+2)*5)+row+i)%4]
                # Slightly different height rows in the foreground plate (orthographic
                # camera looks down four degrees) give distinct desk and chair silhouettes.
                box('Desk top',(x,y,.77),(.78,.54,.052),wood,True)
                box('Desk apron',(x,y,.66),(.70,.41,.13),'9c8260',True)
                for side in [-.30,.30]:
                    box('Desk leg',(x+side,y-.17,.337),(.045,.047,.64),'687875',True)
                box('Chair seat',(x,y-.46,.43),(.43,.41,.044),'af8963',True)
                box('Chair back',(x,y-.68,.72),(.42,.042,.235),wood,True)
                for side in [-.15,.15]:box('Chair frame',(x+side,y-.67,.41),(.035,.04,.80),'6e7973',True)
                if (row+int(x*12))%3==0:box('Notebook',(x+.10,y-.03,.805),(.22,.29,.019),'d2ccab',True)
        if i==1:shelf(-1.52,3.9,.14,.73,.34,1.85)
    else:
        shelf(.08,3.96,.16,1.35,.39,1.72)
        for x in [-1.36,1.33]:
            for z in [.52,1.91]:
                box('Bunk deck',(x,1.83,z),(.90,1.89,.11),'8c8273',True)
                box('Mattress',(x,1.83,z+.09),(.86,1.82,.10),'d9d7c7',True)
                box('Folded quilt',(x,1.52,z+.17),(.84,1.14,.095),['899b9b','82909f','baa287','a6a17e'][(i+(x>0))%4],True)
                box('Pillow',(x,2.47,z+.175),(.58,.32,.12),'d6d1bc',True)
            for xx in [-.44,.44]:
                for y in [.93,2.73]:box('Bunk post',(x+xx,y,1.17),(.051,.051,2.32),'706f66',True)
            for z in [2.14,2.28]:box('Upper guard rail',(x, .928,z),(.87,.034,.036),'898778',True)
    def tree(objects):
        vs,fs,tones=[],[],[]
        for verts,faces,hex in objects:
            n=len(vs);vs+=verts;fs += [tuple(n+a for a in f) for f in faces];tones += [np.array([int(hex[k:k+2],16)/255 for k in (0,2,4)]) for f in faces]
        return BVHTree.FromPolygons(vs,fs,all_triangles=False),tones
    allTree,_=tree(buckets[0]+buckets[1])
    rays=[Vector(v).normalized() for v in [(-.7,-1,.9),(.3,-.7,.9),(-.25,-.32,1.),(.75,-.5,.13)]]
    tilt=.12
    for layer in range(2):
        bvh,pal=tree(buckets[layer])
        for j in range(H):
            z=3.76*(1-(j+.5)/H)
            for k in range(N):
                x=4.5*((k+.5)/N-.5)
                origin=Vector((x,-.05,z+.13))
                pos,n,face,dist=bvh.ray_cast(origin,Vector((0,1,-tilt)).normalized(),7.)
                if pos is None:continue
                ambient=.62
                for a in rays:
                    if n.dot(a)>.01 and allTree.ray_cast(pos+n*.003,a,2.85)[0] is None:ambient+=.085*max(.31,n.dot(a))
                lum=ambient+.17*max(n.dot(rays[0]),0)
                col=np.clip(pal[face]*lum,0,1)
                atlas[j+layer*H,k+i*N]=[*(col*255+.5).astype(int),255]
png(OUT/'room-plates.png',atlas)
sc['Rooms']='Four example room types. Open rear and foreground plates are separate; they do not add playable geometry.'
sc['Weather']='Periodic cloud density integrated in 24 altitude slices. R: optical thickness, G: cloud-top height, B: thinner high layer.'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':area.spaces.active.region_3d.view_distance=22
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'OutdoorRooms.blend'),compress=True)

# Periodic 3D value noise over a unit torus, integrated in 24 vertical slices.
N=384; uy,ux=np.mgrid[0:N,0:N]/N
def noise(x,y,z,f,seed):
    # Hashed lattice at each octave with wraparound in x/y and smooth cubic interpolation.
    def hash(a,b,c):
        v=np.sin((a%f)*127.1+(b%f)*311.7+c*74.7+seed*33.41)*43758.5453
        return v-np.floor(v)
    x=x*f;y=y*f;z=z*f
    a=np.floor(x);b=np.floor(y);c=np.floor(z)
    x=x-a;y=y-b;z=z-c
    x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z)
    def layer(c):return ((1-x)*hash(a,b,c)+x*hash(a+1,b,c))*(1-y)+((1-x)*hash(a,b+1,c)+x*hash(a+1,b+1,c))*y
    return layer(c)*(1-z)+layer(c+1)*z
def smooth(x):x=np.clip(x,0,1);return x*x*(3-2*x)
warp=noise(ux,uy,.32,2,3)-.5
xx=ux+.062*warp; yy=uy+.047*(noise(ux,uy,.84,3,12)-.5)
field=.55*noise(xx,yy,.32,4,5)+.255*noise(xx,yy,.24,9,7)+.14*noise(xx,yy,.19,19,2)+.055*noise(xx,yy,.61,43,2)
tau=np.zeros((N,N));peak=np.zeros_like(tau)
for z in np.linspace(.03,.97,24):
    erode=.065*(noise(xx,yy,z*.19,24,4)-.5)+.044*(noise(xx,yy,z*.29,43,6)-.5)+.018*(noise(xx,yy,z*.21,91,7)-.5)
    density=smooth((field+erode-.479-max(0,z-.18)**1.48*.285)*11)*smooth(z*22)
    tau+=density/24;peak=np.maximum(peak,z*smooth(density*4))
cirrus=smooth((.60*noise(ux+uy*.0,uy,.04,8,19)+.27*noise(ux*2+uy,uy,.42,17,2)+.13*noise(ux*3+uy,uy,.34,51,2)-.48)*3)
data=np.stack((1-np.exp(-tau*3.25),peak,cirrus),axis=-1)
png(OUT/'weather-slab.png',np.floor(255*np.clip(data,0,1)+.5).astype(np.uint8))
print('Baked original room plates and periodic cloud optical depth.')
