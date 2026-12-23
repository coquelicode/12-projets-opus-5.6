import * as THREE from 'three';
import { rng, clamp, lerp, smooth, V } from './common.js';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
const pn = new ImprovedNoise(), nz = (x, y, z = 0) => pn.noise(x, y, z);
const C = (r, g, b) => [r, g, b];
// =============== Profil de coque ===============
const steps = u => 2.1 * (1 - smooth(.335, .343, u)) + 1.9 * (1 - smooth(.165, .173, u)) + 1.7 * smooth(.797, .805, u);
export const sheer = u => 4.4 + 2.7 * Math.pow(Math.abs(u - .55) / .55, 2.2) * (u < .55 ? 1 : .85);
const topY = u => sheer(u) + steps(u);
const keel = u => -3.5 + 2.6 * smooth(.8, 1, u) ** 2 + 1.4 * (1 - smooth(0, .14, u));
function halfW(u, y) {
  const k = keel(u), h = (y - k) / (sheer(u) - k);
  const B = 5.3 * (u < .45 ? lerp(.70, 1, Math.sin(Math.PI / 2 * u / .45)) : Math.pow(Math.max(0, 1 - Math.pow((u - .45) / .55, 2.5)), .62));
  const e = 1 + 1.6 * (1 - smooth(0, .28, u)) + 1.5 * smooth(.6, 1, u);
  const f = h < .45 ? Math.pow(Math.max(0, Math.sin(Math.min(1, h / .45) * Math.PI / 2)), .62 * e) : 1 - .17 * smooth(.45, 1.15, h) - .05 * Math.max(0, h - 1);
  return B * f;
}
function xAt(u, y) { const h = (y + 3.5) / 8; return lerp(-18, 17.4, u) - 2.6 * Math.max(0, h) * (1 - u) ** 3 + (4.6 * Math.pow(Math.max(0, h), 1.2) - 1.2) * u ** 5; }
const hp = (u, y, s = 1, off = 0) => { const p = V(xAt(u, y), y, halfW(u, y)); if (off) { const e = .004, a = V(xAt(Math.min(1, u + e), y), y, halfW(Math.min(1, u + e), y)), b = V(xAt(u - e, y), y, halfW(u - e, y)); const t = a.sub(b); const n = V(-t.z, 0, t.x).normalize(); if (n.z < 0) n.negate(); p.addScaledVector(n, off); } p.z *= s; return p; };

// =============== Constructeur de géométrie fusionnée ===============
class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; this.sm = false; }
  v(p, n, u, w, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, w); this.c.push(...c); return this.p.length / 3 - 1; }
  quad(a, b, c, d, col, us = 1, vs = 1) { const n = V().subVectors(b, a).cross(V().subVectors(d, a)).normalize(); const w = a.distanceTo(b), h = a.distanceTo(d); const j = (this.p.length * .137) % 1; const o = this.v(a, n, j, j, col); this.v(b, n, j + w * us, j, col); this.v(c, n, j + w * us, j + h * vs, col); this.v(d, n, j, j + h * vs, col); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  box(c, s, col, rot) { // u suit l'axe le plus long (fil du bois)
    const h = s.clone().multiplyScalar(.5), P = (x, y, z) => { const q = V(x * h.x, y * h.y, z * h.z); if (rot) q.applyEuler(rot); return q.add(c); };
    const F = [[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]], [[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]], [[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]], [[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]], [[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]], [[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]];
    for (const f of F) { const q = f.map(a => P(...a)); if (q[0].distanceTo(q[1]) >= q[0].distanceTo(q[3])) this.quad(q[0], q[1], q[2], q[3], col); else this.quad(q[1], q[2], q[3], q[0], col); }
  }
  tube(pts, r, seg, col, cap = true) { // r : nombre ou fonction(t)
    const R = typeof r === 'function' ? r : () => r, base = this.p.length / 3; let up = V(0, 1, 0), L = 0;
    pts.forEach((p, k) => { const t = V().subVectors(pts[Math.min(k + 1, pts.length - 1)], pts[Math.max(k - 1, 0)]).normalize(); if (Math.abs(t.dot(up)) > .95) up = Math.abs(t.x) < .8 ? V(1, 0, 0) : V(0, 0, 1); const a = V().crossVectors(t, up).normalize(), b = V().crossVectors(a, t); if (k) L += p.distanceTo(pts[k - 1]); const rr = R(k / (pts.length - 1)); for (let j = 0; j <= seg; j++) { const th = j / seg * 6.28318, n = a.clone().multiplyScalar(Math.cos(th)).addScaledVector(b, Math.sin(th)); this.v(p.clone().addScaledVector(n, rr), n, L, j / seg * Math.max(.2, rr * 6), col); } });
    for (let k = 0; k < pts.length - 1; k++) for (let j = 0; j < seg; j++) { const a = base + k * (seg + 1) + j, b = a + 1, c = a + seg + 1, d = c + 1; this.i.push(a, c, b, b, c, d); }
    if (cap) for (const e of [0, pts.length - 1]) { const t = V().subVectors(pts[e], pts[e ? e - 1 : 1]).normalize(), o = this.v(pts[e], t, 0, 0, col), ring = base + e * (seg + 1); const s0 = this.p.length / 3; for (let j = 0; j <= seg; j++) { const q = (ring + j) * 3; this.v(V(this.p[q], this.p[q + 1], this.p[q + 2]), t, 0, 0, col); } for (let j = 0; j < seg; j++) e ? this.i.push(o, s0 + j + 1, s0 + j) : this.i.push(o, s0 + j, s0 + j + 1); }
  }
  cyl(a, b, r0, r1, seg, col) { this.tube([a, b], t => lerp(r0, r1, t), seg, col); }
  add(g, m, col) { g = g.index ? g : g; const P = g.attributes.position, Nn = g.attributes.normal, U = g.attributes.uv, o = this.p.length / 3, nm = new THREE.Matrix3().getNormalMatrix(m); for (let i = 0; i < P.count; i++) this.v(V().fromBufferAttribute(P, i).applyMatrix4(m), V().fromBufferAttribute(Nn, i).applyMatrix3(nm).normalize(), U ? U.getX(i) : 0, U ? U.getY(i) : 0, col); if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(o + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(o + i); }
  build(smoothN = false) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); if (smoothN) g.computeVertexNormals(); return g; }
}
const M4 = (p, r = new THREE.Euler(), s = V(1, 1, 1)) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(r), s);

