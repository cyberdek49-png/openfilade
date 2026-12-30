"""Endless sounds from recordings. A recording is cut into long pieces that are joined where the waves fit best; the last piece joins the first one, so the result has no seam at all (it is periodic) and does not repeat a short pattern."""
from parts import *
from scipy.signal import find_peaks
SFXO = 'unz_openttd-opensfx/'
JETS = [SFXO + '59__Mach_1__Jet_take_off_._Original__Landing_Jet_5__Close_.wav_.wav', SFXO + '09__Early_jet_take_off_._Original__Passenger_jet_departs_2.wav_.wav', SFXO + '61__Modern_jet_take_off_._Original__5_Navy-Blue-Angels-jets_CLI.wav', 'deb_supertuxkart-data/usr/share/games/supertuxkart/data/sfx/airplane_jetEngine.ogg']   # real jets close by
def _join(c, m):
    """normalised correlation of the piece c with every place in m"""
    k = len(c); q = fftconvolve(m, c[::-1], 'valid'); e = np.sqrt(np.maximum(np.convolve(m ** 2, np.ones(k), 'valid') if k < 64 else (lambda s: s[k:] - s[:-k])(np.concatenate([[0], np.cumsum(m ** 2)])), 1e-12) * ((c ** 2).sum() + 1e-12)); return q / e
def texture(x, n, r, seg=(.8, 1.8), xf=.10):
    """recording (mono or stereo) -> periodic signal of n samples"""
    X = sec(xf); m = mid(x); m = m - m.mean(); M = len(x)
    if M >= n + X + sec(.4):                                   # long recording: one piece, the start is chosen so that it follows its own end
        A = np.unique(r.integers(0, M - n - X, 500)); s = [float(np.dot(m[a:a + X], m[a + n:a + n + X]) / np.sqrt((m[a:a + X] ** 2).sum() * (m[a + n:a + n + X] ** 2).sum() + 1e-12)) for a in A]; a = int(A[int(np.argmax(s))])
        for d in range(-40, 41, 4):
            b = a + d
            if 0 <= b < M - n - X: q = float(np.dot(m[b:b + X], m[b + n:b + n + X]) / np.sqrt((m[b:b + X] ** 2).sum() * (m[b + n:b + n + X] ** 2).sum() + 1e-12)); a, s = (b, [q]) if q > max(s) else (a, s)
        P = [(0, a, max(s))]
    else:
        lim = M - X - 2; lo = min(sec(seg[0]), int(lim * .55)); hi = min(sec(seg[1]), int(lim * .85)); t = 0; D = []
        while t < n: D.append(int(r.integers(lo, max(lo + 1, hi)))); t += D[-1]
        D = [int(d * n / t) for d in D]; D[-1] += n - sum(D); p = int(r.integers(0, max(1, lim - D[0]))); P = [[0, p, 1.0]]; t = D[0]; p0 = p
        for i in range(1, len(D)):
            c = m[p + D[i - 1]:p + D[i - 1] + X]; q = _join(c, m)[:max(1, lim - D[i])]
            if i == len(D) - 1: w = _join(m[p0:p0 + X], m)[D[i]:D[i] + len(q)]; q = q[:len(w)] + w
            z = p + D[i - 1]; g = sec(.12); q = q.copy(); q[max(0, z - g):z + g] -= .4; k, _ = find_peaks(q); k = k if len(k) else np.array([int(np.argmax(q))]); k = k[np.argsort(-q[k])[:4]]; k = k[q[k] > q[k[0]] - .08]; p = int(k[int(r.integers(len(k)))]); P.append([t, p, 1.0]); t += D[i]
        for i in range(len(P)):                                 # correlation of every join (previous piece running on / this piece)
            a = P[i - 1]; la = D[i - 1]; u, v = m[a[1] + la:a[1] + la + X], m[P[i][1]:P[i][1] + X]; P[i][2] = float(np.clip(np.dot(u, v) / np.sqrt((u ** 2).sum() * (v ** 2).sum() + 1e-12), -.2, 1))
    o = np.zeros((n,) + x.shape[1:]); T = np.linspace(0, 1, X); gi, go = np.sin(np.pi / 2 * T), np.cos(np.pi / 2 * T)
    for i, (t, p, rho) in enumerate(P):
        nx = P[(i + 1) % len(P)]; L = ((nx[0] - t) if i + 1 < len(P) else n - t); s = x[p:p + L + X].copy(); s = pad(s, L + X); f = lambda c: np.sqrt(gi ** 2 + go ** 2 + 2 * max(c, 0) * gi * go); s[:X] *= col(gi / f(rho), s); s[-X:] *= col(go / f(nx[2]), s); place(o, s, t)
    return o
def place(o, s, i, g=1.0):
    """add s into the endless signal o at sample i"""
    n = len(o); i = int(i) % n
    while len(s): m = min(len(s), n - i); o[i:i + m] += s[:m] * g; s = s[m:]; i = 0
def circ(f, x):
    """run any processor on an endless signal without breaking it"""
    n = len(x); k = min(n, sec(2.0)); return f(np.concatenate([x[-k:], x, x[:k]]))[k:k + n]
def src(path, t0=0.0, t1=None, speed=1.0, hpf=30, ch='mix', dn=0.0, flat=0.0):
    """a recording at equal power; flat: seconds, brings something that comes nearer and goes away again to one level"""
    x = hp(take(path, t0, t1, ch, speed), hpf); x = denoise(x, dn) if dn else x; x = x / col(np.sqrt(np.maximum(uniform_filter1d(mid(x) ** 2, sec(flat), mode='nearest'), 0)) + 1e-6, x) if flat else x; return x / (np.sqrt((x ** 2).mean()) + 1e-9) * .1
