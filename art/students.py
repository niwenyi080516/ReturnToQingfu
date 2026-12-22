# Blender 4.3+ | metre scale, +Y forward, +Z up
import bpy, random
from mathutils import Vector
from mathutils.kdtree import KDTree
from math import asin, sin, cos, pi, sqrt, exp, copysign
from pathlib import Path

out = Path(__file__).resolve().parents[1] / 'assets'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
random.seed(514)
tau = pi * 2
verts, faces, colors, weights = [], [], [], []
red, dark, cream, navy, skin = '9b1938', '611531', 'f5f3ee', '182a4b', 'c79075'
bones = {'Hips': (None, 0, .88), 'Chest': ('Hips', 0, .92), 'Head': ('Chest', 0, 1.56)}
for k,s in [('L',-1),('R',1)]:
    bones.update({'Arm'+k: ('Chest', .182*s, 1.415), 'Elbow'+k: ('Arm'+k, .182*s, 1.112),
                  'Thigh'+k: ('Hips', .095*s, .88), 'Knee'+k: ('Thigh'+k, .095*s, .474),
                  'Foot'+k: ('Knee'+k, .095*s, .08)})
bpy.ops.object.armature_add()
rig = bpy.context.object
rig.name = 'Tracksuit'
bpy.ops.object.mode_set(mode='EDIT')
eb = rig.data.edit_bones
eb.remove(eb[0])
for name,(parent,x,z) in bones.items():
    b=eb.new(name)
    b.head=(x,0,z)
    b.tail=(x,0,z+(.04 if not parent else .12))
    if parent: b.parent=eb[parent]
bpy.ops.object.mode_set(mode='OBJECT')
rig.show_in_front=False
rig.data.display_type='STICK'

def rgb(c):
    return tuple(i/255 for i in bytes.fromhex(c)) if isinstance(c,str) else c

def mix(a,b,t):
    return tuple(u+(v-u)*min(1,max(0,t)) for u,v in zip(rgb(a),rgb(b)))

def point(p,c):
    verts.append(tuple(p))
    colors.append(rgb(c))
    z=p[2]
    for joint,start,end in chain:
        if z<=end:
            t=max(0,(z-start)/(end-start))
            t=t*t*(3-2*t)
            weights.append([(joint,1-t),(bones[joint][0],t)])
            break
    else: weights.append([(base,1)])
    return len(verts)-1

def bridge(rows,cap=True,loop=True):
    for a,b in zip(rows,rows[1:]):
        for i in range(0 if loop else 1,len(a)):
            faces.append((a[i-1],a[i],b[i],b[i-1]))
    if cap:
        faces.extend([tuple(reversed(rows[0])),tuple(rows[-1])])

def gauss(t):
    return exp(-t*t)

def cloth(spec,c,count,amplitude,sleeve=0,pants=0):
    # Cross-grain folds bunch diagonally at articulated joints.
    rows=[]
    for k,(lo,hi) in enumerate(zip(spec,spec[1:])):
        steps=max(3,int((hi[0]-lo[0])/.008))
        for j in range(steps+int(k==len(spec)-2)):
            u=j/steps
            h,x,y,w,d=[a+(b-a)*u for a,b in zip(lo,hi)]
            row=[]
            for i in range(count):
                a=tau*i/count
                # Broad tension lines over muscle volumes; finer folds concentrate around flexion joints.
                fold=.58*sin(5*a+10*h)+.24*sin(9*a-15*h)+.12*sin(15*a+11*h)
                if sleeve:
                    squeeze=exp(-((h-1.105)/.053)**2)+exp(-((h-.913)/.046)**2)
                    f=fold*.55+squeeze*(sin(125*h+2.4*sin(2*a))+.35*cos(86*h+4*a))
                    tint=red if h>=1.327 or h<.879 else c
                else:
                    squeeze=exp(-((h-.982)/.069)**2)+.45*exp(-((h-1.24)/.104)**2)
                    f=fold+squeeze*(sin(103*h+4*sin(a*2))+.6*cos(131*h+4*a))
                    if abs(x)<.001:
                        f*=min(1,abs(cos(a))*3)
                        f+=.48*gauss((h-1.039)/.091)*sin(85*h+8*cos(a))*abs(cos(a))
                    else:
                        # Knees and ankles compress fabric into broken diagonal folds.
                        knees=gauss((h-.458)/.075)+.72*gauss((h-.155)/.046)
                        f+=knees*(.85*sin(94*h+3.3*cos(a))+.31*sin(65*h-2*a))
                        f+=.42*sin(7*a+12*h)*gauss((h-.66)/.19)
                    tint=c
                f*=amplitude
                px=x+cos(a)*(w+f); py=y+sin(a)*(d+f)
                if pants:
                    # The upper thigh joins a single pelvis silhouette. Both
                    # inside half-rings meet at x=0 in the crotch, avoiding the
                    # separate raised hip band and intersecting trouser tubes.
                    q=max(0,min(1,(h-.765)/.084)); q=q*q*(3-2*q)
                    targetx=pants*max(0,pants*cos(a))*(.174+f)
                    targety=(.111+f)*sin(a)
                    px=px+(targetx-px)*q; py=py+(targety-py)*q
                row.append(point((px,py,h),mix(tint,'211926',max(0,-f*31))))
            rows.append(row)
    bridge(rows)

def rings(spec,c,n=28,fold=0):
    rows=[]
    for h,x,y,w,d in spec:
        row=[]
        for i in range(n):
            a=tau*i/n
            f=fold*(.54*sin(7*a+12*h)+.34*sin(11*a-29*h)+.5*sin(62*h+3*sin(3*a)))
            row.append(point((x+w*cos(a)*(1+f),y+d*sin(a)*(1+f),h+fold*.09*sin(3*a+17*h)),mix(c,'140c19',max(0,-f*2.2))))
        rows.append(row)
    bridge(rows)

def oval(x,y,z,w,d,h,c,n=12,m=8):
    rings([(z+h*sin(t),x,y,w*cos(t),d*cos(t)) for t in [-1.54+i*3.08/m for i in range(m+1)]],c,n)

