// node tools/build.mjs [--stub a,b] [--out index.html]
import { build } from 'esbuild'; import { readFileSync, writeFileSync } from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function bundle({ stub = [], minify = true } = {}) {
  const r = await build({ entryPoints: [path.join(root, 'src/main.js')], bundle: true, write: false, minify, format: 'iife', target: 'es2022', legalComments: 'none', logLevel: 'error', plugins: [{ name: 'stub', setup(b) { b.onResolve({ filter: /^\.\/(world|dragon|fx|audio|game)\/index\.js$/ }, a => { const n = a.path.split('/')[1]; if (stub.includes(n)) return { path: path.join(root, 'src/stubs', n + '.js') }; }); } }] });
  const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'); return readFileSync(path.join(root, 'src/shell.html'), 'utf8').replace('/*BUNDLE*/', () => js);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const a = process.argv, g = k => { const i = a.indexOf('--' + k); return i < 0 ? null : a[i + 1]; }; const h = await bundle({ stub: (g('stub') || '').split(',') }); const o = path.resolve(root, g('out') || 'index.html'); writeFileSync(o, h); console.log(o, (h.length / 1024 | 0) + ' Ko'); }
