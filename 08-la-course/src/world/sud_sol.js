// SOL : maillage visible de toute la terre, à partir de terrainGrid. Découpé en morceaux de 160 m, mailles de 4 m près des routes et 8 m ailleurs.
import * as THREE from 'three';import {M} from '../lib/mat.js';import {clamp,lerp,smooth,fbm,noise2} from '../core/math.js';
import {main,paths,zones,nearestRoad,isWater,coastDist,basin,channel,inlet} from '../core/track.js';import {GRID,terrainGrid,naturalH} from '../core/terrain.js';
const courbe=P=>s=>{if(s<=P[0][0])return P[0][1];for(let i=1;i<P.length;i++)if(s<P[i][0])return lerp(P[i-1][1],P[i][1],smooth(P[i-1][0],P[i][0],s));return P[P.length-1][1]};
export const T0=zones.tunnel.s0,T1=zones.tunnel.s1;
// hauteur des falaises au-dessus de la route, côté gauche (terre) et côté droit (entrée du tunnel)
export const hautG=courbe([[1548,0],[1576,5],[1604,14],[1636,23],[1672,25],[1694,17],[1712,7],[1760,5],[1800,7],[1838,9],[1866,19],[1900,27],[1940,24],[1966,13],[1996,17],[2030,27],[2068,33],[2098,36]]);
export const hautD=courbe([[2033,0],[2040,11],[2052,18],[2070,25],[2098,33]]);
const{nx,nz}=GRID,S=4;const h=new Float32Array(terrainGrid),E=new Float32Array(nx*nz).fill(99),W=new Uint8Array(nx*nz),SR=new Float32Array(nx*nz),SD=new Int8Array(nx*nz);
const X=i=>GRID.x0+i*S,Z=j=>GRID.z0+j*S;const dansBassin=(x,z)=>x>basin.x0-1&&x<basin.x1+1&&z>basin.z0-1&&z<basin.z1+1||x>-384&&x<channel.x1+1&&z>channel.z0-1&&z<channel.z1+1;
export const creux=s=>smooth(1740,1756,s)*(1-smooth(1834,1848,s)); // la route surplombe directement le fond de la crique
const _r={},_n={};export const creux2=(x,z)=>{main.project(x,z,1690,1900,_n);const c=creux(_n.s);if(c<=0||_n.lat<0)return 0;paths.rampe.project(x,z,0,1e9,_r);return c*smooth(0,9,_r.dist-paths.rampe.hw(_r.s)-_n.dist+main.hw(_n.s))};
let pret=false;
function calcule(){if(pret)return;pret=true;const o={},m={};
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i;W[k]=terrainGrid[k]<=-6.9?1:0}
 // distance à la route : grossière d'abord, précise ensuite
 const C=5;const gx=Math.ceil(nx/C)+1,gz=Math.ceil(nz/C)+1,G=new Float32Array(gx*gz);for(let j=0;j<gz;j++)for(let i=0;i<gx;i++)G[j*gx+i]=nearestRoad(X(i*C),Z(j*C),o).edge;
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i,g=G[Math.round(j/C)*gx+Math.round(i/C)];if(g>95&&!(Z(j)>380&&X(i)>0&&X(i)<260)){E[k]=g-15;continue}const x=X(i),z=Z(j);nearestRoad(x,z,o);E[k]=o.edge;let p=o.path,s=o.s,lat=o.lat,e=o.edge;SR[k]=p===main?s:-1;
  const y=p.baseY(s);
  if(p===main&&s>=T0-1&&s<=T1+1){if(e<60)h[k]=Math.max(naturalH(x,z),y+11+Math.min(10,fbm(x*.05,z*.05)*10));SD[k]=2;continue}
  // eau : fond qui descend doucement
  if(W[k]){if(!dansBassin(x,z)){const u=(x-inlet.x)/inlet.rx,v=(z-inlet.z)/inlet.rz,r=Math.hypot(u,v);const d=r<1?Math.min((1-r)*26,99):coastDist(x,z);h[k]=-1.1-Math.min(d,60)*.12+(fbm(x*.06,z*.06,3)-.5)*1.6}continue}
  if(x>2&&x<254&&z>334&&s>2030&&!(p===main&&e<9)&&coastDist(x,z)<9){h[k]=-1.6;continue}
  const sud=s>1040&&p===main||p===paths.rampe;
  if(sud){let ms=s,ml=lat;if(p!==main){main.project(x,z,1640,1970,m);ms=m.s;ml=m.lat}
   if(p===main&&lat<0&&s>1540&&s<T0){const H=hautG(s);if(H>.1){const q=y+H*(1-smooth(18,70,e))+(fbm(x*.06+3,z*.06,3)-.45)*Math.min(9,H*.4)-1.6*(1-smooth(10,16,e));h[k]=e<10?y-1.4:Math.max(h[k],q)}}
   else if(p===main&&lat>0&&s>2026&&s<T0){const H=hautD(s);h[k]=e<10?y-1.4:Math.max(h[k],y+H*(1-smooth(30,60,e))+(fbm(x*.06+3,z*.06,3)-.45)*Math.min(9,H*.4)-1.6*(1-smooth(10,16,e)))}
   else if(ml>0&&ms>1048&&ms<2040){// côté mer
    if(p===main&&(s<1652||s>1952)||p!==main&&lat>0){if(e>2.4)h[k]=-1.6;else h[k]=y-1.3}
    else{h[k]=(e<2?y-.75:y-.3+(fbm(x*.09,z*.09,3)-.5)*1.6*smooth(2,7,e));const c=creux2(x,z);if(c>0&&e>.8)h[k]=lerp(h[k],lerp(y-4.5,6.4,smooth(1,12,e))+(fbm(x*.1,z*.1,3)-.5)*2,c)}}
   else if(e<2)h[k]=y-.7;
   if(ms>1650&&ms<1960&&ml>0){const u=x-inlet.x,v=z-inlet.z,r=Math.hypot(u/inlet.rx,v/inlet.rz);if(r>=1&&(r-1)*Math.hypot(u,v)/r<8)h[k]=-1.6}}}
 // le terrain ne dépasse jamais une chaussée
 const a={};for(let r=0;r<2;r++)for(const n in paths){const p=paths[n];for(let s=0;s<p.length;s+=1.5){if(p===main&&s>T0-1&&s<T1+1)continue;const f=p.feats.find(f=>f.land&&s>=f.s1&&s<f.land);if(f)continue;const hw=p.hw(s)+.4,y=p.baseY(s)-.14;
   for(let l=-hw;l<=hw+.01;l+=hw/4){p.at(s,l,a);const u=(a.x-GRID.x0)/S,v=(a.z-GRID.z0)/S,i=u|0,j=v|0,k=j*nx+i;if(i<0||j<0||i>=nx-1||j>=nz-1)continue;for(const q of[k,k+1,k+nx,k+nx+1])if(SD[q]!==2&&h[q]>y-.02){const c=lerp(lerp(h[k],h[k+1],u-i),lerp(h[k+nx],h[k+nx+1],u-i),v-j);if(c>y)h[q]=Math.min(h[q],y-.25)}}}}}
