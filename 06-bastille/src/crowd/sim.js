// Deterministic steering simulation, run once at load, stored at 30 Hz and read back as a pure function of time.
// An agent = { born, x0, z0, want(a,t,S) -> [tx, tz, speed] or null (stay), r }. World limits, camera and bearer clearance come from `env`.
import { rng, clamp, lerp } from '../lib/noise.js';
const { hypot, min, max, floor, exp, atan2, PI } = Math, H = 1 / 30;
export function simulate(A, env, t0, t1) {
  const n = A.length, K = Math.ceil((t1 - t0) / H) + 2, X = new Float32Array(n * K), Z = new Float32Array(n * K), D = new Float32Array(n * K), F = new Float32Array(n * K), V = new Float32Array(n * K);
  const x = new Float64Array(n), z = new Float64Array(n), vx = new Float64Array(n), vz = new Float64Array(n), hd = new Float64Array(n), ph = new Float64Array(n), px = new Float64Array(n), pz = new Float64Array(n); A.forEach((a, i) => { x[i] = a.x0; z[i] = a.z0; hd[i] = a.h0 ?? PI; });
  const cell = 1.0, S = { x, z, vx, vz };
  for (let k = 0; k < K; k++) { const t = t0 + k * H, C = env.clear(t), grid = new Map();
    for (let i = 0; i < n; i++) { if (t < A[i].born) continue; const c = floor(x[i] / cell) * 4096 + floor(z[i] / cell) + 2048; const g = grid.get(c); if (g) g.push(i); else grid.set(c, [i]); }
    for (let i = 0; i < n; i++) { const a = A[i]; px[i] = x[i]; pz[i] = z[i]; if (t < a.born) continue; const w = a.want(a, t, S, i); let dx = 0, dz = 0, back = false; if (w) { const ex = w[0] - x[i], ez = w[1] - z[i], l = hypot(ex, ez), s = w[2] * min(1, l / (w[3] ?? .8)); if (l > .06) { dx = ex / l * s; dz = ez / l * s; } back = !!w[4]; }
      const sp = hypot(dx, dz), still = sp < .28; if (still) dx = dz = 0;
      // neighbours: slide past each other
      const gx = floor(x[i] / cell), gz = floor(z[i] / cell); let qx = 0, qz = 0; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const g = grid.get((gx + u) * 4096 + gz + v + 2048); if (g) for (const j of g) { if (j === i) continue; const ex = x[i] - x[j], ez = z[i] - z[j], d = hypot(ex, ez) || 1e-3, R = still ? .44 : .56 + min(sp, 6) * .035; if (d < R) { const f = (R - d) / R * (still ? 1.6 : 3.4); qx += ex / d * f; qz += ez / d * f * .7; if (!still) { const sd = (ex * dz - ez * dx) > 0 ? 1 : -1; qx += dz / sp * sd * f * .5; qz -= dx / sp * sd * f * .5; } } } }
      dx += clamp(qx, -2.2, 2.2); dz += clamp(qz, -2.2, 2.2);
      // the way of the camera and of the bearer is always free
      for (const c of C) { const ax = c[0], az = c[1], bx = c[2] - ax, bz = c[3] - az, L2 = bx * bx + bz * bz || 1e-6, u = clamp(((x[i] - ax) * bx + (z[i] - az) * bz) / L2), ex = x[i] - ax - bx * u, ez = z[i] - az - bz * u, d = hypot(ex, ez), R = lerp(c[4], c[5], u); if (d < R + .55) { const side = ex > 0 || (ex === 0 && i % 2) ? 1 : -1, f = clamp((R + .55 - d) / .55, 0, 2.2) * (c[6] || 2.6); dx += side * f; if (d < R) { const p = min(R - d, .13); x[i] += side * p; } } }
      const l2 = hypot(dx, dz), vm = max(2.4, sp * 1.25); if (l2 > vm) { dx *= vm / l2; dz *= vm / l2; } if (still && l2 < .75) dx = dz = 0;
      const am = (still ? 10 : sp > 2.6 ? 8 : 5) * H, ax = dx - vx[i], az = dz - vz[i], al = hypot(ax, az), kf = al > am ? am / al : 1; vx[i] += ax * kf; vz[i] += az * kf; if (dx === 0 && dz === 0 && hypot(vx[i], vz[i]) < .2) vx[i] = vz[i] = 0;
      x[i] += vx[i] * H; z[i] += vz[i] * H; env.wall(x, z, i, t, a);
      const v = hypot(x[i] - px[i], z[i] - pz[i]) / H; let th = v > .35 && !back ? atan2(x[i] - px[i], z[i] - pz[i]) : a.face?.(t, x[i], z[i]) ?? hd[i]; let e = th - hd[i]; e -= 2 * PI * Math.round(e / (2 * PI)); hd[i] += clamp(e * (1 - exp(-H * 7)), -.16, .16);
      const fw = ((x[i] - px[i]) * Math.sin(hd[i]) + (z[i] - pz[i]) * Math.cos(hd[i])); ph[i] += fw; a._fw = fw / H; }
    for (let i = 0; i < n; i++) { const o = i * K + k; X[o] = x[i]; Z[o] = z[i]; D[o] = hd[i]; F[o] = ph[i]; V[o] = t < A[i].born ? 0 : hypot(x[i] - px[i], z[i] - pz[i]) / H; } }
  // light smoothing of the tracks (removes the jitter of the contacts), phases recomputed from the smoothed path
  const sm = (Q, w) => { const T = new Float32Array(K); for (let i = 0; i < n; i++) { const o = i * K; for (let k = 0; k < K; k++) { let s = 0, m = 0; for (let j = -w; j <= w; j++) { const q = k + j; if (q < 0 || q >= K) continue; const g = 1 - Math.abs(j) / (w + 1); s += Q[o + q] * g; m += g; } T[k] = s / m; } Q.set(T, o); } }; sm(X, 4); sm(Z, 4); sm(D, 4);
  for (let i = 0; i < n; i++) { const o = i * K; let p = 0; for (let k = 0; k < K; k++) { const a = o + max(k - 1, 0), b = o + k, dx = X[b] - X[a], dz = Z[b] - Z[a]; p += dx * Math.sin(D[b]) + dz * Math.cos(D[b]); F[b] = p; V[b] = hypot(dx, dz) / H; } V[o] = V[o + 1]; } sm(V, 3);
  return { n, K, t0, H, X, Z, D, F, V, at(i, t, o) { const u = clamp((t - t0) / H, 0, K - 1.001), k = floor(u), f = u - k, a = i * K + k; o.x = lerp(X[a], X[a + 1], f); o.z = lerp(Z[a], Z[a + 1], f); o.h = lerp(D[a], D[a + 1], f); o.f = lerp(F[a], F[a + 1], f); o.v = lerp(V[a], V[a + 1], f); return o; } };
}
// states (what the legs and the body do), decided once from the tracks: [{s, t, b}] = state, start, blend time. Any two consecutive states cross-fade, each person at his own moment.
export function states(sim, i, over = []) {
  const o = {}, L = []; let cur = null; const push = (s, t, b) => { if (cur && cur.s === s) return; cur = { s, t, b }; L.push(cur); };
  for (let k = 0; k < sim.K; k += 2) { const t = sim.t0 + k * sim.H; sim.at(i, t, o); const ov = over.find(q => t >= q.a && t < q.b); let s = ov ? ov.s : o.v < (cur?.s === 'w' ? .22 : .34) ? 's' : o.v < (cur?.s === 'r' ? 2.35 : 2.9) ? 'w' : 'r';
    if (cur && s !== cur.s && !ov && t - cur.t < .42 && !(cur.ov && t >= cur.ov.b)) continue; if (cur && s !== cur.s || !cur) { push(s, t, ov ? (ov.in ?? .28) : s === 's' ? .35 : cur && /[dhu]/.test(cur.s) ? .42 : .34); cur.ov = ov; } }
  for (let j = 1; j < L.length; j++) if (j > 1) L[j].t = Math.max(L[j].t, L[j - 1].t + L[j - 1].b); /* a blend is never interrupted: no popping */
  return L;
}
