// Samples the picture's own torch/camera path so that the sound follows it. -> sound/path.json (50 Hz)
import { writeFileSync } from 'fs'; import { hero, flame, camera, EV } from '../src/path.js';
const o = { dt: .02, v: [], dist: [], pan: [] };
for (let i = 0; i <= 1500; i++) {
  const t = i * .02, s = t < 18.3 ? 'street' : t < 21.3 ? 'bridge' : t < 24 ? 'stair' : 'top', c = camera(s, t), f = flame(s, t);
  const d = f.map((q, k) => q - c.pos[k]), w = c.target.map((q, k) => q - c.pos[k]), n = Math.hypot(w[0], w[2]) || 1, r = [-w[2] / n, w[0] / n];
  o.v.push(+(s === 'stair' ? 3.2 : hero(s, t).v).toFixed(3)); o.dist.push(+Math.hypot(...d).toFixed(3)); o.pan.push(+((d[0] * r[0] + d[2] * r[1]) / Math.hypot(...d)).toFixed(3));
}
o.EV = EV; writeFileSync(new URL('./path.json', import.meta.url), JSON.stringify(o));
