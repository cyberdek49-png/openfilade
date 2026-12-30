#!/usr/bin/env python3
"""Small effect sprites and the smoke-trail strip.

    sprites.webp  8 x 8 cells of 256 px   R = heat / glow, G = light on lit things, B = white core, A = coverage
    trail.webp    1024 x 768, 8 rows      smoke trail seen from the side, endless along U; rows 0-3 puffs on a string (rockets), 4-7 a rope of dust, each from dense and fresh to thin and torn
                                          R = light from the +V side, G = light from the -V side, B = light from the front, A = coverage
usage: sprites.py [sprites|trail|all]      (adds its cell names to assets/fx/fx.json)"""
import json, math, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake
from bake import ss, F, OUT

C = 256; Q = 2; N = C * Q  # cell size, supersampling
X, Y = np.meshgrid((np.arange(N) + .5) / N * 2 - 1, 1 - (np.arange(N) + .5) / N * 2); R = np.hypot(X, Y); TH = np.arctan2(Y, X)
gauss = lambda x: np.exp(-x * x)


def noise(seed, f=4, oct=4, gain=.55, n=N):
    g = np.random.default_rng(seed); a = np.zeros((n, n)); amp = 1; tot = 0
    for _ in range(oct):
        k = f + 3; b = zoom(g.random((k, k)), n / (k - 2.5), order=3)[:n, :n]; a += amp * b; tot += amp; amp *= gain; f *= 2
        if f > n / 4: break
    return a / tot


def ang(seed, th, m=9):
    """smooth random function of the angle, about 0..1"""
    g = np.random.default_rng(seed); k = np.arange(1, m); a = g.normal(size=m - 1) / k ** .5; p = g.random(m - 1) * 6.283; v = sum(a[i] * np.cos(k[i] * th + p[i]) for i in range(m - 1)); return .5 + .28 * v / np.sqrt((a ** 2).sum() / 2)


def cell(r=0, g=0, b=0, a=None):
    o = np.stack([np.broadcast_to(np.asarray(v, float), (N, N)) for v in (r, g, b, r if a is None else a)], -1); e = np.clip((1 - np.maximum(np.abs(X), np.abs(Y))) / .05, 0, 1)[..., None]; return np.clip(o * np.concatenate([e, np.ones_like(e), e, e], -1), 0, 1)


def spikes(seed, m, len_, wid, power=.7, aniso=None):
    g = np.random.default_rng(seed); o = np.zeros((N, N))
    for i in range(m):
        a = (i + g.random() * .85) / m * 6.283; l = len_ * (.38 + .62 * g.random() ** .8); w = wid * (.55 + .9 * g.random())
        if aniso: l *= aniso(a)
        u = X * math.cos(a) + Y * math.sin(a); v = -X * math.sin(a) + Y * math.cos(a); t = np.clip(u / l, 0, 1); o = np.maximum(o, (u > 0) * (u < l) * gauss(v / (w * (1 - t) ** .8 * (.35 + t * 1.2) + .004)) * (1 - t) ** power)
    return o


def warp(img, seed, amp, f=5):
    from scipy.ndimage import map_coordinates
    a, b = noise(seed, f) - .5, noise(seed + 77, f) - .5; j, i = np.mgrid[0:N, 0:N]; return map_coordinates(img, [j + a * amp * N, i + b * amp * N], order=1, mode='nearest')


