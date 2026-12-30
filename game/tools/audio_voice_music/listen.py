"""Lets the recogniser listen to every line in the finished packs, cut out as the game does it.   listen.py [--threads 2]

Reads assets/audio/voice.json and voice/manifest.json, writes logs/listen.json next to voice_work. Recordings that were already heard
in a pack are not heard again, so it can be stopped and started. Ends with a table for each side."""
import argparse, hashlib, json, os, sys, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np

import metrics as M
from build_voice import heard
from pack_voice import ASSETS, OUT, RATE, WORK, decode
from script import SCRIPT

LOG = os.path.join(os.path.dirname(WORK), 'logs', 'listen.json')


def save(D):
    json.dump(D, open(LOG + '.tmp', 'w'), ensure_ascii=False)
    os.replace(LOG + '.tmp', LOG)


def compare(settings, names, threads):
    """the same lines through other encoder settings, '-V 5 --resample 24' and so on; 'wav' = not encoded"""
    import subprocess, tempfile
    import soundfile as sf
    from scipy.signal import resample_poly
    M.asr(np.zeros(8000, 'f4'), RATE)
    for q in settings:
        parts, J = [np.zeros(4800)], []
        t = 4800
        for name in names:
            side, k = name.split('/')
            k, n = k.rsplit('_', 1)
            x = SCRIPT[side][k][int(n) - 1]
            z = resample_poly(sf.read(os.path.join(WORK, name + '.wav'), dtype='float64')[0], 80, 147)
            J.append((name, x['say'] or x['text'], t, len(z)))
            parts += [z, np.zeros(7200)]
            t += len(z) + 7200
        y, size = np.concatenate(parts), 0
        if q != 'wav':
            with tempfile.TemporaryDirectory() as d:
                sf.write(d + '/a.wav', y, RATE, subtype='PCM_24')
                subprocess.run(['lame', '--quiet', '-q', '0', '-m', 'm', *q.split(), '--noreplaygain', d + '/a.wav', d + '/a.mp3'], check=True)
                size, y = os.path.getsize(d + '/a.mp3'), decode(d + '/a.mp3')
        R, lock, L = {}, threading.Lock(), list(J)

        def work():
            while True:
                with lock:
                    if not L:
                        return
                    name, text, at, n = L.pop()
                R[name] = heard(text, y[at - 240:at + n + 480].astype('f4'), RATE)
        T = [threading.Thread(target=work) for _ in range(threads)]
        [i.start() for i in T], [i.join() for i in T]
        print(f"{q:32s} {size * 8 / (t / RATE) / 1000:5.1f} kbit/s, word for word {sum(w == 0 for w, _ in R.values())} of {len(R)}, words {100 * np.mean([1 - w for w, _ in R.values()]):.1f} %", flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--threads', type=int, default=2)
    ap.add_argument('--compare', help='encoder settings separated by commas')
    ap.add_argument('--lines', help='for --compare: side/key_n,...')
    a = ap.parse_args()
    if a.compare:
        return compare(a.compare.split(','), a.lines.split(','), a.threads)
    table = json.load(open(os.path.join(ASSETS, 'voice.json')))['sounds']
    old = json.load(open(LOG)) if os.path.exists(LOG) else {}
    new, lock = {}, threading.Lock()
    M.asr(np.zeros(8000, 'f4'), RATE)
    for f in sorted({v['file'] for v in table.values()}):
        path = os.path.join(ASSETS, f)
        y = decode(path)
        J = []
        for key, v in table.items():
            if v['file'] != f:
                continue
            side, k = key.split('/')
            for n, (at, d) in enumerate(v['takes'], 1):
                if not d:
                    continue
                x = SCRIPT[side][k][n - 1]
                z = y[max(0, int((at - .01) * RATE)):int((at + d + .06) * RATE)]
                w = os.path.join(WORK, f'{key}_{n}.wav')
                h = hashlib.sha1(open(w, 'rb').read() if os.path.exists(w) else z.tobytes()).hexdigest()[:12]
                if old.get(f'{key}_{n}', {}).get('cut') == h:
                    new[f'{key}_{n}'] = old[f'{key}_{n}']
                else:
                    J.append((f'{key}_{n}', x['say'] or x['text'], z, h))

        def work():
            while True:
                with lock:
                    if not J:
                        return
                    name, text, z, h = J.pop()
                w, t = heard(text, z, RATE)
                new[name] = dict(cut=h, wer=round(w, 3), text=text, heard=t)
        T = [threading.Thread(target=work) for _ in range(a.threads)]
        [t.start() for t in T], [t.join() for t in T]
        with lock:
            save(old | new)
        print(f, len(new), 'lines heard', flush=True)
    save(new)
    for side in SCRIPT:
        R = {k: v for k, v in new.items() if k.startswith(side + '/')}
        ok = sum(v['wer'] == 0 for v in R.values())
        print(f"{side}: {ok} of {len(R)} lines word for word ({100 * ok / len(R):.1f} %), {100 * np.mean([1 - v['wer'] for v in R.values()]):.1f} % of the words; more than a third wrong:",
              ', '.join(f"{k} ({v['heard']})" for k, v in R.items() if v['wer'] > .34) or 'none')


if __name__ == '__main__':
    main()
