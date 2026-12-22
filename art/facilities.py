"""Shared campus equipment/refinements in world metres (X,Y up,Z).
blender -b --factory-startup -P art/facilities.py
Editable individual assemblies, vertex-coloured PBR; no external textures.
"""
from pathlib import Path
from math import sin,cos,tau,pi
import bpy, bmesh, json
from mathutils import Vector as V
ROOT=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.view_settings.view_transform='AgX'
def xyz(p):return V((p[0],-p[2],p[1]))
def rgb(c):
    def linear(v): return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
    return tuple(linear(int(c[i:i+2],16)/255) for i in (0,2,4))+(1.,)
mat=bpy.data.materials.new('Facility enamel / patinated steel / cast stone')
mat.use_nodes=True
sh=mat.node_tree.nodes.get('Principled BSDF')
sh.inputs['Metallic'].default_value=.18
sh.inputs['Roughness'].default_value=.66
col=mat.node_tree.nodes.new('ShaderNodeVertexColor');col.layer_name='Finish'
mat.node_tree.links.new(col.outputs['Color'],sh.inputs['Base Color'])
navy='334a5d'; steel='929fa0'; iron='293b40'; shadow='222c30'; stone='aea698'
cream='e4e2d2'; gold='cb963c'; red='a74737'; glass='63818a'; green='426f60'
class Model:
    def __init__(self,name):
        self.name=name; self.v=[];self.f=[];self.colors=[];self.smooth=[]
    def rings(self,rings,c,smooth=False,loop=False):
        k=len(rings[0]);start=len(self.v);self.v.extend(xyz(p) for ring in rings for p in ring)
        faces=[]
        for i in range(len(rings) if loop else len(rings)-1):
            a=i*k;b=((i+1)%len(rings))*k
            for j in range(k):
                l=(j+1)%k
                faces.append((a+j,a+l,b+l,b+j))
        if not loop:faces.extend([tuple(range(k-1,-1,-1)),tuple(range(len(rings)*k-k,len(rings)*k))])
        self.f.extend(tuple(start+j for j in f) for f in faces)
        self.smooth.extend(smooth and (loop or i<len(faces)-2) for i in range(len(faces)))
        self.colors.extend([rgb(c)]*len(faces))
    def box(self,p,s,c,bevel=0):
        a,b,d=[v/2 for v in s];q=min(bevel,a*.43,b*.43,d*.43)
        rings=[]
        for x,u in ([(-a,q*.66),(-a+q,0),(a-q,0),(a,q*.66)] if q else [(-a,0),(a,0)]):
            w,h=b-u,d-u;k=q-u
            sect=[(w,h),(-w,h),(-w,-h),(w,-h)] if not q else [(w,h-k),(w-k,h),(-w+k,h),(-w,h-k),(-w,-h+k),(-w+k,-h),(w-k,-h),(w,-h+k)]
            rings.append([V(p)+V((x,y,z)) for y,z in sect])
        self.rings(rings,c)
    def rod(self,a,b,r,c,n=8,rr=None):
        a,b=V(a),V(b);t=(b-a).normalized();u=t.orthogonal().normalized();v=t.cross(u)
        self.rings([[p+radius*(u*cos(j*tau/n)+v*sin(j*tau/n)) for j in range(n)] for p,radius in [(a,r),(b,r if rr is None else rr)]],c,True)
    def pipe(self,points,r,c,n=6,loop=False):
        pts=list(map(V,points));rings=[]
        for i,p in enumerate(pts):
            pre=(p-pts[i-1]).normalized() if i or loop else (pts[1]-p).normalized()
            post=(pts[(i+1)%len(pts)]-p).normalized() if i+1<len(pts) or loop else pre
            t=(pre+post).normalized()
            u=(u-t*u.dot(t)).normalized() if i else (pre.cross(post).normalized() if loop else t.orthogonal().normalized())
            v=t.cross(u)
            rings.append([p+r*(u*cos(j*tau/n)+v*sin(j*tau/n)) for j in range(n)])
        self.rings(rings,c,True,loop)
    def lathe(self,profile,c,n=16):
        self.rings([[V((r*cos(j*tau/n),y,-r*sin(j*tau/n))) for j in range(n)] for y,r in profile],c,True)
    def bolt(self,x,y,z,r=.013):
        self.rod((x,y,z),(x,y+.013,z),r,steel,6)
    def finish(self):
        m=bpy.data.meshes.new(self.name);m.from_pydata(self.v,[],self.f);m.update()
        assert not m.validate(verbose=True),self.name
        m.materials.append(mat)
        color=m.color_attributes.new(name='Finish',type='BYTE_COLOR',domain='CORNER')
        for i,p in enumerate(m.polygons):
            p.use_smooth=self.smooth[i]
            for j in p.loop_indices:color.data[j].color=self.colors[i]
        # Ensure consistently outward normals on all disconnected closed pieces.
        # Mesh construction winds rings consistently in game coordinates.
        ob=bpy.data.objects.new(self.name,m);scene.collection.objects.link(ob)
        m.calc_loop_triangles();return ob,len(m.loop_triangles)

