// ATMOSPHERE & FX (owner: atmosphere agent). Driven by the global time (time.st). See atmosphere/cues.js (direction), torch.js (THE torch), fire.js, march.js, volume.js, sky.js.
// Knobs, all optional multipliers in shot.fx (default 1): haze, dust (mist / low dust), smoke (optical density of the volumes), veil (dust that swallows everything), rays (sun through the opened gate),
// clouds, fire (flames, sparks, embers), torch (light + halo of the hero torch), flash (cannon light), shadow (contrast of the god rays 0..1), torches (0 = off), papers / birds (false = off),
// res (.5 = volumetrics at half resolution with depth-aware upsampling, 1 = full), wind [x,y,z].
// Reads ctx.modules.crowd: heroTorch(time) -> [x,y,z] | {pos, scale}; torches(time) -> [{pos, scale, seed}] (seed must be stable per torch).
import * as THREE from 'three';
import { bakeNoise } from './atmosphere/noise3d.js'; import { SmokeVolume, NL } from './atmosphere/volume.js'; import { Sky } from './atmosphere/sky.js'; import { March } from './atmosphere/march.js';
import { FireFX } from './atmosphere/fire.js'; import { Papers, Birds, Debris } from './atmosphere/bits.js'; import { SHOTS, generic, WIND, hush, carry } from './atmosphere/cues.js'; import { heroTorch, otherTorches } from './atmosphere/torch.js';
export async function create(ctx) {
  const { renderer: r } = ctx, group = new THREE.Group(), noise = bakeNoise(r); const crowd = () => ctx.modules?.crowd?.torches ? ctx.modules.crowd : ctx.crowd || null;
  const sky = new Sky(ctx, noise), march = new March(ctx, noise), fire = new FireFX(ctx, noise, march.U), papers = new Papers(), birds = new Birds(), debris = new Debris();
  const lights = Array.from({ length: NL }, () => { const l = new THREE.PointLight(0xffffff, 0, 0, 2); l.castShadow = false; group.add(l); return l; });
  group.add(sky.mesh, papers.mesh, birds.mesh, debris.mesh); papers.mesh.visible = birds.mesh.visible = debris.mesh.visible = false;
  const U = march.U, pool = {}, cfgs = {}, V = new THREE.Vector3(), FW = new THREE.Vector3(); let cfg = null, vols = [], cur = null, out = null, W = null;
  const safe = f => { try { return f(); } catch (e) { if (!api._w) { api._w = 1; console.warn('atmosphere/crowd api: ' + e.message); } return null; } };
  const getVol = (d, i) => pool[i + ':' + d.dims.join()] ??= new SmokeVolume(ctx, noise, d);
  function evaluate(time, puffs) { // one pure evaluation of the whole FX state. Puffs only when the volumes are refilled
    const fx = cur.fx || {}, t = time.st; time.cam = ctx.camera.position; W = cfg.at(t); out = { lights: [], flash: [] }; const seg_ = cur.seg; fire.begin(); vols.forEach(v => { v.puffs.n = 0; });
    if (puffs) vols.forEach((v, i) => { if (v.def.near) { v.place(cfg.near(t)); for (const o of vols) if (o !== v) { o.U.hole.value = 1; o.U.nmin.value.copy(v.min); o.U.nmax.value.copy(v.max); } } v.drift.set(WIND[0], -.35, WIND[2]).multiplyScalar((t - 10) * .8); if (seg_ === 'street' || seg_ === 'court') v.drift.z += carry(t, v.def.near); });
    const wind = fx.wind || cfg.wind || [.35, 0, .5], seg = cur.seg || 'street', c = crowd(); heroTorch(seg, t, c?.heroTorch ? () => safe(() => c.heroTorch(time)) : null, fire, out, { cam: ctx.camera.position, wind, cd: 19 * (cfg.cd ?? 1) * (fx.torch ?? 1), px: cfg.pxt?.(t) ?? cfg.px, flare: cfg.flare?.(t) ?? 0, col: cfg.col, glow: (cfg.glowt?.(t) ?? cfg.glow ?? 1.1) * (seg === 'street' ? 1 + 2.5 * Math.max(0, 1 - t / 3) : 1), leak: t < 3 ? .5 : 0 });
    if (cfg.torches && fx.torches !== 0) otherTorches(safe(() => c?.torches?.(time)) || [], t, ctx.camera.position, fire, out, { fwd: ctx.camera.getWorldDirection(FW), wind, dim: 1 - (seg === 'stair' || seg === 'top' ? 0 : hush(t)) });
    cfg.frame?.(t, time, puffs ? vols.map(v => v.puffs) : [], fire, out); fire.end();
    // the cannon flash takes the last slots of the light pool
    out.flash.sort((a, b) => b[3] - a[3]).slice(0, 2).forEach((q, i) => { q[3] *= fx.flash ?? 1; out.lights[NL - 1 - i] = q; });
  }
  const api = {
    group,
    enter(shot) {
      cur = shot; const id = shot.fx?.as || shot.id; cfg = cfgs[id] ??= (SHOTS[id] || generic)(shot, ctx); if (!cfg._s) { cfg._s = 1; cfg.setup?.({ ctx }); } vols = cfg.vols.map(getVol); const nm = cfg.vols.map(d => d.near ? 1 : 0); api._slots = nm;
      const key = (cfg.sparks || []).length + ':' + (cfg.debris || []).length; if (api._key !== key) { api._key = key; fire.setSparks(cfg.sparks || []); debris.set(cfg.debris || []); }
      const fx = shot.fx || {}; papers.mesh.visible = !!cfg.papers && fx.papers !== false; if (cfg.papers) papers.mesh.geometry.instanceCount = cfg.papers; birds.mesh.visible = !!cfg.birds && fx.birds !== false;
    },
    update(time) {
      if (!cfg) return; const fx = cur.fx || {}; evaluate(time, false); debris.update(time.st); if (papers.mesh.visible) papers.update(time.st, ctx); if (birds.mesh.visible) birds.update(time.st, cfg.birds);
      lights.forEach((l, i) => { const q = out.lights[i]; if (q) { l.position.set(q[0], q[1], q[2]); l.color.setRGB(q[4], q[5], q[6]); l.intensity = q[3]; } else l.intensity = 0; });
    },
    prepare(time) {
      if (!cfg) return; const fx = cur.fx || {};
      if (time.sub === 0) { sky.render(time, ctx, { ...W.sky, cov: Math.min(1, W.sky.cov * (fx.clouds ?? 1)), ...fx.sky }); evaluate(time, true); V.set(...ctx.light.sunDir).normalize(); const li = Array.from({ length: NL }, (_, i) => out.lights[i]?.slice(0, 4)); vols.forEach(v => v.fill(V, li)); }
      [0, 1].forEach(s => { const i = api._slots.indexOf(s); march.setVol(s, i < 0 ? null : vols[i], i < 0 ? null : cfg.vols[i].q); }); ctx.renderer.setRenderTarget(null);
    },
    composite(time, c, src, dst) {
      const fx = cur.fx || {}, l = c.light, u = (k, v) => { U[k].value = v; }, s3 = (k, v, m = 1) => U[k].value.set(...v).multiplyScalar(m);
      u('haze', W.haze * (fx.haze ?? 1)); u('hazeH', W.hazeH); u('dust', W.dust * (fx.dust ?? 1)); u('dustH', W.dustH); u('dustF', W.dustF); s3('dustC', W.dustC); s3('dustV', W.dustV || W.dustC); u('inK', W.inK ?? 1); u('ambK', W.ambK ?? 1); s3('hazeC', W.hazeC); u('hazeN', W.hazeN); u('tmax', W.tmax); u('g', W.g); u('smokeW', fx.smoke ?? 1); u('shadowW', fx.shadow ?? 1); u('hazeSun', W.hazeSun ?? .45);
      s3('wind', WIND, -time.st); s3('flC', cfg.col || [1, .45, .17]); s3('veilS', W.veilS || [0, 0, 0]); U.gate.value.set(...(W.gate || [0, 0, 0, 0])); U.gate.value.y *= fx.rays ?? 1; if (fx.gx != null) U.gate.value.x = fx.gx; U.tear.value = W.tear ?? 0; s3('smC', [.93, .915, .895]); U.fl.value.forEach((v, i) => { const q = out.lights[i]; q ? v.set(q[0], q[1], q[2], q[3] * (q[6] > .5 ? .35 : 1)) : v.set(0, 0, 0, 0); });
      s3('fogSun', W.fogSun, l.sunIntensity); s3('fogAmb', W.fogAmb, l.skyIntensity); U.hazeR.value.set(...W.hazeR); U.veil.value.set(...W.veil); U.veil.value.x *= fx.veil ?? 1; U.veilK.value.z = time.st;
      march.res = fx.res ?? .5; march.render(time, c, src, dst); fire.st.value = time.st; fire.kSpark.value = fx.fire ?? 1; r.setRenderTarget(dst); r.render(fire.scene, c.camera);
    },
  };
  return api;
}
