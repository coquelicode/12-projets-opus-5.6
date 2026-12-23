// audio.js — son et musique du jeu : 100 % synthèse, 100 % original, Web Audio pur.
// Tout est pré-calculé en mémoire au démarrage (échantillonneur maison), puis joué avec peu de nœuds.
// Même code en direct (AudioContext) et hors ligne (OfflineAudioContext) : tout reçoit `when`.
import { rng, clamp, lerp } from './shared.js';

const SR = 48000, TAU = Math.PI * 2;
const len = s => Math.floor(s * SR);
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

// ============================================================ DSP hors temps réel
let R = rng(1);
const noise = n => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = R() * 2 - 1; return x; };
/** Filtre d'état (TPT). f nombre ou fonction(t). mode 0 passe-bas, 1 passe-bande, 2 passe-haut. */
function svf(x, f, q = 0.7, mode = 0, sr = SR) {
  const n = x.length, k = 1 / q, dyn = typeof f === 'function'; let a = 0, b = 0, g = 0, h = 0;
  for (let i = 0; i < n; i++) {
    if (i === 0 || (dyn && (i & 31) === 0)) { g = Math.tan(Math.PI * clamp((dyn ? f(i / sr) : f) / sr, 0.0002, 0.45)); h = 1 / (1 + g * (g + k)); }
    const hp = (x[i] - (g + k) * a - b) * h, v1 = g * hp, bp = v1 + a; a = v1 + bp; const v2 = g * bp, lp = v2 + b; b = v2 + lp;
    x[i] = mode === 0 ? lp : mode === 1 ? bp * k : hp;
  }
  return x;
}
// Enveloppes évaluées tous les 8 échantillons puis interpolées (5 fois moins cher, inaudible)
const mul = (x, e, sr = SR) => { let a = e(0); for (let i = 0; i < x.length; i += 8) { const b = e((i + 8) / sr), d = (b - a) / 8, m = Math.min(8, x.length - i); for (let j = 0; j < m; j++) x[i + j] *= a + d * j; a = b; } return x; };
const mix = (y, x, g = 1, at = 0) => { const n = Math.min(x.length, y.length - at); for (let i = 0; i < n; i++) y[i + at] += x[i] * g; return y; };
/** Normalise à la crête p, avec fondu final et très court fondu initial (aucun clic). */
function fin(chs, p = 0.9, fo = 0.05, fi = 0.0004) {
  let m = 1e-6; for (const c of chs) for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > m) m = a; }
  for (const c of chs) { const n = c.length, a = len(fi), b = Math.min(n, len(fo)); for (let i = 0; i < n; i++) c[i] *= p / m; for (let i = 0; i < a; i++) c[i] *= i / a; for (let i = 0; i < b; i++) c[n - 1 - i] *= i / b; }
  return chs;
}
/** Oscillateur à fréquence variable, FM optionnelle, saturé */
function sweep(n, f, env, { fm = 0, ratio = 1.5, fmDecay = 0.05, drive = 0, ph = 0 } = {}) {
  const y = new Float32Array(n), k = TAU / SR; let p = ph, q = 0, f0 = f(0) * k, e0 = env(0), m0 = fm;
  for (let i = 0; i < n; i += 8) {
    const t = (i + 8) / SR, f1 = f(t) * k, e1 = env(t), m1 = fm ? fm * Math.exp(-t / fmDecay) : 0, df = (f1 - f0) / 8, de = (e1 - e0) / 8, dm = (m1 - m0) / 8, m = Math.min(8, n - i);
    for (let j = 0; j < m; j++) { const w = f0 + df * j, e = e0 + de * j; p += w; let v; if (fm) { q += w * ratio; v = Math.sin(p + (m0 + dm * j) * Math.sin(q)); } else v = Math.sin(p); y[i + j] = drive ? Math.tanh(v * drive * e) : v * e; }
    f0 = f1; e0 = e1; m0 = m1;
  }
  return y;
}
/** Somme de modes amortis (métal, glace, cloches) : récurrence, très peu coûteux */
function modes(y, at, list) {
  for (const [f, a, d, ph = 0] of list) {
    if (f > 16000) continue;
    const w = TAU * f / SR, r = Math.exp(-1 / (d * SR)), c = 2 * r * Math.cos(w), r2 = r * r; let y1 = Math.sin(ph - w) / r, y2 = Math.sin(ph - 2 * w) / r2;
    const n = Math.min(y.length, at + len(d * 7));
    for (let i = Math.max(0, at); i < n; i++) { const v = c * y1 - r2 * y2; y2 = y1; y1 = v; y[i] += v * a; }
  }
  return y;
}
// ---- FFT + synthèse additive par spectre étalé (ensembles, chœurs, cuivres : boucles parfaites)
const tw = new Map();
function ifft(re, im) {
  const n = re.length; let T = tw.get(n);
  if (!T) { // tables de rotation contiguës par étage : accès mémoire linéaires
    const c = new Float32Array(n), s = new Float32Array(n), v = new Uint32Array(n); let lg = 0; while (1 << lg < n) lg++;
    for (let h = 1; h < n; h <<= 1) for (let k = 0; k < h; k++) { c[h + k] = Math.cos(Math.PI * k / h); s[h + k] = Math.sin(Math.PI * k / h); }
    for (let i = 1; i < n; i++) v[i] = (v[i >> 1] >> 1) | ((i & 1) << (lg - 1)); T = { c, s, v }; tw.set(n, T);
  }
  const { c, s, v } = T;
  for (let i = 1; i < n; i++) { const j = v[i]; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let i = 0; i < n; i += 4) { // deux premiers étages réunis
    const a = re[i] + re[i + 1], b = re[i] - re[i + 1], d = re[i + 2] + re[i + 3], e = re[i + 2] - re[i + 3], A2 = im[i] + im[i + 1], B2 = im[i] - im[i + 1], D = im[i + 2] + im[i + 3], E2 = im[i + 2] - im[i + 3];
    re[i] = a + d; re[i + 2] = a - d; im[i] = A2 + D; im[i + 2] = A2 - D; re[i + 1] = b - E2; re[i + 3] = b + E2; im[i + 1] = B2 + e; im[i + 3] = B2 - e;
  }
  for (let h = 4; h < n; h <<= 1) for (let i = 0; i < n; i += 2 * h) for (let k = 0; k < h; k++) {
    const a = i + k, b = a + h, w = c[h + k], u = s[h + k], xr = re[b] * w - im[b] * u, xi = re[b] * u + im[b] * w; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
  }
}
/** amp(n, f) → amplitude de l'harmonique ; bw largeur en cents ; k log2 de la taille ; w largeur stéréo 0..1 */
function ensemble(f0, amp, bw, k = 16, w = 1, rms = 0.16) {
  const n = 1 << k, re = new Float32Array(n), im = new Float32Array(n), hz = SR / n;
  for (let h = 1; h * f0 < 15000; h++) {
    const f = h * f0, a = amp(h, f); if (a < 1e-5) continue;
    const c = f / hz, s = Math.max(0.6, (Math.pow(2, bw / 1200) - 1) * f / hz * 0.5), lo = Math.max(1, Math.ceil(c - 3 * s)), hi = Math.min(n / 2 - 1, Math.floor(c + 3 * s)), g = a / Math.sqrt(s);
    for (let i = lo; i <= hi; i++) {
      const u = (i - c) / s, m = g * Math.exp(-0.5 * u * u) * (0.6 + 0.8 * R()), p = R() * TAU, q = p + (R() - 0.5) * TAU * w;
      const lr = m * Math.cos(p), li = m * Math.sin(p), rr = m * Math.cos(q), ri = m * Math.sin(q);
      re[i] += lr - ri; im[i] += li + rr; re[n - i] += lr + ri; im[n - i] += -li + rr;
    }
  }
  ifft(re, im);
  let e = 0; for (let i = 0; i < n; i += 3) e += re[i] * re[i] + im[i] * im[i];
  const g = rms / Math.sqrt(e / (2 * n / 3)); for (let i = 0; i < n; i++) { re[i] *= g; im[i] *= g; }
  return [re, im];
}
const peakAt = (f, c, w, g) => { const u = (f - c) / w; return g * Math.exp(-0.5 * u * u); };

// ============================================================ Banque de sons
/**
 * Signal radio, sans aucune voix : tout est du bruit de contact, un souffle au niveau constant et UN bip à hauteur fixe.
 * Volontairement ni formant, ni glissando, ni modulation lente : rien ne peut passer pour une syllabe.
 */
