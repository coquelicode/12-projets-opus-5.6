# Bande-son entièrement synthétisée, calée sur src/shots.js : python audio.py son.wav
import numpy as np, sys
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SR=48000; D=39.5; CUT=38.5; N=int(SR*D); R=np.random.default_rng(8); dry=np.zeros((N+SR*6,2)); wet=np.zeros_like(dry)
def f(x,lo=None,hi=None,o=2):
    if lo: x=sosfilt(butter(o,lo,'hp',fs=SR,output='sos'),x)
    if hi: x=sosfilt(butter(o,hi,'lp',fs=SR,output='sos'),x)
    return x
T=lambda d:np.arange(int(SR*d))/SR
nz=lambda d:R.standard_normal(int(SR*d))
def put(x,t,g=1,pan=0,rv=.2):
    i=int(t*SR)
    if i<0: x=x[-i:]; i=0
    x=x[:len(dry)-i]; s=np.stack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)],1)*1.41*g; dry[i:i+len(s)]+=s; wet[i:i+len(s)]+=s*rv
def lfo(t,p): return sum(a*np.sin(2*np.pi*q*t+h) for a,q,h in p)
norm=lambda x:x/(np.abs(x).max()+1e-9)
S=[0,4,7.5,12,17,23,27,32.5,36.5,CUT,D]   # débuts de plans, coupure au noir, fin
t=T(D); env=lambda k:np.interp(t,[a for a,_ in k],[b for _,b in k])
# --- mer, vent, pluie : deux prises décorrélées pour la largeur
# la mer monte avec l'histoire ; elle s'éteint à 27 s (silence) et ne revient qu'avec la bête
sea=env([(0,0),(.8,.8),(4,.85),(7.4,.80),(8.6,.34),(11.8,.34),(13,.55),(17,.95),(23,1.35),(24.7,1.55),(26.2,.9),(26.9,.5),(27.15,.07),(28.42,.05),(28.6,1.0),(32.4,.8),(33.6,.34),(36.4,.30),(37.4,.7),(D,.7)])
for p,h in ((-.75,0),(.75,2.1)):
    put(norm(f(nz(D),45,420))*(.62+lfo(t,[(.22,.19,h),(.12,.43,h*2)]))*sea,0,.50,p,.05)
    put(norm(f(nz(D),700,5200))*np.clip(.42+lfo(t,[(.3,.23,h+1),(.18,.57,h)]),0,1)**1.6*sea,0,.20,p,.1)
    put(norm(f(nz(D),5000,14000))*env([(0,0),(5,.05),(12,.35),(17,.8),(26.9,.9),(27.2,.12),(28.4,.12),(28.7,.9),(D,.8)]),0,.045,p,0)
    w=f(nz(D),300,1500); put(norm(w)*np.clip(.4+lfo(t,[(.35,.13,h),(.2,.31,h+2)]),0,1)*sea,0,.12,-p,.25)
def slap(d=1.1,b=1):
    q=T(d); return f(nz(d),250,4200)*np.minimum(1,q*60)*np.exp(-q*5.5)*.5+f(nz(d),60,350)*np.exp(-q*9)*1.6*b
def creak(d=.8):
    q=T(d); w=np.cumsum(R.uniform(90,150)*(1+.3*np.sin(2*np.pi*R.uniform(1,2.4)*q)))/SR; x=np.sign(np.sin(2*np.pi*w))*(np.sin(2*np.pi*R.uniform(22,36)*q)>.5); return norm(f(x+.2*nz(d),180,1500)*np.sin(np.pi*q/d)**.7)
def thunder(size=1,dist=.3):
    d=6.; q=T(d); crack=f(nz(d),900,9000)*np.exp(-q*16)*(1-dist)*2.2*(1+.8*np.sign(np.sin(2*np.pi*31*q))*np.exp(-q*8)); roll=f(nz(d),28,210,3)*np.exp(-q*.75)*(1+.7*lfo(q,[(1,2.3,0),(.6,5.1,1)])).clip(.1); sub=np.sin(2*np.pi*np.cumsum(30+38*np.exp(-q*5))/SR)*np.exp(-q*1.3); x=crack*.7+roll*5.5*size+sub*1.1*size; return np.tanh(x*np.minimum(1,q*400))