def line(path,r,c,n=7):
    rows=[]
    path=list(map(Vector,path))
    v=Vector((0,0,1))
    for i,p in enumerate(path):
        axis=(path[min(i+1,len(path)-1)]-path[max(i-1,0)]).normalized()
        if abs(axis.dot(v))>.98: v=axis.orthogonal()
        u=v.cross(axis).normalized()
        v=axis.cross(u).normalized()
        rad=r[i] if isinstance(r,list) else r
        rows.append([point(p+rad*(u*cos(j*tau/n)+v*sin(j*tau/n)),c) for j in range(n)])
    bridge(rows)

def curve(ctrl,width,c,n=6,steps=12):
    path=[]
    for i in range(steps+1):
        pts=list(map(Vector,ctrl))
        while len(pts)>1: pts=[a.lerp(b,i/steps) for a,b in zip(pts,pts[1:])]
        path.append(pts[0])
    line(path,[width(i/steps) for i in range(steps+1)] if callable(width) else width,c,n)

def finish(name,skinned=False):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.validate()
    mesh.update()
    col=mesh.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='POINT')
    for i,c in enumerate(colors): col.data[i].color_srgb=(*c,1)
    for p in mesh.polygons: p.use_smooth=True
    ob=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(ob)
    mat=bpy.data.materials.new(name)
    if not mat.use_nodes: mat.use_nodes=True
    nodes=mat.node_tree.nodes
    attr=nodes.new('ShaderNodeVertexColor')
    attr.layer_name='Tint'
    bs=nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.76
    mat.node_tree.links.new(attr.outputs[0],bs.inputs['Base Color'])
    # Materials remain single draws for each part. The visible PBR response differs
    # by surface type; a matching rest-space micro-detail shader is used in Three.js.
    if name in ('PlayerHead','NiHead'):
        bs.inputs['Roughness'].default_value=.53
        bs.inputs['Subsurface Weight'].default_value=.06
        bs.inputs['Subsurface Radius'].default_value=(1.0,.48,.27)
        bs.inputs['Subsurface Scale'].default_value=.012
    elif name in ('NiHair','PlayerHair'):
        bs.inputs['Roughness'].default_value=.61
        bs.inputs['Specular IOR Level'].default_value=.24
    elif name=='NiFrames':
        bs.inputs['Roughness'].default_value=.38
        bs.inputs['Metallic'].default_value=.22
    elif name=='Uniform':
        bs.inputs['Roughness'].default_value=.82
    mesh.materials.append(mat)
    if skinned:
        groups={key:ob.vertex_groups.new(name=key) for key in bones}
        for i,ws in enumerate(weights):
            for key,w in ws:
                if w>.00001: groups[key].add([i],w,'REPLACE')
        ob.modifiers.new('Pose','ARMATURE').object=rig
        ob.parent=rig
    verts.clear(); faces.clear(); colors.clear(); weights.clear()
    return ob


def smooth_hand(start,first_face):
    # Voxel-fuse overlapping anatomical finger/palm surfaces in Blender, then
    # restore the source pigment (knuckles, nails and shading) to the new skin.
    # All of these vertices use the same forearm bone, preserving animation.
    raw=verts[start:]; tint=colors[start:]
    tree=KDTree(len(raw))
    for i,p in enumerate(raw): tree.insert(p,i)
    tree.balance()
    mesh=bpy.data.meshes.new('Palm union')
    mesh.from_pydata(raw,[],[tuple(i-start for i in f) for f in faces[first_face:]])
    mesh.update()
    temp=bpy.data.objects.new('Palm union',mesh)
    bpy.context.collection.objects.link(temp)
    bpy.ops.object.select_all(action='DESELECT');temp.select_set(True)
    bpy.context.view_layer.objects.active=temp
    mesh.remesh_voxel_size=.00135
    mesh.use_remesh_preserve_volume=True
    bpy.ops.object.voxel_remesh()
    relax=temp.modifiers.new('Skin relax','SMOOTH');relax.factor=.65;relax.iterations=2
    bpy.ops.object.modifier_apply(modifier=relax.name)
    del verts[start:]; del colors[start:]; del weights[start:]; del faces[first_face:]
    for v in temp.data.vertices:
        found=tree.find_n(v.co,4)
        if not found: c=skin
        else:
            d=[1/(.00035+r[2])**2 for r in found]; total=sum(d)
            c=tuple(sum(tint[r[1]][k]*w for r,w in zip(found,d))/total for k in range(3))
        point(v.co,c)
    for f in temp.data.polygons: faces.append(tuple(start+i for i in f.vertices))
    bpy.data.objects.remove(temp,do_unlink=True)
    if mesh.users==0: bpy.data.meshes.remove(mesh)

