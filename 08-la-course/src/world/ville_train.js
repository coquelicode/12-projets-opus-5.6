// VILLE — le train crème et bleu (voiture de tête profilée, dessin inventé), à quai, portes ouvertes.
import * as THREE from 'three';import {Lot,Rep,mat4,arc,tube,etoile,plaque} from './ville_outils.js';import {QUAI} from './ville_gare.js';
const CR=0xf7ecd0,BL=0x2f6fa6,BC=0x86c5ea,TO=0x4d6472,SO=0x23282d;
// profil de caisse : [demi-largeur, y, teinte] du bas vers le toit
const PF=[[1.38,.55,BL],[1.56,.8,BL],[1.6,1.5,BL],[1.6,1.62,0xffffff],[1.6,1.7,CR],[1.6,2.9,CR],[1.56,3.05,CR],[1.52,3.12,TO],[1.25,3.62,TO],[.7,3.92,TO],[0,4.0,TO]];
function caisse(R,L,nez){const n=nez?34:1,p=[],c=[],ix=[],K=new THREE.Color();const NL=5.6; // +z = avant
 const sec=[];for(let i=0;i<=n;i++){const t=nez?i/n:i;let z,kx=1,ky=1,dy=0;if(nez){if(i===0){z=-L/2}else{const u=(i-1)/(n-1);z=L/2-NL+NL*Math.sin(u*Math.PI/2);const v=(z-(L/2-NL))/NL;kx=Math.pow(Math.max(0,1-Math.pow(v,2.7)),.5);ky=Math.pow(Math.max(0,1-Math.pow(v,3.2)),.5)}}else z=t?L/2:-L/2;sec.push([z,kx,ky])}
 for(let j=0;j<PF.length-1;j++){const a=PF[j],b=PF[j+1];for(const s of[-1,1]){const o=p.length/3;for(const[z,kx,ky]of sec){for(const q of[a,b]){const y=q[1]>1.6?1.6+(q[1]-1.6)*ky:1.6-(1.6-q[1])*(.72+.28*ky);p.push(s*q[0]*kx,y,z);K.set(b[2]);c.push(K.r,K.g,K.b)}}for(let i=0;i<sec.length-1;i++){const k=o+i*2;s>0?ix.push(k,k+1,k+2,k+1,k+3,k+2):ix.push(k,k+2,k+1,k+1,k+2,k+3)}}}
 // le dessous de caisse et le bout arrière
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();
 // lisser entre bandes voisines
 const N=g.attributes.normal,P=g.attributes.position,mp={};for(let i=0;i<P.count;i++){const k=P.getX(i).toFixed(3)+','+P.getY(i).toFixed(3)+','+P.getZ(i).toFixed(3);(mp[k]||(mp[k]=[])).push(i)}for(const k in mp){let x=0,y=0,z=0;for(const i of mp[k]){x+=N.getX(i);y+=N.getY(i);z+=N.getZ(i)}const l=Math.hypot(x,y,z)||1;for(const i of mp[k])N.setXYZ(i,x/l,y/l,z/l)}
 R.add(g,'vernis');const e=[];for(const q of PF)e.push([q[0],q[1]]);for(const q of PF.slice().reverse())e.push([-q[0],q[1]]);R.add(plaque(e,.1),'lisse',mat4(0,0,-L/2),0x39444c);if(!nez)R.add(plaque(e,.1),'lisse',mat4(0,0,L/2),0x39444c)}
