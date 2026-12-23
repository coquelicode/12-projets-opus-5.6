// VILLE — outils de formes : murs percés d'arcs, tubes à rayon variable, repères tournés, statues.
import * as THREE from 'three';import {Batch,mat4} from '../lib/batch.js';import {MV,miennes} from './ville_mat.js';
export {mat4};
const SANS=new Set(['ville_lampe','ville_cadran','ville_vitre','terre','dalle','boisPeint']);
// Lot unique (pas de découpe en cellules) avec prise en charge des matières ville_*
export class Lot extends Batch{constructor(p,o={}){super(p,o);this.alias=o.alias||{}}_b(m){return super._b(this.alias[m]||m,1,1)}
 fin(){const l=this.flush();for(const k of l){const n=k.name.split(':')[1];if(miennes[n])k.material=this.or&&n==='ville_or'?this.or:MV[miennes[n]];if(SANS.has(n))k.castShadow=false}return l}}
const G0={};const g0=(k,f)=>G0[k]||(G0[k]=f());
// repère local posé dans un lot
export class Rep{constructor(b,m){this.b=b;this.m=m||new THREE.Matrix4()}
 sous(x,y,z,ry=0,s=1){return new Rep(this.b,this.m.clone().multiply(mat4(x,y,z,ry,s,s,s)))}
 add(g,mat,m,c=0xffffff,o={}){this.b.add(g,mat,m?this.m.clone().multiply(m):this.m.clone(),c,o);return this}
 box(mat,x,y,z,sx,sy,sz,ry=0,c=0xffffff,o={}){return this.add(g0('b',()=>new THREE.BoxGeometry(1,1,1).translate(0,.5,0)),mat,mat4(x,y,z,ry,sx,sy,sz,o.rx||0,o.rz||0),c,o)}
 cyl(mat,x,y,z,r0,r1,h,n=12,c=0xffffff,o={}){return this.add(g0('c'+n+'_'+(r1/r0).toFixed(3)+(o.ouvert?'o':''),()=>new THREE.CylinderGeometry(r1/r0,1,1,n,1,!!o.ouvert).translate(0,.5,0)),mat,mat4(x,y,z,o.ry||0,r0,h,r0,o.rx||0,o.rz||0),c,o)}
 sph(mat,x,y,z,rx,ry=rx,rz=rx,n=12,c=0xffffff,o={}){return this.add(g0('s'+n,()=>new THREE.SphereGeometry(1,n,Math.ceil(n*.6))),mat,mat4(x,y,z,o.ry||0,rx,ry,rz,o.rx||0,o.rz||0),c,o)}
 // demi-sphère (coupole)
 dome(mat,x,y,z,r,h,n=20,c=0xffffff,o={}){return this.add(g0('d'+n,()=>new THREE.SphereGeometry(1,n,Math.ceil(n*.4),0,Math.PI*2,0,Math.PI/2)),mat,mat4(x,y,z,0,r,h,r),c,o)}
 // toit à deux pans, faîtage selon x local ; base sx × sz
 toit(mat,x,y,z,sx,sy,sz,ry=0,c=0xffffff,o={}){return this.add(g0('t',()=>{const s=new THREE.Shape([new THREE.Vector2(-.5,0),new THREE.Vector2(.5,0),new THREE.Vector2(0,1)]);return new THREE.ExtrudeGeometry(s,{depth:1,bevelEnabled:false}).translate(0,0,-.5).rotateY(Math.PI/2)}),mat,mat4(x,y,z,ry,sx,sy,sz),c,o)}}
