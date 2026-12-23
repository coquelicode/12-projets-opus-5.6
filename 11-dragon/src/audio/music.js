// « La Nuit des Volcans » : ré dorien, 12/8, bourdon de vielle, peaux graves, cordes, cors, chœur. Thème original de 8 mesures.
import { Bed } from './engine.js';
import { ss, cl } from './util.js';
const A = [ // [mesure, croche, durée, note midi]
  [0, 0, 2, 62], [0, 2, 1, 64], [0, 3, 6, 69], [0, 9, 2, 67], [0, 11, 1, 69], [1, 0, 5, 71], [1, 5, 1, 69], [1, 6, 3, 67], [1, 9, 3, 64], [2, 0, 2, 67], [2, 2, 1, 69], [2, 3, 5, 64], [2, 8, 1, 62], [2, 9, 3, 60], [3, 0, 9, 62], [3, 9, 2, 57], [3, 11, 1, 60],
  [4, 0, 2, 69], [4, 2, 1, 71], [4, 3, 6, 72], [4, 9, 2, 71], [4, 11, 1, 69], [5, 0, 5, 74], [5, 5, 1, 71], [5, 6, 3, 67], [5, 9, 3, 71], [6, 0, 2, 72], [6, 2, 1, 71], [6, 3, 3, 69], [6, 6, 3, 64], [6, 9, 3, 67], [7, 0, 2, 64], [7, 2, 1, 65], [7, 3, 9, 62]];
