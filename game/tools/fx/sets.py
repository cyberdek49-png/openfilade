"""The flipbook sets: how each effect starts, burns, rolls and dies. Metres and seconds; the ground is y = 0; +z is towards the viewer."""
import math
import numpy as np
from bake import ss, F, Sim, loop_field, loop_puffs

SETS = {}
def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
def ball(rng, m): return unit(rng.normal(size=(m, 3))) * rng.random((m, 1)) ** (1 / 3)


# --- explosion_big: petrol/HE fireball that rolls up into dark smoke, with a stem of cooler smoke sucked up from the ground. ----------------------
def big_init(s, c):
    g = s.rng; m = 3200; q = ball(g, m) * np.array([1.5, 1.3, 1.5]); q[:, 1] = np.abs(q[:, 1]) + .3
    d = unit(q * np.array([1, .9, 1]) + g.normal(size=(m, 3)) * .22); d[:, 1] = np.abs(d[:, 1]) * .95 + .10; sp = 5 + 13 * g.random(m) ** 1.4
    # "bursts": the first ball already has big lobes, later they roll up separately
    lob = unit(g.normal(size=(18, 3)) * np.array([1, .8, 1])); lob[:, 1] = np.abs(lob[:, 1]); near = np.argmax(d @ lob.T, 1); w = (d * lob[near]).sum(1); sp *= .55 + .8 * ss(.6, .98, w)
    tl = g.lognormal(0, .24, 18)[near]; up = (.55 + .9 * g.random(18))[near] # neighbours burn out together, some lobes shoot ahead
    r = .20 + .34 * g.random(m) ** 2.2; s.add(m, p=q, v=d * sp[:, None], r=r, T=1., tau=np.clip(tl * g.lognormal(0, .16, m), .5, 1.9), grow=1.7 + 1.1 * g.random(m), tg=.9 + .6 * g.random(m), bump=.95, edge=3.2, push=.5, d=1, kind=up)
    k = 900; a = g.random(k) * 6.283; R = .6 + 2.6 * g.random(k) ** .7; e = 2.5 + 4 * g.random(k); s.add(k, p=np.stack([np.cos(a) * R, .15 + .5 * g.random(k), np.sin(a) * R], 1), v=np.stack([np.cos(a) * e, .3 + g.random(k), np.sin(a) * e], 1), r=.2 + .3 * g.random(k) ** 2, T=0, tau=.35 + .3 * g.random(k), grow=1.6 + g.random(k), tg=1.1, bump=.95, edge=2.6, push=.35, kind=.25)
    s.conf = 5.; s.damp = 1.6


def big_update(s, c, dt):
    P = s.P; t = s.t; a = P['age']; g = s.rng; s.damp = 2.4 * math.exp(-t / .25) + .07; k = P['kind']
    P['push'][:] = .5 if t < .06 else 0
    P['burn'][:] = np.where((t < .45) & (k > .3), 4 * (1 - t / .45) * (P['tau'] > .8), 0)
    P['heat'][:] = 3.1 * k * np.exp(-a / (1.8 * P['tau'])) * ss(0, .15, t) + .22
    P['T'][:] = np.clip(.84 * np.exp(-(a / (1.5 * P['tau'])) ** 1.8), 0, 1) * (k > .3)
    if t < 2.6: P['swirl'][:] = P['swirl'] * math.exp(-dt / .5) + g.normal(size=(s.n, 3)) * 20 * math.sqrt(dt) * math.exp(-t / 1.4) # every lump keeps turning
    P['d'][:] = 1 - ss(.66, 1., t / c['dur'] * (.88 + .24 * P['seed']))


SETS['explosion_big'] = dict(frames=64, cols=8, cell=(256, 256), dur=5.4, pow=1.5, grid=(96, 112, 96), dx=.32, seed=5, init=big_init, update=big_update,
    look=lambda t: dict(lump=1.0 - .55 * ss(.14, .40, t), deep=.42 + .75 * ss(.12, .36, t) - .2 * ss(.4, .6, t), mottle=.8, freq=2.6, bumpk=1.5, sigma=.62, crease=.66, relief=.6, light=.6, spread=.36))


