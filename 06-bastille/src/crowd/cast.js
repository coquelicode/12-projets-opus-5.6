// Casting: deterministic random people
import { rng } from '../lib/noise.js'; import { PAL } from './palette.js';
const pick = (r, t) => { let s = 0; for (const k in t) s += t[k]; let q = r() * s; for (const k in t) { q -= t[k]; if (q <= 0) return k; } return Object.keys(t)[0]; };
const FELTY = new Set(['tricorn', 'felt', 'old', 'bareShout', 'soldier', 'soldierShout']);
const MB = { worker: 5, shirtman: 4, coatman: 2.4, jacket: 4, smith: 1.6 }, MH = { tricorn: 3, bonnet: 3.6, bonnetShout: 2.2, felt: 3, bareShout: 2.2, kerchief: 1.6, old: 1.2 }, WB = { woman: 3, woman2: 2 }, WH = { mobcap: 4, womanShout: 2, womanScarf: 1.6 };
export const palOf = (kind, r) => PAL[kind][0] + Math.floor(r() * PAL[kind][1]);
export function person(r, o = {}) {
  const kind = o.kind || (r() < (o.women ?? .16) ? 'woman' : r() < (o.garde ?? .07) ? 'garde' : 'man'); const p = { kind, w: 'none', seed: r(), hs: 1 };
  if (kind === 'woman') { p.b = pick(r, WB); p.h = pick(r, WH); p.pal = palOf('woman', r); p.sc = .90 + r() * .08; p.wd = .90 + r() * .16; p.hs = 1.03; }
  else if (kind === 'man') { p.b = pick(r, MB); p.h = pick(r, MH); p.pal = palOf(FELTY.has(o.set?.h || p.h) ? 'manFelt' : 'man', r); p.sc = .94 + r() * .12; p.wd = .93 + r() * .19; if (r() < (o.boys ?? .04)) { p.sc = .78 + r() * .06; p.hs = 1.13; p.wd = .95; p.b = r() < .5 ? 'shirtman' : 'worker'; } }
  else { p.b = kind === 'garde' ? 'soldier' : 'garrison'; p.h = r() < .65 ? 'soldier' : 'soldierShout'; p.pal = palOf(kind, r); p.sc = .98 + r() * .08; p.wd = .95 + r() * .12; }
  return Object.assign(p, o.set || {});
}
export const LONG = ['pike', 'spike', 'fork', 'scythe'], SHORT = ['sabre', 'axe', 'club', 'torch'];
export const weaponFor = (r, p, t) => { if (p.kind !== 'man' && p.kind !== 'woman') return r() < .85 ? 'musket' : 'sabre'; return pick(r, t || (p.kind === 'woman' ? { none: 4, pike: 1.4, fork: 1, club: 1, torch: .5, sabre: .4 } : { pike: 5, spike: 2.4, musket: 3, fork: 1.6, scythe: 1, sabre: 1.6, axe: 1.6, club: 1, torch: .7, none: 2.2 })); };
export { pick };
