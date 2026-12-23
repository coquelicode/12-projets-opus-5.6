// PASSANTS : un seul maillage pour tous, chacun unique. Ils anticipent, bondissent HORS du couloir en agitant les bras, et sont toujours à temps.
import {Forge,Rig} from './forge.js';import {buildHuman,newPose,setPose,NB} from './human.js';import {GENS} from './layout.js';import {main,isWater} from '../core/track.js';import {clamp,rng,smooth,lerp,wrapA,damp} from '../core/math.js';
const PI=Math.PI,P0=[0xf0b58c,0xe0a377,0xc98a5c,0x9c6440,0xf3c29e],CH=[0x2a1d16,0x5a3822,0x7a4a22,0x1c1a1c,0xb98a4a,0xa8a29a,0x8c3b22];
const VET=[0xe2543c,0xf3cf7a,0x4f9fc4,0xf0a13a,0x6fb08a,0xe79a7c,0xb9d3e0,0xfff6e4,0x3f7a72,0xc9693f];
const TYPES={
 marin:r=>({haut:0xfbf6ea,rayures:0x25406f,bas:0x2c4468,manches:'longues',chapeau:r.pick(['beret','beret','bonnet']),teinteChapeau:r.pick([0xc9402f,0x25406f]),moustache:r()<.5?1:0,foulard:r()<.4?0xc9402f:0}),
 pecheur:r=>({haut:r.pick([0xe9d9b0,0x5e93b8,0xfbf6ea]),bas:0xe6b23c,bretelles:0xe6b23c,bottes:0xe6b23c,manches:'longues',chapeau:'casquette',teinteChapeau:0x2f4f78,barbe:r()<.6?0xd9d4c8:0,objet:'poisson',gros:1.1}),
 poissonniere:r=>({femme:1,corps:'jupe',haut:r.pick([0xc9402f,0x4f9fc4,0xe79a7c]),bas:0x33506e,tablier:0xfdfaf0,cire:1,manches:'courtes',chapeau:'fichu',teinteChapeau:r.pick([0xf3cf7a,0xe2543c,0xfdfaf0]),bottes:0x4f7f6b,objet:'poisson',gros:1.22,coupe:'longs'}),
 maraichere:r=>({femme:1,corps:'jupe',haut:r.pick([0xf0a13a,0x6fb08a,0xf3cf7a]),bas:r.pick([0x7a4a5c,0x3f7a72]),tablier:r.pick([0x4f7f6b,0x5e93b8]),manches:'courtes',chapeau:'large',teinteChapeau:0xe8c987,ruban:0xc9402f,objet:'panier',gros:1.1,coupe:'chignon'}),
 cuisinier:r=>({haut:0xffffff,bas:0x5a6472,tablier:0xffffff,manches:'longues',chapeau:'bonnet',teinteChapeau:0xffffff,moustache:1,gros:1.28,foulard:0xc9402f}),
 promeneuse:r=>({femme:1,corps:'robe',haut:r.pick([0xe2543c,0xf3cf7a,0x4f9fc4,0xfff6e4]),pois:r()<.7?0xfffaf0:0,volant:r.pick([0xfffaf0,0xc9402f]),manches:'courtes',chapeau:r.pick(['large',0,'large']),teinteChapeau:0xf0dcae,ruban:0xe2543c,coupe:r.pick(['longs','chignon','boucles']),objet:r.pick(['panier','sac','ombrelle']),teinteObjet:r.pick([0xe2734f,0x4f9fc4,0xf3cf7a]),talons:1}),
 elegante:r=>({femme:1,corps:'robe',haut:r.pick([0x25406f,0x8fbfa8,0xe79a7c]),volant:0xfffaf0,manches:'nues',chapeau:'large',teinteChapeau:0xfffaf0,ruban:0x25406f,coupe:'longs',lunettes:2,objet:'ombrelle',teinteObjet:r.pick([0xe2543c,0xf0a13a]),talons:1}),
 grandpere:r=>({haut:0xfaf3e0,bas:0x7a6a55,bretelles:0x9a3b22,manches:'courtes',chapeau:r.pick(['casquette','beret']),teinteChapeau:0x6a6458,moustache:1,cheveux:0xd9d4c8,coupe:'chauve',lunettes:0,gros:1.24,objet:r.pick(['pain','journal'])}),
 touriste:r=>({corps:'short',haut:r.pick([0xf0a13a,0x6fb08a,0xe2543c]),bas:0xe9d9b0,manches:'courtes',chapeau:'paille',teinteChapeau:0xf0dcae,ruban:r.pick(VET),lunettes:2,objet:'sac',gros:1.12}),
 joggeur:r=>({corps:'short',haut:r.pick([0xe2543c,0x4f9fc4,0xf3cf7a]),bas:0xfffaf0,manches:'nues',coupe:'boucles',chaussures:0xffffff,femme:r()<.5?1:0}),
 baigneur:r=>({corps:'maillot',bas:r.pick([0xe2543c,0x25406f,0xf0a13a]),objet:r()<.5?'bouee':0,teinteObjet:r.pick([0xe2543c,0xf3cf7a]),lunettes:r()<.5?2:0,gros:r.range(.98,1.25)}),
 baigneuse:r=>({femme:1,corps:'maillotF',haut:r.pick([0xe2543c,0xf3cf7a,0x4f9fc4]),chapeau:r()<.6?'large':'bonnet',teinteChapeau:r.pick([0xf0dcae,0xfffaf0]),coupe:'longs',lunettes:r()<.5?2:0,objet:r()<.4?'bouee':'sac',teinteObjet:0xf0a13a}),
 enfant:r=>({corps:'short',haut:r.pick(VET),bas:0x33506e,manches:'courtes',coupe:'boucles',echelle:.72,objet:'pain'}),
 serveur:r=>({haut:0xffffff,bas:0x23262e,tablier:0xffffff,noeud:0x1c1a1c,manches:'longues',moustache:1}),
 voyageur:r=>({haut:0xfffaf0,veste:r.pick([0x5a6472,0x7a5a3c]),revers:0x3e4654,bas:0x4a5260,manches:'longues',chapeau:'casquette',teinteChapeau:0x5a5046,objet:'valise',teinteObjet:r.pick([0x7a4a2a,0x3f7a72,0xa4592e])}),
 voyageur2:r=>({haut:r.pick([0xf0a13a,0xc9402f]),bas:0x33506e,manches:'longues',chapeau:'paille',objet:'valise',teinteObjet:0x4f7f6b,foulard:0xfffaf0,barbe:0x5a3822}),
 voyageuse:r=>({femme:1,corps:'robe',haut:r.pick([0xc9693f,0x5e93b8,0x8fbfa8]),volant:0xfff6e4,manches:'longues',chapeau:'large',teinteChapeau:0xc9693f,ruban:0xfff6e4,coupe:'chignon',objet:'valise',teinteObjet:r.pick([0xc9402f,0xe2a85b]),talons:1}),
 chefgare:r=>({haut:0xffffff,noeud:0x1c1a1c,veste:0x25406f,revers:0xf3cf7a,bas:0x25406f,manches:'longues',chapeau:'casquette',officiel:1,teinteChapeau:0xc9402f,ruban:0xf3cf7a,visiere:0x16181c,moustache:2,gros:1.15}),
 joueur1:r=>({haut:0xfaf3e0,bas:0x6a7c5a,bretelles:0xc9402f,manches:'courtes',chapeau:'casquette',teinteChapeau:0xe9d9b0,moustache:2,gros:1.36,objet:'boule'}),
 joueur2:r=>({haut:0xfbf6ea,rayures:0x25406f,bas:0xe9d9b0,manches:'longues',chapeau:'beret',teinteChapeau:0x25406f,objet:'boule'}),
 joueur3:r=>({haut:0xf0a13a,bas:0x4a5260,manches:'courtes',chapeau:'paille',ruban:0x4f7f6b,barbe:0xe9e4d8,cheveux:0xe9e4d8,gros:1.15,objet:'boule'}),
 joueur4:r=>({haut:0x4f9fc4,bas:0xfaf3e0,manches:'courtes',coupe:'chauve',cheveux:0x9a948a,moustache:1,gros:1.3,lunettes:2,objet:'boule'}),
 joueur5:r=>({haut:0xc9402f,bas:0x33506e,manches:'courtes',chapeau:'bonnet',teinteChapeau:0xf3cf7a,objet:'boule'})};
