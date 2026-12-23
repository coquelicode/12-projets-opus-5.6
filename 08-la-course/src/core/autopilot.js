// Pilote automatique (vidéo, réglages) et faux débutant (équilibrage).
import {main,shorts,feats,zones} from './track.js';import {clamp,wrapA} from './math.js';
import {VMAX} from './physics.js';
export function makePilot(o={}){if(!o.skill&&o.skill!==0)o={marge:1.6481,pace:0.8978,virage:28.8586,derap:0.0326,dur:0.2995,vise:0.3863,corde:0.7292,amorti:0.1233,raide:4.9381,avant:37.1401,part:0.7515,...o};const st={t:0,buf:[],n:0,drift:0};const use=o.shorts||['marche','ruelle','rampe'],skill=o.skill??1;
 return function(car,traffic,dt,inp){const L=car.loc;let p=L.path,s=L.s;const v=Math.max(car.speed,6);
  let tp=p,ts=s+5+v*(skill>.5?(o.vise??.36):.3);
  if(p===main)for(const q of shorts)if(use.includes(q.name)&&L.s>q.a-3-v*.4&&L.s<q.a+25){tp=q;ts=q.project(car.x,car.z).s+6+v*.36}
  if(tp!==main&&ts>tp.length-2){ts=tp.b+(ts-tp.length);tp=main}
  let lat=0;const k=tp.curv(Math.min(ts+6,tp.length-2)),hw=tp.hw(ts);lat=clamp(k*60,-1,1)*(hw-2.4)*(o.corde??.55)*skill;
  let busy=false;if(p===main&&skill>.5){const m=o.marge??1;for(const c of traffic)if(c.active){const d=c.s-L.s,rv=Math.max(4,v-c.v),tt=d/rv,w=(c.dim[0]+1.72)/2+m,cl=(c.dim[1]+4)/2;if(d<-cl-1||tt>1.7)continue;busy=true;
    const h=main.hw(c.s)-1.35;let sg=L.lat>=c.lat?1:-1;if(c.lat+sg*w>h)sg=-1;if(c.lat+sg*w<-h)sg=1;const t=c.lat+sg*w;if(tp!==main&&d<0)continue;if(sg>0?lat<t:lat>t)lat=t;else if(c.v&&Math.abs(lat-t)<3)lat=t+sg*.1;tp===main||(lat=clamp(lat,-hw+1.3,hw-1.3));if(tt<.9&&tt>-1){ts=Math.min(ts,s+4+v*.27);}break}}
  const a=tp.at(Math.min(ts,tp.length-1),lat),want=Math.atan2(-(a.x-car.x),-(a.z-car.z)),e=wrapA(want-car.yaw)-(skill>.5?car.yawRate*(o.amorti??.12):0);
  let kk=0;for(let d=4;d<10+v*1.1;d+=4){const q=tp===main||s+d<tp.length?(tp===p?p:tp):main;const ss=tp===p?s+d:ts+d;kk=Math.max(kk,Math.abs(q.curv(Math.min(ss,q.length-2)))/(1+d*.004));if(tp!==p&&p===main&&d<(o.avant??34))kk=Math.max(kk,Math.abs(p.curv(s+d))*(o.part??.8)/(1+d*.004))}
  const vs=Math.min(VMAX+4,Math.sqrt((skill>.5?(o.virage??34):22)/Math.max(kk,.004))*(o.pace??1));
  let steer=clamp(-e*(skill>.5?(o.raide??3.4):2.6),-1,1),th=car.speed<vs?1:0,br=car.speed>vs+4?clamp((car.speed-vs)/10,0,1):0,hand=0;
  if(skill>.5){const cur=Math.abs(tp.curv(Math.min(ts,tp.length-2)));if(cur>(o.derap??.02)&&car.speed>18&&!car.air&&!busy)st.drift=Math.max(st.drift,o.dur??.35);st.drift-=dt;if(st.drift>0&&cur>.012){hand=1;br=0;th=1}}
  else{// débutant : touches tout ou rien, réaction lente, oublis
   st.t-=dt;if(st.t<=0){st.t=.13;const eh=wrapA(e-car.yawRate*((o.lag??.2)+.12)*(o.antic??.8))+Math.sin(st.k=(st.k||0)+2.4)*(o.flou??.05);st.s=Math.abs(eh)<.1?0:-Math.sign(eh);st.th=car.speed<vs*(o.pace??1)?1:0;st.br=car.speed>vs+9?1:0}st.buf.push([st.s,st.th,st.br]);while(st.buf.length>(o.lag??.2)/dt)st.buf.shift();const q=st.buf[0];steer=q[0];th=q[1];br=q[2]}
  inp.steer=steer;inp.throttle=th;inp.brake=br;inp.hand=hand;return inp}}
