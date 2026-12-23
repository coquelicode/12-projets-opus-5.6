// Bâtir : repère local de façade (u le long du mur, v en hauteur, d vers la rue), fenêtres, volets, balcons, villas, cabanons.
import * as THREE from 'three';import {mat4} from '../lib/batch.js';import {rng} from '../core/math.js';import {geom,reserve} from './sud_outils.js';
// boîte sans dos ni dessous (5 faces utiles côté rue) : base au centre bas, dos en z=0, épaisseur vers +z
const boite=(()=>{const g=new THREE.BoxGeometry(1,1,1).translate(0,.5,.5).toNonIndexed(),P=g.attributes.position,N=g.attributes.normal,p=[],n=[];for(let i=0;i<P.count;i+=3){if(N.getZ(i)<-.5)continue;for(let k=0;k<3;k++){p.push(P.getX(i+k),P.getY(i+k),P.getZ(i+k));n.push(N.getX(i+k),N.getY(i+k),N.getZ(i+k))}}return geom(p,n)})();
const plan=geom([-.5,0,0,.5,0,0,.5,1,0,-.5,0,0,.5,1,0,-.5,1,0],[0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1]);
const _M=new THREE.Matrix4(),_L=new THREE.Matrix4();
export const VOLETS=[0x5e93b8,0x8fbfa8,0x4f7f6b,0x6f8fa3,0xb0694a,0x7da7bf],MURS=[0xf6f0e2,0xf0ddb4,0xe9b46c,0xe8a084,0xf3cf7a,0xf4e3c6,0xdf9a72,0xf1d3b8];
export class Mur{constructor(b,x,y,z,ry,fin=b){this.b=b;this.fin=fin;this.m=new THREE.Matrix4().makeRotationY(ry).setPosition(x,y,z)}
 // boîte plaquée : centre u, bas v, recul d, taille
 p(mat,u,v,d,su,sv,sd,col,opt,ry=0){_L.copy(mat4(u,v,d,ry,su,sv,sd));_M.multiplyMatrices(this.m,_L);this.b.add(boite,mat,_M,col,opt);return this}
 q(mat,u,v,d,su,sv,col,ry=0){_L.copy(mat4(u,v,d,ry,su,sv,1));_M.multiplyMatrices(this.m,_L);this.b.add(plan,mat,_M,col);return this}
 f(mat,u,v,d,su,sv,sd,col,opt,ry=0){_L.copy(mat4(u,v,d,ry,su,sv,sd));_M.multiplyMatrices(this.m,_L);this.fin.add(boite,mat,_M,col,opt);return this}
 g(g,mat,u,v,d,ry,sx,sy,sz,col,opt){_L.copy(mat4(u,v,d,ry,sx,sy,sz));_M.multiplyMatrices(this.m,_L);this.b.add(g,mat,_M,col,opt);return this}}
// fenêtre : vitre en retrait simulé, encadrement, appui, volets (ouverts 0..1)
export function fenetre(M,r,u,v,w,h,o={}){const enc=o.enc??0xf6f0e2,vol=o.volet,dark=o.vitre??0x33475a;if(o.lum){M.q('lumiere',u,v,.03,w,h,o.lum)}else M.q('verre',u,v,.03,w,h,dark);const e=.13;
 M.p('platre',u-w/2-e/2,v-.02,0,e,h+.04,.09,enc);M.p('platre',u+w/2+e/2,v-.02,0,e,h+.04,.09,enc);M.p('platre',u,v+h,0,w+2*e+.08,.2,.13,enc);M.p('pierreBlanche',u,v-.14,0,w+.42,.14,.2,0xf2ead8);
 M.f('boisPeint',u,v,.03,.06,h,.035,0xf4efe2);M.f('boisPeint',u,v+h*.62,.03,w,.05,.035,0xf4efe2);
 if(vol!=null){const t=r();if(t<.12){M.p('boisPeint',u,v,.05,w,h,.05,vol)}else for(const s of[-1,1]){if(t<.3&&s>0){M.p('boisPeint',u+s*w/4,v,.05,w/2,h,.05,vol);continue}const W=w/2+.02,a=t>.75?s*.5*r():0;M.p('boisPeint',u+s*(w/2+W/2+.03),v,.09+Math.abs(Math.sin(a))*W*.5,W,h,.055,vol,{},-a);if(o.lames)for(let k=0;k<4;k++)M.f('boisPeint',u+s*(w/2+W/2+.03),v+h*(.12+k*.22),.15,W*.78,.05,.03,vol,{ao:.3,aoH:.05})}}}
