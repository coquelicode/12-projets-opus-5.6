// Vaisseaux : joueur, ennemis, flotte de renfort. Voir CONTRAT.md (§ships.js).
import * as THREE from 'three';
import { U, rng, clamp, smooth, damp } from './shared.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// ============================================================ ATELIER DE COQUES
// Matières (aM.x) : 0 céramique 1 métal sombre 2 carbone 3 métal bleui 4 vermillon 5 structure interne
// 6 tuyère incandescente 7 feu de position 8 tissu/casque | 10 carapace 11 bronze 12 braise interne 13 liseré braise 14 tranche
/** Interpolation cubique d'une table [[t, a, b, ...], ...] */
function table(keys) {
  const n = keys.length, m = keys[0].length - 1;
  return (t, out = []) => {
    let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++;
    const A = keys[i], B = keys[i + 1], P = keys[Math.max(0, i - 1)], N = keys[Math.min(n - 1, i + 2)];
    const h = B[0] - A[0], k = clamp((t - A[0]) / h), k2 = k * k, k3 = k2 * k;
    for (let j = 1; j <= m; j++) {
      const ta = (B[j] - P[j]) / (B[0] - P[0]) * h, tb = (N[j] - A[j]) / (N[0] - A[0]) * h;
      out[j - 1] = (2 * k3 - 3 * k2 + 1) * A[j] + (k3 - 2 * k2 + k) * ta + (-2 * k3 + 3 * k2) * B[j] + (k3 - k2) * tb;
    }
    return out;
  };
}
class Hull {
  constructor() { this.P = []; this.N = []; this.T = []; this.M = []; this.B = []; this.I = []; this.n = 0; this.parts = []; this.m = new THREE.Matrix4(); this.bone = 0; this.x = 0; }
  part() { this.parts.push(this.I.length); }
  /** Surface paramétrée fn(u,v,vec3). o.out = direction extérieure (repère avant transformation). o.edge masque 1:u0 2:u1 4:v0 8:v1 */
  patch(fn, nu, nv, o = {}) {
    const W = nu + 1, H = nv + 1, g = new Float32Array(W * H * 3), p = V(0, 0, 0), b = this.n;
    const lu = new Float32Array(W * H), lv = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { fn(i / nu, j / nv, p); p.applyMatrix4(this.m); const k = (j * W + i) * 3; g[k] = p.x; g[k + 1] = p.y; g[k + 2] = p.z; }
    const d = (a, c) => Math.hypot(g[a * 3] - g[c * 3], g[a * 3 + 1] - g[c * 3 + 1], g[a * 3 + 2] - g[c * 3 + 2]);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; if (i) lu[k] = lu[k - 1] + d(k, k - 1); if (j) lv[k] = lv[k - W] + d(k, k - W); }
    const nor = new Float32Array(W * H * 3), e = o.edge ?? 0, out = o.out || UP, od = V(0, 0, 0);
    const mm = this.m.elements;
    od.set(mm[0] * out.x + mm[4] * out.y + mm[8] * out.z, mm[1] * out.x + mm[5] * out.y + mm[9] * out.z, mm[2] * out.x + mm[6] * out.y + mm[10] * out.z);
    let vote = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const a = j * W + Math.max(0, i - 1), c = j * W + Math.min(nu, i + 1), q = Math.max(0, j - 1) * W + i, r = Math.min(nv, j + 1) * W + i, k = (j * W + i) * 3;
      let ax = g[c * 3] - g[a * 3], ay = g[c * 3 + 1] - g[a * 3 + 1], az = g[c * 3 + 2] - g[a * 3 + 2], bx = g[r * 3] - g[q * 3], by = g[r * 3 + 1] - g[q * 3 + 1], bz = g[r * 3 + 2] - g[q * 3 + 2];
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z);
      if (l > 1e-10) { x /= l; y /= l; z /= l; } else { x = y = z = 0; }
      nor[k] = x; nor[k + 1] = y; nor[k + 2] = z;
      if (o.radial) { const cx = o.radial; vote += (x * (g[k] - cx.x) + y * (g[k + 1] - cx.y) + z * (g[k + 2] - (cx.z ?? g[k + 2]))) * (o.inside ? -1 : 1); } else vote += x * od.x + y * od.y + z * od.z;
    }
    const s = vote < 0 ? -1 : 1, oo = this.x;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i; let x = nor[k * 3], y = nor[k * 3 + 1], z = nor[k * 3 + 2];
      if (!x && !y && !z) { const q = j ? k - W : k + W; x = nor[q * 3]; y = nor[q * 3 + 1]; z = nor[q * 3 + 2]; if (!x && !y && !z) { x = od.x * s; y = od.y * s; z = od.z * s; } }
      this.P.push(g[k * 3], g[k * 3 + 1], g[k * 3 + 2]); this.N.push(x * s, y * s, z * s);
      const U0 = lu[k], V0 = lv[k]; let ed = 9;
      if (e & 1) ed = Math.min(ed, U0); if (e & 2) ed = Math.min(ed, lu[j * W + nu] - U0); if (e & 4) ed = Math.min(ed, V0); if (e & 8) ed = Math.min(ed, lv[nv * W + i] - V0);
      const uc = U0 - (o.mid ? lu[j * W + nu] / 2 : 0);
      if (o.swap) this.T.push(V0 + (o.du || 0), uc + (o.dv || 0)); else this.T.push(uc + (o.du || 0), V0 + (o.dv || 0));
      this.M.push(o.mat ?? 0, ed, 1, typeof o.x === 'function' ? o.x(i / nu, j / nv) : (o.x ?? oo)); this.B.push(o.bone ?? this.bone);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      if (o.skip && o.skip((i + .5) / nu, (j + .5) / nv)) continue;
      const a = b + j * W + i, c = a + 1, q = a + W, r = q + 1;
      if (s > 0) this.I.push(a, c, q, c, r, q); else this.I.push(a, q, c, c, q, r);
    }
    this.n += W * H; return this;
  }
  /** Lame fermée à biseaux vifs. le/te : listes de points (bord d'attaque / de fuite le long de l'envergure). */
  blade(o) {
    if (o.lin) { const K = o.le.length - 1, T0 = typeof o.th === 'function' ? o.th : x => o.th * (1 - .7 * x); for (let k = 0; k < K; k++) this.blade({ ...o, lin: 0, le: [o.le[k], o.le[k + 1]], te: [o.te[k], o.te[k + 1]], th: x => T0((k + x) / K), ns: o.ns ?? 2, nc: o.nc ?? 1 }); return this; }
    const { ns = 16, nc = 3, mat = 0, bl = .16, bt = .22, et = .02, camber = 0, up = UP } = o;
    const mb = o.mb ?? mat, me = o.me ?? mb, mt = o.mt ?? me, L = o.le.length > 1 && o.le.isCurve ? o.le : new THREE.CatmullRomCurve3(o.le), T = new THREE.CatmullRomCurve3(o.te);
    const th = typeof o.th === 'function' ? o.th : s => o.th * (1 - .7 * s), s0 = o.s0 ?? 0, s1 = o.s1 ?? 1, F = new Map();
    this.part();
    const fr = s => {
      let f = F.get(s); if (f) return f; const u = s0 + (s1 - s0) * s, l = L.getPoint(u), c = T.getPoint(u).sub(l), a = Math.max(0, u - .01), b = Math.min(1, u + .01);
      const t = L.getPoint(b).add(T.getPoint(b)).sub(L.getPoint(a)).sub(T.getPoint(a)).normalize(), n = V(0, 0, 0).crossVectors(t, c).normalize(); if (n.dot(up) < 0) n.negate();
      f = { l, c, n, t, h: th(u), cl: c.length() }; F.set(s, f); return f;
    };
    const pos = (s, c, sd, out) => {
      const f = fr(s), pr = c < bl ? c / bl : c > 1 - bt ? (1 - c) / bt : 1 + .12 * Math.sin(Math.PI * (c - bl) / (1 - bl - bt));
      const h = sd * (et + Math.max(0, f.h - et) * pr) * .5 + camber * 4 * c * (1 - c) * f.cl;
      return out.copy(f.l).addScaledVector(f.c, c).addScaledVector(f.n, h);
    };
    const mid = fr(.5), up_ = mid.n.clone(), dn = up_.clone().negate(), x = o.x;
    for (const sd of [1, -1]) {
      const out = sd > 0 ? up_ : dn, m2 = sd < 0 ? (o.mu ?? mat) : mat;
      this.patch((u, v, p) => pos(u, v * bl, sd, p), ns, 1, { mat: mb, out, edge: 4 | 8, x });
      this.patch((u, v, p) => pos(u, bl + v * (1 - bl - bt), sd, p), ns, nc, { mat: m2, out, edge: 4 | 8 | 2, x, dv: bl * mid.cl });
      this.patch((u, v, p) => pos(u, 1 - bt + v * bt, sd, p), ns, o.xb ? 2 : 1, { mat: mb, out, edge: 4 | 8, x: o.xb ?? x });
    }
    const q = V(0, 0, 0), ed = (c, s, v, p) => { pos(s, c, 1, p); pos(s, c, -1, q); p.lerp(q, v); };
    this.patch((u, v, p) => ed(0, u, v, p), ns, 1, { mat: me, out: mid.c.clone().negate(), edge: 12, x });
    this.patch((u, v, p) => ed(1, u, v, p), ns, 1, { mat: mt, out: mid.c, edge: 12, x });
    const cs = [0, bl, .5, 1 - bt, 1], cap = (s) => (u, v, p) => ed(cs[Math.round(u * 4)], s, v, p);
    this.patch(cap(0), 4, 1, { mat: o.mc ?? mb, out: fr(0).t.clone().negate(), edge: 15, x });
    this.patch(cap(1), 4, 1, { mat: o.mc ?? mb, out: fr(1).t, edge: 15, x });
    return this;
  }
  /** Fuselage à arête vive. tab(z) -> [demi-largeur, haut, bas, yArête, xCentre, yCentre] */
  body(tab, z0, z1, o = {}) {
    const { nz = 48, na = 20, mat = 0, mu = mat, me = 1, p = .85, q = 1.1, et = .03, caps = true } = o; this.part(); const s = [];
    const f = (a, z, sd, out) => { tab(z, s); const c = Math.cos(a), k = Math.sin(a); out.set(s[4] + s[0] * Math.sign(c) * Math.pow(Math.abs(c), p), s[5] + s[3] + sd * (et / 2 * Math.min(1, s[0] * 6) + (sd > 0 ? s[1] : s[2]) * Math.pow(Math.max(0, k), q)), z); };
    const zz = v => z0 + (z1 - z0) * v;
    this.patch((u, v, w) => f(Math.PI * (1 - u), zz(v), 1, w), na, nz, { mat, swap: 1, mid: 1, edge: 3, out: UP, skip: o.skip && ((u, v) => o.skip(u, zz(v))) });
    this.patch((u, v, w) => f(Math.PI * (1 - u), zz(v), -1, w), na, nz, { mat: mu, swap: 1, mid: 1, edge: 3, out: V(0, -1, 0) });
    const t = V(0, 0, 0);
    for (const e of [0, Math.PI]) this.patch((u, v, w) => { f(e, zz(v), 1, w); f(e, zz(v), -1, t); w.lerp(t, u); }, 1, nz, { mat: me, swap: 1, edge: 3, out: V(e ? -1 : 1, 0, 0) });
    if (caps) for (const e of [z0, z1]) for (const sd of [1, -1]) this.patch((u, v, w) => { f(Math.PI * u, e, sd, w); tab(e, s); w.lerp(t.set(s[4], s[5] + s[3], e), v); }, na, 1, { mat: o.mcap ?? me, out: V(0, 0, e === z0 ? -1 : 1), edge: 4 });
    return this;
  }
  /** Révolution autour de +Z : prof = [[r,z],...], points anguleux conservés si o.hard */
  rev(prof, cx, cy, n, o = {}) {
    if (!o.cont) this.part();
    if (o.hard) { for (let i = 0; i < prof.length - 1; i++) this.rev([prof[i], prof[i + 1]], cx, cy, n, { ...o, hard: 0, cont: 1 }); return this; }
    const c = V(cx, cy, 0).applyMatrix4(this.m); c.z = undefined;
    return this.patch((u, v, p) => { const k = v * (prof.length - 1), i = Math.min(prof.length - 2, k | 0), f = k - i, r = prof[i][0] * (1 - f) + prof[i + 1][0] * f, a = u * Math.PI * 2; p.set(cx + r * Math.cos(a), cy + r * Math.sin(a), prof[i][1] * (1 - f) + prof[i + 1][1] * f); }, n, o.nv ?? (prof.length - 1), { radial: c, edge: 12, ...o });
  }
  tube(a, b, r0, r1, n = 8, o = {}) {
    this.part(); const d = b.clone().sub(a), x = V(0, 0, 0).crossVectors(d, Math.abs(d.y) > .9 * d.length() ? V(1, 0, 0) : UP).normalize(), y = V(0, 0, 0).crossVectors(x, d).normalize();
    const ring = (u, v, p, r) => { const t = u * Math.PI * 2; p.copy(a).addScaledVector(d, v).addScaledVector(x, r * Math.cos(t)).addScaledVector(y, r * Math.sin(t)); };
    // normale extérieure : test par rapport à l'axe, en trois demi-tours suffisamment petits
    const H = 2; for (let h = 0; h < H; h++) { const am = (h + .5) / H * Math.PI * 2, out = x.clone().multiplyScalar(Math.cos(am)).addScaledVector(y, Math.sin(am)); this.patch((u, v, p) => ring((h + u) / H, v, p, r0 + (r1 - r0) * v), Math.max(2, n >> 1), o.nv || 1, { mat: 1, swap: 1, out, ...o }); }
    if (!o.open) for (const e of [0, 1]) this.patch((u, v, p) => ring(u, e, p, (e ? r1 : r0) * (1 - v)), n, 1, { mat: 1, out: d.clone().multiplyScalar(e ? 1 : -1), edge: 4, ...o });
    return this;
  }
  /** Petit bloc biseauté (détails) */
  box(c, sx, sy, sz, o = {}) { const y = V(0, sy, 0); return this.blade({ le: [V(c.x - sx / 2, c.y, c.z - sz / 2), V(c.x + sx / 2, c.y, c.z - sz / 2)], te: [V(c.x - sx / 2, c.y, c.z + sz / 2), V(c.x + sx / 2, c.y, c.z + sz / 2)], th: () => sy, et: sy * .55, bl: .18, bt: .18, ns: 1, nc: 1, mat: 1, ...o }); }
  /** Occlusion ambiante par sommet : grille de voxels + rayons courts */
  bakeAO(cell, reach = 7, power = 1) {
    const P = this.P, I = this.I, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < P.length; i += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], P[i + a]); hi[a] = Math.max(hi[a], P[i + a]); }
    const n = [0, 1, 2].map(a => Math.ceil((hi[a] - lo[a]) / cell) + 3), g = new Uint8Array(n[0] * n[1] * n[2]);
    const at = (x, y, z) => { const i = ((x - lo[0]) / cell | 0) + 1, j = ((y - lo[1]) / cell | 0) + 1, k = ((z - lo[2]) / cell | 0) + 1; return (i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2]) ? -1 : i + n[0] * (j + n[1] * k); };
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, l = Math.max(Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]), Math.hypot(P[a] - P[c], P[a + 1] - P[c + 1], P[a + 2] - P[c + 2])), m = Math.min(24, Math.ceil(l / cell * 1.3));
      for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const u = i / m, v = j / m, w = 1 - u - v, q = at(P[a] * w + P[b] * u + P[c] * v, P[a + 1] * w + P[b + 1] * u + P[c + 1] * v, P[a + 2] * w + P[b + 2] * u + P[c + 2] * v); if (q >= 0) g[q] = 1; }
    }
    const D = []; for (let i = 0; i < 14; i++) { const y = 1 - (i + .5) / 7, r = Math.sqrt(1 - y * y), a = i * 2.399963; D.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    for (let i = 0, k = 0; i < P.length; i += 3, k++) {
      const nx = this.N[i], ny = this.N[i + 1], nz = this.N[i + 2]; let s = 0, w = 0;
      for (const d of D) {
        let x = d[0] + nx * 1.05, y = d[1] + ny * 1.05, z = d[2] + nz * 1.05; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; let vis = 1;
        for (let q = 0; q < reach; q++) { const r = cell * (1.75 + q * 1.1), h = at(P[i] + x * r, P[i + 1] + y * r, P[i + 2] + z * r); if (h >= 0 && g[h]) { vis = q / reach; break; } }
        s += vis; w++;
      }
      this.M[k * 4 + 2] = Math.pow(s / w, power);
    }
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(this.T, 2)); g.setAttribute('aM', new THREE.Float32BufferAttribute(this.M, 4)); g.setAttribute('aB', new THREE.Float32BufferAttribute(this.B, 1));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}