models=[]
def model(name):
    m=Model(name);models.append(m);return m

# Galvanized frame and two hinged, recessed recycling doors; lids with
# separate return lips and openings, fasteners, split centre rib and plinth.
m=model('RecyclingBin')
m.box((0,.071,0),(.82,.142,.405),iron,.012)
m.box((0,.38,0),(.87,.58,.43),shadow,.018)
for x in [-.422,0,.422]:m.box((x,.54,0),(.042,.84,.46),navy,.009)
for i,x in enumerate([-.211,.211]):
    color=['396b8b','55826a'][i]
    for s in [-1,1]:
        m.box((x,.373,s*.222),(.378,.52,.034),color,.013)
        m.box((x,.59,s*.246),(.21,.027,.045),steel,.006)
        m.box((x,.42,s*.241),(.13,.048,.012),cream,.002)
        for j in [-2,-1,0,1,2]:m.box((x+j*.048,.239,s*.241),(.021,.093,.008),iron,.002)
    m.box((x,.78,0),(.37,.21,.25),shadow,.012)
    for s in [-1,1]:m.box((x,.862,s*.196),(.38,.09,.057),steel,.006)
m.box((0,.936,0),(.95,.065,.53),navy,.021)
m.box((0,.989,0),(.893,.064,.48),steel,.016)
# Dark blue folded canopy; real ogee end caps and shadowed poster housing.
m=model('NoticeBoard')
for x in [-2.,2.]:
    m.box((x,.12,0),(.32,.24,.31),iron,.015)
    m.box((x,1.36,0),(.14,2.48,.14),navy,.009)
    for dx in [-.096,.096]:
        for dz in [-.094,.094]:m.bolt(x+dx,.245,dz,.016)
    m.box((x,.29,0),(.157,.052,.157),gold,.003)
    m.box((x*.86,2.377,0),(.10,.27,.49),navy,.011)
m.box((0,1.48,0),(4.10,1.65,.18),navy,.014)
for s in [-1,1]:
    m.box((0,1.48,s*.097),(3.86,1.44,.034),glass,.006)
    for x in [-1.954,1.954]:
        m.box((x,1.48,s*.119),(.06,1.5,.03),steel,.005)
    for y in [.729,2.231]:
        m.box((0,y,s*.119),(3.91,.065,.038),steel,.006)
m.box((0,2.46,0),(4.42,.10,.72),cream,.014)
m.box((0,2.57,0),(4.6,.18,.88),navy,.037)
for z in [-.409,.409]:m.box((0,2.566,z),(4.55,.059,.064),steel,.012)
# Slim directory sign, with protected removable panel and cast plinth.
m=model('Wayfinding')
m.box((0,.12,0),(.92,.24,.42),stone,.025)
m.box((0,1.32,0),(.82,2.17,.18),navy,.014)
m.box((0,2.44,0),(.88,.10,.24),gold,.02)
for s in [-1,1]:
    for x in [-.391,.391]:m.box((x,1.31,s*.093),(.041,2.05,.025),steel,.006)
    for y in [.31,2.34]:m.box((0,y,s*.095),(.78,.044,.03),iron,.005)
