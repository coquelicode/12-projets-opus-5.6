import * as THREE from 'three';
import {makeGame} from './core/game.js';import {makePilot} from './core/autopilot.js';import {placeCar} from './core/physics.js';
import {main,paths,FINISH_S,zoneAt} from './core/track.js';import {createCamera} from './core/camera.js';import {createHud,CSS,HTML} from './core/hud.js';
import {createEnv} from './env/env.js';import {createRoutes} from './world/routes.js';
import {createPort} from './world/port.js';import {createRuelles} from './world/ruelles.js';import {createSud} from './world/sud.js';import {createVille} from './world/ville.js';
import {createActors} from './actors/actors.js';import {createAudio} from './audio/audio.js';
const Q=new URLSearchParams(location.search),TEST=Q.has('test');
const st=document.createElement('style');st.textContent=CSS;document.head.append(st);document.body.insertAdjacentHTML('beforeend',HTML);
const canvas=document.getElementById('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:TEST});
const scene=new THREE.Scene(),G=makeGame();
try{const r=localStorage.getItem('la-course-record');if(r!=null&&!TEST)G.record=+r}catch(e){}
const env=createEnv(renderer,scene,G);const only=Q.get('only')?.split(','),mods={};
for(const[n,f]of[['routes',createRoutes],['port',createPort],['ruelles',createRuelles],['sud',createSud],['ville',createVille],['acteurs',createActors]]){if(only&&!only.includes(n)&&n!=='routes'&&n!=='acteurs')continue;const t=performance.now();try{mods[n]=f(scene,G,env)}catch(e){console.error('module '+n,e)}if(TEST)console.log('construit',n,Math.round(performance.now()-t)+' ms')}
const actors=mods.acteurs,rig=createCamera(G),cam=rig.cam;
const hud=createHud(G,()=>restart());
let W=0,H=0,scale=1;const fixedPR=Q.get('pr');
function resize(){W=innerWidth;H=innerHeight;const base=Math.min(devicePixelRatio||1,1920/Math.max(W,1)*1.0,1.5);env.resize(W,H,fixedPR?+fixedPR:Math.max(.4,base*scale));cam.aspect=W/H;cam.updateProjectionMatrix()}
addEventListener('resize',resize);resize();
// ---- son ----
let ac=null,audio=null,alog=null;
function wakeAudio(){if(TEST)return;if(!ac){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;ac=new AC({latencyHint:'interactive'});audio=createAudio(ac,ac.destination)}if(ac.state==='suspended')ac.resume()}
// état lu par le son à chaque image
function sndState(){const c=G.car;return{phase:G.phase,phaseT:G.phaseT,rpm:c.rpm,throttle:c.throttle,speed:c.speed,gear:c.gear,shift:c.shift>0,slip:Math.abs(c.slip),drifting:c.drifting&&!c.air,brake:c.brake,air:c.air,tunnel:G.tunnel,zone:G.zone,progress:G.progress,time:G.time,wallT:Math.max(0,c.wallT)}}
G.on('*',(n,d)=>{const e={};if(d&&d.text)e.len=d.text.length;for(const k of['kind','force','impact','airT','big','up','gear','n','name','side','won','key'])if(d&&d[k]!==undefined)e[k]=d[k];if(alog)alog.push({f:frame,n,d:e});else if(audio)audio.event(ac.currentTime,n,e)});
// ---- entrées ----
const keys={},map={arrowup:'u',z:'u',w:'u',arrowdown:'b',s:'b',arrowleft:'l',q:'l',a:'l',arrowright:'r',d:'r',' ':'h'};
addEventListener('keydown',e=>{wakeAudio();const k=map[e.key.toLowerCase()];if(k){if(!(k==='h'&&G.phase==='end'))e.preventDefault();keys[k]=1}if(G.phase==='end'&&e.key==='Enter'&&document.activeElement?.tagName!=='BUTTON')restart()});
addEventListener('keyup',e=>{const k=map[e.key.toLowerCase()];if(k)keys[k]=0});addEventListener('blur',()=>{for(const k in keys)keys[k]=0});addEventListener('pointerdown',wakeAudio);
const inp={steer:0,throttle:0,brake:0,hand:0};const human=()=>{inp.throttle=keys.u?1:0;inp.brake=keys.b?1:0;inp.steer=(keys.r?1:0)-(keys.l?1:0);inp.hand=keys.h?1:0};
let pilot=Q.has('auto')?makePilot():null;
// ---- photo souvenir ----
let photo=null,pbest=0,jmp=null;const pcam=new THREE.PerspectiveCamera(46,16/9,.3,4200);
G.on('jump',d=>{jmp={y0:G.car.y,big:!!d.big,mer:!!(d.feat&&d.feat.land),shot:false}});G.on('land',()=>{jmp=null});
function maybePhoto(){const c=G.car;if(!jmp||jmp.shot||!c.air||c.vy>1||G.phase!=='drive')return;jmp.shot=true;const score=(c.y-Math.max(2,c.loc.path.baseY(c.loc.s)))+c.speed*.05+(jmp.mer?2:0)+(G.zone==='sardine'?3:0);if(score<1.6||score<=pbest)return;pbest=score;
 // de trois quarts avant, juste au-dessus du capot : le taxi remplit l'image, le décor du saut passe dessous
 const L=c.loc,sd=L.lat>0?-1:1,fx=L.tx,fz=L.tz,rx=-L.tz,rz=L.tx;pcam.position.set(c.x+fx*4.5+rx*sd*2.9,Math.max(c.y+1.45,1.5),c.z+fz*4.5+rz*sd*2.9);pcam.lookAt(c.x-fx*.4+rx*sd*.25,c.y+.50,c.z-fz*.4+rz*sd*.25);pcam.updateMatrixWorld();photo=env.photo(pcam)||photo}
G.on('end',d=>{if(d.won&&G.newRecord&&!TEST)try{localStorage.setItem('la-course-record',G.record)}catch(e){}let pc=null;try{pc=photo&&env.photoCanvas(photo)}catch(e){console.error(e)}hud.end(pc,d.won,Math.max(1,Math.round(FINISH_S-G.car.loc.main)))});
function restart(){photo=null;pbest=0;jmp=null;G.reset();for(const k in mods)mods[k].reset?.();env.fx.reset?.();rig.reset();hud.reset();pilot=Q.has('auto')||pilot?makePilot():null;document.activeElement?.blur()}
// ---- boucle ----
const hv=new THREE.Vector3();let frame=0,camLock=false;
function advance(dt,render=true){const n=Math.max(1,Math.ceil(dt*120-1e-6)),h=dt/n;for(let i=0;i<n;i++){if(pilot&&G.phase==='drive')pilot(G.car,G.traffic,h,inp);else if(!pilot)human();G.step(h,inp)}
 if(!camLock)rig.update(dt);cam.updateMatrixWorld();env.setProgress(G.progress);for(const k in mods)mods[k].update(dt,G,cam);env.update(dt,G,cam);
 if(alog)alog.push({f:frame,s:sndState()});else if(audio){audio.music(ac.currentTime);audio.update(ac.currentTime,sndState())}
 maybePhoto();hudStep(dt);if(render)env.render(cam);frame++}
function draw(dt=0){env.render(cam);hudStep(dt)}
function hudStep(dt){let h=null;if(actors?.clientHead){hv.copy(actors.clientHead).project(cam);if(hv.z<1)h={x:(hv.x*.5+.5)*innerWidth,y:(-hv.y*.5+.5)*innerHeight}}hud.update(dt,h,innerWidth,innerHeight)}
// résolution adaptative : vise 60 images/s
let lt=0,acc=0,cnt=0,good=0;function loop(t){requestAnimationFrame(loop);let dt=(t-lt)/1000;lt=t;if(dt<=0)return;if(dt<.2&&!fixedPR&&document.visibilityState==='visible'){cnt++;if(dt>.0215)acc++;if(cnt>=50){const lent=acc/cnt;// part d'images en retard : un à-coup isolé ne compte pas
   if(lent>.22&&scale>.62){scale=Math.max(.62,scale*(lent>.6?.86:.93));good=-3;resize()}else if(lent<.05){if(++good>=3&&scale<1){scale=Math.min(1,scale*1.07);good=0;resize()}}acc=cnt=0}}advance(Math.min(dt,.05))}
if(TEST)window.__game={G,THREE,scene,cam,env,rig,mods,renderer,advance,draw,restart,
 setPilot(on,o){pilot=on?makePilot(o||{}):null},lock(v){camLock=v},log(on){if(on){alog=[];frame=0}return alog},frame:()=>frame,createAudio,
 goto(s,path='main',speed=25){G.phase='drive';G.phaseT=1;placeCar(G.car,s,paths[path]||main,0,speed);G.progress=G.car.loc.main/FINISH_S;G.zone=zoneAt(G.car.loc.main);rig.reset();for(let i=0;i<40;i++){rig.update(1/60)}for(const k in mods)mods[k].update(1/60,G,cam);env.setProgress(G.progress)},
 view(x,y,z,tx,ty,tz,f=60){camLock=true;cam.position.set(x,y,z);cam.up.set(0,1,0);cam.lookAt(tx,ty,tz);cam.fov=f;cam.updateProjectionMatrix();cam.updateMatrixWorld()},stats:()=>({appels:renderer.info.render.calls,triangles:renderer.info.render.triangles,geos:renderer.info.memory.geometries,tex:renderer.info.memory.textures})};
else requestAnimationFrame(t=>{lt=t;requestAnimationFrame(loop)});
if(Q.has('joue')){const pl=makePilot({shorts:[]}),q={steer:0,throttle:0,brake:0,hand:0};window.__joue=()=>{pl(G.car,G.traffic,.03,q);return{phase:G.phase,t:+G.time.toFixed(1),s:Math.round(G.car.loc.main),v:Math.round(G.car.speed*4),res:+scale.toFixed(2),pr:renderer.getPixelRatio(),son:ac&&ac.state,gagne:G.won,bonus:G.bonuses.length,up:q.throttle>.5?1:0,l:q.steer<-.25?1:0,r:q.steer>.25?1:0,h:q.hand?1:0}}}
{const e=document.getElementById('charge');if(e){if(TEST)e.remove();else{let n=0;const f=()=>++n<4?requestAnimationFrame(f):e.remove();requestAnimationFrame(f)}}}
window.__ready=true;
