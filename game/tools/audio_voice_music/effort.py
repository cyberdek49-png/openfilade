"""Vocal-effort transform: turns a calm synthetic voice into a pushed or shouted one.

What changes when a person shouts: pitch rises 4-9 semitones, the jaw opens (first
formant up), the glottal pulse sharpens (more energy at 1-4 kHz), vowels get longer
and consonants shorter, and the voice gets a little rough. WORLD (pyworld, MIT) is
used for analysis and resynthesis.
"""
import warnings
import numpy as np

warnings.filterwarnings('ignore')
VOW = set('AIOQWYaeiouæɑɒɔəɚɛɜɪʊʌɐᵻᵊɨː')


def _smooth(x, n):
    if n < 2:
        return x
    w = np.hanning(n + 2)[1:-1]
    return np.convolve(np.pad(x, n, mode='edge'), w / w.sum(), 'same')[n:-n]


def effort(x, sr, semis=0.0, rng=1.0, f1=1.0, formant=1.0, tilt=0.0, vowel=1.0, cons=1.0, marks=None, phones=None, rough=0.0, jitter=0.0,
           breath=0.0, plateau=0.0, hold=0.0, seed=0):
    """semis: pitch shift; rng: pitch range factor; f1: first-formant raise; formant: overall
    vocal-tract scaling (>1 = smaller head); tilt: dB per 3 octaves above 500 Hz; vowel/cons:
    duration factors by phoneme (needs marks+phones from Kokoro); rough: period doubling 0-1;
    plateau: 0-1 pulls the contour towards its top like a sustained yell; hold: extra stretch of the last vowel"""
    import pyworld as pw
    rnd = np.random.default_rng(seed)
    y = np.asarray(x, 'f8')
    fp = 5.0
    f0, t = pw.harvest(y, sr, f0_floor=55, f0_ceil=520, frame_period=fp)
    f0 = pw.stonemask(y, f0, t, sr)
    sp = pw.cheaptrick(y, f0, t, sr)
    ap = pw.d4c(y, f0, t, sr)
    n = len(f0)
    # ---- time map
    if marks is not None and (vowel != 1 or cons != 1 or hold):
        rate = np.ones(n)
        vi = [i for i, p in enumerate(phones) if p in VOW]
        last = vi[-1] if vi else -1
        for i, (p, (a, b)) in enumerate(zip(phones, marks)):
            fa, fb = int(a / sr * 1000 / fp), int(b / sr * 1000 / fp)
            r = vowel if p in VOW else (cons if p not in ' ,.!?…—;:' else 1.0)
            if i == last and hold:
                r *= 1 + hold
            rate[fa:fb] = r
        rate = _smooth(rate, 7)
        pos = np.concatenate([[0], np.cumsum(rate)])[:n]
        m = int(pos[-1])
        src = np.interp(np.arange(m), pos, np.arange(n))
        i0 = np.clip(src.astype(int), 0, n - 2)
        fr = (src - i0)[:, None]
        v = f0 > 0
        lf = np.interp(np.arange(n), np.where(v)[0], np.log(f0[v])) if v.any() else np.zeros(n)
        f0n = np.exp(np.interp(src, np.arange(n), lf)) * (v[np.clip(np.round(src).astype(int), 0, n - 1)])
        sp = np.exp((1 - fr) * np.log(sp[i0]) + fr * np.log(sp[i0 + 1]))
        ap = (1 - fr) * ap[i0] + fr * ap[i0 + 1]
        f0 = f0n
        n = m
    # ---- pitch
    v = f0 > 0
    if v.any():
        lf = np.log2(f0[v])
        med = np.median(lf)
        d = (lf - med) * rng
        if plateau:
            top = np.percentile(d, 85)
            d = d + plateau * (top - d) * (d < top)
        lf = med + d + semis / 12
        if jitter:
            lf = lf + _smooth(rnd.standard_normal(len(lf)), 3) * jitter * 0.05
        f0 = f0.copy()
        f0[v] = 2 ** lf
    # ---- envelope: formants and tilt
    F = np.linspace(0, sr / 2, sp.shape[1])
    if f1 != 1 or formant != 1:
        G = F / formant
        k = np.clip(1 - (F - 700) / 1300, 0, 1)      # full first-formant raise below 700 Hz, gone at 2 kHz
        G = G / (1 + (f1 - 1) * k)
        lsp = np.log(sp + 1e-16)
        idx = G / F[1]
        a = np.clip(idx.astype(int), 0, len(F) - 2)
        w = np.clip(idx - a, 0, 1)
        sp = np.exp(lsp[:, a] * (1 - w) + lsp[:, a + 1] * w)
    if tilt:
        o = np.log2(np.clip(F, 180, 7000) / 500) / 3
        sp = sp * 10 ** (tilt * o / 10)[None]
    if breath:
        b = np.clip((F - 1500) / 3000, 0, 1) * breath
        ap = np.clip(ap + b[None] * (1 - ap), 0, 1)
    z = pw.synthesize(f0, np.ascontiguousarray(sp), np.ascontiguousarray(ap), sr, fp)
    # ---- roughness: period doubling + slow flutter follows the pitch
    if rough:
        up = np.interp(np.arange(len(z)) / sr * 1000 / fp, np.arange(n), np.where(f0 > 0, f0, 0))
        ph = np.cumsum(up) / sr
        fl = _smooth(rnd.standard_normal(len(z) // 200 + 8), 5)
        fl = np.interp(np.arange(len(z)) / 200, np.arange(len(fl)), fl)
        fl = np.clip(0.55 + 0.6 * fl / (np.std(fl) + 1e-9) * 0.5, 0, 1)
        z = z * (1 - rough * fl * (0.5 + 0.5 * np.cos(np.pi * ph * 1.0)) * (up > 0))
    return (z / (np.abs(z).max() + 1e-9) * 0.9).astype('f4')
