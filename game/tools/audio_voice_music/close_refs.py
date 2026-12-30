"""Reference voices for two men close together (medic and wounded man): not shouting, but out of breath and in a hurry.

A Kokoro voice says a few sentences with some pressure and real breaths (breath_*.flac) go into the pauses. Pocket TTS then goes on
speaking in that manner (build_voice.py).

usage: close_refs.py OUTDIR [name ...]   (names from SEEDS; OUTDIR as for shout_refs.py)"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly
import metrics as M
from radiofx import breathe, to44, trim

SR = 24000
TXT = "Hey, stay with me. I've got you. That's it, nice and easy. All right, can you walk? Get up, we have to move."
SEEDS = {'c_michael': ('am_michael', 'm'), 'c_fenrir': ('am_fenrir', 'm'), 'c_puck': ('am_puck', 'm'), 'c_liam': ('am_liam', 'm'), 'c_santa': ('am_santa', 'm'), 'c_sarah': ('af_sarah', 'f')}


def seeds(out, names):
    from engines import G2P
    from native import Native
    g, k = G2P(), Native()
    f = os.path.join(out, 'pick.json')
    pick = json.load(open(f)) if os.path.exists(f) else {}
    for i, n in enumerate(names):
        v, sex = SEEDS[n]
        r = np.random.default_rng(100 + i)
        a, _, _ = k.plain(g(TXT, 'us'), v, 1.12, 70, semis=2.0, rng=1.35, end=-.4, energy=1.2, pause=9)
        x = breathe(to44(trim(a, SR), SR), r, sex)
        os.makedirs(os.path.join(out, n), exist_ok=True)
        sf.write(os.path.join(out, n, 'g0.wav'), resample_poly(x / np.abs(x).max() * .7, 80, 147).astype('f4'), SR)
        pick[n] = 0
        json.dump(pick, open(f, 'w'))
        print(n, round(len(x) / 44100, 1), 's', round(M.f0(a, SR)['med']), 'Hz', flush=True)


if __name__ == '__main__':
    seeds(sys.argv[1], sys.argv[2:] or list(SEEDS))
