"""Tactical-radio and open-field processing for the voice lines.

radio():  300-3400 Hz, presence, compression, slight saturation; hiss, key-up and squelch tail are cuts of a
          real recording, headquarters opens with a short recorded beep (all varied by seed).
field():  no radio; projection EQ, slap echo from the opposite tree line / house fronts, short diffuse tail.
Everything returns mono 44.1 kHz float32 at the common loudness.
"""
import os
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve, resample_poly

SR = 44100


def bp(x, lo=None, hi=None, order=4, zero=False):
    f = sosfiltfilt if zero else sosfilt
    if lo:
        x = f(butter(order, lo / (SR / 2), 'high', output='sos'), x)
    if hi:
        x = f(butter(order, hi / (SR / 2), 'low', output='sos'), x)
    return x


def peq(x, fc, gain, q=1.0):
    A = 10 ** (gain / 40)
    w = 2 * np.pi * fc / SR
    al = np.sin(w) / (2 * q)
    b = np.array([1 + al * A, -2 * np.cos(w), 1 - al * A])
    a = np.array([1 + al / A, -2 * np.cos(w), 1 - al / A])
    return sosfilt(np.concatenate([b / a[0], a / a[0]])[None], x)


def comp(x, thr=-26.0, ratio=4.0, att=.002, rel=.08, knee=6.0):
    """feed-forward compressor on a smoothed peak envelope; input is expected near -20 dBFS RMS"""
    n = len(x)
    hop = 16
    m = n // hop + 1
    p = np.abs(np.pad(x, (0, m * hop - n))).reshape(m, hop).max(1)
    db = 20 * np.log10(p + 1e-7)
    o = db - thr
    g = np.where(o < -knee / 2, 0, np.where(o > knee / 2, o, (o + knee / 2) ** 2 / (2 * knee))) * (1 / ratio - 1)
    ca, cr = np.exp(-hop / SR / att), np.exp(-hop / SR / rel)
    e, out = 0.0, np.empty(m)
    for i, v in enumerate(g):
        c = ca if v < e else cr
        e = c * e + (1 - c) * v
        out[i] = e
    return x * 10 ** (np.interp(np.arange(n), np.arange(m) * hop, out) / 20)


def ride(x, amount=.55, up=6.0, down=4.0):
    """a hand on the fader: evens out words that are spoken softer or louder than the rest of the line (pauses are left alone)"""
    k = int(.02 * SR)
    m = len(x) // k + 1
    e = np.sqrt((np.pad(x, (0, m * k - len(x))).reshape(m, k) ** 2).mean(1) + 1e-12)
    on = e > e.max() * .07
    if on.sum() < 4:
        return x
    w = np.hanning(17)[1:-1]
    num, den = np.convolve(np.where(on, e ** 2, 0), w, 'same'), np.convolve(on.astype(float), w, 'same')
    l = 10 * np.log10(num / np.maximum(den, 1e-9) + 1e-12)
    g = np.clip(amount * (np.mean(l[on]) - l), -down, up)
    g = np.interp(np.arange(m), np.where(on)[0], g[on])
    g = np.convolve(np.pad(g, 4, mode='edge'), np.hanning(11)[1:-1] / np.hanning(11).sum(), 'valid')
    return x * 10 ** (np.interp(np.arange(len(x)), (np.arange(len(g)) + .5) * k, g) / 20)


def hush(x, cut=13.0):
    """takes the breath between two short sentences back: the compressor of the radio would lift it so far that it sounds like a word ("Victory of the enemy is broken")"""
    k = int(.01 * SR)
    m = len(x) // k
    e = 20 * np.log10(np.sqrt((x[:m * k].reshape(m, k) ** 2).mean(1)) + 1e-9) - 20 * np.log10(active_rms(x))
    low, g, i = e < -13, np.zeros(m), 0
    while i < m:
        j = i
        while j < m and low[j]:
            j += 1
        if j - i >= 12 and i > 5 and j < m - 5:
            g[i + 3:j - 3] = -cut
        i = max(j, i + 1)
    if not g.any():
        return x
    w = np.hanning(7)[1:-1]
    g = np.convolve(np.pad(g, 2, mode='edge'), w / w.sum(), 'valid')
    return x * 10 ** (np.interp(np.arange(len(x)), (np.arange(m) + .5) * k, g) / 20)


def rms(x):
    return float(np.sqrt(np.mean(np.square(x)) + 1e-12))


