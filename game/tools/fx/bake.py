#!/usr/bin/env python3
"""Offline baker of the effect flipbooks (assets/fx/*.webp + fx.json).

Every flipbook starts as a gas simulation: a staggered 3-D grid (pressure projection, buoyancy, expansion of burning gas, vorticity
confinement) that carries a few thousand rolling smoke puffs with temperature and soot. Each frame is rendered as a dense volume seen by the
game camera (orthographic, true isometric: 35.264 degrees above the horizon) and lit from six sides, so the game can relight it for any sun and camera direction:
    <set>_a.webp  RGB = light from the right, from the top, from the front (camera)     A = coverage
    <set>_b.webp  RGB = light from the left, from below, from behind                    A = temperature (0 cold .. 1 white hot)
    <set>_m.webp  RG  = motion to the next frame (for smooth slow playback), quarter resolution

usage (each command stays under a minute; state is kept in the work folder, so repeat `sim`/`render` until they say done):
    bake.py sim SET          bake.py render SET          bake.py pack SET          bake.py sheet SET out.png
    bake.py all SET          runs sim, render and pack as separate short processes
    bake.py manifest         writes assets/fx/fx.json from the packed sets
Needs numpy, scipy, Pillow and gcc. See sets.py for the effects themselves, sprites.py for the small sprites and decals.py for the ground marks."""
import ctypes, hashlib, json, math, os, subprocess, sys, tempfile, time
import numpy as np
from scipy import fft as sfft
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, '..', '..')); OUT = os.path.join(ROOT, 'assets', 'fx')
WORK = os.environ.get('FXWORK') or os.path.join(tempfile.gettempdir(), 'openfilade-fx'); THREADS = int(os.environ.get('FXTHREADS', '1')); BUDGET = float(os.environ.get('FXTIME', '45'))
PITCH = math.radians(35.264); CP, SP = math.cos(PITCH), math.sin(PITCH)
F = np.float32
_lib = None


def lib():
    global _lib
    if _lib is None:
        os.makedirs(WORK, exist_ok=True); src = os.path.join(HERE, 'fluid.c'); h = hashlib.md5(open(src, 'rb').read()).hexdigest()[:10]; so = os.path.join(WORK, f'fluid_{h}.so')
        if not os.path.exists(so): subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-shared', '-fPIC', src, '-o', so + '.tmp', '-lm'], check=True); os.replace(so + '.tmp', so)
        os.environ.setdefault('OMP_NUM_THREADS', str(THREADS)); os.environ.setdefault('OMP_WAIT_POLICY', 'passive'); _lib = ctypes.CDLL(so)
    return _lib


def ptr(a): return a.ctypes.data_as(ctypes.POINTER(ctypes.c_float))
def cf(x): return ctypes.c_float(float(x))
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def noise_volume(n=64, per=4, gain=.6, seed=3):
    """four tiling volumes with 1..4 octaves of billows (levels of detail)"""
    f = os.path.join(WORK, f'billow4_{n}_{per}_{gain}_{seed}.npy')
    if os.path.exists(f): return np.load(f)
    a = np.zeros((4, n, n, n), F)
    for o in range(4): b = np.zeros((n, n, n), F); lib().billow(ptr(b), n, per, o + 1, cf(gain), seed); a[o] = b * (.42 / b.mean())
    np.save(f, a); return a


def rot_axis(w, dt):
    """rotation matrices for angular velocities w (n,3) over dt"""
    a = np.linalg.norm(w, axis=1) + 1e-9; k = w / a[:, None]; t = np.minimum(a * dt, 1.2); c, s = np.cos(t), np.sin(t); C = 1 - c; x, y, z = k.T
    return np.stack([c + x * x * C, x * y * C - z * s, x * z * C + y * s, y * x * C + z * s, c + y * y * C, y * z * C - x * s, z * x * C - y * s, z * y * C + x * s, c + z * z * C], 1).reshape(-1, 3, 3).astype(F)


