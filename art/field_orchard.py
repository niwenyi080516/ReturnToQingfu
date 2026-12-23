"""West flowering court: original, metrically bounded branch/flower study.
Each of the three silhouettes uses the corresponding old authored tree bounds.
Matched reduced meshes grow from the same seeded joints, not different trees.
"""
import bpy,math,random
from math import cos,sin,tau,pi
from mathutils import Vector as V
from pathlib import Path
B=Path(__file__).resolve().parents[1]/'assets'
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
mat=bpy.data.materials.new('Crabapple bark, foliage and blossom');mat.use_nodes=True
bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.87
vc=mat.node_tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='Botanical pigment';mat.node_tree.links.new(vc.outputs[0],bs.inputs['Base Color'])
Z=V((0,0,1))
def radial(a,r=1,h=0):return V((cos(a)*r,sin(a)*r,h))
def lin(c):return ((c+.055)/1.055)**2.4 if c>.04045 else c/12.92
def dye(c):return tuple(lin(int(c[i:i+2],16)/255) for i in (0,2,4))
wood,wood2,leaf,leaf2,rune,heart=map(dye,['835747','6b4b3a','729345','a0a05a','ac6575','f4bc68'])
pinks=list(map(dye,['ffddd3','e8a4ba','fff6ec','f1b6c6','eca0b3','fad2ce']))
class Mesh:
 def __init__(self):self.v=[];self.c=[];self.uv=[];self.tr=[]
 def pt(self,p,c,g=1,u=0,v=0):self.v.append(p.copy());self.c.append(tuple(min(1,max(0,x*g)) for x in c));self.uv.append((u,v));return len(self.v)-1
 def tube(self,a,b,r1,r2,col,n):
  ax=(b-a).normalized();x=ax.cross(Z if abs(ax.z)<.9 else V((0,1,0))).normalized();y=ax.cross(x).normalized()
  q=len(self.v)
  for pos,r,h in [(a,r1,0),(b,r2,1)]:
   for j in range(n):
    t=j*tau/n;self.pt(pos+(x*cos(t)+y*sin(t))*r,col,.84+.14*sin(t+1.2),j/n,h)
  for j in range(n):
   k=(j+1)%n;self.tr+= [(q+j,q+k,q+j+n),(q+k,q+k+n,q+j+n)]
 def blade(self,p,a,le,h,col):
  d=radial(a,le,h);w=radial(a+pi/2,le*.24);q=len(self.v)
  self.pt(p,col,.61,0,.5);self.pt(p+d*.47-w,col,.81,.45,0);self.pt(p+d*.52+Z*.027,col,1.14,.55,.5);self.pt(p+d*.45+w,col,.99,.47,1);self.pt(p+d,col,1.06,1,.5)
  self.tr+= [(q,q+2,q+1),(q,q+3,q+2),(q+1,q+2,q+4),(q+2,q+3,q+4)]
 def flower(self,p,a,r,color,simplified=False):
  n=(radial(a,.8,.58+.34*sin(a*7))).normalized();u=n.cross(Z).normalized();v=n.cross(u).normalized()
  q=len(self.v);self.pt(p,color,.69,.5,.5)
  if simplified:
   for i in range(10):
    t=tau*i/10;R=r*(.75 if i%2 else 1);self.pt(p+(u*cos(t)+v*sin(t))*R+n*(R*.34),color,1.04 if i%2 else .86,(1+cos(t))/2,(1+sin(t))/2)
   for i in range(10):self.tr.append((q,q+i+1,q+(i+1)%10+1))
   return
  for i in range(5):
   t=tau*i/5;f=u*cos(t)+v*sin(t);w=-u*sin(t)+v*cos(t);idx=len(self.v)
   for P,g,uu,vv in [(p+f*r*.14+n*r*.07,.68,.5,0),(p+(f*.66-w*.33)*r+n*r*.17,.86,0,.57),(p+f*r*.75+n*r*.24,.97,.5,.62),(p+(f*.68+w*.35)*r+n*r*.19,1,1,.58),(p+(f*.96-w*.18)*r+n*r*.38,1.08,.19,1),(p+(f*.94+w*.20)*r+n*r*.42,1.06,.80,1)]:
    self.pt(P,color,g,uu,vv)
   self.tr.extend([(idx,idx+1,idx+2),(idx,idx+2,idx+3),(idx+1,idx+4,idx+2),(idx+2,idx+4,idx+5),(idx+2,idx+5,idx+3)])
  j=len(self.v);self.pt(p+n*r*.33,heart,1.1)
  for i in range(5):
   t=i*tau/5;self.pt(p+(u*cos(t)+v*sin(t))*r*.2+n*r*.18,heart,.98)
  for i in range(5):self.tr.append((j,j+i+1,j+(i+1)%5+1))
 def out(self,name,offset):
  me=bpy.data.meshes.new(name);me.from_pydata(self.v,[],self.tr);me.validate();me.update()
  ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob);ob.location.x=offset;me.materials.append(mat)
  ca=me.color_attributes.new(name='Botanical pigment',type='BYTE_COLOR',domain='POINT')
  for i,c in enumerate(self.c):ca.data[i].color=c+(1,)
  uv=me.uv_layers.new(name='Surface')
  for l in me.loops:uv.data[l.index].uv=self.uv[l.vertex_index]
  for p in me.polygons:p.use_smooth=True
  return ob
