// VILLE — la basilique dorée et sa colline fortifiée. Dessin inventé.
import * as THREE from 'three';import {terrainH} from '../core/terrain.js';import {rng,clamp} from '../core/math.js';
import {MV} from './ville_mat.js';import {Lot,Rep,mat4,mur,arc,tour,etoile,plaque,dameAuNavire,ailee,balustrade} from './ville_outils.js';
const TU=0xf6c9a4,CL=0xfff4de,PI=0xe9d9b9,RA=0xfdf0d6,OR=0xffffff,NUIT=0x2b3138;
export const BASE=113,ANGLE=Math.atan2(-.55,-.84);
// les ornements fins (visibles à moins de 205 m, jamais depuis la course) ne sont construits qu'à la demande
const VIDE={add(){},fin(){}};
export function basilique(scene){const g=new THREE.Group(),f=new THREE.Group();g.name='basilique';f.name='basilique:fin';scene.add(g,f);batir(g,null);let fait=false;return{g,f,pres(v){if(v&&!fait){fait=true;batir(null,f)}f.visible=v}}}
function batir(g,f){
 const A=!g?VIDE:new Lot(g,{name:'basilique',alias:{calcaire:'pierre',lisse:'pierre',dalle:'pierre'}}),B=!f?VIDE:new Lot(f,{name:'basiliqueFin',alias:{calcaire:'pierreBlanche',lisse:'pierreBlanche'}});A.or=B.or=MV.orLoin;const m0=mat4(0,BASE,0,ANGLE);const R=new Rep(A,m0),F=new Rep(B,m0);
 fort(R,F);
 // parvis, socle, grand escalier
 const y1=3;R.box('ville_raye',0,0,-2,34,y1-.6,58,0,CL,{ao:.25});R.box('pierreBlanche',0,y1-.6,-2,35,.6,59,0,CL);
 for(let i=0;i<9;i++)R.box('pierreBlanche',0,0,27.3+i*.62,16,y1-.33*(i+.6),.7,0,i%2?CL:0xefe2c8);
 for(const s of[-1,1]){R.box('pierreBlanche',s*8.8,0,30.2,1.6,3.3,7.4,0,CL);F.sph('ville_or',s*8.8,4.1,33,.75);}
 const N=R.sous(0,y1,0),n=F.sous(0,y1,0);
 // --- nef : bas-côtés, murs hauts, toit
 N.box('ville_raye',0,0,-3,24,8.5,38,0,RA,{ao:.25,aoH:3});N.toit('tuile',0,8.5,-3,38.6,2.6,25,Math.PI/2,TU);
 N.box('ville_raye',0,8,-3,15.5,10,40,0,RA);N.box('pierreBlanche',0,17.6,-3,16.6,.7,41,0,CL);N.toit('tuile',0,18.3,-3,40.6,4.6,16.8,Math.PI/2,TU);
 n.box('ville_or',0,22.8,-3,.35,.4,40.8,0,OR);
 for(const s of[-1,1])for(let i=0;i<7;i++){const z=13-i*5.4;N.box('pierreBlanche',s*12.2,0,z,1.2,9.2,1.3,0,CL);N.box('pierreBlanche',s*7.95,9,z,.7,8.6,1,0,CL);n.toit('pierreBlanche',s*12.2,9.2,z,1.5,.9,1.5,0,CL);
  if(i<6){const w=z-2.7;for(const[x,y,L,H]of[[s*12.03,2,1.7,3.6],[s*7.78,10.4,1.7,3.4]]){N.add(mur(L,H+L/2+.02,.1,[],2),'ville_vitre',mat4(x,y,w,s*Math.PI/2),0xffb45c);n.add(arc(L/2,L/2+.42,.4,0,Math.PI,8),'pierreBlanche',mat4(x,y+H,w,s*Math.PI/2),CL);n.box('pierreBlanche',x,y-.35,w,.5,.35,L+1,0,CL);for(const e of[-1,1])n.box('pierreBlanche',x,y,w+e*(L/2+.2),.34,H,.36,0,CL)}
   // arcature sous corniche
   for(let k=0;k<5;k++)n.box('pierreBlanche',s*7.95,16.7,z-.9-k*.95,.5,.9,.45,0,CL)}}
 // façade : pignon, porche à trois arches, mosaïque d'or et rose
 const Z=17.6;N.add(mur(17,18,1.6,[{x:0,y:12.2,w:5.4,h:0,rond:true}],14,(s,W,H)=>{s.lineTo(W/2,H);s.lineTo(W/2+.4,H+.4);s.lineTo(0,H+6.2);s.lineTo(-W/2-.4,H+.4);s.lineTo(-W/2,H)}),'ville_raye',mat4(0,0,Z),RA);
 N.cyl('ville_vitre',0,12.2,Z,2.7,2.7,.2,18,0xff9a4a,{rx:Math.PI/2});n.add(arc(2.7,3.4,.6,0,6.283,20),'pierreBlanche',mat4(0,12.2,Z+.8),CL);for(let i=0;i<8;i++)n.box('pierreBlanche',0,12.2,Z+.55,.24,2.7,.3,0,CL,{rz:i*Math.PI/4});
 for(const s of[-1,1]){const l=Math.hypot(8.9,5.9),a=Math.atan2(5.9,8.9);N.box('ville_or',s*4.35,20.9,Z+.75,l,.45,.7,0,OR,{rz:-s*a})}
 N.add(plaque([[-7.2,17.2],[7.2,17.2],[0,22]],.2),'vernis',mat4(0,0,Z+.85),0x2a6f9c);N.add(etoile(16,1.0,2.1,.4),'ville_or',mat4(0,19.1,Z+1));n.box('ville_or',0,16.6,Z+.9,16.6,.4,.5);for(const x of[-5,-3.1,3.1,5])n.add(etoile(6,.25,.6,.3),'ville_or',mat4(x,18.1,Z+1));
 N.add(mur(17.4,8.6,3.6,[{x:-5.4,w:3.5,h:4.3},{x:0,w:4.4,h:4.6},{x:5.4,w:3.5,h:4.3}],10),'ville_raye',mat4(0,0,Z+2.9),RA,{ao:.2});N.box('ville_vitre',0,0,Z+1,14.6,6.8,.3,0,0xffa850);
 N.box('pierreBlanche',0,8.6,Z+2.9,18.4,.6,4.4,0,CL);for(const[x,w,h]of[[-5.4,3.5,4.3],[0,4.4,4.6],[5.4,3.5,4.3]]){N.add(arc(w/2,w/2+.55,.5,0,Math.PI,12),'ville_or',mat4(x,h,Z+4.75));for(const e of[-1,1]){n.cyl('pierreBlanche',x+e*(w/2+.28),0,Z+5,.26,.22,h,8,CL);n.box('ville_or',x+e*(w/2+.28),h-.35,Z+5,.72,.4,.72)}}
 balustrade(n,'pierreBlanche',[-8.8,9.2,Z+4.8],[8.8,9.2,Z+4.8],CL);
 // --- transept
 N.box('ville_raye',0,0,-8,36,15.5,12.5,0,RA,{ao:.25,aoH:3});N.box('pierreBlanche',0,15.5,-8,37,.7,13.5,0,CL);N.toit('tuile',0,16.2,-8,36.8,4,13.4,0,TU);
 for(const s of[-1,1]){N.add(mur(12.9,15.9,1,[],2,(q,W,H)=>{q.lineTo(W/2,H);q.lineTo(0,H+5);q.lineTo(-W/2,H)}),'ville_raye',mat4(s*18.1,0,-8,Math.PI/2),RA);N.cyl('ville_vitre',s*18.6,11.8,-8,2.1,2.1,.25,16,0xff9a4a,{rz:Math.PI/2,ry:0});n.add(arc(2.1,2.7,.5,0,6.283,18),'ville_or',mat4(s*18.8,11.8,-8,Math.PI/2));
  for(const z of[-11.2,-8,-4.8]){N.add(mur(1.7,5,.1,[],2),'ville_vitre',mat4(s*18.68,2.2,z,Math.PI/2),0xffb45c);n.add(arc(.85,1.3,.4,0,Math.PI,8),'pierreBlanche',mat4(s*18.7,7.2,z,Math.PI/2),CL)}
  for(const z of[-14.4,-1.6]){tourelle(N,n,s*17.6,z,2.1,18.5)}}
 // --- chevet
 N.cyl('ville_raye',0,0,-22,8,8,13,18,RA);N.cyl('pierreBlanche',0,13,-22,8.6,8.6,.7,18,CL);N.dome('ville_or',0,13.7,-22,7.8,5.6,20,0xf2dcb0);for(let i=0;i<7;i++){const a=Math.PI/2+(i+.5)/7*Math.PI;N.add(mur(1.7,5.6,.2,[],2),'ville_vitre',mat4(Math.sin(a)*8.0,4.4,-22+Math.cos(a)*8.0,a),0xffb45c)}
 // --- la grande coupole
 const C=N.sous(0,16,-8),c=n.sous(0,16,-8);C.box('ville_raye',0,-1,0,19,5.2,19,0,RA);C.box('pierreBlanche',0,4.2,0,20,.7,20,0,CL);for(const[a,b]of[[-1,-1],[1,-1],[1,1],[-1,1]])tourelle(C,c,a*8.9,b*8.9,1.45,7.4,4.6);
 C.cyl('ville_raye',0,4.6,0,9.0,9.0,9.4,28,RA);C.cyl('pierreBlanche',0,4.7,0,9.7,9.7,.7,28,CL);
 for(let i=0;i<16;i++){const a=(i+.5)/16*6.283,x=Math.sin(a),z=Math.cos(a);C.add(mur(1.75,5.6,.2,[],2),'ville_vitre',mat4(x*9.0,6.3,z*9.0,a),0xffb45c);c.add(arc(.88,1.3,.5,0,Math.PI,8),'pierreBlanche',mat4(x*9.05,11.1,z*9.05,a),CL);const b=i/16*6.283;C.cyl('pierreBlanche',Math.sin(b)*9.35,5.4,Math.cos(b)*9.35,.42,.38,7.6,8,CL)}
 C.cyl('pierreBlanche',0,13.2,0,9.9,10.2,1,28,CL);C.cyl('ville_or',0,14.2,0,9.9,9.6,.5,28);
 C.add(tour([[9.35,14.6],[9.4,16.2],[9.0,18.6],[7.9,21.2],[6.1,23.6],[3.9,25.4],[2.2,26.2]],32,.018,16),'ville_or',null,0xe8c48c);
 for(let i=0;i<16;i++){const a=i/16*6.283,P=[[9.45,14.6],[9.5,16.3],[9.1,18.7],[8.0,21.3],[6.2,23.7],[4.0,25.5],[2.2,26.3]];C.add(cote(P,a,.3),'ville_or',null,OR)}
 C.cyl('pierreBlanche',0,26,0,2.7,2.6,.7,14,CL);for(let i=0;i<8;i++){const a=i/8*6.283;C.cyl('pierreBlanche',Math.sin(a)*1.9,26.6,Math.cos(a)*1.9,.3,.28,3.4,6,CL)}C.cyl('ville_vitre',0,26.6,0,1.4,1.4,3.4,10,0xffc070);C.cyl('pierreBlanche',0,30,0,2.6,2.7,.5,14,CL);C.dome('ville_or',0,30.4,0,2.35,2.6,16);C.cyl('ville_or',0,32.6,0,.35,.12,3,8);C.add(etoile(8,.55,1.5,.3),'ville_or',mat4(0,36.4,0));
 // --- le campanile
 campanile(R.sous(-16.6,y1,13.5),F.sous(-16.6,y1,13.5));
 // figures ailées aux angles du parvis
 for(const s of[-1,1]){F.box('pierreBlanche',s*15,y1,24.6,2.4,3,2.4,0,CL);ailee(F.sous(s*15,y1+3,24.6,0,.85),'ville_or')}
 balustrade(F,'pierreBlanche',[17,y1,27],[9.7,y1,27],CL);balustrade(F,'pierreBlanche',[-17,y1,27],[-9.7,y1,27],CL);
 A.fin();B.fin()}
