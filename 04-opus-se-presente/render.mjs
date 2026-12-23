// node render.mjs planche 0.5,1.2,…   → planche.jpg      node render.mjs film → video.mp4
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { spawn, fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { draw, W, H, FPS, DUR } from './film.js';
const D = new URL('./node_modules/@fontsource/', import.meta.url).pathname;
GlobalFonts.registerFromPath(D + 'bricolage-grotesque/files/bricolage-grotesque-latin-800-normal.woff2', 'Bricolage');
GlobalFonts.registerFromPath(D + 'jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2', 'Mono');
const [mode, a, b, sortie] = process.argv.slice(2), cv = createCanvas(W, H), c = cv.getContext('2d');
if (mode === 'planche') {
  const T = a.split(',').map(Number), n = 4, w = 640, h = 360, p = createCanvas(n * w, Math.ceil(T.length / n) * h), g = p.getContext('2d');
  T.forEach((t, i) => { draw(c, t); g.drawImage(cv, (i % n) * w, Math.floor(i / n) * h, w - 4, h - 4); });
  writeFileSync('planche.jpg', p.toBuffer('image/jpeg', 88));
} else if (mode === 'part') {
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', FPS, '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-threads', '1', '-colorspace', 'bt709', '-color_trc', 'bt709', '-color_primaries', 'bt709', sortie], { stdio: ['pipe', 'inherit', 'inherit'] });
  const acc = createCanvas(W, H), g = acc.getContext('2d'), K = 5;
  for (let f = +a; f < +b; f++) { for (let k = 0; k < K; k++) { draw(c, (f + k / K * .5) / FPS); g.globalAlpha = 1 / (k + 1); g.drawImage(cv, 0, 0); } if (!ff.stdin.write(Buffer.from(acc.data()))) await once(ff.stdin, 'drain'); }
  ff.stdin.end(); await once(ff, 'close');
} else {
  const N = FPS * DUR, m = N / 2, F = new URL(import.meta.url).pathname;
  await Promise.all([[0, m], [m, N]].map(([x, y], i) => once(fork(F, ['part', x, y, `p${i}.mp4`]), 'close')));
  writeFileSync('liste.txt', "file 'p0.mp4'\nfile 'p1.mp4'\n");
}
