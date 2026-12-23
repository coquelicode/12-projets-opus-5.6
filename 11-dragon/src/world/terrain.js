// Terrain : cartes de surface (pentes, horizons d'ombre, couvert), textures de détail, maillage CDLOD instancié, lointains, matière du sol.
import { THREE, U, uni, GLSL_SKY, GLSL_LIGHT, clamp } from '../core.js'; import { VOLCANOES, LAKE, MAP_HALF } from '../layout.js'; import { N, TX, WATER, GLSL_N, GLSL_PARCEL } from './geo.js';
export const MOON_H = [-.541, -.841], SUN_H = [.82, -.572]; // azimuts (x, z) de la lune et du soleil
export const W = { tA: { value: null }, tB: { value: null }, tP: { value: null }, tDet: { value: null }, tRock: { value: null }, tCan: { value: null }, tWav: { value: null }, uMoonTan: { value: .5 }, uSunTan: { value: 0 }, uLava: { value: [0, 0, 0, 0, 0] }, uHeatV: { value: [0, 0, 0, 0, 0] }, uVolc: { value: VOLCANOES.map(v => new THREE.Vector4(v.x, v.z, v.R, v.rc)) }, uPx: { value: .001 }, uTreeFar: { value: new THREE.Vector2(1000, 1400) } };
export function surfacePrograms(bk) {
  const hor = bk.mat(`varying vec2 vUv; uniform sampler2D tH; float H(vec2 p){ return textureLod(tH,p,0.).r; }
    void main(){ vec2 uv=vUv; float h=H(uv)+1.; vec2 md=vec2(${MOON_H})/${2 * MAP_HALF}.,sd=vec2(${SUN_H})/${2 * MAP_HALF}.; float a=-1.,b=-1.; for(int i=0;i<30;i++){ float d=8.*pow(1.185,float(i)); vec2 q=uv+md*d; a=max(a,(H(q)-h)/d); q=uv+sd*d; b=max(b,(H(q)-h)/d); }
      float ao=0.; for(int k=0;k<18;k++){ int r=k/6; float d=r==0?14.:r==1?45.:150.; float t=float(k%6)*1.0472+float(r)*.5; ao+=clamp((H(uv+vec2(cos(t),sin(t))*d/${2 * MAP_HALF}.)-h)/d,-.3,1.2); } gl_FragColor=vec4(a,b,clamp(1.-max(ao/18.,0.)*1.5,.25,1.),1.); }`, { tH: U.tHeight });
  const A = bk.mat(`varying vec2 vUv; uniform sampler2D tR,tHo; float H(ivec2 p){ return texelFetch(tR,clamp(p,ivec2(0),ivec2(${N - 1})),0).r; }
    void main(){ ivec2 p=ivec2(gl_FragCoord.xy); float dx=H(p+ivec2(1,0))-H(p-ivec2(1,0)),dz=H(p+ivec2(0,1))-H(p-ivec2(0,1)); vec4 h=texture2D(tHo,vUv); gl_FragColor=vec4(-dx/${2 * TX}.,-dz/${2 * TX}.,h.r,h.g); }`, { tR: { value: null }, tHo: { value: null } });
  const B = bk.mat(`varying vec2 vUv; uniform sampler2D tR,tHo,tP; void main(){ vec4 r=texelFetch(tR,ivec2(gl_FragCoord.xy),0),p=texelFetch(tP,ivec2(gl_FragCoord.xy),0); float sd=abs(p.r*255.-128.)/8.; float c=p.g>.25?smoothstep(2.5,7.,sd):1.; float f=r.g*c*smoothstep(.72,.5,p.a); gl_FragColor=vec4(f,texture2D(tHo,vUv).b,r.b*smoothstep(.6,.3,p.a),r.a); }`, { tR: { value: null }, tHo: { value: null }, tP: { value: null } });
  // --- détail répétable : herbe, roche, canopée (normale xy, hauteur, teinte) ; hauteur puis normale, un seul programme chacun ---
  const FH = `varying vec2 vUv; uniform sampler2D tHash; uniform int uK; float pv(vec2 p,int n,int s){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); f=f*f*(3.-2.*f); ivec2 j=(i+1)%n; i=i%n; ivec2 o=ivec2(s*17,s*29); return mix(mix(texelFetch(tHash,(i+o)&255,0).r,texelFetch(tHash,(ivec2(j.x,i.y)+o)&255,0).r,f.x),mix(texelFetch(tHash,(ivec2(i.x,j.y)+o)&255,0).r,texelFetch(tHash,(j+o)&255,0).r,f.x),f.y); }
    vec3 wo(vec2 p,int n,int s){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); float a=9.,b=9.,id=0.; for(int k=0;k<9;k++){ ivec2 g=ivec2(k%3-1,k/3-1),c=(i+g+n)%n; vec4 o=texelFetch(tHash,(c*ivec2(3,5)+s)&255,0); vec2 r=vec2(g)+.12+.76*o.xw-f; float d=dot(r,r)*mix(.8,1.7,o.y); if(d<a){ b=a; a=d; id=o.z; } else if(d<b) b=d; } return vec3(sqrt(a),sqrt(b),id); }
    float pf(vec2 u,int n,int s){ return pv(u*float(n),n,s)*.5+pv(u*float(n*2),n*2,s+1)*.27+pv(u*float(n*4),n*4,s+2)*.23; }
    void main(){ vec2 u=vUv; vec2 w=u+vec2(pv(u*8.,8,3),pv(u*8.,8,4))*.075+vec2(pv(u*32.,32,5),pv(u*32.,32,6))*.022; ivec3 n=uK==0?ivec3(17,41,48):uK==1?ivec3(9,23,24):ivec3(11,17,40); if(uK>1) w=u; vec3 a=wo(w*float(n.x),n.x,20),b=wo(w*float(n.y),n.y,37); float s=pf(u,n.z,40),m=pf(u,6,50); vec2 o;
      if(uK==0) o=vec2((1.-a.x)*.20*smoothstep(.3,.7,m)+(1.-b.x)*.22+s*.74,m*.62+s*.38);
      else if(uK==1){ float cr=mix(1.,smoothstep(0.,.05+.22*m,a.y-a.x),smoothstep(.25,.6,m)),c2=mix(1.,smoothstep(0.,.2,b.y-b.x),smoothstep(.65,.35,m)); o=vec2(cr*(.20+a.z*.30)+c2*.14*(.4+b.z)+s*.62,cr*.6+c2*.4*b.z); }
      else if(uK==3){ vec2 z=u+vec2(pv(u*5.,5,3),pv(u*5.,5,4))*.09; float x1=1.-abs(pv(z*13.,13,7)*2.-1.),x2=1.-abs(pv(z*29.,29,8)*2.-1.),x3=1.-abs(pv(z*61.,61,9)*2.-1.); o=vec2(x1*x1*.52+x2*x2*.30+x3*.13+pf(u,48,41)*.10,m); }
      else { float A=max(1.-a.x*a.x*1.5,0.),B=max(.86-b.x*b.x*1.7,0.); o=vec2(max(A,B)*.8+s*.34,A>B?a.z:b.z); } gl_FragColor=vec4(o,0.,1.); }`;
  const FNr = `varying vec2 vUv; uniform sampler2D t; uniform float k; void main(){ ivec2 p=ivec2(gl_FragCoord.xy),n=textureSize(t,0); vec2 a=texelFetch(t,p,0).rg; float x=texelFetch(t,ivec2((p.x+1)%n.x,p.y),0).r-a.x,y=texelFetch(t,ivec2(p.x,(p.y+1)%n.y),0).r-a.x; vec3 q=normalize(vec3(-x*k,-y*k,1.)); gl_FragColor=vec4(q.xy*.5+.5,a); }`;
  const mh = bk.mat(FH, { tHash: { value: bk.hash }, uK: { value: 0 } }), mn = bk.mat(FNr, { t: { value: null }, k: { value: 1 } });
  return { hor, A, B, mh, mn };
}
export function bakeSurfaces(ctx, bk, geo, paths, P) {
  const mip = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 2 }, hor = bk.draw(bk.rt(1024, { type: THREE.HalfFloatType }), P.hor); for (const m of [P.A, P.B]) { m.uniforms.tR.value = geo.raw.texture; m.uniforms.tHo.value = hor.texture; } P.B.uniforms.tP.value = paths.tex;
  W.tA.value = bk.draw(bk.rt(N, { type: THREE.HalfFloatType, ...mip }), P.A).texture; W.tB.value = bk.draw(bk.rt(N, mip), P.B).texture;
  W.tP.value = paths.tex;
  const { mh, mn } = P, th = bk.rt(1024, { type: THREE.HalfFloatType });
  [['tDet', 34], ['tRock', 46], ['tCan', 26], ['tWav', 20]].forEach(([n, k], i) => { mh.uniforms.uK.value = i; bk.draw(th, mh); mn.uniforms.t.value = th.texture; mn.uniforms.k.value = k; W[n].value = bk.draw(bk.rt(1024, { ...mip, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 }), mn).texture; }); th.dispose();
  hor.dispose();
}
export const GLSL_GROUND = /* glsl */`
uniform sampler2D tA,tB,tP,tDet,tRock,tCan,tNoise; uniform float uMoonTan,uSunTan,uPx,uTime; uniform vec3 uCamPos; uniform vec2 uTreeFar;
vec3 grassAlb(vec4 n0,vec4 n1){ vec3 g=mix(vec3(.074,.134,.042),vec3(.155,.182,.060),smoothstep(.3,.72,n1.r)); g=mix(g,vec3(.205,.185,.092),smoothstep(.55,.85,n0.a*.6+n1.a*.45)*.6); return g*(.82+.36*n0.r); }
const vec3 FOR1=vec3(.020,.046,.024),FOR2=vec3(.046,.074,.026);
`;
const FS = /* glsl */`
varying vec3 wp; varying vec3 vL; // vL : lave, chaleur, distance au centre / rc
uniform float uMapHalf; ${GLSL_SKY}${GLSL_LIGHT}${GLSL_GROUND}${GLSL_N}${GLSL_PARCEL}
vec2 vor(vec2 p,int s){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); float a=9.,b=9.,id=0.; for(int k=0;k<9;k++){ ivec2 g=ivec2(k%3-1,k/3-1); float h=h21(i+g,s); vec2 r=vec2(g)+.08+.84*vec2(h,h21(i+g,s+1))-f; float d=dot(r,r); if(d<a){ b=a; a=d; id=h; } else if(d<b) b=d; } return vec2(sqrt(b)-sqrt(a),id); }
void main(){
  vec2 p=wp.xz; vec2 pfw=max(abs(dFdx(p)),abs(dFdy(p))); vec3 V=uCamPos-wp; float dist=length(V); V/=dist; vec2 uv=p/(2.*uMapHalf)+.5; float px=dist*uPx;
  vec4 A=texture2D(tA,uv),B=texture2D(tB,uv),P=texture2D(tP,uv);
  vec4 n0=texture2D(tNoise,p/1870.),n1=texture2D(tNoise,p/213.+.3),n2=texture2D(tNoise,vec2(p.x*.8+p.y*.6,p.y*.8-p.x*.6)/33.);
  vec4 nm=texture2D(tNoise,vec2(p.x*.47-p.y*.88,p.y*.47+p.x*.88)/487.+.6);
  vec4 d1=texture2D(tDet,p/11.),d2=texture2D(tDet,vec2(p.x*.6-p.y*.8,p.y*.6+p.x*.8)/47.);
  vec2 g=A.xy; float sl=length(g); vec3 N=normalize(vec3(g.x,1.,g.y)); float ao=B.g; 
  float nf=exp(-dist/420.); vec2 dn=(d1.xy-.5)*mix(.3,.95,nf)+(d2.xy-.5)*1.05; float tuft=mix(d2.z,d1.z,.35+.4*nf);
  float edge=n2.a*.5+d2.z*.5-.5;
  vec3 alb=grassAlb(n0,n1); if(dist<260.){ vec4 d0=texture2D(tDet,vec2(p.x*.9+p.y*.43,p.y*.9-p.x*.43)/3.1); float n9=exp(-dist/75.)*smoothstep(260.,200.,dist); tuft=mix(tuft,d0.z,n9*.55); dn+=(d0.xy-.5)*n9*.8; } alb*=.42+1.16*tuft; alb*=.80+.42*n2.r; alb=mix(alb,alb*vec3(1.35,1.16,.75),smoothstep(.45,.8,d2.w)*.55); float ro=.86; vec3 em=vec3(0.);
  // --- prés, murets de pierre sèche ---
  float fm=B.b; if(fm>.02){ vec4 pc=parcel(p); float id=pc.y; vec3 fc=alb; float sw=0.;
    if(id<.30){ fc=mix(vec3(.17,.21,.075),vec3(.225,.235,.10),n1.a)*(.75+.5*tuft); sw=1.; } else if(id<.5) fc=vec3(.085,.155,.040)*(.6+.85*tuft)*(.85+.4*n1.r); else if(id<.56){ fc=vec3(.120,.092,.062)*(.6+.8*d2.z); sw=1.6; } else if(id<.78) fc=mix(alb,vec3(.22,.19,.09)*(.6+.8*tuft),.7);
    float per=id<.5?5.5:2.6; float st=sin(pc.z*6.2832/per+(n2.r-.5)*2.); float sa=sw*exp(-px*px*9./(per*per)*4.); fc*=1.+.20*st*sa; dn.y+=st*sa*.10; fm*=smoothstep(.15,.6,fm+edge*.6);
    alb=mix(alb,fc,fm); float w=pc.x-edge*.5; float aa=px*.7; float wl=(1.-smoothstep(.75-aa,.75+aa,w))*min(1.,.9/max(px*.5,.4))*step(.12,fract(id*37.7))*smoothstep(.3,.5,fm); float sha=(1.-smoothstep(.8,3.2,w))*fm; ao*=1.-.55*sha*(1.-wl); alb=mix(alb,alb*vec3(.7,.85,.65),sha); float hg=(1.-smoothstep(1.6+n2.r*3.,2.6+n2.r*3.+aa,w))*smoothstep(.38,.56,n1.a*.55+n2.a*.45)*smoothstep(150.,420.,dist)*smoothstep(.3,.5,fm); alb=mix(alb,vec3(.026,.052,.022)*(.6+n2.a),hg*.85); wl*=1.-hg;
    if(wl>.02){ vec4 rk=dist<500.?texture2D(tRock,p/5.):vec4(.5,.5,.6,.5); alb=mix(alb,vec3(.20,.195,.185)*(.35+1.1*rk.z),wl); dn=mix(dn,(rk.xy-.5)*2.,wl); } }
  { float md=smoothstep(40.,260.,dist),m2=md*exp(-px*px*.6); dn+=(n2.ra-.5)*.42*m2+((n1.ra-.5)*.26+(nm.ra-.5)*.30)*md; float mv=mix(nm.a,n2.a*.55+nm.a*.45,m2/max(md,.01)); alb*=mix(1.,.66+.68*mv,md*.85); float tk=smoothstep(.56,.74,nm.r*.5+n1.a*.5)*(1.-fm*.6)*md; alb=mix(alb,alb*vec3(.60,.72,.62),tk); }
  // --- scories, roche ---
  float steep=smoothstep(.84,1.16,sl+edge*.55); float cin=clamp(B.a*1.25+edge*1.1-.12+smoothstep(.62,.86,sl)*.25*step(.05,B.a),0.,1.); cin=smoothstep(.22,.80,cin+(n2.r-.5)*.35+(d1.z-.5)*.5);
  if(cin>.01){ vec4 rk=texture2D(tRock,p/7.3); vec3 c=mix(vec3(.074,.062,.060),vec3(.200,.088,.058),smoothstep(.28,.72,n1.r*.5+n2.r*.35+n0.a*.15+edge*.2)); c=mix(c,vec3(.155,.125,.085),smoothstep(.55,.8,n2.r)*.5); c*=.40+.75*rk.z+.55*d1.z; alb=mix(alb,c,cin); dn=mix(dn,(rk.xy-.5)*1.2+(d1.xy-.5)*.8,cin); ro=mix(ro,.92,cin); }
  if(steep>.01){ vec2 ruv=abs(N.x)>abs(N.z)*1.1?p.yx*vec2(1.,0.)+vec2(0.,wp.y):p*vec2(1.,0.)+vec2(0.,wp.y); vec4 rk=texture2D(tRock,ruv/vec2(9.,15.)),r2=texture2D(tRock,ruv/vec2(37.,61.)); { float ty=smoothstep(.30,.62,N.y); rk=mix(rk,texture2D(tRock,p/9.),ty); r2=mix(r2,texture2D(tRock,p/41.),ty); } vec3 c=mix(vec3(.085,.080,.082),vec3(.155,.140,.125),r2.w)*(.35+rk.z*.9)*(.6+.6*r2.z); c=mix(c,vec3(.07,.10,.035),smoothstep(.5,.8,n2.r)*.5*N.y); alb=mix(alb,c,steep); dn=mix(dn,(rk.xy-.5)*1.7+(r2.xy-.5)*1.5,steep); ro=mix(ro,.74,steep); }
  // --- forêt : sous-bois près, canopée au loin ---
  float fo=smoothstep(.30,.62,B.r+edge*.35); if(fo>.01){ float far=smoothstep(uTreeFar.x*.55,uTreeFar.y,dist); vec4 c1=texture2D(tCan,p/82.),c2=texture2D(tCan,vec2(p.x*.53+p.y*.85,p.y*.53-p.x*.85)/127.+.31); float mk=smoothstep(.35,.65,nm.a); c1=mix(c1,c2,mk); float fine=exp(-px*px*.16); c1.z=mix(.26+.85*nm.a*nm.a+.40*(n1.a-.35),c1.z,fine); c1.xy=mix(vec2(.5)+(nm.ra-.5)*.32+(n1.ra-.5)*.22,c1.xy,fine); c1.w=mix(nm.r,c1.w,fine); vec3 fl=mix(vec3(.030,.034,.018),vec3(.055,.044,.026),d2.w)*(.6+.8*d1.z); float mixd=smoothstep(.40,.60,n0.r+n1.a*.25-.1); vec3 cc=mix(FOR1,FOR2,smoothstep(.3,.7,c1.w*.6+mixd*.5-.05))*(.25+1.25*c1.z*c1.z)*1.25; alb=mix(alb,mix(fl,cc,far),fo); dn=mix(dn,(c1.xy-.5)*mix(.4,2.6,far),fo); ao*=mix(1.,mix(.42,.35+.8*c1.z,far),fo); }
  // --- chemins et routes ---
  float sd=abs(P.r*255.-128.)/8.; float road=smoothstep(.68,.86,P.g),hw=mix(1.35,2.9,road); float on=smoothstep(.22,.42,P.g); float ln=(1.-smoothstep(hw-px*.6-.35,hw+px*.6+.35,sd+edge*.9*(1.-road*.6)))*on*min(1.,hw*1.6/max(px,.01)); 
  if(ln>.004){ vec3 tc=mix(vec3(.36,.30,.22)*(.62+.6*d1.z),vec3(.115,.112,.118)*(.75+.4*d1.z)+vec3(.05)*smoothstep(.5,.25,abs(sd-2.4)),road); tc*=1.-.35*(1.-road)*smoothstep(.35,.0,abs(sd-.0))*(1.-smoothstep(.2,.8,px)); alb=mix(alb,tc,ln*.92); dn*=1.-ln*.6; ao=mix(ao,1.,ln*.4); }
  // --- laves : sol noirci puis rougeoyant ---
  float lv=vL.x,ht=vL.y; float fp=P.a; float inC=smoothstep(1.02,.55,vL.z); if(lv+ht>.002&&(fp>.05||inC>0.)){ // réseau de craquelures : Voronoi F2-F1 à deux échelles
    vec4 rk=texture2D(tRock,p/13.); float ic=smoothstep(.95,.08,vL.z),fc=smoothstep(.30,.95,fp+edge*.22); float z=max(smoothstep(.12,.62,fp+edge*.35),inC); float hot=max(max(fc,ic)*lv,ic*mix(ic,1.,.55)*ht); alb=mix(alb,vec3(.024,.020,.021)*(.45+rk.z),max(z*smoothstep(0.,.35,lv),ic*ht*.8)*.93);
    if(hot>.01){ vec2 q=p+(vec2(n1.a,texture2D(tNoise,p.yx/197.).a)-.5)*9.+(n2.ra-.5)*1.1; vec2 A1=vor(q/9.7,51),B1=vor(q/3.3+7.,57); float br=smoothstep(.25,.75,nm.r*.5+n1.r*.5+hot*.35-.1); float w1=(.030+.075*hot)*(.7+.9*br),w2=(.022+.060*hot*hot)*(.35+.65*br); float fpx=max(px,min(length(pfw),px*6.)); float a1=fpx/9.7*1.2,a2=fpx/3.3*1.2;
      float l1=(1.-smoothstep(w1*.25,w1+a1,A1.x))*min(1.,1.6*w1/max(a1,1e-4)),l2=(1.-smoothstep(w2*.2,w2+a2+1e-4,B1.x))*min(1.,1.6*w2/max(a2,1e-4))*.62; float h=max(l1,l2)*(.35+.65*hot)*(.86+.14*sin(uTime*1.7+A1.y*30.));
      em+=mix(mix(vec3(.75,.045,.006),vec3(3.6,.72,.07),smoothstep(.15,.55,h)),vec3(7.2,3.1,.55),smoothstep(.60,.98,h))*h*smoothstep(.02,.22,hot)*1.15; // rouge sombre, orange, jaune
      em+=vec3(1.,.105,.012)*hot*(.05+.34*exp(-A1.x*7.)+.13*exp(-B1.x*6.)*br); } // lueur diffuse entre les plaques
  }
  vec3 T=normalize(vec3(1.,-g.x,0.)); N=normalize(N+vec3(dn.x,0.,dn.y)*mix(1.,.9,steep)); 
  float ms=smoothstep(-.05,.07,uMoonTan-A.z),ss=smoothstep(-.03,.05,uSunTan-A.w); float occ=mix(1.,.35,fo*(1.-smoothstep(500.,1000.,dist))); ms*=occ; ss*=occ;
  vec3 c=shade(wp,N,V,alb,ro,0.,ao,ms,ss);
  float bl=pow(max(dot(-V,normalize(uMoonDir+vec3(0.,-.25,0.))),0.),3.),bs=pow(max(dot(-V,uSunDir),0.),3.); float fz=pow(1.-max(dot(N,V),0.),2.)*(1.-steep)*(1.-cin*.7); c+=alb*(uMoonCol*ms*bl*1.1+uSunCol*ss*bs*.8)*fz*(.45+tuft)*1.5; // herbe à contre-jour
  c+=alb*vec3(3.6,1.75,.62)*P.b*P.b*2.4*(1.-ln*.0); 
  gl_FragColor=vec4(c+em,1.); }`;
