"""UE 5.8 editor commandlet. Generate /Game/Qingfu from the Blender handoff."""
from pathlib import Path
from shutil import copyfile
import json
import unreal as u

base=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir())).resolve()
source=Path(__file__).resolve().parents[1]/'renders'/'unreal'
root='/Game/Qingfu'
map_path=root+'/NorthCourt'
assets=u.EditorAssetLibrary
tools=u.AssetToolsHelpers.get_asset_tools()
edit=u.MaterialEditingLibrary
actors=u.get_editor_subsystem(u.EditorActorSubsystem)
levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
manifest=json.loads((source/'catalog.json').read_text())
if assets.does_asset_exist(map_path):
    raise RuntimeError('Map already exists. Preserve edits and build in a new project copy.')
world=u.EditorLoadingAndSavingUtils.new_blank_map(False)
u.SystemLibrary.execute_console_command(world,'Interchange.FeatureFlags.Import.FBX 0')
u.SystemLibrary.execute_console_command(world,'Interchange.FeatureFlags.Import.PNG 0')

def import_file(file,category):
    path=root+'/'+category
    name=Path(file).stem
    existing=assets.load_asset(path+'/'+name) if assets.does_asset_exist(path+'/'+name) else None
    if existing: return existing
    # Keep the asset source path project-relative for portable UE packages.
    local=base/'Content'/'SourceArt'/file
    local.parent.mkdir(parents=True,exist_ok=True)
    copyfile(source/file,local)
    task=u.AssetImportTask()
    for k,v in dict(filename=str(local),destination_path=path,
                    destination_name=name,automated=True,save=True,replace_existing=False).items():
        task.set_editor_property(k,v)
    if category=='Meshes':
        options=u.FbxImportUI()
        options.set_editor_property('import_mesh',True)
        options.set_editor_property('import_as_skeletal',False)
        options.set_editor_property('import_materials',False)
        options.set_editor_property('import_textures',False)
        options.set_editor_property('automated_import_should_detect_type',False)
        options.set_editor_property('mesh_type_to_import',u.FBXImportType.FBXIT_STATIC_MESH)
        data=options.get_editor_property('static_mesh_import_data')
        data.set_editor_property('combine_meshes',True)
        data.set_editor_property('generate_lightmap_u_vs',False)
        data.set_editor_property('auto_generate_collision',False)
        basis=u.FBXNormalImportMethod
        data.set_editor_property('normal_import_method',
            basis.FBXNIM_IMPORT_NORMALS_AND_TANGENTS if name=='SM_Pools' else basis.FBXNIM_IMPORT_NORMALS)
        task.set_editor_property('options',options)
    tools.import_asset_tasks([task])
    objects=task.get_objects()
    if not objects: raise RuntimeError('Empty import: '+file)
    return objects[0]

def solid(name,info):
    path=root+'/Materials'
    if assets.does_asset_exist(path+'/'+name): return assets.load_asset(path+'/'+name)
    m=tools.create_asset(name,path,u.Material,u.MaterialFactoryNew())
    def node(kind,y,prop):
        v=edit.create_material_expression(m,kind,-490,y)
        assert edit.connect_material_property(v,'',prop)
        return v
    props=u.MaterialProperty
    if info.get('leaves'): m.set_editor_property('two_sided',True)
    if info.get('vertex_color'):
        node(u.MaterialExpressionVertexColor,-300,props.MP_BASE_COLOR)
    elif 'map' in info:
        tex=import_file(info['map'],'Images')
        v=node(u.MaterialExpressionTextureSample,-320,props.MP_BASE_COLOR)
        v.set_editor_property('texture',tex)
    else:
        v=node(u.MaterialExpressionConstant3Vector,-300,props.MP_BASE_COLOR)
        v.set_editor_property('constant',u.LinearColor(*info['color']))
    for channel,y,prop in [('rough',30,props.MP_ROUGHNESS),('metal',180,props.MP_METALLIC)]:
        node(u.MaterialExpressionConstant,y,prop).set_editor_property('r',float(info[channel]))
    if 'normal' in info:
        tex=import_file(info['normal'],'Images')
        tex.set_editor_property('srgb',False)
        tex.set_editor_property('compression_settings',u.TextureCompressionSettings.TC_NORMALMAP)
        tex.set_editor_property('flip_green_channel',True)
        assets.save_loaded_asset(tex)
        v=node(u.MaterialExpressionTextureSample,350,props.MP_NORMAL)
        v.set_editor_property('texture',tex)
        v.set_editor_property('sampler_type',u.MaterialSamplerType.SAMPLERTYPE_NORMAL)
    edit.recompile_material(m)
    assets.save_loaded_asset(m)
    return m

def spawn(kind,pos=(0,0,0),rotation=(0,0,0)):
    return actors.spawn_actor_from_class(kind,u.Vector(*pos),u.Rotator(*rotation))

def prop(actor,name):
    return actor.get_editor_property(name)

used={}
for section in manifest['sections']:
    mesh=import_file('SM_'+section+'.fbx','Meshes')
    slots=mesh.get_editor_property('static_materials')
    for index, slot in enumerate(slots):
        label=str(slot.get_editor_property('imported_material_slot_name'))
        if label not in manifest['materials']: label=str(slot.get_editor_property('material_slot_name'))
        if label not in manifest['materials']: raise ValueError((mesh.get_name(),label))
        if label not in used: used[label]=solid(label,manifest['materials'][label])
        mesh.set_material(index,used[label])
        assert mesh.get_material(index)==used[label], (section,index,label)
    body=mesh.get_editor_property('body_setup')
    if body:
        body.set_editor_property('collision_trace_flag',u.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
    assets.save_loaded_asset(mesh,False)
    a=spawn(u.StaticMeshActor)
    c=prop(a,'static_mesh_component')
    c.set_static_mesh(mesh)
    a.set_actor_label('QF_'+section)
    a.set_folder_path('Court')
    print('QINGFU_SECTION',section,len(slots),mesh.get_bounds().box_extent)

sun=spawn(u.DirectionalLight,(0,0,3000),(0,-41,-38))
c=prop(sun,'light_component')
c.set_mobility(u.ComponentMobility.MOVABLE)
c.set_intensity(4.35)
c.set_light_color(u.LinearColor(1,.839,.635))
c.set_editor_property('atmosphere_sun_light',True)
spawn(u.SkyAtmosphere)
sky=spawn(u.SkyLight,(0,0,2100))
c=prop(sky,'light_component')
c.set_mobility(u.ComponentMobility.MOVABLE)
c.set_editor_property('real_time_capture',True)
c.set_intensity(1.12)
spawn(u.ExponentialHeightFog,(0,0,-500))
spawn(u.PlayerStart,(400,990,125),(0,0,-112))
camera=spawn(u.CameraActor,(480,860,169),(0,12,-119))
camera.set_actor_label('CourtHero')
assert u.EditorLoadingAndSavingUtils.save_map(world,map_path)
print('QINGFU_BUILT',len(manifest['sections']),len(used),map_path)