export function solH(x,z){calcule();const u=clamp((x-GRID.x0)/S,0,nx-1.001),v=clamp((z-GRID.z0)/S,0,nz-1.001),i=u|0,j=v|0,k=j*nx+i;return lerp(lerp(h[k],h[k+1],u-i),lerp(h[k+nx],h[k+nx+1],u-i),v-j)}
const c1=new THREE.Color(),K=n=>new THREE.Color(n),VERT=K(0x66803a),VERT2=K(0x8d9c4c),OCRE=K(0xcf9850),BLANC=K(0xf1ebdc),SABLE=K(0xecd9ab),FOND=K(0xe4dcae),VILLE=K(0xd9c8a4),GRIS=K(0xcfc6b2);
function teinte(k,i,j,n,out){const x=X(i),z=Z(j),y=h[k],pente=1-n.y;const f=fbm(x*.045,z*.045,3),g=noise2(x*.21,z*.21);
 if(y<.4){out.copy(FOND).lerp(SABLE,clamp((y+2)/2.4,0,1));const r=fbm(x*.08+9,z*.08,3);if(y<-.8&&r>.56)out.lerp(c1.set(0x5f7a4e),clamp((r-.56)*7,0,.75));return out}
 out.copy(VERT).lerp(VERT2,g).lerp(OCRE,smooth(.5,.72,f)*.8);
 const ville=z<-215&&y<40?1:0;if(ville)out.lerp(VILLE,.75*(1-smooth(.1,.3,pente)));
 const roc=smooth(.16,.36,pente+(f-.5)*.34)+(SR[k]>1590&&SR[k]<T1&&E[k]<60?.6*smooth(.42,.66,g*.5+f*.5):0);out.lerp(g>.5?BLANC:GRIS,clamp(roc,0,1));
 const d=E[k]<90||y>4?99:0;if(y<4&&!ville)out.lerp(SABLE,1-smooth(2.2,4,y));
 out.multiplyScalar(.9+.2*g);return out}
