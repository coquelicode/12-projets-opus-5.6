"""Textures tuilables : calcaire lutetien taille (alb+cavite, normale+hauteur) et pavement. usage: stone.py pierre|sol|metal"""
import numpy as np, sys, math
from PIL import Image
from numba import njit
from scipy import ndimage as nd
rng=np.random.default_rng(12)
def spec(n,beta,lo=1,hi=1e9,ax=1.,ay=1.,seed=0):
    r=np.random.default_rng(seed); fx=np.fft.rfftfreq(n)*n*ax; fy=np.fft.fftfreq(n)[:,None]*n*ay; k=np.sqrt(fx*fx+fy*fy); k[0,0]=1
    a=k**(-beta/2)*(k>=lo)*np.exp(-(k/hi)**2); a[0,0]=0
    g=np.fft.irfft2(np.fft.rfft2(r.normal(size=(n,n)).astype(np.float32))*a,s=(n,n)); return (g/g.std()).astype(np.float32)
@njit(cache=True)
def pits(h,x,y,rx,ry,a,d,p):
    n=h.shape[0]
    for i in range(len(x)):
        R=int(max(rx[i],ry[i])*1.6)+2; c,s=math.cos(a[i]),math.sin(a[i])
        for v in range(-R,R+1):
            for u in range(-R,R+1):
                q=(u*c+v*s)/rx[i]; w=(-u*s+v*c)/ry[i]; t=q*q+w*w
                if t<2.5:
                    k=math.exp(-t**p*1.4)*d[i]; X=(int(x[i])+u)%n; Y=(int(y[i])+v)%n
                    if d[i]<0: h[Y,X]=min(h[Y,X],k)
                    else: h[Y,X]=max(h[Y,X],k)
@njit(cache=True)
def strokes(h,x,y,L,w,a,d,b):
    n=h.shape[0]
    for i in range(len(x)):
        R=int(L[i]*.6)+4; c,s=math.cos(a[i]),math.sin(a[i])
        for v in range(-R,R+1):
            for u in range(-R,R+1):
                q=(u*c+v*s)/(L[i]*.5); 
                if q<-1 or q>1: continue
                z=(-u*s+v*c)+b[i]*q*q*w[i]; f=z/w[i]
                if f<-1.6 or f>1.6: continue
                e=(1-q*q)**.6; k=(-math.exp(-f*f*3) + .35*math.exp(-(f-1.05)**2*7))*e*d[i]; h[(int(y[i])+v)%n,(int(x[i])+u)%n]+=k
@njit(cache=True)
def facets(h,x,y,L,w,a,d):
    """coup de ciseau = facette plane inclinee, bord franc (composition par minimum)"""
    n=h.shape[0]
    for i in range(len(x)):
        R=int(L[i]*.5+w[i])+2; c,s=math.cos(a[i]),math.sin(a[i])
        for v in range(-R,R+1):
            for u in range(-R,R+1):
                q=(u*c+v*s)/(L[i]*.5); f=(-u*s+v*c)/w[i]
                if q<-1 or q>1 or f<-1 or f>1: continue
                e=min(1.,(1-abs(q))*4.); z=-d[i]*(.5+.5*f)*e*(1.-.25*q)
                X=(int(x[i])+u)%n; Y=(int(y[i])+v)%n
                if z<h[Y,X]: h[Y,X]=z
