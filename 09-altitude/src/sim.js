// The wingsuit: energy, banking, clearance, and a pilot that can fly it alone.
import * as THREE from 'three';
import { clamp, damp, smooth, lerp } from './common.js';
import { pathAt, pathDir, sAtZ, centerX, cosAt, CENOTE, caveSDF, LEN } from './path.js';
import { ground } from './bake.js';
const D = Math.PI / 180, v = new THREE.Vector3(), w = new THREE.Vector3();
export const S0 = sAtZ(262), S_FLY = sAtZ(118), S_END = sAtZ(-8960);
export class Sim {
  constructor() { this.p = new THREE.Vector3(); this.dir = new THREE.Vector3(0, 0, -1); this.q = new THREE.Quaternion(); this.reset(S0); }
  reset(s, speed = 82) { pathAt(s, this.p); pathDir(s, this.dir); this.s = s; this.speed = speed; this.yaw = Math.atan2(this.dir.x, -this.dir.z); this.pitch = Math.asin(this.dir.y); this.roll = 0; this.tuck = 0; this.spin = 0; this.spinDir = 0; this.lift = 0; this.ix = 0; this.iy = 0; this.g = 0; this.out = 0; this.skim = 0; this.apply(); }
  apply() { this.dir.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); this.q.setFromEuler(new THREE.Euler(this.pitch, -this.yaw, -(this.roll + this.spin), 'YXZ')); }
  barrel(d) { if (this.spinDir) return false; this.spinDir = d; this.spinT = 0; return true; }
  step(dt, x, y, tuck) { if (!(dt > 0)) return null;
    this.ix = damp(this.ix, x, 9, dt); this.iy = damp(this.iy, y, 8, dt); this.tuck = damp(this.tuck, tuck ? 1 : 0, 6, dt); const T = this.tuck, pyaw = this.yaw;
    this.roll = damp(this.roll, this.ix * 68 * D * (1 - .35 * T), 5.5, dt); this.yaw += Math.sin(this.roll) * (1.18 - .45 * T) * (.62 + 26 / Math.max(this.speed, 40)) * dt;
    // off the map, the wind walks you home
    const cx = centerX(this.p.z), side = this.p.x - cx, far = Math.abs(side) - 620; this.out = clamp(far / 250); if (far > 0) { let hd = Math.atan2(-Math.sign(side) * .9, 1); this.yaw += clamp(hd - this.yaw, -1, 1) * this.out * 1.6 * dt; }
    this.yaw = clamp(this.yaw, -1.75, 1.75);
    const slow = smooth(50, 34, this.speed); let tp = -5.5 * D + (this.iy > 0 ? this.iy * 44 : this.iy * 58) * D - T * 7 * D; tp = Math.min(tp, lerp(50, -16, slow) * D); const top = smooth(980, 1080, this.p.y); tp = lerp(tp, Math.min(tp, -.05), top);
    this.pitch = damp(this.pitch, tp, 2.9, dt);
    // the ground exhales in the sinkhole
    const cd = Math.hypot(this.p.x - CENOTE.x, this.p.z - CENOTE.z); let L = smooth(CENOTE.R + 40, CENOTE.R - 60, cd) * smooth(470, 330, this.p.y); this.lift = damp(this.lift, L, 2.5, dt);
    const a = -9.8 * Math.sin(this.pitch) * 1.25 - 3.7e-4 * (1 - .42 * T) * this.speed * this.speed - Math.abs(Math.sin(this.roll)) * .9 + this.lift * (9.8 * Math.sin(Math.max(this.pitch, 0)) * 1.25 + (78 - this.speed) * .5); this.speed = clamp(this.speed + a * dt, 31, 148);
    if (this.spinDir) { this.spinT += dt / .62; const k = clamp(this.spinT); this.spin = this.spinDir * Math.PI * 2 * k * k * (3 - 2 * k); v.set(Math.cos(this.yaw), 0, Math.sin(this.yaw)); this.p.addScaledVector(v, this.spinDir * 26 * Math.sin(k * Math.PI) * dt); if (k >= 1) { this.spinDir = 0; this.spin = 0; } }
    this.apply(); this.p.addScaledVector(this.dir, this.speed * dt); this.p.y += this.lift * 34 * dt; this.g = damp(this.g, (this.yaw - pyaw) / dt, 6, dt); this.s = sAtZ(this.p.z);
    // water: shallow angles skip like a stone
    this.skim = 0; if (this.p.y < 2.2 && ground(this.p.x, this.p.z) < 1) { const k = clamp((2.2 - this.p.y) / 1.6); this.skim = 1; if (this.p.y < .55) { if (this.pitch < -24 * D && this.speed > 60) return 'water'; this.p.y = .55; this.pitch = Math.max(this.pitch, 5 * D); this.speed -= 5 * dt; } else this.pitch += k * 1.1 * dt; this.apply(); }
    return null;
  }
}
export class Pilot { // steers to a point ahead on the line, or to the next ring
  aim(sim, rings, k) {
    const la = clamp(sim.speed * .95, 48, 110); pathAt(sim.s + la, v); const r = rings && rings[k]; if (r && !r.ember) { const d = r.s - sim.s; if (d > 5 && d < la * 1.4) v.copy(r.p).addScaledVector(r.d, Math.min(10, d * .1)); else if (d >= la * 1.4 && d < 260) v.lerp(r.p, .12); }
    w.subVectors(v, sim.p); let dy = Math.atan2(w.x, -w.z) - sim.yaw; const pt = Math.atan2(w.y, Math.hypot(w.x, w.z)); const x = clamp(dy * 2.6 - sim.g * .28, -1, 1), rel = (pt + 5.5 * D + (pt - sim.pitch) * .55) / D; return [x, clamp(rel > 0 ? rel / 44 : rel / 58, -1, 1)];
  }
}
