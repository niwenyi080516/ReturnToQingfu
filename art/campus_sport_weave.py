"""Draped original cord meshes. The existing goals/posts define every anchor."""
from math import sin,pi,cosh,cos,dist
def add(Piece):
 def sample(f,n):return [f(i/n)for i in range(n+1)]
 def weight(t):return 4*t*(1-t)
 def back(u,v):return ((u-.5)*7.32,.087+2.273*v-.011*weight(u)*v,1.40+.228*weight(u)*weight(v))
 def top(u,v):return ((u-.5)*7.32,2.425-.065*v-.011*weight(u)*v-.059*weight(u)*weight(v),1.4*v)
 def side(s):return lambda u,v:(s*(3.66-.020*weight(u)*weight(v)),.087+(2.338-.065*u)*v,1.4*u)
 def crown(u):return .912+.098*(cosh((u-.5)*2.1)-1)/(cosh(1.05)-1)
 def tennis(u,v):return ((u-.5)*12.8,.058+(crown(u)-.058)*v,.016*sin(2*pi*u)*weight(v))
 for name,patches,col,rad in [('Goal',[(back,54,17,12,6),(top,54,10,12,4),(side(-1),10,17,5,6),(side(1),10,17,5,6)],'ccd0c3',.0039),('Tennis',[(tennis,142,10,20,4)],'343f3c',.0036)]:
  yarn=Piece(name+'Yarn','Linen and woven cable');proxy=Piece(name+'Sheet','Linen and woven cable');proxyuv={};ropes={}
  def cord(pts,r,c,n):
   start=len(yarn.p);total=0
   for i,p in enumerate(pts):
    if i:total+=dist(p,pts[i-1])
    for k in range(n):ropes[start+i*n+k]=(total,k/n,2*pi*r)
   yarn.cyl(pts,r,c,n)
  for fn,U,V,pu,pv in patches:
   for i in range(U+1):cord(sample(lambda v:fn(i/U,v),pv),rad,col,3)
   for j in range(V+1):cord(sample(lambda u:fn(u,j/V),pu),rad,col,3)
   start=len(proxy.p)
   vs=[fn(i/pu,j/pv) for j in range(pv+1)for i in range(pu+1)];idx=lambda i,j:j*(pu+1)+i
   proxy.faces(vs,[(idx(i,j),idx(i+1,j),idx(i+1,j+1),idx(i,j+1))for j in range(pv)for i in range(pu)],col)
   for j in range(pv+1):
    for i in range(pu+1):proxyuv[start+idx(i,j)]=(i*U/pu,j*V/pv)
  if name=='Goal':
   for fn in [lambda t:back(t,0),lambda t:back(t,1),lambda t:top(t,0)]:cord(sample(fn,12),.007,'b8c0b9',5)
  o=yarn.finish();m=o.data;uv=m.uv_layers.active
  for poly in m.polygons:
   data=[ropes[m.loops[i].vertex_index] for i in poly.loop_indices];smooth=len({round(v[0],7) for v in data})>1;poly.use_smooth=smooth;seam=max(v[1]for v in data)-min(v[1]for v in data)>.5
   for k,(u,v,c) in zip(poly.loop_indices,data):
    uv.data[k].uv=(u,(1 if seam and v==0 else v)*c) if smooth else (u+cos(2*pi*v)*c/(2*pi),sin(2*pi*v)*c/(2*pi))
  o=proxy.finish();m=o.data
  for l in m.loops:m.uv_layers.active.data[l.index].uv=proxyuv[l.vertex_index]
 p=Piece('TennisRibbon','Linen and woven cable');vs=[];M=7
 for i in range(33):
  x=(i/32-.5)*12.8;y=crown(i/32)
  vs += [(x,y+.030,0),(x,y+.023,-.021),(x,y-.028,-.024),(x,y-.034,-.013),(x,y-.034,.013),(x,y-.028,.024),(x,y+.023,.021)]
 p.faces(vs,[(M*i+k,M*(i+1)+k,M*(i+1)+(k+1)%M,M*i+(k+1)%M) for i in range(32) for k in range(M)],['b1b7a5','dbdbbd','dad6b5','b4b6a7','bfc2ae','e4ddbf','d6d6bf'])
 for z in [-.017,.017]:p.box(0,.48,z,.047,.868,.009,'d7d4ba')
 p.finish()