export function balcon(M,u,v,w,prof=.85,fer=0x2f3a40){M.p('pierreBlanche',u,v-.16,0,w,.16,prof,0xefe6d2);M.p('pierreBlanche',u,v-.3,0,w-.3,.14,prof*.6,0xe6dcc6);const h=.95;const n=Math.round(w/.24);M.p('metal',u,v+h,prof-.09,w,.05,.06,fer);M.p('metal',u,v+.08,prof-.08,w,.035,.035,fer);
 for(let i=0;i<=n;i++)M.fin.add(plan,'metal',_M.multiplyMatrices(M.m,_L.copy(mat4(u-w/2+.03+i*(w-.06)/n,v+.02,prof-.06,0,i%4===0?.06:.03,h,1))),fer);
 for(const s of[-1,1]){M.f('metal',u+s*(w/2-.025),v+h,0,.05,.05,prof-.05,fer);for(let k=0;k<3;k++)M.fin.add(plan,'metal',_M.multiplyMatrices(M.m,_L.copy(mat4(u+s*(w/2-.02),v,.15+k*.24,s*Math.PI/2,.035,h,1))),fer)}}
// toit à 4 pans posé sur une boîte (débord compris)
export function toit4(b,x,y,z,ry,w,d,h,deb=.45,col=0xffffff){const W=w/2+deb,D=d/2+deb,k=Math.min(W,D),rw=Math.max(0,W-k),rd=Math.max(0,D-k);const A=[-W,0,-D],B=[W,0,-D],C=[W,0,D],E=[-W,0,D],R1=[-rw,h,-rd],R2=[rw,h,-rd],R3=[rw,h,rd],R4=[-rw,h,rd];const p=[];const q=(a,c,e,f)=>p.push(...a,...c,...e,...a,...e,...f);q(E,C,R3,R4);q(C,B,R2,R3);q(B,A,R1,R2);q(A,E,R4,R1);b.add(geom(p),'tuile',mat4(x,y,z,ry),col);b.box('platre',x,y-.16,z,W*2-.12,.18,D*2-.12,ry,0xf4ead2)}
// villa colorée : ry = direction regardée par la façade principale (+z local)
export function villa(b,fin,x,y,z,ry,k,o={}){const r=rng(900+k*7),w=o.w||r.range(8,11),d=o.d||r.range(7,8.5),n=o.n||r.int(2,3),H=n*3.05+.35;if(reserve(x,z,y+H+2))return;const mur=o.mur??r.pick(MURS),vol=r.pick(VOLETS),s=Math.sin(ry),c=Math.cos(ry);const base=o.base??3;
 b.box('platre',x,y-base,z,w,H+base,d,ry,mur,{ao:.22,aoH:base+1.6});b.box('pierre',x,y-base,z,w+.16,base+.7,d+.16,ry,0xe9dcc0);b.box('platre',x,y+H-.35,z,w+.24,.22,d+.24,ry,0xfaf3e2);
 toit4(b,x,y+H,z,ry,w,d,r.range(1.5,2),.5,r.pick([0xffffff,0xf3e2d0,0xffe6d2]));b.box('platre',x+c*w*.27,y+H+.4,z-s*w*.27,.7,1.9,.7,ry,mur);b.box('tuile',x+c*w*.27,y+H+2.3,z-s*w*.27,.86,.14,.86,ry);
 const faces=[[0,d/2,w,1],[Math.PI/2,w/2,d,0],[-Math.PI/2,w/2,d,0]];for(const[a,off,L,av]of faces){const R=ry+a,M=new Mur(b,x+Math.sin(R)*off,y,z+Math.cos(R)*off,R,fin),m=Math.max(1,Math.floor(L/2.9));
  for(let f=0;f<n;f++)for(let i=0;i<m;i++){const u=(i+.5)*L/m-L/2,v=.35+f*3.05;if(f===0&&av&&i===(m>>1)){M.p('boisPeint',u,.1,0,1.15,2.3,.09,vol);M.p('pierreBlanche',u,2.4,0,1.7,.2,.16,0xf6f0e2);M.p('pierre',u,-.12,0,2,.2,.9,0xe9dcc0);continue}if(!av&&r()<.25)continue;
   fenetre(M,r,u,v+.5,1.05,1.55,{volet:vol,lames:av});if(av&&f>0&&r()<.45)balcon(M,u,v+.38,2.3,.8)}
  if(av&&o.pergola!==false&&r()<.6){const pw=w*.8;for(let i=0;i<4;i++)b.cyl('platre',x+s*(d/2+2.4)+c*(i/3-.5)*pw,y-1,z+c*(d/2+2.4)-s*(i/3-.5)*pw,.17,.15,3.5,8,0xf6f0e2);for(let i=0;i<9;i++)b.box('bois',x+s*(d/2+1.3)+c*(i/8-.5)*(pw+.6),y+2.5,z+c*(d/2+1.3)-s*(i/8-.5)*(pw+.6),.1,.12,2.9,ry,0xd2b48c)}}
 return{w,d,H}}
