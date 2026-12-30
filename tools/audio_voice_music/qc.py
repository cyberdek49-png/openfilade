#!/usr/bin/env python3
"""Measures the finished music and the packed voices: what a player gets, decoded from the MP3 files.

    python3 -I tools/audio_voice_music/qc.py [music|voices]        exit status 1 when a rule fails

Uses the measuring functions of tools/audio_qc.py (the rules there are for sound effects; music and radio speech have their own ones here).
Needs numpy and ffmpeg only."""
import importlib.util
import json
import os
import subprocess
import sys

import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
AUDIO = os.path.join(ROOT, 'assets', 'audio')
_s = importlib.util.spec_from_file_location('audio_qc', os.path.join(ROOT, 'tools', 'audio_qc.py'))
qc = importlib.util.module_from_spec(_s)
_s.loader.exec_module(qc)

bad = []


def rule(ok, name, what):
    if not ok:
        bad.append(f'{name}: {what}')
        return ' !'
    return ''


def gated(x, fs):
    """integrated loudness with both gates of BS.1770"""
    p = (qc.kweight(x, fs) ** 2).sum(1)
    w = int(.4 * fs)
    p = np.pad(p, (0, max(0, w - len(p))))
    c = np.concatenate([[0], np.cumsum(p)])
    b = (c[w:] - c[:-w])[::fs // 10] / w
    l = -.691 + 10 * np.log10(b + 1e-12)
    b = b[l > -70]
    if not len(b):
        return -99.0
    g = -.691 + 10 * np.log10(b.mean()) - 10
    b = b[-.691 + 10 * np.log10(b) > g]
    return float(-.691 + 10 * np.log10(b.mean()))


def music():
    man = json.load(open(os.path.join(AUDIO, 'music', 'manifest.json')))
    total = 0
    print(f"{'piece':10s} {'seconds':>8s} {'rate':>6s} ch {'kbit/s':>6s} {'LUFS':>6s} {'dBTP':>6s} clip {'DC':>8s} {'S/M':>5s} {'mono':>5s}  start  end / loop join")
    for e in man:
        n = e['id']
        f = os.path.join(AUDIO, 'music', os.path.basename(e['file']))
        size = os.path.getsize(f)
        total += size
        ch, sr, _ = qc.header(f)
        x = qc.decode(f, sr)
        dur = len(x) / sr
        l, tp = gated(x, sr), float(qc.db(qc.truepeak(x)))
        s, m = x[:, 0] - x[:, 1], x[:, 0] + x[:, 1]
        side = float(qc.db(np.sqrt((s ** 2).mean()) / np.sqrt((m ** 2).mean())))
        c = float(np.corrcoef(x[:, 0], x[:, 1])[0, 1])
        fold = float(10 * np.log10((1 + c) / 2 + 1e-9))
        clip = int((np.abs(x) >= .999).sum())
        dc = float(np.abs(x.mean(0)).max())
        o = f"{n:10s} {dur:8.3f} {sr:6d} {ch:2d} {size * 8 / dur / 1000:6.0f} {l:6.2f} {tp:6.2f} {clip:4d} {dc:8.5f} {side:5.1f} {fold:5.1f}"
        o += rule(ch == 2 and side > -20, n, f'not really stereo ({side:.1f} dB)') + rule(sr == 48000, n, f'{sr} Hz') + rule(abs(l + 16) < .5, n, f'{l:.2f} LUFS')
        o += rule(tp <= -1, n, f'{tp:.2f} dBTP') + rule(clip == 0, n, f'{clip} clipped') + rule(dc < .003, n, f'DC {dc}') + rule(fold > -4.5, n, f'mono sum {fold:.1f} dB') + rule(abs(dur - e['dur']) < .02, n, f"length {dur} but manifest {e['dur']}")
        y = m / 2
        if e['loop']:
            w = int(.05 * sr)
            z = np.concatenate([y[-4 * w:], y[:4 * w]])
            d = np.abs(np.diff(z, 2))
            h = len(d) // 2
            click = float(d[h - 60:h + 60].max() / np.percentile(d, 99.9))
            k = int(.4 * sr)
            rms = lambda v: float(10 * np.log10((v ** 2).mean() + 1e-12))
            step = rms(y[:k]) - rms(y[-k:])
            hole = min(rms(v) for v in np.split(z[:len(z) // 80 * 80], 80)) - rms(z)
            o += f'   join: click {click:.2f} (under 1 = nothing there), level {step:+.1f} dB (the downbeat), quietest 5 ms {hole:.1f} dB' + rule(click < 1.3, n, f'click at the join {click:.2f}') + rule(abs(step) < 8, n, f'level step {step:.1f} dB')
        else:
            on = float(np.argmax(np.abs(y) > .02 * np.abs(y).max()) / sr)
            end = float(qc.db(np.abs(y[-int(.02 * sr):]).max() / np.abs(y).max()))
            o += f'   starts after {on * 1000:.0f} ms, ends at {end:.0f} dB' + rule(on < .15, n, 'late start') + rule(end < -50, n, f'ends at {end:.0f} dB')
        print(o)
    print(f'{len(man)} pieces, {total / 1e6:.2f} MB' + rule(total <= 15e6, 'music', f'{total / 1e6:.1f} MB'))


def voices():
    T = json.load(open(os.path.join(AUDIO, 'voice.json')))
    fs, files, R = T['rate'], {}, []
    for key, e in T['sounds'].items():
        files.setdefault(e['file'], []).append((key, e['takes']))
    size = gaps = 0
    for f in sorted(files):
        p = os.path.join(AUDIO, f)
        size += os.path.getsize(p)
        ch, sr, _ = qc.header(p)
        rule(ch == 1 and sr == fs, f, f'{ch} channels, {sr} Hz')
        x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '1', '-ar', str(fs), '-'], capture_output=True).stdout, '<f4').astype('f8')
        spans = sorted((a, l, k, n + 1) for k, t in files[f] for n, (a, l) in enumerate(t) if l)          # [0, 0] = not recorded yet
        gaps += sum(not l for _, t in files[f] for _, l in t)
        for (a, l, k, n), nxt in zip(spans, spans[1:] + [None]):
            rule(nxt is None or a + l + .07 <= nxt[0] - .01, f'{k} {n}', 'cut runs into the next line')
            y = x[max(0, int((a - .01) * fs)):int((a + l + .07) * fs)]              # as src/audio/bank.js cuts it
            pk = np.abs(y).max()
            q = int(.005 * fs)
            t = np.abs(y) > .05 * pk
            on, off = int(np.argmax(t)) / fs, (len(y) - 1 - int(np.argmax(t[::-1]))) / fs
            r = dict(k=k, n=n, lufs=gated(np.stack([y, y], 1), fs) - 3.01, tp=float(qc.db(qc.truepeak(np.stack([y, y], 1)))), clip=int((np.abs(y) >= .999).sum()), a=float(qc.db(np.abs(y[:q]).max() / pk)), b=float(qc.db(np.abs(y[-q:]).max() / pk)), on=on, off=len(y) / fs - off, dur=l)
            R.append(r)
            rule(r['tp'] <= -1.5, f'{k} {n}', f"{r['tp']:.2f} dBTP")
            rule(r['clip'] == 0, f'{k} {n}', 'clipped')
            rule(abs(r['lufs'] + 18) < 1.5, f'{k} {n}', f"{r['lufs']:.2f} LUFS")          # the engine measures again and evens out the rest
            rule(r['a'] < -55 and r['b'] < -55, f'{k} {n}', f"not silent at the cut ({r['a']:.0f} / {r['b']:.0f} dB)")
            rule(on < .1 and r['off'] < .4, f'{k} {n}', f"silence at the edges ({on * 1000:.0f} / {r['off'] * 1000:.0f} ms)")
        print(f"{f:28s} {len(x) / fs:6.1f} s {os.path.getsize(p) / 1000:5.0f} kB {len(spans):3d} lines, {len(files[f])} keys")
    g = lambda k: (min(r[k] for r in R), max(r[k] for r in R))
    print(f"{len(R)} lines in {len(files)} files, {size / 1e6:.2f} MB; loudness {g('lufs')[0]:.2f} .. {g('lufs')[1]:.2f} LUFS, highest peak {g('tp')[1]:.2f} dBTP, clipped values {g('clip')[1]}")
    print(f"at the cuts: {g('a')[1]:.0f} dB before, {g('b')[1]:.0f} dB after (re. the peak of the line); first sound after {g('on')[0] * 1000:.0f} .. {g('on')[1] * 1000:.0f} ms, {g('off')[0] * 1000:.0f} .. {g('off')[1] * 1000:.0f} ms after the last one; lines last {g('dur')[0]:.2f} .. {g('dur')[1]:.2f} s")
    for s in sorted({k.split('/')[0] for k in T['sounds']}):
        print(f"{s}: {sum(r['k'].startswith(s + '/') for r in R)} lines recorded")
    if gaps:
        print(f'{gaps} takes are placeholders of lines that are not recorded yet (the subtitle appears, nothing is heard)')
    rule(size <= 7e6, 'voices', f'{size / 1e6:.1f} MB')


if __name__ == '__main__':
    w = sys.argv[1:] or ['music', 'voices']
    if 'music' in w:
        music()
    if 'voices' in w:
        voices()
    print('\nPASS' if not bad else '\nFAIL\n' + '\n'.join(bad[:60]))
    sys.exit(1 if bad else 0)
