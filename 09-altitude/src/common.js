// Shared uniforms and GLSL that every surface in the world uses: one sun, one air.
import * as THREE from 'three';
import { X0, X1, Z0, Z1, HALO, CAVE, CENOTE } from './path.js';

export const SUN_EL = 13.2 * Math.PI / 180, SUN_AZ = 18 * Math.PI / 180;
export const sunDir = new THREE.Vector3(Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), -Math.cos(SUN_AZ) * Math.cos(SUN_EL));
export const G = {
  uTime: { value: 0 }, uSunDir: { value: sunDir }, uSunCol: { value: new THREE.Color(9, 6.4, 3.9) },
  uMapA: { value: null }, uMapB: { value: null }, uSky: { value: null }, uN3: { value: null }, uDet: { value: null }, uTab: { value: null },
  uRect: { value: new THREE.Vector4(X0, Z0, 1 / (X1 - X0), 1 / (Z1 - Z0)) },
  uHalo: { value: new THREE.Vector4(HALO.x, HALO.y, HALO.z, HALO.R) }, uHaloR: { value: HALO.r },
  uPlayer: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2(.8, -.6) },
  uFlow: { value: 0 }, uCloudCover: { value: 1 }
};
export const COMMON = /* glsl */`
uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform sampler2D uMapA; uniform sampler2D uMapB; uniform sampler2D uSky;
uniform highp sampler3D uN3; uniform sampler2D uDet; uniform sampler2D uTab; uniform vec4 uRect; uniform vec4 uHalo; uniform float uHaloR; uniform vec3 uPlayer; uniform float uFlow;
#define CLOUD_LO 690.0
#define CLOUD_HI 905.0
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
vec2 h22(vec2 p){vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.xx+p3.yz)*p3.zy);}
vec2 mapUV(vec2 xz){return (xz-uRect.xy)*uRect.zw;}
vec2 skyUV(vec3 d){float a=atan(d.x,-d.z)/6.2831853+.5;float e=asin(clamp(d.y,-1.,1.))/1.5707963;return vec2(a,.5+.5*sign(e)*sqrt(abs(e)));}
vec3 skyCol(vec3 d){return textureLod(uSky,skyUV(d),0.).rgb;}
// low cloud field, shared by the ray-march and by the shadows it throws on the land
float cloudCover(vec2 xz){
  float n=textureLod(uN3,vec3(xz*.00021+uTime*.00012,.37),0.).r*.65+textureLod(uN3,vec3(xz*.0007-uTime*.0002,.71),0.).r*.35;
  float deck=smoothstep(-650.,300.,xz.y);
  return clamp(n*1.25-.52+deck*.62,0.,1.);
}
float haloShade(vec3 p){
  // where does the ray to the sun cross the plane of the ring?
  vec3 n=normalize(vec3(uSunDir.x,0.,uSunDir.z));
  float t=dot(uHalo.xyz-p,n)/dot(uSunDir,n);
  if(t<0.)return 1.;
  vec3 q=p+uSunDir*t-uHalo.xyz; float d=abs(length(q)-uHalo.w); float w=12.+t*.012;
  return smoothstep(uHaloR*.95-w,uHaloR*.95+w,d);
}
float sunVis(vec3 p){
  vec2 uv=mapUV(p.xz); float v=1.;
  if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){float s=textureLod(uMapA,uv,0.).g;v=smoothstep(-5.,9.,p.y-s);}
  if(v<=0.)return 0.;
  if(p.y<CLOUD_LO){vec2 c=p.xz+uSunDir.xz/uSunDir.y*(CLOUD_LO-p.y)*.35;v*=1.-.62*smoothstep(.12,.55,cloudCover(c))*smoothstep(400.,-700.,p.z);}
  return v*haloShade(p);
}
float skyVis(vec3 p){
  vec2 uv=mapUV(p.xz); if(uv.x<=0.||uv.x>=1.||uv.y<=0.||uv.y>=1.)return 1.;
  vec4 a=textureLod(uMapA,uv,0.); float above=p.y-a.r;
  float cave=smoothstep(8.,40.,-above)*smoothstep(${(CAVE.z0 - 60).toFixed(1)},${(CAVE.z0 - 110).toFixed(1)},p.z)*smoothstep(${(CAVE.z1 + 66).toFixed(1)},${(CAVE.z1 + 110).toFixed(1)},p.z);
  return mix(mix(a.b,1.,clamp(above/220.,0.,1.)),.018,cave);
}
float caveMask(vec3 p){
  if(p.z>${(CAVE.z0 + 60).toFixed(1)}||p.z<${(CAVE.z1 - 60).toFixed(1)})return 0.;
  return smoothstep(4.,60.,textureLod(uMapA,mapUV(p.xz),0.).r-p.y)*smoothstep(${(CAVE.z0 - 58).toFixed(1)},${(CAVE.z0 - 150).toFixed(1)},p.z)*smoothstep(${(CAVE.z1 + 66).toFixed(1)},${(CAVE.z1 + 150).toFixed(1)},p.z);
}
vec3 caveGlow(vec3 p){
  float n=textureLod(uN3,p*.0021+vec3(.1,uTime*.003,.3),0.).a;
  vec3 c=mix(vec3(.015,.33,.40),vec3(.10,.55,.42),smoothstep(.30,.48,n)); c=mix(c,vec3(1.10,.46,.17),smoothstep(.47,.70,n));
  return c*(.5+.6*n);
}
// extinction and in-scatter between the eye and a point; the haze takes its colour from the sky itself
vec4 air(vec3 ro,vec3 p){
  vec3 v=p-ro; float d=length(v); vec3 rd=v/max(d,1e-3);
  float b=.0062; float dy=rd.y*b; float k=exp(-max(ro.y,0.)*b);
  float ha=k*(abs(dy)>1e-5?(1.-exp(-clamp(d*dy,-30.,30.)))/dy:d);
  float tau=d*3.6e-5+ha*8.5e-5;
  return vec4(rd,tau);
}
vec3 applyAir(vec3 c,vec3 ro,vec3 p){
  vec4 a=air(ro,p); vec3 T=exp(-a.w*vec3(.78,1.,1.32));
  vec3 sd=normalize(vec3(a.x,max(a.y,.0)*.6+.035,a.z)); vec3 s=skyCol(sd); s=s/(1.+s*.16);
  float m=caveMask(ro); s=mix(s,caveGlow(ro)*.05,m);
  float ex=m*smoothstep(${(CAVE.z1 + 20).toFixed(1)},${(CAVE.z1 - 50).toFixed(1)},p.z); // from the dark, the way out is blinding
  return (c*T+s*(1.-T))*(1.+1.3*ex)+uSunCol*vec3(1.,1.06,1.2)*.085*ex;
}
`;
export function useG(uniforms) { for (const k in G) uniforms[k] = G[k]; return uniforms; }