def star(seed, m=9):
    """flame of a muzzle or a shell for one frame: torn tongues with sharp points, each of its own length, a few threads, a small white-hot heart"""
    g = np.random.default_rng(seed); o = np.zeros((N, N)); a0 = g.random() * 6.283
    for i in range(m):
        a = a0 + (i + (g.random() - .5) * .9) / m * 6.283; l = .34 + .58 * g.random() ** 1.7; w = .075 + .075 * g.random(); u = X * math.cos(a) + Y * math.sin(a); v = -X * math.sin(a) + Y * math.cos(a) + (g.random() - .5) * .7 * u * u; t = np.clip(u / l, 0, 1); o = np.maximum(o, (u > 0) * (u < l) * (1 - ss(.55, 1.1, np.abs(v) / (w * (1 - t) ** .9 * (.5 + .5 * ss(0, .3, t)) + 1e-4))) * (1 - .5 * t))
    o = np.maximum(o, 1 - ss(.6, 1.15, R / (.17 * (.7 + .7 * ang(seed, TH))))); o = warp(o, seed, .045, 8); f = noise(seed + 9, 9, 4); v = np.clip(np.maximum(o * (.62 + .62 * f), .62 * spikes(seed + 5, 8, .97, .016, .35)), 0, 1); return cell(v ** .7, 0, ss(.42, .95, v) * (1 - ss(.02, .25, R)), v ** .5)


def jet(seed, tongues=3):
    """muzzle flash from the side: starts at the left edge, points to +x. Torn tongues of burning gas, holes behind the hot root"""
    g = np.random.default_rng(seed); x = (X + .94) / 1.86; o = np.zeros((N, N))
    for i in range(tongues + 3):
        a = (g.random() - .5) * (.25 if i < 2 else 1.0); l = (1. - .22 * i if i < 2 else .30 + .45 * g.random()); w = (.115 + .05 * g.random()) * (1 if i < 2 else .7); u = ((X + .94) * math.cos(a) + Y * math.sin(a)) / 1.86; v = -(X + .94) * math.sin(a) + Y * math.cos(a) + (g.random() - .5) * .5 * u * u; t = np.clip(u / l, 0, 1); prof = w * (t ** .5) * (1 - t) ** .75 * 2.5 + .010
        o = np.maximum(o, (u > 0) * (u < l) * (1 - ss(.45, 1.15, np.abs(v) / prof)) * (1 - .45 * t))
    n, n2 = noise(seed + 3, 7, 5, .6), noise(seed + 8, 16, 4, .6); o = warp(warp(o, seed, .13, 5), seed + 5, .05, 14); hot = gauss(np.hypot((X + .74) / .34, Y / .13)); v = np.clip(o * (.35 + 1.25 * n) * (.7 + .6 * n2) * 1.15 - .22 * ss(.25, .9, x) * (1 - n), 0, 1); v = np.maximum(v, np.maximum(hot * .95, .55 * spikes(seed + 6, 9, 1.6, .010, .4, lambda q: .2 + .8 * max(0, math.cos(q)) ** 6)) * (x > 0))
    return cell(v ** .8, 0, np.maximum(ss(.72, 1., v), hot * .8), ss(.03, .5, v))


def fireball(seed):
    """burning gas of a hit for a few frames: a clot of tongues with sharp ends, brighter cells and dark gaps in it"""
    g = np.random.default_rng(seed); o = np.zeros((N, N))
    for i in range(22): a = g.random() * 6.283; l = .30 + .58 * g.random() ** 1.3; w = .10 + .10 * g.random(); u = X * math.cos(a) + Y * math.sin(a) + .12; v = -X * math.sin(a) + Y * math.cos(a) + (g.random() - .5) * 1.1 * u * u; t = np.clip(u / l, 0, 1); o = np.maximum(o, (u > 0) * (u < l) * (1 - ss(.45, 1.1, np.abs(v) / (w * (1 - t) ** .7 * (.45 + .55 * ss(0, .4, t)) + 1e-3))) * (1 - .35 * t))
    n, n2 = noise(seed, 6, 5, .6), np.abs(2 * noise(seed + 3, 9, 4, .6) - 1); o = warp(warp(o, seed, .16, 5), seed + 7, .05, 15); v = np.clip(o * (.40 + 1.05 * n) * (.62 + 1.1 * n2) * 1.2, 0, 1); return cell(v ** .85, 0, ss(.70, 1, v) * (1 - ss(.25, .75, R)), ss(.03, .42, v))


