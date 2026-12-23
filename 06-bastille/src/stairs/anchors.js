// PUBLIC ANCHORS of the spiral stair set (T6). h = heading of path.js (position = (-R cos h, y(h), -R sin h)), climbs with h.
import { L } from '../layout.js'; import { curve, hero } from '../path.js';
const S = L.STAIR; export const yOf = h => (h + Math.PI / 2) / (2 * Math.PI) * S.risePerRev;
export const at = (h, r, dy = 0) => [-r * Math.cos(h), yOf(h) + dy, -r * Math.sin(h)];
export const hOf = t => hero('stair', t).h;
/** arrow slits: h = position along the stair, y0..y1 = inner opening */
export const SLITS = [-.55, .62, 1.72, 2.82, 3.92, 4.95].map(h => ({ h, y0: yOf(h) + 1.05, y1: yOf(h) + 3.02, w: 1.10, wOut: .17 }));
/** where the slits throw their light on the opposite wall (h, y centre) */
export const PATCHES = SLITS.map(s => ({ h: s.h + .50, y: yOf(s.h + .50) + 2.25 }));
/** the hatch at the head of the stair: no roof any more above h = OPEN, wall cut down to a sill, sunset sky */
export const OPEN = 4.75;
export const DOOR = { h0: 5.32, h1: 8.00, y0: yOf(6.1) + .92, y1: yOf(6.1) + 12 };
/** sun of the set: sweeps round the tower with the torch (a day in 3 s), always slightly ahead of the bearer, ends straight in the doorway */
export const sunH = curve([[21.2, -.75], [21.75, -.35], [22.1, .72], [22.45, 1.78], [22.8, 2.88], [23.15, 3.95], [23.45, 5.0], [23.75, 6.1], [24.3, 6.6]]);
export const sunEl = curve([[21.2, .16], [21.8, .24], [22.4, .62], [22.8, .60], [23.2, .34], [23.6, .15], [24.3, .085]]);       // elevation (rad): morning -> noon -> sunset
export const sunCol = curve([[21.3, [.62, .74, 1.0]], [21.8, [.80, .88, 1.0]], [22.3, [1, .97, .90]], [22.7, [1, .90, .70]], [23.05, [1, .68, .32]], [23.45, [1, .46, .16]], [23.8, [1, .34, .10]], [24.3, [1, .36, .12]]]);
export const sunInt = curve([[21.45, 0], [21.6, 3], [21.95, 14], [22.4, 24], [22.9, 20], [23.4, 17], [23.9, 16], [24.3, 14]]);
/** share of the sun given to the haze (god rays) */
export const airK = curve([[21.2, .30], [22.2, .12], [23.1, .15], [23.35, .10], [23.6, .015], [24.3, .01]]);
/** luminance of the sky seen through the slits / doorway */
export const skyLum = curve([[21.2, .03], [21.5, .12], [21.85, 3.0], [22.4, 5.5], [23, 4], [23.4, 2.8], [23.8, 2.1], [24.3, 2.0]]);
