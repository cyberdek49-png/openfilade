"""Expressive control of Kokoro from inside the network (needs the two halves made by split_kokoro.py).

plain()   normal speech with small changes of pitch, range, vowel length and pauses
follow()  the same voice and the same sounds, but rhythm, melody and loudness contour of another
          recording of the sentence (a shout by Pocket TTS). Both readings are aligned, the phoneme durations and the
          f0 track of the network are replaced, and the network speaks the line again.
No vocoder and no time-stretching is applied to the voice, so it stays clean."""
import os
import threading
import numpy as np
from scipy.signal import fftconvolve

from engines import MODELS, Kokoro, _session
from transplant import FP, _dtw, _smooth, feats

SR, HOP = 24000, 600
DUR, F0, EN = '/Round_output_0', '/If_output_0', '/If_1_output_0'
VOW = set('AIOQWYaeiouæɑɒɔəɚɛɜɪʊʌɐᵻᵊ')


class Native(Kokoro):
    def __init__(self):
        super().__init__()
        self.s = None                                            # the complete model is not needed any more
        self.mem = threading.local()                             # last calm reading, one per worker thread
        d = os.path.join(MODELS, 'kokoro-split')
        self.P, self.D = _session(os.path.join(d, 'kokoro_prosody.onnx')), _session(os.path.join(d, 'kokoro_voice.onnx'))

    def plan(self, ph, blend, speed=1.0, row=None):
        kept = [c for c in ph if c in self.tok]
        ids = np.array([[0] + [self.tok[c] for c in kept] + [0]], 'i8')
        st = self.style(blend, min(509, len(kept) - 1 if row is None else row))[None]
        d, f, n = self.P.run(None, {'tokens': ids, 'style': st, 'speed': np.array([speed], 'f4')})
        p = dict(ids=ids, st=st, d=np.maximum(1, d.ravel()), f=f.ravel().astype('f8'), n=n.ravel().astype('f8'), ph=kept)
        d = p['d'].copy()                                        # less silence before and after the words
        d[0], d[-1] = min(d[0], 4), min(d[-1], 6)
        i = next((i for i, c in enumerate(kept) if c not in ' ,.!?…—;:"ˈˌ'), 0)
        if kept[i] not in VOW:                                   # the first consonant is easily too short: 'shells' would become 'ells', 'give' 'if'
            d[i + 1] = max(d[i + 1], 4 if kept[i] in 'ʃsfθʧ' else 3)
        return self.retime(p, d)

    def voice(self, p):
        a = self.D.run(None, {'tokens': p['ids'], 'style': p['st'], DUR: p['d'][None].astype('f4'), F0: p['f'][None].astype('f4'), EN: p['n'][None].astype('f4')})[0].ravel()
        e = np.cumsum(p['d']) * HOP
        s = np.concatenate([[0], e[:-1]])
        return a.astype('f4'), list(zip(s[1:-1].astype(int), e[1:-1].astype(int))), p['ph']

    @staticmethod
    def retime(p, d2):
        """new durations (frames of 25 ms); f0 and energy tracks are stretched phoneme by phoneme"""
        d2 = np.maximum(1, np.round(d2)).astype(int)
        a = np.concatenate([[0], np.cumsum(p['d'])]) * 2
        b = np.concatenate([[0], np.cumsum(d2)]) * 2
        t = np.interp(np.arange(b[-1]) + .5, b, a) - .5
        n0 = np.clip(np.round(t).astype(int), 0, len(p['f']) - 1)
        v = p['f'] > 45
        lf = np.interp(np.arange(len(v)), np.where(v)[0], np.log2(p['f'][v])) if v.any() else np.zeros(len(v))
        f = np.where(v[n0], 2 ** np.interp(t, np.arange(len(v)), lf), 0)
        return dict(p, d=d2.astype('f8'), f=f, n=np.interp(t, np.arange(len(p['n'])), p['n']))

    @staticmethod
    def pitch(p, semis=0.0, rng=1.0, end=0.0, energy=0.0):
        """end: extra semitones that build up over the last third (negative = falling, settled)"""
        f = p['f'].copy()
        v = f > 45
        if v.any():
            l = np.log2(f[v])
            m = np.median(l)
            x = np.where(v)[0]
            u = np.clip((x - x[0]) / max(1, x[-1] - x[0]) * 3 - 2, 0, 1)
            f[v] = 2 ** (m + (l - m) * rng + semis / 12 + end / 12 * u)
        n = np.where(p['n'] > 0, p['n'] + energy, p['n'])
        return dict(p, f=f, n=n)

    @staticmethod
    def pauses(p, frames):
        """at least `frames` x 25 ms of silence between sentences inside a line"""
        d = p['d'].copy()
        ph = p['ph']
        for i, c in enumerate(ph):
            if c in '.!?…' and any(q not in ' .!?…,' for q in ph[i + 1:]):
                d[i + 1] = max(d[i + 1], frames)                 # +1: the leading pad token
        return Native.retime(p, d)

    def plain(self, ph, blend, speed=1.0, row=None, semis=0.0, rng=1.0, end=0.0, energy=0.0, pause=5, vowel=1.0):
        p = self.plan(ph, blend, speed, row)
        if vowel != 1:
            p = self.retime(p, np.array([p['d'][0]] + [x * (vowel if c in VOW else 1) for c, x in zip(p['ph'], p['d'][1:-1])] + [p['d'][-1]]))
        if pause:
            p = self.pauses(p, pause)
        return self.voice(self.pitch(p, semis, rng, end, energy))

    def follow(self, ph, blend, shout, speed=1.05, row=None, target=None, ratio=.85, depth=1.0, rate=1.0, tilt=.7, loud=.6, keep=.12):
        """shout: donor audio at 24 kHz, trimmed. target: wanted median pitch in Hz (else ratio x donor).
        depth: 0..1 how much of the donor's melody; rate: 0..1 how much of its rhythm; tilt: share of its brightness"""
        import pyworld as pw
        key = (ph, str(blend), round(speed, 3), row)
        last = getattr(self.mem, 'last', None)
        if last is None or last[0] != key:
            p = self.pauses(self.plan(ph, blend, speed, row), 4)
            last = self.mem.last = (key, p, self.voice(p)[0])
        _, p, a = last
        e = np.convolve(np.abs(a), np.ones(240) / 240, 'same')
        on = np.where(e > e.max() * .02)[0]
        o0, o1 = max(0, on[0] - 120), min(len(a), on[-1] + 240)
        fa, fb = feats(a[o0:o1], SR), feats(shout, SR)
        P, cost = _dtw(np.sqrt(((fa[:, None] - fb[None]) ** 2).mean(-1)).astype('f8'))
        P = np.array(P)
        k = SR * FP / 1000
        # phoneme boundaries of the calm reading -> times in the shout
        edge = np.concatenate([[0], np.cumsum(p['d'])]) * HOP
        ta, tb = P[:, 0] * k + o0, P[:, 1] * k
        ua, ix = np.unique(ta, return_index=True)
        tb = np.maximum.accumulate(tb[ix])
        y = np.interp(edge, ua, tb)
        d = np.diff(y) / HOP
        d0 = p['d']
        d = rate * d + (1 - rate) * d0
        d[0], d[-1] = min(d0[0], 3), max(3, d0[-1])
        lo, hi = np.maximum(1, d0 * .5), np.maximum(2, d0 * 2.1)
        c = np.array(['#'] + p['ph'] + ['#'])
        soft = np.isin(c, list(' ,.!?…—;:#'))
        hi = np.where(soft, np.maximum(hi, 9), hi)
        i1 = int(np.argmax(~soft))                               # the first sound keeps its full length: a shout often swallows it, and then 'shells' becomes 'ells'
        lo[i1], hi[i1] = d0[i1], max(hi[i1], d0[i1])
        d = np.clip(d, np.where(soft, 1, lo), hi)
        r = np.maximum(1, np.floor(d + .5))                      # rounding error is carried on
        err = 0.0
        for i in range(len(d)):
            q = max(1, int(np.floor(d[i] + err + .5)))
            err += d[i] - q
            r[i] = q
        q = self.retime(p, r)
        # melody of the shout at the new times
        x = shout.astype('f8')
        f0, t = pw.harvest(x, SR, f0_floor=70, f0_ceil=640, frame_period=FP)
        f0 = pw.stonemask(x, f0, t, SR)
        v = f0 > 0
        info = dict(cost=round(float(cost), 2))
        if v.sum() > 6:
            lf = _smooth(np.interp(np.arange(len(v)), np.where(v)[0], np.log2(f0[v])), 5)
            med = np.median(lf[v])
            new = np.concatenate([[0], np.cumsum(r)]) * HOP
            old = np.interp(np.arange(2 * int(r.sum())) * HOP / 2 + HOP / 4, new, y)
            m = np.interp(old / k, np.arange(len(lf)), lf)
            goal = np.log2(target) if target else med + np.log2(ratio)
            w = q['f'] > 45
            own = np.log2(np.where(w, q['f'], 1))
            om = np.median(own[w]) if w.any() else 0
            z = goal + depth * np.clip(m - med, -.75, .6) + (1 - depth) * (own - om)
            q['f'] = np.where(w, 2 ** z, 0)
            info['f0'] = round(float(2 ** np.median(z[w]))) if w.any() else 0
            # loudness contour
            es = np.log(np.convolve(shout ** 2, np.hanning(960) / 480, 'same')[::int(k)] + 1e-7) / 2
            ea = np.log(np.convolve(a ** 2, np.hanning(960) / 480, 'same')[::int(k)] + 1e-7) / 2
            ao = np.interp(np.arange(2 * int(r.sum())) * HOP / 2 + HOP / 4, new, edge)
            de = _smooth(np.interp(old / k, np.arange(len(es)), es - es.max()) - np.interp(ao / k, np.arange(len(ea)), ea - ea.max()), 9)
            env = loud * np.clip(de, -.9, 1.1)
            i2 = int(new[i1 + 1] / HOP * 2) + 1                  # and its loudness
            env[:i2] = np.maximum(env[:i2], 0)
            q['n'] = np.where(q['n'] > 0, q['n'] + 1.5 + 1.5 * env, q['n'])
        z, marks, kept = self.voice(q)
        if v.sum() > 6:
            g = np.interp(np.arange(len(z)), np.arange(len(env)) * HOP / 2 + HOP / 4, env)
            z = z * np.exp(g - g.max())
            if tilt:
                z = self.brighten(z, shout, tilt)
        return (z / (np.abs(z).max() + 1e-9) * .9).astype('f4'), info, marks, kept

    @staticmethod
    def brighten(z, ref, amount, top=10.0):
        """linear-phase filter towards the long-term spectrum of the reference, smoothed over an octave"""
        n = 1024

        def lt(x):
            h = np.hanning(n)
            S = np.stack([np.abs(np.fft.rfft(x[i:i + n] * h)) ** 2 for i in range(0, max(1, len(x) - n), n // 2)])
            e = S.sum(1)
            return np.log(S[e > e.max() * .02].mean(0) + 1e-10)
        F = np.fft.rfftfreq(n, 1 / SR)
        g = np.geomspace(120, SR / 2, 160)
        d = _smooth(np.interp(g, F, lt(ref) - lt(z)), 41)
        d -= np.interp(600, g, d)
        d = np.clip(amount * d / 2, -.35, top / 8.686)
        H = np.exp(np.interp(F, g, d) * np.clip((F - 60) / 100, 0, 1))
        h = np.fft.irfft(H, n)
        h = np.roll(h, n // 2) * np.hanning(n)
        return fftconvolve(z, h, 'same').astype('f4')


def tilt_eq(z, db, f0=700.0, f1=3500.0):
    """gentle presence slope: +db between f0 and f1, flat above"""
    n = 1024
    F = np.fft.rfftfreq(n, 1 / SR)
    H = 10 ** (db / 20 * np.clip(np.log2(np.maximum(F, 1) / f0) / np.log2(f1 / f0), -.3, 1))
    h = np.roll(np.fft.irfft(H, n), n // 2) * np.hanning(n)
    return fftconvolve(z, h, 'same').astype('f4')
