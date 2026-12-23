// Ouvre la page de tournage. Utilisé par simuler.mjs, revue.mjs et tourner.mjs.
import http from 'node:http'; import path from 'node:path'; import { SRC, bundle, launch } from './chemins.mjs';
export async function plateau(onPost, extra = []) {
  const js = (await bundle(path.join(SRC, 'film.js'))).replace(/<\/script/g, '<\\/script');
  const srv = http.createServer((q, r) => { if (q.method === 'POST') { const p = []; q.on('data', d => p.push(d)); q.on('end', async () => { await onPost?.(Buffer.concat(p), q.url); r.end('ok'); }); } else { r.setHeader('content-type', 'text/html;charset=utf-8'); r.end('<!doctype html><meta charset=utf-8><body><script>' + js + '</script>'); } });
  await new Promise(f => srv.listen(0, '127.0.0.1', f)); const url = `http://127.0.0.1:${srv.address().port}/`; const b = await launch(1920, 1080, extra), p = await b.newPage(); const seen = new Set();
  p.on('console', m => { const s = m.type() + ': ' + m.text().slice(0, 900); if (!seen.has(s) && seen.size < 30) { seen.add(s); console.log(s); } }); p.on('pageerror', e => console.log('ERREUR', e.message, (e.stack || '').slice(0, 700)));
  await p.goto(url); await p.waitForFunction('window.pret', { timeout: 30000 }); return { p, url, close: async () => { await b.close(); srv.close(); srv.closeAllConnections?.(); } };
}
