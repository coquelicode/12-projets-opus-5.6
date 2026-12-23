// VIEUX-PORT, raccourci MARCHÉ, passe et sardine. (agent PORT)
import * as THREE from 'three';import {Kit,bande,bord,repere,teinte,melange,local} from './port_kit.js';import {uT} from './port_atlas.js';import {maison,aligne,MURS,VOLETS,rect,choc,auvent} from './port_maisons.js';import {bateau} from './port_bateaux.js';
import * as D from './port_decor.js';import {main,paths,zones,feats} from '../core/track.js';import {rng,lerp,noise2} from '../core/math.js';import {mk} from './ruelles.js';import {creePasse} from './port_sardine.js';
export const Y=2.46;
// dalles en carreaux de teintes légèrement variées
export function dallage(k,x0,z0,x1,z1,y,pas=9,mat='dalle',base=0xffffff,sauf){const nx=Math.max(1,Math.round((x1-x0)/pas)),nz=Math.max(1,Math.round((z1-z0)/pas));for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const a=lerp(x0,x1,i/nx),b=lerp(x0,x1,(i+1)/nx),c=lerp(z0,z1,j/nz),d=lerp(z0,z1,(j+1)/nz);if(sauf&&sauf((a+b)/2,(c+d)/2))continue;const t=.9+noise2(i*1.7+x0,j*1.7+z0)*.16;k.sol(mat,a,c,b,d,y,teinte(base,[t,t*.99,t*.97]))}}
export function murQuai(k,x0,z0,x1,z1,y,b=-2.6){// (x0,z0)→(x1,z1) avec l'eau du côté « dehors » du repère
 const F=repere(x1,z1,x0,z0,0),w=F.w,n=Math.max(1,Math.round(w/12));for(let i=0;i<n;i++){const a=w*i/n,c=w*(i+1)/n,t=.88+noise2(i*3.1,x0+z0)*.2;k.q('pierre',F(a,b,0),F(c,b,0),F(c,.5,0),F(a,.5,0),teinte(0x8f9a7a,t*.8));k.q('pierre',F(a,.5,0),F(c,.5,0),F(c,y-.34,0),F(a,y-.34,0),teinte(0xE4D6BC,t),{k:[.62,.62,1,1]})}
 const m=Math.max(1,Math.round(w/2.4));for(let i=0;i<m;i++){const a=w*i/m+.015,c=w*(i+1)/m-.015,t=.93+noise2(i*7.7,z0)*.12;k.fb(F,'pierreBlanche',a,c,y-.34,y+.06,-.75,.1,teinte(0xffffff,t),'ftkb')}
 return F}
