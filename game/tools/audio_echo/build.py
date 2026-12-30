"""Echoes of the land for the sound engine (src/audio/mixer.js): impulse responses cut out of real recordings, nothing is synthesised.
A shot or a banger is a very short event; what a stereo microphone records after it is the answer of the place. The bang itself is removed, its own colour is divided out of the rest
(smoothed over a third of an octave and more), the balance of the octaves is set, the level is normalised and the result is saved as a small stereo file in assets/audio/echo/.
  python3 -I build.py <folder with the source recordings>     needs numpy, scipy, soundfile, ffmpeg. The folder holds the clones gh_firearms/repo, gh_freesfx/repo (see SOURCES) and echo/*.wav."""
import os, sys, json, subprocess, numpy as np, soundfile as sf
from scipy.signal import resample_poly, butter, sosfiltfilt
FS = 48000; OUT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/audio/echo'))
# name: file, second of the bang, seconds after it where the echo is cut in (ramp), end, bang removed?, octave balance 63 125 250 500 1k 2k 4k 8k Hz in dB (None = as recorded), what it is
FA = 'gh_firearms/repo/Master Tracks/'; LB = 'gh_freesfx/repo/sounds/lavender-cc0-sounds/25-CC0-bang-sfx/'
SOURCES = {
  'field':  (FA + 'Savage 10 .300 Blackout/T_26.wav', 5.29, (.045, .11), 3.9, 1, (-13, -7, -2, 0, -1, -5, -11, -19)),   # open range: first answer of the tree lines after 0.2 s, then a long roll
  'forest': (FA + '1917/B_15.wav', 9.30, (.018, .05), 2.9, 1, (-16, -9, -3, 0, -1, -4, -9, -15)),                       # same range from the middle, dense scatter from trunks and leaves
  'town':   (LB + 'bang_06.ogg', .02, (.012, .035), 1.3, 1, (-10, -5, -1, 0, 0, -3, -7, -13)),                          # bangers between house fronts
  'tunnel': ('echo/PurnodesRailroadTunnel.wav', 0, (0, 0), 1.5, 0, None),                                               # measured in a railway tunnel
  'hall':   ('echo/R1NuclearReactorHall.wav', 0, (0, 0), 5.0, 0, None),                                                 # measured in a hall blasted into rock, 25 m under the ground
}
WIDE = {'field': .8, 'forest': .62, 'hall': .75}   # the microphones stood far apart there: a little narrower, so that the echo also holds together in mono
TABLE = {}   # goes to echo.json: g = factor that brings the file back to power gain 1
OCT = np.array([63, 125, 250, 500, 1000, 2000, 4000, 8000.])
def smooth(p, f, w):
    """power spectrum averaged over w octaves"""
    c = np.concatenate([[0], np.cumsum(p)]); n = len(p); k = 2 ** (w / 2); a = np.clip((np.arange(n) / k).astype(int), 0, n - 1); b = np.clip(np.ceil(np.arange(n) * k).astype(int) + 1, 1, n); return (c[b] - c[a]) / np.maximum(1, b - a)
def octaves(x):
    n = 1 << 18; P = (np.abs(np.fft.rfft(x, n, axis=0)) ** 2).mean(1); f = np.fft.rfftfreq(n, 1 / FS); return np.array([P[(f >= o / 2 ** .5) & (f < o * 2 ** .5)].mean() for o in OCT])
def build(name, root):
    path, t, (a, b), end, cut, bal = SOURCES[name]; x, fs = sf.read(os.path.join(root, path), always_2d=True); i = max(0, int((t - .05) * fs)); x = x[i:i + int((end + .4) * fs)]
    if fs != FS: g = np.gcd(fs, FS); x = resample_poly(x, FS // g, fs // g, axis=0)
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    k = int(np.argmax(np.abs(x[:int(.3 * FS)]).max(1))); n = 1 << 18
    if cut:
        d = x[max(0, k - 200):k + int(.012 * FS)].copy(); d *= np.hanning(2 * len(d))[len(d):, None] ** .5; f = np.fft.rfftfreq(n, 1 / FS); S = smooth((np.abs(np.fft.rfft(d, n, axis=0)) ** 2).mean(1), f, .5)      # colour of the bang
        y = x[k:k + int(end * FS)].copy(); m = np.arange(len(y)) / FS; y *= np.clip((m - a) / (b - a), 0, 1)[:, None] ** 2; Y = np.fft.rfft(y, n, axis=0); w = S / S[(f > 80) & (f < 8000)].max(); y = np.fft.irfft(Y / np.sqrt(np.maximum(w, .004))[:, None], n, axis=0)[:len(y)]
    else: y = x[max(0, k - 40):k + int(end * FS)].copy()
    if bal:                                                                                                                   # octave balance: smooth correction, the course over time stays as recorded
        for _ in range(2): o = octaves(y); g = np.array(bal, float) - 10 * np.log10(o / o[3]); f = np.fft.rfftfreq(n, 1 / FS); c = np.interp(np.log2(np.maximum(f, 20)), np.log2(OCT), np.clip(g, -24, 24)); y = np.fft.irfft(np.fft.rfft(y, n, axis=0) * 10 ** (c / 20)[:, None], n, axis=0)[:len(y)]
    y = sosfiltfilt(butter(2, 45, 'high', fs=FS, output='sos'), y, axis=0); e = (y ** 2).mean(0); y *= np.sqrt(e.mean() / e)                                                                                            # no rumble of wind, both sides equally loud
    m, d = y.mean(1), (y[:, 0] - y[:, 1]) / 2; d = sosfiltfilt(butter(2, 150, 'high', fs=FS, output='sos'), d) * WIDE.get(name, 1); y = np.stack([m + d, m - d], 1)                                                       # bass comes from the middle, only the rest is wide
    m = np.arange(len(y)) / FS; T = m[-1]; y *= np.clip((T - m) / (T * .3), 0, 1)[:, None] ** 1.5
    P = (np.abs(np.fft.rfft(y, n, axis=0)) ** 2).mean(1); f = np.fft.rfftfreq(n, 1 / FS); lg = np.geomspace(60, 1000, 400); y /= np.sqrt(np.interp(lg, f, P).mean())                                                # power gain 1 between 60 and 1000 Hz: the send level is the level of the echo
    pk = np.abs(y).max(); g = .7 / pk; r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(FS), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '128k', f'{OUT}/{name}.mp3'], input=(y * g).astype('<f4').tobytes(), capture_output=True)
    if r.returncode: raise SystemExit(r.stderr.decode()[-300:])
    q = lambda s: 10 * np.log10((y[int(s * FS):int(s * FS) + 2400] ** 2).mean() / (y[:int(.3 * FS)] ** 2).mean() + 1e-12)
    TABLE[name] = dict(g=round(float(1 / g), 5), s=round(len(y) / FS, 2), src=path.split('/')[-1])
    print(f'{name:7s} {len(y) / FS:4.2f} s  corr {np.corrcoef(y[:, 0], y[:, 1])[0, 1]:5.2f}  octaves', ' '.join(f'{v:4.0f}' for v in 10 * np.log10(octaves(y))), ' level at .05 .1 .2 .3 .5 .8 1.2 2 3 s:', ' '.join(f'{q(s):4.0f}' for s in (.05, .1, .2, .3, .5, .8, 1.2, 2, 3) if s < T - .06), f' peak {pk:.4f}')
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for n in SOURCES: build(n, sys.argv[1])
    json.dump(TABLE, open(OUT + '/echo.json', 'w'), indent=1)
