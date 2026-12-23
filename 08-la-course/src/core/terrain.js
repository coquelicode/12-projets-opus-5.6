// RELIEF PARTAGÉ (visuel) : terrainH(x,z) = hauteur du sol, ~-7 dans l'eau. Grille de 4 m, interpolée. Le maillage est fait par SUD.
import {clamp,smooth,fbm,lerp} from './math.js';import {basin,isWater,coastDist,nearestRoad,zones,main,paths,feats} from './track.js';
export const GRID={x0:-560,z0:-760,x1:560,z1:480,step:4};
const nx=(GRID.x1-GRID.x0)/4+1,nz=(GRID.z1-GRID.z0)/4+1;GRID.nx=nx;GRID.nz=nz;
const bump=(x,z,cx,cz,R,h,p=1.35)=>{const d=Math.hypot(x-cx,z-cz)/R;return h*Math.exp(-Math.pow(d,p*1.5)*1.1)};
// relief naturel, sans les routes
export function naturalH(x,z){let h=2.5;
 h+=bump(x,z,0,0,118,106);                                   // colline de la basilique
 h+=bump(x,z,-265,-535,150,24,2);                            // vieux quartier
 h+=bump(x,z,240,-235,150,59,2.2);                           // plateau de la gare
 h+=bump(x,z,225,20,110,26,1.8);
 h+=bump(x,z,-245,165,85,46)+bump(x,z,-120,200,75,34);       // calanques, côté terre
 h+=bump(x,z,118,285,95,66,1.6)+bump(x,z,40,240,80,30);      // massif du tunnel
 h+=bump(x,z,-300,-20,120,20,1.6)+bump(x,z,-300,90,110,18,1.6); // coteau de la corniche
 h+=bump(x,z,-120,-520,220,16,2)+bump(x,z,120,-560,260,34,2); // hauteurs du nord
 h+=(fbm(x*.021+5,z*.021+3,4)-.5)*Math.min(18,h*.32);return h}
const H=new Float32Array(nx*nz);{const o={};for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=GRID.x0+i*4,z=GRID.z0+j*4;let h;
 nearestRoad(x,z,o);const inT=o.path===main&&o.s>zones.tunnel.s0+5&&o.s<zones.tunnel.s1-5;
 if(isWater(x,z))h=-7;else{h=naturalH(x,z);const d=coastDist(x,z);h=lerp(Math.min(h,2.2),h,smooth(0,26,d));
  // esplanades plates : quais du bassin, abords de la passe
  const qd=Math.hypot(Math.max(basin.x0-x,0,x-basin.x1),Math.max(basin.z0-z,0,z-basin.z1));h=lerp(2.2,h,smooth(z<basin.z0?56:34,z<basin.z0?84:60,qd));
  const pd=Math.hypot(Math.max(Math.abs(x+348)-34,0),Math.max(-398-z,0,z+300));h=lerp(Math.min(h,2.2),h,smooth(0,24,pd));
  if(o.edge<44&&!inT){const s=o.s,gap=o.path.feats.some(f=>f.land&&s>=f.s1-1&&s<f.land-3);if(!gap){const y=o.path.baseY(s)-(o.edge<1.5?.55:.16);h=lerp(y,h,smooth(3.5,40,o.edge))}}
  if(o.edge<8&&!inT){for(const k in paths){const q=paths[k],r=q.project(x,z,0,1e9,{}),e=r.dist-q.hw(r.s);if(e<3&&!q.feats.some(f=>f.land&&r.s>=f.s1-1&&r.s<f.land-3))h=Math.min(h,q.baseY(r.s)-(e<1.5?.55:.16))}}
  if(inT)h=Math.max(h,o.path.baseY(o.s)+11+Math.min(10,fbm(x*.05,z*.05)*10))}
 H[j*nx+i]=h}}
export const terrainGrid=H;
export function terrainH(x,z){const u=clamp((x-GRID.x0)/4,0,nx-1.001),v=clamp((z-GRID.z0)/4,0,nz-1.001),i=u|0,j=v|0,a=u-i,b=v-j,k=j*nx+i;return lerp(lerp(H[k],H[k+1],a),lerp(H[k+nx],H[k+nx+1],a),b)}
