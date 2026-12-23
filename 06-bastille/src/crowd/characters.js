// Character catalogue: every body / head is a list of closed garment pieces (SDF + material + skinning mode).
import { abs, max, min, sin, cos, atan2, exp, floor, hypot, sqrt, PI, clamp, lerp, ss, smin, smax, noise, ridge, cap, ell, sph, box, loft, hand, EYE_Y, S, E, W } from './sdf.js';
export const MAT = { skin: 0, hair: 1, shirt: 2, vest: 3, coat: 4, legs: 5, stocking: 6, shoe: 7, leather: 8, hat: 9, accent: 10, brass: 11, facing: 12, apron: 13, skirt: 14, shawl: 15, eye: 16, mouth: 17, wood: 18, steel: 19, flame: 20, flag: 21, blue: 22, white: 23, drum: 24, drape: 25 };
const M = MAT;
const g = (x, c, s) => { const t = (x - c) / s; return exp(-t * t); };

// ================= anatomy =================
const mT = loft([[.85, .125, .085, .105], [.93, .165, .098, .118], [1.02, .150, .100, .092], [1.10, .143, .098, .088], [1.22, .160, .108, .100], [1.32, .172, .108, .118], [1.40, .150, .088, .112], [1.455, .080, .060, .080, -.012]]);
const fT = loft([[.85, .14, .09, .115], [.93, .178, .10, .125], [1.02, .150, .092, .095], [1.10, .118, .083, .078], [1.20, .132, .092, .088], [1.30, .150, .100, .100], [1.40, .128, .080, .098], [1.455, .066, .052, .068, -.012]]);
const torsoM = (ax, y, z) => {
  let d = mT(ax, y, z); d = smin(d, sph(ax, y, z, S[0] - .012, S[1] - .008, S[2], .056), .06);
  d = smin(d, cap(ax, y, z, [.03, 1.478, -.022], [.145, 1.422, -.018], .036, .030), .05); d = smin(d, ell(ax, y, z, .075, 1.325, .078, .075, .055, .035), .04);
  return smin(d, ell(ax, y, z, .066, .920, -.050, .076, .085, .064), .05);
};
const torsoF = (ax, y, z) => {
  let d = fT(ax, y, z); d = smin(d, sph(ax, y, z, S[0] - .02, S[1] - .012, S[2], .048), .06);
  d = smin(d, cap(ax, y, z, [.03, 1.462, -.022], [.15, 1.422, -.018], .026, .026), .05); return smin(d, ell(ax, y, z, .062, 1.275, .078, .062, .058, .048), .03);
};
const armLen = (ax, y) => (ax - S[0]) * .7071 - (y - S[1]) * .7071; // 0 shoulder, .29 elbow, .545 wrist
const arm = (ax, y, z, f = 1) => {
  let d = cap(ax, y, z, S, E, .049 * f, .038 * f); d = smin(d, ell(ax, y, z, S[0] + .105, S[1] - .10, .002, .075, .075, .042 * f), .03);
  let e = cap(ax, y, z, E, W, .039 * f, .0255 * f); e = smin(e, cap(ax, y, z, [E[0] + .015, E[1] - .015, -.016], [E[0] + .08, E[1] - .08, -.01], .040 * f, .031 * f), .03); return smin(d, e, .02);
};
const leg = (ax, y, z) => {
  let d = cap(ax, y, z, [.095, .90, 0], [.105, .5, .012], .082, .054); d = smin(d, sph(ax, y, z, .105, .505, .030, .040), .03);
  let e = cap(ax, y, z, [.105, .5, .008], [.11, .085, -.022], .049, .033); e = smin(e, ell(ax, y, z, .110, .36, -.030, .046, .115, .046), .03); return smin(d, e, .03);
};
const foot = (ax, y, z, f = 1, toeUp = 0) => {
  let d = cap(ax, y, z, [.11, .045, -.045], [.124, .034, .10], .037 * f, .040 * f); d = smin(d, cap(ax, y, z, [.124, .034, .10], [.128, .030 + toeUp, .165], .040 * f, .026 * f), .02);
  d = smin(d, cap(ax, y, z, [.11, .05, -.02], [.11, .10, -.02], .038 * f, .036 * f), .03); return smax(d, -y + .001, .006);
};
const neck = (ax, hy, z) => { let d = cap(ax, hy, z, [0, -.22, -.035], [0, -.05, -.02], .060, .053); return smin(d, cap(ax, hy, z, [.012, -.20, .018], [.058, -.05, -.022], .012, .010), .016); };

// ================= cloth =================
const armFold = (x, y, z, amp) => { const ax = abs(x), a = armLen(ax, y), q = (ax - S[0] + y - S[1]) * .7071; return 1.75 * amp * (ridge(a * 21 + z * 5 + (x > 0 ? 7 : 0), q * 9, z * 9) * (.55 + g(a, .30, .08) + .7 * g(a, .47, .07)) + .6 * noise(a * 9, q * 16, z * 16 + x)); };
const bodyFold = (x, y, z, amp) => 1.8 * amp * (ridge(x * 7 + y * 5, y * 10 - x * 6 * Math.sign(x), z * 8) * .8 + ridge(x * 17, y * 6 + 3, z * 14) * .5);
const legFold = (x, y, z, amp) => 1.7 * amp * (ridge(x * 11 + 3, y * 13 + z * 11, z * 9) * (.45 + 1.1 * g(y, .5, .09) + .9 * g(y, .86, .07)) + .7 * ridge(x * 20, y * 3.5, z * 20 + 5));
const sleeve = (ax, y, z, r0, r1, r2, end) => { const a = armLen(ax, y); return smax(min(cap(ax, y, z, S, E, r0 * .95, r1 * .86), cap(ax, y, z, E, W, r1 * .86, r2 * .90)), a - end, .008); };
// piece helper
const P = (name, mat, bbox, f, o = {}) => ({ name, mat, bbox, f, h: .009, mode: 'auto', imp: 1, ...o });
const BB = { torso: [-.36, .8, -.24, .36, 1.52, .24], arms: [-.62, .95, -.13, .62, 1.52, .16], coat: [-.62, .95, -.24, .62, 1.53, .24], hands: [-.75, .84, -.1, .75, 1.09, .12], legs: [-.26, -.01, -.2, .26, 1.12, .22], feet: [-.2, -.005, -.12, .2, .16, .24], skirt: [-.5, .02, -.5, .5, 1.16, .5] };

const hands = (f = 1) => P('hands', M.skin, BB.hands, (x, y, z) => { const ax = abs(x); return smin(hand(ax, y, z), arm(ax, y, z, f), .012); }, { h: .0045, imp: 2.2, clip: (x, y) => armLen(abs(x), y) > .47 });
const forearms = (from, f = 1) => P('forearms', M.skin, [-.62, .98, -.09, .62, 1.33, .09], (x, y, z) => { const ax = abs(x), a = armLen(ax, y); return smax(smax(arm(ax, y, z, f), from - a, .01), a - .50, .004); }, { h: .008 });
const chestSkin = (T, off = .001) => P('chest', M.skin, [-.16, 1.2, -.12, .16, 1.52, .14], (x, y, z) => smin(T(abs(x), y, z) - off, neck(abs(x), y - EYE_Y, z), .03));
const shoes = () => [
  P('shoes', M.shoe, BB.feet, (x, y, z) => { const ax = abs(x); let d = foot(ax, y, z); d = smax(d, y - .078 - max(z, 0) * .1, .008); return min(d, box(ax, y, z, .108, .012, -.05, .032, .014, .030, .006)); }, { h: .006, imp: .8 }),
  P('buckles', M.brass, [-.18, .05, .02, .18, .11, .12], (x, y, z) => { const a = abs(x), b = box(a, y - (.10 - z) * .35, z, .120, .076, .066, .020, .007, .017, .003); return max(b, -box(a, y, z, .120, .08, .066, .012, .05, .010)); }, { h: .004, imp: .35, minLod: 0 })];
