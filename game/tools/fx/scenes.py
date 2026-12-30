"""The explosions that gas.py simulates. Metres and seconds at scale 1. Every scene: dt(s) = time step, step(s, dt), cones(t) = crisp spikes drawn on top while they are still needles.
Heights are real: the camera looks down 35 degrees, so on the picture they shrink to 82 %."""
import math
import numpy as np

CP, SP = math.cos(math.radians(35.264)), math.sin(math.radians(35.264))

ss = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(min(1., max(0., (x - a) / (b - a))))


def fan(g, n, low, high=1.):
    """n directions over a half ball, evenly spread; low..high: sine of the elevation"""
    i = np.arange(n) + g.random(n) * .8; y = low + (high - low) * i / n; a = np.arange(n) * 2.39996 + g.random(n) * .5 + g.random() * 6.28; c = np.sqrt(1 - np.minimum(y, 1) ** 2); return np.stack([np.cos(a) * c, y, np.sin(a) * c], 1)


class Earth:
    """Shell or mortar bomb on soft ground: thin spikes of earth in a wide fan, a bundle of thick ones in the middle that swells into a column, low billows that run over the ground."""
    D = 12.; HOLD = .20
    def __init__(s, c, dx):
        g = np.random.default_rng(c['seed'] * 7 + 1); s.c, s.dx = c, dx; s.set = {}
        def jets(k, n, low, high, L, up, r0, r1, front):
            e = fan(g, n, low, high); e[:, 1] = np.maximum(e[:, 1], (front + SP * e[:, 2]) / CP); e /= np.linalg.norm(e, axis=1)[:, None] # what flies towards the camera must not hang down in front of the hole
            s.set[k] = dict(e=e, L=(g.uniform(*L, n) + up * e[:, 1] ** 2) * g.uniform(.84, 1.1, n), r0=g.uniform(*r0, n), r1=g.uniform(*r1, n), seed=g.random(n))
        jets('sp', 84, .30, 1., (4.0, 5.9), 2.7, (.12, .18), (.012, .03), .02); jets('body', 62, .88, 1., (1.6, 4.4), 3.6, (.20, .32), (.07, .15), .5); jets('foot', 40, .04, .30, (2.0, 4.4), 0, (.16, .27), (.08, .18), -.16); s.g = g
    def dt(s, q): return 1 / 240 if q.t < .1 else 1 / 160 if q.t < .3 else 1 / 100 if q.t < .8 else 1 / 75
    def rows(s, k, t, dens, temp, rough, hold, D):
        b = s.set[k]; f = 1 - math.exp(-D * t); n = len(b['L']); L = b['L'] * f; z = np.zeros(n); o = np.ones(n); w = min(1, .35 + t / .06)
        return np.stack([z, z + .10, z, *b['e'].T, L, b['r0'] * w, b['r1'] * w, o, o * dens, o * temp, z, b['L'] * D * (1 - f), o * rough, o * 1.1, b['seed'], o * hold, z], 1)
    def step(s, q, dt):
        t = q.t + dt
        if q.t < s.HOLD:
            r = .3 + .7 * min(1, t / .12); q.shapes([[0, r * .8, 0, 0, 1, 0, 1.4, r, r * .7, 1, .9, 1., 4, 16, .5, 1.2, .3, .5, 5]])
            q.shapes(s.rows('foot', t, .95, .06, .6, .9, 11.)); q.shapes(s.rows('body', t, 1.0, .55, .6, .95, 12.)); q.shapes(s.rows('sp', t, .92, .02, .45, 1., s.D)); q.stir(.4, 2.0 * dt * 60, drift=q.t * 40)
        else:
            # earth keeps shooting out of the hole for a while: the column stands on a solid foot and grows
            k = max(0., 1 - (t - s.HOLD) / 1.15)
            if k > 0:
                n = 11; a = np.arange(n) * 2.4 + t * 1.3; R = .20 + .80 * (np.arange(n) % 4) / 3; o = np.ones(n); q.shapes(np.stack([np.cos(a) * R, o * .22, np.sin(a) * R, np.cos(a) * .16, o, np.sin(a) * .16, o * .8, (.30 + .12 * np.sin(a * 5 + t * 9)) * (.6 + .4 * k), o * .2, o, o, o * (.25 + .4 * k), o * 9. * k ** .7, o * 10. * k ** .7, o * .5, o * 1.2, np.sin(a * 3) * .5 + .5, o * .45, o * 1.0 * k], 1))
                g = q.rng; m = int(430 * dt * k ** .5 + g.random()); a = g.random(m) * 6.283; R = .75 * np.sqrt(g.random(m)); up = g.uniform(4.5, 11.5, m) * k ** .7; out = g.uniform(.3, 1.9, m); q.puffs(x=np.cos(a) * R, y=.25, z=np.sin(a) * R, vx=np.cos(a) * out, vy=up, vz=np.sin(a) * out, r0=g.uniform(.14, .26, m), r1=g.uniform(.42, .80, m), tau=.55, life=g.uniform(1.2, 2.4, m), fade=g.uniform(1., 2., m), follow=1.4, weight=8., tone=g.uniform(.62, .92, m), creep=.05, soft=.03)
            f = max(0., 1.8 - t); q.stir(.5, (.25 + 1.2 * (1 - ss(.2, .45, t))) * dt * 60 * min(1, f), drift=q.t * 20); q.stir(1.6, .9 * dt * 60 * min(1, f), drift=q.t * 6 + 7)
        if q.t < .14 <= t: s.lumps(q, t)
        q.step(dt, lift=26., weight=9., conf=.22 if t < 1.6 else .10, cool=(.55, .2), loss=(.03 if t < 1.6 else .14, .42 * ss(.2, .35, t) * (1 - ss(.8, 1.1, t)) + (0 if t < 1.6 else .02)))
    def lumps(s, q, t):
        """the spikes break up into lumps: strings of puffs on their way, which swell to round-topped fingers and grow together to a cauliflower"""
        g = q.rng
        for k, D, gap, first in (('sp', s.D, .30, .30), ('body', 12., .24, .15), ('foot', 11., .26, .2)):
            b = s.set[k]; f = 1 - math.exp(-D * t)
            for e, L, r0, r1 in zip(b['e'], b['L'], b['r0'], b['r1']):
                l = L * f; n = max(2, int(l * (1 - first) / gap)); h = first + (1 - first) * (np.arange(n) + g.random(n)) / n; p = e * (h * l)[:, None]; v = e * (h * L * D * (1 - f) * g.uniform(.8, 1.2, n))[:, None]; r = r0 + (r1 - r0) * h; c = dict(x=p[:, 0], y=p[:, 1] + .1, z=p[:, 2], vx=v[:, 0], vy=v[:, 1], vz=v[:, 2], seed=g.random(n))
                if k == 'sp': q.puffs(**c, r0=r * .8, r1=g.uniform(.13, .30, n) * (1.3 - .5 * h), tau=.25, life=g.uniform(.12, .5, n) * (1.3 - .5 * h), fade=.35, follow=2., weight=15., tone=g.uniform(.8, 1.1, n))
                elif k == 'body': q.puffs(**{**c, 'vy': v[:, 1] + 4.5 * h}, r0=r * .9, r1=g.uniform(.34, .66, n), tau=.42, life=g.uniform(1.1, 2.6, n), fade=g.uniform(1., 2., n), follow=1.2, weight=9., tone=g.uniform(.72, 1.02, n), creep=.05, soft=.03)
                else: q.puffs(**c, r0=r * .9, r1=g.uniform(.38, .85, n), tau=.5, life=g.uniform(.9, 2.6, n), fade=g.uniform(1., 2., n), follow=5., weight=2., tone=g.uniform(1.0, 1.35, n), creep=.08, soft=.04)
    def cones(s, t):
        """thin spikes until the simulated ones have swollen"""
        k = 1 - min(1, max(0, (t - .17) / .14))
        if k <= 0: return np.zeros((0, 12))
        A = []
        for n_, q in (('sp', 1.), ('body', .9)): b = s.set[n_]; f = 1 - math.exp(-s.D * t); n = len(b['L']); z = np.zeros(n); o = np.ones(n); w = min(1, .35 + t / .06); A.append(np.stack([z, z + .1, z, *b['e'].T, b['L'] * f * q, b['r0'] * w * k ** .5, b['r1'] * .5 * k, o, o * 0, b['seed']], 1))
        return np.concatenate(A)
    @staticmethod
    def look(t): return dict(sigma=14 if t < 1.4 else 14 * math.exp(-(t - 1.4) * .28), lo=.07 + .55 * (1 - ss(.08, .26, t)), hi=.36 + .55 * (1 - ss(.08, .26, t)), heat=1.1 * math.exp(-(t / .14) ** 2), heat0=.42, light=.42, many=.05, manys=.10, relief=.94, wrap=.40, hide=1., whole=1., whole_s=3.,
        gas=1 - .85 * ss(.22, .42, t))


