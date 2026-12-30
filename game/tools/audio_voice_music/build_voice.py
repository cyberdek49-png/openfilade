"""Builds the radio voices.   build_voice.py [--side west] [--only id,id] [--voice w1,w2] [--threads 2] [--limit MB] [--calm] [--redo] [--retry] [--rechain]

For every line in script.py: speak it (one or more takes), process it (radio or open field), let the
speech recogniser listen to the processed result, measure speech quality and vocal effort, keep the best take.
Finished lines are cached in $OPENFILADE_TTS/voice_work (WAV + JSON), so the script can be stopped and resumed;
pack_voice.py then encodes the MP3 files and writes the manifest.

No vocoder and no time-stretching touches the voices: pitch, rhythm and effort are set inside the speech network (native.py)."""
import argparse, ctypes, hashlib, json, os, sys, threading, time, warnings
warnings.filterwarnings('ignore')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

import metrics as M
from accent import german, slavic
from casting import BEDS, CAST, COMMAND, GROUPS, MOODS, SHOUTERS
from engines import G2P, ROOT, Pocket
from native import Native, tilt_eq
from radiofx import CHAIN, field, radio, trim
from script import SCRIPT, SHOUT

WORK = os.path.join(ROOT, 'voice_work')
DONORS = os.path.join(ROOT, 'donors')
SKIP = os.path.join(ROOT, 'skipped.json')          # lines that cannot be made (a word without pronunciation); --redo tries them again
REFS = os.environ.get('OPENFILADE_REFS', os.path.join(ROOT, 'evo'))
VER = 6
SR = 24000
QUICK = False                                        # --quick: the first take with all words right and a clean sound wins
MOOD = False                                         # --mood: choose takes by vocal effort too (one more model in memory)
_m = {}
_one = threading.Lock()


def lazy(n, f):
    if n not in _m:
        _m[n] = f()
    return _m[n]


COST = {}
_ears = threading.Lock()


def alone(f):
    """one line at a time: two at once would double the working memory of the recogniser"""
    def g(*a, **k):
        with _ears:
            return f(*a, **k)
    return g


def clocked(name, f):
    """adds up the processor time of one part of the work, printed at the end of a run"""
    def g(*a, **k):
        t = time.thread_time()
        try:
            return f(*a, **k)
        finally:
            c = COST.setdefault(name, [0, 0.0])
            c[0] += 1
            c[1] += time.thread_time() - t
    return g


def ref(name):
    """shouted reference recordings are bred by shout_refs.py; the best clean generation is listed in pick.json"""
    def load():
        d = os.path.join(REFS, name)
        p = os.path.join(REFS, 'pick.json')
        g = (json.load(open(p)) if os.path.exists(p) else {}).get(name) or max(int(f[1:-4]) for f in os.listdir(d) if f.startswith('g') and f.endswith('.wav'))
        return sf.read(os.path.join(d, f'g{g}.wav'), dtype='float32')[0]
    return lazy('ref_' + name, load)


# --------------------------------------------------------------- text helpers
SAME = {'okay': 'ok', "'em": 'them', 'defence': 'defense', 'armour': 'armor', 'centre': 'center', 'yep': 'yeah', 'yea': 'yeah', 'alright': 'all right', 'cannot': 'can not', 'gonna': 'going to', "that'll": 'that will', "they're": 'they are', "we're": 'we are',
        "i'm": 'i am', "it's": 'it is', "that's": 'that is', "he's": 'he is', "she's": 'she is', "what's": 'what is', "where's": 'where is', "we've": 'we have', "they've": 'they have', "i've": 'i have', "we'll": 'we will', "i'll": 'i will', "can't": 'can not', "don't": 'do not',
        "there's": 'there is', "won't": 'will not', "you're": 'you are', "silo's": 'silo is', "one's": 'one is', "jet's": 'jet is', "floor's": 'floor is', "bomber's": 'bomber is', "storm's": 'storm is', "smoke's": 'smoke is', "rope's": 'rope is', "roof's": 'roof is', "building's": 'building is', "something's": 'something is', "missile's": 'missile is',
        'antitank': 'anti tank', 'dugin': 'dug in', 'metres': 'meters', 'fuelling': 'fueling', 'fuelled': 'fueled', 'travers': 'traverse'}


