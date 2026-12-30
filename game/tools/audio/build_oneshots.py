"""Jets, vehicles, field work and soldiers: foley from recorded handling, tools, cloth, footsteps, aircraft and voices. Two different recordings or two different moments make the left and the right side."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_impacts import *
from loops import tex, wide, sides, src, around, JETS
MT = 'gh_firearms/repo/Master Tracks/'; HV = OH + 'cc0/'; MGD = 'deb_minetest-data/usr/share/games/minetest/games/minetest_game/mods/default/sounds/'; RR = ROR + 'default_'; FGC = 'deb_flightgear-data-base/usr/share/games/flightgear/Aircraft/c172p/Sounds/'
CONC = [OC + f'FEETHmn_ShoeConcreteWalk_OS_0{i}.ogg' for i in range(1, 6)]; CONR = [OC + f'FEETHmn_ShoeConcreteRun_OS_0{i}.ogg' for i in range(1, 6)]; CON2 = [PM + f'walk_t_concrete_{i}.ogg' for i in (2, 3, 4, 5, 8, 6)]; GRS = [OC + f'FEETHmn_ShoeGrassWalk_OS_0{i}.ogg' for i in range(1, 6)] + [OC + f'FEETHmn_ShoeGrassRun_OS_0{i}.ogg' for i in range(1, 4)]; DRT = [OC + f'FEETHmn_ShoeDirtWalk_OS_0{i}.ogg' for i in range(1, 6)] + [OC + f'FEETHmn_ShoeDirtRun_OS_0{i}.ogg' for i in range(1, 6)]; GR2 = [PM + f'walk_grass/walk_grass_{i}.ogg' for i in (1, 3, 4, 5, 6)]
CLOTH = [KR + f'cloth{i}.ogg' for i in range(1, 5)] + [OC + f'CLOTHMvmt_ClothingMovement_OS_0{i}.ogg' for i in range(1, 5)]; GEARS = [OC + f'CLOTHMvmt_MovementWithGear_OS_0{i}.ogg' for i in range(1, 5)] + [KR + 'beltHandle1.ogg', KR + 'beltHandle2.ogg', KR + 'clothBelt.ogg', KR + 'clothBelt2.ogg']; LEVER = [OC + f'MECHLvr_LeverPull_OS_0{i}.ogg' for i in range(1, 7)]
def ev(D, *items):
    """timeline of (signal, start s, dB[, position -1..1])"""
    y = np.zeros((sec(D), 2))
    for it in items: x, t, g = it[:3]; add(y, pan(x, it[3]) if len(it) > 3 and it[3] is not None else x, g, t)
    return y
def air(r, y, g=-14, dur=.4, sp=1.1, q=None):
    """the place around it answers: recorded echo, left and right different"""
    return pad(verb(y, land(*P(q or pick(r, LAND)), dur=dur, pts=((0, 0), (.015, -4), (.06, -12), (.16, -25), (dur, -50)), sp=sp), g), len(y))
def U(r, a, b): return round(float(r.uniform(a, b)), 2)
def sg(path, a, b, hpf=60, speed=1.0, fo=.05, dn=1.5, ch='mix'):
    """a piece of a recording, background removed"""
    x = hp(take(path, max(0, a - .15), None if b is None else b + .05, ch, speed), hpf, 3); x = denoise(x, dn) if dn else x; i = sec(min(a, .15) / speed); return fade(norm(x[i:i + (len(x) if b is None else sec((b - a) / speed))]), .002, fo)
def whole(path, speed=1.0, hpf=60, dn=1.6, fo=.08, thr=.12, L=None):
    x = np.pad(hp(take(path, ch='mix', speed=speed), hpf, 3), (sec(.03), sec(.06))); x = denoise(x, dn) if dn else x; e = env(x, .001, .02); i = int(np.argmax(e > e.max() * thr)); x = norm(x[max(0, i - sec(.004)):]); return fade(x if L is None else x[:sec(L)], .001, fo)
def ends(y, D, a=.7): return ramp(y, [(0, 0), (D * a, 0), (D, -60)])
def one(id, n, make, good, loud, K=5, seed=1, bad=None, dr=3, prof=None, am=.3, thr=-16, br=160, **kw):
    def mk(r, v): y = norm(make(r, v)); y = match(y, prof, am, 9, -12) if prof else y; return sat(norm(comp(y, thr, 2, .003, .08)), dr)
    go(id, n, mk, 'oneshot', good, K, seed, bad, loud=loud, br=br, **kw)
NOM = {'Music': 1, 'Drum': .6, 'Drum machine': .8, 'Synthesizer': 1, 'Speech': .8, 'Percussion': .4, 'Gunshot, gunfire': .5, 'Machine gun': .5}
DL = [OC + f'FEETHmn_ShoeDirtLand_OS_0{i}.ogg' for i in (1, 2)]; GL = [OC + f'FEETHmn_ShoeGrassLand_OS_0{i}.ogg' for i in (1, 2)]; HOE = 'unz_0ad-data/public_zip/audio/resource/farming/hoe_%d.ogg'; SHV = CD + 'tool/shovel_1.ogg'
P1, P3 = TB + 'Pull Tape 1.wav', TB + 'Pull Tape 3.wav'; SWO = OC + 'SWSH_Swoosh_OS_0%d.ogg'; BASH = CD + 'melee_hit_flesh/big_bash/big_bash_flesh_%d.ogg'; LUG = 'deb_lugaru-data/usr/share/games/lugaru/Sounds/'; PLA = LAV + 'Micro Pack - Paper Cutter/Shuffle Plastic.wav'
def deep(x, f=260, sp=.7): return norm(lp(vari(mid(x), sp), f, 2))     # the weight under a sound: the same recording played slower, only its bass
def atk(x): e = env(mid(x), .0005, .01); return int(np.argmax(e > e.max() * .5)) / SR
def under(y, x, g, t=0.0, p=None):
    """x below y, hit on hit (their loudest moments meet)"""
    d = atk(y) - atk(x) + t; x = pan(x, p) if p is not None else st(x); return add(y, x if d >= 0 else x[sec(-d):], g, max(0, d))
if __name__ == '__main__':
    # ---------------- aircraft ----------------
    JET = {'Aircraft': 1, 'Fixed-wing aircraft, airplane': 1, 'Jet engine': 1.2, 'Vehicle': .2, 'Whoosh, swoosh, swish': .3, 'Aircraft engine': .7}; JB = {'Music': 1, 'Helicopter': .7, 'Train': 1, 'Speech': 1, 'Explosion': .7, 'Eruption': .7, 'Burst, pop': .5, 'Synthesizer': 1}
    def fly(r, v):
        """low pass of a fast jet: two recorded passes meet at the moment overhead (approach left, right), then the roar and crackle of the nozzle of two other jets goes away on the far side, duller and duller, with the echo of the land"""
        if v == 2:                                             # two recorded passes of jets, one more to each side, with the echo of the valley
            a = src('deb_supertuxkart-data/usr/share/games/supertuxkart/data/sfx/airplane_jetEngine.ogg', speed=.9, hpf=35); n = len(a); e = env(a, .1, .3); e = uniform_filter1d(e / e.max(), sec(.5)); b = src(CL + 'cl1201_roar.ogg', 2, 9, 1.05, 35)[:n]; b = pad(b, n) * np.interp(np.arange(n) / n, [0, .25, .6, 1], [.25, .6, 1.2, .7]) * (.3 + e); y = np.stack([a + .45 * b, .55 * a + b], 1); y = pad(y, n + sec(2.0)); y = air(r, ramp(y, [(0, -16), (1.0, -3), (n / SR * .8, -1), (n / SR - .05, -16), (n / SR + .3, -60)]), -4, 2.2, .5); return ramp(y, [(0, 0), (n / SR, 0), (n / SR + 2, -30)])
        D = [8.0, 0, 8.8][v - 1]; n = sec(D); t = np.arange(n) / SR; side = 1 if r.random() < .5 else -1; pair_ = [[(0, .84), (2, .80)], [], [(2, .60), (0, .70)]][v - 1]; A = []
        for i, sp in pair_: x = src(JETS[i], speed=sp * r.uniform(.97, 1.03), hpf=35); e = uniform_filter1d(env(x, .05, .2), sec(.4)); A.append((norm(x), int(e.argmax()) / SR))
        tc = min(3.9, max(q for _, q in A)); y = np.zeros((n, 2)); near = np.zeros((n, 2))       # tc: the moment overhead
        for k_, (x, q) in enumerate(A): c = max(0, q - tc); x = fade(x[sec(c):], .3, .3); add(near, pan(x, (-.35 * side, .55 * side)[k_]), (0, -3)[k_], max(0, tc - q))
        eA = uniform_filter1d(env(mid(near), .02, .1), sec(.3)); k = dict(flat=.35, seg=(.8, 1.7), xf=.2, hpf=35); J = lambda i, sp: tex(r, n, JETS[i], speed=sp * r.uniform(.96, 1.04), **k); f0 = [.92, 0, .76][v - 1]
        bed_ = np.stack([J(3, f0) + .5 * J(1, f0), J(1, f0 * .95) + .5 * J(3, f0 * 1.05)], 1); roar = st(J(0, .5)) + np.stack([J(3, .55), J(1, .5)], 1) * .6; bed_, roar = norm(bed_), norm(roar)
        e = env(mid(take('gh_rafaelmardojai_blanket/repo/data/resources/sounds/fireplace.ogg', 4, 4 + D, 'mix', 1.0)), .003, .018); e = e / uniform_filter1d(e, sec(.25)); e = np.tile(e, n // len(e) + 2)[:n]; cr = norm(hp(bed_, 500) * np.clip(e, .3, 2.8)[:, None])
        away = curve(n, [(0, -60), (tc - 1.4, -30), (tc - .3, -7), (tc, 0), (tc + .9, -3), (tc + 2.2, -9), (tc + 3.4, -18), (D, -40)])[:, None]; w = np.clip((t - tc) / 3.0, 0, 1)[:, None]; far_ = bed_ * .8 + roar + cr * .45; far_ = far_ * (1 - w) + lp(far_, 1300, 1) * w * 1.5; p = np.clip((t - tc) / 2.5, -1, 1) * .55 * side; g = np.stack([np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)], 1) * 1.3
        y = near * 1.0 + bed_ * (eA / eA.max())[:, None] * .3 * (t < tc + 1)[:, None] * np.clip((tc + 1 - t), 0, 1)[:, None] + norm(far_) * lin(away) * g * .9; y = comp(norm(y), -16, 1.7, .03, .4); y = air(r, y, -10, 2.0, .5); return ramp(pad(y, n), [(0, -18), (.7, -3), (1.4, 0), (D * .75, 0), (D, -40)])
    if want('jet_flyby'): go('jet_flyby', 3, fly, 'oneshot', JET, 3, 6, JB, loud=-14.5, br=192, fin=.004, fout=.8, lead=-41, stereo=(.2, .7))
    # ---------------- vehicles ----------------
    AIRB = [RR + 'air.wav', RR + 'parking_brakes.wav', S2 + 'air_02.ogg', S2 + 'air_01.ogg']
    RGR = FGC + 'tires-rolling-gravel.wav'
    HO, HC = OC + 'DOORMetl_HatchOpen_OS_01.ogg', OC + 'DOORMetl_HatchClose_OS_01.ogg'; SAFE, OSAFE, SMASH, M12 = CD + 'close_door/gun_safe/close_safe.ogg', CD + 'open_door/gun_safe/open_safe.ogg', CD + 'smash_success/metal/smash_success_metal.ogg', S1 + 'metal_12.ogg'
    def brake(r, v):
        """the truck rolls out on its tyres, the engine drops to idle, the cab nods, and the air brakes let go: one long hiss of compressed air and a short one after it"""
        D = [2.7, 2.9, 2.6][v - 1]; n = sec(D); y = np.zeros((n, 2)); en = norm(st(tex(r, n, RR + 'diesel_low.wav', speed=[.95, .86, .91][v - 1], seg=(.3, .8), xf=.05)) + .5 * two(tex(r, n, RR + 'diesel_low.wav', speed=.9, seg=(.3, .8), xf=.05), tex(r, n, RR + 'diesel_low.wav', speed=.93, seg=(.3, .8), xf=.05), .8)); add(y, ramp(en, [(0, 0), (.5, -2), (1.0, -8), (D, -12)]), -7, 0)
        ro = two(nat(RGR, .8, 60, 0, .1, 1.6), nat(RGR, .74, 60, 0, .5, 2.0), .7)[:sec(1.0)]; add(y, ramp(ro, [(0, -3), (.25, 0), (.6, -6), (1.0, -40)]), -8, 0); t1 = [.85, .95, .7][v - 1]; h = two(nat(HISS[v % 2], [1.0, .9, .95][v - 1], 90, 0), nat(HISS[1 - v % 2], [.96, .93, .9][v - 1], 90, 0), .7); h = ramp(h, [(0, -9), (.015, 0), (.22, -1), (.5, -7), (.8, -18), (1.2, -46)]); add(y, h, 0, t1)
        add(y, pan(nat(TB + 'Good Thunk.wav', .6, 40, 0), .1), -8, t1 - .12); add(y, pan(nat(M12, .8, 90, 0), -.3), -19, t1 - .1); q = st(take(S2 + 'air_02.ogg', speed=.9)); q = ramp(norm(hp(q, 200))[:sec(.55)], [(0, -8), (.02, 0), (.2, -8), (.55, -46)]); add(y, q[:, ::-1] if v == 2 else q, -8, t1 + [.95, 1.1, .85][v - 1]); return ends(air(r, y, -16), D, .84)
    one('truck_brake', 3, brake, {'Air brake': 3, 'Vehicle': .8, 'Truck': 1, 'Hiss': 1.5, 'Bus': .7, 'Motor vehicle (road)': .7, 'Steam': 1, 'Engine': .5}, -20, 3, 103, {'Music': 1.5, 'Speech': 1, 'Aircraft': .5}, fout=.3, dr=2)
    HTC = [OC + 'DOORMetl_HatchClose_OS_01.ogg', CD + 'close_door/gun_safe/close_safe.ogg', WM + 'metal_slam_01.ogg', OC + 'VEHDoor_CarTrunkClose_OS_01.ogg']; LCK = [(MT + 'AK-47/C_10.wav', .27, .7), (MT + '1917/B_6.wav', .42, .95), (MT + '1917/B_1.wav', .74, 1.2), (MT + 'AK-47/C_8.wav', .22, .6), (MT + 'AR-15/D_12.wav', .3, .7), (MT + '1917/B_3.wav', .46, .95)]
    def hatch(r, v):
        """a real steel hatch with its own ring; under it a heavier door for the weight of armour. Odd takes open, even takes close"""
        D = [1.6, 1.8, 1.7, 1.6][v - 1]; y = np.zeros((sec(D), 2)); u = r.uniform(.98, 1.02)
        if v == 1: add(y, pan(nat(HO, .84 * u, 38, 0), -.08), 0, 0); under(y, nat(M12, .66 * u, 38, 0), -4, 0, .3)
        elif v == 2: add(y, pan(nat(HC, .84 * u, 38, 0), .06), 0, 0); under(y, nat(SMASH, .62 * u, 38, 0), -5, 0, -.3)
        elif v == 3: add(y, pan(nat(OSAFE, .92 * u, 38, 1.2)[:sec(.75)], -.2), -3, 0); x = nat(HO, .74 * u, 38, 0); add(y, pan(x, .1), 0, .42); z = np.zeros((sec(D), 2)); add(z, x, 0, .42); under(y, nat(SAFE, .6 * u, 38, 0), -3, .42 + atk(x) - atk(y), .2)
        else: add(y, pan(nat(SAFE, .68 * u, 38, 0), -.05), 0, 0); under(y, nat(HC, .7 * u, 38, 0), -1, 0, .15); add(y, pan(nat(OC + 'MECHLvr_LeverPull_OS_03.ogg', .8, 90, 1.2), .3), -10, .5)
        return ends(air(r, y, -13), D, .75)
    one('hatch', 4, hatch, {'Slam': 1.5, 'Clang': .7, 'Bang': .8, 'Thunk': 1, 'Door': 1, 'Thump, thud': 1, 'Knock': .5}, -19, 3, 105, NOM, fout=.25, dr=3)
    # ---------------- field work ----------------
    def dig(r, v):
        """a real shovel stroke (the blade goes in, the clod breaks loose), half a second later the soil lands beside the hole and trickles apart"""
        D = 1.55; S_ = [(SHV, 0, .64), (SHV, .62, 1.30), (HOE % 10, 0, None), (SHV, .62, 1.30), (HOE % 14, 0, None), (SHV, 0, .64)][v - 1]; sp = [.92, .9, .95, .76, .92, .78][v - 1] * r.uniform(.98, 1.02); a = nat(S_[0], sp, 60, 1.2, S_[1], S_[2]); y = np.zeros((sec(D), 2)); add(y, pan(a, -.12), 0, 0)
        if 'hoe' in S_[0]: b = nat(SHV, 1.05 * sp, 200, 1.2, .62, 1.30); under(y, b, -7, .01, .25)
        under(y, deep(nat(DL[v % 2], 1.0, 130), 320, .62), -6); t2 = r.uniform(.56, .68); d = nat([DL[0], DL[1], GL[0], DL[0], DL[1], GL[1]][v - 1], U(r, .86, 1.08), 100); e = nat(DL[(v + 1) % 2], U(r, 1.15, 1.35), 300); add(y, pan(d, .3), -4, t2); add(y, pan(fade(e[sec(.05):], .02, .1), -.45), -13, t2 + .03); return ends(air(r, y, -17), D, .72)
    one('dig', 6, dig, {'Dig': 3, 'Scrape': 1.5, 'Crunch': 1.5, 'Crushing': 1, 'Shuffle': .5, 'Walk, footsteps': .8, 'Rustle': .5}, -23, 3, 107, NOM, fout=.2, dr=2)
    HAM = [WM + f'hammer_0{i}.ogg' for i in range(1, 5)] + [WM + 'wood_hammer_01.ogg', WM + 'wood_hammer_02.ogg']
    CRM, BRK, ANV = CD + 'smash_fail/ceramic/smash_fail_ceramic.ogg', CD + 'smash_fail/brick/smash_fail_brick_1.ogg', OC + 'METLImpt_HammerAnvil_OS_01.ogg'
    HAMS = [(CRM, 1.0, 1), (ANV, .97, 2), (BRK, .96, 1), (CRM, .9, 2), (BF + 'metal_hit_02.ogg', .9, 1), (ANV, .9, 1)]
    def ham(r, v):
        """one blow with a steel hammer (six different recorded blows), the beam under it and the boards beside it answer, every one with its own natural end"""
        D = .75; f = lambda p, s, h: fade(cut(p, speed=round(float(s * r.uniform(.98, 1.03)), 3), hpf=h)[:sec(.6)], .0003, .12); p, s, w = HAMS[v - 1]; y = np.zeros((sec(D), 2)); add(y, f(p, s, 90), 0, .001); add(y, pan(f(WM + f'wood_hammer_0{w}.ogg', .8, 60), -.12), -3, 0); add(y, two(f(PLK[(v * 3) % 10], .7, 60), f(PLK[(v * 3 + 5) % 10], .72, 60), .8), -12, .001)
        w = verb(y, land(*P(LAND[(v * 2) % 12]), dur=.5, pts=((0, 0), (.02, -4), (.08, -12), (.2, -24), (.5, -48)), sp=.9), -13); return ramp(norm(pad(w, len(y))), [(0, 0), (.45, -2), (D, -55)])
    one('build_hammer', 6, ham, {'Hammer': 2, 'Knock': .5, 'Wood': .5, 'Tools': 1, 'Bang': .3, 'Thunk': .3}, -23, 4, 9, {'Music': 1, 'Drum': 1, 'Percussion': .6, 'Wood block': .7, 'Gunshot, gunfire': .5}, br=160, fout=.1, whistle=12)
    def done(r, v):
        D = 1.5; h = lambda: cut(pick(r, HAM), speed=U(r, .8, .9), hpf=70)[:sec(.4)]; y = ev(D, (h(), 0, -7, -.3), (h(), .19, -5, -.2), (two(cut(OC + 'WOODImpt_LargeWoodDrop_OS_01.ogg', speed=U(r, .85, 1.0), hpf=40)[:sec(.9)], cut(WM + f'wood_slam_0{int(r.integers(1, 5))}.ogg', speed=.7, hpf=45), .55), .44, 0), (cut(pick(r, PLK), speed=.55, hpf=45), .44, -5), (layer(r, SOFT, (.4, .5), 35, HITL), .44, -5), (cut(KR + 'metalLatch.ogg', speed=.75, hpf=150), .7, -11, .35), (fade(cut(WM + f'tools_{int(r.integers(1, 13)):02d}.ogg', speed=.9, hpf=150)[:sec(.5)], .002, .2), .82, -13, -.4), (whole(pick(r, CLOTH), 1.0, 200)[:sec(.4)], .85, -17, .2)); return ends(air(r, y, -13), D)
    one('build_complete', 2, done, {'Hammer': 1, 'Thunk': 1, 'Wood': .7, 'Tools': 1, 'Slam': .7, 'Door': .2, 'Clatter': .5}, -21, 5, 11, NOM, fout=.2, whistle=9)
    def crate(r, v):
        D = 1.35; w = [OC + 'WOODImpt_LargeWoodDrop_OS_01.ogg', WM + 'wood_slam_01.ogg', WM + 'wood_slam_03.ogg', WM + 'wood_slam_02.ogg'][v - 1]; y = ev(D, (cut(w, speed=U(r, .62, .8), hpf=42)[:sec(1.0)], 0, 0), (two(cut(PLK[(v * 2) % 10], speed=.5, hpf=45), cut(PLK[(v * 2 + 5) % 10], speed=.54, hpf=45), .85), 0, -3), (layer(r, SOFT, (.38, .5), 34, HITL), 0, -2), (two(cut(WM + f'wood_falling_0{1 + v % 6}.ogg', speed=U(r, .7, .9), hpf=80)[:sec(.8)], cut(WM + f'wood_falling_0{1 + (v + 3) % 6}.ogg', speed=U(r, .7, .9), hpf=80)[:sec(.8)], .8), .08, -9), (cut(OC + pick(r, ['OBJBag_ToolBagDrop_OS_01.ogg', 'OBJBag_CanvasCaseDrop_OS_01.ogg']), speed=.85, hpf=120)[:sec(.6)], .02, -9, -.2), (cut(PLK[(v * 3) % 10], speed=.7, hpf=80), .19, -11, .4), (grit(r, .5, [(0, 200), (.1, 120), (.45, 4)], DIRTS + GRAV, (.8, 1.8), 350, .04), .01, -15)); return ends(air(r, y, -13), D)
    one('crate_drop', 4, crate, {'Thump, thud': 1, 'Slam': 1, 'Wood': 1, 'Bang': .6, 'Smash, crash': .7, 'Clatter': .7, 'Door': .3, 'Thunk': 1}, -18.5, 5, 13, NOM, prof=(-13, -6, -5, -7, -9, -11, -13, -15, -18), fout=.2, dr=4)
    FLG = OC + 'CLOTHFlp_FlagFlapping_LOOP_01.ogg'
    def chute(r, v):
        """the pack empties, the canopy cracks open, the cloth settles and flutters"""
        D = 2.8; w = sec(.5); a, b = src(OC + f'WHSH_WhooshMedium_OS_0{1 + v % 3}.ogg', speed=.7, hpf=90), src(OC + f'SWSH_Swoosh_OS_0{1 + v}.ogg', speed=.6, hpf=90); rush = two(norm(a)[:w], norm(b)[:w], .7); fl = lambda: src(FLG, float(r.uniform(.5, 12)), None, U(r, .62, .8), 60)[:sec(2.3)]; F = two(fl(), fl(), .8); snap = [layer(r, SOFT, (.42, .55), 45, HITL), layer(r, SOFT, (.5, .7), 60, HITL)]; c = lambda s, L=.35: whole(pick(r, CLOTH), s, 90)[:sec(L)]
        y = ev(D, (rush, 0, -5), (snap[0], .4, 0), (snap[1], .43, -5, .4), (two(c(.4), c(.45), .7), .38, -1), (c(.6), .5, -5, -.5), (c(.55), .62, -7, .5), (ramp(norm(F), [(0, 0), (.3, -2), (1.2, -9), (2.3, -40)]), .42, -1)); return ends(air(r, y, -13), D, .75)
    one('parachute', 2, chute, {'Flap': 2, 'Whoosh, swoosh, swish': 1.5, 'Bird flight, flapping wings': .2, 'Rustle': .7, 'Wind': .3, 'Thump, thud': .3, 'Sail': 1}, -20, 6, 15, dict(NOM, Helicopter=1, Vehicle=.5, Horse=1), fout=.4, lead=-24)
    PTR = OC + 'PAPRRip_PaperTear_OS_01.ogg'; CM = [OC + f'CLOTHMvmt_ClothingMovement_OS_0{i}.ogg' for i in range(1, 5)]
    def rope(r, v):
        """the coil is swung twice, thrown out, the heavy rope runs off and slaps on the ground (only swooshes without a tone of their own: numbers 1 and 2 of the pack whistle)"""
        D = 1.6; y = np.zeros((sec(D), 2)); s = two(nat(SWO % [3, 6, 4][v - 1], U(r, .68, .76), 70, 0), nat(SWO % [4, 5, 5][v - 1], U(r, .66, .74), 70, 0), .6); add(y, s, 0, .34); add(y, pan(nat(SWO % [6, 3, 6][v - 1], U(r, .82, .9), 70, 0), -.4), -4, 0); add(y, pan(nat(SWO % [5, 4, 3][v - 1], U(r, 1.0, 1.12), 90, 0), .35), -3, .17); a = two(nat(CM[[3, 1, 2][v - 1]], U(r, .72, .8), 60, 1.1), nat(CM[[1, 2, 3][v - 1]], U(r, .7, .78), 60, 1.1), .55); add(y, a, -5, .45); add(y, pan(nat(CM[[2, 0, 3][v - 1]], U(r, .88, .98), 90, 1.1), .2), -7, 0)
        run = grains([KR + 'clothBelt.ogg', KR + 'clothBelt2.ogg', KR + 'handleSmallLeather.ogg', KR + 'handleSmallLeather2.ogg'] + CLOTH[:4], r, .55, [(0, 14), (.3, 26), (.55, 10)], (.8, 1.2), 160, 5, .3); add(y, run, -18, .5); t2 = r.uniform(.98, 1.08); add(y, pan(nat(OC + 'OBJBag_CanvasCaseDrop_OS_01.ogg', [.86, .78, .92][v - 1], 50), .12), -5, t2); add(y, pan(nat(GL[v % 2], .85, 60), -.25), -9, t2 + .005); return ends(air(r, y, -16), D, .85)
    one('rope_throw', 3, rope, {'Whoosh, swoosh, swish': 2, 'Whip': 1, 'Rustle': .4, 'Flap': .3, 'Slap, smack': .3}, -24, 3, 117, NOM, fout=.2, dr=2)
    def band(r, v):
        """1: the sterile pack is torn open, the gauze goes round twice. 2: the pouch is unzipped, tape pulled off the roll, pressed down. 3: the sleeve is ripped away, the dressing wrapped and tied. 4: field dressing out of its bag, wrapped"""
        D = [1.75, 1.85, 1.8, 1.7][v - 1]; w = lambda i, lo=.82, hi=1.0: nat(CM[i % 4], U(r, lo, hi), 70, 1.1); y = np.zeros((sec(D), 2)); tear = lambda sp: two(nat(PTR, sp, 90, 0), nat(PTR, sp * 1.07, 90, 0)[sec(.012):], .6); wrap = lambda t, i, g=-1: (add(y, two(w(i), w(i + 1), .55), g, t))
        if v == 1: add(y, tear(U(r, .92, 1.0)), -1, .05); add(y, pan(nat(PLA, U(r, .95, 1.05), 120, 1.2, 3.6, 4.7)[:sec(.6)], .3), -6, 0); wrap(.62, 0); wrap(1.02, 2, -2)
        elif v == 2: add(y, pan(nat(OC + 'OBJBag_KnapsackNylonOpen_OS_01.ogg', U(r, .95, 1.05), 80)[:sec(.62)], -.2), -1, 0); add(y, two(nat(P1, U(r, .9, 1.0), 120, 1.6, .25, 1.05), nat(P3, U(r, .9, 1.0), 120, 1.6, 1.0, 1.36), .5), -4, .55); wrap(1.12, 1, 0)
        elif v == 3: add(y, tear(U(r, .7, .76)), -1, 0); add(y, pan(nat(OC + 'OBJBag_KnapsackNylonOpen_OS_01.ogg', .8, 80)[:sec(.5)], .25), -4, .42); wrap(.82, 1); wrap(1.2, 3, -3)
        else: add(y, pan(nat(OC + 'OBJBag_KnapsackNylonClose_OS_01.ogg', U(r, .95, 1.05), 80)[:sec(.95)], .2), -1, 0); wrap(.72, 2); wrap(1.12, 0, -2)
        return ends(air(r, y, -18), D, .82)
    one('bandage', 4, band, {'Rustle': 1, 'Tearing': 2, 'Zipper (clothing)': 1, 'Crumpling, crinkling': 1.5, 'Rub': .6, 'Shuffle': .4}, -25, 3, 119, NOM, fout=.2, dr=2)
    # ---------------- weapons handling (the Free Firearm Sound Library recorded every lever and magazine) ----------------
    A_, C_, B_ = MT + 'AR-15/D_%d.wav', MT + 'AK-47/C_%d.wav', MT + '1917/B_%d.wav'
    def reload(r, v):
        j = lambda: float(r.uniform(-.03, .03)); cl = lambda: whole(pick(r, CLOTH), 1.0, 200)[:sec(.45)]; g = whole(pick(r, GEARS), 1.0, 220)[:sec(.5)]; q = lambda f, a, b, s=1.0, h=60: sg(f, a, b, h, s, .05, 1.2)
        if v == 1: y = ev(1.8, (q(A_ % 3, 1.42, 1.9), 0, -5, -.1), (cl(), .2, -15, .4), (g, .35, -15, -.4), (q(A_ % 4, .90, 1.55), .62 + j(), -2, .12), (q(A_ % 13, 1.18, 1.75), 1.18 + j(), 0, 0))
        elif v == 2: y = ev(2.0, (q(C_ % 11, .26, .7), 0, -3, -.1), (cl(), .22, -14, .4), (q(C_ % 10, .26, .75), .58 + j(), -2, .1), (q(C_ % 14, .30, .95), 1.02 + j(), -2, 0), (q(C_ % 14, 1.24, 1.8), 1.36 + j(), 0, 0))
        elif v == 3: y = ev(1.75, (q(A_ % 5, 1.28, 1.8), 0, -4, .1), (g, .25, -14, .4), (q(A_ % 2, 2.0, 2.45), .55 + j(), -2, -.1), (cl(), .7, -15, -.4), (q(A_ % 14, .66, 1.25), 1.02 + j(), 0, 0))
        elif v == 4: y = ev(2.05, (q(C_ % 0, .32, .75, .8), 0, -3, .1), (sg(SM + 'Ratchet Muted 2.wav', 0, .5, 200, .7), .42, -10, .3), (cl(), .5, -14, -.4), (cut(KR + 'metalLatch.ogg', speed=.65, hpf=120), .85 + j(), -7, -.2), (q(C_ % 13, .18, .7, .85), 1.22 + j(), 0, 0))
        elif v == 5: y = ev(1.85, (q(C_ % 9, .3, .8), 0, -3, .1), (g, .2, -14, -.4), (q(C_ % 11, .26, .7, .95), .6 + j(), -3, -.1), (cl(), .75, -15, .4), (q(C_ % 6, .3, .85), 1.1 + j(), 0, 0))
        else: y = ev(1.9, (q(A_ % 15, .46, .95), 0, -4, -.1), (cl(), .2, -14, -.4), (q(A_ % 4, .90, 1.55, .92), .58 + j(), -3, .1), (g, .8, -15, .4), (q(A_ % 5, 1.28, 1.8, .95), 1.2 + j(), 0, 0))
        return air(r, y, -13, .3, 1.3)
    one('reload', 6, reload, {'Mechanisms': 1, 'Gears': .5, 'Ratchet, pawl': .5, 'Clatter': .5, 'Click': 1, 'Clicking': 1, 'Latch': 1, 'Gunshot, gunfire': .3, 'Cap gun': .2}, -24, 4, 21, {'Music': 1, 'Speech': 1, 'Drum': .5, 'Machine gun': .7}, fout=.12, dr=3)
    BLT = [(B_ % 10, .28, 1.75), (B_ % 10, 3.90, 5.45), (B_ % 0, .62, 2.1), (B_ % 2, .7, 2.2)]
    def bolt(r, v): f, a, b = BLT[v - 1]; x = sg(f, a, b, 60, 1.0, .15, 1.2); return air(r, ev(len(x) / SR + .2, (x, 0, 0, 0), (whole(pick(r, CLOTH), 1.0, 250)[:sec(.4)], .35, -17, .5), (whole(pick(r, CLOTH), .9, 250)[:sec(.4)], .8, -18, -.5)), -12, .3, 1.3)
    one('bolt', 4, bolt, {'Mechanisms': 1, 'Gears': .5, 'Ratchet, pawl': .5, 'Clatter': .5, 'Click': 1, 'Latch': 1, 'Gunshot, gunfire': .3, 'Cap gun': .2}, -24, 2, 23, fout=.12)
    # ---------------- soldiers ----------------
    STEP = {'Walk, footsteps': 2, 'Run': .5, 'Crunch': .5, 'Rustle': .3, 'Shuffle': .3}; WG = 'unz_0ad-data/public_zip/audio/actor/human/movement/Footsteps/Footstep_Grass_Walking.ogg'
    def walk1(f, k, sp=1.0, hpf=50, gap=.28, L=.46):
        """step number k out of a recording of a man walking"""
        x = hp(take(f, 0, None, 'mix', 1.0), hpf, 1); e = env(x, .002, .03); q = []; i = 0
        while i < len(x) - sec(.3):
            if e[i] > e.max() * .25: q.append(max(0, i - sec(.03))); i += sec(gap)
            else: i += 48
        i = q[k % len(q)]; return fade(vari(norm(x[i:i + sec(L)]), sp), .008, .08)
    def stepg(r, v):
        """one boot in grass: a recorded walk through grass leads, the stalks brush past left and right, soft ground under it"""
        D = .5; y = np.zeros((sec(D), 2)); add(y, pan(walk1(WG, v - 1, U(r, .9, .98)), .04), 0, 0); add(y, two(nat(GR2[v % 5], U(r, .9, 1.05), 160, 1.3), nat(GR2[(v + 2) % 5], U(r, .9, 1.05), 160, 1.3), .85), -11, .012); under(y, nat(GRS[(v + 2) % 5], U(r, .88, .98), 55, 1.0), -10); return ends(air(r, y, -21), D, .75)
    one('step_grass', 8, stepg, STEP, -28, 3, 125, NOM, fout=.1, fin=.006, thr=-10, dr=1)
    CONS = [PM + f'walk_t_concrete_{i}.ogg' for i in (2, 4, 8, 5, 10, 3)] + [LAV + f'warfork-cc0/sounds/world/ft_step{i}.ogg' for i in (2, 1)]
    def steph(r, v):
        """one boot on a hard floor: heel, sole and grit of one recorded step, a dull one under it for the weight"""
        D = .5; y = np.zeros((sec(D), 2)); x = hp(take(CONS[v - 1], ch='mix', speed=U(r, .93, 1.0)), 60, 1); i = onset(x, .1); add(y, fade(norm(x[max(0, i - sec(.01)):][:sec(.46)]), .002, .08), 0, 0); under(y, lp(nat(DIRTS[v % 6], U(r, .85, .95), 60, 1.0), 900, 1), -9); g = two(nat(GRAV[v % 10], U(r, .95, 1.1), 400, 1.3), nat(GRAV[(v + 4) % 10], U(r, .95, 1.1), 400, 1.3), .85); under(y, g, -9, .012); return ends(air(r, eq(eq(y, 400, -7, .8), 3200, 4, .6), -16), D, .75)
    one('step_hard', 8, steph, STEP, -27, 3, 127, NOM, fout=.1, thr=-10, dr=1)
    LND = [OC + f'FEETHmn_Shoe{m}Land_OS_0{i}.ogg' for m in ('Dirt', 'Grass') for i in (1, 2)]; FGT = [OC + f'FGHTImpt_PunchHarder_OS_0{i}.ogg' for i in range(1, 5)] + [OC + f'FGHTImpt_Kick_OS_0{i}.ogg' for i in range(1, 6)]
    def bodyf(r, v):
        """gear rattles as the knees give way, then the trunk hits the ground with everything that hangs on it, an arm follows"""
        D = 1.25; G_ = [OC + f'CLOTHMvmt_MovementWithGear_OS_0{i}.ogg' for i in (3, 4, 1, 2)]; f, sp = [(LUG + 'Land1.ogg', .92), (BASH % 2, .8), (OC + 'OBJBag_ToolBagDrop_OS_01.ogg', .9), (LUG + 'Land1.ogg', .76), (BASH % 1, .74), (OC + 'OBJBag_ToolBagDrop_OS_01.ogg', .72)][v - 1]; sp *= r.uniform(.98, 1.03); t2 = r.uniform(.2, .3); y = np.zeros((sec(D), 2)); h = nat(f, sp, 45)
        g = nat(G_[v % 4], U(r, .9, 1.05), 90); add(y, pan(fade(g[:sec(t2 + .1)], .002, .1), -.25), -12, 0); add(y, pan(h, .06), 0, t2); under(y, lp(nat(OC + f'FGHTImpt_Kick_OS_0{[3, 5, 2, 4, 3, 5][v - 1]}.ogg', U(r, .62, .72), 40, 0), 1100, 1), -4); under(y, nat((DL + GL)[(v * 3) % 4], U(r, .75, .9), 120), -6, .012, .3)
        add(y, pan(nat(pick(r, G_), U(r, .8, .95), 150)[:sec(.5)], -.5), -18, t2 + .06); add(y, pan(lp(nat(pick(r, DRT), U(r, .62, .75), 70), 3000, 1), .45), -9, t2 + r.uniform(.2, .3)); return ends(air(r, y, -16), D, .8)
    one('body_fall', 6, bodyf, {'Thump, thud': 2, 'Slam': .4, 'Whack, thwack': .6, 'Rustle': .4, 'Clatter': .4, 'Walk, footsteps': .3}, -22, 3, 129, dict(NOM, **{'Heart sounds, heartbeat': .7, 'Heart murmur': .7}), fout=.15, dr=3)
    # ---------------- men (recorded voices only; every take is another recording) ----------------
    VO = 'unz_0ad-data/public_zip/audio/actor/human/death/male_death_'; VX = OC + 'VOXMale_Male0'; UV = 'unz_ufoai-sound/0snd_pk3/sound/'; BRE = {k: FS + f'breath/breath_{k}.ogg' for k in ('gasp', 'in', 'out')}
    VOX = {'Groan': 1, 'Screaming': .8, 'Grunt': .5, 'Gasp': .5, 'Wail, moan': .7, 'Sigh': .3, 'Yell': .5, 'Shout': .6, 'Crying, sobbing': .2, 'Male speech, man speaking': .3}; VBAD = {'Music': 1, 'Animal': 1, 'Dog': 1, 'Bow-wow': 1, 'Caw': 1, 'Crow': 1, 'Whoop': .7, 'Laughter': 1, 'Burping, eructation': 1, 'Quack': 1, 'Duck': 1, 'Sheep': 1, 'Bleat': 1, 'Meow': 1, 'Baby cry, infant cry': 1, 'Chicken, rooster': 1, 'Beatboxing': .7, 'Speech synthesizer': 1}
    def man(path, L=None, sp=.96, dn=1.4, thr=.10, t0=0.0):
        """one voice: room noise out, starts with the voice, evened out like a microphone close to the action"""
        x = hp(take(path, t0, None, 'mix', sp), 95, 3); x = denoise(np.pad(x, (sec(.03), sec(.12))), dn, .08, 12); e = env(x, .001, .02); i = int(np.argmax(e > e.max() * thr)); x = norm(x[max(0, i - sec(.002)):]); L = L or (np.where(env(x, .001, .06) > .012)[0].max() / SR + .05); x = comp(x, -20, 2.4, .004, .12); return fade(norm(eq(eq(x, 220, -1.5, .8), 3000, 2.5, .8)[:sec(L)]), .003, min(.18, L / 4))
    def breath(k, sp=1.0, L=.7): x = hp(take(BRE[k], ch='mix', speed=sp), 160, 2); e = env(x, .002, .03); i = int(np.argmax(e > e.max() * .12)); return fade(norm(x[max(0, i - sec(.06)):][:sec(L)]), .09, .22)
    def voice(r, D, lead, *more):
        """the man, what his gear does when he jerks or falls, and the answer of the ground around him"""
        g = lambda L: fade(whole(pick(r, GEARS), U(r, .8, 1.0), 180, 1.5)[:sec(L)], .01, .2); c = lambda L: fade(whole(pick(r, CLOTH), U(r, .8, 1.0), 180, 1.5)[:sec(L)], .01, .2)
        y = ev(D, (lead, 0, 0, 0), (g(.6), .03, -20, -.6), (c(.5), .08, -20, .65), *more); return ends(air(r, y, -9.5, .55, .9), D, .85)
    PAIN = [(VO + '61.ogg', .96), (VO + '60.ogg', .97), (VX + '1Death_OS_01.ogg', 1.0), (VO + '06.ogg', .93), (VO + '59.ogg', 1.0), (VO + '03.ogg', .95), (VX + '1Hurt_OS_01.ogg', .96), (VO + '13.ogg', .93), (VO + '20.ogg', .92), (VX + '2Death_OS_03.ogg', .97)]
    def pain(r, v): f, s = PAIN[v - 1]; x = man(f, None, s * r.uniform(.98, 1.02)); L = len(x) / SR; q = [] if v % 2 else [(breath('gasp' if v % 4 else 'in', U(r, .95, 1.1), .5), L * .9, -15, .1)]; return voice(r, max(.75, L + (.45 if q else .2)), x, *q)
    one('pain', 10, pain, VOX, -21, 2, 31, VBAD, fout=.15, fin=.002, lead=-22, dr=1, thr=-8)
    DEATH = [(VO + '56.ogg', .98), (VO + '57.ogg', .95), (VX + '1Death_OS_03.ogg', 1.0), (VO + '47.ogg', .94), (VO + '36.ogg', .95), (VO + '42.ogg', .96), (VX + '2Death_OS_02.ogg', .98), (VO + '26.ogg', .92), (VO + '27.ogg', .97), (VO + '37.ogg', .92)]
    def death(r, v): f, s = DEATH[v - 1]; x = man(f, None, s * r.uniform(.98, 1.02)); L = len(x) / SR; q = [(breath('out', U(r, .85, 1.0), .8), L * .92, -14, -.1)] if v % 3 != 1 else []; b = [(layer(r, SOFT, (.5, .65), 45, HITL), L * .8, -13, .2), (fade(whole(pick(r, GEARS), .85, 160, 1.5)[:sec(.5)], .003, .2), L * .82, -16, -.4)]; return voice(r, L + .6, x, *q, *b)
    one('death', 10, death, VOX, -20, 2, 33, VBAD, fout=.25, fin=.002, lead=-22, dr=1, thr=-8)
    CRY = [(VO + '46.ogg', .97, None, 0), (VX + '1DeathScream_OS_01.ogg', 1.0, VX + '1Death_OS_02.ogg', -7), (VO + '41.ogg', .96, None, 0), (VO + '49.ogg', .95, None, 0), (UV + 'civilians/civmalehurt01a.ogg', .96, None, 0), (VX + '2DeathScream_OS_01.ogg', .96, VX + '2Death_OS_03.ogg', -8), (VO + '34.ogg', .95, None, 0), (VO + '52.ogg', .94, None, 0)]
    def cry(r, v):
        """calling out, a wheezing breath, and a last moan of the same man where the recording has one"""
        f, s, f2, g = CRY[v - 1]; x = man(f, None, s * r.uniform(.985, 1.015)); L = len(x) / SR; q = [(breath('in' if v % 2 else 'gasp', U(r, .85, .95), .7), L + .02, -14, .05)]; T = L + .75
        if f2: z = man(f2, 1.6, s * .98); q += [(z, L + .55, g, 0)]; T = L + .6 + len(z) / SR
        else: q += [(breath('out', U(r, .8, .9), .9), L + .62, -14, -.05)]; T = L + 1.4
        return voice(r, T + .1, x, *q)
    one('wounded_cry', 8, cry, VOX, -22, 2, 35, VBAD, fout=.3, fin=.002, lead=-22, dr=1, thr=-8)
