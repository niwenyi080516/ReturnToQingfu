"""Reproducible Blender campus pine, with hand-authored tapered branches and
individually modeled needles. No external images or downloaded models.
blender -b --factory-startup -P art/cinematic.py
Coordinates are local metres at one metre nominal tree height; game scales it."""
import bpy, random, math
from mathutils import Vector
from pathlib import Path
from math import sin, cos, pi, sqrt
random.seed(14628)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
ROOT=Path(__file__).resolve().parent.parent
bark_v=[];bark_f=[];bark_c=[]
near_v=[];near_f=[];near_c=[]
far_v=[];far_f=[];far_c=[]
def tube(points,radii,n=7):
    start=len(bark_v)
    for i,p in enumerate(points):
        direction=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
        x=direction.cross(Vector((0,1,0)))
        if x.length<.001:x=direction.cross(Vector((1,0,0)))
        x.normalize();y=direction.cross(x).normalized()
        for k in range(n):
            a=k*2*pi/n
            r=radii[i]*(1+.10*sin(k*4.74+i*1.18))
            bark_v.append(tuple(p+r*(x*cos(a)+y*sin(a))))
            s=.76+.19*sin(k*3.1+i*.6)+random.random()*.12
            bark_c.append((.215*s,.135*s,.085*s,1))
        if i:
            for k in range(n):
                a=start+(i-1)*n+k;b=start+(i-1)*n+(k+1)%n
                bark_f.append((a,b,b+n,a+n))
    bark_f.append(tuple(range(start,start+n))[::-1]);bark_f.append(tuple(range(start+(len(points)-1)*n,start+len(points)*n)))
def needle(p,d,length,width,far=False,young=False):
    d=d.normalized()
    across=d.cross(Vector((0,0,1)))
    if across.length<.01:across=d.cross(Vector((1,0,0)))
    across.normalize()
    bend=Vector((0,0,1))*length*.16
    verts,faces,colors=(far_v,far_f,far_c) if far else (near_v,near_f,near_c)
    i=len(verts)
    middle=p+d*length*.57+bend
    end=p+d*length+bend*.55
    verts.extend([tuple(p),tuple(middle+across*width),tuple(end),tuple(middle-across*width)])
    faces.extend([(i,i+1,i+2),(i,i+2,i+3)])
    # linear RGB: cool, dark cores and sunlit green tips
    k=.64+random.random()*.56
    tip=(.15,.24,.09) if young else (.075,.145,.07)
    colors.extend([(tip[0]*k*.42,tip[1]*k*.54,tip[2]*k*.61,1),(*[v*k*.82 for v in tip],1),
      (*[v*k*1.18 for v in tip],1),(*[v*k*.92 for v in tip],1)])
def spray(a,b,seed,young=False):
    v=b-a;v.normalize()
    across=v.cross(Vector((0,0,1)))
    if across.length<.01:across=v.cross(Vector((0,1,0)))
    across.normalize();orth=v.cross(across)
    for j in range(6):
        frac=(j+.65)/6
        p=a.lerp(b,frac)
        for k in range(7):
            phi=k*2.39996+j*.77+seed
            d=v*(.24+.49*random.random())+across*cos(phi)+orth*sin(phi)
            length=(.014+.014*random.random())*(.68+.32*sin(frac*pi))
            needle(p,d,length,.0011+random.random()*.0009,young=young)
        # Far needles are aggregated into six broader branchlet cards; still
        # actual curved mesh strips, not an opaque cone or a tree billboard.
        for k in range(2):
            phi=k*pi+j*.9+seed
            needle(p,v*.50+across*cos(phi)+orth*sin(phi),.038,.0037,far=True,young=young)
trunk_pts=[]
for i in range(18):
    t=i/17
    trunk_pts.append(Vector((.006*sin(t*7.2)*t,.005*sin(t*5.1+1)*t,t)))
tube(trunk_pts,[max(.0012,.018*(1-i/18)**1.16) for i in range(18)],10)
for root in range(7):
    a=root*2*pi/7+.2*random.random()
    p=Vector((.06*cos(a),.06*sin(a),0))
    tube([p,p*.51+Vector((0,0,.012)),Vector((0,0,.105))],[.0015,.01,.014],6)
for i in range(13):
    y=.15+i*.062
    radius=(.22*(1-y)**.84)*(.92+.15*sin(i*2.1))
    n=5 if i<8 else 4
    for j in range(n):
        phi=j*2*pi/n+i*2.39996+random.uniform(-.27,.27)
        axis=Vector((cos(phi),sin(phi),0))
        tangent=Vector((-sin(phi),cos(phi),0))
        origin=Vector((0,0,y+random.uniform(-.009,.009)))
        length=radius*random.uniform(.79,1.12)
        points=[origin,origin+axis*length*.30+Vector((0,0,-.017)),
          origin+axis*length*.70+tangent*random.uniform(-.015,.015)+Vector((0,0,-.026)),
          origin+axis*length+Vector((0,0,.01+random.random()*.014))]
        tube(points,[.0048*(1-y),.003*(1-y),.0019,.00045],6)
        spray(points[-2],points[-1],j+.4*i,young=i>7)
        for k in range(3):
            f=.35+.21*k
            attach=origin+axis*length*f+Vector((0,0,-.021*sin(f*pi)))
            for sign in [-1,1]:
                v=axis*(.31+.14*k)+tangent*sign*(1-.2*k)
                target=attach+v.normalized()*length*(.42-.052*k)+Vector((0,0,.022+.02*random.random()))
                mid=attach.lerp(target,.58)+Vector((0,0,-.009))
                tube([attach,mid,target],[.0017,.0009,.00025],5)
                spray(mid,target,i+j+k,young=i>8 or k==2)
# terminal shoot and smaller upward sprays
for j in range(9):
    a=j*2.39996
    p=Vector((.012*cos(a),.012*sin(a),.91+j*.007))
    spray(p,p+Vector((.017*cos(a),.017*sin(a),.036)),j,True)
def make(name,verts,faces,colors,roughness,double=False):
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob)
    attr=mesh.color_attributes.new(name='NaturalTint',type='BYTE_COLOR',domain='POINT')
    for i,col in enumerate(colors):attr.data[i].color=col
    mat=bpy.data.materials.new(name+' PBR');mat.use_nodes=True
    mat.use_backface_culling=not double
    nodes=mat.node_tree.nodes;bsdf=nodes.get('Principled BSDF');bsdf.inputs['Roughness'].default_value=roughness
    color=nodes.new('ShaderNodeVertexColor');color.layer_name=attr.name;mat.node_tree.links.new(color.outputs['Color'],bsdf.inputs['Base Color'])
    ob.data.materials.append(mat)
    for face in mesh.polygons:face.use_smooth=not double
    return ob
make('CinePine_Trunk',bark_v,bark_f,bark_c,.92)
make('CinePine_Near',near_v,near_f,near_c,.78,True)
make('CinePine_Far',far_v,far_f,far_c,.85,True)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/CinematicPine.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(ROOT/'assets/cinematic-pine.glb'),export_format='GLB',export_yup=True,export_apply=True)
print('PINE GEOMETRY',len(bark_v),len(near_v),len(far_v), 'faces',len(bark_f),len(near_f),len(far_f))
