"""Rifles, machine guns, pistols and their sound from far away. Every take is a different recorded shot (several microphones of the same or a sister shot), never one shot repeated.
   near microphones: the crack in the middle; behind the shooter: body and stereo ground reflection; mid / far microphones: echo of the land."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gun import *
D = dict(AK='AK-47/C_', SKS='SKS/U_', AR='AR-15/D_', MOS='Mosin Nagant/M_', B17='1917/B_', ARI='Arisaka/E_', TIK='Tikka/W_', SAV='Savage 10 .300 Blackout/T_', M12='Model 12/K_', PPQ='Walther PPQ/X_', COLT='1911/A_', M45='Carl Gustav M45/G_', PPSH='PPSh/P_', CD='CD/H_', N='Mossberg/N_', NOVA='Nova/O_', M94='Model 1894/L_', MAR='Marlin 336/I_')
def S(q, sp=1.0, L=1.0, **kw):
    """'AR:31.0' = first shot of master track D_31; a track name ending in P comes from the prepared set"""
    g, n = q.split(':'); n, k = n.split('.'); return shot((FP if n.endswith('P') else FA) + D[g] + n + '.wav', int(k), sp, L, **kw)
def P(q): g, n = q.split(':'); n, k = n.split('.'); return (FP if n.endswith('P') else FA) + D[g] + n + '.wav', int(k)
# decay of a finished shot: (seconds, dB re. peak). The recorded echo is lifted to it, the noise under it is not. One second and more of open ground after every shot.
DRY = [(0, 0), (.006, -1), (.02, -4), (.045, -9), (.09, -15.5), (.18, -23), (.35, -30.5), (.6, -39), (.9, -49.5), (1.15, -61), (1.3, -72)]
MID = [(0, 0), (.008, -1), (.03, -4), (.06, -9), (.11, -15), (.22, -22), (.42, -29.5), (.7, -37.5), (1.05, -48), (1.4, -60), (1.6, -72)]
BIG = [(0, 0), (.01, -1), (.04, -3.5), (.08, -8), (.15, -14), (.3, -21), (.6, -28.5), (1.0, -37), (1.5, -48), (1.95, -60), (2.2, -72)]
TAIL = ((0, 0), (.02, -3), (.06, -9), (.15, -17.5), (.3, -25), (.6, -36), (1.0, -50), (1.3, -62))                                     # ... of the crack thrown back by that place
UNDER = 'M12:20.0 CD:21P.0 N:30P.0 NOVA:21P.0 M12:19.1 CD:21P.1 N:30P.1 NOVA:21P.1 M12:21.0 M12:22.1'.split()                           # heavy layer for the chest: another recorded shotgun under every take
# octave balance 25-60, -120, -250, -500, -1k, -2k, -4k, -8k, -16k Hz
WEST = (-24, -11.5, -7.8, -7.5, -7, -6.5, -7.5, -9.5, -11.5); EAST = (-23, -10.5, -6.5, -6, -6.5, -8, -10, -12, -15); PIST = (-28, -14.5, -8.5, -6.5, -6, -6.5, -8.5, -11, -14); HMG = (-18, -8, -5, -5.5, -8, -10, -11, -13, -16)
LAND = 'AK:31.0 SKS:17.3 TIK:22.0 AK:31.1 MOS:24.1 B17:15.0 SKS:19.0 ARI:16.0 COLT:33.0 AR:25.0 SAV:16.0 MOS:25.0'.split()   # recorded places
def gun(near, behind, echo, ir, sp=1.0, dec=DRY, prof=WEST, am=.8, g=(0, -2, -8), body=-15, squash=14, drive=8, late=.006, L=1.3, under=None, dip=None):
    """near, behind, echo: 'weapon:track.shot'; ir: number of the place in LAND. body: level of the ground scatter 5-25 ms after the shot, dB re. peak; squash: how hard the first spike is pressed so that the body of the blast carries the sound; late: seconds the far microphones come later; under: extra heavy layer (shot, speed, dB); dip: (Hz, dB) takes a hollow colour out of the echo only"""
    a = S(near, sp, L + .1); b = S(behind, sp, L + .1); c = S(echo, sp, L + .1); m = best_ch(a); a = centre(a, m, .004, .035); b = centre(b, None, .003, .03)
    y = mix((a, g[0], 0), (b, g[1], 0), (setcorr(c, .1, .5), g[2], late), *([(centre(S(under[0], under[1], L + .1), None, .003, .05), under[2], 0)] if under else [])); y = sat(norm(y), squash); q = P(LAND[ir % len(LAND)]); w = scatter(fade(m[:sec(.016)], .0003, .008), land(*q, dur=1.4, pts=TAIL, sp=sp), L + .1)
    w = match(w, prof, 1.0); y = norm(y); y = mix((y, 0, 0), (w * lin(body) / rms(w, .004, .025), 0, .0015)); y = shape(y, dec, .85, .010, 28, -74); y = match(y, prof, am); y = sat(norm(y), drive)
    if dip: y = y + (eq(y, dip[0], dip[1], .9) - y) * np.interp(np.arange(len(y)) / SR, [.05, .11], [0, 1])[:, None]
    return tame(y, dec, .006, .004)[:sec(L)]
def small(id, takes, prof, dec, loud, L=1.3, br=192, under=None, dips={}, own={}, **kw):
    """takes: 'near behind echo speed', one per line; under: (speed, dB) of the heavy layer; dips: {take: dip}; own: {take: other settings of gun()}"""
    for i, l in enumerate(takes.strip().splitlines(), 1):
        if want(id) and (KS is None or i in KS) and not done(id, i): n, b, e, sp = l.split(); put(id, i, gun(n, b, e, i + len(id), float(sp), dec, prof, L=L, under=under and (UNDER[(i + sum(map(ord, id))) % 10], under[0], under[1]), dip=dips.get(i), **{**kw, **own.get(i, {})}), 'shot', loud=loud, br=br, fout=.3)
FAR = [(0, 0), (.02, -2), (.06, -6), (.15, -11), (.35, -17), (.7, -25), (1.2, -36), (1.9, -58)]
FARP = (-30, -16, -9, -5, -5, -8, -14, -23, -34)
def far(id, takes, loud, L=1.7, prof=FARP, dec=FAR, br=192, kind='shot', drive=5, rep=None):
    """the same guns through the microphones far in front and behind the shooter: the crack is dull, the land answers. rep: a short burst, several different shots 'gap seconds apart"""
    for i, l in enumerate(takes.strip().splitlines(), 1):
        if not want(id) or (KS is not None and i not in KS) or done(id, i): continue
        *q, sp = l.split(); sp = float(sp); parts = []
        for j, s_ in enumerate(q): t = j * rep if rep else 0; x = S(s_, sp, L + .1); y = centre(setcorr(x, .15, .55), None, .002, .02); parts.append((y, -j * .6 if rep else -3 * j, t * (1 + .04 * (j % 2)) if rep else .004 * j))
        y = mix(*parts); y = sat(norm(y), 10); m = mid(parts[0][0])[:sec(.02)]; w = scatter(fade(m, .0003, .01), land(*P(LAND[(i * 5 + 1) % len(LAND)]), dur=1.6, pts=((0, 0), (.05, -3), (.2, -10), (.5, -20), (1, -34), (1.5, -52)), sp=.8), L + .1); w = match(w, prof, 1.0)
        y = mix((norm(y), 0, 0), (w * lin(-13) / rms(w, .01, .06), 0, .002)); D_ = dec if not rep else [(0, 0), (rep * (len(q) - 1), 0)] + [(t + rep * (len(q) - 1), v) for t, v in dec[1:]]
        y = shape(y, D_, .8, .02, 30, -74, .01); y = match(y, prof, .9); y = sat(norm(y), drive); y = tame(y, D_, .02, .01); put(id, i, y[:sec(L + (rep or 0) * (len(q) - 1))], kind, loud=loud, br=br, fout=.35, stereo=(.2, .6))
