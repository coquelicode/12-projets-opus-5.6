// Circulation : position logique seulement ; l'apparence est dans src/actors.
import {main,zones,START_S} from './track.js';import {clamp,damp} from './math.js';
const at=(z,d)=>zones[z].s0+d;
// [abscisse de rencontre, côté (+1 même sens / -1 en face), vitesse, type]
const DEF=[[at('port',62),1,0,'fourgon'],[at('port',300),1,9,'berline'],[at('port',345),-1,-8,'citadine'],[at('port',392),1,0,'triporteur'],
 [at('corniche',120),1,12,'citadine'],[at('corniche',165),-1,-11,'berline'],[at('corniche',240),1,12,'cabriolet'],[at('corniche',300),-1,-11,'fourgon'],[at('corniche',365),1,13,'berline'],[at('corniche',425),-1,-12,'bus'],[at('corniche',490),1,12,'triporteur'],
 [at('corniche',70),-1,-10,'triporteur'],[at('corniche',205),-1,-12,'citadine'],[at('corniche',275),1,11,'fourgon'],[at('corniche',340),-1,-11,'cabriolet'],[at('corniche',400),1,12,'citadine'],[at('calanques',35),1,12,'citadine'],[at('calanques',435),-1,-10,'triporteur'],[at('remontee',32),-1,-10,'citadine'],[at('remontee',138),1,9,'triporteur'],
 [at('calanques',75),-1,-10,'citadine'],[at('calanques',225),1,10,'cabriolet'],[at('calanques',400),-1,-11,'berline'],[at('calanques',455),1,12,'fourgon'],
 [at('tunnel',70),-1,-12,'citadine'],[at('tunnel',130),1,13,'berline'],[at('tunnel',195),-1,-12,'fourgon'],
 [at('remontee',60),1,10,'citadine'],[at('remontee',110),-1,-10,'berline'],[at('remontee',165),1,9,'bus']];
export const DIM={berline:[1.8,4.5,1.45],citadine:[1.6,3.5,1.5],cabriolet:[1.65,3.9,1.25],fourgon:[1.95,4.9,2.4],triporteur:[1.35,2.9,1.65],bus:[2.4,8.5,2.9]}; // largeur, longueur, hauteur
export function makeTraffic(){return DEF.map((d,i)=>({id:i,meet:d[0],side:d[1],v:d[2],type:d[3],dim:DIM[d[3]],s:0,lat:0,lat0:0,x:0,y:0,z:0,yaw:0,active:false,hit:0,hitV:0,spin:0,spinV:0,hop:0,hopV:0,passed:false,horn:false,rel:0}))}
const O={};
export function resetTraffic(T){for(const c of T){c.active=false;c.hit=c.hitV=c.spin=c.spinV=c.hop=c.hopV=0;c.passed=false;c.horn=false;c.s=c.meet;c.lat=c.lat0=c.side*Math.min(main.hw(c.meet)-1.6,main.hw(c.meet)*.5);if(c.v===0)c.lat=c.lat0=c.side*(main.hw(c.meet)-c.dim[0]/2-.5);if(START_S>c.meet-125){c.active=true;c.s=c.meet-c.v*(125/34)}place(c)}}
function place(c){const a=main.at(c.s,c.lat,O);c.x=a.x;c.z=a.z;c.y=main.height(c.s);c.yaw=a.yaw+(c.v<0?Math.PI:0)+c.spin}
export function stepTraffic(T,car,dt,ev){const L=car.loc,ms=L.main,onMain=L.path===main,tv=car.vx*L.tx+car.vz*L.tz;
 for(const c of T){
  if(!c.active){const lead=125;if(ms>c.meet-lead&&ms<c.meet+20){c.active=true;c.s=c.meet-c.v*(lead/34);place(c)}else continue}
  if(ms>c.s+90&&c.v>=0||ms>c.s+140){c.active=false;c.meet=c.meet;c.done=true;c.s=c.meet;continue}
  c.s+=c.v*(c.hit>0?.3:1)*dt;c.hit=Math.max(0,c.hit-dt);
  c.hitV*=Math.exp(-3*dt);c.lat+=c.hitV*dt;if(c.hit<=0&&c.v!==0)c.lat=damp(c.lat,c.lat0,1.2,dt);const m=main.hw(c.s)-c.dim[0]/2-.1;c.lat=clamp(c.lat,-m,m);
  c.spinV+=(-c.spin*26-c.spinV*4)*dt;c.spin+=c.spinV*dt;c.hopV-=22*dt;c.hop=Math.max(0,c.hop+c.hopV*dt);place(c);c.y+=c.hop;
  if(!onMain)continue;
  const ds=L.s-c.s,dl=L.lat-c.lat,hl=(c.dim[1]+4)/2,hw=(c.dim[0]+1.72)/2;
  if(ds>-45&&ds<-8&&!c.horn&&Math.abs(dl)<2&&car.speed>18){c.horn=true;ev('horn',{car:c})}
  if(Math.abs(ds)<hl&&Math.abs(dl)<hw&&c.hit<=0&&car.y<c.y+c.dim[2]*.8){ // touchette : tout le monde rebondit, personne n'a mal
   const rel=Math.abs(tv-c.v),sg=dl>=0?1:-1;c.hit=1.6;c.passed=true;c.hitV=-sg*7;c.spinV=sg*(3+rel*.12);c.hopV=3+rel*.06;const k=c.v<0?.74:.82;car.vx*=k;car.vz*=k;car.vx+=-L.tz*sg*5;car.vz+=L.tx*sg*5;car.suspV+=1.2;
   ev('bump',{car:c,force:clamp(rel/45,.2,1),x:(car.x+c.x)/2,y:c.y+.7,z:(car.z+c.z)/2})}
  if(!c.passed&&ds>0&&c.rel<=0){c.passed=true;const gap=Math.abs(dl)-hw;if(gap<1.75&&car.speed>17&&Math.abs(tv-c.v)>9&&!car.air)ev('near',{car:c,gap,side:Math.sign(dl)})}
  c.rel=ds}}
