"""Rebuild DRIVE banks from authorised Freesound HQ MP3 previews named ID.mp3.
Usage: OPENBLAS_NUM_THREADS=1 python3 web/audio/bake.py recordings/
Requires FFmpeg, Node, numpy and scipy. Normal game builds use precomputed banks.
"""
import json,sys,subprocess
from pathlib import Path
from functools import lru_cache
import numpy as np
from scipy import signal,ndimage
ROOT=Path(__file__).resolve().parent
OUT=ROOT.parent/'assets'
SR=24000
# Source, start/end seconds, tracked partial frequency at either end (Hz),
# partial order per two revolutions. These are sound design references,
# not claims about exact RPM or engine variants in the field recordings.
PACKS={
 'e34':(6,(57939,2.38,3.54),[
  (415275,.12,.87,48,57,6),(415275,.92,1.71,60,84,6),
  (415275,1.68,2.35,81,135,6),(415275,2.29,2.93,130,198,6),
  (415275,7.63,9.21,202,225,6),(415275,19.5,20.72,303,316,6),
  (415275,21.32,22.08,326,350,6)]),
 'chaser':(6,(57939,2.35,3.45),[
  (496171,29.52,31.05,86,76,6),(496171,.24,.99,103,114,6),
  (496171,2.07,2.8,107,117,6),(496171,11.41,12.85,161,165,6),
  (496171,19.12,20.46,187,209,6),(496171,21.82,22.73,244,284,6),
  (496171,23.08,24.26,308,375,6)]),
 'sti':(4,(369797,.05,1.36),[
  (625702,.36,2.15,61,63,8),(273334,7.1,7.68,68,71,4),
  (273334,9.98,10.43,100,99,4),(273334,17.1,17.65,103,91,4),
  (273334,22.92,23.51,149,150,5),(273334,24.37,25.15,137,156,4),
  (369797,14.97,15.46,195,225,4)]),
 'x5':(8,(478597,.28,1.65),[
  (478597,2.62,4.52,50,53,8),(585215,1.07,2.88,114,112,8),
  (455926,1.4,2.04,145,185,6),(455926,2.01,2.89,182,221,6),
  (585215,8.35,8.85,232,318,8),(585215,9.05,9.35,357,382,8),
  (585215,9.37,9.88,390,454,8)])
}
@lru_cache(None)
def source(num):
 data=subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(Path(sys.argv[1])/(str(num)+'.mp3')),
    '-t','35','-ac','1','-af','aresample=24000:resampler=soxr','-f','f32le','-'])
 return np.frombuffer(data,'<f4').astype(float)
def cut(num,a,b):
 x=source(num)[round(a*SR):round(b*SR)]
 assert len(x)==round((b-a)*SR),num
 return x
def band(x,lo,hi):
 return signal.sosfiltfilt(signal.butter(3,[lo,hi],fs=SR,btype='bandpass',output='sos'),x)
def norm(x,rms=1):
 return x*rms/max(1e-8,np.sqrt(np.mean(x*x)))
def equalize(x,ms):
 env=np.sqrt(np.maximum(1e-8,ndimage.uniform_filter1d(x*x,int(ms*SR/1000))))
 return norm(x/np.maximum(env,.3*np.mean(env)))
