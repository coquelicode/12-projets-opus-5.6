# Son synthétisé du crocodile (20 s), calé sur l'image. python3 son.py -> son.wav
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SR=48000; D=20; N=D*SR; rng=np.random.default_rng(11)
dry=np.zeros((N+3*SR,2)); wet=np.zeros_like(dry)
T=lambda d:np.arange(int(d*SR))/SR
def filt(x,f,k,o=2): return sosfilt(butter(o,f,k,fs=SR,output='sos'),x)
def put(x,t,g=1,pan=0,rev=.2):
    i=int(t*SR); x=x[:len(dry)-i]; a=(pan+1)*np.pi/4; st=np.stack([x*np.cos(a),x*np.sin(a)],1)*g; dry[i:i+len(x)]+=st; wet[i:i+len(x)]+=st*rev
def env(d,a,r): t=T(d); return np.minimum(1,t/a)*np.minimum(1,(d-t)/r)
nz=lambda d:rng.standard_normal(int(d*SR))
hz=lambda m:440*2**((m-69)/12)
def lent(d,f): k=rng.random(int(d*f)+4); return np.interp(T(d),np.arange(len(k))/f,k)
# marais : air, insectes, grenouilles, gouttes
put(filt(nz(20),[120,700],'band')*(.5+lent(20,.7))*env(20,1,1.2),0,.045,-.3); put(filt(nz(20),[120,700],'band')*(.5+lent(20,.7))*env(20,1,1.2),0,.045,.3)
for f,p,g in((4300,-.6,.012),(5100,.6,.010),(3650,.1,.007)): t=T(20); put(np.sin(2*np.pi*f*t)*(np.sin(2*np.pi*17*t+f)>.1)*(np.sin(2*np.pi*.31*t+f)>-.3)*env(20,1.5,1.5),0,g,p,.5)
def grenouille(f=150,n=7):
    x=np.zeros(int(.6*SR)); 
    for i in range(n): p=T(.05); q=int(i*.062*SR); x[q:q+len(p)]+=np.sin(2*np.pi*f*(1+.15*i/n)*p)*np.exp(-p*60)*(1+.6*np.sin(2*np.pi*f*3.1*p))
    return x
for t0,f,p in((.7,170,-.8),(3.9,140,.8),(6.2,185,-.7),(12.6,150,.6),(14.1,175,-.8),(16.0,140,.7),(17.8,165,-.5)): put(grenouille(f),t0,.07,p,.9)
def goutte(f): t=T(.12); ff=f*(1+1.1*t/.12); return np.sin(2*np.pi*np.cumsum(ff)/SR)*np.exp(-t*38)
for t0 in np.sort(rng.uniform(.4,19,26)): put(goutte(rng.uniform(500,1300)),t0,rng.uniform(.03,.09),rng.uniform(-.8,.8),.8)
def oiseau(f): 
    t=T(.35); ff=f*(1+.18*np.sin(2*np.pi*9*t)*np.exp(-t*4)); return np.sin(2*np.pi*np.cumsum(ff)/SR)*np.sin(np.pi*t/.35)**2
for t0,f,p in((12.3,2100,.7),(13.0,2500,-.7),(15.1,1900,.5),(15.5,2300,.5),(17.1,2600,-.6),(18.2,2000,.6)): put(oiseau(f),t0,.035,p,1.2)
# paupière : peau humide ; membrane : glissement
def humide(d,lo,hi): return filt(nz(d),[lo,hi],'band')*np.sin(np.pi*T(d)/d)**1.5*(.4+lent(d,55))
put(humide(.95,300,2600),.6,.22,0,.1); put(goutte(420),1.5,.15,0,.3); put(humide(.30,700,4200),2.74,.20,.1,.15); put(humide(.42,600,3500),3.12,.13,-.1,.15); put(humide(.14,400,3000),4.93,.22,0,.1); put(humide(.22,400,3000),5.14,.14,0,.1)
# respiration : un souffle lourd par les naseaux
for t0,d,g in((1.7,1.3,.10),(5.9,1.5,.20),(12.9,1.7,.10)): put(filt(nz(d),[160,900],'band')*np.sin(np.pi*T(d)/d)**1.3*(.6+.6*lent(d,24)),t0,g,.1,.3)
# grondement : impulsions glottiques irrégulières (22-34 Hz) dans un long conduit, comme un vrai crocodilien
def grogne(d,f0,f1,rude=1.):
    n=int(d*SR); x=np.zeros(n+SR); p=0.
    while p<d:
        u=p/d; f=f0+(f1-f0)*np.sin(np.pi*u)**.7; i=int(p*SR); k=T(.045); x[i:i+len(k)]+=(np.exp(-k*170)-np.exp(-k*900))*rng.uniform(.7,1.15); p+=1/f*rng.uniform(.93,1.08)
    x=x[:n]; b=filt(nz(d),[90,1500],'band')*np.clip(filt(np.abs(x),60,'low')*9,0,1.2)*.22*rude
    y=sum(filt(x+b*.5,[c*.82,c*1.2],'band')*g for c,g in((62,1.0),(118,1.25),(235,.8),(410,.42),(760,.18),(1500,.06)))
    y=np.tanh(y/np.abs(y).max()*2.6); return y*np.minimum(1,T(d)/.35)*np.minimum(1,(d-T(d))/.12)
