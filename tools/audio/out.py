"""Source access with automatic credit tracking, mastering of single takes (put) and packing of all takes of a sound into one stereo MP3 (pack)."""
import os, sys, json, subprocess, re, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from dsp import *
import dsp
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.environ.get('OPENFILADE_ROOT', os.path.abspath(HERE + '/../..'))
SFX = os.environ.get('OPENFILADE_SFX_OUT', ROOT + '/assets/audio/sfx')
CACHE = os.environ.get('OPENFILADE_AUDIO_CACHE', os.path.expanduser('~/.cache/openfilade-audio'))
SRC = CACHE + '/audio_src/'; WORK = CACHE + '/audio_work/'; REC = WORK + 'rec48/'; TAKE = WORK + 'take48/'
for d in (SFX, REC, TAKE): os.makedirs(d, exist_ok=True)
ONLY = re.compile(sys.argv[1]) if len(sys.argv) > 1 else None   # build_x.py '<id regex>' builds a subset
KS = None if len(sys.argv) < 3 else {int(k) for k in sys.argv[2].split(',')}   # ... and only these takes
USED = set()
def done(id, v):
    """OPENFILADE_RESUME=<seconds since 1970>: takes finished after that moment are kept, an interrupted build goes on where it stopped"""
    t = os.environ.get('OPENFILADE_RESUME'); f = f'{REC}{id}_{v}.json'; return bool(t) and os.path.exists(f) and os.path.getmtime(f) > float(t)
def want(i): return ONLY is None or bool(ONLY.search(i))
def use(*paths): USED.update(paths)
def real(path):
    """path of a source file relative to audio_src -> file that libsndfile reads (MP3 sources are decoded once)"""
    p = SRC + path
    if path.lower().endswith(('.mp3', '.m4a')):
        w = WORK + 'dec/' + re.sub(r'[^A-Za-z0-9]+', '_', path) + '.wav'
        if not os.path.exists(w): os.makedirs(WORK + 'dec', exist_ok=True); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p, '-c:a', 'pcm_f32le', w], check=True)
        p = w
    return p
def take(path, t0=0.0, t1=None, ch='st', speed=1.0):
    """load a source file and remember it for the credits of the next put()"""
    USED.add(path); return dsp.load(real(path), t0, t1, ch, speed)

def encode(x, f, br=160):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-compression_level', '0', '-b:a', f'{br}k', '-write_id3v1', '0', '-id3v2_version', '0', '-write_xing', '1', f], input=st(x).astype('<f4').tobytes(), capture_output=True)
    if r.returncode: raise RuntimeError(r.stderr.decode()[-300:])
def decode(f):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True); return np.frombuffer(r.stdout, '<f4').astype(float).reshape(-1, 2)
def tags(y):
    try: import ear; return [[a, b] for a, b in ear.tag(np.asarray(y, 'float32'), SR) if b > .015][:10]
    except ImportError: return []

SINKS = re.compile('collapse|wall_|glass|wood_b|tree|debris')   # debris that comes to rest: each band sinks smoothly to its end (voices, vehicles and aircraft do not)
def roll_off(x, soft, d=-44):
    """the last seconds of a long echo sink away smoothly (straight line in dB) instead of being switched off by a short fade"""
    n = min(len(x), sec(soft)); g = np.ones(len(x)); g[-n:] = lin(d * (np.arange(1, n + 1) / n) ** 1.4); return x * g[:, None]
