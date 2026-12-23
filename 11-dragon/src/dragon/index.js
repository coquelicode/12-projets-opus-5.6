import { THREE, U, uni, clamp, lerp, smooth, damp, makeRng, vnoise } from '../core.js';
import { Builder, V } from './geo.js';
import { buildHead, shadowHead, EYE, HINGE, HS } from './head.js';
import { buildBody } from './body.js';
import { Rig, B, HEAD0, NN, NT, cr } from './rig.js';
import { Membranes, veinTexture } from './wing.js';
import * as SH from './shaders.js';
const D = Math.PI / 180, vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const STAND = 4.35; // hauteur du torse au-dessus du sol quand il est posé
export function createDragon(ctx) {
  const group = new THREE.Group(); group.name = 'dragon'; ctx.scene.add(group);
  const rig = new Rig(), m2 = (p, s = 1) => vec(p[0] * s, p[1], -p[2]), h0 = vec(...HEAD0), eR = m2(EYE.c).multiplyScalar(HS).add(h0), eL = m2(EYE.c, -1).multiplyScalar(HS).add(h0), aR = m2(EYE.a), u2 = m2(EYE.e2), kR = vec().crossVectors(aR, u2), aL = m2(EYE.a, -1), kL = vec().crossVectors(aL, m2(EYE.e2, -1)).negate();
  rig.jawPivot = m2(HINGE).multiplyScalar(HS).add(h0); const pivots = { cR: eR, cL: eL, xR: kR, xL: kL };
  // --- géométrie ---
  const core = new Builder(95000, 520000), plates = new Builder(100000, 460000), fine = new Builder(150000, 700000); const body = buildBody(core, plates, rig); buildHead(core, fine, HEAD0, B); const low = new Builder(14000, 60000); buildBody(low, null, rig, true); shadowHead(low, HEAD0, B);
  body.table = Array.from({ length: 25 }, (_, i) => { const z = -3 + 7.4 * i / 24, a = body.surf(z, 1.4).p, b = body.surf(z, .05).p, c = body.surf(z, 3.1).p; return [a[0] - .03, b[1] - .13, -c[1] + .07]; });
  const wings = new Membranes(rig, body);
  // --- matériaux ---
  const u = uni({ tBones: { value: rig.tex }, uResp: { value: 0 }, uNos: { value: 0 }, uSwell: { value: 0 }, uNosP: { value: vec(.17 * HS, .16 * HS + HEAD0[1], HEAD0[2] - 2.9 * HS) }, uFrost: { value: 0 }, uGlow: { value: 0 }, uGlowF: { value: 0 }, tVein: { value: veinTexture(wings) } });
  const mBody = new THREE.ShaderMaterial({ vertexShader: SH.BODY_VS, fragmentShader: SH.BODY_FS, uniforms: u }), mSh = new THREE.ShaderMaterial({ vertexShader: SH.SHADOW_VS, fragmentShader: SH.SHADOW_FS, uniforms: u, side: THREE.DoubleSide });
  const mWing = new THREE.ShaderMaterial({ vertexShader: SH.WING_VS, fragmentShader: SH.WING_FS, uniforms: u, side: THREE.DoubleSide });
  const eu = { ...u, uHeadM: { value: new THREE.Matrix4() }, uC: { value: eR }, uA: { value: aR }, uE1: { value: m2(EYE.e1) }, uE2: { value: u2 }, uR: { value: EYE.R * HS }, uPup: { value: .2 }, uNict: { value: 0 }, uLidU: { value: 0 }, uLidL: { value: 0 }, uGaze: { value: new THREE.Vector2() }, uEye: { value: .2 } };
  const mEye = new THREE.ShaderMaterial({ vertexShader: SH.EYE_VS, fragmentShader: SH.EYE_FS, uniforms: eu, side: THREE.DoubleSide });
  const mesh = (g, m, sh, name) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.name = name; if (sh) o.layers.enable(1); group.add(o); return o; };
  const bodyM = mesh(core.geometry(), mBody, false, 'corps'), shM = mesh(low.geometry(), mSh, true, 'ombre'); shM.userData.shadowMaterial = mSh; shM.onBeforeRender = (r, s, cam) => shM.geometry.setDrawRange(0, cam.isOrthographicCamera ? Infinity : 0); const plM = mesh(plates.geometry(), mBody, false, 'plaques'), fineM = mesh(fine.geometry(), mBody, false, 'écailles tête'); mesh(wings.geo, mWing, true, 'membranes');
  { const g = new THREE.SphereGeometry(1, 72, 40, 0, 6.2832, 0, 1.75); g.rotateX(Math.PI / 2); const n = g.attributes.position.count, p = new Float32Array(n * 6), s = new Float32Array(n * 2), ix = []; for (let k = 0; k < 2; k++) { p.set(g.attributes.position.array, k * n * 3); s.fill(k ? -1 : 1, k * n, k * n + n); for (const i of g.index.array) ix.push(i + k * n); } const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.BufferAttribute(p, 3)); e.setAttribute('side', new THREE.BufferAttribute(s, 1)); e.setIndex(ix); mesh(e, mEye, false, 'yeux'); }
  // --- état d'animation ---
  let A; const reset = () => { A = { rng: makeRng(303), ph: .3, amp: 0, thr: 0, w: vec(), pq: null, yaw: 0, pit: 0, jaw: 0, br: 0, pw: 0, roar: 0, frost: 0, dive: 0, nextBlink: 2.5, blink: 0, lastL: 0, kick: 0, tail: Array(NT).fill(0), tailP: Array(NT).fill(0), glow: 0, glowF: -3, t: 0, cut: ctx.state.cut, snap: 1, bil: .1, bank: 0, pup: .3, resp: 0, gx: 0, gy: 0, sac: 0, sx: 0, sy: 0, pe: null }; }; reset(); ctx.bus.on('restart', reset);
  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qi = new THREE.Quaternion(), t1 = vec(), t2 = vec(), HM = new THREE.Matrix4(), cq = new THREE.Quaternion(), cp = vec(), wR = { bil: 0, flut: 0 }, wL = { bil: 0, flut: 0 }, legO = { swing: 0 }, pt = vec(), pc = vec();
  const nz = (f, s) => vnoise(A.t * f, s, 17) * 2 - 1;
  function update(dt) {
    const d = ctx.state.dragon; group.position.copy(d.pos); group.quaternion.copy(d.quat); group.updateMatrixWorld(true); A.t += dt; const t = A.t; if (ctx.state.cut !== A.cut) { A.cut = ctx.state.cut; A.snap = 1; } // téléportation : plus d'inertie
    if (A.snap) { A.w.set(0, 0, 0); A.pq = null; A.tail.fill(0); A.tailP.fill(0); A.thr = d.thrust; A.br = d.breath; A.roar = d.roar; A.frost = d.frost; A.pw = d.power; A.dive = 0; A.bil = .1; if (!d.breath) { A.glow = 0; A.glowF = 1.5; A.jaw = 0; } }
    // vitesses angulaires locales mesurées
    if (A.pq && dt > 0) { q1.copy(A.pq).invert().multiply(d.quat); if (q1.w < 0) { q1.x = -q1.x; q1.y = -q1.y; q1.z = -q1.z; q1.w = -q1.w; } const an = 2 * Math.acos(clamp(q1.w, -1, 1)), s = Math.sqrt(1 - q1.w * q1.w); t1.set(0, 0, 0); if (s > 1e-5 && an < .5) t1.set(q1.x, q1.y, q1.z).multiplyScalar(an / s / dt).clampLength(0, 2.6); const k = 1 - Math.exp(-5 * dt); A.w.lerp(t1, k); } else A.pq = d.quat.clone(); A.pq.copy(d.quat);
    const roll = A.w.z, yawR = clamp(A.w.y, -1.4, 1.4), pitR = clamp(A.w.x, -1.4, 1.4), La = d.launch, frost = A.frost = damp(A.frost, d.frost, 5, dt);
    const perch = clamp(d.perch), pw = perch * (1 - smooth(.10, .40, La)), pb = perch * (1 - smooth(.34, .66, La)), pl = perch * (1 - smooth(.52, .70, La)), crouch = perch * smooth(0, .22, La) * (1 - smooth(.30, .46, La)), leap = smooth(.32, .5, La) * (1 - smooth(.75, 1, La));
    A.br = damp(A.br, d.breath, 9, dt); A.pw = damp(A.pw, d.power, 6, dt); A.roar = damp(A.roar, d.roar, 8, dt); const br = A.br, roar = A.roar;
    // --- battement ---
    A.thr = damp(A.thr, d.thrust, 3, dt); const launching = perch > .02 && La > .30, glideT = smooth(.04, .22, A.thr); let amp = Math.max(lerp(0, lerp(.42, 1, A.thr), glideT), launching || (La > .4 && La < 1) ? 1.12 : 0) * (1 - pw) * (1 - .35 * frost);
    A.dive = damp(A.dive, smooth(.25, .95, -d.pitch) * (1 - A.thr) * (.4 + .6 * d.speedN), 2.5, dt); amp *= 1 - .8 * A.dive; A.amp = pw > .98 ? 0 : damp(A.amp, amp, launching ? 16 : 3.2, dt);
    const f = lerp(.50, .92, A.thr) * (1 - .3 * frost); if (perch > .5 && La < .42) A.ph = 1 - 1e-6; else { const o = A.ph; A.ph += dt * (launching ? 1.0 : f); if (A.ph >= 1) { A.ph -= 1; if (A.amp > .16) ctx.bus.emit('flap', { strength: clamp(launching ? 1 : .25 + .75 * A.amp * (.5 + .5 * A.thr)) }); } if (o === A.ph) A.ph = o; }
    const p = A.ph, dS = .42, psi = p < dS ? Math.PI * p / dS : Math.PI * (1 + (p - dS) / (1 - dS)), a = A.amp, c = Math.cos(psi), sL = Math.sin(psi - .30), dn = Math.max(sL, 0), up = Math.pow(Math.max(-sL, 0), 1.2), s0 = Math.sin(psi);
    const gl = 1 - a, dv = A.dive; A.bil = damp(A.bil, .075 + a * (.115 * dn - .13 * up) + .03 * gl * d.speedN + .02 * br, 16, dt);
    for (const [S, sg, w] of [[rig.side.R, 1, wR], [rig.side.L, -1, wL]]) { const o = S.wp, turn = clamp(-yawR * sg * .9 + 0, -1, 1), micro = gl * (1 - pw), inn = Math.max(0, -turn) * .22 + 0, k = sg > 0 ? 0 : 3.7;
      o.elev = D * (gl * (17 + 3.5 * Math.sin(t * .9) + 1.6 * nz(1.1, k)) + a * (11 + 45 * c + 2 * nz(.8, k + 9)) + dv * 6 + 7 * leap) + roll * sg * .10 - turn * .05;
      o.sweep = D * (a * (-7 * dn + 9 * up) + micro * 1.5 * nz(.7, k + 5) + dv * 9 - 4 * br); o.twist = D * (19 + a * (-10 * dn + 19 * up) + micro * 1.8 * nz(1.3, k + 2)) + clamp(roll * sg * .16, -.22, .22) - .1 * pitR;
      o.fold = clamp(a * .40 * up + dv * .52 + inn * (1 - a * .5) + micro * .02 * nz(.9, k + 7) + .30 * frost * .6, 0, .8); o.b1 = D * (a * (7 * dn - 17 * up) - 9 * gl); o.b2 = D * (a * (13 * dn - 36 * up) - 10 * gl + 2 * micro * nz(1.2, k + 3)); o.b3 = D * (a * (10 * dn - 13 * up) + 6.5 * gl + 5 * dv); o.spread = 1 - .16 * a * up; w.bil = A.bil * (1 - pw); w.flut = (.35 + .9 * d.speedN) * (1 - pw) + .05; }
    // --- tronc ---
    const stand = pb, resp = A.resp = Math.sin(t * lerp(2.0, 1.25, perch)), lean = perch * (1 - smooth(.5, .9, La)); const gy = perch > .001 ? clamp((ctx.world.perch ? ctx.world.perch.pos.y : -1e9) - d.pos.y, -5.4, -2.7) : -100; const ground = perch > .001 ? (ctx.world.perch && Math.abs(ctx.world.perch.pos.y - d.pos.y) < 14 ? gy : -STAND) : -100;
    rig.rootQ.setFromAxisAngle(t1.set(1, 0, 0), D * (a * 3.4 * Math.sin(psi - .9) + 19 * stand - 11 * crouch + 15 * leap + .8 * resp * perch - 3 * br * (1 - perch))); rig.rootP.set(0, a * -.42 * Math.cos(psi - .8) + stand * (.05 * resp) - 1.05 * crouch, a * .16 * s0 + .5 * crouch + .10 * br);
    for (const an of rig.ang) an.x = an.y = an.z = 0; const iT = rig.iT; rig.ang[iT - 1].x = D * (a * 2.2 * Math.sin(psi - .5) + 3 * stand); rig.ang[iT + 1].x = D * (-a * 2.4 * Math.sin(psi - 1.3) + -7 * stand + 6 * crouch); rig.ang[iT - 1].y = yawR * .06; rig.ang[iT + 1].y = -yawR * .07;
    // --- regard : cou puis tête ---
    group.worldToLocal(pt.copy(d.look)); pt.sub(rig.headP); qi.copy(rig.rootQ).invert(); pt.applyQuaternion(qi); const L = pt.length() || 1; let ty = Math.atan2(-pt.x, -pt.z), tp = Math.asin(clamp(pt.y / L, -1, 1)); const beh = smooth(2.7, 1.9, Math.abs(ty)); ty = 1.25 * Math.tanh(ty / 1.25) * beh; tp = .85 * Math.tanh(tp / .85) * beh; ty += yawR * .16 * (1 - perch); tp += pitR * .10 * (1 - perch);
    if (A.snap) { A.yaw = ty; A.pit = tp; A.snap = 0; } A.yaw = damp(A.yaw, ty, 4.2, dt); A.pit = damp(A.pit, tp, 4.2, dt); let sy = 0, sp = 0; const S7 = [17, 19, 15, 3, -15, -23, -21], F7 = [5, 5, 3, 0, -4, -5, -4];
    for (let i = 0; i < NN; i++) { const an = rig.ang[NN - 1 - i], k = i / (NN - 1); an.y = A.yaw * .085 * (.7 + .6 * k) + D * (.9 * nz(.35, i * .35) + .7 * Math.sin(t * .8 - i * .5) * gl); an.x = D * (stand * (S7[i] + 1.1 * resp * (i < 3 ? .5 : -.5)) + (1 - stand) * F7[i] - a * 1.5 * Math.sin(psi - 1.1 + i * .30)) + A.pit * .062 * (1 - .5 * stand) + D * (-crouch * (i < 3 ? 13 : -9) - br * (1 - stand) * (i < 4 ? -1.6 : 2.2) + roar * (i < 4 ? 3.4 : -1.0) + .35 * br * Math.sin(t * 37 + i)); sy += an.y; sp += an.x; }
    const root = 2 * Math.asin(rig.rootQ.x) + rig.ang[iT - 1].x, lev = lerp(0, 1, .55 * (1 - stand) + stand); rig.head.x = clamp(A.pit - sp - lev * root + D * (6 * br * (1 - perch) * 0 + 14 * roar + .8 * resp * perch), -1.75, .9); rig.head.y = clamp(A.yaw - sy, -.8, .8); rig.head.z = -A.yaw * .10 + D * (2.0 * nz(.4, 31)) + roll * -.05 + .012 * roar * Math.sin(t * 41);
    // --- queue : onde décalée + contrepoids ---
    A.tail[0] = damp(A.tail[0], -yawR * .085 + D * (roll * 1.2), 7, dt); A.tailP[0] = damp(A.tailP[0], -pitR * .05, 7, dt); for (let i = 1; i < NT; i++) { A.tail[i] = damp(A.tail[i], A.tail[i - 1], 9, dt); A.tailP[i] = damp(A.tailP[i], A.tailP[i - 1], 9, dt); }
    const PT = [2, -4, -6, -6, -4, -1, 0, 1, 1, 0, -1, -2, -3]; for (let i = 0; i < NT; i++) { const an = rig.ang[iT + 2 + i], k = i / (NT - 1); an.y = (A.tail[i] * (.7 + .8 * k)) * (1 - stand) + D * ((1 - stand) * (1.3 + 1.5 * k) * Math.sin(t * (1.15 + .7 * d.speedN) - i * .48) + stand * (3.6 * Math.sin(i * .42 + .7) + (1.0 + 2.2 * k) * Math.sin(t * .75 - i * .42))); an.x = A.tailP[i] * (1 - stand) + D * (a * (1.6 + 3.0 * k) * Math.sin(psi - .9 - i * .50) + (1 - stand) * (i < 3 ? .8 : -.6) + stand * PT[i] - leap * 2.5); }
    rig.spine(perch > .02 && La < .5 ? ground : -100);
    // --- ailes, pattes ---
    legO.swing = clamp(.35 * a * Math.sin(psi - 1.2) + .25 * nz(.6, 50) - A.dive * .3 + pitR * .4, -1, 1); for (const S of [rig.side.R, rig.side.L]) { const mir = S === rig.side.L; rig.frame(iT - 1, mir, cq, cp); S.wing(cq, cp, S.wp, pw, ground); rig.frame(iT + 1, mir, cq, cp); S.leg(cq, cp, legO, pl, ground, perch * .55); }
    // --- mâchoire, narines, paupières, pupille ---
    A.jaw = damp(A.jaw, Math.max(.02 + .012 * resp, br * (.40 + .16 * A.pw), roar * .74) + br * .012 * Math.sin(t * 53), 15, dt); rig.jawA = A.jaw;
    A.nextBlink -= dt; if (A.nextBlink < 0) { A.blink = 1; A.nextBlink = 2.6 + A.rng() * 5.5; } if (A.blink > 0) A.blink = Math.max(0, A.blink - dt * 3.6); const bl = Math.sin(Math.min(1, (1 - A.blink) * 1.0) * Math.PI) * (A.blink > 0 ? 1 : 0) * (d.eyeOpen > .97 ? 1 : 0); const eo = clamp(d.eyeOpen) * (1 - .97 * bl) * (1 - .18 * br - .10 * roar + 0); rig.lidU = lerp(-.44, .47, smooth(0, 1, eo) * .6 + eo * .4); rig.lidL = lerp(-.42, -.76, eo);
    A.sac -= dt; if (A.sac < 0) { A.sac = .5 + A.rng() * 2; A.sx = (A.rng() - .5) * .07; A.sy = (A.rng() - .5) * .04; } A.gx = damp(A.gx, A.sx, 26, dt); A.gy = damp(A.gy, A.sy, 26, dt); eu.uGaze.value.set(A.gx, A.gy);
    A.pup = damp(A.pup, clamp(lerp(.62, .24, smooth(.35, .95, d.eyeOpen)) - .10 * br + .22 * roar - .05 * U.uDawn.value + .015 * Math.sin(t * 1.7), .08, .8), 3.2, dt); eu.uPup.value = A.pup; eu.uNict.value = clamp(Math.max(1 - smooth(.30, .92, d.eyeOpen), bl)); eu.uLidU.value = rig.lidU; eu.uLidL.value = rig.lidL; eu.uEye.value = .16 + .25 * br + .2 * roar + .10 * U.uRage.value;
    // --- braise interne ---
    const gt = Math.max(br * (.55 + .75 * A.pw), .035 + .05 * U.uRage.value); A.glow = damp(A.glow, gt, br > .05 ? 7 : 2.2, dt); A.glowF = damp(A.glowF, br > .02 ? -14 : 1.5, br > .02 ? 7 : 1.5, dt); u.uGlow.value = A.glow; u.uGlowF.value = lerp(A.glowF, -14, .75); u.uFrost.value = frost; u.uResp.value = resp * lerp(.45, 1, perch) + br * .8; u.uSwell.value = br * (.7 + .3 * Math.sin(t * 21)) + roar; u.uNos.value = clamp(.5 + .5 * resp + br + roar) * .9;
    rig.finish(pivots); wings.update(wR, wL, t);
    HM.multiplyMatrices(group.matrixWorld, rig.skin[B.HEAD]); eu.uHeadM.value.copy(HM); pc.setFromMatrixPosition(ctx.camera.matrixWorld);
  }
  fineM.onBeforeRender = (r, s, cam) => { t1.copy(h0).applyMatrix4(HM); const dd = t2.setFromMatrixPosition(cam.matrixWorld).distanceTo(t1); fineM.geometry.setDrawRange(0, dd < 26 * 40 / Math.max(20, cam.fov || 40) ? Infinity : 0); };
  update(0);
  return { group, update, span: 34, length: 30, standHeight: STAND, eyeRadius: EYE.R * HS, rig, wings, anim: () => A, tris: () => [core.k / 3, plates.k / 3, fine.k / 3, low.k / 3, core.n + plates.n + fine.n],
    mouthWorld(p, dir) { p.set(HEAD0[0], HEAD0[1] - .24 * HS, HEAD0[2] - 2.95 * HS).applyMatrix4(HM); dir.set(0, -.10 - A.jaw * .22, -1).normalize().transformDirection(HM); },
    eyeWorld(p, n) { n.copy(aL).transformDirection(HM); p.copy(eL).applyMatrix4(HM).addScaledVector(n, EYE.R * HS); } };
}
