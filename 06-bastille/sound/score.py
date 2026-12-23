"""The score, v2: one continuous shot. Notes are written in beats, each section has its tempo map -> seconds.
D minor -> D major. Themes of v1 (CHARGE, HYMN). All original."""
from instruments import *

NM = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def p(s):
    a = NM[s[0]] + (1 if '#' in s else 0) - (1 if 'b' in s[1:] else 0)
    return 12 * (int(s[-1]) + 1) + a


def line(s, v=.6, art='leg'):
    """'beat:dur:note[:vel[:art]] ...' -> notes"""
    o = []
    for q in s.split():
        a = q.split(':')
        vv = [float(z) for z in a[3].split(',')] if len(a) > 3 and a[3] else v
        o.append((float(a[0]), float(a[1]), p(a[2]), vv, a[4] if len(a) > 4 else art))
    return o


def pulse(b0, b1, step, notes, v0, v1, art='spic', acc=1.35, group=4, gate=.8):
    o, i, b = [], 0, b0
    while b < b1 - 1e-6:
        v = v0 + (v1 - v0) * (b - b0) / max(1e-6, b1 - b0)
        o.append((b, step * gate, p(notes[i % len(notes)]), min(1, v * (acc if i % group == 0 else .82)), art))
        i += 1
        b += step
    return o


# ---------------------------------------------------------------- tempo maps: beat -> seconds
def ramp(t0, bpm0, bpm1, dur):
    """Linear accelerando in time: beats(tau) = (bpm0 tau + k tau^2 / 2) / 60"""
    k = (bpm1 - bpm0) / dur
    return lambda b: t0 + (-bpm0 + np.sqrt(bpm0 ** 2 + 120 * k * np.asarray(b, float))) / k


def steady(t0, beat):
    return lambda b: t0 + np.asarray(b, float) * beat


MARCH = ramp(5.0, 82, 125.7, 5.2)             # beats 0..9, beat 9 = first cannon, 10.2 s
RUN = ramp(12.0, 130, 150, 3.0)               # beats 0..7, beat 7 = first chain, 15.0 s (beat 8 = second, 15.4)
RUSH = steady(18.95, .375)                    # 160 BPM, beat 4 = gate vault, 20.45 s
CLIMB = steady(21.35, 2.65 / 7)               # 7 steps, step 7 = the top, 24.0 s
HYM = steady(24.0, .5)                        # beat 4 = raised torch 26.0, beat 8 = last bell 28.0


def at(tm, notes):
    return [(float(tm(q[0])), float(tm(q[0] + q[1]) - tm(q[0])), *q[2:]) for q in notes]


CELL = {
    'Dm': (['D3', 'A3', 'D3', 'F3'], ['A3', 'D4', 'A3', 'F4'], ['D4', 'A4', 'F4', 'A4'], ['D5', 'A4', 'F5', 'A4']),
    'Bb': (['Bb2', 'F3', 'Bb2', 'D3'], ['Bb3', 'D4', 'Bb3', 'F4'], ['D4', 'Bb4', 'F4', 'Bb4'], ['D5', 'Bb4', 'F5', 'Bb4']),
    'Gm': (['G2', 'D3', 'G2', 'Bb2'], ['Bb3', 'D4', 'G3', 'D4'], ['D4', 'G4', 'Bb4', 'G4'], ['D5', 'G4', 'Bb5', 'G5']),
    'C': (['C3', 'G3', 'C3', 'E3'], ['G3', 'C4', 'G3', 'E4'], ['E4', 'G4', 'C5', 'G4'], ['E5', 'C5', 'G5', 'C5']),
    'A': (['A2', 'E3', 'A2', 'C#3'], ['A3', 'C#4', 'A3', 'E4'], ['E4', 'A4', 'C#5', 'A4'], ['E5', 'C#5', 'G5', 'A5']),
}
ROOT = {'Dm': 'D2', 'Bb': 'Bb1', 'Gm': 'G1', 'C': 'C2', 'A': 'A1'}
V = {'Dm': ('D2', ['D3', 'A3', 'D4'], ['F4', 'A4']), 'Bb': ('Bb1', ['Bb2', 'F3', 'D4'], ['F4', 'Bb4']), 'Gm': ('G1', ['G2', 'D3', 'Bb3'], ['G4', 'Bb4']),
     'A': ('A1', ['A2', 'E3', 'C#4'], ['G4', 'A4']), 'C': ('C2', ['C3', 'G3', 'E4'], ['G4', 'C5'])}


