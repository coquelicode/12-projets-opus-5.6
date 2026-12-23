// The flight line, and the corridor of land that is grown around it.
import * as THREE from 'three';

const P = [
  [-760, 1130, 640], [-690, 1010, 420], [-614, 850, 190], [-535, 672, -50], [-450, 530, -310], [-330, 425, -690], [-160, 330, -1200],
  [0, 285, -1700], [130, 215, -2100], [190, 112, -2480], [90, 78, -2800], [-90, 85, -3120], [-130, 72, -3420],
  [10, 56, -3740], [60, 26, -4020], [-40, 12, -4350], [-120, 15, -4640], [-130, 40, -4930], [-60, 46, -5200],
  [60, 50, -5450], [100, 78, -5620], [112, 160, -5770], [118, 320, -5950], [116, 420, -6090], [96, 440, -6230],
  [0, 304, -6500], [-140, 178, -6800], [-170, 92, -7100], [-60, 62, -7420], [40, 62, -7760], [-20, 62, -8020],
  [-78, 66, -8200], [-60, 84, -8480], [30, 95, -8800], [110, 110, -9250], [160, 130, -9800], [200, 150, -10600]
];
export const curve = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p)), false, 'centripetal');
curve.arcLengthDivisions = 3000;
export const LEN = curve.getLength();
const N = 2400, pts = curve.getSpacedPoints(N);
export const STEP = LEN / N;
export function pathAt(s, out = new THREE.Vector3()) {
  const f = Math.min(Math.max(s / STEP, 0), N - 1.001), i = f | 0;
  return out.lerpVectors(pts[i], pts[i + 1], f - i);
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
export function pathDir(s, out = new THREE.Vector3()) {
  pathAt(s + 6, _a); pathAt(s - 6, _b); return out.subVectors(_a, _b).normalize();
}
// z falls monotonically along the path, so nearest-s is a search from a hint
export function sAtZ(z) {
  let lo = 0, hi = N;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m].z > z) lo = m; else hi = m; }
  const t = (z - pts[lo].z) / (pts[hi].z - pts[lo].z || 1);
  return (lo + Math.min(Math.max(t, 0), 1)) * STEP;
}

export const HALO = { x: 0, y: 292, z: -1700, R: 300, r: 46 };
export const CENOTE = { x: 112, z: -5790, R: 215 };
export const CAVE = { z0: -4830, z1: -5640, r0: 52, r1: 96 };
export const TREE = { x: 40, z: -8200, h: 620 };
export const BASIN = { z0: -6080, z1: -7350 };

// z, floor, halfWidth, wallHeight, steepness, mountains, spires, terraces
const K = [
  [900, -30, 460, 300, 1.3, 430, .2, 0], [-300, -36, 540, 320, 1.6, 420, .7, 0], [-1100, -42, 560, 320, 2.2, 400, 1, 0],
  [-1900, -45, 520, 330, 3, 380, 1, 0], [-2260, -38, 330, 330, 4, 360, .5, 0], [-2430, -15, 92, 275, 5.5, 320, 0, 0],
  [-3000, -15, 84, 285, 6, 320, 0, 0], [-3740, -14, 88, 262, 5.5, 300, 0, 0], [-3930, -9, 340, 240, 3.2, 300, .4, 0],
  [-4400, -7, 430, 240, 2.6, 300, .8, 0], [-4720, -8, 330, 280, 4, 300, .3, 0], [-4856, -9, 240, 320, 5, 300, 0, 0],
  [-4902, 305, 600, 60, 1, 300, 0, 0], [-5500, 318, 600, 80, 1, 320, 0, 0], [-6060, 330, 520, 150, 1.4, 330, 0, .2],
  [-6120, 322, 480, 190, 1.8, 340, 0, 1], [-7300, 6, 470, 260, 1.8, 330, 0, 1], [-7400, -7, 560, 260, 1.8, 300, .1, .3],
  [-7650, -14, 700, 260, 1.8, 260, .4, 0], [-8300, -16, 760, 240, 1.6, 220, .5, 0], [-8800, -22, 820, 170, 1.4, 120, .5, 0],
  [-9150, -45, 1100, 60, 1, 30, .15, 0], [-9500, -70, 1500, 0, 1, 0, 0, 0], [-9900, -90, 1600, 0, 1, 0, 0, 0]
];
export const Z0 = -9900, Z1 = 900, X0 = -1800, X1 = 1800;
export const TN = 1080;
// 1-D table over z: (X, Y, cos, s) and (floor, hw, wallH, steep) and (mount, spire, terrace, 0)
export function corridorTable() {
  const d = new Float32Array(TN * 3 * 4), v = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i < TN; i++) {
    const z = Z0 + (i + .5) / TN * (Z1 - Z0), s = sAtZ(z);
    pathAt(s, v); pathDir(s, t);
    const h = Math.hypot(t.x, t.z);
    d.set([v.x, v.y, Math.abs(t.z) / h, s], i * 4);
    let k = 0; while (k < K.length - 2 && K[k + 1][0] > z) k++;
    const a = K[k], b = K[k + 1]; let f = Math.min(Math.max((z - a[0]) / (b[0] - a[0]), 0), 1); f = f * f * (3 - 2 * f);
    const L = j => a[j] + (b[j] - a[j]) * f;
    d.set([L(1), L(2), L(3), L(4)], (TN + i) * 4); d.set([L(5), L(6), L(7), 0], (2 * TN + i) * 4);
  }
  return d;
}
const tab = corridorTable();
export const table = tab;
export function centerX(z) {
  const f = Math.min(Math.max((z - Z0) / (Z1 - Z0) * TN - .5, 0), TN - 1.001), i = f | 0, k = f - i;
  return tab[i * 4] * (1 - k) + tab[i * 4 + 4] * k;
}
export function cosAt(z) { const i = Math.min(Math.max((z - Z0) / (Z1 - Z0) * TN | 0, 0), TN - 1); return tab[i * 4 + 2]; }
export function caveRadius(z) {
  const u = (CAVE.z0 - z) / (CAVE.z0 - CAVE.z1);
  const b = Math.sin(Math.min(Math.max((u - .08) / .84, 0), 1) * Math.PI);
  return CAVE.r0 + (CAVE.r1 - CAVE.r0) * b * b * (3 - 2 * b);
}
export const caveY = z => { const u = Math.min(Math.max((CAVE.z0 - z) / (CAVE.z0 - CAVE.z1), 0), 1); return 34 + 22 * Math.sin(u * Math.PI) + 10 * u; };
// signed distance to the cave wall (negative inside the cave)
export function caveSDF(x, y, z) {
  if (z > CAVE.z0 + 60 || z < CAVE.z1 - 60) return 1e3;
  return Math.hypot((x - centerX(z)) * cosAt(z), y - caveY(z)) - caveRadius(z);
}