function radioCue(urg) {
  const n = len(0.62), y = new Float32Array(n), tEnd = 0.45 + R() * 0.02;
  // clic mécanique : deux contacts à quelques ms, corps court et mat
  const click = (at, a, f) => { for (const [d, k] of [[0, 1], [0.0065 + R() * 0.004, 0.55]]) { const m = len(0.03), c = mul(svf(noise(m), f * (0.9 + R() * 0.2), 1.1, 1), t => Math.exp(-t / 0.0022)); modes(c, 0, [[f * 0.42, 0.16, 0.005], [f * 1.31, 0.1, 0.003]]); mix(y, c, a * k, len(at + d)); } };
  click(0.004, 1.5, 2100);
  // grésillement : souffle de bande étroite, puis craquements très brefs et irréguliers
  const h = mul(svf(svf(noise(n), 700, 0.7, 2), 3300, 0.7), t => t < 0.02 ? 0 : t < 0.16 ? 1 - Math.exp(-(t - 0.02) / 0.004) : t < tEnd ? 0.16 + 0.84 * Math.exp(-(t - 0.16) / 0.018) : 0.16 * Math.exp(-(t - tEnd) / 0.003)); mix(y, h, 0.34);
  for (let i = 0; i < 26; i++) { const m = len(0.004), c = mul(svf(noise(m), 1500 + 1900 * R(), 1.4, 1), t => Math.exp(-t / (0.0004 + 0.0007 * R()))); mix(y, c, 0.35 + 0.75 * R() * R(), len(0.025 + 0.15 * R())); }
  // bip : une note pure, accordée à la musique (ré, la si c'est urgent)
  const f = mtof(urg ? 93 : 86), t0 = 0.225, d = 0.085, e = t => t < t0 || t > t0 + d ? 0 : Math.min(1, (t - t0) / 0.005, (t0 + d - t) / 0.012);
  for (let i = len(t0), m = len(t0 + d); i < m; i++) { const t = i / SR; y[i] += e(t) * 0.085 * (Math.sin(TAU * f * t) + 0.08 * Math.sin(TAU * 2 * f * t)); }
  // clic de fin, avec la queue de souffle qui se coupe net
  mix(y, mul(svf(svf(noise(len(0.05)), 800, 0.7, 2), 3000, 0.7), t => Math.exp(-t / 0.013)), 0.42, len(tEnd + 0.004)); click(tEnd, 1.15, 1650);
  const x = svf(svf(y, 420, 0.7, 2), 4200, 0.7); for (let i = 0; i < n; i++) x[i] = Math.tanh(x[i] * 1.3); return fin([x], 0.8, 0.03);
}
function* buildBank() {
  const B = {};
  const V = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  // --- tir : claquement + corps FM grave + coup de sub + souffle
  yield; B.shot = V(6, () => {
    const n = len(0.42), k = 0.9 + R() * 0.2, y = new Float32Array(n);
    mix(y, sweep(n, t => k * (88 + 620 * Math.exp(-t / 0.011) + 210 * Math.exp(-t / 0.05)), t => Math.exp(-t / 0.075), { fm: 2.4, ratio: 1.41 + R() * 0.12, fmDecay: 0.05, drive: 2.4 }), 0.62);
    mix(y, sweep(n, t => k * (54 + 120 * Math.exp(-t / 0.028)), t => Math.exp(-t / 0.07), { drive: 1.5 }), 0.55);
    mix(y, mul(svf(noise(n), t => 420 + 3300 * Math.exp(-t / 0.035), 1.1, 1), t => Math.exp(-t / 0.05)), 2.1);
    mix(y, mul(svf(noise(n), 2300, 0.8, 2), t => Math.exp(-t / 0.0045)), 0.85);
    mix(y, mul(svf(noise(n), t => 300 + 1300 * Math.exp(-t / 0.12), 0.6), t => Math.exp(-t / 0.14)), 0.35);
    modes(y, 0, [[k * 1130, 0.035, 0.07], [k * 1710, 0.025, 0.05]]);
    for (let i = 0; i < n; i++) y[i] = Math.tanh(y[i] * 1.25);
    return fin([y], 0.85, 0.12);
  });
  // --- tir ennemi : râpeux, modulé en anneau, menaçant
  yield; B.eshot = V(4, () => {
    const n = len(0.6), k = 0.88 + R() * 0.24, y = new Float32Array(n), rm = 41 + R() * 22;
    mix(y, sweep(n, t => k * (105 + 330 * Math.exp(-t / 0.09)), t => Math.min(1, t / 0.004) * Math.exp(-t / 0.15), { fm: 3.4, ratio: 0.503, fmDecay: 0.22, drive: 2.6 }), 0.8);
    for (let i = 0; i < n; i++) y[i] *= 0.62 + 0.38 * Math.sin(TAU * rm * i / SR);
    mix(y, mul(svf(noise(n), t => 300 + 1500 * Math.exp(-t / 0.11), 1.6, 1), t => Math.exp(-t / 0.1)), 0.9);
    mix(y, sweep(n, t => 48 + 60 * Math.exp(-t / 0.05), t => Math.exp(-t / 0.13)), 0.5);
    return fin([svf(y, 38, 0.7, 2)], 0.8, 0.15);
  });
  // --- impacts métalliques
  const plate = (y, at, f0, a, d) => modes(y, at, [1, 1.47, 2.09, 2.76, 3.63, 4.41, 5.4, 6.83, 8.1].map((r, i) => [f0 * r * (0.97 + R() * 0.06), a * (0.5 + R() * 0.5) / (1 + i * 0.42), d * (0.5 + R() * 0.7) / (1 + i * 0.35), R() * 6]));
  yield; B.metal = V(5, i => {
    const n = len(0.9), y = new Float32Array(n);
    plate(y, 0, 150 + i * 34 + R() * 30, 0.5, 0.17);
    mix(y, mul(svf(noise(n), t => 600 + 3600 * Math.exp(-t / 0.02), 0.8, 1), t => Math.exp(-t / 0.022)), 1.5);
    mix(y, sweep(n, t => 62 + 130 * Math.exp(-t / 0.02), t => Math.exp(-t / 0.07)), 0.9);
    for (let j = 0; j < n; j++) y[j] = Math.tanh(y[j] * 1.3);
    return fin([y], 0.85, 0.2);
  });
  // --- explosions : couches séparées, recombinées à chaque coup
  yield; B.sub = V(2, i => { const n = len(2.4); return fin([sweep(n, t => 29 + i * 4 + 88 * Math.exp(-t / 0.1) + 14 * Math.exp(-t / 0.6), t => Math.min(1, t / 0.003) * (0.75 * Math.exp(-t / 0.36) + 0.5 * Math.exp(-t / 0.09)) * (1 + 0.18 * Math.sin(t * 41 + 2 * Math.sin(t * 17))), { drive: 2.2 })], 0.9, 0.5); });
  yield; B.blast = V(3, i => {
    const n = len(2.8), a = noise(n), out = [0, 1].map(() => { const x = noise(n); for (let j = 0; j < n; j++) x[j] = x[j] * 0.6 + a[j] * 0.8; return x; });
    const wob = 5 + R() * 6, ph = R() * 6;
    return fin(out.map(x => {
      svf(x, t => 95 + 5200 * Math.exp(-t / (0.05 + i * 0.015)) + 850 * Math.exp(-t / 0.5), 0.75);
      const y = mul(x, t => Math.min(1, t / 0.002) * (1.1 * Math.exp(-t / 0.07) + 0.9 * Math.exp(-t / 0.33) + 0.42 * Math.exp(-t / 0.85) * (1 + 0.35 * Math.sin(t * wob * 4 + ph + 2 * Math.sin(t * wob)))));
      for (let j = 0; j < n; j++) y[j] = Math.tanh(y[j] * 2.6);
      return y;
    }), 0.9, 0.7);
  });
  const grains = (n, count, dens, fLo, fHi, dLo, dHi, ton) => {
    const L = new Float32Array(n), Rr = new Float32Array(n);
    for (let g = 0; g < count; g++) {
      const u = R(), at = len(0.02 + dens * -Math.log(1 - u * 0.985)); if (at > n - 400) continue;
      const f = fLo * Math.pow(fHi / fLo, R()), d = dLo * Math.pow(dHi / dLo, R()), p = R(), a = (0.25 + R() * R()) * Math.exp(-at / n * 1.6), m = len(d * 5), l = a * Math.cos(p * 1.57), r = a * Math.sin(p * 1.57);
      if (ton) { const seg = new Float32Array(m); modes(seg, 0, [[f, 1, d, 0], [f * 1.593, 0.5, d * 0.6, 1], [f * 2.41, 0.3, d * 0.4, 2]]); mix(L, seg, l, at); mix(Rr, seg, r, at); }
      else { const seg = mul(svf(noise(m), f, 2.2, 1), t => Math.exp(-t / d)); mix(L, seg, l, at); mix(Rr, seg, r, at); }
    }
    return [L, Rr];
  };
  yield; B.crackle = V(3, () => fin(grains(len(2.4), 130, 0.55, 280, 4200, 0.0015, 0.022, false), 0.85, 0.5));
  yield; B.ice = V(3, () => {
    const n = len(1.7), g = grains(n, 95, 0.26, 1300, 6200, 0.008, 0.085, true), c = grains(n, 80, 0.12, 900, 5200, 0.002, 0.012, false);
    const th = sweep(n, t => 58 + 90 * Math.exp(-t / 0.03), t => Math.exp(-t / 0.13), { drive: 1.6 });
    g.forEach((x, i) => { mix(x, c[i], 1.6); mix(x, th, 0.8); });
    return fin(g, 0.85, 0.4);
  });
  // --- souffle d'un bloc frôlé, passage de vaisseau
  yield; B.whoosh = V(3, i => {
    const n = len(1.0), c = 0.36, bell = (t, w) => Math.exp(-Math.pow((t - c) / w, 2)), x = noise(n), y = new Float32Array(n);
    mix(y, mul(svf(x.slice(), t => 180 + 1150 * bell(t, 0.2) - (t > c ? 80 : 0), 1.3, 1), t => bell(t, t < c ? 0.17 : 0.24)), 1.5);
    mix(y, mul(svf(x, 130 + i * 25, 0.8), t => bell(t, 0.22)), 2.6);
    return fin([y], 0.85, 0.15, 0.03);
  });
  // --- grande cymbale (et sa version inversée)
  const cymb = () => { const n = len(3.2), x = svf(noise(n), 2600, 0.6, 2); plate(x, 0, 523, 0.16, 0.5); plate(x, 0, 871, 0.12, 0.6); return svf(mul(x, t => 0.55 * Math.exp(-t / 0.12) + 0.6 * Math.exp(-t / 0.85)), 8500, 0.6); };
  yield; B.crash = [fin([cymb(), cymb()], 0.8, 0.8)];
  yield; B.rev = [B.crash[0].map(c => { const r = c.slice().reverse(); const n = r.length; for (let i = 0; i < n; i++) r[i] *= 0.3 + 0.7 * i / n; for (let i = 1; i < 480; i++) r[n - i] *= i / 480; return r; })];
  // --- percussions
  yield; B.taiko = V(3, i => {
    const n = len(1.5), f = 49 + i * 5, y = sweep(n, t => f + 62 * Math.exp(-t / 0.022), t => Math.exp(-t / 0.19), { drive: 1.9 });
    modes(y, 0, [[f * 1.59, 0.42, 0.13], [f * 2.14, 0.3, 0.09], [f * 2.95, 0.2, 0.06], [f * 4.2, 0.12, 0.04]]);
    mix(y, mul(svf(noise(n), t => 300 + 2500 * Math.exp(-t / 0.012), 0.7), t => Math.exp(-t / 0.018)), 0.9);
    mix(y, mul(svf(noise(n), 420, 0.8), t => Math.exp(-t / 0.11)), 0.3);
    return fin([y], 0.9, 0.4);
  });
  yield; B.tom = V(3, i => {
    const n = len(0.8), f = 92 + i * 27, y = sweep(n, t => f + 55 * Math.exp(-t / 0.02), t => Math.exp(-t / 0.15), { drive: 1.5 });
    modes(y, 0, [[f * 1.6, 0.35, 0.08], [f * 2.3, 0.25, 0.05]]);
    mix(y, mul(svf(noise(n), 1500, 0.7), t => Math.exp(-t / 0.014)), 0.9);
    return fin([y], 0.85, 0.2);
  });
  yield; B.snare = V(3, () => {
    const n = len(0.45), y = mul(svf(noise(n), 2100 + R() * 300, 0.5, 1), t => 0.8 * Math.exp(-t / 0.05) + 0.3 * Math.exp(-t / 0.12));
    mix(y, sweep(n, t => 185 + 90 * Math.exp(-t / 0.01), t => Math.exp(-t / 0.06)), 0.7);
    return fin([y], 0.8, 0.1);
  });
  yield; B.hat = V(3, () => { const n = len(0.14); return fin([mul(svf(svf(noise(n), 5200, 0.7, 2), 9500, 0.6), t => Math.exp(-t / 0.022))], 0.7, 0.03); });
  yield; B.anvil = V(2, i => { const n = len(1.6), y = new Float32Array(n); plate(y, 0, 196 + i * 61, 0.6, 0.42); mix(y, mul(svf(noise(n), 3000, 0.8, 1), t => Math.exp(-t / 0.006)), 0.8); return fin([svf(y, 4200, 0.6)], 0.8, 0.5); });
  // --- basse : deux scies désaccordées, sub, filtre qui se referme, saturation (harmoniques pour petites enceintes)
  yield; B.bass = [26, 38].map(root => {
    const n = len(1.9), f = mtof(root), y = new Float32Array(n); let a = 0, b = 0.4, c = 0.7;
    for (let i = 0; i < n; i++) { a = (a + f * 1.003 / SR) % 1; b = (b + f * 0.9965 / SR) % 1; c = (c + f * 2.002 / SR) % 1; y[i] = (a - 0.5) + (b - 0.5) + 0.6 * (c - 0.5); }
    svf(y, t => 230 + 1750 * Math.exp(-t / 0.13), 1.2);
    mix(y, sweep(n, () => f, () => 0.7));
    for (let i = 0; i < n; i++) y[i] = Math.tanh(y[i] * 1.5) * Math.exp(-(i / SR) / 0.65);
    return fin([y], 0.8, 0.4, 0.002);
  });
  // --- cordes pincées (Karplus-Strong)
  yield; B.pluck = [50, 62, 74].map(root => {
    const n = len(1.3), f = mtof(root), D = SR / f - 0.5, N = Math.floor(D), fr = D - N, y = new Float32Array(n), ex = svf(noise(N + 2), 3800, 0.6), damp = Math.pow(0.001, 1 / (f * 1.5));
    for (let i = 0; i < n; i++) { if (i < N + 2) { y[i] = ex[i]; continue; } const p = y[i - N] * (1 - fr) + y[i - N - 1] * fr, q = y[i - N - 1] * (1 - fr) + y[Math.max(0, i - N - 2)] * fr; y[i] = damp * (0.62 * p + 0.38 * q); }
    return fin([svf(y, 90, 0.7, 2)], 0.8, 0.3, 0.001);
  });
  // --- cloche de verre (FM), pour les scintillements
  yield; B.bell = [fin([sweep(len(2.6), () => mtof(74), t => Math.exp(-t / 0.55), { fm: 1.6, ratio: 3.51, fmDecay: 0.22 }), sweep(len(2.6), () => mtof(74) * 1.003, t => Math.exp(-t / 0.6), { fm: 1.4, ratio: 3.498, fmDecay: 0.26, ph: 0.5 })], 0.7, 0.6, 0.002)];
  // --- ensembles bouclés
  const str = (h, f) => Math.pow(h, -1.02) * (0.55 + peakAt(f, 480, 260, 0.6) + peakAt(f, 1250, 500, 0.5) + peakAt(f, 2900, 900, 0.55) + peakAt(f, 5200, 1500, 0.25)) / (1 + Math.pow(f / 7500, 4));
  const brs = (h, f) => Math.pow(h, -0.72) * (0.35 + peakAt(f, 520, 330, 1) + peakAt(f, 1250, 520, 0.75) + peakAt(f, 2300, 700, 0.3)) / (1 + Math.pow(f / 3600, 4));
  const vox = (F) => (h, f) => Math.pow(h, -0.55) * (0.03 + F.reduce((s, [c, w, g]) => s + peakAt(f, c, w, g), 0)) / (1 + Math.pow(f / 5000, 4));
  const ah = vox([[640, 130, 1], [1080, 150, 0.62], [2650, 260, 0.2], [3300, 320, 0.13]]), oh = vox([[380, 100, 1], [760, 130, 0.55], [2400, 260, 0.07], [170, 90, 0.7]]);
  const gls = (h, f) => (h === 1 ? 1 : h === 2 ? 0.45 : h === 3 ? 0.35 : h === 5 ? 0.16 : h === 8 ? 0.08 : h === 12 ? 0.035 : 0.004) / (1 + Math.pow(f / 4000, 2));
  const I = (roots, amp, bw, k, w) => roots.map(r => ensemble(mtof(r), amp, bw, r > 59 ? 16 : k, w));
  yield; B.strings = I([40, 54, 68], str, 26, 17, 1);
  yield; B.brass = I([34, 47, 60, 72], brs, 7, 16, 0.55);
  yield; B.choir = I([52, 64, 76], ah, 30, 17, 1);
  yield; B.choirLow = I([36, 48], oh, 26, 17, 0.9);
  yield; B.pad = I([45, 60], gls, 42, 17, 1);
  yield; B.turbine = [ensemble(55, (h, f) => Math.pow(h, -0.8) * (h % 3 === 0 ? 1.5 : h % 2 ? 1 : 0.6) / (1 + Math.pow(f / 1500, 3)), 16, 17, 0.8)];
  // --- bruits bouclés : spectre façonné directement, boucle parfaite
  const band = (shape, k, w) => {
    const n = 1 << k, re = new Float32Array(n), im = new Float32Array(n), hz = SR / n;
    for (let i = 1; i < n / 2; i++) { const m = shape(i * hz); if (m < 1e-5) continue; const p = R() * TAU, q = p + (R() - 0.5) * TAU * w, a = m * (0.4 + 1.2 * R()), lr = a * Math.cos(p), li = a * Math.sin(p), rr = a * Math.cos(q), ri = a * Math.sin(q); re[i] = lr - ri; im[i] = li + rr; re[n - i] = lr + ri; im[n - i] = -li + rr; }
    ifft(re, im); let e = 0; for (let i = 0; i < n; i++) e += re[i] * re[i]; const g = 0.16 / Math.sqrt(e / n); for (let i = 0; i < n; i++) { re[i] *= g; im[i] *= g; } return [re, im];
  };
  yield; B.rumble = [band(f => f < 24 ? 0 : 1 / (1 + Math.pow(f / 70, 1.7)) + 0.012 / (1 + Math.pow(f / 900, 2)), 17, 0.7)];
  yield; B.air = [band(f => f < 60 ? 0 : 1 / (1 + Math.pow(f / 1400, 1.5)), 17, 1)];
  // --- renfort qui arrive : aspiration, claquement doux, traîne harmonique
  yield; B.warp = V(2, i => {
    const n = len(2.2), c = 0.3, out = [0, 1].map(s => {
      const y = mul(svf(noise(n), t => t < c ? 300 + 3400 * Math.pow(t / c, 3) : 350 + 3300 * Math.exp(-(t - c) / 0.12), 1.2, 1), t => t < c ? 0.7 * Math.pow(t / c, 3) : 0.9 * Math.exp(-(t - c) / 0.1) + 0.12 * Math.exp(-(t - c) / 0.6));
      const th = sweep(n - len(c), t => 46 + 130 * Math.exp(-t / 0.04), t => Math.exp(-t / 0.11), { drive: 1.6 }); mix(y, th, 0.42, len(c));
      modes(y, len(c), [62, 69, 74, 78, 81].map((m, j) => [mtof(m + i * 0) * (1 + (s ? 1 : -1) * 0.0015), 0.11 / (1 + j * 0.15), 0.34, j + s]));
      return y; });
    return fin(out, 0.8, 0.6, 0.01);
  });
  // --- radio du contrôle : clic de micro, grésillement, bip, clic de fin (tirage à part : les autres sons ne changent pas)
  yield; { const keep = R; R = rng(4099); B.radio = V(3, () => radioCue(0)); B.radioU = V(3, () => radioCue(1)); R = keep; }
  return B;
}

