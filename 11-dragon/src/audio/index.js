// Son de La Nuit des Volcans : évènements (one-shots superposés) + nappes continues + musique.
import { Engine, Bed, Auto, bakeAsync, bankPending } from './engine.js';
import { Music } from './music.js';
import { cl, ss } from './util.js';
export { bankPending };
if (typeof location !== 'undefined' && !/[?&]manual/.test(location.search)) bakeAsync();
const PENTA = [62, 64, 67, 69, 71, 74, 76]; // ré dorien : la glace qui fond sonne avec la musique
export function createAudio(ac, dest) { // premier clic avant la fin du calcul : le son entre dès que la banque arrive, calé sur l'état courant
  let core = null; const off = typeof OfflineAudioContext !== 'undefined' && ac instanceof OfflineAudioContext, get = () => core || (!off && bankPending() ? null : core = build(ac, dest)); get();
  return { event(n, d, when) { get()?.event(n, d, when); }, frame(f, when) { get()?.frame(f, when); }, get engine() { return core?.engine; }, get music() { return core?.music; } };
}
function build(ac, dest) {
  const E = new Engine(ac, dest), M = new Music(E), rnd = (a, b) => E.rnd(a, b), P = (...a) => E.play(...a);
  const bed = (n, b, o) => new Bed(E, n, b, o);
  const beds = {
    wl: bed('windLow', 'amb', { lp: 600, tau: .18, rates: [1] }), wm: bed('windMid', 'amb', { lp: 1500, tau: .16 }), wh: bed('whistle', 'amb', { tau: .3, rates: [1] }), ru: bed('rustle', 'amb', { tau: .1 }), wa: bed('water', 'amb', { tau: .12, lp: 4000 }), cr: bed('crickets', 'amb', { tau: .5, wide: 1, lp: 6500, rates: [1, .974] }), bi: bed('birds', 'amb', { tau: .9, wide: 1, rates: [1, .93] }),
    qu: bed('quake', 'wide', { lp: 200, tau: .12, rates: [1] }), he: bed('heat', 'wide', { lp: 500, tau: .1, rates: [1] }), la: bed('lava', 'fire', { tau: .25, lp: 3500, rates: [1, .82] }), e1: bed('fireLow', 'wide', { tau: .15, rates: [.6] }), e2: bed('fireMid', 'wide', { tau: .15, lp: 900, rates: [.55] }),
    b1: bed('fireLow', 'fire', { tau: .05, rates: [1] }), b2: bed('fireMid', 'fire', { tau: .035, lp: 900, rates: [1, .9] }), b3: bed('fireHiss', 'fire', { tau: .03, rates: [1] }), b4: bed('crackle', 'fire', { tau: .05, wide: .6, rates: [1, .84] }), b5: bed('fireLow', 'low', { tau: .09, wide: .2, rates: [.5] }),
    ic: bed('iceLoop', 'ice', { tau: .5, wide: .9, rates: [1, .943] }),
  };
  const dM = new Auto(E.duckM.gain, 1), dA = new Auto(E.duckA.gain, 1);
  let S; const reset = () => { S = { ducks: [], phase: null, t0: null, br: 0, tBr: -9, tStop: -9, tImp: -9, tFlap: -9, side: 1, next: {}, eye: -99, f: null, win: null, birdT: 0, calm: 1, blow: 0 }; };
  reset();
  const duck = (t, d, m, a) => S.ducks.push({ a: t, b: t + d, m, A: a });
  const every = (k, t, a, b, on, f) => { const n = S.next[k]; if (!on) { S.next[k] = 0; return; } if (!n || n < t - .5) { S.next[k] = t + rnd(a, b) * (n ? 1 : .35); return; } if (t >= n) { f(t); S.next[k] = t + rnd(a, b); } };
  const EV = {
    flap(d, t) { const s = cl(d.strength ?? .7), gap = t - S.tFlap, g = .8 * (.42 + .58 * s) * (gap < .3 ? .6 : 1) * rnd(.9, 1.08), r = 1.16 - .26 * s; S.tFlap = t; S.side = -S.side; if (gap < .12) return;
      P('flapThump', t, .95 * g, { rate: r, bus: 'low', jit: .06 }); P('flapThump', t + .012, .34 * g, { rate: r * 1.7, bus: 'fx', jit: .05 });
      P('flapAir', t, .62 * g, { rate: r * rnd(.86, 1.02), pan: -.75 }); P('flapAir', t + rnd(.004, .022), .62 * g, { rate: r * rnd(.84, 1), pan: .75 });
      P('flapSnap', t + rnd(0, .012), (.5 + .5 * s) * g, { rate: r * rnd(.82, 1), pan: S.side * .5, lp: s > .7 ? 0 : 3500 + 5000 * s }); if (s > .35) P('flapSnap', t + rnd(.02, .045), .34 * g * s, { rate: r * rnd(.74, .9), pan: -S.side * .5, lp: 3800 });
      P('flapScale', t + rnd(.02, .08), .085 * g, { rate: rnd(.8, 1.1), pan: S.side * .25 }); if (s > .3) P('flapAir', t + rnd(.4, .48) * (1.25 - .3 * s), .13 * g, { rate: 1.35, pan: S.side * -.25, hp: 320 }); }, // remontée de l'aile
    breathStart(d, t) { const p = cl(d.power ?? .4), gap = t - S.tBr; if (gap < .12) return; const k = gap < .6 ? .55 : 1; S.tBr = t; P('whoump', t, (.42 + .42 * p) * k, { rate: 1.18 - .42 * p, bus: 'fire' }); P('flapThump', t + .02, (.25 + .5 * p) * k, { rate: .92 - .2 * p, bus: 'low' }); P('crackle', t, .6, { off: rnd(0, 6), dur: .25, rel: .2, pan: rnd(-.5, .5), bus: 'fire' }); if (p > .55) P('growl', t, .3 * p, { rate: 1.25, off: .25, att: .04, dur: .7, rel: .5, bus: 'fire' }); },
    breathStop(d, t) { if (t - S.tStop < .15) return; S.tStop = t; const p = S.f ? S.f.power : .5; P('fireTail', t, .22 + .3 * p, { rate: 1.12 - .32 * p, bus: 'wide' }); P('crackle', t, .5, { off: rnd(0, 5), dur: .5, rel: 1.1, pan: rnd(-.5, .5), bus: 'fire' }); },
    roar(d, t) { // le grand rugissement : poitrine → éclat → vallée → les volcans répondent, de plus en plus loin
      duck(t + .1, 2.7, d.end ? .34 : .1, d.end ? .5 : .28); duck(t + 2.7, d.end ? 1 : 2.4, .6, .6); S.next.breath = t + 5.5; S.next.heart = Math.max(S.next.heart || 0, t + 3);
      const o = { jit: 0, rate: 1 }; P('titan', t, 2.1, { ...o, bus: 'wide' }); P('titan', t + .012, .34, { ...o, bus: 'low', lp: 190 }); P('growl', t, .22, { rate: .7, jit: 0, bus: 'low', lp: 240 });
      P('whoump', t + .55, .42, { rate: .62, jit: 0, bus: 'wide' }); P('flapThump', t + .57, .55, { rate: .7, jit: 0, bus: 'low' }); P('thunder', t + .85, .12, { rate: .7, jit: 0, bus: 'wide', lp: 420 }); P('fireHiss', t + .6, .09, { off: 1, att: .1, dur: 1.2, rel: 1.4, rate: .6, bus: 'wide', lp: 4200, pan: .25 });
      for (const [dt, g, l, p] of [[2.2, .70, 2200, -1], [3.4, .66, 1700, 1], [4.85, .46, 1200, -.5], [6.4, .28, 850, .75]]) { P('titan', t + .5 + dt, g, { ...o, rate: .985, off: .5, att: .05, bus: 'wide', lp: l, pan: p }); P('thunder', t + .7 + dt, g * .1, { rate: .62, jit: 0, bus: 'wide', lp: 300, pan: p }); } },
    cry(d, t) { duck(t, 2.5, .38, .55); const r = rnd(.9, 1.02), b = E.pick('roar'); P('roar', t, .82, { b, rate: r, jit: 0, bus: 'wide' }); P('roar', t + .018, .34, { rate: r * .56, jit: .02, bus: 'wide', lp: 1500, pan: -.25 }); P('growl', t, .5, { rate: .8, bus: 'low', lp: 260 }); P('flapThump', t + .1, .4, { rate: .7, bus: 'low' }); P('fireHiss', t + .1, .11, { off: rnd(0, 3), att: .3, dur: 1.3, rel: 1.2, rate: .6, bus: 'wide', lp: 4200, pan: .25 }); for (const [dt, g, l, p] of [[.72, .15, 1100, -1], [1.35, .1, 750, 1], [2.3, .06, 520, -.5]]) P('roar', t + dt + rnd(0, .05), g, { b, rate: r * .985, jit: 0, bus: 'far', lp: l, pan: p }); },
    ignite(d, t) { const x = t + .19; M.ignite(t); S.blow = t; duck(t, 1.2, .1, .15); duck(t + 1.2, 1.4, .55, .6);
      const g = E.pre.gain; g.setTargetAtTime(.03, t, .018); g.setTargetAtTime(1, x + .03, .16); P('suck', t - 0, .5, { rate: 1.22, jit: 0, bus: 'wide' }); // tout est aspiré...
      P('blast', x, 1.4, { bus: 'wide', jit: .06 }); P('boom', x, 1.25, { bus: 'low', jit: .05 }); P('whoump', x + .05, .5, { rate: .5, bus: 'wide', jit: .05 }); P('thunder', x + .35, .35, { rate: .8, bus: 'wide', lp: 700 }); P('debris', x + .25, .75, { bus: 'fx', jit: .08 }); P('debris', x + 1.3, .3, { bus: 'far', rate: .8, lp: 3000 }); P('flapAir', x + .42, .5, { rate: .36, bus: 'fx', pan: -.5, lp: 1500 }); P('flapAir', x + .5, .5, { rate: .33, bus: 'fx', pan: .5, lp: 1300 }); },
    spiritSpawn(d, t) { P('iceSpawn', t, .3, { bus: 'ice', rate: rnd(.85, 1.08), pan: 0 }); P('breathe', t + .5, .16, { rate: 2.1, bus: 'ice', lp: 5000, pan: rnd(-.7, .7) }); },
    spiritMelt(d, t) { const n = PENTA[E.rng() * 5 | 0]; P('melt', t, .72, { bus: 'ice', rate: rnd(.88, 1.08) }); P('flapThump', t + .04, .5, { rate: 1.25, bus: 'low' }); [0, 1, 2].forEach(i => P('chime', t + .05 + i * .075 + rnd(0, .012), .15 - .03 * i, { rate: Math.pow(2, (PENTA[(PENTA.indexOf(n) + i * 2) % 7] + (i === 2 ? 12 : 0) - 62) / 12), jit: .002, bus: 'ice', pan: [-.5, .5, 0][i] })); P('fireHiss', t + .1, .16, { off: rnd(0, 3), rate: .8, att: .05, dur: .5, rel: 1, bus: 'ice', lp: 9000, lp2: 1200, lpt: .5 }); },
    spiritHit(d, t) { duck(t, 1, .6, .7); P('freeze', t, .68, { bus: 'fx' }); P('melt', t + .01, .2, { rate: 1.5, bus: 'ice' }); P('flapThump', t, .6, { rate: 1.05, bus: 'low' }); P('growl', t + .15, .34, { rate: 1.45, off: .2, dur: .6, rel: .4, bus: 'fx' }); },
    frostVolcano(d, t) { duck(t, 1.5, .5, .7); P('quench', t, .55, { bus: 'wide' }); P('freeze', t + .25, .36, { rate: .72, bus: 'ice' }); P('iceSpawn', t + .3, .24, { rate: .62, off: .9, bus: 'ice' }); P('boom', t, .3, { rate: 1.2, bus: 'low' }); },
    impact(d, t) { if (t - S.tImp < .2) return; const k = t - S.tImp < .5 ? .55 : 1; S.tImp = t; P('impact', t, .62 * k * rnd(.75, 1), { rate: rnd(.8, 1.15), bus: 'fire', pan: rnd(-.5, .5), lp: rnd(4000, 11000) }); if (k === 1) P('flapThump', t, .3, { rate: 1.1, bus: 'low' }); },
    thunder(d, t) { const D = d.dist ?? 3000, w = t + Math.min(6, .25 + D / 1100), n = cl(1 - D / 9000, .1), r = rnd(.8, 1.05); P('thunder', w, .5 + .5 * n * n, { rate: r, bus: D > 1500 ? 'far' : 'wide', lp: 260 + 5200 * n ** 3, pan: rnd(-.7, .7) }); P('thunder', w + rnd(.2, .5), .22 + .35 * n, { rate: r * .7, bus: 'wide', lp: 220 + 400 * n, pan: rnd(-.5, .5) }); },
    splash(d, t) { const s = cl(d.strength ?? .6); if (t - (S.tSpl ?? -9) < .1) return; S.tSpl = t; P('splash', t, .35 + .5 * s, { rate: 1.25 - .4 * s, pan: rnd(-.4, .4) }); P('splash', t + rnd(.03, .09), .2 * s, { rate: rnd(.6, .75), pan: rnd(-.8, .8) }); if (s > .5) P('flapThump', t, .4 * s, { rate: 1.2, bus: 'low' }); },
    launch(d, t) { S.eye = -99; P('claws', t, .42, { rate: .85, bus: 'fx' }); P('growl', t, .5, { rate: 1.15, bus: 'fx', dur: .9, rel: .5 }); P('flapThump', t + .16, .9, { rate: .74, bus: 'low' }); P('boom', t + .14, .35, { rate: 1.5, bus: 'low' }); P('flapAir', t + .12, .5, { rate: .55, pan: -.5 }); P('flapAir', t + .2, .5, { rate: .5, pan: .5 }); P('flapSnap', t + .42, .5, { rate: .62, pan: -.5 }); P('flapSnap', t + .47, .46, { rate: .58, pan: .5 }); P('debris', t + .25, .16, { rate: 1.3, bus: 'far' }); P('swell', t, .16, { bus: 'musFar', jit: 0 }); },
    eyeOpen(d, t) { S.eye = t; P('eyelid', t, .3, { bus: 'near', rate: .82 }); P('eyelid', t + .05, .12, { bus: 'near', rate: .55, pan: -.25, lp: 1500 }); P('growl', t + .9, .24, { rate: .72, bus: 'near', lp: 700 }); S.next.heart = t + .02; S.next.breath = t + .3; },
    finale(d, t) { const win = d.win !== false; S.win = win; M.finale(win, t); if (win) { P('boom', t + .15, .3, { rate: 1.1, bus: 'low' }); } else { P('quench', t, .2, { bus: 'far', rate: .6 }); P('growl', t + 1.2, .3, { rate: .7, bus: 'wide', lp: 900 }); } },
    end(d, t) { M.end(t); },
    restart(d, t) { E.stopAll(t); for (const k in beds) beds[k].stop(t); M.restart(t); const g = E.pre.gain; g.setTargetAtTime(1, t + .02, .02); reset(); },
  };
  function frame(f, t) {
    if (S.t0 === null) S.t0 = t; if (S.tl !== undefined && t < S.tl) t = S.tl; S.tl = t; S.f = f; E.tick(t);
    const sp = cl(f.speedN), air = 1 - cl(f.perch), alt = ss(60, 420, f.agl), night = 1 - ss(.3, .75, f.dawn), b = cl(f.breath), p = cl(f.power), intro = f.phase === 'intro', over = f.phase === 'end' ? .45 : 1, B = beds, loud = b * (.4 + .6 * p);
    // air
    B.wl.set((.04 + .5 * sp ** 1.4 * air) * over, t, .8 + .4 * sp, 260 + 1500 * sp); B.wm.set((.016 + .44 * sp * sp * air + .025 * alt * air) * over, t, .85 + .35 * sp, 700 + 5600 * sp); B.wh.set((.085 * ss(.5, 1, sp) + .02 * alt) * air * over, t, .82 + .36 * sp); B.ru.set((.3 * ss(34, 5, f.agl) * (.1 + .9 * sp) * air + (intro ? .012 : 0)) * over, t, .8 + .4 * sp);
    B.wa.set(.42 * f.lakeNear * (.35 + .65 * sp), t, .85 + .3 * sp, 1800 + 7000 * sp); B.cr.set(night * (intro ? .075 : .05 * ss(140, 15, f.agl) * (1 - .8 * sp)) * (1 - .7 * f.quake), t); B.bi.set((S.win === false ? .35 : 1) * .3 * ss(.45, .95, f.dawn) * (f.phase === 'play' ? .35 : 1), t);
    // terre
    B.qu.set(.4 * cl(f.quake), t, .82 + .3 * f.quake, 110 + 620 * f.quake); B.he.set(.34 * cl(f.heat) ** 1.2, t, .7 + .62 * f.heat, 280 + 5000 * f.heat * f.heat); B.la.set(.55 * f.lavaNear * (1 - .5 * b), t, .9, 1300 + 3500 * f.lavaNear); const er = t - S.blow < .22 ? 0 : cl(f.erupt); B.e1.set(.42 * er ** .8, t); B.e2.set(.3 * er, t, 1, 350 + 2600 * er);
    every('burst', t, .35, 1.5, er > .12, T => { P('whoump', T, .34 * er * rnd(.4, 1), { rate: rnd(.42, .7), bus: 'wide', lp: 900 + 2500 * er, pan: rnd(-.6, .6) }); if (E.rng() < .5) P('debris', T + .1, .22 * er, { off: rnd(.2, 2), rate: rnd(.8, 1.2), dur: 1, rel: .8, pan: rnd(-.5, .5) }); });
    every('blob', t, .5, 2.2, f.lavaNear > .25, T => P('impact', T, .16 * f.lavaNear, { rate: rnd(.35, .55), lp: 900, bus: 'fire', pan: rnd(-.8, .8) }));
    // souffle : la puissance ajoute du grave, ouvre le timbre et ralentit la matière
    if (b > .01) { if (!(t < S.twT)) { S.twT = t + rnd(.05, .15); S.tw2 = rnd(.5, 1.5); } S.tw = (S.tw ?? 1) + (S.tw2 - (S.tw ?? 1)) * .3; } const tw = S.tw ?? 1; // le jet bégaie : rafales irrégulières
    B.b1.set(b * (.24 + .4 * p), t, 1.08 - .26 * p); B.b2.set(b * tw * (.25 + .31 * p), t, 1.12 - .24 * p, 500 + 8500 * b * (.18 + .82 * p * p)); B.b3.set(b * (.4 + .6 * tw) * (.13 + .15 * p), t, .85 + .3 * p); B.b4.set(b * (.55 + .4 * p), t); B.b5.set(b * .6 * ss(.4, 1, p), t);
    // glace
    const n = f.spirits; B.ic.set(.16 * (1 - Math.exp(-n * .5)) + .12 * cl(f.frost), t, .94 + .022 * Math.min(n, 6)); every('iceTick', t, .9, 3.4, n > 0, T => P('iceSpawn', T, .055 + .012 * Math.min(n, 5), { off: rnd(1.3, 2), rate: rnd(.7, 1.3), dur: .8, rel: .5, bus: 'ice', pan: rnd(-1, 1) }));
    // nuit, intimité
    if (intro) { const eye = t - S.eye < 9 ? 1 : .45; every('heart', t, 1.18, 1.26, f.perch > .5 && f.launch !== 1, T => P('heart', T, .42 * eye, { bus: 'near', jit: .03 })); every('breath', t, 4.3, 5, f.perch > .5, T => { P('breathe', T, .24 * eye, { b: E.B.breathe[0], bus: 'near', rate: .8, pan: .25, lp: 3800 }); P('breathe', T + 1.95, .32 * eye, { b: E.B.breathe[1], bus: 'near', rate: .82, pan: .25, lp: 3000 }); P('growl', T + 2.1, .1 * eye, { bus: 'near', rate: .66, lp: 420 }); });
      const el = t - S.t0; S.bells ??= 0; if (S.bells < 5 && el > 1.1 + S.bells * 3.05) { S.bells++; P('bell', t, .15, { jit: 0, rate: .7492, bus: 'far', pan: -.7, lp: 2100, att: .004 }); } every('owl', t, 9, 15, el > 1.5, T => P('owl', T, .085, { bus: 'far', pan: .8, rate: rnd(.96, 1.04), lp: 1600 })); }
    // ducking
    let m = 1 - .24 * loud, a = 1 - .3 * loud; if (S.ducks.length) { S.ducks = S.ducks.filter(d => d.b > t); for (const d of S.ducks) if (d.a <= t) { m = Math.min(m, d.m); a = Math.min(a, d.A); } } dM.to(m, t, m < dM.v ? .035 : .4); dA.to(a, t, a < dA.v ? .035 : .35);
    M.frame(f, t);
  }
  return { event(n, d, when) { const h = EV[n]; if (h) h(d || {}, S.tl !== undefined && n !== 'restart' ? Math.max(when, S.tl - .02) : when); }, frame, engine: E, music: M };
}
