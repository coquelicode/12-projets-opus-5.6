"""Ambiance de nef (20 s) : souffle de la salle, bourdon d'orgue tres doux qui s'ouvre avec le soleil, resonance longue."""
import numpy as np
from scipy import signal
from scipy.io import wavfile
sr=48000; T=20; n=sr*T; t=np.arange(n)/sr; r=np.random.default_rng(3); ss=lambda a,b:(lambda x:x*x*(3-2*x))(np.clip((t-a)/(b-a),0,1))
def pipe(f,a,det=0):
    o=np.zeros(n)
    for h,g in((1,1),(2,.42),(3,.20),(4,.12),(6,.05),(8,.03)): o+=g*np.sin(2*np.pi*f*h*(1+det)*t+r.uniform(0,6.28)+.10*np.sin(2*np.pi*r.uniform(.1,.35)*t))
    return o*a
D=73.42; dry=np.zeros((n,2))
for f,a,st,pan in((D,.55,.0,.5),(D*1.5,.34,.8,.4),(D*2,.30,1.6,.6),(D*3,.16,3.2,.35),(D*4,.12,4.2,.65),(D*2*1.25*1.0,.13,9.3,.45),(D*5,.06,9.6,.6),(D*6,.05,14.0,.4),(D*8,.035,14.3,.6)):
    s=(pipe(f,a,.0008)+pipe(f,a,-.0008))*.5*ss(st,st+3.4); dry+=np.stack([s*(1-pan),s*pan],1)
w=signal.lfilter(*signal.butter(2,[120,900],'band',fs=sr),r.normal(size=(n,2)),axis=0)*.035; dry=dry*.30+w
m=int(sr*5.5); e=np.exp(-np.arange(m)/sr*6.9/5.0); ir=r.normal(size=(m,2))*e[:,None]; ir=signal.lfilter(*signal.butter(1,3200,fs=sr),ir,axis=0); ir/=np.sqrt((ir**2).sum(0))
wet=np.stack([signal.fftconvolve(dry[:,c],ir[:,c])[:n] for c in(0,1)],1); x=dry*.45+wet*.75; x=signal.sosfilt(signal.butter(2,32,'high',fs=sr,output='sos'),x,axis=0)
x*=(ss(0,1.2)*(1-ss(18.4,19.95)))[:,None]; x*=.42/np.abs(x).max(); wavfile.write('out/son.wav',sr,(x*32767).astype(np.int16)); print('crete',np.abs(x).max(),'rms',[round(float(np.sqrt((x[i*sr*4:(i+1)*sr*4]**2).mean())),3) for i in range(5)])
