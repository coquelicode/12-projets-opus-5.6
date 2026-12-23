// LE TRACÉ. Unités : mètres. x = est, y = haut, z = sud. Niveau de la mer y = 0. Aucune dépendance (utilisable dans node).
import {clamp,lerp,smooth} from './math.js';
export const G_ACC=18;
// [x, y, z, demi-largeur, zone (à partir de ce point)]
const MAIN=[
 [-38,2.5,-215,9,'port'],[-38,2.5,-255,9],[-37,2.5,-305,9],[-20,2.5,-360,9],[-34,2.5,-408,9],[-80,2.5,-424,9],[-124,2.5,-402,8],[-160,2.5,-374,8],[-200,2.5,-371,7.5],
 [-236,3,-378,6.5,'ruelles'],[-254,5,-402,5],[-255,7,-428,4.6],[-240,10,-457,4.4],[-212,13,-478,4.4],[-205,16,-507,4.4],[-232,19.5,-541,4.4],[-275,23.5,-572,4.6],[-315,27,-588,5],[-341,28,-576,6],
 [-348,28,-552,6.5,'escaliers'],[-348,28,-540,6.5],[-348,4,-458,7],[-348,3,-440,7],
 [-348,3,-415,6.5,'sardine'],[-348,3,-396,4.6],[-348,3,-368,4],[-348,3.2,-306,7],
 [-352,4,-280,7.5,'corniche'],[-368,8,-235,8],[-392,12,-170,8],[-384,14,-100,8],[-412,14,-30,8],[-418,12,40,8],[-392,12,110,8],[-394,14,180,8],
 [-364,16,240,7.5,'calanques'],[-318,18,288,7.5],[-270,17,299,7.5],[-236,16,266,7],[-195,16,246,7],[-156,16,264,7],[-124,16,302,7.5],[-78,16,326,8],[-20,15,334,7.5],[30,14,328,7],
 [62,14,318,6.5,'tunnel'],[115,14,292,6.5],[170,15,248,6.5],[203,16,196,6.5],
 [216,18,152,7.5,'remontee'],[222,23,100,8],[212,29,42,8],[230,34,-12,9],[240,36,-46,11],
 [240,36,-60,12,'gare'],[240,62,-146,12],[240,62,-170,16],[240,62,-215,18],[240,62,-245,18]];
const SHORT={
 marche:[[-37.5,2.5,-290,7],[-42,2.5,-325,6.5],[-62,2.5,-357,6],[-98,2.5,-374,6],[-150,2.5,-377,6.5],[-185,2.5,-371,7]],
 ruelle:[[-255,7,-420,4.4],[-258,9,-440,3.6],[-263,14,-480,3.2],[-262,20,-525,3.2],[-272,23.2,-562,3.6],[-290,25,-579,4.4]],
 rampe:[[-318,18,288,7],[-285,17.3,302,6],[-255,16.5,313,4.6],[-227,16,316,4.2],[-165,16,318,6],[-128,16,320,6],[-78,16,326,7.5]]};

function pchip(xs,ys){const n=xs.length,d=[],m=[];for(let i=0;i<n-1;i++)d[i]=(ys[i+1]-ys[i])/(xs[i+1]-xs[i]);
 m[0]=d[0];m[n-1]=d[n-2];for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]);
 let k=0;return x=>{while(k>0&&x<xs[k])k--;while(k<n-2&&x>xs[k+1])k++;const h=xs[k+1]-xs[k],t=clamp((x-xs[k])/h,0,1),t2=t*t,t3=t2*t;
  return(2*t3-3*t2+1)*ys[k]+(t3-2*t2+t)*h*m[k]+(-2*t3+3*t2)*ys[k+1]+(t3-t2)*h*m[k+1]}}
