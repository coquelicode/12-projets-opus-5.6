import { THREE, U, makeRng, makeBus, initialState, clamp } from './core.js';
import { createPipeline } from './render.js';
import { createWorld } from './world/index.js';
import { createDragon } from './dragon/index.js';
import { createFx } from './fx/index.js';
import { createAudio, bankPending } from './audio/index.js';
import { createGame } from './game/index.js';
const q = new URLSearchParams(location.search), manual = q.has('manual');
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: manual });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
const ctx = { THREE, U, renderer, scene: new THREE.Scene(), fxScene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(55, 16 / 9, .5, 12000), bus: makeBus(), rng: makeRng(+(q.get('seed') || 20)), state: initialState(), opts: { msaa: +(q.get('msaa') ?? 2), manual, wait: q.has('eveil') || undefined, auto: q.has('auto'), film: q.has('film') }, canvas };
ctx.camera.layers.enableAll();
ctx.pipeline = createPipeline(ctx); ctx.post = ctx.pipeline.post;
ctx.world = createWorld(ctx); ctx.dragon = createDragon(ctx); ctx.fx = createFx(ctx); ctx.game = createGame(ctx);
// --- son : le vrai AudioContext n'existe qu'après un geste ---
ctx.audio = null; ctx.audioLog = null; let pre = null;
function prepAudio() { if (pre || manual) return; const ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); pre = { ac, au: createAudio(ac, ac.destination) }; }
function startAudio() { if (ctx.audio || manual) return; prepAudio(); ctx.ac = pre.ac; ctx.audio = pre.au; pre.ac.resume(); }
ctx.audioReady = () => manual || !!(ctx.audio?.engine && ctx.ac.state === 'running');
for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, () => { startAudio(); if (ctx.ac?.state === 'suspended' && !document.hidden) ctx.ac.resume(); }, { passive: true });
document.addEventListener('visibilitychange', () => { if (!ctx.ac) return; document.hidden ? ctx.ac.suspend() : ctx.ac.resume(); });
ctx.bus.on('*', (n, d) => { ctx.audio?.event(n, d, ctx.ac.currentTime); ctx.audioLog?.push({ t: ctx.state.t, n, d: JSON.parse(JSON.stringify(d)) }); });
export function audioFrame(S) { const d = S.dragon, c = ctx.camera.position; return { phase: S.phase, lit: S.lit, rage: S.rage, dawn: S.dawn, quake: S.quake, speedN: d.speedN, agl: d.agl, breath: d.breath, power: d.power, thrust: d.thrust, perch: d.perch, roar: d.roar, frost: d.frost, timeLeftN: S.timeLeft / S.timeTotal, erupt: Math.max(...S.volcanoes.map(v => v.erupt)), lavaNear: Math.max(0, ...S.volcanoes.map((v, i) => { const p = ctx.world.volcanoes[i]; return v.lava * clamp(1 - Math.hypot(p.x - c.x, p.craterY - c.y, p.z - c.z) / 900); })), lakeNear: clamp(1 - Math.hypot(ctx.world.lake.x - c.x, ctx.world.lake.z - c.z) / 400) * clamp(1 - d.agl / 60), heat: Math.max(...S.volcanoes.map(v => v.lit ? 0 : v.heat)), spirits: S.spirits.filter(s => s.alive).length }; }
// --- boucle ---
const G = { ctx, override: null, freeCam: null, frames: 0 };
function step(dt) { const S = ctx.state; S.dt = dt; S.t += dt; U.uTime.value = S.t; ctx.game.update(dt); G.override?.(ctx, dt); ctx.dragon.update(dt); ctx.game.lateUpdate(dt); if (G.freeCam) { const f = G.freeCam, c = ctx.camera; c.position.fromArray(f.pos); c.up.set(0, 1, 0); c.lookAt(...f.look); c.fov = f.fov || 45; c.near = f.near || .1; c.updateProjectionMatrix(); c.updateMatrixWorld(); } U.uDawn.value = S.dawn; U.uRage.value = S.rage; U.uQuake.value = S.quake; const vt = dt * (S.timeScale ?? 1); ctx.world.update(vt); ctx.fx.update(vt); const af = ctx.audio || ctx.audioLog ? audioFrame(S) : null; if (ctx.audio) ctx.audio.frame(af, ctx.ac.currentTime); ctx.audioLog?.push({ t: S.t, f: af }); }
let scale = +(q.get('scale') || 0), dyn = scale ? 0 : 1; if (!scale) scale = .8;
function resize() { const w = innerWidth, h = innerHeight, k = Math.min(1, 1920 / (w * devicePixelRatio)) * devicePixelRatio, W = Math.round(w * k), H = Math.round(h * k); if (renderer.domElement.width !== W || renderer.domElement.height !== H) renderer.setSize(W, H, false); ctx.camera.aspect = w / h; ctx.camera.updateProjectionMatrix(); ctx.pipeline.setSize(Math.round(W * scale), Math.round(H * scale)); }
addEventListener('resize', resize); resize();
function render() { renderer.info.reset(); ctx.pipeline.render(); G.frames++; }
G.step = step; G.render = render; G.advance = (s, dt = 1 / 60) => { const n = Math.round(s / dt); for (let i = 0; i < n; i++) step(dt); render(); }; G.setScale = s => { dyn = 0; scale = s; resize(); };
G.stats = () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, points: renderer.info.render.points, scale, size: ctx.pipeline.size, t: ctx.state.t, phase: ctx.state.phase });
G.gpuBench = (n = 60) => { const px = new Uint8Array(4), gl = renderer.getContext(); const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); render(); sync(); const t0 = performance.now(); let cpu = 0; for (let i = 0; i < n; i++) { const a = performance.now(); step(1 / 60); render(); cpu += performance.now() - a; sync(); } return { ms: +((performance.now() - t0) / n).toFixed(2), cpuMs: +(cpu / n).toFixed(2), ...G.stats() }; };
G.audioFrame = audioFrame; G.createAudio = createAudio; window.__g = G;
// préchauffe : dessine une fois TOUS les matériaux (même cachés) pour que rien ne se compile en plein vol
{ const save = []; for (const sc of [ctx.scene, ctx.fxScene]) sc.traverse(o => { const g = o.geometry, inst = g?.isInstancedBufferGeometry; save.push([o, o.visible, o.frustumCulled, o.count, g, inst ? g.instanceCount : 0, g ? g.drawRange.count : 0]); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh && !o.count) o.count = 1; if (inst && !g.instanceCount) g.instanceCount = 1; if (g && !g.drawRange.count) g.drawRange.count = 3; });
  render(); render(); for (const [o, v, f, c, g, n, dr] of save) { o.visible = v; o.frustumCulled = f; if (o.isInstancedMesh) o.count = c; if (g?.isInstancedBufferGeometry) g.instanceCount = n; if (g) g.drawRange.count = dr; } G.frames = 0; }
if (!manual) { // résolution dynamique : vise 60 i/s
  let last = 0, ema = 16, cool = 90; const loop = now => { requestAnimationFrame(loop); const raw = last ? now - last : 16.7; last = now; if (!pre && ctx.game.intro.wait && ctx.state.t > .8 && !bankPending()) prepAudio(); step(clamp(raw / 1000, .001, .05)); render(); if (raw < 200) ema += (raw - ema) * .06; if (dyn && --cool < 0) { if (ema > 18.6 && scale > .5) { scale = Math.max(.5, scale - .06); cool = 45; resize(); } else if (ema < 17.1 && scale < 1 && cool < -420) { scale = Math.min(1, scale + .04); cool = 60; resize(); } } }; requestAnimationFrame(loop);
}
G.ready = true;
