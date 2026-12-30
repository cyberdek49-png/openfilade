"""Engines, tracks, rotors, jets, drones, fire, marching, siren, sandstorm: seamless stereo loops, all from recordings."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from loops import *
RR = ROR + 'default_'; MH = [OC + 'MACHMisc_MachineHum_LOOP_01.ogg', OC + 'MACHMisc_MachineHum_LOOP_02.ogg']; UH = 'gh_FGMEMBERS_UH-60/repo/Sounds/'; EC = 'gh_FGMEMBERS_ec135/repo/Sounds/'; KA = 'gh_FGMEMBERS_Ka-50/repo/Sounds/'; F16 = 'gh_NikolaiVChr_f16/repo/Sounds/GEED/'; FGC = 'deb_flightgear-data-base/usr/share/games/flightgear/Aircraft/c172p/Sounds/'
SUB = [OC + 'TRNSbwy_SubwayPassbyExit_OS_01.ogg', OC + 'TRNSbwy_SubwayPassbyEnter_OS_01.ogg']; FP = 'gh_rafaelmardojai_blanket/repo/data/resources/sounds/fireplace.ogg'; MF = 'deb_minetest-data/usr/share/games/minetest/games/minetest_game/mods/fire/sounds/'; SAW = 'deb_cube2-data/usr/share/games/cube2/packages/sounds/audioaugust/chainsaw/'
SRV = [OC + 'MOTRSrvo_Servo_OS_01.ogg', OC + 'MOTRSrvo_Servo_OS_02.ogg']; GENM = OC + 'MACHMisc_MachineGeneric_LOOP_01.ogg'
ENG = {'Engine': 1, 'Heavy engine (low frequency)': 1.5, 'Medium engine (mid frequency)': 1, 'Truck': 1.2, 'Vehicle': .4, 'Idling': 1, 'Motor vehicle (road)': .7, 'Tractor': 1, 'Bus': .4}; BADL = {'Music': 1, 'Aircraft': .5, 'Helicopter': .7, 'Speech': 1, 'Synthesizer': 1, 'Drum': .5, 'Machine gun': 1, 'Fixed-wing aircraft, airplane': .4, 'Lawn mower': .4, 'Boat, Water vehicle': .5, 'Frog': 1, 'Fart': 1, 'Propeller, airscrew': .5, 'Snoring': 1, 'Train': .5}
def eng(core, sp, hum, hsp, D, g=(0, -4), low=None, place_=('MOS:24.1', -13), extra=None):
    """diesel: one recording is the engine (middle), a real stereo recording of a running generator set is its body and exhaust around it, low = (file, speed, dB) deepest layer, then the echo of an open place"""
    def mk(r):
        n = sec(D); y = st(tex(r, n, core[0], speed=sp * r.uniform(.97, 1.03), seg=(.35, .9), xf=.06)) * lin(g[0])
        for c in core[1:]: y = y + st(tex(r, n, c, speed=sp * r.uniform(.97, 1.03), seg=(.3, .8), xf=.06)) * lin(g[0] - 3)
        y = y + tex(r, n, hum, speed=hsp * r.uniform(.96, 1.04), ch='st') * lin(g[1])
        if low: y = y + st(circ(lambda x: lp(x, 170), tex(r, n, low[0], speed=low[1]))) * lin(low[2])
        if extra: y = y + extra(r, n)
        return around(y, place_[0], place_[1])
    return mk
def wob(x, r, amt=.035):
    """the pilot corrects: the motors go up and down a little, never evenly; the loop stays endless"""
    n = len(x); t = np.arange(n) / n; d = sum(r.uniform(.4, 1) / k ** .5 * np.sin(2 * np.pi * (k * t + r.random())) for k in (2, 3, 5, 8, 13)); d = d / np.abs(d).max() * amt; p = np.cumsum(1 + d - d.mean()) - 1; p = p * n / (p[-1] + 1); i = np.floor(p).astype(int); g = (p - i)[:, None]; X = st(x); return X[i % n] * (1 - g) + X[(i + 1) % n] * g
if __name__ == '__main__':
    loop('engine_tank_idle', eng([RR + 'diesel_idle.wav'], .74, MH[0], .82, 8.0, (0, -2), (NP + 'hevidle.wav', .85, -3)), -24, ENG, bad=BADL, prof=(-11, -5, -6, -8, -9, -10, -13, -16, -20))
    loop('engine_tank_move', eng([RR + 'diesel_medium.wav', RR + 'diesel_high.wav'], .66, MH[1], 1.12, 7.5, (0, -1), (NP + 'hevidle.wav', 1.2, -2), extra=lambda r, n: wide(r, n, ROR + 'default_turbo.wav', speed=.6, hpf=900) * lin(-17) if 0 else 0), -20.5, ENG, bad=BADL, prof=(-10, -5, -5, -7, -8, -10, -12, -15, -19), dr=5)
    loop('engine_ifv_move', eng([RR + 'diesel_high.wav', RR + 'diesel_force.wav'], .86, MH[0], 1.35, 7.0, (0, -2), (NP + 'hevidle.wav', 1.5, -5)), -21.5, ENG, bad=BADL, prof=(-15, -8, -5, -6, -8, -9, -11, -14, -18), dr=5)
    loop('engine_truck', eng([RR + 'diesel_low.wav', RR + 'diesel_idle.wav'], .98, MH[1], .95, 7.0, (0, -4), (NP + 'hevidle.wav', 1.1, -7)), -23, dict(ENG, Truck=2), bad=BADL, prof=(-16, -7, -6, -6, -7, -9, -12, -15, -19))
    def light(r): n = sec(6.5); y = st(tex(r, n, OC + 'VEHCar_CarEngineSlow_LOOP_01.ogg', speed=1.25 * r.uniform(.96, 1.04))) + st(tex(r, n, OC + 'VEHCar_CarEngineHigh_LOOP_01.ogg', speed=.8)) * .45 + st(tex(r, n, RR + 'car_idle.wav', speed=1.3, seg=(.3, .8), xf=.05)) * .5 + tex(r, n, MH[0], speed=1.7, ch='st', hpf=120) * .45; return around(y, 'AK:31.1', -13)
    loop('engine_light', light, -24, dict(ENG, Car=1.5, **{'Accelerating, revving, vroom': .7}), bad=dict(BADL, **{'Motorboat, speedboat': .5}), prof=(-18, -8, -6, -6, -7, -9, -12, -15, -19))
    loop('engine_digger', eng([RR + 'diesel_medium.wav', RR + 'diesel_low.wav'], .88, MH[1], 1.25, 7.0, (0, -3), (NP + 'hevidle.wav', 1.3, -6), extra=lambda r, n: (sides(r, n, SRV[0], SRV[1], speed=.9, hpf=200, t0=.4, flat=.4) * lin(-12) + wide(r, n, FGC + 'flaps-motor.wav', t0=.6, t1=5.6, speed=.8, hpf=250) * lin(-13)) * swing(n, r, SUB[1], hi=.5, depth=1.3)), -22.5, ENG, bad=BADL, prof=(-14, -7, -6, -7, -8, -9, -11, -14, -18), dr=5)
    def hyd(r):
        """hydraulic drive: electric motors under load, the pump unit behind them, oil hissing through the valves"""
        n = sec(6.0); y = sides(r, n, SRV[0], SRV[1], hpf=60, speed=.78 * r.uniform(.96, 1.04), t0=.4, flat=.4, seg=(.6, 1.5), xf=.12) + wide(r, n, FGC + 'flaps-motor.wav', t0=.6, t1=5.6, speed=.58, hpf=90) * .4 + st(tex(r, n, GENM, speed=1.0, hpf=40)) * .6 + wide(r, n, OC + 'MACHInd_Hydraulic_OS_01.ogg', hpf=1200, t0=.3, t1=3.2) * .18; return around(y, 'SKS:17.3', -13)
    loop('hydraulics', hyd, -26, {'Mechanisms': 1, 'Engine': .5, 'Vehicle': .3, 'Power tool': .8, 'Tools': .5, 'Pump (liquid)': .8, 'Medium engine (mid frequency)': 1, 'Hydraulic': 1, 'Drill': .4, 'Power windows, electric windows': .8}, bad={'Music': 1, 'Speech': 1, 'Synthesizer': 1, 'Siren': 1}, steady=6, prof=(-22, -12, -8, -6, -7, -8, -10, -12, -15), even=True)
    def turret(r):
        """turret drive: electric motor and gear teeth"""
        n = sec(4.6); y = st(tex(r, n, FGC + 'flaps-motor.wav', t0=.6, t1=5.6, speed=.55 * r.uniform(.95, 1.05), hpf=70)) + sides(r, n, OC + 'MOTRSrvo_Servo_OS_02.ogg', OC + 'MOTRSrvo_Servo_OS_01.ogg', hpf=150, speed=.7, t0=.6, flat=.4) * .7 + st(tex(r, n, GENM, speed=1.3, hpf=50)) * .5; g = np.zeros((n, 2)); N = round(4.6 * r.uniform(20, 26))
        for i in range(N): s = cut(KI + f'impactMetal_light_00{r.integers(5)}.ogg', speed=.7, hpf=400)[:sec(.05)]; place(g, pan(fade(s, .0003, .03), r.uniform(-.5, .5)), (i + r.normal(0, .06)) / N * n, lin(r.normal(-3, 2)))
        return around(y + g / np.abs(g).max() * .10, 'SKS:17.3', -13)
    loop('turret_loop', turret, -26, {'Mechanisms': 1.5, 'Gears': 1, 'Engine': .5, 'Vehicle': .3, 'Tools': .5, 'Power tool': .6, 'Medium engine (mid frequency)': 1, 'Drill': .4, 'Power windows, electric windows': .8}, bad={'Music': 1, 'Speech': 1, 'Synthesizer': 1}, steady=8, prof=(-24, -13, -8, -6, -7, -9, -11, -14, -18), even=True)
    PLT = [OC + f'METLImpt_MetalHitSurface_OS_0{i}.ogg' for i in range(1, 6)] + [OC + f'METLImpt_MetalObjDrop_OS_0{i}.ogg' for i in range(1, 5)] + nums(KI + 'impactPlate_light_00', 0, 4) + nums(KI + 'impactPlate_medium_00', 0, 4)
    def trk(r):
        """running gear: loose steel rattling and rolling on steel (recorded), under it the single links left and right, dry pins that squeal, stones"""
        D = 6.6; n = sec(D); y = wide(r, n, UH + 'rattling_inside.wav', hpf=50, speed=r.uniform(.85, 1.05), seg=(1.5, 3)) + sides(r, n, SUB[0], SUB[1], hpf=110, speed=r.uniform(.72, .9), t0=9, t1=20) * .5 + wide(r, n, OC + 'TRNElec_TrainPassby_OS_01.ogg', t0=2, t1=11, hpf=60, speed=.8, flat=.6) * .4 + st(tex(r, n, GENM, speed=1.2, hpf=40)) * .35; g = np.zeros((n, 2))
        for side, N in ((-1, round(D * r.uniform(15, 17))), (1, round(D * r.uniform(17.5, 19.5)))):
            for k in range(N): s = cut(pick(r, PLT), speed=round(float(r.uniform(.42, .8)), 2), hpf=130); s = tame(s[:sec(.14)], [(0, 0), (.006, -3), (.02, -11), (.05, -23), (.14, -46)]); place(g, pan(fade(s, .0003, .04), side * r.uniform(.35, .8)), (k + r.normal(0, .2)) / N * n, lin(r.normal(-5, 4)))
        q = np.zeros((n, 2)); SQ = [KR + 'creak1.ogg', KR + 'creak2.ogg', KR + 'creak3.ogg', ROR + 'default_creak.wav']
        for k in range(9): s = cut(pick(r, SQ), speed=round(float(r.uniform(.8, 1.7)), 2), hpf=700, thr=.1)[:sec(.5)]; place(q, pan(fade(s, .03, .2), r.uniform(-.9, .9)), r.integers(n), lin(r.uniform(-9, 0)))
        gr = np.zeros((n, 2))
        for k in range(int(D * 60)): s = cut(pick(r, GRAV + DIRTS), speed=round(float(r.uniform(.8, 1.5)), 1), hpf=500)[:sec(.09)]; place(gr, pan(fade(s, .0005, .05), r.uniform(-1, 1)), r.integers(n), lin(-r.exponential(6)))
        z = lambda v, d: v / np.sqrt((v ** 2).mean()) * .1 * lin(d); return around(z(y, 0) + z(g, -7) + z(q, -15) + z(gr, -9), 'AK:31.0', -13)
    loop('tracks', trk, -22.5, {'Vehicle': .6, 'Clatter': 1, 'Rattle': 1, 'Mechanisms': .7, 'Engine': .4, 'Tractor': 1, 'Truck': .8, 'Gears': .5, 'Train': .2, 'Clickety-clack': .3}, K=4, bad=dict(BADL, Train=0, Clapping=1, Drum=1, **{'Musical instrument': 1}), prof=(-14, -8, -7, -7, -8, -9, -10, -12, -15), dr=6)
    HEL = {'Helicopter': 2, 'Aircraft': .3, 'Vehicle': .1}; HB = {'Music': 1, 'Speech': 1, 'Machine gun': 1, 'Fixed-wing aircraft, airplane': .4, 'Synthesizer': 1}
    LY = UH + 'lynx_rotor_highspeed.wav'; TL = (EC + 'turbine_idle_out_L.wav', EC + 'turbine_idle_out_R.wav')
    def slap(r, n, f, sp, g, fc=150): x = tex(r, n, f, speed=sp, seg=(1.2, 2.4)); return st(circ(lambda q: lp(q, fc), x)) * g
    def heli(r): n = sec(8.0); y = st(tex(r, n, LY, t0=.5, speed=r.uniform(.96, 1.04), seg=(1.5, 3))) + sides(r, n, EC + 'ec_rotor_out.wav', LY, speed=1.0, hpf=250, seg=(1, 2.2)) * .45 + sides(r, n, *TL, hpf=500) * .22 + slap(r, n, UH + 'fast_rotor_bass.wav', 1.0, .7); return around(y, 'MOS:24.1', -11)
    loop('heli_loop', heli, -19.5, HEL, bad=HB, prof=(-12, -6, -6, -7, -8, -9, -11, -14, -18), dr=5)
    def heavy(r): n = sec(9.0); y = st(tex(r, n, UH + 'main_rotor_idle_power_loop.wav', speed=r.uniform(.8, .88), seg=(1.5, 3))) + sides(r, n, LY, UH + 'main_rotor_idle_power_loop.wav', speed=.76, hpf=180, seg=(1.2, 2.6), t0=.5) * .5 + st(tex(r, n, KA + 'rotor-loop-in.wav', speed=.85, seg=(1, 2.2))) * .5 + sides(r, n, *TL, hpf=350, speed=.8) * .2 + slap(r, n, UH + 'fast_rotor_bass.wav', .72, 1.0, 110); return around(y, 'ARI:16.0', -10, .6)
    loop('heli_heavy_loop', heavy, -18.5, HEL, bad=HB, prof=(-8, -4, -6, -8, -9, -11, -13, -16, -21), dr=6)
    def jet(r):
        """fast jet overhead: four recordings of real jets close by, brought to one level, left and right different aircraft, a slowed copy as the deep roar of the nozzle"""
        n = sec(7.0); k = dict(flat=.35, seg=(.7, 1.5), xf=.2, hpf=40); y = sides(r, n, JETS[0], JETS[1], tex(r, n, JETS[3], t0=.4, t1=4.8, speed=r.uniform(.95, 1.05), **k), .9, speed=r.uniform(.94, 1.0), **k) + sides(r, n, JETS[2], JETS[0], speed=.86, **k) * .4 + st(tex(r, n, JETS[0], speed=.5, **k)) * .45; return around(y, 'ARI:16.0', -12, .6)
    loop('jet_loop', jet, -18, {'Jet engine': 1.5, 'Aircraft': 1, 'Fixed-wing aircraft, airplane': 1, 'Aircraft engine': 1.3}, bad={'Music': 1, 'Speech': 1, 'Helicopter': .5, 'Train': .7, 'Ocean': 1, 'Waves, surf': 1, 'Wind': .5}, prof=(-13, -8, -6, -6, -7, -8, -9, -12, -16), dr=5)
    FI = {'Fire': 2, 'Crackle': 1, 'Campfire': 1}; FB = {'Music': 1, 'Rain': 1, 'Rain on surface': 1, 'Speech': 1, 'Vehicle': .3, 'Wind': .4, 'Waves, surf': .7, 'Raindrop': .7}
    def fire(r): n = sec(12.0); a = tex(r, n, FP, speed=r.uniform(.93, 1.03), hpf=70, ch='st', seg=(3, 7), xf=.3); return a + wide(r, n, MF + 'fire_small.ogg', hpf=60, seg=(1.5, 4), xf=.3) * .3
    loop('fire_loop', fire, -25.5, FI, bad=FB, prof=(-22, -13, -10, -10, -9, -9, -8, -8, -9), am=.35, dr=2)
    def bigfire(r):
        """a wreck burns: ONE stream of crackles from a recorded fire, a little slower than it was (several streams on top of each other sound like rain); its hardest cracks once more, slower still, left and right: beams that burst; below 300 Hz the roar of another recorded fire"""
        n = sec(12.0); a = st(tex(r, n, FP, t1=14.8, speed=r.uniform(.80, .86), hpf=55, seg=(3, 7), xf=.3)); q = circ(lambda x: lp(x, 300, 2), wide(r, n, MF + 'fire_large.ogg', hpf=40, speed=.7, seg=(2, 5), xf=.3)); x = mid(src(FP, hpf=300)); e = env(x, .0005, .01); C = []
        while len(C) < 9: i = int(np.argmax(e)); C.append(x[max(0, i - sec(.004)):i + sec(.12)]); e[max(0, i - sec(.2)):i + sec(.2)] = 0
        g = np.zeros((n, 2))
        for k in range(14): place(g, pan(fade(norm(vari(C[int(r.integers(9))], float(r.uniform(.45, .8)))), .0005, .09), r.uniform(-.9, .9)), int(r.integers(n)), lin(r.uniform(-11, 0)))
        return around(a + q * .7 + g * np.abs(a).max() * .5, 'MOS:24.1', -10)
    loop('fire_big_loop', bigfire, -21, FI, K=4, bad=FB, prof=(-10, -6, -7, -11, -14, -14, -11, -8, -9), am=.45, dr=3)
    CONC = [OC + f'FEETHmn_ShoeConcreteWalk_OS_0{i}.ogg' for i in range(1, 6)] + [PM + f'walk_t_concrete_{i}.ogg' for i in (2, 3, 4, 5, 8, 6)]; DRT = [OC + f'FEETHmn_ShoeDirtWalk_OS_0{i}.ogg' for i in range(1, 6)] + DIRTS; GRS = [OC + f'FEETHmn_ShoeGrassWalk_OS_0{i}.ogg' for i in range(1, 6)] + [PM + f'walk_grass/walk_grass_{i}.ogg' for i in (1, 3, 4, 5, 6)]; CLO = [OC + f'CLOTHMvmt_MovementWithGear_OS_0{i}.ogg' for i in range(1, 5)] + [KR + 'clothBelt.ogg', KR + 'beltHandle2.ogg', KR + 'handleSmallLeather.ogg']
    _f = {}
    def step(f, speed, hpf=60, L=.45):
        """one cleaned footstep around its strongest moment"""
        use(f)
        if f not in _f: x = hp(take(f, ch='mix'), hpf, 3); _f[f] = norm(denoise(np.pad(x, (sec(.02), sec(.05))), 1.7))
        x = _f[f]; e = env(x, .001, .02); i = int(np.argmax(e > e.max() * .16)); return fade(vari(x[max(0, i - sec(.02)):], speed)[:sec(L)], .003, .1)
    def march(layers, men=9):
        """a section on the march: every man has his own place in the picture, weight, boots and distance"""
        def mk(r):
            D = 9.6; n = sec(D); y = np.zeros((n, 2)); N = 18; ps = np.linspace(-.85, .85, men); r.shuffle(ps)
            for m in range(men):
                ph = r.normal(0, .055); g = -1.5 * m + r.uniform(-1, 1); sp = r.uniform(.85, 1.0); fc = 13000 / (1 + .35 * m)
                for k in range(N):
                    t = k / N * D + ph + r.normal(0, .013)
                    for files, gl, (a, b) in layers: s = step(pick(r, files), round(float(sp * r.uniform(a, b)), 3)); place(y, pan(lp(s, fc, 1), ps[m] + .06 * (-1) ** k), sec(t % D), lin(g + gl + r.normal(0, 1.5) - (1.5 if k % 2 else 0)))
                for k in range(4): s = cut(pick(r, CLO), speed=round(float(r.uniform(.85, 1.15)), 2), hpf=300, thr=.1)[:sec(.5)]; place(y, pan(fade(s, .01, .2), ps[m]), r.integers(n), lin(g + r.uniform(-21, -13)))
            return around(y, 'SKS:19.0', -15)
        return mk
    WLK = {'Walk, footsteps': 2, 'Run': 1, 'Shuffle': .4, 'Crunch': .3}; WB = {'Music': 1, 'Speech': 1, 'Horse': 1, 'Clip-clop': 1, 'Machine gun': 1, 'Gunshot, gunfire': .7, 'Rain': .5, 'Applause': 1, 'Clapping': .7, 'Drum': .7, 'Firecracker': 1, 'Heart sounds, heartbeat': .5}
    loop('march_grass', march([(DRT, -4, (.8, .95)), (GRS, 0, (.85, 1.0))]), -26, WLK, bad=WB, prof=(-24, -13, -9, -8, -8, -9, -10, -11, -13), am=.3, dr=3)
    loop('march_road', march([(CONC, 0, (.85, 1.0)), (GRAV, -10, (.85, 1.0))]), -25, WLK, bad=WB, prof=(-24, -12, -8, -7, -8, -9, -11, -12, -15), am=.3, dr=3)
    BUZ = {'Buzz': 1, 'Aircraft': 1, 'Propeller, airscrew': 1.3, 'Engine': .5, 'Vehicle': .3, 'Light engine (high frequency)': 1, 'Fixed-wing aircraft, airplane': .8, 'Helicopter': .3}
    F7, F53 = FPV + 'fpv7/fpv_72_1.wav', FPV + 'fpv5/fpv_53_%d.wav'
    def drone(r, s=.7, far=-6):
        """FPV drone: close recording of a 7 inch racing drone, played slower for a heavy one; the flight of another one, recorded from the ground, gives body and air"""
        n = sec(8.0); a = tex(r, n, F7, t0=0, t1=5.0, speed=s * r.uniform(.97, 1.03), ch='st', hpf=90, seg=(1.0, 2.4)); b = tex(r, n, F53 % 6, t0=48, t1=56, speed=.9, ch='st', hpf=110, seg=(1.5, 3), dn=1.5); return around(wob(a, r) + b * lin(far), 'MOS:24.1', -13)
    loop('drone_buzz', drone, -23, BUZ, bad={'Music': 1, 'Synthesizer': 1, 'Speech': 1, 'Buzzer': .5, 'Drill': 1, 'Tools': 1, 'Power tool': 1, 'Blender': 1, 'Mains hum': 1}, prof=(-30, -16, -10, -8, -8, -8, -7, -9, -14), dr=4, stereo=(.3, .65))
    def oneway(r):
        """one-way attack drone: loud raspy two-stroke with a wooden propeller, like a moped in the sky"""
        n = sec(8.0); y = st(tex(r, n, SAW + 'attack.ogg', t0=.4, t1=5.8, speed=r.uniform(.56, .64), hpf=60)) + sides(r, n, FPV + 'no_drone/grass_trimmer_3.wav', FPV + 'no_drone/grass_trimmer_4.wav', t0=20, t1=32, speed=.72, hpf=90, seg=(1.2, 2.6)) * .8 + st(tex(r, n, SAW + 'idle.ogg', t0=1.2, t1=6.6, speed=.8, hpf=60)) * .35; return around(y, 'MOS:24.1', -10, .6)
    loop('oneway_loop', oneway, -20.5, {'Motorcycle': 1, 'Engine': 1, 'Lawn mower': .8, 'Chainsaw': .5, 'Vehicle': .4, 'Light engine (high frequency)': .7, 'Medium engine (mid frequency)': 1, 'Aircraft': .5, 'Propeller, airscrew': .8, 'Motorboat, speedboat': .2}, bad={'Music': 1, 'Synthesizer': 1, 'Speech': 1}, prof=(-18, -8, -5, -6, -7, -9, -11, -14, -18), dr=6)
    def siren(r):
        """air raid siren: one whole wail of the recording (rise, hold, fall to silence) close by, two more of them far away in other parts of the town"""
        n = sec(11.1); w = lambda sp: fade(src(UN + 'nuke_long.mp3', .2, 11.32, sp, 90)[:n], .15, .3); y = np.zeros((n, 2)); place(y, pan(w(1.0), -.2), 0); place(y, pan(lp(w(1.045), 2400, 1), .85) * .42, sec(4.2)); place(y, pan(lp(w(.955), 1500, 1), -.9) * .3, sec(7.3)); return around(y, 'MOS:24.1', -7, .5, -.5, 1.2)
    loop('nuke_siren', siren, -20, {'Siren': 1, 'Civil defense siren': 1}, bad={'Music': .5, 'Speech': .5}, dr=2, stereo=(.3, .7), steady=None)
