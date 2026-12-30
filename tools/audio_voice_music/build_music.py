"""Renders the score.   build_music.py [--wav DIR] [--no-mp3] [--mp3-only] [piece ...]

piece -> 44.1 kHz render (loop-safe) -> 48 kHz stereo WAV in DIR (default $OPENFILADE_TTS/music) -> MP3 (LAME, about 144 kbit/s, gapless tag)
in assets/audio/music, checked after decoding -> manifest.json"""
import json, os, subprocess, sys, tempfile, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'assets', 'audio', 'music')
INFO = {  # id: (bpm, loop, title, mood)
    'menu': (66, True, 'The Line We Hold', 'sombre, memorable main theme; quiet opening, full orchestra in the middle, falls back to the opening'),
    'calm_1': (60, True, 'Night Watch', 'sparse, tense night; piano echoes, held strings, heartbeat'),
    'calm_2': (72, True, 'Dig In', 'quiet work; plucked basses, marimba, distant horns'),
    'battle_1': (120, True, 'Contact Front', 'driving; string engine, field drums, horns with the main theme'),
    'battle_2': (144, True, 'Under Fire', 'fast and nervous; violins in sixteenths, low brass riff'),
    'battle_3': (100, True, 'Iron Tide', 'heavy 12/8 march for armour; trombones and tubas carry the theme'),
    'victory': (72, False, 'Victory', 'the theme climbs and turns to major'),
    'defeat': (60, False, 'Defeat', 'the theme falls apart; solo cellos'),
}


def tp(x):
    from orch import true_peak
    return 20 * np.log10(true_peak(x) + 1e-12)


def loud(x, sr=48000):
    import pyloudnorm
    return float(pyloudnorm.Meter(sr).integrated_loudness(x.astype('f8')))


def encode(wav, mp3, kbps=144, loop=False):
    """MP3 with LAME. A loop is coded with its own end in front of it and its own beginning behind it, so that the coder is in full swing at both ends of the file
    instead of starting from silence (which leaves a tick at the join); the gapless tag then tells the player to leave the additions out."""
    pre, post = (2304, 1152) if loop else (0, 0)
    with tempfile.TemporaryDirectory() as d:
        if loop:
            x, sr = sf.read(wav, dtype='float32', always_2d=True)
            wav = d + '/a.wav'
            sf.write(wav, np.concatenate([x[-pre:], x, x[:post]]), sr, subtype='PCM_24')
        # in this mode LAME turns everything down to 0.95; the scale factor undoes that
        subprocess.run(['lame', '--quiet', '-q', '0', '-m', 'j', '--abr', str(kbps), '--scale', '1.0526', '--noreplaygain', wav, mp3], check=True)
    if loop:
        b = bytearray(open(mp3, 'rb').read())
        i = b.index(b'Info') if b'Info' in b[:200] else b.index(b'Xing')
        t = i - 36                                     # first byte of the tag frame (32 bytes of side information in stereo)
        assert t >= 0 and b[t] == 0xff and b[i + 120:i + 124] == b'LAME'
        k = i + 120 + 21
        delay, pad = b[k] << 4 | b[k + 1] >> 4, (b[k + 1] & 15) << 8 | b[k + 2]
        delay, pad = delay + pre, pad + post
        assert max(delay, pad) < 4096
        b[k:k + 3] = bytes([delay >> 4, (delay & 15) << 4 | pad >> 8, pad & 255])
        c = 0
        for v in b[t:t + 190]:
            c ^= v
            for _ in range(8):
                c = c >> 1 ^ 0xA001 if c & 1 else c >> 1
        b[t + 190:t + 192] = c.to_bytes(2, 'big')
        open(mp3, 'wb').write(b)


def decode(mp3, sr=48000):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(['ffmpeg', '-v', 'error', '-i', mp3, '-ar', str(sr), '-c:a', 'pcm_f32le', d + '/a.wav'], check=True)
        return sf.read(d + '/a.wav', dtype='float32', always_2d=True)[0]


def check(name, wav, mp3):
    x, sr = sf.read(wav, dtype='float32', always_2d=True)
    y = decode(mp3)
    k = min(len(x), len(y))
    e = 10 * np.log10(((x[:k] - y[:k]) ** 2).mean() / (x[:k] ** 2).mean())
    s, m = y[:, 0] - y[:, 1], y.sum(1)
    r = dict(sr=sr, channels=y.shape[1], samples=(len(x), len(y)), lufs=round(loud(y), 2), true_peak=round(float(tp(y)), 2), clipped=int((np.abs(y) >= 1).sum()), side_mid=round(float(10 * np.log10((s ** 2).mean() / (m ** 2).mean())), 1), coding_noise=round(float(e), 1),
             kB=os.path.getsize(mp3) // 1000)
    if INFO[name][1]:                                  # the jump from the last to the first sample against the usual step from sample to sample
        j = np.concatenate([y[-sr:], y[:sr]])
        d = np.abs(np.diff(j, axis=0)).max(1)
        r['loop_step'] = (round(float(d[sr - 1]), 5), 'usual', round(float(np.percentile(d, 99)), 5))
    else:
        r['end_db'] = round(float(20 * np.log10(np.abs(y[-2400:]).max() + 1e-9)), 1)
    return r


if __name__ == '__main__':
    a = sys.argv[1:]
    wav = a.pop(a.index('--wav') + 1) if '--wav' in a else os.path.join(os.environ.get('OPENFILADE_TTS', '/tmp'), 'music')
    names = [x for x in a if not x.startswith('--')] or list(INFO)
    os.makedirs(wav, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    for n in names:
        f = os.path.join(wav, n + '.wav')
        if '--mp3-only' not in a:
            import pieces
            from orch import to48
            t = time.time()
            p, (y, info) = getattr(pieces, n)()
            sf.write(f, to48(y, p.loop), 48000, subtype='PCM_24')
            print(n, round(len(y) / 44100, 3), 's rendered in', round(time.time() - t), 's', flush=True)
        if '--no-mp3' not in a:
            m = os.path.join(OUT, n + '.mp3')
            encode(f, m, loop=INFO[n][1])
            print(n, check(n, f, m), flush=True)
    M = [dict(id=n, file=n + '.mp3', title=t, dur=round(sf.info(os.path.join(wav, n + '.wav')).duration, 3), bpm=b, loop=l, mood=o) for n, (b, l, t, o) in INFO.items() if os.path.exists(os.path.join(OUT, n + '.mp3'))]
    json.dump(M, open(os.path.join(OUT, 'manifest.json'), 'w'), indent=1)
    print(len(M), 'pieces,', round(sum(os.path.getsize(os.path.join(OUT, x['file'])) for x in M) / 1e6, 2), 'MB')
