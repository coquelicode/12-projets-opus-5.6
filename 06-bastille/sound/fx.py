"""Sound effects, ambiences and THE TORCH (v2: one continuous shot). Cue times come from src/path.js (EV)."""
import json
from instruments import *

PATH = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "path.json")))
EV = PATH["EV"]
CAN, SLAM, HUSH = EV["cannon"], EV["slam"], EV["silence"]
STEP = np.pi / 9.2                             # footfall period of the bearer = camera bob in path.js


# ------------------------------------------------------------------ voices
def syllable(r, male, v0, v1, dur, f0, effort, glide=.5):
    """One shouted/spoken syllable: glottal source -> moving formants, breath, roughness."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    u = t / dur
    pk = r.uniform(.2, .45)
    c = np.interp(u, [0, pk, .75, 1], [r.uniform(.78, .92), 1, r.uniform(.88, 1.0), r.uniform(.6, .82)])
    f = f0 * c * (1 + .016 * slow(n, 22, r) + .025 * slow(n, 5, r) + .03 * np.sin(2 * np.pi * r.uniform(4, 7) * t + r.uniform(0, 6)) * u * (r.random() < .4))
    ph = np.cumsum(f) / SR + r.random()
    k = np.arange(1, max(2, int(11000 / (f0 * 1.05))) + 1)
    y = osc(ph, table(k ** -(1.55 - .75 * effort))) * 1.0
    if effort > .6:                            # rough, pressed voice
        y = y * (1 + .45 * effort * slow(n, r.uniform(45, 85), r)) + .35 * osc(ph * .5, table(k[:40] ** -1.0)) * (slow(n, 3, r) > .5)
    y = y + r.standard_normal(n) * (.10 + .10 * effort) * (.4 + (1 - ph % 1))
    y = np.tanh(y * (1 + .8 * effort)) / (1 + .5 * effort)
    vt = r.choice(['T', 'B']) if male else r.choice(['S', 'A'])
    sc, s1 = r.uniform(.90, 1.12), 1 + .32 * effort * r.uniform(.6, 1.2)
    a = conv(y, formant_ir(vt, v0, sc, s1, 1.6, 1024, 1.5 * effort))
    b = conv(y, formant_ir(vt, v1, sc, s1, 1.6, 1024, 1.5 * effort)) if v1 != v0 else a
    w = np.clip((u - glide + .15) / .3, 0, 1)
    y = a * (1 - w) + b * w
    at = r.uniform(.025, .07)
    e = np.minimum(1, t / at) ** 1.5 * np.interp(u, [0, .3, .7, 1], [.8, 1, .75, 0]) ** 1.2
    y = y * e
    con = r.random()                           # consonant: aspirated / plosive / voiced murmur / none
    m = min(n, int(r.uniform(.035, .07) * SR))
    if con < .35:
        y[:m] += shape(r.standard_normal(m) * np.hanning(m), bp(900, 4500, 2)) * .5
    elif con < .6:
        y[:m // 2] *= np.linspace(0, .3, m // 2)
        y[m // 2:m] += shape(r.standard_normal(m - m // 2) * np.exp(-np.arange(m - m // 2) / 300), bp(700, 3800, 2)) * .9
    elif con < .85:
        w = np.minimum(1, np.arange(n) / m) ** 2
        y = y * w + shape(y, lambda f: 1 / (1 + (f / 330) ** 4)) * (1 - w) * 1.4
    return y / (np.sqrt((y ** 2).mean()) + 1e-9) * .1


def pitch(r, male, effort):
    return (r.uniform(105, 165) * (1 + 1.25 * effort * r.uniform(.6, 1.1))) if male else (r.uniform(190, 260) * (1 + .95 * effort * r.uniform(.6, 1.1)))


def bank_shouts(r, n, dmin, dmax, effort, vs='aaoeo'):
    o = []
    for _ in range(n):
        male = r.random() < .72
        v = r.choice(list(vs), 2)
        o.append(syllable(r, male, v[0], v[1] if r.random() < .5 else v[0], r.uniform(dmin, dmax), pitch(r, male, effort), effort * r.uniform(.85, 1.1)))
    return o


def bank_talk(r, n):
    """Phrases of running speech: 4-9 syllables at 4-6 per second."""
    o = []
    for _ in range(n):
        male = r.random() < .7
        f = pitch(r, male, .25)
        x = np.zeros(int(2.4 * SR))
        t = 0
        for _ in range(r.integers(4, 10)):
            d = r.uniform(.10, .24)
            v = r.choice(list('aeoue'), 2)
            add(x, syllable(r, male, v[0], v[1], d * 1.15, f * r.uniform(.85, 1.2), r.uniform(.15, .5)), t, r.uniform(.5, 1))
            t += d
            if t > 2:
                break
        o.append(x[:int((t + .1) * SR)])
    return o


def bank_hurrah(r, n):
    """'hou-ra' two-syllable cheers."""
    o = []
    for _ in range(n):
        male = r.random() < .65
        f = pitch(r, male, .85)
        a, b = r.uniform(.16, .24), r.uniform(.6, 1.3)
        x = np.zeros(int((a + b + .05) * SR))
        add(x, syllable(r, male, 'u', 'o', a, f * .85, .8), 0, .7)
        add(x, syllable(r, male, 'a', 'a', b, f * r.uniform(1.05, 1.25), 1.0), a * .92)
        o.append(x)
    return o


def far(b, fc):
    return [shape(x, lambda f: 1 / (1 + (f / fc) ** 2)) for x in b]


def sprinkle(m, r, bank, rate, t0, t1, g, spread=1.0, gsig=.35):
    """Poisson cloud of voices; rate(t) voices/s; g(t) gain."""
    t = t0
    grid = np.linspace(t0, t1, 400)
    mx = max(rate(x) for x in grid)
    while True:
        t += r.exponential(1 / mx)
        if t >= t1:
            return
        if r.random() * mx > rate(t):
            continue
        x = bank[r.integers(len(bank))]
        addpan(m, x if r.random() < .5 else x[::1] * -1, t, float(np.clip(r.normal(0, .55), -1, 1)) * spread, g(t) * r.lognormal(0, gsig))


def seg(*pts):
    a = np.array(pts, float)
    return lambda t: float(np.interp(t, a[:, 0], a[:, 1]))


def surge(k):
    """A crowd breathes: slow independent waves left/right."""
    c = slow(N, .7, rng('surge', k))
    return np.exp(np.stack([.28 * c + .18 * slow(N, 1.4, rng('surgeL', k)), .28 * c + .18 * slow(N, 1.4, rng('surgeR', k))]))


def voice_eq(m):
    """Open-air crowd: thin below 300 Hz, forward between 700 and 3000 Hz."""
    g = lambda f: db(-7 / (1 + (f / 260) ** 2) + 5 * np.exp(-(np.log2(np.maximum(f, 30) / 1700) / 1.1) ** 2)) 
    return np.stack([shape(c, g) for c in m])


def diffuse(x, r, ms=28, wet=.65):
    """First reflections of a crowded street: blurs the glottal comb of nearby voices."""
    k = int(ms * 2.5 * 48)
    h = r.standard_normal(k) * np.exp(-np.arange(k) / (ms * 48))
    h /= np.sqrt((h ** 2).sum())
    return x * (1 - wet) + fftconvolve(x, h)[:len(x)] * wet


def footstep(r, run=0.0):
    n = int(.16 * SR)
    t = np.arange(n) / SR
    y = modal([r.uniform(75, 120), r.uniform(150, 230)], [1, .5], [.10, .06], n, r, drop=.8) * 1.1
    y += shape(r.standard_normal(n) * np.exp(-t / .010), bp(300, 2200, 1)) * r.uniform(.5, 1.0)
    if r.random() < .45:                       # wooden sabot on cobbles
        f = r.uniform(620, 1250)
        y += modal([f, f * 2.3, f * 3.9], [.8, .35, .15], [.05, .03, .02], n, r) * r.uniform(.4, .9)
    d = np.exp(-((t - r.uniform(.03, .07)) / .02) ** 2)
    y += shape(r.standard_normal(n) * d, bp(1500, 6000, 1)) * r.uniform(.05, .22)
    return fadeout(attack(y * (1 + run * .5), .4), 30) * .3


# ------------------------------------------------------------------ iron and wood
def clink(r, f0, n, k=14, dec=.09, soft=0.0):
    f = f0 * np.sort(r.uniform(1, 7.5, k)) * r.uniform(.98, 1.02, k)
    f = f[f < 15000]
    a = r.uniform(.3, 1, len(f)) / (1 + (f / 5200) ** 1.5)
    y = modal(f, a, dec * r.uniform(.5, 1.6, len(f)) * (2200 / f) ** .5 * 3, n, r)
    t = np.arange(n) / SR
    y += shape(r.standard_normal(n) * np.exp(-t / .0012), bp(1200, 9000, 1)) * 2.0 * (1 - soft)
    return fadeout(y, 15) * .22


def chain_rattle(m, r, t0, t1, rate, g, pc, sp, lo=900, hi=2300, dec=.05):
    t = t0
    bank = [clink(r, r.uniform(lo, hi), int(.14 * SR), 10, dec, .3) for _ in range(26)]
    while t < t1:
        addpan(m, bank[r.integers(26)], t, float(np.clip(pc + r.normal(0, sp), -1, 1)), g(t) * r.lognormal(-.2, .5))
        t += r.exponential(1 / rate(t)) * .55 + .45 / rate(t)


# ------------------------------------------------------------------ gunpowder
def gun(r, size, dur, fc0, fcT, sub=(95, 30, .09, .6), crack=1.0, tail=.5, subg=1.25):
    """Blast = Friedlander shock + turbulent gas body with falling cutoff + sub-bass sweep + rumble."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    y, sh = np.zeros(n), np.zeros(n)
    T = .0016 * size
    for _ in range(5):                         # multipath shock fronts
        d = abs(r.normal(0, .0009 * size)) if _ else 0
        x = np.maximum(0, t - d)
        w = (1 - x / T) * np.exp(-1.2 * x / T) * (t >= d)
        sh += w * (1.6 if d == 0 else r.uniform(.2, .7)) * crack
    sh += shape(r.standard_normal(n) * np.exp(-t / (.003 * size)), bp(500, 12000, 1)) * 1.5 * crack
    e = .85 * np.exp(-t / (.045 * size)) + .34 * np.exp(-t / (tail * .5)) + .05 * np.exp(-t / tail)
    e *= 1 + .35 * slow(n, 18, r)
    body = tv_filter(r.standard_normal(n), lambda f, tt: 1 / (1 + (f / (110 + fc0 * np.exp(-np.maximum(tt, 0) / fcT))) ** 2) * np.sqrt(f / (f + 45)) * (260 / (f + 260)) ** .30 * 1.7, 1024)
    y += body * e * 1.5
    f0, f1, ft, ad = sub
    ph = np.cumsum(f1 + (f0 - f1) * np.exp(-t / ft)) / SR
    y += np.sin(2 * np.pi * ph) * (1 - np.exp(-t / .002)) * np.exp(-t / ad) * subg
    y = np.tanh(y * .95) * (1 - .35 * np.exp(-t / .006)) + 1.1 * np.tanh(sh * .8)   # shock front rides on top of the gas
    return fadeout(y, dur * 300)


