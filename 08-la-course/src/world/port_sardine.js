// La passe : cale, pointu-tremplin « Pitchoune », deux petits forts inventés, phare, et la SARDINE GÉANTE.
import * as THREE from 'three';import {bande,bord,repere,teinte,local} from './port_kit.js';import {dallage,murQuai} from './port.js';import {bateau,cube} from './port_bateaux.js';import * as D from './port_decor.js';import {pin} from './ruelles_escaliers.js';
import {main,feats,zones} from '../core/track.js';import {rng,lerp,clamp,smooth} from '../core/math.js';
const V=(x,y,z)=>[x,y,z];
function fort(k,x,y,z,r,h,R,o={}){const c=0xF0E2C4;k.cyl('pierre',x,y-3,z,r*1.12,r*1.02,3.2+h*.35,22,c,{ao:.35,aoH:6});k.cyl('pierre',x,y+h*.35,z,r*1.02,r*.96,h*.65,22,c);k.cyl('pierreBlanche',x,y+h*.35-.05,z,r*1.08,r*1.08,.3,22,0xffffff);k.cyl('pierreBlanche',x,y+h-.1,z,r*1.1,r*1.12,.42,22,0xffffff);k.cyl('dalle',x,y+h+.3,z,r*1.0,r*1.0,.06,22,0xE8DCC4);
 for(let i=0;i<14;i++){const a=i/14*6.283;k.box('pierre',x+Math.cos(a)*r*1.0,y+h+.3,z+Math.sin(a)*r*1.0,r*.28,1.25,.7,-a+1.571,c);k.box('pierreBlanche',x+Math.cos(a)*r*1.0,y+h+1.55,z+Math.sin(a)*r*1.0,r*.3,.1,.8,-a+1.571,0xffffff)}
 for(let i=0;i<7;i++){const a=i/7*6.283+.4;k.box('deco',x+Math.cos(a)*r*.985,y+h*.62,z+Math.sin(a)*r*.985,.34,1.3,.2,-a+1.571,0x2a2f3a);k.box('pierreBlanche',x+Math.cos(a)*r*.99,y+h*.62-.16,z+Math.sin(a)*r*.99,.7,.16,.3,-a+1.571,0xffffff)}
 // échauguette
 const a=o.a??.6,ex=x+Math.cos(a)*r*1.02,ez=z+Math.sin(a)*r*1.02;k.cyl('pierre',ex,y+h-1.8,ez,.35,1.15,1.6,10,c);k.cyl('pierre',ex,y+h-.2,ez,1.15,1.15,2.8,10,c);k.cyl('tuile',ex,y+h+2.6,ez,1.45,.05,1.3,10,0xffffff);
 k.cyl('deco',x,y+h+.3,z,.12,.08,7,6,0xF6F0E2);const A=V(x,y+h+7.1,z);for(let i=0;i<3;i++){const u=i*1.15,v=u+1.15;k.q('deco',V(x+v,A[1]-1.5,z),V(x+u,A[1]-1.5,z),V(x+u,A[1],z),V(x+v,A[1],z),[0x2F6FAE,0xFFF6E6,0xE9B03A][i],{w:[.12*(i+1),.12*i,.12*i,.12*(i+1)]})}}
