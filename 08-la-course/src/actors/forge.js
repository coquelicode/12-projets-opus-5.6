// FORGE : construit un seul maillage à partir de nombreuses formes. Chaque sommet porte sa teinte, sa matière (rugosité, métal, lueur) et UN os.
// Résultat : un personnage, un taxi ou toute une foule animés en un seul appel de dessin.
import * as THREE from 'three';
const _c=new THREE.Color(),_v=new THREE.Vector3(),_n=new THREE.Vector3(),_a=new THREE.Vector3(),_b=new THREE.Vector3(),_N=new THREE.Matrix3();
// préréglages [rugosité, métal, lueur + 10×canal]  canal 0 fixe, 1 feux stop, 2 phares, 3 lumineux
export const MT={tissu:[.92,0,0],peau:[.62,0,0],cuir:[.48,0,0],chrome:[.1,1,0],acier:[.32,.9,0],gomme:[.86,0,0],laque:[.22,0,0],mat:[.95,0,0],bois:[.75,0,0],verni:[.35,0,0],noir:[.7,0,0],vitre:[.06,.2,0],stop:[.25,0,10.35],phare:[.08,0,20.35],enseigne:[.4,0,30.42],lueur:[.5,0,.8]};
export class Forge{
 constructor(){this.P=[];this.N=[];this.C=[];this.M=[];this.B=[];this.I=[];this.U=null;this.bone=0;this.mat=MT.tissu;this.T=null;this.q=1}
 k(n,m){return this.q===1?n:Math.max(m,Math.round(n*this.q))}
 get n(){return this.P.length/3}
 use(bone,mat){if(bone!=null)this.bone=bone;if(mat)this.mat=typeof mat==='string'?MT[mat]:mat;return this}
 at(x,y,z,rx=0,ry=0,rz=0,s=1){this.T=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),typeof s==='number'?new THREE.Vector3(s,s,s):new THREE.Vector3(...s));_N.getNormalMatrix(this.T);return this}
 off(){this.T=null;return this}
 v(x,y,z,nx,ny,nz,col){if(this.T){_v.set(x,y,z).applyMatrix4(this.T);_n.set(nx,ny,nz).applyMatrix3(_N).normalize();this.P.push(_v.x,_v.y,_v.z);this.N.push(_n.x,_n.y,_n.z)}else{const l=Math.hypot(nx,ny,nz)||1;this.P.push(x,y,z);this.N.push(nx/l,ny/l,nz/l)}
  if(Array.isArray(col))this.C.push(col[0],col[1],col[2]);else{_c.set(col);this.C.push(_c.r,_c.g,_c.b)}this.M.push(this.mat[0],this.mat[1],this.mat[2]);this.B.push(this.bone);return this.n-1}
 // grille paramétrique f(u,v)->[x,y,z], u,v dans 0..1 ; col : teinte ou f(u,v,p). Normales moyennées, ou exactes avec nf(u,v,p).
 grid(nu,nv,f,col,{flip=false,wrapU=false,wrapV=false,nf=null,out=null,dans=null}={}){const o=this.n,w=nv+1,pts=[],T=this.T;for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++)pts.push(f(i/nu,j/nv));
  const id=(i,j)=>i*w+j;
  // orientation automatique : d'après nf, ou en s'éloignant de « out » / vers « dans »
  if(nf||out||dans){let k=0;const q=out||dans;for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const p=pts[id(i,j)],a=pts[id(i+1,j)],b=pts[id(i+1,j+1)],c=pts[id(i,j+1)],ux=b[0]-p[0],uy=b[1]-p[1],uz=b[2]-p[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,n=nf?nf((i+.5)/nu,(j+.5)/nv,p):[p[0]-q[0],p[1]-q[1],p[2]-q[2]];k+=x*n[0]+y*n[1]+z*n[2]}flip=(k<0)!==!!dans}
  const nn=nf?null:new Float32Array(pts.length*3);
  if(nn){for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const A=id(i,j),B=id(i+1,j),C=id(i+1,j+1),D=id(i,j+1);for(const[a,b,c]of[[A,B,C],[A,C,D]]){const p=pts[a],q=pts[b],r=pts[c],ux=q[0]-p[0],uy=q[1]-p[1],uz=q[2]-p[2],vx=r[0]-p[0],vy=r[1]-p[1],vz=r[2]-p[2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(const k of[a,b,c]){nn[k*3]+=x;nn[k*3+1]+=y;nn[k*3+2]+=z}}}
   const weld=(a,b)=>{for(let k=0;k<3;k++){const s=nn[a*3+k]+nn[b*3+k];nn[a*3+k]=nn[b*3+k]=s}};if(wrapU)for(let j=0;j<=nv;j++)weld(id(0,j),id(nu,j));if(wrapV)for(let i=0;i<=nu;i++)weld(id(i,0),id(i,nv));
   // pôles : normale moyenne de l'anneau
   for(const i of[0,nu]){const p=pts[id(i,0)],q=pts[id(i,nv>>1)];if(Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])<1e-5){let x=0,y=0,z=0;for(let j=0;j<=nv;j++){const k=id(i,j)*3;x+=nn[k];y+=nn[k+1];z+=nn[k+2]}for(let j=0;j<=nv;j++){const k=id(i,j)*3;nn[k]=x;nn[k+1]=y;nn[k+2]=z}}}}
  const s=flip?-1:1,fc=typeof col==='function';for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const k=id(i,j),p=pts[k],n=nf?nf(i/nu,j/nv,p):[nn[k*3]*s,nn[k*3+1]*s,nn[k*3+2]*s];this.v(p[0],p[1],p[2],n[0],n[1],n[2],fc?col(i/nu,j/nv,p):col)}
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const A=o+id(i,j),B=o+id(i+1,j),C=o+id(i+1,j+1),D=o+id(i,j+1);flip?this.I.push(A,C,B,A,D,C):this.I.push(A,B,C,A,C,D)}return this}
 ell(x,y,z,rx,ry,rz,col,su=10,sv=7,cut=[0,1]){su=this.k(su,5);sv=this.k(sv,3);return this.grid(su,sv,(u,v)=>{const a=-u*Math.PI*2,b=(cut[0]+(cut[1]-cut[0])*v)*Math.PI-Math.PI/2,c=Math.cos(b);return[x+rx*c*Math.cos(a),y+ry*Math.sin(b),z+rz*c*Math.sin(a)]},col,{nf:(u,v,p)=>[(p[0]-x)/rx/rx,(p[1]-y)/ry/ry,(p[2]-z)/rz/rz]})}
 // membre : capsule effilée de p à q
 limb(p,q,r0,r1,col,seg=8,cap=2){seg=this.k(seg,4);if(this.q<1)cap=1;_a.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]);const L=_a.length();_a.normalize();const e=Math.abs(_a.y)<.95?_b.set(0,1,0):_b.set(1,0,0),X=new THREE.Vector3().crossVectors(e,_a).normalize(),Y=new THREE.Vector3().crossVectors(_a,X),A=_a.clone(),pr=[];
  for(let i=0;i<=cap;i++){const t=-Math.PI/2*(1-i/cap);pr.push([r0*Math.cos(t)+1e-6,r0*Math.sin(t)])}for(let i=0;i<=cap;i++){const t=Math.PI/2*i/cap;pr.push([r1*Math.cos(t)+1e-6,L+r1*Math.sin(t)])}
  const m=pr.length-1;return this.grid(m,seg,(u,v)=>{const k=pr[Math.round(u*m)],a=v*Math.PI*2,c=Math.cos(a)*k[0],s=Math.sin(a)*k[0];return[p[0]+X.x*c+Y.x*s+A.x*k[1],p[1]+X.y*c+Y.y*s+A.y*k[1],p[2]+X.z*c+Y.z*s+A.z*k[1]]},typeof col==='function'?(u,v,P)=>col(u,v,P):col,{wrapV:true,flip:true})}
 // tournage autour de y (ou x, z) : prof [[rayon, hauteur], …] ; cols : une teinte ou une par segment (arêtes nettes)
 lathe(prof,col,seg=14,{axis:ax='y',sx=1,sz=1,x=0,y=0,z=0,crisp=false}={}){seg=this.k(seg,6);const mk=(r,h,a)=>{const c=r*Math.cos(a)*sx,s=r*Math.sin(a)*sz;return ax==='y'?[x+c,y+h,z-s]:ax==='x'?[x+h,y+c,z+s*-1]:[x+c,y+s,z+h]};
  const go=(P,C)=>this.grid(P.length-1,seg,(u,v)=>{const k=P[Math.round(u*(P.length-1))];return mk(k[0],k[1],v*Math.PI*2)},C,{wrapV:true,flip:ax!=='x'});
  if(crisp||Array.isArray(col)){for(let i=0;i<prof.length-1;i++)go([prof[i],prof[i+1]],Array.isArray(col)?col[i]:col)}else go(prof,col);return this}
 // tube le long d'une ligne ; r nombre ou f(t)
 tube(pts,r,col,seg=6,closed=false){seg=this.k(seg,3);const n=pts.length,m=closed?n:n-1,F=[];let ref=null;for(let i=0;i<n;i++){const a=pts[closed?(i-1+n)%n:Math.max(0,i-1)],b=pts[closed?(i+1)%n:Math.min(n-1,i+1)];const t=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();if(!ref)ref=Math.abs(t.y)<.8?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0);const x=new THREE.Vector3().crossVectors(ref,t);if(x.lengthSq()<1e-6)x.set(1,0,0);x.normalize();const y=new THREE.Vector3().crossVectors(t,x);ref=y.clone();F.push([x,y])}
  this.grid(m,seg,(u,v)=>{const i=Math.round(u*m),k=closed?i%n:i,p=pts[k],[x,y]=F[k],a=v*Math.PI*2,R=typeof r==='function'?r(i/m):r,c=Math.cos(a)*R,s=Math.sin(a)*R;return[p[0]+x.x*c+y.x*s,p[1]+x.y*c+y.y*s,p[2]+x.z*c+y.z*s]},col,{wrapV:true,wrapU:closed,flip:true});
  if(!closed)for(const e of[0,n-1]){const p=pts[e],R=typeof r==='function'?r(e?1:0):r;if(R<.004)continue;const q=pts[e?n-2:1],d=[p[0]-q[0],p[1]-q[1],p[2]-q[2]],o=this.v(p[0],p[1],p[2],d[0],d[1],d[2],col),[x,y]=F[e];for(let j=0;j<=seg;j++){const a=j/seg*Math.PI*2,c=Math.cos(a)*R,s=Math.sin(a)*R;this.v(p[0]+x.x*c+y.x*s,p[1]+x.y*c+y.y*s,p[2]+x.z*c+y.z*s,d[0],d[1],d[2],col)}for(let j=0;j<seg;j++)e?this.I.push(o,o+1+j,o+2+j):this.I.push(o,o+2+j,o+1+j)}return this}
 // boîte adoucie (superellipsoïde) ou nette (k=0)
 box(cx,cy,cz,sx,sy,sz,col,k=0,seg=3){const F=[[0,0,1,1,0,0,0,1,0],[0,0,-1,-1,0,0,0,1,0],[1,0,0,0,0,-1,0,1,0],[-1,0,0,0,0,1,0,1,0],[0,1,0,1,0,0,0,0,-1],[0,-1,0,1,0,0,0,0,1]],h=[sx/2,sy/2,sz/2],c=[cx,cy,cz];
  if(!k){for(const f of F){const o=this.n;for(const[u,v]of[[-1,-1],[1,-1],[1,1],[-1,1]])this.v(...[0,1,2].map(i=>c[i]+h[i]*(f[i]+u*f[3+i]+v*f[6+i])),f[0],f[1],f[2],col);this.I.push(o,o+1,o+2,o,o+2,o+3)}return this}
  const r=Math.min(k,h[0],h[1],h[2]),S=[-1,...Array.from({length:Math.max(0,seg-1)},(_,i)=>0),1];const st=[];for(let i=0;i<=seg;i++)st.push(i);
  // chaque face : bords arrondis par projection sur la boîte intérieure
  const fin=k>=.04,NS=fin?5:3,gp=(i,H)=>{const q=fin?[-H,-H+r*.35,-H+r,H-r,H-r*.35,H]:[-H,-H+r,H-r,H];return q[i]};
  for(const f of F){const ax=[0,1,2].find(i=>f[i]),au=[0,1,2].find(i=>f[3+i]),av=[0,1,2].find(i=>f[6+i]);this.grid(NS,NS,(u,v)=>{const p=[0,0,0];p[ax]=h[ax]*f[ax];p[au]=gp(Math.round(u*NS),h[au])*f[3+au];p[av]=gp(Math.round(v*NS),h[av])*f[6+av];const q=p.map((e,i)=>Math.max(-h[i]+r,Math.min(h[i]-r,e))),d=p.map((e,i)=>e-q[i]),l=Math.hypot(...d)||1;return[0,1,2].map(i=>c[i]+q[i]+d[i]/l*r)},col,{nf:(u,v,P)=>{const e=P.map((x,i)=>x-c[i]),q=e.map((x,i)=>Math.max(-h[i]+r,Math.min(h[i]-r,x)));return e.map((x,i)=>x-q[i])}})}return this}
 // disque orienté
 disc(c,n,r,col,seg=14,ry=r){seg=this.k(seg,6);const N=new THREE.Vector3(...n).normalize(),e=Math.abs(N.y)<.9?new THREE.Vector3(0,1,0):new THREE.Vector3(0,0,1),X=new THREE.Vector3().crossVectors(e,N).normalize(),Y=new THREE.Vector3().crossVectors(N,X),o=this.v(c[0],c[1],c[2],N.x,N.y,N.z,col);for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2,C=Math.cos(a)*r,S=Math.sin(a)*ry;this.v(c[0]+X.x*C+Y.x*S,c[1]+X.y*C+Y.y*S,c[2]+X.z*C+Y.z*S,N.x,N.y,N.z,col)}for(let i=0;i<seg;i++)this.I.push(o,o+1+i,o+2+i);return this}
 // bande plate posée sur une surface : pts [[x,y,z],…], nrm idem
 strip(pts,nrm,w,col,lift=.002){const n=pts.length,o=this.n;for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)],t=_a.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(),N=_b.set(...nrm[i]).normalize(),s=new THREE.Vector3().crossVectors(N,t).normalize(),p=pts[i];for(const k of[-1,1])this.v(p[0]+N.x*lift+s.x*k*w/2,p[1]+N.y*lift+s.y*k*w/2,p[2]+N.z*lift+s.z*k*w/2,N.x,N.y,N.z,col)}
  for(let i=0;i<n-1;i++){const a=o+i*2;this.I.push(a,a+2,a+1,a+1,a+2,a+3)}return this}
 // renvoie la plage d'indices construite depuis la marque
 mark(){return this.I.length}
 geometry(){const g=new THREE.BufferGeometry(),n=this.n;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(this.P),3));
  const nn=new Int16Array(n*4);for(let i=0;i<n;i++)for(let k=0;k<3;k++)nn[i*4+k]=Math.round(Math.max(-1,Math.min(1,this.N[i*3+k]))*32767);g.setAttribute('normal',new THREE.BufferAttribute(nn,4,true));
  g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(this.C),3));g.setAttribute('aMat',new THREE.BufferAttribute(new Float32Array(this.M),3));
  const si=new Uint16Array(n*4),sw=new Uint8Array(n*4);for(let i=0;i<n;i++){si[i*4]=this.B[i];sw[i*4]=255}g.setAttribute('skinIndex',new THREE.BufferAttribute(si,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4,true));g.setIndex(this.I);
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);return g}
}
// matière commune des acteurs : rugosité, métal et lueur par sommet
export function actorMat(o={}){const{physical,...rest}=o,m=new(physical?THREE.MeshPhysicalMaterial:THREE.MeshStandardMaterial)({vertexColors:true,...rest});m.name='acteurs';m.uE={value:new THREE.Vector3(0,.0,1)};
 m.onBeforeCompile=s=>{s.uniforms.uE=m.uE;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aMat;varying vec3 vMat;').replace('#include <begin_vertex>','#include <begin_vertex>\nvMat=aMat;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vMat;uniform vec3 uE;').replace('#include <roughnessmap_fragment>','float roughnessFactor=vMat.x;').replace('#include <metalnessmap_fragment>','float metalnessFactor=vMat.y;')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{float ch=floor(vMat.z*.1+.001);float k=vMat.z-ch*10.;k*=ch<.5?1.:ch<1.5?1.+uE.x*6.:ch<2.5?.6+uE.y*4.:uE.z*1.6;totalEmissiveRadiance+=diffuseColor.rgb*k;}')};
 m.customProgramCacheKey=()=>'acteurs'+(physical?1:0);return m}
// squelette « à plat » : on écrit directement les matrices monde
export class Rig extends THREE.Skeleton{constructor(n){const I=new THREE.Matrix4();super(Array(n).fill(null),Array(n).fill(I));this.count=n;this.dirty=true;for(let i=0;i<n;i++)this.hide(i)}
 update(){if(this.boneTexture&&this.dirty){this.boneTexture.needsUpdate=true;this.dirty=false}}
 hide(i){const a=this.boneMatrices,o=i*16;for(let k=0;k<16;k++)a[o+k]=0;a[o+13]=-50;a[o+15]=1;this.dirty=true}
 set(i,e){this.boneMatrices.set(e,i*16);this.dirty=true}
 mesh(geo,mat,{cast=true,receive=true}={}){const m=new THREE.SkinnedMesh(geo,mat);m.bind(this,new THREE.Matrix4());m.frustumCulled=false;m.castShadow=cast;m.receiveShadow=receive;m.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);
  // la passe d'ombre ne dessine que la fenêtre m.ombre=[début,nombre] (null : comme l'image)
  let s0=0,n0=0;m.ombre=null;m.onBeforeShadow=()=>{const d=geo.drawRange;s0=d.start;n0=d.count;if(m.ombre)geo.setDrawRange(m.ombre[0],m.ombre[1])};m.onAfterShadow=()=>geo.setDrawRange(s0,n0);return m}}
