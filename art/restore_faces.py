"""Restore the *published* v1.16.0 faces without resampling v1.17.0 assets.

Usage: python art/restore_faces.py --baseline /path/to/v1.16/assets
If omitted, the pinned historical GLBs are read via git show. No photos are
needed. The v1.17 hair, suit, bones, crest and eyewear views remain byte-exact.
"""
from pathlib import Path
import argparse, copy, hashlib, json, struct, subprocess

BASE='1bfd60ca89686946ab1aea79fed9f85708d9ab08'
ROOT=Path(__file__).resolve().parents[1]
SIZES={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4}
WIDTHS={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
FORMATS={5121:'B',5123:'H',5125:'I',5126:'f'}

class Glb:
    def __init__(self,data):
        assert data[:4]==b'glTF'
        n=struct.unpack_from('<I',data,12)[0]
        self.g=json.loads(data[20:20+n])
        buf=data[28+n:]
        self.views=[buf[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']] for v in self.g['bufferViews']]
    def part(self,name):
        node=next(n for n in self.g['nodes'] if n['name']==name)
        primitives=self.g['meshes'][node['mesh']]['primitives'];assert len(primitives)==1
        return primitives[0]
    def raw(self,i):
        a=self.g['accessors'][i];v=self.g['bufferViews'][a['bufferView']]
        assert 'byteStride' not in v and 'sparse' not in a
        k=a.get('byteOffset',0);size=a['count']*SIZES[a['componentType']]*WIDTHS[a['type']]
        return self.views[a['bufferView']][k:k+size]
    def tuples(self,i):
        a=self.g['accessors'][i]
        return list(struct.iter_unpack('<'+FORMATS[a['componentType']]*WIDTHS[a['type']],self.raw(i)))
    def set_accessor(self,i,other,j,data=None,count=None,bounds=None):
        a=copy.deepcopy(other.g['accessors'][j]);v=self.g['accessors'][i]['bufferView']
        raw=other.raw(j) if data is None else data
        a['bufferView']=v;a.pop('byteOffset',None)
        if count is not None:a['count']=count
        if bounds is not None:a['min'],a['max']=bounds
        self.g['accessors'][i]=a;self.views[v]=raw
    def transfer(self,name,other,source=None):
        a=self.part(name);b=other.part(source or name)
        for role in a['attributes']:
            self.set_accessor(a['attributes'][role],other,b['attributes'][role])
        self.set_accessor(a['indices'],other,b['indices'])
        self.g['materials'][a['material']]=copy.deepcopy(other.g['materials'][b['material']])
    def write(self,path):
        buf=bytearray()
        for v,data in zip(self.g['bufferViews'],self.views):
            buf.extend(b'\0'*(-len(buf)%4));v.update(byteOffset=len(buf),byteLength=len(data));buf.extend(data)
        buf.extend(b'\0'*(-len(buf)%4));self.g['buffers'][0]['byteLength']=len(buf)
        header=json.dumps(self.g,ensure_ascii=False,separators=(',',':')).encode();header+=b' '*(-len(header)%4)
        path.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(header)+len(buf))+struct.pack('<I4s',len(header),b'JSON')+header+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
    def fingerprint(self,name):
        p=self.part(name)
        h=lambda b:hashlib.sha256(b).hexdigest()
        return {**{role:h(self.raw(a)) for role,a in p['attributes'].items()},'indices':h(self.raw(p['indices'])),'material':self.g['materials'][p['material']]}

def player_face(cur,old):
    p=old.part('PlayerHead');a=p['attributes'];positions=old.tuples(a['POSITION']);colors=old.tuples(a['COLOR_0']);indices=[v[0] for v in old.tuples(p['indices'])]
    parents=list(range(len(positions)))
    def root(i):
        while parents[i]!=i:parents[i]=parents[parents[i]];i=parents[i]
        return i
    def merge(i,j):parents[root(i)]=root(j)
    # Weld identical positions for classification only. Retain the original
    # indexed vertices, UV seams, pigment, and all normal floats in the result.
    seen={}
    for i,xyz in enumerate(positions):
        key=tuple(round(v,6) for v in xyz)
        if key in seen:merge(i,seen[key])
        else:seen[key]=i
    for i,j,k in zip(indices[::3],indices[1::3],indices[2::3]):merge(i,j);merge(i,k)
    components={}
    for i in range(len(positions)):components.setdefault(root(i),[]).append(i)
    face=set()
    for comp in components.values():
        # All facial islands are either warm pigment or below the fringe's
        # top; dark hair islands extend higher. Browser captures verify this.
        if sum(colors[i][0] for i in comp)/len(comp)>.12 or max(positions[i][1] for i in comp)<1.65:face.update(comp)
    keep=sorted(face);remap={old_i:i for i,old_i in enumerate(keep)}
    tri=[]
    for i,j,k in zip(indices[::3],indices[1::3],indices[2::3]):
        if i in face:assert j in face and k in face;tri.extend(remap[v] for v in (i,j,k))
        else:assert j not in face and k not in face
    assert len(keep)==1348 and len(tri)//3==2306, 'Unexpected historical merged head layout'
    for name in ('PlayerHead','PlayerHeadFar'):
        target=cur.part(name)
        for role,src in a.items():
            src_a=old.g['accessors'][src];stride=SIZES[src_a['componentType']]*WIDTHS[src_a['type']]
            data=old.raw(src);packed=b''.join(data[i*stride:(i+1)*stride] for i in keep)
            bounds=None
            if 'min' in src_a:
                coords=old.tuples(src);axes=list(zip(*(coords[i] for i in keep)));bounds=([min(v) for v in axes],[max(v) for v in axes])
            cur.set_accessor(target['attributes'][role],old,src,packed,len(keep),bounds)
        src=p['indices'];fmt=FORMATS[old.g['accessors'][src]['componentType']]
        cur.set_accessor(target['indices'],old,src,struct.pack('<'+fmt*len(tri),*tri),len(tri),([min(tri)],[max(tri)]))
        cur.g['materials'][target['material']]=copy.deepcopy(old.g['materials'][p['material']])

STUDENT_FACES=['PlayerHead','PlayerHeadFar','NiHead','NiHeadFar']
STUDENT_KEEP=['Uniform','UniformFar','SchoolCrest','PlayerHair','PlayerHairFar','NiHair','NiHairFar','NiFrames','NiFramesFar']
WANG_FACES=['WangSkin','WangSkinFar','WangEar','WangEarFar','WangBrows']
WANG_KEEP=['WangHair','WangHairFar','WangLocks','WangLens','WangMetal','WangMetalFar','WangRim','WangRimFar']

def restore(baseline=None,assets=ROOT/'assets',manifest=None,files=('students','wang')):
    report={}
    for file,faces,keep in [('students',STUDENT_FACES,STUDENT_KEEP),('wang',WANG_FACES,WANG_KEEP)]:
        if file not in files:continue
        path=assets/(file+'.glb');oldbytes=(baseline/(file+'.glb')).read_bytes() if baseline else subprocess.check_output(['git','show',BASE+':assets/'+file+'.glb'],cwd=ROOT)
        old=Glb(oldbytes);cur=Glb(path.read_bytes())
        kept={name:cur.fingerprint(name) for name in keep}
        if file=='students':
            player_face(cur,old)
            for name in ('NiHead','NiHeadFar'):cur.transfer(name,old)
        else:
            for name in faces:cur.transfer(name,old)
            # The existing v1.16 skin atlas is reused verbatim. Hair remains
            # exactly v1.17.0, including its embedded texture byte sequence.
            old_tex=old.g['images'][1];new_tex=cur.g['images'][1];assert old_tex['name']==new_tex['name']=='Skin'
            cur.views[new_tex['bufferView']]=old.views[old_tex['bufferView']]
        restored={name:cur.fingerprint(name) for name in faces}
        for name in faces:
            if not name.startswith('Player'):assert restored[name]==old.fingerprint(name)
        for name in keep:assert kept[name]==cur.fingerprint(name)
        report[file]={'restored':restored,'preserved':kept}
        if file=='wang':
            report[file]['skinImage']=hashlib.sha256(cur.views[new_tex['bufferView']]).hexdigest()
            report[file]['hairImage']=hashlib.sha256(cur.views[cur.g['images'][0]['bufferView']]).hexdigest()
        cur.write(path)
    if manifest:manifest.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--baseline',type=Path);parser.add_argument('--assets',type=Path,default=ROOT/'assets');parser.add_argument('--manifest',type=Path)
    args=parser.parse_args();restore(args.baseline,args.assets,args.manifest)