# Cast-iron street covers with shallow relief crosshatched ribs and bolt recess.
m=model('Manhole')
m.lathe([(0,.42),(.012,.42),(.024,.398),(.025,.374)],steel,24)
m.lathe([(.025,.373),(.030,.367),(.031,.356)],iron,24)
for i in range(-4,5):
    a=i*.072; length=2*max(.004,.34**2-a*a)**.5
    m.box((0,.034,a),(length,.009,.019),'536065',.002)
    m.box((a,.044,0),(.019,.009,length),'59676a',.002)
for x in [-.24,.24]:m.box((x,.048,0),(.082,.01,.025),shadow,.002)
# Basketball assembly orientation: back towards +Z, rim toward -Z.
m=model('Basketball')
m.box((0,.055,0),(.44,.11,.43),stone,.019)
for x in [-.147,.147]:
    for z in [-.144,.144]:m.bolt(x,.115,z,.021)
m.box((0,1.66,0),(.16,3.33,.16),iron,.009)
m.box((0,3.30,-.22),(.13,.12,.46),steel,.009)
m.rod((0,2.93,0),(0,3.42,-.39),.045,iron)
m.box((0,3.54,-.45),(1.82,1.04,.10),cream,.017)
# painted regulation rectangle and darker frame mounted flush to board front
for x in [-.29,.29]:m.box((x,3.38,-.505),(.027,.46,.009),iron,.001)
for y in [3.15,3.61]:m.box((0,y,-.505),(.61,.027,.009),iron,.001)
m.box((0,3.09,-.56),(.16,.073,.16),red,.008)
cx,cy,cz=0,3.09,-.76
m.pipe([(cx+.23*cos(j*tau/28),cy,cz+.23*sin(j*tau/28)) for j in range(28)],.021,red,8,True)
# Real tapered loop net, fewer vertices than an alpha-cut transparent texture.
for i in range(10):
    a=i*tau/10
    m.pipe([(.228*cos(a),3.071,cz+.228*sin(a)),(.194*cos(a+.22),2.93,cz+.194*sin(a+.22)),(.141*cos(a+.39),2.765,cz+.141*sin(a+.39))],.006,cream,5)
    m.pipe([(.228*cos(a),3.071,cz+.228*sin(a)),(.194*cos(a-.22),2.93,cz+.194*sin(a-.22)),(.141*cos(a-.39),2.765,cz+.141*sin(a-.39))],.006,cream,5)
m.pipe([(.141*cos(j*tau/20),2.766,cz+.141*sin(j*tau/20)) for j in range(20)],.006,cream,5,True)
# Court perimeter mounting foot and domed cap, fits existing round fence uprights.
m=model('FenceFoot')
m.box((0,.032,0),(.197,.064,.197),stone,.011)
m.box((0,.072,0),(.152,.036,.152),green,.007)
for x in [-.054,.054]:
    for z in [-.054,.054]:m.bolt(x,.09,z,.011)
m.lathe([(.09,.062),(.132,.058)],green,12)
# Tennis posts with separate cable tensioning housing.
m=model('TennisPost')
m.lathe([(.0,.112),(.045,.11),(.075,.075),(1.063,.064),(1.08,.055)],green,12)
m.box((.066,.83,0),(.14,.225,.123),navy,.012)
m.rod((.13,.82,0),(.13,.82,.112),.022,steel)
m.rod((.13,.82,.112),(.13,.89,.112),.025,iron)
m.lathe([(1.035,.072),(1.081,.072),(1.092,.051)],steel,12)
# Exercise hardware collar set; height handled by placement.
m=model('FitnessBase')
m.lathe([(0,.155),(.035,.155),(.064,.133),(.08,.084),(.105,.064)],iron,16)
for i in range(3):
    a=i*tau/3
    m.bolt(.116*cos(a),.049,.116*sin(a),.015)