# --- explosion_dirt: earth thrown up in jets. A dark spiky column with clods on arcs, a short glow at its foot, dust that stays behind. --------
def dirt_init(s, c):
    g = s.rng; J = 60; n = 96; core = np.arange(J) < 36; th = np.radians(np.where(core, 1.5 + 21 * g.random(J) ** 1.3, 30 + 40 * g.random(J))); ph = np.where(core, g.random(J), (np.arange(J) - 36 + g.random(J)) / 24) * 6.283; vj = np.where(core, (27 - 14 * np.degrees(th) / 23) * (.60 + .45 * g.random(J)), 8 + 7 * g.random(J)); D = np.stack([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)], 1)
    j = np.repeat(np.arange(J), n); u = np.tile((np.arange(n) + .5) / n, J); m = J * n; d = unit(D[j] + g.normal(size=(m, 3)) * (.022 + .075 * (1 - u))[:, None]); v = d * (vj[j] * (.10 + .90 * u ** .8) * (1 + .05 * g.normal(size=m)))[:, None]
    p = d * (.2 + .5 * g.random((m, 1))) + np.stack([g.normal(size=m), 0 * u, g.normal(size=m)], 1) * .25; p[:, 1] = np.abs(p[:, 1]) + .1; s.add(m, p=p, v=v, r=.07 + .09 * (1 - u) + .08 * g.random(m) ** 2, grow=2.4 + 3.4 * (1 - u) ** 1.3 + 1.4 * g.random(m), tg=1.3, drag=.20 + 1.1 * (1 - u) ** 1.6, grav=9.5, bump=.95, edge=3., tau=.9 + .5 * g.random(m), kind=1, heat=0, T=0)
    m = 1300; q = ball(g, m) * np.array([1.3, .7, 1.3]); q[:, 1] = np.abs(q[:, 1]) + .15; d = unit(q + g.normal(size=(m, 3)) * .25); d[:, 1] = np.abs(d[:, 1]) * .6 + .08; s.add(m, p=q, v=d * (2 + 11 * g.random((m, 1)) ** 1.4), r=.20 + .30 * g.random(m) ** 2, grow=1.8 + 1.3 * g.random(m), tg=1.3, push=.4, bump=.95, edge=2.4, tau=.9 + .5 * g.random(m), kind=2)
    k = 420; th = np.radians(6 + 66 * g.random(k)); ph = g.random(k) * 6.283; sp = (9 + 17 * g.random(k) ** .8) * (1 - .3 * th); d = np.stack([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)], 1); s.add(k, p=d * .5 + np.array([0, .3, 0]), v=d * sp[:, None], r=.05 + .12 * g.random(k) ** 2.5, grow=0, drag=.12, grav=9.8, bump=.8, edge=6, kind=3, tau=1)
    s.conf = 4.; s.damp = 1.4


def dirt_update(s, c, dt):
    P = s.P; t = s.t; a = P['age']; g = s.rng; k = P['kind']; s.damp = 2. * math.exp(-t / .3) + .10; T = c['dur']; w = P['seed']
    P['push'][:] = np.where((k == 2) & (t < .07), .4, np.where((k == 1) & (t < 1.2), .02, 0)); P['heat'][:] = np.where(k == 2, .5 * np.exp(-t / 1.0) + .03, 0)
    P['T'][:] = np.where(k == 2, .80 * np.exp(-(a / .34) ** 1.6), np.where((k == 1) & (np.linalg.norm(P['v'], axis=1) < 9), .55 * np.exp(-(a / .2) ** 2), 0)) * (w > .2)
    P['swirl'][:] = np.where((k == 2)[:, None], P['swirl'] * math.exp(-dt / .5) + g.normal(size=(s.n, 3)) * 13 * math.sqrt(dt) * math.exp(-t / 1.4), 0)
    down = (P['p'][:, 1] < P['r'] * .3) & (t > .5) & (k != 2); P['tg'] = np.where(down & (k == 3), .01, P['tg']).astype(F)
    fall = np.where(k == 1, 1 - ss(.36, .84, t / T * (.8 + .4 * w)), np.where(k == 2, .95 * (1 - ss(.40, 1., t / T * (.85 + .3 * w))), 1 - ss(.70, .9, t / T)))
    P['d'][:] = np.where(down, np.minimum(P['d'], fall) * math.exp(-dt * 3.2), np.minimum(P['d'], fall))


