// Entrée du jeu en direct : souris, son, boucle, résolution adaptative.
import { createGame, T_END } from './game.js'; import { createHUD } from './hud.js'; import { createAudio, prepareAudio } from './audio.js'; import { clamp } from './shared.js';
const Q = new URLSearchParams(location.search); const canvas = document.getElementById('vue'), hudC = document.getElementById('viseur');
const size = () => { const dpr = Math.min(devicePixelRatio || 1, 2); let w = innerWidth * dpr, h = innerHeight * dpr; const k = Math.min(1, Math.sqrt(1920 * 1080 / (w * h))); return [Math.max(320, Math.round(w * k)), Math.max(180, Math.round(h * k))]; };
let [w, h] = size(), audio = null, actx = null, scale = +(Q.get('echelle') || .85);
// Le moteur sonore est construit pendant l'ouverture ; le premier geste n'a plus qu'à le réveiller. Les sons demandés
// pendant ce réveil (quelques dizaines de ms) sont gardés puis joués : le tout premier tir s'entend.
let prep = null, geste = 0, attente = [];
const enMarche = () => !!audio && actx.state === 'running';
const snd = (n, ...a) => { if (enMarche()) audio[n](actx.currentTime + .01, ...a); else if (audio && geste) attente.push([performance.now(), n, a]); };
function reveil() { if (!enMarche()) return; const t = performance.now(); for (const [q, n, a] of attente.splice(0)) if (t - q < 1000) audio[n](actx.currentTime + .01, ...a); }
function creerSon() { try { actx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); audio = createAudio(actx, { seed: 1, prep }); actx.onstatechange = reveil; } catch (e) { console.warn('son indisponible', e); actx = audio = null; } }
function unlock() { if (!geste) geste = performance.now(); if (actx && actx.state !== 'running') actx.resume().catch(() => {}); }
const input = { x: 0, y: .12, fire: false }; let auto = Q.has('auto');
const plays = () => { try { return +localStorage.getItem('vaisseau.parties') || 0; } catch { return 0; } };
const assist = () => [1, .74, .5, .4][Math.min(3, plays())]; // chaque défaite adoucit discrètement la partie suivante
async function boot() {
  const ui = createHUD({ hudCanvas: hudC, dom: true, w, h });
  const G = createGame({ canvas, w, h, snd, ui, quality: 1, scale }); prep = prepareAudio(1); // la banque de sons se calcule pendant que la carte graphique compile
  await Promise.all([G.prewarmAsync(), (async () => { while (!prep.step(12)) await new Promise(r => setTimeout(r, 0)); })()]); creerSon(); G.mark?.('son'); G.reset(assist()); window.JEU = G;
  G.S.hold = !auto && !enMarche(); // rien ne se joue en silence : le temps attend le premier clic
  const end0 = ui.end; ui.end = (s, won) => { try { localStorage.setItem('vaisseau.parties', won ? 1 : plays() + 1); } catch {} end0(s, won); };
  const move = e => { const r = canvas.getBoundingClientRect(); input.x = ((e.clientX - r.left) / r.width) * 2 - 1; input.y = 1 - ((e.clientY - r.top) / r.height) * 2; };
  addEventListener('pointermove', move); addEventListener('pointerdown', e => { unlock(); move(e); if (e.button === 0) input.fire = true; }); addEventListener('pointerup', () => input.fire = false); addEventListener('pointercancel', () => input.fire = false); addEventListener('blur', () => input.fire = false);
  addEventListener('contextmenu', e => e.preventDefault()); addEventListener('keydown', e => { unlock(); if (e.code === 'Space') { if (!ui.over) { input.fire = true; e.preventDefault(); } } }); addEventListener('keyup', e => { if (e.code === 'Space') input.fire = false; });
  document.getElementById('rejouer').addEventListener('click', () => { unlock(); input.fire = false; ui.reset(); G.reset(assist()); snd('restart'); });
  for (const n of ['pointerup', 'touchend', 'click']) addEventListener(n, unlock); // au doigt, le son n'est autorisé qu'au relâchement
  addEventListener('resize', () => { [w, h] = size(); G.resize(w, h, scale); ui.resize(w, h); });
  // temps GPU réel si disponible
  const gl = G.renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); const qs = []; let gpu = 0, ema = 0, cool = 60, iv = 16.7;
  let last = 0; const stats = window.STATS = { n: 0, over: 0, worst: 0, list: [] };
  function frame(now) {
    requestAnimationFrame(frame); if (document.hidden) { last = 0; return; } let dt = last ? (now - last) / 1000 : 1 / 60; last = now; const ms = dt * 1000; iv += (Math.min(ms, 60) - iv) * .05; stats.n++; stats.list.push(ms); if (stats.list.length > 20000) stats.list.shift();
    dt = clamp(dt, .001, .05);
    if (G.S.hold && (enMarche() || (geste && now - geste > 1000))) G.S.hold = false;
    G.step(dt, auto ? G.autopilot(dt, +(Q.get('auto') || 1)) : input); ui.update(dt, G, T_END);
    if (audio && actx.state === 'running') audio.update(actx.currentTime, dt, G.S.audio);
    let q = null; if (ext && qs.length < 4) { q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); } G.render(); if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); qs.push(q); }
    while (qs.length && gl.getQueryParameter(qs[0], gl.QUERY_RESULT_AVAILABLE)) { const d = gl.getParameter(ext.GPU_DISJOINT_EXT); if (!d) { gpu = gl.getQueryParameter(qs[0], gl.QUERY_RESULT) / 1e6; ema = ema ? ema + (gpu - ema) * .08 : gpu; } gl.deleteQuery(qs.shift()); }
    stats.gpu = ema; stats.scale = scale; stats.cpu = performance.now() - now;
    // résolution interne : descend vite, remonte prudemment
    if (--cool <= 0 && !Q.has('echelle')) { const load = ext && ema ? ema / 13.6 : iv / 17.6; let s = scale; if (load > 1.06 || iv > 19) s = Math.max(.5, scale - (load > 1.35 || iv > 24 ? .12 : .06)); else if (load < .8 && iv < 17.6) s = Math.min(1, scale + .05); if (Math.abs(s - scale) > .01) { scale = s; G.post.setSize(w, h, scale); cool = 50; } else cool = 25; }
  }
  document.getElementById('attente').classList.add('off'); requestAnimationFrame(frame);
}
requestAnimationFrame(() => setTimeout(boot, 20));