// petites matrices 4×4 (colonnes)
export const mm=()=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;return m};
export function mul(o,a,b){for(let c=0;c<4;c++){const x=b[c*4],y=b[c*4+1],z=b[c*4+2],w=b[c*4+3];o[c*4]=a[0]*x+a[4]*y+a[8]*z+a[12]*w;o[c*4+1]=a[1]*x+a[5]*y+a[9]*z+a[13]*w;o[c*4+2]=a[2]*x+a[6]*y+a[10]*z+a[14]*w;o[c*4+3]=w}return o}
// T(x,y,z)·Ry·Rx·Rz·S
export function trs(o,x,y,z,ry=0,rx=0,rz=0,sx=1,sy=sx,sz=sx){const a=Math.cos(rx),b=Math.sin(rx),c=Math.cos(ry),d=Math.sin(ry),e=Math.cos(rz),f=Math.sin(rz);
 o[0]=(c*e+d*f*b)*sx;o[1]=a*f*sx;o[2]=(c*f*b-d*e)*sx;o[3]=0;o[4]=(d*e*b-c*f)*sy;o[5]=a*e*sy;o[6]=(d*f+c*e*b)*sy;o[7]=0;o[8]=a*d*sz;o[9]=-b*sz;o[10]=a*c*sz;o[11]=0;o[12]=x;o[13]=y;o[14]=z;o[15]=1;return o}
export const pt=(m,x,y,z)=>[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];
