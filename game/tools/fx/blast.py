#!/usr/bin/env python3
"""Explosions made of millions of single grains (see blast.c). Same output as gas.py, so bake.py packs it: work folder with img_###.npy and track.npy.

    blast.py sim SET            simulates, keeps the places of all grains for every picture (state is saved, repeat until it says done)
    blast.py render SET [a b]   draws the pictures
    blast.py strip SET out.png  the game's light on a light and a dark ground, next to each other
    blast.py all SET            sim, render, then bake.py pack
FXFAST=2: half resolution and a quarter of the grains, for a first look (1.5: in between). FXTHREADS, FXTIME (seconds a call), FXWORK as in bake.py."""
import ctypes, hashlib, math, os, subprocess, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake
from bake import CP, SP, ss

F = np.float32; FAST = float(os.environ.get('FXFAST') or 0); SCALE = max(1., FAST); THREADS = int(os.environ.get('FXTHREADS', '3')); BUDGET = float(os.environ.get('FXTIME', '45')); FP = ctypes.POINTER(ctypes.c_float)
HERE = os.path.dirname(os.path.abspath(__file__)); _lib = None


def lib():
    global _lib
    if _lib is None:
        os.makedirs(bake.WORK, exist_ok=True); src = os.path.join(HERE, 'blast.c'); h = hashlib.md5(open(src, 'rb').read()).hexdigest()[:10]; so = os.path.join(bake.WORK, f'blast_{h}.so')
        if not os.path.exists(so): subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-shared', '-fPIC', src, '-o', so + '.tmp', '-lm'], check=True); os.replace(so + '.tmp', so)
        os.environ['OMP_NUM_THREADS'] = str(THREADS); os.environ.setdefault('OMP_WAIT_POLICY', 'passive'); _lib = ctypes.CDLL(so); _lib.gas_new.restype = ctypes.c_void_p; _lib.gas_field.restype = FP; _lib.project.restype = ctypes.c_float
    return _lib


def p_(a): assert a.dtype in (F, np.int32) and a.flags.c_contiguous; return a.ctypes.data_as(FP)
f_ = lambda x: ctypes.c_float(float(x)); v_ = ctypes.c_void_p


def curl_noise(n=64, seed=4):
    """tiling, divergence free, strength 1: eddies of about 8 cells with finer ones in them"""
    f = os.path.join(bake.WORK, f'curl_{n}_{seed}.npy')
    if os.path.exists(f): return np.load(f)
    g = np.random.default_rng(seed); k = np.fft.fftfreq(n) * n; r = np.fft.rfftfreq(n) * n; K = np.stack(np.meshgrid(k, k, r, indexing='ij')); q = np.sqrt((K ** 2).sum(0)); k0 = n / 8; band = np.exp(-(np.log(np.maximum(q, .5) / k0) / .55) ** 2) + .35 * np.exp(-(np.log(np.maximum(q, .5) / (2.2 * k0)) / .45) ** 2); band[0, 0, 0] = 0
    A = np.stack([np.fft.rfftn(g.normal(size=(n, n, n))) * band / np.maximum(q, .5) for _ in range(3)]); kz, ky, kx = K; w = np.stack([1j * (ky * A[2] - kz * A[1]), 1j * (kz * A[0] - kx * A[2]), 1j * (kx * A[1] - ky * A[0])]); w = np.stack([np.fft.irfftn(c, s=(n, n, n), axes=(0, 1, 2)) for c in w], -1); w /= np.sqrt((w ** 2).mean()); o = np.zeros((n, n, n, 4), F); o[..., :3] = w; np.save(f, o); return o


