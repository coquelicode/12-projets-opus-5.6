// « Dessine-moi un monde. » 15 s, canvas 2D, 60 i/s. Un seul mouvement : un recul sans coupe, de la phrase à la planète.
// Chaque niveau contient le précédent (écran < chambre < façade < Paris < Terre < titre). draw(ctx, t) est sans état.
import { geoOrthographic, geoPath, geoInterpolate, geoDistance, geoGraticule10 } from 'd3-geo';
import { feature } from 'topojson-client';
export const W = 1920, H = 1080, FPS = 60, DUR = 15, B = .625;
const N = '#0b1038', R = '#ff3b3f', O = '#ffb81f', K = '#fff4de', T = '#19cdb9', V = '#6a3cf0', P = '#ff7ab8', BL = '#3d86ff';
const { PI, sin, cos, min, max, abs, floor, hypot, pow, sqrt, exp } = Math, TAU = PI * 2;
const cl = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k, seg = (t, a, b) => cl((t - a) / (b - a));
const io = k => k * k * (3 - 2 * k), io5 = k => k < .5 ? 16 * k ** 5 : 1 - pow(-2 * k + 2, 5) / 2, out = k => 1 - pow(1 - k, 3), in3 = k => k ** 3;
const spr = x => x <= 0 ? 0 : 1 - exp(-9 * x) * cos(15 * x), rnd = (i, s = 0) => { const x = sin(i * 127.1 + s * 311.7 + 1.3) * 43758.5453; return x - floor(x); };
const F = (s, f = 'Bricolage') => `${f === 'Mono' ? 700 : 800} ${s}px ${f}`;
const disc = (c, x, y, r, f) => { if (r > 0) { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } };
const rect = (c, x, y, w, h, f, r = 0) => { c.fillStyle = f; if (r) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); } else c.fillRect(x, y, w, h); };
const poly = (c, f, ...p) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const vg = (c, y0, y1, ...s) => { const g = c.createLinearGradient(0, y0, 0, y1); s.forEach((v, i) => g.addColorStop(i / (s.length - 1), v)); return g; };
const halo = (c, x, y, r, rgb, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(.4, `rgba(${rgb},${a * .35})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };

// ── temps : cinq reculs, un toutes les trois pulsations
export const DEP = [2.5, 4.375, 6.25, 8.125, 10];
const etage = t => { let q = 0; for (const d of DEP) q += .93 * io5(seg(t, d - .12, d + 1.2)) + .07 * seg(t, d - .12, d + 1.755); return q; };

// ───────── 0 · l'écran
const PHRASE = 'Dessine-moi un monde.';
export const FRAPPE = [...PHRASE].map((ch, i) => .22 + i * .06 - .1 + (i > 11 ? .07 : 0) + (i > 14 ? .06 : 0));
function ecran(c, t) {
  rect(c, 0, 0, W, H, vg(c, 0, H, '#141a52', '#0c1140')); halo(c, 1500, 200, 900, '106,60,240', .45); halo(c, 300, 1000, 800, '25,205,185', .22);
  const n = FRAPPE.filter(x => x <= t).length, env = spr((t - 1.6) * 1.2), S = mix(150, 128, env), y = mix(560, 400, env);
  c.font = F(S); const w = c.measureText(PHRASE).width, s = PHRASE.slice(0, n), x0 = mix(W / 2 - w / 2, 1760 - 70 - w, env);
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  if (t > 1.6) { c.globalAlpha = cl(env); rect(c, x0 - 70, y - 160, w + 140, 236, R, 70); c.globalAlpha = 1; }
  c.fillStyle = K; c.fillText(s, x0, y);
  if (t < 1.62 && (t % .5 < .32 || n < 21 && n)) rect(c, x0 + c.measureText(s).width + 12, y - 118, 11, 146, O, 5);
  const k = spr((t - 1.98) * 1.2); if (k > 0) { c.save(); c.translate(160, 780); c.scale(k, k); rect(c, 0, -118, 790, 200, '#2a3288', 62); c.font = F(112); c.fillStyle = K; c.fillText('Avec plaisir.', 62, 20); c.restore(); }
}

// ───────── fleur de coquelicot
function coquelicot(c, x, y, s, o, id, t) {
  c.save(); c.translate(x, y); c.rotate(.14 * sin(t * 2 + id)); c.scale(s, s * .86);
  for (let p = 0; p < 6; p++) { const a = p < 3; c.save(); c.rotate(p * TAU / 3 + (a ? 0 : PI / 3) + id); const L = (a ? 104 : 88) * o, l = (a ? 92 : 78) * o; c.fillStyle = a ? '#cf1a30' : '#ff4145'; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-l * 1.1, -L * .25, -l * .95, -L * 1.12, -l * .12, -L); c.quadraticCurveTo(0, -L * .9, l * .12, -L); c.bezierCurveTo(l * .95, -L * 1.12, l * 1.1, -L * .25, 0, 0); c.fill();
    if (!a) { c.strokeStyle = '#ff7a68'; c.lineWidth = 3; for (let j = -2; j < 3; j++) { c.beginPath(); c.moveTo(j * 3 * o, -26 * o); c.quadraticCurveTo(j * 11 * o, -L * .5, j * 14 * o, -L * .82); c.stroke(); } } c.restore(); }
  disc(c, 0, 0, 24 * o, '#1a1230'); for (let j = 0; j < 12; j++) disc(c, cos(j / 12 * TAU) * 34 * o, sin(j / 12 * TAU) * 34 * o, 4.5 * o, '#1a1230'); disc(c, 0, 0, 11 * o, '#8fae4a'); c.restore();
}

// ───────── 1 · la chambre, la nuit, sous les toits
function chambre(c, t, dedans) {
  rect(c, -900, -1300, 3720, 2100, vg(c, -300, 800, '#2a2768', '#4a3590', '#7a4794'));
  c.strokeStyle = 'rgba(255,255,255,.035)'; c.lineWidth = 5; for (let x = -880; x < 2800; x += 96) { c.beginPath(); c.moveTo(x, -1300); c.lineTo(x, 790); c.stroke(); }
  halo(c, 1440, 420, 900, '255,176,84', .62); halo(c, 960, 500, 620, '110,120,255', .55);
  // guirlande
  const g = x => 60 + 90 * pow(sin((x + 100) / 520 * PI), 2); c.strokeStyle = '#1b1850'; c.lineWidth = 5; c.beginPath(); for (let x = -600; x <= 2500; x += 20) c.lineTo(x, g(x)); c.stroke();
  for (let i = 0; i < 44; i++) { const x = -580 + i * 70, f = [O, P, T, K][i % 4], a = .65 + .35 * sin(t * 5 + i * 1.9); halo(c, x, g(x) + 18, 62, i % 4 === 2 ? '25,205,185' : '255,190,110', .5 * a); disc(c, x, g(x) + 18, 12, f); }
  // affiche, étagère
  c.save(); c.translate(300, 350); c.rotate(-.04); rect(c, -132, -166, 276, 344, 'rgba(10,10,50,.35)', 8); rect(c, -140, -176, 276, 344, K, 8); rect(c, -120, -156, 236, 304, T, 4); c.strokeStyle = '#146b5e'; c.lineWidth = 10; c.beginPath(); c.moveTo(0, 148); c.quadraticCurveTo(-24, 60, 0, -20); c.stroke(); coquelicot(c, 0, -34, .86, 1, 0, 0); c.restore();
  rect(c, 1330, 300, 420, 20, '#8a4630', 5); rect(c, 1330, 320, 420, 10, 'rgba(10,10,50,.3)');
  let bx = 1350; [[34, 128, R], [26, 150, K], [42, 118, T], [30, 140, O], [24, 156, P], [38, 122, BL], [30, 146, K], [28, 112, R]].forEach(([w, h, f], i) => { c.save(); c.translate(bx, 300); if (i === 7) { c.translate(12, 0); c.rotate(-.16); } rect(c, 0, -h, w, h, f, 4); rect(c, 0, -h + 18, w, 9, 'rgba(10,10,50,.28)'); c.restore(); bx += w + 4; });
  disc(c, 1690, 262, 38, BL); c.strokeStyle = O; c.lineWidth = 6; c.beginPath(); c.arc(1690, 262, 46, -1.1, 2.2); c.stroke();
  // bureau
  rect(c, -900, 770, 3720, 1500, vg(c, 860, 1400, '#2a1b52', '#150f38')); rect(c, -900, 760, 3720, 76, vg(c, 760, 836, '#d9824c', '#a4502f')); rect(c, -900, 836, 3720, 26, '#6d2f2b'); halo(c, 1420, 790, 520, '255,214,140', .42);
  rect(c, 760, 900, 400, 120, '#3a2566', 14); disc(c, 960, 960, 13, O);
  // ordinateur : l'écran contient le niveau 0
  poly(c, '#c9cbe6', 700, 716, 1220, 716, 1300, 782, 620, 782); poly(c, '#8f92bd', 744, 726, 1176, 726, 1218, 760, 702, 760); rect(c, 620, 780, 680, 13, '#8f92bd', 6);
  c.strokeStyle = '#6b6ea0'; c.lineWidth = 3; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(744 - i * 10, 726 + i * 8.5); c.lineTo(1176 + i * 10, 726 + i * 8.5); c.stroke(); }
  rect(c, 698, 343, 524, 376, '#20235c', 22); rect(c, 720, 365, 480, 330, '#0c1140', 6); dedans(); rect(c, 720, 635, 480, 60, '#0c1140'); for (let i = 0; i < 7; i++) rect(c, 846 + i * 34, 652, 24, 24, [R, O, T, P, BL, V, K][i], 7);
  // tasse et vapeur
  rect(c, 566, 700, 74, 74, K, 12); c.strokeStyle = K; c.lineWidth = 12; c.beginPath(); c.arc(566, 736, 21, PI / 2, PI * 1.5); c.stroke(); rect(c, 566, 724, 74, 14, R);
  for (let j = 0; j < 3; j++) { c.strokeStyle = `rgba(255,244,222,${.32 - j * .07})`; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 12; i++) c.lineTo(586 + j * 17 + sin(i * .6 - t * 4 + j) * (4 + i), 688 - i * 9); c.stroke(); } c.lineCap = 'butt';
  // vase
  [[360, 560, .55, 1], [440, 500, .66, 3], [505, 590, .48, 5]].forEach(([x, y, s, id]) => { c.strokeStyle = '#2f9a68'; c.lineWidth = 9; c.beginPath(); c.moveTo(430, 700); c.quadraticCurveTo(430, 640, x + 6 * sin(t * 2 + id), y); c.stroke(); coquelicot(c, x + 6 * sin(t * 2 + id), y, s, 1, id, t); });
  poly(c, BL, 392, 664, 468, 664, 494, 740, 470, 774, 390, 774, 366, 740); poly(c, 'rgba(255,255,255,.28)', 402, 676, 416, 676, 402, 760, 388, 740);
  // lampe
  c.strokeStyle = N; c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); c.moveTo(1500, 764); c.lineTo(1560, 590); c.lineTo(1446, 474); c.stroke(); c.lineCap = 'butt'; rect(c, 1436, 752, 130, 22, N, 11); disc(c, 1560, 590, 14, O);
  c.globalAlpha = .3; const lg = c.createLinearGradient(0, 510, 0, 780); lg.addColorStop(0, '#ffe3a0'); lg.addColorStop(1, 'rgba(255,227,160,0)'); poly(c, lg, 1360, 520, 1470, 500, 1580, 776, 1230, 776); c.globalAlpha = 1; poly(c, R, 1418, 440, 1466, 432, 1496, 500, 1346, 528); disc(c, 1420, 516, 26, '#fff0c0');
  // chat endormi
  const re = 1 + .02 * sin(t * 2.6); c.save(); c.translate(1720, 768); c.scale(1, re); c.fillStyle = '#ff9a3d'; c.beginPath(); c.ellipse(0, -54, 128, 60, 0, 0, TAU); c.fill(); c.strokeStyle = '#ff9a3d'; c.lineWidth = 32; c.lineCap = 'round'; c.beginPath(); c.moveTo(104, -34); c.bezierCurveTo(180, -20, 96, 4, -10 + 10 * sin(t * 3), -12); c.stroke(); c.strokeStyle = '#d96f22'; c.lineWidth = 12; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-10 + i * 34, -110 + abs(i - 1) * 7); c.lineTo(-4 + i * 32, -78); c.stroke(); }
  disc(c, -92, -58, 48, '#ffab55'); poly(c, '#ffab55', -134, -76, -128, -128, -96, -100); poly(c, '#ffab55', -84, -102, -56, -126, -48, -78); c.strokeStyle = '#5a2a1a'; c.lineWidth = 5; for (const x of [-112, -78]) { c.beginPath(); c.arc(x, -60, 9, .2, PI - .2); c.stroke(); } disc(c, -95, -44, 5, '#e0526a'); c.restore(); c.lineCap = 'butt';
}

// ───────── 2 · la façade
function passant(c, x, y, s, id, t, dir) { const a = sin(t * 9 + id * 2); c.save(); c.translate(x, y); c.scale(s * dir, s); c.strokeStyle = '#120f3a'; c.lineWidth = 10; c.lineCap = 'round'; for (const k of [1, -1]) { c.beginPath(); c.moveTo(0, -46); c.lineTo(18 * a * k, 0); c.stroke(); } c.lineCap = 'butt'; rect(c, -17, -108, 34, 68, [R, T, P, O, BL][id % 5], 14); disc(c, 2, -124, 15, ['#f2b98c', '#a8683f', '#ffd9b8'][id % 3]); c.fillStyle = '#1b1540'; c.beginPath(); c.arc(0, -128, 16, PI * .85, PI * 2.05); c.fill(); if (id % 3 === 1) { c.fillStyle = V; c.beginPath(); c.arc(6, -164, 52, PI, TAU); c.fill(); rect(c, 4, -164, 4, 74, '#120f3a'); } c.restore(); }
function fenetre(c, x, y, w, h, id, t, t0) {
  const on = rnd(id, 3) < .72 ? out(seg(t, t0 + rnd(id) * 1.0, t0 + rnd(id) * 1.0 + .1)) : 0;
  rect(c, x - 13, y - 15, w + 26, h + 18, '#a996c9', 4); rect(c, x - 19, y - 23, w + 38, 11, '#c4b2dd', 3);
  rect(c, x, y, w, h, '#1c1b55'); if (on) { c.globalAlpha = on; rect(c, x, y, w, h, vg(c, y, y + h, '#ffe7a6', ['#ffb648', '#ff9d5c', '#ffcf6b'][id % 3]));
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); const q = floor(rnd(id, 7) * 5), cx = x + w / 2, by = y + h, o = '#7a3550';
    if (q === 0) { const d = 7 * sin(t * 6 + id); disc(c, cx - 16 + d, by - 88, 12, o); rect(c, cx - 31 + d, by - 76, 28, 80, o, 11); disc(c, cx + 16 + d, by - 84, 11, o); rect(c, cx + 4 + d, by - 73, 25, 80, o, 11); }
    if (q === 1) { rect(c, cx - 16, by - 26, 32, 30, R, 4); for (let j = -2; j < 3; j++) { c.save(); c.translate(cx, by - 26); c.rotate(j * .42 + .05 * sin(t * 2 + j)); c.fillStyle = '#2c8a5e'; c.beginPath(); c.ellipse(0, -30, 9, 32, 0, 0, TAU); c.fill(); c.restore(); } }
    if (q === 2) { c.fillStyle = '#e2567c'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 30, y + h * .5, x, y + h); c.lineTo(x + 13, y + h); c.quadraticCurveTo(x + 52, y + h * .45, x + 40, y); c.fill(); c.beginPath(); c.moveTo(x + w, y); c.quadraticCurveTo(x + w - 30, y + h * .5, x + w, y + h); c.lineTo(x + w - 13, y + h); c.quadraticCurveTo(x + w - 52, y + h * .45, x + w - 40, y); c.fill(); }
    if (q === 3) { disc(c, cx + 8, by - 92, 14, o); rect(c, cx - 14, by - 78, 42, 90, o, 15); rect(c, cx - 34, by - 58, 32, 24, K, 3); }
    if (q === 4) { c.fillStyle = o; c.beginPath(); c.ellipse(cx, by - 20, 15, 24, 0, 0, TAU); c.fill(); disc(c, cx, by - 47, 13, o); poly(c, o, cx - 13, by - 52, cx - 11, by - 70, cx - 2, by - 57); poly(c, o, cx + 13, by - 52, cx + 11, by - 70, cx + 2, by - 57); }
    c.restore(); c.globalAlpha = 1; }
  rect(c, x + w / 2 - 3, y, 6, h, '#efe3ff'); rect(c, x, y + h * .3, w, 5, '#efe3ff');
}
function balcon(c, x, y, w) { rect(c, x, y, w, 5, '#15123f'); rect(c, x, y + 35, w, 7, '#15123f'); c.strokeStyle = '#15123f'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= w / 13; i++) { c.moveTo(x + i * 13, y); c.lineTo(x + i * 13, y + 38); } for (let i = 0; i < floor(w / 26); i++) { c.moveTo(x + i * 26 + 22, y + 19); c.arc(x + i * 26 + 13, y + 19, 9, 0, TAU); } c.stroke(); }
function facade(c, t, dedans) { G.f = G.e;
  rect(c, 0, 0, W, H, vg(c, 0, 820, '#8d7cc0', '#7a68b4', '#6554a4')); c.fillStyle = 'rgba(30,20,90,.13)'; for (let y = 12; y < 800; y += 32) c.fillRect(0, y, W, 3);
  for (let r = 0; r < 4; r++) { const y = [36, 226, 416, 606][r]; rect(c, 0, y - 32, W, 9, '#b9a8d8'); rect(c, 0, y - 23, W, 5, 'rgba(30,20,90,.35)');
    for (let i = 0; i < 9; i++) { const x = 58 + i * 213.3; if (r === 2 && i === 4) continue; fenetre(c, x, y + 10, 98, 146, r * 9 + i + 1, t, 4.75); if (rnd(r * 9 + i, 9) > .62) { for (let j = 0; j < 7; j++) disc(c, x + 6 + j * 14, y + 124 + 4 * sin(j * 2), 10, j % 2 ? '#2c8a5e' : j % 3 ? R : P); } balcon(c, x - 26, y + 122, 150); } }
  // l'atelier : la chambre est derrière cette vitre
  rect(c, 829, 400, 262, 206, '#d8c8ef', 5); rect(c, 820, 392, 280, 13, '#efe3ff', 4); c.save(); c.beginPath(); c.rect(845, 418, 230, 172); c.clip(); dedans(); c.restore();
  c.fillStyle = '#efe3ff'; c.fillRect(845, 436, 230, 4); c.fillRect(847, 418, 5, 172); c.fillRect(1068, 418, 5, 172); halo(c, 960, 505, 230, '255,190,110', .3 * (G.f ?? 1)); balcon(c, 822, 566, 276);
  // rez-de-chaussée
  rect(c, 0, 786, W, 22, '#cbbbe3'); rect(c, 0, 808, W, 200, '#2b2670');
  [[60, 520, '#ffcf6b', 'BOULANGERIE', O], [660, 600, '#ffb95e', 'CAFÉ DES COQUELICOTS', R], [1340, 520, '#9fe6dc', 'LIBRAIRIE', T]].forEach(([x, w, f, s, a], k) => {
    rect(c, x, 856, w, 146, vg(c, 856, 1002, '#fff0bf', f)); for (let i = 0; i < 5; i++) rect(c, x + i * w / 4 - 4, 856, 8, 146, '#2b2670');
    for (let i = 0; i < 12; i++) k === 2 ? rect(c, x + 20 + i * (w - 40) / 12, 922 - 20 * rnd(i, 2), 28, 78, [R, V, O, BL][i % 4], 2) : k ? (i < 7 && (disc(c, x + 60 + i * 80, 930, 14, '#7a3550'), rect(c, x + 44 + i * 80, 944, 32, 60, '#7a3550', 12))) : (c.fillStyle = '#c4672c', c.beginPath(), c.ellipse(x + 40 + i * 40, 968 - (i % 2) * 24, 21, 10, -.4, 0, TAU), c.fill());
    const n = w / 40; for (let i = 0; i < n; i++) { const xx = x - 10 + i * (w + 20) / n, ww = (w + 20) / n; c.fillStyle = i % 2 ? K : a; c.beginPath(); c.moveTo(xx, 836); c.lineTo(xx + ww, 836); c.lineTo(xx + ww, 878); c.arc(xx + ww / 2, 878, ww / 2, 0, PI); c.fill(); }
    rect(c, x - 10, 806, w + 20, 34, '#17134a', 5); c.font = F(27); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = K; c.fillText(s, x + w / 2, 824); });
  rect(c, 0, 1000, W, 80, vg(c, 1000, 1080, '#4a3f8c', '#2d2768')); halo(c, 320, 1010, 330, '255,200,110', .4); halo(c, 960, 1010, 400, '255,180,100', .45); halo(c, 1600, 1010, 330, '120,230,215', .35);
  for (const x of [620, 1300]) { rect(c, x - 5, 820, 10, 210, '#120f3a'); rect(c, x - 14, 1016, 28, 16, '#120f3a', 4); halo(c, x, 802, 170, '255,220,150', .75); poly(c, '#fff3cf', x - 15, 784, x + 15, 784, x + 10, 822, x - 10, 822); poly(c, '#120f3a', x - 20, 784, x + 20, 784, x, 764); }
  for (let i = 0; i < 9; i++) { const d = i % 2 ? 1 : -1, x = ((rnd(i, 5) * 2300 + d * t * (70 + 40 * rnd(i, 6))) % 2300 + 2300) % 2300 - 190; passant(c, x, 1052 + 10 * (i % 3), .92, i, t, d); }
}

// ───────── 3 · Paris
const LAT = 736;
function immeuble(c, x, y, w, h, id, t, t0, k) {                         // k : éloignement 0 (près) .. 1
  const f = ['#7c6bb8', '#8a76c2', '#6f60ae', '#9581c8'][(id + 400) % 4]; rect(c, x, y - h, w, h + 40, f); rect(c, x + w - 5, y - h, 5, h + 40, 'rgba(20,15,80,.25)');
  poly(c, '#3c4a92', x - 2, y - h, x + 7, y - h - 20, x + w - 7, y - h - 20, x + w + 2, y - h); rect(c, x - 2, y - h - 2, w + 4, 4, '#cbbbe3'); const m = max(3, floor(w / 15));
  for (let i = 0; i < 2; i++) { rect(c, x + w * (.2 + .5 * i), y - h - 32, 11, 14, '#a4566a'); rect(c, x + w * (.2 + .5 * i) + 2, y - h - 37, 3, 6, '#e08a5a'); }
  for (let r = 0; r * 15 < h - 8; r++) for (let i = 0; i < m; i++) { const q = id * 97 + r * 13 + i, on = rnd(q) < .56 && t > t0 + rnd(q, 2) * .9; c.fillStyle = on ? ['#ffd479', '#ffb955', '#fff0b5'][abs(q) % 3] : '#2c2a70'; c.fillRect(x + (i + .5) * w / m - 3, y - h + 5 + r * 15, 6, 9); }
  if (k) { c.globalAlpha = .62 * k; rect(c, x - 3, y - h - 40, w + 6, h + 80, '#8a5aa8'); c.globalAlpha = 1; }
}
function eiffel(c, x, y, h, t) {
  const w = v => 118 * pow(1 - v, 2.35) + 5, X = v => x + 0 * v, f = '#ffb84d'; halo(c, x, y - h * .5, h * .72, '255,170,70', .42);
  c.strokeStyle = f; c.lineCap = 'round';
  for (const s of [-1, 1]) { c.lineWidth = 7; c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(x + s * w(i / 40), y - h * i / 40); c.stroke(); c.lineWidth = 4; c.beginPath(); for (let i = 0; i <= 14; i++) { const v = i / 40; c.lineTo(x + s * max(0, w(v) - 38 * (1 - v * 1.6)), y - h * v); } c.stroke(); }
  c.lineWidth = 2.2; c.beginPath(); for (let i = 0; i < 30; i++) { const a = i / 40 * 1.3, b = (i + 1) / 40 * 1.3; if (b > .97) break; if (a < .33) for (const s of [-1, 1]) { const q = v => max(0, w(v) - 38 * (1 - v * 1.6)); c.moveTo(x + s * w(a), y - h * a); c.lineTo(x + s * q(b), y - h * b); c.moveTo(x + s * q(a), y - h * a); c.lineTo(x + s * w(b), y - h * b); } else { c.moveTo(x - w(a), y - h * a); c.lineTo(x + w(b), y - h * b); c.moveTo(x + w(a), y - h * a); c.lineTo(x - w(b), y - h * b); } } c.stroke();
  c.lineWidth = 5; c.beginPath(); c.arc(x, y - h * .02, 72, PI, TAU); c.stroke(); for (const [v, e, q] of [[.19, 17, 12], [.4, 10, 9], [.9, 7, 8]]) rect(c, x - w(v) - e, y - h * v - q / 2, 2 * (w(v) + e), q, '#ffd68a', 3); rect(c, x - 2, y - h - 34, 4, 38, f);
  for (let i = 0; i < 60; i++) { const v = rnd(i, 1), a = pow(max(0, sin(t * 11 + rnd(i) * 40)), 6); if (a > .1) disc(c, x + (rnd(i, 2) * 2 - 1) * w(v), y - h * v, 4.2 * a, '#fffbe6'); }
  const an = sin(t * 1.1 + 2.2); for (const s of [1, -1]) { const ex = x + s * 1700 * cos(an * .6), ey = y - h - 260 * an * s - 60, g = c.createLinearGradient(x, y - h, ex, ey); g.addColorStop(0, 'rgba(255,246,205,.62)'); g.addColorStop(.7, 'rgba(255,246,205,0)'); poly(c, g, x, y - h - 5, ex, ey - 90, ex, ey + 90, x, y - h + 3); } disc(c, x, y - h - 6, 9, '#fff'); c.lineCap = 'butt';
}
function paris(c, t, dedans) { G.v = G.e;
  const t0 = 6.6; rect(c, -1100, -900, W + 2200, 1700, vg(c, 0, 640, '#0e1148', '#3b2a8c', '#a4489a', '#ff8f7a'));
  for (let i = 0; i < 130; i++) disc(c, rnd(i) * W, pow(rnd(i, 1), 1.6) * 430, .8 + 1.9 * rnd(i, 2), `rgba(255,248,225,${.35 + .6 * abs(sin(t * 2 + i))})`);
  halo(c, 420, 190, 330, '255,236,190', .5); disc(c, 420, 190, 76, '#fff1cd'); disc(c, 396, 172, 15, '#f4ddae'); disc(c, 446, 208, 21, '#f4ddae'); disc(c, 430, 160, 9, '#f4ddae');
  for (let k = 0; k < 7; k++) { const x = ((rnd(k, 3) * 2400 + t * 14 * (1 + k % 3)) % 2400) - 240, y = 250 + 34 * k; c.fillStyle = `rgba(255,190,200,${.13 + .03 * (k % 3)})`; c.beginPath(); for (let j = 0; j < 6; j++) c.ellipse(x + j * 46, y + 6 * sin(j * 2), 62, 15 + 7 * sin(j), 0, 0, TAU); c.fill(); }
  // Montmartre
  c.fillStyle = '#7a4a9e'; c.beginPath(); c.moveTo(-40, 640); c.quadraticCurveTo(300, 400, 720, 640); c.fill(); const sx = 330, sy = 512; c.fillStyle = '#f5d9e6'; rect(c, sx - 52, sy - 26, 104, 34, '#f5d9e6'); for (const [d, w, h] of [[-38, 11, 34], [38, 11, 34], [0, 23, 64]]) { c.beginPath(); c.fillStyle = '#ffe9ee'; c.ellipse(sx + d, sy - 24, w, h, 0, PI, TAU); c.fill(); rect(c, sx + d - 1.5, sy - 24 - h - 10, 3, 12, '#ffe9ee'); }
  for (let i = -15; i < 45; i++) immeuble(c, i * 68 - 30, 622, 66, 46 + 34 * rnd(i, 4), i + 300, t, t0, 1);
  eiffel(c, 1470, 640, 520, t);
  for (let i = -12; i < 36; i++) immeuble(c, i * 86 - 40, 666, 84, 52 + 36 * rnd(i, 5), i + 200, t, t0, .5);
  for (let i = -9; i < 28; i++) immeuble(c, i * 108 - 70, 706, 106, 54 + 34 * rnd(i, 6), i + 100, t, t0, .2);
  // le quai : notre immeuble est au milieu
  for (let i = -15; i < 16; i++) if (i) immeuble(c, 896 + i * 128, LAT, 126, 72 + (i === -1 || i === 1 ? 0 : 16 * rnd(i + 20, 7)), i + 40, t, t0, 0);
  poly(c, '#3c4a92', 894, 665, 904, 642, 1016, 642, 1026, 665); for (const x of [918, 984]) rect(c, x, 630, 13, 15, '#a4566a'); c.save(); c.beginPath(); c.rect(896, 664, 128, 73); c.clip(); dedans(); c.restore(); halo(c, 960, 700, 150, '255,200,120', .22 * (G.v ?? 1));
  // arbres, quai, Seine
  for (let i = -24; i < 70; i++) { const x = i * 43 + 10 * rnd(i); if (abs(x - 960) < 74) continue; rect(c, x - 2, 734, 4, 18, '#2a1d50'); disc(c, x, 730, 13, i % 3 ? '#256b63' : '#2f8a6a'); disc(c, x - 5, 725, 7, '#4cb87e'); }
  rect(c, -1100, 736, 1996, 13, '#3a2f78'); rect(c, 1024, 736, 1996, 13, '#3a2f78'); rect(c, 896, 736.5, 128, 12, '#2d2768'); rect(c, -1100, 748, W + 2200, 30, vg(c, 748, 778, '#c7a6d2', '#8569b0')); c.fillStyle = 'rgba(40,20,90,.25)'; for (let i = 0; i < 50; i++) c.fillRect(i * 40 + 18, 762, 3, 16);
  rect(c, -1100, 778, W + 2200, 1200, vg(c, 778, 1080, '#b0508f', '#4a2f94', '#151650'));
  for (let i = 0; i < 260; i++) { const y = 784 + 290 * pow(rnd(i, 1), 1.3), d = (y - 778) / 300, x = rnd(i) * W + 10 * sin(t * 2.4 + i), w = (16 + 66 * d) * (.6 + .6 * rnd(i, 3)); c.fillStyle = abs(rnd(i) * W - 1470) < 70 + 60 * d ? `rgba(255,196,95,${.75 * (1 - d * .5)})` : i % 3 ? `rgba(255,206,120,${.42 * (1 - d * .6)})` : 'rgba(255,170,200,.22)'; c.beginPath(); c.ellipse(x, y, w, 1.6 + 3 * d, 0, 0, TAU); c.fill(); }
  // bateau-mouche
  const bx = -520 + (t - 5.8) * 235, by = 930 + 3 * sin(t * 3); halo(c, bx + 210, by, 330, '255,214,130', .4); poly(c, '#14114a', bx - 10, by, bx + 450, by, bx + 410, by + 46, bx + 24, by + 46); rect(c, bx - 4, by + 8, 440, 9, R); rect(c, bx + 30, by - 48, 340, 50, '#ffe39a', 10); for (let i = 0; i < 11; i++) { rect(c, bx + 34 + i * 31, by - 48, 4, 50, '#14114a'); disc(c, bx + 50 + i * 31, by - 20, 7, '#8a3f5c'); } rect(c, bx + 20, by - 56, 362, 10, K, 5); for (let i = 0; i < 16; i++) disc(c, bx + 26 + i * 23, by - 62, 4, [R, O, T, P][i % 4]);
}

// ───────── 4 · la Terre (contours Natural Earth), centrée sur Paris
import { createRequire } from 'node:module';
import { Path2D, createCanvas } from '@napi-rs/canvas';
const OFF = createCanvas(W, H), oc = OFF.getContext('2d');
const at = createRequire(import.meta.url)('world-atlas/land-50m.json'), TR = 390, PAR = [2.35, 48.86];
const proj = geoOrthographic().scale(TR).translate([960, 540]).rotate([-PAR[0], -PAR[1], 0]).clipAngle(90).precision(.2), chemin = geoPath(proj);
const TERRES = new Path2D(chemin(feature(at, at.objects.land))), GRILLE = new Path2D(chemin(geoGraticule10()));
const VILLES = [[-74, 40.7], [-43.2, -22.9], [31.2, 30], [28.9, 41], [37.6, 55.7], [-3.7, 40.4], [-.1, 51.5], [13.4, 52.5], [12.5, 41.9], [77.2, 28.6], [55.3, 25.2], [3.4, 6.5], [36.8, -1.3], [-7.6, 33.6], [-73.6, 45.5], [-21.9, 64.1], [18, 59.3], [-17.4, 14.7], [51.4, 35.7], [116.4, 39.9], [139.7, 35.7], [-87.6, 41.9], [44.4, 33.3], [23.7, 38], [-9.1, 38.7], [21, 52.2], [2.2, 41.4], [3.06, 36.75], [10.2, 36.8], [69.2, 41.3]].filter(v => geoDistance(v, PAR) < 1.5);
function etoiles(c, t, a) { for (let i = 0; i < 260; i++) disc(c, rnd(i, 8) * W, rnd(i, 9) * H, .8 + 2.1 * pow(rnd(i, 2), 3), `rgba(255,248,230,${a * (.3 + .7 * abs(sin(t * 1.7 + i)))})`); }
function terre(c, t, dedans, fond, voile) {
  if (fond) { rect(c, 0, 0, W, H, '#0a0d33'); halo(c, 1500, 260, 900, '106,60,240', .5); halo(c, 330, 860, 820, '255,59,120', .3); etoiles(c, t, 1); }
  halo(c, 960, 540, TR * 1.42, '90,190,255', .85); const g = c.createRadialGradient(830, 400, 40, 960, 540, TR); g.addColorStop(0, '#48c6ff'); g.addColorStop(.55, '#1f7bf0'); g.addColorStop(1, '#1a2fa8'); disc(c, 960, 540, TR, g);
  c.save(); c.beginPath(); c.arc(960, 540, TR, 0, TAU); c.clip(); c.strokeStyle = 'rgba(255,255,255,.10)'; c.lineWidth = 1; c.stroke(GRILLE);
  c.save(); c.translate(0, 5); c.fillStyle = 'rgba(8,20,110,.35)'; c.fill(TERRES); c.restore(); const l = c.createLinearGradient(700, 250, 1200, 830); l.addColorStop(0, '#8be86f'); l.addColorStop(.5, '#38c97e'); l.addColorStop(1, '#ffc24a'); c.fillStyle = l; c.fill(TERRES); c.strokeStyle = 'rgba(255,255,235,.55)'; c.lineWidth = 1.2; c.stroke(TERRES);
  if (voile < 1) { oc.setTransform(1, 0, 0, 1, 0, 0); oc.globalCompositeOperation = 'source-over'; oc.globalAlpha = 1; oc.clearRect(0, 0, W, H); oc.setTransform(c.getTransform()); oc.save(); dedans(oc); oc.restore();
    const m = seg(G.q, 0, .15); if (m > 0) { oc.save(); oc.globalCompositeOperation = 'destination-in'; oc.translate(960, 540); oc.scale(1, .5625); const ro = mix(66, 26, m), g2 = oc.createRadialGradient(0, 0, mix(48, 3, m), 0, 0, ro); g2.addColorStop(0, '#000'); g2.addColorStop(1, 'rgba(0,0,0,0)'); oc.fillStyle = g2; oc.fillRect(-2000, -2000, 4000, 4000); oc.restore(); }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1 - voile; c.drawImage(OFF, 0, 0); c.restore(); }
  for (let k = 0; k < 13; k++) { const la = -40 + 9 * k, y = 540 + TR * sin((la - 10) / 60), x = 960 + ((rnd(k, 2) * 900 + t * 26) % 900) - 450; c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); for (let j = 0; j < 5; j++) c.ellipse(x + j * 19, y + 4 * sin(j * 2 + k), 24, 6 + 3 * sin(j + k), 0, 0, TAU); c.fill(); }
  const s = c.createRadialGradient(840, 410, TR * .45, 900, 480, TR * 1.42); s.addColorStop(0, 'rgba(10,12,70,0)'); s.addColorStop(1, 'rgba(10,12,70,.82)'); c.fillStyle = s; c.fillRect(540, 120, 840, 840); c.restore();
  // de Paris vers le reste du monde
  VILLES.forEach((v, i) => { const d = seg(t, 9.0 + i * .022, 9.5 + i * .022), e = out(d); if (d <= 0) return; const f = geoInterpolate(PAR, v), dist = geoDistance(PAR, v), n = 22; c.strokeStyle = ['#ffe28a', '#ff9ac8', '#fff4de'][i % 3]; c.lineWidth = 3; c.beginPath(); for (let j = 0; j <= n; j++) { const q = j / n * e, p = proj(f(q)), h = 1 + .34 * dist * sin(PI * q) * .8; c.lineTo(960 + (p[0] - 960) * h, 540 + (p[1] - 540) * h - 30 * dist * sin(PI * q)); } c.stroke(); if (d >= 1) { const p = proj(v); disc(c, p[0], p[1], 5, '#fffbe0'); } });
  halo(c, 960, 540, min(60, 400 / G.z), '255,240,170', .9 * voile); disc(c, 960, 540, min(7, 34 / G.z) * voile * (1 + .25 * sin(t * 10)), R);
}

// ───────── 5 · le point de « Opus 5.6 »
const mise = c => { c.font = F(368); const a = c.measureText('Opus 5').width, b = c.measureText('6').width, g = 160, x0 = W / 2 - (a + g + b) / 2; return { a, x0, x6: x0 + a + g, px: x0 + a + g / 2 + 2, py: 600 }; };
function titre(c, t, dedans) {
  const { x0, x6, px } = mise(c); rect(c, -80, -80, W + 160, H + 160, '#0a0d33'); halo(c, 1500, 260, 900, '106,60,240', .5); halo(c, 330, 860, 820, '255,59,120', .3); etoiles(c, t, 1);
  const w = seg(t, 11.12, 11.5); if (w) { const q = in3(w); disc(c, px, 588, 80 + q * 2300, O); disc(c, px, 588, 80 + in3(seg(t, 11.17, 11.55)) * 2300, P); disc(c, px, 588, 80 + in3(seg(t, 11.22, 11.6)) * 2300, R); }
  const u = t - 11.25; if (u > .3) for (let i = 0; i < 11; i++) { const R0 = ((i + (u * .55) % 1) / 11) * 1500; c.strokeStyle = `rgba(255,120,95,${.55 * (1 - i / 11)})`; c.lineWidth = 34; c.beginPath(); c.arc(px, 588, R0 + 90, 0, TAU); c.stroke(); }
  if (u > 0) for (let i = 0; i < 26; i++) { const x = (i + .5) / 26 * W + 30 * (rnd(i) - .5), t1 = .12 + .5 * rnd(i, 1), k = out(seg(u, t1, t1 + .55)), h = (70 + 175 * pow(abs((x - 960) / 960), 1.5) + 70 * rnd(i, 2)) * k, s = .42 + .38 * rnd(i, 3), o = spr((u - t1 - .3) * 1.1); c.strokeStyle = '#12806a'; c.lineWidth = 13 * s; c.beginPath(); c.moveTo(x, H + 60); c.quadraticCurveTo(x - 20, H - h * .5, x + 14 * sin(t * 2 + i), H - h + 40); c.stroke(); if (o > 0) { c.save(); c.translate(x + 14 * sin(t * 2 + i), H - h + 40); c.scale(1.12, 1.12); disc(c, 0, 0, 0, K); c.restore(); fleurClaire(c, x + 14 * sin(t * 2 + i), H - h + 40, s, o, i, t); } }
  c.font = F(368); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const y = 640;
  for (let d = 15; d >= 0; d--) { c.fillStyle = d ? `rgb(${[11 + d, 16 + d, 56 + 3 * d]})` : K; c.fillText('Opus 5', x0 + d * 1.6, y + d * 3); c.fillText('6', x6 + d * 1.6, y + d * 3); }
  dedans(); etiquette(c, 'Je suis', x0 + 235, 215, 128, 11.25, t, K, N, -.05);
  etiquette(c, 'Et toi, on crée quoi ?', W / 2, 842, 118, 12.5, t, N, K, -.018);
}
function fleurClaire(c, x, y, s, o, i, t) { c.save(); c.translate(x, y); c.rotate(.14 * sin(t * 2 + i)); c.scale(s, s * .88); const f = [['#ffcf4a', '#ffe18a'], ['#fff4de', '#ffffff'], ['#ff7ab8', '#ffa6d0']][i % 3]; for (let p = 0; p < 6; p++) { c.save(); c.rotate(p * TAU / 6 + i); c.fillStyle = f[p % 2]; c.beginPath(); c.ellipse(0, -52 * o, 47 * o, 58 * o, 0, 0, TAU); c.fill(); c.restore(); } disc(c, 0, 0, 25 * o, N); disc(c, 0, 0, 11 * o, '#8fae4a'); c.restore(); }
function etiquette(c, s, x, y, S, t0, t, fond, encre, rot) { const k = spr((t - t0) * 1.2); if (k <= 0) return; c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k); c.font = F(S); const w = c.measureText(s).width + S * .8; rect(c, -w / 2 + 9, -S * .68 + 13, w, S * 1.36, 'rgba(11,16,56,.3)', S * .34); rect(c, -w / 2, -S * .68, w, S * 1.36, fond, S * .34); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = encre; c.fillText(s, 0, S * .34); c.restore(); }

// ───────── emboîtement
const NIV = c => { const m = mise(c); return [[960, 500, .25], [960, 505, 1 / 9], [960, 700.5, 1 / 15], [960, 540, 1 / 30], [m.px, 588, 77 / TR]]; };
const G = { e: 1 };
const SOUS = [[1, 'Tu écris une phrase.', .55, 2.42], [2, 'J’imagine une pièce.', 3.2, 4.4], [3, 'Puis une rue.', 5.08, 6.28, 1], [4, 'Puis une ville.', 6.95, 8.15], [5, 'Puis un monde.', 8.85, 10.02]];
export function draw(c, t) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.lineCap = 'butt'; c.lineJoin = 'round'; c.clearRect(0, 0, W, H);
  const A = NIV(c), q = min(5, etage(t)), k = min(4, floor(q)), e = q >= 5 ? 1 : q - k, [ax, ay, s] = A[k], z = pow(1 / s, 1 - e), fx = (ax - s * 960) / (1 - s), fy = (ay - s * 540) / (1 - s);
  const D = [ecran, chambre, facade, paris, terre, titre];
  const niveau = (n, ech, c) => { const ge = n === k + 1 ? seg(e, .05, .5) : 1; G.e = ge; const dd = (cc = c) => { const c0 = cc; return dessous(c0); }, dessous = c => { const [x, y, v] = A[n - 1]; if (ech * v < .0035) return; c.save(); c.translate(x - 960 * v, y - 540 * v); c.scale(v, v); niveau(n - 1, ech * v, c); c.restore(); };
    if (n === 0) ecran(c, t); else if (n === 4) (G.q = k === 3 ? e : 1, G.z = k === 3 ? z : 1), terre(c, t, dd, k === 3, k > 3 ? 1 : io(seg(e, .1, .26))); else D[n](c, t, dd); };
  let bat = t > 11.2 ? .012 * exp(-8 * ((t - 11.25) % B)) : 0; const ch = t > 11.25 ? exp(-7 * (t - 11.25)) : 0;
  c.save(); if (bat || ch) { c.translate(960 + 16 * ch * sin(t * 71), 540 + 12 * ch * cos(t * 83)); c.scale(1 + bat + .04 * ch, 1 + bat + .04 * ch); c.translate(-960, -540); }
  c.save(); c.translate(fx, fy); c.scale(z, z); c.translate(-fx, -fy); niveau(k + 1, z, c); c.restore();
  if (k === 3 && e > 0 && e < 1) for (let i = 0; i < 110; i++) {            // on traverse les nuages
    const d0 = pow(30, -(e - .04 - .5 * rnd(i, 1))) , a = rnd(i) * TAU, r = 520 * d0 * (.5 + rnd(i, 2)), al = seg(e, .015, .08) * (1 - seg(e, .42, .62)) * cl((d0 - .05) * 3) * (1 - seg(d0, 3, 6)); if (al < .01) continue;
    const x = 960 + r * cos(a) * 1.5, y = 540 + r * sin(a), S = 250 * d0; c.globalAlpha = al * .8; const g = c.createRadialGradient(x, y, 0, x, y, S); g.addColorStop(0, i % 3 ? '#fff1f4' : '#d9c8ff'); g.addColorStop(.5, 'rgba(255,225,240,.6)'); g.addColorStop(1, 'rgba(255,225,240,0)'); c.fillStyle = g; c.fillRect(x - S, y - S, 2 * S, 2 * S); c.globalAlpha = 1; }
  for (const [, s2, a, b, haut] of SOUS) { if (t < a || t > b + .2) continue; const i = spr((t - a) * 1.2), o = 1 - in3(seg(t, b, b + .18)); c.save(); c.translate(960, haut ? 112 - (1 - o) * 260 : 962 + (1 - o) * 200); c.scale(i, i); c.font = F(82); const w = c.measureText(s2).width + 76; rect(c, -w / 2, -60, w, 116, 'rgba(11,16,56,.9)', 34); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = K; c.fillText(s2, 0, 26); c.restore(); }
  c.restore();
}