class Sim:
    """Gas on a grid + puffs. World metres: x right, y up (ground at 0), z towards the viewer."""
    def __init__(s, n=(96, 120, 96), dx=.25, seed=1, floor=True):
        s.nx, s.ny, s.nz = n; s.dx = dx; s.rng = np.random.default_rng(seed); s.t = 0.; s.o = np.array([-n[0] * dx / 2, 0 if floor else -n[1] * dx / 2, -n[2] * dx / 2], F); s.floor = floor
        s.u = np.zeros((s.nz, s.ny, s.nx + 1), F); s.v = np.zeros((s.nz, s.ny + 1, s.nx), F); s.w = np.zeros((s.nz + 1, s.ny, s.nx), F)
        k = 2 * np.cos(np.pi * np.arange(s.nz) / s.nz)[:, None, None] + 2 * np.cos(np.pi * np.arange(s.ny) / s.ny)[None, :, None] + 2 * np.cos(np.pi * np.arange(s.nx) / s.nx)[None, None, :] - 6; k[0, 0, 0] = 1; s.eig = k.astype(F)
        s.P = {}; s.n = 0; s.conf = 6.; s.mac = 1.; s.damp = 0.; s.wind = None
    FIELDS = dict(p=3, v=3, r=0, T=0, d=0, age=0, life=0, r0=0, grow=0, tg=0, tau=0, heat=0, burn=0, drag=0, grav=0, swirl=3, edge=0, bump=0, seed=0, push=0, kind=0)
    def add(s, m, **kw):
        """adds m puffs. drag = rate (1/s) with which the puff follows the gas; 0 = carried exactly."""
        d = dict(p=0, v=0, r=.5, T=0, d=1, age=0, life=9, grow=1, tg=1, tau=1, heat=0, burn=0, drag=0, grav=0, swirl=0, edge=3, bump=.5, push=0, kind=0); d.update(kw); d.setdefault('r0', d['r']); d['seed'] = s.rng.random(m)
        for k, w in s.FIELDS.items():
            a = np.empty((m, w) if w else (m,), F); a[...] = d[k]; s.P[k] = np.concatenate([s.P[k], a]) if s.n else a
        q = s.rng.normal(size=(m, 3)) * 3; R = rot_axis(q, 1.); s.P['R'] = np.concatenate([s.P['R'], R]) if s.n else R; s.n = len(s.P['r']); return slice(s.n - m, s.n)
    def cells(s, p): return ((p - s.o) / s.dx).astype(F)
    def gas(s, p):
        q = np.ascontiguousarray(s.cells(p)); o = np.zeros((len(p), 6), F); lib().sample_velocity(ptr(s.u), ptr(s.v), ptr(s.w), s.nx, s.ny, s.nz, ptr(q), len(p), ptr(o)); return o[:, :3], o[:, 3:] / s.dx
    def project(s, div=None):
        r = (s.u[:, :, 1:] - s.u[:, :, :-1]) + (s.v[:, 1:] - s.v[:, :-1]) + (s.w[1:] - s.w[:-1])
        if div is not None: r -= div * s.dx
        r -= r.mean(); q = sfft.dctn(r, type=2, norm='ortho', workers=THREADS, overwrite_x=True); q /= s.eig; q[0, 0, 0] = 0; q = sfft.idctn(q, type=2, norm='ortho', workers=THREADS, overwrite_x=True)
        s.u[:, :, 1:-1] -= q[:, :, 1:] - q[:, :, :-1]; s.v[:, 1:-1] -= q[:, 1:] - q[:, :-1]; s.w[1:-1] -= q[1:] - q[:-1]
        for a in (s.u[:, :, 0], s.u[:, :, -1], s.v[:, 0], s.v[:, -1], s.w[0], s.w[-1]): a[...] = 0
    def forces(s, dt, up=None, push=None):
        """buoyancy (m/s2 per unit heat), swirl and momentum from the puffs"""
        P = s.P; m = np.zeros((s.n, 12), F); m[:, :3] = s.cells(P['p']); m[:, 3] = np.maximum(P['r'] * 1.6 / s.dx, 1.6); m[:, 10] = 1; m[:, 5] = P['heat'] * dt; m[:, 7:10] = P['swirl'] * dt * s.dx; m[:, 11] = P['push']
        k = (np.abs(m[:, 4:10]).sum(1) + m[:, 11]) > 1e-6; m = np.ascontiguousarray(m[k]); V = np.ascontiguousarray(P['v'][k])
        if len(m): lib().puff_forces(ptr(s.u), ptr(s.v), ptr(s.w), s.nx, s.ny, s.nz, ptr(m), ptr(V), len(m))
    def step(s, dt, update=None):
        P = s.P; L = lib(); s.forces(dt)
        if s.wind is not None: s.wind(s, dt)
        if s.conf: L.confine(ptr(s.u), ptr(s.v), ptr(s.w), s.nx, s.ny, s.nz, cf(s.conf * dt))
        div = None; b = P['burn'] > 0
        if b.any(): div = np.zeros((s.nz, s.ny, s.nx), F); q = np.concatenate([s.cells(P['p'][b]), (P['r'][b] * 1.3 / s.dx)[:, None], P['burn'][b][:, None]], 1).astype(F); q = np.ascontiguousarray(q); L.puff_scalar(ptr(div), s.nx, s.ny, s.nz, ptr(q), len(q)); np.minimum(div, 14, out=div)
        s.project(div); L.advect_velocity(ptr(s.u), ptr(s.v), ptr(s.w), s.nx, s.ny, s.nz, cf(dt / s.dx), cf(s.mac)); s.project(div)
        if s.damp: k = math.exp(-s.damp * dt); s.u *= k; s.v *= k; s.w *= k
        s.move(dt); s.t += dt
        if update: update(s, dt)
    def move(s, dt):
        P = s.P; g, w = s.gas(P['p']); mid = P['p'] + np.where((P['drag'] > 0)[:, None], P['v'], g) * dt * .5; g2, w = s.gas(mid); free = P['drag'] > 0
        k = (1 - np.exp(-P['drag'] * dt))[:, None]; v = np.where(free[:, None], P['v'] + (g2 - P['v']) * k, g2); v[:, 1] -= np.where(free, P['grav'] * dt, 0); P['v'] = v.astype(F); P['p'] = (P['p'] + v * dt).astype(F)
        if s.floor: lo = P['r'] * .15; hit = P['p'][:, 1] < lo; P['p'][:, 1] = np.maximum(P['p'][:, 1], lo); P['v'][hit & free] *= np.array([.5, 0, .5], F)
        lim = np.array([s.nx, s.ny, s.nz]) * s.dx; P['p'] = np.where(free[:, None], P['p'], np.clip(P['p'], s.o + s.dx, s.o + lim - s.dx)).astype(F)
        P['R'] = np.einsum('nij,nkj->nik', P['R'], rot_axis(w * .5, dt)); P['age'] += dt; a = P['age']
        P['r'] = (P['r0'] * (1 + P['grow'] * (1 - np.exp(-a / P['tg'])))).astype(F)
    def snap(s):
        P = s.P; return dict(p=P['p'].copy(), v=P['v'].copy(), r=P['r'].copy(), T=P['T'].copy(), d=P['d'].copy(), R=P['R'].reshape(-1, 9).copy(), edge=P['edge'].copy(), bump=P['bump'].copy(), seed=P['seed'].copy(), kind=P['kind'].copy())
    @staticmethod
    def rand_rot(g, m): return rot_axis(g.normal(size=(m, 3)) * 3, 1.)
    @staticmethod
    def turn(R, w):
        a = np.linalg.norm(w, axis=1) + 1e-9; k = w / a[:, None]; c, s = np.cos(a), np.sin(a); C = 1 - c; x, y, z = k.T; Q = np.stack([c + x * x * C, x * y * C - z * s, x * z * C + y * s, y * x * C + z * s, c + y * y * C, y * z * C - x * s, z * x * C - y * s, z * y * C + x * s, c + z * z * C], 1).reshape(-1, 3, 3); return np.einsum('nij,nkj->nik', R, Q)
    # checkpointing keeps every command short
    def save(s, f, extra): np.savez(f + '.tmp.npz', u=s.u, v=s.v, w=s.w, t=s.t, rng=np.array(json.dumps(s.rng.bit_generator.state)), extra=np.array(json.dumps(extra)), **{'P_' + k: v for k, v in s.P.items()}); os.replace(f + '.tmp.npz', f)
    def load(s, f):
        z = np.load(f); s.u, s.v, s.w, s.t = z['u'], z['v'], z['w'], float(z['t']); s.P = {k[2:]: z[k] for k in z.files if k.startswith('P_')}; s.n = len(s.P['r']); s.rng.bit_generator.state = json.loads(str(z['rng'])); return json.loads(str(z['extra']))


