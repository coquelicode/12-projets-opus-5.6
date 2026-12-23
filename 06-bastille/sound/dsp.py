"""Shared DSP toolbox: everything is synthesised with numpy/scipy, 48 kHz."""
import os
for k in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ.setdefault(k, '1')
import numpy as np
from scipy import fft as sfft
from scipy.ndimage import uniform_filter1d
from scipy.signal import fftconvolve

SR = 48000
DUR = 30.0
N = int(SR * DUR)
B = 1.0                        # note times are seconds; tempo maps live in score.py
OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'out', 'sound'))


def rng(*seed):
    return np.random.default_rng([abs(hash(s)) % 2**31 if not isinstance(s, str) else sum(ord(c) * 131**i for i, c in enumerate(s)) % 2**31 for s in seed])


def mtof(m):
    return 440.0 * 2 ** ((np.asarray(m, float) - 69) / 12)


def db(x):
    return 10 ** (x / 20)


def slow(n, fc, r, sr=SR):
    """Smooth random modulation, ~N(0,1), bandwidth ~fc Hz."""
    m = max(4, int(n / sr * fc * 2) + 4)
    p = r.standard_normal(m)
    x = np.linspace(0, m - 1.001, n)
    i = x.astype(np.int64)
    f = x - i
    f = f * f * (3 - 2 * f)
    return (p[i] * (1 - f) + p[i + 1] * f).astype(np.float32) * 1.15


def shape(x, magf):
    """Zero-latency-ish spectral shaping of a (short) signal by a magnitude function of f."""
    n = sfft.next_fast_len(len(x) + 1024)
    X = sfft.rfft(x, n)
    return sfft.irfft(X * magf(sfft.rfftfreq(n, 1 / SR)), n)[:len(x)]


def bp(lo, hi, o=2):
    """Smooth band-pass magnitude (Butterworth-like)."""
    return lambda f: 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * o)) / np.sqrt(1 + (f / hi) ** (2 * o))


def minphase(mag, n=8192, keep=4096):
    """Minimum-phase FIR from a magnitude sampled on rfftfreq(n)."""
    lm = np.log(np.maximum(mag, 1e-5))
    c = sfft.irfft(lm, n)
    c[1:n // 2] *= 2
    c[n // 2 + 1:] = 0
    h = sfft.irfft(np.exp(sfft.rfft(c, n)), n)[:keep]
    h[-512:] *= np.linspace(1, 0, 512)
    return h


def FQ(n=8192):
    return sfft.rfftfreq(n, 1 / SR)


def conv(x, h):
    return fftconvolve(x, h)[:len(x)]


def noise(n, r, tilt=0.0):
    """White (tilt 0) or coloured noise, tilt in dB/oct, unit RMS."""
    x = r.standard_normal(n)
    if tilt:
        x = shape(x, lambda f: (np.maximum(f, 15) / 1000) ** (tilt / 6.02))
        x /= np.std(x) + 1e-9
    return x


def tv_filter(x, magf, win=2048):
    """Time-varying spectral filter: magf(f[:,None], t[None,:]) -> gain."""
    hop = win // 4
    n = len(x)
    w = np.sqrt(np.hanning(win + 1)[:-1])
    p = np.pad(x, (win, 2 * win))
    k = (len(p) - win) // hop
    idx = np.arange(win)[None] + hop * np.arange(k)[:, None]
    S = sfft.rfft(p[idx] * w, axis=1)
    f = sfft.rfftfreq(win, 1 / SR)
    t = (np.arange(k) * hop - win / 2) / SR
    S *= magf(f[None, :], t[:, None])
    y = sfft.irfft(S, axis=1) * w
    out = np.zeros(len(p))
    for j in range(4):                       # vectorised overlap-add (4 interleaved sets)
        s = y[j::4]
        a = s.reshape(-1)
        out[j * hop:j * hop + len(a)] += a
    return out[win:win + n] / 2.0


def add(buf, x, t, g=1.0):
    """Mix mono/stereo x into buf at time t (s)."""
    i = int(round(t * SR))
    if i < 0:
        x = x[..., -i:]
        i = 0
    n = min(x.shape[-1], buf.shape[-1] - i)
    if n > 0:
        buf[..., i:i + n] += x[..., :n] * g


def pan(x, p, itd=True):
    """Equal power pan with inter-aural delay and slight far-ear darkening. p in [-1,1]."""
    a = (np.clip(p, -1, 1) + 1) * np.pi / 4
    L, R = x * np.cos(a), x * np.sin(a)
    if itd:
        d = int(abs(p) * 0.00045 * SR)
        if d:
            if p > 0:
                L = np.concatenate([np.zeros(d), L[:-d]])
                L = 0.65 * L + 0.35 * np.concatenate([[0], L[:-1]])
            else:
                R = np.concatenate([np.zeros(d), R[:-d]])
                R = 0.65 * R + 0.35 * np.concatenate([[0], R[:-1]])
    return np.stack([L, R])


def addpan(buf, x, t, p, g=1.0):
    add(buf, pan(x, p), t, g)


def modal(freqs, amps, decays, n, r=None, drop=0.0):
    """Sum of exponentially decaying partials. drop: initial relative pitch rise that relaxes."""
    t = np.arange(n) / SR
    f = np.asarray(freqs)[:, None]
    ph = 2 * np.pi * f * (t + drop * 0.02 * (1 - np.exp(-t / 0.02)))[None]
    p0 = 0 if r is None else r.uniform(0, 2 * np.pi, len(f))[:, None] * 0.25
    s = np.sin(ph + p0) * np.exp(-t[None] * 6.9 / np.asarray(decays)[:, None])
    return (np.asarray(amps)[:, None] * s).sum(0)


def attack(x, ms):
    n = max(2, int(ms * SR / 1000))
    x[:n] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, n))
    return x