def canon(t, short=False):
    """spelling out of the way; short: "jet's" stays "jets" instead of becoming "jet is" (nobody can hear the difference)"""
    w = ' ' + ' '.join(M.norm(t.replace('-', ' '))) + ' '
    for a, b in SAME.items():
        if not (short and a.endswith("'s")):
            w = w.replace(f' {a} ', f' {b} ')
    return ' '.join(w.replace("'", '').split())


def heard(text, x, sr):
    """(word error rate, transcript); compound spelling differences do not count"""
    h, _ = M.asr(x, sr)
    w = 1.0
    for q in (False, True):
        a, b = canon(text, q), canon(h, q)
        w = min(w, 0.0 if a.replace(' ', '') == b.replace(' ', '') else M.wer(a.split(), b.split()))
    return w, h


def seed_of(*k):
    return int(hashlib.sha1('|'.join(map(str, k)).encode()).hexdigest()[:8], 16)


# --------------------------------------------------------------- takes
SLAV = [dict(w='ʋ'), dict(w='v'), dict(w='w'), dict(w='ʋ', ae='ɛ', diph=True)]


def phonemes(v, text, k=0):
    p = lazy('g2p', G2P)(text, v['g2p'])
    if v['accent'] == 'slavic':                     # every take uses another shade of the accent
        p = slavic(p, **SLAV[k % 4])
    elif v['accent'] == 'german':
        p = german(p)
    return p


def resize(x, f):
    """play slightly faster or slower: moves pitch and formants together (a bigger or smaller speaker)"""
    return x if abs(f - 1) < 1e-3 else resample_poly(x, 1000, int(round(1000 * f))).astype('f4')


def calm(v, text, r, k, push=0.0, mood=None):
    """push 0 = at ease; 1 = headquarters under pressure: faster, higher, wider melody"""
    if mood:
        v, push = dict(v, semis=v['semis'] + mood.get('semis', 0), rng=v['rng'] * mood.get('rng', 1), speed=v['speed'] * mood.get('speed', 1)), mood.get('push', push)
    row = (None, 40, 70, 120)[k % 4] if v['row'] is None else v['row']
    sp = v['speed'] * (1 + .06 * push) * r.uniform(.965, 1.03) / v['size']
    end = r.uniform(.6, 1.6) if text.endswith('?') else r.uniform(-1.4, -.1)
    a, _, _ = lazy('kokoro', Native).plain(phonemes(v, text, k), v['blend'], sp, row, semis=v['semis'] + 2.6 * push + r.normal(0, .3), rng=v['rng'] * r.uniform(.93, 1.1) * (1 + .15 * push), end=end,
                                           energy=v['energy'] + 1.2 * push, pause=int(r.integers(5, 9)) - int(2 * push))
    a = trim(a, SR)
    if v['soft']:
        a = tilt_eq(a, -2.5)
    elif push:
        a = tilt_eq(a, 2.5)
    return resize(a, v['size'])


def pocket(text, name, r):
    t, s = float(round(r.uniform(.55, .78), 2)), int(r.integers(1, 1 << 30))
    with _one:                                        # this engine is not meant for two threads at a time
        a = lazy('pocket', Pocket).say(text, ref(name), SR, steps=4, temperature=t, seed=s, max_frames=int(18 + len(text) * 1.35))
    return trim(a, SR) if len(a) > .3 * SR else None


def donor_file(text, name, n):
    return os.path.join(DONORS, hashlib.sha1(f'{VER}|{name}|{text}|{n}'.encode()).hexdigest()[:16])


