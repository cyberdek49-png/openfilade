"""The explosions that blast.py simulates. Metres and seconds at scale 1. Every scene fills b.g with grains and says in now(t) what the air does.
Grains carry their optical cross-section: the sum over all of them divided by the size of the cloud is how thick it looks."""
import ctypes
import math
import numpy as np
from scipy.special import erf
from blast import Grains, F, SCALE, lib, p_, times

CP, SP = math.cos(math.radians(35.264)), math.sin(math.radians(35.264))


def ss(a, b, x): q = min(1., max(0., (x - a) / (b - a))); return q * q * (3 - 2 * q)
def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


VIEW = np.array([0, SP, CP]) # towards the camera


def fan(g, n, low, high=1.):
    """n directions over a half ball, evenly spread; low..high: sine of the elevation"""
    i = np.arange(n) + g.random(n) * .9; y = low + (high - low) * i / n; a = np.arange(n) * 2.39996 + g.random(n) * .7 + g.random() * 6.28; c = np.sqrt(1 - np.minimum(y, 1) ** 2); return np.stack([np.cos(a) * c, y, np.sin(a) * c], 1)


def wave(g, m, k=6, f0=1., gain=.62):
    """m different smooth random curves, evaluated by the returned function(index, x)"""
    A = (g.normal(size=(m, k)) * gain ** np.arange(k)).astype(F); P = (g.random((m, k)) * 6.283).astype(F); w = (f0 * 1.9 ** np.arange(k)).astype(F)
    def at(i, x):
        o = np.zeros(len(i), F)
        for e in range(k): o += A[i, e] * np.sin(x * w[e] * F(6.283) + P[i, e])
        return o
    return at


class Jets:
    """A bundle of jets of earth. Every jet is a sheaf of filaments of different length, so that its tip is torn and its skin rough."""
    def __init__(s, g, n, low, high, L, up, th, share, m=6, front=None, turn=.8):
        e = fan(g, n, low, high)
        if front is not None: e[:, 1] = np.maximum(e[:, 1], (front + SP * e[:, 2]) / CP); e = unit(e) # what flies towards the camera must not hang down in front of the hole
        e = e[(e @ VIEW) < turn + .08 * g.random(n)]; n = len(e) # a jet that points at the camera is only a ball
        s.L = (g.uniform(*L, n) + up * e[:, 1] ** 2) * g.uniform(.80, 1.12, n); s.th = g.uniform(*th, n); s.share = share * (s.L * s.th ** 1.4) / (s.L * s.th ** 1.4).sum(); s.n, s.m = n, m
        d = e[:, None] + g.normal(size=(n, m, 3)) * (s.th * .75)[:, None, None]; d[:, 0] = e; d[:, :, 1] = np.maximum(d[:, :, 1], .015); s.d = unit(d).astype(F); s.l = (g.uniform(.38, 1., (n, m)) * s.L[:, None]).astype(F); s.l[:, 0] = s.L; s.w = (g.uniform(.45, .85, (n, m)) * s.th[:, None]).astype(F); s.w[:, 0] = s.th * .8
        a = np.cross(s.d, [0., 1, .2]); s.a = unit(a).astype(F); s.b = np.cross(s.d, s.a).astype(F); s.lump = wave(g, n * m, 6, 2.1, .86); s.skin = wave(g, n * m, 5, 3.1, .9)
    def draw(s, g, k, al, be, wide=1., fray=.5, club=.05):
        """k grains: where they come to rest (without air moving along), and how far out on their jet (0..1)"""
        j = g.choice(s.n, k, p=s.share / s.share.sum()); q = np.minimum((g.random(k) ** 1.5 * s.m).astype(int), s.m - 1); i = j * s.m + q; f = g.beta(al, be, k).astype(F); ph = (g.random(k) * 6.283).astype(F); r = np.sqrt(g.random(k)).astype(F)
        o = s.w[j, q] * s.l[j, q] * f ** F(1 + club) * np.maximum(1 - f, .004) ** F(.62) * F(1.95 * wide) * r * np.clip(1 + F(fray) * s.lump(i, f) + F(fray * .6) * s.skin(i, f * 3 + ph / F(6.283)), .15, 2.6); return s.d[j, q] * (s.l[j, q] * f)[:, None] + (s.a[j, q] * np.cos(ph)[:, None] + s.b[j, q] * np.sin(ph)[:, None]) * o[:, None], f