const clogs = () => P('clogs', M.wood, BB.feet, (x, y, z) => { const ax = abs(x); let d = foot(ax, y, z, 1.14, .022); d = smax(d, y - .072 - ss(.02, .07, z) * .03, .010); return smax(d, -box(ax, y, z, .112, .11, -.02, .034, .06, .058, .02), .006); }, { h: .006, imp: .8 });
const stockings = (off = .004, mat = M.stocking) => P('stockings', mat, [-.2, .04, -.1, .2, .56, .12], (x, y, z) => smax(smin(leg(abs(x), y, z), foot(abs(x), y, z) + .004, .02) - off - .003 * ridge(x * 14, y * 22, z * 14) * (g(y, .13, .05) + .25), y - .52, .01), { h: .0085 });
const breeches = (o = .016) => P('breeches', M.legs, BB.legs, (x, y, z) => {
  const ax = abs(x); let d = smin(torsoM(ax, y, z) - o, cap(ax, y, z, [.095, .90, -.005], [.106, .48, .008], .088 + o, .060 + o * .6), .035); d = smin(d, max(torsoM(ax, y, z) - .026, abs(y - 1.075) - .020), .01); d = smax(d, y - 1.095, .008); d = smax(d, .44 - y, .008); d += legFold(x, y, z, .0055) * ss(1.06, .98, y);
  const band = max(loft4(ax, y, z, .062 + o * .25), abs(y - .455) - .016); return min(d, band); }, { h: .009 });
const loft4 = (ax, y, z, r) => hypot(ax - .1055, z - .008) - r;
const trousers = (hem = .10, o = .018, wide = .083) => P('trousers', M.legs, BB.legs, (x, y, z) => {
  const ax = abs(x); let d = smin(torsoM(ax, y, z) - o, min(cap(ax, y, z, [.097, .90, -.005], [.107, .48, .004], .090 + o, .066 + o * .7), cap(ax, y, z, [.107, .48, .004], [.113, .07, -.012], .066 + o * .7, wide)), .035);
  d = smin(d, max(torsoM(ax, y, z) - .026, abs(y - 1.075) - .020), .01); d = smax(d, y - 1.095, .008); d = smax(d, hem + .012 * sin(z * 30 + x * 9) - y, .008); d += legFold(x, y, z, .0065) * ss(1.06, .98, y) + .006 * ridge(x * 8, y * 24, z * 8) * ss(.35, .14, y);
  return smax(d, -(cap(ax, y, z, [.113, .3, -.014], [.113, .0, -.012], wide - .030, wide - .012)), .004); }, { h: .009 });

// tails / skirts: elliptic cone shells
const tails = (mat, y0, y1, flare, o = {}) => { const L = loft([[y0 - .02, .20 + flare, .15 + flare * .9, .17 + flare * 1.1], [.80, .205 + flare * .35, .148 + flare * .3, .165 + flare * .4], [.95, .194, .126, .148], [1.06, .180, .126, .138], [1.14, .176, .124, .130]]);
  return P(o.name || 'tails', mat, [-.42, y0 - .03, -.4, .42, 1.16, .36], (x, y, z) => {
    const ang = atan2(x, z), k = ss(1.0, y0, y); let d = L(x, y, z, 0, true) + (o.off || 0) + k * (.010 * sin(ang * 9 + noise(x * 4, y * 3, z * 4) * 2.2) + .008 * ridge(x * 9, y * 3, z * 9));
    d = abs(d + .006) - (.0075 + (o.thick || 0)); d = smax(d, y0 + (o.dip || 0) * z - y, .006); d = smax(d, y - y1, .006);
    const front = (o.gap ?? .05) + (o.cut ?? .5) * max(1.06 - y, 0); if (z > 0) d = smax(d, front - abs(x), .006); else d = smax(d, .004 + .05 * k - abs(x + .004), .004); // front opening, back vent
    return o.only ? max(d, o.only(x, y, z)) : d; }, { h: .0085, mode: 'skirt' }); };
const upperCoat = (mat, T, off, r, o = {}) => P(o.name || 'coat', mat, BB.coat, (x, y, z) => {
  const ax = abs(x); let d = smin(T(ax, y, z) - off, sleeve(ax, y, z, r[0], r[1], r[2], r[3]), .045); d = smax(d, (o.y0 ?? 1.0) - y, .008); d = smax(d, .064 - hypot(x, z + .024), .010); d = smax(d, y - 1.515, .012); d += armFold(x, y, z, .0055 * (o.fold ?? 1)) * ss(-.02, .06, armLen(ax, y)) + bodyFold(x, y, z, .004 * (o.fold ?? 1)) * ss(.06, -.02, armLen(ax, y) - .02);
  if (z > 0 && o.open) { const w = o.open(y); d = smax(d, w - ax, .008); }
  return d; }, { h: .009 });
const collar = (mat, r = .068, y0 = 1.435, y1 = 1.50, o = {}) => P('collar', mat, [-.14, 1.40, -.15, .14, 1.56, .12], (x, y, z) => { const c = -.022 + (y - 1.46) * .15, d = abs(hypot(x, (z - c) * .92) - r - (y - y0) * (o.lean ?? .25)) - .0075; let e = max(d, y0 - y - ss(0, .06, z) * .02, y - y1 + ss(-.02, .08, z) * .012); if (o.gap && z > 0) e = max(e, o.gap - abs(x)); return e; }, { h: .0065 });
const cravat = (mat = M.shirt) => P('cravat', mat, [-.12, 1.32, -.12, .12, 1.52, .15], (x, y, z) => { let d = max(abs(hypot(x, (z + .018) * .92) - .062) - .012 - .003 * ridge(x * 8, y * 40, z * 8), abs(y - 1.472 + z * .22) - .024); d = smin(d, ell(x, y, z, .004, 1.440, .062, .022, .018, .014), .012); return smin(d, ell(x, y, z, .012, 1.385, .100, .028 + .3 * max(1.42 - y, 0), .050, .011) - .003 * ridge(x * 40, y * 7, 0), .008); }, { h: .006, minLod: 1 });
const coatSurf = (T, off, r, fold = 1) => (x, y, z) => { const ax = abs(x), a = armLen(ax, y); return smin(T(ax, y, z) - off, sleeve(ax, y, z, r[0], r[1], r[2], r[3]), .045) + armFold(x, y, z, .0055 * fold) * ss(-.02, .06, a) + bodyFold(x, y, z, .004 * fold) * ss(.06, -.02, a - .02); };
const soldC = coatSurf(torsoM, .030, [.062, .056, .054, .50], .8);
const band = (T, off, plane, w, mat, o = {}) => P(o.name || 'belt', mat, BB.torso, (x, y, z) => smax(abs(T(x, y, z) - off) - .0055, abs(plane(x, y, z)) - w, .003), { h: .0075, ...o });
const buttons = (T, off, list, r = .0085) => P('buttons', M.brass, [-.13, 1.0, .05, .13, 1.45, .2], (x, y, z) => { let d = 9; for (const [bx, by] of list) d = min(d, hypot(abs(x) - bx, y - by) - r); return max(d, abs(T(x, y, z) - off - .003) - .005); }, { h: .005, imp: .3, minLod: 0 });

