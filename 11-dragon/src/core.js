import * as THREE from 'three';
export { THREE };
// ---------- maths ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function makeRng(seed = 1) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function makeBus() { const m = {}; return { on(n, f) { (m[n] ||= []).push(f); }, emit(n, d = {}) { for (const f of m[n] || []) f(d); for (const f of m['*'] || []) f(n, d); } }; }
// ---------- bruit 2D périodique (CPU) ----------
function hash2(x, y, s) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function vnoise(x, y, seed = 0, period = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const w = period ? (v) => ((v % period) + period) % period : (v) => v;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const a = hash2(w(xi), w(yi), seed), b = hash2(w(xi + 1), w(yi), seed), c = hash2(w(xi), w(yi + 1), seed), d = hash2(w(xi + 1), w(yi + 1), seed);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
export function fbm(x, y, oct = 5, seed = 0, period = 0) { let a = .5, s = 0, n = 0; for (let i = 0; i < oct; i++) { s += a * vnoise(x, y, seed + i, period); n += a; a *= .5; x *= 2; y *= 2; period *= 2; } return s / n; }
function noiseTexture() { // R fbm large, G cellulaire (0 au centre, 1 au bord), B blanc, A fbm fin
  const N = 256, d = new Uint8Array(N * N * 4), r = makeRng(7), C = 16, pts = [];
  for (let i = 0; i < C * C; i++) pts.push([r(), r()]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, cx = x / N * C, cy = y / N * C, ix = Math.floor(cx), iy = Math.floor(cy); let m = 9;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const p = pts[((iy + j + C) % C) * C + ((ix + k + C) % C)]; const dx = ix + k + p[0] - cx, dy = iy + j + p[1] - cy; m = Math.min(m, dx * dx + dy * dy); }
    d[i] = clamp((fbm(x / N * 8, y / N * 8, 5, 3, 8) - .5) * 1.7 + .5) * 255; d[i + 1] = clamp(Math.sqrt(m)) * 255; d[i + 2] = r() * 255; d[i + 3] = clamp((fbm(x / N * 32, y / N * 32, 3, 11, 32) - .5) * 1.7 + .5) * 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// ---------- uniforms partagés : TOUJOURS référencer l'objet {value}, jamais le copier ----------
export const NFIRE = 8; // 0-4 volcans, 5 souffle, 6-7 libres (impacts)
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const U = {
  uTime: { value: 0 }, uDawn: { value: 0 }, uRage: { value: 0 }, uQuake: { value: 0 },
  uMoonDir: { value: v3(-.45, .55, -.7).normalize() }, uMoonCol: { value: v3(.42, .56, .95) },     // direction VERS l'astre, radiance linéaire
  uSunDir: { value: v3(.93, .06, -.36).normalize() }, uSunCol: { value: v3(0, 0, 0) },
  uAmbSky: { value: v3(.07, .10, .19) }, uAmbGnd: { value: v3(.025, .03, .045) },
  uSkyZen: { value: v3(.012, .02, .06) }, uSkyHor: { value: v3(.07, .10, .19) }, uSkyGlow: { value: v3(.10, .07, .10) }, // glow = horizon côté soleil
  uFirePos: { value: Array.from({ length: NFIRE }, () => new THREE.Vector4(0, -9999, 0, 1)) },    // xyz, w = rayon d'influence (m)
  uFireCol: { value: Array.from({ length: NFIRE }, () => v3()) },
  uFlash: { value: 0 }, uFlashDir: { value: v3(1, .1, 0).normalize() },                             // éclair de l'orage
  uShadowMat: { value: new THREE.Matrix4() }, uShadowMap: { value: null }, uShadowDir: { value: v3(0, 1, 0) },
  uCamPos: { value: v3() }, uRes: { value: new THREE.Vector2(1, 1) }, uNear: { value: .5 }, uFar: { value: 12000 },
  tDepth: { value: null }, tNoise: { value: noiseTexture() },
  tHeight: { value: null }, uMapHalf: { value: 4096 },   // hauteur (m) en R, posé par world ; uv = xz/(2*uMapHalf)+.5
};
export const uni = (extra = {}) => ({ ...U, ...extra });
// ---------- GLSL partagé ----------
export const GLSL_SKY = /* glsl */`
uniform vec3 uSkyZen,uSkyHor,uSkyGlow,uSunDir,uFlashDir; uniform float uFlash,uRage,uDawn;
vec3 skyColor(vec3 d){ // dégradé de base ; la brume lointaine se fond exactement dedans
  float h=max(d.y,0.); vec3 c=mix(uSkyHor,uSkyZen,1.-exp(-h*3.6));
  float s=max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uSunDir.x,0.,uSunDir.z))),0.);
  c+=uSkyGlow*(pow(s,3.)*.75+.12)*exp(-h*5.);
  c+=vec3(.55,.09,.02)*uRage*exp(-h*3.2)*.13;
  c+=vec3(.5,.6,1.)*uFlash*.5*pow(max(dot(d,uFlashDir),0.),6.);
  return c; }
`;
export const GLSL_LIGHT = /* glsl */`
#define NFIRE ${NFIRE}
uniform vec3 uMoonDir,uMoonCol,uSunCol,uAmbSky,uAmbGnd,uShadowDir; uniform vec4 uFirePos[NFIRE]; uniform vec3 uFireCol[NFIRE];
uniform sampler2D uShadowMap; uniform mat4 uShadowMat;
float dragonShadow(vec3 wp){ // 1 = éclairé
  vec4 p=uShadowMat*vec4(wp,1.); vec3 q=p.xyz/p.w*.5+.5; if(q.x<.01||q.y<.01||q.x>.99||q.y>.99||q.z>1.) return 1.;
  float s=0.; vec2 e=vec2(1./1024.); float r=1.+q.z*2.;
  for(int i=0;i<5;i++){ vec2 o=i==0?vec2(0.):i==1?vec2(1.3,.5):i==2?vec2(-.5,1.3):i==3?vec2(-1.3,-.5):vec2(.5,-1.3); s+=step(q.z-.0016,textureLod(uShadowMap,q.xy+o*e*r,0.).r); }
  return s*.2; }
vec3 brdf(vec3 N,vec3 V,vec3 L,vec3 alb,float ro,float me){ // diffus + GGX, déjà multiplié par NdotL
  float nl=max(dot(N,L),0.); vec3 H=normalize(V+L); float nh=max(dot(N,H),0.),nv=max(dot(N,V),.05),vh=max(dot(V,H),0.);
  float a=max(ro*ro,.02),a2=a*a,d=nh*nh*(a2-1.)+1.; float D=min(a2/(3.1416*d*d),40.); float k=(ro+1.)*(ro+1.)*.125;
  float G=1./((nv*(1.-k)+k)*(nl*(1.-k)+k)*4.); vec3 F0=mix(vec3(.04),alb,me); vec3 F=F0+(1.-F0)*pow(1.-vh,5.);
  return (alb*(1.-me)*(1.-F)*.3183+D*G*F)*nl*3.1416; }
vec3 fireLights(vec3 wp,vec3 N,vec3 V,vec3 alb,float ro,float me){ vec3 c=vec3(0.);
  for(int i=0;i<NFIRE;i++){ float R=uFirePos[i].w; vec3 l=uFirePos[i].xyz-wp; float d2=dot(l,l); if(d2>R*R) continue;
    float d=sqrt(d2); float x=d/R; float at=(1.-x*x); at*=at; at/=1.+x*x*22.; vec3 L=l/d; c+=uFireCol[i]*at*(brdf(N,V,L,alb,ro,me)+alb*.10); } return c; }
vec3 shade(vec3 wp,vec3 N,vec3 V,vec3 alb,float ro,float me,float ao,float moonSh,float sunSh){ // éclairage complet, linéaire HDR
  float ds=dragonShadow(wp); vec3 c=mix(uAmbGnd,uAmbSky,N.y*.5+.5)*alb*ao;
  c+=uMoonCol*brdf(N,V,uMoonDir,alb,ro,me)*moonSh*ds; c+=uSunCol*brdf(N,V,uSunDir,alb,ro,me)*sunSh*ds;
  c+=vec3(.6,.7,1.)*uFlash*(.5+.5*dot(N,uFlashDir))*alb*.5*ao; c+=fireLights(wp,N,V,alb,ro,me)*mix(ao,1.,.4); return c; }
`; // inclure GLSL_SKY AVANT GLSL_LIGHT (uSunDir, uFlash y sont déclarés)
export const GLSL_FXDEPTH = /* glsl */`
uniform sampler2D tDepth; uniform float uNear,uFar; uniform vec2 uRes; // uRes = taille du tampon FX courant
float viewZ(float d){ return uNear*uFar/(uFar-d*(uFar-uNear)); }
float sceneZ(){ return viewZ(texture2D(tDepth,gl_FragCoord.xy/uRes).r); }
float softFade(float fragViewZ,float range){ return clamp((sceneZ()-fragViewZ)/range,0.,1.); } // à multiplier dans l'alpha ET la couleur
float hazeAt(float dist,float y){ return exp(-dist*.00016*mix(1.6,.5,clamp(y/700.,0.,1.))); } // transmittance approx.
`;
export function initialState() {
  return {
    t: 0, dt: 1 / 60, phase: 'intro', dawn: 0, rage: 0, lit: 0, quake: 0, score: 0, best: 0, timeLeft: 1, timeTotal: 1,
    dragon: { pos: v3(START_Y.x, 300, START_Y.z), quat: new THREE.Quaternion(), vel: v3(), speed: 0, speedN: 0, agl: 50, bank: 0, pitch: 0, yawRate: 0, pitchRate: 0, thrust: 0, breath: 0, power: .3, roar: 0, eyeOpen: 1, perch: 0, launch: 0, look: v3(0, 200, 0), frost: 0 },
    aim: { point: v3(), hit: false },
    volcanoes: Array.from({ length: 5 }, (_, i) => ({ i, lit: false, heat: 0, litAt: -1, erupt: 0, lava: 0 })),
    spirits: [],
  };
}
import { START as START_Y } from './layout.js';
