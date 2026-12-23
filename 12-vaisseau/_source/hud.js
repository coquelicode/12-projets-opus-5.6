// HUD : trois informations (renforts, ville, score), messages écrits du contrôle, réticule, écran de fin.
import { clamp } from './shared.js';
export function createHUD({ hudCanvas, dom, w, h }) {
  const g = hudCanvas ? hudCanvas.getContext('2d') : null; const $ = id => dom && document.getElementById(id);
  const el = dom ? { root: $('hud'), time: $('temps'), arc: $('arc'), city: $('ville'), bar: $('barre'), score: $('score'), msg: $('message'), fin: $('fin'), fs: $('finscore'), fr: $('finrecord'), nr: $('nouveau'), btn: $('rejouer') } : null;
  const st = { msgT: 0, shown: 0, hint: 0, fired: false, pop: 0, cityT: 0, quiet: false, last: {}, lockK: 0, ang: 0, chain: 0 };
  const set = (k, v, f) => { if (st.last[k] !== v) { st.last[k] = v; f(v); } };
  const ui = {
    say(t) { if (!el) return; el.msg.textContent = t; el.msg.classList.add('on'); st.msgT = 3 + t.length * .05; },
    firstShot() { st.fired = true; }, kill(n) { st.pop = 1; st.chain = n; }, cityHit() { st.cityT = 1; },
    quiet(b) { st.quiet = b; el?.root.classList.toggle('calme', b); },
    end(score, won) { if (!el) return; let rec = 0; try { rec = +localStorage.getItem('vaisseau.record') || 0; } catch {} const neuf = score > rec; if (neuf) try { localStorage.setItem('vaisseau.record', score); } catch {}
      st.count = { to: score, k: 0 }; el.fs.textContent = '0'; el.fr.textContent = 'Record ' + Math.max(rec, score).toLocaleString('fr-FR'); el.fr.classList.toggle('neuf', neuf); el.fin.classList.add('on'); el.fin.classList.toggle('perdu', !won); document.body.classList.add('curseur'); ui.over = true; },
    reset() { st.quiet = false; st.msgT = 0; ui.over = false; if (el) { el.root.classList.remove('calme'); el.fin.classList.remove('on'); el.msg.classList.remove('on'); document.body.classList.remove('curseur'); } },
    resize(nw, nh) { w = nw; h = nh; if (hudCanvas) { hudCanvas.width = w; hudCanvas.height = h; } },
    update(dt, G, T_END) {
      const S = G.S; if (S.hold && st.hint < 1) st.hint += dt * 2; st.msgT -= dt; st.pop = Math.max(0, st.pop - dt * 3); st.cityT = Math.max(0, st.cityT - dt * 1.4); st.hint += dt;
      if (el) {
        if (st.msgT <= 0) el.msg.classList.remove('on');
        const left = Math.max(0, Math.ceil(T_END - S.t)); set('t', left, v => el.time.textContent = Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0'));
        set('a', Math.round(clamp(S.t / T_END) * 300), v => el.arc.style.strokeDashoffset = 100 - v / 3);
        set('c', Math.ceil(S.city), v => { el.bar.style.transform = `scaleX(${v / 100})`; el.city.classList.toggle('danger', v < 35); }); set('ch', st.cityT > 0, v => el.city.classList.toggle('touche', v));
        S.shownScore += (S.score - S.shownScore) * Math.min(1, dt * 9); set('s', Math.round(S.shownScore), v => el.score.textContent = v.toLocaleString('fr-FR'));
        if (st.count && st.count.k < 1) { st.count.k = Math.min(1, st.count.k + dt / 1.3); el.fs.textContent = Math.round(st.count.to * (1 - Math.pow(1 - st.count.k, 3))).toLocaleString('fr-FR'); }
      }
      if (!g) return; g.clearRect(0, 0, w, h); if (S.mode !== 'play') return;
      const u = h / 1080, x = (S.mx * .5 + .5) * w, y = (.5 - S.my * .5) * h, locked = !!S.lock || S.lockCore >= 0; st.lockK += ((locked ? 1 : 0) - st.lockK) * Math.min(1, dt * 14); st.ang += dt * (.4 + 2 * st.lockK);
      const k = st.lockK, r = (19 - 4 * k + 7 * S.fireK * .5 + 16 * st.pop) * u; g.lineCap = 'round';
      // crochets fins autour de la cible aimantée
      if (S.lock) bracket(S.lock.scr, Math.max(26 * u, S.lock.v.radius * 1.15 / S.lock.p.z / Math.tan(S.fov * Math.PI / 360) * h / 2), .85); else if (S.lockCore >= 0) bracket(G.coreScr[S.lockCore], 46 * u, .9);
      // premier contact : la cible est désignée sans un mot
      if (!st.fired && G.active[0] && !S.lock && G.active[0].inView) bracket(G.active[0].scr, (40 + 8 * Math.sin(st.hint * 7)) * u, .7);
      const col = k > .5 ? '255,150,96' : '226,242,255';
      for (const [lw, c] of [[4.5 * u, 'rgba(0,8,20,.42)'], [1.9 * u, `rgba(${col},.95)`]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); for (let i = 0; i < 3; i++) { const a = st.ang + i * 2.0944; g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.arc(x, y, r, a, a + 1.35); } g.stroke(); }
      g.fillStyle = `rgba(${col},1)`; g.beginPath(); g.arc(x, y, 2.3 * u, 0, 7); g.fill();
      if (st.pop > 0) { g.strokeStyle = `rgba(255,214,170,${st.pop})`; g.lineWidth = 2.4 * u; g.beginPath(); const p = (1 - st.pop) * 34 * u; for (let i = 0; i < 4; i++) { const a = .785 + i * 1.571, r0 = 20 * u + p, r1 = r0 + 13 * u; g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); } g.stroke(); }
      // pictogramme de souris tant que le joueur n'a pas tiré
      if (!st.fired && dom && st.hint > 1.2) { const b = (st.hint % 1) < .42, X = x + 48 * u, Y = y + 30 * u, W = 24 * u, H = 36 * u; g.globalAlpha = clamp((st.hint - 1.2) * 2); g.lineWidth = 2.2 * u; g.strokeStyle = 'rgba(235,244,255,.95)'; g.fillStyle = 'rgba(4,10,22,.5)'; g.beginPath(); g.roundRect(X, Y, W, H, W / 2); g.fill(); if (b) { g.fillStyle = 'rgba(255,150,96,1)'; g.beginPath(); g.moveTo(X + W / 2, Y); g.arc(X + W / 2, Y + W / 2, W / 2, -1.571, Math.PI, true); g.lineTo(X + W / 2, Y + W / 2); g.fill(); } g.beginPath(); g.roundRect(X, Y, W, H, W / 2); g.moveTo(X + W / 2, Y); g.lineTo(X + W / 2, Y + W / 2); g.stroke(); g.globalAlpha = 1; }
      function bracket(s, R, al) { const X = (s.x * .5 + .5) * w, Y = (.5 - s.y * .5) * h, L = R * .34; g.strokeStyle = `rgba(255,150,96,${al})`; g.lineWidth = 2 * u; g.beginPath(); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(X + i * R, Y + j * (R - L)); g.lineTo(X + i * R, Y + j * R); g.lineTo(X + i * (R - L), Y + j * R); } g.stroke(); }
    },
  };
  ui.resize(w, h); return ui;
}
