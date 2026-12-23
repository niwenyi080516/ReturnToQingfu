"""Rebuild original 3D broadleaf clusters and their model-derived multi-depth projections.
Blender only, CPU deterministic. No online images/shots are copied. Editable .blend
stores the true leaves/forks, while GPU projections and strictly bounded native front
models come from those same vertices. 4 axes include overhead for looking up/down.
"""
import bpy,math,sys
from pathlib import Path
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from random import Random
import numpy as np
from PIL import Image
from math import sin,cos,pi,tau
root=Path(__file__).resolve().parents[1];out=root/'assets';Z=V((0,0,1))
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
mat=bpy.data.materials.new('Native leaf and stem pigment');mat.use_nodes=True
pr=mat.node_tree.nodes.get('Principled BSDF');pr.inputs['Roughness'].default_value=.91
vc=mat.node_tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='Leaf pigment'
mat.node_tree.links.new(vc.outputs[0],pr.inputs['Base Color'])
def radial(a,z=0):return V((cos(a),sin(a),z))
class Form:
 def __init__(self):self.v=[];self.c=[];self.uv=[];self.tr=[];self.pigment=[];self.leaves=0
 def point(self,p,c=(1,1,1),uv=(.5,.5)):self.v.append(p.copy());self.c.append(tuple(c));self.uv.append(uv);return len(self.v)-1
 def face(self,a,b,c,v=.83):self.tr.append((a,b,c));self.pigment.append(v)
 def wood(self,a,b,ra,rb,col):
  d=(b-a).normalized();u=d.cross(Z if abs(d.z)<.92 else V((0,1,0))).normalized();v=d.cross(u).normalized()
  ring=[[self.point(center+(u*cos(i*tau/4)+v*sin(i*tau/4))*r,(col*.58,col*.46,col*.33),(0,.5)) for i in range(4)] for center,r in [(a,ra),(b,rb)]]
  for i in range(4):
   j=(i+1)%4;self.face(ring[0][i],ring[0][j],ring[1][j],col);self.face(ring[0][i],ring[1][j],ring[1][i],col)
 def leaf(self,p,d,side,L,W,bend,pig,key):
  d=d.normalized();u=(side-d*side.dot(d)).normalized();n=d.cross(u).normalized()
  if n.z<0:n.negate()
  self.leaves+=1
  def px(q,w,shade):
   a=p+d*(q*L)+u*(w*W+bend*W*sin(q*pi))+n*((.23*L-.28*abs(w)*W)*sin(q*pi))-Z*(.18*L*q*q)
   return self.point(a,(shade*pig*.97,shade*pig,shade*pig*.89),(key,1-q))
  a=px(0,0,.73);l=px(.44,-1,.92);m=px(.47,0,1.05);r=px(.44,.95,.88);l2=px(.75,-.61,.97);r2=px(.75,.64,.94);tip=px(1,.035,1.08)
  for tri,v in [((a,l,m),.90),((a,m,r),1.),((l,l2,m),.92),((m,r2,r),1.),((l2,tip,m),.95),((m,tip,r2),1.04)]:self.face(*tri,pig*v)
 def model(self,name,offset):
  mesh=bpy.data.meshes.new(name);mesh.from_pydata(self.v,[],self.tr);mesh.validate();mesh.update()
  o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);o.location.x=offset;mesh.materials.append(mat)
  attr=mesh.color_attributes.new(name='Leaf pigment',domain='POINT',type='BYTE_COLOR')
  for idx,c in enumerate(self.c):attr.data[idx].color=tuple(min(1,max(0,v)) for v in c)+(1,)
  uv=mesh.uv_layers.new(name='Leaf coordinates')
  for loop in mesh.loops:uv.data[loop.index].uv=self.uv[loop.vertex_index]
  for p in mesh.polygons:p.use_smooth=True
  o['originalLeafCount']=self.leaves;return o
def master(kind):
 m=Form();rng=Random(21593+kind);primary=17
 for j in range(primary):
  phi=j*2.39996+rng.uniform(-.13,.16);lat=-.75+1.53*((j+.37)/11 if j<11 else (j-10.43)/6)
  A=radial(phi,lat).normalized();U=radial(phi+pi/2);start=radial(phi+.7,rng.uniform(-.8,.8))*.055
  outer=1 if j<11 else .78
  knee=start+A*(.41*outer)+U*rng.uniform(-.10,.10);tip=start+A*(.85*outer)+U*rng.uniform(-.12,.12)+Z*rng.uniform(-.06,.09)
  m.wood(start,knee,.023,.012,.54);m.wood(knee,tip,.013,.003,.50)
  for k in range(7):
   q=(k+.51)/7.;joint=start.lerp(knee,q*2) if q<.5 else knee.lerp(tip,(q-.5)*2)
   az=phi+(-1 if k%2 else 1)*rng.uniform(.66,1.32);twig=radial(az,rng.uniform(-.72,.79)).normalized()
   end=joint+twig*rng.uniform(.23,.36);el=joint.lerp(end,.55)+Z*.029
   m.wood(joint,el,.007,.004,.53);m.wood(el,end,.004,.001,.49)
   for s in range(5):
    t=(s+.34)/5;a=joint.lerp(el,t/.55) if t<=.55 else el.lerp(end,(t-.55)/.45)
    for f in [-1,1]:
     al=az+f*rng.uniform(.61,1.27);d=radial(al,rng.uniform(-.95,.66));u=radial(al+pi/2,rng.uniform(-.85,.94));L=rng.uniform(.093,.163)*(1-.16*t);W=L*rng.uniform(.16,.29)
     m.leaf(a,d,u,L,W,rng.uniform(-.42,.42),rng.uniform(.68,.98),rng.uniform(.06,.96))
 xyz=np.asarray(m.v);lo=xyz.min(axis=0);hi=xyz.max(axis=0);ctr=(hi+lo)/2;scale=2*np.asarray((.97,.95,.96))/(hi-lo);m.v=[V(tuple((p-ctr)*scale)) for p in xyz]
 return m
