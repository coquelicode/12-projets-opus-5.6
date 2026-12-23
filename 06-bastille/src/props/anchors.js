// PUBLIC ANCHORS (owner: city & props agent). World metres. Pure functions of (lt, shot). Import freely.
import { L } from '../layout.js'; import { clamp, smooth, lerp } from '../lib/noise.js';

// seconds elapsed in the (slow-motion aware) world since cue `lt=c`. Negative before the cue.
export const since = (lt, shot, c) => (shot && shot.simTime ? shot.simTime(lt) - shot.simTime(c) : lt - c);
const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };

// ---------------------------------------------------------------- iron ball: muzzle -> wall
export const BALL_R = 0.066;
const M = [1.0, 1.30, 34.0], I = [5, 9, -3], SAG = 0.45;
const path = s => [lerp(M[0], I[0], s), lerp(M[1], I[1], s) + 4 * SAG * s * (1 - s), lerp(M[2], I[2], s)];
export function cannonballS(lt, shot) { // 0 at the muzzle, 1 at the wall. fast exit, slow-motion float, acceleration into the wall
  const u = clamp((lt - shot.fire) / (shot.impact - shot.fire)); return u + 0.42 * Math.sin(2 * Math.PI * u) / (2 * Math.PI);
}
export function cannonballPos(lt, shot) { return path(cannonballS(lt, shot)); }            // [x,y,z]
export function cannonballDir(lt, shot) { const s = cannonballS(lt, shot), e = 1e-3; const a = path(s - e), b = path(s + e); return norm(b.map((v, i) => v - a[i])); }

// ---------------------------------------------------------------- besiegers' cannon (Gribeauval 12-pounder), S5 hero
const DIR = norm([I[0] - M[0], I[1] - M[1] + 4 * SAG, I[2] - M[2]]), PITCH = Math.asin(DIR[1]), YAW = Math.atan2(DIR[0], -DIR[2]); // yaw>0 = toward +x
export const CANNON = {
  muzzle: M,                       // centre of the bore at rest (before the shot)
  dir: DIR,                        // unit vector of the shot
  pitch: PITCH, yaw: YAW,          // ~13.8 deg up, ~6 deg toward +x
  touchHole: [M[0] - DIR[0] * 1.93 + 0, M[1] - DIR[1] * 1.93 + 0.155, M[2] - DIR[2] * 1.93], // vent on top of the breech: linstock tip goes here
  breech: [M[0] - DIR[0] * 2.25, M[1] - DIR[1] * 2.25, M[2] - DIR[2] * 2.25],  // cascabel knob
  length: 2.25, wheelR: 0.74, halfTrack: 0.78,   // wheels at +-0.78 from the axis; wheel bottom y=0
  axle: [M[0] - DIR[0] * 1.2, 0.74, M[2] - DIR[2] * 1.2],  // wheel axle centre at rest
  trailEnd: [M[0] - Math.sin(YAW) * 3.9, 0.12, M[2] + Math.cos(YAW) * 3.9],    // end of the trail on the ground
  // S6/S7/S1..: position of the hero gun when it is pushed aside so that the crowd can charge (x,z of the axle, yaw)
  parked: { x: 10.5, z: 30, yaw: -0.25 },
};
// recoil of the hero gun. e = world seconds since the shot. back = metres along -dir (horizontal, toward +Z), rock = pitch of the whole carriage (rad, muzzle up)
export function recoil(e) {
  if (e <= 0) return { back: 0, rock: 0, wheel: 0 };
  const back = 1.25 * (1 - Math.exp(-e * 7.5)) - 0.10 * smooth(0.55, 1.6, e);
  const rock = 0.10 * Math.exp(-e * 5) * Math.sin(Math.min(e * 15, 60)) * smooth(0, .03, e);
  return { back, rock, wheel: back / 0.74 };
}
// world muzzle at a given time (follows the recoil): for smoke wisps leaking from the bore after the shot
export function cannonMuzzle(lt, shot) { const b = shot.fire == null ? 0 : recoil(since(lt, shot, shot.fire)).back; return [M[0] - Math.sin(YAW) * b, M[1], M[2] + Math.cos(YAW) * b]; }
// two more guns, further back in the courtyard: {x,z = wheel axle, yaw (0 = aims -Z), muzzle}
export const CANNONS_BACK = [{ x: -12.5, z: 41.5, yaw: 0.16 }, { x: 13.5, z: 43, yaw: -0.2 }].map(c => ({ ...c, pitch: 0.12, muzzle: [c.x + Math.sin(c.yaw) * 1.19, 1.05 + 0.144, c.z - Math.cos(c.yaw) * 1.19] }));