for a,b in ((4.3,.7),(5.4,.8),(6.6,.8),(12.6,.7),(14.1,.8),(15.3,.9),(17.6,.8),(19.5,.9),(21.8,.9),(23.2,1),(25.1,1.3),(26.2,.8),(29.4,.8),(30.9,.9),(33.4,.3),(35.4,.25)): put(slap(),a,.26*b,R.uniform(-.4,.4),.15)
for a in (4.7,6.0,7.2,10.4,12.9,14.6,16.2,18.0,20.2,22.4,23.5,24.3,25.4,27.55,31.0,33.7,35.6): put(creak(R.uniform(.5,1)),a,.085,R.uniform(-.35,.35),.35)
def oar(): q=T(.55); return norm(f(nz(.55),400,3000)*np.sin(np.pi*q/.55)**2)
for a in (1.45,3.87,6.28,8.6): put(oar(),a,.12 if a>4 else .05,.3,.1)   # il rame, puis plus jamais après le passage de l'ombre
# --- foudre : (instant, taille, distance)
for a,g,z,p in ((13.2,.4,.9,-.5),(15.9,.7,.6,-.2),(18.55,1,.10,-.1),(20.75,1,.08,.2),(23.85,.6,.5,.4),(25.95,.8,.4,.3),(30.35,.9,.15,-.1),(31.55,.55,.6,.5),(34.85,.35,.85,-.4),(37.42,.8,.2,0)): put(thunder(g,z),a+z*.35,.62*g,p,.45)
# --- l'ombre passe sous la barque : grondement sourd qu'on sent plus qu'on ne l'entend
q=T(5.2); sw=np.interp(q,[0,1.6,3.0,4.2,5.2],[0,.75,1,.6,0]); put((np.sin(2*np.pi*31*q)+.8*np.sin(2*np.pi*33.7*q+1)+.55*np.sin(2*np.pi*np.interp(q,[0,2.6,5.2],[47,56,44])*q/1.0*.98)+norm(f(nz(5.2),26,95,3))*1.5)*sw*(1+.25*np.sin(2*np.pi*6.3*q)),7.9,.30,0,.25)
# --- vague géante : enfle de 12 s jusqu'à la crête (24,6 s), puis s'éloigne vers la droite et s'éteint
q=T(15); g=np.interp(q,[0,3,6,11,12.6,13.3,14.6,15],[0,.12,.32,1.0,1.45,.75,.12,0]); put(norm(f(nz(15),24,130,3))*g,12,.85,0,.15); put(norm(f(nz(15),350,2600))*g**1.6,12,.30,.1,.2)
q=T(2.2); put(norm(f(nz(2.2),600,7000))*np.minimum(1,q*3)*np.exp(-q*1.9),24.35,.34,.2,.3)
# --- chant sous-marin de la bête : très loin sous la barque, puis dans la vague
def song(d,fs):
    q=T(d); fr=np.interp(q/d,np.linspace(0,1,len(fs)),fs); p=2*np.pi*np.cumsum(fr*(1+.012*np.sin(2*np.pi*4.6*q)))/SR; return norm(sum(np.sin(p*k)/k**1.5 for k in (1,2,3,4,5,7)))*np.sin(np.pi*q/d)**.8
put(f(song(3.0,[52,66,60,46]),None,260),9.0,.20,-.2,1.2); put(song(3.2,[62,88,80,58]),18.8,.30,-.4,1.0); put(song(2.4,[96,130,74]),21.0,.24,.4,1.0)
# --- émergence (28,46 s) : rien, puis tout
q=T(4.5); burst=np.tanh((f(nz(4.5),35,300)*np.exp(-q*1.5)*4+f(nz(4.5),500,8000)*np.minimum(1,q*9)*np.exp(-q*1.25)*.9+np.sin(2*np.pi*np.cumsum(26+45*np.exp(-q*4))/SR)*np.exp(-q*1.1)*1.5)); put(burst,28.44,.95,.2,.4)
# --- rugissement : trois gorges désaccordées, raclement chaotique, formants qui s'ouvrent avec la mâchoire
def roar(d,fs,seed=0,open_=.35,end=.8):
    q=T(d); e=np.minimum(1,q*9)*np.interp(q/d,[0,.12,end,1],[.55,1,.85,0]); jit=norm(f(nz(d),None,38,1)); base=np.interp(q/d,np.linspace(0,1,len(fs)),fs)*(1+.09*jit+.035*np.sin(2*np.pi*5.7*q)); x=0
    for k,a in ((1,1),(1.007,.8),(.498,1.1),(1.51,.45)): p=np.cumsum(base*k)/SR+R.random(); x=x+a*(2*(p%1)-1)
    fry=(.35+.65*(np.sin(2*np.pi*np.cumsum(base*.25)/SR)+.5*jit>0)); fry=f(fry,None,220,1); x=np.tanh(x*1.3)*fry+f(nz(d),250,5200)*.75*fry
    o=np.clip(q/(d*open_),0,1); close=sum(a*norm(f(x,lo,hi)) for lo,hi,a in ((45,170,1.2),(260,480,.8),(700,1100,.3))); wide=sum(a*norm(f(x,lo,hi)) for lo,hi,a in ((45,190,1.0),(420,820,1.0),(1150,1900,.62),(2500,4200,.34))); y=close*(1-o)+wide*o; return np.tanh(y*1.7)*e
