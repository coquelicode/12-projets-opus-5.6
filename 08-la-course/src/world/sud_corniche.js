// CORNICHE : route en balcon, promenade et parapet côté mer (droite), coteau, villas et jardins à gauche.
import * as THREE from 'three';import {ribbon} from '../lib/road.js';import {mat4} from '../lib/batch.js';import {clamp,lerp,smooth,fbm,noise2,rng} from '../core/math.js';import {main,paths,zones,nearestRoad} from '../core/track.js';
import {bord,bande,falaise,pose,rocher,pinLoin,buissonLoin,pinParasol,palmier,agave,buisson,cypres,libre} from './sud_outils.js';import {villa,cabanon,lampadaire,Mur,VOLETS} from './sud_batir.js';import {solH,hautG} from './sud_sol.js';
export const C0=zones.corniche.s0,C1=zones.corniche.s1,TROT=4.2;
const o={},a={};export const autres=(s,lat,m=.5)=>{main.at(s,lat,a);for(const k in paths){if(k==='main')continue;const p=paths[k],q=p.project(a.x,a.z,0,1e9,o);if(q.over<1&&q.dist-p.hw(q.s)<m)return false}return true};
// plages : [s, demi-longueur]
const PLAGES=[[1118,26],[1296,30],[1420,24],[1532,26]];const plage=s=>{let k=0;for(const[c,l]of PLAGES)k=Math.max(k,1-smooth(l*.55,l,Math.abs(s-c)));return k};
export function creeCorniche(scene,b,f){const r=rng(77);
 const deb=smooth;ribbon(scene,main,C0,C1,'asphalte',[[h=>-h-.4,0,0xe9e4dc],[h=>-h*.5,.015,0xffffff],[0,.02,0xf4f1ea],[h=>h*.5,.015,0xffffff],[h=>h+.4,0,0xe9e4dc]],{chunk:140,step:2.5});
 // marquages
 const L=.045,bl=0xf6f1e2;bande(f,'lisse',main,C0+4,C1,0,[[-.075,L,bl],[.075,L]],{ok:s=>(s%7)<3.4,step:.85,y:s=>main.baseY(s)});
 for(const s of[-1,1])bord(f,'lisse',main,C0,C1,s,[[-.55,L-.01,bl],[-.4,L-.01]],{step:4});
 // passages piétons
 for(const s0 of[1092,1262,1476])for(let l=-6.6;l<=6.7;l+=1.1)bande(f,'lisse',main,s0,s0+3.2,0,[[l-.3,L+.012,bl],[l+.3,L+.012]],{step:1.6});
 // côté mer : bordure, trottoir, parapet, mur de soutènement
 const S0=C0+2.5,S1=1652;const tr=0xf3e7cd,fin=s=>s<1592?TROT:lerp(TROT,1.5,smooth(1592,1625,s));
 bord(b,'pierreBlanche',main,C0+1,S1,1,[[.0,-.4,0xe8ddc6],[.0,.17,0xf4ecd9],[.28,.18]],{step:2.5});
 bord(b,'dalle',main,C0+1,S1,1,[[.28,.175,0xffffff],[s=>fin(s)*.62,.19,0xf0c9a4],[s=>fin(s)*.72,.19,tr],[s=>fin(s)+.05,.2]],{step:2.5,varie:.08});
 bord(b,'pierreBlanche',main,S0,S1,1,[[s=>fin(s),.15,0xefe5d0],[s=>fin(s)+.02,.9,0xfaf5e8],[s=>fin(s)-.07,.92,0xfffaf0],[s=>fin(s)-.05,1.06,0xfffaf0],[s=>fin(s)+.53,1.06,0xf6efdf],[s=>fin(s)+.55,.92,0xe9dfca],[s=>fin(s)+.46,.9,0xe9dcc2],[s=>fin(s)+.5,-1.2,0xe2d3b4],[s=>fin(s)+1.1,-4.8]],{step:2.5});
 // pilastres du parapet et lampadaires
 for(let s=S0;s<S1;s+=12.5){const e=fin(s),q=main.at(s,main.hw(s)+e+.23);b.box('pierreBlanche',q.x,q.y+.1,q.z,.78,1.12,.72,q.yaw,0xfffaf0,{ao:.15,aoH:.5});b.box('pierreBlanche',q.x,q.y+1.22,q.z,.92,.12,.86,q.yaw,0xf6eedc);if(Math.round((s-S0)/12.5)%2===1&&s<1600){const p=main.at(s,main.hw(s)+1.52);lampadaire(b,p.x,p.y+.17,p.z,p.yaw+Math.PI/2,{double:true})}}
 // bancs de pierre et jardinières contre le parapet
 for(let s=S0+18;s<1580;s+=25){const q=main.at(s,main.hw(s)+TROT-.35);b.box('pierreBlanche',q.x,q.y+.18,q.z,2.6,.42,.5,q.yaw+Math.PI/2,0xf6eedc,{ao:.3,aoH:.4});b.box('bois',q.x,q.y+.6,q.z,2.5,.06,.52,q.yaw+Math.PI/2,0xe0b98a)}
 // jardinières basses, longues-vues, mâts à flammes, kiosque : rien de plus haut que l'horizon entre les lampadaires
 for(let s=S0+6.25,i=0;s<1585;s+=12.5,i++){const q=main.at(s,main.hw(s)+.95),ry=q.yaw;if(i%2===0){b.box('pierreBlanche',q.x,q.y+.17,q.z,.8,.42,2.3,ry,0xf8f1e0,{ao:.25,aoH:.4});for(const e of[-.65,0,.65])pose(b,i%4===0?agave(i%4+(e>0)):buisson(4+(e>0),0x4c6d3a,i%8===2?0xf2a0a8:0xf2c45a),q.x+q.tx*e,q.y+.5,q.z+q.tz*e,i%4===0?.55:.42,i+e*3)}}
 for(let s=S0+50,i=0;s<1585;s+=50,i++){const e=main.at(s,main.hw(s)+TROT+.25);b.cyl('boisPeint',e.x,e.y+1.1,e.z,.06,.035,5.4,6,0xfaf5e8);flamme(f,e.x,e.y+6.3,e.z,e.yaw+2.6,[0x2f7fc0,0xe8483a,0xffd24a][i%3])}
 for(const s of[1172,1338,1508]){const q=main.at(s,main.hw(s)+TROT-.5);b.cyl('metal',q.x,q.y+.18,q.z,.16,.07,1.1,8,0x3f5e63);b.cyl('metal',q.x,q.y+1.35,q.z,.1,.15,.75,8,0x2f8fa8,{ry:Math.atan2(q.rx,q.rz),rx:1.35})}
 kiosque(b,f,1236);kiosque(b,f,1446,0x2f7fc0);
 // rochers et plages en contrebas : nappe irrégulière du mur jusque sous l'eau
 {const P=[],Q=[],c=new THREE.Color(),c2=new THREE.Color(),A={};const N=11;const pt=(s,j,out)=>{const e0=fin(s)+1.0,t=j/N,pl=plage(s);main.at(s,0,A);const y0=main.baseY(s);const w=lerp(13+5*fbm(s*.03,2,2),26,pl);let e=e0+w*t,y;const n=fbm(s*.12,t*5+3,3),n2=noise2(s*.33,t*9);const ro=lerp(y0-3.4,-3.2,Math.pow(t,.62))+(n-.5)*7*Math.sin(t*3.14)+(n2>.6?1.1:0)*(t<.9);const sa=t<.18?lerp(y0-3.6,2.2,smooth(0,.18,t)):lerp(2.2,-2.6,Math.pow((t-.18)/.82,.85));y=lerp(ro,sa,pl);if(j===0){y=y0-3.6}const l=main.hw(s)+e+(n-.5)*2.2*(1-pl)*Math.sin(t*3);out[0]=A.x+A.rx*l;out[1]=y;out[2]=A.z+A.rz*l;out[3]=pl;return out};
  for(let s=S0-8;s<S1-1;s+=45){const e=Math.min(S1,s+45),st=1.8,n=Math.round((e-s)/st),m=main.at((s+e)/2,18,{});P.length=Q.length=0;for(let i=0;i<n;i++)for(let j=0;j<N;j++){const sa=s+(e-s)*i/n,sb=s+(e-s)*(i+1)/n,v=[pt(sa,j,[]),pt(sa,j+1,[]),pt(sb,j,[]),pt(sb,j+1,[])];for(const T of(i+j)&1?[[0,1,2],[1,3,2]]:[[0,1,3],[0,3,2]]){const h=(v[T[0]][1]+v[T[1]][1]+v[T[2]][1])/3,pl=v[0][3],h1=noise2(i*1.7+s,j*2.3);c.set(0xf0e8d6).multiplyScalar(.84+.2*h1);if(h>2.4&&h1>.62)c.lerp(c2.set(0x8a9650),.7);if(h<1.3)c.lerp(c2.set(0x7d7460),.6*(1-pl));if(pl>.4&&j>1){c.lerp(c2.set(h<.5?0xd9c08a:0xf1ddac),smooth(.4,.75,pl))}if(h<-1)c.lerp(c2.set(0xd8d3a4),.6);for(const k of T){P.push(v[k][0]-m.x,v[k][1],v[k][2]-m.z);Q.push(c.r,c.g,c.b)}}}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(Q,3));g.computeVertexNormals();b.add(g,'calcaire',mat4(m.x,0,m.z))}
  for(let i=0;i<120;i++){const s=r.range(S0,S1-6);if(plage(s)>.35&&r()<.85)continue;const e=r.range(8,21),q=main.at(s,main.hw(s)+e),k=r.range(.7,2.6);b.add(rocher(r.int(0,7)),'calcaire',mat4(q.x,r.range(-.7,.6)+(e<11?1.5:0),q.z,r()*6,k,k*r.range(.6,1),k),0xf4eee0)}}
 // escaliers de plage et cabanons colorés au bord de l'eau
 PLAGES.forEach(([s0],i)=>{for(let k=0;k<4;k++){const s=s0-9+k*6,q=main.at(s,main.hw(s)+9.2+(k%2)*.7);cabanon(b,f,q.x,1.9,q.z,-q.yaw+0*Math.PI+Math.atan2(q.rx,q.rz)+q.yaw,40+i*5+k,{w:4,d:3.2})}
  for(let k=0;k<4;k++){const q=main.at(s0+16-k*8+r.range(-2,2),main.hw(s0)+r.range(15,18));parasol(b,q.x,1.4,q.z,r.pick([0xe8604c,0xf3cf7a,0x5e93b8,0x27a3b0,0xf6f0e2]),r()*.2)}
  // barque tirée au sec
  const q=main.at(s0+18,main.hw(s0)+15);barque(b,q.x,1.1,q.z,r()*3,r.pick([0x5e93b8,0xe8604c,0x4f7f6b]),.08)});
 // côté terre : bordure, trottoir étroit, muret de restanque, coteau
 const G0=C0+22,G1=1578;const portail=s=>((s-G0)%46)<3.2,mh=s=>.9+.75*smooth(1130,1190,s)+.5*noise2(s*.02,4);
 bord(b,'pierreBlanche',main,C0+1,G1,-1,[[0,-.4,0xe8ddc6],[0,.17,0xf4ecd9],[.28,.18]]);
 bord(b,'dalle',main,C0+1,G1,-1,[[.28,.175,tr],[2.15,.2]],{varie:.08});
 bord(b,'pierre',main,G0,G1,-1,[[2.1,-.2,0xe6d6b6],[2.22,mh,0xfdf6e4],[2.16,s=>mh(s)+.02,0xfaf3e2],[2.16,s=>mh(s)+.14,0xf6eedc],[2.72,s=>mh(s)+.14,0xeadfc6],[2.72,s=>mh(s)-.6]],{ok:s=>!portail(s),varie:.12});
 bord(b,'terre',main,G0,G1,-1,[[2.6,s=>mh(s)-.12,0xc79c62],[4.6,s=>mh(s)-.05,0x93994f],[8.5,s=>{const q=main.at(s,-main.hw(s)-8.5,A2);return solH(q.x,q.z)-main.baseY(s)-.15}]],{ok:s=>!portail(s),varie:.25});
 for(let s=G0;s<G1;s+=46)for(const d of[-.35,3.55]){const q=main.at(s+d,-main.hw(s+d)-2.4);b.box('pierreBlanche',q.x,q.y-.2,q.z,.75,2.6,.75,q.yaw,0xf8f1e0,{ao:.2});b.box('pierreBlanche',q.x,q.y+2.4,q.z,.95,.16,.95,q.yaw,0xf6eedc);b.sphere('pierreBlanche',q.x,q.y+2.75,q.z,.25,.25,.25,8,0xf8f1e0);
  if(d<0){for(let k=0;k<7;k++){const p=main.at(s+1.6,-main.hw(s)-2.9-k*.42);b.box('pierre',p.x,p.y-.3,p.z,3.1,.45+k*.2,.44,p.yaw+Math.PI/2,0xefe4cb)}}}
 // bougainvillées et lauriers-roses qui débordent du muret
 for(let s=G0+5;s<G1;s+=r.range(3.4,7.5)){if(portail(s)||portail(s+1.5))continue;const q=main.at(s,-main.hw(s)-r.range(2.95,3.6)),t=r();const y=q.y+mh(s);const pr=t<.28?buisson(r.int(0,2),0x8e2f62,0xe26aa6):t<.45?buisson(r.int(3,5),0x4c6d3a,0xf0b6c0):t<.72?buisson(r.int(0,3)):agave(r.int(0,3));pose(b,pr,q.x,y-.1,q.z,t<.72?r.range(.85,1.35):r.range(.9,1.4),r()*6)}
 // villas
 const vues=[];let k=0;for(let s=1108;s<1572;s+=r.range(19,25)){const e=r.range(11.5,14.5),q=main.at(s,-main.hw(s)-e),y=Math.max(solH(q.x,q.z),q.y+mh(s)*.7)+.1;if(s>1210&&s<1232)continue;vues.push([q.x,q.z]);villa(b,f,q.x,y,q.z,Math.atan2(q.rx,q.rz)+r.range(-.14,.14),k++,{n:r.pick([1,2,2,2,3]),base:4});
  if(r()<.8){const p=main.at(s+r.range(9,12),-main.hw(s)-r.range(7,12));vues.push([p.x,p.z]);const Y=Math.max(solH(p.x,p.z),0);r()<.6?pose(b,pinParasol(r.int(0,4)),p.x,Y,p.z,r.range(.85,1.15),r()*6):pose(b,cypres(r.int(0,2)),p.x,Y,p.z,r.range(.8,1.1))}}
 for(let i=0;i<46;i++){const s=r.range(1090,1590),e=r.range(28,95),q=main.at(s,-main.hw(s)-e);if(!libre(q.x,q.z,16)||vues.some(v=>Math.hypot(v[0]-q.x,v[1]-q.z)<13))continue;const y=solH(q.x,q.z);if(y<3)continue;vues.push([q.x,q.z]);if(r()<.4)villa(b,f,q.x,y+.4,q.z,Math.atan2(q.rx,q.rz)+r.range(-.5,.5),60+i,{pergola:false,base:5});else pose(b,r()<.75?pinLoin(r.int(0,3)):cypres(r.int(0,2)),q.x,y,q.z,r.range(.9,1.4),r()*6)}
 // palmiers du début de corniche et pins côté promenade
 for(let s=C0+18;s<1165;s+=11.5){const q=main.at(s,-main.hw(s)-3.75);pose(b,palmier(r.int(0,4)),q.x,q.y+mh(s)-.3,q.z,r.range(.9,1.1),r()*6)}
 for(let s=1186;s<1560;s+=37){const q=main.at(s,-main.hw(s)-4.6);pose(b,(s/37|0)%2?palmier(r.int(0,4)):pinParasol(r.int(0,4)),q.x,q.y+1,q.z,.95,r()*6)}
 // garrigue
 for(let i=0;i<110;i++){const s=r.range(1085,1600),q=main.at(s,-main.hw(s)-r.range(6,46));if(!libre(q.x,q.z,4))continue;pose(f,buissonLoin(r.int(0,3)),q.x,solH(q.x,q.z)-.1,q.z,r.range(.7,1.6),r()*6)}
}
const A2={};
export function parasol(b,x,y,z,col,rz=0){b.cyl('boisPeint',x,y-.3,z,.04,.04,2.5,5,0xf6f0e2,{rz});const n=10,p=[],c=[],C=new THREE.Color(),W=new THREE.Color(0xf8f3e6);for(let i=0;i<n;i++){const a=i/n*6.283,d=(i+1)/n*6.283;p.push(0,2.5,0,Math.cos(d)*1.35,1.95,Math.sin(d)*1.35,Math.cos(a)*1.35,1.95,Math.sin(a)*1.35);C.set(col);const q=i%2?C:W;for(let k=0;k<3;k++)c.push(q.r,q.g,q.b)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.computeVertexNormals();b.add(g,'tissu',mat4(x,y-.25,z,0,1,1,1,0,rz))}
let gB=null;export function barque(b,x,y,z,ry,col,rz=0,L=1){if(!gB){const p=[],c=[],N=8;const sec=t=>{const w=.85*Math.sin(Math.PI*Math.pow(t*.88+.08,.8)),k=.12+.5*Math.pow(Math.abs(t-.45)*1.6,2.4);return[w,k]};const zf=t=>-2.4+4.8*t;const add=(a,b2,c2,k)=>{p.push(...a,...b2,...c2);for(let i=0;i<3;i++)c.push(k,k,k)};
  for(let i=0;i<N;i++){const t0=i/N,t1=(i+1)/N,[w0,k0]=sec(t0),[w1,k1]=sec(t1),z0=zf(t0),z1=zf(t1),h0=.62+k0*.5,h1=.62+k1*.5;for(const s of[-1,1]){const q=(a,b2,c2,d2,k)=>{if(s>0){add(a,b2,c2,k);add(a,c2,d2,k)}else{add(a,c2,b2,k);add(a,d2,c2,k)}};q([s*w0*.45,k0-.25,z0],[s*w0,h0,z0],[s*w1,h1,z1],[s*w1*.45,k1-.25,z1],1);q([0,k0-.32,z0],[s*w0*.45,k0-.25,z0],[s*w1*.45,k1-.25,z1],[0,k1-.32,z1],.8);q([s*w0,h0,z0],[s*w0*.86,h0-.02,z0],[s*w1*.86,h1-.02,z1],[s*w1,h1,z1],1.35);q([s*w0*.86,h0-.02,z0],[0,.18+k0*.3,z0],[0,.18+k1*.3,z1],[s*w1*.86,h1-.02,z1],.62)}}
  gB=new THREE.BufferGeometry();gB.setAttribute('position',new THREE.Float32BufferAttribute(p,3));gB.setAttribute('color',new THREE.Float32BufferAttribute(c,3));gB.computeVertexNormals()}
 b.add(gB,'boisPeint',mat4(x,y,z,ry,L,L,L,0,rz),col);for(const d of[-.7,.6])b.box('bois',x+Math.sin(ry)*d*L,y+.48*L,z+Math.cos(ry)*d*L,1.4*L,.06*L,.3*L,ry,0xd9b98c)}
export function flamme(f,x,y,z,ry,col){const P=[],Q=[],C=new THREE.Color(),N=7,L=2.6;for(let i=0;i<N;i++){const g=(k,v)=>[k/N*L,v*.62*(1-k/N*.96)-.1-k*k*.012,Math.sin(k*1.1)*.13],a=g(i,0),d=g(i+1,0),e=g(i+1,-1),h=g(i,-1);C.set(i%3===1?0xfaf5e8:col);for(const v of[a,h,e,a,e,d]){P.push(...v);Q.push(C.r,C.g,C.b)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(Q,3));g.computeVertexNormals();f.add(g,'tissu',mat4(x,y,z,ry))}
// petit kiosque à glaces rond, toit rayé
function kiosque(b,f,s,col=0xe8604c){const q=main.at(s,main.hw(s)+2.75),x=q.x,y=q.y+.18,z=q.z;b.cyl('boisPeint',x,y,z,1.18,1.18,1.05,10,0xfaf5e8,{ao:.2,aoH:.8});for(let i=0;i<10;i++){const a=i/10*6.283;b.box('boisPeint',x+Math.sin(a)*1.14,y+.05,z+Math.cos(a)*1.14,.34,.95,.05,a,i%2?0x8fbfa8:col)}b.cyl('bois',x,y+1.05,z,1.36,1.36,.08,10,0xe0b98a);for(let i=0;i<5;i++){const a=i/5*6.283;b.cyl('boisPeint',x+Math.sin(a)*1.05,y+1.1,z+Math.cos(a)*1.05,.05,.05,1.25,5,0xfaf5e8)}b.cyl('verre',x,y+1.13,z,.8,.8,.9,8,0x5a3a2a);
 const P=[],Q=[],C=new THREE.Color(),N=20,R=1.55,g=(i,r,h)=>[Math.sin(i/N*6.283)*r,h,Math.cos(i/N*6.283)*r];for(let i=0;i<N;i++){C.set((i>>1)%2?0xfaf5e8:col);const T=[g(i,R,2.35),g(i+1,R,2.35),[0,3.25,0],g(i,R,2.08),g(i+1,R,2.08),g(i+1,R,2.35),g(i,R,2.08),g(i+1,R,2.35),g(i,R,2.35)];for(const v of T){P.push(...v);Q.push(C.r,C.g,C.b)}}const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P,3));G.setAttribute('color',new THREE.Float32BufferAttribute(Q,3));G.computeVertexNormals();b.add(G,'tissu',mat4(x,y,z));b.sphere('boisPeint',x,y+3.3,z,.13,.13,.13,8,0xffd24a)}
