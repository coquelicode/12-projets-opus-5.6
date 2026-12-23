// Timber lobby in front of the stair door: a boarded screen on its court side, posts, braces, a plank roof. Close and dark: it swallows the frame as the camera turns in (T5 -> T6 joint). Static.
import * as THREE from 'three'; import { L } from '../layout.js'; import { rng } from '../lib/noise.js'; import { Geo, world } from './geo.js'; import { wood, iron } from './stone.js';
export function buildPorch(root) {
  const G = new Geo(), I = new Geo(), rnd = rng(5150), D = L.STAIR_DOOR, X0 = -L.GATE_W / 2 - .02, X1 = -2.25, ZB = D.z0 - .75, ZF = D.z1 + .75, H = 4.3; const up = (s, y, d) => [y, s + d], alX = (s, y, d) => [s, y + d], alZ = (s, y, d) => [d, s + y], B = (b, m, seed, o = {}) => G.block(world, b, { seed, r: .014, chips: 3, chipMax: .06, rough: .006, ao: .55, m, ...o });
  const nb = 8; for (let k = 0; k < nb; k++) { const w = (X1 - X0) / nb; B([X0 + w * k + .003, X0 + w * (k + 1) - .003, .04 + rnd() * .03, H + .1, ZB - .05, ZB + .02 + rnd() * .012], up, 2000 + k); }
  for (const [x, z] of [[X1, ZB]]) /* no front post: the bearer runs there */ B([x - .13, x + .13, .02, H + .22, z - .13, z + .13], up, 2020 + z, { chips: 6, chipMax: .09 });
  for (const y of [.18, 2.1, H - .16]) B([X0, X1, y, y + .22, ZB + .02, ZB + .17], alX, 2030 + y); B([X1 - .14, X1 + .14, H, H + .30, ZB - .35, ZF + .35], alZ, 2040, { chips: 6, chipMax: .09 }); for (const z of [ZB, -9.4, ZF]) B([X0, X1 + .1, H + .02, H + .24, z - .10, z + .10], alX, 2050 + z);
  const nr = 9; for (let k = 0; k < nr; k++) { const w = (ZF - ZB + .6) / nr, z = ZB - .3 + w * k; B([X0, X1 + .32, H + .25, H + .31, z + .003, z + w - .003], alX, 2060 + k); }
  for (const [z, s] of [[ZB, 1]]) G.block((u, v, d) => [X1 + d, H - 1.1 + u * .72 + v * .70, z + s * (.05 + u * .70 - v * .72)], [0, 1.5, -.08, .08, -.07, .07], { seed: 2080 + z, chips: 3, chipMax: .05, r: .012, m: (u, v, d) => [u, v + d], ao: .6 });
  G.block((u, v, d) => [X0 + u * .70 + v * .72, H - 1.25 + u * .72 - v * .70, ZF + d], [0, 1.75, -.09, .09, -.10, .10], { seed: 2085, chips: 4, chipMax: .06, r: .014, m: (u, v, d) => [u, v + d], ao: .6 }); // bracket from the wall under the front joist
  for (const y of [.9, 3.1]) I.block(world, [X0, X1 - .1, y, y + .09, ZB + .03, ZB + .052], { seed: 2090 + y, seg: 1, r: .004, chips: 0, rough: .003, ao: .6 });
  for (const [g, m, n] of [[G, wood({ PASSAGE: 1 }), 'porch'], [I, iron(), 'porchIron']]) { const o = new THREE.Mesh(g.build(), m); o.castShadow = o.receiveShadow = true; o.name = n; root.add(o); }
}
