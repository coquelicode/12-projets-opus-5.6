"""Vitraux de la Sainte-Chapelle : chaque piece de verre est une etiquette, le plomb nait des frontieres.
RGB = transmittance (sqrt), A = distance au plomb (0 plomb -> 1 = 16 mm). usage: glass.py <index|head> [apercu]"""
import numpy as np, sys, math
from PIL import Image, ImageDraw
from scipy import ndimage as nd
PX=975.0; W=1024; WM=W/PX; H=6144; HM=H/PX
C=dict(bleu=(.030,.120,.72),bleu2=(.020,.075,.52),ciel=(.20,.46,.86),rouge=(.70,.018,.022),rouge2=(.50,.010,.018),vert=(.035,.40,.13),vert2=(.10,.50,.18),
 or_=(.92,.56,.055),ambre=(.86,.34,.030),pourpre=(.33,.045,.27),rose=(.80,.42,.36),blanc=(.80,.86,.74),turq=(.05,.45,.50),brun=(.38,.14,.05))
class Panel:
    def __init__(s,w,h,seed):
        s.w,s.h=w,h; s.lab=np.zeros((h,w),np.int32); s.col=[(0,0,0)]; s.paint=np.zeros((h,w),np.float32); s.heavy=np.zeros((h,w),np.int32); s.r=np.random.default_rng(seed)
    def new(s,c,var=.27):
        c=np.array(C[c] if isinstance(c,str) else c,float); k=math.exp(s.r.normal(0,var)); c=c**(1+s.r.normal(0,.09))*k
        c=c*(1+s.r.normal(0,.05,3)); s.col.append(tuple(np.clip(c,.003,.95))); return len(s.col)-1
    def fill(s,box,mask,cell,color):
        """mask dans box ; cell = entiers -> une piece par valeur ; color(cellvalue)->nom"""
        y0,y1,x0,x1=box; sub=s.lab[y0:y1,x0:x1]
        v,inv=np.unique(np.where(mask,cell,-10**9),return_inverse=True); inv=inv.reshape(mask.shape)
        ids=np.array([0 if q==-10**9 else s.new(color(int(q))) for q in v],np.int32); sub[mask]=ids[inv][mask]
    def poly(s,pts,c):
        if s.w>0:
            p=np.asarray(pts,float); x0,y0=np.floor(p.min(0)).astype(int)-1; x1,y1=np.ceil(p.max(0)).astype(int)+2
            x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,s.w),min(y1,s.h)
            if x1<=x0 or y1<=y0: return
            im=Image.new('1',(x1-x0,y1-y0)); ImageDraw.Draw(im).polygon([(a-x0,b-y0) for a,b in p],fill=1); s.lab[y0:y1,x0:x1][np.array(im)]=s.new(c)
    def stroke(s,lines,width,op=.93):
        for p in lines:
            p=np.asarray(p,float); m=width+3; x0,y0=np.floor(p.min(0)-m).astype(int); x1,y1=np.ceil(p.max(0)+m).astype(int)
            x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,s.w),min(y1,s.h)
            if x1<=x0 or y1<=y0: continue
            K=3; im=Image.new('L',((x1-x0)*K,(y1-y0)*K)); d=ImageDraw.Draw(im); q=[((a-x0)*K,(b-y0)*K) for a,b in p]
            d.line(q,fill=255,width=max(1,int(width*K)),joint='curve')
            a=np.asarray(im.resize((x1-x0,y1-y0),Image.BOX),np.float32)/255*op; v=s.paint[y0:y1,x0:x1]; np.maximum(v,a,out=v)
def arc(cx,cy,r,a0,a1,n=18,ry=None):
    t=np.linspace(a0,a1,n); return np.stack([cx+r*np.cos(t),cy+(ry or r)*np.sin(t)],1)
def noise(h,w,s,rng,ay=1.):
    g=rng.normal(size=(h,w)).astype(np.float32)
    k=max(1,int(s/5)); g=rng.normal(size=(int(h/k)+3,int(w/k)+3)).astype(np.float32); g=nd.gaussian_filter(g,(s*ay/k,s/k),mode='wrap')
    g=nd.zoom(g,k,order=1)[:h,:w] if k>1 else g[:h,:w]; return (g-g.mean())/(g.std()+1e-9)
def voronoi(X,Y,size,rng):
    x0,x1,y0,y1=X.min(),X.max(),Y.min(),Y.max(); nx=max(1,int((x1-x0)/size)+2); ny=max(1,int((y1-y0)/size)+2)
    gx,gy=np.meshgrid(np.arange(nx),np.arange(ny)); P=np.stack([x0+(gx+rng.uniform(.1,.9,gx.shape))*size-size*.5,y0+(gy+rng.uniform(.1,.9,gx.shape))*size-size*.5],-1).reshape(-1,2)
    from scipy.spatial import cKDTree
    return cKDTree(P).query(np.stack([X.ravel(),Y.ravel()],1),workers=4)[1].reshape(X.shape)
