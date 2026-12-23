// CALANQUES : route taillée dans le calcaire, crique, cabanons, tremplin de planches.
import * as THREE from 'three';import {ribbon} from '../lib/road.js';import {mat4} from '../lib/batch.js';import {clamp,lerp,smooth,fbm,noise2,rng} from '../core/math.js';import {main,paths,zones,feats,inlet,nearestRoad} from '../core/track.js';
import {bord,bande,falaise,geom,pose,rocher,pinLoin,pinParasol,pinTordu,agave,buisson,buissonLoin,libre} from './sud_outils.js';import {cabanon} from './sud_batir.js';import {barque,parasol,autres} from './sud_corniche.js';import {solH,hautG,hautD,creux,creux2} from './sud_sol.js';
const C0=zones.calanques.s0,C1=zones.calanques.s1,R=paths.rampe,FR=feats.rampe;
export function creeCalanques(scene,b,f){const r=rng(501);
 ribbon(scene,main,C0,C1,'asphalte',[[h=>-h-.6,-.02,0xf3e6cc],[h=>-h+.5,0,0xf4ead8],[0,.03,0xfffaf0],[h=>h-.5,0,0xf4ead8],[h=>h+.6,-.02,0xf3e6cc]],{chunk:140,step:2.5});
 const bl=0xf6f1e2;bande(f,'lisse',main,C0,C1,0,[[-.075,.055,bl],[.075,.055]],{ok:s=>(s%7)<3.4,step:.85});for(const s of[-1,1])bord(f,'lisse',main,C0,C1,s,[[-.7,.035,bl],[-.56,.035]],{step:4,ok:s2=>s<0||autres(s2,main.hw(s2)-.6,.2)});
 // accotement de gravier au pied des falaises
 bord(b,'terre',main,1548,C1,-1,[[.3,-.12,0xe9d8b4],[2.6,.05,0xf0e4c8],[5.5,.5]],{varie:.12});bord(b,'terre',main,2024,C1,1,[[.3,-.12,0xe9d8b4],[2.6,.05,0xf0e4c8],[5.5,.5]],{varie:.12});
 // grandes falaises de part et d'autre
 const mur=(s0,s1,side,H)=>{const P=[];for(let s=s0;s<=s1;s+=3){const q=main.at(s,side*(main.hw(s)+2.1)),h=H(s)*(.93+.18*noise2(s*.07,3));P.push({x:q.x,z:q.z,nx:-side*q.rx,nz:-side*q.rz,y0:q.y-.7,y1:q.y+Math.max(.2,h),k:side>0?lerp(.1,1,smooth(2044,2070,s)):1})}if(side>0){P.reverse();const L=[[7.2,341.2,-1,-.1],[8.2,345.5,-.93,.35],[12,347.5,-.45,.9],[23,348,-.6,.8],[29,361,-.94,.34],[40,391,-.75,.65],[78,415,-.5,.86],[122,441,-.2,1],[180,441,0,1],[250,441,0,1]];for(let i=0;i<L.length-1;i++){const[a,c]=[L[i],L[i+1]],n=Math.max(1,Math.round(Math.hypot(c[0]-a[0],c[1]-a[1])/6));for(let k=0;k<n;k++){const t=k/n,[x,z,nx,nz]=a.map((v,q)=>lerp(v,c[q],t));P.push({x,z,nx,nz,y0:-3,y1:clamp(solH(x-nx*11,z-nz*11)-.4,x<27?25:8,44),cap:x<14?5:x<27?9:12,k:lerp(.1,1,smooth(13,44,x))})}}}falaise(b,'calcaire',P,{pas:1.45,cap:13,capY:.5,chunk:56,haut:22})};
 mur(1552,2097,-1,hautG);mur(2040,2097,1,hautD);
 // falaise de mer : le long du tremplin, autour de la crique, sous l'esplanade, jusqu'au cap
 {const P=[];const add=(q,nx,nz,y1,cap=12)=>P.push({x:q.x,z:q.z,nx,nz,y0:-3,y1,cap});for(let s=1644;s<1662;s+=4){const q=main.at(s,main.hw(s)+7);add(q,q.rx,q.rz,q.y-.35,5)}for(let s=14;s<92;s+=4){const q=R.at(s,R.hw(s)+7);if(q.x>inlet.x-inlet.rx-1)break;add(q,q.rx,q.rz,q.y-.35)}
  for(let i=0;i<=26;i++){const t=Math.PI*(1+i/26),c=Math.cos(t),s=Math.sin(t),x=inlet.x+c*inlet.rx*1.02,z=inlet.z-3+s*inlet.rz*.98;const l=Math.hypot(c/inlet.rx,s/inlet.rz);const cr=creux2(x-(-c/inlet.rx/l)*4,z-(-s/inlet.rz/l)*4);add({x,z},-c/inlet.rx/l,-s/inlet.rz/l,lerp(lerp(16.1,15.6,i/26),6.6,cr))}
  for(let s=160;s<236;s+=4){const q=R.at(s,R.hw(s)+7);if(q.x<inlet.x+inlet.rx+1)continue;add(q,q.rx,q.rz,q.y-.35)}for(let s=1950;s<2036;s+=4){const q=main.at(s,main.hw(s)+8);add(q,q.rx,q.rz,q.y-.4,4)}
  
  falaise(b,'calcaire',P,{pas:1.9,cap:12,capY:.3,eau:0,pente:.1,chunk:34,haut:18})}
 // muret taillé, côté vide
 const okm=s=>s<2026&&autres(s,main.hw(s)+1.2,.95);bord(b,'pierre',main,1652,2026,1,[[.5,-.3,0xf0e4ca],[.55,.72,0xfffaee],[.62,.8,0xfffaee],[1.12,.8,0xf0e6d0],[1.16,.7,0xe6d8bc],[1.2,-.6]],{ok:s=>okm(s)&&creux(s)<.5,varie:.12,step:2});
 garde(b,f);
 for(let s=1654;s<2024;s+=9)if(okm(s)&&okm(s-1)&&okm(s+1)&&creux(s)<.5){const q=main.at(s,main.hw(s)+.86);b.box('pierreBlanche',q.x,q.y-.2,q.z,.85,1.2,.72,q.yaw,0xfbf5e6,{ao:.2,aoH:.6})}
 // panneaux de virage (chevrons)
 const chev=(s,side,dir,n=3)=>{for(let k=0;k<n;k++){const q=main.at(s+k*6,side*(main.hw(s+k*6)+1.7));if(!libre(q.x,q.z,.9))continue;const v=main.at(s+k*6-26,0),ry=Math.atan2(v.x-q.x,v.z-q.z);panneau(b,q.x,q.y,q.z,ry,dir)}};
 chev(1697,1,-1);chev(1788,-1,1,4);chev(1886,-1,-1,0);
 // --- crique : plage au fond, quais, cabanons, barques ---
 {const P=[],Q=[],C=new THREE.Color(),A=new THREE.Color(0xf4e4b8),B=new THREE.Color(0xd6c99a);const pt=(i,j)=>{const t=Math.PI*(1.5+(i/14-.5)*.62),k=1.3-.69*j/7,x=inlet.x+Math.cos(t)*inlet.rx*k,z=inlet.z+Math.sin(t)*inlet.rz*k,n=(noise2(x*.3,z*.3)-.5)*.5;return[x-inlet.x,lerp(4.3,-1.9,j/7)+n-Math.pow(Math.abs(i/7-1),3)*1.6,z-280]};
  for(let i=0;i<14;i++)for(let j=0;j<7;j++){const a=pt(i,j),c=pt(i+1,j),d=pt(i,j+1),e=pt(i+1,j+1);for(const v of[a,d,c,c,d,e]){P.push(...v);C.copy(B).lerp(A,smooth(-.3,.8,v[1]));Q.push(C.r,C.g,C.b)}}b.add(geom(P,null,null,Q),'lisse',mat4(inlet.x,0,280))}
 const quai=(t,L,k)=>{const c=Math.cos(t),s=Math.sin(t),l=Math.hypot(c/inlet.rx,s/inlet.rz),nx=-c/inlet.rx/l,nz=-s/inlet.rz/l,x=inlet.x+c*inlet.rx,z=inlet.z+s*inlet.rz,ry=Math.atan2(nx,nz);b.box('pierre',x+nx*2,-2.5,z+nz*2,L,3.55,6.4,ry,0xefe4cc,{ao:.3,aoH:2.6});for(let i=0;i<k;i++){const u=(i-(k-1)/2)*5.3;cabanon(b,f,x+Math.cos(ry)*u+nx*1.2,1.05,z-Math.sin(ry)*u+nz*1.2,ry,90+i+Math.round(t*7),{w:4.4,d:3.4})}for(let i=0;i<3;i++)b.cyl('bois',x+Math.cos(ry)*(i-1)*L*.4+nx*5.6,-1.5,z-Math.sin(ry)*(i-1)*L*.4+nz*5.6,.13,.11,3.4,6,0xc9ab82)};
 quai(Math.PI*1.17,13,2);quai(Math.PI*1.84,17,3);quai(Math.PI*1.33,7,1);
 [[-206,290,.4,0x5e93b8],[-189,284,2.2,0xe8604c],[-181,297,.9,0xf3cf7a],[-203,303,1.7,0x4f7f6b],[-192,306,2.9,0xf6f0e2],[-186,338,.6,0x5e93b8],[-212,352,2.1,0xe8604c]].forEach(([x,z,ry,c],i)=>{barque(b,x,.12,z,ry,c,0,i%3===1?1.25:1)});
 for(let i=0;i<4;i++)parasol(b,-203+i*5.4,1.9-(i%2)*.4,276.5+(i%2)*1.6,[0xe8604c,0xf3cf7a,0x27a3b0,0xf6f0e2][i],.08);
 // éboulis au pied des falaises
 for(let i=0;i<90;i++){const t=Math.PI*(1+r());const c=Math.cos(t),s=Math.sin(t),k=r.range(.86,1),x=inlet.x+c*inlet.rx*k,z=inlet.z+s*inlet.rz*k;if(s<-.9)continue;const q=r.range(.6,2.1);b.add(rocher(r.int(0,7)),'calcaire',mat4(x,r.range(-.9,.3),z,r()*6,q,q*.8,q),0xf1ebdc)}
 for(let i=0;i<70;i++){const s=r()<.6?r.range(1960,2040):0;let q=s?main.at(s,main.hw(s)+r.range(9,18)):(r()<.5?R.at(r.range(20,90),R.hw(50)+r.range(8,16)):R.at(r.range(165,240),R.hw(200)+r.range(8,16)));const k=r.range(1,3.6);b.add(rocher(r.int(0,7)),'calcaire',mat4(q.x,r.range(-1.2,.5),q.z,r()*6,k,k*.85,k),0xf1ebdc)}
 // rochers et garrigue sur les plats, entre route et tremplin
 for(let i=0;i<150;i++){const x=r.range(-320,-90),z=r.range(255,342);const u=(x-inlet.x)/inlet.rx,v=(z-inlet.z)/inlet.rz;if(u*u+v*v<1.35||!libre(x,z,2.2))continue;const m=main.project(x,z,1640,1970,{});if(m.lat<0)continue;if(R.project(x,z).lat>R.hw(50)+5)continue;const y=solH(x,z);if(y<8)continue;if(r()<.45){const k=r.range(.4,1.3);b.add(rocher(r.int(0,7)),'calcaire',mat4(x,y+k*.2,z,r()*6,k,k*.8,k),0xf4eee0)}else pose(f,r()<.75?buisson(r.int(0,3)):agave(r.int(0,3)),x,y-.05,z,r.range(.7,1.4),r()*6)}
 // pins : couronnement, replats, bords de route
 for(let s=1560;s<2096;s+=r.range(6,11)){const e=r.range(11,30),q=main.at(s,-main.hw(s)-e);if(!libre(q.x,q.z,8))continue;const y=solH(q.x,q.z);pose(b,r()<.6?pinLoin(r.int(0,3)):pinTordu(r.int(0,4)),q.x,y-.3,q.z,r.range(.7,1.15),q.yaw+(r()<.5?0:3)+r())}
 for(let i=0;i<70;i++){const s=r.range(1690,1935),e=r.range(34,150),q=main.at(s,-main.hw(s)-e);if(!libre(q.x,q.z,22)||Math.hypot(q.x,q.z)<95)continue;pose(b,r()<.45?pinLoin(r.int(0,3)):buissonLoin(r.int(0,3)),q.x,solH(q.x,q.z)-.3,q.z,r.range(1,1.7),r()*6)}
 for(let i=0;i<95;i++){const s=r.range(1565,2085),e=r.range(13,75),q=main.at(s,-main.hw(s)-e);if(!libre(q.x,q.z,8))continue;pose(b,buissonLoin(r.int(0,3)),q.x,solH(q.x,q.z)-.25,q.z,r.range(1.1,2.5),r()*6)}
 for(let s=1610;s<2090;s+=r.range(13,24)){const H=hautG(s);if(H<9)continue;const h=H*r.range(.35,.8),q=main.at(s,-main.hw(s)-2.4-.14*h-r.range(.8,1.8));pose(b,pinTordu(r.int(0,4)),q.x,q.y+h-.4,q.z,r.range(.55,.85),Math.atan2(-q.rz,q.rx)+r.range(-.5,.5))}
 for(let s=2034;s<2092;s+=9){const q=main.at(s,main.hw(s)+r.range(12,22));pose(b,pinTordu(r.int(0,4)),q.x,solH(q.x,q.z)-.3,q.z,1,r()*6)}
 for(const[x,z]of[[-286,317.5],[-262,300],[-246,302],[-150,306],[-141,296],[-137,303],[-109,332]])if(libre(x,z,4.4)){const y=solH(x,z);if(y<13)continue;pose(b,pinParasol((x&3)),x,y-.4,z,.95,x)}
 rampe(scene,b,f)}
