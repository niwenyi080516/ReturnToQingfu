"""Project the project's own linear-RGB painted/blender cloud sky into 9 SH
coefficients, excluding the solar disk (handled by DirectionalLight). No HDRI
or new lookup at runtime. Numpy/Pillow; python art/bake_skylight_sh.py."""
import re,json,math
from pathlib import Path
import numpy as np
from PIL import Image
P=Path(__file__).resolve().parents[1]
source=(P/'src/light.ts').read_text().split('const looks = [',1)[1].split('export function daylight',1)[0]
looks=[]
for part in re.findall(r'\{(.*?)\}',source,re.S):
 l={}
 for k in ('dir','sun','power','zenith','haze','cloud','ground','ambient','glow'):
  mat=re.search(r'\b'+k+r':\s*(\[[^\]]+\]|\x27[^\x27]+\x27|[\d.]+)',part)
  if mat:
   v=mat[1]
   l[k]=(json.loads(v) if v[0]=='[' else v[1:-1] if v[0]=="'" else float(v))
 if len(l)==9:looks.append(l)
assert len(looks)==5
tex=np.array(Image.open(P/'assets/weather-slab.png')).astype(float)/255
def rgb(a):
 v=np.array([int(a[i:i+2],16)/255 for i in (1,3,5)]);return np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4)
def mix(x,y,t):return x+(y-x)*t
def smooth(a,b,f):
 f=np.clip((f-a)/(b-a),0,1);return f*f*(3-2*f)
def tex2(uv):
 h,w,_=tex.shape;p=(uv%1)*[w,h]-.5;i=np.floor(p).astype(int);f=p-i;x,y=i.T;fx,fy=f.T
 return mix(mix(tex[y%h,x%w],tex[y%h,(x+1)%w],fx[:,None]),mix(tex[(y+1)%h,x%w],tex[(y+1)%h,(x+1)%w],fx[:,None]),fy[:,None])
def dirs(n,off):
 y=1-2*(np.arange(n)+.5)/n;a=(np.arange(n)+off)*2.399963229728653;r=np.sqrt(1-y*y);return np.stack((np.cos(a)*r,y,np.sin(a)*r),1)
def basis(d):
 x,y,z=d.T
 return np.stack((x*0+.282095,.488603*y,.488603*z,.488603*x,1.092548*x*y,1.092548*y*z,.315392*(3*z*z-1),1.092548*x*z,.546274*(x*x-y*y)),1)
def kernel(d):return basis(d)*np.array([np.pi]+[2*np.pi/3]*3+[np.pi/4]*5)
def sample(d,l):
 S=l['dir']/np.linalg.norm(l['dir']);disc=np.linalg.norm(d-S,axis=1);dy=d[:,1];a=np.clip(d@S,0,1);air=1-np.exp(-np.maximum(0,dy)*3.7)
 haze,zen,cloud,sun,gnd=[rgb(l[v]) for v in ('haze','zenith','cloud','sun','ground')];power=l['power']
 col=mix(haze,zen,air[:,None])+sun*power*.013*(np.exp(-np.maximum(0,dy)*9)*(.4+.6*a**4))[:,None]
 uv=d[:,[0,2]]*(760/np.maximum(.028,dy))[:,None]/5400+[.413,.571];slab=tex2(uv);tow=tex2(uv+S[[0,2]]*.018)
 bill=tex2(uv*2.73+[.22,.07])[:,1]-.5;thick=np.clip(slab[:,0]+bill*.075,0,1);top=slab[:,1]
 edge=smooth(.09,.46,thick)*(1-smooth(.53,.87,thick));mask=smooth(.12,.89,thick)*smooth(.038,.205,dy)
 sunward=np.clip(.48+(top-tow[:,1])*2.7+(thick-tow[:,0])*.73,0,1);fw=a**8
 scattering=sun*power;ice=tex2(uv*.89+[.38,.27])[:,2]*smooth(.045,.36,dy)*(.07+.14*fw)
 col=mix(col,cloud*1.13,ice[:,None])+scattering*(.009/(disc+.068)+.105*np.exp(-6.7*disc))[:,None]
 shade=mix(haze*.64,zen*.51+cloud*.19,.43);lit=cloud*(1.26+.42*sunward[:,None])+scattering*(.045+.12*fw[:,None])
 colour=mix(shade,lit,np.clip(.25+.53*sunward+.27*top-.32*thick+.32*edge+.07*bill,0,1)[:,None])+sun*((.16+.35*fw)*edge)[:,None]
 col=mix(col,colour,mask[:,None])+scattering*(.54*np.exp(-41*disc)*(1-mask*.87))[:,None]
 return np.where(dy[:,None]>0,col,np.zeros(col.shape)),mix(mix(haze,zen,.29 if l['glow']>.8 else .38),rgb('#c9dfff'),.17 if l['glow']>.8 else .40)*l['ambient']*1.23,mix(gnd,sun,.13)*.80*l['ambient']*1.23
d=dirs(32768,.31);e=dirs(23119,.73);ns=dirs(77,.17);b=basis(d);dt=4*np.pi/len(d);sm=[];qa=[]
for l in looks:
 L,up,down=sample(d,l);el,_,_=sample(e,l);w=d[:,1].clip(0,1);scale=up/(dt*(w@L))
 lower=(d[:,1]<0)[:,None]*(down/np.pi);E=L*scale+lower;coeff=(dt*(b.T@E))
 fit=kernel(ns)@coeff;target=np.maximum(ns@e.T,0)@(el*scale+(e[:,1]<0)[:,None]*(down/np.pi))*(4*np.pi/len(e))
 old=mix(down,up,(ns[:,1,None]+1)/2)
 err=[np.mean(abs(tmp-target))/np.mean(target) for tmp in [old,fit]]
 assert min(fit.flatten())>=0 and err[1]<err[0]*.7,(err,fit.min())
 qa.append({'baselineNormalizedMAE':round(err[0],5),'harmonicsNormalizedMAE':round(err[1],5)})
 sm.append([round(v,8) for v in coeff.flatten()])
(P/'art/sky-irradiance-sh.json').write_text(json.dumps(sm,separators=(',',':'))+'\n')
print(json.dumps({'skyRayCount':len(d),'heldOutRayCount':len(e),'receiverNormals':len(ns),'looks':qa},indent=2))
