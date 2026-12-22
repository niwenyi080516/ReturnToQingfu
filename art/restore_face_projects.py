"""Update the editable Blender files with the exact final runtime face meshes.
Usage: blender -b --factory-startup -P art/restore_face_projects.py
Run after art/restore_faces.py. Non-face objects and rig stay in place.
"""
from pathlib import Path
import bpy

ROOT=Path(__file__).resolve().parents[1]

def update_project(kind,assets=ROOT/'assets'):
    project={'students':'Schoolmates.blend','wang':'WangPortrait.blend'}[kind]
    names={'students':['PlayerHead','NiHead'], 'wang':['WangSkin','WangSkinFar','WangEar','WangEarFar','WangBrows']}[kind]
    path=assets/project
    bpy.ops.wm.open_mainfile(filepath=str(path))
    bpy.context.preferences.filepaths.save_version=0
    originals={name:bpy.data.objects[name] for name in names}
    prior=set(bpy.data.objects)
    for name,obj in originals.items():obj.name='QF_previous_'+name
    bpy.ops.import_scene.gltf(filepath=str(assets/(kind+'.glb')))
    imported=set(bpy.data.objects)-prior
    for name,obj in originals.items():
        restored=bpy.data.objects[name];assert restored in imported and restored.type=='MESH'
        original_data=obj.data
        # Keep visibility, collection membership, object placement and other
        # scene authoring state. Only replace the mesh data/materials.
        assert max(abs(restored.matrix_world[r][c]-obj.matrix_world[r][c]) for r in range(4) for c in range(4))<1e-5
        obj.data=restored.data
        if original_data.users==0:bpy.data.meshes.remove(original_data)
        restored.name='QF_temporary_'+name;obj.name=name
        print('Original face restored',name,len(obj.data.polygons),flush=True)
    for obj in imported:bpy.data.objects.remove(obj,do_unlink=True)
    # Remove orphaned copies belonging to the temporary import only. The
    # retained editable high-resolution suit/hair and original rig are intact.
    bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=False,do_recursive=True)
    for image in bpy.data.images:
        if image.source=='FILE' and not image.packed_file:image.pack()
    bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True)

if __name__=='__main__':
    update_project('students')
    update_project('wang')
