"""Buildings, walls, glass, wood, trees and falling debris: recorded stones, planks, sheets, panes and beams by the hundred, spread across the picture, on the slowed-down bass of recorded blasts for the weight."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_impacts import *
CG = CD + 'smash_success/glass/smash_success_glass'; CW = CD + 'smash_success/window/window_smash_success.ogg'; UW = 'unz_ufoai-sound/0snd_pk3/sound/misc/breakwood0%d.ogg'; WF = OC + 'WATRFall_Waterfall_LOOP_01.ogg'; ZC = 'unz_0ad-data/public_zip/audio/'
def chunk(r, s=.4, L=1.6, g=0):
    """a heavy piece of masonry hits the ground: slowed stone impacts left and right, the weight from a slowed blast"""
    y = base(L); T = [(0, 0), (.02, -1), (.07, -6), (.18, -14), (.4, -25), (.9, -42), (1.6, -60)]; f = lambda F: tame(cut(pick(r, F), speed=round(float(s * r.uniform(.8, 1.25)), 2), hpf=40)[:sec(L)], T)
    add(y, two(f(ROCKB + MINING), f(ROCKB + ROCK), .6), 0); add(y, f(MINING), -1); add(y, low(P(pick(r, S6)), .13 * r.uniform(.85, 1.3), L, 110, [(0, 0), (.1, -3), (.3, -12), (.7, -28), (1.5, -50)]), 0); return norm(y) * lin(g)
def dust(r, D, pts, hpf=260, lpf=7000):
    """the cloud: recorded falling water far down in the mix reads as fine rubble and air"""
    return ramp(lp(hp(noisepair(r, [(WF, 0, 42, float(r.uniform(.8, 1.1)), 0)], D, .3), hpf), lpf, 1), pts)
def finish(y, D, pts, prof, am=.5, dr=7, thr=-17, ratio=2.4): y = match(norm(y), prof, am, 10, -12); y = comp(norm(y), thr, ratio, .006, .18); return ramp(sat(norm(y), dr), pts)
CRASH = {'Explosion': .7, 'Smash, crash': 1, 'Breaking': 1, 'Crushing': 1, 'Rumble': .7, 'Eruption': .6, 'Burst, pop': .3, 'Thunder': .3, 'Boom': .4, 'Avalanche': 1, 'Clatter': .4}
def rubble(r, D, c, sp, hpf, amp=7, files=None, L=1.2): return grains(files or ROCK + FALL + ROCKB, r, D, c, sp, hpf, amp, L)
if __name__ == '__main__':
    BIGC = [('bl', .74, 'b1', .8), ('b1', .72, 'b3', .8), ('b3', .7, 'bl', .66), ('b2', .75, 'bl', .7)]
    def big_(r, v):
        D = [5.8, 5.2, 6.4, 5.6][v - 1]; pk_ = r.uniform(.8, 1.4); y = base(D); a, sa, b, sb = BIGC[v - 1]; add(y, norm(bod(a, sa, b, sb, D * .9)), -2, .02); add(y, norm(rubble(r, D, [(0, 16), (pk_, 58), (D * .5, 30), (D * .72, 11), (D * .9, 1)], (.32, .7), 60, 6)), 0); add(y, norm(rubble(r, D, [(0, 20), (pk_, 90), (D * .5, 60), (D * .8, 16), (D * .93, 1)], (.65, 1.35), 260, 8)), -4)
        for t in np.sort(r.uniform(.05, D * .62, 9)): add(y, chunk(r, r.uniform(.28, .5)), -3 - r.exponential(3) - 4 * (t > D * .45), t)
        add(y, grains(METALF + PLK + WBR + GLASSF, r, D, [(0, 5), (pk_, 11), (D * .6, 4), (D * .9, .3)], (.5, 1.0), 160, 7), -11); add(y, tame(cut(pick(r, WCR), speed=.5, hpf=60)[:sec(1.6)], [(0, 0), (.6, -4), (1.6, -40)]), -7, 0); add(y, dust(r, D, [(0, -18), (pk_, 0), (D * .5, -5), (D * .8, -18), (D, -44)]), -13); add(y, near_echo(r, y, D, -14, .6, .3)); return finish(y, D, [(0, 0), (D * .45, 0), (D * .7, -9), (D * .88, -22), (D, -48)], (-8, -5, -6, -8, -10, -11, -13, -15, -19))
    go('collapse_big', 4, big_, 'oneshot', CRASH, 3, 51, loud=-13.3, br=192, fout=.5, stereo=(.1, .4))
    def small_(r, v):
        D = [2.9, 3.3, 3.0, 3.5][v - 1]; y = base(D); add(y, norm(bod(*[('cr', .95, 'bl', 1.15), ('bl', 1.2, 'b2', 1.1), ('mp', .8, 'cr', 1.05), ('b3', 1.15, 'v2', .9)][v - 1], D * .8)), -4, .01); add(y, norm(rubble(r, D, [(0, 46), (.35, 58), (D * .5, 20), (D * .85, 1)], (.42, .85), 80, 6)), 0); add(y, norm(rubble(r, D, [(0, 30), (.4, 90), (D * .6, 34), (D * .9, 1)], (.8, 1.55), 330, 8)), -4)
        for t in np.sort(r.uniform(0, D * .5, 5)): add(y, chunk(r, r.uniform(.4, .65), 1.2), -4 - r.exponential(3), t)
        add(y, grains(WBR + PLK + METALF, r, D, [(0, 10), (.5, 9), (D * .7, 1)], (.6, 1.1), 180, 7), -10); add(y, dust(r, D, [(0, -14), (.3, 0), (D * .5, -9), (D, -44)]), -14); add(y, near_echo(r, y, D, -14, .7, .2)); return finish(y, D, [(0, 0), (D * .3, -1), (D * .6, -11), (D * .85, -24), (D, -48)], (-11, -7, -6, -7, -9, -10, -12, -14, -18), dr=6)
    go('collapse_small', 4, small_, 'oneshot', CRASH, 3, 53, loud=-14.8, br=192, fout=.35)
    def floor_(r, v):
        """one storey drops onto the next: a short groan, the slab hits, a burst of rubble"""
        D = 2.1; y = base(D); h = .10; add(y, tame(cut(WCR[(v * 2) % 4], speed=.55, hpf=70)[:sec(.6)], [(0, -3), (.1, 0), (.6, -40)]), -8, 0); add(y, big(1.8, Q(B6[(v + 3) % 6], .2), HUGE, .5, subs=[(P(S6[v]), .085, 0, 0)], ir=[P(q) for q in pick(r, I6).split()], body=-9, irsp=.5, open=(.001, .02), squash=10), -2, h)
        for i in range(3): add(y, chunk(r, r.uniform(.28, .42)), -1 - 2 * i, h + i * .05)
        add(y, norm(rubble(r, D, [(0, 6), (h, 90), (.5, 40), (1.6, 2)], (.35, .8), 70, 6)), -2); add(y, norm(rubble(r, D, [(0, 4), (h, 110), (.6, 40), (1.8, 2)], (.8, 1.5), 300, 8)), -6); add(y, dust(r, D, [(0, -30), (h, -4), (h + .1, 0), (.8, -9), (D, -46)]), -13); return finish(y, D, [(0, -1), (.6, 0), (1.2, -9), (1.8, -26), (D, -50)], (-7, -4, -6, -8, -10, -12, -14, -16, -20))
    go('collapse_floor', 3, floor_, 'oneshot', CRASH, 4, 55, loud=-13.3, br=192, fout=.3)
    def tower(r, v):
        """a high-rise comes down: the supports let go, storey after storey hits the next faster and faster, the mass strikes the ground, the cloud rolls out"""
        D = [11.0, 12.0][v - 1]; y = base(D); t = .75; dt = r.uniform(.62, .72); hit = 5.4 + r.uniform(-.2, .5); lv = np.linspace(-9, -2, 14); i = 0
        for q in range(4): add(y, pop(r, B6[(q + v) % 6], .4, MIDP, .8, k=.35), -9 - q, .02 + q * r.uniform(.1, .16))
        add(y, tame(cut(WCR[v], speed=.35, hpf=40)[:sec(2.6)], [(0, -4), (.4, 0), (2.6, -30)]), -9, .1)
        while t < hit: add(y, chunk(r, r.uniform(.26, .4), 1.8), lv[min(i, 13)], t); add(y, chunk(r, r.uniform(.3, .5), 1.4), lv[min(i, 13)] - 2, t + r.uniform(.02, .06)); add(y, low(P(pick(r, S6)), .085, 1.4, 100, [(0, 0), (.15, -4), (.5, -16), (1.3, -44)]), lv[min(i, 13)] + 1, t); t += dt * r.uniform(.92, 1.08); dt = max(.17, dt * .86); i += 1
        c = [(0, 3), (.7, 12), (2.5, 46), (hit, 95), (hit + 1.2, 60), (hit + 2.8, 18), (D * .88, 1)]; add(y, norm(rubble(r, D, c, (.3, .7), 55, 6, L=1.6)), -1); add(y, norm(rubble(r, D, c, (.65, 1.4), 260, 8)), -5); add(y, big(4.6, Q(B6[v], .14), HUGE, 1.4, subs=[(P(S6[v]), .06, 0, 0)], bodies=[(bod('bl', .55, 'b3', .6, 4.4), 1, 0)], ir=[P(q) for q in pick(r, I6).split()], body=-6, irsp=.35, open=(.001, .03), squash=9), 0, hit)
        add(y, grains(METALF + SHEET + GLASSF + PLK, r, D, [(0, 2), (2, 8), (hit, 14), (hit + 2, 6), (D * .85, .3)], (.45, 1.0), 140, 7), -12); add(y, dust(r, D, [(0, -34), (2, -12), (hit, -3), (hit + .5, 0), (hit + 2.2, -5), (D * .85, -20), (D, -46)]), -9); add(y, near_echo(r, y, D, -16, .5, .5)); return finish(y, D, [(0, -5), (1, -6), (hit - .3, -2), (hit, 0), (hit + 1.6, -3), (hit + 3.4, -13), (D * .9, -28), (D, -50)], (-5, -4.5, -6, -8, -10, -12, -14, -16, -20), dr=8)
    go('collapse_tower', 2, tower, 'oneshot', CRASH, 3, 57, loud=-12.6, br=192, fout=1.0, stereo=(.1, .4))
    def wall_(r, v):
        D = 1.75; y = base(D); add(y, chunk(r, r.uniform(.5, .75), 1.4), 0); add(y, two(layer(r, ROCKB, (.6, .85), 90, HITL), layer(r, ROCKB, (.6, .85), 90, HITL), .7), -1, .003); add(y, layer(r, MINING, (.7, .95), 80, HITL), -3); add(y, norm(rubble(r, D, [(0, 70), (.2, 60), (.7, 20), (D * .9, 1)], (.6, 1.25), 150, 6)), -4); add(y, grit(r, D, [(0, 400), (.2, 420), (.7, 90), (1.4, 3)], ROCK + ROCKB + GRAV, (1.0, 2.0), 600, .04), -11); add(y, dust(r, D, [(0, -10), (.08, 0), (.6, -12), (D, -46)]), -17); add(y, near_echo(r, y, D, -14)); return finish(y, D, [(0, 0), (.25, -3), (.6, -12), (1.1, -25), (D, -50)], (-15, -9, -7, -7, -8, -9, -11, -13, -16), dr=6)
    go('wall_break', 5, wall_, 'oneshot', CRASH, 4, 59, loud=-16.8, br=160, fout=.2)
    GL = [CG + '_reinforced.ogg', CG + '_reinforced_1.ogg', CG + '_1.ogg', CW, OC + 'GLASBrk_WindowPaneSmallBreak_OS_01.ogg']
    def glass(r, v):
        """window panes burst, shards rain down, the last pieces tinkle"""
        D = [2.0, 1.8, 2.2, 1.9, 2.1][v - 1]; y = base(D); g = lambda f, a, b: fade(cut(f, speed=round(float(r.uniform(a, b)), 2), hpf=130, dn=1.4)[:sec(D)], .0003, .2); add(y, two(g(GL[(v - 1) % 5], .88, 1.05), g(GL[(v + 1) % 5], .85, 1.0), .75), 0, 0); add(y, g(GL[(v + 2) % 5], .8, .98), -5, r.uniform(.01, .07)); add(y, layer(r, MINING, (1.0, 1.4), 90, HIT), -9); add(y, grains(GLASSF + GBR[:3], r, D, [(0, 4), (.12, 22), (.5, 14), (1.1, 5), (D * .92, .5)], (.9, 1.45), 1100, 7, .6), -8, .02); add(y, near_echo(r, y, D, -17)); y = comp(norm(y), -15, 2.2, .003, .12); return ramp(sat(norm(y), 4), [(0, 0), (D * .5, -1), (D * .8, -10), (D, -46)])
    go('glass_break', 5, glass, 'oneshot', {'Glass': 1, 'Shatter': 1.2, 'Breaking': 1, 'Smash, crash': .6, 'Chink, clink': .3}, 4, 61, {'Music': 1, 'Coin (dropping)': 1, 'Keys jangling': 1, 'Dishes, pots, and pans': .4, 'Tambourine': 1, 'Chime': 1, 'Wind chime': 1}, loud=-18.3, br=160, fout=.25, hp_hz=60)
    def wood_(r, v):
        """planks and beams snap, splinters fall"""
        D = 1.6; y = base(D); m = cut(UW % [2, 4, 3, 2, 4][v - 1], speed=r.uniform(.82, 1.04), hpf=55)[:sec(1.3)]; add(y, fade(m, .0003, .2), -2); T = [(0, 0), (.1, -2), (.4, -14), (.9, -34), (1.4, -56)]; f = lambda F, a, b: tame(cut(pick(r, F), speed=round(float(r.uniform(a, b)), 2), hpf=90)[:sec(1.2)], T); add(y, two(f(WBR, .75, 1.0), f(WBR, .75, 1.0), .75), 0, .002); add(y, two(f(WCR, .75, 1.1), f(WCR, .75, 1.1), .8), -3, r.uniform(0, .05)); add(y, layer(r, PLK, (.8, 1.1), 90, HITL), -5); add(y, grains(WBR + WOODF + PLK, r, D, [(0, 14), (.25, 15), (.8, 6), (D * .9, .5)], (.85, 1.6), 260, 7, .5), -8); add(y, near_echo(r, y, D, -11)); return finish(y, D, [(0, 0), (.3, -2), (.75, -11), (1.2, -25), (D, -50)], (-22, -11, -7, -6, -7, -8, -9, -11, -14), .3, 5)
    go('wood_break', 5, wood_, 'oneshot', {'Crack': 1, 'Breaking': 1, 'Splinter': 1, 'Smash, crash': .8, 'Wood': .7, 'Chop': .5, 'Crushing': .7}, 4, 63, {'Music': 1, 'Drum': .7, 'Percussion': .5, 'Drum machine': 1, 'Glass': .3}, loud=-18.3, br=160, fout=.2)
    LEAF = [OC + f'VEGELeaf_MovementThroughBushes_OS_0{i}.ogg' for i in range(1, 4)]
    TEX = 'unz_0ad-data/public_zip/audio/resource/lumbering/lumber_treeexpire_0%d.ogg'; LEAF = [OC + f'VEGELeaf_MovementThroughBushes_OS_0{i}.ogg' for i in range(1, 4)]
    def tree(r, v):
        """trunk fibres tear one after the other, the tree goes over (a real one, recorded in the forest), the trunk strikes the ground, branches break, leaves settle"""
        k, sp, hit, D = [(4, .84, 1.36, 4.2), (2, .86, 1.93, 4.2), (3, .86, 1.6, 4.0)][v - 1]; y = base(D); q = (hit + .1) / 2
        for i, (t0, s, g) in enumerate([(0, .55, 0), (.2, .7, -2), (.52, .6, -3), (.78, .8, -4), (1.0, .7, -3), (1.28, .9, -5), (1.5, .75, -5)]): add(y, pan(cut((WCR + WBR)[(i * 3 + v * 2) % 10], speed=s * r.uniform(.9, 1.1), hpf=70)[:sec(1)], r.uniform(-.4, .4)), g, t0 * q * r.uniform(.92, 1.08))
        x, z = hp(take(TEX % k, ch='mix', speed=sp), 60), hp(take(TEX % [2, 3, 4][v - 1], ch='mix', speed=.9), 90); add(y, two(norm(x), pad(norm(z), len(x)), .6), -8, .02); lf = noisepair(r, [(LEAF[i], 0, None, float(r.uniform(.8, 1.3)), 0) for i in range(3)], D, .3); add(y, ramp(norm(lf), [(0, -26), (hit * .4, -14), (hit - .05, -3), (hit + .1, 0), (hit + .5, -7), (hit + 1.2, -20), (D, -46)]), -12)
        add(y, chunk(r, .5, 1.4), -4, hit); add(y, layer(r, SOFT, (.45, .6), 35, [(0, 0), (.05, -2), (.2, -12), (.6, -36), (1, -60)], .9), -2, hit); add(y, grains(WBR + WCR + WOODF, r, D, [(0, 0), (hit - .02, 0), (hit, 34), (hit + .35, 20), (hit + 1.0, 5), (D * .9, .3)], (.7, 1.5), 180, 6, .7), -3); add(y, near_echo(r, y, D, -18, .8, .3)); return finish(y, D, [(0, -1), (hit - .1, -1), (hit, 0), (hit + .5, -6), (hit + 1.3, -18), (D, -48)], (-14, -8, -7, -7, -8, -8.5, -9.5, -11, -14), .3, 5)
    go('tree_fall', 3, tree, 'oneshot', {'Crack': 1, 'Breaking': 1, 'Smash, crash': 1, 'Rustle': .6, 'Rustling leaves': 1, 'Thump, thud': .7, 'Wood': .6, 'Splinter': 1}, 4, 65, {'Music': 1, 'Drum': .7, 'Rain': .5}, loud=-16.8, br=160, fout=.4)
    def deb(r, v):
        D = [3.0, 3.5, 2.8, 3.8][v - 1]; y = base(D); add(y, norm(rubble(r, D, [(0, 10), (.3, 44), (D * .5, 24), (D * .88, 1)], (.6, 1.4), 150, 8)), 0); add(y, grit(r, D, [(0, 120), (.4, 420), (D * .5, 190), (D * .9, 4)], None, (.9, 2.0), 450, .045), -6); add(y, grains(METALF + PLK + WOODF, r, D, [(0, 2), (.5, 8), (D * .6, 3), (D * .9, .3)], (.7, 1.3), 220, 7), -9)
        for t in np.sort(r.uniform(.05, D * .6, 4)): add(y, chunk(r, r.uniform(.55, .9), .9), -7 - r.exponential(3), t)
        add(y, near_echo(r, y, D, -17)); return finish(y, D, [(0, -1), (.25, 0), (D * .5, -5), (D * .8, -18), (D, -48)], (-20, -12, -9, -8, -8, -8, -10, -11, -14), .4, 5)
    go('debris_rain', 4, deb, 'oneshot', {'Crushing': 1, 'Clatter': 1, 'Rattle': .5, 'Breaking': 1, 'Smash, crash': 1, 'Hail': .3, 'Gravel': 1, 'Scrape': .3}, 3, 67, {'Music': 1, 'Drum': .7, 'Speech': 1, 'Rain': .3}, loud=-19.5, br=160, fout=.4)
