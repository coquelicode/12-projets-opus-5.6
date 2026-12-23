// Small geometry kit: noise, tubes, lofts, cards, merging.
import * as THREE from 'three';
const hs = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function n3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
  const L = (p, q, t) => p + (q - p) * t;
  return L(L(L(hs(i, j, k), hs(i + 1, j, k), a), L(hs(i, j + 1, k), hs(i + 1, j + 1, k), a), b), L(L(hs(i, j, k + 1), hs(i + 1, j, k + 1), a), L(hs(i, j + 1, k + 1), hs(i + 1, j + 1, k + 1), a), b), c) * 2 - 1;
}
export const fb = (x, y, z, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * n3(x, y, z); x = x * 2.03 + 5.1; y = y * 2.03 + 1.7; z = z * 2.03 + 9.2; a *= .5; } return s; };
export class Geo {
  constructor(extra = {}) { this.p = []; this.n = []; this.uv = []; this.i = []; this.ex = extra; this.x = {}; for (const k in extra) this.x[k] = []; }
  v(p, n, u, w, x = {}) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, w); for (const k in this.ex) { const q = x[k] ?? new Array(this.ex[k]).fill(0); this.x[k].push(...q); } return this.p.length / 3 - 1; }
  build(target = new THREE.BufferGeometry()) {
    const F = (a, n) => new THREE.Float32BufferAttribute(a, n); target.setAttribute('position', F(this.p, 3)); target.setAttribute('normal', F(this.n, 3)); target.setAttribute('uv', F(this.uv, 2));
    for (const k in this.ex) target.setAttribute(k, F(this.x[k], this.ex[k])); target.setIndex(this.i); return target;
  }
  // tube along points; rad(t,a) radius, extra attributes from x(t,a)
  tube(pts, rad, rs = 7, x = () => ({}), cap = false, up = new THREE.Vector3(.13, .2, 1)) {
    const n = pts.length, T = new THREE.Vector3(), A = up.clone(), B = new THREE.Vector3(), base = this.p.length / 3, q = new THREE.Vector3(), nn = new THREE.Vector3(); let len = 0;
    for (let k = 0; k < n; k++) {
      T.subVectors(pts[Math.min(k + 1, n - 1)], pts[Math.max(k - 1, 0)]).normalize(); A.addScaledVector(T, -A.dot(T)).normalize(); B.crossVectors(T, A); if (k) len += pts[k].distanceTo(pts[k - 1]);
      for (let a = 0; a <= rs; a++) { const an = a / rs * Math.PI * 2, c = Math.cos(an), s = Math.sin(an), t = k / (n - 1), r = rad(t, an); nn.set(0, 0, 0).addScaledVector(A, c).addScaledVector(B, s); q.copy(pts[k]).addScaledVector(nn, r); this.v(q, nn, a / rs, len, x(t, an)); }
    }
    for (let k = 0; k < n - 1; k++) for (let a = 0; a < rs; a++) { const i = base + k * (rs + 1) + a, j = i + rs + 1; this.i.push(i, i + 1, j, j, i + 1, j + 1); }
    if (cap) { const e = base + (n - 1) * (rs + 1), c = this.v(pts[n - 1], T, .5, len, x(1, 0)); for (let a = 0; a < rs; a++) this.i.push(e + a, e + a + 1, c); const c0 = this.v(pts[0], T.clone().negate(), .5, 0, x(0, 0)); for (let a = 0; a < rs; a++) this.i.push(base + a + 1, base + a, c0); }
    return base;
  }
  card(c, r, u, w, h, uv, nrm, x) { // c centre, r right, u up
    const P = (a, b) => new THREE.Vector3().copy(c).addScaledVector(r, a * w * .5).addScaledVector(u, b * h * .5);
    const [u0, v0, u1, v1] = uv, a = this.v(P(-1, -1), nrm(-1, -1), u0, v0, x), b = this.v(P(1, -1), nrm(1, -1), u1, v0, x), d = this.v(P(1, 1), nrm(1, 1), u1, v1, x), e = this.v(P(-1, 1), nrm(-1, 1), u0, v1, x);
    this.i.push(a, b, d, a, d, e);
  }
}
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
// lofted surface: f(u,v,out) for u,v in 0..1; smooth normals, optional wrap in u
export function loft(nu, nv, f, wrapU = false, attrs) {
  const g = new THREE.BufferGeometry(), p = [], uv = [], idx = [], o = new THREE.Vector3(), ex = {};
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { f(i / nu, j / nv, o); p.push(o.x, o.y, o.z); uv.push(i / nu, j / nv); if (attrs) for (const k in attrs) (ex[k] ||= []).push(...attrs[k](i / nu, j / nv, o)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (attrs) for (const k in ex) g.setAttribute(k, new THREE.Float32BufferAttribute(ex[k], ex[k].length / (p.length / 3)));
  if (wrapU) { const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } }
  return g;
}
export function merge(list) {
  const names = Object.keys(list[0].attributes), out = new THREE.BufferGeometry(), idx = []; let off = 0;
  for (const g of list) { const ix = g.index ? g.index.array : [...Array(g.attributes.position.count).keys()]; for (const i of ix) idx.push(i + off); off += g.attributes.position.count; }
  for (const n of names) { const s = list[0].attributes[n].itemSize, a = new Float32Array(off * s); let o = 0; for (const g of list) { if (!g.attributes[n]) { o += g.attributes.position.count * s; continue; } a.set(g.attributes[n].array, o); o += g.attributes[n].array.length; } out.setAttribute(n, new THREE.BufferAttribute(a, s)); }
  out.setIndex(idx); return out;
}
export const tag = (g, name, vals) => { const n = g.attributes.position.count, a = new Float32Array(n * vals.length); for (let i = 0; i < n; i++) a.set(vals, i * vals.length); g.setAttribute(name, new THREE.BufferAttribute(a, vals.length)); return g; };
