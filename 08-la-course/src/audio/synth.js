// Échantillons fabriqués par calcul (aucun fichier audio).
import {rng as hasard} from '../core/math.js';
export function makeBank(ctx,rng=hasard){const sr=ctx.sampleRate,TAU=Math.PI*2;
 const buf=(n,f,ch=1)=>{const b=ctx.createBuffer(ch,Math.max(1,Math.floor(n)),sr);for(let c=0;c<ch;c++)f(b.getChannelData(c),c);return b};
 const norm=(d,p=.9)=>{let m=0;for(let i=0;i<d.length;i++)m=Math.max(m,Math.abs(d[i]));if(m)for(let i=0;i<d.length;i++)d[i]*=p/m};
 // résonateur circulaire (boucle parfaite) : deux tours, on garde le second
 const reso=(src,f,q,g,out,loop=true)=>{const w=TAU*f/sr,r=Math.exp(-w/(2*q)),a1=2*r*Math.cos(w),a2=-r*r,k=(1-r*r)*g;let y1=0,y2=0;for(let p=loop?0:1;p<2;p++)for(let i=0;i<src.length;i++){const y=k*src[i]+a1*y1+a2*y2;y2=y1;y1=y;if(p)out[i]+=y}};
 const noise=(n,seed,col=0)=>{const r=rng(seed),d=new Float32Array(n);let b=0;for(let i=0;i<n;i++){const w=r()*2-1;b=col?b*col+w*(1-col):w;d[i]=b}return d};
 const S={};
 S.white=buf(sr*3,(d,c)=>{const n=noise(d.length,11+c);const x=2000;for(let i=0;i<d.length;i++)d[i]=n[i]*.6;for(let i=0;i<x;i++){const k=i/x;d[i]=d[i]*k+n[d.length-x+i]*.6*(1-k)}},2);
 S.brown=buf(sr*4,(d,c)=>{const n=noise(d.length+4000,31+c);let b=0,m=0;const t=new Float32Array(d.length+4000);for(let i=0;i<t.length;i++){b=b*.996+n[i]*.08;t[i]=b}for(let i=0;i<d.length;i++)d[i]=t[i+4000];for(let i=0;i<4000;i++){const k=i/4000;d[i]=d[i]*k+t[d.length+i-0>=t.length?t.length-1:d.length+i]*(1-k)}norm(d,.8)},2);
 // MOTEUR : quatre cylindres, explosions + résonances d'échappement, à plusieurs régimes, en charge et en retenue
 S.engRef=[900,1700,2900,4300,6000];const cyl=[1,.86,.95,.8],mk=(rpm,load)=>{const cyc=60/rpm*2,N=rpm<1500?5:9,n=Math.round(cyc*N*sr);return buf(n,d=>{const ex=new Float32Array(n),r=rng(rpm+load*7);for(let k=0;k<N*4;k++){const p=Math.floor((k+.03*(r()-.5)+(k%2?.035:0))*n/(N*4)),a=cyl[k%4]*(.92+.16*r()),L=Math.floor(sr*(load?.0021:.0034));for(let i=0;i<L;i++){const e=Math.sin(Math.PI*i/L);ex[(p+i+n)%n]+=a*e*(load?1:.7)}const nl=Math.floor(sr*(load?.009:.004));for(let i=0;i<nl;i++)ex[(p+i+n)%n]+=(r()*2-1)*a*(load?.30:.10)*Math.pow(1-i/nl,2)}
   const F=load?[[78,2.2,1],[142,3,.95],[255,3.6,.8],[430,4,.62],[760,4.5,.42],[1350,4,.26],[2300,3,.14]]:[[74,2.4,1],[128,3,.8],[235,4,.42],[395,4,.2],[900,4,.06]];for(const[f,q,g]of F)reso(ex,f,q,g*3,d);for(let i=0;i<n;i++)d[i]=Math.tanh(d[i]*(load?1.6:1.1)+.12);let m=0;for(let i=0;i<n;i++)m+=d[i]/n;for(let i=0;i<n;i++)d[i]-=m;let e=0;for(let i=0;i<n;i++)e+=d[i]*d[i];e=Math.sqrt(e/n);for(let i=0;i<n;i++)d[i]*=.2/e})};
 S.engOn=S.engRef.map(r=>mk(r,1));S.engOff=S.engRef.map(r=>mk(r,0));
 // pneus : bruit excitant des modes de gomme, légèrement instables
 S.squeal=buf(sr*2,(d,c)=>{const n=noise(d.length,71+c);for(const[f,q,g]of[[905,45,1],[1130,55,.9],[1420,50,.55],[1835,60,.5],[2270,40,.22],[2760,45,.16]])reso(n,f*(1+c*.006),q,g*8,d);norm(d,.8);for(let i=0;i<d.length;i++)d[i]=Math.tanh(d[i]*2.2)*.6},2);
 S.pave=buf(sr*1,d=>{const r=rng(5),n=d.length,ex=new Float32Array(n);for(let k=0;k<34;k++){const p=Math.floor((k+r()*.35)*n/34),a=.5+r()*.6;for(let i=0;i<260;i++)ex[(p+i)%n]+=(r()*2-1)*a*(1-i/260)}reso(ex,95,2.5,3,d);reso(ex,210,3,1.6,d);reso(ex,520,3,.5,d);norm(d,.8)});
 // cigales : craquements rapides modulés
 S.cigales=buf(sr*4,(d,c)=>{const n=d.length,r=rng(91+c),ex=noise(n,95+c);const v=[];for(let k=0;k<5;k++)v.push([3900+r()*1700,Math.round((88+r()*40)*4),Math.round(1+r()*3),r()*6,.4+r()*.6]);for(const[f,rate,sw,ph,g]of v){const o=new Float32Array(n);reso(ex,f,16,5,o);for(let i=0;i<n;i++){const t=i/n,m=Math.pow(.5+.5*Math.sin(TAU*rate*t),3),s=.55+.45*Math.sin(TAU*sw*t+ph);d[i]+=o[i]*m*s*g}}norm(d,.7)},2);
 S.vagues=buf(sr*8,(d,c)=>{const n=d.length,w=noise(n,51+c),b=noise(n,53+c,.9);for(let i=0;i<n;i++){const t=i/n,e=Math.pow(.5+.5*Math.sin(TAU*(2*t)+c*.6),2.2),e2=Math.pow(.5+.5*Math.sin(TAU*(3*t)+2+c),3);d[i]=(b[i]*1.6*(.25+e)+w[i]*.10*(e*e+.5*e2))}const x=3000;for(let i=0;i<x;i++){const k=i/x;d[i]*=k;d[n-1-i]*=k}norm(d,.7)},2);
 // cordes pincées
 const pluck=(f,dur,br,dec,seed)=>buf(sr*dur,d=>{const r=rng(seed),N=sr/f,P=Math.floor(N-.5),fr=N-.5-P,l=new Float32Array(P+2);let p=0;for(let i=0;i<=P+1;i++){const w=r()*2-1;p=p*(1-br)+w*br;l[i]=p}const pk=Math.floor(P*.13);const c=Float32Array.from(l);for(let i=pk;i<=P;i++)l[i]=c[i]-c[i-pk]*.8;let i0=0,z=0,ap=0;const M=P+1;for(let i=0;i<d.length;i++){const a=l[i0],b=l[(i0+1)%M];d[i]=a;let y=(a*.5+b*.5)*dec;const C=(1-fr)/(1+fr);const o=C*y+z-C*ap;z=y;ap=o;l[i0]=o;i0=(i0+1)%M}norm(d,.9);const n=d.length;for(let i=0;i<1200;i++)d[n-1-i]*=i/1200});
 S.mand={};for(let m=70;m<=90;m+=4)S.mand[m]=pluck(440*2**((m-69)/12),1.0,.92,.9935,m+100);
 S.near=(set,m)=>{let b=null;for(const k in set)if(!b||Math.abs(k-m)<Math.abs(b-m))b=+k;return[set[b],2**((m-b)/12)]};
 // percussions
 const env=(i,t)=>Math.exp(-i/sr/t);
 S.kick=buf(sr*.32,d=>{let ph=0;for(let i=0;i<d.length;i++){const t=i/sr;ph+=TAU*(46+120*Math.exp(-t*34))/sr;d[i]=Math.sin(ph)*env(i,.09)+(i<90?(1-i/90)*.3:0)}norm(d)});
 S.snare=buf(sr*.24,d=>{const n=noise(d.length,3);let h=0;for(let i=0;i<d.length;i++){const w=n[i]-h;h=n[i];d[i]=w*.5*env(i,.055)+Math.sin(TAU*196*i/sr)*.5*env(i,.035)}norm(d)});
 S.clap=buf(sr*.26,(d,c)=>{const n=noise(d.length,13+c),o=new Float32Array(d.length);for(const p of[0,.009,.019,.031]){const s=Math.floor(p*sr*(1+c*.13));for(let i=s;i<d.length;i++)o[i]+=n[i]*Math.exp(-(i-s)/sr/(p>.03?.05:.006))}reso(o,1250,1.6,2,d,false);reso(o,2300,2,1,d,false);norm(d)},2);
 S.tamb=buf(sr*.16,d=>{const n=noise(d.length,23),o=new Float32Array(d.length);for(let i=0;i<d.length;i++)o[i]=n[i]*env(i,.035);for(const f of[6100,7400,8900,10600])reso(o,f,18,2,d,false);norm(d)});
 S.dum=buf(sr*.3,d=>{for(let i=0;i<d.length;i++){const t=i/sr;d[i]=Math.sin(TAU*(92*t+9*(1-Math.exp(-t*40))/4))*env(i,.1)}norm(d)});
 S.tek=buf(sr*.1,d=>{const n=noise(d.length,43);for(let i=0;i<d.length;i++)d[i]=(Math.sin(TAU*840*i/sr)*.5+Math.sin(TAU*1510*i/sr)*.3+n[i]*.4)*env(i,.013);norm(d)});
 S.crash=buf(sr*1.8,(d,c)=>{const n=noise(d.length,61+c),o=new Float32Array(d.length);for(let i=0;i<d.length;i++)o[i]=n[i]*env(i,.45);for(const f of[3300,4700,6200,8100,9900])reso(o,f,3,1.2,d,false);norm(d)},2);
 // chocs
 const modes=(dur,seed,list,nb,nt)=>buf(sr*dur,d=>{const n=noise(d.length,seed),r=rng(seed);for(const[f,t,a]of list){const p=r()*6;for(let i=0;i<d.length;i++)d[i]+=Math.sin(TAU*f*i/sr+p)*a*env(i,t)}let b=0;for(let i=0;i<d.length;i++){b=b*.55+n[i]*.45;d[i]+=b*nb*env(i,nt)}norm(d)});
 S.door=modes(.45,7,[[82,.06,1],[131,.045,.8],[246,.03,.5],[640,.012,.4],[1900,.006,.25]],1.5,.014);
 S.thump=modes(.5,8,[[52,.11,1.2],[88,.08,1],[163,.04,.4]],1.2,.05);
 S.tole=modes(.7,9,[[142,.07,.8],[337,.11,.6],[512,.09,.5],[873,.08,.35],[1340,.06,.25],[2210,.04,.18]],1.6,.03);
 S.scrape=buf(sr*.45,d=>{const n=noise(d.length,17);const o=new Float32Array(d.length);for(let i=0;i<d.length;i++)o[i]=n[i]*Math.sin(Math.PI*Math.min(1,i/d.length*1.02))**.6*(.6+.4*Math.sin(i*.021)*Math.sin(i*.0047));reso(o,620,3,2,d,false);reso(o,1720,5,1.6,d,false);reso(o,3100,5,.9,d,false);norm(d)});
 S.bois=modes(.4,19,[[310,.03,1],[560,.025,.8],[980,.018,.6],[1740,.01,.4]],1.8,.02);
 S.boule=modes(.3,29,[[2150,.05,1],[3380,.035,.6],[5270,.02,.35]],.5,.004);
 S.tic=modes(.07,37,[[1800,.008,1],[3600,.004,.5]],.4,.002);
 S.bell=n=>S['b'+n]||(S['b'+n]=buf(sr*1.1,d=>{const f=440*2**((n-69)/12);for(const[k,t,a]of[[1,.42,1],[2.01,.25,.35],[3.0,.16,.3],[5.42,.07,.18],[8.9,.03,.1]])for(let i=0;i<d.length;i++)d[i]+=Math.sin(TAU*f*k*i/sr)*a*env(i,t);norm(d)}));
 for(const n of[88,92,93,95,96,100])S.bell(n);
 S.plouf=buf(sr*.9,(d,c)=>{const n=noise(d.length,47+c),o=new Float32Array(d.length);for(let i=0;i<d.length;i++)o[i]=n[i]*Math.min(1,i/600)*env(i,.2);reso(o,480,.9,2,d,false);reso(o,1500,.8,1,d,false);norm(d)},2);
 // réverbérations : ville (courte) et tunnel (longue)
 const ir=(dur,t,lp,seed)=>buf(sr*dur,(d,c)=>{const n=noise(d.length,seed+c);let b=0;for(let i=0;i<d.length;i++){const k=lp*Math.exp(-i/sr*1.2);b+=(n[i]-b)*k;d[i]=b*env(i,t)*Math.min(1,i/200)}let e=0;for(let i=0;i<d.length;i++)e+=d[i]*d[i];e=Math.sqrt(e);for(let i=0;i<d.length;i++)d[i]/=e},2);
 S.irVille=ir(.7,.13,.5,201);S.irTunnel=ir(2.2,.62,.32,211);return S}
