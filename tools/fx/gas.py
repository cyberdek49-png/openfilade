#!/usr/bin/env python3
"""High resolution gas simulation for the big explosion flipbooks: smoke and heat live on a fine grid (8-16 million cells), so blasts grow fingers with round heads,
curls and folds. Renders into the same files as bake.py, which packs them.

    gas.py sim SET            runs until the time budget (FXTIME s) is used; exit code 3 = call again        gas.py render SET [first last]
    gas.py all SET            both, in short steps, then packs                                              FXFAST=1: half resolution, for tuning"""
import ctypes, hashlib, json, math, os, subprocess, sys, time
import numpy as np
from scipy import fft as sfft, ndimage
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from bake import WORK, THREADS, BUDGET, FAST, CP, SP, F, wdir, times, ss

_lib = None
def lib():
    global _lib
    if _lib is None:
        os.makedirs(WORK, exist_ok=True); src = os.path.join(HERE, 'gas.c'); so = os.path.join(WORK, 'gas_%s.so' % hashlib.md5(open(src, 'rb').read()).hexdigest()[:10])
        if not os.path.exists(so): subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-shared', '-fPIC', src, '-o', so + '.tmp', '-lm'], check=True); os.replace(so + '.tmp', so)
        os.environ.setdefault('OMP_NUM_THREADS', str(THREADS)); os.environ.setdefault('OMP_WAIT_POLICY', 'passive'); _lib = ctypes.CDLL(so)
    return _lib
FP = ctypes.POINTER(ctypes.c_float)
def p_(a): assert a.dtype == F and a.flags.c_contiguous; return a.ctypes.data_as(FP)
def c_(x): return ctypes.c_float(float(x))
def ib(b): return (ctypes.c_int * 6)(*[int(v) for v in b])


def knobs(n=64, per=8, seed=9):
    f = os.path.join(WORK, f'knobs_{n}_{per}_{seed}.npy')
    if not os.path.exists(f): a = np.zeros((n, n, n), F); lib().knobs(p_(a), n, per, seed); np.save(f, a)
    return np.load(f)


def noise(n=64, per=8, oct=3, gain=.55, seed=5):
    f = os.path.join(WORK, f'noise_{n}_{per}_{oct}_{gain}_{seed}.npy')
    if not os.path.exists(f): a = np.zeros((n, n, n), F); lib().noise(p_(a), n, per, oct, c_(gain), seed); np.save(f, a / a.std() * .33)
    return np.load(f).astype(F)


# Puffs: lumps of smoke that fly on their own at first and are then taken along by the gas. They carry the crisp look of the cloud, the grid carries its movement. Columns, metres and seconds:
PC = {n: i for i, n in enumerate('x y z vx vy vz r r0 r1 tau age life fade follow weight tone heat cool seed knob creep soft'.split())}; NP = len(PC)