m=model('FitnessCap')
m.lathe([(-.09,.078),(-.07,.083),(.018,.083),(.053,.06)],gold,16)
m.lathe([(.052,.052),(.067,.049)],steel,12)
# Round goal post sockets and hexagonal strength collars for regulation goals.
m=model('GoalSocket')
m.lathe([(0,.132),(.028,.132),(.049,.112),(.067,.083)],stone,16)
m.lathe([(.056,.082),(.11,.081)],steel,12)
# Floor anchorage and formed lip for shed posts.
m=model('CanopyAnchor')
m.box((0,.067,0),(.37,.134,.34),navy,.019)
for x in [-.12,.12]:
    for z in [-.105,.105]:
        m.bolt(x,.134,z,.023)
        m.rod((x,.116,z),(x,.132,z),.033,steel,8)
m.box((0,.235,0),(.17,.102,.185),steel,.006)
# Recessed line luminaires under main gate and both garage canopies.
m=model('CeilingLight')
m.box((0,0,0),(1.22,.105,.31),iron,.015)
m.box((0,-.056,0),(1.12,.027,.232),'f8efd6',.006)
for x in [-.59,.59]:m.box((x,-.03,0),(.055,.075,.27),steel,.006)
# Main gate pier plinth face trim and beveled seams stay inside existing ground footprint.
m=model('PierSkirt')
for s in [-1,1]:
    for h,c in [(.13,stone),(.986,navy)]:
        m.box((s*.5,h,0),(.06,.105,1.075),c,.009)
        m.box((0,h,s*.5),(1.075,.105,.06),c,.009)
# Garage post base flange with bolts, matching existing 170mm steel columns.
m=model('GarageAnchor')
m.box((0,.026,0),(.27,.052,.28),iron,.009)
for x in [-.09,.09]:
    for z in [-.09,.09]:m.bolt(x,.052,z,.016)
m.box((0,.108,0),(.182,.12,.184),steel,.008)
# Road crossing speed-bump segment with rounded formed shoulders and anti-slip pads.
for c,n in [('354047','SpeedDark'),('d2a638','SpeedGold')]:
    m=model(n)
    m.box((0,.017,0),(.38,.036,.88),c,.008)
    for a in [-.25,0,.25]:m.box((0,.039,a),(.25,.008,.033),shadow if n=='SpeedDark' else 'b7872f',.001)
    for z in [-.36,.36]:m.box((0,.039,z),(.16,.006,.043),steel,.001)
# Roof ventilators for documented eastern service buildings, fitted over existing boxes.
m=model('RooftopVent')
m.box((0,.05,0),(2.04,.10,1.59),stone,.014)
m.box((0,.256,0),(2.03,.32,1.58),navy,.018)
for s in [-1,1]:
    for j in range(4):m.box((0,.15+j*.076,s*.797),(1.87,.034,.022),steel,.003)
m.box((0,.462,0),(2.10,.114,1.65),steel,.026)
report={}
objects=[]
for m in models:
    ob,n=m.finish();objects.append(ob);report[m.name]=n
bpy.context.preferences.filepaths.save_version=0
bpy.context.preferences.filepaths.file_preview_type='NONE'
# Export all geometry with zero transform; each family's origin is the placement datum.
bpy.ops.export_scene.gltf(filepath=str(ROOT/'assets/facilities.glb'),export_format='GLB',export_yup=True)
for i,ob in enumerate(objects):
    ob.location=(5.5*(i%5),-5.5*(i//5),0)
for s in bpy.data.screens:
    for area in s.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.shading.type='SOLID'
            area.spaces.active.shading.color_type='VERTEX'
            area.spaces.active.region_3d.view_distance=30
            area.spaces.active.region_3d.view_location=(11,-8,1)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/Facilities.blend'),compress=True)
print('FACILITIES',json.dumps(report))