// INSTRUMENTS DE LA MUSIQUE, entièrement calculés. Fonction autonome : elle tourne dans un Worker pendant le chargement (ou sur place pour la vidéo).
// Rend {nom:[voie gauche, voie droite?]} à la fréquence sr.
export function banqueMusique(sr){const TAU=Math.PI*2,B={},NY=sr/2;
 const alea=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
 const hz=m=>440*2**((m-69)/12),F=n=>new Float32Array(Math.round(n));
 const crete=(L,p=.9)=>{let m=0;for(const d of L)for(let i=0;i<d.length;i++){const a=Math.abs(d[i]);if(a>m)m=a}if(m){const k=p/m;for(const d of L)for(let i=0;i<d.length;i++)d[i]*=k}return L};
 const rms=(L,v,n)=>{let e=0,c=0;for(const d of L){const N=Math.min(n||d.length,d.length);for(let i=0;i<N;i++)e+=d[i]*d[i];c+=N}const k=v/Math.sqrt(e/c+1e-12);for(const d of L)for(let i=0;i<d.length;i++)d[i]*=k;return L};
 // filtre du second ordre, sur place
 const fil=(d,type,f,q=.707,g=0)=>{const w=TAU*Math.min(f,NY*.95)/sr,c=Math.cos(w),s=Math.sin(w),al=s/(2*q),A=10**(g/40);let b0,b1,b2,a0,a1,a2;
  if(type==='lp'){b1=1-c;b0=b2=b1/2;a0=1+al;a1=-2*c;a2=1-al}else if(type==='hp'){b1=-1-c;b0=b2=-b1/2;a0=1+al;a1=-2*c;a2=1-al}else if(type==='bp'){b0=al;b1=0;b2=-al;a0=1+al;a1=-2*c;a2=1-al}else{b0=1+al*A;b1=-2*c;b2=1-al*A;a0=1+al/A;a1=-2*c;a2=1-al/A}
  b0/=a0;b1/=a0;b2/=a0;a1/=a0;a2/=a0;let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<d.length;i++){const x=d[i],y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;d[i]=y}return d};
 const fin=(d,ms=8)=>{const n=Math.min(d.length,Math.round(sr*ms/1000));for(let i=0;i<n;i++)d[d.length-1-i]*=i/n;return d};
 // CORDE d'acier : impulsion de médiator, peigne d'attaque (près du chevalet), raideur, peigne et résonance du micro
 const corde=(m,dur,o,out,at=0,amp=1)=>{const f=hz(m),r=alea(o.g*7919+m*13),h=o.h,D=2*2.0769,P=sr/f-h-D,N=Math.floor(P-.4),fr=P-N,C=(1-fr)/(1+fr),dec=10**(-3/(f*o.t60)),L=F(N),n=Math.min(out.length-at,Math.round(dur*sr));
  const w=Math.max(2,sr*o.dur),e=F(N);for(let i=0;i<N;i++){e[i]=(i<w?.5-.5*Math.cos(TAU*(i+.5)/w):0)+(r()*2-1)*o.bruit*Math.exp(-i/(sr*.0009))}const pk=Math.max(1,Math.round(N*o.pos));let mo=0;for(let i=0;i<N;i++){L[i]=e[i]-(i>=pk?e[i-pk]:0)*.92;mo+=L[i]/N}for(let i=0;i<N;i++)L[i]-=mo;
  const pu=Math.max(1,Math.round(N*o.micro)),H=F(pu+1);let i0=0,x1=0,z=0,ap=0,a1=0,b1=0,a2=0,b2=0,hi=0;const A=-.35;
  for(let i=0;i<n;i++){const v=L[i0],q=v*(1-h)+x1*h;x1=v;let y=q*dec;const c1=A*y+a1-A*b1;a1=y;b1=c1;const c2=A*c1+a2-A*b2;a2=c1;b2=c2;const c3=C*c2+z-C*ap;z=c2;ap=c3;L[i0]=c3;if(++i0===N)i0=0;out[at+i]+=(v-H[hi]*.62)*amp;H[hi]=v;if(++hi===pu)hi=0}return out};
 // GUITARE : aller et retour de médiator, deux prises (son direct, l'ampli est dans la console)
 B.pas=2;for(let m=40;m<=90;m+=2)for(let c=0;c<4;c++){const re=c&1,pr=c>>1,d=corde(m,.62,{g:c+1,h:.16+.06*re,t60:m<60?1.1:.75,dur:.00016+.00005*re,bruit:.42+.12*re,pos:.15+.045*re+.015*pr,micro:.115+.02*pr},F(sr*.62));fil(d,'lp',4700,1.9);fil(d,'hp',m<56?75:140,.7);fin(d,20);for(let i=0;i<d.length;i++)d[i]*=.45+.55*Math.exp(-i/sr/.028);rms([d],.2,sr*.09);B['g'+m+'_'+c]=[d]}
 // guitare rythmique : accords grattés, déjà passés dans l'ampli
 const ampli=(d,g,b)=>{fil(d,'hp',110,.7);fil(d,'pk',900,.7,5);for(let i=0;i<d.length;i++){const x=d[i]*g+b;d[i]=x>0?1-Math.exp(-x):-(1-Math.exp(x*1.25))/1.12}fil(d,'hp',85,.8);fil(d,'pk',430,1,-4);fil(d,'pk',2700,.9,5);fil(d,'lp',5200,.8);fil(d,'lp',6800,.7);return d};
 const AC={E:[40,47,52,56,59,64],F:[41,48,53,57,60,65],Am:[45,52,57,60,64],Dm:[45,50,57,62,65]};
 for(const k in AC)for(const long of[1,0]){const L=[0,1].map(c=>{const n=long?1.9:.34,d=F(sr*n);AC[k].forEach((m,i)=>corde(m,n,{g:20+c*9+i,h:.3,t60:long?3:.32,dur:.0002,bruit:.4,pos:.12,micro:.1},d,Math.round(sr*(.004+i*(.0045+.0012*c))),.55));ampli(d,long?3.4:3.8,.12);return fin(d,30)});B[(long?'A':'a')+k]=rms(L,.17,sr*.2)}
 // étouffé grave (chuc)
 B.chuc=rms([0,1].map(c=>{const d=F(sr*.16);corde(40,.16,{g:60+c,h:.45,t60:.10,dur:.0004,bruit:.6,pos:.1,micro:.1},d,0,1);corde(47,.16,{g:63+c,h:.45,t60:.08,dur:.0004,bruit:.6,pos:.1,micro:.1},d,0,.8);return fin(ampli(d,4,.1),20)}),.2);
 // CUIVRES : onde de lèvres dont les harmoniques s'ouvrent avec le souffle, attaque par-dessous, vibrato tardif, pavillon ; trois musiciens
 const cuivre=(m,dur,o,s)=>{const L=F(sr*dur),R=F(sr*dur),r=alea(m*31+s),f=hz(m);
  for(let p=0;p<3;p++){const det=[-6,1.5,7][p]+r()*3,ret=Math.round(sr*[.0,.006,.011][p]*(1+r()*.5)),pan=[-.75,.05,.75][p],gl=Math.sqrt(.5-.5*pan),gr=Math.sqrt(.5+.5*pan),sc=o.gliss*(.8+r()*.5),vp=r()*TAU,vr=5.1+r()*.7,am=[.95,1,.9][p];let ph=r()*TAU,bz=0,at=0;const n=L.length-ret,tr=dur-o.rel;
   let rr=.5,no=.5,inc=0,ev=0,ns=0;for(let i=0;i<n;i++){if((i&15)===0){const t=i/sr;const a=1-Math.exp(-t/o.att),dc=o.sus+(1-o.sus)*Math.exp(-t/o.dec)+(o.enfle||0)*Math.min(1,t/dur),re=t>tr?Math.exp(-(t-tr)/(o.rel*.28)):1;ev=a*dc*re;const cents=det-sc*Math.exp(-t/.02)+(t>.24?Math.min(1,(t-.24)/.3)*o.vib*Math.sin(TAU*vr*t+vp):0)-(1-re)*35;inc=TAU*f*2**(cents/1200)/sr;
     const fc=o.fc*(.16+.84*Math.min(1.25,ev)**1.6)*(1+.35*Math.exp(-t/.05));rr=Math.min(.94,Math.exp(-f/fc));no=Math.sqrt(1-rr*rr)*1.5;at=.5*Math.exp(-t/.02)+.035}
    ph+=inc;if(ph>TAU)ph-=TAU;const c=Math.cos(ph),x=(rr*c-rr*rr)/(1-2*rr*c+rr*rr);ns+=((r()*2-1)-ns)*.45;const y=(x*no+ns*at*.35)*ev*am;L[i+ret]+=y*gl;R[i+ret]+=y*gr}}
  for(const d of[L,R]){fil(d,'hp',o.hp,.7);for(const[ff,q,g]of o.pav)fil(d,'pk',ff,q,g);fil(d,'lp',o.lp,.7);fin(d,12)}return[L,R]};
 const TP={fc:3000,hp:230,lp:9500,pav:[[1250,1,4],[2700,1.1,4]]},TB={fc:1700,hp:85,lp:7000,pav:[[560,1,3],[1500,1,4]]};
 const coup={att:.007,dec:.07,sus:.62,rel:.055,vib:0,gliss:75},tenu={att:.022,dec:.10,sus:.55,enfle:.5,rel:.12,vib:15,gliss:90};
 for(let m=62;m<=88;m+=2){B['t'+m]=rms(cuivre(m,.30,{...TP,...coup},1),.17,sr*.18);B['T'+m]=rms(cuivre(m,1.35,{...TP,...tenu},2),.17,sr*.8)}
 for(let m=38;m<=66;m+=2){B['b'+m]=rms(cuivre(m,.32,{...TB,...coup},3),.18,sr*.18);B['B'+m]=rms(cuivre(m,1.35,{...TB,...tenu},4),.18,sr*.8)}
 // BASSE ronflante : corde épaisse + fondamentale, poussée dans la lampe
 for(let m=26;m<=54;m+=2){const d=F(sr*1.0);corde(m,1,{g:80,h:.42,t60:2.4,dur:.0005,bruit:.35,pos:.14,micro:.12},d);rms([d],.3,sr*.2);const f=hz(m);let ph=0;for(let i=0;i<d.length;i++){const t=i/sr;ph+=TAU*f*(1+.03*Math.exp(-t/.012))/sr;const x=d[i]*1.5+Math.sin(ph)*.42*Math.exp(-t/.9)*Math.min(1,t/.004);d[i]=Math.tanh(x*2.1+.18)-.178}fil(d,'pk',120,.9,3);fil(d,'pk',900,.8,5);fil(d,'lp',2900,.8);fil(d,'hp',34,.7);B['s'+m]=rms([fin(d,25)],.24,sr*.25)}
 // BATTERIE
 const br=(n,s)=>{const r=alea(s),d=F(n);for(let i=0;i<d.length;i++)d[i]=r()*2-1;return d};
 {const d=F(sr*.42);let ph=0;const c=br(sr*.012,5);for(let i=0;i<d.length;i++){const t=i/sr;ph+=TAU*(47+150*Math.exp(-t/.018)+38*Math.exp(-t/.07))/sr;d[i]=Math.tanh(Math.sin(ph)*2.4*Math.exp(-t/.135))*.9+(i<c.length?c[i]*.45*(1-i/c.length)**2:0)}fil(d,'hp',42,.8);fil(d,'pk',95,1,3);fil(d,'pk',3200,1,8);fil(d,'pk',330,1,-4);B.kick=crete([fin(d,30)])}
 {const L=[0,1].map(c=>{const d=F(sr*.30),n=br(sr*.30,11+c);fil(n,'hp',900,.6);fil(n,'pk',2400,.7,6);let ph=0;for(let i=0;i<d.length;i++){const t=i/sr;ph+=TAU*(186+70*Math.exp(-t/.012))/sr;d[i]=Math.sin(ph)*1.0*Math.exp(-t/.062)+Math.sin(ph*1.83+.4)*.42*Math.exp(-t/.035)+n[i]*(.85*Math.exp(-t/.018)+.62*Math.exp(-t/.085));d[i]=Math.tanh(d[i]*1.9)}return fin(d,30)});B.snare=crete(L)}
 {const L=[0,1].map(c=>{const d=F(sr*.30),n=br(sr*.30,21+c),r=alea(31+c);for(let k=0;k<7;k++){const p=Math.round(sr*(k*.0055+r()*.005)),a=.6+r()*.5;for(let i=p;i<d.length;i++)d[i]+=n[(i*7+k*991)%n.length]*a*Math.exp(-(i-p)/sr/(k===6?.055:.0045))}fil(d,'bp',1500,.75);fil(d,'pk',2600,1,4);return fin(d,30)});B.clap=crete(L)}
 const metal=(dur,tau,s,hp)=>[0,1].map(c=>{const d=F(sr*dur),n=br(sr*dur,s+c),fr=[3170,4230,5410,6790,8210,9930];for(let i=0;i<d.length;i++){const t=i/sr;let x=0;for(let k=0;k<6;k++)x+=((t*fr[k]*(1+c*.004))%1<.5?1:-1);d[i]=(x*.09+n[i]*.6)*Math.exp(-t/tau)*Math.min(1,i/12)}fil(d,'hp',hp,.8);return fin(d,8)});
 B.hat=crete(metal(.07,.016,41,7200));B.ouvert=crete(metal(.32,.10,43,6200));
 B.crash=crete([0,1].map(c=>{const d=F(sr*2.1),n=br(sr*2.1,51+c),r=alea(53),P=[];for(let k=0;k<26;k++)P.push([(900+r()*9500)*(1+c*.003),r()*6,.3+r()*.8]);for(let i=0;i<d.length;i++){const t=i/sr;d[i]=n[i]*(.9*Math.exp(-t/.05)+.55*Math.exp(-t/.55))}for(const[f,ph,tau]of P){const w=TAU*f/sr,co=2*Math.cos(w);let a=Math.sin(ph),b=Math.sin(ph-w);for(let i=0;i<d.length;i++){const y=co*a-b;b=a;a=y;d[i]+=y*.055*Math.exp(-i/sr/tau)}}fil(d,'hp',480,.7);fil(d,'pk',5200,.7,3);return fin(d,60)}));
 for(const[k,f]of[['tom1',148],['tom2',108],['tom3',82]]){const d=F(sr*.42),n=br(sr*.05,61);let ph=0;for(let i=0;i<d.length;i++){const t=i/sr;ph+=TAU*f*(1+.55*Math.exp(-t/.03))/sr;d[i]=Math.tanh((Math.sin(ph)*Math.exp(-t/.13)+Math.sin(ph*1.59)*.3*Math.exp(-t/.05)+(i<n.length?n[i]*.5*Math.exp(-t/.006):0))*1.8)}B[k]=crete([fin(d,30)])}
 // DARBOUKA : modes d'une peau tendue sur un fût qui résonne
 const peau=(dur,list,nb,tn,hp)=>{const d=F(sr*dur),n=br(sr*dur,71+nb*10);for(let i=0;i<d.length;i++){const t=i/sr;let x=n[i]*nb*Math.exp(-t/tn);for(const[f,tau,a]of list)x+=Math.sin(TAU*f*(t+.0012*(1-Math.exp(-t/.02))))*a*Math.exp(-t/tau);d[i]=x}fil(d,'hp',hp,.7);return crete([fin(d,10)])};
 B.dum=peau(.34,[[98,.12,1],[172,.06,.5],[262,.03,.35],[415,.02,.2]],.35,.004,55);B.tek=peau(.16,[[395,.022,.5],[860,.028,.8],[1420,.022,.7],[2150,.014,.5],[3320,.008,.35]],.9,.006,300);B.ka=peau(.12,[[520,.014,.5],[1180,.018,.7],[1930,.012,.6],[3900,.006,.4]],.9,.004,420);
 // coup de pied dans l'ampli : les ressorts s'entrechoquent
 {const d=br(sr*.05,81);for(let i=0;i<d.length;i++)d[i]*=Math.exp(-i/sr/.006);fil(d,'bp',900,.5);B.choc=crete([d])}
 // RÉVERBÉRATION À RESSORT : ondes dispersives (les aigus arrivent après les graves), calculées dans le domaine des fréquences
 const tfr=(re,im)=>{const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}for(let l=2;l<=n;l<<=1){const a=TAU/l,wr=Math.cos(a),wi=Math.sin(a),h=l>>1;for(let i=0;i<n;i+=l){let r=1,s=0;for(let k=0;k<h;k++){const p=i+k,q=p+h,x=re[q]*r-im[q]*s,y=re[q]*s+im[q]*r;re[q]=re[p]-x;im[q]=im[p]-y;re[p]+=x;im[p]+=y;const t=r*wr-s*wi;s=r*wi+s*wr;r=t}}}};
 B.ressort=[0,1].map(c=>{const n=131072,re=new Float64Array(n),im=new Float64Array(n),df=sr/n;for(const[T,g,fc,sg]of c?[[.0393,.74,4350,1],[.0457,.70,3900,-1]]:[[.0371,.74,4250,1],[.0486,.70,4050,-1]]){let ph=0;for(let k=1;k<n/2;k++){const f=k*df;if(f>fc*.985)break;const u=f/fc,ta=T*(.82+.18/Math.sqrt(1-u*u)**1.5);ph+=TAU*ta*df;const a=g*(1-.22*u*u)*(1-.35*Math.exp(-f/160)),mg=Math.min(1,f/170)**1.5*Math.min(1,(fc*.985-f)/500);const dr=1-a*Math.cos(2*ph),di=a*Math.sin(2*ph),de=dr*dr+di*di,x=Math.cos(ph)*mg*sg,y=-Math.sin(ph)*mg*sg;const X=(x*dr+y*di)/de,Y=(y*dr-x*di)/de;re[k]+=X;im[k]+=Y;re[n-k]+=X;im[n-k]-=Y}}tfr(re,im);const m=Math.round(sr*2.3),d=F(m);let e=0;for(let i=0;i<m;i++){d[i]=re[i];e+=d[i]*d[i]}e=1/Math.sqrt(e);for(let i=0;i<m;i++)d[i]*=e;return fin(d,300)});
 // baffle (réponse courte, un peu différente à gauche et à droite) et petite pièce sèche pour la batterie et les cuivres
 B.baffle=[0,1].map(c=>{const d=F(1536),r=alea(91+c);d[0]=1;for(let k=0;k<5;k++)d[Math.round(18+k*31+r()*22)]+=(r()*2-1)*.22/(1+k*.5);fil(d,'hp',88,.9);fil(d,'pk',135,1.2,3);fil(d,'pk',400,.8,3);fil(d,'pk',820,.9,3.5);fil(d,'pk',2300,1.1,2.5);fil(d,'pk',3400,1.8,2);fil(d,'lp',5500,.8);fil(d,'lp',7800,.7);let e=0;for(const x of d)e+=x*x;e=1/Math.sqrt(e);for(let i=0;i<d.length;i++)d[i]*=e*(i>1200?(1536-i)/336:1);return d});
 B.piece=[0,1].map(c=>{const n=Math.round(sr*.42),d=F(n),r=alea(97+c*4);for(let k=0;k<16;k++){const p=Math.round(sr*(.004+.034*r()));d[p]+=(r()<.5?-1:1)*(1-p/(sr*.045))}for(let i=0;i<n;i++)d[i]+=(r()*2-1)*.26*Math.exp(-i/sr/.075)*Math.min(1,i/(sr*.012));fil(d,'hp',180,.7);fil(d,'lp',7500,.7);let e=0;for(const x of d)e+=x*x;e=1/Math.sqrt(e);for(let i=0;i<n;i++)d[i]*=e;return fin(d,40)});
 return B}

