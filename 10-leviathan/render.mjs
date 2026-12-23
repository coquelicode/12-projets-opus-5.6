// node render.mjs --frames 0-719[:pas] --samples 8 --scale 1 --out frames [--resume]
import http from 'http'; import fs from 'fs'; import path from 'path'; import puppeteer from 'puppeteer-core';
const a = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map(s => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const out = path.resolve(a.out || 'frames'); fs.mkdirSync(out, { recursive: true });
const root = path.resolve('.'), mime = { '.js': 'text/javascript', '.html': 'text/html' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (q.method === 'POST' && u.startsWith('/save/')) { const b = []; q.on('data', d => b.push(d)); q.on('end', () => { fs.writeFileSync(path.join(out, path.basename(u)), Buffer.concat(b)); r.end('ok'); }); return; }
  if (u === '/favicon.ico') { r.statusCode = 204; return r.end(); }
  const f = path.join(root, u === '/' ? 'index.html' : u);
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', mime[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise(r => srv.on('listening', r));
const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 0, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--disable-background-timer-throttling'] });
let bad = 0;
try {
  const pg = await br.newPage();
  pg.on('console', m => { const t = m.text(); if (m.type() === 'error' || a.v || /WARNING|ERROR/.test(t)) console.log(t.slice(0, 2500)); });
  pg.on('pageerror', e => { console.log('PAGEERROR', e.message, e.stack?.slice(0, 600)); bad = 1; });
  const t0 = Date.now(); await pg.goto(`http://127.0.0.1:${srv.address().port}/?render=1&scale=${a.scale || 1}${a.models ? "&models" : ""}`);
  while (!bad && !(await pg.evaluate(() => window.ready))) { await new Promise(r => setTimeout(r, 200)); if (Date.now() - t0 > 120000) throw Error('timeout init'); }
  if (bad) throw Error('init'); console.log('init', Date.now() - t0, 'ms');
  if (a.eval) console.log(JSON.stringify(await pg.evaluate(a.eval)));
  const fr = []; if (a.frames) for (const p of String(a.frames).split(',')) { const [x, y, st] = p.split(/[-:]/).map(Number); for (let i = x; i <= (y ?? x); i += st || 1) fr.push(i); }
  let n = 0;
  for (const f of fr) {
    const name = String(f).padStart(4, '0') + '.png'; if (a.resume && fs.existsSync(path.join(out, name))) continue;
    const ms = await pg.evaluate((f, s, n) => window.shoot(f, s, n), f, +(a.samples || 4), name); if (bad) throw Error('frame');
    if (n++ % (+a.every || 10) === 0) console.log('image', f, ms | 0, 'ms');
  }
  console.log('fini', n, ((Date.now() - t0) / 1000) | 0, 's');
} catch (e) { console.log('ECHEC', e.message); process.exitCode = 1; } finally { await br.close(); srv.close(); }