// ============================================================ TEXTURE DE DÉTAIL (512², répétable)
let _tex = null;
function detailTexture() {
  if (_tex) return _tex; const S = 512, d = new Float32Array(S * S * 4), R = rng(7741);
  const oct = (ch, per, amp) => {
    const L = new Float32Array(per * per); for (let i = 0; i < L.length; i++) L[i] = R();
    const X0 = new Int32Array(S), X1 = new Int32Array(S), F = new Float32Array(S); for (let i = 0; i < S; i++) { const x = i * per / S, a = x | 0, f = x - a; X0[i] = a; X1[i] = (a + 1) % per; F[i] = f * f * (3 - 2 * f); }
    for (let y = 0; y < S; y++) { const a = X0[y] * per, b = X1[y] * per, fy = F[y]; for (let x = 0; x < S; x++) { const p = X0[x], q = X1[x], fx = F[x], u = L[a + p] + (L[a + q] - L[a + p]) * fx, v = L[b + p] + (L[b + q] - L[b + p]) * fx; d[(y * S + x) * 4 + ch] += amp * (u + (v - u) * fy); } }
  };
  for (const [p, a] of [[5, .4], [11, .26], [23, .16], [47, .1], [96, .08]]) oct(0, p, a);
  for (const [p, a] of [[64, .4], [128, .33], [256, .27]]) oct(1, p, a);
  for (const [p, a] of [[9, .34], [19, .3], [41, .22], [90, .14]]) oct(3, p, a);
  for (let i = 0; i < 620; i++) { // rayures
    let x = R() * S, y = R() * S; const a = (R() - .5) * (R() < .8 ? .5 : 3), l = 12 + R() * R() * 170, dx = Math.cos(a), dy = Math.sin(a), k = .25 + R() * .75, cv = (R() - .5) * .004; let an = a;
    for (let s = 0; s < l; s++) { an += cv; x += Math.cos(an); y += Math.sin(an); const f = k * Math.min(1, Math.min(s, l - s) / 10), xi = Math.floor(x), yi = Math.floor(y), fy = y - yi, q = (((yi % S) + S) % S * S + ((xi % S) + S) % S) * 4 + 2, q2 = ((((yi + 1) % S) + S) % S * S + ((xi % S) + S) % S) * 4 + 2; d[q] = Math.max(d[q], f * (1 - fy)); d[q2] = Math.max(d[q2], f * fy); }
  }
  const u8 = new Uint8Array(S * S * 4); for (let i = 0; i < u8.length; i++) { let v = d[i]; if ((i & 3) !== 2) v = clamp((v - .5) * 1.75 + .5); u8[i] = clamp(v) * 255; }
  _tex = new THREE.DataTexture(u8, S, S, THREE.RGBAFormat); _tex.wrapS = _tex.wrapT = THREE.RepeatWrapping; _tex.magFilter = THREE.LinearFilter; _tex.minFilter = THREE.LinearMipmapLinearFilter; _tex.generateMipmaps = true; _tex.anisotropy = 4; _tex.needsUpdate = true; return _tex;
}

// ============================================================ MATIÈRE UNIQUE (MeshStandard étendu)
const VERT_HEAD = /* glsl */`
attribute vec2 aT; attribute vec4 aM; attribute float aB;
varying vec2 vT; varying vec4 vM; varying vec3 vO; varying float vDist;
#ifdef BONES
uniform mat4 uB[8]; uniform vec4 uEng;
#endif
#ifdef FLEET
attribute vec4 aF; uniform float uK, uDrift;
vec3 fleetOff(float p, vec4 f, vec3 h){ float q=1.-clamp(p,0.,1.); vec3 d=normalize(vec3(.12+.3*(f.y-.5),1.,fract(f.y*13.3)<.55?.95:-.62)); return d*(9500.*q*q*q)+vec3(sin(f.y*40.),0.,cos(f.y*23.))*260.*q*q - h*uDrift*f.w; }
#endif
`;
const BONE_V = /* glsl */`
#ifdef BONES
 if(aB>9.5){ float r=aB>10.5?uEng.y:uEng.x; vec2 c=vec2(aB>10.5?-uEng.z:uEng.z,uEng.w); float g=1.+(r)*max(0.,transformed.z-2.86); transformed.xy=c+(transformed.xy-c)*g; }
 else if(aB>.5){ transformed=(uB[int(aB+.5)]*vec4(transformed,1.)).xyz; }
#endif
`;
const FRAG_HEAD = /* glsl */`
varying vec2 vT; varying vec4 vM; varying vec3 vO; varying float vDist;
uniform sampler2D tDet; uniform float uTm, uPan;
float sR, sMet, sH, sAO; vec3 sE;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ln(float d,float w,float fw){ float W=max(w,fw*.6); return (1.-smoothstep(W-fw*.5,W+fw*.7,d))*min(1.,w/W); }
// x joint, y rivets, z identifiant, w trappe
vec4 panels(vec2 p){
  float fw=max(length(dFdx(p)),length(dFdy(p)))+1e-5;
  float rw=.46; float r=floor(p.y/rw); float hr=h1(vec2(r,3.)); float L=.62+hr*.85; float xx=p.x+hr*7.3; float c=floor(xx/L);
  vec2 f=vec2(xx-c*L, p.y-r*rw); float id=h1(vec2(c,r)+.5);
  if(id>.62){ float m=L*(.35+.3*h1(vec2(c,r)+9.)); if(f.x>m){ f.x-=m; id=fract(id*7.3); L-=m; } else L=m; }
  vec2 e=min(f,vec2(L,rw)-f); float d=min(e.x,e.y);
  float a=ln(d,.0055,fw);
  // rivets alignés le long des joints
  float al=e.x<e.y?f.y:f.x; float edg=smoothstep(.05,.09,vM.y/uPan); a*=mix(.35,1.,edg); float rv=length(vec2(mod(al,.062)-.031,d-.026)); float riv=ln(rv,.0052,fw)*step(fw,.022)*edg;
  // trappe d'accès aux coins arrondis
  float hat=0.; if(fract(id*13.7)>.66){ vec2 q=abs(f-vec2(L,rw)*.5)-vec2(L*.24,rw*.2)+.03; float s=length(max(q,0.))+min(max(q.x,q.y),0.)-.03; hat=ln(abs(s),.004,fw); a=max(a,hat*.85); }
  return vec4(a,riv,id,hat);
}
vec3 bump(vec3 sp, vec3 sn, float h, float fd){ vec3 sx=dFdx(sp), sy=dFdy(sp); vec3 r1=cross(sy,sn), r2=cross(sn,sx); float det=dot(sx,r1)*fd; vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*sn-g); }
vec3 blackbody(float k){ return vec3(1.,.27,.045)*smoothstep(0.,.5,k)*1.6+vec3(1.4,.75,.22)*smoothstep(.45,1.,k)*3.; }
#ifdef PLAYER
uniform vec4 uS[12]; uniform float uDmg, uTh; uniform vec3 uSunDir, uSunColor; uniform float uSunVis;
#endif
#ifdef ENEMY
uniform float uCh, uHit, uSeed; uniform vec3 uSunDir, uSunColor; uniform float uSunVis;
#endif
`;
const FRAG_COL = /* glsl */`
{
  int M=int(vM.x+.5); vec2 uv=vT; float ed=vM.y; sAO=vM.z; sE=vec3(0.); sH=0.; sR=.5; sMet=0.;
  vec2 pu=uv/uPan;
  vec4 n1=texture2D(tDet,pu*.17+.13), n2=texture2D(tDet,pu*.83+.4), n3=texture2D(tDet,pu*3.1);
  vec3 c=vec3(.5); float grit=n1.r*.55+n2.r*.45;
  if(M==0||M==4){
    vec4 p=panels(pu); float tone=.9+.13*p.z; vec3 iv=vec3(.88,.825,.735)*tone; iv=mix(iv,vec3(.69,.66,.62),step(.8,p.z)*.7);
    float ver=M==4?1.:0.; vec3 vermil=vec3(.72,.085,.022)*(.82+.3*n2.r);
#ifdef PLAYER
    { // marquages abstraits
      vec3 o=vO; float ax=abs(o.x), fw=fwidth(o.x)+fwidth(o.z)+1e-4; float dg=ax*.93-o.z*.36;
      #define BND(a,b,v) (smoothstep(a-fw,a,v)*(1.-smoothstep(b,b+fw,v)))
      if(ax>1.35){ float w=o.x<0.?BND(3.62,4.02,dg)+BND(4.1,4.15,dg)+BND(4.22,4.25,dg):BND(3.94,4.02,dg)+BND(4.1,4.15,dg); ver=max(ver,w);
        if(o.x<0.){ vec2 q=vec2(o.x+2.35,o.z-.62); float r=length(q), an=atan(q.y,q.x); float g=BND(.17,.215,r)*step(.6,abs(an))+BND(.0,.06,r)+BND(.26,.275,r)*step(1.7,abs(an)); g+=BND(.02,.05,q.x-.33)*step(abs(q.y),.2); g+=BND(.08,.11,q.x-.33)*step(abs(q.y+.05),.1); iv=mix(iv,vec3(.06,.065,.075),clamp(g,0.,1.)*.9); }
        else { vec2 q=vec2(o.x-2.2,o.z-.78); float k=floor(q.x/.075); float g=step(0.,k)*step(k,5.)*step(abs(q.y),.05+.09*h1(vec2(k,4.)))*step(mod(q.x,.075),.042); iv=mix(iv,vec3(.06,.065,.075),g*.9); } }
      else if(ax<.6&&o.y>0.){ ver=max(ver,BND(.05,.13,o.x)*BND(-3.75,-2.75,o.z)+BND(-.10,.24,o.x)*BND(-3.86,-3.80,o.z)); ver=max(ver,BND(.9,1.0,o.z)+BND(1.06,1.08,o.z)); }
    }
#endif
#ifdef FLEET
    if(uPan>3.){ vec4 P2=panels(pu*.21+2.); iv*=mix(.50,1.02,smoothstep(.1,.75,P2.z)); iv=mix(iv,vec3(.17,.175,.19),step(.80,fract(P2.z*5.3))*.8); iv*=1.-.75*P2.x; vec4 P3=panels(pu*3.1+5.); iv*=1.-.45*P3.x-.10*step(.7,P3.z); }
    iv*=.82;
#endif
    c=mix(iv,vermil,clamp(ver,0.,1.)); sR=.44+.20*n1.r+.14*(n2.g-.5);
    // salissures filées, joints, écaillage
    float st=texture2D(tDet,pu*vec2(.11,1.3)).a; float dirt=smoothstep(.55,.95,st*.6+n1.r*.5)*.34; c*=1.-dirt*vec3(.55,.62,.7); sR+=dirt*.25;
    c*=1.-.25*smoothstep(.08,0.,ed/uPan)*n1.a; 
    float scr=smoothstep(.35,.9,texture2D(tDet,pu*.47).b)*smoothstep(.35,.7,n1.a); sR+=scr*.22; c*=1.-scr*.16;
    vec4 n4=texture2D(tDet,pu*7.3+.2); float cf=n3.r*.42+n4.r*.26+n2.a*.30+n1.a*.26-.80-min(ed/uPan,.2)*15.; float chip=smoothstep(0.,.05,cf); chip=max(chip,smoothstep(.0,.03,n3.a*.6+n4.r*.4-.90)*step(.5,n2.r));
    float prim=smoothstep(-.06,.0,cf)*(1.-chip);
    c=mix(c,vec3(.24,.225,.21),prim*.6); c=mix(c,vec3(.58,.55,.51)*(.75+.5*n3.g),chip); sR=mix(sR,.36+.2*n3.r,chip); sMet=chip*.75;
    c*=1.-p.x*.86; sR=mix(sR,.8,p.x); sMet*=1.-p.x; c*=1.-p.y*.45; sH=-.006*p.x+.0022*p.y-.0008*chip+.0004*n3.g;
  } else if(M==1){
    vec4 p=panels(pu*1.7+3.); c=vec3(.105,.11,.122)*(.75+.5*grit); sMet=.92; sR=.40+.25*n1.r-.1*n2.b; float w=smoothstep(.06,0.,ed/uPan)*smoothstep(.35,.7,n2.r); c=mix(c,vec3(.46,.44,.42),w); sR-=w*.08; c*=1.-p.x*.7; sH=-.004*p.x+.0016*p.y+.0005*n3.g;
  } else if(M==2){
    vec2 q=pu*46.; vec2 g=floor(q); float o=mod(g.x+g.y,2.); vec2 f=fract(q)-.5; float a=o>.5?f.x:f.y; float fade=1.-smoothstep(.25,.7,fwidth(q.x)+fwidth(q.y)); float wv=(1.-3.2*a*a); c=vec3(.022,.024,.028)*(1.+fade*(o>.5?.9:-.2)*wv); sR=.30+.14*n1.r+fade*.12*(o-.5); sMet=.25; sH=.0009*wv*fade; vec4 p=panels(pu+7.); c*=1.-.6*p.x; sH-=.005*p.x; float w=smoothstep(.03,0.,ed/uPan)*smoothstep(.45,.6,n2.r); c=mix(c,vec3(.3),w*.6);
  } else if(M==3){ // métal bleui : couleurs de revenu selon vM.w
    float h=clamp(vM.w+(n1.r-.5)*.35,0.,1.); c=mix(vec3(.40,.375,.35),vec3(.50,.36,.17),smoothstep(.1,.35,h)); c=mix(c,vec3(.34,.15,.24),smoothstep(.35,.55,h)); c=mix(c,vec3(.10,.16,.40),smoothstep(.52,.72,h)); c=mix(c,vec3(.10,.11,.13),smoothstep(.76,1.,h));
    c*=.7+.5*n2.g; sMet=1.; sR=.27+.25*n1.r+.12*n2.b; float rr=abs(fract(pu.y*9.)-.5); sH=.0006*n3.g; vec4 p=panels(pu*2.+1.); c*=1.-.6*p.x; sH-=.003*p.x;
  } else if(M==5){ // entrailles : nervures, câbles
    vec2 q=pu*vec2(7.,16.); float rb=abs(fract(q.x)-.5); float cb=sin(q.y*6.283+sin(pu.x*9.)*.7); c=mix(vec3(.045,.047,.052),vec3(.17,.15,.13),smoothstep(.36,.4,rb)); c=mix(c,vec3(.13,.05,.02),step(.55,cb)*step(rb,.36)*step(.5,h1(floor(q.yy)))); sMet=.7; sR=.5; sH=.012*smoothstep(.34,.42,rb)+.004*cb; sAO*=.7;
  } else if(M==6){
    c=vec3(.05); sMet=.6; sR=.6;
#ifdef PLAYER
    float d=vM.w; float fl=.9+.1*sin(uTm*47.+vO.x*9.); float th=.16+uTh*.9; if(vO.x<0.) th*=1.-uDmg*.55*step(.45,fract(sin(floor(uTm*17.))*43.7));
    float rib=.55+.45*smoothstep(.2,.45,abs(fract(vT.x*3.4)-.5)); sE=mix(vec3(1.,.22,.05)*.9,vec3(.36,.66,1.25)*3.6,smoothstep(.25,1.,d*(.45+.6*th)))*d*d*th*fl*rib*(.6+.8*n2.r)*mix(.16,1.,smoothstep(.40,.95,d)); sE+=vec3(1.,.30,.07)*.22*th*smoothstep(.45,.12,d)*rib;
#else
    sE=vec3(.42,.68,1.2)*5.*(.7+.3*n1.r);
#endif
  } else if(M==7){ vec3 l=vM.w<.5?vec3(1.,.09,.03):vM.w<1.5?vec3(.1,1.,.55):vM.w<2.5?vec3(1.,.82,.6):vec3(.35,.7,1.); float bl=vM.w<1.5?.55+.9*pow(.5+.5*sin(uTm*3.1+vO.x),8.):1.; c=vec3(.02); sE=l*7.*bl; sR=.2;
  } else if(M==8){ float v=vM.w; c=v>1.5?vec3(.55,.09,.03):v>.5?vec3(.55,.53,.49):vec3(.05,.055,.06); sR=v>.5?.25:.85; sH=.0008*n3.g;
  }
#ifdef ENEMY
  else {
    float dist=1.+min(vDist,900.)/55.; float bre=.55+.75*pow(.5+.5*sin(uTm*3.4+uSeed*17.+vO.z*.25),3.); float heat=bre+uCh*1.1+uHit*3.;
    if(M==10||M==11){
      // strates : feuilletage fin suivant l'envergure, éclats de bronze sur les arêtes
      vec4 b1=texture2D(tDet,uv*.045), b2=texture2D(tDet,uv*.23+.3); float lam=uv.y*1.55+abs(fract(uv.x*.17+.2)-.5)*2.6; float fl=fract(lam), fwl=(length(dFdx(uv))+length(dFdy(uv)))*1.7+1e-4; vec4 pj=panels(uv*.55+11.); float stp=smoothstep(0.,.07+fwl,fl)*(1.-.55*fl); float id=h1(vec2(floor(lam),5.));
      vec4 pm=panels(uv*.17+3.7); float brz=(M==11?.9:.30)*smoothstep(M==11?.40:.66,M==11?.46:.72,fract(pm.z*3.7)*.93+b2.r*.07); c=mix(vec3(.030,.031,.037)*(.45+1.1*pm.z),vec3(.150,.066,.024),brz*(.6+.5*b2.r)); sMet=mix(.55,1.,brz); sR=mix(.26+.3*b1.r,.34+.25*b2.r,brz)+.15*(b2.g-.5); 
      float wr=smoothstep(.16,0.,ed)*smoothstep(.25,.6,b2.r); wr*=.75; c=mix(c,vec3(.36,.185,.075),wr); sMet=mix(sMet,1.,wr); sR=mix(sR,.24,wr);
      c*=mix(.45,1.,smoothstep(0.,.05+fwl,fl))*(1.-.7*pj.x)*(.8+.4*pj.z)*(1.-.85*pm.x)*(1.-.55*smoothstep(.55,.8,b1.a)); sR+=.22*(pm.z-.5); sR+=.12*(pj.z-.5); sH=.035*min(smoothstep(0.,.25,fl),1.-smoothstep(.75,1.,fl))*(1.-smoothstep(.15,.6,fwl))+.012*b2.r-.05*pm.x; float scr=smoothstep(.4,.9,texture2D(tDet,uv*.12).b); c+=scr*.022; 
      // veines de braise dans les ruptures de strates
      float ve=ln(min(fl,1.-fl),.022+.04*uCh,fwl)*smoothstep(.55,.60,h1(vec2(floor(lam+.5),floor(uv.x*.9)))-.50+b1.a*.12); sE+=vec3(1.,.15,.015)*ve*heat*1.2; if(vM.w>.5){ float fe=(length(dFdx(uv))+length(dFdy(uv)))*.75+1e-4; sE+=vec3(1.,.15,.014)*ln(ed,.045,fe)*(.12+2.9*smoothstep(.42,.60,texture2D(tDet,vec2(uv.x*.09,uSeed)).a))*min(heat,1.5)*mix(1.,dist*.42,smoothstep(1.5,4.,dist)); } sE+=vec3(1.,.35,.1)*uHit*uHit*(.35*pow(1.-clamp(ed,0.,1.),4.)+.12);
    } else if(M==12){ vec4 b=texture2D(tDet,uv*.12+vec2(uTm*.012,0.)), b2=texture2D(tDet,uv*.4-vec2(uTm*.02,0.)); float k=clamp(b.r*.7+b2.r*.45-.18+uCh*.22+uHit*.3,0.,1.); float cr=smoothstep(.0,.16,abs(b.a-.5)); c=vec3(.03,.015,.01); sR=.7; float rb=smoothstep(.10,.15,abs(fract(uv.x*.55+.25*floor(uv.y*.7))-.5))*smoothstep(.07,.12,abs(fract(uv.y*.7)-.5)); float hot=(1.-.9*cr)*(.25+1.1*k); sE=vec3(1.,.13,.012)*mix(2.6*k,.05,cr)*heat*rb+vec3(1.,.42,.08)*2.2*smoothstep(.62,.95,k)*(1.-cr)*heat*rb+(vec3(1.,.17,.018)*2.4*hot+vec3(1.,.50,.13)*2.6*smoothstep(.75,1.15,hot))*uCh*uCh*rb; sE*=mix(1.,1.+dist*.25,smoothstep(1.3,3.,dist)); sH=.05*cr+.1*rb;
    } else if(M==13){ c=vec3(.03); float s=.7+.3*sin(uv.x*1.7-uTm*5.); s*=.25+.75*smoothstep(.38,.6,texture2D(tDet,vec2(uv.x*.07,uSeed+.3)).a); sE=vec3(1.,.15,.014)*(3.*s)*min(heat,1.7)*mix(1.,dist*.30,smoothstep(1.5,4.,dist)); }
    else if(M==14){ vec4 b=texture2D(tDet,uv*.16), b2=texture2D(tDet,uv*.55); float k=b.r*.6+b2.r*.5; c=vec3(.04,.03,.028); sR=.8; float hh=1.;
      #ifdef USE_INSTANCING_COLOR
      hh=vColor.r;
      #endif
      float kk=clamp(k*1.7-.55,0.,1.)*hh; sE=vec3(1.,.13,.012)*kk*2.4+vec3(1.,.45,.1)*3.*smoothstep(.6,1.,kk); sH=.08*b.r+.03*b2.r; }
  }
#endif
#ifdef PLAYER
  if(M<5||M==8){ // suie des réacteurs, dégâts
    float aft=smoothstep(1.5,3.1,vO.z)*smoothstep(2.1,.5,abs(vO.x)); float sk=texture2D(tDet,vec2(vO.x*1.1,vO.z*.10)).r; float soot=aft*smoothstep(.52,.86,sk*.75+aft*.30)*.8; if(M==3) soot*=.35;
    float g1=n1.r*.6+n2.r*.4, big=texture2D(tDet,vO.xz*.12+.37).r; soot=max(soot,uDmg*.95*smoothstep(.66-.34*uDmg,.80-.26*uDmg,big*.7+n1.a*.3+smoothstep(-2.,3.,vO.z)*.12)); 
    float gouge=uDmg*smoothstep(.55,.95,texture2D(tDet,vO.zx*vec2(.19,.31)+.2).b)*smoothstep(.45,.6,n1.a); float bare=gouge, em=0.;
    for(int i=0;i<12;i++){ if(uS[i].w<-1.) continue; vec3 q=vO-uS[i].xyz; float d2=dot(q,q); if(d2>1.7) continue; float d=sqrt(d2), age=max(0.,uTm-uS[i].w); vec3 qs=q*vec3(1.,1.,.42); float d3=length(qs);
      float a=atan(q.x,q.z), ray=texture2D(tDet,vec2(a*.4774+float(i)*.31,d*.18)).r; float dd=d3+(g1-.5)*.24+(ray-.5)*.30;
      soot=max(soot,(1.-smoothstep(.16,.62,dd))*.96); float ho=1.-smoothstep(.10,.15,dd); float ring=(1.-smoothstep(.02,.055,abs(dd-.15))); bare=max(bare,ring*.75); 
      float sc=(1.-smoothstep(.006,.022,abs(q.x-q.z*(.25-.09*float(i-(i/5)*5))+(n2.r-.5)*.05)))*smoothstep(.95,.25,d); bare=max(bare,sc*.9); sH-=.006*ho+.003*sc; 
      c=mix(c,vec3(.022,.02,.02),ho); sR=mix(sR,.9,ho); float cool=exp(-age*.22); em+=ho*smoothstep(.30,.78,n2.r*.6+n3.r*.5)*(.10+2.6*cool)+ring*2.2*exp(-age*.9); }
    c=mix(c,vec3(.016,.015,.016),clamp(soot,0.,1.)*.93); sR=mix(sR,.88,soot*.8); sMet*=1.-soot*.7; c=mix(c,vec3(.55,.52,.48)*(.55+.7*n3.g),bare*(1.-.45*soot)); sMet=mix(sMet,1.,bare); sR=mix(sR,.36,bare); sH-=.0012*gouge;
    sE+=blackbody(clamp(em*.55,0.,1.))*em*1.5;
  } else if(M==5){ float e2=smoothstep(.5,.8,n2.r)*smoothstep(.45,1.,uDmg); sE+=blackbody(.55)*e2*1.6*(.7+.3*sin(uTm*3.+vO.x*8.)); }
#endif
#ifdef FLEET
  { // fenêtres minuscules sur les grands vaisseaux
    if(uPan>3.&&(M==0||M==1)){ vec2 q=uv/vec2(1.3,2.7); vec2 g=floor(q), f=fract(q); float r=h1(g+.7), row=h1(vec2(floor(g.x/6.+h1(g.yy)*5.),g.y)+31.); float on=step(.55,r)*step(.62,row); vec2 fw=fwidth(q); float cov=clamp(1.-max(fw.x,fw.y)*.8,0.,1.); float w=smoothstep(.2,.2+fw.x+.02,f.x)*smoothstep(.8,.8-fw.x-.02,f.x)*smoothstep(.34,.34+fw.y+.02,f.y)*smoothstep(.62,.62-fw.y-.02,f.y); w=mix(.045,w,cov*cov); sE+=mix(vec3(1.,.66,.33),vec3(.8,.92,1.),step(.8,fract(r*9.)))*on*w*4.2; }
  }
#endif
  
#ifdef ENEMY
  sR=max(sR,.34);
#endif
  diffuseColor.rgb=c; sR=clamp(sR,.06,1.);
}
`;
/** variant : 'PLAYER' | 'ENEMY' | 'DEBRIS' | 'FLEET' */
function hullMaterial(variant, u = {}, pan = 1) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5, metalness: 0 });
  // définitions écrites dans la source (et non dans m.defines, perdu par clone() : fx.js clone la matière des débris)
  const defs = { PLAYER: ['PLAYER', 'BONES'], ENEMY: ['ENEMY', 'BONES'], DEBRIS: ['ENEMY'], FLEET: ['FLEET'] }[variant].map(d => `#define ${d}\n`).join('');
  const un = { tDet: { value: detailTexture() }, uTm: U.uTime, uPan: { value: pan }, uSunDir: U.uSunDir, uSunColor: U.uSunColor, uSunVis: U.uSunVis, ...u }; m.userData.u = un;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, un);
    s.vertexShader = defs + s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
