import fs from 'fs'; import { buildChapel, DIM, M } from '../src/geom.js';
const t = Date.now(), g = buildChapel(), out = [], dir = {}; let off = 0;
// glaces
const gp = [], gu = [], gi = []; for (const q of g.glass) { const b = gp.length / 3, w = g.windows[q.w]; for (const v of q.pts) { gp.push(...v.p); gu.push(...v.uv, v.layer, q.w); } gi.push(...q.idx.map(i => i + b)); }
const A = { pos: g.pos, nor: g.nor, tan: g.tan, uv: g.uv, uv2: g.uv2, info: g.info, idx: g.idx, tp: g.tp, tn: g.tn, gpos: new Float32Array(gp), guv: new Float32Array(gu), gidx: new Uint32Array(gi) };
for (const [k, a] of Object.entries(A)) { dir[k] = [a.constructor.name, off, a.length]; out.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); off += a.byteLength; }
fs.writeFileSync('assets/mesh.bin', Buffer.concat(out)); fs.writeFileSync('assets/mesh.json', JSON.stringify({ dir, AW: g.AW, AH: g.AH, windows: g.windows, DIM, M, groups: g.groups })); console.log('maillage', g.idx.length / 3 | 0, 'triangles', g.AW, g.AH, (Date.now() - t) / 1000 | 0, 's');
