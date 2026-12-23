// Offline meshing: surface nets on a sparse grid, quadric edge-collapse (progressive => LODs), attribute bake from the SDFs.
import { weights, BONES } from './sdf.js';
const NB = BONES.length;
export function surfaceNets(f, bb, h) {
  const nx = Math.ceil((bb[3] - bb[0]) / h) + 1, ny = Math.ceil((bb[4] - bb[1]) / h) + 1, nz = Math.ceil((bb[5] - bb[2]) / h) + 1, F = new Float32Array(nx * ny * nz).fill(1), Bk = 6;
  const R = h * Bk * .87 * 2.0 + .012; // conservative: SDFs are approximate
  for (let bz = 0; bz < nz; bz += Bk) for (let by = 0; by < ny; by += Bk) for (let bx = 0; bx < nx; bx += Bk) {
    const c = f(bb[0] + (bx + 2.5) * h, bb[1] + (by + 2.5) * h, bb[2] + (bz + 2.5) * h), skip = Math.abs(c) > R;
    for (let z = bz; z < Math.min(nz, bz + Bk); z++) for (let y = by; y < Math.min(ny, by + Bk); y++) for (let x = bx; x < Math.min(nx, bx + Bk); x++) F[x + nx * (y + ny * z)] = skip ? c : f(bb[0] + x * h, bb[1] + y * h, bb[2] + z * h);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], tri = [], sx = 1, sy = nx, sz = nx * ny;
  const C = [0, sx, sy, sx + sy, sz, sz + sx, sz + sy, sx + sy + sz], ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const i = x + sy * y + sz * z; let m = 0; for (let k = 0; k < 8; k++) if (F[i + C[k]] < 0) m |= 1 << k; if (!m || m === 255) continue;
    let px = 0, py = 0, pz = 0, n = 0; for (const [a, b] of ED) { const fa = F[i + C[a]], fb = F[i + C[b]]; if ((fa < 0) === (fb < 0)) continue; const t = fa / (fa - fb); px += (a & 1) + ((b & 1) - (a & 1)) * t; py += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; pz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    id[i] = pos.length / 3; pos.push(bb[0] + (x + px / n) * h, bb[1] + (y + py / n) * h, bb[2] + (z + pz / n) * h);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) tri.push(a, c, b, a, d, c); else tri.push(a, b, c, a, c, d); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const i = x + sy * y + sz * z, a = F[i] < 0;
    if (a !== F[i + sx] < 0) quad(id[i - sy - sz], id[i - sz], id[i], id[i - sy], !a);
    if (a !== F[i + sy] < 0) quad(id[i - sx - sz], id[i - sx], id[i], id[i - sz], !a);
    if (a !== F[i + sz] < 0) quad(id[i - sx - sy], id[i - sy], id[i], id[i - sx], !a);
  }
  return { pos, tri };
}
export const grad = (f, x, y, z, e) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l, l / (2 * e)]; };

class Heap { constructor() { this.k = []; this.v = []; } get size() { return this.k.length; }
  push(k, v) { const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v); while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  pop() { const K = this.k, V = this.v, r = V[0], k = K.pop(), v = V.pop(), n = K.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; } return r; } }