def streak(rise=1.7, core=.6, soft=0):
    """glowing thread that fills the height of its cell; its head on the right. rise: how fast it fades to the tail; soft: both ends soft (bullet)"""
    t = np.clip((X + .95) / 1.88, 0, 1); lon = ss(0, .35, t) * (1 - ss(.80, 1, t)) if soft else t ** rise * (1 - ss(.95, 1, t)); v = lon * gauss(Y / (.44 if soft else .22 + .26 * t)); return cell(v ** .5, 0, core * ss(.5, 1, v), v)


def lumps(pts, sq=1.):
    """broken crumbs with flat faces, lit from the upper left. pts: x, y, r, seed"""
    g = np.zeros((N, N)); a = np.zeros((N, N)); L = np.array([-.45, .74, .50])
    for x, y, r, sd in pts:
        i0, i1 = int((x - r * 1.3 + 1) / 2 * N), int((x + r * 1.3 + 1) / 2 * N) + 2; j0, j1 = int((1 - y - r * 1.3) / 2 * N), int((1 - y + r * 1.3) / 2 * N) + 2; i0, j0 = max(i0, 0), max(j0, 0); xx, yy = (X[j0:j1, i0:i1] - x) / r, (Y[j0:j1, i0:i1] - y) * sq / r
        if xx.size == 0: continue
        q = np.random.default_rng(int(sd)); k = 15; n = q.normal(size=(k, 3)); n /= np.linalg.norm(n, axis=1)[:, None]; d = .62 + .36 * q.random(k); f = np.full(xx.shape, 9.); back = np.full(xx.shape, -9.); lit = np.zeros(xx.shape)
        for (nx, ny, nz), e in zip(n, d):
            if abs(nz) < .06: nz = .06
            z = (e - nx * xx - ny * yy) / nz
            if nz > 0: lit = np.where(z < f, np.clip(np.dot((nx, ny, nz), L), 0, 1), lit); f = np.minimum(f, z)
            else: back = np.maximum(back, z)
        m = ss(-.02, .10 + 2.4 / (N * r), f - back); sh = np.clip(.20 + .85 * lit + .10 * q.normal(), .10, 1); w = m > .02; g[j0:j1, i0:i1] = np.where(w, g[j0:j1, i0:i1] * (1 - m) + sh * m, g[j0:j1, i0:i1]); a[j0:j1, i0:i1] = np.maximum(a[j0:j1, i0:i1], m)
    return g, a


def spray(seed, m=46, spread=.62, fine=1., tall=1.7):
    """dirt thrown up from the lower edge in thin jets that break into crumbs"""
    g = np.random.default_rng(seed); P = []
    for i in range(m):
        a = g.normal() * spread * .5; l = tall * (.25 + .75 * g.random() ** .7) * (1 - .35 * min(1, abs(a))); k = int(5 + 12 * g.random()); w = .012 + .02 * g.random()
        for j in range(k): t = ((j + g.random() * .9) / k) ** .9; r = fine * (.010 + .040 * (1 - t) ** 1.2 * (.4 + g.random())); P.append((math.sin(a) * l * t + g.normal() * w * (1 + 2 * t), -.90 + math.cos(a) * l * t * (1 - .10 * t) + g.normal() * w, r, g.integers(1e6)))
    L, a = lumps(P); veil = np.clip(noise(seed + 4, 7) * 1.7 - .55, 0, 1) * gauss(X / (.16 + .34 * (Y + 1))) * ss(.75, -.95, Y) * .55; al = np.maximum(a, veil); return cell(0, np.where(a > .05, L, .62), 0, al)


