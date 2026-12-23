// The film, frame by frame: one real flight by the autopilot at a fixed 1/60 s, eight moments cut out of it, then the end screen.
// node tools/film.mjs <folder> <moment 0-8> [every n-th frame as png]   (FILE=index_anglais.html films another build)
// Each moment is written to <folder>/<moment>.mkv without loss; tools/film.sh runs them side by side and joins them.
import p from 'puppeteer-core'; import { spawn } from 'child_process'; import { mkdirSync, writeFileSync } from 'fs';
const [, , S, M, STILL] = process.argv, m = +M, FILE = process.env.FILE || 'index.html', WARM = 45;
// [first frame in the film, first frame in the flight, length]
const CUT = [[0, 12, 396], [396, 878, 156], [552, 1816, 313], [865, 2442, 314], [1179, 2913, 313], [1492, 3382, 313], [1805, 4165, 313], [2118, 4791, 313], [2431, -1, 120]], [at, from, len] = CUT[m], END = +(process.env.END0 || 101);
mkdirSync(S, { recursive: true });
const b = await p.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, userDataDir: `${S}/prof${m}`, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--force-color-profile=srgb'], defaultViewport: { width: 1920, height: 1080 } });
const g = await b.newPage(), out = []; g.on('console', e => { if (/error|warn/.test(e.type())) out.push(e.text().slice(0, 300)); }); g.on('pageerror', e => out.push('PAGEERR ' + String(e.stack || e).slice(0, 300)));
await g.evaluateOnNewDocument(seed => {
  localStorage.clear(); localStorage.setItem('orison.runs', '5'); let a = seed >>> 0; Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // long timers and every CSS animation follow the film's own clock
  const T = window.__v = { t: 0, q: [], an: new Map() }, st = window.setTimeout, ct = window.clearTimeout; let id = 1e9;
  window.setTimeout = (f, d, ...x) => { if (d >= 3000) { T.q.push({ id: ++id, at: T.t + d, f }); return id; } return st(f, d, ...x); }; window.clearTimeout = i => { if (i >= 1e9) T.q = T.q.filter(q => q.id !== i); else ct(i); };
  T.sync = () => { for (const n of document.getAnimations()) { if (!T.an.has(n)) { T.an.set(n, T.t); n.pause(); } const e = n.effect.getComputedTiming().endTime, c = T.t - T.an.get(n); if (c >= e) { T.an.delete(n); n.finish(); } else n.currentTime = c; } };
  T.frame = draw => { T.t += 1000 / 60; for (const q of T.q.filter(q => q.at <= T.t)) { T.q = T.q.filter(k => k !== q); q.f(); } __o.step(1 / 60); if (draw) __o.draw(); T.sync(); };
}, +(process.env.SEED || 1));
await g.goto(new URL('../' + FILE, import.meta.url).href + '?dev'); await g.waitForFunction(() => window.__o?.ready, { timeout: 100000, polling: 100 });
await g.evaluate(k => { __o.res.k = k; dispatchEvent(new Event('resize')); }, +(process.env.K || 1.5));
await g.evaluate(() => { __o.hook(); __o.start(); __o.run.auto = true; __o.run.god = false; });
if (from >= 0) await g.evaluate((n, w) => { for (let i = 0; i < n; i++) __v.frame(i >= n - w); }, from, WARM);
else {
  await g.evaluate(() => { while (__o.state !== 'end') __v.frame(false); }); await g.waitForFunction(() => document.querySelector('#end.show'), { timeout: 60000, polling: 50 }); await g.evaluate(n => { for (let i = 0; i < n; i++) __v.frame(i >= n - 45); }, END);
}
const still = +STILL || 0, c = await g.createCDPSession(); let ff, done;
if (!still) { ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'png', '-framerate', '60', '-i', '-', '-c:v', 'libx264rgb', '-qp', '0', '-preset', 'ultrafast', `${S}/${m}.mkv`], { stdio: ['pipe', 'inherit', 'inherit'] }); done = new Promise(r => ff.on('close', r)); }
const t0 = Date.now(), N = +(process.env.N || len);
for (let i = 0; i < N; i++) {
  await g.evaluate(() => new Promise(r => requestAnimationFrame(() => { __v.frame(true); r(); }))); if (still && i % still) continue;
  const { data } = await c.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true }), buf = Buffer.from(data, 'base64');
  if (still) writeFileSync(`${S}/f${String(at + i).padStart(4, '0')}.png`, buf); else if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
}
if (ff) { ff.stdin.end(); await done; }
console.log(`moment ${m}: ${N} frames, ${((Date.now() - t0) / N).toFixed(0)} ms each, score ${await g.evaluate(() => __o.run.score)}`, out.length ? out.join('\n') : 'no errors'); await b.close();
