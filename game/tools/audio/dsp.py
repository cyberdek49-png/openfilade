"""OpenFilade sound toolkit: a small offline processing library (numpy/scipy) used by the build_*.py scripts.
Signals are float64 arrays, [n] or [n, 2], at SR = 48000 Hz. There is no oscillator and no noise generator in here on purpose: every sample of every sound comes from a recording
(cut, played faster or slower, filtered, compressed, layered, or convolved with a recorded outdoor echo). Random numbers only choose recordings, positions and levels, and are seeded."""
import numpy as np, soundfile as sf
from fractions import Fraction
from scipy.signal import resample_poly, butter, sosfilt, sosfiltfilt, fftconvolve, lfilter
from scipy.ndimage import minimum_filter1d, uniform_filter1d, percentile_filter

SR = 48000
db = lambda v: 20 * np.log10(np.maximum(np.abs(v), 1e-12))
lin = lambda d: 10.0 ** (np.asarray(d) / 20.0)
rng = np.random.default_rng

# ---------- files ----------
def load(path, t0=0.0, t1=None, ch='st', speed=1.0, sr_out=SR):
    """Read [t0,t1) seconds and resample; ch: 'st' both channels, 'mix' their mean, 0/1 one channel; speed<1 = slower and lower (tape style)."""
    info = sf.info(path); sr = info.samplerate
    a = int(max(0, t0) * sr); b = info.frames if t1 is None else min(info.frames, int(t1 * sr))
    x, _ = sf.read(path, start=a, stop=b, dtype='float64', always_2d=True)
    if ch == 'mix': x = x.mean(1)
    elif ch == 'st': x = x[:, :2] if x.shape[1] >= 2 else np.repeat(x, 2, 1)
    else: x = x[:, min(int(ch), x.shape[1] - 1)]
    return vari(x, speed * sr / sr_out)
def vari(x, ratio):
    """Playback-rate change: ratio 2 = twice as fast, one octave up."""
    f = Fraction(1.0 / ratio).limit_denominator(1200)
    if f == 1: return x.copy()
    return resample_poly(x, f.numerator, f.denominator, axis=0, window=('kaiser', 8.0))

# ---------- basics ----------
def sec(n): return int(round(n * SR))
def col(g, x): return g if x.ndim == 1 else g[:, None]
def pad(x, n):
    if len(x) >= n: return x[:n]
    return np.concatenate([x, np.zeros((n - len(x),) + x.shape[1:])])
def st(x): return np.repeat(x[:, None], 2, 1) if x.ndim == 1 else x
def mid(x): return x if x.ndim == 1 else x.mean(1)
def mix(*items):
    """items: (signal, gain_dB, start_s); mono items go to the middle when anything is stereo"""
    S = any(s.ndim == 2 for s, g, t in items); n = max(len(s) + sec(t) for s, g, t in items); o = np.zeros((n, 2) if S else n)
    for s, g, t in items: i = sec(t); o[i:i + len(s)] += (st(s) if S else s) * lin(g)
    return o
def norm(x, peak_db=0.0): return x * (lin(peak_db) / (np.abs(x).max() + 1e-12))
def rms(x, a=0, b=None): s = x[sec(a):None if b is None else sec(b)]; return float(np.sqrt((s ** 2).mean()) + 1e-12) if len(s) else 1e-12
def fade(x, fin=0.0005, fout=0.02):
    x = x.copy(); a, b = min(max(1, sec(fin)), len(x)), min(max(1, sec(fout)), len(x)); sh = (-1,) + (1,) * (x.ndim - 1)
    x[:a] *= (0.5 - 0.5 * np.cos(np.pi * np.arange(a) / a)).reshape(sh); x[-b:] *= (0.5 + 0.5 * np.cos(np.pi * np.arange(1, b + 1) / b)).reshape(sh); return x
