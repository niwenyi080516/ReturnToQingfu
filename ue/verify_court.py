"""Check the saved map in a separate UE commandlet without modifying it."""
import unreal as u
world=u.EditorLoadingAndSavingUtils.load_map('/Game/Qingfu/NorthCourt')
assert world
all_actors=u.get_editor_subsystem(u.EditorActorSubsystem).get_all_level_actors()
zones={a.get_actor_label()[3:]:a for a in all_actors if a.get_actor_label().startswith('QF_')}
assert len(zones)==16, list(zones)
materials=set()
for name,actor in zones.items():
    c=actor.get_component_by_class(u.StaticMeshComponent)
    mesh=c.get_editor_property('static_mesh')
    assert mesh and c.get_num_materials()>0,name
    for i in range(c.get_num_materials()):
        m=c.get_material(i)
        assert m and m.get_path_name().startswith('/Game/Qingfu/Materials/'),(name,i,m)
        materials.add(m.get_path_name())
    origin,extent=actor.get_actor_bounds(False)
    if name in ('Sage','School07','Pools','School01'):
        print('QINGFU_CENTER',name,tuple(round(q,2) for q in (origin.x,origin.y,origin.z,extent.x,extent.y,extent.z)))
    if name=='Sage':
        assert abs(extent.x-315)<1 and abs(extent.z-194)<1
    if name=='Pools':
        assert abs(extent.x-5200)<1 and abs(extent.y-1600)<1
for kind in [u.SkyLight,u.SkyAtmosphere,u.DirectionalLight,u.PlayerStart,u.CameraActor]:
    assert any(isinstance(a,kind) for a in all_actors),kind
for a in all_actors:
    if not isinstance(a,(u.PlayerStart,u.CameraActor)): continue
    p=a.get_actor_location()
    d=a.get_actor_forward_vector()
    assert p.y>0 and p.x*d.x+p.y*d.y < -820, (p,d)
assert len(materials)==73, len(materials)
print('QINGFU_VERIFIED',len(zones),len(materials))
