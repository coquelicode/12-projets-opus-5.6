// Towers, curtains, crown (corbels, arcade, parapet, merlons), terrace, inner court, turrets.
import * as THREE from 'three'; import { L } from '../layout.js'; import { rng } from '../lib/noise.js';
import { Geo, flat, cyl, world, vn, fbm, rect, archPts } from './geo.js'; import { PLAN, TOWERS, TY, R, towerR } from './plan.js'; import { stone } from './stone.js'; import { TOWER_EMB, ROOF } from './anchors.js';

const FOOT = L.MOAT_Y - .3, C0 = 23.75, ARC0 = 24.95, CORD = 25.62, SILL = 26.82, TOP = L.PARAPET_Y;
const PD = PLAN.parapetD;

// slit window : dressed frame, bars. `hole` data are consumed by the wall builder
export function slitDress(B, I, map, q, seed, lod = 2) {
  const { s, y, w, h } = q, a = s - w / 2, b = s + w / 2, t = .24, rnd = rng(seed * 31 + 7), o = k => ({ seed: seed + k, seg: lod, chips: 2, chipMax: .07 });
  B.block(map, [a - t - .12, b + t + .12, y - .26, y - .005, -.3, .075], o(1)); B.block(map, [a - t - .06, b + t + .06, y + h + .005, y + h + .34, -.3, .05], o(2));
  let yy = y; let k = 3; while (yy < y + h - .05) { const hh = Math.min(y + h - yy, .34 + rnd() * .16), e = rnd() < .5 ? .1 : 0; B.block(map, [a - t - e, a, yy + .004, yy + hh - .004, -.4, .04], o(k++)); B.block(map, [b, b + t + .1 - e, yy + .004, yy + hh - .004, -.4, .04], o(k++)); yy += hh; }
  const bar = (b6) => I.block(map, b6, { seed: seed + k++, r: .006, chips: 0, rough: .003, seg: 0 });
  const nv = w > .6 ? 4 : 2; for (let i = 0; i < nv; i++) { const x = a + w * (i + .5) / nv; bar([x - .016, x + .016, y, y + h, -.16, -.128]); } for (let i = 1; i <= Math.round(h / .42); i++) { const Y = y + h * i / (Math.round(h / .42) + 1); bar([a, b, Y - .013, Y + .013, -.158, -.132]); }
}