SETS['explosion_dirt'] = dict(frames=64, cols=8, cell=(256, 256), dur=4.8, pow=1.35, grid=(80, 104, 80), dx=.32, seed=11, init=dirt_init, update=dirt_update,
    look=lambda t: dict(lump=.85, deep=1.15, mottle=.5, freq=2.8, bumpk=1.5, sigma=.60 - .25 * ss(.4, 1, t), crease=.66, relief=.6, light=.6, spread=.36))


# --- explosion_air: shell bursting in the air. Dark compact puff with spikes, mostly downwards. ----------------------------------------------------
def air_init(s, c):
    g = s.rng; J = 40; n = 24; D = unit(g.normal(size=(J, 3)) * np.array([1, .8, 1]) + np.array([0, -.30, 0])); vj = 9 + 13 * g.random(J) ** .8; j = np.repeat(np.arange(J), n); u = np.tile((np.arange(n) + .5) / n, J); m = J * n
    d = unit(D[j] + g.normal(size=(m, 3)) * .07); s.add(m, p=d * .15, v=d * (vj[j] * (.2 + .8 * u))[:, None], r=.10 + .12 * (1 - u) + .06 * g.random(m), grow=2.4 + 2.4 * (1 - u), tg=.9, drag=1.9 + 1.2 * (1 - u), grav=2.5, bump=.95, edge=3, kind=1, tau=.8 + .4 * g.random(m))
    m = 900; q = ball(g, m) * .5; d = unit(q + g.normal(size=(m, 3)) * .2); s.add(m, p=q, v=d * (1.5 + 15 * g.random((m, 1)) ** 1.3), r=.18 + .28 * g.random(m) ** 2, grow=1.9 + g.random(m), tg=.7, drag=4.4, push=.05, bump=.95, edge=3, kind=2, tau=.8 + .4 * g.random(m)); s.conf = 5


def air_update(s, c, dt):
    P = s.P; t = s.t; a = P['age']; g = s.rng; k = P['kind']; s.damp = 3. * math.exp(-t / .25) + .1; T = c['dur']
    P['push'][:] = np.where((k == 2) & (t < .3), .04, 0); P['heat'][:] = np.where(k == 2, .10, 0); P['drag'][:] = np.where((k == 2) & (t > .7), 0, P['drag'])
    P['T'][:] = np.where(k == 2, .86, .7) * np.exp(-(a / (.42 * P['tau'])) ** 1.7); P['swirl'][:] = np.where((k == 2)[:, None], P['swirl'] * math.exp(-dt / .4) + g.normal(size=(s.n, 3)) * 18 * math.sqrt(dt) * math.exp(-t / 1.6), 0)
    P['d'][:] = 1 - ss(np.where(k == 1, .30, .48), np.where(k == 1, .85, 1.), t / T * (.85 + .3 * P['seed']))


SETS['explosion_air'] = dict(frames=36, cols=6, cell=(192, 192), dur=3.4, pow=1.5, grid=(72, 72, 72), dx=.26, seed=4, floor=False, init=air_init, update=air_update,
    look=lambda t: dict(lump=1. - .5 * ss(.08, .25, t), deep=.45 + .7 * ss(.08, .25, t), mottle=.8, freq=2.4, bumpk=1.4, sigma=.62 - .2 * ss(.5, 1, t), crease=.62, relief=.6, light=.6, spread=.36))


