"""The OpenFilade score (original music, composed as code).

All tracks share one five-note motif: scale degrees 1 - 2 - b3 - 2 - low 5
(D . . E F | E . A .), first heard complete in the menu theme."""
import os

import numpy as np

from band import drum, inst
from orch import SR, Mix, compress, db, master, note, save_meta, space


def N(x):
    return note(x) if isinstance(x, str) else x


def _smooth(k):
    for p in (2, 3, 5, 7):
        while k % p == 0:
            k //= p
    return k == 1


class Piece:
    def __init__(self, name, bpm, bars, beats=4, loop=True, tail=0.0, seed=1):
        self.name, self.bpm, self.bars, self.beats, self.loop = name, bpm, bars, beats, loop
        self.sec = bars * beats * 60.0 / bpm
        if loop:                                        # a length that is quick to transform and a whole number of samples at 48 kHz too; the tempo gives way by a fraction of a per cent
            k = round(self.sec * SR / 147)
            while not _smooth(k):
                k += 1
            self.sec = k * 147 / SR
        self.q = self.sec / (bars * beats)
        self.m = Mix(self.sec, loop, seed, tail)
        self.r = self.m.rnd
        d = os.environ.get('OPENFILADE_STEMS')
        self.stems = os.path.join(d, name) if d else None
        self.m.skip = bool(self.stems and os.path.isdir(self.stems) and os.environ.get('OPENFILADE_REMIX'))

    def t(self, bar, beat=0.0):
        return ((bar - 1) * self.beats + beat) * self.q

    # -- writing helpers ------------------------------------------------------
    def pad(self, bus, ins, notes, bar, beats, dyn=.4, beat=0.0, **k):
        for n in ([notes] if isinstance(notes, (str, int)) else notes):
            self.m.sus(bus, inst(ins), N(n), self.t(bar, beat), beats * self.q, dyn, **k)

    def line(self, bus, ins, seq, bar, dyn=.6, tr=0, shape=None, arc=.05, legato=True, stretch=1.0, **k):
        """seq: [(beat, length, note[, dyn offset])]; shape: phrase dynamics as [(beat, level)]"""
        for i, s in enumerate(seq):
            b, l, n = s[:3]
            if n is None:
                continue
            d = dyn if shape is None else float(np.interp(b, [p[0] for p in shape], [p[1] for p in shape]))
            e = d if shape is None else float(np.interp(b + l, [p[0] for p in shape], [p[1] for p in shape]))
            if len(s) > 3:
                d, e = d + s[3], e + s[3]
            first = i == 0 or (seq[i - 1][0] + seq[i - 1][1] < b - .05)
            ov = .09 if (i + 1 < len(seq) and legato) else 0
            self.m.sus(bus, inst(ins), N(n) + tr, self.t(bar, b * stretch), l * stretch * self.q + ov, d, end=e, arc=arc if l * stretch >= 2 else .02,
                       legato=legato and not first, **k)

    def ost(self, bus, ins, pat, bars, step, vel=.6, acc=None, tr=0, dur=None, **k):
        """repeats a pattern of notes (None = rest) on a grid of `step` beats over the given bars"""
        n = int(round(self.beats / step))
        for bi, bar in enumerate(bars):
            for i in range(n):
                p = pat[(bi * n + i) % len(pat)]
                if p is None:
                    continue
                v = vel(bar + i / n) if callable(vel) else vel
                v *= acc[i % len(acc)] if acc else 1
                for x in (p if isinstance(p, (list, tuple)) else [p]):
                    self.m.hit(bus, inst(ins), N(x) + tr, self.t(bar, i * step), v, dur=dur, **k)

    def dr(self, bus, name, bar, beat=0.0, vel=.8, **k):
        drum(name).play(self.m, bus, self.t(bar, beat), vel, **k)

    def big(self, bar, beat=0.0, vel=.9, sub=.7, gain=1.0, pan=0.0):
        """layered cinematic drum: skin, low octave, bass drum, and a slowed bass drum underneath"""
        self.dr('drums', 'giant', bar, beat, vel, semis=-4, gain=.75 * gain, pan=pan)
        self.dr('drums', 'giant', bar, beat, vel * .95, semis=-9, gain=.8 * gain, pan=-pan)
        self.dr('drums', 'bdrum', bar, beat, vel * .9, gain=.55 * gain, dur=1.6)
        if sub:
            self.dr('sub', 'bdrum', bar, beat, vel, semis=-11, gain=.6 * sub * gain, dur=2.4)

    def roll(self, bus, name, bar, beat, beats, v0, v1, div=8, curve=1.6, **k):
        """hand-made roll with a crescendo"""
        n = int(beats * div)
        for i in range(n):
            u = i / max(1, n - 1)
            self.dr(bus, name, bar, beat + i / div, v0 + (v1 - v0) * u ** curve, human=.007, **k)

    def swell(self, bar, beat, beats, level=.8, gain=1.0):
        """suspended-cymbal crescendo that peaks exactly on the given beat"""
        if self.m.skip:
            return
        d = drum('cym_swell').get(level, self.r)
        z = d.audio()
        e = np.sqrt(np.convolve((z.mean(1) ** 2), np.ones(2205) / 2205, 'same'))
        pk = int(np.argmax(e))
        L = int(beats * self.q * SR)
        z = z[max(0, pk - L):pk + int(1.6 * SR)].copy()
        a = min(pk, L)
        z[:a] *= (np.linspace(0, 1, a) ** 1.7)[:, None]
        z[-int(1.2 * SR):] *= (np.linspace(1, 0, int(1.2 * SR)) ** 2)[:, None]
        self.m.add('fx', z * (.35 * level / d.peak), self.t(bar, beat) - a / SR, gain)

    def halo(self, notes, bar, beats, vel=60, beat=0.0):
        """soft divided strings behind the climaxes, far back in the hall"""
        for i, n in enumerate(notes):
            x = N(n)
            self.pad('halo', 'violins' if x >= 60 else 'violas', x, bar, beats + .15, .25 + vel / 200, beat=beat, att=.35, rel=.9, players=2, width=.6, arc=.06)

    def floor(self, n, segs, dyn=.36, organ=.5):
        """the ground everything stands on: solo basses, the same players slowed down an octave, soft organ pedal.
        segs: [(bar, bars)]; neighbouring stretches cross-fade, the last one runs over the loop point"""
        for bar, bars in segs:
            L = bars * self.beats
            k = 2.4 / self.q
            u = [(0, dyn), (.3, dyn + .07), (.55, dyn - .02), (.8, dyn + .06), (1, dyn)]
            self.pad('floor', 'bass_nv', n, bar, L + k, u, players=3, width=.55, att=2.4, rel=2.4, det=6)
            self.pad('floor', 'bass_nv', N(n) - 12, bar, L + k, u[::-1] if 0 else u, players=2, width=.3, att=2.4, rel=2.4, src=12, gain=.8)
            if organ:
                self.pad('floor', 'organ_ped', N(n) if N(n) >= 29 else N(n) + 12, bar, L + k, .8, att=2.4, rel=2.4, gain=organ)

    def low_brass(self, notes, bar, beats, v=.98, beat=0.0, gain=1.0):
        """a wall of trombones and tubas blown as hard as they go, partly slowed down an octave"""
        d = [(0, v), (.18, v - .04), (.6, v - .3), (1, v - .62)]
        lo, mid, hi = (N(x) for x in notes)
        for ins, x, src, pl, pan, g in (('tbn2', mid, 12, 3, .15, 1.0), ('tbn2', hi, 7, 2, .35, .8), ('tbn', mid, 5, 2, -.2, .8), ('tuba', lo if lo >= 24 else lo + 12, 7, 2, 0, 1.0), ('horn', hi + 12, 5, 3, -.4, .55), ('tbn2', mid + 12, 0, 2, -.1, .5)):
            self.pad('braam', ins, x, bar, beats, d, beat=beat, att=.03, rel=1.1, players=pl, width=.4, pan=pan, src=src, gain=g * gain, det=9)

    def rise(self, bar, beats, level=.7, gain=1.0):
        """something is coming: a gong and a cymbal played backwards into the given bar"""
        if self.m.skip:
            return
        for name, sem, g in (('gong', -3, .8), ('crash', -5, .7), ('cym_swell', -7, .5)):
            d = drum(name).get(level, self.r)
            z = d.audio(int(beats * self.q * SR * 1.25), sem)[::-1] if name != 'cym_swell' else None
            if z is None:
                self.swell(bar, 0, beats, level, .8 * gain)
                continue
            L = int(beats * self.q * SR)
            z = z[-L:].copy()
            z *= (np.linspace(0, 1, len(z)) ** 1.6)[:, None]
            z[-int(.012 * SR):] *= np.linspace(1, 0, int(.012 * SR))[:, None]
            self.m.add('fx', z * (.42 * level / d.peak), self.t(bar) - len(z) / SR, g * gain, self.r.uniform(-.2, .2))

    # -- finishing ------------------------------------------------------------
    def finish(self, levels, eq=None, sends=None, master_eq=None, target=-16.0, report=True, autom=None, **mk):
        """levels: bus -> loudness target in LUFS (relative); sends: bus -> (reverb kind, wet dB, dry dB)"""
        import pyloudnorm
        mt = pyloudnorm.Meter(SR)
        if self.m.skip:
            self.m.bus = {f[:-4]: np.load(os.path.join(self.stems, f)) for f in sorted(os.listdir(self.stems))}
        elif self.stems:
            os.makedirs(self.stems, exist_ok=True)
            for f in os.listdir(self.stems):
                os.remove(os.path.join(self.stems, f))
            for k, v in self.m.bus.items():
                np.save(os.path.join(self.stems, k + '.npy'), v)
        S = dict(strings=('hall', -7, 0), spic=('hall', -12, 0), brass=('hall', -6, 0), low=('hall', -14, 0), piano=('hall', -5, 0), drums=('huge', -10, 0), sub=(None, 0, 0), snare=('hall', -9, 0),
                 metal=('huge', -5, 0), fx=('huge', -4, -2), floor=('hall', -12, 0), halo=('huge', -3, -6), braam=('huge', -9, 0), organ=('hall', -10, 0), harp=('hall', -6, 0), pulse=('room', -14, 0))
        S.update(sends or {})
        out = np.zeros((self.m.n, 2), 'f4')
        rep = {}
        for k in list(self.m.bus):
            x = self.m.bus.pop(k)
            if np.abs(x).max() < 1e-7:
                continue
            if autom and k in autom:
                pts = autom[k]
                x = x * db(np.interp(np.arange(len(x)) / SR, [self.t(*p[0]) if isinstance(p[0], tuple) else self.t(p[0]) for p in pts], [p[1] for p in pts]))[:, None].astype('f4')
            tone = ([eq[k]] if eq and k in eq else []) + ([[(18, -12), (30, 0), (85, 0), (140, -12), (300, -42)]] if k == 'sub' else [])
            if k in ('braam', 'drums', 'snare'):
                x = space(x, tone, loop=self.loop)
                tone = []
                if k == 'braam':                                      # a little grit, as from an overblown bell
                    x = x * db(-15 - mt.integrated_loudness(x.astype('f8')))
                    x = (np.tanh(x * 2.2) / 2.2).astype('f4')
                else:
                    x = x * db(-14 - mt.integrated_loudness(x.astype('f8')))
                    x = (np.tanh(x * 1.4) / 1.4).astype('f4')
                    x, _, _ = compress(x, -16, 2.2, .012, .14, 6, self.loop)
            kind, wet, dry = S.get(k, ('hall', -8, 0))
            y = space(x, tone, kind, db(wet), db(dry), self.loop)
            l = mt.integrated_loudness(y.astype('f8'))
            if not np.isfinite(l):
                l = -40
            g = db(levels.get(k, -24) - l)
            rep[k] = round(float(l), 1)
            if os.environ.get('OPENFILADE_MIX_REPORT'):
                from radiofx import _KW
                from scipy.signal import sosfilt
                z = sosfilt(_KW, (y * np.float32(g)).astype('f8'), axis=0)
                L = int(4 * self.beats * self.q * SR)
                sec = [-0.691 + 10 * np.log10((z[i:i + L] ** 2).mean(0).sum() + 1e-9) for i in range(0, len(z) - L // 2, L)]
                print(f'   {k:8s}', ' '.join(f'{v:4.0f}' if v > -60 else '   .' for v in sec), flush=True)
            out += y * np.float32(g)
        save_meta()
        if autom and 'all' in autom:
            pts = autom['all']
            out = out * db(np.interp(np.arange(len(out)) / SR, [self.t(p[0]) for p in pts], [p[1] for p in pts]))[:, None].astype('f4')
        if not self.loop:
            k = int(2.2 * SR)
            out[-k:] *= (np.cos(np.linspace(0, np.pi / 2, k)) ** 2)[:, None].astype('f4')
        if self.loop:                       # seam 35 ms before the downbeat, where the music is quietest
            out = np.roll(out, int(.035 * SR), axis=0)
        y, info = master(out, self.loop, target, master_eq, **mk)
        if report:
            print(self.name, 'bus loudness before levelling', rep, '| master', info, flush=True)
        return y, info


# =========================================================== shared material
# theme, (beat, length, note); D minor
A = [(0, 3, 'D4'), (3, .5, 'E4'), (3.5, .5, 'F4'), (4, 2, 'E4'), (6, 2, 'A3'),
     (8, 3, 'Bb3'), (11, .5, 'C4'), (11.5, .5, 'D4'), (12, 4, 'A3'),
     (16, 3, 'D4'), (19, .5, 'E4'), (19.5, .5, 'F4'), (20, 2, 'G4'), (22, 1, 'F4'), (23, 1, 'E4'),
     (24, 3, 'F4'), (27, 1, 'D4'), (28, 2, 'E4'), (30, 2, 'C#4')]
B = [(0, 3, 'A4'), (3, .5, 'G4'), (3.5, .5, 'F4'), (4, 2, 'G4'), (6, 2, 'C4'),
     (8, 3, 'F4'), (11, .5, 'E4'), (11.5, .5, 'D4'), (12, 2, 'E4'), (14, 2, 'A3'),
     (16, 2, 'Bb3'), (18, 2, 'D4'), (20, 3, 'G4'), (23, 1, 'F4'), (24, 3, 'E4'), (27, 1, 'C#4'), (28, 4, 'D4')]
CELL = [(0, 3, 'D4'), (3, .5, 'E4'), (3.5, .5, 'F4'), (4, 2, 'E4'), (6, 2, 'A3')]


def menu():
    """'The Line We Hold': 66 bpm, D minor, 40 bars (2:25)"""
    p = Piece('menu', 66, 40, seed=11)
    m, q = p.m, p.q
    # ---- bed: basses hold the ground under the quiet parts
    p.floor('D2', [(1, 5), (6, 5), (33, 4), (37, 4)])
    for b, v in ((1, .5), (6, .4), (33, .5), (37, .45)):
        p.dr('fx', 'cym_bow', b, 0, v, semis=-7, gain=.5, pan=p.r.uniform(-.4, .4))
    for b in (4, 38):
        p.dr('fx', 'gong_scrape', b, 2, .5, semis=-10, gain=.5)
    for b, v in ((1, .62), (3, .5), (5, .6), (7, .5), (34, .5), (36, .55), (38, .45), (40, .4)):
        p.big(b, 0, v, sub=.6)
    p.dr('fx', 'gong', 1, 0, .35, semis=-5, gain=.5)

    # ---- intro 1-8
    p.pad('low', 'bass_nv', 'D2', 1, 15.8, .35, arc=.12, players=2, att=1.2, rel=1.5)
    p.pad('low', 'bass_nv', 'D2', 5, 7.9, .42, arc=.1, players=2, att=.8, rel=1)
    p.pad('low', 'bass', 'Bb1', 7, 3.9, .42, players=2, att=.4, rel=.6)
    p.pad('low', 'bass', 'A1', 8, 4, .42, players=2, att=.4, rel=.7)
    for bar, ch in ((5, ['D3', 'A3']), (6, ['D3', 'F3', 'A3']), (7, ['D3', 'F3', 'Bb3']), (8, ['E3', 'A3'])):
        p.pad('strings', 'celli', ch[:2], bar, 4.1, .3, arc=.08, att=.7, rel=.9)
        p.pad('strings', 'violas', ch[-1:], bar, 4.1, .28, arc=.08, att=.8, rel=.9, pan=.2)
    pn = lambda bar, beat, n, v, g=1.0: m.hit('piano', inst('piano'), N(n), p.t(bar, beat), v, gain=g, human=.012)
    for bar, seq in ((3, [(0, 'D5', .5), (3, 'E5', .36), (3.5, 'F5', .42)]), (4, [(0, 'E5', .46), (2, 'A4', .4)]), (7, [(0, 'D5', .52), (3, 'E5', .38), (3.5, 'F5', .45)]), (8, [(0, 'E5', .48), (2, 'A4', .42)])):
        for b, n, v in seq:
            pn(bar, b, n, v)
    for bar, ns in ((3, ['D3', 'A3']), (4, ['C3', 'E3']), (5, ['D2', 'D3']), (7, ['Bb2', 'F3']), (8, ['A2', 'E3'])):
        for i, n in enumerate(ns):
            pn(bar, i * .5, n, .34)

    # ---- harmony for the A and B strains: bass, tenor voices, inner voices (bar, beat, beats)
    HA = [(0, 4, 'D2', ['D3', 'A3'], ['F4']), (4, 4, 'C2', ['C3', 'G3'], ['E4']), (8, 4, 'Bb1', ['Bb2', 'F3'], ['D4']), (12, 4, 'A1', ['A2', 'F3'], ['C4']),
          (16, 4, 'D2', ['D3', 'A3'], ['F4']), (20, 2, 'G1', ['G2', 'D3'], ['Bb3']), (22, 2, 'C2', ['G2', 'E3'], ['C4']), (24, 4, 'Bb1', ['F2', 'D3'], ['Bb3']), (28, 2, 'A1', ['A2', 'E3'], ['D4']), (30, 2, 'A1', ['A2', 'E3'], ['C#4'])]
    HB = [(0, 4, 'F1', ['F2', 'C3'], ['A3', 'C4']), (4, 4, 'E1', ['G2', 'C3'], ['G3', 'E4']), (8, 4, 'D2', ['D3', 'A3'], ['F3', 'D4']), (12, 4, 'C2', ['C3', 'E3'], ['A3', 'E4']),
          (16, 4, 'G1', ['G2', 'D3'], ['G3', 'Bb3']), (20, 4, 'Eb2', ['Eb3', 'Bb3'], ['G3', 'Eb4']), (24, 3, 'A1', ['A2', 'E3'], ['G3', 'D4']), (27, 1, 'A1', ['A2', 'E3'], ['G3', 'C#4']), (28, 4, 'D2', ['D3', 'A3'], ['F3', 'A3'])]

    def bed(H, bar, dyn, bass=True, pl=1, shape=None):
        for b, l, lo, ten, inn in H:
            d = dyn if shape is None else float(np.interp(b, *zip(*shape)))
            if bass:
                p.pad('low', 'bass', lo, bar, l + .1, d + .05, beat=b, players=2, att=.12, rel=.5, arc=.05)
            for n in ten:
                p.pad('strings', 'celli', n, bar, l + .12, d, beat=b, att=.25, rel=.6, arc=.07, pan=.25, players=pl)
            for n in inn:
                p.pad('strings', 'violas', n, bar, l + .12, d - .02, beat=b, att=.28, rel=.6, arc=.07, pan=.1, players=pl)

    # ---- A1, bars 9-16: solo horn over quiet strings
    bed(HA, 9, .36)
    p.line('brass', 'horn', A, 9, shape=[(0, .42), (6, .4), (12, .42), (20, .56), (26, .55), (32, .4)], players=2, width=.1, pan=-.25, att=.1, rel=.5)
    for i, (b, l, lo, ten, inn) in enumerate(HA):
        pn(9, b, lo, .34)
        if l >= 4:
            pn(9, b + 1.5, ten[1], .24)
            pn(9, b + 2.5, inn[0], .22)
    p.big(9, 0, .6, .7)
    p.big(13, 0, .55, .6)
    p.dr('drums', 'timp1_hit', 9, 0, .55)
    p.roll('drums', 'timp1_hit', 16, 1, 3, .18, .6, div=8)
    p.swell(17, 0, 3.5, .5, .6)

    # ---- B, bars 17-24: violins take over, horns answer
    bed(HB, 17, .5, shape=[(0, .46), (16, .5), (22, .66), (32, .5)])
    sh = [(0, .55), (6, .5), (14, .5), (20, .72), (24, .68), (32, .5)]
    p.line('strings', 'violins', B, 17, shape=sh, players=2, width=.3, pan=-.3, att=.12, rel=.5)
    p.line('strings', 'violas', B, 17, shape=[(a, v - .08) for a, v in sh], pan=.1, att=.12, rel=.5)
    HC = [(0, 4, 'C4'), (4, 4, 'G3'), (8, 4, 'A3'), (12, 4, 'C4'), (16, 2, 'D4'), (18, 2, 'Bb3'), (20, 4, 'Eb4'), (24, 3, 'D4'), (27, 1, 'C#4'), (28, 4, 'A3')]
    p.line('brass', 'horn', HC, 17, dyn=.42, players=2, width=.15, pan=-.2, att=.15, rel=.5)
    for b, v in ((17, .7), (19, .55), (21, .68), (22, .55), (23, .6), (24, .6)):
        p.big(b, 0, v, .7)
        p.dr('drums', 'timp1_hit' if b != 21 else 'timp2_hit', b, 0, v * .9)
    for bar in range(21, 25):                         # field drum far away, coming closer
        for b, v in ((0, .5), (.75, .22), (1, .4), (1.75, .2), (2, .5), (2.5, .24), (2.75, .26), (3, .42), (3.5, .26), (3.75, .3)):
            p.dr('snare', 'snare_field', bar, b, v * (.62 + .11 * (bar - 21)), pan=.2)
    p.roll('drums', 'timp1_hit', 24, 0, 4, .25, .85, div=8)
    p.roll('snare', 'snare', 24, 2, 2, .12, .7, div=12, pan=.15)
    p.swell(25, 0, 5, .9, 1.0)

    # ---- A2, bars 25-32: full ensemble
    bed(HA, 25, .66, pl=1, shape=[(0, .68), (12, .62), (20, .76), (28, .7), (32, .5)])
    sh = [(0, .8), (6, .72), (12, .72), (20, .92), (24, .86), (30, .7), (32, .6)]
    p.line('brass', 'horn', A, 25, shape=sh, players=4, width=.35, pan=-.2, att=.07, rel=.5)
    p.line('strings', 'violins', A, 25, tr=12, shape=[(a, v - .08) for a, v in sh], players=2, width=.3, pan=-.3, att=.1, rel=.5)
    p.line('strings', 'violas', A, 25, shape=[(a, v - .1) for a, v in sh], pan=.15, att=.1, rel=.5)
    for b, l, lo, ten, inn in HA:
        d = float(np.interp(b, [0, 12, 20, 32], [.66, .6, .8, .58]))
        p.pad('brass', 'tuba', N(lo) if N(lo) >= note('F1') else N(lo) + 12, 25, l, d, beat=b, att=.07, rel=.4, arc=.1)
        for n in ten + inn[:1]:
            p.pad('brass', 'tbn', n, 25, l, d - .05, beat=b, att=.09, rel=.45, arc=.12, pan=.3)
    for i, (b, l, lo, ten, inn) in enumerate(HA):     # marcato low strings under the tune
        for k in range(int(l * 2)):
            v = .72 if k % 4 == 0 else .5
            m.hit('spic', inst('celli_spic'), N(lo) + 12, p.t(25, b + k * .5), v, pan=.25)
            m.hit('spic', inst('bass_spic'), N(lo) if N(lo) >= 28 else N(lo) + 12, p.t(25, b + k * .5), v, pan=.1)
    ch = [['D4', 'F4', 'A4'], ['C4', 'E4', 'A4'], ['Bb3', 'D4', 'F4'], ['A3', 'C4', 'F4'], ['D4', 'F4', 'A4'], ['Bb3', 'D4', 'G4'], ['Bb3', 'D4', 'F4'], ['A3', 'D4', 'E4']]
    for i, c in enumerate(ch):
        p.halo(c, 25 + i, 4, 62 if i < 5 else 74)
    for bar in range(25, 32):
        p.big(bar, 0, .95 if bar in (25, 29) else .84, .9)
        p.big(bar, 2, .66, .4)
        p.big(bar, 3.5, .55, 0, pan=.2)
        if bar % 2 == 0:
            for b, v in ((2.75, .5), (3, .62), (3.25, .5), (3.75, .7)):
                p.dr('drums', 'tenor', bar, b, v, pan=-.25)
        for b, v in ((0, .7), (.75, .3), (1, .52), (1.5, .28), (1.75, .32), (2, .66), (2.5, .3), (2.75, .34), (3, .56), (3.25, .3), (3.5, .36), (3.75, .42)):
            p.dr('snare', 'snare_field', bar, b, v * .9, pan=.15)
        p.dr('drums', 'timp1_hit', bar, 0, .8)
    p.dr('fx', 'crash', 25, 0, .8, gain=.7)
    p.dr('fx', 'crash', 29, 0, .7, gain=.55)
    p.swell(29, 0, 3, .5, .6)
    p.big(32, 0, .8, .8)
    p.roll('drums', 'timp1_hit', 32, 0, 3.5, .7, .15, div=8, curve=.8)

    # ---- outro, bars 33-40: what is left
    TAIL = [(0, 4, 'D4'), (4, 2, 'Bb3'), (6, 2, 'D4'), (8, 3, 'E4'), (11, 1, 'C#4'), (12, 4, 'D4')]
    p.line('strings', 'celli', TAIL, 33, shape=[(0, .5), (8, .5), (16, .3)], pan=.2, players=2, width=.15, att=.2, rel=1.0)
    for b, l, lo, ten in ((0, 4, 'D2', ['F3', 'A3']), (4, 4, 'G1', ['D3', 'G3']), (8, 4, 'A1', ['E3', 'G3']), (12, 4, 'D2', ['F3', 'A3'])):
        p.pad('low', 'bass', lo, 33, l + .1, .4, beat=b, players=2, att=.3, rel=.8)
        for n in ten:
            p.pad('strings', 'violas', n, 33, l + .1, .32, beat=b, att=.4, rel=.8, pan=-.1)
    p.pad('low', 'bass_nv', 'D2', 37, 16.2, .38, end=.3, players=2, att=.8, rel=2)
    p.pad('strings', 'celli', ['D3', 'A3'], 37, 8, .3, end=.2, att=.8, rel=2)
    for bar, seq in ((36, [(0, 'A4', .36)]), (37, [(0, 'D5', .46), (3, 'E5', .32), (3.5, 'F5', .38)]), (38, [(0, 'E5', .42), (2, 'A4', .36)]), (39, [(2, 'D4', .32), (2.02, 'D3', .3)])):
        for b, n, v in seq:
            pn(bar, b, n, v)
    lv = dict(strings=-21, brass=-21.5, low=-25, spic=-31, piano=-25.5, drums=-24.5, sub=-31, snare=-33, floor=-31, fx=-34, halo=-31)
    eq = dict(strings=[(60, -6), (150, -1), (300, 0), (1500, 1), (3500, 1.5), (9000, 1)], brass=[(60, -4), (200, 0), (700, .5), (3000, 1.5), (8000, 0)], low=[(30, -3), (60, 0), (150, -1), (400, -1), (3000, -2)],
              piano=[(60, -6), (200, -2), (500, 0), (3000, 0), (9000, -2)], drums=[(30, -2), (60, 2), (150, 0), (350, -3), (1000, -1), (4000, 1), (12000, -2)], fx=[(60, -8), (300, 0), (6000, -2), (14000, -6)],
              floor=[(30, -2), (70, 0), (200, -1), (500, -3)], halo=[(100, -12), (300, -1), (2500, 0), (8000, -2)])
    return p, p.finish(lv, eq, master_eq=[(40, 1), (90, 1.5), (200, 0), (400, -2), (700, -3), (1500, -2.5), (3000, -1), (8000, 1.5)],
                       autom=dict(floor=[(1, 0), (6, 0), (9, -5), (17, -10), (31, -10), (33, -3), (36, 0), (41, 0)]))


def echo(p, bus, ins, n, bar, beat, v, reps=3, step=.75, fall=.62, **k):
    """a note with tempo-synced echoes"""
    for i in range(reps + 1):
        p.m.hit(bus, inst(ins), N(n), p.t(bar, beat + i * step), v * fall ** i, pan=(-.35 if i % 2 else .3) if i else 0, human=.008, **k)


def calm_1():
    """'Night Watch': 60 bpm, D minor with a Phrygian shadow, 30 bars (2:00)"""
    p = Piece('calm_1', 60, 30, seed=21)
    m = p.m
    p.floor('D2', [(1, 6), (19, 6), (28, 3)])
    H = [(1, 6, 'D2', ['A3', 'D4', 'E4']), (7, 4, 'Bb1', ['A3', 'D4', 'F4']), (11, 4, 'G1', ['Bb3', 'D4', 'A4']), (15, 2, 'A1', ['G3', 'D4', 'E4']), (17, 2, 'A1', ['G3', 'C#4', 'E4']),
         (19, 6, 'D2', ['F3', 'C4', 'E4']), (25, 3, 'Eb2', ['G3', 'Bb3', 'D4']), (28, 3, 'D2', ['A3', 'D4'])]
    for bar, L, lo, up in H:
        p.pad('low', 'bass_nv', lo, bar, L * 4 + .3, .36, arc=.1, players=2, att=1.3, rel=2.0)
        p.pad('strings', 'celli', N(up[0]) - 12, bar, L * 4 + .3, .30, arc=.12, att=1.6, rel=2.2, pan=.25)
        for i, n in enumerate(up):
            p.pad('strings', ['violas', 'violas', 'violins'][i], n, bar, L * 4 + .4, .24, arc=.16, att=1.8 + .5 * i, rel=2.4, pan=[.15, -.1, -.35][i])
    # high shimmer that comes and goes
    for bar, n, L in ((5, 'E5', 2), (13, 'A5', 2), (17, 'C#5', 2), (23, 'E5', 2), (26, 'D5', 2)):
        p.pad('strings', 'violins_trem', n, bar, L * 4, [(0, .05), (.6, .32), (1, .05)], att=1.5, rel=2, pan=-.3, gain=.55)
    for bar, seq in ((2, [(3, 'A3', .3)]), (3, [(0, 'D4', .5), (3, 'E4', .36), (3.5, 'F4', .42)]), (4, [(0, 'E4', .46), (2, 'A3', .4)]), (8, [(2, 'F4', .4)]), (9, [(0, 'D4', .44)]), (12, [(1, 'Bb3', .36), (3, 'D4', .4)]),
                     (13, [(0, 'A4', .46)]), (16, [(0, 'E4', .4), (2, 'D4', .36)]), (17, [(0, 'C#4', .44)]), (21, [(0, 'D5', .5), (3, 'E5', .36), (3.5, 'F5', .42)]), (22, [(0, 'E5', .48), (2, 'A4', .42)]),
                     (26, [(0, 'Bb3', .4), (2, 'G3', .36)]), (29, [(0, 'A3', .36), (2, 'D3', .32)])):
        for b, n, v in seq:
            echo(p, 'piano', 'piano', n, bar, b, v, reps=3 if v > .4 else 2)
    for bar, n in ((1, 'D2'), (7, 'Bb1'), (11, 'G1'), (15, 'A1'), (19, 'D2'), (25, 'Eb2')):
        m.hit('piano', inst('piano'), N(n), p.t(bar), .42)
        m.hit('piano', inst('piano'), N(n) - 12, p.t(bar) + .01, .4)
    # heartbeat and a dry ticking hand on skin
    for bar in range(5, 29):
        v = np.interp(bar, [5, 12, 22, 28], [.30, .46, .48, .28])
        p.dr('drums', 'bdrum_mute', bar, 0, v, semis=-3)
        p.dr('drums', 'bdrum_mute', bar, .5, v * .7, semis=-3)
        if bar >= 9:
            for i in range(8):
                a = [.34, .16, .22, .16, .30, .16, .24, .20][i]
                p.dr('tick', 'giant_hand', bar, i * .5, a * np.interp(bar, [9, 14, 22, 28], [.6, 1, 1, .5]), semis=3, gain=.7, pan=.3 * (-1) ** i)
    # quiet plucked basses in the middle, eight to the bar
    root = lambda bar: next(lo for b, L, lo, up in H if b <= bar < b + L)
    for bar in range(11, 27):
        g = float(np.interp(bar, [11, 16, 22, 26], [.3, 1, .95, .35]))
        for i, a in enumerate((.62, .30, .42, .30, .54, .30, .44, .34)):
            n = N(root(bar)) if N(root(bar)) >= 28 else N(root(bar)) + 12
            m.hit('pulse', inst('bass_pizz'), n + (12 if i in (3, 6) else 0), p.t(bar, i * .5), a * (.45 + .55 * g), players=2, width=.2, pan=.12)
    for b, v in ((2, .5), (10, .45), (18, .5), (26, .45)):
        p.dr('fx', 'cym_bow', b, 0, v, semis=-7 if b % 4 else -10, gain=.6, pan=p.r.uniform(-.5, .5))
    for b in (6, 14, 22):
        p.dr('fx', 'gong_scrape', b, 1, .5, semis=-12, gain=.45, pan=p.r.uniform(-.5, .5))
    for b, bt in ((12, 3), (20, 1), (24, 2.5)):
        p.dr('metal', 'metal', b, bt, .7, semis=-8, gain=.35, pan=p.r.uniform(-.7, .7))
    for b, v in ((1, .55), (7, .5), (15, .5), (19, .55), (25, .5)):
        p.big(b, 0, v, .7)
    p.swell(19, 0, 5, .3, .5)
    lv = dict(strings=-21.5, low=-29, piano=-21.5, drums=-29, sub=-35, tick=-31.5, pulse=-31.5, floor=-35, fx=-30, metal=-36)
    eq = dict(strings=[(80, -8), (160, -2), (400, -1), (900, 0), (3000, 0), (9000, -1)], low=[(30, -3), (60, 0), (200, -1), (600, -3)], piano=[(60, -5), (200, -1), (500, 0), (3000, -1), (9000, -5)], floor=[(30, -2), (70, 0), (300, -1), (1500, 1), (6000, -3)],
              tick=[(80, -10), (200, -2), (900, 2), (5000, 0)], fx=[(60, -8), (300, 0), (6000, -2), (14000, -6)], drums=[(30, 0), (60, 2), (200, 0), (900, -3)])
    return p, p.finish(lv, eq, sends=dict(tick=('hall', -8, 0), piano=('huge', -4, 0), pulse=('hall', -14, 0)), master_eq=[(40, 0), (200, 0), (400, -1.5), (1000, -.5), (4000, 1.5), (7000, 3.5), (12000, 5)],
                       autom=dict(all=[(1, -4), (4, -3.5), (7, -2), (11, -1), (15, -.5), (19, 1), (23, 1), (25, 0), (28, -2.5), (31, -4)], floor=[(1, 3), (5, 2), (11, 0), (25, 0), (29, 2), (31, 3)]), thr=-18, ratio=1.5)


def calm_2():
    """'Dig In': 72 bpm, A minor, 36 bars (2:00); a working pulse under quiet harmony"""
    p = Piece('calm_2', 72, 36, seed=22)
    m = p.m
    H = [(1, 4, 'A1', ['A3', 'C4', 'E4']), (5, 4, 'A1', ['A3', 'C4', 'E4']), (9, 4, 'F1', ['A3', 'C4', 'E4']), (13, 4, 'D2', ['A3', 'D4', 'F4']), (17, 2, 'E1', ['A3', 'B3', 'E4']), (19, 2, 'E1', ['G#3', 'B3', 'E4']),
         (21, 4, 'A1', ['A3', 'C4', 'E4']), (25, 2, 'F1', ['A3', 'C4', 'F4']), (27, 2, 'G1', ['G3', 'B3', 'D4']), (29, 2, 'D2', ['A3', 'D4', 'F4']), (31, 2, 'E1', ['G#3', 'B3', 'E4']), (33, 4, 'A1', ['A3', 'C4', 'E4'])]
    p.floor('A1', [(1, 8), (21, 4), (33, 4)])
    dens = lambda bar: float(np.interp(bar, [1, 5, 13, 21, 30, 36], [.62, .75, .9, 1.0, .95, .6]))
    for bar, L, lo, up in H:
        r = N(lo)
        for b in range(bar, bar + L):
            g = dens(b)
            for st, off, v in ((0, 0, .8), (1.5, 0, .55), (3, 7, .62), (3.5, 12, .4)):
                m.hit('pizz', inst('bass_pizz'), r + (12 if r + off < 28 else 0) + off, p.t(b, st), v * g, players=2, width=.15)
                m.hit('pizz', inst('celli_pizz'), r + 12 + off, p.t(b, st), v * g * .9, pan=.3)
            if b >= 3:
                tn = [N(x) for x in up]
                arp = [tn[0], tn[2], tn[1] + 12, tn[2], tn[0] + 12, tn[2], tn[1] + 12, tn[1]]
                for i, x in enumerate(arp):
                    if (b + i) % 5 == 4 and b < 9:
                        continue
                    m.hit('harp', inst('marimba'), x, p.t(b, i * .5), (.62 if i in (0, 3, 6) else .42) * g, pan=-.35 + .1 * (i % 4), dur=.5)
        if bar >= 5:
            p.pad('low', 'bass_nv', lo if N(lo) >= 28 else N(lo) + 12, bar, L * 4 + .2, .32, players=2, att=.6, rel=1.0, arc=.05)
            for i, n in enumerate(up):
                p.pad('strings', ['celli', 'violas', 'violas'][i], n, bar, L * 4 + .2, .25 * dens(bar) + .05, arc=.14, att=1.0, rel=1.4, pan=[.3, .1, -.2][i])
        if bar >= 13:
            p.pad('trem', 'violins_trem', N(up[2]) + 12, bar, L * 4, [(0, .08), (.5, .3), (1, .1)], att=.8, rel=1.2, pan=-.35)
    cell = [(0, 3, 'D4'), (3, .5, 'E4'), (3.5, .5, 'F4'), (4, 2, 'E4'), (6, 2, 'A3')]
    p.line('brass', 'horn', cell + [(8, 3, 'C4'), (11, 1, 'D4'), (12, 4, 'E4')], 9, dyn=.42, tr=-5, players=2, width=.12, pan=-.2, att=.12, rel=.8)       # A B C B E | G A B
    p.line('brass', 'horn', cell + [(8, 3, 'Bb3'), (11, .5, 'C4'), (11.5, .5, 'D4'), (12, 4, 'A3')], 21, dyn=.52, tr=-5, players=2, width=.12, pan=-.2, att=.12, rel=.8)
    p.line('strings', 'violins', [(0, 4, 'F4'), (4, 3, 'A4'), (7, 1, 'G4'), (8, 6, 'G4'), (14, 2, 'D4'), (16, 4, 'F4'), (20, 4, 'A4'), (24, 6, 'B4'), (30, 2, 'G#4'), (32, 8, 'A4')], 25, dyn=.42, players=2, pan=-.3, att=.25, rel=1.2)
    for bar, seq in ((6, [(0, 'E5', .42), (2, 'C5', .34)]), (8, [(2, 'B4', .38)]), (14, [(0, 'A4', .42), (1.5, 'B4', .34), (3, 'C5', .4)]), (16, [(0, 'A4', .4)]), (19, [(0, 'B4', .42), (2, 'E5', .38)]), (24, [(2, 'E5', .4)]), (28, [(0, 'D5', .4), (2, 'B4', .36)]),
                     (34, [(0, 'A4', .4), (3, 'B4', .3), (3.5, 'C5', .34)]), (35, [(0, 'B4', .36), (2, 'E4', .32)])):
        for b, n, v in seq:
            echo(p, 'piano', 'piano', n, bar, b, v, reps=2)
    for bar in range(9, 35):
        g = dens(bar)
        p.dr('drums', 'bdrum_mute', bar, 0, .5 * g, semis=-2)
        if bar % 2 == 0:
            p.dr('drums', 'giant_hand', bar, 2.5, .5 * g, semis=-3)
        if bar >= 13:
            for i in range(16):
                a = [.30, .08, .12, .20, .10, .08, .24, .08, .12, .20, .08, .10, .28, .08, .14, .12][i]
                p.dr('snare', 'snare', bar, i * .25, a * g * 1.05, pan=.2, gain=.8)
    for b, v in ((1, .5), (9, .55), (13, .5), (21, .62), (25, .55), (29, .5), (33, .5)):
        p.big(b, 0, v, .6)
    p.swell(21, 0, 4, .35, .5)
    for b in (4, 12, 20, 32):
        p.dr('fx', 'cym_bow', b, 0, .5, semis=-5, gain=.4, pan=p.r.uniform(-.5, .5))
    for b, bt in ((8, 3), (18, 2), (27, 3), (36, 1)):
        p.dr('metal', 'brake', b, bt, .4, semis=-5, gain=.4, pan=p.r.uniform(-.6, .6))
    for bar in range(13, 33):                          # muted low bows, a second layer of the machine
        lo = next(N(lo) for b, L, lo, up in H if b <= bar < b + L)
        g = float(np.interp(bar, [13, 18, 29, 32], [.35, 1, 1, .5]))
        for i, a in enumerate((.6, .3, .42, .3, .55, .3, .42, .36)):
            m.hit('pulse', inst('bass_spic'), lo if lo >= 28 else lo + 12, p.t(bar, i * .5), a * (.4 + .6 * g), pan=.1)
            m.hit('pulse', inst('celli_spic'), lo + 12, p.t(bar, i * .5), a * .8 * (.4 + .6 * g), pan=-.15)
    lv = dict(strings=-23, low=-28.5, piano=-24, brass=-24, trem=-32, pizz=-23.5, harp=-27, drums=-28.5, sub=-33, snare=-36, pulse=-31, floor=-38, fx=-34, metal=-36)
    eq = dict(strings=[(80, -8), (160, -2), (500, 0), (3000, .5), (9000, 0)], pizz=[(40, -2), (80, 1), (250, 0), (900, 0), (3500, 2)], harp=[(80, -10), (200, 0), (2000, -2), (8000, -6)], low=[(30, -3), (60, 0), (200, -1), (600, -3)],
              piano=[(60, -6), (200, -2), (500, 0), (9000, -4)], brass=[(60, -4), (200, 0), (3000, 0), (8000, -2)], fx=[(60, -8), (300, 0), (6000, -2)], drums=[(30, 0), (60, 2), (200, 0), (900, -3)])
    return p, p.finish(lv, eq, sends=dict(trem=('hall', -5, 0), pizz=('hall', -11, 0), harp=('hall', -8, 0), piano=('huge', -4, 0), pulse=('hall', -14, 0)), master_eq=[(40, 1), (200, 0), (400, -1.5), (1000, -.5), (4000, 1), (9000, 3)],
                       autom=dict(all=[(1, -4), (5, -3), (9, -1.5), (13, -1), (17, -2.5), (21, 0), (25, 1), (31, .5), (33, -2), (37, -4)], floor=[(1, 4), (5, 2), (9, 0), (33, 0), (37, 4)]), thr=-18, ratio=1.5)


# =========================================================== battle machinery
def chords_x2(H):
    return [(b * 2, l * 2, lo, ten, inn) for b, l, lo, ten, inn in H]


HA2 = [(0, 4, 'D2', ['D3', 'A3'], ['F4']), (4, 4, 'C2', ['C3', 'G3'], ['E4']), (8, 4, 'Bb1', ['Bb2', 'F3'], ['D4']), (12, 4, 'F1', ['A2', 'F3'], ['C4']),
       (16, 4, 'D2', ['D3', 'A3'], ['F4']), (20, 2, 'G1', ['G2', 'D3'], ['Bb3']), (22, 2, 'C2', ['G2', 'E3'], ['C4']), (24, 4, 'Bb1', ['F2', 'D3'], ['Bb3']), (28, 2, 'A1', ['A2', 'E3'], ['D4']), (30, 2, 'A1', ['A2', 'E3'], ['C#4'])]
HB2 = [(0, 4, 'F1', ['F2', 'C3'], ['A3', 'C4']), (4, 4, 'E1', ['G2', 'C3'], ['G3', 'E4']), (8, 4, 'D2', ['D3', 'A3'], ['F3', 'D4']), (12, 4, 'C2', ['C3', 'E3'], ['A3', 'E4']),
       (16, 4, 'G1', ['G2', 'D3'], ['G3', 'Bb3']), (20, 4, 'Eb2', ['Eb3', 'Bb3'], ['G3', 'Eb4']), (24, 3, 'A1', ['A2', 'E3'], ['G3', 'D4']), (27, 1, 'A1', ['A2', 'E3'], ['G3', 'C#4']), (28, 4, 'D2', ['D3', 'A3'], ['F3', 'A3'])]


def triad(ten, inn, lo):
    pcs = []
    for x in [lo] + ten + inn:
        c = N(x) % 12
        if c not in pcs:
            pcs.append(c)
    return pcs


class Battle(Piece):
    """a chord time-line drives spiccato engines, drums and brass"""

    def setup(self, line, tr=0):
        self.cl = []                                    # (start beat, beats, bass, tenors, inner)
        for bar, H, st in line:
            for b, l, lo, ten, inn in H:
                self.cl.append(((bar - 1) * self.beats + b * st, l * st, N(lo) + tr, [N(x) + tr for x in ten], [N(x) + tr for x in inn]))

    def at(self, beat):
        for b, l, lo, ten, inn in self.cl:
            if b - 1e-6 <= beat < b + l - 1e-6:
                return lo, ten, inn
        return self.cl[-1][2:]

    def engine(self, bars, vel=.7, violas=True, violins=False, bass=True, div=4, acc=(0, 3, 6, 9, 12, 14)):
        """sixteenth-note machine: accents 3-3-3-3-2-2 on the fifth/octave, roots in between"""
        n = self.beats * div
        for bar in bars:
            v = vel(bar) if callable(vel) else vel
            for i in range(n):
                bt = (bar - 1) * self.beats + i / div
                lo, ten, inn = self.at(bt)
                t = bt * self.q
                a = i in acc
                r2 = lo + 12 if lo < 36 else lo
                w = v * (1.0 if a else .62)
                self.m.hit('spic', inst('celli_spic'), r2 + (7 if a and i else 0), t, w, pan=.28)
                if a:
                    self.m.hit('spic', inst('celli_spic'), r2 + 12, t, w * .85, pan=.4)
                if bass and (i % 2 == 0 or a):
                    self.m.hit('spic', inst('bass_spic'), lo if lo >= 28 else lo + 12, t, w, pan=.12, gain=.9)
                if violas:
                    pc = triad(ten, inn, lo)
                    c = [pc[0], pc[0], pc[1 % len(pc)], pc[0], pc[2 % len(pc)], pc[0]][i % 6]
                    x = 50 + (c - 50) % 12
                    self.m.hit('spic', inst('violas_spic'), x + (12 if a else 0), t, w * .9, pan=-.05)
                if violins:
                    pc = triad(ten, inn, lo)
                    c = pc[(i // 3) % len(pc)]
                    self.m.hit('spic', inst('violins_spic'), 62 + (c - 62) % 12 + (12 if i % 3 == 0 else 0), t, w * .8, pan=-.4)

    def chug(self, div, acc):
        """basses and cellos bow the root in even short notes, dark and close: the motor under the engine"""
        for b, l, lo, ten, inn in self.cl:
            for i in range(int(round(l * div))):
                bt = b + i / div
                a = acc[int(round(bt * div)) % len(acc)]
                t = bt * self.q
                self.m.hit('pulse', inst('bass_spic'), lo if lo >= 28 else lo + 12, t, .42 + .5 * a, pan=.08, human=.004)
                self.m.hit('pulse', inst('celli_spic'), lo + 12 if lo < 36 else lo, t, .34 + .5 * a, pan=-.12, human=.004)
                if a > .9:
                    self.m.hit('pulse', inst('bass_pizz'), lo if lo >= 28 else lo + 12, t, .8, pan=0, gain=.8, human=.004)

    def groove(self, bars, pat, vel=1.0):
        """pat: name -> sixteen(ish)-step string per bar or list of strings; digits 1-9 velocity"""
        for bi, bar in enumerate(bars):
            v = vel(bar) if callable(vel) else vel
            for k, st in pat.items():
                s = st[bi % len(st)] if isinstance(st, (list, tuple)) else st
                s = s.replace(' ', '')
                for i, c in enumerate(s):
                    if c == '.':
                        continue
                    u = int(c) / 9 * v
                    bt = i * self.beats / len(s)
                    if k == 'big':
                        self.big(bar, bt, .25 + .75 * u, .8 if i == 0 else .35)
                    elif k == 'mid':
                        self.dr('drums', 'giant_stick', bar, bt, .2 + .8 * u, semis=-2, gain=.7, pan=-.3)
                    elif k == 'ten':
                        self.dr('drums', 'tenor', bar, bt, .2 + .8 * u, gain=.75, pan=.35 if i % 2 else -.35)
                    elif k == 'timp':
                        self.dr('drums', 'timp1_hit', bar, bt, .2 + .8 * u, gain=.7)
                    elif k == 'sn':
                        self.dr('snare', 'snare_field', bar, bt, .05 + .95 * u, pan=.12)
                    elif k == 'sn2':
                        self.dr('snare', 'snare', bar, bt, .05 + .95 * u, pan=-.12, semis=-1)
                    elif k == 'anv':
                        self.dr('metal', 'anvil', bar, bt, .3 + .7 * u, semis=-5, gain=.6, pan=.5)
                    elif k == 'brk':
                        self.dr('metal', 'brake', bar, bt, .2 + .8 * u, semis=-3, gain=.8, pan=-.5)
                    elif k == 'met':
                        self.dr('metal', 'metal', bar, bt, .8 * u, semis=-6, gain=.6, pan=self.r.uniform(-.6, .6))
                    elif k == 'rim':
                        self.dr('snare', 'rim', bar, bt, .3 + .7 * u, gain=.5, pan=.3)

    def stab(self, bar, beat, notes, beats=.5, vel=.85, tuba=True):
        for i, n in enumerate(notes):
            self.m.hit('stab', inst('tbn_stac'), N(n), self.t(bar, beat), vel, players=2, width=.3, pan=.2)
            self.m.hit('stab', inst('horn_stac'), N(n) + (12 if N(n) < 48 else 0), self.t(bar, beat), vel, players=2, width=.3, pan=-.25)
        if tuba:
            self.m.hit('stab', inst('tuba_stac'), min(N(x) for x in notes) - 12 if min(N(x) for x in notes) > 42 else min(N(x) for x in notes), self.t(bar, beat), vel, players=2, width=.1)

    def brass_bed(self, b0, b1, dyn=.6, horns=False, arc=.12):
        for b, l, lo, ten, inn in self.cl:
            if b >= (b0 - 1) * self.beats - 1e-6 and b < (b1) * self.beats - 1e-6:
                bar, bt = int(b // self.beats) + 1, b % self.beats
                self.pad('brass', 'tuba', lo if lo >= 29 else lo + 12, bar, l, dyn, beat=bt, att=.06, rel=.3, arc=arc)
                for n in ten:
                    self.pad('brass', 'tbn', n, bar, l, dyn, beat=bt, att=.07, rel=.35, arc=arc, pan=.3, players=2, width=.2)
                if horns:
                    for n in inn:
                        self.pad('brass', 'horn', n, bar, l, dyn, beat=bt, att=.07, rel=.35, arc=arc, pan=-.3, players=2, width=.2)

    def string_bed(self, b0, b1, dyn=.5, trem=False, up=0):
        for b, l, lo, ten, inn in self.cl:
            if b >= (b0 - 1) * self.beats - 1e-6 and b < (b1) * self.beats - 1e-6:
                bar, bt = int(b // self.beats) + 1, b % self.beats
                s = '_trem' if trem else ''
                for n in ten[-1:]:
                    self.pad('strings', 'celli' + s, n, bar, l + .1, dyn, beat=bt, att=.12, rel=.4, pan=.3)
                for n in inn:
                    self.pad('strings', 'violas' + s, n, bar, l + .1, dyn, beat=bt, att=.12, rel=.4, pan=.05)
                    if up:
                        self.pad('strings', 'violins' + s, n + 12, bar, l + .1, dyn, beat=bt, att=.12, rel=.4, pan=-.35)


def x2(seq, k=2.0):
    return [(s[0] * k, s[1] * k) + tuple(s[2:]) for s in seq]


STAT = [(0, 16, 'D2', ['D3', 'A3'], ['F4', 'D4'])]
BEQ = dict(spic=[(40, -4), (80, 0), (200, 0), (500, -1), (1200, 0), (3500, 3), (9000, 2)], strings=[(80, -8), (200, -2), (500, 0), (3000, 1.5), (9000, 1)], brass=[(50, -4), (120, 0), (400, 0), (1500, 1), (3500, 2), (9000, 0)], stab=[(40, -3), (80, 0), (400, 0), (2500, 2), (8000, 1)],
           drums=[(28, -3), (55, 3), (110, 1), (250, -2), (500, -3), (2500, 1), (6000, 2), (12000, 0)], snare=[(80, -14), (180, -1), (400, 0), (3000, 1), (9000, 1)], metal=[(100, -12), (400, 0), (3000, 0), (8000, -2)], fx=[(60, -8), (300, 0), (6000, -1), (14000, -4)],
           pulse=[(30, -1), (60, 1), (200, 0), (700, -2), (1500, -7), (4000, -14)], braam=[(28, -6), (45, 0), (300, 0), (1200, 1), (3000, 0), (8000, -4)], floor=[(30, -2), (70, 0), (300, -2), (1500, -4)], halo=[(100, -12), (300, -1), (2500, 0), (8000, -2)], low=[(30, -2), (60, 1), (200, -1), (900, -2)])
BSEND = dict(spic=('hall', -13, 0), strings=('hall', -8, 0), brass=('hall', -8, 0), stab=('hall', -8, 0), drums=('huge', -13, 0), snare=('hall', -12, 0), metal=('huge', -7, 0), pulse=('room', -16, 0), low=('hall', -14, 0))


def battle_1():
    """'Contact Front': 120 bpm, D minor, 60 bars (2:00)"""
    p = Battle('battle_1', 120, 60, seed=31)
    m = p.m
    G = [(0, 8, 'D2', ['D3', 'A3'], ['F4']), (8, 4, 'Bb1', ['Bb2', 'F3'], ['D4']), (12, 4, 'C2', ['C3', 'G3'], ['E4']), (16, 8, 'D2', ['D3', 'A3'], ['F4']), (24, 4, 'G1', ['G2', 'D3'], ['Bb3']), (28, 4, 'A1', ['A2', 'E3'], ['C#4'])]
    BR = [(0, 8, 'D2', ['D3', 'A3'], ['D4', 'F4']), (8, 8, 'Eb2', ['Eb3', 'Bb3'], ['Eb4', 'G4']), (16, 8, 'D2', ['D3', 'A3'], ['F4', 'A4']), (24, 8, 'A1', ['A2', 'E3'], ['G4', 'C#5'])]
    p.setup([(1, STAT, 1), (5, G, 1), (13, HA2, 2), (29, BR, 1), (37, HB2, 2), (53, G, 1)])
    inten = lambda b: float(np.interp(b, [1, 4, 5, 12, 13, 27, 29, 33, 36, 37, 50, 53, 60], [.58, .72, .76, .8, .8, .88, .5, .6, .84, .9, .95, .84, .86]))
    p.engine(range(1, 29), inten, violas=True)
    p.engine(range(29, 37), inten, violas=False, bass=False)
    p.engine(range(37, 61), inten, violas=True)
    p.engine(range(45, 53), lambda b: .7, violas=False, violins=True, bass=False)
    p.chug(4, (1, .5, .6, 1, .5, .6, 1, .5))
    P1 = dict(big=['9....... 6.......', '9.....7. ....8.6.'], mid=['..3..3.. 3..3..34', '..3..3.. 3..3.456'], sn=['1.1.5.1. 1.1.6.12', '1.1.5.1. 11126133'])
    P2 = dict(big=['9.....6. ..7.....', '9.....6. ..7...67', '9.....6. ..7.....', '9..7..8. 6..7.789'], mid=['..4..4.. 4..4..45', '..4..4.. 4..45565'], ten=['................', '........ ....5678'],
              sn=['2.1261.1 21127113', '2.1261.1 21127234', '2.1261.1 21127113', '2.126123 45678899'], timp=['7....... 5.......', '7....... ....5.6.'], brk=['............5...', '................'])
    P3 = dict(P2, big=['9.....7. ..8...6.', '9.....7. ..8..778', '9.....7. ..8...6.', '9..8..8. 7..8.899'], sn2=['....8... ....8...', '....8... ....8.45'], anv=['........ ........', '........ ....6...'])
    p.groove(range(1, 5), dict(big=['9...............', '................', '7...............', '........ ..6.7.89']), .8)
    p.groove(range(5, 13), P1, .9)
    p.groove(range(13, 29), P2, .92)
    p.groove(range(29, 33), dict(big=['8...............', '................'], mid=['3..3..3. .3..3.3.']), .75)
    p.groove(range(33, 37), dict(big=['8....... 6.......', '8....... 6...7...', '8...7... 7...7...', '8.7.7.8. 77888999'], mid='3..3..3. .3..3.3.', sn=['1111111122222222', '2222222233333333', '3333333344445555', '5555666677788899']), .85)
    p.groove(range(37, 53), P3, 1.0)
    p.groove(range(53, 61), dict(big=['9..7..8. ..7...6.', '9..7..8. 7.7.7.88'], mid='4..4..4. 4..4..45', ten=['..5..5.. ..5..5..', '..5..5.. 55667788'], sn=['2.1261.1 21127113', '2.126123 44556789'], brk=['........ ....6...', '....5... ........'], anv=['........ ........', '........ ......7.']), .95)
    # brass
    for bar, ch in ((5, ['D3', 'A3', 'D4']), (7, ['Bb2', 'F3', 'D4']), (9, ['D3', 'A3', 'D4']), (11, ['G2', 'D3', 'Bb3']), (53, ['D3', 'A3', 'D4']), (55, ['Bb2', 'F3', 'D4']), (57, ['D3', 'A3', 'D4']), (59, ['G2', 'D3', 'Bb3'])):
        p.stab(bar, 0, ch, vel=.86)
        p.stab(bar, 1.5, ch, vel=.72)
        if bar % 4 == 3:
            p.stab(bar + 1, 2.5, [N(x) + (2 if bar % 8 == 7 else 0) for x in ch], vel=.8)
            p.stab(bar + 1, 3, [N(x) + (2 if bar % 8 == 7 else 0) for x in ch], vel=.9)
    p.line('brass', 'horn', x2(A), 13, shape=[(0, .66), (16, .62), (32, .68), (44, .84), (56, .76), (64, .68)], players=4, width=.35, pan=-.15, att=.05, rel=.35)
    p.brass_bed(21, 28, .55)
    p.string_bed(13, 28, .42)
    p.line('lead', 'celli', [(0, 3, 'D4'), (3, .5, 'E4'), (3.5, .5, 'F4'), (4, 4, 'E4'), (8, 3, 'Eb4'), (11, .5, 'F4'), (11.5, .5, 'G4'), (12, 4, 'F4'), (16, 3, 'F4'), (19, .5, 'G4'), (19.5, .5, 'A4'), (20, 4, 'G4'), (24, 4, 'A4'), (28, 4, 'C#5')], 29, shape=[(0, .5), (16, .62), (32, .92)], players=2, pan=.1, att=.08, rel=.4)
    p.string_bed(29, 36, .5, trem=True, up=1)
    p.line('brass', 'horn', x2(B), 37, shape=[(0, .82), (16, .74), (32, .78), (40, .92), (64, .74)], players=4, width=.35, pan=-.2, att=.05, rel=.35)
    p.line('lead', 'violins', x2(B), 37, tr=12, shape=[(0, .8), (16, .72), (40, .9), (64, .74)], players=2, width=.25, pan=-.3, att=.06, rel=.35)
    p.brass_bed(37, 52, .68, horns=False)
    p.string_bed(37, 52, .5)
    for i, (b, l, lo, ten, inn) in enumerate(p.cl):
        if 36 * 4 <= b < 52 * 4:
            p.halo([x + 12 if x < 60 else x for x in inn + ten[-1:]], int(b // 4) + 1, l, 72, beat=b % 4)
    rf = [(0, .5, 'D3'), (.5, .5, 'E3'), (1, .5, 'F3'), (1.5, .5, 'E3'), (2, 1, 'A2'), (3, 1, 'D3')]                  # the motif as a low riff
    for bar in (54, 56, 58, 60):
        for b, l, n in rf:
            m.hit('stab', inst('tbn_stac'), N(n), p.t(bar, b), .84, players=2, pan=.25)
            m.hit('stab', inst('tuba_stac'), N(n) - 12 if N(n) > 46 else N(n), p.t(bar, b), .8)
    p.rise(5, 8, .5)
    p.rise(37, 14, .9)
    for bar, lv_, L in ((5, .5, 6), (13, .7, 6), (37, 1.0, 10), (45, .6, 5), (53, .7, 6)):
        p.swell(bar, 0, L, lv_, .9)
    for bar, v in ((13, .7), (37, .95), (45, .7), (53, .8)):
        p.dr('fx', 'crash', bar, 0, v, gain=.7)
    p.dr('fx', 'gong', 29, 0, .8, semis=-5, gain=.8)
    p.low_brass(('D1', 'D2', 'A2'), 29, 9, .92)
    lv = dict(spic=-21.5, pulse=-26, drums=-20.2, sub=-25, snare=-27, stab=-24, brass=-19.8, strings=-26, lead=-23, halo=-31, fx=-30, metal=-33)
    return p, p.finish(lv, dict(BEQ, lead=BEQ['strings']), sends=dict(BSEND, lead=('hall', -8, 0)), master_eq=[(40, 2), (90, 1), (200, -.5), (400, -1.5), (1000, -1), (3000, -2.5), (6000, -3.5), (12000, -3)], thr=-20, ratio=2.2)


def battle_2():
    """'Under Fire': 144 bpm, E minor, 72 bars (2:00)"""
    p = Battle('battle_2', 144, 72, seed=32)
    m = p.m
    E5 = [(0, 32, 'E2', ['E3', 'B3'], ['E4', 'G4'])]
    R = [(0, 16, 'E2', ['E3', 'B3'], ['G4']), (16, 8, 'C2', ['C3', 'G3'], ['E4']), (24, 4, 'A1', ['A2', 'E3'], ['C4']), (28, 4, 'B1', ['B2', 'F#3'], ['D#4'])]
    TH = [(0, 16, 'E2', ['E3', 'B3'], ['G4']), (16, 8, 'C2', ['C3', 'G3'], ['E4']), (24, 8, 'G1', ['G2', 'D3'], ['B3']), (32, 8, 'A1', ['A2', 'E3'], ['C4']), (40, 8, 'F2', ['F3', 'C4'], ['A4']), (48, 8, 'B1', ['B2', 'F#3'], ['E4']), (56, 8, 'B1', ['B2', 'F#3'], ['D#4'])]
    BK = [(0, 16, 'E2', ['E3', 'B3'], ['E4', 'F4']), (16, 16, 'F2', ['F3', 'C4'], ['F4', 'A4'])]
    p.setup([(1, E5, 1), (9, R, 1), (17, R, 1), (25, TH, 1), (41, BK, 1), (49, TH, 1), (65, E5, 1)])
    inten = lambda b: float(np.interp(b, [1, 8, 9, 24, 25, 40, 41, 48, 49, 64, 65, 72], [.55, .74, .82, .86, .84, .9, .5, .84, .92, .97, .92, .92]))
    p.engine(range(9, 41), inten, violas=False, acc=(0, 3, 6, 10, 12, 14))
    p.engine(range(49, 65), inten, violas=True, acc=(0, 3, 6, 10, 12, 14))
    # nervous violins: motif in sixteenths
    mot = ['E4', 'F#4', 'G4', 'F#4', 'B3', 'B3', 'E4', 'E4', 'E4', 'F#4', 'G4', 'F#4', 'B3', 'C4', 'B3', 'A3']
    for bar in list(range(5, 41)) + list(range(49, 73)):
        lo, ten, inn = p.at((bar - 1) * 4)
        sh = {4: 0, 0: 0, 9: 0, 11: 0, 7: 0, 5: 0}.get(lo % 12, 0)
        for i, n in enumerate(mot):
            x = N(n) + sh
            if lo % 12 == 5 and x % 12 in (6, 11):                      # over the F chord the scale is bent to fit
                x += 1 if x % 12 == 11 else -1
            if lo % 12 == 11 and x % 12 == 7 and inn[0] % 12 == 3:
                x -= 1
            m.hit('spic', inst('violas_spic' if bar < 9 else 'violins_spic'), x + (12 if bar >= 33 else 0), p.t(bar, i * .25), inten(bar) * (.92 if i % 4 == 0 else .62), pan=-.35)
    p.chug(4, (1, .5, .5, 1, .5, .5, 1, .5, .5, .5, 1, .5, 1, .5, 1, .5))
    riff = {0: 0, 3: 0, 6: 1, 10: 0, 12: 3, 14: 2}                       # low brass: E E F E G F#
    for bar in list(range(9, 25)) + list(range(65, 72)):
        if bar % 2 == 1 or bar >= 65:
            lo, ten, inn = p.at((bar - 1) * 4)
            for i, o in riff.items():
                n = lo + 12 + (o if lo % 12 in (4, 9) else {1: 2, 3: 4, 2: 2}.get(o, 0))
                m.hit('stab', inst('tbn_stac'), n, p.t(bar, i * .25), .9 if i == 0 else .78, players=2, pan=.25)
                m.hit('stab', inst('tuba_stac'), n - 12 if n > 41 else n, p.t(bar, i * .25), .85)
                m.hit('stab', inst('horn_stac'), n + 12, p.t(bar, i * .25), .8, players=2, pan=-.25)
    T = [(0, 6, 'D4'), (6, 1, 'E4'), (7, 1, 'F4'), (8, 4, 'E4'), (12, 4, 'A3'), (16, 6, 'Bb3'), (22, 1, 'C4'), (23, 1, 'D4'), (24, 8, 'A3'), (32, 6, 'G4'), (38, 1, 'F4'), (39, 1, 'E4'), (40, 4, 'Eb4'), (44, 4, 'G4'), (48, 8, 'A4'), (56, 8, 'G#4')]
    T = [(b, l, {'G#4': 'C#4'}.get(n, n)) for b, l, n in T]              # last two bars land on the leading note
    p.line('brass', 'horn', T, 25, tr=2, shape=[(0, .74), (24, .7), (48, .88), (64, .8)], players=4, width=.35, pan=-.15, att=.045, rel=.3)
    p.line('brass', 'horn', T, 49, tr=2, shape=[(0, .84), (24, .8), (48, .98), (64, .9)], players=4, width=.35, pan=-.15, att=.045, rel=.3)
    p.line('brass', 'trumpet', T, 49, tr=2, shape=[(0, .6), (24, .56), (48, .76), (64, .7)], players=2, width=.2, pan=.05, att=.045, rel=.3, gain=.55)
    p.line('lead', 'violins', T, 49, tr=14, shape=[(0, .8), (24, .76), (48, .92), (64, .86)], players=2, width=.25, pan=-.3, att=.05, rel=.3)
    p.brass_bed(33, 40, .62)
    p.brass_bed(49, 64, .72)
    p.string_bed(25, 40, .5, trem=True)
    p.string_bed(49, 64, .55, trem=True)
    # rising chromatic alarm in the break and at the start
    for i, n in enumerate(['B4', 'C5', 'C#5', 'D5', 'D#5', 'E5', 'F5', 'F#5']):
        p.pad('strings', 'violins_trem', n, 41 + i, 4.1, .34 + .07 * i, att=.1, rel=.3, pan=-.3)
        p.pad('strings', 'violas_trem', N(n) - 12, 41 + i, 4.1, .34 + .07 * i, att=.1, rel=.3, pan=.1)
    p.pad('strings', 'violins_trem', 'E5', 1, 32, [(0, .15), (1, .62)], att=1.0, rel=.4, pan=-.35)
    p.pad('strings', 'violins_trem', 'F5', 3, 24, [(0, .08), (1, .52)], att=1.5, rel=.4, pan=-.15)
    M1 = dict(big=['9..7..8. ..7...6.', '9..7..8. ..7..788'], mid='4..4..4. ..4.4.45', brk=['........ ....7...', '....6... ....7.6.'], sn=['21127112 11127113', '21127112 11227345'], anv=['................', '........ ....7...'])
    M2 = dict(big=['9..7..8. ..8...7.', '9..7..8. ..8.7.88', '9..7..8. ..8...7.', '9..8..8. 8.8.8889'], mid='5..5..5. ..5.5.56', ten=['................', '........ ..567789'], sn=['31138113 11238114', '31138113 12238456'], sn2=['....9... ....9...', '....9... ....9.56'],
              brk=['..6..... ....7...', '....7... ..6.7.6.'], anv=['........ ......7.', '........ ....8...'], timp='8....... ..6.....')
    p.groove(range(1, 9), dict(big=['9..7..8. ........', '................', '9..7..8. ........', '........ ..6.7.89'], brk=['........ ....6...', '....5... ....6.5.'], met=['........ ..7.....', '..6..... ........'], rim=['3.3.3.3. 3.3.3.35', '3.3.3.3. 3.353535']), lambda b: .7 + .03 * b)
    p.groove(range(9, 25), M1, .95)
    p.groove(range(25, 41), M2, .93)
    p.groove(range(41, 45), dict(big=['9...............', '................'], met=['....7... ..6.....', '..6..... ....7...']), .9)
    p.groove(range(45, 49), dict(big=['9....... 7.......', '9....... 7...7...', '9...7... 8...8...', '9.8.8.9. 88889999'], sn=['1122112211221122', '2233223322332233', '3344334433443344', '5566667777888999'], brk='....5... ....6...'), .9)
    p.groove(range(49, 65), M2, 1.0)
    p.groove(range(65, 72), dict(M2, big=['9..8..9. ..8.8.8.', '9..8..9. 8.8.8899'], ten=['..6..6.. ..6..6.6', '..6..6.. 66778899']), 1.0)
    p.groove([72], dict(big='9..9..9. 9.......', sn='31138113 9.......', brk='7..7..7. 8.......', mid='5..5..5. 7.......'), 1.0)
    p.stab(72, 2, ['E3', 'B3', 'E4'], vel=1.0)
    p.dr('fx', 'gong', 72, 2, 1.0, semis=-7, gain=.7)
    for i, (b, l, lo, ten, inn) in enumerate(p.cl):
        if 48 * 4 <= b < 64 * 4:
            p.halo([x + 12 if x < 60 else x for x in inn + ten[-1:]], int(b // 4) + 1, l, 78, beat=b % 4)
    p.rise(9, 14, .7)
    p.rise(49, 18, .95)
    for bar, lv_, L in ((9, .8, 8), (25, .7, 6), (49, 1.0, 12), (65, .8, 6)):
        p.swell(bar, 0, L, lv_, .9)
    for bar, v in ((9, .85), (25, .8), (33, .6), (49, 1.0), (57, .8), (65, .9)):
        p.dr('fx', 'crash', bar, 0, v, gain=.7)
    p.low_brass(('E1', 'E2', 'B2'), 41, 12, .94)
    p.low_brass(('F1', 'F2', 'C3'), 45, 12, 1.0)
    lv = dict(spic=-22, pulse=-26, drums=-20, sub=-25, snare=-26, stab=-23, brass=-19.8, strings=-27, lead=-23, halo=-31, fx=-29.5, metal=-29.5)
    return p, p.finish(lv, dict(BEQ, lead=BEQ['strings']), sends=dict(BSEND, lead=('hall', -8, 0)), master_eq=[(40, 2), (90, 1), (200, -.5), (400, -1.5), (1000, -1.5), (3000, -3), (6000, -4), (12000, -3.5)], thr=-20, ratio=2.2)


def battle_3():
    """'Iron Tide': 100 bpm in a heavy 12/8, G minor, 50 bars (2:00); for armour on the move"""
    p = Battle('battle_3', 100, 50, seed=33)
    m = p.m
    tr = -7
    G = [(0, 8, 'D2', ['D3', 'A3'], ['F4']), (8, 4, 'Bb1', ['Bb2', 'F3'], ['D4']), (12, 4, 'A1', ['A2', 'E3'], ['C#4'])]
    BX = [(0, 4, 'Bb1', ['Bb2', 'F3'], ['D4', 'F4']), (4, 4, 'C2', ['C3', 'G3'], ['E4', 'G4']), (8, 4, 'D2', ['D3', 'A3'], ['F4', 'A4']), (12, 4, 'F1', ['F2', 'C3'], ['A3', 'C4']), (16, 4, 'G1', ['G2', 'D3'], ['Bb3', 'D4']), (20, 4, 'Eb2', ['Eb3', 'Bb3'], ['G4', 'Bb4']), (24, 4, 'A1', ['A2', 'E3'], ['D4', 'G4']), (28, 4, 'A1', ['A2', 'E3'], ['C#4', 'G4'])]
    p.setup([(1, [(0, 8, 'D2', ['D3', 'A3'], ['F4'])], 1), (3, G, 1), (7, G, 1), (11, HA2, 2), (27, BX, 1), (35, [(0, 8, 'D2', ['D3', 'A3'], ['F4']), (8, 8, 'Eb2', ['Eb3', 'Bb3'], ['G4']), (16, 8, 'D2', ['D3', 'A3'], ['F4']), (24, 8, 'A1', ['A2', 'E3'], ['C#4'])], 1), (43, HA2, 1)], tr=tr)
    inten = lambda b: float(np.interp(b, [1, 3, 10, 11, 26, 27, 34, 35, 42, 43, 50], [.8, .78, .84, .82, .92, .72, .9, .86, .92, .95, .95]))
    # triplet engine: low strings gallop
    for bar in range(3, 51):
        if 27 <= bar < 31:
            continue
        v = inten(bar)
        for i in range(12):
            bt = (bar - 1) * 4 + i / 3
            lo, ten, inn = p.at(bt)
            a = i % 3 == 0
            if i % 3 == 1 and bar % 2 and bar < 11:
                continue
            r2 = lo + 12 if lo < 36 else lo
            m.hit('spic', inst('celli_spic'), r2 + (0 if a else (12 if i % 6 == 5 else 0)), bt * p.q, v * (1 if a else .66), pan=.28)
            m.hit('spic', inst('bass_spic'), lo if lo >= 28 else lo + 12, bt * p.q, v * (1 if a else .6), pan=.1)
            if bar >= 11:
                pc = triad(ten, inn, lo)
                c = pc[(i // 3 + (i % 3 > 0)) % len(pc)]
                m.hit('spic', inst('violas_spic'), 50 + (c - 50) % 12 + (12 if a else 0), bt * p.q, v * (.9 if a else .6), pan=-.15)
    for b, l, lo, ten, inn in p.cl:
        f = lo if lo >= 26 else lo + 12
        p.pad('organ', 'organ_ped', f if f >= 29 else f + 12, int(b // 4) + 1, l + .1, .8, beat=b % 4, att=.05, rel=.25)
    p.chug(3, (1, .5, .7))
    N12 = dict(big=['9....7 8....6', '9....7 8..678'], mid=['..4..4 ..4..4', '..4..4 ..4.56'], sn=['3.13.2 7.13.2', '3.13.2 7.2345'], brk=['...... 6.....', '...... 6..5..'], timp=['8..... 7.....', '8..... 7....6'])
    N12b = dict(N12, big=['9....7 9....7', '9....7 9..889'], ten=['...... ......', '...... ..5678'], sn2=['...... 9.....', '...... 9...56'], anv=['...... ......', '...... 7.....'], sn=['313313 713313', '313313 723456'])
    p.groove([1, 2], dict(big=['9..... ......', '8..... 7..789'], brk=['...... 6.....', '...... ......']), .95)
    p.groove(range(3, 11), N12, .92)
    p.groove(range(11, 27), N12b, .95)
    p.groove(range(27, 31), dict(big=['8..... ......', '7..... ......'], sn=['1.11.1 2.11.1', '1.11.1 2.1222']), .85)
    p.groove(range(31, 35), dict(big=['9..... 7.....', '9..... 7..7..', '9....7 8..8..', '9..8.8 888999'], sn=['212212 312212', '323323 423323', '434434 534455', '556667 778899'], timp='7..... 6.....'), .92)
    p.groove(range(35, 43), dict(big=['9..... ....67', '9..... 8.....', '9..... ....67', '9..... 8..889'], met=['...7.. ......', '...... ...7..'], brk=['...... 8.....', '...... 8..6.6'], anv=['...... ......', '..7... ......'], sn=['......7.....', '......7..345'], ten=['..5.55 ......', '..5.55 ..5678']), 1.0)
    p.groove(range(43, 51), N12b, 1.0)
    # the march: trombones and tuba carry the theme, horns above
    sh = [(0, .8), (16, .74), (32, .8), (44, .94), (56, .86), (64, .8)]
    p.line('brass', 'tbn', x2(A), 11, tr=tr, shape=sh, players=3, width=.3, pan=.2, att=.045, rel=.3)
    p.line('brass', 'tuba', x2(A), 11, tr=tr - 12, shape=sh, players=2, width=.1, att=.045, rel=.3)
    p.line('brass', 'horn', x2(A), 19, tr=tr + 12, dyn=.0, players=1, gain=0) if False else None
    p.line('brass', 'horn', [(b, l, n) for b, l, n in x2(A) if b >= 32], 11, tr=tr + 12, shape=[(32, .74), (44, .9), (64, .76)], players=4, width=.35, pan=-.25, att=.05, rel=.3)
    p.line('lead', 'violins', [(0, 4, 'F5'), (4, 4, 'E5'), (8, 3, 'A5'), (11, 1, 'G5'), (12, 4, 'F5'), (16, 4, 'G5'), (20, 3, 'Bb5'), (23, 1, 'A5'), (24, 4, 'G5'), (28, 4, 'E5')], 27, tr=tr, shape=[(0, .5), (16, .68), (32, .9)], players=2, width=.25, pan=-.3, att=.12, rel=.4)
    p.line('brass', 'horn', [(0, 3, 'D4'), (3, .5, 'E4'), (3.5, .5, 'F4'), (4, 4, 'E4'), (8, 3, 'F4'), (11, .5, 'G4'), (11.5, .5, 'A4'), (12, 4, 'F4'), (16, 4, 'Bb4'), (20, 4, 'G4'), (24, 4, 'A4'), (28, 4, 'C#5')], 27, tr=tr, shape=[(0, .5), (16, .7), (32, .94)], players=3, width=.3, pan=-.2, att=.08, rel=.4)
    p.string_bed(27, 34, .5, trem=True)
    p.brass_bed(31, 34, .62)
    for bar, ch in ((35, ['D1', 'D2', 'A2']), (37, ['Eb1', 'Eb2', 'Bb2']), (39, ['D1', 'D2', 'A2']), (41, ['A1', 'E2', 'A2'])):
        ch = [N(x) + tr if N(x) + tr >= 24 else N(x) + tr + 12 for x in ch]
        p.low_brass(ch, bar, 6.5, 1.0)
        for x in (ch[1] + 12, ch[2] + 12):
            p.pad('brass', 'tbn', x, bar, 5, [(0, .98), (.25, .9), (1, .35)], att=.03, rel=.5, players=3, width=.4, pan=.1)
        p.pad('brass', 'tuba', ch[1] if ch[1] >= 29 else ch[1] + 12, bar, 5, [(0, .98), (1, .4)], att=.03, rel=.5, players=2)
        p.pad('brass', 'horn', ch[2] + 24 if ch[2] + 24 < 70 else ch[2] + 12, bar, 5, [(0, .95), (1, .4)], att=.03, rel=.5, players=3, width=.4, pan=-.2)
    sh = [(0, .92), (8, .86), (20, 1.0), (32, .9)]
    p.line('brass', 'horn', A, 43, tr=tr + 12, shape=sh, players=4, width=.35, pan=-.25, att=.04, rel=.3)
    p.line('brass', 'tbn', A, 43, tr=tr, shape=sh, players=3, width=.3, pan=.25, att=.04, rel=.3)
    p.line('lead', 'violins', A, 43, tr=tr + 24, shape=[(a, v - .1) for a, v in sh], players=2, width=.25, pan=-.3, att=.05, rel=.3)
    p.brass_bed(43, 50, .7)
    for b, l, lo, ten, inn in p.cl:
        if 18 * 4 <= b < 26 * 4 or b >= 42 * 4:
            p.halo([x + 12 if x < 55 else x for x in inn + ten[-1:]], int(b // 4) + 1, l, 76, beat=b % 4)
    p.rise(35, 14, .95)
    for bar, lv_, L in ((3, .5, 5), (11, .8, 6), (19, .6, 4), (35, 1.0, 10), (43, .9, 6)):
        p.swell(bar, 0, L, lv_, .9)
    for bar, v in ((11, .85), (19, .7), (35, .95), (39, .7), (43, 1.0)):
        p.dr('fx', 'crash', bar, 0, v, gain=.7)
    for bar in (1, 35):
        p.dr('fx', 'gong', bar, 0, .9, semis=-7, gain=.8)
    lv = dict(spic=-22, pulse=-26, organ=-28, drums=-18.5, sub=-24.5, snare=-26.5, brass=-20.5, strings=-27, lead=-25, halo=-29.5, fx=-28, metal=-30)
    return p, p.finish(lv, dict(BEQ, lead=BEQ['strings'], organ=[(25, -2), (50, 1), (150, -1), (600, -4)]), sends=dict(BSEND, lead=('hall', -8, 0)), master_eq=[(40, 2), (90, 1), (200, -.5), (400, -1.5), (1000, -1), (3000, -2.5), (6000, -3.5), (12000, -3)], thr=-20, ratio=2.2)


def victory():
    """25 s, D minor turning to D major; the motif climbs instead of falling"""
    p = Piece('victory', 72, 7.5, loop=False, seed=41)
    Z = 10.4                                          # beats of the final chord
    m = p.m
    H = [(1, 0, 4, 'D2', ['D3', 'A3'], ['F4']), (2, 0, 4, 'C2', ['C3', 'G3'], ['E4', 'C4']), (3, 0, 4, 'Bb1', ['Bb2', 'F3'], ['D4', 'F4']), (4, 0, 2, 'C2', ['C3', 'G3'], ['E4', 'G4']), (4, 2, 2, 'A1', ['A2', 'E3'], ['C#4', 'A4']), (5, 0, Z, 'D2', ['D3', 'A3'], ['F#4', 'D4'])]
    for bar, bt, l, lo, ten, inn in H:
        d = [(0, .84), (.25, .88), (.6, .66), (1, .34)] if l > 5 else .72
        p.pad('low', 'bass', lo, bar, l + .05, d, beat=bt, players=3, att=.08, rel=.5 if l < 5 else 1.6)
        p.pad('brass', 'tuba', lo, bar, l, d, beat=bt, att=.06, rel=.4 if l < 5 else 1.4)
        for n in ten:
            p.pad('brass', 'tbn', n, bar, l, d, beat=bt, att=.07, rel=.4 if l < 5 else 1.4, players=2, width=.25, pan=.3)
            p.pad('strings', 'celli', n, bar, l + .1, d, beat=bt, att=.12, rel=.5 if l < 5 else 1.6, pan=.3)
        for n in inn:
            p.pad('strings', 'violas', n, bar, l + .1, d, beat=bt, att=.12, rel=.5 if l < 5 else 1.6)
        p.halo(inn + ten[-1:], bar, l, 72, beat=bt)
    mel = [(0, 3, 'D4'), (3, .5, 'E4'), (3.5, .5, 'F4'), (4, 2, 'E4'), (6, 2, 'G4'), (8, 2, 'F4'), (10, 2, 'Bb4'), (12, 1, 'G4'), (13, 1, 'C5'), (14, 2, 'A4'), (16, Z, 'D5')]
    sh = [(0, .74), (6, .76), (14, .92), (18, .95), (26.4, .34)]
    p.line('brass', 'horn', mel[:-1] + [(16, Z, 'A4')], 1, shape=sh, players=4, width=.35, pan=-.2, att=.05, rel=1.2)
    p.line('strings', 'violins', mel, 1, shape=[(a, v - .04) for a, v in sh], players=2, width=.3, pan=-.3, att=.08, rel=1.6)
    p.line('strings', 'violins', [(b, l, N(n) + 12) for b, l, n in mel if N(n) < 73], 1, shape=[(a, v - .12) for a, v in sh], players=1, pan=-.45, att=.08, rel=1.6, gain=.7)
    p.line('brass', 'trumpet', [(12, 1, 'G4'), (13, 1, 'C5'), (14, 2, 'A4'), (16, Z, 'D5')], 1, shape=[(12, .5), (17, .72), (26.4, .2)], players=2, width=.15, att=.05, rel=1.2, gain=.55)
    for bar in (1, 2, 3, 4):
        p.big(bar, 0, .84, .8)
        p.big(bar, 2.5, .55, .3)
        p.big(bar, 3, .66, .4)
        p.dr('drums', 'timp1_hit', bar, 0, .8)
        for b, v in ((0, .7), (.75, .3), (1, .5), (1.5, .3), (1.75, .34), (2, .66), (2.5, .3), (2.75, .36), (3, .55), (3.25, .36), (3.5, .42), (3.75, .5)):
            p.dr('snare', 'snare_field', bar, b, v, pan=.15)
    p.roll('drums', 'timp1_hit', 4, 2, 2, .4, .95, div=8)
    p.roll('snare', 'snare', 4, 2, 2, .2, .85, div=12)
    p.big(5, 0, 1.0, 1.0)
    p.dr('fx', 'crash', 5, 0, 1.0, gain=.9)
    p.dr('fx', 'crash', 1, 0, .6, gain=.6)
    p.swell(5, 0, 5, 1.0, 1.0)
    p.dr('fx', 'gong', 5, 0, .6, semis=-5, gain=.6)
    p.roll('drums', 'timp1_hit', 5, 0, 7, .8, .10, div=8, curve=.7)
    p.big(5, 4, .5, .5)
    p.big(5, 8, .42, .5)
    for b, n, v in ((3, 'D5', .4), (4.5, 'E5', .32), (5.25, 'F#5', .4), (6, 'E5', .36), (7.5, 'A5', .36), (9, 'D5', .3)):
        m.hit('piano', inst('piano'), N(n), p.t(5, b), v, human=.01)
    lv = dict(strings=-20.5, brass=-19.5, low=-25, drums=-22, sub=-26, snare=-28, fx=-28, halo=-28, piano=-31)
    eq = dict(strings=[(60, -6), (150, -1), (300, 0), (1500, 1), (3500, 1.5), (9000, 1)], brass=[(60, -4), (200, 0), (3000, 1.5), (8000, 0)], low=[(30, -3), (60, 0), (400, -1), (3000, -2)], drums=BEQ['drums'], halo=BEQ['halo'])
    return p, p.finish(lv, eq, master_eq=[(40, 2.5), (90, 1.5), (200, 0), (400, -2.5), (800, -3), (1500, -2.5), (3000, -1.5), (8000, -1)])


def defeat():
    """25 s, D minor; the motif falls apart"""
    p = Piece('defeat', 60, 6.25, loop=False, seed=42)
    m = p.m
    p.floor('D2', [(1, 4)], dyn=.34)
    H = [(1, 4, 'D2', ['D3', 'A3'], ['F3']), (2, 4, 'C2', ['C3', 'G3'], ['E3']), (3, 4, 'Bb1', ['Bb2', 'F3'], ['D3']), (4, 4, 'G1', ['G2', 'D3'], ['Bb2', 'E3']), (5, 4.4, 'D2', ['D3', 'A2'], ['D3'])]
    for bar, l, lo, ten, inn in H:
        d = [(0, .4), (.4, .46), (1, .3)] if bar < 5 else [(0, .36), (1, .1)]
        p.pad('low', 'bass', lo, bar, l + .1, d, players=2, att=.5, rel=.9 if bar < 5 else 1.6)
        for n in ten:
            p.pad('strings', 'celli', n, bar, l + .1, d, att=.6, rel=1.0 if bar < 5 else 1.6, pan=.3)
        for n in inn:
            if N(n) >= 48:
                p.pad('strings', 'violas', n, bar, l + .1, d, att=.6, rel=1.0 if bar < 5 else 1.6)
    p.line('lead', 'celli', [(1, 2.5, 'D4'), (3.5, .75, 'E4'), (4.25, .75, 'F4'), (5, 2, 'E4'), (7, 1.8, 'A3'), (9, 2.5, 'Bb3'), (11.5, 1.2, 'A3'), (13, 1.6, 'G3'), (14.6, 1.2, 'E3'), (16, 4.4, 'D3')], 1, shape=[(1, .5), (5, .62), (9, .55), (16, .42), (20.4, .12)], players=2, width=.1, att=.15, rel=1.4)
    p.line('brass', 'horn', [(12, 3.8, 'D4'), (16, 4, 'A3')], 1, shape=[(12, .3), (16, .34), (20, .1)], players=2, width=.2, pan=-.3, att=.4, rel=1.5)
    for b, n, v in ((0, 'D2', .44), (0.02, 'D1', .42), (6, 'A4', .32), (10.5, 'F4', .34), (16, 'D2', .5), (16.02, 'D1', .5), (17.5, 'A3', .3), (19, 'D4', .28)):
        m.hit('piano', inst('piano'), N(n), b * p.q, v, human=.01)
    for b, v in ((0, .62), (.75, .42), (4, .55), (4.75, .38), (8, .5), (8.75, .34), (12, .44), (12.9, .3), (16, .62)):
        p.big(1, b, v, .7)
    p.dr('fx', 'gong', 5, 0, .5, semis=-5, gain=.8)
    p.dr('fx', 'cym_bow', 1, 1, .4, semis=-9, gain=.4)
    p.dr('fx', 'gong_scrape', 3, 2, .5, semis=-12, gain=.4)
    lv = dict(strings=-23, lead=-20.5, low=-26, brass=-28, drums=-26, sub=-30, fx=-31, piano=-26, floor=-30)
    eq = dict(strings=[(60, -6), (150, -1), (300, 0), (3500, .5), (9000, 0)], lead=[(60, -6), (150, 0), (1500, 1), (3500, 1), (9000, 0)], piano=[(60, -3), (200, -1), (500, 0), (9000, -4)], drums=BEQ['drums'], floor=[(30, -2), (70, 0), (200, -1), (500, -3)])
    return p, p.finish(lv, eq, sends=dict(lead=('hall', -6, 0), piano=('huge', -4, 0)), master_eq=[(40, 1), (100, 1), (200, -.5), (400, -2.5), (1000, -1.5), (3000, 0), (8000, 2)], autom=dict(lead=[(1, 0), (5, 0), (5.6, -2), (5.9, -4.5), (6.2, -3)]))