function cote(P,a,w){const p=[],idx=[],s=Math.sin(a),c=Math.cos(a);P.forEach(([r,y],i)=>{for(const[d,e]of[[0,-w],[.32,-w*.6],[.32,w*.6],[0,w]]){const R=r+d;p.push(s*R+c*e,y+d*.4,c*R-s*e)}if(i<P.length-1)for(let j=0;j<3;j++){const A=i*4+j;idx.push(A,A+1,A+4,A+1,A+5,A+4)}});const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g}
function tourelle(N,n,x,z,r,h,y=0){N.cyl('ville_raye',x,y,z,r,r*.96,h-y,10,RA);N.cyl('pierreBlanche',x,h,z,r*1.18,r*1.18,.5,10,CL);for(let i=0;i<6;i++){const a=i/6*6.283;n.cyl('pierreBlanche',x+Math.sin(a)*r*.82,h+.5,z+Math.cos(a)*r*.82,r*.14,r*.13,r*1.5,5,CL)}N.cyl('ville_vitre',x,h+.5,z,r*.55,r*.55,r*1.5,8,0xffb45c);N.cyl('pierreBlanche',x,h+.5+r*1.5,z,r*1.15,r*1.15,.35,10,CL);N.dome('ville_or',x,h+.85+r*1.5,z,r*1.02,r*1.35,12);N.cyl('ville_or',x,h+.7+r*2.8,z,r*.12,.03,r*1.1,5)}
function campanile(T,t){const L=9.6;T.box('pierreBlanche',0,-3,0,L+2.2,5,L+2.2,0,CL,{ao:.3});
 T.box('ville_raye',0,2,0,L,14.5,L,0,RA);T.box('pierreBlanche',0,16.3,0,L+1.3,.8,L+1.3,0,CL);
 T.box('ville_raye',0,17,0,L-.5,13,L-.5,0,RA);T.box('pierreBlanche',0,29.6,0,L+1.5,1,L+1.5,0,CL);T.box('ville_or',0,30.6,0,L+.9,.35,L+.9);
 for(const[a,b]of[[-1,-1],[1,-1],[1,1],[-1,1]]){T.box('pierreBlanche',a*(L/2-.35),2,b*(L/2-.35),1.5,14.4,1.5,0,CL);T.box('pierreBlanche',a*(L/2-.6),17,b*(L/2-.6),1.35,12.8,1.35,0,CL)}
 // beffroi ouvert, trois arches par face
 const w=L-.4;for(let i=0;i<4;i++){const q=i*Math.PI/2,S=T.sous(0,0,0,q),s=t.sous(0,0,0,q);
  S.add(mur(w,12.4,1.1,[{x:-2.75,y:1.6,w:1.95,h:6.6},{x:0,y:1.6,w:1.95,h:6.6},{x:2.75,y:1.6,w:1.95,h:6.6}],8),'ville_raye',mat4(0,30.9,w/2-.55),RA);
  for(const x of[-2.75,0,2.75]){s.add(arc(.98,1.4,.35,0,Math.PI,9),'ville_or',mat4(x,39.1,w/2+.05));S.box('ville_vitre',x,19.2,w/2-.05,1.25,6.4,.3,0,0xffb45c);s.add(arc(.62,1.05,.4,0,Math.PI,8),'pierreBlanche',mat4(x,25.6,w/2-.15),CL);s.box('pierreBlanche',x,18.7,w/2-.1,2.2,.45,.6,0,CL)}
  for(const x of[-1.38,1.38])s.cyl('pierreBlanche',x,32.5,w/2+.05,.24,.2,6.6,7,CL);
  S.box('ville_vitre',0,7,w/2+.2,1.2,5,.15,0,0xffb45c);s.add(arc(2.0,2.5,.35,0,6.283,18),'ville_or',mat4(0,13,w/2+.25));S.cyl('ville_or',0,13,w/2+.18,1.5,1.5,.12,14,0xd9b070,{rx:Math.PI/2});
  balustrade(s,'pierreBlanche',[-5.2,44.4,5.2],[5.2,44.4,5.2],CL);for(let k=0;k<9;k++)s.box('pierreBlanche',-4.6+k*1.15,42.4,w/2+.35,.5,.9,.6,0,CL)}
 T.box('pierreBlanche',0,32,0,2,9,2,0,0x6d6558);for(const[x,z]of[[-2,0],[2,0],[0,2]])t.add(tour([[.95,0],[.75,.35],[.55,1.0],[.4,1.4],[.1,1.55]],10),'ville_or',mat4(x,36.4,z));
 T.box('pierreBlanche',0,43.3,0,L+2.4,1.1,L+2.4,0,CL);T.box('ville_or',0,43.1,0,L+1.6,.3,L+1.6);
 for(const[a,b]of[[-1,-1],[1,-1],[1,1],[-1,1]]){T.box('pierreBlanche',a*5.1,44.4,b*5.1,1.5,2.4,1.5,0,CL);T.add(tour([[.85,0],[.9,.5],[.5,1.5],[.12,3.2]],8),'ville_or',mat4(a*5.1,46.8,b*5.1))}
 // tambour octogonal et piédestal
 T.cyl('ville_raye',0,44.4,0,4.1,3.9,6.4,8,RA,{ry:Math.PI/8});for(let i=0;i<8;i++){const a=i*Math.PI/4;T.add(mur(1.6,4.3,.2,[],2),'ville_vitre',mat4(Math.sin(a)*3.8,45.4,Math.cos(a)*3.8,a),0xffb45c)}
 T.cyl('pierreBlanche',0,50.8,0,4.7,4.8,.8,16,CL);T.add(tour([[4.2,51.6],[4.0,52.6],[3.2,54],[3.0,55]],24,.03,12),'ville_or');T.cyl('pierreBlanche',0,55,0,3.3,3.5,.8,16,CL);
 dameAuNavire(T.sous(0,55.8,0),'ville_or',20)}