# ================================================================== THE TORCH
def onpath(key, n=N):
    a = np.asarray(PATH[key], float)
    return np.interp(np.arange(n) / SR, np.arange(len(a)) * PATH['dt'], a)


def flutter(phi, r):
    """Smooth random signal read along a warped phase: its speed can follow the wind."""
    p = r.standard_normal(int(phi[-1]) + 3)
    i = phi.astype(np.int64)
    f = phi - i
    f = f * f * (3 - 2 * f)
    return p[i] * (1 - f) + p[i + 1] * f


def flame_energy():
    """How alive the flame is: crushed by each blast, guttering, rekindled, raised."""
    k = [(0, .9), (4, 1), (10.2, 1)]
    for c, lo, hi in zip(CAN, (.07, .10, .06, .09), (.34, .38, .30, .34)):
        k += [(c + .06, k[-1][1]), (c + .15, lo), (c + .24, lo * 1.3), (c + .40, hi)]
    k = [q for i, q in enumerate(k) if i == 0 or q[0] > k[i - 1][0]]
    return curve(k + [(12.0, .30), (12.16, .75), (12.42, 1.35), (13, 1.1), (15.3, 1.0), (16.8, .85), (SLAM, .85), (17.40, .22), (17.56, .42), (17.8, .66), (18.5, .8), (18.8, .9), (21.3, 1), (24, 1), (24.3, .8), (25.2, .95), (25.45, 1.0), (25.84, 2.1), (26.02, 2.3), (26.5, 1.5), (27.5, 1.2), (30, 1.1)])