class Grains:
    """x y z vx vy vz m T tau tone r0; the first nh are earth that flies on its own"""
    K = ('x', 'y', 'z', 'vx', 'vy', 'vz', 'm', 'T', 'tau', 'tone', 'size', 'life', 'born')
    def __init__(s, n): s.n, s.nh, s.a, s.id = n, 0, {k: np.zeros(n, F) for k in s.K}, np.arange(n, dtype=np.int32); s.a['tone'][:] = 1; s.a['tau'][:] = .05; s.a['life'][:] = 99
    def __getattr__(s, k): return s.__dict__['a'][k]


class Blast:
    def __init__(s, c, t0=0.):
        s.c, s.t, s.g, s.gas, s.gi, s.steps, s.vm = c, t0, None, None, -1, 0, 60.; s.nz = curl_noise(); s.rng = np.random.default_rng(c['seed'] + 100)
    def grid(s):
        """the box of air around the cloud: fine at first, larger and coarser later"""
        G = s.c['grids']; i = max(k for k, g in enumerate(G) if g[0] <= s.t + 1e-6)
        if i == s.gi: return
        _, (w, h, d), dx = G[i]; dx = dx * SCALE; n = [max(1, round(v / dx / 16)) * 16 for v in (w, h, d)]; o = (-n[0] * dx / 2, 0 if s.c.get('floor', True) else -n[1] * dx / 2, -n[2] * dx / 2); g = v_(lib().gas_new(*n, f_(dx), *map(f_, o)))
        if s.gas: lib().gas_take(g, s.gas); lib().gas_free(s.gas)
        s.gas, s.gi, s.dx, s.n, s.o = g, i, dx, n, o
    def free(s): lib().gas_free(s.gas); s.gas = None
    def field(s, k): return np.ctypeslib.as_array(lib().gas_field(s.gas, k), (s.n[2] + 1, s.n[1] + 1, s.n[0] + 1))
    def step(s, dt, p):
        """p: settings of the moment, see DEF"""
        s.grid(); L, G, g = lib(), s.g, s.gas; q = {**DEF, **p}; fl = 1 if s.c.get('floor', True) else 0
        if s.steps % 6 == 0: s.sort()
        L.advect(g, f_(dt)); L.deposit(g, G.n, G.nh, *[p_(G.a[k]) for k in ('x', 'y', 'z', 'vx', 'vy', 'vz', 'm', 'T')]); L.couple(g, f_(dt), f_(q['drag'] * (s.dx / .055) ** 2), f_(q['lift']), f_(q['hot']), f_(q['weight']), f_(q['r0']), f_(q['r1']))
        for i, (ln, am, turn) in enumerate(q['stir']): o = np.array([.9, .6, -.75]) * (s.t * 8 / turn + 21 * i); L.stir(g, p_(s.nz), 64, f_(ln), f_(am * dt), *[f_(v % 64) for v in o], f_(3.))
        if q['brake'][0] or q['brake'][1]: L.brake(g, f_(dt), f_(q['brake'][0]), f_(q['brake'][1]))
        if q['conf']: L.confine(g, f_(dt), f_(q['conf']))
        if q['swell']: L.swell(g, f_(q['swell']), f_(q['swell0']))
        s.vm = L.project(g, q['cycles'], fl, 1 if q['swell'] else 0, None)
        fine = np.array(q['fine'], F); dr = np.array([(s.t * 5.3) % 64, (s.t * 3.1 + 17) % 64, (s.t * 4.4 + 31) % 64], F)
        L.fly(g, G.n, G.nh, *[p_(G.a[k]) for k in ('x', 'y', 'z', 'vx', 'vy', 'vz', 'm', 'tau')], f_(dt), f_(9.81 * q['fall']), p_(s.nz), 64, p_(fine), p_(dr), f_(q['walk']), f_(q['walks']), ctypes.c_uint32(int(s.rng.integers(1 << 31))), f_(.02 if fl else -1e3), f_(q['land']))
        if q['fade']: G.a['m'] *= np.exp(-dt * q['fade'] / G.a['life'])
        if q['thin'][0]: o = 1 - np.minimum(s.sense(3) / q['thin'][1], 1); G.a['m'] *= np.exp(-dt * q['thin'][0] * o * o)
        if q['cool']: G.a['T'] *= math.exp(-dt * q['cool'])
        if q['mix']: # hot and cold grains even out, together with the clean air between them: the skin of a fire ball cools first, its heart glows through the cracks
            s.mixd = q['mixd']; G.a['T'] += (s.heat() - G.a['T']) * F(1 - math.exp(-dt * q['mix']))
        s.t += dt; s.steps += 1
    def heat(s):
        # the field H is used as scratch by the air step, so it is laid down once more
        L, G = lib(), s.g; L.deposit(s.gas, G.n, 0, *[p_(G.a[k]) for k in ('x', 'y', 'z', 'vx', 'vy', 'vz', 'm', 'T')]); return s.sense(5) / (s.sense(3) + F(s.mixd))
    def sense(s, k): o = np.empty(s.g.n, F); lib().sense(s.gas, s.g.n, p_(s.g.x), p_(s.g.y), p_(s.g.z), lib().gas_field(s.gas, k), p_(o)); return o
    def sort(s):
        G = s.g; perm = np.empty(G.n, np.int32); [lib().sort_by_cell(s.gas, a, b, p_(G.x), p_(G.y), p_(G.z), p_(perm)) for a, b in ((0, G.nh), (G.nh, G.n))]
        for k in G.K: o = np.empty(G.n, F); lib().gather(p_(G.a[k]), p_(perm), p_(o), G.n); G.a[k] = o
        G.id = G.id[perm]