// cabanon de pêcheur
export function cabanon(b,fin,x,y,z,ry,k,o={}){const r=rng(3000+k*5),w=o.w||r.range(4,5.4),d=o.d||r.range(3.4,4.2),H=r.range(2.6,3),mur=o.mur??r.pick([0xf6f0e2,0xf3cf7a,0xe8a084,0x9cc6d8,0xf0ddb4,0xa9cfbb]),vol=r.pick(VOLETS),s=Math.sin(ry),c=Math.cos(ry);
 b.box('platre',x,y-1.5,z,w,H+1.5,d,ry,mur,{ao:.25,aoH:2.6});const p=[];const W=w/2+.3,D=d/2+.35,h0=H-.1,h1=H+1.05;const q=(a,b2,c2,d2)=>p.push(...a,...b2,...c2,...a,...c2,...d2);q([-W,h0,D],[W,h0,D],[W,h1,0],[-W,h1,0]);q([W,h0,-D],[-W,h0,-D],[-W,h1,0],[W,h1,0]);b.add(geom(p),'tuile',mat4(x,y,z,ry));const g=[];for(const e of[-1,1]){const X=e*w/2;const T=[[X,H-.02,d/2],[X,H-.02,-d/2],[X,h1-.05,0]];if(e<0)T.reverse();g.push(...T.flat())}b.add(geom(g),'platre',mat4(x,y,z,ry),mur);
 const M=new Mur(b,x+s*d/2,y,z+c*d/2,ry,fin);M.p('boisPeint',-w*.22,0,0,.95,2.05,.08,vol);fenetre(M,r,w*.24,1,.95,1.05,{volet:vol});M.p('platre',0,H-.12,0,w+.1,.14,.12,0xf6f0e2);
 const M2=new Mur(b,x+c*w/2,y,z-s*w/2,ry+Math.PI/2,fin);fenetre(M2,r,0,1,.9,1,{volet:vol});return{w,d,H}}
// lampadaire de promenade
export function lampadaire(b,x,y,z,ry,o={}){const col=o.col??0x3f5e63,h=o.h||5.2,s=Math.sin(ry),c=Math.cos(ry);b.cyl('metal',x,y,z,.17,.12,.5,8,col);b.cyl('metal',x,y+.5,z,.075,.05,h-.5,6,col);b.sphere('metal',x,y+.62,z,.13,.09,.13,8,col);for(const e of o.double?[-1,1]:[1]){b.box('metal',x+s*e*.5,y+h-.08,z+c*e*.5,.05,.06,1,ry,col);b.cyl('metal',x+s*e*.95,y+h-.12,z+c*e*.95,.2,.1,.16,8,col);b.sphere('lumiere',x+s*e*.95,y+h-.25,z+c*e*.95,.17,.19,.17,8,0xfff3d2)}}
// enseignes peintes génériques : un seul atlas
const MOTS=['BAR','PAIN','FLEURS','CAFÉ','LIBRAIRIE','HÔTEL','ÉPICERIE','POISSON'];let mE=null;
function matE(){if(mE)return mE;const c=document.createElement('canvas');c.width=512;c.height=512;const x=c.getContext('2d');MOTS.forEach((m,i)=>{x.fillStyle='#f7ecca';x.fillRect(0,i*64,512,64);x.strokeStyle='#b8873a';x.lineWidth=4;x.strokeRect(6,i*64+6,500,52);x.fillStyle=['#8c2f27','#6b4320','#2f6b4a','#8c2f27','#24486b','#24486b','#2f6b4a','#1f5f7a'][i];x.font='bold 44px Georgia,serif';x.textAlign='center';x.textBaseline='middle';x.save();x.translate(256,i*64+34);x.scale(Math.min(1.5,440/x.measureText(m).width),1);x.fillText(m,0,0);x.restore()});const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;mE=new THREE.MeshStandardMaterial({map:t,roughness:.7});mE.name='sud_enseigne';return mE}
export class Enseignes{constructor(){this.p=[];this.n=[];this.u=[]}pose(M,u,v,d,w,h,k){const T=[[-.5,0],[.5,0],[.5,1],[-.5,0],[.5,1],[-.5,1]],V=new THREE.Vector3(),e=M.m.elements;for(const[a,b]of T){V.set(u+a*w,v+b*h,d).applyMatrix4(M.m);this.p.push(V.x,V.y,V.z);this.n.push(e[8],e[9],e[10]);this.u.push(a+.5,1-(k+1-b)/8)}}
 flush(scene){const m=new THREE.Mesh(geom(this.p,this.n,this.u),matE());m.name='sud:enseignes';m.matrixAutoUpdate=false;m.receiveShadow=true;scene.add(m)}}