axes=[(radial(k*pi/3+.13+pi/2),Z,radial(k*pi/3+.13)) for k in range(3)]+[(V((1,0,0)),V((0,1,0)),Z)]
forms=[master(k) for k in range(2)];objects=[m.model('RealCrown'+str(k),k*2.35) for k,m in enumerate(forms)];native=objects.copy()
SIZE=128;extent=1.08
atlas=np.zeros((SIZE*4,SIZE*8,4),dtype=np.uint8)
for kind,m in enumerate(forms):
 print('Master',kind,m.leaves,'leaves and',len(m.tr),'triangles',flush=True)
 mounts={'CrownVolume':Form(),'CrownFar':Form()}
 for slot in range(16):
  axis=slot//3 if slot<12 else slot-12;layer=slot%3 if slot<12 else 1;u,y,n=axes[axis]
  def section(tr):
   dep=sum(m.v[i].dot(n) for i in tr)/3;return 0 if dep<-.285 else 1 if dep<.285 else 2
  idx=[i for i,t in enumerate(m.tr) if slot>=12 or section(t)==layer];tree=BVHTree.FromPolygons(m.v,[m.tr[i] for i in idx],all_triangles=True)
  pix=np.zeros((SIZE,SIZE,4),dtype=np.uint8);pix[:,:,:3]=[128,128,175]
  for iy in range(SIZE):
   for ix in range(SIZE):
    xs=ys=val=hits=0
    for dx,dy in [(.25,.25),(.75,.25),(.25,.75),(.75,.75)]:
     p=u*((2*(ix+dx)/SIZE-1)*extent)+y*((1-2*(iy+dy)/SIZE)*extent)+n*2.1
     loc,no,tri,dis=tree.ray_cast(p,-n,4.2)
     if loc is None:continue
     if no.dot(n)<0:no=-no
     xs+=no.dot(u);ys+=no.dot(y);val+=m.pigment[idx[tri]]*(.68+.27*min(1,loc.length)+.065*loc.z);hits+=1
    if hits:
     def pack(x):return max(0,min(255,round(x*63)*4))
     pix[iy,ix]=[pack(.5+.475*xs/hits),pack(.5+.475*ys/hits),pack(val/hits),round(255*hits/4)]
  ok=pix[:,:,3]>0
  for step in range(3):
   filled=ok.copy()
   for dx,dy in [(0,1),(1,0),(-1,0),(0,-1)]:
    take=np.roll(ok,(dy,dx),axis=(0,1))&~filled;pix[:,:,:3][take]=np.roll(pix[:,:,:3],(dy,dx),axis=(0,1))[take];filled|=take
   ok=filled
  index=16*kind+slot;tx=index%8;ty=index//8
  atlas[ty*SIZE:(ty+1)*SIZE,tx*SIZE:(tx+1)*SIZE]=pix
  g=mounts['CrownFar' if slot>=12 else 'CrownVolume'];shift=0.0 if slot>=12 else [-.57,0,.57][layer]
  def pp(x,y0,h=0):return g.point(u*x*extent+y*y0*extent+n*(shift+h),(1,1,1),((tx+.5+.498*x)/8,1-(ty+.5-.498*y0)/4))
  ring=[pp(-1,-1),pp(1,-1),pp(1,1),pp(-1,1)]
  if slot>=12:g.face(ring[0],ring[1],ring[2]);g.face(ring[0],ring[2],ring[3])
  else:
   center=pp(0,0,.025)
   for i in range(4):g.face(ring[i-1],ring[i],center)
 for label,g in mounts.items():objects.append(g.model(label+str(kind),4+kind*5+(2 if 'Far' in label else 0)))
target=out/'field-crown-atlas.webp';Image.fromarray(atlas).save(target,lossless=True,exact=True,method=6)
re=np.asarray(Image.open(target).convert('RGBA'));assert np.array_equal(re[:,:,3],atlas[:,:,3]);assert np.array_equal(re[atlas[:,:,3]>0],atlas[atlas[:,:,3]>0])
bpy.context.scene['source']='Original game art; same physical leaves, four directional projection bases, no photographic textures.'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'FieldCanopies.blend'),compress=True)
def export(name,items):
 bpy.ops.object.select_all(action='DESELECT')
 for ob in items:ob.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(out/name),use_selection=True,export_format='GLB',export_yup=True,export_apply=True,export_extras=True,export_vertex_color='MATERIAL')
export('field-crown-carriers.glb',objects[2:]);export('field-crown-native.glb',objects[:2])