// surplomb de la crique : mur de roche sous la route et garde-corps de fer ajouré
function garde(b,f){const P=[];for(let s=1738;s<=1850;s+=3){const q=main.at(s,main.hw(s)+1.75);P.push({x:q.x,z:q.z,nx:q.rx,nz:q.rz,y0:q.y-9.5,y1:q.y-.12})}falaise(b,'calcaire',P,{pas:1.6,amp:.22,pente:.03,cap:1.2,capY:.05,haut:9});
 const a=1748,z=1841;bord(b,'pierreBlanche',main,a,z,1,[[.5,-.3,0xf0e4ca],[.52,.2,0xfffaee],[1.4,.2,0xe6d8bc],[1.45,-.5]],{step:2});for(const h of[.45,.75,1.05])bord(f,'metal',main,a,z,1,[[.9,h,0xf4f1e6],[.93,h+.055,0xf4f1e6],[.97,h,0xf4f1e6]],{step:2});for(let s=a;s<=z;s+=2.4){const q=main.at(s,main.hw(s)+.94);b.box('metal',q.x,q.y+.1,q.z,.07,1.02,.07,q.yaw,0xf4f1e6)}}
// panneau à chevrons bleu et blanc : dir=1 pointe à droite de celui qui le regarde
export function panneau(b,x,y,z,ry,dir){const c=Math.cos(ry),s=Math.sin(ry);for(const e of[-.5,.5])b.cyl('metal',x+c*e,y-.3,z-s*e,.05,.05,2.1,6,0x9aa4a8);b.box('lisse',x,y+.7,z,1.7,1.25,.07,ry,0x2f6ea5);const P=[];const T=(...v)=>{for(const[u,h]of v)P.push(c*u*dir+s*.045,h,-s*u*dir+c*.045)};for(const e of[-.62,-.08,.46]){const w=.26,q=(a,d,g,h)=>dir>0?T(a,d,g,a,g,h):T(a,g,d,a,h,g);q([e-.1,.85],[e-.1+w,.85],[e+.16+w,1.325],[e+.16,1.325]);q([e+.16,1.325],[e+.16+w,1.325],[e-.1+w,1.8],[e-.1,1.8])}b.add(geom(P),'lisse',mat4(x,y,z),0xf8f5ea)}
function rampe(scene,b,f){const r=rng(88),S1=FR.s1,S0=FR.s0,HR=s=>R.height(Math.min(s,S1-.01)),RO=0xd8432f,BC=0xfaf5e8;
const HB=s=>{const p=R.at(s,0,{}),m=main.project(p.x,p.z,1640,1970,{}),e=m.dist-main.hw(m.s)-R.hw(s);return lerp(Math.min(R.baseY(s),main.baseY(m.s))-.09,R.baseY(s)+.05,smooth(-6,.5,e))};
 // piste de gravier clair, puis tablier de planches
 ribbon(scene,R,0,S0-9,'terre',[[h=>-h-1.6,-.25,0xe0cfa8],[h=>-h,.0,0xf0e2c2],[h=>-h*.45,.02,0xdac59a],[0,.04,0xf4e8cc],[h=>h*.45,.02,0xdac59a],[h=>h,0,0xf0e2c2],[h=>h+1.6,-.25,0xe0cfa8]],{lift:.0,step:2,height:HB});
 const D0=S0-10,A={};const pt=(s,l,d=0)=>{const q=R.at(s,l,A);return[q.x,HR(s)+d,q.z]};let m;
 const quad=(P,Q,a,c,d,e,col)=>{const C=new THREE.Color(col);for(const v of[a,c,d,a,d,e]){P.push(v[0]-m.x,v[1],v[2]-m.z);Q.push(C.r,C.g,C.b)}};
 {m=R.at((D0+S1)/2,0,{});const P=[],Q=[],U=[];let i=0;for(let s=D0;s<S1-.02;s+=.42,i++){const e=Math.min(S1,s+.4),h=R.hw(s)+.12+(noise2(i*3.3,1)-.5)*.16,k=[0xe0b27c,0xcf9c66,0xe9c18e,0xd6a871][i*7%4];quad(P,Q,pt(s,-h,.03),pt(s,h,.03),pt(e,h,.03),pt(e,-h,.03),k);quad(P,Q,pt(s,-h,-.12),pt(s,-h,.03),pt(e,-h,.03),pt(e,-h,-.12),0xb58452);quad(P,Q,pt(s,h,.03),pt(s,h,-.12),pt(e,h,-.12),pt(e,h,.03),0xb58452);for(const n of[1,2,3])U.push(s,-h,s,h,e,h,s,-h,e,h,e,-h)}
  b.add(geom(P,null,U,Q),'bois',mat4(m.x,0,m.z),0xffffff,{uv:'garde'});
  // chevrons peints, qui montent vers le saut
  const V=[],W=[];let k=0;for(let s=S0-7;s<S1-2.8;s+=2.6,k++){const h=R.hw(s)-.35,c=k%2?BC:RO,n=6;for(const g of[-1,1])for(let j=0;j<n;j++){const t0=j/n,t1=(j+1)/n,l0=g*h*(1-t0),l1=g*h*(1-t1),a0=s+t0*2.7,a1=s+t1*2.7;const a=pt(a0,l0,.075),c1=pt(a1,l1,.075),d=pt(Math.min(S1-.05,a1+1.55),l1,.075),e=pt(Math.min(S1-.05,a0+1.55),l0,.075);g<0?quad(V,W,a,c1,d,e,c):quad(V,W,c1,a,e,d,c)}}
  f.add(geom(V,null,null,W),'lisse',mat4(m.x,0,m.z));
  // lèvre rayée
  const y=HR(S1-.02),h=R.hw(S1)+.3;const X=[],Y=[];for(let j=0;j<12;j++){const l0=lerp(-h,h,j/12),l1=lerp(-h,h,(j+1)/12),p=R.at(S1+.02,l0,{}),q=R.at(S1+.02,l1,{});quad(X,Y,[q.x,y-.75,q.z],[p.x,y-.75,p.z],[p.x,y+.02,p.z],[q.x,y+.02,q.z],j%2?BC:RO);quad(X,Y,[p.x,y-.75,p.z],[q.x,y-.75,q.z],[q.x,y+.02,q.z],[p.x,y+.02,p.z],j%2?BC:RO)}b.add(geom(X,null,null,Y),'lisse',mat4(m.x,0,m.z))}
 // chevalets
 for(let s=S0-2;s<S1;s+=4){const h=R.hw(s),y=HR(s)-.12,g=15.2;for(const l of[-h+.2,0,h-.2]){const q=R.at(s,l);if(y-g>.4)b.cyl('bois',q.x,g-1,q.z,.13,.12,y-g+1,6,0xc79a68)}const q=R.at(s,0);if(y-g>.7)b.box('bois',q.x,y-.25,q.z,h*2,.2,.2,q.yaw,0xc79a68);if(y-g>2&&s+4<S1){for(const e of[-1,1]){const a=R.at(s,e*(h-.2)),L=Math.hypot(4,y-g-.4);b.box('bois',a.x+a.tx*2,g,a.z+a.tz*2,.1,L,.1,a.yaw,0xb98a58,{rx:Math.atan2(4,y-g-.4)*-1})}}}
 // garde-corps bas à fanions
 const poteaux=[];for(const g of[-1,1]){let av=null;for(let s=S0-24;s<=S1+.1;s+=5.2){const l=g*(R.hw(s)+.62),q=R.at(s,l,{});if(!libre(q.x,q.z,.42)){av=null;continue}const y=HR(Math.min(s,S1-.1));b.cyl('boisPeint',q.x,y-1.2,q.z,.07,.06,3.1,6,BC);b.sphere('boisPeint',q.x,y+1.95,q.z,.11,.11,.11,6,RO);const p=[q.x,y+1.8,q.z];if(av)guirlande(f,av,p,7);av=p}}
 // portique d'entrée : deux mâts, banderole haute
 for(const s of[S0-13]){const h=R.hw(s)+1.15,a=R.at(s,-h,{}),c=R.at(s,h,{}),y=a.y;for(const q of[a,c]){b.cyl('boisPeint',q.x,y-.8,q.z,.17,.12,9.4,8,BC,{ao:.2});for(let k=0;k<4;k++)b.cyl('boisPeint',q.x,y+.6+k*2.1,q.z,.185-.01*k,.18-.01*k,1,8,RO);b.sphere('dore',q.x,y+8.75,q.z,.24,.24,.24,8,0xffffff);drapeau(f,q.x,y+8.5,q.z,q.yaw+.4,RO)}
  guirlande(f,[a.x,y+8.4,a.z],[c.x,y+8.4,c.z],13,.7,.8);const M=[(a.x+c.x)/2,(a.z+c.z)/2];// flèche géante suspendue
  b.box('boisPeint',M[0],y+6.75,M[1],4.2,1.25,.12,a.yaw,0x2f6ea5);for(const e of[-1,1]){b.box('metal',M[0]+a.rx*e*1.9,y+8,M[1]+a.rz*e*1.9,.03,.35,.03,a.yaw,0x444444)}const P=[],nq=[];const fl=[[-.5,-.45],[0,-.45],[0,-.62],[0,0]];for(const k of[-1.35,0,1.35]){const c=(u,v)=>[a.rx*(u+k)+a.tx*-.08,y+7.37+v,a.rz*(u+k)+a.tz*-.08];const T=(...v)=>{for(const w of v)P.push(...w)};T(c(-.5,-.05),c(.5,-.05),c(0,.48));T(c(-.2,-.48),c(.2,-.48),c(.2,-.05),c(-.2,-.48),c(.2,-.05),c(-.2,-.05))}b.add(geom(P),'lisse',mat4(M[0],0,M[1]),0xffe36a)}
 // esplanade d'atterrissage
 ribbon(scene,R,FR.land,R.length,'dalle',[[h=>-h-3.2,-.32,0xf4ecda],[h=>-h-.4,-.0,0xf7efdf],[0,.03,0xffffff],[h=>h+.4,0,0xf7efdf],[h=>h+3.6,-.32,0xf4ecda]],{lift:0,step:2,height:HB});
 {const V=[],W=[];m=R.at(FR.land+8,0,{});const P2=(s,l)=>{const q=R.at(s,l,A);return[q.x,q.y+.1,q.z]};let k=0;for(let s=FR.land+.6;s<FR.land+22;s+=3,k++){const h=R.hw(s)-.5,c=k%2?BC:RO;for(const g of[-1,1]){const a=P2(s,g*h),c1=P2(s+2.6,0),d=P2(s+3.9,0),e=P2(s+1.3,g*h);g<0?quad(V,W,a,c1,d,e,c):quad(V,W,c1,a,e,d,c)}}f.add(geom(V,null,null,W),'lisse',mat4(m.x,0,m.z))}
 for(let s=FR.land+10;s<R.length-22;s+=6)for(const g of[1]){const q=R.at(s,g*(R.hw(s)+2.6));if(libre(q.x,q.z,1)){b.box('pierre',q.x,q.y-.4,q.z,.7,1.15,2.6,q.yaw,0xf4ead2,{ao:.2,aoH:.6})}}
 // panneau-flèche à la fourche
 {const q=main.at(1694,main.hw(1694)+3.2);if(libre(q.x,q.z,.9)){}}}