# drag: how firmly the earth takes the air along; lift: rise of hot dust; weight: sinking of dense dust; stir: (size m, m/s2, seconds until the pattern has changed); brake: slows the air sideways and upwards (1/s); thin: haze below a density fades (1/s, density), so that dense lumps keep a crisp edge; conf: vorticity confinement; fine: swirls smaller than the grid
# (strength, size in cells, twice); walk: random walk m2/s; walks: share of the shear in it
# swell: burning grains need more room (1/s above the heat swell0); cool: 1/s; mix: how fast heat evens out (1/s), mixd: density of clean air in it
DEF = dict(brake=(0, 0), fade=0, thin=(0, 1), drag=22., lift=0., hot=1., weight=0., r0=.5, r1=1.4, stir=(), conf=.2, swell=0, swell0=.4, cycles=3, fine=(.30, 3.2, .20, 1.5), walk=0., walks=.0, fall=1., land=1., cool=0, mix=0, mixd=1.)


def wdir(name): return bake.wdir(name + (f'_{FAST:g}' if FAST else ''))
def count(c): return c['frames'] + (c.get('blend', 0) if c.get('loop') else 0) # pictures to be drawn: a loop needs some more, they are blended into its beginning
def times(c): return c['warm'] + np.arange(count(c)) * c['dur'] / c['frames'] if c.get('loop') else bake.times(c)


