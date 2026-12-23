// PORT : générateur de maisons provençales (façades percées, volets, balcons, boutiques, toits de tuile) et alignement le long d'un chemin.
import {repere,teinte,melange,bord} from './port_kit.js';import {SIGNS} from './port_atlas.js';import {lerp,clamp,smooth} from '../core/math.js';
export const MURS=[0xF0DDB4,0xE2A85B,0xE79A7C,0xF3CF7A,0xF6F0E2,0xD98A5E,0xEFC3A0,0xE8B9A8,0xEBC88A,0xF1D9C4,0xDE9E6E,0xF0C6A8];
export const VOLETS=[0x5E93B8,0x8FBFA8,0x4F7F6B,0x3E6E93,0x9C4A3A,0x7FA9C4,0x6C8F5E,0xD9CDB8,0x2F5D62];
const TUILES=[0xEFE3D8,0xD9C8B8,0xE3D2C4,0xF4EADF,0xCDBBAE];
// mur percé de trous [{u0,u1,v0,v1}] sur la bande va..vb
function mur(k,F,u0,u1,va,vb,trous,col){let u=u0;const L=[...trous].sort((a,b)=>a.u0-b.u0);for(const t of L){if(t.u0>u+.01)k.fr(F,'platre',u,t.u0,va,vb,0,col);if(t.v0>va+.01)k.fr(F,'platre',t.u0,t.u1,va,t.v0,0,col);if(t.v1<vb-.01)k.fr(F,'platre',t.u0,t.u1,t.v1,vb,0,col);u=t.u1}if(u<u1-.01)k.fr(F,'platre',u,u1,va,vb,0,col)}
function tableau(k,F,t,p,col,cell,ct=0xffffff){const s=teinte(col,.72),{u0,u1,v0,v1}=t;k.q('platre',F(u0,v0,0),F(u0,v0,-p),F(u0,v1,-p),F(u0,v1,0),s);k.q('platre',F(u1,v0,-p),F(u1,v0,0),F(u1,v1,0),F(u1,v1,-p),s);k.q('platre',F(u0,v1,-p),F(u1,v1,-p),F(u1,v1,0),F(u0,v1,0),teinte(col,.55));k.q('platre',F(u0,v0,0),F(u1,v0,0),F(u1,v0,-p),F(u0,v0,-p),s);const K=(F.ao?F.ao(v0+1):1);k.fr(F,'deco',u0,u1,v0,v1,-p,teinte(ct,.55+.45*K),{cell})}
function volet(k,F,u,v0,v1,l,dir,ang,col,cell){// charnière en u, s'ouvre vers dir
 const c=Math.cos(ang)*l*dir,d=.045+Math.sin(ang)*l;const a=F(u,v0,.045),b=F(u+c,v0,d),e=F(u+c,v1,d),f=F(u,v1,.045);const K=.6+.4*(F.ao?F.ao((v0+v1)/2):1);if(dir>0)k.q('deco',a,b,e,f,teinte(col,K),{cell});else k.q('deco',b,a,f,e,teinte(col,K*.97),{cell})}
export function auvent(k,F,u0,u1,v,prof,c,chute=.75){const n=Math.max(1,Math.round((u1-u0)/2.4));for(let i=0;i<n;i++){const a=lerp(u0,u1,i/n),b=lerp(u0,u1,(i+1)/n);k.q('deco',F(a,v-chute,prof),F(b,v-chute,prof),F(b,v,.05),F(a,v,.05),0xffffff,{cell:'A'+c});k.q('deco',F(a,v-chute-.32,prof+.02),F(b,v-chute-.32,prof+.02),F(b,v-chute,prof),F(a,v-chute,prof),0xffffff,{cell:'L'+c,w:[.12,.12,0,0]})}
 for(const u of[u0+.04,u1-.04])k.fil(F(u,v-chute,.05),F(u,v-chute,prof),0,.02,0x4a5058)}