class Earth:
    """Shell or mortar bomb in soft ground: a wide fan of torn jets of earth, in the middle a bundle that goes straight up and rolls out into a column, dust that runs over the ground."""
    TAU = .062
    def __init__(s, c, b):
        g = np.random.default_rng(c['seed']); q = 1 / SCALE ** 2; N = int(c.get('grains', 4.0e6) * q); s.c = c; tau = s.TAU
        J = [Jets(g, 104, .24, 1., (3.0, 5.6), 2.6, (.010, .021), .36, m=9, front=.02, turn=.80), Jets(g, 56, .80, 1., (2.4, 5.4), 2.9, (.016, .032), .36, m=8, front=.5, turn=.76), Jets(g, 54, .08, .34, (2.0, 4.2), 0, (.011, .027), .16, m=8, front=-.06, turn=.74)]
        k = [int(N * j.share.sum()) for j in J]; nc = int(9000 * q); core = int(N * .08); nd = int(N * .08); nu = int(N * .24); n = sum(k) + core + nd + nu + nc; G = b.g = Grains(n); G.nh = n; at = 0; f0 = 1 - math.exp(-c['t0'] / tau); q0 = math.exp(-c['t0'] / tau) / tau; tot = c.get('area', 900.)
        def put(m, R, area, tau_, T, tone, size, life=99.):
            nonlocal at; o = slice(at, at + m); at += m; R = s.bend(R)
            for e, a in enumerate('xyz'): G.a[a][o] = R[:, e] * f0; G.a['v' + a][o] = R[:, e] * q0
            G.a['y'][o] = np.maximum(G.a['y'][o] + .05, .03); G.a['m'][o] = area / m; G.a['tau'][o] = tau_; G.a['T'][o] = T; G.a['tone'][o] = tone; G.a['size'][o] = size; G.a['life'][o] = life
        for j, m, (al, be), T0, li in zip(J, k, ((2.3, 1.25), (2.2, 1.2), (2.0, 1.3)), (.55, .9, .6), (.30, 6., 2.2)):
            h = int(m * .35); R, f = j.draw(g, h, al + .4, be, .85, .8); put(h, R, tot * .4 * j.share.sum(), tau * g.uniform(.8, 1.5, h), T0 * np.exp(-(f / .9) ** 2), g.normal(.80, .10, h), .02, li * g.uniform(.4, 1., h))
            R, f = j.draw(g, m - h, al, be, 1.1, .9); put(m - h, R, tot * .6 * j.share.sum(), np.exp(g.uniform(math.log(.010), math.log(.06), m - h)), T0 * np.exp(-(f / .9) ** 2), g.normal(1.04, .06, m - h), .02, li * g.uniform(.6, 1.6, m - h))
        d = unit(g.normal(size=(core, 3))) * (g.random(core) ** (1 / 3))[:, None]; d[:, 1] = abs(d[:, 1]) * 1.3; put(core, d * 2.0, tot * .12, .03, 1., g.normal(1., .06, core), .02)
        # dust that the pressure lifts from the ground all around: it fills the foot of the column
        a = g.random(nd) * 6.283; rim = wave(g, 1, 6, 2., .85); R = 2.5 * np.sqrt(g.random(nd)) * (1 + .20 * rim(np.zeros(nd, int), (a / 6.283).astype(F))); put(nd, np.stack([np.cos(a) * R, .08 + .5 * g.random(nd) ** 3, np.sin(a) * R], 1), tot * .10, .025, .8, g.normal(1.06, .06, nd), .02, 4.)
        # earth that keeps shooting out of the hole: the column stands on a solid foot
        put(nu, np.zeros((nu, 3)), tot * .40, np.exp(g.uniform(math.log(.015), math.log(.08), nu)), 1., g.normal(.98, .08, nu), .02, 5.); o = slice(at - nu, at); G.a['born'][o] = c['t0'] + .05 + 1.45 * g.random(nu) ** 1.45; s.up = float(tot * .40 / nu); G.a['m'][o] = 0
        # clods: they fly ahead of everything else
        e = fan(g, nc, .05, 1.); R = e[g.permutation(nc)] * (g.uniform(1.5, 6.2, nc) + 2.2 * e[:, 1] ** 2)[:, None] * g.uniform(.8, 1.25, nc)[:, None]; put(nc, R, 7., g.uniform(.10, .45, nc), 0, .45, g.uniform(.02, .05, nc))
        for a in ('vx', 'vy', 'vz'): G.a[a][-nc:] *= g.uniform(.25, .6, nc).astype(F) * 1.3
    def bend(s, R):
        """c['lean'] (x, z a metre of height), c['wide']: the shell came in at a slant, so the crown leans and lies flatter"""
        l, w = s.c.get('lean', (0, 0)), s.c.get('wide', 1.)
        return R if not (l[0] or l[1] or w != 1) else np.stack([R[:, 0] * w + R[:, 1] * l[0], R[:, 1] / w ** .7, R[:, 2] * w + R[:, 1] * l[1]], 1)
    def before(s, b, dt):
        G = b.g; i = np.flatnonzero((G.born > b.t) & (G.born <= b.t + dt)); n = len(i)
        if n:
            g, t = b.rng, b.t; k = 1 - ss(.1, 1.5, t); a = g.random(n) * 6.283; q = np.sqrt(g.random(n)); lump = .72 + .55 * np.sin(a * 3 + t * 31) * np.sin(t * 47 + a) + .25 * np.sin(a * 7 - t * 63); lobe = 1 + .38 * np.sin(a * 3 + 1.3 + t * 9) + .26 * np.sin(a * 5 - .7 - t * 14) + .20 * np.sin(a * 11 + t * 23); R = (.40 + .85 * min(1, t / .35)) * q * lobe * g.uniform(.8, 1.35, n); up = (2.5 + 17 * k) * (1.2 - 1.0 * q * q) * lump * g.uniform(.45, 1.25, n); out = (1.0 + 5.0 * k) * q * g.uniform(.4, 1.5, n) # torn edge, slow and spreading at the rim: no smooth pipe
            G.x[i] = np.cos(a) * R; G.y[i] = .05 + g.random(n) * .3; G.z[i] = np.sin(a) * R; l = s.c.get('lean', (0, 0)); G.vx[i] = np.cos(a) * out + up * l[0]; G.vy[i] = up; G.vz[i] = np.sin(a) * out + up * l[1]; G.m[i] = s.up; G.born[i] = 0
    def now(s, t):
        roll = ss(.08, .20, t) * (1 - .75 * ss(.8, 1.7, t)) # the jets break up into lumps, later the cloud only drifts
        return dict(drag=.5, lift=30 * ss(.08, .35, t) * (1 - .55 * ss(1.2, 3., t)), weight=2.2 * (1 - ss(1., 2.5, t)), conf=.10 + .20 * roll, stir=((1.05, 30 * roll + 1.5, .5), (.55, 46 * roll + 2., .22), (.32, 30 * roll, .12)), fade=ss(.18, .4, t), thin=(7 * ss(.2, .4, t) * (1 - .8 * ss(1.6, 3.2, t)), .9 - .6 * ss(.8, 2.4, t)),
            brake=(5. * ss(.10, .2, t) * (1 - ss(.5, .9, t)), 0), fine=(.09 + .07 * roll, 3.0, .07 + .04 * roll, 1.5), walk=.00003 + .003 * ss(2.2, 4.4, t), walks=.005 * ss(2., 4., t), cool=.55, land=2.5, cfl=3.4, r0=.4, r1=1.3, dt=1 / 60)
    # at first thin needles, then lumps with a hard edge (cut) and a light side and a dark side of their own (relief), in the end the edge gets soft and the cloud thins out
    @staticmethod
    def look(t): late = ss(1.7, 3.6, t); return dict(heat=1.35 * math.exp(-(t / .11) ** 2), near=.8 + 8 * min(t, .14), thick=(3. + 6. * ss(.14, .5, t)) * (1 - .45 * late), dens=1. if t < 1.8 else math.exp(-(t - 1.8) * .8), cut=(.7 + 1.8 * ss(.12, .5, t)) * (1 - .8 * late), wide=.5 + .45 * late, relief=.9 - .35 * late, lump=.20 + .10 * ss(.2, 1., t), round=.12 * ss(.30, .8, t), even=.14 * ss(.3, .8, t), leak=.0, dir=2.1 - .5 * late, soft=.05 + .06 * late)