// ---------------------------------------------------------------- rampart guns (iron, on truck carriages) aiming +Z, fire at lt = shot.cannonFire
export const RAMPART = [2.8, -2.8, -5.55].map((x, i) => ({
  x, z: -5.2, hero: i === 0, fires: i === 0,
  muzzle: [x, L.TERRACE_Y + 1.12, -3.55], touchHole: [x, L.TERRACE_Y + 1.36, -5.75], breech: [x, L.TERRACE_Y + 1.18, -6.15],
  dir: norm([-0.02, -0.05, 1]), delay: [0, 1.15, 0.6][i],   // delay after cannonFire for the ones out of frame
}));
export function rampartRecoil(e) { if (e <= 0) return { back: 0, rock: 0 }; return { back: 0.85 * (1 - Math.exp(-e * 8)) - .05 * smooth(.5, 1.4, e), rock: 0.05 * Math.exp(-e * 6) * Math.sin(Math.min(e * 17, 60)) }; }

// ---------------------------------------------------------------- Avancee portal and its chain (S3)
const CDIR = norm([0.17, 1, -1.05]); // from the bridge end up to the portal head
export const CHAIN = {
  cut: [2.5, 3.9, 78],            // the link that gets struck and bursts (axe edge lands here)
  dir: CDIR,                      // unit vector along the taut chain, pointing up to the portal
  head: [2.66, 4.85, 77.0],       // sheave slot in the front face of the portal
  bridge: [1.91, 0.42, 81.65],    // iron ring on the drawbridge deck
  stand: [3.75, 2.55, 77.75],     // top of a timber ledge bolted on the jamb: feet of the axeman (ledge x 2.9..4.7, z 77.0..78.5)
  linkLen: 0.165, normal: [0.42, 0, 0.91], // side facing the camera
};
export const PORTAL = { z0: 75.4, z1: 77.0, halfW: 2.5, h: 5.5, bridgeHinge: [0, 0.05, 77.1], bridgeLen: 4.6, bridgeHalfW: 2.1 };

// ---------------------------------------------------------------- dressing
export const STRAW_CART = { pos: [-9, 0, 22], top: [-9, 2.3, 22], halfLen: 1.7, halfWidth: 0.95 }; // burning cart of straw (add the fire around `top`, base y ~1.0)
export const FLAG = { pole: [11.5, L.TERRACE_Y, -6], top: [11.5, L.TERRACE_Y + 7.6, -6], w: 4.6, h: 3.3 }; // T7 only: right front tower (the bearer is on the left one)

// ================================================================ V2 "ON SUIT UNE TORCHE"
// The four guns of the Bastille that fire at EV.cannon[i] (same order), seen from below as barrels poking out of the crenels. World metres.
const polar = (tx, side, a, y) => { const c = side * Math.cos(a), n = Math.sin(a), R = 6.5; return { muzzle: [tx + c * R, y, -6 + n * R], dir: norm([c, -.05, n]) }; };
export const RAMPART_V2 = [polar(11.5, 1, 1.498, 27.37), polar(-11.5, -1, .556, 27.37), { muzzle: [2.8, 27.37, -2.0], dir: norm([0, -.05, 1]) }, { muzzle: [-2.8, 27.37, -2.0], dir: norm([0, -.05, 1]) }].map((g, i) => ({ ...g, i }));
// solid things for crowd avoidance: [x, z, radius]. street mouth (barricade on the left side, barrels, stalls) then courtyard. |x|<6 is free for z 16..60
export const BARRICADE = { x0: -7.7, x1: -4.3, z0: 82.6, z1: 89.4, h: 2.1 };
export const OBSTACLES = [
  [-6.2, 83.6, 1.7], [-6.2, 86, 1.8], [-6.2, 88.4, 1.7], [6.9, 79.4, .8], [6.9, 93.2, .9], [-7.0, 95.4, .8], [6.9, 86.6, .7], [-7, 76.2, .8],
  [STRAW_CART.pos[0], STRAW_CART.pos[2], 2.3], [CANNONS_BACK[0].x, CANNONS_BACK[0].z + .8, 2.4], [CANNONS_BACK[1].x, CANNONS_BACK[1].z + .8, 2.4],
  [15.5, 23, 2.2], [-17.5, 33, 2.2], [19.5, 34, 1.6], [-19, 48, 2.4], [20, 55, 2.2], [12, 55, 1.4],
];
// buildings (axis-aligned boxes x0,x1,z0,z1): the last houses of the street stop at z = 70.5, nothing between them
export const HOUSES_MOUTH = [[-30, -7.7, 70.5, 80], [7.7, 30, 70.5, 80]];