class Fire:
    """Burning fuel: a star of yellow-white tongues over the ground, a rolling ball that breaks up into orange cells, then a black column. d is soot, T fire."""
    HOLD = .20
    def __init__(s, c, dx):
        g = np.random.default_rng(c['seed'] * 7 + 1); s.c, s.dx, s.g = c, dx, g; s.set = {}
        def jets(k, n, low, high, L, r0, r1): e = fan(g, n, low, high); s.set[k] = dict(e=e, L=g.uniform(*L, n), r0=g.uniform(*r0, n), r1=g.uniform(*r1, n), seed=g.random(n))
        jets('low', 13, .0, .22, (3.8, 7.2), (.50, .95), (.02, .05)); jets('up', 13, .55, 1., (2.0, 4.6), (.34, .62), (.14, .30))
    def dt(s, q): return 1 / 200 if q.t < .2 else 1 / 130 if q.t < .5 else 1 / 100 if q.t < 1.2 else 1 / 70
    rows = Earth.rows
    def step(s, q, dt):
        t = q.t + dt
        if q.t < s.HOLD: r = .45 + .65 * min(1, t / .1); q.shapes([[0, .8, 0, 0, 1, 0, .5, r, r, 1, 1, 1., 3, 7, .35, .7, .3, .5, 10]]); q.shapes(s.rows('up', t, 1., 1., .4, .85, 7.))
        if q.t < .5: q.shapes(s.rows('low', t, 1., 1., .4, .5, 5.5) * np.array([1] * 6 + [.8] + [1] * 5 + [.4, .4] + [1] * 5))
        if q.t < 2.7: # fuel at the foot, later only soot
            k = max(0., 1 - t / 1.3); b = 1 - ss(1.0, 1.35, t); e = 1 - ss(1.9, 2.7, t); n = 12; a = np.arange(n) * 2.4 + t * 1.7; R = 2.0 * np.sqrt((np.arange(n) + .5) / n); o = np.ones(n); q.shapes(np.stack([np.cos(a) * R, o * .15, np.sin(a) * R, np.cos(a) * .4, o, np.sin(a) * .4, o * .6, (.34 + .26 * k + .1 * np.sin(a * 5 + t * 11)) * (.5 + .5 * e), o * .2, o, o * e, o * (.30 + .62 * b), o * (3 + 4 * k), o * (4 + 4 * k), o * .5, o * .9, np.sin(a * 3) * .5 + .5, o * .3, o * 1.5], 1))
        if q.t < 1.4: q.src = ((q.T > .45) * q.T * (2.5 * math.exp(-t / .48))).astype(np.float32) # hot gas needs more room
        k = max(0., 1.6 - t); q.stir(.42, 2.0 * dt * 60 * k, drift=q.t * 26); q.stir(1.3, 1.8 * dt * 60 * k, drift=q.t * 8 + 7)
        q.step(dt, lift=28. + 6 * ss(1., 1.5, t), weight=0, conf=.34 if t < 1.4 else .18, cool=(.10 + 1.35 * ss(.85, 1.6, t) + .9 * ss(1.7, 2.4, t), 0), mix=.035, loss=(0 if t < 1.6 else .22, 0 if t < 1.6 else .03))
    def cones(s, t):
        """tongues with sharp tips that lick over the ground"""
        k = 1 - ss(1., 1.7, t); f = 1 - math.exp(-5.5 * t)
        if k <= 0: return np.zeros((0, 12))
        A = []; sh = s.set['low']
        for e, L, r0, r1, q in zip(sh['e'], sh['L'], sh['r0'], sh['r1'], sh['seed']):
            p = np.array([0, .30, 0.]) + e * .4; side = np.array([-e[2], 0, e[0]]); w = min(1, .4 + t / .15) * k; l = L * f * (.7 + .3 * k); d = e.copy(); T = 1.45 - .85 * ss(.9, 1.6, t); R = np.array([1., .92, .66, .04]) * r0 * .55 * w
            for i in range(3):
                d = d + side * (.30 * math.sin(q * 40 + i * 2.1)) + np.array([0, (-.10, .02, .16)[i], 0]); d /= np.linalg.norm(d); m = l * (.36, .34, .30)[i]; A.append([*p, *d, m, R[i], R[i + 1], 1, -T, q + i * .13]); p = p + d * m
        return np.array(A)
    @staticmethod
    def look(t): return dict(sigma=14 if t < 1.8 else 14 * math.exp(-(t - 1.8) * .35), lo=.10, hi=.42, heat=1.03 + .3 * (1 - ss(.05, .2, t)), cap=1.25 - .25 * ss(.06, .22, t), cells=.34 + .30 * min(1.2, t), cells_y=.8 + 2.2 * t, fold=.18 + .35 * ss(.6, 1.4, t), light=1., many=.05, manys=.10, relief=.94, wrap=.3, hide=2.2, heatp=1., whole=.8, whole_s=.8)


