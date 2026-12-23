"""Reopen the actual authored .blend; compare every named triangle count with its GLB export."""
from pathlib import Path
import json,struct,bpy,math
base=Path(__file__).resolve().parents[1]/'assets'
bpy.ops.wm.open_mainfile(filepath=str(base/'CampusEnvelope.blend'));assert bpy.context.scene.unit_settings.system=='METRIC'
glb=(base/'campus-envelope.glb').read_bytes();size,chunk=struct.unpack_from('<I4s',glb,12);assert chunk==b'JSON';j=json.loads(glb[20:20+size])
expected={m['name']:sum(j['accessors'][p['indices']]['count']//3 for p in m['primitives']) for m in j['meshes']}
real={}
for o in bpy.context.scene.objects:
 if o.type!='MESH':continue
 m=o.data;assert m.uv_layers.active and m.color_attributes.active_color and m.materials
 assert not m.validate(verbose=False,clean_customdata=False);m.calc_loop_triangles();assert all(t.area>1e-12 for t in m.loop_triangles)
 assert all(math.isfinite(k) for v in m.vertices for k in v.co);real[o.name]=len(m.loop_triangles)
assert real==expected,(real,expected);print('Verified independently reopened editable Blender source against runtime GLB:',json.dumps(real,sort_keys=True))