# --- smoke_plume: endless column rising from a burning wreck, 1 : 2 picture, thick and rolling at the bottom, thinning out at the top. -------------
def plume_run(c):
    s = Sim((56, 112, 56), .25, c['seed'])
    def feed(s, dt):
        g = s.rng; m = 5; a = g.random(m) * 6.283; R = .75 * np.sqrt(g.random(m)); s.add(m, p=np.stack([np.cos(a) * R, .35 + .3 * g.random(m), np.sin(a) * R], 1), r=.45, heat=2.4 + 1.8 * g.random(m), grow=2.2, tg=2.4, swirl=g.normal(size=(m, 3)) * 5)
        P = s.P; P['heat'] *= math.exp(-dt / 3.0); keep = P['age'] < 6.5
        if not keep.all(): s.P = {k: v[keep] for k, v in P.items()}; s.n = int(keep.sum())
    s.conf = 5.; s.damp = .04; U = loop_field(s, c, feed, warm=7.0)
    g = np.random.default_rng(7); m = 620; a = g.random(m) * 6.283; R = .85 * np.sqrt(g.random(m)); p0 = np.stack([np.cos(a) * R, .15 + .5 * g.random(m), np.sin(a) * R], 1); r0 = .34 + .34 * g.random(m) ** 2; L = 6.2; gr = 2.6 + 1.6 * g.random(m)
    return loop_puffs(s, c, U, p0, L, lambda x, j: dict(r=r0[j] * (.55 + .45 * ss(0, .12, x)) * (1 + gr[j] * (1 - np.exp(-x * 1.7))), d=ss(0, .05, x) * (1 - ss(.42, 1., x * (.86 + .28 * g2[j]))), T=.42 * np.exp(-(x / .07) ** 2)), g2 := g.random(m), edge=2.8, bump=.95)


SETS['smoke_plume'] = dict(frames=64, cols=8, cell=(128, 256), dur=3.6, loop=True, seed=21, direct=plume_run, window=(0., 9.4, 5.0),
    look=dict(lump=.5, deep=1.3, mottle=-.5, freq=2.5, bumpk=1.4, sigma=.62, crease=.66, relief=.6, light=.6, spread=.36))


# --- smoke_a/b/c: dense cauliflower puffs that never stop rolling (smoke screens, clouds, big dust). Lumps circle a vortex ring; perfect loop. ------
def roll_run(tilt, seed, m=330, flat=.86):
    def run(c):
        g = np.random.default_rng(seed); n = c['frames']; T = c['dur']; ph = g.random(m) * 6.283; s = .12 + .88 * np.sqrt(g.random(m)); th0 = g.random(m) * 6.283; turns = np.where(s < .5, 2, 1); r0 = .17 + .32 * g.random(m) ** 2.4; seed_ = g.random(m); R0 = Sim.rand_rot(g, m); wob = g.random((m, 3)) * 6.283; amp = .05 + .07 * g.random((m, 3)); tx, tz = np.radians(tilt)
        def at(t):
            a = t / T * 6.283; th = th0 - a * turns + .35 * np.sin(a + wob[:, 0]); rho = .50 + .44 * s * np.cos(th); y = .50 * s * np.sin(th) * -1; p = np.stack([rho * np.cos(ph + .25 * np.sin(a + wob[:, 1])), y, rho * np.sin(ph + .25 * np.sin(a + wob[:, 1]))], 1) + amp * np.sin(a[None] + wob if np.ndim(a) else a + wob)
            cx, sx, cz, sz = math.cos(tx), math.sin(tx), math.cos(tz), math.sin(tz); p = p @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]).T @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]).T; p[:, 1] *= flat
            grow = .5 - .5 * np.cos(th - 2.4); return p, th, grow
        for i in range(n):
            t = i / n * T; p, th, gr = at(t); p2, _, _ = at((i + 1) / n * T); ax = np.stack([-np.sin(ph), 0 * ph, np.cos(ph)], 1); q = Sim.turn(R0, ax * (th * 1.)[:, None])
            yield dict(p=p.astype(F), p2=p2.astype(F), r=(r0 * (.62 + .55 * gr)).astype(F), T=np.zeros(m, F), d=(.25 + .75 * ss(.05, .4, gr)).astype(F), R=q.reshape(-1, 9).astype(F), edge=np.full(m, 3., F), bump=np.full(m, .95, F), seed=seed_.astype(F), kind=np.zeros(m, F))
    return run