export class Path{
 constructor(name,pts){this.name=name;this.feats=[];
  const P=pts,n=P.length,px=[],pz=[],ks=[];let L=0,lx,lz;
  const get=i=>i<0?[2*P[0][0]-P[1][0],0,2*P[0][2]-P[1][2]]:i>=n?[2*P[n-1][0]-P[n-2][0],0,2*P[n-1][2]-P[n-2][2]]:P[i];
  const cum=[];
  for(let i=0;i<n-1;i++){const a=get(i-1),b=get(i),c=get(i+1),d=get(i+2);
   const q=(u,v)=>Math.sqrt(Math.hypot(u[0]-v[0],u[2]-v[2]))||1e-3;const t0=0,t1=q(a,b),t2=t1+q(b,c),t3=t2+q(c,d);
   for(let j=0;j<60;j++){const t=lerp(t1,t2,j/60);const f=k=>{const A1=((t1-t)*a[k]+(t-t0)*b[k])/(t1-t0),A2=((t2-t)*b[k]+(t-t1)*c[k])/(t2-t1),A3=((t3-t)*c[k]+(t-t2)*d[k])/(t3-t2),
     B1=((t2-t)*A1+(t-t0)*A2)/(t2-t0),B2=((t3-t)*A2+(t-t1)*A3)/(t3-t1);return((t2-t)*B1+(t-t1)*B2)/(t2-t1)};
    const x=f(0),z=f(2);if(px.length)L+=Math.hypot(x-lx,z-lz);if(j===0)ks.push(L);px.push(x);pz.push(z);cum.push(L);lx=x;lz=z}}
  L+=Math.hypot(P[n-1][0]-lx,P[n-1][2]-lz);px.push(P[n-1][0]);pz.push(P[n-1][2]);cum.push(L);ks.push(L);
  this.length=L;const N=this.n=Math.floor(L)+1;this.knots=ks;this.pts=P;
  for(const k of['X','Y','Z','TX','TZ','HW','K'])this[k]=new Float32Array(N);
  const fy=pchip(ks,P.map(p=>p[1])),fw=pchip(ks,P.map(p=>p[3]));let j=0;
  for(let i=0;i<N;i++){while(j<cum.length-2&&cum[j+1]<i)j++;const t=clamp((i-cum[j])/((cum[j+1]-cum[j])||1),0,1);this.X[i]=lerp(px[j],px[j+1],t);this.Z[i]=lerp(pz[j],pz[j+1],t);this.Y[i]=fy(i);this.HW[i]=fw(i)}
  for(let i=0;i<N;i++){const a=Math.max(0,i-1),b=Math.min(N-1,i+1),dx=this.X[b]-this.X[a],dz=this.Z[b]-this.Z[a],l=Math.hypot(dx,dz)||1;this.TX[i]=dx/l;this.TZ[i]=dz/l}
  for(let i=0;i<N;i++){const a=Math.max(0,i-3),b=Math.min(N-1,i+3);this.K[i]=(this.TX[a]*this.TZ[b]-this.TZ[a]*this.TX[b])/Math.max(1,b-a)}
 }
 _i(A,s){s=clamp(s,0,this.n-1.001);const i=Math.floor(s);return lerp(A[i],A[i+1],s-i)}
 hw(s){return this._i(this.HW,s)}
 curv(s){return this._i(this.K,s)} // >0 = tourne à droite
 baseY(s){return this._i(this.Y,s)}
 // hauteur physique de la chaussée (avec tremplins et trous)
 height(s){let y=this.baseY(s);for(const f of this.feats){if(s>=f.s0&&s<f.s1)y+=f.h*Math.pow((s-f.s0)/(f.s1-f.s0),f.p||1.5);else if(f.land&&s>=f.s1&&s<f.land)return-3}return y}
 // repère à l'abscisse s et décalage latéral lat (>0 = à droite) : {x,y,z,tx,tz,rx,rz,yaw}
 at(s,lat=0,o={}){const tx=this._i(this.TX,s),tz=this._i(this.TZ,s),l=Math.hypot(tx,tz)||1;o.tx=tx/l;o.tz=tz/l;o.rx=-o.tz;o.rz=o.tx;
  o.x=this._i(this.X,s)+o.rx*lat;o.z=this._i(this.Z,s)+o.rz*lat;o.y=this.baseY(s);o.yaw=Math.atan2(-o.tx,-o.tz);return o}
 project(x,z,s0=0,s1=1e9,o={}){const X=this.X,Z=this.Z;let a=clamp(Math.floor(s0),0,this.n-1),b=clamp(Math.ceil(s1),0,this.n-1),bi=a,bd=1e18;
  for(let i=a;i<=b;i++){const dx=x-X[i],dz=z-Z[i],d=dx*dx+dz*dz;if(d<bd){bd=d;bi=i}}
  const t=(x-X[bi])*this.TX[bi]+(z-Z[bi])*this.TZ[bi];o.s=clamp(bi+clamp(t,-1,1),0,this.n-1.001);o.over=bi===0&&t<0?-t:bi===this.n-1&&t>0?t:0;
  o.lat=(x-X[bi])*-this.TZ[bi]+(z-Z[bi])*this.TX[bi];o.dist=Math.sqrt(bd);return o}
}
export const main=new Path('main',MAIN);
export const shorts=Object.entries(SHORT).map(([k,p])=>{const q=new Path(k,p),a=main.project(p[0][0],p[0][2]).s,e=p[p.length-1],b=main.project(e[0],e[2]).s;q.a=a;q.b=b;return q});
export const paths={main};for(const q of shorts)paths[q.name]=q;
// zones : {nom:{s0,s1}} en abscisse principale
export const zones={};{let cur;MAIN.forEach((p,i)=>{if(p[4]){if(cur)zones[cur].s1=main.knots[i];cur=p[4];zones[cur]={s0:main.knots[i],s1:main.length}}})}
export const zoneAt=s=>{for(const k in zones)if(s>=zones[k].s0&&s<zones[k].s1)return k;return'gare'};
const sAt=(p,x,z)=>p.project(x,z).s;
// tremplins. h = élévation ajoutée à la fin de la rampe ; land = fin du vide ; vy = vitesse verticale garantie
export const feats={
 escaliers:{s0:sAt(main,-348,-552),s1:sAt(main,-348,-541),h:1.1,vy:6.5},
 sardine:{s0:sAt(main,-348,-394),s1:sAt(main,-348,-366),h:5.5,land:sAt(main,-348,-312),vy:12.5},
 rampe:{s0:paths.rampe.project(-250,313).s,s1:paths.rampe.project(-226,316).s,h:4.5,land:paths.rampe.project(-166,318).s,vy:11.5}};