# Continuous track pants and raglan sleeves with blended knee / elbow weights.
base,chain='Hips',[]
for s,k in [(-1,'L'),(1,'R')]:
    x=.095*s
    base,chain='Hips',[('Foot'+k,.095,.139),('Knee'+k,.388,.56),('Thigh'+k,.825,.92)]
    leg=[(.095,0,.055,.061),(.115,0,.055,.064),(.13,.002,.064,.067),(.151,-.003,.061,.068),
         (.166,.002,.065,.069),(.235,-.002,.064,.072),(.34,-.009,.071,.086),(.408,-.004,.069,.079),
         (.444,.002,.073,.08),(.462,.004,.071,.078),(.488,.005,.073,.082),(.548,.001,.076,.089),
         (.644,0,.084,.098),(.765,0,.093,.111),(.845,0,.094,.114),(.901,0,.08,.094)]
    cloth([(h,x,y,w,d) for h,y,w,d in leg],navy,42,.0024,pants=s)
    base,chain='Foot'+k,[]
    for low,high,col,w in [(0,.016,'263145',.056),(.014,.037,'e5e3df',.057)]:
        rings([(h,x,.05,w*f,.135*f) for h,f in [(low,.96),(low+.004,1),(high-.003,1),(high,.98)]],col)
    rings([(.031,x,.05,.055,.134),(.052,x,.052,.054,.129),(.062,x,.046,.053,.122),
           (.074,x,.018,.051,.091),(.106,x,-.005,.049,.066),(.117,x,-.011,.046,.056)],cream)
    oval(x,-.071,.066,.032,.007,.02,red)
    # Molded flex channels and stitched toe cap follow the existing Foot bone.
    for j in range(9):
        y=-.059+j*.025
        w=.049*sqrt(max(0,1-((y-.05)/.128)**2))
        line([(x-w,y+.004,.012),(x,y,.011),(x+w,y+.004,.012)],.0014,'697081',5)
    curve([(x-.043,.087,.063),(x-.033,.161,.068),(x+.033,.161,.068),(x+.043,.087,.063)],
          .00085,'b7aaa1',5,14)
    for j in range(5):
        y=.064+j*.012
        line([(x+i*.027,y-.004*i,.109-j*.007-i*i*.009) for i in [-1,0,1]],.0028,'dedde2')
    for i in [-1,1]:
        curve([(x+i*.047,-.022,.078),(x+i*.057,.041,.051),(x+i*.050,.104,.056)],.0031,red)
        # Heel counter seam and outsole join use muted rubber/textile tones.
        curve([(x+i*.043,-.039,.093),(x+i*.055,-.047,.056),(x+i*.053,-.023,.038)],.0008,'c3b7af',5,12)
        for j in range(5):
            y=.064+j*.012
            oval(x+i*.027,y-i*.004,.11-j*.007-.009,.003,.0025,.0015,'bbb1ac',8,5)

    x=.182*s
    base,chain='Chest',[('Elbow'+k,1.029,1.2),('Arm'+k,1.37,1.49)]
    arm=[(.827,.045),(.875,.05),(.889,.059),(.91,.057),(.941,.063),(1.02,.068),
         (1.081,.067),(1.11,.062),(1.127,.069),(1.151,.064),(1.24,.069),(1.331,.075),(1.356,.076)]
    shoulder=[(1.319,x,0,.078,.094),(1.327,x,0,.08,.094),(1.352,x,0,.079,.094),
              (1.391,x-s*.003,0,.078,.093),(1.424,x-s*.007,0,.073,.091),
              (1.444,x-s*.014,0,.068,.082),(1.457,x-s*.022,0,.061,.076),
              (1.472,x-s*.041,0,.049,.066),(1.481,x-s*.065,0,.03,.05)]
    # A continuous sleeve/yoke shell avoids overlapping shoulder caps and
    # the old zig-zag separate stripe geometry at the bent elbow.
    sleeve_spec=[(.819,x,0,.043,.044),(.824,x,0,.047,.049),(.871,x,0,.050,.054),(.878,x,0,.047,.05),(.881,x,0,.052,.060)]+[(h,x,0,w,w*1.16) for h,w in arm if .881<h<1.319]+shoulder
    cloth(sleeve_spec,cream,68,.0030,s)
    for i in range(48):
        a=tau*i/48
        line([(x+w*cos(a),w*1.08*sin(a),z) for w,z in [(.047,.824),(.05,.871)]],.00081,'861633',4)
    base,chain='Elbow'+k,[]
    # Asymmetric palm section, tapered phalanges, finger padding and nail beds.
    hand_start=len(verts); hand_faces=len(faces)
    rings([(.729,x-.009*s,0,.015,.034),(.75,x-.005*s,0,.020,.041),
           (.779,x,0,.022,.038),(.802,x+.001*s,.002,.020,.032),
           (.817,x,.003,.018,.027),(.846,x,.002,.022,.029)],skin,26)
    for j in range(4):
        y=.028-j*.020
        tipz=[.673,.662,.668,.684][j]
        curl=[.025,.030,.033,.034][j]
        radii=[.0095,.0095,.0088,.0079][j]
        rows=[]
        for u in [0,.19,.4,.52,.69,.79,.89,.96,1]:
            z=.748 + u*(tipz-.748)
            cx=x-s*(.007+.012*u+curl*u*u*.5)
            cy=y+(j-1.5)*.0014*u-.003*u*u
            r=radii*(1-.24*u+.12*gauss((u-.43)/.08))
            r*=sqrt(max(.026,1-(max(0,u-.81)/.196)**2))
            row=[]
            for i in range(12):
                a=tau*i/12
                col=mix(skin,'aa6455',.35*gauss((u-.51)/.08)+.18*gauss((u-.78)/.08))
                col=mix(col,'edbb98',max(0,s*cos(a))*.32)
                row.append(point((cx+r*cos(a),cy+r*1.02*sin(a),z),col))
            rows.append(row)
        bridge(rows)
        oval(x-s*(.007+.012*.91+curl*.91*.91*.5)+s*.0048,
             y+(j-1.5)*.0014*.91-.003*.91*.91,tipz+.0065,
             .0024,.0044 if j<3 else .0038,.0062,'ddb09c',10,7)
        curve([(x+s*.021,y*.45,.793),(x+s*.024,y*.71,.775),(x+s*.016,y,.749)],
              lambda t:.0017*sin(pi*t)+.00015,'e0a586',5,11)
    curve([(x-.004*s,.022,.796),(x-.017*s,.048,.778),(x-.025*s,.054,.752),
           (x-.034*s,.045,.727)],lambda t:.015-.007*t,'d49a7d',12,18)
    oval(x-.031*s,.052,.735,.004,.003,.0065,'dcb19c',10,7)
    curve([(x-.015*s,.035,.788),(x-.023*s,.023,.772),(x-.024*s,-.017,.76)],
          lambda t:.00075*sin(pi*t)+.00016,'b87a63',5,10)
    smooth_hand(hand_start,hand_faces)

base,chain='Chest',[]
rings([(1.422,0,0,.084,.076),(1.49,0,0,.059,.054),(1.54,0,-.009,.041,.046),(1.595,0,-.012,.041,.044)],skin)
jacket=[(.87,.172,.11),(.884,.182,.113),(.924,.185,.118),(.941,.196,.128),(.958,.194,.127),
        (.977,.183,.119),(1.006,.191,.128),(1.033,.19,.126),(1.09,.174,.116),(1.18,.165,.111),
        (1.24,.174,.118),(1.33,.187,.125),(1.376,.195,.119),(1.417,.205,.11),(1.45,.191,.096),
        (1.467,.15,.081),(1.479,.091,.076)]
