"""Editable foliage modules, metres, Z-up: blender -b -t 2 -P art/planting.py."""
import bpy
from math import cos, sin, pi, sqrt
from random import Random
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
out = Path(__file__).resolve().parents[1] / 'assets'
tau = 2*pi
vertices, faces, tints, uvs = [], [], [], []

def point(x, y, z, tint='ffffff', uv=(0, 0)):
    vertices.append((x, y, z))
    tints.append(tuple(i / 255 for i in bytes.fromhex(tint)) + (1,))
    uvs.append(uv)
    return len(vertices)-1

def face(*indices):
    faces.append(indices)

def finish(name, x, tint, two_sided=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = not two_sided
    if tint:
        attr = mesh.color_attributes.new(name='Tint', type='BYTE_COLOR', domain='POINT')
        for i, value in enumerate(tints):
            attr.data[i].color_srgb = value
        node = mat.node_tree.nodes.new('ShaderNodeVertexColor')
        node.layer_name = 'Tint'
        bsdf = mat.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Roughness'].default_value = .91
        mat.node_tree.links.new(node.outputs['Color'], bsdf.inputs['Base Color'])
    else:
        layer = mesh.uv_layers.new()
        for loop in mesh.loops:
            layer.data[loop.index].uv = uvs[loop.vertex_index]
    mesh.materials.append(mat)
    for f in mesh.polygons:
        f.use_smooth = True
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(ob)
    ob.location.x = x # separate in the Blender workbench; runtime reuses local geometry
    vertices.clear(); faces.clear(); tints.clear(); uvs.clear()
    return ob

def blade(angle, root, length, rise, width, colors, cup):
    x, y, z = root
    dx, dy = cos(angle), sin(angle)
    def p(u, v, lift, shade):
        return point(x + dx*u*length - dy*v*width, y + dy*u*length + dx*v*width,
                     z + rise*max(0, lift), colors[shade])
    a = p(0, 0, 0, 0)
    b = p(.48, 0, .38, 1)
    l = p(.52, -1, .45 + cup, 1)
    r = p(.57, 1, .48 + cup, 2)
    m = p(.83, -.63, .77 + cup, 2)
    n = p(.84, .69, .79 + cup, 2)
    t = p(1, 0, 1, 2)
    face(a,l,b); face(a,b,r); face(l,m,b); face(b,n,r); face(m,t,b); face(b,t,n)

palettes = [
    ('a95418','ed9f27','ffd383'), ('9c3526','e56549','ffac85'),
    ('631728','b53654','ed7387'), ('9c501e','e88036','ffd391'),
]
for variant, palette in enumerate(palettes):
    rng = Random(325 + variant)
    top = .305 + .01*variant
    stem = []
    for z in [0,.15,top]:
        stem.append([point(z*z*.15+.006*cos(tau*i/5),.006*sin(tau*i/5),z,'507140') for i in range(5)])
    for lo, hi in zip(stem,stem[1:]):
        for i in range(5):
            j = (i+1)%5
            face(lo[i],lo[j],hi[j],hi[i])
    for i in range(6):
        z = .035+i*.038
        blade(i*2.4,(z*z*.15,0,z),.125-.007*i,.099+rng.random()*.024,.027,
              ('35552a','537739','86a052'),-.13)
    for i in range(12):
        inner = i >= 7
        a = (i%7)*tau/(5 if inner else 7) + (.24 if inner else 0)
        blade(a,(top*top*.15,0,top+(.013 if inner else 0)),
              (.058 if inner else .083)*rng.uniform(.86,1.18),
              rng.uniform(.019,.044),.019 if inner else .025,palette,.24)
    disk = point(top*top*.15,0,top+.029,'ffd167')
    circle = [point(top*top*.15+.019*cos(tau*i/8),.019*sin(tau*i/8),top+.02,'ca7b29') for i in range(8)]
    for i in range(8): face(disk,circle[i],circle[(i+1)%8])
    finish('Flower'+str(variant),variant*.35,True,True)

for variant in range(2):
    rng = Random(482+variant)
    for i in range(9):
        a = rng.uniform(0,tau)
        x,y = rng.uniform(-.07,.07),rng.uniform(-.07,.07)
        h = rng.uniform(.07,.17)*(1+.15*variant)
        blade(a,(x,y,0),rng.uniform(.032,.12),h,rng.uniform(.006,.013),
              ('344927','607340','a1aa64') if i%3==0 else ('334d29','607e3b','8da84f'),-.52)
    finish('Grass'+str(variant),1.5+variant*.35,True,True)

# Low, closely mown lawn modules. Each tile contains folded three-dimensional
# blades in several directions, not an alpha card or a flat grass decal.
for variant in range(2):
    rng = Random(671 + variant)
    for j in range(64):
        a = rng.uniform(0, tau)
        x = ((j % 8 + rng.uniform(.08,.92))/8-.5)*.62
        y = ((j // 8 + rng.uniform(.08,.92))/8-.5)*.62
        h = (.027+.077*rng.random()**1.52) * (1+.14*variant)
        bend = rng.uniform(.012,.042)
        width = rng.uniform(.005,.013)
        dx,dy = cos(a),sin(a)
        shade = rng.choice(['73864a','829553','6f8a40','9ca958','607a43','557746'])
        a0=point(x+dy*width,y-dx*width,0,'46582e')
        a1=point(x-dy*width,y+dx*width,0,'526736')
        mid=point(x+dx*bend*.34,y+dy*bend*.34,h*.55,shade)
        edge=point(x+dx*bend*.52-dy*width*.75,y+dy*bend*.52+dx*width*.75,h*.57,shade)
        tip=point(x+dx*bend,y+dy*bend,h,shade)
        face(a0,a1,mid);face(a1,edge,mid);face(mid,edge,tip)
    finish('Lawn'+str(variant),5.7+variant*.76,True,True)

# Arched, intersecting sprays: the game supplies its alpha-cutout foliage
# atlas. The UVs and asymmetrical surfaces come from this Blender asset.
for variant in range(2):
    for i in range(6):
        rng=Random(211+i+variant*18)
        a=i*2.39996 + variant*.29
        tilt=.16+.37*sin(i*3.7+variant) if i<5 else -1.12
        roll=.47*sin(i*3.2+variant)
        hw,hh=rng.uniform(.78,1.07),rng.uniform(.81,1.06)
        grid=[]
        for row in range(3):
            v=row/2
            for col in range(3):
                u=col/2
                p=(2*u-1)*hw
                z=(2*v-1)*hh
                q=.30 - .35*p*p - .27*z*z + .11*sin(3*u+5*v+i)
                p,z=p*cos(roll)-z*sin(roll),p*sin(roll)+z*cos(roll)
                q,z=q*cos(tilt)-z*sin(tilt),q*sin(tilt)+z*cos(tilt)
                q+=.17
                grid.append(point(p*cos(a)-q*sin(a),p*sin(a)+q*cos(a),z+.14*sin(i*2),uv=(u,v)))
        for j in range(2):
            for k in range(2):
                t=j*3+k
                face(grid[t],grid[t+1],grid[t+4],grid[t+3])
    finish('Crown'+str(variant),3+variant*2.8,False,True)

# Low ochre cast concrete with real chamfers and a lighter aggregate cap.
# Along X in Blender and in glTF; the runtime fits lengths to actual ground edges.
profile=[
    (-.095,-.025,'967d5b'),(.095,-.025,'967d5b'),
    (.095,.075,'b88647'),(.078,.094,'d7b788'),
    (.061,.10,'d4be97'),(-.061,.10,'d4be97'),
    (-.078,.094,'d7b788'),(-.095,.075,'b88647'),
]
a=[point(-.5,y,z,c) for y,z,c in profile]
b=[point(.5,y,z,c) for y,z,c in profile]
for k in range(len(a)):
    j=(k+1)%len(a)
    face(a[k],a[j],b[j],b[k])
face(*reversed(a)); face(*b)
kerb=finish('Kerb',8,True)
for f in kerb.data.polygons: f.use_smooth=False

bpy.ops.wm.save_as_mainfile(filepath=str(out / 'PlantingKit.blend'), compress=True)
bpy.ops.export_scene.gltf(filepath=str(out / 'planting.glb'), export_format='GLB',
                          export_vertex_color='MATERIAL', export_yup=True)