def ost(b, chord, k, v0, v1=None, art='spic'):
    return pulse(b, b + 1, .25, CELL[chord][k], v0, v1 or v0, art)


CH_MARCH = ['Dm', 'Dm', 'Dm', 'Dm', 'Bb', 'C', 'Dm', 'Bb', 'A']
CH_RUN = ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Gm', 'A']
CH_RUSH = ['Dm', 'Bb', 'C', 'A']
MEL_RUN = '0:.9:D5:.95,.8 1:.5:D5:.8 1.5:.5:E5:.85 2:.75:F5:.95 2.75:.25:D5:.8 3:.5:G5:.95 3.5:.5:E5:.85 4:.95:A5:1,.95 5:.5:Bb5:1 5.5:.5:G5:.9 6:.92:A5:1'
MEL_RUSH = '0:.75:D5:1 .75:.25:E5:.85 1:1:F5:1,.95 2:.5:G5:.95 2.5:.5:E5:.9 3:.95:A5:1,.95'
HYMN = '0:.75:D5:.62 .75:.25:E5:.62 1:1:F#5:.70,.76 2:.75:B5:.84 2.75:.25:A5:.82 3:.5:A5:.88 3.5:.5:C#6:.95 4:2:D6:1,.80,.50 6:2:B5:.42,.36 8:3.6:A5:.32,.24,.02'
# the climbing scale, one step per third of a turn: A Bb C D E F# G | A
STEPS = ['A', 'Bb', 'C', 'D', 'E', 'F#', 'G']


def oct_(s, n):
    return [(q[0], q[1], q[2] + 12 * n, *q[3:]) for q in s]


def soft(s, k):
    return [(a, b, m, list(np.atleast_1d(v) * k), *r) for a, b, m, v, *r in s]


def climb(names, octaves, v0, v1, start=0, end=7.0):
    o = []
    for i in range(start, 7):
        k = i / 6
        v = v0 + (v1 - v0) * k
        o.append((i, 1.0, p(names[i] + str(octaves[i])), [v * .85, v], 'leg'))
    return o


BASS_STEP = ['A2', 'Bb2', 'C3', 'D3', 'E3', 'F#3', 'G3']
MIDA = ['D3', 'D3', 'F3', 'F3', 'A3', 'A3', 'C#4']
MIDB = ['F3', 'F3', 'A3', 'Bb3', 'C#4', 'D4', 'E4']


