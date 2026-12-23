// OBJETS QUI S'ENVOLENT : cageots, oranges, parasols, chaises, cartons, boules de pétanque. Un maillage à os + des oranges instanciées.
import * as THREE from 'three';import {Forge,Rig,trs,mul,mm,pt} from './forge.js';import {OBJ,BOULES,PET,mainS} from './layout.js';import {main} from '../core/track.js';import {clamp,rng} from '../core/math.js';
const PI=Math.PI,NO=260,GR=16;
export function createProps(scene,G,env,mat){const F=new Forge();F.q=.75;const r=rng(991),I=[],idx=[0];let nb=0;
 // chaque objet : liste de morceaux (os) ; geste = position locale de repos
 const M={
  cageot(o){const bo=[0xc89a5e,0xb98548,0xd3a86c][I.length%3],L=[];const lat=(x,z,ry,w)=>{F.use(nb,'bois');for(const y of[-.075,.0,.075])F.box(0,y,0,w,.055,.014,bo,0);for(const s of[-1,1])F.box(s*(w/2-.02),0,-.010,.035,.24,.014,0x9c6f3d,0);L.push([x,.14,z,ry]);nb++};
   lat(0,.215,0,.68);lat(0,-.215,PI,.68);lat(.335,0,PI/2,.42);lat(-.335,0,-PI/2,.42);
   F.use(nb,'bois').box(0,0,0,.66,.018,.42,bo,0);L.push([0,.025,0,0]);nb++;
   F.use(nb,'verni');for(let i=0;i<6;i++)for(let j=0;j<4;j++){const c=[0xf08a1c,0xf59a2a,0xe87a14][(i*3+j)%3];F.ell(-.265+i*.106+(j%2)*.02,.045*Math.sin((i*7+j*5)%4)*.5+.0,-.155+j*.103,.055,.053,.055,c,6,4,[.35,1])}F.use(nb,'mat').box(0,-.03,0,.62,.05,.38,0xc96a14,0);L.push([0,.245,0,0]);nb++;return L},
  parasol(o){const H=o.plage?2.05:2.45,R=o.plage?1.15:1.45,c=o.c,b=0xfffaf0;F.use(nb,'bois').limb([0,-1.0,0],[0,H-1.0+.12,0],.022,.018,0xb98548,6,1);F.use(nb,'verni').ell(0,H-.86,0,.035,.05,.035,c,8,5);const S=8;for(let i=0;i<S;i++){const C=i%2?c:b;for(const inv of[0,1])F.use(nb,'tissu').grid(3,4,(u,v)=>{const a=(i+u)/S*PI*2,k=v*R,creux=1-.05*Math.sin(u*PI)*v;return[Math.cos(a)*k*creux,H-1.0-.46*Math.pow(v,1.7)-inv*.008,Math.sin(a)*k*creux]},inv?mix(C,.72):C,{out:inv?null:[0,-9,0],dans:inv?[0,-9,0]:null});
    for(const inv of[0,1])F.grid(2,1,(u,v)=>{const a=(i+u)/S*PI*2,k=R*(1-.05*Math.sin(u*PI));return[Math.cos(a)*k,H-1.46-v*(.14+.03*Math.sin(u*PI)),Math.sin(a)*k]},i%2?b:c,{out:inv?null:[0,0,0],dans:inv?[0,0,0]:null})}
   F.use(nb,'mat').lathe([[.20,-1.0],[.20,-.95],[.05,-.93]],0x8a8378,8,{});nb++;return[[0,1.0,0,0]]},
  chaise(o){const c=[0x5e93b8,0xf3cf7a,0xc9402f][I.length%3];F.use(nb,'laque').box(0,.0,0,.40,.035,.40,c,.012);for(const x of[-.17,.17]){F.limb([x,-.45,-.17],[x,0,-.16],.013,.013,c,5,1).limb([x,-.45,.20],[x,.43,.19],.013,.013,c,5,1)}for(const y of[.16,.28,.40])F.box(0,y,.19,.38,.07,.016,c,0);nb++;return[[0,.45,0,0]]},
  table(o){F.use(nb,'acier').limb([0,-.70,0],[0,0,0],.025,.025,0x8a9096,6,1).lathe([[.24,-.72],[.22,-.69],[.03,-.66]],0x5a6066,10,{});F.use(nb,'laque').lathe([[.0,.0],[.37,.0],[.38,.012],[.37,.026],[.0,.026]],0xfffaf0,18,{});F.use(nb,'verni').lathe([[.03,.03],[.034,.15]],0xf3cf7a,8,{x:.12}).lathe([[.03,.03],[.034,.14]],0x9fd0e0,8,{x:-.1,z:.1});F.lathe([[.045,.03],[.048,.18],[.02,.24],[.02,.30]],0x3f7a5a,8,{x:-.05,z:-.12});nb++;return[[0,.72,0,0]]},
  carton(o){const c=[0xc79a63,0xb98a54][I.length%2];F.use(nb,'mat').box(0,0,0,.52,.40,.40,c,0).box(0,.2015,0,.53,.004,.07,0xe6d3a8,0).box(0,.0,.2005,.07,.41,.004,0xe6d3a8,0);nb++;return[[0,.205,0,0]]},
  transat(o){const c=[0xe2543c,0x4f9fc4,0xf3cf7a][I.length%3];F.use(nb,'bois');for(const x of[-.28,.28])F.limb([x,-.18,-.62],[x,.52,.45],.018,.018,0xc08a52,5,1).limb([x,-.18,.42],[x,.14,-.25],.018,.018,0xc08a52,5,1);for(let i=0;i<7;i++)for(const inv of[0,1])F.use(nb,'tissu').grid(1,4,(u,v)=>[-.26+(i+u)*.0743,-.14+v*.64-.12*Math.sin(v*PI)-inv*.006,-.58+v*1.02],i%2?0xfffaf0:c,{out:inv?null:[0,-9,0],dans:inv?[0,-9,0]:null});nb++;return[[0,.20,0,0]]},
  boule(o){F.use(nb,'acier').ell(0,0,0,.045*(o.k===1?.45:1.15),.045*(o.k===1?.45:1.15),.045*(o.k===1?.45:1.15),o.k===1?0xf08a1c:o.k===2?0x9aa2a8:0xd6dade,10,7);nb++;return[[0,.05,0,0]]}};
 const mix=(c,k)=>{const q=new THREE.Color(c);return[q.r*k,q.g*k,q.b*k*1.04]};
 const L=[...OBJ,...BOULES.map(([s,lat,k])=>({p:main,s,lat,type:'boule',k,grp:'petanque',m:s}))].sort((a,b)=>a.m-b.m);
 for(const o of L){const b0=nb,rest=M[o.type](o);idx.push(F.I.length);const a=o.p.at(o.s,o.lat,{});I.push({o,b0,rest,m:o.m,x:a.x,z:a.z,y:o.p.height(o.s)+.02+(o.h||0),yaw:a.yaw+(o.ry||0)+(o.type==='parasol'?r()*6:o.type==='boule'||o.type==='chaise'?0:r.range(-.09,.09)),on:false,st:0,morceaux:rest.map(()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,a:0,b:0,c:0,wa:0,wb:0,wc:0,h:0,dort:false}))})}
 const rig=new Rig(nb),mesh=rig.mesh(F.geometry(),mat);mesh.name='acteurs:objets';mesh.visible=false;scene.add(mesh);
 const om=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.5});om.name='acteurs_orange';const or=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.052,1),om,NO);or.name='acteurs:oranges';or.frustumCulled=false;or.castShadow=true;or.receiveShadow=true;or.count=0;const cc=new THREE.Color();for(let i=0;i<NO;i++)or.setColorAt(i,cc.set([0xf08a1c,0xf59a2a,0xe87a14,0xf7a93a][i%4]));scene.add(or);
 const O=Array.from({length:NO},()=>({n:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,h:0,t:99,d:true}));let on=0,oa=0,vivantes=false;let rr=rng(5),groupes={};
 const A=mm(),B=mm(),C=mm();
 const poser=o=>{trs(A,o.x,o.y,o.z,o.yaw);o.rest.forEach((q,i)=>{trs(B,q[0],q[1],q[2],q[3]);mul(C,A,B);rig.set(o.b0+i,C)})};
 const cacher=o=>{for(let i=0;i<o.rest.length;i++)rig.hide(o.b0+i)};
 const orange=(x,y,z,vx,vy,vz,h)=>{const q=O[on];on=(on+1)%NO;oa=Math.min(NO,oa+1);Object.assign(q,{x,y,z,vx,vy,vz,h,t:0,d:false});vivantes=true};
 const evt=(k,n,o)=>{if(groupes[k])return false;groupes[k]=1;G.emit(n,{x:o.x,y:o.y+.5,z:o.z});return true};
 function frapper(o,c){const T=o.o.type;o.st=1;const v=c.speed,fx=c.vx/(v||1),fz=c.vz/(v||1),dx=o.x-c.x,dz=o.z-c.z,cote=Math.sign(dx*-fz+dz*fx)||(rr()<.5?-1:1),lx=-fz*cote,lz=fx*cote,kv=clamp(v,6,46);trs(A,o.x,o.y,o.z,o.yaw);
  o.rest.forEach((q,i)=>{const m=o.morceaux[i],p=pt(A,q[0],q[1],q[2]);Object.assign(m,{x:p[0],y:p[1],z:p[2],a:0,b:o.yaw+q[3],c:0,h:o.y-(o.o.h||0),dort:false,dead:false});
   if(T==='parasol'){const e=rr.range(3.2,6);m.vx=fx*kv*.42+lx*e;m.vz=fz*kv*.42+lz*e;m.vy=rr.range(8.5,11.5);m.wa=rr.range(-3,3);m.wb=rr.range(7,13)*(rr()<.5?-1:1);m.wc=rr.range(-3,3);m.voile=1}
   else if(T==='boule'){const e=rr.range(1.5,5);m.vx=fx*kv*.35+lx*e;m.vz=fz*kv*.35+lz*e;m.vy=rr.range(.6,3.2);m.wa=m.wc=9;m.roule=1}
   else{const e=rr.range(1.5,T==='cageot'?7.5:6);m.vx=fx*kv*rr.range(.35,.75)+lx*e+rr.range(-2,2);m.vz=fz*kv*rr.range(.35,.75)+lz*e+rr.range(-2,2);m.vy=rr.range(4,T==='cageot'?9.5:8);m.wa=rr.range(-11,11);m.wb=rr.range(-8,8);m.wc=rr.range(-11,11);m.voile=0}});
  if(T==='cageot'){o.morceaux[5].dead=true;rig.hide(o.b0+5);const n=GR;for(let i=0;i<n;i++){const e=rr.range(-1.5,7);orange(o.x+rr.range(-.3,.3),o.y+.25+rr.range(0,.15),o.z+rr.range(-.2,.2),fx*kv*rr.range(.25,.95)+lx*e+rr.range(-2,2),rr.range(3,10.5),fz*kv*rr.range(.25,.95)+lz*e+rr.range(-2,2),o.y-(o.o.h||0))}
   if(evt('o'+o.o.grp,'oranges',o))G.say?.('oranges');env.fx?.dust?.(o.x,o.y+.3,o.z,fx*3,1.5,fz*3,.7,0xe8c48a)}
  else if(T==='parasol')evt('p'+Math.floor(o.m/16),'parasol',o)}
 return{I,O,mesh,or,tris:F.I.length/3,reset(){for(const o of I){o.st=0;o.on=false}for(let i=0;i<nb;i++)rig.hide(i);for(const q of O){q.t=99;q.d=true}on=oa=0;or.count=0;vivantes=false;mesh.visible=false;rr=rng(5);groupes={}},
 update(dt,G){const c=G.car,ms=c.loc.main,v=c.speed,fx=-Math.sin(c.yaw),fz=-Math.cos(c.yaw);let a=1e9,b=-1;const actif=G.phase!=='intro';
  for(let i=0;i<I.length;i++){const o=I[i],dm=o.m-ms;if(dm>150||dm<-60){if(o.on){o.on=false;cacher(o)}continue}if(!o.on){o.on=true;if(!o.st)poser(o)}a=Math.min(a,i);b=i;
   if(!o.st){const dx=o.x-c.x,dz=o.z-c.z,p=dx*fx+dz*fz,q=dx*-fz+dz*fx,k=o.o.type==='parasol'?.62:.36,vis=v*dt;if(actif&&v>1.2&&p<2.1+k+vis*.5&&p>-2.1-k&&Math.abs(q)<.88+k&&c.y<o.y+2.0&&c.y>o.y-(o.o.h||0)-2){frapper(o,c);// un cageot entraîne toute sa pile
      if(o.o.grp&&o.o.type==='cageot')for(const w of I)if(!w.st&&w.o.grp===o.o.grp&&Math.hypot(w.x-o.x,w.z-o.z)<.72)frapper(w,c)}
     // la partie de pétanque : les boules se dispersent quand le taxi arrive
     else if(actif&&o.o.type==='boule'&&v>3&&Math.hypot(dx,dz)<5.5&&Math.abs(c.y-o.y)<3){frapper(o,c)}}
   if(o.st===1&&dt>0){let tous=true;for(let j=0;j<o.rest.length;j++){const m=o.morceaux[j];if(m.dead||m.dort)continue;tous=false;const n=Math.max(1,Math.ceil(dt/.017)),h=dt/n;for(let s=0;s<n;s++){
      if(m.voile){// le parasol plane et tournoie
       const g=m.vy<0?5.2:13;m.vy-=g*h;const dr=Math.exp(-(m.vy<0?1.6:.75)*h);m.vx*=dr;m.vz*=dr;if(m.vy<0)m.vy*=Math.exp(-1.3*h);m.vx+=Math.sin(m.b*.7)*2*h}else m.vy-=17*h;
      m.x+=m.vx*h;m.y+=m.vy*h;m.z+=m.vz*h;m.a+=m.wa*h;m.b+=m.wb*h;m.c+=m.wc*h;const ray=m.voile?.55:m.roule?.05:.11;if(m.y<m.h+ray){m.y=m.h+ray;if(m.vy<-1.6){m.vy*=-(m.roule?.38:.34)}else m.vy=0;const f=m.roule?Math.exp(-.7*h):.72;m.vx*=f;m.vz*=f;if(m.roule){m.wa=-m.vz*14;m.wc=m.vx*14}else{m.wa*=.6;m.wb*=.65;m.wc*=.6;if(m.voile){m.c+=(1.75-m.c)*.10;m.a*=.9}}if(Math.abs(m.vx)+Math.abs(m.vz)<.25&&m.vy===0){m.dort=true;if(!m.voile&&!m.roule&&o.o.type==='cageot'){m.a=Math.round(m.a/PI*2)*PI/2;m.c=0;m.y=m.h+(Math.round(m.a/PI*2)%2?.02:.12)}}}}
     trs(C,m.x,m.y,m.z,m.b,m.a,m.c);rig.set(o.b0+j,C)}if(tous)o.st=2}
   else if(o.st&&dt>=0&&o.on&&!o.vu2){}}
  mesh.visible=b>=0;if(b>=0){mesh.geometry.setDrawRange(idx[a],idx[b+1]-idx[a]);{let u=-1,w=-1;for(let i=a;i<=b;i++){const d=I[i].m-ms;if(d>-22&&d<62){if(u<0)u=i;w=i}}mesh.ombre=u<0?[0,0]:[idx[u],idx[w+1]-idx[u]]}}
  // oranges
  if(vivantes){let viv=false,k=0;const E=or.instanceMatrix.array;for(let i=0;i<oa;i++){const q=O[i];if(q.t>9){continue}q.t+=dt;viv=true;if(!q.d&&dt>0){const n=Math.max(1,Math.ceil(dt/.017)),h=dt/n;for(let s=0;s<n;s++){q.vy-=17*h;q.x+=q.vx*h;q.y+=q.vy*h;q.z+=q.vz*h;if(q.y<q.h+.052){q.y=q.h+.052;if(q.vy<-1){q.vy*=-.52;q.vx*=.86;q.vz*=.86}else{q.vy=0;const f=Math.exp(-1.0*h);q.vx*=f;q.vz*=f;if(Math.abs(q.vx)+Math.abs(q.vz)<.12)q.d=true}}}}
    const e=k*16,sc=q.t>8.4?Math.max(.01,(9-q.t)/.6):1,an=q.x*9+q.z*7,ca=Math.cos(an)*sc,sa=Math.sin(an)*sc;E[e]=ca;E[e+1]=sa;E[e+2]=0;E[e+3]=0;E[e+4]=-sa;E[e+5]=ca;E[e+6]=0;E[e+7]=0;E[e+8]=0;E[e+9]=0;E[e+10]=sc;E[e+11]=0;E[e+12]=q.x;E[e+13]=q.y;E[e+14]=q.z;E[e+15]=1;k++}
   or.count=k;or.instanceMatrix.needsUpdate=true;vivantes=viv}}}}
