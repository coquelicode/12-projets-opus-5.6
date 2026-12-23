// THE FILM IS ONE MOVE: everything follows the torch. Owner: director. Pure functions of the global time t (seconds, 0..30).
import { L } from './layout.js'; import { clamp, lerp, smooth, smoother } from './lib/noise.js';
// C1 curve through keys [[t, v], ...] (v number or array), finite-difference tangents limited to avoid overshoot
export function curve(keys) {
  const n = keys[0][1].length ?? 0, K = keys.map(k => [k[0], n ? k[1] : [k[1]]]), D = n || 1, M = K.map(() => new Array(D).fill(0));
  for (let i = 1; i < K.length - 1; i++) for (let d = 0; d < D; d++) { const a = (K[i][1][d] - K[i - 1][1][d]) / (K[i][0] - K[i - 1][0]), b = (K[i + 1][1][d] - K[i][1][d]) / (K[i + 1][0] - K[i][0]); M[i][d] = a * b <= 0 ? 0 : 2 * a * b / (a + b); }
  return t => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = clamp((t - K[i][0]) / h), u2 = u * u, u3 = u2 * u; const o = K[i][1].map((v, d) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * M[i][d] + (-2 * u3 + 3 * u2) * K[i + 1][1][d] + (u3 - u2) * h * M[i + 1][d]); return n ? o : o[0]; };
}
// ---- story beats (seconds). All modules and the sound use these.
export const EV = {
  torchLit: 0, join: 4.0, ignite: [4.6, 9.6],         // other torches light up one after the other in that range
  cannon: [10.2, 10.62, 11.15, 11.6], duck: 10.32, up: 12.0,
  engulf: [12.95, 13.70],                            // cannon smoke rolls over the camera: hides the jump street -> court (at the foot of the fortress)
  chainL: 15.0, chainR: 15.4, fall: 15.45, slam: 17.3, silence: [17.5, 18.5], rush: 18.65,
  gate: 20.45, door: 21.3, stair: [21.35, 24.0], top: 24.0, raise: 25.45, raised: 26.0, quote: 26.35, end: 30,
};
// ---- hero (torch bearer) root on the ground: {p:[x,y,z], h: heading (0 = -Z, PI/2 = +X), v: speed m/s}
const zStreet = curve([[-1, 99.4], [4, 90], [9.6, 79.0], [10.4, 77.8], [10.9, 77.5], [11.9, 77.3], [12.5, 75.6], [13.2, 71.0], [14.0, 65.0]]);
const xStreet = curve([[-1, .8], [4, .4], [10, .2], [13, -.6], [15.5, 0], [18.2, 0]]);
const zCourt = curve([[12.9, 38.5], [13.3, 35.6], [14.7, 22.6], [15.25, 19.2], [15.8, 18.2], [16.5, 18.0], [17.1, 18.7], [17.6, 19.1], [18.6, 19.1]]);
const xCourt = curve([[12.9, -.4], [15.5, .3], [18.6, .3]]);
const zBridge = curve([[17.3, 10.6], [18.5, 10.4], [19.0, 8.7], [20.45, -2.0], [20.95, -5.9], [21.35, -8.6], [21.7, -9.5], [22, -9.6]]);
const xBridge = curve([[17.3, 0], [19.6, 0], [20.5, -.4], [21.0, -1.3], [21.35, -3.2], [21.7, -5.8], [22, -8]]);
const hStair = curve([[21.2, -Math.PI / 2 - .35], [21.6, -Math.PI / 2 + .35], [22.4, .9], [23.2, 3.35], [23.9, 5.7], [24.3, 6.9]]);
const zTop = curve([[23.6, -1.0], [24.0, -2.9], [24.8, -6.6], [25.35, -8.45], [25.7, -8.6], [30, -8.6]]), yTop = curve([[23.6, 24.4], [24.05, 26], [24.75, 26], [25.2, 27.0], [25.4, 27.3], [30, 27.3]]);
const raw = {
  street: t => [xStreet(t), 0, zStreet(t)], court: t => [xCourt(t), 0, zCourt(t)], bridge: t => [xBridge(t), 0, zBridge(t)],
  stair: t => { const h = hStair(t), R = L.STAIR.rPath; return [-R * Math.cos(h), (h + Math.PI / 2) / (2 * Math.PI) * L.STAIR.risePerRev, -R * Math.sin(h)]; },
  top: t => [L.PLATFORM.x, yTop(t), zTop(t)],
};
export function hero(seg, t) {
  const f = raw[seg], p = f(t), e = .02, a = f(t - e), b = f(t + e), dx = b[0] - a[0], dz = b[2] - a[2], v = Math.hypot(dx, dz) / (2 * e);
  const h = seg === 'stair' ? hStair(t) : dz < 0 ? Math.atan2(dx, -dz) * smooth(.3, 1.5, v) : 0; return { p, h, v };
}
// nominal flame position (the crowd module places the hand/torch so that the flame is within a few cm of this)
const fy = curve([[0, 2.35], [10.2, 2.35], [10.7, 1.45], [11.8, 1.5], [12.4, 2.2], [15.6, 2.3], [16.5, 2.45], [20.5, 2.3], [21.4, 2.05], [24.2, 2.1], [25.3, 2.25], [26.0, 2.95], [30, 2.95]]);
const side = curve([[0, .34], [25.3, .34], [26, .14], [30, .14]]);
export function flame(seg, t) { const { p, h } = hero(seg, t), s = side(t), f = .30 * (1 - smooth(25.3, 26, t)); return [p[0] + Math.cos(h) * s + Math.sin(h) * f, p[1] + fy(t), p[2] + Math.sin(h) * s - Math.cos(h) * f]; }
// ---- camera: offsets in the hero frame (right, up, back) + look-at offsets
const off = curve([[-1, [44, 84, 160]], [0, [38, 70, 132]], [1.6, [16, 38, 74]], [2.8, [3.5, 13, 32]], [3.8, [.9, 3.6, 9.5]], [4.8, [.45, 1.95, 4.2]], [7, [-.55, 1.75, 3.5]], [9.6, [.7, 1.65, 3.7]], [10.8, [.9, .95, 3.1]], [11.8, [.7, 1.0, 3.2]], [12.8, [.3, 1.65, 3.6]], [14.6, [-.4, 1.6, 3.9]], [15.6, [-1.5, 1.0, 4.2]], [16.9, [-1.8, .85, 4.3]], [17.7, [-1.2, 1.4, 4.0]], [18.6, [-.3, 1.6, 3.6]], [20, [.35, 1.55, 3.5]], [21.2, [.3, 1.2, 2.3]], [21.8, [.3, 1.0, 1.9]], [23.8, [.3, .85, 1.9]], [24.3, [.35, .95, 2.3]], [25.4, [.9, 1.0, 3.7]], [26.0, [1.4, 1.1, 4.8]], [26.6, [2.4, 1.9, 8]], [27.6, [7.5, 9, 26]], [28.8, [15, 23, 60]], [30.4, [20, 32, 86]]]);
const look = curve([[-1, [-8, 14, -110]], [0, [-8, 14, -108]], [1.6, [-4, 9, -80]], [2.8, [-.5, 4, -45]], [4, [0, 4.6, -30]], [7, [0, 5.4, -28]], [9.8, [0, 6.2, -26]], [10.5, [0, 9.0, -26]], [11.6, [0, 5.0, -20]], [13.4, [0, 5.4, -24]], [15.0, [-.6, 7.6, -22]], [16.3, [-.8, 8.6, -21]], [17.15, [-.8, 5.6, -24]], [17.7, [-.4, 3.4, -22]], [19, [0, 3.2, -20]], [20.5, [0, 2.6, -14]], [21.4, [0, 2.2, -6]], [23.8, [0, 2.7, -5]], [24.4, [0, 3.0, -12]], [26, [1.4, 3.0, -20]], [27.4, [5, 5.5, -34]], [30.2, [8, 10.5, -42]]]);
const fovC = curve([[0, 30], [2.8, 34], [4.6, 38], [9.5, 31], [10.6, 36], [12.6, 40], [14.8, 45], [16.2, 50], [17.4, 47], [18.6, 43], [21.5, 52], [23.8, 52], [25.4, 42], [27.4, 44], [30, 42]]);
const kick = (t, at, amp, tau) => t < at ? 0 : amp * Math.exp(-(t - at) / tau);
export function shakeAmp(t) { return EV.cannon.reduce((s, c, i) => s + kick(t, c + .12, i ? .035 : .06, .22), 0) + kick(t, EV.chainL, .015, .15) + kick(t, EV.chainR, .02, .15) + kick(t, EV.slam + .05, .20, .38) + .010 * smooth(3.6, 4.6, t) * (1 - smooth(25.4, 27, t)); }
const wob = (t, k) => Math.sin(t * 7.1 + k) * .5 + Math.sin(t * 13.7 + k * 2.3) * .3 + Math.sin(t * 31.3 + k * 4.1) * .3;
export function camera(seg, t) {
  const H = hero(seg, t), o = off(t), l = look(t); let h = H.h, P = H.p, base;
  if (seg === 'stair') { // travel behind on the same helix, look at the torch
    const back = 1.12, tt = [21.2, 24.3]; let a = tt[0] - 1.2, b = t; const hs = hStair(t) - back; const R = 1.72; const pos = [-R * Math.cos(hs), (hs + Math.PI / 2) / (2 * Math.PI) * L.STAIR.risePerRev + 1.45, -R * Math.sin(hs)], f = flame(seg, t); void a; void b;
    base = { pos, target: [f[0], f[1] - .28, f[2]] };
  } else {
    const hc = seg === 'bridge' ? h * smooth(20.7, 21.6, t) * .8 : 0, c = Math.cos(hc), s = Math.sin(hc);
    const W = v => [P[0] + v[0] * c - v[2] * s, P[1] + v[1], P[2] + v[0] * s + v[2] * c]; base = { pos: W(o), target: W(l) };
  }
  // around the two hidden joints (into / out of the stair) the flame sits at the same place of the frame in both segments
  const lk = Math.max(smooth(20.75, 21.12, t) * (1 - smooth(21.7, 22, t)), smooth(23.45, 23.78, t) * (1 - smooth(24.25, 24.9, t)));
  if (lk > 0 && seg !== 'stair') { const f = flame(seg, t), g = [f[0], f[1] - .28, f[2]], q = hero('stair', t), hs = q.h - 1.12, R = 1.72, fs = flame('stair', t); const ps = [-R * Math.cos(hs), (hs + Math.PI / 2) / (2 * Math.PI) * L.STAIR.risePerRev + 1.45, -R * Math.sin(hs)];
    const a = -(q.h - H.h), c = Math.cos(a), s = Math.sin(a), d = ps.map((v, i) => v - fs[i]), w = [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c]; // stair camera relative to the flame, turned into this segment's heading
    base = { pos: base.pos.map((v, i) => lerp(v, f[i] + w[i], lk)), target: base.target.map((v, i) => lerp(v, g[i], lk)) }; }
  const A = shakeAmp(t), run = smooth(3, 7, H.v) * (seg === 'stair' ? .6 : 1) * (1 - lk), bob = [Math.sin(t * 9.2) * .035 * run, Math.abs(Math.sin(t * 9.2)) * .06 * run, 0], S = [wob(t, 1) * A + bob[0], wob(t, 5) * A + bob[1], wob(t, 9) * A * .4];
  const d = Math.hypot(...base.pos.map((v, i) => v - flame(seg, t)[i])), near = 1 - smooth(8, 25, d);
  return { pos: base.pos.map((v, i) => v + S[i]), target: base.target.map((v, i) => v + S[i] * lerp(i === 0 ? 6 : 4, 1, lk)), fov: fovC(t), roll: wob(t * .5, 3) * .008 + wob(t, 7) * A * .25, aperture: .022 * near, focus: d + .4, near: .08 };
}