const shirt = (r0, o = {}, r = [r0[0] * .95, r0[1] * .87, r0[2] * .92, r0[3]]) => P('shirt', M.shirt, BB.coat, (x, y, z) => {
  const ax = abs(x), a = armLen(ax, y); const puff = (o.puff || 0) * .72; let sl = min(cap(ax, y, z, S, E, r[0], r[1] + puff * .5), cap(ax, y, z, E, W, r[1] + puff * .5, r[2])); if (puff) sl -= puff * .5 * g(a, .36, .1); sl = smax(sl, a - r[3], .008);
  let d = smin((o.T || torsoM)(ax, y, z) - .015 - (o.blouse || 0) * (g(y, 1.13, .10) + .55 * g(y, 1.28, .12)) * (.7 + .3 * noise(x * 7, y * 6, z * 7)), sl, .045); d = smax(d, 1.05 - y, .01); d = smax(d, .066 - hypot(x, z + .024), .010); d = smax(d, y - 1.505, .01); d += armFold(x, y, z, .0100) * ss(-.02, .06, a) + bodyFold(x, y, z, o.bf ?? .0065) * ss(.06, -.02, a - .02) + .004 * sin(atan2(x, z) * 26) * g(y, 1.06, .06);
  if (z > 0) { const v = max((y - (o.v ?? 1.26)) * .42, 0) - .004; if (y > (o.v ?? 1.26)) d = smax(d, v - ax, .008); }
  if (o.roll) d = min(d, max(abs(a - r[3] + .012) - .019, abs(cap(ax, y, z, S, E, .05, .046) < 9 ? min(cap(ax, y, z, S, E, r[0] - .004, r[1] + .006), cap(ax, y, z, E, W, r[1] + .006, r[1] + .004)) : 9) - .007) - .004 * noise(x * 30, y * 30, z * 30));
  return d; }, { h: .0085 });
const vest = (open = .0, y0 = 1.0, o = {}) => P('vest', M.vest, BB.torso, (x, y, z) => {
  const ax = abs(x); const t0 = (o.T || torsoM)(ax, y, z); let d = min(t0 - .027, smin(t0 - .017, sleeve(ax, y, z, .060, .06, .06, .27), .045) - .009) + bodyFold(x, y, z, .0035); d = smax(d, y0 + .06 * ss(.02, .12, ax) * (z > 0 ? 1 : 0) - y, .006); d = smax(d, y - 1.50, .008); d = smax(d, -cap(ax, y, z, [S[0] + .020, S[1] - .012, S[2]], E, .074, .084), .01); d = smax(d, -(hypot(ax, z + .02) - .072 - max(y - 1.44, 0)), .008);
  if (z > 0) { const w = open + max((y - 1.30) * .55, 0) + max(1.10 - y, 0) * .4; d = smax(d, w - ax, .006); } return d; }, { h: .008 });

// ================= heads =================
const eyeC = [.0315, -.002, .0665];
export const face = (o = {}) => (x, y, z) => { // y relative to the eyes
  const ax = abs(x), op = o.open || 0; if (op) y += op * ss(-.052, -.078, y);
  let d = ell(ax, y, z, 0, .028, -.018, .0755, .088, .097); d = smin(d, ell(ax, y, z, 0, -.030, .020, .058, .078, .061), .03);
  d = smin(d, cap(ax, y, z, [.045 * (o.jaw || 1), -.052, .002], [.014, -.090, .060], .020, .017), .024); d = smin(d, sph(ax, y, z, 0, -.093, .072 + (o.chin || 0), .015), .02);
  d = smin(d, sph(ax, y, z, .0425, -.020, .052, .021), .02); const bw = o.brow || 0; d = smin(d, cap(ax, y, z, [.010, .019 - bw * .4, .0785 + bw], [.044, .018 - bw * .2, .060 + bw], .0115 + bw * .25, .011 + bw * .2), .014);
  d = smax(d, -ell(ax, y, z, .0315, -.003, .094, .0195, .0125, .020), .012);
  const nz = o.nose || 0, ns = o.short || 0; d = smin(d, cap(ax, y, z, [0, .010, .080], [0, -.029 + ns, .1015 + nz], .0072 + ns * .2, .0088), .011); d = smin(d, sph(ax, y, z, 0, -.032 - nz * .4 + ns, .1035 + nz, .0100), .006); d = smin(d, sph(ax, y, z, .0110 + ns * .4, -.0355 + ns, .0925 + nz * .5, .0080 + ns * .1), .006); d = smax(d, -sph(ax, y, z, .0058, -.0435 + ns, .0965 + nz, .0036), .003);
  d = smin(d, ell(ax, y, z, 0, -.063, .066, .028, .022, .024), .012);
  d = smin(d, cap(ax, y, z, [0, -.0590, .0905], [.0200, -.0635, .0800], .0050, .0028), .004); d = smin(d, cap(ax, y, z, [0, -.0690, .0885], [.0170, -.0670, .0800], .0060, .0030), .004); d = smax(d, -cap(ax, y, z, [0, -.0640, .0985], [.021, -.0645, .0865], .0032, .0016), .002);
  if (o.strain) { d += .0042 * o.strain * exp(-((ax - .019 - (-.034 - y) * .62) ** 2) / 1.4e-5) * ss(-.030, -.038, y) * ss(-.078, -.062, y) * ss(.03, .06, z); d += .0030 * o.strain * exp(-((ax - .0055) ** 2) / 5e-6) * ss(.006, .014, y) * ss(.036, .026, y) * ss(.05, .07, z); d = smin(d, sph(ax, y, z, .036, -.030, .062, .013), .014); }
  if (op) d = smax(d, -ell(ax, y - op * .5, z, 0, -.0640 + op * .02, .086, o.mw || .0165, op * .52 + .003, .036), .004);
  const lid = sph(ax, y, z, ...eyeC, .0142); d = smin(d, smax(lid, .0030 - .10 * (ax - .0315) - y - (o.squint || 0) * .0015, .002), .003); d = smin(d, smax(lid, y + .0085 - (o.squint > 1 ? .0018 : 0), .002), .003);
  let ear = ell(ax, y, z, .0765, -.004, -.014, .0085, .0275, .0160); ear = smax(ear, -ell(ax, y, z, .0860, -.002, -.010, .0060, .018, .0095), .004); d = smin(d, ear, .005);
  d = smin(d, neck(ax, y, z), .022); return smin(d, sph(ax, y, z, 0, -.128, .030, .009), .016);
};
const H = (name, mat, bbox, f, o = {}) => P(name, mat, bbox, (x, y, z) => f(x, y - EYE_Y, z), { h: .0055, mode: 'head', ...o });
const HB = [-.13, 1.40, -.17, .13, 1.80, .15];
const faceP = o => H('face', M.skin, [-.1, 1.42, -.13, .1, 1.76, .13], face(o), { h: .0038, imp: 2.6 });
const eyesP = () => H('eyes', M.eye, [-.05, 1.61, .045, .05, 1.65, .085], (x, y, z) => sph(abs(x), y, z, ...eyeC, .0125), { h: .0035, imp: 2, minLod: 1 });
const mouthP = (op, w = .0195, ty = 0) => [H('mouth', M.mouth, [-.03, 1.53, .03, .03, 1.59, .1], (x, y, z) => ell(x, y + op * .5, z, 0, -.0640, .062, w, op * .55 + .006, .022), { h: .004, minLod: 1 }), H('teeth', M.white, [-.03, 1.55, .05, .03, 1.60, .1], (x, y, z) => max(abs(hypot(x, z - .055) - .0245) - .003, abs(y + .0615 - ty) - .0038, .062 - z), { h: .003, imp: .5, minLod: 0 })];
const hairD = (x, y, z, o) => { // skull cap minus face, optional length
  const ax = abs(x), v = o.vol || 0; let d = ell(x, y, z, 0, .033, -.022, .0815 + v, .0915 + v, .103 + v); const len = o.len || 0;
  if (len) { d = smin(d, ell(x, y, z, 0, -.045 - len * .3, -.052, .078 + v, .085 + len * .6, .052 + v), .03); d = smin(d, cap(ax, y, z, [.072, .0, -.03], [.076, -.085 - len * .5, -.022], .018 + v * .5, .014), .02); }
  d += (o.mess || .003) * (ridge(x * 46, y * 13, z * 40) + .8 * ridge(x * 20 + 3, y * 9, z * 18)); d = smax(d, -ell(x, y, z, 0, -.034, .104, .0675 + (o.temple || 0), .092 + (o.high || 0), .076), .010); if (!len) d = smax(d, -.052 - .25 * z - y, .012);
  d = smax(d, -ell(ax, y, z, .084, -.006, -.010, .013, .028, .020), .006); return d; };
