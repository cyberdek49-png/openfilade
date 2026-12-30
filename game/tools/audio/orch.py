"""Tiny orchestral sampler for the two end-of-battle stings: recorded brass, strings and drums of VSCO 2 CE (CC0), every player with his own seat in the stereo picture. The pitch of every sample is measured, so file naming does not matter."""
import glob, re
from parts import *
VS = 'gh_vsco2/repo/'
PC = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}
def hz(s): m = re.match(r'^([A-G][#b]?)(-?\d)$', s); return 440 * 2 ** ((PC[m.group(1)] + 12 * (int(m.group(2)) + 1) - 69) / 12)
SET = dict(horn='Brass/F Horn/sus/*', tbn='Brass/Tenor Trombone/sus/*', tuba='Brass/Tuba/sus/*', tpt='Brass/Trumpet/sus/*', cello='Strings/Cello Section/susvib/*', bass='Strings/Solo Contrabass/SusVib/*', viola='Strings/Viola Section/susvib/*', violin='Strings/Violin Section/susVib/*', ctrem='Strings/Cello Section/trem/*', btrem='Strings/Solo Contrabass/Trem/*')
SEAT = dict(horn=-.45, tbn=.45, tuba=.55, tpt=.15, cello=.4, bass=.65, viola=-.1, violin=-.6, ctrem=.4, btrem=.6)
_f0 = {}
def f0(path, lo=28, hi=1300):
    """fundamental by normalised autocorrelation of the steady part, checked against the note name (any octave)"""
    if path in _f0: return _f0[path]
    x = dsp.load(SRC + path, 0, None, 'mix'); a = int(np.argmax(env(x, .002, .05) > np.abs(x).max() * .3)); y = x[a + sec(.12):a + sec(.12) + 16384]; y = lp(hp(y, 25), 2500); y = np.pad(y, (0, 65536 - len(y))); F = np.fft.rfft(y); ac = np.fft.irfft(np.abs(F) ** 2); n = 16384; ac = ac[:n] / (ac[0] * (1 - np.arange(n) / n)); k = np.arange(int(SR / hi), int(SR / lo)); m = re.search(r'_([A-G]#?)(-?\d)', path)
    if m:                                                       # only periods that fit the note name
        c = [f for f in (hz(m.group(1) + str(o)) for o in range(0, 7)) if lo < f < hi]; s = []
        for f in c: q = np.arange(int(SR / f / 1.03), int(SR / f * 1.03) + 2); j = int(q[np.argmax(ac[q])]); d = ac[j - 1] - 2 * ac[j] + ac[j + 1]; s.append((ac[j], SR / (j + (.5 * (ac[j - 1] - ac[j + 1]) / d if d < 0 else 0))))
        b = max(v for v, _ in s); r = max(f for v, f in s if v > b - .07)
    else: r = SR / k[np.argmax(ac[k])]
    _f0[path] = r; return r
_files = {}
def files(inst):
    if inst not in _files: _files[inst] = [p[len(SRC):] for p in sorted(glob.glob(SRC + VS + SET[inst] + '.wav'))]
    return _files[inst]
def seat(x, p, w=.8): return x * w + pan(mid(x), p) * (1 - w * .5)
def tone(inst, name, dur, vel=.6, rel=.35, att=.01, t0=0.0):
    """one sustained note, stereo"""
    F = hz(name); fs = files(inst); d = [abs(12 * np.log2(F / f0(p))) for p in fs]; near = [p for p, q in zip(fs, d) if q <= min(d) + .6]; near.sort(key=lambda p: int((re.search(r'_v(\d)', p) or [0, 1])[1])); p = near[min(len(near) - 1, int(vel * len(near)))]
    x = take(p, speed=F / f0(p)); m = mid(x); a = int(np.argmax(env(m, .002, .03) > np.abs(m).max() * .06)); x = x[max(0, a - sec(.004)) + sec(t0):]; n = sec(dur + rel); x = pad(x, n)[:n]; return seat(fade(x / (np.sqrt((x[:sec(min(dur, 1.2))] ** 2).mean()) * 4 + 1e-9), att, rel), SEAT[inst])
TF = {1: 89.5, 2: 121.5, 3: 142.5, 4: 169.5}                    # measured pitch of the four kettledrums
def drum(name, dur=2.5, speed=1.0, rel=.4, p=0.0): x = take(VS + name, speed=speed); m = np.abs(x).max(1); a = int(np.argmax(m > m.max() * .05)); return seat(fade(norm(x[max(0, a - sec(.002)):][:sec(dur)]), .0005, rel), p, .75)
def timp(q, name, dur=1.4): return drum(f'Percussion/Timpani/Timpani{q[0]}_Hit_{q[1]}_rr1_Sum.wav', dur, hz(name) / TF[q[0]], .5, -.12)
def hall(q, dur=2.6, t60=2.0, sp=.45, tilt=-1.2):
    """a large room made of the recorded echo of a valley, played slower"""
    return land(*q, dur=dur, pts=((0, -14), (.03, 0), (.15, -4), (t60 * .5, -30), (dur, -62)), sp=sp, tilt=tilt)
def orchestra(D, items, q, wet=-8, thr=-20, bright=0, **kw):
    y = np.zeros((sec(D), 2))
    for x, t, g in items: add(y, x, g, t)
    y = hp(y, 30); y = eq(y, 2600, bright, .7, 'high') if bright else y; y = pad(verb(y, hall(q, **kw), wet), len(y)); y = comp(norm(y), thr, 2.0, .012, .22); return ramp(sat(norm(y), 3), [(0, 0), (D * .86, 0), (D, -60)])
