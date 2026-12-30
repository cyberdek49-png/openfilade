"""Packs the finished lines (voice_work/*.wav) into a few MP3 files per side and writes the tables for the game.

   pack_voice.py [--allow-missing] [--no-asr] [--side west]

assets/audio/voice/<side>_<group>.mp3   lines one after the other, 0.3 s of silence between them
assets/audio/voice.json                 { rate, sounds: { 'west/inf_move': { file, takes: [[start, length], ...] } } }   (seconds; take n = line n in script.py)
assets/audio/voice/manifest.json        the same with subtitle, voice and length of every line, for people
Start and length are measured in the decoded MP3 (an encoder moves everything a little). Every take is then cut out as the
engine does it and checked: silence at both cuts, loudness, peak, and the words once more through the recogniser."""
import argparse, fcntl, json, os, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import soundfile as sf
from scipy.signal import correlate, resample_poly

from casting import GROUPS
from radiofx import SR, lufs, true_peak
from script import SCRIPT

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, '..', '..', 'assets', 'audio')
OUT = os.path.join(ASSETS, 'voice')
WORK = os.path.join(os.environ.get('OPENFILADE_TTS', '.'), 'voice_work')
GAP, HEAD, RATE = .30, .20, 24000
BEFORE, AFTER = .015, .060          # silence kept around a take; the tail also covers decoders that ignore the encoder delay (46 ms)

def encode(x, mp3, q):
    """x at 24 kHz, the rate the engine decodes at. Variable bit rate: at the same size far cleaner than a constant one, and silence costs nothing"""
    with tempfile.TemporaryDirectory() as d:
        sf.write(d + '/a.wav', x, RATE, subtype='PCM_24')
        subprocess.run(['lame', '--quiet', '-q', '0', '-m', 'm', '-V', str(q), '--resample', '24', '--noreplaygain', d + '/a.wav', mp3], check=True)


def decode(mp3, rate=RATE):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(['ffmpeg', '-v', 'error', '-i', mp3, '-ac', '1', '-ar', str(rate), '-c:a', 'pcm_f32le', d + '/a.wav'], check=True)
        return sf.read(d + '/a.wav', dtype='float32')[0]


WORDS, CLEAN = .34, 2.6             # a take stays out when more than a third of its words is not understood, or when the voice has audible faults (DNSMOS)


def current(f, x):
    """a finished recording of exactly this line: 1 good, 0 none, -1 it exists but failed the measurement"""
    if not os.path.exists(f + '.wav') or not os.path.exists(f + '.json'):
        return 0
    J = json.load(open(f + '.json'))
    if J['text'] != (x['say'] or x['text']):
        return 0
    return 1 if J['wer'] <= WORDS and J['mos'] >= CLEAN else -1


def edges(z, rate, thr=-52):
    """first and last moment louder than thr dB below the peak"""
    k = int(.002 * rate)
    m = len(z) // k
    e = np.abs(z[:m * k]).reshape(m, k).max(1)
    on = np.where(e > e.max() * 10 ** (thr / 20))[0]
    return on[0] * k / rate, (on[-1] + 1) * k / rate


