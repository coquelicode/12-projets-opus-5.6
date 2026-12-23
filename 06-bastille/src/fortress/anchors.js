// PUBLIC ANCHORS of the fortress (owner: fortress agent). World metres, pure functions of the GLOBAL time t (s). Import freely.
import { L } from '../layout.js'; import { EV, curve } from '../path.js'; import { clamp, smooth } from '../lib/noise.js';

// ---------------------------------------------------------------- the giant drawbridge
const LEN = L.BRIDGE_LEN, HW = L.BRIDGE_W / 2, HZ = L.BRIDGE_HINGE_Z, LEAN = .030, UP = Math.PI / 2 - LEAN;
// side = -1 (left, x<0) / +1 (right). Fraction of the load each corner has lost before the fall starts
const jolt = (e, w, d) => e <= 0 ? 0 : 1 - Math.exp(-e * d) * Math.cos(e * w); // overshooting drop, then shudder
const A1 = .070, B1 = .012;                                                    // left corner drops ~4 deg when its chain snaps
// the fall: lean from the vertical (deg). It hangs over us for a full second, then comes down with all its weight. The last key (after the slam) only keeps the speed up at the impact
const LEAN_K = curve([[15.25, (LEAN + .055) * 57.29578], [EV.fall, (LEAN + .055) * 57.29578 + .25], [15.9, 7.2], [16.3, 15], [16.7, 32.5], [17.0, 56], [17.2, 78], [EV.slam, 90], [17.4, 102.5]]);
const hop = (e, d, h) => e < 0 || e > d ? 0 : 4 * h * (e / d) * (1 - e / d);
function mean(t) {
  if (t < EV.fall) return UP - (A1 + B1) / 2 * jolt(t - EV.chainL, 26, 6) - Math.max(0, .055 + .25 / 57.29578 - (A1 + B1) / 2) * smooth(EV.chainR, EV.fall, t) + .0016 * Math.sin(t * 9) * smooth(EV.chainL - 1.2, EV.chainL, t);
  if (t < EV.slam) { const e = t - EV.fall, k = Math.min(1, e / .15) * (1 - smooth(16.6, 17.2, t)); return Math.max(0, (90 - LEAN_K(t)) / 57.29578 + k * (.0016 * Math.sin(e * 47) + .0011 * Math.sin(e * 83))); } // with the hinge grinding
  const e = t - EV.slam; return hop(e, .60, .052) + hop(e - .60, .24, .008) + .0016 * Math.sin(e * 70) * Math.exp(-e * 5);
}
/** angle of the deck (rad): ~PI/2 raised, 0 lowered. */
export const bridgeAngle = t => mean(t);
/** twist: extra angle of the right edge (+) / left edge (-) around the mean. */
export function bridgeTwist(t) {
  const a = (A1 - B1) / 2 * jolt(t - EV.chainL, 26, 6), rel = t < EV.chainR ? 1 : 1 - .75 * smooth(EV.chainR, EV.chainR + .35, t); let w = a * rel; w += t > EV.chainR ? .010 * Math.sin((t - EV.chainR) * 31) * Math.exp(-(t - EV.chainR) * 4) : 0;
  if (t < EV.slam) return w * (1 - .85 * smooth(EV.fall + .3, EV.slam, t)); const e = t - EV.slam; return .0055 * Math.exp(-e * 9) * Math.cos(e * 40) * (1 - smooth(.6, .9, e));
}
/** world position of a point of the deck. x in [-4.2,4.2], z = distance from the hinge [0,14], y = height above the walking surface (deck is ~0.75 thick, y in [-.75,0]) */
export function deckPoint(x, z, t, y = 0) { const a = mean(t) + bridgeTwist(t) * x / HW, s = Math.sin(a), c = Math.cos(a); return [x, z * s + y * c, HZ + z * c - y * s]; }
/** the falling edge (tip): centre, left, right corners */
export const bridgeTip = t => deckPoint(0, LEN, t);
export const bridgeTipL = t => deckPoint(-HW, LEN, t), bridgeTipR = t => deckPoint(HW, LEN, t);
export const BRIDGE = { len: LEN, halfW: HW, hingeZ: HZ, thickness: .75, massTons: 32, slam: [[-HW, 0, HZ + LEN], [HW, 0, HZ + LEN]] /* line of the impact on the abutment */ };

