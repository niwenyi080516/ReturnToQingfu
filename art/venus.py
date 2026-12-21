"""Blender 5.3. Pass the SMK KAS434 STL after --. See REFERENCES.md for the CC0 source."""
import bpy
from mathutils import Vector, Matrix
import sys
from pathlib import Path
from math import pi, sin, cos

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
source = Path(sys.argv[sys.argv.index('--')+1]).resolve()
bpy.ops.wm.stl_import(filepath=str(source))
o = bpy.context.object
o.name = 'Venus_KAS434'
o.data.name = 'SMK stone cast'
# Normal of the scanned plinth, fitted on the flat lower face.
up = Vector((.03650421,.9359958,.35011327)).normalized()
o.data.transform(Matrix.Scale(2.89 / 2119, 4) @ up.rotation_difference(Vector((0,0,1))).to_matrix().to_4x4())
bpy.context.view_layer.update()
corners = [Vector(p) for p in o.bound_box]
anchor = (corners[0] + corners[6]) * .5
anchor.z = corners[0].z
o.data.transform(Matrix.Translation(-anchor))
def simplify(count):
    mod = o.modifiers.new('Preserve carved edges', 'DECIMATE')
    mod.ratio = min(1, count / len(o.data.polygons))
    bpy.ops.object.modifier_apply(modifier=mod.name)
    print('faces', len(o.data.polygons), flush=True)
print('input',len(o.data.polygons), flush=True)
simplify(320000)
bpy.ops.object.shade_smooth()
# Align the sculpture with the garden axis and seat it on the marble stairs.
o.data.transform(Matrix.Rotation(pi - .23,4,'Z'))
o.data.update()
o['credit'] = 'Statens Museum for Kunst, KAS434, CC0 1.0'
marble = bpy.data.materials.new('Pentelic ivory')
marble.use_nodes = True
bsdf = marble.node_tree.nodes.get('Principled BSDF')
bsdf.inputs['Base Color'].default_value = (.96,.935,.89,1)
bsdf.inputs['Roughness'].default_value = .57
o.data.materials.append(marble)
bpy.ops.wm.save_as_mainfile(filepath=str(root / 'assets' / 'Venus.blend'),compress=True)

# Bake cavity shading into per-vertex colour. Sample the dense cast before
# reducing it, so the shadows follow the chisel marks rather than the LOD edges.
from mathutils.bvhtree import BVHTree
from math import sqrt
tree = BVHTree.FromObject(o,bpy.context.evaluated_depsgraph_get())
def shade(obj):
    data=obj.data
    attr=data.color_attributes.new(name='Cavity', type='BYTE_COLOR', domain='POINT')
    data.color_attributes.active_color = attr
    samples=36
    rays=[]
    for i in range(samples):
        a=i*2.399963
        r=sqrt((i+.5)/samples)
        rays.append(Vector((r*cos(a),r*sin(a),sqrt(1-r*r))))
    for v in data.vertices:
        normal=v.normal
        if normal.length < .5:
            attr.data[v.index].color=(1,1,1,1)
            continue
        rot=normal.to_track_quat('Z','Y')
        start=v.co+.0025*normal
        occlusion=0.
        for ray in rays:
            distance=tree.ray_cast(start,rot@ray,.22)[3]
            if distance is not None:
                occlusion+=1-distance/.22
        k=max(.31,1-.94*occlusion/samples)
        attr.data[v.index].color=(k,k,k,1.)
    data.update()

simplify(58000)
low=o.copy()
low.data=o.data.copy()
low.name='Venus_Distant'
bpy.context.collection.objects.link(low)
shade(o)
o=low
bpy.context.view_layer.objects.active=o
simplify(3800)
shade(o)
bpy.ops.export_scene.gltf(filepath=str(root / 'assets' / 'venus.glb'),export_format='GLB',
                          export_vertex_color='ACTIVE',export_texcoords=False,
                          export_animations=False,export_yup=True)