class Billow:
    """Dense puff of smoke for everything: bursts out, then keeps rolling and slowly thins out. Hangs free in the air."""
    HOLD = .2
    def __init__(s, c, dx):
        g = np.random.default_rng(c['seed'] * 7 + 1); s.c, s.dx, s.g = c, dx, g; n = 46; e = fan(g, n, -.92, 1.); s.set = dict(p=dict(e=e, L=g.uniform(1.5, 3.0, n) * (1 + .25 * e[:, 1]), r0=g.uniform(.5, .9, n), r1=g.uniform(.3, .62, n), seed=g.random(n)))
    def dt(s, q): return 1 / 120 if q.t < .3 else 1 / 80 if q.t < 1 else 1 / 45 if q.t < 3 else 1 / 30
    def step(s, q, dt):
        t = q.t + dt
        if q.t < s.HOLD: q.shapes([[0, 0, 0, 0, 1, 0, 0, .4 + 1.2 * min(1, t / .15), 1, 1, 1, .5, 0, 0, .35, .5, .3, .5, 6]]); q.shapes(Earth.rows(s, 'p', t, 1., .30, .5, .8, 7.))
        k = math.exp(-t / 1.6); q.stir(.55, 1.5 * dt * 60 * k + .05 * dt * 60, drift=q.t * 9); q.stir(1.6, 1.1 * dt * 60 * k + .10 * dt * 60, drift=q.t * 3 + 7)
        q.step(dt, lift=7., weight=0, conf=.22 * k + .05, cool=(.25, 0), loss=(.01 + .16 * ss(3., 7., t), .012 * ss(3., 6., t)))
    @staticmethod
    def look(t): return dict(sigma=11 * math.exp(-max(0, t - 2.) * .22), lo=.08, hi=.42, light=.9, many=.20, manys=.10, relief=.85, wrap=.45, whole=.6, whole_s=.45)


