// FX direction of "On suit une torche". ONE world: everything is a pure function of the global time t (seconds), so overlapping segments always agree.
import { rng, lerp, smooth, clamp } from '../lib/noise.js'; import { L } from '../layout.js'; import { EV, curve, camera } from '../path.js'; import { RAMPART_V2 } from '../props/anchors.js'; import { CHAIN_BREAK, WALL_DUST, deckPoint, bridgeAngle } from '../fortress/anchors.js';
const H = (n, s = 0) => { let x = Math.imul((n | 0) + 1, 374761393) ^ Math.imul((s | 0) + 7, 668265263); x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
const nrm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const basis = d => { const u = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; const x = nrm(cross(u, d)); return [x, cross(d, x)]; };
const pulse = (t, a, d) => t <= 0 ? 0 : smooth(0, a, t) * Math.exp(-Math.max(t - a, 0) / d);
export const WIND = [.9, .05, 1.5];                       // m/s, global: from the fortress toward us
export const GUNS = RAMPART_V2.map((g, i) => ({ p: g.muzzle, dir: nrm([g.dir[0] * .6, -.09, g.dir[2]]), t: EV.cannon[i], seed: i + 3 }));
export const HIT = { p: [7.35, 5.9, 71.95], n: [-.55, .12, .85], t: 10.75 }; // ball in the corner turret, high on the right of the street
export const CHAINS = CHAIN_BREAK;

// ---------- emitters (Ps = every active volume; Puffs.add culls against its box)
const put = (Ps, ...a) => { for (const P of Ps) P.add(...a); };
// after the engulfing smoke, the space between us and the bridge stays CLEAR: smoke only high up and at the far left / right
const clear = (x, y, z, t) => { const k = smooth(13.45, 13.9, t); return k <= 0 ? 1 : 1 - k * (1 - Math.max(smooth(13, 20, Math.abs(x)) * smooth(19, 9, z), smooth(19, 26, y) * smooth(6, 13, Math.abs(x) + (y - 19) * .5))); };
// black powder: hot jet -> rolling front -> bank that sinks along the walls and spreads over the court, sheared by the wind
export function gunsmoke(Ps, a, g) { const t = a + g.t;
  if (a <= 0) return; const { p, dir, seed } = g, n = 170, r = rng(seed * 7919 + 13), [X, Y] = basis(dir), out = Math.sign(p[0]), sp = Math.abs(p[0]) < 6 ? 2.4 : 1;
  for (let i = 0; i < n; i++) { const u = (i + .5) / n, h = [r(), r(), r(), r(), r(), r(), r(), r()], late = i % 4 === 0, b = a - (late ? .08 + 1.7 * h[7] * h[7] : u * .10); if (b <= 0) continue; // a quarter keeps leaking from the bore and ties the bank to the wall
    const heavy = h[0] < .72, s = (late ? 1 + 5.5 * h[5] : 1.2 + 20 * Math.pow(u, 1.1)) * (.7 + .6 * h[1]) * (1 - Math.exp(-b * lerp(6.5, 3.6, u))), rr = (.55 + 2.3 * (1 - Math.exp(-b * 5)) + 1.7 * Math.pow(b, .70)) * (.55 + .85 * h[6]);
    const R = (.15 + .19 * s + 1.5 * Math.log1p(b * 2)) * Math.sqrt(h[3]), an = h[2] * 6.283 + b * .5 * Math.exp(-b * .5) * (h[4] - .5) * 4; let q = [0, 1, 2].map(k => p[k] + dir[k] * s + (X[k] * Math.cos(an) + Y[k] * Math.sin(an)) * R);
    const w = smooth(.1, 2, b), bb = Math.max(b - .28, 0); let vy = 0;
    if (heavy) { const T = 2.0 + 1.3 * h[4], e = 1 - Math.exp(-Math.pow(bb / T, 1.7)), F = 30 * e; vy = -1; const gnd = q[2] < 16 ? -4 : 0, y = q[1] - F; const land = smooth(3, -3, y - gnd - rr * .6); q[1] = Math.max(y, gnd + rr * (.35 + .5 * h[7])); q[0] += out * (F / 30) * (2 + 6 * h[5]) * sp + (h[7] - .5) * 12 * land * (1 - Math.exp(-bb * .3)); q[2] = lerp(q[2], lerp(1.5, 12, h[5]), smooth(0, .8, e) * .55) + land * (3 + 17 * h[2]) * (1 - Math.exp(-Math.max(bb - T * .8, 0) * .5)) + WIND[2] * .5 * bb; q[0] += WIND[0] * .4 * bb; }
    else { q[0] += WIND[0] * b * w * 1.1 + (h[5] - .5) * 1.4 * b; q[1] += (.55 * h[7] - .1) * b * w; q[2] += WIND[2] * b * w * (1.1 + 1.3 * h[4]); }
    const mid = smooth(10, 5.5, Math.abs(q[0])) * smooth(13.2, 13.8, t) * smooth(27, 19, q[1]); // keep the gate readable for the fall of the bridge
    const sg = 5.2 * Math.min(1, Math.pow(1.25 / rr, 1.1)) * smooth(0, .03, b) * (1 - smooth(6, 11, b)) * (1 - .95 * mid) * clear(q[0], q[1], q[2], t); const k1 = Math.exp(-b * 1.6);
    put(Ps, q[0], q[1], q[2], rr, sg, sg * .05, sg * .02, 1.1 * Math.exp(-b / (.05 + .12 * h[3])) * (1 - .4 * u), seed * 3 + i * 1.37, i + (h[4] > .5 ? 1 : -1) * (.9 * (1 - Math.exp(-b * .9)) + .15 * b), .95, .16, dir[0] * 1.3 * k1, dir[1] * 1.3 * k1 + vy * .55 * w, dir[2] * 1.3 * k1); }
}
// old smoke hanging and drifting over the court, past us. Seamless in t.
export function banks(Ps, t, k) {
  if (k <= .002) return; const r = rng(17); for (let i = 0; i < 120; i++) { const h = [r(), r(), r(), r(), r(), r()], len = 74, z = 8 + ((h[0] * len + (t + 20) * WIND[2] * (.8 + .9 * h[1])) % len), side = h[2] < .5 ? -1 : 1, x = side * (6 + 22 * Math.pow(h[3], .8)) + Math.sin(t * .3 + i) * 1.2 + WIND[0] * .3 * (t - 14), R = 1.5 + 2.6 * h[4], hi = i % 4 === 0 ? 7 + 9 * h[5] : 0, e = smooth(8, 16, z) * smooth(82, 72, z);
    const cl = clear(x, R + hi, z, t); put(Ps, x, R * (.45 + .5 * h[5]) + hi, z, R, .15 * k * e * cl * (.4 + 1.1 * h[1]), .02 * k * e * cl, 0, 0, i * 3.7, t * .22 * (i & 1 ? 1 : -1) + i, 1.05, .30, .9 * (h[5] - .3), 0, .9); }
  for (let i = 0; i < 26; i++) { const h = [r(), r(), r(), r()], len = 60, z = 14 + ((h[0] * len + (t + 20) * WIND[2] * 1.5) % len), x = (h[1] - .5) * 11, R = .9 + 1.1 * h[2], e = smooth(14, 22, z) * smooth(74, 64, z); put(Ps, x, 3.6 + 2.6 * h[3], z, R, .075 * k * e * (1 - smooth(13.5, 13.9, t)), 0, 0, 0, i * 5.1, t * .4 + i, 1.15, .32, .5, 0, 1.3); } // veils passing just over the heads
}
// dust falling along a wall in thin torn curtains
export function curtain(Ps, a, { p, w = 4, h = 18, n = 16, d = .5, seed = 1, z = .6, r0 = .35 }) {
  if (a <= 0 || a > 9) return; const r = rng(seed * 91 + 3); for (let i = 0; i < n; i++) { const u = [r(), r(), r(), r()], b = a - u[0] * .5; if (b <= 0) continue; const v = 2.2 + 4.5 * u[1], y = Math.min(v * b * (1 - Math.exp(-b * 2)), h), R = r0 * (.7 + .8 * u[2]) + .42 * Math.pow(b, .8); put(Ps, p[0] + (u[3] - .5) * w + WIND[0] * .25 * b, p[1] - y, p[2] + z * u[2] + .25 * b, R, 0, d * Math.min(1, .5 / R) * smooth(0, .1, b) * (1 - smooth(2.5, 6, b)), 0, 0, seed + i * 1.9, b + i, 1.0, .32, 0, -1.6, 0); }
}
export function burst(Ps, t, o) {
  if (t <= 0) return; const { p, dir = [0, 1, 0], R = 3, scale = 1, n = 40, w = 0, d = 2, s = 0, seed = 1, wind = WIND, k = 3, sink = .3, ground = 0, life = 14, wide = .9, heat = 0, box = [0, 0, 0] } = o; const [X, Y] = basis(dir), r = rng(seed * 31 + 5), f0 = 1 - smooth(life * .45, life, t);
  for (let i = 0; i < n; i++) { const a = r() * 6.283, z = r(), h = wide * Math.sqrt(1 - z * z), v = R * (.2 + .9 * r()), e = 1 - Math.exp(-t * k * (.6 + .8 * r())), rad = scale * (.15 + .55 * e + .22 * Math.log1p(t * 1.5)) * (.6 + .8 * r()); const b = box.map(x => (r() - .5) * 2 * x), D = [0, 1, 2].map(j => dir[j] * z + (X[j] * Math.cos(a) + Y[j] * Math.sin(a)) * h), st = 1.1 * Math.exp(-t * 2.5);
    const q = [0, 1, 2].map(j => p[j] + b[j] + D[j] * v * e + wind[j] * .4 * t); q[1] = Math.max(q[1] - sink * t * t * .35 / (1 + t), ground + rad * .35); const f = f0 * smooth(0, .04, t) * Math.min(1, Math.pow(.5 * scale / rad, 1.2));
    put(Ps, ...q, rad, w * f, d * f, s * f, heat * Math.exp(-t / .08), seed + i * 1.9, t * (1 + r()) * (i & 1 ? 1 : -1) * Math.exp(-t * .3), .95, .30, D[0] * st, D[1] * st, D[2] * st); }
}
// the drawbridge hits the stone: a wall of dust with a rolling front that races along the ground and climbs. Reaches z ~ 53 at slam + .55 s
// the bank of cannon smoke that rolls over the camera (12.9 s), and its rags leaving in the court (13.6 .. 14.2 s)
const rollZ = t => 20 + 59 * Math.pow(clamp((t - 10.95) / 2.1), 1.15);
export function roll(Ps, t) {
  if (t < 10.9 || t > 14.3) return; const r = rng(1212), zf = rollZ(t), k = smooth(11.0, 11.7, t) * (1 - smooth(13.3, 13.55, t)); if (k > 0) for (let i = 0; i < 320; i++) { const h = [r(), r(), r(), r(), r(), r()], la = Math.pow(h[0], .8), z = zf - la * 34 + 2.5 * Math.sin(h[1] * 25), x = (h[1] - .5) * 54, top = (8 + 7 * smooth(20, 60, zf)) * (.55 + .45 * Math.sin(h[1] * 14 + 2)) * (1 - .55 * smooth(.2, 0, la)), R = (1.6 + 2.9 * h[2] * h[2]) * (.8 + .2 * k), y = top * Math.pow(h[3], .9), e = smooth(-1, 1, z - 6);
    put(Ps, x, Math.max(y, R * .4), z, R, 2.6 * k * e * (.35 + h[4]), .05 * k * e, .03 * k * e * h[5], 0, i * 2.3, (la < .3 ? -1 : -.5) * t * 1.1 + i, .95, .18, 0, .25, .5, zf); }
  const q = smooth(13.3, 13.5, t) * (1 - smooth(13.75, 14.2, t)); const r2 = rng(77); if (q > 0) for (let i = 0; i < 60; i++) { const h = [r2(), r2(), r2(), r2()], z = 12 + 22 * h[0] + (t - 13.6) * (5 + 6 * h[3]), x = (h[1] - .5) * 24, R = 1.1 + 1.7 * h[2]; put(Ps, x * (1 + (t - 13.5) * .5), .5 + 8 * h[3], z, R, .5 * q * (.3 + h[1]), .03 * q, 0, 0, 300 + i * 2.7, t * 1.8 + i, 1.1, .31, x > 0 ? .5 : -.5, .2, 1.2); } }
export const front = a => 42 * clamp(a, 0, 1.2); // m from the deck tip; reaches the camera ~.30 s after the slam
// distance travelled by the dominant front: the fine noise is carried with it, otherwise the texture boils
export const carry = (t, near) => (near ? rollZ(Math.min(t, 13.05)) : 0) + .8 * front(clamp(t - EV.slam, 0, .45));
export function slam(Ps, a, k = 1) {
  if (a <= 0) return; const r = rng(4711), D = front(a);
  for (let i = 0; i < 300; i++) { const h = [r(), r(), r(), r(), r(), r()], la = i % 3 ? Math.pow(h[0], .55) : h[0], bo = (1 - la) * .06, b = a - bo; if (b <= 0) continue; const F = D * la, x = (h[1] - .5) * 2 * (4.4 + F * .62), top = (2.0 + F * .34 + 6.5 * (1 - Math.exp(-b * 9))) * (la > .85 ? .70 : 1.15), y = -.2 + top * Math.pow(h[2], 1.1), R = (.8 + F * .062 + 1.5 * (1 - Math.exp(-b * 5))) * (.65 + .7 * h[3]); const z = 11.0 + F - Math.pow(Math.abs(x) / (6 + F), 2) * F * .45 + (h[4] - .5) * 2;
    const sg = 4.6 * k * Math.min(1, Math.pow(1.1 / R, .9)) * smooth(0, .03, b); put(Ps, x, Math.max(y, -.3 + R * .35), z, R, sg * .10, sg, 0, 0, i * 1.3, -(F / Math.max(R, .5)) * .35 + i, 1.2, .30, x / (6 + F) * 1.6, .5 + .9 * h[2], 1.5 * Math.exp(-b * .8), D); }
  { const q = rng(913); for (let i = 0; i < 90; i++) { const h = [q(), q(), q(), q()], u = (Math.floor(i / 9) + .5) / 10, sd = i / 9 | 0, e = 1 - Math.exp(-a * 7), l = (i % 9) / 9, sp = (6 + 11 * h[0]) * e * (.15 + l), side = sd > 7, dx = side ? (sd & 1 ? 1 : -1) : (u - .4) * 1.2, x0 = side ? dx * 4.3 : (u / .8 - .5) * 8.2, z0 = side ? 3 + 7 * h[1] : 11.3; const R = (.22 + .13 * sp) * (.7 + .6 * h[2]); // jets squeezed out from under the edges
    put(Ps, x0 + dx * sp * .8, Math.max(R * .4, .15 + sp * .30 * h[3] - 1.5 * a * a), z0 + (side ? .1 : 1) * sp, R, 0, 3.6 * k * smooth(0, .02, a) * Math.exp(-a * 1.6) * Math.min(1, .8 / R), 0, 0, 1500 + i, i + a * 3, 1.25, .30, dx * 2.4, .5 + h[3], side ? 0 : 2.6); } }
  for (let i = 0; i < 110; i++) { const h = [r(), r(), r(), r(), r()], s = i & 1 ? 1 : -1, e = 1 - Math.exp(-a * (2.6 + 2 * h[0])), F = (2 + 13 * h[1]) * e, R = (.35 + 1.9 * e + .5 * a) * (.65 + .7 * h[2]), z = lerp(-2, 11.4, h[3]); const sg = 2.8 * k * Math.min(1, Math.pow(.8 / R, 1)) * smooth(0, .03, a); put(Ps, s * (4.2 + F), -.4 + (1 + F * .75) * h[4] + e * 2.2 * h[4], z + (h[2] - .5) * 3 * e, R, sg * .12, sg, 0, 0, 700 + i * 1.7, s * F * .6 + i, .95, .30, s * .8 * (1 - e), .7 * e, 0); }
}
// what is left of the dust on the bridge and in the gate: torn curtains drifting apart
export function curtains5(Ps, t) {
  const k = smooth(17.6, 18.2, t) * (1 - smooth(18.8, 21.4, t) * .93); if (k < .01) return; const r = rng(88), a = t - 17.3; for (let i = 0; i < 92; i++) { const h = [r(), r(), r(), r(), r(), r()], R = (1.0 + 1.7 * h[0]) * (1 + .10 * (a - 1)), z = -15 + 29 * h[1] + (a - 1.2) * (.9 + h[2]), x = (h[3] - .5) * (z < -2 ? 8 : 15) + (h[4] - .5) * 1.2 * a, y = .2 + 7.5 * Math.pow(h[5], 1.3) - .12 * a; const thin = 1 - smooth(18.4 + 1.0 * h[2], 19.1 + 1.4 * h[2], t) * .92;
    put(Ps, x, y, z, R, .05 * k * thin, .48 * k * thin * (.4 + h[4]), 0, 0, i * 2.9, t * .55 * (i & 1 ? 1 : -1) + i, 1.15, .30, .3, .9, .2); }
}

// ---------- continuous world parameters, T1..T5
const C = {
  haze: curve([[0, .0026], [3, .0026], [6, .0022], [10, .0017], [13, .0011], [17, .0011], [18.5, .0045], [20, .0032], [21.7, .003]]),
  dust: curve([[0, .021], [2.2, .022], [3.6, .013], [6, .0085], [10, .0045], [13, .0035], [17, .004], [17.8, .022], [18.6, .020], [20, .008], [21.7, .006]]),
  dustH: curve([[0, 5.2], [3, 5.0], [5, 3.6], [10, 3.0], [17, 2.6], [18.5, 6], [21.7, 5]]),
  dustF: curve([[0, 0], [1.6, .05], [4, .8], [5, 1], [30, 1]]),
  dustC: curve([[0, [.78, .82, 1.0]], [5, [.70, .78, .96]], [10, [.70, .74, .84]], [14, [.70, .68, .66]], [18, [.70, .68, .64]], [30, [.70, .68, .64]]]),
  r0: curve([[0, 60], [2, 30], [3.6, 12], [18, 12], [18.6, 5], [30, 5]]), r1: curve([[0, 420], [2, 220], [3.6, 75], [12, 80], [17, 75], [18.6, 24], [30, 24]]),
  fogSun: curve([[0, [1, .64, .40]], [8, [1, .66, .40]], [14, [1, .74, .50]], [18.5, [1, .86, .68]], [21, [1, .88, .70]]]), fogAmb: curve([[0, [.40, .46, .74]], [4, [.26, .33, .56]], [6, [.23, .30, .50]], [12, [.26, .32, .46]], [17, [.30, .34, .40]], [21, [.28, .31, .37]]]),
  tmax: curve([[0, 520], [2, 300], [3.6, 120], [10, 110], [17, 100], [18.6, 40], [21.7, 40]]),
  gain: curve([[0, 1], [3, .8], [5, .52], [10, .55], [15, .66], [18, .5], [21, .5]]), hs: curve([[0, .45], [3, .38], [5, .24], [10, .26], [15, .30], [18.6, .34], [21, .40]]),
};
// the two swallowings: cannon smoke (engulf) and dust (slam). Both segments show the same thing there
export const V1 = curve([[12.40, 0], [12.60, .006], [12.75, .020], [12.87, .065], [12.97, .22], [13.05, .8], [13.12, 2.4], [13.18, 3], [13.46, 3], [13.56, 1.4], [13.68, .45], [13.82, .17], [13.98, .078], [14.16, .040], [14.38, .018], [14.62, .006], [14.9, 0]]);
export const V2 = curve([[17.54, 0], [17.60, .5], [17.66, 2.3], [17.73, 3], [18.42, 3], [18.56, 1.5], [18.72, .45], [18.95, .12], [19.15, .035], [19.4, 0], [20.6, 0]]);
export const VEIL = t => t > 12.40 && t < 14.9 ? Math.max(V1(t), 0) : t > 17.54 && t < 19.4 ? Math.max(V2(t), 0) : 0;
export const hush = t => Math.max(smooth(12.9, 13.05, t) * (1 - smooth(13.62, 13.95, t)), smooth(17.52, 17.68, t) * (1 - smooth(18.45, 19.1, t))); // only THE torch survives in there
export const veilC = t => { const e = t < 15, k = e ? 1 : smooth(17.40, 17.52, t) * (1 - .25 * smooth(18.4, 19.2, t)); return e ? [.150 * k, .134 * k, .118 * k] : [.100 * k, .085 * k, .067 * k]; };
const veilS = t => t < 15 ? [.32, .21, .11] : [.05, .038, .025].map(v => v * smooth(17.40, 17.52, t));
const inK = curve([[12.5, 1], [13.0, .35], [13.7, .35], [14.2, 1], [17.2, .8], [17.34, .34], [17.6, .24], [18.6, .35], [19.6, 1]]), ambK = curve([[16.8, 1], [17.34, 2.8], [17.44, 5.5], [17.62, 6], [17.8, 2.4], [18.6, 1.8], [19.4, 1.0], [20, 1.0]]), clampT = (f, a, b) => t => f(Math.min(Math.max(t, a), b)); const inK_ = clampT(inK, 12.5, 19.6), ambK_ = clampT(ambK, 16.8, 20);
const gateK = t => { const k = t < EV.fall ? 0 : t < 17.6 ? .020 * smooth(EV.fall + .1, EV.fall + .7, t) : t > 18.3 ? .024 * smooth(18.3, 19, t) * (1 - smooth(20.2, 20.9, t)) : 0; return [t < 17.6 ? bridgeAngle(t) : 0, k, 0, 0]; };
const world = t => ({ inK: inK_(t), ambK: ambK_(t), dustV: [.76, .70, .61],  haze: C.haze(t), hazeH: 45, hazeN: .55, hazeC: [1, .96, .90], hazeR: [C.r0(t), C.r1(t)], dust: C.dust(t), dustH: C.dustH(t), dustF: C.dustF(t), dustC: C.dustC(t), fogSun: C.fogSun(t), fogAmb: C.fogAmb(t), tmax: C.tmax(t), g: .72, veil: [VEIL(t), ...veilC(t)], veilS: veilS(t), gate: gateK(t), tear: smooth(17.25, 17.32, t) * (1 - smooth(17.7, 17.9, t)),
  hazeSun: C.hs(t), sky: { gain: C.gain(t), dawn: 1, cov: 0, dark: .55, dens: .010, cirrus: .7, glow: .55, H0: 1200, H1: 2050, scale: 1.5, seed: 0, flam: .35, speed: .6 } });
// the volumes: [front of the fortress + court], [fine box around the camera]
const FRONT = { size: [72, 50, 96], min: [-36, -6, -14], dims: [152, 108, 208], q: [.42, .058, .07, .50] }, COURT = { size: [76, 50, 50], min: [-38, -6, -14], dims: [196, 128, 128], q: [.36, .072, .07, .80] }, NEAR = { size: [20, 9, 30], min: [0, 0, 0], dims: [120, 56, 176], q: [.17, .20, .06, .85], near: 1 }, GATE = { size: [19, 13, 33], min: [-9.5, -1, -17], dims: [128, 88, 224], q: [.17, .20, .06, .85] };
function cannons(t, Ps, F, out) {
  for (const g of GUNS) { const a = t - g.t; if (a <= 0) continue; gunsmoke(Ps, a, g); curtain(Ps, a - .05, { p: [g.p[0], 24.5, Math.abs(g.p[0]) > 8 ? .2 : -2.4], w: 8, h: 24, n: 18, d: .42, seed: g.seed * 5 });
    const k = pulse(a, .012, .075); if (k > .004) { const M = g.p, D = g.dir; for (let q = 0; q < 3; q++) { const e = 1 - Math.exp(-a * 40), A = [D[0] * 9 + (q - 1) * 3.2, D[1] * 9 + [1.6, 3.4, .6][q], D[2] * 9].map(x => x * e * [.8, 1, .7][q]); F.flame(M, A, [1.5, 2.1, 1.3][q] * (.5 + .5 * e), 16 * k, 0, 9, a * 3 + q * 5 + 2, g.seed * 5 + q * 3, { steps: 7 }); } F.flame(M.map((x, i) => x + D[i] * 2), [0, 0, 0], 34, 14 * k, 3, 0, 0, 1);
      out.flash.push([M[0] + D[0] * 3, M[1] + .8, M[2] + 4.5, 30000 * k, 1, .78, .52]); } }
  // the flash also lights the street from above (bounce on smoke and walls)
}
function chains(t, Ps, F, out) { for (let i = 0; i < WALL_DUST.length; i++) for (const [t0, d] of [[EV.chainL, .30], [EV.chainR, .34], [EV.slam + .02, .55]]) curtain(Ps, t - t0 - .04 * i, { p: WALL_DUST[i], w: 2.2, h: 15, n: 7, d, seed: 400 + i * 3 + t0 * 7 | 0, z: .5, r0: .22 }); for (const [i, c] of CHAINS.entries()) { const a = t - c.t; if (a <= 0 || a > 6) continue; burst(Ps, a, { p: c.p, dir: [0, -.3, 1], R: 3.2, scale: 1.1, n: 22, d: .8, w: .05, seed: 5 + i, k: 5, sink: .8, life: 3.5, ground: -9 }); const k = pulse(a, .006, .05); if (k > .01) { F.flame(c.p, [0, 0, 0], .55, 30 * k, 2, 2, a * 3 + i, 7 + i); F.flame(c.p, [0, 0, 0], 3, 3 * k, 3, 0, 0, 1); out.flash.push([c.p[0], c.p[1], c.p[2] + 1.2, 420 * k, 1, .62, .28]); } }
  const a = (t - EV.fall) / (EV.slam - EV.fall); if (a > 0 && t < EV.slam + .4) { const r = rng(61); for (let i = 0; i < 44; i++) { const h = [r(), r(), r(), r()], lag = .03 + .20 * h[0], u = clamp(a - lag, 0, 1), th = (1 - u) * 1.5, q = 5 + 9 * h[1], e = smooth(0, .25, u), R = .45 + .9 * h[2] + .5 * a, D = deckPoint((h[3] - .5) * 9.2, q, EV.fall + u * (EV.slam - EV.fall), .5 + R * .4); put(Ps, ...D, R, 0, .30 * e * (.4 + h[2]), 0, 0, i * 3.1, a * 4 + i, 1.05, .32, 0, 1.2 * Math.cos(th), 1.2 * Math.sin(th)); } } }
const street = (seg, o = {}) => () => ({ px: 24, vols: [seg === 'court' ? COURT : FRONT, NEAR], refill: 1, torches: true, at: world, birds: o.birds,
  sparks: [...CHAINS.map((c, i) => ({ o: c.p, t: c.t, n: 420, dir: [0, -.25, .55], v: 8, spread: .75, life: 1.3, ground: -7, size: .012, bright: 60, seed: 11 + i, dt: .05 }))],
  debris: [{ o: HIT.p, t: HIT.t, n: 90, dir: [-.5, .35, .8], v: 5.5, spread: 5, size: .075, ground: .02, color: [.30, .26, .21], jit: [.6, 1.0, .6], seed: 8 }, { o: [HIT.p[0], HIT.p[1] + 1.6, HIT.p[2]], t: HIT.t + .03, n: 50, dir: [-.4, .5, .6], v: 3.2, spread: 3.2, size: .09, ground: .02, color: [.17, .15, .15], long: 1.7, jit: [1.2, .5, 1.2], seed: 9 }, { o: [0, .3, 11], t: EV.slam, n: 110, dir: [0, .55, .8], v: 11, spread: 9, size: .07, ground: .02, color: [.30, .22, .14], long: 3.2, jit: [8, .2, 1.5], seed: 28 }, { o: [0, .4, 11.6], t: EV.slam, n: 150, dir: [0, .75, 1.5], v: 13, spread: 5, size: .10, ground: .02, color: [.20, .14, .09], long: 5, jit: [8.6, .2, .6], seed: 53 }, { o: [0, .3, 11.8], t: EV.slam, n: 300, dir: [0, .62, 1.7], v: 30, spread: 9, size: .042, ground: .02, color: [.30, .23, .15], long: 9, jit: [8.8, .2, .8], seed: 54 }],
  setup(tools) { this.ch = chimneys(tools.ctx); },
  near(t) { const c = camera(seg, t).pos; return [c[0] - 10, Math.max(-.4, c[1] - 4.2), c[2] - 26.5]; },
  frame(t, time, Ps, F, out) {
    if (t < 9) ribbons(this.ch, t, F, 1 - smooth(4.5, 9, t));
    if (t > 9.9) { const P = t > 16.9 ? Ps : Ps; cannons(t, P, F, out); banks(P, t, smooth(11.6, 14.0, t)); roll(P, t); chains(t, P, F, out); 
      const h = t - HIT.t; if (h > 0) { burst(P, h, { p: HIT.p, dir: nrm(HIT.n), R: 4.2, scale: 1.25, n: 60, d: 3.6, w: .5, seed: 9, k: 5.5, sink: .7, life: 6, wide: .8 }); curtain(P, h - .1, { p: [HIT.p[0] - .5, HIT.p[1], HIT.p[2]], w: 1.6, h: 5.9, n: 24, d: 1.4, seed: 71, z: .8, r0: .3 }); }
      for (let i = 0; i < 4; i++) curtain(P, t - EV.cannon[i] - .16, { p: [i & 1 ? 8.2 : -8.0, 7.5, 73 - i * 1.7], w: .8, h: 7, n: 9, d: .5, seed: 40 + i, z: 3, r0: .16 }); // plaster shaken from the nearest houses
      slam(P, t - EV.slam, 1 - smooth(17.72, 17.85, t)); } } });
const chimneys = ctx => { const r = rng(4), all = (ctx.scene.getObjectByName('city')?.userData.chimneys || []).filter(c => Math.abs(c[0]) < 230 && c[2] < 215 && c[2] > -330 && !(Math.abs(c[0]) < 10 && c[2] > 100)), ch = []; if (all.length) for (let i = 0; i < 80; i++) { const c = all[Math.floor(r() * all.length)]; ch.push({ p: [c[0], c[1] + .3, c[2]], s: i * 13 + 1, big: r() }); } else while (ch.length < 60) { const x = -190 + r() * 380, z = -260 + r() * 460; if (Math.abs(x) < 40 && z < 84 && z > -100 || Math.abs(x) < 12) continue; ch.push({ p: [x, 17 + r() * 5, z], s: ch.length * 13 + 1, big: r() }); } return ch; };
function ribbons(ch, t, F, k, wind = [1.5, 0, .55], white = .85) { if (k <= 0) return; for (const c of ch) { const N = 9, life = 9 + 9 * c.big, da = life / N, fr = t / da - Math.floor(t / da), R = [], h = H(c.s, 1), h2 = H(c.s, 2); for (let j = -1; j < N; j++) { const a = Math.max((j + fr) * da, 0), g = 1 - Math.exp(-a / 3.5), wob = Math.sin((t - a) * .9 + c.s) * .5 + Math.sin((t - a) * 2.1 + c.s * 2) * .2; R.push([c.p[0] + wind[0] * a * g * (.8 + .4 * h) + wob * g * 1.2, c.p[1] + (1.5 + 1.2 * c.big) * 7 * (1 - Math.exp(-a / 7)), c.p[2] + wind[2] * a * g + wob * g, .32 + .16 * a + .012 * a * a, (t - a) * .8 + c.s, k * (.9 + 1.1 * h2) * smooth(0, .4, a) * (1 - smooth(life * .45, life * .92, a)) / (1 + .16 * a)]); } F.ribbon(R, c.s, white); } }
// motes of dust floating around the camera (wrapped box)
function motes(t, cam, F, light, { n = 260, box = 3.2, k = 1, amb = [.10, .09, .08] }) { for (let i = 0; i < n; i++) { const h = [H(i, 1), H(i, 2), H(i, 3), H(i, 4)], c = [cam.x, cam.y, cam.z], pos = tt => [0, 1, 2].map(j => { const o = h[j] * box * 2 + tt * (j === 1 ? -.05 + .12 * h[3] : (h[(j + 1) % 3] - .5) * .5) + Math.sin(tt * (.7 + h[3]) + i + j * 2) * .06; let d = (o - c[j]) % (box * 2); if (d < 0) d += box * 2; return c[j] - box + d; }); const p = pos(t), d2 = light ? (p[0] - light[0]) ** 2 + (p[1] - light[1]) ** 2 + (p[2] - light[2]) ** 2 : 1e9, D = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]), e = smooth(box, box * .7, D) * smooth(.4, .9, D), I = k * e * (light ? Math.min(light[3] * .030 / (d2 + .25), 5) : 0); const q = pos(t - .016); F.dot(p, q, .0009 + .0013 * h[3], 1, [I + amb[0] * k * e, I * .40 + amb[1] * k * e, I * .09 + amb[2] * k * e]); } }
export const SHOTS = {
  T1: street('street', { birds: [{ c: [6, 46, 120], v: [-3.5, .1, -4], R: 11, n: 24, size: 1.5, flap: 17 }, { c: [-22, 40, 30], v: [1, 0, 1], R: 17, n: 26, size: 1.7, w: .45, flap: 15 }, { c: [26, 58, 185], v: [-6, -.5, -7], R: 7, n: 10, size: 1.0, flap: 20 }] }),
  T2: street('street'), T3: street('street'), T4: street('court'),
  T5: () => ({ vols: [GATE], refill: 1, torches: true, at: world, frame(t, time, Ps, F, out) { curtains5(Ps, t); motes(t, time.cam, F, out.lights[0], { n: 220, k: smooth(18.8, 20, t) }); } }),
  T6: () => ({ vols: [], torches: true, cd: .42, col: [1, .60, .31], wind: [0, 0, 0], at: t => ({ haze: .0045, hazeH: 200, hazeN: .5, hazeC: [1, .95, .88], hazeR: [0, .1], dust: 0, dustH: 1, dustF: 1, dustC: [.7, .6, .48], fogSun: C6(t), fogAmb: [.16, .18, .24], tmax: 12, g: .55, hazeSun: 3.6, veil: [0, 0, 0, 0], sky: { cov: .2, dark: 0, dens: .01, cirrus: .4, glow: 1, H0: 1000, H1: 4300, seed: 1, flam: .2 } }),
    frame(t, time, Ps, F, out) { motes(t, time.cam, F, out.lights[0], { n: 340, box: 2.4, k: 1.2 }); } }),
  T7: () => ({ vols: [], torches: true, px: 26, pxt: t => lerp(26, 120, smooth(26, 28.2, t)), glowt: t => lerp(2.2, 9, smooth(26, 28.2, t)), flare: t => .75 * smooth(26.2, 28.2, t), papers: 90, setup(tools) { this.ch = chimneys(tools.ctx).slice(0, 46); },
    birds: [{ c: [22, 44, -40], v: [1.5, .2, 1], R: 20, n: 26, size: 1.5, w: .4, flap: 14 }],
    at: t => ({ hazeSun: .19, haze: .0024, hazeH: 22, hazeN: .6, hazeC: [1, .92, .86], hazeR: [40, 320], dust: .0075, dustH: 8, dustF: 0, dustC: [.72, .74, 1.0], fogSun: [1, .46, .18], fogAmb: [.17, .24, .60], tmax: 420, g: .70, veil: [0, 0, 0, 0], sky: { cov: 0, dark: .3, dens: .009, cirrus: .9, glow: 1.0, H0: 1300, H1: 4000, seed: 5, flam: .5, flam2: 1, deck: 1, speed: .8 } }),
    frame(t, time, Ps, F, out) { ribbons(this.ch, t + 40, F, .8, [-1.0, 0, .5], .75); } }),
};
const C6 = curve([[21, [.75, .80, .95]], [21.9, [1, .95, .86]], [22.5, [1, .90, .74]], [23.1, [1, .66, .32]], [23.7, [1, .36, .14]], [24.4, [1, .32, .12]]]);
export function generic() { return SHOTS.T2(); }
