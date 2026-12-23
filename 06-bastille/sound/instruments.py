"""Ensemble instruments: every player is an individual with own tuning, timing, vibrato, body and seat."""
from dsp import *

# note = (beat, beats, midi, velocity | [v0,v1,...], articulation)
STR = dict(kind='str', att=.11, rel=.16, glide=.045, vib=(4.9, 6.5), vdep=(13, 27), jit=.014, tune=6.5, noise=.085)
SPECS = {
    'vln': dict(STR, fc=(1500, 7500), body=[(285, 5, 9), (460, 8, 8), (560, 6, 8), (850, 3, 4), (1150, 3, 4), (2500, 7, 1.6), (4200, 2, 2)], hp=190, beta=.13),
    'vla': dict(STR, fc=(1100, 5500), body=[(225, 6, 9), (370, 7, 8), (600, 5, 6), (1000, 3, 4), (1900, 5, 1.8), (3200, 2, 2)], hp=125, beta=.12),
    'vc': dict(STR, fc=(800, 4200), body=[(105, 6, 8), (185, 7, 7), (300, 4, 6), (550, 4, 4), (1050, 4, 2.5), (2100, 4, 1.8)], hp=62, beta=.11, att=.13, vdep=(9, 19)),
    'cb': dict(STR, fc=(420, 2400), body=[(62, 5, 6), (110, 7, 6), (220, 4, 5), (480, 4, 3), (900, 3, 2)], hp=34, beta=.10, att=.16, vdep=(3, 7), vib=(4.4, 5.4)),
    'hn': dict(kind='br', att=.07, rel=.12, glide=.05, vib=(4.6, 5.4), vdep=(1, 4), jit=.012, tune=6, noise=.025, fc=(420, 2600), body=[(340, 6, 1.4), (750, 3, 1.6), (1300, 2, 2)], hp=90, beta=0),
    'tp': dict(kind='br', att=.035, rel=.09, glide=.03, vib=(5, 6), vdep=(1, 5), jit=.009, tune=6, noise=.018, fc=(900, 6500), body=[(1200, 6, 1.3), (2300, 3, 1.6), (5200, 2, 2)], hp=170, beta=0),
    'tb': dict(kind='br', att=.045, rel=.10, glide=.035, vib=(4.8, 5.5), vdep=(1, 3), jit=.011, tune=6, noise=.016, fc=(480, 4300), body=[(520, 6, 1.4), (1100, 3, 1.6), (2400, 2, 2)], hp=60, beta=0),
    'tu': dict(kind='br', att=.06, rel=.12, glide=.04, vib=(4.8, 5.5), vdep=(1, 3), jit=.012, tune=4, noise=.015, fc=(260, 1700), body=[(230, 5, 1.5), (450, 3, 1.6)], hp=32, beta=0),
}

# formant tables (Csound manual values): f, dB, bw
VOW = {
    ('S', 'a'): ([800, 1150, 2900, 3900, 4950], [0, -6, -32, -20, -50], [80, 90, 120, 130, 140]),
    ('A', 'a'): ([800, 1150, 2800, 3500, 4950], [0, -4, -20, -36, -60], [80, 90, 120, 130, 140]),
    ('T', 'a'): ([650, 1080, 2650, 2900, 3250], [0, -6, -7, -8, -22], [80, 90, 120, 130, 140]),
    ('B', 'a'): ([600, 1040, 2250, 2450, 2750], [0, -7, -9, -9, -20], [60, 70, 110, 120, 130]),
    ('S', 'o'): ([450, 800, 2830, 3800, 4950], [0, -11, -22, -22, -50], [70, 80, 100, 130, 135]),
    ('A', 'o'): ([450, 800, 2830, 3500, 4950], [0, -9, -16, -28, -55], [70, 80, 100, 130, 135]),
    ('T', 'o'): ([400, 800, 2600, 2800, 3000], [0, -10, -12, -12, -26], [70, 80, 100, 130, 135]),
    ('B', 'o'): ([400, 750, 2400, 2600, 2900], [0, -11, -21, -20, -40], [40, 80, 100, 120, 120]),
    ('S', 'u'): ([325, 700, 2700, 3800, 4950], [0, -16, -35, -40, -60], [50, 60, 170, 180, 200]),
    ('A', 'u'): ([325, 700, 2530, 3500, 4950], [0, -12, -30, -40, -64], [50, 60, 170, 180, 200]),
    ('T', 'u'): ([350, 600, 2700, 2900, 3300], [0, -20, -17, -14, -26], [40, 60, 100, 120, 120]),
    ('B', 'u'): ([350, 600, 2400, 2675, 2950], [0, -20, -32, -28, -36], [40, 80, 100, 120, 120]),
    ('S', 'e'): ([350, 2000, 2800, 3600, 4950], [0, -20, -15, -40, -56], [60, 100, 120, 150, 200]),
    ('A', 'e'): ([400, 1600, 2700, 3300, 4950], [0, -24, -30, -35, -60], [60, 80, 120, 150, 200]),
    ('T', 'e'): ([400, 1700, 2600, 3200, 3580], [0, -14, -12, -14, -20], [70, 80, 100, 120, 120]),
    ('B', 'e'): ([400, 1620, 2400, 2800, 3100], [0, -12, -9, -12, -18], [40, 80, 100, 120, 120]),
}