def strings_low(which='low'):
    m = np.zeros((2, N))
    ID = steady(0, 1)
    cb = line('.05:2.4:D2:.10,.36,.40 2.45:2.6:D2:.40,.34,.24')
    cb1 = line('.05:4.9:D1:.08,.30,.36,.20')
    vc = [line('.1:2.2:D2:.10,.32,.36 2.3:2.7:D2:.36,.32,.22'), line('.4:1.4:A2:.08,.30 1.8:1.1:Bb2:.34 2.9:2.0:A2:.34,.26,.10')]
    # the opening line sinks with the camera: A - G - F - E - D
    va = [line('.7:1.1:A3:.05,.38 1.8:.55:G3:.36 2.35:.55:F3:.36 2.9:.6:E3:.32 3.5:1.4:D3:.32,.22,.04')] * 2
    vc.append(line('.7:1.1:A3:.05,.36 1.8:.55:G3:.34 2.35:.55:F3:.34 2.9:.6:E3:.30 3.5:1.4:D3:.30,.20,.04'))
    b1, c1, v1 = [], [], []
    for b, ch in enumerate(CH_MARCH):
        k = b / 8
        if b >= 1:
            b1 += [(b, .5, p(ROOT[ch]), .24 + .48 * k, 'marc'), (b + .5, .4, p(ROOT[ch]), .14 + .46 * k, 'marc')]
        c1 += ost(b, ch, 0, .18 + .58 * k) if b >= 3 else pulse(b, b + 1, .5, ['D3', 'D3'], .20 + .03 * b, .22 + .03 * b) if b >= 1 else []
        if b >= 4:
            v1 += ost(b, ch, 1, .10 + .62 * k)
    B1, C1, V1 = at(MARCH, b1), at(MARCH, c1), at(MARCH, v1)
    b1, c1, v1 = [], [], []
    for b, ch in enumerate(CH_RUN):
        b1 += [(b, .45, p(ROOT[ch]), .95, 'marc'), (b + .5, .4, p(ROOT[ch]), .72, 'marc')]
        c1 += ost(b, ch, 0, .74, .82); v1 += ost(b, ch, 1, .72, .82)
    B1 += at(RUN, b1); C1 += at(RUN, c1); V1 += at(RUN, v1)
    # the fall: basses crawl down in tremolo while everything above climbs
    low = ['A2', 'Ab2', 'G2', 'F#2', 'F2', 'E2', 'Eb2', 'D2']
    for i, nn in enumerate(low):
        t = 15.5 + i * .213
        v = [.22 + .09 * i, .28 + .10 * i]
        C1.append((t, .213, p(nn), v, 'trem')); B1.append((t, .213, p(nn) - 12, v, 'trem')); V1.append((t, .213, p('A3') + i, v, 'trem'))
    b1, c1, v1 = [], [], []
    for b, ch in enumerate(CH_RUSH):
        b1 += [(b, .45, p(ROOT[ch]), 1.0, 'marc'), (b + .5, .22, p(ROOT[ch]), .75, 'marc'), (b + .75, .22, p(ROOT[ch]), .8, 'marc')]
        c1 += ost(b, ch, 0, .92); v1 += ost(b, ch, 1, .88)
    for b, ch, g in ((4, 'Dm', .9), (5, 'Gm', .7), (6, 'A', .5)):   # under the vault, dying away
        b1.append((b, .45, p(ROOT[ch]), g, 'marc')); c1 += ost(b, ch, 0, g * .8)[:4 if b < 6 else 2]; v1 += ost(b, ch, 1, g * .7)[:4 if b < 6 else 2]
    B1 += at(RUSH, b1); C1 += at(RUSH, c1); V1 += at(RUSH, v1)
    # the stair: each step adds light
    bs = [(i, 1.0, p(BASS_STEP[i]), [.16 + .055 * i, .19 + .06 * i], 'leg') for i in range(7)]
    B1 += at(CLIMB, [(a, b, c - 12, *r) for a, b, c, *r in bs])
    CA = at(CLIMB, bs); CB = at(CLIMB, [(i, 1.0, p(MIDA[i]), [.14 + .055 * i, .17 + .06 * i], 'leg') for i in range(7)])
    VA = at(CLIMB, climb(STEPS, [3, 3, 4, 4, 4, 4, 4], .24, .66)); VB = at(CLIMB, [(i, 1.0, p(MIDB[i]), [.14 + .06 * i, .17 + .065 * i], 'leg') for i in range(7)])
    # hymn
    B2 = at(HYM, line('0:1:D2:.62 1:1:B1:.62 2:1:G1:.74 3:1:A1:.86,.95 4:2:D2:1,.85,.6 6:2:G1:.42,.36 8:3.7:D2:.40,.32,.03'))
    c2 = [line('0:.5:D3:.55 .5:.5:F#3:.58 1:.5:F#3:.6 1.5:.5:D3:.62 2:.5:D3:.7 2.5:.5:G3:.76 3:.5:D3:.82 3.5:.5:C#3:.9 4:2:D3:1,.8,.5 6:2:D3:.40,.34 8:3.7:A2:.36,.28,.02'),
          line('0:1:A2:.55 1:1:B2:.6 2:1:B2:.72 3:1:E3:.82,.92 4:2:F#3:.98,.78,.5 6:2:B2:.40,.34 8:3.7:D3:.36,.28,.02')]
    v2 = [line('0:1:F#4:.52 1:1:D4:.58 2:1:G4:.7 3:.5:D4:.8 3.5:.5:E4:.9 4:2:F#4:.95,.75,.45 6:2:G4:.36,.30 8:3.7:F#4:.32,.24,.02'),
          line('0:1:A3:.52 1:1:B3:.58 2:1:D4:.7 3:1:A3:.8,.9 4:2:A3:.95,.75,.45 6:2:B3:.36,.30 8:3.7:A3:.32,.24,.02')]
    if which == 'low':
        section(m, 'cb', [B1 + cb + B2, cb1 + B1 + B2], 7, .45, .2, 'cb', 1.15, 3)
    if which == 'vc':
        section(m, 'vc', [vc[0] + C1 + CA + at(HYM, c2[0]), vc[1] + C1 + CB + at(HYM, c2[1]), vc[2] + C1 + CA + at(HYM, c2[0])], 12, .38, .28, 'vc', 1.0)
    if which == 'vla':
        section(m, 'vla', [va[0] + V1 + VA + at(HYM, v2[0]), va[1] + V1 + VB + at(HYM, v2[1])], 12, .08, .30, 'vla', .85)
    return m