// mur centré en x, posé à y=0, face avant à z=+ep/2, percé : ouv=[{x,y,w,h}] (h = hauteur des piédroits, arc plein cintre au-dessus ; rond:true = oculus)
export function mur(W,H,ep,ouv=[],seg=10,couronne=null){const s=new THREE.Shape();s.moveTo(-W/2,0);
 for(const o of ouv.filter(o=>!o.y&&!o.rond).sort((a,b)=>a.x-b.x)){s.lineTo(o.x-o.w/2,0);s.lineTo(o.x-o.w/2,o.h);s.absarc(o.x,o.h,o.w/2,Math.PI,0,true);s.lineTo(o.x+o.w/2,0)}
 s.lineTo(W/2,0);if(couronne)couronne(s,W,H);else{s.lineTo(W/2,H);s.lineTo(-W/2,H)}s.closePath();
 for(const o of ouv.filter(o=>o.y||o.rond)){const p=new THREE.Path();if(o.rond)p.absarc(o.x,o.y,o.w/2,0,Math.PI*2,false);else{p.moveTo(o.x-o.w/2,o.y);p.lineTo(o.x-o.w/2,o.y+o.h);p.absarc(o.x,o.y+o.h,o.w/2,Math.PI,0,true);p.lineTo(o.x+o.w/2,o.y);p.closePath()}s.holes.push(p)}
 return new THREE.ExtrudeGeometry(s,{depth:ep,bevelEnabled:false,curveSegments:seg}).translate(0,0,-ep/2)}
