// Squelette maison : os, pose de repos, cinématique. Les membres sont calculés dans l'espace « droit » ; le gauche est obtenu par miroir X.
import { THREE, clamp, lerp, smooth, damp, makeRng } from '../core.js';
const D = Math.PI / 180, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), M = () => new THREE.Matrix4();
export const B = {}; let nb = 0; const def = n => (B[n] = nb++);
// --- axe : cou (tête → tronc), tronc, queue. y de repos ---
const LINE = [[-10.4, 1.02], [-9.4, .94], [-8, .72], [-6.5, .47], [-5.2, .30], [-4.2, .2], [-3, .14], [-1.8, .1], [-.4, .08], [1, .08], [2.4, .1], [3.6, .12], [4.6, .12], [5.8, .1], [7.5, .06], [10, .02], [13, 0], [17.8, 0]];
export function cr(tab, z, k) { let i = 0; while (i < tab.length - 2 && z > tab[i + 1][0]) i++; const a = tab[Math.max(0, i - 1)], b = tab[i], c = tab[i + 1], d = tab[Math.min(tab.length - 1, i + 2)], h = c[0] - b[0], t = clamp((z - b[0]) / h), m0 = (c[k] - a[k]) / (c[0] - a[0] || 1) * h, m1 = (d[k] - b[k]) / (d[0] - b[0] || 1) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * m1; }
export const lineY = z => cr(LINE, z, 1);
export const NN = 7, NT = 13; const SP = []; // {b, z pivot, c centre}
for (let i = 0; i < NN; i++) def('N' + i); for (const n of ['HEAD', 'JAW', 'LIDU_R', 'LIDL_R', 'LIDU_L', 'LIDL_L', 'T0', 'T1', 'T2']) def(n); for (let i = 0; i < NT; i++) def('L' + i);
const LB = ['HUM', 'FOR', 'THU', 'F0a', 'F0b', 'F0c', 'F1a', 'F1b', 'F1c', 'F2a', 'F2b', 'F2c', 'F3a', 'F3b', 'F3c'], GB = ['FEM', 'TIB', 'MET', 'O0a', 'O0b', 'O1a', 'O1b', 'O2a', 'O2b', 'O3a', 'O3b'];
for (const s of ['R', 'L']) for (const n of LB) def(n + s); for (const s of ['R', 'L']) for (const n of GB) def(n + s);
export const NB = nb;
const nz = i => -4.25 - i * .88, lz = i => 4.6 + i * 1.0;
for (let i = NN - 1; i >= 0; i--) SP.push({ b: B['N' + i], z: nz(i), c: nz(i) - .44 }); SP.push({ b: B.T0, z: -.6, c: -2.5 }, { b: B.T1, z: 0, c: .6 }, { b: B.T2, z: 2, c: 3.2 }); for (let i = 0; i < NT; i++) SP.push({ b: B['L' + i], z: lz(i), c: lz(i) + .5 });
export const HEAD0 = [0, lineY(-10.4) - .02, -10.4];
export function spineW(z) { if (z <= SP[0].c) { const t = smooth(-9.75, -10.45, z); return [SP[0].b, 1 - t, B.HEAD, t]; } for (let i = 0; i < SP.length - 1; i++) if (z < SP[i + 1].c) { const t = smooth(SP[i].c, SP[i + 1].c, z); return [SP[i].b, 1 - t, SP[i + 1].b, t]; } return [SP[SP.length - 1].b, 1]; }
export const mixW = (a, b, k) => { const m = new Map(); for (let i = 0; i < a.length; i += 2) m.set(a[i], (m.get(a[i]) || 0) + a[i + 1] * (1 - k)); for (let i = 0; i < b.length; i += 2) m.set(b[i], (m.get(b[i]) || 0) + b[i + 1] * k); return [...m].sort((x, y) => y[1] - x[1]).slice(0, 4).flat(); };
// --- proportions ---
export const SHO = v3(1.75, .86, -2.55), HIP = v3(1.02, -.10, 3.25), LH = 3.3, LF = 4.7, FL = [9.6, 9.8, 9.3, 9.0], PH = [.36, .33, .31], LFE = 2.35, LTI = 2.5, LME = 1.35, TOE = [[.62, .55, -26], [.72, .62, 0], [.62, .55, 26], [.5, .45, 180]];
const AEXT = [6, 33, 60, 88], CURL = [11, 9, 7, 5];
const tq = Q(), tq2 = Q(), tq3 = Q(), ta = v3(), tb = v3(), tc = v3(), td = v3(), tm = M(), X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1);
const rx = (q, a) => q.multiply(tq3.setFromAxisAngle(X, a)), ry = (q, a) => q.multiply(tq3.setFromAxisAngle(Y, a)), rz = (q, a) => q.multiply(tq3.setFromAxisAngle(Z, a));
function basisQ(q, x, y) { const a = ta.copy(x).normalize(), c = tc.crossVectors(a, y).normalize(), b = tb.crossVectors(c, a); return q.setFromRotationMatrix(tm.makeBasis(a, b, c)); }
// --- un côté : aile + patte ---
export class Side {
  constructor(tag) { this.s = tag; this.w = LB.map(n => B[n + tag]); this.g = GB.map(n => B[n + tag]); this.pose = Array.from({ length: LB.length + GB.length }, M); this.q = this.pose.map(Q); this.p = this.pose.map(() => v3()); this.wp = { elev: 0, sweep: 0, twist: 0, fold: 0, b1: 0, b2: 0, b3: 0, spread: 1 }; this.wrist = v3(); this.elbow = v3(); this.sh = v3(); }
  wing(Cq, Cp, o, perch, ground) { // Cq/Cp : transformation du tronc (espace droit) : p = Cp + Cq*(repos)
    const f = o.fold, q = this.q, p = this.p; p[0].copy(SHO).applyQuaternion(Cq).add(Cp); this.sh.copy(p[0]);
    const qs = tq2.copy(Cq); rz(qs, o.elev); rx(qs, o.twist); ry(qs, -o.sweep);
    q[0].copy(qs); ry(q[0], -lerp(13, 80, f) * D); const qw = tq.copy(qs); rz(qw, o.b1); q[1].copy(qw); ry(q[1], -lerp(-11, -116, f) * D); rz(qw, o.b2);
    q[2].copy(qw); ry(q[2], lerp(48, -20, f) * D); rx(q[2], .3);
    for (let k = 0; k < 4; k++) { const a = lerp(AEXT[k] * (.35 + .65 * o.spread) + (1 - o.spread) * 14, 84 + k * 7, f), cu = CURL[k] * lerp(1, -.4, f); const qf = q[3 + k * 3].copy(qw); rz(qf, o.b3 * .5); ry(qf, -a * D); const q2 = q[4 + k * 3].copy(qw); rz(q2, o.b3 * 1.4); ry(q2, -(a + cu) * D); const q3 = q[5 + k * 3].copy(qw); rz(q3, o.b3 * 2.5); ry(q3, -(a + cu * 2.3) * D); }
    if (perch > .001) { // posé : poignet au sol, doigts repliés vers l'arrière
      const W = td.set(3.35, ground + .22, p[0].z - 1.15), S = p[0], dx = W.x - S.x, dy = W.y - S.y, dzz = W.z - S.z, dist = Math.min(Math.hypot(dx, dy, dzz), (LH + LF) * .985), ux = v3().copy(W).sub(S).normalize(), ca = clamp((LH * LH + dist * dist - LF * LF) / (2 * LH * dist), -1, 1), hint = v3(.42, .25, 1), hp = hint.addScaledVector(ux, -hint.dot(ux)).normalize();
      const h = v3().copy(ux).multiplyScalar(ca).addScaledVector(hp, Math.sqrt(1 - ca * ca)), E = v3().copy(S).addScaledVector(h, LH), fo = v3().copy(ux).multiplyScalar(dist).add(S).sub(E).normalize(), out = v3(1, .12, .1), qq = Q();
      q[0].slerp(basisQ(qq, h, out), perch); q[1].slerp(basisQ(qq, fo, out), perch); q[2].slerp(basisQ(qq, v3(.18, -.12, -1), v3(.2, 1, 0)), perch);
      for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) q[3 + k * 3 + j].slerp(basisQ(qq, v3(-.045 - .02 * j, .235 + .075 * k + (j - 1) * (.05 + .03 * k), .95), v3(1, .1 - .06 * k, .05)), perch);
    }
    p[1].set(LH, 0, 0).applyQuaternion(q[0]).add(p[0]); this.elbow.copy(p[1]); p[2].set(LF, 0, 0).applyQuaternion(q[1]).add(p[1]); this.wrist.copy(p[2]);
    for (let k = 0; k < 4; k++) { p[3 + k * 3].copy(p[2]); for (let j = 1; j < 3; j++) p[3 + k * 3 + j].set(FL[k] * PH[j - 1], 0, 0).applyQuaternion(q[2 + k * 3 + j]).add(p[2 + k * 3 + j]); }
  }
  leg(Hq, Hp, o, stand, ground, grip) { // stand 0 = vol (repliée), 1 = posé (IK)
    const o0 = LB.length, q = this.q, p = this.p; p[o0].copy(HIP).applyQuaternion(Hq).add(Hp); const P = p[o0], q2 = Q();
    const dir = (i, x, y, z, hx, hy, hz) => q[o0 + i].copy(Hq).multiply(basisQ(q2, v3(x, y, z), v3(hx, hy, hz)));
    const s = o.swing; dir(0, .30, -.26 - .05 * s, -.91, 1, .4, 0); dir(1, -.07, -.05 + .07 * s, .99, 1, 0, 0); dir(2, -.06, -.36 + .06 * s, -.93, 1, 0, 0);
    for (let k = 0; k < 4; k++) { const a = TOE[k][2] * D * .55, c = k === 3; dir(3 + k * 2, Math.sin(a) * .5, -.45, c ? .85 : -.86, 0, 1, 0); dir(4 + k * 2, Math.sin(a) * .3, -.93, c ? -.3 : .30, 0, .25, c ? .95 : -.95); }
    if (stand > .001) {
      const A = v3(1.75, ground + 1.12, P.z + .62), ux = v3().copy(A).sub(P), dist = Math.min(ux.length(), (LFE + LTI) * .985); ux.normalize(); const ca = clamp((LFE * LFE + dist * dist - LTI * LTI) / (2 * LFE * dist), -1, 1), hp = v3(.35, 0, -1); hp.addScaledVector(ux, -hp.dot(ux)).normalize();
      const h = v3().copy(ux).multiplyScalar(ca).addScaledVector(hp, Math.sqrt(1 - ca * ca)), K = v3().copy(P).addScaledVector(h, LFE), t = v3().copy(P).addScaledVector(ux, dist).sub(K).normalize(), S = (i, x, hint) => q[o0 + i].slerp(basisQ(q2, x, hint), stand), out = v3(1, 0, .15);
      S(0, h, out); S(1, t, out); S(2, v3(.05, -.80, -.62), out); for (let k = 0; k < 4; k++) { const a = TOE[k][2] * D + .12, x = Math.sin(a), z = -Math.cos(a); S(3 + k * 2, v3(x, -.02 - .1 * grip, z), v3(0, 1, 0)); S(4 + k * 2, v3(x, -.16 - .7 * grip, z), v3(0, 1, 0)); }
    }
    const nx = (i, j, L) => p[o0 + i].set(L, 0, 0).applyQuaternion(q[o0 + j]).add(p[o0 + j]); nx(1, 0, LFE); nx(2, 1, LTI); for (let k = 0; k < 4; k++) { nx(3 + k * 2, 2, LME); nx(4 + k * 2, 3 + k * 2, TOE[k][0]); }
  }
}
export class Rig {
  constructor() { this.side = { R: new Side('R'), L: new Side('L') }; this.sq = SP.map(Q); this.sp = SP.map(() => v3()); this.restInv = Array.from({ length: NB }, M); this.skin = Array.from({ length: NB }, M); this.mats = Array.from({ length: NB }, M); this.headQ = Q(); this.headP = v3(); this.data = new Float32Array(NB * 12); this.tex = new THREE.DataTexture(this.data, NB * 3, 1, THREE.RGBAFormat, THREE.FloatType); this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter;
    this.iT = SP.findIndex(s => s.b === B.T1); this.jawA = 0; this.lidU = 0; this.lidL = 0; const o = this.side.R.wp; for (const s of ['R', 'L']) { this.side[s].wing(Q(), v3(), o, 0, 0); this.side[s].leg(Q(), v3(), { swing: 0 }, 1, -3.55, 0); }
    // repos
    for (const s of ['R', 'L']) { const S = this.side[s], ids = [...S.w, ...S.g]; ids.forEach((b, i) => { this.restInv[b].compose(S.p[i], S.q[i], v3(1, 1, 1)).invert(); }); }
    this.rest = { R: { p: this.side.R.p.map(x => x.clone()), q: this.side.R.q.map(x => x.clone()) } };
    SP.forEach(s => this.restInv[s.b].makeTranslation(0, -lineY(s.z), -s.z)); this.restInv[B.HEAD].makeTranslation(-HEAD0[0], -HEAD0[1], -HEAD0[2]);
    this.ang = SP.map(() => ({ x: 0, y: 0, z: 0 })); this.rootP = v3(); this.rootQ = Q(); this.head = { x: 0, y: 0, z: 0 }; this.SP = SP; }
  spine(ground) { // propage depuis T1 vers l'avant et l'arrière ; la queue ne traverse pas le sol
    const { sq, sp, ang, iT } = this, r = i => tb.set(0, lineY(SP[i].z), SP[i].z); sq[iT].copy(this.rootQ); sp[iT].copy(r(iT)).applyQuaternion(this.rootQ).add(this.rootP);
    const go = (i, j) => { sp[i].copy(r(i)).sub(ta.set(0, lineY(SP[j].z), SP[j].z)).applyQuaternion(sq[j]).add(sp[j]); sq[i].copy(sq[j]); const a = ang[i]; ry(sq[i], a.y); rx(sq[i], a.x); if (a.z) rz(sq[i], a.z); };
    for (let i = iT - 1; i >= 0; i--) go(i, i + 1); for (let i = iT + 1; i < SP.length; i++) { go(i, i - 1); if (ground > -50 && i > iT + 1) { const rad = Math.max(.10, .85 - .085 * (i - iT)), d = tc.set(0, 0, 1).applyQuaternion(sq[i]), y = sp[i].y + d.y - (ground + rad); if (y < 0) { const c = Math.asin(clamp(d.y, -1, 1)), w = Math.asin(clamp(ground + rad - sp[i].y, -.95, .95)); rx(sq[i], -(w - c)); } } }
    this.headP.set(HEAD0[0], HEAD0[1], HEAD0[2]).sub(ta.set(0, lineY(SP[0].z), SP[0].z)).applyQuaternion(sq[0]).add(sp[0]); this.headQ.copy(sq[0]); ry(this.headQ, this.head.y); rx(this.headQ, this.head.x); rz(this.headQ, this.head.z);
    SP.forEach((s, i) => this.mats[s.b].compose(sp[i], sq[i], ONE)); this.mats[B.HEAD].compose(this.headP, this.headQ, ONE); }
  // transformation rigide d'un os d'axe, éventuellement en miroir
  frame(i, mir, q, p) { q.copy(this.sq[i]); p.set(0, lineY(SP[i].z), SP[i].z).applyQuaternion(q).negate().add(this.sp[i]); if (mir) { q.y = -q.y; q.z = -q.z; p.x = -p.x; } }
  finish(EYE) {
    const { skin, mats, restInv, data } = this; for (const s of SP) skin[s.b].multiplyMatrices(mats[s.b], restInv[s.b]); const H = skin[B.HEAD].multiplyMatrices(mats[B.HEAD], restInv[B.HEAD]);
    pivot(skin[B.JAW], H, this.jawPivot, X, -this.jawA); for (const [n, s, a] of [['LIDU_R', 1, this.lidU], ['LIDL_R', 1, this.lidL], ['LIDU_L', -1, this.lidU], ['LIDL_L', -1, this.lidL]]) pivot(skin[B[n]], H, EYE[s > 0 ? 'cR' : 'cL'], EYE[s > 0 ? 'xR' : 'xL'], a * s);
    for (const s of ['R', 'L']) { const S = this.side[s], ids = S.w.length; for (let i = 0; i < S.p.length; i++) { const b = i < ids ? S.w[i] : S.g[i - ids]; const m = S.pose[i].compose(S.p[i], S.q[i], ONE).multiply(restInv[b]), e = m.elements, t = skin[b]; t.copy(m); if (s === 'L') { const k = t.elements; k[1] = -e[1]; k[2] = -e[2]; k[4] = -e[4]; k[8] = -e[8]; k[12] = -e[12]; } } }
    for (let b = 0; b < NB; b++) { const e = skin[b].elements, o = b * 12; data[o] = e[0]; data[o + 1] = e[4]; data[o + 2] = e[8]; data[o + 3] = e[12]; data[o + 4] = e[1]; data[o + 5] = e[5]; data[o + 6] = e[9]; data[o + 7] = e[13]; data[o + 8] = e[2]; data[o + 9] = e[6]; data[o + 10] = e[10]; data[o + 11] = e[14]; } this.tex.needsUpdate = true;
  }
}
const ONE = v3(1, 1, 1), pm = M(), pa = M(), pq = Q();
function pivot(out, H, c, ax, a) { pm.compose(c, pq.setFromAxisAngle(ax, a), ONE).multiply(pa.makeTranslation(-c.x, -c.y, -c.z)); out.multiplyMatrices(H, pm); }
