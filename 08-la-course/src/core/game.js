// Déroulement : intro → drive → arrive → end   (ou drive → lose → end). Pas de three ici.
import {makeCar,placeCar,stepCar} from './physics.js';import {makeTraffic,resetTraffic,stepTraffic} from './traffic.js';
import {main,zones,zoneAt,START_S,FINISH_S} from './track.js';import {clamp,rng,damp,wrapA} from './math.js';
export const TIME=90,INTRO=3.4;
const SAY={start:['La gare ! J\'ai un train dans 90 secondes !'],near:['Oh fada !','Ma mère !','Tu l\'as rasé, là !','J\'ai fermé les yeux !','Au millimètre, dis !'],wall:['Doucement, peuchère !','Le mur, il a rien fait !','Oh, ta peinture !'],bump:['Oh pardon, monsieur !','C\'est rien, c\'est de la tôle !','Il va nous klaxonner jusqu\'à ce soir !'],drift:['J\'ai la tête qui tourne !','Oh, ça glisse !','Té, on danse !','Ma valise !'],jump:['On vooole !','Mon chapeau !','Bonne Mère !','J\'ai vu ma maison !'],
 sardine:['Mais… c\'est une SARDINE ?!'],ruelles:['Ça passe pas ! Ah si.'],escaliers:['Pas les escaliers… PAS LES ESCALIERS !'],corniche:['Oh, la mer !'],calanques:['Que c\'est beau. PLUS VITE !'],tunnel:['On y voit rien, fada !'],remontee:['La gare ! Elle est là-haut !'],oranges:['Des vitamines !','Chaud, les oranges !'],petanque:['Pardon pour le cochonnet !'],late:['Dix secondes ! Dix !'],lose:['Mon train… Bon. On recommence ?'],arrive:['Mon train ! Il est encore là !'],reverse:['La gare, c\'est de l\'autre côté !']};
