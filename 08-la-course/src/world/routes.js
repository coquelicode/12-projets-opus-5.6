// Chaussée provisoire pour les zones pas encore habillées. Chaque agent retire SES zones de la liste quand sa vraie chaussée existe.
import {ribbon} from '../lib/road.js';import {main,zones,paths,feats} from '../core/track.js';
export const PROVISOIRE=[];
export function createRoutes(scene){const pr=[[h=>-h,0],[h=>h,0]];for(const z of PROVISOIRE){if(zones[z]){const{s0,s1}=zones[z];if(z==='sardine'){ribbon(scene,main,s0,feats.sardine.s1,'pave',pr);ribbon(scene,main,feats.sardine.land,s1,'pave',pr)}else ribbon(scene,main,s0,s1,'asphalte',pr)}else{const p=paths[z];if(z==='rampe'){ribbon(scene,p,0,feats.rampe.s1,'bois',pr,{lift:.03});ribbon(scene,p,feats.rampe.land,p.length,'asphalte',pr,{lift:.03})}else ribbon(scene,p,0,p.length,'pave',pr,{lift:.03})}}return{update(){},reset(){}}}
