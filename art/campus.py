"""Build the editable two-campus scene from the validated GLB in dist/."""
import json
import math
from pathlib import Path
from struct import unpack
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'dist' / 'campus.glb'
OUTPUT = ROOT / 'renders' / 'Campus.blend'
OUTPUT.parent.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(SOURCE), merge_vertices=False)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'

# Verify the importer has expanded GPU instances, including the entire boundary.
with SOURCE.open('rb') as glb:
    glb.seek(12)
    size, fmt = unpack('<I4s', glb.read(8))
    assert fmt == b'JSON'
    manifest = json.loads(glb.read(size))
counts = {}
for node in manifest['nodes']:
    ext = node.get('extensions', {}).get('EXT_mesh_gpu_instancing')
    if ext:
        n = manifest['accessors'][ext['attributes']['TRANSLATION']]['count']
        label = node['name']
        children = bpy.data.objects[label].children
        assert len(children) == n and len({o.data for o in children}) == 1, label
        counts[label] = n
assert counts['铁栅立柱与横档'] == counts['围栏石基'] == counts['铸铁环饰与铜箍']
assert sum(n for label, n in counts.items() if label.startswith('红蔷薇花枝')) == counts['蔷薇种植槽']
print('INSTANCE_CHECK', counts)
assert '北区操场看台' not in bpy.data.objects
for name in ['北区升旗台', '南区后院石阶', '南区广场石阶', '南区操场看台', '北区孔子像']:
    assert bpy.data.objects[name].children, name

# The lightweight GLB uses a single 80-face hull per tree. Keep its measured
# centre and replace the hull with linked meshes for the Cycles scene.
from random import Random
from math import cos, sin, tau

def canopy_mesh(autumn, variant, bark):
    random = Random(100 + variant)
    vertices, faces, slots = [], [], []
    def face(points, index):
        n = len(vertices)
        vertices.extend(points)
        faces.append(tuple(range(n, n + len(points))))
        slots.append(index)

    def branch(a, b, r1, r2):
        direction = (b - a).normalized()
        e = direction.orthogonal().normalized()
        f = direction.cross(e)
        ring = [cos(i * tau / 6) * e + sin(i * tau / 6) * f for i in range(6)]
        for p, q in zip(ring, ring[1:] + ring[:1]):
            face((a + p * r1, a + q * r1, b + q * r2, b + p * r2), 0)

    for i in range(22):
        a = i * 2.4 + random.uniform(-.35, .35)
        h = i / 21
        out = Vector((cos(a), sin(a), 0))
        side = Vector((-sin(a), cos(a), 0))
        base = Vector((0, 0, -.93 + h * .85))
        spread = (.47 - .17 * h) * random.uniform(.72, 1.18)
        fork = out * spread + Vector((0, 0, 1.37 * h - .68))
        branch(base, fork, .034 - .022 * h, .012)
        for j in range(7):
            p = fork + out * random.uniform(.03, .34) + side * random.uniform(-.29, .29)
            p.z += random.uniform(.035, .25)
            branch(fork, p, .012, .004)
            for k in range(3):
                tip = p + Vector((random.uniform(-.19, .19), random.uniform(-.19, .19), random.uniform(-.11, .21)))
                branch(p, tip, .005, .0014)
                for _ in range(25):
                    normal = Vector([random.gauss(0, 1) for _ in range(3)]).normalized()
                    center = tip + normal * random.uniform(.025, .153)
                    yaw = random.random() * tau
                    radius = random.uniform(.029, .065)
                    u = Vector((cos(yaw), sin(yaw), random.uniform(-.7, .5))) * radius
                    v = Vector((-sin(yaw), cos(yaw), random.uniform(-.34, .39))) * radius * .57
                    lift = Vector((0, 0, radius * .22))
                    shade = min(4, max(1, round(2.15 + .76 * h + normal.z + random.uniform(-.75, .75))))
                    face((center - u, center - u * .15 - v + lift, center + u, center - u * .15 + v + lift), shade)
    mesh = bpy.data.meshes.new(('秋叶' if autumn else '绿叶') + str(variant))
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(bark)
    for material in palettes[autumn]:
        mesh.materials.append(material)
    mesh.polygons.foreach_set('material_index', slots)
    mesh.update()
    return mesh