export function makeGame(){
 const G={phase:'intro',phaseT:0,t:0,time:TIME,car:makeCar(),traffic:makeTraffic(),zone:'port',progress:0,tunnel:0,bonusTotal:0,bonuses:[],best:{airT:0,h:0},record:null,runs:0,input:{steer:0,throttle:0,brake:0,hand:0},won:false,finalTime:0,arrow:0,introLen:INTRO,rand:rng(7)};
 const H={};G.on=(n,f)=>{(H[n]||(H[n]=[])).push(f)};G.emit=(n,d={})=>{for(const f of H[n]||[])f(d);for(const f of H['*']||[])f(n,d)};
 let drift=null,sayT=0,used={},airH=0,seen={},tick=0,stopA=null;
 G.say=(k,force)=>{if(!force&&sayT>0)return;const l=SAY[k];if(!l)return;const i=(used[k]=(used[k]??-1)+1)%l.length;sayT=2.4;G.emit('say',{text:l[i],key:k,dur:k==='start'?2.6:2})};
 G.bonus=(kind,sec=2)=>{if(G.phase!=='drive')return;G.time+=sec;G.bonusTotal+=sec;G.bonuses.push(kind);G.emit('bonus',{kind,sec})};
 G.reset=()=>{G.phase='intro';G.stopT=undefined;G.phaseT=0;G.introLen=G.runs?2.3:INTRO;G.runs++;G.t=0;G.time=TIME;G.bonusTotal=0;G.bonuses=[];G.best={airT:0,h:0};G.won=false;G.progress=0;G.tunnel=0;G.zone='port';placeCar(G.car,START_S);G.car.gear=1;G.car.rpm=.18;resetTraffic(G.traffic);G.rand=rng(7);drift=null;sayT=0;seen={};tick=0;stopA=null;used=G.runs%2?{}:used;G.emit('reset')};
 const ev=(n,d)=>{G.emit(n,d);
  if(n==='near'){G.bonus('near');G.say('near')}
  if(n==='wall'&&d.force>.35)G.say('wall');if(n==='bump')G.say('bump',true);
  if(n==='jump'){airH=0;if(d.big&&G.phase==='drive')G.say('jump',true)}
  if(n==='land'){if(d.airT>.62){if(d.airT>G.best.airT)G.best={airT:d.airT,h:airH};G.bonus('jump')}}};
 G.ev=ev;const idle={steer:0,throttle:0,brake:1,hand:1};
 G.step=(dt,inp)=>{const c=G.car;G.phaseT+=dt;G.t+=dt;sayT-=dt;Object.assign(G.input,inp);
  if(G.phase==='intro'){stepCar(c,{steer:0,throttle:0,brake:0,hand:0},dt,()=>{});c.vx=c.vz=0;if(G.phaseT>=G.introLen){G.phase='drive';G.phaseT=0;G.emit('start');G.say('start',true)}return}
  if(G.phase==='drive'){
   stepCar(c,inp,dt,ev);stepTraffic(G.traffic,c,dt,ev);G.time-=dt;
   if(c.air)airH=Math.max(airH,c.y-Math.max(2.5,c.loc.path.baseY(c.loc.s)));
   // dérapages : +2 s quand on a vraiment tourné
   if(c.drifting&&!c.air){if(!drift)drift={t:0,a:0,y:c.yaw};drift.t+=dt;drift.a+=Math.abs(wrapA(c.yaw-drift.y));drift.y=c.yaw;if(Math.abs(c.slip)>.16)drift.ok=(drift.ok||0)+dt;if(!drift.paid&&drift.a>.62&&drift.ok>.32){drift.paid=true;G.bonus('drift');G.say('drift')}}else if(drift){drift=null}
   const ms=c.loc.main;G.progress=clamp(ms/FINISH_S,0,1);const z=zoneAt(ms);if(z!==G.zone){G.zone=z;G.emit('zone',{name:z})}
   const cue=(k,s)=>{if(!seen[k]&&ms>s){seen[k]=1;G.say(k,true)}};cue('ruelles',zones.ruelles.s0+22);cue('escaliers',zones.escaliers.s0-34);cue('sardine',zones.sardine.s0-25);cue('corniche',zones.corniche.s0+60);cue('calanques',zones.calanques.s0+30);cue('tunnel',zones.tunnel.s0+25);cue('remontee',zones.remontee.s0+25);
   const fw=c.vx*c.loc.tx+c.vz*c.loc.tz;G.back=(fw<-3?(G.back||0)+dt:0);if(G.back>1.2)G.say('reverse');
   if(G.time<=10&&Math.ceil(G.time)!==tick&&G.time>0){tick=Math.ceil(G.time);if(tick===10)G.say('late',true);G.emit('tick',{n:tick})}
   if(ms>=FINISH_S&&c.loc.path===main){G.phase='arrive';G.phaseT=0;G.won=true;G.finalTime=Math.max(0,G.time);G.newRecord=G.record==null||G.finalTime>G.record;if(G.newRecord)G.record=G.finalTime;stopA=null;G.emit('finish',{time:G.finalTime,record:G.record,isNew:G.newRecord})}
   else if(G.time<=0){G.time=0;G.phase='lose';G.phaseT=0;G.finalTime=0;G.emit('lose')
    ;G.say('lose',true)}}
  else if(G.phase==='arrive'){
   if(c.air||!stopA){stepCar(c,{steer:0,throttle:0,brake:0,hand:0},dt,ev);if(!c.air&&!stopA){const s=c.loc.s,end=main.project(240,-212).s;stopA={s,end:Math.max(end,s+14),lat:c.loc.lat,v:Math.max(12,c.speed),yaw:c.yaw,t:0};stopA.T=2*(stopA.end-s)/stopA.v;G.emit('arriveSlide',stopA)}}
   else{const a=stopA;a.t+=dt;const u=clamp(a.t/a.T,0,1),e=1-(1-u)*(1-u),q=main.at(a.s+(a.end-a.s)*e,a.lat*(1-e));const px=c.x,pz=c.z;c.x=q.x;c.z=q.z;c.y=q.y;const w=u*u*(3-2*u);c.yaw=a.yaw+wrapA(-a.yaw)*Math.min(1,e*2)+w*1.62;c.vx=(c.x-px)/dt;c.vz=(c.z-pz)/dt;c.speed=Math.hypot(c.vx,c.vz);c.drifting=c.speed>1.5;c.slip=w*1.2;c.vf=c.speed*Math.cos(c.slip);c.vl=-c.speed*Math.sin(c.slip);c.wheel+=c.vf/.31*dt;c.rpm=damp(c.rpm,.18+.3*c.speed/40,5,dt);c.throttle=0;c.roll=damp(c.roll,u<1?-.09:0,5,dt);c.pitch=damp(c.pitch,0,8,dt);c.suspV+=(-c.susp*190-c.suspV*15)*dt;c.susp=clamp(c.susp+c.suspV*dt,-.2,.14);
    if(u>=1&&!a.done){a.done=true;G.stopT=G.phaseT;G.emit('stopped')}
    if(a.done&&!a.said&&G.phaseT>G.stopT+1.5){a.said=true;G.say('arrive',true)}
    if(a.done&&G.phaseT>G.stopT+4.2){G.phase='end';G.phaseT=0;G.emit('end',{won:true})}}
   stepTraffic(G.traffic,c,dt,()=>{})}
  else if(G.phase==='lose'){stepCar(c,{...idle,hand:0},dt,()=>{});if(c.speed<1){c.vx=c.vz=0}stepTraffic(G.traffic,c,dt,()=>{});if(G.phaseT>2.6){G.phase='end';G.phaseT=0;G.emit('end',{won:false})}}
  G.tunnel=damp(G.tunnel,c.loc.path===main&&c.loc.s>zones.tunnel.s0+4&&c.loc.s<zones.tunnel.s1-6?1:0,5,dt);
  // direction de la flèche, dans le repère de la voiture
  const p=c.loc.path,q=p.at(Math.min(c.loc.s+12+c.speed*.55,p.length-1));const want=Math.atan2(-(q.x-c.x),-(q.z-c.z));G.arrow=damp(G.arrow,0,0,dt)+wrapA(wrapA(want-c.yaw)-G.arrow)*(1-Math.exp(-9*dt))};
 G.reset();return G}
