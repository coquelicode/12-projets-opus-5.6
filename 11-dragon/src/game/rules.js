import { THREE, clamp, damp, lerp, smooth } from '../core.js';
import { TAU, wob } from './util.js';
export const NIGHT = 240, WAVES = [0, 2, 3, 4, 5];
export function createRules(ctx, aim) {
  const S = ctx.state, d = S.dragon, W = ctx.world, V = () => new THREE.Vector3(), a = V(), b = V(), dir = V(), P = a => ({ x: a.x, y: a.y, z: a.z });
  const R = { next: 0, chain: 0, chainT: 0, skim: 0, melted: 0, atkCd: 0, raid: null, hot: Array(5).fill(9), seen: Array(5).fill(false), queue: [], id: 0, cold: Array(5).fill(0), onIgnite: null, dist: 0, bestSpeed: 0 };
  R.reset = () => { Object.assign(R, { next: 0, chain: 0, chainT: 0, skim: 0, melted: 0, atkCd: 4, raid: null, queue: [] }); R.hot.fill(9); R.seen.fill(false); R.cold.fill(0); S.spirits.length = 0; S.volcanoes.forEach(v => Object.assign(v, { lit: false, heat: 0, litAt: -1, erupt: 0, lava: 0 })); S.lit = 0; S.rage = 0; S.quake = 0; S.score = 0; S.dawn = 0; };
  const orbit = (s, t, out) => { const v = W.volcanoes[s.target], ang = s.a + s.w * t; return out.set(v.x + Math.cos(ang) * v.rc * s.r, Math.max(v.rimY + s.h + Math.sin(t * 1.1 + s.a * 3) * 7, W.heightAt(v.x + Math.cos(ang) * v.rc * s.r, v.z + Math.sin(ang) * v.rc * s.r) + 9), v.z + Math.sin(ang) * v.rc * s.r); };
  function spawn(vi, k, n) { const v = W.volcanoes[vi], g = ctx.rng, sg = vi % 2 ? 1 : -1; const s = { id: ++R.id, pos: V(), vel: V(), alive: true, melt: 0, born: S.t, target: vi, attack: 0, scale: .85 + g() * .4, a: k / n * TAU + g() * .7, w: sg * (.30 + g() * .16), r: .72 + g() * .5, h: 13 + g() * 26, mode: 'orbit', mt: 0, burn: 0, deadT: 0, cd: 2 + g() * 4 };
    s.pos.set(v.x + (g() - .5) * v.rc * .5, v.craterY + 6, v.z + (g() - .5) * v.rc * .5); s.vel.set(0, 26, 0); S.spirits.push(s); ctx.bus.emit('spiritSpawn', { id: s.id, pos: P(s.pos) }); return s; }
  R.wave = (vi, n, gap = .32) => { R.seen[vi] = true; for (let k = 0; k < n; k++) R.queue.push({ t: k * gap, vi, k, n }); };
  R.ignite = i => { const v = S.volcanoes[i], w = W.volcanoes[i]; if (v.lit) return; v.lit = true; v.heat = 1; v.litAt = S.t; v.erupt = 1; S.lit = S.volcanoes.filter(q => q.lit).length; S.quake = 1; R.cold[i] = 0; S.score += 2000 + Math.round(aim.power * 500); ctx.bus.emit('ignite', { i, pos: { x: w.x, y: w.craterY, z: w.z } });
    for (const s of S.spirits) if (s.alive && s.target === i) s.burn = Math.max(s.burn, .25 + ctx.rng() * .5); R.onIgnite?.(i); };
  R.prelight = (i, lava = 1) => { const v = S.volcanoes[i]; Object.assign(v, { lit: true, heat: 1, litAt: S.t - 60, erupt: 0, lava }); S.lit = S.volcanoes.filter(q => q.lit).length; S.rage = S.lit / 5; };
  R.meltAll = () => { for (const s of S.spirits) if (s.alive) s.burn = 1; R.queue.length = 0; };
  function kill(s) { s.alive = false; s.melt = 1; s.deadT = 0; R.melted++; R.chain = R.chainT > 0 ? R.chain + 1 : 1; R.chainT = 1.6; S.score += 150 * Math.min(R.chain, 6); ctx.bus.emit('spiritMelt', { id: s.id, pos: P(s.pos) }); for (const o of S.spirits) if (o.alive && o !== s && o.pos.distanceTo(s.pos) < 62) o.burn = Math.max(o.burn, .55); }
  R.pickNext = () => { let bi = -1, bc = 1e9; for (let i = 0; i < 5; i++) { if (S.volcanoes[i].lit) continue; const v = W.volcanoes[i], dx = v.x - d.pos.x, dz = v.z - d.pos.z, L = Math.hypot(dx, dz); const c = L * (i === R.next ? .72 : 1) + i * 60; if (c < bc) { bc = c; bi = i; } } R.next = bi; return bi; };
  // ts = temps ralenti ; assist 0..1 : coup de pouce invisible quand on est en retard
  R.update = (dt, play, assist) => {
    const breathing = d.breath > .45, ap = S.aim.point; aim.mouth && dir.copy(ap).sub(aim.mouth); const reach = dir.length(); dir.multiplyScalar(1 / Math.max(reach, .01)); R.chainT -= dt;
    // --- volcans ---
    for (let i = 0; i < 5; i++) { const v = S.volcanoes[i], w = W.volcanoes[i]; R.hot[i] += dt; const near = S.spirits.reduce((n, s) => n + (s.alive && s.target === i && s.mode === 'orbit' && s.melt < .2 ? 1 : 0), 0);
      const inC = breathing && S.aim.hit && Math.hypot(ap.x - w.x, ap.z - w.z) < w.rc * 1.3;
      if (inC) R.hot[i] = 0;
      if (!v.lit) { if (inC && play) { v.heat += dt * d.breath * lerp(1 / 6, 1 / 2.6, smooth(.25, .95, d.power)) * (1 + .6 * assist) * (S.lit ? 1.1 : 1.8) * Math.max(.28, 1 - .26 * near * (1 - .6 * assist)); if (v.heat >= 1) { v.heat = 1; R.ignite(i); } } else if (play && v.heat > (S.lit ? .8 : .45) && R.hot[i] < 3) { v.heat += dt * .3; if (v.heat >= 1) R.ignite(i); } // presque : la montagne finit seule
        else if (R.hot[i] > 2.5) v.heat = Math.max(0, v.heat - dt * (.02 + .02 * near * (1 - .7 * assist))); v.lava = damp(v.lava, 0, .4, dt); }
      else { const cold = S.spirits.some(s => s.alive && s.raid && s.target === i && s.pos.distanceTo(b.set(w.x, w.rimY, w.z)) < w.rc * 2.2); if (cold && !inC) { R.cold[i] += dt; const before = v.lava; v.lava = Math.max(.14, v.lava - dt / 24); if (before > .5 && v.lava <= .5) ctx.bus.emit('frostVolcano', { i, pos: { x: w.x, y: w.rimY, z: w.z } }); if (R.cold[i] > 170) { v.lit = false; v.heat = .8; R.cold[i] = 0; S.lit = S.volcanoes.filter(q => q.lit).length; } } else { R.cold[i] = Math.max(0, R.cold[i] - dt * 3); v.lava = Math.min(1, v.lava + dt * (inC ? .8 : .26)); } }
      v.erupt = Math.max(0, v.erupt - dt / 9); }
    S.rage = damp(S.rage, S.lit / 5, .7, dt); S.quake = Math.max(0, S.quake - dt * lerp(.22, .5, S.quake));
    // --- apparition des esprits à l'approche ---
    if (play) { for (let i = 0; i < 5; i++) if (!S.volcanoes[i].lit && !R.seen[i]) { const w = W.volcanoes[i]; if (Math.hypot(w.x - d.pos.x, w.z - d.pos.z) < 620) R.wave(i, WAVES[Math.min(4, S.lit)]); }
      if (S.lit >= 3 && R.raid === null) { let bi = -1, t = -1; S.volcanoes.forEach((v, i) => { if (v.lit && v.litAt > t && S.t - v.litAt > 9) { t = v.litAt; bi = i; } }); if (bi >= 0) { R.raid = bi; for (let k = 0; k < 2; k++) R.queue.push({ t: k * .6, vi: bi, k, n: 2, raid: true }); } } }
    for (let q = R.queue.length - 1; q >= 0; q--) { const e = R.queue[q]; e.t -= dt; if (e.t <= 0) { R.queue.splice(q, 1); const s = spawn(e.vi, e.k, e.n); if (e.raid) { s.raid = true; const w = W.volcanoes[e.vi]; s.pos.set(w.x + w.rc * 1.6, w.rimY + 60, w.z - w.rc * 1.6); } } }
    // --- esprits ---
    R.atkCd -= dt; let busy = 0; for (const s of S.spirits) if (s.alive && s.mode === 'dive') busy++;
    for (let i = S.spirits.length - 1; i >= 0; i--) { const s = S.spirits[i]; if (!s.alive) { s.deadT += dt; s.pos.addScaledVector(s.vel, dt * .3); if (s.deadT > 1.6) S.spirits.splice(i, 1); continue; }
      s.mt += dt; a.copy(d.pos).sub(s.pos); const dist = a.length();
      if (s.mode === 'dive') { // plonge vers le dragon, le frôle, le givre
        const T = clamp(dist / 110, 0, 1.2); b.copy(d.pos).addScaledVector(d.vel, T).sub(s.pos).normalize().multiplyScalar(74); b.y += 6 * wob(S.t * 2, s.id); s.vel.lerp(b, 1 - Math.exp(-2.6 * dt)); s.attack = damp(s.attack, 1, 4, dt);
        if (dist < 13) { d.frost = 1; ctx.bus.emit('spiritHit', { pos: P(s.pos) }); s.mode = 'orbit'; s.cd = 9; R.atkCd = 8; s.vel.addScaledVector(d.vel, .3); } else if (s.mt > 3.4 || a.dot(d.vel) > 0 && s.mt > 1.2 && dist < 80) { s.mode = 'orbit'; s.cd = 6; R.atkCd = 4; } }
      else { orbit(s, S.t, b).sub(s.pos); const L = b.length(); b.multiplyScalar(Math.min(L * 1.5, 46) / Math.max(L, .01)); b.y += 5 * wob(S.t * .9, s.id + 40); s.vel.lerp(b, 1 - Math.exp(-2.2 * dt)); s.attack = damp(s.attack, 0, 2.5, dt); s.cd -= dt;
        if (play && s.cd < 0 && R.atkCd < 0 && busy < (S.lit > 3 ? 2 : 1) && dist < 235 && dist > 55 && -a.dot(d.vel) > dist * 8 && s.melt < .1 && !S.dragonSafe) { s.mode = 'dive'; s.mt = 0; busy++; R.atkCd = 3.5; } }
      s.pos.addScaledVector(s.vel, dt); const h = W.heightAt(s.pos.x, s.pos.z) + 5; if (s.pos.y < h) { s.pos.y = damp(s.pos.y, h, 10, dt); }
      // fonte : cône généreux autour du jet
      let m = 0; if (breathing) { a.copy(s.pos).sub(aim.mouth); const L = a.length(), al = a.dot(dir); if (al > 0 && L < aim.range * 1.15) { const off = Math.sqrt(Math.max(0, L * L - al * al)); if (off < 9 * s.scale + al * .13) m = lerp(1.6, 2.6, d.power); } if (s.pos.distanceTo(ap) < 20) m = Math.max(m, 2); }
      if (s.burn > 0) m = Math.max(m, s.burn * 3.2); s.melt = clamp(s.melt + (m > 0 ? m : -.35) * dt); if (s.melt >= 1) kill(s); }
    d.frost = Math.max(0, d.frost - dt / 1.9); if (d.frost && breathing) d.frost = Math.max(0, d.frost - dt * .5);
    // --- rase-mottes ---
    if (play && d.agl < 36 && d.speedN > .3) { R.skim += dt; S.score += dt * lerp(8, 40, (1 - d.agl / 36) * d.speedN); } if (play) R.dist += d.speed * dt;
  };
  return R;
}
