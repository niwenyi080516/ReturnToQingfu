"""Rebuild source-pinned CC0 field recordings: python3 art/pack_campus_audio.py /tmp/originals [--fetch]."""
from pathlib import Path
from urllib.request import urlopen,Request
import subprocess,sys,hashlib,json,wave,struct
import numpy as np
from scipy.signal import butter,sosfiltfilt
base=Path(__file__).resolve().parents[1];src=Path(sys.argv[1]);src.mkdir(exist_ok=True,parents=True)
manifest=json.loads((base/'art/campus-audio-sources.json').read_text()); raw={}
for id,meta in manifest.items():
 path=src/meta['filename']
 if not path.exists() and '--fetch' in sys.argv:
  path.write_bytes(urlopen(Request(meta['media'],headers={'User-Agent':'Mozilla/5.0'}),timeout=45).read())
 if hashlib.sha256(path.read_bytes()).hexdigest()!=meta['sha256']:raise ValueError("Unsigned source mismatch "+str(path))
def read(id,rate,lo):
 key=(id,rate,lo)
 if key not in raw:
  a=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(src/manifest[id]['filename']),'-ac','1','-ar',str(rate),'-f','f32le','-']),'<f4')
  raw[key]=sosfiltfilt(butter(2,lo,fs=rate,btype='highpass',output='sos'),a)
 return raw[key]
# Seconds on the verified recordings. No generated clicks, noise or shoe synth.
cuts={
 'hard':[('1318',3.147,3.375),('0514',2.141,2.355),('0606',.658,.897),('0606',2.253,2.478)],
 'grass':[('1253',6.945,7.318),('1253',19.448,19.8),('0854',5.005,5.327),('0854',13.29,13.631)],
 'land':[('1836',.367,.668),('1835',.923,1.252)],'grassLand':[('1839',.835,1.07),('1840',.884,1.107)],
 'asphalt':[('402801',a,b) for a,b in [(.726,.984),(1.809,2.069),(3.98,4.244),(5.098,5.348)]],
 'rubber':[('3441',a,b) for a,b in [(1.593,1.885),(5.069,5.334),(6.514,6.782),(18.62,18.91)]],
 'hardRun':[('1319',t-.09,t+.17) for t in [.54,.93,2.44,4.01]],
 'grassRun':[('1843',t-.085,t+.215) for t in [.29,1.05,1.39,2.11]]
}
level={'hard':.064,'grass':.055,'land':.075,'grassLand':.055,'asphalt':.054,'rubber':.046,'hardRun':.061,'grassRun':.052}
cap={'hard':.50,'grass':.39,'land':.53,'grassLand':.38,'asphalt':.44,'rubber':.40,'hardRun':.47,'grassRun':.40}
sr=24000; index={};buf=[];ofs=0
for k,slices in cuts.items():
 family=[]
 for id,a,b in slices:
  v=read(id,sr,65)[round(a*sr):round(b*sr)].copy()
  v[:168]*=np.linspace(0,1,168)**2;v[-960:]*=np.linspace(1,0,960)**2
  v*=min(level[k]/np.sqrt(np.mean(v*v)),cap[k]/np.max(abs(v)))
  env=np.convolve(v*v,np.ones(168)/168,'same')
  onset=max(0,int(np.flatnonzero(env>env.max()*.085**2)[0])-168);v=v[onset:]
  v[:48]*=np.linspace(0,1,48)**2
  family.append(v)
 # Only reduce the louder attacks. Never raise a quiet sample to meet the bank.
 loud=[np.sqrt(np.max(np.convolve(v*v,np.ones(600)/600,'valid'))) for v in family];edge=min(loud)*10**(2.8/20)
 index[k]=[]
 for v,n in zip(family,loud):
  v*=min(1,edge/n);index[k].append({'offset':ofs,'length':len(v)});ofs+=len(v);buf.append(np.rint(v*32767).astype('<i2'))
with wave.open(str(base/'assets/footsteps.wav'),'wb') as w:
 w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes(np.concatenate(buf).tobytes())
(base/'src/footstep-clips.json').write_text(json.dumps({'sampleRate':sr,'groups':index},indent=2)+'\n')
for id,name,start,dur,target in [('0904','air',91,21.71,.055),('0907','leaves',135,15.83,.061)]:
 sr=16000;n=round(dur*sr);cross=round(.76*sr);srcAudio=read(id,sr,100)
 a=srcAudio[round(start*sr):round(start*sr)+n+cross];assert len(a)==n+cross
 k=np.linspace(0,np.pi/2,cross);v=a[cross:n+cross].copy();v[-cross:]=a[n:n+cross]*np.cos(k)+a[:cross]*np.sin(k)
 v*=min(target/np.sqrt(np.mean(v*v)),.48/np.max(abs(v)))
 dst=base/('assets/campus-'+name+'.wav')
 subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(sr),'-ac','1','-i','pipe:0','-c:a','adpcm_ima_wav','-block_size','256',str(dst)],input=np.rint(v*32767).astype('<i2').tobytes(),check=True)
 rawb=bytearray(dst.read_bytes());j=rawb.index(b'fact')+8;struct.pack_into('<I',rawb,j,n);dst.write_bytes(rawb)
print('28 takes:',ofs,'frames. Field loop frames:',round(21.71*16000),round(15.83*16000))
