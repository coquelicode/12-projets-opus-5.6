// GPU-skinned instancing. Instance state lives in one float texture (4 texels each: xyz heading | rowA rowB blend scale | width palette seed headScale | head yaw, head pitch, floor(cloth sway*63)+pole lean, floor(flame*64)+gait phase)
// rows < 0 = pose solved on the CPU this sub-frame (uLive, slot = -row-1). State uploaded once per sub-frame; every (part, LOD, pass)
// batch only stores a list of instance ids. Bone matrices are read from the clip texture (linear filtering in time).
import * as THREE from 'three'; import { NOISE_GLSL } from '../lib/noise.js'; import { bakeClips, TEXW, ROWS } from './anim.js'; import { WEAPONS, GEAR } from './weapons.js'; import { B } from './sdf.js'; import { PAL } from './palette.js'; import { NEG_PARS, NEG_SET, NEG_END } from './neg.js';
export const MAXI = 4608, IW = 64 * 4, LIVE = 8, IH = MAXI / 64;
const SKIN = /* glsl */`
#define texelF texelFetch
uniform highp sampler2D uClips, uInst, uLive; uniform highp sampler2D uPal; uniform float uTime, uWind; uniform vec2 uClipSize;
attribute vec4 aMat, aSI, aSW; attribute float iId;
void c_bone(float bone, float row, out vec4 a, out vec4 b, out vec4 c){ if(row<-.5){ ivec2 q=ivec2(int(bone+.5)*3,int(-row-.5)); a=texelFetch(uLive,q,0); b=texelFetch(uLive,q+ivec2(1,0),0); c=texelFetch(uLive,q+ivec2(2,0),0); return; } float y=(row+.5)/uClipSize.y, x=bone*3.+.5; a=textureLod(uClips,vec2(x/uClipSize.x,y),0.); b=textureLod(uClips,vec2((x+1.)/uClipSize.x,y),0.); c=textureLod(uClips,vec2((x+2.)/uClipSize.x,y),0.); }
void c_acc(float row, float k, inout vec4 A, inout vec4 B, inout vec4 C){ for(int i=0;i<NBONE;i++){ float w=aSW[i]; if(w<.002) continue; vec4 a,b,c; c_bone(aSI[i],row,a,b,c); A+=a*w*k; B+=b*w*k; C+=c*w*k; } }
uniform vec3 uCamP; mat3 cM,cH,cW; float cPole; vec3 cT; vec4 I0,I1,I2,I3; float cHat,cHW; vec3 cRest; float cOff;
void c_setup(){ int id=int(iId+.5); ivec2 q=ivec2((id&63)*4,id>>6); I0=texelFetch(uInst,q,0); I1=texelFetch(uInst,q+ivec2(1,0),0); I2=texelFetch(uInst,q+ivec2(2,0),0); I3=texelFetch(uInst,q+ivec2(3,0),0); cHat=0.; cHW=0.; cW=mat3(1.); cPole=(abs(aSI.x-BWEAP)<.5&&fract(I3.z)>.004)?fract(I3.z):0.; if(cPole>0.){ float s=abs(I2.z)*61.; float m=cPole*1.25*(1.+.16*sin(uTime*(.9+fract(s)*1.1)+s*3.)), d=(fract(s*1.7)>.5?1.5708:-1.5708)+.8*sin(s*7.1)+.25*sin(uTime*(.6+.5*fract(s*3.1))+s); vec3 ax=vec3(cos(d),0.,sin(d)); float c=cos(m),q0=sin(m),k=1.-c; cW=mat3(c+ax.x*ax.x*k,ax.z*q0,ax.x*ax.z*k, -ax.z*q0,c,ax.x*q0, ax.x*ax.z*k,-ax.x*q0,c+ax.z*ax.z*k); } for(int i=0;i<4;i++){ float bi=aSI[i]; if(abs(bi-BHAT)<.5) cHat+=aSW[i]; if(abs(bi-BHEAD)<.5) cHW+=aSW[i]; } { float s=I2.z*77.; vec2 e=vec2(I3.x,I3.y)*min(cHW+cHat,1.); vec2 t=cHat*vec2(sin(s*3.1),sin(s*5.7+1.))*.13; float a=e.x, b=e.y+t.x, c=t.y; float ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b),cc=cos(c),sc=sin(c); cH=mat3(ca,0.,-sa,0.,1.,0.,sa,0.,ca)*mat3(1.,0.,0.,0.,cb,sb,0.,-sb,cb)*mat3(cc,sc,0.,-sc,cc,0.,0.,0.,1.); } cOff=step(I2.z,-.0001); I2.z=abs(I2.z);
  vec4 A=vec4(0.),B=vec4(0.),C=vec4(0.); c_acc(I1.x,1.-I1.z,A,B,C); if(I1.z>.001) c_acc(I1.y,I1.z,A,B,C);
  float sw=aSW.x+aSW.y+aSW.z+aSW.w; if(NBONE<4){ float s=aSW.x+aSW.y; A/=s; B/=s; C/=s; }
  float ch=cos(I0.w),sh=sin(I0.w); vec3 sc=vec3(I1.w*I2.x,I1.w,I1.w*mix(1.,I2.x,.8)); // width variation
  mat3 S=mat3(A.x,B.x,C.x,A.y,B.y,C.y,A.z,B.z,C.z); mat3 Ry=mat3(ch,0.,-sh,0.,1.,0.,sh,0.,ch); mat3 D=mat3(sc.x,0.,0.,0.,sc.y,0.,0.,0.,sc.z);
  cM=Ry*D*S; cT=I0.xyz+Ry*(sc*vec3(A.w,B.w,C.w)); }
vec3 c_rest(vec3 p){ int m=int(aMat.x+.5); cRest=p; float sd=I2.z*91.7;
  if(m==25){ float u=p.x/.93,t=uTime; p.z+=u*(.13*sin(u*4.6-t*5.6+sd)+.07*sin(u*9.+p.y*5.-t*9.+sd*2.))*(.5+.5*uWind)+.03*sin(u*17.+p.y*4.+sd)*u; p.y-=.26*u*u*(1.15-.4*uWind)+.05*u*sin(u*4.-t*4.6+sd); p.x*=.84-.05*sin(t*3.+sd); }
  if(cPole>0.){ if(p.y>0.) p.y*=.80+.30*fract(sd*1.37); p.x+=.022*p.y*p.y*sin(sd*3.); p.z+=.022*p.y*p.y*cos(sd*5.); p=cW*p; }
  #ifdef HEADPART
    p=(p-vec3(0.,1.50,-.01))*I2.w+vec3(0.,1.50,-.01); if(cHat>.5){ float s=I2.z*77.; vec3 c=vec3(0.,1.67,-.01); p=(p-c)*vec3(1.+.07*sin(s*7.3),1.+.10*sin(s*4.1),1.+.07*sin(s*8.9))+c; } p=cH*(p-vec3(0.,1.52,-.012))+vec3(0.,1.52,-.012);
  #endif
  { // cloth lags behind the body: hems swing after the hips (delayed gait phase), trail with speed, sleeves and shirts flutter
    float am=floor(I3.z)/63., ph=fract(I3.w)*6.28318, sk=0.; for(int i=0;i<4;i++) if(abs(aSI[i]-BSKF)<.5||abs(aSI[i]-BSKB)<.5) sk+=aSW[i];
    if(sk>.01){ float d=clamp(1.02-p.y,0.,1.)*1.3, lag=d*1.7; p.x+=(am*.075*sin(ph-1.1-lag)+uWind*.012*sin(uTime*2.3+sd-lag*2.))*d; p.z+=(am*(.060*sin(2.*ph-.9-lag)-.085*am)+uWind*.016*sin(uTime*3.1+sd*1.7-lag*3.+p.x*5.))*d; float a=atan(p.x,p.z); float r=(am*.030+.006*uWind)*d*sin(a*5.+sd-ph*1.-uTime*4.); p.x+=sin(a)*r; p.z+=cos(a)*r; }
    if(m==2||m==4||m==15){ float w=(m==2?1.:.45)*(.35*uWind+am)*(1.-cHW); vec3 q=p*vec3(17.,15.,19.); float f=sin(q.x+q.y*.7-uTime*11.+sd)+.6*sin(q.y*1.7-q.z+uTime*17.+sd*2.); p+=vec3(.35*sign(p.x),-.25,-.9)*w*.0065*f; } }
  if(m==21){ float x=p.x; float a=x*.13*uWind; p.z+=a*sin(x*5.-uTime*8.5+sd+p.y*1.3)+a*.5*sin(x*9.+p.y*3.-uTime*13.+sd); p.y-=.16*x*x*(1.-.5*uWind)+a*.25*sin(x*4.-uTime*7.+sd); p.x*=.93-.05*sin(uTime*6.+sd); }
  if(m==20){ float h=max(p.y-.52,0.); p.x+=h*(.20*sin(uTime*15.-h*7.+sd)+.09*sin(uTime*27.-h*13.+sd*3.)); p.z+=h*(.18*cos(uTime*13.-h*6.+sd*2.)+.08*cos(uTime*24.-h*12.+sd)); p.y+=h*.28*sin(uTime*19.+sd)+h*.1*sin(uTime*31.+sd*2.); float fl=cOff>.5||distance(I0.xyz,uCamP)<60.?0.:floor(I3.w)/64.; /* the leaf-shaped mesh flame only exists far away */ p=mix(vec3(0.,.5,0.),p,fl); }
  return p; }
`;
const s2 = m => { const f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f(s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + NEG_PARS).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + NEG_END + 'if(vM!=20) { totalEmissiveRadiance*=mix(1.,.25,cK); if(vHero<.5) reflectedLight.indirectDiffuse+=vec3(.74,.82,.95)*(uLift*cK*(.30+.70*smoothstep(-.6,.9,normal.y+.35*normal.x))*(.35+2.2*dot(material.diffuseColor,vec3(.33)))); }\n'); }; };
const GHOST = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }); /* the coarse shadow meshes never show in the picture */
const BD = { BWEAP: B.weapon + '.', get BEARPAL() { return PAL.bearer[0] + '.'; }, BHEAD: B.head + '.', BHAT: B.hat + '.', BSKF: B.skF + '.', BSKB: B.skB + '.' };
export function makeMaterials(shared) {
  const bind = (s) => { Object.assign(s.uniforms, shared); };
  const mk = (nb, head) => {
    const m = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0 }); m.defines = { ...(m.defines || {}), NBONE: nb, ...BD }; if (head) m.defines.HEADPART = 1;
    m.onBeforeCompile = s => { bind(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN + `varying vec3 vR,vCol,vCol2; varying vec4 vP; flat varying int vM; varying float vSeed; flat varying float vHero;`)
        .replace('#include <beginnormal_vertex>', `c_setup(); vec3 cr=c_rest(position); vec3 objectNormal=normalize(cM*(cHW+cHat>.01?cH*normal:cW*normal)); if(int(aMat.x+.5)==25){ float u=position.x/.93,t=uTime,sd=I2.z*91.7; float dz=(.13*sin(u*4.6-t*5.6+sd)+u*.6*cos(u*4.6-t*5.6+sd)+u*.63*cos(u*9.+position.y*5.-t*9.+sd*2.))*(.5+.5*uWind)+.51*u*cos(u*17.+position.y*4.+sd); objectNormal=normalize(cM*(cW*normalize(vec3(-dz,-.35*u*cos(u*9.+position.y*5.-t*9.+sd*2.),1.)))); } if(int(aMat.x+.5)==21){ float x=position.x,sd=I2.z*91.7; objectNormal=normalize(cM*normalize(vec3(-(x*.13*5.*cos(x*5.-uTime*8.5+sd+position.y*1.3)+x*.065*9.*cos(x*9.+position.y*3.-uTime*13.+sd))*uWind,-.12*cos(x*5.-uTime*8.5),1.))); }`)
        .replace('#include <begin_vertex>', `vec3 transformed=cM*cr+cT; { int mi=int(aMat.x+.5), pr=int(floor(I2.y+.001))*2; vec4 c1=texelFetch(uPal,ivec2(mi,pr),0), c2=texelFetch(uPal,ivec2(mi,pr+1),0); vCol=c1.rgb; vCol2=c2.rgb; vP=vec4(c1.a,c2.a,aMat.y,0.); vR=position; vM=mi; vSeed=I2.z; vP.w=max(fract(I2.y+.001)-.002,0.); vHero=abs(floor(I2.y+.001)-BEARPAL)<.5?1.:0.; }`)
        .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE_GLSL + /* glsl */`varying vec3 vR,vCol,vCol2; varying vec4 vP; flat varying int vM; varying float vSeed; flat varying float vHero; uniform float uNeg, uLift; uniform float uTime, uWarm; uniform vec3 uSunV, uSunC;
        float cBump(vec3 p,int m,float k1,float k2){ float h=0.; if(k1<=0.) return 0.;
          bool cloth=(m>=2&&m<=6)||(m>=12&&m<=15)||m==23||m==21; vec3 o=vec3(vSeed*37.);
          if(cloth){ h+=k1*(abs(n_v3(p*vec3(15.,8.,15.)+o+n_v3(p*9.)*1.4)-.5)*-.0125+n_v3(p*vec3(34.,17.,34.)+o)*.0050); if(k2>0.) h+=k2*(sin(p.x*900.)*sin(p.y*900.)*.00022+n_v3(p*140.)*.0011); }
          else if(m==1){ h+=k1*n_v3(p*vec3(260.,34.,220.)+o)*.0032; }
          else if(m==0){ h+=k2*n_v3(p*170.)*.0010+k1*n_v3(p*46.+o)*.0010; }
          else if(m==9||m==8||m==7){ h+=k1*n_v3(p*42.+o)*.0030+k2*n_v3(p*190.)*.0012; }
          else if(m==18){ h+=k2*n_v3(p*vec3(170.,9.,170.))*.0020; }
          return h; }
        vec3 cPerturb(vec3 P,vec3 N,float h,float fd){ vec3 sx=dFdx(P),sy=dFdy(P); vec3 r1=cross(sy,N),r2=cross(N,sx); float det=dot(sx,r1)*fd; vec2 g=vec2(dFdx(h),dFdy(h)); vec3 G=sign(det)*(g.x*r1+g.y*r2); return normalize(abs(det)*N-G); }`)
        .replace('#include <map_fragment>', /* glsl */`
        float cPx=max(length(fwidth(vR)),1e-5); float k1=smoothstep(.022,.006,cPx), k2=smoothstep(.0035,.0012,cPx); float cAO=vP.z; float cRough=vP.x; vec3 cCol=vCol; float ax=abs(vR.x), ey=vR.y-1.632;
        float cHB=cBump(vR,vM,k1,k2);
        if(vM==5||vM==14){ // stripes run down the cloth
          float a= vM==5 ? atan(ax-.108,vR.z)*.085 : atan(vR.x,vR.z)*.30; float s=sin(a*230.); float w=fwidth(a*230.); cCol=mix(cCol,vCol2,vP.y*mix(smoothstep(-.25,.25,s),.5,smoothstep(1.2,3.,w))); }
        else if(vM==3||vM==13||vM==15){ float a= vM==3 ? atan(vR.x,vR.z)*38. : vR.x*260.; float s=sin(a)*.5+.5; float w=fwidth(a); cCol=mix(cCol,vCol2,vP.y*mix(smoothstep(.45,.6,s),.45,smoothstep(1.2,3.,w))); }
        else if(vM==21){ vec2 f=vec2(vR.x/1.35,(vR.y-1.05)/1.15); float cr=step(abs(f.x-.5),.075)+step(abs(f.y-.5),.09); float q=step(.5,f.x)==step(.5,f.y)?1.:0.; if(vP.y>.5) cCol=mix(vCol,vCol2,clamp(cr,0.,1.)); else if(vP.y>.1) cCol=mix(vCol,vCol2,q); cCol*=.75+.4*n_v2(vR.xy*4.+vSeed*9.); }
        else if(vM==25){ vec2 q=vec2(vR.x/.93,(vR.y-1.17)/.66); float n=n_v2(q*vec2(5.,4.)+vSeed*31.)+.5*n_v2(q*vec2(17.,13.)+vSeed*11.); if(q.y<.05+.30*(n-.35)*(.45+.55*q.x)||q.x>.98-.26*n*n) discard; cCol=(vSeed<.3333?vec3(.042,.016,.013):vSeed<.6667?vec3(.330,.285,.205):vec3(.040,.062,.098)); cCol*=.55+.55*n_v2(q*vec2(3.,2.)+vSeed*9.)+.18*n; }
        else if(vM==0){ // face paint from the rest pose
          if(vR.y>1.45&&vR.z>0.&&cPx<.03){ float lips=smoothstep(.0085,.004,abs(ey+.0635))*smoothstep(.024,.014,ax)*smoothstep(.070,.082,vR.z); cCol=mix(cCol,cCol*vec3(.88,.50,.46),lips*.75);
            float ck=exp(-pow((ax-.042)/.018,2.)-pow((ey+.026)/.018,2.))+.8*exp(-pow(ax/.012,2.)-pow((ey+.032)/.012,2.)); cCol*=mix(vec3(1.),vec3(1.06,.80,.74),clamp(ck,0.,1.)*.8);
            float beard=vCol2.r*smoothstep(-.030,-.052,ey)*smoothstep(-.02,.03,vR.z)*(1.-lips); cCol=mix(cCol,cCol*vec3(.50,.48,.48),beard*.75); float soc=exp(-pow((ax-.0315)/.018,2.)-pow((ey+.004)/.011,2.)); cCol*=1.-(.30+.25*vCol2.g)*soc; }
          if(vCol2.g>.01){ // sweat and powder soot (hero): smears on brow, cheeks, forearms, with cleaner wet runs
            float s1=n_v3(vR*vec3(26.,15.,26.)+3.7), s2=n_v3(vR*vec3(90.,34.,90.)+9.); float so=smoothstep(.42,.78,s1*.7+s2*.3)+.45*smoothstep(-.045,-.085,ey)*step(1.45,vR.y); float run=smoothstep(.70,.80,n_v3(vec3(vR.x*150.,vR.y*7.,vR.z*60.))); so=clamp(so,0.,1.)*(1.-.6*run); cCol=mix(cCol,cCol*vec3(.30,.27,.26),so*.62*vCol2.g); cRough=mix(cRough,mix(.30,.62,so),vCol2.g); }
          cCol*=.82+.36*n_v3(vR*24.+vSeed*31.); if(vR.y<1.12) cCol*=vec3(.86,.80,.76); }
        else if(vM==16){ vec2 e=vec2(ax-.0315,ey+.0025); float r=length(e); cCol=mix(vec3(.42,.37,.33),mix(vec3(.10,.06,.03),vec3(.07,.10,.12),step(.7,vSeed)),smoothstep(.0068,.0058,r)); cCol=mix(cCol,vec3(.004),smoothstep(.0030,.0022,r)); cCol*=smoothstep(.0135,.006,abs(e.x)*.7+max(e.y,0.)*1.1); cRough=.18; }
        float cloth=step(1.5,float(vM))*(1.-step(15.5,float(vM))); if(cloth>.5||vM==23){ float n1=n_v3(vR*6.+vSeed*50.), n2=k1>0.?n_v3(vR*21.+vSeed*13.):.5; cCol*=mix(1.,.62+.50*n1+.26*n2,.85); float mud=smoothstep(.62,.0,vR.y+(n2-.5)*.35)*step(-.1,vR.y); if(vM==21) mud=0.; cCol=mix(cCol,vec3(.12,.092,.062)*(.6+.8*n1),mud*.72); float sw=smoothstep(.62,.8,n1)*.35; cCol*=1.-sw*.5; }
        if(vM==18) cCol*=.65+.7*n_v3(vR*vec3(60.,5.,60.)+vSeed*9.);
        if(vM==19) cCol*=.55+.6*n_v3(vR*28.+vSeed*20.);
        cCol*=mix(.38+.62*cAO,cAO,.45);
        diffuseColor.rgb=cCol;`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=cRough;`)
        .replace('#include <metalnessmap_fragment>', `float metalnessFactor=(vM==19||vM==11)?.85:0.;`)
        .replace('#include <normal_fragment_maps>', `if(cPx<.022){ normal=cPerturb(-vViewPosition,normal,cHB,faceDirection); }`)
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=cCol*vec3(1.,.355,.062)*vP.w*uWarm*(.45+.55*smoothstep(.6,1.7,vR.y)); if(vM==20){ float h=clamp((vR.y-.48)/.42,0.,1.); totalEmissiveRadiance=mix(vec3(16.,6.5,1.4),vec3(9.,2.1,.25),h)*(.7+.5*sin(uTime*21.+vSeed*50.)*.5+.3); diffuseColor.rgb=vec3(0.); }`)
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
          { float k=vM==16?1.:(vM==19||vM==11)?.30:(vM==0||vM==8||vM==7)?.45:0.; material.specularColor*=k; material.specularColorBlended*=k; material.specularF90*=k; }
          { float th=vM==25?.7:(vM==14||vM==13||vM==2||vM==15)?.10:0.; if(vHero>.5){ ${NEG_SET('(vM==2?.40:.30)', '(vM==2||vM==0?.95:.5)', '(vM==9?.22:vM==10?.3:vM==2?.05:0.)')} } else { ${NEG_SET('(vM==25?.35:vM==0?.05:vM==2?.075:.10)', '(vM==25?.6:.15)', 'th')} if(vM==0){ material.diffuseColor*=mix(1.,.42,cK); } } } // cloth, felt, hair, wood: purely diffuse, no plastic glints, no bright grazing edges`); };
    s2(m); m.customProgramCacheKey = () => 'crowd' + nb + head; return m; };
  const dep = (nb, head) => { const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.defines = { ...(m.defines || {}), NBONE: nb, ...BD }; if (head) m.defines.HEADPART = 1; m.onBeforeCompile = s => { bind(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN).replace('#include <begin_vertex>', 'c_setup(); vec3 transformed=cM*c_rest(position)+cT;'); }; m.customProgramCacheKey = () => 'crowdD' + nb + head; return m; };
  const k = [mk(4, false), mk(4, true), mk(2, false), mk(2, true)], d = [dep(4, false), dep(4, true), dep(2, false), dep(2, true)];
  return { main: (lod, head) => k[(lod > 1 ? 2 : 0) + (head ? 1 : 0)], depth: (lod, head) => d[(lod > 1 ? 2 : 0) + (head ? 1 : 0)], flag: (() => { const f = mk(4, false); f.side = THREE.DoubleSide; return f; })() };
}