const Q = 32, L = 6, R0 = 330, MAX = 420;
export function terrainMaterials() {
  const u = uni({ ...W, uRef: { value: new THREE.Vector3() } });
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: `attribute vec4 aT; uniform sampler2D tHeight,tB; uniform float uMapHalf; uniform vec3 uRef; uniform vec2 uTreeFar; uniform vec4 uVolc[5]; uniform float uLava[5],uHeatV[5]; varying vec3 wp,vL;
    float H(vec2 p){ return textureLod(tHeight,p/(2.*uMapHalf)+.5,0.).r; }
    void main(){ float s=aT.z/${Q}.; vec2 q=aT.xy+position.xz*s; float d=length(vec3(q-uRef.xz,uRef.y).xzy); float R=${R0}.*exp2(aT.w); float m=smoothstep(R*.72,R*.96,d); q-=mod(position.xz,2.)*s*m; float y=H(q); d=length(vec3(q-uRef.xz,uRef.y).xzy);
      y+=textureLod(tB,q/(2.*uMapHalf)+.5,aT.w).r*10.5*smoothstep(uTreeFar.x*.8,uTreeFar.y,d); wp=vec3(q.x,y,q.y); vL=vec3(0.,0.,9.); for(int i=0;i<5;i++){ float e=length(q-uVolc[i].xy); if(e<uVolc[i].z*1.35) vL=vec3(uLava[i],uHeatV[i],e/uVolc[i].w); }
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`, fragmentShader: FS });
  const fm = new THREE.ShaderMaterial({ uniforms: uni({ ...W, tF: { value: null } }), vertexShader: `uniform sampler2D tF; varying vec3 wp; void main(){ vec2 q=position.xz; float in_=smoothstep(4110.,4000.,max(abs(q.x),abs(q.y))); wp=vec3(q.x,textureLod(tF,q/26000.+.5,0.).r-in_*26.,q.y); gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`,
    fragmentShader: `varying vec3 wp; uniform sampler2D tF; ${GLSL_SKY}${GLSL_LIGHT}${GLSL_GROUND}${GLSL_N}${GLSL_PARCEL} float H(vec2 u){ return texture2D(tF,u).r; } void main(){ vec2 p=wp.xz,uv=p/26000.+.5; float e=1./512.; vec4 f=texture2D(tF,uv); vec3 V=normalize(uCamPos-wp); vec3 N=normalize(vec3(H(uv-vec2(e,0.))-H(uv+vec2(e,0.)),2.*50.8,H(uv-vec2(0.,e))-H(uv+vec2(0.,e))));
      vec4 n0=texture2D(tNoise,p/1870.),n1=texture2D(tNoise,p/213.+.3); vec4 n3=texture2D(tNoise,p/640.); N=normalize(N+vec3(n3.r-.5,0.,n3.a-.5)*.7); vec3 alb=grassAlb(n0,n1)*.95; vec4 n2=texture2D(tNoise,vec2(p.x*.8+p.y*.6,p.y*.8-p.x*.6)/311.); vec4 pc=parcel(p); float fd=smoothstep(.93,.98,N.y)*(1.-smoothstep(4200.,6500.,length(p))); alb=mix(alb,pc.y<.4?vec3(.19,.21,.085):pc.y<.75?vec3(.085,.155,.045):vec3(.15,.13,.075),fd*.75); alb=mix(alb,vec3(.03,.055,.025),fd*(1.-smoothstep(3.,8.,pc.x))*.8); float fo=smoothstep(.35,.6,f.g+(n1.a-.5)*.7+(n3.r-.5)*.4+smoothstep(.62,.75,n2.r)*.35); alb=mix(alb,mix(FOR1,FOR2,n1.r)*(.6+.9*n2.a),fo); gl_FragColor=vec4(shade(wp,N,V,alb,.9,0.,mix(1.,.8,fo),1.,smoothstep(.0,.12,uSunTan+.05)),1.); }` });
  return { mat, fm, u };
}
export function createTerrain(ctx, geo, M_) {
  const H = geo.H, S0 = Q * TX;
  // bornes de hauteur par tuile
  const mm = []; { let n = N / Q, a = new Float32Array(n * n * 2); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let lo = 1e9, hi = -1e9; for (let y = 0; y <= Q; y += 2) for (let x = 0; x <= Q; x += 2) { const h = H[Math.min(N - 1, j * Q + y) * N + Math.min(N - 1, i * Q + x)]; if (h < lo) lo = h; if (h > hi) hi = h; } a[(j * n + i) * 2] = lo - 6; a[(j * n + i) * 2 + 1] = hi + 18; } mm.push([n, a]); while (n > 2) { const m = n / 2, b = new Float32Array(m * m * 2); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { let lo = 1e9, hi = -1e9; for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { const k = ((j * 2 + y) * n + i * 2 + x) * 2; lo = Math.min(lo, a[k]); hi = Math.max(hi, a[k + 1]); } b[(j * m + i) * 2] = lo; b[(j * m + i) * 2 + 1] = hi; } n = m; a = b; mm.push([n, a]); } }
  const g = new THREE.InstancedBufferGeometry(), pos = new Float32Array((Q + 1) ** 2 * 3), idx = []; for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) pos.set([i, 0, j], (j * (Q + 1) + i) * 3); for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j * (Q + 1) + i, b = a + 1, c = a + Q + 1, d = c + 1; (i + j) & 1 ? idx.push(a, c, b, b, c, d) : idx.push(a, c, d, a, d, b); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); const inst = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); inst.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aT', inst);
  const { mat, fm, u } = M_;
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'terrain'; mesh.frustumCulled = false; mesh.renderOrder = 5; ctx.scene.add(mesh);
  // --- lointains ---
  const M = 150, fp = [], fi = [], id = new Int32Array((M + 1) ** 2).fill(-1); const sx = i => { const t = i / M * 2 - 1; return Math.sign(t) * (Math.abs(t) * 7400 + Math.pow(Math.abs(t), 4) * 5000); }; const vid = (i, j) => { const k = j * (M + 1) + i; if (id[k] < 0) { id[k] = fp.length / 3; fp.push(sx(i), 0, sx(j)); } return id[k]; };
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const X = Math.max(Math.abs(sx(i)), Math.abs(sx(i + 1))), Z = Math.max(Math.abs(sx(j)), Math.abs(sx(j + 1))), x = Math.min(Math.abs(sx(i)), Math.abs(sx(i + 1))), z = Math.min(Math.abs(sx(j)), Math.abs(sx(j + 1))); if (X < 4080 && Z < 4080 && Math.max(X, Z) < 3950 || Math.hypot(x, z) > 11950) continue; const a = vid(i, j), b = vid(i + 1, j), c = vid(i, j + 1), d = vid(i + 1, j + 1); fi.push(a, c, b, b, c, d); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setIndex(fi);
  fm.uniforms.tF.value = geo.far.texture;
  const far = new THREE.Mesh(fg, fm); far.name = 'lointains'; far.frustumCulled = false; far.renderOrder = 6; ctx.scene.add(far);
  const box = new THREE.Box3(), ref = u.uRef.value, arr = inst.array; let n = 0;
  function visit(l, i, j, fr) { const [m, a] = mm[l], sz = S0 * (1 << l), x = i * sz - MAP_HALF + TX / 2, z = j * sz - MAP_HALF + TX / 2, k = (j * m + i) * 2; box.min.set(x, a[k], z); box.max.set(x + sz, a[k + 1], z + sz); if (!fr.intersectsBox(box)) return;
    if (l > 0) { const dx = Math.max(x - ref.x, 0, ref.x - x - sz), dz = Math.max(z - ref.z, 0, ref.z - z - sz), R = R0 * (1 << (l - 1)); if (dx * dx + dz * dz + ref.y * ref.y < R * R) { for (let q = 0; q < 4; q++) visit(l - 1, i * 2 + (q & 1), j * 2 + (q >> 1), fr); return; } }
    if (n < MAX) { arr[n * 4] = x; arr[n * 4 + 1] = z; arr[n * 4 + 2] = sz; arr[n * 4 + 3] = l; n++; } }
  return { mm, update(cam, fr, ground) { ref.set(cam.x, Math.max(0, cam.y - ground), cam.z); n = 0; for (let q = 0; q < 4; q++) visit(L - 1, q & 1, q >> 1, fr); g.instanceCount = n; inst.clearUpdateRanges(); inst.addUpdateRange(0, n * 4); inst.needsUpdate = true; } };
}
