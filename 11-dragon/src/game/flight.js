import { THREE, clamp, damp, lerp, smooth, vnoise } from '../core.js';
import { Spring, sgnpow, wrap } from './util.js';
export const VMIN = 38, VMAX = 115, CEIL = 650, EDGE = 3400;
// Vol : le curseur commande un taux de virage (via l'inclinaison) et une assiette ; masse + réactivité ; le relief ne tue jamais, il porte.
export function createFlight(ctx) {
  const S = ctx.state, d = S.dragon, W = ctx.world, e = new THREE.Euler(0, 0, 0, 'YXZ');
  const F = { yaw: 0, pitch: 0, bank: new Spring(), yr: new Spring(), pr: new Spring(), speed: 55, vyaw: 0, vpitch: 0, lift: 0, push: 0, touch: 0, ground: 0, vmin: VMIN, press: 0, lakeT: 0, skim: 0 };
  F.place = (x, y, z, yaw, pitch, speed) => { d.pos.set(x, y, z); F.yaw = F.vyaw = yaw; F.pitch = F.vpitch = pitch; F.speed = speed; F.lift = F.push = 0; F.bank.set(0); F.yr.set(0); F.pr.set(0); F.touch = 0; F.press = 0; F.vmin = VMIN; F.write(0); };
  F.write = dt => {
    e.set(F.pitch, F.yaw, -F.bank.x); d.quat.setFromEuler(e); const c = Math.cos(F.vpitch);
    d.vel.set(-Math.sin(F.vyaw) * c * F.speed, Math.sin(F.vpitch) * F.speed + F.lift, -Math.cos(F.vyaw) * c * F.speed);
    d.speed = F.speed; d.speedN = clamp((F.speed - VMIN) / (VMAX - VMIN)); d.bank = F.bank.x; d.pitch = F.pitch; d.yawRate = F.yr.x; d.pitchRate = F.pr.x;
    d.agl = d.pos.y - W.heightAt(d.pos.x, d.pos.z);
  };
  // cmd : {x,y} curseur ; bias rad/s ajouté (guidage invisible) ; slow 0..1 ; pitch impose l'assiette (envol)
  F.update = (dt, cmd) => {
    const p = d.pos, lim = smooth(EDGE - 450, EDGE, Math.hypot(p.x, p.z));
    let nx = clamp(cmd.x, -1, 1), ny = clamp(cmd.y, -1, 1); const dz = .05; nx = Math.abs(nx) < dz ? 0 : (nx - Math.sign(nx) * dz) / (1 - dz);
    let turn = sgnpow(nx, 1.3); // >0 = droite
    if (lim > 0) { const home = wrap(Math.atan2(p.x, p.z) - F.yaw); turn = lerp(turn, clamp(-home * 1.4, -1, 1), lim); } // la carte ramène doucement vers le centre
    const agile = lerp(1.02, .74, d.speedN) * (1 - .25 * d.frost), wantYr = clamp(-turn * agile + (cmd.bias || 0), -1.1, 1.1);
    F.bank.to(clamp(-wantYr / .98, -1.12, 1.12) * 1.02, 5.4, dt); // l'aile s'incline d'abord…
    F.yr.to(lerp(-Math.sin(F.bank.x) * 1.08 * agile / 1.02, wantYr, .32), 9, dt); // …et le virage suit
    F.yaw = wrap(F.yaw + F.yr.x * dt);
    let pt = ny - .12; pt = pt > 0 ? pt * .84 : pt * .95; pt = clamp(pt + (cmd.sink || 0), -1.02, .74); if (cmd.pitch !== undefined) pt = cmd.pitch;
    pt = lerp(pt, Math.min(pt, -.05), smooth(CEIL - 130, CEIL - 10, p.y));
    // anticipation du relief le long de l'arc prévu
    const can = W.canopyAt, clr = (can ? 8 : 17) + 7 * Math.abs(Math.sin(F.bank.x)); let need = -9; const L = W.lake, onLake = Math.hypot(p.x - L.x, p.z - L.z) < L.r - 6;
    if (!cmd.free) for (let i = 1; i <= 7; i++) { const T = i * i * .058 + i * .03, a = F.yaw + F.yr.x * T * .5, D = F.speed * T, x = p.x - Math.sin(a) * D, z = p.z - Math.cos(a) * D, h = W.heightAt(x, z), lk = Math.hypot(x - L.x, z - L.z) < L.r - 6; const q = Math.atan2(h + (lk ? 5.2 : clr + (can ? can(x, z) : 0)) - p.y, D); if (onLake && !lk && q < .38) continue; if (q > need) need = q; } // sur le lac on rase jusqu'à la rive
    F.press = damp(F.press, clamp((need - pt) * 4), 6, dt); // « ça porte » : l'air comprimé sous les ailes
    const urgent = clamp((need - F.pitch) * 3.5); if (need > pt) pt = need;
    const wPr = clamp((pt - F.pitch) * lerp(3.1, 6.2, urgent), -1.5, 1.9); F.pr.to(wPr, lerp(9, 16, urgent), dt); F.pitch = clamp(F.pitch + F.pr.x * dt, -1.15, 1.05);
    F.vyaw = wrap(F.vyaw + wrap(F.yaw - F.vyaw) * (1 - Math.exp(-6 * dt))); F.vpitch = damp(F.vpitch, F.pitch, 7, dt);
    // énergie
    const g = 1 - smooth(16, 56, d.agl), slope = -Math.sin(F.vpitch); F.skim = g;
    let vt = 63 + slope * (slope > 0 ? 66 : 40) + g * 22 - Math.abs(F.bank.x) * 5; vt *= 1 - .30 * (cmd.slow || 0); vt *= 1 - .36 * d.frost; vt = clamp(vt, VMIN, VMAX);
    F.speed = damp(F.speed, vt, vt > F.speed ? .95 : (d.frost > .05 || cmd.slow ? 1.1 : .42), dt); F.vmin = damp(F.vmin, VMIN, 1.2, dt); F.speed = clamp(F.speed, cmd.free ? 6 : Math.min(VMIN, F.vmin), VMAX);
    // battements : montée, accélération, et quelques abattées de croisière
    const cruise = smooth(.5, .66, vnoise(S.t * .22, 3.1, 91)) * .42; let th = Math.max(smooth(.05, .42, F.pitch), clamp((vt - F.speed) / 26) * (F.pitch > -.25 ? .85 : 0), cruise * (F.pitch > -.12 ? 1 : 0), cmd.thrust || 0); if (F.pitch < -.3) th = 0;
    d.thrust = damp(d.thrust, clamp(th), th > d.thrust ? 5 : 2.4, dt);
    const pu = F.push * (1 - Math.exp(-5 * dt)); F.push -= pu; F.lift = damp(F.lift + pu, 0, .8, dt); F.write(dt); p.addScaledVector(d.vel, dt); if (p.y > CEIL) { p.y = damp(p.y, CEIL, 3, dt); F.lift *= .95; }
    // plancher élastique
    const h = W.heightAt(p.x, p.z), fl = onLake ? 4.2 : 6.2; F.ground = h; F.touch = Math.max(0, F.touch - dt * 3);
    if (!cmd.free && p.y < h + fl) { const pen = h + fl - p.y; p.y += pen * (1 - Math.exp(-14 * dt)); if (p.y < h + 3) p.y = h + 3; if (F.lift < 7) F.lift += pen * 9 * dt; F.touch = 1; }
    d.agl = p.y - h;
    if (onLake && d.agl < 11 && ctx.state.phase !== 'end') { F.lakeT -= dt; if (F.lakeT <= 0) { F.lakeT = .07; const s = clamp((11 - d.agl) / 7) * (.4 + .6 * d.speedN); ctx.bus.emit('splash', { pos: { x: p.x, y: L.y, z: p.z }, strength: clamp(s) }); } } else F.lakeT = 0;
  };
  return F;
}
