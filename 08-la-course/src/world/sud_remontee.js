// REMONTÉE : boulevard bordé d'immeubles clairs, balcons de fer, platanes, café à droite.
import * as THREE from 'three';import {mat4} from '../lib/batch.js';import {clamp,lerp,smooth,noise2,rng} from '../core/math.js';import {main,zones} from '../core/track.js';
import {bord,geom,pose,platane,buisson,libre} from './sud_outils.js';import {Enseignes,Mur,fenetre,balcon,lampadaire,VOLETS} from './sud_batir.js';
const C0=zones.remontee.s0,C1=zones.remontee.s1,TR=5.2;
const CLAIRS=[0xf8f0dc,0xf3e0bb,0xf6e6cc,0xefd2ab,0xf4d9c2,0xf7ecd2,0xf0cfa0,0xefc3a6];
let EN=null;
export function creeRemontee(scene,b,f){EN=new Enseignes();const r=rng(808);
 for(const g of[-1,1]){const s0=C0+3;bord(b,'pierreBlanche',main,s0,C1,g,[[0,-.5,0xe8ddc6],[0,.17,0xf4ecd9],[.3,.18]]);bord(b,'dalle',main,s0,C1,g,[[.3,.175,0xf6ead2],[TR+.1,.22]],{varie:.07})}
 for(const g of[-1,1]){let s=C0+6,k=0;while(s<C1-7){let L=r.range(11,16);if(C1-s-L<9)L=C1-s;immeuble(b,f,s,s+L,g,g>0?100+k:k,r);s+=L;k++}}
 EN.flush(scene);
 // platanes et lampadaires
 let i=0;for(let s=C0+16;s<C1-4;s+=11,i++)for(const g of[-1,1]){const cafe=g>0&&s>2396&&s<2504;if(cafe)continue;const q=main.at(s,g*(main.hw(s)+(i%3===1?1.45:2.5)));if(i%3===1)lampadaire(b,q.x,q.y+.18,q.z,q.yaw-g*Math.PI/2,{h:5.6});else{pose(b,platane(r.int(0,3)),q.x,q.y+.1,q.z,r.range(.92,1.02),r()*6);b.box('pierreBlanche',q.x,q.y+.17,q.z,1.5,.07,1.5,q.yaw,0xb7a88c)}}
}
function immeuble(b,f,s0,s1,g,k,R){const r=rng(5000+k*13),ec=.12,A=main.at(s0+ec/2,g*(main.hw(s0)+TR),{}),B=main.at(s1-ec/2,g*(main.hw(s1)+TR),{}),dx=B.x-A.x,dz=B.z-A.z,w=Math.hypot(dx,dz),x=(A.x+B.x)/2,z=(A.z+B.z)/2,y=Math.min(A.y,B.y)+.1,yh=Math.max(A.y,B.y);
 // normale vers la route
 let nx=-dz/w,nz=dx/w;const m=main.at((s0+s1)/2,0,{});if((m.x-x)*nx+(m.z-z)*nz<0){nx=-nx;nz=-nz}const ry=Math.atan2(nx,nz),d=11,n=r.int(3,5),h0=4.1+(yh-y),he=3.25,H=h0+n*he+.4,mur=CLAIRS[(k*3+(k>99?1:0))%8],vol=VOLETS[(k*5+1)%6];const X=x-nx*d/2,Z=z-nz*d/2;
 const caf=g>0&&s1>2404&&s0<2496;
 b.box('platre',X,y+h0-.05,Z,w+.02,H-h0,d,ry,mur,{});b.box('pierre',X,y-9,Z,w+.04,h0+9,d,ry,0xf4e8d0);const F=new Mur(b,x,y,z,ry,f);
 // soubassement, bandeau, chaînes d'angle, corniche
 F.p('pierreBlanche',0,h0-.12,0,w+.06,.3,.34,0xfaf3e2);F.p('pierreBlanche',0,h0+.18,0,w+.04,.1,.2,0xf3e8d2);for(const e of[-1,1])for(let j=0;j<n*4;j++)F.p('pierreBlanche',e*(w/2-(j%2?.26:.34)),h0+.4+j*(he*n-.2)/(n*4),0,j%2?.5:.68,(he*n-.2)/(n*4)-.05,.07,0xf6ecd8);
 const yc=H;F.p('pierreBlanche',0,yc-.55,0,w+.02,.16,.24,0xf8f0de);F.p('pierreBlanche',0,yc-.2,0,w+.02,.24,.72,0xfffaf0);F.p('pierreBlanche',0,yc-.4,0,w+.02,.2,.45,0xf3e8d2);const nm=Math.round(w/.85);for(let i=0;i<nm;i++)f.box('pierreBlanche',x+Math.cos(ry)*(i+.5-nm/2)*w/nm+nx*.38,y+yc-.72,z-Math.sin(ry)*(i+.5-nm/2)*w/nm+nz*.38,.2,.36,.42,ry,0xf6ecd8);
 // toit : tuiles à faible pente, ou comble brisé
 {const W=w/2+.02,D=d/2,h=r.range(1.7,2.4),p=[];const q=(a,c,e,o)=>p.push(...a,...c,...e,...a,...e,...o);const e1=.75;q([-W,0,D+e1],[W,0,D+e1],[W,h,0],[-W,h,0]);q([W,0,-D],[-W,0,-D],[-W,h,0],[W,h,0]);b.add(geom(p),'tuile',mat4(X,y+H+.02,Z,ry),r.pick([0xffffff,0xfbe6d8,0xffeadb]));const t=[];for(const e of[-1,1]){const T=[[e*W,-.1,D],[e*W,-.1,-D],[e*W,h,0]];if(e<0)T.reverse();t.push(...T.flat())}b.add(geom(t),'platre',mat4(X,y+H,Z,ry),mur);
  for(let i=0;i<2;i++){const u=(i-.5)*w*r.range(.45,.75),c=Math.cos(ry),s=Math.sin(ry);b.box('platre',X+c*u-nx*1.5,y+H+.6,Z-s*u-nz*1.5,1.5,h+.9,.7,ry,mur);for(let j=0;j<3;j++)f.cyl('tuile',X+c*(u+(j-1)*.42)-nx*1.5,y+H+h+1.5,Z-s*(u+(j-1)*.42)-nz*1.5,.13,.11,.5,6,0xffffff)}}
 // étages
 const nf=Math.max(3,Math.round(w/3.1)),pf=w/nf,ferB=0x2c3639,mode=k%3;for(let e=0;e<n;e++){const v=h0+.45+e*he,grand=e===0||mode===1;for(let i=0;i<nf;i++){const u=(i+.5-nf/2)*pf;const porte=grand||e<2&&mode===0;fenetre(F,r,u,v+(porte?.12:.75),1.15,porte?2.35:1.7,{volet:mode===2&&e===0?null:vol,lames:e<1,lum:r()<.13?[0xffc070,0xffb055,0xffd592][i%3]:0});if(porte&&!(e===0&&mode!==1))balcon(F,u,v+.1,2.35,.8,ferB)}if(e===0&&mode!==1)balcon(F,0,v+.1,w-1.2,.95,ferB);else if(e<n-1&&r()<.7)F.p('pierreBlanche',0,v+he-.42,0,w,.13,.12,0xf6ecd8)}
 // linge ou jardinières
 for(let i=0;i<3;i++){const u=(r.int(0,nf-1)+.5-nf/2)*pf,e=r.int(1,n-1);F.p('tuile',u,h0+.45+e*he+.62,.12,1.1,.2,.26,0xffffff);const p=buisson(r.int(3,5),0x4a7238,r.pick([0xf08a8a,0xf0c06a,0xe86a5a]));const v=new THREE.Vector3(u,h0+.45+e*he+.74,.25).applyMatrix4(F.m);pose(f,p,v.x,v.y,v.z,.42,ry,0xffffff,.32)}
 f.cyl('metal',x+Math.cos(ry)*(w/2-.12)+nx*.13,y+.2,z-Math.sin(ry)*(w/2-.12)+nz*.13,.07,.07,H-.8,6,0xa9977c);
 // rez-de-chaussée : boutiques génériques
 const nb=Math.max(2,Math.round(w/4.2)),pb=w/nb,dy=i=>{const t=(i+.5)/nb;const near=Math.hypot(A.x-(x-Math.cos(ry)*w/2),A.z-(z+Math.sin(ry)*w/2))<1;return lerp(near?A.y:B.y,near?B.y:A.y,t)-y+.12};const coul=[0x2f6b5c,0x2e5f8a,0xa23b32,0x7a5230,0xd9a441][(k*7+2)%5];
 for(let i=0;i<nb;i++){const u=(i+.5-nb/2)*pb,v=dy(i),top=h0-.35;const L=pb-.85;if(i===(nb>>1)&&!caf){F.p('pierreBlanche',u-.95,v-.4,0,.3,2.95,.18,0xf8f0de);F.p('pierreBlanche',u+.95,v-.4,0,.3,2.95,.18,0xf8f0de);F.p('pierreBlanche',u,v+2.55,0,2.4,.3,.28,0xfffaf0);F.p('boisPeint',u-.41,v,0,.78,2.5,.08,vol);F.p('boisPeint',u+.41,v,0,.78,2.5,.08,vol);for(const e of[-1,1])for(const j of[.2,1.3])F.p('boisPeint',u+e*.41,v+j,.08,.5,.9,.04,vol);continue}
  const hv=Math.max(2.1,Math.min(2.6,top-v-.8));F.p('boisPeint',u,v-.4,0,L+.3,hv+1.25,.1,coul);{const lu=caf||r()<.6;F.q(lu?'lumiere':'verre',u,v+.55,.115,L-.2,hv-.6,lu?0xf0a24c:0x3b5263);if(lu)for(let j=0;j<4;j++){const w=.25+r()*.5;F.q('boisPeint',u+(j-1.5)*(L-.5)/4,v+.55,.125,w,.35+r()*.75,0x5a3520)}}F.p('boisPeint',u,v+.5,.1,L,.08,.08,coul);for(let j=0;j<=3;j++)F.f('boisPeint',u-L/2+.1+j*(L-.2)/3,v+.5,.1,.08,hv-.55,.05,coul);F.p('boisPeint',u,v+hv+.05,.08,L+.4,.62,.14,coul);EN.pose(F,u,v+hv+.13,.232,Math.min(3.4,L*.8),.46,caf?[3,0][i%2]:(k*3+i*5)%8);
  // store de toile rayé
  if(caf||r()<.65){const sa=caf?2.1:1.4,he2=v+hv-.05,P=[],Q=[],c=new THREE.Color(),nn=10,W=L+.3,c1=caf?0xd8432f:[0xd8432f,0x2f7fb0,0xe2a63a,0x3f8a6a][(k+i)%4];for(let j=0;j<nn;j++){const a=u-W/2+j*W/nn,e=a+W/nn;c.set(j%2?0xfaf4e4:c1);const V=[[a,he2,.24],[a,he2-.75,sa],[e,he2-.75,sa],[a,he2,.24],[e,he2-.75,sa],[e,he2,.24],[a,he2-.75,sa],[a,he2-1.02,sa],[e,he2-1.02,sa],[a,he2-.75,sa],[e,he2-1.02,sa],[e,he2-.75,sa]];for(const v of V){P.push(...v);Q.push(c.r,c.g,c.b)}}F.g(geom(P,null,null,Q),'tissu',0,0,0,0,1,1,1,0xffffff)}}
}