export function maison(k,F,o){const R=o.R,w=F.w,n=o.n,ha=o.ha||0,hb=o.hb||0,hm=Math.max(ha,hb),st=u=>lerp(ha,hb,clamp(u/w,0,1));const gh=hm+(o.gh||3.3),fh=o.fh||2.85,H=gh+n*fh-(n>2?.35:0),dep=o.depth||8;const col=teinte(o.mur,.94+R()*.1),det=o.det??2;const enc=o.enc||melange(0xF6F0E2,o.mur,.25);
 const oc=o.occ||0,Hb=Math.min(ha,hb);F.ao=v=>(1-.34*Math.exp(-Math.max(0,v-Hb)/1.1))*(1-oc*(1-smooth(-1,H*1.02,v)))*(v>H-.7?.86:1);
 // rez-de-chaussée
 const rez=o.rez||'maison',trous=[];let sg=null;const dw=1.15,dh=2.45;
 if(rez==='boutique'||rez==='cafe'){const m=.45;const wv=Math.min(w-m*2,rez==='cafe'?6.4:4.6),c=w/2+(R()-.5)*(w-m*2-wv);const nb=Math.max(1,Math.round(wv/2.9));for(let i=0;i<nb;i++){const a=c-wv/2+i*wv/nb+.1,b=a+wv/nb-.2;trous.push({u0:a,u1:b,v0:st((a+b)/2)+.05,v1:hm+2.6,cell:rez==='cafe'?'S0':'S'+(o.ens===2?1:R.int(0,1)),ct:o.volet,p:.12})}
  sg={a:c-wv/2,b:c+wv/2}}
 else if(rez==='porche'){const c=w/2;trous.push({u0:c-1.25,u1:c+1.25,v0:st(c)+.02,v1:st(c)+2.75,cell:'PORTAIL',ct:o.volet,p:.3})}
 else{const nb=Math.max(1,Math.floor((w-.7)/2.3)),i0=R.int(0,nb-1);for(let i=0;i<nb;i++){const c=(i+.5)*w/nb;if(i===i0){const v=st(c)+.16;trous.push({u0:c-dw/2,u1:c+dw/2,v0:v,v1:v+dh,cell:'D'+R.int(0,2),ct:o.volet,p:.24,porte:1})}else if(w/nb>1.9&&R()<.85)trous.push({u0:c-.45,u1:c+.45,v0:st(c)+1.05,v1:st(c)+2.35,cell:'W'+R.pick([0,1,4]),p:.2,fen:1})}}
 mur(k,F,0,w,-1.1,gh,trous,o.socle?teinte(o.socle,1):col);
 for(const t of trous){tableau(k,F,t,t.p,col,t.cell,t.ct);const e=.15;if(t.porte||rez==='porche'){k.fb(F,'pierre',t.u0-e,t.u0,t.v0-.16,t.v1+e,0,.05,0xF6F0E2,'flr');k.fb(F,'pierre',t.u1,t.u1+e,t.v0-.16,t.v1+e,0,.05,0xF6F0E2,'flr');k.fb(F,'pierre',t.u0,t.u1,t.v1,t.v1+e,0,.05,0xF6F0E2,'fb');if(t.porte&&!o.sansMarche)k.fb(F,'pierre',t.u0-.1,t.u1+.1,t.v0-.5,t.v0,-.1,.28,0xE8DEC8,'flrt')}
  else if(t.fen){k.fb(F,'pierre',t.u0-.12,t.u1+.12,t.v0-.12,t.v0,0,.1,0xF6F0E2,'flrtb');volet(k,F,t.u0,t.v0,t.v1,.47,-1,.08+R()*.3,o.volet,'V1');volet(k,F,t.u1,t.v0,t.v1,.47,1,.08+R()*.3,o.volet,'V1')}}
 // soubassement de pierre
 {let u=0;const hs=.62;for(const t of[...trous].sort((a,b)=>a.u0-b.u0)){const e=t.porte||rez==='porche'?.16:0;if(t.fen)continue;if(t.u0-e>u+.05)k.q('pierre',F(u,-1.1,.045),F(t.u0-e,-1.1,.045),F(t.u0-e,st(t.u0)+hs,.045),F(u,st(u)+hs,.045),0xEFE4CC,{k:[.6,.6,.9,.9]});u=t.u1+e}if(u<w-.05)k.q('pierre',F(u,-1.1,.045),F(w,-1.1,.045),F(w,st(w)+hs,.045),F(u,st(u)+hs,.045),0xEFE4CC,{k:[.6,.6,.9,.9]})}
 if(sg){const y=hm+2.62;k.fb(F,'platre',sg.a-.1,sg.b+.1,y,y+.62,0,.1,teinte(o.volet,.9),'flrtb');const id=o.ens??R.int(0,SIGNS.length-1),L=Math.min(3.1,sg.b-sg.a);const c=(sg.a+sg.b)/2;k.fr(F,'deco',c-L/2,c+L/2,y+.03,y+.59,.115,0xffffff,{cell:'E'+id});
  if(rez==='cafe'||R()<.8)auvent(k,F,sg.a-.15,sg.b+.15,y-.02,o.serre?.46:rez==='cafe'?Math.min(2.3,(o.off||9)-.5):Math.min(1.5,(o.off||9)-.5),o.auv??R.int(0,3),o.serre?.2:rez==='cafe'?.55:.45)}
 // étages
 const nb=Math.max(1,Math.floor((w-.5)/2.25)),pas=w/nb;const balc=o.balcon&&n>1?R.int(0,Math.min(1,n-2)):-1;const alt=R()<.5;
 for(let f=0;f<n;f++){const va=gh+f*fh,top=f===n-1,vb=top?H:va+fh;const hh=top&&n>2?1.15:f===0?1.95:1.65,v0=va+(f===0&&balc===0?.12:.62);const L=[];for(let i=0;i<nb;i++){if(nb>2&&R()<.07)continue;const c=(i+.5)*pas,l=.5+(w/nb>2.6?.07:0);const b=f===balc;L.push({u0:c-l,u1:c+l,v0:b?va+.1:v0,v1:Math.min(vb-.42,(b?va+.1:v0)+hh+(b?.35:0)),b})}
  mur(k,F,0,w,va,vb,L,col);
  for(const t of L){const r=R();tableau(k,F,t,.2,col,r<.05?'W3':'W'+R.pick([0,1,2,4,0,1]));if(det>0){const e=.13;k.fr(F,'platre',t.u0-e,t.u0,t.v0,t.v1+e,.02,enc);k.fr(F,'platre',t.u1,t.u1+e,t.v0,t.v1+e,.02,enc);k.fr(F,'platre',t.u0,t.u1,t.v1,t.v1+e,.02,enc);if(!t.b)k.fb(F,'pierre',t.u0-.17,t.u1+.17,t.v0-.11,t.v0,0,.13,0xF6F0E2,'flrtb')}
   const q=R(),l=(t.u1-t.u0)/2,ang=()=>q<.12?(o.serre?.5+R()*.3:1.1+R()*.5):.06+R()*R()*(o.serre?.5:.9),cv=o.vcell||(alt?'V0':'V1');volet(k,F,t.u0,t.v0,t.v1,l,-1,ang(),o.volet,cv);volet(k,F,t.u1,t.v0,t.v1,l,1,ang(),o.volet,cv);
   if(!t.b&&det>1&&R()<.3){k.fb(F,'deco',t.u0,t.u1,t.v0+.02,t.v0+.22,.03,.26,0xC9693F,'flrt');k.q('deco',F(t.u0-.05,t.v0+.12,.28),F(t.u1+.05,t.v0+.12,.28),F(t.u1+.05,t.v0+.68,.22),F(t.u0-.05,t.v0+.68,.22),0xffffff,{cell:'FLEUR',n:[F.n[0]*.8,.6,F.n[2]*.8]})}
   else if(!t.b&&det>1&&R()<.05)k.fr(F,'deco',t.u0+.1,t.u0+.75,t.v0,t.v0+.65,.08,0xffffff,{cell:'CAT'})}
  if(f===balc&&nb>1){const full=R()<.55,a=full?.35:pas*.5-1,b=full?w-.35:w-pas*.5+1,p=o.serre?.5:1;const bl=full?[[a,b]]:Array.from({length:nb},(_,i)=>[(i+.5)*pas-.85,(i+.5)*pas+.85]);const g='G'+R.int(0,1);
   for(const[x,y]of bl){k.fb(F,'pierre',x,y,va-.06,va+.08,0,p,0xF0E7D4,'flrtb');const m=Math.max(1,Math.round((y-x)/2.6));for(let i=0;i<m;i++)k.fr(F,'deco',lerp(x,y,i/m),lerp(x,y,(i+1)/m),va+.08,va+1.02,p-.04,0xffffff,{cell:g});k.q('deco',F(x,va+.08,0),F(x,va+.08,p-.04),F(x,va+1.02,p-.04),F(x,va+1.02,0),0xffffff,{cell:g});k.q('deco',F(y,va+.08,p-.04),F(y,va+.08,0),F(y,va+1.02,0),F(y,va+1.02,p-.04),0xffffff,{cell:g});
    for(let i=0;i<=m;i++){const u=lerp(x+.2,y-.2,i/m);k.q('pierre',F(u-.07,va-.5,.02),F(u+.07,va-.5,.02),F(u+.07,va-.06,p*.75),F(u-.07,va-.06,p*.75),0xE4D8C0)}
    if(det>1&&R()<.7)for(let i=0;i<2;i++){const u=lerp(x+.6,y-.6,R());k.q('deco',F(u-.7,va+.55,p+.06),F(u+.7,va+.55,p+.06),F(u+.7,va+1.22,p),F(u-.7,va+1.22,p),0xffffff,{cell:R()<.6?'FLEUR':'VERT',n:[F.n[0]*.8,.6,F.n[2]*.8]})}}}
  if(f===0&&det>0)k.fb(F,'pierre',0,w,va-.14,va+.02,0,.07,0xF3EAD6,'ftb')}
 // gouttière, câbles
 if(det>0){const u=w-.14,g=teinte(0xB9A58C,.8);k.fb(F,'deco',u-.05,u+.05,Hb,H-.1,.03,.13,g,'flr');if(R()<.6){const v=gh+R()*.5-.2;k.fil(F(0,v,.05),F(w,v+R()*.3,.05),.12,.018,0x3a3a40)}}
 // murs latéraux et arrière
 const s1=teinte(o.mur,.92);const A=(u,d0,d1)=>k.q('platre',F(u,-1.1,d0),F(u,-1.1,d1),F(u,H,d1),F(u,H,d0),s1,{k:[.7,.7,1,1]});A(0,-dep,0);A(w,0,-dep);k.q('platre',F(w,-1.1,-dep),F(0,-1.1,-dep),F(0,H,-dep),F(w,H,-dep),s1,{k:[.7,.7,1,1]});
 // fenêtres simples sur pignons et arrière (peu de triangles)
 if(!o.nu){const fl=(G,L)=>{const m=Math.max(1,Math.floor(L/3.4));for(let f=0;f<n;f++)for(let i=0;i<m;i++){if(R()<.18)continue;const c=(i+.5)*L/m,v0=gh+f*fh+.65,v1=v0+1.5,K=.75;k.fr(G,'deco',c-.45,c+.45,v0,v1,.02,teinte(0xffffff,K),{cell:'W'+R.pick([0,1,4])});k.fr(G,'deco',c-.92,c-.47,v0,v1,.035,teinte(o.volet,K),{cell:'V0'});k.fr(G,'deco',c+.47,c+.92,v0,v1,.035,teinte(o.volet,K),{cell:'V0'})}};
  const p=(u,d)=>{const q=F(u,0,d);return[q[0],q[2]]};if(dep>3.6){fl(repere(...p(0,-dep),...p(0,0),F.y),dep);fl(repere(...p(w,0),...p(w,-dep),F.y),dep)}if(o.dos)fl(repere(...p(w,-dep),...p(0,-dep),F.y),w)}
 // toit
 if(o.toit==='terrasse'){const hp=.95;k.fb(F,'platre',0,w,H,H+hp,-.22,0,col,'ftk');k.fb(F,'platre',0,.2,H,H+hp,-dep,-.22,s1,'lrt');k.fb(F,'platre',w-.2,w,H,H+hp,-dep,-.22,s1,'lrt');k.fb(F,'platre',0,w,H,H+hp,-dep,-dep+.2,s1,'ftk');k.fb(F,'pierre',-.04,w+.04,H+hp,H+hp+.08,-.28,.08,0xF6F0E2,'flrtb');k.q('tuile',F(.2,H+.02,-.2),F(w-.2,H+.02,-.2),F(w-.2,H+.02,-dep+.2),F(.2,H+.02,-dep+.2),0xf0d8c8);k.fb(F,'pierre',-.02,w+.02,H-.2,H,0,.1,0xF3EAD6,'ftb');
  if(det>0)for(let i=0;i<3;i++){const p=F(w*(.2+.3*i),H+.1,-.8);k.pot(p[0],p[1],p[2],.32,.4,R,R()<.4?'BOUG':'VERT')}
 }else{const e=.5,pr=dep*.5,hr=pr*.42,c=teinte(R.pick(TUILES),.9+R()*.16),ge=H-.42;const m=Math.max(1,Math.round(w/3));for(let i=0;i<m;i++)k.q('deco',F(w*i/m,ge,.03),F(w*(i+1)/m,ge,.03),F(w*(i+1)/m,H+.02,.36),F(w*i/m,H+.02,.36),teinte(0xffffff,1-oc*.2),{cell:'GEN',n:[F.n[0],-.15,F.n[2]]});
  const y0=H-.02-e*.42+.16;k.q('tuile',F(-.06,y0,e),F(w+.06,y0,e),F(w+.06,H+hr,-pr),F(-.06,H+hr,-pr),c);k.q('tuile',F(w+.06,H-.1,-dep-.3),F(-.06,H-.1,-dep-.3),F(-.06,H+hr,-pr),F(w+.06,H+hr,-pr),c);
  k.fb(F,'tuile',-.06,w+.06,y0-.09,y0,e-.12,e,teinte(c,.85),'flrb');k.q('platre',F(0,H,.36),F(w,H,.36),F(w,y0-.04,e-.05),F(0,y0-.04,e-.05),teinte(col,.6));
  k.tri('platre',F(0,H,-dep),F(0,H,0),F(0,H+hr-.05,-pr),s1);k.tri('platre',F(w,H,0),F(w,H,-dep),F(w,H+hr-.05,-pr),s1);
  k.fb(F,'tuile',-.06,w+.06,H+hr-.06,H+hr+.09,-pr-.14,-pr+.14,teinte(c,.95),'fkt');
  if(R()<.6){const u=w*(.2+R()*.6),d=-pr*(.5+R()*.35),v=H+hr*(-d/pr)-.2;k.fb(F,'platre',u-.35,u+.35,v,v+1.35,d-.3,d+.3,teinte(o.mur,.92),'flrk');k.fb(F,'tuile',u-.42,u+.42,v+1.35,v+1.48,d-.37,d+.37,c,'flrtkb');k.fb(F,'tuile',u-.2,u+.2,v+1.48,v+1.8,d-.15,d+.15,c,'flrtk')}}
 return{H:F.y+H,toit:H}}
