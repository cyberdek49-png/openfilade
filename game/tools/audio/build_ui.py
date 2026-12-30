"""Interface sounds: recorded switches, levers, latches, weapon safeties, paper, cloth and radio static, all in the same small command post; the two stings are recorded brass, strings and drums. No beeps, no tones."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_oneshots import *
from orch import tone, drum, timp, orchestra, hz
UI = LAV + 'kenney_uiaudio/Audio/'; BK = LAV + 'bb - Books Paper Writing (Jan 2021)/'; ST1, ST2 = 'deb_supertuxkart-data/usr/share/games/supertuxkart/data/sfx/static-radio.ogg', CD + 'radio/static.ogg'
A_, C_, B_ = MT + 'AR-15/D_%d.wav', MT + 'AK-47/C_%d.wav', MT + '1917/B_%d.wav'
_u = {}
def c(path, L=.12, sp=1.0, lpf=16000, hpf=110, fo=.03, t0=0.0, t1=None, dn=0.0):
    """one small recorded noise"""
    k = (path, sp, t0, t1, hpf, dn); use(path)
    if k not in _u: _u[k] = cut(path, t0, t1, sp, hpf, .2, 'mix', None, dn)
    return fade(norm(lp(_u[k], lpf, 1))[:sec(L)], .0002, min(fo, L * .6))
def post(y, g=-11, dur=.16, sp=2.2, q='SKS:17.3', dr=3):
    """the table in the command post: very short recorded echo, left and right different; soft saturation glues the layers"""
    return sat(norm(pad(verb(norm(y), land(*P(q), dur=dur, pts=((0, 0), (.004, -2), (.02, -7), (.06, -17), (dur, -46)), sp=sp), g), len(y))), dr)
def tap(sp=1.0, L=.1): return c(BK + 'Softcover Tap 1.wav', L, sp, 5000, 55, .05)                # soft finger on a canvas map case
def cl(sp=1.0, L=.3, k=1, h=160): return c(CLOTH[k % len(CLOTH)], L, sp, 12000, h, .12, dn=1.4)
def both(a, b, s=.7): n = max(len(a), len(b)); return two(pad(a, n), pad(b, n), s)
def static(t, L, f=ST1, lo=300, hi=5200, sp=1.0): x = hp(lp(take(f, t, t + L * sp + .02, 'mix', sp), hi, 2), lo, 2)[:sec(L)]; return fade(norm(comp(norm(x), -18, 3, .001, .03)), .0015, .012)
def one_ui(id, make, loud, pk=-5, fout=.03, v=1, kind='ui', br=160, st_=(.2, .7), **k):
    """every interface sound is one take (make -> stereo signal)"""
    if want(id) and (KS is None or v in KS) and not done(id, v): USED.clear(); put(id, v, make(), kind, loud, pk, br, .0003, fout, stereo=st_, hp_hz=30, **k)
FLG = OC + 'CLOTHFlp_FlagFlapping_LOOP_01.ogg'
if __name__ == '__main__':
    one_ui('ui_hover', lambda: post(ev(.09, (tap(1.7, .06), 0, 0), (c(OC + 'MECHSwtch_SwitchSmallOff_OS_02.ogg', .05, 1.1, 9000), .001, -9)), -13, .1, 3.0, dr=1), -38, -12)
    one_ui('ui_click', lambda: post(ev(.17, (c(A_ % 20, .08, .85, 12000), 0, 0), (tap(1.25), .001, -2), (both(c(UI + 'switch28.ogg', .08, .9, 11000), c(OC + 'MECHSwtch_SwitchSmallOn_OS_01.ogg', .08, .9, 11000)), .004, -10))), -31, -7)
    one_ui('ui_tab', lambda: post(ev(.26, (both(c(KR + 'bookFlip1.ogg', .14, .85), c(KR + 'bookFlip2.ogg', .14, .85), .6), 0, -2), (c(BK + 'Hardcover Tap 2.wav', .12, 1.1, 6000, 70), .055, -4), (c(A_ % 19, .06, .8), .057, -10))), -32, -7)
    one_ui('ui_confirm', lambda: post(ev(.34, (c(B_ % 13, .09, .8), 0, -5, -.2), (tap(1.1), .002, -6), (c(C_ % 10, .18, .8, 14000, 90, .06, .27), .085, 0, .12), (tap(.85, .14), .087, -1))), -29, -6)
    one_ui('ui_deny', lambda: post(ev(.4, *[(c(BK + 'Hardcover Tap 2.wav', .15, .62, 3200, 50, .06), t, g - 3) for t, g in ((0, 0), (.12, 1))], *[(both(c(BK + 'Hardcover Tap 1.wav', .15, x, 3600, 60, .06), c(BK + 'Hardcover Taps 1.wav', .15, x * .97, 3600, 60, .06), .9), t, g) for t, g, x in ((.0005, 0, .66), (.1205, 1, .63))], *[(both(c(A_ % 16, .06, .7, 9000), c(A_ % 7, .06, .65, 9000)), t, -11) for t in (0, .12)]), -6, .26, 1.8), -28, -6, .06, st_=(.1, .5), mono=60)
    one_ui('ui_place', lambda: post(ev(.5, (c(TB + 'Good Thunk.wav', .32, .82, 7000, 50, .14), 0, 0), (c(KI + 'impactWood_light_003.ogg', .14, .8), 0, -8), (both(whole(GRAV[3], .9, 150, 1.7, L=.35), whole(DIRTS[2], .8, 90, 1.7, L=.35), .8), .008, -8)), -13), -27, -5)
    one_ui('ui_sell', lambda: post(ev(.75, (both(c(SM + 'Ratchet Muted 2.wav', .36, .85, 14000, 150, .05), c(SM + 'Ratchet Muted 3.wav', .36, .85, 14000, 150, .05), .6), 0, -4), (c(KR + 'metalLatch.ogg', .18, .7), .36, -4, .1), (tap(.75, .16), .362, -2), (both(cl(.9, .3, 1), cl(.95, .3, 3), .8), .39, -8)), -12), -28, -5, .06)
    one_ui('ui_ready', lambda: post(ev(.6, (c(A_ % 12, .22, .85, 15000, 90, .08), 0, 0, -.08), (tap(.9, .14), .001, -5), (both(cl(1.0, .3, 0), cl(1.05, .3, 5), .8), .1, -8), (c(C_ % 7, .12, .9), .24, -8, .25)), -13), -26, -5, .05)
    def alert():
        """a steel rail struck twice, damped by hand, with a burst of static: the alarm of a trench"""
        hit = lambda s, g: tame(norm(c(VSP + 'Anvil_Hit1_v2_Sum.wav', .34, .56 * s, 9000, 90, .06) + .8 * c(VSP + 'BrakeDrum1_Hammer_v2_Sum.wav', .34, .74 * s, 9000, 90, .06)), [(0, 0), (.02, -3), (.09, -12), (.2, -26), (.34, -48)]); k = lambda s: c(LEVER[3], .12, s, 12000, 70)
        return post(ev(.8, (hit(1.0, 0), 0, 0, -.1), (k(.9), 0, -4), (static(30.2, .09), .012, -13, .5), (hit(.985, 0), .27, 0, .1), (k(.95), .27, -4), (static(40.7, .16), .285, -11, -.5)), -9, .3, 1.4)
    VSP = 'gh_vsco2/repo/Percussion/'; one_ui('ui_alert', alert, -23, -4, .08)
    def ping():
        """two knocks with a pencil on the map board, a pin goes in"""
        k = lambda s: norm(mix((c(BK + 'Hardcover Tap 2.wav', .14, s, 6500, 60, .06), 0, 0), (c(PLK[2], .12, s * 1.3, 8000, 120, .05), -3, 0))); return post(ev(.55, (k(1.0), 0, 0, -.12), (c(BK + 'Mech Pencil Click 1.wav', .06, .9), .001, -7), (k(1.12), .12, 1, .12), (c(BK + 'Mech Pencil Click 2.wav', .06, .95), .121, -6), (c(KI + 'impactMetal_light_002.ogg', .14, .8, 12000, 500, .08), .122, -12, .3), (both(c(BK + 'Page Turn 1.wav', .22, .9, 12000, 250, .1, 1.05, 1.5), cl(1.0, .22, 2)), .2, -15)), -11, .22, 1.7)
    one_ui('ui_ping', ping, -24, -5, .08)
    one_ui('ui_radio_on', lambda: post(ev(.34, (c(A_ % 20, .08, .8), 0, -1), (tap(1.1, .07), 0, -7), (both(static(22.3, .13, hi=9000), static(27.9, .13, hi=9000), .5), .035, 0), (both(static(51.4, .12, hi=3600), static(58.2, .12, hi=3600), .6), .165, -13)), -15), -30, -7, .05, kind='ui')
    one_ui('ui_radio_off', lambda: post(ev(.34, (ramp(both(static(66.1, .17), static(71.6, .17), .5), [(0, -4), (.02, 0), (.1, -3), (.17, -22)]), 0, 0), (c(A_ % 19, .06, .75), .18, -4), (tap(1.0, .08), .18, -7)), -15), -30, -7, .04)
    air_ = lambda s, n: fade(norm(cut(OC + f'WHSH_WhooshSmall_OS_0{n}.ogg', speed=s, hpf=150, thr=.05))[:sec(.4)], .01, .15)
    one_ui('ui_pause', lambda: post(ev(.55, (c(TB + 'Good Thunk.wav', .32, .7, 6000, 48, .15), 0, 0), (c(B_ % 6, .2, .62, 11000, 80, .08, .42), .002, -4, -.1), (both(air_(.6, 1), air_(.55, 2)), .02, -14)), -12), -28, -5, .08)
    one_ui('ui_resume', lambda: post(ev(.5, (c(B_ % 1, .2, .75, 13000, 80, .08, .74), 0, -2, .1), (c(TB + 'Good Thunk.wav', .28, .98, 7000, 55, .13), .002, -1), (both(air_(.9, 3), air_(.85, 1)), .02, -13)), -12), -28, -5, .08)
    one_ui('supply_in', lambda: post(ev(.75, (c(WM + 'wood_slam_02.ogg', .34, .62, 8000, 50, .16), 0, 0), (both(c(KI + 'impactPlank_medium_002.ogg', .28, .7, 8000, 55, .13), c(KI + 'impactPlank_medium_004.ogg', .28, .66, 8000, 55, .13)), 0, -3), (c(KR + 'metalLatch.ogg', .16, .8), .16, -7, .3), (both(c(S2 + 'items_01.ogg', .3, .85, 12000, 250, .1), c(OC + 'OBJBag_ToolBagDrop_OS_01.ogg', .3, .9, 12000, 150, .1)), .03, -11), (c(BK + 'Mech Pencil Click 1.wav', .08, .8), .4, -10, -.3)), -12), -28, -5, .1)
    # ------------- small scenes -------------
    flag = lambda t, L, s=.8: src(FLG, t, t + L * s + .05, s, 70)[:sec(L)]
    def whip(L, sp, pts): return ramp(two(flag(2.1, L, sp), flag(9.4, L, sp * .96), .8), pts)
    def taken():
        """the flag runs up and snaps in the wind, the clip locks on the pole, a short ruff on a field drum"""
        S = lambda f, g, t, d=.5: (drum(f'Percussion/Snare2-HitSN_{f}_Sum.wav', d, 1, .2, -.2), t, g); y = ev(2.3, (norm(whip(1.9, .85, [(0, -12), (.1, 0), (.35, -3), (.9, -9), (1.9, -40)])), 0, -3), (layer(r_, SOFT, (.55, .6), 55, HITL), .1, -8), (cl(.6, .4, 0, 90), .09, -3, -.3), (cl(.65, .4, 2, 90), .22, -7, .4), (c(KR + 'metalClick.ogg', .25, .8, 15000, 250, .1), .3, -9, .2), (c(LEVER[1], .3, .9, 12000, 80, .1), .31, -9), S('v3_rr1', -13, .50), S('v3_rr2', -11, .56), S('v5_rr1', -5, .62, .7), (drum('Percussion/BDrumNewhit_v4_rr1_Sum.wav', 1.4, .9, .6, .1), .62, -2)); return sat(comp(norm(pad(verb(y, land(*P('MOS:24.1'), dur=1.1, pts=((0, 0), (.02, -3), (.15, -12), (.5, -28), (1.1, -52)), sp=.8), -10), len(y))), -16, 2, .004, .15), 3)
    r_ = rng(7); one_ui('flag_taken', taken, -19.5, -3, .4, br=192)
    def lost():
        """the rope runs out, the cloth comes down, the pole hits the ground, two muffled drum beats"""
        y = ev(2.6, (norm(whip(1.0, .62, [(0, -4), (.3, 0), (.7, -8), (1.0, -34)])), 0, -7), (both(c(OC + 'CHAINMvmt_ChainsCreepy_OS_01.ogg', .6, 1.0, 12000, 300, .2, .3, 1.2), c(KR + 'handleSmallLeather2.ogg', .5, .7, 12000, 200, .2)), .02, -13), (cl(.45, .5, 1, 70), .42, -2, -.4), (cl(.5, .5, 6, 70), .5, -4, .4), (cut(OC + 'WOODImpt_LargeWoodDrop_OS_01.ogg', speed=.7, hpf=40)[:sec(1.0)], .56, -4, .15), (cut(BF + 'metal_falling_02.ogg', speed=.65, hpf=90)[:sec(.6)], .66, -17, -.4), (drum('VSCO 1 Percussion/drums/bass/bdrum_muted_ff_1.wav', 1.4, .92, .5, .1), .58, -1), (drum('VSCO 1 Percussion/drums/bass/bdrum_muted_mf_1.wav', 1.4, .9, .5, .1), 1.2, -4)); return sat(comp(norm(pad(verb(y, land(*P('ARI:16.0'), dur=1.2, pts=((0, 0), (.02, -3), (.15, -12), (.5, -26), (1.2, -52)), sp=.7), -10), len(y))), -16, 2, .004, .15), 3)
    one_ui('flag_lost', lost, -19.5, -3, .4, br=192)
    def low_():
        """supplies of men run out: a slow double beat of a muffled drum, a switch is thrown, the line crackles"""
        B = lambda t, g, f='ff': (drum(f'VSCO 1 Percussion/drums/bass/bdrum_muted_{f}_1.wav', 1.0, .88, .4, .05), t, g); y = ev(2.4, B(0, 0), B(.3, -4, 'mf'), B(1.0, 0), B(1.3, -4, 'mf'), (both(static(80.3, .5, hi=3000), static(86.9, .5, hi=3000), .7), .02, -22), (both(static(90.3, .6, hi=3000), static(95.9, .6, hi=3000), .7), 1.02, -21), (c(LEVER[4], .3, .8, 12000, 60, .1), 0, -8, .2), (c(LEVER[5], .3, .8, 12000, 60, .1), 1.0, -8, -.2)); return sat(comp(norm(pad(verb(y, land(*P('ARI:16.0'), dur=1.0, pts=((0, 0), (.02, -3), (.15, -12), (.5, -28), (1.0, -52)), sp=.7), -4), len(y))), -16, 2, .004, .15), 3)
    one_ui('ticket_low', low_, -21, -4, .4, st_=(.1, .4), mono=60)
    def victory():
        D = 6.6; L = []; a = .92; T = [a, a + .58, a + 1.16]; r = rng(5); roll = drum('Percussion/Snare2-rollSN_v5_rr1_Sum.wav', a + .02, 1, .03, -.2); L.append((roll * np.interp(np.arange(len(roll)) / SR, [0, a], [.08, 1])[:, None] ** 1.3, 0, -10)); L.append((drum('Percussion/susCymb1-cresc-Short_v1.wav', 3, 1, 1, .3), 0, -14))
        for k in range(12): L.append((timp((2, 'v3'), 'A2', .5), k * a / 12, -23 + 1.1 * k))
        ch = [(('tuba', 'Bb1'), ('bass', 'Bb1'), ('tbn', 'Bb2'), ('tbn', 'D3'), ('tbn', 'F3'), ('horn', 'D4'), ('horn', 'Bb3'), ('tpt', 'F4'), ('cello', 'Bb2')), (('tuba', 'C2'), ('bass', 'C2'), ('tbn', 'C3'), ('tbn', 'E3'), ('tbn', 'G3'), ('horn', 'E4'), ('horn', 'C4'), ('tpt', 'G4'), ('cello', 'C3')), (('tuba', 'D2'), ('bass', 'D2'), ('tbn', 'D3'), ('tbn', 'F#3'), ('tbn', 'A3'), ('horn', 'D4'), ('horn', 'F#4'), ('tpt', 'A4'), ('tpt', 'D5'), ('cello', 'D3'), ('violin', 'F#5'), ('violin', 'D5'), ('viola', 'A4'))]; G = dict(tuba=-7, bass=-9, tbn=-8, horn=-6, tpt=-10, cello=-10, violin=-14, viola=-14)
        for c_, t, d in zip(ch, T, (.44, .44, 1.95)):
            for i, nm in c_: L.append((tone(i, nm, d, .85, .22 if d < 1 else .4, .006), t + float(r.uniform(0, .010)), G[i]))
        for t, q, nm in zip(T, ((2, 'v3'), (2, 'v3'), (3, 'v4')), ('Bb2', 'C3', 'D3')): L += [(timp(q, nm, 1.6), t, -5), (drum('Percussion/BDrumNewhit_v6_rr1_Sum.wav', 1.8, 1, .4, .1), t, -8), (drum('Percussion/Snare2-HitSN_v5_rr2_Sum.wav', .5, 1, .2, -.2), t, -13)]
        L.append((drum('Percussion/cymbal-crash1_ff_rr1.wav', 3.2, 1, 1.4, .3), T[2], -13)); f = T[2] + 2.02
        for k, t in enumerate((f - .48, f - .32, f - .16)): L += [(timp((3, 'v3'), 'D3', .6), t, -13 + 2 * k), (drum('Percussion/Snare2-HitSN_v3_rr1_Sum.wav', .3, 1, .1, -.2), t, -17 + 2 * k)]
        for i, nm in ch[2]: L.append((tone(i, nm, .5, .95, .5, .005), f + float(r.uniform(0, .008)), G[i] + 1))
        L += [(timp((3, 'v4'), 'D3', 2.0), f, -4), (timp((1, 'v3'), 'D2', 2.0), f, -8), (drum('Percussion/BDrumNewhit_v7_rr1_Sum.wav', 2.2, 1, .4, .1), f, -6), (drum('Percussion/cymbal-crash1_ff_rr2.wav', 2.8, 1, 1.4, .3), f, -14)]; return orchestra(D, L, P('MOS:24.1'), -6, -18, bright=4, dur=3.0, t60=2.4)
    one_ui('sting_victory', victory, -16, -2, .8, br=192, maxlim=5, st_=(.1, .4))
    def defeat():
        D = 7.2; L = []; T = [0, 1.55, 3.0, 4.35]; ch = [(('bass', 'D2', -7), ('cello', 'A2', -9), ('cello', 'D3', -10), ('viola', 'F3', -13)), (('bass', 'Bb1', -7), ('cello', 'F2', -9), ('cello', 'Bb2', -10), ('viola', 'D3', -13)), (('bass', 'G1', -6), ('cello', 'G2', -9), ('cello', 'Bb2', -11), ('viola', 'E3', -13)), (('bass', 'D2', -7), ('tuba', 'D2', -12), ('cello', 'D2', -8), ('cello', 'A2', -10), ('tbn', 'D3', -14), ('tbn', 'F3', -16))]
        for c_, t, d in zip(ch, T, (1.5, 1.42, 1.32, 1.35)):
            for i, nm, g in c_: L.append((tone(i, nm, d, .35, .55, .09), max(0, t - .04), g))
        for nm, t, d in (('A3', .5, 1.0), ('G3', 1.55, .62), ('F3', 2.2, .75), ('E3', 3.0, 1.25), ('D3', 4.35, 1.5)): L.append((tone('horn', nm, d, .4, .4, .03), t, -7))
        for t, g in zip(T, (-4, -6, -5, -3)): L += [(drum('VSCO 1 Percussion/drums/bass/bdrum_muted_ff_1.wav', 1.6, 1, .4, .05), t, g), (drum('Percussion/BDrumNewhit_v3_rr1_Sum.wav', 2.0, .9, .4, .1), t, g - 5)]
        L += [(timp((1, 'v3'), 'D2', 2.4), 0, -8), (timp((1, 'v3'), 'D2', 2.6), T[3], -6), (drum('Percussion/gongHit_p.wav', 3.0, .8, 1.5, .3), T[3], -14), (drum('Percussion/susCymb1-cresc-Short_v1.wav', 3.0, .9, 1.4, -.35), T[3] - 1.0, -13), (drum('Percussion/susCymb1-cresc-Short_v1.wav', 3.0, .8, 1.4, .4), T[2] - 1.1, -19)]; return orchestra(D, L, P('ARI:16.0'), -4, -20, bright=8, dur=3.4, t60=2.8)
    one_ui('sting_defeat', defeat, -17, -2.5, 1.0, br=192, maxlim=5, st_=(.1, .4))
