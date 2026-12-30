"""Music check-up: python look.py file.wav [out.png]   prints level per section, tonal balance, tags, loop join; draws a spectrogram"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import soundfile as sf
import metrics as M

REF = {40: -4, 63: 0, 100: 0, 160: -1.5, 250: -3, 400: -5.5, 630: -8, 1000: -11, 1600: -14.5, 2500: -18, 4000: -22, 6300: -27, 10000: -34}   # broad film-score slope


def ltas(x, sr):
    n = 1 << 15
    w = np.hanning(n)
    P = 0
    for i in range(0, len(x) - n, n // 2):
        P = P + np.abs(np.fft.rfft(x[i:i + n] * w)) ** 2
    f = np.fft.rfftfreq(n, 1 / sr)
    o = {}
    for c in REF:
        b = (f >= c / 2 ** (1 / 3)) & (f < c * 2 ** (1 / 3))
        o[c] = 10 * np.log10(P[b].sum() + 1e-12)
    return {k: v - o[63] for k, v in o.items()}


def main(path, png=None, bpm=None):
    x, sr = sf.read(path, dtype='float32', always_2d=True)
    m = x.mean(1)
    d = len(x) / sr
    s = x[:, 0] - x[:, 1]
    print(f'{os.path.basename(path)} {d:.3f}s peak {20*np.log10(np.abs(x).max()):.1f} dB  side/mid {10*np.log10((s**2).mean()/((x.sum(1))**2).mean()+1e-9):.1f} dB')
    k = int(5 * sr)
    print('rms per 5 s:', ' '.join(f'{20*np.log10(np.sqrt((x[i:i+k]**2).mean())+1e-9):.0f}' for i in range(0, len(x) - k // 2, k)))
    o = ltas(m, sr)
    print('balance (dB re 63 Hz; ref):', ' '.join(f'{c}:{o[c]:.0f}({REF[c]:.0f})' for c in REF))
    from collections import Counter
    C = Counter()
    for i in range(0, int(d) - 9, 10):
        for n, p in M.tags(m[i * sr:(i + 10) * sr], sr).items():
            C[n] += p
    n = max(1, len(range(0, int(d) - 9, 10)))
    print('tags:', ', '.join(f'{a} {b/n:.2f}' for a, b in C.most_common(22)))
    j = np.concatenate([m[-sr:], m[:sr]])
    st = np.abs(np.diff(j)); base = np.percentile(st, 99.5)
    e0, e1 = np.sqrt((m[-2205:] ** 2).mean()), np.sqrt((m[:2205] ** 2).mean())
    print(f'loop join: step {st[sr-1]:.5f} vs 99.5% {base:.5f}  level before/after {20*np.log10(e0+1e-9):.1f}/{20*np.log10(e1+1e-9):.1f} dB')
    if png:
        import cv2
        H, W = 420, 1400
        n = 8192
        hop = max(1, (len(m) - n) // W)
        S = np.stack([np.abs(np.fft.rfft(m[i * hop:i * hop + n] * np.hanning(n))) for i in range(W)], 1)
        f = np.fft.rfftfreq(n, 1 / sr)
        yf = np.geomspace(30, 16000, H)[::-1]
        I = 20 * np.log10(np.stack([np.array([np.interp(v, f, S[:, c]) for v in yf]) for c in range(W)], 1) + 1e-6)
        I = np.clip((I - (I.max() - 85)) / 85, 0, 1)
        im = cv2.applyColorMap((I * 255).astype('u1'), cv2.COLORMAP_INFERNO)
        for v in (50, 100, 200, 500, 1000, 2000, 5000, 10000):
            y = int(np.argmin(np.abs(yf - v)))
            cv2.putText(im, str(v), (2, y), cv2.FONT_HERSHEY_SIMPLEX, .4, (255, 255, 255), 1)
        # chroma
        ch = np.zeros((12, W))
        for b in range(12):
            for oc in range(2, 7):
                fc = 440 * 2 ** ((b + 12 * (oc + 1) - 69) / 12)
                sel = (f > fc * 2 ** (-.35 / 12)) & (f < fc * 2 ** (.35 / 12))
                if sel.any():
                    ch[b] += (S[sel] ** 2).max(0) ** .5
        ch /= ch.max(0) + 1e-9
        c2 = cv2.applyColorMap((np.repeat(ch[::-1], 16, 0) * 255).astype('u1'), cv2.COLORMAP_VIRIDIS)
        for b, nm in enumerate('C C# D D# E F F# G G# A A# B'.split()):
            cv2.putText(c2, nm, (2, 16 * (11 - b) + 13), cv2.FONT_HERSHEY_SIMPLEX, .38, (255, 255, 255), 1)
        wv = np.zeros((110, W, 3), 'u1')
        for c in range(W):
            seg = m[int(c * len(m) / W):int((c + 1) * len(m) / W)]
            a, b = int(55 - seg.max() * 60), int(55 - seg.min() * 60)
            cv2.line(wv, (c, max(0, a)), (c, min(109, b)), (180, 220, 120), 1)
        full = np.vstack([wv, im, c2])
        for tsec in range(0, int(d), 10):
            c = int(tsec / d * W)
            cv2.line(full, (c, 0), (c, 8), (255, 255, 255), 1)
            cv2.putText(full, str(tsec), (c + 2, 10), cv2.FONT_HERSHEY_SIMPLEX, .35, (255, 255, 255), 1)
        cv2.imwrite(png, full)


if __name__ == '__main__':
    main(*sys.argv[1:3])
