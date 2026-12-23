import * as THREE from 'three';
import {Batch} from '../lib/batch.js';import {M} from '../lib/mat.js';import {creeSol} from './sud_sol.js';import {creeCorniche} from './sud_corniche.js';import {creeCalanques} from './sud_calanques.js';import {creeTunnel} from './sud_tunnel.js';import {creeLarge} from './sud_large.js';import {creeRemontee} from './sud_remontee.js';
// paquets plus grands pour les matières rares : moins d'appels de dessin
const CEL={feuillage:240,calcaire:240},OMBRE=new Set(['platre','feuillage','pierreBlanche','tuile','bois','calcaire','metal','tissu','boisPeint']);
// Batch accéléré : tableaux typés extensibles, même résultat que Batch.add (création du module deux fois plus courte)
const _c=new THREE.Color(),grandir=(a,n)=>{if(a.length>=n)return a;const b=new a.constructor(Math.max(n,a.length*2));b.set(a);return b};
class Lot extends Batch{constructor(p,o){super(p,o);this.C=o.C||0;this.R=o.R;this.S=new Map()}
 add(g,mat,m=null,color=0xffffff,opt={}){const P=g.attributes.position.array,N=g.attributes.normal.array,U=opt.uv==='garde'?g.attributes.uv?.array:null,C=g.attributes.color?.array,I=g.index?.array,n=P.length/3,q=I?I.length:n;const e=m?m.elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],cell=this.C||CEL[mat]||420,key=mat+'|'+Math.floor((e[12]+(cell===240?700:650))/cell)+'|'+Math.floor((e[14]+300)/cell);
  let b=this.S.get(key);if(!b){b={mat,v:0,k:0,p:new Float32Array(24000),n:new Float32Array(24000),u:new Float32Array(16000),c:new Float32Array(24000),i:new Uint32Array(8000)};this.S.set(key,b)}
  const v0=b.v,V=(v0+n)*3;b.p=grandir(b.p,V);b.n=grandir(b.n,V);b.c=grandir(b.c,V);b.u=grandir(b.u,(v0+n)*2);b.i=grandir(b.i,b.k+q);
  // matrice des normales (cofacteurs)
  const a0=e[0],a1=e[1],a2=e[2],b0=e[4],b1=e[5],b2=e[6],c0=e[8],c1=e[9],c2=e[10],n0=b1*c2-b2*c1,n1=b2*c0-b0*c2,n2=b0*c1-b1*c0,n3=c1*a2-c2*a1,n4=c2*a0-c0*a2,n5=c0*a1-c1*a0,n6=a1*b2-a2*b1,n7=a2*b0-a0*b2,n8=a0*b1-a1*b0,flip=a0*n0+a1*n1+a2*n2<0,sg=flip?-1:1;
  const K=_c.set(color),cr=K.r,cg=K.g,cb=K.b,ao=opt.ao||0,aoH=opt.aoH||2.5;let y0=1e9;const p=b.p,nn=b.n,u=b.u,c=b.c;
  for(let i=0,o=v0*3,w=v0*2;i<n*3;i+=3,o+=3,w+=2){const x=P[i],y=P[i+1],z=P[i+2],X=a0*x+b0*y+c0*z+e[12],Y=a1*x+b1*y+c1*z+e[13],Z=a2*x+b2*y+c2*z+e[14];p[o]=X;p[o+1]=Y;p[o+2]=Z;if(Y<y0)y0=Y;const r=N[i],s=N[i+1],t=N[i+2];let nx=(n0*r+n3*s+n6*t)*sg,ny=(n1*r+n4*s+n7*t)*sg,nz=(n2*r+n5*s+n8*t)*sg;const l=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;nx/=l;ny/=l;nz/=l;nn[o]=nx;nn[o+1]=ny;nn[o+2]=nz;
   if(U){u[w]=U[i/3*2];u[w+1]=U[i/3*2+1]}else if(ny>.72||ny<-.72){u[w]=X;u[w+1]=Z}else{const h=Math.sqrt(nx*nx+nz*nz)||1;u[w]=(X*nz-Z*nx)/h;u[w+1]=Y}
   if(C){c[o]=cr*C[i];c[o+1]=cg*C[i+1];c[o+2]=cb*C[i+2]}else{c[o]=cr;c[o+1]=cg;c[o+2]=cb}}
  if(ao)for(let o=v0*3;o<V;o+=3){const k=1-ao*Math.max(0,1-(p[o+1]-y0)/aoH);c[o]*=k;c[o+1]*=k;c[o+2]*=k}
  const id=b.i;let k=b.k;for(let i=0;i<q;i+=3){const x=I?I[i]:i,y=I?I[i+1]:i+1,z=I?I[i+2]:i+2;id[k++]=v0+x;id[k++]=v0+(flip?z:y);id[k++]=v0+(flip?y:z)}b.k=k;b.v=v0+n;return this}
 flush(){for(const b of this.S.values()){const g=new THREE.BufferGeometry(),A=(n,a,s,l)=>g.setAttribute(n,new THREE.BufferAttribute(a.slice(0,l),s));A('position',b.p,3,b.v*3);A('normal',b.n,3,b.v*3);A('uv',b.u,2,b.v*2);A('color',b.c,3,b.v*3);g.setIndex(new THREE.BufferAttribute(b.i.slice(0,b.k),1));g.computeBoundingSphere();const k=new THREE.Mesh(g,M(b.mat));k.castShadow=this.cast&&OMBRE.has(b.mat);k.receiveShadow=this.receive;k.name=this.name+':'+b.mat;k.matrixAutoUpdate=false;(this.R?.[b.mat]||this.parent).add(k)}this.S.clear()}}
// chaque partie n'est dessinée que là où on peut la voir (abscisse de la voiture)
const PARTIES=[['sol',creeSol,s=>s<2118||s>2236],['corniche',creeCorniche,s=>s>730&&s<1790],['calanques',creeCalanques,s=>s>1440&&s<2125],['tunnel',creeTunnel,s=>s>1850&&s<2440],['remontee',creeRemontee,s=>s>2170],['large',creeLarge,s=>s>640&&s<2120]];
export function createSud(scene,G,env){let large=null;const grp=[],roche=new THREE.Group(),pins=new THREE.Group();roche.name='sudroche';pins.name='sudpins';scene.add(roche,pins);
 for(const[n,c,vis]of PARTIES)try{const g=new THREE.Group();g.name='sud_'+n;scene.add(g);grp.push([g,vis]);const b=new Lot(g,{name:'sud',C:n==='large'?1500:0,R:n==='calanques'?{calcaire:roche,feuillage:pins,bois:pins}:null}),f=new Lot(g,{cast:false,name:'sudfin',C:n==='large'?1500:420});const r=c(g,b,f);if(n==='large')large=r;b.flush();f.flush()}catch(e){console.error('sud '+n,e)}
 grp.push([roche,s=>s>900&&s<2125],[pins,s=>s>1300&&s<2125]);
 const voir=()=>{const s=G.car.loc.main;for(const[g,v]of grp)g.visible=v(s)};voir();
 const sol=grp[0][0].children;return{update(dt,G,camera){voir();const loin=G.car.loc.main>2236;for(const c of sol)c.visible=!loin||c.geometry.boundingSphere.center.x>-130;large?.maj(G.t)},reset(){voir();large?.maj(0)}}}
