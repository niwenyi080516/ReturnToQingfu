"""Original Blender metric kit for the two existing campuses. Rebuild using:
blender -b -t 1 --factory-startup --python-exit-code 1 -P art/campus_envelope.py
Objects are exported at their actual attachment pivot; display offsets belong
only to the editable .blend, never to published instances.
"""
import bpy,bmesh,math,sys,json
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1];dest=ROOT/'assets'
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False);scene=bpy.context.scene
scene.unit_settings.system='METRIC';scene.unit_settings.scale_length=1
bpy.context.preferences.filepaths.save_version=0
def lin(s):
 a=[v/255 for v in bytes.fromhex(s)];return [x/12.92 if x<.04045 else ((x+.055)/1.055)**2.4 for x in a]+[1.]
mats={}
def mat(name,r,metal):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Roughness'].default_value=r;p.inputs['Metallic'].default_value=metal
 v=m.node_tree.nodes.new('ShaderNodeVertexColor');v.layer_name='COLOR_0';m.node_tree.links.new(v.outputs['Color'],p.inputs['Base Color']);mats[name]=m
mat('Folded coated steel',.50,.39);mat('Cut mineral surface',.84,.015);mat('Kiln glazing',.42,.10);mat('Linen and woven cable',.86,0);mat('Finished ash hardwood',.55,.018)
class Piece:
 def __init__(self,name,material):self.name=name;self.mat=material;self.p=[];self.f=[];self.c=[]
 def faces(self,vs,faces,cols):
  count=len(self.p);self.p.extend((x,-z,y) for x,y,z in vs)
  for i,face in enumerate(faces):self.f.append(tuple(count+x for x in face));self.c.append(cols if isinstance(cols,str) else cols[i%len(cols)])
 def beam(self,ax,lo,hi,profile,cols):
  n=len(profile)
  def lift(s,u,v):return [(s,u,v),(u,s,v),(u,v,s)][ax]
  pts=[lift(s,u,v) for s in (lo,hi) for u,v in profile]
  quads=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
  self.faces(pts,quads,cols)
 def box(self,x,y,z,w,h,d,c):
  self.beam(0,x-w/2,x+w/2,[(y-h/2,z-d/2),(y+h/2,z-d/2),(y+h/2,z+d/2),(y-h/2,z+d/2)],c)
 def cyl(self,path,rad,col,n=8):
  p=[Vector(v) for v in path];vs=[]
  for i,center in enumerate(p):
   t=(p[min(i+1,len(p)-1)]-p[max(i-1,0)]).normalized();ref=Vector((0,1,0)) if abs(t.y)<.9 else Vector((1,0,0));u=t.cross(ref).normalized();v=t.cross(u).normalized()
   for k in range(n):vs.append(tuple(center+rad*(math.cos(2*math.pi*k/n)*u+math.sin(2*math.pi*k/n)*v)))
  z=n*(len(p)-1);self.faces(vs,[tuple(range(n-1,-1,-1)),tuple(range(z,z+n))]+[(n*i+k,n*i+(k+1)%n,n*(i+1)+(k+1)%n,n*(i+1)+k) for i in range(len(p)-1) for k in range(n)],col)
 def finish(self):
  m=bpy.data.meshes.new(self.name);m.from_pydata(self.p,[],self.f);m.update();assert not m.validate(verbose=False)
  bm=bmesh.new();bm.from_mesh(m);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(m);bm.free();m.update()
  o=bpy.data.objects.new(self.name,m);scene.collection.objects.link(o);o['local_units']='metres';m.materials.append(mats[self.mat]);uv=m.uv_layers.new(name='Metre projection');cl=m.color_attributes.new(name='COLOR_0',type='BYTE_COLOR',domain='CORNER');uv=m.uv_layers['Metre projection'];cl=m.color_attributes['COLOR_0']
  for f in m.polygons:
   axis=max(range(3),key=lambda k:abs(f.normal[k]));i,j=[(1,2),(0,2),(0,1)][axis];c=lin(self.c[f.index])
   for l in f.loop_indices:
    q=m.vertices[m.loops[l].vertex_index].co;uv.data[l].uv=(q[i],q[j]);cl.data[l].color=c
  m.calc_loop_triangles();assert all(t.area>1e-12 for t in m.loop_triangles);return o
