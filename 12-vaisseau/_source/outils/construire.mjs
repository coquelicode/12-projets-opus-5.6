// node _source/outils/construire.mjs → index.html (un seul fichier, autonome)
import fs from 'node:fs'; import path from 'node:path'; import { SRC, bundle } from './chemins.mjs';
const js = (await bundle(path.join(SRC, 'main.js'), true)).replace(/<\/script/g, '<\\/script');
const html = fs.readFileSync(path.join(SRC, 'page.html'), 'utf8').replace('/*JEU*/', () => js); const out = path.join(SRC, '..', 'index.html');
fs.writeFileSync(out, html); console.log('index.html', (html.length / 1024).toFixed(0), 'Ko');
