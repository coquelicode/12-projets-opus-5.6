// node tools/build.mjs [--out chemin/index.html] [--dev]
import {build} from 'esbuild';import fs from 'fs';import path from 'path';
const a=process.argv,o=a.includes('--out')?a[a.indexOf('--out')+1]:'index.html';const t=Date.now();
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:!a.includes('--dev'),format:'iife',target:'es2022',write:false,legalComments:'none',charset:'utf8'});
const js=r.outputFiles[0].text.replace(/<\/script/g,'<\\/script');fs.mkdirSync(path.dirname(path.resolve(o)),{recursive:true});
fs.writeFileSync(o,`<!DOCTYPE html>\n<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>La Course</title><link rel="icon" href="data:,"></head><body style="margin:0;background:#4aa3e6">\n<div id="charge" style="position:fixed;inset:0;z-index:9;display:flex;align-items:center;justify-content:center;background:linear-gradient(#2f86d8,#8fd0f2)"><div style="font:700 9vmin Bahnschrift,'Arial Narrow',Arial,sans-serif;letter-spacing:.12em;color:#1b2a41;background:#ffd23c;border:.12em solid #1b2a41;border-radius:.28em;padding:.18em .5em .14em .62em;box-shadow:0 0 1.2em #ffe99a">TAXI</div></div>\n<script>function lancer(){${js}}requestAnimationFrame(()=>setTimeout(lancer,0))</script>\n</body></html>\n`);
console.log(o,(fs.statSync(o).size/1024|0)+' Ko',Date.now()-t+' ms');