// ---- Fabrication en tâche de fond, dès le chargement : le premier appui sur une touche ne fige pas l'image. Hors ligne (vidéo, bancs) : sur place.
const SR=48000,faux={sampleRate:SR,createBuffer(c,n,r){const d=Array.from({length:c},()=>new Float32Array(n));return{son:d,getChannelData:i=>d[i]}}};
let effets=null,musique=null,atelier=null;
try{if(typeof window!=='undefined'&&typeof Worker!=='undefined'&&!/[?&]test/.test(location.search)){
 const src='onmessage=()=>{const T=[],nu=o=>{if(!o||typeof o!=="object")return typeof o==="function"?undefined:o;if(o.son){for(const d of o.son)T.push(d.buffer);return{son:o.son}}if(Array.isArray(o))return o.map(nu);const r={};for(const k in o){const v=nu(o[k]);if(v!==undefined)r[k]=v}return r};const SR='+SR+',faux={sampleRate:SR,createBuffer(c,n){const d=Array.from({length:c},()=>new Float32Array(n));return{son:d,getChannelData:i=>d[i]}}};const E=nu(('+makeBank.toString()+')(faux,'+hasard.toString()+'));const M=('+banqueMusique.toString()+')(SR);for(const k in M)if(Array.isArray(M[k]))for(const d of M[k])T.push(d.buffer);postMessage({E,M},T)}';
 atelier=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));atelier.onmessage=e=>{effets=e.data.E;musique=e.data.M;atelier.terminate();atelier=null};atelier.onerror=()=>{atelier=null};atelier.postMessage(0)}}catch(e){atelier=null}
const vrai=(ctx,o)=>{if(!o||typeof o!=='object')return o;if(o.son){const b=ctx.createBuffer(o.son.length,o.son[0].length,SR);o.son.forEach((d,i)=>b.copyToChannel(d,i));return b}if(Array.isArray(o))return o.map(x=>vrai(ctx,x));const r={};for(const k in o)r[k]=vrai(ctx,o[k]);return r};
export function banqueEffets(ctx){if(!effets)return makeBank(ctx);const S=vrai(ctx,effets);S.bell=n=>S['b'+n];S.near=(set,m)=>{let b=null;for(const k in set)if(!b||Math.abs(k-m)<Math.abs(b-m))b=+k;return[set[b],2**((m-b)/12)]};return S}
// null tant que l'atelier travaille
export const sonsMusique=()=>musique||(atelier?null:musique=banqueMusique(SR));
export const enTampon=(ctx,d)=>{const b=ctx.createBuffer(d.length,d[0].length,SR);d.forEach((x,i)=>b.copyToChannel(x,i));return b};