def blobs(g, x, size, k=3, gain=.6):
    """smooth random pattern in space with details, about -1..1"""
    o = np.zeros(len(x), F)
    for e in range(k):
        for _ in range(5): d = unit(g.normal(size=3)) * 6.283 / (size * .55 ** e) * g.uniform(.7, 1.3); o += F(gain ** e * .42) * np.sin((x @ d.astype(F)) + F(g.random() * 6.283))
    return o


class Cells:
    """Tiling volumes of smooth noise, read at places in metres (fast, in C). cells(): 0 in the cracks .. 1 in the middle of a round cell, all values equally often."""
    class Box(ctypes.Structure): _fields_ = [(k, ctypes.c_int) for k in ('nx', 'ny', 'nz', 'sx', 'nl')] + [('sxy', ctypes.c_size_t), ('n', ctypes.c_size_t), ('dx', ctypes.c_float), ('o', ctypes.c_float * 3)]
    def __init__(s, seed, waves, n=128, dx=.1):
        g = np.random.default_rng(seed); s.L = n * dx; s.box = s.Box(n, n, n, n + 1, 1, (n + 1) ** 2, (n + 1) ** 3, dx, (ctypes.c_float * 3)(*[-.5 * dx] * 3)); k = np.fft.fftfreq(n) * n; r = np.fft.rfftfreq(n) * n; q = np.sqrt(k[:, None, None] ** 2 + k[None, :, None] ** 2 + r[None, None] ** 2); s.v = []
        for w in waves: f = np.fft.irfftn(np.fft.rfftn(g.normal(size=(n, n, n))) * np.exp(-(np.log(np.maximum(q, .3) * w / s.L) / .34) ** 2), s=(n, n, n)); s.v.append(np.pad(f / f.std(), ((0, 1),) * 3, mode='wrap').astype(F))
    def at(s, i, x, y, z): P = [np.mod(a, F(s.L)).astype(F) for a in (x, y, z)]; o = np.empty(len(x), F); lib().sense(ctypes.byref(s.box), len(o), *[p_(a) for a in P], p_(s.v[i]), p_(o)); return o


