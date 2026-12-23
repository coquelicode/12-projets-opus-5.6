"""Mix: balance, spaces, ducking, glue, true-peak limiter. All dynamics are gain curves shared by the stems, so
music + fx + ambience == mix (sample accurate, before 24-bit dither)."""
import os, sys, wave
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.ndimage import uniform_filter1d, minimum_filter1d
from dsp import *
import fx

CEIL, TARGET = -1.3, -14.0
CAN, S, RUSH0 = fx.CAN, fx.SLAM, fx.EV['rush']

# fader dB, then reverb sends dB: hall (music), city (street, court), vault (gate passage), stair
CH = {
    'm_cb': (-15.0, -14, None, None, None),
    'm_vc': (-13.5, -10, None, None, None),
    'm_vla': (-13.0, -9, None, None, None),
    'm_vln1': (-16.0, -8, None, None, None),
    'm_vln2': (-14.0, -8, None, None, None),
    'm_sus': (-15.0, -4, None, None, None),
    'm_brass': (-15.0, -8, None, None, None),
    'm_choir_w': (-5.5, -5, None, None, None),
    'm_choir_m': (-5.0, -5, None, None, None),
    'm_perc_field': (-6.0, -18, -13, -6, None),
    'm_perc_orch': (-8.0, -12, None, -9, None),
    'm_bells': (-14.0, -6, None, None, None),
    'f_ignite': (-3.0, None, -14, None, None),
    'f_cannons': (0.0, None, -9, None, None),
    'f_heart': (3.0, None, None, None, None),
    'f_bridge': (2.0, None, -9, None, None),
    'f_hush': (0.0, None, None, None, None),
    'f_planks': (-5.0, None, -14, -5, None),
    'f_stair': (5.0, None, None, None, -6),
    'a_street': (-8.0, None, -7, None, None),
    'a_run': (-14.0, None, -8, None, None),
    'a_rush': (-13.0, None, -9, -5, -5),
    'a_top': (-13.0, None, -5, None, None),
    'a_steps': (-7.0, None, -12, None, None),
    'a_wind': (-7.0, None, None, None, None),
    'a_birds': (-7.0, -12, None, None, None),
    'a_bells': (-10.0, None, -5, None, None),
    't_torch': (-.5, None, -22, -9, -8),
}
# which space the camera is in: send gates (seconds, linear)
ROOM = {
    'hall': [(0, 1), (30, 1)],
    'city': [(0, 1), (20.40, 1), (20.65, .25), (21.3, 0), (23.9, 0), (24.2, 1), (30, 1)],
    'vault': [(0, 0), (20.25, 0), (20.55, 1), (21.25, 1), (21.45, 0), (30, 0)],
    'stair': [(0, 0), (21.2, 0), (21.45, 1), (23.9, 1), (24.1, 0), (30, 0)],
}
# dust and stone: 17.5-18.5 is silence for everything except torch and f_hush. The slam's tail is choked.
VOID = [(0, 0), (S - .075, 0), (S - .035, -16), (S - .004, -22), (S - .0005, 0), (17.49, 0), (17.56, -2), (17.66, -9), (17.76, -24), (17.86, -46), (17.95, -80), (30, -80)]


def lowpass_sweep(x, pts):
    a = np.array(pts, float)
    return np.stack([tv_filter(c, lambda f, t: 1 / np.sqrt(1 + (f / np.exp(np.interp(t, a[:, 0], np.log(a[:, 1])))) ** 6)) for c in x])


def sat(x, d):
    """Gentle tape-like saturation, 2x oversampled."""
    from scipy.signal import resample_poly
    y = resample_poly(x, 2, 1, axis=1)
    y = np.tanh(y * d + .06) - np.tanh(.06)
    return resample_poly(y, 1, 2, axis=1) / d


def duck(t, depth, hold, rel):
    """Sidechain gain (dB, <=0) triggered at time t; 6 ms look-ahead."""
    return curve([(0, 0), (t - .012, 0), (t - .002, -depth), (t + hold, -depth), (t + hold + rel * .4, -depth * .45), (t + hold + rel, 0), (99, 0)])


def truepeak(x):
    """4x oversampled peak envelope per sample, both channels."""
    from scipy.signal import resample_poly
    p = np.zeros(x.shape[1])
    for c in x:
        u = np.abs(resample_poly(c, 4, 1)).reshape(-1, 4).max(1)
        p = np.maximum(p, np.maximum(u, np.r_[u[1:], 0]))
    return p