/**
 * Préparation étalée de la banque (indépendante du contexte audio : possible AVANT le premier clic).
 *   const prep = prepareAudio(seed); à chaque image du chargement : prep.step(8) → true quand tout est prêt ;
 *   puis createAudio(ctx, { seed, prep }). Sans prep, createAudio fait tout d'un coup.
 */
export function prepareAudio(seed = 1, now = () => performance.now()) {
  let r = rng(seed * 7919 + 13); const it = buildBank(), P = { bank: null, step(ms = 8) {
    if (P.bank) return true; const keep = R; R = r; const t0 = now();
    do { const q = it.next(); if (q.done) { P.bank = q.value; break; } } while (now() - t0 < ms);
    r = R; R = keep; return !!P.bank; } };
  return P;
}

/** Réponse impulsionnelle d'un hall immense : premières réflexions, traîne diffuse, aigus qui meurent d'abord */
function hall(ctx, secs) {
  const sr = ctx.sampleRate, n = Math.floor(secs * sr), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const y = b.getChannelData(c), pre = Math.floor(0.022 * sr); let lp = 0, hp = 0, e = 0;
    for (let i = pre; i < n; i++) { const t = (i - pre) / sr, a = Math.min(0.75, 0.09 + 0.75 * Math.exp(-t / 0.55)); lp += a * ((R() * 2 - 1) - lp); hp += 0.02 * (lp - hp); y[i] = (lp - hp) * Math.min(1, t / 0.05 + 0.25) * (Math.exp(-t / (secs * 0.21)) + 0.3 * Math.exp(-t / 0.18)) / Math.sqrt(a); }
    for (let k = 0; k < 9; k++) y[pre + Math.floor((0.004 + R() * 0.075) * sr)] += (R() < 0.5 ? -1 : 1) * 2.2 * (1 - k * 0.08);
    for (let i = 0; i < n; i++) e += y[i] * y[i]; const g = 0.55 / Math.sqrt(e); for (let i = 0; i < n; i++) y[i] *= g * Math.min(1, (n - i) / (0.2 * sr));
  }
  return b;
}