class Fire:
    """Burning fuel: a star of liquid tongues over the ground, a mass of torn sheets that rises, rolls and breaks up into glowing cells between black cracks, then a black column with flames at its foot."""
    P = ((0, .12, .3, .6, 1., 1.3, 1.6, 2., 2.5, 3.2), (1.20, 1.0, .88, .80, .73, .69, .62, .52, .42, .30)) # heat in the middle of a cell, at its age
    Q = ((0, .12, .3, .6, 1., 1.3, 1.6, 2.), (1.05, .78, .54, .36, .18, .05, .01, 0)) # in the cracks
    V = ((0, .3, .6, 1., 1.3, 1.6, 2., 2.5, 3.2), (1.2, .97, .81, .66, .53, .38, .17, .05, 0)) # share that glows
    TURN = .4 # s, life of a pattern
    def __init__(s, c, b):
        g = np.random.default_rng(c['seed']); q = 1 / SCALE ** 2; N = int(c.get('grains', 3.6e6) * q); s.c = c; t0 = c['t0']; tot = c.get('area', 1100.); s.T = times(c); s.cells = Cells(c['seed'] + 7, (1.15, .52, 4.6, 1.7))
        J = [Jets(g, 15, .02, .22, (3.6, 7.6), 0, (.012, .028), .19, m=11, front=-.30, turn=2), Jets(g, 12, .28, 1., (2.0, 4.6), .9, (.026, .060), .16, m=10, turn=2), Jets(g, 16, .12, .95, (2.6, 4.8), .6, (.006, .012), .02, m=4, front=.0, turn=.85)]
        k = [int(N * j.share.sum()) for j in J]; ball = int(N * .33); nu = int(N * .30); n = sum(k) + ball + nu; G = b.g = Grains(n); G.nh = n; at = 0; G.K = Grains.K + ('ax', 'ay', 'az', 'bx', 'by', 'bz', 'late')
        for a in G.K[-7:]: G.a[a] = np.zeros(n, F)
        def put(m, R, area, t1, tau_, T, late=0., tone=1., life=99.):
            nonlocal at; o = slice(at, at + m); at += m; f0 = 1 - math.exp(-t0 / t1); q0 = math.exp(-t0 / t1) / t1
            for e, a in enumerate('xyz'): G.a[a][o] = R[:, e] * f0; G.a['v' + a][o] = R[:, e] * q0
            G.a['y'][o] = np.maximum(G.a['y'][o] + .3, .04); G.a['m'][o] = area / m; G.a['tau'][o] = tau_; G.a['T'][o] = T; G.a['tone'][o] = tone; G.a['size'][o] = .02; G.a['late'][o] = late; G.a['life'][o] = life
        lg = lambda a, b_, m: np.exp(g.uniform(math.log(a), math.log(b_), m))
        for j, m, (al, be), t1, ta, T, late, li in zip(J, k, ((1.25, 1.75), (1.15, 1.9), (1.8, 1.3)), (.25, .20, .10), ((.20, .34), (.12, .26), (.06, .12)), (1.2, 1.2, 0), (.15, .05, -99), (1.3, 99., .10)): R, f = j.draw(g, m, al, be, 1.15, .95, -.35); put(m, R, tot * j.share.sum(), t1, lg(*ta, m), T, late + (.25 * f if late > 0 else 0), 1., li)
        # the body: not a ball but crumpled sheets of fuel, with holes
        R = np.zeros((0, 3), F)
        while len(R) < ball:
            d = unit(g.normal(size=(ball, 3))) * (g.random(ball) ** (1 / 3))[:, None]; d[:, 1] = abs(d[:, 1]) * .85; r = d * (2.3 * (1 + .38 * blobs(g if not len(R) else np.random.default_rng(1), d.astype(F), 1.1, 2)))[:, None] if not len(R) else d * 2.2; w = s.cells.at(3, *r.T.astype(F)); R = np.concatenate([R, r[g.random(ball) < np.exp(-(w / .42) ** 2)].astype(F)])
        put(ball, R[:ball], tot * .33, .16, lg(.07, .20, ball), 1.2)
        put(nu, np.zeros((nu, 3)), tot * .30, .1, .03, 1.); o = slice(at - nu, at); G.a['born'][o] = t0 + .08 + 2.3 * g.random(nu) ** 1.35; G.a['m'][o] = 0; s.up = float(tot * .30 / nu); s.off = {}
        for a in 'ab': s.turn(b, a)
    def turn(s, b, a):
        G = b.g; s.off[a] = b.rng.uniform(0, s.cells.L, 3).astype(F)
        for e, q in enumerate('xyz'): G.a[a + q][:] = G.a[q] + s.off[a][e]
    def before(s, b, dt):
        G = b.g; t1 = b.t + dt; i = np.flatnonzero((G.born > b.t) & (G.born <= t1)); n = len(i)
        for a, o in (('a', 0), ('b', .5)):
            if math.floor(b.t / s.TURN + o) != math.floor(t1 / s.TURN + o): s.turn(b, a)
        if n: # fuel that goes on burning in the wreck
            g, t = b.rng, b.t; a = g.random(n) * 6.283; q = np.sqrt(g.random(n)); lobe = 1 + .35 * np.sin(a * 3 + t * 4) + .25 * np.sin(a * 5 - t * 7); R = (1.75 - .7 * ss(1.2, 2.2, t)) * q * lobe; G.x[i] = np.cos(a) * R; G.z[i] = np.sin(a) * R; G.y[i] = .1 + g.random(n) * .6; G.vx[i] = np.cos(a) * q; G.vz[i] = np.sin(a) * q; G.vy[i] = (2.5 + 3.5 * max(0, 1 - t / 1.2)) * (1.15 - .7 * q) * g.uniform(.6, 1.3, n); G.m[i] = s.up; G.T[i] = 1; G.late[i] = t - .95 + .35 * g.random(n) - .30 * ss(1.6, 2.3, t); G.born[i] = 0
            for a in 'ab':
                for e, c in enumerate('xyz'): G.a[a + c][i] = G.a[c][i] + s.off[a][e]
        if .4 < t1 < 1.2: G.tau *= F(math.exp(-dt / .25)); np.maximum(G.tau, F(.02), out=G.a['tau']) # the drops have burnt: gas and soot go where the air goes
        if ((s.T > b.t + 1e-6) & (s.T <= t1 + 1e-6)).any(): s.heat(b, t1)
    def heat(s, b, t):
        """cells of fire between dark cracks; the pattern moves with the gas, two of them take turns so that it never gets drawn out into threads"""
        G, C = b.g, s.cells; wa = 1 - abs(2 * (t / s.TURN % 1) - 1); wb = 1 - wa; q = F(1 / math.hypot(wa, wb)); A, B = [G.a['a' + k] for k in 'xyz'], [G.a['b' + k] for k in 'xyz']; mix = lambda i: (C.at(i, *A) * F(wa) + C.at(i, *B) * F(wb)) * q
        p = erf(np.abs(mix(0)) * F(.7071)); p *= F(.5) + F(.5) * np.minimum(erf(np.abs(mix(1)) * F(.7071)) * F(2.2), 1); ck = F(t) - G.late; share = np.interp(ck, *s.V).astype(F) + F(.13) * mix(2) - F(.25) * (1 - np.minimum(b.sense(3) * F(.3), 1)); w = np.clip((p - 1 + share) * F(3.2) + F(.5), 0, 1); w = w * w * (3 - 2 * w); lo = np.interp(ck, *s.Q).astype(F); G.T[:] = lo + (np.interp(ck, *s.P).astype(F) - lo) * w
    def now(s, t):
        k = max(0., 1 - t / 2.1)
        return dict(drag=.05 + .45 * ss(.4, .8, t), lift=30. * (1 - .22 * ss(.9, 1.4, t) - .18 * ss(1.7, 2.6, t)), fade=ss(.25, .5, t), hot=1., weight=0, conf=.12 + .10 * k, stir=((1.5, 13 * k + 2, .5), (.7, 17 * k + 3, .28), (.36, 13 * k + 2, .16)), swell=1.5 * math.exp(-t / .20), swell0=.45, brake=(2.4 * ss(.3, .7, t) * (1 - ss(1.4, 2., t)), 0), fine=(.07, 3.0, .05, 1.4), thin=(4. * ss(.5, 1.1, t) * (1 - .45 * ss(2.2, 3.4, t)), .9 - .35 * ss(1.5, 3., t)), walk=.00005 + .003 * ss(2.2, 3.6, t), walks=.004 * ss(2., 3.4, t), land=1., cfl=3.2, r0=.3, r1=1., dt=1 / 60, fall=.45)
    @staticmethod
    def look(t): late = ss(1.8, 3.4, t); return dict(heat=1., glow=.9, thick=3., cut=(.45 + 1.75 * ss(.25, .8, t)) * (1 - .55 * late), wide=.40 + .4 * late, relief=.9 - .15 * late, lump=.24, round=.09, even=.10, dir=1.7 - .4 * late, soft=.06 + .05 * late, leak=0., dens=1. if t < 2.1 else math.exp(-(t - 2.1) * .5))


