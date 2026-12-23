// LE TAXI BLANC : coupé fastback imaginaire. Long capot, pavillon fuyant, hanches larges. Tout est surface découpée : vitres affleurantes, joints, feux.
import * as THREE from 'three';import {Forge,MT,Rig,actorMat,mm,mul,trs} from './forge.js';import {sm,itp,smin,pose,retour} from './tole.js';import * as B from './galbe.js';import {texte} from './texte.js';
import {buildHuman,setPose,newPose,NB} from './human.js';import {clamp,damp} from '../core/math.js';
export const OS={corps:0,avg:1,avd:2,arg:3,ard:4,porte:5,pend:6,lum:7,volant:8,etr:9,valise:13,chauffeur:14,client:14+NB,epi:14+2*NB,noeud:15+2*NB,n:16+2*NB};
const BLANC=0xd9dddf,CIEL=0x55b4ea,CUIR=0x83502f,CUIR2=0x67391f,NUIT=0x15181e,NOIR=0x0a0b0d,ACIER=0xc9d0d6;
MT.nacre=[.17,.0,0];MT.aplat=[.30,0,0];MT.gloss=[.07,0,0];MT.satine=[.42,.1,0];MT.blade=[.2,0,23.2];MT.phare2=[.12,0,20.9];MT.feu=[.2,0,11.5];MT.satin=[.24,1,0];MT.usine=[.16,1,0];MT.sellerie=[.58,0,0];MT.fonce=[.38,.75,0];
const HX=.845,HZ=-.47;// axe de la portière droite
const lin=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n),pwr=(v,e)=>Math.sign(v)*Math.pow(Math.abs(v),e),C=new THREE.Color(),teinte=(h,k=1)=>{C.set(h);return[C.r*k,C.g*k,C.b*k]},J=.0026;
const lisse=(a,b,h,n)=>{const o=[];for(let i=0;i<=n;i++)o.push(a+(b-a)*i/n);return o};
// ---------- champs de découpe ----------
const arche=(p,t)=>t>8.6?-1:Math.max(B.W.Rf-Math.hypot(p[2]-B.W.zf,p[1]-B.W.rf),B.W.Rr-Math.hypot(p[2]-B.W.zr,p[1]-B.W.rr));
const cuve=(p,t)=>t<8.5?-1:smin(B.base(clamp(p[2],-.6,2))-.062-p[0],smin(p[2]-B.ligneBrise(p[0])-.022,1.60-p[2],.12),.12);
const porte=(p,t)=>t>10.6?-1:smin(smin(p[2]+.43+.10*(p[1]-.45),.70+.10*((p[1]-.30)/.5)**2-p[2],.07),p[1]-.232,.08);
const capot=(p,t)=>t<8.2?-1:smin(smin(p[2]+1.985-.42*p[0]*p[0],B.ligneBrise(p[0])-.030-p[2],.04),.70+.035*sm(-1.9,-1.1,p[2])-p[0],.10);
const malle=(p,t)=>t<8.2?-1:smin(2.045-.12*p[0]*p[0]-p[2],smin(p[2]-1.02,.62-p[0],.08),.08);
const phare=(p,t)=>{if(p[2]>-1.6||t<6.2)return-1;const x=p[0],y=.566+.115*(x-.42),h=.030-.013*sm(.60,.40,x);return smin(h-Math.abs(p[1]-y),smin((x-.405)*.8,.800-x,.02),.018)};
const ouie=(p,t)=>{if(t>6.4)return-1;const y0=.575,h=.115,v=(p[1]-y0)/h,c=-.755+.10*v*.5;return.0125*Math.sqrt(Math.max(0,1-v*v*v*v))-Math.abs(p[2]-c)-(Math.abs(v)>1?.05*(Math.abs(v)-1)+1e-4:0)};
const naseau=(p,t)=>{if(t<8.6||p[2]>-.7)return-1;const v=(p[2]+1.12)/.17;return.0165*Math.sqrt(Math.max(0,1-v*v))-Math.abs(p[0]-.385-.03*v)-(Math.abs(v)>1?.08*(Math.abs(v)-1)+1e-4:0)};
// pavillon, en paramètres (z,t)
const zA=t=>-.555+.62*(t-2)/2.9,montant=.030;
const pareb=(p,t,z)=>smin((t<4.9?zA(t):zA(4.9)-.018*((t-4.9)/3.1)**.5*0-.0)-montant-z,p[2]-B.ligneBrise(p[0])-.030,.02);
const haut=[[-.6,1.30],[.10,1.30],[.30,1.170],[.62,1.150],[.95,1.062],[1.22,.955],[1.40,.86]];
const latA=(p,t,z)=>smin(z-zA(t)-montant,(4.42-t)*.075,.030),lat=(p,t,z)=>smin(latA(p,t,z),itp(haut,z)-p[1],.030);
const lunette=(p,t,z)=>t<4.6?-1:smin(B.gout(clamp(z,-.8,2))-.070-p[0],smin(z-.70,1.63-z,.05),.09);
const ZM=.655;// montant milieu
export const LUMZ=.36;
const CREME=new THREE.Color(1,.97,.92),VILLE={port:[1,.25],ruelles:[1,1],escaliers:[1,1],sardine:[.2,.3],corniche:[.5,0],calanques:[0,0],tunnel:[0,0],gare:[.7,.7]};// façades à droite, à gauche
export function createTaxi(scene){
 const P=new Forge(),D=new Forge(),V=new Forge(),N0=[0,0,0];P.mat=MT.nacre;V.mat=MT.vitre;const laque=(p)=>teinte(BLANC,1-.16*clamp((.36-p[1])/.18,0,1));
 // ---------- caisse : découpe ----------
 const Z=[...new Set([...lin(B.ZN,-2.14,5),...lin(-2.14,-1.74,9),...lin(-1.74,-.96,18),...lin(-.96,.94,30),...lin(.94,1.74,18),...lin(1.74,2.09,6),...lin(2.09,B.ZT,4)].map(z=>+z.toFixed(4)))],T=lin(0,12,54);
 const S=B.C;let tris=S.nappe(Z,T);const sec={},vide={},ouvre=(n,f,h)=>{const a=S.coupe(h?S.affine(tris,f,h):tris,f);sec[n]=a.E;vide[n]=a.I;tris=a.O};
 ouvre('arche',arche);ouvre('cuve',cuve);ouvre('phare',phare,.014);ouvre('ouie',ouie,.014);ouvre('naseau',naseau,.014);
 const peauE=S.nappe(lin(B.ZN,B.ZT,90),lin(1,12,44));const fente=(n,f)=>{sec[n+'0']=S.coupe(peauE,(p,t,z)=>.030-Math.abs(f(p,t,z))).I;const a=S.coupe(tris,(p,t,z)=>f(p,t,z)-J),b=S.coupe(tris,(p,t,z)=>f(p,t,z)+J);tris=b.O;sec[n]=b.E;return[a.I,a.F]};
 const[capI,capE]=fente('capot',capot),[malI,malE]=fente('malle',malle),[panI,panE]=fente('porte',porte);const fixe=tris;
 // ---------- pavillon : découpe ----------
 const KK=B.K;let kt=KK.nappe([...lin(-.86,-.10,18),...lin(-.10,.70,16).slice(1),...lin(.70,2.06,24).slice(1)],lin(0,8,34));
 {const c=new Map(),h=p=>{const k=p[0].toFixed(5)+p[2].toFixed(5);let v=c.get(k);if(v===undefined)c.set(k,v=B.sol(p[0],p[2]));return v};kt=KK.coupe(kt,p=>p[1]-h(p)+.006).I}
 const vitre=(f,h=.022)=>{const a=KK.coupe(KK.affine(kt,f,.030),f);kt=a.O;const b=KK.coupe(a.I,(p,t,z)=>f(p,t,z)-h);return{bord:b.O,verre:b.I,E:a.E,F:b.F,tout:a.I}};
 const vP=vitre(pareb,.020),vL=vitre(lat,.013),vR=vitre(lunette,.026);const toile=kt;
 const dev=(p,t,z)=>ZM-.024-z,der=(p,t,z)=>z-ZM-.024;
 for(const sg of[-1,1]){const os=sg>0?OS.porte:0,org=sg>0?[HX,0,HZ]:N0,W=teinte(BLANC);
  P.use(0,'nacre');pose(P,fixe,sg,laque);pose(P,capI,sg,laque);pose(P,malI,sg,laque);P.use(os,'nacre');pose(P,panI,sg,laque,{org});retour(P,panE,sg,.115,teinte(BLANC,.62),{org});if(sg>0){D.use(os,'mat');pose(D,panI,sg,0x1a1c20,{lift:-.03,dos:true,org});P.use(os,'nacre')}P.use(0,'nacre');
  retour(P,sec.arche,sg,.055,teinte(BLANC,.5));for(const[n,d,k]of[['cuve',.04,.6],['capot',.022,.10],['malle',.022,.10],['porte',.03,.10],['ouie',.05,.08],['naseau',.03,.08],['phare',.050,.30]])retour(P,sec[n],sg,d,teinte(BLANC,k));for(const E of[capE,malE])retour(P,E,sg,.016,teinte(BLANC,.5));
  // fonds sombres sous les fentes
  D.use(0,'mat');for(const n of['capot0','malle0','porte0'])pose(D,sec[n].filter(q=>q.every(v=>arche(v.p,v.t)<-.02&&cuve(v.p,v.t)<.01)),sg,0x0b0c0e,{lift:-.024});for(const n of['ouie','naseau'])pose(D,vide[n],sg,0x07080a,{lift:-.040});
  // toit et montants, ciel de toit
  P.use(0,'nacre');pose(P,toile,sg,W);D.use(0,'sellerie');pose(D,toile,sg,0x23262c,{lift:-.028,dos:true});
  // vitres : liseré noir émaillé puis verre ; la vitre avant droite est baissée
  const verre=(v,c,m=V)=>{D.use(0,'gloss');pose(D,v.bord,sg,NOIR,{lift:-.0015});pose(D,v.bord,sg,NOIR,{lift:-.006,dos:true});m.use(0,'vitre');pose(m,v.verre,sg,c,{lift:-.002})};
  verre(vP,0x9fc0c8);verre(vR,0x39464c);retour(D.use(0,'gloss'),vP.E,sg,.012,NOIR);retour(D,vR.E,sg,.012,NOIR);retour(D,vL.E,sg,.022,NOIR);
  {const q=KK.coupe(vL.bord,der).I,a=KK.coupe(vL.bord,dev).I,m=KK.coupe(KK.coupe(vL.tout,der).O,dev).O,vq=KK.coupe(vL.verre,der).I,va=KK.coupe(vL.verre,dev).I;D.use(0,'gloss');pose(D,q,sg,NOIR,{lift:-.0015});pose(D,m,sg,NOIR,{lift:-.001});pose(D,m,sg,NOIR,{lift:-.02,dos:true});V.use(0,'vitre');pose(V,vq,sg,0x39464c,{lift:-.002});if(sg<0){D.use(0,'gloss');pose(D,a,sg,NOIR,{lift:-.0015});pose(V.use(0,'vitre'),va,sg,0x7f9aa2,{lift:-.002})}}
  // ---------- phares : deux lames ----------
  {D.use(0,'gloss');pose(D,vide.phare,sg,0x0b0d10,{lift:-.046});const lame=(d,h,x0,x1,l,m,c)=>{const f=(p,t)=>{const x=p[0],y=.566+.115*(x-.42)+d*(1-.35*sm(.62,.42,x));return smin(h-Math.abs(p[1]-y),Math.min(x-x0,x1-x),.004)};D.use(0,m);pose(D,S.coupe(S.affine(vide.phare,f,.007,false),f).I,sg,c,{lift:l})};
   lame(.0135,.0042,.425,.790,-.010,'blade',[1,.985,.95]);lame(-.0125,.0036,.470,.782,-.010,'blade',[1,.985,.95]);
   for(let k=0;k<3;k++){const x=.555+k*.082,r=S.resout(-2.0,8,p=>[p[0]-x,p[1]-(.567+.115*(x-.42))]),p=S.S(...r),n=S.nS(...r);D.use(0,'phare2').ell((p[0]-n[0]*.030)*sg,p[1]-n[1]*.030,p[2]-n[2]*.030,.022,.0085,.012,[.78,.84,.92],12,7)}
   V.use(0,'vitre');pose(V,vide.phare,sg,0x1c2328,{lift:-.001})}
  // ---------- le liseré bleu ciel ----------
  {const yl=z=>B.pli(z)+.004-.055*Math.pow(1-sm(-.74,.35,z),1.6),f=(p,t)=>{if(t>7.6||t<4||p[2]<-.735||p[2]>2.1)return-1;const s=(yl(p[2]+.01)-yl(p[2]-.01))/.02;return.0068*(.55+.45*sm(-.74,.2,p[2]))-Math.abs(p[1]-yl(p[2]))/Math.hypot(1,s)};
   for(const[t,o,g]of[[fixe,0,N0],[panI,os,org]]){P.use(o,'aplat');pose(P,S.coupe(S.affine(t.filter(q=>q[0].t<8.2&&q[0].t>3.5),f,.013,false),f).I,sg,CIEL,{lift:.0010,org:g})}}
  // poignée affleurante, trappe
  {const f=p=>p[0]<.7?-1:Math.min(.0125-Math.abs(p[1]-.665-.02*(p[2]-.5)),.075-Math.abs(p[2]-.535));const pc=(k,l,c,m)=>{const a=S.coupe(S.affine(panI.filter(q=>q[0].t<8),(p,t)=>f(p)-k,.012,false),(p,t)=>f(p)-k).I;(m==='nacre'?P:D).use(os,m);pose(m==='nacre'?P:D,a,sg,c,{lift:l,org})};pc(0,.0008,0x15171a,'gloss');pc(.0035,.0045,BLANC,'nacre')}
  // rétroviseur : pied noir, coque blanche
  {const x=.775,y=.812,z=-.250;D.use(os,'gloss').tube([[x*sg-org[0],y-org[1]-.015,z-org[2]],[(x+.050)*sg-org[0],y+.030-org[1],z-.004-org[2]],[(x+.105)*sg-org[0],y+.058-org[1],z-.010-org[2]]],t=>.017-.006*t,NOIR,8);
   const cx=(x+.150)*sg-org[0],cy=y+.078,cz=z-org[2];P.use(os,'nacre').grid(18,12,(u,v)=>{const a=u*Math.PI*2,b=v*Math.PI*.5,c=Math.cos(b),q=pwr(Math.cos(a),.75)*c,h=pwr(Math.sin(a),.75)*c;return[cx+q*.098*(1+.08*h)*1,cy+h*.050+.006*q*sg,cz+.030-Math.sin(b)*.095]},W,{wrapU:true,out:[cx,cy,cz+.03]});D.use(os,'gloss').grid(18,1,(u,v)=>{const a=u*Math.PI*2,q=pwr(Math.cos(a),.75),h=pwr(Math.sin(a),.75),k=v?.86:1;return[cx+q*.098*k,cy+h*.050*k+.006*q*sg,cz+.030+(v?.004:0)]},NOIR,{wrapU:true,nf:()=>[0,0,1]}).use(os,'usine').grid(18,1,(u,v)=>{const a=u*Math.PI*2,q=pwr(Math.cos(a),.75),h=pwr(Math.sin(a),.75),k=v?0.001:.86;return[cx+q*.098*k,cy+h*.050*k+.006*q*sg,cz+.0335]},0x9fb8c6,{wrapU:true,nf:()=>[0,0,1]});P.use(os,'aplat')}
  // ---------- passages de roue ----------
  for(const[c,y,R]of[[B.W.zf,B.W.rf,B.W.Rf],[B.W.zr,B.W.rr,B.W.Rr]]){const bx=lin(0,1,18).map(u=>{const a=-.30+(Math.PI+.6)*u,z=c-Math.cos(a)*(R+.014),Y=y+Math.sin(a)*(R+.014),yy=clamp(Y,.27,.72),p=S.S(...B.flanc(z,yy));return[Math.abs(p[2]-z)+Math.abs(p[1]-yy)<.004?p[0]-.010:.66,Math.max(.212,Y+.001),z]});D.use(0,'mat').grid(18,1,(u,v)=>{const q=bx[Math.round(u*18)];return[(v?q[0]:.600)*sg,q[1],q[2]]},0x0b0b0d,{dans:[.75*sg,y,c]});D.disc([.602*sg,y,c],[sg,0,0],R-.003,0x08080a,24)}
  // bas de caisse
  D.use(0,'satine').grid(26,5,(u,v)=>{const z=-.955+1.885*u,x=S.S(z,2)[0],e=Math.min(1,u*16,(1-u)*16),a=-.5*Math.PI+v*Math.PI;return[(x-.030+.050*Math.cos(a)*(.3+.7*e))*sg,.158+.020*Math.sin(a),z]},0x101215,{out:[.4*sg,.15,0]})}
 for(const[Zb,k]of[[B.ZN,-1],[B.ZT,1]])for(const sg of[-1,1]){const q=B.bride(Zb,k);P.use(0,'nacre').grid(40,1,(u,v)=>{const p=q(.13+.42*u,v);return[p[0]*sg,p[1],p[2]]},teinte(BLANC),{nf:()=>[0,0,k]})}
 // ---------- bouclier avant ----------
 {const F=B.V,bouche=(p)=>smin(.048+.012*(p[0]/.6)**2-Math.abs(p[1]-.266-.006*(p[0]/.6)**2),(.575-.30*(p[1]-.26)-p[0]),.035),prise=(p)=>smin(smin(p[0]-.625+.18*(p[1]-.30),.700-p[0],.02),.068-Math.abs(p[1]-.318),.03);let t=F.nappe(lin(0,1,36),lin(0,10,26));const a=F.coupe(F.affine(t,bouche,.022),bouche),b=F.coupe(F.affine(a.O,prise,.020),prise);t=b.O;const bas=F.coupe(t,p=>.196-p[1]);
  for(const sg of[-1,1]){P.use(0,'nacre');pose(P,bas.O,sg,laque);D.use(0,'gloss');pose(D,bas.I,sg,0x101215);retour(P,a.E,sg,.045,teinte(BLANC,.42));retour(P,b.E,sg,.035,teinte(BLANC,.42));D.use(0,'mat');pose(D,a.I,sg,0x060708,{lift:-.075});pose(D,b.I,sg,0x060708,{lift:-.034});
   D.use(0,'gloss');for(const y of[.238,.256,.274,.292])D.tube(lin(0,1,14).map(u=>{const x=.585*u;return[x*sg,y,B.zV(x,y)+.030]}),.0036,0x1b1e22,5)}
  // plaque
  const zp=B.ZN-.020;D.use(0,'verni').box(0,.398,zp-.004,.400,.080,.010,0xf6f5ee,.003);D.use(0,'noir').box(0,.398,zp+.002,.414,.094,.010,0x14161a,.004);D.use(0,'verni');texte(D,'VI 13 TE',0,.398,zp-.0085,.050,.027,.0145,.0085,0x14161a,-1);
  // lame basse
  D.use(0,'gloss').grid(60,3,(u,v)=>{const k=Math.round(v*3),q=1-Math.pow(Math.abs(u*2-1),7),x=(u*2-1)*(B.largeurAv+.03+.004*q);return[x,[.176,.163,.150,.146][k],B.zAv(Math.abs(x))+[.010,-.026*q-.024,-.022*q-.022,.30][k]]},0x101215,{out:[0,.156,-1.4]})}
 // ---------- poupe ----------
 {const F=B.Q,FE=(p)=>{const x=p[0],y=.792+.012*(x/.8)**2;return smin(.0275*(1-.42*sm(.55,.30,x))-Math.abs(p[1]-y),smin(x-.300-.5*(p[1]-y),.822-x,.02),.018)},PL=(p)=>smin(.078-Math.abs(p[1]-.560),.268+.25*(p[1]-.56)-p[0],.03),BAS=(p)=>smin(.468-.075*sm(.50,.8,p[0])-p[1],.745-p[0],.07),SIL=(p)=>smin(.0046-Math.abs(p[1]-.792),.345-p[0],.002);
  let t=F.nappe(lin(0,1,46),lin(0,10,34));const a=F.coupe(F.affine(t,FE,.016),FE),a2=F.coupe(F.affine(a.O,SIL,.0055),SIL),b=F.coupe(F.affine(a2.O,PL,.024),PL),c=F.coupe(b.O,BAS);
  for(const sg of[-1,1]){P.use(0,'nacre');pose(P,c.O,sg,laque);retour(P,a.E,sg,.034,teinte(BLANC,.05));retour(P,b.E,sg,.022,teinte(BLANC,.6));D.use(0,'gloss');pose(D,a2.I,sg,0x08090b,{lift:-.010});retour(D,a2.E,sg,.010,0x08090b);P.use(0,'nacre');retour(P,c.E,sg,.03,teinte(BLANC,.4));P.use(0,'nacre');pose(P,b.I,sg,teinte(BLANC,.93),{lift:-.022});D.use(0,'gloss');pose(D,a.I,sg,0x120506,{lift:-.032});pose(D,c.I,sg,0x0e1013,{lift:-.022});
   const lame=(d,h,x0,x1,l,m,col)=>{const f=p=>{const x=p[0],y=.792+.012*(x/.8)**2+d*(1-.45*sm(.55,.30,x));return smin(h-Math.abs(p[1]-y),Math.min(x-x0,x1-x),.004)};D.use(0,m);pose(D,F.coupe(F.affine(a.I,f,.007,false),f).I,sg,col,{lift:l})};lame(.0118,.0046,.322,.812,-.006,'feu',[1,.035,.02]);lame(-.0118,.0046,.345,.812,-.006,'feu',[1,.035,.02]);V.use(0,'vitre');pose(V,a.I,sg,0x7a1a1c,{lift:-.001});
   // échappements, ailettes, catadioptre
   {const x=.500,y=.318,z=B.zQ(.5,.33)+.030;D.use(0,'usine').lathe([[.034,-.10],[.036,.012],[.0395,.020],[.0445,.018],[.0455,.0],[.044,-.10]].reverse(),0xaeb4ba,24,{axis:'z',x:x*sg,y,z,sx:1.55});D.use(0,'mat').disc([x*sg,y,z-.03],[0,0,1],.055,0x040405,18,.036)}
   for(const x of[.12,.30])D.use(0,'gloss').box(x*sg,.275,B.zQ(x,.33)-.045,.012,.090,.16,0x16181c,.004);D.use(0,'feu').box(.700*sg,.452,B.zQ(.70,.452)-.002,.09,.010,.008,[.5,.02,.015],.003)}
  const zp=B.zQ(0,.56)-.016;D.use(0,'verni').box(0,.560,zp+.004,.440,.098,.010,0xf6f5ee,.003);D.use(0,'noir').box(0,.560,zp,.456,.114,.008,0x14161a,.004);D.use(0,'verni');texte(D,'VI 13 TE',0,.560,zp+.0085,.060,.032,.017,.0102,0x14161a,1);
  // dessous
  D.use(0,'mat').grid(1,1,(u,v)=>[(u-.5)*1.30,.158,-1.95+v*3.85],0x0a0a0c,{nf:()=>[0,-1,0]}).grid(28,1,(u,v)=>{const x=(u*2-1)*.60;return[x,.158+.108*v,v?B.zQ(x,.272)-.012:1.66]},0x0a0a0c,{out:[0,.8,.6]})}
 // fond plein : c'est lui qui porte l'ombre de la caisse
 P.use(0,'mat').grid(1,6,(u,v)=>{const z=-2.02+3.98*v;return[(u-.5)*(1.62-.24*Math.pow(Math.abs(z)/2.02,6)),.200,z]},0x0a0a0c,{nf:()=>[0,-1,0]});P.use(0,'nacre');
 // essuie-glaces, becquet, antenne
 {D.use(0,'mat');for(const[x0,x1,d]of[[-.42,.06,.0],[.10,.56,.0]]){const q=(x,z)=>{const r=KK.resout(-.7,6,p=>[p[2]-z,p[0]-Math.abs(x)]),p=KK.S(...r),n=KK.nS(...r);return[x,p[1]+n[1]*.012,p[2]+n[2]*.012]};D.tube(lin(0,1,10).map(u=>{const x=x0+(x1-x0)*u;return q(x,-.690+.42*x*x-.1*x*x*x*x+.075*u)}),.0052,0x0d0e10,5)}}
 D.pJ=D.I.length/3|0;
 // ---------- habitacle ----------
 {const bk=z=>B.base(clamp(z,-.6,2))-.066;
  D.use(0,'mat').box(0,.176,.10,1.40,.02,1.45,0x15171b).box(0,.170,-.62,1.24,.02,.36,0x15171b).grid(12,1,(u,v)=>{const x=(u*2-1)*.72;return[x,.17+.62*v,-.74+.40*x*x]},0x101216,{nf:()=>[0,0,1]});
  for(const s of[-1,1]){// contre-portes et custodes
   const os=s>0?OS.porte:0,org=s>0?[HX,0,HZ]:N0,pan=(z0,z1,o,g,n)=>D.use(o,'sellerie').grid(n,5,(u,v)=>{const z=z0+(z1-z0)*u,y=.80-.60*v,b=Math.sin(Math.min(1,v*1.9)*Math.PI);return[(bk(z)-.012-.030*b)*s-g[0],y-g[1],z-g[2]]},(u,v)=>teinte(v<.12?NUIT:v<.52?CUIR:0x1a1d23),{dans:[0,.5-g[1],.1-g[2]]});pan(-.42,.66,os,org,10);if(s>0)for(const n of[1,-1])D.use(os,'sellerie').grid(3,8,(u,v)=>{const y=.80-.57*v,a=bk(.66)-.012-.030*Math.sin(Math.min(1,(.80-y)/.6*1.9)*Math.PI),b=S.S(...B.flanc(.66,y))[0]-.05;return[a+(Math.max(a,b)-a)*u-org[0],y-org[1],.66-org[2]]},0x24272c,{nf:()=>[0,0,n]});pan(.66,1.60,0,N0,8);pan(-.62,-.42,0,N0,2);D.use(os,'satin').box((bk(.1)-.052)*s-org[0],.66,.10-org[2],.010,.014,.16,ACIER,.004);D.use(os,'sellerie').box((bk(.2)-.055)*s-org[0],.585,.20-org[2],.045,.040,.36,CUIR2,.018)}
  // tunnel, levier
  D.use(0,'sellerie').grid(12,6,(u,v)=>{const z=-.52+1.05*u,a=v*Math.PI;return[Math.cos(a)*.115,.18+(.235+.03*Math.sin(u*3))*Math.pow(Math.sin(a),.4),z]},teinte(NUIT),{out:[0,.2,0]});D.use(0,'gloss').box(0,.428,-.06,.12,.010,.30,0x0b0c0f,.004);D.use(0,'satin').limb([0,.43,-.08],[0,.515,-.065],.007,.006,ACIER,8,1).ell(0,.535,-.062,.024,.026,.024,0xdfe3e6,14,10);
  // planche de bord
  D.use(0,'sellerie').grid(32,8,(u,v)=>{const x=(u*2-1)*.70,z0=-.748+.42*x*x-.10*x*x*x*x,b=v<.5?v/.5:1,c=v<.5?0:(v-.5)/.5;return[x,.838-.018*(x/.7)**2+.018*Math.sin(b*2.6)-.20*Math.pow(c,.85),Math.max(z0,z0+.02+(.448-.135*(x/.7)**2)*b-.07*c)]},(u,v)=>teinte(v>.60?CUIR:0x111318),{out:[0,.45,-.9]});
  D.use(0,'satin').tube(lin(0,1,28).map(u=>{const x=(u*2-1)*.62,z0=-.748+.42*x*x-.10*x*x*x*x;return[x,.800-.018*(x/.7)**2,z0+.02+(.448-.135*(x/.7)**2)+.004]}),.0036,ACIER,5);
  D.use(0,'gloss').at(-.36,.842,-.255,-.20,0,0).box(0,0,0,.30,.088,.030,0x06070a,.010);D.use(0,'lueur');for(const s of[-1,1]){for(let i=0;i<9;i++){const a=-2.3+i*.5;D.limb([s*.080+Math.sin(a)*.026,Math.cos(a)*.026,.0165],[s*.080+Math.sin(a)*.033,Math.cos(a)*.033,.0165],.0014,.0014,i>6?[1,.2,.1]:[.75,.92,1],4,1)}D.limb([s*.080,0,.017],[s*.080-.020,.013,.017],.0017,.0010,[1,.35,.15],4,1)}D.off();
  D.use(0,'gloss').at(.02,.845,-.265,-.16,0,0).box(0,0,0,.20,.090,.030,0x0a0c10,.010).off();D.use(0,'lueur');texte(D,'VITE',.02,.846,-.244,.038,.030,.012,.0060,[1,.55,.14],1);
  // baquets de cuir
  for(const s of[-1,1]){const x=.37*s;D.use(0,'sellerie').at(x,.255,.24,.10,0,0).box(0,0,0,.40,.13,.50,CUIR,.05);for(const k of[-1,1])D.limb([k*.195,.045,-.20],[k*.200,.060,.20],.046,.054,CUIR2,10,3);D.off();
   D.at(x,.555,.560,.30,0,0);D.box(0,0,0,.36,.60,.11,CUIR,.05);for(const k of[-1,1])D.limb([k*.196,-.25,-.045],[k*.192,.16,-.040],.052,.042,CUIR2,10,3);D.box(0,.345,.0,.25,.15,.09,CUIR,.045);D.use(0,'aplat');for(let i=0;i<5;i++)D.tube([[-.135,-.19+i*.082,-.0565],[0,-.195+i*.082,-.0600],[.135,-.19+i*.082,-.0565]],.0028,0x5c321b,4);D.use(0,'sellerie').grid(8,5,(u,v)=>{const a=(u-.5)*Math.PI;return[Math.sin(a)*(.245-.08*Math.pow(v,4)),-.30+.70*v,.012+.060*Math.pow(Math.max(0,Math.cos(a)),.6)]},0x1b1d22,{out:[0,0,-.3]}).off()}
  // plage arrière
  D.use(0,'sellerie').grid(8,8,(u,v)=>{const z=.80+.86*v,x=(u*2-1)*(bk(z)+.05);return[x,.775+.095*v-.02*Math.pow(Math.abs(u*2-1),3)*0,z]},0x17191e,{out:[0,-1,1]}).grid(8,1,(u,v)=>[(u*2-1)*.68,.20+.575*v,.80],0x17191e,{nf:()=>[0,0,-1]});
  // la valise du client, posée sous la lunette
  D.use(OS.valise,'cuir').at(.16,.905,1.12,.08,.18,0).box(0,0,0,.44,.135,.28,0xa9582c,.028);for(const x of[-.13,.13])D.box(x,0,0,.028,.142,.288,0x5e2e16,.006);D.use(0,'satin').off()}
 // rétroviseur intérieur et petite sardine
 D.use(0,'usine').box(0,1.120,-.0335,.186,.040,.002,0x9fb8c6,.001);D.use(0,'gloss').box(0,1.120,-.045,.20,.052,.022,NOIR,.012).limb([0,1.13,-.06],[0,1.165,-.09],.008,.008,NOIR,6,1);
 D.use(OS.pend,'satin').limb([0,0,0],[0,-.050,0],.0016,.0016,0xd9d2c0,4,1).lathe([[.001,-.060],[.009,-.068],[.014,-.085],[.012,-.108],[.005,-.126],[.002,-.130]].reverse(),0xb8d3e4,10,{sz:.6});D.use(null,'aplat').grid(1,2,(u,v)=>[(v-.5)*.030*u,-.128-.020*u,0],CIEL).grid(1,2,(u,v)=>[(v-.5)*.030*u,-.128-.020*u,-.0005],CIEL,{flip:true});
 // volant
 D.use(OS.volant,'sellerie');{const L=[];for(let i=0;i<32;i++){const a=i/32*Math.PI*2;L.push([Math.cos(a)*.168,Math.max(-.134,Math.sin(a)*.160),0])}D.tube(L,.0145,0x14161b,8,true);D.use(null,'satin');for(const s of[-1,1])D.limb([s*.03,-.004,-.012],[s*.158,.006,0],.012,.008,0x8b939b,8,1);D.limb([0,-.02,-.012],[0,-.128,0],.011,.009,0x8b939b,8,1);D.use(null,'gloss').ell(0,0,-.004,.046,.040,.020,0x0e1014,14,8);D.use(null,'mat').limb([0,0,-.02],[0,-.02,-.20],.020,.024,0x14161b,8,1)}
 D.pI=D.I.length/3|0;D.par=[D.I.length/3|0];
 // ---------- roues : cinq branches doubles ----------
 for(let k=0;k<4;k++){const av=k<2,sg=k%2?1:-1,R=av?B.W.rf:B.W.rr,l=av?.118:.140,q=R/.345,F=D;
  const lt=(A,c,m,n=44)=>{F.use(1+k,m);const L=A.map(([r,x])=>[r*q,x*sg]);F.lathe(sg>0?L.reverse():L,c,n,{axis:'x'})};
  lt([[.268,l-.010],[.276,l+.003],[.292,l+.005],[.318,l-.004],[.336,l-.020],[.3445,l-.046],[.345,0],[.3445,-l+.05],[.334,-l+.02],[.30,-l],[.26,-l]],0x141417,'gomme',48);
  F.use(1+k,'gomme');for(const x of[-.050,-.017,.017,.050])F.lathe([[R*.9995+.0002,x-.0045],[R*1.0010,x],[R*.9995+.0002,x+.0045]],0x060607,40,{axis:'x'});
  lt([[.2,-l+.02],[.246,-l+.03],[.249,l-.045],[.258,l-.016],[.262,l-.012]],0x24272c,'fonce',48);lt([[.256,l-.018],[.262,l-.0045],[.270,l-.0015],[.2745,l-.006]],0xe2e6e9,'usine',56);
  // disque ventilé
  lt([[.055,.004],[.202,.004],[.206,-.004],[.202,-.012]],0x8b9197,'acier',40);F.use(1+k,'mat');for(let i=0;i<30;i++){const a=i*Math.PI/15,r=(.105+.030*(i%3))*q;F.disc([.0048*sg,Math.cos(a)*r,Math.sin(a)*r],[sg,0,0],.0050,0x17191c,6)}F.disc([-l*.45*sg,0,0],[sg,0,0],.25*q,0x08080a,24);
  for(let i=0;i<5;i++)for(const d of[-1,1]){const a0=i/5*Math.PI*2;F.use(1+k,'usine').grid(9,8,(u,v)=>{const r=(.040+.219*u)*q,an=a0+d*(.215-.045*u+.055*u*u),w=.0135-.0030*Math.sin(u*Math.PI)+.0045*u*u*u,b=(v+.0625)*Math.PI*2,c=pwr(Math.cos(b),.45)*w,s=pwr(Math.sin(b),.5),x=l-.052+.040*Math.pow(u,1.7)+(s>0?0:s*(.030-.010*u)),n=[-Math.sin(an),Math.cos(an)];return[x*sg,Math.cos(an)*r+n[0]*c,Math.sin(an)*r+n[1]*c]},(u,v)=>{const s=Math.sin((v+.0625)*Math.PI*2);return teinte(s>.2?0xe6eaed:0x3b4046)},{wrapV:true,out:[(l-.065)*sg,Math.cos(a0+d*.21)*.15,Math.sin(a0+d*.21)*.15]})}
  lt([[.066,l-.090],[.066,l-.058],[.060,l-.049],[.034,l-.047]],0xc3c9ce,'usine',28);lt([[.031,l-.050],[.030,l-.042],[.022,l-.038],[.0,l-.037]],0x15171a,'gloss',24);for(let i=0;i<5;i++){const a=(i+.5)/5*Math.PI*2;F.use(1+k,'mat').disc([(l-.0465)*sg,Math.cos(a)*.048,Math.sin(a)*.048],[sg,0,0],.0072,0x17191c,8)}
  // étrier (os qui ne tourne pas)
  F.use(OS.etr+k,'fonce').grid(10,6,(u,v)=>{const a=(av?.25:-.25)+(u-.5)*1.05,b=v*Math.PI*2,r=(.180+.028*Math.sin(b))*q;return[(.010+.030*Math.cos(b))*sg,Math.sin(a)*r,(av?1:-1)*Math.cos(a)*r]},0x4a5057,{wrapV:true,out:[.01*sg,0,(av?1:-1)*.18]})}
 D.par.push(D.I.length/3|0);
 // ---------- lumineux ----------
 {const w=.285,y0=.026,h=.150,prof=v=>.058-.012*v,bx=(u,v)=>{const a=u*Math.PI*2,e=v,c=pwr(Math.cos(a),.22),s=pwr(Math.sin(a),.30),r=e>.86?Math.sqrt(Math.max(0,1-((e-.86)/.14)**2)):1;return[c*(w-.020*e)*(.93+.07*r),y0+h*(e>.86?.86+.14*Math.sin((e-.86)/.14*Math.PI/2):e),s*prof(e)*(.62+.38*r)]};
  D.use(OS.lum,'enseigne').grid(48,14,bx,0xfff3da,{wrapU:true,out:[0,.10,0]});D.use(OS.lum,'enseigne').grid(20,2,(u,v)=>[(u*2-1)*(w-.022)*.93,y0+h,(v*2-1)*.028],0xfff3da,{nf:()=>[0,1,0]});
  D.use(OS.lum,'gloss').grid(40,3,(u,v)=>{const a=u*Math.PI*2,k=[1.02,1.03,1.0,.96][Math.round(v*3)];return[pwr(Math.cos(a),.25)*(w+.004)*k,[.030,.024,.004,-.030][Math.round(v*3)],pwr(Math.sin(a),.35)*.064*k]},NOIR,{wrapU:true,out:[0,0,0]});
  D.use(OS.lum,'gloss');for(const d of[-1,1])texte(D,'TAXI',0,.100,d*.0565,.092,.072,.034,.0185,0x0b0d12,d)}
 D.cnt=[D.I.length/3|0];buildHuman(D,OS.chauffeur,{peau:0xd99a6c,haut:0xf4ede0,bas:0x2b3550,manches:'courtes',cheveux:0x2a1d16,chapeau:'casquette',teinteChapeau:0x24395c,visiere:0x16243c,moustache:1,gros:1.06,bretelles:0x3f6f9e,nez:.004});
 D.cnt.push(D.I.length/3|0);buildHuman(D,OS.client,{detail:2,peau:0xf0b58c,haut:0xfffaf0,bas:0xeed9b0,veste:0xf3e2bf,revers:0xd3ae76,manches:'longues',cheveux:0x7a4a22,coupe:'houppe',moustache:2,chapeau:'paille',teinteChapeau:0xf0d28e,ruban:0xd9402e,objet:'valise',teinteObjet:0xb5552c,nez:.007,nezR:0xeb9c78,sourcil:.008,bouche:1,chaussures:0x8a4a24,gros:1.06});
 // nœud papillon (os à part : il se met de travers) et cheveux en pétard (cachés sous le chapeau jusqu'à l'arrivée)
 D.base=0;D.off();D.use(OS.noeud,'tissu');for(const k of[-1,1])D.at(k*.052,0,0,0,0,k*.16).ell(0,0,0,.054,.037,.018,0xd9402e,9,6).off();D.ell(0,0,-.008,.016,.019,.016,0xb93222,7,5);
 D.use(OS.epi,'mat');for(let i=0;i<26;i++){const a=i*2.399,h=1-(i+.5)/26*.86,q=Math.sqrt(1-h*h),dx=Math.cos(a)*q,dz=Math.sin(a)*q;if(dz<-.62&&h<.42)continue;const l=.085+.055*((i*7)%5)/4,x=dx*.095,y=.165+h*.095,z=.016+dz*.095,b=.35*Math.sin(i*2.1);D.limb([x,y,z],[x+dx*l*1.05+b*.05,y+h*l+.03,z+dz*l*1.05+.02*Math.cos(i)],.031,.004,i%3?0x7a4a22:0x8f5a2b,6,2)}
 // ---------- maillages ----------
 const rig=new Rig(OS.n),peint=actorMat({physical:true,clearcoat:1,clearcoatRoughness:.15,ior:1.62,envMapIntensity:1.05}),div=actorMat({envMapIntensity:1.1}),ver=actorMat({transparent:true,opacity:.34,envMapIntensity:1.7,depthWrite:false,side:THREE.DoubleSide});
 // reflets de la rue : façades, fenêtres et lampes du tunnel défilent dans le vernis (rayon réfléchi coupé avec les deux bords de la rue)
 const uR={uRue:{value:new THREE.Vector4(0,-1,6,6)},uVil:{value:new THREE.Vector4(0,1,0,0)},uAmbR:{value:new THREE.Color(1,1,1)}},av=peint.onBeforeCompile;
 peint.onBeforeCompile=s=>{av(s);Object.assign(s.uniforms,uR);s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform vec4 uRue,uVil;uniform vec3 uAmbR;float hR(float n){return fract(sin(n*12.9898)*43758.5453);}`).replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
{vec3 R=normalize(reflect(-geometryViewDir,geometryClearcoatNormal)*mat3(viewMatrix)),wp=((vec4(-vViewPosition,1.)-viewMatrix[3])*viewMatrix).xyz;vec2 Tg=uRue.xy,Nn=vec2(-Tg.y,Tg.x);float sR=dot(R.xz,Nn),aR=dot(R.xz,Tg),cote=step(0.,sR),dR=mix(uRue.w,uRue.z,cote)/max(abs(sR),.03),hh=wp.y-uVil.w+R.y*dR,aa=dot(wp.xz,Tg)+aR*dR;
float ce=aa/6.5+cote*31.,ci=floor(ce),q=hR(ci),fl=.05+dR*.004,H=6.4+1.6*sin(ce*.9)*smoothstep(26.,9.,dR),fd=max(fwidth(ce)*3.,fwidth(hh)/2.9),mk=smoothstep(H+.5+fl*6.,H-.5-fl*6.,hh)*mix(uVil.y,uVil.x,cote)*exp(-dR*.018)*.62;
vec3 fa=mix(mix(vec3(.80,.42,.20),vec3(.86,.70,.44),q),vec3(.80,.52,.46),step(.72,q)*0.);fa=mix(fa,vec3(.80,.62,.44),.55);vec2 wi=abs(fract(vec2(ce*3.,hh/2.9))-.5);float fe=smoothstep(.21+fl,.21-fl,wi.x)*smoothstep(.30+fl,.30-fl,wi.y)*step(.0,hh);fa=mix(fa,vec3(.10,.15,.18),fe*.6*smoothstep(.30,.06,fd)*smoothstep(26.,9.,dR));fa*=.75+.25*smoothstep(.0,.03,fract(ce))*smoothstep(1.,.97,fract(ce));
fa=mix(vec3(.34,.28,.21),fa,smoothstep(-.25,.25,hh));fa*=uAmbR;{float so=smoothstep(.04,-.30,R.y)*.9;vec3 sl=vec3(.24,.205,.165)*uAmbR*(1.-.7*uVil.z);clearcoatRadiance=mix(clearcoatRadiance,sl,so);radiance=mix(radiance,sl,so*.85);}clearcoatRadiance=mix(clearcoatRadiance,fa,mk);{float mf=smoothstep(11.5,4.,hh)*mix(uVil.y,uVil.x,cote)*exp(-dR*.018);radiance=mix(radiance,vec3(.74,.57,.40)*uAmbR,mf*.5);}
if(uVil.z>.01&&R.y>.02){float tc=(4.6-(wp.y-uVil.w))/R.y,la=fract((dot(wp.xz,Tg)+aR*tc)/8.),ll=abs(dot(wp.xz-cameraPosition.xz,Nn)*0.+sR*tc);clearcoatRadiance+=vec3(1.,.62,.26)*5.*uVil.z*smoothstep(.16,.04,abs(la-.5))*smoothstep(1.5,.4,ll);}}`)};peint.customProgramCacheKey=()=>'nacre';
 peint.shadowSide=THREE.DoubleSide;// capot et toit portent ombre eux aussi : une ombre pleine, collée aux roues
 const grp=new THREE.Group();grp.name='taxi';const omb=[D.par[0]*3,D.I.length-D.par[0]*3];const m1=rig.mesh(P.geometry(),peint),m2=rig.mesh(D.geometry(),div),m3=rig.mesh(V.geometry(),ver,{cast:true,receive:false});m1.name='taxi:laque';m2.name='taxi:divers';m3.name='taxi:vitres';m3.renderOrder=5;m2.ombre=omb;grp.add(m1,m2,m3);scene.add(grp);

 // ---------- animation ----------
 const sol=mm(),corps=mm(),A=mm(),Q=mm();const st={door:0,doorV:0,ax:0,az:0,avx:0,avz:0,lum:0,lumV:0,wr:[0,0,0,0],pvx:0,pvz:0,stop:0,braq:0,extraV:0,extra:0,rl:0,rlV:0,t:0,charge:0};
 const cp=newPose({scale:.90}),ZERO=()=>{for(const k in st)if(k!=='wr')st[k]=0;st.wr.fill(0)};
 return{group:grp,rig,sol,corps,st,rayons:[B.W.rf,B.W.rf,B.W.rr,B.W.rr],mats:[peint,div,ver],detailTris:[P,D,V].map(f=>f.I.length/3|0).concat(D.cnt,D.par,D.pJ,D.pI),tris:(P.I.length+D.I.length+V.I.length)/3,reset:ZERO,
  // ouvre : 0..1 ouverture voulue de la portière
  update(dt,G,ouvre){const c=G.car;st.t+=dt;if(dt>0){const ax=(c.vx-st.pvx)/dt,az=(c.vz-st.pvz)/dt;st.pvx=c.vx;st.pvz=c.vz;const ff=-Math.sin(c.yaw),fz=-Math.cos(c.yaw);let al=clamp(ax*ff+az*fz,-40,40),at=clamp(ax*-fz+az*ff,-40,40);const n=Math.max(1,Math.ceil(dt/.008)),h=dt/n;for(let i=0;i<n;i++){
    st.avx+=(-st.ax*150-st.avx*2.6-at*3.2+Math.sin(st.t*31)*c.speed*.16)*h;st.ax=clamp(st.ax+st.avx*h,-.8,.8);st.avz+=(-st.az*150-st.avz*2.6+al*3.0+Math.sin(st.t*24+1)*c.speed*.20)*h;st.az=clamp(st.az+st.avz*h,-.7,.7);
    st.extraV+=(-st.extra*150-st.extraV*9)*h;st.extra=clamp(st.extra+st.extraV*h,-.07,.05);st.rlV+=(-st.rl*120-st.rlV*7.5)*h;st.rl=clamp(st.rl+st.rlV*h,-.10,.10);
    if(ouvre!=null){st.doorV+=((ouvre-st.door)*260-st.doorV*22)*h;st.door=Math.max(0,st.door+st.doorV*h);if(st.door>=1.08){st.door=1.08;st.doorV*=-.3}}}}
   st.stop=damp(st.stop,(G.phase==='intro'||G.phase==='end'||c.brake>.1||(G.phase==='arrive'&&c.speed<14))?1:0,18,dt);div.uE.value.x=st.stop;div.uE.value.y=Math.max(G.tunnel,clamp((G.progress-.80)/.12,0,1));div.uE.value.z=1;
   // les roues avant se braquent franchement et progressivement
   st.braq=damp(st.braq,c.steer*(.56-.26*clamp(c.speed/40,0,1))-(c.drifting?clamp(c.slip,-.5,.5)*.6:0),14,dt);
   trs(sol,c.x,c.y+.036+(c.essieu||0),c.z,c.yaw,c.pitch,0);const roll=(c.roll+st.rl)*.80;trs(A,0,B.W.y+clamp(c.susp,-.060,.07)+st.extra*.8,0,0,(c.squat||0)*.9,roll);mul(Q,sol,A);trs(A,0,-B.W.y,0);mul(corps,Q,A);rig.set(0,corps);
   for(let k=0;k<4;k++){const av=k<2,sg=k%2?1:-1,dr=c.air&&c.airT>.05?-.05:0;st.wr[k]=damp(st.wr[k],dr,14,dt);trs(A,sg*(av?B.W.xf:B.W.xr),(av?B.W.rf:B.W.rr)+st.wr[k],av?B.W.zf:B.W.zr,av?-st.braq*.86:0,0,sg*.014);mul(Q,sol,A);rig.set(OS.etr+k,Q);const back=!av&&c.hand&&c.speed>6;trs(A,0,0,0,0,-(back?c.wheel*.15:c.wheel));mul(A,Q,A.slice());rig.set(1+k,A)}
   const put=(i,x,y,z,ry,rx,rz)=>{trs(A,x,y,z,ry,rx,rz);mul(Q,corps,A);rig.set(i,Q)};
   {const L=c.loc,z=G.zone,v=VILLE[z]||[.5,.5],k=dt>0?1-Math.exp(-2.5*dt):1;uR.uRue.value.set(L.tx,L.tz,Math.max(2,L.hw-L.lat+1.2),Math.max(2,L.hw+L.lat+1.2));const u=uR.uVil.value;u.x+=(v[0]*(1-G.tunnel)-u.x)*k;u.y+=(v[1]*(1-G.tunnel)-u.y)*k;u.z=G.tunnel;u.w=L.ground||0;if(scene.fog)uR.uAmbR.value.copy(scene.fog.color).multiplyScalar(1.15).lerp(CREME,.35)}
   put(OS.porte,HX,0,HZ,st.door*1.12,0,-st.door*.03);
   put(OS.pend,0,1.095,-.045,0,st.az*.8,-st.ax*.8);put(OS.lum,0,B.toit(LUMZ)+.004,LUMZ,0,0,0);
   put(OS.volant,-.37,.735,-.150,0,-.38,-c.steer*1.7);
   st.charge=G.phase==='intro'?0:(G.phase==='arrive'&&G.stopT!==undefined&&G.phaseT-G.stopT>.18)||(G.phase==='end'&&G.won)?0:1;if(st.charge)put(OS.valise,0,0,0,0,0,0);else rig.hide(OS.valise);
   // chauffeur
   const sw=clamp(c.steer,-1,1),g=clamp(-c.yawRate*c.speed*.006,-.25,.25);Object.assign(cp,{x:-.37,y:.345-.88*.90,z:.33,yaw:0,pitch:0,tp:-.24-st.extra*.8+(c.throttle-.5)*-.05,tr:-g*.8,ty:-sw*.12,hy:-sw*.45+(G.phase==='intro'||G.phase==='arrive'&&G.stopT!==undefined?-1.0:0),hp:.16+c.susp*.8,hr:g*.5,lLp:1.62,lRp:1.58,lLb:.42,lRb:.36,lLs:.10,lRs:.08,aLp:1.16+sw*.30,aRp:1.16-sw*.30,aLs:.05,aRs:.02,aLb:.44-sw*.30,aRb:.44+sw*.30,sq:1});setPose(rig,OS.chauffeur,cp,corps);
   grp.visible=true}}}