// ---- fortification à bastions
function fort(R,F){const P=[[-12,31],[12,31],[21,38],[36,32],[31,18],[29,-16],[37,-31],[23,-39],[12,-33],[-12,-33],[-23,-39],[-37,-31],[-29,-16],[-31,18],[-36,32],[-21,38]];const p=[],nn=[],idx=[],bas=-26,ta=1.13;const n=P.length;
 for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n],o=p.length/3;p.push(a[0]*ta,bas,a[1]*ta,b[0]*ta,bas,b[1]*ta,b[0],0,b[1],a[0],0,a[1]);idx.push(o,o+1,o+2,o,o+2,o+3)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();
 // sens des faces
 const N=g.attributes.normal;if(N.getZ(0)<0){for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];g.setIndex(idx);g.computeVertexNormals()}
 R.add(g,'pierre',null,0xfff0d2,{ao:.2,aoH:8});
 const s=new THREE.Shape(P.map(q=>new THREE.Vector2(q[0],-q[1])));R.add(new THREE.ShapeGeometry(s).rotateX(-Math.PI/2),'dalle',null,0xf3e6cc);
 for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),ry=Math.atan2(-dz,dx),mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;R.box('calcaire',mx,-2.1,mz,L+.5,.55,.9,ry,CL);R.box('calcaire',mx,-.1,mz,L+.3,1.25,.7,ry,0xf3e4c6);
  const k=Math.floor(L/3.4);for(let j=0;j<k;j++){const t=(j+.5)/k;F.box('calcaire',a[0]+dx*t,1.1,a[1]+dz*t,L/k*.6,.75,.75,ry,0xf3e4c6);F.box('lisse',a[0]*1.02+dx*1.02*t,-6.5,a[1]*1.02+dz*1.02*t,.35,1.5,.9,ry,NUIT)}}
 for(const i of[3,6,11,14]){const[x,z]=P[i];R.cyl('calcaire',x,-3.4,z,.5,1.5,1.9,9,CL);R.cyl('calcaire',x,-1.5,z,1.5,1.5,3.4,9,0xf3e4c6);R.cyl('tuile',x,1.9,z,1.9,.05,1.7,9,TU)}
 // porte fortifiée au bout de l'escalier
 R.box('pierreBlanche',0,-15,33.5,14,17,6,0,0xf6e6c8);R.box('lisse',0,-12.5,36.6,4.2,6,.1,0,NUIT);F.add(arc(2.1,3,.4),'pierreBlanche',mat4(0,-6.5,36.6),CL);R.cyl('lisse',0,-6.5,36.45,2.1,2.1,.2,16,NUIT,{rx:Math.PI/2});R.box('calcaire',0,1.6,33.5,15,.8,7,0,CL)}

