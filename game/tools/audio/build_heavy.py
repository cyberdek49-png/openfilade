"""Heavy weapons: automatic cannon, tank guns, artillery, rockets and missiles, smoke and flares. Guns are recorded rifle and shotgun blasts played slower, layered with recorded cannon and explosion bodies; rockets are recorded launches, jets, gas and fire."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *
from build_smallarms import P, S, LAND, HMG
Q = lambda s, sp, g=0, t=0: [(P(a), sp * (1 + .013 * i), g - 2.5 * i, t + .0012 * i / sp) for i, a in enumerate(s.split())]
BB = 'gh_FGMEMBERS_R44/repo/Sounds/BaBoOn-R44-Explosion.wav'; EX = SC + 'explosions/'; WK = LAV + 'warfork-cc0/sounds/weapons/'
BOD = dict(bb=BB, h5=NP + 'hit_05.wav', h6=NP + 'hit_06.wav', e1=NP + 'expl_1.wav', e5=NP + 'expl_5.wav', md=EX + 'medium.wav', lg=EX + 'large.wav', xl=EX + 'xlarge.wav', tk=EX + 'tank.wav', mig=MG + 'bombExplo.wav', nk=UN + 'nuke.mp3', b1=BT + 'building-explosion1.ogg', b2=BT + 'building-explosion2.ogg', b3=BT + 'building-explosion3.ogg', ve=BT + 'vehicle-explosion.ogg', v2=BT + 'vehicle-explosion2.ogg',
           ca=BT + 'cannon1.ogg', cr=SA + 'crash_ground.wav', sp=SA + 'splash_aircraft.wav', g1=WK + 'gren_strong_explosion1.ogg', g2=WK + 'gren_strong_explosion2.ogg', cg=FS + 'carl_gustaf/far_0.ogg', c1=FS + 'carl_gustaf/far_1.ogg', fb=FG + 'frag_blast_0.ogg', ho=NP + 'ho-fire.wav', ht=NP + 'ht-fire.wav', bl=WZ + 'explons/bldfall.ogg', sm=WZ + 'explons/smlexpl.ogg', mp=WZ + 'explons/mpodexpl.ogg', c2=BANG + 'cannon_02.ogg')
TEND = dict(mig=5.0)                                            # (that recording holds a second bang)
def bod(a, sa, b, sb, L, s=.7, t0=0.0, t1=None):
    """two different recorded blasts, one more to the left, one more to the right"""
    f = lambda k, v, c: fade(cut(BOD.get(k, k), t1=TEND.get(k), speed=v, hpf=26, ch=c)[:sec(L)], .001, L * .4); return two(f(a, sa, 0), f(b, sb, 1), s)
SUS = [(0, 0), (.15, -1), (.5, -5), (1, -9), (2, -15), (3, -22), (4.5, -34), (7, -50)]
def subs(L, *items, k=1.0): return [(low(P(q), sp, L, f, [(t * k, g) for t, g in SUS]), gain, t0) for q, sp, f, gain, t0 in items]
def clank(r, files, sp=(.6, .9), hpf=150, L=.5): return pan(fade(cut(pick(r, files), speed=round(float(r.uniform(*sp)), 2), hpf=hpf)[:sec(L)], .0005, .15), r.uniform(-.3, .3))
BREECH = [OC + f for f in ()]
AC25 = (-15, -7, -5, -6, -8, -10, -11, -13, -15); AC35 = (-11, -5, -5, -7, -9, -11, -13, -15, -18); TK = (-8, -4, -6, -8, -11, -13, -15, -18, -21); HW = (-5, -4, -6, -9, -12, -14, -17, -20, -24); MO_ = (-14, -5, -4, -7, -10, -13, -16, -19, -22)
CAN = [(0, 0), (.02, -1), (.05, -3), (.1, -7.5), (.18, -13), (.3, -19), (.5, -26), (.8, -36), (1.2, -52)]
def cannon(near, far, sub, ir, sp, prof, D, k=1.0, body=-10, drive=9, squash=17, bodies=(), **kw):
    return big(D, Q(near, sp), prof, k, far=[(P(far), min(.75, sp * 1.25), -9, .006)], subs=[], bodies=bodies, ir=[P(a) for a in ir.split()], body=body, irsp=min(.9, sp * 1.5), extra=(), squash=squash, drive=drive, dec=CAN, lo=1.25, hi=.8, crack=.012, **kw) if not sub else big(D, Q(near, sp), prof, k, far=[(P(far), min(.75, sp * 1.25), -9, .006)], subs=[(P(sub), sp * .42, -3, 0)], bodies=bodies, ir=[P(a) for a in ir.split()], body=body, irsp=min(.9, sp * 1.5), squash=squash, drive=drive, dec=CAN, lo=1.25, hi=.8, crack=.012, **kw)
N6 = ['TIK:27.0 B17:19.0', 'MOS:21.0 ARI:22.0', 'B17:20.1 TIK:26.1', 'ARI:21.0 MOS:23.0', 'TIK:27.1 MOS:24.1', 'B17:23.0 ARI:24.0']; F6 = ['MOS:25.0', 'B17:21.0', 'TIK:25.0', 'MOS:25.1', 'SKS:16.1', 'B17:21.1', 'AK:23.0', 'ARI:17.0']; S6 = ['M12:19.0', 'M12:20.0', 'M12:22.0', 'M12:19.1', 'M12:21.0', 'M12:22.1']
I6 = ['AK:31.0 TIK:22.0', 'MOS:24.0 SKS:17.3', 'B17:15.0 ARI:16.0', 'SKS:19.0 MOS:25.0', 'COLT:33.0 AK:31.1', 'SAV:16.0 B17:15.0']; B6 = ['TIK:25.0 MOS:26.0', 'B17:22.0 TIK:23.1', 'MOS:24.0 B17:21.1', 'ARI:17.0 TIK:24.0', 'MOS:22.0 AK:18.0', 'TIK:25.1 B17:22.1']      # the last list: shots with the most treble far beyond hearing, for slow playback
def row(y, rpm, n=4):
    """the same take fired as a burst, only for the ear"""
    return mix(*[(y, -.4 * (i % 3), i * 60 / rpm) for i in range(n)])
BOLT = [FS + f'm107a1/cue_bolt_{q}_{i}.ogg' for q in ('down', 'fwd') for i in range(3)]; STEEL = [BF + 'metal_hit_02.ogg', BF + 'metal_falling_02.ogg', WM + 'metal_hit_03.ogg', BF + 'metal_hit_06.ogg', BF + 'metal_falling_01.ogg', S1 + 'metal_01.ogg']
def mech(r, hz=450):
    """breech and feeder of a heavy gun between two shots: the bolt of a .50 rifle played slower, steel on steel beside it"""
    T = [(0, 0), (.012, -1), (.05, -6), (.11, -15), (.2, -30), (.32, -60)]; f = lambda F, a, b, h: tame(cut(pick(r, F), speed=round(float(r.uniform(a, b)), 2), hpf=h)[:sec(.32)], T); return hp(two(f(BOLT, .55, .7, 200), f(STEEL, .6, .8, 250), .5), hz)
def rollout(y, i, D, prof):
    """the land answers a moment later: the crack of the shot thrown back from far ground and tree lines"""
    c = fade(norm(mid(y)[:sec(.05)]), .0003, .02); w = scatter(c, land(*P(['MOS:24.1', 'B17:15.0', 'AK:31.0'][i % 3]), dur=1.8, pts=((0, -8), (.05, -3), (.12, 0), (.4, -9), (.8, -20), (1.3, -34), (1.8, -52)), sp=.6), D); return match(w, prof, .8)
def fam(id, sp, prof, D, loud, rpm, n=6, shift=0, body=-10.5, br=192, K=4, sub=-3, k=1.0, metal=None, gap=(.042, .054), tail=None):
    """automatic cannon: every take from other shots, other places and other distances. metal: level of the breech and feeder that work between two shots, gap: when; tail: level of the far ground that answers"""
    for i in range(n):
        if not want(id) or (KS and i + 1 not in KS) or done(id, i + 1): continue
        def make(r):
            s1 = sp * r.uniform(.95, 1.06); y = big(D, Q(N6[(i + shift) % 6], s1), prof, k, far=[(P(pick(r, F6)), min(.75, s1 * 1.25), -9 - r.uniform(0, 2), .006)], subs=[(P(S6[(i + shift + int(r.integers(2))) % 6]), s1 * .42, sub, 0)], ir=[P(a) for a in pick(r, I6).split()], body=body + r.uniform(-1.5, 1), irsp=min(.9, s1 * 1.5), squash=17, drive=9, dec=CAN, lo=1.25, hi=.8, crack=.012)
            if tail is not None: w = rollout(y, i, D, prof); add(y, w / np.abs(w).max(), tail, .01)
            if metal is not None: add(y, mech(r), metal - 6, r.uniform(.018, .026)); add(y, mech(r), metal, r.uniform(*gap))
            return sat(norm(y), 4)
        b = None
        for q in range(min(K, int(os.environ.get('OPENFILADE_DRAWS', K)))):
            USED.clear(); y = make(rng(1000 * len(id) + 40 * i + q + shift)); g = tagscore(y, GUNS) + .6 * tagscore(row(y, rpm), dict(GUNS, **{'Machine gun': 1}))
            if b is None or g > b[0]: b = (g, y, set(USED))
        USED.clear(); USED.update(b[2]); put(id, i + 1, b[1], 'shot', loud=loud, br=br, fout=.2)
def guns(id, n, sp, prof, D, k, loud, bodies, sub=.4, body=-9, dec=DEX, K=3, good=GUNS, sg=-1, far=.36, irsp=.5, **kw):
    """tank gun, howitzer, mortar: one big recorded blast in slow motion plus recorded cannon bodies"""
    def make(r, v):
        s1 = sp * r.uniform(.94, 1.07); a, sa, b, sb, L, g = bodies[(v - 1) % len(bodies)]; B = [(bod(a, sa * r.uniform(.96, 1.05), b, sb * r.uniform(.96, 1.05), min(L, D)), g + r.uniform(-1.5, 1), .002)] if a else []
        B += [(x, g_ - 1, t_) for x, g_, t_ in []]; y = big(D, Q(B6[(v - 1 + len(id)) % 6], s1), prof, k, far=[(P(pick(r, F6)), far * r.uniform(.95, 1.05), -8, .01), (P(pick(r, F6)), far * .92, -11, r.uniform(.05, .12))], subs=[(P(S6[(v + len(id)) % 6]), s1 * sub, sg, 0), (P(pick(r, ['TIK:27.0', 'TIK:29.0', 'B17:23.0', 'MOS:21.0'])), s1 * sub * .9, sg - 2, .006)], bodies=B, ir=[P(q) for q in pick(r, I6).split()], body=body, irsp=irsp, dec=dec, **kw)
        return y
    go(id, n, make, 'shot', good, K, len(id) * 7 + n, loud=loud, br=192, fout=.35)
# ---------- rockets: launch charge, motor, flight ----------
F16 = 'gh_NikolaiVChr_f16/repo/Sounds/GEED/'; RK = CD + 'fire_gun/rockets/rocket_1.ogg'; RA = MG + 'rocket_away.wav'; RH = [FS + 'javelin/tail_outdoor_0.ogg', FS + 'javelin/tail_outdoor_1.ogg']; AFT = F16 + 'full_mil_aft_mono.wav'; MIL = F16 + 'mil_exterior.wav'; BLAST = MG + 'jet-blast.wav'; HISS = [FG + 'smoke_hiss_0.ogg', FG + 'smoke_hiss_1.ogg']
def noisepair(r, items, D, common=.55):
    """wide rushing sound from recorded motors and jets: left, right and middle use different moments of the recordings; items: [(path, t0, t1, speed, dB)]"""
    n = sec(D); o = np.zeros((n, 2))
    for f, a, b, sp, g in items:
        x = cut(f, a, b, sp, 30, 0); L = len(x); f_ = min(.4, D / 5)
        def seg():
            y = np.zeros(n + SR); q = 0
            while q < n:                                           # longer than the recording: overlap another moment of it
                i = int(r.integers(0, max(1, L - min(L, n + sec(.2))) + 1)) if L > n * .6 else int(r.integers(0, max(1, L // 3))); s = x[i:i + n - q + sec(f_)]; s = fade(s, f_ if q else .0005, f_ if len(s) < n - q else .01); m = min(len(s), len(y) - q); y[q:q + m] += s[:m]; q += max(sec(.05), len(s) - sec(f_))
            return y[:n]
        c = seg(); o += (np.stack([seg() * .8 + c * common, seg() * .8 + c * common], 1)) * lin(g)
    return norm(o)
def away(x, v0, v1, r0=12, tacc=.6, absorb=5.0, power=.8):
    """a rocket that flies away from us: Doppler, distance, air; v0 -> v1 m/s"""
    def R(t): return r0 + v0 * t + (v1 - v0) * (t - tacc * (1 - np.exp(-t / tacc)))
    L = [propagate(x[:, c], R, absorb=absorb, power=power, ref=r0)[1] for c in (0, 1)]; n = min(map(len, L)); return np.stack([q[:n] for q in L], 1)
def pop(r, near, sp, prof, D=.9, sub=.45, g=0, k=.4, dec=CAN, body=-11): return big(D, Q(near, sp * r.uniform(.95, 1.05)), prof, k, subs=[(P(pick(r, S6)), sp * sub, -3, 0)], ir=[P(q) for q in pick(r, I6).split()], body=body, irsp=.7, dec=dec, drive=8) * lin(g)
def master(y, prof, am=.6, dr=6, thr=-16, ratio=2.2): y = match(norm(y), prof, am, 12, -14); y = comp(norm(y), thr, ratio, .003, .12); return sat(norm(y), dr)
ROCKETS = {'Whoosh, swoosh, swish': .8, 'Explosion': .6, 'Fireworks': .5, 'Artillery fire': .8, 'Jet engine': .7, 'Gunshot, gunfire': .4, 'Eruption': .5, 'Rocket': 1, 'Aircraft': .3, 'Steam': .2, 'Fire': .2}
if __name__ == '__main__':
    fam('autocannon25', .56, AC25, 1.15, -14.5, 220)
    fam('autocannon35', .42, (-7, -2.5, -4.5, -7, -9.5, -11.5, -13, -15, -18), 2.2, -13.8, 550, shift=2, k=1.05, sub=-1, metal=-6, gap=(.026, .036), tail=-13)
    fam('heli_gun30', .48, (-9, -3, -4.5, -6.5, -9, -10.5, -12, -14, -17.5), 2.0, -14, 620, shift=4, sub=-1, metal=-4, tail=-14)
    guns('tank_cannon', 6, .27, TK, 2.9, .72, -12.6, [('cg', .75, 'ca', .8, 2.2, -1), ('h5', .95, 'c1', .7, 2.2, -1), ('ca', .7, 'ht', .9, 2.2, -1), ('c1', .8, 'c2', .8, 2.4, -1), ('ht', .85, 'h5', .85, 2.2, -1), ('c2', .75, 'cg', .7, 2.4, -1)], body=-10, far=.42)
    guns('howitzer_fire', 5, .21, HW, 4.6, 1.2, -12.2, [('cg', .6, 'bb', .85, 3.6, 0), ('bb', .8, 'c1', .58, 3.6, 0), ('xl', .8, 'cg', .62, 3.6, 0), ('c1', .62, 'tk', .85, 3.6, 0), ('h5', .7, 'bb', .9, 3.6, 0)], body=-8.5, irsp=.45)
    guns('mortar_fire', 5, .36, MO_, 1.7, .42, -15, [(FS + 'grenade_launcher/body_0.ogg', .55, FS + 'mgl_m32/body_1.ogg', .52, .7, 0), (FS + 'mgl_m32/body_0.ogg', .5, FS + 'grenade_launcher/body_1.ogg', .56, .7, 0), (FS + 'grenade_launcher/body_1.ogg', .48, FS + 'mgl_m32/body_0.ogg', .54, .7, 0)], body=-12, far=.5, sub=.45, good=dict(GUNS, **{'Bang': .5, 'Boom': 1, 'Thump, thud': .4}))
    def brrt(r, v):
        """a seven-barrelled 30 mm gun in a dive, 65 recorded shots per second, heard from the ground: a deep growl, then the land answers"""
        D = [1.55, 1.95, 2.35][v - 1]; n = sec(D + 1.7); y = np.zeros((n, 2)); rate = r.uniform(62, 67); pool = [centre(shot(*P(q), sp, .16), None, .001, .01) for q in 'TIK:27.0 B17:19.0 MOS:21.0 ARI:22.0 B17:20.1 TIK:26.1 ARI:21.0 TIK:27.1 B17:23.0 ARI:24.0 AR:31.0 AK:41.0'.split() for sp in (.55, .6)]; t = 0
        while t < D: s = tame(pick(r, pool), [(0, 0), (.004, -2), (.012, -9), (.03, -20), (.07, -36), (.16, -60)]); add(y, s, r.normal(0, .8) + np.interp(t, [0, .12, D - .1, D], [-5, 0, -.5, -3]), t); t += 1 / rate * (1 + r.normal(0, .045)) / np.interp(t, [0, .2], [.8, 1])
        y = norm(y); w = scatter(mid(y)[:sec(D + .1)], land(*P(pick(r, LAND)), dur=1.7, pts=((0, 0), (.05, -3), (.2, -9), (.5, -17), (1, -28), (1.7, -48)), sp=.6), n / SR); w = match(w, (-14, -7, -5, -6, -8, -11, -15, -22, -32), 1.0); y = y + w * lin(-7) * rms(y, .2, D) / rms(w, .2, D)
        g8 = lp(cut('gh_FGMEMBERS_A-10/repo/Sounds/gau-8.wav', .02, 1.4, .92, 40, 0), 3200); g8 = np.concatenate([g8[:sec(.7)], g8])[:sec(D)]; add(y, st(fade(norm(g8), .03, .12)), db(rms(y, .2, D)) - db(rms(g8)) - 11, .01); y = lp(y, 9500, 1); y = master(y, (-15, -5, -4, -6, -8, -10, -12, -15, -20), .7, 8, -14, 2.5); return ramp(y, [(0, 0), (D, 0), (D + .15, -4), (D + .8, -17), (D + 1.7, -50)])
    go('gatling_brrt', 3, brrt, 'shot', {'Machine gun': 1.5, 'Gunshot, gunfire': .8, 'Fusillade': 1, 'Artillery fire': .5}, 5, 5, dict(BADX, Engine=.7, Vehicle=.4, Helicopter=.4), loud=-13.2, br=192, fout=.5)
    def rpg(r, v):
        D = 1.9; n = sec(D); y = np.zeros((n, 2)); b = pop(r, B6[(v * 2) % 6], .46, (-13, -6, -5, -7, -9, -10, -12, -14, -16), 1.3, k=.55); add(y, b, 0, 0); m = noisepair(r, [(RA, .3, 4.5, r.uniform(1.25, 1.5), 0), (RK, .25, 1.6, r.uniform(1.0, 1.15), -2), (AFT, 0, None, 1.4, -5)], 1.5); m = away(m, 90, 290, 7, .4, 7, .75)[:sec(1.75)]; m = ramp(m, [(0, -12), (.03, -2), (.1, 0), (.5, -4), (1.1, -16), (1.75, -46)]); add(y, norm(m), -5.5, .012)
        k = cut(RK, speed=r.uniform(.92, 1.08), hpf=35)[:sec(1.4)]; add(y, centre(two(k, cut(FS + 'launcher/body_1.ogg', speed=.9, hpf=60)[:sec(.45)], .5), k, .01, .06), -5, 0); y = master(y, (-15, -8, -6, -7, -9, -10, -11, -12, -14), .5, 7); return ramp(y, [(0, 0), (.9, -2), (1.4, -12), (D, -44)])
    go('rpg_launch', 5, rpg, 'shot', ROCKETS, 5, 11, dict(BADX, Fart=1), loud=-14.8, br=192, fout=.3)
    def atgm(r, v):
        D = 2.9; n = sec(D); y = np.zeros((n, 2)); b = pop(r, B6[(v * 2 + 1) % 6], .40, (-12, -6, -5, -7, -9, -11, -13, -15, -17), 1.4, k=.6); add(y, b, -1, 0); m = noisepair(r, [(RA, .5, 6.0, r.uniform(1.0, 1.15), 0), (RH[v % 2], .05, None, .9, -3), (AFT, 0, None, 1.15, -5)], 2.7); m = away(m, 40, 210, 9, .7, 6, .7)[:sec(2.75)]; m = ramp(m, [(0, -18), (.06, -7), (.16, -1), (.35, 0), (1.0, -5), (1.9, -17), (2.75, -48)]); add(y, norm(m), -3.5, .03); y = master(y, (-13, -7, -6, -7, -9, -10, -11, -13, -15), .5, 7); return ramp(y, [(0, 0), (1.6, -2), (2.2, -12), (D, -46)])
    go('atgm_launch', 4, atgm, 'shot', ROCKETS, 4, 13, dict(BADX, Fart=1), loud=-15, br=192, fout=.4)
    def manpads(r, v):
        """two stages: the ejector throws the missile out of the tube, a moment later the motor lights and it is gone"""
        D = 3.2; n = sec(D); y = np.zeros((n, 2)); b = pop(r, B6[(v * 2) % 6], .52, (-15, -8, -6, -6, -8, -9, -11, -13, -15), .8, k=.4); add(y, b, -4, 0); t1 = r.uniform(.26, .34); add(y, pop(r, B6[(v * 2 + 3) % 6], .36, TK, 1.2, k=.5), -2.5, t1)
        m = noisepair(r, [(RA, .4, 6.0, r.uniform(1.2, 1.35), 0), (RK, .3, 1.7, 1.1, -3), (AFT, 0, None, 1.3, -4)], 2.6); m = away(m, 60, 420, 10, .6, 7, .8)[:sec(2.7)]; m = ramp(m, [(0, -14), (.04, -1), (.2, 0), (.8, -6), (1.6, -19), (2.7, -50)]); add(y, norm(m), -1.5, t1 + .01); add(y, ramp(noisepair(r, [(HISS[0], .05, 1.2, 1.0, 0), (HISS[1], .05, 1.2, .95, 0)], .4), [(0, -4), (.1, -3), (.4, -30)]), -14, .01); y = master(y, (-14, -8, -6, -7, -8, -9, -11, -12, -14), .5, 7); return ramp(y, [(0, 0), (1.8, -2), (2.5, -14), (D, -46)])
    go('manpads_launch', 3, manpads, 'shot', ROCKETS, 5, 17, dict(BADX, Fart=1), loud=-15, br=192, fout=.4)
    def salvo(r, v):
        """one heavy rocket leaving the launcher truck: ignition blast, roar that tears past and climbs away"""
        D = 2.8; n = sec(D); y = np.zeros((n, 2)); add(y, pop(r, B6[v % 6], .28, HW, 2.0, k=.7, dec=DEX, body=-9), -2, .0); m = noisepair(r, [(RA, .3, 6.0, r.uniform(.85, 1.0), 0), (BLAST, .4, 5.8, .9, -5), (AFT, 0, None, .85, -2), (RK, .3, 1.7, .8, -3)], 2.7); m = away(m, 60, 330, 14, .7, 4.5, .75)[:sec(2.75)]; m = ramp(m, [(0, -14), (.05, -3), (.14, 0), (.6, -2), (1.3, -9), (2.1, -21), (2.75, -48)]); add(y, norm(m), 0, .008); y = master(y, (-8, -5, -5, -7, -9, -11, -13, -15, -18), .55, 8); return ramp(y, [(0, 0), (1.5, -1), (2.2, -12), (D, -46)])
    go('rocket_salvo', 5, salvo, 'shot', ROCKETS, 4, 19, dict(BADX, Fart=1), loud=-13, br=192, fout=.4)
    def scud(r, v):
        """a ballistic missile: ignition thunder, seconds of crackling roar on the pad, slow climb, long fade into the sky"""
        D = 9.5; n = sec(D); y = np.zeros((n, 2)); add(y, big(5, Q(['TIK:25.0 B17:22.1', 'MOS:26.0 TIK:28.1'][v - 1], [.17, .155][v - 1]), HW, 1.4, far=[(P(['MOS:25.1', 'B17:21.0'][v - 1]), .3, -8, .02)], bodies=[(bod(*[('bb', .7, 'xl', .7), ('b1', .72, 'tk', .7)][v - 1], 4.5), 1, .01)], ir=[P('MOS:24.1'), P(['ARI:16.0', 'B17:15.0'][v - 1])], body=-8, irsp=.4), -3, .05); m = noisepair(r, [(RA, .2, 6.2, .62, 0), (BLAST, .3, 6.0, .7, -3), (AFT, 0, None, .6, 1), (CL + 'cl1201_roar.ogg', .2, 13, .7, -6) if 0 else (MIL, 0, None, .6, -4)], 9.4, .5)
        e = db(env(mid(cut(BB, speed=.5, hpf=30))[:n], .004, .05) + 1e-6); e = pad(e - np.median(e), n) if len(e) >= n else np.interp(np.arange(n), np.linspace(0, n, len(e)), e - np.median(e)); m = m * lin(np.clip(e * .6, -5, 5))[:len(m), None]; m = away(m, 2, 150, 60, 6.0, 1.6, 1.0)[:sec(9.3)]; m = ramp(m, [(0, -22), (.12, -5), (.5, 0), (3.4, -.5), (5.5, -6), (7.6, -18), (9.3, -46)]); add(y, norm(m), 0, .05)
        y = master(y, (-6, -4, -5, -7, -9, -12, -14, -17, -21), .6, 9, -14, 2.5); return ramp(y, [(0, 0), (5, 0), (7.5, -7), (D, -44)])
    go('scud_launch', 2, scud, 'shot', dict(ROCKETS, **{'Jet engine': 1, 'Thunder': .3}), 3, 23, dict(BADX, Train=.5), loud=-12.5, br=192, fout=1.2)
    M203 = [FS + 'grenade_launcher/body_0.ogg', FS + 'grenade_launcher/body_1.ogg', FS + 'mgl_m32/body_0.ogg', FS + 'mgl_m32/body_1.ogg']
    def smoke(r, v):
        """smoke grenade: the dull pop of the charge, then the smoke presses out of the holes with a loud hiss and slowly runs dry"""
        D = [2.9, 3.1, 2.8, 3.0][v - 1]; n = sec(D); y = np.zeros((n, 2)); add(y, two(cut(M203[v % 4], speed=.8, hpf=60), cut(M203[(v + 1) % 4], speed=.77, hpf=60), .5), 0, 0); add(y, pop(r, N6[(v + 1) % 6], .4, (-16, -9, -6, -5, -7, -9, -12, -15, -18), .6, k=.3), -8, 0)
        s = [.62, .56, .66, .6][v - 1]; h = pad(two(nat(HISS[v % 2], s, 90, 0), nat(HISS[1 - v % 2], s * 1.04, 90, 0), .75), sec(D - .05)); add(y, ramp(h, [(0, -16), (.06, -5), (.2, 0), (.9, -2), (1.7, -8), (2.4, -20), (D, -46)]), -6, .04)
        q = norm(hp(st(take(S2 + 'air_01.ogg', speed=[.92, .84, 1.0, .88][v - 1])), 90)); q = q[:, ::-1] if v % 2 else q; add(y, ramp(pad(q, sec(D - .08)), [(0, -8), (.05, -1), (.25, 0), (1.1, -2), (1.9, -9), (2.5, -22), (D, -46)]), -5, .03); return ramp(eq(y, 6000, -3, .7), [(0, 0), (D * .9, 0), (D, -60)])
    go('smoke_pop', 4, smoke, 'shot', {'Burst, pop': 1, 'Whoosh, swoosh, swish': .5, 'Steam': 1, 'Hiss': 1.2, 'Spray': 1, 'Bang': .4}, 2, 129, loud=-18, br=160, fout=.4, soft=1.2)
    def launcher(r, v):
        """smoke dischargers of a vehicle: six tubes, one salvo"""
        D = 2.4; n = sec(D); y = np.zeros((n, 2)); t = 0
        for q in range(6): x = pop(r, N6[(v + q) % 6], r.uniform(.5, .62), (-15, -7, -5, -6, -8, -10, -12, -15, -18), .8, k=.4); add(y, pan(mid(x), -.7 + .28 * q) * .6 + x * .5, -r.uniform(0, 2.5), t); add(y, pan(cut(M203[q % 4], speed=r.uniform(.68, .8), hpf=60), .7 - .28 * q), -6, t); t += r.uniform(.055, .1)
        h = noisepair(r, [(HISS[0], .03, 1.5, .75, 0), (HISS[1], .03, 1.5, .7, 0), (RA, .5, 5, 1.6, -5)], 1.9, .35); h = ramp(hp(h, 250), [(0, -18), (.15, -4), (.45, 0), (1.0, -7), (1.9, -44)]); add(y, h, -12, .05); return ramp(master(y, (-15, -7, -5, -6, -8, -9, -11, -13, -15), .5, 7), [(0, 0), (1.3, -2), (1.9, -14), (D, -46)])
    go('smoke_launcher', 2, launcher, 'shot', {'Gunshot, gunfire': .6, 'Explosion': .6, 'Fireworks': .6, 'Burst, pop': 1, 'Artillery fire': .7, 'Machine gun': .3}, 5, 31, loud=-14.5, br=192, fout=.3)
    def flare(r, v):
        """illumination flare: distant pop, then the candle burns with a soft rush"""
        D = 2.6; n = sec(D); y = np.zeros((n, 2)); add(y, pop(r, N6[(v + 3) % 6], .7, (-20, -10, -6, -6, -8, -10, -13, -17, -22), .8, k=.45, body=-9), 0, 0); f = noisepair(r, [('gh_NikolaiVChr_f16/repo/Sounds/flare.wav', 0, None, .8, -2), (HISS[1], .03, 1.5, .55, 0), (FG + 'incendiary_ignite_0.ogg', .05, 2.2, .9, 0)], 2.3, .4); f = ramp(hp(f, 260), [(0, -16), (.12, -2), (.4, 0), (1.2, -5), (1.9, -15), (2.3, -44)]); add(y, f, -10, .06); return master(y, (-22, -11, -7, -7, -8, -9, -10, -12, -14), .4, 5)
    go('flare_pop', 2, flare, 'shot', {'Burst, pop': 1, 'Fireworks': 1, 'Whoosh, swoosh, swish': .6, 'Hiss': .5, 'Fire': .4, 'Gunshot, gunfire': .4}, 5, 37, loud=-19, br=160, fout=.4)
    CLO = [OC + f'CLOTHMvmt_MovementWithGear_OS_0{i}.ogg' for i in range(1, 5)]; WH = [OC + f'WHSH_WhooshMedium_OS_0{i}.ogg' for i in range(1, 4)] + [OC + f'WHSH_WhooshSmall_OS_0{i}.ogg' for i in range(1, 4)]
    def throw(r, v):
        """grenade: the pin comes out, the lever flies off, sleeve and equipment rustle, the arm swings"""
        D = 1.0; n = sec(D); y = np.zeros((n, 2)); add(y, pan(cut(pick(r, [KR + 'metalClick.ogg', KR + 'metalLatch.ogg']), speed=r.uniform(1.0, 1.15), hpf=500)[:sec(.25)], -.2), -5, 0); add(y, pan(cut(OC + f'METLImpt_MetalObjDrop_OS_0{1 + v % 4}.ogg', speed=r.uniform(1.15, 1.35), hpf=900)[:sec(.3)], .3), -15, r.uniform(.12, .16)); add(y, two(cut(pick(r, CLO), hpf=120, thr=.1)[:sec(.7)], cut(pick(r, CLO), speed=.95, hpf=120, thr=.1)[:sec(.7)], .7), -4, .08); w = two(cut(pick(r, WH), speed=.8, hpf=150, thr=.05), cut(pick(r, WH), speed=.76, hpf=150, thr=.05), .5); add(y, w, -3, .27); return norm(y)
    go('grenade_throw', 3, throw, 'shot', {'Whoosh, swoosh, swish': 1, 'Rustle': .5, 'Clicking': .3, 'Zipper (clothing)': .1, 'Clatter': .3}, 5, 41, loud=-24, br=160, fout=.15, hp_hz=70)
    def farc(r, v):
        """big guns some kilometres away: the blast arrives dull and the hills throw it back and forth"""
        D = 4.6; y = big(D, [(P(F6[(v * 2 + i) % 8]), .24 * (1 + .1 * i), -3 * i, .012 * i) for i in range(2)], (-4, -4, -6, -9, -13, -18, -25, -34, -46), 1.5, far=[(P(pick(r, F6)), .26, -4, .03), (P(pick(r, F6)), .22, -7, r.uniform(.3, .6))], subs=[(P(pick(r, S6)), .1, -3, 0)], bodies=[(bod(*[('cg', .55, 'c1', .5), ('c1', .6, 'h5', .6), ('ht', .6, 'cg', .5)][v - 1], 4), 0, .004)], ir=[P(q) for q in pick(r, I6).split()], body=-5, irsp=.35, squash=10, drive=4, post=0, dec=[(0, 0), (.1, -3), (.25, -8), (.6, -14), (1.2, -20), (2.2, -28), (3.2, -44)], lo=1.3, hi=1.0); return fade(y, .004, 1.2)
    go('far_cannon', 3, farc, 'shot', dict(EXPL, Thunder=.4), 4, 43, loud=-19, br=160, fout=.8, peak=-3)