export function creeSol(scene){calcule();const cx=(nx-1)/2,cz=(nz-1)/2,fin=new Uint8Array(cx*cz);
 for(let J=0;J<cz;J++)for(let I=0;I<cx;I++){const k=J*2*nx+I*2;let e=99,w=0;for(const q of[k,k+2,k+2*nx,k+2*nx+2,k+nx+1]){e=Math.min(e,E[q]);w+=W[q]}fin[J*cx+I]=e<34||(w>0&&w<5)?1:0}
 for(let J=0;J<cz;J++)for(let I=0;I<cx;I++)if(!fin[J*cx+I]){const k=J*2*nx+I*2;h[k+1]=(h[k]+h[k+2])/2;h[k+nx]=(h[k]+h[k+2*nx])/2;h[k+2*nx+1]=(h[k+2*nx]+h[k+2*nx+2])/2;h[k+nx+2]=(h[k+2]+h[k+2*nx+2])/2}
 const n=new THREE.Vector3(),col=new THREE.Color(),B=40,out=[];
 const bord=(i,j)=>{// ramène un point d'eau du bassin sur l'arête du quai
  let x=X(i),z=Z(j);const R=x>channel.x1-1?basin:channel;const dx0=x-R.x0,dx1=R.x1-x,dz0=z-R.z0,dz1=R.z1-z,mn=Math.min(R===channel?99:dx0,R===channel?99:dx1,dz0,dz1);if(mn===dz0)z=R.z0;else if(mn===dz1)z=R.z1;else if(mn===dx0)x=R.x0;else x=R.x1;return[x,2.3,z]};
 for(let bj=0;bj<cz;bj+=B)for(let bi=0;bi<cx;bi+=B){const P=[],N=[],U=[],C=[],I=[],map=new Map();
  const v=(i,j,snap)=>{const k=j*nx+i,key=snap?-k-1:k;let id=map.get(key);if(id!==undefined)return id;id=P.length/3;map.set(key,id);
   const l=i>0?k-1:k,r=i<nx-1?k+1:k,u=j>0?k-nx:k,d=j<nz-1?k+nx:k;n.set((h[l]-h[r])/((r-l)*S||1),1,(h[u]-h[d])/((d-u)/nx*S||1)).normalize();if(snap)n.set(0,1,0);
   if(snap)P.push(...bord(i,j));else P.push(X(i),h[k],Z(j));N.push(n.x,n.y,n.z);U.push(P[id*3],P[id*3+2]);if(snap)col.copy(VILLE);else teinte(k,i,j,n,col);C.push(col.r,col.g,col.b);return id};
  // au-dessus des portails : le point côté route est ramené à l'aplomb du portail, à la hauteur du massif
  const haut=(i,j,Y)=>{const x=X(i),z=Z(j),w=main.project(x,z),o=main.at(w.s,0,{}),d=w.s<(T0+T1)/2?T0-1.2-w.s:T1+1.2-w.s,id=P.length/3;P.push(x+o.tx*d,Y-1,z+o.tz*d);N.push(0,1,0);U.push(x,z);col.copy(VERT).lerp(BLANC,.5);C.push(col.r,col.g,col.b);return id};
  const tri=(a,b,c)=>{const q=[a,b,c],k=q.map(([i,j])=>j*nx+i),w=k.map(t=>W[t]),ws=w[0]+w[1]+w[2];
   if(ws&&q.some(([i,j],t)=>w[t]&&dansBassin(X(i),Z(j)))){if(ws===3)return;I.push(...q.map(([i,j],t)=>v(i,j,w[t]&&dansBassin(X(i),Z(j)))));return}
   if(ws===3&&k.every(t=>h[t]<-6.8))return;
   // bouche du tunnel : pas de rideau en travers
   const hi=k.some(t=>SD[t]===2),lo=k.some(t=>SD[t]!==2);if(hi&&lo&&k.some(t=>E[t]<4)){const Y=Math.max(...k.map(t=>SD[t]===2?h[t]:-99));I.push(...q.map(([i,j],n)=>SD[k[n]]===2?v(i,j):haut(i,j,Y)));return}
   I.push(v(...a),v(...b),v(...c))};
  for(let J=bj;J<Math.min(cz,bj+B);J++)for(let II=bi;II<Math.min(cx,bi+B);II++){const i=II*2,j=J*2;
   const cell=(i,j,d)=>{const a=[i,j],b=[i+d,j],c=[i,j+d],e=[i+d,j+d],ha=h[j*nx+i],hb=h[j*nx+i+d],hc=h[(j+d)*nx+i],he=h[(j+d)*nx+i+d];if(Math.abs(ha-he)<Math.abs(hb-hc)){tri(a,c,e);tri(a,e,b)}else{tri(a,c,b);tri(b,c,e)}};
   if(fin[J*cx+II]){cell(i,j,1);cell(i+1,j,1);cell(i,j+1,1);cell(i+1,j+1,1)}else cell(i,j,2)}
  if(!I.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);
  const me=new THREE.Mesh(g,M('terre'));me.name='sol';g.computeBoundingSphere();me.receiveShadow=true;me.castShadow=false;me.matrixAutoUpdate=false;scene.add(me);out.push(me)}
 return out}
