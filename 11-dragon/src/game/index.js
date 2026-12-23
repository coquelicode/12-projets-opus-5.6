import { THREE, clamp, damp, lerp, smooth } from '../core.js';
import { createInput } from './input.js'; import { createFlight } from './flight.js'; import { createAim } from './aim.js'; import { createRules, NIGHT } from './rules.js';
import { createCamera, pose, aimPose, mixPose } from './camera.js'; import { createIntro, T } from './intro.js'; import { createPilot } from './pilot.js'; import { createHud } from './hud.js'; import { createFilm } from './film.js'; import { wrap, Spring, roarEnv } from './util.js';
export { NIGHT };
const KEY = 'nuit-des-volcans.record';
export function createGame(ctx) {
  const S = ctx.state, d = S.dragon, W = ctx.world, bus = ctx.bus, o = ctx.opts; if (o.film === undefined) o.film = typeof location !== 'undefined' && new URLSearchParams(location.search).has('film');
  const robot = o.auto || o.film; const input = createInput(ctx), flight = createFlight(ctx), aim = createAim(ctx), rules = createRules(ctx, aim), cam = createCamera(ctx, flight), intro = createIntro(ctx, flight, cam), pilot = createPilot(ctx, aim, rules, flight), post = ctx.post || {}; const set = (k, v) => { if (post[k]) post[k].value = v; };
  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), look = new THREE.Vector3(), out = pose(), fp = pose(), G = { input, flight, aim, rules, cam, intro, pilot, slow: 0, fade: 0, ft: 0, win: false, cut: 0, ig: 9, final: false, hudOn: false };
  let stop = 0, cmd = { x: 0, y: 0 }, cx = 0, cy = 0, spin = new Spring();
  try { S.best = +(localStorage.getItem(KEY) || 0) || 0; } catch { }
  const hud = createHud(ctx, () => G.restart());
  S.timeTotal = NIGHT; S.cut = 0; S.timeScale = 1;
  const cut = () => { S.cut++; }; // les autres modules peuvent comparer S.cut pour purger traînées et historiques
  G.cutTo = (x, y, z, yaw, pitch, speed) => { flight.place(x, y, z, yaw, pitch, speed); aim.reset(); cam.snap(); cx = cy = 0; cut(); };
  let knows = false; bus.on('breathStart', () => { knows = true; }); // il a craché le feu : le rappel n'a plus lieu d'être
  S.guide = { w: [0, 0, 0, 0, 0], breath: .5 };
  rules.onIgnite = i => { { const w = W.volcanoes[i], s = pilot.project(v.set(w.x, w.rimY, w.z)); hud.ignite?.(i, s.behind ? (s.x < 0 ? 1 : -1) : clamp(s.x, -1, 1), s.behind ? 0 : clamp(s.y, -1, 1)); } G.ig = 0; cam.igVol = i; cam.kick = 1; const w = W.volcanoes[i], L = Math.hypot(d.pos.x - w.x, d.pos.z - w.z); flight.push = Math.max(flight.push, 64 * (1 - .55 * smooth(120, 260, L))); stop = .001; if (S.lit >= 5 && S.phase === 'play' && !o.film) G.toFinale(true, 3.1); };
  G.toFinale = (win, delay) => { S.phase = 'finale'; G.win = win; G.ft = -delay; G.final = false; if (win) S.score += Math.round(S.timeLeft) * 20; S.score = Math.round(S.score); rules.meltAll(); bus.emit('finale', { win }); };
  G.begin = first => { rules.reset(); S.phase = 'intro'; S.timeLeft = NIGHT; S.dawn = 0; Object.assign(G, { slow: 0, fade: first ? 1 : .85, ig: 9, final: false }); stop = 0; cam.ig = 0; cam.igVol = -1; cx = cy = 0; intro.base = o.film ? 1.4 : 1; const wait = first && !robot && (o.wait ?? !o.manual); intro.start(first ? (o.film ? .15 : wait ? T.wait : 0) : T.jump - .28, wait); G.fly = -1; if (!first) d.eyeOpen = 1; pilot.reset(); aim.reset(); aim.on = false; cam.snap(); input.clear(); hud.hide(); cut(); };
  G.restart = () => { bus.emit('restart', {}); G.begin(false); };
  // ---- point de vue final : à l'ouest, face au levant, les cinq volcans alignés ----
  const VX = -2640, VZ = -60; function vantage() { G.final = true; let h = 0; for (let k = -3; k <= 3; k++) h = Math.max(h, W.heightAt(VX + k * 90, VZ - k * 160)); G.cutTo(VX, Math.max(430, h + 170), VZ + 190, -.38, 0, 44); spin.set(0); if (G.win) for (const q of S.volcanoes) { q.lava = 1; } }
  function finaleCam(t) { // orbite large : le regard balaie du sud-est au nord-est et s'arrête sur l'aurore, cinq feux dans le cadre
    const a = W.volcanoes[0], b = W.volcanoes[4], mid = (Math.atan2(d.pos.z - a.z, a.x - d.pos.x) + Math.atan2(d.pos.z - b.z, b.x - d.pos.x)) / 2, th = lerp(mid - .9, mid, smooth(-.5, 6.6, t)), Rr = lerp(44, 57, smooth(0, 8, t)), lx = Math.cos(th), lz = -Math.sin(th); fp.pos.set(d.pos.x - lx * Rr, d.pos.y + lerp(10, 19, smooth(0, 7, t)), d.pos.z - lz * Rr); fp.fov = lerp(48, 61, smooth(1, 7, t)); fp.near = .5; aimPose(fp, fp.pos.x + lx * 100, fp.pos.y - lerp(6, 2, smooth(0, 7, t)), fp.pos.z + lz * 100); return fp; }
  const film = G.film = o.film ? createFilm(ctx, G) : null;
  G.update = dt => {
    const inp = input; inp.update(dt); G.slow = 0; let ts = 1; if (stop > 0) { stop += dt; ts = stop < .42 ? lerp(1, .3, smooth(0, .07, stop)) : lerp(.3, 1, smooth(.42, .95, stop)); if (stop > .95) stop = 0; } S.timeScale = ts; const h = dt * ts;
    film?.update(dt); if (S.phase === 'intro') {
      if (inp.click && !robot) { if (intro.wait) { intro.wait = false; bus.emit('wake', {}); } else if (intro.woke > .8) intro.skip = true; } inp.click = false; // premier clic : l'œil s'ouvre ; les suivants pressent le pas, jamais au point de couper le rugissement
      const done = intro.update(dt); if (intro.t >= T.jump) { const c = intro.cmd, r = intro.rel; if (robot) pilot.update(dt); const ix = robot ? pilot.x : inp.x, iy = robot ? pilot.y : inp.y; cx = ix * r; cy = lerp(.1, iy, r); flight.update(dt * Math.max(1, intro.rate), { ...c, x: cx, y: cy }); }
      if (done) { S.phase = 'play'; d.perch = 0; d.launch = 0; input.click = false; } rules.update(dt, false, 0); d.breath = damp(d.breath, 0, 8, dt); aimRest(); }
    else if (S.phase === 'play') {
      if (robot) { pilot.update(dt); inp.set(pilot.x, pilot.y, pilot.fire); }
      const n = rules.pickNext(); if (!film) S.timeLeft = Math.max(0, S.timeLeft - dt); const u = 1 - S.timeLeft / NIGHT; if (!film) S.dawn = .5 * Math.pow(smooth(.6, 1.08, u), 1.15);
      const assist = clamp(u * 6.3 - S.lit - .35); // en retard sur la nuit → le feu mord plus vite
      cx = damp(cx, inp.x, 15, dt); cy = damp(cy, inp.y, 15, dt); let bias = 0, sink = 0; if (n >= 0 && !(film && pilot.script)) { const w = W.volcanoes[n], L = Math.hypot(w.x - d.pos.x, w.z - d.pos.z), hd = wrap(Math.atan2(-(w.x - d.pos.x), -(w.z - d.pos.z)) - flight.yaw); bias = clamp(hd, -.6, .6) * .30 * (1 - smooth(.12, .55, Math.abs(cx))) * smooth(150, 420, L) * (1 + (inp.idle > 5 ? .8 : 0)); if (!robot) { // près d'un cratère : l'air ramène à bonne hauteur, le feu tient le cap
          const near = 1 - smooth(330, 620, L); sink = clamp((w.rimY + 42 - d.pos.y) / 170, -.42, .12) * near * (1 - smooth(.55, .95, Math.abs(cy))); if (inp.fire && !G.steerSpirit) bias += clamp(hd * 1.1, -.42, .42) * (1 - smooth(300, 420, L)) * smooth(30, 110, L) * (Math.abs(hd) < 2.2 ? 1 : .3); } }
      const over = aim.kind === 'crater' && inp.fire; G.sl = damp(G.sl || 0, over ? 1 : 0, 2.2, dt);
      { // le dragon longe la gueule au lieu de s'y noyer : il s'incline en crachant, puis l'éruption le pousse au large
        const erupting = G.ig < 2.6 && cam.igVol >= 0, i = erupting ? cam.igVol : aim.kind === 'crater' && aim.on ? aim.vol : -1; if (i >= 0) { const w = W.volcanoes[i], L = Math.hypot(w.x - d.pos.x, w.z - d.pos.z), hd = wrap(Math.atan2(-(w.x - d.pos.x), -(w.z - d.pos.z)) - flight.yaw), k = erupting ? 1 - smooth(1.6, 2.6, G.ig) : smooth(.15, .45, S.volcanoes[i].heat) * .8;
          const near = 1 - smooth(w.rc * 1.1, w.rc * 1.9, L); if (!G.dodge) G.dodge = Math.abs(hd) > .06 ? (hd > 0 ? 1 : -1) : (n >= 0 && i % 2 ? 1 : -1); const want = erupting ? 1.75 : 1.0; const dev = want - hd * G.dodge; if (dev > 0) bias = lerp(bias, -G.dodge * Math.min(1, dev * 1.6), k * near); } else G.dodge = 0; }
      flight.update(h, { x: cx, y: cy, bias, sink, slow: Math.max(G.sl, 1.3 * (1 - smooth(.8, 2, G.ig))) }); aim.update(dt, inp.x, inp.y, inp.fire); G.steerSpirit = aim.kind === 'spirit'; rules.update(h, true, assist); gaze(dt, n);
      if (S.timeLeft <= 0 && !film) { aim.update(dt, 0, 0, false); G.toFinale(false, 1.2); } }
    else { G.ft += dt; if (aim.on) aim.update(dt, 0, 0, false); d.breath = damp(d.breath, 0, 5, dt); if (!G.final) { cx = damp(cx, .12, 1.5, dt); cy = damp(cy, .3, 1.5, dt); if (G.ft >= 0) vantage(); } else { cx = .10; cy = .125; }
      const t = G.ft; d.frost = damp(d.frost, 0, 3, dt); flight.update(h, { x: cx, y: cy, slow: G.final ? .9 : 0 }); { const tr = film ? 3.9 : 4.4; d.roar = roarEnv(t - tr); if (t >= tr && t - dt < tr) bus.emit('roar', { end: true }); } rules.update(h, false, 0);
      if (G.win) for (const q of S.volcanoes) if (q.lit) { q.lava = 1; } S.dawn = damp(S.dawn, G.final ? smooth(-3, 6.5, t) : S.dawn, 1.6, dt); gaze(dt, -1);
      if (S.phase === 'finale' && t >= (G.win ? 8.2 : 7)) { S.phase = 'end'; S.score = Math.round(S.score); S.best = Math.max(S.best, S.score); const rec = S.best; try { localStorage.setItem(KEY, String(rec)); } catch { } bus.emit('end', { score: S.score, best: rec }); if (!film) hud.end({ score: S.score, best: rec }); } }
    // fondus
    let f = 0; if (S.phase === 'finale' && G.ft > -.55 && G.ft < .6) f = film ? (G.ft < 0 ? smooth(-.24, 0, G.ft) : 1 - smooth(.02, .3, G.ft)) : G.ft < 0 ? smooth(-.55, -.05, G.ft) : 1 - smooth(.05, .6, G.ft); if (film) f = Math.max(f, film.fade); G.fade = Math.max(f, G.fade - dt * (S.phase === 'intro' && intro.t < 1.5 ? 1.5 : film ? 9 : 3)); set('uFade', clamp(G.fade)); set('uFrost', d.frost * d.frost * .75);
  };
  function aimRest() { ctx.dragon.mouthWorld(aim.mouth, v); S.aim.point.copy(aim.mouth).addScaledVector(v, 90); S.aim.hit = false; }
  function gaze(dt, n) { // la tête : la cible du feu, sinon le prochain volcan, sinon devant
    const fw = v.set(0, 0, -1).applyQuaternion(d.quat); let w = 0; if (d.breath > .1 || aim.kind) v2.copy(S.aim.point); else { v2.copy(d.pos).addScaledVector(d.vel, 2.5); if (n >= 0) { const q = W.volcanoes[n]; look.set(q.x, q.rimY, q.z).sub(d.pos); const c = look.dot(fw) / look.length(); w = smooth(-.35, .1, c) * .85; look.normalize().multiplyScalar(150).add(d.pos); v2.sub(d.pos).normalize().multiplyScalar(150).add(d.pos).lerp(look, w); } }
    v2.sub(d.pos); if (!G.lk) G.lk = v2.clone(); G.lk.lerp(v2, 1 - Math.exp(-(d.breath > .1 ? 12 : 3) * dt)); d.look.copy(d.pos).add(G.lk); }
  G.lateUpdate = dt => {
    G.ig += dt; cam.ig = smooth(0, .8, G.ig) * (1 - smooth(2.7, 4.6, G.ig)); cam.crater = S.phase === 'play' && aim.kind === 'crater' && (aim.on || d.breath > .3); const chase = cam.follow(dt); let p = chase, clr = 5.5, amt = 1;
    if (S.phase === 'intro') { p = intro.camera(chase, out); const k = smooth(T.jump, T.chase + 1, intro.t); clr = lerp(1.2, 5.5, k); amt = lerp(.25, 1, k); }
    else if (G.final) { p = finaleCam(G.ft); amt = .35; }
    if (film?.camera) p = film.camera(p, dt) || p;
    cam.apply(p, dt, amt, clr); const b = S.phase === 'intro' ? smooth(T.jump + .6, T.hand - .6, intro.t) : 1; set('uBlur', G.final ? 0 : clamp(smooth(.35, 1, d.speedN) * .95 + cam.kick * .4) * b);
    // HUD
    const play = S.phase === 'play', air = play || (S.phase === 'intro' && intro.t > T.jump + .8), show = air || (S.phase === 'finale' && G.win); // l'arc reste jusqu'à l'aurore : cinq feux, le soleil au bout de sa course
    if (S.phase === 'intro' || play) { if (air) G.fly = G.fly < 0 ? 0 : G.fly + dt; } else G.fly = -1;
    { const g = S.guide; g.breath = .5 + .5 * Math.sin(S.t * 2.1); for (let i = 0; i < 5; i++) g.w[i] = damp(g.w[i], air && i === rules.next && !S.volcanoes[i].lit ? 1 : 0, 2.2, dt); }
    { const n = film ? film.night : 1 - clamp(S.timeLeft / S.timeTotal); G.night = S.phase === 'finale' && G.win ? damp(G.night, 1, .7, dt) : n; }
    let mark = null, heat = 0, tip = false; if (play) { { const i = rules.next; if (!knows && i >= 0) { const w = W.volcanoes[i], q = v.set(w.x - d.pos.x, w.rimY - d.pos.y, w.z - d.pos.z), D = q.length(); tip = D < aim.range * 1.2 + w.rc + 150 && q.dot(d.vel) > .2 * D * d.speed; } } const n = rules.next; if (n >= 0) { const w = W.volcanoes[n], s = pilot.project(v.set(w.x, w.rimY, w.z)); let mx = s.x, my = s.y, on = s.behind || Math.abs(mx) > 1.02 || Math.abs(my) > 1.05; if (s.behind) { const hd = wrap(Math.atan2(-(w.x - d.pos.x), -(w.z - d.pos.z)) - flight.vyaw); mx = hd < 0 ? 1 : -1; my = -.1; } mark = { x: mx, y: clamp(my, -.6, .6), on: on && G.ig > 3 }; } const a = aim.vol >= 0 ? S.volcanoes[aim.vol] : null; if (a && !a.lit) heat = Math.max(.002, a.heat); else S.volcanoes.forEach((q, i) => { if (!q.lit && rules.hot[i] < .6) heat = q.heat; }); if (heat < .01 && !inFire()) heat = 0; }
    hud.update(dt, { show, play: play && !film?.wide, wake: intro.wait && S.phase === 'intro', goal: G.fly, tip, night: G.night, x: input.x, y: input.y, power: aim.power, fire: aim.on, lock: aim.lock, heat, next: rules.next, mark });
  };
  const inFire = () => aim.on && aim.kind === 'crater';
  G.begin(true); intro.camera(cam.follow(0), out); cam.apply(out, 0, 0, 1);
  return G;
}
