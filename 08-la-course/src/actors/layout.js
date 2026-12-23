// EMPLACEMENTS des acteurs qui réagissent. path/s/lat du tracé ; lat > 0 = à droite. Rien de solide : tout s'écarte ou s'envole.
import {main,paths,zones,isWater,nearestRoad} from '../core/track.js';import {rng} from '../core/math.js';
const r=rng(77),M=paths.marche,Q={};
export const mainS=(p,s)=>p===main?s:p.a+(p.b-p.a)*s/p.length;
const E=(p,s,k)=>p.hw(s)+k;// k = distance au bord (négatif = dans la rue)
export const GENS=[];const g=(p,s,lat,type,o={})=>GENS.push({p,s,lat,type,...o});
const port=zones.port.s0;
// quai de départ
g(main,34,E(main,34,-1.4),'marin',{act:'parle'});g(main,35.4,E(main,35.4,-.5),'poissonniere',{act:'parle',vers:-1});g(main,41,-E(main,41,-1.6),'promeneuse',{act:'marche'});g(main,47,E(main,47,-1.1),'pecheur',{act:'salue'});g(main,54,-E(main,54,-1.0),'marin',{act:'parle'});g(main,55.2,-E(main,55,-.2),'grandpere',{act:'parle',vers:-1});g(main,62,3.6,'touriste',{act:'marche'});g(main,70,-E(main,70,-1.3),'poissonniere',{act:'salue'});
// quai long (chemin principal)
for(const[s,k,t,a]of[[104,-1.2,'pecheur','parle'],[106,-.3,'poissonniere','parle'],[128,-1.6,'promeneuse','marche'],[150,-1.1,'marin','salue'],[176,-1.4,'touriste','marche'],[205,-1,'grandpere','parle'],[232,-1.5,'marin','marche'],[262,-1.1,'elegante','salue']])g(main,s,(GENS.length%2?1:-1)*E(main,s,k),t,{act:a});
// marché
const mk=['maraichere','poissonniere','promeneuse','cuisinier','grandpere','marin','elegante','maraichere','touriste','poissonniere','enfant','promeneuse','cuisinier','maraichere'];
for(let i=0;i<14;i++){const s=36+i*9.6+r.range(-1.5,1.5),mid=i%4===2;g(M,s,mid?r.range(-1.8,1.8):(i%2?1:-1)*E(M,s,r.range(-2.4,-1.1)),mk[i],{act:i%3===0?'salue':i%3===1?'parle':'marche'})}
g(main,392,-E(main,392,-1.2),'pecheur',{act:'parle'});g(main,406,E(main,406,-1),'promeneuse',{act:'marche'});
// haut des escaliers
g(main,748,-E(main,748,-1),'grandpere',{act:'parle'});g(main,757,E(main,757,-.9),'elegante',{act:'salue'});
// pétanque : 5 joueurs
export const PET={s:893,p:main};const pj=[[884,-2.1,'joueur1'],[888.5,2.6,'joueur2'],[893,-2.9,'joueur3'],[897.5,2.2,'joueur4'],[902,-1.4,'joueur5']];for(const[s,l,t]of pj)g(main,s,l,t,{act:'petanque',grp:'petanque'});
export const BOULES=[[889,.3,1],[890.2,-.7,0],[891.1,.9,0],[892,-.15,2],[892.6,.55,0],[893.4,-.9,0],[894.5,.2,0],[895.6,1.2,0],[887.6,-1.1,0]];
// passe de la sardine
g(main,914,-E(main,914,-1),'pecheur',{act:'salue'});g(main,921,E(main,921,-.9),'marin',{act:'salue'});
// corniche : promeneurs, trottoir côté mer
const co=['promeneuse','touriste','elegante','grandpere','joggeur','baigneuse','baigneur','marin','promeneuse','joggeur','elegante','touriste','baigneur'];for(let i=0;i<13;i++){const s=1078+i*38+r.range(-6,6);g(main,s,E(main,s,i%3===2?-1.2:.55),co[i],{act:i%4===1?'salue':i%4===3?'parle':'marche'})}
// calanques
for(const[s,sd,t,a]of[[1626,1,'baigneur','salue'],[1648,1,'baigneuse','marche'],[1716,-1,'touriste','salue'],[1790,1,'baigneuse','salue'],[1884,-1,'baigneur','marche'],[1968,1,'touriste','marche'],[2040,-1,'baigneuse','salue']])g(main,s,sd*E(main,s,-1),t,{act:a});
// plage de la rampe
for(const[s,l,t]of[[172,-3.1,'baigneur'],[178,3.4,'baigneuse'],[186,-3.6,'baigneuse'],[193,3.2,'enfant'],[201,-3.3,'baigneur']])g(paths.rampe,s,l,t,{act:s%2?'salue':'parle'});
// terrasse de la remontée
for(const[s,k,t,a]of[[2408,-1.5,'elegante','parle'],[2413,-1.0,'grandpere','parle'],[2426,-1.6,'serveur','salue'],[2438,-1.1,'touriste','parle'],[2452,-1.4,'promeneuse','parle'],[2466,-1.0,'serveur','marche'],[2486,-1.3,'marin','salue']])g(main,s,E(main,s,k),t,{act:a});
// grand escalier : voyageurs
for(const[s,l,t]of[[2556,-8.5,'voyageur'],[2568,7.2,'voyageuse'],[2580,-6.5,'voyageur2'],[2592,8.4,'voyageuse'],[2604,-9.2,'voyageur'],[2616,7.5,'voyageur2'],[2628,-7.5,'voyageuse'],[2636,10.5,'chefgare']])g(main,s,l,t,{act:t==='chefgare'?'salue':'marche'});
// côté de fuite : hors de TOUS les couloirs (près des raccourcis) et jamais dans l'eau
{const T={};const libre=(p,s,sg)=>{for(const k of[1.2,2.2,3.2]){const a=p.at(s,sg*(p.hw(s)+k),T);if(isWater(a.x,a.z)||nearestRoad(a.x,a.z).edge<Math.min(.95,k-.2))return false}return true};
 for(const g of GENS){const sg=g.lat>=0?1:-1;for(const d of[0,-6,6,-12,12,-20,-28]){const s=g.s+d;if(s<2||s>g.p.length-2)continue;if(libre(g.p,s,sg)){g.s=s;g.fuite=sg;break}if(libre(g.p,s,-sg)){g.s=s;g.lat=-g.lat;g.fuite=-sg;break}}if(!g.fuite)g.hors=true;g.libre={1:libre(g.p,g.s,1),[-1]:libre(g.p,g.s,-1)}}
 for(let i=GENS.length-1;i>=0;i--)if(GENS[i].hors)GENS.splice(i,1)}