const hairP = (o = {}) => H('hair', M.hair, HB, (x, y, z) => hairD(x, y, z, o), { h: .0055, mode: o.len ? 'tail' : 'head' });
const queue = (mat = M.hair) => [H('queue', mat, [-.05, 1.36, -.19, .05, 1.63, -.05], (x, y, z) => cap(x, y, z, [0, -.02, -.105], [0, -.21, -.125], .019, .011) + .003 * ridge(x * 60, y * 40 + x * 30, z * 60), { mode: 'tail' }), H('ribbon', M.hat, [-.06, 1.54, -.17, .06, 1.62, -.07], (x, y, z) => min(sph(x, y, z, 0, -.095, -.112, .020), ell(abs(x), y, z, .024, -.097, -.120, .019, .012, .006)), { minLod: 1, mode: 'tail' })];
// the bearer from behind: short dark hair stopping on the nape in uneven locks, a small tied tail, the ears free
const hairNape = () => H('hair', M.hair, HB, (x, y, z) => { const ax = abs(x); let d = ell(x, y, z, 0, .030, -.022, .0800, .0900, .1010); d += .0045 * (ridge(x * 46, y * 13, z * 40) + .8 * ridge(x * 20 + 3, y * 9, z * 18));
  const hem = -.050 - .016 * g(x, 0, .040) - .010 * sin(x * 120 + 1) * sin(x * 47) - .22 * (z + .10); d = smax(d, hem - y, .006); d = smax(d, -ell(x, y, z, 0, -.034, .104, .0675, .092, .076), .010); d = smax(d, -ell(ax, y, z, .080, -.006, -.012, .022, .036, .026), .006);
  for (const [cx, cy, cz, l, a] of [[.044, -.052, -.090, .030, .010], [-.030, -.058, -.098, .034, -.008], [-.060, -.044, -.070, .026, -.012], [.066, -.040, -.050, .022, .008]]) d = smin(d, cap(x, y, z, [cx, cy + .014, cz], [cx + a, cy - l, cz - .004], .0085, .0025), .006); return d; }, { h: .0045, mode: 'head', imp: 1.5 });
const pony = () => H('pony', M.hair, [-.06, 1.44, -.20, .06, 1.64, -.06], (x, y, z) => min(smin(cap(x, y, z, [0, -.030, -.108], [.004, -.082, -.132], .0145, .0155), cap(x, y, z, [.004, -.082, -.132], [.014, -.140, -.122], .0150, .0040), .008) + .0028 * ridge(x * 70, y * 34, z * 70), hypot(hypot(x - .001, z + .117) - .0150, (y + .046) * .8) - .0050), { h: .0042, mode: 'head', imp: 1.4 });
// a soft Phrygian cap: tight on the skull, rolled hem, the empty point falls over to the back and to one side
const phryg = () => H('phryg', M.hat, [-.16, 1.58, -.26, .16, 1.86, .14], (x, y, z) => { let d = ell(x, y, z, 0, .040, -.022, .0890, .0880, .1080); d = smin(d, cap(x, y, z, [.004, .092, -.020], [.012, .142, -.062], .066, .050), .035); d = smin(d, cap(x, y, z, [.012, .142, -.062], [.030, .128, -.122], .048, .036), .026); d = smin(d, cap(x, y, z, [.030, .128, -.122], [.046, .064, -.146], .035, .020), .018); d = smin(d, sph(x, y, z, .049, .048, -.146, .018), .012);
  const hem = .020 + .10 * (z + .02) + .004 * sin(x * 40); d += .0050 * ridge(x * 16 + 2, y * 26 + z * 14, z * 18) * ss(.03, .08, y) + .0030 * noise(x * 40, y * 40, z * 40); d = smax(d, hem - y, .006); const r = hypot(hypot(x / .0905, (z + .022) / .1085) * .098 - .098, y - hem - .008) - .0105; return smin(d, r + .002 * noise(x * 50, y * 50, z * 50), .008); }, { h: .0052, mode: 'head', imp: 1.3 });
const beard = (o = {}) => H('beard', M.hair, HB, (x, y, z) => { const ax = abs(x), op = o.open || 0; let d = face({ open: op })(x, y, z) - (o.t || .008) - .003 * ridge(x * 60, y * 24, z * 60); const yy = y + op * ss(-.052, -.078, y); d = smax(d, y + .040 + .30 * ax * 0 - ss(.035, .070, ax) * .055, .008); d = smax(d, -ell(x, yy, z, 0, -.064, .10, .025, .013, .05), .004); d = smax(d, -.135 - y, .01); return smax(d, -.010 - z, .008); }, { h: .005 });
const stache = (op = 0) => H('stache', M.hair, [-.05, 1.55, .05, .05, 1.60, .125], (x, y, z) => { const ax = abs(x); return min(cap(ax, y, z, [.003, -.0495, .1010], [.022, -.0555, .0900], .0058, .0048), cap(ax, y, z, [.022, -.0555, .0900], [.041, -.0500, .0720], .0048, .0020)) + .0012 * ridge(x * 90, y * 50, z * 90); }, { h: .0035, minLod: 1, imp: 1.5 });
const frown = () => H('brows', M.hair, [-.065, 1.63, .04, .065, 1.67, .11], (x, y, z) => cap(abs(x), y, z, [.0095, .0125, .0965], [.047, .0225, .0730], .0052, .0030) + .0010 * ridge(x * 120, y * 60, z * 90), { h: .0033, minLod: 0, imp: 1.2 });
const brows = () => H('brows', M.hair, [-.06, 1.63, .04, .06, 1.67, .1], (x, y, z) => cap(abs(x), y, z, [.012, .0205, .0905], [.045, .0225, .0700], .0040, .0022), { h: .0035, minLod: 0, imp: .8 });

const rot = (p, rx, rz, c) => { let x = p[0], y = p[1] - c, z = p[2]; let q = y * cos(rx) - z * sin(rx); z = y * sin(rx) + z * cos(rx); y = q; q = x * cos(rz) - y * sin(rz); y = x * sin(rz) + y * cos(rz); return [q, y + c, z]; };
const HT = (name, mat, f, tilt = [0, 0], o = {}) => H(name, mat, [-.23, 1.56, -.24, .23, 1.90, .24], (x, y, z) => { const p = rot([x, y, z], tilt[0], tilt[1], .05); return f(p[0], p[1], p[2]); }, { h: .0065, mode: 'bone:hat', ...o });
const crown = (x, y, z, r, h) => { const d = hypot(x / .92, z + .018) - r + max(y - .05, 0) * .10; return smax(smax(d, y - .05 - h, .035), .035 - y, .006); };
const triN = [0, 1, 2].map(k => { const a = PI + k * 2 * PI / 3; return [sin(a), cos(a)]; });
const triPanel = (x, y, z, thick, top0) => { let d = 9; for (let k = 0; k < 3; k++) { const [nx, nz] = triN[k], q = z + .012, n = x * nx + q * nz, t = x * nz - q * nx; const h = y - .045, off = .098 + h * .22 - .7 * t * t; const top = (k ? .098 : .112) - 1.35 * t * t + .004 * noise(t * 14, k, 0);
    d = min(d, smax(smax(abs(n - off) - thick, h - top, .004), max(-h, top0 != null ? top - top0 - h : -9, abs(t) - .172), .004)); } return d; };
const triPlate = (x, y, z) => { let m = -9; for (const [nx, nz] of triN) m = max(m, x * nx + (z + .012) * nz + .7 * (x * nz - (z + .012) * nx) ** 2); return smax(m - .102, abs(y - .047) - .006, .003); };
const cockade = (x, y, z, c, n) => { const dx = x - c[0], dy = y - c[1], dz = z - c[2], a = dx * n[0] + dy * n[1] + dz * n[2], r = sqrt(max(dx * dx + dy * dy + dz * dz - a * a, 0)); return [max(r - .027 - .002 * sin(atan2(dy, dx + dz) * 14), abs(a) - .005), max(r - .014, abs(a) - .008)]; };
const cockP = (c, n, tilt) => [HT('cock1', M.blue, (x, y, z) => cockade(x, y, z, c, n)[0], tilt, { minLod: 1, h: .0045, imp: .6 }), HT('cock2', M.accent, (x, y, z) => cockade(x, y, z, c, n)[1], tilt, { minLod: 1, h: .0045, imp: .6 })];
const tricorn = (tilt = [0, 0], o = {}) => [
  HT('tricorn', M.hat, (x, y, z) => min(smin(crown(x, y, z, .098, .088), triPlate(x, y, z), .012), triPanel(x, y, z, .0055)) + .0015 * noise(x * 30, y * 30, z * 30), tilt),
  ...(o.lace ? [HT('lace', M.white, (x, y, z) => triPanel(x, y, z, .0085, .013), tilt, { minLod: 1, h: .0055 })] : []), ...(o.cock === false ? [] : cockP([.088, .100, .062], [.74, -.16, .65], tilt))];