def curve(n, pts, log=False):
    """gain curve from points [(t_s, dB)]"""
    p = np.array(pts, float); return lin(np.interp(np.arange(n) / SR, p[:, 0], p[:, 1]))
def onset(x, thr=.25): m = np.abs(x) if x.ndim == 1 else np.abs(x).max(1); return int(np.argmax(m > m.max() * thr))
def trim_start(x, thr_db=-30, pre=0.0008): return x[max(0, onset(x, lin(thr_db)) - sec(pre)):]

# ---------- filters ----------
def _sos(kind, f, order): return butter(order, np.asarray(f) / (SR / 2), kind, output='sos')
def hp(x, f, order=2): return sosfilt(_sos('highpass', f, order), x, axis=0)
def lp(x, f, order=2): return sosfilt(_sos('lowpass', min(f, SR * 0.49), order), x, axis=0)
def bp(x, a, b, order=2): return sosfilt(_sos('bandpass', [a, min(b, SR * 0.49)], order), x, axis=0)
def lp0(x, f, order=2): return sosfiltfilt(_sos('lowpass', min(f, SR * 0.49), order), x, axis=0)
def hp0(x, f, order=2): return sosfiltfilt(_sos('highpass', f, order), x, axis=0)
def eq(x, f, gain, q=1.0, kind='peak'):
    """RBJ biquad: peak / low / high shelf"""
    A = 10 ** (gain / 40); w = 2 * np.pi * f / SR; c, s = np.cos(w), np.sin(w); al = s / (2 * q)
    if kind == 'peak': b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]
    else:
        r = 2 * np.sqrt(A) * al; k = -1 if kind == 'high' else 1
        b = [A * ((A + 1) - k * (A - 1) * c + r), k * 2 * A * ((A - 1) - k * (A + 1) * c), A * ((A + 1) - k * (A - 1) * c - r)]
        a = [(A + 1) + k * (A - 1) * c + r, -k * 2 * ((A - 1) + k * (A + 1) * c), (A + 1) + k * (A - 1) * c - r]
    return lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)

# ---------- stereo ----------
def width(x, k):
    """scale the difference between the sides"""
    m = x.mean(1); s = (x[:, 0] - x[:, 1]) / 2 * k; return np.stack([m + s, m - s], 1)
def bassmono(x, f=110):
    """everything below f in the middle"""
    if x.ndim == 1: return x
    m = x.mean(1); s = (x[:, 0] - x[:, 1]) / 2; s = s - lp0(s, f, 1); return np.stack([m + s, m - s], 1)
def centre(x, c=None, a=.004, b=.030):
    """the first moment comes from the middle (signal c, or the mid signal), then opens to the recorded stereo image between a and b seconds"""
    c = mid(x) if c is None else c; n = len(x); t = np.clip((np.arange(n) / SR - a) / (b - a), 0, 1); w = np.sin(np.pi / 2 * t); return st(pad(c, n)) * np.cos(np.pi / 2 * t)[:, None] + x * w[:, None]
def pan(x, p):
    """constant-power pan of a mono signal (or the mid of a stereo one), p = -1 left ... +1 right"""
    a = (p + 1) * np.pi / 4; m = mid(x); return np.stack([m * np.cos(a), m * np.sin(a)], 1) * 2 ** .5
def lr(a, b, spread=.75):
    """two different takes of the same kind of sound, one more to the left, one more to the right: an honest stereo image from mono recordings"""
    n = max(len(a), len(b)); return pan(pad(mid(a), n), -spread) * .72 + pan(pad(mid(b), n), spread) * .72
def corr(x, a=.12, b=1.12):
    s = x[sec(a):sec(b)]; return float(np.corrcoef(s[:, 0], s[:, 1])[0, 1]) if x.ndim == 2 and len(s) > 1000 and s.std() > 1e-7 else 1.0