def formant_ir(voice, vowel, scale=1.0, shift1=1.0, wide=1.35, keep=2048, tilt=0.0):
    f0, a, bw = VOW[(voice, vowel)]
    f = FQ(4096)
    m = np.full_like(f, 10 ** (-46 / 20))
    for i in range(5):
        c = f0[i] * scale * (shift1 if i == 0 else 1)
        b = bw[i] * wide
        m += db(a[i]) / np.sqrt(1 + ((f - c) / (b / 2)) ** 2)
    m *= (np.maximum(f, 50) / 1000) ** (tilt / 6)
    m *= 1 / (1 + (f / 9000) ** 4) / np.sqrt(1 + (70 / np.maximum(f, 1)) ** 4)
    return minphase(m, 4096, keep)


def body_ir(spec, r):
    f = FQ()
    d = np.zeros_like(f)
    for c, g, q in spec['body']:
        c = c * r.uniform(.94, 1.06)
        d += g * r.uniform(.75, 1.25) / (1 + ((f / c - c / np.maximum(f, 1)) * q) ** 2)
    if spec['kind'] == 'str':                 # dense wood modes: fine irregular ripple
        lf = np.log2(np.maximum(f, 40))
        rip = np.interp(lf, np.linspace(5, 15, 140), r.standard_normal(140))
        d += rip * 2.6 * np.clip((lf - 8) / 2, 0, 1)
    m = db(d) / np.sqrt(1 + (spec['hp'] / np.maximum(f, 1)) ** 6) / np.sqrt(1 + (f / 11000) ** 6)
    return minphase(m)


def tables(spec, f0, levels=4):
    k = np.arange(1, max(2, min(400, int(15500 / (f0 * 1.04)))) + 1)
    f = k * f0
    o = []
    for i in range(levels):
        x = i / (levels - 1)
        fc = spec['fc'][0] * (spec['fc'][1] / spec['fc'][0]) ** x
        if spec['kind'] == 'str':
            a = 1 / k / (1 + (f / fc) ** 2) ** .8
            a = a * np.sqrt(.12 + np.sin(np.pi * k * spec['beta']) ** 2)
        elif spec['kind'] == 'br':
            a = (f / 250) ** .25 * np.exp(-f / fc) ** .9
            a = a / k ** .15
        else:                                 # glottal source
            a = k ** -(1.75 - .75 * x)
        a = a / np.sqrt((a ** 2).sum())
        o.append(table(a, None if spec['kind'] != 'br' else -np.pi / 2 + k * .35))
    return o


