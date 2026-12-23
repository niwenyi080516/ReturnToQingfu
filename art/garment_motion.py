"""Blender 4.3+: procedural, editable pose-space compression for the original uniform.
blender -b -t 2 -P art/garment_motion.py
blender -b assets/GarmentMotion.blend -t 2 -P art/garment_motion.py -- --rebake
Rebake reads the edited keys, not the procedural defaults. Neither path rewrites
the production portrait geometry, pigments, animations, skeleton, or bind matrices.
"""
import bpy,struct,math,sys
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1];sys.dont_write_bytecode=True;sys.path.insert(0,str(ROOT/'art'))
from restore_faces import Glb
assets=ROOT/'assets';path=assets/'students.glb';glb=Glb(path.read_bytes());g=glb.g
parts=['Uniform','UniformFar'];keys=['SleeveL','SleeveR','TrouserL','TrouserR']
def owner(n):return g['meshes'][next(o['mesh'] for o in g['nodes'] if o['name']==n)]
if 'QF_GarmentMotion' in g.get('extras',{}):
    A,V=g['extras']['QF_GarmentMotion'];g['accessors']=g['accessors'][:A];g['bufferViews']=g['bufferViews'][:V];glb.views=glb.views[:V]
    for n in parts:
        o=owner(n);p=o['primitives'][0];o['extras']['targetNames']=o['extras']['targetNames'][:-4];o['weights']=o['weights'][:-4];p['targets']=p['targets'][:-4]
g.setdefault('extras',{})['QF_GarmentMotion']=[len(g['accessors']),len(glb.views)]
rebake='--rebake' in sys.argv
if not rebake:bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
def smooth(x):x=max(0,min(1,x));return x*x*(3-2*x)
def xyz(v):return (v[0],v[2],-v[1])
def zup(v):return (v[0],-v[2],v[1])
def vecbytes(vs):return b''.join(struct.pack('<3f',*v) for v in vs)
def view(data):
    glb.views.append(data);g['bufferViews'].append(dict(buffer=0,byteLength=len(data)));return len(glb.views)-1
def acc(ids,vals,N,bounds):
    i=view(struct.pack('<'+'H'*len(ids),*ids));v=view(vecbytes(vals));a=dict(componentType=5126,count=N,type='VEC3',
        sparse=dict(count=len(ids),indices=dict(bufferView=i,componentType=5123),values=dict(bufferView=v)))
    if bounds:a.update(min=[min(0.,min(c)) for c in zip(*vals)],max=[max(0.,max(c)) for c in zip(*vals)])
    g['accessors'].append(a);return len(g['accessors'])-1
def roundtrip(key,pos,norm,col,side):
    x,fw,h=pos;n=Vector(norm)
    if x*side<=0:return Vector(pos)
    if key.startswith('Sleeve'):
        # Sleeve only: a compressed crook and two bias ripples at the elbow.
        env=math.exp(-((h-1.115)/.059)**2)*smooth((abs(x)-.139)/.036)
        amp=env*(.0068*math.sin(89*(h-1.115)+26*fw+9*(abs(x)-.18))-.0034)*(.65+.35*smooth((fw+.045)/.075))
    else:
        env=math.exp(-((h-.47)/.065)**2)*smooth((.179-abs(x))/.024)
        # Behind knee: tight concave folds. At patella: broader taut drape.
        back=smooth((.018-fw)/.06)
        amp=env*(back*(.0088*math.sin(92*(h-.47)+17*(abs(x)-.09))-.0032)+(1-back)*.0036)
    return Vector(pos)+n*amp
for name in parts:
    p=glb.part(name);pos=[Vector(zup(x)) for x in glb.tuples(p['attributes']['POSITION'])];N=len(pos)
    assert N<65536
    normals=[Vector(zup(x)) for x in glb.tuples(p['attributes']['NORMAL'])];colors=glb.tuples(p['attributes']['COLOR_0'])
    idx=[v[0] for v in glb.tuples(p['indices'])];tri=[tuple(idx[i:i+3]) for i in range(0,len(idx),3)]
    if not rebake:
        m=bpy.data.meshes.new(name);m.from_pydata(pos,[],tri);m.update();o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o);o.shape_key_add(name='Basis')
        for key in keys:
            sh=o.shape_key_add(name=key)
            for i,v in enumerate(pos):sh.data[i].co=roundtrip(key,v,normals[i],colors[i],1 if key[-1]=='R' else -1)
        o['purpose']='Editable rest-space corrective shapes. Y forward, Z up, metric. No face geometry.'
        if name.endswith('Far'):o.hide_set(True)
    else:o=bpy.data.objects[name];m=o.data
    assert len(m.vertices)==N and max((v.co-pos[v.index]).length for v in m.vertices)<1e-5
    basis=m.shape_keys.key_blocks['Basis'];bns=basis.normals_vertex_get()
    mesh=owner(name)
    for key in keys:
        shape=m.shape_keys.key_blocks[key];ns=shape.normals_vertex_get()
        active=[i for i in range(N) if (shape.data[i].co-pos[i]).length>0.00006]
        ds=[xyz(shape.data[i].co-pos[i]) for i in active]
        assert len(active)>30 and max(Vector(v).length for v in ds)<.022
        ni=[i for i in range(N) if max(abs(ns[3*i+k]-bns[3*i+k]) for k in range(3))>.0008]
        dn=[xyz([ns[3*i+k]-bns[3*i+k] for k in range(3)]) for i in ni];assert len(ni)>30
        p['targets'].append(dict(POSITION=acc(active,ds,N,True),NORMAL=acc(ni,dn,N,False)))
        mesh['extras']['targetNames'].append(key);mesh.setdefault('weights',[0.,0.]).append(0.)
        print(name,key,'sculpted vertices',len(active),'shape normal changes',len(ni),'peak mm',round(1000*max(Vector(v).length for v in ds),2))
if not rebake:
    bpy.context.scene.unit_settings.system='METRIC';bpy.ops.wm.save_as_mainfile(filepath=str(assets/'GarmentMotion.blend'),compress=True)
glb.write(path);print('Wrote',path,path.stat().st_size,'bytes')
