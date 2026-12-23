// Caméra de poursuite, d'intro et d'arrivée.
import * as THREE from 'three';import {clamp,damp,lerp,wrapA,smooth} from './math.js';import {makeLoc,locate,main} from './track.js';
export function createCamera(G){const cam=new THREE.PerspectiveCamera(60,16/9,.3,4200);const P=new THREE.Vector3(),L=new THREE.Vector3(),loc=makeLoc(),v=new THREE.Vector3(),l=new THREE.Vector3();let yaw=0,shake=0,fov=60,t=0,air=0,roll=0,from=null,y=0,yawV=0,vir=0,virV=0,ram=0;
 G.on('land',d=>{shake=Math.max(shake,d.impact*.55)});G.on('wall',d=>{shake=Math.max(shake,d.force*.3)});G.on('bump',d=>{shake=Math.max(shake,.4)});
 const N=x=>Math.sin(x*12.9)*.5+Math.sin(x*23.3+1)*.3+Math.sin(x*41.7+2)*.2;
 const api={cam,reset(){shake=0;from=null;air=0;roll=0;yawV=vir=virV=ram=0;yaw=G.car.yaw;y=G.car.y},
  update(dt){t+=dt;const c=G.car,ph=G.phase;const fx=-Math.sin(c.yaw),fz=-Math.cos(c.yaw);
   // position de poursuite
   const sp=c.speed,ang=sp>5?Math.atan2(-c.vx,-c.vz):c.yaw;const want=ph==='arrive'||ph==='end'&&G.won?0:c.yaw+wrapA(ang-c.yaw)*.62;{// ressort critique : la caméra suit avec un léger retard, sans jamais donner d'à-coup
    const w=c.air?4.5:ph==='drive'?8.2:7,n=Math.max(1,Math.ceil(dt/.009)),h=dt/n,cible=ph==='drive'&&!c.air?clamp(c.yawRate,-1.1,1.1):0;for(let i=0;i<n;i++){yawV+=(wrapA(want-yaw)*w*w-yawV*2*w)*h;yaw+=yawV*h;virV+=((cible-vir)*20-virV*9)*h;vir+=virV*h}}
   const k=clamp(sp/40,0,1),dist=lerp(5.0,5.7,k)+air*1.7,h=lerp(1.95,1.80,k)+air*.9;air=damp(air,c.air&&c.airT>.12?1:0,c.air?2.4:3,dt);
   y=c.air?damp(y,c.y,7,dt):damp(y,c.y,13,dt);
   v.set(c.x+Math.sin(yaw)*dist,y+h,c.z+Math.cos(yaw)*dist);
   // reste dans la rue
   if(ph!=='intro'){loc.path=c.loc.path;loc.s=Math.max(0,c.loc.s-dist);locate(loc,v.x,v.z);const m=Math.max(.8,loc.hw-.7);if(Math.abs(loc.lat)>m&&loc.main>5){ram=damp(ram,(Math.abs(loc.lat)-m)*Math.sign(loc.lat),16,dt)}else ram=damp(ram,0,6,dt);if(Math.abs(ram)>1e-3){v.x+=loc.tz*ram;v.z-=loc.tx*ram}if(!c.air&&loc.ground>0)v.y=Math.max(v.y,loc.ground+1.25)}
   l.set(c.x-Math.sin(yaw)*(7+k*5),y+1.05+(c.air?-.5*air:clamp(c.pitch,-.2,.25)*7),c.z-Math.cos(yaw)*(7+k*5));
   // le regard se porte un peu vers l'intérieur du virage
   {const d=vir*(1.5+1.1*k);l.x-=Math.cos(yaw)*d;l.z+=Math.sin(yaw)*d}
   let f=lerp(58,80,Math.pow(k,1.25));
   if(ph==='intro'){const u=clamp(G.phaseT/G.introLen,0,1);
     // ouverture : face au taxi, la basilique au-dessus du client qui court ; puis la caméra tourne par la droite (bateaux du port) et se range derrière
     const e=smooth(.4,1,u),e2=e*e*(3-2*e),a=lerp(2.72-.16*u,0,lerp(e,e2,.4)),q=Math.sin(e*Math.PI),r=lerp(7.3,dist,e)-q*.4,w=smooth(.72,1,u);
     v.set(lerp(c.x+Math.sin(c.yaw+a)*r,v.x,w),lerp(c.y+lerp(1.05,2.1,e),v.y,w),lerp(c.z+Math.cos(c.yaw+a)*r,v.z,w));
     const up=lerp(3.3,1.05,smooth(.3,.75,u)),fw=lerp(0,7,smooth(.6,1,u));l.set(c.x+fx*fw+lerp(.7,0,e),y+up,c.z+fz*fw);f=lerp(60,58,e);P.copy(v);L.copy(l);fov=f}
   else if(ph==='arrive'||(ph==='end'&&G.won)){if(!from&&G.stopT!==undefined&&!c.air){const dx=P.x-c.x,dz=P.z-c.z;from={a:Math.atan2(dx,dz),r:Math.hypot(dx,dz),h:P.y-c.y,l:L.clone(),t:0}}if(from){from.t+=dt;const e=smooth(0,2.2,from.t),o=from.t*.05;const a=-.62+o*.3,r=7.6-Math.min(.9,o*1.6);const A=from.a+wrapA(a-from.a)*e,R=lerp(from.r,r,e)+Math.sin(e*Math.PI)*.8;v.set(c.x+Math.sin(A)*R,c.y+lerp(from.h,1.55+o*.3,e),c.z+Math.cos(A)*R);l.lerpVectors(from.l,l.set(c.x+2.6,c.y+2.15,c.z-3),e);f=lerp(66,52,e)}P.copy(v);L.copy(l);fov=damp(fov,f,3,dt)}
   else{const a=1-Math.exp(-26*dt);P.lerp(v,G.phaseT<.05&&ph==='drive'?1:a);L.lerp(l,1-Math.exp(-20*dt));fov=damp(fov,f+(c.drifting?3:0),4,dt)}
   shake=Math.max(0,shake-dt*1.6);const am=shake*.32+(ph==='drive'&&!c.air?.008*k*k:0);cam.position.set(P.x+N(t*2.1)*am,P.y+N(t*2.4+9)*am,P.z+N(t*1.9+4)*am);cam.up.set(0,1,0);cam.lookAt(L);roll=damp(roll,ph==='drive'?clamp(c.yawRate*k*.045+c.slip*.03,-.07,.07):0,5,dt);cam.rotateZ(roll);if(Math.abs(cam.fov-fov)>.01){cam.fov=fov;cam.updateProjectionMatrix()}}};
 api.reset();return api}