// archivolte : anneau (r0..r1) d'un angle a0 à a1, épaisseur ep
export function arc(r0,r1,ep,a0=0,a1=Math.PI,seg=16){const s=new THREE.Shape();s.absarc(0,0,r1,a0,a1,false);s.absarc(0,0,r0,a1,a0,true);s.closePath();return new THREE.ExtrudeGeometry(s,{depth:ep,bevelEnabled:false,curveSegments:seg}).translate(0,0,-ep/2)}
export function plaque(pts,ep){return new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p=>new THREE.Vector2(...p))),{depth:ep,bevelEnabled:false}).translate(0,0,-ep/2)}
// tube à rayon variable le long de points [x,y,z,r,(aplatissement)] ; lisse
export function tube(P,n=10,seg=8,o={}){const c=new THREE.CatmullRomCurve3(P.map(p=>new THREE.Vector3(p[0],p[1],p[2])),false,'centripetal'),fr=c.computeFrenetFrames(n,false),p=[],idx=[];const v=new THREE.Vector3(),m=P.length-1;
 for(let i=0;i<=n;i++){const t=i/n;c.getPoint(t,v);const k=Math.min(m-1,Math.floor(t*m)),f=t*m-k,r=P[k][3]+(P[k+1][3]-P[k][3])*(f*f*(3-2*f)),pl=(P[k][4]??1)+((P[k+1][4]??1)-(P[k][4]??1))*f,N=fr.normals[i],B=fr.binormals[i];
  for(let j=0;j<seg;j++){const a=j/seg*Math.PI*2,x=Math.cos(a)*r,y=Math.sin(a)*r*pl;p.push(v.x+N.x*x+B.x*y,v.y+N.y*x+B.y*y,v.z+N.z*x+B.z*y);if(i<n){const A=i*seg+j,D=i*seg+(j+1)%seg;idx.push(A,D,A+seg,D,D+seg,A+seg)}}}
 const a=p.length/3;c.getPoint(0,v);p.push(v.x,v.y,v.z);c.getPoint(1,v);p.push(v.x,v.y,v.z);for(let j=0;j<seg;j++){idx.push(a,(j+1)%seg,j,a+1,n*seg+j,n*seg+(j+1)%seg)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g}
// tour de potier avec plis : prof=[[r,y],…], plis : amplitude, nombre
export function tour(prof,seg=20,pli=0,np=9,ex=1){const p=[],idx=[],n=prof.length;for(let i=0;i<n;i++){const[r,y]=prof[i],k=pli*(1-i/(n-1));for(let j=0;j<seg;j++){const a=j/seg*Math.PI*2,q=r*(1+k*Math.cos(a*np+i*.35));p.push(Math.sin(a)*q,y,Math.cos(a)*q*ex);if(i<n-1){const A=i*seg+j,D=i*seg+(j+1)%seg;idx.push(A,D,A+seg,D,D+seg,A+seg)}}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g}
export function etoile(n,r0,r1,ep){const s=[];for(let i=0;i<n*2;i++){const a=i/(n*2)*Math.PI*2+Math.PI/2,r=i%2?r0:r1;s.push([Math.cos(a)*r,Math.sin(a)*r])}return plaque(s,ep)}

// ---- STATUES (inventées). R : repère local, +z = devant ; h = hauteur totale ----
// La Dame au navire : grande figure drapée qui lève un petit voilier vers le ciel, auréole de rayons.
export function dameAuNavire(R,mat,h,fin=true){const k=h/18,S=R.sous(0,0,0,0,k),n=fin?26:16;
 S.add(tour([[3.3,0],[3.15,.5],[2.6,2.4],[2.15,4.6],[1.75,6.6],[1.5,7.8],[1.72,8.9],[1.62,9.7],[.8,10.35],[.62,10.7]],n,.11,8,.82),mat);
 S.add(tour([[3.7,.1],[3.0,3],[2.5,6],[2.35,8.4],[2.0,9.9],[.9,10.6]],n,.09,6,.62),mat,mat4(0,.1,-.75));                    // manteau
 S.sph(mat,0,11.5,.08,.82,1.02,.86,fin?14:10);S.sph(mat,0,11.75,-.32,1.0,1.12,.9,fin?12:8);                       // tête, voile
 S.cyl(mat,0,12.35,-.05,.82,.95,.42,10);if(fin)for(let i=0;i<7;i++){const a=i/7*6.283;S.cyl(mat,Math.sin(a)*.86,12.7,Math.cos(a)*.86-.05,.14,.03,.55,5)}
 for(const s of[-1,1]){S.add(tube([[s*1.2,9.5,0,.66],[s*2.6,10.7,.2,.56],[s*3.5,12.7,.3,.42],[s*3.15,14.7,.3,.3]],fin?9:5,fin?8:6),mat);S.add(tube([[s*2.2,10.6,-.1,.55],[s*3.7,9.6,-.35,.62],[s*4.3,7.0,-.6,.2]],6,6),mat)} // bras levés, manches
 const N=S.sous(0,14.75,.3,0,1.5);N.add(tube([[-2.5,.95,0,.12],[-1.7,.45,0,.62,.8],[0,.3,0,.85,.75],[1.6,.5,0,.6,.7],[2.8,1.2,0,.08]],10,8),mat);                // coque
 N.cyl(mat,.1,.6,0,.1,.06,3.6,6);N.add(plaque([[.3,1.0],[2.2,1.15],[1.2,2.6],[.3,3.9]],.3),mat);N.add(plaque([[-.1,1.0],[-2.0,1.2],[-1.2,2.7],[-.1,4.1]],.3),mat);N.add(plaque([[-1.6,1.0],[1.7,1.0],[1.2,2.3],[0,3.3],[-1.2,2.3]],.2),mat,mat4(0,.1,0,Math.PI/2,.55,1,1));
 if(fin){for(let i=0;i<13;i++){const a=-1.95+i*.325;S.add(plaque([[-.12,1.55],[.12,1.55],[0,i%2?2.1:2.5]],.12),mat,new THREE.Matrix4().makeTranslation(0,11.7,-.75).multiply(new THREE.Matrix4().makeRotationZ(a)))}S.add(arc(1.42,1.62,.14,0,6.283,20),mat,mat4(0,11.7,-.75))}
 else S.add(arc(1.4,2.3,.14,0,6.283,12),mat,mat4(0,11.7,-.75))}
// grand lion couché, longueur ~ 5.6
export function lion(R,mat,c){const a=(P,n,s)=>R.add(tube(P,n,s),mat,null,c);
 a([[0,1.25,-2.3,.75],[0,1.35,-1.4,1.12],[0,1.5,.1,1.0],[0,1.9,1.1,1.05],[0,2.2,1.6,.7]],10,12);
 for(const s of[-1,1]){R.sph(mat,s*.85,.95,-1.7,.62,.95,1.05,12,c);a([[s*.95,.35,-1.9,.36],[s*1.15,.3,-1.0,.34],[s*1.12,.27,-.3,.32]],5,8);a([[s*.72,1.5,1.1,.55],[s*.82,.6,1.5,.42],[s*.82,.32,2.3,.34],[s*.8,.3,3.0,.38]],7,8);for(let i=-1;i<2;i++)R.sph(mat,s*.8+i*.2,.24,3.3,.15,.2,.24,6,c)}
 const T=R.sous(0,3.15,1.75);T.sph(mat,0,0,.25,.78,.8,.85,14,c);T.sph(mat,0,-.22,.95,.46,.38,.5,10,c);T.sph(mat,0,-.02,1.36,.2,.14,.14,8,0x9a8d78);T.box(mat,0,-.62,.9,.5,.16,.62,0,c);
 for(const s of[-1,1]){T.sph(mat,s*.3,.2,.92,.13,.1,.1,6,0x75695a);T.sph(mat,s*.33,.36,.86,.24,.1,.16,6,c);T.sph(mat,s*.62,.72,.1,.24,.26,.14,8,c)}
 for(let r=0;r<3;r++)for(let i=0;i<11-r;i++){const q=i/(11-r)*Math.PI*2+r*.24,R1=1.02+r*.2;T.add(tube([[Math.cos(q)*R1*.7,Math.sin(q)*R1*.7,.35-r*.42,.36],[Math.cos(q)*R1*1.08,Math.sin(q)*R1*1.05-.1,.08-r*.5,.31],[Math.cos(q+.18)*R1*1.38,Math.sin(q+.18)*R1*1.3-.28,-.3-r*.55,.05]],3,4),mat,null,c)}
 a([[0,1.1,-2.8,.2],[.9,.5,-3.1,.16],[1.5,.4,-2.2,.14],[1.55,.75,-1.5,.14]],7,6);R.sph(mat,1.55,.95,-1.35,.26,.34,.26,8,c)}
// sirène qui souffle dans une conque, assise sur une vague ; hauteur ~ 5
export function sirene(R,mat,c,s=1){const a=(P,n,g)=>R.add(tube(P.map(p=>[p[0]*s,...p.slice(1)]),n,g),mat,null,c);
 for(let i=0;i<5;i++){const q=i/5*6.283;R.add(tube([[Math.cos(q)*1.9,.0,Math.sin(q)*1.5,.7],[Math.cos(q+.5)*1.7,.8,Math.sin(q+.5)*1.35,.55],[Math.cos(q+1.0)*1.2,1.15,Math.sin(q+1.)*1.0,.32],[Math.cos(q+1.25)*1.4,.95,Math.sin(q+1.25)*1.15,.1]],6,7),mat,null,c)}
 a([[0,3.6,0,.44],[0,2.9,0,.5],[0,2.2,.1,.66],[.35,1.55,.5,.66],[1.2,1.15,.55,.52],[1.95,1.4,.1,.38],[2.2,2.2,-.4,.26],[1.9,3.0,-.6,.15]],18,10);
 R.add(plaque([[0,0],[.95,.85],[.55,1.15],[0,.65],[-.55,1.15],[-.95,.85]],.14),mat,mat4(1.88*s,2.95,-.6,.4,1.1,1.1,1.1),c);
 R.sph(mat,0,3.75,.02,.66,.4,.4,10,c);R.sph(mat,0,3.42,.3,.44,.3,.22,8,c);R.cyl(mat,0,4.0,.02,.17,.16,.4,7,c);R.sph(mat,0,4.62,.06,.32,.4,.35,10,c);
 a([[0,4.95,-.05,.3],[-.15,4.6,-.42,.4],[-.5,3.9,-.62,.36],[-.75,3.1,-.6,.26],[-1.15,2.6,-.7,.07]],8,7);
 a([[.58,3.85,.02,.2],[1.05,3.95,.45,.17],[.8,4.5,.85,.13],[.3,4.58,.8,.12]],7,6);a([[-.58,3.85,.02,.2],[-1.15,3.4,.1,.16],[-1.25,2.7,.4,.14],[-.9,2.25,.75,.13]],7,6);
 a([[.12,4.55,.5,.07],[.35,4.65,.95,.16],[.8,5.05,1.3,.34],[1.1,5.4,1.35,.42]],6,8)}
// groupe de grands poissons qui jaillissent ; hauteur ~ 5
export function poissons(R,mat,c){const F=(x,z,ry,k,rx)=>{const S=new Rep(R.b,R.m.clone().multiply(mat4(x,0,z,ry,k,k,k,0,rx||0)));S.add(tube([[-1.6,3.9,0,.1],[-1.35,3.2,0,.2,1.4],[-.6,1.8,0,.55,.8],[.35,1.3,0,.82,.72],[1.35,1.9,0,.85,.7],[2.0,2.9,0,.62,.72],[2.25,3.6,0,.22,.8]],16,10),mat,null,c);
  S.add(plaque([[0,0],[-1.05,1.0],[-.2,.7],[.35,1.35],[.45,.3]],.16),mat,mat4(-1.65,3.8,0,0,1,1,1,0,.35),c);S.add(plaque([[0,0],[1.5,.2],[1.15,-.75],[.2,-.6]],.12),mat,mat4(.1,.75,0,0),c);
  for(const s of[-1,1]){S.sph(mat,1.95,3.0,s*.42,.16,.16,.08,8,0x6f6759);S.add(plaque([[0,0],[-.9,-.5],[-.75,.25]],.08),mat,mat4(1.5,2.0,s*.6,s*.5),c)}};
 F(0,.5,.3,1.12);F(.3,-.75,2.6,.95,.1);for(let i=0;i<7;i++){const q=i/7*6.283;R.add(tube([[Math.cos(q)*1.9,0,Math.sin(q)*1.7,.65],[Math.cos(q+.4)*1.6,.85,Math.sin(q+.4)*1.4,.5],[Math.cos(q+.9)*1.0,1.35,Math.sin(q+.9)*.9,.22],[Math.cos(q+1.3)*1.3,1.15,Math.sin(q+1.3)*1.1,.05]],6,6),mat,null,c)}}
// figure ailée (couronnement), hauteur ~ 6
export function ailee(R,mat,c=0xffffff){R.add(tour([[1.25,0],[1.1,.5],[.78,1.9],[.55,2.9],[.68,3.5],[.62,3.9],[.25,4.2]],18,.12,7,.8),mat,null,c);R.sph(mat,0,4.6,.05,.3,.4,.34,10,c);
 for(const s of[-1,1]){R.add(plaque([[0,0],[1.0,1.3],[2.4,2.5],[3.4,2.9],[3.0,1.9],[3.1,1.2],[2.3,.7],[2.2,.05],[1.3,-.1],[1.0,-.7],[.3,-.6]].map(p=>[p[0]*s,p[1]]),.16),mat,mat4(s*.25,3.4,-.4,-s*.25),c)}
 R.add(tube([[.5,3.75,0,.17],[.95,4.5,.3,.13],[.85,5.5,.4,.1]],5,6),mat,null,c);R.add(etoile(8,.28,.75,.14),mat,mat4(.85,6.0,.4),c);R.add(tube([[-.5,3.75,0,.17],[-1.0,3.0,.3,.14],[-.8,2.5,.8,.11]],5,6),mat,null,c)}
// lampadaire monumental à n globes
export function lampadaire(R,H=6,n=3){R.cyl('metal',0,0,0,.34,.24,.5,8,0x2f4a42);R.cyl('metal',0,.5,0,.15,.09,H-.5,8,0x2f4a42);R.sph('ville_or',0,H*.45,0,.17,.12,.17,8);R.sph('ville_lampe',0,H+.25,0,.32,.36,.32,8);
 for(let i=0;i<n-1;i++){const a=i/(n-1)*6.283;R.add(tube([[0,H-1.1,0,.06],[Math.cos(a)*.5,H-1.25,Math.sin(a)*.5,.05],[Math.cos(a)*.85,H-.75,Math.sin(a)*.85,.05]],4,5),'metal',null,0x2f4a42);R.sph('ville_lampe',Math.cos(a)*.85,H-.45,Math.sin(a)*.85,.26,.3,.26,7)}}
// balustrade droite de a à b (points [x,y,z] locaux), hauteur 1
export function balustrade(R,mat,a,b,c=0xffffff,pas=.62){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],L=Math.hypot(dx,dz),ry=Math.atan2(-dz,dx),rz=Math.atan2(dy,L),l=Math.hypot(L,dy),mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,mz=(a[2]+b[2])/2;
 R.box(mat,mx,my,mz,l,.2,.42,ry,c,{rz});R.box(mat,mx,my+.86,mz,l,.17,.46,ry,c,{rz});const n=Math.max(1,Math.round(L/pas));for(let i=0;i<n;i++){const t=(i+.5)/n;R.cyl(mat,a[0]+dx*t,a[1]+dy*t+.18,a[2]+dz*t,.13,.075,.7,6,c)}}
