"""Rebuildable late-stage originals for ReturnToQingfu. Blender 4.3.2, metres, +Z up.
Do not regenerate campus coordinates here: the same anchors still come from Three.
"""
import bpy,math
from math import sin,cos,pi,tau
from mathutils import Vector as V
from random import Random
from pathlib import Path
here=Path(__file__).resolve().parents[1];bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
Z=V((0,0,1))
def radial(a,z=0):return V((cos(a),sin(a),z))
def rgb(s):
 v=[int(s[i:i+2],16)/255 for i in (0,2,4)]
 return tuple(k/12.92 if k<.04045 else ((k+.055)/1.055)**2.4 for k in v)
def tone(c,k):return tuple(min(1,max(0,x*k)) for x in c)
mat=bpy.data.materials.new('Original botanical pigments');mat.use_nodes=True
bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.91
pig=mat.node_tree.nodes.new('ShaderNodeVertexColor');pig.layer_name='Tissue';mat.node_tree.links.new(pig.outputs[0],bs.inputs['Base Color'])
class Mesh:
 def __init__(self,name):self.n=name;self.v=[];self.c=[];self.f=[];self.u=[]
 def p(self,p,c,uv=(.5,.5)):self.v.append(tuple(p));self.c.append(tuple(c));self.u.append(uv);return len(self.v)-1
 def face(self,*a):self.f.append(a)
 def tube(self,path,widths,c,N,flute=0):
  prev=[]
  for j,(p,r) in enumerate(zip(path,widths)):
   d=(path[min(j+1,len(path)-1)]-path[max(j-1,0)]).normalized()
   u=d.cross(Z if abs(d.z)<.94 else V((0,1,0))).normalized();v=d.cross(u).normalized();row=[]
   for k in range(N):
    a=tau*k/N;sc=1+flute*(.48*sin(5*a+.36*j)+.33*sin(9*a-.23*j)+.19*sin(13*a+j*.19))
    row.append(self.p(p+(u*cos(a)+v*sin(a))*r*sc,tone(c,.82+.16*cos(5*a+j*.27)+.07*sin(3*a+.71*j)),(k/N,j/(len(path)-1))))
   if prev:
    for k in range(N):self.face(prev[k-1],prev[k],row[k],row[k-1])
   prev=row
  return row
 def leaf(self,p,d,side,L,W,c,full=True):
  d=d.normalized();u=(side-d*d.dot(side)).normalized();n=d.cross(u).normalized()
  if n.z<0:n=-n
  rise=n*(W*.28)
  a=self.p(p,tone(c,.66),(0,.5));l=self.p(p+d*(L*.43)-u*W,tone(c,.88),(.43,0));m=self.p(p+d*(L*.49)+rise,c,(.49,.5))
  r=self.p(p+d*(L*.48)+u*(W*.91)-rise*.34,tone(c,.79),(.48,1));end=self.p(p+d*L-Z*(L*.13),tone(c,1.13),(1,.5))
  self.face(a,l,m);self.face(a,m,r);self.face(l,end,m);self.face(m,end,r)
 def finish(self,offset):
  geo=bpy.data.meshes.new(self.n);geo.from_pydata(self.v,[],self.f);geo.validate();geo.update()
  ob=bpy.data.objects.new(self.n,geo);bpy.context.collection.objects.link(ob);ob.location.x=offset;geo.materials.append(mat)
  at=geo.color_attributes.new(name='Tissue',type='BYTE_COLOR',domain='POINT')
  for x,c in zip(at.data,self.c):x.color=(*c,1.)
  uv=geo.uv_layers.new(name='PlantUV')
  for l in geo.loops:uv.data[l.index].uv=self.u[l.vertex_index]
  geo.calc_loop_triangles();print(self.n,len(geo.loop_triangles),'triangles');return ob
# Ancient pollarded poplar: fluted root flare, buttresses, gradual living scaffolds,
# seven existing top sockets, callus rolls surrounding the visible old pruning cuts.
rng=Random(807);m=Mesh('PoplarPollard');bark=rgb('705a49');dark=rgb('463b32')
spine=[V((0,0,.19)),V((-.08,.03,.42)),V((.035,.04,1.02)),V((-.12,-.04,1.82)),V((-.15,-.08,2.82)),V((.075,.035,3.5)),V((.08,-.11,4.02))]
m.tube(spine,[.98,.82,.70,.59,.54,.46,.34],bark,34,.19)
for j in range(10):
 a=j*2.399+.05;r=radial(a);side=radial(a+pi/2)
 p=spine[2]+r*.36;q=r*.88+side*.10+Z*.33;end=r*(1.25+rng.random()*.45)+Z*.20
 m.tube([p,q,end],[.24,.13,.009],tone(bark,.79+rng.random()*.23),8,.20)
def scar(center,d,r):
 d=d.normalized();u=d.cross(Z).normalized();v=d.cross(u).normalized();rings=[]
 for radius,offset,c in [(1.19,-.13,bark),(1.08,.018,rgb('92775d')),(.84,.041,rgb('715940')),(.71,.006,rgb('493b30')),(.42,.009,rgb('70563f')),(.16,.010,rgb('493d31'))]:
  row=[]
  for k in range(20):
   a=tau*k/20;row.append(m.p(center+d*(offset*r)+r*radius*(u*cos(a)+v*sin(a)*.94)*(1+.04*sin(3*a+.6)),tone(c,.88+.12*cos(a))))
  if rings:
   for k in range(20):m.face(rings[-1][k-1],row[k-1],row[k],rings[-1][k])
  rings.append(row)
 mid=m.p(center+d*.012*r,dark)
 for k in range(20):m.face(rings[-1][k-1],mid,rings[-1][k])