let gF=null;const FAN=[0xe8483a,0xfaf5e8,0x2f7fc0,0xffd24a];
export function guirlande(f,a,c,n,fl=.35,t=.42){const P=[],Q=[],C=new THREE.Color(),d=[c[0]-a[0],c[2]-a[2]],L=Math.hypot(...d)||1,ux=d[0]/L,uz=d[1]/L;const p=k=>[(a[0]-a[0])+d[0]*k,lerp(a[1],c[1],k)-fl*4*k*(1-k),d[1]*k];for(let i=0;i<n;i++){const k=(i+.5)/n,q=p(k);C.set(FAN[i%4]);P.push(q[0]-ux*t*.5,q[1],q[2]-uz*t*.5,q[0]+(i%2?.06:-.05),q[1]-t*1.25,q[2]+.05,q[0]+ux*t*.5,q[1],q[2]+uz*t*.5);for(let j=0;j<3;j++)Q.push(C.r,C.g,C.b);const u=p(i/n),v=p((i+1)/n);P.push(...u,v[0],v[1]-.03,v[2],...v);for(let j=0;j<3;j++)Q.push(.75,.72,.65)}f.add(geom(P,null,null,Q),'tissu',mat4(a[0],0,a[2]))}
export function drapeau(f,x,y,z,ry,col){const P=[],Q=[],C=new THREE.Color();const N=6,L=2.1,H=1.1,g=(i,v)=>[i/N*L,v*H*(1-i/N*.55)-.1,Math.sin(i*1.25)*.16];for(let i=0;i<N;i++){const a=g(i,0),b=g(i+1,0),c=g(i+1,-1),d=g(i,-1);C.set(i%2?0xfaf5e8:col);for(const v of[a,d,c,a,c,b]){P.push(...v);Q.push(C.r,C.g,C.b)}}f.add(geom(P,null,null,Q),'tissu',mat4(x,y,z,ry))}