def clump(seed, m=60, size=.13, sp=.36):
    """a handful of crumbs: few big ones, many small ones, some still hanging together"""
    g = np.random.default_rng(seed); P = []
    for i in range(m): r = size * (.10 + .90 * g.random() ** 4); q = P[g.integers(len(P))] if P and g.random() < .45 else None; x, y = (q[0] + g.normal() * q[2] * 1.3, q[1] + g.normal() * q[2] * 1.3) if q else (g.normal() * sp, g.normal() * sp); P.append((x, y, r, g.integers(1e6)))
    P.sort(key=lambda p: -p[2]); L, a = lumps([p for p in P if abs(p[0]) < .85 and abs(p[1]) < .85]); return cell(0, L, 0, a)


def burst(seed, m=34, w=.010):
    """radial thin glowing lines: sparks of a hit"""
    g = np.random.default_rng(seed); o = np.zeros((N, N))
    for i in range(m):
        a = g.random() * 6.283; l = .30 + .66 * g.random() ** .7; s = l * (.15 + .5 * g.random()); u = X * math.cos(a) + Y * math.sin(a); v = -X * math.sin(a) + Y * math.cos(a) + .06 * g.normal() * (u * u); t = np.clip((u - s) / (l - s), 0, 1); o = np.maximum(o, (u > s) * (u < l * 1.02) * gauss(v / (w * (.5 + t))) * (.25 + .75 * t))
    return cell(o, 0, o ** 3, o)


def haze(seed):
    n = noise(seed, 3, 5, .6); d = 1 - ss(.10, .98, R); a = np.clip(d * (.25 + 1.5 * (n - .28)), 0, 1); return cell(0, np.clip(.72 + .5 * (gaussian_filter(a, 9) - np.roll(gaussian_filter(a, 9), -28, 0)), 0, 1), 0, a * .9)


def lick(seed):
    """one flame tongue, root at the lower edge"""
    y = (Y + .92) / 1.80; t = np.clip(y, 0, 1); g = np.random.default_rng(seed); bend = .22 * np.sin(t * (3 + 3 * g.random()) + g.random() * 6) * t; w = .30 * (t ** .35) * (1 - t) ** .85 * 1.5 + .004; v = (y > 0) * (y < 1) * (1 - ss(.35, 1.05, np.abs(X - bend) / w)); v = warp(v, seed, .09, 6) * (.7 + .5 * noise(seed + 2, 7)); v = np.clip(v, 0, 1); return cell(v * (1 - .35 * t), 0, ss(.78, 1, v) * (1 - t), v ** .7)


def leaf(seed):
    g = np.random.default_rng(seed); a = g.random() * 6.28; u = X * math.cos(a) + Y * math.sin(a); v = -X * math.sin(a) + Y * math.cos(a); v = v + .25 * u * u * (g.random() - .5) * 2; w = .34 * np.clip(1 - (u / .78) ** 2, 0, 1) ** .8 * (.85 + .3 * np.abs(np.sin(u * 16 + g.random() * 6)) ** .6 * (seed % 2)); m = 1 - ss(.88, 1.06, np.abs(v) / (w + 1e-3)); rib = gauss(v / .02) * .3 + gauss((np.abs(v) - (u % .22)) / .02) * .12; return cell(0, np.clip(.72 + .22 * np.sign(v) - rib, 0, 1), 0, m * (np.abs(u) < .78))


def blade(seed):
    """a blade of grass or a stalk, bent"""
    g = np.random.default_rng(seed); a = g.random() * 6.28; u = X * math.cos(a) + Y * math.sin(a); v = -X * math.sin(a) + Y * math.cos(a) + (g.random() - .5) * 1.1 * u * u + (g.random() - .5) * .5 * u ** 3; t = np.clip((u + .85) / 1.7, 0, 1); w = (.050 + .035 * g.random()) * (1 - .8 * t ** 2) * ss(0, .06, t); m = (1 - ss(.75, 1.1, np.abs(v) / (w + 1e-3))) * (np.abs(u) < .85); return cell(0, np.clip(.72 + 3.2 * v, .3, 1) * (.75 + .25 * t), 0, m)