for k, (tilt, seed) in dict(a=((0, 0), 31), b=((55, 18), 32), c=((35, -50), 33)).items():
    SETS['smoke_' + k] = dict(frames=64, cols=8, cell=(128, 128), dur=6., loop=True, floor=False, free=True, direct=roll_run(tilt, seed), look=dict(freq=2.1, bumpk=1.25, sigma=.62, edgek=.8, crease=.6, relief=.62, light=.6, spread=.40, occ=7, wide=22))


# --- fire_a/b: flames. Hot gas from a patch on the ground, thin glowing sheets that tear off. ----------------------------------------------------------
def fire_run(size, up, seed, m=2600, L=1.15):
    def run(c):
        s = Sim((56, 88, 56), .0625, c['seed'])
        def feed(s, dt):
            g = s.rng; k = 6; a = g.random(k) * 6.283; R = size * np.sqrt(g.random(k)); s.add(k, p=np.stack([np.cos(a) * R, .08 + .1 * g.random(k), np.sin(a) * R], 1), r=.12, heat=up * (.6 + .8 * g.random(k)), grow=.8, tg=.6, swirl=g.normal(size=(k, 3)) * 22)
            P = s.P; P['heat'] *= math.exp(-dt / .55); keep = P['age'] < 1.6
            if not keep.all(): s.P = {k: v[keep] for k, v in P.items()}; s.n = int(keep.sum())
        s.conf = 9.; s.damp = .1; U = loop_field(s, c, feed, warm=2.2); g = np.random.default_rng(seed + 5)
        # flames start in a few moving spots, so they form separate tongues
        a = g.random(m) * 6.283; R = size * np.sqrt(g.random(m)); p0 = np.stack([np.cos(a) * R, .03 + .06 * g.random(m), np.sin(a) * R], 1); r0 = .055 + .075 * g.random(m) ** 1.5; lf = .45 + .55 * (1 - (R / size) ** 2) * g.random(m) ** .5; w = g.random(m)
        return loop_puffs(s, c, U, p0, L, lambda x, j: dict(r=r0[j] * (.7 + .8 * ss(0, .25, x)) * (1 - .8 * ss(.45, 1.05, x / lf[j])), d=ss(0, .04, x) * (1 - ss(.75, 1., x / lf[j])), T=(.98 - .62 * np.clip(x / lf[j], 0, 1) ** 1.1)), w, edge=2.2, bump=.6)
    return run


for k, (size, up, seed) in dict(a=(.42, 26, 41), b=(.60, 20, 43)).items():
    SETS['fire_' + k] = dict(frames=64, cols=8, cell=(128, 128), dur=1.6, loop=True, seed=seed, direct=fire_run(size, up, seed), window=(0., 1.12, 1.35), look=dict(lump=1.05, deep=.80, mottle=.9, freq=1.6, bumpk=1.3, sigma=.34, crease=.3, relief=.2, light=.4, spread=.5, skin=1.6, contrast=1, occ=4, fade=.05))


# --- dust_puff: soft dust kicked up from the ground. ------------------------------------------------------------------------------------------------------
def dust_init(s, c):
    g = s.rng; m = 760; q = ball(g, m) * np.array([.5, .3, .5]); q[:, 1] = np.abs(q[:, 1]) + .08; d = unit(q + g.normal(size=(m, 3)) * .35); d[:, 1] = np.abs(d[:, 1]) * .62 + .06; lob = unit(g.normal(size=(9, 3))); lob[:, 1] = np.abs(lob[:, 1]) * .6; w = (d @ unit(lob).T).max(1)
    s.add(m, p=q, v=d * ((.6 + 9.5 * g.random(m) ** 1.25) * (.6 + .6 * ss(.6, .98, w)))[:, None], r=.15 + .2 * g.random(m) ** 1.6, grow=2.1 + 1.5 * g.random(m), tg=1.0, drag=5.2, bump=.9, edge=1.8); s.conf = 5
