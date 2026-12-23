import { THREE, U } from '../core.js'; import { VOLCANOES, LAKE, START } from '../layout.js';
import { makeBaker, heightPrograms, bakeHeight, makeHeightAt, makeFlows, makeSettlements, bakePaths, WATER, VILLAGES } from './geo.js';
import { W, surfacePrograms, bakeSurfaces, terrainMaterials, createTerrain } from './terrain.js'; import { createSky, skyMaterial, createLights, createLake, lakeMaterial, moonDisc } from './sky.js';
import { createTrees, treeMaterials } from './trees.js'; import { createVillages, villageMaterials } from './village.js';
export function createWorld(ctx) {
  const T = [], tick = n => T.push([n, performance.now()]); tick('');
  const bk = makeBaker(ctx.renderer), hp = heightPrograms(ctx, bk), sp = surfacePrograms(bk), tm = terrainMaterials(), sm = skyMaterial(), lm = lakeMaterial(), am = treeMaterials(), vm = villageMaterials();
  { // compilation lancée en parallèle pour tout le module (KHR_parallel_shader_compile)
    const sc = new THREE.Scene(), g = new THREE.PlaneGeometry(1, 1), o = ctx.renderer.getRenderTarget(), t = bk.rt(4); for (const m of [...hp.ms, tm.mat, sm, ...Object.values(sp), ...Object.values(am), ...Object.values(vm), lm, tm.fm]) sc.add(new THREE.Mesh(g, m)); ctx.renderer.setRenderTarget(t); ctx.renderer.compile(sc, ctx.camera); ctx.renderer.setRenderTarget(o); t.dispose(); }
  tick('programmes'); const geo = bakeHeight(ctx, bk, hp); tick('hauteur'); const heightAt = makeHeightAt(geo.H), flows = makeFlows(heightAt), set = makeSettlements(heightAt); tick('villages'); const paths = bakePaths(set, flows); tick('chemins'); bakeSurfaces(ctx, bk, geo, paths, sp); tick('surfaces');
  const terrain = createTerrain(ctx, geo, tm); tick('maillage'); const trees = createTrees(ctx, geo, heightAt, paths, set, terrain, am); tick('arbres'); const vil = createVillages(ctx, set, heightAt, vm); const lake = createLake(ctx, lm), lights = createLights(ctx); createSky(ctx, sm); const glow = sm.uniforms.uGlow.value; tick('reste'); geo.raw.dispose();
  const volcanoes = VOLCANOES.map(v => { let s = 0; for (let k = 0; k < 32; k++) { let m = 0; for (let d = .85; d <= 1.25; d += .04) m = Math.max(m, heightAt(v.x + Math.cos(k * .19635) * v.rc * d, v.z + Math.sin(k * .19635) * v.rc * d)); s += m / 32; } return { ...v, craterY: heightAt(v.x, v.z), rimY: s }; });
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), size = new THREE.Vector2();
  const world = { heightAt, canopyAt: trees.canopyAt, normalAt: (x, z, o) => o.set(heightAt(x - 3, z) - heightAt(x + 3, z), 6, heightAt(x, z - 3) - heightAt(x, z + 3)).normalize(), volcanoes, flows, lake: { ...LAKE, y: WATER }, villages: VILLAGES, moonDisc, perch: { pos: new THREE.Vector3(START.x, heightAt(START.x, START.z), START.z) }, timings: T.slice(1).map((t, i) => [t[0], +(t[1] - T[i][1]).toFixed(0)]),
    update(dt) { const c = ctx.camera, S = ctx.state; lights.update(dt); for (let i = 0; i < 5; i++) { const v = VOLCANOES[i], dx = v.x - c.position.x, dz = v.z - c.position.z, L = Math.hypot(dx, dz) || 1; glow[i].set(dx / L, dz / L, S.volcanoes[i].lava * Math.min(1, 1500 / (L + 400))); } for (let i = 0; i < 5; i++) { W.uLava.value[i] = S.volcanoes[i].lava; W.uHeatV.value[i] = S.volcanoes[i].lit ? 0 : S.volcanoes[i].heat; }
      c.updateMatrixWorld(); pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); fr.setFromProjectionMatrix(pm); W.uPx.value = 2 * Math.tan(c.fov * Math.PI / 360) / (ctx.pipeline?.size[1] || 720);
      const g = heightAt(c.position.x, c.position.z); terrain.update(c.position, fr, g); trees.update(c, fr, g); vil.update(fr); lake.update(dt); } };
  return world;
}