// everything above the wall face, from corbels to merlons, along s in [s0,s1]. hi: near-camera quality
function crown(G, map, s0, s1, { seed = 1, hi = 1, emb, sill = SILL, embW = 1.05, spouts = true, gap = null } = {}) {
  const rnd = rng(seed * 977 + 3), B = G.block, A = G.ashlar, len = s1 - s0, SM = f => s0 + len * f;
  // cordon at the corbel foot
  for (let n = Math.round(len / .85), i = 0; i < n; i++) B.block(map, [SM(i / n) + .003, SM((i + 1) / n) - .003, C0 - .2, C0 - .02, -.1, .10 + rnd() * .02], { seed: seed + i * .37, seg: hi === 2 ? 1 : .5, skip: [4], r: .04, chips: 1, chipMax: .07 });
  // corbels, three rolls
  const nc = Math.round(len / .98), cw = .17; const prof = [[-.05, C0]]; const roll = (d0, y0, d1, y1) => { for (let k = 1; k <= (hi ? 4 : 2); k++) { const a = Math.PI / 2 * k / (hi ? 4 : 2); prof.push([d0 + (d1 - d0) * Math.sin(a), y0 + (y1 - y0) * (1 - Math.cos(a))]); } };
  roll(.0, C0, .2, C0 + .42); prof.push([.2, C0 + .46]); roll(.2, C0 + .46, .38, C0 + .84); prof.push([.38, C0 + .88]); roll(.38, C0 + .88, PD + .02, ARC0 + .02); prof.push([PD + .02, ARC0 + .1], [-.05, ARC0 + .1]);
  for (let i = 0; i <= nc; i++) { const s = SM(i / nc), dy = (rnd() - .5) * .03; if (rnd() < .035) continue; B.extrude((u, v, w) => map(s + w, v + dy, u), prof, -cw + (rnd() - .5) * .03, cw + (rnd() - .5) * .03, { seed: seed + i * .71, m: (u, v, w) => [w, v] }); }
  // little arches between the corbels, carrying the parapet
  const hw = len / nc / 2; for (let i = 0; i < nc; i++) { const c = SM((i + .5) / nc), ar = hw - cw + .005; const pts = [[-hw, ARC0 + .1], [-ar, ARC0 + .1]]; const n = hi ? 7 : 4; for (let k = 0; k <= n; k++) { const a = Math.PI * (1 - k / n); pts.push([ar * Math.cos(a), ARC0 + .1 + ar * .9 * Math.sin(a)]); } pts.push([hw, ARC0 + .1], [hw, CORD], [-hw, CORD]); A.extrude((u, v, w) => map(c + u, v, w), pts, .0, PD, { seed, m: (u, v, w, e) => e == null ? [c + u, v] : e ? [c + u + w, v] : [c + u, v + w] }); }
  // soffit behind the arches
  A.grid(Math.ceil(len / .8), 1, (i, j) => ({ p: map(SM(i / Math.ceil(len / .8)), CORD - .02, -.05 + j * (PD + .02)), n: [0, -1, 0], m: [SM(i / Math.ceil(len / .8)), 26 + j * .5, 0, .3] }));
  // cordon under the parapet
  for (let n = Math.round(len / 1.05), i = 0; i < n; i++) B.block(map, [SM(i / n) + .003, SM((i + 1) / n) - .003, CORD, CORD + .17, PD - .2, PD + .085 + rnd() * .015], { seed: seed + 50 + i * .37, seg: hi === 2 ? 2 : hi ? 1 : .5, r: .05, chips: 2, chipMax: .08 });
  // parapet : positions of the embrasures
  if (!emb) { const n = Math.max(1, Math.round(len / 2.55)); emb = []; for (let i = 0; i < n; i++) emb.push(SM((i + .5) / n)); }
  const E = emb.filter(e => e > s0 + .3 && e < s1 - .3), base = CORD + .17, d0 = 0, d1 = PD; const J = .004;
  const run = (a, b, y0, y1, k, dd0 = d0, dd1 = d1, L0 = .78, extra = {}) => { const n = Math.max(1, Math.round((b - a) / (L0 * (.8 + .4 * rnd())))); let cuts = [a]; for (let i = 1; i < n; i++) cuts.push(a + (b - a) * (i + (rnd() - .5) * .35) / n); cuts.push(b); for (let i = 0; i < n; i++) B.block(map, [cuts[i] + J, cuts[i + 1] - J, y0 + J * .5, y1 - J * .5, dd0 + (rnd() - .5) * .022, dd1 + (rnd() - .5) * .028], { seed: seed + k * 3.1 + i * .53, seg: hi === 2 ? 2 : hi ? 1 : .5, chips: hi ? 3 : 1, chipMax: .10, rough: .008, ...extra }); };
  const yb = sill - .16; const cN = Math.max(1, Math.round((yb - base) / .44)); for (let c = 0; c < cN; c++) for (const [ra, rb] of gap ? [[s0, gap.s - gap.w / 2], [gap.s + gap.w / 2, s1]] : [[s0, s1]]) run(ra, rb, base + (yb - base) * c / cN, base + (yb - base) * (c + 1) / cN, 10 + c, d0, d1, .85);
  for (let n = Math.ceil(len / .9), i = 0; i < n; i++) if (!gap || SM((i + 1) / n) < gap.s - gap.w / 2 || SM(i / n) > gap.s + gap.w / 2) B.block(map, [SM(i / n), SM((i + 1) / n), CORD, yb + .05, d0 + .04, d1 - .035], { seed: seed + 78, seg: 0, chips: 0, rough: 0, ao: .8 });
  // sills in the embrasures, sloping
  if (gap) for (let i = 0; i < 3; i++) B.block(map, [gap.s + gap.w * (i / 3 - .5) + J, gap.s + gap.w * ((i + 1) / 3 - .5) - J, CORD, TY + .012, d0 - .06, d1 + .07], { seed: seed + 5 + i, seg: 2, chips: 3, chipMax: .08 });
  const wOf = e => gap && Math.abs(e - gap.s) < .2 ? gap.w : embW;
  for (const e of E) { if (gap && Math.abs(e - gap.s) < .2) continue; const w = embW / 2; B.block(map, [e - w + J, e + w - J, yb, sill, d0 - .02, d1 + .07], { seed: seed + e * .7, seg: hi === 2 ? 2 : hi ? 1 : .5, chips: 3, chipMax: .09, warp: (v, Q) => [v[0], v[1] - .10 * v[2] / Q[2] * (v[1] / Q[1]), v[2]] }); }
  const edges = [s0]; for (const e of E) edges.push(e - wOf(e) / 2, e + wOf(e) / 2); edges.push(s1);
  for (let i = 0; i < edges.length; i += 2) { const a = edges[i], b = edges[i + 1]; if (b - a < .12) continue; const broken = rnd() < .16 && b - a > .8 && i > 0; const slit = !broken && b - a > 1.1 && b - a < 2.2 && rnd() < .45, c = (a + b) / 2, H = TOP - .24;
    const ys = [yb, yb + (H - yb) * (.36 + rnd() * .06), yb + (H - yb) * (.70 + rnd() * .05), H]; const nr = broken ? 1 + Math.floor(rnd() * 2) : 3;
    for (let r = 0; r < nr; r++) { if (slit && r) { run(a, c - .045, ys[r], ys[r + 1], 20 + r + i, d0, d1, .6); run(c + .045, b, ys[r], ys[r + 1], 25 + r + i, d0, d1, .6); } else run(a, b, ys[r], ys[r + 1], 20 + r + i, d0, d1, .72); }
    // mortar core : joints read as filled, not as see-through cracks
    { const y1 = ys[nr] - .03, cut = slit ? [[a + .035, c - .06], [c + .06, b - .035]] : [[a + .035, b - .035]]; for (const [p, q] of cut) B.block(map, [p, q, yb - .1, slit ? y1 : y1, d0 + .04, d1 - .035], { seed: seed + 77 + i, seg: .5, chips: 0, rough: 0, ao: .8 }); }
    if (!broken) { const n = b - a > 1.7 ? 2 : 1; for (let k = 0; k < n; k++) B.block(map, [a - .05 + (b - a + .1) * k / n + J, a - .05 + (b - a + .1) * (k + 1) / n - J, H, TOP + .02 + rnd() * .04, d0 - .06, d1 + .075], { seed: seed + 60 + i + k * .3, seg: hi === 2 ? 2 : 1, chips: 5, chipMax: .16, r: .03, rough: .012, warp: (v, Q) => { const f = v[1] / Q[1]; const k2 = Math.abs(v[2] / Q[2] - .42) * 2; return [v[0], v[1] - f * .13 * k2 * k2, v[2]]; } }); }
    else if (rnd() < .7) B.block(map, [a + .15, a + .15 + .4, ys[nr], ys[nr] + .2, .1, .42], { seed: seed + 80 + i, chips: 6, chipMax: .16, r: .04, seg: 1 }); }
  // water spouts
  const out = []; if (spouts) for (let n = Math.max(1, Math.round(len / 7.4)), i = 0; i < n; i++) { const s = SM((i + .5) / n) + .49; B.block(map, [s - .13, s + .13, CORD + .17, CORD + .36, .2, PD + .75], { seed: seed + 90 + i, seg: 1, chips: 3, chipMax: .08, r: .03, warp: (v, Q) => [Q[0] / 2 + (v[0] - Q[0] / 2) * (1 - .3 * v[2] / Q[2]), v[1] - .12 * v[2] / Q[2], v[2]] }); out.push([s, C0 + 1.2, .30, 9 + rnd() * 6]); }
  return out;
}