def put(path, data):
    """the game may be reading at any moment: write next to it, then swap"""
    with open(path + '.tmp', 'w') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(path + '.tmp', path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--allow-missing', action='store_true', help='pack what is there; a missing line gets the take [0, 0], a key without any line is left out')
    ap.add_argument('--no-asr', action='store_true')
    ap.add_argument('--side', help='west,rebel,east; the others stay as they are')
    ap.add_argument('-V', type=float, default=8, dest='q', help='LAME quality of the radio lines, 0 best')
    ap.add_argument('--field', type=float, default=6, help='the same for the group with the shouts in the open: full bandwidth, needs more')
    a = ap.parse_args()
    if os.path.exists(os.path.join(os.path.dirname(WORK), 'logs', 'hold')):          # somebody is just bundling the game
        sys.exit('packing is on hold (logs/hold)')
    os.makedirs(OUT, exist_ok=True)
    lock = open(os.path.join(os.path.dirname(WORK), 'pack.lock'), 'w')
    fcntl.flock(lock, fcntl.LOCK_EX)                  # one packer at a time
    know = {k for g in GROUPS.values() for k in g.split()}
    sides = a.side.split(',') if a.side else list(SCRIPT)
    table, people, rep, new, out = {}, {}, [], {}, []
    tj, tm = os.path.join(ASSETS, 'voice.json'), os.path.join(OUT, 'manifest.json')
    if os.path.exists(tj):
        table = {k: v for k, v in json.load(open(tj))['sounds'].items() if k.split('/')[0] not in sides}
        people = {k: v for k, v in json.load(open(tm)).items() if k not in sides}
    for side in sides:
        d = SCRIPT[side]
        assert set(d) == know, (side, set(d) ^ know)
        people[side] = {}
        for g, keys in GROUPS.items():
            parts, t, plan = [np.zeros(int(HEAD * RATE))], int(HEAD * RATE), []
            for key in keys.split():
                state = [current(os.path.join(WORK, side, f'{key}_{n}'), x) for n, x in enumerate(d[key], 1)]
                gone = [n for n, q in enumerate(state, 1) if q < 1]
                out += [f'{side}/{key}_{n}' for n, q in enumerate(state, 1) if q < 0]
                if gone and not a.allow_missing:
                    raise SystemExit(f'missing {side} {key} {gone}')
                for n, x in enumerate(d[key], 1):
                    if n in gone:
                        continue
                    f = os.path.join(WORK, side, f'{key}_{n}')
                    z, sr = sf.read(f + '.wav', dtype='float64')
                    assert sr == SR and z.ndim == 1
                    z = resample_poly(z, 80, 147)
                    plan.append((key, n, t, z, x, json.load(open(f + '.json'))))
                    parts += [z, np.zeros(int(GAP * RATE))]
                    t += len(z) + int(GAP * RATE)
            if not plan:
                continue
            name = f'{side}_{g}.mp3'
            mp3 = os.path.join(OUT, name)
            encode(np.concatenate(parts), mp3 + '.tmp', a.field if g == 'field' else a.q)
            new[mp3] = name
            y = decode(mp3 + '.tmp')
            shifts = []
            for key, n, i, q, x, J in plan:
                # where the line really is in the decoded file
                w = int(.12 * RATE)
                seg = y[max(0, i - w):i + len(q) + w]
                c = correlate(seg, q, 'valid', 'fft')
                s = int(np.argmax(c)) + max(0, i - w)
                shifts.append((s - i) / RATE)
                e0, e1 = edges(q, RATE)
                at, end = s / RATE + e0, s / RATE + e1
                start, length = round(at - BEFORE, 3), round(end - at + BEFORE + AFTER, 3)
                if f'{side}/{key}' not in table:
                    table[f'{side}/{key}'] = dict(file='voice/' + name, takes=[[0, 0] for _ in d[key]])
                table[f'{side}/{key}']['takes'][n - 1] = [start, length]
                people[side].setdefault(key, []).append(dict(file=name, n=n, at=start, dur=length, text=x['text'], voice=x['voice']))
                # cut it as the engine does and look at it
                b0, b1 = max(0, int((start - .01) * RATE)), int((start - .01) * RATE) + int(np.ceil((length + .07) * RATE))
                cut = y[b0:b1]
                k = int(.006 * RATE)
                pk = np.abs(cut).max()
                near = lambda u, v: round(float(np.corrcoef(u, v)[0, 1]), 3) if len(u) == len(v) and u.std() > 0 and v.std() > 0 else 0
                f0, f1, w = int(e0 * RATE), int(e1 * RATE), int(.12 * RATE)          # first and last sounds against the master: clipped consonants would show here
                quiet = lambda v: round(float(20 * np.log10(np.abs(v).max() / pk + 1e-6)), 1)
                r = dict(side=side, key=key, n=n, text=x['text'], voice=x['voice'], cut_in=quiet(cut[:k]), cut_out=quiet(cut[-k:]), first=near(y[s + f0:s + f0 + w], q[f0:f0 + w]), last=near(y[s + f1 - w:s + f1], q[f1 - w:f1]),
                         match=round(float(np.corrcoef(y[s:s + len(q)], q[:len(y[s:s + len(q)])])[0, 1]), 4))
                f44 = resample_poly(cut, 147, 80)
                r['lufs'], r['tp'] = round(float(lufs(f44)), 2), round(float(true_peak(f44)), 2)
                if not a.no_asr:
                    from build_voice import heard
                    r['wer'], r['heard'] = heard(J['text'], cut, RATE)
                    r['wer'] = round(r['wer'], 2)
                r['mos'] = J['mos']
                rep.append(r)
            print(f'{name} {len(plan)} lines {len(y)/RATE:.1f} s {os.path.getsize(mp3 + ".tmp")//1000} kB, moved by the encoder {1000*min(shifts):.1f} .. {1000*max(shifts):.1f} ms', flush=True)
    for mp3 in new:                                   # everything is measured: now swap files and tables in one go
        os.replace(mp3 + '.tmp', mp3)
    put(tj, dict(rate=RATE, sounds={k: table[k] for k in sorted(table)}))
    put(tm, people)
    used = {os.path.basename(v['file']) for v in table.values()}
    for f in os.listdir(OUT):
        if f.endswith('.mp3') and f not in used:
            os.remove(os.path.join(OUT, f))
    log = os.path.join(os.path.dirname(WORK), 'logs')
    os.makedirs(log, exist_ok=True)
    json.dump(rep, open(os.path.join(log, 'pack_report.json'), 'w'), ensure_ascii=False, indent=0)
    for s in SCRIPT:
        have = sum(t[1] > 0 for k, v in table.items() if k.startswith(s + '/') for t in v['takes'])
        print(f"{s}: {have} of {sum(map(len, SCRIPT[s].values()))} lines in the game; keys without any: {' '.join(k for k in SCRIPT[s] if f'{s}/{k}' not in table) or 'none'}")
    if out:
        print(len(out), 'takes failed the measurement and stay out:', ' '.join(out))
    R = rep
    F = [f for f in os.listdir(OUT) if f.endswith('.mp3')]
    print(len(R), 'takes packed now; all sides together', round(sum(os.path.getsize(os.path.join(OUT, f)) for f in F) / 1e6, 2), 'MB in', len(F), 'files')
    if not R:
        return
    print('loudness %.2f .. %.2f LUFS, highest peak %.2f dBTP' % (min(r['lufs'] for r in R), max(r['lufs'] for r in R), max(r['tp'] for r in R)))
    print('loudest value at a cut: in %.1f dB, out %.1f dB under the peak' % (max(r['cut_in'] for r in R), max(r['cut_out'] for r in R)), '| worst match with the master: whole line %.3f, first 0.12 s %.3f, last 0.12 s %.3f' % tuple(min(r[k] for r in R) for k in ('match', 'first', 'last')))
    if not a.no_asr:
        for s in sides:
            Q = [r for r in R if r['side'] == s]
            if Q:
                print(s, 'all words recognised:', sum(r['wer'] == 0 for r in Q), 'of', len(Q), f"({100*np.mean([r['wer'] == 0 for r in Q]):.1f} %), mean word error {100*np.mean([r['wer'] for r in Q]):.1f} %")


if __name__ == '__main__':
    main()
