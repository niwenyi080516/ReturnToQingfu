"""Non-destructive Blender shape keys. Coordinates in metres, Z up, +Y forward."""
from math import exp, sin, cos
import bpy, json, struct
from mathutils import Vector


def smooth(t):
    t = max(0., min(1., t))
    return t*t*(3-2*t)


def fit(v, skin):
    x,y,h = v
    side = -1 if x < 0 else 1
    a = abs(x)
    if skin:
        return v
    # Narrow the crown of the sleeve and drop the outer shoulder. Add
    # compression folds above the cuff and on the inside of the elbow.
    if h > .82 and a > .10:
        d = a-.182
        w = smooth((a-.135)/.052)
        cap = smooth((h-1.285)/.15)
        folds = (.004*sin(130*h+24*y+15*d)*exp(-((h-1.115)/.061)**2)
                 +.0035*sin(156*h-28*d+17*y)*exp(-((h-.927)/.051)**2))
        m = w*(folds/.070-.085*cap)
        return (x+side*(d*m-.006*w*cap), y*(1+m), h-.015*w*cap)
    if .13 < h < .69:
        # Trouser fabric gathers behind the knee and just above each shoe.
        d = a-.095
        fold = (.0045*exp(-((h-.465)/.076)**2)*sin(107*h+24*d+20*y)
                +.004*exp(-((h-.185)/.054)**2)*sin(144*h-18*y+29*d))
        m = fold/.08*smooth((h-.13)/.035)*smooth((a-.012)/.03)
        return (x+side*d*m,y*(1+m),h)
    return v


def grip(v, skin):
    x,y,h = v
    if not skin or h >= .815:
        return v
    s = -1 if x < 0 else 1
    # Curve the four fingers along the arc of the knuckles. Keep fingertip
    # padding and the nail bed on the same cross section as the finger.
    t = max(0., .748-h)
    q = smooth((.815-h)/.075)
    thumb = smooth((y-.034)/.011)
    k = 29-115*y
    angle = k*t
    offset = abs(x)-(.175-.34*t)
    dx = .175-(1-cos(angle))/k+offset*cos(angle)
    z = .748-sin(angle)/k-offset*sin(angle)
    hand = max(0., min(1., t/.013))*(1-thumb)
    return (s*(abs(x)+(dx-abs(x))*hand+.013*q),
            y*(1-.12*q)-.016*thumb*q, h+(z-h)*hand-.006*thumb*q)


def eyes(mesh):
    # Only the isolated eye, catchlights and lash line move. No deformation
    # of the surrounding face, glasses, brows or temples.
    parent = list(range(len(mesh.vertices)))
    def root(i):
        while i != parent[i]:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    for e in mesh.edges:
        i,j = e.vertices
        parent[root(i)] = root(j)
    groups = {}
    for v in mesh.vertices:
        groups.setdefault(root(v.index), []).append(v)
    lids, iris = set(), set()
    for group in groups.values():
        if not all(.014<abs(v.co.x)<.051 and v.co.y>.058 and 1.614<v.co.z<1.631 for v in group):
            continue
        ids = {v.index for v in group}
        lids.update(ids)
        if min(v.co.z for v in group)<1.6195 and max(v.co.z for v in group)>1.627:
            iris.update(ids)
    return lids, iris


def sculpt(ob, skin=None):
    mesh = ob.data
    if skin is None:
        skin = [c.color[0]>.32 and c.color[1]-c.color[2]>.03 and c.color[0]-c.color[1]>.12
                for c in mesh.color_attributes['Tint'].data]
    ob.shape_key_add(name='Basis')
    for label,fn in [('Tailoring',fit),('Grip',grip)]:
        key = ob.shape_key_add(name=label,from_mix=False)
        for i,vert in enumerate(mesh.vertices):
            key.data[i].co = fn(vert.co,skin[i])
        key.value = 1 if label=='Tailoring' else .27


def blink(ob):
    lids,iris = eyes(ob.data)
    ob.shape_key_add(name='Basis')
    key = ob.shape_key_add(name='Blink',from_mix=False)
    for i in lids:
        p = key.data[i].co
        t = (abs(p.x)-.032)/.0154
        p.z = 1.622+.0016*t-.002*(1-t*t)+(p.z-1.623)*.075
        if i in iris: p.y -= .006
    return iris