# Physical section of an actual raised pan, return lip / nose over the previous course.
p=Piece('RoofPanMaster','Kiln glazing')
roll=[(0,.014),(.036,.022),(.09,.017),(.19,.010),(.24,.007),(.271,.011),(.292,.033),(.307,.049),(.324,.055),(.343,.050),(.363,.029),(.379,.015),(.4,.014)]
r=[(-.192,.010),(-.180,.014),(-.151,.008),(.08,.003),(.184,.000),(.194,-.003)]
vs=[(x,h+off,z) for z,off in r for x,h in roll];m=len(roll);fs=[(i*m+j,i*m+j+1,(i+1)*m+j+1,(i+1)*m+j) for i in range(len(r)-1) for j in range(m-1)]
c=['376fa4','3d78ac','4279ab','4178aa','4075a5','3d70a1','3c74a7','427db1','4681b7','4580b1','3e77ac','386fa2']*len(r)
p.faces(vs,fs,c)
p.beam(0,0,.40,[(-.004,-.194),(.015,-.194),(.020,-.190),(.008,-.181),(-.006,-.179)],'3a729f');p.finish()
p=Piece('FoldedEave','Folded coated steel');p.beam(0,-.5,.5,[(-.021,-.116),(.061,-.113),(.077,-.092),(.077,.018),(.069,.035),(-.071,.035),(-.082,.054),(-.102,.053),(-.108,.032),(-.091,.010),(.043,.010),(.047,-.084),(-.019,-.084)],['526779','647b8a','667d8a','5b7083','6a8293','60798a','425768','374d63','374c60','41596d','3f5363','4a6173','566b79','435764','4b6476']);p.finish()
p=Piece('CastSpandrel','Cut mineral surface');p.beam(0,-.5,.5,[(-.49,-.105),(.47,-.105),(.50,-.088),(.50,.075),(.477,.12),(.456,.123),(.436,.104),(.427,.047),(-.404,.066),(-.426,.102),(-.464,.103),(-.5,.073)],['b3aea4','c3beb3','c5c1b5','c9c7bd','c1beb3','b2afa4','aea99c','aaa69c','aca89e','b8b5ab','b9b7ac','9e9b91','a8a69b','b5b1a5']);p.finish()
for kind,depth,rect in [('HallChamber',.162,(55,457,55,340)),('DormChamber',.131,(106,407,109,338))]:
 p=Piece(kind,'Cut mineral surface');l,r,t,b=rect
 def ring(l,r,b,t,z):return [(4*(u-.5),v*3.84,z)for u,v in [(l,b),(r,b),(r,t),(l,t)]]
 pts=ring(0,1,0,1,0)+ring(l/512,r/512,1-b/512,1-t/512,0)+ring(l/512+.006,r/512-.006,1-b/512+.008,1-t/512-.008,-depth)
 fs=[(i,(i+1)%4,4+(i+1)%4,4+i)for i in range(4)]+[(4+i,4+(i+1)%4,8+(i+1)%4,8+i)for i in range(4)]+[(8,9,10,11)];p.faces(pts,fs,['bfb2a0']*4+['a09b8e','878a85','9d9b92','99998c','657985']);o=p.finish()
 # Keep open bay winding outward; assembled window shells correct their plane winding in Three.js.
 for k in o.data.loops:
  v=o.data.vertices[k.vertex_index].co;o.data.uv_layers.active.data[k.index].uv=(v.x/4+.5,v.z/3.84)
