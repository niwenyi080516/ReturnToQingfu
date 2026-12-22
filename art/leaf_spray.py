"""Original modeled branch spray, baked without a graphics driver.
blender -b --factory-startup -P art/leaf_spray.py
Folded serrated laminae, primary/midrib stems and normal-based form shading.
Neutral albedo retains the authored campus species/season instance colours.
"""
import bpy, math, random, struct, zlib
import numpy as np
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
out=Path(__file__).resolve().parents[1]/'assets'
r=random.Random(934)
verts=[];faces=[];tones=[];mid=[]
def point(x):verts.append(tuple(x));return len(verts)-1
def tri(a,b,c,t,m):faces.append((a,b,c));tones.append(t);mid.append(m)
def tip(a,k=1):return Vector((math.cos(a)*k,math.sin(a)*k,0))
def stem(a,b,w,t):
    vec=(b-a);n=Vector((-vec.y,vec.x,0)).normalized()
    j,k,m,l=[point(v) for v in [a+n*w,a-n*w,b+n*w*.63,b-n*w*.63]]
    tri(j,k,m,t,0);tri(k,l,m,t,0)
def leaf(a,angle,L,W,t):
    u=tip(angle);v=tip(angle+math.pi/2)
    tilt=r.uniform(-.82,.82); bend=r.uniform(-.35,.35);roll=r.uniform(-.5,.5)
    last=None
    for k in range(7):
        f=k/6.;w=W*(math.sin(f*math.pi)**.85)*(1.04 if k%2 else .91)
        ridge=a+u*(L*f)+v*(W*bend*math.sin(f*math.pi))+Vector((0,0,L*(tilt*f+0.26*math.sin(f*math.pi))))
        left=ridge-v*w;left.z+=w*(roll-.48)
        right=ridge+v*w;right.z-=w*(roll+.41)
        ids=[point(left),point(ridge),point(right)]
        if last is not None:
            # Wound upward for consistent normals; tip/root degeneracies are benign.
            for j in range(2):
                tri(last[j],ids[j],last[j+1],t*(.94 if j==0 else 1.025),1+j)
                tri(last[j+1],ids[j],ids[j+1],t*(.94 if j==0 else 1.025),1+j)
            if k<5:
                p=Vector(verts[last[1]]);q=Vector(verts[ids[1]]);p.z+=.0015;q.z+=.0015
                stem(p,q,min(.0013,W*.06),t*1.065)
        last=ids
def branch(start,theta,reach,dz,n):
    prev=start;curve=r.uniform(-.48,.48)
    for j in range(1,n+1):
        f=j/n;d=theta+curve*f
        v=start+tip(d,reach*f);v.z+=dz*f+.032*math.sin(f*3)
        stem(prev,v,.009*(1-f*.76),.60+.13*f);prev=v
        if j<2:continue
        for side in [-1,1]:
            outward=d+side*r.uniform(.50,1.05);length=r.uniform(.112,.275)*(1.1-.34*f)
            twig=v+tip(outward,length);twig.z+=r.uniform(-.075,.10)
            stem(v,twig,.0038,.70+.085*f)
            for k in range(1,6):
                u=(k-.4)/5.;at=v.lerp(twig,u);tone=r.uniform(.70,.91)+.084*f
                for h in [-1,1]:
                    leaf(at,outward+h*r.uniform(.46,1.18),r.uniform(.048,.117)*(1.15-.22*u),r.uniform(.014,.031),tone+r.uniform(-.035,.035))
            leaf(twig,outward+.08,r.uniform(.048,.095),.019,.85+.07*f)
for j in range(20):
    a=j*2.399963+r.uniform(-.21,.21)
    p=Vector((r.uniform(-.17,.17),r.uniform(-.13,.13),r.uniform(-.05,.15)))
    branch(p,a,r.uniform(.58,.83),r.uniform(-.24,.26),r.randrange(6,10))
mesh=bpy.data.meshes.new('Folded laminae, veins and forked twigs')
mesh.from_pydata(verts,[],faces);mesh.update()
obj=bpy.data.objects.new('Broadleaf branch spray | neutral summer/autumn bake',mesh)
bpy.context.scene.collection.objects.link(obj)
for label,col in [('Twigs and veins',(.51,.44,.32,1)),('Left lamina',(.46,.57,.30,1)),('Right lamina',(.53,.63,.32,1))]:
    mat=bpy.data.materials.new(label);mat.diffuse_color=col;mesh.materials.append(mat)
for i,p in enumerate(mesh.polygons):p.material_index=mid[i]
bpy.context.scene['Bake']='Orthographic BVH rays against modeled leaves; two samples per axis, local ambient occlusion and folded leaf normals. No photographs.'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':area.spaces.active.region_3d.view_distance=3.3
bpy.ops.wm.save_as_mainfile(filepath=str(out/'CampusLeafSpray.blend'),compress=True)
bvh=BVHTree.FromPolygons(verts,faces,all_triangles=True)
N=768;S=384;radius=1.12
rgba=np.zeros((N,N,4),np.float32)
direction=Vector((0,0,-1)); occ=Vector((-.34,.44,.83)).normalized()
for row in range(N):
    y=(1.-2*(row+.5)/N)*radius
    for col in range(N):
        hit,n,idx,_=bvh.ray_cast(Vector(((2*(col+.5)/N-1)*radius,y,2)),direction)
        if hit is None:continue
        if n.z<0:n=-n
        above=bvh.ray_cast(hit+Vector((0,0,.002)),occ,.095)[0] is None
        t=tones[idx]*(.82+.15*n.z+.035*n.y)*(.92+.08*above)
        ref=(.978,.986,.948) if mid[idx] else (.95,.927,.866)
        rgba[row,col]=[*(np.clip(t*np.array(ref),0.,1.)),1.]
# Bleed RGB outside alpha to avoid grey halos on distant mip levels.
rgb=rgba[:,:,:3];alpha=rgba[:,:,3:]
rgb=(rgb*alpha).reshape(S,2,S,2,3).sum((1,3))
coverage=alpha.reshape(S,2,S,2,1).sum((1,3))
rgb=rgb/np.maximum(coverage,1.)
mask=(coverage[:,:,0]>0)
for k in range(5):
    total=np.zeros_like(rgb);amount=np.zeros((S,S),np.float32)
    for dx,dy in [(-1,0),(1,0),(0,1),(0,-1)]:
        valid=np.roll(mask,(dx,dy),(1,0));total+=np.roll(rgb,(dx,dy),(1,0))*valid[:,:,None];amount+=valid
    grow=(~mask)&(amount>0);rgb[grow]=total[grow]/amount[grow,None];mask[grow]=True
arr=np.concatenate((rgb,coverage*.25),axis=2);arr=np.clip(arr*255+.5,0,255).astype(np.uint8)
raw=b''.join(b'\0'+arr[i].tobytes() for i in range(S))
def chunk(tag,data):return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data)&0xffffffff)
(out/'leaf-spray.png').write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',S,S,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b''))
print('Folded spray:',len(faces),'faces, coverage',float(coverage.mean()*.25))