def dust_update(s, c, dt):
    P = s.P; t = s.t; g = s.rng; s.damp = .5; P['push'][:] = .02 if t < .3 else 0; P['heat'][:] = .06; P['swirl'][:] = P['swirl'] * math.exp(-dt / .5) + g.normal(size=(s.n, 3)) * 15 * math.sqrt(dt) * math.exp(-t / 1.2); P['drag'][:] = 5.2 if t < .5 else 0
    P['d'][:] = .66 * (1 - ss(.05, 1., t / c['dur'] * (.72 + .55 * P['seed']))) ** 1.2
SETS['dust_puff'] = dict(frames=32, cols=8, cell=(128, 128), dur=2.6, pow=1.35, grid=(56, 48, 56), dx=.14, seed=9, init=dust_init, update=dust_update, look=dict(freq=1.9, bumpk=1.3, sigma=.42, crease=.5, relief=.5, light=.55, spread=.45))


# --- muzzle_smoke: jet of gun smoke to the right (+x), rolls up at its tip. -------------------------------------------------------------------------------
def muz_init(s, c):
    g = s.rng; m = 1100; u = g.random(m); sp = .10 + .14 * (1 - u); d = unit(np.stack([np.ones(m), g.normal(size=m) * sp, g.normal(size=m) * sp], 1)); dr = 4.6
    s.add(m, p=np.stack([-2.35 + .25 * u, g.normal(size=m) * .06, g.normal(size=m) * .06], 1), v=d * (.8 + 14.5 * u[:, None] ** 1.15), r=.07 + .15 * g.random(m) ** 1.8, grow=2.2 + 2.2 * u + 1.2 * g.random(m), tg=.75, drag=dr, push=.12, bump=.95, edge=2.3, T=.8, tau=.6 + .6 * g.random(m)); s.conf = 6
def muz_update(s, c, dt):
    P = s.P; t = s.t; g = s.rng; s.damp = .5; P['push'][:] = .10 if t < .25 else 0; P['drag'][:] = 4.6 if t < .6 else 0; P['heat'][:] = .10; P['T'][:] = .8 * np.exp(-(P['age'] / (.10 * P['tau'])) ** 1.5); P['swirl'][:] = P['swirl'] * math.exp(-dt / .5) + g.normal(size=(s.n, 3)) * 20 * math.sqrt(dt) * math.exp(-t / 1.0); P['d'][:] = .85 * (1 - ss(.06, 1., t / c['dur'] * (.72 + .55 * P['seed']))) ** 1.15
SETS['muzzle_smoke'] = dict(frames=32, cols=8, cell=(128, 128), dur=2.2, pow=1.5, grid=(88, 56, 56), dx=.1, seed=13, floor=False, free=True, init=muz_init, update=muz_update, window=(.55, .40, 3.55), look=dict(freq=2., bumpk=1.3, sigma=.45, crease=.55, relief=.55, light=.6, spread=.42))


# --- ground_ring: dust pushed outwards along the ground by a blast, breaks up into tongues. ----------------------------------------------------------------
def ring_init(s, c):
    g = s.rng; J = 30; n = 100; pj = (np.arange(J) + g.random(J) * .8) / J * 6.283; vj = .48 + .66 * g.random(J) ** .9; j = np.repeat(np.arange(J), n); m = J * n; wd = .085 + .09 * g.random(J); a = pj[j] + g.normal(size=m) * wd[j]; u = g.random(m); sp = 20 * vj[j] * (.45 + .55 * u ** .6) * (1 - .5 * np.minimum(1, np.abs(a - pj[j]) / .3))
    s.add(m, p=np.stack([np.cos(a) * 1.6, .1 + .35 * g.random(m), np.sin(a) * 1.6], 1), v=np.stack([np.cos(a) * sp, .4 + 1.8 * g.random(m) ** 2, np.sin(a) * sp], 1), r=.16 + .24 * g.random(m) ** 1.7, grow=2.6 + 1.6 * g.random(m) + 1.2 * u, tg=1.0, drag=1.55 + .7 * (1 - u), grav=.25, bump=.95, edge=2.6, kind=u); s.conf = 5
