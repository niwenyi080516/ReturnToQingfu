"""Reusable campus detail kit. Run: blender -b --factory-startup -P art/site_detail.py"""
from pathlib import Path
import bpy

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system = 'METRIC'

def material(name, color, roughness, metal=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    c = tuple((v/255/12.92 if v/255 <= .04045 else ((v/255+.055)/1.055)**2.4)
              for v in bytes.fromhex(color)) + (1,)
    mat.diffuse_color = c
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = c
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metal
    return mat

iron = material('Weathered cast iron', '414747', .63, .32)
shadow = material('Recess shadow', '222829', .94)
stone = material('Precast concrete', 'a49c8b', .83)
steel = material('Dull galvanized steel', '7e898d', .55, .37)
dark = material('Edge joint', '494f4d', .74)
rubber = material('Edge coating', '80766b', .91)

def box(center, size, mat, bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat)
    if bevel:
        mod = o.modifiers.new('Small rounded edges', 'BEVEL')
        mod.width = bevel
        mod.segments = 1
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return o

def pipe(a,b,r,mat):
    from mathutils import Vector
    a,b = Vector(a),Vector(b)
    d = b-a
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=r, depth=d.length, location=(a+b)/2)
    o=bpy.context.object
    o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    o.data.materials.append(mat)
    return o

def piece(name, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objs: ob.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    bpy.ops.object.join()
    result=bpy.context.object
    result.name=name
    bpy.context.scene.cursor.location=(0,0,0)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    return result

def grate(name, w, d, count, frame):
    objs=[box((0,0,.004),(w,d,.012),shadow,.003)]
    for y in [-d/2+.018,d/2-.018]:
        objs.append(box((0,y,.014),(w,.034,.020),frame,.005))
    for x in [-w/2+.016,w/2-.016]:
        objs.append(box((x,0,.014),(.032,d-.068,.020),frame,.004))
    for i in range(count):
        x=-w/2+.055+(w-.11)*i/(count-1)
        objs.append(box((x,0,.011),(.018,d-.072,.015),iron,.002))
    return piece(name,objs)

grate('RoadDrain', .61,.34,11,stone)
grate('CourtDrain', .82,.20,14,stone)
grate('TrackDrain', .64,.12,11,rubber)
piece('GardenCoping', [
    box((0,0,.009),(.970,.20,.029),stone,.008),
    box((0,-.089,.010),(.967,.022,.031),dark,.003),
])
# Local Z height is one metre; the scene scales only the vertical axis to
# each existing eave. The outlet and clips stay up against the wall.
pieces=[pipe((0,0,.035),(0,0,.99),.039,steel)]
for z in [.11,.36,.64,.89]:
    pieces += [pipe((0,-.055,z),(0,.025,z),.022,iron)]
pieces += [pipe((0,0,.037),(0,-.14,.027),.039,steel)]
piece('Downpipe',pieces)

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.export_scene.gltf(filepath=str(ROOT/'assets'/'site-detail.glb'),export_format='GLB',export_yup=True)
for i,name in enumerate(('RoadDrain','CourtDrain','TrackDrain','GardenCoping','Downpipe')):
    bpy.data.objects[name].location.x = 1.3*i - 2.6
bpy.ops.object.select_all(action='DESELECT')
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.region_3d.view_distance = 7
            space.region_3d.view_location = (0,0,.15)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets'/'SiteDetail.blend'), compress=True)
