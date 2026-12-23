// Small geometry kit. Everything is authored in wall space (s along the wall, y up, d outward) then mapped to the world.
import * as THREE from 'three';
import { rng } from '../lib/noise.js';
const ih = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
export function vn(x, y, z = 0) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let a = x - X, b = y - Y, c = z - Z; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
  const l = (p, q, t) => p + (q - p) * t; const f = k => l(l(ih(X, Y, Z + k), ih(X + 1, Y, Z + k), a), l(ih(X, Y + 1, Z + k), ih(X + 1, Y + 1, Z + k), a), b); return l(f(0), f(1), c); }
export const fbm = (x, y, z = 0, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.3; z = z * 2.03 + 5.7; a *= .5; } return s; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// --- mappers
export const flat = (ox, oz, tx, tz, nx, nz) => { const f = (s, y, d) => [ox + tx * s + nx * d, y, oz + tz * s + nz * d]; f.n = () => [nx, 0, nz]; return f; };
export const cyl = (cx, cz, side, rad, sR) => { const f = (s, y, d) => { const a = s / sR, r = rad(y) + d; return [cx + side * r * Math.cos(a), y, cz + r * Math.sin(a)]; }; f.n = s => { const a = s / sR; return [side * Math.cos(a), 0, Math.sin(a)]; }; return f; };
export const world = (() => { const f = (s, y, d) => [s, y, d]; f.n = () => [0, 0, 1]; return f; })();