def ring_update(s, c, dt):
    P = s.P; t = s.t; g = s.rng; s.damp = .5; P['push'][:] = .10 if t < .6 else .0; P['heat'][:] = .10; P['swirl'][:] = P['swirl'] * math.exp(-dt / .4) + g.normal(size=(s.n, 3)) * 13 * math.sqrt(dt) * math.exp(-t / .9)
    if t > .7: P['drag'][:] = 4.
    P['grav'][:] = .25 if t < .7 else 0; P['d'][:] = .95 * (1 - ss(.12, 1., t / c['dur'] * (.78 + .44 * P['seed']))) ** 1.1
SETS['ground_ring'] = dict(frames=48, cols=8, cell=(256, 144), dur=3.0, pow=1.4, grid=(112, 28, 112), dx=.28, seed=17, init=ring_init, update=ring_update, look=dict(freq=2.3, bumpk=1.4, sigma=.50, crease=.6, relief=.6, light=.6, spread=.38))


# --- water_splash: column and crown of water. -----------------------------------------------------------------------------------------------------------------
def splash_init(s, c):
    g = s.rng; J = 48; n = 110; k = np.arange(J) < 18; th = np.radians(np.where(k, 2 + 12 * g.random(J), 26 + 30 * g.random(J))); ph = g.random(J) * 6.283; vj = np.where(k, 13 + 7 * g.random(J), 7 + 5 * g.random(J)); D = np.stack([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)], 1); j = np.repeat(np.arange(J), n); u = np.tile((np.arange(n) + .5) / n, J); m = J * n
    d = unit(D[j] + g.normal(size=(m, 3)) * .045); r0 = np.where(k[j], .3, .9); s.add(m, p=np.stack([np.cos(ph[j]) * r0 * g.random(m), .05 + .1 * g.random(m), np.sin(ph[j]) * r0 * g.random(m)], 1), v=d * (vj[j] * (.2 + .8 * u ** .8))[:, None], r=.035 + .085 * (1 - u) + .045 * g.random(m) ** 2, grow=1.4 + 2.2 * (1 - u), tg=1., drag=.25 + .5 * (1 - u), grav=9.8, bump=.9, edge=2.4, kind=1)
    m = 500; a = g.random(m) * 6.283; s.add(m, p=np.stack([np.cos(a) * .7, .1 + .2 * g.random(m), np.sin(a) * .7], 1), v=np.stack([np.cos(a) * 4, 1.5 * g.random(m), np.sin(a) * 4], 1) * (.4 + .8 * g.random((m, 1))), r=.12 + .12 * g.random(m), grow=2.6, tg=.9, drag=1.6, grav=1., bump=.9, edge=1.8, kind=2); s.conf = 0
def splash_update(s, c, dt):
    P = s.P; t = s.t; w = P['seed']; k = P['kind']; down = (P['p'][:, 1] < P['r'] * .3) & (t > .35); f = np.where(k == 1, .95 * (1 - ss(.35, .95, t / c['dur'] * (.85 + .3 * w))), .6 * (1 - ss(.1, .9, t / c['dur'] * (.85 + .3 * w)))); P['d'][:] = np.where(down, np.minimum(P['d'], f) * math.exp(-dt * 6), np.minimum(P['d'], f))
SETS['water_splash'] = dict(frames=36, cols=6, cell=(128, 192), dur=2.6, pow=1.2, grid=(48, 64, 48), dx=.3, seed=19, init=splash_init, update=splash_update, look=dict(freq=2.4, bumpk=1.4, sigma=.42, crease=.5, relief=.6, light=.45, spread=.5))


# the big ones: see scenes.py
from scenes import SCENES
SETS.update(SCENES)
# made of single grains (blast.py): these win over the older gas versions of the same name
from blasts import SCENES as BLASTS
SETS.update(BLASTS)
