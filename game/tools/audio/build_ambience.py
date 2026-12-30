"""Outdoor beds: stereo field recordings made endless with long cross-fades and layered; the far battle is composed of the finished shots and explosions of this set, heard through kilometres of air (run build_smallarms.py, build_heavy.py and build_explosions.py first).
Every bed has its own odd length, so two of them playing together never repeat in step."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_explosions import *
from loops import *
OM = 'gh_funcoder_omarchy-ambient/repo/sounds/'; RE = 'gh_72F-Studio_rediom-ambient/repo/'; BL = 'gh_rafaelmardojai_blanket/repo/data/resources/sounds/'; WEA = CD + 'environment/weather/'; LU = 'deb_lugaru-data/usr/share/games/lugaru/Sounds/'
def lev(x, g=0.0): return x * lin(-23 + g - lufs(x))
def bed(r, path, n, t0=0.0, t1=None, hpf=70, xf=2.6, speed=1.0):
    """a field recording as an endless stereo sound of exactly n samples"""
    return texture(hp(take(path, t0, t1, 'st', speed), hpf, 2), n, r, (6, 14), xf)
def pair(r, path, n, common=.35, **kw):
    """mono field recording: left and right hear different minutes of it (first and second half), a third stretch is common to both"""
    T = len(take(path)) / SR; f = lambda a, b: mid(bed(r, path, n, T * a, T * b, **kw)); a, b, c = f(0, .5), f(.5, 1), f(.25, .75); return np.stack([a + common * c, b + common * c], 1)
def ceq(x, *pts):
    """EQ of an endless signal, points (Hz, dB)"""
    f = np.fft.rfftfreq(len(x), 1 / SR); g = lin(np.interp(np.log2(np.maximum(f, 5)), np.log2([p[0] for p in pts]), [p[1] for p in pts])); return np.fft.irfft(np.fft.rfft(x, axis=0) * g[:, None], len(x), axis=0)
def gust(x, t=.35):
    """slow level curve of an endless signal, mean 1"""
    n = len(x); f = np.fft.rfftfreq(n, 1 / SR); e = np.fft.irfft(np.fft.rfft(np.abs(x).mean(1)) * np.exp(-(f * t) ** 2 * 5), n); return np.maximum(e / e.mean(), .02)[:, None]
def quiet(y, s=.5):
    """start the file in the middle of the calmest half second, near a zero crossing: no shot or gust may sit on the join"""
    n = len(y); w = sec(s); p = (y ** 2).sum(1); c = np.concatenate([[0], np.concatenate([p, p[:w]]).cumsum()]); i = int(np.argmin(c[w:w + n] - c[:n])) + w // 2; q = np.abs(np.roll(y, -i, axis=0)[:sec(.02)]).sum(1); return np.roll(y, -(i + int(np.argmin(q))), axis=0)
def amb(id, make, loud=-26, st_=(.2, .7), seed=1, dr=0, **kw):
    if not want(id): return
    USED.clear(); r = rng(seed * 31 + sum(map(ord, id))); y = make(r); y = quiet(y - y.mean(0)); q = y / np.sqrt((y ** 2).mean()); e = np.array([np.sqrt((q[i:i + SR] ** 2).mean()) for i in range(0, len(q) - SR, SR)]); print(f'      level range over 1 s windows {20 * np.log10(e.max() / e.min()):.1f} dB, mono fold-down {20 * np.log10(np.sqrt(2) * q.mean(1).std() / q.std()):+.1f} dB'); endless(id, y, loud, 'ambience', None, dr=dr, stereo=st_, thr=-10, ratio=1.6, **kw)
if __name__ == '__main__':
    def field(r):                                              # open country in summer: birds and insects near and far, a little wind in the grass
        n = sec(27.1); a = pair(r, WEA + 'weather_clear/weather_clear_summer.ogg', n, .3, hpf=80); b = pair(r, WEA + 'weather_sunny/weather_sunny_summer.ogg', n, .3, hpf=140); c = pair(r, WEA + 'weather_clear/weather_clear_spring.ogg', n, .25, hpf=160); w = bed(r, OC + 'WINDVege_WindTreesBirdsFlies_LOOP_01.ogg', n); g = bed(r, OM + 'wind.ogg', n, 40, 110, 80); b1 = bed(r, BL + 'birds.ogg', n, 20, 160, 900); return lev(a, 0) + lev(b, -2) + lev(c, -6) + lev(ceq(w, (70, -6), (200, -2), (800, 0), (14000, -2)), -9) + lev(g, -15) + lev(b1, -7)
    amb('amb_field', field)
    def winter(r):                                             # snow storm: the roar, the drift over open ground, wind round a corner
        n = sec(25.3); a = pair(r, WEA + 'WEATHER_SNOWSTORM.ogg', n, .3); b = bed(r, BL + 'wind.ogg', n, 0, None, 80); c = bed(r, RE + 'wind.ogg', n, 0, None, 90); return lev(ceq(a, (60, -3), (120, 0), (900, 1), (3000, 1), (12000, -2)), 0) + lev(b, -6) + lev(ceq(c, (90, 0), (3000, 0), (9000, 2)), -5)
    amb('amb_winter', winter, -25)
    def desert(r):                                             # gusts over open ground, sand hissing along with them
        n = sec(28.7); d = bed(r, LU + 'DesertAmbient.ogg', n, 0, None, 60); g = bed(r, OM + 'wind.ogg', n, 60, 170, 65); e = gust(g, .45); s = pair(r, OC + 'WATRFall_Waterfall_LOOP_01.ogg', n, .2, hpf=2200, speed=1.35) * e ** 1.2; return lev(d, 0) + lev(ceq(g, (60, -6), (110, -2), (250, 0), (1500, 0), (5000, 0)), -8) + lev(s, -23)
    amb('amb_desert', desert, -25.5)
    def forest(r):                                             # birds near and far between the trunks, leaves overhead
        n = sec(23.9); f = pair(r, RE + 'forest.ogg', n, .3, hpf=500); b = bed(r, OM + 'birds.ogg', n, 0, 120, 600); l = pair(r, OC + 'WINDVege_LightWindTreesBirds_LOOP_01.ogg', n, .35, hpf=90); k = bed(r, BL + 'birds.ogg', n, 60, 220, 700); return lev(ceq(l, (90, -8), (300, -3), (1500, 0), (9000, 0)), -9) + lev(f, -2) + lev(b, -4) + lev(k, -6)
    amb('amb_forest', forest)
    def town(r):                                               # wind between empty houses, loose metal and a shutter somewhere, the hum of the world far away
        n = sec(26.7); a = bed(r, RE + 'wind.ogg', n, 0, None, 90); g = pair(r, WEA + 'weather_cloudy/weather_cloudy_winter.ogg', n, .35, hpf=110); h = bed(r, OC + 'AMBUrbn_CityEuroDaytime_LOOP_01.ogg', n, 0, None, 60); y = lev(ceq(a, (90, -5), (200, -2), (900, 1), (6000, 0), (14000, -2)), -4) + lev(pair(r, WEA + 'weather_sunny/weather_sunny_winter.ogg', n, .3, hpf=160), 0) + lev(g, -6) + lev(ceq(h, (60, 0), (500, 0), (2000, -5), (8000, -10)), -17); z = np.zeros((n, 2))
        for k in range(9): s = cut(pick(r, [KR + 'creak1.ogg', KR + 'creak3.ogg', ROR + 'default_creak.wav', OC + 'DOORSlid_SlidingDoorOpen_OS_01.ogg', KI + 'impactPlate_light_001.ogg', KI + 'impactMetal_light_003.ogg', KI + 'impactPlank_medium_001.ogg']), speed=round(float(r.uniform(.5, .8)), 2), hpf=160, thr=.1)[:sec(1.2)]; s = fade(lp(s, 3200, 1), .02, .3); s = verb(pan(s, r.uniform(-.8, .8)), land(*P(pick(r, LAND)), dur=1.0, sp=.7), 0); place(z, s, r.integers(n), lin(-r.uniform(0, 9)))
        return y + z / np.abs(z).max() * .045
    amb('amb_town', town, -26.5)
    def river(r): n = sec(21.7); a = bed(r, OC + 'WATRFlow_River_LOOP_01.ogg', n, hpf=80); b = bed(r, OC + 'WATRFlow_CreekInWoods_LOOP_01.ogg', n, hpf=120); c = bed(r, OM + 'stream.ogg', n, 30, 120, 100); return lev(ceq(a, (80, 0), (500, 1), (4000, -2), (12000, -5)), 0) + lev(b, -2) + lev(ceq(c, (100, 1), (4000, 0), (12000, -4)), -3)
    amb('amb_river', river, -26)
    def night(r):                                              # crickets and frogs in the distance, still air
        n = sec(24.7); c = bed(r, OM + 'crickets.ogg', n, 60, 200, 1200); f = bed(r, OC + 'AMBForst_Night_LOOP_01.ogg', n, hpf=150); s = bed(r, BL + 'summer-night.ogg', n, 0, None, 120); a = pair(r, WEA + 'weather_cloudy/weather_cloudy_autumn.ogg', n, .35, hpf=70); return lev(ceq(c, (1200, 0), (6000, -1), (12000, -4)), -2) + lev(ceq(f, (150, 0), (3000, -2), (9000, -6)), -7) + lev(s, -9) + lev(ceq(a, (70, 0), (400, 0), (2500, -4), (9000, -10)), -5)
    amb('amb_night', night, -27)
    def storm(r):
        """sandstorm: a low rumble that never stops, the howl over the ground, sheets of sand beating on canvas and steel, loose things rattling"""
        n = sec(19.3); a = pair(r, WEA + 'WEATHER_SNOWSTORM.ogg', n, .35, hpf=35, speed=.62); b = pair(r, WEA + 'WEATHER_SNOWSTORM.ogg', n, .25, hpf=70, speed=1.05); d = bed(r, LU + 'DesertAmbient.ogg', n, 0, None, 60); low_ = bed(r, LU + 'DesertAmbient.ogg', n, 0, None, 28, speed=.45); e = gust(b, .5); s = pair(r, OC + 'WATRFall_Waterfall_LOOP_01.ogg', n, .2, hpf=1800, speed=1.2) * e ** 1.6; z = np.zeros((n, 2)); w = gust(b, .25)[:, 0]
        for k in range(1500): i = int(r.integers(n)); x = cut(pick(r, GRAV + DIRTS + GLASSF[:2]), speed=round(float(r.uniform(1.3, 2.4)), 1), hpf=1100)[:sec(.035)]; place(z, pan(fade(x, .0003, .02), r.uniform(-1, 1)), i, lin(-r.exponential(6)) * min(2.5, w[i]) ** 1.5)
        for k in range(16): x = fade(cut(pick(r, SHEET + METALF[:4]), speed=round(float(r.uniform(.6, 1.0)), 2), hpf=220)[:sec(.5)], .001, .3); place(z, pan(lp(x, 4500, 1), r.uniform(-.9, .9)), r.integers(n), lin(-r.uniform(4, 14)))
        return lev(ceq(a, (35, 2), (80, 3), (200, 1), (900, 0), (4000, -3), (12000, -8)), 0) + lev(ceq(low_, (28, 4), (90, 3), (300, -6), (1200, -20)), -2) + lev(b, -4) + lev(d, -5) + lev(s, -13) + lev(z, -15)
    amb('sandstorm_loop', storm, -20, dr=3, mono=60)
    # ---- the battle beyond the horizon -------------------------------------------------------------------------------
    def own(id, v): f = f'{id}_{v}'; use(*json.load(open(REC + f + '.json'))['src']); x = np.load(TAKE + f + '.npy').astype(float); return x / np.abs(x).max()
    def battle(r):
        n = sec(31.3); y = np.zeros((n, 2)); EV = []
        air_ = lambda x, fc: lp(lp(x, fc, 1), fc * 4, 1); at = lambda x, p: pan(mid(x), p) * .75 + x * .45
        for t, id, v, p, g, fc in [(.6, 'expl_far', 1, -.5, 0, 2200), (4.1, 'expl_far', 3, .35, -5, 1300), (7.4, 'far_cannon', 1, -.2, -8, 1500), (8.2, 'far_cannon', 2, -.25, -6, 1500), (10.9, 'expl_far', 5, -.35, -4, 1500), (13.9, 'expl_far', 4, .6, -1, 2400), (18.6, 'expl_far', 6, .1, -6, 1300), (21.3, 'expl_far', 2, -.7, -1, 2000), (24.4, 'far_cannon', 3, .4, -7, 1600), (26.3, 'expl_far', 1, .45, -4, 1700), (27.9, 'expl_far', 3, .55, -7, 1400)]: EV.append((air_(own(id, v), fc), t, p, g))
        def burst(id, nv, k, rpm, fc):
            x = np.zeros((sec(k * 60 / rpm + 2.2), 2))
            for i in range(k): a = vari(own(id, 1 + int(r.integers(nv))), 1 + .02 * float(r.standard_normal())); add(x, a, float(r.normal(0, 1)), max(0, i * 60 / rpm * (1 + .012 * float(r.standard_normal()))))
            return air_(x / np.abs(x).max(), fc)
        for t, a, p, g in ((2.3, ('far_mg', 3, 9, 700, 3000), .75, -7), (3.35, ('far_mg', 3, 6, 700, 3000), .75, -8), (5.8, ('far_rifle', 4, 5, 620, 3500), -.6, -10), (11.3, ('far_mg', 3, 13, 740, 2600), -.65, -7), (12.9, ('far_rifle', 4, 4, 750, 3600), .35, -11), (15.9, ('far_rifle', 4, 7, 620, 4000), .2, -9), (17.1, ('far_rifle', 4, 4, 620, 4000), .25, -10), (19.9, ('far_mg', 3, 8, 480, 3200), .8, -7), (24.0, ('far_mg', 3, 11, 700, 3000), -.4, -8), (25.35, ('far_rifle', 4, 6, 750, 3400), .1, -11), (29.6, ('far_mg', 3, 6, 480, 3000), -.75, -8)): EV.append((burst(*a), t, p, g))
        for i in range(12): id, nv = (('far_rifle', 4), ('far_rifle', 4), ('far_sniper', 2))[i % 3]; EV.append((air_(own(id, 1 + int(r.integers(nv))), float(r.uniform(2200, 4500))), float(r.uniform(0, 31.3)), float(r.uniform(-.9, .9)), float(r.uniform(-18, -10))))
        for x, t, p, g in EV: place(y, at(x, p), sec(t), lin(g))
        y = circ(lambda v: comp(v / np.abs(v).max(), -20, 2.0, .015, .4), y); w = bed(r, RE + 'wind.ogg', n, 0, None, 80); return lev(y, 0) + lev(ceq(w, (80, 0), (600, 0), (6000, -3)), -16)
    amb('amb_battle_far', battle, -23, mono=60)
