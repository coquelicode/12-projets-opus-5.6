// VILLE — le grand escalier (mosaïque de céramique sur les contremarches), l'esplanade et la gare. Tout est inventé.
import * as THREE from 'three';import {ribbon} from '../lib/road.js';import {main,zones} from '../core/track.js';import {terrainH} from '../core/terrain.js';import {clamp,rng} from '../core/math.js';
import {Lot,Rep,mat4,mur,arc,tour,tube,etoile,plaque,lion,sirene,poissons,ailee,lampadaire,balustrade} from './ville_outils.js';import {M} from '../lib/mat.js';
const CL=0xf0dcba,PI=0xe6cfa6,FER=0x2f4a42,X=240,Y=62,OR=0xffffff;const S0=zones.gare.s0,ST=main.project(240,-146).s;
const H=s=>main.height(s);
// ---- escalier de pierre blanche ; dessin de céramique incrusté dans les contremarches (soleil, vagues, sardines) : moins de 40 % de la surface
const PIE='#f4ead6';
function mosaique(){const W=1024,c=document.createElement('canvas');c.width=c.height=W;const g=c.getContext('2d'),r=rng(5),u=W/22;g.lineCap='round';g.lineJoin='round';
 g.fillStyle=PIE;g.fillRect(0,0,W,W);const cx=W/2,cy=W*.31;
 for(let i=0;i<24;i++){const a=i/24*Math.PI*2,q=i%2,L=u*(q?4.9:6.6),w=q?.06:.085;g.fillStyle=q?'#5fb3b8':'#d9a95c';g.beginPath();g.moveTo(cx+Math.cos(a-w)*u*3.1,cy+Math.sin(a-w)*u*3.1);g.lineTo(cx+Math.cos(a)*L,cy+Math.sin(a)*L);g.lineTo(cx+Math.cos(a+w)*u*3.1,cy+Math.sin(a+w)*u*3.1);g.fill()}
 for(const[R,f]of[[2.75,'#c98a4a'],[2.42,'#e6bd72'],[1.75,'#eecb8a']]){g.fillStyle=f;g.beginPath();g.arc(cx,cy,u*R,0,7);g.fill()}
 g.fillStyle='#9a5a34';for(const s of[-1,1]){g.beginPath();g.ellipse(cx+s*u*.72,cy-u*.32,u*.18,u*.26,0,0,7);g.fill()}g.strokeStyle='#9a5a34';g.lineWidth=u*.2;g.beginPath();g.arc(cx,cy+u*.05,u*.95,.45,Math.PI-.45);g.stroke();
 // vagues : rubans séparés par la pierre
 ['#6fc0c2','#4a9fbd','#3f86b4','#5fb3b8'].forEach((f,k)=>{const y0=W*(.655+k*.085);g.strokeStyle=f;g.lineWidth=u*(.62-k*.02);g.beginPath();for(let x=u*1.7;x<=W-u*1.7;x+=5){const y=y0-Math.abs(Math.sin(x/W*Math.PI*4.5+k*.8))*u*.95;x>u*1.72?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()});
 const F=(x,y,k,d)=>{g.save();g.translate(x,y);g.scale(k*d,k);g.fillStyle='#3f86b4';g.beginPath();g.moveTo(-2.9*u,0);g.bezierCurveTo(-1.4*u,-1.15*u,1.5*u,-1.05*u,2.7*u,0);g.bezierCurveTo(1.5*u,1.05*u,-1.4*u,1.15*u,-2.9*u,0);g.fill();g.fillStyle='#a9d5d6';g.beginPath();g.moveTo(-2.6*u,.1*u);g.bezierCurveTo(-1.2*u,.95*u,1.3*u,.85*u,2.3*u,.12*u);g.bezierCurveTo(1*u,.35*u,-1*u,.35*u,-2.6*u,.1*u);g.fill();g.fillStyle='#d9a95c';g.beginPath();g.moveTo(-2.7*u,0);g.lineTo(-3.9*u,-.95*u);g.lineTo(-3.5*u,0);g.lineTo(-3.9*u,.95*u);g.fill();g.fillStyle=PIE;g.beginPath();g.arc(1.85*u,-.18*u,u*.2,0,7);g.fill();g.restore()};
 F(W*.2,W*.545,.62,1);F(W*.8,W*.565,.62,-1);
 // filet et losanges de rive
 for(const s of[0,1]){const X0=s?W-u*.75:u*.75;g.fillStyle='#4a9fbd';g.fillRect(X0-u*.12,0,u*.24,W);for(let y=u;y<W;y+=u*2.2){g.save();g.translate(X0,y);g.rotate(Math.PI/4);g.fillStyle='#4a9fbd';g.fillRect(-u*.36,-u*.36,u*.72,u*.72);g.fillStyle='#e6bd72';g.fillRect(-u*.17,-u*.17,u*.34,u*.34);g.restore()}}
 const t=u*.5;for(let y=0;y<W;y+=t)for(let x=0;x<W;x+=t){const n=r();g.fillStyle=n<.5?`rgba(40,60,80,${(.5-n)*.14})`:`rgba(255,250,235,${(n-.5)*.2})`;g.fillRect(x,y,t,t)}
 const T=new THREE.CanvasTexture(c);T.colorSpace=THREE.SRGBColorSpace;T.anisotropy=8;return T}
// de près : pierre et carreaux ; de loin, giron et contremarche se fondent en une seule pente (plus de moirage)
function matEscalier(){const m=Object.assign(new THREE.MeshStandardMaterial({map:mosaique(),vertexColors:true,roughness:.78}),{name:'ville_escalier'});m.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aG,aI;varying float vG,vI;varying vec3 vPente;varying vec2 vM;').replace('#include <begin_vertex>','#include <begin_vertex>\nvG=aG;vI=aI;vPente=normalMatrix*vec3(0.,.955,.296);vM=vec2(position.x,aG>.5?position.z:position.y);');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vG,vI;varying vec3 vPente;varying vec2 vM;float gLoin;float eh(vec2 p){p=fract(p*vec2(.1031,.1030)+.017);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}')
  .replace('#include <map_fragment>',`gLoin=smoothstep(16.,58.,length(vViewPosition));vec3 pie=vec3(.905,.823,.672);vec3 ceram=texture2D(map,vMapUv).rgb;if(vMapUv.x<0.||vMapUv.x>1.)ceram=pie;
{float rg=floor(vMapUv.y*26./.2),q=vM.x/1.35+.5*mod(rg,2.),n=eh(vec2(floor(q),rg)),e=min(fract(q),1.-fract(q)),w=fwidth(q)+1e-4;float j=1.-smoothstep(.006,.014+w,e);float g2=eh(floor(vM*vec2(14.,14.)));
 vec3 st=pie*(.93+.11*n+.035*g2*(1.-gLoin))*(1.-.3*j*(1.-smoothstep(.1,.4,w)));vec3 loinC=mix(pie,ceram,.92);vec3 pres=vG>.5?st:ceram*(st/pie);// la lecture des marches reste au loin : ligne d'ombre par marche, puis paliers d'une pierre plus chaude toutes les 12 marches
 float wi=fwidth(vI)+1e-4,ph=fract(vI),om=smoothstep(.5,.72,ph)*(1.-smoothstep(1.-wi,1.,ph))*(1.-smoothstep(.22,.62,wi))*gLoin;
 float pa=fract(vI/12.),wp=wi/12.,pl=smoothstep(.0,wp,pa)*(1.-smoothstep(.15,.15+wp,pa))*(1.-smoothstep(.2,.5,wp));loinC*=(1.-.34*om);pres*=1.;diffuseColor.rgb*=mix(pres,loinC,gLoin)*mix(vec3(1.),vec3(.83,.70,.56),pl);}`)
  .replace('#include <color_fragment>','diffuseColor.rgb*=mix(vColor.rgb,vec3(.96),gLoin);').replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(mix(normal,normalize(vPente),gLoin*.94));')};m.customProgramCacheKey=()=>'ville_escalier';return m}
function escalier(g,R){const p=[],n=[],u=[],c=[],k=[],I=[],ix=[],N=172,e=12.4;
 const V=(x,y,z,t,q,v,id)=>{I.push(id);p.push(X+x,y,z);n.push(0,t,1-t);u.push((x+11)/22,(q-36)/26);c.push(v,v,v);k.push(t)};
 for(let i=0;i<N;i++){const s=S0+(ST-S0)*i/N,s2=S0+(ST-S0)*(i+1)/N,z=main.at(s).z,Z=main.at(s2).z,y=H(s),yy=H(s2);let o=p.length/3;
  for(const[q,v,h,d]of[[z+.03,1.06,y,0],[z-.13,1,y+.02,.15],[Z,.8,yy,.6]])for(const x of[-e,e])V(x,y,q,1,h,v,i+d);ix.push(o,o+1,o+2,o+1,o+3,o+2,o+2,o+3,o+4,o+3,o+5,o+4);
  if(yy-y>.004){o=p.length/3;for(const[q,v,d]of[[y,.8,.6],[yy,1,.999]])for(const x of[-e,e])V(x,q,Z,0,q,v,i+d);ix.push(o,o+1,o+2,o+1,o+3,o+2)}}
 {const q=new THREE.BufferGeometry();for(const[a,b,w]of[['position',p,3],['normal',n,3],['uv',u,2],['color',c,3],['aG',k,1],['aI',I,1]])q.setAttribute(a,new THREE.Float32BufferAttribute(b,w));q.setIndex(ix);const m=new THREE.Mesh(q,matEscalier());m.receiveShadow=true;m.name='gare:escalier';g.add(m)}
 // garde-corps rampant avec frise de céramique, continu jusqu'à l'esplanade
 const zE=main.project(240,-208).s;for(const s of[-1,1]){const L=[[.38,-.6,0xd9caaa],[.38,.42,0xf0e2c6],[.38,.42,0x4a9fbd],[.38,.74,0x6fc0c2],[.38,.74,0xf6ead0],[.36,1.0,0xfff3dc],[.36,1.18,0xfff3dc],[1.18,1.18,0xfff3dc],[1.18,1.0,0xf0e2c6],[1.1,.95,0xe9d9b8],[1.1,-3.2,0xb8a888]];
  ribbon(g,main,S0,s<0?ST+66:zE,'pierreBlanche',(s<0?L.slice().reverse():L).map(([d,y,c])=>[h=>s*(h+d),y,c]),{step:2,chunk:200,cast:true})}
 // socles et groupes sculptés, pylônes à lampes
 const T=0xf4ead4;const groupes=[[-65,lion,1.35,2.6],[-91,poissons,1.12,3.2],[-117,sirene,1.15,3.2],[-141,lion,1.35,1.6]];
 for(const s of[-1,1]){for(const[z,f,k,h]of groupes){const y=H(main.project(X,z).s)+h,x=X+s*16.4;R.box('pierreBlanche',x,y-9,z,5.4,8.5,7.6,0,PI,{ao:.3,aoH:5});R.box('pierreBlanche',x,y-.55,z,6.1,.55,8.3,0,CL);R.box('pierreBlanche',x,y-h-.6,z,6,.5,8.2,0,CL);
    R.box('vernis',x-s*2.72,y-h*.5-.75,z,.08,Math.min(1.5,h*.5),5.6,0,0x2f78a8);R.add(etoile(8,.28,.62,.1),'ville_or',mat4(x-s*2.8,y-h*.5-.05,z,s>0?-Math.PI/2:Math.PI/2));
    f(R.sous(x,y,z+(f===lion?-.4:0),f===lion?-s*.42:-s*.75,k),'pierreBlanche',T,s)}
  for(const z of[-60.6,-78,-104,-129,-150.5,-170,-190,-207]){const q=main.project(X,z).s,x=X+s*(main.hw(q)+1.25),y=H(q);R.box('pierreBlanche',x,y-3,z,1.35,4.55,1.35,0,CL);R.box('pierreBlanche',x,y+1.5,z,1.65,.3,1.65,0,CL);lampadaire(R.sous(x,y+1.8,z),5.4,4)}
  // colonnes triomphales au sommet
  const z=-155.5,x=X+s*18.2;R.box('pierreBlanche',x,Y-4,z,5,6.4,5,0,PI,{ao:.25});R.box('pierreBlanche',x,Y+2.4,z,5.6,.5,5.6,0,CL);R.add(tour([[1.5,0],[1.35,.5],[1.18,1],[1.12,7],[.98,12.6],[1.1,12.9],[1.7,13.7],[1.75,14.1]],20,.03,12),'pierreBlanche',mat4(x,Y+2.9,z),CL);R.cyl('ville_or',x,Y+16.1,z,1.15,1.6,.8,14);R.box('pierreBlanche',x,Y+17,z,3.5,.5,3.5,0,CL);ailee(R.sous(x,Y+17.5,z,0,.95),'ville_or')}}
function esplanade(g,R,palm){const pts=[];const q=(z)=>main.hw(main.project(X,z).s)+4.2;let a=[],zs=[];for(let z=-146;z>=-262;z-=4)zs.push(z);for(let i=0;i<zs.length-1;i++){const w0=q(zs[i]),w1=q(zs[i+1]),E0=Math.min(w0,23),E1=Math.min(w1,23);const k=i%3?0xf6e9d0:0xe6d5b6;R.b.quad('dalle',[X-w0,Y,zs[i]],[X+E0,Y,zs[i]],[X+E1,Y,zs[i+1]],[X-w1,Y,zs[i+1]],k)}
 // grande rose des vents incrustée
 const D=(geo,c,l,z=-203)=>R.add(geo.rotateX(-Math.PI/2),'dalle',mat4(X,Y+l,z),c);D(new THREE.RingGeometry(13.2,14.4,48),0xa9563a,.02);D(new THREE.RingGeometry(12.4,12.8,48),0x4f7f97,.02);D(new THREE.RingGeometry(5.6,6.2,32),0x4f7f97,.02);
 for(let i=0;i<16;i++){const b=i/16*6.283,L=i%4===0?12.2:i%2===0?9.4:7,w=i%4===0?1.5:1.0;for(const s of[-1,1]){const P=[[0,0],[Math.cos(b)*L,Math.sin(b)*L],[Math.cos(b+s*.36)*w*2,Math.sin(b+s*.36)*w*2]];if(s<0)P.reverse();D(new THREE.ShapeGeometry(new THREE.Shape(P.map(p=>new THREE.Vector2(...p)))),i%2?(s>0?0x6f97a6:0x9dbcc2):(s>0?0xb45e3c:0xd9905f),.022+i%2*.004*0+(i%4===0?.012:i%2===0?.006:0))}}
 for(const s of[-1,1])for(const z of[-162,-180,-198]){const x=X+s*(main.hw(main.project(X,z).s)+4.6);if(terrainH(x,z)>Y+1.5)continue;R.box('pierreBlanche',x,Y-2,z,3,2.7,3,0,CL);R.box('terre',x,Y+.62,z,2.5,.12,2.5,0,0x6e5236);palmier(R.sous(x,Y+.7,z,z),7.5+(-z%5)*.4)}}
function jardin(R){const P='pierreBlanche';for(const[x0,h,z0,z1]of[[216.2,1.5,-172,-247],[207,3.6,-160,-247]]){R.box('calcaire',x0-.4,Y-4,(z0+z1)/2,.8,4+h,z0-z1,0,0xf4e6c8,{ao:.2});R.box(P,x0-.4,Y+h,(z0+z1)/2,1.15,.25,z0-z1+.3,0,CL);R.box('terre',x0-5,Y+h-3.2,(z0+z1)/2,9,3.1,z0-z1,0,0x8f9a58)}
 for(let i=0;i<6;i++){palmier(R.sous(211.8,Y+1.4,-178-i*12.4,i*1.7),7+(i%3)*.9)}for(let i=0;i<13;i++){const z=-175-i*5.6;R.sph('feuillage',213.9,Y+1.7,z,1.25,.85,1.5,8,i%3?0x7f9c4a:0xc98a8a);R.sph('feuillage',204.6,Y+4,z+2,1.5,1.1,1.7,8,i%4?0x6f8f44:0xd9a35a)}}
export function palmier(R,h){R.add(tube([[0,0,0,.42],[.1,h*.3,0,.28],[.25,h*.7,.1,.24],[.2,h,.1,.3]],8,7),'bois',null,0x9a7a56);const T=R.sous(.2,h,.1);for(let i=0;i<15;i++){const a=i*2.4,e=i<6?.9:i<11?.25:-.35,L=3.1;const p=[],ix=[];for(let j=0;j<6;j++){const t=j/5,x=t*L*Math.cos(e*.6),y=Math.sin(e)*L*t-1.7*t*t*(1.2-e*.4),w=.42*Math.sin(Math.PI*Math.min(.96,t*.86+.12));p.push(x,y,0,x,y-w*.55,w,x,y-w*.55,-w);if(j<5){const o=j*3;ix.push(o,o+1,o+3,o+1,o+4,o+3,o,o+3,o+2,o+2,o+3,o+5)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();T.add(g,'feuillage',mat4(0,0,0,a),i%3?0x5f8a3c:0x7ea04a)}}
// ---- lettres dorées
const LET={G(s){s.absarc(0,0,1,Math.PI*.22,Math.PI*1.78,false);s.lineTo(.79,-.02);s.lineTo(.12,-.02);s.lineTo(.12,-.4);s.lineTo(.4,-.4);s.lineTo(.4,-.47);s.absarc(0,0,.6,Math.PI*1.72,Math.PI*.25,true)},
 A(s){s.moveTo(-1,-1);s.lineTo(-.25,1);s.lineTo(.25,1);s.lineTo(1,-1);s.lineTo(.56,-1);s.lineTo(.41,-.55);s.lineTo(-.41,-.55);s.lineTo(-.56,-1);const h=new THREE.Path();h.moveTo(-.28,-.17);h.lineTo(.28,-.17);h.lineTo(0,.62);s.holes.push(h)},
 R(s){s.moveTo(-.8,-1);s.lineTo(-.8,1);s.lineTo(.2,1);s.absarc(.2,.42,.58,Math.PI/2,-Math.PI/2+.35,true);s.lineTo(.9,-1);s.lineTo(.42,-1);s.lineTo(-.02,-.17);s.lineTo(-.4,-.17);s.lineTo(-.4,-1);const h=new THREE.Path();h.moveTo(-.4,.17);h.lineTo(-.4,.65);h.lineTo(.18,.65);h.absarc(.18,.41,.24,Math.PI/2,-Math.PI/2,true);s.holes.push(h)},
 E(s){for(const p of[[-.75,-1],[.75,-1],[.75,-.63],[-.33,-.63],[-.33,-.18],[.5,-.18],[.5,.18],[-.33,.18],[-.33,.63],[.75,.63],[.75,1],[-.75,1]])p===0||(s.curves.length||s.currentPoint.x||s.currentPoint.y?s.lineTo(...p):s.moveTo(...p))}};
export function gareLettres(R,mat,x,y,z,h){let k=0;for(const l of'GARE'){const s=new THREE.Shape();LET[l](s);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:.3,bevelEnabled:true,bevelSize:.035,bevelThickness:.05,bevelSegments:1,curveSegments:12});R.add(g,mat,mat4(x+(k-1.5)*h*1.24,y+h/2,z,0,h/2,h/2,1));k++}}
// ---- horloges : cadrans + aiguilles instanciées
const horloges=[];
function cadran(R,x,y,z,r){R.cyl('ville_cadran',x,y,z-.1,r,r,.3,36,0xffffff,{rx:Math.PI/2});R.add(arc(r,r*1.16,.7,0,6.283,36),'ville_or',mat4(x,y,z));R.add(arc(r*.62,r*.65,.06,0,6.283,30),'lisse',mat4(x,y,z+.21),0x2a3038);
 for(let i=0;i<12;i++){const a=i/12*6.283,q=i%3===0;R.box('lisse',x+Math.sin(a)*r*.82,y+Math.cos(a)*r*.82,z+.22,r*(q?.1:.05),r*(q?.25:.16),.06,0,0x1d2430,{rz:-a})}R.cyl('ville_or',x,y,z+.3,r*.09,r*.09,.25,12,OR,{rx:Math.PI/2});horloges.push([x,y,z,r])}
function gare(g,R0,vis){const Z=-253,R=R0.sous(X,Y,Z);const P='pierreBlanche',V='ville_vitre',W=0xffb75e;
 // emmarchement
 for(let i=0;i<4;i++)R.box(P,0,0,3.2-i*.55,38+(4-i)*.9,.16*(i+1),4,0,i%2?CL:0xe9dabb);const b=.64;
 // --- pavillon central
 R.box('pierre',0,-3,-14,37,29,25,0,CL);
 R.add(mur(21.4,28.4,1.8,[{x:-6.2,w:4,h:4.2+b},{x:0,w:4,h:4.2+b},{x:6.2,w:4,h:4.2+b},{x:0,y:10.2,w:18.6,h:0}],26),P,mat4(0,0,0),CL,{ao:.25,aoH:4});
 R.add(new THREE.CircleGeometry(9.4,40,0,Math.PI),V,mat4(0,10.1,-.45),0xffb052);R.box(V,0,b,-.5,17,6.6,.1,0,W);
 // éventail : rayons, cercles, festons
 for(let i=1;i<16;i++){const a=i/16*Math.PI-Math.PI/2,q=i%2?.13:.24;R.box('metal',Math.sin(-a)*3.4,10.2+Math.cos(a)*3.4,-.25,q,6,q+.12,0,FER,{rz:a})}
 for(const[r,e]of[[5.2,.16],[7.3,.2]])R.add(arc(r,r+e,.3,0,Math.PI,32),'metal',mat4(0,10.2,-.22),FER);
 for(let i=0;i<16;i++){const a=(i+.5)/16*Math.PI;R.add(arc(.6,.76,.12,0,6.283,8),'ville_or',mat4(Math.cos(a)*8.35,10.2+Math.sin(a)*8.35,-.2))}
 R.add(arc(9.3,10.5,2.5,0,Math.PI,40),P,mat4(0,10.2,.2),CL);R.add(arc(10.5,10.75,2.2,0,Math.PI,40),'ville_or',mat4(0,10.2,.2));
 for(let i=0;i<17;i++){const a=(i+.5)/17*Math.PI;R.box('vernis',Math.cos(a)*9.9,10.2+Math.sin(a)*9.9,1.46,.5,.62,.06,0,i%2?0x2f78a8:0xe0933c,{rz:a-Math.PI/2})}
 R.box(P,0,22.0,1.0,1.7,2.6,1.6,0,CL);                                                         // clé
 cadran(R,0,13.9,1.5,3.2);for(let i=0;i<24;i++){const a=i/24*6.283;R.add(plaque([[-.22,0],[.22,0],[0,i%2?.75:1.3]],.2),'ville_or',new THREE.Matrix4().makeTranslation(-Math.sin(a)*3.75,13.9+Math.cos(a)*3.75,1.4).multiply(new THREE.Matrix4().makeRotationZ(a)))}
 // bandeau, portes, marquise de fer et de verre
 R.box(P,0,8.6,.6,21.6,1.1,1.6,0,CL);for(const x of[-6.2,0,6.2]){R.add(arc(2,2.65,.6,0,Math.PI,14),P,mat4(x,4.2+b,.95),CL);R.box(P,x,6.55+b,1.1,.8,1.1,.7,0,CL);R.box('boisPeint',x,b,-.2,.16,6.2,.2,0,0x24507a);for(const e of[-1,1])R.box('boisPeint',x+e*1.75,b,-.2,.3,4.4,.25,0,0x24507a);R.box('boisPeint',x,4.1+b,-.2,4,.26,.25,0,0x24507a)}
 for(const x of[-9.7,-3.1,3.1,9.7]){R.box(P,x,b,1.1,1.5,6.6,.7,0,CL);R.box('ville_or',x,7.2,1.15,1.7,.35,.8);R.add(tube([[x,5.4,1.5,.07],[x,6.6,2.6,.07],[x,7.55,4.6,.07]],5,5),'metal',null,FER)}
 R.box('metal',0,7.75,3.1,21.2,.16,3.6,0,FER);R.box(V,0,7.62,3.1,20.6,.1,3.2,0,0xffd59a);for(let i=0;i<22;i++)R.add(plaque([[-.45,0],[.45,0],[0,-.75]],.08),'metal',mat4(-9.9+i*.943,7.8,4.9),FER);for(let i=0;i<8;i++)R.sph('ville_lampe',-9.1+i*2.6,7.2,4.4,.2,.22,.2,8);R.box('vernis',0,7.95,4.62,10.4,2.15,.18,0,0x1f5a86);for(const y of[7.9,10.05])R.box('ville_or',0,y,4.66,10.7,.13,.3);for(const e of[-1,1])R.box('ville_or',e*5.28,7.9,4.66,.13,2.28,.3);gareLettres(R,'ville_or',0,8.2,4.7,1.65);
 // attique et inscription
 R.box(P,0,22.9,.55,21.8,.5,2.0,0,CL);R.box('vernis',0,23.4,.96,15.6,3.5,.12,0,0x24648f);R.cyl('ville_or',0,25.1,1.15,1.15,1.15,.25,20,OR,{rx:Math.PI/2});R.add(etoile(12,1.2,1.65,.2),'ville_or',mat4(0,25.1,1.1));for(const s of[-1,1])for(let i=0;i<2;i++){const x=s*(3.6+i*2.9);R.add(poissonPlat(),'ville_or',mat4(x,25.25,1.08,0,s*1.05,1.05,1));R.add(tube([[x-1.3,24,1.05,.05],[x-.65,24.25,1.05,.09],[x,24,1.05,.05],[x+.65,24.25,1.05,.09],[x+1.3,24,1.05,.05]],10,5),'ville_or')}R.box('ville_or',0,23.3,1.0,16.1,.14,.3);R.box('ville_or',0,26.86,1.0,16.1,.14,.3);
 R.box(P,0,27.6,.6,23,.6,3,0,CL);R.box(P,0,28.2,.7,24,.55,3.6,0,CL);for(let i=0;i<24;i++)R.box(P,-10.9+i*.95,27.0,1.5,.45,.6,.6,0,CL);
 // fronton courbe, soleil doré, figure ailée
 const fr=arc(0.01,8.6,1.6,0,Math.PI,30);R.add(fr,P,mat4(0,28.7,.2,0,1,.62,1),PI);R.add(arc(8.5,9.4,2.6,0,Math.PI,30),P,mat4(0,28.7,.3,0,1,.64,1),CL);R.add(etoile(20,2.0,3.6,.3),'ville_or',mat4(0,30.9,1.05,0,1,.8,1));R.cyl('ville_or',0,30.9,1.1,1.7,1.7,.4,20,OR,{rx:Math.PI/2});
 R.box(P,0,34.4,.3,3.2,1.6,2.6,0,CL);ailee(R.sous(0,36,.3,0,1.35),'ville_or');for(const s of[-1,1]){sirene(R.sous(s*7.2,30.4,.7,-s*.5,.62),P,CL,s)}
 // comble
 R.add(new THREE.CylinderGeometry(.72,1,1,4,1).rotateY(Math.PI/4).translate(0,.5,0),'lisse',mat4(0,26,-15,0,26,7.5,17),0xa9bcc4);
 // --- tours d'horloge
 for(const s of[-1,1]){const T=R.sous(s*14.6,0,-1.6);R.box(P,s*14.6,-3,-1.6,8.4,6.2,8.4,0,CL);T.box(P,0,3,0,7.4,22,7.4,0,CL);
  for(const y of[8.6,22.9])T.box(P,0,y,0,8.2,.7,8.2,0,CL);for(const e of[-1,1]){T.box(P,e*3.1,3.2,3.6,1.1,19.6,.6,0,CL);T.box('ville_or',e*3.1,22.2,3.65,1.3,.5,.75)}
  T.add(mur(2.6,4,.1,[],2),V,mat4(0,9.9,3.76),W);for(const y of[10.2,16.2]){T.add(plaqueArc(2.5,3.6),V,mat4(0,y,3.78),W);T.add(arc(1.25,1.75,.4,0,Math.PI,12),P,mat4(0,y+3.6,3.8),CL);T.box(P,0,y-.4,3.9,3.6,.4,.7,0,CL)}T.box(V,0,3.6,3.75,2.6,3.6,.1,0,W);
  for(let i=0;i<4;i++){const q=T.sous(0,0,0,i*Math.PI/2);if(i<2||s>0)q.add(plaqueArc(1.3,3),V,mat4(0,11,3.72),W)}
  T.box(P,0,23.6,0,7.0,10,7.0,0,CL);for(const[a,c]of[[-1,-1],[1,-1],[1,1],[-1,1]]){T.box(P,a*3.2,23.6,c*3.2,1.5,9.6,1.5,0,CL)}cadran(T,0,28.6,3.62,2.15);
  T.box(P,0,33.2,0,8.8,.8,8.8,0,CL);T.box('ville_or',0,33.05,0,8.2,.2,8.2);for(const[a,c]of[[-1,-1],[1,-1],[1,1],[-1,1]])T.add(tour([[.6,0],[.65,.4],[.3,1.4],[.08,2.6]],8),'ville_or',mat4(a*3.7,34,c*3.7));
  T.cyl(P,0,34,0,3.1,3.0,3.6,12,CL);for(let i=0;i<8;i++){const a=i/8*6.283;T.add(plaqueArc(1,2.2),V,mat4(Math.sin(a)*3.08,34.5,Math.cos(a)*3.08,a),0xffc070);T.cyl(P,Math.sin(a+.39)*3.25,34,Math.cos(a+.39)*3.25,.25,.23,3.6,6,CL)}T.cyl(P,0,37.6,0,3.7,3.8,.5,16,CL);
  T.add(tour([[3.4,38.1],[3.5,39],[3.1,41],[2.0,42.8],[.7,43.7],[.45,45],[.1,47.6]],20,.02,10),'ville_or',null,0xeec894)}
 // colonnes colossales entre l'arc et les tours
 for(const s of[-1,1]){R.box(P,s*11.6,0,1.9,2.4,2.6,2.6,0,CL);R.add(tour([[1.0,0],[.9,.5],[.82,1],[.72,17.2],[.95,17.6],[1.15,18.4]],16,.04,12),'vernis',mat4(s*11.6,2.6,1.9),0xd98f74);R.cyl('ville_or',s*11.6,20.0,1.9,.85,1.15,.7,12);R.box(P,s*11.6,20.9,1.9,2.6,.5,2.6,0,CL);ailee(R.sous(s*11.6,21.4,1.9,0,.62),P,CL)}
 // groupes devant les tours
 for(const s of[-1,1]){R.box(P,s*15.4,0,5.4,4.6,2.6,4.2,0,CL,{ao:.2});R.box(P,s*15.4,2.6,5.4,5.2,.4,4.8,0,CL);(s>0?poissons:sirene)(R.sous(s*15.4,3,5.4,s*.5,.95),'ville_or',0xffffff,s)}
 // --- halles latérales : x local -37..-19 et +19..+37
 for(const s of[-1,1])halle(R,s,P,V)}
function poissonPlat(){const s=new THREE.Shape();s.moveTo(1.2,0);s.quadraticCurveTo(.3,.75,-.75,.1);s.lineTo(-1.25,.5);s.lineTo(-1.1,0);s.lineTo(-1.25,-.5);s.lineTo(-.75,-.1);s.quadraticCurveTo(.3,-.7,1.2,0);return new THREE.ExtrudeGeometry(s,{depth:.16,bevelEnabled:false,curveSegments:8}).translate(0,0,-.08)}
function plaqueArc(w,h){const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,h);s.absarc(0,h,w/2,0,Math.PI,false);s.closePath();return new THREE.ShapeGeometry(s,8)}
function halle(R,s,P,V){const cx=s*28,ouvert=s>0;const T=R.sous(cx,0,0),L=34;
 T.add(mur(18.6,16.6,1.4,[{x:0,w:15,h:6.6}],24,(q,W,H)=>{q.lineTo(W/2,H-4);q.quadraticCurveTo(W*.32,H-.6,0,H+1.4);q.quadraticCurveTo(-W*.32,H-.6,-W/2,H-4)}),P,mat4(0,ouvert?0:0,0),CL,{ao:.2,aoH:4});
 T.add(arc(7.5,8.3,.6,0,Math.PI,28),P,mat4(0,6.6,.8),CL);T.add(arc(8.3,8.5,.5,0,Math.PI,28),'ville_or',mat4(0,6.6,.8));
 // vitrage rayonnant (couronne si la halle est ouverte au train)
 T.add(arc(ouvert?5.7:0.02,7.5,.08,0,Math.PI,28),V,mat4(0,6.6,-.3),0xffb052);if(!ouvert)T.box(V,0,0,-.3,15,6.6,.1,0,0xffb75e);
 for(let i=0;i<=12;i++){const a=i/12*Math.PI,r0=ouvert?5.6:.5,l=7.5-r0;T.box('metal',Math.cos(a)*r0,6.6+Math.sin(a)*r0,-.15,.14,l,.24,0,FER,{rz:a-Math.PI/2})}for(const r of ouvert?[5.6]:[2.6,5.2])T.add(arc(r,r+.2,.3,0,Math.PI,24),'metal',mat4(0,6.6,-.15),FER);T.box('metal',0,6.45,-.1,15,.3,.4,0,FER);
 T.add(etoile(8,.7,1.5,.3),'ville_or',mat4(0,15.9,.9));T.box(P,0,17.6,0,1.6,1.4,1.6,0,CL);T.add(tour([[.7,0],[.8,.5],[.35,1.6],[.08,3]],8),'ville_or',mat4(0,19,0));for(const e of[-1,1]){T.box(P,e*9.1,0,.3,1.9,13.6,2.2,0,CL);T.box(P,e*9.1,13.6,.3,2.4,.5,2.7,0,CL);T.add(tour([[.75,0],[.9,.5],[.8,1.1],[.3,1.7],[.08,2.6]],8),'ville_or',mat4(e*9.1,14.1,.3))}
 // murs et voûte de verre sur fermes de fer
 for(const e of[-1,1])T.box('platre',e*9,-2,-L/2-.6,.8,10.6,L,0,0xf0dcb6);
 const v=new THREE.CylinderGeometry(9.2,9.2,L,20,1,true,-Math.PI/2,Math.PI).rotateX(-Math.PI/2);T.add(v,V,mat4(0,6.9,-L/2-.6),0xb87434);
 const w=new THREE.CylinderGeometry(9.0,9.0,L,20,1,true,-Math.PI/2,Math.PI).rotateX(-Math.PI/2);const ix=w.index.array;for(let i=0;i<ix.length;i+=3){const t=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=t}T.add(w,V,mat4(0,6.8,-L/2-.6),0xd98a42);
 for(let i=0;i<7;i++){T.add(arc(8.55,9.4,.3,0,Math.PI,18),'metal',mat4(0,6.8,-2.5-i*5),FER);if(ouvert){T.box('metal',0,8.6,-2.5-i*5,17,.12,.12,0,FER);T.sph('ville_lampe',-1.2,7.6,-2.5-i*5,.3,.34,.3,8);T.sph('ville_lampe',4,7.6,-2.5-i*5,.3,.34,.3,8)}}
 T.box('pierre',0,-1,-L-.4,18,17,.6,0,0x9a7b58);if(ouvert)T.box('lisse',-3.3,.5,-L-.05,4.6,6,.1,0,0x0b0d12)}
export function creerGare(scene){const g=new THREE.Group(),f=new THREE.Group();g.name='gare';f.name='gare:fin';scene.add(g,f);horloges.length=0;const A=new Lot(g,{name:'gare',alias:{boisPeint:'vernis',pierre:'pierreBlanche',platre:'pierreBlanche',lisse:'vernis'}}),B=new Lot(f,{name:'escalier',alias:{lisse:'vernis',terre:'dalle',calcaire:'pierreBlanche',bois:'vernis'}});const RA=new Rep(A),RB=new Rep(B);escalier(f,RB);esplanade(g,RB);gare(g,RA);quai(RB);jardin(RB);
 A.fin();B.fin();
 // aiguilles
 const ga=new THREE.BoxGeometry(1,1,1).translate(0,.4,0),I=new THREE.InstancedMesh(ga,M('lisse'),horloges.length*2+1);{const c=new Float32Array(ga.attributes.position.count*3).fill(1);ga.setAttribute('color',new THREE.BufferAttribute(c,3))}I.name='gare:aiguilles';I.frustumCulled=false;const col=new THREE.Color();for(let i=0;i<I.count;i++)I.setColorAt(i,col.set(i===I.count-1?0xc23a22:0x141a24));g.add(I);
 const pos=horloges.map(([x,y,z,r],i)=>i===0?[X+x,Y+y,-253+z,r]:[X+(i===1?-14.6:14.6)+x,Y+y,-253-1.6+z,r]);const m=new THREE.Matrix4(),q=new THREE.Quaternion(),P=new THREE.Vector3(),S=new THREE.Vector3(),ax=new THREE.Vector3(0,0,1);
 const heure=(G)=>{const u=G.time/90,min=-u*Math.PI*.5,h=-Math.PI*2/3+min/12;pos.forEach(([x,y,z,r],i)=>{for(const[k,a,l,w,d]of[[0,h,r*.55,r*.13,.32],[1,min,r*.86,r*.085,.4]]){q.setFromAxisAngle(ax,k?-min:-(Math.PI*4/3+min/12));I.setMatrixAt(i*2+k,m.compose(P.set(x,y,z+d),q,S.set(w,l,.08)))}});const t=Math.floor(G.t)+Math.min(1,(G.t%1)*8);q.setFromAxisAngle(ax,-t/60*Math.PI*2);const c=pos[0];I.setMatrixAt(I.count-1,m.compose(P.set(c[0],c[1],c[2]+.48),q,S.set(.07,c[3]*.95,.05)));I.instanceMatrix.needsUpdate=true};
 return{g,f,heure}}
// ---- le quai : terrasse surélevée le long de la voie
export const QUAI={rail:63.0,quai:63.45,x:264.7,bout:-219};
function quai(R){const P='pierreBlanche',q=QUAI;for(let i=0;i<5;i++)R.box(P,259.0+i*.42,Y-.5,-234.5,.44,.5+.29*(i+1),25,0,i%2?CL:0xe6d6b4);
 R.box('dalle',261.85,Y-1,-252,1.7,2.45,64,0,0xf3e6cc);R.box('dalle',260,Y-1,-266,2.4,2.45,34,0,0xf3e6cc);R.box('lisse',262.55,q.quai,-252,.22,.03,64,0,0xf2c14a);
 // ballast, traverses, rails
 R.box('terre',q.x,Y-1.5,-252,4.1,2.1,66,0,0xa09484);for(let z=-220;z>-286;z-=.75)R.box('bois',q.x,Y+.6,z,2.5,.2,.26,0,0x7a5c44);for(const s of[-1,1])R.box('metal',q.x+s*.76,Y+.8,-252,.09,.2,66,0,0xcfd6dc);
 // tête de voie : mur, heurtoir, vases
 R.box(P,q.x,Y-2,-217.6,6.4,4.2,1.8,0,CL,{ao:.25});R.box(P,q.x,Y+2.2,-217.6,7,.35,2.3,0,CL);for(const s of[-1,1]){R.box('vernis',q.x+s*.8,Y+1.6,-219.1,.7,.7,.5,0,0xb93a26);R.cyl('metal',q.x+s*.8,Y+1.95,-219.35,.3,.3,.35,12,0xd8dce0,{rx:-Math.PI/2});R.add(tour([[.35,0],[.3,.2],[.62,.8],[.75,1.05],[.6,1.05]],12),P,mat4(q.x+s*2.6,Y+2.55,-217.6),CL);R.sph('feuillage',q.x+s*2.6,Y+3.9,-217.6,.75,.6,.75,8,0x6f9444)}
 // second quai et mur de fond avec lampadaires
 R.box('dalle',269.2,Y-2,-251,4.6,3.45,66,0,0xf0e0c4);R.box('calcaire',271.9,Y-4,-234,.9,8.6,33,0,0xf2e2c2,{ao:.2});R.box(P,271.9,Y+4.6,-234,1.3,.35,33.4,0,CL);for(let i=0;i<5;i++){const z=-221-i*6.4;R.box(P,271.5,Y-1,z,1.2,6.1,1.2,0,CL);lampadaire(R.sous(269.4,Y+1.45,z),5.2,3)}
 lampadaire(R.sous(261.4,Y+1.45,-214.5),5.4,4);lampadaire(R.sous(260.9,Y+1.45,-245.5),5.4,4);
 // banc, malles
 for(const z of[-229,-242]){R.box('bois',260.6,Y+1.9,z,.5,.08,2.2,0,0xa9743f);for(const e of[-.8,.8])R.box('metal',260.6,Y+1.45,z+e,.45,.45,.08,0,FER)}
 for(const[x,z,a,b,c,k]of[[260.7,-238,.9,.6,.6,0x8a5632],[260.75,-237.9,.7,.4,.45,0xb98a4a]])R.box('bois',x,Y+1.45+(k===0xb98a4a?.6:0),z,a,b,c,.2,k)}
