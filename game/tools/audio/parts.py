"""Building blocks shared by heavy guns, explosions, destruction and foley. Everything starts from a recording: big blasts are real shots played slower (192 kHz originals, so the treble survives),
their low end comes from the same shots played about eight times slower, their roar from the crack thrown back by recorded ground and tree lines, their debris from hundreds of recorded stones, planks, sheets and shards placed across the picture."""
from gun import *
LAV = 'gh_freesfx/repo/sounds/lavender-cc0-sounds/'; BF = LAV + '75-cc0-breaking-falling-hit-sfx/bfh1_'; WM = LAV + '100-CC0-wood-metal-SFX/'; S1 = LAV + '100-CC0-SFX/'; S2 = LAV + '100-cc0-sfx-2/sfx100v2_'; BANG = LAV + '25-CC0-bang-sfx/'
KI = LAV + 'kenney_impactsounds/Audio/'; KR = LAV + 'kenney_rpgaudio/Audio/'; TB = LAV + 'bb - Toolbox Rummaging (Sept 2021)/'; SM = LAV + 'bb - Smol Mechanisms (May 2021)/'; OW = LAV + 'Micro Pack - Organic Wooshes/'
CD = 'gh_cdda/repo/sound/CC-Sounds/'; PM = CD + 'plmove/'; OC = 'gh_facebookincubator_Meta-open-sound/repo/corpora/oculus-audio-pack/ogg/'; FW = 'gh_zees-games_fc-weapons/repo/addons/fc_weapons/assets/'; FS = FW + 'sounds/'; FG = FW + 'grenade_sounds/'
NP = 'deb_netpanzer-data/usr/share/games/netpanzer/sound/'; SC = 'deb_scorched3d-data/usr/share/games/scorched3d/data/globalmods/none/data/wav/'; BT = 'deb_btanks-data/usr/share/games/btanks/data/sounds/'; SA = 'deb_searchandrescue-data/usr/share/games/searchandrescue/sounds/'
WZ = 'unz_warzone2100-data/base_wz/audio/sfx/'; MG = 'gh_FGMEMBERS_MiG-21bis/repo/Sounds/Samples/'; CO_ = 'deb_colobot-common-sounds/usr/share/games/colobot/sounds/'; ROR = 'gh_RigsOfRods_rigs-of-rods/repo/resources/sounds/'; T3 = 'gh_GarageGames_Torque3D/repo/Templates/Full/game/art/sound/'
UN = 'gh_yairm210_Unciv/repo/android/assets/sounds/'; OT = 'unz_openttd-opensfx/'; CL = 'gh_ItsnotEdreal_cl1201-sounds/repo/'; FPV = 'gh_saarmets_fpv-drone-audio-classification-dataset/repo/'
_k = {}
def cut(path, t0=0.0, t1=None, speed=1.0, hpf=25, thr=.3, ch='mix', L=None, dn=0.0, pre=.002):
    """a recording from just before its onset, high-passed and normalised; mono (ch 'mix', 0, 1) or stereo ('st'); dn > 0 removes steady background; cached"""
    key = (path, t0, t1, round(speed, 4), hpf, thr, str(ch), dn); use(path)
    if key not in _k:
        x = hp(take(path, t0, t1, ch, speed), hpf); x = denoise(x, dn) if dn else x; x = calm(x, 14 if 'Metal' in path or 'Bell' in path else 7, 300, 17000, 4096, 4) if 'kenney_impactsounds' in path else x; i = onset(x, thr) if thr else 0; _k[key] = norm(x[max(0, i - sec(pre)):])      # (some of the Kenney hits carry thin steady tones)
        if len(_k) > 260: _k.pop(next(iter(_k)))
    x = _k[key]; return x if L is None else fade(x[:sec(L)], .0003, min(.3, L / 3))
def nat(f, sp=1.0, hpf=55, dn=1.3, a=0, b=None, thr=.06, fo=.12, pre=.006):
    """one recording as it is: room noise out, starts just before the sound, keeps its own decay"""
    x = hp(take(f, a, b, 'mix', sp), hpf, 2); x = denoise(np.pad(x, (sec(.03), sec(.08))), dn, .08) if dn else x; e = env(x, .001, .02); i = int(np.argmax(e > e.max() * thr)); return fade(norm(x[max(0, i - sec(pre)):]), .002, fo)
