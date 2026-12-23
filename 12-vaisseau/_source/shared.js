// Socle commun : uniforms partagés, hasard déterministe, bruit GLSL, trajectoire.
import * as THREE from 'three';

/** Uniforms partagés par référence : { uniforms: { uTime: U.uTime, ... } } */
export const U = {
  uTime:     { value: 0 },                                   // secondes de jeu (ralenti compris)
  uSunDir:   { value: new THREE.Vector3(0.5, 0.35, -0.6).normalize() }, // vers le soleil
  uSunColor: { value: new THREE.Color(1.0, 0.93, 0.82) },     // linéaire
  uSunVis:   { value: 1 },                                   // 1 plein soleil, 0 éclipse totale
};

/** Générateur déterministe (mulberry32). Jamais de Math.random dans les modules. */
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));

/** GLSL : hash11 hash13 hash33 vnoise(vec3)->0..1 fbm(vec3,int oct)->0..1 */
export const NOISE = /* glsl */`
#ifndef NOISE_INC
#define NOISE_INC
float hash11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float hash13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3  hash33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vnoise(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x),mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x),mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p,int o){ float a=.5,s=0.,n=0.; for(int i=0;i<8;i++){ if(i>=o)break; s+=a*vnoise(p); n+=a; a*=.5; p=p*2.03+vec3(17.1,3.7,9.2);} return s/n; }
#endif
`;

// ---------------------------------------------------------------- MONDE
// Unité = 1 m environ. Plan local des anneaux : y = 0. Ville à l'origine.
export const PLANET = { center: new THREE.Vector3(-26000, 9000, -108000), radius: 50000 }; // rendu dans bgScene
export const CITY = { radius: 380, yMin: -700, yMax: 900, tunnel: { z0: 90, z1: -300, r: 34 }, clear: 900 };
export const BOSS_POS = new THREE.Vector3(-1150, 330, -4550); // position finale ; il arrive de plus loin, côté planète
export const CORRIDOR = { x: 17, y: 9.5 };   // débattement du vaisseau autour du rail

// Un point toutes les 10 s, vitesse ~100 m/s
const P = [
  [0,0,40],[0,16,-880],[160,60,-1880],[880,34,-2640],[1880,-4,-2720],[2780,0,-2060],[3000,10,-1080],
  [2560,130,-60],[1680,205,310],[780,150,700],[-160,60,860],[-1060,2,560],[-1500,0,-240],[-1230,50,-1190],
  [-1000,140,-2120],[-1090,215,-3020],[-1130,230,-3320],
].map(a => new THREE.Vector3(...a));
const curve = new THREE.CatmullRomCurve3(P, false, 'centripetal');
export const RAIL_T = 150;                    // fin utile du rail (s) : ensuite combat du géant
/** intervalles de slalom (s de jeu) : anneaux denses, blocs dans le couloir */
export const SLALOMS = [[37, 62], [106, 123]];
const X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
/** Repère du rail à l'instant t : remplit out {pos,fwd,right,up}. fwd = avant (le -Z local du vaisseau). */
export function railAt(t, out = { pos: new THREE.Vector3(), fwd: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3() }) {
  const u = clamp(t / 160);
  curve.getPoint(u, out.pos);
  curve.getTangent(u, out.fwd).normalize();
  X.crossVectors(out.fwd, Y).normalize();
  out.right.copy(X);
  out.up.crossVectors(X, out.fwd).normalize();
  return out;
}
