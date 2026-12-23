import { THREE, clamp, lerp, smooth } from '../core.js';
import { aimPose, mixPose, pose } from './camera.js';
import { wob, roarEnv } from './util.js';
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (6 * t - 15) + 10); };
// Œil → recul → tête face à la vallée → rugissement → bond → piqué → la main. Temps en secondes de scénario.
// Première partie : l'œil reste fermé (wait) jusqu'au clic, qui lance aussi le son. Le rugissement se joue toujours à vitesse réelle, gueule et son sur la même courbe.
export const T = { wait: .7, open: .9, hold: 1.5, pull: 1.55, roar: 3.1, crouch: 6.1, jump: 6.8, chase: 6.85, hand: 9.0 };
export function createIntro(ctx, flight, cam) {
  const S = ctx.state, d = S.dragon, W = ctx.world, perch = W.perch.pos, eP = new THREE.Vector3(), eN = new THREE.Vector3(), a = pose(), b = pose(), c = pose(), m = pose(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  const stand = ctx.dragon.standHeight ?? 5.5; const I = { t: 0, rate: 1, skip: false, flags: {}, wait: false, woke: 9, held: 0 }, eS = new THREE.Vector3(); let eSon = 0;
  I.start = (at = 0, wait = false) => { I.t = at; I.rate = 1; I.skip = false; I.flags = at > T.roar ? { eye: 1, roar: 1 } : {}; I.wait = wait; I.woke = wait ? 0 : 9; I.held = 0; eSon = 0; flight.place(perch.x, perch.y + stand, perch.z, 0, 0, 6); flight.vmin = 6; d.vel.set(0, 0, 0); d.speed = 0; d.speedN = 0; d.perch = 1; d.launch = 0; d.eyeOpen = 0; d.roar = 0; d.thrust = 0; d.breath = 0; d.frost = 0; d.look.set(perch.x, perch.y - 20, perch.z - 400); };
  const once = (k, t, f) => { if (I.t >= t && !I.flags[k]) { I.flags[k] = 1; f(); } };
  I.update = dt => { // renvoie true quand le joueur a la main
    if (!I.wait) I.woke += dt; let run = I.wait ? 0 : 1; if (I.t >= T.hold && I.t < T.pull && I.woke < 9 && I.held < 6 && ctx.audioReady && !ctx.audioReady()) { run = 0; I.held += dt; } // le regard tient tant que le son n'est pas prêt
    I.rate = Math.min(I.skip ? I.rate + dt * 7 : I.base || 1, 3.4, 1 + Math.max(0, T.roar - I.t) * 5); const h = dt * I.rate * run; I.t += h; const t = I.t;
    once('eye', T.open, () => ctx.bus.emit('eyeOpen', {})); once('roar', T.roar, () => ctx.bus.emit('roar', {}));
    d.eyeOpen = smooth(T.open, T.open + .42, t); d.roar = roarEnv(t - T.roar);
    d.launch = clamp((t - T.crouch) / 1.75); const vx = perch.x; d.look.set(lerp(perch.x - 60, perch.x + 40, smooth(1.6, 3, t)), perch.y - lerp(10, 40, smooth(1.8, 3, t)), perch.z - 420);
    if (t < T.jump) { flight.write(0); d.vel.set(0, 0, 0); d.speed = d.speedN = 0; d.perch = 1; return false; }
    once('jump', T.jump, () => { ctx.bus.emit('launch', {}); flight.speed = 17; flight.lift = 9; flight.pitch = .22; flight.vpitch = .3; cam.kick = .35; });
    const u = t - T.jump; d.perch = 1 - smooth(0, .5, u);
    // bond, bascule, piqué ; l'anticipation du relief fait la ressource
    const pit = u < .32 ? .16 : lerp(.1, -.92, smooth(.3, .95, u)); const rel = smooth(T.hand - .9, T.hand, t); if (flight.lift > 0 || u < .8) flight.lift -= 16 * h * (u < .8 ? 1 : 0);
    if (u < 1.9) flight.speed += h * lerp(20, 44, smooth(.3, 1, u));
    I.cmd = { x: 0, y: 0, pitch: u < 1.35 ? pit : undefined, free: u < .75, thrust: u < .8 ? 1 : 0 }; I.rel = rel; return t >= T.hand; };
  // composition des plans
  I.camera = (chase, out) => {
    const t = I.t; ctx.dragon.eyeWorld(eP, eN); const g = ctx.dragon.group, f = t1.set(0, 0, -1).applyQuaternion(g ? g.quaternion : d.quat), er = ctx.dragon.eyeRadius ?? .2;
    const k = smooth(0, 2.2, t); a.near = .06; a.fov = lerp(25, 21, k); { const dt = ctx.state.dt || 0; if (!eSon) eS.copy(eP); eSon += dt + 1e-6; eS.lerp(eP, 1 - Math.exp(-(.5 + 22 * (1 - smooth(.5, 2.4, eSon))) * dt)); } if (I.woke < 9) eP.lerp(eS, .34 * (1 - smooth(0, 1.4, I.woke))); /* la caméra ne suit qu'en partie : on voit la tête se soulever à chaque souffle */ a.pos.copy(eP).addScaledVector(eN, er * lerp(6.4, 5.4, k)).addScaledVector(f, er * lerp(.9, .3, k)); a.pos.y += er * .35 + .004 * wob(t * .8, 7); aimPose(a, eP.x + f.x * er * .25, eP.y + .01 * wob(t * .7, 8), eP.z + f.z * er * .25, .05);
    // tête de profil arrière, la vallée devant
    const px = perch.x, pz = perch.z, py = perch.y, k2 = ease(T.pull + 1, T.jump + .4, t), L = lerp; b.near = .12; b.fov = L(36, 50, k2);
    b.pos.set(L(eP.x - 6.6, px - 15, k2), L(eP.y + 1.3, py + stand + 8.6, k2), L(eP.z + 4.6, pz + 20, k2)); t2.set(L(eP.x + 5.2, px + 3, k2), L(eP.y - .5, py + stand - 3.5, k2), L(eP.z - 8.5, pz - 60, k2)); aimPose(b, t2.x, t2.y, t2.z);
    const w1 = ease(T.pull, T.pull + 2.15, t), w2 = ease(T.chase, T.hand, t); m.pos.lerpVectors(a.pos, b.pos, w1); m.fov = lerp(a.fov, b.fov, w1); m.near = .06; { const q = Math.pow(w1, 1.7); aimPose(m, lerp(eP.x + f.x * er * .25, t2.x, q), lerp(eP.y, t2.y, q), lerp(eP.z + f.z * er * .25, t2.z, q), .05 * (1 - w1)); } // le regard quitte l'œil après la caméra : il reste dans le cadre
    mixPose(m, chase, w2, out); out.near = t < T.pull + .9 ? .06 : lerp(.12, .5, smooth(T.pull + .9, T.chase, t)); return out; };
  return I;
}
