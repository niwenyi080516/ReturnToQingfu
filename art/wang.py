"""Blender -b --factory-startup -P art/wang.py -- /path/to/Portrait.blend

Bake the two in-game LODs. The supplied high-res source stays outside the repo.
"""
import sys
import tempfile
from collections import defaultdict
from pathlib import Path

import bpy
import numpy as np

root = Path(__file__).resolve().parent.parent
bpy.ops.wm.open_mainfile(filepath=sys.argv[sys.argv.index('--') + 1])
ctx = bpy.context
bpy.ops.object.select_all(action='DESELECT')


def strands(mesh, sides, stride):
    """Keep complete strands and skip alternate rings, preserving tapered ends."""
    points = np.empty((len(mesh.vertices), 3), 'f')
    mesh.vertices.foreach_get('co', points.ravel())
    caps = [max(f.vertices) + 1 for f in mesh.polygons if len(f.vertices) == sides] if sides == 3 else []
    # Brow splines always have eight four-sided rings.
    ends = caps[1::2] if sides == 3 else list(range(32, len(points) + 1, 32))
    assert ends[-1] == len(points)
    verts, faces = [], []
    for i in range(0, len(ends), stride):
        start = ends[i-1] if i else 0
        rings = points[start:ends[i]].reshape(-1, sides, 3)
        rings = np.concatenate([rings[:-1:2], rings[-1:]])
        center = rings.mean(axis=1, keepdims=True)
        rings = center + (rings - center) * 1.16
        start = k = len(verts)
        verts.extend(rings.reshape(-1, 3).tolist())
        for j in range(len(rings) - 1):
            for a in range(sides):
                b = (a + 1) % sides
                faces.append((k+a, k+b, k+b+sides, k+a+sides))
            k += sides
        faces.extend([tuple(reversed(range(start, start+sides))),
                      tuple(range(k, k+sides))])
    out = bpy.data.meshes.new('Fibres')
    out.from_pydata(verts, [], faces)
    out.polygons.foreach_set('use_smooth', np.ones(len(faces), dtype=bool))
    return out


def shape_fringe(mesh):
    # Lower the centre part and sweep the front locks slightly to one side.
    p = np.empty((len(mesh.vertices), 3), 'f')
    mesh.vertices.foreach_get('co', p.ravel())
    x, y, z = p.T
    weight = np.exp(-((x+.004)/.033)**2 - ((z-.078)/.031)**2) * np.clip((-y-.04)/.032, 0, 1)
    z -= weight * (.016 + .0025*np.sin(260*x) + .002*np.cos(160*y))
    x -= weight * .006
    mesh.vertices.foreach_set('co', p.ravel())
    mesh.update()


def material(role, source, tmp):
    # Only retain base colours and the two needed UV maps, no studio nodes.
    mat = bpy.data.materials.new('Wang' + role)
    mat.use_nodes = True
    bs = mat.node_tree.nodes['Principled BSDF']
    orig = source.node_tree.nodes['Principled BSDF']
    for attr in ['Base Color', 'Roughness', 'Metallic', 'Alpha']:
        bs.inputs[attr].default_value = orig.inputs[attr].default_value
    if role in ('Skin', 'Hair'):
        tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
        im = orig.inputs['Base Color'].links[0].from_node.image.copy()
        size = 2048 if role == 'Skin' else 1024
        im.scale(size, size//2)
        im.filepath_raw = str(tmp / (role+'.jpg'))
        im.file_format = 'JPEG'
        ctx.scene.render.image_settings.quality = 93
        im.save()
        tex.image = bpy.data.images.load(im.filepath_raw)
        mat.node_tree.links.new(tex.outputs['Color'], bs.inputs['Base Color'])
        bs.inputs['Roughness'].default_value = .71
    if role == 'Locks':
        bs.inputs['Base Color'].default_value = (.017, .014, .018, 1)
    if role == 'Rim':
        bs.inputs['Base Color'].default_value = (.51, .48, .46, 1)
        bs.inputs['Alpha'].default_value = .6
    if role == 'Metal':
        bs.inputs['Metallic'].default_value = .45
    if role in ('Rim', 'Lens'):
        mat.surface_render_method = 'BLENDED'
    return mat


def export(tmp):
    sources = [o for o in ctx.scene.objects if o.type == 'MESH']
    groups = defaultdict(list)
    materials = {}
    for far in (False, True):
        for source in sources:
            name = source.name
            data = source.data
            limit = 0
            if name.startswith('Face_01'):
                role, limit = 'Skin', 3800 if far else 21000
            elif name.startswith('Face_Auricle'):
                role, limit = 'Ear', 190 if far else 1100
            elif name.startswith('Hair_02'):
                role, limit = 'Hair', 2600 if far else 9400
            elif name.startswith('Optics_'):
                role = {'Nickel':'Metal', 'Crystal rim':'Rim', 'AR coat':'Lens'}[source.active_material.name]
                if far and role == 'Lens':
                    continue
                limit = max(24, len(data.loop_triangles) * (.055 if far else .24))
            elif not far and name.startswith('Hair_Lock'):
                role = 'Locks'
                data = strands(data, 3, 14)
            elif not far and name.startswith('Face_Brows'):
                role = 'Brows'
                data = strands(data, 4, 4)
            else:
                continue
            if role not in materials:
                materials[role] = material(role, source.active_material, tmp)
            if data == source.data:
                data = data.copy()
            if role in ('Hair', 'Locks'):
                shape_fringe(data)
            if role not in ('Skin', 'Hair'):
                for uv in list(data.uv_layers):
                    data.uv_layers.remove(uv)
            data.materials.clear()
            data.materials.append(materials[role])
            obj = bpy.data.objects.new('Part', data)
            ctx.scene.collection.objects.link(obj)
            obj.matrix_world = source.matrix_world
            if limit:
                mod = obj.modifiers.new('Screen budget', 'DECIMATE')
                mod.ratio = min(1, limit / len(data.loop_triangles))
                ctx.view_layer.objects.active = obj
                bpy.ops.object.modifier_apply(modifier=mod.name)
            groups['Wang'+role+('Far' if far else '')].append(obj)

    parts = []
    for name, objects in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:
            o.select_set(True)
        ctx.view_layer.objects.active = obj = objects[0]
        if len(objects) > 1:
            bpy.ops.object.join()
        obj.name = obj.data.name = name
        parts.append(obj)
        print(name, len(obj.data.loop_triangles))
    assert {'WangSkin', 'WangHair', 'WangMetal', 'WangRim', 'WangSkinFar'} <= groups.keys()
    for obj in parts:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(root/'assets/wang.glb'), export_format='GLB',
        export_yup=True, export_animations=False, export_image_format='JPEG',
        export_jpeg_quality=92, use_selection=True, export_apply=True,
        export_cameras=False, export_lights=False)


with tempfile.TemporaryDirectory() as directory:
    export(Path(directory))