def read_cycles(info,npoints):
 num,a,b,f0,f1,order=info
 raw=equalize(band(cut(num,a,b),32,8700),78)
 # Demodulate one strong firing harmonic, track slow RPM drift, then map
 # the entire recording (not just one period) to crank angle.
 phase=np.cumsum(np.linspace(f0,f1,len(raw)))/SR
 analytic=raw*np.exp(-2j*np.pi*phase)
 ref=ndimage.uniform_filter1d(analytic,int(SR*min(.085,6/f0)))
 delta=signal.savgol_filter(np.unwrap(np.angle(ref))/(2*np.pi),min(len(raw)//2*2-1,2401),2)
 freq=np.gradient(phase+delta)
 crank=np.cumsum(np.clip(freq,.88*f0/SR,1.12*max(f0,f1)/SR))/order
 count=int(crank[-1])
 assert count>2
 return np.interp(np.arange(count*npoints)/npoints,crank,raw).reshape(count,npoints)
def tile(frames,cycles):
 # Crossfade on 720 degree boundaries. Shuffle the texture within long
 # holds without splicing unrelated pressure phases together.
 n=len(frames)
 window=np.hanning(frames.size).reshape(frames.shape)
 out=np.zeros((cycles,frames.shape[1])); weight=np.zeros_like(out)
 starts=np.unique(np.linspace(0,cycles,max(2,int(np.ceil(2*cycles/n)))+1,dtype=int)[:-1])
 for pos in starts:
  idx=(np.arange(n)+pos)%cycles
  np.add.at(out,idx,frames*window)
  np.add.at(weight,idx,window)
 return (out/weight).ravel()
def align(x,period,order):
 # Inter-band coherence at the firing frequency and its first overtones.
 X=np.fft.rfft(x)
 for h in range(1,5):
  k=order*h*(len(x)//period)
  X[k]=abs(X[k])*np.exp(1j*(.5*h*h-.7*h))
 return np.fft.irfft(X,n=len(x))
def layer(name,order,idx,info):
 rpm=[840,1440,2220,3180,4200,5340,6540][idx]
 cycles=[8,13,19,29,37,43,53][idx]
 period=round(SR*120/rpm)
 raw=read_cycles(info,period)
 field=tile(raw,cycles)
 # Suppress low non-engine tones, wind and microphone overload. Keep
 # broadband transients and cylinder-to-cylinder variation above 500 Hz.
 hz=SR/period
 bins=np.fft.rfftfreq(len(field),1/SR)
 orders=bins/hz
 coherence=np.exp(-((orders-np.round(orders))/.119)**2)
 mask=.14+.86*np.maximum(coherence,np.clip((bins-175)/820,0,1))
 field=np.fft.irfft(np.fft.rfft(field)*mask,n=len(field))
 wave=subprocess.check_output(['node',str(ROOT/'render.cjs'),name,str(rpm)])
 def model(x):
  x=signal.resample_poly(x[22050:].astype(float),80,147)
  step=SR*120/rpm
  tmp=np.interp(np.arange((cycles+3)*period)*step/period,np.arange(len(x)),x)
  return tile(tmp.reshape(-1,period),cycles)
 inlet,block,pipe=map(model,np.frombuffer(wave,'<f4').reshape(3,-1))
 def timed(x):return norm(align(norm(x),period,order))
 def tone(x,lo,hi):return timed(band(np.pad(x,2400,mode='wrap'),lo,hi)[2400:-2400])
 bottom=max(26,order*hz*.49)
 real=tone(field,bottom,6800)
 shell=tone(field,210,5200)
 head=tone(block,30,1250)
 induction=tone(inlet,135,4700)
 tail=tone(pipe,30,3300)
 # Real captures are dominant. Keep the model under them to tie pressure,
 # intake resonance and block harmonics to the requested engine topology.
 tracks=[.62*head+.48*real+.33*shell,
         .55*induction+.60*tone(field,390,6100),
         .85*real+.44*tail+.11*tone(field,660,7800)]
 result=np.stack([norm(x,.164) for x in tracks])
 return dict(rpm=rpm,period=period,cycles=cycles),result
def clip(x):
 x=norm(x,.155)
 w=np.ones(len(x));w[:160]=np.linspace(0,1,160);w[-2200:]=np.linspace(1,0,2200)
 return w*x
def write(name,spec,parts):
 data=np.concatenate([x.ravel() for x in parts])
 assert np.isfinite(data).all()
 header=json.dumps(spec,separators=(',',':')).encode()
 dst=OUT/('motor-'+name+'.pcm')
 dst.write_bytes(header+b'\n'+np.round(32767*np.tanh(data)).astype('<i2').tobytes())
 print(name,len(data),flush=True)
fleet=[]
for name,(order,start,refs) in PACKS.items():
 bands=[];parts=[]
 for i,ref in enumerate(refs):
  desc,samples=layer(name,order,i,ref)
  bands.append(desc);parts.append(samples)
  if i==3 and name in ('e34','chaser','sti'):fleet.append(.65*samples[2]+.35*samples[0])
 parts.append(clip(band(cut(*start),40,8500)))
 write(name,dict(version=1,rate=SR,bands=bands),parts)
# Decouple the adhesion squeal from the car engine in the original pass.
squeals=[]
for a,b in [(4.02,4.91),(7.02,9.58)]:
 y=equalize(band(cut(71738,a,b),748,5600),60)
 k=3600;w=np.linspace(0,1,k)*np.pi/2
 y[:k]=y[:k]*np.sin(w)+y[-k:]*np.cos(w)
 squeals.append(norm(y[:-k],.138))
# A single short cycle bank for nearby traffic. No extra pack requests on the road.
write('rubber',dict(version=1,rate=SR,split=len(squeals[0]),rear=len(squeals[1]),
                    passing=len(fleet[0]),period=round(SR*120/3180)),squeals+fleet)