export class Geo {
  constructor() { this.p = []; this.n = []; this.m = []; this.i = []; }
  get count() { return this.p.length / 3; }
  v(p, n, m) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.m.push(m[0], m[1], m[2], m[3]); return this.p.length / 3 - 1; }
  tri(a, b, c) { const P = this.p, N = this.n, g = k => [P[3 * k], P[3 * k + 1], P[3 * k + 2]]; const A = g(a), f = cross(sub(g(b), A), sub(g(c), A));
    const s = f[0] * (N[3 * a] + N[3 * b] + N[3 * c]) + f[1] * (N[3 * a + 1] + N[3 * b + 1] + N[3 * c + 1]) + f[2] * (N[3 * a + 2] + N[3 * b + 2] + N[3 * c + 2]);
    if (s >= 0) this.i.push(a, b, c); else this.i.push(a, c, b); }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  // grid of (nu+1)x(nv+1) vertices; f(i,j)->{p,m,n?}; dir = expected outward direction (p)->[x,y,z] when n is omitted; skip(i,j) removes a cell
  grid(nu, nv, f, dir, skip) {
    const V = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) V.push(f(i, j)); const W = nu + 1, at = (i, j) => V[j * W + i];
    if (dir) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = sub(at(Math.min(nu, i + 1), j).p, at(Math.max(0, i - 1), j).p), b = sub(at(i, Math.min(nv, j + 1)).p, at(i, Math.max(0, j - 1)).p); let n = norm(cross(a, b)); const o = at(i, j); const D = dir(o.p); if (dot(n, n) < .5) n = norm(D); if (dot(n, D) < 0) n = [-n[0], -n[1], -n[2]]; o.n = n; }
    const b0 = this.count; for (const o of V) this.v(o.p, o.n, o.m);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (skip && skip(i, j)) continue; const a = b0 + j * W + i; this.quad(a, a + 1, a + W + 1, a + W); }
  }
  // Chipped, rounded, slightly rough stone (or board). b = [s0,s1,y0,y1,d0,d1]
  block(map, b, o = {}) {
    const { seed = 1, r = .018, chips = 2, chipMax = .09, rough = .006, seg = 2, ao = 1, m, warp } = o, rnd = rng(Math.floor(seed * 7919) + 13);
    const Ls = [b[1] - b[0], b[3] - b[2], b[5] - b[4]], rr = Math.min(r, Ls[0] * .3, Ls[1] * .3, Ls[2] * .3);
    const ticks = l => seg === 0 ? [0, l] : seg === .5 ? [0, l * .5, l] : seg === 1 ? [0, rr, l - rr, l] : l > .45 ? [0, rr, rr + .05, l * .33, l * .67, l - rr - .05, l - rr, l] : l > .2 ? [0, rr, rr + .04, l - rr - .04, l - rr, l] : [0, rr, l / 2, l - rr, l];
    const T = Ls.map(ticks), planes = [];
    for (let k = 0; k < chips; k++) { const c = [0, 1, 2].map(a => rnd() < .5 ? 0 : 1), e = rnd() < .45 ? Math.floor(rnd() * 3) : -1; // e: axis ignored -> edge chip
      const n = norm(c.map((q, a) => (q ? 1 : -1) * (a === e ? .12 * Math.min(1, .35 / Ls[a]) : (.35 + rnd()) * Math.min(1, .9 / Ls[a])))); const dep = chipMax * (.25 + .75 * rnd() * rnd()), pt = c.map((q, a) => a === e ? rnd() * Ls[a] : q * Ls[a]); planes.push([n, dot(n, pt) - dep]); }
    const sd = seed * 13.7, cen = map(b[0] + Ls[0] / 2, b[2] + Ls[1] / 2, b[4] + Ls[2] / 2);
    const pt = v => { if (seg >= 1) { const q = v.map((x, a) => Math.min(Ls[a] - rr, Math.max(rr, x))), e = sub(v, q), l = Math.hypot(...e); if (l > 1e-6) v = q.map((x, a) => x + e[a] / l * rr); }
      for (const [n, w] of planes) { const d = dot(n, v) - w; if (d > 0) v = v.map((x, a) => x - n[a] * d); }
      if (rough) { const k = 7; v = v.map((x, a) => x + (vn(v[0] * k + sd + a * 31, v[1] * k + a * 17, v[2] * k + sd) - .5) * 2 * rough); } if (warp) v = warp(v, Ls); return v; };
    for (let ax = 0; ax < 3; ax++) for (const side of [0, 1]) { if (o.skip && o.skip.includes(ax * 2 + side)) continue; const A = (ax + 1) % 3, B = (ax + 2) % 3;
      const uu = T[A], vv = T[B]; this.grid(uu.length - 1, vv.length - 1, (i, j) => { let v = [0, 0, 0]; v[ax] = side * Ls[ax]; v[A] = uu[i]; v[B] = vv[j]; v = pt(v); const s = b[0] + v[0], y = b[2] + v[1], d = b[4] + v[2]; const mm = m ? m(s, y, d, ax) : [s, y]; return { p: map(s, y, d), m: [mm[0], mm[1], seed, ao] }; }, p => sub(p, cen).map((x, q) => x + 0));
      // re-orient normals with the true face direction (centre direction is ambiguous on long blocks)
      const f0 = [0, 0, 0]; f0[ax] = side * Ls[ax]; f0[A] = Ls[A] / 2; f0[B] = Ls[B] / 2; const f1 = f0.slice(); f1[ax] = Ls[ax] / 2; const g = q => map(b[0] + q[0], b[2] + q[1], b[4] + q[2]); const D = sub(g(f0), g(f1));
      const nV = uu.length * vv.length, start = this.count - nV; for (let k = start; k < this.count; k++) { const n = [this.n[3 * k], this.n[3 * k + 1], this.n[3 * k + 2]]; if (dot(n, D) < -1e-4) { this.n[3 * k] *= -1; this.n[3 * k + 1] *= -1; this.n[3 * k + 2] *= -1; } }
      const nI = (uu.length - 1) * (vv.length - 1) * 6; for (let k = this.i.length - nI; k < this.i.length; k += 3) { const [a, q, c] = [this.i[k], this.i[k + 1], this.i[k + 2]]; const P = this.p, gg = z => [P[3 * z], P[3 * z + 1], P[3 * z + 2]]; const f = cross(sub(gg(q), gg(a)), sub(gg(c), gg(a))); if (dot(f, D) < 0) { this.i[k + 1] = c; this.i[k + 2] = q; } }
    }
  }
  // extrude polygon pts [[u,v]..] with holes [{pts,depth}] between w0 and w1 (w1 = front). to(u,v,w)->world
  extrude(to, pts, w0, w1, { holes = [], back = true, rim = true, seed = 1, ao = 1, m, front = true } = {}) {
    const mk = m || ((u, v, w, e) => e == null ? [u, v] : e ? [u + w, v] : [u, v + w]);
    const V2 = a => a.map(q => new THREE.Vector2(q[0], q[1])); const area = THREE.ShapeUtils.area(V2(pts)); if (area < 0) pts = pts.slice().reverse();
    const cap = (P, H, w, dirW, a = ao) => { const all = [P, ...H].flat(), T = THREE.ShapeUtils.triangulateShape(V2(P), H.map(V2)); const c = all[0], n = norm(sub(to(c[0], c[1], w + dirW * .1), to(c[0], c[1], w))); const b = this.count; for (const q of all) { const nn = norm(sub(to(q[0], q[1], w + dirW * .1), to(q[0], q[1], w))); const mm = mk(q[0], q[1], w); this.v(to(q[0], q[1], w), nn, [mm[0], mm[1], seed, a]); } for (const t of T) this.tri(b + t[0], b + t[1], b + t[2]); };
    const ring = (P, wa, wb, sgn, a = ao, a2 = a) => { for (let k = 0; k < P.length; k++) { const A = P[k], B = P[(k + 1) % P.length], du = B[0] - A[0], dv = B[1] - A[1], l = Math.hypot(du, dv); if (l < 1e-6) continue; const nu = sgn * dv / l, nv = -sgn * du / l; const base = to(A[0], A[1], wb), n = norm(sub(to(A[0] + nu * .1, A[1] + nv * .1, wb), base)); const vert = Math.abs(dv) > Math.abs(du) ? 1 : 0; const q = [[A, wb], [B, wb], [B, wa], [A, wa]].map(([c, w]) => { const mm = mk(c[0], c[1], w, vert); return this.v(to(c[0], c[1], w), n, [mm[0], mm[1], seed, w === wa ? a2 : a]); }); this.quad(...q); } };
    const H = holes.map(h => THREE.ShapeUtils.area(V2(h.pts)) > 0 ? h.pts.slice().reverse() : h.pts);
    if (front) cap(pts, H, w1, 1); if (back) cap(pts, H, w0, -1); if (rim) ring(pts, w0, w1, 1);
    holes.forEach((h, k) => { const d = h.depth ?? (w1 - w0); ring(H[k], w1 - d, w1, 1, h.ao ?? .6, h.ao2 ?? .15); if (h.floor) cap(h.pts, [], w1 - d, 1, .05); });
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(this.m, 4)); g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
export const archPts = (hw, spring, n = 20, y0 = 0) => { const p = [[-hw, y0], [hw, y0]]; for (let k = 0; k <= n; k++) { const a = Math.PI * k / n; p.push([hw * Math.cos(a), spring + hw * Math.sin(a)]); } return p; };
export const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