def strings_high(which='v1'):
    m = np.zeros((2, N))
    a, b2 = [], []
    pale = line('1.6:3.0:A5:.02,.10,.03'), line('1.6:3.0:D5:.02,.10,.03')
    for b, ch in enumerate(CH_MARCH):
        if b >= 6:
            b2 += ost(b, ch, 2, .30 + .15 * (b - 6))
    a += line('7:1:Bb5:.08,.40 8:.97:A5:.45,.85', art='trem')
    A_, B_ = at(MARCH, a), at(MARCH, b2)
    b2 = []
    for b, ch in enumerate(CH_RUN):
        b2 += ost(b, ch, 2 if b < 4 else 3, .75, .85)
    B_ += at(RUN, b2)
    mel = at(RUN, line(MEL_RUN))
    # the fall: tremolo clusters climbing in contrary motion
    for i in range(12):
        t = 15.62 + i * .1325
        v = [.16 + .066 * i, .20 + .070 * i]
        A_.append((t, .1325, p('E5') + i, v, 'trem')); B_.append((t, .1325, p('Bb4') + i, v, 'trem'))
    b2 = []
    for b, ch in enumerate(CH_RUSH):
        b2 += ost(b, ch, 3, .92)
    b2 += ost(4, 'Dm', 3, .7) + ost(5, 'Gm', 2, .5)
    B_ += at(RUSH, b2)
    rus = at(RUSH, line(MEL_RUSH) + line('4:.9:D5:.85,.5'))
    C1 = at(CLIMB, climb(STEPS, [0, 0, 0, 5, 5, 5, 5], .22, .66, 3)); C2 = at(CLIMB, climb(STEPS, [0, 4, 5, 5, 5, 5, 5], .16, .60, 2))
    C1b = at(CLIMB, [(i, 1.0, p(nn), [.16 + .08 * (i - 4)] * 2, 'leg') for i, nn in ((4, 'A5'), (5, 'A5'), (6, 'A5'))])
    H = at(HYM, line(HYMN))
    b7 = [line('0:1:A4:.55 1:1:D5:.6 2:1:D5:.72 3:.5:E5:.82 3.5:.5:G5:.9 4:2:A5:.98,.78,.45 6:2:G5:.36,.30 8:3.7:F#5:.32,.24,.02'),
          line('0:1:F#4:.55 1:1:B4:.6 2:1:G4:.72 3:1:A4:.82,.9 4:2:F#5:.98,.78,.45 6:2:D5:.36,.30 8:3.7:D5:.32,.24,.02')]
    if which == 'v1':
        section(m, 'vln', [pale[0] + A_ + oct_(mel, 0) + rus + C1 + H, A_ + oct_(mel, -1) + oct_(rus, -1) + C1b + oct_(H, -1)], 18, -.55, .32, 'vln1', 1.0)
    if which == 'v2':
        section(m, 'vln', [pale[1] + B_ + C2 + at(HYM, b7[0]), B_ + C2 + at(HYM, b7[1])], 16, -.22, .34, 'vln2', .9)
    if which == 'sus':                         # 10.9-12: suspended breath, sul tasto, almost nothing
        tasto = dict(SPECS['vln'], fc=(900, 3200), vdep=(8, 20), att=.4, rel=.05, noise=.12)
        section(m, tasto, [line('10.9:1.06:E6:.02,.10,.14'), line('11.0:.96:F6:.02,.08,.13'), line('10.9:1.06:A5:.02,.10,.14')], 15, 0, .8, 'sus', .8)
        section(m, 'cb', [line('10.8:1.17:D2:.03,.14,.24', art='trem'), line('10.8:1.17:D1:.03,.14,.24')], 5, .1, .2, 'sus2', .8, 2)
    return m


