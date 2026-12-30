"""Breeds shouted reference voices without recording or imitating any real person.

1. a Kokoro voice reads battlefield lines, 2. effort.py pushes it to a raised voice,
3. Pocket TTS continues in that style several times, 4. the take with the highest
arousal (emotion, pitch, spectral tilt) that is still intelligible and clean becomes
the next reference. A few rounds turn a raised voice into a real shout.

usage: shout_refs.py OUTDIR name [name ...]   (names from SEEDS)
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import soundfile as sf
import metrics as M
from engines import G2P, Kokoro, Pocket
from accent import slavic
from effort import effort

TXT = ["Contact front! Contact front! Everybody get down! They're in the tree line! Move! Move! Get to cover, now!",
       "Get out of there! Incoming! Come on, move it! Stay down! Stay down! I need help over here, right now!",
       "Watch the left side! They're coming! Shoot! Shoot! Don't let them through! Go, go, go!"]
PUSH = dict(semis=4, rng=1.1, f1=1.08, tilt=9, vowel=1.08, cons=.95, plateau=.2)
SEEDS = {
    'fenrir': ('am_fenrir', dict(PUSH)), 'michael': ('am_michael', dict(PUSH, semis=5)), 'puck': ('am_puck', dict(PUSH)), 'eric': ('am_eric', dict(PUSH, semis=3)),
    'liam': ('am_liam', dict(PUSH, semis=5)), 'george': ('bm_george', dict(PUSH)), 'fable': ('bm_fable', dict(PUSH)), 'daniel': ('bm_daniel', dict(PUSH, semis=5)),
    'santa': ('am_santa', dict(PUSH, semis=2)), 'adam': ('am_adam', dict(PUSH, semis=5)), 'psi': ('hm_psi', dict(PUSH)), 'omega': ('hm_omega', dict(PUSH)),
    'sarah': ('af_sarah', dict(PUSH, semis=3)), 'emma': ('bf_emma', dict(PUSH, semis=3)),
    # east: the seed is read with Slavic phonemes, the continuation text is respelled the same way
    'e_nicola': ('im_nicola', dict(PUSH, semis=5)), 'e_onyx': ({'am_onyx': .5, 'im_nicola': .5}, dict(PUSH, semis=6)), 'e_alex': ('em_alex', dict(PUSH, semis=3)),
    'e_adam': ({'am_adam': .5, 'im_nicola': .5}, dict(PUSH, semis=5)), 'e_lewis': ({'bm_lewis': .6, 'im_nicola': .4}, dict(PUSH, semis=6)),
}
SLAV = ('ru', 'uk', 'pl', 'cs', 'sk', 'bg', 'be', 'sr', 'hr', 'sl', 'bs', 'mk')


def respell(t):
    """spelling that nudges an English model towards a Slavic reading"""
    import re
    for a, b in ((r'\bThe\b', 'Ze'), (r'\bthe\b', 'ze'), (r"\b[Tt]hey're\b", 'zey are'), (r'\b[Tt]hey\b', 'zey'), (r'\b[Tt]hem\b', 'zem'), (r'\b[Tt]here\b', 'zere'), (r'\b[Tt]his\b', 'zis'), (r'\b[Tt]hat\b', 'zat'), (r'\b[Ww]ith\b', 'viz'),
                 (r'\bW(?=[aeio])', 'V'), (r'\bw(?=[aeio])', 'v'), (r'\bC(?=[aou])', 'K'), (r'\bc(?=[aou])', 'k'), (r'ing\b', 'ink')):
        t = re.sub(a, b, t)
    return t


def score(a, sr, text, base, slav=False):
    txt, lp = M.asr(a, sr)
    w = M.wer(text, txt)
    if slav:
        w = max(0, w - .12)                           # the accent itself costs the recogniser a few words
        L = M.lang(a, sr)
        acc = sum(L.get(c, 0) for c in SLAV) + .3 * (1 - L.get('en', 0))
    e = M.emotion(a, sr); t = M.tags(a, sr); f = M.f0(a, sr); q = M.mos(a, sr); al = M.tilt(a, sr)
    hot = e['ANGRY'] + .8 * e['FEARFUL'] + .6 * e['SURPRISED'] + .3 * e['HAPPY']
    s = 1.2 * hot + 1.0 * np.clip(np.log2(max(f['med'], 50) / base), -.5, 1.1) + .05 * np.clip(al + 10, 0, 12) + 6 * min(.3, t.get('Shout', 0) + t.get('Yell', 0)) + .5 * (1 - t.get('Speech synthesizer', 0))
    s -= 4 * max(0, w - .08) + 1.5 * max(0, 2.9 - q['ovrl_mos'])
    if slav:
        s += 1.6 * min(1, acc)
    return dict(s=round(float(s), 3), acc=round(acc, 2) if slav else 0, wer=round(w, 2), hot=round(hot, 2), f0=round(f['med']), f0hi=round(f['hi']), tilt=round(al, 1), mos=round(q['ovrl_mos'], 2), sh=round(t.get('Shout', 0) + t.get('Yell', 0), 3),
                syn=round(t.get('Speech synthesizer', 0), 2), fem=round(t.get('Female speech, woman speaking', 0), 2), dur=round(len(a) / sr, 2), txt=txt)


def main(out, names, rounds=4, n=5):
    g, k, p = G2P(), Kokoro(), Pocket()
    for nm in names:
        d = os.path.join(out, nm); os.makedirs(d, exist_ok=True)
        v, q = SEEDS[nm]
        sl = nm.startswith('e_')
        ph0 = g(TXT[0], 'gb' if str(v)[0] == 'b' else 'us')
        a, mk, ph = k.say(slavic(ph0) if sl else ph0, v, 1.1)
        base = M.f0(a, 24000)['med']
        ref = effort(a, 24000, marks=mk, phones=ph, **q)
        r0 = score(ref, 24000, TXT[0], base, sl); print(nm, 'seed base f0', round(base), r0, flush=True)
        sf.write(os.path.join(d, 'g0.wav'), ref, 24000)
        best, bs, log = ref, r0['s'], [r0]
        for gen in range(1, rounds + 1):
            cand = []
            for i in range(n):
                t = TXT[(gen + i) % len(TXT)]
                a = p.say(respell(t) if sl else t, best, 24000, steps=3, temperature=round(.75 + .1 * (i % 3), 2), seed=1000 * gen + i, max_frames=160)
                if len(a) < 24000 * 2.5: continue
                r = score(a, 24000, t, base, sl); r['gen'] = gen; cand.append((r['s'], i, a, r))
            cand.sort(key=lambda c: -c[0])
            if not cand: continue
            print(nm, 'gen', gen, [c[0] for c in cand], {x: y for x, y in cand[0][3].items() if x != 'txt'}, flush=True)
            log.append(cand[0][3])
            sf.write(os.path.join(d, f'g{gen}.wav'), cand[0][2], 24000)
            if cand[0][0] > bs - .15:
                best, bs = cand[0][2], cand[0][0]
        json.dump(log, open(os.path.join(d, 'log.json'), 'w'), indent=1)


if __name__ == '__main__':
    a = sys.argv[1:]
    r = int(a.pop(a.index('-r') + 1)) if '-r' in a else 4
    a = [x for x in a if x != '-r']
    main(a[0], a[1:], rounds=r)