// ============================================================ Partition (originale)
// Accord : [basse, voix...]. Mélodie par mesure : [pas de départ /16, durée en pas, note]
const A = {
  bpm: 104,
  ch: [[38, 53, 57, 62, 64], [36, 53, 57, 60, 64], [35, 55, 59, 62, 69], [34, 53, 57, 62, 65], [31, 55, 58, 62, 65], [33, 53, 57, 62, 69], [27, 55, 58, 62, 67], [33, 52, 57, 62, 64],
       [34, 53, 58, 62, 65], [34, 52, 55, 60, 67], [33, 52, 55, 60, 64], [38, 53, 57, 62, 65], [31, 53, 58, 62, 67], [27, 55, 58, 62, 70], [34, 53, 55, 58, 61], [33, 52, 57, 61, 64]],
  half: { 7: [33, 52, 57, 61, 64] }, // résolution au milieu de la mesure 8
  mel: [[[0, 6, 62], [6, 2, 64], [8, 8, 69]], [[0, 6, 72], [6, 2, 69], [8, 8, 67]], [[0, 6, 71], [6, 2, 74], [8, 8, 67]], [[0, 4, 65], [4, 4, 67], [8, 8, 69]],
        [[0, 6, 70], [6, 2, 72], [8, 8, 74]], [[0, 6, 77], [6, 2, 76], [8, 8, 69]], [[0, 4, 67], [4, 4, 70], [8, 8, 74]], [[0, 8, 74], [8, 4, 73], [12, 4, 76]],
        [[0, 8, 77], [8, 4, 74], [12, 4, 70]], [[0, 8, 76], [8, 4, 72], [12, 4, 67]], [[0, 6, 72], [6, 2, 74], [8, 8, 76]], [[0, 4, 77], [4, 4, 76], [8, 8, 74]],
        [[0, 6, 70], [6, 2, 69], [8, 4, 67], [12, 4, 74]], [[0, 8, 79], [8, 4, 77], [12, 4, 74]], [[0, 8, 73], [8, 4, 70], [12, 4, 67]], [[0, 8, 69], [8, 4, 73], [12, 4, 76]]],
};
const G = { // le géant : accords à distance de tierce et de triton, lent et colossal
  bpm: 72,
  ch: [[26, 50, 57, 62, 65], [25, 49, 54, 58, 61], [26, 53, 57, 62, 69], [22, 53, 58, 61, 65], [31, 50, 55, 58, 62], [27, 51, 54, 58, 63], [30, 49, 54, 58, 66], [33, 49, 52, 58, 64]],
  mel: [[[0, 12, 62], [12, 4, 65]], [[0, 12, 61], [12, 4, 58]], [[0, 8, 62], [8, 8, 69]], [[0, 12, 65], [12, 4, 61]], [[0, 12, 67], [12, 4, 70]], [[0, 12, 66], [12, 4, 63]], [[0, 8, 70], [8, 8, 73]], [[0, 8, 70], [8, 6, 69], [14, 2, 61]]],
};
const F = { // finale en ré majeur : naissance (2 mesures), thème triomphant (12), puis boucle douce (8)
  bpm: 92, loop: 14,
  ch: [[38, 50, 57, 62, 69], [33, 55, 59, 62, 69], [38, 57, 62, 66, 69], [37, 57, 61, 64, 69], [35, 54, 59, 62, 66], [31, 55, 59, 62, 67], [28, 55, 59, 62, 64], [30, 57, 62, 66, 69], [31, 55, 58, 62, 67], [33, 57, 62, 64, 69],
       [34, 58, 62, 65, 70], [36, 55, 60, 64, 67], [38, 57, 62, 66, 69], [38, 57, 62, 64, 66],
       [38, 57, 62, 64, 66], [38, 55, 59, 62, 66], [35, 54, 57, 62, 66], [31, 55, 59, 62, 66], [30, 57, 62, 64, 69], [28, 55, 59, 62, 66], [38, 55, 58, 62, 67], [38, 54, 57, 62, 64]],
  mel: [[], [], [[0, 6, 62], [6, 2, 64], [8, 8, 69]], [[0, 6, 73], [6, 2, 69], [8, 8, 76]], [[0, 6, 74], [6, 2, 71], [8, 8, 66]], [[0, 4, 67], [4, 4, 69], [8, 8, 71]], [[0, 6, 74], [6, 2, 76], [8, 8, 79]], [[0, 6, 78], [6, 2, 76], [8, 8, 69]],
        [[0, 4, 70], [4, 4, 74], [8, 8, 79]], [[0, 8, 81], [8, 4, 76], [12, 4, 73]], [[0, 6, 77], [6, 2, 79], [8, 4, 77], [12, 4, 74]], [[0, 6, 76], [6, 2, 77], [8, 8, 79]], [[0, 16, 81]], [[0, 16, 78]],
        [[0, 6, 62], [6, 2, 64], [8, 8, 69]], [[0, 16, 66]], [[0, 6, 74], [6, 2, 71], [8, 8, 66]], [[8, 8, 71]], [[0, 6, 78], [6, 2, 76], [8, 8, 69]], [[0, 16, 67]], [[0, 8, 70], [8, 8, 67]], [[0, 16, 66]]],
};
const ARP = [0, 2, 3, 1, 2, 3, 0, 2, 3, 1, 2, 3, 0, 3, 2, 1], ACC = [1, .45, .5, .85, .45, .5, .8, .45, .95, .5, .45, .85, .45, .5, .8, .55];

