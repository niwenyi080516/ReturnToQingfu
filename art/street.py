"""Editable campus modules. Blender 5.3 -b --factory-startup -P art/street.py
All construction dimensions in metres, expressed in game axes (Y up, Z forward).
"""
from pathlib import Path
from math import sin, cos, tau, pi
import bpy, bmesh, json, sys
from mathutils import Vector as V

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets'
LIBRARY = ASSETS / 'CampusDetail.blend'
GLB = ASSETS / 'street.glb'
FLOOR = 3.84
RADIUS = .332
CHASSIS = 1.09
IRON, BRASS, RUBBER, STEEL = '243441', 'c99655', '22282c', '9ba6a8'
WARM, SHADOW, TRIM = 'e7dbbf', '1b2732', '566977'
# Workbench locations are ignored when placing each object around its local origin.
ORIGINS = dict(Bicycle=(-1.64,0,1.4), Bench=(.64,0,1.6), Lamp=(2.52,0,1.45),
               West=(-4,0,-1.15), Quad=(.23,0,-1.15), Door=(4.6,0,-1.15), Sedan=(-4.54,0,2.17))
def xyz(p): return V((p[0],-p[2],p[1]))
def rgb(code):
    return tuple(((int(code[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1.,)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.render.engine='CYCLES'
scene.cycles.samples=16
scene.render.resolution_x,scene.render.resolution_y=1440,900
scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
scene.world=bpy.data.worlds.new('Soft sky')
scene.world.color=(.72,.79,.88)
collections={}
for name in ORIGINS:
    collections[name]=bpy.data.collections.new(name)
    scene.collection.children.link(collections[name])
materials={}
for name,metal,rough in [('Iron',.46,.39), ('Enamel',.32,.25), ('Stone',.05,.74),
                         ('Wood',.015,.57), ('Tyre',.01,.8), ('Glass',.19,.24), ('Light',0,.27)]:
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    tree=mat.node_tree
    sh=tree.nodes.get('Principled BSDF')
    sh.inputs['Metallic'].default_value=metal
    sh.inputs['Roughness'].default_value=rough
    vc=tree.nodes.new('ShaderNodeVertexColor')
    vc.layer_name='Finish'
    vc.location=(-480,260)
    tree.links.new(vc.outputs['Color'],sh.inputs['Base Color'])
    if name=='Light':
        sh.inputs['Emission Color'].default_value=rgb('ffe3a8')
        sh.inputs['Emission Strength'].default_value=1.05
    materials[name]=mat

# Each named mesh is an editable subassembly. Disconnected solids stay closed.
class Piece:
    def __init__(self, family, title, mat, color):
        self.family,self.title,self.mat,self.color=family,title,mat,color
        self.v,self.f,self.colors,self.smooth=[],[],[],[]
    def add(self,pts,faces,color=None,smooth=False):
        start=len(self.v)
        self.v.extend(map(xyz,pts))
        for i,face in enumerate(faces):
            self.f.append(tuple(start+j for j in face))
            self.colors.append(rgb(color or self.color))
            self.smooth.append(smooth and i<len(faces)-2)
    def rings(self,rings,color=None,loop=False,smooth=True):
        k=len(rings[0])
        faces=[]
        for i in range(len(rings) if loop else len(rings)-1):
            a=i*k
            b=((i+1)%len(rings))*k
            for j in range(k):
                l=(j+1)%k
                faces.append((a+j,a+l,b+l,b+j))
        if not loop:
            faces.extend([tuple(range(k-1,-1,-1)),tuple(range(len(rings)*k-k,len(rings)*k))])
        self.add([p for r in rings for p in r],faces,color,smooth)
        if loop and smooth: self.smooth[-2:]=[True,True]
    def pipe(self,points,r,color=None,n=8,loop=False):
        pts=list(map(V,points))
        rings=[]
        for i,p in enumerate(pts):
            pre=(p-pts[i-1]).normalized() if i or loop else (pts[1]-p).normalized()
            post=(pts[(i+1)%len(pts)]-p).normalized() if i+1<len(pts) or loop else pre
            t=(pre+post).normalized()
            u=(u-t*u.dot(t)).normalized() if i else (pre.cross(post).normalized() if loop else t.orthogonal().normalized())
            v=t.cross(u)
            radius=r[i] if isinstance(r,list) else r
            rings.append([p+radius*(u*cos(tau*j/n)+v*sin(tau*j/n)) for j in range(n)])
        self.rings(rings,color,loop)
    def rod(self,a,b,r,color=None,n=8):
        self.pipe([a,b],r,color,n)
    def box(self,center,size,color=None,bevel=0,tilt=0):
        a,b,c=[s/2 for s in size]
        # Octagonal YZ section, with a narrow chamfer at the ends.
        rings=[]
        steps=[(-a,0),(a,0)] if not bevel else [(-a,bevel*.64),(-a+bevel,0),(a-bevel,0),(a,bevel*.64)]
        for x,inset in steps:
            w,h=b-inset,c-inset
            q=bevel-inset
            section=[(w,h),(-w,h),(-w,-h),(w,-h)] if not bevel else [
                (w,h-q),(w-q,h),(-w+q,h),(-w,h-q),(-w,-h+q),(-w+q,-h),(w-q,-h),(w,-h+q)]
            rings.append([V(center)+V((x,y*cos(tilt)-z*sin(tilt),y*sin(tilt)+z*cos(tilt))) for y,z in section])
        self.rings(rings,color,smooth=False)
    def lathe(self,profile,n=16,color=None,faceted=False):
        self.rings([[V((r*cos(j*tau/n),y,-r*sin(j*tau/n))) for j in range(n)] for y,r in profile],
                   color,smooth=not faceted)
    def finish(self):
        name=self.family+'_'+self.title
        m=bpy.data.meshes.new(name)
        m.from_pydata(self.v,[],self.f)
        m.update()
        assert not m.validate(verbose=True),name
        m.materials.append(materials[self.mat])
        col=m.color_attributes.new(name='Finish',type='BYTE_COLOR',domain='CORNER')
        uv=m.uv_layers.new(name='Planar_m')
        for i,p in enumerate(m.polygons):
            p.use_smooth=self.smooth[i]
            normal=p.normal
            axis=max(range(3),key=lambda j:abs(normal[j]))
            for j in p.loop_indices:
                col.data[j].color=self.colors[i]
                v=m.vertices[m.loops[j].vertex_index].co
                uv.data[j].uv=(v[(axis+1)%3],v[(axis+2)%3])
        ob=bpy.data.objects.new(name,m)
        collections[self.family].objects.link(ob)
        ob.location=xyz(ORIGINS[self.family])
        return ob

def bicycle():
    tyre=Piece('Bicycle','Tyres_grips','Tyre',RUBBER)
    hubs=Piece('Bicycle','Wheelsets','Iron','bbc3c7')
    drive=Piece('Bicycle','Transmission','Iron',IRON)
    frame=Piece('Bicycle','Frame_and_fenders','Enamel','238882')
    rack=Piece('Bicycle','Carrier_and_basket','Iron','3c5155')
    leather=Piece('Bicycle','Saddle','Tyre','583428')
    front,back=CHASSIS/2,-CHASSIS/2
    def arc(z,r,x=0,a=0,b=tau,n=40,closed=True):
        return [(x,RADIUS+r*sin(t),z+r*cos(t)) for t in [a+(b-a)*i/n for i in range(n+int(not closed))]]
    for z in [front,back]:
        tyre.pipe(arc(z,RADIUS-.022),.022,n=8,loop=True)
        hubs.pipe(arc(z,.282),.013,n=6,loop=True)
        hubs.rod((-.067,RADIUS,z),(.067,RADIUS,z),.027,n=12)
        for side in [-1,1]:
            hubs.rod((.049*side,RADIUS,z),(.061*side,RADIUS,z),.036,TRIM)
            hubs.rod((.066*side,RADIUS,z),(.079*side,RADIUS,z),.014,BRASS,6)
            for i in range(12):
                a=(i+(side+1)*.25)*tau/12
                hubs.rod((.044*side,RADIUS+.021*sin(a+.44),z+.021*cos(a+.44)),
                         (0,RADIUS+.28*sin(a),z+.28*cos(a)),.0023,'b8c6c8',4)
        # Rolled edges and stays on the painted mudguards.
        a,b=(.88,3.18) if z>0 else (.12,3.44)
        for x in [-.021,0,.021]:
            frame.pipe(arc(z,.351,x,a,b,22,False),.012,n=6)
        for side in (-1,1):
            hubs.rod((side*.047,RADIUS,z),(side*.024,RADIUS+.085,z-.34),.0045)
    crank=(0,.296,-.103)
    frame.pipe([crank,(0,.51,-.177),(0,.746,-.251)], [.028,.023,.021],n=12)
    frame.pipe([crank,(0,.311,-.018),(0,.36,.074),(0,.494,.177),(0,.64,.276),(0,.72,.371)],.028,n=12)
    frame.pipe([(0,.60,-.201),(0,.55,-.053),(0,.562,.077),(0,.639,.197),(0,.764,.348)],.014)
    frame.rod((0,.627,.399),(0,.858,.33),.031,n=12)
    for side in [-1,1]:
        axle=(side*.063,RADIUS,back)
        frame.rod((side*.046,.293,-.103),axle,.014)
        frame.rod((side*.025,.716,-.24),axle,.011)
        frame.pipe([(side*.019,.646,.394),(side*.052,.596,.418),(side*.061,.405,.479),(side*.063,RADIUS,front)],[.021,.019,.014,.011])
        rack.rod(axle,(.073*side,.726,-.665),.007)
        rack.rod(axle,(.073*side,.726,-.353),.007)
        rack.rod((.073*side,.726,-.353),(.016*side,.7,-.241),.006)
        rack.rod((.064*side,RADIUS,front),(.114*side,.762,.628),.005)
    for z in [-.37,-.45,-.56,-.68,-.73]:
        rack.rod((-.075,.726,z),(.075,.726,z),.006)
    for x in [-.075,.075]: rack.rod((x,.726,-.74),(x,.726,-.339),.008)
    rack.box((0,.69,-.741),(.095,.055,.026),'b93222',.009)
    hubs.rod((0,.736,-.248),(0,.838,-.279),.015)
    leather.box((0,.853,-.31),(.195,.066,.171),bevel=.027,tilt=.04)
    leather.box((0,.854,-.205),(.088,.051,.141),bevel=.019,tilt=.04)
    hubs.pipe([(0,.843,.332),(0,.963,.303),(0,1.035,.377)],.017)
    hubs.pipe([(-.29,1.035,.16),(-.204,1.035,.29),(-.122,1.016,.367),(0,1.035,.377),
               (.122,1.016,.367),(.204,1.035,.29),(.29,1.035,.16)],.012)
    for s in (-1,1):
        tyre.rod((s*.292,1.035,.16),(s*.222,1.035,.268),.021)
        hubs.rod((s*.214,1.035,.279),(s*.282,.982,.207),.006)
        tyre.pipe([(s*.218,1.035,.273),(s*.14,.934,.392),(s*.074,.832,.445),(s*.035,.6,.419)],.0035,n=5)
    hubs.rod((.166,1.014,.323),(.166,1.073,.323),.026,BRASS,12)
    # Tapered basket with a reinforced rim and wire infill.
    for layer in range(4):
        t=layer/3; w=.129+.037*t; d=.096+.045*t; y=.757+.211*t
        rack.pipe([(-w,y,.586-d),(w,y,.586-d),(w,y,.586+d),(-w,y,.586+d)],.006 if layer in [0,3] else .003,n=5,loop=True)
    for s in [-1,1]:
        for i in range(-4,5):
            rack.rod((s*.129,.757,.586+.024*i),(s*.166,.968,.586+.03525*i),.0028,n=4)
            if abs(i)<4: rack.rod((.03225*i,.757,.586+s*.096),(.0415*i,.968,.586+s*.141),.0028,n=4)
        rack.rod((s*.04,.9,.324),(s*.09,.9,.458),.006)
        rack.rod((s*.11,.757,.49),(s*.11,.757,.682),.006)
    for i in range(-2,3): rack.rod((-.128,.757,.586+i*.044),(.128,.757,.586+i*.044),.004)
    drive.rod((-.112,.296,-.103),(.112,.296,-.103),.02)
    drive.rod((.081,.296,-.103),(.093,.296,-.103),.096,TRIM,22)
    drive.rod((.082,.332,back),(.092,.332,back),.048,TRIM,16)
    for s in [-1,1]:
        drive.rod((.087,.332+s*.048,back),(.087,.296+s*.096,-.103),.005)
        drive.rod((.108*s,.296,-.103),(.108*s,.296+s*.14,-.103+s*.071),.012,'b8c6c8')
        drive.box((.15*s,.296+s*.14,-.103+s*.071),(.106,.025,.073),bevel=.006)
        drive.box((.15*s,.296+s*.14,-.103+s*.071+.036),(.072,.014,.004),'df8d25')
    drive.pipe([(-.035,.308,-.218),(-.157,.04,-.385),(-.173,.012,-.385)],.009)
    drive.box((-.173,.009,-.385),(.057,.018,.034))
    for obj in [tyre,hubs,drive,frame,rack,leather]: obj.finish()

def bench():
    metal=Piece('Bench','Cast_iron','Iron',IRON)
    teak=Piece('Bench','Oiled_ash','Wood','ba7344')
    fast=Piece('Bench','Fasteners','Iron',BRASS)
    shades=['995832','a7663b','b8774b','ad6a38','a26035']
    for i in range(5):
        z=(i-2)*.1
        teak.box((0,.451,z),(2.36,.058,.092),shades[i],.009)
        for x in [-.89,.89]:
            fast.rod((x,.47,z),(x,.483,z),.008,n=8)
    for i in range(3):
        y=.639+i*.128
        z=.276+i*.021
        teak.box((0,y,z),(2.36,.111,.055),shades[3-i],.009,tilt=.161)
        for x in [-.89,.89]:
            fast.rod((x,y,z-.031),(x,y,z+.043),.008)
    for x in [-.89,.89]:
        metal.box((x,.39,0),(.088,.066,.527),bevel=.012)
        metal.pipe([(x,.24,.21),(x,.41,.249),(x,.594,.298),(x,.92,.36)],[.037,.043,.033,.025])
        for s in [-1,1]:
            metal.box((x,.027,s*.211),(.165,.054,.128),bevel=.011)
            metal.pipe([(x,.044,.211*s),(x,.167,.176*s),(x,.255,.129*s),(x,.34,.151*s),(x,.382,.223*s)],
                       [.043,.031,.024,.029,.039])
            for j in [-1,1]:
                fast.rod((x+j*.058,.044,s*.211),(x+j*.058,.062,s*.211),.011,n=6)
        metal.pipe([(x,.258,-.13),(x,.199,-.058),(x,.187,0),(x,.199,.058),(x,.258,.13)],.017)
        # Arm return and palm rest sit above the outer slats, clear of the seated character.
        metal.pipe([(x,.378,-.242),(x,.499,-.276),(x,.578,-.249),(x,.643,-.176),
                    (x,.672,-.068),(x,.672,.237),(x,.704,.323)],.024,n=10)
        teak.box((x,.694,.048),(.092,.038,.367),bevel=.012)
    metal.rod((-.89,.235,0),(.89,.235,0),.024)
    for x in [-.89,.89]: metal.rod((x,.18,0),(x,.381,0),.023)
    for p in [metal,teak,fast]: p.finish()

def lamp():
    post=Piece('Lamp','Fluted_post','Iron','233443')
    lens=Piece('Lamp','Opal','Light','fff2d1')
    post.box((0,.035,0),(.365,.07,.365),bevel=.014)
    for x in [-.147,.147]:
        for z in [-.147,.147]:
            post.rod((x,.069,z),(x,.094,z),.018,STEEL,6)
    post.lathe([(.07,.163),(.109,.164),(.14,.139),(.18,.132),(.216,.114),(.484,.093),
                (.512,.102),(.545,.106),(.579,.086),(.621,.071),(3.53,.047),(3.58,.065),
                (3.65,.073),(3.685,.113),(3.74,.146),(3.789,.23),(3.833,.222)],20)
    for y,r,h in [(.158,.141,.018),(.537,.109,.014),(.608,.082,.02),(3.599,.072,.026),
                  (3.781,.215,.019),(4.31,.279,.018)]:
        post.rod((0,y,0),(0,y+h,0),r,BRASS,20)
    for j in range(10):
        a=tau*j/10
        post.rod((.114*cos(a),.217,.114*sin(a)),(.093*cos(a),.484,.093*sin(a)),.009,n=5)
    lens.lathe([(3.824,.186),(4.29,.235)],8,faceted=True)
    for j in range(8):
        a=tau*j/8
        post.rod((.189*cos(a),3.819,.189*sin(a)),(.238*cos(a),4.302,.238*sin(a)),.014,n=6)
    post.lathe([(4.265,.258),(4.297,.294),(4.336,.299),(4.373,.21),(4.47,.064),
                (4.486,.034)],8,faceted=True)
    post.lathe([(4.475,.032),(4.52,.039),(4.562,.011)],10,BRASS)
    post.finish(); lens.finish()

def window(west):
    # Match the original 512 px bay atlas at full size. Hardware sits clear of
    # the glass while its depth stays behind the structural piers and grilles.
    kind='West' if west else 'Quad'
    p=Piece(kind,'Reveals','Iron','384551')
    def y(v): return (1-v/512)*FLOOR
    def x(u): return (u-256)*4/512
    left,top,bottom,cut,posts=(103,106,342,159,[205.5,302.5]) if west else (52,52,342,142,[155,253,351])
    half=-x(left); h=y(top)-y(bottom); cy=y(bottom)+h/2
    for s in [-1,1]:
        p.box((s*(half-.025),cy,.048),(.058,h,.112))
        p.box((s*(half+.02),cy,.058),(.034,h+.052,.137),TRIM)
    for v in [top,bottom]:
        p.box((0,y(v),.056),(half*2+.066,.064,.124))
    for col in posts:
        p.box((x(col),cy,.042),(.055,h,.099))
        p.box((x(col),cy,.094),(.027,h,.019),TRIM)
    p.box((0,y(cut),.049),(2*half,.055,.11))
    sill=y(bottom)
    p.box((0,sill-.057,.155),(2*half+.142,.092,.347),'d2c5ae',.012)
    p.box((0,sill-.1,.295),(2*half+.109,.036,.055),'a69b89')
    p.box((0,y(top)+.039,.071),(2*half+.131,.059,.161),'c2b5a1')
    # Latches for the opening lights and a short projecting drip cap.
    for col in [posts[0],posts[-1]]:
        sign=1 if col<256 else -1
        p.box((x(col),sill+.39,.13),(.043,.135,.068),TRIM)
        p.box((x(col)+sign*.057,sill+.39,.165),(.127,.026,.028),'a9aeae')
    p.finish()

def door():
    frame=Piece('Door','Storefront','Iron',IRON)
    glass=Piece('Door','Blue_glass','Glass','486579')
    for i in range(-2,2):
        u=(i+.5)*1.2
        for y,h in [(1.32,2.18),(2.87,.779)]:
            glass.box((u,y,.041),(1.125,h,.05),'506e80' if y<2 else '7393a3')
        if i in [-1,0]:
            x=.142*(1 if i==0 else -1)
            for y in [.844,1.757]:
                frame.rod((x,y,.061),(x,y,.195),.021,STEEL)
                frame.rod((x,y,.064),(x,y,.086),.039,IRON)
            frame.rod((x,.77,.195),(x,1.835,.195),.023,'d7c8af',12)
            frame.box((u,.352,.08),(1.106,.213,.026),TRIM,.005)
        frame.box((u,1.32,.068),(1.127,.083,.009),'b5c9c4')
        for j in range(-3,4):
            frame.box((u+j*.129,1.32,.076),(.046,.044,.01),'dca658')
    for j in range(-2,3):
        frame.box((j*1.2,1.75,.056),(.088,3.137,.125))
        frame.box((j*1.2,1.75,.122),(.024,3.137,.012),TRIM)
    for v in [.21,2.448,3.295]: frame.box((0,v,.069),(4.94,.088,.141))
    frame.box((0,.18,.14),(4.87,.042,.31),STEEL,.009)
    frame.box((0,3.37,.079),(4.99,.071,.239),'bac1bd',.012)
    frame.finish();glass.finish()


def sedan():
    body=Piece('Sedan','Body','Enamel','476779')
    glass=Piece('Sedan','Windows','Glass','345162')
    trim=Piece('Sedan','Trim','Iron','263238')
    tire=Piece('Sedan','Wheels','Tyre','242932')
    # Loft the sill between circular wheel openings. Rounded shoulder runs
    # separately from the belt line, with a slight rake towards the bonnet.
    stations=[(-2.17,.344,.775,.651),(-2.124,.256,.859,.773),(-2.005,.202,.897,.83)]
    for hub in [-1.32,1.32]:
        stations.append((hub-.39,.18,.928-.04*hub,.856))
        for i in range(13):
            a=(12-i)*pi/12
            stations.append((hub+.366*cos(a),.328+.366*sin(a),.923-.033*hub,.88))
        stations.append((hub+.39,.18,.914-.039*hub,.855))
    stations.extend([(1.965,.203,.791,.811),(2.108,.239,.721,.73),(2.17,.324,.61,.596)])
    rings=[]
    for u,base,top,width in stations:
        k=top-base
        rings.append([(u,top+(k*.06),0),(u,top,width*.84),(u,top-.037,width*.97),
            (u,top-.10,width),(u,base+k*.27,width-.01),(u,base,width-.036),
            (u,base,-width+.036),(u,base+k*.27,-width+.01),(u,top-.10,-width),
            (u,top-.037,-width*.97),(u,top,-width*.84)])
    body.rings(rings)
    # Continuous glazing and narrow pillars around the two side lights.
    rails=[(-1.67,.902,.931,.69),(-1.48,.91,1.041,.714),(-.974,.912,1.354,.668),
           (-.77,.916,1.416,.652),(-.32,.914,1.449,.643),(.224,.891,1.424,.646),
           (.392,.884,1.369,.657),(1.076,.834,.934,.753),(1.17,.826,.855,.76)]
    glass.rings([[(u,y+.045,0),(u,y,w*.945),(u,y-.022,w),(u,b,.803),
                  (u,b,-.803),(u,y-.022,-w),(u,y,-w*.945)] for u,b,y,w in rails])
    body.rings([[(u,y+.063,0),(u,y+.029,w*.94),(u,y+.012,w+.009),
                 (u,y-.023,w+.012),(u,y-.023,-w-.012),(u,y+.012,-w-.009),(u,y+.029,-w*.94)]
                for u,b,y,w in rails[2:7]])
    for s in [-1,1]:
        body.pipe([(u,y-.015,s*w) for u,b,y,w in rails],.029)
        trim.pipe([(u,b+.05,s*.807) for u,b,y,w in rails[1:-1]],.012,'b9c5c9')
        for u,v in [(-1.32,-.846),(-.28,-.28),(.94,.325)]:
            part=trim if v==-.28 else body
            part.rod((u,.945,s*.80),(v,1.394,s*.65),.047 if v==-.28 else .038,n=8)
        for dx in [-.855,.117]:
            body.box((dx,.803,s*.879),(.177,.032,.027),bevel=.01)
            trim.box((dx,.805,s*.892),(.136,.012,.011),'a8b4bd')
        for dx in [-.91,.012,.912]:
            trim.rod((dx,.25,s*.87),(dx,.836,s*.874),.0045,n=5)
        trim.rod((-.925,.221,s*.859),(.92,.221,s*.859),.029)
        trim.rod((.814,.975,s*.777),(.755,1.023,s*.944),.026)
        body.box((.765,1.038,s*.976),(.156,.104,.206),bevel=.042)
        glass.box((.686,1.037,s*.976),(.011,.06,.131),'7896a0')
        # Wheel torus, hub and a paired five-spoke alloy face.
        for u in [-1.32,1.32]:
            z=.796*s
            tire.rod((u,.321,z-.097),(u,.321,z+.097),.316,n=32)
            path=[(u+.294*cos(i*tau/32),.321+.294*sin(i*tau/32),s*.867) for i in range(32)]
            tire.pipe(path,.027,n=8,loop=True)
            trim.rod((u,.321,s*.891),(u,.321,s*.897),.213,'3d4650',28)
            rim=[(u+.206*cos(i*tau/28),.321+.206*sin(i*tau/28),s*.904) for i in range(28)]
            trim.pipe(rim,.013,'bec8cf',n=6,loop=True)
            trim.rod((u,.321,s*.898),(u,.321,s*.931),.058,'b7c7c9',12)
            for j in range(5):
                a=j*tau/5
                for offset in [-.154,.154]:
                    trim.rod((u+.038*cos(a),.321+.038*sin(a),s*.914),
                             (u+.202*cos(a+offset),.321+.202*sin(a+offset),s*.901),
                             [.022,.011],'b4c2ce',6)
            body.pipe([(u+.368*cos(i*pi/14),.328+.368*sin(i*pi/14),s*.868)
                       for i in range(15)],.018)
        trim.pipe([(-2.162,.664,s*.376),(-2.153,.68,s*.641),(-2.05,.69,s*.797),(-1.88,.71,s*.84)],
                  [.067,.075,.064,.022],'9e1f25')
        trim.pipe([(-2.172,.69,s*.38),(-2.17,.7,s*.623),(-2.09,.713,s*.747)],.018,'f95641')
        trim.pipe([(2.135,.586,s*.319),(2.124,.608,s*.672),(1.955,.659,s*.819)],
                  [.061,.077,.033],'bbd0df')
        trim.pipe([(2.176,.585,s*.333),(2.155,.595,s*.651),(1.982,.638,s*.807)],.015,'fff5d7')
    for sign in [-1,1]:
        trim.box((sign*2.165,.382,0),(.041,.097,1.097),bevel=.014)
        trim.box((sign*2.179,.537,0),(.026,.143,.424),'325379',.009)
        trim.box((sign*2.18,.716 if sign<0 else .642,0),(.012,.016,.764),'c4c7c8')
    for p in [body,glass,trim,tire]: p.finish()

for build in [bicycle,bench,lamp,sedan,lambda:window(True),lambda:window(False),door]: build()

def inspect():
    report={}
    for family in collections:
        parts=[o for o in scene.objects if o.type=='MESH' and o.name.startswith(family+'_')]
        assert parts,family
        tris=0
        points=[]
        for ob in parts:
            mesh=ob.data
            mesh.calc_loop_triangles()
            tris+=len(mesh.loop_triangles)
            assert len(mesh.vertex_colors) or len(mesh.color_attributes),ob.name
            assert len(mesh.uv_layers),ob.name
            points.extend(v.co for v in mesh.vertices)
            bm=bmesh.new()
            bm.from_mesh(mesh)
            bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000001)
            assert all(f.calc_area()>1e-11 for f in bm.faces),ob.name
            # At reimport, split normals/UVs duplicate vertices at seams.
            assert not any(e.is_boundary for e in bm.edges),ob.name
            assert bm.calc_volume(signed=True)>0,ob.name
            bm.free()
        extents=[round(max(v[i] for v in points)-min(v[i] for v in points),4) for i in range(3)]
        report[family]=dict(parts=len(parts),triangles=tris,dimensions=extents)
        if family=='Bicycle': assert abs(min(v.z for v in points))<.001
    return report

def stage():
    def aim(ob,pt):
        ob.rotation_euler=(xyz(pt)-ob.location).to_track_quat('-Z','Y').to_euler()
    cam=bpy.data.objects.new('Detail_reference',bpy.data.cameras.new('Detail_reference'))
    scene.collection.objects.link(cam)
    cam.location=xyz((-8,6.3,15.5))
    cam.data.lens=43
    aim(cam,(.05,1.61,.2))
    scene.camera=cam
    for pos,w in [((-3,6,4),620),((4,3,2),270)]:
        sun=bpy.data.objects.new('Softbox',bpy.data.lights.new('Softbox','AREA'))
        scene.collection.objects.link(sun)
        sun.location=xyz(pos)
        sun.data.energy=w
        sun.data.size=5
        aim(sun,(0,1,0))
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.shading.type='SOLID'
                space.shading.color_type='VERTEX'
                space.overlay.show_overlays=False
                space.region_3d.view_perspective='CAMERA'

bpy.context.view_layer.update()
report=inspect()
stage()
bpy.context.preferences.filepaths.save_version=0
bpy.context.preferences.filepaths.file_preview_type='NONE'
bpy.ops.wm.save_as_mainfile(filepath=str(LIBRARY),compress=True)
bpy.ops.object.select_all(action='DESELECT')
for ob in scene.objects: ob.select_set(ob.type=='MESH')
bpy.ops.export_scene.gltf(filepath=str(GLB),export_format='GLB',export_apply=True,
                         export_yup=True,export_animations=False,export_vertex_color='ACTIVE',
                         use_selection=True)
if '--check' in sys.argv:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(GLB),merge_vertices=False)
    scene=bpy.context.scene
    imported=inspect()
    assert report==imported,(report,imported)
    out=ROOT / 'renders' / 'street-check.json'
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps({'native':report,'glb':imported},indent=2))
print('DETAIL',report)