function bogie(R,z){R.box('lisse',0,.32,z,2.3,.42,3.0,0,SO);for(const s of[-1,1])for(const e of[-1,1]){R.cyl('metal',s*.86,.46,z+e*.95,.46,.46,.14,16,0x59626a,{rz:Math.PI/2});R.cyl('lisse',s*1.0,.46,z+e*.95,.17,.17,.3,8,0xb93a26,{rz:Math.PI/2})}}
// portes : z des portes (côté ouest = -x, ouvertes), fenêtres ailleurs
function voiture(R,L,nez,portes){caisse(R,L,nez);bogie(R,-L/2+3);bogie(R,L/2-(nez?5.2:3));R.box('lisse',0,.3,0,2.2,.5,L-12,0,SO);const z1=nez?L/2-5.4:L/2-1.2;
 for(const s of[-1,1]){// filets
  R.box('ville_or',s*1.61,1.6,(-L/2+z1)/2,.05,.09,z1+L/2);R.box('ville_or',s*1.61,1.3,(-L/2+z1)/2,.04,.05,z1+L/2);R.box('vernis',s*1.605,2.96,(-L/2+z1)/2,.05,.08,z1+L/2,0,BL);
  let z=-L/2+1.3;while(z<z1-.8){const d=portes.find(q=>Math.abs(q-z-.75)<1.45);if(d!==undefined&&d-z>-.6){z=d+1.25;continue}
   R.box('metal',s*1.6,1.8,z+.65,.07,1.06,1.34,0,0xdfe4e6);R.box('ville_vitre',s*1.625,1.87,z+.65,.05,.92,1.18,0,0xffc26a);R.box('tissu',s*1.645,2.55,z+.65,.02,.24,1.18,0,0xd98b3c);z+=1.62}
  for(const d of portes){const o=s<0; // porte ouverte côté quai
   if(o){R.box('lisse',s*1.6,.62,d,.06,2.42,1.5,0,0x3a2a1e);R.box('ville_vitre',s*1.63,.72,d,.04,2.2,1.24,0,0xffd48a);R.box('boisPeint',s*1.655,.72,d-.05,.02,1.15,.7,0,0xa8643a);
    for(const e of[-1,1]){R.box('vernis',s*1.98,.72,d+e*.72,.68,2.2,.07,0,BL);R.box('ville_vitre',s*1.98,1.85,d+e*.72,.42,.8,.09,0,0xffc26a);R.box('ville_or',s*1.68,.9,d+e*.6,.05,1.4,.05)}R.box('metal',s*1.8,.5,d,.5,.08,1.3,0,0xc9cfd2);R.sph('ville_lampe',s*1.7,3.02,d,.12,.1,.12,7)}
   else{R.box('vernis',s*1.61,.68,d,.05,2.3,1.3,0,BC);R.box('ville_vitre',s*1.64,1.85,d,.04,.85,.8,0,0xffc26a)}}}
 for(let i=0;i<Math.floor(L/4);i++)R.box('metal',0,3.93,-L/2+3+i*3.4,.8,.24,1.1,0,0x8c9aa2);
 if(nez){const F=L/2; // face avant : pare-brise panoramique, phares, moustaches dorées
  const w=[];const G=new THREE.BufferGeometry(),p=[],ix=[];const NL=5.6,N=26;const pos=(a,yy)=>{const vv=Math.pow(1-Math.pow(Math.sin(Math.abs(a)),2),1/2.7);return[a,yy,vv]};
  for(let i=0;i<=N;i++){const x=-1.5+3*i/N;for(const y of[2.0,2.82]){const u=Math.min(.999,Math.abs(x)/1.6),vz=Math.pow(1-u*u,1/2.7);let z=vz;const ky=(y-1.6)/(3.0-1.6)*.9;z=Math.min(z,Math.pow(Math.max(0,1-ky*ky*.72),1/3.2));p.push(x*1.02,y,F-NL+NL*z+.07)}if(i<N){const o=i*2;ix.push(o,o+2,o+1,o+1,o+2,o+3)}}
  G.setAttribute('position',new THREE.Float32BufferAttribute(p,3));G.setIndex(ix);G.computeVertexNormals();R.add(G,'ville_vitre',null,0xffc26a);
  R.box('metal',0,1.98,F-.36,.1,.88,.5,0,0xe8ecee);
  for(const s of[-1,1]){R.cyl('metal',s*.78,1.25,F-.62,.34,.36,.55,16,0xe8ecee,{rx:Math.PI/2});R.cyl('ville_lampe',s*.78,1.25,F-.1,.27,.24,.08,14,0xffffff,{rx:Math.PI/2});for(let k=0;k<3;k++)R.add(tube([[0,1.62-k*.17,F+.03,.045],[s*.6,1.62-k*.17,F-.14,.045],[s*1.15,1.64-k*.17,F-.95,.045],[s*1.5,1.66-k*.17,F-2.2,.04],[s*1.62,1.66-k*.17,F-4.4,.03]],14,5),'ville_or')}
  R.cyl('ville_lampe',0,3.42,F-1.75,.2,.18,.2,12,0xffffff,{rx:Math.PI/2});R.add(etoile(8,.16,.4,.12),'ville_or',mat4(0,1.45,F+.05));
  R.box('lisse',0,.35,F-1.1,2.5,.35,1.2,0,SO);for(const s of[-1,1])R.cyl('metal',s*.8,.62,F-.55,.2,.24,.5,12,0xb9c0c4,{rx:Math.PI/2})}}
export function creerTrain(scene){const T=new THREE.Group();T.name='train';scene.add(T);const A=new Lot(T,{name:'train',alias:{boisPeint:'vernis',tissu:'vernis',lisse:'vernis'}}),k=1.08;
 // origine du groupe : avant du nez, sur le rail
 const R=new Rep(A,mat4(0,0,0,0,k,k,k));voiture(R.sous(0,0,-9.5),19,true,[-5.2]);R.box('lisse',0,.7,-19.4,2.0,2.4,.9,0,0x2a2e33);voiture(R.sous(0,0,-29.8),20,false,[-6.5,6.5]);R.box('lisse',0,.7,-40.2,2.0,2.4,.9,0,0x2a2e33);voiture(R.sous(0,0,-50.6),20,false,[-6.5,6.5]);A.fin();
 const Z0=QUAI.bout-1.6;T.position.set(QUAI.x,QUAI.rail,Z0);const trainPos=new THREE.Vector3(QUAI.x-1.75*k,QUAI.rail+.72*k,Z0-(9.5+5.2)*k);let v=0,t=0,part=0;
 return{T,trainPos,reset(){v=0;t=0;part=0;T.position.z=Z0;T.visible=true},update(dt,G,env){const lose=G.phase==='lose'||(G.phase==='end'&&!G.won);if(lose){part+=dt;if(part>.35)v=Math.min(24,v+dt*4.2);T.position.z-=v*dt;if(T.position.z<Z0-110)T.visible=false}
  t+=dt;const c=G.car;if(T.visible&&G.progress>.93&&t>.16){t=0;const i=Math.floor(G.t*6.1)%4,z=T.position.z-[3.2,8.5,14,19.5][i],s=i%2?-1:1;env?.fx?.smoke?.(QUAI.x-1.6,QUAI.rail+.35,z,-.9-.4*s,.55,.3*s,.9,0xf6efe4)}}}}
