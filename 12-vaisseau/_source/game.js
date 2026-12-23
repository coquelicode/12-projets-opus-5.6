// Le jeu : rail, visée, ennemis, géant, fins. Aucune horloge ici : step(dt) avance tout, de façon déterministe.
import * as THREE from 'three';
import { U, rng, clamp, lerp, smooth, damp, railAt, SLALOMS, CORRIDOR, BOSS_POS, CITY } from './shared.js';
import { createEnv } from './env.js';
import { createCity, createBoss } from './mega.js';
import { createPlayer, createEnemies, createFleet } from './ships.js';
import { createFX } from './fx.js';
import { createPost } from './post.js';

const V = () => new THREE.Vector3();
export const T_END = 180, T_BOSS = 141, DYING = 8, CUT = DYING + 2.4, FIN = DYING + 1.3; // déflagration, puis plan sur la ville, puis repère des renforts

// --------------------------------------------------------------- Scénario : [temps, type, x, y, distance, entrée, durée de vie]
// entrées : 'loin' | 'gauche' | 'droite' | 'dessous' | 'dessus' (survol du joueur)
function scenario() {
  const L = []; const g = (t, type, list, entry, life, gap = 0.45) => list.forEach((p, i) => L.push({ t: t + i * gap, type, x: p[0], y: p[1], d: p[2], entry: Array.isArray(entry) ? entry[i % entry.length] : entry, life }));
  // vague 1 : lents, grands, lisibles
  g(2.6, 0, [[3, 5, 78]], 'loin', 12);
  g(8.5, 0, [[-20, 6, 105], [20, 4, 105]], ['gauche', 'droite'], 13, .8);
  g(15.5, 0, [[-26, 10, 112], [0, 2, 104], [26, 10, 112]], 'dessus', 13, .8);
  g(24, 0, [[-32, 0, 118], [-11, 12, 110], [11, 12, 110], [32, 0, 118]], ['gauche', 'loin', 'loin', 'droite'], 13, .7);
  // slalom : quelques chasseurs isolés
  g(43, 1, [[-14, 6, 120]], 'dessus', 11); g(50, 1, [[16, 4, 120]], 'dessous', 11); g(56, 0, [[-8, 9, 110], [14, 9, 112]], 'loin', 11);
  // vague 2
  g(63.5, 1, [[-26, 3, 118], [-9, 11, 110], [9, 11, 110], [26, 3, 118]], ['gauche', 'dessus', 'dessus', 'droite'], 12, .5);
  g(71, 0, [[-30, 8, 125], [30, 8, 125]], ['gauche', 'droite'], 13); g(72, 2, [[0, 10, 150]], 'loin', 16);
  g(79.5, 1, [[-30, 12, 125], [-15, 2, 115], [0, 14, 110], [15, 2, 115], [30, 12, 125]], 'dessus', 11, .4);
  g(89, 1, [[-20, 0, 115], [20, 0, 115]], 'dessous', 11); g(90, 0, [[0, 12, 120]], 'loin', 11);
  // vague 3
  g(97, 1, [[-24, 10, 115], [-8, 2, 110], [8, 2, 110], [24, 10, 115]], ['gauche', 'dessous', 'dessous', 'droite'], 11, .35);
  g(103, 2, [[-14, 9, 150]], 'droite', 15);
  g(109, 1, [[12, 5, 118]], 'dessus', 10); g(113.5, 1, [[-14, 7, 118], [10, 10, 122]], 'loin', 10); 
  g(120, 1, [[-32, 4, 125], [-19, 13, 118], [-6, 5, 112], [6, 5, 112], [19, 13, 118], [32, 4, 125]], ['gauche', 'gauche', 'dessus', 'dessus', 'droite', 'droite'], 11, .35);
  g(127.5, 2, [[-22, 9, 155], [22, 9, 155]], ['gauche', 'droite'], 13, .9); g(129, 0, [[0, 3, 118]], 'loin', 11);
  return L.sort((a, b) => a.t - b.t);
}
const HP = [2, 3, 9], SIZE = [1, 0.85, 1.7], POINTS = [100, 150, 400], CITY_DMG = [5.5, 5, 11];
const FIRE_GAP = [3.6, 2.5, 1.9];

const LINES = [ // [t, texte, urgence]
  [0.7, 'Dernier pilote, à vous.', .3], [6.8, 'Ils visent la ville.', .5], [24.5, 'Ils sont quatre.', .4], [37.2, 'Entrez dans les glaces.', .5],
  [62.6, 'Deuxième vague !', .7], [72.5, 'Un gros. Droit devant.', .7], [96, 'Troisième vague !', .8], [127, 'Tenez encore un peu.', .6],
  [137, 'Le soleil disparaît…', .4], [144.5, 'Quelque chose arrive.', .8], [152.5, 'Visez les braises !', .9],
];