export function creePasse(scene,G,env,k,R){const f=feats.sardine,X=-348;
 // ---------- sols ----------
 k.lot='passe';dallage(k,-384,-412,-318.6,-361.2,2.95,9,'dalle',0xffffff);dallage(k,-384,-317.4,-318.6,-296,3.12,9,'dalle');dallage(k,-341,-296,-318.6,-253.4,3.05,9,'dalle',0xffffff,(x,z)=>bord(x,z)<2);
 murQuai(k,-318.6,-361.2,-384,-361.2,3.0);murQuai(k,-384,-317.4,-318.6,-317.4,3.16);murQuai(k,-318.6,-350.6,-318.6,-361.2,2.98);murQuai(k,-318.6,-317.4,-318.6,-253.4,3.1);
 const sol=(s0,s1)=>{bande(k,main,s0,s1,'pave',[[h=>-h+.5,0,0xE4DACA],[0,0,0xD8CDBB],[h=>h-.5,0,0xE4DACA]],{lift:.03});for(const e of[-1,1])bande(k,main,s0,s1,'pierreBlanche',e>0?[[h=>h-.5,0,0xffffff],[h=>h+.1,0,0xffffff]]:[[h=>-h-.1,0,0xffffff],[h=>-h+.5,0,0xffffff]],{lift:.03})};sol(909,f.s0+.4);sol(1013.2,1045);
 // chevrons au sol avant le tremplin
 const chev=(s,c,l=.05,L=1.5)=>{const h=main.hw(s)*.5;for(const e of[-1,1]){const p=(q,lat)=>{const a=main.at(q,e*lat,{});return[a.x,main.height(Math.min(q,f.s1-.05))+l,a.z]};const a=p(s,h),b=p(s+1.6,0),d=p(s+1.6+L,0),g=p(s+L,h);const N=[0,.97,-.2];e>0?k.q('deco',b,a,g,d,c,{n:N}):k.q('deco',a,b,d,g,c,{n:N})}};
 for(let i=0;i<3;i++)chev(912+i*5.5,i===2?0xF2A93A:0xFFF6E6);
 // ---------- LE BATEAU-TREMPLIN ----------
 k.lot='tremplin';const s1=f.s1-.03,sF=f.s1+6.2;const y=s=>main.height(Math.min(s,s1));const dk=s=>s<=f.s1?1:Math.pow(Math.max(0,1-Math.pow((s-f.s1)/(sF-f.s1),1.7)),.8);
 bande(k,main,f.s0,s1,'bois',[[h=>-h-.12,0,0xF2D3A2],[h=>-h*.5,0,0xE9C691],[0,0,0xF6DAAE],[h=>h*.5,0,0xE9C691],[h=>h+.12,0,0xF2D3A2]],{lift:.03,pas:1});
 for(let i=0;i<5;i++)chev(f.s0+3+i*4.9,i%2?0xFFF6E6:0xE8502F,.06,1.7);
 for(let s=f.s0+1;s<s1;s+=1.6){const a=main.at(s,0,{}),h=main.hw(s);}
 // coque : stations de la poupe (nord) à l'étrave (sud)
 const st=[];for(let s=f.s0-1.5;s<=sF+.01;s+=(sF-f.s0+1.5)/22){const a=main.at(s,0,{}),h=(main.hw(Math.min(s,f.s1))+.48)*dk(s),t=(s-f.s0)/(sF-f.s0);const yt=y(s)+.03,ub=s>f.s1?Math.max(.12,.4-(s-f.s1)*.11):.4+.5*Math.pow(clamp(1-(s-f.s0+1.5)/16,0,1),1.5);const yk=lerp(2.75,3.3,clamp(t*1.4,0,1))+Math.pow(clamp((t-.62)/.38,0,1),2)*4.2;const bo=h+(.3+1.25*Math.pow(Math.sin(Math.PI*clamp(t*.93+.03,0,1)),.8))*(s>f.s1?dk(s):1);st.push({s,a,h,bo,yt,yb:yt+ub,yk,t})}
 const pt=(q,lat,yy)=>[q.a.x+q.a.rx*lat,yy,q.a.z+q.a.rz*lat];const C={blanc:0xFBF5E6,bleu:0x2F7FC0,rouge:0xD8432F,bas:0x8E2F2A,jaune:0xF2B63A};
 for(let i=0;i<st.length-1;i++){const p=st[i],q=st[i+1];for(const e of[-1,1]){const prof=o=>{const H=o.yb-o.yk,w=o.bo;return[[w,o.yb],[w+.16*Math.min(1,w),o.yb-.16],[w+.13*Math.min(1,w),o.yb-Math.min(.85,H*.3)],[w*.985,o.yb-Math.min(1.15,H*.4)],[w*.86,lerp(o.yb,o.yk,.72)],[w*.42,o.yk],[0,o.yk-.05]]};const a=prof(p),b=prof(q),cs=[C.jaune,C.blanc,C.rouge,C.bleu,C.bleu,C.bas];for(let j=0;j<6;j++){const A=pt(p,e*a[j+1][0],a[j+1][1]),B=pt(q,e*b[j+1][0],b[j+1][1]),D2=pt(q,e*b[j][0],b[j][1]),E=pt(p,e*a[j][0],a[j][1]);const K=[1,1,1,1,.92,.7][j],c=teinte(cs[j],K);e>0?k.q('deco',B,A,E,D2,c):k.q('deco',A,B,D2,E,c)}
   // pavois intérieur et lisse
   const wi=Math.max(0,p.h-.12),wj=Math.max(0,q.h-.12);const a0=pt(p,e*wi,p.yt-.05),b0=pt(q,e*wj,q.yt-.05),b1=pt(q,e*wj,q.yb+.02),a1=pt(p,e*wi,p.yb+.02);e>0?k.q('deco',a0,b0,b1,a1,0x7CC7E0):k.q('deco',b0,a0,a1,b1,0x7CC7E0);const a2=pt(p,e*(p.bo+.08),p.yb+.02),b2=pt(q,e*(q.bo+.08),q.yb+.02);e>0?k.q('deco',a1,b1,b2,a2,0xC98F50,{n:[0,1,0]}):k.q('deco',b1,a1,a2,b2,0xC98F50,{n:[0,1,0]})}
  if(p.s>=f.s1-.6)k.q('bois',pt(p,-p.h+.1,p.yt),pt(p,p.h-.1,p.yt),pt(q,q.h-.1,q.yt),pt(q,-q.h+.1,q.yt),0xF2D3A2,{n:[0,1,0]})}
 // étrave (capian) basse, sous la trajectoire ; nom peint
 {const z=st[st.length-1].a.z,yt=y(f.s1);k.tige('deco',[X,6.3,z+.3],[X,yt+.35,z+.9],.2,.26,C.jaune);k.sph('deco',X,yt+.5,z+.95,.34,.34,.34,8,C.rouge);}
 for(const e of[-1,1]){const p=st[16],q=st[19];const a=pt(p,e*(p.bo+.2),p.yb-.82),b=pt(q,e*(q.bo+.2),q.yb-.82),c=pt(q,e*(q.bo+.22),q.yb-.2),d=pt(p,e*(p.bo+.22),p.yb-.2);e>0?k.q('deco',b,a,d,c,0xffffff,{cell:'NOM'}):k.q('deco',a,b,c,d,0xffffff,{cell:'NOM'});
  // œil peint à la proue, façon barque
  // étais et ber
  for(let i=3;i<st.length-3;i+=3){const s=st[i],L=e*(s.bo+2.0);const g=pt(s,L,2.95),h=pt(s,e*(s.bo*.95),lerp(s.yb,s.yk,.55));if(s.yk<9)k.tige('bois',g,h,.13,.1,0xB98B58);const g2=pt(s,e*(s.h*.5),2.9);k.box('bois',g2[0],2.9,g2[2],.5,Math.max(.1,s.yk-2.85),.5,0,0xA87B4F)}
  // rails de la cale jusqu'à l'eau
  k.box('metal',X+e*1.9,2.98,-377,.16,.16,31,0,0xAab2ba);
  // mâts à pavois de part et d'autre : la porte du tremplin
  for(const[s,h]of[[f.s0-1.5,8.2],[f.s1-3,7.4]]){const p=main.at(s,e*(main.hw(s)+(s<f.s0?1.35:2.3)),{});k.cyl('deco',p.x,2.9,p.z,.13,.08,h,7,0xFFF6E6);for(let i=0;i<4;i++)k.cyl('deco',p.x,3.4+i*(h-1)/4,p.z,.15,.15,(h-1)/8,7,0xE8502F);k.sph('deco',p.x,2.95+h,p.z,.2,.2,.2,7,C.jaune);const Y=2.8+h;if(s<f.s0)for(let i=0;i<2;i++)k.q('deco',[p.x+(i+1)*1.1,Y-1.1,p.z],[p.x+i*1.1,Y-1.1,p.z],[p.x+i*1.1,Y,p.z],[p.x+(i+1)*1.1,Y,p.z],i?0xF2B63A:0xE8502F,{w:[.16*(i+1),.16*i,.16*i,.16*(i+1)]})}}
 {const a=main.at(f.s0-1.5,-(main.hw(f.s0)+1.35),{}),b=main.at(f.s0-1.5,main.hw(f.s0)+1.35,{});D.fanions(k,[a.x,10.9,a.z],[b.x,10.9,b.z],.7,.8)}
 // tableau arrière (poupe) de part et d'autre de l'entrée, bouées, grande voile latine côté mer
 for(const e of[-1,1]){const p=st[0],X1=(l,y)=>{const v=pt(p,e*l,y);return[v[0],v[1],v[2]-.02]};const B=[[2.7,3.15,C.bas],[3.15,3.75,C.bleu],[3.75,4.1,C.rouge],[4.1,4.5,C.blanc],[4.5,p.yb+.04,C.jaune]];const lg=y=>p.bo+.1-(y<4.5?(4.5-y)*.1:0);for(const[a,b,c]of B){const A=X1(p.h-.05,a),D2=X1(lg(a),a),E=X1(lg(b),b),F2=X1(p.h-.05,b);e>0?k.q('deco',D2,A,F2,E,c,{n:[0,.15,-1]}):k.q('deco',A,D2,E,F2,c,{n:[0,.15,-1]})}
  for(const i of[3,6,9,12]){const s=st[i],P=pt(s,e*(s.h-.1),s.yb-.05);for(let j=0;j<8;j++){const t0=j*.785,t1=t0+.785,r=(t,R2)=>[P[0]-e*.04,P[1]-.05+Math.cos(t)*R2*.9,P[2]+Math.sin(t)*R2];const q=[r(t0,.2),r(t1,.2),r(t1,.4),r(t0,.4)];k.q('deco',...q,j%2?C.rouge:0xFFF6E6,{n:[-e,.3,-.4]})}}}
 {// voile latine ferlée, couchée sur son antenne : rien ne cache la sardine
  const s=f.s1-11,b=main.hw(s)+2.6,p=main.at(s,b,{}),M=[p.x,3,p.z];k.tige('deco',M,[M[0],10.6,M[2]],.2,.13,0xC08F55);k.sph('deco',M[0],10.7,M[2],.24,.24,.24,7,C.jaune);const A=[M[0]-.35,7.9,M[2]-7.5],B=[M[0]-.35,9.9,M[2]+6.5],mi=t=>A.map((v,i)=>lerp(v,B[i],t));k.tige('deco',A,B,.11,.08,0xB98850);for(let i=0;i<11;i++){const a=mi(.06+i*.08),c=mi(.06+(i+1)*.08),r=t=>.16+.3*Math.sin(Math.PI*t);a[1]-=.3;c[1]-=.3;k.tige('deco',a,c,r(i/11),r((i+1)/11),i%2?0xFBEBD0:0xE8703A)}}
 // ---------- abords ----------
 k.lot='passe';fort(k,-325.6,2.9,-397,6.0,9.5,R,{a:2.4});fort(k,-370.5,3.1,-305,6.0,9.5,R,{a:-.9});
 {// phare blanc et rouge au bout du môle
  const x=-379.5,z=-396;k.cyl('pierreBlanche',x,2.6,z,2.6,2.4,1.4,14,0xffffff);for(let i=0;i<5;i++)k.cyl('lisse',x,4+i*2.1,z,1.55-i*.11,1.55-(i+1)*.11,2.1,14,i%2?0xD8432F:0xFBF5E6);k.cyl('pierreBlanche',x,14.5,z,1.6,1.6,.25,14,0xffffff);k.cyl('deco',x,14.75,z,.8,.8,1.5,10,0xBFE0EA);k.cyl('deco',x,16.25,z,1.05,.1,.9,12,0xD8432F);for(let i=0;i<10;i++){const a=i*.628;k.tige('deco',[x+Math.cos(a)*1.5,14.7,z+Math.sin(a)*1.5],[x+Math.cos(a)*1.5,15.6,z+Math.sin(a)*1.5],.03,.03,0xF6F0E2)}}
 for(const[x,z,r]of[[-338.5,-404.5,1.2],[-360,-393,.9],[-336.5,-356,0]])if(r)D.filets(k,x,2.98,z,r,R);
 for(const[x,z,a]of[[-338.6,-400,.3],[-358.5,-400,2.8]])D.casiers(k,x,2.98,z,a,R,5);
 for(const[x,z,t,a]of[[-357.5,-409.5,'barque',.5],[-335,-411,'barque',1.2],[-364,-405,'pointu',2.2],[-334.5,-301.5,'barque',.3]]){const P=local(x,2.98,z,a);for(const l of[-1.3,1.3])cube(k,P,l-.12,l+.12,0,.34,-1,1,0x8a6238);bateau(k,x,z,a,t,R,{y:3.45,sec:1})}
 for(const e of[-1,1])for(const s of[912,922]){const a=main.at(s,e*(main.hw(s)+1.5),{});D.lampadaire(k,a.x,2.95,a.z,R,{yaw:a.yaw})}
 for(const[x,z,h]of[[-336,-300,7.5],[-363.5,-293,8.5],[-333,-289,8.5]])if(bord(x,z)>1.5)pin(k,x,3.05,z,h,R);D.casiers(k,-338.5,3.12,-309,.6,R,5);D.filets(k,-337.5,3.12,-303.5,1.2,R);
 for(const s of[1019,1030,1041])for(const e of[-1,1]){const a=main.at(s,e*(main.hw(s)+1.5),{});D.lampadaire(k,a.x,Math.max(3.0,a.y-.3),a.z,R,{yaw:a.yaw})}D.etal(k,-335.8,3.12,-296.5,1.45,R,{c:1,ens:0,l:4});
 for(let x=-326;x>-342;x-=6)D.bitte(k,x,3.12,-316.6);for(const x of[-357,-364])D.bitte(k,x,3.12,-316.6);
 k.lot='xB3';bateau(k,-297,-337,-1.75,'chalut',R,{c:0xE98A3A});k.fil([-301.5,2.2,-336.5],[-324.5,2.8,-337.5],.5,.05,0xE8D9B0);
 return sardine(scene,G,env)}
