"""From the verified whole-campus GLB, prepare editable FBX sections for UE."""
from pathlib import Path
from collections import defaultdict
import json
import bpy
from mathutils import Matrix, Vector

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'renders'/'unreal'
OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'dist'/'campus.glb'),merge_vertices=False)
# Retain GLB hierarchy in the native file, then consolidate *copies* by zone.
names={'北区门厅与坡道':'Lobby','北区孔子像':'Sage','北区双水院':'Pools','北区穿楼通道':'Arcades',
       '北区连廊':'Portico','北区台阶':'Stairs','北区后院入口':'NorthDoor'}
sections=defaultdict(list)
for o in list(bpy.context.scene.objects):
    if o.type!='MESH' or not o.parent: continue
    label=o.parent.name
    group=names.get(label)
    if label.startswith('北区教学组团_'): group='School'+label[-2:]
    if label=='绿化':
        group='Canopy'
    if group:
        sections[group].append(o)
        world=o.matrix_world.copy()
        o.parent=None
        o.matrix_world=Matrix.Translation((0,-105,0)) @ world
assert {'Sage','Pools','Lobby','School07'} <= sections.keys(),list(sections)
bpy.ops.object.select_all(action='DESELECT')
for items in sections.values():
    for ob in items: ob.select_set(True)
bpy.ops.object.select_all(action='INVERT')
bpy.ops.object.delete(use_global=False)
# Crop the campus tree batches to this courtyard only.
import bmesh
for ob in list(sections['Canopy']):
    bm=bmesh.new()
    bm.from_mesh(ob.data)
    bad=[]
    for vert in bm.verts:
        x,y,z=ob.matrix_world @ vert.co
        if abs(x)>51 or y < -15 or y>17: bad.append(vert)
    bmesh.ops.delete(bm,geom=bad,context='VERTS')
    if not bm.faces:
        sections['Canopy'].remove(ob)
        bpy.data.objects.remove(ob,do_unlink=True)
    else:
        bm.to_mesh(ob.data)
    bm.free()
# The GLB fallback trees have one 80-triangle crown each. Keep their actual
# centers and trunk heights, replacing only those crowns inside the court.
from random import Random
from math import cos, sin, tau
rng=Random(2408)
canopy=sections['Canopy']
simplified=max(canopy,key=lambda o:o.active_material.diffuse_color[0]-o.active_material.diffuse_color[2])
bark=min(canopy,key=lambda o:o.active_material.diffuse_color[0]).active_material
positions=[]
triangles=[]
indices=[]
def tri(a,b,c,idx):
    start=len(positions)
    positions.extend([a,b,c])
    indices.append(idx)
    triangles.append((start,start+1,start+2))

def limb(a,b,base,tip):
    axis=(b-a).normalized()
    v=axis.orthogonal().normalized()
    w=axis.cross(v)
    for i in range(6):
        angle=i*tau/6
        p=cos(angle)*v+sin(angle)*w
        q=cos(angle+tau/6)*v+sin(angle+tau/6)*w
        tri(a+p*base,a+q*base,b+q*tip,0)
        tri(a+p*base,b+q*tip,b+p*tip,0)

poly=simplified.data.polygons
assert len(poly)%80==0
for start in range(0,len(poly),80):
    vertices=[simplified.matrix_world @ simplified.data.vertices[i].co
              for face in poly[start:start+80] for i in face.vertices]
    center=sum(vertices,Vector())/len(vertices)
    radius=max((v-center).length for v in vertices)/1.1
    assert 1.6<radius<3.2, (center,radius)
    for k in range(19):
        a=k*2.4+rng.uniform(-.28,.28)
        h=k/18
        radial=Vector((cos(a),sin(a),0))
        side=Vector((-sin(a),cos(a),0))
        root=center+Vector((0,0,(-.99+h*.86)*radius))
        fork=center+radial*radius*(.56-.31*h)+Vector((0,0,(1.32*h-.69)*radius))
        limb(root,fork,.083-.039*h,.033)
        for i in range(5):
            pos=fork+radial*rng.uniform(-.29,.95)+side*rng.uniform(-.77,.77)
            pos.z+=rng.uniform(.2,.75)
            limb(fork,pos,.034,.009)
            for j in range(41):
                direction=Vector((rng.gauss(0,1),rng.gauss(0,1),rng.gauss(0,.88))).normalized()
                p=pos+direction*rng.uniform(.07,.63)
                az=rng.random()*tau
                u=Vector((cos(az),sin(az),rng.uniform(-.36,.3)))*rng.uniform(.12,.247)
                v=Vector((-sin(az),cos(az),rng.uniform(.09,.85)))*rng.uniform(.052,.135)
                tint=max(1,min(4,round(2.2+direction.z*.91+h*.74+rng.uniform(-.91,.91))))
                tri(p-u,p-v,p+u,tint)
                tri(p-u,p+u,p+v,tint)
mesh=bpy.data.meshes.new('Autumn')
mesh.from_pydata(positions,[],triangles)
mesh.update()
mesh.materials.append(bark)
for rgb in [(.185,.048,.008),(.403,.124,.009),(.674,.298,.017),(.91,.56,.079)]:
    m=bpy.data.materials.new('Leaves')
    m.diffuse_color=(*rgb,1)
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=m.diffuse_color
    shader.inputs['Roughness'].default_value=.81
    m['leaves']=True
    mesh.materials.append(m)