def shard(seed):
    g = np.random.default_rng(seed); n = 3 + seed % 3; th = (np.arange(n) + .75 * g.random(n)) / n * 6.283; a = g.random() * 3.14; k = .16 + .24 * g.random(); m = np.ones((N, N), bool); u = X * math.cos(a) + Y * math.sin(a); v = (-X * math.sin(a) + Y * math.cos(a)) / k
    P = [(math.cos(t) * .82, math.sin(t) * .82) for t in th]; o = np.ones((N, N)) * 9
    for i in range(n): (x0, y0), (x1, y1) = P[i], P[(i + 1) % n]; o = np.minimum(o, ((x1 - x0) * (v - y0) - (y1 - y0) * (u - x0)) / math.hypot(x1 - x0, y1 - y0))
    m = ss(0, .05, o); return cell(m * ss(.10, 0, o) * .6, np.clip(.55 + .5 * v * np.sign(math.cos(a)), .2, 1), 0, m)


def ring(w, soft):
    d = (R - .86); v = np.where(d > 0, gauss(d / (w * .45)), gauss(d / w)); return cell(v, 0, v ** 4, np.maximum(v, soft * ss(.2, .9, R) * (d < 0)))


def glint():
    v = np.zeros((N, N))
    for a, l in ((0, .95), (math.pi / 2, .6), (.6, .4), (-.6, .4)): u, w = X * math.cos(a) + Y * math.sin(a), -X * math.sin(a) + Y * math.cos(a); v = np.maximum(v, gauss(w / .013) * np.clip(1 - np.abs(u) / l, 0, 1) ** 2)
    return cell(np.clip(v + gauss(R / .10), 0, 1), 0, gauss(R / .06))


def save(A, name, **q):
    f = os.path.join(OUT, name); Image.fromarray((np.clip(A, 0, 1) * 255 + .5).astype(np.uint8)).save(f + '.tmp', format='WEBP', method=6, exact=True, **q); os.replace(f + '.tmp', f)  # in one step: the game may be loading it


def make_sprites():
    e = lambda r: 1 - ss(.72, .99, r); L = []; add = lambda n, *im: L.extend((n + (str(i + 1) if len(im) > 1 else ''), m) for i, m in enumerate(im))
    add('glow', cell((.75 * gauss(R / .36) + .25 * np.exp(-R * 4.2)) * e(R))); add('core', cell(np.clip(1.1 / (1 + (R / .075) ** 2) - .02, 0, 1) * e(R), 0, gauss(R / .09)))
    add('star', *[star(s, m) for s, m in ((3, 8), (14, 7), (25, 10), (36, 6))]); add('jet', *[jet(s, t) for s, t in ((41, 2), (52, 3), (63, 2), (74, 4))]); add('ball', *[fireball(s) for s in (81, 92, 103, 114)])
    add('streak', streak()); add('tracer', streak(core=.45, soft=1)); add('ember', cell(np.clip(1.3 * gauss(R / .22), 0, 1), 0, gauss(R / .10))); add('dot', cell(1 - ss(.55, .8, R), np.clip(.55 + .45 * Y, 0, 1), 0)); add('ring', ring(.035, .10)); add('wave', ring(.16, .30))
    add('clump', *[clump(s) for s in (121, 132, 143, 154)]); add('spray', *[spray(s) for s in (161, 172, 183, 194)]); add('haze', *[haze(s) for s in (201, 212, 223, 234)])
    add('leaf', *[leaf(s) for s in (241, 252, 263, 274)]); add('shard', *[shard(s) for s in (281, 292, 303, 314)]); add('burst', *[burst(s, m) for s, m in ((321, 34), (332, 22), (343, 44), (354, 28))])
    add('drops', *[spray(s, 40, .85, .55, 1.6) for s in (361, 372, 383, 394)]); add('lick', *[lick(s) for s in (401, 412, 423, 434)]); add('glint', glint()); add('specks', *[clump(s, 60, .035, .40) for s in (441, 452, 463)]); add('blade', *[blade(s) for s in (471, 482, 493, 504)])
    A = np.zeros((8 * C, 8 * C, 4)); names = {}
    for i, (n, im) in enumerate(L): x, y = i % 8 * C, i // 8 * C; A[y:y + C, x:x + C] = im.reshape(C, Q, C, Q, 4).mean((1, 3)); names[n] = i
    # colours continue a little outside the coverage, so scaling does not bring in black edges
    g = A[..., 1].copy(); a = A[..., 3]; w = (a > .1) * 1.; v = gaussian_filter(w, C / 43); q = gaussian_filter(g * w, C / 43) / np.maximum(v, 1e-3); A[..., 1] = np.where(a > .1, g, np.where(v > 1e-3, q, .6))
    for i in range(len(L)): # pure light has no such colour: a jump there would come back from the compression as a thin ring
        x, y = i % 8 * C, i // 8 * C
        if g[y:y + C, x:x + C].max() < 1e-6: A[y:y + C, x:x + C, 1] = 0
    save(A, 'sprites.webp', quality=90, alpha_quality=92); return names