class Screen:
    """White smoke shell: a bang throws smoking splinters out, their threads swell, burning pieces on the ground go on smoking for some seconds. It becomes one soft cloud with a few peaks, seen through at its foot and its rims, and drifts apart in long veils."""
    def __init__(s, c, b):
        g = np.random.default_rng(c['seed']); q = 1 / SCALE ** 2; N = int(c.get('grains', 3.0e6) * q); s.c = c; t0 = c['t0']; tot = c.get('area', 330.); m = 46; e = fan(g, m, .06, .98); s.v = e * (g.uniform(6., 15., m) ** 1. * (.62 + .55 * e[:, 1]))[:, None]; s.k = 2.3; s.burn = g.uniform(.30, .95, m); s.wob = wave(g, m, 5, 1.6, .8); s.fat = g.uniform(.7, 1.5, m)
        nt, nb = int(N * .30), int(N * .16); ng = N - nt - nb; G = b.g = Grains(N); G.nh = N; G.K = Grains.K + ('src', 'full'); G.a['src'] = np.zeros(N, F); G.a['full'] = np.zeros(N, F); G.a['tau'][:] = np.exp(g.uniform(math.log(.02), math.log(.07), N)); G.a['size'][:] = .015; G.a['tone'][:] = 1; G.a['life'][:] = np.exp(g.uniform(math.log(4.), math.log(22.), N))
        o = slice(0, nt); w = s.burn * np.linalg.norm(s.v, axis=1); j = g.choice(m, nt, p=w / w.sum()); G.a['src'][o] = j; G.a['born'][o] = t0 + 1e-3 + s.burn[j] * g.random(nt) ** 1.5; G.a['full'][o] = tot * .24 / nt
        o = slice(nt, nt + nb); d = unit(g.normal(size=(nb, 3))) * (g.random(nb) ** .45)[:, None]; d[:, 1] = abs(d[:, 1]); d *= (1 + .5 * blobs(g, d.astype(F), .9, 3))[:, None]; f0 = 1 - math.exp(-t0 / .16); q0 = math.exp(-t0 / .16) / .16
        for a, x in zip('xyz', d.T): G.a[a][o] = x * 1.7 * f0; G.a['v' + a][o] = x * 1.7 * q0
        G.a['y'][o] += .15; G.a['m'][o] = tot * .16 / nb; G.a['T'][o] = 1; G.a['tau'][o] = .10
        p = 11; a = g.random(p) * 6.283; r = 3.1 * np.sqrt((np.arange(p) + .3) / p); s.px, s.pz = np.cos(a) * r, np.sin(a) * r; s.t0 = g.uniform(.12, .7, p); s.dur = g.uniform(4., 9.5, p); w = s.dur * g.uniform(.5, 1.6, p); s.pr = g.uniform(.10, .26, p); s.pv = g.uniform(1.0, 2.1, p); o = slice(nt + nb, N); j = g.choice(p, ng, p=w / w.sum()); G.a['src'][o] = 100 + j; G.a['born'][o] = s.t0[j] + s.dur[j] * g.random(ng) ** 1.55; G.a['full'][o] = tot * .60 / ng; s.p = p
    def path(s, j, t):
        k = s.k; f = (1 - np.exp(-k * t)) / k; v = s.v[j]; x = v * f[:, None]; x[:, 1] += 9.81 / k * (f - t) + .4; return x
    def before(s, b, dt):
        G = b.g; i = np.flatnonzero((G.born > b.t) & (G.born <= b.t + dt)); n = len(i)
        if not n: return
        g = b.rng; j = G.src[i].astype(int); th = j < 100; P = np.zeros((n, 3)); V = np.zeros((n, 3))
        if th.any(): # splinters: the smoke stays where it was made and is dragged along a little
            jj = j[th]; t = G.born[i][th]; x = s.path(jj, t); v = (s.path(jj, t + .01) - x) * 100; w = s.wob(jj, (t * 1.7).astype(F)); r = (.10 * s.fat[jj] * np.exp(-t / .55) * np.clip(1 + .75 * w, .12, 2.6) + .012)[:, None]; P[th] = x + g.normal(size=x.shape) * r; V[th] = v * g.uniform(.05, .5, len(jj))[:, None];  P[th, 1] = np.maximum(P[th, 1], .05); G.T[i[th]] = .55
        gr = ~th
        if gr.any():
            jj = j[gr] - 100; k = len(jj); a = g.random(k) * 6.283; q = np.sqrt(g.random(k)); wob = .5 + .5 * np.sin(b.t * (3 + jj) + jj * 2.1); P[gr] = np.stack([s.px[jj] + np.cos(a) * q * s.pr[jj], .03 + .15 * g.random(k), s.pz[jj] + np.sin(a) * q * s.pr[jj]], 1); V[gr] = np.stack([np.cos(a) * q * .8, s.pv[jj] * (1.25 - .7 * q) * (.6 + .8 * wob), np.sin(a) * q * .8], 1); G.T[i[gr]] = 1
        for e, a in enumerate('xyz'): G.a[a][i] = P[:, e]; G.a['v' + a][i] = V[:, e]
        G.m[i] = G.full[i]; G.born[i] = 0
        if th.any(): G.a['m'][i[th]] *= np.clip(.75 + .9 * s.wob(j[th], (G.a['tau'][i[th]] * 0 + b.t * 2.3).astype(F)), .15, 2.4) # threads are lumpy, not hoses
    def now(s, t):
        k = .30 + .70 * math.exp(-t / 3.); f = 1 + 2.2 * math.exp(-t / .35)
        return dict(drag=.35, lift=4.2, hot=1., cool=.42, weight=0., conf=.10, stir=((2.6, 1.5 * k * f, 1.6), (1.2, 2.2 * k * f, .8), (.55, 2.0 * k * f, .4)), fine=(.10, 3.0, .07, 1.5), walk=.0005 + .0012 * ss(1.5, 8., t), walks=.003, fade=ss(4., 10., t), land=0., cfl=3.0, r0=.3, r1=1.2, dt=1 / 40 if t < 3 else 1 / 24, brake=(0, .10 * ss(2., 6., t)), fall=.15)
    @staticmethod
    def look(t): late = ss(3., 14., t); return dict(heat=0., thick=1., cut=.26 * (1 - .7 * late), wide=.9, relief=.66 - .26 * late, lump=.30 + .14 * late, round=0., even=0., dir=1.35 - .25 * late, soft=.20 + .10 * late, thin=.36, leak=.008, deep=1.6)