def torch():
    """Always closest to the ear: fluttering roar (60-400 Hz) driven by the bearer's speed, hiss, crackles, pops."""
    r = rng('torch')
    t = np.arange(N) / SR
    v, d, pp = onpath('v'), onpath('dist'), onpath('pan')
    v = np.maximum(v, 1.4 * np.interp(t, [0, 3, 10, 10.4, 11.8, 12.2], [0, 1, 1, 0, 0, 0]))
    e = flame_energy()
    low_e = np.clip(1 - e / .4, 0, 1)          # guttering
    rate = 4.5 + 1.5 * v + 11 * low_e
    phi = np.cumsum(rate) / SR
    m = np.zeros((2, N))
    air = .30 * (v / 7) ** 1.4 * (1 + .5 * slow(N, 2.5, r))
    sway = 1 + .34 * np.clip(v / 6, 0, 1) * np.cos(2 * np.pi * t / STEP)
    common = flutter(phi, r)
    for c in range(2):
        q = rng('torchch', c)
        fl = .72 * common + .5 * flutter(phi * 1.13 + 3 * c, q)
        am = np.exp((.34 + .50 * low_e + .025 * v) * 1.5 * np.tanh(fl / 1.5)) * sway
        lo = shape(q.standard_normal(N), bp(62, 210, 2)); mid = shape(q.standard_normal(N), bp(150, 430, 2)); hi = shape(q.standard_normal(N), bp(420, 1500, 1))
        lo /= lo.std(); mid /= mid.std(); hi /= hi.std()
        hs = shape(q.standard_normal(N), bp(2600, 8500, 1)); hs /= hs.std()
        body = lo * am * .062 + mid * am ** 1.3 * (.040 + .010 * v)
        m[c] = e * (body + hi * am ** 1.6 * (.006 + .10 * air) + hs * am * (.0042 + .010 * air))
    # crackles: resin and tow, heavy-tailed; pops: short resonant bursts of steam
    cr = np.zeros((2, N))
    x = 2.0
    while x < 29.8:
        i = int(x * SR)
        lam = (15 + 1.2 * v[i]) * (.35 + .65 * min(1.6, e[i])) * (1.6 if HUSH[0] < x < HUSH[1] else 1)
        x += r.exponential(1 / lam) * (r.random() < .62) + r.exponential(.012)   # clustered
        g = .062 * r.lognormal(0, .75)
        L = int(r.uniform(.25, 2.4) * 48) + 12
        f0 = np.exp(r.uniform(np.log(1100), np.log(6500)))
        k = shape(np.pad(r.standard_normal(L) * np.exp(-np.linspace(0, 5, L)), (0, 300)), bp(f0 * .6, f0 * 1.7, 1))
        addpan(cr, k / (np.abs(k).max() + 1e-9), x, float(np.clip(r.normal(0, .18), -1, 1)), min(.19, g) * min(1.3, .25 + e[min(i, N - 1)]))
    x = 3.2
    while x < 29.5:
        x += r.exponential(.55)
        L = int(.05 * SR); tt = np.arange(L) / SR
        f = r.uniform(260, 820)
        k = modal([f, f * 1.7, f * 2.9], [1, .5, .3], [.035, .022, .012], L, r) + shape(r.standard_normal(L) * np.exp(-tt / .0012), bp(1200, 6000, 1)) * 1.6
        if x < 29.5:
            addpan(cr, fadeout(k, 8), x, float(r.normal(0, .15)), .058 * r.lognormal(0, .4) * min(1.2, .2 + e[int(x * SR)]))
    m = m * .72 + cr * 2.1
    # whooshes: rekindling after the volley, start of each run, turn into the stair
    def whoosh(t0, dur, g, f0, f1, pk=.45, sw=.0):
        n = int(dur * SR); u = np.linspace(0, 1, n)
        env = np.where(u < pk, (u / pk) ** 1.7, np.exp(-(u - pk) * 5) * (1 - ((u - pk) / (1 - pk)) ** 3))
        for c in range(2):
            z = tv_filter(noise(n, rng('wh', int(t0 * 100), c), -3), lambda f, q: np.exp(-(np.log2(np.maximum(f, 20) / np.interp(q / dur, [0, pk, 1], [f0, f1, f0 * .8])) / .95) ** 2), 1024)
            z /= z.std() + 1e-9
            add(m[c], z * env * (1 + .3 * slow(n, 14, rng('whm', c))), t0, g * (1 + (sw if c else -sw)))
    whoosh(11.98, .75, .30, 110, 420)
    whoosh(12.55, .7, .15, 160, 520, sw=.2); whoosh(18.72, .7, .17, 150, 520, sw=-.2); whoosh(21.18, .55, .16, 180, 620, sw=.3); whoosh(24.02, .8, .16, 140, 420, sw=-.2)
    # the raising: a big soft FWOOMP, crest at 25.90
    whoosh(25.42, 1.35, .62, 70, 250, .36)
    n = int(.9 * SR); tt = np.arange(n) / SR
    th = np.sin(2 * np.pi * np.cumsum(44 + 42 * np.exp(-tt / .12)) / SR) * np.exp(-tt / .20) * (1 - np.exp(-tt / .035))
    addpan(m, fadeout(th, 200), 25.80, 0, .50)
    # distance: the point of light is far away at the opening and at the end
    near = np.clip(4.4 / d, 0, 1.25) ** .80
    a = (np.clip(pp * 1.3, -.6, .6) + 1) * np.pi / 4
    m = m * near * np.stack([np.cos(a), np.sin(a)]) * 1.414
    farw = np.clip((d - 9) / 40, 0, 1)
    dull = np.stack([shape(c, lambda f: 1 / (1 + (f / 1500) ** 2)) for c in m])
    return m * (1 - farw) + dull * farw


# ================================================================== walking, igniting
IGN = np.array([4.60, 5.22, 5.78, 6.27, 6.70, 7.09, 7.45, 7.78, 8.09, 8.38, 8.66, 8.93, 9.19, 9.40, 9.60])   # accelerating chain of lights


