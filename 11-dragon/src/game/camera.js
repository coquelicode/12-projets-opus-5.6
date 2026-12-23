import { THREE, clamp, damp, lerp, smooth } from '../core.js';
import { Spring, wob, wrap } from './util.js';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
export const pose = () => ({ pos: V(), quat: Q(), fov: 50, near: .5 });
const M = new THREE.Matrix4(), t1 = V();
export function aimPose(p, x, y, z, roll = 0) { M.lookAt(p.pos, t1.set(x, y, z), UP); p.quat.setFromRotationMatrix(M); if (roll) p.quat.multiply(new THREE.Quaternion().setFromAxisAngle(t1.set(0, 0, 1), roll)); return p; }
export function mixPose(a, b, w, out) { out.pos.lerpVectors(a.pos, b.pos, w); out.quat.slerpQuaternions(a.quat, b.quat, w); out.fov = lerp(a.fov, b.fov, w); out.near = Math.min(a.near, b.near); return out; }
export function createCamera(ctx, flight) {
  const S = ctx.state, d = S.dragon, W = ctx.world, cam = ctx.camera, e = new THREE.Euler(0, 0, 0, 'YXZ'), off = V(), vs = V(), lag = V(), qs = Q(), tmp = V();
  const C = { chase: pose(), out: pose(), yP: new Spring(0, true), pP: new Spring(), lead: new Spring(), D: new Spring(40), roll: new Spring(), fov: new Spring(50), clear: new Spring(), swing: new Spring(), pit: new Spring(), low: new Spring(), crater: false, ig: 0, igVol: -1, flap: 0, flapT: 9, shake: 1, kick: 0, ph: 0 };
  ctx.bus.on('flap', f => { C.flapT = 0; C.flap = f.strength ?? .6; });
  C.snap = () => { C.yP.set(flight.yaw); C.pP.set(flight.pitch * .5); C.lead.set(0); C.D.set(39); C.roll.set(0); C.fov.set(50); C.clear.set(0); C.swing.set(0); C.pit.set(0); C.low.set(0); vs.copy(d.vel); lag.set(0, 0, 0); };
  // Poursuite : derrière et au-dessus, dragon au tiers bas
  C.follow = dt => {
    const sp = d.speedN, ig = C.ig, p = C.chase, cr = C.pit.to(C.crater ? 1 : 0, 1.9, dt); // face au cratère : on recule et on plonge le regard dans la gueule
    C.yP.to(flight.vyaw, 4.4, dt); C.pP.to(clamp(flight.vpitch, -.75, .6) * .62, 3.6, dt); C.lead.to(clamp(flight.yr.x * .20, -.2, .2), 4, dt);
    C.D.to(lerp(37, 32.5, sp) * (1 + ig * 1.75) * (1 + .26 * cr) - d.breath * 1.5 * (1 - cr), lerp(2.6, 3.6, ig), dt); C.roll.to(-d.bank * .30, 3.6, dt); C.fov.to(lerp(47, 63, Math.pow(sp, 1.25)) + ig * 7, 2.6, dt);
    let sw = 0; if (C.igVol >= 0 && ig > .001) { const v = W.volcanoes[C.igVol], hd = wrap(Math.atan2(-(v.x - d.pos.x), -(v.z - d.pos.z)) - flight.vyaw), ds = Math.hypot(v.x - d.pos.x, v.z - d.pos.z); // la caméra tourne autour du dragon pour garder le volcan dans le cadre
      if (!C.sg && Math.abs(hd) > .35) C.sg = Math.sign(hd); let h = hd; if (C.sg && h * C.sg < -1.2) h += C.sg * 2 * Math.PI; sw = clamp(h, -2.75, 2.75) * ig * smooth(20, 110, ds); } else C.sg = 0; C.swing.to(sw, 2.7, dt);
    C.low.to(smooth(24, 9, d.agl) * (1 - cr) * (1 - ig), 1.8, dt); const yaw = C.yP.x + C.swing.x, pit = C.pP.x - .085 - .10 * cr + .055 * C.low.x; vs.lerp(d.vel, 1 - Math.exp(-2.6 * dt)); tmp.copy(vs).sub(d.vel).multiplyScalar(.085); tmp.y *= .8; lag.lerp(tmp, 1 - Math.exp(-7 * dt));
    e.set(pit, yaw, 0); qs.setFromEuler(e); const lo = C.low.x, H = C.D.x * (.242 + .05 * cr - .135 * lo) + ig * 9; off.set(0, H, C.D.x).applyQuaternion(qs); p.pos.copy(d.pos).add(off).add(lag);
    e.set(pit - ig * .02, yaw + C.lead.x, C.roll.x); p.quat.setFromEuler(e); p.fov = C.fov.x; p.near = .5;
    return p;
  };
  // pose finale : relief, secousses, optique
  C.apply = (p, dt, amt = 1, minClear = 5.5) => {
    let need = 0; for (let i = 0; i < 5; i++) { const x = p.pos.x + (i ? [7, -7, 0, 0][i - 1] : 0) + d.vel.x * .12, z = p.pos.z + (i ? [0, 0, 7, -7][i - 1] : 0) + d.vel.z * .12; need = Math.max(need, W.heightAt(x, z) + minClear - p.pos.y); }
    if (dt) C.clear.to(need * 1.06, need > C.clear.x ? 11 : 2.6, dt); cam.position.copy(p.pos); cam.position.y += Math.max(0, C.clear.x);
    const h = W.heightAt(cam.position.x, cam.position.z) + Math.min(2.5, minClear * .6); if (cam.position.y < h) cam.position.y = h;
    cam.quaternion.copy(p.quat); if (C.clear.x > .1) { const D = 45; cam.quaternion.multiply(qs.setFromAxisAngle(tmp.set(1, 0, 0), -Math.atan(Math.max(0, C.clear.x) / D) * .7)); }
    // secousses déterministes : bruit lisse, translation surtout, rotation minuscule
    C.flapT += dt; const fl = C.flap * Math.sin(Math.min(1, C.flapT / .55) * Math.PI) * (1 - d.perch), qk = S.quake * S.quake, ro = d.roar * d.roar, br = d.breath * (.4 + .6 * d.power), v = Math.pow(d.speedN, 3); C.kick = damp(C.kick, 0, 3.5, dt);
    const A = C.amp = damp(C.amp || 0, amt * (br * .16 + qk * 1.5 + v * .14 + C.kick * .9) + ro * .05, 13, dt), t = C.ph += dt * lerp(6, 10, clamp(br + v + ro)); const R = C.ram = damp(C.ram || 0, amt * (br * .0022 + qk * .011 + v * .0016 + C.kick * .008) + ro * .0045, 13, dt);
    tmp.set(wob(t, 1) * A, wob(t, 2) * A - fl * .34 * amt, wob(t, 3) * A * .6).applyQuaternion(cam.quaternion); cam.position.add(tmp);
    e.set(wob(t * .9, 4) * R - fl * .0022 * amt, wob(t * .9, 5) * R, wob(t * .7, 6) * R * 1.3); cam.quaternion.multiply(qs.setFromEuler(e));
    cam.up.set(0, 1, 0); if (Math.abs(cam.fov - p.fov) > .001 || cam.near !== p.near) { cam.fov = p.fov; cam.near = p.near; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
  };
  return C;
}