def phrase(notes, spec, r, humid=1.0):
    """One player performs a list of notes. Returns (start time, mono)."""
    off = r.normal(0, spec['jit'] * .5) * humid
    t0s, ends = [], []
    ev, pe = [], []
    rel = spec['rel']
    nn = sorted(notes, key=lambda a: a[0])
    trem = []
    prev_end, prev_v, pm = -9, 0, None
    for q in nn:
        b, d, m, v = q[:4]
        art = q[4] if len(q) > 4 else 'leg'
        t = b * B + off + r.normal(0, spec['jit']) * humid * (.6 if art in ('spic', 'marc') else 1)
        e = (b + d) * B + off
        vs = np.atleast_1d(np.asarray(v, float)) * r.uniform(.9, 1.1)
        joined = abs(t - prev_end) < .06 and art in ('leg', 'trem')
        if joined:                            # legato: small bow-change dip
            while ev and ev[-1][0] > t - .02:
                ev.pop()
            ev.append((t, .62 * min(prev_v, vs[0])))
            a = spec['att'] * .55
        else:
            ev.append((t, 0))
            a = spec['att'] * r.uniform(.8, 1.3)
        if art == 'spic':
            ev += [(t + .010, vs[0]), (t + .045, vs[0] * .62), (t + .6 * (e - t), vs[0] * .20), (max(t + .10, e + .02), 0)]
        elif art == 'marc':
            ma = .018 if spec['kind'] == 'str' else .026
            ev += [(t + ma, vs[0]), (t + .10, vs[0] * .8), (t + .88 * (e - t), vs[-1] * .62), (e + rel * .7, 0)]
        else:
            a = min(a, .5 * (e - t))
            k = len(vs)
            for i in range(k):
                x = t + a + (e - t - a) * i / max(1, k - 1) if k > 1 else t + a
                ev.append((x, vs[i]))
            if k == 1:
                ev.append((e, vs[0] * .9))
            ev.append((e + rel, 0))
        if art == 'trem':
            trem.append((t, e + rel))
        if pm is None:
            pe.append((t, m))
        else:
            gl = spec['glide'] * r.uniform(.6, 1.4) if art == 'leg' and joined else .004
            pe += [(max(pe[-1][0] + 1e-4, t - gl * .5), pm), (t + gl * .5, m)]
        pm = m
        prev_end, prev_v = e, vs[-1]
        t0s.append(t); ends.append(e)
    s0 = max(0, min(t0s) - .02)
    n = int((max(ends) + rel + .15 - s0) * SR)
    # control curves at 2 kHz, audio at 48 kHz
    H = 24
    k = n // H + 2
    CR = SR / H
    x = s0 + np.arange(k) / CR
    sl = lambda fc: slow(k, fc, r, CR)
    ev = np.array(ev)
    ev[:, 0] = np.maximum.accumulate(ev[:, 0] + np.arange(len(ev)) * 1e-7)
    env = np.interp(x, ev[:, 0], ev[:, 1], 0, 0)
    env = uniform_filter1d(uniform_filter1d(env, 9), 9)
    pe = np.array(pe)
    pit = np.interp(x, pe[:, 0], pe[:, 1])
    on = np.array(t0s)                         # vibrato grows after each onset
    since = np.maximum(x - on[np.clip(np.searchsorted(on, x) - 1, 0, None)], 0)
    vph = np.cumsum(r.uniform(*spec['vib']) * (1 + .06 * sl(.8))) / CR + r.random()
    cents = r.uniform(*spec['vdep']) * np.clip((since - .10) / .35, 0, 1) * np.sin(2 * np.pi * vph) * (1 + .3 * sl(1.2))
    cents = cents + r.normal(0, spec['tune']) + 4.0 * sl(.7) + 2.2 * sl(14)
    if spec['kind'] == 'br':
        cents -= 55 * r.uniform(.4, 1.3) * np.exp(-since / .018)
    if spec['kind'] == 'vox':
        cents -= 70 * r.uniform(0, 1.2) * np.exp(-since / .06)
    tabs = np.stack(tables(spec, float(mtof(pe[:, 1].max()))))
    br = np.clip(env, 0, 1) ** (.75 if spec['kind'] == 'str' else .9)
    br = np.clip(br * (1 + .10 * sl(3)), 0, 1) * (len(tabs) - 1.001)
    scr = spec['noise'] * (1 + 5 * np.exp(-since / .03))
    amp = env * (1 + .07 * sl(9) + .09 * sl(1.7))
    for a, b in trem:
        q = (x >= a) & (x <= b)
        tph = np.cumsum(r.uniform(10.5, 13.5) * (1 + .12 * sl(3))) / CR + r.random()
        amp = np.where(q, amp * (.30 + .85 * np.abs(np.sin(np.pi * tph)) ** .8), amp)
    up = lambda c: np.interp(np.arange(n, dtype=np.float32), np.arange(k) * H, c).astype(np.float32)
    ph = np.cumsum(up(440 * 2 ** ((pit - 69 + cents / 100) / 12)), dtype=np.float64) / SR + r.random()
    ph = (ph - np.floor(ph)).astype(np.float32)
    q = ph * TS
    i = q.astype(np.int32)
    q -= i
    br = up(br)
    lv = br.astype(np.int32)
    br -= lv
    flat = tabs.reshape(-1)
    i += lv * (TS + 1)
    a = flat[i]
    a = a + q * (flat[np.minimum(i + 1, len(flat) - 1)] - a)
    i += TS + 1
    c = flat[i]
    c = c + q * (flat[np.minimum(i + 1, len(flat) - 1)] - c)
    y = a + br * (c - a)
    nz = shape(r.standard_normal(n, dtype=np.float32), bp(1200, 7000, 1) if spec['kind'] == 'str' else bp(500, 4000, 1))
    pul = .35 + 1.3 * (1 - ph) ** 3            # noise is released once per slip of the string
    return s0, (y + nz * pul * up(scr)) * up(amp)