def rel(x, L=-16): return x * lin(L - lufs(x, 'm'))
def two(a, b, s=.8): return lr(a, b, s)
def add(y, x, g=0.0, t=0.0):
    """x into y (stereo) at t seconds with g dB"""
    i = sec(t); x = st(x); n = min(len(x), len(y) - i)
    if n > 0: y[i:i + n] += x[:n] * lin(g)
    return y
def pick(r, files): return files[int(r.integers(len(files)))]
def nums(p, a, b, w=1, e='.ogg'): return [f'{p}{i:0{w}d}{e}' for i in range(a, b + 1)]
ROCK = nums(BF + 'rock_falling_0', 1, 9); FALL = nums(BF + 'falling_0', 1, 7); ROCKB = nums(BF + 'rock_breaking_0', 1, 3) + [BF + 'rock_hit_01.ogg'] + nums(S2 + 'stones_0', 1, 3)
GLASSF = nums(BF + 'glass_falling_0', 1, 4) + nums(S2 + 'glass_0', 1, 6); GBR = nums(BF + 'glass_breaking_0', 1, 6); METALF = nums(BF + 'metal_falling_0', 1, 5) + [WM + 'metal_falling_01.ogg', WM + 'metal_falling_02.ogg']; SHEET = nums(WM + 'metal_sheet_0', 1, 6) + nums(BF + 'metal_hit_0', 1, 6)
WOODF = nums(BF + 'wood_falling_0', 1, 2) + nums(WM + 'wood_falling_0', 1, 6); WCR = nums(WM + 'wood_cracking_0', 1, 4); WBR = nums(BF + 'wood_breaking_0', 1, 4) + nums(WM + 'wood_breaking_0', 1, 2); PLK = nums(KI + 'impactPlank_medium_00', 0, 4) + nums(KI + 'impactWood_heavy_00', 0, 4)
MINING = nums(KI + 'impactMining_00', 0, 4); GRAV = nums(PM + 'walk_t_gravel_', 1, 10); DIRTS = nums(PM + 'walk_dirt_', 1, 6)
def grains(files, r, dur, pts, sp=(.7, 1.3), hpf=250, amp=8.0, L=.9, wide=.9, k=.4):
    """scatter recordings over time and across the stereo picture; pts = density curve [(t, pieces per second), ...]; amp = mean spread of the levels in dB; the level follows density ** k"""
    n = sec(dur); o = np.zeros((n + SR, 2)); T = [p[0] for p in pts]; R = [p[1] for p in pts]; mx = max(R); t = T[0]
    while t < dur:
        t += r.exponential(1 / mx); d = np.interp(t, T, R) / mx
        if t >= dur or r.random() > d: continue
        s = cut(pick(r, files), speed=round(float(r.uniform(*sp)), 2), hpf=hpf)[:sec(L)]; s = fade(s, .0003, min(.12, len(s) / SR / 2)); add(o, pan(s, r.uniform(-wide, wide)), -r.exponential(amp) + 20 * k * np.log10(max(d, 1e-3)), t)
    return norm(o[:n])
GRIT = (((0, 0), (.004, -5), (.012, -16), (.03, -34), (.05, -60)))
def grit(r, dur, pts, files=None, sp=(.9, 2.2), f=500, L=.05, wide=1.0):
    """dirt, sand and small stones pattering down: the first milliseconds of hundreds of recorded stone, gravel and soil hits"""
    files = files or ROCK + GRAV + DIRTS + ROCKB; n = sec(dur); o = np.zeros((n + SR, 2)); T = [p[0] for p in pts]; R = [p[1] for p in pts]; mx = max(R); t = T[0]
    while t < dur:
        t += r.exponential(1 / mx); d = np.interp(t, T, R) / mx
        if t >= dur or r.random() > d: continue
        s = cut(pick(r, files), speed=round(float(r.uniform(*sp)), 1), hpf=f)[:sec(L)]; add(o, pan(fade(s, .0002, .02), r.uniform(-wide, wide)), -r.exponential(7) + 8 * np.log10(max(d, 1e-3)), t)
    return norm(o[:n])