#ifdef BONES
 if(aB>.5&&aB<9.5) objectNormal=mat3(uB[int(aB+.5)])*objectNormal;
#endif`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vT=aT; vM=aM; vO=position;\n' + BONE_V + (variant === 'FLEET' ? ' float fp=(uK-aF.x)/aF.z; transformed*=smoothstep(.40,.72,fp);' : ''))
      .replace('#include <project_vertex>', variant === 'FLEET' ? 'vec4 mvPosition=instanceMatrix*vec4(transformed,1.); mvPosition.xyz+=fleetOff(fp,aF,normalize(instanceMatrix[2].xyz)); mvPosition=viewMatrix*mvPosition; gl_Position=projectionMatrix*mvPosition; vDist=length(mvPosition.xyz);' : '#include <project_vertex>\n vDist=length(mvPosition.xyz);');
    s.fragmentShader = defs + s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('#include <color_fragment>', FRAG_COL).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=sR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=clamp(sMet,0.,1.);')
      .replace('#include <normal_fragment_maps>', 'normal=bump(-vViewPosition,normal,sH*uPan,faceDirection);')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=sE;
#ifdef PLAYER
 { vec3 wn=inverseTransformDirection(normal,viewMatrix), vd=normalize(vViewPosition), sv=normalize((viewMatrix*vec4(uSunDir,0.)).xyz); float nv=clamp(dot(normal,vd),0.,1.), k=1.-.85*clamp(sMet,0.,1.);
   vec3 fill=mix(vec3(.115,.078,.050),vec3(.215,.235,.285),smoothstep(-.7,.8,wn.y))*(.55+.45*nv); // ciel bleuté, rebond chaud des anneaux
   totalEmissiveRadiance+=diffuseColor.rgb*fill*k*sAO*mix(.62,1.,uSunVis);
   float back=smoothstep(-.1,.8,-dot(vd,sv)), rim=pow(1.-nv,3.5)*smoothstep(-.35,.5,dot(normal,sv)+.25);
   totalEmissiveRadiance+=(uSunColor*back*uSunVis*.75+vec3(.16,.24,.42)*(1.-.45*uSunVis))*rim*sAO*(.35+.65*k)*mix(vec3(1.),diffuseColor.rgb*1.15,.75); }
#endif
#ifdef ENEMY
 { vec3 wn=inverseTransformDirection(normal,viewMatrix), vd=normalize(vViewPosition), sv=normalize((viewMatrix*vec4(uSunDir,0.)).xyz); float nv=clamp(dot(normal,vd),0.,1.), fr=pow(1.-nv,2.6), o=sAO*(1.-clamp(dot(sE,vec3(.5)),0.,1.));
   vec3 cold=vec3(.045,.082,.150)*smoothstep(-.5,.9,wn.y+.35*wn.x)*(.22+1.5*fr); // facettes séparées par un ciel froid
   totalEmissiveRadiance+=o*(cold*(.55+.45*uSunVis)*(.6+diffuseColor.rgb*3.)+vec3(.05,.022,.01)*smoothstep(.1,1.,-wn.y)+uSunColor*uSunVis*(fr*smoothstep(-.2,.6,dot(normal,sv)+.2)*.55+diffuseColor.rgb*max(0.,dot(normal,sv))*.28)); }
#endif`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=sAO; reflectedLight.indirectSpecular*=mix(sAO*sAO,1.,.12); reflectedLight.directDiffuse*=mix(1.,sAO,.35); reflectedLight.directSpecular*=mix(1.,sAO,.6);\n#ifdef ENEMY\n reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(.9,.8,.68));\n#endif');
  };
  m.customProgramCacheKey = () => 'ships-' + variant; return m;
}
function depthMaterial(u) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.defines = { BONES: 1 };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aB; uniform mat4 uB[8]; uniform vec4 uEng;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + BONE_V); };
  m.customProgramCacheKey = () => 'ships-depth'; return m;
}

// ============================================================ JOUEUR
const ENG = { x: .98, y: .02, z: 3.32 };
const PX = .9, QY = 1.28; // sections : arêtes latérales pincées
const FUSE = table([ // z, demi-largeur, haut, bas, yArête, x, y
  [-4.75, .012, .012, .012, 0, 0, -.10], [-4.3, .08, .055, .05, 0, 0, -.085], [-3.4, .215, .15, .11, 0, 0, -.05], [-2.4, .36, .28, .19, 0, 0, 0], [-1.3, .485, .39, .26, 0, 0, .03],
  [-.1, .56, .46, .30, 0, 0, .05], [1.0, .56, .44, .30, 0, 0, .06], [2.0, .50, .33, .25, 0, 0, .06], [2.9, .39, .18, .15, 0, 0, .06], [3.5, .29, .075, .07, 0, 0, .06], [3.95, .17, .022, .022, 0, 0, .06]]);
const fuseTop = (x, z) => { const s = FUSE(z), c = clamp(Math.abs(x) / s[0]), a = Math.acos(Math.pow(c, 1 / PX)); return s[5] + s[3] + .015 + s[1] * Math.pow(Math.max(0, Math.sin(a)), QY); };
const CAN = table([[-2.62, .012, .0], [-2.3, .13, .10], [-1.8, .225, .235], [-1.3, .262, .30], [-.8, .245, .285], [-.2, .17, .18], [.45, .07, .06], [.8, .008, .0]]); // demi-largeur, hauteur
const WLE = [V(1.22, .06, .62), V(2.2, .24, .10), V(3.45, .16, -.80), V(4.35, -.06, -1.62), V(5.0, -.34, -2.55)];
const WTE = [V(1.22, .06, 2.95), V(2.2, .22, 1.98), V(3.45, .12, .62), V(4.35, -.08, -.55), V(4.92, -.34, -1.95)];
const WL = new THREE.CatmullRomCurve3(WLE), WT = new THREE.CatmullRomCurve3(WTE);
const wing = (s, c, dy = 0) => WL.getPoint(s).lerp(WT.getPoint(s), c).add(V(0, dy, 0));
const wline = (c, a, b, dy = 0, n = 6) => Array.from({ length: n }, (_, i) => wing(a + (b - a) * i / (n - 1), typeof c === 'function' ? c(i / (n - 1)) : c, dy));

