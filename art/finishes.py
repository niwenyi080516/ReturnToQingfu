"""Three full-scale campus finish samples and their packed, tileable height tile.
blender -b --factory-startup -P art/finishes.py
R lime/ochre render; G split granite; B fluted bark. The game keeps the
building colours and room identity from its own geometry.
"""
import bpy
from pathlib import Path
from math import cos, sin, pi
from mathutils import Vector, noise
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
out=Path(__file__).resolve().parents[1]/'assets'
n=192
image=bpy.data.images.new('Finish relief | R - render, G - granite, B - bark',n,n,alpha=False)
image.colorspace_settings.name='Non-Color'
def sat(x):return min(1,max(0,x))
def grain(p,h):return noise.noise_vector(p*h)[1]
pixels=[]
for y in range(n):
    v=(y+.5)/n*2*pi
    for x in range(n):
        u=(x+.5)/n*2*pi
        # A closed torus is seamless in both axes, including the tile slope.
        p=Vector(((1+.34*cos(v))*cos(u),(1+.34*cos(v))*sin(u),.34*sin(v)))
        d=grain(p,4.7); splinter=grain(p,18.4); fine=grain(p,60)
        pits=max(0,splinter-.27)*1.65
        lime=sat(.52+.21*d+.23*fine+.19*cos(3*v+5*d)-pits)
        mineral=sat(.38+.25*grain(p,8.1)+.56*sat(.48+3.1*splinter)+.13*fine)
        line=abs(sin(7*u+2.1*d+.62*sin(v)+.25*splinter))
        bark=sat(.21+.51*min(1,line*2.6)+.15*d+.14*splinter+.05*fine)
        pixels.extend([lime,mineral,bark,1])
image.pixels.foreach_set(pixels);image.update()
image.file_format='PNG';image.filepath_raw=str(out/'campus-finish.png')
image.save();image.pack()
for i,(name,color,rough,depth) in enumerate([
    ('Ochre | mineral render',(.52,.30,.14,1),.91,.030),
    ('Granite | cut plinth',(.29,.30,.28,1),.77,.022),
    ('Bark | silver fissures',(.19,.11,.065,1),.96,.075)]):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(i*1.3,0,0))
    ob=bpy.context.object;ob.name=name;ob.scale=(.53,.16,.66)
    bevel=ob.modifiers.new('Rounded sample edge','BEVEL');bevel.width=.035;bevel.segments=3
    mat=bpy.data.materials.new(name);mat.use_nodes=True;ob.data.materials.append(mat)
    nodes=mat.node_tree.nodes;link=mat.node_tree.links.new
    shader=nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=color;shader.inputs['Roughness'].default_value=rough
    tex=nodes.new('ShaderNodeTexImage');tex.image=image;tex.location=(-600,0)
    split=nodes.new('ShaderNodeSeparateColor');split.location=(-380,0);link(tex.outputs['Color'],split.inputs[0])
    bump=nodes.new('ShaderNodeBump');bump.location=(-150,0)
    bump.inputs['Distance'].default_value=depth;bump.inputs['Strength'].default_value=.43
    link(split.outputs[i],bump.inputs['Height']);link(bump.outputs[0],shader.inputs['Normal'])
bpy.ops.wm.save_as_mainfile(filepath=str(out/'CampusFinishes.blend'),compress=True)
