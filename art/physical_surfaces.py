"""Blender-authored material relief library. Rebuild:
  blender -b --factory-startup -P art/physical_surfaces.py

RGBA packed as signed world-height gradients, absolute perceptual roughness,
and small albedo variation. Guard pixels are copies from adjacent tile edges.
All heights and periods below are in world metres, not arbitrary UV units.
The existing sports EPDM/turf and glass shaders keep their independent finishes.
"""
import bpy
from math import pi, sin, cos, sqrt
from mathutils import Vector, noise
from pathlib import Path
import struct,zlib

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
out=Path(__file__).resolve().parents[1]/'assets'
n=128
pad=16
pitch=n+pad*2
cols,rows=4,3
w,h=pitch*cols,pitch*rows

# Index order matches SURFACE in surfaces.ts.
# name, color (sRGB swatch display only), tile size (m), roughness, relief (m), tone range
specs=[
    ('Asphalt - mineral chips in binder',(.24,.24,.24),(.46,.46),.90,.0022,.14),
    ('Pavers - fine granite',(.72,.68,.61),(.54,.54),.84,.0008,.075),
    None,
    ('Stone - honed pale aggregate',(.57,.56,.51),(.52,.52),.79,.0014,.12),
    None,
    ('Pier - sand cast cement',(.73,.64,.50),(.57,.57),.85,.0012,.09),
    ('Roof - fired ceramic mineral glaze',(.22,.32,.43),(.55,.55),.47,.00035,.06),
    ('Bark - irregular fissures',(.36,.26,.19),(.42,1.26),.95,.0085,.22),
    ('Timber - horizontal growth fibre',(.48,.25,.12),(1.25,.42),.65,.0012,.13),
    ('Metal - painted powder coating',(.22,.30,.38),(.45,.45),.53,.00022,.055),
    ('Wall - mineral plaster',(.79,.68,.53),(.58,.58),.89,.0011,.09),
    ('Brick - fired clay',(.63,.42,.25),(.64,.64),.88,.0017,.12),
]
def sat(a):return max(0,min(1,a))
def g(p,f):return noise.noise_vector(p*f)[1]
def fields(i,u,v):
    a,b=u*2*pi,v*2*pi
    # Four periodic coordinates map into a toroidal 3D manifold.
    p=Vector(((1+.39*cos(b))*cos(a),(1+.39*cos(b))*sin(a),.39*sin(b)))
    c=g(p,3.7)
    f=g(p,16.8)
    grain=g(p,52.)
    coarse=g(p,7.2)
    if i==0:
        # Fine angular mineral grains, with low valleys in black binder.
        chips=sat(.47+1.7*f+.32*grain)
        return .60*chips+.20*coarse+.12*grain, .87+.09*chips-.035*coarse, .70*chips+.14*grain-.34
    if i==1:
        pits=sat((f+.18)*1.4)
        return .40*grain-.46*pits+.13*c, .81+.11*pits, grain*.55-coarse*.19
    if i==3:
        split=abs(sin(a*4+b+1.7*c+.8*f))
        mineral=coarse*.46+grain*.25-.3*(1-split)**5
        return mineral, .74+.1*sat(.55+f), mineral*.73
    if i==5 or i==10:
        pit=sat((f-.05)*1.8)
        return .33*grain+.22*coarse-.48*pit, .84+.09*pit+.035*grain, .34*coarse+.2*grain-.42*pit
    if i==6:
        return grain*.25+.18*c, .43+.09*sat(.5+f), .23*c+.18*f
    if i==7:
        fissure=abs(sin(a*6+1.4*sin(b)+2.1*c+.25*f))
        relief=sat(fissure*1.8)*.65+.21*f+.13*grain
        return relief, .92+.055*sat(relief), relief-.39
    if i==8:
        growth=sin(b*9+.7*sin(a)+1.8*c+.14*f)
        grainLong=sin(b*23+1.1*sin(a*2)+2.7*c)
        return growth*.3+grainLong*.17+.1*grain, .61+.09*sat(.5+.5*growth), growth*.4+.19*grainLong
    if i==9:
        return grain*.28+.15*f, .47+.13*sat(.5+f), .35*grain+.2*f
    if i==11:
        pits=sat((f-.14)*1.7)
        return .34*grain+.32*coarse-.45*pits, .84+.09*pits, coarse*.55+.16*grain-.25*pits
    return 0, .8, 0