def ignitions():
    m = np.zeros((2, N))
    r = rng('ign')
    for i, t in enumerate(IGN):
        k = i / (len(IGN) - 1)
        dur = r.uniform(.42, .62); n = int(dur * SR); u = np.arange(n) / SR
        p = (-1) ** i * r.uniform(.25, .9)
        fr = r.uniform(170, 300)
        z = tv_filter(noise(n, r, -2), lambda f, q: np.exp(-(np.log2(np.maximum(f, 20) / (fr * (1 + 1.6 * np.exp(-np.maximum(q, 0) / .07)))) / .9) ** 2), 1024)
        z = z / z.std() * (1 - np.exp(-u / .018)) * np.exp(-u / (dur * .30))
        h = shape(r.standard_normal(n), bp(1800, 7000, 1)) * (1 - np.exp(-u / .01)) * np.exp(-u / .06)
        g = .20 * r.uniform(.7, 1.15) * (1 if i < 3 else .85) * (1 - .25 * k)
        addpan(m, fadeout(z + h * .35, 60), t - .012, p, g)
        for _ in range(7):
            L = int(r.uniform(.4, 2) * 48) + 10
            addpan(m, shape(np.pad(r.standard_normal(L), (0, 200)), bp(1300, 7000, 1)), t + abs(r.normal(.05, .12)), p, .035 * r.lognormal(0, .6))
        # it stays lit: a small fire joins the street
        n2 = int((10.25 - t) * SR)
        b = shape(r.standard_normal(n2), bp(90, 480, 1)); b /= b.std()
        fl = np.exp(.5 * slow(n2, 8, r)) * np.minimum(1, np.arange(n2) / SR / .3) * np.interp(np.arange(n2) / SR + t, [t, t + 2, 10.2], [1, .6, .5])
        addpan(m, b * fl, t, p, .010)
    return m


def crowd_street():
    """4-10.2 s: murmurs gathering around the bearer; nobody is close enough to be a 'voice actor'."""
    m = np.zeros((2, N))
    r = rng('v2street')
    talk = [diffuse(x, r) for x in bank_talk(r, 80)]
    tm, tf = far(talk, 2600), far(talk, 1300)
    sh = [diffuse(x, r, 40, .75) for x in bank_shouts(r, 50, .3, .8, .65)]
    ro = far([diffuse(x, r, 60, .85) for x in bank_shouts(r, 60, .7, 1.7, .95)], 2000)
    sprinkle(m, r, tf, seg((2.6, 2), (4.5, 10), (7, 30), (10.2, 60)), 2.6, 10.1, seg((2.6, .10), (4.5, .26), (7, .5), (10.2, .85)))
    sprinkle(m, r, tm, seg((4, 3), (7, 12), (10.2, 26)), 4.0, 9.7, seg((4, .22), (7, .42), (10, .62)))
    sprinkle(m, r, far(sh, 3000), seg((6, .6), (8, 4), (10.2, 14)), 6.0, 10.0, seg((6, .22), (10, .75)), gsig=.45)
    sprinkle(m, r, ro, seg((7, .5), (8.5, 10), (10.2, 36)), 7, 10.0, seg((7, .2), (10.2, .7)))
    return voice_eq(m) * surge(3) * curve([(0, 1), (10.21, 1), (10.36, .35), (10.7, .06), (11.2, 0), (30, 0)])


def steps_layer():
    """Feet: walking on earth and cobbles, scattering, running."""
    m = np.zeros((2, N))
    r = rng('v2feet')
    bank = [footstep(r) for _ in range(70)]
    bf = far(bank, 1500)
    t = 3.6                                    # the bearer himself, unhurried then marching
    while t < 10.1:
        x = bank[r.integers(70)]
        addpan(m, x, t + r.normal(0, .008), .06 * (-1) ** int(t * 2), .50 * np.interp(t, [3.6, 4.6], [.2, 1]) * r.uniform(.85, 1.1))
        t += np.interp(t, [4, 10], [.60, .50]) * r.normal(1, .02)
    sprinkle(m, r, bf, seg((3.6, 3), (5, 12), (10.2, 80)), 3.6, 10.1, seg((3.6, .35), (10.2, .6)))
    sprinkle(m, r, bank, seg((4, 2), (10.2, 26)), 4, 10.0, seg((4, .3), (10.2, .55)))
    sprinkle(m, r, bank, seg((10.35, 60), (10.8, 14), (11.2, 1)), 10.33, 11.2, seg((10.3, .8), (11.2, .3)), gsig=.5)   # scramble for cover
    run = [footstep(r, 1) for _ in range(70)]
    rf = far(run, 1700)
    k = np.ceil(12.35 / STEP)
    while k * STEP < 15.6:
        t = k * STEP
        addpan(m, run[r.integers(70)], t, .07 * (-1) ** int(k), .75 * np.interp(t, [12.3, 13, 15, 15.6], [.6, 1, 1, .5])); k += 1
    sprinkle(m, r, rf, seg((12.05, 10), (12.8, 110), (14.8, 120), (16, 6)), 12.05, 16, seg((12, .6), (13, .9), (15, .8), (16, .3)), gsig=.5)
    sprinkle(m, r, run, seg((12.1, 4), (12.8, 36), (14.8, 40), (15.6, 3)), 12.1, 15.6, seg((12, .6), (15, .9)), gsig=.5)
    return m


def crowd_run():
    """10.2 cries of surprise; 12.0 the great cry; roar while running; hush of awe under the falling bridge."""
    m = np.zeros((2, N))
    r = rng('v2run')
    gasp = [diffuse(x, r, 35, .7) for x in bank_shouts(r, 50, .22, .55, .9, 'aaoe')]
    ro = [diffuse(x, r, 45, .7) for x in bank_shouts(r, 110, .7, 1.8, 1.0, 'aaaoe')]
    rf, gm = far(ro, 2200), far(gasp, 2800)
    for c, n in zip(CAN, (26, 12, 12, 7)):
        for _ in range(n):
            addpan(m, gm[r.integers(50)], c + .13 + abs(r.normal(0, .10)), r.uniform(-1, 1), .55 * r.lognormal(0, .35))
    for i in range(60):                        # the cry
        addpan(m, (rf if i % 3 else ro)[r.integers(110)], 12.0 + (0 if i < 4 else abs(r.normal(0, .09))), 0 if i < 4 else float(np.clip(r.normal(0, .6), -1, 1)), .62 * r.lognormal(0, .3))
    sprinkle(m, r, rf, seg((12.1, 50), (13, 58), (14.8, 66), (15.1, 16), (16, 10)), 12.1, 16, seg((12.1, .8), (14.8, 1.05), (15.2, .45), (16, .3)))
    sprinkle(m, r, far(ro, 3400), seg((12.2, 7), (14.6, 14)), 12.2, 14.5, seg((12.2, .9), (14.6, 1.35)), gsig=.65)
    low = far([syllable(r, r.random() < .8, 'o', 'o', r.uniform(.9, 1.6), r.uniform(120, 230), .45) for _ in range(40)], 900)
    sprinkle(m, r, low, seg((15.4, 10), (16, 34), (17, 30)), 15.3, 16.7, seg((15.3, .4), (17, .7)))   # "oooh"
    return voice_eq(m) * surge(4) * curve([(0, 1), (15.0, 1), (15.25, .6), (16.9, .5), (17.28, .3), (17.45, 0), (30, 0)])


