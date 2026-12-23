// Ruban de chaussée qui suit EXACTEMENT la hauteur physique d'un chemin.
import * as THREE from 'three';import {M} from './mat.js';
// prof : [[lat, dy, teinte], …] de gauche à droite ; lat = nombre (m) ou fonction(hw) => m. UV : u = lat, v = s, en mètres.
// opt : step (m), lift (m, évite les scintillements entre deux couches), height(s) pour remplacer la hauteur, chunk (m)
export function ribbon(parent,path,s0,s1,matName,prof,opt={}){const step=opt.step||2,lift=opt.lift??.02,chunk=opt.chunk||80,out=[];const c=new THREE.Color(),A={};s0=Math.max(0,s0);s1=Math.min(path.length-1,s1);
 for(let a=s0;a<s1-.01;a+=chunk){const b=Math.min(s1,a+chunk),n=Math.max(1,Math.ceil((b-a)/step)),p=[],u=[],col=[],idx=[],w=prof.length;
  for(let i=0;i<=n;i++){const s=a+(b-a)*i/n,q=path.at(s,0,A),hw=path.hw(s),y=(opt.height?opt.height(s):path.height(Math.min(s,s1-.02)))+lift;for(const[l,dy,t]of prof){const L=typeof l==='function'?l(hw):l;p.push(q.x+q.rx*L,y+(typeof dy==='function'?dy(s):dy),q.z+q.rz*L);u.push(L,s);c.set(t??0xffffff);col.push(c.r,c.g,c.b)}
   if(i<n)for(let j=0;j<w-1;j++){const o=i*w+j;idx.push(o,o+1,o+w,o+1,o+w+1,o+w)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
  const m=new THREE.Mesh(g,M(matName));m.receiveShadow=true;m.castShadow=!!opt.cast;m.name='route:'+path.name;m.matrixAutoUpdate=false;parent.add(m);out.push(m)}return out}