// ============================================================ Moteur
export function createAudio(ctx, { seed = 1, lookahead = 0.24, volume = 1, prep = prepareAudio(seed) } = {}) {
  prep.step(Infinity); const raw = prep.bank; R = rng(seed * 6007 + 3); const rnd = rng(seed * 104729 + 7);
  const bank = {}; for (const k in raw) bank[k] = raw[k].map(chs => { const b = ctx.createBuffer(chs.length, chs[0].length, SR); chs.forEach((c, i) => b.copyToChannel(c, i)); return b; });
  const ROOT = { strings: [40, 54, 68], brass: [34, 47, 60, 72], choir: [52, 64, 76], choirLow: [36, 48], pad: [45, 60], bass: [26, 38], pluck: [50, 62, 74], bell: [74] };

  // ---------- table de mixage
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filt = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
  const curve = fn => { const c = new Float32Array(4097); for (let i = 0; i < 4097; i++) c[i] = fn(i / 2048 - 1); return c; };
  // master → colle → limiteur → écrêteur doux (plafond 0.86 ≈ -1.3 dBFS) → sortie
  const clip = ctx.createWaveShaper(); clip.curve = curve(x => { const a = Math.abs(x), k = 0.68, c = 0.86; return Math.sign(x) * (a < k ? a : k + (c - k) * Math.tanh((a - k) / (c - k))); }); clip.connect(ctx.destination);
  const comp = (th, kn, ra, at, re, to) => { const c = ctx.createDynamicsCompressor(); c.threshold.value = th; c.knee.value = kn; c.ratio.value = ra; c.attack.value = at; c.release.value = re; c.connect(to); return c; };
  const limTrim = gain(0.9, clip), lim = comp(-5, 2, 20, 0.001, 0.12, limTrim), glue = comp(-17, 10, 2.2, 0.012, 0.22, gain(0.62, lim)); // compense le gain automatique du compresseur
 
  const master = gain(volume, glue);
  const all = filt('lowpass', 20000, 0.5, master); // assourdissement général (ralenti)
  const music = gain(1), duckG = gain(1), musLP = filt('lowpass', 20000, 0.5, all); const shHi = ctx.createBiquadFilter(), shLo = ctx.createBiquadFilter(); shHi.type = 'highshelf'; shHi.frequency.value = 1700; shHi.gain.value = 5; shLo.type = 'lowshelf'; shLo.frequency.value = 130; shLo.gain.value = -2.5;
  const lvl = gain(0.4), lvlV = gain(0.4); music.connect(lvl); lvl.connect(shLo); shLo.connect(shHi); shHi.connect(duckG); duckG.connect(musLP);
  const sfx = gain(0.8, all), eng = gain(1, all);
  const conv = ctx.createConvolver(); conv.normalize = false; conv.buffer = hall(ctx, 3.4);
  const verb = filt('highpass', 110, 0.6, conv); const verbOut = gain(0.95, all); conv.connect(verbOut);
  const musVerb = gain(1, lvlV); lvlV.connect(verb); // suit la musique (coupée au silence, mais la traîne reste)
  // hauteur commune : un seul nœud pilote le « detune » de toutes les voix (ralenti)
  const pitch = ctx.createConstantSource(); pitch.offset.value = 0; pitch.start(0);
  const bus = (g, send, hp = 0) => { const out = gain(g, music); const s = gain(send * g, musVerb); const inp = hp ? filt('highpass', hp, 0.6) : gain(1); inp.connect(out); inp.connect(s); inp.level = out; return inp; };
  const MB = {
    pad: bus(0.55, 0.5, 120), strings: bus(0.62, 0.4, 130), choir: bus(0.6, 0.6, 150), low: bus(0.6, 0.45, 45), brass: bus(0.86, 0.42, 70),
    ost: bus(0.72, 0.28, 160), bass: bus(0.44, 0.05, 30), perc: bus(0.85, 0.24, 28), top: bus(0.62, 0.3, 300), bell: bus(0.5, 0.7, 300),
  };

  // ---------- voix
  const api0 = {}, groups = {}, MAXV = { shot: 5, eshot: 6, hit: 5, boom: 14, ice: 4, wh: 5, mus: 64, perc: 18, ui: 10, big: 24, radio: 1 };
  function limit(name, v, when) {
    const g = groups[name] || (groups[name] = []); let j = 0;
    for (let i = 0; i < g.length; i++) if (g[i].end > when) g[j++] = g[i]; g.length = j;
    if (j >= (MAXV[name] || 12)) { // vole la plus ancienne, sans clic
      const o = g.shift(), p = o.g.gain; if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(when); else p.cancelScheduledValues(when);
      p.setTargetAtTime(0, when, 0.012); try { o.src.stop(when + 0.08); } catch { /* déjà arrêtée */ }
    }
    g.push(v);
  }
  api0.voices = () => Object.values(groups).reduce((s, g) => s + g.length, 0);
  const pick = a => a[Math.min(a.length - 1, Math.floor(rnd() * a.length))];
  const vary = (x, k) => x * (1 + (rnd() * 2 - 1) * k);
  /** Joue un tampon. o : { g, pan, pan2, rate, rate2, lp, lp2, hp, att, dur, rel, loop, off, out, send, grp, glide, fixed } */
  function play(b, when, o) {
    const src = ctx.createBufferSource(); src.buffer = b; const t0 = Math.max(0, when), rate = o.rate || 1;
    src.playbackRate.setValueAtTime(rate, t0);
    const natural = (b.duration - (o.off && !o.loop ? o.off : 0)) / Math.min(rate, o.rate2 || rate);
    const dur = o.dur !== undefined ? o.dur : natural, rel = o.rel || 0.05, att = o.att || 0, end = t0 + dur + (o.dur !== undefined ? rel * 5 : 0);
    if (o.rate2) src.playbackRate.exponentialRampToValueAtTime(o.rate2, t0 + (o.glide || dur));
    const g = ctx.createGain(), v = o.g;
    if (att) { g.gain.setValueAtTime(0, t0); if (att > 0.25) g.gain.setTargetAtTime(v, t0, att / 3); else g.gain.linearRampToValueAtTime(v, t0 + att); } else g.gain.setValueAtTime(v, t0);
    if (o.dur !== undefined) g.gain.setTargetAtTime(0, t0 + (att > 0.25 ? dur : Math.max(dur, att)), rel);
    let n = src; const nodes = [src, g];
    if (o.loop) src.loop = true;
    const flt = (type, f, f2) => { const q = filt(type, f, o.q || 0.6); if (f2) { q.frequency.setValueAtTime(f, t0); q.frequency.exponentialRampToValueAtTime(f2, t0 + (o.lpT || dur)); } n.connect(q); n = q; nodes.push(q); };
    if (o.lp && (o.lp < 15000 || o.lp2)) flt('lowpass', o.lp, o.lp2); if (o.hp) flt('highpass', o.hp);
    n.connect(g); n = g;
    if (o.pan) { const p = ctx.createStereoPanner(); p.pan.setValueAtTime(clamp(o.pan, -1, 1), t0); if (o.pan2 !== undefined) p.pan.linearRampToValueAtTime(clamp(o.pan2, -1, 1), t0 + (o.glide || dur)); n.connect(p); n = p; nodes.push(p); }
    n.connect(o.out || sfx);
    if (o.send) { const s = gain(o.send, verb); n.connect(s); nodes.push(s); }
    if (!o.fixed) pitch.connect(src.detune);
    src.onended = () => { if (!o.fixed) try { pitch.disconnect(src.detune); } catch { /* */ } for (const x of nodes) x.disconnect(); };
    src.start(t0, o.loop ? (o.off || 0) % b.duration : o.off || 0); src.stop(end + 0.02);
    const voice = { src, g, end: end + 0.02 }; limit(o.grp || 'big', voice, t0); return voice;
  }
  function note(inst, m, when, dur, v, o = {}) {
    const rs = ROOT[inst]; let k = 0; for (let i = 1; i < rs.length; i++) if (Math.abs(rs[i] - m) < Math.abs(rs[k] - m)) k = i;
    const b = bank[inst][k], loop = inst !== 'bass' && inst !== 'pluck' && inst !== 'bell';
    return play(b, when, { rate: Math.pow(2, (m - rs[k] + (o.cents || 0) / 100) / 12), g: v, dur: loop || o.cut ? dur : undefined, loop, off: loop ? rnd() * b.duration : 0, grp: 'mus', ...o });
  }
  function duck(when, k, hold = 0.12, back = 0.35) { duckG.gain.setTargetAtTime(1 - k, when, 0.012); duckG.gain.setTargetAtTime(1, when + hold, back); }

  // ---------- moteurs : quatre couches bouclées permanentes
  const loopSrc = (b, to, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; pitch.connect(s.detune); s.connect(to); s.start(0); return s; };
  const engGain = gain(0, eng), engLP = filt('lowpass', 300, 0.8, engGain), engSend = gain(0, verb); engGain.connect(engSend);
  const E = { rum: gain(0, engLP), tur: gain(0, engLP), jet: gain(0, engGain), wind: gain(0, eng), boss: gain(0, sfx), breath: gain(0, master), dark: gain(0, musLP) };
  const jetBP = filt('bandpass', 700, 0.7, E.jet), windBP = filt('bandpass', 500, 0.5, E.wind), bossLP = filt('lowpass', 260, 1.2, E.boss);
  const L = { rum: loopSrc(bank.rumble[0], E.rum), tur: loopSrc(bank.turbine[0], E.tur, 0.8), tur2: loopSrc(bank.turbine[0], E.tur, 1.21), jet: loopSrc(bank.air[0], jetBP, 1), wind: loopSrc(bank.air[0], windBP, 0.63), boss: loopSrc(bank.brass[0], bossLP, 0.45), br: loopSrc(bank.air[0], E.breath, 0.4), dark: loopSrc(bank.choirLow[0], E.dark, 1) };
  // vie : deux oscillateurs lents et incommensurables modulent le grondement
  const lfo = (f, d, p) => { const o = ctx.createOscillator(); o.frequency.value = f; const g = gain(d, p); o.connect(g); o.start(0); return o; };
  const lfos = [lfo(0.37, 0.05, E.rum.gain), lfo(5.3, 0.03, E.rum.gain), lfo(0.23, 60, engLP.frequency), lfo(7.9, 0.018, E.tur.gain)];
  const LV = [0.4, 0.46, 0.54, 0.58, 0.54, 0.82]; // niveau de la musique : vagues 0-3, géant, finale
  const last = new Map();
  /** écrit une automation seulement si la valeur change vraiment */
  const set = (p, v, when, tc = 0.05) => { const l = last.get(p); if (l !== undefined && Math.abs(l - v) <= 0.004 * Math.max(Math.abs(v), Math.abs(l), 0.02)) return; last.set(p, v); p.setTargetAtTime(v, when, tc); };

  // ---------- état
  const S = { mode: 'game', lv: -1, bar: 0, step: 0, next: -1, want: 0, sw: -1, swSteps: 0, engK: 1, heart: 0, form: A, key: 0, deadAt: Infinity, tension: 0, ecl: 0, chord: A.ch[0], lastT: -1 };

  // ============================================================ musique
  const H = (t, k = 0.006) => t + rnd() * k; // humanisation (toujours en retard, jamais dans le passé)
  function hit(name, t, v, o = {}) { play(o.b || pick(bank[name]), H(t, 0.005), { g: vary(v, 0.1), rate: vary(o.rate || 1, 0.02), pan: o.pan || 0, out: o.out || MB.perc, grp: 'perc', lp: o.lp, send: o.send }); }
  function chordAt(f, bar, step) { return (f.half && step >= 8 && f.half[bar]) || f.ch[bar]; }
  function pads(c, t, d, v, inst, out, o = {}) { for (let i = 1; i < c.length; i++) note(inst, c[i] + S.key + (o.oct || 0), H(t, 0.02), d, v * (i === 4 ? 0.85 : 1), { out, att: o.att || 0.5, rel: o.rel || 0.35, pan: (i - 2.5) * 0.28, cents: (rnd() - 0.5) * 8 }); }
  function lead(m, t, d, v, bright = 1) { // cuivres : attaque qui s'ouvre, octave grave, cordes en doublure
    note('brass', m, H(t), d, v, { out: MB.brass, att: 0.045, rel: 0.09, lp: 700, lp2: 3400 * bright, lpT: 0.16, pan: -0.12, cents: -3 });
    note('brass', m - 12, H(t), d, v * 0.8, { out: MB.brass, att: 0.05, rel: 0.1, lp: 500, lp2: 2200 * bright, lpT: 0.2, pan: 0.16, cents: 4 });
  }
  function impact(t, v) { hit('taiko', t, v, { rate: 0.85 }); play(bank.sub[0], t, { g: 0.55 * v, out: MB.perc, grp: 'perc' }); play(bank.crash[0], t, { g: 0.4 * v, out: MB.top, grp: 'perc' }); }

  function stepGame(t, d) {
    const { bar, step, lv, key } = S, c = chordAt(A, bar, step), T = S.tension, bd = d * 16; S.chord = c;
    const P = [.62, .68, .74, .8, .84, .9, 1, .78][bar % 8] * (bar >= 8 ? 1.08 : 1) * (lv === 1 ? 1.1 : 1);
    const first = step === 0, half = A.half[bar];
    if (first || (half && step === 8)) {
      const dd = half ? bd / 2 : bd;
      pads(c, t, dd * 0.98, [0.3, 0.2, 0.16, 0.14][lv], 'pad', MB.pad, { att: lv ? 0.3 : 0.9, rel: 0.5 });
      if (lv === 0) pads(c, t, dd * 0.96, 0.10, 'choir', MB.choir, { att: 1.2, rel: 0.5 });
      if (lv >= 2) pads(c, t, dd * 0.96, (lv === 3 ? 0.21 : 0.2) * P, 'strings', MB.strings, { att: 0.16, rel: 0.2 });
      if (lv === 3) pads(c, t, dd * 0.96, 0.12, 'choir', MB.choir, { att: 0.22, rel: 0.25, oct: bar >= 8 ? 12 : 0 });
      note('choirLow', c[0] + 12 + key, t, dd * 0.95, [0.22, 0.16, 0.2, 0.22][lv], { out: MB.low, att: 0.3, rel: 0.3 });
    }
    // basse et pulsation
    const b = c[0] + key < 32 ? c[0] + key + 12 : c[0] + key;
    if (lv === 0) { if (step % 8 === 0) note('bass', b, H(t), 0, 0.34, { out: MB.bass, lp: 420 }); if (step % 8 === 2) note('bass', b, H(t), 0, 0.2, { out: MB.bass, lp: 320 }); if (step === 0 || step === 2) hit('taiko', t, step ? 0.14 : 0.22, { rate: 0.9, lp: 500 }); }
    else { const on = [1, 0, .5, .8, 0, .5, .85, 0, .95, 0, .5, .8, 0, .5, .8, .4][step]; if (on && (lv > 1 || step % 2 === 0 || step === 3 || step === 11)) note('bass', step === 14 ? b + 12 : b, H(t, 0.004), d * 1.7, 0.46 * vary(on, 0.1), { out: MB.bass, lp: lv === 1 ? 900 : 2600, cut: 1, rel: 0.05 }); }
    // motif lointain en cloches : promesse du thème
    if (lv <= 1 && (bar % 4 === 0 || bar % 8 === 5)) for (const [s, , m] of A.mel[bar]) if (s === step) note('bell', m + key + 12, H(t, 0.02), 0, lv ? 0.2 : 0.3, { out: MB.bell, pan: rnd() - 0.5 });
    if (lv === 0 && bar % 4 === 2 && step === 8) note('bell', c[4] + 12, H(t), 0, 0.14, { out: MB.bell, pan: 0.6 });
    // ostinato : pincé + archet court, accents 3+3+2
    if (lv >= 1) {
      const m = c[1 + ARP[step]] + 12 + key, a = ACC[step] * (0.9 + rnd() * 0.2) * P;
      note('pluck', m, H(t, 0.004), 0.3, 0.34 * a, { out: MB.ost, cut: 1, rel: 0.09, pan: step & 1 ? 0.32 : -0.32 });
      note('strings', m - 12, H(t, 0.005), 0.06, 0.36 * a, { out: MB.ost, att: 0.012, rel: 0.045, pan: step & 1 ? -0.2 : 0.2 });
      if (lv === 3 && ACC[step] > 0.7) note('strings', m + 12, H(t, 0.005), 0.05, 0.17 * a, { out: MB.ost, att: 0.012, rel: 0.05 });
      hit('hat', t, (step % 4 === 2 ? 0.34 : step % 2 ? 0.1 : 0.2) * (lv === 1 ? 0.7 : 1), { out: MB.top, pan: 0.3 });
    }
    // percussions
    if (lv === 1) { if (step === 0 || step === 10) hit('taiko', t, step ? 0.34 : 0.5); if (step === 8 && bar % 2) hit('tom', t, 0.25); }
    if (lv >= 2) {
      const tk = [1, 0, 0, .5, 0, 0, .75, 0, .9, 0, 0, .55, 0, .3, .7, 0][step], k = lv === 3 ? 1 : 0.82; if (tk && !(bar % 8 === 7 && step > 7)) hit('taiko', t, 0.66 * tk * k * P);
      const tm = [0, 0, .3, 0, .6, 0, 0, .3, 0, 0, .5, 0, .65, 0, .3, .4][step]; if (tm && (bar % 8 > 1 || lv === 3)) hit('tom', t, 0.38 * tm * k * P, { b: bank.tom[(step >> 1) % 3], pan: ((step >> 1) % 3 - 1) * 0.45 });
      if (step === 4 || step === 12) hit('snare', t, 0.3 * k); else if (lv === 3) hit('snare', t, (0.05 + 0.06 * ACC[step]) * P);
      if (bar % 4 === 3 && step >= 10) hit('tom', t, 0.2 + (step - 10) * 0.05, { b: bank.tom[2 - ((step - 10) >> 1)], pan: 0.4 - (step - 10) * 0.16 });
      if (step === 12 && bar % 2) hit('anvil', t, 0.16, { pan: -0.4 });
      if (first && bar % 8 === 0) impact(t, 0.75); else if (first && bar % 4 === 0) play(bank.crash[0], t, { g: 0.24, out: MB.top, grp: 'perc', rate: 1.1 });
    }
    // thème : bribe au cor grave (2), complet (3)
    if (lv === 2 && bar % 4 < 2) for (const [s, l, m] of A.mel[bar]) if (s === step) note('brass', m - 12 + key, H(t), l * d * 0.94, 0.34, { out: MB.brass, att: 0.07, rel: 0.12, lp: 420, lp2: 1500, lpT: 0.3 });
    if (lv === 2 && bar % 4 >= 2) for (const [s, l, m] of A.mel[bar]) if (s === step) note('strings', m + key, H(t), l * d * 0.98, 0.3, { out: MB.strings, att: 0.08, rel: 0.14 });
    if (lv === 3) {
      for (const [s, l, m] of A.mel[bar]) if (s === step) { lead(m + key, t, l * d * 0.93, 0.46); note('strings', m + key + 12, H(t), l * d * 0.97, 0.24, { out: MB.strings, att: 0.06, rel: 0.12 }); }
      if ((step === 0 || step === 3 || step === 6) && bar % 2) for (const i of [1, 2, 3]) note('brass', c[i] + key, H(t), 0.09, 0.17, { out: MB.brass, att: 0.015, rel: 0.05, lp: 2400, pan: (i - 2) * 0.5 });
    }
    // tension : trémolo aigu en demi-ton
    if (T > 0.35 && lv >= 1) note('strings', c[4] + 12 + key + (step % 8 > 5 ? 1 : 0), H(t, 0.008), 0.04, 0.2 * (T - 0.25), { out: MB.strings, att: 0.015, rel: 0.03, pan: step & 1 ? 0.6 : -0.6 });
  }
  function stepBoss(t, d) {
    const { bar, step } = S, c = G.ch[bar], bd = d * 16, T = S.tension; S.chord = c;
    if (step === 0) {
      pads(c, t, bd * 0.97, 0.3, 'choir', MB.choir, { att: 0.35, rel: 0.4 }); pads(c, t, bd * 0.97, 0.17, 'strings', MB.strings, { att: 0.3, rel: 0.3 });
      note('choirLow', c[0] + 12, t, bd * 0.95, 0.5, { out: MB.low, att: 0.2, rel: 0.35 }); note('choirLow', c[0] + 24, t, bd * 0.95, 0.36, { out: MB.low, att: 0.25, rel: 0.35, cents: 6 });
      for (const [m, v] of [[c[0] + 12, .5], [c[0] + 19, .26], [c[0] + 24, .3]]) note('brass', m, H(t), bd * 0.55, v, { out: MB.brass, att: 0.06, rel: 0.5, lp: 260, lp2: 1900, lpT: 0.5 });
      play(bank.sub[1], t, { g: 0.5, out: MB.perc, grp: 'perc' }); if (bar % 4 === 0) play(bank.crash[0], t, { g: 0.42, rate: 0.7, out: MB.top, grp: 'perc' });
    }
    const tk = [1, 0, 0, 0, 0, 0, .55, .7, .95, 0, 0, .4, 0, 0, .75, .55][step]; if (tk) { hit('taiko', t, 0.95 * tk, { rate: 0.8 }); if (tk > 0.9) hit('taiko', t, 0.5, { rate: 1.25, pan: 0.4 }); }
    if (step === 4 || step === 12) { hit('anvil', t, 0.4, { rate: 0.62, pan: step === 4 ? -0.5 : 0.5 }); hit('snare', t, 0.34, { rate: 0.7 }); }
    if (bar % 2 && step >= 12) hit('tom', t, 0.3 + (step - 12) * 0.1, { b: bank.tom[(15 - step) % 3], rate: 0.85, pan: (step - 13.5) * 0.3 });
    // cordes graves obstinées, frottement de demi-ton
    const o = [0, 0, 12, 0, 1, 0, 12, 0, 0, 0, 12, 0, 1, 0, 3, 1][step], a = ACC[step]; note('strings', c[0] + 24 + o, H(t, 0.005), 0.09, 0.42 * a, { out: MB.ost, att: 0.012, rel: 0.05, pan: step & 1 ? 0.25 : -0.25 });
    if (step % 2 === 0) note('bass', c[0] + 12 + (o === 1 ? 1 : 0), H(t, 0.004), d * 1.6, 0.42 * a, { out: MB.bass, cut: 1, rel: 0.06, lp: 1500 });
    for (const [s, l, m] of G.mel[bar]) if (s === step) { lead(m, t, l * d * 0.95, 0.44, 0.85); note('choir', m + 12, H(t), l * d * 0.97, 0.26, { out: MB.choir, att: 0.12, rel: 0.25 }); }
    if (T > 0.3) note('strings', c[4] + 12 + (step & 1), H(t, 0.008), 0.06, 0.24 * (T - 0.2), { out: MB.strings, att: 0.015, rel: 0.04 });
  }
  function stepFinale(t, d) {
    const { bar, step } = S, c = F.ch[bar], bd = d * 16, big = bar >= 2 && bar < 14, soft = bar >= 14; S.chord = c;
    if (step === 0) {
      if (bar === 0) { // du silence naît l'accord : ré-la, puis tout le chœur
        for (const [m, v, a] of [[50, .5, 1.2], [57, .42, 1.6], [62, .4, 2], [69, .34, 2.4], [74, .26, 2.8], [78, .22, 3.2]]) note('choir', m, t, bd * 1.95, v * 0.62, { out: MB.choir, att: a * 3, rel: 0.4, pan: rnd() - 0.5 });
        for (const m of [38, 45, 50, 62, 66]) note('strings', m, t, bd * 1.95, 0.2, { out: MB.strings, att: 7, rel: 0.4, pan: rnd() - 0.5 });
        note('choirLow', 38, t, bd * 1.9, 0.4, { out: MB.low, att: 4.5, rel: 0.4 });
      } else {
        const last13 = bar === 13;
        pads(c, t, bd * 0.98, soft ? 0.2 : big ? 0.24 : 0.12, 'choir', MB.choir, { att: soft ? 0.9 : 0.12, rel: 0.4, oct: big && bar % 2 ? 12 : 0 });
        pads(c, t, bd * 0.98, soft ? 0.12 : 0.24, 'strings', MB.strings, { att: soft ? 0.8 : 0.1, rel: 0.35, oct: big ? 12 : 0 });
        pads(c, t, bd * 0.98, soft ? 0.26 : 0.1, 'pad', MB.pad, { att: 0.5, rel: 0.5 });
        note('choirLow', c[0] + 12, t, bd * 0.95, soft ? 0.22 : 0.4, { out: MB.low, att: 0.15, rel: 0.4 });
        if (big) { for (const i of [1, 2, 3]) note('brass', c[i], H(t), bd * (last13 ? 0.9 : 0.6), 0.2, { out: MB.brass, att: 0.05, rel: 0.4, lp: 500, lp2: 2600, lpT: 0.4, pan: (i - 2) * 0.5 }); note('brass', c[0] + 12, t, bd * 0.7, 0.36, { out: MB.brass, att: 0.05, rel: 0.4, lp: 400, lp2: 1700, lpT: 0.4 }); }
      }
      if (bar === 2 || bar === 10 || bar === 12) impact(t, bar === 10 ? 0.85 : 1.1); else if (big && bar % 2 === 0) play(bank.crash[0], t, { g: 0.26, out: MB.top, grp: 'perc' });
    }
    // roulement qui porte vers le thème
    if (bar === 1) { const k = step / 15; hit('tom', t, 0.05 + 0.4 * k * k, { b: bank.tom[step % 3], pan: (step % 3 - 1) * 0.4 }); hit('snare', t, 0.02 + 0.2 * k * k); if (step >= 8) hit('taiko', t, 0.5 * k * k); if (step === 0) { const D = bd, b = bank.rev[0]; play(b, t, { g: 0.55, out: MB.top, off: Math.max(0, b.duration - D), grp: 'perc' }); } }
    if (big) {
      const tk = [1, 0, 0, .4, 0, 0, .7, 0, .9, 0, 0, .4, 0, 0, .6, .5][step], fade = bar >= 12 ? 0.55 : 1; if (tk) hit('taiko', t, 0.72 * tk * fade); if ((step === 4 || step === 12) && bar < 13) hit('snare', t, 0.3 * fade); else if (bar < 12) hit('snare', t, 0.04 + 0.06 * ACC[step]);
      if (bar % 4 === 1 && step >= 12) hit('tom', t, 0.3 + (step - 12) * 0.06, { b: bank.tom[(15 - step) % 3] });
      if (step % 2 === 0) note('bass', step === 6 || step === 14 ? c[0] + 12 : c[0] < 30 ? c[0] + 12 : c[0], H(t, 0.004), d * 1.7, 0.46 * ACC[step], { out: MB.bass, cut: 1, rel: 0.06, lp: 2200 });
      const m = c[1 + ARP[step]] + 12; note('pluck', m, H(t, 0.004), 0.3, 0.3 * ACC[step], { out: MB.ost, cut: 1, rel: 0.1, pan: step & 1 ? 0.35 : -0.35 }); note('strings', m, H(t, 0.004), 0.06, 0.26 * ACC[step], { out: MB.ost, att: 0.012, rel: 0.05 });
    }
    for (const [s, l, m] of F.mel[bar]) if (s === step) {
      if (big) { lead(m, t, l * d * 0.95, 0.5, 1.2); note('strings', m + 12, H(t), l * d * 0.98, 0.26, { out: MB.strings, att: 0.06, rel: 0.15 }); note('choir', m, H(t), l * d * 0.98, 0.26, { out: MB.choir, att: 0.08, rel: 0.2 }); }
      else { note('bell', m + 12, H(t, 0.02), 0, 0.3, { out: MB.bell, pan: (rnd() - 0.5) * 0.8 }); note('strings', m, H(t), l * d, 0.12, { out: MB.strings, att: 0.35, rel: 0.4 }); }
    }
    // scintillements : étoiles qui arrivent
    const dens = bar < 2 ? 0.45 : big ? 0.3 : 0.16; if (rnd() < dens) note('bell', c[1 + Math.floor(rnd() * 4)] + (rnd() < 0.5 ? 24 : 12), H(t, 0.05), 0, (0.05 + 0.13 * rnd()) * (bar === 0 ? 0.4 + step / 16 : 1), { out: MB.bell, pan: rnd() * 1.8 - 0.9 });
    if (soft && step % 8 === 0) note('bass', c[0], H(t), 0, 0.2, { out: MB.bass, lp: 380 });
  }
  function stepOver(t, d) { // après la défaite : ré mineur suspendu, presque rien
    const { bar, step } = S; if (step) return; const c = A.ch[[0, 4, 6, 7][bar % 4]]; S.chord = c;
    pads(c, t, d * 16, 0.2, 'pad', MB.pad, { att: 1.4, rel: 0.8 }); note('choirLow', c[0] + 12, t, d * 15, 0.16, { out: MB.low, att: 1.2, rel: 0.7 }); if (bar % 2 === 0) note('bell', c[4] + 12, t + d * 6, 0, 0.12, { out: MB.bell });
  }
  const formOf = () => S.mode === 'finale' ? F : S.lv === 4 ? G : A;
  function advance(t, d) {
    S.step++; if (S.step < 16) return; S.step = 0; S.bar++;
    if (S.sw >= 0 && S.mode === 'game') { S.lv = S.sw; S.sw = -1; S.bar = 0; S.key = S.lv === 3 ? 3 : 0; if (S.lv > 0) impact(t + d, S.lv === 4 ? 1.2 : 0.8); return; }
    const f = formOf(), n = f.ch.length; if (S.bar >= n) S.bar = f.loop || 0;
  }
  function sequence(when, slow) {
    if (S.next < 0) S.next = when + 0.06;
    const lim2 = when + lookahead; let guard = 0;
    while (S.next < lim2 && guard++ < 512) {
      const f = S.mode === 'over' ? A : formOf(), d = 60 / f.bpm / 4 * (1 + 0.5 * slow) * (S.mode === 'over' ? 1.5 : 1), late = when - S.next;
      // changement de vague : roulement + cymbale inversée jusqu'à la prochaine mesure
      if (S.mode === 'game' && S.want !== S.lv && S.sw < 0 && 16 - S.step >= 6 && 16 - S.step <= 12) {
        S.sw = S.want; const left = 16 - S.step, D = left * d, b = bank.rev[0]; S.swSteps = left;
        if (S.want > S.lv && late < 0.1) { play(b, Math.max(when, S.next), { g: 0.6, out: MB.top, off: Math.max(0, b.duration - D), grp: 'perc' }); }
      }
      if (late < 0.09) { // en retard de plus : la note est sautée plutôt que jouée en paquet
        const t = Math.max(S.next, when);
        if (S.mode === 'over') stepOver(t, d);
        else if (S.mode === 'finale') stepFinale(t, d);
        else if (S.mode === 'game') {
          if (S.lv === 4) stepBoss(t, d); else stepGame(t, d);
          if (S.sw > 0) { const k = 1 - (16 - S.step) / S.swSteps, v = 0.16 + 0.5 * k * k; hit('tom', t, v * 0.8, { b: bank.tom[S.step % 3], pan: (S.step % 3 - 1) * 0.4 }); hit('snare', t, v * 0.35); hit('snare', t + d / 2, v * 0.28); if (k > 0.5) hit('taiko', t, v * 0.7); }
        }
      }
      const t = S.next; S.next += d; advance(t, d);
    }
  }

  // ============================================================ effets
  const far = d => clamp(d === undefined ? 0 : d), lpOf = d => 16000 * Math.pow(0.045, far(d)), gOf = d => 1 / (1 + 3.2 * far(d) * far(d) + 0.9 * far(d));
  function boom(when, pan, dist, size, o = {}) {
    const d = far(dist), z = clamp(size, 0, 1.6), g = gOf(d) * (0.42 + 0.5 * z) * (o.g || 1), r = lerp(1.35, 0.62, clamp(z / 1.2)), lp = lpOf(d), dl = d * 0.05, t = when + dl, grp = o.grp || 'boom';
    play(pick(bank.blast), t, { g: g * 0.95, rate: vary(r, 0.1), pan: pan * 0.7, lp, send: 0.16 + 0.4 * d + 0.15 * z, grp });
    play(pick(bank.sub), t, { g: g * (0.35 + 0.55 * z), rate: vary(lerp(1.5, 0.9, clamp(z)), 0.06), pan: pan * 0.25, grp });
    if (d < 0.8) play(pick(bank.crackle), t + 0.03, { g: g * 0.55 * (1 - d), rate: vary(0.8, 0.2), pan, lp, send: 0.12, grp });
    if (d < 0.7 && !o.dry) play(pick(bank.metal), t + 0.05 + rnd() * 0.08, { g: g * 0.24, rate: vary(0.5, 0.2), pan: pan * 0.9, lp: lp * 0.6, send: 0.3, grp });
    if (z > 0.45) duck(t, clamp((0.22 + 0.32 * z) * (1 - d * 0.75), 0, 0.6), 0.1 + 0.15 * z, 0.3 + 0.25 * z);
  }
  // file d'attente : les longues séquences sont créées au fil des images (aucun à-coup)
  const queue = []; const later = (t, f) => queue.push({ t, f });
  function flush(when) { for (let i = 0; i < queue.length; i++) if (queue[i].t < when + lookahead) { const q = queue[i]; queue.splice(i--, 1); q.f(Math.max(q.t, when)); } }
  const api = {
    ctx, master, buses: { music, sfx, engine: eng, verb, musicVerb: musVerb },
    update(when, dt, s = {}) {
      const thr = clamp(s.thrust ?? 0.6, 0, 1.5), sp = clamp(s.speed ?? 0.5), slow = clamp(s.slow || 0), hurt = clamp(s.hurt || 0), tun = clamp(s.inTunnel || 0), ecl = clamp(s.eclipse || 0), bd = clamp(s.bossDist ?? 1);
      S.want = clamp(Math.round(s.wave || 0), 0, 4); if (S.lv < 0) S.lv = S.want; S.tension = clamp(s.tension || 0); S.ecl = ecl; S.lastT = when;
      flush(when);
      if (S.mode === 'dying' && when >= S.deadAt) S.mode = 'silence';
      if (S.mode !== 'silence' ) sequence(when, slow);
      // ralenti : tout descend, s'étouffe, et un souffle monte
      set(pitch.offset, -650 * slow, when, 0.06); set(all.frequency, 20000 * Math.pow(0.055, slow), when, 0.05);
      set(musLP.frequency, 20000 * Math.pow(0.16, clamp(hurt * hurt * 0.8 + 0.12 * ecl)), when, 0.12);
      const k = S.engK, live = S.mode === 'silence' ? 0 : k;
      set(engGain.gain, live * (0.085 + 0.13 * thr) * (1 - 0.35 * slow), when, 0.09); set(engSend.gain, 0.05 + 0.3 * tun, when, 0.15);
      set(engLP.frequency, 190 + 620 * thr * thr + 300 * tun, when, 0.08);
      set(E.rum.gain, 0.95 + 0.3 * thr, when); set(E.tur.gain, 0.28 + 0.34 * thr, when); set(E.jet.gain, 0.05 + 0.3 * thr * thr, when, 0.07); set(jetBP.frequency, 420 + 780 * thr, when, 0.1);
      set(L.tur.playbackRate, 0.72 + 0.4 * thr, when, 0.14); set(L.tur2.playbackRate, 1.085 + 0.58 * thr, when, 0.17); set(L.rum.playbackRate, 0.8 + 0.35 * thr, when, 0.15);
      set(E.wind.gain, live * (0.05 * sp * sp + 0.16 * slow), when, 0.12); set(windBP.frequency, 260 + 700 * sp * (1 - 0.7 * slow), when, 0.12);
      const near = s.wave >= 4 && S.mode !== 'finale' ? 1 - bd : 0; set(E.boss.gain, live * 0.26 * near, when, 0.3); set(bossLP.frequency, 130 + 420 * near, when, 0.3);
      const ml = S.mode === 'finale' ? LV[5] : S.mode === 'over' ? LV[0] : LV[Math.max(0, S.lv)]; set(lvl.gain, ml, when, 0.25); set(lvlV.gain, ml, when, 0.25);
      set(E.dark.gain, S.mode === 'game' ? 0.16 * ecl : 0, when, 0.5);
      if (hurt > 0.5 && S.mode === 'game') { if (when > S.heart) { S.heart = when + 1.02 - 0.35 * hurt; const g = 0.75 * (hurt - 0.3); play(bank.taiko[0], when, { g, lp: 260, rate: 0.95, grp: 'ui', fixed: 1 }); play(bank.taiko[1], when + 0.17, { g: g * 0.7, lp: 220, rate: 0.9, grp: 'ui', fixed: 1 }); } }
    },
    shot(when, pan = 0) { play(pick(bank.shot), when, { g: vary(0.36, 0.1), rate: vary(0.98, 0.05), pan: pan * 0.5 + (rnd() - 0.5) * 0.16, send: 0.06, grp: 'shot' }); },
    enemyShot(when, pan = 0, dist = 0) { play(pick(bank.eshot), when, { g: 0.8 * gOf(dist), rate: vary(0.95, 0.08), pan: pan * 0.85, lp: lpOf(dist) * 0.7, send: 0.1 + 0.25 * far(dist), grp: 'eshot' }); },
    hitEnemy(when, pan = 0, dist = 0) { play(pick(bank.metal), when, { g: 0.52 * gOf(dist * 0.8), rate: vary(1, 0.12), pan: pan * 0.8, lp: lpOf(dist * 0.8), send: 0.12 + 0.2 * far(dist), grp: 'hit' }); },
    explosion(when, pan = 0, dist = 0, size = 0.5) { boom(when, pan, dist, size); },
    iceBreak(when, pan = 0, dist = 0) { const g = gOf(dist); play(pick(bank.ice), when, { g: 0.62 * g, rate: vary(0.82, 0.1), pan: pan * 0.8, lp: lpOf(dist * 0.7), send: 0.25, grp: 'ice' }); play(pick(bank.blast), when, { g: 0.26 * g, rate: 1.35, pan: pan * 0.7, lp: 2200, grp: 'ice' }); },
    rockNear(when, pan = 0) { play(pick(bank.whoosh), when, { g: 0.85, rate: vary(0.85, 0.15), pan: pan * 0.35 || 0.01, pan2: pan, glide: 0.6, send: 0.08, grp: 'wh' }); },
    playerHit(when, k = 0.5) {
      play(pick(bank.metal), when, { g: 0.55 + 0.3 * k, rate: vary(0.55, 0.06), send: 0.2, grp: 'big' }); play(pick(bank.blast), when, { g: 0.4 + 0.35 * k, rate: 1.15, lp: 3200, send: 0.1, grp: 'big' });
      play(bank.sub[1], when, { g: 0.55 + 0.3 * k, rate: 1.35, grp: 'big' }); play(pick(bank.crackle), when + 0.05, { g: 0.4, rate: 1.3, hp: 700, grp: 'big' }); duck(when, 0.35 + 0.25 * k, 0.22, 0.5);
    },
    cityHit(when, dist = 0.5) {
      const g = gOf(dist * 0.7); play(bank.sub[0], when, { g: 0.7 * g, rate: 0.8, send: 0.3, grp: 'boom' }); play(pick(bank.blast), when, { g: 0.55 * g, rate: 0.55, lp: 900, send: 0.6, pan: (rnd() - 0.5) * 0.6, grp: 'boom' });
      for (const m of [50, 57, 63]) note('pad', m, when + 0.02, 0.25, 0.2 * g, { out: sfx, send: 0.6, att: 0.02, rel: 0.4, rate2: undefined, grp: 'ui' }); play(bank.anvil[0], when + 0.04, { g: 0.2 * g, rate: 0.5, send: 0.5, grp: 'boom' });
    },
    combo(when, n = 3) {
      const c = S.chord, key = S.mode === 'game' ? S.key : 0, z = clamp((n - 3) / 6); play(bank.sub[0], when, { g: 0.55, rate: 1.1, grp: 'ui' }); play(pick(bank.taiko), when, { g: 0.55, rate: 0.8, send: 0.35, grp: 'ui' });
      const nn = 5 + Math.round(3 * z); for (let i = 0; i < nn; i++) note('bell', c[1 + (i % 4)] + key + 12 + 12 * Math.floor(i / 4), when + 0.03 + i * 0.047, 0, 0.17 - i * 0.008, { out: sfx, send: 0.35, pan: (i / nn - 0.5) * 1.2, grp: 'ui' });
      for (const i of [1, 3]) note('brass', c[i] + key, when, 0.16, 0.12, { out: sfx, att: 0.02, rel: 0.16, lp: 600, lp2: 2400, lpT: 0.15, send: 0.3, grp: 'ui' });
    },
    bossArrive(when) {
      const t = when; duck(t, 0.6, 3.2, 1.2); play(bank.rumble[0], t, { g: 1.1, att: 1.2, dur: 5, rel: 0.8, loop: true, lp: 300, grp: 'big' });
      const u = t + 1.5; const b = bank.rev[0]; play(b, t, { g: 0.3, off: b.duration - 1.5, rate: 1, send: 0.2, grp: 'big' });
      for (const [m, v, p] of [[26, .5, 0], [33, .3, -.4], [38, .36, .4], [39, .2, .1], [45, .18, -.6], [50, .16, .6]]) note('brass', m, u, 2.6, v * 0.75, { out: sfx, send: 0.4, att: 0.05, rel: 0.6, lp: 240, lp2: 2600, lpT: 0.7, pan: p, rate2: undefined, grp: 'big' });
      for (const m of [50, 56, 62]) note('choir', m, u + 0.1, 3, 0.16, { out: sfx, send: 0.6, att: 0.6, rel: 0.8, grp: 'big' });
      play(bank.sub[0], u, { g: 1, rate: 0.75, grp: 'big' }); play(bank.taiko[0], u, { g: 0.9, rate: 0.6, send: 0.5, grp: 'big' }); play(bank.anvil[0], u, { g: 0.4, rate: 0.35, send: 0.6, grp: 'big' });
    },
    bossCharge(when, dur = 2) {
      play(bank.turbine[0], when, { g: 0.5, att: dur * 0.9, dur, rel: 0.02, loop: true, rate: 0.6, rate2: 3.2, lp: 300, lp2: 3800, send: 0.2, grp: 'big' }); play(bank.air[0], when, { g: 0.5, att: dur * 0.95, dur, rel: 0.02, loop: true, rate: 0.35, rate2: 1.7, hp: 180, send: 0.15, grp: 'big' });
      note('choir', 57, when, dur, 0.2, { out: sfx, att: dur * 0.9, rel: 0.05, send: 0.4, rate2: Math.pow(2, 11 / 12), glide: dur, grp: 'big' });
      const n = Math.round(dur * 7); for (let i = 0; i < n; i++) { const k = Math.pow(i / n, 0.6); later(when + k * dur, t => play(bank.tom[i % 3], t, { g: 0.08 + 0.3 * i / n, rate: 0.6 + 0.5 * i / n, grp: 'ui' })); } // battement qui s'accélère
      duck(when + dur * 0.6, 0.35, dur * 0.4, 0.3);
    },
    bossBeam(when, dur = 2) {
      boom(when, 0, 0, 1, { dry: 1, grp: 'big' }); duck(when, 0.5, dur, 0.5);
      for (const [r, p, v] of [[0.5, -0.6, .34], [0.504, 0.6, .34], [0.75, 0, .2], [1.01, 0.2, .16]]) play(bank.brass[0], when, { g: v, att: 0.03, dur, rel: 0.12, loop: true, rate: r, rate2: r * 0.86, lp: 2600, lp2: 900, pan: p, send: 0.2, off: rnd(), grp: 'big' });
      play(bank.rumble[0], when, { g: 1.3, att: 0.02, dur, rel: 0.2, loop: true, rate: 1.7, lp: 700, grp: 'big' }); play(bank.air[0], when, { g: 0.42, att: 0.02, dur, rel: 0.1, loop: true, rate: 1.1, rate2: 0.7, send: 0.15, grp: 'big' });
      const n = Math.floor(dur * 5); for (let i = 0; i < n; i++) later(when + i / 5 + rnd() * 0.1, t => play(pick(bank.crackle), t, { g: 0.22, rate: vary(1.1, 0.3), pan: rnd() * 1.6 - 0.8, dur: 0.3, rel: 0.1, grp: 'ui' }));
    },
    coreDestroyed(when, i = 0) {
      boom(when, (i - 1) * 0.4, 0.05, 1.15, { grp: 'big' }); play(bank.anvil[0], when, { g: 0.5, rate: 0.4 + 0.04 * i, send: 0.6, grp: 'big' }); play(bank.crash[0], when, { g: 0.35, rate: 0.75, send: 0.3, grp: 'big' });
      for (const [m, p] of [[50, -0.5], [56, 0.5], [61, 0]]) note('choir', m + i, when + 0.05, 1.5, 0.24, { out: sfx, att: 0.05, rel: 0.4, send: 0.5, pan: p, rate2: Math.pow(2, (m + i - 64 < -6 ? m + i - 52 : m + i - 64) / 12) * 0.62, glide: 1.9, grp: 'big' });
      note('brass', 38 + i, when + 0.04, 1.4, 0.4, { out: sfx, att: 0.03, rel: 0.4, lp: 2200, lp2: 300, send: 0.4, grp: 'big' }); boom(when + 0.42, 0.3, 0.25, 0.6, { grp: 'big' });
    },
    bossDeath(when) {
      const D = 8; S.mode = 'dying'; S.deadAt = when + D - 0.35; music.gain.setTargetAtTime(0.35, when, 1.2); music.gain.setTargetAtTime(0, when + D - 1, 0.15);
      // plainte de métal et de chœur qui s'effondre
      for (const [r, p, v] of [[0.9, -0.5, .3], [0.955, 0.5, .3], [1.36, 0, .18]]) play(bank.brass[0], when, { g: v, att: 0.4, dur: D - 0.6, rel: 0.12, loop: true, rate: r, rate2: r * 0.27, lp: 1900, lp2: 500, pan: p, send: 0.35, grp: 'big' });
      for (const [r, p] of [[1.0, 0.4], [1.41, -0.4]]) play(bank.choir[0], when + 0.4, { g: 0.2, att: 1, dur: D - 1.4, rel: 0.2, loop: true, rate: r, rate2: r * 0.4, pan: p, send: 0.5, grp: 'big' });
      play(bank.rumble[0], when, { g: 1.2, att: 5, dur: D - 0.3, rel: 0.03, loop: true, rate: 1, rate2: 1.8, lp: 500, grp: 'big' });
      let t = 0; const L2 = []; while (t < D - 1) { L2.push(t); t += lerp(0.95, 0.26, t / D) * (0.7 + 0.6 * rnd()); }
      L2.forEach(u => later(when + u, T => { const k = u / D; boom(T, rnd() * 1.6 - 0.8, 0.45 - 0.3 * k, 0.5 + 0.5 * k, { g: 0.55 + 0.25 * k, grp: 'boom' }); if (rnd() < 0.5) play(bank.anvil[rnd() < 0.5 ? 0 : 1], T, { g: 0.24, rate: 0.35 + rnd() * 0.3, pan: rnd() * 1.4 - 0.7, send: 0.6, grp: 'big' }); }));
      const b = bank.rev[0]; play(b, when + D - 0.3 - 2.4, { g: 0.6, off: b.duration - 2.4, send: 0.1, grp: 'big' });
      // vide d'un tiers de seconde, puis la déflagration
      later(when + D, e => { boom(e, 0, 0, 1.5, { g: 1.15, grp: 'big' }); play(bank.sub[0], e, { g: 1, rate: 0.55, grp: 'big' }); play(bank.blast[2], e + 0.05, { g: 0.7, rate: 0.36, send: 0.8, grp: 'big' }); play(bank.blast[0], e + 0.25, { g: 0.4, rate: 0.28, pan: -0.5, lp: 1200, send: 0.7, grp: 'big' });
      play(bank.crash[0], e, { g: 0.5, rate: 0.6, send: 0.4, grp: 'big' }); play(bank.crackle[1], e + 0.4, { g: 0.5, rate: 0.5, send: 0.4, grp: 'big' }); play(bank.anvil[1], e + 0.02, { g: 0.5, rate: 0.28, send: 0.8, grp: 'big' }); });
    },
    /** Annonce un message écrit du contrôle : clic, grésillement, bip, clic de fin. Aucune voix. */
    radio(when, urgence = 0) { play(pick(urgence > 0.65 ? bank.radioU : bank.radio), when, { g: 0.75, pan: 0.12, send: 0.02, grp: 'radio', fixed: 1 }); },
    silence(when, fade = 1.2) {
      S.mode = 'silence'; S.deadAt = Infinity; const tc = Math.max(0.02, fade / 4); for (const p of [music.gain, musVerb.gain, eng.gain]) { p.cancelScheduledValues(when); p.setTargetAtTime(0, when, tc); }
      E.breath.gain.setTargetAtTime(0.022, when + fade * 0.6, 0.8);
    },
    finale(when) {
      S.mode = 'finale'; S.bar = 0; S.step = 0; S.sw = -1; S.key = 0; S.next = when + 0.02; S.engK = 0.4; S.deadAt = Infinity;
      for (const [p, v] of [[music.gain, 1], [musVerb.gain, 1.15], [duckG.gain, 1]]) { p.cancelScheduledValues(when); p.setTargetAtTime(v, when, 0.02); }
      eng.gain.cancelScheduledValues(when); eng.gain.setTargetAtTime(1, when + 1.5, 1.5); E.breath.gain.cancelScheduledValues(when); E.breath.gain.setTargetAtTime(0, when + 2, 1);
    },
    gameOver(when) {
      queue.length = 0; for (const p of [music.gain, musVerb.gain]) { p.cancelScheduledValues(when); p.setTargetAtTime(1, when + 2.5, 0.3); }
      S.mode = 'over'; S.bar = 0; S.step = 0; S.next = when + 3; S.sw = -1; S.deadAt = Infinity; duck(when, 0.8, 1.5, 1);
      boom(when, 0, 0, 1.2, { grp: 'big' }); eng.gain.setTargetAtTime(0, when, 0.5);
      for (const [m, p] of [[38, 0], [45, -0.4], [53, 0.4], [57, -0.2]]) note('brass', m, when + 0.1, 2.6, 0.24, { out: sfx, att: 0.08, rel: 0.8, lp: 1500, lp2: 220, pan: p, send: 0.5, rate2: undefined, grp: 'big' });
      play(bank.turbine[0], when, { g: 0.3, dur: 2.4, rel: 0.3, loop: true, rate: 1.3, rate2: 0.2, lp: 1500, lp2: 200, grp: 'big' }); // machines qui s'éteignent
    },
    restart(when) {
      queue.length = 0;
      S.mode = 'game'; S.lv = -1; S.bar = 0; S.step = 0; S.sw = -1; S.key = 0; S.next = when + 0.9; S.engK = 1; S.heart = 0; S.deadAt = Infinity;
      for (const [p, v] of [[music.gain, 1], [musVerb.gain, 1], [eng.gain, 1], [E.breath.gain, 0]]) { p.cancelScheduledValues(when); p.setTargetAtTime(v, when, 0.15); }
      const b = bank.rev[0]; play(b, when, { g: 0.32, off: b.duration - 0.9, grp: 'big' }); play(bank.turbine[0], when, { g: 0.26, att: 0.3, dur: 0.9, rel: 0.3, loop: true, rate: 0.3, rate2: 1.1, lp: 1200, grp: 'big' }); play(bank.sub[0], when + 0.9, { g: 0.6, send: 0.2, grp: 'big' });
    },
    warp(when, pan = 0, dist = 0) { play(pick(bank.warp), when, { g: 0.6 * gOf(dist), rate: vary(1, 0.03) * (rnd() < 0.4 ? 0.749 : 1), pan: pan * 0.9, lp: lpOf(dist * 0.6), send: 0.2 + 0.35 * far(dist), grp: 'wh' }); },
    stop(when = S.lastT < 0 ? 0 : S.lastT) { master.gain.setTargetAtTime(0, when, 0.04); for (const k in L) L[k].stop(when + 0.4); for (const o of lfos) o.stop(when + 0.4); pitch.stop(when + 0.5); S.mode = 'silence'; },
    state: S, voices: api0.voices,
  };
  return api;
}