def crowd_rush():
    """18.65 a single voice in the dust; then the clamour; vault; muffled during the stair."""
    m = np.zeros((2, N))
    r = rng('v2rush')
    f = 236.                                   # "En a-vant !" from inside the dust: never dry
    solo = np.zeros(int(1.5 * SR))
    q = rng('solo')
    add(solo, syllable(q, True, 'a', 'o', .17, f * .86, .85), 0, .85)
    add(solo, syllable(q, True, 'a', 'a', .13, f * .95, .85), .165, .8)
    add(solo, syllable(q, True, 'a', 'o', .62, f * 1.26, 1.0, .75), .30, 1.25)
    solo = diffuse(solo, q, 30, .55)
    solo = shape(solo, lambda f: 1 / (1 + (f / 2700) ** 2) / np.sqrt(1 + (260 / np.maximum(f, 1)) ** 4))
    addpan(m, solo, EV['rush'], -.12, 2.0)
    ro = [diffuse(x, r, 45, .7) for x in bank_shouts(r, 110, .6, 1.7, 1.0, 'aaaoe')]
    rf = far(ro, 2300)
    for i in range(80):
        addpan(m, rf[r.integers(110)], 18.95 + abs(r.normal(0, .10)), float(np.clip(r.normal(0, .65), -1, 1)), .72 * r.lognormal(0, .3))
    sprinkle(m, r, rf, seg((19, 70), (19.5, 80), (20.8, 85), (21.3, 60)), 19.0, 21.3, seg((19, .9), (21.2, 1.0)))
    sprinkle(m, r, far(ro, 3600), seg((19, 10), (19.4, 24), (20.6, 24)), 19.0, 20.6, seg((19, 1.1), (20.5, 1.4)), gsig=.65)
    sprinkle(m, r, rf, seg((21, 70), (24, 70)), 21.0, 23.9, lambda t: .9)
    m = voice_eq(m) * surge(5)
    muf = np.stack([shape(c, lambda f: 1 / (1 + (f / 300) ** 2.4)) for c in m]) * 1.5
    slit = sum(np.exp(-((np.arange(N) / SR - c) / .13) ** 2) for c in (21.95, 22.62, 23.28))   # arrow slits let a little of the day in
    w = curve([(0, 0), (20.95, 0), (21.45, 1), (23.9, 1), (24.05, 0), (30, 0)])
    return (m * (1 - w) + muf * w * .55 + m * w * slit * .10) * curve([(0, 1), (21.3, 1), (21.6, .75), (23.85, .55), (24.1, 0), (30, 0)])


def crowd_top():
    """24 s: the space opens on a huge, distant, happy clamour."""
    m = np.zeros((2, N))
    r = rng('v2top')
    hu = [diffuse(x, r, 90, .9) for x in bank_hurrah(r, 60)]
    ro = [diffuse(x, r, 90, .9) for x in bank_shouts(r, 70, .8, 1.9, .95)]
    hf, rf = far(hu, 1400), far(ro, 1100)
    sprinkle(m, r, rf, seg((23.9, 60), (26, 90), (28, 50), (29.6, 30)), 23.9, 29.6, seg((23.9, .6), (24.3, .75), (26.2, .9), (27.2, .55), (29.6, .25)))
    sprinkle(m, r, hf, seg((25.2, 6), (26.1, 60), (27, 26), (29.4, 12)), 25.0, 29.5, seg((25, .5), (26.2, .95), (27.2, .5), (29.5, .22)))
    return voice_eq(m) * surge(6)


# ================================================================== guns, bodies, stone
def rubble(m, r, t0, count, tau, g, spread=.5, pc=0.0, lo=800, hi=5200, big=.16):
    for _ in range(count):
        d = r.exponential(tau)
        b = r.random() < big
        f = r.uniform(170, 520) if b else np.exp(r.uniform(np.log(lo), np.log(hi)))
        n = int((.12 if b else .04) * SR); tt = np.arange(n) / SR
        x = modal([f, f * 1.83, f * 2.71], [1, .6, .35], np.array([.09, .06, .04]) * (1 if b else .35), n, r)
        x += shape(r.standard_normal(n) * np.exp(-tt / (.008 if b else .002)), bp(f * .7, f * 4, 1)) * .9
        addpan(m, fadeout(x, 5), t0 + d, float(np.clip(r.normal(pc, spread), -1, 1)), g * (.42 if b else .16) * np.exp(-d * .35 / tau) * r.lognormal(-.2, .5))


def cannons():
    """Four guns on the towers, 80 m away: shock, rolling body, walls answering; plaster rains, bodies duck."""
    m = np.zeros((2, N))
    r = rng('v2can')
    for c, p, g, sz in zip(CAN, (-.35, .42, -.5, .30), (1.0, .62, .74, .86), (3.2, 2.5, 2.7, 3.0)):
        x = gun(r, sz, 2.2, 5200, .20, (112, 42, .10, .26), 1.25, .55)
        x = shape(x, lambda f: 1 / (1 + (f / 7500) ** 2))
        addpan(m, x, c, p, g)
        for k in range(2):                     # wide gas
            add(m[k], shape(gun(rng('cw', int(c * 100), k), 3.6, 1.6, 2600, .2, (70, 40, .1, .15), .2, .5), lambda f: 1 / (1 + (f / 3000) ** 2)), c + .006, .32 * g)
    for d, g in ((10.75, .75), (11.32, .45), (11.78, .40)):
        rubble(m, r, d, 120 if g > .7 else 60, .20, g, .55, r.uniform(-.4, .4))
        for k in range(2):
            n = int(.9 * SR); tt = np.arange(n) / SR
            add(m[k], shape(r.standard_normal(n), bp(700, 4000, 1)) * np.exp(-tt / .22) * (1 - np.exp(-tt / .03)), d, .05 * g)
    m = np.stack([shape(c, lambda f: 1 - .45 / (1 + (f / 70) ** 4)) for c in m])
    m *= curve([(0, 1), (11.70, 1), (11.95, .10), (12.1, 0), (30, 0)])
    for _ in range(34):                        # cloth, leather, wood: people throw themselves down
        d = r.uniform(.10, .28); n = int(d * SR)
        t = EV['duck'] + abs(r.normal(.10, .16))
        addpan(m, shape(r.standard_normal(n), bp(260, 2600, 1)) * np.hanning(n) * (1 + .6 * slow(n, 30, r)).clip(0), t, r.uniform(-.9, .9), .10 * r.lognormal(0, .4))
        if r.random() < .4:
            addpan(m, bass_drum(.6, r, r.uniform(70, 110), .16, .1)[:int(.3 * SR)], t + d * .8, r.uniform(-.8, .8), .22)
    return m


