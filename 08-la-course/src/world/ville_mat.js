// VILLE — matières propres (préfixe ville_) : tissu urbain, pierre rayée, vitres qui s'allument, or, lointains.
import * as THREE from 'three';
export const loin={value:0};export const soir={value:0};            // 0 = plein jour, 1 = crépuscule (fenêtres allumées)
const HASH=`float vh(vec2 p){p=fract(p*vec2(.1031,.1030)+.017);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vr(float a,float b,float x,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}`;
const patch=(m,f)=>{m.onBeforeCompile=s=>{s.uniforms.uSoir=soir;s.uniforms.uLoin=loin;f(s)};m.customProgramCacheKey=()=>m.name;return m};
const C={};
export const MV={
 // façades, tuiles et enduits de la ville de fond. attribut aT = (u, v, genre, graine). genre 0 façade (u en travées, v en étages), 1 tuiles (mètres), 2 enduit
 get tissu(){return C.t||(C.t=patch(Object.assign(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93}),{name:'ville_tissu'}),s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aT;varying vec4 vT;').replace('#include <begin_vertex>','#include <begin_vertex>\nvT=aT;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vT;uniform float uSoir;float gVerre=0.;vec3 gLueur=vec3(0.);'+HASH)
  .replace('#include <color_fragment>',`#include <color_fragment>
{vec2 p=vT.xy,id=floor(p),f=fract(p);vec2 w=fwidth(p)*.75+1e-4;float g=vT.w,k=vT.z;vec3 base=diffuseColor.rgb;
 if(k<.5){float L=1.-smoothstep(.22,.62,max(w.x,w.y));float h=vh(id+g*91.7),h2=vh(id.yx*3.1+g*37.);float hs=fract(g*7.31);
  vec3 vol=hs<.28?vec3(.105,.285,.46):hs<.5?vec3(.075,.21,.145):hs<.66?vec3(.27,.5,.37):hs<.82?vec3(.21,.1,.05):vec3(.42,.42,.4);vol*=.8+.4*fract(g*13.7);
  vec3 vit=mix(vec3(.018,.032,.05),vec3(.1,.17,.25),smoothstep(.3,.8,f.y)*.8);
  float rdc=step(p.y,1.)*step(0.,p.y);float bout=step(.45,fract(g*3.77));vec3 c=base;
  c*=1.-.10*smoothstep(.35,.0,p.y)-.05*vh(vec2(floor(p.x*5.),g*9.));                       // pied de mur, coulures
  c=mix(c,base*1.16,vr(-.01,.045,f.y,w.y)*.7*step(.5,p.y));c*=1.-.25*vr(.045,.07,f.y,w.y)*step(.5,p.y); // bandeau d'étage et son ombre
  float cad=vr(.29,.71,f.x,w.x)*vr(.17,.85,f.y,w.y),win=vr(.345,.655,f.x,w.x)*vr(.21,.81,f.y,w.y),ouv=vr(.12,.88,f.x,w.x)*vr(.2,.82,f.y,w.y);
  float ferme=step(.74,h),lame=.72+.28*smoothstep(.25,.6,abs(fract(f.y*17.)-.5)*2.);lame=mix(.86,lame,1.-smoothstep(.01,.035,w.y));
  vec3 d=mix(c,base*1.22,cad*.8);d=mix(d,vol*lame,(ouv-cad)>0.?(ouv-cad):0.);
  float croix=max(vr(.488,.512,f.x,w.x),vr(.6,.62,f.y,w.y));vec3 v2=mix(vit,vec3(.6,.56,.48),croix*.8);v2*=1.-.55*vr(.74,.82,f.y,w.y);
  d=mix(d,ferme>.5?vol*lame*1.05:v2,win);float vv=win*(1.-ferme);
  if(rdc>.5&&bout>.5){float o=vr(.1,.9,f.x,w.x)*vr(-.1,.7,f.y,w.y),a=vr(.05,.95,f.x,w.x)*vr(.68,.86,f.y,w.y);vec3 tn=h2<.3?vec3(.55,.09,.05):h2<.6?vec3(.05,.2,.35):h2<.8?vec3(.6,.36,.08):vec3(.08,.26,.17);d=mix(c,vec3(.05,.045,.045)+.05*step(.5,fract(f.x*3.)),o);d=mix(d,tn*(.8+.4*step(.5,fract(f.x*6.))),a);vv=o*.8;}
  vec3 moy=mix(mix(base,vol,.2),vit,.2);diffuseColor.rgb=mix(moy,d,L);gVerre=vv*L;
  float al=step(.52,h2)*(1.-ferme);gLueur=mix(vec3(1.,.55,.2)*.10,vec3(1.,.5+.2*h,.17+.16*h)*(.75+.8*h)*al*vv,L)*uSoir*1.5;}
 else if(k<1.5){float L=1.-smoothstep(.12,.5,w.x*4.);float cnl=abs(fract(p.x*3.6)-.5)*2.,r=fract(p.y*2.4+.5*step(.5,fract(p.x*1.8)));float n=vh(floor(vec2(p.x*3.6,p.y*2.4))+g*17.);
  float n2=vh(floor(p*.55)+g*5.);vec3 d=base*(.62+.5*cnl)*(.8+.38*n)*(1.-.35*smoothstep(.86,1.,r));d=mix(d,base*vec3(.75,.8,.72),step(.86,n2)*.5);diffuseColor.rgb=mix(base*(.86+.12*n2),d,L);}
 else{float n=vh(floor(vec2(p.x*1.6,p.y*.35))+g*3.);diffuseColor.rgb*=.94+.05*n+.06*vh(floor(p*.7)+g*5.);diffuseColor.rgb*=1.-.18*smoothstep(.72,1.,vh(vec2(floor(p.x*2.3),g*11.)))*smoothstep(-.5,3.,p.y);}}`)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.18,gVerre);')
  .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gLueur;')}))},
 // pierre rayée claire / sombre, assises de 1,1 m, joints fins
 get raye(){return C.r||(C.r=patch(Object.assign(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82}),{name:'ville_raye'}),s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=vec3(uv.x,position.y,normal.y);');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vP;uniform float uLoin;'+HASH).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.66)*uLoin*.16;').replace('#include <color_fragment>',`#include <color_fragment>
{float y=vP.y/1.1,w=fwidth(y)+1e-4,b=fract(y*.5);float s=(smoothstep(.5-w*.5,.5+w*.5,b)*(1.-smoothstep(1.-w*.5,1.,b)));s=mix(s,.42,smoothstep(.55,1.1,w))*(1.-smoothstep(.6,.8,abs(vP.z)));
 vec2 q=vec2(vP.x/1.6+.5*step(.5,b),y);float n=vh(floor(q));vec2 fq=fwidth(q)+1e-4,e=min(fract(q),1.-fract(q));float j=1.-min(smoothstep(.0,.012+fq.x,e.x),smoothstep(0.,.02+fq.y,e.y));float L=1.-smoothstep(.1,.35,fq.y);
 vec3 so=diffuseColor.rgb*vec3(.37,.46,.45);diffuseColor.rgb=mix(diffuseColor.rgb,so,s)*(1.+(n-.5)*.2*L)*(1.-j*.38*L);}`)}))},
 // vitrage : couleur de sommet = lumière intérieure le soir ; petits bois en fer
 get vitre(){return C.v||(C.v=patch(Object.assign(new THREE.MeshStandardMaterial({color:0x1b2b38,roughness:.12,metalness:.35,vertexColors:true}),{name:'ville_vitre'}),s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=uv;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;uniform float uSoir;'+HASH).replace('#include <color_fragment>','vec2 cq=vQ/vec2(.95,1.35);vec2 wq=fwidth(cq)+1e-4;vec2 eq=min(fract(cq),1.-fract(cq));float fer=1.-min(smoothstep(.015,.03+wq.x,eq.x),smoothstep(.012,.025+wq.y,eq.y));fer*=1.-smoothstep(.2,.6,max(wq.x,wq.y));diffuseColor.rgb=mix(diffuseColor.rgb*(.7+.6*vh(floor(cq))),vec3(.05,.055,.05),fer);')
  .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{float ha=vh(floor(cq/vec2(3.,2.))+7.),pa=vh(floor(cq)+3.);totalEmissiveRadiance+=vColor.rgb*sqrt(vColor.rgb)*(.02+uSoir*.95)*(.42+.55*ha+.35*pa+.3*(1.-fract(cq.y*.5)))*(1.-fer*.92);}')}))},
 // lampes : globe laiteux, lumineux le soir
 get lampe(){return C.l||(C.l=patch(Object.assign(new THREE.MeshStandardMaterial({color:0xf6efdc,roughness:.4,vertexColors:false}),{name:'ville_lampe'}),s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uSoir;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.72,.36)*(.12+uSoir*2.7);')}))},
 get cadran(){return C.d||(C.d=patch(Object.assign(new THREE.MeshStandardMaterial({color:0xfff6e2,roughness:.35,vertexColors:true}),{name:'ville_cadran'}),s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uSoir;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*vec3(1.,.84,.58)*(uSoir*1.15);')}))},
 get or(){return C.o||(C.o=Object.assign(new THREE.MeshStandardMaterial({color:0xffc241,metalness:.92,roughness:.3,vertexColors:true,emissive:0x7a4200,emissiveIntensity:.32}),{name:'ville_or'}))},
 get orLoin(){return C.p||(C.p=Object.assign(new THREE.MeshStandardMaterial({color:0xffc845,metalness:.9,roughness:.27,vertexColors:true,emissive:0xb06a08,emissiveIntensity:.3}),{name:'ville_orLoin'}))},
 get mont(){return C.m||(C.m=Object.assign(new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}),{name:'ville_mont'}))}
};
export const miennes={ville_raye:'raye',ville_vitre:'vitre',ville_or:'or',ville_lampe:'lampe',ville_cadran:'cadran'};
