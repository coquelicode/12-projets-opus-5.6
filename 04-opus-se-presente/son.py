# Son entièrement synthétisé, calé sur les temps du film (96 BPM). python3 son.py -> son.wav
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SR=48000; B=.625; N=int(15*SR); rng=np.random.default_rng(7)
dry=np.zeros((N+SR*2,2)); wet=np.zeros_like(dry); duck=np.ones(N+SR*2)
hz=lambda m:440*2**((m-69)/12)
def T(d): return np.arange(int(d*SR))/SR
def put(x,t,g=1,pan=0,rev=.2):
    i=int(t*SR); x=x[:len(dry)-i]; a=(pan+1)*np.pi/4
    st=np.stack([x*np.cos(a),x*np.sin(a)],1)*g; dry[i:i+len(x)]+=st; wet[i:i+len(x)]+=st*rev
def filt(x,f,k): return sosfilt(butter(2,f,k,fs=SR,output='sos'),x)
def fin(x,ms=6):
    n=int(ms*SR/1000); x[-n:]*=np.linspace(1,0,n); return x
def marimba(m,d=.7):
    t=T(d); f=hz(m); return fin((np.sin(2*np.pi*f*t)*np.exp(-t*6)+.35*np.sin(2*np.pi*3.93*f*t)*np.exp(-t*18)+.12*np.sin(2*np.pi*9.2*f*t)*np.exp(-t*45))*np.minimum(1,t/.002))
def basse(m,d):
    t=T(d); f=hz(m); x=sum(np.sin(2*np.pi*f*k*t)/k*np.exp(-t*k*1.4) for k in range(1,7)); return fin(np.tanh(x*1.1)*np.minimum(1,t/.006)*np.minimum(1,(d-t)/.05))
def nappe(ms,d):
    t=T(d); o=np.zeros(len(t))
    for m in ms:
        for c in(-.07,0,.08): o+=sum(np.sin(2*np.pi*hz(m+c)*k*t+rng.random()*6)/k**1.6 for k in range(1,6))
    return o/len(ms)/4*np.minimum(1,t/.12)*np.minimum(1,(d-t)/.15)
def kick():
    t=T(.38); return fin(np.sin(2*np.pi*(48*t+ 110/28*(1-np.exp(-28*t))))*np.exp(-t*9)+.2*rng.standard_normal(len(t))*np.exp(-t*300))
def clap():
    t=T(.25); n=filt(rng.standard_normal(len(t)),[900,5000],'band'); e=sum(np.where(t>=a,np.exp(-(t-a)*(60 if a<.02 else 22)),0) for a in(0,.011,.022)); return fin(n*e)
def shaker(a=70):
    t=T(.07); return fin(filt(rng.standard_normal(len(t)),7000,'high')*np.exp(-t*a))
def pop(f0,f1,d=.09):
    t=T(d); f=f0*(f1/f0)**(t/d); return fin(np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*22))
def souffle(d,a=300,b=5000):                      # balayage : trois bandes qui se relaient
    t=T(d); k=t/d; n=rng.standard_normal(len(t)); o=0
    for i,f in enumerate(np.geomspace(a,b,7)): o=o+filt(n,[f*.75,f*1.33],'band')*np.exp(-((k*6-i)/1.1)**2)
    return fin(o*np.sin(np.pi*np.minimum(1,k*1.02))**.7,20)
def boum():
    t=T(1.1); return fin(np.sin(2*np.pi*(38*t+90/9*(1-np.exp(-9*t))))*np.exp(-t*3.6)+.25*filt(rng.standard_normal(len(t)),900,'low')*np.exp(-t*8))