def preview(ob):
    ob.data = ob.data.copy()
    face = ob.name.startswith('PlayerHead')
    if face: blink(ob)
    else: sculpt(ob)
    mat = ob.data.materials[0].copy()
    ob.data.materials[0] = mat
    mat.name = 'MAT_Skin_Student' if face else 'MAT_Fabric_Tracksuit'
    nodes,link = mat.node_tree.nodes, mat.node_tree.links.new
    bs = next(n for n in nodes if n.type=='BSDF_PRINCIPLED')
    bs.inputs['Roughness'].default_value = .52 if face else .79
    if face:
        bs.inputs['Subsurface Weight'].default_value = .105
        bs.inputs['Subsurface Scale'].default_value = .003
        bs.inputs['Subsurface Radius'].default_value = (1.,.47,.26)
    else:
        bs.inputs['Sheen Weight'].default_value = .21
    tex = nodes.new('ShaderNodeTexCoord')
    tex.location = (-950,-340)
    grain = nodes.new('ShaderNodeTexNoise')
    grain.location = (-720,-340)
    grain.inputs['Scale'].default_value = 1160 if face else 460
    grain.inputs['Detail'].default_value = 2
    bump = nodes.new('ShaderNodeBump')
    bump.location = (-410,-335)
    bump.inputs['Distance'].default_value = .00011 if face else .00026
    bump.inputs['Strength'].default_value = .23
    link(tex.outputs['Object'],grain.inputs['Vector'])
    link(grain.outputs['Fac'],bump.inputs['Height'])
    link(bump.outputs['Normal'],bs.inputs['Normal'])


def bake(path):
    # Add sparse glTF morph targets to the shipped LODs. Keep the original
    # bind buffers, vertex colours, bone weights, materials and atlas intact.
    blob = path.read_bytes()
    n, = struct.unpack_from('<I',blob,12)
    doc = json.loads(blob[20:20+n])
    acc,views = doc['accessors'],doc['bufferViews']
    extra = doc['asset'].setdefault('extras',{})
    na,nv,nb = extra.setdefault('beforeTailoring',[len(acc),len(views),doc['buffers'][0]['byteLength']])
    del acc[na:]
    del views[nv:]
    data = bytearray(blob[28+n:28+n+nb])

    def read(i,fmt):
        a = acc[i]
        b = views[a['bufferView']]
        start = b.get('byteOffset',0)+a.get('byteOffset',0)
        return list(struct.iter_unpack(fmt,data[start:start+struct.calcsize(fmt)*a['count']]))

    def add(raw):
        data.extend(bytes(-len(data)%4))
        views.append(dict(buffer=0,byteOffset=len(data),byteLength=len(raw)))
        data.extend(raw)
        return len(views)-1

    def sparse(rows):
        active = [i for i,row in enumerate(rows) if any(abs(x)>1e-7 for x in row)]
        assert active and len(rows)<65536
        ids = add(struct.pack('<%dH'%len(active),*active))
        values = add(b''.join(struct.pack('<3f',*rows[i]) for i in active))
        acc.append(dict(componentType=5126,count=len(rows),type='VEC3',
                        min=list(map(min,zip(*rows))),max=list(map(max,zip(*rows))),
                        sparse=dict(count=len(active),indices=dict(bufferView=ids,componentType=5123),
                                    values=dict(bufferView=values))))
        return len(acc)-1

    for node in doc['nodes']:
        name = node['name']
        if not name.startswith(('Uniform','NiHead','PlayerHead')): continue
        m = doc['meshes'][node['mesh']]
        p = m['primitives'][0]
        attrs = p['attributes']
        pts = [(x,-z,y) for x,y,z in read(attrs['POSITION'],'<3f')]
        indices = [i for i, in read(p['indices'],'<H')]
        mesh = bpy.data.meshes.new('Bake')
        mesh.from_pydata(pts,[],list(zip(indices[::3],indices[1::3],indices[2::3])))
        mesh.update()
        ob = bpy.data.objects.new('Bake',mesh)
        if name.startswith('Uniform'):
            sculpt(ob,[r>.32 and g-b>.03 and r-g>.12 for r,g,b in read(attrs['COLOR_0'],'<3f')])
        else:
            iris = blink(ob)
            print(name,'iris vertices',len(iris))
            assert iris
            attrs['_IRIS'] = len(acc)
            acc.append(dict(bufferView=add(struct.pack('<%df'%len(pts),*(i in iris for i in range(len(pts))))),
                            componentType=5126,count=len(pts),type='SCALAR'))
        keys = list(mesh.shape_keys.key_blocks)
        m.setdefault('extras',{})['targetNames'] = [k.name for k in keys[1:]]
        m['weights'] = [0.]*(len(keys)-1)
        p['targets'] = []
        for key in keys[1:]:
            def convert(v): return (v.x,v.z,-v.y)
            target = dict(POSITION=sparse([convert(v.co-u.co) for u,v in zip(keys[0].data,key.data)]))
            if key.name!='Blink':
                base,detail = keys[0].normals_vertex_get(),key.normals_vertex_get()
                target['NORMAL'] = sparse([convert(Vector(detail[i:i+3])-Vector(base[i:i+3])) for i in range(0,len(base),3)])
            p['targets'].append(target)
        bpy.data.objects.remove(ob)
        bpy.data.meshes.remove(mesh)
    data.extend(bytes(-len(data)%4))
    doc['buffers'][0]['byteLength']=len(data)
    header=json.dumps(doc,separators=(',',':')).encode()
    header+=b' '*(-len(header)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(data),len(header),b'JSON')+
                     header+struct.pack('<I4s',len(data),b'BIN\0')+data)
