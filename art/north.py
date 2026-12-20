"""Build the metre-scale North Court kit. Run via Blender --background --factory-startup."""
import json
import math
import sys
from pathlib import Path
from math import sin, cos, pi, exp
from collections import defaultdict

import bpy
import bmesh
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(sys.argv[sys.argv.index('--') + 1]).resolve() if '--' in sys.argv else ROOT / 'renders' / 'north'
OUT.mkdir(parents=True, exist_ok=True)
WIDTH, STEP = 2.45, .49
ORIGIN = {'Figure': (0, 0, 0), 'Bridge': (3.35, 0, 0), 'Bay': (-3, 0, 1.4), 'Rock': (-2, -1.7, 0)}
RES, SEED = 256, 681
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1200, 1200
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.view_settings.view_transform = 'AgX'
scene.render.film_transparent = False
scene.frame_start = scene.frame_end = 1

# Seamless brushed granite from periodic bands at three different scales.
rng = np.random.default_rng(SEED)
v, u = np.mgrid[:RES,:RES] * (2*pi/RES)
h = .45 * rng.normal(size=(RES,RES))
for i in range(22):
    h += .094 * np.sin(u*rng.integers(1,14)+v*rng.integers(-9,10)+rng.random()*pi*2)
h += .22*np.sin(31*v + 5*np.sin(2*u))
dx, dy = [(np.roll(h,1,a)-np.roll(h,-1,a))*.14 for a in (1,0)]
n = np.stack((dx,dy,np.ones_like(dx)),axis=-1)
n /= np.linalg.norm(n,axis=-1,keepdims=True)

def image(name,rgb):
    img=bpy.data.images.new(name,width=RES,height=RES,alpha=False)
    img.colorspace_settings.name='Non-Color'
    rgba=np.ones((RES,RES,4),np.float32)
    rgba[:,:,:3]=np.clip(rgb,0,1)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    return img

normal=image('Granite_Normal',n*.5+.5)
grain=image('Granite_Roughness',(.706+h*.127)[:,:,None])

