"""Blender editing pass for the existing, already-published Wang portrait.

Use the previous release Wang GLB (UV atlas and identity), not a photograph:
  blender -b --factory-startup -P art/refine_wang.py -- path/to/original-wang.glb
Preserve the calibrated head bounds, eyeglasses, UVs and LOD identifiers.
"""
import bpy, sys
from pathlib import Path
from math import exp, sin
from mathutils import Vector

out=Path(__file__).resolve().parents[1]/'assets'
source=Path(sys.argv[sys.argv.index('--')+1]).resolve()
if source == (out/'wang.glb').resolve():
    raise SystemExit('Use the previous-release GLB as a separate input')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.import_scene.gltf(filepath=str(source))

def gaussian(v): return exp(-v*v)

def refine_skin(ob):
    mesh=ob.data
    # The imported GLB is already a game mesh: preserve UV seams and recognition
    # by smoothing only low-curvature cheek / temple patches away from landmarks.
    adjacency=[set() for _ in mesh.vertices]
    for edge in mesh.edges:
        a,b=edge.vertices
        adjacency[a].add(b);adjacency[b].add(a)
    coords=[v.co.copy() for v in mesh.vertices]
    # Local glTF +Z front becomes Blender -Y front, +Z height.
    for i,v in enumerate(mesh.vertices):
        p=coords[i];x,y,z=p
        if not adjacency[i]: continue
        area=gaussian((abs(x)-.046)/.021)*gaussian((z+.035)/.049)
        front=max(0,min(1,(-y-.02)/.048))
        # Keep brow/eye rims, moustache recess, lips, jawline and silhouette fixed.
        protect=(1-gaussian((z+.012)/.011))*(1-gaussian((z+.068)/.008))
        avg=sum((coords[j] for j in adjacency[i]),Vector())/len(adjacency[i])
        shift=(avg-p)*(.24*area*front*protect)
        if shift.length>.00019: shift.normalize();shift*=.00019
        v.co=p+shift
    mesh.update()

for ob in bpy.context.scene.objects:
    if ob.type!='MESH': continue
    name=ob.name
    if name.startswith('WangSkin'): refine_skin(ob)
    # Each Blender object retains its semantic role for independent LOD.
    for mat in ob.data.materials:
        bs=mat.node_tree.nodes.get('Principled BSDF')
        if not bs: continue
        if name.startswith(('WangSkin','WangEar')):
            bs.inputs['Roughness'].default_value=.56
            bs.inputs['Subsurface Weight'].default_value=.05
            bs.inputs['Subsurface Scale'].default_value=.009
            bs.inputs['Subsurface Radius'].default_value=(1,.45,.25)
        elif name.startswith(('WangHair','WangLocks','WangBrows')):
            bs.inputs['Roughness'].default_value=.48
        elif name.startswith('WangMetal'):
            bs.inputs['Roughness'].default_value=.31
        elif name.startswith('WangRim'):
            bs.inputs['Roughness'].default_value=.26
    if name=='WangLocks':
        # Smooth individual strand centre lines in Blender before baking. Retain
        # complete fibres rather than truncating disconnected silhouette edges.
        mesh=ob.data
        adj=[set() for _ in mesh.vertices]
        for e in mesh.edges:
            a,b=e.vertices;adj[a].add(b);adj[b].add(a)
        old=[v.co.copy() for v in mesh.vertices]
        for i,v in enumerate(mesh.vertices):
            if len(adj[i])>3:
                shift=(sum((old[j] for j in adj[i]),Vector())/len(adj[i])-old[i])*.12
                if shift.length>.00015: shift.normalize();shift*=.00015
                v.co+=shift
        mesh.update()
    # Keep mesh coordinates and UVs intact. Explicit normal update keeps subtle
    # sculpt corrections in final exported geometry.
    for face in ob.data.polygons: face.use_smooth=True

for im in bpy.data.images:
    if im.source=='FILE' and not im.packed_file: im.pack()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'WangPortrait.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'wang.glb'),export_format='GLB',export_yup=True,export_animations=False,export_image_format='JPEG',export_jpeg_quality=94,export_cameras=False,export_lights=False)


# v1.17.1 face-only revision: exact published v1.16.0 runtime face islands.
# The pinned asset can be read from Git, or supply an archived assets folder
# with QINGFU_V116_ASSETS when generating from a shallow checkout.
import os, sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from restore_faces import restore
from restore_face_projects import update_project
legacy=os.getenv('QINGFU_V116_ASSETS')
restore(Path(legacy) if legacy else None,out,files=('wang',))
update_project('wang',out)
