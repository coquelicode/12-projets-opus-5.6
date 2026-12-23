// SDF primitives + skeleton rest pose. Used by the offline body bake (node src/crowd/bake.mjs). Metres, Y up, character faces +Z, its left = +X.
export const { sqrt, abs, max, min, sin, cos, atan2, exp, floor, hypot, PI } = Math;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, z) { // value noise -1..1
  const X = floor(x), Y = floor(y), Z = floor(z); let u = x - X, v = y - Y, w = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = lerp(lerp(h3(X, Y, Z), h3(X + 1, Y, Z), u), lerp(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v), b = lerp(lerp(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), lerp(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v);
  return lerp(a, b, w) * 2 - 1;
}
export const ridge = (x, y, z) => 1 - 2 * abs(noise(x, y, z)); // -1..1, sharp crests = cloth folds
export function cap(x, y, z, a, b, ra, rb = ra) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
  return sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t);
}
export function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = sqrt(a * a + b * b + c * c); if (k0 < 1e-4) return -min(rx, ry, rz);
  const d = a / rx, e = b / ry, f = c / rz; return k0 * (k0 - 1) / sqrt(d * d + e * e + f * f);
}
export const sph = (x, y, z, cx, cy, cz, r) => sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) - r;
export function box(x, y, z, cx, cy, cz, hx, hy, hz, r = 0) {
  const a = abs(x - cx) - hx + r, b = abs(y - cy) - hy + r, c = abs(z - cz) - hz + r;
  return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - r;
}
// loft: keys [y, halfWidth, front depth, back depth, zCentre] ascending in y -> distance to an elliptic sweep
export function loft(keys) {
  const n = keys.length;
  return (x, y, z, infl = 0, open = false) => {
    let i = 0; while (i < n - 2 && y > keys[i + 1][0]) i++;
    const A = keys[i], B = keys[i + 1], t = clamp((y - A[0]) / (B[0] - A[0])), s = t * t * (3 - 2 * t) * .6 + t * .4;
    const w = lerp(A[1], B[1], s) + infl, zc = lerp(A[4] || 0, B[4] || 0, s), dz = z - zc, dp = (dz > 0 ? lerp(A[2], B[2], s) : lerp(A[3], B[3], s)) + infl;
    const a = x / w, b = dz / dp, k = sqrt(a * a + b * b), g = sqrt((a / w) ** 2 + (b / dp) ** 2);
    const d = k < 1e-4 ? -min(w, dp) : k * (k - 1) / g; if (open) return d;
    const e = max(keys[0][0] - infl - y, y - keys[n - 1][0] - infl); return e > 0 ? hypot(max(d, 0), e) : max(d, e);
  };
}
// ---- skeleton (rest pose): joint positions; all rest orientations are identity
export const J = {
  pelvis: [0, .95, 0], spine: [0, 1.06, 0], chest: [0, 1.22, -.005], neck: [0, 1.465, -.022], head: [0, 1.55, -.005],
  clavL: [.025, 1.42, -.01], uarmL: [.174, 1.405, -.015], farmL: [.379, 1.200, -.02], handL: [.559, 1.020, 0],
  clavR: [-.025, 1.42, -.01], uarmR: [-.174, 1.405, -.015], farmR: [-.379, 1.200, -.02], handR: [-.559, 1.020, 0],
  thighL: [.095, .92, 0], shinL: [.105, .50, .012], footL: [.11, .085, -.02],
  thighR: [-.095, .92, 0], shinR: [-.105, .50, .012], footR: [-.11, .085, -.02],
  weapon: [0, 0, 0], hat: [0, 1.70, -.01], skF: [0, .95, 0], skB: [0, .95, 0], spare: [0, 0, 0],
};
export const BONES = Object.keys(J), B = Object.fromEntries(BONES.map((n, i) => [n, i]));
export const EYE_Y = 1.632;
// hand frame (left): u along the forearm, v = palm side, w = +Z = thumb side / grip axis
export const HAND = { u: [.7071, -.7071, 0], v: [-.7071, -.7071, 0], grip: [.080, .031] };
// ---- skin weights as a continuous function of rest position => stacked garments deform together and never cross
export const S = J.uarmL, E = J.farmL, W = J.handL;
export function weights(x, y, z, mode = 'auto') {
  const w = new Float32Array(BONES.length), ax = abs(x), L = x > 0, s = L ? 'L' : 'R';
  if (mode.startsWith('bone:')) { w[B[mode.slice(5)]] = 1; return w; }
  if (mode === 'head') { const t = ss(1.50, 1.56, y + z * .25); w[B.head] = t; const k = ss(1.44, 1.49, y); w[B.neck] = (1 - t) * k; w[B.chest] = (1 - t) * (1 - k); return w; }
  if (mode === 'tail') { // hair queue / long hair: head -> chest
    const t = ss(1.42, 1.58, y); w[B.head] = t; w[B.chest] = 1 - t; return w; }
  if (mode === 'cape') { const t = ss(1.0, 1.32, y), lo = ss(1.12, .70, y); w[B.chest] = t; w[B.spine] = (1 - t) * (1 - lo); w[B.pelvis] = (1 - t) * lo * .45; w[B.skB] = (1 - t) * lo * .55; return w; }
  if (mode === 'skirt') { const k = ss(1.04, .74, y), f = ss(-.13, .13, z), sideL = ss(-.16, .16, x), leg = .34;
    const s1 = ss(.99, 1.12, y), s2 = ss(1.13, 1.29, y); w[B.pelvis] = (1 - k) * (1 - s1); w[B.spine] = (1 - k) * s1 * (1 - s2); w[B.chest] = (1 - k) * s1 * s2;
    w[B.skF] = k * (1 - leg) * f; w[B.skB] = k * (1 - leg) * (1 - f); w[B.thighL] = k * leg * sideL; w[B.thighR] = k * leg * (1 - sideL); return w; }
  // arm membership
  const dA = min(cap(ax, y, z, S, E, .06, .055), cap(ax, y, z, E, W, .055, .05)), dT = max(cap(ax, y, z, [.02, 1.0, 0], [.055, 1.36, -.01], .115, .105), -9);
  const al = (ax - S[0]) * .7071 - (y - S[1]) * .7071;
  let m = max(ss(-.045, .05, dT - dA) * ss(-.055, .06, al), 0); if (y < .98 && ax < .34) m = 0;
  const e = (ax - E[0]) * .7071 - (y - E[1]) * .7071, h = (ax - W[0]) * .7071 - (y - W[1]) * .7071;
  const f1 = ss(-.055, .055, e), f2 = ss(-.02, .014, h);
  const u = 1 - m; w[B['hand' + s]] = m * f2; w[B['farm' + s]] = m * f1 * (1 - f2); w[B['uarm' + s]] = m * (1 - f1);
  const s1 = ss(.99, 1.12, y), s2 = ss(1.13, 1.29, y), s3 = ss(1.445, 1.50, y) * ss(.115, .070, hypot(x, z + .022)), s4 = ss(1.52, 1.57, y);
  const cl = ss(.035, .14, ax) * ss(1.27, 1.40, y) * .85 * (1 - s3);
  w[B.head] += u * s4; w[B.neck] += u * s3 * (1 - s4); const ch = u * s2 * (1 - s3); w[B['clav' + s]] += ch * cl; w[B.chest] += ch * (1 - cl); w[B.spine] += u * s1 * (1 - s2);
  const low = u * (1 - s1), g = ss(.985, .82, y - ax * .12), k = ss(.56, .44, y), a = ss(.115, .06, y - max(z, 0) * .25);
  const sd = ss(-.018, .018, x), leg = low * g; w[B.pelvis] += low * (1 - g);
  for (const [q, v] of [['L', sd], ['R', 1 - sd]]) { w[B['foot' + q]] += leg * v * a; w[B['shin' + q]] += leg * v * k * (1 - a); w[B['thigh' + q]] += leg * v * (1 - k); }
  return w;
}
export function hand(ax, y, z) { // left hand in |x| space, semi-closed grip
  const px = ax - W[0], py = y - W[1], u = (px - py) * .7071, v = (-px - py) * .7071, w = z - W[2];
  if (u < -.06 || u > .2) return hypot(u - .06, v, w) - .09;
  let d = box(u, v, w, .046, -.001 - .10 * abs(w) * abs(w) * 10, .0, .046, .0145, .040, .0135);
  d = smin(d, cap(u, v, w, [-.03, 0, 0], [.02, 0, 0], .0265, .025), .025);
  d = smin(d, ell(u, v, w, .035, .012, .027, .030, .015, .017), .012);
  const fw = [.0305, .0105, -.0095, -.028], fl = [.96, 1.04, 1, .86];
  let f = 9; for (let i = 0; i < 4; i++) { const q = fw[i], k = fl[i];
    let g = cap(u, v, w, [.084, -.004, q], [.084 + .030 * k, .024, q * .97], .0102, .0092);
    g = smin(g, cap(u, v, w, [.084 + .030 * k, .024, q * .97], [.092 + .006 * k, .054, q * .93], .0092, .0083), .004);
    g = smin(g, cap(u, v, w, [.092 + .006 * k, .054, q * .93], [.069, .049, q * .92], .0083, .0076), .004); f = smin(f, g, .0025); }
  d = smin(d, f, .008);
  let t = cap(u, v, w, [.012, .008, .030], [.050, .024, .051], .0135, .0112); t = smin(t, cap(u, v, w, [.050, .024, .051], [.078, .048, .044], .0112, .0092), .006);
  return smin(d, t, .010);
}