def tube(seed, balls=0, r=.60, stir=6, amp=.05, wave=.05, holes=0., spread=1., grains=700_000, soft=.9, W=1024, H=96):
    """A piece of smoke trail made of single grains, endless along u: strewn into balls on a string (balls > 0) or into a rope, carried through a swirling field, then lit from three sides."""
    g = np.random.default_rng(seed); D = H; n = grains; tau = 2 * np.pi; per = lambda m, a=1., f0=1: (lambda u, q=[(i + f0, g.normal() * a / (i + f0) ** .5, g.random() * tau) for i in range(m)]: sum(c * np.sin(tau * i * u + p) for i, c, p in q))
    if balls:
        i = g.integers(0, balls, n); size = 1 + .16 * g.normal(size=balls); size = size.clip(.72, 1.35); cu = (np.arange(balls) + .5 + g.normal(size=balls) * .07) / balls * W; cv = g.normal(size=balls) * .05; cw = g.normal(size=balls) * .05; q = g.normal(size=(n, 3)); q /= np.linalg.norm(q, axis=1)[:, None]; q *= (g.random(n) ** .55)[:, None] * r * (H / 2) * size[i][:, None]
        u, v, w = cu[i] + q[:, 0], H / 2 * (1 + cv[i]) + q[:, 1], D / 2 * (1 + cw[i]) + q[:, 2]; weight = np.ones(n)
    else:
        u = g.random(n); th = g.random(n) * tau; thick = np.clip(1 + .55 * per(9, .8, 2)(u), .35, 1.9); q = np.sqrt(g.random(n)) * r * H / 2 * spread * thick; v = H / 2 + np.cos(th) * q + per(6, wave * H)(u); w = D / 2 + np.sin(th) * q + per(6, wave * H)(u); weight = np.clip(1 - holes * (1.1 + 1.5 * per(11, .8, 3)(u)), 0, 1.6) if holes else np.ones(n); u = u * W
    # divergence-free swirls of four sizes, periodic along u
    M = []
    for o in range(4):
        L = H * (.95, .48, .25, .13)[o]
        for _ in range(7): e = g.normal(size=3); e /= np.linalg.norm(e); kv = e / L; kv[0] = round(kv[0] * W) / W; d = np.cross(kv, g.normal(size=3)); d /= np.linalg.norm(d) + 1e-9; M.append((kv * tau, d * L / H * H * amp, g.random() * tau))
    P = np.stack([u, v, w], 1).astype(np.float32)
    for _ in range(stir): dP = np.zeros_like(P); [dP.__iadd__(np.sin(P @ kv.astype(np.float32) + np.float32(ph))[:, None] * d.astype(np.float32)) for kv, d, ph in M]; P += dP
    iu = np.floor(P[:, 0]).astype(int) % W; iv, iw = np.floor(P[:, 1]).astype(int), np.floor(P[:, 2]).astype(int); ok = (iv >= 1) & (iv < H - 1) & (iw >= 0) & (iw < D); V = np.bincount((iu[ok] * H + iv[ok]) * D + iw[ok], weights=weight[ok], minlength=W * H * D).reshape(W, H, D).astype(np.float32)
    V = gaussian_filter(V, soft, mode=('wrap', 'nearest', 'nearest')); return V * (W * H * r / V.sum())