// progressive simplification. vkey: vertex group (piece); imp: per-vertex importance. calls snap(level) at each target
export function simplify(pos, tri, imp, targets, snap) {
  const nv = pos.length / 3, nt = tri.length / 3, P = Float64Array.from(pos), T = Int32Array.from(tri), Q = new Float64Array(nv * 10), adj = Array.from({ length: nv }, () => []), alive = new Uint8Array(nt).fill(1), st = new Uint32Array(nv), dead = new Uint8Array(nv);
  const addP = (v, a, b, c, d, w) => { const q = v * 10; Q[q] += w * a * a; Q[q + 1] += w * a * b; Q[q + 2] += w * a * c; Q[q + 3] += w * a * d; Q[q + 4] += w * b * b; Q[q + 5] += w * b * c; Q[q + 6] += w * b * d; Q[q + 7] += w * c * c; Q[q + 8] += w * c * d; Q[q + 9] += w * d * d; };
  const nrm = (a, b, c) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  const edges = new Map();
  for (let t = 0; t < nt; t++) { const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2], n = nrm(a, b, c), l = Math.hypot(...n); adj[a].push(t); adj[b].push(t); adj[c].push(t); if (l < 1e-14) continue;
    const x = n[0] / l, y = n[1] / l, z = n[2] / l, d = -(x * P[a * 3] + y * P[a * 3 + 1] + z * P[a * 3 + 2]); for (const v of [a, b, c]) addP(v, x, y, z, d, l * imp[v] + 1e-9);
    for (const [u, v] of [[a, b], [b, c], [c, a]]) { const k = u < v ? u * nv + v : v * nv + u; const e = edges.get(k); if (e) e.n++; else edges.set(k, { n: 1, u, v, x, y, z }); } }
  for (const e of edges.values()) if (e.n === 1) { const ex = P[e.v * 3] - P[e.u * 3], ey = P[e.v * 3 + 1] - P[e.u * 3 + 1], ez = P[e.v * 3 + 2] - P[e.u * 3 + 2]; let x = ey * e.z - ez * e.y, y = ez * e.x - ex * e.z, z = ex * e.y - ey * e.x; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const d = -(x * P[e.u * 3] + y * P[e.u * 3 + 1] + z * P[e.u * 3 + 2]), w = (ex * ex + ey * ey + ez * ez) * 1.5; addP(e.u, x, y, z, d, w); addP(e.v, x, y, z, d, w); }
  const q = new Float64Array(10), err = (x, y, z) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9], out = [0, 0, 0];
  const solve = (u, v) => { for (let i = 0; i < 10; i++) q[i] = Q[u * 10 + i] + Q[v * 10 + i]; const [a, b, c, d, e, f, g, h, i] = q, m0 = e * h - f * f, m1 = c * f - b * h, m2 = b * f - c * e, det = a * m0 + b * m1 + c * m2; let best = 1e9; const tr = a + e + h;
    const mx = (P[u * 3] + P[v * 3]) / 2, my = (P[u * 3 + 1] + P[v * 3 + 1]) / 2, mz = (P[u * 3 + 2] + P[v * 3 + 2]) / 2, L = Math.hypot(P[u * 3] - P[v * 3], P[u * 3 + 1] - P[v * 3 + 1], P[u * 3 + 2] - P[v * 3 + 2]);
    if (det > 1e-5 * tr * tr * tr) { const x = -(m0 * d + m1 * g + m2 * i) / det, y = -(m1 * d + (a * h - c * c) * g + (b * c - a * f) * i) / det, z = -(m2 * d + (b * c - a * f) * g + (a * e - b * b) * i) / det; if (Math.hypot(x - mx, y - my, z - mz) < L * 1.2) { best = err(x, y, z); out[0] = x; out[1] = y; out[2] = z; } }
    if (best === 1e9) for (const [x, y, z] of [[mx, my, mz], [P[u * 3], P[u * 3 + 1], P[u * 3 + 2]], [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]]) { const r = err(x, y, z); if (r < best) { best = r; out[0] = x; out[1] = y; out[2] = z; } } return Math.max(best, 0) + 1e-10 * L; };
  const heap = new Heap(), push = (u, v) => heap.push(solve(u, v), [u, v, st[u], st[v]]);
  for (const e of edges.values()) push(e.u, e.v); edges.clear();
  let count = nt, lvl = 0, relax = 0; const N1 = new Set();
  while (lvl < targets.length) {
    if (count > targets[lvl] && !heap.size && relax < 3) { relax++; const seen = new Set(); for (let t = 0; t < nt; t++) if (alive[t]) for (let k = 0; k < 3; k++) { const a = T[t * 3 + k], b = T[t * 3 + (k + 1) % 3], u = Math.min(a, b), v = Math.max(a, b), K = u * nv + v; if (u !== v && !seen.has(K)) { seen.add(K); push(u, v); } } }
    if (count <= targets[lvl] || !heap.size) { snap(lvl, P, T, alive); lvl++; continue; }
    const [u, v, su, sv] = heap.pop(); if (dead[u] || dead[v] || st[u] !== su || st[v] !== sv) continue; solve(u, v); const x = out[0], y = out[1], z = out[2];
    N1.clear(); let shared = 0; for (const t of adj[u]) for (let k = 0; k < 3; k++) N1.add(T[t * 3 + k]); const seen = new Set(); for (const t of adj[v]) for (let k = 0; k < 3; k++) { const w = T[t * 3 + k]; if (w !== u && w !== v && N1.has(w) && !seen.has(w)) { seen.add(w); shared++; } } if (shared > 2 && !relax) continue;
    const ok = (p, o) => { for (const t of adj[p]) { const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2]; if (a === o || b === o || c === o) continue; const n = nrm(a, b, c); const X = P[p * 3], Y = P[p * 3 + 1], Z = P[p * 3 + 2]; P[p * 3] = x; P[p * 3 + 1] = y; P[p * 3 + 2] = z; const m = nrm(a, b, c); P[p * 3] = X; P[p * 3 + 1] = Y; P[p * 3 + 2] = Z; const l = Math.hypot(...m); if (l < 1e-9 || n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < [.15, -.2, -.7, -2][relax] * l * Math.hypot(...n)) return false; } return true; };
    if (!ok(u, v) || !ok(v, u)) continue;
    P[u * 3] = x; P[u * 3 + 1] = y; P[u * 3 + 2] = z; for (let i = 0; i < 10; i++) Q[u * 10 + i] += Q[v * 10 + i]; dead[v] = 1; st[u]++;
    const na = []; for (const t of adj[u]) { const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2]; if (a === v || b === v || c === v) { alive[t] = 0; count--; for (const w of [a, b, c]) if (w !== u && w !== v) adj[w] = adj[w].filter(q => q !== t); } else na.push(t); }
    for (const t of adj[v]) if (alive[t]) { for (let k = 0; k < 3; k++) if (T[t * 3 + k] === v) T[t * 3 + k] = u; na.push(t); } adj[u] = na; adj[v] = [];
    const nb = new Set(); for (const t of na) for (let k = 0; k < 3; k++) nb.add(T[t * 3 + k]); nb.delete(u); for (const w of nb) push(Math.min(u, w), Math.max(u, w));
  }
}
const compact = (P, T, alive, vp) => { const map = new Map(), pos = [], tri = [], piece = []; for (let t = 0; t < alive.length; t++) if (alive[t]) for (let k = 0; k < 3; k++) { const v = T[t * 3 + k]; let i = map.get(v); if (i === undefined) { i = pos.length / 3; map.set(v, i); pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); piece.push(vp ? vp[v] : 0); } tri.push(i); } return { pos, tri, piece }; };
const geoN = (pos, tri) => { const n = new Float64Array(pos.length); for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [tri[t] * 3, tri[t + 1] * 3, tri[t + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const i of [a, b, c]) { n[i] += x; n[i + 1] += y; n[i + 2] += z; } } return n; };

