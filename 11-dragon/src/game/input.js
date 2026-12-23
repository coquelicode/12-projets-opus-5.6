import { clamp, damp } from '../core.js';
// Entrée brute unique : x,y ∈ [-1,1] (y vers le haut) + feu. Souris, doigt, espace, pilote et tests passent tous par ici.
export function createInput(ctx) {
  const I = { x: 0, y: 0, fire: false, jolt: 0, idle: 0, away: false, click: false, set(x, y, f) { I.x = clamp(x, -1, 1); I.y = clamp(y, -1, 1); I.fire = !!f; I.idle = 0; I.away = false; } };
  let mouse = false, key = false, touch = false, px = 0, py = 0, had = false, awayT = 0;
  const sync = () => { I.fire = mouse || key || touch; };
  I.update = dt => { // relâché ou hors fenêtre : le regard revient au centre, le dragon plane
    I.idle += dt; I.jolt = damp(I.jolt, 0, 5, dt); if (I.away) { awayT += dt; if (awayT > .5) { I.x = damp(I.x, 0, 1.8, dt); I.y = damp(I.y, 0, 1.8, dt); } } else awayT = 0; };
  I.clear = () => { mouse = key = touch = false; sync(); I.click = false; I.jolt = 0; };
  if (typeof window === 'undefined' || ctx.opts.auto || ctx.opts.film) return I;
  const pos = e => { const x = clamp(e.clientX / innerWidth * 2 - 1, -1, 1), y = clamp(1 - e.clientY / innerHeight * 2, -1, 1); if (had) I.jolt += Math.hypot(x - px, y - py); had = true; px = x; py = y; I.x = x; I.y = y; I.idle = 0; I.away = false; };
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' && !touch) return; pos(e); });
  addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { if (e.button !== 0) return; mouse = true; } else { touch = true; had = false; } pos(e); I.click = true; sync(); });
  const up = e => { if (e.pointerType === 'mouse') mouse = false; else { touch = false; I.away = true; } sync(); };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('keydown', e => { if (e.code === 'Space') { if (ctx.state.phase !== 'end') e.preventDefault(); if (!e.repeat) { key = true; I.click = true; I.idle = 0; sync(); } } });
  addEventListener('keyup', e => { if (e.code === 'Space') { key = false; sync(); } });
  const lost = () => { mouse = key = touch = false; I.away = true; had = false; sync(); };
  addEventListener('blur', lost); document.addEventListener('visibilitychange', () => { if (document.hidden) lost(); });
  document.documentElement.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !mouse) { I.away = true; had = false; } });
  addEventListener('contextmenu', e => e.preventDefault()); addEventListener('dragstart', e => e.preventDefault());
  return I;
}