# --- motifs (repere unitaire, y vers le bas) -------------------------------------------------
class M:
    def __init__(s,p,cx,cy,k): s.p,s.cx,s.cy,s.k=p,cx,cy,k
    def T(s,q): q=np.asarray(q,float); return np.stack([s.cx+q[:,0]*s.k,s.cy+q[:,1]*s.k],1)
    def poly(s,q,c): s.p.poly(s.T(q),c)
    def ln(s,q,w=.022,op=.93): s.p.stroke([s.T(q)],w*s.k,op)
    def rect(s,x0,y0,x1,y1,c): s.poly([(x0,y0),(x1,y0),(x1,y1),(x0,y1)],c)
def lys(m,c='or_',s=1.,ox=0,oy=0,paint=True):
    f=lambda q:np.asarray(q,float)*s+np.array([ox,oy])
    m.poly(f([(0,-.95),(.13,-.70),(.24,-.42),(.20,-.12),(.09,.16),(-.09,.16),(-.20,-.12),(-.24,-.42),(-.13,-.70)]),c)
    for g in(-1,1):
        m.poly(f([(g*.12,.16),(g*.27,-.10),(g*.40,-.36),(g*.62,-.44),(g*.80,-.26),(g*.80,-.02),(g*.66,.10),(g*.60,-.02),(g*.55,-.10),(g*.45,-.02),(g*.36,.16)]),c)
        m.poly(f([(g*.09,.30),(g*.34,.30),(g*.42,.52),(g*.34,.70),(g*.22,.56),(g*.09,.52)]),c)
    m.poly(f([(-.40,.16),(.40,.16),(.40,.30),(-.40,.30)]),c); m.poly(f([(-.09,.30),(.09,.30),(.11,.62),(0,.92),(-.11,.62)]),c)
    if paint:
        m.ln(f([(0,-.80),(0,.10)]),.03*s)
        for g in(-1,1): m.ln(f([(g*.24,.10),(g*.38,-.16),(g*.56,-.28),(g*.68,-.16)]),.03*s)
def castle(m,c='or_',s=1.,ox=0,oy=0,gate='rouge'):
    f=lambda q:np.asarray(q,float)*s+np.array([ox,oy]); R=lambda a,b,d,e,k:m.poly(f([(a,b),(d,b),(d,e),(a,e)]),k)
    def tower(x0,x1,y0,y1):
        R(x0,y0,x1,y1,c); w=(x1-x0); n=3
        for i in range(n): a=x0-w*.10+i*w*1.2/n; R(a+w*.04,y0-w*.30,a+w*.32,y0+.01,c)
        for j,y in enumerate(np.arange(y0+w*.22,y1-.02,.085)):
            m.ln(f([(x0+.02,y),(x1-.02,y)]),.012*s,.72)
            for x in np.arange(x0+.05+.06*(j%2),x1-.02,.12): m.ln(f([(x,y),(x,min(y+.085,y1))]),.012*s,.72)
        m.ln(f([((x0+x1)/2,y0+w*.45),((x0+x1)/2,y0+w*.95)]),.06*s)
    tower(-.72,-.36,-.22,.78); tower(.36,.72,-.22,.78); tower(-.24,.24,-.62,.14); R(-.36,.06,.36,.78,c)
    m.poly(f(np.concatenate([[(-.19,.78)],arc(0,.42,.19,math.pi,2*math.pi,10),[(.19,.78)]])),gate); m.ln(f([(0,.30),(0,.78)]),.02*s); m.ln(f([(-.17,.55),(.17,.55)]),.02*s)
def leaf(m,x,y,a,l,w,c):
    u=np.array([math.cos(a),math.sin(a)]); v=np.array([-u[1],u[0]]); o=np.array([x,y]); q=[(0,0),(.25,.7),(.42,.55),(.55,1.),(.75,.6),(1,0),(.75,-.6),(.55,-1),(.42,-.55),(.25,-.7)]
    m.poly([o+u*p*l+v*r*w for p,r in q],c); m.ln([o+u*.1*l,o+u*.9*l],.02)
    for t in(.35,.6):
        for g in(-1,1): m.ln([o+u*t*l,o+u*(t+.2)*l+v*g*w*.5],.014)