const bonnet = (tilt = [0, 0], side = 1) => [HT('bonnet', M.hat, (x, y, z) => {
  let d = ell(x, y, z, 0, .040, -.022, .0905, .092, .110); d = smin(d, cap(x, y, z, [0, .085, -.030], [.01 * side, .155, -.024], .070, .050), .04); d = smin(d, cap(x, y, z, [.01 * side, .160, -.022], [.030 * side, .163, .045], .046, .031), .035); d = smin(d, cap(x, y, z, [.030 * side, .163, .045], [.036 * side, .122, .082], .030, .016), .03);
  d += .0045 * ridge(x * 15 + y * 9, y * 22, z * 15) + .003 * ridge(x * 30, y * 12, z * 24); const rim = .030 + .22 * z - y; d = smax(d, rim, .006); const e = smax(ell(x, y, z, 0, .040, -.022, .0955, .097, .115), abs(y - .043 - .22 * z) - .015, .008); return smin(d, e, .004); }, tilt), ...cockP([.070 * side, .062, .058], [.72 * side, .15, .66], tilt)];
const felt = (tilt = [0, 0], o = {}) => [HT('felt', M.hat, (x, y, z) => { const r = hypot(x, z + .015), a = atan2(x, z), wob = .014 * sin(a * 2 + .7) + .010 * sin(a * 3 + 2); const hb = .046 + wob * ss(.09, .18, r) * 1.5 + (o.up || 0) * ss(.1, .18, r) * max(sin(a + (o.dir || 1)), 0); let b = smax(abs(y - hb) - .0052, r - .182 - .006 * sin(a * 5), .004); return smin(b, crown(x, y, z, .099, .105) + .004 * noise(x * 14, y * 14, z * 14), .012); }, tilt), HT('band', M.leather, (x, y, z) => max(abs(crown(x, y, z, .099, .105)) - .0045, abs(y - .066) - .012), tilt, { minLod: 1 })];
const kerchief = (tilt = [0, 0]) => [HT('kerchief', M.hat, (x, y, z) => { let d = ell(x, y, z, 0, .036, -.022, .0885, .096, .108) + .003 * ridge(x * 12 + z * 16, y * 26, z * 10); d = smax(d, .036 + .32 * z - y, .006); d = smin(d, sph(x, y, z, 0, -.005, -.128, .020), .015); return smin(d, min(cap(x, y, z, [0, -.01, -.13], [.035, -.075, -.135], .014, .018), cap(x, y, z, [0, -.01, -.13], [-.025, -.09, -.13], .013, .017)), .01); }, tilt)];
const mobcap = (tilt = [0, 0]) => [
  HT('mobcap', M.white, (x, y, z) => { const a = atan2(x, y - .04); let d = ell(x, y, z, 0, .052, -.040, .104, .092, .108); d += .004 * sin(a * 26) * ss(-.02, .06, z) + .005 * ridge(x * 16, y * 16, z * 20); d = smax(d, -.045 - y - z * .3, .01);
    const pl = z - .028 + (y - .04) * .32, r = hypot(x * 1.03, (y - .012) * .92), fr = max(abs(pl + .010 * sin(a * 21) * ss(.085, .125, r)) - .005, r - .128, .086 - r, -.075 - y); d = smax(d, pl - .004, .006); return min(d, fr); }, tilt, { h: .0055 }),
  HT('capribbon', M.accent, (x, y, z) => { const pl = z - .006 + (y - .04) * .32; return max(abs(ell(x, y, z, 0, .052, -.040, .104, .092, .108) - .003) - .005, abs(pl) - .012, -.045 - y); }, tilt, { minLod: 1 }), ...cockP([.070, .092, .036], [.62, .55, .55], tilt)];

// more hats, all lopsided: broad straw hat, tall battered hat, hood, long loose hair
const straw = (tilt = [0, 0]) => [HT('straw', M.hat, (x, y, z) => { const r = hypot(x, z + .015), a = atan2(x, z); const hb = .052 - .10 * max(r - .10, 0) + (.016 * sin(a * 2 + 1.2) + .010 * sin(a * 5 + .4)) * ss(.09, .20, r); let b = smax(abs(y - hb) - .0055, r - .212 - .008 * sin(a * 7) - .012 * sin(a * 2), .004); return smin(b, crown(x, y, z, .098, .075) + .003 * noise(x * 18, y * 18, z * 18), .014); }, tilt)];
const battered = (tilt = [0, 0]) => [HT('battered', M.hat, (x, y, z) => { const r = hypot(x, z + .015), a = atan2(x, z); const hb = .050 + .030 * ss(.10, .165, r) * abs(sin(a)) + .008 * sin(a * 3); let b = smax(abs(y - hb) - .0055, r - .158 - .006 * sin(a * 4), .004); return smin(b, crown(x + (y - .05) * .16, y, z + (y - .05) * .10, .101 - .02 * g(y, .13, .03), .150) + .007 * noise(x * 12, y * 12, z * 12), .012); }, tilt)];
const hood = mat => [H('hood', mat, [-.18, 1.36, -.24, .18, 1.84, .16], (x, y, z) => { let d = ell(x, y, z, 0, .020, -.030, .118, .145, .140); d = smin(d, ell(x, y, z, 0, .090, -.115, .055, .060, .065), .05); d = smin(d, ell(x, y, z, 0, -.150, -.035, .145, .080, .125), .06); d = abs(d + .006 * ridge(x * 10, y * 12, z * 10)) - .0085; return smax(d, z - .062 - .05 * y + 1.6 * max(-.10 - y, 0) * 0, .010); }, { h: .008, mode: 'tail' })];
const FM = o => faceP({ brow: .003, squint: 1, nose: -.002, ...o });
export const HEADS = {
  bearer: () => [FM({ jaw: 1.05 }), eyesP(), brows(), hairNape(), pony(), phryg()],
  straw: () => [FM(), eyesP(), brows(), hairP({ len: .08, vol: .006, mess: .007 }), ...straw([.05, -.05])], battered: () => [FM({ jaw: 1.08 }), eyesP(), brows(), hairP({ len: .07, vol: .006, mess: .007 }), beard(), ...battered([-.03, .06])],
  hooded: () => [FM(), eyesP(), hairP({ len: .02, vol: .002 }), ...hood(M.coat)], hoodedW: () => [faceP({ jaw: .88, nose: -.003 }), eyesP(), hairP({ len: .03, vol: .003 }), ...hood(M.shawl)],
  longhair: () => [FM({ jaw: 1.04 }), eyesP(), brows(), hairP({ len: .20, vol: .014, mess: .013 })],
  tricorn: () => [faceP({ nose: .003 }), eyesP(), brows(), hairP({ len: .02, vol: .003 }), ...queue(), ...tricorn([.03, .05])],
  bonnet: () => [faceP({ jaw: 1.05 }), eyesP(), brows(), hairP({ len: .06, vol: .004, mess: .005 }), ...bonnet([-.05, .08], 1)],
  axeman: () => [faceP({ open: .021, mw: .0235, nose: -.0045, short: .0055, brow: .0065, jaw: 1.10, chin: .003, squint: 2.4, strain: 1 }), eyesP(), frown(), ...mouthP(.021, .0245, .0022), hairP({ len: .045, vol: .003, mess: .007 }), ...bonnet([-.10, -.08], -1)],
  bonnetShout: () => [faceP({ open: .020, nose: .002 }), eyesP(), brows(), ...mouthP(.020), hairP({ len: .05, vol: .004, mess: .005 }), stache(), ...bonnet([-.10, -.08], -1)],
  felt: () => [faceP({ jaw: 1.08, nose: .004 }), eyesP(), brows(), hairP({ len: .06, vol: .003, mess: .004 }), beard(), ...felt([.02, -.06], { up: .03, dir: 1 })],
  bareShout: () => [faceP({ open: .022 }), eyesP(), brows(), ...mouthP(.022), hairP({ vol: .009, mess: .010, len: .03 })],
  kerchief: () => [faceP({ jaw: 1.1, chin: .003 }), eyesP(), brows(), hairP({ mess: .004 }), beard({ t: .006 }), stache(), ...kerchief()],
  old: () => [faceP({ nose: .005, chin: .004, squint: 1 }), eyesP(), brows(), hairP({ len: .05, vol: .003, mess: .005, high: .06, temple: .004 })],
  mobcap: () => [faceP({ jaw: .88, nose: -.003 }), eyesP(), hairP({ len: .03, vol: .003 }), ...mobcap()],
  womanShout: () => [faceP({ jaw: .88, nose: -.003, open: .021 }), eyesP(), ...mouthP(.021), hairP({ len: .13, vol: .010, mess: .008 })],
  womanScarf: () => [faceP({ jaw: .90, nose: -.002 }), eyesP(), hairP({ len: .02, vol: .004 }), ...kerchief([.08, 0])],
  soldier: () => [faceP({ nose: .002, jaw: 1.04 }), eyesP(), brows(), hairP({ len: .015, vol: .001, mess: .002 }), ...queue(), stache(), ...tricorn([.05, .06], { lace: 1 })],
  soldierShout: () => [faceP({ nose: .004, open: .018 }), eyesP(), brows(), ...mouthP(.018), hairP({ len: .015, vol: .001, mess: .002 }), ...queue(), stache(), ...tricorn([-.02, -.05], { lace: 1 })],
};