def brass():
    m = np.zeros((2, N))
    hn, hn2, tp, tb, tu = [], [], [[], []], [[], [], []], []
    # far horns under the opening line: three players in unison, only a colour
    far_ = line('1.8:.55:G3:.10,.20 2.35:.55:F3:.20 2.9:.6:E3:.18 3.5:1.3:D3:.18,.12,.02')
    # march: low swell from the eighth beat on
    q = dict(tb0='6:1:D3:.10,.25 7:1:Bb2:.25,.42 8:.97:A2:.45,.85', tb1='6:1:A3:.10,.25 7:1:F3:.25,.42 8:.97:E3:.45,.85', tb2='6:1:F3:.10,.25 7:1:D3:.25,.42 8:.97:C#4:.45,.85')
    for i in range(3):
        tb[i] += at(MARCH, line(q[f'tb{i}']))
    hn += at(MARCH, line('6:.75:D4:.35,.42 6.75:.25:E4:.42 7:1:F4:.48,.6 8:.97:E4:.65,.9')); hn2 += at(MARCH, line('7:1:D4:.4,.55 8:.97:A3:.6,.85'))

    def stab(tm, b, d, ch, v, low=True, hi=True):
        t, o, h = V[ch]
        if low:
            tu.extend(at(tm, [(b, d, p(t), v, 'marc')]))
            for i in range(3):
                tb[i].extend(at(tm, [(b, d, p(o[i]), v, 'marc')]))
        if hi:
            hn.extend(at(tm, [(b, d, p(h[0]), v, 'marc')])); hn2.extend(at(tm, [(b, d, p(h[1]), v, 'marc')]))
    # run: theme in the horns, trombones punctuate leaving holes for the crowd
    for b, d, ch, v in [(0, .9, 'Dm', 1), (2, .5, 'Bb', .85), (3, .5, 'C', .85), (4, .7, 'Dm', .92), (5, .45, 'Gm', .88), (6, .3, 'A', .95), (6.5, .4, 'A', 1)]:
        stab(RUN, b, d, ch, v, True, False)
    M = at(RUN, line(MEL_RUN))
    hn += oct_(M, -1); hn2 += oct_(M, -1); tp[0] += [q for q in M if q[0] > RUN(3.9)]; tp[1] += oct_([q for q in M if q[0] > RUN(3.9)], -1)
    # fall: trombones slide down
    for i, (x, y, z) in enumerate(zip(['A2', 'Ab2', 'G2', 'F#2', 'F2', 'E2', 'Eb2', 'D2'], ['E3', 'Eb3', 'D3', 'C#3', 'C3', 'B2', 'Bb2', 'A2'], ['Bb3', 'A3', 'Ab3', 'G3', 'F#3', 'F3', 'E3', 'Eb3'])):
        t = 15.5 + i * .213; v = [.10 + .11 * i, .14 + .118 * i]
        for j, w in enumerate((x, y, z)):
            tb[j].append((t, .213, p(w), v, 'leg'))
        tu.append((t, .213, p(x) - 12, v, 'leg'))
    # rush
    for b, d, ch, v in [(0, .9, 'Dm', 1), (1, .7, 'Bb', 1), (2, .45, 'C', .95), (2.5, .4, 'C', .95), (3, .45, 'A', 1), (3.5, .42, 'A', 1), (4, .6, 'Dm', .9), (5, .4, 'Gm', .55)]:
        stab(RUSH, b, d, ch, v, True, b >= 4)
    M = at(RUSH, line(MEL_RUSH))
    tp[0] += M; tp[1] += oct_(M, -1); hn += oct_(M, -1); hn2 += oct_(M, -1)
    # hymn: horns first, the full brass only for the raised torch, then gone
    hn += at(HYM, line('0:1:D4:.45 1:1:F#4:.52 2:1:G4:.68 3:.5:E4:.78 3.5:.5:G4:.9 4:2.2:F#4:1,.72,.10')); hn2 += at(HYM, line('0:1:A3:.45 1:1:B3:.52 2:1:D4:.68 3:1:A3:.78,.9 4:2.2:A3:1,.72,.10'))
    tp[0] += at(HYM, line('3:.5:A4:.45,.6 3.5:.5:E5:.75 4:2.1:F#5:1,.72,.08')); tp[1] += at(HYM, line('3.5:.5:C#5:.7 4:2.1:D5:1,.72,.08'))
    tb[0] += at(HYM, line('2:1:G2:.35,.5 3:1:A2:.6,.9 4:2.2:D3:1,.65,.08')); tb[1] += at(HYM, line('2:1:D3:.35,.5 3:1:E3:.6,.9 4:2.2:A3:1,.65,.08')); tb[2] += at(HYM, line('2:1:B3:.35,.5 3:1:C#4:.6,.9 4:2.2:D4:1,.65,.08'))
    tu += at(HYM, line('3:1:A1:.5,.85 4:2.2:D2:1,.65,.08'))
    section(m, 'hn', [hn, hn2], 8, -.30, .20, 'horns', 1.1, 4)
    section(m, 'hn', [far_], 3, -.25, .10, 'hornsfar', .8, 3)
    section(m, 'tp', tp, 4, .18, .14, 'tpts', .62, 2)
    section(m, 'tb', tb, 6, .42, .16, 'tbns', .95, 3)
    section(m, 'tu', [tu], 2, .5, .05, 'tuba', 1.05, 2)
    return m