def low(q, sp, L, f=115, pts=None):
    """the low end of a blast: a recorded shot played slowly, only its bass, in the middle"""
    x = mid(shot(*q, sp, L, hpf=18)); x = lp(lp(x, f, 2), f * 1.6, 2); return norm(shape(x, pts, .9, .03, 30, -70, .02) if pts else x)
DEX = [(0, 0), (.05, -.3), (.12, -2), (.25, -5.5), (.5, -10.5), (1.0, -17), (1.8, -24), (3, -32), (4.5, -42), (7, -56)]   # decay ceiling of a big explosion
def decay(x, k=1.0, lo=1.3, hi=.55, fl=240, fh=2600, pts=DEX, rel=.05, w=.02):
    """decay ceiling in three bands: the bass rolls on longest, the fiery top end dies first; k stretches the time axis"""
    a = lp0(x, fl, 1); c = hp0(x, fh, 1); b = x - a - c; f = lambda y, m: tame(y, [(t * m, g) for t, g in pts], rel, w); return f(a, k * lo) + f(b, k) + f(c, k * hi)
def ramp(x, pts):
    """level curve [(t, dB)]"""
    return x * col(curve(len(x), pts), x)
def big(D, near, prof, k=1.0, far=(), subs=(), bodies=(), ir=0, body=-9, bdur=None, irsp=.5, am=.7, squash=16, drive=8, dec=DEX, extra=(), lo=1.35, hi=.6, crack=.022, post=5, sh=.7, open=(.006, .06), dpre=True):
    """one big blast. near/far: [(P-reference, speed, dB, start)]; subs the same (bass only); bodies: [(stereo or mono signal, dB LUFS-relative, start)]; ir: recorded place(s) that throw the crack back, body: level of that roar (dB re. peak, 20-120 ms after the blast);
    prof: octave balance; dec/k: decay; extra: [(signal, dB re. peak, start)] added after the first compression (debris, metal)"""
    n = sec(D); y = np.zeros((n + SR, 2)); m0 = None
    for i, (q, sp, g, t) in enumerate(near):
        x = shot(*q, sp, min(D, 1.6 / sp ** .5)); m = best_ch(x); m0 = m if m0 is None else m0; add(y, centre(x, m if i == 0 else None, open[0] / sp ** .5, open[1] / sp ** .5), g, t)
    y = sat(norm(y), squash); y = norm(y)
    if body is not None:
        c = sat(fade(norm(m0[:sec(crack / near[0][1] ** .7)]), .0003, .01), 10); bd = bdur or min(D * .8, 3.0); irs = ir if isinstance(ir, (list, tuple)) else [ir]; pts = [(t * k * .8, g) for t, g in DEX if t * k * .8 < bd] + [(bd, -58)]; w = 0
        for j, q in enumerate(irs): w = w + scatter(c, land(*q, dur=bd / 1.0, pts=tuple(pts), sp=irsp), D + 1.0)
        w = match(w, prof, 1.0); add(y, w, body - db(rms(w, .02, .12)), .001)
    for x, g, t in bodies: add(y, rel(x, -15 + g) * lin(-1), 0, t)
    for q, sp, g, t in far: x = shot(*q, sp, D); x = setcorr(x, .1, .5); add(y, norm(centre(x, None, .004, .05)), g, t)
    for q, sp, g, t in subs: add(y, low(q, sp, D), g, t)
    y = y[:n]; y = shape(y, [(t * k, g) for t, g in dec], sh, .035, 24, -70, .012) if sh else y; y = match(norm(y), prof, am, 14, -16); y = sat(norm(y), drive); y = decay(norm(y), k, lo, hi, pts=dec); y = norm(y)
    if extra:
        for x, g, t in extra: add(y, x, g, t)
        y = comp(norm(y), -12, 2, .004, .15)
    return sat(norm(y), post) if post else norm(y)
def tagscore(y, good, bad=None):
    import ear
    bad = BADX if bad is None else bad; s = dict(ear.tag(norm(mid(y)).astype('float32'), SR, quick=len(y) > 1.6 * SR)); return sum(s.get(g, 0) * w for g, w in good.items()) - sum(s.get(g, 0) * w for g, w in bad.items())