def donors_of(text, name, n=2):
    """shouted readings of the line; they only lend rhythm and melody, so one or two decent ones are enough. They are stored: the engine that
    makes them works alone, and the stage that uses them listens to them first, so the two engines and the recogniser never sit in memory together"""
    f = donor_file(text, name, n)
    if not os.path.exists(f + '.json'):
        r, k = np.random.default_rng(seed_of('donor', name, text, VER)), 0
        os.makedirs(DONORS, exist_ok=True)
        for _ in range(n + 2):
            b = pocket(text, name, r)
            if b is not None:
                sf.write(f'{f}_{k}.wav', b, SR, subtype='PCM_16')
                k += 1
            if k >= (2 if QUICK else n):
                break
        json.dump(dict(n=k, text=text, name=name, heard=False), open(f + '.json', 'w'))
    D = json.load(open(f + '.json'))
    out = [sf.read(f'{f}_{i}.wav', dtype='float32')[0] for i in range(D['n'])]
    if D.get('heard', True) or 'asr' not in M._c:
        return out
    w = [heard(text, b, SR)[0] for b in out]
    best = sorted(range(len(out)), key=lambda i: (w[i], i))
    out = [out[i] for i in best if w[i] <= .5] or [out[i] for i in best[:1]]
    for i, b in enumerate(out):
        sf.write(f'{f}_{i}.wav', b, SR, subtype='PCM_16')
    json.dump(dict(n=len(out), text=text, name=name), open(f + '.json', 'w'))
    return out