def choir_l(men=False):
    m = np.zeros((2, N))
    fallv = '.10,.35,.75,1'
    # fall cluster (15.9-17.24)
    F_ = {'S': [line(f'15.95:1.27:Eb5:{fallv}'), line(f'15.95:1.27:D5:{fallv}')], 'A': [line(f'15.85:1.37:A4:{fallv}'), line(f'15.85:1.37:Bb4:{fallv}')],
          'T': [line(f'15.75:1.47:E4:{fallv}'), line(f'15.75:1.47:Eb4:{fallv}')], 'B': [line(f'15.65:1.57:A2:{fallv}'), line(f'15.65:1.57:Bb2:{fallv}')]}
    R = lambda s: at(RUSH, line(s))
    H = lambda s: at(HYM, line(s))
    # climb: women enter on the fourth step
    cs = at(CLIMB, climb(STEPS, [0, 0, 0, 4, 4, 4, 4], .20, .72, 3)); ca = at(CLIMB, [(i, 1.0, p(nn), [v * .9, v], 'leg') for i, nn, v in ((3, 'Bb3', .20), (4, 'C#4', .36), (5, 'D4', .5), (6, 'E4', .66))])
    ct = at(CLIMB, [(i, 1.0, p(nn), [v * .9, v], 'leg') for i, nn, v in ((5, 'A3', .34), (6, 'C#4', .55))])
    # hymn: sopranos carry the tune
    S = H('0:.75:D5:.60 .75:.25:E5:.60 1:1:F#5:.68,.75 2:.75:B5:.82 2.75:.25:A5:.80 3:.5:A5:.86 3.5:.5:G5:.95 4:2:F#5:1,.85,.55 6:2:G5:.40,.34 8:3.6:F#5:.30,.22,.02')
    S2 = H('0:.75:A4:.60 .75:.25:C#5:.60 1:1:D5:.70 2:1:G5:.80 3:1:E5:.84,.95 4:2:D5:1,.85,.55 6:2:D5:.40,.34 8:3.6:D5:.30,.22,.02')
    A = H('0:1:F#4:.60 1:1:B4:.70 2:1:B4:.80 3:.5:D5:.84 3.5:.5:C#5:.95 4:2:A4:1,.85,.55 6:2:B4:.40,.34 8:3.6:A4:.30,.22,.02')
    T = H('1:1:F#4:.55,.65 2:1:G4:.78 3:1:E4:.84,.95 4:2:F#4:1,.85,.55 6:2:G4:.40,.34 8:3.6:F#4:.30,.22,.02')
    T2 = H('1:1:D4:.55,.65 2:1:D4:.78 3:.5:D4:.84 3.5:.5:C#4:.95 4:2:D4:1,.85,.55 6:2:D4:.40,.34 8:3.6:D4:.30,.22,.02')
    Bs = H('1:1:B2:.55,.65 2:1:G2:.80 3:1:A2:.86,.95 4:2:D3:1,.85,.55 6:2:G2:.42,.36 8:3.6:D3:.32,.24,.02')
    r_ = dict(S='0:.9:D5:.95 1:.9:F5:.95 2:.9:G5:.95 3:.9:A5:1', S2='0:.9:A4:.95 1:.9:D5:.95 2:.9:E5:.95 3:.9:E5:1', A='0:.9:F4:.95 1:.9:Bb4:.95 2:.9:C5:.95 3:.9:C#5:1',
              T='0:.9:D4:.95 1:.9:F4:.95 2:.9:G4:.95 3:.9:A4:1', T2='0:.9:A3:.95 1:.9:D4:.95 2:.9:E4:.95 3:.9:E4:1', B='0:.9:D3:1 1:.9:Bb2:1 2:.9:C3:1 3:.9:A2:1')
    vw = [(0, 'a'), (15.6, 'u'), (16.3, 'o'), (16.75, 'a'), (18.9, 'a'), (19.325, 'o'), (19.7, 'e'), (20.075, 'a'), (21.3, 'u'), (23.2, 'o'), (24.0, 'o'), (24.5, 'a'), (25.0, 'o'), (25.5, 'e'), (25.75, 'a'), (27.0, 'o'), (28.0, 'u')]
    if not men:
        choir(m, 'S', [F_['S'][0] + R(r_['S']) + cs + S, F_['S'][1] + R(r_['S2']) + cs + S2], 16, -.45, .5, 'S', vw, 1.0)
        choir(m, 'A', [F_['A'][0] + R(r_['A']) + ca + A, F_['A'][1] + R(r_['A']) + ca + A], 12, -.05, .55, 'A', vw, 1.0)
    else:
        choir(m, 'T', [F_['T'][0] + R(r_['T']) + ct + T, F_['T'][1] + R(r_['T2']) + ct + T2], 14, .2, .55, 'T', vw, 1.05)
        choir(m, 'B', [F_['B'][0] + R(r_['B']) + Bs, F_['B'][1] + R(r_['B']) + Bs], 14, .5, .45, 'B', vw, 1.25)
    return m