const Bt = [[0, 0, 9, 65], [0, 9, 2, 64], [0, 11, 1, 62], [1, 0, 6, 64], [1, 6, 6, 67], [2, 0, 3, 62], [2, 3, 3, 67], [2, 6, 6, 71], [3, 0, 12, 69], [4, 0, 9, 72], [4, 9, 3, 69], [5, 0, 3, 67], [5, 3, 3, 64], [5, 6, 6, 72], [6, 0, 5, 71], [6, 5, 1, 69], [6, 6, 6, 67], [7, 0, 6, 69], [7, 6, 6, 64]];
const CH = { Dm: [38, 2, 5, 9], G: [43, 7, 11, 2], C: [36, 0, 4, 7], F: [41, 5, 9, 0], Am: [33, 9, 0, 4], D: [38, 2, 6, 9] };
const HA = ['Dm', 'G', 'C', 'Dm', 'F', 'G', 'Am', 'Dm'], HB = ['Dm', 'C', 'G', 'Dm', 'F', 'C', 'G', 'Am'];
const COD = [['F', 'G'], ['C', 'Am'], ['D', 'D']]; // apothéose : fa, sol, do, la → ré majeur (la nuit dorienne s'ouvre)
const CODT = [[0, 0, 2, 69], [0, 2, 1, 71], [0, 3, 3, 72], [0, 6, 3, 74], [0, 9, 3, 71], [1, 0, 2, 72], [1, 2, 1, 74], [1, 3, 3, 76], [1, 6, 5, 76], [1, 11, 1, 74], [2, 0, 24, 78]];
const LOS = [[0, 0, 6, 69], [0, 6, 6, 67], [1, 0, 6, 65], [1, 6, 6, 64], [2, 0, 24, 62]];
const lad = (c, lo, n) => { const o = []; for (let m = lo; o.length < n; m++) if (CH[c].indexOf(m % 12, 1) > 0) o.push(m); return o; };
export class Music {
  constructor(E) { this.E = E; this.drone = new Bed(E, 'drone', 'mus', { rates: [1], wide: 0, tau: .5, lp: 900 }); this.reset(); }
  reset() { this.mode = 'off'; this.lit = 0; this.pend = null; this.step = 0; this.bar = 0; this.cyc = 0; this.next = 0; this.boost = [0, 0, 0, 0, 0, 0, 0]; this.tIgn = -99; this.vo = [57, 62, 65, 69]; this.first = true; this.hush = 1; }
  st() { return 60 / this.bpm() / 3; }
  bpm() { return this.mode === 'coda' ? 88 : this.mode === 'lose' ? 66 : this.mode === 'after' ? 72 : 97 + this.lit * 1.5 + 3 * this.tense; }
  restart(t) { this.drone.stop(t); this.reset(); }
  // instrument : échantillon le plus proche, humanisation de la hauteur, du temps et du poids
  note(inst, m, t, dur, g, o = {}) { const E = this.E, L = E.B[inst]; let b = L[0], d = 99; const rr = E.rng() < .5 ? 0 : 1; for (const x of L) { const k = Math.abs(x.note - m) + (x.rr !== undefined && x.rr !== rr ? .5 : 0); if (k < d) { d = k; b = x; } } const h = o.hum ?? .009; return E.play(inst, t + E.rnd(0, h * 2), g * E.rnd(.88, 1.1), { b, rate: Math.pow(2, (m - b.note) / 12), jit: .0022, bus: 'mus', att: .006, dur, rel: .14, ...o }); }
  hit(inst, t, g, o = {}) { if (g > .01) this.E.play(inst, t + this.E.rnd(0, .012), g * this.E.rnd(.85, 1.1), { bus: 'mus', jit: .025, ...o }); }
  ignite(t) { this.tIgn = t; }
  finale(win, t) { this.mode = win ? 'coda' : 'lose'; this.pend = null; this.bar = 0; this.step = 0; const s = this.st(); if (this.next < t || this.first) this.next = t + .15; else { let n = this.next; if (win) while (n < t + .5) n += s; this.next = n; } if (win) this.E.play('swell', Math.max(t, this.next - .95), .4, { off: .65, bus: 'musFar', jit: 0 }); }
  end(t) { if (this.mode === 'coda' && this.bar < 5) return; if (this.mode !== 'lose' && this.mode !== 'after') { this.mode = 'after'; this.bar = 0; this.step = 0; this.next = Math.max(this.next, t + .2); } }
  frame(f, t) {
    this.tense = f.phase === 'play' ? ss(.45, .06, f.timeLeftN) : 0; this.f = f;
    if (this.first) { this.first = false; this.lit = f.lit; if (f.phase === 'play') { this.mode = 'play'; this.next = t + .1; } else if (f.phase === 'intro') { this.mode = 'intro'; this.motif(t + 5.2); } else { this.mode = 'after'; this.next = t + .3; } }
    if (this.mode === 'intro' && f.phase === 'play') { this.mode = 'play'; this.lit = f.lit; this.next = t + .12; this.bar = this.step = this.cyc = 0; }
    if (f.phase === 'end' && this.mode === 'play') this.end(t);
    const lv = { off: 0, intro: .08, play: .2 - .018 * this.lit, coda: .12, after: .1, lose: .13 }[this.mode];
    this.drone.set(lv * (1 + .4 * this.tense), t, 1, this.mode === 'intro' ? 700 : 1100 + 500 * this.lit + 1200 * this.tense);
    if (this.mode === 'off' || this.mode === 'intro') return;
    if (this.mode === 'play' && f.lit !== this.lit && !this.pend) { // entrée d'une couche : prochain demi-temps fort, laissant respirer la déflagration
      const s = this.st(), min = t - this.tIgn < 2 ? this.tIgn + 1.05 : t + .2; let k = 0; while (this.next + k * s < min || (this.step + k) % 6) k++; const T = this.next + k * s, up = f.lit > this.lit; this.pend = { k, T };
      if (up) { this.E.play('swell', Math.max(t, T - .9), .34, { off: Math.max(.7, 1.6 - (T - t)), bus: 'musFar', jit: 0 }); for (let j = 1; j <= 3; j++) if (T - j * s > t + .02) { this.hit('tom', T - j * s, .5 - .1 * j, { pan: .5 - j * .25, rate: .9 + .1 * j }); this.hit('tom', T - j * s + s / 2, .36 - .08 * j, { pan: -.25 }); } }
    }
    const s0 = this.st(); if (this.next < t - .25) { const k = Math.ceil((t + .05 - this.next) / s0); this.next += k * s0; this.adv(k); if (this.pend) this.pend.k = Math.max(0, this.pend.k - k); } // onglet réveillé : on saute, on ne rattrape pas
    while (this.next < t + .17) {
      if (this.pend && this.pend.k-- <= 0) { const n = f.lit, up = n > this.lit; this.pend = null; if (up) { for (let i = this.lit + 1; i <= n; i++) this.boost[i] = 1; this.bar = this.step = this.cyc = 0; this.hit('taiko', this.next, .62); this.hit('crash', this.next, .2 + .03 * n, { bus: 'musFar' }); } this.lit = n; }
      this[this.mode](this.next); this.next += this.st(); this.adv(1);
    }
  }
  adv(k) { this.step += k; while (this.step >= 12) { this.step -= 12; if (++this.bar >= 8 && this.mode === 'play') { this.bar = 0; this.cyc++; } for (let i = 0; i < 7; i++) this.boost[i] = Math.max(0, this.boost[i] - .25); } }
  motif(t) { const s = .3; let k = 0; for (const [b, p, d, m] of A) { if (b > 1) break; this.E.later(t + (b * 12 + p) * s * (1 + .02 * k++), T => { if (this.mode === 'intro') this.note('vielle', m, T, d * s * .95, .085, { bus: 'musFar', lp: 1300, att: .05, rel: .3, pan: .5 }); }); } }
  voice(c) { const pcs = CH[c].slice(1), out = [], use = new Set(); out.push(lad(c, 45, 3).find(m => m % 12 === pcs[0]) || CH[c][0] + 12); for (let i = 1; i < 4; i++) { let best = 60, bd = 99; for (let m = 55; m < 76; m++) { if (pcs.indexOf(m % 12) < 0 || use.has(m)) continue; const d = Math.abs(m - this.vo[i]) + (use.has(m - 12) || use.has(m + 12) ? 2 : 0) + (m > 72 ? 3 : 0); if (d < bd) { bd = d; best = m; } } use.add(best); out.push(best); } return this.vo = out; }
  play(t) {
    const { E, step: s, bar: b, cyc, lit, tense } = this, S = this.st(), odd = cyc & 1, c = (odd ? HB : HA)[b], B = i => 1 + .55 * this.boost[i], I = (.82 + .16 * tense + .03 * lit) * (.86 + .24 * ss(0, 7, b + s / 12)), th = odd ? Bt : A, R = E.rng, top = lit >= 5;
    // 0 : pouls et chien de la vielle
    if (s === 0 || s === 6) this.hit('big', t, (s ? .17 : .26) * (lit ? .75 : 1), { rate: 1.08, lp: 700 });
    if ('100101101011'[s] === '1' && (lit >= 2 || b % 4 > 1 || s % 6 === 0)) this.hit('chien', t, (s % 6 ? .05 : .085) * I, { pan: -.25 });
    if (lit < 2 && (cyc % 2 === 0)) for (const [m, p, d, n] of A) if (m === b && p === s && b < 4) this.note('vielle', n, t, d * S * .95, .085, { bus: 'musFar', lp: 1500, att: .04, pan: .25 });
    // 1 : tambours de peau
    if (lit >= 1) { const g = I * B(1), pb = [1, 0, 0, 0, 0, .34, .72, 0, 0, b & 1 ? .4 : 0, 0, .3][s], pt = (b & 1 ? [0, 0, .26, .5, .2, 0, 0, .22, .4, .5, 0, .36] : [0, 0, 0, .5, 0, .3, 0, 0, .3, .55, .26, .4])[s];
      if (pb) this.hit('big', t, pb * .42 * g, { rate: 1.05 }); if (pt && R() < .93) this.hit('tom', t, pt * .34 * g, { pan: s % 2 ? .5 : -.5, rate: s % 3 ? 1.06 : .94 }); if (s % 3 === 2) this.hit('jingle', t, (.1 + .05 * R()) * g, { pan: .5 }); if (s % 3 === 0 && lit >= 3) this.hit('jingle', t, .09 * g, { pan: -.5, rate: .9 });
      if ((b === 3 || b === 7) && s >= 6) { const u = (s - 5) / 6; this.hit('tom', t, .3 * u * g, { pan: .5 - u, rate: 1.2 - .3 * u }); this.hit('tom', t + S / 2, .26 * u * g, { pan: .25 - u, rate: 1.16 - .3 * u }); }
      if (tense > .2 && s % 3 === 0) this.hit('tom', t, .22 * tense * g, { rate: .72 }); if (lit >= 3 && s === 0) this.hit('taiko', t, .3 * g); }
    // 2 : basse et vielle
    if (lit >= 2) { const r = CH[c][0], g = .3 * B(2) * I; if (s === 0) this.note('bass', r, t, S * 4.6, g); if (s === 5) this.note('bass', r, t, S * .8, g * .7); if (s === 6) this.note('bass', c === 'Dm' && b & 1 ? 45 : r, t, S * 2.7, g * .9); if (s === 9) this.note('bass', b % 2 ? r + 7 > 47 ? r - 5 : r + 7 : r, t, S * 2.6, g * .85);
      if (lit < 4) { for (const [m, p, d, n] of th) if (m === b && p === s) { this.note('vielle', n, t, d * S * .93, .17 * B(2), { lp: 5200, lp2: 3000, pan: .25, rel: .09 }); if (d >= 3 && R() < .5) this.note('vielle', n + 2 - (n % 12 === 4 || n % 12 === 11 ? 1 : 0), t - .0, .045, .09, { pan: .25, rel: .03 }); } }
      else { const L = lad(c, 69, 4), k = [0, -1, -1, 2, -1, 1, 3, -1, 2, 1, -1, 2][s]; if (k >= 0 && !(s % 3 && R() < .15)) this.note('vielle', L[k], t, S * .9, .075, { pan: .5, rel: .07, lp: 4200 }); } }
    // 3 : ostinato de cordes, accents en hémiole
    if (lit >= 3) { const L = lad(c, 50, 6), k = [0, 2, 3, 2, 3, 4, 3, 2, 4, 3, 2, 1][s], ac = '100100101010'[s] === '1', g = (ac ? .3 : .17) * B(3) * I; this.note('stacc', L[k], t, S * 1.2, g * (ac ? 1.1 : 1), { pan: -.5, rel: .06 }); if (ac) this.note('stacc', L[0] - 12, t, S * 1.5, g * .85, { pan: .25, rel: .08 }); if (odd || top) this.note('stacc', L[k] + 12, t, S, g * .75, { pan: .5, rel: .05 });
      if (lit < 5 && s === 0 && lit >= 4) for (const m of this.voice(c)) this.note('strings', m, t, S * 11.8, .075 * I, { att: .2, rel: .35, bus: 'musFar', pan: m > 62 ? -.5 : .5 }); }
    // 4 : cors au thème
    if (lit >= 4) { for (const [m, p, d, n] of th) if (m === b && p === s) { const g = .3 * B(4) * I * (p % 6 === 0 ? 1.08 : .95); this.note('horns', n, t, d * S * .94, g, { lp: 1400 + 1600 * I, lp2: 3800, lpt: .12, pan: -.25, rel: .16 }); if (d >= 3) this.note('horns', n - 12, t, d * S * .92, g * .55, { pan: .25, rel: .16 }); if (top) { this.note('strings', n + 12, t, d * S * .98, .16 * I * B(5), { att: .035, pan: -.5, rel: .2 }); if (d >= 3 && b >= 4) this.note('horns', n + 12 > 80 ? n : n + 12, t, d * S * .85, .13 * I, { pan: .5, rel: .12 }); } } }
    // 5 : chœur, tutti
    if (top) { if (s === 0) { this.voice(c).forEach((m, i) => { this.note('choir', m, t, S * 11.7, (i ? .2 : .24) * B(5) * I, { att: .09, rel: .4, bus: 'musFar', pan: [-.25, .5, -.5, .25][i], hum: .02 }); }); this.note('strings', CH[c][0] + 12, t, S * 11.6, .12, { att: .1, rel: .3, pan: .25 }); if (b === 0 || b === 4) this.hit('crash', t, .3, { bus: 'musFar' }); }
      if (b === 7 && s >= 6) this.hit('big', t, .12 + .06 * (s - 6), { rate: 1.41 }), this.hit('big', t + S / 2, .1 + .06 * (s - 6), { rate: 1.41 }); if (b === 7 && s === 6) this.E.play('swell', t, .22, { off: Math.max(0, 1.6 - 6 * S), bus: 'musFar', jit: 0 }); }
    if (tense > .35 && lit >= 2 && s % 6 === 0) this.note('strings', 74 + (b & 1 ? 0 : 7) - 0, t, S * 6.1, .06 * tense, { att: .12, rel: .2, bus: 'musFar' });
  }
  coda(t) {
    const { E, step: s, bar: b } = this, S = this.st(), full = .7 + .3 * cl(this.lit / 5);
    if (b < 3) { const c = COD[b][s < 6 ? 0 : 1], last = b === 2;
      if ((s === 0 || s === 6) && !(last && s)) { const D = last ? 30 : 5.9, k = last ? 1.55 : 1; this.voice(c).forEach((m, i) => { this.note('choir', m, t, D * S, .25 * k * full, { att: last ? .05 : .09, rel: last ? 2.2 : .3, bus: 'musFar', pan: [-.25, .5, -.5, .25][i] }); this.note('strings', m + (i > 1 ? 12 : 0), t, D * S, .15 * k * full, { att: .06, rel: last ? 2.4 : .25, pan: [.5, -.25, -.5, .25][i] }); if (i < 3) this.note('horns', m, t, D * S * (last ? .8 : .97), .16 * k * full, { att: .02, rel: last ? 1.6 : .2, pan: [.25, -.25, .5][i] }); }); this.note('bass', CH[c][0], t, D * S, .34, { rel: last ? 2 : .2 }); this.note('bass', CH[c][0] + 12, t, D * S, .18, { rel: last ? 2 : .2, pan: .25 }); this.hit('taiko', t, last ? .9 : .5); this.hit('crash', t, last ? .34 : .2, { bus: 'musFar' }); }
      if (last && s === 0) { E.play('bell', t, .1, { rate: 1.3348, jit: 0, bus: 'musFar', pan: -.5 }); this.note('strings', 86, t, 26 * S, .12 * full, { att: .5, rel: 2.5, bus: 'musFar' }); }
      for (const [m, p, d, n] of CODT) if (m === b && p === s) { const D = d * S * .96, r = d > 12 ? 2 : .16; this.note('horns', n > 76 ? n - 12 : n, t, D, .32, { lp: 5000, rel: r }); this.note('strings', n, t, D, .2, { att: .03, rel: r, pan: -.5 }); this.note('strings', n + 12 > 88 ? n : n + 12, t, D, .09, { att: .04, rel: r, pan: .5 }); this.note('vielle', n, t, D, .07, { rel: r * .5, pan: .25 }); }
      if (!last) { if (s % 3 === 0) this.hit('big', t, s % 6 ? .35 : .55); if (s % 3) this.hit('tom', t, .16 + .02 * s, { pan: s % 2 ? .5 : -.5 }); if (b === 1 && s >= 6) { this.hit('big', t, .2 + .05 * (s - 6), { rate: 1.41 }); this.hit('big', t + S / 2, .2 + .05 * (s - 6), { rate: 1.41 }); } if (b === 1 && s === 6) E.play('swell', t, .4, { off: Math.max(0, 1.6 - 6 * S), bus: 'musFar', jit: 0 }); const L = lad(c, 62, 5); this.note('stacc', L[[0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 4, 3][s]], t, S * 1.3, .2, { pan: -.5 }); }
    } else { // l'écho du thème, au loin, en majeur
      const e = [[3, 6, 2, 62], [3, 8, 1, 64], [3, 9, 6, 69], [4, 3, 2, 67], [4, 5, 1, 69], [4, 6, 9, 66]]; for (const [m, p, d, n] of e) if (m === b && p === s) this.note('horns', n, t, d * S * .96, .13, { lp: 1300, bus: 'musFar', att: .04, rel: .5, pan: .5 });
      if (b === 3 && s === 0) for (const p of [0, 2, 4]) this.note('pluck', [74, 69, 78][p / 2], t + p * S, 2, .22, { pan: -.25 }); if (b >= 5 && s === 0) { this.mode = 'after'; this.bar = 0; } }
  }
  after(t) { // fin : bourdon, épinette et cordes tenues, très peu de notes
    const { step: s, bar: b } = this, S = this.st(), k = b % 4; if (s === 0 && b % 2 === 0) { const c = ['D', 'G'][(b >> 1) % 2]; this.voice(c).forEach((m, i) => this.note(i & 1 ? 'choir' : 'strings', m, t, S * 23, .1, { att: 1.2, rel: 2, bus: 'musFar', pan: i & 1 ? .5 : -.5 })); this.note('bass', CH[c][0], t, S * 22, .09, { att: .6, rel: 1.5, lp: 500 }); }
    for (const [m, p, n] of [[0, 0, 62], [0, 2, 64], [0, 3, 69], [0, 9, 67], [0, 11, 69], [1, 0, 71], [1, 6, 67], [2, 0, 66], [2, 3, 69], [2, 9, 64], [3, 0, 62], [3, 6, 57]]) if (m === k && p === s) this.note('pluck', n + (b % 8 > 3 ? 12 : 0), t, 2.2, .24, { hum: .02, pan: -.25, rel: .4 });
  }
  lose(t) { const { step: s, bar: b, E } = this, S = this.st(); if (b < 4) for (const [m, p, d, n] of LOS) if (m === b && p === s) { this.note('vielle', n, t, d * S * .97, .24, { lp: 2200, att: .08, rel: .5, pan: .25 }); this.note('strings', n - 12, t, d * S, .15, { att: .3, rel: .8, bus: 'musFar', pan: -.5 }); }
    if (s === 0 && b < 3) { this.note('bass', [33, 41, 38][b], t, S * (b === 2 ? 22 : 11.5), .2, { att: .2, rel: 1.2, lp: 600 }); this.hit('big', t, .26, { rate: .8, lp: 380 }); } if ((b === 0 || b === 2) && s === 3) E.play('bell', t, .06, { rate: b ? .6674 : 1, jit: 0, bus: 'far', pan: -.5, lp: 1500 }); if (b >= 4 && b % 3 === 0 && s === 0) this.note('strings', 50, t, S * 20, .05, { att: 2, rel: 2, bus: 'musFar' }); }
}
