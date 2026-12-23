// Chapelle haute : tout est grille parametrique -> chaque surface porte sa carte de lumiere (chart) rectangulaire.
export const M = { WALL: 0, SHAFT: 1, RIB: 2, VAULT: 3, FLOOR: 4, GOLD: 5, IRON: 6, OUT: 7, TRAC: 8, DADO: 9, STEP: 10 };
const V = { add: (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] };
const { sin, cos, PI, sqrt, abs, min, max, atan2, hypot } = Math, UP = [0, 1, 0], ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const DIM = { bay: 6, nb: 4, hw: 5.35, spr: 13.2, crown: 20.3, sill: 3.95, S: 15.2, W: 4.7, aw: 1.7, aS: 15.6, gd: .5, xc: 24 };

export function buildChapel() {
  const P = [], glass = [], windows = [];
  // ---- briques -------------------------------------------------------------------------------
  function grid(nu, nv, pos, mat, o = {}) {
    const p = new Float32Array(nu * nv * 3), n = new Float32Array(nu * nv * 3);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) p.set(pos(i, j), (j * nu + i) * 3);
    const g = (i, j) => { const k = (j * nu + i) * 3; return [p[k], p[k + 1], p[k + 2]]; }, mj = nv >> 1, mi = nu >> 1, um = [0], vm = [0];
    for (let i = 1; i < nu; i++) um.push(um[i - 1] + max(1e-5, V.len(V.sub(g(i, mj), g(i - 1, mj))))); for (let j = 1; j < nv; j++) vm.push(vm[j - 1] + max(1e-5, V.len(V.sub(g(mi, j), g(mi, j - 1)))));
    let flip = 0;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      let N; if (o.norm) N = o.norm(i, j); else {
        const w = o.wrap, i0 = w ? (i ? i - 1 : nu - 2) : max(0, i - 1), i1 = w ? (i < nu - 1 ? i + 1 : 1) : min(nu - 1, i + 1), jj = o.deg && j === nv - 1 ? j - 1 : j; N = V.norm(V.cross(V.sub(g(i1, jj), g(i0, jj)), V.sub(g(i, min(nv - 1, jj + 1)), g(i, max(0, jj - 1)))));
      } n.set(N, (j * nu + i) * 3);
    }
    if (o.face) { const k = (mj * nu + mi) * 3, f = typeof o.face === 'function' ? o.face(g(mi, mj)) : o.face; if (V.dot([n[k], n[k + 1], n[k + 2]], f) < 0) for (let i = 0; i < n.length; i++) n[i] = -n[i]; }
    const [du, dv] = o.ld || [22, 14]; P.push({ nu, nv, p, n, um, vm, mat, lw: max(3, min(700, Math.ceil(um[nu - 1] * du) + 1)), lh: max(2, min(700, Math.ceil(vm[nv - 1] * dv) + 1)), seed: o.seed ?? rnd(), u0: o.u0 || 0, v0: o.v0 || 0, prof: o.prof || 0, row: o.row });
  }
  /** profil 2D -> troncons lisses (coupe aux angles vifs), normales exactes */
  function segs(pts, closed, side) {
    if (closed) { let A = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; A += p[0] * q[1] - q[0] * p[1]; }); side = A > 0 ? 'right' : 'left'; }
    const n = pts.length, D = (i, j) => { const a = pts[(i + n) % n], b = pts[(j + n) % n], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, sharp = i => { if (!closed && (i === 0 || i === n - 1)) return true; const a = D(i - 1, i), b = D(i, i + 1); return a[0] * b[0] + a[1] * b[1] < .80; };
    const c = []; for (let i = 0; i < n; i++) if (sharp(i)) c.push(i); const out = [], nn = d => side === 'left' ? [-d[1], d[0]] : [d[1], -d[0]];
    const mk = (a, b) => { const q = []; for (let i = a; i <= b; i++) { const k = i % n; let d; if (i === a && c.length) d = D(k, k + 1); else if (i === b && c.length) d = D(k - 1, k); else { const e = D(k - 1, k), f = D(k, k + 1); d = [e[0] + f[0], e[1] + f[1]]; const l = hypot(...d) || 1; d = [d[0] / l, d[1] / l]; } q.push({ q: pts[k], n: nn(d) }); } out.push(q); };
    if (!c.length) mk(0, n); else for (let i = 0; i < c.length; i++) { if (!closed && i === c.length - 1) break; const a = c[i]; let b = c[(i + 1) % c.length]; if (b <= a) b += n; mk(a, b); } return out;
  }
  function sweep(pts, path, mat, o = {}) {
    const sd = o.seed ?? rnd(); let u0 = 0; const S = segs(pts, o.closed !== false, o.side);
    S.forEach((s, k) => { grid(s.length, path.length, (i, j) => { const f = path[j], [a, b] = s[i].q; return V.add(V.add(f.p, f.r, a), f.o, b); }, mat, { ...o, seed: sd, u0, prof: (k + .5) / S.length, norm: (i, j) => { const f = path[j], [a, b] = s[i].n; return V.norm(V.add(V.add([0, 0, 0], f.r, a), f.o, b)); } }); for (let i = 1; i < s.length; i++) u0 += hypot(s[i].q[0] - s[i - 1].q[0], s[i].q[1] - s[i - 1].q[1]); });
  }
  const circ = (r, n = 18, cx = 0, cy = 0, a0 = 0, a1 = 2 * PI, full = true) => Array.from({ length: full ? n : n + 1 }, (_, i) => { const t = a0 + (a1 - a0) * i / n; return [cx + r * cos(t), cy + r * sin(t)]; });
  /** repere mural : o origine, t tangente, n vers l'interieur */
  const Fr = (o, t, n) => { const f = (a, y, b = 0) => [o[0] + t[0] * a + n[0] * b, y, o[2] + t[2] * a + n[2] * b]; f.t = t; f.n = n; f.o = o; return f; };
  const vpath = (F, a, y0, y1, b = 0, k = 2) => Array.from({ length: k }, (_, i) => ({ p: F(a, y0 + (y1 - y0) * i / (k - 1), b), r: F.t, o: F.n }));
  const hpath = (F, a0, a1, y, b = 0, k = 2) => Array.from({ length: k }, (_, i) => ({ p: F(a0 + (a1 - a0) * i / (k - 1), y, b), r: UP, o: F.n }));
  const apath = (F, ac, yc, R, t0, t1, b = 0, k = 20) => Array.from({ length: k + 1 }, (_, i) => { const t = t0 + (t1 - t0) * i / k; return { p: F(ac + R * cos(t), yc + R * sin(t), b), r: V.add([F.t[0] * cos(t), 0, F.t[2] * cos(t)], UP, sin(t)), o: F.n }; });
  /** revolution : prof [[r,y],...] de bas en haut */
  function lathe(c, prof, mat, o = {}) { const N = o.n || 20, path = Array.from({ length: N + 1 }, (_, j) => { const t = 2 * PI * j / N; return { p: c, r: [cos(t), 0, sin(t)], o: UP }; }); sweep(prof, path, mat, { closed: false, side: 'right', ld: [26, 20], ...o }); }
  const poly = (c, r, k, y0, y1, mat, rot = 0, o = {}) => { for (let i = 0; i < k; i++) { const a = rot + 2 * PI * (i - .5) / k, b = rot + 2 * PI * (i + .5) / k, m = rot + 2 * PI * i / k, q = [[a, y0], [b, y1]]; grid(2, 2, (u, v) => [c[0] + r * cos(u ? b : a), c[1] + (v ? y1 : y0), c[2] + r * sin(u ? b : a)], mat, { face: [cos(m), 0, sin(m)], ld: [26, 26], ...o }); } 
    for (const [y, f] of [[y1, 1], [y0, -1]]) grid(k + 1, 2, (u, v) => { const a = rot + 2 * PI * (u - .5) / k; return [c[0] + r * v * cos(a), c[1] + y, c[2] + r * v * sin(a)]; }, mat, { face: [0, f, 0], ld: [26, 26], ...o }); };
  /** base attique sur socle octogonal ; rend la hauteur */
  function base(c, r, mat, h = 1) { const s = h; poly(c, r * 1.75, 8, 0, .16 * s, mat, PI / 8); const y = .16 * s, q = [[r * 1.62, y], ...circ(.032 * s, 7, r * 1.42 + .02 * s, y + .032 * s, -PI / 2, PI / 2, false), [r * 1.40, y + .066 * s], [r * 1.24, y + .078 * s], [r * 1.18, y + .096 * s], [r * 1.24, y + .112 * s], ...circ(.018 * s, 6, r * 1.15, y + .132 * s, -PI / 2, PI / 2, false), [r * 1.02, y + .155 * s], [r, y + .17 * s]]; lathe(c, q, mat, { n: 22 }); return y + .165 * s; }
  /** chapiteau a crochets : corbeille + deux rangs de feuilles recourbees */
  function capital(c, r0, r1, h, k, o = {}) {
    const fine = h < .3 && c[1] < 3, nu = k * (fine ? 16 : 10) + 1, nv = fine ? 42 : 24, rot = o.rot || 0, seedc = rnd();
    lathe([c[0], c[1], c[2]], [...circ(h * .045, 7, r0 * 1.02, 0, -PI / 2, PI / 2, false)], M.GOLD, { n: 20 });
    const R = (u, v) => { let r = r0 + (r1 * .86 - r0) * v ** 1.9; let add = 0;
      for (let row = 0; row < 2; row++) { const vb = row ? .06 : .0, vt = row ? .99 : .60, w = (v - vb) / (vt - vb); if (w < 0 || w > 1) continue; let x = ((u * k + (row ? .5 : 0)) % 1 + 1) % 1; x = (x - .5) * 2; const lob = .5 + .5 * cos(w * PI * (row ? 9 : 7)), out = (row ? .78 : .92) * (sin(min(1, w * 1.25 + .18) * PI * .5) - .52 * ss(.55, .95, w)) * (.80 + .20 * lob); const e = abs(x) / out; if (e > 1.12) continue; const bod = (1 - ss(.78, 1.1, e)); const curl = ss(.50, .92, w) * (1 - .55 * ss(.93, 1, w)), rib = .20 * (1 - ss(0, .13, e)) - .10 * (.5 + .5 * cos(e * 9 - w * 9)); const t = bod * h * ((row ? .060 : .080) * (1 + rib * 1.6) + curl * (row ? .27 : .22) * (1 - .35 * e * e)); add = max(add, t); }
      return r + add; };
    grid(nu, nv, (i, j) => { const u = i / (nu - 1), v = j / (nv - 1), w = v + .0, a = rot + 2 * PI * u, r = R(u, w), droop = 0; return [c[0] + r * cos(a), c[1] + h * v - droop, c[2] + r * sin(a)]; }, M.GOLD, { wrap: 1, seed: seedc, face: p => [p[0] - c[0], 0, p[2] - c[2]], ld: [40, 60] });
    if (o.nu) return h; const y = h, a = r1 * 1.02; poly([c[0], c[1] + y, c[2]], a * (fine ? 1.16 : 1.04), 8, 0, h * .10, M.TRAC, PI / 8 + rot); poly([c[0], c[1] + y + h * .10, c[2]], a * (fine ? 1.36 : 1.18), 8, 0, h * .15, M.TRAC, PI / 8 + rot); return y + h * .25;
  }
  // ---- profils -------------------------------------------------------------------------------
  const mull = (w, f, bk, r) => { const R = [[w / 2, -.03], [w / 2, .035]], nk = r * .62, y1 = f - 2 * r; for (let i = 1; i <= 6; i++) { const t = i / 6 * PI / 2; R.push([w / 2 - (w / 2 - nk - .008) * sin(t), .035 + (y1 - .035) * (1 - cos(t))]); } R.push([nk, y1 + .004]); const head = circ(r, 12, 0, f - r, -PI * .29, PI * 1.29, false); const L = R.slice().reverse().map(([a, b]) => [-a, b]); return [...R, ...head, ...L, [-w * .22, -bk], [w * .22, -bk]]; };
  const ribP = [[.135, -.03], [.135, .05], [.12, .06], ...circ(.036, 7, .092, .10, -.9, 2.3, false), [.06, .135], [.052, .165], ...circ(.058, 12, 0, .225, -.75, PI + .75, false), [-.052, .165], [-.06, .135], ...circ(.036, 7, -.092, .10, PI - 2.3, PI + .9, false), [-.12, .06], [-.135, .05], [-.135, -.03]];
  const ribT = ribP.map(([a, b]) => [a * 1.3, b * 1.22]);
  const jamb = [[0, 0], [0, .07], [.02, .09], ...circ(.034, 8, .040, .135, PI * 1.35, PI * .35, false), [.062, .185], [.074, .235], [.098, .26], ...circ(.042, 9, .118, .318, PI * 1.35, PI * .30, false), [.150, .375], [.172, .41], [.185, .44], [.185, .47], [.205, .50], [.22, .50]];
  // ---- fenetre -------------------------------------------------------------------------------
  function foils(F, ac, yc, R, n, rot) {
    const f = n === 6 ? .42 * R : .45 * R, d = R - f, s = d * sin(PI / n), rho = d * cos(PI / n) + sqrt(f * f - s * s), cp = mull(.05, .10, .06, .016), ang = atan2(rho * sin(PI / n), rho * cos(PI / n) - d);
    for (let i = 0; i < n; i++) { const t = rot + 2 * PI * i / n, cx = ac + d * cos(t), cy = yc + d * sin(t); sweep(cp, apath(F, cx, cy, f, t - ang, t + ang, 0, 16), M.TRAC, { ld: [30, 16] });
      const N = 17; grid(N, 2, (u, v) => { const q = t - ang + 2 * ang * u / (N - 1), x = cx + f * cos(q), y = cy + f * sin(q); if (!v) return F(x, y, .045); const a = t - PI / n + 2 * PI / n * u / (N - 1); return F(ac + (R + .02) * cos(a), yc + (R + .02) * sin(a), .045); }, M.TRAC, { face: F.n, ld: [16, 16] }); }
  }
  function pointed(F, ac, S, W, prof, mat, o = {}) { const k = o.k || 18; sweep(prof, apath(F, ac - W / 2, S, W, 0, PI / 3, 0, k), mat, { ld: [26, 12], ...o }); sweep(prof, apath(F, ac + W / 2, S, W, PI, 2 * PI / 3, 0, k), mat, { ld: [26, 12], ...o }); }
  function windowBay(D, hc, W, S, sill, nl, layers, dw) {
    const F = Fr(D(0, 0, -DIM.gd), D.t, D.n), sp = W / nl, big = nl === 4, minor = mull(.115, .17, .11, .024), major = mull(.17, .25, .15, .036);
    // ebrasement continu + voussure
    const k = 20; sweep(jamb, vpath(F, W / 2, sill - .1, S), M.TRAC, { closed: false, side: 'left', ld: [22, 12] }); sweep(jamb, vpath(F, -W / 2, sill - .1, S).map(f => ({ ...f, r: [-F.t[0], 0, -F.t[2]] })), M.TRAC, { closed: false, side: 'left', ld: [22, 12] });
    sweep(jamb, apath(F, -W / 2, S, W, 0, PI / 3, 0, k), M.TRAC, { closed: false, side: 'left', ld: [22, 12] }); sweep(jamb, apath(F, W / 2, S, W, PI, 2 * PI / 3, 0, k), M.TRAC, { closed: false, side: 'left', ld: [22, 12] });
    for (let i = 1; i < nl; i++) { const a = -W / 2 + i * sp, mj = big && i === 2; sweep(mj ? major : minor, vpath(F, a, sill - .1, S), M.TRAC, { ld: [22, 12] }); }
    for (let i = 0; i < nl; i++) pointed(F, -W / 2 + (i + .5) * sp, S, sp, minor, M.TRAC, { k: 12 });
    if (big) { pointed(F, -W / 4, S, W / 2, major, M.TRAC); pointed(F, W / 4, S, W / 2, major, M.TRAC); }
    const c2 = (ac, w, pr) => { const r = w / 4, y = S + w * .5592; sweep(pr, apath(F, ac, y, r, 0, 2 * PI, 0, 40), M.TRAC, { ld: [26, 12] }); foils(F, ac, y, r - .03, w > 3 ? 6 : 4, w > 3 ? PI / 2 : 0); };
    if (big) { c2(0, W, major); c2(-W / 4, W / 2, minor); c2(W / 4, W / 2, minor); } else c2(0, W, minor);
    // ferronnerie
    const bar = [[.017, -.012], [.017, .012], [-.017, .012], [-.017, -.012]], n = Math.round((S - sill) / .62); for (let i = 0; i <= n; i++) sweep(bar, hpath(F, -W / 2, W / 2, sill + (S - sill) * i / n, .035), M.IRON, { ld: [20, 4] });
    for (let l = 0; l < nl; l++) for (const q of [-.25, .25]) sweep(circ(.0055, 5, 0, .055), vpath(F, -W / 2 + (l + .5 + q) * sp, sill, S), M.IRON, { ld: [20, 3] });
    // verre
    const tw = big ? 1.13 : .85, w = { o: F.o, t: F.t, n: F.n, W, S, sill, nl, tw, layers, id: windows.length }; windows.push(w);
    const push = (pts, idx) => glass.push({ pts, idx, w: w.id });
    for (let l = 0; l < nl; l++) { const ac = -W / 2 + (l + .5) * sp, h = tw * 6.0, q = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([x, y]) => { const a = ac + x * sp / 2, yy = y ? S : sill - .1; return { p: F(a, yy), uv: [(a - ac) / tw + .5, (yy - sill) / h + (l * .37 + w.id * .21) % 1], layer: layers[l] }; }); push(q, [0, 1, 2, 0, 2, 3]); }
    const hd = [{ a: 0, y: S }]; for (let i = 0; i <= 14; i++) { const t = PI / 3 * i / 14; hd.push({ a: -W / 2 + W * cos(t), y: S + W * sin(t) }); } for (let i = 13; i >= 0; i--) { const t = PI / 3 * i / 14; hd.push({ a: W / 2 - W * cos(t), y: S + W * sin(t) }); }
    const m = big ? a => a / 4.7 + .5 : a => (a * 2.35 / W - 1.175) / 4.7 + .5, my = big ? 1 : 2.35 / W, idx = []; for (let i = 1; i < hd.length - 1; i++) idx.push(0, i, i + 1); push(hd.map(({ a, y }) => ({ p: F(a, y), uv: [m(a), (y - S) * my * 435.74 / 1840], layer: 8 })), idx);
    // glacis, trumeaux plats, enveloppe opaque exterieure
    grid(2, 4, (i, j) => D((i ? 1 : -1) * W / 2, 3.66 + (sill - .02 - 3.66) * j / 3, .34 - (.34 + DIM.gd) * j / 3), M.WALL, { face: [0, 1, 0], ld: [16, 20] });
    for (const s of [-1, 1]) { grid(3, 4, (i, j) => D(s * (dw - .1 + (hc - dw + .1) * i / 2), 3.75 * j / 3, 0), M.WALL, { face: D.n, ld: [20, 16] }); grid(3, 6, (i, j) => D(s * (W / 2 + .215 + (hc - W / 2 - .215) * i / 2), 3.6 + (S + .2 - 3.6) * j / 5, 0), M.WALL, { face: D.n, ld: [16, 12] }); grid(2, 2, (i, j) => D(s * W / 2 + s * .2 * i, 3.6 + (sill + .1 - 3.6) * j, 0), M.WALL, { face: D.n }); }
    const out = [[-W / 2 - .03, sill - .12]]; for (let i = 0; i <= 12; i++) { const t = PI / 3 * i / 12; out.push([W / 2 - (W + .03) * cos(t), S + (W + .03) * sin(t)]); } for (let i = 11; i >= 0; i--) { const t = PI / 3 * i / 12; out.push([-W / 2 + (W + .03) * cos(t), S + (W + .03) * sin(t)]); } out.push([W / 2 + .03, sill - .12]);
    const H = hc + .35; grid(out.length, 2, (i, v) => { const [a, y] = out[i]; if (!v) return F(a, y, -.02); const e = i / (out.length - 1); return e < .06 ? F(-H, y, -.02) : e > .94 ? F(H, y, -.02) : i <= 2 ? F(-H, 21.2, -.02) : i >= out.length - 3 ? F(H, 21.2, -.02) : F(a, 21.2, -.02); }, M.OUT, { face: D.n, ld: [1, 1] }); grid(2, 2, (i, j) => F(i ? H : -H, j ? sill - .1 : 0, -.02), M.OUT, { face: D.n, ld: [1, 1] });
  }
  function ogive(F, ac, S, a, h, prof, mat, o = {}) { const R = (a * a + h * h) / (2 * a), e = Math.asin(min(1, h / R)), c = R - a, k = o.k || 16; sweep(prof, apath(F, ac - c, S, R, 0, e, o.b || 0, k), mat, o); sweep(prof, apath(F, ac + c, S, R, PI, PI - e, o.b || 0, k), mat, o); }
  /** plaque ajouree d'une ogive, bornee par top(a) */
  function plate(F, ac, S, a, h, hw, top, b, mat, sgn) { const R = (a * a + h * h) / (2 * a), c = R - a, N = 40, pt = []; for (let i = 0; i <= N; i++) { const s = i / N * 2 - 1, th = Math.asin(min(1, h / R)) * (1 - abs(s)); pt.push([-Math.sign(s) * (R * cos(th) - c) || 0, R * sin(th), -s * hw]); } grid(N + 1, 2, (i, v) => { const [x, y, X] = pt[i]; return v ? F(ac + X, max(S, top(X)), b) : F(ac + x, S + y, b); }, mat, { face: V.add([0, 0, 0], F.n, sgn), ld: [24, 24] }); for (const q of [-1, 1]) grid(2, 2, (u, v) => F(ac + q * (u ? hw : a), v ? top(hw) : S, b), mat, { face: V.add([0, 0, 0], F.n, sgn), ld: [24, 24] }); }
  function tribune(x) {
    const D = Fr([x, 0, 0], [0, 0, 1], [-1, 0, 0]), E = Fr([x + 2.1, 0, 0], [0, 0, 1], [-1, 0, 0]), S = 1.85, Y = 3.0, bays = [[-2.35, .46], [-1.36, .46], [0, .80], [1.36, .46], [2.35, .46]], cols = [-2.86, -1.86, -.87, .87, 1.86, 2.86];
    const pr = [[0, -.08], [0, -.03], ...circ(.028, 8, .018, 0, -PI / 2, -PI * 1.5, false).reverse().map(([a, b]) => [a - .036, b]), [0, .03], [0, .08], [.07, .10], [.07, -.10]];
    for (const F of [D, E]) { for (const [c, a] of bays) { const h = a > .6 ? 1.0 : .82, hw = a > .6 ? .87 : .5; for (const g of [1, -1]) plate(F, c, S, a, h, hw, () => Y, g * .075, M.DADO, g); ogive(F, c, S, a + .0, h, [[-.012, -.09], [-.035, 0], [-.012, .09], [.03, .11], [.045, .08], [.045, -.08], [.03, -.11]], M.GOLD, { ld: [30, 20] }); if (a > .6) ogive(F, c, S, a * .80, h * .86, circ(.018, 6, 0, .04), M.GOLD, { ld: [30, 20] }); }
      for (const c of cols) { const p = F(c, .12, 0), h = base(p, .055, M.TRAC, .8); sweep(circ(.055, 14), vpath(F, c, .12 + h, S - .26), M.SHAFT, { ld: [30, 20] }); capital(F(c, S - .26, 0), .055, .105, .20, 5); }
      sweep([[0, .09], [.05, .10], [.07, .15], [.13, .17], [.17, .21], [.20, .21], [.20, -.21], [.17, -.21], [.05, -.10], [0, -.09]], hpath(F, -3.0, 3.0, Y, 0, 3), M.GOLD, { ld: [24, 14] }); }
    grid(2, 2, (i, j) => [x + i * 2.1, Y + .2, (j - .5) * 6], M.STEP, { face: UP, ld: [16, 16] }); grid(2, 2, (i, j) => [x + i * 2.1, Y + .01, (j - .5) * 6], M.RIB, { face: [0, -1, 0], ld: [16, 16] });
    for (const [x0, x1, y] of [[-.5, 2.6, .06], [-.22, 2.4, .12]]) { const z = y < .1 ? 3.35 : 3.1; grid(2, 2, (i, j) => [x + (i ? x1 : x0), y, (j - .5) * 2 * z], M.STEP, { face: UP, ld: [16, 16] }); grid(2, 2, (i, j) => [x + x0, y - .061 + .061 * j, (i - .5) * 2 * z], M.STEP, { face: [-1, 0, 0] }); for (const q of [-1, 1]) grid(2, 2, (i, j) => [x + (i ? x1 : x0), y - .061 + .061 * j, q * z], M.STEP, { face: [0, 0, q] }); }
    // balustrade ajouree
    for (let i = 0; i < 20; i++) { const a = -2.85 + 5.7 * (i + .5) / 20; if (abs(a) < 1.0) continue; ogive(D, a, Y + .48, .125, .17, circ(.014, 6), M.GOLD, { ld: [30, 20], k: 6 }); sweep(circ(.013, 6), vpath(D, a - .1425, Y + .2, Y + .5), M.GOLD, { ld: [30, 16] }); } for (const q of [-1, 1]) sweep([[0, -.05], [0, .05], [.05, .06], [.07, .03], [.07, -.03], [.05, -.06]], hpath(D, q > 0 ? .95 : -2.95, q > 0 ? 2.95 : -.95, Y + .66, 0, 2), M.GOLD);
    // ciborium
    const cx = x + 1.05, a = .86, y0 = Y + .2, S2 = y0 + 1.75, G = S2 + 1.75; for (const p of [-1, 1]) for (const q of [-1, 1]) { const c = [cx + p * a, y0, q * a], h = base(c, .05, M.GOLD, .7); sweep(circ(.05, 14), [0, 1].map(j => ({ p: [c[0], y0 + (j ? 1.52 : h), c[2]], r: [1, 0, 0], o: [0, 0, -1] })), M.SHAFT, { ld: [30, 20] }); capital([c[0], S2 - .23, c[2]], .05, .095, .18, 5);
      poly([c[0], S2, c[2]], .105, 4, 0, .95, M.GOLD, 0); lathe([c[0], S2 + .95, c[2]], [[.14, 0], [.14, .03], [.095, .05], [.012, .85], [.045, .88], [.05, .92], [.01, .97], [0.001, 1.0]], M.GOLD, { n: 8 }); }
    for (const [t, n] of [[[0, 0, 1], [-1, 0, 0]], [[0, 0, 1], [1, 0, 0]], [[1, 0, 0], [0, 0, 1]], [[1, 0, 0], [0, 0, -1]]]) { const F = Fr([cx + n[0] * a, 0, n[2] * a], t, n), gb = X => S2 + 1.62 * (1 - abs(X) / a) + .04; for (const g of [1, -1]) plate(F, 0, S2, .74, 1.02, a - .02, gb, g * .03, M.TRAC, g); ogive(F, 0, S2, .74, 1.02, [[-.01, -.05], [-.03, 0], [-.01, .05], [.03, .06], [.045, 0], [.03, -.06]], M.GOLD, { ld: [30, 20] }); const n3 = 7; for (let i = 0; i < n3; i++) { const q = i / (n3 - 1) * PI, u = .60; if (i % 2) sweep(circ(.016, 6), apath(F, .74 * .62 * cos(q), S2 + .10 + .62 * sin(q), .17, q - 1.9, q + 1.9, 0, 10), M.GOLD, { ld: [30, 16] }); }
      for (const q of [-1, 1]) { const A = F(q * (a + .02), S2 + .02, 0), B = F(0, G, 0), d = V.norm(V.sub(B, A)), rr = V.norm(V.cross(d, F.n)); sweep([[-.03, -.05], [-.03, .05], [.0, .07], [.04, .045], [.04, -.045], [.0, -.07]], [{ p: A, r: rr, o: F.n }, { p: B, r: rr, o: F.n }], M.GOLD); for (let i = 1; i < 8; i++) { const p = V.mix(A, B, i / 8), o2 = V.add(p, V.mul ? rr : rr, rr[1] > 0 ? .07 : -.07); lathe([o2[0], o2[1] - .03, o2[2]], [[.012, 0], [.045, .03], [.05, .06], [.03, .085], [.004, .10]], M.GOLD, { n: 8 }); } }
      lathe(F(0, G - .02, 0), [[.03, 0], [.03, .10], [.085, .13], [.09, .17], [.04, .20], [.03, .26], [.055, .30], [.002, .38]], M.GOLD, { n: 10 }); }
    poly([cx, G - .75, 0], .50, 8, 0, .75, M.GOLD, PI / 8); lathe([cx, G, 0], [[.62, -.02], [.62, .05], [.52, .10], [.40, .5], [.30, 1.1], [.20, 1.9], [.10, 2.75], [.05, 3.15], [.12, 3.2], [.13, 3.28], [.05, 3.34], [.035, 3.5], [.10, 3.56], [.002, 3.75]], M.GOLD, { n: 8 }); for (let k = 0; k < 8; k++) for (let i = 0; i < 9; i++) { const v = i / 9, R = .46 * (1 - v) + .10 * v, t = PI / 8 + k * PI / 4; lathe([cx + (R + .03) * cos(t), G + .25 + v * 2.6, (R + .03) * sin(t)], [[.008, 0], [.035, .03], [.038, .055], [.02, .075], [.003, .09]], M.GOLD, { n: 6 }); }
  }
  // ---- arcature basse ------------------------------------------------------------------------
  function dado(D, hw, n) {
    const pw = 2 * hw / n, op = pw / 2 - .115, ys = 2.06, fb = .27, y2 = 3.06, sc = op / .5;
    grid(2, 2, (i, j) => D(i ? hw : -hw, .46 + (y2 + .1 - .46) * j, 0), M.DADO, { face: D.n, ld: [24, 24] });
    // banc
    const bk = 24; sweep([[-.46, .56], [-.46, .60], [-.40, .60], [-.38, .565], [-.075, .565], [-.06, .60], [-.03, .615], [0, .60], [0, .0]], hpath(D, -hw - .06, hw + .06, .46, 0, 3), M.STEP, { closed: false, side: 'left', ld: [24, 16] });
    for (const q of [-1, 1]) { grid(2, 2, (u, v) => D(q * hw, .46 + (3.68 - .46) * v, u ? fb + .02 : 0), M.DADO, { face: V.add([0, 0, 0], D.t, q), ld: [24, 24] }); grid(2, 2, (u, v) => D(q * (hw + .06), .46 * v, u ? .6 : 0), M.STEP, { face: V.add([0, 0, 0], D.t, q), ld: [24, 24] }); }
    const C = [[-.22 * sc, .10, .28 * sc], [.22 * sc, .10, .28 * sc], [0, .44, .285 * sc]], oy = .30, ex = t => { let b = 0, k = 0; C.forEach(([x, y, r], i) => { const dx = cos(t), dy = sin(t), mx = -x, my = oy - y, B = mx * dx + my * dy, q = B * B - (mx * mx + my * my - r * r); if (q >= 0) { const e = -B + sqrt(q); if (e > b) { b = e; k = i; } } }); return [b, k]; };
    const t0 = atan2(-oy + .02, op), X = (ac, t, r) => [ac + r * cos(t), ys + oy + r * sin(t)];
    const arm = [[0, .0], [0, .10], ...circ(.020, 6, .012, .13, PI * 1.4, PI * .5, false), [.026, .165], ...circ(.030, 8, .038, .215, PI * 1.35, PI * .35, false), [.074, .25], [.080, fb]];
    const drip = [[-.03, fb - .01], [-.025, fb + .02], ...circ(.018, 6, 0, fb + .034, PI * 1.1, -PI * .1, false), [.028, fb + .016], [.034, fb - .01]].reverse();
    for (let i = 0; i < n; i++) {
      const ac = -hw + (i + .5) * pw, ts = []; for (let q = 0; q <= 60; q++) ts.push(t0 + (PI - 2 * t0) * q / 60); const pc = atan2(y2 - ys - oy, pw / 2); ts.push(pc, PI - pc); ts.sort((a, b) => a - b);
      grid(ts.length, 2, (u, v) => { const t = ts[u], [r] = ex(t); if (!v) { const [a, y] = X(ac, t, r + .045); return D(a, max(y, ys), fb); } const s = min(pw / 2 / max(1e-6, abs(cos(t))), sin(t) > 0 ? (y2 - ys - oy) / sin(t) : 1e9); let [a, y] = X(ac, t, s); return D(a, max(y, ys), fb); }, M.DADO, { face: D.n, ld: [26, 26] });
      const path = []; let last = -1, cur; const N = 120; for (let q = 0; q <= N; q++) { const t = t0 + (PI - 2 * t0) * q / N, [r, k] = ex(t); if (k !== last) { cur = []; path.push(cur); last = k; } const c = C[k], [a, y] = X(ac, t, r), na = (a - ac - c[0]) / c[2], ny = (y - ys - c[1]) / c[2]; cur.push({ p: D(a, y, 0), r: V.add([D.t[0] * na, 0, D.t[2] * na], UP, ny), o: D.n }); }
      for (const q of path) if (q.length > 1) sweep(arm, q.filter((_, i) => i % 3 === 0 || i === q.length - 1), M.TRAC, { closed: false, side: 'left', ld: [40, 26] });
      ogive(D, ac, ys + .02, .565 * sc, .945, drip, M.TRAC, { closed: false, side: 'right', ld: [40, 26] });
    }
    for (let i = 0; i <= n; i++) {
      const a = -hw + i * pw, c = D(a, .46, fb), r = .046, h = base(c, r, M.TRAC, .62), top = ys - .24; sweep(circ(r, 16), [{ p: D(a, .46 + h, fb), r: D.t, o: D.n }, { p: D(a, top, fb), r: D.t, o: D.n }], M.SHAFT, { ld: [40, 22] }); capital(D(a, top, fb), r, .098, .19, 6, { rot: rnd() * 6, nu: 1 });
      // tailloir mouluré : porte toute la retombée, de la colonnette au mur
      { const L = [[-.052, .104, .086], [-.030, .104, .086], [-.022, .112, .094], [-.012, .130, .112], [.018, .130, .112], [.024, .124, .106]];
        for (let k = 0; k < L.length - 1; k++) { const [y0, w0, d0] = L[k], [y1, w1, d1] = L[k + 1];
          grid(2, 2, (u, v) => D(a + (u ? 1 : -1) * (v ? w1 : w0), ys + (v ? y1 : y0), fb + (v ? d1 : d0)), M.TRAC, { face: D.n, ld: [40, 40] });
          for (const q of [-1, 1]) grid(2, 2, (u, v) => D(a + q * (v ? w1 : w0), ys + (v ? y1 : y0), u ? fb + (v ? d1 : d0) : 0), M.TRAC, { face: V.add([0, 0, 0], D.t, q), ld: [40, 40] }); }
        for (const [y, w, d, f] of [[L[0][0], L[0][1], L[0][2], -1], [.024, .124, .106, 1]]) grid(2, 2, (u, v) => D(a + (u ? w : -w), ys + y, v ? fb + d : 0), M.TRAC, { face: [0, f, 0], ld: [40, 40] }); }
      grid(2, 2, (u, v) => D(a + (u ? .115 : -.115), ys + (v ? .02 : -.004), fb), M.DADO, { face: D.n }); grid(2, 2, (u, v) => D(a + (u ? .115 : -.115), ys, v ? fb : 0), M.DADO, { face: [0, -1, 0] });
      if (i > 0 && i < n) { const q = D(a, y2 - .25, fb), nr = 40; sweep(circ(.018, 8), Array.from({ length: nr + 1 }, (_, j) => { const t = 2 * PI * j / nr, R = .098 + .02 * abs(cos(2 * t)) ** .6; return { p: D(a + R * cos(t), y2 - .25 + R * sin(t), fb + .004), r: V.add([D.t[0] * cos(t), 0, D.t[2] * cos(t)], UP, sin(t)), o: D.n }; }), M.GOLD, { ld: [50, 30] });
        grid(41, 12, (u, v) => { const t = 2 * PI * u / 40, R = .098 * (1 - v / 11) + 1e-3, e = R / .098; return D(a + R * cos(t), y2 - .25 + R * sin(t), fb + .006 + .034 * max(0, cos(t * 4)) ** .7 * sin(e * PI) * (e > .2 ? 1 : 0) + (e < .3 ? .03 * sqrt(1 - (e / .3) ** 2) : 0)); }, M.GOLD, { face: D.n, wrap: 1, ld: [60, 60] }); }
    }
    // frise feuillagee + corniche
    const nf = Math.round(2 * hw / .17), nu = nf * 10 + 1; grid(nu, 22, (i, j) => { const u = i / 10, v = j / 21, x = ((u % 1) - .5) * 2, y = v, lob = .80 + .20 * cos(y * PI * 6), w = .92 * sin(min(1, y * 1.2 + .15) * PI * .5) * lob * (1 - .6 * ss(.7, 1, y)), e = abs(x) / w, b = e < 1.1 ? (1 - ss(.75, 1.08, e)) * (.020 + .038 * ss(.4, .85, y) * (1 - .6 * ss(.88, 1, y)) + .012 * (1 - ss(0, .14, e))) : 0; return D(-hw + 2 * hw * i / (nu - 1), y2 + .035 + .205 * v, fb - .02 + .045 * v * v + b); }, M.GOLD, { face: D.n, ld: [22, 60] });
    sweep([[-.02, fb - .02], ...circ(.018, 6, .012, fb + .0, -PI * .5 + PI * .0, PI * .5, false).map(([a, b]) => [a, b]), [.036, fb - .02]].map(([a, b]) => [a, b]), hpath(D, -hw - .02, hw + .02, y2, 0, 3), M.TRAC, { closed: false, side: 'left', ld: [30, 16] });
    sweep([[0, .22], [.0, .30], [.03, .325], [.07, .335], ...circ(.034, 8, .112, .345, -PI * .0 + PI * .5 - PI * .5 + 2.4, .2, false).map(([a, b]) => [a, b]), [.16, .385], [.20, .40], [.24, .40], [.355, .30], [.37, .0]], hpath(D, -hw - .1, hw + .1, y2 + .24, 0, 3), M.TRAC, { closed: false, side: 'left', ld: [30, 16] });
  }
  // ---- piles ---------------------------------------------------------------------------------
  function pier(D, sc, small) {
    const T = DIM.spr, shaft = (a, b, r, y1, kcap, ch) => { const c = D(a, 0, b), h = base(c, r, M.TRAC, small ? .8 : 1.15), y = y1 - ch * 1.25; const cuts = [h]; for (let q = h + 1.6 + rnd() * .5; q < y - 1; q += 2.3) cuts.push(q); cuts.push(y);
      sweep(circ(r, 20), [{ p: D(a, h, b), r: D.t, o: D.n }, { p: D(a, y, b), r: D.t, o: D.n }], M.SHAFT, { ld: [30, 14] }); for (let i = 1; i < cuts.length - 1; i += 2) lathe([c[0], cuts[i], c[2]], [[r, -.05], ...circ(.020, 6, r + .004, -.02, -PI / 2, PI / 2, false), ...circ(.013, 5, r + .002, .02, -PI / 2, PI / 2, false), [r, .045]], M.TRAC, { n: 20 }); capital([c[0], y, c[2]], r, r * 1.75 + .02, ch, kcap, { rot: atan2(D.n[2], D.n[0]) }); };
    if (!small) { shaft(0, .27, .14, T, 8, .46); for (const s of [-1, 1]) { shaft(s * .215, .15, .085, T, 6, .40); shaft(s * .355, .052, .050, DIM.S, 5, .28); }
      for (const s of [-1, 1]) sweep([[.47, 0], [.40, 0], [.385, .02], [.30, .06], [.28, .09], [.14, .13], [.12, .18], [0, .20]], vpath(D, 0, 0, T + .3).map(f => ({ ...f, r: [f.r[0] * s, 0, f.r[2] * s] })), M.WALL, { closed: false, side: 'right', ld: [18, 12] }); }
    else { shaft(0, .20, .105, T, 7, .36); for (const s of [-1, 1]) { shaft(s * .165, .085, .052, T, 5, .28); sweep([[.30, -.12], [.22, .0], [.12, .06], [.08, .11], [0, .12]], vpath(D, 0, 0, T + .3).map(f => ({ ...f, r: [f.r[0] * s, 0, f.r[2] * s] })), M.WALL, { closed: false, side: 'right', ld: [18, 12] }); } }
  }
  // ---- voutes --------------------------------------------------------------------------------
  /** demi-arc brise du point a (naissance) au point c (clef) : rend f(t) et le repere */
  function halfArc(a, c) { const h = [c[0] - a[0], 0, c[2] - a[2]], L = V.len(h), d = V.norm(h), H = c[1] - a[1], R = (L * L + H * H) / (2 * L), te = Math.asin(min(1, H / R)) * (L > R ? 1 : 1), T = L > R ? PI - te : te; const f = t => { const q = T * t; return [a[0] + d[0] * R * (1 - cos(q)), a[1] + R * sin(q), a[2] + d[2] * R * (1 - cos(q))]; }; f.fr = t => { const q = T * t; return { p: f(t), r: V.cross(d, UP), o: V.norm([d[0] * cos(q), -sin(q), d[2] * cos(q)]) }; }; return f; }
  const rib = (f, prof, k = 26) => sweep(prof, Array.from({ length: k + 1 }, (_, i) => f.fr(i / k)), M.RIB, { closed: false, side: 'right', ld: [30, 12] });
  function web(A, B, B2) { const nu = 9, nv = 41; grid(nu, nv, (i, j) => { const s = i / (nu - 1), t = j / (nv - 1), ta = t < .5 ? t * 1.24 : .62 + (t - .5) * .76, a = A(ta), b = t < .5 ? B(t * 2) : B2(t * 2 - 1), p = V.mix(a, b, s); p[1] += .16 * sin(PI * s) * sin(PI * min(1, t * 1.02)) * min(1, V.len(V.sub(a, b)) / 2); return p; }, M.VAULT, { deg: 1, row: 1, face: [0, -1, 0], ld: [14, 12] }); }
  function boss(c, r) { grid(65, 16, (u, v) => { const t = 2 * PI * u / 64, e = 1 - v / 15, R = r * e + 1e-3, l = max(0, cos(t * 4)) ** .6, m = max(0, cos(t * 4 + PI)) ** .6; return [c[0] + R * cos(t), c[1] - .30 - .10 * sqrt(max(0, 1 - e * e)) - .09 * l * sin(min(1, e * 1.1) * PI) - .05 * m * (e > .5 ? sin((e - .5) * 2 * PI) : 0), c[2] + R * sin(t)]; }, M.GOLD, { wrap: 1, face: [0, -1, 0], ld: [40, 40] }); lathe([c[0], c[1] - .34, c[2]], [[r * .98, .0], ...circ(.03, 6, r, .03, -PI / 2, PI / 2, false), [r, .3]], M.GOLD, { n: 28 }); }
  // ==== assemblage =============================================================================
  const { bay, nb, hw, spr, crown, S, W, aw, aS, xc, sill } = DIM; let L = 0;
  const wallArc = (D, w, s, sg) => { const R = w + .22; return t => { const st = (s - spr), al = R * Math.acos((w / 2) / R), q = t * (st + al); if (q < st) return D(sg * (w / 2 + .22), spr + q, 0); const th = (q - st) / R; return D(sg * (-w / 2 + R * cos(th)), s + R * sin(th), 0); }; };
  const ridge = (a, c, sag = .12) => t => { const p = V.mix(a, c, t); p[1] += sag * sin(PI * t); return p; };
  const side = z => { const s = Math.sign(z); return x => Fr([x, 0, z], [s, 0, 0], [0, 0, -s]); };
  for (const sg of [-1, 1]) { const at = side(sg * hw);
    for (let i = 0; i <= nb; i++) pier(at(i * bay), 1, false);
    for (let i = 0; i < nb; i++) { const D = at((i + .5) * bay), l = [0, 1, 2, 3].map(q => (q * 3 + i * 2 + (sg > 0 ? 1 : 0) + (q > 1 ? 1 : 0)) % 8); windowBay(D, bay / 2, W, S, sill, 4, l, 2.44); dado(D, 2.44, 4); }
    for (let i = 0; i <= nb; i++) { const s = 24 + i * bay; grid(2, 2, (u, v) => [i * bay - .45, v * 18.5, sg * (hw + .5 + u * 2)], M.OUT, { face: [-1, 0, 0], ld: [1, 1] }); grid(2, 2, (u, v) => [i * bay + .45, v * 18.5, sg * (hw + .5 + u * 2)], M.OUT, { face: [1, 0, 0], ld: [1, 1] }); } }
  for (let i = 0; i < nb; i++) { const x0 = i * bay, xm = x0 + bay / 2, C = [xm, crown, 0]; boss(C, .34);
    for (const sg of [-1, 1]) for (const e of [-1, 1]) { const xp = xm + e * bay / 2, d = halfArc([xp - e * .20, spr, sg * (hw - .03)], C); rib(d, ribP); const tr = halfArc([xp, spr, sg * (hw - .12)], [xp, crown, 0]); web(d, tr, ridge([xp, crown, 0], C, .10)); const D = side(sg * hw)(xm), wa = wallArc(D, W, S, sg * e); web(d, wa, ridge(wa(1), C, .22)); } }
  for (let i = 0; i <= nb; i++) for (const sg of [-1, 1]) rib(halfArc([i * bay, spr, sg * (hw - .12)], [i * bay, crown, 0]), ribT);
  // abside a sept pans
  const vx = k => { const t = -PI / 2 + PI * k / 7; return [xc + hw * cos(t), 0, hw * sin(t)]; }, K = [xc, crown, 0]; boss([xc + .0, crown, 0], .42);
  for (let k = 0; k < 7; k++) { const a = vx(k), b = vx(k + 1), m = V.mix(a, b, .5), t = V.norm(V.sub(b, a)), n = V.norm([xc - m[0], 0, -m[2]]), D = Fr(m, t, n), hc = V.len(V.sub(b, a)) / 2; windowBay(D, hc, aw, aS, sill, 2, [(k * 3) % 8, (k * 3 + 5) % 8], hc - .17); dado(D, hc - .17, 2);
    for (const e of [-1, 1]) { const p = e < 0 ? a : b, r = V.norm([xc - p[0], 0, -p[2]]), A = halfArc([p[0] + r[0] * .08, spr, p[2] + r[2] * .08], K), wa = wallArc(D, aw, aS, e); web(A, wa, ridge(wa(1), K, .45)); } }
  for (let k = 1; k < 7; k++) { const p = vx(k), r = V.norm([xc - p[0], 0, -p[2]]), D = Fr(p, [-r[2], 0, r[0]], r); pier(D, 1, true); rib(halfArc([p[0] + r[0] * .06, spr, p[2] + r[2] * .06], K), ribP); const o = Fr(p, [-r[2], 0, r[0]], r); for (const s of [-.3, .3]) grid(2, 2, (u, v) => o(s, v * 18, -.55 - u * 1.9), M.OUT, { face: [r[0], 0, r[2]], ld: [1, 1] }); }
  tribune(23.9);
  // sol, revers ouest, toit
  grid(2, 2, (i, j) => [i * 30, 0, (j - .5) * 11.6], M.FLOOR, { face: UP, ld: [20, 20] });
  grid(2, 2, (i, j) => [.02, j * 21, (i - .5) * 11.4], M.WALL, { face: [1, 0, 0], ld: [8, 8] }); grid(2, 2, (i, j) => [-1 + i * 33, 21.3, (j - .5) * 14], M.OUT, { face: [0, -1, 0], ld: [1, 1] });
  return pack(P, glass, windows);
}
function pack(P, glass, windows) {
  const AW = 2048, ord = P.map((p, i) => i); P.forEach((p, i) => p.id = i + 1); for (const p of P) { p.rot = p.lh > p.lw; p.cw = p.rot ? p.lh : p.lw; p.ch = p.rot ? p.lw : p.lh; } ord.sort((a, b) => P[b].ch - P[a].ch || P[b].cw - P[a].cw);
  const shelves = []; let yy = 0; for (const i of ord) { const p = P[i]; let s = shelves.find(s => s.h >= p.ch && s.h <= p.ch * 1.35 + 2 && s.x + p.cw <= AW); if (!s) { s = { y: yy, h: p.ch, x: 0 }; yy += p.ch; shelves.push(s); } p.x = s.x; p.y = s.y; s.x += p.cw; } const AH = Math.ceil(yy / 64) * 64;
  let nv = 0, ni = 0; for (const p of P) { nv += p.nu * p.nv; ni += (p.nu - 1) * (p.nv - 1) * 6; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), tan = new Float32Array(nv * 4), uv = new Float32Array(nv * 2), uv2 = new Float32Array(nv * 2), info = new Float32Array(nv * 3), idx = new Uint32Array(ni); let v = 0, q = 0;
  const tp = new Float32Array(AW * AH * 4), tn = new Float32Array(AW * AH * 4), groups = {};
  for (const p of P) {
    const { nu, nv: mv, um, vm } = p, U = um[nu - 1], W = vm[mv - 1], q0 = q;
    for (let j = 0; j < mv; j++) for (let i = 0; i < nu; i++) { const k = j * nu + i, w = v + k, i0 = max(0, i - 1), i1 = min(nu - 1, i + 1), j0 = max(0, j - 1), j1 = min(mv - 1, j + 1); pos.set(p.p.subarray(k * 3, k * 3 + 3), w * 3); nor.set(p.n.subarray(k * 3, k * 3 + 3), w * 3);
      const g = (a, b) => { const z = (b * nu + a) * 3; return [p.p[z], p.p[z + 1], p.p[z + 2]]; }, N = [p.n[k * 3], p.n[k * 3 + 1], p.n[k * 3 + 2]]; let T = V.sub(g(i1, j), g(i0, j)); if (V.len(T) < 1e-6) T = V.sub(g(i1, max(0, j - 1)), g(i0, max(0, j - 1))); T = V.norm(V.add(T, N, -V.dot(T, N))); const B = V.sub(g(i, j1), g(i, j0)); tan.set([...T, V.dot(V.cross(N, T), B) < 0 ? -1 : 1], w * 4);
      let ur = um[i]; if (p.row) { ur = 0; for (let q = 1; q <= i; q++) ur += V.len(V.sub(g(q, j), g(q - 1, j))); } uv.set([p.u0 + ur, p.v0 + vm[j]], w * 2); const a = um[i] / U * (p.lw - 1), b = vm[j] / W * (p.lh - 1), [x, y] = p.rot ? [b, a] : [a, b]; uv2.set([(p.x + .5 + x) / AW, (p.y + .5 + y) / AH], w * 2); info.set([p.mat, p.seed, p.prof], w * 3); }
    for (let j = 0; j < mv - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = v + j * nu + i, b = a + 1, c = a + nu, d = c + 1, A = [pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]], cr = V.cross(V.sub([pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]], A), V.sub([pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]], A)); const f = cr[0] * nor[a * 3] + cr[1] * nor[a * 3 + 1] + cr[2] * nor[a * 3 + 2] >= 0; idx.set(f ? [a, b, c, b, d, c] : [a, c, b, b, c, d], q); q += 6; }
    let cu = 0; const loc = (arr, x, h) => { let i = 0; while (i < arr.length - 2 && arr[i + 1] < x) i++; return [i, (x - arr[i]) / (arr[i + 1] - arr[i])]; };
    for (let y = 0; y < p.lh; y++) { const [j, fj] = loc(vm, W * (.02 + .96 * 0 + (y / (p.lh - 1)) * .96)); for (let x = 0; x < p.lw; x++) { const [i, fi] = loc(um, U * (.02 + (x / (p.lw - 1)) * .96)), k = j * nu + i, X = p.rot ? p.x + y : p.x + x, Y = p.rot ? p.y + x : p.y + y, o = (Y * AW + X) * 4; for (let c = 0; c < 3; c++) { const s = A => (A[k * 3 + c] * (1 - fi) + A[(k + 1) * 3 + c] * fi) * (1 - fj) + (A[(k + nu) * 3 + c] * (1 - fi) + A[(k + nu + 1) * 3 + c] * fi) * fj; tp[o + c] = s(p.p); tn[o + c] = s(p.n); } tp[o + 3] = 1 + p.mat; tn[o + 3] = p.id; } }
    v += nu * mv; (groups[p.mat] ||= []).push([q0, q - q0]);
  }
  return { pos, nor, tan, uv, uv2, info, idx, groups, AW, AH, tp, tn, glass, windows, charts: P.map(p => [p.x, p.y, p.cw, p.ch]) };
}