export function buildWalls(root) {
  const mk = () => ({ ashlar: new Geo(), block: new Geo(), iron: new Geo() }); const meshes = [];
  const M = { block: stone('block', { soot: 1.05, moist: .6 }), floor: stone('floor', { course: .62, wid: [.55, 1.15], seed: 3, rough: .8 }) };
  const put = (geo, mat, name) => { if (!geo.count) return; const m = new THREE.Mesh(geo.build(), mat); m.castShadow = m.receiveShadow = true; m.name = name; root.add(m); meshes.push(m); return m; };
  const irons = new Geo(), rnd = rng(77);

  // ---- towers
  for (const T of TOWERS) {
    const near = T.i === 0, hi = near ? (T.side < 0 ? 2 : 1) : 0, G = mk(), seed = 1 + T.i * 2 + (T.side > 0 ? 0 : 1); const map = cyl(T.x, T.z, T.side, towerR, R);
    const s0 = (T.a0 - .10) * R, s1 = (T.a1 + .10) * R, len = s1 - s0; const wins = [];
    const lv = [3.2, 8.8, 14.4, 19.6]; for (let c = 0; c < 3; c++) for (let l = 0; l < 4; l++) { if (rnd() < .18) continue; const a = T.a0 + (T.a1 - T.a0) * ((c + .5) / 3) + (l % 2 ? .22 : -.12) + (rnd() - .5) * .12; wins.push({ s: a * R, y: lv[l] + (rnd() - .5) * 1.0, w: .30 + .08 * rnd(), h: 1.15 + .5 * rnd() }); }
    if (near) wins.push({ s: 1.95 * R, y: 11.6, w: .34, h: 1.3 });
    // wall grid with real openings
    const nS = near ? 104 : 64, dy = near ? .43 : .8; let S = [], Y = []; for (let i = 0; i <= nS; i++) S.push(s0 + len * i / nS); for (let y = FOOT; y < 26; y += dy) Y.push(y); Y.push(26);
    const cut = (arr, vals) => { for (const v of vals) { let k = 0, b = 1e9; arr.forEach((x, i) => { if (i && i < arr.length - 1 && Math.abs(x - v) < b) { b = Math.abs(x - v); k = i; } }); if (b < .06) arr[k] = v; else arr.push(v); arr.sort((p, q) => p - q); } };
    cut(S, wins.flatMap(w => [w.s - w.w / 2, w.s + w.w / 2])); cut(Y, wins.flatMap(w => [w.y, w.y + w.h]));
    const inside = (s, y) => wins.some(w => Math.abs(s - w.s) < w.w / 2 && y > w.y && y < w.y + w.h);
    const bump = (s, y) => (y > 23.6 ? 0 : (vn(s * .35 + seed * 9, y * .22) - .5) * .13 + (vn(s * 1.4, y * 2.3 + seed) - .5) * .045);
    G.ashlar.grid(S.length - 1, Y.length - 1, (i, j) => { const s = S[i], y = Y[j], n = map.n(s); return { p: map(s, y, bump(s, y)), n, m: [s, y, 0, 1] }; }, null, (i, j) => inside((S[i] + S[i + 1]) / 2, (Y[j] + Y[j + 1]) / 2));
    wins.forEach((w, k) => { const hole = rect(w.s - w.w / 2, w.s + w.w / 2, w.y, w.y + w.h); G.ashlar.extrude((u, v, d) => map(u, v, d), rect(0, 1, 0, 1), 0, 0, { front: false, back: false, rim: false, holes: [{ pts: hole, depth: 1.1, floor: true, ao: .5, ao2: .05 }] }); slitDress(G.block, irons, map, w, seed * 10 + k, near ? 1 : .5); });
    // string course
    const yS = 9.6; for (let n = Math.round(len / .8), i = 0; i < n; i++) { const a = s0 + len * i / n, b = s0 + len * (i + 1) / n; if (wins.some(w => w.y - .3 < yS + .2 && w.y + w.h + .3 > yS && w.s + .6 > a && w.s - .6 < b)) continue; if (rnd() < .05) continue; G.block.block(map, [a + .003, b - .003, yS, yS + .19, -.12, .10 + rnd() * .025], { seed: seed + i * .41, seg: hi ? 1 : .5, skip: [4], r: .05, chips: 2, chipMax: .09 }); }
    // a few proud / lost stones that break the outline
    for (let k = 0; k < (near ? 60 : 16); k++) { const s = s0 + len * rnd(), y = -5 + 27 * rnd(), w = .3 + .5 * rnd(); if (wins.some(q => Math.abs(q.s - s) < 1.1 && y > q.y - .9 && y < q.y + q.h + .7)) continue; G.block.block(map, [s, s + w, y, y + .24 + .16 * rnd(), -.2, .05 + .05 * rnd()], { seed: seed + k * .77, seg: hi ? 1 : .5, skip: [4], chips: 3, chipMax: .1 }); }
    const GC = { ashlar: G.ashlar, block: new Geo() }; const drains = crown(GC, map, T.a0 * R, T.a1 * R, { seed: seed * 5, hi, ...(near ? { emb: TOWER_EMB.map(d => d * Math.PI / 180 * R), gap: T.side < 0 ? { s: Math.PI / 2 * R, w: 2.15 } : null } : {}) });
    const open = [...wins.map(w => [w.s, w.y - .2, w.w * 1.05, 3.4 + 3 * rnd()]), ...drains].slice(0, 14);
    const wm = stone('wall', { seed, open, ledge: [C0, yS], soot: .95 + .25 * rnd() });
    put(G.ashlar, wm, 'tower' + T.i); put(G.block, M.block, 'towerBlocks' + T.i); put(GC.block, M.block, 'towerCrown' + T.i);
    // roof of the tower
    const F = new Geo(); if (near && T.side < 0) { const H = ROOF.stairhead, c = []; for (let i = 0; i < 48; i++) { const a = Math.PI * 2 * i / 48; c.push([T.x + (R + .1) * Math.cos(a), T.z + (R + .1) * Math.sin(a)]); } F.extrude((u, v, w) => [u, TY + w, v], c, 0, 0, { back: false, rim: false, holes: [{ pts: rect(H.x0, H.x1, H.z0, H.z1), depth: .02 }] }); } else F.grid(40, 5, (i, j) => { const a = Math.PI * 2 * i / 40, r = (R + .1) * j / 5; const x = T.x + r * Math.cos(a), z = T.z + r * Math.sin(a); return { p: [x, TY, z], n: [0, 1, 0], m: [x, z, 0, 1] }; }); put(F, M.floor, 'towerRoof' + T.i);
  }

  // ---- curtains. side curtains between towers, back curtain (the front one is in gate.js)
  const curtain = (map, s0, s1, seed, hi, wins, o = {}) => { const G = mk(); const y0 = o.y0 ?? FOOT, y1 = o.y1 ?? 26; const holes = wins.map(w => ({ pts: rect(w.s - w.w / 2, w.s + w.w / 2, w.y, w.y + w.h), depth: 1, floor: true, ao: .5, ao2: .05 }));
    G.ashlar.extrude((u, v, w) => map(u, v, w), rect(s0, s1, y0, y1), 0, 0, { back: false, rim: false, holes, m: (u, v, w, e) => e == null ? [u, v] : e ? [u + w, v] : [u, v + w] }); wins.forEach((w, k) => slitDress(G.block, irons, map, w, seed * 10 + k, .5));
    let drains = []; if (o.crown !== false) drains = crown(G, map, s0 + .5, s1 - .5, { seed: seed * 5, hi, ...o }); const open = [...wins.map(w => [w.s, w.y - .2, w.w * 1.05, 4]), ...drains];
    put(G.ashlar, stone('wall', { seed, open, ledge: [o.crown === false ? 25.6 : C0, -99], soot: o.soot ?? 1, moist: o.moist ?? 1 }), 'curtain'); put(G.block, M.block, 'curtainBlocks'); };
  for (const side of [1, -1]) for (let k = 0; k < 3; k++) { const zA = L.TOWER_Z[k + 1] + 5.0, zB = L.TOWER_Z[k] - 5.0; const map = flat(side * L.WALL_X, 0, 0, 1, side, 0); const zc = (zA + zB) / 2; curtain(map, zA, zB, 20 + k * 2 + (side > 0 ? 0 : 1), 0, [{ s: zc - 2.4, y: 13.5, w: .42, h: 1.5 }, { s: zc + 2.2, y: 14.2, w: .42, h: 1.5 }, { s: zc + .3, y: 6.4, w: .36, h: 1.2 }, { s: zc + .1, y: 20, w: .36, h: 1.2 }]); }
  curtain(flat(0, PLAN.backZ, 1, 0, 0, -1), -7, 7, 31, 0, [{ s: -3, y: 14, w: .4, h: 1.4 }, { s: 3, y: 14, w: .4, h: 1.4 }]);

  // ---- inner court faces (warmer, plastered less sooty), with rows of barred windows
  const X = PLAN.court.x, rowW = (a, b, st, y0, w = .8, h = 1.5) => { const r = []; for (let s = a + st / 2; s < b; s += st) for (const y of y0) r.push({ s, y, w, h }); return r; };
  const plain = { crown: false, y0: 0, moist: .3, soot: .75 };
  for (const [z0, z1, sd] of [[PLAN.cross.z0, PLAN.court.z0, 41], [PLAN.court.z1, PLAN.cross.z1, 45]]) {
    for (const side of [1, -1]) curtain(flat(side * X, 0, 0, 1, -side, 0), z0, z1, sd + (side > 0 ? 0 : 1), 0, rowW(z0, z1, 6.5, [6, 15.5]), plain);
    curtain(flat(0, z0, 1, 0, 0, 1), -X, X, sd + 2, 0, rowW(-X, X, 3.4, [5.5, 11, 17]), plain);
  }
  curtain(flat(0, PLAN.cross.z1, 1, 0, 0, -1), -X, X, 49, 0, [], plain);
  { // north face of the gate block, pierced by the passage
    const G = mk(), map = flat(0, PLAN.court.z0, 1, 0, 0, -1); G.ashlar.extrude((u, v, w) => map(u, v, w), rect(-X, X, 0, 26), 0, 0, { back: false, rim: false, holes: [{ pts: archPts(4.2, 6.3, 32), depth: .05, ao: .8, ao2: .6 }] }); put(G.ashlar, stone('wall', { seed: 50, ledge: [25.6, -99], moist: .3, soot: .75 }), 'courtFace');
  }
  // ---- terrace floors & low inner parapets
  const F = new Geo(), fl = (x0, x1, z0, z1, y, n = 4) => F.grid(n, n, (i, j) => { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * j / n; return { p: [x, y, z], n: [0, 1, 0], m: [x, z, 0, 1] }; });
  fl(-9.5, 9.5, PLAN.court.z0, L.WALL_Z + .02, TY); put(F, M.floor, 'terrace'); const F0 = F; { const F = new Geo(), fl = (x0, x1, z0, z1, y, n = 4) => F.grid(n, n, (i, j) => { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * j / n; return { p: [x, y, z], n: [0, 1, 0], m: [x, z, 0, 1] }; }); for (const s of [1, -1]) fl(s * X, s * 9.52, PLAN.backZ, PLAN.court.z0, TY, 8); fl(-X, X, PLAN.cross.z1, PLAN.cross.z0, TY); fl(-X, X, PLAN.backZ, PLAN.court.z1, TY); put(F, M.floor, 'terraceRear'); const C = new Geo(); C.grid(8, 8, (i, j) => { const x = -9.4 + 18.8 * i / 8, z = -66 + 53 * j / 8; return { p: [x, 0, z], n: [0, 1, 0], m: [x, z, 0, 1] }; }); put(C, M.floor, 'courtFloor'); }
  const P = new Geo(), low = (map, a, b, seed) => { const n = Math.round((b - a) / .95); for (let i = 0; i < n; i++) { const p = a + (b - a) * i / n, q = a + (b - a) * (i + 1) / n; for (let r = 0; r < 2; r++) P.block(map, [p + .004, q - .004, TY - .35 + r * .52, TY + .165 + r * .52, -.42, -.0], { seed: seed + i * .7 + r * .3, seg: .5, chips: 2, chipMax: .08 }); P.block(map, [p + .004, q - .004, TY + .69, TY + .86, -.48, .05], { seed: seed + i * .9 + 5, seg: .5, chips: 3, chipMax: .1, r: .03 }); } };
  for (const [z0, z1, sd] of [[PLAN.cross.z0, PLAN.court.z0, 3], [PLAN.court.z1, PLAN.cross.z1, 9]]) { for (const s of [1, -1]) low(flat(s * X, 0, 0, 1, -s, 0), z0, z1, sd + s); low(flat(0, z1, 1, 0, 0, -1), -X, X, sd + 30); low(flat(0, z0, 1, 0, 0, 1), -X, X, sd + 40); }
  put(P, M.block, 'innerParapet');

  // ---- stair turrets (towers 2) and stone sentry boxes (front towers, outer back side)
  let Q = new Geo(), slate = new Geo(); const turret = (x, z, r, h, y0, seed, door) => { const map = cyl(x, z, 1, () => r, r), n = Math.round(2 * Math.PI * r / .55), rows = Math.round(h / .42); for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const o = j % 2 * .5, a = (i + o) / n * 2 * Math.PI, c = a + Math.PI / n; if (j < rows - 1 && j * h / rows < 1.95 && Math.abs(Math.atan2(Math.sin(c - door), Math.cos(c - door))) * r < .42) continue; Q.block(map, [a * r + .003, (a + 2 * Math.PI / n) * r - .003, y0 + h * j / rows, y0 + h * (j + 1) / rows - .003, -.24, (rnd() - .5) * .03], { seed: seed + i * .3 + j * 1.7, seg: .5, chips: 1, chipMax: .06 }); }
    for (let i = 0; i < n; i++) Q.block(map, [i / n * 2 * Math.PI * r, (i + 1) / n * 2 * Math.PI * r, y0 + h, y0 + h + .16, -.2, .16], { seed: seed + i, seg: 1, chips: 1, chipMax: .07, r: .04 });
    const RH = r * 1.75; slate.grid(28, 12, (i, j) => { const a = i / 28 * 2 * Math.PI, f = j / 12, rr = (r + .28) * (1 - f) + .02 + .025 * (j % 2); return { p: [x + rr * Math.cos(a), y0 + h + .14 + RH * f + .05 * (1 - f) * (1 - f), z + rr * Math.sin(a)], m: [a * r, f * RH * 1.2, 0, 1] }; }, p => [p[0] - x, .5, p[2] - z]); };
  const slateM = stone('floor', { course: .17, wid: [.17, .25], seed: 9, rough: .55, defs: { SLATE: 1 } }); turret(14.7, -8.9, .74, 2.25, TY, 12, 2.4); put(Q, M.block, 'sentry'); put(slate, slateM, 'sentryRoof'); Q = new Geo(); slate = new Geo();
  for (const s of [1, -1]) { turret(s * 9.3, -30.2, 1.35, 3.0, TY, 5 + s, s > 0 ? Math.PI : 0); turret(s * 9.3, -66.2, 1.35, 3.0, TY, 15 + s, s > 0 ? Math.PI : 0); }
  put(Q, M.block, 'turrets'); put(slate, slateM, 'turretRoofs');
  buildTop(put, M);
  const lowCourt = buildLowCourt(root);
  // light-tight cores buried in the masonry: they only matter for the shadow maps
  const core = new THREE.Group(), cm = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }); core.name = 'core'; const rear = new THREE.Group(); core.add(rear); let to = core; const bx = (x0, x1, y0, y1, z0, z1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), cm); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = true; to.add(m); };
  for (const T of TOWERS) { const m = new THREE.Mesh(new THREE.CylinderGeometry(4.35, 4.35, T.i ? 32.6 : 29.6, 20), cm); m.position.set(T.x, T.i ? 9.4 : 7.9, T.z); m.castShadow = true; (T.i ? rear : core).add(m); }
  bx(4.8, 9, -7, 25.7, -12.8, -4.25); bx(-9, -4.8, -7, 25.7, -7.9, -4.25); bx(-9, -4.8, 3.4, 25.7, -10.9, -7.9); bx(-9, -4.8, -7, 25.7, -12.8, -10.9); bx(-9, 9, 11.0, 25.7, -12.8, -4.25); bx(-9, 9, -7, -.5, -12.8, -4.25);
  to = rear; for (const s of [1, -1]) bx(Math.min(s * 6.7, s * 8.3), Math.max(s * 6.7, s * 8.3), -7, 25.7, -71, -12.8); bx(-6, 6, -7, 25.7, -70.8, -67.2); bx(-6, 6, -7, 25.7, -44.8, -41.2); rear.name = 'coreRear'; root.add(core);
  return { meshes, irons, M, coreRear: rear, lowCourt };
}