class Puff:
    """A puff of soft smoke or dust in free air: some fifty small billows that swell, roll into each other and dissolve into long veils. Takes any colour."""
    def __init__(s, c, b):
        g = np.random.default_rng(c['seed']); q = 1 / SCALE ** 2; N = int(c.get('grains', 2.2e6) * q); s.c = c; tot = c.get('area', 15.); m = 54; e = unit(g.normal(size=(m, 3))); a = .84 * g.random(m) ** .42; pos = e * a[:, None] * np.array([1.12, .80, 1.]) + g.normal(size=(m, 3)) * .06; r = g.uniform(.15, .44, m) * (1.2 - .42 * a / .84); w = r ** 2.4; j = g.choice(m, N, p=w / w.sum()); d = unit(g.normal(size=(N, 3))) * (g.random(N) ** .42)[:, None]; d *= (1 + .5 * blobs(g, (d + pos[j] * 3).astype(F), .8, 3))[:, None]; G = b.g = Grains(N); G.nh = N
        ax = unit(g.normal(size=(m, 3))); P = pos[j] + d * r[j][:, None]; V = P * .7 + (e * (1.1 + 1.5 * g.random(m)[:, None]))[j] + np.cross(ax[j], d) * 1.5; V[:, 1] += .3
        for e, a in enumerate('xyz'): G.a[a][:] = P[:, e]; G.a['v' + a][:] = V[:, e]
        G.a['m'][:] = tot / N; G.a['T'][:] = 1; G.a['tau'][:] = np.exp(g.uniform(math.log(.03), math.log(.12), N)); G.a['size'][:] = .008; G.a['tone'][:] = 1; G.a['life'][:] = np.exp(g.uniform(math.log(2.2), math.log(11.), N))
    def now(s, t):
        k = .2 + .8 * math.exp(-t / 2.4); f = 1 + 1.2 * math.exp(-t / .35)
        return dict(drag=.55, lift=.5, hot=1., cool=.5, conf=.14, stir=((1.15, .75 * k * f, 1.3), (.55, 1.7 * k * f, .7), (.27, 1.9 * k * f, .35)), fine=(.13, 3.0, .10, 1.5), walk=.0005 + .0024 * ss(.7, 4.5, t), walks=.003, fade=ss(1.2, 5., t), land=0., cfl=3., r0=.3, r1=1.2, dt=1 / 40 if t < 2 else 1 / 24, fall=.05)
    @staticmethod
    def look(t): late = ss(1.4, 6.5, t); return dict(heat=0., thick=1., cut=.16 * (1 - .75 * late), wide=.95, relief=.55 - .28 * late, lump=.17 + .16 * late, dir=1.35 - .25 * late, soft=.20 + .10 * late, thin=.32, leak=.010, deep=1.9)