if __name__ == '__main__':
    small('rifle_west', """AR:31.0 AR:27.0 AR:26.0 1.0
AR:31.1 AR:27.1 AR:25.1 1.02
AR:32.0 AR:29.0 AR:24P.0 .985
AR:31.2 AR:27.2 AR:25.0 .99
AR:32.1 AR:29.1 AR:26.1 1.01
SAV:25.0 AR:27.1 SAV:17.1 1.05
SAV:27.1 SAV:24.2 AR:24P.1 1.06
SAV:31.0 SAV:26.3 AR:25.0 1.03""", WEST, DRY, -18.5, under=(1.0, -9))
    small('rifle_east', """AK:25.0 AK:39.0 AK:31.0 1.0
AK:25.1 AK:39.1 AK:31.1 1.02
AK:28.0 AK:42.0 AK:37.0 .985
AK:25.2 AK:39.2 AK:38.0 .97
AK:28.1 AK:42.1 AK:31.0 1.01
AK:25.3 AK:39.3 AK:17.0 1.0
AK:28.2 AK:42.2 AK:31.1 1.03
AK:25.4 AK:39.4 AK:17.1 .98""", EAST, DRY, -18, under=(.95, -11))
    small('rifle_rebel', """SKS:12.0 SKS:13.0 SKS:17.0 .97
SKS:12.1 SKS:13.1 SKS:17.1 .98
SKS:14.0 SKS:15.0 SKS:19.0 .95
SKS:12.2 SKS:13.2 SKS:17.2 .96
SKS:14.1 SKS:15.1 SKS:17.3 .99
SKS:12.3 SKS:13.3 SKS:19.1 .94
SKS:14.2 SKS:15.2 SKS:17.4 .97
SKS:12.4 SKS:13.4 SKS:19.2 .96""", (-25, -11, -6.5, -5, -6.5, -9, -11, -14, -17), [(t, v + (1.5 if 0 < t < .3 else 0)) for t, v in DRY], -18, under=(.9, -11))
    small('carbine', """M45:31P.0 AR:27.0 M45:20P.0 1.02
M45:31P.1 AR:27.1 M45:20P.1 1.0
PPSH:30P.0 SAV:24.2 M45:20P.2 .98
M45:31P.2 AR:27.2 M45:20P.0 1.03
PPSH:30P.1 SAV:24.3 AR:24P.0 .97
PPSH:30P.2 AR:29.0 M45:20P.1 1.0
PPSH:30P.3 SAV:26.2 M45:20P.2 .99
PPSH:30P.4 AR:29.1 AR:24P.1 1.01""", (-26, -13.5, -8.5, -6.8, -6.2, -6.5, -7.5, -10, -12.5), [(t * .96, v) for t, v in DRY], -19.5, L=1.25, under=(1.1, -10))
    small('pistol', """COLT:41.0 COLT:35.0 COLT:33.0 1.0
PPQ:39.0 PPQ:38.0 PPQ:30.0 .98
COLT:41.1 COLT:35.1 COLT:33.1 1.02
PPQ:39.1 PPQ:38.1 PPQ:30.1 1.0
COLT:41.2 COLT:36.0 COLT:34.0 .97
PPQ:39.2 PPQ:38.2 PPQ:31.0 .985
PPQ:41.0 PPQ:40.0 PPQ:32.0 1.01
PPQ:43.1 PPQ:42.1 PPQ:33.1 .99""", PIST, [(t * .96, v) for t, v in DRY], -20.5, L=1.2, under=(1.2, -11))
    small('mg_shot', """MOS:21.0 MOS:20.0 MOS:24.0 .97
B17:23.0 B17:17.0 B17:15.0 1.0
MOS:21.1 MOS:20.1 MOS:24.1 1.0
B17:23.1 B17:17.1 B17:16P.0 .98
MOS:19.0 MOS:20.2 MOS:24.2 1.02
MOS:21.2 MOS:22.0 B17:15.0 .96
B17:24.0 B17:18.0 MOS:24.0 1.02
MOS:21.3 MOS:22.1 B17:16P.1 .99""", (-20, -8.5, -6, -6, -7, -8, -9, -11, -14), DRY, -17, under=(.85, -7))
    # the crack leads for two milliseconds, then the blast
    small('marksman', """MOS:19.1 MOS:20.0 MOS:24.0 .95
ARI:22.0 ARI:20.0 ARI:16.0 .93
B17:23.0 B17:17.1 B17:15.0 .92
MOS:21.1 MOS:22.2 MOS:24.2 .94
ARI:22.1 ARI:20.1 ARI:18P.0 .95
B17:23.1 B17:18.1 B17:16P.0 .94
MOS:21.2 MOS:22.1 MOS:24.1 .95
ARI:25.0 ARI:24.0 ARI:16.0 .94""", (-24, -10.5, -7.8, -7, -6, -6.8, -9, -12, -15), [(0, 0), (.0022, 0), (.005, -2), (.02, -2.8), (.045, -4), (.08, -6.5), (.15, -12), (.3, -17), (.5, -21.5), (.9, -30), (1.4, -42), (1.9, -58)], -16.5, L=1.9, under=(.85, -8), body=-4, squash=22, drive=12, g=(0, -1, 0), own={4: dict(late=.009)})
    small('sniper', """TIK:27.0 TIK:26.0 TIK:22.0 .86
TIK:27.1 TIK:26.1 TIK:24P.0 .85
TIK:29.0 TIK:28.0 TIK:24.0 .88
TIK:29.1 TIK:28.1 TIK:24P.1 .84
ARI:25.1 TIK:26.0 TIK:22.0 .87
MOS:19.0 TIK:28.0 TIK:24P.0 .82
ARI:22.0 ARI:23.0 TIK:24.0 .85""", (-19, -8, -5.5, -6, -7, -8, -9, -11, -13), BIG, -15.5, L=2.2, under=(.75, -6))
    small('hmg_shot', """TIK:27.0 TIK:26.0 MOS:24.0 .72
MOS:21.0 MOS:20.1 TIK:22.0 .70
B17:23.0 B17:17.0 B17:15.0 .70
ARI:22.0 ARI:20.0 TIK:24P.1 .71
TIK:27.1 TIK:26.1 B17:16P.1 .73
B17:23.1 B17:17.1 MOS:24.2 .69
TIK:29.0 TIK:28.0 ARI:16.0 .71
ARI:22.1 ARI:20.1 B17:15.0 .72""", HMG, [(t * 1.15, v) for t, v in DRY], -15.5, L=1.5, under=(.6, -3), dips={7: (430, -4)}, own={1: dict(squash=18)}, drive=10)
    far('far_rifle', """AK:17.0 AK:23.0 .93
AR:25.0 AR:26.0 .90
SKS:16.1 SKS:16.2 .92
AK:17.1 AK:24.0 .95""", -20)
    # one shot per take: the engine lays them itself at the rate of the gun
    far('far_mg', """TIK:23.0 TIK:25.0 .93
MOS:26.0 MOS:24.0 .94
TIK:25.1 TIK:23.1 .95
MOS:26.1 MOS:24.1 .92
TIK:23.1 TIK:25.0 .91
MOS:26.2 MOS:24.2 .95
B17:21.0 B17:22.0 .94
B17:22.1 B17:21.1 .93""", -19)
    far('far_sniper', """TIK:23.0 TIK:25.0 .82
ARI:17.0 TIK:25.1 .80""", -18, L=2.1, dec=[(t * 1.25, v) for t, v in FAR])