// =============== Textures de bois ===============
let TEX;
function woodTextures() {
  if (TEX) return TEX;
  const make = (S, T, rows, len, seams) => {
    const H = new Float32Array(S * T), col = new Uint8Array(S * T * 4), nor = new Uint8Array(S * T * 4), rgh = new Uint8Array(S * T * 4), r = rng(5);
    const off = [...Array(rows)].map(() => r()), tone = [...Array(rows * len)].map(() => .72 + r() * .5);
    for (let y = 0; y < T; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / T, row = Math.floor(v * rows), fv = v * rows - row, pu = ((u + off[row]) % 1) * len, k = Math.floor(pu), fu = pu - k, id = row * 13.7 + k * 5.3;
      const P = 8, wrap = (f) => { const a = f(u), b = f(u - 1); return lerp(a, b, u); }; // raccord en u
      let g = wrap(q => nz(q * P * 1.5 + id, fv * (seams ? 9 : 26) + id + 1.2 * nz(q * P * .7, fv * 2 + id), id) * .6 + nz(q * P * 5, fv * (seams ? 34 : 80), id) * .4);
      const knot = seams ? 0 : 0; let h = .62 + g * .30; let c = tone[row * len + k] * (seams ? 1 : .0) + (seams ? 0 : .95); c *= .86 + g * .55;
      const st = wrap(q => nz(q * 6, v * 5 + 9, 3)); c *= 1 + st * .45;
      if (seams) { const e = Math.min(fv, 1 - fv), eu = Math.min(fu, 1 - fu) * S / len / T * rows; const sv = smooth(0, .07, e), su = smooth(0, .05, eu); h = h * .35 + .55 * Math.min(sv, su) + .06 * tone[row * len + k]; c *= .28 + .72 * Math.min(smooth(0, .10, e), smooth(.0, .06, eu));
        for (const nx of [.03, .97]) for (const ny of [.25, .75]) { const dx = (fu - nx) * S / len, dy = (fv - ny) * T / rows, d = Math.hypot(dx, dy); if (d < 4) { c *= .45; h -= .1; } } }
      H[y * S + x] = h; const o = (y * S + x) * 4, cc = clamp(c * .72) * 255; col[o] = cc; col[o + 1] = cc * .985; col[o + 2] = cc * .96; col[o + 3] = 255; const ro = clamp(.80 - g * .35 - st * .25, .38, 1) * 255; rgh[o] = rgh[o + 1] = rgh[o + 2] = ro; rgh[o + 3] = 255;
    }
    const K = seams ? 5 : 2.4; for (let y = 0; y < T; y++) for (let x = 0; x < S; x++) { const a = H[y * S + (x + 1) % S] - H[y * S + (x + S - 1) % S], b = H[((y + 1) % T) * S + x] - H[((y + T - 1) % T) * S + x], l = Math.hypot(a * K, b * K, 1), o = (y * S + x) * 4; nor[o] = (-a * K / l * .5 + .5) * 255; nor[o + 1] = (-b * K / l * .5 + .5) * 255; nor[o + 2] = (1 / l * .5 + .5) * 255; nor[o + 3] = 255; }
    const t = (d, srgb) => { const q = new THREE.DataTexture(d, S, T); q.wrapS = q.wrapT = THREE.RepeatWrapping; q.magFilter = THREE.LinearFilter; q.minFilter = THREE.LinearMipmapLinearFilter; q.generateMipmaps = true; q.anisotropy = 8; if (srgb) q.colorSpace = THREE.SRGBColorSpace; q.needsUpdate = true; return q; };
    return { map: t(col, true), normalMap: t(nor), roughnessMap: t(rgh) };
  };
  const pl = make(1024, 1024, 8, 2, true), be = make(512, 512, 1, 1, false);
  for (const t of Object.values(pl)) t.repeat.set(1 / 6, 1 / 2.4); for (const t of Object.values(be)) t.repeat.set(1 / 2.5, 1 / 1);
  return TEX = { pl, be };
}
// =============== Emblèmes & voiles (canvas) ===============
export function drawSkull(g, x, y, s, col, bg) {
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.strokeStyle = col; g.lineCap = 'round';
  for (const a of [-1, 1]) { g.save(); g.rotate(a * .62); g.lineWidth = .17; g.beginPath(); g.moveTo(-1.35, .25); g.lineTo(1.35, .25); g.stroke(); for (const e of [-1, 1]) for (const f of [-1, 1]) { g.beginPath(); g.arc(e * 1.4, .25 + f * .11, .14, 0, 7); g.fill(); } g.restore(); }
  g.fillStyle = bg; g.beginPath(); g.ellipse(0, -.18, .82, .92, 0, 0, 7); g.fill(); g.fillRect(-.5, .3, 1, .75);
  g.fillStyle = col; g.beginPath(); g.ellipse(0, -.25, .72, .74, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-.46, .2); g.lineTo(.46, .2); g.lineTo(.38, .82); g.quadraticCurveTo(0, 1, -.38, .82); g.fill();
  g.fillStyle = bg; for (const e of [-1, 1]) { g.beginPath(); g.ellipse(e * .29, -.16, .2, .23, e * .25, 0, 7); g.fill(); } g.beginPath(); g.moveTo(0, .1); g.lineTo(-.11, .34); g.lineTo(.11, .34); g.fill(); for (let i = -2; i < 3; i++) g.fillRect(i * .15 - .018, .5, .036, .38); g.fillRect(-.42, .56, .84, .03); g.restore();
}
function sailTexture(style, seed, emblem) {
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), r = rng(seed);
  const base = style === 'A' ? [212, 196, 164] : [132, 20, 18];
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 12; i++) { const k = .84 + r() * .2; g.fillStyle = `rgba(${base.map(v => v * k | 0)},.8)`; g.fillRect(i * S / 12, 0, S / 12, S); }
  for (let i = 0; i < 160; i++) { const x = r() * S, y = r() * S, R = 20 + r() * 170, d = r() < .62; const q = g.createRadialGradient(x, y, 0, x, y, R); const c = d ? (style === 'A' ? '70,52,32' : '30,4,6') : (style === 'A' ? '240,228,200' : '178,48,34'); q.addColorStop(0, `rgba(${c},${.04 + r() * .13})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }
  for (let i = 0; i < 70; i++) { const x = r() * S, y = r() * S * .5, l = 80 + r() * 420; const q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, 'rgba(25,16,10,.16)'); q.addColorStop(1, 'rgba(25,16,10,0)'); g.fillStyle = q; g.fillRect(x, y, 3 + r() * 16, l); }
  if (emblem) { g.globalAlpha = .84; drawSkull(g, S / 2, S * .50, S * .235, style === 'A' ? 'rgb(24,18,16)' : 'rgb(16,8,8)', `rgb(${base.map(v => v * .96 | 0)})`); g.globalAlpha = 1; for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${base},${r() * .4})`; g.fillRect(r() * S, r() * S, 1 + r() * 7, 1 + r() * 2); } }
  g.lineWidth = 2.5; for (let i = 1; i < 12; i++) { g.strokeStyle = 'rgba(20,12,8,.42)'; g.beginPath(); g.moveTo(i * S / 12, 0); g.lineTo(i * S / 12, S); g.stroke(); g.strokeStyle = 'rgba(255,240,210,.12)'; g.beginPath(); g.moveTo(i * S / 12 + 3, 0); g.lineTo(i * S / 12 + 3, S); g.stroke(); }
  for (const y of [.13, .25]) { g.fillStyle = 'rgba(30,18,10,.18)'; g.fillRect(0, y * S, S, 16); for (let i = 0; i < 24; i++) { g.fillStyle = 'rgba(190,170,130,.8)'; g.fillRect((i + .5) * S / 24, y * S + 4, 3, 40); } }
  g.strokeStyle = 'rgba(30,18,10,.7)'; g.lineWidth = 18; g.strokeRect(0, 0, S, S);
  for (let i = 0; i < 5; i++) { const x = 80 + r() * 800, y = 300 + r() * 560, w = 50 + r() * 90, h = 50 + r() * 80; const pk = .62 + r() * .45; g.fillStyle = `rgba(${base.map(v => v * pk | 0)},.8)`; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(20,10,6,.6)'; g.lineWidth = 2; g.setLineDash([6, 5]); g.strokeRect(x + 3, y + 3, w - 6, h - 6); g.setLineDash([]); }
  // déchirures et trous de boulets
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
  const rag = (x, y, R) => { g.beginPath(); for (let a = 0; a < 16; a++) { const q = R * (.55 + r() * .65), t = a / 16 * 6.283; g.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q); } g.fill(); };
  for (let i = 0; i < 4 + r() * 3; i++) { let x = 60 + r() * 900, y = 260 + r() * 600; if (emblem && Math.abs(x - 512) < 260) x = x < 512 ? 120 + r() * 90 : 820 + r() * 90; rag(x, y, 9 + r() * 20); }
  g.beginPath(); g.moveTo(0, S); let x = 0; while (x < S) { x += 8 + r() * 26; g.lineTo(x, S - (r() ** 3) * 72 - 5); } g.lineTo(S, S); g.fill();
  for (let i = 0; i < 5; i++) { const X = r() * S, h = 50 + r() * 170, w = 4 + r() * 16; g.beginPath(); g.moveTo(X - w, S); g.lineTo(X + (r() - .5) * 26, S - h); g.lineTo(X + w, S); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function flagTexture(style) {
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 512; const g = cv.getContext('2d'), r = rng(style === 'A' ? 3 : 4);
  g.fillStyle = style === 'A' ? '#0b0a0b' : '#7d0d0c'; g.fillRect(0, 0, 768, 512); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(90,80,70,${r() * .07})`; g.fillRect(r() * 768, r() * 512, 100 * r(), 200 * r()); }
  drawSkull(g, 350, 250, 135, '#d8cfb8', style === 'A' ? '#0b0a0b' : '#7d0d0c'); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(768, 0); let y = 0; while (y < 512) { y += 8 + r() * 24; g.lineTo(768 - r() * r() * 110, y); } g.lineTo(768, 512); g.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// =============== Matériaux ===============
const shared = { uTime: { value: 0 } };
const NOI = `float hB(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float nB(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hB(i),hB(i+vec2(1,0)),f.x),mix(hB(i+vec2(0,1)),hB(i+vec2(1,1)),f.x),f.y);}`;
export const sharedU = shared;
function sailMaterial(map, trans, burn) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: .92, side: THREE.DoubleSide, alphaTest: .5, envMapIntensity: .8 }); m.userData.burn = burn;
  m.onBeforeCompile = s => {
    s.uniforms.uTime = shared.uTime; s.uniforms.uTr = { value: trans }; s.uniforms.uBurn = m.userData.burn;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `vec3 transformed=position;{float e=(1.-uv.y);float w=sin(uTime*4.2+uv.x*7.+position.y*.8)*.055+sin(uTime*7.1-uv.x*13.+position.y*1.7)*.022;transformed+=normal*w*(e*1.6+.3);}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTr,uBurn;float gB=0.;'+NOI).replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
{ if(uBurn>0.){float n=nB(vMapUv*5.)*.5+nB(vMapUv*13.)*.3+nB(vMapUv*37.)*.2; n+=(1.-vMapUv.y)*-.18+.09; float e=n-uBurn; if(e<0.)discard; diffuseColor.rgb*=smoothstep(0.,.16,e); gB=smoothstep(.055,.0,e)*(.6+.8*nB(vMapUv*60.));} }`).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.30,.05)*gB*7.;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    {vec3 nn=normal; vec3 al=diffuseColor.rgb; vec3 tint=pow(al,vec3(1.25))*uTr;
    #if NUM_DIR_LIGHTS>0
      float bk=max(dot(-nn,directionalLights[0].direction),0.); float sh=1.;
      #ifdef USE_SHADOWMAP
      sh=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,1.,directionalLightShadows[0].shadowBias*3.,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
      #endif
      reflectedLight.directDiffuse+=tint*directionalLights[0].color*((bk*.85+.10)*sh+.075)*RECIPROCAL_PI*1.6;
    #endif
    #if NUM_POINT_LIGHTS>0
      for(int i=0;i<NUM_POINT_LIGHTS;i++){vec3 q=pointLights[i].position-geometryPosition;float d2=dot(q,q)+1.;reflectedLight.directDiffuse+=tint*pointLights[i].color/d2*max(dot(-nn,q/sqrt(d2)),0.)*RECIPROCAL_PI*.8;}
    #endif
    }`);
  }; return m;
}
function hullMaterial(tex, hits) {
  const m = new THREE.MeshStandardMaterial({ ...tex, vertexColors: true, side: THREE.DoubleSide, roughness: 1, normalScale: new THREE.Vector2(1.1, 1.1) });
  m.onBeforeCompile = s => {
    s.uniforms.uHits = { value: hits }; s.uniforms.uTime = shared.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLoc;uniform vec4 uHits[12];uniform float uTime; float gH=0.;
      float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float wet=smoothstep(2.6,.3,vLoc.y+n3(vLoc*.9)*1.4); diffuseColor.rgb*=mix(1.,.42,wet); float gr=n3(vLoc*vec3(.5,.5,.5))*.6+n3(vLoc*vec3(6.,.35,6.))*.4; diffuseColor.rgb*=.62+.72*gr;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.60,.55)*.32,smoothstep(.66,.86,n3(vLoc*vec3(3.,.5,3.)+7.))*.35*smoothstep(0.,2.,vLoc.y)); }
      float hole=0.;for(int i=0;i<12;i++){if(uHits[i].w<=0.)continue;vec3 q=vLoc-uHits[i].xyz;q.x*=.62;float d=length(q)+(n3(vLoc*vec3(1.5,6.,1.5))-.5)*.55+(n3(vLoc*vec3(5.,19.,5.))-.5)*.38;float age=uHits[i].w;
        hole=max(hole,smoothstep(.62,.50,d));diffuseColor.rgb*=mix(.10,1.,smoothstep(.5,1.7,d)); float em=n3(vLoc*9.+uTime*1.5)*n3(vLoc*23.); gH+=(smoothstep(.13,.0,abs(d-.58))*em*3.2+smoothstep(.6,.0,d)*em*1.1)*exp(-age*.25);}
      diffuseColor.rgb*=1.-hole*.98;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.22,smoothstep(2.4,.2,vLoc.y+n3(vLoc*.9)*1.4)*.8);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.27,.05)*gH*2.6;`);
  }; return m;
}
function flagMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, alphaTest: .5, roughness: .85 });
  m.onBeforeCompile = s => { s.uniforms.uTime = shared.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
    .replace('#include <beginnormal_vertex>', `float ph=uv.x*8.5-uTime*8.;float am=uv.x*.42;vec3 objectNormal=normalize(vec3(-cos(ph+uv.y)*am*2.2,.0,1.));`)
    .replace('#include <begin_vertex>', `vec3 transformed=position;transformed.z+=sin(ph+uv.y)*am+sin(ph*.47+1.)*am*.8;transformed.y-=uv.x*uv.x*.45;`); }; return m;
}

// =============== Navire ===============
export class Ship {
  constructor(style) {
    this.style = style; this.root = new THREE.Group(); this.hits = [...Array(12)].map(() => new THREE.Vector4(0, 0, 0, 0)); this.hitLog = [];
    const A = style === 'A', r = rng(A ? 11 : 22), T = woodTextures();
    const P = A ? { hull: C(.115, .098, .088), band: C(.52, .36, .13), low: C(.075, .068, .062), trim: C(.80, .52, .18), deck: C(.55, .43, .30), mast: C(.42, .28, .17), sup: C(.23, .055, .042), rail: C(.60, .40, .16) }
      : { hull: C(.43, .215, .105), band: C(.055, .045, .045), low: C(.17, .095, .06), trim: C(.86, .60, .24), deck: C(.60, .47, .33), mast: C(.52, .34, .20), sup: C(.07, .14, .16), rail: C(.70, .48, .20) };
    this.P = P;
    const hull = new Geo(), wood = new Geo(), deck = new Geo(), gold = new Geo(), iron = new Geo(), rope = new Geo(), glow = new Geo(), crew = new Geo();
    // --- bordé ---
    const NU = 230, NH = 46; for (const s of [-1, 1]) { const b = hull.p.length / 3; for (let i = 0; i <= NU; i++) { const u = i / NU, y0 = keel(u), y1 = topY(u); for (let j = 0; j <= NH; j++) { const y = lerp(y0, y1, j / NH), p = hp(Math.min(u, .9995), y, s), rel = y - sheer(u); let c = P.hull; if (rel < -4.6) c = P.low; else if (rel > -2.75 && rel < -1.0) c = P.band; else if (rel > .15) c = P.sup; hull.v(p, V(0, 0, s), u * 36, rel, c); } } for (let i = 0; i < NU; i++) for (let j = 0; j < NH; j++) { const a = b + i * (NH + 1) + j, q = a + 1, c = a + NH + 1, d = c + 1; s > 0 ? hull.i.push(a, c, q, q, c, d) : hull.i.push(a, q, c, q, d, c); } }
    // --- tableau arrière ---
    { const b = hull.p.length / 3, K = 30; for (let j = 0; j <= K; j++) { const y = lerp(keel(0), topY(0), j / K), w = halfW(0, y), x = xAt(0, y); for (let i = 0; i <= 8; i++) hull.v(V(x, y, lerp(-w, w, i / 8)), V(-1, 0, 0), lerp(-w, w, i / 8), y - 7, y > 4.2 ? P.sup : P.hull); } for (let j = 0; j < K; j++) for (let i = 0; i < 8; i++) { const a = b + j * 9 + i; hull.i.push(a, a + 1, a + 9, a + 1, a + 10, a + 9); } }
    // --- préceintes / lisses ---
    const sweep = (G, yf, hgt, th, u0, u1, col, n = 90) => { for (const s of [-1, 1]) { const ring = []; for (let i = 0; i <= n; i++) { const u = Math.min(lerp(u0, u1, i / n), .998), y = yf(u); ring.push([hp(u, y, s, -.05), hp(u, y, s, th), hp(u, y + hgt, s, th), hp(u, y + hgt, s, -.05)]); } for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = ring[i][k], b = ring[i + 1][k], c = ring[i + 1][(k + 1) % 4], d = ring[i][(k + 1) % 4]; s > 0 ? G.quad(a, b, c, d, col) : G.quad(b, a, d, c, col); } } };
    for (const [o, h, t] of [[-4.55, .30, .16], [-3.0, .26, .15], [-.98, .24, .16], [0, .22, .18]]) sweep(wood, u => sheer(u) + o, h, t, .0, 1, o === -4.55 ? P.low : P.hull.map(v => v * 1.25));
    for (const [o, t] of [[-.70, .20], [.24, .22]]) sweep(gold, u => sheer(u) + o, .07, t, 0, 1, P.trim);
    const seg = [[0, .165, sheer, 4], [.175, .334, sheer, 2.1], [.345, .796, sheer, 0], [.806, 1, sheer, 1.7]];
    for (const [a, b, f, st] of seg) { sweep(wood, u => f(u) + st - .02, .18, .22, a, b, P.rail, 40); if (st) sweep(gold, u => f(u) + st - .55, .06, .10, a, b, P.trim, 40); }
    // --- ponts ---
    const deckAt = (u0, u1, off, n = 24) => { const row = i => { const u = Math.min(lerp(u0, u1, i / n), .99), y = sheer(u) + off, w = Math.max(.02, halfW(u, y) - .04); return [V(xAt(u, y), y, w), V(xAt(u, y), y + .10, 0), V(xAt(u, y), y, -w)]; }; for (let i = 0; i < n; i++) { const a = row(i), b = row(i + 1); for (let k = 0; k < 2; k++) { const o = deck.p.length / 3, up = V(0, 1, 0); for (const q of [a[k], b[k], b[k + 1], a[k + 1]]) deck.v(q, up, q.x, q.z, P.deck); deck.i.push(o, o + 1, o + 2, o, o + 2, o + 3); } } };
    this.decks = [[0, .168, 2.95], [.168, .338, 1.05], [.338, .80, -1.15], [.80, .985, .65]]; for (const d of this.decks) deckAt(...d);
    const bulk = (u, y0, y1, dir) => { const w0 = halfW(u, y0), w1 = halfW(u, y1), x = xAt(u, y0); const q = [V(x, y0, w0), V(x, y0, -w0), V(x, y1, -w1), V(x, y1, w1)]; dir > 0 ? deck.quad(...q, P.sup.map(v => v * 1.2 + .03)) : deck.quad(q[1], q[0], q[3], q[2], P.sup.map(v => v * 1.2 + .03)); for (let k = -2; k <= 2; k++) { const z = k * w0 * .34; if (k === 0) { wood.box(V(x + dir * .05, y0 + .95, 0), V(.12, 1.8, .95), P.mast); gold.box(V(x + dir * .1, y0 + 1.95, 0), V(.12, .1, 1.2), P.trim); } else { glow.box(V(x + dir * .05, y0 + 1.25, z), V(.1, .7, .6), [1, 1, 1]); wood.box(V(x + dir * .11, y0 + 1.25, z), V(.06, .7, .06), P.mast); wood.box(V(x + dir * .11, y0 + 1.25, z), V(.06, .06, .6), P.mast); } } };
    bulk(.338, sheer(.338) - 1.15, sheer(.338) + 1.05, 1); bulk(.168, sheer(.168) + 1.05, sheer(.168) + 2.95, 1); bulk(.80, sheer(.8) - 1.15, sheer(.8) + .65, -1);
    // balustrades de front de dunette
    const balu = (u, y, h) => { const w = halfW(u, y) - .15, x = xAt(u, y), n = 18; wood.box(V(x, y + h, 0), V(.2, .14, w * 2), P.rail); for (let i = 0; i <= n; i++) wood.cyl(V(x, y, lerp(-w, w, i / n)), V(x, y + h, lerp(-w, w, i / n)), .055, .05, 5, P.rail); };
    balu(.338, sheer(.338) + 1.05, .95); balu(.168, sheer(.168) + 2.95, .95); balu(.80, sheer(.8) + .65, .95);
    // escaliers
    for (const s of [-1, 1]) for (let k = 0; k < 8; k++) wood.box(V(xAt(.338, 4) + 2.2 - k * .27, sheer(.338) - 1.05 + k * .27, s * 3.3), V(.3, .08, 1.1), P.deck);
    // --- sabords & canons ---
    this.guns = { 1: [], '-1': [] }; const barrel = new THREE.LatheGeometry([[0, -1.25], [.10, -1.22], [.13, -1.1], [.07, -1.05], [.29, -.98], [.31, -.9], [.28, -.8], [.27, -.3], [.30, -.28], [.30, -.2], [.25, -.18], [.215, .9], [.25, .95], [.25, 1.03], [.21, 1.08], [.235, 1.38], [.255, 1.45], [.235, 1.55], [.15, 1.56], [.13, 1.5], [.12, .9], [0, .9]].map(a => new THREE.Vector2(...a)), 20);
    barrel.rotateX(Math.PI / 2); this.gunMesh = {}; const ironM = new THREE.MeshStandardMaterial({ color: 0x23211f, roughness: .42, metalness: .75 });
    for (const s of [-1, 1]) { const im = new THREE.InstancedMesh(barrel, ironM, 10); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.gunMesh[s] = im; this.root.add(im);
      for (let i = 0; i < 10; i++) { const u = .205 + i * .0635, y = sheer(u) - 1.86, p = hp(u, y, s), q = hp(u + .01, y, s), dir = V(q.x - p.x, 0, q.z - p.z).normalize(), n = V(-dir.z * s, 0, dir.x * s); if (n.z * s < 0) n.negate(); const yaw = Math.atan2(n.x, n.z), e = new THREE.Euler(0, yaw, 0); const at = (a, b, c) => p.clone().addScaledVector(n, c).addScaledVector(V(Math.cos(yaw), 0, -Math.sin(yaw)), a).add(V(0, b, 0));
        iron.box(at(0, 0, .035), V(.98, .92, .05), C(.008, .007, .007), e); const fc = A ? P.trim : P.sup.map(v => v * 1.6 + .05);
        for (const k of [-1, 1]) { wood.box(at(k * .55, 0, .07), V(.13, 1.18, .16), fc, e); wood.box(at(0, k * .52, .07), V(1.2, .13, .16), fc, e); }
        const le = new THREE.Euler(-1.18, yaw, 0, 'YXZ'); wood.box(at(0, .60 + .20, .50), V(1.08, 1.0, .10), A ? C(.36, .05, .035) : P.sup, le); for (const k of [-.32, .32]) iron.box(at(k, .60 + .235, .46), V(.07, .98, .13), C(.05, .05, .05), le); for (const k of [-.42, .42]) rope.cyl(at(k, 1.0, .9), at(k, 1.5, .02), .02, .02, 4, C(.25, .2, .13));
        this.guns[s].push({ p: at(0, -.03, .15), n, yaw, s, recoil: 0, muzzle: at(0, -.03, 1.75) }); } }
    // --- château arrière : fenêtres, dorures, fanaux ---
    const stern = (y, z, d = .06) => V(xAt(0, y) - d, y, z), tilt = new THREE.Euler(0, 0, -Math.atan2(xAt(0, 6) - xAt(0, 9), 3) * -1);
    for (const [y, n, h] of [[5.6, 6, 1.35], [8.15, 5, 1.25]]) { const w = halfW(0, y) * .86; for (let i = 0; i < n; i++) { const z = lerp(-w, w, (i + .5) / n), pw = 2 * w / n * .68; glow.box(stern(y, z, .03), V(.1, h, pw), [1, 1, 1], tilt); for (let k = -1; k <= 1; k++) gold.box(stern(y, z + k * pw / 2, .1), V(.12, h + .1, k ? .1 : .045), P.trim, tilt); for (const k of [-.5, -.17, .17, .5]) gold.box(stern(y + k * h, z, .1), V(.1, Math.abs(k) > .4 ? .1 : .04, pw), P.trim, tilt); } for (const k of [-.72, .72]) { gold.box(stern(y + k * h, 0, .18), V(.36, .14, w * 2.2), P.trim, tilt); } }
    { const w = halfW(0, topY(0)), y = topY(0), pts = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * 2 - 1; pts.push(V(xAt(0, y) - .05, y + 1.25 * Math.pow(Math.cos(a * Math.PI / 2), .8), a * w * 1.04)); } gold.tube(pts, .16, 8, P.trim); for (let i = 0; i < 24; i++) hull.quad(V(pts[i].x, y - .1, pts[i].z), pts[i], pts[i + 1], V(pts[i + 1].x, y - .1, pts[i + 1].z), P.sup); gold.add(new THREE.SphereGeometry(.42, 16, 12), M4(V(xAt(0, y) - .15, y + .35, 0), new THREE.Euler(), V(.5, 1, .9)), P.trim); for (const k of [-1, 1]) for (const [a, b] of [[.9, .1], [1.5, -.02], [2.1, -.12]]) gold.add(new THREE.SphereGeometry(.24, 10, 8), M4(V(xAt(0, y) - .12, y + .3 + b, k * a), new THREE.Euler(), V(.4, .7, 1.3)), P.trim); }
    this.lanterns = []; for (const z of [-2.6, 0, 2.6]) { const y = topY(0) + (z ? .55 : 1.2), p = V(xAt(0, y) - .5, y + .8, z); iron.cyl(V(p.x + .4, y - .3, z), V(p.x, y + .45, z), .05, .05, 6, C(.1, .09, .08)); glow.add(new THREE.CylinderGeometry(.26, .19, .62, 8), M4(p), [3, 3, 3]); gold.add(new THREE.ConeGeometry(.34, .34, 8), M4(p.clone().add(V(0, .48, 0))), P.trim); gold.add(new THREE.CylinderGeometry(.22, .1, .14, 8), M4(p.clone().add(V(0, -.38, 0))), P.trim); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; iron.cyl(p.clone().add(V(Math.cos(a) * .2, -.31, Math.sin(a) * .2)), p.clone().add(V(Math.cos(a) * .27, .31, Math.sin(a) * .27)), .018, .018, 4, C(.1, .09, .08)); } this.lanterns.push(p); }
    // bouteilles (galeries latérales)
    for (const s of [-1, 1]) for (const [y, L] of [[5.7, 3.2], [8.1, 2.6]]) { const u = .055, p = hp(u, y, s, .35); wood.box(p, V(L, 1.7, .9), P.sup); for (let k = -1; k <= 1; k++) { glow.box(p.clone().add(V(k * L * .3, .1, s * .43)), V(L * .2, 1.0, .08), [1, 1, 1]); for (const e of [-1, 0, 1]) gold.box(p.clone().add(V(k * L * .3 + e * L * .1, .1, s * .47)), V(e ? .08 : .04, 1.08, .08), P.trim); gold.box(p.clone().add(V(k * L * .3, .1, s * .47)), V(L * .2, .04, .08), P.trim); } for (const k of [-.9, .9]) gold.box(p.clone().add(V(0, k, s * .06)), V(L + .25, .16, 1.05), P.trim); }
    // --- étrave, guibre, figure de proue ---
    { const st = []; for (let i = 0; i <= 14; i++) { const y = lerp(-3, 7.2, i / 14); st.push(V(xAt(1, y) + .1 + 1.6 * smooth(1.5, 6, y) ** 2, y, 0)); } wood.tube(st, .30, 8, P.hull.map(v => v * 1.2)); const f = []; const b = st[14]; for (let i = 0; i <= 16; i++) { const t = i / 16; f.push(V(b.x - .6 + 2.6 * t + .3 * Math.sin(t * 6), b.y - 1.2 + 2.0 * t + .55 * Math.sin(t * 5.2), 0)); } gold.tube(f, t => .42 * (1 - t * .55), 10, P.trim); const h = f[16]; gold.add(new THREE.SphereGeometry(.42, 14, 10), M4(h.clone().add(V(.2, .06, 0)), new THREE.Euler(0, 0, -.2), V(1.4, .8, .75)), P.trim); gold.add(new THREE.ConeGeometry(.2, .8, 8), M4(h.clone().add(V(.85, -.08, 0)), new THREE.Euler(0, 0, -1.75)), P.trim); for (const s of [-1, 1]) { gold.tube([h.clone().add(V(0, .2, s * .2)), h.clone().add(V(-.4, .7, s * .35)), h.clone().add(V(-1.0, .85, s * .3))], t => .11 * (1 - t * .8), 6, P.trim); for (let k = 0; k < 6; k++) { const q = f[3 + k * 2]; gold.add(new THREE.ConeGeometry(.22, .9, 5), M4(q.clone().add(V(-.25, .1, s * .3)), new THREE.Euler(s * .7, 0, 1.0)), P.trim); } }
      for (const s of [-1, 1]) for (const o of [0, .9]) { const a = hp(.955, sheer(.955) - .6 + o * 1.1, s, .1); wood.tube([a, V((a.x + b.x) / 2 + .4, a.y - .15, a.z * .55), V(b.x + .7, b.y - .5 + o * .5, s * .15)], .10, 6, P.rail); } }
    // ancres
    for (const s of [-1, 1]) { const p = hp(.89, sheer(.89) - 1.7, s, .5); iron.cyl(p.clone().add(V(0, 1.5, 0)), p.clone().add(V(0, -1.3, 0)), .11, .13, 8, C(.12, .11, .1)); const a = []; for (let i = 0; i <= 10; i++) { const t = (i / 10 - .5) * 2.3; a.push(p.clone().add(V(Math.sin(t) * 1.3, -Math.cos(t) * 1.3 + .1, 0))); } iron.tube(a, t => .13 * (1 - Math.abs(t - .5)), 6, C(.12, .11, .1)); wood.box(p.clone().add(V(0, 1.2, 0)), V(.16, .16, 2.0), P.mast); rope.cyl(p.clone().add(V(0, 1.5, 0)), hp(.86, sheer(.86) + 1.4, s), .07, .07, 6, C(.35, .27, .17)); }
    // équipement de pont
    for (const [x, w] of [[5.5, 2.6], [-3.6, 2.2]]) { const y = 3.35; wood.box(V(x, y + .2, 0), V(w, .5, 2.2), P.mast); for (let k = -4; k <= 4; k++) { iron.box(V(x + k * w / 9.5, y + .47, 0), V(.07, .06, 2.0), C(.1, .07, .05)); iron.box(V(x, y + .47, k * .22), V(w * .92, .05, .07), C(.1, .07, .05)); } }
    for (let i = 0; i < 9; i++) { const x = lerp(-4, 8, r()), z = (r() < .5 ? -1 : 1) * (1.8 + r() * 1.6); wood.add(new THREE.CylinderGeometry(.32, .32, .85, 12), M4(V(x, 3.8, z)), P.mast); for (const k of [-.25, .25]) iron.add(new THREE.CylinderGeometry(.335, .335, .05, 12), M4(V(x, 3.8 + k, z)), C(.1, .1, .1)); }
    { const x = -9.4, y = 6.2; for (const k of [-.3, .3]) wood.box(V(x + k, y + .6, 0), V(.12, 1.2, .3), P.mast); wood.add(new THREE.TorusGeometry(.62, .05, 6, 24), M4(V(x + .5, y + 1.15, 0), new THREE.Euler(0, Math.PI / 2, 0)), P.rail); for (let k = 0; k < 4; k++) wood.box(V(x + .5, y + 1.15, 0), V(.05, 1.75, .05), P.rail, new THREE.Euler(k * Math.PI / 4, 0, 0)); }
    // --- équipage ---
    const man = (p, face, pose, cap) => { const coat = cap ? C(.16, .022, .02) : [C(.12, .085, .055), C(.15, .035, .03), C(.045, .06, .09), C(.20, .165, .115), C(.07, .06, .05)][r() * 5 | 0], pants = [C(.06, .05, .04), C(.13, .10, .07), C(.05, .055, .07)][r() * 3 | 0], skin = C(.30, .17, .10), boot = C(.03, .024, .02), hair = [C(.03, .02, .015), C(.10, .05, .025), C(.12, .11, .10)][r() * 3 | 0], sash = [C(.35, .05, .03), C(.38, .26, .08), C(.05, .05, .05)][r() * 3 | 0];
      const f = V(Math.cos(face), 0, Math.sin(face)), sd = V(-f.z, 0, f.x), q = (a, b, c) => p.clone().addScaledVector(f, a).addScaledVector(sd, c).add(V(0, b, 0)), ln = .10 + r() * .06, open = .16 + r() * .08;
      for (const s of [-1, 1]) { const ft = q(s * .15, .06, s * open); crew.tube([ft.clone().add(V(0, .02, 0)), q(s * .1 + .05, .47, s * (open - .02)), q(0, .92, s * .09)], t => .075 + .035 * t, 8, pants); crew.tube([ft.clone().add(V(0, -.02, 0)), q(s * .125 + .02, .30, s * (open - .005))], t => .085 + .025 * t, 8, boot); crew.tube([q(s * .15 - .05, .05, s * open), q(s * .15 + .20, .04, s * (open + .03))], .055, 6, boot); }
      // buste, basques du manteau, ceinture, epaules
      crew.tube([q(-.01, .90, 0), q(.0, 1.06, 0), q(.03, 1.28, 0), q(ln - .02, 1.44, 0), q(ln, 1.52, 0)], t => [.165, .165, .205, .19, .09][Math.round(t * 4)], 12, coat); crew.tube([q(-.07, .52 - (cap ? .12 : 0), 0), q(-.03, .80, 0), q(-.01, 1.0, 0)], t => .265 - .10 * t + (cap ? .04 * (1 - t) : 0), 12, coat, false); crew.tube([q(-.01, .97, 0), q(0, 1.06, 0)], .178, 12, sash);
      crew.cyl(q(ln, 1.50, 0), q(ln + .02, 1.60, 0), .06, .055, 8, skin); const hd = q(ln + .04, 1.69, 0); crew.add(new THREE.SphereGeometry(.105, 14, 10), M4(hd, new THREE.Euler(0, -face, 0), V(1.05, 1.22, .88)), skin); crew.add(new THREE.SphereGeometry(.113, 12, 10), M4(q(ln + .005, 1.70, 0), new THREE.Euler(0, -face, 0), V(1, 1.15, .95)), hair); crew.tube([q(ln - .08, 1.68, 0), q(ln - .14, 1.50, 0), q(ln - .13, 1.40, .02)], t => .055 * (1.1 - t), 6, hair);
      if (cap || r() < .45) { const h = V().copy(q(ln + .03, 1.765, 0)), B = C(.028, .022, .02), n = 24, ring = []; for (let i = 0; i <= n; i++) { const a = i / n * 6.283, tri = .5 + .5 * Math.cos(a * 3), R = .20 + .10 * tri, up = .11 * (1 - tri); ring.push(h.clone().addScaledVector(f, Math.cos(a) * R).addScaledVector(sd, Math.sin(a) * R).add(V(0, up, 0))); } for (let i = 0; i < n; i++) { crew.quad(h, ring[i], ring[i + 1], h.clone().add(V(0, .001, 0)), B); crew.quad(ring[i + 1], ring[i], h.clone().add(V(0, .01, 0)), h, B); } crew.tube(ring, .012, 4, cap ? P.trim : B, false); crew.add(new THREE.SphereGeometry(.118, 12, 8, 0, 7, 0, 1.6), M4(h, new THREE.Euler(), V(1, 1.05, .95)), B); if (cap) crew.tube([...Array(12)].map((_, i) => { const t = i / 11; return q(ln + .06 - .30 * t, 1.80 + .13 * Math.sin(t * 2.7), .125 + .05 * t); }), t => .004 + .026 * Math.sin(Math.min(1, t * 1.08) * 3.05) ** .8, 7, C(.42, .37, .30)); }
      else { crew.add(new THREE.SphereGeometry(.122, 12, 8, 0, 7, 0, 1.45), M4(q(ln + .02, 1.73, 0), new THREE.Euler(), V(1, 1.05, .95)), sash); crew.tube([q(ln - .1, 1.74, .02), q(ln - .22, 1.62, .06)], t => .03 * (1.2 - t), 5, sash); }
      const arm = (s, e, h) => { const sh = q(ln - .02, 1.42, s * .20); crew.add(new THREE.SphereGeometry(.085, 10, 8), M4(sh), coat); crew.tube([sh, e, h], t => .072 - .022 * t, 8, coat); crew.add(new THREE.SphereGeometry(.05, 8, 6), M4(h.clone().add(h.clone().sub(e).setLength(.05))), skin); };
      if (pose === 'sword') { const h = q(.36, 1.98, .30); arm(1, q(.2, 1.62, .44), h); const g = h.clone().add(V(f.x * .02, .06, f.z * .02)); iron.tube([g, g.clone().add(V(f.x * .16, .42, f.z * .16)), g.clone().add(V(f.x * .40, .82, f.z * .40))], t => .024 * (1.12 - t), 5, C(.75, .75, .78)); gold.add(new THREE.TorusGeometry(.055, .014, 5, 12), M4(g), P.trim); arm(-1, q(.02, 1.14, -.36), q(.22, 1.0, -.27)); } else if (pose === 'point') { arm(1, q(.33, 1.44, .22), q(.66, 1.50, .16)); arm(-1, q(-.05, 1.14, -.35), q(.10, 1.0, -.2)); } else if (pose === 'helm') { arm(1, q(.25, 1.25, .30), q(.50, 1.36, .22)); arm(-1, q(.25, 1.22, -.30), q(.50, 1.16, -.24)); } else { arm(1, q(.14, 1.14, .33), q(.40, 1.12, .20)); arm(-1, q(.14, 1.14, -.33), q(.38, 1.16, -.20)); } };
    const dY = (x) => { const u = clamp((x + 18) / 35.4, .01, .98), d = this.decks.find(q => u >= q[0] && u < q[1]) || this.decks[3]; return sheer(u) + d[2] + .08; }; this.deckY = dY;
    const side = A ? -1 : 1; for (let i = 0; i < 9; i++) { const x = lerp(-4.6, 9.4, i / 8) + r() * .6; man(V(x, dY(x), side * (3.4 + r() * .5)), side * Math.PI / 2 + (r() - .5) * .8, r() < .4 ? 'sword' : r() < .5 ? 'point' : ''); } for (let i = 0; i < 6; i++) { const x = lerp(-4, 9, r()); man(V(x, dY(x), (r() - .5) * 4), r() * 6.28, ''); } man(V(-8, dY(-8), side * 2.6), side * 1.4, 'point'); man(V(-9.55, dY(-9.5), 0), 0, 'helm', true); man(V(-7.3, dY(-7.3), side * 1.7), side * 1.45, 'sword'); man(V(-6.6, dY(-6.6), side * 3.3), side * 1.7, 'point'); man(V(-11.4, dY(-11.4) , side * 2.9), side * 1.45, 'sword'); man(V(-13.6, dY(-13.6), side * 2.4), side * 1.3, 'sword'); man(V(-15.2, dY(-15.2), side * 1.0), side * 1.2, 'point'); man(V(13.6, dY(13.6), side * 1.6), side * 1.2, 'sword');
    // --- mâts, vergues, voiles, haubans ---
    const plT = T.pl, beT = T.be; const mW = new THREE.MeshStandardMaterial({ ...beT, vertexColors: true, roughness: 1 }), mD = new THREE.MeshStandardMaterial({ ...plT, vertexColors: true, roughness: 1, side: THREE.DoubleSide }), mG = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .85, roughness: .36, envMapIntensity: 1.6 }), mI = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .55, roughness: .5 }), mR = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), mC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
    this.mGlow = new THREE.MeshStandardMaterial({ color: 0x120a04, emissive: new THREE.Color(1, .46, .13), emissiveIntensity: 3.2, roughness: .25 }); this.mGlow.vertexColors = true;
    const mesh = (g, m, sm) => { if (!g.p.length) return null; const q = new THREE.Mesh(g.build(sm), m); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; return q; };
    this.hullMat = hullMaterial(plT, this.hits); this.body = new THREE.Group(); this.root.add(this.body);
    this.burn = { value: 0 }; const sailMats = [0, 1, 2].map(i => sailMaterial(sailTexture(style, 40 + i * 9 + (A ? 0 : 100), false), A ? .95 : 1.35, this.burn)), mainMat = sailMaterial(sailTexture(style, 77 + (A ? 0 : 100), true), A ? .95 : 1.35, this.burn), rc = C(.17, .125, .085);
    const flagM = flagMaterial(flagTexture(style)); this.masts = [];
    const spec = [ { x: 11.2, H: 30, r: .40, y: [[12.0, 8.0], [20.4, 6.3], [26.6, 4.4]], bot: [6.6, 13.1, 21.2], brace: .30 }, { x: .4, H: 35, r: .48, y: [[13.6, 9.6], [23.4, 7.6], [30.6, 5.2]], bot: [6.2, 14.7, 24.2], brace: .26 }, { x: -11.4, H: 27.5, r: .34, y: [[16.6, 6.2], [23.6, 4.4]], bot: [10.6, 17.3], brace: .30 } ];
    spec.forEach((m, mi) => {
      const g = new THREE.Group(), w = new Geo(), ro = new Geo(), dy = dY(m.x); g.position.set(m.x, dy, 0); const L = (x, y, z) => V(x, y - dy, z); const rake = y => -(y - dy) * .018;
      w.tube([L(0, dy - 2, 0), L(rake(m.H * .5), m.H * .5, 0)], t => m.r * (1 - .12 * t), 14, P.mast); w.tube([L(rake(m.H * .46) + .3, m.H * .46, 0), L(rake(m.H * .8) + .3, m.H * .8, 0)], t => m.r * (.72 - .12 * t), 12, P.mast); w.tube([L(rake(m.H * .76), m.H * .76, 0), L(rake(m.H + 2), m.H + 2, 0)], t => m.r * (.45 - .2 * t), 10, P.mast); w.add(new THREE.SphereGeometry(.18, 10, 8), M4(L(rake(m.H + 2), m.H + 2.1, 0)), P.trim);
      for (let k = 0; k < 6; k++) ro.add(new THREE.TorusGeometry(m.r * .97, .045, 5, 16), M4(L(rake(6 + k * 1.3), 6 + k * 1.3, 0), new THREE.Euler(Math.PI / 2, 0, 0)), rc);
      const ty = m.H * .475; w.add(new THREE.CylinderGeometry(1.55, 1.2, .16, 20), M4(L(rake(ty) + .1, ty, 0)), P.mast); w.add(new THREE.TorusGeometry(1.52, .05, 5, 24), M4(L(rake(ty) + .1, ty + .85, 0), new THREE.Euler(Math.PI / 2, 0, 0)), P.rail); for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; w.cyl(L(rake(ty) + .1 + Math.cos(a) * 1.5, ty, Math.sin(a) * 1.5), L(rake(ty) + .1 + Math.cos(a) * 1.52, ty + .85, Math.sin(a) * 1.52), .035, .035, 4, P.rail); }
      w.box(L(rake(m.H * .78) + .1, m.H * .78, 0), V(.9, .12, 2.2), P.mast);
      m.y.forEach(([yy, half], k) => { const yg = new Geo(), sg = new THREE.Group(); sg.position.copy(L(rake(yy) + .55, yy, 0)); sg.rotation.y = m.brace + (k * .05); const rr = .26 - k * .05; yg.tube([V(0, 0, -half - .5), V(0, 0, -half * .4), V(0, 0, half * .4), V(0, 0, half + .5)], t => rr * (1 - 1.1 * Math.abs(t - .5)), 10, P.mast);
        const rp = new Geo(); for (const s of [-1, 1]) { rp.cyl(V(0, 0, s * half * .96), V(-.5, (m.y[k + 1] ? 3.6 : 1.6), 0), .025, .025, 4, rc); const ft = []; for (let q = 0; q <= 8; q++) ft.push(V(-.12, -.25 - .75 * Math.sin(q / 8 * Math.PI), s * lerp(.4, half * .95, q / 8))); rp.tube(ft, .02, 4, rc, false); }
        sg.add(mesh(yg, mW), mesh(rp, mR)); const top = -.3, bot = m.bot[k] - yy, w0 = half * .95, w1 = k ? m.y[k - 1][1] * .90 : half * 1.0; const NX = 30, NY = 24, sp = [], uv = [], id = [], D = (1.15 + half * .16);
        for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const a = i / NX * 2 - 1, q = j / NY, ww = lerp(w0, w1, q); let bx = D * (1 - Math.pow(Math.abs(a), 2.4)) * Math.sin(Math.PI * Math.pow(q, .8) * .86) + .12 * Math.sin(i * 1.1 + j * .35) * q; const arch = .95 * (1 - a * a) * q ** 3; sp.push(.18 + bx + q * .25, lerp(top, bot, q) + arch, a * ww * (1 - .05 * Math.sin(Math.PI * q))); uv.push((a + 1) / 2, 1 - q); }
        for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; id.push(a, c, b, b, c, d); }
        const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(id); G.computeVertexNormals(); const S = new THREE.Mesh(G, mi === 1 && k < 2 ? (k === 0 ? mainMat : sailMats[2]) : sailMats[(mi + k) % 3]); S.castShadow = S.receiveShadow = true; S.frustumCulled = false; sg.add(S); g.add(sg);
        for (const s of [-1, 1]) { const c = V(.55 + rake(yy) + (.4) * Math.cos(sg.rotation.y) + s * w1 * Math.sin(sg.rotation.y), yy + bot - dy, s * w1 * Math.cos(sg.rotation.y)); if (k === 0) ro.cyl(c, L(-4.5, sheer(.5) + .6, s * 4.7), .03, .03, 4, rc); else { const q = m.y[k - 1]; ro.cyl(c, L(.55 + rake(q[0]) + s * q[1] * Math.sin(m.brace), q[0], s * q[1] * .97), .025, .025, 4, rc); } } });
      // haubans + enfléchures
      for (const s of [-1, 1]) { const u = (m.x + 18) / 35.4, base = []; const cy = topY(u) - (mi === 2 ? 1.7 : .3); const n = mi === 2 ? 5 : 7; for (let k = 0; k < n; k++) { const uu = u - .012 - k * .0165, q = hp(uu, cy, s, .55); base.push(V(q.x - m.x, q.y - dy, q.z)); } const mid = hp(u - .012 - (n - 1) / 2 * .0165, cy, s, .3); w.box(V(mid.x - m.x, mid.y - dy, mid.z), V(n * .62 + .5, .12, .62), P.hull.map(v => v * 1.3)); const tp = L(rake(ty) - .1, ty - .15, s * .75);
        const lines = base.map(b => [b, tp.clone().add(V((b.x) * .06, 0, 0))]); lines.forEach(([a, b]) => { ro.cyl(a, b, .042, .034, 5, rc); w.add(new THREE.SphereGeometry(.13, 8, 6), M4(a.clone().lerp(b, .035)), C(.06, .05, .04)); }); const NR = Math.floor((ty - cy) / .42); for (let q = 2; q < NR; q++) { const t = q / NR; const pts = lines.map(([a, b]) => { const p = a.clone().lerp(b, t); return p; }); ro.tube(pts, .019, 3, rc, false); }
        const tm = L(rake(m.H * .78), m.H * .78, 0); for (let k = 0; k < 4; k++) { const a = L(rake(ty) + .6 - k * .5, ty + .1, s * 1.4); ro.cyl(a, tm, .028, .024, 4, rc); } for (let q = 1; q < 14; q++) { const t = q / 16; ro.tube([0, 1, 2, 3].map(k => L(rake(ty) + .6 - k * .5, ty + .1, s * 1.4).lerp(tm, t)), .015, 3, rc, false); } ro.cyl(L(-6, topY(clamp(u - .17, .02, 1)), s * 4.4), L(rake(m.H), m.H, 0), .032, .028, 4, rc); }
      const fx = m.x === 11.2 ? 25.5 : spec[mi - 1].x, st = (y0, y1) => ro.cyl(L(rake(y0), y0, 0), L(fx - m.x, y1, 0), .045, .045, 5, rc); if (mi === 0) { st(28, 13.2); st(22, 12.4); st(14.6, 10.6); } else { st(m.H * .95, m.H * .62); st(m.H * .5, 6.5); }
      g.add(mesh(w, mW), mesh(ro, mR)); const fl = new THREE.Mesh(new THREE.PlaneGeometry(mi === 1 ? 5.2 : 3.2, mi === 1 ? 3.3 : 1.7, 40, 8).translate(mi === 1 ? 2.6 : 1.6, 0, 0), flagM); fl.position.copy(L(rake(m.H + .3) + .1, m.H + (mi === 1 ? .1 : .9), 0)); fl.rotation.y = -.45; fl.castShadow = true; fl.frustumCulled = false; g.add(fl); this.root.add(g); this.masts.push(g); });
    // artimon (voile aurique)
    { const G = new THREE.BufferGeometry(), sp = [], uv = [], id = [], N = 18, a = V(-.6, 1.7, 0), b = V(-8.6, 2.6, 0), c = V(-7.0, 10.4, 0), d = V(-.6, 7.0, 0); for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const s = i / N, t = j / N, p = a.clone().lerp(b, s).lerp(d.clone().lerp(c, s), t); p.z += 1.3 * Math.sin(s * Math.PI * .9) * Math.sin(t * Math.PI * .8 + .3); sp.push(p.x, p.y, p.z); uv.push(s, t); } for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i; id.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); } G.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(id); G.computeVertexNormals(); const S = new THREE.Mesh(G, sailMats[1]); S.castShadow = S.receiveShadow = true; S.frustumCulled = false; const w = new Geo(); w.cyl(V(-.4, 1.6, 0), V(-9.4, 2.5, 0), .17, .1, 8, P.mast); w.cyl(V(-.4, 7.0, 0), V(-7.4, 10.8, 0), .15, .08, 8, P.mast); this.masts[2].add(S, mesh(w, mW)); }
    // beaupré + focs
    wood.tube([V(13.5, 6.3, 0), V(27.2, 13.4, 0)], t => .40 * (1 - .55 * t), 12, P.mast); for (let k = 0; k < 4; k++) rope.add(new THREE.TorusGeometry(.38 - k * .03, .05, 5, 14), M4(V(17 + k * 1.6, 8.1 + k * .83, 0), new THREE.Euler(0, Math.PI / 2, 0)), rc); rope.cyl(V(26.6, 13, 0), V(xAt(1, 1.5) + .4, 1.5, 0), .05, .05, 5, rc); for (const s of [-1, 1]) rope.cyl(V(26.6, 13, 0), hp(.93, sheer(.93), s), .035, .035, 4, rc);
    const jib = (a, b, c, m) => { const G = new THREE.BufferGeometry(), sp = [], uv = [], id = [], N = 18; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const t = j / N, s = i / N * (1 - t); const p = V().addScaledVector(a, 1 - s - t).addScaledVector(b, s).addScaledVector(c, t); p.z += 1.35 * Math.sqrt(Math.max(0, s * (1 - s - t))) * 1.9 * (1 - t * .5); sp.push(p.x, p.y, p.z); uv.push(.1 + s * .8, .06 + t * .9); } for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i; id.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); } G.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(id); G.computeVertexNormals(); const S = new THREE.Mesh(G, m); S.castShadow = S.receiveShadow = true; S.frustumCulled = false; this.root.add(S); this.jibs.push(S); };
    this.jibs = []; jib(V(25.4, 13.0, 0), V(14.2, 9.6, 0), V(12.0, 27.0, 0), sailMats[0]); jib(V(21.6, 11.2, 0), V(13.4, 8.4, 0), V(11.8, 20.5, 0), sailMats[1]);
    const add = (g, m, sm) => { const q = mesh(g, m, sm); if (q) this.body.add(q); return q; };
    this.hullMesh = add(hull, this.hullMat, true); add(wood, mW); add(deck, mD); add(gold, mG); add(iron, mI); add(rope, mR); add(glow, this.mGlow); add(crew, mC);
    this.setGuns(() => 0);
  }
  setGuns(rec) { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V(1, 1, 1); for (const s of [-1, 1]) { this.guns[s].forEach((g, i) => { q.setFromEuler(new THREE.Euler(-.03, g.yaw, 0, 'YXZ')); m.compose(g.p.clone().addScaledVector(g.n, .12 - rec(s, i)), q, one); this.gunMesh[s].setMatrixAt(i, m); }); this.gunMesh[s].instanceMatrix.needsUpdate = true; } }
  toWorld(p) { return p.clone().applyMatrix4(this.root.matrixWorld); }
  surf(u, y, s) { return hp(u, y, s); }
}