export function bakeCharacter(pieces, targets, unionTargets, occluder, hUnion = .013) {
  const ps = pieces.map(p => ({ ...p, F: (x, y, z) => { const b = p.bbox; const dx = Math.max(b[0] - x, x - b[3], 0), dy = Math.max(b[1] - y, y - b[4], 0), dz = Math.max(b[2] - z, z - b[5], 0), o = Math.hypot(dx, dy, dz); return o > .02 ? o : p.f(x, y, z); } }));
  const U = (x, y, z) => { let d = 9; for (const p of ps) { const v = p.F(x, y, z); if (v < d) d = v; } return d; }, OC = (x, y, z) => Math.min(U(x, y, z), occluder ? occluder(x, y, z) : 9);
  const pos = [], tri = [], vp = [], imp = [];
  ps.forEach((p, pi) => { const m = surfaceNets(p.f, p.bbox, p.h), base = pos.length / 3, keep = new Uint8Array(m.pos.length / 3);
    for (let v = 0; v < keep.length; v++) { const [x, y, z] = [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]]; let hid = p.clip && !p.clip(x, y, z) ? 1 : 0; if (!hid) for (let k = 0; k < ps.length && !hid; k++) if (k !== pi && ps[k].F(x, y, z) < -.0055) hid = 1; keep[v] = hid ? 0 : 1; }
    for (const c of m.pos) pos.push(c); for (let v = 0; v < keep.length; v++) { vp.push(pi); imp.push(p.imp); } for (let t = 0; t < m.tri.length; t += 3) if (keep[m.tri[t]] || keep[m.tri[t + 1]] || keep[m.tri[t + 2]]) tri.push(base + m.tri[t], base + m.tri[t + 1], base + m.tri[t + 2]); });
  const lods = [], raw = tri.length / 3;
  const finish = (m, union, lvl) => { const n = m.pos.length / 3, gn = geoN(m.pos, m.tri), nor = new Int8Array(n * 4), mat = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), P = new Float32Array(m.pos); const eps = union ? .012 : lvl ? .006 : .0032;
    for (let v = 0; v < n; v++) { let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], pi = m.piece[v]; if (union) { let b = 9; ps.forEach((p, k) => { const d = p.F(x, y, z) + (p.minLod !== undefined ? .002 : 0); if (d < b) { b = d; pi = k; } }); } const p = ps[pi], f = union ? U : p.f; let g = grad(f, x, y, z, eps);
      if (!union && !lvl) { const d = Math.max(-.003, Math.min(.003, f(x, y, z) / Math.max(g[3], .3))); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; }
      const l = Math.hypot(gn[v * 3], gn[v * 3 + 1], gn[v * 3 + 2]) || 1, a = [gn[v * 3] / l, gn[v * 3 + 1] / l, gn[v * 3 + 2] / l], dt = a[0] * g[0] + a[1] * g[1] + a[2] * g[2]; const k = union ? .45 : dt < .3 ? 0 : lvl ? .75 : 1; let q = [0, 1, 2].map(i => a[i] * (1 - k) + g[i] * k); if (union && dt < .2) q = a; const ql = Math.hypot(...q) || 1; for (let i = 0; i < 3; i++) nor[v * 4 + i] = Math.round(q[i] / ql * 127);
      let ao = 1; for (const [h, w] of [[.008, .20], [.02, .22], [.045, .24], [.09, .24]]) { const d = OC(x + a[0] * h, y + a[1] * h, z + a[2] * h); ao -= w * Math.max(0, Math.min(1, (h - d) / h)); }
      mat[v * 4] = p.mat; mat[v * 4 + 1] = Math.round(255 * Math.max(.06, Math.min(1, ao))); mat[v * 4 + 2] = Math.max(0, Math.min(255, Math.round(pi)));
      const w = weights(x, y, z, p.mode), ord = [...w.keys()].sort((i, j) => w[j] - w[i]).slice(0, 4), s = ord.reduce((t, i) => t + w[i], 0); let left = 255; ord.forEach((b, i) => { si[v * 4 + i] = b; const q = i === 3 ? left : Math.min(left, Math.round(w[b] / s * 255)); sw[v * 4 + i] = q; left -= q; }); sw[v * 4] += Math.max(0, 255 - sw[v * 4] - sw[v * 4 + 1] - sw[v * 4 + 2] - sw[v * 4 + 3]); }
    return { pos: P, nor, mat, si, sw, tri: new Uint16Array(m.tri), nv: n, nt: m.tri.length / 3 }; };
  simplify(pos, tri, imp, targets, (l, P, T, alive) => { const a2 = l ? alive.map((q, t) => q && ps[vp[tri[t * 3]]].minLod === 0 ? 0 : q) : alive; lods.push(finish(compact(P, T, a2, vp), false, l)); });
  const bb = [9, 9, 9, -9, -9, -9]; for (const p of ps) for (let i = 0; i < 3; i++) { bb[i] = Math.min(bb[i], p.bbox[i]); bb[i + 3] = Math.max(bb[i + 3], p.bbox[i + 3]); }
  const m = surfaceNets(U, bb, hUnion); simplify(m.pos, m.tri, new Float64Array(m.pos.length / 3).fill(1), unionTargets, (l, P, T, alive) => lods.push(finish(compact(P, T, alive), true, 2 + l)));
  return { lods, raw };
}