palettes = {}
for autumn, tones in [
    (False, [( .032,.065,.009),(.073,.144,.017),(.145,.24,.03),(.29,.38,.055)]),
    (True, [(.17,.044,.008),(.42,.134,.009),(.69,.32,.019),(.93,.61,.089)]),
]:
    palettes[autumn] = []
    for rgb in tones:
        m = bpy.data.materials.new('金叶' if autumn else '绿叶')
        m.diffuse_color = (*rgb, 1)
        m.use_nodes = True
        shader = m.node_tree.nodes['Principled BSDF']
        shader.inputs['Base Color'].default_value = m.diffuse_color
        shader.inputs['Roughness'].default_value = .72
        palettes[autumn].append(m)

vegetation = bpy.data.objects['绿化']
def by_color(rgb):
    return next(o for o in vegetation.children
                if all(abs(a - b) < .001 for a, b in zip(o.active_material.diffuse_color, rgb)))

bark = by_color((.1384, .0666, .0369))
count = 0
for autumn, color in [(False, (.1845, .3372, .0545)), (True, (.7913, .3663, .0343))]:
    hull = by_color(color)
    variants = [canopy_mesh(autumn, i, bark.active_material) for i in range(3)]
    poly = hull.data.polygons
    assert len(poly) % 80 == 0
    for start in range(0, len(poly), 80):
        points = [hull.matrix_world @ hull.data.vertices[k].co for f in poly[start:start+80] for k in f.vertices]
        center = sum(points, Vector()) / len(points)
        radius = max((p - center).length for p in points) / 1.1
        assert .9 < radius < 5, (center, radius)
        crown = bpy.data.objects.new('分枝树冠', variants[count % 3])
        scene.collection.objects.link(crown)
        crown.parent = vegetation
        crown.location = vegetation.matrix_world.inverted() @ center
        crown.scale = (radius,) * 3
        crown.rotation_euler.z = count * 2.4
        count += 1
    bpy.data.objects.remove(hull, do_unlink=True)
assert len(bark.data.polygons) == 40 * count
assert sum(n for name,n in counts.items() if name.startswith('西府海棠花枝')) == 16
# Standard trees, crabapples and twelve pines. The heritage tree has its own island.
assert counts['草地树池与覆盖土'] + counts['石材树池与透水箅'] == count + 16 + 12
print('TREE_CHECK', count)

# Three.js Y-up to Blender Z-up. Keep mesh data and parent translations intact.
def xyz(p):
    return Vector((p[0], -p[2], p[1]))

flag = bpy.data.objects['五星红旗']
assert (flag.matrix_world.translation - xyz((-195.8, 13.3, -92.17))).length < .01
# Store a two-second loop as shape keys. Pin the hoist through all phases.
flag.shape_key_add(name='静止')
uv = flag.data.uv_layers.active.data
coords = {loop.vertex_index: tuple(uv[loop.index].uv) for loop in flag.data.loops}
for i in range(12):
    key = flag.shape_key_add(name=f'微风 {i + 1:02d}', from_mix=False)
    phase = i * math.tau / 12
    for idx, (u, v) in coords.items():
        wave = 10 * u - phase * 2 + v * 1.4
        ripple = (.09 + .14 * u) * math.sin(wave) + .045 * math.sin(23 * u - phase * 5 + v)
        key.data[idx].co = xyz((u * (ripple + .41 * math.sin(phase - 2 * u)),
                                 (v - .5) * 2.4 + u * (-.19 + .075 * math.sin(wave)),
                                 -u * (3.46 + .036 * math.cos(wave))))
    for frame in range(1, 50, 4):
        key.value = float((frame - 1) // 4 % 12 == i)
        key.keyframe_insert(data_path='value', frame=frame)
scene.frame_start, scene.frame_end = 1, 48
scene.render.fps = 24
scene.frame_set(1)

rig = bpy.data.collections.new('光照与机位')
scene.collection.children.link(rig)
for label, x, bend in [('西地下通道', -64, 2.38), ('东地下通道', 43.3, -2.38)]:
    for section in ['北口', '南口', '地下连廊']:
        assert bpy.data.objects[f'{label} · {section}'].children
    for i in range(-4, 5):
        z = 3.3 * i
        u = x + .5 * bend * (1 + math.cos(math.pi*z/14.5))
        lamp = bpy.data.lights.new(f'{label} 顶灯 {i+5}', 'AREA')
        lamp.shape = 'RECTANGLE'
        lamp.size, lamp.size_y = 2.1, .2
        lamp.energy = 18
        lamp.color = (1, .92, .82)
        fixture = bpy.data.objects.new(lamp.name, lamp)
        fixture.location = xyz((u, -.84, z))
        rig.objects.link(fixture)
sun = bpy.data.objects.new('西南日光', bpy.data.lights.new('阳光', 'SUN'))
rig.objects.link(sun)
sun.data.energy = 4.2
sun.data.color = (1, .846, .663)
sun.data.angle = math.radians(2.4)
sun.rotation_euler = xyz((-.77, -.72, -.45)).to_track_quat('-Z', 'Y').to_euler()
world = bpy.data.worlds.new('晴空')
world.use_nodes = True
nodes = world.node_tree.nodes
links = world.node_tree.links
coords = nodes.new('ShaderNodeTexCoord')
separate = nodes.new('ShaderNodeSeparateXYZ')
ramp = nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].color = (.86, .9, 1, 1)
ramp.color_ramp.elements[1].position = .55
ramp.color_ramp.elements[1].color = (.088, .292, .72, 1)
links.new(coords.outputs['Generated'], separate.inputs[0])
links.new(separate.outputs['Z'], ramp.inputs[0])
links.new(ramp.outputs[0], nodes['Background'].inputs[0])
nodes['Background'].inputs[1].default_value = 1.04
scene.world = world

