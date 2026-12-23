// BELVÉDÈRE, GRANDS ESCALIERS et PLACE du bas. La physique est une pente lisse : le nez de chaque marche la touche.
import {bande,bord,repere,teinte,local} from './port_kit.js';import {maison,aligne,VOLETS} from './port_maisons.js';import * as D from './port_decor.js';import {main,feats,zones} from '../core/track.js';import {lerp,clamp,noise2} from '../core/math.js';import {terrainH} from '../core/terrain.js';
const MUR=[0xF0DDB4,0xE79A7C,0xE2A85B,0xF6F0E2,0xF3CF7A,0xEFC3A0,0xD98A5E,0xE8B9A8];
export function creeEscaliers(k,R,occ){const sH=764,sL=feats.escaliers.s1,sB=main.project(-348,-457).s,sF=zones.escaliers.s1+.5,Q={};const at=(s,l,y)=>{const a=main.at(s,l,{});return[a.x,y,a.z]};const yv=s=>main.baseY(s);
 // ---------- belvédère : grandes dalles claires, lèvre arrondie ----------
 k.lot='e1';bande(k,main,sH,sL-.02,'dalle',[[h=>-h-.9,0,0xF1E2C6],[h=>-h+.8,0,0xFFF6E4],[0,0,0xF6EAD2],[h=>h-.8,0,0xFFF6E4],[h=>h+.9,0,0xF1E2C6]],{lift:.02,pas:1});
 for(const s of[sH+1,sL-1.1])bande(k,main,s,s+.55,'pierreBlanche',[[h=>-h-.4,0,0xE8674A],[h=>h+.4,0,0xE8674A]],{lift:.045,pas:.5});
 // contremarche sous la lèvre
 {const h=main.hw(sL)+.9,y1=main.height(sL-.02)+.02,y0=yv(sL)-1.4;k.q('pierre',at(sL,h,y0),at(sL,-h,y0),at(sL,-h,y1),at(sL,h,y1),0xE8D6B4)}
 // ---------- marches ----------
 const pal=[.27,.53,.79].map(t=>lerp(sL,sB,t));let s=sL,i=0;const L=[];while(s<sB){let p=.78;for(const q of pal)if(s<=q&&s+p>q)p=2.3;const e=Math.min(sB,s+p);L.push([s,e,p>1]);s=e}
 let yp=yv(sL)-1.1;for(const[a,b,large]of L){k.lot=a<sL+38?'e1':'e2';const ya=yp,yb=yv(b)-.005,ha=main.hw(a)+.28,hb=main.hw(b)+.28;const t=.92+noise2(i*3.7,2)*.14,cote=large?0xE9B48A:0xE9DCC2,mil=large?0xFFF3DC:0xFBF1DD;const la=[-ha,-ha+1.3,ha-1.3,ha],lb=[-hb,-hb+1.3,hb-1.3,hb];
  for(let j=0;j<3;j++){const c=teinte(j===1?mil:cote,t);k.q('pierreBlanche',at(a,la[j],yb),at(a,la[j+1],yb),at(b,lb[j+1],yb),at(b,lb[j],yb),c,{k:[.5,.5,1.04,1.04],n:[0,1,0]})}
  k.q('pierre',at(a,ha,yb-.05),at(a,-ha,yb-.05),at(a,-ha,ya),at(a,ha,ya),teinte(0xCDB890,t*.92),{k:[.72,.72,1,1]});
  // nez de marche clair
  k.q('pierreBlanche',at(b-.13,-hb,yb+.012),at(b-.13,hb,yb+.012),at(b,hb,yb+.012),at(b,-hb,yb+.012),0xF2A07A,{n:[0,1,0]});yp=yb;i++}
 // ---------- limons, rampes et piliers ----------
 for(const e of[-1,1]){for(let a=sL-9;a<sB+1;a+=2.4){k.lot=a<sL+38?'e1':'e2';const b=Math.min(a+2.4,sB+2);const y=q=>q<sL?main.height(q):yv(q);const l=q=>e*(main.hw(q)+.92);D.mur3(k,'pierre',at(a,l(a),y(a)),at(b,l(b),y(b)),1.6,.62,.5,0xEFE0C2,0xFFF8E8,.1);
   if(a>sL)for(const h of[1.25])k.tige('deco',at(a,l(a),y(a)+h),at(b,l(b),y(b)+h),.045,.045,0x2F4F55);k.tige('deco',at(a,l(a),y(a)+.7),at(a,l(a),y(a)+1.25),.03,.03,0x2F4F55)}
  for(const q of[sL-9.5,sL,...pal.map(p=>p+1),sB+2]){k.lot=q<sL+38?'e1':'e2';const p=at(q,e*(main.hw(q)+1.12),(q<=sL?main.height(q-.05):yv(q)));k.box('pierreBlanche',p[0],p[1]-1.6,p[2],.95,2.75,.95,0,0xffffff);k.box('pierreBlanche',p[0],p[1]+1.15,p[2],1.15,.16,1.15,0,0xffffff);if(q===sL||q===sB+2||q===pal[1]+1)D.lampadaire(k,p[0],p[1]+1.3,p[2],R,{h:3.4,yaw:1.571});else{k.cyl('deco',p[0],p[1]+1.31,p[2],.3,.48,.55,9,0xC9693F);k.touffe(p[0],p[1]+2.25,p[2],.5,.5,.5,14,.34,'BOUG',R)}}}
 // ---------- maisons étagées ----------
 const f=(o={})=>(F,c)=>{k.lot=c.s<sL+34?'e1':'e2';maison(k,F,{R,n:o.n?o.n(c):c.s<sL+30?1:R.int(1,3),fh:2.8,gh:3.2,ha:c.ha,hb:c.hb,depth:c.depth,mur:R.pick(MUR),volet:R.pick(VOLETS),rez:R()<.12?'porche':'maison',balcon:R()<.55,toit:R()<.3?'terrasse':'tuile',det:2,occ:.12,serre:1,dos:0});
  if(R()<.7){const u=R()<.5?.5:c.w-.5,h=Math.max(c.ha,c.hb)+2.9;for(let i=0;i<3;i++){const p=F(clamp(u+(i-1)*1.1,0,c.w),h+R()*.8,.25);k.touffe(p[0],p[1],p[2],1.1,.8,.5,14,.46,'BOUG',R)}}
  if(R()<.6){const p=F(c.w*R(),lerp(c.ha,c.hb,.5)-.1,.75);if(bord(p[0],p[2])>1.3)k.pot(p[0],p[1],p[2],.32,.5,R,R()<.5?'BOUG':'VERT')}};
 // terrasses latérales de pierre entre rampe et maisons
 for(const e of[-1,1])for(let a=sL-8,j=0;a<sB+1;a+=4.1,j++){k.lot=a<sL+38?'e1':'e2';const b=a+4.1,y=Math.max(yv(Math.min(b,main.length)),0)+.12,l0=main.hw(a)+1.15,l1=l0+3.4;const P=(s,l,yy)=>at(s,e*l,yy);const q=(A,B,C,E,m,c)=>e>0?k.q(m,A,B,C,E,c):k.q(m,B,A,E,C,c);q(P(a,l0,y),P(a,l1,y),P(b,l1,y),P(b,l0,y),'dalle',teinte(0xF6E8CC,.9+R()*.12));q(P(b,l1,y-2.2),P(b,l0,y-2.2),P(b,l0,y),P(b,l1,y),'pierre',0xDCC7A0);if(R()<.35){const p=P(a+2,l0+.6,y);k.pot(p[0],p[1],p[2],.3,.42,R,R()<.6?'BOUG':'VERT')}}
 for(const e of[-1,1])aligne(main,sL+(e<0?15:12),sB-1,e,{off:3.0,wmin:5.2,wmax:7.8,depth:7.5,R,occ,faire:f()});
 for(const e of[-1,1])aligne(main,sL+26,sB,e,{off:11.5,wmin:6,wmax:9,depth:7.5,R,occ,y:q=>Math.max(yv(q),terrainH(-348+e*18,-348-0*q))*0+yv(q)+3.2,faire:f({n:()=>R.int(1,3)})});
 // côté intérieur du virage : maisons basses, banc et platane, pour ouvrir sans laisser de vide
 aligne(main,740,sL-9,-1,{off:3.4,wmin:5.5,wmax:8,depth:7.5,R,occ,faire:(F,c)=>{k.lot='e1';const q=R();maison(k,F,{R,n:R.int(1,2),fh:2.8,gh:3.2,ha:c.ha,hb:c.hb,depth:c.depth,mur:R.pick(MUR),volet:R.pick(VOLETS),rez:q<.5?'cafe':'maison',ens:R.pick([1,3,11]),balcon:1,det:2,serre:1,dos:1});if(q<.5&&c.off>2.2)D.terrasse(k,(u,v,d)=>F(u,v+lerp(c.ha,c.hb,.5),d),.6,c.w-.6,1.35,1.35,R,R.int(0,3));else for(const u of[.6,c.w-.6]){const p=F(u,lerp(c.ha,c.hb,u/c.w),.6);k.pot(p[0],p[1],p[2],.34,.5,R,R()<.5?'BOUG':'VERT')}}});
 // côté extérieur du virage du haut : parapet, pins parasols, banc
 k.lot='e1';for(let a=742;a<sL-9.5;a+=2.2)for(const e of[1]){const l=q=>e*(main.hw(q)+.75);const A=at(a,l(a),yv(a)),B=at(Math.min(a+2.2,sL-9.5),l(Math.min(a+2.2,sL-9.5)),yv(Math.min(a+2.2,sL-9.5)));if(bord(A[0],A[2])>.4&&bord(B[0],B[2])>.4)D.mur3(k,'pierre',A,B,1.4,.8,.42,0xEFE0C2,0xFFF8E8,.12)}
 for(const[q,l,h]of[[746,5,9],[757,4.5,10.5],[768,4,8.5]]){const p=at(q,main.hw(q)+l,yv(q)-.2);if(bord(p[0],p[2])>1.2)pin(k,p[0],p[1],p[2],h,R)}
 // ---------- PLACE : sable, platanes, bancs, fontaine ----------
 k.lot='pl';const y0=2.93;const sable=(x0,z0,x1,z1)=>{for(let x=x0;x<x1-.1;x+=5)for(let z=z0;z<z1-.1;z+=5){const t=.94+noise2(x*.3,z*.3)*.14;k.sol('sable',x,z,Math.min(x1,x+5),Math.min(z1,z+5),y0,teinte(0xE9CFA0,t))}};sable(-374,-457,-322,-411);
 bande(k,main,sB,sF,'dalle',[[h=>-h,0,0xF1E4CC],[h=>-h+1.1,0,0xFFF6E4],[h=>-h+1.1,0,0xFFF6E4]],{lift:.03});bande(k,main,sB,sF,'dalle',[[h=>h-1.1,0,0xFFF6E4],[h=>h,0,0xF1E4CC]],{lift:.03});bande(k,main,sB,sF,'sable',[[h=>-h+1.1,0,0xF3DDB4],[0,0,0xE9D0A2],[h=>h-1.1,0,0xF3DDB4]],{lift:.03});
 for(const e of[-1,1]){for(let a=sB+4;a<sF;a+=9.5){const p=at(a,e*(main.hw(a)+3.3),y0);D.platane(k,p[0],y0,p[2],9.2,R);k.cyl('pierreBlanche',p[0],y0-.1,p[2],.95,.95,.2,10,0xffffff)}for(let a=sB+8.5;a<sF-2;a+=9.5){const p=at(a,e*(main.hw(a)+2.2),y0),P=local(p[0],y0,p[2],main.at(a).yaw+(e>0?1.571:-1.571));D.cube(k,P,-.24,.24,.4,.48,-1,1,0x4F7F6B);k.q('deco',P(-.24,.55,1),P(-.24,.55,-1),P(-.3,1.0,-1),P(-.3,1.0,1),0x4F7F6B);for(const s of[-.8,.8])D.cube(k,P,-.2,.2,0,.4,s-.05,s+.05,0x2b3a40)}
  aligne(main,sB+3,sF-1,e,{off:10,wmin:6.5,wmax:9.5,depth:8,R,occ,y:()=>2.95,garde:(x)=>x>-384&&x<-312,faire:(F,c)=>{k.lot='pl';const q=R();const rez=q<.5?'cafe':'boutique';maison(k,F,{R,n:R.int(2,3),ha:c.ha,hb:c.hb,depth:c.depth,mur:R.pick(MUR),volet:R.pick(VOLETS),rez,ens:R.pick([1,3,2,11]),balcon:1,det:2});if(rez==='cafe')D.terrasse(k,F,.6,c.w-.6,1.4,3,R,R.int(0,3))}});}
 {const p=at(sB+13,-(main.hw(890)+6.2),y0);k.cyl('pierreBlanche',p[0],y0-.1,p[2],1.9,1.8,.75,14,0xffffff);k.cyl('deco',p[0],y0+.62,p[2],1.6,1.6,.04,14,0x4fb4c4);k.cyl('pierreBlanche',p[0],y0,p[2],.35,.28,2.1,8,0xffffff);k.cyl('pierreBlanche',p[0],y0+2.0,p[2],.5,.9,.25,12,0xffffff);k.sph('pierreBlanche',p[0],y0+2.5,p[2],.32,.4,.32,8,0xffffff)}
 k.sol('dalle',-384,-472,-374,-411,2.9,0xF6E8CC);k.sol('dalle',-322,-472,-312,-411,2.9,0xF6E8CC)}
export function pin(k,x,y,z,h,R){const t=[x+(R()-.5)*1.4,y+h*.78,z+(R()-.5)*1.4];k.tige('bois',[x,y-.5,z],t,.24,.15,0xB98A6A);for(let i=0;i<4;i++){const a=i*1.571+R();k.tige('bois',[lerp(x,t[0],.8),lerp(y,t[1],.8),lerp(z,t[2],.8)],[t[0]+Math.cos(a)*h*.24,t[1]+h*.08,t[2]+Math.sin(a)*h*.24],.09,.05,0xA8785A)}k.touffe(t[0],t[1]+h*.13,t[2],h*.42,h*.1,h*.42,44,.95,'PINS',R,[0xffffff,0xe6f2d8,0xd8e8c0])}