start=len(verts)
cloth([(h,0,0,w,d) for h,w,d in jacket],cream,72,.0038)
rings([(.865,0,0,.172,.116),(.872,0,0,.18,.119),(.913,0,0,.184,.123),(.918,0,0,.181,.121)],navy,44)
rings([(.911,0,0,.184,.124),(.919,0,0,.184,.124)],red,44)
for side in [-1,1]:
    # Recess between the pocket welts, with warm topstitching.
    path=[(side*.109,.101,1.096),(side*.136,.099,1.031),(side*.158,.081,.963)]
    curve(path,.0042,'7d6973',6,14)
    for off in [-.005,.005]:
        curve([(x+off,y+.001,z) for x,y,z in path],.00185,'c3b5b1',5,14)
    for j in range(10):
        u=j/10
        a,b,c=map(Vector,path)
        v=a.lerp(b,u).lerp(b.lerp(c,u),u)
        line([(v.x+side*.007,v.y+.002,v.z),(v.x+side*.0075,v.y+.002,v.z-.0021)],
             .00072,'f4e3d8',4)
# Two-prong athletic yoke continues across the back instead of stopping at the sleeve.
for side in [-1,1]:
    curve([(0,-.123,1.344),(side*.085,-.124,1.352),
           (side*.155,-.093,1.376),(side*.192,-.046,1.407)],.0026,'b93751',6,18)
# shoulder yoke, piping, zip, standing collar
rows=[]
yoke=[(1.327,.191,.128),(1.34,.194,.131),(1.39,.206,.124),(1.447,.206,.114),(1.472,.178,.104),(1.49,.11,.094),(1.496,.068,.068)]
for lo,hi in zip(yoke,yoke[1:]):
    for j in range(6):
        h,w,d=[a+(b-a)*j/6 for a,b in zip(lo,hi)]
        row=[]
        for i in range(96):
            a=tau*i/96
            f=.0014*sin(9*a+12*h)+.0026*sin(95*h+6*sin(3*a))*cos(a)**4
            row.append(point(((w+f)*cos(a),(d+f)*sin(a),h+max(0,1.42-h)*.58*abs(cos(a))),
                             mix(red,'4d1933',max(0,-f*42))))
        rows.append(row)
bridge(rows)
for side in [-1,1]:
    line([(side*w*cos(a),d*sin(a),1.326+.053*abs(cos(a))) for w,d in [(.192,.13)] for a in [pi*j/24-pi/2 for j in range(25)]],.004,navy)
rings([(1.467,0,0,.088,.083),(1.491,0,0,.083,.079),(1.509,0,0,.08,.076)],dark,40)
rings([(1.468,0,0,.089,.084),(1.499,0,0,.083,.08),(1.506,0,0,.082,.079)],red,40)
rings([(1.498,0,0,.085,.081),(1.502,0,0,.085,.081)],cream,40)
zipper=[(0,d+.005,h) for h,w,d in jacket[:-6]]+[(0,.135,1.33),(0,.13,1.39),(0,.12,1.45),(0,.098,1.49),(0,.083,1.504)]
line(zipper,.0029,'631831')
for s in [-1,1]:
    line([(s*.0032,y+.001,z) for x,y,z in zipper],.00067,'8a4148')
for j in range(115):
    z=.88+j*.0054
    for a,b in zip(zipper,zipper[1:]):
        if a[2]<=z<b[2]:
            y=a[1]+(b[1]-a[1])*(z-a[2])/(b[2]-a[2])
            line([(-.0019,y+.0027,z),(.0019,y+.0027,z+.00035)],.00055,'947e76',5)
            break
oval(0,.096,1.498,.0038,.0028,.0062,'b29e91')
line([(-.003,.098,1.498),(-.004,.109,1.473),(.004,.109,1.473),(.003,.098,1.498)],.00102,'a99b90',8)
for j in range(104):
    a=tau*j/104
    line([(.085*cos(a),.081*sin(a),1.491),(.082*cos(a),.079*sin(a),1.505)],.00055,'74132c',4)
for i in range(start,len(verts)):
    t=min(1,max(0,(verts[i][2]-.896)/.149))
    weights[i]=[('Hips',1-t),('Chest',t)]
finish('Uniform',True)

def crest_patch():
    # A soft, curved embroidered plate on the existing chest location.
    # Apply the exact supplied bell, lettering and date as a texture, not traced letters.
    verts,faces=[],[]
    div=9
    for j in range(div+1):
        for i in range(div+1):
            x=.095+(i/div-.5)*.062
            z=1.405+(j/div-.5)*.075
            d=.129*sqrt(max(0,1-(x/.206)**2))+.0039
            verts.append((x,d,z))
    for j in range(div):
        for i in range(div):
            a=j*(div+1)+i
            faces.append((a,a+div+1,a+div+2,a+1))
    mesh=bpy.data.meshes.new('Crest stitch plate')
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    uv=mesh.uv_layers.new()
    for loop in mesh.loops:
        i=loop.vertex_index%(div+1)
        j=loop.vertex_index//(div+1)
        # From the front (+Y), the camera's screen right is model -X.
        uv.data[loop.index].uv=(1-i/div,j/div)
    mat=bpy.data.materials.new('School crest • stitched')
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    links=mat.node_tree.links
    tex=nodes.new('ShaderNodeTexImage')
    tex.image=bpy.data.images.load(str(out/'school-crest.png'),check_existing=True)
    tex.image.pack()
    tex.extension='CLIP'
    bs=nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.87
    links.new(tex.outputs['Color'],bs.inputs['Base Color'])
    clip=nodes.new('ShaderNodeMath')
    clip.operation='GREATER_THAN'
    clip.inputs[1].default_value=.5
    links.new(tex.outputs['Alpha'],clip.inputs[0])
    links.new(clip.outputs[0],bs.inputs['Alpha'])
    mesh.materials.append(mat)
    ob=bpy.data.objects.new('SchoolCrest',mesh)
    bpy.context.collection.objects.link(ob)

crest_patch()