// ---------------------------------------------------------------- chains : from the wall (hole) to an iron ring near the tip of the deck
export const CHAINX = 3.75;
export const chainWall = side => [side * CHAINX, 20.4, L.WALL_Z + .12];
export const chainRing = (side, t) => deckPoint(side * CHAINX, LEN - .35, t, .10);
/** where / when each chain bursts (sparks, rust dust): */
/** fraction of the chain (from the wall) where it bursts: close to the deck, so that a long free end whips out of the wall towards us */
export const BREAK_AT = side => side < 0 ? .80 : .90;
const brk = side => { const a = chainWall(side), b = chainRing(side, (side < 0 ? EV.chainL : EV.chainR) - 1e-3); return a.map((v, i) => v + (b[i] - v) * BREAK_AT(side)); };
export const CHAIN_BREAK = [{ side: -1, t: EV.chainL, p: brk(-1) }, { side: 1, t: EV.chainR, p: brk(1) }];
/** places of the wall that shed dust / grit when a chain bursts and during the fall [x,y,z] */
export const WALL_DUST = [[-CHAINX, 20, -2.8], [CHAINX, 20, -2.8], [-4.9, 14.3, -2.5], [0, 14.5, -2.4], [4.9, 14.3, -2.5], [-2.6, 23.5, -2.6], [2.6, 23.5, -2.6]];

// ---------------------------------------------------------------- tower-top cannons (EV.cannon[i]) : muzzles poke out of embrasures; smoke rolls down the wall below
const tw = (side, deg, r = 6.55, y = 27.12) => { const a = deg * Math.PI / 180, d = [side * Math.cos(a), 0, Math.sin(a)]; const n = Math.hypot(d[0] * .75, -.10, d[2]); return { muzzle: [side * L.TOWER_X + d[0] * r, y, L.TOWER_Z[0] + d[2] * r], dir: [d[0] * .75 / n, -.10 / n, d[2] / n], breech: [side * L.TOWER_X + d[0] * (r - 2.4), y + .1, L.TOWER_Z[0] + d[2] * (r - 2.4)] }; };
export const TOWER_GUNS = [
  { t: EV.cannon[0], where: 'left tower, gate side', ...tw(-1, 116) }, { t: EV.cannon[1], where: 'right tower, front', ...tw(1, 90) },
  { t: EV.cannon[2], where: 'curtain, right of centre', muzzle: [2.8, 27.12, -2.1], dir: [.03, -.10, .994], breech: [2.8, 27.2, -4.5] }, { t: EV.cannon[3], where: 'left tower, outer side', ...tw(-1, 64) },
];
/** angles (deg, tower-local, 90 = +Z, 0 = outward) of the embrasures of the front towers. The one at 90 deg on the LEFT tower is the wide gap the camera flies through in T7. */
export const TOWER_EMB = [-98, -72, -46, -20, 8, 36, 64, 90, 116, 140];

// ---------------------------------------------------------------- gate, passage, roof
export const GATE = { halfW: L.GATE_W / 2, spring: L.GATE_H - L.GATE_W / 2, h: L.GATE_H, z0: L.WALL_Z, z1: L.PASSAGE_END_Z, portcullisZ: -3.65, portcullisTip: 8.7, doorLeafX: 3.75 /* open leaves lie along the walls beyond |x| = 3.75, z -7.9..-4 */ };
export const ROOF = { stairhead: { x0: -12.35, x1: -10.65, z0: -2.75, z1: -.55, y: L.TERRACE_Y }, platform: { x0: -13.5, x1: -9.5, z0: -10.5, z1: -8.0, y: L.PLATFORM.y }, platformSteps: { x0: -12.6, x1: -10.4, z0: -8.0, z1: -6.45 }, sentryBox: [14.7, -8.9, 1.05], stairTurrets: [[9.3, -30.2, 1.65], [-9.3, -30.2, 1.65], [9.3, -66.2, 1.65], [-9.3, -66.2, 1.65]] };