def heart():
    """11.0-12.0: held breath and heartbeat, inside the head."""
    m = np.zeros((2, N))
    r = rng('v2heart')
    for t, g in [(10.96, .6), (11.40, .85), (11.84, 1.0)]:
        for d, a, f in [(0, 1, 49), (.175, .62, 60)]:
            n = int(.35 * SR); tt = np.arange(n) / SR
            x = np.sin(2 * np.pi * np.cumsum(f * (1 + .8 * np.exp(-tt / .018))) / SR) * np.exp(-tt / .055) * (1 - np.exp(-tt / .005))
            x += shape(r.standard_normal(n) * np.exp(-tt / .018), bp(70, 260, 2)) * 1.1
            addpan(m, fadeout(np.tanh(x * 1.6), 60), t + d, 0, g * a * .30)
    breath(m, r, 11.02, .30, False, .05); breath(m, r, 11.50, .42, True, .055)
    return m


def breath(m, r, t, d, inh, g, p=.04):
    n = int(d * SR)
    e = np.sin(np.pi * np.linspace(0, 1, n) ** (.7 if inh else 1.35)) ** 1.5 * (1 + .18 * slow(n, 9, r))
    c = [640, 1550, 2700, 4300] if inh else [480, 1150, 2400, 3500]
    x = shape(r.standard_normal(n), lambda f: sum(a / (1 + ((f - q) / (q * .17)) ** 2) for q, a in zip(c, [.7, 1, .7, .35])) + .04)
    addpan(m, x * e, t, p, g)


def bridge():
    """Chains burst, the oak groans, iron screeches, the air is pushed down, SLAM."""
    m = np.zeros((2, N))
    r = rng('v2bridge')
    for t, p, g, pit in ((EV['chainL'], -.42, .92, 1.0), (EV['chainR'], .42, 1.0, .89)):
        n = int(1.3 * SR); tt = np.arange(n) / SR
        f = pit * np.r_[np.array([212, 337, 468, 690, 1010, 1390, 1870, 2560, 3400]), np.exp(r.uniform(np.log(500), np.log(9000), 34))]
        k = len(f)
        ring = modal(f, r.uniform(.4, 1, k) / (1 + (f / 4200) ** 1.4), .75 * (900 / f) ** .4 * r.uniform(.4, 1.1, k), n, r)
        sn = shape(r.standard_normal(n) * (np.exp(-tt / .003) + .10 * np.exp(-tt / .05)), bp(500, 12000, 1)) * 4.2
        w = (1 - tt / .004) * np.exp(-1.2 * tt / .004)
        th = bass_drum(1, r, 58, .5, .4)
        y = np.tanh((ring * .5 + sn + 2.0 * w) * .8)
        addpan(m, fadeout(y, 200), t, p, 1.05 * g)
        addpan(m, th, t, p * .5, .9 * g)
        rec = np.sin(2 * np.pi * np.cumsum(1900 * pit * np.exp(-tt / .28) + 260) / SR) * np.exp(-tt / .10) * .20   # recoil whips past
        addpan(m, attack(rec, 1.5), t + .018, -p, g)
        chain_rattle(m, r, t + .05, t + .95, seg((t, 26), (t + .4, 46), (t + .95, 18)), seg((t, .55), (t + .3, .85), (t + .95, .25)), p, .2, 330, 1100, .09)
    a = EV['fall']
    D = SLAM - a
    U = np.arange(int(D * SR)) / SR / D
    fall = [(0, .0), (.06, .55), (.4, .7), (.8, 1.0), (.965, 1.0), (.985, 0), (1, 0)]
    env = np.interp(U, *zip(*fall))
    for v, (ff, rate, pp, g) in enumerate([(.62, [(0, 7), (.4, 18), (1.0, 30), (1.5, 62), (1.85, 95)], -.3, 1.0), (.84, [(0, 11), (.5, 26), (1.1, 20), (1.6, 48), (1.85, 70)], .38, .85), (.45, [(0, 5), (.8, 12), (1.85, 34)], 0, 1.1)]):
        n = len(U); x = np.zeros(n); t = 0.0
        while t < D - .02:                     # stick-slip of the hinge
            x[int(t * SR)] = r.uniform(.5, 1.2) * r.choice([1, 1, 1, .3])
            t += r.normal(1, .14) / np.interp(t, *zip(*rate))
        nn = int(.32 * SR)
        h = modal(np.array([128, 201, 306, 433, 646, 984, 1445, 2045]) * ff, [1.1, 1, .9, .8, .55, .4, .22, .12], [.26, .21, .16, .12, .09, .06, .05, .04], nn, r)
        y = tv_filter(conv(x, h), lambda f, tt: .5 + 1.6 * np.exp(-(np.log2(np.maximum(f, 30) / (230 * 2 ** (1.4 * np.sin(1.9 * tt + v)))) / .5) ** 2))
        addpan(m, y * env, a, pp, g * .36)
    n = len(U)                                 # iron screech: unstable inharmonic whistles, rough
    for p0, f0, g in ((-.4, 930, 1.0), (.5, 1240, .8)):
        q = rng('scr', int(f0))
        gl = f0 * 2 ** (.75 * U ** 1.5 + .05 * slow(n, 6, q) + .012 * slow(n, 60, q))
        ph = 2 * np.pi * np.cumsum(gl) / SR
        s = sum(a_ * np.sin(ph * k_ + .7 * np.sin(ph * .497)) for k_, a_ in ((1, 1), (1.51, .6), (2.03, .7), (2.94, .4), (3.61, .3)))
        rough = np.clip(.35 + .7 * slow(n, 38, q), 0, 1.6) * np.clip(slow(n, 3.2, q) + .55, 0, 1.4)
        addpan(m, shape(s * rough, bp(700, 6000, 1)) * env * np.interp(U, [0, .2, .9, 1], [0, .5, 1, 1]), a, p0, .26 * g)
    for c in range(2):                         # the falling deck pushes the air: 14 x 8 m of oak
        q = rng('fallair', c)
        z = tv_filter(noise(n, q, -3), lambda f, t: np.exp(-(np.log2(np.maximum(f, 20) / (70 * 2 ** (2.6 * np.clip(t / D, 0, 1) ** 2))) / 1.0) ** 2), 2048)
        add(m[c], z / z.std() * U ** 2.6 * np.interp(U, [0, .965, .985, 1], [1, 1, 0, 0]), a, .34)
    # ---- SLAM
    S = SLAM
    pre, m = m, np.zeros((2, N))
    n = int(3.0 * SR); tt = np.arange(n) / SR
    wf = [38, 52, 71, 97, 133, 178, 241, 326, 437, 590, 810, 1120, 1540]
    wood = modal(wf, [1.6, 1.5, 1.3, 1.25, 1.15, 1.0, .9, .8, .65, .5, .38, .28, .2], [1.7, 1.4, 1.0, .85, .7, .55, .45, .36, .28, .2, .15, .11, .08], n, r, drop=.7)
    body = np.tanh(wood * .75)
    ck = shape(r.standard_normal(n) * (np.exp(-tt / .008) + .42 * np.exp(-tt / .12) + .10 * np.exp(-tt / .40)), lambda f: bp(140, 7000, 1)(f) * (700 / (f + 700)) ** .35) * 3.6
    addpan(m, fadeout(body, 500), S, 0, 1.55)
    addpan(m, np.tanh(ck), S, 0, 1.5)
    addpan(m, gun(r, 5, 3.0, 5200, .30, (118, 33, .16, .75), 1.3, 1.4), S, 0, 1.5)
    for c in range(2):
        add(m[c], gun(rng('slw', c), 5, 2.6, 3400, .3, (60, 34, .1, .3), .5, 1.2), S + .003, .75)
    for d in (.018, .041, .067, .10, .15):     # planks splitting one after the other
        k = int(.12 * SR); q = np.arange(k) / SR
        addpan(m, shape(r.standard_normal(k) * np.exp(-q / .006), bp(500, 7000, 1)) * 1.8 + modal([r.uniform(300, 900)], [1], [.05], k, r), S + d, r.uniform(-.8, .8), .55)
    for _ in range(50):
        d = r.exponential(.14)
        addpan(m, clink(r, r.uniform(260, 900), int(.45 * SR), 14, .15), S + .004 + d, r.uniform(-.9, .9), .6 * np.exp(-d * 4))
    rubble(m, r, S + .02, 160, .22, .9, .7)
    for c in range(2):                         # the dust front hits
        n = int(1.0 * SR); tt = np.arange(n) / SR
        z = shape(rng('front', c).standard_normal(n), bp(120, 1400, 1)); add(m[c], z / z.std() * (1 - np.exp(-tt / .12)) * np.exp(-tt / .22), S + .05, .30)
    # dense, not just peaky: trim the infra, squash, keep the shock
    lowcut = lambda f: 1 - .42 / (1 + (f / 62) ** 4)
    m = np.stack([np.tanh(shape(c, lowcut) * .95) * 2.1 for c in m])
    m[:, :int((S - .0008) * SR)] = 0
    m += pre
    return m * curve([(0, 1), (17.9, 1), (18.05, 0), (30, 0)])


