// Page de tournage / simulation : pas fixe 1/60 s, aucune horloge réelle.
import { createGame, T_END } from './game.js'; import { createHUD } from './hud.js'; import { createAudio } from './audio.js'; import * as THREE from 'three';
const W = 1920, H = 1080, DT = 1 / 60;
let G, ui, log = [], frame = 0, skill = 1, hudC, mix, mg, states = [];
const snd = (n, ...a) => log.push([frame, n, ...a.map(x => typeof x === 'number' ? +x.toFixed(3) : x)]);
window.init = (o = {}) => {
  document.body.style.cssText = 'margin:0;background:#000'; const c = document.createElement('canvas'); document.body.append(c); hudC = document.createElement('canvas');
  mix = document.createElement('canvas'); mix.width = W; mix.height = H; mg = mix.getContext('2d', { willReadFrequently: true, alpha: false });
  ui = createHUD({ hudCanvas: hudC, dom: false, w: W, h: H }); const say0 = ui.say; ui.say = t => { log.push([frame, 'texte', t]); say0(t); };
  G = createGame({ canvas: c, w: W, h: H, snd, ui, quality: o.quality ?? 2, scale: 1, seed: o.seed ?? 7 }); G.prewarm(); restart(o); window.G = G; window.THREE = THREE; return G.marks;
};
function restart(o) { skill = o.skill ?? 1; log = []; states = []; frame = 0; G.reset(o.assist ?? 1); G.resetAutopilot(o.pilote ?? 99); ui.reset(); ui.firstShot(); }
window.restart = restart;
const tick = () => { G.step(DT, G.autopilot(DT, skill)); ui.update(DT, G, T_END); states.push({ ...G.S.audio }); frame++; };
/** partie entière sans image : journal + résumé (équilibrage, repérage) */
window.simulate = (o = {}) => { restart(o); const cur = []; let max = o.max ?? 60 * 240; const kills = [], t0 = performance.now(); let k = 0, sl = false, near = 0;
  while (frame < max && !G.S.ended) { tick(); const S = G.S; if (o.passive) { S.fire = false; } if (S.kills !== k) { kills.push(+(frame / 60).toFixed(1)); k = S.kills; } if (S.slow > .5 !== sl) { sl = S.slow > .5; if (sl) cur.push(['ralenti', +(frame / 60).toFixed(2), +S.t.toFixed(1)]); } if (frame % 600 === 0) cur.push([+(frame / 60).toFixed(0) + 's', 'jeu ' + S.t.toFixed(0), S.mode, 'ville ' + S.city.toFixed(0), 'coque ' + S.hull.toFixed(0), 'score ' + S.score, 'actifs ' + G.active.length, 'boss ' + S.bossHp.join('/')]); }
  const S = G.S; return { fin: S.mode, parJoueur: S.byPlayer, how: S.how, t: +S.t.toFixed(1), reel: +(frame / 60).toFixed(1), ville: +S.city.toFixed(0), coque: +S.hull.toFixed(0), score: S.score, kills: k, tirs: S.shots, touches: S.hits, ms: +((performance.now() - t0) / frame).toFixed(2), cur, tk: kills, log: o.log ? log : undefined }; };
/** avance sans dessiner jusqu'à l'image f */
window.goTo = f => { while (frame < f) tick(); return [frame, +G.S.t.toFixed(2), G.S.mode]; };
const hud = o => { if (o.hud === false) return; mg.drawImage(hudC, 0, 0); };
window.photo = (o = {}) => { G.render(o.quality ?? 2); mg.drawImage(G.renderer.domElement, 0, 0); hud(o); if (!mix.parentNode) { document.body.innerHTML = ''; document.body.append(mix); } return { t: +G.S.t.toFixed(2), calls: G.renderer.info.render.calls, tri: G.renderer.info.render.triangles }; };
/** tourne n images et les envoie brutes au serveur local */
window.shoot = async (n, url, o = {}) => { for (let i = 0; i < n; i++) { tick(); G.render(2); mg.drawImage(G.renderer.domElement, 0, 0); hud(o); const px = mg.getImageData(0, 0, W, H); await fetch(url, { method: 'POST', body: px.data }); } return frame; };
window.getLog = () => log; window.getStates = (a, b) => states.slice(a, b);
/** temps par image sur la carte réelle */
window.bench = (n = 60, q = 1, sc = 1) => { G.post.setSize(W, H, sc); const gl = G.renderer.getContext(), px = new Uint8Array(4), rd = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); G.render(q); rd(); const t0 = performance.now(); for (let i = 0; i < n; i++) { G.render(q); rd(); } const g = (performance.now() - t0) / n; const t1 = performance.now(); for (let i = 0; i < n; i++) tick(); return { t: +G.S.t.toFixed(1), gpu: +g.toFixed(2), cpu: +((performance.now() - t1) / n).toFixed(2), calls: G.renderer.info.render.calls, tri: G.renderer.info.render.triangles }; };
/** son : rejoue le journal dans un contexte hors ligne. ev=[[t,nom,...]], st=[états à 60/s], dur en s */
window.renderAudio = async (ev, st, dur, url) => { const ctx = new OfflineAudioContext(2, Math.ceil(dur * 48000), 48000), A = createAudio(ctx, { seed: 1 }); ev.sort((a, b) => a[0] - b[0]); let j = 0, i = 0;
  const pump = T => { for (; i < st.length && i / 60 < T; i++) { const t = i / 60; while (j < ev.length && ev[j][0] <= t) { const [T0, n, ...a] = ev[j++]; if (n !== 'texte') A[n](Math.max(0, t) + .01, ...a); } A.update(t, DT, st[i]); } };
  pump(.5); for (let T = .5; T < dur; T += .5) ctx.suspend(T - .06).then(() => { pump(T + .5); ctx.resume(); });
  const b = await ctx.startRendering(), L = b.getChannelData(0), Rr = b.getChannelData(1), o = new Float32Array(L.length * 2); for (let i = 0; i < L.length; i++) { o[2 * i] = L[i]; o[2 * i + 1] = Rr[i]; } await fetch(url, { method: 'POST', body: o.buffer }); return o.length; };
window.pret = true;
