import { V, lerp, smooth, clamp, vnoise } from './common.js';
export const FPS = 24;
const sh = (t, a, s = 1, f = 1.1) => V(vnoise(t * f, s, 0), vnoise(t * f, s, 9), vnoise(t * f, s, 19)).multiplyScalar(a);
// Courbe lisse et monotone passant par des clés [temps du film, valeur]
const track = keys => { const n = keys.length, d = keys.slice(1).map((k, i) => (k[1] - keys[i][1]) / (k[0] - keys[i][0])), m = keys.map((_, i) => i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return F => { if (F <= keys[0][0]) return keys[0][1]; if (F >= keys[n - 1][0]) return keys[n - 1][1]; let i = 0; while (F > keys[i + 1][0]) i++; const h = keys[i + 1][0] - keys[i][0], t = (F - keys[i][0]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * keys[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * keys[i + 1][1] + (b - a) * h * m[i + 1]; }; };
const track3 = keys => { const c = [1, 2, 3].map(i => track(keys.map(k => [k[0], k[i]]))); return F => c.map(f => f(F)); };

// ---------- UN SEUL MONDE CONTINU : tout dépend du temps du film F, jamais du plan ----------
// Plans : 0 immensité | 4 barque | 7,5 dessus | 12 épaule | 17 mur | 23 crête | 27 émergence | 32,5 oeil | 36,5 gueule | 38,5 noir | 39,5
export const SEA0 = 61;
export const WORLD = {
  key: track3([[0, .86, .74, .50], [4, .72, .62, .43], [8, .54, .47, .34], [12, .38, .35, .27], [17, .28, .27, .21], [23, .23, .23, .19], [32, .19, .20, .175], [39, .16, .175, .155]]),
  amb: track3([[0, .042, .064, .086], [8, .044, .064, .082], [17, .037, .053, .067], [27, .032, .046, .058], [39, .028, .040, .051]]),
  ex: track([[0, 1.42], [8, 1.5], [12, 1.55], [17, 1.85], [27, 1.85], [39, 1.85]]), haze: track([[0, .0013], [12, .0019], [17, .0022], [27, .0027], [39, .0029]]),
  rain: track([[0, .0], [5, .06], [12, .32], [17, .75], [23, .95], [33, .8], [39, .8]]),
  sea: track([[0, .56], [7.5, .60], [12, .72], [17, .92], [24, .98], [28, .86], [33, .74], [39, .70]]), // hauteur de la houle
  boatZ: F => -.9 * (F < 8.6 ? F : 8.6 + .6 * (1 - Math.exp(-(F - 8.6) / .6))), pitchMax: track([[22.5, .40], [23.2, .66], [26.6, .66], [27.6, .40]]),
};
const ZB = -8.3; // position de la barque une fois l'homme à l'arrêt
const wS = track([[11.5, -178], [12, -168], [17, -80], [23, -25], [24.7, 1], [27, 42], [28.4, 76]]), wA = track([[11.8, 0], [13.4, 7], [17, 17], [23, 20], [24.7, 15.5], [27, 12.5], [28.2, 0]]), wL = track([[12, .30], [17, .50], [22.6, .52], [23.6, .14], [28, .10]]), wF = track([[12, 17], [17, 14], [22.6, 14], [23.6, 17.5]]), wB = track([[17, 36], [23, 32], [24.7, 24]]);
export const wave = F => { const A = wA(F); return A < .02 ? null : { A, s: ZB + wS(F), sf: wF(F), sb: wB(F), lean: wL(F), bend: .0008, c: 0, W: 170, tr: .14 }; };
// l'homme : il rame, s'arrête quand l'ombre passe, ne reprend jamais
const row = F => ({ row: 1.2 + 2.6 * Math.min(F, 9.2), amp: 1 - smooth(8.7, 9.5, F) });
// ---------- la bête : toujours de gauche à droite, puis à droite de la barque (repère barque) ----------
const swim = (x, z, y, dx, dz, w, t) => [0, 13, 26, 40, 56, 74, 92].map(d => V(x - dx * d + dz * w * Math.sin(d * .085 - t * 1.5), y + .9 * Math.sin(d * .08 - t * 1.4), z - dz * d - dx * w * Math.sin(d * .085 - t * 1.5)));
const EM = { X: 12.2, Z: -14.5 }; // point d'émergence : à droite de l'étrave, tout près
// u : temps depuis le début du plan 7 ; le plan 8 prolonge exactement le même mouvement
const rise = u => {
  const k = smooth(.95, 3.0, u), y = lerp(-14, 9.4, k), f = smooth(2.3, 4.2, u), dn = smooth(5.3, 8.3, u), br = .14 * Math.sin(u * 1.2) * dn, up = [V(EM.X - 2.6 * f, y, EM.Z + 2.4 * f), V(EM.X + 1.6, y - 2.4 + 1.6 * f, EM.Z - 1.6 + 1.0 * f), V(EM.X + 4.4, y - 8, EM.Z - 5), V(EM.X + 3.4, y - 18, EM.Z - 4), V(EM.X + 7, y - 32, EM.Z - 7), V(EM.X + 18, y - 46, EM.Z - 13), V(EM.X + 40, y - 58, EM.Z - 18)];
  const lo = [V(9.4, 3.0 + br, -8.9), V(13.7, 4.3 + br, -11.0), V(18.5, 2.2, -14.6), V(21.5, -7, -18.5), V(26, -21, -22), V(36, -35, -27), V(58, -47, -32)];
  const roar = smooth(2.75, 3.25, u) * (1 - smooth(4.7, 5.6, u)), op = smooth(7.3, 7.9, u), bl = smooth(9.0, 9.1, u) - smooth(9.13, 9.28, u); // l'oeil ne s'ouvre qu'au plan 8
  return { pts: up.map((p, i) => p.lerp(lo[i], dn)), jaw: .05 + .72 * roar + .02 * Math.sin(u * 23) * roar + .012 * Math.sin(u * 2), eye: 1.7, lid: .10 * roar + op * (1 - bl), gaze: [lerp(-.30, .24, smooth(8.0, 8.35, u)), -.12], roll: lerp(-.10, .10, dn), run: lerp(1.15, .7, dn), follow: 1 };
};
const L = (a, b, t) => a.clone().lerp(b, t);
export const SHOTS = [
  { name: 'immensite', dur: 4, man: (t, F) => ({ ...row(F), lan: .8 }), flashes: [],
    cam: (t, c) => ({ p: c.bs(t).add(V(lerp(-13, -8.5, t / 4), lerp(5.4, 4.6, t / 4), lerp(50, 38, t / 4))).add(sh(t, .12)), l: c.bs(t).add(V(3, 2.4, 0)), fov: 25, clear: 1.6 }) },
  { name: 'barque', dur: 3.5, man: (t, F) => ({ ...row(F), look: [.08 * Math.sin(t), 0], lan: .9 }), flashes: [],
    cam: (t, c) => ({ p: c.bs(t).add(V(lerp(-4.9, -4.2, t / 3.5), 1.5, lerp(3.3, 2.5, t / 3.5))).add(sh(t, .06, 2)), l: c.bs(t).add(V(.1, .80, -1.0)).add(sh(t, .05, 3)), fov: 36, clear: .7 }) },
  { name: 'dessus', dur: 4.5, clar: 3.6, micro: 1.5, turq: .5, foam: 1.5, man: (t, F) => { const k = smooth(1.7, 2.5, t); return { ...row(F), tilt: .46 * k, lean: -.12 * k, look: [-.75 * k + .5 * k * smooth(2.8, 4.2, t), -.55 * k] }; },
    beast: t => ({ pts: [0, 9, 18, 28, 40, 58, 92].map(d => { const w = (1.2 + d * .11) * Math.sin(d * .15 - t * 2.0), x = -35 + 17 * t - .92 * d, z = 13.5 - 7.2 * t + .39 * d; return V(x + .39 * w, -7.6 - .03 * d, z + .92 * w); }), jaw: .03, eye: 0, lid: 0, run: 0, follow: 1 }), flashes: [],
    cam: (t, c) => { const k = smooth(1.3, 4.3, t); return { p: c.bs(t).add(V(lerp(-4, .9, k), lerp(27, 8.2, k), lerp(13, 4.6, k))), l: c.bs(t).add(V(lerp(-1.5, .2, k), 0, lerp(-.4, -.5, k))), fov: 42 }; } },
  { name: 'epaule', dur: 5, man: (t, F) => ({ ...row(F), tilt: .46 * (1 - smooth(.2, 1.0, t)), look: [-.35 * (1 - smooth(.3, 1.1, t)), -.45 + .60 * smooth(.3, 1.3, t)], lean: .14 * smooth(2.4, 3.8, t) }), flashes: [{ t: 3.9, az: -.24, el: .30, p: 1.5, bolt: 1 }],
    cam: (t, c) => ({ p: c.bl(V(-2.45, 1.50, -.42), .6).add(sh(t, .03, 4)), l: c.bs(t).add(V(1.0, lerp(.9, 2.3, smooth(1.2, 4.6, t)), -14)), fov: 45, roll: -c.roll * .3, clear: .5 }) },
  { name: 'mur', dur: 6, clarT: t => .35 + 4.2 * smooth(1.50, 1.60, t) * lerp(1, .42, smooth(1.9, 3.1, t)) + 2.2 * smooth(3.70, 3.80, t) * (1 - .6 * smooth(4.3, 5.6, t)), man: (t, F) => ({ ...row(F), look: [-.1, .30], lean: .20 }),
    beast: (t, F) => { const w = wave(F), X = lerp(-15, 40, t / 6); return { pts: [0, 9, 18, 28, 40, 58, 92].map(d => V(X - d * .97, 9.4 + (.5 + .085 * Math.min(d, 40)) * Math.sin(d * .15 - t * 1.7) - .03 * d, w.s + lerp(3.6, .8, smooth(1.5, 6, t)) + .8 * Math.sin(d * .12 - t))), jaw: .12 + .10 * Math.sin(t * 1.3), eye: 3.2 * smooth(1.5, 1.6, t), lid: 1, gaze: [.1, 0], run: 0 }; },
    flashes: [{ t: 1.55, az: -.10, el: .22, p: 3.4, bolt: 1 }, { t: 3.75, az: .22, el: .22, p: 3.4, bolt: 1 }],
    cam: (t, c) => ({ p: c.bs(t).add(V(lerp(-6.6, -5.4, t / 6), lerp(5.6, 8.0, smooth(1.5, 4, t)), lerp(16.5, 14.5, t / 6))).add(sh(t, .10, 5)), l: c.bs(t).add(V(lerp(3.5, 3.0, t / 6), lerp(4.2, 4.6, t / 6), -30)).add(sh(t, .22, 6)), fov: lerp(43, 53, smooth(1.5, 6, t)), clear: .9 }) },
  { name: 'crete', dur: 4, face: .7, exK: 1.4, man: (t, F) => ({ ...row(F), look: [-.1, .2 - .3 * smooth(1.4, 2.4, t)], lean: .20 * (1 - smooth(1.2, 1.9, t)) - .22 * smooth(1.7, 2.5, t) }), flashes: [{ t: .85, az: 1.05, el: .30, p: 1.5 }, { t: 2.95, az: 2.15, el: .25, p: 1.9, bolt: 1 }],
    cam: (t, c) => { const k = smooth(1.6, 3.3, t); return { p: c.bs(t).add(L(V(-15, 4.6, 7.5), V(-10.5, 5.2, -10.5), k)).add(sh(t, .16, 11, 1.8)), l: c.bs(t).add(L(V(1.5, 1.2, .2), V(3.0, 2.2, 10), k)), fov: lerp(46, 50, k), clear: 2.2 }; } },
  { name: 'emergence', dur: 5.5, churn: 1, man: (t, F) => ({ ...row(F), look: [-.62 * smooth(.9, 1.5, t), .45 * smooth(1.2, 2.6, t)], lean: .24 * smooth(1.0, 1.6, t), tilt: -.12 * smooth(1.0, 1.7, t) }), beast: t => rise(t),
    flashes: [{ t: 3.35, az: -.42, el: .30, p: 3.2, bolt: 1 }, { t: 4.55, az: .62, el: .30, p: 1.7 }],
    cam: (t, c) => { const u = smooth(1.0, 3.0, t); return { p: c.bs(t).add(V(-2.6, 1.9, 10.4)).add(sh(t, .05 + .20 * smooth(1.0, 1.3, t) * smooth(4.0, 2, t) + .16 * smooth(2.8, 3.1, t) * smooth(5, 4.2, t), 7, 2.6)), l: c.bs(t).add(V(lerp(1.6, 4.4, u), lerp(1.7, 6.6, u), -10)), fov: lerp(46, 52, u), clear: .7 }; } },
  { name: 'oeil', dur: 4, churn: 1, man: (t, F) => ({ ...row(F), look: [-1.0, .45 - .30 * smooth(0, 2.4, t)], lean: .10, tilt: -.10 }), beast: t => rise(5.5 + t), flashes: [{ t: 2.35, az: -.65, el: .35, p: .9 }],
    cam: (t, c) => { const k = smooth(0, 2.7, t); return { p: c.bs(t).add(V(-3.9 + .22 * t, 1.75, 5.0 - .28 * t)).add(sh(t, .04, 8)), l: c.bs(t).add(V(lerp(2.6, 1.7, k), lerp(4.9, 2.1, k), -4.6)).add(sh(t, .05, 9)), fov: lerp(46, 38, k), clear: .6 }; } },
  { name: 'gueule', dur: 3, cut: 2, man: t => ({ hide: 1, row: 1.2 + 2.6 * 9.2, amp: 0, lan: (1 + 4 * smooth(.7, 1.8, t)) * (1 - smooth(1.79, 1.86, t)) }), flashes: [{ t: .92, az: 2.75, el: .35, p: 5.5 }, { t: 1.42, az: -2.8, el: .40, p: 6 }],
    beast: (t, F, c) => { const C = c.eye(t), m = V(-.60, -.10, .79).normalize(), op = smooth(.10, .95, t), d = lerp(lerp(15.0, 21.5, smooth(0, .85, t)), .4, Math.pow(clamp((t - .80) / 1.18), 1.6)), ph = .46 * op; // axe de la gueule braqué sur la caméra
      const ro = lerp(.12, .62, smooth(.2, 1.5, t)), s0 = V(0, 1, 0).cross(m).normalize(), u0 = m.clone().cross(s0), up0 = u0.multiplyScalar(Math.cos(ro)).addScaledVector(s0, Math.sin(ro)), f = m.clone().multiplyScalar(Math.cos(ph)).addScaledVector(up0, Math.sin(ph)), u = up0.clone().multiplyScalar(Math.cos(ph)).addScaledVector(m, -Math.sin(ph)); const J = C.clone().addScaledVector(m, -d).addScaledVector(f, -1.0).addScaledVector(u, .45);
      const b = V(.70, -.16, -.70), a = .25 + .75 * smooth(.95, 1.7, t); return { pts: [J, J.clone().addScaledVector(f, -5 - a), J.clone().addScaledVector(f, -8 - 5 * a).addScaledVector(b, 5 * (1 - a)), J.clone().addScaledVector(f, -8 - 10 * a).addScaledVector(b, 18 - 9 * a).add(V(0, -5, 0)), J.clone().addScaledVector(b, 38).add(V(0, -18, 0)), J.clone().addScaledVector(b, 58).add(V(0, -30, 0)), J.clone().addScaledVector(b, 88).add(V(0, -42, 0))], jaw: .06 + .98 * op, eye: 1.7, lid: 1, gaze: [.3, -.1], roll: ro, run: .7 }; },
    cam: (t, c) => ({ p: c.eye(t).add(sh(t, .03 + .10 * smooth(.9, 1.7, t), 12, 3)), l: c.eye(t).add(V(.60, .10 + .05 * smooth(.2, .9, t), -.79).multiplyScalar(10)), fov: lerp(50, 58, smooth(.8, 1.9, t)) }) },
];
{ let a = 0; for (const s of SHOTS) { s.f0 = a; s.F0 = a / FPS; s.n = Math.round(s.dur * FPS); a += s.n; } } export const TOTAL = SHOTS.reduce((a, s) => a + s.n, 0), END = TOTAL / FPS;
