// Moteur : banque → AudioBuffers, bus, réverbérations, voix, nappes. Rien ne lit ac.currentTime.
import { makeRng } from '../core.js';
import { bakeBank, IRSR } from './bank.js';
let BANK = null, job = null;
export const bankReady = () => !!BANK, bankPending = () => !!job;
export function bake() { if (!BANK) { BANK = bakeBank(); job = null; } return BANK; }
export function bakeAsync() { // en jeu : calcul hors du fil principal ; en cas de refus du navigateur, calcul direct au premier son
  if (BANK || job) return; try { const url = URL.createObjectURL(new Blob([`const r=(${bakeBank.toString()})();const t=[];for(const k in r.RAW)for(const b of r.RAW[k])for(const c of b.ch)t.push(c.buffer);postMessage(r,[...new Set(t)])`], { type: 'text/javascript' })), w = new Worker(url), end = () => { w.terminate(); URL.revokeObjectURL(url); job = null; }; job = w; w.onmessage = m => { if (!BANK) BANK = m.data; end(); }; w.onerror = e => { e.preventDefault?.(); end(); }; } catch { job = null; }
}
export class Auto { // automation économe : seuil + ~20 Hz
  constructor(p, v, { thr = .03, abs = .002, gap = .048 } = {}) { this.p = p; this.v = v; this.t = -9; this.thr = thr; this.abs = abs; this.gap = gap; this.first = true; }
  to(v, t, tau = .08) { if (this.first) { this.first = false; this.p.setValueAtTime(v, t); this.v = v; this.t = t; return; } if (t - this.t < this.gap) return; const d = Math.abs(v - this.v); if (d === 0 || (v !== 0 && (d < this.abs || d < this.thr * Math.max(Math.abs(v), Math.abs(this.v))))) return; this.p.setTargetAtTime(v, t, tau); this.v = v; this.t = t; }
}
export class Engine {
  constructor(ac, dest, seed = 4711) {
    this.ac = ac; this.rng = makeRng(seed); this.voices = new Set(); this.last = {}; this.q = []; this.nodes = 0; this.wait = {}; this.live = 0; this.offl = typeof OfflineAudioContext !== 'undefined' && ac instanceof OfflineAudioContext; const { RAW, IR } = bake();
    this.B = {}; for (const k in RAW) this.B[k] = RAW[k].map(b => { const a = ac.createBuffer(b.ch.length, b.ch[0].length, b.sr); b.ch.forEach((c, i) => a.copyToChannel(c, i)); return { a, loop: b.loop, note: b.note, rr: b.rr }; });
    const G = v => { const g = ac.createGain(); g.gain.value = v; return g; }, link = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };
    this.sum = G(.36); this.pre = G(1); this.dip = G(1); this.pre.connect(this.sum);
    // sortie : colle → limiteur → écrêtage doux (plafond garanti)
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 34; hp.Q.value = .7;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 14; comp.ratio.value = 2.6; comp.attack.value = .012; comp.release.value = .22;
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -7; lim.knee.value = 3; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .09;
    const clip = ac.createWaveShaper(), N = 8193, cu = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * 4, a = Math.abs(x), k = .62, m = .86; cu[i] = Math.sign(x) * (a < k ? a : k + (m - k) * Math.tanh((a - k) / (m - k))); } clip.curve = cu;
    this.out = G(.47); this.trim = G(.25); link(this.sum, hp, this.dip, comp, this.out, lim, this.trim, clip, dest);
    const conv = (n, back, ret, mono) => { const c = ac.createConvolver(), d = mono ? IR[n].slice(0, 1) : IR[n], R = ac.sampleRate, len = R === IRSR ? d[0].length : d[0].length * R / IRSR | 0, b = ac.createBuffer(d.length, len, R); d.forEach((s, i) => { if (R === IRSR) b.copyToChannel(s, i); else { const o = new Float32Array(len); for (let j = 0; j < len; j++) { const x = j * IRSR / R, k = x | 0; o[j] = s[k] + ((s[k + 1] || 0) - s[k]) * (x - k); } b.copyToChannel(o, i); } }); c.buffer = b; const i = G(1), r = G(ret); if (mono) { i.channelCount = 1; i.channelCountMode = 'explicit'; } link(i, c, r, back); return i; };
    this.duckM = G(1); this.duckA = G(1); { const a = this.filter('lowshelf', 105, .7), b = this.filter('highshelf', 2600, .7); a.gain.value = -5; b.gain.value = 5.5; link(this.duckM, a, b, this.pre); } this.duckA.connect(this.pre);
    const rv = this.rv = { valley: conv('valley', this.pre, 1), crater: conv('crater', this.sum, 1, true), hall: conv('hall', this.duckM, 1) };
    // parois lointaines : échos retardés et assombris qui repassent dans la vallée
    const far = this.far = G(1); for (const [dl, f, g] of [[.98, 1300, .55], [1.86, 750, .4], [2.9, 480, .3]]) { const D = ac.createDelay(4); D.delayTime.value = dl; link(far, D, this.filter('lowpass', f, .5), G(g), rv.valley); } rv.echo = far;
    const bus = (out, g, sends) => { const i = G(g); i.connect(out); for (const k in sends) { const s = G(sends[k]); i.connect(s); s.connect(rv[k]); } return { in: i, pan: {} }; };
    this.bus = { amb: bus(this.duckA, 1, { valley: .1 }), fx: bus(this.pre, 1, { valley: .16 }), fire: bus(this.pre, 1, { valley: .13, crater: .07 }), wide: bus(this.sum, 1, { valley: .42, crater: .3, echo: .5 }), far: bus(this.duckA, .35, { valley: 1, echo: .6 }), low: bus(this.sum, .56, {}), ice: bus(this.pre, 1, { valley: .4, echo: .15 }), near: bus(this.pre, 1, { crater: .05 }), mus: bus(this.duckM, 1.42, { hall: .24 }), musFar: bus(this.duckM, .8, { hall: .62 }) };
  }
  rnd(a, b) { return a + (b - a) * this.rng(); }
  at(bus, pan) { const b = this.bus[bus], k = Math.round(pan * 4) / 4; if (!k) return b.in; return b.pan[k] ||= (() => { const p = this.ac.createStereoPanner(); p.pan.value = k; p.connect(b.in); return p; })(); }
  pick(name) { const l = this.B[name], n = l.length; if (n === 1) return l[0]; let i = this.rng() * n | 0; if (i === this.last[name]) i = (i + 1 + (this.rng() * (n - 1) | 0)) % n; this.last[name] = i; return l[i]; }
  // une voix = source → (filtre) → gain → bus ; libérée d'elle-même à la fin
  play(name, t, g = 1, o = {}) { // en pleine mêlée, les détails masqués par le reste sautent ; hors-ligne, tout est demandé d'avance : la voix n'est construite que juste avant son heure (suspend/resume), sinon des milliers de nœuds dorment dans le graphe
    if (g < .002 || (this.live > 36 && g < .0042 * (this.live - 30))) return null; const { rate = 1, jit = .04, off = 0, att = 0, dur = 0, rel = .08, b = null } = o, B = b || this.pick(name), r = rate * (1 + jit * (this.rng() * 2 - 1)), loop = !!(dur && B.loop), e = Math.max(t + dur, t + att + .005);
    let end = t + (B.a.duration - off) / r; if (dur) end = loop ? e + rel * 2.2 : Math.min(end, e + rel * 2.2); const v = { t, end, g, o, B, r, loop, e, s: null, cut: 0 }; this.nodes++; this.voices.add(v);
    const Q = .4, k = Math.floor((t - .03) / Q); if (this.offl && k > 0 && k * Q < this.ac.length / this.ac.sampleRate - .01) { (this.wait[k] ||= (this.ac.suspend(k * Q).then(() => { for (const w of this.wait[k]) this.make(w); this.wait[k] = []; this.ac.resume(); }), [])).push(v); } else this.make(v); return v;
  }
  make(v) { // source → (filtre) → gain → bus ; se libère d'elle-même à la fin
    if (v.cut && v.cut <= v.t) return; const ac = this.ac, { t, g, B, r, e, end, loop } = v, { pan = 0, bus = 'fx', off = 0, att = 0, dur = 0, rel = .08, lp = 0, lp2 = 0, lpt = .2, q = .5, hp = 0 } = v.o, s = v.s = ac.createBufferSource(), G = ac.createGain(); s.buffer = B.a; s.playbackRate.value = r;
    if (loop) { s.loop = true; s.loopStart = B.loop[0]; s.loopEnd = B.loop[1]; }
    let n = s, F = null; if (lp || hp) { F = this.filter(hp ? 'highpass' : 'lowpass', Math.min(20000, hp || lp), q); if (lp2) { F.frequency.setValueAtTime(Math.min(20000, lp), t); F.frequency.setTargetAtTime(Math.min(20000, lp2), t + .001, lpt); } n.connect(F); n = F; }
    n.connect(G); G.connect(this.at(bus, pan)); if (att) { G.gain.setValueAtTime(0, t); G.gain.linearRampToValueAtTime(g, t + att); } else G.gain.value = g;
    if (dur) G.gain.setTargetAtTime(0, e, rel / 3); s.start(t, off); s.stop(v.cut || end + .01); s.onended = () => { s.disconnect(); F && F.disconnect(); G.disconnect(); this.voices.delete(v); };
  }
  filter(type, f, q) { const F = this.ac.createBiquadFilter(); F.type = type; for (const p of [F.frequency, F.Q, F.gain, F.detune]) try { p.automationRate = 'k-rate'; } catch { } F.frequency.value = f; F.Q.value = q; return F; }
  later(t, f) { this.q.push({ t, f }); }
  tick(t) { // file d'actions proches : pas de minuterie, pas de rafale après une suspension
    if (this.q.length) { const go = this.q.filter(e => e.t < t + .12); if (go.length) { this.q = this.q.filter(e => e.t >= t + .12); for (const e of go) if (e.t > t - .4) e.f(Math.max(e.t, t)); } }
    if ((this.k = (this.k | 0) + 1) % 8 === 0) { let n = 0; for (const v of this.voices) if (v.end < t - 1) this.voices.delete(v); else if (v.end > t && v.t < t + .1) n++; this.live = n; this.peak = Math.max(this.peak | 0, n); }
  }
  stopAll(t) { this.q = []; for (const v of this.voices) if (v.end > t) { v.cut = t + .07; if (v.s) try { v.s.stop(v.cut); } catch { } } this.voices.clear(); this.dip.gain.setTargetAtTime(0, t, .013); this.dip.gain.setTargetAtTime(1, t + .1, .06); }
}
// Nappe : deux lectures décorrélées de la même matière (gauche/droite, vitesses incommensurables), créée à la demande, libérée au silence
export class Bed {
  constructor(E, name, bus, { lp = 0, rates = [1, 1.037], wide = .75, tau = .1, eps = .003 } = {}) { this.E = E; this.name = name; this.bus = bus; this.o = { lp, rates, wide, tau, eps }; this.n = null; this.off = 0; }
  set(g, t, rate = 1, lp = 0) {
    const o = this.o; if (g > o.eps) { this.off = 0; if (!this.n) this.start(g, t, rate, lp || o.lp); } else { g = 0; if (!this.n) return; if (!this.off) this.off = t; else if (t - this.off > 1.5) return this.stop(t); }
    const n = this.n; n.g.to(g, t, o.tau); if (n.f && lp) n.f.to(Math.min(lp, 18000), t, .07); n.r.forEach((a, i) => a.to(rate * o.rates[i], t, .12));
  }
  start(g, t, rate, lp) {
    const { E, o } = this, ac = E.ac, B = E.pick(this.name), G = ac.createGain(); G.gain.value = 0; let F = null, end = G; if (lp) { F = E.filter('lowpass', lp, .4); G.connect(F); end = F; } end.connect(E.bus[this.bus].in);
    const all = [], S = o.rates.map((r, i) => { const s = ac.createBufferSource(); s.buffer = B.a; s.loop = true; s.playbackRate.value = rate * r; if (o.rates.length === 1) { s.connect(G); s.start(t, E.rng() * B.a.duration * .95); return s; } const p = ac.createStereoPanner(); p.pan.value = B.a.numberOfChannels > 1 ? 0 : i ? o.wide : -o.wide; s.connect(p); p.connect(G); s.start(t, E.rng() * B.a.duration * .95); all.push(p); return s; });
    const ga = new Auto(G.gain, 0); ga.first = false; this.n = { S, g: ga, f: F && new Auto(F.frequency, lp, { thr: .05 }), r: S.map((s, i) => new Auto(s.playbackRate, rate * o.rates[i], { thr: .012, abs: .004 })) }; for (const a of this.n.r) a.first = false; if (F) this.n.f.first = false;
    S[0].onended = () => { for (const s of S) s.disconnect(); for (const p of all) p.disconnect(); G.disconnect(); F && F.disconnect(); };
  }
  stop(t) { if (!this.n) return; for (const s of this.n.S) s.stop(t + .08); this.n = null; this.off = 0; }
}