function buildPlayer(q = 1) {
  const h = new Hull(), Q = n => Math.max(1, Math.round(n * q)), S = [], C = [];
  const inCan = (x, z) => { if (z < -2.5 || z > .55) return false; return Math.abs(x) < CAN(z, C)[0] * .86; };
  h.body(FUSE, -4.75, 3.95, { nz: Q(110), na: Q(36), p: PX, q: QY, mu: 2, me: 1, et: .035, skip: q < .5 ? null : (u, z) => { const c = Math.cos(Math.PI * (1 - u)); return inCan(FUSE(z, S)[0] * Math.sign(c) * Math.pow(Math.abs(c), PX), z); } });
  if (q >= .5) cockpit(h);
  // -- carénage dorsal : lame posée sur le dos, décalée
  h.blade({ le: [V(.02, .44, .55), V(.03, .62, 1.3), V(.02, .60, 2.2), V(.0, .40, 3.3)], te: [V(.02, .36, .70), V(.03, .40, 1.3), V(.02, .36, 2.2), V(0, .22, 3.3)], th: s => .20 - .08 * s, et: .035, bl: .3, bt: .1, up: V(1, 0, 0), ns: Q(16), mat: 0, mb: 0, me: 1 });
  // -- longeron ajouré gauche (long) et droit (court) : la coque est une lame percée, asymétrique
  h.blade({ le: [V(-.10, -.10, -4.15), V(-.52, -.07, -3.1), V(-.98, -.02, -1.7), V(-1.24, .03, -.3), V(-1.34, .05, 1.0)], te: [V(-.05, -.09, -3.75), V(-.36, -.05, -2.9), V(-.74, 0, -1.6), V(-.94, .04, -.3), V(-.98, .06, 1.0)], th: s => .05 + .15 * Math.sin(Math.min(1, s * 1.15) * 1.5), et: .022, bl: .3, bt: .3, ns: Q(40), nc: Q(3), mat: 0, mu: 2, me: 1 });
  h.blade({ le: [V(.40, -.02, -1.75), V(.88, .0, -1.15), V(1.22, .03, -.2), V(1.34, .05, 1.0)], te: [V(.36, -.01, -1.35), V(.72, .02, -.95), V(.95, .04, -.1), V(.98, .06, 1.0)], th: s => .06 + .13 * s, et: .022, bl: .3, bt: .3, ns: Q(26), nc: Q(3), mat: 2, me: 4, mt: 1 });
  for (const [z, x0, x1] of [[-2.7, -.28, -.45], [-2.05, -.36, -.66], [-1.4, -.42, -.80], [-.75, -.47, -.9], [-.1, -.5, -.95]]) { h.blade({ le: [V(x0, .0, z), V(x1, .01, z - .10)], te: [V(x0, .0, z + .13), V(x1, .01, z - .02)], th: () => .06, et: .02, ns: 1, nc: 1, mat: 1 }); }
  for (const [z, x0, x1] of [[-.75, .47, .82], [-.2, .5, .97]]) h.tube(V(x0, .02, z), V(x1, .03, z - .12), .028, .022, 6);
  h.tube(V(-.35, -.03, -2.9), V(-.62, .02, .6), .018, .018, 6, { mat: 3, x: .3 }); // conduite
  // -- nacelles
  for (const sx of [1, -1]) {
    h.m.makeScale(sx, 1, 1);
    const nac = table([[-.40, .40, .165, .15, 0, ENG.x + .04, .03], [.4, .49, .235, .22, 0, ENG.x + .04, .03], [1.2, .575, .315, .30, 0, ENG.x + .03, .025], [2.0, .62, .385, .37, 0, ENG.x + .01, .02], [2.86, .60, .43, .43, 0, ENG.x, ENG.y]]);
    const n0 = h.P.length; h.body(nac, -.40, 2.86, { nz: Q(34), na: Q(26), p: PX, q: QY, mat: 0, mu: 2, me: 1, et: .02, caps: false });
    const lens = (a, w, ht, hb) => [w * Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), PX), (Math.sin(a) > 0 ? ht : -hb) * Math.pow(Math.abs(Math.sin(a)), QY)];
    h.patch((u, v, p) => { const a = u * Math.PI * 2, L = lens(a, .60, .44, .44); p.set(ENG.x + L[0] * (1 - v) + .40 * Math.cos(a) * v, ENG.y + L[1] * (1 - v) + .40 * Math.sin(a) * v, 2.86 - .03 * v); }, Q(40), 1, { mat: 1, out: V(0, 0, 1), edge: 4 });
    // paupières : lames ivoire qui coiffent la tuyère
    h.blade({ le: [V(.44, .16, 2.55), V(.72, .43, 2.62), V(.98, .485, 2.66), V(1.24, .43, 2.62), V(1.54, .16, 2.55)], te: [V(.42, .15, 2.98), V(.70, .435, 3.22), V(.98, .495, 3.36), V(1.27, .435, 3.20), V(1.60, .15, 3.02)], th: () => .034, et: .012, bl: .1, bt: .35, ns: Q(24), nc: 2, mat: 0, me: 1, mt: 1, mc: 1 });
    h.blade({ le: [V(.48, -.14, 2.55), V(.98, -.46, 2.66), V(1.50, -.14, 2.55)], te: [V(.46, -.13, 2.92), V(.98, -.47, 3.14), V(1.54, -.13, 2.94)], th: () => .03, et: .012, bl: .1, bt: .35, ns: Q(18), nc: 2, mat: 2, me: 1, up: V(0, -1, 0) });
    // entrée d'air : lèvre, conduit, ogive
    const inl = (r, z) => (u, v, p) => { const L = lens(u * Math.PI * 2, .40 - r * v, .175 * (1 - r * v / .22), .16 * (1 - r * v / .22)); p.set(ENG.x + .04 + L[0], .03 + L[1], z[0] + (z[1] - z[0]) * v); };
    h.patch(inl(.035, [-.40, -.415]), Q(28), 1, { mat: 3, x: .15, out: V(0, 0, -1), edge: 12 });
    h.patch((u, v, p) => { const k = 1 - .3 * v, L = lens(u * Math.PI * 2, .365 * k, .147 * k, .134 * k); p.set(ENG.x + .04 + L[0], .03 + L[1], -.415 + .7 * v); }, Q(28), 3, { mat: 1, radial: { x: sx * (ENG.x + .02), y: .04, z: undefined }, inside: true });
    h.patch((u, v, p) => { const a = u * Math.PI * 2, r = .30 * (1 - v); p.set(ENG.x + .04 + Math.cos(a) * r, .03 + Math.sin(a) * r * .5, .28 - .2 * v * v); }, Q(18), 3, { mat: 1, out: V(0, 0, -1) });
    for (let i = 0; i < 5; i++) { const x = ENG.x - .16 + i * .1; h.blade({ le: [V(x, -.06, -.28), V(x, .13, -.28)], te: [V(x, -.06, .1), V(x, .13, .1)], th: () => .014, et: .006, ns: 1, nc: 1, up: V(1, 0, 0), mat: 3, x: .2 }); }
    for (let i = n0; i < h.P.length; i += 3) { const z = h.P[i + 2]; if (z < 1.6) h.P[i + 2] = z - (.85 * (Math.abs(h.P[i]) - ENG.x) + .55 * h.P[i + 1]) * (1 - smooth(-.4, 1.6, z)); }
    // tuyère : bague, gorge profonde, cône central
    h.rev([[.405, 2.86], [.425, 2.875], [.425, 2.94], [.40, 2.95]], ENG.x, ENG.y, Q(40), { hard: 1, mat: 3, x: .25 });
    h.patch((u, v, p) => { const a = u * Math.PI * 2, P = [[.375, 2.96], [.355, 2.8], [.30, 2.55], [.27, 2.3], [.20, 2.15], [.0, 2.12]], k = v * 5, i = Math.min(4, k | 0), f = k - i, r = P[i][0] * (1 - f) + P[i + 1][0] * f; p.set(ENG.x + r * Math.cos(a), ENG.y + r * Math.sin(a), P[i][1] * (1 - f) + P[i + 1][1] * f); }, Q(36), 15, { mat: 6, radial: { x: sx * ENG.x, y: ENG.y, z: undefined }, inside: true, x: (u, v) => .12 + .88 * v });
    h.patch((u, v, p) => { const a = u * Math.PI * 2, r = .11 * Math.sqrt(1 - v) * (1 - .1 * v); p.set(ENG.x + r * Math.cos(a), ENG.y + r * Math.sin(a), 2.3 + .52 * v); }, 14, 6, { mat: 6, radial: { x: sx * ENG.x, y: ENG.y, z: undefined }, x: (u, v) => .75 - .4 * v });
    const np = 14; for (let i = 0; i < np; i++) { // pétales
      const a = i / np * 6.2832, w = 6.2832 / np * .46, r0 = .415, r1 = .36, p = (r, an, z) => V(ENG.x + r * Math.cos(an), ENG.y + r * Math.sin(an), z);
      h.bone = sx > 0 ? 10 : 11; h.blade({ le: [p(r0, a - w, 2.93), p((r0 + r1) / 2 + .008, a - w, 3.15), p(r1, a - w * .62, 3.40)], te: [p(r0, a + w, 2.93), p((r0 + r1) / 2 + .008, a + w, 3.15), p(r1, a + w * .62, 3.40)], th: () => .026, et: .012, bl: .2, bt: .2, ns: Q(4), nc: 1, up: V(Math.cos(a), Math.sin(a), 0), mat: 3, mb: 3, mc: 3, x: undefined, camber: .0 });
      const N = h.M.length / 4; h.bone = 0;
    }
    // -- ailes en flèche inverse, à fentes : trois plumes décalées
    const Rr = sx > 0;
    h.blade({ le: wline(0, 0, 1), te: wline(k => .50 + .5 * smooth(.55, 1, k), 0, 1), th: s => .19 * (1 - s) + .035, et: .02, bl: .13, bt: .22, ns: Q(44), nc: Q(5), mat: 0, mu: 0, mb: 0, me: 1, mt: 1, camber: .03 });
    h.blade({ le: wline(.565, 0, .84, .012), te: wline(.765, 0, .74, .012), th: s => .13 * (1 - s) + .03, et: .018, bl: .2, bt: .3, ns: Q(30), nc: Q(3), mat: 2, mb: 2, me: 1, mt: 1, camber: .03 });
    h.bone = Rr ? 1 : 2; h.blade({ le: wline(.815, .0, .60, .02), te: wline(1.0, 0, .52, .02), th: s => .10 * (1 - s) + .025, et: .014, bl: .2, bt: .5, ns: Q(20), nc: Q(3), mat: Rr ? 0 : 4, mb: Rr ? 0 : 4, me: 1, mt: 1 }); h.bone = 0;
    // nervures et vérins dans les fentes
    for (const s of [.1, .24, .38, .52, .66]) { const a = wing(s, .46), b = wing(s, .62); h.blade({ le: [V(a.x - .03, a.y - .02, a.z), V(b.x - .03, b.y - .01, b.z)], te: [V(a.x + .03, a.y - .02, a.z), V(b.x + .03, b.y - .01, b.z)], th: () => .05, et: .02, ns: 1, nc: 1, mat: 1 }); }
    for (const s of [.08, .22, .36, .5]) { const a = wing(s, .74, .035), b = wing(s, .85, .045); h.tube(a, b, .018, .013, 6, { mat: 3, x: .2 }); }
    // saumon : petite lame verticale ajourée et feu
    h.blade({ le: [V(4.66, -.10, -1.95), V(4.86, -.52, -1.55)], te: [V(4.72, -.14, -1.15), V(4.93, -.62, -.95)], th: () => .04, et: .012, up: V(1, 0, 0), ns: Q(6), nc: 1, mat: 4, me: 1 });
    h.tube(V(4.985, -.335, -2.50), V(4.985, -.335, -2.36), .016, .02, 8, { mat: 7, x: Rr ? 1 : 0 }); h.tube(V(1.36, .13, 2.86), V(1.36, .13, 2.93), .014, .014, 6, { mat: 7, x: 2 });
    // canons : berceau caréné sous la plume avant, tube à recul
    const gx = 2.62, gy = .06; h.body(table([[-1.05, .035, .04, .04, 0, gx, gy], [-.6, .085, .09, .08, 0, gx, gy], [.2, .105, .13, .11, 0, gx, gy], [1.05, .03, .05, .03, 0, gx, gy + .03]]), -1.05, 1.05, { nz: Q(14), na: Q(12), p: 1, q: 1, mat: 1, mu: 1, me: 3 });
    h.bone = Rr ? 3 : 4; h.tube(V(gx, gy, -.8), V(gx, gy, -1.95), .030, .026, 12, { mat: 3, x: .35 }); for (let i = 0; i < 4; i++) h.tube(V(gx, gy, -1.12 - i * .1), V(gx, gy, -1.155 - i * .1), .045, .045, 12, { mat: 1 }); h.tube(V(gx, gy, -1.90), V(gx, gy, -2.06), .042, .036, 12, { mat: 3, x: .62 }); h.bone = 0;
    // dérives ventrales
    h.blade({ le: [V(1.12, -.24, 1.35), V(1.46, -.80, 2.35)], te: [V(1.10, -.30, 2.45), V(1.45, -.82, 2.80)], th: s => .07 - .04 * s, et: .014, up: V(1, 0, 0), ns: Q(8), nc: 2, mat: 0, me: 1 });
    // détails : évents, cales, petits propulseurs
    for (let i = 0; i < 5; i++) h.blade({ le: [V(ENG.x - .12, .325 + i * .012, .95 + i * .11), V(ENG.x + .16, .325 + i * .012, .95 + i * .11)], te: [V(ENG.x - .12, .35 + i * .012, 1.02 + i * .11), V(ENG.x + .16, .35 + i * .012, 1.02 + i * .11)], th: () => .018, et: .008, ns: 2, nc: 1, mat: 1 });
    h.box(V(.62, .06, 1.6), .26, .24, 1.7, { mat: 5 }); h.box(V(1.30, .05, 1.75), .24, .12, 2.0, { mat: 5 });
    h.rev([[.03, 0], [.045, .01], [.045, .05]].map(a => [a[0], 2.45 + a[1]]), ENG.x, .455, 10, { mat: 3, hard: 1 });
  }
  h.m.identity();
  // -- dérive fendue : lame avant haute, gouvernail arrière mobile
  h.blade({ le: [V(.02, .42, .95), V(.02, .72, 1.55), V(.02, 1.25, 2.25), V(.02, 1.92, 3.05)], te: [V(.02, .42, 2.05), V(.02, .72, 2.22), V(.02, 1.25, 2.62), V(.02, 1.90, 3.34)], th: s => .105 * (1 - s) + .028, et: .016, up: V(1, 0, 0), ns: Q(24), nc: Q(4), mat: 0, me: 1, mt: 1 });
  h.bone = 5; h.blade({ le: [V(.02, .46, 2.16), V(.02, .95, 2.49), V(.02, 1.42, 2.95)], te: [V(.02, .44, 2.95), V(.02, .95, 3.12), V(.02, 1.36, 3.30)], th: s => .08 * (1 - s) + .02, et: .012, up: V(1, 0, 0), ns: Q(14), nc: Q(3), mat: 4, me: 1, mt: 1 }); h.bone = 0;
  h.tube(V(.02, .72, 2.18), V(.02, .72, 2.40), .016, .016, 6); h.tube(V(.02, 1.15, 2.5), V(.02, 1.15, 2.72), .014, .014, 6); h.tube(V(.02, 1.91, 3.30), V(.02, 1.91, 3.40), .018, .014, 8, { mat: 7, x: 2 });
  // -- plaque amovible (os 6) sur l'aile gauche, entrailles dessous
  const pl = (c0, c1, dy) => [wing(.13, c0, dy), wing(.24, c0, dy), wing(.36, c0, dy)].map(p => p.setX(-p.x));
  h.blade({ le: pl(.17, 0, .098), te: pl(.36, 0, .102), th: () => .012, et: .010, ns: Q(8), nc: 2, mat: 5 });
  h.bone = 6; h.blade({ le: pl(.155, 0, .108), te: pl(.375, 0, .112), th: () => .016, et: .008, bl: .05, bt: .05, ns: Q(8), nc: 2, mat: 0, me: 1 }); h.bone = 0;
  h.bone = 7; h.blade({ le: [.95, 1.2, 1.5, 1.75].map(z => V(.14, fuseTop(.14, z) + .006, z)), te: [.95, 1.2, 1.5, 1.75].map(z => V(.33, fuseTop(.33, z) + .008, z)), th: () => .02, et: .01, bl: .06, bt: .06, ns: 4, nc: 1, mat: 0, me: 1 }); h.bone = 0;
  // antennes, capteurs
  h.tube(V(-.12, -.06, -4.2), V(-.13, -.05, -5.25), .010, .004, 6, { mat: 1 }); h.tube(V(.10, .10, -3.2), V(.10, .16, -3.3), .012, .008, 6);
  h.box(V(0, -.36, .3), .34, .10, 1.2, { mat: 1 }); h.box(V(0, -.33, 1.5), .22, .10, .7, { mat: 3, x: .3 }); h.tube(V(0, -.42, .1), V(0, -.42, .13), .03, .02, 8, { mat: 7, x: 2 });
  return h;
}
function cockpit(h) {
  const C = [];
  // cadre de verrière
  for (const sx of [1, -1]) h.blade({ le: Array.from({ length: 14 }, (_, i) => { const z = -2.6 + 3.36 * i / 13, x = Math.max(.006, CAN(z, C)[0]) * 1.10; return V(sx * x, fuseTop(x, z) + .004, z); }), te: Array.from({ length: 14 }, (_, i) => { const z = -2.55 + 3.24 * i / 13, x = Math.max(.004, CAN(z, C)[0]) * .84; return V(sx * x, fuseTop(x, z) + .012, z); }), th: () => .035, et: .016, bl: .3, bt: .3, ns: 48, nc: 1, mat: 1 });
  // baignoire
  h.patch((u, v, p) => { const z = -2.5 + 3.05 * v, w = CAN(z, C)[0] * .95, a = Math.PI * u, yt = fuseTop(w, z) - .01; p.set(-Math.cos(a) * w, yt - Math.sin(a) * Math.min(.36, w * 1.5), z); }, 14, 24, { mat: 5, out: UP });
  // siège, appui-tête, pilote
  h.blade({ le: [V(-.10, .18, -1.02), V(-.105, .40, -.92), V(-.075, .60, -.84)], te: [V(.10, .18, -1.02), V(.105, .40, -.92), V(.075, .60, -.84)], th: () => .07, et: .03, up: V(0, 0, 1), ns: 8, nc: 3, mat: 8, x: 0 });
  const ell = (c, rx, ry, rz, mat, x, n = 18) => { h.part(); const ct = c; h.patch((u, v, p) => { const a = u * 6.2832, b = (v - .5) * Math.PI; p.set(ct.x + rx * Math.cos(b) * Math.cos(a), ct.y + ry * Math.sin(b), ct.z + rz * Math.cos(b) * Math.sin(a)); }, n, n >> 1, { mat, x, radial: ct }); };
  ell(V(0, .50, -1.13), .088, .098, .112, 8, 1); ell(V(0, .492, -1.165), .080, .060, .098, 1, 0); h.blade({ le: [V(-.012, .57, -1.21), V(-.012, .605, -1.12), V(-.012, .56, -1.03)], te: [V(.012, .57, -1.21), V(.012, .605, -1.12), V(.012, .56, -1.03)], th: () => .012, et: .006, ns: 6, nc: 1, mat: 8, x: 2, up: V(0, 1, 0) });
  ell(V(0, .32, -1.12), .165, .13, .10, 8, 0); for (const s of [1, -1]) { h.tube(V(s * .15, .36, -1.12), V(s * .19, .22, -1.30), .045, .038, 8, { mat: 8, x: 0 }); h.tube(V(s * .19, .22, -1.30), V(s * .12, .22, -1.50), .036, .028, 8, { mat: 8, x: 0 }); h.tube(V(s * .06, .40, -1.05), V(s * .07, .24, -1.215), .010, .010, 5, { mat: 8, x: 2 }); }
  // planche de bord
  h.blade({ le: [V(-.17, .27, -1.78), V(0, .32, -1.80), V(.17, .27, -1.78)], te: [V(-.17, .23, -1.60), V(0, .265, -1.60), V(.17, .23, -1.60)], th: () => .06, et: .03, ns: 8, nc: 1, mat: 1 });
  for (const x of [-.085, -.03, .03, .085]) h.box(V(x, .30 - Math.abs(x) * .3, -1.625), .036, .010, .03, { mat: 7, x: x > .05 ? 0 : 3 });
}
function canopyGeometry() {
  const h = new Hull(), C = [];
  h.patch((u, v, p) => { const z = -2.6 + 3.38 * v, c = CAN(z, C), a = Math.PI * (1 - u), w = Math.max(.004, c[0]) * .93, yb = fuseTop(w, z); p.set(Math.cos(a) * w, yb + (Math.max(0, c[1]) + .02) * Math.pow(Math.sin(a), .85), z); }, 28, 56, { mat: 0, out: UP, edge: 0 });
  return h.geometry();
}
function flameMaterial(seed) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    uniforms: { uTm: U.uTime, uTh: { value: .6 }, uSd: { value: seed }, uGlow: { value: 1 } },
    vertexShader: `varying vec3 vP; varying vec3 vC; void main(){ vP=position; vC=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */`varying vec3 vP; varying vec3 vC; uniform float uTm,uTh,uSd,uGlow;
    void main(){ vec3 rd=normalize(vP-vC), ro=vC; float th=max(uTh,.02), R=.29, Rm=.41, L=.35+3.6*th+.12*sin(uTm*71.+uSd)*th;
      float a=dot(rd.xy,rd.xy), b=dot(ro.xy,rd.xy), c=dot(ro.xy,ro.xy)-Rm*Rm, q=b*b-a*c; if(q<0.) discard; q=sqrt(q); float t0=(-b-q)/max(a,1e-6), t1=(-b+q)/max(a,1e-6);
      float za=(-.28-ro.z)/rd.z, zb=(L-ro.z)/rd.z; t0=max(max(t0,min(za,zb)),0.); t1=min(t1,max(za,zb)); if(t1<=t0) discard;
      const int N=13; float dt=(t1-t0)/float(N), j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 s=vec3(0.);
      float D=.40+.30*th, fl=.88+.12*sin(uTm*61.+uSd)+.08*sin(uTm*143.+uSd*3.);
      for(int i=0;i<N;i++){ vec3 p=ro+rd*(t0+(float(i)+j)*dt); float z=max(p.z,0.), k=z/L; float wob=k*k*.03; float wa=z*7.-uTm*46.+uSd; p.xy+=wob*vec2(sin(wa),cos(wa*.9)); float r=length(p.xy);
        float Rz=R*(1.-.62*k)*(1.+.05*cos(z/D*6.283)); float env=(1.-smoothstep(.35,1.,k)); 
        float tu=.5+.5*sin(z*9.-uTm*88.+uSd+4.*r)*sin(z*4.3-uTm*57.+p.x*9.); float body=exp(-r*r/(Rz*Rz*.40))*env*(.72+.5*tu*k+.28*(1.-k)); float sh=smoothstep(.30,.0,abs(r/Rz-.86))*env*exp(-z*1.7);
        float cy=.5+.5*cos((z/D-.15)*6.283); float dec=exp(-z*.55/(.25+th)); float rs=R*(.17+.20*(1.-cy)*dec+.05*k)*(1.-.35*k); float core=exp(-r*r/(rs*rs))*env*mix(.30,1.,dec)*(.50+.75*cy*cy*dec)*(.85+.3*tu)*smoothstep(-.15,.1,z);
        float thr=exp(-r*r/(R*R*.13))*exp(-max(z,0.)*4.);
        s+=(vec3(.12,.34,1.)*body*.85+vec3(.28,.34,1.)*sh*.55+vec3(.60,.80,1.)*(core*4.2+thr*1.5))*dt; }
      s*=th*fl*uGlow*(.8+.45*th); gl_FragColor=vec4(s,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
}
export function createPlayer() {
  const group = new THREE.Group(); group.name = 'joueur';
  const H = buildPlayer(1); H.bakeAO(.085, 8, 1.15);
  // chaleur des pétales : dégradé le long de z
  for (let i = 0; i < H.n; i++) if (H.B[i] > 9.5) H.M[i * 4 + 3] = clamp((H.P[i * 3 + 2] - 2.9) / .5) * .95;
  const geo = H.geometry(), uB = { value: Array.from({ length: 8 }, () => new THREE.Matrix4()) }, scars = Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, 0, -99));
  const u = { uB, uEng: { value: new THREE.Vector4(0, 0, ENG.x, ENG.y) }, uS: { value: scars }, uDmg: { value: 0 }, uTh: { value: .6 }, uTm: { value: 0 }, uSunDir: U.uSunDir, uSunColor: U.uSunColor, uSunVis: U.uSunVis };
  const mat = hullMaterial('PLAYER', u); mat.envMapIntensity = 1; const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = depthMaterial(u); mesh.frustumCulled = false; group.add(mesh);
  const gm = new THREE.MeshStandardMaterial({ color: 0x0a1416, roughness: .045, metalness: 0, transparent: true, depthWrite: false });
  gm.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float gf=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),4.); vec3 gs=reflectedLight.directSpecular+reflectedLight.indirectSpecular*1.35; outgoingLight=gs+vec3(.012,.026,.028); diffuseColor.a=clamp(.40+.45*gf+dot(gs,vec3(.33)),0.,1.); outgoingLight/=max(diffuseColor.a,.05);\n#include <opaque_fragment>'); }; gm.customProgramCacheKey = () => 'ships-glass';
  const glass = new THREE.Mesh(canopyGeometry(), gm); glass.renderOrder = 2; group.add(glass);
  const guns = [], engines = [], flames = [], fg = new THREE.BoxGeometry(.84, .84, 5.9); fg.translate(0, 0, 2.6);
  for (const sx of [1, -1]) { const g = new THREE.Object3D(); g.position.set(sx * 2.62, .06, -2.1); group.add(g); guns.push(g); const e = new THREE.Object3D(); e.position.set(sx * ENG.x, ENG.y, ENG.z); group.add(e); engines.push(e); const f = new THREE.Mesh(fg, flameMaterial(sx * 3 + 5)); f.renderOrder = 5; f.frustumCulled = false; e.add(f); flames.push(f); }
  // articulations
  const hin = [null], A = V(0, 0, 0), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(); const hinge = (i, a, b) => { hin[i] = { p: a, d: b.clone().sub(a).normalize() }; };
  { const a = wing(0, .81), b = wing(.6, .81); hinge(1, a, b); hinge(2, V(-a.x, a.y, a.z), V(-b.x, b.y, b.z)); hinge(5, V(.02, .46, 2.16), V(.02, 1.42, 2.95)); }
  const rot = (i, ang) => { const h = hin[i], m = uB.value[i]; m.makeTranslation(h.p.x, h.p.y, h.p.z).multiply(M1.makeRotationAxis(h.d, ang)).multiply(M2.makeTranslation(-h.p.x, -h.p.y, -h.p.z)); };
  let th = .6, bk = 0, pt = 0, rec = 0, dmg = 0, si = 0, time = 0, side = 0, last = 0;
  const api = {
    group, length: 8.2, guns, engines, triangles: geo.index.count / 3,
    update(dt, t, s = {}) {
      time = t; u.uTm.value = t; const T = clamp(s.thrust ?? .6, 0, 1.5), kd = dt > 0 ? dt : 0;
      th = kd ? damp(th, T, 6, kd) : T; bk = kd ? damp(bk, s.bank || 0, 11, kd) : (s.bank || 0); pt = kd ? damp(pt, s.pitch || 0, 11, kd) : (s.pitch || 0);
      const f = clamp(s.fire || 0); rec = Math.max(f, damp(rec, 0, 16, kd));
      const tr = Math.sin(t * 31) * .004 * th; rot(1, -(pt * .30 + bk * .34) + tr); rot(2, (pt * .30 - bk * .34) - tr); rot(5, bk * .30 + tr);
      uB.value[3].makeTranslation(0, 0, rec * .22); uB.value[4].makeTranslation(0, 0, rec * .22);
      const off = dmg > .55 ? 0 : 1; uB.value[6].makeScale(off, off, off); const o2 = dmg > .82 ? 0 : 1; uB.value[7].makeScale(o2, o2, o2);
      const open = -.62 + 1.05 * smooth(.3, 1.5, th); // resserré à mi-régime, ouvert à pleine poussée
      u.uEng.value.x = open + .06 * Math.sin(t * 23) * th + bk * .1; u.uEng.value.y = open + .06 * Math.sin(t * 21 + 1) * th - bk * .1; u.uTh.value = th;
      const n = Math.sin(t * 37.1) * Math.sin(t * 13.7) + Math.sin(t * 5.3) * .6, sp = dmg > .35 ? clamp(1 - (dmg - .35) * 1.5 * smooth(-.3, .7, n), .08, 1) : 1;
      flames[0].material.uniforms.uTh.value = th; flames[1].material.uniforms.uTh.value = th * sp;
    },
    setDamage(k) { dmg = clamp(k); u.uDmg.value = dmg; },
    addScar(p) { // projeté sur la coque la plus proche
      const P = H.P; let b = 1e9, q = 0; for (let i = 0; i < P.length; i += 3) { const d = (P[i] - p.x) ** 2 + (P[i + 1] - p.y) ** 2 + (P[i + 2] - p.z) ** 2; if (d < b && H.M[i / 3 * 4] < 5) { b = d; q = i; } }
      scars[si % 12].set(P[q], P[q + 1], P[q + 2], time); si++;
    },
    reset() { for (const s of scars) s.set(0, 0, 0, -99); si = 0; dmg = 0; u.uDmg.value = 0; rec = bk = pt = 0; api.update(0, time, {}); },
  };
  api.update(0, 0, { thrust: .6 }); return api;
}

