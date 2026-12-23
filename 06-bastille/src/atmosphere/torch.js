// THE torch and its sisters: flame, glow, trailing sparks, thin smoke, light. Pure functions of the global time t.
import { flame as pathFlame, hero as pathHero, EV } from '../path.js'; import { smooth, lerp } from '../lib/noise.js'; import { rng } from '../lib/noise.js';
const H = (n, s = 0) => { let x = Math.imul((n | 0) + 1, 374761393) ^ Math.imul((s | 0) + 7, 668265263); x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
const vn = (t, s) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return lerp(H(i, s), H(i + 1, s), u); }; // value noise 0..1
export const flick = (t, s) => .62 + .34 * vn(t * 5.5, s) + .30 * vn(t * 12.7, s + 9) + .16 * vn(t * 27, s + 17) - .06; // ~ .6 .. 1.35, mean ~1
// blast waves: 1 = calm, ~.1 = almost blown out
export function gust(t) { let k = 1, push = 0; for (const c of EV.cannon) { const a = t - c - .15; if (a < -.04) continue; const e = smooth(-.04, .04, a) * Math.exp(-Math.max(a - .06, 0) / .17); k *= 1 - .88 * e; push = Math.max(push, smooth(-.04, .03, a) * Math.exp(-Math.max(a, 0) / .24)); } const s = t - EV.slam - .50; if (s > -.05) { k *= 1 - .55 * smooth(-.05, .05, s) * Math.exp(-Math.max(s - .05, 0) / .22); push = Math.max(push, smooth(-.05, .03, s) * Math.exp(-Math.max(s, 0) / .3)); } return { k, push }; }
const COL = [1, .50, .22]; // light on people and stone (the flame itself is redder)
export function heroState(seg, t, api) { // {p, v, k(size/brightness), axis}
  const f = q => pathFlame(seg, q), p0 = f(t); let p = p0, sc = 1; const h = api?.(); if (h) { const q = h.pos || h.p || h; if (q && q.length >= 3) { p = [q[0], q[1], q[2]]; sc = h.scale ?? 1; } }
  const a = f(t - .03), b = f(t + .03), v = [0, 1, 2].map(i => (b[i] - a[i]) / .06), G = gust(t), big = 1 + .75 * smooth(EV.raise + .1, EV.raised + .1, t);
  return { p, off: [0, 1, 2].map(i => p[i] - p0[i]), v, k: G.k * sc, push: G.push, big, f };
}
// centre of the visible flame: same screen-aligned axis as the flame shader
const body = (p, A, cam, k) => { const L = Math.hypot(...A) || 1e-4, n = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], V = n([cam.x - p[0] - A[0] * .4, cam.y - p[1] - A[1] * .4, cam.z - p[2] - A[2] * .4]); let X = x(A.map(q => q / L), V); X = Math.hypot(...X) > .05 ? n(X) : n(x([0, 1, 0], V)); const Y = x(V, X), Lp = Math.max(A[0] * Y[0] + A[1] * Y[1] + A[2] * Y[2], L * .72); return p.map((q, i) => q + Y[i] * Lp * k); };
export function heroTorch(seg, t, api, F, out, o = {}) {
  const S = heroState(seg, t, api), { p, v, big } = S, k = S.k, fl = flick(t, 3), wind = o.wind || [.35, 0, .5];
  // axis: buoyant rise against the apparent wind
  const rise = 2.1 * (.35 + .65 * k), wx = wind[0] - v[0] + (vn(t * 2.3, 5) - .5) * 1.3, wz = wind[2] - v[2] + (vn(t * 2.1, 6) - .5) * 1.3 + S.push * 9, len = .84 * big * (.30 + .70 * k) * (.88 + .24 * vn(t * 6, 8)); const wl = Math.hypot(wx, wz), lean = Math.min(wl / rise, 1.9), st = Math.sqrt(1 + lean * lean), L = len * (1 + .22 * Math.min(lean, 1.5));
  const ax = [wx / Math.max(wl, 1e-3) * lean / st * L, L / st, wz / Math.max(wl, 1e-3) * lean / st * L], W = .165 * big * (.62 + .38 * k);
  F.flame([p[0], p[1] - .05, p[2]], ax, W, 1.75 * (.35 + .65 * k) * (.8 + .2 * fl) * (o.gain ?? 1), 0, 1.7 + 1.2 * Math.min(lean, 1.5), t + 20, 7, { up: 1, leak: 1.18, steps: 7 });
  const c = body([p[0], p[1] - .05, p[2]], ax, o.cam, .26); const I = (o.cd ?? 19) * big * k * fl;
  F.flame(c, [0, 0, 0], .34 * big, (o.glow ?? 1.1) * (.35 + .65 * k) * fl, 3, 0, 0, 1, { px: o.px ?? 15, leak: o.leak ?? 0, flare: o.flare ?? 0 });
  out.lights.push([c[0], c[1] + .03, c[2], I, ...(o.col || COL)]); out.hero = { ...S, c, I, ax };
  // embers torn off and left behind
  const rate = 46, tt = t * rate, k0 = Math.floor(tt); for (let j = 0; j < 80; j++) { const id = k0 - j, a = (tt - id) / rate, h = s => H(id, s), life = .35 + 1.5 * h(1) * h(1); if (a > life) continue; const tb = t - a, q = S.f(tb), g = gust(tb); if (h(2) > .55 + g.push) continue; const vv = [(h(3) - .5) * 1.1 + wind[0], 1.0 + 1.5 * h(4), (h(5) - .5) * 1.1 + wind[2] + g.push * 5];
    const pos = b => { const e = (1 - Math.exp(-b * 1.6)) / 1.6, w = Math.min(b * 1.6, 1); return [q[0] + S.off[0] + vv[0] * e + Math.sin(b * 9 + h(6) * 9) * .10 * w, q[1] + S.off[1] + .22 + vv[1] * e + Math.sin(b * 7 + h(7) * 9) * .06 * w, q[2] + S.off[2] + vv[2] * e + Math.cos(b * 8 + h(8) * 9) * .10 * w]; };
    const u = a / life; F.dot(pos(a), pos(Math.max(a - .016, 0)), .0016 + .0026 * h(9) * h(9), 34 * (1 - u) * (.45 + .55 * Math.sin(t * 40 * (.5 + h(10)) + id)) , [1, lerp(.42, .15, u), lerp(.12, .02, u)]); }
  // thin smoke: material left behind by the flame tip, carried by the wind
  const R = []; const NN = 13, da = .11, frac = t / da - Math.floor(t / da); for (let j = -1; j < NN; j++) { const a = Math.max((j + frac) * da, 0); const q = S.f(t - a), e = 1 - Math.exp(-a * 1.2); R.push([q[0] + S.off[0] + wind[0] * a + .10 * Math.sin((t - a) * 5.3) * e + (j < 1 ? ax[0] * .8 : ax[0] * .8 * Math.exp(-a)), q[1] + S.off[1] + ax[1] * .8 + (1.05 * a - .16 * a * a), q[2] + S.off[2] + wind[2] * a + .10 * Math.sin((t - a) * 4.1 + 2) * e + ax[2] * .8, .045 + .16 * a + .08 * a * a, t - a, (o.smoke ?? .42) * smooth(0, .22, a) * (1 - smooth(.55 * NN * da, (NN - 1) * da, a)) / (1 + a * .8)]); }
  F.ribbon(R, 11, .10);
  return S;
}
export function otherTorches(list, t, cam, F, out, { fwd = null, nl = 7, max = 60, cd = 8.5, smoke = 24, wind = [.35, 0, .5], dim = 1 } = {}) {
  if (dim < .02) return; const T = list.map((q, i) => { const p = q.pos || q; return { p, k: (q.scale ?? 1) * dim, s: q.seed ?? q.id ?? i, d: Math.hypot(p[0] - cam.x, p[1] - cam.y, p[2] - cam.z) }; }).filter(q => q.k > .02).sort((a, b) => a.d - b.d).slice(0, max);
  // light rule: a torch lights people only from beyond the hero's flame; near the camera or behind it, 15 % at most (no frontal orange wash)
  const dep = p => fwd ? (p[0] - cam.x) * fwd.x + (p[1] - cam.y) * fwd.y + (p[2] - cam.z) * fwd.z : 9, hd = out.hero ? dep(out.hero.c) : 3; for (const q of T) { const z = dep(q.p); q.lk = smooth(-.5, .8, z) * lerp(.15, 1, smooth(3.4, 5, q.d) * smooth(hd - .8, hd + .6, z)); }
  const C = T.filter(q => q.lk > .01), rank = new Map(C.map(q => [q, q.d / Math.sqrt(q.lk)]).sort((a, b) => a[1] - b[1]).slice(0, nl + 1)), dm = rank.size > nl ? [...rank.values()][nl] : 1e9;
  T.forEach((q, i) => { const { p, k, s } = q, fl = flick(t + s * 3.1, s | 0), len = .33 * k * (.85 + .3 * vn(t * 6 + s, s | 0)); const lx = wind[0] * .22 + (vn(t * 2.2, (s | 0) + 5) - .5) * .5, lz = wind[2] * .22 + (vn(t * 2, (s | 0) + 6) - .5) * .5; const ax = [lx * len, len, lz * len];
    F.flame([p[0], p[1] - .05, p[2]], ax, .082 * Math.sqrt(k), 1.0 * (.8 + .2 * fl), 0, 1.7, t + s * 1.7 + 9, (s * 5 + 2) % 89, { up: .5, leak: .74, steps: q.d < 12 ? 4 : 3 }); const gc = body([p[0], p[1] - .05, p[2]], ax, cam, .25);
    F.flame(gc, [0, 0, 0], .24, .5 * k * fl, 3, 0, 0, 1, { px: 7 }); const rk = rank.get(q); if (rk < dm) { const I = cd * k * fl * q.lk * (1 - smooth(dm * .72, dm, rk)); if (I > .02) out.lights.push([p[0] + ax[0] * .4, p[1] + .22, p[2] + ax[2] * .4, I, ...COL]); }
    if (i < smoke && t < 9.6) { const R = [], da = .16, fr = t / da - Math.floor(t / da), N = 9; for (let j = -1; j < N; j++) { const a = Math.max((j + fr) * da, 0); R.push([p[0] + ax[0] * .8 + wind[0] * a + .09 * Math.sin((t - a) * 5 + s) * a, p[1] + ax[1] * .85 + 1.0 * a - .13 * a * a, p[2] + ax[2] * .8 + wind[2] * a + .09 * Math.sin((t - a) * 4.2 + s * 2) * a, .045 + .17 * a + .06 * a * a, t - a + s, .10 * k * (1 - smooth(8.6, 9.6, t)) * smooth(0, .25, a) * (1 - smooth(.6 * N * da, (N - 1) * da, a)) / (1 + a)]); } F.ribbon(R, s * 3 + 1, .12); }
    for (let j = 0; j < 5; j++) { const rt = 3.2, tt = t * rt + H(j, s | 0) , id = Math.floor(tt) * 7 + j, a = (tt - Math.floor(tt)) / rt * 3, h = m => H(id, (s | 0) + m), life = .4 + .7 * h(1); if (a > life || q.d > 30) continue; const pos = b => [p[0] + (h(2) - .5) * .5 * b + wind[0] * b + .06 * Math.sin(b * 9 + h(3) * 9), p[1] + .25 + (1 + h(4)) * b, p[2] + (h(5) - .5) * .5 * b + wind[2] * b]; F.dot(pos(a), pos(Math.max(a - .016, 0)), .0022, 24 * (1 - a / life), [1, .32, .07]); } });
}