for(const p of GENS)p.m=mainS(p.p,p.s);GENS.sort((a,b)=>a.m-b.m);

// OBJETS : cageots d'oranges, parasols, chaises, tables, cartons
export const OBJ=[];const o=(p,s,lat,type,opt={})=>OBJ.push({p,s,lat,type,...opt});
// marché : parasols en quinconce, cageots empilés, quelques-uns au milieu
const tn=[0xe2543c,0xf3cf7a,0x4f9fc4,0xf0a13a,0x6fb08a,0xe79a7c];
for(let i=0;i<12;i++){const s=33+i*11.2,sd=i%2?1:-1;o(M,s,sd*E(M,s,-1.35),'parasol',{c:tn[i%6]});if(i%2===0)o(M,s+4,-sd*E(M,s,-1.5),'parasol',{c:tn[(i+3)%6]})}
for(let i=0;i<9;i++){const s=38+i*14.2,sd=i%2?-1:1,mid=i%3===1,l=mid?r.range(-1.2,1.2):sd*E(M,s,-2.2),k='o'+i;for(const[ds,dl,h]of mid?[[0,-.42,0],[0,.42,0],[.05,0,.31],[.75,0,0]]:[[0,0,0],[.75,.05,0],[.38,0,.31]])o(M,s+ds,l+dl,'cageot',{h,grp:k})}
o(M,70,-3.4,'carton');o(M,71,-3.7,'carton');o(M,70.6,-3.5,'carton',{h:.42});o(M,118,3.2,'carton');o(M,119,3.5,'carton');
// ruelle
{const R=paths.ruelle;for(const[ds,dl,h]of[[0,-.45,0],[0,.45,0],[.03,0,.31],[.8,-.2,0],[.8,.65,0]])o(R,80+ds,.2+dl,'cageot',{h,grp:'r1'});o(R,58,1.6,'carton');o(R,58.7,1.4,'carton');o(R,104,-1.5,'carton');o(R,104.4,-1.3,'carton',{h:.42})}
// port, début : deux cageots pour donner le ton
for(const[ds,dl,h]of[[0,0,0],[.75,0,0],[.38,0,.31]])o(main,66+ds,-E(main,66,-2.4)+dl,'cageot',{h,grp:'p1'});
// plage
for(const[s,l,i]of[[166,-2.6,0],[169,2.4,1],[176,-3.0,3],[181,2.6,2],[189,-2.8,1],[196,2.9,0]])o(paths.rampe,s,l,'parasol',{c:tn[i],plage:1});
for(const[s,l]of[[171,-1.8],[177.5,-3.6],[183,3.5],[190,-3.4]])o(paths.rampe,s,l,'transat');
// terrasse
for(let i=0;i<6;i++){const s=2404+i*15,l=E(main,s,-1.7);o(main,s,l,'parasol',{c:i%2?0xf5eedc:0xc9402f});o(main,s+1.8,l+.3,'table');o(main,s+1.8-.62,l+.2,'chaise',{ry:Math.PI/2});o(main,s+1.8+.62,l+.35,'chaise',{ry:-Math.PI/2})}
for(const p of OBJ)p.m=mainS(p.p,p.s);OBJ.sort((a,b)=>a.m-b.m);

// MOUETTES : vols posés, et planeuses
export const VOLS=[{p:main,s:90,lat:1,n:12,r:3.2},{p:main,s:215,lat:-3,n:7,r:2.6},{p:M,s:20,lat:0,n:6,r:2.4},{p:main,s:926,lat:0,n:8,r:2.2},{p:main,s:1180,lat:4.5,n:9,r:2.6},{p:main,s:1402,lat:-2,n:8,r:2.6},{p:main,s:1700,lat:2,n:7,r:2.4},{p:paths.rampe,s:160,lat:0,n:6,r:2}];
for(const v of VOLS)v.m=mainS(v.p,v.s);VOLS.sort((a,b)=>a.m-b.m);
export const PLANE=[];for(const[s0,s1,n]of[[10,420,12],[880,1060,5],[1080,1590,10],[1600,2080,8],[2560,2730,3]])for(let i=0;i<n;i++){const s=s0+(s1-s0)*(i+.5)/n,a=main.at(s,(i%2?1:-1)*r.range(8,30));PLANE.push({x:a.x,z:a.z,y:a.y+r.range(9,22),R:r.range(7,17),w:r.range(.35,.6)*(i%3?1:-1),f:r()*7,m:s})}