p=Piece('DoorPullReturn','Folded coated steel');p.cyl([(0,-.326,-.066),(0,-.326,-.031),(0,-.319,-.010),(0,-.302,0),(0,-.279,.004),(0,.279,.004),(0,.302,0),(0,.319,-.010),(0,.326,-.031),(0,.326,-.066)],.0205,'abb8b9',9)
for y in [-.326,.326]:p.cyl([(0,y,-.070),(0,y,-.061)],.034,'809295',10)
p.finish()
p=Piece('RainLouvre','Folded coated steel');p.beam(0,-.5,.5,[(.030,-.044),(.033,-.037),(-.017,.055),(-.030,.061),(-.035,.054),(-.021,.046),(.018,-.030),(.004,-.030),(.003,-.044)],['607072','637778','59696b','64787a','637476','4d5d60','46555a','505f65','58696d','475a5b','4c5c60']);p.finish()
for name,w,d,count in [('RoadGrid',.61,.34,11),('CourtGrid',.82,.20,14),('TrackGrid',.64,.12,12)]:
 p=Piece(name,'Folded coated steel')
 p.box(0,-.007,0,w-.015,.011,d-.014,'303a3b')
 for s in [-1,1]:
  p.box(0,.007,s*(d/2-.009),w,.024,.018,'778284');p.box(s*(w/2-.009),.007,0,.018,.024,d-.036,'596565')
 for i in range(count):
  x=(-.5+(i+.5)/count)*(w-.041)
  # Slotted cast louvers: true apertures with a chamfered crown and dark trough.
  p.beam(2,-d/2+.018,d/2-.018,[(x-.008,-.006),(x-.010,.009),(x-.006,.017),(x+.007,.017),(x+.010,.010),(x+.007,-.006)],['525e5e','58615f','77827e','64706d','4f5957','46514e','596764','5e6b68'])
 p.finish()
p=Piece('CopingCourse','Cut mineral surface');p.beam(0,-.485,.485,[(-.011,-.096),(.017,-.096),(.025,-.088),(.032,.073),(.028,.094),(.022,.100),(-.008,.100),(-.010,.078),(-.006,.064),(-.011,.057)],['adaba0','b7b6a7','b4b3a4','c7c4b9','c6c3b6','bcb9ae','a09d93','95958d','9c9c90','afa99c','a39f92','aaa697']);p.finish()
# Original gym curtain-wall assemblies: pressure cap, two black glazing gaskets,
# sloping sill/drip and a folded longitudinal roof joint. Long axis is local X.
p=Piece('GymGlazingCap','Folded coated steel')
p.beam(0,-.5,.5,[(-.039,-.015),(.039,-.015),(.039,.017),(.034,.023),(.034,.066),(.028,.072),(-.026,.072),(-.033,.067),(-.033,.026),(-.040,.020)],['30464f','384e55','334956','263c45','344d59','405860','556a71','52646b','435b67','32474e','283c43','293e47'])
for sy in (-1,1):
 y=sy*.041;p.beam(0,-.5,.5,[(y-.006,-.014),(y+.006,-.014),(y+.007,.007),(y+.004,.016),(y-.006,.012)],'303b3c')
p.finish()
p=Piece('GymSillDrip','Folded coated steel')
p.beam(0,-.5,.5,[(-.020,-.012),(.043,-.012),(.044,.041),(.030,.15),(.013,.164),(-.022,.161),(-.025,.142),(.005,.139),(.022,.037),(-.017,.035)],['6e797b','859196','8a9799','8a9699','7b888c','656e71','555e62','4a575b','677477','748184','7e898f','657379']);p.finish()
p=Piece('GymStandingSeam','Folded coated steel')
p.beam(0,-.5,.5,[(-.004,-.050),(.009,-.050),(.012,-.021),(.060,-.015),(.070,-.008),(.070,.008),(.060,.016),(.011,.022),(.010,.050),(-.004,.050)],['4b708a','527a95','517795','47708a','466d88','557f9d','628ba6','577d95','4c718b','43667e','467088','4c7290']);p.finish()
sys.path.insert(0,str(Path(__file__).resolve().parent))
from campus_sport_weave import add as weave_sports
weave_sports(Piece)
# Save a real editable Blender project after exporting runtime-local objects.
for i,o in enumerate(sorted(scene.objects,key=lambda e:e.name)):
 o.location=(i%4*2.45,i//4*3,0);o['export_pivot']='local origin'
for scr in bpy.data.screens:
 for a in scr.areas:
  if a.type=='VIEW_3D':a.spaces.active.region_3d.view_distance=13;a.spaces.active.region_3d.view_location=(3.4,3,.1)
print('Saving source of',len(scene.objects),'meshes',flush=True); bpy.context.view_layer.update();bpy.ops.wm.save_as_mainfile(filepath=str(dest/'CampusEnvelope.blend'),compress=True);print('Saved',flush=True)

for o in scene.objects:o.location=(0,0,0)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=str(dest/'campus-envelope.glb'),export_format='GLB',export_yup=True,export_materials='EXPORT',export_all_vertex_colors=True)