def loop_field(s, c, feed, warm, dt=None):
    """Runs a steady source and returns one period of its velocity field that joins up with itself: u(t) blends the period before into the period after."""
    n = c['frames']; T = c['dur']; h = T / n; sub = max(1, math.ceil(h / (dt or 1 / 50)))
    def run(span, keep=None):
        for i in range(round(span / h)):
            if keep is not None: keep.append((s.u.astype(np.float16), s.v.astype(np.float16), s.w.astype(np.float16)))
            for _ in range(sub): feed(s, h / sub); s.step(h / sub)
    run(warm); A = []; run(T, A); B = []; run(T, B); return [tuple((a.astype(F) * (i / n) + b.astype(F) * (1 - i / n)) for a, b in zip(x, y)) for i, (x, y) in enumerate(zip(A, B))]


def loop_puffs(s, c, U, p0, L, state, seeds, edge=3., bump=.9):
    """Puffs leave p0 once per period, each at its own moment, live L seconds and follow the periodic field, so the whole picture repeats exactly."""
    n = c['frames']; T = c['dur']; h = T / n; m = len(p0); g = np.random.default_rng(99); start = np.sort(g.integers(0, n, m)); K = int(L / h) + 1; p = p0.astype(F).copy(); R = Sim.rand_rot(g, m); path = np.zeros((K + 1, m, 3), F); rot = np.zeros((K + 1, m, 3, 3), F); path[0] = p; rot[0] = R
    order = [np.where(start == f)[0] for f in range(n)]
    for a in range(K):
        for f in range(n):
            j = order[f]
            if not len(j): continue
            s.u, s.v, s.w = U[(f + a) % n]; q = p[j]; v, w = s.gas(q); v2, w = s.gas(q + v * h * .5); p[j] = q + v2 * h; R[j] = np.einsum('nij,nkj->nik', R[j], rot_axis(w * .5, h))
        p[:, 1] = np.maximum(p[:, 1], .02); path[a + 1] = p; rot[a + 1] = R
    out = []
    for f in range(n):
        J, A = [], []
        for k in range(math.ceil(K / n) + 1): a = (f - start) + k * n; ok = (a >= 0) & (a < K); J.append(np.where(ok)[0]); A.append(a[ok])
        j, a = np.concatenate(J), np.concatenate(A); x = (a + .5) * h / L; st = state(np.minimum(x, 1), j); e = np.ones(len(j), F)
        out.append(dict(p=path[a, j], p2=path[a + 1, j], r=st['r'].astype(F), T=(st['T'] * e).astype(F), d=st['d'].astype(F), R=rot[a, j].reshape(-1, 9), edge=e * edge, bump=e * bump, seed=seeds[j].astype(F), kind=e * 0))
    return out


