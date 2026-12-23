import { Engine } from './engine.js';
const q = new URLSearchParams(location.search);
const W = +q.get('w') || 960, H = +q.get('h') || Math.round(W * 804 / 1920), N = +q.get('n') || 8, set = q.get('set') || 'shots';
const canvas = document.getElementById('c'); canvas.width = W; canvas.height = H;
const engine = new Engine(canvas, W, H, N); window.engine = engine;
const FACTORY = { fortress: './fortress.js', city: './city.js', props: './props.js', stairs: './stairs.js', crowd: './crowd.js', atmosphere: './atmosphere.js' };
const cache = {}; engine.ctx.modules = cache; let current = null, active = [];
const mod = await import('./' + set + '.js'); const shots = mod.default;
async function getModule(name) {
  if (!cache[name]) { const f = await import(FACTORY[name] || './' + name + '.js'); const m = await f.create(engine.ctx); m.group.name = name; engine.scene.add(m.group); cache[name] = m; }
  return cache[name];
}
async function enter(shot) {
  if (current === shot) return; current?.exit?.(engine.ctx, cache); current = shot;
  for (const n of shot.modules) await getModule(n);
  for (const n in cache) cache[n].group.visible = shot.modules.includes(n);
  active = shot.modules.map(n => cache[n]);
  // let every module configure itself for the shot (visibility, crowd layout, fx cues...)
  for (const m of active) await m.enter?.(shot, engine.ctx);
  await shot.enter?.(engine.ctx, cache);
}
window.info = { shots: shots.map(s => ({ id: s.id, f0: s.f0, f1: s.f1 })), renderer: (() => { const g = engine.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; })() };
window.renderTo = async (frame, url, type = 'image/png') => {
  const on = shots.filter(s => frame >= s.f0 && frame < s.f1); if (!on.length) throw new Error('no shot for frame ' + frame);
  const t0 = performance.now(), parts = [];
  if (on.length === 1) parts.push({ shot: on[0], w: 1 });
  else { const [A, B] = on, k = (frame - B.f0 + 1) / (A.f1 - B.f0 + 1), m = k * k * (3 - 2 * k); parts.push({ shot: A, w: 1 - m }, { shot: B, w: m }); if (current === B) parts.reverse(); }
  parts.forEach(p => { p.enter = async () => { await enter(p.shot); return active; }; });
  await engine.renderFrame(parts, frame);
  const blob = await new Promise(r => canvas.toBlob(r, type, 0.95)); const ms = performance.now() - t0;
  await fetch(url, { method: 'POST', body: blob }); const i = engine.renderer.info.render; return { ms: Math.round(ms), tris: i.triangles, calls: i.calls };
};
window.ready = true;
