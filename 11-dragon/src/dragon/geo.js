// Constructeur de maillage skinné : sommets (pos, normale, tangente vers l'arrière, uv d'écailles, matière A/B, 4 os).
import { THREE } from '../core.js';
export const V = {
  add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2]), cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  tang: (d, n) => { const k = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; return V.norm([d[0] - n[0] * k, d[1] - n[1] * k, d[2] - n[2] * k]); },
};
export class Builder {
  constructor(nv, ni) { this.n = 0; this.k = 0; this.p = new Float32Array(nv * 3); this.no = new Float32Array(nv * 3); this.t = new Float32Array(nv * 3); this.uv = new Float32Array(nv * 2); this.A = new Uint8Array(nv * 4); this.B = new Uint8Array(nv * 4); this.si = new Uint8Array(nv * 4); this.sw = new Uint8Array(nv * 4); this.idx = new Uint32Array(ni); }
  // A = (ton 0 sombre..1 pâle, plaques ventrales, ao, braise)   B = (force du motif d'écailles, corne, chair, usure du bord)
  v(p, n, t, u, v, A, B, sk) { const i = this.n++, a = i * 3, b = i * 4; this.p[a] = p[0]; this.p[a + 1] = p[1]; this.p[a + 2] = p[2]; this.no[a] = n[0]; this.no[a + 1] = n[1]; this.no[a + 2] = n[2]; this.t[a] = t[0]; this.t[a + 1] = t[1]; this.t[a + 2] = t[2]; this.uv[i * 2] = u; this.uv[i * 2 + 1] = v;
    let left = 255, big = 0, bw = -1; for (let j = 0; j < 4; j++) { this.A[b + j] = Math.min(1, Math.max(0, A[j])) * 255; this.B[b + j] = Math.min(1, Math.max(0, B[j])) * 255; const w = j * 2 < sk.length ? Math.round(sk[j * 2 + 1] * 255) : 0; this.si[b + j] = j * 2 < sk.length ? sk[j * 2] : 0; this.sw[b + j] = w; left -= w; if (w > bw) { bw = w; big = j; } }
    this.sw[b + big] += left; return i; }
  tri(a, b, c) { this.idx[this.k++] = a; this.idx[this.k++] = b; this.idx[this.k++] = c; }
  // grille fermée en i (nu segments, couture dupliquée) × nv anneaux. pos(i,j) → point ; cen(j) → centre ; att(i,j,p,n) → {u,v,A,B,sk,t}
  grid(nu, nv, pos, cen, att, closed = true) {
    const W = nu + 1, P = new Array(W * nv); for (let j = 0; j < nv; j++) for (let i = 0; i < W; i++) P[j * W + i] = closed && i === nu ? P[j * W] : pos(i, j);
    let sg = 0; const N = new Array(W * nv);
    for (let j = 0; j < nv; j++) for (let i = 0; i < W; i++) { const a = P[j * W + (closed ? (i + 1) % nu : Math.min(i + 1, nu))], b = P[j * W + (closed ? (i - 1 + nu) % nu : Math.max(i - 1, 0))], c = P[Math.min(j + 1, nv - 1) * W + i], d = P[Math.max(j - 1, 0) * W + i]; const n = V.norm(V.cross(V.sub(a, b), V.sub(c, d))); N[j * W + i] = n; if (cen) sg += V.dot(n, V.sub(P[j * W + i], cen(j))); }
    const s = sg < 0 ? -1 : 1, base = this.n;
    for (let j = 0; j < nv; j++) for (let i = 0; i < W; i++) { const q = j * W + i, n = V.mul(N[q], s), o = att(i, j, P[q], n); const d = o.t || V.sub(P[Math.min(j + 1, nv - 1) * W + i], P[Math.max(j - 1, 0) * W + i]); this.v(P[q], n, V.tang(d, n), o.u, o.v, o.A, o.B, o.sk); }
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu; i++) { const a = base + j * W + i, b = a + 1, c = a + W, d = c + 1; if (s > 0) { this.tri(a, b, c); this.tri(b, d, c); } else { this.tri(a, c, b); this.tri(b, c, d); } }
    return base;
  }
  // cône courbe (corne, piquant, dent, griffe). path : points ; r(t) ; flat : aplatissement latéral
  horn(path, r, { seg = 8, rings = 8, side = [1, 0, 0], flat = 1, sk, annul = 0, tone = .3, ao = .55, horn = 1, twist = 0 }) {
    const at = t => { const x = Math.min(.9999, Math.max(0, t)) * (path.length - 1), i = Math.floor(x), f = x - i, a = path[Math.max(0, i - 1)], b = path[i], c = path[i + 1], d = path[Math.min(path.length - 1, i + 2)], o = [0, 0, 0]; for (let k = 0; k < 3; k++) o[k] = .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f); return o; };
    const cen = j => at(j / rings);
    const fr = j => { const T = V.norm(V.sub(at(Math.min(1, j / rings + .02)), at(Math.max(0, j / rings - .02)))), S = V.tang(side, T), U = V.cross(T, S); return [S, U]; }, F = []; for (let j = 0; j <= rings; j++) F.push(fr(j));
    this.grid(seg, rings + 1, (i, j) => { const t = j / rings, a = i / seg * 6.28318 + twist * t, c = cen(j), R = r(t) * (1 + annul * (Math.abs((t * rings * .5) % 1 - .5) * 2 - .5) * (1 - t)); return V.add(V.add(c, F[j][0], Math.cos(a) * R * flat), F[j][1], Math.sin(a) * R); }, cen,
      (i, j) => { const t = j / rings; return { u: i / seg, v: t, A: [tone, 0, ao + (1 - ao) * Math.min(1, t * 3), 0], B: [0, horn, 0, t * t * .8], sk }; });
  }
  // écaille géométrique : écusson bombé, caréné, pointe soulevée
  scale(P, N, flow, w, l, h, sk, { n = 8, tone = .4, lift = .5, keel = .35, ao = 1, glow = 0, wear = .8, rings = 1, sink = .35 } = {}) {
    const T = V.tang(flow, N), S = V.cross(T, N), b0 = this.n, L = rings === 2 ? [[1, -sink, .95], [.86, .35, .85], [.5, .82, .42]] : [[1, -sink, .95], [.6, .78, .5]];
    for (let q = 0; q < L.length; q++) for (let k = 0; k < n; k++) { const a = k / n * 6.28318, y = -Math.cos(a) * L[q][0], x = Math.sin(a) * (1 - .42 * Math.max(0, -Math.cos(a)) ** 1.5) * L[q][0], kz = (k === 0 || k * 2 === n) && q ? keel : 0;
      const hh = h * (L[q][1] + kz) + Math.max(0, y + .35) * lift * h; let p = V.add(V.add(V.add(P, S, x * w), T, y * l), N, hh); const nn = V.norm(V.add(V.add(V.mul(N, 1 - L[q][2] * .75), S, x * L[q][2] * 1.1), T, (y - .25 * lift) * L[q][2]));
      this.v(p, nn, T, x, y, [tone, 0, ao * (q ? 1 : y < 0 ? .3 : .75), glow * (q ? .1 : 1)], [0, 0, 0, q ? .12 : (y > -.1 ? wear : .1)], sk); }
    const c = this.v(V.add(V.add(P, N, h * (1 + keel + .35 * lift)), T, 0), V.norm(V.add(N, T, -.12 * lift)), T, 0, 0, [tone, 0, ao, 0], [0, 0, 0, .15 + keel * .3], sk), m = b0 + (L.length - 1) * n;
    // S×... orientation : S = T×N ; (S,T,N) direct ⇒ sens trigonométrique = k croissant inversé
    for (let k = 0; k < n; k++) { const k1 = (k + 1) % n; for (let q = 0; q < L.length - 1; q++) { const a = b0 + q * n + k, b = b0 + q * n + k1, d = a + n, e = b + n; this.tri(a, b, d); this.tri(b, e, d); } this.tri(m + k, m + k1, c); }
    // garantit l'orientation vers N
    const i0 = this.k - 3, g = i => { const q = this.idx[i] * 3; return [this.p[q], this.p[q + 1], this.p[q + 2]]; }, fn = V.cross(V.sub(g(i0 + 1), g(i0)), V.sub(g(i0 + 2), g(i0))); if (V.dot(fn, N) < 0) for (let q = this.k - 3 * n * (1 + 2 * (L.length - 1)); q < this.k; q += 3) { const x = this.idx[q]; this.idx[q] = this.idx[q + 1]; this.idx[q + 1] = x; }
  }
  geometry() { const g = new THREE.BufferGeometry(), n = this.n, a = (k, arr, s, nz) => g.setAttribute(k, new THREE.BufferAttribute(arr.slice(0, n * s), s, nz)); a('position', this.p, 3); a('normal', this.no, 3); a('tang', this.t, 3); a('uv', this.uv, 2); a('aA', this.A, 4, true); a('aB', this.B, 4, true); a('si', this.si, 4, false); a('sw', this.sw, 4, true); g.setIndex(new THREE.BufferAttribute(this.idx.slice(0, this.k), 1)); return g; }
}