// distance d'un point au rectangle du taxi (vu de dessus)
export const HL=2.20,HW=.97;export function distTaxi(c,x,z,t=0){const dx=x-c.x-c.vx*t,dz=z-c.z-c.vz*t,fx=-Math.sin(c.yaw),fz=-Math.cos(c.yaw),a=Math.abs(dx*fx+dz*fz)-HL,b=Math.abs(dx*-fz+dz*fx)-HW;return a>0&&b>0?Math.hypot(a,b):Math.max(a,b)}
const MARGE=1.32,DUR=.62,VMAXP=11,AV=135,AR=38;
export function createCrowd(scene,G,env,mat){const F=new Forge();F.q=.66;const r=rng(4242),N=GENS.length,W=[],idx=[0];const A={};
 GENS.forEach((g,i)=>{const t=TYPES[g.type](r);buildHuman(F,i*NB,{peau:r.pick(P0),cheveux:r.pick(CH),...t});idx.push(F.I.length);const a=g.p.at(g.s,g.lat,{}),sg=g.lat>=0?1:-1;
  W.push({g,i,s0:g.s,lat0:g.lat,scale:(t.echelle||1)*(t.femme?.94:1)*r.range(.95,1.05),f:r()*9,face:0,m:g.m,objet:t.objet,yB:0,st:0})});
 const rig=new Rig(N*NB),mesh=rig.mesh(F.geometry(),mat);mesh.name='acteurs:passants';mesh.visible=false;scene.add(mesh);const p=newPose(),groupes={};let DT=1/60;
 const place=(w)=>{const q=w.g.p.at(w.s,w.lat,A);w.x=q.x;w.z=q.z;w.tx=q.tx;w.tz=q.tz;w.rx=q.rx;w.rz=q.rz;const hw=w.g.p.hw(w.s);w.h=w.g.p.height(w.s);w.e=Math.abs(w.lat)-hw};
 const raz=w=>{w.f=w.f0??(w.f0=w.f);w.pas=0;w.s=w.s0;w.lat=w.lat0;w.st=0;w.t=0;w.sg=w.lat0>=0?1:-1;w.on=false;w.y=0;w.vu=0;w.peur=0;place(w);w.yaw=Math.atan2(w.rx*w.sg,w.rz*w.sg)+(w.g.vers?PI*.5*w.g.vers:0)+(w.f%1-.5)*.8};
 W.forEach(raz);
 return{W,mesh,tris:F.I.length/3,reset(){W.forEach(raz);for(const k in groupes)delete groupes[k];for(let i=0;i<N*NB;i++)rig.hide(i);mesh.visible=false},
 update(dt,G){DT=dt;const c=G.car,ms=c.loc.main,v=c.speed;let a=1e9,b=-1;
  for(const w of W){const dm=w.m-ms;if(dm>AV||dm<-AR){if(w.on){w.on=false;for(let k=0;k<NB;k++)rig.hide(w.i*NB+k)}continue}w.on=true;a=Math.min(a,w.i);b=Math.max(b,w.i);w.t+=dt;w.f+=dt;
   const dx=w.x-c.x,dz=w.z-c.z,d=Math.hypot(dx,dz)||1,ap=(dx*c.vx+dz*c.vz)/d;// vitesse d'approche
   if(w.st===0){// vie tranquille
    if(w.g.act==='marche'&&dt>0){const k=Math.sin(w.f*.32),dv=Math.cos(w.f*.32);w.s=clamp(w.s0+k*2.6,1,w.g.p.length-2);place(w);const want=Math.atan2(-w.tx*Math.sign(dv),-w.tz*Math.sign(dv));w.yaw+=wrapA(want-w.yaw)*(1-Math.exp(-5*dt));w.pas=Math.abs(dv)}else w.pas=0;
    const roule=G.phase==='drive'||G.phase==='arrive'||G.phase==='lose';
    if(roule&&v>1.5&&((d-2.6)/Math.max(ap,7)<(Math.abs(w.lat)<w.g.p.hw(w.s)-3?.98:.84)&&ap>1||d<7.5)){w.st=1;w.t=0;const fx=c.loc.path===w.g.p?w.lat-c.loc.lat:w.lat;w.sg=Math.abs(w.lat)>1.3?Math.sign(w.lat):fx>=0?1:-1;if(!w.g.libre[w.sg])w.sg=-w.sg;w.latA=w.lat;w.lat1=w.sg*(w.g.p.hw(w.s)+1.18+.35*(w.f%1));if(Math.abs(w.lat1)<Math.abs(w.lat)+.5)w.lat1=w.lat+w.sg*.7;w.dur=clamp((d-3.4)/Math.max(ap,9)*.72,.26,.62);w.dur=Math.max(w.dur,Math.abs(w.lat1-w.latA)/16);
     const k=w.g.grp||'z'+Math.floor(w.m/22);if(!groupes[k]){groupes[k]=1;G.emit(w.g.grp==='petanque'?'petanque':'passant',{x:w.x,y:w.h,z:w.z});if(w.g.grp==='petanque')G.say?.('petanque',true)}}}
   if(w.st===1){const u=clamp(w.t/w.dur,0,1);w.lat=lerp(w.latA,w.lat1,1-(1-u)*(1-u*.6));place(w);w.y=Math.sin(u*PI)*(.42+.25*(w.f%1));if(u>=1){w.st=2;w.t=0;w.y=0}}
   // garantie : jamais à moins de MARGE de la carrosserie
   if(w.st>0&&c.y<w.h+2.6&&d<16){let q=distTaxi(c,w.x,w.z),k=q;for(const t of[.07,.15,.24,.34])k=Math.min(k,distTaxi(c,w.x,w.z,t));// il voit venir : il s'écarte en courant, sans téléportation
    if(k<MARGE&&q>=DUR&&dt>0){const e=w.sg*VMAXP*dt;w.lat+=e;place(w);if(w.st===1){w.latA+=e;w.lat1+=e}w.y=Math.max(w.y,Math.abs(Math.sin(w.t*13))*.16);q=distTaxi(c,w.x,w.z)}
    if(q<DUR){for(let i=0;i<24&&q<DUR;i++){w.lat+=w.sg*.12;place(w);q=distTaxi(c,w.x,w.z)}if(w.st===1){w.lat1=w.sg*Math.max(Math.abs(w.lat1),Math.abs(w.lat));w.latA+=w.sg*.1}w.y=Math.max(w.y,.12)}else if(w.st===2)w.y=Math.max(0,w.y-dt*2)}
   if(dt===0&&!w.x)place(w);
   pose(w,c,v,d)}
  mesh.visible=b>=0;if(b>=0){const s=idx[a];mesh.geometry.setDrawRange(s,idx[b+1]-s);{let u=-1,w=-1;for(let i=a;i<=b;i++){const d=W[i].m-ms;if(d>-22&&d<62){if(u<0)u=i;w=i}}mesh.ombre=u<0?[0,0]:[idx[u],idx[w+1]-idx[u]]}}}};
 function pose(w,c,v,d){Object.assign(p,{pitch:0,roll:0,sq:1,tp:0,ty:0,tr:0,hp:0,hy:0,hr:0,aLp:.05,aLs:.14,aLb:.25,aRp:.05,aRs:.14,aRb:.25,lLp:0,lLs:.05,lLb:.04,lRp:0,lRs:.05,lRb:.04,hx:0,hyy:0,hz:0,hrx:0,hry:0,hrz:0,ob:1});
  p.scale=w.scale;p.x=w.x;p.z=w.z;const sol=w.h+(w.e>.05?.02:0);p.y=sol+w.y;const f=w.f,vers=Math.atan2(-(c.x-w.x),-(c.z-w.z)),rel=wrapA(vers-w.yaw),act=w.g.act;
  if(w.objet==='panier'||w.objet==='sac'){p.aRp=.35;p.aRb=1.2}if(w.objet==='ombrelle'){p.aRp=.5;p.aRb=1.75}if(w.objet==='pain'||w.objet==='journal'){p.aRp=.2;p.aRb=1.5}if(w.objet==='poisson'){p.aRp=.9;p.aRb=.9;p.aRs=.3}if(w.objet==='bouee'){p.aRs=.3}
  if(w.st===0){const s=Math.sin(f*1.7);p.tr=s*.03;p.tp=.02+Math.sin(f*2.3)*.015;p.hy=clamp(rel,-1.1,1.1)*smooth(45,20,d)+(1-smooth(45,20,d))*Math.sin(f*.7)*.5;
   if(act==='marche'&&w.pas>.12){const k=Math.sin(f*6.2),e=w.pas;p.lLp=k*.5*e;p.lRp=-k*.5*e;p.lLb=.12+.5*Math.max(0,-Math.cos(f*6.2))*e;p.lRb=.12+.5*Math.max(0,Math.cos(f*6.2))*e;p.aLp=-k*.45*e;if(!w.objet)p.aRp=k*.45*e;p.y+=Math.abs(k)*.02}
   else if(act==='parle'){p.aLp=.8+.45*Math.sin(f*3.1);p.aLs=.35+.2*Math.sin(f*2.2);p.aLb=1.1+.5*Math.sin(f*4.1);p.hp=.08*Math.sin(f*2.9);p.ty=.15*Math.sin(f*1.3)}
   else if(act==='salue'){p.aLp=2.5;p.aLs=.45+.35*Math.sin(f*7);p.aLb=.35;p.hp=-.05}
   else if(act==='petanque'){const k=(f*.45+w.i*.37)%1;if(k<.35){const u=k/.35;p.tp=.35*Math.sin(u*PI);p.aRp=-.7+2.3*smooth(.45,.8,u);p.lLb=p.lRb=.35*Math.sin(u*PI);p.lLp=.35*Math.sin(u*PI)}else{p.tp=.12;p.aLp=-.35;p.aLb=.9;p.aLs=.45;p.hp=.15}}}
  else if(w.st===1){const u=clamp(w.t/w.dur,0,1),e=Math.sin(u*PI),k=Math.sin(w.t*34+w.i);const sens=Math.atan2(-w.rx*w.sg,-w.rz*w.sg);w.yaw+=wrapA(sens+(w.i%3-1)*.7-w.yaw)*(1-Math.exp(-6.5*DT));// de profil, bras au ciel
   p.yaw=w.yaw;p.aLp=2.6+.4*k;p.aRp=2.6-.4*k;p.aLs=.55+.35*k;p.aRs=.55-.35*k;p.aLb=.3;p.aRb=.3;p.lLp=.9*e+.2*k;p.lRp=-.5*e-.2*k;p.lLb=1.25*e;p.lRb=1.0*e;p.lLs=.25*e;p.lRs=.2*e;p.tp=-.18*e;p.hp=-.15;p.hyy=.16*e;p.hrx=-.2*e;p.sq=1+.06*e}
  else{const u=w.t,at=smooth(.32,0,u);w.yaw+=wrapA(vers-w.yaw)*(1-Math.exp(-6*DT));p.lLp=.5*at;p.lRp=.5*at;p.lLb=.95*at;p.lRb=.95*at;p.sq=1-.07*at;p.y-=.05*at;const q=smooth(4.2,3,u),k=Math.sin(f*11);
   if(w.i%3===0){p.aRp=2.5*q;p.aRs=.2;p.aRb=.7+.5*k*q;p.aLs=.3}else if(w.i%3===1){p.aLp=(2.7+.2*k)*q;p.aRp=(2.7-.2*k)*q;p.aLs=p.aRs=.35+.2*k*q}else{p.aLp=.7*q;p.aRp=.7*q;p.aLs=p.aRs=.75*q;p.aLb=p.aRb=1.0;p.hr=.15*Math.sin(f*5)*q}}
  p.yaw=w.yaw;setPose(rig,w.i*NB,p,null)}
}