// aligne des maisons au bord d'un chemin. faire(F,ctx) construit ; ctx={s,ha,hb,depth,w,i,side}
export function aligne(path,s0,s1,side,{off=.55,wmin=5.5,wmax=8.5,depth=8,R,faire,pousse=1.6,joint=0,marge=.4,y,garde,occ}){const moi=[];const A={},B={};let s=s0,i=0,ok=0;const lat=q=>side*(path.hw(q)+(typeof off==='function'?off(q):off));
 while(s<s1-2.2){let pose=false;const w0=R.range(wmin,wmax);for(const f of[1,.72,.5]){const w=w0*f;if(w<2.4)break;
   // longueur mesurée sur la ligne de façade
   const K=1-path.curv(s+w/2)*lat(s+w/2),ds=w/Math.max(.35,K);const e=Math.min(s+ds,s1+.01);if(e-s<1.6)break;path.at(s,lat(s),A);path.at(e,lat(e),B);let ax=A.x,az=A.z,bx=B.x,bz=B.z;const L=Math.hypot(bx-ax,bz-az);if(L<2.2)continue;const h=y?y(s):path.baseY(s),h2=y?y(e):path.baseY(e);
   let nx=(A.rx+B.rx)/2*side,nz=(A.rz+B.rz)/2*side;const l=Math.hypot(nx,nz);nx/=l;nz/=l;let p=0,bon=false,mm=9;while(p<=pousse){let m=9;for(let j=0;j<=6;j++){const t=j/6;m=Math.min(m,bord(ax+(bx-ax)*t+nx*p,az+(bz-az)*t+nz*p))}if(m>=marge){bon=true;mm=m;break}p+=Math.max(.05,Math.min(marge-m,.4))}
   if(!bon)continue;ax+=nx*p;az+=nz*p;bx+=nx*p;bz+=nz*p;
   let d=depth;for(;d>1.6;d-=.7){let m=9;for(let j=0;j<=4;j++)for(let q=1;q<=4;q++){const t=j/4;m=Math.min(m,bord(ax+(bx-ax)*t+nx*d*q/4,az+(bz-az)*t+nz*d*q/4))}if(m>marge)break}if(d<=1.6)continue;
   if(garde&&!garde((ax+bx)/2+nx*d*.5,(az+bz)/2+nz*d*.5,Math.max(L,d)*.5))continue;
   if(occ){let D=d,r;for(;D>1.6;D-=.8){r=rect(ax,az,bx,bz,nx,nz,D);if(!occ.some(o=>!moi.slice(-2).includes(o)&&choc(r,o)))break}if(D<=1.6)continue;d=D;occ.push(r);moi.push(r)}
   const y0=Math.min(h,h2);const F=side>0?repere(bx,bz,ax,az,y0):repere(ax,az,bx,bz,y0);faire(F,{s:(s+e)/2,ha:(side>0?h2:h)-y0,hb:(side>0?h:h2)-y0,depth:d,w:L,i:i++,side,off:mm});s=e+joint;pose=true;ok++;break}
  if(!pose)s+=1.2}return ok}
// emprises au sol (rectangles orientés) pour éviter que deux maisons se traversent
export function rect(ax,az,bx,bz,nx,nz,d){const l=Math.hypot(bx-ax,bz-az)||1,ux=(bx-ax)/l,uz=(bz-az)/l;return{x:(ax+bx)/2+nx*d/2,z:(az+bz)/2+nz*d/2,ux,uz,a:l/2-.35,b:Math.max(.3,d/2-.35)}}
export function choc(p,q){const dx=q.x-p.x,dz=q.z-p.z;if(dx*dx+dz*dz>(p.a+p.b+q.a+q.b)**2)return false;for(const[u,v]of[[p.ux,p.uz],[-p.uz,p.ux],[q.ux,q.uz],[-q.uz,q.ux]]){const e=r=>Math.abs(r.ux*u+r.uz*v)*r.a+Math.abs(-r.uz*u+r.ux*v)*r.b;if(Math.abs(dx*u+dz*v)>=e(p)+e(q))return false}return true}
