// CITY module: Paris 1789, Rue Saint-Antoine, courtyard, ground, and the thousands of torches of T7.
import * as THREE from 'three'; import { ENV, initEnv, updateEnv } from './city/mat.js'; import { paris } from './city/paris.js'; import { street } from './city/street.js'; import { ground } from './city/ground.js'; import { torches, glowMap } from './city/torches.js'; import { smooth, lerp } from './lib/noise.js';
export async function create(ctx) {
  const group = new THREE.Group(), t0 = performance.now(); initEnv(ctx);
  const p = paris(), s = street(), g = ground(), T = torches(p.streets, p.squares); ENV.uGlow.value = glowMap(p.streets, p.squares); group.add(p.group, s.group, g, T.mesh);
  group.userData = { chimneys: [...s.chim, ...p.chim], tris: { paris: p.tris, street: s.tris, torches: T.count } }; group.traverse(o => { if (o.isMesh) { o.updateMatrixWorld(); if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); } }); for (const o of s.group.children) o.geometry?.computeBoundingBox();
  console.log('city', JSON.stringify(group.userData.tris), 'chimneys', group.userData.chimneys.length, Math.round(performance.now() - t0) + 'ms');
  const chunks = p.group.children.filter(o => o.name === 'chunk'), far = p.group.children.filter(o => o.name !== 'chunk');
  // static culling per segment: what the camera can never see
  const zmax = { T2: 84, T3: 84, T4: 70, T5: 10, T7: 130, S2: 30, S3: 30 };
  return { group, streets: p.streets, squares: p.squares, enter(shot) { const m = zmax[shot.id] ?? 1e9; for (const o of chunks) o.visible = o.geometry.boundingSphere.center.z < m; for (const o of far) o.visible = true; T.mesh.visible = shot.id === 'T7'; for (const o of s.group.children) { const b = o.geometry?.boundingBox; o.visible = !(/^T[57]$/.test(shot.id) && b && b.min.z > 88); } },
    update(time, c) { updateEnv(time, c); const id = time.shot.id, t = time.st; ENV.uGlowK.value = 0; ENV.uWet.value = 0;
      if (id === 'T7') { const k = smooth(24.6, 28.8, t); ENV.uLamp.value = lerp(.7, 1.55, k); ENV.uLampD.value = lerp(.94, .865, k); ENV.uGlowK.value = 2.5 * smooth(25.3, 29.2, t); T.update(t, c, smooth(25.3, 29.0, t)); }
      else if (id[0] === 'T') { ENV.uLamp.value = id === 'T4' || id === 'T5' ? 0 : .5 * (1 - smooth(9, 13, t)); ENV.uLampD.value = .982; ENV.uWet.value = 1; }
      else { ENV.uLamp.value = id === 'S7' ? 1.5 : 0; ENV.uLampD.value = .9; } } };
}
