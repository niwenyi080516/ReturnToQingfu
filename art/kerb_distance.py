"""Original reversible 12-triangle distance proxy. blender -b -t 1 -P art/kerb_distance.py"""
import bpy
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'assets'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
p=[(-.095,-.025,'967d5b'),(.095,-.025,'967d5b'),(.071,.1,'d4be97'),(-.071,.1,'d4be97')]
v=[(x,y,z) for x in [-.5,.5] for y,z,c in p]
faces=[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]+[(3,2,1,0),(4,5,6,7)]
mesh=bpy.data.meshes.new('Low road kerb');mesh.from_pydata(v,[],faces);mesh.update()
mat=bpy.data.materials.new('Ochre concrete');mat.use_nodes=True
attr=mesh.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='POINT')
for i in range(8):attr.data[i].color_srgb=(*[n/255 for n in bytes.fromhex(p[i%4][2])],1)
node=mat.node_tree.nodes.new('ShaderNodeVertexColor');node.layer_name='Tint';bsdf=mat.node_tree.nodes.get('Principled BSDF')
mat.node_tree.links.new(node.outputs['Color'],bsdf.inputs['Base Color']);bsdf.inputs['Roughness'].default_value=.96
mesh.materials.append(mat);obj=bpy.data.objects.new('FarKerb',mesh);bpy.context.collection.objects.link(obj)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'KerbDistance.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'kerb-distance.glb'),export_format='GLB',export_vertex_color='MATERIAL',export_yup=True)
