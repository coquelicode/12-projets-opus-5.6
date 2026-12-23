// The score and the weather, synthesised live. D major leaning lydian; the arrangement follows the flight.
import { clamp, lerp, mulberry } from './common.js';
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
// chords as [bass, voicing...] per region
const CH = {
  dive: [[38, 62, 66, 69, 73], [38, 62, 67, 69, 74]], halo: [[38, 62, 66, 69, 74], [43, 62, 67, 71, 74], [47, 62, 66, 71, 74], [45, 61, 64, 69, 76]],
  nave: [[47, 59, 62, 66, 73], [43, 59, 62, 67, 71], [38, 57, 62, 66, 69], [45, 57, 61, 64, 71]], mirror: [[43, 59, 66, 69, 74], [38, 57, 64, 66, 73], [43, 59, 62, 69, 78], [42, 57, 61, 66, 73]],
  choir: [[47, 59, 62, 66, 69], [42, 57, 61, 66, 69], [43, 59, 62, 66, 71], [40, 55, 59, 66, 71]], breath: [[43, 62, 67, 71, 74], [45, 64, 69, 73, 76], [47, 66, 71, 74, 78], [45, 64, 69, 73, 81]],
  basins: [[38, 62, 66, 69, 74], [45, 61, 64, 69, 76], [43, 62, 67, 71, 74], [47, 62, 66, 71, 78]], amma: [[43, 62, 67, 71, 78], [38, 62, 66, 69, 74], [45, 61, 69, 73, 76], [47, 62, 66, 73, 78]], sea: [[38, 62, 66, 69, 74], [43, 59, 66, 71, 74]]
};
const MEL = [78, 76, 74, 73, 74, 69, 71, 74, 76, 78, 81, 78, 76, 74, 76, 73];
export class Audio {
  constructor() { this.on = false; this.muted = false; this.sec = 'dive'; this.inten = .5; this.flow = 0; this.R = mulberry(12); }
  start() {
    if (this.on) { this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C({ latencyHint: 'interactive' }); this.on = true;
    const g = (v, to) => { const n = c.createGain(); n.gain.value = v; to && n.connect(to); return n; }, comp = c.createDynamicsCompressor(); comp.threshold.value = -15; comp.ratio.value = 4; comp.attack.value = .005; comp.release.value = .22; comp.connect(c.destination);
    this.master = g(this.muted ? 0 : .85, comp); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 19000; this.lp.connect(this.master); this.mus = g(.62, this.lp); this.sfx = g(.9, this.master);
    // hall: exponentially decaying noise, darker as it fades
    const len = 4.6 * c.sampleRate | 0, ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < len; i++) { const t = i / len, k = .55 * Math.pow(1 - t, 1.2) + .03; y += ((Math.random() * 2 - 1) - y) * k; d[i] = y * Math.pow(1 - t, 3.1) * (i < 900 ? i / 900 : 1); } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; this.revG = g(1.3, this.lp); this.rev.connect(this.revG); this.send = g(1, this.rev);
    const dl = c.createDelay(1.5), fb = g(.38), dg = g(.4, this.mus); dl.delayTime.value = 60 / 92 * .75; dl.connect(fb); fb.connect(dl); dl.connect(dg); dg.connect(this.send); this.dly = dl;
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const loop = (type, f, q, to) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const v = g(0, to); s.connect(b); b.connect(v); s.start(0, Math.random() * 2); return { b, v }; };
    this.wind = loop('bandpass', 420, .6, this.sfx); this.hiss = loop('highpass', 3200, .4, this.sfx); this.water = loop('lowpass', 900, .3, this.sfx); this.water.v.connect(this.send); this.rush = loop('bandpass', 1300, 1.2, this.sfx);
    this.pads = []; this.next = c.currentTime + .08; this.step = 0; this.bpm = 92;
  }
  mute(m) { this.muted = m; if (this.on) this.master.gain.setTargetAtTime(m ? 0 : .85, this.c.currentTime, .05); }
  env(to, t, a, peak, d, s = 0, r = .3) { const n = this.c.createGain(); n.gain.setValueAtTime(0.0001, t); n.gain.linearRampToValueAtTime(peak, t + a); n.gain.exponentialRampToValueAtTime(Math.max(peak * s, .0001), t + a + d); if (s) n.gain.exponentialRampToValueAtTime(.0001, t + a + d + r); n.connect(to); return n; }
  osc(type, f, t, dur, to, det = 0) { const o = this.c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(t); o.stop(t + dur); return o; }
  harp(m, t, v, wet = .5) { const f = mtof(m), e = this.env(this.mus, t, .004, v, 1.5), h = this.env(this.mus, t, .002, v * .35, .28); this.osc('triangle', f, t, 1.6, e); this.osc('sine', f * 2.003, t, .5, h); const s = this.c.createGain(); s.gain.value = wet; e.connect(s); s.connect(this.send); e.connect(this.dly); }
  // strings and choir: detuned saws through moving vowel filters
  pad(ch, t, dur, v, bright, choir) {
    const c = this.c, lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .4; lp.frequency.setValueAtTime(350 + bright * 500, t); lp.frequency.linearRampToValueAtTime(700 + bright * 2700, t + dur * .55); lp.frequency.linearRampToValueAtTime(400 + bright * 700, t + dur + 1.2);
    const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + 1.1); g.gain.setValueAtTime(v, t + dur - .3); g.gain.linearRampToValueAtTime(.0001, t + dur + 1.5); lp.connect(g); g.connect(this.mus); const w = c.createGain(); w.gain.value = .75; g.connect(w); w.connect(this.send);
    ch.slice(1).forEach((m, i) => { const p = c.createStereoPanner(); p.pan.value = (i / 3 - .5) * 1.1; p.connect(lp); const a = c.createGain(); a.gain.value = .11; a.connect(p); for (const d of [-9, 7]) this.osc('sawtooth', mtof(m), t, dur + 1.6, a, d + this.R() * 3); });
    if (choir > .02) { const cg = c.createGain(); cg.gain.setValueAtTime(.0001, t); cg.gain.linearRampToValueAtTime(choir, t + 1.4); cg.gain.linearRampToValueAtTime(.0001, t + dur + 1.6); cg.connect(this.send); const dry = c.createGain(); dry.gain.value = .35; cg.connect(dry); dry.connect(this.mus);
      const F = [[650, 1], [1080, .5], [2650, .16], [2900, .1]].map(([f, a]) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.setValueAtTime(f * .82, t); b.frequency.linearRampToValueAtTime(f, t + dur * .5); b.Q.value = 7; const q = c.createGain(); q.gain.value = a * 2.2; b.connect(q); q.connect(cg); return b; });
      for (const m of [ch[2], ch[3], ch[4], ch[4] + 12 > 88 ? ch[4] : ch[4] + 12]) { const o = this.osc('sawtooth', mtof(m), t, dur + 1.8, F[0], this.R() * 12 - 6); F.slice(1).forEach(f => o.connect(f)); const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 4.7 + this.R(); lg.gain.value = 9; l.connect(lg); lg.connect(o.detune); l.start(t + .5); l.stop(t + dur + 1.8); } }
  }
  bass(m, t, dur, v) { const e = this.env(this.mus, t, .05, v, dur, .5, .3); this.osc('sine', mtof(m), t, dur + .4, e); const e2 = this.env(this.mus, t, .03, v * .3, dur * .7); this.osc('triangle', mtof(m + 12), t, dur, e2); }
  drum(t, v, f = 62) { const e = this.env(this.mus, t, .003, v, .55), o = this.osc('sine', f * 2.6, t, .7, e); o.frequency.exponentialRampToValueAtTime(f, t + .07); o.frequency.exponentialRampToValueAtTime(f * .7, t + .6); const s = this.c.createGain(); s.gain.value = .45; e.connect(s); s.connect(this.send); this.nz(t, .08, 900, 1, v * .35, this.mus); }
  nz(t, d, f, q, v, to, type = 'bandpass', f2) { const s = this.c.createBufferSource(); s.buffer = this.noise; s.loop = true; const b = this.c.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q; const e = this.env(to, t, Math.min(d * .3, .02), v, d); s.connect(b); b.connect(e); s.start(t, this.R() * 2); s.stop(t + d + .1); return e; }
  lead(m, t, dur, v) { const c = this.c, lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; const e = c.createGain(); e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(v, t + .14); e.gain.setValueAtTime(v, t + dur * .7); e.gain.linearRampToValueAtTime(.0001, t + dur + .35); lp.connect(e); e.connect(this.mus); e.connect(this.send); e.connect(this.dly); const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(11, t + .5); l.connect(lg); l.start(t); l.stop(t + dur + .4); for (const d of [-6, 6]) { const o = this.osc('sawtooth', mtof(m), t, dur + .4, lp, d); lg.connect(o.detune); } }
  // called every frame; schedules a little ahead
  tick(st) {
    if (!this.on || this.c.state !== 'running') return; const c = this.c, now = c.currentTime; if (this.next < now - .4) this.next = now + .05;
    const T = (p, v, k = .12) => p.setTargetAtTime(v, now, k), v01 = clamp((st.speed - 30) / 110); T(this.wind.v.gain, st.live * (.035 + .30 * v01 * v01) * (st.cave ? .7 : 1)); T(this.wind.b.frequency, 220 + 900 * v01 + st.turn * 260); T(this.hiss.v.gain, st.live * .055 * v01 ** 3); T(this.water.v.gain, .34 * st.falls, .25); T(this.water.b.frequency, 500 + 1500 * st.falls, .25); T(this.rush.v.gain, st.live * st.near * .20, .05); T(this.rush.b.frequency, 700 + 1500 * v01, .05);
    T(this.lp.frequency, st.slow ? 520 : 19000, st.slow ? .05 : .25); T(this.revG.gain, st.cave ? 2.3 : 1.3, .5);
    const beat = 60 / this.bpm / 4; while (this.next < now + .16) { this.play(this.step, this.next, beat, st); this.next += beat; this.step++; }
  }
  play(i, t, b, st) {
    const set = CH[st.sec] || CH.halo, bar = Math.floor(i / 32), ch = set[bar % set.length], s = i % 32, I = st.inten, fl = st.flow, q = i % 16;
    if (s === 0) { this.pad(ch, t, b * 32, .16 + .10 * I, .15 + .6 * I, st.sec === 'choir' ? .26 : st.sec === 'mirror' ? .10 : .07 + .15 * I); this.bass(ch[0], t, b * 28, .34); }
    if (s === 16 && I > .35) this.bass(ch[0], t, b * 12, .24);
    const ar = [1, 3, 2, 4, 3, 5, 4, 2], calm = st.sec === 'mirror' || st.sec === 'choir', dense = !calm && I > .3; if (dense ? i % 2 === 0 : i % 4 === 0) { const k = ar[(i / (dense ? 2 : 4) | 0) % 8], n = k > 4 ? ch[1] + 24 : ch[k] + 12; this.harp(n, t + this.R() * .008, (.055 + .05 * I) * (q === 0 ? 1.35 : 1), calm ? 1 : .45); }
    if (fl > .3 && i % 2 === 1) this.harp(ch[1 + (i * 7 >> 1) % 4] + 24, t, .035 * fl, .7);
    if (I > .42 && !calm) { if (q === 0) this.drum(t, .55 * I); if (q === 6 || q === 10) this.drum(t, .30 * I, 82); if (q === 14 && bar % 2) this.drum(t, .26 * I, 110); if (I > .6 && i % 2 === 0) this.nz(t, .05, 7600, 1.2, .035 * I * (i % 4 === 2 ? 1.6 : 1), this.mus, 'highpass'); if (fl > .3 && q === 4 || fl > .3 && q === 12) this.nz(t, .16, 1900, .7, .10, this.mus); }
    if ((I > .5 || st.sec === 'mirror') && i % 8 === 0) { const k = (i / 8 | 0) % 32; if (k < 16 && this.R() < .86) { let m = MEL[k]; const pc = ch.slice(1).map(x => x % 12); if (k % 4 === 0) { let bst = m, bd = 9; for (let d = -3; d < 4; d++) if (pc.includes((m + d + 120) % 12) && Math.abs(d) < bd) { bd = Math.abs(d); bst = m + d; } m = bst; } this.lead(m - (calm ? 0 : 0), t, b * (k % 4 === 3 ? 12 : 7.4), .030 + .035 * I + .02 * fl); } }
  }
  // ---- cues
  get t() { return this.c.currentTime + .005; }
  ring(n, ember) { if (!this.on) return; const sc = [74, 76, 78, 81, 83, 86, 88, 90, 93, 95, 98], m = sc[Math.min(n, sc.length - 1)], t = this.t; [0, 7, 12].forEach((d, i) => { const e = this.env(this.sfx, t + i * .035, .003, .13 - .03 * i, 1.1), f = mtof(m + d - (ember ? 5 : 0)); this.osc('sine', f, t + i * .035, 1.2, e); const e2 = this.env(this.sfx, t + i * .035, .002, .035, .3); this.osc('sine', f * 2.756, t + i * .035, .35, e2); e.connect(this.send); }); this.nz(t, .35, 1200, 1, .10, this.sfx, 'bandpass', 5000); if (ember) this.drum(t, .5, 70); }
  close(k) { if (!this.on) return; const t = this.t; this.nz(t, .42, 3200, 1.4, .32 + .2 * k, this.sfx, 'bandpass', 420); const e = this.env(this.sfx, t, .01, .10, .5), o = this.osc('triangle', 220, t, .6, e); o.frequency.exponentialRampToValueAtTime(880, t + .22); e.connect(this.send); }
  roll() { if (this.on) this.nz(this.t, .5, 500, 1.6, .28, this.sfx, 'bandpass', 2400); }
  splash(v = .3) { if (this.on) { const e = this.nz(this.t, .5, 1500, .5, v, this.sfx, 'bandpass', 500); e.connect(this.send); } }
  crash() { if (!this.on) return; const t = this.t; this.drum(t, 1.1, 40); this.nz(t, 1.2, 1800, .4, .55, this.sfx, 'lowpass', 120).connect(this.send); [62, 66, 69, 74, 78, 81].forEach((m, i) => { const e = this.env(this.sfx, t + .12 + i * .09, .004, .07, 1.8); this.osc('sine', mtof(m + 12), t + .12 + i * .09, 2, e); e.connect(this.send); }); }
  boom() { if (!this.on) return; const t = this.t; this.drum(t, 1.2, 36); this.drum(t + .01, .8, 55); this.nz(t, 3.2, 6000, .3, .20, this.sfx, 'highpass').connect(this.send); this.next = t; this.step = 0; }
  rise(d = 2.4) { if (!this.on) return; const t = this.t, c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), e = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.Q.value = 1.5; b.frequency.setValueAtTime(250, t); b.frequency.exponentialRampToValueAtTime(5200, t + d); e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(.30, t + d); e.gain.linearRampToValueAtTime(.0001, t + d + .08); s.connect(b); b.connect(e); e.connect(this.sfx); e.connect(this.send); s.start(t); s.stop(t + d + .2); }
  song(big = 1) { if (!this.on) return; const t = this.t, c = this.c; for (const [f, d, k] of [[74, 0, 1], [111, .5, .6], [148, 1.3, .35]]) { const e = c.createGain(); e.gain.setValueAtTime(.0001, t + d); e.gain.linearRampToValueAtTime(.20 * k * big, t + d + .9); e.gain.linearRampToValueAtTime(.0001, t + d + 3.6); e.connect(this.send); const dr = c.createGain(); dr.gain.value = .4; e.connect(dr); dr.connect(this.sfx); const o = this.osc('triangle', f, t + d, 3.8, e); o.frequency.setValueAtTime(f, t + d); o.frequency.exponentialRampToValueAtTime(f * 1.6, t + d + 1.6); o.frequency.exponentialRampToValueAtTime(f * 1.12, t + d + 3.5); const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.5; lg.gain.value = 22; l.connect(lg); lg.connect(o.detune); l.start(t + d); l.stop(t + d + 3.8); } }
  shutter() { if (!this.on) return; const t = this.t; this.nz(t, .03, 3000, 1, .3, this.sfx); this.nz(t + .07, .04, 2000, 1, .25, this.sfx); }
}