# Stylised students share a face construction. No photos or external textures.
def portrait(ni):
    # contour from chin to crown, millimetres above ground
    profile=[(1514,8,68,7),(1517,20,62,16),(1522,29,48,34),(1528,36,37,48),
             (1540,49,22,63),(1555,57,12,76),(1575,64,5,83),(1596,69,0,87),(1610,71,-3,90),
             (1625,71,-5,93),(1643,72,-6,98),(1660,72,-6,97),(1685,69,-6,91),
             (1705,61,-8,82),(1722,43,-9,59),(1734,24,-10,32),(1738,7,-10,10)]
    def shape(h):
        for i,(a,b) in enumerate(zip(profile,profile[1:])):
            if h<=b[0]:
                prev,nex=profile[max(0,i-1)],profile[min(len(profile)-1,i+2)]
                span=b[0]-a[0]
                u=(h-a[0])/span
                def interp(k):
                    left=span*(b[k]-prev[k])/(b[0]-prev[0])
                    right=span*(nex[k]-a[k])/(nex[0]-a[0])
                    return a[k]+left*u+(3*(b[k]-a[k])-2*left-right)*u*u+(2*(a[k]-b[k])+left+right)*u**3
                return interp(1)*(1 if ni else .968)+((.8 if ni else -1.6)*gauss((h-1562)/27)),interp(2),interp(3)
        return profile[-1][1:]
    def front(x,h):
        w,y,d=shape(h)
        a=abs(x)
        y+=d*max(0,1-(a/w)**2.32)**.5
        # Malar plane, bridge, cartilaginous tip, alar domes, and philtrum.
        y+=gauss(x/(10.8 if ni else 9.7))*(8.8*gauss((h-1608)/26)+10.5*gauss((h-1587)/10))
        y-=3.5*gauss(x/12)*gauss((h-1576.9)/2.4)
        y+=gauss((a-11.2)/5.5)*gauss((h-1584)/5.7)*5.6
        y-=1.7*gauss((a-15.8)/3.7)*gauss((h-1587)/7.5)
        y+=1.4*gauss((a-4.8)/2.3)*gauss((h-1567)/5.5)
        y+=gauss((a-30)/19)*(3.5*gauss((h-1640)/7)-5.5*gauss((h-1625)/9.4))
        y+=3.8*gauss((a-40)/16)*gauss((h-1605)/19)
        y-=1.7*gauss((a-23)/11)*gauss((h-1612)/6.6)
        y+=gauss(x/21)*(3.15*gauss((h-1553)/8)-1.75*gauss((h-1541)/5.6)+3.2*gauss((h-1530)/11))
        y+=1.4*gauss((a-5.2)/2.7)*gauss((h-1568)/5)
        y-=1.7*gauss((a-25)/7)*gauss((h-1552)/4.8)
        return y
    def facepoint(x,h,offset=0):
        return (x/1000,(front(x,h)+offset)/1000,h/1000)
    rows=[]
    count=112
    levels=list(range(1514,1671,2))
    for h in sorted(set(levels+[p[0] for p in profile])):
        w,y,d=shape(h)
        row=[]
        for j in range(count//2+24):
            a=tau*j/count if j<=count//2 else pi+pi*(j-count//2)/24
            x=w*cos(a)
            depth=front(x,h) if j<=count/2 else y+d*sin(a)
            tone='d9aa92' if ni else 'd2a187'
            if j<=count/2:
                tone=mix(tone,'ce716a',.22*gauss((abs(x)-43)/19)*gauss((h-1594)/15))
                tone=mix(tone,'894d3c',.19*gauss((abs(x)-32)/19)*gauss((h-1624)/11)+.24*gauss(x/15)*gauss((h-1579)/4))
                tone=mix(tone,'924e46',.20*gauss(x/24)*gauss((h-1552)/9))
                tone=mix(tone,'f6c5a1',.24*gauss((abs(x)-29)/18)*gauss((h-1607)/10)
                                      +.15*gauss(x/11)*gauss((h-1599)/18))
                tone=mix(tone,'674b49',.13*gauss((abs(x)-37)/19)*gauss((h-1612)/4.7))
            row.append(point((x*.001,depth*.001,h*.001),tone))
        rows.append(row)
    bridge(rows)
    for s in [-1,1]:
        pinna(s)
        # Almond eye surface, iris, lids and arched brows
        def eye(t,u):
            x=32+t*15.4
            h=1622+1.6*t+(1-t*t)*(-4.2+11*u)
            return facepoint(s*x,h,.6+4.3*(1-t*t)*sin(pi*u))
        ts=[i/20 for i in range(-20,21)]
        eyeRows=[]
        for j in range(11):
            row=[]
            for t in ts:
                p=eye(t,j/10)
                dist=sqrt((t*15.4+.85)**2+(p[2]*1000-1623.1)**2)
                # Dark brown iris radial pigment and shaded sclera, no pure white disks.
                polar=__import__('math').atan2(p[2]*1000-1623.1,t*15.4+.85)
                iris=mix('2e211c','785039',.24+.28*(1-j/10)+.18*sin(polar*34)+.08*sin(polar*57))
                sclera=mix('ded9d3','b88d86',.30*abs(t)**3+.19*(j/10)**3)
                col='0e0d10' if dist<3.6 else iris if dist<6.0 else '342924' if dist<6.25 else sclera
                row.append(point(p,col))
            eyeRows.append(row[::(-s)])
        bridge(eyeRows,False,False)
        for u,c,r in [(1,'59443f',.00068),(0,'b37d71',.00036)]:
            line([eye(t,u) for t in ts[::2]],[r*(1-.72*t*t) for t in ts[::2]],c)
        x,y,z=eye(s*.15,.69)
        oval(x,y+.0003,z,.00062,.00029,.00082,'f5f0ec',8,5)
        x,y,z=eye(-s*.09,.32)
        oval(x,y+.00025,z,.00051,.00044,.00054,'d9c0ad',7,4)
        line([facepoint(s*(32+t*14),1632+1.4*t-4*t*t,.4) for t in ts[::4]],.00043,'995b46')
        line([facepoint(s*(32+t*21),1643+1.4*t-3.6*t*t,1.3) for t in ts[::4]],
             [.00135*(1-.48*t*t-.25*t) for t in ts[::4]],'533b32',8)
        # Recessed elliptical nostril under the ala (rather than a drawn line).
        nostril=[]
        for j in range(5):
            row=[]
            v=j/4
            for t in ts[::2]:
                x=s*(9.0+4.15*t)
                h=1580.9+.42*t+(2*v-1)*1.28*sqrt(max(.001,1-t*t))
                c=mix('744c45','b37f71',.45*abs(t)+.18*v)
                row.append(point(facepoint(x,h,.45),c))
            nostril.append(row[::-s])
        bridge(nostril,False,False)
        curve([facepoint(s*15.1,1582.8,.15),facepoint(s*16.4,1586.8,.65),facepoint(s*13.5,1591.9,.2)],.00045,'b58172',5,10)
        for q in range(23):
            t=q/11-1
            xx=32+t*18
            zh=1643+1.4*t-3.6*t*t
            curve([facepoint(s*(xx-1.2),zh-.9,.94),
                   facepoint(s*xx,zh+.6,1.9),
                   facepoint(s*(xx+1.8),zh+1.65,1.8)],.00024,'45322a',4,5)
    # Volume of the vermilion border: taper at oral commissures, upper bow,
    # fuller lower pad, damp seam, all as a smooth continuous lip ribbon.
    liprows=[]
    for j in range(13):
        u=j/12
        row=[]
        for t in ts:
            x=(22.8 if ni else 21.9)*t
            taper=(max(0,1-t*t))**.7
            seam=1553+(3.4 if ni else 1.9)*t*t-.72*gauss(t/.19)
            upper=(2.4+1.65*gauss((abs(t)-.28)/.23))*taper
            lower=4.25*taper
            h=seam+(u-.5)*2*(upper if u>.5 else lower)
            protrusion=.35+2.2*taper*sin(pi*u)+.8*taper*gauss((u-.29)/.17)
            tint=mix('98615e','b17870',.35+.39*sin(pi*u))
            tint=mix(tint,'684442',.64*gauss((u-.5)/.055))
            tint=mix(tint,'c99180',.45*abs((u-.5)*2)**4+.30*abs(t)**4)
            row.append(point(facepoint(x,h,protrusion),tint))
        liprows.append(row)
    bridge(liprows,False,False)

    if ni:
        finish('NiHead')
        return
    # Preserve the complete eye / lip topology during independent hair LOD.
    finish('PlayerHead')
    # Sculpt low-profile, flattened lock cards with a rounded cross-section.
    # A narrow thickness keeps the hairstyle compact rather than tube-like.
    def lock(ctrl,width,shade,steps=17,thickness=.36):
        arc=[]
        for j in range(steps+1):
            q=list(map(Vector,ctrl)); u=j/steps
            while len(q)>1: q=[a.lerp(b,u) for a,b in zip(q,q[1:])]
            arc.append(q[0])
        rows=[]
        for j,p in enumerate(arc):
            t=j/steps; tangent=(arc[min(j+1,steps)]-arc[max(0,j-1)]).normalized()
            normal=Vector((p.x,p.y+.008,p.z-1.648)).normalized()
            side=normal.cross(tangent).normalized()
            if side.length<.01: side=tangent.orthogonal().normalized()
            up=tangent.cross(side).normalized();w=width(t)
            row=[]
            for k in range(8):
                a=tau*k/8
                q=p+w*cos(a)*side+w*thickness*sin(a)*up
                c=mix(shade,'55443d',.055+.08*max(0,sin(a))+.035*sin(9*t+5*a))
                row.append(point(q,c))
            rows.append(row)
        bridge(rows)
    # Skull cap follows the nape and temples.
    rows=[]
    for j in range(18):
        row=[]
        for i in range(64):
            a=tau*i/64
            edge=1.621+.054*sin(a)+.0026*sin(7*a)+.0035*sin(3*a+.35)
            t=(edge-1.638)/.122
            phi=(1-j/17)*asin(t)+j/17*1.55
            z=1.638+.117*sin(phi)
            w,y,d=shape(min(1737,max(1514,z*1000)))
            margin=.0047+.0012*sin(13*a+1.4)*sin(pi*j/17)
            xrad=max(.083*cos(phi),w*.001+margin if z<1.739 else 0)
            yrad=max(.107*cos(phi),d*.001+margin if z<1.739 else 0)
            hairTone=mix('1b171b','292329',.31+.12*sin(47*a+5*.1*j))
            row.append(point((xrad*cos(a),-.007+yrad*sin(a),z),hairTone))
        rows.append(row)
    bridge(rows,False)
    for s in [-1,1]:
        for i in range(23):
            a=pi*(i/22)
            u=sin(a)
            v=cos(a)
            length=random.uniform(-.005,.008)
            ctrl=[(-.008*s,-.018,1.755),(.056*s*u,.078*v,1.76+random.uniform(-.004,.005)),
                  (.088*s*u,-.006+.112*v,1.701+random.uniform(-.008,.007)),(.085*s*u,-.008+.108*v,1.633+.058*v+length),
                  (.071*s*u,-.008+.085*v,1.612+.062*v+length*1.7)]
            lock(ctrl,lambda t:.00035+.0072*sin(pi*t)**.82,random.choice(['211d22','261f23','19171c','2d272a']))
            for q in range(1):
                    drift=random.uniform(-.003,.003)
                    path=[(s*.008,.004,1.749),(.060*s*u,.078*v+drift,1.751+drift),
                          (.088*s*u,-.011+.108*v+drift,1.688+length),
                          (.087*s*u,.105*v+drift,1.644+.042*v-length),
                          (.073*s*u,-.002+.092*v,1.621+.063*v+drift)]
                    curve(path,lambda t:.00006+.00036*sin(pi*t),random.choice(['302a30','201e20','17161b']),5,13)
        for i in range(19):
            t=i/18
            end=.005+t*.074
            path=[(-.038,.031,1.725),(-.028,.103,1.739),
                      (s*end*.88,.108-.009*t,1.694+.031*t),
                      (s*end+.017,.094-.04*t,1.658+.015*sin(7*t)+random.uniform(-.004,.005))]
            lock(path,lambda u:.00028+(.0036+.0082*t)*sin(pi*u)**.85,
                  random.choice(['201a21','1f191e','30262a','252026']),16,.29)
    finish('PlayerHair')



def pinna(s):
    # Inset concha surrounded by a curled helix, antihelix, tragus and lobule.
    def p(u,v,d=0):
        return Vector((s*(70+u*.45+d)*.001, (.44*v*.12-u)*.001, (1603+v)*.001))
    rows=[]
    for j in range(19):
        radius=.035+j*.965/18
        row=[]
        for i in range(40):
            a=tau*i/40
            u=radius*(14+3*sin(a))*cos(a)
            v=radius*27*sin(a)
            c=mix('984e3c','d8977c',min(1,radius*1.25))
            d=4+4*gauss((radius-.78)/.23)-3*gauss(radius/.35)
            row.append(point(p(u,v,d),c))
        rows.append(row[::s])
    bridge(rows,False)
    oval(s*.07,-.001,1.602,.007,.014,.026,'b77862',18)
    oval(s*.071,.004,1.582,.006,.009,.008,'d19275')
    line([p(14*cos(a),25*sin(a),7) for a in [2.65-i*.124 for i in range(32)]],.00255,'d39879',9)
    for uv in [[(-5,-12),(10,-8),(4,12),(-2,17)],[(6,7),(4,15),(9,17)],[(-9,-4),(-3,1),(-8,5)]]:
        curve([p(u,v,8.3) for u,v in uv],lambda t:.001+.001*sin(t*pi),'cd8c72')
    oval(s*.076,.006,1.599,.0016,.0039,.0032,'975444')

def spectacles():
    metal,trim='3a3231','bba28b'
    for s in [-1,1]:
        lens=[]
        for i in range(73):
            a=tau*i/72
            x=34+(27.4+1.3*sin(a))*copysign(abs(cos(a))**.55,cos(a))
            z=1615+20.5*copysign(abs(sin(a))**.63,sin(a))
            lens.append((x*s*.001,.107-.00000275*x*x+.00008*(z-1615),z*.001))
        line(lens,[.00097+.00077*max(0,sin(tau*i/72)) for i in range(73)],metal,10)
        line([(x,y+.00074,z) for x,y,z in lens[36:]],.00028,'75665c')
        curve([(s*.059,.098,1.63),(s*.077,.096,1.631),(s*.072,.019,1.632),(s*.078,-.014,1.626)],.00161,metal,9)
        curve([(s*.077,-.006,1.629),(s*.079,-.019,1.626),(s*.073,-.029,1.606)],.0022,'211c20')
        oval(s*.064,.097,1.63,.004,.003,.002,metal)
        oval(s*.064,.0997,1.63,.0012,.0006,.00066,trim)
        curve([(s*.007,.107,1.617),(s*.011,.097,1.618),(s*.009,.095,1.61)],.00073,trim)
        oval(s*.01,.094,1.61,.0014,.0028,.0046,'b38a74')
    curve([(-.008,.107,1.628),(0,.11,1.631),(.008,.107,1.628)],.00118,metal,9)
    finish('NiFrames')

def coiffure():
    # Fully enclosed undercut. Lower the edge behind the mastoid and carve
    # the hairline around each ear. Lift the part, then sweep across the crown.
    def scalp(a,t):
        edge=1610+53*sin(a)+7*gauss(cos(a)/.3)+13*gauss((sin(a)+.09)/.24)
        phi=asin((edge-1640)/117)
        phi+=t*(pi*.5-phi)
        x=83*cos(a)*cos(phi)
        y=-7+111*sin(a)*cos(phi)
        z=1640+114*sin(phi)
        return Vector((x,y,z))
    rows=[]
    for j in range(42):
        row=[]
        for i in range(128):
            a=tau*i/128
            p=scalp(a,j/42)
            row.append(point(p*.001,mix('12131b','29232a',.36+.18*sin(a*67+j*.23))))
        rows.append(row)
    bridge(rows)
    # Layered tapered locks, with the fine ridges running along the shaft.
    def tuft(ctrl,width,thickness,normal,c,steps=17,n=10,fly=0):
        rows=[]
        arc=[]
        for j in range(steps+1):
            u=j/steps
            q=list(map(Vector,ctrl))
            while len(q)>1: q=[a.lerp(b,u) for a,b in zip(q,q[1:])]
            arc.append(q[0])
        fibres=[[] for _ in range(fly)]
        for j,p in enumerate(arc):
            v=j/steps
            tang=(arc[min(j+1,steps)]-arc[max(0,j-1)]).normalized()
            side=Vector(normal).cross(tang).normalized()
            up=tang.cross(side)
            t=.006+sin(pi*(v*.87+.13))**.81
            row=[]
            for k in range(n):
                a=tau*k/n
                q=p+t*(width*cos(a)*side+thickness*sin(a)*up)
                tint=mix(c,'65554e',.045*(1+cos(7*a))+.13*gauss((v-.37)/.22)*max(0,sin(a)))
                row.append(point(q*.001,tint))
            rows.append(row)
            for k,path in enumerate(fibres):
                u=(k+.5)*2/fly-1
                off=u+.12*sin(8*v+k)
                pt=p+side*(off*width*t+u*4*v*v)+up*(thickness*t*sqrt(max(0,1-off*off))+.6+.55*sin(k+v*6))
                path.append(pt*.001)
        bridge(rows)
        for k,path in enumerate(fibres):
            line(path,[.00003+.00024*sin(pi*j/steps) for j in range(steps+1)],random.choice(['211f24','343039','13131b','242532']),4)
    shades=['15151c','191922','242127','17151b','211f22']
    for j in range(68):
        a=tau*j/68
        if sin(a)>.62: continue
        end=random.uniform(-.05,.082)
        lean=random.uniform(.03,.26)
        path=[]
        for k in range(6):
            v=k/5
            ang=a+lean*(1-v)
            p=scalp(ang, .94*(1-v)+v*end)
            normal=Vector((cos(ang),sin(ang),.15))
            p+=normal*(1.9+sin(pi*v)*6.8+random.random()*1.6)
            path.append(p)
        tuft(path,random.uniform(5,9),3.6,(cos(a),sin(a),.3),random.choice(shades),13,7,1)
    # Clumps are asymmetrical on either side of the part. Ends skim the rims.
    locks=[
      [(14,0,1744),(58,12,1752),(104,54,1693),(79,51,1652),(71,35,1603)],
      [(16,6,1746),(49,42,1758),(90,77,1693),(80,59,1661),(70,49,1616)],
      [(17,16,1746),(57,75,1754),(64,105,1684),(78,76,1671),(68,58,1627)],
      [(14,13,1740),(33,100,1750),(47,108,1672),(62,100,1662),(64,78,1634)],
      [(14,23,1742),(10,87,1737),(36,126,1672),(57,100,1657),(61,82,1640)],
      [(14,31,1733),(0,108,1714),(21,121,1679),(43,112,1642),(52,91,1640)],
      [(12,38,1735),(-5,109,1701),(6,119,1669),(30,112,1649),(36,98,1638)],
      [(10,14,1738),(-48,23,1771),(-97,49,1705),(-94,48,1659),(-72,40,1605)],
      [(14,4,1742),(-18,10,1775),(-99,88,1722),(-86,76,1665),(-71,47,1623)],
      [(12,8,1740),(-27,47,1770),(-75,103,1711),(-76,85,1657),(-82,45,1638)],
      [(12,20,1740),(-29,51,1770),(-54,135,1692),(-67,96,1649),(-82,61,1638)],
      [(15,21,1739),(-28,66,1770),(-35,134,1695),(-58,109,1645),(-80,68,1638)],
      [(15,23,1741),(-25,81,1760),(-23,126,1682),(-38,121,1641),(-73,80,1630)],
      [(11,22,1738),(-15,71,1758),(-11,137,1672),(-26,121,1640),(-51,99,1633)],
      [(10,24,1736),(1,95,1737),(-9,138,1661),(-15,117,1648),(-35,107,1629)],
      [(9,36,1734),(-10,110,1721),(18,121,1651),(0,124,1633),(-18,113,1616)],
    ]
    for i,guide in enumerate(locks):
        narrow=i in [5,6,15]
        for q in range(3 if not narrow else 2):
            delta=(q-1.5)*3.3
            ctrl=[(x+delta+random.uniform(-3,3),y+random.uniform(-2,3),z+random.uniform(-4,5)) for x,y,z in guide]
            tuft(ctrl,random.uniform(4,7.8) if not narrow else 2.3,3.2 if not narrow else 1.25,(0,1,.31),random.choice(shades),18,10,3)
    # The fringe curls back above the temples. Fine loose hairs break the outer silhouette.
    for i in range(19):
        s=random.choice([-1,1])
        y=random.uniform(15,70)
        d=random.uniform(-7,7)
        tuft([(14,y,1729),(8+54*s,y+17,1778+d),(109*s,y-5,1695+d),(73*s,y-8,1624+d)],
             random.uniform(.15,.64),.21,(0,1,.42),random.choice(shades),16,4)
    for i in range(10):
        a=random.uniform(-5,5)
        tuft([(26,9,1728),(9,28,1772+a),(-22,19,1751+a),(-54+a,10,1741+a)],1.5,1,(0,1,.25),random.choice(shades),12,6)
    finish('NiHair')

portrait(False)
portrait(True)
coiffure()
spectacles()

def export():
    bpy.context.view_layer.objects.active=rig
    bpy.ops.export_scene.gltf(filepath=str(out/'students.glb'),export_format='GLB',
                              export_vertex_color='ACTIVE',export_texcoords=True,
                              export_animations=False,export_yup=True)

def studio():
    bpy.data.objects['PlayerHead'].hide_set(True)
    bpy.data.objects['PlayerHead'].hide_render=True
    bpy.data.objects['PlayerHair'].hide_set(True)
    bpy.data.objects['PlayerHair'].hide_render=True
    bpy.ops.object.select_all(action='DESELECT')
    rig.hide_set(True)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.color_type='VERTEX'
            view.shading.light='STUDIO'
            view.shading.show_cavity=True
            view.shading.cavity_type='WORLD'
            view.overlay.show_overlays=False
            view.region_3d.view_location=(0,0,1.55)
            view.region_3d.view_distance=.77
            view.region_3d.view_rotation=Vector((.17,-1,-.015)).to_track_quat('-Z','Y')
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Schoolmates.blend'),compress=True)

def stats():
    total=0
    for ob in bpy.context.scene.objects:
        if ob.type!='MESH': continue
        n=sum(len(p.vertices)-2 for p in ob.data.polygons)
        print(ob.name,n,flush=True)
        if ob.name!='PlayerHead': total+=n
    print('NPC triangles',total,flush=True)

def simplify(ob,limit):
    count=sum(len(p.vertices)-2 for p in ob.data.polygons)
    if count<=limit: return
    bpy.context.view_layer.objects.active=ob
    mod=ob.modifiers.new('Game mesh','DECIMATE')
    mod.ratio=limit/count
    mod.use_collapse_triangulate=True
    if ob.modifiers[0]!=mod:
        bpy.ops.object.modifier_move_to_index(modifier=mod.name,index=0)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    ob.data.validate()
    ob.data.update()

def runtime():
    objects=bpy.data.objects
    objects['PlayerHead'].hide_set(False)
    objects['PlayerHead'].hide_render=False
    objects['PlayerHair'].hide_set(False)
    objects['PlayerHair'].hide_render=False
    rig.hide_set(False)
    for name,limit in [('NiHead',24500),('NiHair',21000),('NiFrames',3000),('Uniform',36000),('PlayerHead',22500),('PlayerHair',13900)]:
        ob=objects[name]
        simplify(ob,limit)
        if name.startswith('Ni') or name in ('Uniform','PlayerHead','PlayerHair'):
            distant=ob.copy()
            distant.data=ob.data.copy()
            distant.name=name+'Far'
            bpy.context.collection.objects.link(distant)
            simplify(distant,{'NiHead':4200,'NiHair':4100,'NiFrames':660,'Uniform':12600,'PlayerHead':3750,'PlayerHair':2350}[name])
    stats()
    export()

stats()
studio()
runtime()


# v1.17.1 face-only revision: exact published v1.16.0 runtime face islands.
# The pinned asset can be read from Git, or supply an archived assets folder
# with QINGFU_V116_ASSETS when generating from a shallow checkout.
import os, sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from restore_faces import restore
from restore_face_projects import update_project
legacy=os.getenv('QINGFU_V116_ASSETS')
restore(Path(legacy) if legacy else None,out,files=('students',))
update_project('students',out)
