"""Author / rebake contact, recovery and aerial poses on the existing student rig.
blender -b --factory-startup -P art/locomotion.py
After editing the three actions: blender -b assets/Locomotion.blend -P art/locomotion.py -- --rebake
The small workbench links the existing Schoolmates meshes, never duplicates portraits.
"""
import bpy, json, sys
from pathlib import Path
from math import pi
out=Path(__file__).resolve().parents[1]/'assets'
frames=32
if '--rebake' not in sys.argv:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    with bpy.data.libraries.load(str(out/'Schoolmates.blend'),link=True) as (src,dst):
        dst.objects=['Tracksuit','Uniform','PlayerHead','SchoolCrest']
    linked={o.name:o for o in dst.objects}
    rig=linked['Tracksuit'].copy();rig.data=rig.data.copy();rig.name='Locomotion preview'
    bpy.context.collection.objects.link(rig)
    for nm,bone in [('Uniform',None),('PlayerHead','Head'),('SchoolCrest','Chest')]:
        ob=linked[nm].copy();mx=ob.matrix_world.copy()
        bpy.context.collection.objects.link(ob);ob.parent=rig
        if bone:
            ob.parent_type='BONE';ob.parent_bone=bone
        else:
            for mod in ob.modifiers:
                if mod.type=='ARMATURE':mod.object=rig
        bpy.context.view_layer.update();ob.matrix_world=mx
    scene=bpy.context.scene;scene.render.fps=32;scene.frame_end=33
    rig.animation_data_create()
    def action(name):
        a=bpy.data.actions.new(name);a.use_fake_user=True
        rig.animation_data.action=a
        return a
    def key(name,axis,values,phase=0):
        pb=rig.pose.bones[name];pb.rotation_mode='XYZ'
        for i in range(9):
            pb.rotation_euler[axis]=values[(i+phase)%8]
            pb.keyframe_insert('rotation_euler',index=axis,frame=1+i*4,group=name)
    def finish(a):
        for fc in a.fcurves:
            for k in fc.keyframe_points:
                k.interpolation='BEZIER';k.handle_left_type=k.handle_right_type='AUTO_CLAMPED'
    for running in [False,True]:
        a=action('Run' if running else 'Walk')
        # Left heel strike is frame 1; elbow trails shoulder reversal.
        shoulder=([-.66,-.83,-.56,-.03,.44,.52,.20,-.33] if running else
            [-.43,-.47,-.31,-.05,.25,.30,.15,-.16])
        elbow=([1.08,.91,.79,.98,1.32,1.45,1.39,1.25] if running else
            [.36,.29,.27,.35,.49,.56,.53,.45])
        twist=([.158,.175,.077,-.058,-.158,-.175,-.077,.058] if running else
            [.103,.098,.051,-.043,-.103,-.098,-.051,.043])
        roll=([-.013,.017,.032,.026,.013,-.017,-.032,-.026] if running else
            [-.016,.017,.041,.029,.016,-.017,-.041,-.029])
        pitch=([-.189,-.229,-.244,-.203]*2 if running else [-.051,-.080,-.067,-.044]*2)
        key('Chest',1,twist);key('Chest',2,roll);key('Chest',0,pitch)
        for side,phase in [('L',0),('R',4)]:
            key('Arm'+side,0,shoulder,phase);key('Elbow'+side,0,elbow,phase)
            key('Thigh'+side,0,[.7,.39,-.01,-.25,-.29,.15,.77,.93] if running else
                [.46,.31,.12,-.08,-.21,.09,.38,.52],phase)
            key('Knee'+side,0,[-.38,-.68,-.62,-.92,-1.55,-1.90,-1.35,-.64] if running else
                [-.23,-.39,-.21,-.13,-.24,-.90,-.72,-.31],phase)
        finish(a)
    a=action('Jump')
    # Normalized ballistic phase: push, release, apex, open, approach.
    # Body pitch, near/far knee, shoulder, wrist reach each have their own timing.
    channels={
        ('ThighL',0):[.18,.26,.54,.76,.80,.72,.53,.32,.23],
        ('ThighR',0):[-.09,-.15,.02,.29,.42,.39,.30,.21,.19],
        ('KneeL',0):[-.31,-.40,-.85,-1.08,-1.14,-1.05,-.79,-.55,-.36],
        ('KneeR',0):[-.38,-.64,-1.10,-1.36,-1.41,-1.27,-1.0,-.70,-.42],
        ('ArmL',0):[-.47,-.19,.20,.40,.46,.39,.24,-.02,-.13],
        ('ArmR',0):[.40,.50,.57,.49,.34,.11,-.14,-.26,-.22],
        ('ElbowL',0):[.66,.83,1.05,1.11,1.03,.83,.66,.48,.43],
        ('ElbowR',0):[.96,1.10,1.15,1.04,.93,.75,.61,.46,.40],
        ('Chest',0):[-.15,-.20,-.22,-.19,-.13,-.09,-.08,-.11,-.17],
        # These two channels are LOCAL foot rotations in the Blender pose.
    }
    pitches=([-.25,-.36,-.34,-.24,-.11,-.03,.04,.08,.06],
             [-.41,-.55,-.51,-.34,-.18,-.08,.0,.05,.055])
    for side,target in zip(['L','R'],pitches):
        channels[('Foot'+side,0)]=[v-t-k for v,t,k in zip(target,channels['Thigh'+side,0],channels['Knee'+side,0])]
    for (name,axis),vals in channels.items():
        pb=rig.pose.bones[name];pb.rotation_mode='XYZ'
        for i,v in enumerate(vals):
            pb.rotation_euler[axis]=v;pb.keyframe_insert('rotation_euler',index=axis,frame=1+i*4,group=name)
    finish(a);rig.animation_data.action=bpy.data.actions['Walk']
    for lib in bpy.data.libraries: lib.filepath='//Schoolmates.blend'
    scene.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Locomotion.blend'),compress=True)
# Export only the channels used at runtime: no rig duplication or root motion.
# Grounded legs are solved against the contacted floor rather than baked twice.
ground=[('ArmL',0),('ElbowL',0),('Chest',1),('Chest',2),('Chest',0)]
air=[(b+s,0) for b in ['Thigh','Knee','Arm','Elbow','Foot'] for s in ['L','R']]+[('Chest',0)]
table={}
for name,channels in [('Walk',ground),('Run',ground),('Jump',air)]:
    a=bpy.data.actions[name]
    curves=[a.fcurves.find('pose.bones["'+bone+'"].rotation_euler',index=index) for bone,index in channels]
    table[name]=[[round(fc.evaluate(1+i),5) for fc in curves] for i in range(frames+1)]
(out/'locomotion.json').write_text(json.dumps(table,separators=(',',':'))+'\n')
