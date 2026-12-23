// LE CLIENT : course d'intro, plongeon à l'arrière, ballotté pendant la course, arrivée triomphale et décoiffée.
import {OS} from './coupe.js';import {setPose,newPose,mixPose,headTop} from './human.js';import {pt,mm,mul,trs} from './forge.js';import {main} from '../core/track.js';import {clamp,smooth,lerp,damp,wrapA} from '../core/math.js';
const PI=Math.PI,SC=.95,L1=mm(),L2=mm(),L3=mm();
// position sur une ligne brisée adoucie, avec la direction
function chemin(P,u){const n=P.length-1,f=clamp(u,0,1)*n,i=Math.min(n-1,Math.floor(f)),t=f-i,a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],d=P[Math.min(n,i+2)],g=k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t*t*t),h=k=>.5*((c[k]-a[k])+2*(2*a[k]-5*b[k]+4*c[k]-d[k])*t+3*(3*b[k]-a[k]-3*c[k]+d[k])*t*t);return[g(0),g(1),Math.atan2(-h(0),-h(1))]}
export function createClient(taxi,G,env,scene){const rig=taxi.rig,p=newPose({scale:SC}),q=newPose({scale:SC}),r=newPose({scale:SC}),st={lat:0,latV:0,lon:0,lonV:0,out:1,air:0,hat:0,hatR:0,claq:false,cri:0,t:0,look:0,sor:false,pvx:0,pvz:0,pas:0,main:0,epi:0,nd:0},head=[0,0,0];
 G.on('near',d=>{st.look=1.1});G.on('wall',()=>{st.cri=.7});G.on('bump',()=>{st.cri=.9});
 const RUN=[[4.9,6.9],[4.1,4.6],[2.9,2.35],[1.74,.64]];// il arrive de l'arrière droit, face à la caméra d'ouverture
 const courir=(o,ph,v)=>{const s=Math.sin(ph),c=Math.cos(ph);o.y+=Math.abs(Math.cos(ph))*.075*v-.03;o.pitch=-.10*v;o.tp=.20*v;o.ty=s*.28*v;o.hp=-.18*v;o.hy=-s*.2*v;o.lLp=.35*v+s*.95*v;o.lRp=.35*v-s*.95*v;o.lLb=(.55+.95*Math.max(0,-c*1.0))*v+.1;o.lRb=(.55+.95*Math.max(0,c*1.0))*v+.1;o.lLs=o.lRs=.05;return o};
 const base=(o)=>{const n=newPose({scale:SC});return Object.assign(o,n)};
 // assis / penché par la fenêtre
 const assis=(o,L,c)=>{const t=st.t,la=clamp(st.lat,-.55,.55),lo=clamp(st.lon,-.5,.5),v=clamp(c.speed/40,0,1),k=Math.sin(t*9.5)*.03*v+Math.sin(t*6.1)*.02;base(o);
  o.x=lerp(.36,.50,L);o.y=lerp(.335,.66,L)-.88*SC+Math.max(0,st.air)*.06*L+c.susp*-.35*L;o.z=lerp(.33,.20,L);o.yaw=lerp(0,-.12,L);
  o.tr=lerp(la*.45,.84+la*.30,L)+k;o.tp=lerp(-.30,.08,L)+lo*.55*L;o.ty=lerp(0,-.25,L);o.hr=-o.tr*.62+la*.5;o.hp=-.05+lo*.45+Math.sin(t*7.7)*.04*v;o.hy=Math.sin(t*.9)*.35*(1-L*.4)+la*.4;
  o.lLp=1.95;o.lRp=1.85;o.lLb=1.35;o.lRb=1.2;o.lLs=.15;o.lRs=.1;
  // bras : le droit pend dehors et s'agite, le gauche s'agrippe au toit
  o.aRp=lerp(.95,.75+.25*Math.sin(t*3.1),L);o.aRs=lerp(.25,.55+.2*Math.sin(t*2.3+1),L);o.aRb=lerp(.9,.55+.3*Math.sin(t*4.3),L);
  o.aLp=lerp(1.0,2.35,L);o.aLs=lerp(.2,1.15,L);o.aLb=lerp(.8,.55,L);
  const vite=Math.max(0,Math.sin(t*.63+.6))**6*(1-Math.min(1,st.air));if(vite>0){o.aRp=lerp(o.aRp,1.9+.35*Math.sin(t*13),vite*L);o.aRb=lerp(o.aRb,.5,vite*L)}
  const lk=smooth(0,.35,st.look);if(lk){o.hy+=(L>.5?-1.15:-.9)*lk;o.ty-=.5*lk;o.aRp=lerp(o.aRp,2.5+.3*Math.sin(t*16),lk*L)}
  const cr=smooth(0,.4,st.cri);if(cr){o.aLp=lerp(o.aLp,2.6,cr);o.aRp=lerp(o.aRp,2.6,cr*.7);o.hp+=.35*cr;o.sq=1-.10*cr}
  const a=clamp(st.air,0,1);if(a){o.aRp=lerp(o.aRp,2.85+.2*Math.sin(t*17),a);o.aRs=lerp(o.aRs,.25,a);o.aRb=lerp(o.aRb,.25,a);o.aLp=lerp(o.aLp,2.7+.2*Math.sin(t*15+1),a);o.aLs=lerp(o.aLs,.3,a);o.aLb=lerp(o.aLb,.3,a);o.tr=lerp(o.tr,.62,a*L);o.hp-=.35*a}
  // chapeau : le vent le soulève, un grand saut l'emporte, il le rattrape
  const h=st.hat;o.hyy=.010*v+.016*v*Math.abs(Math.sin(t*11));o.hrx=.24+.10*v*Math.abs(Math.sin(t*5.3))-h*1.2;o.hz=.0;o.hry=st.hatR;o.hrz=Math.sin(t*8)*.05*v+h*.5;o.ob=0;o.scale=SC;return o};
 return{head,reset(){Object.assign(st,{lat:0,latV:0,lon:0,lonV:0,out:1,air:0,hat:0,hatR:0,claq:false,cri:0,t:0,look:0,sor:false,pvx:0,pvz:0,pas:0,main:0,epi:0,nd:0})},
  // renvoie l'ouverture voulue de la portière
  update(dt,G){const c=G.car,ph=G.phase,T=G.phaseT;st.t+=dt;st.look=Math.max(0,st.look-dt);st.cri=Math.max(0,st.cri-dt);let porte=0,parent=taxi.corps;
   if(dt>0){const ax=clamp((c.vx-st.pvx)/dt,-60,60),az=clamp((c.vz-st.pvz)/dt,-60,60);st.pvx=c.vx;st.pvz=c.vz;const fx=-Math.sin(c.yaw),fz=-Math.cos(c.yaw),al=ax*fx+az*fz,at=ax*-fz+az*fx,n=Math.max(1,Math.ceil(dt/.008)),h=dt/n;for(let i=0;i<n;i++){st.latV+=(-st.lat*70-st.latV*7-at*1.35)*h;st.lat+=st.latV*h;st.lonV+=(-st.lon*70-st.lonV*7-al*.9)*h;st.lon+=st.lonV*h}st.lat=clamp(st.lat,-.8,.8);st.lon=clamp(st.lon,-.8,.8)}
   const big=c.air&&c.airT>.10;st.air=damp(st.air,big?1:0,big?7:5,dt);const vol=c.air&&c.airT>.22&&st.out>.6;// rentré dans l'habitacle, le chapeau reste sur la tête
st.hat=damp(st.hat,vol?1:0,vol?3.2:7.5,dt);st.hatR+=dt*9*st.hat;if(st.hat<.02&&!vol)st.hatR=0;
   if(ph==='intro'){const L=G.introLen,tc=L-.75,tj=L-1.40,tr=tj;// course → plongeon → claquement
    porte=T>tj-.50&&T<tc-.09?1:0;
    if(T<tj){const u=clamp(T/tr,0,1),e0=L>3?.02:.30,e=e0+(1-e0)*(1-Math.pow(1-u,1.2)),k=chemin(RUN,e);base(p);p.x=k[0];p.z=k[1];p.yaw=k[2];const f=T*17.5;courir(p,f,1);p.aRp=-.15+.35*Math.sin(f);p.aRs=.22;p.aRb=.12;p.aLp=2.75+.25*Math.sin(T*19);p.aLs=.75+.38*Math.sin(T*19);p.aLb=.25+.25*Math.cos(T*19);p.hyy=.02*Math.abs(Math.cos(f));p.hrx=.26;p.hz=.012;p.hp=-.12;p.hy+=.22*Math.sin(T*3.5);parent=taxi.sol;
     // il finit la main sur le chapeau
     const m=smooth(tj-.42,tj-.22,T);p.aLp=lerp(p.aLp,2.35,m);p.aLs=lerp(p.aLs,.12,m);p.aLb=lerp(p.aLb,1.55,m);
     // foulée d'élan
     const j=smooth(tj-.16,tj,T);p.y-=.10*j}
    else if(T<L-.70){const u=clamp((T-tj)/.62,0,1);base(q);// plongeon tête la première, jambes qui battent
     const k=smooth(0,1,u);q.x=lerp(1.74,.32,Math.pow(u,.8));q.z=lerp(.64,.16,smooth(0,.55,u));q.yaw=lerp(1.15,1.50,k);q.y=-.10+.07*Math.sin(Math.min(1,u*3)*PI)-.12*smooth(.10,.45,u)-.10*smooth(.5,1,u);q.pitch=-1.42*smooth(0,.27,u);q.aLp=2.8;q.aRp=2.7;q.aLs=q.aRs=.2;q.aLb=q.aRb=.2;q.hp=-.5+.45*smooth(.12,.35,u);const b=T*24;q.lLp=.1+.55*Math.sin(b);q.lRp=.1-.55*Math.sin(b);q.lLb=.35+.3*Math.cos(b);q.lRb=.35-.3*Math.cos(b);q.hyy=.02*Math.sin(u*PI);q.hrx=.1;q.ob=1-smooth(.55,.9,u);
     assis(r,0,c);r.yaw=0;const m=smooth(.66,1,u);mixPose(p,q,r,m);p.ob=q.ob;parent=taxi.corps;taxi.st.rl=damp(taxi.st.rl,-.02,8,dt)}
    else{const o=smooth(L-.70,L-.28,T);assis(p,o,c);p.aRp=lerp(p.aRp,2.2+.45*Math.sin(st.t*15),o);p.aRb=lerp(p.aRb,.35,o)}
    if(T>=tc&&!st.claq){st.claq=true;taxi.st.door=0;taxi.st.doorV=0;taxi.st.extraV-=1.55;taxi.st.rlV+=-.95;G.emit('door',{x:c.x+Math.cos(c.yaw)*.9,y:c.y+.8,z:c.z-Math.sin(c.yaw)*.9});env.fx?.dust?.(c.x+Math.cos(c.yaw)*1.0,c.y+.15,c.z,0,.4,0,.5,0xd8c8a8)}
    st.out=1}
   else if(ph==='drive'||ph==='lose'||(ph==='end'&&!G.won)||((ph==='arrive'||ph==='end')&&G.stopT===undefined)){const marge=c.loc.hw-c.loc.lat;st.out=damp(st.out,marge<1.75&&c.speed>6?.0:G.tunnel>.5?.55:1,marge<1.75?9:2.4,dt);assis(p,st.out,c);
    if(ph==='lose'||ph==='end'){const k=smooth(0,1.2,ph==='end'?9:T);p.hp=lerp(p.hp,.65,k);p.hy=lerp(p.hy,.25*Math.sin(st.t*3),k);p.aRp=lerp(p.aRp,.25,k);p.aRs=lerp(p.aRs,.35,k);p.aRb=lerp(p.aRb,.1,k);p.tp=lerp(p.tp,.35,k)}}
   else{const e=ph==='end'?T+4.2:T-G.stopT;porte=arrivee(e,c,dt);parent=null}
   setPose(rig,OS.client,p,parent);accessoires(c);const h=headTop(rig,OS.client,.42);if(dt===0||Math.hypot(h[0]-head[0],h[1]-head[1],h[2]-head[2])>4){head[0]=h[0];head[1]=h[1]+.22;head[2]=h[2]}else for(let i=0;i<3;i++)head[i]=damp(head[i],h[i]+(i===1?.22:0),16,dt);return porte}};
// arrivée : il contourne le coffre, se plante devant la caméra de trois quarts face, voit son train, saute de joie et file
 function arrivee(e,c,dt){const M=taxi.sol,w=(x,z)=>{const a=pt(M,x,0,z);return[a[0],a[2]]};const train=G.train||{x:262.8,y:63.8,z:-236.5};
  // la voiture regarde l'ouest, sa portière droite est au nord, la caméra au sud-ouest : S est l'espace libre à droite de l'image
  const S=[c.x+1.35,c.z+3.5],P=[w(.75,.30),w(1.75,1.55),w(1.15,2.85),w(-.7,3.0),w(-2.3,2.55),S],vT=Math.atan2(-(train.x-S[0]),-(train.z-S[1])),vC=Math.atan2(-(c.x-4.4-S[0]),-(c.z+6.2-S[1]))+.42;
  const T0=.18,T1=1.80,T2=2.28,T3=2.86,T4=3.12,T5=3.92,T6=5.55;st.main=smooth(.26,.5,e);st.epi=smooth(.28,.42,e);st.nd=1;
  if(e<T0){assis(p,1,c);const o=pt(taxi.corps,p.x,p.y,p.z);p.x=o[0];p.y=o[1];p.z=o[2];p.yaw+=c.yaw;return 1}
  base(p);p.x=S[0];p.z=S[1];p.y=c.y;
  if(e<T1){const u=(e-T0)/(T1-T0),k=chemin(P,u),f=e*16.5;p.x=k[0];p.z=k[1];p.yaw=k[2]+.16*Math.sin(e*9);courir(p,f,.9);p.y+=.42*Math.sin(clamp(u/.20,0,1)*PI)*(u<.20?1:0);p.tr=.24*Math.sin(e*8);p.hr=-.24*Math.sin(e*8);p.aLp=1.0+.5*Math.sin(e*13);p.aLs=.85;p.aRs=.45;p.aRp=.2-.4*Math.sin(f);return u<.30?1:0}
  const vole=()=>{p.lLs=.15;p.lRs=.15;p.aRs=.30;p.aRb=.15};
  if(e<T2){const u=(e-T1)/(T2-T1),k=smooth(0,1,u),y0=chemin(P,1)[2];p.yaw=lerp(y0,vC+PI*2*Math.round((y0-vC)/(PI*2)+1),k);vole();p.aLs=1.15;p.aLp=.3;p.aRs=.85*(1-u)+.3*u;p.tr=.16*Math.sin(e*12);p.lLp=.35*Math.sin(e*20)*(1-u);p.lRp=-p.lLp;p.lLb=p.lRb=.3*(1-u);return 0}
  if(e<T4){// tout étourdi, face à nous ; puis la tête se tourne vers le train
   const u=e-T2,t=smooth(T3,T4,e),z=1-t;p.yaw=vC+t*wrapA(vT+.75-vC);vole();p.tr=.13*Math.sin(u*8.5)*z;p.tp=.10*Math.cos(u*8.5)*z;p.hr=-.26*Math.sin(u*8.5)*z;p.hy=(.18*Math.sin(u*5)-.18)*z-.25*t;p.hp=-.06-.12*t;p.lLb=p.lRb=.16;p.lLp=p.lRp=.09;
   p.aLp=lerp(.95+.12*Math.sin(u*9),.5,t);p.aLs=lerp(.62,.8,t);p.aLb=lerp(.85,.3,t);p.aRp=.05;p.sq=1-.03*Math.abs(Math.sin(u*8.5))*z+.05*t;return 0}
  if(e<T5){const u=(e-T4)/(T5-T4)*2,j=Math.sin((u%1)*PI),cr=Math.pow(1-j,3);p.yaw=vT+.75-.25*(u/2);vole();p.y+=.55*j;p.lLp=.85*j+.45*cr;p.lRp=.25*j+.45*cr;p.lLb=1.5*j+.8*cr;p.lRb=1.15*j+.8*cr;p.y-=.05*cr;p.aLp=2.85;p.aLs=.35+.2*Math.sin(e*22);p.aLb=.12;p.aRp=1.9*j+.5;p.aRs=.55;p.hp=-.22;p.sq=1+.07*j-.10*cr;return 0}
  // il file vers le train, s'arrête à mi-chemin et salue avec son chapeau
  const Q=[S,[c.x+3.9,c.z+1.6],[c.x+5.6,c.z-.2],[c.x+7.0,c.z-2.0]],B=Q[3];if(e<T6){const u=(e-T5)/(T6-T5),k=chemin(Q,u);p.x=k[0];p.z=k[1];p.yaw=vT+.5+wrapA(k[2]-vT-.5)*smooth(0,.12,u);courir(p,e*17,1);p.aRp=-.1+.3*Math.sin(e*17);p.aRs=.25;p.aLp=2.7+.2*Math.sin(e*18);p.aLs=.4+.25*Math.sin(e*18);return 0}
  const v=e-T6,y0=chemin(Q,1)[2],y1=Math.atan2(-(c.x-4.4-B[0]),-(c.z+6.2-B[1]));p.x=B[0];p.z=B[1];p.y+=Math.max(0,Math.sin(v*7))*.16*(Math.sin(v*1.4)>0?1:0);p.yaw=y0+wrapA(y1+.2-y0)*smooth(0,.35,v);p.aLp=2.85;p.aLs=.45+.5*Math.sin(v*8.5);p.aLb=.2;p.aRs=.15;p.tr=.08*Math.sin(v*4.25);p.hp=-.05;p.hr=-.1*Math.sin(v*4.25);return 0}
 // accessoires : chapeau (sur la tête ou cabossé dans la main gauche), cheveux en pétard, nœud papillon
 function accessoires(c){const B=rig.boneMatrices,os=i=>B.subarray((OS.client+i)*16,(OS.client+i)*16+16),k=st.main,s=Math.max(.001,st.epi);
  trs(L1,0,.2*(1-s),0,.12*Math.sin(st.t*7)*s,0,.05*Math.sin(st.t*9)*s,s,s,s);mul(L2,os(2),L1);rig.set(OS.epi,L2);
  const a=st.nd?.75:clamp(st.lat*.8,-.35,.35)+st.air*.25*Math.sin(st.t*14);trs(L1,st.nd*.022,.440-st.nd*.022,-.133-st.nd*.004,0,0,a);mul(L2,os(1),L1);rig.set(OS.noeud,L2);
  if(st.hat>.002&&!k){const h=st.hat,m=os(12),C=taxi.corps;for(let i=0;i<3;i++)m[12+i]+=C[i]*.30*h+C[4+i]*.62*h+C[8+i]*.22*h}// emporté vers l'extérieur, jamais dans le toit
  if(k>0){trs(L1,0,-.335,-.01,.35,-PI/2,.18,1.12,.62,.96);mul(L2,os(4),L1);trs(L1,0,-.226,-.19);mul(L3,L2,L1);const h=os(12);for(let i=0;i<16;i++)h[i]=lerp(h[i],L3[i],k);rig.dirty=true}}
}
