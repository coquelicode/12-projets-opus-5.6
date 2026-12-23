// Mégastructures : la ville suspendue et le géant. Voir CONTRAT.md.
import * as THREE from 'three';
import { U, NOISE, rng, clamp, lerp, smooth, damp, railAt, PLANET, CITY } from './shared.js';

// ================================================================ OUTILS DE GÉOMÉTRIE
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, hyp = Math.hypot;
const V = (x, y, z) => [x, y, z];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = a => { const l = hyp(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

/** Accumulateur : facettes plates, uv en mètres (u depuis le bord, v le long, w = largeur de la facette). */
class Builder {
  constructor(cap) {
    this.p = new Float32Array(cap * 3); this.n = new Int8Array(cap * 4); this.u = new Float32Array(cap * 3);
    this.d = new Uint8Array(cap * 4); this.c = new Uint8Array(cap * 4); this.i = new Uint32Array(cap * 2);
    this.nv = 0; this.ni = 0; this.size = cap; this.kind = 0; this.seed = 0; this.ao = 1; this.ex = 0; this.col = [1, 1, 1, 0];
  }
  grow() { const g = (a, k) => { const b = new a.constructor(this.size * 2 * k); b.set(a); return b; };
    this.p = g(this.p, 3); this.n = g(this.n, 4); this.u = g(this.u, 3); this.d = g(this.d, 4); this.c = g(this.c, 4); this.i = g(this.i, 2); this.size *= 2; }
  vert(q, nx, ny, nz, u, v, w, ao = this.ao, al = this.col[3]) {
    if (this.nv >= this.size - 8) this.grow();
    const k = this.nv++, a = k * 3, b = k * 4, c = this.col;
    this.p[a] = q[0]; this.p[a + 1] = q[1]; this.p[a + 2] = q[2];
    this.n[b] = nx * 127; this.n[b + 1] = ny * 127; this.n[b + 2] = nz * 127;
    this.u[a] = u; this.u[a + 1] = v; this.u[a + 2] = w;
    this.d[b] = this.kind; this.d[b + 1] = this.seed; this.d[b + 2] = clamp(ao) * 255; this.d[b + 3] = this.ex;
    this.c[b] = clamp(c[0]) * 255; this.c[b + 1] = clamp(c[1]) * 255; this.c[b + 2] = clamp(c[2]) * 255; this.c[b + 3] = clamp(al) * 255;
    return k;
  }
  /** a,b en bas, d,c en haut (a-b = largeur). s : +1 garde le sens, -1 retourne. */
  quad(a, b, c, d, v0, v1, s = 1, aoA = this.ao, aoB = aoA, gA = this.col[3], gB = gA) {
    const e1 = sub(c, a), e2 = sub(d, b); let n = nrm(crs(e1, e2)); if (s < 0) n = mul(n, -1);
    const wb = hyp(b[0] - a[0], b[1] - a[1], b[2] - a[2]), wt = hyp(c[0] - d[0], c[1] - d[1], c[2] - d[2]), w = Math.max(wb, wt);
    const k = this.vert(a, ...n, (w - wb) / 2, v0, w, aoA, gA); this.vert(b, ...n, (w + wb) / 2, v0, w, aoA, gA); this.vert(c, ...n, (w + wt) / 2, v1, w, aoB, gB); this.vert(d, ...n, (w - wt) / 2, v1, w, aoB, gB);
    const i = this.i; let j = this.ni;
    if (s > 0) { i[j++] = k; i[j++] = k + 1; i[j++] = k + 2; i[j++] = k; i[j++] = k + 2; i[j++] = k + 3; }
    else { i[j++] = k; i[j++] = k + 2; i[j++] = k + 1; i[j++] = k; i[j++] = k + 3; i[j++] = k + 2; }
    this.ni = j;
  }
  /** Quad orienté vers l'extérieur par rapport à un centre. */
  quadOut(a, b, c, d, ctr, v0 = 0, v1 = null, ao, ao2) {
    const n = crs(sub(c, a), sub(d, b)), m = [(a[0] + c[0]) / 2 - ctr[0], (a[1] + c[1]) / 2 - ctr[1], (a[2] + c[2]) / 2 - ctr[2]];
    if (v1 === null) v1 = v0 + hyp(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    this.quad(a, b, c, d, v0, v1, dot(n, m) >= 0 ? 1 : -1, ao, ao2);
  }
  /** Polygone plein. */
  cap(poly, ctr, kind = this.kind) {
    const k0 = this.kind; this.kind = kind; const c = [0, 0, 0]; for (const p of poly) { c[0] += p[0] / poly.length; c[1] += p[1] / poly.length; c[2] += p[2] / poly.length; }
    let n = [0, 0, 0]; for (let i = 0; i < poly.length; i++) n = add(n, crs(sub(poly[i], c), sub(poly[(i + 1) % poly.length], c)));
    n = nrm(n); const s = dot(n, sub(c, ctr)) >= 0 ? 1 : -1; if (s < 0) n = mul(n, -1);
    const ux = nrm(sub(poly[0], c)), uy = crs(n, ux); const R = 40;
    const m = this.vert(c, ...n, R, 0, 2 * R); const f = poly.map(p => this.vert(p, ...n, R + dot(sub(p, c), ux), dot(sub(p, c), uy), 2 * R));
    for (let i = 0; i < poly.length; i++) { const a = f[i], b = f[(i + 1) % poly.length]; this.i[this.ni++] = m; this.i[this.ni++] = s > 0 ? a : b; this.i[this.ni++] = s > 0 ? b : a; }
    this.kind = k0;
  }
  /** Suite de sections fermées. kindOf(facette, étage) facultatif. */
  loft(S, { v0 = 0, vs = null, c0 = true, c1 = true, capKind, kindOf = null, aoOf = null, ends = false } = {}) {
    const n = S[0].length, C = S.map(s => { const c = [0, 0, 0]; for (const p of s) { c[0] += p[0] / n; c[1] += p[1] / n; c[2] += p[2] / n; } return c; });
    let sg = 0; for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < n; i++) { const a = S[j][i], b = S[j][(i + 1) % n], c = S[j + 1][(i + 1) % n], d = S[j + 1][i]; const N = crs(sub(c, a), sub(d, b)); sg += dot(N, sub(mul(add(a, c), .5), mul(add(C[j], C[j + 1]), .5))); }
    const s = sg >= 0 ? 1 : -1, k0 = this.kind; let v = v0;
    for (let j = 0; j < S.length - 1; j++) {
      const v1 = vs ? vs[j + 1] : v + hyp(...sub(C[j + 1], C[j])); const va = vs ? vs[j] : v;
      for (let i = 0; i < n; i++) { if (kindOf) this.kind = kindOf(i, j); const o0 = aoOf ? aoOf(i, j) : this.ao, o1 = aoOf ? aoOf(i, j + 1) : this.ao; this.quad(S[j][i], S[j][(i + 1) % n], S[j + 1][(i + 1) % n], S[j + 1][i], va, v1, s, o0, o1, ends && j === 0 ? 1 : this.col[3], ends && j === S.length - 2 ? 1 : this.col[3]); }
      v = v1;
    }
    this.kind = k0;
    if (c0) this.cap(S[0], C[1], capKind ?? k0); if (c1) this.cap(S[S.length - 1], C[S.length - 2], capKind ?? k0);
  }
  /** Boîte : centre, demi-axes. */
  box(c, X, Y, Z) {
    const q = (x, y, z) => [c[0] + X[0] * x + Y[0] * y + Z[0] * z, c[1] + X[1] * x + Y[1] * y + Z[1] * z, c[2] + X[2] * x + Y[2] * y + Z[2] * z];
    const a = q(-1, -1, -1), b = q(1, -1, -1), e = q(1, 1, -1), d = q(-1, 1, -1), f = q(-1, -1, 1), g = q(1, -1, 1), h = q(1, 1, 1), k = q(-1, 1, 1);
    this.quadOut(a, b, e, d, c); this.quadOut(f, g, h, k, c); this.quadOut(a, f, k, d, c); this.quadOut(b, g, h, e, c); this.quadOut(a, b, g, f, c); this.quadOut(d, e, h, k, c);
  }
  aabox(x, y, z, a, b, c) { this.box([x, y, z], [a, 0, 0], [0, b, 0], [0, 0, c]); }
  /** Poutre de A à B. up : direction de la hauteur. */
  beam(A, B, w, h, up = [0, 1, 0]) {
    const d = sub(B, A), L = hyp(...d), t = mul(d, 1 / (L || 1)); let r = crs(t, up); if (hyp(...r) < .01) r = crs(t, [1, 0, 0]); r = nrm(r); const u = crs(r, t);
    this.box(mul(add(A, B), .5), mul(r, w / 2), mul(t, L / 2), mul(u, h / 2));
  }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.nv;
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.n.slice(0, n * 4), 4, true));
    g.setAttribute('uvw', new THREE.BufferAttribute(this.u.slice(0, n * 3), 3)); g.setAttribute('dat', new THREE.BufferAttribute(this.d.slice(0, n * 4), 4)); g.setAttribute('col', new THREE.BufferAttribute(this.c.slice(0, n * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(this.i.slice(0, this.ni), 1)); return g;
  }
}

// ================================================================ ÉCLAIRAGE COMMUN
const PD = PLANET.center.clone().normalize();
const LIGHT = /* glsl */`
uniform vec3 uSunDir, uSunColor; uniform float uSunVis, uTime;
const vec3 PD = vec3(${PD.x.toFixed(4)}, ${PD.y.toFixed(4)}, ${PD.z.toFixed(4)});
const vec3 CREAM = vec3(1.0, .74, .50);
float h2(vec2 p, float s){ return hash13(vec3(p, s)); }
// créneau centré (largeur w dans une période 1) et joint, filtrés selon l'empreinte fw du pixel
float pulse(float x, float w, float fw){ float d = abs(fract(x) - .5); float a = 1. - smoothstep(w*.5 - fw*.5, w*.5 + fw*.5 + 1e-4, d); return mix(a, w, smoothstep(.4, 1., fw)); }
float seam(float x, float w, float fw){ float d = .5 - abs(fract(x) - .5); return (1. - smoothstep(w, w + fw + 1e-4, d)) * (1. - smoothstep(.25, .8, fw)); }
vec3 shade(vec3 N, vec3 V, vec3 alb, float rough, float f0, float ao, float sh){
  float nl = max(dot(N, uSunDir), 0.) * sh, nv = max(dot(N, V), .02); vec3 H = normalize(uSunDir + V); float nh = max(dot(N, H), 0.), vh = max(dot(V, H), 0.);
  float a2 = rough*rough; a2 *= a2; float q = nh*nh*(a2 - 1.) + 1.; float D = a2 / (3.1416*q*q); float F = f0 + (1. - f0)*pow(1. - vh, 5.);
  vec3 sun = uSunColor * uSunVis * 2.6; vec3 c = sun * nl * (alb + min(D*F*.3, 5.));
  float pl = dot(N, PD)*.5 + .5; float pv = .06 + .94*uSunVis;
  c += alb * ao * (CREAM * .17 * pl*pl * pv + vec3(.020,.032,.060) * (1.2 + .5*N.y));
  vec3 R = reflect(-V, N); float fr = f0 + (1. - f0)*pow(1. - nv, 5.)*(1. - rough*.6);
  c += ao * fr * (CREAM * .55 * pv * smoothstep(.72, .97, dot(R, PD)) + vec3(.03,.05,.09)*(R.y*.5+.6));
  return c;
}
`;
const sunU = () => ({ uTime: U.uTime, uSunDir: U.uSunDir, uSunColor: U.uSunColor, uSunVis: U.uSunVis });
const uRes = { value: 1080 };
const hookRes = m => { m.onBeforeRender = r => { const t = r.getRenderTarget(); uRes.value = t ? t.height : r.domElement.height; }; return m; };
const TAIL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

// ================================================================ VILLE
const NCYL = 16;
export function createCity({ scene }) {
  const R = rng(4242), group = new THREE.Group(); group.name = 'ville';
  const rr = (a, b) => a + (b - a) * R();
  const pts = [];                                   // lumières ponctuelles : x,y,z, taille, r,g,b, clignotement
  const lamp = (p, s, c, bl = 0) => pts.push(p[0], p[1], p[2], s, c[0], c[1], c[2], bl);
  const AMB = [1, .56, .2], WHI = [1, .84, .62], TUR = [.2, .95, .85], RED = [1, .13, .05];
  // axe du tunnel : ajustement quadratique du rail (le shader en a besoin)
  const s = [0, 0, 0, 0]; { const r = railAt(0), z0 = 40; const at = z => { let lo = 0, hi = 8; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; railAt(m, r); r.pos.z > z ? lo = m : hi = m; } return r.pos; };
    const m = at(z0 - 170), mx = m.x, my = m.y, e = at(z0 - 340); s[0] = 4 * mx - e.x; s[1] = 2 * e.x - 4 * mx; s[2] = 4 * my - e.y; s[3] = 2 * e.y - 4 * my; }
  const ax = z => { const k = Math.max(0, (40 - z) / 340); return [s[0] * k + s[1] * k * k, s[2] * k + s[3] * k * k]; };

  const B = new Builder(90000), T = new Builder(60000);
  // ---------------------------------------------------------------- tours
  const tow = [], cyl = [];
  const env = (x, z) => ({
    up: 30 + 330 * Math.exp(-((x + 80) ** 2 + (z - 40) ** 2) / 21000) + 420 * Math.exp(-((x - 200) ** 2 + (z + 70) ** 2) / 9000) + 170 * Math.exp(-((x + 260) ** 2 + (z + 60) ** 2) / 9000),
    dn: 30 + 280 * Math.exp(-((x - 95) ** 2 + (z + 30) ** 2) / 19000) + 360 * Math.exp(-((x + 200) ** 2 + (z - 90) ** 2) / 9000) + 130 * Math.exp(-((x - 60) ** 2 + (z - 250) ** 2) / 12000),
  });
  // les massifs : volumes pleins qui portent la silhouette. [x, z, rayon, côtés, y départ, y fin, étages, resserrement]
  const MAS = [[-134, 22, 66, 7, -30, 840, 10, .885], [-134, 22, 64, 7, -30, -250, 4, .78], [130, -8, 60, 6, 30, 270, 4, .80], [130, -8, 62, 6, 30, -650, 8, .85],
    [-6, 34, 90, 9, 68, 345, 5, .79], [4, 26, 82, 8, -68, -290, 4, .76], [8, -84, 50, 6, 68, 205, 3, .78], [0, -78, 46, 6, -68, -180, 3, .74],
    [-62, 212, 44, 5, 0, 470, 6, .82], [-62, 212, 42, 5, 0, -170, 3, .74], [196, 128, 40, 6, 0, 330, 5, .80], [196, 128, 40, 6, 0, -150, 3, .72], [-226, -62, 40, 5, 0, 215, 4, .78], [-226, -62, 42, 5, 0, -360, 5, .80], [82, 208, 36, 7, 0, 190, 3, .8], [82, 208, 36, 7, 0, -250, 4, .8]];
  for (let k = 0; k < 2600 && tow.length < 46; k++) {
    const a = R() * TAU, d = 300 * Math.pow(R(), .62), x = d * cos(a), z = d * sin(a), r = lerp(4.5, 15, R() ** 1.9) * (d < 170 ? 1.25 : .9);
    if (z < -120 && Math.abs(x) < 125 + (-120 - z) * .25) continue; if (MAS.some(m => hyp(m[0] - x, m[1] - z) < m[2] * .92 + r)) continue; if (tow.some(t => hyp(t.x - x, t.z - z) < (t.r + r) * 1.35 + 7)) continue;
    const e = env(x, z), f = lerp(.5, 1, R() ** .6); tow.push({ x, z, r, up: e.up * f, dn: e.dn * lerp(.5, 1, R() ** .6), n: [3, 4, 4, 5, 6, 6, 8][R() * 7 | 0], rot: R() * TAU, tw: R() < .3 ? rr(-.05, .05) : 0, seed: R() * 255 | 0, hue: R() });
  }
  const inTun = (x, z, m) => Math.abs(x) < m && z < 125 && z > -330;
  const poly = (x, y, z, r, n, rot) => Array.from({ length: n }, (_, i) => [x + r * cos(rot + i / n * TAU), y, z + r * sin(rot + i / n * TAU)]);
  /** fût de y0 vers y1 (dans un sens ou l'autre), redans, corniches lumineuses, ailettes, flèche */
  function shaft(t, y0, y1) {
    const dir = Math.sign(y1 - y0), H = Math.abs(y1 - y0); if (H < 25) return; const ns = Math.max(2, Math.round(H / 75)); let y = y0, r = t.r, rot = t.rot; const nf = t.n;
    B.seed = t.seed; const w = t.hue; B.col = w < .55 ? [.17, .165, .17, 0] : w < .8 ? [.30, .26, .215, 0] : [.11, .135, .165, 0];
    for (let j = 0; j < ns; j++) {
      const h = H * .86 / ns * rr(.75, 1.25), r1 = r * rr(.88, .97), nn = Math.max(1, Math.ceil(h / 32)), S = [], vs = [];
      for (let q = 0; q <= nn; q++) { const k = q / nn; S.push(poly(t.x, y + dir * h * k, t.z, lerp(r, r1, k), nf, rot + t.tw * q)); vs.push(y + dir * h * k); }
      rot += t.tw * nn; B.kind = 1; B.loft(S, { vs, c0: false, c1: true, capKind: 0 });
      // ailettes d'arête : font la silhouette et l'ombre
      if (nf <= 6 && (t.seed + j) % 3 !== 0) { B.kind = 0; for (let i = 0; i < nf; i++) { const a = S[0][i], b = S[nn][i], o = nrm([a[0] - t.x, 0, a[2] - t.z]); const ex = 1 + r * .07; B.beam(add(a, o, ex * .3), add(add(b, o, ex * .3), [0, dir * rr(1, 9), 0]), .9 + r * .04, ex * 1.5, o); } }
      y += dir * h;
      // corniche + terrasse
      B.kind = 0; const rc = r1 * rr(1.06, 1.3), yc = y - dir * 1.5; B.loft([poly(t.x, yc, t.z, rc, nf, rot), poly(t.x, yc + dir * 1.6, t.z, rc, nf, rot)], { v0: yc });
      B.kind = 2; const c0 = B.col, tur = R() < .16; B.col = tur ? [.1, .62, .56, .16] : [1, .60, .26, .2]; B.loft([poly(t.x, yc - dir * .75, t.z, rc * .985, nf, rot), poly(t.x, yc - dir * .1, t.z, rc * .985, nf, rot)], { v0: yc, c0: false, c1: false }); B.col = c0;
      if (R() < .5) lamp([t.x + rc * cos(rot), y, t.z + rc * sin(rot)], 1.1, R() < .8 ? AMB : TUR);
      r = r1 * rr(.74, .93);
    }
    // flèche
    const hs = H * rr(.1, .22) + 8; B.kind = 0; B.loft([poly(t.x, y, t.z, r * .55, 4, rot), poly(t.x, y + dir * hs * .35, t.z, r * .26, 4, rot), poly(t.x, y + dir * hs * .36, t.z, r * .13, 4, rot), poly(t.x, y + dir * hs, t.z, .25, 4, rot)], { v0: y });
    for (let i = 0; i < 3; i++) B.box([t.x, y + dir * hs * rr(.3, .7), t.z], [r * rr(.2, .5), 0, 0], [0, .4, 0], [0, 0, r * rr(.1, .4)]);
    lamp([t.x, y + dir * hs, t.z], 2.4, RED, 1 + R()); lamp([t.x, y + dir * hs * .36, t.z], 1.2, WHI);
    t[dir > 0 ? 'top' : 'bot'] = y; t[dir > 0 ? 'tip' : 'tail'] = y + dir * hs;
  }
  /** massif : corps à redans, pilastres, terrasses habitées, grandes baies */
  function massif([x, z, r0, n, ya, yb, ns, tp_], idx) {
    const dir = Math.sign(yb - ya), H = Math.abs(yb - ya), rot = idx * .7 + .3, ir = Array.from({ length: n }, () => rr(.86, 1.12)); let y = ya, r = r0, wsum = 0; const hs = Array.from({ length: ns }, (_, i) => { const h = rr(.7, 1.3) * (1 - .035 * i); wsum += h; return h; });
    const sec = (yy, rad, ex = 0) => ir.map((q, i) => { const a = rot + i / n * TAU, d = rad * q + ex; return [x + d * cos(a), yy, z + d * sin(a)]; }); const tone = [[.150, .143, .140, 0], [.215, .190, .160, 0], [.105, .118, .138, 0]][idx % 3];
    for (let j = 0; j < ns; j++) {
      const h = hs[j] / wsum * H, r1 = r * .965, nn = Math.max(1, Math.ceil(h / 26)), S = [], vs = []; for (let q = 0; q <= nn; q++) { const k = q / nn; S.push(sec(y + dir * h * k, lerp(r, r1, k))); vs.push(y + dir * h * k); }
      B.seed = (idx * 53 + j * 19) & 255; B.col = tone; B.kind = 1; B.ex = 1; B.loft(S, { vs, c0: j === 0, c1: true, capKind: 0 }); B.ex = 0;
      const A = S[0], C = S[nn], y2 = y + dir * h, rn = r1 * tp_ * rr(.93, 1.05);
      for (let i = 0; i < n; i++) { // pilastres et contreforts d'angle
        const a = A[i], b = A[(i + 1) % n], c = C[i], d = C[(i + 1) % n], W = hyp(...sub(b, a)), m = Math.max(1, Math.round(W / 15)), o = nrm([(a[0] + b[0]) / 2 - x, 0, (a[2] + b[2]) / 2 - z]); B.kind = 0; B.col = mul(tone, 1.25).concat(0);
        for (let q = 0; q < m; q++) { if (q && R() < .25) continue; const k = q / m, w = q ? rr(.8, 1.5) : 2.6, e = q ? rr(1.4, 2.6) : 3.2; B.seed = R() * 255 | 0; const p0 = mix3(a, b, k), p1 = add(mix3(c, d, k), [0, dir * (q ? rr(-6, 2) : rr(2, 8)), 0]); B.beam(add(p0, o, e * .3), add(p1, o, e * .3), w * 2, e * 1.6, o); }
        // grandes baies : halls de plusieurs étages, rares et chauds
        if (R() < .42 && W > 22) { const k = rr(.25, .75), kk = rr(.2, .7), c0 = add(mix3(mix3(a, b, k), mix3(c, d, k), kk), o, .5), tn = nrm(sub(b, a)); B.kind = 8; B.seed = R() * 255 | 0; B.col = R() < .15 ? [.3, .95, .85, 0] : [1, .56, .24, 0]; const w = rr(3, 7), hh = Math.min(h * .3, rr(5, 14)); B.box(c0, mul(tn, w), [0, hh, 0], mul(o, .9)); B.kind = 0; B.col = mul(tone, 1.4).concat(0); B.box(add(c0, [0, hh + .8, 0]), mul(tn, w + 1.4), [0, .8, 0], mul(o, 2.4)); }
        // balcons continus
        for (let q = 0; q < 2; q++) if (R() < .5) { const kk = rr(.1, .9); B.kind = 0; B.col = mul(tone, 1.1).concat(0); B.beam(add(mix3(a, c, kk), o, 1.2), add(mix3(b, d, kk), o, 1.2), 3.4, 1.1); }
      }
      // corniche épaisse et sa ligne de lumière
      B.kind = 0; B.col = mul(tone, 1.35).concat(0); B.seed = R() * 255 | 0; B.loft([sec(y2 - dir * 3.4, r1, 3), sec(y2 + dir * 1.4, r1, 4.6)], { v0: y2 }); B.kind = 2; B.col = [1, .60, .28, .15]; B.loft([sec(y2 - dir * 4.6, r1, 1.9), sec(y2 - dir * 3.6, r1, 1.9)], { v0: y2, c0: false, c1: false });
      // terrasse : édicules, jardins
      const band = r1 - rn; for (let q = 0, nq = Math.round(r1 * .42); q < nq; q++) { const a = R() * TAU, k = ((a - rot) / TAU % 1 + 1) % 1 * n, f = lerp(ir[Math.floor(k) % n], ir[(Math.floor(k) + 1) % n], k % 1) * .93, d = lerp(rn * f + 2, r1 * f, rr(.25, .85)), o = [cos(a), 0, sin(a)], t = [-o[2], 0, o[0]]; const g = R() < .28; B.kind = g ? 4 : R() < .75 ? 1 : 0; B.seed = R() * 255 | 0; B.col = g ? [.10, .34, .12, 0] : mul(tone, rr(.8, 1.7)).concat(0); const e = rr(2.5, 7), hh = g ? 2.4 : rr(3, 15) * (R() < .2 ? 2 : 1); B.box([x + o[0] * d, y2 + dir * hh, z + o[2] * d], mul(t, e), [0, hh, 0], mul(o, Math.min(band * .35 + 1.5, rr(2, 6)))); if (R() < .2) lamp([x + o[0] * r1, y2 + dir * 2, z + o[2] * r1], 1, AMB); }
      y = y2; r = rn;
    }
    B.kind = 0; B.col = tone; const L = H * .10 + 20; B.loft([sec(y, r * .7), sec(y + dir * L * .3, r * .5), sec(y + dir * L * .32, r * .22), sec(y + dir * L, .2)], { v0: y }); lamp([x, y + dir * L, z], 3.4, RED, 1.2); for (let i = 0; i < 4; i++) lamp([x + r * cos(i * 1.6), y + dir * L * .3, z + r * sin(i * 1.6)], 1.6, RED, 1.2);
    return y;
  }
  for (const t of tow) {
    const tu = inTun(t.x, t.z, 66 + t.r), a = tu ? rr(64, 72) : 0; const d = tu ? rr(64, 74) : 0; t.y0 = a; t.y1 = -d;
    t.top = t.tip = a; t.bot = t.tail = -d; shaft(t, a, Math.min(t.up, 800)); shaft(t, -d, -Math.min(t.dn, 610));
    cyl.push({ x: t.x, z: t.z, r: t.r * .72, a: tu ? a : t.bot, b: t.top, w: t.r * (t.top - (tu ? a : t.bot)) });
  }
  for (const [i, m] of MAS.entries()) { const y = massif(m, i), up = m[5] > m[4]; const t = { x: m[0], z: m[1], r: m[2] * .7, y0: up ? m[4] : 0, y1: up ? 0 : m[4], top: up ? y : m[4], bot: up ? m[4] : y, n: m[3], rot: 0, mas: 1 }; tow.push(t); cyl.push({ x: m[0], z: m[1], r: m[2] * .72, a: t.bot, b: lerp(m[4], y, up ? .8 : 0), w: 1e6 + m[2] * Math.abs(y - m[4]) }); if (!up) cyl[cyl.length - 1].b = m[4]; }
  const slim = tow.filter(t => !t.mas);
  // petites excroissances : balcons, machines, antennes
  for (let k = 0; k < 900; k++) {
    const t = slim[R() * slim.length | 0], up = R() < .62; const y = up ? lerp(t.y0, t.top, R()) : lerp(t.y1, t.bot, R()); if (Math.abs(y) < 5 && Math.abs(t.y0) > 5) continue;
    const f = up ? (y - t.y0) / (t.top - t.y0 + 1) : (y - t.y1) / (t.bot - t.y1 + 1), r = t.r * lerp(1, .5, f) * cos(Math.PI / t.n) + .4, a = t.rot + (Math.floor(R() * t.n) + .5) / t.n * TAU + rr(-.2, .2), o = [cos(a), 0, sin(a)], q = [-sin(a), 0, cos(a)];
    B.seed = R() * 255 | 0; B.kind = R() < .3 ? 1 : 0; const g = rr(.08, .3); B.col = [g, g * .97, g * .92, 0]; const w = rr(.6, 2.6), h = R() < .3 ? rr(4, 12) : rr(.5, 2), e = rr(.8, 2.6);
    B.box([t.x + o[0] * (r + e * .5), y, t.z + o[2] * (r + e * .5)], mul(q, w), [0, h, 0], mul(o, e));
  }
  // ---------------------------------------------------------------- cœur ajouré : anneaux polygonaux brisés, inclinés
  const rings = [[152, 92, 44, 21, 0, .4, .5, 13], [146, -92, 40, 22, 0, 1.9, .5, 13], [236, 168, 21, 17, .05, 2.6, 3.3, 15], [226, -196, 24, 20, .05, 4.1, 3.0, 15], [276, 20, 18, 18, 0, 5.2, 2.5, 21]];
  const ringPt = (g, a, r) => { const x = r * cos(a), z = r * sin(a); return [x, g[1] + (x * cos(g[5]) + z * sin(g[5])) * g[4] * 1.6, z]; };
  for (const g of rings) {
    const [r, , w, h, , , gap, n] = g; const a0 = -Math.PI / 2 + gap / 2 + (gap ? .12 : 0), span = TAU - gap; const N = n * 2; let prev = null;
    const sec = a => { const i = ringPt(g, a, r - w), o = ringPt(g, a, r + w); return [add(i, [0, h * .3, 0]), add(mix3(i, o, .22), [0, h * .5, 0]), add(mix3(i, o, .8), [0, h * .5, 0]), add(o, [0, h * .12, 0]), add(mix3(i, o, .86), [0, -h * .5, 0]), add(mix3(i, o, .3), [0, -h * .72, 0])]; };
    for (let j = 0; j < N; j++) {
      const a = a0 + span * j / N, b = a0 + span * (j + .965) / N; if (r > 180 && R() < .10) continue; const S0 = sec(a), S1 = sec(b);
      if (S0.some(p => inTun(p[0], p[2], 58) && Math.abs(p[1] - 6) < 60)) continue;
      B.seed = R() * 255 | 0; B.col = R() < .5 ? [.20, .185, .175, 0] : [.13, .14, .16, 0]; B.kind = 1; B.loft([S0, S1], { v0: r * a, capKind: 0, kindOf: i => i === 1 ? 0 : 1 });
      // terrasse : jardins vitrés, édicules, garde-corps lumineux
      const m = (a + b) / 2, up = [0, 1, 0], tan = nrm(sub(ringPt(g, m + .01, r), ringPt(g, m, r))), out = [cos(m), 0, sin(m)], c = add(ringPt(g, m, r), [0, h * .5, 0]), L = r * span / N * .5;
      if (R() < .4) { B.kind = 4; B.col = [.10, .34, .12, 0]; const q = (k, x, y) => add(add(add(c, tan, k * L * .85), out, x * w * .5), up, y); const pr = k => [q(k, -1, 0), q(k, -.85, 4.5), q(k, -.35, 7.5), q(k, .35, 7.5), q(k, .85, 4.5), q(k, 1, 0)]; B.loft([pr(-1), pr(1)], { capKind: 4 }); lamp(q(0, 0, 9), 1.4, [.5, 1, .6]); }
      for (let q = 0; q < 6 + w * .34; q++) { const hh = rr(4, 24) * (R() < .25 ? 2.1 : 1); B.kind = R() < .6 ? 1 : 0; B.seed = R() * 255 | 0; const e = rr(2, 6); B.col = mul([.17, .16, .15], rr(.6, 1.6)).concat(0); B.box(add(add(add(c, tan, rr(-.85, .85) * L), out, rr(-.6, .6) * w), up, hh * .5 - .2), mul(tan, e), [0, hh * .5, 0], mul(out, rr(2, 6))); }
      for (let q = 0; q < 4; q++) lamp(add(ringPt(g, lerp(a, b, q / 4), r + w * 1.02), [0, h * .16, 0]), .9, R() < .12 ? TUR : AMB);
      // poutre suspendue sous l'anneau
      B.kind = 0; const e0 = add(ringPt(g, a, r), [0, -h * .72, 0]), e1 = add(ringPt(g, b, r), [0, -h * .72, 0]), z = [0, -rr(6, 26), 0]; B.beam(e0, add(mul(add(e0, e1), .5), z), 1.4, 1.4); B.beam(e1, add(mul(add(e0, e1), .5), z), 1.4, 1.4); if (R() < .4) lamp(add(mul(add(e0, e1), .5), z), 1.6, RED, 1.5);
    }
    // rayons vers l'intérieur
    for (let j = 0; j < 7; j++) { const a = a0 + span * (j + rr(.2, .8)) / 7, p = ringPt(g, a, r - w), q = ringPt(rings[g[1] > 0 ? 0 : 1], a + rr(-.2, .2), 185); if (r < 200) continue; if (inTun(p[0], p[2], 70) || inTun(q[0], q[2], 70)) continue; B.kind = 1; B.seed = R() * 255 | 0; B.col = [.16, .16, .17, 0]; B.beam(p, q, 11, 10); B.kind = 0; B.beam(add(p, [0, -9, 0]), add(q, [0, -9, 0]), 1.4, 1.4); }
  }
  // ---------------------------------------------------------------- ponts entre tours
  let nb = 0; for (let k = 0; k < 1500 && nb < 46; k++) {
    const a = tow[R() * tow.length | 0], b = tow[R() * tow.length | 0]; if (a === b) continue; const d = hyp(a.x - b.x, a.z - b.z); if (d > 125 || d < 30) continue;
    const up = R() < .6, y = up ? rr(40, Math.min(a.top, b.top) * .9) : rr(-40, Math.max(a.bot, b.bot) * .9); if (up ? Math.min(a.top, b.top) < 60 : Math.max(a.bot, b.bot) > -60) continue; if (Math.abs(y) < 66 && (inTun(a.x, a.z, 75) || inTun(b.x, b.z, 75) || a.x * b.x < 0)) continue;
    nb++; B.kind = 1; B.seed = R() * 255 | 0; B.col = [.19, .175, .165, 0]; const p = [a.x, y, a.z], q = [b.x, y + rr(-6, 6), b.z], hh = rr(3, 6.5); B.beam(p, q, rr(4, 9), hh * 1.5); B.kind = 0; const m = add(mul(add(p, q), .5), [0, -hh - d * .1, 0]); B.beam(mix3(p, q, .12), m, .9, .9); B.beam(mix3(p, q, .88), m, .9, .9); lamp(m, 1, AMB);
  }
  // ---------------------------------------------------------------- blocs de glace d'ancrage + haubans en harpe
  const cab = []; const cable = (a, b, w, lit) => { for (let i = 0; i <= 20; i++) { const p = mix3(a, b, i / 20); if (p[2] < 130 && p[2] > -700 && Math.abs(p[0]) < 66 + Math.max(0, -250 - p[2]) * .2 && Math.abs(p[1] - 6) < 74) return; } cab.push(a[0], a[1], a[2], b[0], b[1], b[2], w, lit); };
  const ico = new THREE.IcosahedronGeometry(1, 8).attributes.position, anch = [[-505, 330, 190, 62], [470, 250, 330, 50], [-430, -300, -330, 70], [520, -210, -190, 60], [-540, 40, -170, 46]];
  const nz = (x, y, z, q) => { const v = [sin(x * 3.1 + q) * cos(y * 2.7 - q), sin(y * 5.3 + z * 4.1 + q * 2), sin(z * 9.7 - x * 8.3 + q) * .5, sin(x * 17 + y * 13 + q) * .25]; return 1 + .17 * v[0] + .10 * v[1] + .11 * v[2] + .06 * v[3]; };
  for (const [i, A] of anch.entries()) {
    B.kind = 3; B.col = [.25, .27, .29, 0]; B.seed = i * 30; const q = i * 2.3, sx = rr(.75, 1.05), sy = rr(.8, 1.35), sz = rr(.75, 1.05);
    const pl = Array.from({ length: 38 }, () => { const u = rr(-1, 1), a = R() * TAU, h = Math.sqrt(1 - u * u); return [h * cos(a), u, h * sin(a), rr(.72, 1.08)]; });
    const P = k => { const x = ico.getX(k), y = ico.getY(k), z = ico.getZ(k); let r = 1.25; for (const p of pl) { const d = x * p[0] + y * p[1] + z * p[2]; if (d > .05) r = Math.min(r, p[3] / d); } r *= A[3] * 1.15 * (1 + .22 * (nz(x * 2.9, y * 2.9, z * 2.9, q) - 1)); return [A[0] + x * r * sx, A[1] + y * r * sy, A[2] + z * r * sz]; };
    for (let k = 0; k < ico.count; k += 3) { const a = P(k), b = P(k + 1), c = P(k + 2), n = nrm(crs(sub(b, a), sub(c, a))); const j = B.vert(a, ...n, 0, 0, 9); B.vert(b, ...n, 9, 0, 9); B.vert(c, ...n, 0, 9, 9); B.i[B.ni++] = j; B.i[B.ni++] = j + 1; B.i[B.ni++] = j + 2; }
    // collier d'ancrage et harpe
    const dir = nrm([-A[0], 0, -A[2]]), C = add(A, dir, A[3] * .93), side = [-dir[2], 0, dir[0]]; B.kind = 1; B.col = [.3, .29, .3, 0];
    for (let k = -3; k <= 3; k++) { B.seed = R() * 255 | 0; B.box(add(add(C, [0, k * 9, 0]), side, rr(-6, 6)), mul(side, rr(6, 13)), [0, rr(2.5, 4), 0], mul(dir, rr(5, 11))); lamp(add(add(C, [0, k * 9, 0]), dir, 12), 1.5, k % 2 ? AMB : WHI, 0); }
    const near = tow.map(t => ({ t, d: hyp(t.x - A[0], t.z - A[2]) - (A[1] > 0 ? t.top : -t.bot) * .55 })).sort((a, b) => a.d - b.d).slice(0, 4);
    for (const [j, { t }] of near.entries()) { const n = j < 1 ? 11 : j < 3 ? 5 : 0, y0 = A[1] > 0 ? Math.max(t.y0, 0) + 30 : t.y1 - 30, y1 = (A[1] > 0 ? t.top : t.bot) * .97; for (let k = 0; k < n; k++) cable(add(add(C, [0, (k / (n - 1) - .5) * 54, 0]), side, (j - 1.5) * 6), [t.x, lerp(y0, y1, k / (n - 1)), t.z], k % 5 === 0 ? .9 : .45, k % 4 === 0 ? 1 : 0); }
  }
  for (const g of rings) for (let k = 0; k < 7; k++) { const a = R() * TAU, p = ringPt(g, a, g[0]); let best = null, bd = 1e9; for (const t of tow) { const d = hyp(t.x - p[0], t.z - p[2]); if (d > 25 && d < bd && t.top > p[1] + 90) { bd = d; best = t; } } if (best && !(Math.abs(p[1]) < 66 && inTun(p[0], p[2], 60))) { cable(p, [best.x, Math.min(best.top, p[1] + rr(120, 300)), best.z], .4, k % 3 === 0 ? 1 : 0); if (best.bot < p[1] - 90 && R() < .6) cable(p, [best.x, Math.max(best.bot, p[1] - rr(100, 260)), best.z], .4, 0); } }

  // ---------------------------------------------------------------- tunnel d'envol
  const NS = 24, shp = Array.from({ length: NS }, (_, i) => { const a = i / NS * TAU, u = sin(a); return u > 0 ? 1 + .30 * u ** 4 : 1 + .07 * u * u; }); // a=0 droite, PI/2 haut
  const shape = a => { const k = ((a / TAU % 1) + 1) % 1 * NS, i = k | 0; return lerp(shp[i % NS], shp[(i + 1) % NS], k - i); };
  const Rz = z => 41 + 5 * smooth(-60, -200, z) + 15 * smooth(-200, -310, z) ** 1.5;
  const tp = (a, z, e = 0) => { const c = ax(z), r = Rz(z) * shape(a) + e; return [c[0] + r * cos(a), c[1] + r * sin(a), z]; };
  const G = (r, g = r, b = r) => { T.col = [r, g, b, 0]; }, em = (r, g, b, i) => { T.kind = 2; T.col = [r, g, b, i]; };
  const st = []; for (let z = 102; z > -306; z -= 12) st.push(z);
  for (const [j, z] of st.entries()) {
    const big = j % 5 === 1, d = big ? 3.4 : 1.7, inn = big ? -4.6 : -1.7, w = big ? 2.5 : 1.1; T.seed = j * 7 & 255;
    for (let i = 0; i < NS; i++) { // nervure
      const a = i / NS * TAU, b = (i + 1) / NS * TAU; T.kind = 5; big ? G(.21, .19, .175) : G(.105, .105, .115);
      const q = (t, r, k) => tp(t, z + k * w, r); const ctr = add(mul(add(q(a, 0, 0), q(b, 0, 0)), .5), [0, 0, 0]);
      const P = [[inn, -.55], [inn, .55], [inn + 1.2, 1], [d, 1], [d, -1], [inn + 1.2, -1]];
      for (let k = 0; k < 6; k++) { const A = P[k], C = P[(k + 1) % 6]; T.quadOut(q(a, A[0], A[1]), q(b, A[0], A[1]), q(b, C[0], C[1]), q(a, C[0], C[1]), ctr, 0); }
      if (big && i % 2 === 0) { T.kind = 0; const m = (a + b) / 2; T.beam(tp(m, z, -5.4), tp(m, z, -3), 1.6, 3.4, [0, 0, 1]); em(1, .62, .3, .5); T.beam(tp(m - .012, z + 2.0, -5.45), tp(m + .012, z + 2.0, -5.45), .35, .35); }
    }
    if (j === st.length - 1) break; const z1 = z - 12, zc = z - 6;
    for (let i = 0; i < NS; i++) { // bordé, qui s'ajoure en hélice vers la sortie
      const a = i / NS * TAU, b = (i + 1) / NS * TAU, m = (a + b) / 2, open = smooth(70, -170, zc) * .78 + .10 + (zc > 60 ? -.3 : 0), hel = .5 + .5 * sin(3 * m - zc * .0165 + 1.1); const solid = hel > open;
      if (solid) {
        const ctr = [ax(zc)[0], ax(zc)[1], zc], gal = hel > open + .22 && Math.abs(cos(m)) > .55 && j % 3 !== 0; T.seed = (i * 37 + j * 91) & 255; const e = gal ? 1.6 : R() < .3 ? .7 : 1.1;
        T.kind = gal ? 1 : 5; G(...(gal ? [.2, .19, .19] : R() < .2 ? [.23, .205, .175] : [.115, .115, .125]));
        const A = tp(a, z, e), B1 = tp(b, z, e), C = tp(b, z1, e), D = tp(a, z1, e); // face interne : u le long de z, v vertical
        if (gal) { const lo = A[1] < B1[1]; const p = lo ? [A, D, C, B1] : [B1, C, D, A]; const n = crs(sub(p[2], p[0]), sub(p[3], p[1])), mm = sub(mul(add(A, C), .5), ctr); T.quad(p[0], p[1], p[2], p[3], p[0][1], p[2][1], dot(n, mm) < 0 ? 1 : -1); }
        else { const n = crs(sub(C, A), sub(D, B1)), mm = sub(mul(add(A, C), .5), ctr); T.quad(A, B1, C, D, -z, -z1, dot(n, mm) < 0 ? 1 : -1); }
        T.kind = 0; G(.26, .25, .25); T.quadOut(tp(a, z, 3.2), tp(b, z, 3.2), tp(b, z1, 3.2), tp(a, z1, 3.2), ctr, -z, -z1);
        if (!gal) for (let q = 0; q < 3; q++) { const t = lerp(a, b, rr(.12, .88)), zz = lerp(z - 2, z1 + 2, R()), l = rr(.6, 4), h = rr(.3, 1.3); T.kind = 5; const g = rr(.06, .26); G(g, g * .97, g * .93); const o = [cos(t), sin(t), 0], tn = [-sin(t), cos(t), 0]; T.box(tp(t, zz, e - h * .8), mul(tn, rr(.4, 1.6)), [0, 0, l], mul(o, h)); }
      } else { // ouverture : croisillon fin
        T.kind = 5; G(.11, .11, .115); if ((i + j) % 2) T.beam(tp(a, z, 1), tp(b, z1, 1), .5, .7); else T.beam(tp(b, z, 1), tp(a, z1, 1), .5, .7);
      }
      if (i % 3 === 0) { T.kind = 5; G(.14, .135, .13); T.beam(tp(a, z, -.2), tp(a, z1, -.2), .7, 1.3, [cos(a), sin(a), 0]); }
      if (i % 6 === 1 || i % 6 === 2) { T.kind = 5; i % 6 === 1 ? G(.4, .27, .17) : G(.16, .17, .19); T.beam(tp(a + .1, z, .1), tp(a + .1, z1, .1), .55, .55, [cos(a), sin(a), 0]); }
    }
    // rampes de lumière hélicoïdales
    for (let k = 0; k < 3; k++) { const h = z => .5 + k * TAU / 3 + (90 - z) * .0055; const a = h(z), b = h(z1); T.kind = 6; T.col = k === 2 ? [.35, .92, 1, .8] : [1, .66, .34, .8]; const o = [cos(a), sin(a), 0]; T.beam(tp(a, z, -2.35), tp(b, z1, -2.35), .55, .3, o); T.kind = 5; G(.12); T.beam(tp(a, z, -1.75), tp(b, z1, -1.75), 1.5, .8, o); }
    // coursives latérales, garde-corps, silhouettes
    if (zc > -245) for (const sg of [-1, 1]) {
      const y = sg > 0 ? -13 : -9, a = sg > 0 ? Math.asin(y / 41) : Math.PI - Math.asin(y / 41), c = ax(zc), xw = Rz(zc) * cos(a) * 1, x0 = c[0] + sg * 35.6, x1 = c[0] + xw + sg * 1.5, yy = c[1] + y; T.kind = 5; G(.26, .25, .24); T.aabox((x0 + x1) / 2, yy, zc, Math.abs(x1 - x0) / 2, .28, 6); G(.4, .24, .12); T.aabox(x0, yy + .1, zc, .16, .35, 6);
      G(.42, .4, .38); T.aabox(x0, yy + 1.25, zc, .045, .045, 6); T.aabox(x0, yy + .8, zc, .03, .03, 6); for (let q = 0; q < 6; q++) T.aabox(x0, yy + .75, z - 1 - q * 2, .04, .55, .04);
      T.beam([x0 + sg, yy - .3, zc], tp(a - sg * .13, zc, 0), .5, .7); em(1, .74, .45, .55); T.aabox(x1 - sg * 1.2, yy + 3.2, zc, .1, .1, 1.5); T.aabox(x0 + sg * .5, yy - .34, zc, .25, .06, .8);
      for (let q = 0; q < 2; q++) if (R() < .72) { const px = x0 + sg * rr(.5, 1.6), pz = zc + rr(-5, 5), h = rr(.82, .95); T.kind = 5; R() < .3 ? G(.7, .3, .1) : G(.09); T.aabox(px, yy + .28 + h * .75, pz, .2, h * .35, .15); T.aabox(px, yy + .28 + h * .2, pz, .15, h * .42, .12); T.aabox(px, yy + .28 + h * 1.72 - .55, pz, .1, .14, .11); }
      if (R() < .4) { T.kind = 5; G(.35, .25, .14); T.aabox(x1 - sg * 1.5, yy + 1.2, zc + rr(-3, 3), .9, .9, rr(.8, 2)); }
    }
    // balisage du radier
    for (const sg of [-1, 1]) { const a = -Math.PI / 2 + sg * .30; em(...(sg > 0 ? [1, .5, .16] : [1, .5, .16]), .6); for (let q = 0; q < 3; q++) { const zz = z - 2 - q * 4; T.beam(tp(a, zz, -.9), tp(a, zz - .9, -.9), .3, .25); } }
  }
  // portiques : jambes hors gabarit, traverse, signaux
  for (const z of [26, -34, -106, -178, -238]) {
    const c = ax(z), t = Rz(z) * 1.26 - 6.2; T.seed = R() * 255 | 0; T.kind = 1; G(.24, .22, .21); T.aabox(c[0], c[1] + t + 1.8, z, 21, 1.7, 2.1); T.kind = 5; G(.4, .37, .33); T.aabox(c[0], c[1] + t - .25, z, 22.5, .35, 2.7); T.aabox(c[0], c[1] + t + 3.8, z, 22, .3, 2.6);
    for (let q = -5; q <= 5; q++) { T.kind = 5; G(.15); T.aabox(c[0] + q * 3.8, c[1] + t - .9, z + 1.5, .55, .5, .5); em(...(Math.abs(q) < 2 ? [.3, 1, .85] : [1, .55, .2]), .75); T.aabox(c[0] + q * 3.8, c[1] + t - .9, z + 2.05, .32, .32, .08); }
    for (const sg of [-1, 1]) { T.kind = 5; G(.3, .29, .28); T.beam([c[0] + sg * 22, c[1] + t + 1, z], tp(Math.PI / 2 - sg * .95, z, 0), 2.2, 2.4, [0, 0, 1]); T.beam([c[0] + sg * 14, c[1] + t + 3, z], tp(Math.PI / 2 - sg * .35, z, 0), 1, 1.2, [0, 0, 1]); }
  }
  // corolle de sortie : longues lames balisées
  for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU, L = [70, 34, 48, 26][i % 4]; T.kind = 0; T.seed = i * 20; G(.32, .30, .28); const o = [cos(a), sin(a), 0], q = [-sin(a), cos(a), 0], S = []; for (let k = 0; k <= 5; k++) { const f = k / 5, b = tp(a, -302, 1), p = [b[0] + o[0] * L * .45 * f * f, b[1] + o[1] * L * .45 * f * f, -302 - L * f], w = lerp(5.5, .5, f), h = lerp(2.2, .4, f); S.push([add(p, q, w), add(p, o, h), add(p, q, -w), add(p, o, -h)]); if (k > 0) lamp(add(p, o, -h - .6), 1.2, i % 3 ? AMB : TUR, 3 + f); } T.loft(S); }

  const uDmg = { value: 0 }, uA = { value: [] }, uB = { value: [] };
  cyl.sort((a, b) => b.w - a.w); for (let i = 0; i < NCYL; i++) { const c = cyl[i]; uA.value.push(new THREE.Vector3(c.x, c.z, c.r)); uB.value.push(new THREE.Vector2(c.a, c.b)); }
  // occlusion ambiante par sommet : masses voisines
  { const p = B.p, d = B.d; for (let i = 0; i < B.nv; i += 4) { if (d[i * 4] === 2 || d[i * 4] === 3) continue; const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], nx = B.n[i * 4] / 127, n2 = B.n[i * 4 + 2] / 127; let o = 0; for (let k = 0; k < tow.length; k++) { const t = tow[k], dx = t.x - x, dz = t.z - z, q = dx * dx + dz * dz; if (q > 8100 || y > t.top || y < t.bot || q < t.r * t.r * 1.2) continue; const l = Math.sqrt(q), c = (dx * nx + dz * n2) / l; if (c > 0) o += c * t.r / l; } const a = Math.exp(-o * 1.1) * (1 - .35 * Math.exp(-(y * y) / 6400)); for (let k = 0; k < 4; k++) d[(i + k) * 4 + 2] = a * 255; } }

  const cityMat = new THREE.ShaderMaterial({
    uniforms: { ...sunU(), uDmg, uCA: uA, uCB: uB, uAx: { value: new THREE.Vector4(...s) } },
    vertexShader: /* glsl */`
      attribute vec3 uvw; attribute vec4 dat; attribute vec4 col; uniform vec3 uSunDir; uniform float uSunVis; uniform vec3 uCA[${NCYL}]; uniform vec2 uCB[${NCYL}];
      varying vec3 vP, vUv; varying vec2 vS; flat varying vec3 vN; flat varying vec4 vC; flat varying vec2 vD;
      void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; vUv = uvw; vN = normalize(mat3(modelMatrix)*normal); vC = col; vD = dat.xy; float sh = 1.; vec2 d = uSunDir.xz; float a = max(dot(d,d), 1e-4), il = inversesqrt(a);
        for (int i=0;i<${NCYL};i++){ vec2 oc = vP.xz - uCA[i].xy; float t = -dot(oc,d)/a; if (t*a*il < uCA[i].z*1.2) continue; float y = vP.y + uSunDir.y*t; if (y < uCB[i].x || y > uCB[i].y) continue; float q = length(oc + d*t); sh *= smoothstep(uCA[i].z*.75, uCA[i].z*1.25, q); }
        vS = vec2(sh, dat.z/255.); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + LIGHT + /* glsl */`
      uniform float uDmg; uniform vec4 uAx; varying vec3 vP, vUv; varying vec2 vS; flat varying vec3 vN; flat varying vec4 vC; flat varying vec2 vD;
      vec3 winCol(float h, float s){ vec3 c = mix(vec3(1.,.42,.11), vec3(1.,.70,.40), h*h); return s > .93 ? mix(c, vec3(.25,.95,.85), .75) : c; }
      // fenêtres : trois niveaux de regroupement, l'énergie moyenne est conservée
      vec3 windows(vec2 m, vec2 fw, float seed, float W, float dead, out float glass){
        float st = floor(fract(seed*.37)*4.); vec2 cell = st < 1. ? vec2(2.4,3.2) : st < 2. ? vec2(5.2,3.4) : st < 3. ? vec2(1.7,4.6) : vec2(3.2,3.); vec2 sz = st < 1. ? vec2(.55,.50) : st < 2. ? vec2(.90,.36) : st < 3. ? vec2(.34,.80) : vec2(.62,.42);
        float n = max(1., floor((W - 1.2)/cell.x)); float off = (W - n*cell.x)*.5; vec2 q = vec2((m.x - off)/cell.x, m.y/cell.y); vec2 f = fw/cell; float in1 = step(0., q.x)*step(q.x, n);
        vec2 id = floor(q); float occ = .16 + .42*h2(floor(q/vec2(7.,6.)), seed) ; occ *= .55 + .9*step(.35, h2(vec2(3., id.y), seed)); float zn = h2(floor(m/vec2(14.,27.) + seed), seed + 31.); float solid = .06 + 1.25*smoothstep(.42,.62, zn); occ *= solid; float big = max(f.x, f.y);
        float h = h2(id, seed), on = step(h, occ); float mk = pulse(q.x, sz.x, f.x)*pulse(q.y, sz.y, f.y); glass = mk*in1*(1. - smoothstep(.5,1.,big));
        float ar = sz.x*sz.y; vec2 fr = fract(q); float inr = mix(1., .55 + .9*fr.y*(.6 + .8*hash11(h*91.7 + floor(fr.x*3.))), 1. - smoothstep(.06,.2,big));
        vec3 e0 = winCol(fract(h/max(occ,.01)*57.), fract(h/max(occ,.01)*113.))*mk*on*inr*(.5 + 1.1*fract(h/max(occ,.01)*31.));
        vec2 q1 = q/vec2(4.,3.); float h1 = h2(floor(q1), seed+7.); vec3 e1 = winCol(fract(h1*57.), fract(h1*13.))*occ*ar*1.05*(h1*h1*3.);
        vec2 q2 = q/vec2(12.,9.); float h22 = h2(floor(q2), seed+3.); vec3 e2 = winCol(.35, 0.)*.26*solid*ar*1.05*(.35 + 1.3*h22);
        float b1 = max(f.x/4., f.y/3.); vec3 e = mix(e0, mix(e1, e2, smoothstep(.30,.8,b1)), smoothstep(.30,.75,big)); return e*in1*(1.-dead)*3.4; }
      void main(){
        float kind = vD.x, seed = vD.y; vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 N = normalize(vN); vec2 m = vUv.xy; vec2 fw = max(fwidth(m), 1e-4); vec3 alb = vC.rgb, e = vec3(0.); float ao = vS.y, sh = vS.x, rough = .55, f0 = .06; float px = max(fw.x, fw.y);
        float dead = 0., burn = 0.; if (uDmg > 0. && kind != 3. && kind != 5. && kind != 6.) { float th = .10 + .85*hash13(floor(vP/vec3(95.,120.,95.) + 40.)); dead = smoothstep(th - .03, th + .02, uDmg); dead *= 1. - step(.93, hash11(floor(uTime*13.) + seed))*step(dead, .98); float b = vnoise(vP*.045)*.65 + vnoise(vP*.17)*.35; burn = smoothstep(.0,.09, b - (1. - uDmg*.52)); alb *= mix(1., .10, smoothstep(-.12,.06, b - (1. - uDmg*.52))); burn *= .55 + .45*vnoise(vec3(vP.xz*.05, vP.y*.05 - uTime*.9)); e += vec3(1.,.16,.02)*burn*.05; }
        if (kind == 2.) { e = vC.rgb*vC.rgb*vC.a*13.*(1. - dead)/(1. + max(0., px - .35)*1.1); alb = vec3(.03); }
        else if (kind == 6.) { float z = -vP.z; float seg = pulse(z/3., .72, fwidth(z)/3.); float ph = fract((z - uTime*210.)/130.); float run = pow(ph, 7.)*7. + pow(fract((z - uTime*210.)/130. + .5), 14.)*3.; e = vC.rgb*vC.rgb*seg*(1.1 + run*2.4); alb = vec3(.02); }
        else if (kind == 8.) { vec2 q = m/vec2(1.9,3.4), f = fw/vec2(1.9,3.4); float fr = max(seam(q.x,.06,f.x), seam(q.y,.04,f.y)); e = vC.rgb*vC.rgb*(1.1 + 1.1*vnoise(vP*.35))*(1.-fr*.9)*(1.-dead)*1.5; alb = vec3(.03); rough = .2; }
        else if (kind == 3.) { float g = vnoise(vP*.05), g2 = vnoise(vP*vec3(.31,.42,.31)), g3 = vnoise(vP*1.3); alb *= .30 + .8*g*g2 + .35*g3; float st = vnoise(vP*vec3(.03,.22,.03) + 3.); alb = mix(alb, vec3(.030,.040,.055), smoothstep(.5,.62, st)*.7);
          float e1 = .9; vec3 gr = vec3(vnoise(vP*.16 + vec3(e1*.16,0,0)), vnoise(vP*.16 + vec3(0,e1*.16,0)), vnoise(vP*.16 + vec3(0,0,e1*.16))) - vnoise(vP*.16); vec3 gs = floor(vec3(g2, vnoise(vP*.31 + 9.), vnoise(vP*.31 + 23.))*4.)/3. - .5; N = normalize(N + gs*.55 - gr*2. + (vec3(g3, vnoise(vP*1.3+9.), g2) - .5)*.35*(1. - smoothstep(.5,2.,px))); rough = .3; f0 = .06; e += vec3(.02,.045,.06)*pow(max(dot(-V, uSunDir), 0.), 3.)*uSunVis; }
        else {
          // tôles : trois échelles, chaque plaque a sa teinte et son infime défaut de planéité
          vec2 p1 = m/vec2(5.,9.), f1 = fw/vec2(5.,9.); p1.x += floor(4.*hash11(floor(p1.y) + seed))*.25; float a = h2(floor(p1), seed); vec2 p2 = m/vec2(1.25,2.1), f2 = fw/vec2(1.25,2.1); float b = h2(floor(p2), seed + 5.); float k1 = 1. - smoothstep(.4,1.2,max(f1.x,f1.y)), k2 = 1. - smoothstep(.4,1.2,max(f2.x,f2.y));
          alb *= mix(1., .72 + .56*a, k1)*mix(1., .86 + .28*b, k2); float sm = max(seam(p1.x,.010,f1.x)*step(.45, fract(a*5.)), seam(p1.y,.007,f1.y))*(kind == 5. ? .55 : .75); sm = max(sm, max(seam(p2.x,.02,f2.x), seam(p2.y,.014,f2.y))*.4*step(.55, a)); alb *= 1. - sm*.62; ao *= 1. - sm*.4;
          N = normalize(N + (vec3(a, b, fract(a*17.)) - .5)*.09*k1); rough = mix(.5, .28 + .45*fract(a*7.), k1); f0 = .12;
          float ed = min(m.x, vUv.z - m.x); alb *= 1. + .5*(1. - smoothstep(.10,.10 + fw.x + .12, ed))*k1;
          if (kind < 1.5) alb *= .62; if (kind == 1.) { float gl; e += windows(m, fw, seed, vUv.z, dead, gl); if (burn > 0.) { vec2 q = m/vec2(2.4,3.2), f = fw/vec2(2.4,3.2); float w = pulse(q.x,.6,f.x)*pulse(q.y,.55,f.y); e += vec3(1.,.24,.035)*burn*w*(1.2 + 5.*pow(h2(floor(q), floor(uTime*6.)), 3.)); } alb = mix(alb, vec3(.02), gl*.9); rough = mix(rough, .12, gl); sm = 0.; }
          sm = 0.; if (kind == 4.) { vec2 q = m/vec2(1.6,2.4); vec2 f = fw/vec2(1.6,2.4); float fr = max(seam(q.x,.05,f.x), seam(q.y,.04,f.y)); float lf = vnoise(vP*vec3(.7,1.3,.7)), l2 = vnoise(vP*.22); vec3 g = mix(vec3(.05,.22,.07), vec3(.45,.62,.18), lf*l2*1.6)*(.4 + 1.3*l2); e += (g*.42 + vec3(1.,.7,.35)*step(.965, h2(floor(q), seed))*2.*k2)*(1.-fr)*(1.-dead); alb = mix(vec3(.02), vec3(.35), fr); rough = .15; }
          if (kind == 5.) { // lumière des trois rampes, calculée ici : elle balaie les parois avec les impulsions
            float s = max(0., (40. - vP.z)/340.); vec2 c = vP.xy - vec2(uAx.x*s + uAx.y*s*s, uAx.z*s + uAx.w*s*s); float z = -vP.z; float r0 = 39. + 5.*smoothstep(60.,200.,z) + 15.*pow(smoothstep(200.,310.,z),1.5);
            float run = .45 + 3.2*pow(fract((z - uTime*210.)/130.), 4.) + 1.3*pow(fract((z - uTime*210.)/130. + .5), 9.); vec3 gl = vec3(0.);
            for (int k=0;k<3;k++){ float an = .5 + float(k)*2.0944 + (90. + z)*.0055; float u = sin(an); vec2 l = vec2(cos(an), u)*r0*(u > 0. ? 1. + .3*u*u*u*u : 1. + .07*u*u); vec3 L = vec3(l - c, 0.); float d2 = dot(L,L); float d = sqrt(d2) + .01; float nl = max(dot(N, L/d)*.75 + .25, 0.); gl += (k == 2 ? vec3(.25,.75,.95) : vec3(1.,.52,.22))*nl*(26./(d2 + 9.) + .0011*max(0., 40.-d)); }
            e += (alb*1.5 + .03)*gl*run*1.5*ao; e += alb*vec3(1.,.62,.36)*.10; }
        }
        if (kind == 5. || kind == 1. || kind == 0.) if (abs(vP.x) < 62. && vP.z < 106. && vP.z > -304. && abs(vP.y - 8.) < 80.) { // le soleil n'entre que par les ouvertures du bordé
          float s = max(0., (40. - vP.z)/340.); vec2 oc = vP.xy - vec2(uAx.x*s + uAx.y*s*s, uAx.z*s + uAx.w*s*s); float z0 = -vP.z; float r0 = 42. + 5.*smoothstep(60.,200.,z0) + 15.*pow(smoothstep(200.,310.,z0),1.5); vec2 d = uSunDir.xy; float A = max(dot(d,d),1e-4), Bq = dot(oc,d); vec2 sc = vec2(1., 1.); float Cq = dot(oc,oc) - r0*r0*1.12; float ds = Bq*Bq - A*Cq;
          if (Cq < 0. && ds > 0.) { float t = (-Bq + sqrt(ds))/A; vec3 q = vec3(oc, vP.z) + uSunDir*t; float an = atan(q.y, q.x); float ia = (floor(an/6.28318*24.) + .5)/24.*6.28318; float jz = floor((102. - q.z)/12.); float zc = 102. - jz*12. - 6.; float op = smoothstep(-70.,170.,-zc)*.78 + .10 - (zc > 60. ? .3 : 0.); float hel = .5 + .5*sin(3.*ia - zc*.0165 + 1.1); float fz = abs(fract((102. - q.z)/12. - .5) - .5)*12.; float sf = .15 + t*.006; sh *= step(hel, op)*smoothstep(1.3 - sf, 1.3 + sf, fz); if (q.z < -304.) sh = 1.; } }
        vec3 c = shade(N, V, alb, rough, f0, ao, sh) + e;
        if (kind != 5.) { float pw = max(dot(N, PD)*.5 + .5, 0.); c += alb*vec3(.085,.15,.30)*(.25 + pw*pw)*(1. - uSunVis)*ao*(kind == 3. ? 1.5 : .8); } // bleu nuit de l'éclipse
        // lueur de la ville sur elle-même, et brume lumineuse des profondeurs
        if (kind != 5.) c += alb*vec3(1.,.50,.22)*(.22*exp(-abs(vP.y)/150.)*(1.2 - N.y*.5))*ao*(1.-dead*.8);
        float hz = (1. - exp(-dist*.00022))*exp(-abs(vP.y + 30.)/260.); c = mix(c, vec3(.075,.060,.062)*(.35 + .65*uSunVis), hz*.6);
        gl_FragColor = vec4(c, 1.);` + TAIL,
  });
  const mB = new THREE.Mesh(B.geometry(), cityMat), mT = new THREE.Mesh(T.geometry(), cityMat); mB.name = 'ville_tours'; mT.name = 'ville_tunnel'; group.add(mT, mB); hookRes(mB); mB.renderOrder = 1; // après tout l'opaque proche : économise le remplissage dans le tunnel

  // ---------------------------------------------------------------- haubans : rubans face caméra d'épaisseur >= 1 pixel
  const quadG = new THREE.InstancedBufferGeometry(); quadG.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); quadG.setIndex([0, 1, 2, 0, 2, 3]);
  const inst = (g, name, arr, size, stride, off) => { const ib = g.userData.ib || (g.userData.ib = new THREE.InstancedInterleavedBuffer(new Float32Array(arr), stride)); g.setAttribute(name, new THREE.InterleavedBufferAttribute(ib, size, off)); };
  inst(quadG, 'iA', cab, 3, 8, 0); inst(quadG, 'iB', cab, 3, 8, 3); inst(quadG, 'iW', cab, 2, 8, 6); quadG.instanceCount = cab.length / 8;
  const mC = new THREE.Mesh(quadG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...sunU(), uRes, uDmg },
    vertexShader: /* glsl */`attribute vec3 iA, iB; attribute vec2 iW; uniform float uRes; varying vec4 vK; varying float vL; varying vec3 vT;
      void main(){ vec3 a = (viewMatrix*vec4(iA,1.)).xyz, b = (viewMatrix*vec4(iB,1.)).xyz; float L = distance(a,b); if (a.z > -1. && b.z > -1.) { gl_Position = vec4(2.,2.,2.,1.); return; } if (a.z > -1.) a = mix(a,b,(-1.-a.z)/(b.z-a.z)); if (b.z > -1.) b = mix(b,a,(-1.-b.z)/(a.z-b.z));
        float x = position.x; vec3 p = mix(a,b,x); vec3 s = normalize(cross(b-a, p)); float px = -p.z*2./(projectionMatrix[1][1]*uRes); float w = max(iW.x*.5, px*.62); p += s*position.y*w; vK = vec4(iW.x*.5/w, iW.y, px, position.y); vL = x*L; vT = normalize(iB-iA); gl_Position = projectionMatrix*vec4(p,1.); }`,
    fragmentShader: LIGHT.replace('float h2(vec2 p, float s){ return hash13(vec3(p, s)); }', '') + /* glsl */`uniform float uDmg; varying vec4 vK; varying float vL; varying vec3 vT;
      void main(){ float t = dot(vT, uSunDir); vec3 c = uSunColor*uSunVis*(.03 + .15*sqrt(max(0., 1. - t*t))) + vec3(.02,.03,.05); float a = clamp(vK.x, 0., 1.); a = max(a, .05);
        vec3 col = c*a*.8; float per = 14.; float f = vK.z/per; col += vK.y*.6*vec3(1.,.55,.22)*pulse(vL/per, max(.05, 1.1*f), f)*mix(2.6, .07/max(.05,1.1*f), smoothstep(.05,.4,f))*(1.-uDmg*.7); gl_FragColor = vec4(col, a);` + TAIL }));
  mC.frustumCulled = false; mC.renderOrder = 2; group.add(mC);

  // ---------------------------------------------------------------- lumières ponctuelles
  const pg = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(new Float32Array(pts), 8); pg.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); pg.setAttribute('aS', new THREE.InterleavedBufferAttribute(ib, 1, 3)); pg.setAttribute('aC', new THREE.InterleavedBufferAttribute(ib, 4, 4));
  const mP = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uRes, uDmg },
    vertexShader: NOISE + /* glsl */`attribute float aS; attribute vec4 aC; uniform float uTime, uRes, uDmg; varying vec3 vC;
      void main(){ vec4 p = viewMatrix*vec4(position,1.); gl_Position = projectionMatrix*p; float px = -p.z*2./(projectionMatrix[1][1]*uRes); float d = aS*5./px; float s = clamp(d, 2.2, 90.); gl_PointSize = s; float k = min(1., d/s); float bl = 1.; float ph = hash13(position*.37);
        if (aC.w > 2.9) bl = .25 + 2.4*pow(1. - fract(uTime*.9 - (aC.w - 3.)*.8), 5.); else if (aC.w > .5) { float f = fract(uTime*.55*aC.w*.7 + ph); bl = .12 + 2.2*exp(-f*9.); }
        bl *= 1. - step(ph, uDmg*.75); vC = aC.rgb*bl*sqrt(k)*2.6; }`,
    fragmentShader: `varying vec3 vC; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; float g = (1.-r); g = g*g*.28 + pow(g, 14.)*2.2; gl_FragColor = vec4(vC*g, 1.);` + TAIL })); mP.frustumCulled = false; mP.renderOrder = 3; group.add(mP);

  // ---------------------------------------------------------------- navettes : files sur des orbites, mues dans le shader
  { const S = new Builder(400); const sec = (z, w, h, y = 0) => [[-w, y, z], [-w * .5, y + h, z], [w * .5, y + h, z], [w, y, z], [w * .6, y - h * .7, z], [-w * .6, y - h * .7, z]];
    S.kind = 0; S.col = [.5, .46, .4, 0]; S.loft([sec(-6, .3, .2), sec(-4, 1.1, .8), sec(3, 1.4, 1.1), sec(5, .9, .7)]); S.col = [.25, .25, .27, 0]; S.aabox(-2.1, 0, 2.5, .5, .5, 2.6); S.aabox(2.1, 0, 2.5, .5, .5, 2.6); S.kind = 2; S.col = [1, .8, .5, .3]; S.aabox(0, .5, -3.6, .7, .22, .5); S.col = [.55, .8, 1, .9]; S.aabox(-2.1, 0, 5.2, .36, .36, .1); S.aabox(2.1, 0, 5.2, .36, .36, .1); S.col = [1, .2, .08, .7]; S.aabox(0, 1.2, 1, .12, .1, .3);
    const g0 = S.geometry(), g = new THREE.InstancedBufferGeometry(); for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); g.setIndex(g0.index); const L = [];
    for (let l = 0; l < 12; l++) { const a = rr(195, 455), b = a * rr(.8, 1.15), y = l < 9 ? rr(-210, 330) : rr(330, 560) * (l % 2 ? 1 : -.8), n = 12 + R() * 16 | 0, sp = rr(26, 48) * (R() < .5 ? -1 : 1), ti = rr(-.35, .35), ph = R() * TAU; let q = 0; for (let k = 0; k < n; k++) { q += rr(.06, .28); L.push(a + rr(-4, 4), b, y + rr(-3, 3), ph + q, sp, ti, rr(.8, 1.7), R() * TAU); } }
    inst(g, 'iA', L, 4, 8, 0); inst(g, 'iB', L, 4, 8, 4); g.instanceCount = L.length / 8;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...sunU(), uRes }, vertexShader: /* glsl */`attribute vec3 uvw; attribute vec4 dat, col, iA, iB; uniform float uTime, uRes; varying vec3 vP, vN; flat varying vec4 vC; flat varying float vK;
        vec3 path(float a){ float x = iA.x*cos(a), z = iA.y*sin(a); float y = iA.z + x*iB.y*.5 + 14.*sin(a*3. + iB.w); return vec3(x, y, z); }
        void main(){ float a = iA.w + uTime*iB.x/iA.x; float s = sign(iB.x); vec3 c = path(a), f = normalize(path(a + .01*s) - c); vec3 r = normalize(cross(f, vec3(0,1,0))), u = cross(r, f); vec4 vc = viewMatrix*vec4(c,1.); float px = -vc.z*2./(projectionMatrix[1][1]*uRes); vec3 q = position*iB.z; if (dat.x == 2.) q *= max(1., px*1.1); vP = c + r*q.x + u*q.y - f*q.z; vN = r*normal.x + u*normal.y - f*normal.z; vC = col; vK = dat.x; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: NOISE + LIGHT + `varying vec3 vP, vN; flat varying vec4 vC; flat varying float vK; void main(){ vec3 c = vK == 2. ? vC.rgb*vC.a*9. : shade(normalize(vN), normalize(cameraPosition - vP), vC.rgb, .4, .08, 1., 1.) + vC.rgb*vec3(1.,.55,.25)*.06; gl_FragColor = vec4(c, 1.);` + TAIL })); m.frustumCulled = false; group.add(m); }

  // ---------------------------------------------------------------- brumes et incendies : quelques panneaux doux
  { const H = []; const sp = (x, y, z, r, c, k) => H.push(x, y, z, r, ...c, k); for (let i = 0; i < 9; i++) { const a = R() * TAU, d = rr(40, 230); sp(d * cos(a), rr(-150, 90), d * sin(a) + 60, rr(130, 250), i % 4 === 3 ? [.006, .020, .024] : [.034, .017, .009], 0); }
    for (let i = 0; i < 26; i++) { const t = tow[R() * tow.length | 0], y = lerp(t.bot, t.top, rr(.15, .9)), a = R() * TAU; if (Math.abs(y) < 60 && inTun(t.x, t.z, 90)) continue; sp(t.x + cos(a) * t.r, y, t.z + sin(a) * t.r, rr(12, 24), [1.5, .40, .07], .1 + .8 * i / 26); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); inst(g, 'iA', H, 4, 8, 0); inst(g, 'iB', H, 4, 8, 4); g.instanceCount = H.length / 8;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uDmg }, vertexShader: `attribute vec4 iA, iB; uniform float uDmg; varying vec2 vQ; varying vec4 vC; varying float vS; void main(){ vQ = position.xy; float k = iB.w > 0. ? smoothstep(iB.w, iB.w + .12, uDmg) : 1. - uDmg*.6; vec4 p = viewMatrix*vec4(iA.xyz,1.); float d = length(p.xyz); if (iB.w <= 0.) k *= smoothstep(iA.w*2.2, iA.w*4., d); vC = vec4(iB.rgb*k, iB.w); vS = iA.x; p.xy += position.xy*iA.w*vec2(1., iB.w > 0. ? 1.5 : 1.); p.z += iB.w > 0. ? 14. : 0.; gl_Position = k <= .001 ? vec4(2.,2.,2.,1.) : projectionMatrix*p; }`,
      fragmentShader: NOISE + `uniform float uTime; varying vec2 vQ; varying vec4 vC; varying float vS; void main(){ float r = dot(vQ,vQ); if (r > 1.) discard; float g = (1.-r); g *= g; if (vC.a > 0.) { vec2 q = vQ; q.x += (vnoise(vec3(vQ.x*3., vQ.y*2.2 - uTime*1.5, vS)) - .5)*.5*(q.y + 1.); float n = fbm(vec3(q.x*9., q.y*3.2 - uTime*2.6, vS), 3); float w = .34*(1. - q.y)*smoothstep(-1., -.55, q.y); float body = 1. - smoothstep(w*.2, w + .05, abs(q.x)); float f = smoothstep(.42, .78, n*.8 + body*.42 - .12)*body; g = f*f*3.2 + g*.10*(.7 + .6*n); } gl_FragColor = vec4(vC.rgb*g, 1.);` + TAIL })); m.frustumCulled = false; m.renderOrder = 4; group.add(m); }

  // ---------------------------------------------------------------- bouclier : trame en phyllotaxie, visible seulement autour des impacts
  const hits = Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, 0, 9)); let hi = 0; const SR = new THREE.Vector3(680, 1040, 680);
  const shield = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uHit: { value: hits } }, vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform vec4 uHit[5]; varying vec3 vP; void main(){ vec3 c = vec3(0.); for (int i=0;i<5;i++){ float t = uHit[i].w; if (t > 2.2) continue; vec3 h = uHit[i].xyz, d = vP - h; float r = length(d), R = 210.*(1. - exp(-t*2.6)) + 5.; if (r > R + 30.) continue; vec3 n = normalize(h), u = normalize(cross(n, vec3(.01,1.,.02))), v = cross(n, u); float a = atan(dot(d,v), dot(d,u)), l = log(r + 4.);
        float p = a*89. + l*55., q = a*144. - l*89.; float gl = length(vec2(dFdx(r), dFdy(r)))/(r + 4.); float fp = gl*62. + .02, fq = gl*100. + .02; float A = abs(sin(p*.5)), B = abs(sin(q*.5)); float w = .045; float kp = 1. - smoothstep(.35,.9,fp), kq = 1. - smoothstep(.35,.9,fq); float ln = mix(.10, 1. - smoothstep(w, w + fp, A), kp)*.8 + mix(.10, 1. - smoothstep(w, w + fq, B), kq)*.55; ln *= smoothstep(3., 16., r);
        float front = exp(-pow((r - R)/(5. + R*.05), 2.)), body = smoothstep(R, R*.35, r)*exp(-t*2.6); float f = exp(-t*1.5); c += (vec3(.35,.80,1.)*(ln*(front*1.5 + body*.55) + front*.10) + vec3(1.,.72,.40)*exp(-r*r/(220. + 1800.*t))*2.5*exp(-t*5.))*f; }
        if (c.b + c.r < .004) discard; gl_FragColor = vec4(c, 1.);`.replace('smoothstep(R, R*.35, r)', '(1. - smoothstep(R*.35, R, r))') + TAIL }));
  shield.scale.copy(SR); shield.frustumCulled = false; shield.renderOrder = 5; group.add(shield);
  const tmp = new THREE.Vector3(); let dTarget = 0;
  scene.add(group);
  return {
    group, radius: 680, tris: (B.ni + T.ni) / 3, parts: { tours: mB, tunnel: mT },
    update(dt) { let act = false; for (const h of hits) { h.w += dt; if (h.w < 2.2) act = true; } shield.geometry.setDrawRange(0, act ? Infinity : 0); uDmg.value = damp(uDmg.value, dTarget, 2, dt); },
    setDamage(k, now = false) { dTarget = clamp(k); if (now) uDmg.value = dTarget; },
    hit(p) { tmp.copy(p).divide(SR); if (tmp.lengthSq() < 1e-6) tmp.set(0, 0, -1); tmp.normalize().multiply(SR); const h = hits[hi = (hi + 1) % hits.length]; h.set(tmp.x, tmp.y, tmp.z, 0); },
  };
}

// ================================================================ LE GÉANT
// Une couronne brisée de lames articulées autour d'un vide où couve une braise. Avant = -Z local.
export function createBoss({ scene }) {
  const R = rng(90210), rr = (a, b) => a + (b - a) * R(), group = new THREE.Group(); group.name = 'geant';
  const B = new Builder(120000), parts = []; // part : { par, joint, axis, ang(state)=>rad, c (centre), born, dir, spin, rate }
  const newPart = o => { parts.push({ par: -1, joint: [0, 0, 0], axis: [1, 0, 0], fold: 0, spread: 0, ph: R() * TAU, sway: 0, open: 0, ...o }); return parts.length - 1; };
  const setCol = g => { B.col = [g, g * .93, g * .88, 0]; };
  const tips = [];

  /** Lame : chemin P(s), largeur W(s), référence de face avant F. Découpée en n pièces articulées, avec tranchée-veine, plaques et peigne. */
  function blade({ P, W, F, n, par = -1, joint, axis, fold = 0, spread = 0, sway = .02, open = 0, thick = .27, comb = 0, plates = 1, seed, flip = 1, skew = 0, layers = 0, gap = null, vein = 0, broken = 0 }) {
    const fr = q => { const e = .004, a = P(Math.max(0, q - e)), b = P(Math.min(1, q + e)), T = nrm(sub(b, a)), f0 = typeof F === 'function' ? F(q) : F, f = nrm(sub(f0, mul(T, dot(f0, T)))); return { p: P(q), T, f, c: mul(crs(T, f), flip) }; };
    const at = (q, c, h) => { const o = fr(q), w = W(q); return add(add(o.p, o.c, skew ? (c + 1) * w - skew : c * w), o.f, h * w * thick); };
    // profil : arête vive, dos bombé, tranchée décentrée
    const prof = [[-1, 0], [-.62, .62], [-.20, 1], [-.135, .42], [.03, .40], [.10, .96], [.55, .58], [1, -.05], [.45, -.7], [-.35, -.85]];
    const kinds = i => i === 3 ? (vein ? 1 : 9) : i === 2 || i === 4 ? 5 : 0; const ids = []; let len = 0; { let a = P(0); for (let i = 1; i <= 20; i++) { const b = P(i / 20); len += hyp(...sub(b, a)); a = b; } }
    for (let k = 0; k < n; k++) {
      const q0 = k / n + (k ? .006 : 0), q1 = (k + 1) / n - (k < n - 1 ? .006 : 0), j = k ? P(k / n) : joint || P(0);
      const id = newPart({ par: k ? ids[k - 1] : par, joint: j, axis: k ? nrm(fr(k / n).c) : axis || nrm(fr(0).c), fold: k ? fold * .28 : fold, spread: k ? spread * .3 : spread, sway: sway * (k ? .6 : 1), open: k ? 0 : open, c: P((q0 + q1) / 2), out: k / n }); ids.push(id);
      B.ex = id; B.seed = (seed * 13 + k * 41) & 255; setCol(.12); const ns = Math.max(4, Math.round(len / n / 22)), S = [], vs = []; for (let i = 0; i <= ns; i++) { const q = lerp(q0, q1, i / ns); S.push(prof.map(([c, h]) => at(q, c, h))); vs.push(q * len); }
      B.loft(S, { vs, ends: true, kindOf: kinds, capKind: 2, aoOf: i => i === 3 ? .4 : i === 2 || i === 4 ? .55 : .85 });
      const L = len * (q1 - q0);
      // strates : dalles épaisses décollées du corps, chacune sa pièce ; bouts déchiquetés
      for (let l = 0; l < layers; l++) { const F0 = [[-.93, .30, 1.42, .30], [-.55, .95, -1.35, .40], [-.70, .02, 2.05, .26], [-.9, .4, -2.1, .3]][l]; const a = lerp(q0, q1, rr(0, l > 1 ? .3 : .06)), z = lerp(q0, q1, rr(l > 1 ? .6 : .93, 1)) + (broken && k === n - 1 ? rr(-.05, .12) : 0); if (F0[2] > 0 && gap && z > gap[0] && a < gap[1]) continue;
        const pid = newPart({ par: id, joint: P(a), axis: nrm(fr(a).c), c: at((a + z) / 2, (F0[0] + F0[1]) / 2, F0[2]), out: k / n, slab: 1 }); B.ex = pid; B.seed = R() * 255 | 0; setCol(rr(.06, .15)); B.kind = 0; const m = 7, Q = []; const j0 = rr(-.12, .12), j1 = rr(-.15, .15); for (let i = 0; i <= m; i++) { const e = i / m, q = Math.min(broken ? 1.12 : 1, lerp(a, z, e)), t = F0[3], c0 = F0[0] + (i === 0 ? j0 : 0) + .1 * sin(e * 7 + l + k), c1 = F0[1] + (i === m ? j1 : 0) - (i % 3 === 1 ? .10 : 0); const qq = Math.min(q, 1); const sh = v => q > 1 ? add(v, fr(1).T, (q - 1) * len) : v; Q.push([at(qq, c0, F0[2]), at(qq, c0 + .07, F0[2] + t), at(qq, c1 - .09, F0[2] + t), at(qq, c1, F0[2] + t * .35), at(qq, c1 - .03, F0[2] - t * .2), at(qq, c0 + .1, F0[2] - t * .2)].map(sh)); }
        B.loft(Q, { ends: true, capKind: 2, aoOf: i => i > 3 ? .25 : 1 }); for (let i = 0; i < 9; i++) { const q = lerp(a, z, rr(.08, .92)); if (q > 1) continue; const o = fr(q), w = W(q); setCol(rr(.06, .2)); B.kind = R() < .3 ? 5 : 0; B.box(at(q, lerp(F0[0], F0[1], rr(.2, .8)), F0[2] + (F0[2] > 0 ? F0[3] : -F0[3] * .2)), mul(o.c, w * rr(.03, .10)), mul(o.T, rr(2, 12)), mul(o.f, rr(1, 3))); } B.ex = id; }
      // plaques de blindage décollées : relief réel, arêtes qui accrochent la lumière
      for (let i = 0; i < L * .20 * plates; i++) { const q = lerp(q0, q1, rr(.03, .97)), w = W(q); if (w < 9) continue; B.ex = id; const fo = R() < .72, sd = R() < .5, c = sd ? rr(-.60, -.30) : rr(.22, .56), h = fo ? (sd ? lerp(.66, .95, (c + .62) / .42) : lerp(.9, .6, (c - .1) / .45)) : -.8; const o = fr(q), a = at(q, c, h); setCol(rr(.07, .19)); B.kind = 0; B.seed = R() * 255 | 0; const lw = w * rr(.08, .19), ll = rr(5, 19), th = rr(.9, 2.8); const sl = fo ? (sd ? -1 : 1) * .38 * thick * 2.2 : 0; const cx = nrm(add(o.c, o.f, sl * -1)); B.box(a, mul(cx, lw), mul(o.T, ll), mul(nrm(crs(cx, o.T)), th)); }
      // machinerie le long de la tranchée
      for (let i = 0; i < L * .34 * plates; i++) { const q = lerp(q0, q1, R()), w = W(q); if (w < 7) continue; const o = fr(q), sd = R() < .5, a = at(q, sd ? rr(-.3, -.19) : rr(.09, .2), .95); setCol(rr(.08, .24)); B.kind = R() < .35 ? 5 : 0; B.seed = R() * 255 | 0; B.box(a, mul(o.c, rr(.5, 2)), mul(o.T, rr(.8, 5)), mul(o.f, rr(.8, 3.6))); }
      // traverses au-dessus de la veine
      for (let i = 0; i < L / 13 * plates; i++) { const q = lerp(q0, q1, (i + .5) / (L / 13)), w = W(q); if (w < 9) continue; const a = at(q, -.19, .93), b = at(q, .09, .93); setCol(.13); B.kind = 0; B.beam(a, b, 1.5 + (i % 4 === 0 ? 2.6 : 0), 1.8, fr(q).f); }
      // peigne d'épines sur l'arête fuyante : longueur modulée, élégante
      if (comb) for (let i = 0; i < L / 5.2; i++) { const q = lerp(q0, q1, (i + .5) / (L / 5.2)), w = W(q); if (w < 4) continue; const o = fr(q), a = at(q, .93, -.05), l = w * comb * (.16 + .42 * Math.pow(.5 + .5 * sin(q * 9 + seed), 2.)) * (i % 2 ? .62 : 1), d = nrm(add(o.c, o.T, .75)), t = add(a, d, l), g = 1.2 + w * .012; setCol(.10); B.kind = 0; const e = mul(o.T, g), f = mul(o.f, g * .8); B.loft([[add(a, e), add(a, f), add(a, e, -1), add(a, f, -1)], [add(t, e, .12), add(t, f, .12), add(t, e, -.12), add(t, f, -.12)]], { c0: false, c1: false }); if (i % 4 === 0) { B.kind = 7; B.box(t, mul(o.c, .7), mul(o.T, .7), mul(o.f, .7)); } }
    }
    tips.push([P(.995), ids[n - 1]], [P(.7), ids[Math.min(n - 1, Math.floor(.7 * n))]]); return { ids, at, fr, len };
  }

  // ---- couronne : arc brisé, lui-même en pièces
  const RC = 152, A0 = -18, A1 = 292, NR = 8, ringIds = [], deg = Math.PI / 180;
  const ringP = (a, r = RC, z = 0) => [r * cos(a), r * sin(a), z + 16 * sin(a * 2 + .6)];
  for (let k = 0; k < NR; k++) {
    const a0 = lerp(A0, A1, k / NR) * deg, a1 = lerp(A0, A1, (k + 1) / NR) * deg, mid = (a0 + a1) / 2; const gk = 1 + .22 * sin(k * 2.4);
    const b = blade({ P: q => ringP(lerp(a0 + .012, a1 - .012, q)), W: () => 27 * gk, F: [0, 0, -1], n: 1, thick: .95, sway: 0, comb: 0, plates: 1.5, seed: k * 7 + 3, flip: -1, vein: k === 2 || k === 5 }); ringIds.push(b.ids[0]);
    // contreforts vers l'arrière
    B.ex = b.ids[0]; for (let i = 0; i < 7; i++) { const a = lerp(a0, a1, (i + .5) / 7), p = ringP(a, RC + rr(-12, 14), 22), e = [cos(a), sin(a), 0]; setCol(rr(.07, .14)); B.kind = i % 2 ? 0 : 5; B.seed = R() * 255 | 0; B.box(add(p, [0, 0, 14]), mul(e, rr(5, 14)), mul([-e[1], e[0], 0], rr(3, 7)), [0, 0, rr(10, 30)]); }
  }
  const ringOf = a => ringIds[clamp(Math.floor((a - A0) / (A1 - A0) * NR), 0, NR - 1)];
  // ---- lames
  // couteaux : fil droit, ventre courbe, pointe tronquée. [angle, longueur, largeur, vrillage, avancée, pièces]
  // deux lames colossales, une troisième, et des moignons brisés
  const BL = [[127, 400, 66, .07, -70, 5, 0], [97, 128, 44, .10, -10, 2, 1], [66, 285, 46, .05, -110, 4, 1], [40, 84, 34, .12, -20, 1, 1], [163, 170, 48, .08, -120, 2, 1], [191, 108, 36, .06, 10, 2, 1], [211, 90, 30, -.10, -60, 1, 1], [236, 405, 70, -.06, -40, 5, 0], [266, 105, 36, -.10, -90, 1, 1], [286, 200, 34, -.08, -10, 3, 0], [4, 74, 26, .08, -30, 1, 1]];
  const blades = BL.map(([an, L, W, sw, zb, n, br], i) => { const a = an * deg; const P = q => { const r = RC + 14 + L * q, t = a + sw * q; return [r * cos(t), r * sin(t), 16 * sin(a * 2 + .6) - 6 + zb * q * q]; };
    const w = q => W * (q < .3 ? lerp(.62, 1, smooth(0, .3, q)) : lerp(1, br ? .5 : .24, Math.pow((q - .3) / .7, 1.4))) * (!br && q > .94 ? 1 - (q - .94) / .06 * .7 : 1);
    return blade({ P, W: w, F: [0, 0, -1], n, par: ringOf(an), joint: P(0), axis: [-sin(a), cos(a), 0], fold: .85 + .12 * (i % 3), spread: .08 + .06 * (i % 4), sway: .02, comb: i === 7 ? .22 : 0, seed: i + 1, flip: sw > 0 ? -1 : 1, skew: W * .8, thick: .27, layers: L > 120 ? 3 : 2, gap: i === 0 ? [.18, .46] : i === 7 ? [0, .30] : null, vein: i === 0 || i === 7 || i === 4, broken: br }); });
  // croissants : fragments d'une seconde couronne éclatée, fil extérieur parfaitement circulaire. [début, fin, rayon, ventre, z]
  const CR = [[142, 212, 330, 46, -30], [74, 112, 372, 36, -70], [252, 282, 330, 32, 20]];
  const cres = CR.map(([a0, a1, r, W, z], i) => { const am = (a0 + a1) / 2, a = am * deg, e = [cos(a), sin(a), 0], id0 = ringOf(am); const P = q => { const t = lerp(a0, a1, q) * deg; return [r * cos(t), r * sin(t), z + 22 * sin(q * 3 + i)]; };
    const b = blade({ P, W: q => W * Math.pow(sin(Math.PI * clamp(q * .97 + .015)), .8) + .6, F: [0, 0, -1], n: 3, par: id0, joint: mul(e, RC), axis: [-sin(a), cos(a), 0], fold: .55 + .1 * i, spread: .02, sway: .018, comb: 0, seed: 80 + i, flip: 1, skew: W, thick: .30, layers: 2 });
    for (const [k, q] of [[0, .2], [1, .5], [2, .8]]) { B.ex = b.ids[k]; const p = add(P(q), nrm(P(q)), -W * .6), s = ringP(lerp(am, lerp(a0, a1, q), .55) * deg, RC + 12, 6); setCol(.10); B.kind = 0; B.seed = i * 9 + k; if (k === 1) { B.beam(p, s, 20, 26); B.kind = 5; B.beam(add(p, [0, 0, -14]), add(s, [0, 0, -14]), 9, 6); } else B.beam(p, s, 7, 11); } return b; });
  // ---- éperons arrière, asymétriques
  for (const [i, [an, L, W]] of [[112, 330, 26], [150, 210, 22], [222, 290, 25], [66, 160, 18], [268, 180, 20], [20, 120, 15]].entries()) { const a = an * deg, e = [cos(a), sin(a), 0]; blade({ P: q => { const r = 158 + 40 * sin(q * 2.6), t = a + .35 * q; return [r * cos(t), r * sin(t), 40 + L * q]; }, W: q => W * (1 - q * .96) + .4, F: e, n: 2, par: ringOf(an), axis: [-sin(a), cos(a), 0], fold: 0, spread: -.12, sway: .015, comb: 0, plates: .7, seed: 40 + i }); }
  // ---- iris : sept éclats qui masquent le noyau central
  for (let i = 0; i < 5; i++) { const a = [-14, 88, 156, 232, 304][i] * deg, tw = .12, L = [122, 104, 142, 112, 128][i], Wp = [40, 62, 58, 74, 46][i]; const P = q => { const r = 132 - L * q, t = a + tw * q; return [r * cos(t), r * sin(t), -22 - (i % 3) * 7 - 16 * sin(q * 2.8)]; }; blade({ P, W: q => Wp * lerp(1, .42, q * q), F: [0, 0, -1], n: 1, par: ringOf([-14, 88, 156, 232, 290][i]), axis: [-sin(a), cos(a), 0], fold: 0, spread: 0, sway: .02, open: 2.05, thick: .13, comb: 0, plates: 1.1, seed: 60 + i, layers: 1, broken: 1 }); }
  // ---- cœur : éclats en fusion derrière l'iris
  const heart = newPart({ c: [0, 0, 30], out: 0, sway: 0 }); B.ex = heart; for (let i = 0; i < 46; i++) { const a = R() * TAU, u = rr(-1, 1), k = Math.sqrt(1 - u * u), d = [k * cos(a), k * sin(a), u], r = rr(18, 52), l = rr(16, 46), w = rr(5, 15), p = [d[0] * r, d[1] * r, 52 + d[2] * r * .6], s = nrm(crs(d, [.3, .8, .2])), t = crs(d, s); B.kind = i % 3 ? 6 : 0; setCol(.08); B.seed = R() * 255 | 0; const q = z => [add(add(p, d, z), s, w), add(add(p, d, z), t, w), add(add(p, d, z), s, -w), add(add(p, d, z), t, -w)]; const e = z => q(z).map(v => add(mul(v, .04), add(p, d, z), .96)); B.loft([e(-l), q(0), e(l)], { c0: false, c1: false }); }
  // bras qui tiennent le cœur : fins, à l'ancienne couronne
  for (let i = 0; i < 9; i++) { const a = (i * 34 - 8) * deg; B.ex = ringOf(i * 34 - 8); setCol(.09); B.kind = 0; B.seed = i * 9; const p = ringP(a, RC - 22, 20), q = [cos(a + .5) * 48, sin(a + .5) * 48, 62]; B.beam(p, q, 5, 7); B.kind = 1; B.beam(add(p, [0, 0, -4.2]), add(q, [0, 0, -4.2]), 1.3, .8); }

  // ---- noyaux : lentilles en fuseau serties de griffes
  const cdef = []; const nucleus = (idx, pos, id, T, f, k = 1) => {
    B.ex = id; B.seed = idx; const c = crs(T, f), pt = (x, y, z) => add(add(add(pos, c, x), T, y), f, z), rx = 31 * k, ry = 47 * k, rz = 21 * k;
    B.kind = 3; B.col = [1, .4, .1, 0]; const NU = 26, NVv = 16, grid = []; for (let j = 0; j <= NVv; j++) { const v = j / NVv * Math.PI; grid.push(Array.from({ length: NU + 1 }, (_, i) => { const u = i / NU * TAU, x = sin(v) * cos(u), y = cos(v), z = sin(v) * sin(u); const nn = nrm(add(add(mul(c, x / rx), T, y / ry), f, z / rz)); return B.vert(pt(x * rx, y * ry, z * rz), ...nn, x * 2, y * 2, z * 2, 1); })); }
    const hand = dot(crs(c, T), f) < 0; for (let j = 0; j < NVv; j++) for (let i = 0; i < NU; i++) { const a = grid[j][i], b = grid[j][i + 1], d = grid[j + 1][i], e = grid[j + 1][i + 1]; const q = hand ? [a, d, b, b, d, e] : [a, b, d, b, e, d]; for (const x of q) B.i[B.ni++] = x; if (B.nv > B.size - 99) B.grow(); }
    // collerette et griffes
    const col = 20; setCol(.12); for (let i = 0; i < col; i++) { const a = i / col * TAU, b = (i + .86) / col * TAU, q = (t, s, z) => pt(rx * s * cos(t), ry * s * sin(t), z); B.kind = 4; B.ao = .9; const zf = -rz * .5; B.loft([[q(a, 1.02, zf), q(a, 1.10, zf + 13 * k), q(a, 1.42, zf + 9 * k), q(a, 1.6, zf - 16 * k)], [q(b, 1.02, zf), q(b, 1.10, zf + 13 * k), q(b, 1.42, zf + 9 * k), q(b, 1.6, zf - 16 * k)]]); }
    for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU + .2, ca = cos(a), sa = sin(a), S = []; for (let j = 0; j <= 5; j++) { const t = j / 5, s = 1.62 - .95 * t * t, z = lerp(-14, 30, sin(t * 1.5)) * k, w = lerp(9, .6, t) * k, h = lerp(7, .6, t) * k, p = pt(rx * s * ca, ry * s * sa, z), tn = nrm(add(mul(c, -sa), T, ca)), no = nrm(add(add(mul(c, ca), T, sa), f, 1)); S.push([add(p, tn, w), add(p, no, h), add(p, tn, -w), add(p, no, -h)]); } B.kind = 4; setCol(.10); B.loft(S); }
    cdef[idx] = { id, pos, f, r: 46 * k };
  };
  B.ao = 1;
  { const b = blades[0], q = .335, o = b.fr(q); nucleus(0, add(o.p, o.f, 66 * .27 + 14), b.ids[1], o.T, o.f, 1); }
  { const b = blades[7], q = .13, o = b.fr(q); nucleus(1, add(o.p, o.f, 70 * .27 + 10), b.ids[0], o.T, o.f, 1); }
  { const a = 31 * deg, p = ringP(a, RC + 6, -58); nucleus(2, p, ringOf(26), [-sin(a), cos(a), 0], [0, 0, -1], 1); }
  nucleus(3, [0, 0, 6], heart, [0, 1, 0], [0, 0, -1], 1.08);
  const MUZ = [0, 0, -150];

  // ---------------------------------------------------------------- matrices
  const NP = parts.length, M = parts.map(() => new THREE.Matrix4()), Lm = parts.map(() => new THREE.Matrix4()); const life = parts.map(() => new THREE.Vector2(1, 0));
  for (const [i, p] of parts.entries()) { const c = p.c, l = hyp(...c) || 1; const d = nrm(add(add(mul(c, 1 / l), [rr(-.5, .5), rr(-.5, .5), rr(-.7, .5)], .8), [0, 0, -.15])); p.dir = i === heart ? [0, 0, 0] : d; p.born = i === heart ? 2 : .10 + .40 * clamp(l / 560) * (1 - .3 * R()) + .10 * R(); p.dist = p.slab ? rr(260, 560) : rr(130, 400) * (p.out > .5 ? 1.2 : .8); p.spin = new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(); p.rate = p.slab ? rr(1.2, 3) : rr(.5, 1.7); p.jv = new THREE.Vector3(...p.joint); p.av = new THREE.Vector3(...p.axis); p.cv = new THREE.Vector3(...c); p.dv = new THREE.Vector3(...p.dir); }
  const uni = { ...sunU(), uM: { value: M }, uCore: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(1, 0, 0)) }, uCP: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uSt: { value: new THREE.Vector4() }, uMz: { value: new THREE.Vector3() }, uRes };
  const mat = new THREE.ShaderMaterial({ uniforms: uni,
    vertexShader: /* glsl */`attribute vec3 uvw; attribute vec4 dat, col; uniform mat4 uM[${NP}]; varying vec3 vP, vUv, vN, vO; varying float vE; flat varying vec4 vC; flat varying vec4 vD;
      void main(){ int id = int(dat.w + .5); mat4 Q = uM[id]; vec2 life = vec2(Q[0][3], Q[1][3]); Q[0][3] = 0.; Q[1][3] = 0.; mat4 m = modelMatrix*Q; vec4 w = m*vec4(position,1.); vP = w.xyz; vO = position; vUv = uvw; vN = mat3(m)*normal; vC = vec4(col.rgb, dat.z/255.); vE = col.a; vD = vec4(dat.x, dat.y, life); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + LIGHT + /* glsl */`
      uniform vec3 uCore[4], uCP[4], uMz; uniform vec4 uSt; // éveil, charge, ouverture, agonie
      varying vec3 vP, vUv, vN, vO; varying float vE; flat varying vec4 vC; flat varying vec4 vD;
      vec3 heat(float k){ return vec3(1.,.13,.015)*smoothstep(0.,.35,k)*1.6 + vec3(1.,.42,.07)*smoothstep(.25,.7,k)*3. + vec3(1.,.80,.45)*smoothstep(.65,1.,k)*6.; }
      void main(){
        float kind = vD.x, seed = vD.y, lf = vD.z, ht = vD.w; vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 N = normalize(vN); vec2 m = vUv.xy; vec2 fw = max(fwidth(m), 1e-4); vec3 alb = vC.rgb, e = vec3(0.); float ao = vC.a; float wake = uSt.x, dy = uSt.w;
        float pulseT = .75 + .25*sin(uTime*1.7 + seed*.1);
        if (kind == 3.) { // noyau : croûte sombre fendue sur un intérieur blanc-orangé
          int ci = int(seed + .5); vec3 c = uCore[ci]; vec3 d = vUv; float beat = .5 + .5*sin(uTime*(3.2 + c.x) + seed*2.); float n = vnoise(d*2.6 + vec3(0.,uTime*.22,seed)), n2 = vnoise(d*7. - vec3(uTime*.3,0.,seed)); float cr = 1. - smoothstep(.0,.16, abs(n - .5)*(1.2 + n2)); float f = max(dot(N,V),0.); float crust = smoothstep(.40,.62, vnoise(d*4.3 + vec3(seed, uTime*.10, 0.))); float g = .34 + .42*f*f*(1. - crust) + cr*.55 + n2*.18 - crust*.34; g *= (.72 + .40*beat)*(.18 + .82*max(wake, uSt.z)); vec3 hot = heat(clamp(g,0.,1.))*(.75 + .45*beat) + vec3(1.,.85,.6)*c.y*8.;
          float ash = .015 + (.12 + .40*exp(-c.z*.5))*cr*(.5+.7*n2) + .8*exp(-c.z*1.6); vec3 dead = heat(clamp(ash,0.,1.))*.55; e = mix(dead, hot, step(.5, c.x)) + shade(N, V, vec3(.03), .5, .05, 1., 1.); gl_FragColor = vec4(e, 1.); }
        else {
          vec2 p0 = m/vec2(15.,67.), f0v = fw/vec2(15.,67.); p0.y += hash11(floor(p0.x)*7.3 + seed); float a = h2(floor(p0), seed), k0 = 1. - smoothstep(.4,1.2,max(f0v.x,f0v.y));
          vec2 p1 = m/vec2(4.1,26.), f1 = fw/vec2(4.1,26.); p1.y += hash11(floor(p1.x)*3.7 + seed + 11.)*5.; float b = h2(floor(p1), seed+3.), k1 = 1. - smoothstep(.4,1.2,max(f1.x,f1.y));
          vec2 p2 = m/vec2(1.3,1.9), f2 = fw/vec2(1.3,1.9); float c = h2(floor(p2), seed+9.), k2 = 1. - smoothstep(.4,1.2,max(f2.x,f2.y));
          alb *= mix(1., .55 + .9*a, k0)*mix(1., .82 + .36*b, k1)*mix(1., .8 + .4*c, k2); float s0 = max(seam(p0.x,.022,f0v.x), seam(p0.y,.012,f0v.y)), s1 = max(seam(p1.x,.022,f1.x), seam(p1.y,.016,f1.y))*step(.58,a), s2 = max(seam(p2.x,.04,f2.x), seam(p2.y,.03,f2.y))*step(.6,b); float sm = max(s0, max(s1*.5, s2*.35)); alb *= 1. - sm*.85; ao *= 1. - sm*.5;
          N = normalize(N + (vec3(a, fract(a*13.), fract(a*29.)) - .5)*.10*k0 + (vec3(b, fract(b*13.), fract(b*29.)) - .5)*.12*k1); { float ed = min(m.x, vUv.z - m.x); float k = (1. - smoothstep(.7, .7 + fw.x + .3, ed))*step(5., vUv.z)*(1. - smoothstep(1.5, 4., fw.x)); alb += k*(.05 + .10*b); } float rough = clamp(.36 + .25*(fract(b*7.) - .5)*k1 + .2*(a-.5)*k0, .2, .7);
          float live = lf*(1. - smoothstep(.55,.95,dy)); float fl = mix(1., .35 + .65*step(.35, hash11(floor(uTime*17.) + seed)), smoothstep(.0,.1,dy)*(1.-ht)); live *= fl;
          // veine : braise qui coule du bout des lames vers la couronne, plus vite quand il charge
          if (kind == 1.) { float t = uTime*(.35 + uSt.y*2.2); float n = vnoise(vec3(m.x*.35, m.y*.055 + t, seed)), n2 = vnoise(vec3(m.x*1.1, m.y*.21 + t*2.3, seed+5.)); float mid = 1. - abs(m.x/max(vUv.z,.1)*2. - 1.); float w = smoothstep(.52,.80, n*.72 + n2*.36)*mid; float base = .05 + .95*wake; e += heat(clamp((.05 + .75*w)*base + uSt.y*.35*w + dy*.4*(1.-smoothstep(.3,.7,dy)), 0., 1.))*(.6+.8*mid)*pulseT*live*(.35 + wake*.9 + uSt.y*1.2)*(vUv.z < 6.5 ? .45 : 1.); alb *= .3; }
          if (kind == 9.) { alb *= .18; ao *= .5; }
          // milliers de lueurs minuscules : hublots, foyers, évents
          { float dn = kind == 5. ? .30 : .045; vec2 g = m/vec2(2.3,3.1), fg = fw/vec2(2.3,3.1); float h = h2(floor(g), seed+21.); float bf = max(fg.x,fg.y); float zone = kind == 5. ? 1. : step(.80, a)*(.6 + 2.2*step(.5, b)); float dot_ = pulse(g.x,.34,fg.x)*pulse(g.y,.22,fg.y)*step(1.-dn*zone, h); vec2 g2 = m/vec2(11.5,12.4); float h22 = h2(floor(g2), seed+2.); float avg = .075*dn*zone*(.2 + 1.6*h22); float q = mix(dot_*(.5+fract(h*77.)), avg, smoothstep(.45,1.1,bf)); e += mix(vec3(1.,.34,.08), vec3(1.,.72,.38), fract(h*31.))*q*(6.*(.25 + .75*wake))*live; }
          if (kind == 7.) e += vec3(1.,.28,.06)*(1.+1.5*wake)*live*pulseT;
          if (kind == 4.) { int ci = int(seed + .5); vec3 cc = uCore[ci]; float g = 60./(20. + max(0., distance(vP, uCP[ci]) - 26.)*2.4); float gl = cc.x > .5 ? (.25 + .75*wake)*(.75 + .25*sin(uTime*(3.2 + cc.x) + seed*2.)) + cc.y*3. : .55*exp(-cc.z*.4) + .06; e += vec3(1.,.30,.06)*g*gl*(alb*4. + .015)*.8; if (cc.x < .5) alb *= .25; }
          if (kind == 6.) { float n = vnoise(vO*.10 + vec3(0.,0.,uTime*.4)); float o = max(uSt.z*.55, dy > 0. ? 1. - smoothstep(.45,1.,dy)*.75 : 0.); e += heat(clamp(.16 + n*.32 + .2*wake + o*.5 + uSt.y*.25, 0., 1.))*(.22 + .5*wake + o*.9); }
          // cassures : fusion à nu quand les pièces se séparent ; sinon simple lueur dans la jointure
          if (kind == 2.) { float n = fbm(vO*.10, 3); e += heat(clamp(ht*(1.35 - smoothstep(.35,.7,n)*.9), 0., 1.))*1.3 + vec3(1.,.25,.04)*.05*wake*live*(1.-ht); alb *= .4; }
          else if (ht > .01 && vE > 0.) { float n = vnoise(vO*.16)*.6 + vnoise(vO*.6)*.4; float g = smoothstep(.38, 1.15, vE*vE + (n - .5)*.55); e += heat(clamp(g*ht*1.15, 0., 1.))*1.2; }
          // la braise centrale éclaire les lames de l'intérieur
          vec3 L = uCP[3] + (cameraPosition - uCP[3])*.03 - vP; float dl = length(L); L /= dl; float em = (.10 + .9*wake)*(.55 + uSt.z*1.2 + uSt.y*1.6)*(1. - smoothstep(.5,1.,dy)) + ht*.4; e += (alb*2.6 + .010*pow(1.-max(dot(N,V),0.),3.))*vec3(1.,.27,.055)*max(dot(N,L)*.7+.3,0.)*em*(9000./(dl*dl + 5200.))*ao*(1.7 + 2.5*smoothstep(0.,.1,dy)*(1. - dy*.6));
          vec3 col = shade(N, V, alb, rough, .10, kind == 2. ? ao*.3 : ao, 1.); float rim = pow(1. - max(dot(normalize(vN), V), 0.), 4.)*max(dot(-V, PD), 0.); col += rim*mix(vec3(.42,.60,1.)*.5, CREAM*.35, uSunVis)*ao; if (kind != 2.) { vec3 Rl = reflect(-V, N); float g = smoothstep(.45,.95, dot(Rl, PD)); col += g*(.04 + .5*pow(1. - max(dot(N,V),0.), 3.))*vec3(.40,.58,1.)*(1. - uSunVis)*.80*ao; float up = max(N.y*.8 + N.x*.25, 0.); col += (alb*1.9 + .010)*up*vec3(.30,.45,.85)*(1. - uSunVis*.8)*ao; col += alb*mix(vec3(.24,.36,.66),vec3(.10,.145,.25),uSunVis)*(.55 + .45*N.z*N.z)*ao; } 
          col = mix(col, vec3(.05,.036,.036)*(.3+.7*uSunVis), (1. - exp(-dist*.00010)));
          gl_FragColor = vec4(col + e, 1.); }` + TAIL });
  const mesh = new THREE.Mesh(B.geometry(), mat); mesh.frustumCulled = false; group.add(hookRes(mesh)); mesh.name = 'geant_corps';

  // ---------------------------------------------------------------- flux d'énergie vers la bouche (rubans instanciés)
  { const L = []; const T2 = []; for (let i = 0; i < 520; i++) { const [p, id] = tips[R() * tips.length | 0]; L.push(p[0] + rr(-14, 14), p[1] + rr(-14, 14), p[2] + rr(-14, 14), id, R(), rr(.7, 1.6), rr(-1, 1), rr(.6, 2.2)); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const ib2 = new THREE.InstancedInterleavedBuffer(new Float32Array(L), 8); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(ib2, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(ib2, 4, 4)); g.instanceCount = 520;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: uni,
      vertexShader: /* glsl */`attribute vec4 iA, iB; uniform mat4 uM[${NP}]; uniform vec4 uSt; uniform vec3 uMz; uniform float uTime, uRes; varying vec3 vK; varying vec2 vQ;
        void main(){ float ch = uSt.y*(1. - step(.001, uSt.w)); if (ch <= .002 || iB.x > ch*1.3) { gl_Position = vec4(2.,2.,2.,1.); return; } mat4 Q = uM[int(iA.w+.5)]; Q[0][3] = 0.; Q[1][3] = 0.; vec3 a = (modelMatrix*Q*vec4(iA.xyz,1.)).xyz; float k = fract(uTime*.55*iB.y + iB.x*7.), k0 = k*k, k1 = min(1., k0 + .035 + .16*k); vec3 fw = normalize(uMz - (modelMatrix*vec4(0.,0.,0.,1.)).xyz), sd = normalize(cross(uMz - a, fw));
          #define PT(q) (mix(a, uMz, q) + fw*(sin((q)*3.14159)*90.) + sd*(sin((q)*3.14159)*70.*iB.z))
          vec3 A = (viewMatrix*vec4(PT(k0),1.)).xyz, C = (viewMatrix*vec4(PT(k1),1.)).xyz; vec3 p = mix(A,C,position.x); vec3 s = normalize(cross(C-A,p)); float px = -p.z*2./(projectionMatrix[1][1]*uRes); float w = max(iB.w, px*.7); p += s*position.y*w; vQ = position.xy; float in_ = smoothstep(0.,.15,k)*ch; vK = mix(vec3(1.,.24,.04)*2.5, vec3(1.,.66,.32)*7., k0)*in_*min(1., iB.w/w); gl_Position = projectionMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec3 vK; varying vec2 vQ; void main(){ gl_FragColor = vec4(vK*vQ.x*vQ.x*(1. - vQ.y*vQ.y), 1.);` + TAIL })); m.frustumCulled = false; m.renderOrder = 6; group.add(m); }
  // ---------------------------------------------------------------- halos : 4 noyaux, bouche, cœur
  const uH = { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uHC = { value: Array.from({ length: 6 }, () => new THREE.Vector4()) };
  { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iK', new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 2, 3, 4, 5]), 1)); g.instanceCount = 6;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH, uHC, uTime: U.uTime }, vertexShader: 'attribute float iK; uniform vec4 uH[6], uHC[6]; varying vec2 vQ; varying vec4 vC; void main(){ int i = int(iK + .5); vec4 h = uH[i]; vC = uHC[i]; vQ = position.xy; vec4 p = viewMatrix*vec4(h.xyz,1.); p.xyz *= i == 5 ? 1. + 190./length(p.xyz) : 1. - min(.4, 70./length(p.xyz)); p.xy += position.xy*h.w; gl_Position = dot(vC.rgb, vec3(1.)) < .002 ? vec4(2.,2.,2.,1.) : projectionMatrix*p; }',
      fragmentShader: 'varying vec2 vQ; varying vec4 vC; void main(){ float r = length(vQ); if (r > 1.) discard; float f = 1. - r; float g = f*f*f*.55 + vC.a*pow(max(0., 1. - r*3.2), 2.)*5.; gl_FragColor = vec4(vC.rgb*g, 1.);' + TAIL })); m.frustumCulled = false; m.renderOrder = 7; group.add(m); }

  // ---------------------------------------------------------------- état
  const cores = cdef.map(c => ({ pos: new THREE.Vector3(...c.pos), r: c.r, alive: true })), muzzle = new THREE.Vector3(...MUZ);
  const coreK = uni.uCore.value, D = new THREE.Matrix4(), Q = new THREE.Quaternion(), P1 = new THREE.Matrix4(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1); let tail = 0, last = null; const lifeT = parts.map(() => 1);
  // pièces éteintes par la mort de chaque noyau : sa lame, et la portion de couronne voisine
  const zone = [new Set(blades[0].ids.concat(blades[1].ids, cres[0].ids, cres[1].ids)), new Set(blades[7].ids.concat(blades[6].ids, blades[8].ids, cres[2].ids)), new Set([ringOf(26), ringOf(8), ...blades[3].ids, ...blades[2].ids, ...blades[10].ids])];
  function update(dt, t, { wake = 0, charge = 0, open = 0, dying = 0 } = {}) {
    group.updateMatrixWorld(); uni.uSt.value.set(wake, charge, open, dying); tail = dying >= 1 ? tail + dt * .12 : 0; const ws = wake * wake * (3 - 2 * wake), k0 = dying + tail;
    for (let i = 0; i < NP; i++) {
      const p = parts[i]; const an = lerp(p.fold, p.spread, ws) + p.sway * sin(t * .55 + p.ph) * (.3 + .7 * ws) + p.open * smooth(0, 1, open) + (p.fold > 0 ? charge * .16 : 0) + (dying > 0 ? p.sway * 2.5 * sin(t * 9 + p.ph) * (1 - smooth(.1, .3, dying)) : 0);
      Q.setFromAxisAngle(p.av, an); v.copy(p.jv).applyQuaternion(Q).negate().add(p.jv); Lm[i].compose(v, Q, one); if (p.par >= 0) Lm[i].premultiply(Lm[p.par]); M[i].copy(Lm[i]);
      const u = Math.max(0, k0 - p.born); if (u > 0) { const g = u * (1.25 + .5 * Math.exp(-u * 14)); Q.setFromAxisAngle(p.spin, p.rate * u * 1.5); v.copy(p.cv).applyMatrix4(Lm[i]); P1.makeTranslation(-v.x, -v.y, -v.z); D.compose(one, Q, one); D.setPosition(v.addScaledVector(p.dv, p.dist * g)); D.multiply(P1); M[i].premultiply(D); }
      life[i].x = damp(life[i].x, lifeT[i], 1.6, dt); life[i].y = dying > 0 ? smooth(p.born - .12, p.born + .01, dying) * Math.exp(-Math.max(0, k0 - p.born) * 2.1) : 0;
    }
    for (let i = 0; i < 4; i++) { const c = cores[i], d = cdef[i]; c.pos.set(d.pos[0], d.pos[1], d.pos[2]).applyMatrix4(M[d.id]).applyMatrix4(group.matrixWorld); uni.uCP.value[i].copy(c.pos); const k = coreK[i]; k.y *= Math.exp(-9 * dt); if (k.x < .5) k.z += dt; const beat = .8 + .35 * sin(t * (3.2 + k.x) + i * 2); const vis = i === 3 ? open : .1 + .9 * wake; const a = c.alive ? vis * beat + k.y * 1.6 : .55 * Math.exp(-k.z * .7); uH.value[i].set(c.pos.x, c.pos.y, c.pos.z, (i === 3 ? 170 : 135) * (1 + k.y * .5)); const f = dying > 0 ? 1 - smooth(.3, .8, dying) : 1; uHC.value[i].set(1.35 * a * f, .36 * a * f, .06 * a * f, 0); }
    for (let i = 0; i < NP; i++) { M[i].elements[3] = life[i].x; M[i].elements[7] = life[i].y; } // lu par le shader
    muzzle.set(MUZ[0], MUZ[1], MUZ[2]).applyMatrix4(group.matrixWorld); uni.uMz.value.copy(muzzle); const ch = dying > 0 ? 0 : charge * charge; uH.value[4].set(muzzle.x, muzzle.y, muzzle.z, 60 + 240 * charge); uHC.value[4].set(2.2 * ch, .95 * ch, .36 * ch, 1.6 * ch);
    v.set(0, 0, 40).applyMatrix4(group.matrixWorld); const fu = dying > 0 ? smooth(.05, .3, dying) * (1 - smooth(.55, 1, dying) * .85) * 1.5 : 0, h = (.10 + .42 * ws + .35 * charge) * (dying > 0 ? 0 : 1) + fu; uH.value[5].set(v.x, v.y, v.z, 640 + 120 * fu); uHC.value[5].set(.62 * h + .02, .17 * h + .025, .045 * h + .045, fu * 1.6);
  }
  function reset() { for (let i = 0; i < 4; i++) { cores[i].alive = true; coreK[i].set(1, 0, 0); } for (let i = 0; i < NP; i++) { lifeT[i] = 1; life[i].set(1, 0); } tail = 0; }
  scene.add(group); update(0, 0);
  return { group, cores, muzzle, radius: 480, tris: B.ni / 3, nParts: NP, update, reset,
    hitCore(i) { coreK[i].y = 1; },
    destroyCore(i) { if (!cores[i].alive) return; cores[i].alive = false; coreK[i].set(0, 1, 0); if (zone[i]) for (const k of zone[i]) lifeT[k] = 0; } };
}