def tex(r, n, path, t0=0.0, t1=None, speed=1.0, hpf=30, ch='mix', seg=(.8, 1.8), xf=.10, dn=0.0, flat=0.0): return texture(src(path, t0, t1, speed, hpf, ch, dn, flat), n, r, seg, xf)
def wide(r, n, path, common=.7, **kw):
    """stereo from one recording: middle, left and right are different pieces of it"""
    a, b, c = tex(r, n, path, **kw), tex(r, n, path, **kw), tex(r, n, path, **kw); return np.stack([c * common + a * .7, c * common + b * .7], 1)
def sides(r, n, pa, pb, common=None, g=.7, **kw):
    """two recordings, one per side"""
    a, b = tex(r, n, pa, **kw), tex(r, n, pb, **kw); o = np.stack([a + .35 * b, b + .35 * a], 1); return o + st(common) * g if common is not None else o
def around(x, q, wet, sp=.8, tilt=0.0, dur=.7):
    """the recorded echo of a place around an endless sound (stereo)"""
    ir = land(*P_(q), dur=dur, sp=sp, tilt=tilt); n = len(x); s = st(x); H = np.zeros((n, 2)); place(H, ir[:n], 0); w = np.fft.irfft(np.fft.rfft(s, axis=0) * np.fft.rfft(H, axis=0), n, axis=0); return s + w * np.sqrt((s ** 2).mean() / ((w ** 2).mean() + 1e-15)) * lin(wet)
def P_(q):
    from build_smallarms import P
    return P(q)
def swing(n, r, path, lo=.05, hi=.5, depth=.5, speed=1.0, t0=0.0):
    """slow irregular level movement taken from the envelope of a recording (wind, traffic)"""
    x = src(path, t0, None, speed, 40); e = lp0(np.abs(x), 1 / hi, 1) if 0 else uniform_filter1d(np.abs(x), sec(max(.05, hi)), mode='wrap'); e = e / (e.mean() + 1e-9); e = e[:n + sec(1)] if len(e) > n + sec(1) else np.tile(e, n // max(1, len(e)) + 2)[:n + sec(1)]; k = sec(1); w = np.linspace(0, 1, k); e = np.concatenate([e[:k] * w + e[n:n + k] * (1 - w), e[k:n]]); return np.clip(1 + depth * (e - 1), .15, 3)[:, None]
def endless(id, y, loud, kind='loop', prof=None, am=.6, dr=4, stereo=(.3, .7), peak=-2.0, br=160, k=1, thr=-16, ratio=2, steady=5.0, mono=120, even=False, **kw):
    """master and store an endless signal with 60-140 ms of run-in and run-out on both ends: seamless as a whole file, and between loopStart and loopEnd whatever a decoder does with its padding; steady: how far (dB) a whistle may stand out (None: leave them)"""
    y = st(y); y = calm(y, steady) if steady else y; y = y / np.abs(y).max()
    if prof is not None: y = circ(lambda x: match(x, prof, am, 12, -16, 2), y)
    y = circ(lambda x: comp(x / np.abs(x).max(), thr, ratio, .01, .2), y); y = circ(lambda x: sat(x, dr), y / np.abs(y).max()) if dr else y
    if even: e = lambda s: np.sqrt(uniform_filter1d(uniform_filter1d((y ** 2).mean(1), sec(s), mode='wrap'), sec(s / 2), mode='wrap')) + 1e-9; y = y * np.clip(e(1.4) / e(.1), .85, 1.7)[:, None]    # a machine under constant load: no join may breathe
    y = calm(y, steady) if steady else y; y = circ(lambda x: bassmono(x, mono), y); y = sidebands(circ(lambda x: setcorr(x, *stereo, a=0, f=max(100, mono + 20)), y), max(.06, stereo[0] / 2), stereo[1], 4, True) if stereo else y; y = y - y.mean(0)
    n = len(y); m1 = y.mean(1); F = np.fft.rfft(m1); ac = np.fft.irfft(np.abs(F) ** 2, n); lo_, hi_ = sec(.16), sec(.28); q = lo_ + int(np.argmax(ac[lo_:hi_])); m = q // 2; rho = float(np.clip(ac[2 * m] / ac[0], 0, .98))
    a, b = y[:m], y[n - 2 * m:n - m]; t = np.linspace(0, 1, m); gi, go = np.sin(np.pi / 2 * t), np.cos(np.pi / 2 * t); z = np.sqrt(gi ** 2 + go ** 2 + 2 * rho * gi * go); f = np.concatenate([y[n - m:], y, a * (go / z)[:, None] + b * (gi / z)[:, None]])
    d = put(id, k, f, kind, loud, peak, br, loop=(m, m + n), stereo=None, **kw); c = [loop_check(d)] + [loop_check(d[m - s if m >= s else 0:m + n - s]) for s in (0, 1105)]; print('      join (click ratio, level step dB): whole file %.2f %+.1f | loop points %.2f %+.1f | with 23 ms decoder delay %.2f %+.1f' % (*c[0], *c[1], *c[2]), flush=True); return d
def loop(id, make, loud, good, K=3, bad=None, seed=1, **kw):
    if want(id) and not done(id, 1): endless(id, best_of(make, good, K, seed * 7 + sum(map(ord, id)) % 500, bad), loud, **kw)