BADX = {'Music': 1, 'Drum': .8, 'Drum machine': .8, 'Synthesizer': .8, 'Musical instrument': .6, 'Speech': .8, 'Fart': 1, 'Heart sounds, heartbeat': .5, 'Heart murmur': .5, 'Sine wave': 1, 'Beep, bleep': 1}
def best_of(make, good, K, seed, bad=None):
    """make(r) K times with different choices, keep the one that the audio tagger recognises best (without the tagger: the first); OPENFILADE_DRAWS limits K"""
    b = None; K = min(K, int(os.environ.get('OPENFILADE_DRAWS', K)))
    for k in range(K):
        USED.clear(); y = make(rng(seed * 97 + k))
        try: q = tagscore(y, good, bad)
        except ImportError: return y
        if b is None or q > b[0]: b = (q, y, set(USED))
    USED.clear(); USED.update(b[2]); return b[1]
def go(id, n, make, kind, good, K=4, seed=1, bad=None, **kw):
    """build the takes 1..n of a sound with best_of; make(r, v) -> signal"""
    for v in range(1, n + 1):
        if want(id) and (KS is None or v in KS) and not done(id, v): put(id, v, best_of(lambda r: make(r, v), good, K, seed * 100 + v, bad), kind, **kw)
EXPL = {'Explosion': 1, 'Artillery fire': .9, 'Boom': .8, 'Burst, pop': .3, 'Eruption': .4, 'Gunshot, gunfire': .2}; GUNS = {'Gunshot, gunfire': 1, 'Artillery fire': 1, 'Explosion': .7, 'Machine gun': .6, 'Boom': .7}
# ---------- moving sources ----------
def propagate(s, rfun, c=343.0, ref=10.0, absorb=3.0, ground=None, gmix=.6, power=1.0):
    """sound of a moving source (mono recording): s(t) emitted at distance rfun(t) metres -> Doppler, 1/r level, air absorption by band, optional ground reflection. Returns (arrival time of the first sample, signal)"""
    n = len(s); t = np.arange(n) / SR; E = [0, 500, 1000, 2000, 4000, 8000]; al = [1, 4, 8, 20, 65, 200]          # dB per km
    def arrive(r_):
        ta = t + r_ / c; tt = np.arange(ta[0], ta[-1], 1 / SR); te = np.interp(tt, ta, t); rr = np.interp(te, t, r_); o = np.zeros(len(tt)); rest = s; p = te * SR; i = np.clip(p.astype(int), 1, n - 3); f = p - i
        for k in range(6):
            b = rest if k == 5 else lp0(rest, E[k + 1], 1); rest = rest - b if k < 5 else rest; y0, y1, y2, y3 = b[i - 1], b[i], b[i + 1], b[i + 2]; a1 = .5 * (y2 - y0); a2 = y0 - 2.5 * y1 + 2 * y2 - .5 * y3; a3 = .5 * (y3 - y0) + 1.5 * (y1 - y2)
            o += (((a3 * f + a2) * f + a1) * f + y1) * lin(-absorb * al[k] * rr / 1000) * (ref / np.maximum(rr, 1)) ** power
        return ta[0], o
    t0, y = arrive(rfun(t))
    if ground is not None:
        t1, z = arrive(ground(t)); d = int(round((t1 - t0) * SR)); m = min(len(y), len(z) + d); i0 = max(0, d); y[i0:m] += gmix * z[max(0, -d):][:m - i0]
    return t0, y
def flyby(s, pos, base=.6, toe=55, **kw):
    """a moving recording heard by a spaced pair of directional microphones: pos(t) -> (x, y, z) metres (y = ahead). Real level, time and tone differences between left and right"""
    out = []
    for side in (-1, 1):
        mx = side * base / 2; R = lambda t: np.sqrt((pos(t)[0] - mx) ** 2 + pos(t)[1] ** 2 + pos(t)[2] ** 2); t0, y = propagate(s if s.ndim == 1 else s[:, (side + 1) // 2], R, **kw); te = np.arange(len(y)) / SR; x_, y_, z_ = pos(te); az = np.arctan2(x_, np.abs(y_) + 1e-6); g = .5 + .5 * np.cos(az - side * np.deg2rad(toe)); out.append((t0, y * (.25 + .75 * g)))
    t0 = min(o[0] for o in out); n = max(len(o[1]) + int(round((o[0] - t0) * SR)) for o in out); Y = np.zeros((n, 2))
    for c, (a, y) in enumerate(out): i = int(round((a - t0) * SR)); Y[i:i + len(y), c] = y
    return Y
