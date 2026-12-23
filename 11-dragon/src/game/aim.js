import { THREE, clamp, damp, lerp, smooth } from '../core.js';
// Visée : rayon caméra → curseur, marche sur le relief, aimantation vers esprits et cratères.
export function createAim(ctx) {
  const S = ctx.state, d = S.dragon, W = ctx.world, V = () => new THREE.Vector3(), o = V(), r = V(), hitP = V(), mp = V(), md = V(), tmp = V(), best = V(), off = V(), fw = V();
  const A = { power: .3, range: 120, lock: 0, kind: '', vol: -1, target: null, mouth: mp, ray: r, on: false, impT: 0 };
  A.rayTo = (x, y, out) => { const c = ctx.camera, t = Math.tan(c.fov * Math.PI / 360); return out.set(x * t * c.aspect, y * t, -1).normalize().applyQuaternion(c.quaternion); };
  A.reset = () => { A.power = .3; A.lock = 0; A.on = false; off.set(0, -8, -90).applyQuaternion(d.quat); };
  function march() { let t = 12, pt = 0; for (let i = 0; i < 70 && t < 1500; i++) { const y = o.y + r.y * t, h = W.heightAt(o.x + r.x * t, o.z + r.z * t), g = y - h; if (g < 0) { let a = pt, b = t; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (o.y + r.y * m < W.heightAt(o.x + r.x * m, o.z + r.z * m)) b = m; else a = m; } hitP.copy(o).addScaledVector(r, b); return true; } if (r.y > 0 && y > 620) break; pt = t; t += Math.max(4, g * .55); } hitP.copy(o).addScaledVector(r, 900); return false; }
  A.update = (dt, x, y, fire) => {
    // puissance : vitesse + rase-mottes, avec un élan qui se perd lentement
    let low = d.agl; for (const v of W.volcanoes) if (Math.hypot(d.pos.x - v.x, d.pos.z - v.z) < v.rc * 1.15) low = Math.min(low, Math.max(6, d.pos.y - v.rimY + 8));
    const pw = clamp(.14 + .62 * smooth(0, .8, d.speedN) + .42 * (1 - smooth(14, 105, low))) * (1 - .4 * d.frost); A.power = damp(A.power, pw, pw > A.power ? 2.6 : .4, dt); d.power = A.power; A.range = lerp(78, 172, A.power);
    ctx.dragon.mouthWorld(mp, md); o.copy(ctx.camera.position); A.rayTo(x, y, r); const ground = march(); fw.set(0, 0, -1).applyQuaternion(d.quat);
    // --- candidats ---
    let bs = 1; A.kind = ''; A.vol = -1; A.target = null;
    for (const s of S.spirits) { if (!s.alive) continue; tmp.copy(s.pos).sub(mp); const dm = tmp.length(); if (dm > A.range * 1.2 || tmp.dot(fw) < dm * .2) continue; tmp.copy(s.pos).sub(o); const dc = tmp.length(), an = tmp.angleTo(r) / (.12 + 9 / dc); if (an < bs) { bs = an; best.copy(s.pos).addScaledVector(s.vel, .12); A.kind = 'spirit'; A.target = s; } }
    for (let i = 0; i < 5; i++) { const v = W.volcanoes[i]; if (S.volcanoes[i].lit && S.volcanoes[i].lava > .6) continue; const dh = Math.hypot(v.x - mp.x, v.z - mp.z); if (dh > A.range * 1.2 + v.rc) continue;
      // point du cratère le plus proche du regard, ramené dans le bol et à portée
      let cx = hitP.x - v.x, cz = hitP.z - v.z; if (!ground) { const t = Math.max(0, (v.x - o.x) * r.x + (v.z - o.z) * r.z); cx = o.x + r.x * t - v.x; cz = o.z + r.z * t - v.z; } const rr = Math.hypot(cx, cz), m = v.rc * .62; if (rr > m) { cx *= m / rr; cz *= m / rr; }
      { // le jet doit se voir : on vise devant la tête, pas sous le ventre
        const fl = Math.hypot(fw.x, fw.z) || 1, ux = fw.x / fl, uz = fw.z / fl, ah = (v.x + cx - mp.x) * ux + (v.z + cz - mp.z) * uz, lack = 62 - ah; if (lack > 0) { cx += ux * lack; cz += uz * lack; const r2 = Math.hypot(cx, cz), m2 = v.rc * .78; if (r2 > m2) { cx *= m2 / r2; cz *= m2 / r2; } } }
      let px = v.x + cx, pz = v.z + cz; tmp.set(px, W.heightAt(px, pz), pz).sub(mp); let dm = tmp.length(); if (dm > A.range * 1.2) { // trop loin : on tente la lèvre la plus proche
        const k = v.rc * .8 / Math.max(1, dh); px = v.x + (mp.x - v.x) * k; pz = v.z + (mp.z - v.z) * k; tmp.set(px, W.heightAt(px, pz), pz).sub(mp); dm = tmp.length(); if (dm > A.range * 1.2) continue; }
      if (tmp.dot(fw) < dm * .12) continue; tmp.add(mp); const py = tmp.y; tmp.sub(o); const an = tmp.angleTo(r) / lerp(1.35, .46, smooth(v.rc * .9, v.rc * 2.6, dh)); if (an < bs * (A.kind ? .8 : 1)) { bs = an; best.set(px, py, pz); A.kind = 'crater'; A.vol = i; A.target = null; } }
    // --- point final ---
    let hit = false; if (A.kind) { tmp.copy(best); hit = true; } else { tmp.copy(hitP).sub(mp); const L = tmp.length(); if (ground && L < A.range) { hit = true; tmp.copy(hitP); } else { tmp.multiplyScalar(A.range / L).add(mp); const h = W.heightAt(tmp.x, tmp.z); if (tmp.y < h) { tmp.y = h; hit = true; } } }
    tmp.sub(mp); const L = tmp.length(), c = tmp.dot(fw) / Math.max(L, .01), cm = Math.cos(1.2); if (c < cm) { // le cou a ses limites
      const s = Math.sqrt(Math.max(1e-6, 1 - c * c)); tmp.addScaledVector(fw, -c * L).multiplyScalar(Math.sin(1.2) / s).addScaledVector(fw, cm * L); hit = A.kind !== '' && c > -.1; }
    off.lerp(tmp, 1 - Math.exp(-15 * dt)); S.aim.point.copy(mp).add(off); S.aim.hit = hit; if (hit && !A.kind) { const h = W.heightAt(S.aim.point.x, S.aim.point.z); if (S.aim.point.y < h) S.aim.point.y = h; }
    A.lock = damp(A.lock, A.kind ? 1 : 0, 9, dt);
    // --- souffle ---
    if (fire && !A.on) { A.on = true; ctx.bus.emit('breathStart', { power: A.power }); A.impT = .3; } else if (!fire && A.on) { A.on = false; ctx.bus.emit('breathStop', {}); }
    d.breath = damp(d.breath, A.on ? 1 : 0, A.on ? 9 : 7, dt); if (d.breath < .002) d.breath = 0;
    if (A.on && hit && A.kind !== 'spirit' && d.breath > .5) { A.impT -= dt; if (A.impT <= 0) { A.impT = .34; const p = S.aim.point; ctx.bus.emit('impact', { pos: { x: p.x, y: p.y, z: p.z } }); } }
  };
  return A;
}