class Torch:
    """Jet of burning fuel, standing upright: whitish yellow with torn orange tips"""
    def __init__(s, c, dx): s.c, s.dx = c, dx
    def dt(s, q): return 1 / 150
    def step(s, q, dt):
        t = q.t; w = 1 + .12 * math.sin(t * 9) + .08 * math.sin(t * 23 + 1); q.shapes([[.05 * math.sin(t * 13), .02, .05 * math.cos(t * 11), .06 * math.sin(t * 5), 1, .06 * math.cos(t * 7), .5, .26 * w, .34 * w, 1, 1, 1, 7.5 * w, 9 * w, .5, 1.6, (t * 3) % 1, .5, .6]])
        q.stir(.35, 2.2 * dt * 60, drift=q.t * 14); q.stir(1.0, 1.5 * dt * 60, drift=q.t * 5 + 7); q.step(dt, lift=26., conf=.30, cool=(.55, .35), mix=.030, loss=(.7, .16))
    @staticmethod
    def look(t): return dict(sigma=9, lo=.10, hi=.5, heat=1., light=1., many=.05, relief=.9, wrap=.4, hide=.7, heatp=2., whole=.4)


class Pool:
    """Fire on the ground: a carpet of flames that keep tearing off"""
    def __init__(s, c, dx): s.c, s.dx = c, dx; g = np.random.default_rng(c['seed']); s.p = g.random((13, 4))
    def dt(s, q): return 1 / 110
    def step(s, q, dt):
        t = q.t; n = len(s.p); a = s.p[:, 0] * 6.283; R = 1.25 * np.sqrt((np.arange(n) + .5) / n); o = np.ones(n); w = np.clip(.62 + .6 * np.sin(t * (4 + 7 * s.p[:, 1]) + s.p[:, 2] * 6.283), 0, 1.1); q.shapes(np.stack([np.cos(a + np.arange(n) * 2.4) * R, o * .02, np.sin(a + np.arange(n) * 2.4) * R, o * 0, o, o * 0, o * .16, .10 + .20 * w, .06 + .16 * w, o, o * w, o * w, o * 1.4, o * 2.2, o * .5, o * 1.6, (s.p[:, 3] + t) % 1, o * .35, o * 0], 1))
        q.stir(.35, 1.1 * dt * 60, drift=q.t * 9); q.stir(1.0, 1.0 * dt * 60, drift=q.t * 3 + 7); q.step(dt, lift=22., conf=.28, cool=(.6, .3), mix=.020, loss=(.6, .16))
    look = Torch.look


