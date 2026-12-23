// Bundles src/ and three.js into one self-contained index.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'fs';
const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const r = await build({ entryPoints: [root + 'src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020',
  write: false, legalComments: 'none', logLevel: 'warning', loader: { '.glsl': 'text' } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync(root + 'src/page.html', 'utf8').replace('/*__BUNDLE__*/', () => js);
writeFileSync(root + 'index.html', html);
console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