for j in range(7):
 a=j*2.4;arm=V((cos(a),-sin(a),0));side=radial(-a+pi/2)
 base=spine[4]+arm*.14+Z*(.105*j);shoulder=arm*.85+side*.15+Z*(4+.13*j);elbow=arm*1.46+side*.17+Z*(4.65+.17*j)
 end=arm*2+Z*(6.35+.36*j)
 m.tube([base,shoulder,elbow,end.lerp(elbow,.40),end],[.34-.015*j,.27,.20,.12,.044],bark,13,.15)
 sub=(arm-side*.48+Z*.54).normalized();cut=elbow+sub*(.30+.07*(j%3))
 m.tube([elbow,cut],[.22,.17],dark,14,.13);scar(cut,sub,.17)
 fork=elbow.lerp(end,.35);cap=end+side*(.65+.15*(j%2))+arm*.35-Z*.42
 m.tube([fork,fork.lerp(cap,.5)+side*.07,cap],[.13,.072,.014],tone(bark,.93),8,.08)
for j in range(55):
 a=j*2.4+.4;height=rng.uniform(.44,2.5);length=rng.uniform(.30,1.23)
 def pos(t):
  z=height+t*length;inter=next((k for k in range(1,len(spine)) if spine[k].z>=z),len(spine)-1);f=min(1,max(0,(z-spine[inter-1].z)/(spine[inter].z-spine[inter-1].z)));c=spine[inter-1].lerp(spine[inter],f);r=[.98,.82,.70,.59,.54,.46,.34];return c+radial(a+.022*sin(5*t+a))*(r[inter-1]*(1-f)+r[inter]*f)
 m.tube([pos(t) for t in [0,.29,.68,1]],[.006,.027,.019,.003],tone(bark,.69+.48*rng.random()),4)
m.finish(0)
# Lawn tiles exactly 0.64m, without protruding beyond the project's existing lawful tiles.
for kind in range(2):
 for mid in [False,True]:
  m=Mesh(('LawnM' if mid else 'LawnN')+str(kind));rng=Random(8625+11*kind+mid);rows=5 if mid else 8
  for i in range(rows):
   for j in range(rows):
    x=(i+.20+.6*rng.random())/rows*.59-.295;y=(j+.20+.6*rng.random())/rows*.59-.295;cl=V((x,y,0))
    for k in range(3 if mid else 5):
     a=k*2.4+2*rng.random()+i*.73;u=radial(a);v=radial(a+pi/2);L=rng.uniform(.038,.119);W=rng.uniform(.003,.009)*(1.4 if mid else 1);bend=rng.uniform(.008,.035);base=cl+u*(.003+k*.0005)
     c=rgb(['6e973d','5e903e','7eab50','698d39','8d9e4a'][rng.randrange(5)])
     def bladeSite(p):return V((max(-.319,min(.319,p.x)),max(-.319,min(.319,p.y)),p.z))
     b=m.p(bladeSite(base-v*W),tone(c,.52));d=m.p(bladeSite(base+v*W),tone(c,.59));tip=m.p(bladeSite(base+u*bend+Z*L),tone(c,1.16))
     if k==0:
      l=m.p(bladeSite(base+u*(bend*.28)-v*.63*W+Z*(.6*L)),c);r=m.p(bladeSite(base+u*(bend*.31)+v*.56*W+Z*(.57*L)),tone(c,.92));m.face(b,d,r,l);m.face(l,r,tip)
     else:m.face(b,d,tip)
  m.finish(4+3*kind+mid)
# Closed clipped crowns with physical forked sprays at their actual bush anchor.
for kind in range(2):
 rng=Random(7409+kind);m=Mesh('Hedge'+str(kind));N=18
 # Low, irregular nested sub-crowns supply deep optical mass, not a featureless sphere.
 for j in range(11):
  a=j*2.4;rr=.63*math.sqrt((j+.5)/11);center=radial(a)*rr+Z*(-.12+.39*(1-rr));prev=None
  for ri in range(6):
   lat=-pi/2+ri*pi/5;row=[]
   for k in range(9):
    phi=tau*k/9+.05*sin(3*ri+j);p=center+radial(phi)*(.38*cos(lat)*(1+.09*sin(3*phi+j)))+Z*.34*sin(lat)
    row.append(m.p(p,tone(rgb('354e28'),.80+.27*(sin(lat)+1)/2+rng.random()*.13)))
   if prev:
    for k in range(9):m.face(prev[k-1],prev[k],row[k],row[k-1])
   prev=row
 for j in range(42 if kind==0 else 32):
  a=j*2.399;h=(j+.5)/(42 if kind==0 else 32);u=radial(a);side=radial(a+pi/2);r=.86*math.sqrt(max(.06,1-(h*1.52-.42)**2));end=u*r+Z*(h*1.08-.34);root=u*(r*.61)+Z*(end.z-.27)
  m.tube([root,end],[.012,.003],rgb('685d41'),3)
  for k in range(7):
   f=(k+.35)/7;pt=root.lerp(end,f);theta=a+(-1 if k%2 else 1)*rng.uniform(.55,1.46);hgt=rng.uniform(-.53,.92);d=radial(theta,hgt)
   m.leaf(pt,d,radial(theta+pi/2,.23),rng.uniform(.14,.26),rng.uniform(.032,.061),tone(rgb('759650'),.77+.33*rng.random()))
 m.finish(10+3*kind)
scene=bpy.context.scene;scene['license']='Original geometry, no imported photographs. Generated for ReturnToQingfu.'
bpy.ops.wm.save_as_mainfile(filepath=str(here/'assets'/'FieldBotany.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(here/'assets'/'field-botany.glb'),export_format='GLB',export_yup=True,export_apply=True,export_extras=True,export_vertex_color='MATERIAL')