// ================= bodies =================
const diag = (sx, y0, slope) => (x, y, z) => (y - y0 - x * sx * slope) / hypot(1, slope);
const lapel = (T, off, w0, w1, y0, y1, mat) => P('lapel', mat, [-.2, y0 - .02, 0, .2, y1 + .02, .2], (x, y, z) => { const ax = abs(x), k = (y - y0) / (y1 - y0), out = lerp(w0, w1, k) + .008 * sin(k * PI * 5); return smax(smax(abs(T(x, y, z) - off) - .0065, ax - out, .005), max(.012 - ax, y0 - y, y - y1), .004); }, { h: .0065, minLod: 1 });
const cuffs = (mat, a0, a1, r) => P('cuffs', mat, BB.arms, (x, y, z) => { const ax = abs(x), a = armLen(ax, y); return smax(abs(cap(ax, y, z, E, W, r, r * .96)) - .0075, abs(a - (a0 + a1) / 2) - (a1 - a0) / 2, .004); }, { h: .008 });
const pouch = (sx = -1) => P('pouch', M.leather, [-.3, .82, -.28, .3, 1.02, .0], (x, y, z) => { const p = x * sx; return min(box(p * .85 + z * .52, y, -p * .52 + z * .85, .105, .925, -.185, .075, .055, .024, .010), box(p * .85 + z * .52, y, -p * .52 + z * .85, .105, .95, -.190, .079, .036, .028, .010)); }, { h: .009, mode: 'bone:pelvis' });
const scabbard = () => P('scabbard', M.leather, [.1, .3, -.45, .35, 1.0, .1], (x, y, z) => cap(x, y, z, [.215, .92, .0], [.255, .42, -.27], .016, .010), { h: .007, mode: 'bone:pelvis' });
const sash = (T, off, mat, o = {}) => P('sash', mat, [-.24, .84, -.2, .27, 1.10, .2], (x, y, z) => { let d = smax(abs(T(abs(x), y, z) - off) - .010 - .004 * ridge(x * 5, y * 36, z * 5), abs(y - 1.035 - .02 * sin(x * 6)) - .036, .008); return smin(d, cap(x, y, z, [.165, 1.02, .04], [.185, .86, .06], .013, .022) + .004 * ridge(x * 40, y * 5, z * 40), .012); }, { h: .008 });

const soldier = (gaiter) => [hands(), chestSkin(torsoM), cravat(M.shirt), collar(M.facing, .070), upperCoat(M.coat, torsoM, .030, [.062, .056, .054, .50], { open: y => y > 1.18 ? .0 : (1.18 - y) * .45, y0: 1.02, fold: .8 }),
  P('waistcoat', M.vest, BB.torso, (x, y, z) => smax(smax(torsoM(abs(x), y, z) - .022 + bodyFold(x, y, z, .002), .93 + .25 * abs(x) - y, .006), y - 1.44, .01)),
  lapel(soldC, .003, .045, .088, 1.14, 1.42, M.facing), tails(M.coat, .56, 1.10, .055, { gap: .055, cut: .42 }), tails(M.facing, .56, .80, .055, { name: 'turnback', off: -.012, gap: .055, cut: .42, only: (x, y, z) => z > 0 ? (abs(x) - (.055 + .42 * (1.06 - y)) - .055 * ss(.82, .56, y)) : (abs(x) - .02 - .10 * ss(.82, .56, y)) }),
  cuffs(M.facing, .415, .495, .062), P('ruffle', M.shirt, BB.arms, (x, y, z) => { const ax = abs(x), a = armLen(ax, y); return smax(cap(ax, y, z, E, W, .044, .044) + .004 * sin(z * 200), abs(a - .505) - .014, .004); }, { h: .008, minLod: 1 }),
  band(soldC, .010, diag(1, 1.19, .95), .024, M.white, { name: 'belt1' }), band(soldC, .012, diag(-1, 1.19, .95), .024, M.white, { name: 'belt2' }), P('plate', M.brass, [-.05, 1.13, .1, .05, 1.25, .2], (x, y, z) => box(x, y, z, 0, 1.19, .158, .022, .028, .010, .005), { h: .005, minLod: 0, imp: .4 }),
  P('epaulette', M.white, [-.26, 1.34, -.09, .26, 1.51, .07], (x, y, z) => { const ax = abs(x); return min(smax(abs(soldC(x, y, z) - .005) - .006, max(abs(z + .018) - .024, .105 - ax, ax - .185, 1.38 - y), .004), smax(abs(soldC(x, y, z) - .006) - .011, hypot(ax - .195, z + .018) - .038, .004)); }, { h: .007, minLod: 1 }),
  buttons(soldC, .010, [[.055, 1.17], [.062, 1.225], [.070, 1.28], [.076, 1.335], [.080, 1.39]]), pouch(), scabbard(), breeches(.010),
  P('gaiters', gaiter, [-.2, .03, -.12, .2, .62, .2], (x, y, z) => { const ax = abs(x); let d = smin(leg(ax, y, z), foot(ax, y, z) - .002, .02) - .010 - .002 * ridge(x * 12, y * 18, z * 12); d = smax(d, y - .585, .004); return smax(d, .028 + ss(.02, .10, z) * .075 - y, .006); }, { h: .0085 }), ...shoes().slice(0, 1)];
const skirtP = (mat, y0, w, o = {}) => { const L = loft([[y0 - .02, w, w * .92, w * 1.06], [.45, w * .86, w * .74, w * .88], [.80, .235, .175, .225], [.94, .205, .135, .175], [1.04, .150, .105, .108], [1.11, .134, .098, .092]]);
  return P(o.name || 'skirt', mat, BB.skirt, (x, y, z) => { const a = atan2(x, z), k = ss(1.06, .35, y); let d = L(x, y, z, 0, true) - (o.off || 0); d += k * (.017 * sin(a * 11 + 2.4 * noise(x * 3, y * 1.6, z * 3)) + .013 * ridge(x * 6 + 4, y * 1.5, z * 6) + .007 * ridge(x * 15, y * 4, z * 15)) + .004 * sin(a * 34) * g(y, 1.03, .06);
    d = smax(d, y0 + .015 * sin(a * 3 + 1) - y, .008); d = smax(d, y - 1.10, .008); d = smax(d, -(L(x, y, z, 0, true) + .035 + k * .02 + max(y - .4, 0) * .2), .004); return o.only ? smax(d, o.only(x, y, z, a), .006) : d; }, { h: .0105, mode: 'skirt', ...o }); };