def fadeout(x, ms):
    n = min(len(x), int(ms * SR / 1000))
    x[..., -n:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, n))
    return x


# ---------------------------------------------------------------- wavetables
TS = 4096


def table(amps, phases=None):
    """Single cycle from harmonic amplitudes, band-limited by construction."""
    X = np.zeros(TS // 2 + 1, complex)
    k = len(amps)
    ph = -np.pi / 2 if phases is None else phases
    X[1:k + 1] = np.asarray(amps) * np.exp(1j * ph)
    w = sfft.irfft(X, TS) * TS / 2
    return np.append(w, w[0]).astype(np.float32)


def osc(phase, tab):
    p = (phase % 1.0) * TS
    i = p.astype(np.int32)
    f = (p - i).astype(np.float32)
    a = tab[i]
    return a + f * (tab[np.minimum(i + 1, TS)] - a)


# ---------------------------------------------------------------- impulse responses
def ir_tail(rt_lo, rt_mid, rt_hi, length, r, build=0.02):
    """Decorrelated stereo diffuse tail with frequency dependent decay."""
    n = int(length * SR)
    o = []
    for c in range(2):
        x = noise(n, r)
        def m(f, t):
            lf = np.log2(np.maximum(f, 30) / 1000)
            rt = np.where(lf < 0, rt_mid + (rt_lo - rt_mid) * np.minimum(1, -lf / 4), rt_mid + (rt_hi - rt_mid) * np.minimum(1, lf / 3.5))
            return np.exp(-np.maximum(t, 0) * 6.9 / rt) * (1 - np.exp(-np.maximum(t, 0) / build))
        o.append(tv_filter(x, m, 1024))
    o = np.stack(o)
    return fadeout(o, 200)


def ir_hall():
    r = rng('hall')
    h = ir_tail(3.1, 2.6, 1.0, 3.6, r, .035) * 1.0
    pre = int(.024 * SR)
    h = np.pad(h, ((0, 0), (pre, 0)))
    for i in range(26):                       # early reflections, lateral
        t = .012 + .075 * r.random() ** 1.3
        g = 5.5 * (1 - t * 7) * r.uniform(.4, 1) * r.choice([-1, 1])
        addpan(h, shape(np.eye(1, 200, 20)[0], lambda f: 1 / (1 + (f / 5500) ** 2)), t, r.uniform(-1, 1), g)
    h = np.stack([shape(c, bp(60, 9000, 1)) for c in h])
    return h / np.sqrt((h ** 2).sum() / 2)


def ir_city():
    """Outdoor street/courtyard: discrete darkened facades slaps + thin diffuse tail."""
    r = rng('city')
    h = ir_tail(2.0, 1.3, .5, 2.6, r, .12) * .32
    for t, p, g, fc in [(.031, -.4, .5, 5000), (.058, .6, .5, 4200), (.093, -.8, .9, 3600), (.151, .75, .85, 3000), (.214, -.5, .55, 2500),
                        (.318, .85, .7, 2100), (.437, -.9, .5, 1700), (.61, .4, .4, 1300), (.86, -.3, .28, 1000)]:
        m = int((.004 + t * .05) * SR)
        x = np.zeros(m + 400)
        x[:m] = r.standard_normal(m) * np.hanning(m)
        x /= np.sqrt((x ** 2).sum())
        addpan(h, shape(x, lambda f: 1 / (1 + (f / fc) ** 2) / (1 + (90 / np.maximum(f, 1)) ** 2)), t, p, 9 * g)
    h = np.stack([shape(c, bp(45, 8000, 1)) for c in h])
    return h / np.sqrt((h ** 2).sum() / 2)


def ir_vault():
    """Stone gate passage: dense short reverb with comb coloration."""
    r = rng('vault')
    h = ir_tail(1.5, 1.1, .45, 1.6, r, .004)
    for i in range(30):
        t = .004 + .05 * r.random()
        addpan(h, np.eye(1, 60, 0)[0], t, r.uniform(-1, 1), 7 * r.choice([-1, 1]) * (1 - t * 14))
    h = np.stack([shape(c, bp(40, 7000, 1)) for c in h])
    return h / np.sqrt((h ** 2).sum() / 2)


def ir_stair():
    """Narrow stone spiral: 2-3 m between walls -> tight flutter echoes, short bright-less tail."""
    r = rng('stair')
    h = ir_tail(1.1, .95, .35, 1.4, r, .003) * .8
    for k in range(1, 26):                    # flutter between newel and wall, climbing in density
        for d, p in ((.0083, -.7), (.0127, .6), (.0171, .1)):
            t = d * k * r.normal(1, .01)
            if t < .25:
                addpan(h, shape(np.eye(1, 90, 4)[0], lambda f: 1 / (1 + (f / (5200 / k ** .5)) ** 2)), t, p * (-1) ** k, 6.5 * .80 ** k * r.choice([-1, 1]))
    h = np.stack([shape(c, bp(90, 6500, 1)) for c in h])
    return h / np.sqrt((h ** 2).sum() / 2)


def reverb(x, h):
    return np.stack([fftconvolve(x[c], h[c])[:x.shape[1]] for c in range(2)])


def curve(pts, n=N):
    """Automation from [(t, value)] with linear interpolation."""
    a = np.asarray(pts, float)
    return np.interp(np.arange(n) / SR, a[:, 0], a[:, 1])


def curve_db(pts, n=N):
    return db(curve(pts, n))