def tree(m):
    m.poly([(-.10,.80),(-.06,.2),(-.30,-.10),(-.22,-.16),(0,.02),(.22,-.20),(.30,-.12),(.06,.2),(.10,.80)],'brun'); m.ln([(0,.75),(0,.1)],.02)
    for i,(x,y,r) in enumerate([(-.46,-.16,.25),(.46,-.20,.25),(-.24,-.52,.27),(.26,-.55,.27),(0,-.26,.22),(0,-.80,.19)]):
        m.poly([(x+(r*(1+.13*math.cos(7*t)))*math.cos(t),y+(r*(1+.13*math.cos(7*t)))*math.sin(t)) for t in np.linspace(0,2*math.pi,36,False)],['vert','vert2','turq'][i%3])
        for t in np.linspace(0,2*math.pi,7,False): m.ln([(x,y),(x+r*.72*math.cos(t),y+r*.72*math.sin(t))],.016)
    m.poly([(-.9,.80),(-.4,.70),(.1,.78),(.6,.69),(.9,.80),(.9,.98),(-.9,.98)],'vert')
def ship(m):
    for x0 in(-.95,-.35,.25):
        m.poly(np.concatenate([[(x0,.98)],[(x0+t*.7,.62+.06*math.sin(t*12+x0)) for t in np.linspace(0,1,10)],[(x0+.7,.98)]]),'turq' if x0<0 else 'vert2')
    for y in(.72,.82,.92): m.ln([(x,y+.025*math.sin(x*14)) for x in np.linspace(-.9,.9,40)],.018)
    m.poly([(-.78,.22),(-.6,.34),(.6,.34),(.80,.18),(.62,.62),(.40,.70),(-.40,.70),(-.62,.62)],'ambre'); m.ln([(-.66,.44),(.68,.44)],.02); m.ln([(-.60,.55),(.62,.55)],.02)
    for x in(-.4,-.13,.13,.4): m.poly(arc(x,.44,.075,0,2*math.pi,14),'rouge')
    m.rect(-.035,-.86,.035,.34,'brun'); m.poly([(-.50,-.58),(-.05,-.64),(-.05,.12),(-.38,.16),(-.55,-.2)],'blanc'); m.poly([(.05,-.64),(.52,-.58),(.60,-.2),(.42,.16),(.05,.12)],'blanc')
    m.poly([(-.36,-.30),(-.05,-.30),(-.05,-.16),(-.36,-.16)],'rouge'); m.poly([(.05,-.30),(.40,-.30),(.40,-.16),(.05,-.16)],'rouge'); m.poly([(.04,-.86),(.40,-.77),(.04,-.68)],'rouge')
    m.ln([(-.03,-.84),(-.74,.24)],.014); m.ln([(.03,-.84),(.76,.20)],.014)
def crown(m):
    m.poly([(-.62,.34),(.62,.34),(.62,.58),(-.62,.58)],'or_')
    for i,x in enumerate((-.62,-.21,.21)):
        m.poly([(x,.34),(x+.02,-.10),(x+.09,-.28),(x+.205,-.50 if i==1 else -.40),(x+.32,-.28),(x+.39,-.10),(x+.41,.34)],'or_'); m.poly(arc(x+.205,.02,.085,0,2*math.pi,14),['rouge','bleu','vert'][i])
        m.ln(arc(x+.205,.02,.13,0,2*math.pi,20),.016)
    for x in np.linspace(-.5,.5,6): m.poly(arc(x,.46,.05,0,2*math.pi,10),'rouge' if int(x*10)%2 else 'blanc')
    for x in(-.42,0,.42): m.poly(arc(x,-.55 if x==0 else -.46,.06,0,2*math.pi,12),'blanc')
def thorns(m):
    for i in range(12):
        a,b=i*math.pi/6,(i+1)*math.pi/6; m.poly(np.concatenate([arc(0,0,.66,a,b,6),arc(0,0,.44,b,a,6)]),'vert' if i%2 else 'vert2')
    for i in range(3): m.ln([((.55+.07*math.sin(6*t+i*2.1))*math.cos(t),(.55+.07*math.sin(6*t+i*2.1))*math.sin(t)) for t in np.linspace(0,2*math.pi,90)],.024)
    for i in range(18): t=i*math.pi/9; m.ln([(.62*math.cos(t),.62*math.sin(t)),(.80*math.cos(t+.12),.80*math.sin(t+.12))],.022)
    lys(m,'or_',.40)