def normal(h,mm):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*mm); gy=(np.roll(h,-1,0)-np.roll(h,1,0))/(2*mm); l=1/np.sqrt(gx*gx+gy*gy+1); return -gx*l,-gy*l
def save(a,name): a=np.clip(a,0,1)*255; Image.fromarray((a+rng.random(a.shape)).clip(0,255).astype(np.uint8)).save(f'assets/{name}.png',compress_level=1)
def pierre():
    n=4096; mm=2000/n   # 2 m, 0.49 mm/px ; hauteurs en mm
    big=spec(n,3.2,1,60,seed=1); mid=spec(n,2.4,6,400,seed=2); fine=spec(n,.9,160,1900,seed=3)
    zone=np.clip(.5+.5*spec(n,3.6,2,24,seed=4),0,1)
    tool=np.zeros((n,n),np.float32); m=42000; x,y=rng.uniform(0,n,m),rng.uniform(0,n,m); dirn=.80+.22*spec(n,4,1,7,seed=5)
    zt=spec(n,3.0,2,30,seed=6)[y.astype(int),x.astype(int)]; k=zt>-.55
    facets(tool,x[k],y[k],rng.uniform(34,96,m)[k],rng.uniform(4.,9.5,m)[k],dirn[y.astype(int),x.astype(int)][k]+rng.normal(0,.085,m)[k],(rng.uniform(.25,1.15,m)*np.clip(.55+.45*zt,.15,1.2))[k])
    m=5200; x,y=rng.uniform(0,n,m),rng.uniform(0,n,m)
    for j in range(5):  # bretture : cinq dents paralleles
        aa=dirn[y.astype(int),x.astype(int)]+.5; facets(tool,x-np.sin(aa)*j*6.5,y+np.cos(aa)*j*6.5,np.random.default_rng(50).uniform(30,70,m),np.full(m,2.3),aa,np.random.default_rng(51).uniform(.15,.6,m))
    tool=nd.gaussian_filter(tool,.75,mode='wrap')
    pit=np.zeros((n,n),np.float32); 
    def P(m,r0,r1,d0,d1,asp,p):
        x,y=rng.uniform(0,n,m),rng.uniform(0,n,m); r=r0*(r1/r0)**(rng.random(m)**2.2); pits(pit,x,y,r,r*rng.uniform(asp,1,m),rng.uniform(0,3.14,m),-rng.uniform(d0,d1,m)*np.sqrt(r/r0),p)
    P(60000,1.0,3.2,.15,.6,.45,1.3); P(1500,2.4,9.,.35,1.0,.30,1.7); P(2600,2,4.5,.3,.8,.16,1.8)
    # coquilles : arcs
    m=420; x,y=rng.uniform(0,n,m),rng.uniform(0,n,m); sh=np.zeros((n,n),np.float32); strokes(sh,x,y,rng.uniform(16,38,m),rng.uniform(2,3.6,m),rng.uniform(0,6.28,m),rng.uniform(.3,.8,m),rng.choice([-1,1],m)*rng.uniform(2,4.5,m))
    # fissures filiformes
    wx=spec(n,2.6,3,200,seed=21); cr=np.abs(spec(n,3.0,2,90,seed=22)+.10*wx); crack=np.exp(-(cr/.0035)**2)*(spec(n,3.4,1,10,seed=23)>.75)
    wear=np.clip(.35+.9*zone,0,1)
    crack=crack*0; h=.75*big+.17*mid+.060*fine+tool*(.35+.75*wear)*.80+pit*np.clip(spec(n,2.6,2,60,seed=41)*.55+.42,.04,1.25)+sh*.5
    cav=h-nd.gaussian_filter(h,14,mode='wrap'); cavb=h-nd.gaussian_filter(h,60,mode='wrap')
    ao=np.clip(1+.55*np.minimum(cav,0)*1.1+.18*np.minimum(cavb,0),.25,1.0)
    nx,ny=normal(h,mm)
    # couleur
    c0=np.array([.735,.640,.490]); c1=np.array([.640,.525,.370]); c2=np.array([.800,.735,.610]); c3=np.array([.47,.40,.31])
    t=np.clip(.5+.28*spec(n,2.8,2,80,seed=31),0,1)[...,None]; u=np.clip(.30*spec(n,2.2,8,300,seed=32),0,1)[...,None]
    alb=c0*(1-t)+c1*t*.55+c0*t*.45; alb=alb*(1-u)+c2*u
    bed=spec(n,2.8,2,220,ax=.35,ay=3.0,seed=33); alb*=(1+.050*bed+.030*spec(n,1.0,200,1800,seed=34)+.03*mid)[...,None]
    shell=np.clip(sh*1.2,0,1)[...,None]; alb=alb*(1-shell*.5)+c2*shell*.5
    rust=np.clip(spec(n,2.6,3,160,seed=35)-1.7,0,1)[...,None]*.5; alb=alb*(1-rust)+np.array([.58,.36,.17])*rust
    g=np.clip((1-ao)*1.5,0,1)[...,None]; alb=alb*(1-g*.50)+c3*.75*g*.50; hi=np.clip(cav*1.1,0,1)[...,None]; alb=alb*(1+.16*hi)
    grain=(rng.random((n,n)).astype(np.float32)); sp=(grain>.9965)*.35+0.; alb*=(1-nd.gaussian_filter(sp,.6,mode='wrap')*1.5)[...,None]
    save(np.concatenate([np.sqrt(np.clip(alb,0,1)),ao[...,None]],-1),'stone_a'); hh=np.clip(.55+h/6,0,1)
    save(np.stack([nx*.5+.5,ny*.5+.5,hh,np.clip(.55+.25*zone-.25*hi[...,0]+.1*mid*.2,0,1)],-1),'stone_n')
    s=np.clip((nx*.75+ny*-.35)+.62,0,1.3)[...,None]*alb/.8; Image.fromarray((np.sqrt(np.clip(s,0,1))*255).astype(np.uint8)[:1100,:1500]).save('out/stone_prev.png')