for f,i in zip(mesh.polygons,indices): f.material_index=i
tree=bpy.data.objects.new('Avenue foliage',mesh)
bpy.context.scene.collection.objects.link(tree)
canopy.remove(simplified)
bpy.data.objects.remove(simplified,do_unlink=True)
canopy.append(tree)

# A foundation closes the seam beneath the paving and under the buildings.
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,-.21))
floor=bpy.context.object
floor.dimensions=(145,77,.418)
floor.data.materials.append(bpy.data.materials.new('Ground'))
floor.active_material.diffuse_color=(.186,.197,.178,1)
floor.active_material.use_nodes=True
floor.active_material.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=floor.active_material.diffuse_color
sections['Foundation']=[floor]
bpy.context.view_layer.update()
materials={}
files={}
def texture(img):
    if img.name not in files:
        file='T_Court%02d.png'%len(files)
        img.filepath_raw=str(OUT/file)
        img.file_format='PNG'
        img.save()
        img.pack()
        files[img.name]=file
    return files[img.name]

for items in sections.values():
    for obj in items:
        for slot in obj.material_slots:
            mat=slot.material
            if not mat or mat.name in materials: continue
            mat.name='M_Court%03d'%len(materials)
            entry={'color':list(mat.diffuse_color),'metal':mat.metallic,'rough':mat.roughness}
            if mat.get('leaves'): entry['leaves']=True
            if obj.data.color_attributes: entry['vertex_color']=True
            if mat.node_tree:
                bs=next((n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
                if bs:
                    entry['color']=list(bs.inputs['Base Color'].default_value)
                    for key,sock in [('rough','Roughness'),('metal','Metallic')]:
                        entry[key]=bs.inputs[sock].default_value
                    for key,sock in [('map','Base Color'),('normal','Normal')]:
                        if not bs.inputs[sock].is_linked: continue
                        node=bs.inputs[sock].links[0].from_node
                        if node.type=='NORMAL_MAP':
                            entry['strength']=node.inputs['Strength'].default_value
                            node=node.inputs['Color'].links[0].from_node
                        if node.type=='TEX_IMAGE':
                            entry[key]=texture(node.image)
                            if key=='map': entry['color']=[1.,1.,1.,1.]
            materials[mat.name]=entry

# Centimetre conversion is in the FBX scene units, not a per-actor correction.
for name,items in sections.items():
    bpy.ops.object.select_all(action='DESELECT')
    for ob in items: ob.select_set(True)
    bpy.context.view_layer.objects.active=items[0]
    if len(items)>1: bpy.ops.object.join()
    obj=bpy.context.object
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    obj.name='SM_'+name
    if name=='Pools':
        # Some legacy extruded rill faces have collinear UVs. Reproject only
        # collapsed triangles onto a tangent frame before UE generates tangents.
        bm=bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.dissolve_degenerate(bm,dist=1e-6,edges=list(bm.edges))
        bm.normal_update()
        uv=bm.loops.layers.uv.active
        fixed=0
        for face in bm.faces:
            if face.calc_area()<1e-10:
                bm.faces.remove(face)
                continue
            points=[loop[uv].uv.copy() for loop in face.loops]
            if len(points)!=3 or abs((points[1]-points[0]).cross(points[2]-points[0]))<1e-7:
                axis=face.normal.orthogonal().normalized()
                tangent=face.normal.cross(axis)
                for loop in face.loops:
                    co=loop.vert.co
                    loop[uv].uv=(axis.dot(co),tangent.dot(co))
                fixed+=1
        print('UV repairs:',fixed)
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.update()
        obj.data.calc_tangents()
        assert all(loop.tangent.length>.95 for loop in obj.data.loops),'Pool tangent missing'
    bpy.ops.export_scene.fbx(filepath=str(OUT/('SM_'+name+'.fbx')),use_selection=True,
        object_types={'MESH'},axis_forward='-Y',axis_up='Z',use_mesh_modifiers=False,
        use_tspace=name=='Pools',mesh_smooth_type='FACE',bake_anim=False,add_leaf_bones=False,path_mode='STRIP')
    print('COURT',name,tuple(round(c,2) for c in obj.dimensions))

(OUT/'catalog.json').write_text(json.dumps({'sections':list(sections),'materials':materials},indent=1))
# Retain a second editable, integrated scene for reviewing relative scale.
from mathutils import Vector
light=bpy.data.lights.new('SouthWest','SUN')
light.energy=3
light.angle=.14
sun=bpy.data.objects.new('Late morning',light)
bpy.context.scene.collection.objects.link(sun)
sun.rotation_euler=Vector((.52,.32,-.78)).to_track_quat('-Z','Y').to_euler()
scene=bpy.context.scene
world=bpy.data.worlds.new('Daylight')
world.use_nodes=True
scene.world=world
world.node_tree.nodes['Background'].inputs[0].default_value=(.48,.64,.85,1)
cam=bpy.data.objects.new('Courtyard',bpy.data.cameras.new('Court'))
scene.collection.objects.link(cam)
cam.location=(4.8,-9.7,1.52)
cam.rotation_euler=(Vector((-.6,0,4.42))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=24
scene.camera=cam
scene.render.engine='CYCLES'
scene.cycles.samples=12
scene.cycles.use_denoising=True
scene.render.resolution_x=1440
scene.render.resolution_y=810
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
bpy.data.orphans_purge(do_recursive=True)
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'CourtLayout.blend'))
scene.render.filepath=str(OUT/'Courtyard.png')
bpy.ops.render.render(write_still=True)
