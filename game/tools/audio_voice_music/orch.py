"""Small offline orchestra: sampler for the CC0 VSCO 2 CE recordings, circular (loop-safe) mixing and mastering.
Every sound in the score is a recorded instrument; only the reverb is computed.

Everything is rendered into a loop buffer whose length is an exact number of samples;
notes, filters and reverb tails wrap around the end, so loops join by construction.
"""
import glob
import json
import os
import re
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import soundfile as sf
from numba import njit
from scipy import fft as sfft
from scipy.signal import resample, butter, sosfilt

SR = 44100
ROOT = os.environ.get('OPENFILADE_TTS', os.path.expanduser('~/.cache/openfilade-tts'))
VSCO = os.path.join(ROOT, 'samples', 'vsco2')
PC = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}


def db(x):
    return 10 ** (x / 20)


def note(s):
    """'D3' (scientific, middle C = C4) or 'Bb2' to midi number"""
    m = re.match(r'^([A-G])([#b]?)(-?\d)$', s)
    return PC[m.group(1)] + {'#': 1, 'b': -1, '': 0}[m.group(2)] + (int(m.group(3)) + 1) * 12


# ------------------------------------------------------------------ samples
_raw = {}
_META = os.path.join(ROOT, 'vsco_meta.json')
_meta = None


def _load(path, limit=220e6):
    """raw recording, small LRU cache so memory stays bounded"""
    if path in _raw:
        x = _raw.pop(path)
    else:
        x, sr = sf.read(path, dtype='float32', always_2d=True)
        if x.shape[1] == 1:
            x = np.repeat(x, 2, 1)
        x = np.ascontiguousarray(x[:, :2])
        if sr != SR:
            x = resample(x, int(len(x) * SR / sr)).astype('f4')
        while _raw and sum(v.nbytes for v in _raw.values()) + x.nbytes > limit:
            _raw.pop(next(iter(_raw)))
    _raw[path] = x
    return x


@njit(cache=True)
def _sinc_table(taps, phases):
    h = np.empty((phases + 1, taps))
    c = taps / 2
    for i in range(phases + 1):
        f = i / phases
        for k in range(taps):
            x = k - (c - 1) - f
            w = .42 + .5 * np.cos(np.pi * x / c) + .08 * np.cos(2 * np.pi * x / c) if abs(x) < c else 0.0
            h[i, k] = w * (np.sin(np.pi * x) / (np.pi * x) if abs(x) > 1e-9 else 1.0)
    return h


_TAB = _sinc_table(16, 512)


