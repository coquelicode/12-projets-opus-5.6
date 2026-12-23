# Son synthétisé de l'écureuil, calé sur le jeu. python3 son.py -> son.wav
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

rng=np.random.default_rng(5)
def amb(t0,x,g,pan=0,a=.4,z=.5,rev=.1):
    n=len(x); e=np.minimum(1,np.arange(n)/SR/a)*np.minimum(1,(n-np.arange(n))/SR/z); put(x*e,t0,g,pan,rev)
def pizz(m,d=.45):
    t=T(d); f=hz(m); return fin(sum(np.sin(2*np.pi*f*k*t+k)*np.exp(-t*(7+4*k))/k**1.1 for k in range(1,8))*np.minimum(1,t/.0015))
def celesta(m,d=1.2):
    t=T(d); f=hz(m); return fin((np.sin(2*np.pi*f*t)*np.exp(-t*4)+.3*np.sin(2*np.pi*4*f*t)*np.exp(-t*9)+.1*np.sin(2*np.pi*10.1*f*t)*np.exp(-t*30))*np.minimum(1,t/.001))
def basson(m,d=.28):
    t=T(d); f=hz(m)*(1+.004*np.sin(2*np.pi*5*t)); p=2*np.pi*np.cumsum(f)/SR; x=sum(np.sin(k*p)*a for k,a in((1,.5),(2,1),(3,.8),(4,.45),(5,.25),(6,.12))); return fin(x*np.minimum(1,t/.02)*np.exp(-t*3),30)
def glisse(f0,f1,d,h=(1,.3,.1),v=0):
    t=T(d); f=f0*(f1/f0)**(t/d)*(1+v*np.sin(2*np.pi*28*t)); p=2*np.pi*np.cumsum(f)/SR; return fin(sum(a*np.sin((i+1)*p) for i,a in enumerate(h))*np.sin(np.pi*np.minimum(1,t/d))**.6)
def renifle(d=.085,f=2600):
    t=T(d); return fin(filt(rng.standard_normal(len(t)),[f*.6,f*1.5],'band')*np.sin(np.pi*t/d)**1.4)
def croque():
    t=T(.045); return fin((filt(rng.standard_normal(len(t)),[1800,7500],'band')*np.exp(-t*110)+.5*np.sin(2*np.pi*rng.uniform(420,700)*t)*np.exp(-t*130)))
# forêt
v=filt(rng.standard_normal(15*SR),[180,900],'band')*(1+.5*np.sin(2*np.pi*.13*np.arange(15*SR)/SR)); amb(0,v,.055,-.2,.6,1); amb(0,filt(rng.standard_normal(15*SR),3500,'high'),.007,.4,.6,1)
for t0,f,p in((.35,3300,-.8),(.55,3700,-.8),(2.9,2900,.8),(3.05,3500,.8),(3.2,3100,.8),(8.6,3500,-.7),(8.78,3000,-.7),(10.5,3200,.7),(10.68,3900,.7),(10.85,3400,.7)): put(glisse(f,f*1.25,.09,(1,.1)),t0,.045,p,.8)
for t0 in(.17,.32,.47,.62,.8,.95): put(renifle(),t0,.30,-.1,.12)
for t0 in(3.05,3.2,3.35): put(renifle(.07,3000),t0,.2,-.1,.12)
# musique : pizzicatos malicieux en sol, 120 à la noire ; silence complet quand il se fige (7,05 -> 8,2)
q=.5
def phrase(t0,L,g=.30):
    for b,m in L:
        for i,x in enumerate(m if isinstance(m,tuple) else(m,)): put(pizz(x),t0+b*q,g,-.25+.2*i,.28)
phrase(0,[(0,55),(.5,(67,71)),(1,50),(1.5,(66,69)),(2,55),(2.25,67),(2.5,71)])
for t0,m in((1.36,(51,57,63)),(2.06,(52,58,64))): phrase(t0,[(0,m)],.42); put(souffle(.16,900,3800),t0-.03,.35,-.5 if t0<2 else .5,.1)
phrase(2.95,[(0,(55,71)),(.5,74),(1,(50,72)),(1.5,71),(2,(55,67)),(2.5,69),(3,(50,66)),(3.5,62)])
for i in range(10): put(shaker(140),3.05+i*.14,.10,.2*(-1)**i,.05)                # le gland tourne
put(glisse(300,760,.30),4.55,.22,0,.2); put(pizz(43),4.95,.4,0,.2)
for i in range(29): put(croque(),4.98+i*.0665+rng.uniform(-.006,.006),.55*rng.uniform(.6,1),rng.uniform(-.2,.2),.08)
for i in range(16): put(pizz([67,69,71,74,72,71,69,66][i%8]+(0 if i<8 else 2),.2),5.+i*.125,.17,.2*(-1)**i,.2)
for i in range(4): put(basson([43,38,43,45][i]),5.+i*.5,.17,0,.15)
# figé
put(pop(520,1500,.10),7.05,.5,0,.35); put(renifle(.05,4200),7.6,.10,.2,.3)
for t0 in(8.02,): put(glisse(190,120,.20,(1,.6,.3)),t0,.35,0,.1)                     # gloups
for i in range(6): put(basson([50,54,50,55,50,57][i],.16),8.3+i*.2,.20,0,.12); put(croque(),8.35+i*.2,.14,0,.05)
# câlin
for i,(b,m) in enumerate([(0,71),(1,74),(2,79),(3,78),(3.5,76)]): put(celesta(m+12),9.75+b*.44,.20,-.3+.15*i,.6)
put(nappe([55,62,67,71],2.4),9.7,.16,0,.5); put(glisse(620,820,.55,(1,.35,.1),.02),10.25,.13,.1,.3)
# offrande, clin d'œil, reprise, rire
for i,m in enumerate([62,67,71,74,79]): put(pizz(m),11.95+i*.11,.26,-.3+.15*i,.3)
put(nappe([55,59,62,67],1.7),12.4,.12,0,.4); put(pop(420,900,.09),12.5,.3,0,.2)
put(celesta(91,1.5),13.42,.42,.4,.7); put(celesta(98,1.5),13.47,.25,.4,.7)
put(souffle(.24,800,5000),14.0,.6,0,.15); put(pizz(43),14.2,.5,0,.2); put(pizz(55),14.2,.4,0,.2)
for i in range(5): put(glisse(880-40*i,1220-50*i,.075,(1,.5,.25,.1),.03),14.25+i*.105,.26,.05,.25)
for m in(55,59,62,67,79): put(pizz(m,.9),14.8,.26,0,.5)
t=T(1.6); ir=rng.standard_normal((len(t),2))*np.exp(-t*4.2)[:,None]; ir=np.stack([filt(ir[:,c],[250,6500],'band') for c in(0,1)],1); ir/=np.sqrt((ir**2).sum(0))
rev=np.stack([fftconvolve(wet[:,c],ir[:,c])[:len(dry)] for c in(0,1)],1); x=(dry*.95+rev*.9)[:N]
x=np.stack([filt(x[:,c],45,'high') for c in(0,1)],1); x[-int(.12*SR):]*=np.linspace(1,0,int(.12*SR))[:,None]
x=np.tanh(x/np.abs(x).max()*2.4); x*=.80/np.abs(x).max(); wavfile.write('son.wav',SR,(x*32767).astype(np.int16))
