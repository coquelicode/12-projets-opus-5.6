// "ON SUIT UNE TORCHE" — one continuous 30 s move. Segments overlap by ~10 frames and are cross-mixed by the engine (same camera): no visible cut.
import { camera, hero, curve, EV } from './path.js'; import { L } from './layout.js'; import { smooth, lerp } from './lib/noise.js'; import { openTitle, quote } from './titles.js';
const FPS = L.FPS;
// ---- light through the day (global time)
const sunC = curve([[0, [1, .60, .38]], [6, [1, .64, .40]], [12, [1, .72, .46]], [18, [1, .76, .50]], [21, [1, .78, .52]], [23.8, [1, .44, .17]], [30, [1, .36, .12]]]);
const sunI = curve([[0, 4.2], [5, 4.6], [10, 5.5], [14, 7.5], [20, 9], [23.8, 7], [27, 5.5], [30, 4]]);
const sunD = curve([[0, [-.52, .15, -.84]], [10, [-.48, .20, -.86]], [17, [-.36, .27, -.90]], [21, [-.22, .32, -.93]], [23.8, [-.26, .085, -.96]], [30, [-.27, .045, -.96]]]);
const skyT = curve([[0, [.17, .24, .40]], [8, [.20, .27, .42]], [14, [.28, .34, .46]], [20, [.32, .38, .48]], [23.8, [.15, .18, .36]], [30, [.07, .10, .24]]]);
const skyH = curve([[0, [.58, .50, .50]], [8, [.66, .55, .48]], [14, [.85, .68, .50]], [20, [.9, .74, .56]], [23.8, [.95, .46, .26]], [30, [.70, .30, .20]]]);
const skyI = curve([[0, .55], [4, .42], [10, .50], [14, .62], [20, .62], [23.8, .55], [27, .45], [30, .36]]);
const expo = curve([[0, 1.0], [4.5, 1.12], [10, 1.05], [14, .98], [18, .98], [21, 1.0], [23.8, 1.0], [26, 1.05], [30, 1.12]]);
const grade = (_, t) => ({ exposure: expo(t) * (1 - .62 * smooth(21.18, 21.4, t) * (1 - smooth(21.62, 22.0, t))) * (1 + 1.0 * smooth(23.75, 24.05, t) * (1 - smooth(24.15, 24.8, t))), contrast: 1.24, saturation: 1.1, lift: [-.014, -.008, .014], streak: .03, bloom: .13, vignette: .34, ca: .0004, fade: .94 * smooth(29.3, 29.95, t) });
const ALL = ['fortress', 'city', 'props', 'crowd', 'atmosphere'];
const S = (id, f0, f1, seg, o) => ({ id, f0, f1, seg, modules: ALL, simTime: lt => f0 / FPS + lt, camera: lt => camera(seg, f0 / FPS + lt), grade, fx: {}, crowd: { layout: 'torch_' + id }, title: (c, _, W, H, t) => { openTitle(c, t, W, H); quote(c, t, W, H); }, ...o,
  light: lt => { const t = f0 / FPS + lt, h = hero(seg, t).p; return { sunDir: sunD(t), sunColor: sunC(t), sunIntensity: sunI(t), skyTop: skyT(t), skyHorizon: skyH(t), skyIntensity: skyI(t), ground: [.12, .10, .085], ...o.lightOf(t, h) }; } });
const box = (x, y, z, size, depth = 300) => ({ shadow: { center: [x, y, z], size, depth } });
export default [
  S('T1', 0, 104, 'street', { lightOf: (t, h) => box(0, 6, lerp(60, h[2] - 14, smooth(1.2, 3.6, t)), lerp(420, 90, smooth(1.2, 3.6, t)), 900) }),        // Paris, descent to the torch
  S('T2', 92, 252, 'street', { lightOf: (t, h) => box(0, 6, h[2] - 14, 90) }),                                                                            // walking with the torch, other torches light up
  S('T3', 240, 327, 'street', { lightOf: (t, h) => box(0, 8, h[2] - 26, 100) }),                                                                          // cannons on the towers, duck, run
  S('T4', 314, 448, 'court', { lightOf: () => box(0, 9, 12, 84) }),                                                                            // chains, fall of the giant drawbridge, dust swallows all
  S('T5', 434, 520, 'bridge', { q: 2, shutter: .42, lightOf: () => box(0, 6, -2, 64, 220) }),                                                           // out of the dust, over the bridge, through the gate
  S('T6', 508, 579, 'stair', { q: 2, modules: ['stairs', 'crowd', 'atmosphere'], lightOf: t => ({ ...box(0, 3.4, 0, 13, 60), skyIntensity: .10 }) }),      // spiral stair: the day goes by in the arrow slits
  S('T7', 573, 720, 'top', { lightOf: t => box(-4, 16, lerp(-8, 10, smooth(26, 29, t)), lerp(44, 170, smooth(26, 29, t)), 480) }),                         // the top, sunset, pull back over Paris
];
