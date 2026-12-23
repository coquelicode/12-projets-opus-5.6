// Shared shading for city & props: analytic environment (sky / street canyon / fortress reflections) + "uber" material reading the baked maps.
import * as THREE from 'three'; import { NOISE_GLSL } from '../lib/noise.js'; import { bakeMaps, LAYERS } from './bake.js';
const V = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
export const ENV = { uSunDir: V(0, 1, 0), uSunCol: V(1, 1, 1), uSkyTop: V(), uSkyHor: V(), uGnd: V(), uTime: { value: 0 }, uMat: { value: null }, uCob: { value: null }, uSub: { value: 0 }, uLamp: { value: 0 }, uLampD: { value: .9 }, uGlow: { value: null }, uGlowK: { value: 0 }, uWet: { value: 0 }, uMist: { value: .0050 } };
export function updateEnv(time, ctx) {
  const l = ctx.light; if (l) { ENV.uSunDir.value.set(...l.sunDir).normalize(); ENV.uSunCol.value.set(...l.sunColor).multiplyScalar(l.sunIntensity); ENV.uSkyTop.value.set(...l.skyTop).multiplyScalar(l.skyIntensity); ENV.uSkyHor.value.set(...l.skyHorizon).multiplyScalar(l.skyIntensity); ENV.uGnd.value.set(...l.ground); }
  ENV.uTime.value = (/^T/.test(time.shot.id) ? 0 : time.shot.f0 / 24) + time.st; ENV.uSub.value = time.sub;
}
export function initEnv(ctx) { const m = bakeMaps(ctx.renderer); ENV.uMat.value = m.mat; ENV.uCob.value = m.cob; }
export const ENV_GLSL = NOISE_GLSL + /* glsl */`
uniform vec3 uSunDir,uSunCol,uSkyTop,uSkyHor,uGnd; uniform float uTime,uSub,uLamp,uLampD,uGlowK,uWet,uMist; uniform sampler2D uGlow; uniform highp sampler2DArray uMat; uniform sampler2D uCob;
vec3 envSky(vec3 d,float r){
  float y=clamp(d.y,0.,1.); vec3 c=mix(uSkyHor,uSkyTop,pow(y,.55)); float s=max(dot(d,uSunDir),0.); float k=mix(1.,.35,r);
  c+=uSunCol*(.035*pow(s,5.)+.10*k*pow(s,mix(60.,14.,r)));
  vec3 g=uGnd*(uSunCol*max(uSunDir.y,.0)*.30+uSkyHor*.8); float w=.02+r*.55; return mix(g,c,smoothstep(-w,w,d.y))*.85;
}
// the same, with the big masses of the set blocking the sky
vec3 envAt(vec3 p,vec3 d,float r){
  vec3 c=envSky(d,r); float w=1.+r*14., o=0.; float dy=d.y+.0001;
  if(p.z>79.&&p.z<300.&&abs(p.x)<9.){ float t=(sign(d.x)*8.-p.x)/(abs(d.x)<1e-3?1e-3*sign(d.x):d.x); float hz=p.z+d.z*t; o=max(o,(1.-smoothstep(16.-w,16.+w,p.y+dy*t))*smoothstep(70.,100.,hz)); }
  else if(p.z>17.&&abs(p.x)<30.){ float t=(sign(d.x)*28.-p.x)/(abs(d.x)<1e-3?1e-3:d.x); o=max(o,1.-smoothstep(8.-w*.6,8.+w*.6,p.y+dy*t)); if(d.z>0.){ t=(77.-p.z)/max(d.z,1e-3); o=max(o,(1.-smoothstep(7.-w*.6,7.+w*.6,p.y+dy*t))); } }
  if(d.z<0.&&p.z>0.){ float t=(-3.-p.z)/min(d.z,-1e-3); float hx=p.x+d.x*t; o=max(o,(1.-smoothstep(17.-w,17.+w,abs(hx)))*(1.-smoothstep(27.-w,27.+w,p.y+dy*t))); }
  vec3 g=uGnd*(uSunCol*max(uSunDir.y,0.)*.22+uSkyHor*.7); return mix(c,mix(g,uSkyHor*.17+uSunCol*.008,step(0.,d.y)),o*smoothstep(-.1-r,.1,d.y));
}
vec3 lampC(float h){ return mix(vec3(1.,.33,.075),vec3(1.,.60,.27),h*h)*(uGlowK>0.?exp(min(distance(vWP,cameraPosition),450.)*uMist*.75):1.); }
vec3 streetGlow(vec3 p,vec3 n){ vec2 u=(p.xz+n.xz*3.5)/1440.+.5; float g=texture2D(uGlow,u).r; float f=n_v2(p.xz*.16+vec2(uTime*.35,-uTime*.22))*.65+.35*n_v2(p.xz*.045-vec2(uTime*.12)); f=.22+1.75*f*f; return vec3(1.,.40,.105)*g*f*uGlowK*exp(min(distance(p,cameraPosition),560.)*uMist*.85); }
vec2 envBrdf(float r,float nv){ vec4 a=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float b=min(a.x*a.x,exp2(-9.28*nv))*a.x+a.y; return vec2(-1.04,1.04)*b+a.zw; }
`;
export const SPEC_ENV = /* glsl */`
#include <lights_fragment_end>
{ reflectedLight.directSpecular*=min(gSpec,1.2); vec3 Rv=reflect(-geometryViewDir,geometryNormal); vec3 Rw=normalize((vec4(Rv,0.)*viewMatrix).xyz); vec2 fb=envBrdf(material.roughness,saturate(dot(geometryNormal,geometryViewDir)));
  vec3 F0=mix(vec3(.04),diffuseColor.rgb,metalnessFactor)*gSpec; reflectedLight.indirectSpecular+=envAt(vWP,Rw,material.roughness)*(F0*fb.x+fb.y*gSpec)*gAO; reflectedLight.indirectDiffuse*=gAO; reflectedLight.directDiffuse*=mix(1.,gAO,.35); }
`;
// self-shadowing of the relief applies to the sun only (directional light 0), not to the torches
const SUN_SH = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n#if UNROLLED_LOOP_INDEX == 0\n directLight.color*=mix(.12,1.,gSh);\n#endif');
export const GLOBALS = `vec3 gN; float gR,gM,gAO,gSpec,gSh; `;
// tangent frame from derivatives of uv. n,p in view space
export const TBN = /* glsl */`mat3 tbn(vec3 p,vec3 N,vec2 uv){ vec3 q0=dFdx(p),q1=dFdy(p); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 a=cross(q1,N),b=cross(N,q0); vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float d=max(dot(T,T),dot(B,B)); float k=d<=0.?0.:inversesqrt(d); return mat3(T*k,B*k,N); }
`;
export function hook(mat, { vPars = '', vMain = '', fPars = '', fColor = '', uniforms = {}, key }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, ENV, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n varying vec3 vWP; ${vPars}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n ${vMain}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\n { vec4 w_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n w_=instanceMatrix*w_;\n#endif\n vWP=(modelMatrix*w_).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying vec3 vWP; ${GLOBALS}${ENV_GLSL}${TBN}${fPars}`)
      .replace('#include <color_fragment>', `gN=vec3(0.,0.,1.); gR=.9; gM=0.; gAO=1.; gSpec=1.; gSh=1.; vec3 faceN=normalize(vNormal)*(gl_FrontFacing?1.:-1.);\n#ifndef DOUBLE_SIDED\n faceN=normalize(vNormal);\n#endif\n ${fColor}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <normal_fragment_maps>', 'normal=gN;').replace('#include <lights_fragment_begin>', SUN_SH).replace('#include <lights_fragment_end>', SPEC_ENV);
  };
  mat.customProgramCacheKey = () => key; return mat;
}
export const K = { PLASTER: 0, WINWALL: 1, SLATE: 2, TILE: 3, BRICK: 4, WOOD: 5, ASHLAR: 6, CLOTH: 7, IRON: 8, GLASS: 9, LEAF: 10, STRAW: 11, WINASHLAR: 12, MUD: 13, PAINT: 14 };
const VP = /* glsl */`attribute vec4 aK; attribute vec4 aS; attribute vec3 aC; attribute vec2 aUv; flat varying vec4 vK; flat varying vec2 vS; varying vec2 vUvm; varying vec3 vCol; uniform float uTime;`;
export const SWAY = /* glsl */`{ float sw=aS.w*255./100.; if(sw>0.){ vec3 wp0=(modelMatrix*vec4(position,1.)).xyz; float g=.55+.45*sin(uTime*.6+wp0.z*.05); transformed.z+=sw*(sin(uTime*2.1+wp0.x*1.3+wp0.y*.9)*.10+sin(uTime*3.7+wp0.x*3.1+wp0.z)*.04)*g; transformed.x+=sw*(sin(uTime*1.8+wp0.z*1.1+wp0.y*.8)*.09+sin(uTime*4.3+wp0.z*3.3)*.035)*g; } }`;
const VM = /* glsl */`vK=floor(aK*255.+.5); vS=vec2(aS.x*255./4.,aS.y*255./5.); vUvm=aUv; vCol=aC*aC; ${SWAY}`;
const FP = /* glsl */`
flat varying vec4 vK; flat varying vec2 vS; varying vec2 vUvm; varying vec3 vCol;
const float LS[9]=float[9](${LAYERS.map(l => l[1].toFixed(2)).join(',')});
vec4 mt(int l,vec2 u,vec2 dx,vec2 dy){ return textureGrad(uMat,vec3(u/LS[l],float(l)),dx/LS[l],dy/LS[l]); }
vec4 mt(int l,vec2 u){ return texture(uMat,vec3(u/LS[l],float(l))); }
`;
const FC = /* glsl */`
int k=int(vK.x); float seed=vK.y/255.; vec2 u=vUvm; vec2 dx=dFdx(u),dy=dFdy(u); vec3 alb=vCol; mat3 M=tbn(-vViewPosition,faceN,u); vec3 Vv=normalize(vViewPosition); vec3 Vt=vec3(dot(Vv,M[0]),dot(Vv,M[1]),max(dot(Vv,M[2]),.12));
float dist=length(vViewPosition); vec3 n=vec3(0.,0.,1.); vec2 so=vec2(seed*13.7,seed*7.3); float big=mt(0,(vWP.xz+vWP.y*vec2(.7,-.4))/9.).a, big2=mt(0,(vWP.zx+vWP.y*vec2(.31,.83))/2.7).a;
vec4 t; 
if(k==0||k==1||k==12||k==6){
  int L=(k==0||k==1)?0:1; float w=vS.x,h=vS.y; t=mt(L,u+so,dx,dy); vec3 wall=alb*(.55+.9*t.a)*(.72+.56*big); n.xy=(t.rg*2.-1.)*(L==0?1.6:1.); gR=.93;
  // grime: splash zone, soot under the eaves, rain streaks
  float st=mt(0,vec2(u.x*1.7,u.y*.12)+so).a; float gr=0.;
  if(h>0.){ gr+=.42*smoothstep(2.2,0.,u.y)+.30*smoothstep(h-1.8,h,u.y); } gr+=.55*smoothstep(.50,.72,st)*(h>0.?smoothstep(0.,h,u.y)*.6+.4:.4); wall*=1.-clamp(gr,0.,.75); wall=mix(wall,wall*vec3(.95,.98,1.02),gr);
  if(L==0){ float br=smoothstep(.60,.64,mt(0,u/2.3+so*1.7).a+(big2-.5)*.4)*step(.45,seed); if(br>0.&&dist<90.){ vec4 b=mt(4,u,dx,dy); wall=mix(wall,vec3(.21,.13,.085)*(.4+1.1*b.a),br*.85); n.xy=mix(n.xy,b.rg*2.-1.,br); } }
  alb=wall;
  if(k==1||k==12){
    float bay=max(vK.z/20.,1.),fh=max(vK.w/40.,2.); float nb=max(1.,floor(w/bay+.5)); float b=w/nb; vec2 c=floor(vec2(u.x/b,u.y/fh)); vec2 p=vec2(u.x-(c.x+.5)*b,u.y-(c.y+.5)*fh); float hc=n_hash12(c+seed*71.),hd=n_hash12(c*1.7+seed*31.+5.);
    vec2 hs=vec2(.50,min(.31*fh,1.02)); if(c.y<.5){ hs=vec2(min(b*.36,1.25),.36*fh); p.y+=.14*fh; } bool ok=(c.y+1.)*fh<h+.3&&u.x>0.&&u.x<w&&hd>.06; vec2 a=abs(p);
    if(ok){ float aa=max(length(dx),length(dy));
      if(a.x<hs.x&&a.y<hs.y){ float d=.24; vec2 q=p-Vt.xy/Vt.z*d; vec2 aq=abs(q); n=vec3(0.,0.,1.);
        if(aq.x<hs.x&&aq.y<hs.y){ vec2 g=abs(fract(vec2(q.x/hs.x*.999,(q.y+hs.y)/(2.*hs.y)*(c.y<.5?3.:4.)))-.5)*2.; float mu=max(smoothstep(.86,.9,1.-abs(q.x/hs.x)*1.+0.),0.); mu=max(mu,smoothstep(.80,.86,g.y)); mu=max(mu,step(.93,aq.x/hs.x));
          float fr=clamp(mu,0.,1.)*smoothstep(.35,.05,aa); alb=mix(vec3(.018,.017,.016)*(1.+hc*1.5),vec3(.20,.18,.15),fr*.8); if(hc>.86) alb=vec3(.24,.22,.18)*(.6+.4*step(.1,fract(q.x*4.)))*.6; gR=mix(.16+.2*hd,.8,fr); n.xy=(vec2(hc,hd)-.5)*.10*(1.-fr); gAO=.8; if(uLamp>0.){ float lit=step(uLampD,n_hash12(c*3.1+seed*97.+1.)); float l2=n_hash12(c*5.3+seed*41.); totalEmissiveRadiance+=lampC(l2)*uLamp*lit*(1.-fr)*(.25+1.1*hd*hd)*(1.-.45*aq.y/hs.y)*(l2>.75?smoothstep(-.1,.1,q.x):1.); } }
        else { alb=wall*.55; gAO=.55; if(q.y>hs.y) alb*=.45; }
      } else { float shut=step(.42,n_hash12(vec2(seed*91.,2.)))*step(.12,hc); 
        if(shut>.5&&c.y>.5&&a.x<2.*hs.x+.04&&a.y<hs.y+.03&&b>2.*hs.x+1.0){ vec3 sc=seed<.33?vec3(.13,.16,.16):seed<.66?vec3(.10,.135,.10):vec3(.17,.12,.08); float lv=fract(u.y*14.); alb=sc*(.6+.8*mt(5,u).a)*(1.+.0*lv); n.xy=vec2(0.,(lv-.5)*1.3*smoothstep(.12,.02,aa)); gR=.75; gAO=.9; if(a.x<hs.x+.05||a.x>2.*hs.x) alb*=.45; }
        else if(a.x<hs.x+.17&&a.y<hs.y+.2){ alb=mix(alb,vec3(.36,.32,.255)*(.7+.6*t.a),.75); if(p.y<-hs.y) alb*=1.12; }
        // drip shadow under the sill
        if(p.y<-hs.y-.16&&a.x<hs.x+.2) alb*=mix(.55,1.,smoothstep(-hs.y-.16,-hs.y-1.1,p.y)); }
    }
    if(c.y>.5||h<6.){ float sc=abs(u.y-c.y*fh); if(sc<.10&&seed>.3) { alb=mix(alb,vec3(.35,.31,.25),.6); } }
  }
} else if(k==2||k==3){ t=mt(k,u+so,dx,dy); n.xy=(t.rg*2.-1.)*1.25; alb*=(.35+1.3*t.a)*(.55+.9*big); { float pa=mt(0,(u+so*3.)/5.5).a, pb=mt(0,(u.yx+so)/8.).a; vec2 bl=floor(u/vec2(1.3,.75)+so*9.); float hb=n_hash12(bl); alb*=1.+.55*smoothstep(.56,.60,pa)-.42*smoothstep(.45,.40,pb); alb*=1.+(hb>.88?.38:hb<.10?-.35:0.); } float soot=smoothstep(.52,.75,mt(0,vec2(u.x*1.2,u.y*.15)+so).a); alb*=1.-.45*soot; if(k==3){ float m=smoothstep(.55,.72,big2); alb=mix(alb,vec3(.075,.075,.035)*(.5+t.a),m*.6); } gR=k==2?.50+.25*t.a:.88; gAO=.6+.4*smoothstep(0.,.6,t.b); }
else if(k==4){ t=mt(4,u+so,dx,dy); n.xy=t.rg*2.-1.; alb*=(.4+1.2*t.a)*(.5+big); if(vS.y>0.) alb*=mix(1.,.35,smoothstep(vS.y-1.,vS.y,u.y)); gR=.95; }
else if(k==5||k==14){ t=mt(5,u+so,dx,dy); n.xy=(t.rg*2.-1.); alb*=(.3+1.4*t.a)*(.7+.6*big2); gR=k==14?.55:.85; if(k==14){ float ch=smoothstep(.58,.66,mt(0,u*3.+so).a+(t.a-.5)*.4); alb=mix(alb,vec3(.20,.15,.10)*(.4+1.2*t.a),ch); gR=mix(gR,.9,ch);} }
else if(k==7){ t=mt(7,u+so,dx,dy); n.xy=(t.rg*2.-1.)*1.5; alb*=(.6+.8*t.a)*(.75+.5*big); gR=.95; gSpec=.4; }
else if(k==8){ t=mt(6,u+so,dx,dy); n.xy=(t.rg*2.-1.)*1.2; float ru=smoothstep(.45,.65,mt(0,u*1.3+so).a); alb=mix(alb*(.5+t.a),vec3(.16,.065,.028)*(.4+1.2*t.a),ru*.8); gR=mix(.5,.9,ru); gM=.6*(1.-ru); }
else if(k==9){ vec2 s=vS; vec2 g=abs(fract(vec2(u.x/s.x*2.,u.y/max(.2,s.y)*floor(s.y/.42+.5)))-.5)*2.; float aa=max(length(dx),length(dy)); float mu=max(smoothstep(.90,.93,g.x),smoothstep(.86,.90,g.y)); mu*=smoothstep(.10,.02,aa); float hh=n_hash12(floor(vec2(u.x/s.x*2.,u.y/s.y*floor(s.y/.42+.5)))+seed*77.); alb=mix(vec3(.016),alb,mu); n.xy=(vec2(hh,fract(hh*17.3))-.5)*.16*(1.-mu)+(mt(0,u*.6+so).rg*2.-1.)*.12; gR=mix(.08+.12*hh,.8,mu); gSpec=mix(1.3,1.,mu); if(hh>.93) alb=vec3(.12,.11,.09); totalEmissiveRadiance+=lampC(hh)*uLamp*step(uLampD-.02,n_hash11(seed*517.))*(1.-mu)*(.35+.4*hh); }
else if(k==10){ float v=n_v2(u*18.+seed*50.); alb*=.6+.9*v; gR=.8; gSpec=.25; n.xy=vec2(v-.5,.3)*.8; }
else if(k==11){ t=mt(8,u+so,dx,dy); n.xy=(t.rg*2.-1.)*1.6; alb*=.25+1.5*t.a; gAO=.35+.65*t.b; gR=.8; }
else { t=mt(0,u+so,dx,dy); n.xy=t.rg*2.-1.; alb*=.6+.8*t.a; }
if(uGlowK>0.){ vec3 wn=(vec4(faceN,0.)*viewMatrix).xyz; float up=(k==2||k==3)?.10:1.; totalEmissiveRadiance+=alb*streetGlow(vWP,vec3(wn.x,0.,wn.z))*up*exp(-max(vWP.y-1.5,0.)/3.6)*(1.-.75*abs(wn.y)); }
n.z=sqrt(max(.05,1.-min(.95,dot(n.xy,n.xy)))); diffuseColor.rgb=alb; gN=normalize(M*n);
if(k==7||k==10){ vec3 sv=(viewMatrix*vec4(uSunDir,0.)).xyz; float bk=max(0.,-dot(gN,sv)); gN=normalize(gN+sv*bk*1.35); float tb=smoothstep(0.,.3,bk); if(k==10) diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.50,.15),tb); else diffuseColor.rgb*=1.-.45*tb; }
`;
let uber = null, uberDS = null, depth = null;
export function uberMaterial(ds = false) {
  if (ds ? uberDS : uber) return ds ? uberDS : uber;
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, side: ds ? THREE.DoubleSide : THREE.FrontSide }); m.shadowSide = THREE.DoubleSide;
  hook(m, { vPars: VP, vMain: VM, fPars: FP, fColor: FC, key: 'uber' + ds }); return ds ? uberDS = m : uber = m;
}
export function swayDepth() { if (depth) return depth; depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); depth.onBeforeCompile = s => { s.uniforms.uTime = ENV.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aS; uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SWAY); }; return depth; }
