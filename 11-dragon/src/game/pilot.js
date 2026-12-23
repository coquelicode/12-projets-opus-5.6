import { THREE, clamp, damp, lerp, smooth } from '../core.js';
import { Spring, wrap } from './util.js';
// Pilote : regarde le jeu et bouge une souris virtuelle (x, y, bouton) — rien d'autre.
export function createPilot(ctx, aim, rules, flight) {
  const S = ctx.state, d = S.dragon, W = ctx.world, sx = new Spring(), sy = new Spring(), q = new THREE.Vector3(), v3 = new THREE.Vector3();
  const P = { x: 0, y: 0, fire: false, mode: 'go', t: 0, tgt: -1, side: 1, hold: 0, dodge: 0, script: null, rel: 0 };
  P.reset = () => { sx.set(0); sy.set(0); Object.assign(P, { x: 0, y: 0, fire: false, mode: 'go', t: 0, tgt: -1, hold: 0, rel: 0 }); };
  P.project = (p) => { q.copy(p).sub(ctx.camera.position).applyQuaternion(v3q.copy(ctx.camera.quaternion).invert()); const t = Math.tan(ctx.camera.fov * Math.PI / 360), z = -q.z; if (z < 1) return { x: Math.sign(q.x) || 1, y: 0, behind: true }; return { x: q.x / (z * t * ctx.camera.aspect), y: q.y / (z * t), behind: false }; };
  const v3q = new THREE.Quaternion(); const pt = new THREE.Vector3();
  P.pitchTo = a => clamp(a > 0 ? a / .84 + .12 : a / .95 + .12, -1, 1);
  P.headTo = (x, z, gain = 1.7) => clamp(-wrap(Math.atan2(-(x - d.pos.x), -(z - d.pos.z)) - flight.yaw) * gain, -.95, .95);
  P.update = dt => {
    let x = 0, y = .02, fire = false, k = 5; P.t += dt; const i = S.phase === 'play' ? rules.pickNext() : -1;
    if (P.script) { const r = P.script(dt, P); if (r) { ({ x, y, fire } = r); k = r.k || 5; } }
    else if (i >= 0) { const w = W.volcanoes[i]; if (P.tgt !== i) { if (P.tgt >= 0) { P.mode = 'show'; P.t = 0; P.side = P.headTo(w.x, w.z) > 0 ? 1 : -1; } P.tgt = i; }
      const dx = w.x - d.pos.x, dz = w.z - d.pos.z, L = Math.hypot(dx, dz), hd = P.headTo(w.x, w.z), front = Math.cos(wrap(Math.atan2(-dx, -dz) - flight.yaw));
      if (P.mode === 'show') { x = P.side * .34 * smooth(.3, 1.6, P.t); y = .42; if (P.t > 2.3) P.mode = 'go'; }
      else if (P.mode === 'away') { x = P.side * .16; y = .1; if (L > w.rc + 300 || P.t > 6) { P.mode = 'go'; P.t = 0; P.side = hd > 0 ? 1 : -1; } }
      else { const far = smooth(430, 700, L), over = d.pos.y - d.agl; const want = lerp(w.rimY + 34, over + 11 + 40 * smooth(.35, .75, Math.sin(S.t * .37) * .5 + .5), far);
        x = hd + .1 * Math.sin(S.t * .55) * far; if (front < -.5 && Math.abs(hd) > .8) x = P.side * .95; y = P.pitchTo(clamp((want - d.pos.y) / 95, -.75, .5));
        const m = aim.mouth; const dm = Math.hypot(w.x - m.x, w.z - m.z); if (dm < aim.range + w.rc * .75 && front > .1) { pt.set(w.x, lerp(w.craterY, w.rimY, .35), w.z); const s = P.project(pt); if (!s.behind) { fire = true; x = clamp(s.x, -.9, .9); y = clamp(Math.max(s.y, -.5), -.7, .5); k = 7; } }
        if (L < w.rc * .8 && front < .1 || (L < 120 && front < 0)) { P.mode = 'away'; P.t = 0; P.side = hd > 0 ? 1 : -1; } }
      let bs = 1e9, sp = null; for (const s of S.spirits) { if (!s.alive) continue; pt.copy(s.pos).sub(d.pos); const D = pt.length(), c = pt.dot(d.vel) / (D * d.speed); if (D < aim.range * 1.05 && c > .62 && D < bs) { bs = D; sp = s; } }
      if (sp && P.mode !== 'show') { pt.copy(sp.pos).addScaledVector(sp.vel, .15); const s = P.project(pt); if (!s.behind) { x = clamp(s.x, -.85, .85); y = clamp(s.y, -.6, .7); fire = true; k = 8; } }
    } else y = .2;
    P.hold = fire ? .22 : P.hold - dt; P.x = clamp(sx.to(x, k, dt), -1, 1); P.y = clamp(sy.to(y, k, dt), -1, 1); P.fire = P.hold > 0;
  };
  return P;
}