put(roar(3.0,[62,112,124,98,52]),29.7,1.0,.15,.75); put(roar(3.0,[93,160,171,140,80]),29.76,.38,.45,.9); put(norm(f(roar(3.3,[40,58,60,46,30]),None,300)),29.7,.62,-.15,.5)
# --- la gueule : inspiration, puis le cri qui monte et que le noir tranche net
q=T(1.0); put(norm(f(nz(1.0),180,1500))*q**1.5*(1+.4*np.sin(2*np.pi*31*q)),36.5,.42,.2,.3)
put(roar(2.4,[70,120,150,190,200],open_=.3,end=.98)*np.interp(T(2.4),[0,1.3,2.4],[.65,1.15,1.15]),37.25,1.0,0,.45); put(norm(f(roar(2.4,[38,55,62,66]),None,260)),37.25,.6,0,.3)
# --- face à face : presque le silence, souffle et coeur
for a in (33.1,35.0): q=T(1.8); put(norm(f(nz(1.8),70,520)*(1+.5*np.sin(2*np.pi*27*q)))*np.sin(np.pi*q/1.8)**1.4,a,.42,.35,.5)
for a in np.arange(33.2,36.9,.92):
    for o,g in ((0,1),(.23,.65)): q=T(.35); put(np.sin(2*np.pi*np.cumsum(44+40*np.exp(-q*40))/SR)*np.exp(-q*13),a+o,.62*g,0,.1)
q=T(.7); put(norm(f(nz(.7),500,2600))*np.sin(np.pi*q/.7)**3,34.35,.10,.4,.4)
# --- musique : ré mineur, cordes graves, choeur d'air, cuivres au moment clé
m=lambda n:440*2**((n-69)/12)
def pad(ns,d,a=1.2,r=1.5,hi=900):
    q=T(d); x=sum(sum(2*((m(n)*2**(c/1200)*q+R.random())%1)-1 for c in (-9,-3,4,10)) for n in ns); return norm(f(x,30,hi))*np.minimum(1,q/a)*np.minimum(1,(d-q)/r).clip(0)
for ns,a,d,g,h in (([38,45,53],.2,4.6,.12,480),([34,41,50],3.9,4.4,.12,560),([26,33],8.2,4.4,.17,240),([31,43,50,53],12,5.4,.16,700),([38,45,53,57],17,3.4,.20,1100),([34,46,53,58],20,3.4,.24,1500),([31,43,50,58,62],22.9,3.6,.26,1900),([26,38,45,50,53],29.6,3.2,.28,2300),([26,38],32.6,4.2,.10,300),([27,39],34.3,2.6,.13,380),([26,32,38,44,50],36.4,3.1,.26,2200)): put(pad(ns,d,hi=h),a,g,0,.6)
def hit(): q=T(2.4); return np.tanh((np.sin(2*np.pi*np.cumsum(38+70*np.exp(-q*22))/SR)*np.exp(-q*2.2)*1.7+f(nz(2.4),120,1500)*np.exp(-q*28)))
for a,g in ((9.2,.4),(17,.45),(18.55,.8),(20.75,.75),(24.6,.6),(28.46,1),(29.75,.8),(34.5,.4),(37.42,.8)): put(hit(),a,g,0,.5)
# réverbération et mastering
L=int(SR*3.8); ir=np.stack([f(R.standard_normal(L),120,5200)*np.exp(-np.arange(L)/SR*1.7) for _ in 'ab'],1); ir/=np.sqrt((ir**2).sum(0)); mix=dry.copy()
for c in (0,1): mix[:,c]+=fftconvolve(wet[:,c],ir[:,c])[:len(mix)]*.9
mix=mix[:N]; mix=np.stack([f(mix[:,c],24) for c in (0,1)],1); mix=np.tanh(mix/np.percentile(np.abs(mix),99.7)*.95); tt=np.arange(N)/SR; mix*=np.interp(tt,[0,26.7,27.35,28.40,28.44],[1,1,.10,.06,1])[:,None] # le silence avant l'émergence
mix*=np.clip((CUT-np.arange(N)/SR)/.004,0,1)[:,None]; mix*=.89/np.abs(mix).max(); # noir et silence d'un seul coup
wavfile.write(sys.argv[1],SR,(mix*32767).astype(np.int16)); print('ok',D,'s')
