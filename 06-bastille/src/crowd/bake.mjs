// node src/crowd/bake.mjs [name,name]  -> src/crowd/bodies.bin / bodies.json (everything is generated from characters.js)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
if (!isMainThread) {
  const { BODIES, HEADS } = await import('./characters.js'), { bakeCharacter } = await import('./mesher.js'), { ell, cap } = await import('./sdf.js');
  parentPort.on('message', ([kind, name]) => { const t = Date.now(); const h = kind === 'head';
    const r = h ? bakeCharacter(HEADS[name](), [5200, 1100], [230, 76, 26], (x, y, z) => Math.min(ell(x, y, z, 0, 1.30, -.01, .20, .16, .12), cap(Math.abs(x), y, z, [.03, 1.46, -.02], [.17, 1.42, -.015], .035)), .009)
      : bakeCharacter(BODIES[name](), [9500, 2100], [520, 140, 56], (x, y, z) => ell(x, y, z, 0, 1.65, 0, .085, .12, .10), .013);
    parentPort.postMessage({ kind, name, ...r, ms: Date.now() - t }); });
  parentPort.postMessage(null);
} else {
  const { BODIES, HEADS } = await import('./characters.js'); const only = process.argv[2]?.split(','); const cacheF = path.join(dir, '../../out/crowd/bake-cache.json');
  const jobs = [...Object.keys(BODIES).map(n => ['body', n]), ...Object.keys(HEADS).map(n => ['head', n])]; const res = {};
  const jf = path.join(dir, 'bodies.json'), bf = path.join(dir, 'bodies.bin'); const A = ['pos', 'nor', 'mat', 'si', 'sw', 'tri'];
  if (only && fs.existsSync(jf)) { const J = JSON.parse(fs.readFileSync(jf)), buf = fs.readFileSync(bf); for (const k in J) res[k] = { ...J[k], lods: J[k].lods.map(l => { const o = { nv: l.nv, nt: l.nt }; for (const a of A) o[a] = buf.subarray(l[a][0], l[a][0] + l[a][1]); return o; }) }; }
  const todo = jobs.filter(j => !only || only.includes(j[1])); const valid = new Set(jobs.map(j => j[0] + ':' + j[1]));
  await Promise.all(Array.from({ length: Math.min(7, todo.length) }, () => new Promise((ok, ko) => { const w = new Worker(fileURLToPath(import.meta.url)); w.on('error', ko); w.on('message', m => { if (m) { res[m.kind + ':' + m.name] = m; console.log(m.kind, m.name, 'raw', m.raw, '->', m.lods.map(l => `${l.nt}t/${l.nv}v`).join(' '), m.ms + 'ms'); } const j = todo.shift(); if (j) w.postMessage(j); else { w.terminate(); ok(); } }); })));
  const J = {}, parts = []; let off = 0; for (const j of jobs) { const k = j[0] + ':' + j[1], r = res[k]; if (!r) continue; J[k] = { kind: r.kind, name: r.name, lods: r.lods.map(l => { const o = { nv: l.nv, nt: l.nt }; for (const a of A) { const b = Buffer.from(l[a].buffer, l[a].byteOffset, l[a].byteLength); while (off % 4) { parts.push(Buffer.alloc(1)); off++; } o[a] = [off, b.length]; parts.push(b); off += b.length; } return o; }) }; }
  fs.writeFileSync(bf, Buffer.concat(parts)); fs.writeFileSync(jf, JSON.stringify(J)); console.log('bodies.bin', (off / 1e6).toFixed(2) + ' MB');
}
