"""Prosody transplant: the sounds (accent, timbre) of one recording with the timing, melody
and vocal effort of another recording of the same sentence.

Used for the eastern voices: Kokoro can speak accented phonemes but cannot shout; Pocket TTS
can shout but not with an accent. Both read the line, the two readings are aligned with
dynamic time warping and WORLD resynthesises the accented one with the shouted prosody."""
import warnings
import numpy as np
from numba import njit
from scipy.signal import resample_poly
from scipy.fft import dct

warnings.filterwarnings('ignore')
FP = 5.0


def _smooth(x, n):
    w = np.hanning(n + 2)[1:-1]
    return np.convolve(np.pad(x, n, mode='edge'), w / w.sum(), 'same')[n:-n]


def _mel(sr, nfft, m, lo=80, hi=7600):
    f = lambda h: 2595 * np.log10(1 + h / 700)
    g = lambda z: 700 * (10 ** (z / 2595) - 1)
    e = g(np.linspace(f(lo), f(hi), m + 2))
    q = np.fft.rfftfreq(nfft, 1 / sr)
    return np.stack([np.clip(np.minimum((q - e[i]) / (e[i + 1] - e[i]), (e[i + 2] - q) / (e[i + 2] - e[i + 1])), 0, None) for i in range(m)])


def feats(x, sr):
    h, w = int(sr * FP / 1000), int(.025 * sr)
    n = 1024
    y = np.pad(np.append(x[0], x[1:] - .95 * x[:-1]), (w // 2, w))
    k = len(x) // h + 1
    F = np.stack([y[i * h:i * h + w] * np.hanning(w) for i in range(k)])
    S = np.abs(np.fft.rfft(F, n)) ** 2
    L = np.log(S @ _mel(sr, n, 32).T + 1e-7)
    e = np.log(S.sum(1) + 1e-7)
    c = dct(L, axis=1, norm='ortho')[:, 1:14]
    on = e > np.log(np.exp(e).max()) - 9
    c = (c - c[on].mean(0)) / (c[on].std(0) + 1e-6)
    d = np.gradient(c, axis=0) * 3
    en = (e - e[on].mean()) / (e[on].std() + 1e-6)
    return np.concatenate([c, .6 * d, 1.5 * np.clip(en, -3, 3)[:, None]], 1)


@njit(cache=True)
def _dtw(D):
    n, m = D.shape
    C = np.full((n, m), 1e12)
    B = np.zeros((n, m), np.int8)
    for i in range(n):
        for j in range(m):
            if i == 0 and j == 0:
                C[0, 0] = D[0, 0]
                continue
            best, b = 1e12, 0
            if i and j and C[i - 1, j - 1] + 1.0 * D[i, j] < best:
                best, b = C[i - 1, j - 1] + D[i, j], 1
            # steps that skip pay for both frames, which keeps local rates between 1/3 and 3
            if i > 1 and j and C[i - 2, j - 1] + .9 * (D[i - 1, j] + D[i, j]) < best:
                best, b = C[i - 2, j - 1] + .9 * (D[i - 1, j] + D[i, j]), 2
            if j > 1 and i and C[i - 1, j - 2] + .9 * (D[i, j - 1] + D[i, j]) < best:
                best, b = C[i - 1, j - 2] + .9 * (D[i, j - 1] + D[i, j]), 3
            if i > 2 and j and C[i - 3, j - 1] + 1.1 * (D[i - 2, j] + D[i - 1, j] + D[i, j]) < best:
                best, b = C[i - 3, j - 1] + 1.1 * (D[i - 2, j] + D[i - 1, j] + D[i, j]), 4
            if j > 2 and i and C[i - 1, j - 3] + 1.1 * (D[i, j - 2] + D[i, j - 1] + D[i, j]) < best:
                best, b = C[i - 1, j - 3] + 1.1 * (D[i, j - 2] + D[i, j - 1] + D[i, j]), 5
            C[i, j] = best
            B[i, j] = b
    i, j = n - 1, m - 1
    P = [(i, j)]
    while i > 0 or j > 0:
        b = B[i, j]
        if b == 1:
            i, j = i - 1, j - 1
        elif b == 2:
            i, j = i - 2, j - 1
        elif b == 3:
            i, j = i - 1, j - 2
        elif b == 4:
            i, j = i - 3, j - 1
        elif b == 5:
            i, j = i - 1, j - 3
        else:
            break
        P.append((i, j))
    return P[::-1], C[n - 1, m - 1] / (n + m)


def transplant(a, b, sr, pitch=.85, eff=.8, f1=1.08, formant=1.02, energy=.7, rough=.0, breath=.0, seed=0):
    """a: sounds, b: prosody (both mono at sr, trimmed). returns (audio, alignment cost)"""
    import pyworld as pw
    fa, fb = feats(a, sr), feats(b, sr)
    D = np.sqrt(((fa[:, None] - fb[None]) ** 2).mean(-1))
    P, cost = _dtw(D.astype('f8'))
    P = np.array(P)
    n = len(fb)
    pos = np.interp(np.arange(n), P[:, 1], P[:, 0])
    pos = np.maximum.accumulate(_smooth(pos, 7))
    A = []
    for x in (a, b):
        x = np.asarray(x, 'f8')
        f0, t = pw.harvest(x, sr, f0_floor=60, f0_ceil=620, frame_period=FP)
        f0 = pw.stonemask(x, f0, t, sr)
        A.append((f0, pw.cheaptrick(x, f0, t, sr), pw.d4c(x, f0, t, sr)))
    (qa, sa, pa), (qb, sb, pb) = A
    n = min(n, len(qb))
    pos = np.clip(pos[:n], 0, len(qa) - 1.001)
    i = pos.astype(int)
    w = (pos - i)[:, None]
    sp = np.exp((1 - w) * np.log(sa[i] + 1e-16) + w * np.log(sa[i + 1] + 1e-16))
    ap = (1 - w) * pa[i] + w * pa[i + 1]
    v = qa[np.round(pos).astype(int)] > 0
    vb = qb[:n] > 0
    if vb.sum() < 5:
        return None, 9.9
    lf = np.interp(np.arange(n), np.where(vb)[0], np.log(qb[:n][vb]))
    lf = _smooth(lf, 3)
    f0 = np.where(v, np.exp(lf) * pitch, 0.0)
    # effort: difference of the long-term spectra, smoothed over an octave
    F = np.linspace(0, sr / 2, sp.shape[1])
    La = np.log(sp[v]).mean(0) if v.any() else np.log(sp).mean(0)
    Lb = np.log(sb[:n][vb] + 1e-16).mean(0)
    g = np.geomspace(90, sr / 2, 160)
    e = _smooth(np.interp(g, F, Lb - La), 31)
    e -= np.interp(700, g, e)
    sp = sp * np.exp(eff * np.clip(np.interp(F, g, e), -2.8, 2.8))[None]
    # first formant up, slightly shorter tract
    k = np.clip(1 - (F - 700) / 1300, 0, 1)
    G = F / formant / (1 + (f1 - 1) * k)
    q = G / F[1]
    j = np.clip(q.astype(int), 0, len(F) - 2)
    u = np.clip(q - j, 0, 1)
    ls = np.log(sp + 1e-16)
    sp = np.exp(ls[:, j] * (1 - u) + ls[:, j + 1] * u)
    # energy contour of the shout
    ea, eb = .5 * np.log(sp.sum(1) + 1e-12), .5 * np.log(sb[:n].sum(1) + 1e-12)
    d = _smooth((eb - eb.max()) - (ea - ea.max()), 9)
    sp = sp * np.exp(2 * energy * np.clip(d, -1.6, 1.6))[:, None]
    if breath:
        ap = np.clip(ap + np.clip((F - 1500) / 3000, 0, 1)[None] * breath * (1 - ap), 0, 1)
    z = pw.synthesize(f0, np.ascontiguousarray(sp), np.ascontiguousarray(ap), sr, FP)
    if rough:
        r = np.random.default_rng(seed)
        up = np.interp(np.arange(len(z)) / sr * 1000 / FP, np.arange(n), f0)
        ph = np.cumsum(up) / sr
        fl = _smooth(r.standard_normal(len(z) // 200 + 8), 5)
        fl = np.clip(.55 + .3 * np.interp(np.arange(len(z)) / 200, np.arange(len(fl)), fl) / (fl.std() + 1e-9), 0, 1)
        z = z * (1 - rough * fl * (.5 + .5 * np.cos(np.pi * ph)) * (up > 0))
    return (z / (np.abs(z).max() + 1e-9) * .9).astype('f4'), float(cost)