def perc_field():
    """Field drums and muffled bass drum: soft at 5 s, accelerating without a break to the first cannon."""
    m = np.zeros((2, N))
    r = rng('field')
    bank = {q: [field_drum(q / 6, r, f0) for f0 in (147, 165, 148.5, 174) for _ in range(5)] for q in range(1, 7)}

    def hit(t, v, crew=4, spread=.011):
        for d in range(crew):
            q = int(np.clip(round(v * 6 * r.uniform(.85, 1.1)), 1, 6))
            addpan(m, bank[q][d * 5 + r.integers(5)], float(t) + r.normal(0, spread * .55) + .001, -.38 + .25 * d, v * 6 / q * .5 * r.uniform(.85, 1.1) * (.8 if crew > 1 else 1))

    def roll(t0, t1, v0, v1, crew=4):
        for d in range(crew):
            t, rate, i = float(t0) + r.uniform(0, .02), r.uniform(21, 24.5), 0
            while t < t1:
                k = (t - t0) / (t1 - t0)
                v = (v0 + (v1 - v0) * k ** 1.3) * r.uniform(.72, 1.05) * (1.12 if i % 4 == 0 else .92 if i % 2 == 0 else .78)
                q = int(np.clip(round(v * 6), 1, 6))
                addpan(m, bank[q][d * 5 + r.integers(5)], t, -.38 + .25 * d, v * 6 / q * .42)
                t += 1 / rate * r.normal(1, .06); i += 1
    cell = [[(0, 1), (.5, .45), (.75, .55)], [(0, .85), (.25, .4), (.5, .6), (.75, .5)]]
    for b in range(9):
        k = b / 8
        lv = .24 + .62 * k ** 1.2
        for o, a in cell[b % 2]:
            if b == 8 and o > 0:
                continue
            hit(MARCH(b + o), a * lv, 1 if b < 1 else 2 if b < 3 else 4)
        if b in (3, 5, 7):
            roll(MARCH(b + .5), MARCH(b + .96), lv * .35, lv * .65, 2 if b < 5 else 4)
        addpan(m, bass_drum(.45 + .5 * k, r, 54, .55, .1), float(MARCH(b)), .05, .7 + .8 * k)
        if b >= 5:
            addpan(m, bass_drum(.5, r, 56, .45, .1), float(MARCH(b + .5)), .05, .55)
    roll(MARCH(8.15), 10.17, .35, .9)
    for b in range(7):                         # the run
        for o, a in cell[1] if b % 2 else [(0, 1), (.25, .45), (.5, .75), (.75, .6)]:
            hit(RUN(b + o), a * (.84 + .02 * b))
        addpan(m, bass_drum(.95, r, 54, .5, .15), float(RUN(b)), .05, 1.1)
    roll(RUN(6.4), 14.97, .4, .95)
    for b in range(4):                         # the rush
        for o, a in ([(0, 1), (.25, .5), (.5, .85), (.75, .6)] if b % 2 else [(0, 1), (.5, .7), (.75, .85)]):
            hit(RUSH(b + o), a)
    for b, a in ((4, .8), (4.5, .5), (5, .6), (5.5, .35), (6, .35)):
        hit(RUSH(b), a)
    roll(25.45, 25.97, .08, .62)               # crest under the raised torch
    return m


