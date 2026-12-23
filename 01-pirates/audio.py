# Bande-son entierement synthetisee, calee sur les evenements de la simulation (src/timeline.js)
import numpy as np, sys
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SR=48000; D=15.0; N=int(SR*D); rs=np.random.default_rng(4); mix=np.zeros((N+SR*4,2)); wet=np.zeros_like(mix); solo=np.zeros_like(mix)
def f(x,lo=None,hi=None,o=2):
    if lo: x=sosfilt(butter(o,lo,'hp',fs=SR,output='sos'),x)
    if hi: x=sosfilt(butter(o,hi,'lp',fs=SR,output='sos'),x)
    return x
def T(d): return np.arange(int(SR*d))/SR
def put(x,t,g=1,pan=0,rv=.25,bus=None):
    i=int(t*SR); 
    if i<0: x=x[-i:]; i=0
    x=x[:len(mix)-i]; L=np.cos((pan+1)*np.pi/4)*1.41; R=np.sin((pan+1)*np.pi/4)*1.41; s=np.stack([x*L,x*R],1)*g; (mix if bus is None else bus)[i:i+len(x)]+=s; wet[i:i+len(x)]+=s*rv
def noise(d): return rs.standard_normal(int(SR*d))
def cannon(size=1,far=0):
    t=T(2.6); p=2*np.pi*np.cumsum(38/size+95*np.exp(-t*22))/SR; sub=np.sin(p)*np.exp(-t*3.6/size); crack=f(noise(2.6),900,9000)*np.exp(-t*55)*1.4; body=f(noise(2.6),45,620)*np.exp(-t*6.5)*3.2; tail=f(noise(2.6),60,260)*np.exp(-t*1.9)*2.2
    x=np.tanh((sub*1.5+crack*(1-far)+body+tail*.8)*1.5); return f(x,28,1100) if far else x
def splash():
    t=T(1.7); return f(noise(1.7),500,7000)*np.minimum(1,t*25)*np.exp(-t*3.2)*.5+f(noise(1.7),90,500)*np.exp(-t*7)
def crash(k=1):
    t=T(1.6); x=f(noise(1.6),150,3800)*np.exp(-t*9)*1.6
    for _ in range(int(26*k)):
        a=rs.uniform(0,.55)**1.4; i=int(a*SR); d=T(.09); fr=rs.uniform(320,1900); s=np.sin(2*np.pi*fr*d)*np.exp(-d*rs.uniform(45,110))+f(noise(.09),700,6000)[:len(d)]*np.exp(-d*90); x[i:i+len(s)]+=s*rs.uniform(.25,.9)*np.exp(-a*2)
    return np.tanh(x+np.sin(2*np.pi*62*t)*np.exp(-t*9)*1.6)
def explosion():
    t=T(5.5); p=2*np.pi*np.cumsum(24+70*np.exp(-t*7))/SR; sub=np.sin(p)*np.exp(-t*.85)*1.8; b=f(noise(5.5),30,480)*np.exp(-t*1.3)*4; c=f(noise(5.5),700,9000)*np.exp(-t*13)*1.6; rum=f(noise(5.5),25,140)*np.exp(-t*.6)*5; cr=f(noise(5.5),1200,6500)*(rs.random(len(t))>.9985).astype(float); cr=fftconvolve(cr,np.exp(-T(.012)*420))[:len(t)]*np.exp(-t*.7)*2.5
    return np.tanh((sub+b+c+rum*.7+cr)*1.25)
def taiko(fq=62,d=.9): t=T(d); return np.tanh((np.sin(2*np.pi*np.cumsum(fq*(1+1.1*np.exp(-t*34)))/SR)*np.exp(-t*6.5)*1.7+f(noise(d),180,2200)*np.exp(-t*48)*.8)*1.3)
def saw(fq,d,det=(-.06,0,.07)):
    t=T(d); return sum(2*((fq*2**(q/12)*t+rs.random())%1)-1 for q in det)/len(det)
def stab(notes,d,hi=1500,atk=.02,rel=3):
    t=T(d); x=sum(saw(n,d) for n in notes)/len(notes); return (f(x,None,hi*.5)*.6+f(x,None,hi)*np.exp(-t*3.5))*np.minimum(1,t/atk)*np.exp(-t*rel)