class Gas:
    """World: x right, y up (ground at 0), z towards the viewer, metres. Speeds inside are cells per second."""
    def __init__(s, size, dx, seed=1, floor=True):
        s.floor = floor; s.t = 0.; s.rng = np.random.default_rng(seed); s.src = None; s.nz3 = noise(); s.kt = [0., -.22]; s.ks = [1, 2]; s.P = np.zeros((0, NP), F); s.make(size, dx)
    def make(s, size, dx):
        s.dx = dx; floor = s.floor; n = [int(round(v / dx / 16)) * 16 for v in size]; s.nx, s.ny, s.nz = nx, ny, nz = n; s.o = np.array([-nx * dx / 2, 0 if floor else -ny * dx / 2, -nz * dx / 2])
        s.u, s.v, s.w = np.zeros((nz, ny, nx + 1), F), np.zeros((nz, ny + 1, nx), F), np.zeros((nz + 1, ny, nx), F); s.d, s.T = np.zeros((nz, ny, nx), F), np.zeros((nz, ny, nx), F); s.tmp = np.zeros(7 * (nx + 1) * (ny + 1) * (nz + 1), F); s.K = [np.zeros((3, nz // 2, ny // 2, nx // 2), F) for _ in range(2)]
        k = lambda m, a: -4 * np.sin(np.pi * (np.arange(m) + a) / (2 * m)) ** 2
        s.eig = (k(nz, 1)[:, None, None] + k(ny, .5)[None, :, None] + k(nx, 1)[None, None, :]).astype(F)
    def regrid(s, size, dx):
        """moves everything to another grid: small and fine for the burst, wide and coarser for the cloud"""
        old = {k: getattr(s, k) for k in 'uvwdT'}; o, h, K = s.o, s.dx, s.K; s.make(size, dx); r = dx / h; off = np.array([(s.o[i] - o[i]) / h / 2 + .5 * r - .5 for i in range(3)])
        s.K = [np.stack([ndimage.affine_transform(a, np.full(3, r), off[::-1], s.K[0].shape[1:], order=1, mode='nearest', output=F) for a in k]) for k in K]
        for k, a in old.items():
            face = {'u': 0, 'v': 1, 'w': 2}.get(k); off = np.array([(s.o[i] - o[i]) / h + (0 if i == face else .5 * r - .5) for i in range(3)]); shape = tuple(n + (i == face) for i, n in ((2, s.nz), (1, s.ny), (0, s.nx)))
            if r > 1.2: a = ndimage.uniform_filter(a, 2, mode='nearest'); off += .5
            q = ndimage.affine_transform(a, np.full(3, r), off[::-1], shape, order=1, mode='constant', cval=0., output=F); setattr(s, k, np.ascontiguousarray(q * F(1 / r) if face is not None else q))
    def cell(s, p): return (np.asarray(p, float) - s.o) / s.dx
    def box(s, m, f=None):
        b = (ctypes.c_int * 6)(); a = np.maximum(s.d, s.T) if f is None else f; lib().extent(p_(a), s.nx, s.ny, s.nz, c_(.003), b); L = (s.nx, s.nx, s.ny, s.ny, s.nz, s.nz)
        if b[1] <= b[0]: return [0, s.nx, 0, s.ny, 0, s.nz]
        return [max(0, b[i] - m) if i % 2 == 0 else min(L[i], b[i] + m) for i in range(6)]
    def shapes(s, S, vel=False):
        """S: rows of (x, y, z, dx, dy, dz, length, r0, r1, power, density, temperature, speed0, speed1, rough, freq, seed, hold, outward) in metres and m/s"""
        S = np.atleast_2d(np.asarray(S, float)); q = np.zeros((len(S), 20), F); q[:, :3] = s.cell(S[:, :3]); q[:, 3:6] = S[:, 3:6]; q[:, 6:9] = S[:, 6:9] / s.dx; q[:, 9:12] = S[:, 9:12]; q[:, 12:14] = S[:, 12:14] / s.dx; q[:, 14] = S[:, 14]; q[:, 15] = S[:, 15] * s.dx; q[:, 16:18] = S[:, 16:18]; q[:, 18] = S[:, 18] / s.dx; q[:, 19] = vel; q = np.ascontiguousarray(q)
        lib().shapes(p_(s.u), p_(s.v), p_(s.w), p_(s.d), p_(s.T), s.nx, s.ny, s.nz, p_(q), len(q), p_(s.nz3), s.nz3.shape[0])
    def stir(s, length, amp, everywhere=False, drift=0.):
        """length: size of the swirls (m), amp: m/s added now"""
        b = s.box(2); o = s.rng.random(3) * 64 if drift is None else np.array([11., 23., 5.]) + drift; lib().stir(p_(s.u), p_(s.v), p_(s.w), None if everywhere else p_(s.d), s.nx, s.ny, s.nz, p_(s.nz3), s.nz3.shape[0], 8, c_(length / s.dx), c_(amp / s.dx), c_(o[0]), c_(o[1]), c_(o[2]), ib(b))
    def puffs(s, **k):
        """n new puffs; every value is a number or an array. r0 -> r1 within tau (then creep m/s), alive for life + fade, follow: how fast the gas takes them along (1/s), weight: m/s2 downwards, tone: brightness of the dust"""
        n = max(np.size(v) for v in k.values()); A = np.zeros((n, NP), F); d = dict(tau=.4, life=9., fade=1., follow=4., tone=1., knob=.5, creep=0., soft=0., seed=s.rng.random(n)); d.update(k)
        for q, v in d.items(): A[:, PC[q]] = v
        A[:, PC['r']] = A[:, PC['r0']]; s.P = np.concatenate([s.P, A])
    def wind(s, p):
        """speed of the gas (m/s) at points in metres"""
        q = s.cell(p).T; return np.stack([ndimage.map_coordinates(a, [q[2] - .5 * (i != 2), q[1] - .5 * (i != 1), q[0] - .5 * (i != 0)], order=1, mode='nearest', prefilter=False) for i, a in enumerate((s.u, s.v, s.w))], 1) * s.dx
    def move(s, dt):
        P = s.P; c = PC
        if not len(P): return
        a = P[:, c['age']]; v = P[:, 3:6]; k = 1 - np.exp(-P[:, c['follow']] * (1 + (a / .6) ** 2) * dt)[:, None]; v += (s.wind(P[:, :3]) - v) * k; v[:, 1] -= P[:, c['weight']] / (1 + (a / .9) ** 2) * dt; P[:, :3] += v * dt; a += dt; # lumps spread to dust: lighter, and no longer on their own way
        P[:, c['r']] = P[:, c['r0']] + (P[:, c['r1']] - P[:, c['r0']]) * (1 - np.exp(-a / P[:, c['tau']])) + P[:, c['creep']] * a; P[:, c['heat']] *= np.exp(-P[:, c['cool']] * dt)
        if s.floor: low = P[:, 1] < P[:, c['r']] * .35; P[low, 1] = P[low, c['r']] * .35; v[low, 1] = np.maximum(v[low, 1], 0)
        s.P = P[a < P[:, c['life']] + P[:, c['fade']]]
    def project(s):
        r = np.empty_like(s.d); lib().divergence(p_(s.u), p_(s.v), p_(s.w), p_(s.src) if s.src is not None else None, p_(r), s.nx, s.ny, s.nz); q = sfft.dstn(r, type=2, axes=(0, 2), norm='ortho', workers=THREADS, overwrite_x=True); q = sfft.dct(q, type=4, axis=1, norm='ortho', workers=THREADS, overwrite_x=True); q /= s.eig
        q = sfft.dct(q, type=4, axis=1, norm='ortho', workers=THREADS, overwrite_x=True); q = np.ascontiguousarray(sfft.idstn(q, type=2, axes=(0, 2), norm='ortho', workers=THREADS, overwrite_x=True)).astype(F); lib().gradient(p_(s.u), p_(s.v), p_(s.w), p_(q), s.nx, s.ny, s.nz)
    def speed(s): b = s.box(3); k = (slice(b[4], b[5]), slice(b[2], b[3]), slice(b[0], b[1])); return max(np.abs(a[k]).max() for a in (s.u, s.v, s.w))
    def detail(s):
        """the two overlapping cycles of the detail coordinates: weights and shifts"""
        P = s.period(); w = [1 - abs(2 * min(1, max(0, (s.t - t0) / P)) - 1) for t0 in s.kt]; q = [np.random.default_rng(k).random(3) * 64 for k in s.ks]; return np.array([*w, *q[0], *q[1], s.dx], F)
    def period(s): return min(1.7, .45 + .32 * s.t)
    def step(s, dt, lift=9., weight=0., conf=0., cool=(0, 0), soot=0., loss=(0, 0), limit=1.5, mix=0.):
        L = lib(); dx = s.dx
        if lift or weight: L.buoy(p_(s.v), p_(s.T), p_(s.d), s.nx, s.ny, s.nz, c_(lift * dt / dx), c_(weight * dt / dx))
        q = s.box(6)
        if conf: L.confine(p_(s.u), p_(s.v), p_(s.w), p_(np.maximum(s.d, s.T)), s.nx, s.ny, s.nz, c_(conf * dt), ib(q), p_(s.tmp))
        L.calm(p_(s.u), p_(s.v), p_(s.w), s.nx, s.ny, s.nz, 10, c_(.25)); s.project(); m = int(min(24, 6 + s.speed() * dt)); q = s.box(m); b = s.box(m + 14); f = (FP * 2)(p_(s.d), p_(s.T)); L.step_fields(p_(s.u), p_(s.v), p_(s.w), f, 2, s.nx, s.ny, s.nz, c_(dt), c_(1.), c_(1.), ib(b), ib(q), p_(s.tmp))
        for i in (0, 1):
            if s.t + dt - s.kt[i] >= s.period(): s.K[i][...] = 0; s.kt[i] = s.t + dt; s.ks[i] += 2
            else: L.carry(p_(s.K[i]), p_(s.u), p_(s.v), p_(s.w), s.nx, s.ny, s.nz, c_(dt), c_(dx), p_(s.tmp))
        if mix: k = mix * dt / dx ** 2; n = max(1, math.ceil(k / .15)); L.smear(p_(s.T), s.nx, s.ny, s.nz, c_(k / n), n, p_(s.tmp))
        prm = np.array([cool[0] * dt, cool[1] * dt, soot, loss[0] * dt, loss[1] * dt, 0, limit], F); L.react(p_(s.d), p_(s.T), s.nx, s.ny, s.nz, p_(prm)); s.src = None; s.move(dt); s.t += dt
    def save(s, f): np.savez(f + '.tmp.npz', t=s.t, dx=s.dx, P=s.P, rng=np.array(json.dumps(s.rng.bit_generator.state)), kt=np.array(s.kt), ks=np.array(s.ks), K0=s.K[0], K1=s.K[1], **{k: getattr(s, k) for k in 'uvwdT'}); os.replace(f + '.tmp.npz', f)
    def load(s, f):
        z = np.load(f); n = z['d'].shape[::-1]; dx = float(z['dx']) if 'dx' in z.files else s.dx; s.make([v * dx for v in n], dx); s.t = float(z['t']); s.rng.bit_generator.state = json.loads(str(z['rng']))
        for k in 'uvwdT': setattr(s, k, z[k])
        if 'P' in z.files: s.P = z['P']
        if 'kt' in z.files: s.kt, s.ks, s.K = list(map(float, z['kt'])), list(map(int, z['ks'])), [z['K0'], z['K1']]


def moments(c):
    """time of every frame; loops start after their warm-up"""
    return c.get('warm', 0) + np.arange(c['frames'] + c.get('blend', 0)) * c['dur'] / c['frames'] if c.get('loop') else times(c)


def stage(c, t):
    """grid at time t: (size, cell size). grids: rows of (from when, size, cell size)"""
    G = c.get('grids') or [(0, c['size'], c['dx'])]; q = [g for g in G if g[0] <= t + 1e-6][-1]; return q[1], q[2] * (2 if FAST else 1)


def do_sim(name):
    from scenes import SCENES
    c = SCENES[name]; d = wdir(name); ck = os.path.join(d, 'state.npz'); done = os.path.join(d, 'sim.done'); t0 = time.time()
    if os.path.exists(done): return True
    s = Gas(*stage(c, 0), c.get('seed', 1), c.get('floor', True)); dx = s.dx; n_ = c['frames'] + c.get('blend', 0); T = moments(c); i = 0; sc = c['scene'](c, dx); hasattr(sc, 'begin') and sc.begin(s)
    if os.path.exists(ck): i = json.load(open(os.path.join(d, 'frame.json')))['frame']; s.load(ck)
    n = 0
    while i < n_:
        while s.t < T[i] - 1e-6:
            q = stage(c, s.t)
            if abs(q[1] - s.dx) > 1e-6: s.regrid(*q); dx = s.dx
            left = T[i] - s.t; k = max(1, math.ceil(left / (sc.dt(s) * (1.7 if FAST else 1)) - 1e-6)); h = float(left / k); sc.step(s, h); n += 1
        np.savez(os.path.join(d, f'gas_{i:03d}.npz'), t=s.t, dx=s.dx, P=s.P, d=np.clip(s.d * 100, 0, 255).astype(np.uint8), T=np.clip(s.T * 160, 0, 255).astype(np.uint8), kp=s.detail(), k0=s.K[0].astype(np.float16), k1=s.K[1].astype(np.float16), **{k: getattr(s, k)[::2, ::2, ::2].astype(np.float16) for k in 'uvw'}); i += 1
        if time.time() - t0 > BUDGET: s.save(ck); json.dump({'frame': i}, open(os.path.join(d, 'frame.json'), 'w')); print(name, 'sim', i, '/', n_, 't=%.2f' % s.t, n, 'steps', '%.1f s/step' % ((time.time() - t0) / max(n, 1)), 'speed %.0f' % (s.speed() * dx), flush=True); return i >= n_ and (open(done, 'w').write('ok') or True)
    open(done, 'w').write('ok'); print(name, 'sim done', n, 'steps in %.0f s' % (time.time() - t0)); return True


def cell_of(name, i):
    from scenes import SCENES
    z = np.load(os.path.join(wdir(name), f'gas_{i:03d}.npz')); return float(z['dx']) if 'dx' in z.files else SCENES[name]['dx'] * (2 if FAST else 1)


def grid(name, c, i, vel=True):
    z = np.load(os.path.join(wdir(name), f'gas_{i:03d}.npz')); d = z['d'].astype(F) / 100; nz, ny, nx = d.shape; up = lambda a, n: np.repeat(np.repeat(np.repeat(a, 2, 0), 2, 1), 2, 2)[:n[0], :n[1], :n[2]].astype(F)
    return d, z['T'].astype(F) / 160, *([up(z[k], n) for k, n in (('u', (nz, ny, nx + 1)), ('v', (nz, ny + 1, nx)), ('w', (nz + 1, ny, nx)))] if vel else []), float(z['t'])


def track(name, c):
    """picture window of every frame: centre and half width in metres"""
    f = os.path.join(wdir(name), 'track.npy'); n = c['frames']; ok = os.path.exists(os.path.join(wdir(name), 'sim.done'))
    if os.path.exists(f): return np.load(f)
    n = c['frames'] + c.get('blend', 0); W, H = c['cell']; asp = H / W; B = []
    for i in range(n):
        if not os.path.exists(os.path.join(wdir(name), f'gas_{i:03d}.npz')): B.append(B[-1]); continue
        d, T = grid(name, c, i, False)[:2]; dx = cell_of(name, i); m = np.maximum(d - c.get('lim', .10), T - .2) > 0; nz, ny, nx = m.shape; o = np.array([-nx * dx / 2, 0 if c.get('floor', True) else -ny * dx / 2, -nz * dx / 2])
        P = np.load(os.path.join(wdir(name), f'gas_{i:03d}.npz')); P = P['P'] if 'P' in P.files else np.zeros((0, NP)); b = []
        if m.any() and not (len(P) and c.get('puffs')): x = np.where(m.any((0, 1)))[0]; zy = m.any(2); z, y = np.where(zy); Y = (y * dx + o[1]) * CP - (z * dx + o[2]) * SP; b.append((x.min() * dx + o[0] - dx, (x.max() + 1) * dx + o[0] + dx, Y.min() - dx, Y.max() + 2 * dx))
        if len(P): r = P[:, PC['r']] * 1.2; Y = P[:, 1] * CP - P[:, 2] * SP; q = lambda a, k: float(np.quantile(a, k)); b.append((q(P[:, 0] - r, .002), q(P[:, 0] + r, .998), q(Y - r, .001), q(Y + r, .999)))
        if hasattr(c['scene'], 'cones') and len(K := np.asarray(c['scene'](c, dx).cones(float(moments(c)[i])), float).reshape(-1, 12)): e = K[:, :3] + K[:, 3:6] * K[:, 6:7]; Y = e[:, 1] * CP - e[:, 2] * SP; b.append((e[:, 0].min() - .1, e[:, 0].max() + .1, Y.min() - .1, Y.max() + .1))
        if not b: B.append(B[-1] if B else (-.6, .6, -.3, .9)); continue
        b = np.array(b); B.append((b[:, 0].min(), b[:, 1].max(), b[:, 2].min(), b[:, 3].max()))
    B = np.array(B); w = 2
    if c.get('loop') or c.get('window'): x0, x1, y0, y1 = B[:, 0].min(), B[:, 1].max(), B[:, 2].min(), B[:, 3].max(); o = np.tile([(x0 + x1) / 2, (y0 + y1) / 2, max((x1 - x0) / 2, (y1 - y0) / 2 / asp) * 1.02], (n, 1)) if not c.get('window') else np.tile(c['window'], (n, 1))
    else:
        lo = lambda a: np.array([a[max(0, i - w):i + w + 1].min() for i in range(n)]); hi = lambda a: np.array([a[max(0, i - w):i + w + 1].max() for i in range(n)]); k = np.hanning(2 * w + 3)[1:-1]; g = lambda a: np.convolve(np.pad(a, w, mode='edge'), k / k.sum(), 'valid')
        x0, x1, y0, y1 = g(lo(B[:, 0])), g(hi(B[:, 1])), g(lo(B[:, 2])), g(hi(B[:, 3])); hw = np.maximum(np.maximum(-x0, x1), (y1 - y0) / 2 / asp) * 1.02; o = np.stack([np.zeros(n), (y0 + y1) / 2, hw], 1)
    if ok: np.save(f, o)
    return o


def render_frame(name, c, i, tr):
    from scenes import SCENES
    W, H = c['cell']; dx = cell_of(name, i); d, T, u, v, w, t = grid(name, c, i); nz, ny, nx = d.shape; o = np.array([-nx * dx / 2, 0 if c.get('floor', True) else -ny * dx / 2, -nz * dx / 2]); cx, cy, hw = tr[i]; vox = 2 * hw / W
    m = np.maximum(d, T) > .05; z, y = np.where(m.any(2)); zs = c.get('zs', 2.)
    if not len(z): z = y = np.array([0])
    Z = (y * dx + o[1]) * SP + (z * dx + o[2]) * CP; z0, z1 = Z.min() - 2 * dx, Z.max() + 3 * dx; P = np.load(os.path.join(wdir(name), f'gas_{i:03d}.npz')); P = P['P'] if 'P' in P.files else np.zeros((0, NP), F)
    if len(P): q = P[:, 1] * SP + P[:, 2] * CP; r = P[:, PC['r']] * 1.3; z0, z1 = min(z0, (q - r).min()), max(z1, (q + r).max())
    D = int((z1 - z0) / vox / zs) + 2;
    # view cell -> world cell: y = Y*CP + Z*SP, z = -Y*SP + Z*CP
    Y0 = cy - H / 2 * vox + vox / 2; X0 = cx - W / 2 * vox + vox / 2; Z0 = z0 + zs * vox / 2; geo = np.array([(X0 - o[0]) / dx, vox / dx, (Y0 * CP + Z0 * SP - o[1]) / dx, (-Y0 * SP + Z0 * CP - o[2]) / dx, vox * CP / dx, -vox * SP / dx, zs * vox * SP / dx, zs * vox * CP / dx], F)
    L = dict(sigma=11., lo=.10, hi=.5, light=.8, spread=.25, many=.18, manys=.12, relief=.45, blur=.10, hide=.8, heatp=2., heat=1., heat0=0., cap=0., cells=0., fold=0., knob=0., stand=.8, soft=.18, klo=.34, khi=.50, ksize=.55, gas=1., kstep=12., round=.18, edge=.07, whole=.75, whole_s=.55, whole_r=.8, wrap=.6, gain=1.7); lk = c.get('look'); L.update(lk(t) if callable(lk) else lk or {}); 
    prm = np.array([L['sigma'] * vox, L['lo'], L['hi'], L['light'], L['spread'], L['many'], L['manys'], L['relief'], L['blur'] / vox, L['hide'], L['heatp'], zs, L['whole'], L['whole_s'] * vox, L['whole_r'] / vox, L['wrap'], L['gain'], L['cap'], L['heat'] / (1 - L['heat0']), L['heat0'] * L['heat'] / (1 - L['heat0']), 8 / L['cells'] if L['cells'] else 0, L['gas'], 0, 0, L['fold'], L['knob'], L['stand'], L['soft'] / vox, L['klo'], L['khi'], 8 / L['ksize']], F)
    K = c['scene'](c, dx).cones(t) if hasattr(c['scene'], 'cones') else np.zeros((0, 12)); K = np.asarray(K, float).reshape(-1, 12); q = np.zeros((max(1, len(K)), 12), F)
    if len(K): p = K[:, :3]; e = K[:, 3:6]; q[:, 0] = (p[:, 0] - cx) / vox + W / 2; q[:, 1] = (p[:, 1] * CP - p[:, 2] * SP - cy) / vox + H / 2; q[:, 2] = (p[:, 1] * SP + p[:, 2] * CP - z0) / vox; q[:, 3] = e[:, 0]; q[:, 4] = e[:, 1] * CP - e[:, 2] * SP; q[:, 5] = e[:, 1] * SP + e[:, 2] * CP; q[:, 6:9] = K[:, 6:9] / vox; q[:, 9:12] = K[:, 9:12]
    z = np.load(os.path.join(wdir(name), f'gas_{i:03d}.npz')); k0, k1, kp = (z[k].astype(F) for k in ('k0', 'k1', 'kp')) if 'kp' in z.files else (np.zeros((3, nz // 2, ny // 2, nx // 2), F), np.zeros((3, nz // 2, ny // 2, nx // 2), F), np.array([1, 0, 0, 0, 0, 0, 0, 0, dx], F))
    B = np.zeros((max(1, len(P)), 16), F)
    if len(P):
        g = lambda n: P[:, PC[n]]; f = 1 - np.clip((g('age') - g('life')) / np.maximum(g('fade'), 1e-3), 0, 1); sd = g('seed'); B[:, 0] = (P[:, 0] - cx) / vox + W / 2; B[:, 1] = (P[:, 1] * CP - P[:, 2] * SP - cy) / vox + H / 2; B[:, 2] = (P[:, 1] * SP + P[:, 2] * CP - z0) / vox; B[:, 3] = g('r') / vox * (.75 + .25 * f); B[:, 4] = np.maximum((L['edge'] + g('soft') * np.minimum(g('age'), 3) + .5 * g('r') * (1 - f)) / vox, 1.1); B[:, 5] = f ** 1.3; B[:, 6] = g('knob'); B[:, 7] = L['kstep']
        B[:, 8] = sd * 977 % 64; B[:, 9] = sd * 3571 % 64; B[:, 10] = sd * 7919 % 64 + g('age') * 1.6; B[:, 11] = g('tone'); B[:, 12] = g('heat') * L['heat']; B[:, 13] = P[:, 3] / dx; B[:, 14] = (P[:, 4] * CP - P[:, 5] * SP) / dx; B[:, 15] = L['round']; B = np.ascontiguousarray(B[np.argsort(-B[:, 3])])
    out = np.zeros((H, W, 10), F); q = np.ascontiguousarray(q); lib().render(p_(d), p_(T), p_(u), p_(v), p_(w), nx, ny, nz, W, H, D, p_(geo), p_(q), len(K), p_(prm), p_(noise()), 64, p_(knobs()), p_(k0), p_(k1), p_(kp), p_(B), len(P), p_(out))
    # motion in pixels to the next frame, with the change of the window
    n = c['frames'] + c.get('blend', 0); j = min(i + 1, n - 1); tt = moments(c); h = tt[j] - tt[i]; cx2, cy2, hw2 = tr[j]; vx2 = 2 * hw2 / W; a = out[..., :1]; ax = (np.arange(W) + .5 - W / 2)[None, :]; ay = (H / 2 - np.arange(H) - .5)[:, None]
    X, Y = cx + ax * vox, cy + ay * vox; k = a[..., 0]; out[..., 8] = (X - cx2) / vx2 * k + out[..., 8] * dx * h / vx2 - ax * k; out[..., 9] = (Y - cy2) / vx2 * k + out[..., 9] * dx * h / vx2 - ay * k
    return out


def do_render(name, a=None, b=None):
    from scenes import SCENES
    c = SCENES[name]; d = wdir(name); t0 = time.time(); tr = track(name, c); n = 0; m = c.get('blend', 0); N = c['frames'] + m; pic = lambda i: os.path.join(d, f'img_{i:03d}.npy'); raw = lambda i: os.path.join(d, f'raw_{i:03d}.npy')
    for i in range(a or 0, min(N, b or 10 ** 6)):
        f = raw(i) if i < m or i >= c['frames'] else pic(i)
        if os.path.exists(f) or not os.path.exists(os.path.join(d, f'gas_{i:03d}.npz')): continue
        np.save(f + '.tmp.npy', render_frame(name, c, i, tr).astype(np.float16)); os.replace(f + '.tmp.npy', f); n += 1
        if time.time() - t0 > BUDGET and i + 1 < N: print(name, 'render', i + 1, '/', N, '%.1f s each' % ((time.time() - t0) / n), flush=True); return False
    for i in range(m):
        if os.path.exists(raw(i)) and os.path.exists(raw(c['frames'] + i)): k = ss(0, 1, (i + .5) / m); np.save(pic(i), (np.load(raw(i)).astype(F) * k + np.load(raw(c['frames'] + i)).astype(F) * (1 - k)).astype(np.float16))
    print(name, 'render done', n, 'in %.0f s' % (time.time() - t0)); return True


if __name__ == '__main__':
    A = sys.argv[1:]
    if A[:1] == ['sim']: r = do_sim(A[1])
    elif A[:1] == ['render']: r = do_render(A[1], *map(int, A[2:4]))
    elif A[:1] == ['clean']: r = True; [os.remove(os.path.join(wdir(A[1]), f)) for f in os.listdir(wdir(A[1])) if len(A) < 3 or f.startswith(A[2]) or f == 'track.npy']
    elif A[:1] == ['all']:
        for st in ('sim', 'render'):
            while subprocess.run([sys.executable, '-I', os.path.abspath(__file__), st, A[1]]).returncode == 3: pass
        r = True
    else: print(__doc__); r = True
    sys.exit(0 if r else 3)