def perc_orch():
    m = np.zeros((2, N))
    r = rng('orch')

    def bd(t, v, f0=44, sz=1.0):
        for pp, ff in [(-.35, 1.0), (.0, .86), (.38, 1.13)]:
            addpan(m, bass_drum(v, r, f0 * ff, sz, .35), float(t) + abs(r.normal(0, .003)), pp, .85 * v)

    def ti(t, n, v):
        addpan(m, timpani(p(n), v, r), float(t), -.12, .62)

    def tir(t0, t1, n, v0, v1):
        t = t0
        while t < t1:
            k = (t - t0) / (t1 - t0)
            ti(t + r.normal(0, .005), n, (v0 + (v1 - v0) * k ** 1.4) * r.uniform(.85, 1.05)); t += .072
    bd(12.0, 1.0); ti(12.0, 'D2', 1.0); add(m, cymbal(.55, r), 12.0, .5)
    for b in range(1, 7):
        bd(RUN(b), .85 if b % 2 == 0 else .6); bd(RUN(b + .75), .5)
        ti(RUN(b), {'Gm': 'G2', 'A': 'A2'}.get(CH_RUN[b], 'D2'), .7)
    tir(15.7, 17.2, 'D2', .05, .75)
    for b in range(4):
        for o, v in [(0, 1), (.5, .55), (.75, .75)]:
            bd(RUSH(b + o), v)
        ti(RUSH(b), 'A2' if b == 3 else 'D2', .95); ti(RUSH(b + .5), 'A2', .7)
    bd(RUSH(4), .8); bd(RUSH(5), .5); bd(RUSH(6), .3)
    add(m, cymbal(.9, r), float(RUSH(0)), .5)
    bd(24.0, .55, 40, 1.2)
    tir(25.2, 25.95, 'A2', .06, .8)
    x = cymbal(.9, r, 1.3)[:, ::-1]
    add(m, x * np.linspace(0, 1, x.shape[1]) ** 2, 26.0 - 1.3, .24)
    bd(26.0, 1.0, 42, 1.2); ti(26.0, 'D2', 1.0); add(m, cymbal(1.0, r, 4.2), 26.0, .55)
    tir(26.1, 27.0, 'D2', .40, .06)
    return m


def bells_m():
    m = np.zeros((2, N))
    r = rng('bells')
    for t, n, v, pp in [(26.0, 'D4', .8, -.5), (26.0, 'A3', .7, .5), (26.75, 'F#4', .35, -.3), (27.0, 'B3', .5, .4), (27.5, 'D4', .30, -.5)]:
        addpan(m, bell(float(mtof(p(n))), v * .42, r, 4, n != 'B3', .8, .6), t, pp)
    addpan(m, bell(float(mtof(p('D3'))), 1.0, r, 4.0, True, .9, .6, 2.4), 28.0, .06, 1.0)
    addpan(m, bell(float(mtof(p('D2'))), 1.0, r, 4.0, True, .9, .3, 2.2), 28.0, .0, .85)
    return m


def _p(f, *a):
    return lambda: f(*a)


LAYERS = dict(m_cb=_p(strings_low, 'low'), m_vc=_p(strings_low, 'vc'), m_vla=_p(strings_low, 'vla'),
              m_vln1=_p(strings_high, 'v1'), m_vln2=_p(strings_high, 'v2'), m_sus=_p(strings_high, 'sus'),
              m_brass=brass, m_choir_w=_p(choir_l, False), m_choir_m=_p(choir_l, True),
              m_perc_field=perc_field, m_perc_orch=perc_orch, m_bells=bells_m)
