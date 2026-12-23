import { smooth } from './lib/noise.js';
const FONT = '"Garamond","Palatino Linotype","Georgia",serif';
// letter-spaced, optically centred line with soft shadow; returns nothing. a = alpha
function line(c, txt, x, y, px, a, { track = 0, italic = false, color = '244,232,208', blur = 0 } = {}) {
  if (a <= 0) return; c.save(); c.font = `${italic ? 'italic ' : ''}${px}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.letterSpacing = `${track * px}px`; if (blur > .05) c.filter = `blur(${blur}px)`;
  c.shadowColor = `rgba(0,0,0,${.75 * a})`; c.shadowBlur = px * .55; c.fillStyle = `rgba(${color},${a})`; c.fillText(txt, x + track * px / 2, y); c.restore();
}
// S1: PARIS / 14 juillet 1789
export function openTitle(c, lt, W, H) {
  const k = W / 1920, a = smooth(.35, 1.1, lt) * (1 - smooth(2.3, 2.85, lt)); if (a <= 0) return; const sp = .30 + lt * .012;
  line(c, 'PARIS', W / 2, H * .50, 92 * k, a, { track: sp, blur: (1 - smooth(.35, 1.0, lt)) * 8 * k });
  const b = smooth(.75, 1.4, lt) * (1 - smooth(2.3, 2.85, lt));
  line(c, '14 juillet 1789', W / 2, H * .50 + 58 * k, 38 * k, b, { track: .10, italic: true, blur: (1 - smooth(.75, 1.3, lt)) * 5 * k });
}
// S7: the famous exchange between Louis XVI and La Rochefoucauld-Liancourt
export function quote(c, lt, W, H) {
  if (lt < 25.9) return;
  const k = W / 1920; { const a = smooth(25.9, 26.8, lt) * .42, g = c.createLinearGradient(0, 0, 0, H * .25); g.addColorStop(0, `rgba(20,8,16,${a})`); g.addColorStop(.6, `rgba(20,8,16,${a * .7})`); g.addColorStop(1, 'rgba(20,8,16,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H * .25); }
  const out = 1;
  line(c, '« C’est une révolte ? »', W / 2, H * .092, 46 * k, smooth(26.0, 26.5, lt) * out, { italic: true, track: .02, blur: (1 - smooth(26.0, 26.5, lt)) * 6 * k });
  line(c, '« Non, Sire. C’est une révolution. »', W / 2, H * .092 + 78 * k, 60 * k, smooth(26.9, 27.4, lt) * out, { italic: true, track: .02, blur: (1 - smooth(26.9, 27.4, lt)) * 7 * k });
}
