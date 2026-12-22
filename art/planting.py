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

# Swards, not a field of isolated spikes. The middle LOD is literally the
# first 100 blades. In the close ring 55 staggered crowns each carry a little
# fan of broad outer blades and slimmer upright shoots. 320 blades but still
# only 400 triangles in total; opaque silhouettes work without alpha overdraw.
for variant in range(2):
    for close in [False, True]:
        rng = Random(671 + variant)
        palettes = [
            ('293d27','597342','819952'),('34432c','78864e','9d9f64'),
            ('283d28','597744','81965a'),('30472c','688348','93a458'),
            ('3d4930','7a8051','a2a36b'),('2d442e','5d7951','83a26b')]
        def tiller(x,y,angle,h,width,bend,folded):
            dx,dy=cos(angle),sin(angle)
            shade=palettes[rng.randrange(len(palettes))]
            a=point(x+dy*width,y-dx*width,0,shade[0])
            b=point(x-dy*width,y+dx*width,0,shade[0])
            sweep=.22*sin(3*angle)
            tip=point(x+(dx+dy*sweep)*bend,y+(dy-dx*sweep)*bend,h,shade[2])
            if folded:
                # Lateral twist: the blade tip curls sideways from its midrib.
                shoulder=width*.78
                m=point(x+dx*bend*.24+dy*shoulder,y+dy*bend*.24-dx*shoulder,h*.63,shade[1])
                n=point(x+dx*bend*.27-dy*shoulder,y+dy*bend*.27+dx*shoulder,h*.70,shade[2])
                face(a,b,m);face(b,n,m);face(m,n,tip)
            else: face(a,b,tip)
        for j in range(100):
            x=((j%10+rng.uniform(.02,.98))/10-.5)*.62
            y=((j//10+rng.uniform(.02,.98))/10-.5)*.62
            angle=rng.uniform(0,tau)
            tiller(x,y,angle,rng.uniform(.047,.142)*(1+.13*variant),
                   rng.uniform(.006,.012),rng.uniform(.014,.047),False)
        if close:
            for j in range(55):
                x=((j%11+rng.uniform(.13,.87))/11-.5)*.617
                y=((j//11+rng.uniform(.13,.87))/5-.5)*.617
                base=rng.uniform(0,tau)
                for i in range(4):
                    angle=base+i*2.4+rng.uniform(-.2,.2)
                    tiller(x+.008*cos(angle),y+.008*sin(angle),angle,
                           (.087 if i==0 else rng.uniform(.038,.091)) + rng.uniform(0,.041),
                           rng.uniform(.0035,.0083),rng.uniform(.016,.055), i==0 and j<40)
        finish(('Lawn' if close else 'LawnMid')+str(variant),5.7+variant*.76+(0 if close else .38),True,True)

# Fluted, lightly off-axis bole. The existing white-painted foot and collision
# envelope are kept by the runtime. Baked on all trees in the shared bark batch.
rings=[]
for j,(z,rad) in enumerate([(0,1.0),(.30,.82),(.70,.61),(1,.41)]):
    ring=[]
    for i in range(7):
        a=i*tau/7 + .12*j
        r=rad*(1+.13*cos(3*a+j*.25)+.07*sin(5*a))
        ring.append(point(r*cos(a)+.22*z*z,r*sin(a)-.14*z,z,uv=(i/7,z)))
    rings.append(ring)
for low,high in zip(rings,rings[1:]):
    for i in range(7):
        j=(i+1)%7;face(low[i],low[j],high[j],high[i])
face(*rings[-1])
finish('Trunk',10,False)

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
                # Drooping outer leaders interrupt the old symmetric card fan.
                z*=.93
                z-=.115*p*p + .07*(1-v)*(1+sin(a+variant))
                p+=.085*(1-v)*sin(a*2)
                q+=.16+.11*cos(a+variant)
                grid.append(point(p*cos(a)-q*sin(a),p*sin(a)+q*cos(a),z+.14*sin(i*2),uv=(u,v)))
        for j in range(2):
            for k in range(2):
                t=j*3+k
                face(grid[t],grid[t+1],grid[t+4],grid[t+3])
    finish('Crown'+str(variant),3+variant*2.8,False,True)

# Distant silhouette keeps the three outermost whorls, with a bent ridge
# instead of the full 3x3 crown grids (12 triangles versus 48).
for variant in range(2):
    for i in range(3):
        a=i*tau/3+.32*variant
        grid=[]
        for row in range(2):
            for col in range(3):
                u=col/2;v=row
                x=(2*u-1)*(.91+.12*sin(a+variant));z=(2*v-1)*(.92+.09*cos(a))
                q=.28-.33*x*x + .24*z*sin(a+.4)
                grid.append(point(x*cos(a)-q*sin(a),x*sin(a)+q*cos(a),
                    z-.13*x*x+.13*sin(a),uv=(u,v)))
        face(grid[0],grid[1],grid[4],grid[3]);face(grid[1],grid[2],grid[5],grid[4])
    finish('CrownFar'+str(variant),13+variant*2.8,False,True)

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