def rel_env(r, db_per_s):
    """max-hold with linear-in-dB release (vectorised)."""
    k = db_per_s / SR * np.arange(len(r))
    return np.maximum.accumulate(r + k) - k


def write24(path, x):
    d = np.random.default_rng(1).random((2,) + x.shape)
    y = np.clip(np.round(x * (2 ** 23 - 1) + d[0] - d[1]), -2 ** 23, 2 ** 23 - 1).astype('<i4')
    b = y.T.reshape(-1).view(np.uint8).reshape(-1, 4)[:, :3].tobytes()
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(3); w.setframerate(SR); w.writeframes(b)


def loud(x):
    """BS.1770 integrated loudness + 400 ms momentary curve."""
    from scipy.signal import lfilter
    y = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x, axis=1)
    y = lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], y, axis=1)
    p = np.cumsum(np.r_[0, (y ** 2).sum(0)])
    h = SR // 10
    i = np.arange(0, x.shape[1] - 4 * h + 1, h)
    z = (p[i + 4 * h] - p[i]) / (4 * h)
    l = -.691 + 10 * np.log10(z + 1e-12)
    g = z[l > -70]
    g = z[l > max(-70, -.691 + 10 * np.log10(g.mean()) - 10)]
    return -.691 + 10 * np.log10(g.mean()), l