def church(m):
    # chasse-reliquaire : pignons, crete, arcade
    m.rect(-.70,.02,.70,.78,'or_'); m.poly([(-.78,.02),(-.58,-.46),(.58,-.46),(.78,.02)],'rouge'); m.rect(-.60,-.54,.60,-.44,'or_')
    for x in np.linspace(-.52,.52,9): m.poly(arc(x,-.60,.045,0,6.28,10),'or_')
    for g in(-.86,.86): m.rect(g-.08,-.40,g+.08,.78,'blanc'); m.poly([(g-.11,-.40),(g,-.78),(g+.11,-.40)],'vert'); m.poly(arc(g,-.82,.045,0,6.28,10),'or_'); m.ln([(g,-.30),(g,-.05)],.04); m.ln([(g,.15),(g,.45)],.04)
    for j,y in enumerate(np.arange(-.38,.02,.085)):
        for x in np.arange(-.72+.05*(j%2),.72,.10): m.ln(arc(x,y,.05,0,math.pi,7),.012,.75)
    m.poly([(-.24,.02),(0,-.70),(.24,.02)],'or_'); m.poly(arc(0,-.22,.13,0,6.28,18),'bleu'); m.ln(arc(0,-.22,.075,0,6.28,14),.02); m.poly(arc(0,-.76,.06,0,6.28,12),'blanc')
    for x in(-.42,0,.42):
        m.poly(np.concatenate([[(x-.13,.80 if x==0 else .52)],arc(x,.24,.13,math.pi,2*math.pi,9),[(x+.13,.80 if x==0 else .52)]]),'bleu' if x else 'brun'); m.ln(arc(x,.24,.165,math.pi,2*math.pi,12),.016)
    m.rect(-.96,.78,.96,.92,'vert')
def star(m):
    for i in range(16):
        a=i*math.pi/8; r=.92 if i%2==0 else .70; m.poly([(.30*math.cos(a-.19),.30*math.sin(a-.19)),(r*math.cos(a),r*math.sin(a)),(.30*math.cos(a+.19),.30*math.sin(a+.19))],'or_' if i%2==0 else 'rouge'); m.ln([(.34*math.cos(a),.34*math.sin(a)),(.8*r*math.cos(a),.8*r*math.sin(a))],.018)
    m.poly(arc(0,0,.30,0,2*math.pi,24),'blanc'); m.ln(arc(0,0,.22,0,2*math.pi,24),.02)
    for i in range(8): a=i*math.pi/4; m.ln([(.05*math.cos(a),.05*math.sin(a)),(.18*math.cos(a),.18*math.sin(a))],.02)
def rose(m):
    for n,r0,r1,c in((8,.52,.86,('rouge','pourpre')),(8,.26,.56,('blanc','rose'))):
        for i in range(n):
            a=(i+(.5 if r0<.4 else 0))*2*math.pi/n; h=math.pi/n; m.poly([(r0*math.cos(a-h*.8),r0*math.sin(a-h*.8))]+[((r0+(r1-r0)*math.cos(t*1.45)**.6)*math.cos(a+t*h),(r0+(r1-r0)*math.cos(t*1.45)**.6)*math.sin(a+t*h)) for t in np.linspace(-1,1,12)]+[(r0*math.cos(a+h*.8),r0*math.sin(a+h*.8))],c[i%2])
            for t in(-.4,0,.4): m.ln([(r0*1.1*math.cos(a+t*h*.7),r0*1.1*math.sin(a+t*h*.7)),(r1*.86*math.cos(a+t*h),r1*.86*math.sin(a+t*h))],.016)
    m.poly(arc(0,0,.25,0,2*math.pi,20),'or_'); [m.ln(arc(.13*math.cos(a),.13*math.sin(a),.035,0,6.3,10),.016) for a in np.linspace(0,6.28,7)[:-1]]
def vine(m):
    m.ln([(.42*math.sin(y*4.2),y) for y in np.linspace(-.95,.95,50)],.05,.9)
    for i,y in enumerate(np.linspace(-.78,.78,7)):
        x=.42*math.sin(y*4.2); g=-1 if i%2 else 1; leaf(m,x,y,(0 if g>0 else math.pi)+.4*(-1)**i,.46,.19,['vert','vert2','or_','blanc'][i%4]); 
        for j,(a,b) in enumerate([(0,0),(.09,.05),(.03,.12),(.12,.14)]): m.poly(arc(x-g*(.18+a),y+b-.05,.055,0,6.28,10),'pourpre')
def chalice(m):
    m.poly([(-.42,-.36),(.42,-.36),(.36,-.04),(.16,.14),(-.16,.14),(-.36,-.04)],'or_'); m.poly(arc(0,.24,.12,0,6.28,14),'rouge'); m.poly([(-.07,.36),(.07,.36),(.15,.62),(.40,.78),(-.40,.78),(-.15,.62)],'or_'); m.poly(arc(0,-.62,.23,0,6.28,22),'blanc'); m.ln([(0,-.78),(0,-.46)],.03); m.ln([(-.13,-.64),(.13,-.64)],.03)
    m.ln([(-.38,-.24),(.38,-.24)],.02)
    for i in range(10): a=math.pi+math.pi*(i+.5)/10; m.poly([(.30*math.cos(a-.06),-.62+.30*math.sin(a-.06)),(.52*math.cos(a),-.62+.42*math.sin(a)),(.30*math.cos(a+.06),-.62+.30*math.sin(a+.06))],'or_')
