"""Author / rebake contact, recovery and aerial poses on the existing student rig.
blender -b --factory-startup -P art/locomotion.py
After editing the actions: blender -b assets/Locomotion.blend -P art/locomotion.py -- --rebake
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
        # Clear transforms so previewing any action never inherits a previous
        # action's keyed channels (the preview rig is reusable).
        rig.animation_data.action=None
        for pb in rig.pose.bones:
            pb.rotation_mode='XYZ';pb.rotation_euler=(0,0,0);pb.location=(0,0,0)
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
        # Restrained shoulder abduction, coronal roll and forearm pronation
        # accompany the sagittal swing. The head counter-rotates to keep the
        # gaze approximately level; feet are constrained to contact in game.
        key('Head',0,[-v*.78+delta for v,delta in zip(pitch,[.015,.020,.010,.0]*2)])
        key('Head',1,[-v*.74 for v in twist]);key('Head',2,[-v*.72 for v in roll])
        for side,phase,sgn in [('L',0,-1),('R',4,1)]:
            key('Arm'+side,2,[sgn*v for v in ([.111,.129,.152,.139,.107,.091,.106,.125] if running else [.064,.070,.083,.079,.060,.052,.062,.071])],phase)
            key('Elbow'+side,1,[sgn*v for v in ([.16,.18,.11,.03,-.04,-.015,.065,.12] if running else [.06,.09,.08,.035,-.025,-.05,-.006,.039])],phase)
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
    finish(a)

    # Full-body additive performance clips. Each is authored as actual
    # keyframes on the same editable rig and baked at the same 33 samples as
    # locomotion; yaw/pitch during camera look and planted-foot IK remain procedural.
    # Chest x/y/z, head x/y/z, arm L/R x/z, elbow L/R x/y, Hips roll.
    gesture_channels=[('Chest',axis) for axis in range(3)]+[('Head',axis) for axis in range(3)]+[(b+side,axis) for side in ['L','R'] for b,axes in [('Arm',[0,2]),('Elbow',[0,1])] for axis in axes]+[('Hips',2)]
    def performance(name,rows):
        a=action(name)
        for i,row in enumerate(rows):
            for (bone,axis),v in zip(gesture_channels,row):
                pb=rig.pose.bones[bone]; pb.rotation_euler[axis]=v
                pb.keyframe_insert('rotation_euler',index=axis,frame=1+i*4,group=bone)
        finish(a)
    # Idle 3.8 seconds in game. Two breathing arcs, relaxed shoulders with
    # asymmetric weight shift and small head scan instead of a frozen T-pose.
    rest=[
        [.006,-.018,-.012, -.015,.022,.009, -.095,-.068,.255,.038, -.105,.075,.282,-.025,.006],
        [.014,-.020,-.015, -.020,.015,.012, -.086,-.071,.267,.041, -.094,.081,.297,-.031,.009],
        [.022,-.014,-.019, -.026,.008,.015, -.076,-.074,.286,.046, -.091,.084,.310,-.035,.014],
        [.014,-.002,-.013, -.015,-.011,.013, -.087,-.069,.270,.038, -.099,.078,.294,-.027,.009],
        [.005,.016,.007, -.006,-.022,-.004, -.103,-.061,.250,.026, -.119,.070,.274,-.012,-.005],
        [.011,.018,.012, -.012,-.016,-.008, -.093,-.066,.263,.034, -.107,.078,.283,-.019,-.008],
        [.018,.012,.006, -.019,-.006,-.005, -.081,-.070,.276,.041, -.098,.082,.297,-.025,-.004],
        [.012,-.006,-.006, -.016,.013,.005, -.088,-.068,.265,.037, -.099,.077,.292,-.025,.002]]
    performance('Idle',rest+[rest[0]])
    low_rows=[]
    for i in range(8):
        a=[-.44,-.48,-.33,-.12,.19,.24,.12,-.16][i]
        b=[-.44,-.48,-.33,-.12,.19,.24,.12,-.16][(i+4)%8]
        low_rows.append([-.425+.025*[0,1,.5,-.6][i%4],
            .052*[1,.8,.2,-.5,-1,-.8,-.2,.5][i], .024*[0,1,1,.3,0,-1,-1,-.3][i],
            .26,-.04*[1,.8,.2,-.5,-1,-.8,-.2,.5][i],0,
            a,-.12,.77+.15*[0,.6,1,.6,0,-.6,-1,-.6][i],.075,
            b,.12,.77+.15*[0,.6,1,.6,0,-.6,-1,-.6][(i+4)%8],-.075,0])
    performance('CrouchWalk',low_rows+[low_rows[0]])
    seat=[
        rest[0],
        [.025,-.015,.01,-.04,.02,0,.02,-.11,.50,.05,.01,.11,.48,-.05,0],
        [-.46,-.02,.015,.28,0,0,.10,-.13,.85,.06,.09,.13,.82,-.06,0],
        [-.57,-.015,.01,.34,0,0,.26,-.14,1.10,.08,.24,.14,1.06,-.08,0],
        [-.31,-.014,.008,.20,.01,.005,.26,.065,.69,.08,.24,-.065,.71,-.08,0],
        [-.15,-.016,.007,.10,.016,.008,.28,.08,.67,.09,.26,-.08,.70,-.09,0],
        [-.075,-.012,.006,.04,.018,.008,.30,.09,.68,.105,.28,-.09,.70,-.09,0],
        [-.062,-.012,.006,.03,.018,.008,.30,.09,.68,.105,.28,-.09,.70,-.09,0]]
    performance('Sit',seat+[seat[-1]])
    high=[
        rest[0],[-.067,-.08,.03,.048,.045,-.02,-.24,-.12,.42,.05,.43,.10,.53,.24,0],
        [-.105,-.16,.055,.071,.10,-.045,-.36,-.20,.50,.05,1.12,-.05,.84,.76,-.015],
        [-.07,-.22,.075,.038,.13,-.05,-.32,-.19,.44,.04,1.69,-.13,.77,1.18,-.028],
        [-.025,-.20,.06,.021,.12,-.03,-.24,-.14,.38,.03,1.77,-.14,.68,1.26,-.025],
        [-.01,-.13,.045,.008,.08,-.022,-.18,-.1,.37,.03,1.48,-.10,.83,1.06,-.018],
        [.015,-.05,.015,-.018,.04,0,-.13,-.085,.30,.03,.74,.11,.62,.52,0],
        [.01,-.02,.002,-.018,.025,.003,-.10,-.07,.27,.03,.18,.095,.38,.11,0],
        rest[0]]
    performance('HighFive',high)
    talk=[
        rest[0],
        [-.025,.045,.009,.021,-.02,-.014,.28,-.11,.78,.20,-.08,.075,.28,-.04,0],
        [-.018,.073,.015,.045,-.04,-.012,.43,-.17,.94,.33,-.06,.095,.34,-.1,.008],
        [-.018,.04,.012,-.04,-.027,.005,.32,-.10,.74,.23,-.04,.11,.51,-.15,.006],
        [.014,-.02,-.01,-.007,.035,.015,-.17,-.095,.48,.1,.33,.13,.79,-.23,-.006],
        [-.015,-.061,-.013,.037,.044,.02,-.10,-.077,.32,.052,.43,.20,.94,-.28,-.006],
        [-.006,-.036,-.005,-.004,.022,.012,-.09,-.069,.27,.034,.22,.12,.62,-.18,0],
        [.006,-.018,-.012,-.023,.025,.008,-.093,-.068,.264,.039,-.118,.08,.31,-.05,0]]
    performance('Talk',talk+[talk[0]])
    photo=[-.025,.042,-.012,-.025,-.036,.022,-.12,-.066,.25,.035,-.20,.082,.48,-.10,.004]
    performance('Photo',[rest[0],photo,photo,photo,photo,photo,photo,photo,photo])
    # Preview crouch/sit leg poses in Blender as well, including pelvis
    # compression; runtime still uses the precise IK for shoe contact.
    for name,thigh,knee,hip in [
        ('CrouchWalk',[.95,.73,.62,.71,.93,.91,1.19,1.18],[-1.53,-1.36,-1.28,-1.40,-1.52,-1.86,-1.65,-1.56],-.34),
        ('Sit',[0,.21,.67,1.09,1.38,1.57,1.57,1.57],[-.1,-.39,-.99,-1.38,-1.54,-1.57,-1.57,-1.57],-.37)]:
        rig.animation_data.action=bpy.data.actions[name]
        for side,phase in [('L',0),('R',4 if name=='CrouchWalk' else 0)]:
            if name=='Sit':
                for bone,seq in [('Thigh',thigh),('Knee',knee),('Foot',[-a-b for a,b in zip(thigh,knee)])]:
                    pb=rig.pose.bones[bone+side]
                    for i,v in enumerate(seq+[seq[-1]]):
                        pb.rotation_euler[0]=v;pb.keyframe_insert('rotation_euler',index=0,frame=1+i*4,group=bone+side)
            else:
                key('Thigh'+side,0,thigh,phase);key('Knee'+side,0,knee,phase)
                key('Foot'+side,0,[-a-b for a,b in zip(thigh,knee)],phase)
        for i in range(9):
            pb=rig.pose.bones['Hips'];pb.location[1]=hip*(min(i/5,1) if name=='Sit' else 1)
            pb.keyframe_insert('location',index=1,frame=1+i*4,group='Hips')
        finish(bpy.data.actions[name])
    rig.animation_data.action=bpy.data.actions['Walk']
    for lib in bpy.data.libraries: lib.filepath='//Schoolmates.blend'
    scene.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Locomotion.blend'),compress=True)
# Export only the channels used at runtime: no rig duplication or root motion.
# Grounded legs are solved against the contacted floor rather than baked twice.
ground=[('ArmL',0),('ElbowL',0),('Chest',1),('Chest',2),('Chest',0),('ArmL',2),('ElbowL',1),('Head',0),('Head',1),('Head',2)]
air=[(b+s,0) for b in ['Thigh','Knee','Arm','Elbow','Foot'] for s in ['L','R']]+[('Chest',0)]
table={}
performance=[('Chest',axis) for axis in range(3)]+[('Head',axis) for axis in range(3)]+[(b+side,axis) for side in ['L','R'] for b,axes in [('Arm',[0,2]),('Elbow',[0,1])] for axis in axes]+[('Hips',2)]
for name,channels in [('Walk',ground),('Run',ground),('Jump',air)]+[(name,performance) for name in ['Idle','CrouchWalk','Sit','HighFive','Talk','Photo']]:
    a=bpy.data.actions[name]
    curves=[a.fcurves.find('pose.bones["'+bone+'"].rotation_euler',index=index) for bone,index in channels]
    table[name]=[[round(fc.evaluate(1+i),5) for fc in curves] for i in range(frames+1)]
(out/'locomotion.json').write_text(json.dumps(table,separators=(',',':'))+'\n')