# --- stages ------------------------------------------------------------------------------------------------------------
FAST = bool(os.environ.get('FXFAST')) # half resolution grid, for tuning the motion
def wdir(name): d = os.path.join(WORK, name + ('_fast' if FAST else '')); os.makedirs(d, exist_ok=True); return d
def times(c): return c.get('times') if c.get('times') is not None else c['dur'] * (np.arange(c['frames']) / (c['frames'] - (0 if c.get('loop') else 1))) ** c.get('pow', 1.)


def do_sim(name):
    """runs the simulation of a set until the time budget is used; returns True when finished"""
    from sets import SETS
    c = SETS[name]; d = wdir(name); ck = os.path.join(d, 'state.npz'); done = os.path.join(d, 'sim.done'); t0 = time.time()
    if os.path.exists(done): return True
    if 'direct' in c: # frames made without a grid simulation
        for i, fr in enumerate(c['direct'](c)): np.savez(os.path.join(d, f'puffs_{i:03d}.npz'), **fr)
        open(done, 'w').write('ok'); return True
    grid, dx = c.get('grid', (96, 120, 96)), c.get('dx', .25)
    if FAST: grid, dx = tuple(g // 2 for g in grid), dx * 2
    s = Sim(grid, dx, c.get('seed', 1), c.get('floor', True)); T = times(c); i = 0
    if os.path.exists(ck): i = s.load(ck)['frame']
    else: c['init'](s, c)
    upd = c.get('update'); dtm = c.get('dt', 1 / 60)
    while i < c['frames']:
        while s.t < T[i] - 1e-6:
            left = T[i] - s.t; vm = max(np.abs(s.u).max(), np.abs(s.v).max(), np.abs(s.w).max(), 1e-3); h = min(dtm, 2.6 * s.dx / vm); k = max(1, math.ceil(left / h)); s.step(left / k, (lambda q, e: upd(q, c, e)) if upd else None)
        np.savez(os.path.join(d, f'puffs_{i:03d}.npz'), **s.snap()); i += 1
        if time.time() - t0 > BUDGET: s.save(ck, {'frame': i}); print(name, 'sim', i, '/', c['frames'], 't=%.2f' % s.t, 'puffs', s.n); return i >= c['frames'] and (open(done, 'w').write('ok') or True)
    open(done, 'w').write('ok'); print(name, 'sim done, puffs', s.n, 'in %.0fs' % (time.time() - t0)); return True


def view(p): return np.stack([p[:, 0], p[:, 1] * CP - p[:, 2] * SP, p[:, 1] * SP + p[:, 2] * CP], 1)


def track(name, c):
    """picture window of every frame: centre x, y and half width in metres (view plane), smooth over time"""
    f = os.path.join(wdir(name), 'track.npy')
    if os.path.exists(f): return np.load(f)
    W, H = c['cell']; asp = H / W; B = []
    for i in range(c['frames']):
        q = np.load(os.path.join(wdir(name), f'puffs_{i:03d}.npz')); v = view(q['p']); r = q['r'] * 1.15; k = (q['d'] > .06) & (q['kind'] != 3) # loose clods may leave the picture
        if not k.any(): B.append(B[-1] if B else (0, 0, 1, 1)); continue
        x0, x1, y0, y1 = (v[k, 0] - r[k]).min(), (v[k, 0] + r[k]).max(), (v[k, 1] - r[k]).min(), (v[k, 1] + r[k]).max(); B.append((x0, x1, y0, y1))
    B = np.array(B); fixed = c.get('window')
    if fixed: cx, cy, hw = fixed; o = np.tile([cx, cy, hw], (c['frames'], 1))
    elif c.get('loop'): x0, x1, y0, y1 = B[:, 0].min(), B[:, 1].max(), B[:, 2].min(), B[:, 3].max(); hw = max((x1 - x0) / 2, (y1 - y0) / 2 / asp) * 1.02; o = np.tile([(x0 + x1) / 2, (y0 + y1) / 2, hw], (c['frames'], 1))
    else:
        # envelope that never cuts and moves smoothly: grow over neighbours, then low-pass
        n = c['frames']; w = 4; lo = lambda a: np.array([a[max(0, i - w):i + w + 1].min() for i in range(n)]); hi = lambda a: np.array([a[max(0, i - w):i + w + 1].max() for i in range(n)])
        g = lambda a: np.convolve(np.pad(a, w, mode='reflect', reflect_type='odd'), np.hanning(2 * w + 3)[1:-1] / np.hanning(2 * w + 3)[1:-1].sum(), 'valid')
        x0, x1, y0, y1 = g(lo(B[:, 0])), g(hi(B[:, 1])), g(lo(B[:, 2])), g(hi(B[:, 3])); ax = np.maximum(-x0, x1); hw = np.maximum(ax, (y1 - y0) / 2 / asp) * 1.02; o = np.stack([np.zeros(n), (y0 + y1) / 2, hw], 1)
    np.save(f, o); return o


def render_frame(name, c, i, tr, nz):
    W, H = c['cell']; q = np.load(os.path.join(wdir(name), f'puffs_{i:03d}.npz')); cx, cy, hw = tr[i]; vox = 2 * hw / W; v = view(q['p']); r = q['r']; k = (q['d'] > .004) & (r > 0)
    n = c['frames']; j = (i + 1) % n if c.get('loop') else min(i + 1, n - 1); j = j if os.path.exists(os.path.join(wdir(name), f'puffs_{j:03d}.npz')) else i; q2 = np.load(os.path.join(wdir(name), f'puffs_{j:03d}.npz')); p2 = q['p2'] if 'p2' in q.files else q2['p']; m = min(len(r), len(p2)); mv = np.zeros((len(r), 2), F)
    v2 = view(p2); cx2, cy2, hw2 = tr[j]; vx2 = 2 * hw2 / W; a = np.stack([(v[:, 0] - cx) / vox, (v[:, 1] - cy) / vox], 1); b = np.stack([(v2[:, 0] - cx2) / vx2, (v2[:, 1] - cy2) / vx2], 1); mv[:m] = (b[:m] - a[:m]); mv[(np.abs(mv) > 40).any(1)] = 0
    if not k.any(): return np.zeros((H, W, 10), F)
    z0 = (v[k, 2] - r[k] * 1.2).min(); z1 = (v[k, 2] + r[k] * 1.2).max(); D = min(int((z1 - z0) / vox) + 2, 300); mid = (z0 + z1) / 2; z0 = mid - D * vox / 2
    t = times(c)[i] / c['dur']; L = dict(sigma=.55, light=.35, spread=.5, relief=.45, crease=.55, freq=1.1, occ=5, lump=1., deep=.5, fade=.35, contrast=2, floor=.2, skin=3., mottle=0., wide=16, bumpk=1., edgek=1., rk=1.)
    look = c.get('look'); L.update(look(t) if callable(look) else look or {})
    P = np.zeros((k.sum(), 20), F); P[:, 0] = a[k, 0] + W / 2; P[:, 1] = a[k, 1] + H / 2; P[:, 2] = (v[k, 2] - z0) / vox; P[:, 3] = np.maximum(r[k] * L['rk'] / vox, .9); P[:, 4] = q['T'][k]; P[:, 5] = q['d'][k]; P[:, 6] = q['edge'][k] * L['edgek']; P[:, 7] = q['bump'][k] * L['bumpk']
    # puffs turn with the gas: rotation world->puff, seen in view axes
    B = np.array([[1, 0, 0], [0, CP, -SP], [0, SP, CP]], F); R = q['R'][k].reshape(-1, 3, 3); P[:, 8:17] = np.einsum('nij,kj->nik', R, B).reshape(-1, 9); P[:, 17:19] = mv[k]; P[:, 19] = q['seed'][k] * 7
    ref = 256 / W; ga, gb = vox * CP, vox * SP; gc = (cy - vox * H / 2) * CP + z0 * SP; fl = c.get('floor', True)
    prm = np.array([L['sigma'] * ref, L['light'], L['spread'], L['relief'], L['crease'], L['freq'], L['occ'] / ref, L['lump'], L['deep'], ga / vox if fl else 0, gb / vox if fl else 0, gc / vox if fl else 1e6, L['fade'] / vox, L['contrast'], L['floor'], L['skin'], L['mottle'], L['wide'] / ref], F)
    o = np.zeros((H, W, 10), F); P = np.ascontiguousarray(P); lib().render_puffs(ptr(P), len(P), W, H, D, ptr(nz), nz.shape[1], ptr(prm), ptr(o)); return o


def do_render(name, force=False):
    from sets import SETS
    c = SETS[name]; d = wdir(name); t0 = time.time(); tr = track(name, c); nz = noise_volume(); n = 0
    for i in range(c['frames']):
        f = os.path.join(d, f'img_{i:03d}.npy')
        if os.path.exists(f): continue
        np.save(f + '.tmp.npy', render_frame(name, c, i, tr, nz).astype(np.float16)); os.replace(f + '.tmp.npy', f); n += 1
        if time.time() - t0 > BUDGET: print(name, 'render', i + 1, '/', c['frames']); return i + 1 >= c['frames']
    print(name, 'render done', n, 'in %.0fs' % (time.time() - t0)); return True


def frames(name, c): return [np.load(os.path.join(wdir(name), f'img_{i:03d}.npy')).astype(F) for i in range(c['frames'])]


def bleed(rgb, a, it=6):
    """spreads colours into the empty area, so filtering and compression do not darken the edges"""
    from scipy.ndimage import gaussian_filter
    w = (a > .02).astype(F); acc = rgb * w[..., None]; out = rgb.copy(); hole = w < .5
    for s in (1, 2, 4, 8, 16):
        n = np.stack([gaussian_filter(acc[..., k], s) for k in range(rgb.shape[2])], -1); q = gaussian_filter(w, s); m = hole & (q > 1e-3); out[m] = (n[m] / q[m][:, None]); hole &= ~m
    out[hole] = rgb[w > .5].mean(0) if (w > .5).any() else .5; return out


def do_pack(name):
    from sets import SETS
    c = SETS[name]; W, H = c['cell']; cols = c['cols']; rows = math.ceil(c['frames'] / cols); fr = frames(name, c); mvs = 0; lum, hot = c.get('lum', 1.), c.get('hot', 1.)
    A = np.zeros((rows * H, cols * W, 4), np.uint8); B = A.copy(); mw, mh = W // 4, H // 4; Mv = np.full((rows * mh, cols * mw, 3), 128, np.uint8); mvmax = max(1e-3, max(np.abs(np.where(f[..., :1] > .05, f[..., 8:10] / np.maximum(f[..., :1], .05), 0)).max() for f in fr)); mvmax = min(mvmax, W * .12)
    for i, f in enumerate(fr):
        y, x = (i // cols) * H, (i % cols) * W; a = f[..., 0]; k = 1 / np.maximum(a, .02); lit = f[..., 1:8] * k[..., None]; lit[..., :6] /= lum; lit[..., 6] /= hot; lit = bleed(np.clip(lit, 0, 1), a); al = a.copy()
        # nothing may touch the cell border
        e = 3; m = np.ones_like(al); yy, xx = np.mgrid[0:H, 0:W]; m = np.clip(np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, H - 1 - yy)) / e, 0, 1); al = al * m
        q = lambda z: (np.clip(z, 0, 1) * 255 + .5).astype(np.uint8)
        A[y:y + H, x:x + W] = np.stack([q(lit[..., 0]), q(lit[..., 2]), q(lit[..., 4]), q(al)], -1); B[y:y + H, x:x + W] = np.stack([q(lit[..., 1]), q(lit[..., 3]), q(lit[..., 5]), q(lit[..., 6])], -1)
        mv = bleed(f[..., 8:10] * k[..., None], a).reshape(mh, 4, mw, 4, 2).mean((1, 3)); yy, xx = (i // cols) * mh, (i % cols) * mw; Mv[yy:yy + mh, xx:xx + mw, :2] = np.clip(mv / mvmax * 127 + 128, 0, 255)
    os.makedirs(OUT, exist_ok=True); kw = dict(method=6, exact=True); Q = c.get('q', 80)
    Image.fromarray(A).save(os.path.join(OUT, name + '_a.webp'), quality=Q, alpha_quality=c.get('aq', 75), **kw); Image.fromarray(B).save(os.path.join(OUT, name + '_b.webp'), quality=Q - 6, alpha_quality=60, **kw); Image.fromarray(Mv).save(os.path.join(OUT, name + '_m.webp'), quality=80, method=6)
    tr = track(name, c); meta = dict(cols=cols, rows=rows, frames=c['frames'], w=W, h=H, dur=c['dur'], pow=c.get('pow', 1.), loop=bool(c.get('loop')), ground=bool(c.get('floor', True) and not c.get('free')), mv=round(float(mvmax) / W, 5), rect=[[round(float(v), 3) for v in t] for t in (tr[:1] if c.get('loop') or c.get('window') else tr)], lum=lum, hot=hot)
    json.dump(meta, open(os.path.join(wdir(name), 'meta.json'), 'w'), default=float); print(name, 'packed', [os.path.getsize(os.path.join(OUT, name + e)) // 1024 for e in ('_a.webp', '_b.webp', '_m.webp')], 'KB')


# --- preview: relights frames the way the game shader does ----------------------------------------------------------------
RAMP = np.array([[.09, 0, 0, 0], [.19, .20, .022, .006], [.30, .66, .085, .012], [.44, 1.45, .30, .035], [.59, 2.5, .72, .09], [.75, 4.0, 1.50, .31], [.92, 6.0, 3.2, 1.25], [1., 6.96, 4.4, 2.77], [1.4, 11.76, 10.4, 10.37]]) # the same as FIRE in src/render/fx/shader.js
def ramp(t): return np.stack([np.interp(t, RAMP[:, 0], RAMP[:, k]) for k in (1, 2, 3)], -1)
def aces(v):
    m = np.array([[.59719, .35458, .04823], [.076, .90834, .01566], [.0284, .13383, .83777]]); v = v @ m.T; a = v * (v + .0245786) - .000090537; b = v * (.983729 * v + .432951) + .238081; q = np.array([[1.60475, -.53108, -.07367], [-.10208, 1.10813, -.00605], [-.00327, -.07276, 1.07602]]); return np.clip((a / b) @ q.T, 0, 1)


SUNS = dict(autumn=(161, 20, (6.6, 4.9, 2.95), (.60, .70, .92), (.32, .28, .18), .92), winter=(155, 18, (5.6, 4.5, 3.5), (.60, .72, 1.02), (.55, .56, .62), .80), desert=(303, 35, (5.0, 4.1, 2.9), (.60, .70, .88), (.46, .37, .24), .95), dusk=(196, 13, (2.7, 1.25, .5), (.24, .30, .48), (.13, .11, .11), 1.05))
GROUNDS = dict(autumn=(.30, .24, .10), winter=(.74, .76, .80), desert=(.56, .41, .24), dusk=(.30, .24, .10))


def light_image(f, tint, light='autumn', yaw=45, heat=1., sky_=.62, bg=None):
    """f: H x W x 10 -> linear picture over sunlit ground, with the light presets of src/render/light.js"""
    az, el, sun, sky, gnd, ex = SUNS[light]; sun, sky, gnd = np.array(sun), np.array(sky), np.array(gnd); a, e, y = math.radians(az), math.radians(el), math.radians(yaw)
    S = np.array([math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e)]); d = np.array([math.cos(y) * CP, SP, math.sin(y) * CP]); up = np.array([-math.cos(y) * SP, CP, -math.sin(y) * SP]); rt = np.array([math.sin(y), 0, -math.cos(y)])
    l = np.array([S @ rt, S @ up, S @ d]); al = f[..., :1]; k = 1 / np.maximum(al, .02); L = f[..., 1:7] * k / 1.65; s = np.exp(sum(np.log(np.maximum(L[..., 2 * i] if l[i] > 0 else L[..., 2 * i + 1], .012)) * l[i] ** 2 for i in range(3)))[..., None] - .012; s = 5 * s * s / (1 + 1.6 * s * s); # between two axes the depth of the smoke is mixed, not the light: what lies in the shade stays dark
    alb = float(np.dot(tint, (.3, .59, .11))); white = float(ss(.30, .75, alb))
    # light scattered many times: a lot in white smoke, hardly any in earth and soot, where it only leaks through with the colour of the sun
    sk = sky * white + sky @ np.array([.3, .59, .11]) * np.array([1.08, 1., .88]) * (1 - white) # brown dust stays brown in the shade, only white smoke turns blue
    amb = sk * sky_ * (.30 + 1.0 * white) * (.42 * L[..., 2:3] + .2 * (L[..., 0:1] + L[..., 1:2]) + .28 * L[..., 4:5]) + gnd * L[..., 3:4] * (.18 + .3 * white) + sun * (.022 + .05 * white) * (L[..., 4:5] + .5 * (L[..., 0:1] + L[..., 1:2])); col = np.array(tint) * (sun * s + 1.65 * amb); t = f[..., 7] * k[..., 0] * heat
    g = np.array(bg or GROUNDS[light]) * (sun * math.sin(e) + sky); return (g * (1 - al) + (col + ramp(np.clip(t, 0, 1.4))) * al) * ex


def do_sheet(name, out, cols=8, step=1, scale=1., tint=(.17, .13, .1), **kw):
    from sets import SETS
    c = SETS[name]; ids = [i for i in range(0, c['frames'], step) if os.path.exists(os.path.join(wdir(name), f'img_{i:03d}.npy'))]; W, H = c['cell']; rows = math.ceil(len(ids) / cols); S = np.zeros((rows * H, cols * W, 3)); tr = track(name, c)
    for n, i in enumerate(ids):
        f = np.load(os.path.join(wdir(name), f'img_{i:03d}.npy')).astype(F); S[(n // cols) * H:(n // cols) * H + H, (n % cols) * W:(n % cols) * W + W] = light_image(f, tint, **kw)
    im = Image.fromarray((aces(S * 1.25) ** (1 / 2.2) * 255).astype(np.uint8))
    if scale != 1: im = im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)
    im.save(out); print(out, im.size, 'window', tr[ids[0]].round(2), tr[ids[-1]].round(2))


def do_manifest():
    from sets import SETS
    m = {'pitch': round(math.degrees(PITCH), 3), 'sets': {}}
    f = os.path.join(OUT, 'fx.json')
    if os.path.exists(f): # a set whose working folder is gone keeps the entry it has, as long as its sheet is there
        old = json.load(open(f)); m.update({k: v for k, v in old.items() if k != 'sets'}); m['sets'].update({k: v for k, v in old.get('sets', {}).items() if os.path.exists(os.path.join(OUT, k + '_a.webp'))})
    for n in SETS:
        j = os.path.join(wdir(n), 'meta.json')
        if os.path.exists(j) and os.path.exists(os.path.join(OUT, n + '_a.webp')): m['sets'][n] = json.load(open(j))
    json.dump(m, open(f, 'w'), separators=(',', ':')); print('fx.json', len(m['sets']), 'sets', sum(os.path.getsize(os.path.join(OUT, x)) for x in os.listdir(OUT)) // 1024, 'KB in assets/fx')


def main(a):
    sys.path.insert(0, HERE); cmd = a[0] if a else ''; name = a[1] if len(a) > 1 else None
    if cmd == 'sim': r = do_sim(name)
    elif cmd == 'render': r = do_render(name)
    elif cmd == 'pack': do_pack(name); r = True
    elif cmd == 'manifest': do_manifest(); r = True
    elif cmd == 'sheet': kw = {k: (json.loads(v)) for k, v in (x.split('=', 1) for x in a[3:])}; do_sheet(name, a[2], **kw); r = True
    elif cmd == 'clean': import shutil; shutil.rmtree(wdir(name)) if len(a) < 3 else [os.remove(os.path.join(wdir(name), f)) for f in os.listdir(wdir(name)) if f.startswith('img_') or f == 'track.npy']; r = True
    elif cmd == 'all':
        for st in ('sim', 'render', 'pack'):
            while subprocess.run([sys.executable, '-I', os.path.abspath(__file__), st, name]).returncode == 3: pass
        r = True
    else: print(__doc__); r = True
    sys.exit(0 if r else 3)


if __name__ == '__main__': main(sys.argv[1:])
