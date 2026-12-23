import { clamp, vnoise } from '../core.js';
export const TAU = Math.PI * 2;
export const wrap = a => a - TAU * Math.round(a / TAU);
export const sgnpow = (x, p) => Math.sign(x) * Math.pow(Math.abs(x), p);
export const approach = (a, b, d) => a < b ? Math.min(b, a + d) : Math.max(b, a - d);
// bruit lisse signé, déterministe (secousses)
export const wob = (t, s) => (vnoise(t, 0.37, s) - .5) * 2;
// ressort à amortissement critique (accélération continue : jamais d'à-coup)
export class Spring {
  constructor(x = 0, angle = false) { this.x = x; this.v = 0; this.angle = angle; }
  to(target, w, dt, vmax = Infinity) { const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; for (let i = 0; i < n; i++) { let e = target - this.x; if (this.angle) e = wrap(e); this.v += (w * w * e - 2 * w * this.v) * h; this.v = clamp(this.v, -vmax, vmax); this.x += this.v * h; } return this.x; }
  set(x) { this.x = x; this.v = 0; return x; }
}

// Ouverture de la gueule pendant le rugissement ; u = secondes depuis l'évènement 'roar'. Mêmes repères que « titan » dans audio/bank.js : la poitrine gronde (0 → .55), tout éclate (.58), la gueule se referme (2 → 2.8).
// LEAD compense l'inertie du cou et de la mâchoire (deux amortis en cascade).
const LEAD = .17, st = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const roarEnv = u => { u += LEAD; return Math.max(.16 * st(.05, .5, u), st(.5, .72, u)) * (1 - st(1.95, 2.8, u)) * (1 - .10 * st(.9, 1.3, u) * (1 - st(1.3, 1.7, u))); };
