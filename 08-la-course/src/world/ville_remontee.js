// VILLE — chaussée de la remontée : boulevard, rails de tram noyés, bandes, bordures, trottoirs.
import * as THREE from 'three';import {M} from '../lib/mat.js';
import {ribbon} from '../lib/road.js';import {main,zones} from '../core/track.js';
export function remontee(scene){const{s0,s1}=zones.remontee,ch=112,o={chunk:ch,step:2};const A=0xffffff,S=0xb9b4ac,P=0xe4d8c2;
 // chaussée : fil d'eau plus sombre près des bordures
 ribbon(scene,main,s0,s1,'asphalte',[[h=>-h-.1,0,0x8d8a86],[h=>-h+.45,0,0x9b9893],[h=>-h+1.2,0,A],[h=>h-1.2,0,A],[h=>h-.45,0,0x9b9893],[h=>h+.1,0,0x8d8a86]],o);
 // site du tram pavé, filets de granit clair
 ribbon(scene,main,s0,s1,'pave',[[-3.2,0,0xf2ead8],[-2.98,0,0xf2ead8],[-2.98,0,P],[2.98,0,P],[2.98,0,0xf2ead8],[3.2,0,0xf2ead8]],{...o,lift:.035});
 // rails : gorge sombre et champignon brillant (deux voies)
 const r=[];for(const v of[-1.62,1.62])for(const e of[-.72,.72]){const x=v+e;r.push([x-.09,-.006,0x2a2a2c],[x-.05,-.006,0x2a2a2c],[x-.035,.012,0x8f979f],[x+.025,.012,0x8f979f],[x+.03,-.006,0x2a2a2c],[x+.09,-.006,0x2a2a2c])}
 const g=[];r.forEach((q,i)=>{g.push(q);if(i%6===5&&i<r.length-1){const n=r[i+1];g.push([q[0],-.4,0x222222],[n[0],-.4,0x222222])}});ribbon(scene,main,s0,s1,'metal',g,{...o,lift:.06});
 // bandes peintes discontinues
 {const N=[];for(const x of[-1,1])for(let a=s0+3;a<s1-8;a+=9)N.push([a,x]);const p=[],u=[],c=[],ix=[],q={};for(const[a,x]of N){const o=p.length/3;for(const e of[0,1.5,3]){main.at(a+e,0,q);const y=main.height(a+e)+.035,L=x*(main.hw(a+e)*.5+1.7);for(const d of[-.07,.07]){p.push(q.x+q.rx*(L+d),y,q.z+q.rz*(L+d));u.push(L+d,a+e);c.push(.86,.84,.78)}}for(const k of[0,2])ix.push(o+k,o+k+1,o+k+2,o+k+1,o+k+3,o+k+2)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();const m=new THREE.Mesh(g,M('lisse'));m.receiveShadow=true;m.name='remontee:bandes';scene.add(m)}}