// ============================================================ ENNEMIS
function buildEnemy(type, q = 1) {
  const h = new Hull(), Q = n => Math.max(2, Math.round(n * q));
  const Rd = rng(500 + type), S = o => {
    const w = { lin: 1, ns: q < .6 ? 1 : 2, nc: q < .6 ? 1 : 2, mat: 10, mb: 11, me: 11, mt: 11, et: .10, bl: .2, bt: .3, ...o }; h.blade(w); if (!o.det || q < .6) return;
    const K = o.le.length - 1, cv = Math.sign(o.det), P = (k, a, c, d) => { const A = o.le[k].clone().lerp(o.le[k + 1], a), B = o.te[k].clone().lerp(o.te[k + 1], a), ch = B.clone().sub(A), t = o.le[k + 1].clone().sub(o.le[k]).add(o.te[k + 1]).sub(o.te[k]), nn = V(0, 0, 0).crossVectors(t, ch).normalize(); if (nn.dot(w.up) < 0) nn.negate(); return A.addScaledVector(ch, c).addScaledVector(nn, d * cv); };
    for (let k = 0; k < K; k++) {
      const H = k0 => w.th((k + k0) / K) * .56; let a = .08; // plaques inégales, en deux rangs
      for (const [c0, c1] of [[.24, .47], [.55, .78]]) { const a0 = a + Rd() * .22, a1 = Math.min(.95, a0 + .34 + Rd() * .3), d0 = H(a0), d1 = H(a1); h.blade({ le: [P(k, a0, c0, d0), P(k, a1, c0 + .03, d1)], te: [P(k, a0 + .04, c1, d0), P(k, a1 - .05, c1 - .02, d1)], th: () => .10 + .16 * Rd(), et: .05, bl: .14, bt: .14, ns: 1, nc: 1, mat: Rd() < .35 ? 11 : 10, mb: 10, up: w.up }); }
      if (k < K - 1 || K < 3) { h.tube(P(k, .02, .51, H(0) + .05), P(k, .98, .51, H(1) + .05), .075, .075, 6, { mat: 11, open: 1 }); h.tube(P(k, .45, .505, H(.45) + .05), P(k, .55, .505, H(.55) + .05), .14, .14, 6, { mat: 10 }); }
    }
  };
  if (type === 0) { // ÉCLAIREUR : stèle verticale fendue, dalles en coin emboîtées, garde dissymétrique
    h.body(table([[-2.9, .05, 1.4, 1.2, 0, 0, .2], [-1.2, .34, 3.2, 2.3, 0, 0, .1], [.8, .62, 4.1, 2.9, 0, 0, 0], [2.8, .5, 3.0, 2.0, 0, 0, .2], [3.6, .2, 2.0, 1.2, 0, 0, .3]]), -2.9, 3.6, { nz: Q(16), na: Q(16), p: 1, q: .9, mat: 12, me: 12, et: .2, mcap: 10 });
    for (const sx of [1, -1]) {
      h.m.makeScale(sx, 1, 1); const a = sx > 0 ? 1 : .84;
      for (let i = 0; i < 3; i++) { // chaque dalle est ouverte vers l'arrière : ses flancs se voient de face
        const dx = i * .62, z = i * 1.35, H1 = [8.7, 6.0, 3.6][i] * a, H2 = [-6.1, -4.7, -3.0][i]; h.bone = (sx > 0 ? 1 : 3) + (i === 0 ? 0 : 1);
        S({ le: [V(.10 + dx * 1.5, H1, 2.2 + z * .6), V(.30 + dx, H1 * .50, -.5 + z), V(.20 + dx, .5, -3.5 + z), V(.32 + dx, H2 * .46, -1.7 + z), V(.10 + dx * 1.35, H2, 1.7 + z * .6)],
          te: [V(.22 + dx * 1.5, H1 - .1, 2.9 + z * .6), V(1.15 + dx, H1 * .42, 1.5 + z), V(1.45 + dx, .35, -.2 + z), V(1.10 + dx, H2 * .38, .8 + z), V(.22 + dx * 1.35, H2 + .1, 2.3 + z * .6)],
          det: i < 2 ? 1 : 0, th: x => .20 + .40 * Math.sin(Math.PI * clamp(x)), me: 13, mb: i === 1 ? 10 : 11, mat: i === 1 ? 11 : 10, up: V(1, 0, 0) });
      }
      h.bone = 0; const ey = sx > 0 ? 1.35 : -.75, el = sx > 0 ? 5.0 : 3.7;
      S({ le: [V(1.2, ey, .2), V(el * .62, ey + .1, 1.3), V(el, ey - .7, 4.2)], te: [V(1.2, ey, 2.4), V(el * .62, ey + .1, 2.7), V(el + .05, ey - .72, 4.7)], th: x => .42 - .30 * x, me: 13 });
      S({ le: [V(1.2, ey - .75, 1.0), V(el * .55, ey - .85, 2.2), V(el * .72, ey - 1.3, 4.0)], te: [V(1.2, ey - .75, 2.8), V(el * .55, ey - .85, 3.4), V(el * .73, ey - 1.32, 4.5)], th: x => .34 - .24 * x });
      for (const y of [2.6, 1.7, -1.4]) h.tube(V(.4, y, 1.2), V(1.9, y - .2, 2.6), .10, .08, 6, { mat: 11 });
      for (const [y, r2] of [[.6, .56], [-1.0, .40]]) { h.tube(V(.62, y, 1.6), V(.66, y, 4.3), r2, r2 * .8, Q(9), { mat: 11 }); h.tube(V(.66, y, 4.31), V(.66, y, 4.34), r2 * .68, r2 * .66, Q(9), { mat: 13 }); }
    }
    h.m.identity(); h.tube(V(0, .5, -2.6), V(0, .5, -4.5), .20, .11, Q(8), { mat: 11 }); h.tube(V(0, .5, -4.5), V(0, .5, -4.52), .08, .075, 8, { mat: 13 });
  } else if (type === 1) { // CHASSEUR : trois faux brisées inégales autour d'un éperon
    h.body(table([[-5.0, .04, .05, .05, 0, 0, 0], [-2.6, .42, .34, .34, 0, 0, 0], [-.4, .86, .62, .58, 0, 0, 0], [1.6, .80, .66, .64, 0, 0, 0], [3.4, .46, .42, .42, 0, 0, 0]]), -5.0, 3.4, { nz: Q(18), na: Q(8), p: .9, q: 1.05, mat: 10, me: 13, et: .10, mcap: 11 });
    h.rev([[.0, 1.0], [.92, .4], [.98, 1.0], [.86, 1.9], [.5, 2.2]], 0, 0, Q(18), { mat: 12 });
    h.body(table([[-3.0, .9, .9, .9, 0, 0, 0], [-1.0, 2.0, 2.0, 2.0, 0, 0, 0], [1.8, 2.3, 2.3, 2.3, 0, 0, 0], [3.5, 1.0, 1.0, 1.0, 0, 0, 0]]), -3.0, 3.5, { nz: Q(8), na: 5, p: 1, q: 1, mat: 11, me: 12, et: .3 });
    h.rev([[.5, -4.2], [1.5, -2.9], [2.3, -1.2], [2.5, .4]], 0, 0, Q(18), { mat: 12 });
    for (let k = 0; k < 3; k++) { // trois boucliers en cerf-volant, pliés sur une arête : fente de braise en Y
      h.m.makeRotationZ(k * 2.0944 + [0, .10, -.06][k]); const sc = [1.26, .84, .98][k]; h.bone = k + 1; const c = (r, a, z) => V(-Math.sin(a) * r * sc, Math.cos(a) * r * sc, z);
      h.tube(c(.7, 0, -5.15), c(2.1, 0, -4.0), .20, .46, 6, { mat: 10 }); h.tube(c(2.1, 0, -4.0), c(3.9, 0, -2.05), .46, .34, 6, { mat: 10 }); h.tube(c(3.9, 0, -2.05), c(5.7, 0, -4.2), .34, .10, 6, { mat: 11 });
      for (const e of [1, -1]) {
        S({ le: [c(.42, 0, -5.4), c(2.1, 0, -3.9), c(3.9, 0, -1.9), c(6.0, e * -.05, -4.6)], te: [c(.42, e * .75, -5.0), c(2.75, e * .93, -1.2), c(3.3, e * .42, -.4), c(5.9, e * .03, -4.2)], th: t => .62 - .40 * t, bl: .06, bt: .16, me: 11, mt: 13, xb: 1, det: 1, nc: 2, up: V(0, 0, -1) });
        S({ le: [c(1.6, e * .08, -1.2), c(3.2, e * .10, .4), c(5.0, e * .20, 2.8)], te: [c(1.9, e * .95, .6), c(3.0, e * .74, 2.0), c(4.9, e * .30, 3.6)], th: t => .5 - .3 * t, mat: 11, mb: 10, me: 11, mt: 11, up: V(0, 0, -1) });
        S({ le: [c(1.3, e * .16, -5.0), c(2.4, e * .16, -4.0), c(3.5, e * .12, -2.8)], te: [c(1.4, e * .52, -4.3), c(2.4, e * .54, -3.1), c(3.4, e * .30, -2.2)], th: () => .26, mat: 11, mb: 10, up: V(0, 0, -1) });
      }
    }
    h.bone = 0; h.m.identity(); h.tube(V(0, 0, 3.0), V(0, 0, 4.2), .95, .74, Q(12), { mat: 10 }); h.tube(V(0, 0, 4.21), V(0, 0, 4.24), .62, .60, Q(12), { mat: 13 });
    for (let k = 0; k < 3; k++) { const a = k * 2.0944 + 1.047, x = -Math.sin(a) * 1.55, y = Math.cos(a) * 1.55; h.tube(V(x, y, .6), V(x, y, 3.7), .62, .46, Q(9), { mat: 11 }); h.tube(V(x, y, 3.71), V(x, y, 3.74), .37, .36, Q(9), { mat: 13 }); }
  } else { // LOURD : enclume de cinq dalles empilées, braise dans les joints, deux pylônes qui la traversent
    h.body(table([[-4.2, 6.0, .7, .7, 0, 0, 0], [-1.5, 8.2, .95, .95, 0, 0, 0], [4.8, 6.0, .9, .9, 0, 0, 0]]), -4.2, 4.8, { nz: Q(10), na: Q(12), p: .7, q: .8, mat: 12, me: 12, et: .3 });
    const X5 = [0, 3.3, 4.5, 8.0, 11.0];
    for (const sx of [1, -1]) {
      h.m.makeScale(sx, 1, 1);
      for (const e of [1, -1]) { // casque et mâchoire : glacis inclinés à grandes facettes, fente de braise entre les deux
        const g = e > 0 ? 1 : .78, L = (ys, zs, dy = 0, dz = 0, m = 5) => X5.slice(0, m).map((x, i) => V(x, e * (ys[i] * g + dy), zs[i] + dz)), up = V(0, e, 0); h.bone = e > 0 ? 1 : 2;
        const lip = [e > 0 ? [.12, .30, 1.05, .95, .35] : [1.15, .95, .20, .02, .05], [-5.4, -4.9, -7.0, -5.0, -1.4]], cre = [e > 0 ? [2.0, 2.3, 4.5, 4.1, 1.0] : [4.6, 3.9, 1.9, 1.5, .5], [-1.6, -1.2, -2.0, .2, 2.0]], bac = [e > 0 ? [1.6, 1.8, 2.9, 2.6, .5] : [2.6, 2.4, 1.4, 1.0, .3], [5.4, 5.7, 5.2, 5.4, 3.6]];
        S({ le: L(...lip), te: L(...cre), th: x => .75 - .4 * x, bl: .07, bt: .06, et: .16, me: 13, mt: 11, xb: 1, det: 1, nc: 2, up }); S({ le: L(...cre), te: L(...bac), th: x => .7 - .4 * x, bl: .06, bt: .1, et: .14, me: 11, mt: 13, det: 1, nc: 2, up });
        const mx = (A, B, k) => A.map((a, i) => a + (B[i] - a) * k); S({ le: L(mx(lip[0], cre[0], .32), mx(lip[1], cre[1], .32), .30, -.35, 4), te: L(mx(lip[0], cre[0], .86), mx(lip[1], cre[1], .86), .36, -.35, 4), th: () => .36, mat: 11, mb: 10, me: 11, up });
        S({ le: L(mx(cre[0], bac[0], .12), mx(cre[1], bac[1], .12), .42, 0, 4), te: L(mx(cre[0], bac[0], .72), mx(cre[1], bac[1], .72), .5, 0, 4), th: () => .5, mat: 10, mb: 11, me: 13, up });
      }
      h.bone = 0; // pylônes : hautes lames brisées
      S({ le: [V(7.3, 6.0, 3.8), V(6.5, 2.7, -1.6), V(6.2, .2, -7.6), V(6.4, -2.2, -2.6), V(6.9, -4.8, 2.4)], te: [V(7.4, 5.9, 5.2), V(6.6, 2.4, 5.2), V(6.3, .2, 5.4), V(6.5, -2.0, 4.6), V(7.0, -4.7, 3.8)], th: x => .35 + .75 * Math.sin(Math.PI * clamp(x)), me: 13, mat: 10, mb: 11, up: V(1, 0, 0), bl: .1 });
      for (const [x, y, r2] of [[1.3, .3, .72], [3.0, .15, .5]]) { h.rev([[r2, 4.2], [r2 * 1.08, 5.9], [r2 * .86, 6.1], [r2 * .8, 5.4]], x, y, Q(14), { hard: 1, mat: 11 }); h.tube(V(x, y, 5.42), V(x, y, 5.46), r2 * .8, r2 * .8, Q(12), { mat: 13 }); }
    }
    h.m.identity(); // pièce centrale unique, à fentes
    h.body(table([[-7.4, .34, .30, .30, 0, 0, -.25], [-5.6, .62, .46, .46, 0, 0, -.25], [-3.6, 1.0, .5, .5, 0, 0, -.2]]), -7.4, -3.6, { nz: Q(5), na: 4, p: 1, q: 1, mat: 11, me: 13, et: .10, mcap: 13 });
  }
  return h;
}
/** Découpe la coque en n morceaux (cellules de Voronoï), faces internes comprises. */
function shatter(H, n, seed) {
  const R = rng(seed), P = H.P, sd = [], N = H.n; { const k = (R() * N | 0) * 3; sd.push([P[k], P[k + 1], P[k + 2]]); }
  while (sd.length < n) { let b = -1, q = 0; for (let i = 0; i < 400; i++) { const k = (R() * N | 0) * 3; let d = 1e9; for (const s of sd) d = Math.min(d, (P[k] - s[0]) ** 2 + (P[k + 1] - s[1]) ** 2 + (P[k + 2] - s[2]) ** 2); d *= .6 + .4 * R(); if (d > b) { b = d; q = k; } } sd.push([P[q] * .92, P[q + 1] * .92, P[q + 2] * .92]); }
  const vert = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2], H.N[i * 3], H.N[i * 3 + 1], H.N[i * 3 + 2], H.T[i * 2], H.T[i * 2 + 1], H.M[i * 4], H.M[i * 4 + 1], H.M[i * 4 + 2], H.M[i * 4 + 3]];
  const parts = []; for (let p = 0; p < H.parts.length; p++) { const a = H.parts[p], b = H.parts[p + 1] ?? H.I.length, tr = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = a; i < b; i += 3) { const t = [vert(H.I[i]), vert(H.I[i + 1]), vert(H.I[i + 2])]; tr.push(t); for (const v of t) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); } } if (tr.length) parts.push({ tr, lo, hi }); }
  const mix = (a, b, k) => a.map((x, i) => i === 8 ? x : x + (b[i] - x) * k), chunks = [];
  sd.forEach((s, c) => {
    const pos = [], nor = [], uvs = [], ms = [], push = (v) => { pos.push(v[0], v[1], v[2]); nor.push(v[3], v[4], v[5]); uvs.push(v[6], v[7]); ms.push(v[8], v[9], v[10], v[11]); };
    for (const pt of parts) {
      let poly = pt.tr;
      for (let o = 0; o < n && poly.length; o++) if (o !== c) {
        const q = sd[o], nx = q[0] - s[0], ny = q[1] - s[1], nz = q[2] - s[2], d = (nx * (q[0] + s[0]) + ny * (q[1] + s[1]) + nz * (q[2] + s[2])) / 2, f = v => nx * v[0] + ny * v[1] + nz * v[2] - d;
        let mn = 1e9, mxx = -1e9; for (let k = 0; k < 8; k++) { const g = nx * (k & 1 ? pt.lo : pt.hi)[0] + ny * (k & 2 ? pt.lo : pt.hi)[1] + nz * (k & 4 ? pt.lo : pt.hi)[2] - d; mn = Math.min(mn, g); mxx = Math.max(mxx, g); }
        if (mxx <= 0) continue; if (mn >= 0) { poly = []; break; }
        const out = [], seg = [];
        for (const t of poly) {
          const D = t.map(f); if (D.every(x => x <= 0)) { out.push(t); continue; } if (D.every(x => x > 0)) continue;
          const r = [], e = []; for (let i = 0; i < t.length; i++) { const j = (i + 1) % t.length; if (D[i] <= 0) r.push(t[i]); if ((D[i] <= 0) !== (D[j] <= 0)) { const m = mix(t[i], t[j], D[i] / (D[i] - D[j])); r.push(m); e.push(m); } }
          if (r.length > 2) out.push(r); if (e.length === 2) seg.push(e);
        }
        if (seg.length > 2) { // bouchon en éventail, bosselé
          const l = Math.hypot(nx, ny, nz), nn = [nx / l, ny / l, nz / l], g = [0, 0, 0]; for (const e of seg) for (const v of e) for (let k = 0; k < 3; k++) g[k] += v[k] / (seg.length * 2);
          const ux = Math.abs(nn[1]) < .8 ? [nn[2], 0, -nn[0]] : [1, 0, 0], jag = .25; const mk = (v, dd) => [v[0] + nn[0] * dd, v[1] + nn[1] * dd, v[2] + nn[2] * dd, nn[0], nn[1], nn[2], v[0] * ux[0] + v[1] * ux[1] + v[2] * ux[2], v[1] * .7 + v[2] * .7, 14, 9, 1, 0];
          const G = mk(g, jag * (R() - .3)); for (const e of seg) { const a = mk(e[0], 0), b = mk(e[1], 0), cr = [(a[1] - G[1]) * (b[2] - G[2]) - (a[2] - G[2]) * (b[1] - G[1]), (a[2] - G[2]) * (b[0] - G[0]) - (a[0] - G[0]) * (b[2] - G[2]), (a[0] - G[0]) * (b[1] - G[1]) - (a[1] - G[1]) * (b[0] - G[0])]; out.push(cr[0] * nn[0] + cr[1] * nn[1] + cr[2] * nn[2] > 0 ? [G, a, b] : [G, b, a]); }
        }
        poly = out;
      }
      for (const t of poly) for (let i = 1; i < t.length - 1; i++) { push(t[0]); push(t[i]); push(t[i + 1]); }
    }
    if (pos.length < 27) return; const o = V(0, 0, 0); for (let i = 0; i < pos.length; i += 3) { o.x += pos[i]; o.y += pos[i + 1]; o.z += pos[i + 2]; } o.multiplyScalar(3 / pos.length); for (let i = 0; i < pos.length; i += 3) { pos[i] -= o.x; pos[i + 1] -= o.y; pos[i + 2] -= o.z; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(uvs, 2)); g.setAttribute('aM', new THREE.Float32BufferAttribute(ms, 4)); g.computeBoundingSphere(); chunks.push({ geometry: g, offset: o });
  });
  return chunks;
}
const EN = [{ radius: 6.2, muzzle: V(0, .5, -4.7), eng: [[.66, .6, 4.3, .42], [-.66, .6, 4.3, .42], [.66, -1, 4.3, .30], [-.66, -1, 4.3, .30]], len: 5 }, { radius: 5.4, muzzle: V(0, 0, -5.2), eng: [[0, 0, 4.2, .62], ...[0, 1, 2].map(k => [-Math.sin(k * 2.0944 + 1.047) * 1.55, Math.cos(k * 2.0944 + 1.047) * 1.55, 3.7, .36])], len: 6 }, { radius: 10, muzzle: V(0, -.25, -7.5), eng: [[1.3, .3, 6, .6], [-1.3, .3, 6, .6], [3, .15, 6, .42], [-3, .15, 6, .42]], len: 7 }];
export function createEnemies() {
  const H = [0, 1, 2].map(i => buildEnemy(i, 1).bakeAO([.32, .28, .5][i], 6, 1.3)), geos = H.map(h => h.geometry());
  const plumeG = EN.map(e => { const h = new Hull(); for (const [x, y, z, r] of e.eng) h.patch((u, v, p) => { const a = u * 6.2832, k = r * (1 - v) * (1 + .5 * Math.sin(v * 3)); p.set(x + k * Math.cos(a), y + k * Math.sin(a), z + v * e.len); }, 14, 8, { x: (u, v) => v, radial: V(x, y, undefined) });
    const spr = (x, y, z, r, kind) => { const b = h.n; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { h.P.push(x, y, z); h.N.push(a, c, 0); h.T.push(r, 0); h.M.push(kind, 0, 1, 0); h.B.push(0); } h.I.push(b, b + 1, b + 2, b, b + 2, b + 3); h.n += 4; };
    for (const [x, y, z, r] of e.eng) spr(x, y, z + .1, r * 4.2, 1); spr(e.muzzle.x, e.muzzle.y, e.muzzle.z - .3, e.radius * .62, 2); return h.geometry(); });
  const pools = [[], [], []], next = [0, 0, 0];
  const types = H.map((h, i) => ({ radius: EN[i].radius, triangles: geos[i].index.count / 3, chunks: shatter(buildEnemy(i, .42).bakeAO([.4, .36, .6][i], 4, 1.2), 11, 90 + i), debrisMaterial: hullMaterial('DEBRIS', { uCh: { value: 0 }, uHit: { value: 0 }, uSeed: { value: i } }) }));
  const mk = (type, k) => {
    const group = new THREE.Group(), u = { uB: { value: Array.from({ length: 8 }, () => new THREE.Matrix4()) }, uEng: { value: new THREE.Vector4() }, uCh: { value: 0 }, uHit: { value: 0 }, uSeed: { value: k * .37 + type }, uTm: { value: 0 } };
    const mesh = new THREE.Mesh(geos[type], hullMaterial('ENEMY', u)); group.add(mesh); const muzzle = new THREE.Object3D(); muzzle.position.copy(EN[type].muzzle); group.add(muzzle);
    const pu = { uTm: u.uTm, uTh: { value: .7 }, uSd: u.uSeed, uZ: { value: EN[type].eng[0][2] }, uCh: u.uCh };
    const pl = new THREE.Mesh(plumeG[type], new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: pu, vertexShader: 'attribute vec4 aM; attribute vec2 aT; varying float k; varying float f; varying float kd; varying vec2 q; uniform float uTh,uZ,uCh; void main(){ k=aM.w; kd=aM.x; q=normal.xy; vec3 p=position; if(kd<.5) p.z=uZ+(p.z-uZ)*(.15+uTh); vec4 m=modelViewMatrix*vec4(p,1.); f=abs(dot(normalize(m.xyz),normalize(normalMatrix*normal))); if(kd>.5){ m.xy+=normal.xy*aT.x*(kd>1.5?uCh:.6+.5*uTh); m.xyz*=1.-.6/max(length(m.xyz),1.); } gl_Position=projectionMatrix*m; }', fragmentShader: 'varying float k; varying float f; varying float kd; varying vec2 q; uniform float uTm,uTh,uSd,uCh; void main(){ vec3 c; if(kd<.5){ float d=.75+.25*sin(k*34.-uTm*50.+uSd); c=mix(vec3(1.,.62,.28)*6.,vec3(1.,.17,.02)*1.6,smoothstep(0.,.35,k))*pow(1.-k,1.7)*f*f*d*(.35+uTh)*1.5; } else { float r=length(q); if(r>1.) discard; float g=1.-r; if(kd<1.5) c=(vec3(1.,.5,.18)*3.5*exp(-r*r*26.)+vec3(1.,.16,.02)*.55*g*g*exp(-r*r*3.))*(.4+uTh); else { float a=atan(q.y,q.x), ry=.6+.4*sin(a*5.+uTm*7.)*sin(a*3.-uTm*11.); c=(vec3(1.,.72,.42)*9.*exp(-r*r*70.)+vec3(1.,.20,.025)*1.7*g*g*exp(-r*r*5.)*ry)*uCh*(.85+.15*sin(uTm*60.)); } } gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); pl.renderOrder = 4; group.add(pl);
    let ch = 0, hit = 0; const B = u.uB.value, R1 = new THREE.Matrix4(), ax = V(0, 0, 0);
    const piv = (i, x, y, z, a, ang, tx = 0, ty = 0, tz = 0) => { B[i].makeTranslation(x + tx, y + ty, z + tz).multiply(R1.makeRotationAxis(a, ang)); const m = B[i].elements; const px = x, py = y, pz = z; m[12] -= m[0] * px + m[4] * py + m[8] * pz; m[13] -= m[1] * px + m[5] * py + m[9] * pz; m[14] -= m[2] * px + m[6] * py + m[10] * pz; };
    const o = { group, type, radius: EN[type].radius, muzzle, taken: false,
      update(dt, t, s = {}) {
        u.uTm.value = t; ch = damp(ch, clamp(s.charge || 0), 9, dt || 0); if (!dt) ch = clamp(s.charge || 0); hit = Math.max(0, hit - (dt || 0) * 5); u.uCh.value = ch; u.uHit.value = hit; pu.uTh.value = damp(pu.uTh.value, s.thrust ?? .7, 5, dt || 0);
        const br = .02 * Math.sin(t * 1.7 + k * 2.1), op = ch * .52 + br;
        if (type === 0) { ax.set(0, 1, 0); piv(1, .3, 0, 2.4, ax, -op * .75, ch * .28); piv(2, .5, 0, 3.4, ax, -op * 1.05, ch * .62); piv(3, -.3, 0, 2.4, ax, op * .75, -ch * .28); piv(4, -.5, 0, 3.4, ax, op * 1.05, -ch * .62); }
        else if (type === 1) for (let i = 0; i < 3; i++) { const a = i * 2.0944 + (i === 0 ? 0 : i === 1 ? .16 : -.16); ax.set(Math.cos(a), Math.sin(a), 0); piv(i + 1, -Math.sin(a) * .8, Math.cos(a) * .8, .8, ax, op * .95 + br * Math.sin(i * 2), 0, 0, -ch * .3); }
        else { ax.set(0, 0, 1); ax.set(1, 0, 0); piv(1, 0, 1.4, 4.5, ax, op * .20, 0, ch * .75 + br); piv(2, 0, -1.4, 4.5, ax, -op * .20, 0, -ch * .75 - br); }
      },
      hit() { hit = 1; }, setVisible(b) { group.visible = b; } };
    o.update(0, 0, {}); return o;
  };
  for (let t = 0; t < 3; t++) for (let k = 0; k < 14; k++) pools[t].push(mk(t, k));
  return { types, pools, spawn(type) { const p = pools[type]; let e = p[next[type] % 14]; if (next[type] >= 14) e = p.find(x => !x.group.visible) || e; next[type]++; e.setVisible(true); return e; } };
}

// ============================================================ FLOTTE
function buildFrigate(q = 1) { // 120 m : lame longue percée, voile dorsale, deux rails
  const h = new Hull(), R = rng(311), Q = n => Math.max(2, Math.round(n * q));
  h.body(table([[-62, .4, .4, .4, 0, 0, 0], [-46, 3.2, 2.2, 1.8, 0, 0, 0], [-20, 6.4, 4.4, 3.6, 0, 0, 0], [12, 7.4, 5.4, 4.6, 0, 0, 0], [42, 5.6, 4.8, 4.2, 0, 0, 0], [56, 4.2, 3.6, 3.4, 0, 0, 0]]), -62, 56, { nz: Q(26), na: Q(14), p: .8, q: 1.1, mat: 0, mu: 1, me: 1, et: .7 });
  for (const s of [1, -1]) {
    h.m.makeScale(s, 1, 1); h.blade({ le: [V(5, 0, -34), V(13, .4, -16), V(16.5, .6, 14), V(13, .6, 50)], te: [V(4.5, 0, -26), V(10, .4, -12), V(12.6, .6, 14), V(9, .6, 46)], th: x => 1.2 + 1.8 * x, et: .5, bl: .3, bt: .3, ns: Q(16), nc: 1, mat: 0, me: s > 0 ? 4 : 1, mt: 1 });
    for (const z of [-14, 2, 18, 34]) h.box(V(9, .3, z), 7, 1, 1.6);
    h.blade({ le: [V(12, 0, 22), V(27, -3, 4)], te: [V(12, 0, 42), V(25, -3, 16)], th: () => 1.3, et: .3, ns: Q(6), nc: 1, mat: 0, me: 1 });
    h.tube(V(3.4, 0, 50), V(3.4, 0, 61), 3.0, 2.5, Q(14), { mat: 3, x: .22 }); h.tube(V(3.4, 0, 61.1), V(3.4, 0, 61.2), 2.1, 2.0, Q(12), { mat: 6 }); h.tube(V(26.6, -3, 5), V(26.6, -3, 6), .4, .4, 5, { mat: 7, x: s > 0 ? 1 : 0 });
  }
  h.m.identity(); h.blade({ le: [V(0, 4, 8), V(0, 13, 24), V(0, 19, 42)], te: [V(0, 4, 34), V(0, 12, 40), V(0, 19, 47)], th: s => 2.2 - 1.6 * s, et: .3, up: V(1, 0, 0), ns: Q(8), nc: 1, mat: 0, me: 4 });
  for (let i = 0; i < Q(26); i++) { const z = -34 + R() * 78, x = (R() - .5) * 7; h.box(V(x, 4.0 + R() * .8 - Math.abs(x) * .35, z), 1 + R() * 2.4, .8 + R() * 1.4, 2 + R() * 6, { mat: R() < .5 ? 1 : 0 }); }
  h.box(V(0, 6.2, -2), 3.6, 2.4, 9, { mat: 0 }); return h;
}
function buildCruiser(q = 1) { // 500 m : aiguille double, traversée par une longue faille, voiles en éventail
  const h = new Hull(), R = rng(977);
  h.body(table([[-270, .8, .8, .8, 0, 0, 0], [-215, 8, 6, 5, 0, 0, 0], [-120, 19, 13, 11, 0, 0, 0], [20, 25, 19, 17, 0, 0, 0], [150, 21, 17, 16, 0, 0, 0], [226, 13, 11, 11, 0, 0, 0]]), -270, 226, { nz: 70, na: 26, p: .75, q: 1.15, mat: 0, mu: 1, me: 1, et: 2.6 });
  for (const s of [1, -1]) {
    h.m.makeScale(s, 1, 1);
    h.blade({ le: [V(9, -1, -205), V(34, 0, -110), V(52, 1, 10), V(48, 1, 130), V(28, 0, 222)], te: [V(7, -1, -180), V(25, 0, -100), V(40, 1, 10), V(36, 1, 125), V(18, 0, 205)], th: x => 4 + 9 * Math.sin(x * 2.8), et: 1.4, bl: .3, bt: .3, ns: 44, nc: 3, mat: 0, me: 1, mt: 1 });
    for (let i = 0; i < 15; i++) h.box(V(32, .4, -88 + i * 17), 22, 2.2, 3.4, { mat: 1 });
    h.blade({ le: [V(44, 1, 60), V(88, -10, 10), V(112, -19, -46)], te: [V(42, 1, 135), V(84, -9, 58), V(110, -19, -22)], th: x => 5.4 * (1 - x) + 1, et: .7, ns: 20, nc: 3, mat: 0, me: 1, mt: 4 }); h.blade({ le: [V(42, 1, 142), V(78, -8, 82)], te: [V(40, 1, 176), V(74, -8, 104)], th: x => 4 * (1 - x) + 1, et: .7, ns: 12, nc: 2, mat: 1, me: 1 });
    for (const [x, y, r] of [[10, 0, 8.4], [31, 0, 5.4]]) { h.rev([[r * .9, 190], [r, 215], [r * .92, 240], [r * .8, 238]], x, y, 24, { hard: 1, mat: 3, x: .25 }); h.tube(V(x, y, 236), V(x, y, 236.5), r * .78, r * .76, 20, { mat: 6 }); }
    h.tube(V(111, -19, -40), V(111, -19, -37), 1, 1, 6, { mat: 7, x: s > 0 ? 1 : 0 });
  }
  h.m.identity();
  for (const [x, a] of [[0, 1], [-9, .66], [9, .52]]) h.blade({ le: [V(x, 14, 60), V(x * 1.6, 14 + 34 * a, 104), V(x * 2.2, 14 + 58 * a, 178)], te: [V(x, 14, 150), V(x * 1.6, 14 + 32 * a, 162), V(x * 2.2, 14 + 58 * a, 192)], th: s => 5 - 3.8 * s, et: .8, up: V(1, 0, 0), ns: 16, nc: 3, mat: 0, me: x ? 1 : 4 });
  h.box(V(0, 23, -6), 13, 8, 34, { mat: 0 }); h.box(V(0, 28.5, -2), 8, 4, 16, { mat: 1 }); h.tube(V(2, 30, 2), V(2, 47, 5), .6, .2, 6); h.tube(V(-2, 30, 6), V(-2, 41, 8), .5, .2, 6);
  const S = []; const tb = table([[-270, .8, .8], [-215, 8, 6], [-120, 19, 13], [20, 25, 19], [150, 21, 17], [226, 13, 11]]);
  for (let i = 0; i < 230; i++) { const z = -190 + R() * 390, t = tb(z, S), a = (R() - .5) * 2.2, x = Math.sin(a) * t[0] * .7, sd = R() < .72 ? 1 : -1; const y = sd * t[1] * (.93 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / t[0], 1.33)), .575) + .06); h.box(V(x, y, z), 1.5 + R() * 5, 1 + R() * 2.6, 3 + R() * 13, { mat: R() < .55 ? 1 : 0 }); }
  return h;
}
function buildEscort() { // même famille que la vedette, ~1500 triangles
  const h = new Hull(); h.body(FUSE, -4.75, 3.95, { p: PX, q: QY, nz: 9, na: 8, mu: 2, me: 1, et: .035, caps: false });
  h.body(table([[-2.5, .02, .0, 0, .27, 0, 0], [-1.3, .24, .32, 0, .38, 0, 0], [.6, .04, .02, 0, .5, 0, 0]]), -2.5, .6, { nz: 5, na: 6, mat: 2, mu: 2, me: 2, et: .01, caps: false });
  h.blade({ le: [V(-.10, -.10, -4.15), V(-.98, -.02, -1.7), V(-1.34, .05, 1.0)], te: [V(-.05, -.09, -3.75), V(-.74, 0, -1.6), V(-.98, .06, 1.0)], th: () => .14, ns: 6, nc: 1, mat: 0, me: 4 });
  for (const s of [1, -1]) {
    h.m.makeScale(s, 1, 1); h.body(table([[-.4, .40, .17, .15, 0, 1.02, .03], [1.2, .58, .32, .30, 0, 1, .03], [2.9, .60, .43, .42, 0, .98, .02], [3.35, .38, .36, .36, 0, .98, .02]]), -.4, 3.35, { nz: 5, na: 7, p: PX, q: QY, mat: 0, mu: 2, me: 3, caps: false });
    h.tube(V(.98, .02, 3.1), V(.98, .02, 3.12), .34, .34, 10, { mat: 6 }); h.tube(V(1, .04, 0), V(1, .04, .02), .3, .3, 6, { mat: 2 });
    h.blade({ le: wline(0, 0, 1), te: wline(k => .50 + .5 * smooth(.55, 1, k), 0, 1), th: x => .19 * (1 - x) + .035, ns: 7, nc: 1, mat: 0, me: 1 }); h.blade({ le: wline(.60, 0, .7), te: wline(1, 0, .6), th: x => .12 * (1 - x) + .03, ns: 5, nc: 1, mat: s > 0 ? 0 : 4, me: 1 });
    h.tube(V(2.62, .06, .6), V(2.62, .06, -2), .07, .03, 6); h.tube(V(4.98, -.33, -2.5), V(4.98, -.33, -2.3), .05, .05, 4, { mat: 7, x: s > 0 ? 1 : 0 });
  }
  h.m.identity(); h.blade({ le: [V(.02, .42, .95), V(.02, 1.92, 3.05)], te: [V(.02, .42, 2.9), V(.02, 1.90, 3.34)], th: () => .07, up: V(1, 0, 0), ns: 3, nc: 1, mat: 0, me: 4 }); return h;
}
const quad = (h, a, b, c, d, out, o) => h.patch((u, v, p) => { p.copy(a).lerp(b, u).lerp(V(0, 0, 0).copy(d).lerp(c, u), v); }, 1, 1, { out, mat: 0, ...o });
function farEscort() { // 56 triangles
  const h = new Hull(), O = { z: undefined };
  h.part(); const ring = (cx, cy, z, w, t, nz, o) => h.patch((u, v, p) => { const a = u * Math.PI * 2, k = v * (z.length - 1), i = Math.min(z.length - 2, k | 0), f = k - i, m = (A) => A[i] * (1 - f) + A[i + 1] * f; p.set(cx + Math.cos(a) * m(w), cy + Math.sin(a) * m(t), m(z)); }, 4, nz, { radial: { x: cx, y: cy, z: undefined }, ...o });
  ring(0, .05, [-4.7, -.2, 3.9], [.02, .56, .15], [.02, .5, .03], 2, {});
  for (const s of [1, -1]) {
    ring(s, .02, [-.4, 3.3], [.4, .58], [.17, .44], 1, {}); quad(h, V(s - .36, -.34, 3.3), V(s + .36, -.34, 3.3), V(s + .36, .38, 3.3), V(s - .36, .38, 3.3), V(0, 0, 1), { mat: 6 });
    for (const e of [1, -1]) { const y = e * .05; quad(h, V(s * 1.2, .06 + y, .6), V(s * 3.45, .16 + y, -.8), V(s * 3.45, .12 + y, .5), V(s * 1.2, .06 + y, 2.9), V(0, e, 0)); quad(h, V(s * 3.45, .16 + y, -.8), V(s * 5, -.34, -2.55), V(s * 4.95, -.34, -2.0), V(s * 3.45, .12 + y, .5), V(0, e, 0), { mat: s < 0 ? 4 : 0 }); }
  }
  for (const e of [1, -1]) quad(h, V(e * .04, .42, .95), V(e * .02, 1.92, 3.05), V(e * .02, 1.9, 3.34), V(e * .04, .3, 2.9), V(e, 0, 0));
  return h;
}
function farFrigate() { // ~200 triangles
  const h = new Hull(); h.body(table([[-62, .4, .4, .4, 0, 0, 0], [-20, 6.4, 4.4, 3.6, 0, 0, 0], [12, 7.4, 5.4, 4.6, 0, 0, 0], [58, 4.2, 3.6, 3.4, 0, 0, 0]]), -62, 58, { nz: 5, na: 5, p: .8, q: 1.1, mat: 0, mu: 1, me: 1, et: .7, caps: false });
  for (const s of [1, -1]) for (const e of [1, -1]) {
    const y = e * .9, up = V(0, e, 0); quad(h, V(s * 5, y, -34), V(s * 16.5, y, 0), V(s * 12, y, 2), V(s * 4.5, y, -26), up); quad(h, V(s * 16.5, y, 0), V(s * 13, y, 50), V(s * 9, y, 46), V(s * 12, y, 2), up); quad(h, V(s * 12, y * .6, 22), V(s * 27, -3, 4), V(s * 25, -3, 16), V(s * 12, y * .6, 42), up);
    if (e > 0) { quad(h, V(s * .8, 4, 8), V(s * .3, 19, 42), V(s * .3, 19, 47), V(s * .8, 4, 38), V(s, 0, 0)); quad(h, V(s * 3.4 - 2.5, -2.5, 60), V(s * 3.4 + 2.5, -2.5, 60), V(s * 3.4 + 2.5, 2.5, 60), V(s * 3.4 - 2.5, 2.5, 60), V(0, 0, 1), { mat: 6 }); }
  }
  return h;
}
export function createFleet({ scene, count = 420 } = {}) {
  const object = new THREE.Group(); object.name = 'flotte'; const R = rng(20261), nC = 4, nF = Math.max(1, Math.round(count * .17)), nH = Math.max(1, count - nC - nF);
  const uK = { value: 0 }, uDrift = { value: 0 }, uTm = { value: 0 }; const fig = buildEscort().bakeAO(.2, 4, 1);
  const defs = [[fig, nH, 1, 9], [buildFrigate(.75).bakeAO(2, 5, 1), nF, 6, 95], [buildCruiser(1).bakeAO(4.5, 6, 1.1), nC, 9, 330]];
  const D = new THREE.Object3D(), all = [], cr = [[-760, 560, -2250, .10], [980, 380, -1500, -.12], [-1150, 640, -4650, -.30], [1500, 980, -5150, .16]];
  const free = (x, y, z, r) => Math.hypot(x, y - 250) > 60 + r && Math.hypot(x, z) > (y > -750 && y < 950 ? 470 + r : 0);
  const far = [farEscort(), farFrigate(), null], maxNear = [38, 12, nC], meshes = [], tris = [];
  defs.forEach(([h, n, pan, rad], m) => {
    const items = []; let lead = null;
    for (let i = 0; i < n; i++) {
      let x, y, z, ry, k = 0, sc = 1;
      if (m === 2) { [x, y, z, ry] = cr[i]; sc = [1, 1.08, .9, 1][i]; }
      else do {
        if (m === 0 && i % 5 && lead) { const s = i % 5, w = s & 1 ? 1 : -1, e = (s + 1) >> 1; x = lead[0] + w * e * 24 + (R() - .5) * 6; y = lead[1] + e * 5 + (R() - .5) * 5; z = lead[2] + e * 20 + (R() - .5) * 6; ry = lead[3]; }
        else { const near = R() < (m ? .3 : .55), nx = m ? 1500 : 560, ny = m ? 700 : 280; x = near ? (R() - .5) * nx : (R() - .5) * 5000 * Math.sqrt(R()); y = near ? 250 + (R() - .5) * ny : -200 + R() * 1500 * (.35 + .65 * R()); z = near ? -3900 + R() * 1500 : -4200 + R() * 4800; if (R() < .46) { const q = 180 + 2300 * R() * (.3 + .7 * R()) + m * 330, sp = .92; x = (R() - .5) * 2 * q * sp + 60; y = 250 + (R() - .42) * 1.15 * q * sp; z = -3280 - q; } ry = (R() - .5) * .22; }
      } while (!free(x, y, z, rad) && (lead = null, ++k < 60));
      if (m === 0 && i % 5 === 0) lead = [x, y, z, ry];
      D.position.set(x, y, z); D.rotation.set((R() - .5) * .05, ry, (R() - .5) * (m === 0 ? .3 : .06)); D.scale.setScalar(sc * (m === 1 ? .85 + R() * .4 : 1)); D.updateMatrix();
      const wave = Math.floor(R() * 5) / 5, dl = m === 2 ? .40 + .06 * i : m === 1 ? .16 + .42 * (wave * .8 + R() * .2) : .60 * (wave * .72 + R() * .28), du = m === 2 ? .34 : m === 1 ? .32 : .29;
      const sd = R(), e = D.matrix.elements, bk = m === 0 ? 3.4 : m === 1 ? 62 : 238, S = D.scale.x; items.push({ M: D.matrix.clone(), F: [dl, sd, du, m === 0 ? 14 : 8], d: Math.hypot(x, y - 250, z + 3280) }); all.push([e[8] * bk + x, e[9] * bk + y, e[10] * bk + z, dl, sd, du, m === 0 ? 14 : 8, m, e[8] / S, e[9] / S, e[10] / S]);
    }
    // niveaux de détail figés : la caméra finale reste près de (0, 250, -3300)
    items.sort((a, b) => a.d - b.d); const mat = hullMaterial('FLEET', { uK, uDrift, uTm }, pan), nn = Math.min(maxNear[m], n);
    for (const [g, list] of [[h.geometry(), items.slice(0, nn)], [far[m] && far[m].geometry(), items.slice(nn)]]) {
      if (!g || !list.length) continue; const aF = new Float32Array(list.length * 4), mesh = new THREE.InstancedMesh(g, mat, list.length); list.forEach((o, i) => { mesh.setMatrixAt(i, o.M); aF.set(o.F, i * 4); });
      g.setAttribute('aF', new THREE.InstancedBufferAttribute(aF, 4)); mesh.frustumCulled = false; object.add(mesh); meshes.push(mesh); tris.push(g.index.count / 3 * list.length);
    }
  });
  // traits de lumière, éclat de freinage, lueur des réacteurs : un seul maillage instancié
  // renforts lointains : traits puis simples feux, sans coque (la pluie reste dense côté ville)
  for (let i = 0; i < 280; i++) { const z = -1500 + R() * 3600, q = z + 3300; all.push([(R() - .5) * 1.7 * q, 250 + (R() - .30) * .85 * q, z, .62 * (Math.floor(R() * 6) / 6 * .8 + R() * .2), R(), .30, 10, 0, 0, 0, 1]); }
  const n = all.length, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0, -1, -1, 1, 1, -1, 1, -1, 1, 1, 1, 1, 1], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6]); g.instanceCount = n;
  const a1 = new Float32Array(n * 4), a2 = new Float32Array(n * 4), a3 = new Float32Array(n * 3); all.forEach((a, i) => { a1.set([a[0], a[1], a[2], a[7]], i * 4); a2.set([a[3], a[4], a[5], a[6]], i * 4); a3.set([a[8], a[9], a[10]], i * 3); }); g.setAttribute('aP', new THREE.InstancedBufferAttribute(a1, 4)); g.setAttribute('aF', new THREE.InstancedBufferAttribute(a2, 4)); g.setAttribute('aH', new THREE.InstancedBufferAttribute(a3, 3));
  const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uK, uDrift, uTm, uRes: { value: 1080 } }, vertexShader: /* glsl */`attribute vec4 aP; attribute vec4 aF; attribute vec3 aH; uniform float uK,uDrift,uTm,uRes; varying vec2 q; varying vec3 col; varying float kind;
    vec3 off(float p){ float r=1.-clamp(p,0.,1.); vec3 d=normalize(vec3(.12+.3*(aF.y-.5),1.,fract(aF.y*13.3)<.55?.95:-.62)); return d*(9500.*r*r*r)+vec3(sin(aF.y*40.),0.,cos(aF.y*23.))*260.*r*r-normalize(aH)*uDrift*aF.w; }
    void main(){ float p=(uK-aF.x)/aF.z; vec3 A=aP.xyz+off(p); kind=position.z; float big=aP.w<.5?1.:aP.w<1.5?2.:4.; vec3 tint=aF.y<.45?vec3(1.,.97,.92):aF.y<.75?vec3(1.,.74,.38):vec3(.52,.75,1.);
      float on=step(0.,p); vec4 mA=viewMatrix*vec4(A,1.); float px=max(-mA.z,1.)*1.2/uRes;
      if(kind<.5){ vec3 B=aP.xyz+off(max(p-.085-.05*aF.y,-.05)); vec4 mB=viewMatrix*vec4(B,1.); vec4 m=mix(mA,mB,position.y); vec2 d=mB.xy*mA.z-mA.xy*mB.z; if(mB.z>-1.){ m=mix(mA,mB,position.y*clamp((mA.z+1.)/(mA.z-mB.z),0.,1.)); } vec3 nn=normalize(cross(normalize(mB.xyz-mA.xyz+1e-4),normalize(mA.xyz+vec3(0.,0.,1e-3)))); float w=max(px*(1.0+.5*big),big*.7); w=min(w,px*7.); m.xyz+=nn*position.x*w; gl_Position=projectionMatrix*m; q=vec2(position.x,position.y); float f=on*(1.-smoothstep(.62,.95,p)); col=tint*f*(2.6+1.8*big)*(.55+.9*fract(aF.y*7.7)); if(f<=0.||mA.z>-1.) gl_Position=vec4(2.,2.,2.,1.); }
      else { float fl=smoothstep(.46,.60,p)*(1.-smoothstep(.62,.95,p)); float eng=smoothstep(.6,.8,p); float s=big*(aP.w<.5?2.2:aP.w<1.5?4.6:9.)*eng*(.9+.1*sin(uTm*9.+aF.y*50.))+fl*big*13.; s=max(min(s,px*(aP.w<.5?34.:60.)),px*(2.9+6.*fl)*on); float back=smoothstep(-.35,.5,dot(normalize((viewMatrix*vec4(aH,0.)).xyz),normalize(-mA.xyz))); vec3 m=mA.xyz+normalize(-mA.xyz)*big*9.; m.xy+=position.xy*s; gl_Position=projectionMatrix*vec4(m,1.); q=position.xy; col=mix(tint,vec3(.5,.74,1.),eng)*(fl*7.+eng*(1.-fl)*mix(.75,2.7,back)*(aP.w<.5?.8:1.)); if(on*(fl+eng)<=0.) gl_Position=vec4(2.,2.,2.,1.); } }`,
    fragmentShader: /* glsl */`varying vec2 q; varying vec3 col; varying float kind; void main(){ float a; if(kind<.5){ a=(1.-q.x*q.x); a*=a*pow(1.-q.y,1.7)*smoothstep(-.02,.02,q.y+.02); } else { float r=length(q); if(r>1.) discard; a=exp(-r*r*16.)+.16*exp(-r*r*3.5)*(1.-r)+.5*exp(-abs(q.y)*38.)*pow(1.-abs(q.x),3.)*step(4.,max(col.r,col.b)); } gl_FragColor=vec4(col*a,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const st = new THREE.Mesh(g, sm); st.frustumCulled = false; st.renderOrder = 3; object.add(st); if (scene) scene.add(object);
  const api = { object, uniforms: sm.uniforms, triangles: tris, update(dt, t, k) { uK.value = k; uTm.value = t; if (k <= 0) uDrift.value = 0; else uDrift.value += dt * smooth(.3, 1, k); const v = k > 0; for (const c of object.children) c.visible = v; } };
  api.update(0, 0, 0); return api;
}