def put(id, k, x, kind, loud=None, peak=-1.6, br=160, fin=.0003, fout=.04, method='recorded', maxlim=8.0, stereo=(.25, .65), hp_hz=22, loop=None, note=None, tag=True, lead=-32, soft=None, whistle=None, air=True, mono=110):
    """master one take: steady whistles out (whistle: how far a line may stand out of the decaying sound, dB; 0 = leave them), rumble filter, start exactly at the sound, faded end, bass (below mono Hz) in the middle, honest stereo tail, loudness, true-peak limiter; stored as float until pack()"""
    src = sorted(USED); USED.clear(); x = st(np.asarray(x, float)); lm = 'auto' if loop else 'm'
    if not loop:
        if hp_hz: x = hp(np.concatenate([x, np.zeros((64, 2))]), hp_hz)
        x = trim_start(x, lead); whistle = (10 if kind in ('shot', 'impact', 'explosion') else 0) if whistle is None else whistle; x = still(x, whistle) if whistle else x; x = bassmono(x, mono)
        if stereo: x = foldsafe(openup(setcorr(foldsafe(x, f=mono + 30), *stereo, f=mono + 30), max(.72, stereo[1]), f=mono + 30), f=mono + 30); x = sidebands(x)
        d = len(x) / SR; soft = (min(2.6, .42 * d) if d >= 1.8 and kind in ('explosion', 'shot') else 0) if soft is None else soft; x = settle(x) if d >= 1.8 and air and (kind in ('explosion', 'shot', 'impact') or SINKS.match(id)) else x; x = roll_off(x, soft) if soft else x; x = fade(x, fin, fout)
    x = norm(x)
    if loud is not None:
        g = loud - lufs(x, lm); need = db(truepeak(x)) + g - peak
        if need > maxlim: g -= need - maxlim          # never squash more than maxlim dB
        x = x * lin(g)
    else: x = norm(x, peak)
    if loop: q = 4096; y = limit(np.concatenate([x[-q:], x, x[:q]]), peak)[q:-q]
    else: y = limit(x, peak)
    np.save(f'{TAKE}{id}_{k}.npy', y.astype('float32'))
    r = dict(id=id, k=k, kind=kind, dur=round(len(y) / SR, 4), lufs=round(lufs(y, lm), 1), peak=round(float(db(truepeak(y))), 1), corr=round(corr(y), 2), src=src, method=method, br=br, soft=soft or 0, whistle=whistle or 0, fold=1, settle=1, stereo=list(stereo or ()), tags=tags(y) if tag else [])
    if loop: r['loop'] = [round(loop[0] / SR, 5), round(loop[1] / SR, 5)]
    if note: r['note'] = note
    json.dump(r, open(f'{REC}{id}_{k}.json', 'w')); show = [f'{a[:20]}:{b:.2f}' for a, b in r['tags'] if a not in ('Sound effect',)][:5]
    print(f"{id + '_' + str(k):18s} {r['dur']:5.2f}s L{r['lufs']:6.1f} pk{r['peak']:5.1f} c{r['corr']:5.2f} | {' '.join('%3.0f' % v for v in octaves(y))} | {', '.join(show)}", flush=True); return y

GAP = .30
def pack(id):
    """all takes of a sound -> one MP3 with 0.3 s of silence between the takes; returns the index entry"""
    R = sorted((json.load(open(f)) for f in glob.glob(f'{REC}{id}_*.json') if re.fullmatch(re.escape(id) + r'_\d+', os.path.basename(f)[:-5])), key=lambda r: r['k'])
    if not R: return None
    f = f'{SFX}/{id}.mp3'; X = []; T = []; at = 0
    for r in R:
        y = np.load(f"{TAKE}{id}_{r['k']}.npy").astype(float)
        if X: X.append(np.zeros((sec(GAP), 2))); at += sec(GAP)
        T.append([round(at / SR, 4), round(len(y) / SR, 4)]); X.append(y); at += len(y)
    x = np.concatenate(X); g = 0.0
    for _ in range(4):
        encode(x * lin(g), f, R[0]['br']); y = decode(f); tp = float(db(truepeak(y)))
        if tp <= -1.02: break
        g -= tp + 1.12
    e = dict(file=f'sfx/{id}.mp3', kind=R[0]['kind'], takes=T)
    if 'loop' in R[0]: e.update(loop=True, loopStart=R[0]['loop'][0], loopEnd=R[0]['loop'][1])
    m = dict(id=id, file=id + '.mp3', kind=R[0]['kind'], loop='loop' in R[0], dur=round(len(x) / SR, 3), takes=len(T), lufs=round(float(np.mean([r['lufs'] for r in R])) + g, 1), peak=round(tp, 1), bytes=os.path.getsize(f), src=sorted({s for r in R for s in r['src']}), method='mixed' if any(r['method'] == 'mixed' for r in R) else 'recorded', tags=[r['tags'][:5] for r in R], corr=[r['corr'] for r in R]); return e, m