// ---- LA COLLINE : lacets, murs de soutènement, restanques, escalier de pèlerinage. Renvoie aussi les places d'arbres.
export function colline(b){const dirR=(ph,y)=>{for(let r=138;r>18;r-=1.5)if(terrainH(Math.sin(ph)*r,-Math.cos(ph)*r)>=y)return r;return 18};
 const D=Math.PI/180,bandes=[];
 const route=(a0,a1,y0,y1,dy,w)=>{let P=[],y=y0,s=1;while(y<y1){const n=26;for(let i=0;i<=n;i++){const t=i/n,ph=(s>0?a0+(a1-a0)*t:a1+(a0-a1)*t)*D,yy=y+dy*t;P.push([ph,yy,dirR(ph,yy)])}y+=dy;s=-s}
  const r=P.map(p=>p[2]);for(let k=0;k<3;k++)for(let i=1;i<P.length-1;i++)r[i]=(r[i-1]+r[i]*2+r[i+1])/4;P.forEach((p,i)=>p[2]=r[i]);bandes.push([P,w]);return P};
 const lac=route(-152,-12,24,100,11,5.2);route(28,140,30,96,16.5,4.4);
 const rnd=rng(77);for(let y=20;y<98;y+=6.5){for(let q=0;q<3;q++){const a=rnd.range(-180,180),l=rnd.range(14,46);if(a>-160&&a<0&&rnd()<.55)continue;const P=[];for(let i=0;i<=10;i++){const ph=(a+l*i/10)*D;P.push([ph,y,dirR(ph,y)])}bandes.push([P,1.4])}}
 for(const[P,w]of bandes){const p=[],col=[],idx=[],rt=[],rc=[],ri=[];const pt=(ph,r,y,a,c,k)=>{a.push(Math.sin(ph)*r,y,-Math.cos(ph)*r);c.push(k,k,k)};
  P.forEach(([ph,y,r],i)=>{const h=w>3?.85:.25,yb=Math.min(terrainH(Math.sin(ph)*(r+w),-Math.cos(ph)*(r+w)),y)-1.2;
   for(const[d,yy,k]of[[w+.7,yb,.62],[w+.25,y+h,1],[w+.25,y+h,1.05],[w-.2,y+h,1.05],[w-.2,y+h,.85],[w-.2,y-.1,.7]])pt(ph,r+d,yy,p,col,k);
   for(const d of[-1.6,w])pt(ph,r+d,y+(d<0?.12:0),rt,rc,1);
   if(i){const o=(i-1)*6;for(const j of[0,2,4])idx.push(o+j,o+j+1,o+j+6,o+j+1,o+j+7,o+j+6);const q=(i-1)*2;ri.push(q,q+2,q+1,q+1,q+2,q+3)}});
  const mk=(p,c,i,mat,t)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(i);g.computeVertexNormals();
   // face vers l'extérieur / le haut
   const N=g.attributes.normal;const bad=mat==='pave'||mat==='terre'?N.getY(2)<0:N.getX(0)*p[0]+N.getZ(0)*p[2]<0;if(bad){for(let k=0;k<i.length;k+=3)[i[k+1],i[k+2]]=[i[k+2],i[k+1]];g.setIndex(i);g.computeVertexNormals()}b.add(g,mat,null,t)};
  mk(p,col,idx,'calcaire',w>3?0xf7ead0:0xe2d0ac);mk(rt,rc,ri,w>3?'pave':'terre',w>3?0xe9dcc4:0x9c9a62)}
 // escalier de pèlerinage, droit vers le port
 const ph=Math.atan2(-.55,.84);let last=null;for(let r=41;r<118;r+=3.2){const x=Math.sin(ph)*r,z=-Math.cos(ph)*r,y=terrainH(x,z)+.9,ry=-ph;b.box('pierreBlanche',x,y-4,z,6.6,4,3.4,ry,r%6.4<3.2?0xfff4de:0xe9dbbe);for(const s of[-1,1])b.box('calcaire',x+Math.cos(ph)*s*3.7,y-4,z+Math.sin(ph)*s*3.7,.8,5.1,3.4,ry,0xfff4de)}
 return bandes}
