// Fortress plan shared by the fortress sub-modules (and readable by others: walkable zones, embrasures).
import { L } from '../layout.js';
export const R = L.TOWER_R, TY = L.TERRACE_Y;
export const PLAN = {
  court: { x: 5.5, z0: -13, z1: -66 },         // inner court (open well) : NOT walkable at terrace level
  cross: { z0: -40, z1: -46 },                 // transverse building (terrace level roof) between both courts
  backZ: -72,
  frontEmbrasures: [-5.55, -2.8, 0, 2.8, 5.55],  // x of the cannon embrasures of the front curtain (z=-3)
  frontEmbrasureW: 1.45, frontSill: 26.45,
  parapetD: 0.55,                              // the parapet projects this far beyond the wall face, its inner face is flush with it
};
// tower radius with a slight batter
export const towerR = y => R + 0.026 * Math.max(0, 14 - y) + 0.05 * Math.max(0, -1 - y);
// exterior arcs (angles measured from +X of the mirrored tower toward +Z)
const aF = Math.PI - Math.asin(3 / R), aS = Math.PI / 2 + Math.asin(2 / R);
export const TOWERS = [];
L.TOWER_Z.forEach((z, i) => { for (const side of [1, -1]) TOWERS.push({ i, side, x: side * L.TOWER_X, z, a0: i === 3 ? -aF : -aS, a1: i === 0 ? aF : aS }); });