export function createPort(scene,G,env){const k=new Kit(scene,'port'),R=rng(2024),occ=[];const M1=main,MA=paths.marche;const A={};
 // ---------- SOLS ----------
 k.lot='sol';
 dallage(k,-78,-440,16,-196,Y,9);dallage(k,-318.6,-440,-78,-350.6,Y,10);dallage(k,-318.6,-253.4,-78,-224,Y,10);dallage(k,-96,-224,-78,-210,Y,9);
 const pr=(mat,p,s0,s1,lift,si)=>{// chaussée pavée, dalles de rive, fils de pierre claire et rails d'acier incrustés
  bande(k,p,s0,s1,'pave',[[h=>-h+1.35,0,0xE9DFCF],[h=>-h*.42,0,0xD8CDBB],[0,0,0xE4DACA],[h=>h*.42,0,0xD8CDBB],[h=>h-1.35,0,0xE9DFCF]],{lift,si});
  for(const e of[-1,1]){const f=a=>h=>e*(h-a);const w=e>0?[f(1.35),f(-.02)]:[f(-.02),f(1.35)];bande(k,p,s0,s1,'dalle',[[w[0],0,0xF7EEDC],[w[1],0,0xF7EEDC]],{lift,si})}};
 pr('pave',M1,0,zones.port.s1+.6,.02);k.lot='sol2';
 for(const e of[-1,1]){bande(k,M1,0,421,'pierreBlanche',[[h=>e*(h-1.35)-.14,0,0xffffff],[h=>e*(h-1.35)+.14,0,0xffffff]],{lift:.045});for(const q of[1.15,2.35])bande(k,M1,0,421,'metal',[[e*q-.055,0,0xC9D0D6],[e*q+.055,0,0xC9D0D6]],{lift:.045,pas:3})}
 k.lot='sol';// marché : pavé plus chaud, bordé de terre cuite
 const horsMain=(x,z,s)=>{const q=M1.project(x,z,40,420,A);return q.dist>M1.hw(q.s)-.9};
 bande(k,MA,8,190,'pave',[[h=>-h,0,0xE9BE8E],[h=>-h*.5,0,0xF3D7AE],[0,0,0xEFCDA0],[h=>h*.5,0,0xF3D7AE],[h=>h,0,0xE9BE8E]],{lift:.05,si:horsMain});
 for(const e of[-1,1])bande(k,MA,30,176,'pierreBlanche',[[h=>e*(h-.35)-.13,0,0xD9674A],[h=>e*(h-.35)+.13,0,0xD9674A]],{lift:.075,si:(x,z,s)=>horsMain(x,z,s)});
 k.lot='sol2';// bordure basse au bord des chaussées
 const bordure=(p,s0,s1)=>{for(const e of[-1,1])for(let s=s0;s<s1-1;s+=2){const f=q=>{const a=p.at(q,e*(p.hw(q)+.62),{});return a};const a=f(s),b=f(Math.min(s+2,p.length-1)),mx=(a.x+b.x)/2,mz=(a.z+b.z)/2;if(bord(mx,mz)<.42||bord(a.x,a.z)<.42||bord(b.x,b.z)<.42)continue;const L=Math.hypot(b.x-a.x,b.z-a.z);k.box('pierreBlanche',mx,a.y-.15,mz,.36,.29,L-.04,Math.atan2(b.x-a.x,b.z-a.z),teinte(0xffffff,.92+R()*.1))}};
 bordure(M1,0,421);bordure(MA,20,190);
 // ---------- QUAIS ----------
 k.lot='quai';murQuai(k,-78,-253.4,-78,-350.6,Y);const FN=murQuai(k,-78,-350.6,-318.6,-350.6,Y);murQuai(k,-318.6,-253.4,-78,-253.4,Y);
 for(let z=-258;z>-348;z-=7.5)D.bitte(k,-77,Y+.06,z);for(let x=-84;x>-314;x-=8)D.bitte(k,x,Y+.06,-351.4);
 for(let z=-262;z>-346;z-=21){k.q('deco',[-77.95,.0,z],[-77.95,.0,z-.6],[-77.95,Y,z-.6],[-77.95,Y,z],0x9a5a3a,{cell:'G0'})}
 for(let x=-90;x>-312;x-=16){k.cyl('deco',x,1.0,-350.4,.42,.42,.24,9,0x23262a,{rx:1.571});}
 // ---------- MAISONS ----------
 const fais=(lot,o={})=>(F,c)=>{k.lot=typeof lot==='function'?lot(c.s):lot;const n=(o.n||(()=>R.int(3,4)))(c);const q=R();const rez=o.rez?o.rez(c,q):q<.3?'cafe':q<.72?'boutique':q<.8?'porche':'maison';const mu=MURS[(c.i*5+(o.dec||0)+R.int(0,2))%MURS.length];const b={R,n,fh:2.95,gh:3.5,ha:c.ha,hb:c.hb,depth:c.depth,mur:mu,volet:R.pick(VOLETS),rez,ens:R.int(0,11),balcon:R()<.6,toit:R()<.12?'terrasse':'tuile',det:o.det??2,off:c.off,...(o.plus||{})};const m=maison(k,F,b);if(rez==='cafe'&&c.w>5&&!o.nuTerr&&(!c.off||c.off>1.95))D.terrasse(k,(u,v,d)=>F(u,v+lerp(c.ha,c.hb,.5),d),.8,c.w-.8,...(c.off?[c.off<3?.85:Math.min(2.1,c.off-1.75),c.off<3?.85:Math.min(2.1,c.off-1.75)]:[2.1,2.1]),R,R.int(0,3),!(c.off<3));if(o.suite)o.suite(F,c,m)};
 // rive droite du port puis rue courbe
 const yq=()=>2.5;aligne(M1,0,421,1,{off:s=>s<30?5.2:s<150?lerp(5.2,4.2,(s-30)/120):s>330?3.2:3.6,wmin:6.5,wmax:10,depth:9,R,y:s=>Math.max(2.5,M1.baseY(s)),occ,faire:fais(s=>s<150?'mE':s<290?'mN':'mO',{n:c=>c.s<150?R.int(3,5):R.int(3,4)})});
 // enseigne peinte sur le pignon de proue, là où le marché quitte la grand-rue
 const pignon=(F,c)=>{if(c.i)return;const a=F(0,0,-c.depth),b=F(0,0,0),P=repere(a[0],a[2],b[0],b[2],Y),L=Math.min(5.6,c.depth-.8),m=c.depth/2;k.fr(P,'deco',m-L/2,m+L/2,4.0,4.0+L*.19,.07,0xffffff,{cell:'E6'});k.fr(P,'deco',m-1.1,m+1.1,8.6,10.8,.07,0xffffff,{cell:'FAIENCE'});for(let i=0;i<3;i++){const q=P(m-2+i*2,0,.7);if(bord(q[0],q[2])>1)k.pot(q[0],Y,q[2],.42,.6,R,i%2?'BOUG':'VERT')}};
 // îlot : face à la rue, puis face au marché
 aligne(M1,158,326,-1,{off:2.6,wmin:6,wmax:9,depth:8.5,R,y:yq,occ,faire:fais('mI',{n:c=>c.i===0?3:R.int(2,4),dec:3,suite:pignon,plus:{dos:1}})});
 aligne(MA,74,170,1,{off:4.6,wmin:5.5,wmax:8,depth:7.5,R,y:yq,occ,faire:fais('mI',{n:()=>R.int(2,3),dec:7,nuTerr:1,plus:{dos:1}})});
 // rive gauche avant les ruelles et front de quai nord-ouest
 aligne(M1,398,421,-1,{off:1.6,wmin:5.5,wmax:7.5,depth:7,R,y:s=>M1.baseY(s),occ,garde:(x,z)=>z<-357,faire:fais('mO',{n:()=>R.int(2,4),dec:2})});
 {let x=-316;const f=fais('mO',{n:()=>R.int(3,5),dec:1,plus:{dos:1}});while(x<-243){const w=R.range(6,9);const r=rect(x,-361,x+w,-361,0,-1,8);let ok=!occ.some(o=>choc(r,o));for(let t=0;t<=1;t+=.25)if(bord(x+w*t,-361)<.6||bord(x+w*t,-369)<.6)ok=false;if(ok){occ.push(r);f(repere(x,-361,x+w,-361,Y),{s:400,ha:0,hb:0,depth:8,w,i:R.int(0,40)})}x+=w+.05}}
 // quai sud, vu de l'autre rive
 {let x=-92;const f=fais('mS',{n:()=>x>-100?2:R.int(2,5),det:1,nuTerr:1,plus:{serre:1}});while(x>-312){const w=R.range(7,11);f(repere(x,-238.5,x-w,-238.5,Y),{s:0,ha:0,hb:0,depth:9,w,i:R.int(0,40)});x-=w+.05}}
 // fond derrière le départ
 // maisons basses dans l'axe de la basilique, hautes sur les côtés
 {let x=6,xm=0,pg=0;const f=fais('mE',{n:()=>xm>2?3:xm>-47?(R()<.35?0:1):R.int(2,3),nuTerr:1});while(x>-72){const w=Math.min(R.range(7,9),x+73.8);if(w<3)break;xm=x-w/2;const zf=x>-46?-203:-215.5;if(zf<-210&&!pg){pg=1;k.lot='mE';const P=repere(x+.03,-206.6,x+.03,-215.5,Y);k.fr(P,'deco',2.2,6.8,6.9,7.8,.05,0xffffff,{cell:'E8'});k.tige('deco',P(.8,0,.12),P(.8,6.4,.12),.09,.05,0x6b4e34);for(let i=0;i<9;i++){const q=P(.9+i*.5*(i>3?1.15:.2),2.4+Math.min(i,4)*.85+(i>4?.25:0),.25);k.touffe(q[0],q[1],q[2],.45,.75,.95,12,.42,'BOUG',R)}for(const u of[2.1,3.3]){const q=P(u,0,.6);k.pot(q[0],Y,q[2],.4,.6,R,u===3.2?'BOUG':'VERT')}}f(repere(x,zf,x-w,zf,Y),{s:0,ha:0,hb:0,depth:9,w,i:R.int(0,40)});x-=w+.05}
  // rangée en biais qui ferme l'esplanade au sud-ouest
  const g=fais('mE',{n:()=>R.int(2,3)}),dx=-.627,dz=-.779;let t=.2;while(t<27){const w=t>19?30.2-t:R.range(6.8,8);const ax=-73.6+dx*t,az=-215.5+dz*t;g(repere(ax,az,ax+dx*w,az+dz*w,Y),{s:0,ha:0,hb:0,depth:9,w,i:R.int(0,40)});t+=w+.05}}
 // ---------- ESPLANADE ----------
 k.lot='esp';const nid=(x,z,r)=>bord(x,z)>r+.5;
 // étals de poisson : deux rangs, un passage de vue ouvert sur le bassin
 [[-56,-283,1.45,0,0],[-56.5,-289,1.62,1,null],[-57.5,-295.5,1.7,3,0],[-58.5,-302,1.75,0,null],[-60,-309,1.8,1,0],[-62.5,-316,2,2,null],[-68,-287,1.5,2,0],[-69,-294,1.62,0,null],[-70,-301,1.7,1,0],[-71,-309,1.7,3,null]].forEach(([x,z,ya,c,e],i)=>{D.etal(k,x,Y,z,-ya+.0,R,{c,ens:e,l:4.2,p:2.5});const P=local(x,Y,z,-ya);const a=P(-1.9,0,-1.2),b=P(.4,0,2.9);D.caisses(k,a[0],Y,a[2],ya,R,4,'POISSON');if(i%2)D.caisses(k,b[0],Y,b[2],.3,R,2,'POISSON')});
 // barques tirées au sec, filets et casiers (premier plan de l'ouverture)
 const cale=(x,z,ya,t,v)=>{const P=local(x,Y,z,ya);for(const l of[-1.3,1.3]){D.cube(k,P,l-.12,l+.12,0,.34,-1.1,1.1,0x8a6238)}bateau(k,x,z,ya,t,R,{y:Y+.55,sec:1,...v})};
 cale(-57.5,-243,.55,'barque');cale(-62,-234.5,1.0,'pointu',{voile:0xE8703A,L:7.6});cale(-70,-248,.5,'pointu',{voile:0xF7EBD0,L:7.2});cale(-61.5,-252.5,.9,'barque');cale(-71.5,-262,.15,'barque');
 for(const[x,z,r,c]of[[-54.5,-249,1.2,0xD9743F],[-60,-246.5,.9,0x3f9a86],[-66.5,-257,1.3,0x4a7fb0],[-73.5,-270,1.2,0xD9743F],[-55,-271,1.0,0x3f9a86],[-74,-322,1.4,0xC9A04a]])D.filets(k,x,Y,z,r,R,c);
 for(const[x,z,a,n]of[[-55,-256,.4,6],[-66,-271,1.2,5],[-74.5,-279,1.571,6],[-53.5,-236,.2,5],[-74.5,-330,1.571,5]])D.casiers(k,x,Y,z,a,R,n);
 for(let i=0;i<5;i++){const x=-54.5,z=-262-i*14.5;}for(const z of[-240,-262,-287,-312])D.lampadaire(k,-50.2,Y,z,R,{yaw:1.571});
 for(const z of[-236,-255,-274,-293,-312]){D.lampadaire(k,-27.4+(z<-300?3:0),Y,z,R,{yaw:1.571})}
 // haubans de fanions au-dessus de l'esplanade, qui mènent au marché
 const mat2=(x,z,h=8.6)=>{k.cyl('deco',x,Y,z,.1,.07,h,6,0xF6F0E2);k.sph('deco',x,Y+h+.1,z,.17,.17,.17,6,0xE9B03A);k.cyl('deco',x,Y,z,.32,.26,.4,8,0xD8432F)};
 for(const[x,z]of[[-50.4,-275],[-50.6,-300],[-58.5,-327]])mat2(x,z);
 D.fanions(k,[-50.4,Y+8.4,-275],[-50.6,Y+8.4,-300],1.1);
 // ---------- MARCHÉ ----------
 {k.lot='marche';const sA=54,p=MA.at(sA,0,{}),h=MA.hw(sA);const L=local(p.x,2.5,p.z,p.yaw);const e=h+.95;for(const s of[-1,1]){const q=L(0,0,s*e);if(bord(q[0],q[2])<.4)console.warn('arche du marché trop près',bord(q[0],q[2]));k.box('pierreBlanche',q[0],Y,q[2],1.05,.8,1.05,p.yaw,0xffffff,{ao:.25,aoH:.8});for(let i=0;i<7;i++)k.cyl('deco',q[0],Y+.8+i*1.05,q[2],.33,.33,1.05,10,i%2?0xFFF6E6:0xD8432F);k.sph('deco',q[0],Y+8.55,q[2],.55,.55,.55,10,0xF08A1D);k.touffe(q[0],Y+9.1,q[2],.25,.2,.25,5,.25,'VERT',R)}
  // fronton
  const F=repere(...(a=>[a[0],a[2]])(L(0,0,-e)),...(a=>[a[0],a[2]])(L(0,0,e)),0),w=F.w,y0=9.35;k.fb(F,'deco',-.1,w+.1,y0,y0+.16,-.2,.2,0xE9B03A,'flrtbk');for(const s of[1,-1]){const n=3;for(let i=0;i<n;i++)0}k.fr(F,'deco',w/2-4.6,w/2+4.6,y0+.16,y0+1.9,.14,0xffffff,{cell:'MARCHE'});k.q('deco',F(w/2+4.6,y0+.16,-.14),F(w/2-4.6,y0+.16,-.14),F(w/2-4.6,y0+1.9,-.14),F(w/2+4.6,y0+1.9,-.14),0xffffff,{cell:'MARCHE'});
  for(let i=0;i<10;i++){const a=i/10*Math.PI,b=(i+1)/10*Math.PI,c=(t,r)=>F(w/2-Math.cos(t)*r*1.9,y0+1.86+Math.sin(t)*r,0);k.q('deco',c(b,1.9),c(a,1.9),c(a,.1),c(b,.1),i%2?0xF2C23A:0xD8432F,{n:[F.n[0],.3,F.n[2]]})}
  for(let i=0;i<Math.round(w/1.9);i++){const n=Math.round(w/1.9);k.q('deco',F(w*i/n,y0-.62,0),F(w*(i+1)/n,y0-.62,0),F(w*(i+1)/n,y0,0),F(w*i/n,y0,0),0xffffff,{cell:'L'+(i%2?0:2),w:[.08,.08,0,0]})}
  const g=L(0,0,-e),d=L(0,0,e);D.fanions(k,[-50.6,Y+8.4,-300],[g[0],Y+8.6,g[2]],1.0);D.fanions(k,[-58.5,Y+8.4,-327],[g[0],Y+8.6,g[2]],.7);
  // étals latéraux et guirlandes
  for(const s of[-1,1])for(let q=62,i=0;q<178;q+=5.6,i++){const a=MA.at(q,s*(MA.hw(q)+1.95),{});let ok=true;for(const[u,v]of[[-2.3,-1.5],[-2.3,1.5],[2.3,-1.5],[2.3,1.5]]){if(bord(a.x+a.tx*u+a.rx*v,a.z+a.tz*u+a.rz*v)<.38)ok=false}if(!ok||a.z>-353&&a.x<-78)continue;if(occ.some(o=>choc({x:a.x,z:a.z,ux:a.tx,uz:a.tz,a:2.3,b:1.4},o)))continue;const ya=a.yaw+(s>0?1.571:-1.571);const kd=R();D.etal(k,a.x,Y,a.z,ya,R,{c:(i+(s>0?1:0))%4,cell:kd<.62?'FRUITS':'POISSON',l:4.4,p:2.3,ens:i%3===1?(kd<.62?R.pick([4,10,2]):0):null});const P=local(a.x,Y,a.z,ya),c=P(-1.7,0,1.2);if(R()<.6)D.caisses(k,c[0],Y,c[2],ya,R,4)}
  for(let q=64;q<176;q+=11){const h=MA.hw(q);const pt=s=>{const a=MA.at(q+s*1.5,s*(h+.75),{});return a};const a=pt(-1),b=pt(1);if(bord(a.x,a.z)<.38||bord(b.x,b.z)<.38)continue;for(const c of[a,b])k.cyl('deco',c.x,Y,c.z,.07,.05,7.9,5,0xF1E8D4);D.fanions(k,[a.x,Y+7.8,a.z],[b.x,Y+7.8,b.z],.75)}}
 // ---------- RUE ET LAMPES ----------
 k.lot='rue';for(let s=150;s<415;s+=21)for(const e of[-1,1]){const a=M1.at(s+(e>0?8:0),e*(M1.hw(s)+1.35),{});if(bord(a.x,a.z)>.8)D.lampadaire(k,a.x,Y+Math.max(0,a.y-2.5),a.z,R,{yaw:a.yaw})}
 for(const s of[186,214,243,271]){const a=M1.at(s,-(M1.hw(s)+2.7),{}),b=M1.at(s+4,M1.hw(s)+3.7,{});D.fanions(k,[a.x,Y+9.8,a.z],[b.x,Y+10,b.z],1.3)}
 for(const s of[136,142])for(const e of[3.4,7.6]){const a=M1.at(s,-(M1.hw(s)+e),{});if(bord(a.x,a.z)>2&&!occ.some(o=>choc({x:a.x,z:a.z,ux:1,uz:0,a:1.5,b:1.5},o))){D.platane(k,a.x,Y,a.z,8.6,R);k.cyl('pierreBlanche',a.x,Y,a.z,.9,.9,.3,10,0xffffff)}}
 for(const s of[168,262]){const a=M1.at(s,M1.hw(s)+2.2,{});if(bord(a.x,a.z)>1)D.platane(k,a.x,Y,a.z,9.6,R)}
 for(let x=-190;x>-236;x-=9){const z=-357.5;if(bord(x,z)>1.5){(x%2===0?D.filets(k,x,Y,z,1.1,R):D.casiers(k,x,Y,z,1.4,R,5))}}
 // ---------- PONTONS ET BATEAUX ----------
 const RB=rng(77);const ponton=(x0,x1,z)=>{k.lot='pont';const n=Math.round((x0-x1)/3);for(let i=0;i<n;i++){const a=x0-i*3,b=a-2.96;k.sol('bois',b,z-1.05,a,z+1.05,.82,teinte(0xF3DFC0,.85+RB()*.25));}for(const s of[-1,1]){const F=s>0?repere(x1,z+1.05,x0,z+1.05,0):repere(x0,z-1.05,x1,z-1.05,0);k.fr(F,'bois',0,F.w,.55,.82,0,0xC9A070)}
  for(let x=x0-2;x>x1;x-=8)for(const s of[-1,1])k.cyl('bois',x,-2,z+s*1.15,.17,.15,3.7+RB()*.3,6,0xA88254);k.lot='xB1';
  for(let x=x0-5;x>x1+1;x-=4.6+RB()*.8)for(const s of[-1,1]){const y=RB();const t=y<.16?'barque':y<.42?'pointu':'voilier';const L=t==='voilier'?5.6:t==='pointu'?4.4:3.2;if(RB()<.06)continue;bateau(k,x,z+s*(1.4+L),s>0?Math.PI:0,t,RB,{});}};
 ponton(-78,-138,-271);ponton(-78,-128,-300);ponton(-78,-120,-328);
 k.lot='xB2';for(let x=-96;x>-310;){const y=RB();const t=y<.2?'barque':y<.5?'pointu':y<.93?'voilier':'chalut';const L=t==='voilier'?6.6:t==='pointu'?5:t==='chalut'?6.8:3.4;if(!(x<-196&&x>-204)){bateau(k,x,-350.6+L,Math.PI+(RB()-.5)*.08,t,RB);k.fil([x+.8,1.4,-350.6+1.2],[x+1.6,Y+.35,-351.4],.2,.02,0xD8C9A0)}x-=t==='chalut'?6:4.1+RB()*1.2}
 k.lot='xB3';for(let x=-110;x>-305;x-=5.2+RB()*1.5){const t=RB()<.45?'pointu':'voilier';bateau(k,x,-253.4-(t==='voilier'?6.4:5),RB()<.5?0:Math.PI,t,RB)}
 // au milieu du bassin : voiles ouvertes, chalutier
 k.lot='xB1';[[-152,-262,1.3,'pointu',0xD8743F],[-172,-292,1.9,'pointu',0xF7EBD0],[-205,-300,1.2,'voilier',0xE0523A],[-240,-280,2.0,'pointu',0xF3C24A],[-262,-318,1.35,'voilier',0x2F6FAE],[-150,-318,2.4,'pointu',0xF7EBD0]].forEach(([x,z,a,t,v])=>bateau(k,x,z,a,t,RB,{voile:v,L:t==='pointu'?8:11}));
 [[-146,-284,.4],[-232,-322,1.7]].forEach(([x,z,a],i)=>bateau(k,x,z,a,'chalut',RB,{c:i?0x2F8A68:0x2F6FAE}));for(const[x,z]of[[-140,-305],[-165,-275],[-186,-321],[-216,-268]])bateau(k,x,z,x,'barque',RB);
 // ---------- PASSE, TREMPLIN, SARDINE ----------
 const passe=creePasse(scene,G,env,k,R);
 k.flush();
 const VU={esp:[0,200],marche:[0,400],rue:[60,440],mE:[0,240,2330,9e3],mN:[0,330,2330,9e3],mI:[0,400,2330,9e3],mO:[0,470,770,788,870,900,955,1015,2330,9e3],mS:[0,440,770,1250,2330,9e3],quai:[0,440],pont:[0,440,770,788,870,900],xB1:[0,440,770,788,870,900],xB2:[0,440,780,788,870,900],xB3:[0,440,780,788,870,1040],sol:[0,440,770,900,2330,9e3],sol2:[0,440],passe:[330,440,752,1130],tremplin:[330,440,752,1130]};const OM={esp:[0,190],marche:[60,400],rue:[80,430],mE:[0,190],mN:[90,320],mI:[90,390],mO:[250,470],mS:[-9,-9],quai:[-9,-9],pont:[0,150],passe:[850,1070],tremplin:[870,1070]};const vis=mk(k,VU,OM);vis(0);
 return{update(dt,G,camera){uT.value=G.t;vis(G.car.loc.main);passe.update(dt,G,camera)},reset(){uT.value=0;vis(0);passe.reset()}}}