put(grogne(2.35,21,34),7.72,.62,0,.35); put(grogne(2.2,14,17,.4),7.8,.35,0,.2)
put(filt(nz(1.5),[400,3200],'band')*np.linspace(0,1,int(1.5*SR))**2.2*(.7+.5*lent(1.5,40)),8.58,.10,0,.2)        # souffle qui monte
# claquement des mâchoires, silence, gerbe
t=T(.30); clac=np.sin(2*np.pi*(95*t+2.2*(1-np.exp(-55*t))))*np.exp(-t*24)+.9*filt(nz(.30),[900,7000],'band')*np.exp(-t*120)+.6*np.sin(2*np.pi*640*t)*np.exp(-t*85)+.4*np.sin(2*np.pi*1130*t)*np.exp(-t*110)
put(clac,10.085,1.25,0,.45); put(np.sin(2*np.pi*(34*T(1.1)+4.5*(1-np.exp(-10*T(1.1)))))*np.exp(-T(1.1)*4),10.085,.75,0,.2)
d=1.5; s=T(d); put(filt(nz(d),[500,6500],'band')*np.exp(-s*3.4)*np.minimum(1,s/.03)*(.5+.8*lent(d,60)),10.11,.40,.2,.5); put(filt(nz(2.2),[140,1100],'band')*np.exp(-T(2.2)*2.3)*np.minimum(1,T(2.2)/.04)*(.6+.7*lent(2.2,18)),10.11,.50,-.1,.4)
for i in range(46): put(goutte(rng.uniform(600,1700)),10.35+rng.exponential(.45),rng.uniform(.05,.13),rng.uniform(-.7,.7),.5)
put(grogne(1.9,13,15,.4),16.9,.26,-.4,.8)
# musique : bourdon, puis le lever du jour quand la caméra recule
def corde(m,d,a,rl,b=1.):
    t=T(d); o=0
    for c in(-.09,-.03,.04,.10): f=hz(m+c)*(1+.0025*np.sin(2*np.pi*(4.6+c*6)*t+c*30)); p=2*np.pi*np.cumsum(f)/SR; o=o+sum(np.sin(k*p+rng.random()*6)/k**1.55 for k in range(1,9))
    return filt(o,1500*b+300,'low')*env(d,a,rl)/5
put(corde(26,10,3,.25,.3),.2,.22,0,.3); put(corde(33,6,3,.25,.3),4.1,.13,.2,.4)
for m,t0,g in((45,6.4,.05),(46,7.6,.06),(51,8.6,.07)): put(corde(m,10.05-t0,1.2,.03,.5),t0,g,rng.uniform(-.5,.5),.5)      # tension
for t0 in(8.2,8.65,9.05,9.4,9.68,9.9): t=T(.35); put(np.sin(2*np.pi*(44*t+1.4*(1-np.exp(-30*t))))*np.exp(-t*13),t0,.55,0,.15)   # cœur qui accélère
for(ms,t0,d) in(((38,50,57,62),11.5,3.2),((34,46,58,65),14.2,2.7),((41,53,60,69),16.4,2.2),((38,50,57,66,74),18.0,2.0)):
    for i,m in enumerate(ms): put(corde(m,d+.5,.9,.9,1.1),t0,.115,-.5+i*.3,.6)
for t0,m,d in((12.4,69,1.8),(14.2,74,1.2),(15.3,72,1.1),(16.4,77,1.6),(18.0,78,1.9)): t=T(d); f=hz(m)*(1+.006*np.sin(2*np.pi*5.2*t)*np.minimum(1,t/.5)); p=2*np.pi*np.cumsum(f)/SR; put((np.sin(p)+.28*np.sin(2*p)+.10*np.sin(3*p)+.05*filt(nz(d),[1500,5000],'band'))*env(d,.18,.5),t0,.085,.15,.9)
for t0,g in((16.35,.35),(18.0,.5)): t=T(1.5); put(np.sin(2*np.pi*(40*t+2*(1-np.exp(-20*t))))*np.exp(-t*3),t0,g,0,.4)
t=T(2.8); ir=rng.standard_normal((len(t),2))*np.exp(-t*2.4)[:,None]; ir=np.stack([filt(ir[:,c],[180,5000],'band') for c in(0,1)],1); ir/=np.sqrt((ir**2).sum(0))
rev=np.stack([fftconvolve(wet[:,c],ir[:,c])[:len(dry)] for c in(0,1)],1); x=(dry+rev*.9)[:N]
x=np.stack([filt(x[:,c],28,'high') for c in(0,1)],1); x[-int(.7*SR):]*=np.linspace(1,0,int(.7*SR))[:,None]
x=np.tanh(x/np.abs(x).max()*2.6); x*=.82/np.abs(x).max(); wavfile.write('son.wav',SR,(x*32767).astype(np.int16))
print([(a,round(20*np.log10(np.sqrt((x[int(a*SR):int((a+1)*SR)]**2).mean())+1e-9),1)) for a in range(20)])