export class CrowdRenderer {
  constructor(assets, palTex) {
    this.group = new THREE.Group(); this.assets = assets; // {body:{name:[lod]}, head, weapon}
    const clips = new THREE.DataTexture(bakeClips(), TEXW, ROWS, THREE.RGBAFormat, THREE.FloatType); clips.minFilter = clips.magFilter = THREE.LinearFilter; clips.generateMipmaps = false; clips.needsUpdate = true;
    this.inst = new Float32Array(IW * IH * 4); this.instTex = new THREE.DataTexture(this.inst, IW, IH, THREE.RGBAFormat, THREE.FloatType); this.instTex.minFilter = this.instTex.magFilter = THREE.NearestFilter; this.instTex.needsUpdate = true;
    this.live = new Float32Array(TEXW * 4 * LIVE); this.liveTex = new THREE.DataTexture(this.live, TEXW, LIVE, THREE.RGBAFormat, THREE.FloatType); this.liveTex.minFilter = this.liveTex.magFilter = THREE.NearestFilter; this.liveTex.needsUpdate = true;
    this.uni = { uClips: { value: clips }, uLive: { value: this.liveTex }, uInst: { value: this.instTex }, uPal: { value: palTex }, uTime: { value: 0 }, uWind: { value: 1 }, uWarm: { value: 1 }, uNeg: { value: 0 }, uLift: { value: 0 }, uCamP: { value: new THREE.Vector3() }, uClipSize: { value: new THREE.Vector2(TEXW, ROWS) }, uSunV: { value: new THREE.Vector3() }, uSunC: { value: new THREE.Vector3() } };
    this.mats = makeMaterials(this.uni); this.geoCache = new Map(); this.batches = new Map(); this.meshes = [];
  }
  base(kind, name, lod) { const k = kind + name + lod; let g = this.geoCache.get(k); if (g) return g; const a = this.assets[kind][name][lod]; g = { position: new THREE.BufferAttribute(a.pos, 3), normal: new THREE.BufferAttribute(a.nor, 4, true), aMat: new THREE.BufferAttribute(a.mat2 || (a.mat2 = (() => { const f = new Float32Array(a.nv * 2); for (let i = 0; i < a.nv; i++) { f[i * 2] = a.mat[i * 4]; f[i * 2 + 1] = a.mat[i * 4 + 1] / 255; } return f; })()), 2), aSI: new THREE.BufferAttribute(a.si, 4, false), aSW: new THREE.BufferAttribute(a.sw, 4, true), index: new THREE.BufferAttribute(a.tri, 1), nt: a.nt }; this.geoCache.set(k, g); return g; }
  // configure for a cast: reserve id slots per batch. people: [{b,h,w}]
  setCast(people) {
    for (const m of this.meshes) { this.group.remove(m); m.geometry.dispose(); } this.meshes = []; const cnt = {}; people.forEach(p => { for (const [k, n] of [['body', p.b], ['head', p.h], ['weapon', p.w], ['weapon', p.g]]) if (n && this.assets[k][n]) cnt[k + ':' + n] = (cnt[k + ':' + n] || 0) + 1; });
    let total = 0; const L = 5; for (const k in cnt) total += cnt[k] * (L + 4); this.ids = new Float32Array(Math.max(total, 1)); const buf = this.idBuf = new THREE.InstancedInterleavedBuffer(this.ids, 1, 1); buf.setUsage(THREE.DynamicDrawUsage);
    let off = 0; this.slots = {}; for (const key in cnt) { const [kind, name] = key.split(':'), head = kind === 'head'; const s = this.slots[key] = { main: [], shadow: [] };
      for (const pass of ['main', 'shadow']) for (let l = pass === 'main' ? 0 : 1; l < L; l++) { const a = this.base(kind, name, l), g = new THREE.InstancedBufferGeometry(); for (const n of ['position', 'normal', 'aMat', 'aSI', 'aSW']) g.setAttribute(n, a[n]); g.setIndex(a.index); g.setAttribute('iId', new THREE.InterleavedBufferAttribute(buf, 1, off)); g.instanceCount = 0;
        const m = new THREE.Mesh(g, (name === 'banner' || name === 'drape') && pass === 'main' ? this.mats.flag : this.mats.main(l, head)); m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.renderOrder = l - 5; m.castShadow = pass === 'shadow'; const b = { off, n: 0, g, m, nt: a.nt }; off += cnt[key];
        if (pass === 'shadow') { m.material = GHOST; m.receiveShadow = false; m.customDepthMaterial = this.mats.depth(l, head); m.onBeforeShadow = () => { g.instanceCount = b.n; }; m.onBeforeRender = () => { g.instanceCount = 0; }; } s[pass][l] = b; this.group.add(m); this.meshes.push(m); } }
    this.keys = people.map(p => [this.slots['body:' + p.b], this.slots['head:' + p.h], p.w && this.slots['weapon:' + p.w], p.g && this.slots['weapon:' + p.g]].filter(Boolean)); this.all = Object.values(this.slots).flatMap(s => [...s.main, ...s.shadow].filter(Boolean));
  }
  begin() { for (const b of this.all) b.n = 0; }
  push(i, pass, lod) { const K = this.keys[i]; for (let k = 0; k < K.length; k++) { const b = K[k][pass][lod]; this.ids[b.off + b.n++] = i; } }
  counts() { const o = {}; for (const k in this.slots) for (const q of ['main', 'shadow']) this.slots[k][q].forEach((b, l) => { if (b?.n) { const K = k.split(':')[0][0] + q[0] + l; const e = o[K] || (o[K] = [0, 0]); e[0] += b.n; e[1] += Math.round(b.n * b.nt / 1000); } }); return JSON.stringify(o); }
  end() { this.tris = 0; for (const b of this.all) { const sh = b.m.castShadow; b.m.visible = b.n > 0; if (!sh) b.g.instanceCount = b.n; this.tris += b.n * b.nt * (sh ? 2 : 1); } this.idBuf.needsUpdate = true; this.instTex.needsUpdate = true; this.liveTex.needsUpdate = true; }
}
export async function loadAssets() {
  const u = n => new URL(n, import.meta.url); const [J, bin] = await Promise.all([fetch(u('./bodies.json')).then(r => r.json()), fetch(u('./bodies.bin')).then(r => r.arrayBuffer())]); const A = { body: {}, head: {}, weapon: {} };
  for (const k in J) A[J[k].kind][J[k].name] = J[k].lods.map(l => ({ nv: l.nv, nt: l.nt, pos: new Float32Array(bin, l.pos[0], l.nv * 3), nor: new Int8Array(bin, ...l.nor), mat: new Uint8Array(bin, ...l.mat), si: new Uint8Array(bin, ...l.si), sw: new Uint8Array(bin, ...l.sw), tri: new Uint16Array(bin, l.tri[0], l.nt * 3) }));
  for (const k in GEAR) A.weapon[k] = [0, 1, 2, 3, 3].map(d => GEAR[k](d));
  for (const k in WEAPONS) if (k !== 'none') A.weapon[k] = [0, 1, 2, 3, 3].map(d => WEAPONS[k](d)); return A;
}
