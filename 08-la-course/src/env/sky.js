// CIEL, HEURE DU JOUR et ENVIRONNEMENTS DE REFLET (agent RENDU).
import * as THREE from 'three';import {U} from './chunks.js';import {clamp,smooth} from '../core/math.js';
const c=(r,g,b)=>new THREE.Color(r,g,b),d3=(x,y,z)=>new THREE.Vector3(x,y,z).normalize();
// valeurs linéaires. zen/mid/hor : dégradé ; horS : horizon côté soleil ; glow : halo ; nua : nuages ; sol : soleil ; amb/ambS : ambiance ciel/sol ; bru/bruS : brume et brume côté soleil
export const JOUR={dir:d3(-.45,.72,.4),zen:c(.028,.125,.47),mid:c(.075,.29,.80),hor:c(.42,.66,.92),horS:c(.62,.76,.90),glow:c(1.0,.86,.62),gk:.55,nua:c(1.34,1.32,1.28),na:.5,sol:c(4.9,4.25,3.35),amb:c(.76,1.07,1.72),ambS:c(1.16,.95,.70),bru:c(.36,.58,.86),bruS:c(.66,.74,.82),expo:.92,mer:c(1,1,1),lum:1.1,kh:5.2};
export const DORE={dir:d3(-.92,.25,.285),zen:c(.08,.26,.64),mid:c(.62,.56,.66),hor:c(1.45,.88,.46),horS:c(2.2,1.10,.38),glow:c(2.8,1.35,.42),gk:1.25,nua:c(2.1,1.30,.86),na:.7,sol:c(5.5,3.2,1.42),amb:c(1.72,1.66,2.02),ambS:c(1.95,1.34,.96),bru:c(.86,.66,.56),bruS:c(1.7,.95,.46),expo:.90,mer:c(.9,.9,.9),lum:2.2,kh:5.0};
export const SOIR={dir:DORE.dir,zen:c(.13,.34,.68),mid:c(1.20,.58,.42),hor:c(2.05,.90,.32),horS:c(2.9,1.15,.28),glow:c(3.6,1.45,.36),gk:1.6,nua:c(2.7,1.22,.72),na:.62,sol:c(5.9,3.05,1.15),amb:c(1.50,1.42,1.84),ambS:c(1.75,1.14,.84),bru:c(1.05,.66,.50),bruS:c(2.1,.98,.40),expo:.90,mer:c(.9,.82,.85),lum:3,kh:4.6};
export const BASCULE=.835; // dans le tunnel
export const SKY_GLSL=`
uniform vec3 uZen,uMid,uHor,uHorS,uGlow,uNua,uSunD;uniform vec4 uCiel;uniform sampler2D uMac;
vec3 cielBase(vec3 d){float y=max(d.y,0.);vec2 a=normalize(d.xz+1e-5),s=normalize(uSunD.xz);float az=dot(a,s)*.5+.5;az*=az;
vec3 h=mix(uHor,uHorS,az*az);float k=1.-exp(-y*uCiel.w);vec3 col=mix(h,uMid,k);col=mix(col,uZen,smoothstep(.12,.95,pow(y,.75)));
float m=max(dot(d,uSunD),0.);col+=uGlow*uCiel.x*(.16*pow(m,5.)+.28*pow(m,40.)+.55*pow(m,350.));return col;}
vec3 ciel(vec3 d,float nu){vec3 col=cielBase(d);
if(d.y>.015&&nu>0.){vec2 p=d.xz/(d.y+.16);p=mat2(.82,-.57,.57,.82)*p;p.x+=uCiel.z*.0016;vec2 w=texture2D(uMac,p*.045).rg-.5;float f=texture2D(uMac,p*vec2(.06,.17)+w*.2).b,g=texture2D(uMac,p*vec2(.24,.62)+w*.5).g,b=texture2D(uMac,p*.034+vec2(.37,.12)).r;
float n=smoothstep(.34,.86,f*.66+g*.16+(b-.5)*.3)*smoothstep(.47,.66,b)*uCiel.y*1.7*smoothstep(.015,.2,d.y)*(1.-smoothstep(.26,.58,d.y));float m=max(dot(d,uSunD),0.);col=mix(col,uNua*(.78+.35*g)+uGlow*uCiel.x*.5*pow(m,12.),n*.8*nu);}
return col;}`;
export function makeSky(renderer,scene){
 const un={uZen:{value:c(0,0,0)},uMid:{value:c(0,0,0)},uHor:{value:c(0,0,0)},uHorS:{value:c(0,0,0)},uGlow:{value:c(0,0,0)},uNua:{value:c(0,0,0)},uSunD:{value:JOUR.dir.clone()},uCiel:{value:new THREE.Vector4(1,.6,0,0)},uMac:U.uMacro};
 const cur={dir:JOUR.dir.clone(),expo:1,lum:1};for(const k in JOUR)if(JOUR[k].isColor)cur[k]=c(0,0,0);
 const lerpS=(o,a,b,t)=>{for(const k in a)if(a[k].isColor)o[k].lerpColors(a[k],b[k],t);else if(typeof a[k]==='number')o[k]=a[k]+(b[k]-a[k])*t;o.dir.copy(t<.5?a.dir:b.dir)};
 const pose=(o,u)=>{u.uZen.value.copy(o.zen);u.uMid.value.copy(o.mid);u.uHor.value.copy(o.hor);u.uHorS.value.copy(o.horS);u.uGlow.value.copy(o.glow);u.uNua.value.copy(o.nua);u.uSunD.value.copy(o.dir);u.uCiel.value.x=o.gk;u.uCiel.value.y=o.na;u.uCiel.value.w=o.kh};
 const vs=`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`;
 const mat=new THREE.ShaderMaterial({uniforms:un,vertexShader:vs,fragmentShader:SKY_GLSL+`varying vec3 vD;void main(){vec3 d=normalize(vD);vec3 col=ciel(d,1.);float m=dot(d,uSunD);col+=uGlow*(34.*smoothstep(.99984,.99991,m));if(d.y<0.)col=mix(col,uHor*.8,smoothstep(0.,-.2,d.y));gl_FragColor=vec4(col,1.);}`,side:THREE.BackSide,depthWrite:false,depthFunc:THREE.LessEqualDepth,toneMapped:false,fog:false});
 const dome=new THREE.Mesh(new THREE.SphereGeometry(10,24,16),mat);dome.frustumCulled=false;dome.renderOrder=900;dome.name='ciel';scene.add(dome);
 // --- environnements : 3 cartes calculées au chargement, puis fondu étalé (6 faces × niveaux)
 const es=new THREE.Scene(),eu=THREE.UniformsUtils.clone({uZen:un.uZen,uMid:un.uMid,uHor:un.uHor,uHorS:un.uHorS,uGlow:un.uGlow,uNua:un.uNua,uSunD:un.uSunD,uCiel:un.uCiel});eu.uMac=U.uMacro;eu.uSol={value:c(0,0,0)};
 const em=new THREE.ShaderMaterial({uniforms:eu,side:THREE.BackSide,depthWrite:false,vertexShader:`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  // sous l'horizon : sol clair puis ligne de façades, pour que la carrosserie ait quelque chose à refléter
  fragmentShader:SKY_GLSL+`uniform vec3 uSol;varying vec3 vD;void main(){vec3 d=normalize(vD);vec3 col=ciel(d,1.);float a=atan(d.x,d.z);float t=.10+.10*texture2D(uMac,vec2(a*.35,.2)).r+.10*step(.5,texture2D(uMac,vec2(a*.9,.7)).g);float w=smoothstep(t,t-.012,d.y);float lit=.5+.5*dot(normalize(d.xz+1e-4),-normalize(uSunD.xz));vec3 mur=uSol*(.35+.75*lit)*mix(vec3(1.,.9,.72),vec3(.95,.72,.58),step(.55,texture2D(uMac,vec2(a*.6,.45)).r));
  col=mix(col,mur,w);col=mix(col,uSol*vec3(.62,.58,.52),smoothstep(-.01,-.06,d.y));float m=max(dot(d,uSunD),0.);col+=uGlow*7.*smoothstep(.9975,.9995,m);gl_FragColor=vec4(col,1.);}`});
 es.add(new THREE.Mesh(new THREE.SphereGeometry(20,32,24),em));
 let pm=null,maps=[],mix=null,mixMat=null,mixCam=null,mixScene=null,job=0,want=0,have=-1,jobT=0;
 function bake(){pm=new THREE.PMREMGenerator(renderer);const tm=renderer.toneMapping;renderer.toneMapping=THREE.NoToneMapping;for(const s of[JOUR,DORE,SOIR]){pose(s,eu);eu.uSol.value.copy(s.sol).multiplyScalar(.20);maps.push(pm.fromScene(es,0,.1,100))}pm.dispose();renderer.toneMapping=tm;scene.environment=maps[0].texture}
 return{dome,un,cur,bake,maps,
  set(p,tun){if(p<BASCULE)lerpS(cur,JOUR,JOUR,0);else lerpS(cur,DORE,SOIR,smooth(.885,.965,p));if(p>=BASCULE)cur.dir.copy(DORE.dir);pose(cur,un);if(maps.length){const e=p<BASCULE?0:p<.93?1:2;scene.environment=maps[e].texture}},
  time(t){un.uCiel.value.z=t}}}
