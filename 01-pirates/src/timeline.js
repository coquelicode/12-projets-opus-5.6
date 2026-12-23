import { V, lerp, smooth, clamp } from './common.js';
export const FPS = 24, FRAMES = 360;
const ease = x => x * x * (3 - 2 * x);
// Chaque plan : images [f0,f1[, temps de simulation (ralentis possibles), caméra(s 0..1, T, contexte)
export const SHOTS = [
  { name: '1-ouverture', f0: 0, f1: 72, sim: s => 3.4 + s * 3.0, shake: .10,
    cam: (s, T, c) => ({ p: c.A.at(lerp(43, 36, s), lerp(1.8, 3.4, s), lerp(19, 15, s), true), t: c.A.at(lerp(5, 13, ease(s)), lerp(9, 9.5, s), lerp(-8, -16, ease(s)), true), fov: 38, roll: .02 }), focus: 'M' },
  { name: '2-batterie', f0: 72, f1: 110, sim: s => 6.5 + s * 1.55, shake: .45,
    cam: (s, T, c) => ({ p: c.A.at(lerp(-17.5, -16.2, s), lerp(4.6, 4.9, s), lerp(-9.6, -9.2, s)), t: c.A.at(2, 3.0, -7.2), fov: 32, roll: -.03 }), focus: 'A' },
  { name: '3-bordee', f0: 110, f1: 163, sim: s => 11.9 + s * 2.2, shake: .4,
    cam: (s, T, c) => ({ p: c.A.at(lerp(-24.5, -22.5, s), lerp(13.2, 14.2, s), lerp(-5.2, -5.8, s)), t: c.A.at(lerp(9, 4, ease(clamp(s * 1.5 - .15))), lerp(4.6, 6.2, s), lerp(-15, -44, ease(clamp(s * 1.5 - .15))), true), fov: lerp(44, 37, ease(clamp(s * 1.5 - .15))), roll: .01 }), focus: 'M' },
  { name: '4-boulet', f0: 163, f1: 206, sim: s => 15.02 + (s < .72 ? s / .72 * .92 : .92 + (s - .72) / .28 * .42), shake: .25,
    cam: (s, T, c) => { const b = c.ball(Math.min(T, c.hitT - .10)); const k = Math.max(0, T - c.hitT + .10), bk = 5.5 * (1 - Math.exp(-k * 7)); return { p: b.clone().add(V(-1.0 - .5 * s - bk * .25, .42 + bk * .22, 2.2 + s * .8 + bk)), t: b.clone().add(V(.95, .05 + bk * .12, -6)), fov: 44, roll: lerp(-.10, .03, s) }; }, focus: 'B' },
  { name: '5-riposte', f0: 206, f1: 254, sim: s => 28.2 + s * 1.9, shake: .45,
    cam: (s, T, c) => ({ p: c.A.at(lerp(-27, -24, s), lerp(2.6, 3.2, s), lerp(-27, -24, s), true), t: c.A.at(lerp(2, 4, s), lerp(9, 10, s), 0, true), fov: 40, roll: -.03 }), focus: 'A' },
  { name: '6-sainte-barbe', f0: 254, f1: 281, sim: s => 41.35 + s * .95, shake: .7,
    cam: (s, T, c) => ({ p: c.A.at(-9.3, 7.75, lerp(3.9, 3.4, s)), t: c.B.at(-2, 9.0, 0, true), fov: 37, roll: .015 }), focus: 'M' },
  { name: '7-brasier', f0: 281, f1: 360, sim: s => 41.62 + 2.55 * Math.pow(s, .92), shake: .45,
    cam: (s, T, c) => ({ p: c.A.at(lerp(36, 41, s), lerp(2.6, 5.2, ease(s)), lerp(15, 19, s), true), t: c.A.at(lerp(-1, 0, s), lerp(9, 13, ease(s)), -36, true), fov: lerp(42, 45, s), roll: .02 }), focus: 'M' },
];
export function buildBattle(c) {
  const { fx, A, B } = c;
  const shot = (ship, s, i, t, target, tof, o = {}) => { const M = ship.poseAt(t), g = ship.model.guns[s][i], p = g.muzzle.clone().applyMatrix4(M), d = g.n.clone().transformDirection(M); d.y += .035; d.normalize(); fx.cannon(t, p, d, V(5, 0, 0), o.big || 1); ship.recoil.push({ s, i, t }); if (target) return fx.ball(t + .01, p, target, tof, o); };
  const hit = (ship, s, u, y, t, k = 1) => { const l = ship.model.surf(u, y, s), M = ship.poseAt(t), p = l.clone().applyMatrix4(M); fx.impact(t, p, V(0, .1, s).normalize(), V(5, 0, 0), k); ship.hits.push({ l, t }); return p; };
  const hitP = (ship, s, u, y, t) => ship.model.surf(u, y, s).applyMatrix4(ship.poseAt(t));
  const miss = (x, z, t, k = 1) => { const p = V(x, c.swell.h(x, z, t) * .9, z); fx.splash(t, p, k); return p; };
  // escarmouche avant l'ouverture : fumée qui traîne entre les navires
  fx.seed += 6; // la salve d'avant l'ouverture est retirée (sa fumée flottait sans raison) ; le hasard des effets suivants reste identique
  for (const [t, dx, z] of [[4.9, 16, 14], [5.75, 25, 7]]) { const x = A.x(t) + dx; miss(x, z, t, 1); }
  shot(B, 1, 7, 5.0); shot(B, 1, 4, 5.55); shot(B, 1, 2, 6.3);
  // bordée de A (plan 2) : feu roulant de l'arrière vers l'avant
  for (let i = 0; i < 10; i++) shot(A, -1, i, 6.92 + (9 - i) * .112, null);
  // seconde salve (plan 3)
  [[1, 12.12, .30, 3.2, 1], [3, 12.24, .62, 3.4, 1], [6, 12.34, 0, 0, 0, 9, 14], [8, 12.46, .46, 5.0, 1], [0, 12.62, 0, 0, 0, -10, 12], [4, 12.72, .72, 3.0, 1], [7, 12.86, .22, 7.0, 1], [9, 13.0, 0, 0, 0, 14, 9]].forEach(([i, t, u, y, h, dx, dz]) => { const tof = .82; const T = t + tof; if (h) { shot(A, -1, i, t, hitP(B, 1, u, y, T), tof); hit(B, 1, u, y, T); } else { const x = B.x(T) + dx, z = B.z + dz; const p = miss(x, z, T); shot(A, -1, i, t, p, tof); } });
  // LE boulet (plan 4)
  { const t = 14.98, tof = 1.0; c.hitT = t + .01 + tof; const p = hitP(B, 1, .56, 3.3, c.hitT); c.ball = shot(A, -1, 5, t, p, tof, { r: .17, trail: 40, step: .012, tk: .55 }); hit(B, 1, .56, 3.3, c.hitT, 1.7); { const x = B.x(15.7) - 7; miss(x, B.z + 13, 15.62, 1.1); } }
  fx.fire(15.98, c.boom, B, V(1.5, 4.0, 2.2), 1.5, 1, 1); fx.fire(16.6, c.boom, B, V(-9, 7.2, .5), 1.1, .8, .8);
  // riposte de B (plan 5)
  [[0, 28.16, 0, 0, 0, -13, -9], [2, 28.27, .30, 3.6, 1], [4, 28.40, 0, 0, 0, 3, -11], [1, 28.52, 0, 0, 0, 18, -10], [5, 28.62, .60, 4.2, 1], [3, 28.80, 0, 0, 0, -4, -14], [7, 28.95, .16, 7.2, 1]].forEach(([i, t, u, y, h, dx, dz]) => { const tof = .60, T = t + tof; if (h) { shot(B, 1, i, t, hitP(A, -1, u, y, T), tof); hit(A, -1, u, y, T); } else { const p = miss(A.x(T) + dx, A.z + dz, T, 1.15); shot(B, 1, i, t, p, tof); } });
  // final
  fx.explosion(c.boom, V(0, 4.5, 0).applyMatrix4(B.poseAt(c.boom)).add(V(2, 0, 0)), 1.3);
  { const sh = fx.shock; const t2 = c.boom + 1.0; fx.explosion(t2, V(11, 4.5, 0).applyMatrix4(B.poseAt(t2)), .62); fx.shock = sh; }
  fx.fire(c.boom + .3, 60, B, V(4, 4.2, 0), 3.4, 1.7, 1.7); fx.fire(c.boom + .4, 60, B, V(-8, 6.4, 0), 3.0, 1.6, 1.4); fx.fire(c.boom + .5, 60, B, V(12, 6, 0), 2.2, 1.4, .9);
  shot(A, -1, 9, 41.38);
  fx.bowSpray(A, 0, 60, 1); fx.bowSpray(B, 0, c.boom, .8);
}