def lit_tube(V, dens=1., k=1.):
    """light of the tube from above, below and the front, and its coverage. dens: mean optical depth"""
    W, H, D = V.shape; V = V * dens; e = np.clip(np.minimum(np.arange(H), H - 1 - np.arange(H)) / 9, 0, 1).astype(np.float32); V *= e[None, :, None]
    down = np.cumsum(V, 1); upw = down[:, -1:] - down; front = np.cumsum(V, 2) - V; T = np.exp(-1.1 * front) * (1 - np.exp(-1.1 * V)); al = T.sum(2); m = np.maximum(al, 1e-3); lit = lambda depth: ((T * np.exp(-k * depth)).sum(2) / m)
    return np.stack([lit(upw), lit(down - V), lit(front * .8), al], -1).transpose(1, 0, 2)[::-1]


def make_trail():
    """Rows 0-3: the trail of a rocket: small round puffs on a string that swell into one soft band. Rows 4-7: rope of dust or smoke behind something that flies, fresh to torn."""
    def row(i, dens, k, *a, **q):
        f = os.path.join(bake.WORK, 'trail_%d.npy' % i)
        if not os.path.exists(f): np.save(f, tube(*a, **q).astype(np.float16))
        return lit_tube(np.load(f).astype(np.float32), dens, k)
    rows = [row(0, 2.3, .55, 601, 14, .60, stir=3, amp=.018), row(1, 1.9, .5, 601, 14, .66, stir=6, amp=.024, soft=1.3), row(2, 1.3, .45, 601, 14, .74, stir=9, amp=.034, soft=1.9), row(3, .7, .4, 601, 14, .80, stir=12, amp=.046, soft=2.6),
            row(4, 3.2, .8, 611, 0, .42, stir=5, amp=.020, wave=.02), row(5, 2.2, .75, 611, 0, .48, stir=9, amp=.026, wave=.035, holes=.35), row(6, 1.4, .7, 611, 0, .50, stir=14, amp=.030, wave=.05, holes=.62, soft=1.1), row(7, .8, .6, 611, 0, .52, stir=20, amp=.032, wave=.06, holes=.8, soft=1.5)]
    for i, r in enumerate(rows): a = r[..., 3]; w = np.maximum(gaussian_filter(a, 6), 1e-3); r[..., :3] = np.where(a[..., None] > .06, r[..., :3], np.stack([gaussian_filter(r[..., c] * a, 6) / w for c in range(3)], -1).clip(0, 1)); print('trail row', i, 'coverage %.2f' % a.mean(), 'light', r[..., :3][a > .3].mean(0).round(2) if (a > .3).any() else '')
    A = np.concatenate(rows); save(A, 'trail.webp', quality=88, alpha_quality=90); return dict(rows=len(rows), w=A.shape[1], h=A.shape[0])


def manifest(**kw):
    f = os.path.join(OUT, 'fx.json'); m = json.load(open(f)) if os.path.exists(f) else {}; m.update(kw); json.dump(m, open(f, 'w'), separators=(',', ':'))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if what in ('sprites', 'all'): n = make_sprites(); manifest(sprites=dict(cols=8, rows=8, cells=n)); print(len(n), 'sprites', os.path.getsize(os.path.join(OUT, 'sprites.webp')) // 1024, 'KB')
    if what in ('trail', 'all'): manifest(trail=make_trail()); print('trail', os.path.getsize(os.path.join(OUT, 'trail.webp')) // 1024, 'KB')