def view(label, eye, target, lens):
    camera = bpy.data.objects.new(label, bpy.data.cameras.new(label))
    rig.objects.link(camera)
    camera.data.lens = lens
    camera.data.clip_end = 1600
    camera.location = xyz(eye)
    camera.rotation_euler = (xyz(target) - xyz(eye)).to_track_quat('-Z', 'Y').to_euler()
    return camera

scene.camera = view('01 升旗台', (-171, 2.9, -85), (-195.8, 7.25, -93), 29)
view('02 后院石阶', (-75.1, -.85, 158), (-84.1, -1, 157), 27)
view('03 广场石阶', (-75.3, 1.68, 80.6), (-85, .7, 82), 26)
view('04 临街花篱', (-54, 1.42, -7.3), (-56.5, 1.39, -9.59), 38)
view('05 双校区', (-395, 295, 230), (-77, 1, 2), 30)
view('06 体育馆前路', (-191, 2.66, -161.5), (-151, .14, -161.5), 21)
view('07 西便门直路', (-204, 3.1, -214), (-204, 0, -167), 22)
view('08 北墙内路', (-251, 2.94, -238), (-187, 0, -238), 21)
view('09 西墙内路', (-273, 2.64, -231), (-273, 0, -195), 21)
scene.camera = view('10 海棠庭院', (-267.5, 2.76, -156), (-226, 2.31, -156), 18)
view('11 临街校道', (-267, 2.85, -14.5), (-231, 0, -14.5), 21)
view('12 大理石花池', (-265, 2.62, -87.3), (-253.5, 1.73, -95.1), 21)
view('13 后院直路', (-86, 3.5, -161.5), (-52, .3, -161.5), 22)
view('14 西通道北口', (-64, 2.25, -32.5), (-64, .47, -19), 23)
view('15 东通道楼梯', (43.33, 1.7, -26.5), (43.33, -2.4, -17), 20)
scene.camera = view('16 地下弯道', (-63.6, -2.2, -12.3), (-61.45, -2.4, 0), 20)
view('17 南区缓坡', (79, 2.65, 92), (79, -1.6, 124), 24)
scene.camera = view('18 车架近景', (46.39,1.09,-25.42), (49.08,.696,-24.55), 29)
view('19 北区长椅', (-11.45,1.34,-46.83), (-15,.59,-49), 29)
view('20 宿舍近窗', (-61.5,1.8,-233.6), (-54.5,2.71,-229), 22)
view('21 后院门厅', (-35,2,-166), (-42,1.75,-171.5), 24)
view('22 路口车辆', (-65.3,1.6,-9.27), (-74,1.13,-5.68), 29)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.clip_end = 1800
            space.region_3d.view_perspective = 'CAMERA'
            space.overlay.show_overlays = False
            space.shading.color_type = 'MATERIAL'
scene.render.engine = 'CYCLES'
scene.cycles.samples = 48
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
scene.render.resolution_percentage = 100
bpy.ops.object.select_all(action='DESELECT')
bpy.data.orphans_purge(do_recursive=True)
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.file_preview_type = 'NONE'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT), compress=True)
print('CAMPUS_SAVED', OUTPUT, len(scene.objects))