class Jet:
    """Smoke that a shot drives out of the barrel, to the right: a torn tongue of flame for some hundredths of a second, then a train of rolling lumps that the air stops after four metres and that thins out into rags. The game turns the picture into the direction of the barrel, so nothing rises here."""
    def __init__(s, c, b):
        g = np.random.default_rng(c['seed']); q = 1 / SCALE ** 2; n = int(c.get('grains', 2.4e6) * q); s.c = c; tot = c.get('area', 46.); G = b.g = Grains(n); G.nh = n; t0 = c['t0']; tau = .055; f0 = 1 - math.exp(-t0 / tau); q0 = math.exp(-t0 / tau) / tau
        m = 44; x = 3.7 * g.random(m) ** .85; x[:6] = np.linspace(.15, 1.1, 6); a = g.random(m) * 6.283; e = (.05 + .30 * x) * np.sqrt(g.random(m)) * (1 - .35 * ss(2.6, 3.7, 3.)); C = np.stack([x, np.cos(a) * e, np.sin(a) * e], 1); r = np.clip(.10 + .155 * x, 0, .48) * g.uniform(.55, 1.45, m); w = r ** 2.3; j = g.choice(m, n, p=w / w.sum())
        d = unit(g.normal(size=(n, 3))) * (g.random(n) ** .42)[:, None]; d *= (1 + .62 * blobs(g, (d + C[j] * 3).astype(F), .8, 3))[:, None]; d[:, 0] *= 1.35; P = C[j] + d * r[j][:, None]; P[:, 0] = np.maximum(P[:, 0], .02); ax = unit(g.normal(size=(m, 3))); V = P * q0 + np.cross(ax[j], d) * 5.5 * r[j][:, None] / .3
        for k, y in enumerate('xyz'): G.a[y][:] = P[:, k] * f0; G.a['v' + y][:] = V[:, k]
        G.a['T'][:] = 1.25 * np.exp(-(P[:, 0] / 2.3) ** 2) * g.uniform(.7, 1.1, n); G.a['m'][:] = tot / n; G.a['life'][:] = np.exp(g.uniform(math.log(.7), math.log(4.5), n)); G.a['tau'][:] = np.exp(g.uniform(math.log(.02), math.log(.10), n)); G.a['size'][:] = .012; G.a['tone'][:] = 1
    def now(s, t):
        k = .22 + .78 * math.exp(-t / .8); f = 1 + 2.2 * math.exp(-t / .2); br = 5 * ss(.04, .1, t) * (1 - ss(.25, .5, t))
        return dict(drag=.45, lift=0., cool=0., conf=.12, brake=(br, br), stir=((1.7, 3.2 * k * f, .7), (.8, 4.6 * k * f, .4), (.36, 3.6 * k * f, .2)), fine=(.11, 3.0, .08, 1.5), walk=.0004 + .002 * ss(.4, 2.4, t), walks=.003, fade=ss(.35, 1.5, t), land=0., cfl=3., r0=.3, r1=1.2, dt=1 / 60 if t < 1 else 1 / 30, fall=0.)
    @staticmethod
    def look(t): late = ss(.5, 2.6, t); return dict(heat=1.1 * math.exp(-(t / .07) ** 2), glow=.8, thick=1.1, cut=.26 * (1 - .8 * late), wide=.9, relief=.6 - .30 * late, lump=.17 + .15 * late, dir=1.4 - .3 * late, soft=.18 + .12 * late, thin=.34, leak=.010, deep=2.0)


class Flame:
    """Fuel that burns on: tongues that tear off, a pale yellow root, orange cells between darker ones, red tips and a little soot. A loop: the end is blended into the beginning. c: base (radius m), up (speed at the root), lift, burn (seconds a grain glows), draw (how much the air pulls the flame together)."""
    T = ((0, .06, .2, .45, .7, .9, 1.05, 1.3), (.62, .74, .70, .56, .43, .28, .12, .05)) # heat by age / burn
    def __init__(s, c, b):
        g = np.random.default_rng(c['seed']); q = 1 / SCALE ** 2; end = c['warm'] + c['dur'] * (1 + (c['blend'] + 1) / c['frames']); n = int(c.get('grains', 2.6e6) * q); s.c = c; G = b.g = Grains(n); G.nh = n; G.K = Grains.K + ('ax', 'ay', 'az', 't0', 'full'); s.T_ = times(c); s.cells = Cells(c['seed'] + 7, (c['base'] * 1.0 + .15, c['base'] * .42 + .06, c['base'] * 2.2)); s.off = g.uniform(0, s.cells.L, 3).astype(F)
        for a in G.K[-5:]: G.a[a] = np.zeros(n, F)
        s.end = end; G.a['born'][:] = c['t0'] + 1e-3 + end * np.sort(g.random(n)); G.a['t0'][:] = G.a['born']; G.a['full'][:] = c['area'] / (n * c['burn'] / end); G.a['tau'][:] = np.exp(g.uniform(math.log(.02), math.log(.06), n)); G.a['size'][:] = .008; G.a['tone'][:] = 1; G.a['life'][:] = c['burn'] * np.clip(g.normal(1., .22, n), .45, 1.7)
    def before(s, b, dt):
        G, c = b.g, s.c; i = np.flatnonzero((G.born > b.t) & (G.born <= b.t + dt)); n = len(i); t = b.t
        for k in range(3): # the air calms down below the open lid, else swirls that come back in through it feed on themselves
            V = b.field(k); h = max(4, round(1.4 / b.dx)); V[:, -h:, :] *= (1 - np.linspace(0, 1, h, dtype=F) ** 2 * F(min(1, 14 * dt)))[None, :, None]
        if n:
            g = b.rng; a = g.random(n) * 6.283; q = np.sqrt(g.random(n)); lobe = 1 + .38 * np.sin(a * 2 + t * 5.1) + .30 * np.sin(a * 3 - t * 7.7 + 1) + .18 * np.sin(a * 5 + t * 13.); R = c['base'] * q * np.maximum(lobe, .15); pulse = .72 + .5 * np.sin(t * 11. + 2 * np.sin(a + t * 3)) * (1 - q) + .28 * np.sin(t * 23 + a * 2); G.x[i] = np.cos(a) * R; G.z[i] = np.sin(a) * R; G.y[i] = .03 + g.random(n) * .12; G.vy[i] = c['up'] * (1.25 - .75 * q) * g.uniform(.6, 1.35, n) * pulse; G.vx[i] = np.cos(a) * q * .5; G.vz[i] = np.sin(a) * q * .5; G.m[i] = G.full[i] * np.clip(pulse, .25, 1.6); G.T[i] = 1; G.born[i] = 0
            for k, e in enumerate('xyz'): G.a['a' + e][i] = G.a[e][i] * F(.9) + s.off[k] + (F(t * c['up'] * .55) if e == 'y' else F(0)) # the pattern is renewed with the fuel
        age = np.maximum(F(t + dt) - G.t0, 0) / G.life; G.a['T'][:] = np.where(G.m > 0, np.interp(age, (0, .5, 1.1), (1., .75, .25)).astype(F), 0) # what lifts the gas
        G.a['m'][(age > 1.28) & (G.m > 0)] *= F(math.exp(-dt / .05)); G.a['born'][:] = np.where(age > 1.8, 1e9, G.born); G.a['m'][age > 1.8] = 0
        if ((s.T_ > b.t + 1e-6) & (s.T_ <= b.t + dt + 1e-6)).any(): s.glow(b, b.t + dt)
    def glow(s, b, t):
        G, C = b.g, s.cells; X = [G.ax, G.ay, G.az]; p = erf(np.abs(C.at(0, *X)) * F(.7071)) * (F(.55) + F(.45) * np.minimum(erf(np.abs(C.at(1, *X)) * F(.7071)) * F(2.), 1)); age = np.maximum(F(t) - G.t0, 0) / G.life; h = np.interp(age, *s.T).astype(F); dark = np.clip(F(1.25) * age - F(.12), 0, 1); w = np.clip((p - F(.30) - F(.22) * dark) * F(3.4) + F(.5), 0, 1); thin = np.minimum(b.sense(3) * F(s.c.get('thin', .35)), 1); G.a['T'][:] = np.where(G.m > 0, h * (F(1) - dark * F(.62) * (1 - w)) * (F(.80) + F(.20) * thin), 0)
    def now(s, t):
        u = s.c['up']; k = s.c.get('stir', 1.); L = s.c['base']
        return dict(drag=.5, lift=s.c['lift'], hot=1., conf=.12, brake=(.8, .25), stir=((L * 1.5, 11. * k, .5), (L * .72, 14. * k, .28), (L * .33, 11. * k, .15)), fine=(.10, 3.0, .07, 1.5), walk=.0001, walks=.001, fade=0, land=0., cfl=3., r0=.3, r1=1.2, dt=1 / 60, fall=0.)
    @staticmethod
    def look(t): return dict(heat=1., glow=.75, thick=1.6, cut=.55, wide=.55, relief=.5, lump=.12, round=.03, even=.10, dir=1.2, soft=.15, thin=.4, leak=.01)