def do_sim(name):
    from blasts import SCENES
    c = SCENES[name]; d = wdir(name); T = times(c); t0 = time.time(); np.random.seed(c['seed']); b = Blast(c, c.get('t0', .02)); sc = c['scene'](c, b); k = 0; G = b.g
    for f in os.listdir(d):
        if f.startswith(('pos_', 'img_', 'track', 'stat', 'sim', 'loop')): os.remove(os.path.join(d, f))
    np.savez(os.path.join(d, 'stat.npz'), size=G.size, nh=G.nh)
    def keep():
        o = {}; box = []
        for a in 'xyz': q = np.empty(G.n, F); lib().scatter(p_(G.a[a]), p_(G.id), p_(q), G.n); lo, hi = float(q.min()), float(q.max()) + 1e-3; box.append((lo, hi)); o[a] = ((q - lo) * (65535 / (hi - lo))).astype(np.uint16)
        for a, m in (('T', 200.), ('m', 0), ('tone', 100.)):
            q = np.empty(G.n, F); lib().scatter(p_(G.a[a]), p_(G.id), p_(q), G.n); o[a] = q.astype(np.float16) if a == 'm' else np.clip(q * m, 0, 255).astype(np.uint8)
        if a == 'm': pass
        np.savez(os.path.join(d, f'pos_{k:03d}.npz'), box=np.array(box), t=b.t, **o)
    n = 0
    while k < len(T):
        while k < len(T) and b.t >= T[k] - 1e-6: keep(); k += 1
        if k >= len(T): break
        b.grid(); p = sc.now(b.t); dt = min(p.pop('dt', 1.), p.pop('cfl', 2.5) * b.dx / max(b.vm, 4.), 1 / 30); left = T[k] - b.t; dt = left / math.ceil(left / dt - 1e-6); sc.before(b, dt) if hasattr(sc, 'before') else None; b.step(dt, p); n += 1
        if n % 20 == 0: print(f'{name} t {b.t:.3f} dt {dt * 1000:.1f} ms  v {b.vm:.1f}  picture {k}/{len(T)}  top {np.quantile(G.y[::97], .995):.1f} m  {time.time() - t0:.0f} s', flush=True)
    b.free(); open(os.path.join(d, 'sim.done'), 'w').write('ok'); print(name, 'sim done', n, 'steps in %.0f s' % (time.time() - t0)); return True


def load(name, i):
    z = np.load(os.path.join(wdir(name), f'pos_{i:03d}.npz')); B = z['box']; g = lambda a, k: z[a].astype(F) * F((B[k][1] - B[k][0]) / 65535) + F(B[k][0]); return g('x', 0), g('y', 1), g('z', 2), z['T'].astype(F) / 200, z['m'].astype(F), z['tone'].astype(F) / 100, float(z['t'])