def play_line(notes, spec, r, humid=1.0):
    """Split at rests so silence costs nothing; yields (start, mono) phrases of one player."""
    nn = sorted(notes, key=lambda a: a[0])
    ph, cur, end = [], [], None
    for q in nn:
        if cur and q[0] - end > .6:
            ph.append(cur); cur = []
        end = max(q[0] + q[1], end if cur else 0)
        cur.append(q)
    ph.append(cur)
    return [phrase(c, spec, r, humid) for c in ph]


def section(buf, spec, parts, players, pc, spread, seed, gain=1.0, bodies=4):
    """Render an ensemble; parts are distributed over the players (divisi)."""
    r = rng(seed)
    if isinstance(spec, str):
        spec = SPECS[spec]
    bb = np.zeros((bodies, 2, N))
    for p in range(players):
        q = np.random.default_rng([p, r.integers(1 << 30)])
        pos = pc + spread * ((p + .5) / players * 2 - 1) + q.normal(0, .03)
        for s0, y in play_line(parts[p % len(parts)], spec, q):
            addpan(bb[p % bodies], y, s0, float(np.clip(pos, -1, 1)))
    g = gain / np.sqrt(players)
    for i in range(min(bodies, players)):
        h = body_ir(spec, r)
        for c in range(2):
            buf[c] += conv(bb[i, c], h) * g


def choir(buf, voice, parts, singers, pc, spread, seed, vowel='a', gain=1.0):
    """parts: list of lines; vowel: str or [(beat, vowel)...] automation."""
    r = rng(seed)
    vb = dict(S=(5.2, 6.3), A=(5, 6), T=(4.9, 5.9), B=(4.6, 5.6))[voice]
    spec = dict(kind='vox', fc=(1, 1), att=.10, rel=.22, glide=.07, vib=vb, vdep=(16, 40), jit=.026, tune=11, noise=.06)
    plan = [(0, vowel)] if isinstance(vowel, str) else vowel
    for p in range(singers):
        q = np.random.default_rng([p, r.integers(1 << 30)])
        sc, s1, pp = q.uniform(.93, 1.08), q.uniform(.95, 1.1), float(np.clip(pc + spread * q.uniform(-1, 1), -1, 1))
        for s0, y in play_line(parts[p % len(parts)], spec, q):
            out = np.zeros(len(y))
            xs = (s0 + np.arange(len(y)) / SR) / B
            for vw in sorted(set(v for _, v in plan)):
                pts = []
                for k, (b, v) in enumerate(plan):
                    if k:
                        pts.append((b - .06, float(plan[k - 1][1] == vw)))
                    pts.append((b + .06, float(v == vw)))
                pts = np.array(pts)
                w = np.interp(xs, pts[:, 0], pts[:, 1])
                if w.max() > 0:
                    out += conv(y, formant_ir(voice, vw, sc, s1)) * w
            addpan(buf, out, s0, pp, gain / np.sqrt(singers))


# ---------------------------------------------------------------- percussion
MEMB = np.array([1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.501, 3.600, 4.060])


