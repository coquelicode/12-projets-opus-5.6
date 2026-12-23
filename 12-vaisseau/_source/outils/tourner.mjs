// node tourner.mjs <plan.json> <dossier> images <i>   → tourne le plan i (fichier quasi sans perte)
// node tourner.mjs <plan.json> <dossier> son           → son du jeu, hors ligne, calé sur le montage
// node tourner.mjs <plan.json> <dossier> monter <sortie.mp4>
// node tourner.mjs <plan.json> <dossier> resonner <sortie.mp4> <images.mp4> → garde les images de <images.mp4> au bit près, remplace seulement la piste audio
// plan.json : { skill, seed, assist, plans:[{de,a}] (s réelles de la partie), ajouts:[[tVideo,nom,...args]], muets:[noms à ne pas reprendre du journal] }
import fs from 'node:fs'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import { plateau } from './plateau.mjs';
const [planF, out, mode, arg, images] = process.argv.slice(2); const plan = JSON.parse(fs.readFileSync(planF, 'utf8')); fs.mkdirSync(out, { recursive: true }); const F = s => Math.round(s * 60), init = { skill: plan.skill, seed: plan.seed, assist: plan.assist };
const seg = i => path.join(out, `plan${i}.mkv`); const run = a => { const r = spawnSync('ffmpeg', ['-hide_banner', '-y', ...a], { encoding: 'utf8', maxBuffer: 1e8 }); if (r.status) { console.log(r.stderr.slice(-1500)); process.exit(1); } return r.stderr; };
if (mode === 'images') {
  const s = plan.plans[+arg], n = F(s.a) - F(s.de);
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1920x1080', '-r', '60', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '6', '-pix_fmt', 'yuv420p', seg(arg)], { stdio: ['pipe', 'inherit', 'inherit'] });
  let got = 0; const P = await plateau(b => { got++; return ff.stdin.write(b) ? null : new Promise(r => ff.stdin.once('drain', r)); });
  await P.p.evaluate(o => init(o), init); await P.p.evaluate(o => restart(o), init); await P.p.evaluate(f => goTo(f), F(s.de)); const t0 = Date.now(); await P.p.evaluate((n, u) => shoot(n, u, { hud: true }), n, P.url); console.log(`plan ${arg} : ${got}/${n} images, ${((Date.now() - t0) / n).toFixed(0)} ms/image`); await P.close(); ff.stdin.end(); await new Promise(r => ff.on('close', r));
} else if (mode === 'son') {
  let pcm; const P = await plateau(b => { pcm = b; }); await P.p.evaluate(o => init({ ...o, quality: 0 }), init);
  const total = plan.plans.reduce((s, p) => s + F(p.a) - F(p.de), 0); const n = await P.p.evaluate(async (o, plans, ajouts, muets, url) => { const F = s => Math.round(s * 60); restart(o); goTo(F(Math.max(...plans.map(p => p.a)))); const L = getLog(), ev = [...ajouts], st = []; let at = 0; for (const p of plans) { const a = F(p.de), b = F(p.a); for (const [f, n, ...x] of L) if (f >= a && f < b && !muets.includes(n)) ev.push([(f - a + at) / 60, n, ...x]); const g = getStates(a, b); if (p.vague !== undefined) g.forEach(s => { s.wave = p.vague; }); st.push(...g); at += b - a; } return renderAudio(ev, st, at / 60, url); }, init, plan.plans, plan.ajouts || [], plan.muets || [], P.url);
  fs.writeFileSync(path.join(out, 'son.f32'), pcm); run(['-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', path.join(out, 'son.f32'), '-c:a', 'pcm_f32le', path.join(out, 'son.wav')]); console.log('son', (n / 96000).toFixed(2), 's pour', (total / 60).toFixed(2), 's'); await P.close();
} else {
  if (mode === 'monter') fs.writeFileSync(path.join(out, 'liste.txt'), plan.plans.map((_, i) => `file 'plan${i}.mkv'`).join('\n')); const wav = path.join(out, 'son.wav'), dur = plan.plans.reduce((s, p) => s + F(p.a) - F(p.de), 0) / 60;
  const pre = `afade=t=in:d=0.25,afade=t=out:st=${(dur - 1.6).toFixed(2)}:d=1.6`; const m = JSON.parse(run(['-i', wav, '-af', pre + ',loudnorm=I=-14:TP=-1.2:LRA=14:print_format=json', '-f', 'null', '-']).match(/\{[\s\S]*\}/)[0]); console.log('mesure', JSON.stringify(m));
  const g = -14 - m.input_i; // gain simple + limiteur : ne pompe pas, garde la dynamique du jeu
  const af = `${pre},volume=${(g + (plan.gain || 0)).toFixed(2)}dB,alimiter=limit=0.8:attack=2:release=60:level=false`;
  if (mode === 'resonner') { if (path.resolve(arg) === path.resolve(images)) throw new Error('la sortie doit différer de la source'); run(['-i', images, '-i', wav, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-af', af, '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-movflags', '+faststart', arg]); console.log('ok', arg); process.exit(0); }
  run(['-f', 'concat', '-safe', '0', '-i', path.join(out, 'liste.txt'), '-i', wav, '-af', af, '-vf', `fade=t=out:st=${(dur - .8).toFixed(2)}:d=0.8`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-maxrate', '45M', '-bufsize', '60M', '-pix_fmt', 'yuv420p', '-r', '60', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-movflags', '+faststart', '-shortest', arg]); console.log('ok', arg);
}
process.exit(0);