def track(name, c):
    """window of every picture: middle and half width in metres"""
    f = os.path.join(wdir(name), 'track.npy')
    if os.path.exists(f): return np.load(f)
    W, H = c['cell']; asp = H / W; B = []; n = count(c)
    for i in range(n):
        if not os.path.exists(os.path.join(wdir(name), f'pos_{i:03d}.npz')): B.append(B[-1]); continue
        x, y, z, T, m, tone, t = load(name, i); st = max(1, len(x) // 400000); x, y, z, m = x[::st], y[::st], z[::st], m[::st]; Y = y * CP - z * SP; o = m > 0; x, Y = x[o], Y[o]; q = .0006; e = .15 + .015 * np.ptp(x); B.append((np.quantile(x, q) - e, np.quantile(x, 1 - q) + e, np.quantile(Y, q) - e, np.quantile(Y, 1 - q) + e))
    B = np.array(B)
    if c.get('window') or c.get('loop'): o = np.array(c.get('window') or [(B[:, 0].min() + B[:, 1].max()) / 2, (B[:, 2].min() + B[:, 3].max()) / 2, max((B[:, 1].max() - B[:, 0].min()) / 2, (B[:, 3].max() - B[:, 2].min()) / 2 / asp) * 1.02]); o = np.tile(o, (n, 1)); np.save(f, o) if os.path.exists(os.path.join(wdir(name), 'sim.done')) else None; return o
    w = 2; lo = lambda a: np.array([a[max(0, i - w):i + w + 1].min() for i in range(n)]); hi = lambda a: np.array([a[max(0, i - w):i + w + 1].max() for i in range(n)]); k = np.hanning(2 * w + 3)[1:-1]; g = lambda a: np.convolve(np.pad(a, w, mode='edge'), k / k.sum(), 'valid')
    x0, x1, y0, y1 = g(lo(B[:, 0])), g(hi(B[:, 1])), g(lo(B[:, 2])), g(hi(B[:, 3])); hw = np.maximum(np.maximum(-x0, x1), (y1 - y0) / 2 / asp) * 1.02; o = np.stack([np.zeros(n), (y0 + y1) / 2, hw], 1)
    if os.path.exists(os.path.join(wdir(name), 'sim.done')): np.save(f, o)
    return o


# cut: places where a layer of 1 m would cover less than this vanish (crisp edge instead of haze), wide: softness of that edge, relief: every lump is lit by the slope of its own surface, lump: size of the lumps in m, round: the outline follows the density smoothed over so many m (round lumps instead of crumbs), even: share of that smoothing in the cloud itself
LOOK = dict(zs=2., k=1.25, hmax=7., dir=.86, soft=.16, thin=.30, blur=.06, blurs=.70, gain=1.65, glow=.35, leak=.006, heat=1., dens=1., thick=1., small=1., cut=0., wide=.6, relief=0., lump=.22, round=0., even=0., deep=1.)

FORCE = {} # values from the command line win over those of the set


def picture(name, c, i, tr, scale=1.):
    W, H = [int(v * scale) for v in c['cell']]; cx, cy, hw = tr[i]; vox = 2 * hw / W; x, y, z, T, m, tone, t = load(name, i); L = {**LOOK, **(c['look'](t) if 'look' in c else {}), **FORCE}; j = min(i + 1, count(c) - 1); x2, y2, z2 = load(name, j)[:3]; st = np.load(os.path.join(wdir(name), 'stat.npz')); size, nh = st['size'], int(st['nh'])
    X = (x - F(cx)) / F(vox); Y = (y * F(CP) - z * F(SP) - F(cy)) / F(vox); Z = (y * F(SP) + z * F(CP)) / F(vox); v2 = 2 * tr[j][2] / W; qx = (x2 - F(tr[j][0])) / F(v2) - X; qy = (y2 * F(CP) - z2 * F(SP) - F(tr[j][1])) / F(v2) - Y; ok = m > 0; X += F(W / 2); Y += F(H / 2); z0, z1 = np.quantile(Z[ok][::37], (.0002, .9998)); Z -= F(z0 - 6); D = int((z1 - z0 + 12) / L['zs']) + 2; far = (Z < 0) | (Z > D * L['zs']) | (m <= 0); Z[far] = -9
    s = m * F(L['dens'] * L['thick'] / vox ** 2); hot = None
    if L['heat'] > .02 and L.get('near'): hot = np.clip(np.exp(-(x * x + y * y + z * z) / F(L['near'] ** 2)) * F(L['heat']), 0, 1.4).astype(F)
    elif L['heat'] > .02 and T.max() > .02: hot = np.clip(T * L['heat'], 0, 1.4).astype(F)
    hm = np.maximum(size * F(L['small'] / vox), F(.5)); out = np.zeros((H, W, 10), F); prm = np.array([L['zs'], L['k'], L['hmax'] * scale * max(1., c['cell'][0] / 340), L['dir'], L['soft'], L['thin'], L['blur'], L['blurs'], L['gain'], L['glow'], L['leak'], L['cut'] * vox * L['zs'], L['wide'], L['relief'], max(1., L['lump'] / vox), L['round'] / vox, L['even'], L['deep']], F)
    lib().render(len(X), *[p_(np.ascontiguousarray(a, F)) for a in (X, Y, Z, s, tone)], p_(hot) if hot is not None else None, p_(np.ascontiguousarray(qx, F)), p_(np.ascontiguousarray(qy, F)), p_(np.ascontiguousarray(hm, F)), W, H, D, p_(prm), p_(out)); return out


def do_render(name, a=0, b=10 ** 6):
    from blasts import SCENES
    c = SCENES[name]; d = wdir(name); tr = track(name, c); t0 = time.time(); n = 0
    for i in range(a, min(b, count(c))):
        f = os.path.join(d, f'img_{i:03d}.npy')
        if os.path.exists(f) or os.path.exists(os.path.join(d, 'loop.done')): continue
        np.save(f + '.tmp.npy', picture(name, c, i, tr).astype(np.float16)); os.replace(f + '.tmp.npy', f); n += 1
        if time.time() - t0 > BUDGET: print(name, 'picture', i + 1, 'of', c['frames'], '%.1f s each' % ((time.time() - t0) / n), flush=True); return i + 1 >= c['frames']
    if c.get('loop') and not os.path.exists(os.path.join(d, 'loop.done')) and all(os.path.exists(os.path.join(d, f'img_{i:03d}.npy')) for i in range(count(c))): # close the loop
        for k in range(count(c) - c['frames']):
            p, q = [os.path.join(d, f'img_{i:03d}.npy') for i in (k, k + c['frames'])]; w = ss(-1, count(c) - c['frames'], k); A, B = np.load(p).astype(F), np.load(q).astype(F); np.save(p, (A * w + B * (1 - w)).astype(np.float16)); os.remove(q)
        open(os.path.join(d, 'loop.done'), 'w').write('ok')
    print(name, 'render done', n, 'in %.0f s' % (time.time() - t0)); return True


def do_strip(name, out, at=(.05, .10, .20, .33, .50, .70, 1.0, 1.4), ppm=27., cell=360, base=.80, late=False, tint=(.40, .345, .30), light='winter', bg=(.62, .60, .60)):
    """the pictures at the times of the film, all in one scale: ppm pixels a metre"""
    from blasts import SCENES
    from PIL import Image, ImageDraw
    from scipy.ndimage import map_coordinates
    c = SCENES[name]; T = times(c); tr = track(name, c); R = []
    if late: at, ppm, base = [c['dur'] * v for v in (.15, .25, .35, .46, .58, .7, .84, 1.)], 15., .86
    for t in at:
        i = int(np.argmin(abs(T - t))); f = os.path.join(wdir(name), f'img_{i:03d}.npy'); q = np.load(f).astype(F) if os.path.exists(f) else picture(name, c, i, tr); H, W = q.shape[:2]; cx, cy, hw = tr[i]; vox = 2 * hw / W; xx, yy = np.meshgrid((np.arange(cell) + .5 - cell / 2) / ppm, (cell * base - np.arange(cell) - .5) / ppm); u = (xx - cx) / vox + W / 2 - .5; v = H / 2 - (yy - cy) / vox - .5; q = np.stack([map_coordinates(q[..., k], [v, u], order=1, mode='constant') for k in range(8)] + [np.zeros((cell, cell))] * 2, -1)
        im = Image.fromarray((bake.aces(bake.light_image(q, tint, light=light, bg=bg) * 1.1) ** (1 / 2.2) * 255).astype(np.uint8)); ImageDraw.Draw(im).text((4, 2), f'{T[i]:.2f} s #{i}', fill=(20, 20, 20)); R.append(np.array(im))
    rows = [np.concatenate(R[k:k + 4], 1) for k in range(0, len(R), 4)]; Image.fromarray(np.concatenate(rows, 0)).save(out, quality=93); print(out)


if __name__ == '__main__':
    A = sys.argv[1:]; r = True
    if os.environ.get('FXNICE'):
        try: open('/proc/self/autogroup', 'w').write(os.environ['FXNICE'])
        except OSError: pass
    if A[:1] == ['sim']: r = do_sim(A[1])
    elif A[:1] == ['render']: r = do_render(A[1], *map(int, A[2:4]))
    elif A[:1] == ['strip']: FORCE.update({k: float(v) for k, v in (q.split('=') for q in A[3:])}); do_strip(A[1], A[2], late=bool(FORCE.pop('late', 0)))
    elif A[:1] == ['all']:
        do_sim(A[1])
        while subprocess.run([sys.executable, '-I', os.path.abspath(__file__), 'render', A[1]]).returncode == 3: pass
        subprocess.run([sys.executable, '-I', os.path.join(HERE, 'bake.py'), 'pack', A[1]], check=True)
    else: print(__doc__)
    sys.exit(0 if r else 3)
