// PORT : petit atelier de géométrie. Tout est fusionné par matière et par lot : peu d'appels, beaucoup de détails.
import * as THREE from 'three';import {M} from '../lib/mat.js';import {decoMat,sableMat,cellUV} from './port_atlas.js';import {clamp} from '../core/math.js';import {nearestRoad} from '../core/track.js';
const cols=new Map(),_c=new THREE.Color();const lin=h=>{if(Array.isArray(h))return h;let c=cols.get(h);if(!c){_c.set(h);c=[_c.r,_c.g,_c.b];cols.set(h,c)}return c};
export const teinte=(h,k)=>{const c=lin(h);return Array.isArray(k)?[c[0]*k[0],c[1]*k[1],c[2]*k[2]]:[c[0]*k,c[1]*k,c[2]*k]};
export const melange=(a,b,t)=>{a=lin(a);b=lin(b);return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]};
const OMBRE={platre:1,pierre:1,pierreBlanche:1,tuile:1,bois:1,deco:1,boisPeint:1,metal:1};
const _m=new THREE.Matrix4(),_n3=new THREE.Matrix3(),_v=new THREE.Vector3(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_p=new THREE.Vector3(),_s=new THREE.Vector3();
const gc={};const geo=(k,f)=>gc[k]||(gc[k]=f());
export class Kit{
 constructor(scene,name){this.scene=scene;this.name=name;this.B=new Map();this.lot='a';this.an=null;this.meshes=[]}
 buf(mat){const k=mat+'|'+this.lot;let b=this.B.get(k);if(!b){b={mat,lot:this.lot,p:[],n:[],u:[],c:[],i:[],a:mat==='deco'?[]:null};this.B.set(k,b)}return b}
 // quadrilatère p0..p3 (antihoraire vu de face). cell : case de la planche (matière deco) ; w : poids de tissu par sommet ; k : assombrissement par sommet
 q(mat,p0,p1,p2,p3,col,{cell,w,k,uv,n}={}){const b=this.buf(mat),o=b.p.length/3,c=lin(col??0xffffff);let nx,ny,nz;if(n){[nx,ny,nz]=n}else{const ax=p2[0]-p0[0],ay=p2[1]-p0[1],az=p2[2]-p0[2],bx=p3[0]-p1[0],by=p3[1]-p1[1],bz=p3[2]-p1[2];nx=ay*bz-az*by;ny=az*bx-ax*bz;nz=ax*by-ay*bx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l}
  let U=uv;if(mat==='deco'&&!uv){const r=cellUV(cell||'BLANC');if(cell)U=[r[0],r[1],r[2],r[1],r[2],r[3],r[0],r[3]];else{const x=(r[0]+r[2])/2,y=(r[1]+r[3])/2;U=[x,y,x,y,x,y,x,y]}}
  const P=[p0,p1,p2,p3],h=Math.abs(ny)>.72,l=Math.hypot(nx,nz)||1;for(let i=0;i<4;i++){const v=P[i],f=k?k[i]:1;b.p.push(v[0],v[1],v[2]);b.n.push(nx,ny,nz);b.c.push(c[0]*f,c[1]*f,c[2]*f);if(U)b.u.push(U[i*2],U[i*2+1]);else if(h)b.u.push(v[0],v[2]);else b.u.push((v[0]*nz-v[2]*nx)/l,v[1]);
   if(b.a){if(w)b.a.push(0,0,w[i],2);else if(this.an)b.a.push(this.an[0],this.an[1],this.an[2],this.an[3]);else b.a.push(0,0,0,0)}}
  b.i.push(o,o+1,o+2,o,o+2,o+3);return this}
 tri(mat,p0,p1,p2,col,opt){const b=this.buf(mat);this.q(mat,p0,p1,p2,p2,col,{...opt,n:opt?.n||norm(p0,p1,p2)});b.i.length-=3;return this}
 // --- repère de façade F : F(u,v,d) → point ; u à droite, v en haut, d vers la rue
 fr(F,mat,u0,u1,v0,v1,d,col,o={}){let k=o.k;if(F.ao&&!k&&mat!=='deco'){const a=F.ao(v0),b=F.ao(v1);k=[a,a,b,b]}return this.q(mat,F(u0,v0,d),F(u1,v0,d),F(u1,v1,d),F(u0,v1,d),col,{...o,k,n:F.n})}
 // boîte de façade ; faces parmi f(ront) l r t(op) b(ottom) k(derrière)
 fb(F,mat,u0,u1,v0,v1,d0,d1,col,faces='flrtb',o={}){const a=F(u0,v0,d1),b=F(u1,v0,d1),c=F(u1,v1,d1),d=F(u0,v1,d1),e=F(u0,v0,d0),f=F(u1,v0,d0),g=F(u1,v1,d0),h=F(u0,v1,d0);
  for(const x of faces){if(x==='f')this.q(mat,a,b,c,d,col,o);else if(x==='l')this.q(mat,e,a,d,h,col,o);else if(x==='r')this.q(mat,b,f,g,c,col,o);else if(x==='t')this.q(mat,d,c,g,h,col,o);else if(x==='b')this.q(mat,e,f,b,a,col,{...o,k:[.6,.6,.6,.6]});else this.q(mat,f,e,h,g,col,o)}return this}
 // géométrie three quelconque
 add(g,mat,m,col=0xffffff,{ao=0,aoH=2.5,cell,uvm}={}){const P=g.attributes.position,N=g.attributes.normal,b=this.buf(mat),o=b.p.length/3,c=lin(col);_n3.getNormalMatrix(m);const r=mat==='deco'?cellUV(cell||'BLANC'):null,U=g.attributes.uv;const y0=m.elements[13];
  for(let i=0;i<P.count;i++){_v.fromBufferAttribute(P,i).applyMatrix4(m);const x=_v.x,y=_v.y,z=_v.z;b.p.push(x,y,z);_v.fromBufferAttribute(N,i).applyMatrix3(_n3).normalize();const nx=_v.x,ny=_v.y,nz=_v.z;b.n.push(nx,ny,nz);const f=ao?1-ao*clamp(1-(y-y0)/aoH,0,1):1;b.c.push(c[0]*f,c[1]*f,c[2]*f);
   if(r){if(cell)b.u.push(r[0]+(r[2]-r[0])*U.getX(i),r[1]+(r[3]-r[1])*U.getY(i));else b.u.push((r[0]+r[2])/2,(r[1]+r[3])/2)}else if(Math.abs(ny)>.72)b.u.push(x,z);else if(uvm&&U)b.u.push(U.getX(i)*uvm[0],y);else{const l=Math.hypot(nx,nz)||1;b.u.push((x*nz-z*nx)/l,y)}
   if(b.a){if(this.an)b.a.push(this.an[0],this.an[1],this.an[2],this.an[3]);else b.a.push(0,0,0,0)}}
  const I=g.index,n=I?I.count:P.count;for(let i=0;i<n;i++)b.i.push(o+(I?I.getX(i):i));return this}
 mtx(x,y,z,ry=0,sx=1,sy=1,sz=1,rx=0,rz=0){return _m.compose(_p.set(x,y,z),_q.setFromEuler(_e.set(rx,ry,rz,'YXZ')),_s.set(sx,sy,sz))}
 box(mat,x,y,z,sx,sy,sz,ry=0,col,o={}){return this.add(geo('b',()=>new THREE.BoxGeometry(1,1,1).translate(0,.5,0)),mat,this.mtx(x,y,z,ry,sx,sy,sz,o.rx||0,o.rz||0),col,o)}
 cyl(mat,x,y,z,r0,r1,h,seg=8,col,o={}){const op=o.open?1:0;return this.add(geo('c'+seg+'_'+(r1/r0).toFixed(3)+op,()=>new THREE.CylinderGeometry(r1/r0,1,1,seg,1,!!op).translate(0,.5,0)),mat,this.mtx(x,y,z,o.ry||0,r0,h,r0,o.rx||0,o.rz||0),col,mat==='deco'?o:{...o,uvm:[Math.round(6.283*r0),h]})}
 sph(mat,x,y,z,rx,ry=rx,rz=rx,seg=8,col,o={}){return this.add(geo('s'+seg,()=>new THREE.SphereGeometry(1,seg,Math.ceil(seg*.6))),mat,this.mtx(x,y,z,o.ry||0,rx,ry,rz),col,o)}
 // tige entre deux points (4 faces)
 tige(mat,a,b,r0,r1,col,o={}){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],L=Math.hypot(dx,dy,dz)||1;let ux=dz/L,uy=0,uz=-dx/L,l=Math.hypot(ux,uz);if(l<.05){ux=1;uz=0;l=1}ux/=l;uz/=l;const vx=(dy*uz-dz*uy)/L,vy=(dz*ux-dx*uz)/L,vz=(dx*uy-dy*ux)/L;const P=(c,r,k)=>{const s=k===0?[1,1]:k===1?[-1,1]:k===2?[-1,-1]:[1,-1];return[c[0]+(ux*s[0]+vx*s[1])*r*.7,c[1]+(uy*s[0]+vy*s[1])*r*.7,c[2]+(uz*s[0]+vz*s[1])*r*.7]};
  for(let k=0;k<4;k++)this.q(mat,P(a,r0,(k+1)%4),P(a,r0,k),P(b,r1,k),P(b,r1,(k+1)%4),col,o);return this}
 // fil fin (ruban), avec flèche f au milieu
 fil(a,b,f=0,e=.025,col=0x2b3038,n=f?6:1){let p=a;for(let i=1;i<=n;i++){const t=i/n,q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-f*4*t*(1-t),a[2]+(b[2]-a[2])*t];this.q('deco',[p[0],p[1]-e,p[2]],[q[0],q[1]-e,q[2]],[q[0],q[1]+e,q[2]],[p[0],p[1]+e,p[2]],col);p=q}return this}
 // touffe de feuillage en cartes, normales tournées vers l'extérieur
 touffe(x,y,z,rx,ry,rz,n,t,cell,R,cols=[0xffffff]){const K=this.clip,cl=K?p=>{const e=(p[0]-K[0])*K[2]+(p[2]-K[1])*K[3]-K[4];return e>0?[p[0]-K[2]*e,p[1],p[2]-K[3]*e]:p}:p=>p;for(let i=0;i<n;i++){const a=i*2.39996+R()*.5,h=1-2*(i+.5)/n,r=Math.sqrt(1-h*h),nx=Math.cos(a)*r,ny=h,nz=Math.sin(a)*r;const e=.72+R()*.3,cx=x+nx*rx*e,cy=y+ny*ry*e,cz=z+nz*rz*e;let ux=-nz,uz=nx,l=Math.hypot(ux,uz)||1;ux/=l;uz/=l;const ro=R()*6.28,c=Math.cos(ro),s=Math.sin(ro);const vx=ny*uz,vy=nz*ux-nx*uz,vz=-ny*ux;const s2=t*(.75+R()*.5);const U=[(ux*c+vx*s)*s2,vy*s*s2,(uz*c+vz*s)*s2],V=[(-ux*s+vx*c)*s2,vy*c*s2,(-uz*s+vz*c)*s2];
   const k=.62+.38*clamp((h+1)*.6,0,1);const nn=[nx*.8,ny*.6+.45,nz*.8],L=Math.hypot(...nn);const col=teinte(cols[Math.floor(R()*cols.length)],k*(.85+R()*.3));
   this.q('deco',cl([cx-U[0]-V[0],cy-U[1]-V[1],cz-U[2]-V[2]]),cl([cx+U[0]-V[0],cy+U[1]-V[1],cz+U[2]-V[2]]),cl([cx+U[0]+V[0],cy+U[1]+V[1],cz+U[2]+V[2]]),cl([cx-U[0]+V[0],cy-U[1]+V[1],cz-U[2]+V[2]]),col,{cell,n:[nn[0]/L,nn[1]/L,nn[2]/L]})}return this}
 pot(x,y,z,r,h,R,cell='VERT',c=0xc9693f){this.cyl('deco',x,y,z,r*.7,r,h,7,c,{ao:.35,aoH:h});this.touffe(x,y+h+r*.8,z,r*1.15,r*1.2,r*1.15,9,r*.85,cell,R);return this}
 // plancher horizontal rectangulaire
 sol(mat,x0,z0,x1,z1,y,col,o={}){return this.q(mat,[x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],col,o)}
 flush(){for(const b of this.B.values()){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));if(b.a)g.setAttribute('aA',new THREE.Float32BufferAttribute(b.a,4));const nv=b.p.length/3;g.setIndex(new THREE.BufferAttribute(nv>65535?new Uint32Array(b.i):new Uint16Array(b.i),1));g.computeBoundingSphere();
   const m=new THREE.Mesh(g,b.mat==='deco'?decoMat():b.mat==='sable'?sableMat():M(b.mat));m.castShadow=!!OMBRE[b.mat]&&!/^x/.test(b.lot);m.receiveShadow=true;m.name=this.name+':'+b.lot+':'+b.mat;m.matrixAutoUpdate=false;this.scene.add(m);this.meshes.push(m)}this.B.clear();return this.meshes}
}
const norm=(a,b,c)=>{const x1=b[0]-a[0],y1=b[1]-a[1],z1=b[2]-a[2],x2=c[0]-a[0],y2=c[1]-a[1],z2=c[2]-a[2];const x=y1*z2-z1*y2,y=z1*x2-x1*z2,z=x1*y2-y1*x2,l=Math.hypot(x,y,z)||1;return[x/l,y/l,z/l]};
// repère de façade de A vers B (B à droite quand on regarde le mur), hauteur y0
export function repere(ax,az,bx,bz,y0){const w=Math.hypot(bx-ax,bz-az)||1,rx=(bx-ax)/w,rz=(bz-az)/w,nx=-rz,nz=rx;const F=(u,v,d=0)=>[ax+rx*u+nx*d,y0+v,az+rz*u+nz*d];F.w=w;F.n=[nx,0,nz];F.r=[rx,0,rz];F.y=y0;return F}
// repère quelconque centré : l = avant (yaw), r = droite
export function local(x,y,z,yaw){const fx=-Math.sin(yaw),fz=-Math.cos(yaw),rx=-fz,rz=fx;return(l,h,r)=>[x+fx*l+rx*r,y+h,z+fz*l+rz*r]}
export const bord=(()=>{const o={};return(x,z)=>nearestRoad(x,z,o).edge})();
// bande de sol le long d'un chemin (UV : lat, s en mètres). prof=[[lat|f(hw),dy,teinte]…]
export function bande(k,path,s0,s1,mat,prof,{pas=2,lift=.02,si,haut}={}){s0=Math.max(0,s0);s1=Math.min(path.length-1.01,s1);const n=Math.max(1,Math.ceil((s1-s0)/pas)),A={};let P=null;for(let i=0;i<=n;i++){const s=s0+(s1-s0)*i/n,q=path.at(s,0,A),hw=path.hw(s),y=path.height(Math.min(s,s1-.02))+lift;const L=prof.map(p=>{const l=typeof p[0]==='function'?p[0](hw,s):p[0];const X=q.x+q.rx*l,Z=q.z+q.rz*l;return[X,(haut?haut(X,Z,s,l)+lift:y)+p[1],Z,l,s]});
  if(P)for(let j=0;j<L.length-1;j++){const a=P[j],b=P[j+1],c=L[j+1],d=L[j];if(si&&!si((a[0]+c[0])/2,(a[2]+c[2])/2,s))continue;k.q(mat,a,b,c,d,prof[j][2]??0xffffff,{uv:mat==='deco'?undefined:[a[3],a[4],b[3],b[4],c[3],c[4],d[3],d[4]],n:Math.abs(a[1]-b[1])>.05?undefined:nrm(a,b,d)})}P=L}}
const nrm=(a,b,d)=>{const n=norm(a,b,d);return n[1]<0?[-n[0],-n[1],-n[2]]:n};