const womanShoes = () => P('shoes', M.shoe, BB.feet, (x, y, z) => smin(foot(abs(x), y, z, .92), cap(abs(x), y, z, [.11, .06, -.02], [.108, .30, -.02], .034, .045), .02), { h: .0075, imp: .5 });
const bodice = () => P('bodice', M.vest, BB.torso, (x, y, z) => { const ax = abs(x); let d = torsoF(ax, y, z) - .012 + bodyFold(x, y, z, .0025); d = smax(d, 1.045 - .05 * ss(.08, .0, ax) * (z > 0) - y, .006); d = smax(d, y - 1.36 - ss(.05, .13, ax) * .07, .008); return z > 0 ? smax(d, .004 - ax, .004) : d; });
const chemise = (end = .30, r2 = .058) => P('chemise', M.shirt, BB.coat, (x, y, z) => { const ax = abs(x), a = armLen(ax, y); let sl = min(cap(ax, y, z, S, E, .050, r2), cap(ax, y, z, E, W, r2, r2 - .006)) - .010 * g(a, end - .08, .07); sl = smax(sl, a - end, .008); let d = smin(torsoF(ax, y, z) - .006, sl, .04); d = smax(d, 1.1 - y, .01); d = smax(d, y - 1.40 - ss(.05, .13, ax) * .05, .008); return d + armFold(x, y, z, .007) * ss(-.02, .06, a); }, { h: .0085 });
const shawl = (ends = 1) => P('shawl', M.shawl, [-.36, .95, -.26, .36, 1.52, .26], (x, y, z) => {
  const ax = abs(x); let d = smin(torsoF(ax, y, z) - .030, cap(ax, y, z, [S[0] - .015, S[1] - .01, S[2]], E, .058, .066), .05); d += .007 * ridge(ax * 9 - y * 14, z * 8, y * 4) + .004 * ridge(ax * 20 - y * 20, z * 9, 3); const lo = z > 0 ? 1.24 + (.16 - ax) * -.35 : 1.13 + ax * .55; d = smax(d, lo + .012 * sin(x * 40) - y, .008); d = smax(d, y - 1.475, .01); if (z > 0) d = smax(d, (y - 1.24) * .30 - .004 - ax, .008); d = smax(d, armLen(ax, y) - .165, .01);
  if (ends) { d = smin(d, sph(x, y, z, 0, 1.235, .140, .026), .02); d = smin(d, cap(x, y, z, [.01, 1.23, .142], [.055, 1.07, .125], .016, .030) + .005 * ridge(x * 40, y * 5, z * 20), .012); d = smin(d, cap(x, y, z, [-.01, 1.23, .142], [-.045, 1.09, .128], .015, .027) + .005 * ridge(x * 40 + 5, y * 5, z * 20), .012); } return smax(d, -(torsoF(ax, y, z) - .008), .003); }, { h: .0085 });
const apronP = () => skirtP(M.apron, .24, .37, { name: 'apron', off: .017, only: (x, y, z, a) => max(abs(a) - .80, y - 1.075) });

// closed hanging shell (smock, shirt tails): folds deepen toward an uneven hem
const hang = (mat, y0, flare, o = {}) => { const L = loft([[y0 - .06, .20 + flare, .14 + flare * .8, .17 + flare], [.86, .200 + flare * .45, .142 + flare * .35, .172 + flare * .45], [1.00, .188, .130, .146], [1.09, .172, .122, .128]]);
  return P(o.name || 'hang', mat, [-.44, y0 - .09, -.42, .44, 1.13, .40], (x, y, z) => { const a = atan2(x, z), k = ss(1.03, y0 + .05, y), sg = o.seed || 0; let d = L(x, y, z, 0, true) + k * (.020 * sin(a * 7 + sg + 2.6 * noise(x * 4 + sg, y * 2, z * 4)) + .014 * ridge(x * 7 + sg, y * 1.8, z * 7) + .006 * ridge(x * 17, y * 4, z * 17)); d = abs(d + .005) - .0072; d = smax(d, y0 + .022 * sin(a * 2 + sg) + .014 * noise(a * 5, sg, 0) - y, .006); d = smax(d, y - (o.top || 1.075), .006); if (o.slit) d = smax(d, .006 + (.07 * k) - abs(abs(x) < .1 && z > 0 ? x : 1), .004); return d; }, { h: .0088, mode: 'skirt' }); };
// cloak over the shoulders and the back, arms stay free in front
const cape = (mat, y0, o = {}) => { const L = loft([[y0 - .05, .33, .20, .33], [.95, .31, .19, .29], [1.20, .285, .17, .215], [1.34, .262, .145, .165], [1.43, .185, .105, .125], [1.50, .085, .075, .085, -.02]]);
  return P('cape', mat, [-.42, y0 - .08, -.42, .42, 1.56, .22], (x, y, z) => { const a = atan2(x, -z), k = ss(1.42, .9, y); let d = L(x, y, z, 0, true) + k * (.022 * sin(a * 8 + 2.2 * noise(x * 4, y * 1.6, z * 4)) + .014 * ridge(x * 8, y * 1.5, z * 8)); d = abs(d + .004) - .0085; d = smax(d, y0 + .03 * sin(a * 3 + 1) + .02 * x - y, .008); d = smax(d, y - 1.505, .008); return smax(d, z - .055 + .10 * k - (y > 1.36 ? (y - 1.36) * 1.2 : 0), .010); }, { h: .0092, mode: 'cape' }); };
