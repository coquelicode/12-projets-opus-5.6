// Fusion de géométries statiques : beaucoup d'objets, peu d'appels de dessin.
import * as THREE from 'three';import {M} from './mat.js';
const _m=new THREE.Matrix4(),_n=new THREE.Matrix3(),_v=new THREE.Vector3(),_c=new THREE.Color(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_p=new THREE.Vector3(),_s=new THREE.Vector3();
export const mat4=(x,y,z,ry=0,sx=1,sy=1,sz=1,rx=0,rz=0)=>new THREE.Matrix4().compose(_p.set(x,y,z),_q.setFromEuler(_e.set(rx,ry,rz,'YXZ')),_s.set(sx,sy,sz));
const cache={};const geo=(k,f)=>cache[k]||(cache[k]=f());
export class Batch{
 // cell : taille des paquets (m) pour l'élimination hors champ. cast/receive : ombres.
 constructor(parent,{cell=70,cast=true,receive=true,name='lot'}={}){Object.assign(this,{parent,cell,cast,receive,name});this.b=new Map()}
 _b(mat,x,z){const k=mat+'|'+Math.floor(x/this.cell)+'|'+Math.floor(z/this.cell);let b=this.b.get(k);if(!b){b={mat,p:[],n:[],u:[],c:[],i:[]};this.b.set(k,b)}return b}
 // geometry quelconque. color : teinte (nombre, chaîne ou THREE.Color). opt.uv='garde' pour garder ses UV, sinon UV en MÈTRES par projection.
 // opt.ao : assombrit le bas (0..1) sur opt.aoH mètres. Si la géométrie a un attribut color, il est multiplié.
 add(g,mat,m=null,color=0xffffff,opt={}){const P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv,C=g.attributes.color;m=m||_m.identity();const e=m.elements;const b=this._b(mat,e[12],e[14]),o=b.p.length/3;_n.getNormalMatrix(m);const flip=m.determinant()<0;
  const col=_c.set(color),cr=col.r,cg=col.g,cb=col.b,ao=opt.ao||0,aoH=opt.aoH||2.5;let y0=1e9;if(ao){for(let i=0;i<P.count;i++){_v.fromBufferAttribute(P,i).applyMatrix4(m);if(_v.y<y0)y0=_v.y}}
  for(let i=0;i<P.count;i++){_v.fromBufferAttribute(P,i).applyMatrix4(m);const x=_v.x,y=_v.y,z=_v.z;b.p.push(x,y,z);_v.fromBufferAttribute(N,i).applyMatrix3(_n).normalize();const nx=_v.x,ny=_v.y,nz=_v.z;b.n.push(nx,ny,nz);
   if(opt.uv==='garde'&&U)b.u.push(U.getX(i),U.getY(i));else{const ax=Math.abs(nx),ay=Math.abs(ny),az=Math.abs(nz);if(ay>.72)b.u.push(x,z);else{const l=Math.hypot(nx,nz)||1;b.u.push((x*nz-z*nx)/l,y)}}
   const k=ao?1-ao*Math.max(0,1-(y-y0)/aoH):1;b.c.push(cr*k*(C?C.getX(i):1),cg*k*(C?C.getY(i):1),cb*k*(C?C.getZ(i):1))}
  const I=g.index;const n=I?I.count:P.count;for(let i=0;i<n;i+=3){const a=I?I.getX(i):i,c=I?I.getX(i+1):i+1,d=I?I.getX(i+2):i+2;flip?b.i.push(o+a,o+d,o+c):b.i.push(o+a,o+c,o+d)}return this}
 // boîte posée sur son centre BAS (x,y,z), taille sx,sy,sz, rotation ry
 box(mat,x,y,z,sx,sy,sz,ry=0,color=0xffffff,opt={}){return this.add(geo('box',()=>new THREE.BoxGeometry(1,1,1).translate(0,.5,0)),mat,mat4(x,y,z,ry,sx,sy,sz,opt.rx||0,opt.rz||0),color,opt)}
 cyl(mat,x,y,z,r0,r1,h,seg=12,color=0xffffff,opt={}){return this.add(geo('cyl'+seg+'_'+(r1/r0).toFixed(3),()=>new THREE.CylinderGeometry(r1/r0,1,1,seg).translate(0,.5,0)),mat,mat4(x,y,z,opt.ry||0,r0,h,r0,opt.rx||0,opt.rz||0),color,opt)}
 sphere(mat,x,y,z,rx,ry=rx,rz=rx,seg=12,color=0xffffff,opt={}){return this.add(geo('sph'+seg,()=>new THREE.SphereGeometry(1,seg,Math.ceil(seg*.6))),mat,mat4(x,y,z,opt.ry||0,rx,ry,rz),color,opt)}
 // quadrilatère a,b,c,d (tableaux [x,y,z]) dans le sens anti-horaire vu de face
 quad(mat,a,b,c,d,color=0xffffff,uv=null){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...d],3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();if(uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));const cx=(a[0]+c[0])/2,cz=(a[2]+c[2])/2;g.translate(-cx,0,-cz);return this.add(g,mat,mat4(cx,0,cz),color,uv?{uv:'garde'}:{})}
 flush(){const out=[];for(const b of this.b.values()){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));g.setIndex(b.i);g.computeBoundingSphere();const k=new THREE.Mesh(g,M(b.mat));k.castShadow=this.cast&&!k.material.transparent;k.receiveShadow=this.receive;k.name=this.name+':'+b.mat;k.matrixAutoUpdate=false;this.parent.add(k);out.push(k)}this.b.clear();return out}
}