export function createGame({ canvas, w, h, snd, ui, quality = 1, scale = 1, seed = 7 }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: quality === 2 });
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.autoClear = false; renderer.info.autoReset = false;
  renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), bgScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, w / h, 0.5, 14000), bgCamera = new THREE.PerspectiveCamera(62, w / h, 200, 600000);
  const marks = []; const mark = n => marks.push([n, Math.round(performance.now())]);
  mark('debut');
  const env = createEnv({ renderer, scene, bgScene }); mark('env');
  const city = createCity({ scene }); mark('ville');
  const boss = createBoss({ scene }); mark('geant');
  const player = createPlayer(); scene.add(player.group); mark('joueur');
  const enemies = createEnemies(); mark('ennemis');
  const fleet = createFleet({ scene, count: 420 }); mark('flotte');
  const fx = createFX({ scene, renderer }); mark('fx');
  const post = createPost(renderer); post.setSize(w, h, scale); mark('post');
  enemies.types.forEach((ty, i) => fx.registerDebris(i, ty.chunks, ty.debrisMaterial));

  // Pools d'ennemis créés d'avance
  const pool = [0, 1, 2].map(ty => Array.from({ length: ty === 2 ? 4 : 10 }, () => { const e = enemies.spawn(ty); if (!e.group.parent) scene.add(e.group); e.setVisible(false); return { v: e, type: ty, busy: false, p: V(), lp: V(), w: V(), prevW: V(), vel: V(), entry: V(), scr: V(), inView: false }; }));

  const F = { pos: V(), fwd: V(), right: V(), up: V(), vel: V() }, F0 = { pos: V(), fwd: V(), right: V(), up: V() };
  const a = V(), b = V(), c = V(), d = V(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
  const S = {}; let R, SCN; const active = [];
  const bolts = Array.from({ length: 160 }, () => ({ pos: V(), prev: V(), dir: V(), vel: V(), loc: V(), lvel: V(), kind: 0, age: 0, live: false, target: null, ttl: 0 }));
  const drawn = [];
  const camPos = V(), camUp = V(), camLook = V(), pPos = V(), pVel = V(), aim = V(), bossW = V();

  function reset(assist = 1) {
    R = rng(seed); SCN = scenario();
    Object.assign(S, { mode: 'play', t: 0, real: 0, f: 0, score: 0, shownScore: 0, city: 100, hull: 100, hitAgo: 99, ox: 0, oy: -1, vx: 0, vy: 0, mx: 0, my: .1, fire: false, cool: 0, gun: 0, next: 0, line: 0,
      slow: 0, slowT: 9, slowCd: 0, chain: 0, chainT: 0, trauma: 0, flash: 0, hurt: 0, fireK: 0, thrust: .7, kills: 0, shots: 0, hits: 0, assist, bossOn: false, bossT: 0, bossHp: [], open: 0, charge: 0, chargeT: 9, beam: 0, beamT: 0, bossFire: 2,
      sun: 0, dying: 0, fade: 1, fleetK: 0, ended: false, finaleOn: false, volley: 0, warpT: 0, cityBoom: 0, ended: false, turn: 0, fov: 62, silenceOn: false, boomed: false, wave: 0, firstShot: false, lock: null, timeScale: 1, said: {}, sayAt: -9, sayQ: [], hold: false, go: 1, scoreAt: 0, coreFlash: 0, damageShown: 0, camK: 0, exposure: 1 });
    for (const l of pool) for (const e of l) { e.busy = false; e.v.setVisible(false); } active.length = 0;
    for (const o of bolts) o.live = false;
    player.reset(); player.group.visible = true; boss.reset(); boss.group.visible = false; env.resetObstacles(); env.setSun(0); city.setDamage(0); fx.reset(); fleet.update(0, 0, 0);
    S.bossHp = [15, 15, 15, 22].map(x => Math.round(x * lerp(.75, 1, assist)));
    for (const o of env.obstacles) { o.hp = Math.max(2, Math.round(o.r * .8)); o.near = false; o.passed = false; }
    frameAt(0, F); placePlayer(0); camPos.copy(F.pos).addScaledVector(F.fwd, -6).addScaledVector(F.up, 2); camUp.copy(F.up); camLook.copy(F.pos).addScaledVector(F.fwd, 60);
  }

  // ------------------------------------------------------------- repère du rail, prolongé par une danse autour du géant
  function frameAt(t, o) {
    railAt(Math.min(t, 158), o);
    const k = smooth(147, 163, t);
    if (k > 0) {
      const u = Math.max(0, t - 158), ph = .62 * Math.sin(u * .17), dist = lerp(900, 660, smooth(158, 170, t)) + 60 * Math.sin(u * .31);
      c.set(Math.sin(ph) * dist, -70 + 55 * Math.sin(u * .23 + 1), Math.cos(ph) * dist).add(BOSS_POS);
      o.pos.lerp(c, k);
      d.copy(BOSS_POS).sub(o.pos); d.y += 10; d.normalize(); o.fwd.lerp(d, k).normalize();
      o.right.crossVectors(o.fwd, UP).normalize(); o.up.crossVectors(o.right, o.fwd).normalize();
    }
    return o;
  }
  const toWorld = (l, out) => out.copy(F.pos).addScaledVector(F.right, l.x).addScaledVector(F.up, l.y).addScaledVector(F.fwd, l.z);
  const toLocal = (wv, out) => { b.copy(wv).sub(F.pos); return out.set(b.dot(F.right), b.dot(F.up), b.dot(F.fwd)); };
  const basis = (fwd, up, out) => { a.copy(fwd).negate().normalize(); b.crossVectors(up, a).normalize(); c.crossVectors(a, b); m4.makeBasis(b, c, a); return out.setFromRotationMatrix(m4); };

  const panOf = p => { a.copy(p).project(camera); return clamp(a.z < 1 ? a.x * .8 : (a.x > 0 ? -.7 : .7), -1, 1); };
  const distOf = p => clamp(p.distanceTo(camera.position) / 600);
  // messages écrits du contrôle : le signal radio et le texte partent ensemble ; chacun reste lisible 2 s au moins avant que le suivant le remplace
  const tell = (txt, urg) => { S.sayAt = S.real; ui?.say(txt); snd('radio', urg); };
  const say = (txt, urg = .5, key) => { if (key) { if (S.said[key]) return; S.said[key] = 1; } if (S.sayQ.length || S.real - S.sayAt < 2) { S.sayQ.push([txt, urg]); if (S.sayQ.length > 2) S.sayQ.shift(); } else tell(txt, urg); };
  const shake = k => { S.trauma = Math.min(1, S.trauma + k); };

  // ------------------------------------------------------------- joueur
  function placePlayer(dt) {
    pPos.copy(F.pos).addScaledVector(F.right, S.ox).addScaledVector(F.up, S.oy);
    a.copy(aim).sub(pPos); if (a.lengthSq() < 1) a.copy(F.fwd); a.normalize(); d.copy(F.fwd).lerp(a, .55).normalize();
    basis(d, F.up, q); S.bank = clamp(S.vx / 26 + S.turn * .9, -1.15, 1.15); q2.setFromAxisAngle(a.set(0, 0, 1), -S.bank * .85); q.multiply(q2);
    if (dt) player.group.quaternion.slerp(q, 1 - Math.exp(-9 * dt)); else player.group.quaternion.copy(q);
    player.group.position.copy(pPos); player.group.updateMatrixWorld(true);
  }
  function hurtPlayer(dmg, from) {
    if (S.mode !== 'play') return;
    S.hull -= dmg * lerp(.6, 1, S.assist); S.hitAgo = 0; S.hurt = 1; shake(.45); snd('playerHit', clamp(dmg / 14));
    a.copy(from).sub(pPos).normalize().multiplyScalar(2.4); b.copy(a).add(pPos); player.group.worldToLocal(b);
    b.x += (R() - .5) * 3; b.z += (R() - .5) * 4; player.addScar(b); fx.spark(pPos, a.normalize(), 'metal', 26);
    if (S.hull < 40) say('Votre coque lâche !', .9, 'coque');
    if (S.hull <= 0) lose('ship');
  }
  function hurtCity(dmg, p) {
    if (S.mode !== 'play') return;
    S.city = Math.max(0, S.city - dmg * lerp(.55, 1, S.assist)); ui?.cityHit(); snd('cityHit', distOf(a.set(0, 100, 0)));
    if (!p) { const an = R() * 6.28; p = d.set(Math.cos(an) * 330, lerp(-300, 600, R()), Math.sin(an) * 330); } city.hit(p);
    if (S.city < 70) say('La ville est touchée !', .8, 'v70'); if (S.city < 30) say('Elle ne tiendra plus !', 1, 'v30');
    if (S.city <= 0) lose('city');
  }

  // ------------------------------------------------------------- tirs
  const freeBolt = () => bolts.find(o => !o.live);
  function shoot() {
    const guns = player.guns, n = guns.length; S.shots++; S.fireK = 1; if (!S.firstShot) { S.firstShot = true; ui?.firstShot(); }
    for (let i = 0; i < 2; i++) {
      const o = freeBolt(); if (!o) return; const g = guns[(S.gun + i * Math.floor(n / 2)) % n]; g.getWorldPosition(o.pos); o.prev.copy(o.pos);
      a.copy(aim).sub(o.pos).normalize(); o.dir.copy(a); o.vel.copy(a).multiplyScalar(820).add(F.vel); o.kind = 0; o.age = 0; o.live = true; o.ttl = 1.5; o.target = S.lock; o.lead = i === 0;
      fx.muzzle(o.pos, a);
    }
    S.gun = (S.gun + 1) % n; snd('shot', clamp(S.ox / 40, -.4, .4)); S.trauma = Math.max(S.trauma, .09);
  }
  function enemyShoot(e) {
    const o = freeBolt(); if (!o) return; e.v.muzzle.getWorldPosition(o.pos); toLocal(o.pos, o.loc); o.prev.copy(o.pos);
    const sp = 95 + S.wave * 12, tt = o.loc.z / sp; const miss = (1.6 + 3.4 * S.assist) * .5;
    o.lvel.set(S.ox + S.vx * tt * .35 * S.assist + (R() - .5) * miss * 2, S.oy + (R() - .5) * miss * 2, 0).sub(o.loc).normalize().multiplyScalar(sp);
    o.kind = 1; o.age = 0; o.live = true; o.ttl = 9; o.target = null; o.dmg = e.type === 2 ? 11 : 7; snd('enemyShot', panOf(o.pos), distOf(o.pos)); fx.muzzle(o.pos, a.copy(F.fwd).negate());
  }

  // ------------------------------------------------------------- ennemis
  function spawn(s) {
    const e = pool[s.type].find(x => !x.busy); if (!e) return; e.busy = true; e.hp = Math.max(1, Math.round(HP[s.type] * (s.type === 2 ? lerp(.7, 1, S.assist) : 1))); e.age = 0; e.s = s; e.ph = R() * 6.28; e.fireT = FIRE_GAP[s.type] * (.7 + R() * .8); e.charge = 0; e.shotsLeft = 0; e.leave = 0;
    const E = e.entry; if (s.entry === 'loin') E.set(s.x * 3, s.y * 3 + 20, 620); else if (s.entry === 'gauche') E.set(-330, 60, 330); else if (s.entry === 'droite') E.set(330, 60, 330); else if (s.entry === 'dessous') E.set(s.x * 2, -170, 210); else E.set(s.x * .9, 26, -60);
    e.p.copy(E); e.lp.copy(E); toWorld(e.p, e.w); e.prevW.copy(e.w); e.v.setVisible(true); active.push(e); return e;
  }
  function removeEnemy(e) { e.busy = false; e.v.setVisible(false); const i = active.indexOf(e); if (i >= 0) active.splice(i, 1); if (S.lock === e) S.lock = null; }
  function kill(e) {
    fx.explosion(e.w, a.copy(F.vel).multiplyScalar(.75).addScaledVector(e.vel, .25).clone(), { size: SIZE[e.type], kind: 'enemy', type: e.type, quat: e.v.group.quaternion });
    snd('explosion', panOf(e.w), distOf(e.w), [.5, .45, .95][e.type]); shake([.3, .26, .6][e.type]); S.kills++;
    S.chain = S.chainT > 0 ? S.chain + 1 : 1; S.chainT = 3.4; S.score += POINTS[e.type] * Math.min(5, S.chain); ui?.kill(S.chain);
    if (S.chain % 3 === 0 && S.slowCd <= 0) { S.slowT = 0; S.slowCd = 5; snd('combo', S.chain); }
    if (S.kills === 1) say('Touché !', .5); else if (S.kills === 12) say('Quel tir !', .5); 
    removeEnemy(e);
  }
  function updateEnemy(e, dt) {
    e.age += dt; const s = e.s, slowW = s.type === 0 ? .55 : s.type === 1 ? 1.05 : .4, amp = s.type === 0 ? 7 : s.type === 1 ? 13 : 5, pr = e.prevP || (e.prevP = V()); pr.copy(e.p);
    const st = d.set(s.x + amp * Math.sin(slowW * e.age + e.ph), s.y + amp * .45 * Math.sin(slowW * 1.37 * e.age + e.ph * 2), s.d + 14 * Math.sin(slowW * .6 * e.age + e.ph));
    const k = smooth(0, s.entry === 'loin' ? (s.t < 4 ? 2.2 : 3) : 2.6, e.age); e.p.lerpVectors(e.entry, st, k);
    if (s.entry === 'gauche' || s.entry === 'droite') e.p.y += Math.sin(k * Math.PI) * 18;
    if (s.entry === 'dessus') e.p.y += Math.sin(k * Math.PI) * 6;
    if (S.t < 5.5) { e.p.x *= .5; e.p.y = lerp(e.p.y, 4, .5); } // encore dans le tunnel
    if (e.age > s.life) { e.leave += dt; const u = e.leave; e.p.z -= 40 * u + 75 * u * u; e.p.x += (s.x >= 0 ? 1 : -1) * 16 * u * u; e.p.y += 12 * u * u; if (e.p.z < -40) { removeEnemy(e); hurtCity(CITY_DMG[e.type]); return; } }
    e.vel.copy(e.p).sub(pr).divideScalar(Math.max(dt, 1e-4)); // vitesse locale
    e.prevW.copy(e.w); toWorld(e.p, e.w);
    const lx = e.vel.x, lz = e.vel.z; const wv = c.set(0, 0, 0).addScaledVector(F.right, e.vel.x).addScaledVector(F.up, e.vel.y).addScaledVector(F.fwd, e.vel.z + 30); const spd = wv.length();
    a.copy(pPos).sub(e.w).normalize(); wv.normalize(); const face = smooth(.55, .98, k) * (e.leave > 0 ? .4 : 1); const dirv = aimDir.copy(wv).lerp(a, face).normalize(); e.vel.copy(wv).multiplyScalar(spd);
    basis(dirv, F.up, q); q2.setFromAxisAngle(a.set(0, 0, 1), clamp(lx * .03, -1, 1)); q.multiply(q2);
    if (e.age <= dt * 1.5) e.v.group.quaternion.copy(q); else e.v.group.quaternion.slerp(q, 1 - Math.exp(-6 * dt)); e.v.group.position.copy(e.w);
    // tir : la bouche s'embrase 0,7 s avant (annonce), puis salve
    if (k > .97 && !e.leave && S.mode === 'play') {
      e.fireT -= dt; e.charge = clamp(1 - e.fireT / .7);
      if (e.fireT <= 0 && S.volley > 0) e.fireT = .12 + R() * .2; else if (e.fireT <= 0) { enemyShoot(e); S.volley = (e.shotsLeft > 0 ? .2 : lerp(1.7, .8, S.assist)) * (inSlalom(S.t) ? 2.1 : 1); if (e.shotsLeft > 0) { e.shotsLeft--; e.fireT = .24; } else { e.shotsLeft = e.type === 2 ? 2 : e.type === 1 && S.wave >= 3 ? 1 : 0; e.fireT = FIRE_GAP[e.type] * (.8 + R() * .6) * lerp(1.5, 1, S.assist); } }
    } else e.charge = 0;
    e.v.update(dt, S.t, { thrust: clamp(.5 + Math.abs(lz) / 120, .4, 1.5), charge: e.charge });
    a.copy(e.w).project(camera); e.scr.copy(a); e.inView = a.z < 1 && Math.abs(a.x) < 1.05 && Math.abs(a.y) < 1.05;
  }
  const aimDir = V();

  // ------------------------------------------------------------- géant
  const coreScr = [V(), V(), V(), V()];
  function updateBoss(dt) {
    if (!S.bossOn) { if (S.t < T_BOSS) return; S.bossOn = true; S.bossT = 0; boss.group.visible = true; snd('bossArrive'); }
    S.bossT += dt; const T = S.bossT, k = 1 - Math.pow(1 - clamp(T / 15), 2.6);
    bossW.set(-3500, 1500, -13600).lerp(BOSS_POS, k); boss.group.position.copy(bossW);
    basis(a.copy(camera.position).sub(bossW).lerp(b.set(0, 0, 1).multiplyScalar(1000), .5).normalize().clone(), UP, q); if (T < dt * 2) boss.group.quaternion.copy(q); else boss.group.quaternion.slerp(q, 1 - Math.exp(-.8 * dt));
    const wake = smooth(3.5, 9, T), left = S.bossHp.slice(0, 3).filter(x => x > 0).length;
    S.open = damp(S.open, left === 0 ? 1 : 0, 1.4, dt);
    if (S.mode === 'play' && T > 12.5) {
      S.bossFire -= dt; if (S.bossFire <= 0) { S.bossFire = lerp(1.15, .75, S.assist) * (left ? 1 : .8); const o = freeBolt();
        if (o) { const ci = Math.floor(R() * 3); o.pos.copy(boss.cores[ci].pos); toLocal(o.pos, o.loc); o.prev.copy(o.pos); const sp = 230; o.lvel.set(S.ox + (R() - .5) * 13, S.oy + (R() - .5) * 9, 0).sub(o.loc).normalize().multiplyScalar(sp); Object.assign(o, { kind: 1, age: 0, live: true, ttl: 7, target: null, dmg: 7 }); snd('enemyShot', panOf(o.pos), .5); } }
      // rayon vers la ville : 4,5 s de charge (interrompue si un noyau meurt), puis 2,6 s de feu
      if (S.beamT > 0) { S.beamT -= dt; S.beam = smooth(0, .3, 2.6 - S.beamT) * smooth(0, .4, S.beamT); shake(.03); if (!S.beamHit && S.beamT < 2.0) { S.beamHit = true; hurtCity(11, d.set(0, 250, -CITY.radius)); } }
      else { S.beam = 0; S.chargeT -= dt; if (S.chargeT < 4.5 && !S.charging) { S.charging = true; snd('bossCharge', 4.5); say('Il vise la ville !', 1, 'rayon'); }
        S.charge = S.charging ? clamp(1 - S.chargeT / 4.5) : damp(S.charge, 0, 3, dt); if (S.chargeT <= 0) { S.charging = false; S.chargeT = 15; S.beamT = 2.6; S.beamHit = false; snd('bossBeam', 2.6); } }
    }
    boss.update(dt, S.t, { wake, charge: S.charge * (S.mode === 'play' ? 1 : 0), open: S.open, dying: S.dying });
    if (S.beam > 0.001) fx.beam(boss.muzzle, d.set(0, 220, -CITY.radius * .6), 13, S.beam); else fx.beam(boss.muzzle, d.set(0, 220, -200), 13, 0);
    for (let i = 0; i < 4; i++) coreScr[i].copy(boss.cores[i].pos).project(camera);
  }
  const coreOpen = i => S.bossOn && S.bossT > 9 && S.bossHp[i] > 0 && (i < 3 || S.open > .6);
  function hitCore(i, p) {
    S.bossHp[i]--; S.hits++; boss.hitCore(i); fx.impact(p); fx.spark(p, a.copy(F.fwd).negate(), 'metal', 14); snd('hitEnemy', panOf(p), .5); S.score += 10;
    if (S.bossHp[i] > 0) return;
    boss.destroyCore(i); fx.explosion(boss.cores[i].pos, d.set(0, 0, 0).clone(), { size: 7, kind: 'core', type: 2 }); snd('coreDestroyed', i); shake(.9); S.flash = .35; S.score += 1000; S.charging = false; if (S.charge > 0) S.chargeT = Math.max(S.chargeT, 11); S.charge = 0; S.slowT = 0; S.slowCd = 2; S.lock = null;
    const left = S.bossHp.slice(0, 3).filter(x => x > 0).length;
    if (i < 3) say(left === 2 ? 'Un de moins !' : left === 1 ? 'Encore un !' : 'Le cœur s’ouvre !', .9); else win(true);
  }

  // ------------------------------------------------------------- fins
  function win(byPlayer) {
    if (S.mode !== 'play') return; S.mode = 'win'; S.f = 0; S.beam = 0; S.byPlayer = byPlayer; S.score += Math.round(S.city) * 50 + (byPlayer ? 5000 : 0);
    for (const e of [...active]) { fx.explosion(e.w, F.vel.clone(), { size: SIZE[e.type], kind: 'enemy', type: e.type }); removeEnemy(e); } for (const o of bolts) o.live = false;
    snd('bossDeath'); ui?.quiet(true); if (!byPlayer) say('Les renforts ! Ils tirent !', 1);
  }
  function lose(how) {
    if (S.mode !== 'play') return; S.mode = 'lose'; S.how = how; S.sayQ.length = 0; S.sayAt = -9; S.f = 0; ui?.quiet(true); snd('gameOver'); S.flash = .6; S.slowT = 0;
    if (how === 'ship') { fx.explosion(pPos, F.vel.clone(), { size: 1.6, kind: 'player', type: 1 }); snd('explosion', 0, 0, 1); player.group.visible = false; shake(1); say('Pilote ? Répondez…', .8); } else say('La ville est tombée.', .9);
  }

  function updateEnding(dt) {
    S.f += dt; const f = S.f;
    if (S.mode === 'win') {
      S.dying = clamp(f / DYING); if (f < DYING + 3) fx.bossDeath(bossW, f < DYING ? .8199 * f / DYING : .82 + .02 * (f - DYING)); /* les effets lancent la déflagration à .82 : même image que l'éclair et le son */ if (f < DYING) shake(.02 + .035 * S.dying);
      if (!S.byPlayer && f < 3) for (let i = 0; i < 2; i++) { const o = freeBolt(); if (!o) break; o.pos.set((R() - .5) * 2600, 1300 + R() * 500, 900 + R() * 900).add(bossW); o.prev.copy(o.pos); o.dir.copy(boss.cores[Math.floor(R() * 4)].pos).sub(o.pos).normalize(); o.vel.copy(o.dir).multiplyScalar(1500); Object.assign(o, { kind: 0, age: 0, live: true, ttl: 1.35, target: null, lead: false }); }
      if (f >= DYING && !S.boomed) { S.boomed = true; S.flash = 1; shake(1); }
      if (f >= CUT + .3 && !S.silenceOn) { S.silenceOn = true; snd('silence', 1.2); }
      if (f >= FIN + 6 && !S.finaleOn) { S.finaleOn = true; snd('finale'); }
      if (f > FIN + 6.3) say('Regardez le ciel.', .2, 'ciel'); if (f > FIN + 11.5) say('Ils sont venus. Tous.', .2, 'tous');
      S.fleetK = clamp((f - FIN - 5.6) / 15); S.sun = 1 + smooth(FIN + 9.5, FIN + 18, f);
      if (S.fleetK > 0 && S.fleetK < .8) { S.warpT = (S.warpT || 0) - dt; if (S.warpT <= 0) { S.warpT = .16 + R() * .3; snd('warp', R() * 1.6 - .8, .2 + R() * .7); } }
      if (f > FIN + 17 && !S.ended) { S.ended = true; ui?.end(S.score, true); }
    } else if (f > (S.how === 'city' ? 5.5 : 3.6) && !S.ended) { S.ended = true; ui?.end(S.score, false); }
  }

  // Caméras de fin : renvoie true si elles prennent la main
  const shipEnd = new THREE.Vector3(0, 250, -3300);
  function endCamera(dt) {
    const f = S.f;
    if (S.mode === 'win' && f >= CUT) {
      const u = f - CUT; boss.group.visible = false; pPos.copy(shipEnd); pPos.z += u * 9; a.set(.08, 0, 1).normalize(); basis(a, UP, q); q2.setFromAxisAngle(b.set(0, 0, 1), .16 * Math.sin(u * .35)); player.group.quaternion.copy(q.multiply(q2)); player.group.position.copy(pPos); player.group.visible = true;
      const an = smooth(7.5, 21, u) * 2.75 + u * .012, rad = lerp(13.5, 16, smooth(0, 9, u)) - 3.2 * smooth(12, 22, u); // tourne autour du vaisseau
      camPos.set(pPos.x + Math.sin(an) * rad, pPos.y + lerp(2.2, -.2, smooth(6, 20, u)), pPos.z - Math.cos(an) * rad);
      const lift = lerp(2.5, 5.5, smooth(3.5, 8, u)) - 3.4 * smooth(11, 20, u); camLook.copy(pPos); camLook.y += lift;
      const side = 1 - smooth(6.5, 13, u); if (side > 0) { camPos.x -= 6.2 * side; camPos.y += 1.5 * side; a.set(camPos.x + 1.2, camPos.y + .5, camPos.z + rad); camLook.lerp(a, side); } camUp.set(.05 * Math.sin(u * .2), 1, 0).normalize(); S.fov = lerp(50, 60, smooth(3, 9, u)) + 7 * smooth(12, 20, u); return true;
    }
    if (S.mode === 'lose' && S.how === 'city' && f > .9) {
      const u = f - .9, an = .5 + u * .035; camPos.set(Math.sin(an) * 1750, 330, -Math.cos(an) * 1750); camLook.set(0, 120, 0); camUp.copy(UP); S.fov = 52; player.group.visible = false;
      S.cityBoom = (S.cityBoom || 0) - dt; if (S.cityBoom <= 0 && u < 7) { S.cityBoom = .28 + R() * .3; const g = R() * 6.28; a.set(Math.cos(g) * 180, lerp(-300, 600, R()), Math.sin(g) * 180); fx.explosion(a, V(), { size: 3 + R() * 4, kind: 'core', type: 2 }); snd('explosion', R() - .5, .6, .8); } return true;
    }
    return false;
  }

  // ------------------------------------------------------------- pas de simulation
  function step(rdt, input) {
    S.real += rdt; if (input) { S.mx = clamp(input.x, -1, 1); S.my = clamp(input.y, -1, 1); S.fire = input.fire; }
    // ralenti : une demi-seconde réelle, entrée et sortie douces
    S.slowT += rdt; S.slowCd -= rdt; const sl = S.slowT < .62 ? smooth(0, .06, S.slowT) * (1 - smooth(.46, .62, S.slowT)) : 0; S.slow = sl; S.timeScale = lerp(1, .2, sl);
    // avant le premier clic : le vaisseau répond déjà à la souris, mais le temps reste suspendu dans le tunnel, avant le premier message
    S.go = S.hold ? 0 : Math.min(1, S.go + rdt * 5); if (S.go < 1) S.timeScale *= lerp(.07 * Math.max(0, 1 - S.t / .6), 1, S.go);
    const dt = rdt * S.timeScale, sdt = S.go < 1 ? rdt : dt; const play = S.mode === 'play';
    if (S.sayQ.length && S.real - S.sayAt >= 2) tell(...S.sayQ.shift());
    S.t += dt; const t = S.t; U.uTime.value = t;
    if (play) { S.wave = t < 7 ? 0 : t < 60 ? 1 : t < 95 ? 2 : t < T_BOSS ? 3 : 4; S.sun = smooth(127, 142, t); }

    // repère
    F0.pos.copy(F.pos); const back = S.mode === 'win' ? smooth(0, 7, S.f) * 520 : 0;
    frameAt(t, F); if (back) F.pos.addScaledVector(F.fwd, -back);
    if (dt > 0) F.vel.copy(F.pos).sub(F0.pos).divideScalar(dt); if (F.vel.length() > 400 || S.real <= rdt) F.vel.copy(F.fwd).multiplyScalar(100);
    frameAt(t + 1.2, F0); S.turn = damp(S.turn || 0, clamp(F0.fwd.dot(F.right) * 3.2, -1, 1), 3, dt);

    // le vaisseau suit la souris
    const free = play ? 1 : 0, tx = S.mx * CORRIDOR.x * free, ty = S.my * CORRIDOR.y * free, tun = 1 - .55 * (1 - smooth(3, 5, t));
    const nx = damp(S.ox, tx * tun, 4.6, sdt), ny = damp(S.oy, ty * tun, 4.6, sdt); S.vx = sdt ? (nx - S.ox) / sdt : 0; S.vy = sdt ? (ny - S.oy) / sdt : 0; S.ox = nx; S.oy = ny;

    // caméra
    const near = 1 - smooth(.2, 3.2, t), cd = lerp(11.5, 6.4, near), ch = lerp(3.15, 1.7, near); S.fov = damp(S.fov || 62, 62 + 5 * S.slow * -1 + (inSlalom(t) ? 6 : 0), 3, rdt);
    if (!endCamera(rdt)) {
      a.copy(F.pos).addScaledVector(F.right, S.ox * .7).addScaledVector(F.up, S.oy * .68 + ch).addScaledVector(F.fwd, -cd); camPos.copy(a);
      b.copy(F.pos).addScaledVector(F.fwd, 120).addScaledVector(F.right, S.ox * .7 + S.mx * 13 + S.turn * 9).addScaledVector(F.up, S.oy * .68 + S.my * 7 + 2); const ct = smooth(80, 87, t) * (1 - smooth(98, 105, t)); if (ct > 0) b.addScaledVector(F.right, 30 * ct); camLook.copy(b);
      camUp.copy(F.up).addScaledVector(F.right, S.turn * .3 + S.vx * .004).normalize();
    }
    S.trauma = Math.max(0, S.trauma - rdt * 1.25); const sh = S.trauma * S.trauma, n = S.real * 34;
    camera.position.copy(camPos); camera.up.copy(camUp); camera.lookAt(camLook);
    camera.rotateX(sh * .022 * Math.sin(n * 1.13 + 1)); camera.rotateY(sh * .022 * Math.sin(n * .93 + 4)); camera.rotateZ(sh * .03 * Math.sin(n * .71));
    if (Math.abs(camera.fov - S.fov) > .005) { camera.fov = S.fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();

    if (play) {
      // apparition, répliques
      while (S.next < SCN.length && SCN[S.next].t <= t) spawn(SCN[S.next++]);
      while (S.line < LINES.length && LINES[S.line][0] <= t) { const l = LINES[S.line++]; say(l[1], l[2]); }
      if (S.t > 5 && S.t < 20) S.score += 0;
    }
    for (let i = active.length - 1; i >= 0; i--) updateEnemy(active[i], dt);
    S.volley -= dt; if (S.bossOn || t >= T_BOSS && play) updateBoss(dt);

    // visée : rayon caméra→souris, aimantation douce
    const asp = camera.aspect; let best = null, bd = (S.wave <= 1 ? .1 : .075) * lerp(1.45, 1, S.assist), bp = null;
    for (const e of active) { if (!e.inView || e.p.z < 8) continue; const r = Math.hypot((e.scr.x - S.mx) * asp, e.scr.y - S.my) - e.v.radius * .8 / Math.max(20, e.p.z) / .6; if (r < bd) { bd = r; best = e; bp = e.w; } }
    S.lockCore = -1; if (S.bossOn && !best) for (let i = 0; i < 4; i++) if (coreOpen(i)) { const r = Math.hypot((coreScr[i].x - S.mx) * asp, coreScr[i].y - S.my) - .04; if (r < bd) { bd = r; bp = boss.cores[i].pos; S.lockCore = i; } }
    S.lock = best; if (bp) aim.copy(bp); else { a.set(S.mx, S.my, .5).unproject(camera).sub(camera.position).normalize(); aim.copy(camera.position).addScaledVector(a, S.bossOn ? 800 : 320); }
    if (S.mode !== 'win' || S.f < CUT) placePlayer(dt);
    pVel.copy(F.vel);

    // tirs du joueur
    S.cool -= dt; S.fireK = Math.max(0, S.fireK - dt * 9); if (play && S.fire && S.cool <= 0) { S.cool = .135; shoot(); }
    drawn.length = 0;
    for (const o of bolts) {
      if (!o.live) continue; o.age += dt; if (o.age > o.ttl) { o.live = false; continue; } o.prev.copy(o.pos);
      if (o.kind === 0) {
        if (o.target && o.target.busy) { a.copy(o.target.w).sub(o.pos); const L = a.length(); a.divideScalar(L || 1); if (a.dot(o.dir) > .75) { o.dir.lerp(a, 1 - Math.exp(-14 * dt)).normalize(); o.vel.copy(o.dir).multiplyScalar(820).add(F.vel); } }
        o.pos.addScaledVector(o.vel, dt);
        for (const e of active) { a.copy(e.w).sub(e.prevW); c.copy(o.prev).add(a); if (pointSegSafe(e.w, c, o.pos) < e.v.radius * .85 + 1.5) { o.live = false; if (o.lead) { e.hp--; S.hits++; } if (e.hp <= 0) kill(e); else { e.v.hit(); d.copy(F.fwd).negate(); fx.impact(o.pos); if (o.lead) snd('hitEnemy', panOf(e.w), distOf(e.w)); } break; } }
        if (o.live && S.bossOn && play) for (let i = 0; i < 4; i++) if (coreOpen(i) && pointSegSafe(boss.cores[i].pos, o.prev, o.pos) < boss.cores[i].r * 1.3 + 3) { o.live = false; if (o.lead) hitCore(i, o.pos); else fx.impact(o.pos); break; }
        if (o.live && inSlalom(t)) for (let i = 0; i < env.obstacles.length; i++) { const r = env.obstacles[i]; if (!r.alive) continue; if (Math.abs(r.x - o.pos.x) + Math.abs(r.z - o.pos.z) > 60) continue; if (pointSegSafe(d.set(r.x, r.y, r.z), o.prev, o.pos) < r.r) { o.live = false; fx.spark(o.pos, a.copy(F.fwd).negate(), 'ice', 10); if (o.lead && --r.hp <= 0) breakIce(i, false); break; } }
      } else {
        o.loc.addScaledVector(o.lvel, dt); toWorld(o.loc, o.pos); o.dir.copy(o.pos).sub(o.prev).sub(a.copy(F.vel).multiplyScalar(dt)); if (o.dir.lengthSq() > 1e-6) o.dir.normalize(); else o.dir.copy(F.fwd).negate();
        if (play && Math.abs(o.loc.z) < 3.5) { const dx = o.loc.x - S.ox, dy = o.loc.y - S.oy; if (Math.abs(dx) < 3 && Math.abs(dy) < 1.7) { o.live = false; hurtPlayer(o.dmg, d.copy(o.pos).addScaledVector(F.fwd, 3).clone()); continue; } }
        if (o.loc.z < -30) o.live = false;
      }
      if (o.live) drawn.push(o);
    }
    fx.bolts(drawn);

    // blocs du slalom
    if (play) for (let i = 0; i < env.obstacles.length; i++) { const r = env.obstacles[i]; if (!r.alive || r.passed) continue; const dx = r.x - pPos.x, dy = r.y - pPos.y, dz = r.z - pPos.z; const L = Math.sqrt(dx * dx + dy * dy + dz * dz); if (L > 45) continue;
      if (L < r.r * .85 + 1.8) { breakIce(i, true); hurtPlayer(6, d.set(r.x, r.y, r.z).clone()); } else if (dx * F.fwd.x + dy * F.fwd.y + dz * F.fwd.z < 0) { r.passed = true; if (L < r.r + 11) snd('rockNear', clamp((dx * F.right.x + dy * F.right.y + dz * F.right.z) / 10, -1, 1)); } }

    // états
    if (play) { S.hitAgo += dt; if (S.hitAgo > 3.5) S.hull = Math.min(100, S.hull + 3.4 * dt); if (t >= T_END) { win(false); } } else updateEnding(rdt === dt ? dt : rdt);
    S.chainT -= dt; if (S.chainT <= 0) S.chain = 0;
    S.hurt = Math.max(0, S.hurt - rdt * 1.6); S.flash = Math.max(0, S.flash - rdt * (S.mode === 'win' ? .55 : 2.2)); S.fade = Math.max(0, S.fade - rdt * 1.6);
    S.damageShown = damp(S.damageShown, clamp(1 - S.hull / 100) , 3, dt); player.setDamage(S.damageShown); city.setDamage(S.mode === 'lose' && S.how === 'city' ? 1 : clamp(1 - S.city / 100) * .8);
    const sp = S.mode === 'win' && S.f > CUT ? .25 : inSlalom(t) ? 1.15 : .85; S.thrust = damp(S.thrust, sp, 2, dt);
    player.update(dt, t, { thrust: S.thrust, bank: S.bank, pitch: clamp(S.vy / 18, -1, 1), fire: S.fireK });
    if (player.group.visible && S.hull < 55 && play) fx.trailSmoke(d.copy(pPos).addScaledVector(F.fwd, -3), F.vel, clamp((55 - S.hull) / 55));
    env.setSun(S.sun); env.sunLight.followShadow?.(pPos) ?? env.followShadow?.(pPos);
    env.update(dt, t, camera); city.update(dt, t); if (S.fleetK > 0) fleet.update(dt, t, S.fleetK);
    fx.speedDust(camera, S.mode === 'win' && S.f > CUT ? d.set(0, 0, 9) : F.vel); fx.update(dt, t, camera);
    S.inTunnel = 1 - smooth(2.6, 4.2, t); S.speedFx = (inSlalom(t) ? .42 : .22) * (S.mode === 'win' && S.f > CUT ? 0 : 1) + .35 * (1 - smooth(.5, 4, t));
    S.audio = Object.assign(S.audio || {}, { thrust: play ? S.thrust : S.mode === 'win' && !S.silenceOn ? .5 : .08, speed: inSlalom(t) ? 1 : .6, slow: S.slow, hurt: S.hurt, wave: S.wave, tension: clamp(1 - S.city / 100), bossDist: S.bossOn ? clamp(bossW.distanceTo(camera.position) / 9000) : 1, inTunnel: S.inTunnel, eclipse: clamp(S.sun > 1 ? 2 - S.sun : S.sun) });
  }
  function pointSegSafe(p, s0, s1) { const x = s1.x - s0.x, y = s1.y - s0.y, z = s1.z - s0.z, l = x * x + y * y + z * z; const k = l > 0 ? clamp(((p.x - s0.x) * x + (p.y - s0.y) * y + (p.z - s0.z) * z) / l) : 0; return Math.hypot(s0.x + x * k - p.x, s0.y + y * k - p.y, s0.z + z * k - p.z); }
  function inSlalom(t) { return SLALOMS.some(s => t > s[0] - .5 && t < s[1] + .5); }
  function breakIce(i, crash) { const r = env.obstacles[i]; env.shatter(i); r.alive = false; fx.iceBurst(new THREE.Vector3(r.x, r.y, r.z), r.r, a.copy(F.vel).multiplyScalar(crash ? .6 : .1).clone()); snd('iceBreak', panOf(d.set(r.x, r.y, r.z)), crash ? 0 : .3); if (!crash) { S.score += 25; shake(.15); } }

  // ------------------------------------------------------------- image
  const ro = { scene, camera, bgScene, bgCamera };
  function render(q = quality) {
    bgCamera.position.copy(camera.position); bgCamera.quaternion.copy(camera.quaternion); if (bgCamera.fov !== camera.fov || bgCamera.aspect !== camera.aspect) { bgCamera.fov = camera.fov; bgCamera.aspect = camera.aspect; bgCamera.updateProjectionMatrix(); } bgCamera.updateMatrixWorld();
    Object.assign(ro, { t: S.t, dt: 1 / 60, exposure: S.exposure, bloom: 1, flash: Math.max(S.flash * S.flash, fx.flash || 0), hurt: S.hurt, slow: S.slow, speed: S.speedFx, sunScreen: env.sunScreen, shock: fx.shock, fade: S.fade, quality: q });
    renderer.info.reset(); post.render(ro);
  }
  /** compile tout avant la première image visible */
  function showAll() { for (const l of pool) for (const e of l) { e.v.setVisible(true); e.v.group.position.set(0, 0, -200); } boss.group.visible = true; boss.group.position.set(0, 0, -3000); fleet.update(0, 0, .7); fx.explosion(new THREE.Vector3(0, 0, -100), V(), { size: 1, kind: 'enemy', type: 0 }); fx.iceBurst(new THREE.Vector3(0, 0, -100), 3, V()); step(1 / 60); boss.group.visible = true; }
  function flushGL() { const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
  function prewarm() { showAll(); render(); flushGL(); mark('chauffe'); }
  /** même chose, shaders compilés en parallèle par le pilote : ouverture bien plus rapide */
  async function prewarmAsync() {
    showAll(); renderer.debug.checkShaderErrors = false; renderer.setRenderTarget(post.targets.scene);
    const a1 = renderer.compileAsync(bgScene, bgCamera), a2 = renderer.compileAsync(scene, camera), a3 = post.compile?.(); renderer.setRenderTarget(null); mark('compil. lancée');
    await Promise.all([a1, a2, a3]); mark('compil. finie'); render(); flushGL(); mark('chauffe');
  }

  /** pilote automatique : renvoie {x,y,fire}. skill 1 = as, 0.3 = débutant */
  const AP = { x: 0, y: 0, vx: 0, vy: 0, lag: 0, tx: 0, ty: 0, R: rng(99) };
  function autopilot(rdt, skill = 1) {
    const sla = skill > .6 && inSlalom(S.t); let tx = sla ? .82 * Math.sin(S.t * 1.55) : .25 * Math.sin(S.t * .5), ty = sla ? .1 + .5 * Math.sin(S.t * 1.05 + 1) : .1 + .15 * Math.sin(S.t * .37), fire = false, w = 0; const asp = camera.aspect;
    let best = null, bs = 1e9; for (const e of active) { if (!e.inView || e.p.z < 25 || e.p.z > 400) continue; const sc = Math.hypot((e.scr.x - AP.x) * asp, e.scr.y - AP.y) + e.p.z * .0012 - (e === AP.last ? .3 : 0); if (sc < bs) { bs = sc; best = e; } }
    if (best) { AP.last = best; tx = best.scr.x; ty = best.scr.y; w = 1; }
    else if (S.bossOn) { let bi = -1, d0 = 1e9; for (let i = 0; i < 4; i++) if (coreOpen(i)) { const s = Math.hypot(coreScr[i].x - AP.x, coreScr[i].y - AP.y) - (i === AP.core ? .5 : 0); if (s < d0) { d0 = s; bi = i; } } if (bi >= 0) { AP.core = bi; tx = coreScr[bi].x; ty = coreScr[bi].y; w = 1; } }
    const onT = Math.hypot((tx - AP.x) * asp, ty - AP.y) < .13; fire = w > 0 && onT;
    if (inSlalom(S.t) || inSlalom(S.t + 1.5)) { // esquive : on cherche la position la plus dégagée proche de la visée
      let danger = false; for (const o of env.obstacles) { if (!o.alive || o.passed) continue; toLocal(d.set(o.x, o.y, o.z), c); if (c.z > -3 && c.z < 170 && Math.hypot(c.x - tx * CORRIDOR.x, c.y - ty * CORRIDOR.y) < o.r + 4.5) danger = true; } let bx = tx, by = ty, bc = 1e9; if (danger) for (let i = -4; i <= 4; i++) for (let j = -3; j <= 3; j++) { const X = i / 4 * .95, Y = j / 3 * .9; let cost = Math.hypot(X - AP.x, Y - AP.y) * .5 + Math.hypot(X - tx, Y - ty) * .35; for (const o of env.obstacles) { if (!o.alive || o.passed) continue; toLocal(d.set(o.x, o.y, o.z), c); if (c.z < -3 || c.z > 210) continue; const g = Math.hypot(c.x - X * CORRIDOR.x, c.y - Y * CORRIDOR.y) - o.r - 3.5; if (g < 0) cost += (4 - g) * (1.4 - c.z / 210); } if (cost < bc) { bc = cost; bx = X; by = Y; } }
      const k = .8 * skill + .2; tx = lerp(tx, bx, k); ty = lerp(ty, by, k); fire = w > 0 && Math.hypot((best ? best.scr.x : 9) - AP.x, (best ? best.scr.y : 9) - AP.y) < .3; }
    { for (const o of bolts) if (o.live && o.kind === 1 && o.loc.z > 0 && o.loc.z < 60) { const dx = S.ox - o.loc.x, dy = S.oy - o.loc.y; if (Math.abs(dx) < 4 && Math.abs(dy) < 3) tx += (dx >= 0 ? 1 : -1) * .3 * skill; } }
    AP.lag -= rdt; if (AP.lag <= 0) { AP.lag = .5; AP.nx = (AP.R() - .5) * (1 - skill) * .55; AP.ny = (AP.R() - .5) * (1 - skill) * .55; } tx = clamp(tx + AP.nx, -.98, .98); ty = clamp(ty + AP.ny, -.95, .95);
    const w0 = lerp(4.5, 9.5, skill); AP.vx += (w0 * w0 * (tx - AP.x) - 2 * w0 * AP.vx) * rdt; AP.vy += (w0 * w0 * (ty - AP.y) - 2 * w0 * AP.vy) * rdt; AP.x += AP.vx * rdt; AP.y += AP.vy * rdt;
    return { x: AP.x, y: AP.y, fire };
  }
  function resetAutopilot(g = 99) { Object.assign(AP, { x: 0, y: 0, vx: 0, vy: 0, lag: 0, last: null, core: -1, R: rng(g) }); }
  function resize(nw, nh, sc) { w = nw; h = nh; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); post.setSize(w, h, sc); }
  S.turn = 0; reset();
  return { S, step, render, reset, fleetK: () => S.fleetK, prewarm, prewarmAsync, autopilot, resetAutopilot, resize, post, renderer, camera, scene, env, city, boss, player, fleet, fx, marks, mark, active, coreScr, coreOpen, F, win, lose, bolts };
}