main.feats.push(feats.escaliers,feats.sardine);paths.rampe.feats.push(feats.rampe);
export const START_S=14, FINISH_S=sAt(main,240,-158);

// ---- EAU et TERRAIN (visuel seulement : la voiture n'utilise que les chemins) ----
export const basin={x0:-320,x1:-78,z0:-352,z1:-252};           // bassin du Vieux-Port
export const channel={x0:-420,x1:-318,z0:-362,z1:-316};         // la passe, bouchée par la sardine
export const inlet={x:-195,z:330,rx:28,rz:62};                 // calanque sautée par la rampe
export const HILL={x:0,z:0,h:108};                              // colline de la basilique
const coast=[[-384,-316]];{const o={};for(let s=zones.corniche.s0+6;s<zones.tunnel.s0-40;s+=6){const p=main.at(s,0,o);let lat=main.hw(s)+9;
  if(p.x>-275&&p.x<-118&&s>zones.calanques.s0){const t=(p.x+275)/157;const q=paths.rampe;const r=q.at(q.project(p.x,316).s,q.hw(q.project(p.x,316).s)+9,{});coast.push([p.x,r.z]);continue}
  coast.push([p.x+p.rx*lat,p.z+p.rz*lat])}}
coast.push([40,392],[120,440],[300,440],[1200,460],[1200,-1200],[-560,-1200],[-450,-640],[-410,-480],[-384,-362]);
export const coastline=coast;
const inside=(x,z)=>{let c=false;for(let i=0,j=coast.length-1;i<coast.length;j=i++){const a=coast[i],b=coast[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
const inR=(r,x,z)=>x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1;
export function isWater(x,z){if(inR(basin,x,z)||inR(channel,x,z))return true;const u=(x-inlet.x)/inlet.rx,v=(z-inlet.z)/inlet.rz;if(u*u+v*v<1)return true;return!inside(x,z)}
export function coastDist(x,z){let m=1e9;for(let i=0,j=coast.length-1;i<coast.length;j=i++){const a=coast[j],b=coast[i],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);m=Math.min(m,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t))}return m}
// chemin le plus proche d'un point quelconque : {path,s,lat,dist,edge} (edge = distance au bord de la chaussée, <0 dedans)
export function nearestRoad(x,z,o={}){o.edge=1e9;const t={};for(const k in paths){const p=paths[k];
  let bi=0,bd=1e18;for(let i=0;i<p.n;i+=6){const d=(x-p.X[i])**2+(z-p.Z[i])**2;if(d<bd){bd=d;bi=i}}p.project(x,z,bi-7,bi+7,t);
  const e=t.dist-p.hw(t.s);if(e<o.edge){o.edge=e;o.path=p;o.s=t.s;o.lat=t.lat;o.dist=t.dist}}return o}

// ---- LOCALISATION DE LA VOITURE : union des couloirs ----
export function makeLoc(){return{path:main,s:0,lat:0,hw:9,ground:0,main:0,tx:0,tz:-1,margin:0,_h:0,_p:{}}}
const T1={},T2={};
export function locate(L,x,z,reset){const cand=[];
 const hint=L.path===main?L.s:lerp(L.path.a,L.path.b,L.s/L.path.length),win=L.path===main?14:70;
 const m=reset?main.project(x,z,0,1e9,{}):main.project(x,z,hint-win,hint+win+12,{});cand.push([main,m.s,m.lat,main.hw(m.s)-Math.abs(m.lat)-m.over]);
 for(const q of shorts){if(hint<q.a-25||hint>q.b+25)continue;const r=q.project(x,z,0,1e9,{});if(r.over>0.5)continue;cand.push([q,r.s,r.lat,q.hw(r.s)-Math.abs(r.lat)])}
 let best=null;for(const c of cand){const mg=c[3]+(c[0]===L.path?.6:0);if(!best||mg>best.mg)best={c,mg}}
 const[p,s,lat,mg]=best.c;let h=p.height(s);
 if(cand.length>1){let w=0,hh=0;for(const c of cand)if(c[3]>0){const y=c[0].height(c[1]);if(y<-1)continue;w+=c[3];hh+=y*c[3]}if(w>0&&h>-1)h=hh/w}
 L.path=p;L.s=s;L.lat=lat;L.hw=p.hw(s);L.margin=mg;L.ground=h;L.main=p===main?s:lerp(p.a,p.b,s/p.length);const a=p.at(s,0,T1);L.tx=a.tx;L.tz=a.tz;return L}