def active_rms(x, win=.02):
    k = int(win * SR)
    m = max(1, len(x) // k)
    e = np.sqrt((x[:m * k].reshape(m, k) ** 2).mean(1) + 1e-12) if len(x) >= k else np.array([rms(x)])
    return float(np.sqrt(np.mean(np.sort(e)[-max(1, int(.6 * len(e))):] ** 2)))


# K-weighting (BS.1770) for 44.1 kHz by bilinear transform of the published analogue prototypes
def _kw():
    f0, G, Q = 1681.974450955533, 3.999843853973347, 0.7071752369554196
    K = np.tan(np.pi * f0 / SR); Vh = 10 ** (G / 20); Vb = Vh ** 0.4996667741545416
    a0 = 1 + K / Q + K * K
    s1 = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
    f0, Q = 38.13547087602444, 0.5003270373238773
    K = np.tan(np.pi * f0 / SR)
    a0 = 1 + K / Q + K * K
    s2 = [1, -2, 1, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
    return np.array([s1, s2])


_KW = _kw()


def lufs(x):
    """integrated loudness (gated, 400 ms blocks, 75 % overlap); short files are padded to one block"""
    y = sosfilt(_KW, np.asarray(x, 'f8'))
    n = int(.4 * SR)
    if len(y) < n:
        y = np.pad(y, (0, n - len(y)))
    h = n // 4
    c = np.concatenate([[0], np.cumsum(y * y)])
    s = np.arange(0, len(y) - n + 1, h)
    z = (c[s + n] - c[s]) / n
    L = -0.691 + 10 * np.log10(z + 1e-12)
    k = L > -70
    if not k.any():
        return -99.0
    r = -0.691 + 10 * np.log10(z[k].mean()) - 10
    k &= L > r
    return float(-0.691 + 10 * np.log10(z[k].mean()))


def true_peak(x):
    return float(20 * np.log10(np.abs(resample_poly(np.pad(x, 64), 4, 1)).max() + 1e-9))


def finish(x, target=-18.0, ceil=-2.6, fade_in=.0015, fade_out=.012):
    """even loudness, look-ahead peak control, micro fades"""
    for _ in range(3):
        x = x * 10 ** ((target - lufs(x)) / 20)
        c = 10 ** (ceil / 20)
        k = int(.0015 * SR)
        p = np.abs(resample_poly(np.pad(x, 8), 4, 1))[32:32 + 4 * len(x)].reshape(len(x), 4).max(1)
        if p.max() <= c:
            break
        need = np.minimum(1, c / (p + 1e-9))
        from scipy.ndimage import minimum_filter1d
        g = minimum_filter1d(need, 2 * k + 1)
        w = np.hanning(2 * k + 3)[1:-1]
        x = x * np.convolve(np.pad(g, k, mode='edge'), w / w.sum(), 'valid')
    a, b = int(fade_in * SR), int(fade_out * SR)
    x = x.copy()
    x[:a] *= np.linspace(0, 1, a) ** 2
    x[-b:] *= np.linspace(1, 0, b) ** 2
    return x.astype('f4')


def trim(x, sr, db=-42.0, pre=.012, post=.05):
    """cut silence by level relative to the loudest 20 ms"""
    k = max(1, int(.005 * sr))
    m = len(x) // k
    e = np.sqrt((x[:m * k].reshape(m, k) ** 2).mean(1) + 1e-12)
    e = np.convolve(e, np.ones(3) / 3, 'same')
    on = np.where(20 * np.log10(e / e.max()) > db)[0]
    a = max(0, int(on[0] * k - pre * sr))
    b = min(len(x), int((on[-1] + 1) * k + post * sr))
    y = x[a:b].copy()
    f = int(.004 * sr)
    y[:f] *= np.linspace(0, 1, f)
    f = int(min(post, .03) * sr)
    y[-f:] *= np.linspace(1, 0, f)
    return y


def to44(x, sr):
    from math import gcd
    g = gcd(int(sr), SR)
    return resample_poly(np.asarray(x, 'f8'), SR // g, int(sr) // g)


def noise(n, r, lo, hi, order=3):
    x = r.standard_normal(n + 4000)
    return bp(x, lo, hi, order)[4000:]


# ------------------------------------------------------------------ real recordings used by the radio chain
# radio_static.flac  16 cuts of 0.45 s from two recordings of a radio between stations (CC-BY, see CREDITS.md)
# radio_beep.flac    beep of a military radio (public domain)
_HERE = os.path.dirname(os.path.abspath(__file__))
_R = {}


def _rec(name):
    if name not in _R:
        import soundfile as sf
        _R[name] = sf.read(os.path.join(_HERE, name), dtype='float32')[0]
    return _R[name]


def static(n, r, lo=300, hi=3400, order=3):
    """n samples of real radio hiss: random cuts joined by equal-power fades, unit level"""
    x = _rec('radio_static.flac')
    seg = int(.45 * SR)
    m = len(x) // seg
    f = int(.03 * SR)
    pad = 600
    out = np.zeros(n + pad + seg)
    p = 0
    w = np.sin(np.linspace(0, np.pi / 2, f))
    while p < n + pad:
        k = int(r.integers(m)) * seg
        c = x[k:k + seg].copy()
        if r.random() < .5:
            c = c[::-1]
        c[:f] *= w
        c[-f:] *= w[::-1]
        out[p:p + seg] += c
        p += seg - f
    y = bp(out[:n + pad], lo, hi, order)[pad:]
    return y / rms(y)


def beep(r, rate=1.0, ms=52):
    """a short piece of the recorded beep, softened at both ends"""
    x = _rec('radio_beep.flac')
    y = np.interp(np.arange(int(ms / 1000 * SR)) * rate + 300, np.arange(len(x)), x)
    k = int(.006 * SR)
    e = np.ones(len(y))
    e[:k] = np.sin(np.linspace(0, np.pi / 2, k)) ** 2
    e[-k:] = e[:k][::-1]
    y = bp(y * e, 350, 3000, 2)
    return y / (rms(y) + 1e-9)


# ------------------------------------------------------------------ radio presets
# levels in dB relative to the voice. Every set stays inside 300-3400 Hz with only slight saturation;
# the sides differ in tone, squelch length and beep.
CHAIN = 2                                    # raise after a change, then run build_voice.py --rechain
PRESET = {
    # modern set: clear, short squelch, soft beep when headquarters opens the net
    'west': dict(lo=300, hi=3400, eq=[(500, -1.5, .9), (1800, 3.0, .8), (2900, 1.0, 1.4)], drive=1.15, asym=.04, thr=-27, ratio=3.8, rel=.10, noise=-41, key=(.022, .035), klev=-15, tail=(.050, .080), tlev=-13, tone=(700, 3300), beep=1.0, bp=.18),
    # older analogue set: a little boxier, longer squelch
    'east': dict(lo=310, hi=3200, eq=[(560, 1.5, 1.1), (1450, 2.5, 1.0), (2500, 2.0, 1.4)], drive=1.3, asym=.08, thr=-28, ratio=4.0, rel=.12, noise=-39, key=(.028, .045), klev=-14, tail=(.085, .135), tlev=-12, tone=(450, 2900), beep=.78, bp=.10),
    # handheld from a shop: smaller speaker, sometimes a beep when the button is released
    'rebel': dict(lo=330, hi=3300, eq=[(800, 1.0, 1.3), (2050, 3.5, 1.1), (3000, .5, 2)], drive=1.2, asym=.06, thr=-28, ratio=4.2, rel=.14, noise=-37.5, key=(.025, .040), klev=-13, tail=(.060, .110), tlev=-12, tone=(600, 3100), beep=1.26, bp=.22),
}


def radio(x, sr, side, seed=0, bed=None, hq=False, quiet=False):
    """bed: None | 'tank' | 'apc' | 'heli' | 'truck' | 'gun' background picked up by the microphone; quiet: no breath in the pauses"""
    r = np.random.default_rng(seed)
    P = dict(PRESET[side])
    if hq:                                   # headquarters net: base station, less noise
        P.update(noise=P['noise'] - 3, drive=P['drive'] * .8, tlev=P['tlev'] - 1.5, klev=P['klev'] - 1.5)
    v = ride(to44(trim(x, sr), sr))
    if quiet:
        v = hush(v)
    v = v / active_rms(v) * .1
    n0, n1 = int(r.uniform(.050, .075) * SR), int(r.uniform(.065, .095) * SR)      # with less room after it the squelch sounds like an s at the end of the last word
    y = np.concatenate([np.zeros(n0), v, np.zeros(n1)])
    n = len(y)
    if bed:                                  # what the microphone hears besides the voice
        a = _bed(bed, n, r)
        y = y + a / (rms(a) + 1e-9) * .1 * 10 ** (-dict(tank=23, apc=26, truck=27, heli=22, gun=30)[bed] / 20)
    y = bp(y, P['lo'], P['hi'], 4)
    for e in P['eq']:
        y = peq(y, *e)
    y = y / active_rms(y) * .1
    y = comp(y, P['thr'], P['ratio'], .004, P['rel'])
    y = y / active_rms(y) * .25
    d, q = P['drive'], P['asym']             # slight saturation: peaks are rounded, the body of the voice stays clean
    y = (np.tanh(d * y + q) - np.tanh(q)) / (d * (1 - np.tanh(q) ** 2))
    y = bp(y, P['lo'] * .95, P['hi'] * 1.02, 5)
    y = y / active_rms(y) * .16
    # channel hiss, a touch more of it in the pauses
    env = np.sqrt(np.convolve(y * y, np.ones(2200) / 2200, 'same'))
    y = y + static(n, r) * .16 * 10 ** (P['noise'] / 20) * (1 + 1.2 / (1 + 6 * env / .16))
    # the carrier opens: a breath of hiss before the first word
    k = int(r.uniform(*P['key']) * SR)
    e = np.sin(np.linspace(0, np.pi, k) ** .8 / np.pi ** .8 * np.pi) if k > 8 else np.ones(k)
    y[:k] += static(k, r, *P['tone']) * e * .16 * 10 ** ((P['klev'] + r.uniform(-2, 1.5)) / 20)
    # the carrier drops: squelch tail
    L = int(r.uniform(*P['tail']) * SR * (.8 if hq else 1))
    e = np.exp(-np.linspace(0, r.uniform(.5, 1.3), L))
    a, b = int(.002 * SR), int(.006 * SR)
    e[:a] *= np.linspace(0, 1, a)
    e[-b:] *= np.linspace(1, 0, b) ** 2
    s = static(L, r, *P['tone']) * e * .16 * 10 ** ((P['tlev'] + r.uniform(-1.5, 1.5)) / 20)
    parts = [y, s]
    lev = .16 * 10 ** (-13 / 20)
    if side == 'rebel':
        if not hq and r.random() < P['bp']:
            parts = [y, beep(r, P['beep'] * r.choice([1, .84]), 48) * lev * .8, np.zeros(int(.014 * SR)), s]
    elif hq or r.random() < P['bp']:
        parts = [beep(r, P['beep'], 56 if hq else 46) * lev * (1 if hq else .7), np.zeros(int(.018 * SR)), y, s]
    return finish(np.concatenate(parts))


def _bed(kind, n, r):
    """engine recordings, as a microphone in the vehicle would pick them up (bed_*.flac: cuts of engine_tank_idle, engine_ifv_move, engine_truck and heli_loop of the effects set)"""
    if kind not in ('tank', 'apc', 'truck', 'heli'):
        return static(n, r, 300, 900)
    if kind not in _R:
        import soundfile as sf
        x, q = sf.read(os.path.join(_HERE, f'bed_{kind}.flac'), dtype='float32')
        _R[kind] = to44(x, q).astype('f4')
    x = _R[kind]
    i = int(r.integers(int(.1 * len(x)), max(int(.1 * len(x)) + 1, int(.9 * len(x)) - n)))
    y = np.resize(x[i:], n) if len(x) - i < n else x[i:i + n]
    return bp(y, 250, 3400, 2)


# single breaths in breath_m.flac / breath_f.flac (a man and a woman after a run, CC-BY, see CREDITS.md): seconds from, to
BREATH = {
    'm': dict(ins=[(0, .51), (1.03, 1.57), (2.15, 2.66), (3.26, 3.81), (4.41, 5.0), (5.72, 6.3)], outs=[(.51, 1.03), (1.57, 2.14), (2.66, 3.26), (3.81, 4.41), (5.04, 5.70), (6.36, 7.1), (8.03, 8.8)]),
    'f': dict(ins=[(.02, .51), (1.16, 1.82), (2.51, 3.06), (3.82, 4.36)], outs=[(.51, 1.16), (1.87, 2.51), (3.08, 3.70), (4.53, 5.3), (6.04, 6.62)]),
}


def breath(sex, kind, r, size=1.0, longest=.6):
    """one real breath, unit level; every use takes another one"""
    x = _rec(f'breath_{sex}.flac')
    L = BREATH[sex][kind]
    a, b = L[int(r.integers(len(L)))]
    y = x[int(a * SR):int(b * SR)]
    k = np.abs(y) > np.abs(y).max() * .03
    y = y[np.argmax(k):len(y) - np.argmax(k[::-1])]
    y = np.interp(np.arange(int(len(y) / size)) * size, np.arange(len(y)), y)[:int(longest * SR)]
    f, g = int(.035 * SR), int(.09 * SR)
    y[:f] *= np.sin(np.linspace(0, np.pi / 2, f)) ** 2
    y[-g:] *= np.cos(np.linspace(0, np.pi / 2, g)) ** 2
    return y / active_rms(y)


def breathe(v, r, sex, size=1.0, start=True, level=0.0):
    """a man out of breath: real breaths before the first word, in the pauses and after the last word (v at 44.1 kHz)"""
    k = int(.01 * SR)
    m = len(v) // k
    e = 20 * np.log10(np.sqrt((v[:m * k].reshape(m, k) ** 2).mean(1)) + 1e-9)
    lev = 20 * np.log10(active_rms(v))
    still = e < lev - 27
    vol = lambda kind: 10 ** ((lev + level + (-15 if kind == 'ins' else -12) + r.uniform(-1.5, 1.5)) / 20)
    parts, last, i = [], 0, 0
    if start:                                         # out, in and the first word comes on what is left of the air
        if r.random() < .45:
            parts += [breath(sex, 'outs', r, size, .38) * vol('outs') * .7, np.zeros(int(r.uniform(.03, .07) * SR))]
        parts += [breath(sex, 'ins', r, size, .42) * vol('ins'), np.zeros(int(r.uniform(.02, .05) * SR))]
    while i < m:
        j = i
        while j < m and still[j]:
            j += 1
        if j - i >= 13 and i > 5 and j < m - 5:       # a pause between two phrases, not the closure of a consonant
            mid = (i + 2) * k
            b = breath(sex, 'ins', r, size, r.uniform(.26, .40)) * vol('ins')
            parts += [v[last:mid], b]
            last = max(mid, (j - 3) * k)
        i = max(j, i + 1)
    parts += [v[last:], np.zeros(int(r.uniform(.02, .07) * SR)), breath(sex, 'outs', r, size, .55) * vol('outs')]
    return np.concatenate(parts)


def field(x, sr, seed=0, dist=.35, close=None, size=1.0):
    """a man shouting outdoors: dry voice, slap echo and a thin diffuse tail; dist 0..1.   close = 'm' | 'f': spoken one step away, out of breath"""
    r = np.random.default_rng(seed)
    v = ride(to44(trim(x, sr, post=.03), sr), .4)
    if close:
        v = bp(v, 95, None, 2)
        v = peq(v, 3000, 1.5, .8)
    else:
        v = bp(v, 120, None, 2)
        v = peq(v, 300, -1.5, .8)
        v = peq(v, 1700, 2.0, .7)
    v = v / active_rms(v) * .1
    v = comp(v, -24, 3.0, .004, .12)
    v = v / active_rms(v) * .2
    v = np.tanh(1.25 * v) / 1.25
    if close:
        dist = -1.35                                  # hardly any echo: the voice itself is much nearer than the walls
        v = breathe(v, r, close, size)
    elif dist:
        v = bp(v, None, 9500 - 3500 * dist, 1)
    d1 = r.uniform(.105, .165)
    T = .62
    n = len(v) + int((d1 * 2 + T) * SR)
    y = np.zeros(n)
    y[:len(v)] += v
    a = bp(v, 260, 2600, 2)
    b = bp(v, 300, 1700, 2)
    g1, g2 = 10 ** ((-14.5 + 5 * dist + r.uniform(-1.5, 1.5)) / 20), 10 ** ((-20 + 5 * dist + r.uniform(-1.5, 1.5)) / 20)
    # each reflection is smeared a little: trees and walls are not mirrors
    for g, d, src, sm in ((g1, d1, a, .006), (g2, d1 * r.uniform(1.7, 2.05), b, .014)):
        k = int(sm * SR)
        h = r.standard_normal(k) * np.exp(-np.arange(k) / k * 3); h[0] += 2.0
        h /= np.sqrt((h ** 2).sum())
        s = fftconvolve(src, h)
        i = int(d * SR)
        y[i:i + len(s)] += g * s[:n - i]
    k = int(T * SR)
    h = r.standard_normal(k) * 10 ** (-3 * np.arange(k) / SR / T)
    h = bp(h, 280, 2300, 2)
    h /= np.sqrt((h ** 2).sum())
    s = fftconvolve(v, h)
    i = int(.03 * SR)
    m = min(len(s), n - i)
    y[i:i + m] += 10 ** ((-23 + 6 * dist) / 20) * s[:m]
    y = trim(y, SR, db=-40, pre=.004, post=.06)
    return finish(y, fade_out=.05)