SCENES = {
    # the hit of a shell on soft ground: spikes, column, billows
    'earth_a': dict(scene=Earth, size=(14.2, 18, 14.2), dx=.075, grids=[(0, (11.2, 10.8, 11.2), .075), (.42, (14.4, 13.2, 14.4), .075), (1.05, (15.6, 18, 15.6), .075)], puffs=1, seed=3, frames=36, dur=4.4, pow=1.9, cell=(340, 340), cols=6, lum=1.65, look=Earth.look),
    # burning fuel of a vehicle: liquid fire, orange cells, black column
    'fireball': dict(scene=Fire, size=(15.4, 16.6, 15.4), dx=.08, grids=[(0, (12.8, 7.7, 12.8), .08), (.4, (15.4, 11.5, 15.4), .08), (1.05, (15.4, 16.6, 15.4), .08)], seed=5, frames=36, dur=3.6, pow=1.55, cell=(340, 340), cols=6, lum=1.65, hot=1.3, look=Fire.look),
    # smoke for screens, columns, clouds of dust
    'billow_a': dict(scene=Billow, size=(12, 12, 12), dx=.08, seed=8, frames=36, dur=8., pow=1.9, cell=(256, 256), cols=6, floor=False, free=1, lum=1.65, look=Billow.look),
    # flames that burn on and on
    'torch': dict(scene=Torch, size=(3.4, 7.4, 3.4), dx=.036, seed=4, frames=32, blend=8, loop=1, warm=1.2, dur=1.6, cell=(128, 256), cols=8, lum=1.65, hot=1.3, look=Torch.look),
    'fire': dict(scene=Pool, size=(4.6, 5, 4.6), dx=.04, seed=6, frames=32, blend=8, loop=1, warm=1.6, dur=1.6, cell=(192, 192), cols=8, lum=1.65, hot=1.3, look=Pool.look),
}