def sol():
    """pavement 2.4 m : dalles de liais creme, filets et cabochons d'ardoise, lys et chateaux incrustes, usure polie"""
    from PIL import ImageDraw
    n=4096; S=2.4; px=n/S; Y,X=np.meshgrid(np.arange(n)/px,np.arange(n)/px,indexing='ij'); mod=.60; u,v=(X/mod)%1,(Y/mod)%1; iu,iv=np.floor(X/mod).astype(int),np.floor(Y/mod).astype(int)
    du,dv=np.minimum(u,1-u),np.minimum(v,1-v); q=(du+dv)*mod  # cabochon losange aux coins
    lab=np.zeros((n,n),np.int32)             # 0 dalle creme
    fil=(np.minimum(du,dv)*mod<.040); lab[fil]=1            # bande rouge antique
    lab[q<.105]=2; lab[q<.078]=3                            # cabochon noir, coeur blanc
    c=np.maximum(abs(u-.5),abs(v-.5))*mod; d=np.hypot(u-.5,v-.5)*mod; o=(abs(u-.5)+abs(v-.5))*mod
    chk=(iu+iv)%2==0; lab[(c<.215)&(c>.200)]=2; lab[(d<.150)&chk]=4; lab[(d<.150)&(d>.138)&chk]=2; lab[(o<.205)&~chk]=5; lab[(o<.205)&(o>.188)&~chk]=2
    im=Image.new('1',(n,n)); dr=ImageDraw.Draw(im); sys.argv=['x','none']; sys.path.insert(0,'tools'); 
    polys=[]
    class R:
        def __init__(s,cx,cy,k): s.a=(cx,cy,k)
        def poly(s,q,c):
            cx,cy,k=s.a; dr.polygon([(cx+a*k,cy+b*k) for a,b in q],fill=0 if c!='or_' else 1)
        def ln(s,*a): pass
    import importlib.util as il; src=open('tools/glass.py',encoding='utf8').read().split("a=sys.argv[1]")[0]; G={}; exec(src,G)
    for i in range(4):
        for j in range(4): (G['lys'] if (i+j)%2==0 else G['castle'])(R((i+.5)*mod*px,(j+.5)*mod*px,(.108 if (i+j)%2==0 else .098)*px),'or_')
    mot=np.array(im); lab[mot&(lab==4)]=6; lab[mot&(lab==5)]=6
    e=np.zeros((n,n),bool); e|=lab!=np.roll(lab,1,0); e|=lab!=np.roll(lab,1,1)
    dd=nd.distance_transform_edt(~np.pad(e,16,mode='wrap'))[16:-16,16:-16]/px*1000 # mm
    jw=.9+.35*spec(n,2,10,200,seed=61); joint=np.clip(1-(dd/np.maximum(jw,.3))**2,0,1); chip=np.clip(1-dd/6,0,1)*np.clip(spec(n,1.6,60,600,seed=62)-1.1,0,1)
    cols=np.array([[.66,.58,.45],[.34,.10,.065],[.060,.062,.068],[.70,.66,.56],[.10,.135,.20],[.30,.085,.060],[.72,.52,.24]]); pid=lab*0
    slab=(iu*7+iv*13+lab*5+((u>.5)*17+(v>.5)*31)*(lab==0)); tint=np.random.default_rng(4).normal(0,1,(400,4)); T=tint[slab%400]
    wv=spec(n,2.4,3,300,seed=63); ve=np.exp(-(np.abs(spec(n,2.6,3,160,seed=64)+.35*wv)/.035)**2)
    alb=cols[lab]*(1+.085*T[...,:1])*(1+.02*T[...,1:4])*(1+.085*wv+.05*spec(n,1.2,80,1500,seed=65))[...,None]; vk=np.where(np.isin(lab,[2,4]),.16,-.10)*ve; alb=np.clip(alb+vk[...,None]*np.array([1,.95,.85])*np.where(np.isin(lab,[2,4]),.6,.5)[...,None],.02,.9)
    worn=np.clip(.5+.45*spec(n,3,2,40,seed=66),0,1); inl=np.isin(lab,[4,5,6,1])*np.clip(spec(n,2.0,14,500,seed=67)-.95,0,1)*.8; alb=alb*(1-inl[...,None])+np.array([.52,.45,.35])*inl[...,None]
    dirt=np.clip(spec(n,2.6,3,120,seed=68)*.5,0,1)*.22+np.exp(-dd/3.2)*.25; alb*=(1-dirt)[...,None]; alb=alb*(1-joint[...,None]*.8)+np.array([.10,.085,.065])*joint[...,None]*.8; alb=alb*(1-chip[...,None]*.7)+np.array([.32,.27,.20])*chip[...,None]*.7
    scr=np.zeros((n,n),np.float32); m=5000; x,y=rng.uniform(0,n,m),rng.uniform(0,n,m); strokes(scr,x,y,rng.uniform(40,190,m),rng.uniform(.9,1.4,m),rng.uniform(0,6.28,m),rng.uniform(.2,1,m),rng.normal(0,3,m)); pit=np.zeros((n,n),np.float32); m=16000; r=1.0*(5**(rng.random(m)**2.5)); pits(pit,rng.uniform(0,n,m),rng.uniform(0,n,m),r,r*.8,r*0,-rng.uniform(.1,.6,m),1.)
    tilt=(T[...,0]*((u%.5)-.25)+T[...,1]*((v%.5)-.25))*.9*(lab==0); h=.35*spec(n,3.2,1,30,seed=69)+.028*spec(n,1.6,30,900,seed=70)+scr*.05+pit*.28-joint*.9-chip*.7+tilt*.5-(inl*.25)
    nx,ny=normal(h,S*1000/n); rough=np.clip(.30+.16*worn+.05*wv+joint*.4+chip*.4+inl*.25+dirt*.35+np.isin(lab,[2,4])*-.05+scr*-.05,.12,.95); ao=np.clip(1-joint*.5-chip*.3+pit*.4,.2,1)
    save(np.concatenate([np.sqrt(np.clip(alb,0,1)),rough[...,None]],-1),'floor_a'); save(np.stack([nx*.5+.5,ny*.5+.5,np.clip(.6+h/6,0,1),ao],-1),'floor_n')
    Image.fromarray((np.sqrt(np.clip(alb,0,1))*255).astype(np.uint8)).resize((1200,1200),Image.LANCZOS).save('out/floor_prev.png')
{'pierre':pierre,'sol':sol}[sys.argv[1]]()