// ---- stairhead steps, raised gun platform (left front tower), a few terrace details
function buildTop(put, M) {
  const B = new Geo(), H = ROOF.stairhead, P = ROOF.platform, S = ROOF.platformSteps, rnd = rng(616); const wear = c => (v, Q) => [v[0], v[1] - (v[1] / Q[1] > .5 ? c * Math.exp(-Math.pow((v[0] / Q[0] - .5) * 3.2, 2)) * (.4 + .6 * Math.sin(Math.PI * Math.min(1, v[2] / Q[2] + .25))) : 0), v[2]];
  // steps going down toward +Z
  for (let k = 0; k < 10; k++) { const y = TY - .19 * (k + 1), z = H.z0 + .235 * k; B.block(world, [H.x0 - .1, H.x1 + .1, y - .4, y, z - .02, z + .28], { seed: 40 + k, seg: 2, chips: 3, chipMax: .07, r: .02, ao: Math.max(.25, 1 - k * .1), warp: wear(.03) }); }
  B.block(world, [H.x0 - .12, H.x1 + .12, TY - .7, TY + .006, H.z0 - .34, H.z0 + .03], { seed: 39, seg: 2, chips: 4, chipMax: .07, r: .025 });
  // side walls of the shaft and a worn curb
  for (const s of [0, 1]) for (let r = 0; r < 6; r++) for (let k = 0; k < 4; k++) { const x = s ? H.x1 : H.x0 - .3, z = H.z0 + k * .56 + (r % 2) * .1; B.block(world, [x, x + .3, TY - .38 * (r + 1), TY - .38 * r - .006, z, Math.min(H.z1 + .2, z + .554)], { seed: 70 + r * 7 + k + s * 50, seg: 1, chips: 2, chipMax: .06, ao: Math.max(.2, .9 - r * .15) }); }
  for (const s of [0, 1]) for (let k = 0; k < 3; k++) { const x = s ? H.x1 - .02 : H.x0 - .30; B.block(world, [x, x + .32, TY - .06, TY + .17, H.z0 - .1 + k * .74, H.z0 - .1 + (k + 1) * .74 - .008], { seed: 130 + k + s * 9, seg: 2, chips: 4, chipMax: .10, r: .035 }); }
  // platform : retaining walls in two courses + big slabs
  const box = (x0, x1, z0, z1) => { const h = P.y - .17 - TY; for (let r = 0; r < 3; r++) { const y0 = TY - .02 + h * r / 3, y1 = TY - .02 + h * (r + 1) / 3 + .02 * (r === 2); const side = (map, a, b, sd) => { const n = Math.round((b - a) / .72); let c = a; for (let k = 0; k < n; k++) { const e = k === n - 1 ? b : a + (b - a) * (k + 1 + (rnd() - .5) * .3) / n; B.block(map, [c + .004, e - .004, y0 + .003, y1 - .003, -.35, (rnd() - .5) * .025], { seed: sd + r * 11 + k * .7, seg: 2, chips: 3, chipMax: .08 }); c = e; } }; side(flat(0, z1, 1, 0, 0, 1), x0, x1, 200); side(flat(x0, 0, 0, 1, -1, 0), z0, z1, 230); side(flat(x1, 0, 0, 1, 1, 0), z0, z1, 260); side(flat(0, z0, 1, 0, 0, -1), x0, x1, 290); } };
  box(P.x0, P.x1, P.z0, P.z1); let z = P.z0 - .06; for (let r = 0; r < 3; r++) { const z1 = r === 2 ? P.z1 + .07 : z + .88; let x = P.x0 - .07; let k = 0; while (x < P.x1 + .06) { let w = .8 + rnd() * .5; if (P.x1 + .07 - x - w < .5) w = P.x1 + .07 - x; B.block(world, [x + .005, x + w - .005, P.y - .17, P.y + (rnd() - .5) * .012, z + .005, z1 - .005], { seed: 320 + r * 9 + k, seg: 2, chips: 4, chipMax: .09, r: .025, rough: .008 }); x += w; k++; } z = z1; }
  for (let k = 0; k < 5; k++) { const y = TY + .26 * (k + 1) - .0, z1 = S.z1 - .31 * k; for (let i = 0; i < 2; i++) { const xm = (S.x0 + S.x1) / 2 + (k % 2 ? .25 : -.2), a = i ? xm + .003 : S.x0 + rnd() * .03, b = i ? S.x1 - rnd() * .03 : xm - .003; B.block(world, [a, b, TY - .02, y, P.z1 - .02, z1], { seed: 360 + k * 3 + i, seg: 2, chips: 4, chipMax: .08, r: .022 }); } }
  put(B, M.block, 'topBlocks');
}
// ---- low, hazy version of the inner court used while the camera is in the passage (T5): the low sun must reach the gate
function buildLowCourt(root) {
  const g = new THREE.Group(); g.name = 'lowCourt'; const A = new Geo(), B = new Geo(), R = new Geo(); const wall = (map, a, b, h, seed) => { A.extrude((u, v, w) => map(u, v, w), rect(a, b, 0, h), -.8, 0, { m: (u, v, w, e) => e == null ? [u, v] : e ? [u + w, v] : [u, v + w] }); const n = Math.round((b - a) / 1.1); for (let i = 0; i < n; i++) B.block(map, [a + (b - a) * i / n + .004, a + (b - a) * (i + 1) / n - .004, h, h + .22, -.95, .12], { seed: seed + i, seg: 1, chips: 3, chipMax: .1, r: .04 }); };
  wall(flat(-9.4, 0, 0, 1, 1, 0), -52, -12.9, 4.3, 1); wall(flat(9.4, 0, 0, 1, -1, 0), -52, -12.9, 6.2, 60); wall(flat(0, -52, 1, 0, 0, 1), -9.4, 9.4, 5.2, 120);
  const house = (x0, x1, z0, z1, h, rh) => { const xm = (x0 + x1) / 2; A.extrude((u, v, w) => [u, v, w], [[x0, 0], [x1, 0], [x1, h], [xm, h + rh], [x0, h]], z0, z1, {}); for (const s of [0, 1]) { const xa = s ? x1 + .25 : x0 - .25; R.grid(1, 1, (i, j) => ({ p: [i ? xm : xa, i ? h + rh + .12 : h - .12, j ? z1 + .3 : z0 - .3], m: [j * (z1 - z0), i * 4, 0, 1] }), () => [s ? 1 : -1, 1, 0]); } A.extrude((u, v, w) => [u, v, w], rect(xm + .8, xm + 1.6, h, h + rh + 1.4), z0 + 1, z0 + 2.2, {}); };
  house(1.2, 8.6, -60, -53.5, 5.6, 3.2); house(-6.8, -.6, -63, -54, 4.4, 2.6);
  const add = (geo, mat) => { const m = new THREE.Mesh(geo.build(), mat); m.castShadow = m.receiveShadow = true; g.add(m); }; add(A, stone('wall', { seed: 47, ledge: [5.0, -99], moist: .4 })); add(B, stone('block')); const rm = stone('floor', { course: .2, wid: [.2, .3], seed: 12, rough: .6, defs: { SLATE: 1 } }); rm.side = THREE.DoubleSide; add(R, rm);
  g.visible = false; root.add(g); return g;
}
export { crown, FOOT, C0 };