def urgent(v, text, r, k, donors, target, tilt=.7, depth=.95):
    """a character voice performs rhythm, melody and loudness of a shouted take"""
    a, info, _, _ = lazy('kokoro', Native).follow(phonemes(v, text, k // 2), v['blend'], donors[k % len(donors)], speed=v['speed'] * 1.05, row=(None, 40, 70)[k // 2 % 3], target=target / v['size'] * r.uniform(.94, 1.06), depth=depth * r.uniform(.85, 1.0),
                                                  rate=.9, tilt=tilt)
    return resize(trim(a, SR), v['size']), info


def own_size(voice):
    """the breaths of one man always sound alike"""
    return .93 + .15 * (seed_of('breath', voice) % 1000) / 1000


# --------------------------------------------------------------- one line
def score(w, q, hotness=0.0, style=0.0):
    return -4 * w + .9 * min(0, q - 3.15) + style * hotness


def make(side, lid, n, text, voice, tries=6, old=None, verbose=True):
    """old = JSON of a weak earlier result: other random numbers, and the old take stays when none of the new ones beats it"""
    t0 = time.time()
    r = np.random.default_rng(seed_of(side, lid, n, text, VER, *['again'] * bool(old)))
    hot, hq = '!' in text, lid in COMMAND
    best, log, clean = None, [], 0

    def consider(dry, how, fx, style, shout=False):
        """fx: function that makes the final sound; style(emotion) -> bonus"""
        nonlocal best, clean
        z = fx()
        w, h = heard(text, z, 44100)
        if not w:                                     # one lucky guess of the recogniser is not enough: once more at the rate of the game, cut a little differently
            w, h = heard(text, resample_poly(z, 80, 147)[90:].astype('f4'), 24000)
        q = M.mos(dry, SR)['ovrl_mos'] if w <= .34 else 2.0
        e = M.emotion(dry, SR) if MOOD and style and w <= .34 else None
        hotness = e['ANGRY'] + e['FEARFUL'] + .6 * e['SURPRISED'] if e else 0.0
        s = score(w, q, hotness, style)
        log.append(dict(wer=round(w, 2), mos=round(q, 2), hot=round(hotness, 2), s=round(s, 2), heard=h))
        if best is None or s > best['s']:
            best = dict(s=s, wer=w, mos=q, hot=hotness, heard=h, dry=dry, fx=z, how=how)
        if w or q < (2.8 if shout else 2.85 if style else 2.95):      # effort costs a little cleanness; still far from audible faults
            return False
        if QUICK:
            return True
        clean += 1                                    # words right and clean; look a little longer for a livelier take, not for ever
        if not MOOD:                                  # pitch and effort are set anyway: one clean take is enough, two if it is only just clean
            return not style or q >= (2.95 if shout else 3.05) or clean >= 2
        return not style or hotness > (.5 if shout else .25) or clean >= 2

    if voice in SHOUTERS:
        S, good = SHOUTERS[voice], 0
        tries += 3 * bool(old)
        donors = donors_of(text, S['ref'], 3) if S['mode'] == 'over' else None
        for k in range(tries + (3 if donors is None else 0)):
            if donors is None:
                z = pocket(text, S['ref'], r)
                if z is None:
                    continue
                f = M.f0(z, SR)['med']
                if not S['f0'][0] * .85 < f < S['f0'][1] * 1.12:          # neither flat nor a scream
                    continue
            else:
                z, _ = urgent(CAST[S['base']], text, r, k, donors, S['hot'], **(dict(tilt=.3, depth=.95) if S.get('close') else dict(tilt=1.0, depth=1.0)))
            d = float(r.uniform(.12, .42))
            if S.get('close'):
                good += consider(z, 'close-' + S['mode'], lambda: field(z, SR, seed_of(side, lid, n), 0, S['close'], own_size(voice)), .2)
            else:
                good += consider(z, 'shout-' + S['mode'], lambda: field(z, SR, seed=seed_of(side, lid, n), dist=d), .8, True)
            if good:
                break
    else:
        v = CAST[voice]
        push = hot and not hq
        if old:                                       # perhaps it was only the breath between two sentences that sounded like a word
            dry = sf.read(os.path.join(WORK, side, f'{lid}_{n}.dry.wav'), dtype='float32')[0]
            if consider(dry, old['how'], lambda: radio(dry, SR, side, seed=seed_of(side, lid, n), bed=BEDS.get(lid), hq=hq, quiet=True), 0):
                tries = 0
        donors = donors_of(text, v['donor']) if push else None
        for k in range(tries):
            if push:
                dry, how = urgent(v, text, r, k, donors, v['hot'])
            else:
                dry, how = calm(v, text, r, k, 1.0 if hot else 0.0, MOODS.get(lid)), 'calm' + '+' * hot
            if consider(dry, how, lambda: radio(dry, SR, side, seed=seed_of(side, lid, n, k + 50 * bool(old)), bed=BEDS.get(lid), hq=hq, quiet=True), .4 if push else 0):
                break
    b = best
    d = os.path.join(WORK, side)
    os.makedirs(d, exist_ok=True)
    f = os.path.join(d, f'{lid}_{n}')
    if old and (b is None or b['s'] <= score(old['wer'], old['mos'], old['hot'], (.2 if SHOUTERS[voice].get('close') else .8) if voice in SHOUTERS else .4 if hot and not hq else 0) + .02):
        json.dump(old | dict(again=True), open(f + '.json', 'w'))
        print(f"{side:5s} {lid}_{n} {voice:4s} nothing better in {len(log)} takes {time.time()-t0:.0f}s | {text} | {old['heard'] if old['wer'] else old['mos']} | {b and b['heard']}", flush=True)
        return old
    if b is None:
        print('FAILED', side, lid, n, voice, text, flush=True)
        return None
    sf.write(f + '.wav', b['fx'], 44100, subtype='PCM_24')
    sf.write(f + '.dry.wav', b['dry'], SR, subtype='PCM_16')
    J = dict(ver=VER, side=side, id=lid, n=n, text=text, voice=voice, wer=round(b['wer'], 3), mos=round(b['mos'], 2), hot=round(b['hot'], 2), heard=b['heard'], how=str(b['how']), takes=len(log), dur=round(len(b['fx']) / 44100, 3), cfg=cfg_hash(voice), chain=CHAIN, again=bool(old))
    json.dump(J, open(f + '.json', 'w'))
    if verbose:
        print(f"{side:5s} {lid}_{n} {voice:4s} wer {b['wer']:.2f} mos {b['mos']:.2f} hot {b['hot']:.2f} takes {len(log)} {J['dur']:.2f}s {time.time()-t0:.0f}s | {text} | {b['heard'] if b['wer'] else ''}", flush=True)
    return J


def rechain(side, lid, n, text, voice, J, f):
    """radio or open-field processing once more on the stored voice, after a change in radiofx.py; the recogniser listens again"""
    dry = sf.read(f + '.dry.wav', dtype='float32')[0]
    r = np.random.default_rng(seed_of(side, lid, n, 'chain'))
    if voice in SHOUTERS and SHOUTERS[voice].get('close'):
        fx = [field(dry, SR, seed_of(side, lid, n), 0, SHOUTERS[voice]['close'], own_size(voice))]
    elif voice in SHOUTERS:
        fx = [field(dry, SR, seed=seed_of(side, lid, n), dist=float(r.uniform(.10, .36)))]
    else:                                             # the second seed is only used when the first one hides a word
        fx = (radio(dry, SR, side, seed=seed_of(side, lid, n, k), bed=BEDS.get(lid), hq=lid in COMMAND) for k in range(3))
    best = None
    for z in fx:
        w, h = heard(text, z, 44100)
        if best is None or w < best[0]:
            best = (w, h, z)
        if w == 0:
            break
    w, h, z = best
    sf.write(f + '.wav', z, 44100, subtype='PCM_24')
    J.update(wer=round(w, 3), heard=h, dur=round(len(z) / 44100, 3), chain=CHAIN)
    json.dump(J, open(f + '.json', 'w'))
    if w:
        print(f'{side:5s} {lid}_{n} {voice:4s} wer {w:.2f} | {text} | {h}', flush=True)
    return w


def cfg_hash(voice):
    S = SHOUTERS.get(voice)
    return hashlib.sha1(json.dumps([S, CAST[S['base']]] if S and 'base' in S else S or CAST[voice], sort_keys=True).encode()).hexdigest()[:8]


def jobs(side=None, only=None, voice=None):
    for s in ('west', 'rebel', 'east'):
        d = SCRIPT[s]
        if side and s not in side.split(','):
            continue
        for lid, L in d.items():
            if only and lid not in only and f'{s}:{lid}' not in only:
                continue
            for i, x in enumerate(L):
                if voice and x['voice'] not in voice:
                    continue
                yield s, lid, i + 1, x['say'] or x['text'], x['voice']


def stage(j):
    """lines that need the same models: 0 calm, 1 a character voice that performs a shouted reading, 2 shouts straight from the shouting engine"""
    _, lid, _, text, voice = j
    if voice in SHOUTERS:
        return 1 if SHOUTERS[voice]['mode'] == 'over' else 2
    return 1 if '!' in text and lid not in COMMAND else 0


def donor_of(j):
    _, _, _, text, voice = j
    S = SHOUTERS.get(voice)
    return (text, S['ref'], 3) if S else (text, CAST[voice]['donor'], 2)


def skipped():
    return json.load(open(SKIP)) if os.path.exists(SKIP) else []


def rss():
    return int(open('/proc/self/statm').read().split()[1]) * os.sysconf('SC_PAGE_SIZE') / 1e6


def run(J, threads, limit, st):
    """works through lines of one stage with a few threads that share one set of models. Leaves with False when the process has grown
    beyond the limit: finished lines are stored, so the caller just starts it again."""
    global pocket, field, radio
    if not COST:
        pocket, field, radio, M.asr, M.mos = clocked('pocket', pocket), clocked('field', field), clocked('radio', radio), alone(clocked('asr', M.asr)), alone(clocked('mos', M.mos))
    q = np.random.default_rng(0).standard_normal(24000).astype('f4') * .01
    if st in ('donors', 2):                           # everything is loaded once, before the threads start
        lazy('pocket', Pocket)
    if st != 'donors':
        M.asr(q, SR), M.mos(q, SR)
        if st != 0 and MOOD:
            M.emotion(q, SR)
        if st != 2:
            lazy('kokoro', Native), lazy('g2p', G2P)
    J, lock, full = list(J)[::-1], threading.Lock(), threading.Event()
    libc = ctypes.CDLL('libc.so.6')

    def work():
        while not full.is_set():
            with lock:
                if not J:
                    return
                j, tries, old = J.pop()
            try:
                donors_of(*donor_of(j)) if st == 'donors' else make(*j, tries, old)
            except Exception as e:                    # no reference voice yet, no reading at all, a word without pronunciation: the other lines go on
                print('SKIPPED', *j, repr(e), flush=True)
                with lock:
                    json.dump(skipped() + [list(j[:4])], open(SKIP, 'w'))
            libc.malloc_trim(0)
            if rss() > limit:
                full.set()
    T = [threading.Thread(target=work) for _ in range(threads)]
    [t.start() for t in T], [t.join() for t in T]
    print(f'stage {st}: {len(J)} lines left, {rss():.0f} MB,', ', '.join(f'{k} {c[0]}x {c[1] / c[0]:.1f} s' for k, c in COST.items()), flush=True)
    return not J


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--side', help='west,rebel,east')
    ap.add_argument('--only', help='ids or side:id; parts separated by a slash are worked off one after the other')
    ap.add_argument('--voice')
    ap.add_argument('--threads', type=int, default=1)
    ap.add_argument('--chunk', type=int, default=10 ** 6, help='so many lines at a time, then the next models')
    ap.add_argument('--limit', type=float, default=2200, help='memory in MB; above it the script stops with code 75 and can be started again')
    ap.add_argument('--calm', action='store_true', help='only the lines that are spoken calmly (selection, movement, headquarters)')
    ap.add_argument('--quick', action='store_true', help='the first good take wins')
    ap.add_argument('--spread', action='store_true', help='first one line of every key, then the second ones ...: even coverage when time runs out')
    ap.add_argument('--mood', action='store_true', help='choose shouted takes by vocal effort too; needs 300 MB more')
    ap.add_argument('--redo', action='store_true')
    ap.add_argument('--rechain', action='store_true', help='only the processing, on the voices that are already there')
    ap.add_argument('--retry', action='store_true', help='redo weak lines (words missed, or poor quality) with more takes')
    a = ap.parse_args()
    MOOD, QUICK = a.mood, a.quick
    J = []
    parts = [p.split(',') for p in a.only.split('/')] if a.only else []
    for s, lid, n, text, voice in jobs(a.side, sum(parts, []), a.voice and a.voice.split(',')):
        if [s, lid, n, text] in skipped() and not a.redo:
            print('cannot be made:', s, lid, n, text)
            continue
        f = os.path.join(WORK, s, f'{lid}_{n}.json')
        o = json.load(open(f)) if os.path.exists(f) else None
        if a.rechain:
            if o and o['text'] == text and o.get('chain') != CHAIN:
                rechain(s, lid, n, text, voice, o, f[:-5])
            continue
        tries = 6
        if o and not a.redo:
            same = o['text'] == text and o['voice'] == voice and o['ver'] == VER and o['cfg'] == cfg_hash(voice)
            if same and not (a.retry and (o['wer'] > 0 or o['mos'] < 2.75) and not o.get('again')):
                continue
            tries = 8 if same else 6
        J.append(((s, lid, n, text, voice), tries, o if o and not a.redo and same else None))
    if a.rechain:
        print('done')
        sys.exit()
    if a.calm:
        J = [q for q in J if stage(q[0]) == 0]
    first = {k: i for i, g in enumerate(('infantry', 'command', 'vehicles', 'support', 'alerts', 'field')) for k in GROUPS[g].split()}
    part = lambda s, k: next((i for i, p in enumerate(parts) if k in p or f'{s}:{k}' in p), 0)
    J.sort(key=lambda q: (part(*q[0][:2]), q[0][2] * a.spread, first[q[0][1]]))              # what a player hears most comes first
    if J:                                             # one stage per process: only its models are in memory; 75 = start again for the rest
        J = J[:a.chunk]
        need = [q for q in J if stage(q[0]) == 1 and not os.path.exists(donor_file(*donor_of(q[0])) + '.json')]
        if need:
            run(need, 1, a.limit, 'donors')
            sys.exit(75)
        st = min(stage(q[0]) for q in J)
        Q = [q for q in J if stage(q[0]) == st]
        if not run(Q, 1 if st == 2 else a.threads, a.limit, st) or len(Q) < len(J) or len(J) == a.chunk:
            sys.exit(75)
    print('done', flush=True)