def setcorr(x, lo=.25, hi=.65, a=.04, kmax=5.0, f=140):
    """bring the correlation of the tail into the wanted range by scaling the recorded side signal (bass stays in the middle)"""
    h = hp0(x, f, 1); L = x - h; s = h[sec(a):]; r = corr(h, a, 99)
    if lo <= r <= hi or len(s) < 1000: return st(L.mean(1)) + h
    m2 = (s.mean(1) ** 2).mean(); s2 = ((s[:, 0] - s[:, 1]) ** 2).mean() / 4; t = np.clip(r, lo + .06, hi - .06); k = np.sqrt((1 - t) / (1 + t) * m2 / (s2 + 1e-20)); return st(L.mean(1)) + width(h, min(kmax, k))

def foldsafe(x, lo=.08, w=.08, f=140):
    """nowhere in a sound may left and right work against each other: where the recorded side signal gets stronger than the middle (short-time correlation below lo) it is turned down, so the mono sum stays solid"""
    h = hp0(x, f, 1); L = (x - h).mean(1); m = h.mean(1); s = (h[:, 0] - h[:, 1]) / 2; M = np.maximum(uniform_filter1d(m ** 2, sec(w)), 0); S = np.maximum(uniform_filter1d(s ** 2, sec(w)), 0); k = np.sqrt(np.clip((1 - lo) / (1 + lo) * M / (S + 1e-20), 0, 1))
    if k.min() > .999: return x
    k = uniform_filter1d(minimum_filter1d(k, sec(w / 2)), sec(w / 2)); return np.stack([L + m + s * k, L + m - s * k], 1)
def openup(x, hi=.72, a=.06, w=.16, f=140, kmax=4.0):
    """the reverse of foldsafe: where the recorded picture closes to a point after the hit (short-time correlation above hi) its side signal is brought up, by at most kmax times"""
    h = hp0(x, f, 1); L = (x - h).mean(1); m = h.mean(1); s = (h[:, 0] - h[:, 1]) / 2; q = lambda v: np.maximum(uniform_filter1d(v ** 2, sec(w)), 0) + 1e-14; M, S = q(m), q(s); k = np.clip(np.sqrt((1 - hi) / (1 + hi) * M / S), 1, kmax)
    if k.max() < 1.02: return x
    t = np.clip((np.arange(len(x)) / SR - a) / .05, 0, 1); k = 1 + (uniform_filter1d(k, sec(w)) - 1) * t; return np.stack([L + m + s * k, L + m - s * k], 1)

def sidebands(x, lo=.06, hi=None, kmax=4.0, wrap=False, f0=100):
    """stereo picture in half octaves above f0: a band in which left and right work against each other (correlation below lo) gets less side signal, a band that has closed to a point (above hi) gets more, by at most kmax times; wrap: x is an endless signal"""
    n = len(x); y = x if wrap else np.concatenate([x, np.zeros((4096, 2))]); N = len(y); M, S = np.fft.rfft(y.mean(1)), np.fft.rfft((y[:, 0] - y[:, 1]) / 2); f = np.fft.rfftfreq(N, 1 / SR); C = f0 * 2 ** (np.arange(0, 16) / 2); C = C[C < 19000]; g = []
    for c in C:
        i, j = np.searchsorted(f, (c / 2 ** .35, c * 2 ** .35)); em, es = (np.abs(M[i:j]) ** 2).sum() + 1e-30, (np.abs(S[i:j]) ** 2).sum() + 1e-30; k = min(1.0, np.sqrt((1 - lo) / (1 + lo) * em / es))
        if hi is not None: k = max(k, min(kmax, np.sqrt((1 - hi) / (1 + hi) * em / es)))
        g.append(k)
    g = np.array(g)
    if np.abs(g - 1).max() < .02: return x
    d = np.minimum(g, 1); d[1:-1] = np.minimum(np.minimum(d[:-2], d[1:-1]), d[2:]) if hi is None else d[1:-1]; g = np.where(g > 1, g, d); S = S * np.interp(np.log2(np.maximum(f, 10)), np.log2(C), np.log2(g)).clip(-20, 3).__rpow__(2.0); m, s = np.fft.irfft(M, N), np.fft.irfft(S, N); return np.stack([m + s, m - s], 1)[:n]