// ---------------------------------------------------------------- SARDINE
function peau(){const c=document.createElement('canvas');c.width=1024;c.height=640;const g=c.getContext('2d'),r=rng(5);let a=g.createLinearGradient(0,0,0,512);for(const[t,h]of[[0,'#0b3f6b'],[.16,'#14689a'],[.25,'#2196c4'],[.31,'#86dbe0'],[.37,'#e6f1f5'],[.55,'#f4f8fa'],[.72,'#fdf3ee'],[1,'#ffe9e2']])a.addColorStop(t,h);g.fillStyle=a;g.fillRect(0,0,1024,512);
 // écailles
 for(let j=0;j<18;j++)for(let i=0;i<46;i++){const x=205+i*19+(j%2)*9.5,y=j*29;g.strokeStyle=j<9?'rgba(4,26,58,.6)':'rgba(70,105,150,.55)';g.lineWidth=3.2;g.beginPath();g.arc(x,y,15,-1.25,1.25);g.stroke();g.strokeStyle='rgba(255,255,255,.4)';g.lineWidth=2;g.beginPath();g.arc(x-3,y,14,-1,1);g.stroke()}
 // taches du flanc et ligne dorée
 a=g.createLinearGradient(0,0,1024,0);a.addColorStop(.18,'rgba(255,214,120,0)');a.addColorStop(.3,'rgba(255,214,120,.55)');a.addColorStop(1,'rgba(255,214,120,.1)');g.fillStyle=a;g.fillRect(200,186,824,12);for(let i=0;i<11;i++){g.fillStyle='rgba(12,40,70,.62)';g.beginPath();g.ellipse(262+i*66,212,13-i*.6,10-i*.4,0,0,7);g.fill()}
 // tête lisse, ouïe rayonnée
 a=g.createLinearGradient(0,0,0,512);for(const[t,h]of[[0,'#0d4672'],[.2,'#1d7ba6'],[.33,'#9ed6d8'],[.45,'#eaf2f3'],[1,'#fff0ea']])a.addColorStop(t,h);g.fillStyle=a;g.beginPath();g.moveTo(0,0);g.lineTo(178,0);g.quadraticCurveTo(268,240,190,512);g.lineTo(0,512);g.fill();g.strokeStyle='rgba(16,50,80,.75)';g.lineWidth=8;g.beginPath();g.moveTo(186,60);g.quadraticCurveTo(262,240,196,440);g.stroke();g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=4;g.beginPath();g.moveTo(178,60);g.quadraticCurveTo(252,240,188,440);g.stroke();g.strokeStyle='rgba(60,100,130,.35)';g.lineWidth=4;for(let i=0;i<7;i++){g.beginPath();g.moveTo(150,250);g.lineTo(226-Math.abs(i-3)*7,150+i*38);g.stroke()}
 g.fillStyle='rgba(255,130,120,.5)';g.beginPath();g.ellipse(112,322,34,26,0,0,7);g.fill();
 // bande du bas : bouche (0..128) et nageoires
 g.fillStyle='#e0566a';g.fillRect(0,512,128,128);g.fillStyle='#8e2338';g.fillRect(0,512,40,128);a=g.createLinearGradient(130,0,1024,0);a.addColorStop(0,'#1f7ba3');a.addColorStop(.5,'#4fb6c4');a.addColorStop(1,'#cfeceb');g.fillStyle=a;g.fillRect(130,512,894,128);g.strokeStyle='rgba(8,50,84,.55)';g.lineWidth=4;for(let i=0;i<16;i++){g.beginPath();g.moveTo(130,516+i*8);g.lineTo(1024,512+i*8.4);g.stroke()}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
function sardine(scene,G,env){
 // colonne en banane, du museau (est, dressé et tourné vers le taxi) à la queue (ouest, dressée) ; creux dans le couloir
 const courbe=new THREE.CatmullRomCurve3([[-321.4,15.0,-351.6],[-322.6,13.3,-347],[-326.3,9.4,-341.4],[-333,5.2,-337.7],[-341.5,2.5,-336.4],[-349,1.95,-336.4],[-356.5,2.9,-336.4],[-363.4,5.8,-336.9],[-368,9.4,-337.8],[-370.4,12.6,-338.8]].map(p=>new THREE.Vector3(...p)),false,'centripetal');courbe.arcLengthDivisions=400;
 const tab=(T,u)=>{let i=0;while(i<T.length-2&&u>T[i+1][0])i++;const a=T[i],b=T[i+1],t=clamp((u-a[0])/(b[0]-a[0]),0,1),q=t*t*(3-2*t);return lerp(a[1],b[1],lerp(t,q,.6))};
 const Hh=[[0,1.55],[.02,2.25],[.06,3.2],[.13,4.6],[.22,5.45],[.36,5.95],[.5,5.8],[.64,4.75],[.8,3.0],[.93,1.65],[1,1.35]],ro=.14,cr=Math.cos(ro),sr=Math.sin(ro),cadres=new Map();
 // repère local : T vers la queue, N vers le dos, B vers le nord (côté taxi)
 const cadre=u=>{let f=cadres.get(u);if(!f){const q=clamp(u,0,1),p=courbe.getPointAt(q),T=courbe.getTangentAt(q),B=new THREE.Vector3().crossVectors(T,new THREE.Vector3(T.y,-T.x,0)).normalize(),N=new THREE.Vector3().crossVectors(B,T);f={p,T,B,N};cadres.set(u,f)}return f};
 const loc=(u,a,n,b)=>{const{p,T,B,N}=cadre(u);const nn=n*cr+b*sr,bb=b*cr-n*sr;return[p.x+T.x*a+N.x*nn+B.x*bb,p.y+T.y*a+N.y*nn+B.y*bb,p.z+T.z*a+N.z*nn+B.z*bb]};
 const larg=u=>lerp(.8,.66,smooth(.05,.3,u)),pt=(u,ph)=>{const h=tab(Hh,u);return loc(u,0,Math.cos(ph)*h,Math.sin(ph)*h*larg(u))};
 const P=[],U=[],A=[],I=[];const v=(p,u,w,s)=>{P.push(p[0],p[1],p[2]);U.push(u,1-w);A.push(s);return P.length/3-1};const face=(a,b,c,d)=>I.push(a,b,c,a,c,d);
 const NA=30,NU=54;let prev=null;for(let k=0;k<=NU;k++){const u=Math.pow(k/NU,1.25),row=[];for(let i=0;i<=NA;i++){const ph=lerp(-Math.PI,Math.PI,i/NA);row.push(v(pt(u,ph),u,Math.abs(ph)/Math.PI*.8,u))}if(prev)for(let i=0;i<NA;i++)face(prev[i],prev[i+1],row[i+1],row[i]);else{const c=v(loc(0,-.5,0,0),0,.3,0);for(let i=0;i<NA;i++)I.push(c,row[i+1],row[i])}prev=row}
 // nageoires : caudale fourchue, dorsale, pectorales (couleurs dans la bande basse de la texture)
 for(const sg of[1,-1]){let pr=null;for(let i=0;i<=7;i++){const t=i/7,row=[];for(let j=0;j<=4;j++){const q=j/4;row.push(v(loc(1,-.7+q*(1.9+t*4.6),sg*lerp(t*1.4,.2+t*7.4,Math.pow(q,.85)),0),lerp(.14,.98,q),.82+t*.17,1+q*.14+t*.05))}if(pr)for(let j=0;j<4;j++)face(pr[j],pr[j+1],row[j+1],row[j]);pr=row}}
 {let pr=null;for(let i=0;i<=8;i++){const t=i/8,u=.52+t*.17,h=tab(Hh,u),e=1.35*Math.sin(Math.pow(t,.55)*Math.PI*.93)+.05;const a=v(loc(u,0,h-.2,0),.16,.82+t*.17,u),b=v(loc(u,1,h+e,0),.95,.82+t*.17,u);if(pr)face(pr[0],pr[1],b,a);pr=[a,b]}}
 for(const e of[1,-1]){const u=.235,h=-tab(Hh,u)*.38,w=tab(Hh,u)*.66*.92*e;let pr=null;for(let i=0;i<=5;i++){const t=i/5,a=v(loc(u,t*.6,h-t*1.2,w),.16,.82+t*.17,.3),b=v(loc(u,5.6-t*2.8,h-.4-t*2.6,w+e*(2.1-t*.5)),.96,.82+t*.17,.3);if(pr)face(pr[0],pr[1],b,a);pr=[a,b]}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('aS',new THREE.Float32BufferAttribute(A,1));g.setIndex(I);g.computeVertexNormals();g.computeBoundingSphere();g.boundingSphere.radius+=5;
 const un={uQ:{value:0},uH:{value:0},uB:{value:0}},m=new THREE.MeshStandardMaterial({map:peau(),roughness:.27,metalness:.12,side:THREE.DoubleSide});m.name='port_sardine';
 const inj=s=>{Object.assign(s.uniforms,un);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aS;uniform float uQ,uH,uB;').replace('#include <begin_vertex>',`#include <begin_vertex>
 {float w=max(0.,aS-.64)/.4;w*=w;float h=max(0.,.3-aS)/.3;h*=h;transformed.y+=uB+h*uH-w*abs(uQ)*.45;transformed.x+=w*uQ*1.7;transformed.z-=w*uQ*1.3+h*uH*.5;}`)};
 m.onBeforeCompile=s=>{inj(s);s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 {float nv=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);vec3 ir=.5+.5*cos(6.2832*(vec3(0.,.33,.67)+nv*1.2+vMapUv.x*2.5));float c=step(.2,vMapUv.y);totalEmissiveRadiance+=ir*diffuseColor.rgb*(pow(1.-nv,1.6)*.5+.05)*c+diffuseColor.rgb*.12;}`)};
 const dm=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});dm.onBeforeCompile=inj;
 const mesh=new THREE.Mesh(g,m);mesh.castShadow=true;mesh.receiveShadow=true;mesh.customDepthMaterial=dm;mesh.name='sardine';scene.add(mesh);
 const std=(c,r=.18,e=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,emissive:c,emissiveIntensity:e}),suit=[];// pièces portées par la tête
 const porte=(o,u)=>{const h=Math.pow(Math.max(0,.3-u)/.3,2);suit.push({o,h,x:o.position.x,y:o.position.y,z:o.position.z});scene.add(o)};
 // bouche : lèvres rondes, de la moue au grand « O »
 const bou=new THREE.Group();{const{T,B,N}=cadre(0);bou.position.set(...loc(0,-.52,0,0));bou.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(B,N,T.clone().negate()));const lv=new THREE.Mesh(new THREE.TorusGeometry(1.3,.46,10,26),std(0xF07F72,.3,.12)),fond=new THREE.Mesh(new THREE.CircleGeometry(1.32,24),std(0x5a1326,.7));fond.position.z=.03;bou.add(lv,fond);porte(bou,0)}
 // yeux ronds et étonnés, qui suivent le taxi
 const yeux=[],mb=std(0xffffff,.15,.16),mo=std(0xF2B63A,.25,.14),mn=std(0x10151f,.1),ml=std(0x1b6f9c,.3,.05);
 for(const e of[1,-1]){const u=.105,ph=e*.86,p=pt(u,ph),{T,B,N}=cadre(u);const n=new THREE.Vector3().addScaledVector(N,Math.cos(ph)*.55).addScaledVector(B,Math.sin(ph)*1.1).addScaledVector(T,-.4).normalize(),o=new THREE.Group();o.position.set(p[0],p[1],p[2]).addScaledVector(n,.25);o.scale.setScalar(1.8);
  const an=new THREE.Mesh(new THREE.TorusGeometry(1.32,.2,8,24),ml);an.position.copy(n).multiplyScalar(.12);an.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),n);const b=new THREE.Mesh(new THREE.SphereGeometry(1.28,20,14),mb);o.add(an,b);
  const re=new THREE.Group(),ir=new THREE.Mesh(new THREE.SphereGeometry(1.3,18,8,0,6.283,0,.62).rotateX(1.5708),mo),pu=new THREE.Mesh(new THREE.SphereGeometry(1.32,16,6,0,6.283,0,.38).rotateX(1.5708),mn),ec=new THREE.Mesh(new THREE.SphereGeometry(.2,8,6),mb);ec.position.set(.28,.42,1.24);re.add(ir,pu,ec);
  const pa=new THREE.Mesh(new THREE.SphereGeometry(1.36,18,8,0,6.283,0,1.571),ml);o.add(re,pa);porte(o,u);yeux.push({o,re,pa,n})}
 const W=new THREE.Vector3(),q=new THREE.Quaternion(),Zz=new THREE.Vector3(0,0,1),Yy=new THREE.Vector3(0,1,0);let bo=.2,sl=0,tap=0,oh=0;
 const api={reset(){bo=.2;sl=0;tap=0;oh=0;api.update(0,{t:0,car:{x:-348,y:20,z:-540,air:false},phase:'intro'})},
  update(dt,G){const c=G.car,d=Math.hypot(c.x+348,c.z+336);if(d>420&&G.phase!=='intro'&&dt>0)return;const t=G.t,pr=1-smooth(35,125,d);oh+=(pr-oh)*(1-Math.exp(-5*dt));sl+=dt*(2.1+pr*2.6);const Q=Math.sin(sl);bo+=(.16+.1*Math.sin(t*1.9)+oh*(.98+.12*Math.sin(t*8))-bo)*(1-Math.exp(-9*dt));
   const H=Math.sin(t*1.3)*.45+oh*.8,Bb=Math.sin(t*.9)*.12;un.uQ.value=Q;un.uH.value=H;un.uB.value=Bb;for(const s of suit)s.o.position.set(s.x,s.y+Bb+s.h*H,s.z-s.h*H*.5);bou.scale.set(lerp(1.3,1.12,bo),Math.max(.2,bo*1.2),1);
   // la queue bat : gerbes là où elle sort de l'eau, et sous le menton quand le taxi passe
   const cote=Q>.93?1:Q<-.93?-1:0;if(dt>0&&cote&&cote!==tap&&d<230){env.fx.splash?.(-366.5+cote*1.5,.2,-341.5,.8);if(d<90)env.fx.splash?.(-326,.2,-342.5,.6)}if(cote)tap=cote;
   const cl=(t%3.7)<.16&&pr<.5;for(const y of yeux){W.set(c.x,c.y+.8,c.z).sub(y.o.position).normalize();const k=W.dot(y.n);if(k<.62)W.addScaledVector(y.n,(.62-k)*1.6).normalize();y.re.quaternion.copy(q.setFromUnitVectors(Zz,W));W.copy(Yy).multiplyScalar(.75).addScaledVector(y.n,cl?.9:-.62-oh*.5).normalize();y.pa.quaternion.setFromUnitVectors(Yy,W)}}};
 api.reset();return api}