def city(m):
    cs=['rose','blanc','or_','rouge','turq']
    for i,(x,w,y) in enumerate([(-.86,.30,-.10),(-.52,.26,-.46),(-.22,.42,-.24),(.24,.26,-.60),(.54,.34,-.16)]):
        m.rect(x,y,x+w,.42,cs[i]); m.poly([(x-.04,y),(x+w/2,y-.30),(x+w+.04,y)],cs[(i+3)%5]); m.ln([(x+w*.5,y+.10),(x+w*.5,y+.26)],.05)
        for yy in np.arange(y+.34,.4,.1): m.ln([(x+.03,yy),(x+w-.03,yy)],.013,.7)
    m.rect(-.94,.36,.94,.84,'ambre'); [m.rect(x,.24,x+.13,.37,'ambre') for x in np.arange(-.94,.85,.226)]; m.poly(np.concatenate([[(-.2,.84)],arc(0,.62,.2,math.pi,2*math.pi,10),[(.2,.84)]]),'brun')
    for j,y in enumerate((.48,.60,.72)): m.ln([(-.9,y),(-.24,y)],.014,.7); m.ln([(.24,y),(.9,y)],.014,.7); [m.ln([(x,y),(x,y+.12)],.014,.7) for x in np.arange(-.85+.08*(j%2),.9,.17) if abs(x)>.25]
def candles(m):
    m.poly([(-.36,.80),(.36,.80),(.10,.62),(-.10,.62)],'or_'); m.rect(-.05,-.30,.05,.64,'or_')
    for i,r in enumerate((.24,.48,.72)):
        c='or_' if i!=1 else 'ambre'; m.poly(np.concatenate([arc(0,-.28,r+.045,0,math.pi,24),arc(0,-.28,r-.045,math.pi,0,24)]),c)
    for x in(-.72,-.48,-.24,0,.24,.48,.72): m.rect(x-.05,-.46,x+.05,-.28,'blanc'); m.poly([(x-.055,-.50),(x+.02,-.74),(x+.06,-.50)],'rouge' if abs(x)>.1 else 'ambre')
SCENES=[castle,lys,tree,ship,crown,thorns,church,star,rose,vine,chalice,city,candles]
# --- composition ------------------------------------------------------------------------------
def shapes(k,x,y,hw,hh):
    """distance signee (m, <0 dedans) du medaillon k, centre 0"""
    ax,ay=abs(x),abs(y); r=min(hw,hh)
    if k==0: return np.hypot(x,y)-r
    if k==1: f=r*.56; d=r-f; return np.minimum(np.hypot(ax-d,y),np.hypot(x,ay-d))-f
    if k==2: return np.maximum((ax/hw+ay/hh-1)*hw*hh/math.hypot(hw,hh),-9)
    if k==3: R=(hw*hw+hh*hh)/(2*hw); return np.hypot(ax+(R-hw),y)-R
    if k==4: f=r*.50; d=r-f; q=np.minimum(np.hypot(ax-d,y),np.hypot(x,ay-d))-f; return np.minimum(q,(ax+ay)*.7071-r*.66)
    if k==5: yt=np.minimum(y+hh*.18,0); return np.maximum(np.maximum(ax-hw,ay-hh),np.hypot(ax+hw*.45,yt)-hw*1.45)
    if k==6:
        t=np.arctan2(y,x); n=6; a=(t+math.pi/n)%(2*math.pi/n)-math.pi/n; q=np.hypot(x,y); return np.minimum(np.hypot(q*np.cos(a)-r*.6,q*np.sin(a))-r*.4,q-r*.64)
    return np.maximum(ax-hw,ay-hh)