# ── le recul : chaque niveau ajoute une couche
DEP=[2.5,4.375,6.25,8.125,10.0]
fr=[.12+i*.06+(.07 if i>11 else 0)+(.06 if i>14 else 0) for i in range(21)]
def touche(): t=T(.05); return fin(filt(rng.standard_normal(len(t)),[1400,6500],'band')*np.exp(-t*120)+.5*np.sin(2*np.pi*190*t)*np.exp(-t*90))
for i,t in enumerate(fr): put(touche(),t,.34*(1.3 if i in(12,15) else 1),rng.uniform(-.3,.3),.12)
put(pop(420,900,.12),1.62,.4,.3,.2); put(marimba(86),1.62,.22,.3,.4)
for k,m in enumerate([74,78,81]): put(marimba(m+12),1.98+k*.07,.25,-.3,.45)
put(nappe([50,57,62],2.6),0,.10,0,.4)
ACC=[(50,[62,66,69,74]),(47,[62,66,71,74]),(55,[62,67,71,74]),(57,[61,64,69,76]),(50,[62,66,69,74])]
for s,t0 in enumerate(DEP):                         # 3 temps par niveau, le dernier tient jusqu'à la fin
    b,a=ACC[s]; d=3*B if s<4 else 2*B
    put(nappe(a,d+.15),t0,.10+.02*s,0,.4)
    if s<4:
        for q in range(6): put(marimba(a[[0,2,3,1,2,3][q]]+12),t0+q*B/2,.17,-.4+.16*q,.35)
        for q in range(12): put(shaker(55 if q%4==2 else 95),t0+q*B/4,.05+.025*s,.3 if q%2 else -.3,.05)
        if s>=1:
            for p,l in((0,1.4),(1.5,.45),(2,.9)): put(basse(b-12,l*B),t0+p*B,.3,0,.03)
        if s>=1:
            for q in range(3):
                put(kick(),t0+q*B,.4+.08*s,0,.02); i=int((t0+q*B)*SR); n=int(.24*SR); duck[i:i+n]=np.minimum(duck[i:i+n],.6+.4*np.linspace(0,1,n))
        if s>=2:
            for q in(1,): put(clap(),t0+q*B,.3,.05,.3)
        if s==2: 
            for k,m in enumerate([86,90,93]): put(marimba(m,1.1),t0+1.0+k*.12,.12,.5,.6)     # cloches de la ville
    else:                                            # la montée vers le titre
        for q in range(10): put(clap(),t0+q*B/5,.05+.028*q,0,.2)
        put(souffle(1.3,250,7000),t0-.06,.55,0,.25)
for i,t0 in enumerate(DEP[:4]): put(souffle(1.0,5200,260),t0-.05,.55,0,.25); put(boum(),t0+.52,.26+.05*i,0,.2)
# ambiances
def amb(t0,d,x,g,pan=0):
    n=len(x); e=np.minimum(1,np.arange(n)/SR/.4)*np.minimum(1,(n-np.arange(n))/SR/.5); put(x*e,t0,g,pan,.1)
t=T(2.4); amb(4.7,2.4,filt(rng.standard_normal(len(t)),[300,1500],'band')*(1+.4*np.sin(2*np.pi*2.3*t)),.05)
t=T(2.4); amb(6.7,2.4,filt(rng.standard_normal(len(t)),700,'low')*(1+.5*np.sin(2*np.pi*.8*t)),.13)
for i in range(22): put(pop(700+60*i,1100+60*i,.05),5.2+.05*i,.06,rng.uniform(-.7,.7),.4)        # fenêtres
for i in range(24): put(marimba(86+[0,4,7,11,12][i%5],.5),9.02+i*.03,.06,rng.uniform(-.8,.8),.6)  # liaisons
# ── « Je suis Opus 5.6 »
T0=11.25
put(boum(),T0,.6,0,.25); put(kick(),T0,.8,0,.1)
for q,(b,a) in enumerate([(50,[62,66,69,74]),(55,[62,67,71,74]),(50,[62,66,69,78])]):
    t0=T0+q*2*B; dd=2*B+.1 if q<2 else 1.25
    put(nappe(a+[a[0]-12],dd),t0,.2,0,.4); put(basse(b-12,.95*B),t0,.34); 
    if q<2: put(basse(b,.4*B),t0+1.5*B,.26)
    for e in range(8 if q<2 else 1): put(marimba(a[[0,2,3,1,3,2,3,1][e]]+12),t0+e*B/4,.17,-.35+.1*e,.35)
    if q<2:
        for h in(0,1): put(kick(),t0+h*B,.6,0,.02); put(shaker(50),t0+h*B+B/2,.16,.3)
        put(clap(),t0+B,.34,.05,.3)
for k,m in enumerate([81,86,90]): put(marimba(m,1.4),12.5+k*.08,.3,-.2+.2*k,.5)
put(kick(),T0+4*B,.7); put(boum(),T0+4*B,.3,0,.3); put(marimba(98,1.2),T0+4*B,.14,.3,.7)
t=T(1.8); ir=rng.standard_normal((len(t),2))*np.exp(-t*3.4)[:,None]; ir=np.stack([filt(ir[:,c],[250,6500],'band') for c in(0,1)],1); ir/=np.sqrt((ir**2).sum(0))
rev=np.stack([fftconvolve(wet[:,c],ir[:,c])[:len(dry)] for c in(0,1)],1)
x=((dry*.95+rev*.9)*np.sqrt(duck)[:,None])[:N]
x=np.stack([filt(x[:,c],28,'high') for c in(0,1)],1); x[-int(.35*SR):]*=np.linspace(1,0,int(.35*SR))[:,None]**1.5
x=np.tanh(x/np.abs(x).max()*1.7); x*=.84/np.abs(x).max(); wavfile.write('son.wav',SR,(x*32767).astype(np.int16))