def material(name, color, roughness=.65, metal=0, depth=0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=tuple((int(color[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    m.use_nodes=True
    tree=m.node_tree
    shader=tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=m.diffuse_color
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=roughness
    if depth:
        bump=tree.nodes.new('ShaderNodeNormalMap')
        bump.location=(-470,-260)
        bump.inputs['Strength'].default_value=depth
        for i,tex in enumerate((grain,normal)):
            t=tree.nodes.new('ShaderNodeTexImage')
            t.image=tex
            t.location=(-840,160-i*410)
            tree.links.new(t.outputs['Color'],bump.inputs['Color'] if i else shader.inputs['Roughness'])
        tree.links.new(bump.outputs[0],shader.inputs['Normal'])
    return m

jade=material('Fangshan','eee7d9',depth=.36)
shade=material('Incision','938879',depth=.25)
rim=material('Linen','fcf5e7',depth=.33)
granite=material('Sesame','b6ada0',depth=1.1)
dark=material('Basalt','525760',depth=.95)
light=material('CutStone','d7cdb9',depth=.75)
metal=material('Graphite','38434a',.29,.53)
brass=material('Bronze','b28753',.34,.52)
rock=material('LakeStone','a7a495',depth=1.25)
slate=material('Shale','737873',depth=1.4)
buffers=defaultdict(lambda: ([],[],[]))
# Geometry helpers take right, forward, height. Forward is south (+Z in Three).
def point(p):
    return (p[0],-p[1],p[2])

def poly(mat,vertices,faces,smooth=False,bevel=0):
    vs,fs,sm=buffers[(family,mat,bevel)]
    start=len(vs)
    vs.extend(map(point,vertices))
    for face in faces:
        fs.append(tuple(i+start for i in face))
        sm.append(smooth)

def block(m,x,f,z,w,d,h,b=.008):
    poly(m,[(x+i*w/2,f+j*d/2,z+k*h/2) for k in (-1,1) for j in (-1,1) for i in (-1,1)],
         [(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(2,6,7,3),(0,4,6,2)],False,b)

def shell(m,rings):
    count=len(rings[0])
    faces=[tuple(reversed(range(count)))]
    for i in range(len(rings)-1):
        for k in range(count):
            a=i*count+k
            b=i*count+(k+1)%count
            faces.append((a,b,b+count,a+count))
    faces.append(tuple(range((len(rings)-1)*count,len(rings)*count)))
    poly(m,[p for r in rings for p in r],faces,True)

def loft(m,profile,n=32,warp=None):
    rings=[]
    for i,(z,x,f,w,d) in enumerate(profile):
        row=[]
        for j in range(n):
            a=j*2*pi/n
            s,t=sin(a),cos(a)
            X,F,Z=x+w*s,f+d*t,z
            row.append(warp(X,F,Z,a,i) if warp else (X,F,Z))
        rings.append(row)
    shell(m,rings)

def egg(m,x,f,z,w,d,h,n=16,tilt=0):
    loft(m,[(z+h*sin(a),x,f+h*sin(a)*tilt,w*cos(a),d*cos(a))
            for a in np.linspace(-1.535,1.535,n//2+1)],n)

def cord(m,pts,r,n=8,steps=3):
    points=list(map(Vector,pts))
    samples=[]
    for i,(a,b) in enumerate(zip(points,points[1:])):
        p=points[max(0,i-1)]
        q=points[min(len(points)-1,i+2)]
        for j in range(steps):
            t=j/steps
            samples.append((a*2+(b-p)*t+(2*p-5*a+4*b-q)*t*t+(-p+3*a-3*b+q)*t*t*t)*.5)
    samples.append(points[-1])
    rings=[]
    normal=None
    for i,p in enumerate(samples):
        axis=(samples[min(i+1,len(samples)-1)]-samples[max(i-1,0)]).normalized()
        if normal is None: normal=axis.orthogonal().normalized()
        side=axis.cross(normal).normalized()
        normal=side.cross(axis)
        radius=r if isinstance(r,(float,int)) else float(np.interp(i/(len(samples)-1),np.linspace(0,1,len(r)),r))
        rings.append([p+radius*(normal*cos(a)+side*sin(a)) for a in (j*2*pi/n for j in range(n))])
    shell(m,rings)

# A single standing stone figure on a stepped plinth, looking towards the gate.
family='Figure'
for z,w,d,h,m in [(.52,1.97,1.54,.31,granite),(.688,1.84,1.43,.062,dark),
                  (.777,1.75,1.36,.122,light),(.864,1.81,1.41,.065,jade)]:
    block(m,0,.06,z,w,d,h,.014)

def folds(x,f,z,a,i):
    shape=sin(10*a+.74*z+1.9*sin(a))+.36*cos(20*a+z)+.53*sin(6*a-2*z)
    drape=.028*shape*max(.08,1-(z-1)/2.5)
    return (x+sin(a)*drape,f+cos(a)*drape,z+.018*cos(5*a)*min(1,i))

robe=[(.89,0,.035,.68,.48),(.923,0,.04,.71,.49),(1.01,0,.04,.705,.48),
      (1.3,.01,.025,.64,.45),(1.67,.025,.01,.56,.406),(2.03,.035,0,.493,.36),
      (2.35,.025,.01,.433,.335),(2.52,0,.028,.425,.34),(2.68,0,.05,.45,.36),
      (2.9,0,.084,.473,.35),(3.04,0,.091,.438,.3),(3.13,0,.103,.323,.25),
      (3.17,0,.125,.219,.203)]
loft(jade,robe,88,folds)
loft(rim,[(z+.026,x,f,w+.006,d+.006) for z,x,f,w,d in robe[:2]],88,folds)
loft(jade,[(3,0,.11,.215,.184),(3.18,0,.17,.146,.158),(3.38,0,.19,.145,.142)])
# Folded collar, overlapping lapel, forearms and long hanging sleeves.
for s in (-1,1):
    cord(rim,[(s*.04,-.068,3.15),(s*.213,.09,3.165),(s*.243,.257,3.10),
              (s*.126,.425,2.916),(-s*.19,.338,2.61)],[.03,.047,.042,.032],10)
    profile=[(1.52,.48,.27,.035,.04),(1.56,.485,.271,.095,.18),
             (1.71,.509,.264,.16,.337),(2.04,.517,.24,.191,.413),
             (2.38,.522,.215,.21,.45),(2.62,.505,.18,.218,.443),
             (2.84,.481,.122,.204,.36),(2.984,.433,.1,.174,.293),
             (3.073,.36,.09,.13,.21),(3.135,.253,.08,.073,.108)]
    def silk(x,f,z,a,i):
        k=.018*sin(7*a+2*z+.4*sin(a))*sin(pi*i/(len(profile)-1))
        return s*(x+k*sin(a)),f+k*cos(a),z+.039*cos(2*a)*min(1,i/2)
    loft(jade,profile,48,silk)
    cord(jade,[(s*.49,.225,2.38),(s*.517,.49,2.415),(s*.361,.626,2.58),
               (s*.204,.67,2.746)],[.18,.198,.203,.166],24,5)
    for j in range(4):
        a=j*.047
        cord(rim,[(s*(.148+a),.582,2.88-a),(s*(.202+a),.808,2.78-a),
                  (s*(.278+a),.826,2.563-a),(s*(.389+a),.712,2.291-a),
                  (s*(.448+a*.5),.589,1.946-a),(s*.489,.425,1.623)],
             [.009,.023,.023,.017,.014,.005],8)
    cord(shade,[(s*.202,.803,2.721),(s*.175,.828,2.786),(s*.152,.745,2.862)],.014)
    # The left palm covers the right fist, folding the fingertips away from view.
    cord(jade,[(s*.28,.612,2.654),(s*.17,.683,2.743),(s*.092,.726,2.782)],
         [.122,.115,.093],14)
egg(jade,-.051,.721,2.763,.145,.093,.102,22)
egg(jade,.067,.769,2.784,.138,.077,.101,22)
for i in range(4):
    z=2.832-i*.037
    cord(jade,[(.082,.808,z),(-.02,.839,z+.006),(-.117,.818,z-.007),
               (-.158,.787,z-.055)],[.027,.023,.021,.015],9)
cord(rim,[(.145,.726,2.796),(.071,.749,2.861),(-.04,.77,2.85)],.032,10)
cord(rim,[(-.23,.318,2.565),(-.232,.349,2.29),(-.14,.395,1.78),
          (-.19,.477,1.29),(-.292,.501,.955)],[.043,.039,.046,.045,.029],12)
# Face with projecting cheekbones, eye sockets, forehead, moustache and beard.
head=[(3.157,0,.277,.09,.089),(3.211,0,.274,.15,.147),(3.302,0,.267,.19,.178),
      (3.388,0,.252,.212,.206),(3.451,0,.234,.211,.207),(3.51,0,.227,.208,.208),
      (3.57,0,.213,.202,.204),(3.642,0,.20,.186,.155),(3.686,0,.19,.13,.095)]
def cheek(x,f,z,a,i):
    return x,f+max(0,cos(a))*(.022*exp(-((z-3.382)/.045)**2)-.02*exp(-((z-3.448)/.026)**2))*abs(sin(4*a)),z
loft(jade,head,48,cheek)
egg(jade,0,.178,3.58,.228,.219,.181,28,-.19)
egg(jade,0,.136,3.78,.127,.126,.105,24)
egg(shade,0,.131,3.744,.145,.138,.03,24)
egg(rim,0,.135,3.761,.147,.14,.021,24)
cord(jade,[(-.196,.126,3.784),(.201,.138,3.784)],.018,10)
for k in range(17):
    a=pi*(.09+k*.051)
    b=cos(a)
    cord(jade,[(b*.197,.2+.193*sin(a),3.579+.018*abs(b)),(b*.19,.215+.153*sin(a),3.678),
               (b*.091,.15+.06*sin(a),3.732)],[.013,.018,.009],7)
loft(rim,[(3.337,0,.488,.036,.027),(3.36,0,.486,.056,.046),
          (3.402,0,.455,.039,.052),(3.499,0,.431,.022,.031)],20)
loft(jade,[(2.788,.028,.574,.011,.013),(2.875,.008,.567,.058,.052),
           (3.036,0,.512,.112,.084),(3.195,0,.446,.152,.109),
           (3.291,0,.407,.167,.088),(3.367,0,.345,.178,.066)],36)
for s in (-1,1):
    egg(jade,s*.209,.213,3.362,.046,.064,.092,16,.12)
    egg(shade,s*.223,.262,3.367,.019,.019,.047,12)
    egg(jade,s*.044,.477,3.353,.033,.032,.023,14)
    egg(shade,s*.041,.492,3.339,.014,.01,.008,12)
    cord(rim,[(s*.027,.432,3.48),(s*.08,.435,3.496),(s*.15,.383,3.486),
              (s*.196,.318,3.451)],[.011,.023,.018,.005],10)
    cord(shade,[(s*.044,.441,3.432),(s*.092,.427,3.426),(s*.142,.389,3.435)], [.004,.008,.003])
    cord(jade,[(s*.038,.448,3.416),(s*.085,.438,3.41),(s*.151,.394,3.425)], [.003,.009,.002])
    cord(rim,[(s*.002,.496,3.309),(s*.066,.503,3.293),(s*.123,.476,3.246),
              (s*.172,.418,3.142)],[.021,.034,.031,.008],10)
    for j in range(5):
        t=.019+j*.026
        cord(jade,[(s*t,.515-t*.23,3.294-t*.4),(s*t,.55-t*.29,3.19),
                   (s*t*.69,.59-t*.25,3.025),(.012+s*t*.39,.611-t*.12,2.884),
                   (.027,.575,2.799+t*.41)],[.009,.015,.012,.011,.004],7)

# Segmented stone deck, continuous curved fascia and two low safety kerbs.
family='Bridge'
for k in range(-7,8):
    h=.15+.46*cos(k*pi/14)
    block(granite if k%3==1 else light,0,k*STEP,h-.073,WIDTH,.477,.146,.009)
    for j in (-1,1):
        block(dark,j*1.052,k*STEP,h+.0005,.019,.47,.002,.0005)
        block(granite,j*1.171,k*STEP,h+.044,.109,.479,.091,.007)
        for t in (-1,1):
            block(dark,j*1.227,k*STEP+t*.142,h-.061,.012,.033,.033,.003)
for j in (-1,1):
    for k in range(15):
        a=(k-7.5)*STEP+.004
        b=a+STEP-.008
        def profile(y):
            return .15+.46*cos(pi*max(-7,min(7,y/STEP))/14)
        poly(dark if k%4==0 else granite,
             [(j*1.07+side*.121,t,profile(t)-off) for off in (.083,.307) for t in (a,b) for side in (-1,1)],
             [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],False,.005)
    block(dark,j*1.055,0,.13,.24,4.01,.448)
# One repeatable opening. Width can be adapted to an individual bay.
family='Bay'
for s in (-1,1):
    block(metal,s*1.478,.147,0,.052,.125,2.025,.004)
    block(light,s*1.554,.14,.021,.095,.224,2.207,.006)
    block(dark,s*1.601,.263,.023,.014,.031,2.108,.003)
    block(metal,0,.147,s*.981,3.005,.129,.058,.004)
    block(metal,s*.81,.171,.777,.028,.048,.397,.004)
block(granite,0,.16,-1.051,3.32,.341,.091,.008)
block(light,0,.217,1.097,3.326,.296,.105,.008)
block(metal,0,.329,1.026,3.249,.064,.046,.004)
block(brass,0,.345,-1.069,3.12,.017,.019,.002)
# Water-worn, striated Taihu stones in a cluster, rising from one shared foot.
family='Rock'
for i,(x,f,h,w) in enumerate([(-1.21,-.6,.964,.43),(-.26,-.286,1.336,.518),
                               (.57,.24,1.87,.51),(1.18,.404,.79,.353),(-.49,.44,.48,.404)]):
    def crag(X,F,Z,a,j):
        r=.048*sin(a*3+Z*6)+.033*sin(a*7+Z*9)+.021*cos(a*9-Z*14)
        return X+sin(a)*r,F+cos(a)*r,Z+.034*cos(a*4+Z*8)
    profile=[]
    for j in range(22):
        p=j/21
        width=w*(.81+.148*cos(p*13+i)+.112*sin(p*23-i))*(1-.72*p**5)
        profile.append((-.21+p*(h+.21),x+(i-1)*.065*p+.089*sin(p*8),f+.047*cos(7*p),width,width*.9))
    loft(rock if i%2==0 else slate,profile,32,crag)

# Face-aligned UVs are for a repeating quarry finish. Scale in metres.
parts=[]
for (family,mat,bevel),(vertices,faces,smooth) in buffers.items():
    name=family+'_'+mat.name
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    uv=mesh.uv_layers.new(name='Grain')
    for face,s in zip(mesh.polygons,smooth):
        face.use_smooth=s
        axis=max(range(3),key=lambda k: abs(face.normal[k]))
        for loop in face.loop_indices:
            co=mesh.vertices[mesh.loops[loop].vertex_index].co
            uv.data[loop].uv=(co[(axis+1)%3]*1.33,co[(axis+2)%3]*1.33)
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    mesh.materials.append(mat)
    obj.location=ORIGIN[family]
    if bevel and (family != 'Bay' or bevel >= .008):
        b=obj.modifiers.new('Eased edge','BEVEL')
        b.width=bevel
        b.segments=1 if family=='Bay' else 2
        b.harden_normals=True
        obj.modifiers.new('Flat panels','WEIGHTED_NORMAL')
    parts.append(obj)

def camera(name,eye,target,lens):
    cam=bpy.data.cameras.new(name)
    obj=bpy.data.objects.new(name,cam)
    scene.collection.objects.link(obj)
    obj.location=eye
    obj.rotation_euler=(Vector(target)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
    cam.lens=lens
    scene.camera=obj
    return obj

def light_at(x,y,z,energy,size,col):
    data=bpy.data.lights.new('Studio','AREA')
    obj=bpy.data.objects.new('Softbox',data)
    scene.collection.objects.link(obj)
    obj.location=(x,y,z)
    obj.rotation_euler=(Vector((0,0,2))-obj.location).to_track_quat('-Z','Y').to_euler()
    data.energy=energy
    data.shape='DISK'
    data.size=size
    data.color=col

world=bpy.data.worlds.new('Ink')
world.use_nodes=True
scene.world=world
world.node_tree.nodes['Background'].inputs[0].default_value=(.084,.113,.149,1)
light_at(-3,-4,6,410,3,(1,.875,.715))
light_at(3.5,-1,4,175,3,(.73,.83,1))
light_at(-1,2.9,5,540,2.8,(1,.81,.61))
portrait=camera('Carving',(1.39,-5.3,2.91),(0,-.12,2.21),52)
camera('Stonebridge',(6.6,-6.6,2.6),(3.3,0,.36),33)
camera('Detail',(.51,-2.14,3.19),(0,-.44,3.18),45)
scene.camera=portrait
bpy.ops.object.select_all(action='DESELECT')
for obj in parts: obj.select_set(True)
bpy.context.view_layer.objects.active=parts[0]
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'NorthCourt.blend'))
bpy.ops.export_scene.gltf(filepath=str(ROOT/'assets'/'north.glb'),export_format='GLB',
                          export_apply=True,export_yup=True,export_animations=False,
                          export_tangents=False,use_selection=True)
if '--proof' in sys.argv:
    scene.render.resolution_percentage=44
    scene.cycles.samples=6
    for name in ('Carving','Detail','Stonebridge'):
        scene.camera=bpy.data.objects[name]
        scene.render.filepath=str(OUT/(name+'.png'))
        bpy.ops.render.render(write_still=True)