# Use byte-exact linear-data PNG instead of display-transforming Blender render output.
raw=bytearray([128,128,200,128])*(w*h)
def pack(x):return round(sat(x)*255)
for i,spec in enumerate(specs):
    if spec is None:continue
    name,color,period,rough,depth,tone=spec
    pixels=[fields(i,(x+.5)/n,(y+.5)/n) for y in range(n) for x in range(n)]
    def H(x,y):return pixels[(y%n)*n+x%n][0]
    tile=[]
    for y in range(n):
        for x in range(n):
            height,r,t=pixels[y*n+x]
            # Negative height gradient, bounded to +/-0.5 tangent slope for stable filtering.
            dx=-(H(x+1,y)-H(x-1,y))*depth*n/(2*period[0])
            dy=-(H(x,y+1)-H(x,y-1))*depth*n/(2*period[1])
            tile.append(bytes([pack(.5+dx),pack(.5+dy),pack(r),pack(.5+t*tone)]))
    for y in range(-pad,n+pad):
        for x in range(-pad,n+pad):
            # PNG row0 top, UV row0 bottom, invert Y for TextureLoader's flipY.
            ix=(i%cols)*pitch+pad+x
            iy=h-1-((i//cols)*pitch+pad+y)
            pos=4*(iy*w+ix)
            raw[pos:pos+4]=tile[(y%n)*n+x%n]
def chunk(typ,data):
    return struct.pack('>I',len(data))+typ+data+struct.pack('>I',zlib.crc32(typ+data)&0xffffffff)
file=out/'physical-surfaces.png'
scan=b''.join(b'\0'+raw[y*w*4:(y+1)*w*4] for y in range(h))
file.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',w,h,8,6,0,0,0))+
                 chunk(b'IDAT',zlib.compress(scan,9))+chunk(b'IEND',b''))
image=bpy.data.images.load(str(file))
image.colorspace_settings.name='Non-Color'
image.alpha_mode='CHANNEL_PACKED'
image.pack()
for i,spec in enumerate(specs):
    if spec is None:continue
    name,color,period,rough,depth,tone=spec
    bpy.ops.mesh.primitive_cube_add(size=1,location=((i%cols)*1.6,(i//cols)*1.5,0))
    obj=bpy.context.object;obj.name=name;obj.scale=(.62,.54,.11)
    # Normal-map preview uses the same linear gradients as the game, not a second random map.
    material=bpy.data.materials.new(name);material.use_nodes=True
    obj.data.materials.append(material)
    material.diffuse_color=(*color,1)
    nodes=material.node_tree.nodes;links=material.node_tree.links
    bsdf=nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value=(*color,1)
    bsdf.inputs['Roughness'].default_value=rough
    uv=nodes.new('ShaderNodeTexCoord');uv.location=(-880,100)
    scale=nodes.new('ShaderNodeVectorMath');scale.operation='MULTIPLY';scale.location=(-680,100)
    scale.inputs[1].default_value=(n/w,n/h,0)
    links.new(uv.outputs['UV'],scale.inputs[0])
    shift=nodes.new('ShaderNodeVectorMath');shift.operation='ADD';shift.location=(-490,100)
    shift.inputs[1].default_value=((i%cols*pitch+pad)/w,(i//cols*pitch+pad)/h,0)
    links.new(scale.outputs[0],shift.inputs[0])
    tex=nodes.new('ShaderNodeTexImage');tex.image=image;tex.location=(-300,100)
    links.new(shift.outputs[0],tex.inputs[0])
    split=nodes.new('ShaderNodeSeparateColor');split.location=(-80,100);links.new(tex.outputs['Color'],split.inputs[0])
    # RG encoded as ±0.5 gradients, normal z approximately 1.
    combine=nodes.new('ShaderNodeCombineColor')
    links.new(split.outputs[0],combine.inputs[0]);links.new(split.outputs[1],combine.inputs[1])
    combine.inputs[2].default_value=1
    normal=nodes.new('ShaderNodeNormalMap')
    links.new(combine.outputs[0],normal.inputs['Color']);normal.inputs['Strength'].default_value=.5
    links.new(normal.outputs[0],bsdf.inputs['Normal'])
    links.new(split.outputs[2],bsdf.inputs['Roughness'])
    obj['Metre-scale repeating tile']=period
    obj['Height range (m)']=depth
    obj['Atlas tile']=i
bpy.ops.object.select_all(action='DESELECT')
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_distance=9
            area.spaces.active.region_3d.view_location=(2.5,1.5,0)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'PhysicalSurfaces.blend'),compress=True)
print('Packed physical surface atlas',w,h, 'active families',sum(bool(s) for s in specs))