def hush():
    """17.5-18.5: only this survives beside the torch - a faint ring in the ears, settling grains."""
    m = np.zeros((2, N))
    r = rng('v2hush')
    a, b = 17.46, 18.75
    n = int((b - a) * SR); tt = np.arange(n) / SR
    e = np.minimum(1, tt / .15) * np.interp(tt, [0, .4, 1.0, tt[-1]], [1, .8, .35, 0])
    for c in range(2):
        add(m[c], (np.sin(2 * np.pi * (3910 + 9 * c) * tt) + .7 * np.sin(2 * np.pi * (3931 + 7 * c) * tt) + .25 * np.sin(2 * np.pi * 6120 * tt)) * e, a, .0050)
    for t in (17.62, 17.71, 17.84, 17.90, 18.06, 18.11, 18.33, 18.52):
        f = np.exp(r.uniform(np.log(1100), np.log(3600))); k = int(.06 * SR)
        addpan(m, fadeout(modal([f, f * 1.8, f * 2.7], [1, .6, .3], [.022, .015, .01], k, r), 5), t, r.uniform(-.8, .8), .035 * r.uniform(.5, 1.2))
    n = int(1.1 * SR); tt = np.arange(n) / SR
    for c in range(2):
        g = r.standard_normal(n) * (r.random(n) < .012)
        add(m[c], shape(g, bp(1800, 6500, 1)) * np.exp(-tt / .5), 17.55, .035)   # sand
    return m


def planks():
    """18.9-20.45: hollow stamping on oak over the moat; then stone under the vault."""
    m = np.zeros((2, N))
    r = rng('v2planks')

    def wstep(own=False):
        n = int(.30 * SR); t = np.arange(n) / SR
        f = r.uniform(.88, 1.14)
        y = modal(np.array([74, 118, 176, 262, 395, 610]) * f, [1.0, 1.1, 1, .7, .45, .25], [.24, .20, .15, .10, .07, .05], n, r, drop=.5)
        y += shape(r.standard_normal(n) * np.exp(-t / .006), bp(220, 2400, 1)) * 1.3
        return fadeout(attack(y, .5), 60) * .22
    bank = [wstep() for _ in range(60)]
    bd = far(bank, 1100)
    k = np.ceil(18.85 / STEP)
    while k * STEP < 20.42:
        addpan(m, bank[r.integers(60)], k * STEP, .07 * (-1) ** int(k), 1.7); k += 1
    sprinkle(m, r, bd, seg((18.7, 4), (19.1, 70), (20.4, 95)), 18.7, 20.6, seg((18.7, .7), (19.2, 1.1), (20.5, 1.0)), gsig=.45)
    sprinkle(m, r, bank, seg((18.9, 5), (19.3, 34), (20.4, 34)), 18.9, 20.42, seg((18.9, .8), (20.4, 1.2)), gsig=.45)
    st = [footstep(r, 1) for _ in range(60)]
    while k * STEP < 21.3:
        addpan(m, st[r.integers(60)], k * STEP, .07 * (-1) ** int(k), 1.0); k += 1
    sprinkle(m, r, far(st, 2200), seg((20.4, 70), (21.0, 60), (21.35, 8)), 20.42, 21.35, seg((20.4, .9), (21.3, .5)), gsig=.45)
    return m