const SUN_HOOK = 'getDirectionalLightInfo( directionalLight, directLight );';
const lightsBegin = THREE.ShaderChunk.lights_fragment_begin.replace(SUN_HOOK, SUN_HOOK + '\n directLight.color*=oSun;');
if (!THREE.ShaderChunk.lights_fragment_begin.includes(SUN_HOOK)) console.error('three.js light chunk changed');

// PBR material that lives in Orison's light and air. Hooks: vPars, vMain (edit transformed/objectNormal), fPars, fColor, fNormal, fRough, fEmit, fEnd
let uid = 0;
export function std(params, h = {}, uniforms = {}) {
  const { translucent, ...rest } = params;
  const m = new THREE.MeshStandardMaterial(rest), id = 'o' + uid++;
  m.customProgramCacheKey = () => id;
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = s => {
    useG(s.uniforms); Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${COMMON}\nvarying vec3 vWP;\n${h.vPars || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${h.vNormal || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${h.vMain || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 oWP=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        oWP=instanceMatrix*oWP;
        #endif
        vWP=(modelMatrix*oWP).xyz;\n${h.vEnd || ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}\nvarying vec3 vWP;\n${h.fPars || ''}`)
      .replace('#include <clipping_planes_fragment>', h.fClip || '')
      .replace('#include <map_fragment>', `#include <map_fragment>\nfloat oWet=0.;float oAO=1.;float oTrans=0.;\n${h.fColor || ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${h.fRough || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${h.fNormal || ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${h.fEmit || ''}`)
      .replace('#include <lights_fragment_begin>', `float oSun=sunVis(vWP);\n${lightsBegin}`)
      .replace('#include <aomap_fragment>', `
        float oSky=skyVis(vWP)*oAO; float oCave=caveMask(vWP);
        reflectedLight.indirectDiffuse*=oSky; reflectedLight.indirectSpecular*=oSky;
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*caveGlow(vWP)*oCave*oAO*oAO*(.95+1.6*pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.));
        { vec3 wV=normalize(cameraPosition-vWP); float back=pow(max(dot(-wV,uSunDir),0.),3.)*.75+.25;
          reflectedLight.directDiffuse+=diffuseColor.rgb*uSunCol*oSun*oTrans*back*.32; }
        ${h.fLight || ''}`)
      .replace('#include <opaque_fragment>', `${h.fEnd || ''}\n#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `gl_FragColor.rgb=applyAir(gl_FragColor.rgb,cameraPosition,vWP);`);
  };
  return m;
}
// Stone: strata, ledges, cracks and moss, all from world position
export const ROCK = /* glsl */`
vec4 triDet(vec3 p,vec3 n,float s){vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;return texture2D(uDet,p.zy*s)*w.x+texture2D(uDet,p.xz*s)*w.y+texture2D(uDet,p.xy*s)*w.z;}
vec3 strata(vec3 p,float d){
  float y=p.y+(textureLod(uN3,p*.0021,0.).a-.5)*46.+(d-.5)*3.5; float s=y/11.; float i=floor(s),f=fract(s);
  float a=h11(i+3.),b=h11(i+4.); float t=mix(a,b,smoothstep(.72,.98,f));
  vec3 c=mix(vec3(.78,.66,.50),vec3(.90,.80,.66),smoothstep(.1,.5,t));
  c=mix(c,vec3(.80,.42,.24),smoothstep(.58,.80,t)*.88); c=mix(c,vec3(.62,.23,.14),smoothstep(.86,.96,t)*.85);
  float s2=y/2.3; c*=.88+.18*h11(floor(s2)+9.)*smoothstep(0.,.2,fract(s2));
  return c;
}
void rockSurf(vec3 p,vec3 n,out vec3 col,out float rough,out vec3 bump,out float cav){
  vec4 a=triDet(p,n,.021),b=triDet(p,n,.13);
  cav=a.b*.65+b.b*.35; col=strata(p,a.b); col*=.62+.62*cav;
  col=mix(col,col*vec3(.55,.62,.60),smoothstep(.62,.35,a.a)*.45);
  float drip=textureLod(uN3,vec3(p.x*.012,p.y*.0012,p.z*.012),0.).a; col*=mix(1.,.72,smoothstep(.55,.72,drip)*(1.-n.y));
  vec3 g=vec3(a.rg-.5,0.)*1.15+vec3(b.rg-.5,0.)*.8; vec3 t1=normalize(cross(n,vec3(.02,1.,.03)));vec3 t2=cross(n,t1);
  bump=normalize(n+(t1*g.x+t2*g.y)*1.35); rough=.92-.15*cav;
}
vec3 mossCol(vec3 p,float d){
  float m=textureLod(uN3,p*.0045,0.).a, m2=textureLod(uN3,p*.03,0.).a;
  vec3 c=mix(vec3(.030,.170,.090),vec3(.125,.380,.095),smoothstep(.35,.68,m*.6+m2*.4)); c=mix(c,vec3(.36,.45,.09),smoothstep(.58,.8,m2)*.55);
  float fl=smoothstep(.55,.66,textureLod(uN3,p*.0085+.3,0.).a)*smoothstep(.45,.75,d); c=mix(c,vec3(.78,.16,.075),fl*.75);
  return c*(.55+.8*d);
}
`;
export const fsVert = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export class Pass {
  constructor(frag, uniforms = {}, opt = {}) {
    this.mat = new THREE.ShaderMaterial({ vertexShader: fsVert, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...opt });
    this.u = uniforms; this.scene = new THREE.Scene(); this.cam = new THREE.Camera();
    this.mesh = new THREE.Mesh(Pass.geo || (Pass.geo = new THREE.PlaneGeometry(2, 2)), this.mat); this.mesh.frustumCulled = false; this.scene.add(this.mesh);
  }
  render(r, target) { r.setRenderTarget(target || null); r.render(this.scene, this.cam); }
}
export const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