def field_drum(v, r, f0=165):
    """Deep rope-tension drum with gut snares (1789), not a tight kit snare."""
    n = int(.42 * SR)
    t = np.arange(n) / SR
    f = MEMB * f0 * r.normal(1, .012)
    a = np.array([1, .8, .55, .35, .4, .25, .22, .15, .15, .1]) * r.uniform(.6, 1.2, 10) * (.5 + .5 * v) ** np.arange(10)
    y = modal(f, a, np.linspace(.30, .10, 10), n, r, drop=.9 * v)
    s = shape(r.standard_normal(n), lambda f: bp(1100, 6500, 1)(f) * (1 + .8 * np.exp(-((f - 2600) / 900) ** 2)))
    e = (1 - np.exp(-t / .0015)) * (np.exp(-t / (.020 + .02 * v)) + .30 * np.exp(-t / .085))
    s = s * e * (1 + .5 * np.sin(2 * np.pi * f[0] * t))
    c = shape(r.standard_normal(n) * np.exp(-t / .0009), bp(1500, 7000, 1))
    y = .34 * y * v ** .8 + .95 * s * v ** 1.25 + .8 * c * v ** 1.4
    return fadeout(attack(y, .25), 40)


def bass_drum(v, r, f0=52, size=1.0, click=.2):
    n = int(1.3 * SR)
    t = np.arange(n) / SR
    f = MEMB[:8] * f0 * r.normal(1, .01)
    y = modal(f, np.array([1.3, .8, .5, .35, .3, .2, .15, .1]) * r.uniform(.7, 1.1, 8), size * np.array([1.0, .7, .5, .45, .35, .3, .25, .2]), n, r, drop=1.7 * v)
    s = shape(r.standard_normal(n) * np.exp(-t / .014), bp(90, 1100, 1)) * 1.6
    k = shape(r.standard_normal(n) * np.exp(-t / .003), bp(900, 4500, 1)) * click * 4
    return fadeout(attack((y + s * v + k * v) * v, .8), 150)


def timpani(m, v, r):
    n = int(2.4 * SR)
    f = float(mtof(m)) * np.array([1, 1.504, 1.742, 2.0, 2.245, 2.494, 2.8, 2.98, 3.46])
    y = modal(f, np.array([1, .75, .25, .5, .15, .3, .1, .15, .1]) * (.4 + .6 * v) ** np.arange(9), [1.9, 1.5, .5, 1.1, .4, .8, .3, .5, .4], n, r, drop=.35)
    t = np.arange(n) / SR
    y += shape(r.standard_normal(n) * np.exp(-t / .010), bp(100, 1800, 1)) * .8 * v
    return fadeout(attack(y * v, .8), 200)


def cymbal(v, r, dur=3.6, bright=1.0):
    n = int(dur * SR)
    x = r.standard_normal((2, n)) * .75 + r.standard_normal(n) * .5
    k = 160                                    # metallic partial cloud + shimmer noise
    f = np.exp(r.uniform(np.log(320), np.log(13000), k))
    c = modal(f, r.uniform(.3, 1, k) / (1 + (f / 5000) ** 1.2), 3.2 / (1 + f / 4500) * r.uniform(.5, 1, k), n, r)
    o = []
    for ch in range(2):
        o.append(tv_filter(x[ch], lambda f, t: bp(500, 9500 * bright, 1)(f) * np.exp(-np.maximum(t, 0) * (.8 + f / 3200)) * (1 - .6 * np.exp(-np.maximum(t, 0) / .06) * (f < 3500)), 1024) * .7 + c * .045)
    o = np.stack(o)
    o *= (1 - np.exp(-np.arange(n) / SR / .002))
    return fadeout(o * v, 400)


def bell(f, v, r, dur=6.0, major=False, bright=1.0, clap=1.0, sus=1.0):
    """Church bell: hum, prime, tierce, quint, nominal + upper partials, all split in beating doublets."""
    n = int(dur * SR)
    th = 1.25 if major else 1.195
    ra = np.array([.5, 1, th, 1.505, 2.0, 2.52, 2.66, 3.01, 4.16, 5.43, 6.79, 8.21])
    am = np.array([.55, .8, .65, .22, 1.0, .35, .30, .50, .38, .26, .16, .10]) * bright ** np.maximum(0, np.arange(12) - 3)
    de = np.array([1.0, .62, .5, .30, .34, .22, .2, .20, .13, .09, .07, .05]) * dur * 1.5 * sus
    fr = f * ra * r.normal(1, .0015, 12)
    sp = r.uniform(.25, 1.1, 12) * (f / 220) ** .3
    y = modal(np.r_[fr, fr + sp], np.r_[am, am * r.uniform(.35, .8, 12)], np.r_[de, de * .9], n, r)
    t = np.arange(n) / SR
    y += shape(r.standard_normal(n) * np.exp(-t / .006), bp(700, 5000, 1)) * 1.1 * clap
    return fadeout(attack(y * v, .5), 700)