m=lambda n:440*2**((n-69)/12)
# --- ambiance : mer, vent, bois
t=T(D); sea=f(noise(D),70,900)*(.55+.3*np.sin(2*np.pi*.23*t+1)+.15*np.sin(2*np.pi*.61*t)); wind=f(noise(D),350,1300)*(.4+.35*np.sin(2*np.pi*.17*t+2)); sea2=f(noise(D),1500,6000)*(.35+.3*np.sin(2*np.pi*.31*t))
duck=np.interp(t,[0,.3,6.75,6.95,8.02,8.14,10.7,10.98,11.02,14.2,15],[0,1,1,.22,.18,1,1,.25,1,.8,0]); put(sea*duck,0,.16,-.2,.1); put(np.roll(sea,9000)*duck,0,.13,.35,.1); put(wind*duck,0,.07,0,.2); put(sea2*duck,0,.05,.1,.1)
for a in (.35,1.25,2.35,9.4,10.62): # craquements de coque
    d=T(.7); w=np.sin(2*np.pi*np.cumsum(rs.uniform(95,150)*(1+.35*np.sin(2*np.pi*rs.uniform(1,2.2)*d)))/SR); g=(np.sin(2*np.pi*rs.uniform(24,38)*d)>.55); put(f(w*g+g*noise(.7)*.25,160,1600)*np.sin(np.pi*d/.7),a,.16,rs.uniform(-.5,.5),.4)
# --- evenements (temps film)
s1=lambda T_:(T_-3.4); s2=lambda T_:3+(T_-6.5)*1.0215; s3=lambda T_:4.583+(T_-11.9)*1.0038; s5=lambda T_:8.583+(T_-28.2)*1.0526
for a in (5.0,5.55,6.3): put(cannon(1,1),s1(a)+.05,.34,.45,.6)
for a in (4.9,5.75): put(splash(),s1(a),.34,.3,.3)
for k in range(10): put(cannon(1+.05*(k==9)),s2(6.92+k*.112),.40+.045*k,-.35+.02*k,.3)
S3=[(12.12,1),(12.24,1),(12.34,0),(12.46,1),(12.62,0),(12.72,1),(12.86,1),(13.0,0)]
for a,h in S3: put(cannon(),s3(a),.40,.45,.3); put(crash(.8) if h else splash(),s3(a+.82),.42,-.45,.4)
put(cannon(1.25),6.78,.95,0,.4)
# boulet au ralenti : souffle, sifflement, coeur
d=8.14-6.95; x=T(d); wh=f(noise(d),260,1500)*(.25+.75*(x/d)**2)*(1+.35*np.sin(2*np.pi*13*x)); put(wh,6.95,.42,0,.4,solo); put(np.sin(2*np.pi*np.cumsum(1250-520*(x/d))/SR)*(x/d)**1.5*.16,6.95,.5,.1,.5,solo)
for a in (7.12,7.34,7.72,7.94): put(f(taiko(46,.5),None,160),a,.62,0,.1,solo)
put(crash(2.2),8.13,1.0,0,.4); put(cannon(1.3),8.13,.65,0,.5)
S5=[(28.16,0),(28.27,1),(28.40,0),(28.52,0),(28.62,1),(28.80,0),(28.95,1)]
for i,(a,h) in enumerate(S5):
    put(cannon(1,1),s5(a),.42,-.6,.5); p=rs.uniform(-.4,.6); q=T(.45); put(f(noise(.45),500,3200)*np.sin(np.pi*q/.45)**3,s5(a+.6)-.38,.16,p,.2); put(crash(1.2) if h else splash()*1.2,s5(a+.6),.55,p,.35)