def stair():
    """21.3-24: quick steps on worn stone, breath, cloth against the wall; a few followers below."""
    m = np.zeros((2, N))
    r = rng('v2stair')

    def sstep(w):
        n = int(.14 * SR); t = np.arange(n) / SR
        y = modal([r.uniform(105, 150), r.uniform(230, 340), r.uniform(700, 980)], [.8, .6, .35], [.06, .04, .025], n, r)
        y += shape(r.standard_normal(n) * np.exp(-t / .005), bp(500, 4200, 1)) * 1.1
        d = np.exp(-((t - .055) / .018) ** 2)
        return fadeout(attack(y + shape(r.standard_normal(n) * d, bp(1400, 6000, 1)) * .30, .3), 25) * w
    k = np.ceil(21.36 / STEP)
    i = 0
    while k * STEP < 24.05:
        addpan(m, sstep(.30), k * STEP + r.normal(0, .006), .10 * (-1) ** int(k), r.uniform(.85, 1.1))
        breath(m, r, k * STEP + .03, .27, i % 2 == 0, .050 if i % 2 else .040, .05)
        k += 1; i += 1
    for who, (g, off) in enumerate(((.13, .11), (.09, .23), (.07, .05))):
        t = 21.5 + off
        while t < 23.9:
            addpan(m, shape(sstep(g), lambda f: 1 / (1 + (f / 1500) ** 2)), t, r.uniform(-.5, .5)); t += STEP * r.normal(1.02, .06)
    for t in np.arange(21.5, 23.9, .47):
        n = int(r.uniform(.12, .25) * SR)
        addpan(m, shape(r.standard_normal(n), bp(500, 3000, 1)) * np.hanning(n), t + r.normal(0, .05), r.uniform(-.4, .4), .028)
    for t in (24.32, 24.70, 25.05, 25.33):     # out on the roof, onto the platform
        addpan(m, sstep(.15), t, .05 * r.choice([-1, 1]))
    return m


# ================================================================== air
def wind():
    m = np.zeros((2, N))
    t = np.arange(N) / SR
    for c in range(2):
        q = rng('wind2', c)
        for f0, bw, g in [(150, 1.1, 1.0), (400, .6, .55), (900, .45, .20), (2600, .8, .05)]:
            x = shape(q.standard_normal(N), lambda f: np.exp(-(np.log2(np.maximum(f, 20) / f0) / bw) ** 2))
            gust = np.exp(.5 * slow(N, .5, rng('gust2', f0)) + .28 * slow(N, 1.3, q))
            m[c] += x / np.std(x) * gust * g * .05
    m *= curve([(0, .0), (.3, .9), (2.2, 1.1), (4, .45), (5, .22), (10.2, .15), (10.3, 0), (11, .10), (12, 0), (23.85, 0), (24.15, 1.35), (25, 1.0), (26, .8), (27.5, 1.1), (30, 1.2)])
    n = int(3.4 * SR); u = np.linspace(0, 1, n)   # the dive: air rushing past, slowing into the street
    for c in range(2):
        z = tv_filter(noise(n, rng('dive', c), -2), lambda f, q: np.exp(-(np.log2(np.maximum(f, 20) / np.interp(q / 3.4, [0, .4, 1], [260, 620, 170])) / .8) ** 2), 2048)
        add(m[c], z / z.std() * np.sin(np.pi * u ** .8) ** 2, .5, .055)
    return m


def birds():
    m = np.zeros((2, N))
    r = rng('v2birds')

    def screech(f0, d):
        n = int(d * SR); tt = np.arange(n) / SR
        ph = (tt * r.uniform(22, 32) + .06 * slow(n, 6, r)) % 1
        f = f0 * (1 + .16 * (1 - 2 * ph) + .05 * np.sin(2 * np.pi * tt / d)) * np.linspace(1.04, .94, n)
        y = np.sin(2 * np.pi * np.cumsum(f) / SR) + .22 * np.sin(4 * np.pi * np.cumsum(f) / SR)
        return y * np.sin(np.pi * ph) ** 1.5 * np.sin(np.pi * np.linspace(0, 1, n)) ** .7
    for t, g in [(.45, 1), (1.05, .7), (1.9, .8), (2.7, .5), (24.5, .6), (25.15, .45), (27.6, .7), (28.5, .55)]:
        y = screech(r.uniform(4300, 5900), r.uniform(.3, .7)); n = len(y)
        a0 = r.uniform(-.9, .9); a = (np.linspace(a0, a0 + r.uniform(-.7, .7), n).clip(-1, 1) + 1) * np.pi / 4
        add(m, np.stack([y * np.cos(a), y * np.sin(a)]), t, .040 * g)
    return m


def city_bells():
    """Tocsin over the roofs at dawn; steeples of Paris answering from the raised torch on."""
    m = np.zeros((2, N))
    r = rng('citybells')
    toc = [shape(bell(293.7, 1, r, 3.4, False, 1.0, .5), lambda f: 1 / (1 + (f / 1700) ** 2)) for _ in range(3)]
    for k, t in enumerate(np.arange(.40, 10.0, 1.2)):
        addpan(m, toc[k % 3], t, .42, .24 * np.interp(t, [0, 3, 5, 8, 10], [1, 1, .55, .3, .2]) * (1 if k % 2 == 0 else .82))
    peal = [(185.0, False, 1.45, -.75, .5), (220.0, True, 1.21, .7, .40), (293.7, True, 1.03, -.35, .36), (369.99, False, .92, .5, .24), (246.9, False, 1.32, -.95, .30)]
    for i, (f, maj, per, pp, g) in enumerate(peal):
        b = [shape(bell(f, 1, r, 4.0, maj, .9, .35), lambda q: 1 / (1 + (q / 1900) ** 2)) for _ in range(2)]
        t, k = 26.05 + .17 * i, 0
        while t < 29.0:
            addpan(m, b[k % 2], t, pp, g * .26 * np.interp(t, [26, 26.6, 27.6, 29], [.9, .9, .5, .2]))
            t += per * r.normal(1, .015); k += 1
    return m


LAYERS = dict(t_torch=torch, f_ignite=ignitions, f_cannons=cannons, f_heart=heart, f_bridge=bridge, f_hush=hush, f_planks=planks, f_stair=stair,
              a_street=crowd_street, a_run=crowd_run, a_rush=crowd_rush, a_top=crowd_top, a_steps=steps_layer, a_wind=wind, a_birds=birds, a_bells=city_bells)