def field(p,box,X,Y,kind,mask,cs,s0=.092):
    """fond mosaique"""
    s=s0; a=(X+Y)/s*.7071*1.0; b=(X-Y)/s*.7071
    if kind==0:
        ia,ib=np.floor(a),np.floor(b); fa,fb=a-ia,b-ib; t=.20; kn=(fa<t)&(fb<t); st=((fa<t)|(fb<t))&~kn; base=(ia*997+ib*131+4e5).astype(np.int64)*4
        p.fill(box,mask&~st&~kn,base,lambda q:cs[0]); p.fill(box,mask&st,base+1+(fa<t),lambda q:cs[1]); p.fill(box,mask&kn,base+3,lambda q:'blanc')
        u,v=fa-.6,fb-.6; q=np.hypot(u,v); th=np.arctan2(v,u); pl=np.abs(q-.23-.07*np.cos(4*th))<.026; dot=q<.05; pp=np.where((pl|dot)&~st&~kn,.9,0)
    elif kind==1:
        s=.105; j=np.floor(Y/(s*.5)); xo=X/s+.5*(j%2); i=np.floor(xo); fx=xo-i-.5; fy=Y/(s*.5)-j; ins=(fx*fx*1.0+((1-fy)*.5)**2)<.25; jj=np.where(ins,j,j-1); ii=np.where(ins,i,np.floor(xo+.5*np.where(j%2==0,-1,1)*-1)); 
        base=(ii*811+jj*37+4e5).astype(np.int64); p.fill(box,mask,base,lambda q:cs[(q//37)%2] if q%5 else 'vert'); r=np.sqrt(fx*fx+((1-fy)*.5)**2); pp=np.where(np.abs(r-.36)<.022,.9,0)*ins
    else:
        s=.115; i,j=np.floor(X/s),np.floor(Y/s); u,v=X/s-i-.5,Y/s-j-.5; f=np.minimum(np.hypot(abs(u)-.24,v),np.hypot(u,abs(v)-.24))-.22; base=(i*613+j*29+4e5).astype(np.int64)*2
        p.fill(box,mask&(f>=0),base,lambda q:cs[0]); p.fill(box,mask&(f<0),base+1,lambda q:cs[1]); q=np.hypot(u,v); pp=np.where((np.abs(f+.09)<.022)|(q<.05),.9,0)
    y0,y1,x0,x1=box; v=p.paint[y0:y1,x0:x1]; np.maximum(v,np.where(mask,pp,0).astype(np.float32),out=v)
def pearls(p,box,mask,s,d,hw):
    """filet blanc perle : grisaille avec reserves rondes"""
    pt=.021; u=(s/pt)%1-.5; r=np.hypot(u*pt,d); pp=np.where(mask&(r>hw*.72),.95,0).astype(np.float32); y0,y1,x0,x1=box; v=p.paint[y0:y1,x0:x1]; v[mask]=pp[mask]
def ringed(p,box,X,Y,d,cx,cy,cols,scene,rng,hw,hh,s_med):
    th=np.arctan2(Y-cy,X-cx); rad=np.hypot(X-cx,Y-cy); a=.022; b=.040; seg=((th/(2*math.pi)+.5)*16).astype(np.int64)
    m=(d<0)&(d>=-a); p.fill(box,m,seg+7,lambda q:cols[0]); m=(d<-a)&(d>=-b); p.fill(box,m,(seg//2)+70,lambda q:'blanc'); pearls(p,box,m,th*rad,d+(a+b)/2,(b-a)/2)
    m=(d<-b)&(d>=-b-.018); p.fill(box,m,seg+170,lambda q:cols[2]); inn=d<-b-.018; cell=voronoi(X,Y,.112,rng); p.fill(box,inn,cell,lambda q:cols[1]); p.paint[box[0]:box[1],box[2]:box[3]][inn]=0
    # damas discret dans le fond
    y0,y1,x0,x1=box; v=p.paint[y0:y1,x0:x1]; g=.062; u,w=(X/g)%1-.5,(Y/g)%1-.5; par=np.where((np.floor(X/g)+np.floor(Y/g))%2==0,1.,-1.); rr=np.hypot(u,w); sp=np.abs(((par*np.arctan2(w,u)/(2*math.pi)-rr*3.1)%1)-.5); q=np.where(inn&(rr<.47)&(rr>.05)&(sp<.085),.62,np.where(inn&(rr<=.075),.7,0)).astype(np.float32); np.maximum(v,q,out=v)
    n0=len(p.col); q0=np.unique(p.lab[y0:y1,x0:x1][inn])
    lab0=p.lab[y0:y1,x0:x1].copy(); pt0=v.copy(); ox,oy=(cx+WM/2)*PX,cy*PX
    for i in range(10):
        a=i*math.pi/5+.31; q=M(p,ox+hw*.76*math.cos(a)*PX,oy+hh*.76*math.sin(a)*PX,.036*PX); q.poly([((1-.28*(j%2))*math.cos(j*math.pi/8),(1-.28*(j%2))*math.sin(j*math.pi/8)) for j in range(16)],['blanc','or_','ciel' if cols[1][0]=='r' else 'rouge'][i%3]); q.ln(arc(0,0,.42,0,6.28,14),.13)
    scene(M(p,ox,oy,s_med))
    out=~inn; sub=p.lab[y0:y1,x0:x1]; sub[out]=lab0[out]; v[out]=pt0[out]
    obj=(sub>=n0)&inn; bg=(~obj)&inn; v[obj]=np.where(v[obj]>.71,v[obj],np.where(pt0[obj]==v[obj],0,v[obj]))
    p.heavy[y0:y1,x0:x1][d<0]=p.r.integers(1,2**30)
def border(p,k):
    bw=.088; seg=.128; X=(np.arange(W)+.5)/PX-WM/2
    for side in(-1,1):
        for (o0,o1,c,pe) in((0,.012,'bleu2',0),(.012,bw,None,0),(bw,bw+.017,'blanc',1),(bw+.017,bw+.031,'rouge' if k%2 else 'bleu',0)):
            e=side*WM/2; xs=np.where((side*(e-X)*1>=o0)&(side*(e-X)<o1))[0]; x0,x1=xs[0],xs[-1]+1; n=int(HM/seg)
            for i in range(n):
                y0,y1=int(i*H/n),int((i+1)*H/n)
                if c is None:
                    f=(i+(side>0)+k)%2; p.lab[y0:y1,x0:x1]=p.new('rouge' if f else 'bleu'); m=M(p,(x0+x1)/2,(y0+y1)/2,.044*PX); (castle if f else lys)(m,'or_',.98 if f else 1.05,0,-.1 if f else 0)
                elif pe or i%3==0: p.lab[y0:int((i+(1 if pe else 3))*H/n),x0:x1]=p.new(c)
            if pe:
                yy=(np.arange(H)+.5)/PX; xx=X[x0:x1]; m=np.ones((H,x1-x0),bool); XX,YY=np.meshgrid(xx,yy); pearls(p,(0,H,x0,x1),m,YY,XX-xx.mean(),(o1-o0)/2)
            p.heavy[:,x0:x1]=2**30+side*7+ (0 if o1<=bw else 100)
def finish(p,seed,name,px,heavyw=.0062,thin=.0034):
    rng=np.random.default_rng(seed+99); h,w=p.h,p.w
    # main levee : deformation douce des contours
    k=px/975; dx=noise(h,w,42*k,rng)*2.6*k+noise(h,w,13*k,rng)*.75*k; dy=noise(h,w,42*k,rng)*2.6*k+noise(h,w,13*k,rng)*.75*k; yy,xx=np.mgrid[0:h,0:w]
    ix=np.clip((xx+dx).round().astype(int),0,w-1); iy=(yy+dy).round().astype(int)%h; lab=p.lab[iy,ix]; hv=p.heavy[iy,ix]; paint=p.paint[iy,ix]
    def dist(a):
        e=np.zeros((h,w),bool); q=a[:,1:]!=a[:,:-1]; e[:,1:]|=q; q=a!=np.roll(a,1,0); e|=q; return nd.distance_transform_edt(~e)/px
    d=np.minimum(dist(lab)-thin*(1+.12*noise(h,w,60*k,rng)),dist(hv)-heavyw)
    col=np.array(p.col,np.float32); red=(col[:,0]>.3)&(col[:,1]<.08); T=col[lab]
    # verre souffle : epaisseur, stries, bulles, corrosion
    ang=noise(h,w,150*k,rng); thick=1+.20*noise(h,w,70*k,rng)+.10*noise(h,w,20*k,rng); streak=noise(h,w,5*k,rng,9)+.6*noise(h,w,14*k,rng,6)
    piece=rng.random(len(col)).astype(np.float32)[lab]; sa=np.where(red[lab],.34,.12)*(.5+piece)
    T=np.exp(np.log(np.maximum(T,1e-3))*np.clip(thick,.80,1.8)[...,None])*np.exp(sa*streak)[...,None]
    pit=noise(h,w,3.2*k,rng); den=noise(h,w,90*k,rng); cor=np.clip((pit-1.55+.35*den)*1.2,0,1); T*=(1-.62*cor)[...,None]*np.array([1,.93,.82],np.float32)**cor[...,None]
    n=int(h*w/2600/k/k); bx,by=rng.integers(0,w,n),rng.integers(0,h,n); bub=np.zeros((h,w),np.float32); bub[by,bx]=rng.uniform(.4,1.4,n); bub=nd.gaussian_filter(bub,(1.7*k,1.0*k))*12*k*k; T*=(1+np.clip(bub,0,.7))[...,None]
    grime=np.exp(-np.maximum(d,0)/.0055)*(.62+.2*noise(h,w,40*k,rng))+.16*np.clip(den,0,2)
    T*=(1-np.clip(grime,0,.86))[...,None]; T*=(1-.42*np.exp(-np.maximum(d,0)/.013)*(.6+.8*piece))[...,None]*np.array([1,.97,.92],np.float32)**np.exp(-np.maximum(d,0)/.02)[...,None]; paint*=np.clip(.93+.10*pit*.5-.12*np.clip(den,0,2),.35,1); T*=(1-paint)[...,None]*np.array([1,.86,.66],np.float32)**(paint[...,None]*1.5)
    ds=nd.gaussian_filter(np.maximum(d,0),1.5*k); gy,gx=np.gradient(ds,1/px); mod=np.clip((.75*gx+.65*gy),0,1); hat=.5+.5*np.sin((xx*.8-yy*.6+4*dx)/px*2*math.pi/.0056)
    hp=np.exp(-ds/.017)*mod*np.clip(.16+.95*(hat-.30),.12,.80)*np.clip((nd.maximum_filter(ds[::4,::4],int(24*k)|1).repeat(4,0).repeat(4,1)[:h,:w]-.008)/.008,0,1); T*=(1-.85*hp)[...,None]
    T*=(d>0)[...,None]; A=np.clip(.25+d/.0215,0,1)
    im=np.concatenate([np.sqrt(np.clip(T,0,1)),A[...,None]],-1); Image.fromarray((im*255+rng.random(im.shape)-.0).clip(0,255).astype(np.uint8)).save(f'assets/{name}.png',compress_level=1)
def lancet(k):
    p=Panel(W,H,100+k); rng=p.r; X=(np.arange(W)+.5)/PX-WM/2; n=[7,7,8,6,7,6,7,8][k]; rh=HM/n; inner=WM/2-.119
    Y=(np.arange(H)+.5)/PX; XX,YY=np.meshgrid(X,Y); full=(0,H,0,W); cs=[('bleu','rouge'),('rouge','bleu2'),('bleu2','rouge'),('rouge2','bleu'),('bleu','rouge2'),('bleu','rouge'),('rouge','bleu'),('bleu2','pourpre')][k]
    field(p,full,XX,YY,[0,1,2,0,2,1,0,2][k],np.abs(XX)<inner+.01,cs); order=rng.permutation(len(SCENES))
    for i in range(n):
        cy=(i+.5)*rh; y0,y1=max(0,int((cy-rh/2)*PX)),min(H,int((cy+rh/2)*PX)); box=(y0,y1,0,W); xx,yy=XX[y0:y1],YY[y0:y1]; hw,hh=inner-.006,rh/2-.012; q=min(hw,hh)
        # ecoincons feuillages entre medaillons
        for g in(-1,1):
            m=M(p,(g*inner*.97+WM/2)*PX,(i*rh)*PX,.15*PX); m.poly(arc(0,0,.92,0,6.28,26),['vert','pourpre','or_'][(i+k)%3])
            for j in range(6): leaf(m,0,0,j*math.pi/3+.5,.86,.24,['or_','blanc','ciel'][(j+i)%3] if j%2 else 'rouge')
        d=shapes(k,xx,yy-cy,hw,hh); ground=('bleu','rouge') if cs[0][0]=='r' else ('rouge','bleu'); f=(i%3==1); cols=(ground[0],'bleu' if not f else ('rouge' if cs[0][0]=='b' else 'bleu2'),'or_' if i%2 else 'vert')
        k_s={0:1.0,1:.86,2:.70,3:.98,4:.90,5:.92,6:.92,7:1.0}[k]; ringed(p,box,xx,yy,d,0,cy,cols,SCENES[order[i%len(order)]],rng,hw,hh,(q-.05)*k_s*PX)
    border(p,k); finish(p,k,f'glass{k}',PX)
def head():
    w,h=2048,1840; px=w/4.7; p=Panel(w,h,900); rng=p.r; X,Y=np.meshgrid((np.arange(w)+.5)/px-2.35,(h-np.arange(h)-.5)/px); box=(0,h,0,w)
    field(p,box,X,Y,0,np.ones((h,w),bool),('bleu','rouge'),.17)
    def radial(cx,cy,R,n,cc):
        x,y=X-cx,Y-cy; r=np.hypot(x,y)/R; t=np.arctan2(y,x)
        for (r0,r1,m,c,o) in cc:
            s=np.floor(((t+o)/(2*math.pi)%1)*m).astype(np.int64); p.fill(box,(r>=r0)&(r<r1),s,lambda q,c=c:c[q%len(c)])
        v=p.paint; f=np.where((r<1)&(np.abs(((r*R/.05)%1)-.5)<.10)&(np.abs(np.cos(t*n*2))>.25),.8,0).astype(np.float32); np.maximum(v,f,out=v); p.heavy[r<1]=rng.integers(1,2**30)
        for i in range(n):
            a=(i+.0)*2*math.pi/n+math.pi/2; m=M(p,(cx+.60*R*math.cos(a)+2.35)*px,h-(cy+.60*R*math.sin(a))*px,R*.25*px); m.poly(arc(0,0,1.0,0,6.28,26),'or_'); m.poly(arc(0,0,.86,0,6.28,26),['rouge','bleu'][i%2]); [star,lys,rose,castle][i%4](m)
    radial(0,2.628,1.175,6,[(0,.16,1,['or_'],0),(.16,.30,12,['rouge','blanc'],0),(.30,.36,12,['vert'],0),(.36,.84,24,['bleu','bleu2','bleu'],.13),(.84,.90,36,['blanc','or_'],0),(.90,1.0,36,['rouge','rouge2'],0)])
    m=M(p,1.0*w/2,h-2.628*px,.16*px); lys(m,'blanc')
    for g in(-1,1): radial(g*1.175,1.314,.5875,4,[(0,.22,8,['or_','rouge'],0),(.22,.84,16,['rouge','bleu','rouge2','bleu'],.2),(.84,1.,20,['blanc','vert'],0)])
    finish(p,77,'glasshead',px,.010,.0052)
a=sys.argv[1]
head() if a=='head' else lancet(int(a))