@njit(cache=True, fastmath=True)
def _read(x, start, n, ratio, tab):
    """n output frames read from x at `ratio` input frames per output frame (windowed sinc)"""
    o = np.zeros((n, 2), np.float32)
    P = tab.shape[0] - 1
    T = tab.shape[1]
    N = x.shape[0]
    for i in range(n):
        q = start + i * ratio
        j = int(np.floor(q))
        if j >= N - 1:
            break
        f = (q - j) * P
        a = int(f)
        u = f - a
        l = 0.0
        r = 0.0
        for k in range(T):
            m = j + k - (T // 2 - 1)
            if 0 <= m < N:
                w = tab[a, k] * (1 - u) + tab[a + 1, k] * u
                l += w * x[m, 0]
                r += w * x[m, 1]
        o[i, 0] = l
        o[i, 1] = r
    return o


def _env(m, w=441):
    k = np.cumsum(np.concatenate([[0.0], m.astype('f8') ** 2]))
    i = np.arange(len(m))
    a, b = np.clip(i - w // 2, 0, len(m)), np.clip(i + w // 2 + 1, 0, len(m))
    return np.sqrt(np.maximum(k[b] - k[a], 0) / w)


class Sample:
    """where a recording starts and ends, how loud it is and how far it is off pitch"""
    __slots__ = ('path', 'midi', 'layer', 'on', 'end', 'rms', 'peak', 'cents')

    def __init__(self, path, midi, layer, kind, tune=False):
        global _meta
        self.path, self.midi, self.layer = path, midi, layer
        if _meta is None:
            try:
                _meta = json.load(open(_META))
            except Exception:
                _meta = {}
        key = os.path.relpath(path, VSCO) + '|' + kind + ('t' if tune else '')
        if key in _meta:
            self.on, self.end, self.rms, self.peak, self.cents = _meta[key]
            return
        x = _load(path)
        m = np.abs(x).max(1)
        e = _env(x.mean(1))
        k = int(len(e) * .97)                       # ignores stray clicks at the very end of some takes
        top = e[:k].max()
        thr = top * (.12 if kind == 'short' else .06)
        self.on = max(0, int(np.argmax(e > thr)) - int(.006 * SR))
        a = np.where(e[:k] > top * .02)[0]
        self.end = int(a[-1]) if len(a) else len(x)
        if kind == 'sus':
            b0, b1 = self.on + int(.15 * (self.end - self.on)), self.on + int(.75 * (self.end - self.on))
            self.rms = float(np.sqrt((x[b0:b1] ** 2).mean()) + 1e-9)
        else:
            self.rms = float(e[self.on:self.on + int(.25 * SR)].max() + 1e-9)
        self.peak = float(m[self.on:self.end].max() + 1e-9)
        self.cents = _tune(x, self.on, midi, kind) if tune else 0.0
        _meta[key] = [self.on, self.end, self.rms, self.peak, self.cents]

    def audio(self, n=None, semis=0.0, skip=0.0):
        """n output frames from the onset, shifted by semis"""
        k = 2 ** (semis / 12)
        avail = int((self.end - self.on) / k - skip * SR)
        n = avail if n is None else min(n, avail)
        return _read(_load(self.path), self.on + skip * SR * k, max(1, n), k, _TAB)


def save_meta():
    if _meta is not None:
        json.dump(_meta, open(_META + '.tmp', 'w'))
        os.replace(_META + '.tmp', _META)


def _tune(x, on, midi, kind):
    """deviation of a recording from its nominal pitch in cents (0 if unclear)"""
    e = 440 * 2 ** ((midi - 69) / 12)
    a = on + int((.6 if kind == 'sus' else .07) * SR)
    m = x[a:a + int((1.2 if kind == 'sus' else .35) * SR)].mean(1)
    if len(m) < 6 * SR / e or e > 1600:
        return 0.0
    m = m - m.mean()
    n = 1 << int(np.ceil(np.log2(2 * len(m))))
    r = np.fft.irfft(np.abs(np.fft.rfft(m * np.hanning(len(m)), n)) ** 2)
    P = SR / e
    best = 0.0
    for k in (1, 2, 4):                             # longer lags give more precision while they still correlate
        lo, hi = int(k * P * 2 ** (-60 / 1200)), int(np.ceil(k * P * 2 ** (60 / 1200))) + 1
        if hi + 2 > len(m) // 2 or hi - lo < 3:
            break
        i = lo + int(np.argmax(r[lo:hi]))
        if r[i] < .45 * r[0] or i in (lo, hi - 1):
            break
        d = (r[i - 1] - r[i + 1]) / (2 * (r[i - 1] - 2 * r[i] + r[i + 1]) + 1e-12)
        best = 1200 * np.log2(k * SR / (i + d) / e)
    return float(np.clip(best, -45, 45))


class Inst:
    """pitched instrument with dynamic layers"""

    def __init__(self, folder, pat, octv, layers, kind='sus', skip=None):
        self.kind = kind
        self.s = {}
        for p in sorted(glob.glob(os.path.join(VSCO, folder, '*.wav'))):
            b = os.path.basename(p)
            if skip and re.search(skip, b):
                continue
            m = re.search(pat, b)
            if not m:
                continue
            g = m.groupdict()
            if g.get('num'):
                midi = octv(int(g['num']))
            else:
                midi = PC[g['n']] + (int(g['o']) + octv) * 12
            lay = layers.index(g['v']) if g.get('v') in layers else 0
            self.s.setdefault(lay, {}).setdefault(midi, []).append(p)
        self.nl = len(layers)
        self.cache = {}
        if not self.s:
            raise RuntimeError('no samples in ' + folder)

    def pick(self, midi, lay, rnd, spread=0):
        """nearest recorded pitch; spread>0 may take a neighbour so doubled players differ"""
        lay = min(self.s, key=lambda q: abs(q - lay))
        keys = sorted(self.s[lay], key=lambda q: abs(q - midi) + (.2 if q > midi else 0))
        k = keys[min(spread, len(keys) - 1)] if spread and abs(keys[min(spread, len(keys) - 1)] - midi) <= 5 else keys[0]
        p = self.s[lay][k][rnd.integers(len(self.s[lay][k]))]
        if p not in self.cache:
            self.cache[p] = Sample(p, k, lay, self.kind, True)
        return self.cache[p]


def _sustain(s, semis, n, rnd, skip=0.0, xf=.6):
    """n frames of a sustained recording; longer notes cross-fade between places in the held part"""
    k = 2 ** (semis / 12)
    x = _load(s.path)
    L = int((s.end - s.on) / k) - int(skip * SR)
    st = s.on + skip * SR * k
    if L >= n:
        return _read(x, st, n, k, _TAB)
    out = np.zeros((n, 2), 'f4')
    xf = min(int(xf * SR), L // 4)
    ls, le = int(L * .30), int(L * .90)
    w = np.sin(np.linspace(0, np.pi / 2, xf))[:, None].astype('f4')
    seg = _read(x, st, le, k, _TAB)
    seg[-xf:] *= w[::-1]
    out[:len(seg)] += seg
    pos = le - xf
    while pos < n:
        s0 = ls + int(rnd.integers(0, max(1, (le - ls) // 4)))
        seg = _read(x, st + s0 * k, le - s0, k, _TAB)
        seg[:xf] *= w
        seg[-xf:] *= w[::-1]
        c = min(len(seg), n - pos)
        out[pos:pos + c] += seg[:c]
        pos += len(seg) - xf
    return out


class Mix:
    """stereo loop (or one-shot) buffer with named buses"""

    def __init__(self, seconds, loop=True, seed=1, tail=0.0):
        self.n = int(round((seconds + (0 if loop else tail)) * SR))
        self.loop = loop
        self.bus = {}
        self.rnd = np.random.default_rng(seed)
        self.skip = False                               # True: the stems are taken from disk, nothing is played

    def b(self, name):
        if name not in self.bus:
            self.bus[name] = np.zeros((self.n, 2), 'f4')
        return self.bus[name]

    def add(self, name, y, t, gain=1.0, pan=0.0):
        """t in seconds; pan -1..1 (balance keeps the recording's own stereo image)"""
        if self.skip:
            return
        buf = self.b(name)
        if y.ndim == 1:
            y = np.repeat(y[:, None], 2, 1)
        g = np.array([gain * min(1, 1 - pan), gain * min(1, 1 + pan)], 'f4')
        i = int(round(t * SR))
        y = y * g
        if self.loop:
            i %= self.n
            p = 0
            while p < len(y):
                k = min(len(y) - p, self.n - i)
                buf[i:i + k] += y[p:p + k]
                p += k
                i = 0
        else:
            if i < 0:
                y, i = y[-i:], 0
            k = min(len(y), self.n - i)
            if k > 0:
                buf[i:i + k] += y[:k]

    # ------------------------------------------------------------- sustained note
    def sus(self, bus, inst, midi, t, dur, dyn=.6, end=None, arc=0.0, players=1, pan=0.0, width=.25, att=.06, rel=.35, legato=False, gain=1.0, human=.012, det=5, rng=26, src=0):
        """dyn: start level 0..1 (or list of (fraction, level)); end: end level; arc: extra swell in the middle;
        src: take recordings this many semitones higher and slow them down (dark, heavy colour)"""
        if self.skip:
            return
        r = self.rnd
        n = int((dur + rel) * SR)
        u = np.linspace(0, 1, 64)
        if isinstance(dyn, (list, tuple)):
            c = np.interp(u, [d[0] for d in dyn], [d[1] for d in dyn])
        else:
            c = np.linspace(dyn, dyn if end is None else end, 64) + arc * np.sin(np.pi * u)
        c = np.clip(c, 0, 1)
        for pl in range(players):
            cc = np.clip(c + r.normal(0, .015), 0, 1)
            pos = cc * (inst.nl - 1)
            lo, hi = int(np.floor(pos.min())), int(np.ceil(pos.max()))
            tot = np.zeros((n, 2), 'f4')
            off = r.normal(0, human)
            cents = r.normal(0, det) if players > 1 else r.normal(0, det * .4)
            for lay in range(lo, hi + 1):
                wl = np.clip(1 - np.abs(pos - lay), 0, 1)
                if wl.max() <= 0:
                    continue
                s = inst.pick(midi + src, lay, r, spread=pl % 3)
                sh = midi - s.midi + (cents - s.cents) / 100
                z = _sustain(s, sh, n, r, .09 if legato else 0.0)
                w = np.interp(np.linspace(0, 1, n), u, np.sin(wl * np.pi / 2))
                tot += z * (w[:, None] / s.rms).astype('f4')
            g = db((np.interp(np.linspace(0, 1, n), u, cc) - 1) * rng)
            a = int((att if not legato else max(att, .07)) * SR * r.uniform(.85, 1.2))
            g[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2
            q = int(rel * SR)
            g[-q:] *= np.cos(np.linspace(0, np.pi / 2, q)) ** 2
            tot *= (g * .1).astype('f4')[:, None]
            p = pan + (0 if players == 1 else width * (2 * pl / (players - 1) - 1))
            self.add(bus, tot, t + off, gain / np.sqrt(players), p)

    # ------------------------------------------------------------- short note
    def hit(self, bus, inst, midi, t, vel=.7, dur=None, players=1, pan=0.0, width=.25, gain=1.0, human=.006, det=4, rng=22):
        if self.skip:
            return
        r = self.rnd
        for pl in range(players):
            v = float(np.clip(vel + r.normal(0, .035), .02, 1))
            s = inst.pick(midi, int(round(v * (inst.nl - 1))), r, spread=pl % 2)
            sh = midi - s.midi + (r.normal(0, det) - s.cents) / 100
            z = s.audio(int(dur * SR) if dur else None, sh)
            if dur and len(z) >= int(dur * SR) - 1:
                q = min(len(z) // 2, int(.05 * SR))
                z[-q:] *= np.linspace(1, 0, q)[:, None] ** 1.5
            g = db((v - 1) * rng) * .1 / s.rms
            p = pan + (0 if players == 1 else width * (2 * pl / (players - 1) - 1))
            self.add(bus, z * np.float32(g), t + r.normal(0, human), gain / np.sqrt(players), p)


# ------------------------------------------------------------------ unpitched percussion
class Drum:
    """velocity-layered one-shots given as [(velocity, [files])]"""

    def __init__(self, groups):
        self.g = []
        for v, pats in groups:
            fs = []
            for p in pats:
                fs += sorted(glob.glob(os.path.join(VSCO, p)))
            if fs:
                self.g.append((v, fs))
        if not self.g:
            raise RuntimeError(f'no files for {groups}')
        self.c = {}

    def get(self, vel, rnd):
        v, fs = min(self.g, key=lambda q: abs(q[0] - vel))
        p = fs[rnd.integers(len(fs))]
        if p not in self.c:
            self.c[p] = Sample(p, 60, 0, 'short')
        return self.c[p]

    def play(self, mix, bus, t, vel=.8, semis=0.0, gain=1.0, pan=0.0, dur=None, human=.004, rng=26, rev=False):
        if mix.skip:
            return
        r = mix.rnd
        v = float(np.clip(vel + r.normal(0, .03), .02, 1))
        s = self.get(v, r)
        sh = semis + r.normal(0, .08)
        z = s.audio(int(dur * SR) if dur else None, sh)
        if dur and len(z) >= int(dur * SR) - 1:
            q = int(min(.25, dur * .4) * SR)
            z[-q:] *= np.linspace(1, 0, q)[:, None] ** 2
        g = db((v - 1) * rng) * .5 / s.peak
        if rev:
            z = z[::-1]
            t -= len(z) / SR
        mix.add(bus, z * np.float32(g), t + r.normal(0, human), gain, pan)


# ------------------------------------------------------------------ filters
@njit(cache=True)
def _svf(x, fc, q, mode):
    """state-variable filter with per-sample cutoff; mode 0 low 1 band 2 high"""
    n, ch = x.shape
    y = np.empty_like(x)
    for c in range(ch):
        a = b = 0.0
        for i in range(n):
            g = np.tan(np.pi * min(.45, fc[i] / 44100.0))
            k = 1.0 / q
            h = 1.0 / (1.0 + g * (g + k))
            v3 = x[i, c] - b
            v1 = h * a + g * h * v3
            v2 = b + g * h * a + g * g * h * v3
            a = 2 * v1 - a
            b = 2 * v2 - b
            y[i, c] = v2 if mode == 0 else (v1 if mode == 1 else x[i, c] - k * v1 - v2)
    return y


def svf(x, fc, q=.707, mode='lp'):
    x = np.atleast_2d(x.T).T.astype('f8')
    fc = np.broadcast_to(np.asarray(fc, 'f8'), (len(x),)).copy()
    return _svf(x, fc, q, {'lp': 0, 'bp': 1, 'hp': 2}[mode]).astype('f4')


def fft_eq(x, pts, loop=True):
    """zero-phase EQ given as [(Hz, dB)...], log-frequency interpolation; circular"""
    n = len(x)
    m = sfft.next_fast_len(n + SR, True) if not loop else n
    f = sfft.rfftfreq(m, 1 / SR)
    g = db(np.interp(np.log10(np.maximum(f, 5)), np.log10([p[0] for p in pts]), [p[1] for p in pts])).astype('f4')
    out = np.empty((n, 2), 'f4')
    for c in range(2):
        X = sfft.rfft(x[:, c].astype('f4'), m)
        X *= g
        out[:, c] = sfft.irfft(X, m)[:n]
    return out


# ------------------------------------------------------------------ reverb
_ir = {}


def ir(kind):
    """synthetic stereo impulse responses with frequency-dependent decay"""
    if kind in _ir:
        return _ir[kind]
    P = {'hall': dict(rt=[3.1, 2.9, 2.6, 2.3, 1.9, 1.35, .8], pre=.022, build=.035, L=4.5, hp=110, er=1.0),
         'huge': dict(rt=[5.5, 5.2, 4.6, 3.9, 3.0, 2.0, 1.0], pre=.04, build=.09, L=8, hp=90, er=.6),
         'room': dict(rt=[.9, .85, .8, .75, .65, .5, .35], pre=.008, build=.006, L=1.4, hp=140, er=1.6)}[kind]
    r = np.random.default_rng({'hall': 5, 'huge': 6, 'room': 7}[kind])
    n = int(P['L'] * SR)
    t = np.arange(n) / SR
    w = r.standard_normal((n, 2))
    w[:, 1] = .25 * w[:, 0] + np.sqrt(1 - .25 ** 2) * w[:, 1]
    W = np.fft.rfft(w, axis=0)
    f = np.fft.rfftfreq(n, 1 / SR)
    ctr = [125, 250, 500, 1000, 2000, 4000, 8000]
    lf = np.log2(np.maximum(f, 20) / 125)
    out = np.zeros((n, 2))
    for i, (c, rt) in enumerate(zip(ctr, P['rt'])):
        g = np.clip(1 - np.abs(lf - i), 0, 1)
        if i == 0:
            g = np.where(lf < 0, 1, g)
        if i == 6:
            g = np.where(lf > 6, np.clip(1 - (lf - 6) * .8, 0, 1), g)
        band = np.fft.irfft(W * g[:, None], n, axis=0)
        out += band * (10 ** (-3 * t / rt))[:, None]
    out *= (1 - np.exp(-t / P['build']))[:, None]
    e = np.zeros((n, 2))
    for k in range(26):
        d = .006 + .085 * (k / 26) ** 1.2 + r.uniform(0, .004)
        a = P['er'] * .9 * (1 - k / 32) * r.choice([-1, 1]) * np.sqrt((out[int(.05 * SR):int(.1 * SR)] ** 2).mean()) * 14
        p = r.uniform(-.8, .8)
        i = int(d * SR)
        e[i, 0] += a * np.sqrt((1 - p) / 2)
        e[i, 1] += a * np.sqrt((1 + p) / 2)
    e = sosfilt(butter(2, 5200, 'low', fs=SR, output='sos'), e, axis=0)
    h = np.concatenate([np.zeros((int(P['pre'] * SR), 2)), out + e])
    h = sosfilt(butter(2, P['hp'], 'high', fs=SR, output='sos'), h, axis=0)
    h /= np.sqrt((h ** 2).sum(0).mean())
    _ir[kind] = h.astype('f4')
    return _ir[kind]


_irf = {}
_two = ThreadPoolExecutor(2)


def _curve(m, pts):
    f = sfft.rfftfreq(m, 1 / SR)
    return db(np.interp(np.log10(np.maximum(f, 5)), np.log10([p[0] for p in pts]), [p[1] for p in pts])).astype('f4')


def space(x, eqs=(), kind=None, wet=0.0, dry=1.0, loop=True):
    """tone and hall in one go: x * dry + reverb(x) * wet after all EQ curves in eqs; circular for loops"""
    n = len(x)
    m = n if loop else sfft.next_fast_len(n + (len(ir(kind)) if kind else SR), True)
    G = np.full(m // 2 + 1, dry, 'f4')
    for p in eqs:
        G *= _curve(m, p)
    g = G / dry
    out = np.empty((n, 2), 'f4')

    def side(c):
        X = sfft.rfft(x[:, c].astype('f4'), m)
        if kind:
            k = (kind, m, c)
            if k not in _irf:
                h, hh = ir(kind), np.zeros(m, 'f4')
                for p in range(0, len(h), m):
                    q = h[p:p + m, c]
                    hh[:len(q)] += q
                _irf[k] = sfft.rfft(hh)
            H = _irf[k] * np.complex64(wet)
            H += dry
            X *= H
            X *= g
        else:
            X *= G
        out[:, c] = sfft.irfft(X, m)[:n]
    if kind:
        ir(kind)
    list(_two.map(side, (0, 1)))                       # left and right at the same time
    return out


def reverb(x, kind, loop=True):
    """convolution; for loops the tail wraps round"""
    return space(x, (), kind, 1.0, 1e-9, loop)


# ------------------------------------------------------------------ dynamics
@njit(cache=True)
def _comp(x, sr, thr, ratio, att, rel, knee):
    n = x.shape[0]
    g = np.empty(n)
    aa, ar = np.exp(-1 / (att * sr)), np.exp(-1 / (rel * sr))
    e = 0.0
    p = 0.0
    k2 = np.exp(-1 / (.01 * sr))
    for i in range(n):
        s = .5 * (x[i, 0] ** 2 + x[i, 1] ** 2)
        p = k2 * p + (1 - k2) * s
        l = 10 * np.log10(p + 1e-12)
        o = l - thr
        if o <= -knee / 2:
            r = 0.0
        elif o < knee / 2:
            r = (1 - 1 / ratio) * (o + knee / 2) ** 2 / (2 * knee)
        else:
            r = (1 - 1 / ratio) * o
        c = aa if r > e else ar
        e = c * e + (1 - c) * r
        g[i] = e
    return g


def compress(x, thr=-20, ratio=2.0, att=.03, rel=.25, knee=8, loop=True, makeup=0.0):
    y = np.concatenate([x[-3 * SR:], x]) if loop and len(x) > 3 * SR else x
    g = _comp(y.astype('f8'), SR, thr, ratio, att, rel, knee)[len(y) - len(x):]
    return (x * db(makeup - g)[:, None]).astype('f4'), float(g.max()), float(g.mean())


@njit(cache=True)
def _smin(p, w):
    """sliding minimum over w samples (monotonic queue)"""
    n = len(p)
    o = np.empty(n)
    q = np.empty(n, np.int64)
    h = t = 0
    for i in range(n):
        while t > h and p[q[t - 1]] >= p[i]:
            t -= 1
        q[t] = i
        t += 1
        if q[h] <= i - w:
            h += 1
        o[i] = p[q[h]]
    return o


def true_peak(x):
    from scipy.signal import resample_poly
    m = 0.0
    for i in range(0, len(x), SR * 10):
        s = x[max(0, i - 200):i + SR * 10 + 200]
        m = max(m, float(np.abs(resample_poly(s, 4, 1, axis=0)).max()))
    return m


def peaks(y):
    """highest inter-sample peak (four times oversampled) at every sample"""
    from scipy.signal import resample_poly
    up = np.empty(len(y), 'f4')
    H = SR * 8
    for i in range(0, len(y), H):
        a0 = max(0, i - 64)
        u = np.abs(resample_poly(y[a0:i + H + 64], 4, 1, axis=0)).max(1)[(i - a0) * 4:]
        k = min(H, len(y) - i)
        up[i:i + k] = u[:k * 4].reshape(-1, 4).max(1)
    return up


def limit(x, up, ceil_db=-1.5, look=.004, rel=.08, loop=True):
    """look-ahead limiter; up = peaks(x)"""
    c = db(ceil_db)
    pad = SR if loop else 0
    y = np.concatenate([x[-pad:], x, x[:pad]]) if loop else x
    up = np.concatenate([up[-pad:], up, up[:pad]]) if loop else up
    need = np.minimum(1, c / np.maximum(up.astype('f8'), 1e-9))
    L = int(look * SR)
    m = _smin(need, 2 * L)
    m = np.concatenate([m[L:], np.full(L, m[-1])])     # centre the window
    # release smoothing in log domain, then a short average for a click-free attack
    lg = np.log(m)
    a = np.exp(-1 / (rel * SR))
    out = _rel(lg, a)
    k = np.hanning(L + 2)[1:-1]
    g = np.exp(np.convolve(np.pad(out, L, mode='edge'), k / k.sum(), 'same')[L:-L])
    g = np.minimum(g, 1)
    z = (y * g[:, None])[pad:len(y) - pad if pad else None]
    return z.astype('f4'), float(20 * np.log10(g.min()))


@njit(cache=True)
def _rel(x, a):
    y = np.empty_like(x)
    s = 0.0
    for i in range(len(x)):
        s = min(x[i], a * s + (1 - a) * x[i])
        y[i] = s
    return y


def lufs(x):
    import pyloudnorm
    return float(pyloudnorm.Meter(SR).integrated_loudness(x.astype('f8')))


def master(x, loop=True, target=-16.0, eq=None, thr=-22, ratio=1.8, ceil_db=-1.9, sat=.0):
    x = x - x.mean(0)
    n = len(x)
    # rumble filter and tone in the frequency domain (circular)
    base = [(5, -40), (22, -18), (32, 0)]
    x = fft_eq(x, base + (eq or [(1000, 0)]) + [(20000, (eq or [(0, 0)])[-1][1])], loop)
    x *= db(-20 - lufs(x))
    if sat:
        x = np.tanh(x * db(sat)) / db(sat)
    x, gmax, gavg = compress(x, thr, ratio, .025, .3, 10, loop)
    up = peaks(np.concatenate([x[-64:], x, x[:64]]) if loop else x)
    up = up[64:-64] if loop else up
    g = target - lufs(x)
    for _ in range(4):                                 # always from the same mix, only the gain in front of the limiter changes
        y, gr = limit(x * np.float32(db(g)), up * np.float32(db(g)), ceil_db, loop=loop)
        l = lufs(y)
        if abs(l - target) < .1:
            break
        g += target - l
    return y.astype('f4'), dict(lufs=round(l, 2), tp=round(float(20 * np.log10(true_peak(y))), 2), comp_max=round(gmax, 1), comp_avg=round(gavg, 1), lim=round(gr, 1))


def to48(y, loop=True):
    """44.1 -> 48 kHz; the FFT method treats the buffer as a circle, so loops stay closed"""
    n = int(round(len(y) * 48000 / SR))
    if loop:
        return resample(y.astype('f8'), n, axis=0).astype('f4')
    from scipy.signal import resample_poly
    return resample_poly(y.astype('f8'), 160, 147, axis=0)[:n].astype('f4')
