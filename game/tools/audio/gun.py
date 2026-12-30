"""Access to the Free Firearm Sound Library (CC0): one shot was recorded with several stereo microphones at once (near, behind the shooter, mid and far distance, 192 kHz)."""
from out import *
FA = 'gh_firearms/repo/Master Tracks/'; FP = 'gh_firearms/repo/Prepared SFX/'
_ix = None
def index():
    global _ix
    if _ix is None: _ix = json.load(open(HERE + '/shots.json'))
    return _ix
_tn = None
def notch(x, f, speed):
    """remove the steady electronic whistles that some tracks carry in the background (tones.json: Hz per track, plus the usual ones of the recorder)"""
    global _tn
    if _tn is None: _tn = json.load(open(HERE + '/tones.json'))
    n = len(x); m = n + sec(.05); X = np.fft.rfft(x, m, axis=0); F = np.fft.rfftfreq(m, 1 / SR); g = np.ones(len(F))
    for t in set(_tn.get(f.split('repo/')[1], [])) | {9600, 12000, 14400, 19200, 24000, 28800, 30300, 38400, 43200, 48000, 57600, 67200, 76800}:
        c = t * speed
        if 400 < c < SR / 2: w = max(14.0, 55 * speed); g *= 1 - .97 * np.exp(-.5 * ((F - c) / w) ** 4)
    return np.fft.irfft(X * g[:, None], m, axis=0)[:n]
def times(f): return [s[0] for s in index()[f.split('repo/')[1]]['shots']]
_c = {}
def shot(f, k, speed=1.0, L=1.0, ch='st', hpf=40, room=None):
    """shot number k of a track: starts 1 ms before the muzzle blast, L seconds long (after the speed change), peak normalised; stereo"""
    key = (f, k, round(speed, 4), L, str(ch), hpf)
    if key not in _c:
        S = index()[f.split('repo/')[1]]['shots']; t, free = S[k % len(S)][0], S[k % len(S)][3]; x = take(f, max(0, t - .012), t + min(L * speed + .05, free - .02), ch, speed); x = notch(hp(x, hpf, 2), f, speed); i = onset(x, .22); x = soften(x[max(0, i - sec(.001)):][:sec(L)], .10 / min(1, speed) ** .5); _c[key] = norm(fade(x, .0003, min(.08, len(x) / SR / 4)))
        if len(_c) > 40: _c.pop(next(iter(_c)))
    use(f); return _c[key]
def best_ch(x):
    """the louder and sharper of the two microphone channels"""
    p = [np.abs(x[:, c]).max() / rms(x[:, c], 0, .08) for c in (0, 1)]; return x[:, int(np.argmax(p))]
WHITE = np.array([-24, -21, -18, -15, -12, -9, -6, -3, 0.0])
_l = {}
def land(f, k, dur=.7, pts=((0, 0), (.02, -3), (.06, -9), (.15, -19), (.3, -30), (.6, -50)), skip=.0025, sp=1.0, tilt=0.0):
    """Echo of the real shooting range as a stereo impulse response: a recorded shot without its first milliseconds, its decay evened out and its spectrum made flat (tilt: dB per octave)"""
    key = (f, k, dur, tuple(pts), skip, sp, tilt); use(f)
    if key not in _l:
        x = shot(f, k, sp, dur + .05); x = x[sec(.001 + skip):]; x = shape(x, pts, 1.0, .005, 42, -84); c = np.maximum(curve(len(x), pts), 1e-5)[:, None]; x = calm(x / c, 8, 400, 17000, 8192) * c; x = match(flat(x), WHITE + tilt * np.arange(9), 1.0, 34, -34, 3); x = fade(x, .001, dur * .25); _l[key] = x / np.sqrt((x ** 2).sum() / 2)
    return _l[key]
def flat(x, hz=90):
    """take the fine colour (comb pattern of one single reflection) out of a sound, its octave balance stays: otherwise the echo of it would hum"""
    x2 = st(x); n = len(x2) + sec(.1); o = []; F = np.fft.rfftfreq(n, 1 / SR); w = max(3, int(hz / (F[1])) | 1)
    for c in range(2): X = np.fft.rfft(x2[:, c], n); a = np.abs(X); fine = uniform_filter1d(a ** 2, w) ** .5 + 1e-9; lg = np.log2(np.maximum(F, 20)); g = np.linspace(4, 14.6, 90); b = np.interp(lg, g, np.convolve(np.pad(np.log([fine[(lg >= q - .18) & (lg <= q + .18)].mean() if ((lg >= q - .18) & (lg <= q + .18)).any() else 1e-9 for q in g]), 2, mode='edge'), np.ones(5) / 5, 'valid')); o.append(np.fft.irfft(X / fine * np.exp(b), n)[:len(x2)])
    y = np.stack(o, 1); return y if x.ndim == 2 else y[:, 0]
def scatter(c, ir, L):
    """the crack c (mono) thrown back by the ground, bushes and walls of that place"""
    n = sec(L); c = flat(c); return pad(np.stack([fftconvolve(c, ir[:, q]) for q in (0, 1)], 1), n)
