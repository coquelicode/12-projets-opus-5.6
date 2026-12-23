// Tête sculptée : champ de distance (crâne, mâchoire) → surface nets ; pourtour de l'œil en grille polaire ; écailles, cornes, dents.
import { clamp, lerp, smooth, makeRng, vnoise } from '../core.js';
import { V } from './geo.js';
// repère tête : x droite, y haut, f vers l'AVANT (z = -f). On sculpte x≥0 puis miroir.
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, f, cx, cy, cf, rx, ry, rf) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (f - cf) / rf, k0 = Math.sqrt(a * a + b * b + c * c), k1 = Math.sqrt((a / rx) ** 2 + (b / ry) ** 2 + (c / rf) ** 2); return k1 < 1e-6 ? -Math.min(rx, ry, rf) : k0 * (k0 - 1) / k1; };
const cap = (x, y, f, a, b, ra, rb) => { const dx = b[0] - a[0], dy = b[1] - a[1], df = b[2] - a[2], px = x - a[0], py = y - a[1], pf = f - a[2], t = clamp((px * dx + py * dy + pf * df) / (dx * dx + dy * dy + df * df)); return Math.hypot(px - dx * t, py - dy * t, pf - df * t) - (ra + (rb - ra) * t); };
export const EYE = { c: [.45, .33, 1.36], R: .2, a: V.norm([.885, .13, .40]) };
EYE.e1 = V.norm(V.cross(EYE.a, [0, 1, 0])); EYE.e2 = V.cross(EYE.e1, EYE.a); { const c = Math.cos(.21), s = Math.sin(.21), a = EYE.e1, b = EYE.e2; EYE.e1 = V.add(V.mul(a, c), b, -s); EYE.e2 = V.add(V.mul(b, c), a, s); } // e1 : vers l'arrière/avant selon l'axe des coins, e2 : haut
export const HINGE = [0, -.1, .6], HS = 1.36; // HS : échelle de la tête
export const lip = f => -.15 + .05 * Math.sin(f * 3.1 + .3) - .11 * smooth(2.62, 3.12, f) + .10 * smooth(1.3, .55, f);
export function skull(x, y, f) {
  let d = ell(x, y, f, 0, .26, .55, .52, .40, .78);
  d = smin(d, ell(x, y, f, .47, -.02, .54, .34, .38, .50), .20);
  { const g = clamp(f, 1.0, 3.02), t = (g - 1) / 2.02, w = .5 - .275 * t - .05 * Math.sin(t * 3.14), top = .50 - .27 * t - .085 * Math.sin(t * 3.14), h = .30 - .095 * t, cy = top - h; d = smin(d, ell(x, y, f, 0, cy, g, w, h, .34), .16); }
  d = smin(d, cap(x, y, f, [0, .50, 1.05], [0, .235, 2.85], .085, .05), .13);
  d = smin(d, cap(x, y, f, [.10, .46, 1.25], [.12, .20, 2.75], .05, .042), .08);
  d = smin(d, cap(x, y, f, [.66, .02, .72], [.50, -.02, 1.75], .13, .075), .13);
  d = smin(d, cap(x, y, f, [.47, -.10, 1.25], [.20, -.15, 2.98], .085, .058), .09);
  d = smin(d, ell(x, y, f, .135, .155, 2.86, .105, .085, .20), .09);
  d = smin(d, ell(x, y, f, 0, -.03, 3.04, .155, .17, .20), .12); d = smin(d, cap(x, y, f, [0, .04, 3.10], [0, -.23, 3.21], .125, .06), .12);
  d = smax(d, -cap(x, y, f, [.60, .21, 1.72], [.43, .11, 2.55], .13, .09), .17);          // fosse préorbitaire
  d = smax(d, -ell(x, y, f, .66, .40, .62, .15, .13, .28), .18);                          // fosse temporale
  d = smax(d, -cap(x, y, f, [.235, .185, 3.0], [.13, .15, 2.86], .046, .028), .03);       // narine
  const ex = x - EYE.c[0], ey = y - EYE.c[1], ef = f - EYE.c[2], er = Math.hypot(ex, ey, ef);
  d = smax(d, -(er - .262), .05);
  d = smin(d, cap(x, y, f, [.36, .60, .72], [.545, .60, 1.14], .13, .105), .10);          // arcade sourcilière
  d = smin(d, cap(x, y, f, [.545, .60, 1.14], [.475, .475, 1.72], .105, .055), .07);
  const h = ex * EYE.a[0] + ey * EYE.a[1] + ef * EYE.a[2], rr = Math.hypot(ex - EYE.a[0] * h, ey - EYE.a[1] * h, ef - EYE.a[2] * h);
  d = smin(d, Math.hypot(rr - .222, h - .085) - .044, .055);                              // bourrelet orbitaire
  d = smax(d, -(er - .222), .012);
  if (f > .4) { const cut = lip(f) - y - .4 * smooth(.8, .4, f) * 1; d = smax(d, cut, .035); }
  d = smax(d, -ell(x, y, f, 0, -.22, 1.75, .17, .15, .95), .05);
  return d;
}
export function jaw(x, y, f) {
  let d = cap(x, y, f, [.44, -.16, .55], [.41, -.33, 1.2], .15, .155); d = smin(d, cap(x, y, f, [.41, -.33, 1.2], [.19, -.31, 2.6], .155, .085), .08); d = smin(d, cap(x, y, f, [.19, -.31, 2.6], [0, -.30, 2.93], .085, .085), .09);
  d = smin(d, ell(x, y, f, 0, -.42, 1.5, .34, .10, 1.35), .14); d = smin(d, ell(x, y, f, 0, -.39, 2.72, .12, .10, .22), .10);
  d = smin(d, cap(x, y, f, [.30, -.47, 1.0], [.13, -.44, 2.6], .055, .035), .08);
  d = smax(d, y - lip(f) - .012, .03); return smax(d, -ell(x, y, f, 0, -.20, 1.75, .16, .11, .85), .05);
}
const grad = (F, p, e = .006) => V.norm([F(p[0] + e, p[1], p[2]) - F(p[0] - e, p[1], p[2]), F(p[0], p[1] + e, p[2]) - F(p[0], p[1] - e, p[2]), F(p[0], p[1], p[2] + e) - F(p[0], p[1], p[2] - e)]);
const aoOf = (F, p, n) => { let o = 0; for (let i = 1; i < 4; i++) { const h = i * .045; o += (h - F(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)) / i; } return clamp(1 - o * 5.5, .12, 1); };
function nets(F, lo, hi, s) { // surface nets, x≥lo[0] (débord négatif pour l'axe)
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / s) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz).fill(9), id = (i, j, k) => (k * ny + j) * nx + i, B = 4, R = s * B * .9;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { const c = F(lo[0] + (i + 1.5) * s, lo[1] + (j + 1.5) * s, lo[2] + (k + 1.5) * s), far = Math.abs(c) > R * 1.9; for (let c2 = k; c2 < Math.min(nz, k + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) D[id(a, b, c2)] = far ? c : F(lo[0] + a * s, lo[1] + b * s, lo[2] + c2 * s); }
  const vi = new Int32Array(nx * ny * nz).fill(-1), P = [], T = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let m = 0, x = 0, y = 0, z = 0, c = 0; for (let q = 0; q < 8; q++) if (D[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
    for (let q = 0; q < 8; q++) for (let b = 1; b < 8; b <<= 1) if (!(q & b)) { const r = q | b; if ((m >> q & 1) !== (m >> r & 1)) { const da = D[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))], db = D[id(i + (r & 1), j + (r >> 1 & 1), k + (r >> 2))], t = da / (da - db); x += (q & 1) + (b === 1 ? t : 0); y += (q >> 1 & 1) + (b === 2 ? t : 0); z += (q >> 2) + (b === 4 ? t : 0); c++; } }
    vi[id(i, j, k)] = P.length; let p = [lo[0] + (i + x / c) * s, lo[1] + (j + y / c) * s, lo[2] + (k + z / c) * s]; const g = grad(F, p), d = F(...p); p = V.add(p, g, -d * .8); P.push(p); }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = D[id(i, j, k)] < 0; for (let e = 0; e < 3; e++) { const o = [i, j, k]; o[e]++; if (a === (D[id(...o)] < 0)) continue; const u = (e + 1) % 3, v = (e + 2) % 3, g = (du, dv) => { const q = [i, j, k]; q[u] -= du; q[v] -= dv; return vi[id(...q)]; }; const w = [g(0, 0), g(1, 0), g(1, 1), g(0, 1)]; if (w.some(q => q < 0)) continue; T.push([w[0], w[1], w[2]], [w[0], w[2], w[3]]); } }
  return { P, T };
}
const march = (F, o, d, max = 1.2) => { let t = 0; for (let i = 0; i < 60 && t < max; i++) { const h = F(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (h < .0008) break; t += h * .75; } return V.add(o, d, t); };
export function shadowHead(b, H0, bone) { for (const [F, lo, hi, bn] of [[skull, [-.13, -.62, -.42], [.98, .86, 3.42], bone.HEAD], [jaw, [-.13, -.72, .2], [.75, .1, 3.2], bone.JAW]]) { const m = nets(F, lo, hi, .12); for (const s of [1, -1]) { const o = b.n; for (const p of m.P) b.v([p[0] * s * HS + H0[0], p[1] * HS + H0[1], H0[2] - p[2] * HS], [0, 1, 0], [0, 0, 1], 0, 0, [0, 0, 0, 0], [0, 0, 0, 0], [bn, 1]); for (const t of m.T) b.tri(o + t[0], o + t[1], o + t[2]); } } for (const s of [1, -1]) b.horn([[.27, .36, -.78], [.47, .78, -.18], [.74, 1.08, 1.08], [.50, 1.16, 2.42]].map(p => [p[0] * s * HS + H0[0], p[1] * HS + H0[1], p[2] * HS + H0[2]]), t => .2 * (1 - t) + .01, { seg: 5, rings: 8, sk: [bone.HEAD, 1] }); }
export function buildHead(core, fine, H0, bone) { // core : Builder ombrant ; fine : Builder des petites écailles (visible de près)
  const rnd = makeRng(41), W = p => [p[0] * HS + H0[0], p[1] * HS + H0[1], H0[2] - p[2] * HS], N3 = n => [n[0], n[1], -n[2]], mir = p => [-p[0], p[1], p[2]], back = [0, 0, 1];
  const eyeR = p => { const q = V.sub(p, EYE.c), h = V.dot(q, EYE.a); return [V.len(V.add(q, EYE.a, -h)), h]; };
  const tone = p => { const [er, eh] = eyeR(p); return .40 + .34 * smooth(.0, -.34, p[1]) - .24 * smooth(.28, .5, p[1]) - .30 * smooth(.42, .22, er) * smooth(-.2, 0, eh) - .20 * smooth(2.45, 2.95, p[2]) * smooth(-.15, .1, p[1]) + .34 * (vnoise(p[0] * 4, p[2] * 4 + p[1] * 6, 5) - .5); };
  const add = (P, T, F, bn, flesh) => { for (const s of [1, -1]) { const base = core.n; for (const p of P) { const n = grad(F, p), q = s > 0 ? p : mir(p), nn = s > 0 ? n : mir(n), wp = W(q), wn = N3(nn), fl = flesh(p, n), [er] = eyeR(p); core.v(wp, wn, V.tang(back, wn), Math.atan2(p[1], p[0]) * 7 + 30, p[2] * 9 + 100, [tone(p) * .45 - .08, 0, aoOf(F, p, n) * lerp(.48, 1, fl), fl * smooth(2.5, 1.0, p[2]) + .25 * smooth(-.25, -.45, p[1]) * smooth(2.2, .8, p[2])], [.55 * (1 - fl), 0, fl, 0], [bn, 1]); }
      for (const t of T) { const a = P[t[0]], b = P[t[1]], c = P[t[2]], g = grad(F, a), f = V.dot(V.cross(V.sub(b, a), V.sub(c, a)), g) > 0; /* z=-f inverse l'orientation */ if ((f ? 1 : -1) * s > 0) core.tri(base + t[0], base + t[2], base + t[1]); else core.tri(base + t[0], base + t[1], base + t[2]); } } };
  const sk = nets(skull, [-.045, -.62, -.42], [.98, .86, 3.42], .041);
  const inPatch = p => { const [r, h] = eyeR(p); return r < .36 && h > -.12; };
  sk.T = sk.T.filter(t => !(inPatch(sk.P[t[0]]) && inPatch(sk.P[t[1]]) && inPatch(sk.P[t[2]])));
  const fleshS = (p, n) => p[2] > .7 && p[2] < 2.95 && n[1] < -.35 && p[1] < lip(p[2]) + .12 && p[0] < .42 - .1 * p[2] + .05 ? 1 : 0;
  add(sk.P, sk.T, skull, bone.HEAD, fleshS);
  const jw = nets(jaw, [-.045, -.72, .2], [.75, .1, 3.2], .043); add(jw.P, jw.T, jaw, bone.JAW, (p, n) => n[1] > .3 && p[2] > 1.0 && p[2] < 2.7 && p[0] < .42 - .1 * p[2] + .02 ? 1 : 0);
  // pourtour de l'œil : grille polaire projetée sur le même champ
  const NA = 84, NR = 24, eyeP = [];
  { const P = [], rr = j => .165 + .245 * Math.pow(j / NR, 1.15); for (let j = 0; j <= NR; j++) for (let i = 0; i < NA; i++) { const a = i / NA * 6.28318, r = rr(j), o = V.add(V.add(V.add(EYE.c, EYE.e1, Math.cos(a) * r), EYE.e2, Math.sin(a) * r), EYE.a, .5); P.push(march(skull, o, V.mul(EYE.a, -1), .75)); }
    const T = []; for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * NA + i, b = j * NA + (i + 1) % NA; T.push([a, b, a + NA], [b, b + NA, a + NA]); } add(P, T, skull, bone.HEAD, () => 0); eyeP.push(...P); }
  // écailles périorbitaires en anneaux concentriques, de plus en plus grandes
  const both = (B, p, n, flow, w, l, h, bn, o) => { for (const s of [1, -1]) { const q = s > 0 ? p : mir(p), nn = s > 0 ? n : mir(n), ff = s > 0 ? flow : mir(flow); B.scale(W(q), N3(nn), N3(ff), w * HS, l * HS, h * HS, [bn, 1], o); } };
  const placed = [], cell = .09, grid = new Map(), key = (a, b, c) => a * 73856093 ^ b * 19349663 ^ c * 83492791;
  const put = (p, r) => { const k = key(Math.floor(p[0] / cell), Math.floor(p[1] / cell), Math.floor(p[2] / cell)); (grid.get(k) || grid.set(k, []).get(k)).push([p, r]); placed.push(p); };
  const free = (p, r) => { const a = Math.floor(p[0] / cell), b = Math.floor(p[1] / cell), c = Math.floor(p[2] / cell); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const g = grid.get(key(a + i, b + j, c + k)); if (g) for (const [q, s] of g) if (V.len(V.sub(p, q)) < (r + s) * .63) return false; } return true; };
  let ring = .196, kk = 0; while (ring < .345) { const w = .0135 + (ring - .19) * .10, cnt = Math.round(6.28318 * ring / (w * 1.72)); for (let i = 0; i < cnt; i++) { const a = (i + (kk & 1) * .5) / cnt * 6.28318, u = V.add(V.mul(EYE.e1, Math.cos(a)), EYE.e2, 0), r = ring * (1 + .02 * (rnd() - .5)), d = V.add(V.mul(EYE.e1, Math.cos(a)), EYE.e2, Math.sin(a)); const p = march(skull, V.add(V.add(EYE.c, d, r), EYE.a, .5), V.mul(EYE.a, -1), .75), n = grad(skull, p); if (V.dot(n, EYE.a) < .12) continue; const s = w * (.92 + .22 * rnd()); both(fine, p, n, V.add(d, [0, 0, -1], .35), s, s * 1.18, s * .55, bone.HEAD, { n: 12, rings: 2, tone: tone(p) - .04 + .14 * (rnd() - .5), lift: .45, keel: .12, ao: .55 + .45 * smooth(.19, .25, ring) }); put(p, s * .8); } ring += w * 1.42; kk++; }
  // labiales
  const F2 = [[skull, bone.HEAD, .052, 1], [jaw, bone.JAW, -.062, -1]]; for (const [F, bn, dy, up] of F2) for (let f = .98; f < 2.98;) { const w = .062 + .02 * Math.sin(f * 2.2), p = march(F, [1.1, lip(f) + dy, f], [-1, 0, 0], 1.2), n = grad(F, p); if (p[0] > .06) { both(fine, p, n, [0, up * -.25, -1], w * .82, w * .95, w * .3, bn, { n: 10, rings: 2, tone: .5 + .12 * (rnd() - .5), lift: .3, keel: .06, wear: .7 }); put(p, w * .85); } f += w * 1.42; }
  // semis de Poisson à taille variable sur le reste
  const size = p => { const [er] = eyeR(p), y = p[1]; let s = .058 + .03 * smooth(1.2, .1, p[2]) + .022 * smooth(.3, .6, y) - .018 * smooth(2.5, 3.0, p[2]); s *= .52 + .48 * smooth(.30, .62, er); return s; };
  for (const [M, F, bn] of [[sk, skull, bone.HEAD], [jw, jaw, bone.JAW]]) { const cum = []; let A = 0; for (const t of M.T) { A += V.len(V.cross(V.sub(M.P[t[1]], M.P[t[0]]), V.sub(M.P[t[2]], M.P[t[0]]))); cum.push(A); }
    const pick = r => { let a = 0, b = cum.length - 1; while (a < b) { const m = a + b >> 1; cum[m] < r ? a = m + 1 : b = m; } return M.T[a]; };
    for (let q = 0; q < (F === skull ? 11000 : 4600); q++) { const t = pick(rnd() * A); let a = rnd(), b = rnd(); if (a + b > 1) { a = 1 - a; b = 1 - b; } let p = V.add(V.add(M.P[t[0]], V.sub(M.P[t[1]], M.P[t[0]]), a), V.sub(M.P[t[2]], M.P[t[0]]), b); if (p[0] < .012 || p[2] < -.05) continue; const [er, eh] = eyeR(p); if (er < .34 && eh > -.1) continue; const n = grad(F, p); if (F === skull ? (p[2] > .6 && n[1] < -.3 && p[1] < lip(p[2]) + .1) : (n[1] > .35 && p[2] > .6)) continue; if (Math.hypot(p[0] - .225, p[1] - .185, p[2] - 2.99) < .068) continue;
      const s = size(p) * (.85 + .3 * rnd()); if (!free(p, s)) continue; put(p, s); let fl = [0, .12, -1]; if (er < .7) fl = V.add(fl, V.norm(V.sub(p, EYE.c)), 1.2 * smooth(.7, .35, er)); const tn = tone(p) + .34 * (rnd() - .5);
      both(fine, p, n, fl, s * 1.0, s * 1.42, s * (.22 + .16 * smooth(.3, .6, p[1])), bn, { n: er < .8 ? 13 : 8, rings: er < .75 ? 2 : 1, tone: tn, lift: .95, keel: .45, ao: aoOf(F, p, n) }); } }
  // cornes, piquants, dents
  const pair = (pts, r, o, bn = bone.HEAD) => { for (const s of [1, -1]) core.horn(pts.map(p => W(s > 0 ? p : mir(p))), t => r(t) * HS, { ...o, sk: [bn, 1], side: [s, 0, 0] }); };
  pair([[.27, .36, .78], [.52, .76, .18], [.80, 1.00, -.42], [1.02, 1.06, -1.08], [1.06, .98, -1.66], [.94, .98, -2.12], [.78, 1.16, -2.42]], t => .185 * Math.pow(1 - t, .72) + .006, { seg: 16, rings: 46, annul: .13, tone: .25 });
  pair([[.46, .24, .62], [.82, .38, .08], [1.04, .36, -.34], [1.14, .27, -.80], [1.08, .27, -1.14]], t => .115 * Math.pow(1 - t, .75) + .005, { seg: 12, rings: 26, annul: .12, tone: .28 });
  [[.62, .02, .42, .62], [.60, -.16, .50, .52], [.54, -.32, .62, .42]].forEach(([x, y, f, l], i) => pair([[x - .1, y, f + .08], [x + .14 * l, y - .03, f - .32 * l], [x + .22 * l, y - .02 * i, f - .78 * l], [x + .16 * l, y + .04, f - 1.15 * l]], t => .075 * (1 - t) ** .8 + .004, { seg: 9, rings: 12, tone: .32 }, i === 2 ? bone.JAW : bone.HEAD));
  [[.60, .69, 1.0, .20], [.585, .655, 1.26, .16], [.53, .56, 1.5, .12], [.47, .69, .76, .24]].forEach(([x, y, f, l]) => pair([[x - .06, y - .05, f + .03], [x + .02, y + .35 * l, f - .4 * l], [x + .04, y + .55 * l, f - 1.15 * l]], t => .05 * (1 - t) ** .8 + .003, { seg: 8, rings: 7, tone: .3 }));
  for (let i = 0; i < 7; i++) { const f = 2.72 - i * .235, y = .345 + i * .03, l = .10 + .022 * i; core.horn([[0, y - .13, f + .02], [0, y + l * .5 - .05, f - l * .4], [0, y + l * .85 - .05, f - l * 1.4]].map(W), t => (.042 + .004 * i) * (1 - t) ** .75 + .003, { seg: 8, rings: 6, flat: .55, tone: .3, sk: [bone.HEAD, 1] }); }
  pair([[.08, -.45, 2.78], [.10, -.62, 2.64], [.11, -.70, 2.42]], t => .05 * (1 - t) + .003, { seg: 8, rings: 7, tone: .3 }, bone.JAW); pair([[.2, -.47, 2.2], [.24, -.6, 2.06], [.26, -.65, 1.88]], t => .04 * (1 - t) + .003, { seg: 8, rings: 6, tone: .3 }, bone.JAW);
  const edge = f => .45 - .145 * (f - 1.2) - .10 * smooth(2.65, 3.12, f);
  for (let i = 0; i < 13; i++) { const f = 1.24 + i * .142 + .02 * Math.sin(i * 7), x = edge(f), big = [.1, .3, .15, .5, .2, .75, .15, .35, .2, .6, 1.25, .3, .1][i], l = .035 + .17 * big; pair([[x, lip(f) + .05, f], [x + .012, lip(f) - l * .5, f + .01], [x - .005, lip(f) - l, f - l * .28]], t => (.022 + .02 * big) * (1 - t) ** .7 + .002, { seg: 7, rings: 6, tone: .95, ao: .5, horn: 1 }); }
  for (let i = 0; i < 11; i++) { const f = 1.32 + i * .142, x = edge(f) - .055, big = [.1, .35, .1, .6, .15, .3, .1, .45, .15, 1.1, .3][i], l = .03 + .15 * big; pair([[x, lip(f) - .06, f], [x + .01, lip(f) + l * .5, f], [x, lip(f) + l, f - l * .25]], t => (.021 + .016 * big) * (1 - t) ** .7 + .002, { seg: 7, rings: 6, tone: .95, ao: .4, horn: 1 }, bone.JAW); }
  // joue : peau tendue entre les deux commissures, elle s'étire quand la gueule s'ouvre
  for (const s of [1, -1]) for (const o of [1, -1]) core.grid(12, 9, (i, j) => { const f = .52 + .92 * i / 12, v = j / 8; const p = [edge(Math.max(f, .95)) - .03 - .05 * Math.sin(v * 3.14), lip(f) + lerp(.10, -.10, v), f - .10 * Math.sin(v * 3.14) * i / 12]; return W(s > 0 ? p : mir(p)); }, () => W([s * o > 0 ? -5 : 5, 0, 1]), (i, j) => ({ u: i, v: j, t: [0, 0, 1], A: [.35, 0, .45, .35 * i / 12], B: [0, 0, .85, 0], sk: [bone.HEAD, 1 - j / 8, bone.JAW, j / 8] }), false);
  // langue
  core.grid(10, 16, (i, j) => { const t = j / 15, a = i / 10 * 6.28318, f = .8 + 1.75 * t, w = .15 * Math.sqrt(1 - t * t * .96) + .004; return W([Math.cos(a) * w, -.235 + .05 * Math.sin(t * 3) + Math.sin(a) * w * .32, f]); }, j => W([0, -.235 + .05 * Math.sin(j / 15 * 3), .8 + 1.75 * j / 15]), (i, j) => ({ u: i, v: j, A: [.6, 0, .35 + .5 * j / 15, .5 * (1 - j / 15)], B: [0, 0, 1, 0], sk: [bone.JAW, 1] }));
  // paupières : visières sphériques rigides qui glissent sous le bourrelet
  const R = EYE.R, lidP = (la, ph, r) => { const cl = Math.cos(la); return V.add(V.add(V.add(EYE.c, EYE.e1, Math.sin(la) * r), EYE.e2, cl * Math.sin(ph) * r), EYE.a, cl * Math.cos(ph) * r); };
  for (const up of [1, -1]) { const bn = up > 0 ? ['LIDU_R', 'LIDU_L'] : ['LIDL_R', 'LIDL_L'], nu = 40, nv = 16, span = up > 0 ? 1.75 : 1.5;
    for (const s of [1, -1]) { const b = bone[bn[s > 0 ? 0 : 1]], wp = p => W(s > 0 ? p : mir(p)), c0 = wp(EYE.c);
      const prof = j => j < 4 ? [[.985, .02], [1.0, -.045], [1.035, -.075], [1.066, -.03]][j] : [1.072 + .012 * Math.cos(j * 2.1), (j - 3) / (nv - 4) * span];
      core.grid(nu, nv, (i, j) => { const la = (i / nu - .5) * 2 * 1.42, [r, ph] = prof(j); return wp(lidP(la, up * ph, r * R)); }, () => c0, (i, j, p, n) => ({ u: 0, v: 0, t: [0, 1, 0], A: [.14, 0, j < 4 ? .55 + .12 * j : .62, 0], B: [0, 0, j < 3 ? .55 : 0, 0], sk: [b, 1] }), false);
      for (let j = 0; j < 9; j++) { const ph = .045 + j * .135, nn = j === 0 ? 27 : 17 - (j & 1); for (let i = 0; i < nn; i++) { const la = ((i + .5) / nn - .5) * 2 * 1.26, p = lidP(la, up * ph, 1.066 * R), n = V.norm(V.sub(p, EYE.c)), n1 = V.norm(V.sub(lidP(la, up * (ph + .1), R), lidP(la, up * ph, R))), w = (j === 0 ? .0092 : .0135 + .0045 * ((j * 7 + i * 3) % 5) / 4 + .002 * j / 9) * (1 - .25 * Math.abs(la)); const q = wp(p), nw = N3(s > 0 ? n : mir(n)), fw = N3(s > 0 ? n1 : mir(n1)); fine.scale(q, nw, fw, w * HS, w * HS * (j === 0 ? 1.15 : 1.3), w * HS * (j === 0 ? .7 : .34), [b, 1], { n: 10, rings: 2, tone: .13 + .05 * j * .4 + .18 * (rnd() - .5) + (j === 0 ? .14 : 0), lift: .8, keel: .12, wear: .7 }); } } } }
}