def main():
    L = {k: np.load(os.path.join(OUT, 'layers', k + '.npy')).astype(float) * db(g[0]) for k, g in CH.items()}
    irs = dict(hall=ir_hall(), city=ir_city(), vault=ir_vault(), stair=ir_stair())
    # ---- perspective: under the vault and in the stair the outside orchestra recedes, then returns with the light
    music_lp = [(0, 19000), (20.38, 19000), (20.62, 2600), (21.2, 1100), (21.38, 1500), (22.4, 4200), (23.6, 11000), (24.0, 19000), (30, 19000)]
    void = curve_db(VOID)
    ride = curve_db([(0, -3.5), (4, -3), (7, -3), (9, -1.5), (10.15, 0), (10.198, 2), (11.6, 1.5), (11.76, 0), (11.90, -17), (11.985, -17), (11.999, -.5), (12.6, -1.5), (14.0, -1), (14.95, 0), (15.0, 1.5), (15.42, 0), (15.52, -5), (16.9, -3.5), (17.2, -4), (S - .001, -4), (S, 6), (18, 6), (18.2, 0), (18.94, -.5), (20.2, -1.5),
                     (21.35, -.5), (21.7, -5.5), (23.9, -1), (24.0, -2.5), (25.95, -.5), (26.0, 0), (27.0, -1), (28, -2.5), (30, -4)])   # the fall holds back so that the slam can strike

    old = (np.arange(N) < int(18.2 * SR)).astype(float)   # what sounded before the silence never comes back after it

    def bus(pre, skip=()):
        ks = [k for k in CH if k.startswith(pre) and k not in skip]
        if pre == 't_':
            return room(ks, 1.0)
        return room(ks, old) * void + room(ks, 1 - old)

    def room(ks, mask):
        out = sum(L[k] for k in ks) * mask
        for i, name in enumerate(('hall', 'city', 'vault', 'stair')):
            sn = [L[k] * mask * db(CH[k][i + 1]) for k in ks if CH[k][i + 1] is not None]
            if sn:
                out = out + reverb(sum(sn) * curve(ROOM[name]), irs[name])
        return out

    with ThreadPoolExecutor(4) as ex:
        fs = [ex.submit(bus, 'm_'), ex.submit(bus, 'f_', ('f_hush', 'f_heart')), ex.submit(bus, 'a_'), ex.submit(bus, 't_')]
        music, fxb, amb, tor = [f.result() for f in fs]
    music = lowpass_sweep(music, music_lp)

    # ---- side-chain: powder, iron and oak push the rest away; the crowd yields to the hymn, the hymn to the quote
    dk = sum(duck(c, g, .12, r) for c, g, r in zip(CAN, (30, 14, 14, 14), (.6, .4, .4, .4)))
    dk = dk + duck(fx.EV['chainL'], 24, .30, .35) + duck(fx.EV['chainR'], 10, .06, .40)
    dk = dk + curve([(0, 0), (23.80, 0), (23.90, -6), (23.985, -6), (24.0, 0), (30, 0)]) + curve([(0, 0), (25.86, 0), (25.93, -8), (25.985, -16), (25.996, -16), (25.999, 0), (30, 0)])
    dk = dk + curve([(0, 0), (23.9, 0), (24.0, -1.5), (25.4, -1), (25.9, 0), (26.0, 1.6), (26.35, 1.5), (26.9, .2), (27.6, -2), (30, -2.5)])
    da = sum(duck(c, 8, .10, .35) for c in CAN) + duck(fx.EV['chainL'], 12, .12, .5) + duck(fx.EV['chainR'], 10, .10, .5)
    da = da + curve([(0, 0), (24, 0), (24.6, -1), (25.5, -3), (26.0, -4), (30, -4)])
    dt = sum(duck(c, 10, .05, .22) for c in CAN) + duck(S, 12, .05, .30)
    music, amb, fxb, tor = music * db(dk) * ride, amb * db(da) * ride, fxb * ride, tor * db(dt)
    fxb = fxb + L['f_hush'] + L['f_heart']

    # ---- bus tone + saturation
    from scipy.signal import butter, sosfilt   # causal low-cuts: no pre-echo before the transients
    cut = lambda x, fc, o: sosfilt(butter(o, fc, 'high', fs=SR, output='sos'), x, axis=-1)
    air = lambda f: db(3.0 / (1 + (4200 / np.maximum(f, 1)) ** 2) - 1.5 * np.exp(-(np.log2(np.maximum(f, 20) / 330) / .9) ** 2))
    music = cut(np.stack([shape(c, air) for c in sat(music, .9)]), 27, 3)
    fxb, amb, tor = cut(sat(fxb, .22), 28, 3), cut(amb, 55, 2), cut(tor, 45, 2)
    end = curve([(0, 0), (.03, 1), (29.2, 1), (29.35, .82), (29.6, .40), (29.8, .12), (29.95, .008), (29.995, 0), (30, 0)])
    stems = dict(music=music, fx=fxb, ambience=amb, torch=tor)
    for k, s in stems.items():
        mid, sd = (s[0] + s[1]) / 2, cut((s[0] - s[1]) / 2, 95, 2)   # mono below ~95 Hz
        stems[k] = np.stack([mid + sd, mid - sd]) * end
    mix = sum(stems.values())
    # ---- glue: slow 2:1 on K-ish weighted RMS (low end excluded from detection)
    det = np.stack([shape(c, lambda f: 1 / np.sqrt(1 + (120 / np.maximum(f, 1)) ** 4)) for c in mix])
    rms = np.sqrt(uniform_filter1d((det ** 2).mean(0), int(.06 * SR)) + 1e-12)
    over = np.maximum(0, 20 * np.log10(rms) + 15) * .40
    glue = db(-uniform_filter1d(rel_env(over, 26), int(.03 * SR)) * curve([(0, 1), (17.25, 1), (17.295, 0), (17.7, 0), (18.6, 0), (18.8, 1), (30, 1)]))   # never pumps the silence
    # ---- drive into limiter until -14 LUFS
    pre_gain = 0.0
    base = mix * glue
    for _ in range(7):
        x = base * db(pre_gain)
        need = np.maximum(0, 20 * np.log10(truepeak(x) + 1e-9) - CEIL)
        r = rel_env(need, 60)                  # fast part
        r = np.maximum(r, .5 * rel_env(need, 24))
        w = int(.004 * SR)
        r = -minimum_filter1d(-r, 2 * w + 1)   # look-ahead hold
        r = uniform_filter1d(uniform_filter1d(r, w), w)
        g = db(pre_gain - r) * glue
        lu, _ = loud(mix * g)
        pre_gain += (TARGET - lu) * 1.1
        if abs(TARGET - lu) < .03:
            break
    print(f'LUFS {lu:.2f}  drive {pre_gain:+.1f} dB  max limiting {r.max():.1f} dB  glue max {-20*np.log10(glue.min()):.1f} dB  true peak {20*np.log10(truepeak(mix*g).max()):.2f} dBTP')
    here = os.path.dirname(os.path.abspath(__file__))
    write24(os.path.join(here, 'mix.wav'), mix * g)
    np.save(os.path.join(OUT, 'limiter.npy'), r[::480])
    for k, s in stems.items():
        write24(os.path.join(here, f'stem_{k}.wav'), s * g)
    for k in stems:
        print(f'  {k:9s} {loud(stems[k] * g)[0]:.1f} LUFS', end='')
    print()
