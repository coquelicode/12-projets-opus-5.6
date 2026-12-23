// Merged-geometry builder for the uber material. Local frame: u (right), v (up), d (out of the wall).
import * as THREE from 'three'; import { K, uberMaterial, swayDepth } from './mat.js';
const sq = x => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, x)) * 255)));
class Buf { // growable typed arrays
  constructor() { this.cap = 4096; this.n = 0; this.P = new Float32Array(this.cap * 3); this.N = new Int8Array(this.cap * 4); this.C = new Uint8Array(this.cap * 4); this.U = new Float32Array(this.cap * 2); this.K = new Uint8Array(this.cap * 4); this.S = new Uint8Array(this.cap * 4); this.I = []; }
  grow() { const c = this.cap * 2; for (const k of ['P', 'N', 'C', 'U', 'K', 'S']) { const a = this[k], b = new a.constructor(a.length * 2); b.set(a); this[k] = b; } this.cap = c; }
}
export class Builder {
  constructor() { this.b = new Buf(); this.frame([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]); }
  frame(o, r, u, n) { this.o = o; this.r = r; this.u = u; this.nn = n || [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]]; return this; }
  // vertical frame from origin and yaw (0 => faces +Z, u = +X)
  yaw(x, y, z, a) { const c = Math.cos(a), s = Math.sin(a); return this.frame([x, y, z], [c, 0, -s], [0, 1, 0], [s, 0, c]); }
  w(u, v, d) { const { o, r, u: U, nn } = this; return [o[0] + r[0] * u + U[0] * v + nn[0] * d, o[1] + r[1] * u + U[1] * v + nn[1] * d, o[2] + r[2] * u + U[2] * v + nn[2] * d]; }
  vert(p, n, uv, m) {
    const b = this.b; if (b.n >= b.cap) b.grow(); const i = b.n++; b.P[i * 3] = p[0]; b.P[i * 3 + 1] = p[1]; b.P[i * 3 + 2] = p[2]; b.N[i * 4] = n[0] * 127; b.N[i * 4 + 1] = n[1] * 127; b.N[i * 4 + 2] = n[2] * 127;
    const c = m.c; b.C[i * 4] = sq(c[0]); b.C[i * 4 + 1] = sq(c[1]); b.C[i * 4 + 2] = sq(c[2]); b.U[i * 2] = uv[0]; b.U[i * 2 + 1] = uv[1];
    b.K[i * 4] = m.k; b.K[i * 4 + 1] = (m.s ?? 0) * 255; b.K[i * 4 + 2] = Math.min(255, (m.bay ?? 0) * 20); b.K[i * 4 + 3] = Math.min(255, (m.fh ?? 0) * 40);
    b.S[i * 4] = Math.min(255, (m.w ?? 0) * 4); b.S[i * 4 + 1] = Math.min(255, (m.h ?? 0) * 5); b.S[i * 4 + 3] = (m.sway ?? 0) * 100; return i;
  }
  // world-space polygon (convex, ccw seen from outside). uvs optional: planar from first edge
  poly(pts, m, uvs, nrm) {
    const a = pts[0], e = pts[1].map((v, i) => v - a[i]); let n = nrm; if (!n) { let j = 2; do { const f = pts[j].map((v, i) => v - a[i]); n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; j++; } while (Math.hypot(...n) < 1e-9 && j < pts.length); const l = Math.hypot(...n) || 1; n = n.map(v => v / l); }
    if (!uvs) { const l = Math.hypot(...e) || 1, t = e.map(v => v / l), b = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]]; uvs = pts.map(p => { const q = p.map((v, i) => v - a[i]); return [q[0] * t[0] + q[1] * t[1] + q[2] * t[2], q[0] * b[0] + q[1] * b[1] + q[2] * b[2]]; }); }
    const i0 = pts.map((p, i) => this.vert(p, Array.isArray(n[0]) ? n[i] : n, uvs[i], m)); for (let i = 2; i < pts.length; i++) this.b.I.push(i0[0], i0[i - 1], i0[i]);
  }
  // local quad given by 4 [u,v,d], ccw from outside
  quad(a, b, c, d, m, uvs) { this.poly([this.w(...a), this.w(...b), this.w(...c), this.w(...d)], m, uvs); }
  // rectangle in the wall plane at depth d, uv = (u,v) metres
  rect(u0, v0, u1, v1, d, m) { if (u1 - u0 < 1e-4 || v1 - v0 < 1e-4) return; this.quad([u0, v0, d], [u1, v0, d], [u1, v1, d], [u0, v1, d], m, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); }
  // box in local frame. skip: string of faces to omit among f(ront) b(ack) l r t(op) d(own)
  box(u0, v0, d0, u1, v1, d1, m, skip = '') {
    const U = u1 - u0, V = v1 - v0, D = d1 - d0; const h = !skip.includes.call(skip, 'x'); const wood = (m.k === K.WOOD || m.k === K.PAINT) && U > V; // grain along the long side
    const s = (a, b) => wood ? [b, a] : [a, b]; const q = (a, b, c, d, w, hh, sw) => this.quad(a, b, c, d, m, sw ? [s(0, 0), s(w, 0), s(w, hh), s(0, hh)] : [[0, 0], [w, 0], [w, hh], [0, hh]]);
    if (!skip.includes('f')) q([u0, v0, d1], [u1, v0, d1], [u1, v1, d1], [u0, v1, d1], U, V, 1);
    if (!skip.includes('b')) q([u1, v0, d0], [u0, v0, d0], [u0, v1, d0], [u1, v1, d0], U, V, 1);
    if (!skip.includes('l')) q([u0, v0, d0], [u0, v0, d1], [u0, v1, d1], [u0, v1, d0], D, V);
    if (!skip.includes('r')) q([u1, v0, d1], [u1, v0, d0], [u1, v1, d0], [u1, v1, d1], D, V);
    if (!skip.includes('t')) q([u0, v1, d1], [u1, v1, d1], [u1, v1, d0], [u0, v1, d0], U, D, 1);
    if (!skip.includes('d')) q([u0, v0, d0], [u1, v0, d0], [u1, v0, d1], [u0, v0, d1], U, D, 1);
  }
  // beam between two world points with rectangular section
  beam(a, b, w, h, m, upHint = [0, 1, 0]) {
    const sv = [this.o, this.r, this.u, this.nn]; const t = b.map((v, i) => v - a[i]), L = Math.hypot(...t), T = t.map(v => v / L); let r = [upHint[1] * T[2] - upHint[2] * T[1], upHint[2] * T[0] - upHint[0] * T[2], upHint[0] * T[1] - upHint[1] * T[0]]; let l = Math.hypot(...r); if (l < 1e-3) { r = [1, 0, 0]; l = 1; } r = r.map(v => v / l);
    this.frame(a, r, T); this.box(-w / 2, 0, -h / 2, w / 2, L, h / 2, m); [this.o, this.r, this.u, this.nn] = sv;
  }
  // surface of revolution around local v axis at (u,d). prof = [[r,v]...]
  lathe(u, d, prof, seg, m, a0 = 0, a1 = Math.PI * 2) {
    const wn = n => { const { r, u: U, nn } = this; return [r[0] * n[0] + U[0] * n[1] + nn[0] * n[2], r[1] * n[0] + U[1] * n[1] + nn[1] * n[2], r[2] * n[0] + U[2] * n[1] + nn[2] * n[2]]; }; let arc = 0;
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; const l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l; const R = Math.max(r0, r1);
      for (let j = 0; j < seg; j++) { const a = a0 + (a1 - a0) * j / seg, b = a0 + (a1 - a0) * (j + 1) / seg, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
        const P = [[r0, y0, a, ca, sa], [r1, y1, a, ca, sa], [r1, y1, b, cb, sb], [r0, y0, b, cb, sb]]; this.poly(P.map(([r, y, , c, s]) => this.w(u + r * c, y, d + r * s)), m, [[a * R, arc], [a * R, arc + l], [b * R, arc + l], [b * R, arc]], P.map(([, , , c, s]) => wn([nr * c, ny, nr * s]))); }
      arc += l;
    }
  }
  mesh(ds = false) {
    const b = this.b, g = new THREE.BufferGeometry(), n = b.n, A = (nm, a, s, norm) => g.setAttribute(nm, new THREE.BufferAttribute(a.slice(0, n * s), s, norm));
    A('position', b.P, 3); A('normal', b.N, 4, true); A('aC', b.C, 4, true); A('aUv', b.U, 2); A('aK', b.K, 4, true); A('aS', b.S, 4, true); g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(b.I, 1) : new THREE.Uint16BufferAttribute(b.I, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    const o = new THREE.Mesh(g, uberMaterial(ds)); if (ds) o.customDepthMaterial = swayDepth(); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; return o;
  }
  get tris() { return this.b.I.length / 3; }
}
