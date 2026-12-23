// node tools/render.mjs --set shots --frames 0,30,60 | --range 0-119 [--step 5] [--w 960] [--n 8] --out out/x [--jpg] [--sheet 3]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import puppeteer from 'puppeteer-core';
const a = {}; process.argv.slice(2).forEach((v, i, A) => { if (v.startsWith('--')) a[v.slice(2)] = A[i + 1] && !A[i + 1].startsWith('--') ? A[i + 1] : true; });
const root = process.cwd(), out = path.resolve(a.out || 'out/test'); fs.mkdirSync(out, { recursive: true });
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.bin': 'application/octet-stream' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (q.method === 'POST') { const f = path.join(out, path.basename(u)); const c = []; q.on('data', d => c.push(d)); q.on('end', () => { fs.writeFileSync(f, Buffer.concat(c)); s.end('ok'); }); return; }
  const f = path.join(root, u === '/' ? 'index.html' : u); if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(s);
}).listen(0, '127.0.0.1'); await new Promise(r => srv.once('listening', r));
const port = srv.address().port, w = +(a.w || 960), h = Math.round(w * 804 / 1920 / 2) * 2;
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 900000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--no-first-run', `--window-size=${w},${h}`] });
let code = 0;
try {
  const p = await b.newPage(); const seen = new Set();
  p.on('console', m => { const t = m.text(); if (!seen.has(t)) { seen.add(t); console.log('[' + m.type() + ']', t.slice(0, 1500)); } }); p.on('pageerror', e => console.log('[pageerror]', e.message || e));
  await p.goto(`http://127.0.0.1:${port}/?set=${a.set || 'shots'}&w=${w}&h=${h}&n=${a.n || 8}`); await p.waitForFunction('window.ready', { timeout: 60000 });
  const info = await p.evaluate(() => window.info); if (!a.quiet) console.log(info.renderer, JSON.stringify(info.shots));
  let F = []; if (a.frames) F = String(a.frames).split(',').map(Number); else { const [x, y] = String(a.range || `${info.shots[0].f0}-${info.shots.at(-1).f1 - 1}`).split('-').map(Number); for (let i = x; i <= y; i += +(a.step || 1)) F.push(i); }
  const files = []; const t0 = Date.now();
  for (const f of F) {
    const name = String(f).padStart(4, '0') + (a.jpg ? '.jpg' : '.png'); if (a.resume && fs.existsSync(path.join(out, name))) continue;
    const r = await p.evaluate((f, u, t) => window.renderTo(f, u, t), f, '/' + name, a.jpg ? 'image/jpeg' : 'image/png'); files.push(path.join(out, name));
    if (F.length < 40 || f % 24 === 0) console.log(name, JSON.stringify(r));
  }
  console.log(`${files.length} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s -> ${out}`);
  if (a.sheet) { const cols = +a.sheet || 3, tw = +(a.tw || Math.min(w, Math.floor(1920 / cols))), lst = path.join(out, 'sheet.txt'); fs.writeFileSync(lst, files.map(f => `file '${f.replace(/\\/g, '/')}'\nduration 1`).join('\n')); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-vf', `scale=${tw}:-2,tile=${cols}x${Math.ceil(files.length / cols)}:padding=4`, '-frames:v', '1', path.join(out, 'sheet.png')]); console.log('sheet:', path.join(out, 'sheet.png')); }
} catch (e) { console.log('FAILED', e.message); code = 1; } finally { await b.close(); srv.close(); srv.closeAllConnections?.(); }
process.exit(code);
