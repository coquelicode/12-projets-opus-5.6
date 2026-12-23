// Conduite arcade. Pas fixe 1/120 s. Aucune dépendance à three.
import {clamp,lerp,wrapA,damp} from './math.js';
import {main,makeLoc,locate,G_ACC,START_S} from './track.js';
export const VMAX=40;
// DIRECTION : la touche demande, le volant suit (ressort critique, plus calme quand on va vite), la voiture tourne selon son adhérence.
export const REG={aide:.24,suivi:.62,seul:.12,frot:24,choc:.04,adh:25.5,lacet:1.1,braque:[8.2,5.6],relache:[20,18],glisse:10};
export function makeCar(){return{x:0,y:0,z:0,yaw:0,vx:0,vy:0,vz:0,speed:0,vf:0,vl:0,yawRate:0,steer:0,throttle:0,brake:0,hand:0,slip:0,drifting:false,air:false,airT:0,pitch:0,roll:0,susp:0,suspV:0,wheel:0,rpm:.2,gear:1,shift:0,loc:makeLoc(),gvy:0,wallT:0,launch:null,steerV:0,rollV:0,squatV:0,squat:0,main:.2,essieu:0}}
export function placeCar(c,s,path=main,lat=0,speed=0){const a=path.at(s,lat);c.x=a.x;c.z=a.z;c.yaw=a.yaw;c.vx=a.tx*speed;c.vz=a.tz*speed;c.vy=0;c.yawRate=0;c.air=false;c.airT=0;c.loc.path=path;c.loc.s=s;locate(c.loc,c.x,c.z);c.y=c.loc.ground;c.gvy=0;c.speed=c.vf=speed;c.launch=null;c.drifting=false;c.slip=0;c.pitch=c.roll=c.susp=c.suspV=0;c.steer=c.throttle=c.brake=c.hand=c.wheel=c.vl=c.wallT=c.squat=c.shift=c.steerV=c.rollV=c.squatV=0;c.main=REG.seul;c.essieu=0}
const A={};
const ESS=1.35,sol=(p,s)=>{for(const f of p.feats)if(s>=f.s1&&s<(f.land||f.s1+3)){const e=f.s1-.02;return p.height(e)+(p.height(e)-p.height(e-.5))*2*(s-e)}return p.height(Math.max(0,s))};
// inp : {throttle 0..1, brake 0..1, steer -1..1 (+ = droite), hand 0/1} ; ev(nom, données)
export function stepCar(c,inp,dt,ev){
 const L=c.loc;c.throttle=damp(c.throttle,inp.throttle,14,dt);c.brake=damp(c.brake,inp.brake,14,dt);c.hand=inp.hand;
 {const k=clamp(c.speed/36,0,1),rentre=Math.abs(inp.steer)<Math.abs(c.steer)-.02||inp.steer*c.steer<-.001;let w=rentre?lerp(REG.relache[0],REG.relache[1],k):lerp(REG.braque[0],REG.braque[1],k);if(c.hand||c.drifting)w=Math.max(w,rentre?12:8.5);
  c.steerV+=((inp.steer-c.steer)*w*w-c.steerV*2*w)*dt;c.steer=clamp(c.steer+c.steerV*dt,-1,1);
  // main : le joueur conduit-il ? l'aide accompagne celui qui tourne, elle ne conduit pas à sa place
  c.main=damp(c.main,Math.abs(inp.steer)>.12?1:REG.seul,Math.abs(inp.steer)>.12?9:.75,dt)}
 let fx=-Math.sin(c.yaw),fz=-Math.cos(c.yaw),rx=-fz,rz=fx;
 let vf=c.vx*fx+c.vz*fz,vl=c.vx*rx+c.vz*rz;const sp=Math.hypot(c.vx,c.vz);
 // ligne droite de la route un peu devant : aide discrète à la direction
 const la=L.path.at(Math.min(L.s+4+sp*.28,L.path.length-1),0,A);const roadYaw=la.yaw;
 if(!c.air){
  const top=VMAX*(c.drifting?.93:1);
  let a=0;if(c.throttle>.02)a+=c.throttle*(vf<0?26:14.5*Math.max(0,1-Math.pow(Math.max(vf,0)/top,2.2)));
  if(c.brake>.02)a-=c.brake*(vf>.5?30:vf>-9?11:0);
  a-=vf*.035+Math.sign(vf)*Math.min(Math.abs(vf)*2,.9)*(1-c.throttle);
  vf+=a*dt;
  const wantDrift=c.hand&&sp>11;
  if(wantDrift&&(Math.abs(c.steer)>.25||Math.abs(vl)>2))c.drifting=true;
  if(c.drifting&&!c.hand&&Math.abs(vl)<2.2)c.drifting=false;if(sp<7)c.drifting=false;
  let mx;if(c.drifting)mx=Math.min(2.1,34/Math.max(sp,6));else{const a=REG.adh/Math.max(sp,4);mx=1/Math.pow(Math.pow(a,-4)+Math.pow(REG.lacet,-4),.25)}if(sp<8)mx*=sp/8;
  let tr=-c.steer*mx*(c.drifting?1.28:1)*Math.sign(vf||1);
  // aide : sans braquer, la voiture se recale doucement dans l'axe de la rue
  const off=wrapA(roadYaw-c.yaw);if(!c.drifting&&Math.abs(off)<1.2)tr+=clamp(off*2.6,-1,1)*(1-Math.min(1,Math.abs(c.steer)*1.6))*Math.min(1,sp/12)*REG.aide;
  // la rue porte un peu la voiture dans les courbes
  if(!c.drifting&&Math.abs(off)<.9)tr-=L.path.curv(Math.min(L.s+3+sp*.12,L.path.length-2))*vf*REG.suivi*c.main;
  // en dérapage, limite l'angle pour ne jamais partir en tête-à-queue
  if(c.drifting){const sl=Math.atan2(vl,Math.max(vf,1));if(Math.abs(sl)>.55)tr+=-Math.sign(sl)*(Math.abs(sl)-.55)*9*1}
  c.yawRate=damp(c.yawRate,tr,c.drifting?7:17,dt);c.yaw+=c.yawRate*dt;
  // la vitesse latérale s'efface et redevient de la vitesse vers l'avant
  fx=-Math.sin(c.yaw);fz=-Math.cos(c.yaw);rx=-fz;rz=fx;const wx=c.vx*0,wz=0;
  const ox=-Math.sin(c.yaw-c.yawRate*dt),oz=-Math.cos(c.yaw-c.yawRate*dt);const Vx=ox*vf-oz*vl+wx,Vz=oz*vf+ox*vl+wz;
  vf=Vx*fx+Vz*fz;vl=Vx*rx+Vz*rz;const k=Math.exp(-(c.drifting?(c.hand?2.1:3.4):c.hand?5:REG.glisse)*dt),lost=Math.abs(vl)*(1-k);vl*=k;if(vf>3)vf+=lost*(c.drifting?.62:.45);
 }else{const off=wrapA(roadYaw-c.yaw);c.yawRate=damp(c.yawRate,clamp(off*2,-1.2,1.2)-c.steer*.5,4,dt);c.yaw+=c.yawRate*dt;
  // en l'air on suit la trajectoire, avec un léger guidage vers l'axe
  const along=c.vx*L.tx+c.vz*L.tz,ac=c.vx*-L.tz+c.vz*L.tx,na=ac*Math.exp(-1.2*dt)-(L.lat*.9)*dt-0+c.steer*7*dt;c.vx=L.tx*along-L.tz*na;c.vz=L.tz*along+L.tx*na;
  fx=-Math.sin(c.yaw);fz=-Math.cos(c.yaw);rx=-fz;rz=fx;vf=c.vx*fx+c.vz*fz;vl=c.vx*rx+c.vz*rz}
 c.vx=fx*vf+rx*vl;c.vz=fz*vf+rz*vl;c.x+=c.vx*dt;c.z+=c.vz*dt;
 const pg=L.ground,pp=L.path,ps=L.s;locate(L,c.x,c.z);
 // lèvre d'un tremplin : on garantit un beau saut, toujours réussi
 for(const f of L.path.feats)if(L.path===pp&&ps<f.s1&&L.s>=f.s1&&!c.air){let vy=Math.max(f.vy,c.gvy*.9);if(!f.land&&sp<14)vy=f.vy*sp/14;
   if(f.land){const T=(vy+Math.sqrt(vy*vy+2*G_ACC*(c.y-L.path.baseY(f.land))))/G_ACC,need=(f.land-f.s1+7)/T,al=Math.max(need,c.vx*L.tx+c.vz*L.tz);c.vx=L.tx*al;c.vz=L.tz*al;c.launch=f}
   c.vy=vy;c.air=true;c.airT=0;c.y+=.02;ev('jump',{feat:f,big:true,x:c.x,y:c.y,z:c.z})}
 // murs : on glisse, on ne reste jamais collé
 const lim=L.hw-1.02;if(Math.abs(L.lat)>lim){const sg=Math.sign(L.lat),px=-L.tz*sg,pz=L.tx*sg,ov=Math.abs(L.lat)-lim;c.x-=px*ov;c.z-=pz*ov;const out=c.vx*px+c.vz*pz;
  if(out>0){c.vx-=px*out*1.12;c.vz-=pz*out*1.12;const s2=Math.hypot(c.vx,c.vz),keep=Math.exp(-out*REG.choc-(s2>13?REG.frot*dt/s2:0));c.vx*=keep;c.vz*=keep;
   if(out>2.2&&c.wallT<=0){c.wallT=.28;ev('wall',{force:clamp(out/14,0,1),x:c.x+px,y:c.y,z:c.z+pz,side:sg})}
   if(s2<9&&c.throttle>.3){c.vx+=L.tx*22*dt;c.vz+=L.tz*22*dt}}
  const tang=Math.atan2(-L.tx,-L.tz);c.yaw+=wrapA(tang-c.yaw)*(1-Math.exp(-7*dt));locate(L,c.x,c.z)}
 c.wallT-=dt;
 // vertical
 const g=L.ground;let gv=(g-pg)/dt;if(L.path!==pp||Math.abs(gv)>25)gv=c.gvy;gv=clamp(gv,-22,16);
 if(c.air){c.airT+=dt;c.vy-=G_ACC*dt;c.y+=c.vy*dt;if(c.y<=g){const imp=Math.max(0,gv-c.vy);c.y=g;c.air=false;c.suspV-=Math.min(imp,16)*.16;const t=c.airT,f=c.launch;c.launch=null;c.vy=c.gvy=gv;ev('land',{impact:clamp(imp/14,0,1),airT:t,feat:f,x:c.x,y:c.y,z:c.z})}
  else if(c.y<-1.2){placeCar(c,(c.launch&&c.launch.land||L.s)+5,L.path,0,24);ev('splash',{x:c.x,z:c.z})}}
 else{const vy=c.gvy-G_ACC*dt;const y2=c.y+vy*dt;if(y2>g+.004&&c.gvy-gv>2.6&&sp>13){c.air=true;c.airT=0;c.vy=vy;c.y=y2;ev('jump',{big:false,x:c.x,y:c.y,z:c.z})}else{c.y=g;c.vy=gv;c.gvy=damp(c.gvy,gv,40,dt)}}
 c.speed=Math.hypot(c.vx,c.vz);c.vf=vf;c.vl=vl;c.slip=c.speed>4?Math.atan2(vl,Math.abs(vf)+.01):0;c.wheel+=vf/.31*dt;
 // attitude
 let tp;if(c.air)tp=clamp(Math.atan2(c.vy,Math.max(12,c.speed))*.62,-.5,.42);else{// la caisse repose sur ses deux essieux : pente et hauteur prises aux roues, prolongées au-delà de la lèvre d'un tremplin
  const f=Math.cos(wrapA(c.yaw-Math.atan2(-L.tx,-L.tz))),hs=sol(L.path,L.s),h1=sol(L.path,L.s+ESS),h0=sol(L.path,L.s-ESS);tp=Math.atan2(clamp(h1-h0,-2.5,2.5),2*ESS)*f;c.essieu=clamp((h1+h0)/2-hs,-.2,.2)*Math.abs(f)}
 if(c.air)c.essieu=damp(c.essieu,0,6,dt);c.pitch=damp(c.pitch,tp,c.air?3.2:34,dt);const acc=c.air?0:(c.throttle*Math.pow(1-clamp(c.speed/VMAX,0,1),.6)*1.1-(c.vf>1?c.brake*1.25:0))*.040;c.squatV+=((acc-c.squat)*95-c.squatV*13)*dt;c.squat+=c.squatV*dt;
 // le poids : la caisse part vers l'extérieur du virage sur ses ressorts, avec un soupçon de rebond
 {const tr=c.air?0:clamp(-c.yawRate*c.speed*.0052,-.15,.15);c.rollV+=((tr-c.roll)*(c.air?30:85)-c.rollV*12.5)*dt;c.roll+=c.rollV*dt}
 c.suspV+=(-c.susp*190-c.suspV*15)*dt;c.susp=clamp(c.susp+c.suspV*dt,-.2,.14);
 // boîte
 const gs=[0,9.5,17,25.5,34,52],v=Math.abs(c.speed);c.shift=Math.max(0,c.shift-dt);let G=c.gear;if(v>gs[G]*.97&&G<5&&!c.air){G++}else if(G>1&&v<gs[G-1]*.74)G--;if(G!==c.gear){if(G>c.gear)c.shift=.16;ev('gear',{gear:G,up:G>c.gear});c.gear=G}
 let r=.18+.82*v/gs[c.gear];if(c.air)r=Math.min(1,r+.25*c.throttle);if(c.drifting)r=Math.min(1,r+.12);c.rpm=damp(c.rpm,clamp(r,.16,1),c.shift>0?22:9,dt)}