put(cannon(),10.583+(41.38-41.35)*1.18,.45,.4,.3)
put(explosion(),11.02,1.25,0,.55); put(explosion(),11.80,.75,.25,.6); put(explosion(),13.03,.72,.4,.6)
for a in np.sort(rs.uniform(11.9,14.3,9)): put(splash(),a,rs.uniform(.08,.2),rs.uniform(-.7,.7),.4)
for a in np.sort(rs.uniform(11.6,14.0,7)): put(crash(.6),a,rs.uniform(.06,.16),rs.uniform(-.2,.8),.5)
r=T(D-11.2); put(f(noise(D-11.2),300,2600)*(.6+.4*np.sin(2*np.pi*7*r)*np.sin(2*np.pi*4.3*r))*np.minimum(1,r)*np.exp(-r*.15),11.2,.075,.3,.2)
# --- musique : re mineur
def music(x,t,g,pan=0,rv=.5): put(x,t,g,pan,rv)
q=T(3.3); music(f(saw(m(26),3.3)+saw(m(38),3.3)*.5,None,260)*np.minimum(1,q/1.2)*np.minimum(1,(3.3-q)/.2),0,.36)
for i,n in enumerate((62,65,64,69)): q=T(1.5); music(f(saw(m(n),1.5),200,1100)*np.sin(np.pi*q/1.5),.25+i*.68,.075,(-1)**i*.35,.9)
for a,g in ((1.0,.5),(2.0,.55),(2.5,.45),(2.75,.55)): music(taiko(56),a,g*.8)
bar=[38,38,41,38,45,38,43,41]
def ostinato(a,b,g,tr=0):
    k=0; x=a
    while x<b-.05: music(stab([m(bar[k%8]+tr),m(bar[k%8]+12+tr)],.22,1900,.004,11),x,g*(1.25 if k%4==0 else .9),-.2 if k%2 else .2,.25); k+=1; x+=.125
def drums(a,b,g):
    k=0; x=a
    while x<b-.05:
        if k%8 in (0,3,6): music(taiko(58),x,g)
        elif k%2==0: music(taiko(92,.4),x,g*.35,.3)
        k+=1; x+=.125
ostinato(3.0,6.75,.34); drums(3.0,6.75,.62); ostinato(8.16,10.58,.38,3); drums(8.16,10.58,.72)
for a,nn in ((3.0,(38,50,57)),(4.58,(34,46,53,58)),(5.58,(36,48,55,60)),(8.16,(41,53,60,65)),(9.16,(43,55,62,67)),(9.91,(45,57,61,64))): music(stab([m(n) for n in nn],1.5,1700,.03,1.7),a,.55,0,.6)
q=T(1.2); music(np.sin(2*np.pi*m(86)*q+.6*np.sin(2*np.pi*5.5*q))*np.sin(np.pi*q/1.2),6.9,.035,0,1)
d=1.55; q=T(d); ri=(f(noise(d),900,8000)*.5+f(saw(m(50),d),200,3000)*.5)*(q/d)**3; ri[-int(.10*SR):]*=np.linspace(1,0,int(.10*SR)); music(ri,11.0-d,.42,0,.4)
q=T(3.9); en=np.minimum(1,q/.35)*np.minimum(1,(3.9-q)/1.3)
for i,(n,g) in enumerate(((26,1),(38,.9),(50,.7),(57,.6),(62,.55),(65,.5),(69,.45),(74,.35))): music(f(saw(m(n),3.9,(-.09,-.03,.04,.1)),None,1500)*en,11.1,.115*g,((-1)**i)*.35,.8)
for a,g in ((11.02,1.),(11.8,.8),(12.4,.5),(13.03,.85),(13.6,.45)): music(taiko(48,1.4),a,g*.9)
# --- reverberation, mastering
ir=np.stack([noise(2.8),noise(2.8)],1)*np.exp(-T(2.8)*2.3)[:,None]; ir=np.stack([f(ir[:,k],180,4200) for k in (0,1)],1); ir/=np.sqrt((ir**2).sum(0))
rv=np.stack([fftconvolve(wet[:,k],ir[:,k])[:len(mix)] for k in (0,1)],1); k=np.interp(np.arange(len(mix))/SR,[0,6.95,7.2,8.11,8.13,20],[1,1,.16,.16,1,1])[:,None]; y=(mix*k+solo+rv*.6*np.sqrt(k))[:N]
y=np.stack([f(y[:,c],34) for c in (0,1)],1); y-=.42*np.stack([sosfilt(butter(1,95,'lp',fs=SR,output='sos'),y[:,c]) for c in (0,1)],1)
e=np.sqrt(np.stack([sosfilt(butter(1,9,'lp',fs=SR,output='sos'),(y**2).mean(1))]*2,1).clip(1e-9)); th=.30; y*=np.where(e>th,(th/e)**.45,1); y=np.tanh(y*1.02)*.93
fd=int(.75*SR); y[-fd:]*=(np.linspace(1,0,fd)**1.5)[:,None]; wavfile.write(sys.argv[1] if len(sys.argv)>1 else 'son.wav',SR,(y*32000).astype(np.int16)); print('pic',abs(y).max(),'rms/s',[round(float(np.sqrt((y[i*SR:(i+1)*SR]**2).mean())),2) for i in range(15)])