SCENES = {
    'earth_a': dict(scene=Earth, seed=3, t0=.022, frames=36, dur=4.4, pow=1.9, cell=(512, 512), cols=6, lum=1.65, look=Earth.look, grids=[(0, (13.2, 9.7, 13.2), .055), (.30, (15.4, 14.3, 15.4), .07), (1.1, (17.3, 20.2, 17.3), .09), (2.3, (19.4, 25.9, 19.4), .115)]),
    'earth_b': dict(scene=Earth, seed=11, lean=(.20, -.05), wide=1.16, t0=.022, frames=36, dur=4.4, pow=1.9, cell=(512, 512), cols=6, lum=1.65, look=Earth.look, grids=[(0, (14.1, 9.7, 13.2), .055), (.30, (16.8, 14.3, 15.4), .07), (1.1, (18.7, 18.7, 17.3), .09), (2.3, (20.2, 24.8, 19.4), .115)]),
    'soft_a': dict(scene=Puff, seed=21, t0=.02, frames=36, dur=8., pow=1.9, cell=(384, 384), cols=6, floor=False, lum=2.4, look=Puff.look, grids=[(0, (5.8, 5.8, 5.8), .045), (1.2, (7.7, 7.7, 7.7), .06), (3.5, (9.6, 9.6, 9.6), .075)]),
    'soft_b': dict(scene=Puff, seed=34, t0=.02, frames=36, dur=8., pow=1.9, cell=(384, 384), cols=6, floor=False, lum=2.4, look=Puff.look, grids=[(0, (5.8, 5.8, 5.8), .045), (1.2, (7.7, 7.7, 7.7), .06), (3.5, (9.6, 9.6, 9.6), .075)]),
    'jet_a': dict(scene=Jet, seed=8, t0=.012, frames=36, dur=3., pow=1.8, cell=(384, 256), cols=6, floor=False, lum=2.3, hot=1.3, look=Jet.look, grids=[(0, (12.0, 5.8, 5.8), .05), (.5, (15.4, 8.6, 8.6), .07)]),
    'fire': dict(scene=Flame, seed=15, base=.72, up=2.4, lift=16., burn=.95, stir=.85, area=20., t0=0., warm=1.7, frames=32, blend=8, dur=1.6, loop=True, cell=(384, 384), cols=8, lum=1.65, hot=1.3, look=Flame.look, grids=[(0, (4.8, 7.7, 4.8), .035)]),
    'torch': dict(scene=Flame, seed=16, base=.34, up=14., lift=9., burn=1.05, area=14., stir=1.25, t0=0., warm=1.6, frames=32, blend=8, dur=1.6, loop=True, cell=(256, 512), cols=8, lum=1.65, hot=1.3, look=Flame.look, grids=[(0, (4.0, 9.6, 4.0), .035)]),
    'screen_a': dict(scene=Screen, seed=4, t0=.02, frames=36, dur=18., pow=2.2, cell=(512, 512), cols=6, lum=2.3, look=Screen.look, grids=[(0, (8.0, 6.4, 8.0), .05), (.45, (12.4, 8.3, 12.4), .065), (2.2, (17.3, 11.5, 17.3), .09), (6., (21.1, 14.1, 21.1), .11)]),
    'fireball': dict(scene=Fire, seed=5, t0=.03, frames=36, dur=3.6, pow=1.55, cell=(512, 512), cols=6, lum=1.65, hot=1.3, look=Fire.look, grids=[(0, (14.1, 8.8, 14.1), .055), (.45, (15.7, 12.3, 15.7), .07), (1.2, (17.3, 17.3, 17.3), .09)]),
}