# ---------- dynamics ----------
def env(x, att=0.0005, rel=0.02, hop=16):
    """peak envelope (attack/release follower), returned per sample"""
    m = np.abs(x) if x.ndim == 1 else np.abs(x).max(1)
    n = -(-len(m) // hop); m = pad(m, n * hop).reshape(n, hop).max(1)
    ka = float(np.exp(-hop / SR / max(att, 1e-6))); kr = float(np.exp(-hop / SR / max(rel, 1e-6))); o = [0.0] * n; e = 0.0
    for i, v in enumerate(m.tolist()): e = v + (e - v) * (ka if v > e else kr); o[i] = e
    return np.interp(np.arange(len(x)), (np.arange(n) + .5) * hop, o)
def shape(x, pts, strength=1.0, rel=0.012, maxgain=45, floor=-96, w=.004):
    """Re-shape the decay: pts = [(t_s, dB re. the peak), ...]. Lifts the natural echoes of a dry recording into an audible tail."""
    e = db(env(x, 0.0003, rel) + 1e-9); pk = e.max(); t = np.arange(len(x)) / SR
    p = np.array(pts, float); tgt = np.interp(t, p[:, 0], p[:, 1]) + pk
    g = np.clip((tgt - e) * strength, -60, maxgain); g = np.where(e < pk + floor, 0, g); return x * col(lin(uniform_filter1d(g, sec(w))), x)
def tame(x, pts, rel=0.008, w=0.003):
    """decay ceiling: pts = [(t_s, dB re. peak), ...]; only ever turns down, so natural gaps stay."""
    e = db(env(x, 0.0002, rel) + 1e-9); p = np.array(pts, float); t = np.arange(len(x)) / SR
    g = np.minimum(0, np.interp(t, p[:, 0], p[:, 1]) + e[:sec(.02)].max() - e); return x * col(lin(uniform_filter1d(g, sec(w))), x)
def soften(x, t0=.12, thr=8.0, hop=.001, win=.09):
    """take single clicks (a bolt, a step, a bird) out of the echo of a recording: everything after t0 that jumps out of its surroundings by more than thr dB is turned down to them"""
    h = sec(hop); m = np.abs(x) if x.ndim == 1 else np.abs(x).max(1); n = -(-len(m) // h); e = db(pad(m, n * h).reshape(n, h).max(1) + 1e-7); w = int(win / hop) | 1; ref = percentile_filter(e, 60, w) + 4.5
    g = -np.maximum(0, e - ref - thr) * 1.05; g[:int(t0 / hop)] = 0
    if g.min() > -.5: return x
    g = minimum_filter1d(g, 7); g = uniform_filter1d(g, 5); return x * col(lin(np.interp(np.arange(len(x)), (np.arange(n) + .5) * h, g)), x)
def comp(x, thr=-20, ratio=3, att=0.003, rel=0.08, makeup=0):
    e = db(env(x, att, rel) + 1e-9); g = np.where(e > thr, (thr - e) * (1 - 1 / ratio), 0) + makeup; return x * col(lin(g), x)
def sat(x, drive_db=6, bias=0.0):
    """tanh saturation (tape, preamp), 4x oversampled"""
    u = resample_poly(x, 4, 1, axis=0) * lin(drive_db); y = np.tanh(u + bias) - np.tanh(bias); return resample_poly(y, 1, 4, axis=0)[:len(x)] / np.tanh(lin(drive_db))
def truepeak(x): return float(np.abs(resample_poly(x, 4, 1, axis=0)).max())
def limit(x, ceil_db=-1.5, look=0.0015):
    """look-ahead limiter working on the 4x oversampled peak"""
    c = lin(ceil_db); m = np.abs(resample_poly(x, 4, 1, axis=0)); m = m if m.ndim == 1 else m.max(1)
    m = m[:len(x) * 4].reshape(-1, 4).max(1); g = np.minimum(1, c / np.maximum(m, 1e-9)); w = sec(look) * 2 + 1
    g = minimum_filter1d(g, w); h = np.hanning(w + 2)[1:-1]; g = np.convolve(np.pad(g, w // 2, mode='edge'), h / h.sum(), 'valid'); return x * col(g, x)
def calm(y, up=5.0, lo=600, hi=17000, N=16384, passes=3, w=.12):
    """steady whistles (turbine blades, inverters, recorders) tire the ear in a sound that runs for minutes: every line that stands more than up dB above its surroundings in the average spectrum is turned down to that level"""
    x = st(y); n = len(x); W = np.hanning(N)[:, None]; F = np.fft.rfftfreq(n, 1 / SR); q = np.fft.rfftfreq(N, 1 / SR); ed = np.geomspace(300, 20000, 260); ix = np.clip(np.searchsorted(ed, q), 1, len(ed) - 1)
    for _ in range(passes):
        z = np.concatenate([x, x[:N]]) if n >= N else np.tile(x, (N // n + 2, 1)); P = np.mean([(np.abs(np.fft.rfft(z[i:i + N] * W, axis=0)) ** 2).sum(1) for i in range(0, max(1, len(z) - N), N // 2)], 0); D = 10 * np.log10(P + 1e-18)
        me = np.array([np.median(D[(q >= f / (1 + w)) & (q <= f * (1 + w))]) for f in ed]); ref = np.interp(np.log(np.maximum(q, 1)), np.log(ed), me); ex = np.maximum(0, D - ref - up); ex[(q < lo) | (q > hi)] = 0
        if ex.max() < .7: break
        g = -np.convolve(np.pad(np.max([np.roll(ex, k) for k in (-2, -1, 0, 1, 2)], 0), 1, mode='edge'), [.25, .5, .25], 'valid'); x = np.fft.irfft(np.fft.rfft(x, axis=0) * lin(np.interp(F, q, g))[:, None], n, axis=0)
    return x if y.ndim == 2 else x[:, 0]
def still(x, up=10.0, lo=500, hi=17000):
    """the same for a sound that dies away: lines that stay as steady as a whistle while everything else decays (hum of a recorder, a ringing sheet) are turned down to up dB above their surroundings"""
    n = len(x)
    if n < sec(.3): return x
    e = np.sqrt(np.maximum(uniform_filter1d((st(x) ** 2).mean(1), sec(.05)), 0)) + 1e-7; e = np.maximum(e, e.max() * 1e-5); m = n + sec(.12); z = pad(st(x) / e[:, None], m); N = 8192 if n > sec(.6) else 4096; y = calm(z, up, lo, hi, N, 4)[:n] * e[:, None]; return y if x.ndim == 2 else y.mean(1)
def settle(x, edges=(450, 2200), d=-40, share=.6, low=False):
    """the air of a long echo must not stop at once where one of its recordings ends while the bass rolls on: a band that drops by more than 8 dB within 0.12 s and does not come back sinks smoothly before that place; low: look at the lowest band too"""
    b = []; rest = x; h = sec(.02); k = 6
    for f in edges: L = lp0(rest, f, 1); b.append(L); rest = rest - L
    b.append(rest); o = np.zeros_like(x)
    for i, q in enumerate(b):
        n = len(q) // h; e = 10 * np.log10((q[:n * h] ** 2).mean(1).reshape(n, h).mean(1) + 1e-13); e = uniform_filter1d(e, 5); A = [(e[j] - e[j + k], j) for j in range(int(.35 * n), n - k) if e[j] - e[j + k] > 8 and e[j + k:].max() < e[j] - 5 and e[j] > e.max() - 66] if i or low else []
        if A: j = min(a[1] for a in A if a[0] > .6 * max(A)[0]) + 1; S = max(1, int(share * j)); g = np.concatenate([np.zeros(j - S), d * (np.arange(1, S + 1) / S) ** 1.5, np.full(max(0, n - j), d)])[:n]; q = q * lin(np.interp(np.arange(len(q)), (np.arange(n) + .5) * h, g))[:, None]
        o = o + q
    return o
def verb(x, ir, wet_db, dry_db=0.0):
    """add the echo of a recorded place (stereo response), wet level relative to the energy of the dry sound"""
    x2 = st(x); y = np.stack([fftconvolve(x2[:, c], ir[:, c]) for c in range(2)], 1); k = np.sqrt((x2 ** 2).sum()) / (np.sqrt((y ** 2).sum()) + 1e-12); return pad(x2, len(y)) * lin(dry_db) + y * k * lin(wet_db)
def denoise(x, k=1.7, floor=.06, pct=18, nfft=1024, hop=256, prof=None):
    """spectral gate: the quietest frames give the profile of the room noise, everything close to it is pushed down"""
    if x.ndim == 2: return np.stack([denoise(x[:, c], k, floor, pct, nfft, hop) for c in range(2)], 1)
    n = len(x); w = np.hanning(nfft + 1)[:-1]; p = np.pad(x, (nfft, nfft * 2)); S = np.array([np.fft.rfft(p[i:i + nfft] * w) for i in range(0, len(p) - nfft, hop)]); M = np.abs(S); a = M[nfft // hop:max(nfft // hop + 4, (n - nfft) // hop)]
    N = np.percentile(a, pct, 0) * 1.3 + 1e-9; G = np.sqrt(np.maximum(1 - (k * N / np.maximum(M, 1e-9)) ** 2, floor ** 2)); G = uniform_filter1d(uniform_filter1d(G, 3, axis=0), 5, axis=1); o = np.zeros(len(p) + nfft); q = np.zeros(len(p) + nfft)
    for j, i in enumerate(range(0, len(p) - nfft, hop)): o[i:i + nfft] += np.fft.irfft(S[j] * G[j], nfft) * w; q[i:i + nfft] += w * w
    return (o / np.maximum(q, 1e-6))[nfft:nfft + n]

# ---------- measurement (ITU-R BS.1770) ----------
def _kw(x):
    f0, G, Q = 1681.974450955533, 3.999843853973347, 0.7071752369554196; K = np.tan(np.pi * f0 / SR); Vh = 10 ** (G / 20); Vb = Vh ** 0.4996667741545416
    a0 = 1 + K / Q + K * K; b = np.array([(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0]); a = np.array([1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0])
    y = lfilter(b, a, x, axis=0); f0, Q = 38.13547087602444, 0.5003270373238773; K = np.tan(np.pi * f0 / SR); a0 = 1 + K / Q + K * K
    return lfilter([1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], y, axis=0)
def lufs(x, mode='auto'):
    """integrated loudness; sounds shorter than 0.4 s (or mode 'm') return the loudest momentary (400 ms) value"""
    y = _kw(np.concatenate([x, np.zeros((sec(.4),) + x.shape[1:])]) if len(x) < sec(.4) or mode == 'm' else x) ** 2
    p = y if y.ndim == 1 else y.sum(1); w = sec(.4); c = np.concatenate([[0], np.cumsum(p)]); h = sec(.1)
    b = np.array([(c[i + w] - c[i]) / w for i in range(0, len(p) - w + 1, h)]); L = lambda v: -0.691 + 10 * np.log10(v + 1e-12)
    if len(x) < sec(.4) or mode == 'm': return float(L(b.max()))
    g = b[L(b) > -70]
    if not len(g): return -99.0
    g = g[L(g) > L(g.mean()) - 10]; return float(L(g.mean()))

# ---------- spectral matching ----------
OCT = np.array([42.4, 84.9, 177, 354, 707, 1414, 2828, 5657, 11314]); OCT_E = [(25, 60), (60, 120), (120, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 16000)]
def octaves(x):
    """energy per octave band in dB relative to the total (25 Hz ... 16 kHz)"""
    X = np.abs(np.fft.rfft(mid(x))) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR); t = X.sum() + 1e-20
    return np.array([10 * np.log10(X[(f >= a) & (f < b)].sum() / t + 1e-10) for a, b in OCT_E])
def minphase_eq(x, freqs, gains_db, n=8192):
    """smooth gain curve (points on a log-frequency axis) as a minimum-phase filter: no pre-ringing on transients"""
    f = np.fft.rfftfreq(n, 1 / SR); g = np.interp(np.log2(np.maximum(f, 10)), np.log2(freqs), gains_db); L = g * np.log(10) / 20
    c = np.fft.irfft(L, n); w = np.zeros(n); w[0] = 1; w[1:n // 2] = 2; w[n // 2] = 1; H = np.exp(np.fft.rfft(c * w)); h = np.fft.irfft(H, n)[:n // 2]; h[-n // 8:] *= np.linspace(1, 0, n // 8)
    return fftconvolve(x, h if x.ndim == 1 else h[:, None], axes=0)[:len(x)]
def match(x, target, amount=1.0, maxg=20, ming=-24, iters=2):
    """match-EQ towards an octave profile (dB list for OCT bands, only relative values count)"""
    t = np.array(target, float)
    for _ in range(iters): g = (t - octaves(x)) * amount; g = np.clip(g - np.average(g, weights=10 ** (t / 20)), ming, maxg); x = minphase_eq(x, OCT, g)
    return x

# ---------- loops ----------
def make_loop(x, dur, xf=0.25, search=0.5, corr_win=0.12, t0=0.0):
    """Cut a seamless loop of about dur seconds: the material after the loop end is cross-faded into the loop start; the exact length is chosen where waveform and following material match best."""
    m = mid(x); a = sec(t0); X = sec(xf); w = sec(corr_win); lo = a + sec(dur - search / 2); hi = min(a + sec(dur + search / 2), len(m) - X - w - 1)
    ref = m[a:a + w]; seg = m[lo:hi + w]; c = fftconvolve(seg, ref[::-1], 'valid'); e = np.sqrt(np.maximum(uniform_filter1d(seg ** 2, w, origin=-(w // 2))[:len(c)] * w, 1e-12)) * np.sqrt((ref ** 2).sum() + 1e-12)
    r = c / e; k = int(np.argmax(r)); L = lo + k - a; rho = float(np.clip(r[k], 0, 1)); y = x[a:a + L].copy(); tail = x[a + L:a + L + X]; t = np.linspace(0, 1, X); gi = np.sin(np.pi / 2 * t); go = np.cos(np.pi / 2 * t)
    nrm = np.sqrt(gi ** 2 + go ** 2 + 2 * rho * gi * go); y[:X] = y[:X] * col(gi / nrm, x) + tail * col(go / nrm, x); return y, rho
def loop_check(x, win=0.03):
    """join of a file played head to tail: (click ratio, level step dB). click = biggest 2nd difference near the join / 99.9 percentile elsewhere"""
    m = mid(x); w = sec(win); j = np.concatenate([m[-w * 4:], m[:w * 4]]); d = np.abs(np.diff(j, 2)); h = len(d) // 2
    near = d[h - 60:h + 60].max(); ref = np.percentile(np.abs(np.diff(m, 2)), 99.9) + 1e-9; k = sec(.12); r = lambda v: 10 * np.log10((v ** 2).mean() + 1e-12); return float(near / ref), float(r(m[:k]) - r(m[-k:]))