const hoodDown = mat => P('hoodDown', mat, [-.2, 1.34, -.24, .2, 1.56, .10], (x, y, z) => smin(ell(x, y, z, 0, 1.445, -.115, .125, .055, .075), max(abs(hypot(x, (z + .02) * .9) - .092) - .022, abs(y - 1.475 + z * .2) - .026), .03) + .006 * ridge(x * 12, y * 16, z * 12), { h: .0085 });
const suspender = (sx, off = .026) => band((x, y, z) => torsoM(abs(x), y, z), off, (x, y, z) => x - sx * (.085 + (z < 0 ? .5 : 0) * (1.35 - y) * .35), .016, M.leather, { name: 'susp' });
export const BODIES = {
  // THE BEARER: very loose shirt blousing over a sash, billowing sleeves, shirt tails out behind, breeches
  bearer: () => [hands(1.02), forearms(.42), chestSkin(torsoM), collar(M.shirt, .078, 1.425, 1.492, { gap: .05, lean: .55 }), shirt([.066, .078, .050, .50], { puff: .046, v: 1.24, blouse: .034, bf: .0060 }), hang(M.shirt, .78, .058, { seed: 2, top: 1.05 }), sash(torsoM, .036, M.accent), breeches(.020), stockings(), ...shoes()],
  // peasant smock to mid-thigh, rope belt
  smock: () => [hands(1.02), forearms(.44), chestSkin(torsoM), shirt([.068, .072, .052, .50], { puff: .022, v: 1.33, blouse: .024, bf: .010 }), hang(M.shirt, .66, .075, { seed: 5 }), band((x, y, z) => torsoM(abs(x), y, z), .040, (x, y, z) => y - 1.055 - .01 * sin(x * 9), .012, M.leather, { name: 'rope' }), trousers(.07, .020, .080), stockings(), clogs()],
  // ragged: one sleeve rolled high, the other hanging, one brace, frayed trousers of unequal length
  ragged: () => [hands(1), forearms(.18), chestSkin(torsoM), P('shirt', M.shirt, BB.coat, (x, y, z) => { const ax = abs(x), a = armLen(ax, y), end = x > 0 ? .24 : .47; let sl = smax(min(cap(ax, y, z, S, E, .062, .066), cap(ax, y, z, E, W, .066, .056)) - .012 * g(a, end - .06, .06), a - end - .012 * sin(z * 60), .008); let d = smin(torsoM(ax, y, z) - .017 - .020 * g(y, 1.12, .10), sl, .045); d = smax(d, 1.05 - y, .01); d = smax(d, .070 - hypot(x, z + .024), .010); d = smax(d, y - 1.505, .01); d += armFold(x, y, z, .009) * ss(-.02, .06, a) + bodyFold(x, y, z, .010) * ss(.06, -.02, a - .02); if (z > 0) d = smax(d, (y - 1.20) * .34 - abs(x - .015), .008); return d; }, { h: .0085 }), suspender(1), P('trousers', M.legs, BB.legs, (x, y, z) => { const ax = abs(x), hem = x > 0 ? .30 : .14; let d = smin(torsoM(ax, y, z) - .020, min(cap(ax, y, z, [.097, .90, -.005], [.107, .48, .004], .110, .080), cap(ax, y, z, [.107, .48, .004], [.113, .07, -.012], .080, .084)), .035); d = smax(d, y - 1.095, .008); d = smax(d, hem + .022 * sin(z * 46 + x * 60) - y, .006); d += legFold(x, y, z, .008) * ss(1.06, .98, y); return smax(d, -cap(ax, y, z, [.113, .42, -.004], [.113, .0, -.012], .058, .070), .004); }, { h: .009 }), stockings(.002, M.skin), ...shoes().slice(0, 1)],
  // travelling cloak / greatcoat silhouettes
  cloaked: () => [hands(1), chestSkin(torsoM), cravat(), vest(.01, .95), shirt([.06, .058, .048, .50], { v: 1.30 }), cape(M.coat, .60), hoodDown(M.coat), breeches(.016), stockings(), ...shoes().slice(0, 1)],
  greatcoat: () => [hands(1), chestSkin(torsoM), P('scarf', M.accent, [-.14, 1.38, -.16, .14, 1.54, .14], (x, y, z) => max(abs(hypot(x, (z + .02) * .92) - .080) - .018 - .006 * ridge(x * 10, y * 30, z * 10), abs(y - 1.478 + z * .25) - .030), { h: .007 }), upperCoat(M.coat, torsoM, .042, [.074, .070, .064, .54], { open: y => max(1.12 - y, 0) * .25, y0: 1.0, fold: 1.7 }), hang(M.coat, .34, .10, { seed: 3, slit: 1, top: 1.10 }), P('capelet', M.coat, [-.36, 1.10, -.26, .36, 1.52, .24], (x, y, z) => { const ax = abs(x), a = armLen(ax, y); let d = smin(torsoM(ax, y, z) - .058, cap(ax, y, z, S, E, .082, .090), .05) + .008 * ridge(x * 9, y * 5, z * 9); d = abs(d) - .008; d = smax(d, (z > 0 ? 1.22 : 1.20) + .012 * sin(x * 22) - y, .008); d = smax(d, a - .19, .01); return smax(d, y - 1.50, .01); }, { h: .009 }), breeches(.014), stockings(.012, M.leather), ...shoes().slice(0, 1)],
  womanCloak: () => [hands(.86), forearms(.30, .86), chestSkin(torsoF, 0), chemise(.42, .058), bodice(), cape(M.shawl, .56), hoodDown(M.shawl), skirtP(M.skirt, .06, .385), womanShoes()],
  // working man: open shirt, sleeves rolled above the elbow, open waistcoat, wide striped trousers, clogs
  worker: () => [hands(1.05), forearms(.20, 1.06), chestSkin(torsoM), shirt([.060, .062, .06, .27], { roll: 1, v: 1.22, bf: .003 }), vest(.045), P('neckerchief', M.accent, [-.12, 1.36, -.12, .12, 1.52, .13], (x, y, z) => { let d = max(abs(hypot(x, (z + .02) * .92) - .067) - .011 - .004 * ridge(x * 10, y * 36, z * 10), abs(y - 1.462 + z * .32) - .022); d = smin(d, sph(x, y, z, .012, 1.425, .066, .017), .01); return smin(d, min(cap(x, y, z, [.012, 1.42, .072], [.045, 1.37, .098], .009, .015), cap(x, y, z, [.012, 1.42, .072], [-.012, 1.365, .100], .009, .014)), .006); }, { h: .006 }), trousers(.10), stockings(), clogs()],
  // shirt-sleeved man: full sleeves, sash, breeches, stockings
  shirtman: () => [hands(1), forearms(.40), chestSkin(torsoM), shirt([.060, .066, .046, .505], { puff: .022, v: 1.27 }), sash(torsoM, .022, M.accent), breeches(.017), stockings(), ...shoes()],
  // artisan / bourgeois: long coat, waistcoat, cravat
  coatman: () => [hands(1), chestSkin(torsoM), cravat(), collar(M.coat, .072, 1.43, 1.505, { gap: .035, lean: .4 }), vest(.004, .95), upperCoat(M.coat, torsoM, .032, [.062, .060, .052, .52], { open: y => .055 + max(y - 1.30, 0) * .22 + max(1.15 - y, 0) * .30, y0: 1.0 }), tails(M.coat, .52, 1.10, .075, { gap: .075, cut: .32 }), cuffs(M.coat, .42, .50, .062), breeches(.014), stockings(), ...shoes()],
  // carmagnole: short jacket, trousers
  jacket: () => [hands(1.03), chestSkin(torsoM), shirt([.05, .05, .045, .3], { v: 1.28, bf: .002 }), P('neckerchief', M.accent, [-.12, 1.38, -.12, .12, 1.52, .13], (x, y, z) => smin(max(abs(hypot(x, (z + .02) * .92) - .066) - .010 - .004 * ridge(x * 10, y * 36, z * 10), abs(y - 1.466 + z * .28) - .020), sph(x, y, z, 0, 1.43, .062, .017), .012), { h: .006 }), vest(.01, .99), upperCoat(M.coat, torsoM, .034, [.064, .063, .056, .50], { open: y => .06 + max(y - 1.32, 0) * .2, y0: .93, fold: 1.25 }), collar(M.coat, .074, 1.43, 1.50, { gap: .04, lean: .5 }), trousers(.09, .016, .078), stockings(), clogs()],
  // blacksmith: leather apron, bare forearms
  smith: () => [hands(1.12), forearms(.17, 1.14), chestSkin(torsoM), shirt([.062, .064, .06, .24], { roll: 1, v: 1.20 }), P('bib', M.leather, [-.26, .38, -.2, .26, 1.36, .3], (x, y, z) => { const t = torsoM(abs(x), y, z) - .030; let d = y > 1.0 ? t : lerp(hypot(x * .8, max(z, -.02)) - .165 - (1 - y) * .06, t, ss(.88, 1.0, y)); d = abs(d + .004 + .005 * ridge(x * 6, y * 5, z * 6)) - .0078; d = smax(d, .45 - y, .006); d = smax(d, y - 1.33, .006); d = smax(d, abs(x) - lerp(.19, .10, ss(1.06, 1.25, y)), .008); return smax(d, -z - .02, .006); }, { h: .0085, mode: 'skirt' }), band((x, y, z) => torsoM(abs(x), y, z), .034, (x, y, z) => y - 1.07, .012, M.leather, { name: 'tie' }), breeches(.016), stockings(), ...shoes().slice(0, 1)],
  woman: () => [hands(.86), forearms(.24, .86), chestSkin(torsoF, 0), chemise(), bodice(), shawl(), skirtP(M.skirt, .07, .375), apronP(), womanShoes()],
  woman2: () => [hands(.88), forearms(.40, .86), chestSkin(torsoF, 0), chemise(.46, .056), bodice(), shawl(0), skirtP(M.skirt, .10, .36), sash(torsoF, .020, M.accent), womanShoes()],
  soldier: () => soldier(M.white),
  garrison: () => soldier(M.shoe),
};