BOUNDS=[(-2.2001,2.0602,-1.8470,2.0974,4.6405),(-2.0689,2.0915,-2.4388,2.0577,4.6030),(-2.4500,2.2960,-1.9350,2.4229,4.4788)]
for k,bound in enumerate(BOUNDS):
 m,f=Mesh(),Mesh();r=random.Random(96825+k);O=V((0,0,0));K=V((.048,-.022,.54));F=V((-.074,.044,1.26))
 def tube(p,q,s,t,c,nearN,farN):
  m.tube(p,q,s,t,c,nearN);f.tube(p,q,s,t,c,farN)
 tube(O,K,.195,.125,wood,11,8);tube(K,F,.126,.096,wood,10,7)
 for j in range(6):
  a=j*2.39996+.09;rr=radial(a,r.uniform(.26,.34),.012);tube(V((0,0,.23)),rr,.078,.013,wood2,5,3)
 for i in range(9):
  a=i*2.39996+r.uniform(-.12,.18);P=F+radial(a,r.uniform(.59,.95),.44+.096*i);joint=F.lerp(P,.45)+radial(a+.9,.115,.10);tube(F,joint,.075,.047,wood,7,5);tube(joint,P,.050,.035,wood,6,5)
  for j in range(3):
   b=a+(j-1)*.89+r.uniform(-.10,.12);Q=P+radial(b,r.uniform(.52,.82),r.uniform(.39,1.05));tube(P,Q,.04,.024,wood2,5,4)
   for l in range(4):
    d=b+2.39996*l+r.uniform(-.18,.18);R=Q+radial(d,r.uniform(.35,.74),r.uniform(-.15,.72));tube(Q,R,.019,.006,wood,4,3)
    for n in range(3):
     t=(n+.50)/3.;s=Q.lerp(R,t);phi=r.uniform(0,tau);p=s+radial(phi,r.uniform(.061,.13),r.uniform(.015,.09));m.tube(s,p,.006,.0027,wood2,3)
     for sign in [-1,1]:
      ang=phi+sign*r.uniform(.61,1.21);LL=r.uniform(.095,.16);rise=r.uniform(-.035,.09);co=r.choice((leaf,leaf,leaf2));m.blade(p,ang,LL,rise,co)
      if n==1 and sign>0:f.blade(p,ang,LL*1.37,rise,co)
     rad=r.uniform(.046,.084);pink=r.choice(pinks);m.flower(p,phi,rad,pink)
     if n!=1:f.flower(p,phi,rad*1.21,pink,True)
 # Match the original three cultivar-specific outer envelopes; preserve trunk roots and base Y,
 # not a centred approximate crown. Far master uses the same per-axis transform.
 # Blender +Y is Three -Z, consequently source Z max becomes Blender Y min.
 L,R,N,S,H=bound;mi=[min(p[i] for p in m.v) for i in range(3)];ma=[max(p[i] for p in m.v) for i in range(3)]
 for typ,g in [('BloomN',m),('BloomF',f)]:
  for p in g.v:
   p.x*=L/mi[0] if p.x<0 else R/ma[0];p.y*=(-S)/mi[1] if p.y<0 else (-N)/ma[1];p.z*=H/ma[2]
  o=g.out(typ+str(k),k*5+(17 if typ=='BloomF' else 0));o['originalAuthoredGroundAnchor']=True
 print('Bloom',k,len(m.tr),len(f.tr),'faces',flush=True)
bpy.ops.wm.save_as_mainfile(filepath=str(B/'FieldOrchard.blend'),compress=True)

for prefix,archive in [('BloomN','field-orchard-close.glb'),('BloomF','field-orchard-far.glb')]:
 bpy.ops.object.select_all(action='DESELECT')
 for ob in bpy.context.scene.objects:
  if ob.name.startswith(prefix):ob.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(B/archive),use_selection=True,export_format='GLB',export_yup=True,export_apply=True,export_extras=True,export_vertex_color='MATERIAL')
