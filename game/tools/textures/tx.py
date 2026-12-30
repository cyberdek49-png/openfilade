# Texture toolkit for OpenFilade: everything is periodic on both axes, so every result tiles.
# Images are float32 RGB in sRGB 0..1 unless a name says "lin". Heights are float32, any range, normalised on export.
# Run scripts with: python -I <script>. Needs numpy, scipy, opencv, pillow, numba.
import os, sys
_lib = os.environ.get('OF_PYLIB', os.path.join(os.path.expanduser('~'), '.cache', 'openfilade-tex', 'pylib'))
if os.path.isdir(_lib): sys.path.insert(0, _lib)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('NUMBA_NUM_THREADS', '2'); os.environ.setdefault('OMP_NUM_THREADS', '2')
import numpy as np, cv2, math
from PIL import Image
from scipy import ndimage as ndi, fft as sfft
from scipy.spatial import cKDTree
from numba import njit
Image.MAX_IMAGE_PIXELS = None; cv2.setNumThreads(2)

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
WORK = os.environ.get('OF_WORK', os.path.join(os.path.expanduser('~'), '.cache', 'openfilade-tex'))
GH = os.path.join(WORK, 'gh'); ART = os.path.join(os.path.dirname(WORK), 'art_src')
SRC = {  # short names of the source folders
  'sr': GH + '/stuntrally__stuntrally3/data/', 'osm': GH + '/tordanik__OSM2World-default-style/textures/cc0textures/', 'osmx': GH + '/tordanik__OSM2World-default-style/textures/',
  'pc': GH + '/playcanvas__engine/examples/assets/textures/', 'ht': GH + '/Zylann__godot_hterrain_demo/addons/zylann.hterrain_demo/textures/', 't3d': GH + '/TokisanGames__Terrain3D/project/demo/assets/textures/',
  'wb': GH + '/cyberbotics__webots/projects/appearances/protos/textures/', 'nob': GH + '/redeclipse__nobiax/', 'sgl': GH + '/StrandedKitty__streets-gl/src/resources/',
  'oad': ART + '/oad_tex/art/textures/', 'ufo': ART + '/ufo/textures/',
}

# --- basics ---------------------------------------------------------------------------------------------------------
def rng(seed): return np.random.default_rng(seed)
def clip01(a): return np.clip(a, 0, 1)
def lerp(a, b, t):
    t = np.asarray(t, np.float32)
    if t.ndim == 2 and (np.ndim(a) == 3 or np.ndim(b) == 3 or np.ndim(a) == 1 and np.size(a) == 3 or np.ndim(b) == 1 and np.size(b) == 3): t = t[..., None]
    return a + (np.asarray(b, np.float32) - a) * t
def sstep(e0, e1, x): t = np.clip((x - e0) / (e1 - e0 + 1e-12), 0, 1); return (t * t * (3 - 2 * t)).astype(np.float32)
def s2l(a): return np.where(a <= 0.04045, a / 12.92, ((np.maximum(a, 0) + 0.055) / 1.055) ** 2.4).astype(np.float32)
def l2s(a): a = np.maximum(a, 0); return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055).astype(np.float32)
def lum(a): return a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114
def C(*v): return np.array(v, np.float32) / 255.0
def norm01(a, lo=0.5, hi=99.5): p, q = np.percentile(a, [lo, hi]); return clip01((a - p) / (q - p + 1e-9)).astype(np.float32)
def zs(a): return ((a - a.mean()) / (a.std() + 1e-9)).astype(np.float32)

def path(p):
    k, _, r = p.partition(':'); return SRC[k] + r if r else p
def load(p, size=None, crop=None, alpha=False):
    m = Image.open(path(p)); m = m.convert('RGBA' if alpha else 'RGB'); a = np.asarray(m, np.float32) / 255
    if crop: x, y, w, h = crop; a = a[y:y + h, x:x + w]
    if size is not None: a = rsz(a, size if isinstance(size, tuple) else (size, size))
    return a
def loadg(p, size=None):
    m = Image.open(path(p)); a = np.asarray(m if m.mode in ('L', 'I;16', 'I', 'F') else m.convert('L'), np.float32); a = a / (65535.0 if a.max() > 256 else 255.0)
    return rsz(a, (size, size)) if size else a

def pad(a, m): return np.pad(a, ((m, m), (m, m)) + ((0, 0),) * (a.ndim - 2), mode='wrap')
def rsz(a, wh):  # periodic resize
    w, h = wh; H, W = a.shape[:2]
    if (W, H) == (w, h): return a.astype(np.float32)
    m = 16; mw, mh = min(m, W), min(m, H); p = np.pad(a, ((mh, mh), (mw, mw)) + ((0, 0),) * (a.ndim - 2), mode='wrap').astype(np.float32)
    sx, sy = w / W, h / H
    if sx < 1 and sy < 1:
        # area average with exact alignment
        if W % w == 0 and H % h == 0: return cv2.resize(a.astype(np.float32), (w, h), interpolation=cv2.INTER_AREA)
        s = max(sx, sy); f = 0.45 / s; p = cv2.GaussianBlur(p, (0, 0), max(0.01, f)) if f > 0.5 else p
        it = cv2.INTER_LINEAR if s < 0.6 else cv2.INTER_CUBIC
    else: it = cv2.INTER_CUBIC
    X = (np.arange(w, dtype=np.float32) + 0.5) / sx - 0.5 + mw; Y = (np.arange(h, dtype=np.float32) + 0.5) / sy - 0.5 + mh
    return cv2.remap(p, np.tile(X, (h, 1)), np.tile(Y[:, None], (1, w)), it)
def down(a, k): h, w = a.shape[:2]; return cv2.resize(a.astype(np.float32), (w // k, h // k), interpolation=cv2.INTER_AREA)
def roll(a, dx, dy): return np.roll(a, (int(dy), int(dx)), (0, 1))
def tile(a, nx, ny=None): return np.tile(a, (ny or nx, nx) + (1,) * (a.ndim - 2))

def blur(a, s, sy=None):  # periodic gaussian; big radii by FFT
    if s <= 0 and not sy: return a.astype(np.float32)
    sy = s if sy is None else sy
    if max(s, sy) < 24:
        kx = max(0, int(math.ceil(s * 3.2))); ky = max(0, int(math.ceil(sy * 3.2))); h, w = a.shape[:2]
        if kx < w and ky < h:
            p = np.pad(a, ((ky, ky), (kx, kx)) + ((0, 0),) * (a.ndim - 2), mode='wrap').astype(np.float32)
            p = cv2.sepFilter2D(p, -1, cv2.getGaussianKernel(2 * kx + 1, max(s, 1e-3)).astype(np.float32), cv2.getGaussianKernel(2 * ky + 1, max(sy, 1e-3)).astype(np.float32))
            return p[ky:ky + h, kx:kx + w]
    h, w = a.shape[:2]; u = np.fft.rfftfreq(w); v = np.fft.fftfreq(h)[:, None]; g = np.exp(-2 * np.pi ** 2 * ((u * s) ** 2 + (v * sy) ** 2)).astype(np.float32)
    if a.ndim == 2: return sfft.irfft2(sfft.rfft2(a, workers=2) * g, s=(h, w), workers=2).astype(np.float32)
    return np.stack([sfft.irfft2(sfft.rfft2(a[..., c], workers=2) * g, s=(h, w), workers=2) for c in range(a.shape[2])], -1).astype(np.float32)

# --- noise ----------------------------------------------------------------------------------------------------------
def fbm(n, beta=2.0, lo=1, hi=None, seed=0, sx=1.0, sy=1.0, m=None):
    """Periodic random-phase noise, power ~ f^-beta between lo and hi cycles per tile. sx, sy > 1 stretch it. zero mean, unit std."""
    m = m or n; r = rng(seed); u = np.fft.rfftfreq(n, 1 / n) * sx; v = np.fft.fftfreq(m, 1 / m)[:, None] * sy; f = np.sqrt(u * u + v * v); f[0, 0] = 1
    a = f ** (-beta / 2 - 0.5); a[f < lo * 0.999] = 0
    if hi: a = a * np.exp(-(f / hi) ** 4)
    a[0, 0] = 0; z = r.normal(size=f.shape) + 1j * r.normal(size=f.shape); return zs(sfft.irfft2(z * a, s=(m, n), workers=2).astype(np.float32))
def afbm(n, beta, lo, hi, seed, ang, ratio, ring=0.0):
    """Like fbm (lo .. hi = cycles per tile across the features), but features are `ratio` times longer along the direction ang (radians, x towards y)."""
    r = rng(seed); u = np.fft.rfftfreq(n, 1 / n); v = np.fft.fftfreq(n, 1 / n)[:, None]; ca, sa = math.cos(ang), math.sin(ang); f = np.sqrt(((u * ca + v * sa) * ratio) ** 2 + (-u * sa + v * ca) ** 2); f[0, 0] = 1
    a = f ** (-beta / 2 - 0.5) * np.exp(-(f / hi) ** 4) * (1 - np.exp(-(f / lo) ** 4)); a[0, 0] = 0; z = r.normal(size=f.shape) + 1j * r.normal(size=f.shape); return zs(sfft.irfft2(z * a, s=(n, n), workers=2).astype(np.float32))
def white(n, seed=0): return rng(seed).random((n, n), dtype=np.float32)
def warp(a, dx, dy, it=cv2.INTER_LINEAR):
    """Periodic displacement by dx, dy pixels."""
    h, w = a.shape[:2]; m = int(min(max(np.abs(dx).max(), np.abs(dy).max()) + 4, 2000)); p = np.pad(a, ((m, m), (m, m)) + ((0, 0),) * (a.ndim - 2), mode='wrap').astype(np.float32)
    X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); return cv2.remap(p, X + dx.astype(np.float32) + m, Y + dy.astype(np.float32) + m, it)
def sample(a, X, Y, it=cv2.INTER_LINEAR):
    """Periodic lookup at pixel positions X, Y (any range)."""
    h, w = a.shape[:2]; p = np.pad(a, ((2, 3), (2, 3)) + ((0, 0),) * (a.ndim - 2), mode='wrap').astype(np.float32)
    return cv2.remap(p, (np.mod(X, w) + 2).astype(np.float32), (np.mod(Y, h) + 2).astype(np.float32), it)
def worley(n, count, seed=0, k=2, jitter=None, m=None, pts=None, qwarp=None):
    """Periodic cell noise: returns distances (k nearest) and index of the nearest point, plus the points."""
    m = m or n; r = rng(seed)
    if pts is None:
        if jitter is None: pts = r.random((count, 2)) * [n, m]
        else:
            g = int(round(math.sqrt(count * n / m))); gy = max(1, int(round(count / g))); X, Y = np.meshgrid(np.arange(g), np.arange(gy)); pts = np.stack([(X.ravel() + 0.5 + (r.random(g * gy) - 0.5) * jitter) * n / g, (Y.ravel() + 0.5 + (r.random(g * gy) - 0.5) * jitter) * m / gy], -1)
    pts = np.mod(pts, [n, m]); t = cKDTree(pts, boxsize=[n, m]); X, Y = np.meshgrid(np.arange(n), np.arange(m)); X = X.astype(np.float64); Y = Y.astype(np.float64)
    if qwarp is not None: X = X + qwarp[0]; Y = Y + qwarp[1]
    d, i = t.query(np.stack([np.mod(X, n).ravel() % n, np.mod(Y, m).ravel() % m], -1), k=k, workers=2); return d.reshape(m, n, k).astype(np.float32), i.reshape(m, n, k), pts

def stain(n, seed, lvl=0.1, lo=3, hi=12, soft=0.35):
    """Irregular blotches with frayed, blotchy borders (oil, damp, dust): 0..1, covering about lvl of the area."""
    f = zs(fbm(n, 2.6, lo, hi, seed)) + 0.45 * zs(fbm(n, 1.5, hi, hi * 12, seed + 7)) + 0.22 * zs(fbm(n, 0.9, hi * 6, n // 3, seed + 8)); t = np.percentile(f, 100 * (1 - lvl)); return sstep(-soft, soft, f - t)
# --- colour ---------------------------------------------------------------------------------------------------------
def flatten(a, sigma, amt=1.0, chroma=0.0):
    """Remove slow brightness (and optionally colour) changes so that repeats do not show."""
    L = lum(a); b = blur(L, sigma); m = L.mean(); g = (m / np.maximum(b, 1e-3)) ** amt; out = a * g[..., None]
    if chroma > 0: bc = blur(out, sigma); out = out + (out.mean((0, 1)) - bc) * chroma
    return clip01(out)
def mean_to(a, target, lin=False):
    """Scale each channel so that the mean becomes target (keeps contrast ratios)."""
    t = np.asarray(target, np.float32); b = a.copy()
    for _ in range(4): b = clip01(b * (t / np.maximum(b.mean((0, 1)), 1e-4)))
    return b
def recolor(a, target, sat=1.0, con=1.0, keep=1.0):
    """Re-centre colours on target: keep = how much of the photo's own colour variation survives; con = luminance contrast."""
    a = np.maximum(a, 0); L = lum(a); m = L.mean(); t = np.asarray(target, np.float32); r = (L / m) ** con; r *= 1 / r.mean(); base = r[..., None] * t
    ch = a / np.maximum(L[..., None], 1e-3); cm = (a.mean((0, 1)) / max(m, 1e-4)); base = base * (1 + (ch / cm - 1) * keep) if keep else base
    if sat != 1: l = lum(base)[..., None]; base = l + (base - l) * sat
    return clip01(base)
def sat(a, k): l = lum(a)[..., None]; return clip01(l + (a - l) * k)
def contrast(a, k, piv=None): p = a.mean((0, 1)) if piv is None else piv; return clip01(p + (a - p) * k)
def gmap(t, stops):
    """Colour ramp: stops = [(pos, (r,g,b) 0..255), ...]"""
    x = [s[0] for s in stops]; c = np.array([s[1] for s in stops], np.float32) / 255; return np.stack([np.interp(t, x, c[:, i]) for i in range(3)], -1).astype(np.float32)
def sharpen(a, s=1.0, k=0.6): return clip01(a + (a - blur(a, s)) * k)
def local_contrast(a, s, k): L = lum(a); d = L - blur(L, s); return clip01(a * ((L + d * k) / np.maximum(L, 1e-3))[..., None])
def match(a, ref):
    """Match mean and covariance of colours to a reference image."""
    x = a.reshape(-1, 3); y = ref.reshape(-1, 3); mx, my = x.mean(0), y.mean(0); cx, cy = np.cov(x.T) + np.eye(3) * 1e-6, np.cov(y.T) + np.eye(3) * 1e-6
    def rt(M, p): w, v = np.linalg.eigh(M); return (v * np.maximum(w, 1e-9) ** p) @ v.T
    A = rt(cx, -0.5) @ rt(rt(cx, 0.5) @ cy @ rt(cx, 0.5), 0.5) @ rt(cx, -0.5); return clip01(((x - mx) @ A.T + my).reshape(a.shape)).astype(np.float32)

# --- height and shading ---------------------------------------------------------------------------------------------
def n2h(nrm, flipy=False, hp=1.0):
    """Integrate a normal map (0..1 RGB, periodic) to height (Frankot-Chellappa). hp = lowest frequency kept."""
    v = nrm * 2 - 1; nz = np.maximum(v[..., 2], 0.08); p = -v[..., 0] / nz; q = (v[..., 1] if flipy else -v[..., 1]) / nz; q = -q
    h, w = p.shape; u = np.fft.rfftfreq(w) * 2 * np.pi; t = np.fft.fftfreq(h)[:, None] * 2 * np.pi; d = u * u + t * t; d[0, 0] = 1
    F = (-1j * u * sfft.rfft2(p - p.mean()) - 1j * t * sfft.rfft2(q - q.mean())) / d; f = np.sqrt((u / 2 / np.pi * w) ** 2 + (t / 2 / np.pi * h) ** 2); F[f < hp] = 0
    return zs(sfft.irfft2(F, s=(h, w)).astype(np.float32))
def grad(h): return (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5
def normals(h, k=1.0): gx, gy = grad(h); n = np.stack([-gx * k, -gy * k, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)
def ao(h, radii=(2, 6, 18), k=1.0):
    """Cheap ambient occlusion from height given in pixels: darker where the surroundings are higher."""
    o = np.zeros_like(h)
    for r in radii: o += np.maximum(blur(h, r) - h, 0) / r
    return np.exp(-o * k / len(radii) * 2.2).astype(np.float32)
def lit(h, az=225, el=45, k=1.0, amb=0.45):
    """Soft directional shading of a height given in pixels, mean about 1."""
    n = normals(h, k); a, e = math.radians(az), math.radians(el); L = np.array([math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)], np.float32)
    d = np.maximum(n @ L, 0) / math.sin(e); return amb + (1 - amb) * d
def hmix(hs, rgbs, ws, soft=0.1):
    """Height blend of several layers: higher surface wins, soft = width of the transition in height units."""
    H = np.stack([h + w for h, w in zip(hs, ws)]); top = H.max(0); W = np.maximum(H - top + soft, 0); W /= W.sum(0); return sum(w[..., None] * c for w, c in zip(W, rgbs)), sum(w * h for w, h in zip(W, hs)), W

# --- making bigger, seam-free, non-repeating surfaces from photos -----------------------------------------------------
def synth(srcs, n, cell, seed=0, k=1.0, soft=0.12, rot=False, flip=True, scale=None, edge=0.5, vary=0.0, maps=None):
    """Patchwork synthesis with height-guided borders. srcs = [(rgb, h), ...] periodic images at the final scale (any size).
    Random patches are laid on a jittered lattice; at every pixel the patch with the largest (window + k * height) wins, so borders follow the objects."""
    r = rng(seed); g = max(2, int(round(n / cell))); c = n / g; K = 9; best = None
    if maps is None: maps = [None] * len(srcs)
    hs = [zs(h) for _, h in srcs]; X, Y = np.meshgrid(np.arange(n, dtype=np.float32), np.arange(n, dtype=np.float32)); num = np.zeros((n, n, srcs[0][0].shape[2]), np.float32); den = np.zeros((n, n), np.float32); hn = np.zeros((n, n), np.float32)
    top = np.full((n, n), -9e9, np.float32); jobs = []
    for j in range(g):
        for i in range(g):
            cx, cy = (i + 0.5 + (r.random() - 0.5) * 0.7) * c, (j + 0.5 + (r.random() - 0.5) * 0.7) * c; jobs.append((cx, cy, r.integers(len(srcs)), r.random(), r.random(), r.integers(4) if rot else 0, bool(r.integers(2)) if flip else False, 1 + (r.random() - 0.5) * 2 * vary, r.random()))
    R = int(math.ceil(c * 1.45)); wx = np.arange(-R, R + 1, dtype=np.float32)
    def patch(job):
        cx, cy, s, ox, oy, q, f, sc, z = job; ix, iy = int(math.floor(cx)), int(math.floor(cy)); a, h = srcs[s][0], hs[s]; H, W = h.shape; xs = (np.arange(ix - R, ix + R + 1)) % n; ys = (np.arange(iy - R, iy + R + 1)) % n
        u = (wx * (-1 if f else 1)) * sc; v = wx * sc
        if q == 0: U, V = np.meshgrid(u, v)
        elif q == 1: V, U = np.meshgrid(u, -v)
        elif q == 2: U, V = np.meshgrid(-u, -v)
        else: V, U = np.meshgrid(-u, v)
        d = np.sqrt((wx[None, :] - (cx - ix)) ** 2 + (wx[:, None] - (cy - iy)) ** 2) / c; win = 1 - (d / 1.0) ** 2 * 1.6
        if sc == 1: iu = (U + int(ox * W)).astype(int) % W; iv = (V + int(oy * H)).astype(int) % H; ca, ch = a[iv, iu], h[iv, iu]
        else: ca, ch = sample(a, U + ox * W, V + oy * H, cv2.INTER_CUBIC), sample(h, U + ox * W, V + oy * H)
        return xs, ys, ca, ch, win * edge * 2 + ch * 0.25 * k + z * 0.05, d
    for jb in jobs:
        xs, ys, ca, ch, sc, d = patch(jb); ix = np.ix_(ys, xs); top[ix] = np.maximum(top[ix], np.where(d < 1.4, sc, -9e9))
    for jb in jobs:
        xs, ys, ca, ch, sc, d = patch(jb); ix = np.ix_(ys, xs); w = np.maximum(sc - top[ix] + soft, 0) / soft * (d < 1.4); w = w * w; num[ix] += ca * w[..., None]; hn[ix] += ch * w; den[ix] += w
    return clip01(num / den[..., None]), hn / den
def gauss_synth(src, h, n, cell, seed=0, rot=True):
    """By-example noise (Heitz & Neyret 2018): random patches blended in a gaussianised space, histogram restored. For fine-grained stuff without objects."""
    a = np.concatenate([src, h[..., None]], -1); H, W, D = a.shape; x = a.reshape(-1, D); mu = x.mean(0); w, V = np.linalg.eigh(np.cov(x.T) + np.eye(D) * 1e-9); y = (x - mu) @ V; m = y.shape[0]
    from scipy.special import ndtri, ndtr
    q = ndtri((np.arange(m) + 0.5) / m).astype(np.float32); G = np.empty_like(y); S = np.sort(y, 0)
    for c in range(D): G[np.argsort(y[:, c], kind='stable'), c] = q
    G = G.reshape(H, W, D); r = rng(seed); g = max(2, int(round(n / cell))); c = n / g; X, Y = np.meshgrid(np.arange(n), np.arange(n)); fx, fy = X / c, Y / c; num = np.zeros((n, n, D), np.float32); den = np.zeros((n, n), np.float32)
    ox = r.integers(0, W, (g, g)); oy = r.integers(0, H, (g, g)); fl = r.integers(0, 2, (g, g)); ro = r.integers(0, 4, (g, g)) if rot else np.zeros((g, g), int)
    for dj in (0, 1):
        for di in (0, 1):
            i, j = np.floor(fx).astype(int) + di, np.floor(fy).astype(int) + dj; ww = sstep(0, 1, 1 - np.abs(fx - i)) * sstep(0, 1, 1 - np.abs(fy - j)); i %= g; j %= g
            k = ro[j, i]; xx = np.where(k == 0, X, np.where(k == 1, Y, np.where(k == 2, -X, -Y))); yy = np.where(k == 0, Y, np.where(k == 1, -X, np.where(k == 2, -Y, X))); xx = np.where(fl[j, i] == 1, -xx, xx)
            num += G[(yy + oy[j, i]) % H, (xx + ox[j, i]) % W] * ww[..., None]; den += ww * ww
    num /= np.sqrt(den)[..., None]; out = np.empty_like(num)
    for c in range(D): out[..., c] = np.interp(ndtr(num[..., c]).ravel(), (np.arange(m) + 0.5) / m, S[:, c]).reshape(n, n)
    o = out.reshape(-1, D) @ V.T + mu; o = o.reshape(n, n, D).astype(np.float32); return clip01(o[..., :3]), o[..., 3]
def seamless(a, h=None, band=0.25):
    """Make a photo tile by blending it with a half-shifted copy; borders follow brightness/height."""
    H, W = a.shape[:2]; h = zs(lum(a)) if h is None else zs(h); b, hb = roll(a, W // 2, H // 2), roll(h, W // 2, H // 2); X, Y = np.meshgrid((np.arange(W) + 0.5) / W, (np.arange(H) + 0.5) / H)
    e = np.minimum(np.minimum(X, 1 - X), np.minimum(Y, 1 - Y)) / band; w = np.clip(e * 2 - 1, -1, 1) * 1.5; s = w + 0.3 * (h - hb); t = sstep(-0.15, 0.15, s); t = np.where(e < 0.08, 0, np.where(e > 1, 1, t)); return lerp(b, a, t), lerp(hb, h, t)

# --- fast rasterisers (z-buffered, periodic) --------------------------------------------------------------------------
@njit(cache=True, fastmath=True)
def _blades(rgb, z, P, W, Cc, wrap, curve):
    # P: x0 y0 z0 cx cy cz x1 y1 z1 ; W: base width, tip width, light side, id ; Cc: base rgb, mid rgb, tip rgb
    H, Wd = z.shape
    for b in range(P.shape[0]):
        x0, y0, z0, cx, cy, cz, x1, y1, z1 = P[b]
        L = math.hypot(cx - x0, cy - y0) + math.hypot(x1 - cx, y1 - cy); n = int(L * 1.6) + 2
        px, py = x0, y0
        for i in range(n + 1):
            t = i / n; u = 1 - t; x = u * u * x0 + 2 * u * t * cx + t * t * x1; y = u * u * y0 + 2 * u * t * cy + t * t * y1; zz = u * u * z0 + 2 * u * t * cz + t * t * z1
            dx, dy = 2 * u * (cx - x0) + 2 * t * (x1 - cx), 2 * u * (cy - y0) + 2 * t * (y1 - cy); d = math.hypot(dx, dy) + 1e-6; nx, ny = -dy / d, dx / d
            w = (W[b, 0] * (1 - t) + W[b, 1] * t) * (1 - curve * t * t); m = max(0.5, w * 0.5); k = int(m * 2) + 1
            if t < 0.5: s = t * 2; r = Cc[b, 0] + (Cc[b, 3] - Cc[b, 0]) * s; g = Cc[b, 1] + (Cc[b, 4] - Cc[b, 1]) * s; bl = Cc[b, 2] + (Cc[b, 5] - Cc[b, 2]) * s
            else: s = t * 2 - 1; r = Cc[b, 3] + (Cc[b, 6] - Cc[b, 3]) * s; g = Cc[b, 4] + (Cc[b, 7] - Cc[b, 4]) * s; bl = Cc[b, 5] + (Cc[b, 8] - Cc[b, 5]) * s
            for j in range(-k, k + 1):
                o = j / (k + 0.0) * m; X = int(math.floor(x + nx * o)); Y = int(math.floor(y + ny * o))
                if wrap: X %= Wd; Y %= H
                elif X < 0 or Y < 0 or X >= Wd or Y >= H: continue
                q = o / m; zc = zz - abs(q) * 0.3 * W[b, 0] * 0.5
                if zc > z[Y, X]:
                    z[Y, X] = zc; sh = 1 + W[b, 2] * q; rgb[Y, X, 0] = r * sh; rgb[Y, X, 1] = g * sh; rgb[Y, X, 2] = bl * sh
def blades(rgb, z, P, W, Cc, wrap=True, curve=0.0): _blades(rgb, z, P.astype(np.float32), W.astype(np.float32), Cc.astype(np.float32), wrap, curve)

@njit(cache=True, fastmath=True)
def _sprites(rgb, z, al, S, Sh, Sa, idx, P, T, wrap, cut):
    # S: sprites (k, s, s, 3), Sh: relief (k, s, s), Sa: alpha. P: x y z angle size tiltx tilty flip ; T: rgb multiplier
    H, Wd = z.shape; s = S.shape[1]
    for b in range(P.shape[0]):
        x, y, z0, an, sz, tx, ty, fl = P[b]; k = idx[b]; ca, sa = math.cos(an), math.sin(an); kx = math.sqrt(max(0.05, 1 - tx * tx)); ky = math.sqrt(max(0.05, 1 - ty * ty)); R = int(sz * 0.75) + 2; x0, y0 = int(math.floor(x)), int(math.floor(y))
        for j in range(-R, R + 1):
            for i in range(-R, R + 1):
                dx, dy = x0 + i + 0.5 - x, y0 + j + 0.5 - y; u = (dx * ca + dy * sa) / (sz * kx); v = (-dx * sa + dy * ca) / (sz * ky)
                if u <= -0.5 or u >= 0.5 or v <= -0.5 or v >= 0.5: continue
                U = (u * fl + 0.5) * s; V = (v + 0.5) * s; iu, iv = min(s - 1, max(0, int(U))), min(s - 1, max(0, int(V)))
                if Sa[k, iv, iu] < cut: continue
                X, Y = x0 + i, y0 + j
                if wrap: X %= Wd; Y %= H
                elif X < 0 or Y < 0 or X >= Wd or Y >= H: continue
                zc = z0 + (u * tx + v * ty) * sz * 0.8 + Sh[k, iv, iu]
                if zc > z[Y, X]:
                    z[Y, X] = zc; al[Y, X] = 1.0
                    for c in range(3): rgb[Y, X, c] = S[k, iv, iu, c] * T[b, c]
def sprites(rgb, z, al, S, Sh, Sa, idx, P, T, wrap=True, cut=0.5): _sprites(rgb, z, al, S.astype(np.float32), Sh.astype(np.float32), Sa.astype(np.float32), idx.astype(np.int64), P.astype(np.float32), T.astype(np.float32), wrap, cut)

@njit(cache=True, fastmath=True)
def _stones(z, ident, P, PL, npl, wrap, lx, ly):
    # Convex lumps: P: x y z radius squash(height/radius) ; PL: planes (count, npl, 4) nx ny nz d in unit space ; local coords for texturing
    H, Wd = z.shape
    for b in range(P.shape[0]):
        x, y, z0, r, q, ax, ay = P[b]; R = int(r * 1.35 * max(ax, ay)) + 2; x0, y0 = int(math.floor(x)), int(math.floor(y))
        for j in range(-R, R + 1):
            for i in range(-R, R + 1):
                u, v = (x0 + i + 0.5 - x) / r, (y0 + j + 0.5 - y) / r; zt = 9.0; ok = True
                for p in range(npl):
                    nx, ny, nz, d = PL[b, p, 0], PL[b, p, 1], PL[b, p, 2], PL[b, p, 3]
                    if nz > 1e-3:
                        t = (d - nx * u - ny * v) / nz
                        if t < zt: zt = t
                    elif nx * u + ny * v > d: ok = False; break
                if not ok or zt < 0 or zt > 8: continue
                X, Y = x0 + i, y0 + j
                if wrap: X %= Wd; Y %= H
                elif X < 0 or Y < 0 or X >= Wd or Y >= H: continue
                zc = z0 + zt * r * q
                if zc > z[Y, X]: z[Y, X] = zc; ident[Y, X] = b; lx[Y, X] = u; ly[Y, X] = v
def stones(n, xs, ys, z0, rad, seed=0, planes=11, squash=0.7, base=None, round_=0.0, elong=0.35, wrap=True, m=None):
    """Angular stones/clods as height field. Returns height (px), index of the stone (-1 = none), local coordinates."""
    r = rng(seed); k = len(xs); th = r.random((k, planes)) * 2 * np.pi; ph = np.arccos(r.random((k, planes)) * 0.92); PL = np.empty((k, planes + 1, 4), np.float32)
    PL[:, :planes, 0] = np.cos(th) * np.sin(ph); PL[:, :planes, 1] = np.sin(th) * np.sin(ph); PL[:, :planes, 2] = np.cos(ph); PL[:, :planes, 3] = 0.72 + r.random((k, planes)) * 0.28
    a = r.random(k) * 2 * np.pi; e = 1 + r.random(k) * elong; c, s = np.cos(a), np.sin(a)  # squeeze along a random axis
    nx = PL[:, :planes, 0] * c[:, None] + PL[:, :planes, 1] * s[:, None]; ny = (-PL[:, :planes, 0] * s[:, None] + PL[:, :planes, 1] * c[:, None]) * e[:, None]; PL[:, :planes, 0] = nx * c[:, None] - ny * s[:, None]; PL[:, :planes, 1] = nx * s[:, None] + ny * c[:, None]
    PL[:, planes] = [0, 0, 1, 0.9]; m = m or n; z = np.full((m, n), -1e9, np.float32) if base is None else base.astype(np.float32).copy(); ident = np.full((m, n), -1, np.int64); lx = np.zeros((m, n), np.float32); ly = np.zeros((m, n), np.float32)
    P = np.stack([xs, ys, np.broadcast_to(z0, k), rad, np.broadcast_to(squash, k), np.ones(k), np.ones(k)], -1).astype(np.float32); o = np.argsort(-P[:, 3]); P = P[o]; PL = PL[o]; _stones(z, ident, P, PL, planes + 1, wrap, lx, ly); return z, ident, lx, ly, o

@njit(cache=True, fastmath=True)
def _segs(a, S, wrap):
    # anti-aliased capsules, value = max. S: x0 y0 x1 y1 w0 w1 v0 v1 soft
    H, Wd = a.shape
    for b in range(S.shape[0]):
        x0, y0, x1, y1, w0, w1, v0, v1, sf = S[b]; m = max(w0, w1) * 0.5 + sf + 1; X0, X1, Y0, Y1 = int(math.floor(min(x0, x1) - m)), int(math.ceil(max(x0, x1) + m)), int(math.floor(min(y0, y1) - m)), int(math.ceil(max(y0, y1) + m)); dx, dy = x1 - x0, y1 - y0; L2 = dx * dx + dy * dy + 1e-9
        for Y in range(Y0, Y1 + 1):
            for X in range(X0, X1 + 1):
                px, py = X + 0.5 - x0, Y + 0.5 - y0; t = min(1.0, max(0.0, (px * dx + py * dy) / L2)); d = math.hypot(px - t * dx, py - t * dy); w = (w0 + (w1 - w0) * t) * 0.5; c = (w - d) / (sf * 2) + 0.5
                if w < 0.5: c *= 1.0
                if c <= 0: continue
                v = min(1.0, c) * (v0 + (v1 - v0) * t); XX, YY = X, Y
                if wrap: XX %= Wd; YY %= H
                elif X < 0 or Y < 0 or X >= Wd or Y >= H: continue
                if v > a[YY, XX]: a[YY, XX] = v
def segs(n, S, soft=0.6, wrap=True, m=None, out=None):
    """Draw line segments [x0,y0,x1,y1,w0,w1,v0,v1] into a mask."""
    a = np.zeros((m or n, n), np.float32) if out is None else out; S = np.asarray(S, np.float32)
    if len(S): _segs(a, np.concatenate([S, np.full((len(S), 1), soft, np.float32)], 1), wrap)
    return a

@njit(cache=True)
def _walk(n, m, x, y, ang, L, w, step, wob, turn, br, seed, field, fk, out, k, depth):
    np.random.seed(seed); st = [(x, y, ang, L, w, depth)]
    while len(st) and k < out.shape[0] - 2:
        x, y, a, L, w, dp = st.pop(); d = 0.0; a0 = a; bias = 0.0
        while d < L and k < out.shape[0] - 2:
            bias = bias * 0.92 + np.random.normal() * turn; a = a + (a0 - a) * 0.06 + np.random.normal() * wob + bias
            if fk > 0:  # follow a guidance field: turn towards its low values
                i, j = int(x) % n, int(y) % m; gx = field[j, (i + 3) % n] - field[j, (i - 3) % n]; gy = field[(j + 3) % m, i] - field[(j - 3) % m, i]; a += (-math.sin(a) * -gx + math.cos(a) * -gy) * fk
            t = d / L; ww = w * (1 - t) ** 0.6 * (0.7 + 0.6 * np.random.random()); s = step * (0.6 + 0.8 * np.random.random()); x1, y1 = x + math.cos(a) * s, y + math.sin(a) * s
            out[k, 0] = x; out[k, 1] = y; out[k, 2] = x1; out[k, 3] = y1; out[k, 4] = ww; out[k, 5] = ww; out[k, 6] = 1; out[k, 7] = 1; k += 1; x, y = x1, y1; d += s
            if dp > 0 and np.random.random() < br * s / L: st.append((x, y, a + (0.5 + 0.7 * np.random.random()) * (1 if np.random.random() < 0.5 else -1), (L - d) * (0.3 + 0.6 * np.random.random()), ww * 0.75, dp - 1))
    return k
def cracks(n, starts, seed=0, step=3.0, wob=0.22, turn=0.05, br=3.0, depth=3, field=None, fk=0.0, soft=0.7, m=None, cap=200000):
    """Crack network by branching random walks. starts = [(x, y, angle, length, width), ...] -> mask 0..1 and segment list."""
    out = np.zeros((cap, 8), np.float32); k = 0; m = m or n; f = np.zeros((m, n), np.float32) if field is None else field.astype(np.float32)
    for i, (x, y, a, L, w) in enumerate(starts): k = _walk(n, m, x, y, a, L, w, step, wob, turn, br, seed * 1000 + i, f, fk, out, k, depth)
    return segs(n, out[:k], soft, m=m), out[:k]
def fract(r, a, b, rough, mn):
    """Broken line from a to b by midpoint displacement."""
    p = np.array([a, b], np.float32)
    while np.linalg.norm(p[1] - p[0]) > mn or np.linalg.norm(p[-1] - p[-2]) > mn:
        d = p[1:] - p[:-1]; L = np.linalg.norm(d, axis=1, keepdims=True); q = (p[1:] + p[:-1]) / 2 + np.stack([-d[:, 1], d[:, 0]], -1) * r.normal(size=(len(d), 1)) * rough; o = np.empty((len(p) + len(q), 2), np.float32); o[0::2] = p; o[1::2] = q; p = o
        if len(p) > 4000: break
    return p
def rifts(n, starts, seed=0, kink=90, bend=0.45, rough=0.16, br=0.55, depth=2, soft=0.7, m=None, fine=3.5, chip=0.0):
    """Angular cracks as in concrete, plaster and asphalt: straight runs with kinks, side cracks leaving at wide angles.
    starts = [(x, y, angle, length, width), ...] -> mask 0..1, segment list."""
    r = rng(seed); out = []; st = [(*s, depth) for s in starts]; tri = []
    while st:
        x, y, a, L, w, dp = st.pop(); d = 0.0; a0 = a; pts = [np.array([[x, y]], np.float32)]
        while d < L:
            k = kink * (0.35 + 1.1 * r.random()); a = a0 + r.normal() * bend; x1, y1 = x + math.cos(a) * k, y + math.sin(a) * k; pts.append(fract(r, (x, y), (x1, y1), rough, fine)[1:]); d += k
            if dp > 0 and r.random() < br: st.append((x1, y1, a + (0.6 + 0.9 * r.random()) * (1 if r.random() < 0.5 else -1), (L - d + kink) * (0.25 + 0.5 * r.random()), w * 0.62 * max(0.3, 1 - d / L), dp - 1))
            if chip and r.random() < chip: tri.append((x1, y1, w * (1.5 + 2.5 * r.random())))
            x, y = x1, y1
        p = np.concatenate(pts); t = np.linspace(0, 1, len(p)); ww = w * (1 - t) ** 0.55 * (0.55 + 0.9 * np.interp(np.arange(len(p)), np.arange(0, len(p) + 9, 8), r.random(len(np.arange(0, len(p) + 9, 8))))); out.append(np.stack([p[:-1, 0], p[:-1, 1], p[1:, 0], p[1:, 1], ww[:-1], ww[1:], np.ones(len(p) - 1), np.ones(len(p) - 1)], -1))
    S = np.concatenate(out); a = segs(n, S, soft, m=m)
    if tri: a = np.maximum(a, segs(n, [[x, y, x + r.normal() * w, y + r.normal() * w, w, w * .4, 1, 1] for x, y, w in tri], soft, m=m))
    return a, S
def streak(mask, length, seed=0, vary=0.6, up=False):
    """Rain streaks: smear a mask downwards with a decaying tail (image down = world down)."""
    n = mask.shape[0]; w = mask.shape[1]; L = length * (1 - vary + 2 * vary * norm01(fbm(w, 1.0, 4, w // 6, seed, m=n))); out = np.zeros_like(mask); cur = mask.copy(); dec = np.exp(-1.0 / np.maximum(L, 1)); a = np.zeros(w, np.float32); o = range(2 * n) if not up else range(2 * n - 1, -1, -1)
    for y in o: a = np.maximum(a * dec[y % n], mask[y % n]); out[y % n] = a
    return out

# --- painted look: calm areas, crisp edges -----------------------------------------------------------------------------
def kuwahara(a, r=5, q=6.0, amt=1.0):
    """Generalised Kuwahara filter with 8 soft sectors: removes photographic noise, keeps edges, leaves brush-like areas."""
    x, y = np.meshgrid(np.arange(-r, r + 1, dtype=np.float32), np.arange(-r, r + 1, dtype=np.float32)); d = np.hypot(x, y); an = np.arctan2(y, x); m = r + 2; p = pad(a.astype(np.float32), m); p2 = p * p; num = np.zeros_like(p); den = np.zeros(p.shape[:2], np.float32)
    for k in range(8):
        t = np.angle(np.exp(1j * (an - k * np.pi / 4))); w = np.exp(-(d / (0.55 * r)) ** 2) * np.clip(1.25 - np.abs(t) / (np.pi / 4), 0, 1) * (d <= r + .5); w[r, r] = 0.25; w = (w / w.sum()).astype(np.float32)
        mu = cv2.filter2D(p, -1, w, borderType=cv2.BORDER_REFLECT); va = np.maximum(cv2.filter2D(p2, -1, w, borderType=cv2.BORDER_REFLECT) - mu * mu, 0); va = va.sum(-1) if va.ndim == 3 else va; g = 1 / (1 + (np.sqrt(va) * 30) ** q); num += mu * (g[..., None] if mu.ndim == 3 else g); den += g
    o = num / (den[..., None] if num.ndim == 3 else den); o = o[m:-m, m:-m]; return a + (o - a) * amt
def lic(f, ang, L, steps=14):
    """Smears a field along a direction field over L pixels: combed streaks with soft ends."""
    n = f.shape[0]; X, Y = np.meshgrid(np.arange(n, dtype=np.float32), np.arange(n, dtype=np.float32)); c, s = np.cos(ang).astype(np.float32), np.sin(ang).astype(np.float32); o = f.astype(np.float32).copy(); st = L / (2 * steps)
    for sg in (1, -1):
        x, y = X.copy(), Y.copy()
        for _ in range(steps): cc, ss = sample(c, x, y), sample(s, x, y); x += sg * cc * st; y += sg * ss * st; o += sample(f, x, y)
    return o / (2 * steps + 1)
@njit(cache=True, fastmath=True)
def _domes(z, ident, P, wrap):
    # P: x y rx ry cos sin height power base ; keeps the highest
    H, W = z.shape
    for b in range(P.shape[0]):
        x, y, rx, ry, c, s, h, pw, z0 = P[b]; R = int(max(rx, ry)) + 2; x0, y0 = int(math.floor(x)), int(math.floor(y))
        for j in range(-R, R + 1):
            for i in range(-R, R + 1):
                dx, dy = x0 + i + 0.5 - x, y0 + j + 0.5 - y; u, v = (dx * c + dy * s) / rx, (-dx * s + dy * c) / ry; d = u * u + v * v
                if d >= 1: continue
                X, Y = x0 + i, y0 + j
                if wrap: X %= W; Y %= H
                elif X < 0 or Y < 0 or X >= W or Y >= H: continue
                q = z0 + h * (1 - d) ** pw
                if q > z[Y, X]: z[Y, X] = q; ident[Y, X] = b
def domes(n, x, y, rx, ry=None, ang=0.0, h=1.0, pw=0.5, z0=0.0, base=None, m=None, ident=None):
    """Union of rounded lumps (ellipses). Returns the height field and the index of the lump on top (-1 = none)."""
    k = len(x); z = np.zeros((m or n, n), np.float32) if base is None else base.astype(np.float32).copy(); idn = np.full(z.shape, -1, np.int64) if ident is None else ident; b = lambda v: np.broadcast_to(np.asarray(v, np.float32), k); ry = rx if ry is None else ry
    _domes(z, idn, np.stack([b(x), b(y), b(rx), b(ry), np.cos(b(ang)), np.sin(b(ang)), b(h), b(pw), b(z0)], -1).astype(np.float32), True); return z, idn
def clumps(n, T, seed, sizes, per_m2, sel=None, base=None, sink=.3, squash=.80, rough=1.0, pieces=(4, 9), power=1.8, out=.003, flat=0.0):
    """Crumbly lumps of earth on a tile of T metres: every lump is a heap of overlapping round pieces with a gnawed outline and a grainy surface. sizes = [(smallest, largest diameter in m), ...], per_m2 = how many of each.
    Returns the height in m, the number of the lump on top (-1 = none) and how many lumps there are."""
    pm = n / T; r = rng(seed); base = np.zeros((n, n), np.float32) if base is None else base.astype(np.float32); at_ = lambda f, x, y: f[np.mod(y.astype(int), n), np.mod(x.astype(int), n)]; P, own, off = [], [], 0
    for (d0, d1), c in zip(sizes, per_m2):
        k = max(1, int(c * T * T)); x, y = r.random(k) * n, r.random(k) * n
        if sel is not None: q = r.random(k) < at_(sel, x, y); x, y = x[q], y[q]; k = len(x)
        if not k: continue
        R = .5 * (d0 + (d1 - d0) * r.random(k) ** power); z0 = at_(base, x, y) - sink * R; rp = R * pm; num = np.where(rp < 2.2, 1, np.where(rp < 6, 2 + r.integers(0, 3, k), r.integers(pieces[0], pieces[1] + 1, k))); el, ea = .62 + .38 * r.random(k), r.random(k) * 6.283
        for b in range(int(num.max())):
            m = num > b; q = int(m.sum()); u = np.sqrt(r.random(q)) * .66 * (b > 0) * (num[m] > 1); th = r.random(q) * 6.283; ux, uy = np.cos(th) * u, np.sin(th) * u * el[m]; ce, se = np.cos(ea[m]), np.sin(ea[m]); br = np.where(num[m] == 1, R[m], R[m] * (.40 + .34 * r.random(q)) * (1 - .30 * u)); a = r.random(q) * 6.283; bh = br * squash * (.75 + .45 * r.random(q)) * (1 - flat)
            P.append(np.stack([x[m] + (ux * ce - uy * se) * rp[m], y[m] + (ux * se + uy * ce) * rp[m], br * pm, br * pm * (.66 + .34 * r.random(q)), np.cos(a), np.sin(a), bh, np.full(q, .55), z0[m] + R[m] * squash * (1 - flat) * (1 - u * u) * .38 * (num[m] > 1)], -1)); own.append(np.arange(k)[m] + off)
        off += k
    P = np.concatenate(P).astype(np.float32); own = np.concatenate(own); z = base.copy(); idn = np.full((n, n), -1, np.int64); _domes(z, idn, P, True); X, Y = np.meshgrid(np.arange(n), np.arange(n))
    if out: dx, dy = [fbm(n, 2.1, max(1, T / .14), T / .007, seed + i) * out * pm for i in (1, 2)]; z = warp(z, dx, dy); idn = idn[np.mod(np.rint(Y + dy).astype(int), n), np.mod(np.rint(X + dx).astype(int), n)]
    idn = np.where(idn >= 0, own[np.maximum(idn, 0)], -1)
    if rough: z = z + fbm(n, 1.5, T / .036, T / .0042, seed + 3) * .0013 * rough
    return z, idn, off
def crease(z, rad, k=1.0):
    """Soft darkness of the hollows between lumps: 0 on top .. about 1 in the gaps."""
    d = np.maximum(blur(z, rad) - z, 0); return np.clip(d / (np.percentile(d, 97) + 1e-9), 0, 1.6) * k
def split(total, relief=0.5, el=20.0, gain=1.0):
    """Contrast wanted on screen per detail size -> (albedo contrast, relief slope). relief = share of the variance that comes from light and shade (number, or dict per wavelength)."""
    f = gain * (0.72 / math.tan(math.radians(el))); q = lambda k: tgt(relief, k) if isinstance(relief, dict) else relief; return {k: v * math.sqrt(1 - q(k)) for k, v in total.items()}, {k: v * math.sqrt(q(k)) / f for k, v in total.items()}

# --- contrast per detail size -----------------------------------------------------------------------------------------
LAM = (0.0265, 0.053, 0.106, 0.21, 0.42, 0.85, 1.7, 3.4)   # wavelengths in metres, one per octave
def octaves(q, tile):
    """Split a periodic field into octave bands: list of (wavelength m, band), finest first, plus the rest."""
    k = q.shape[0] / tile / 6.283 * 1.2; g = [q] + [blur(q, l * 1.414 * k) if l * 1.414 * k > 0.3 else q for l in LAM]; return [(l, g[i] - g[i + 1]) for i, l in enumerate(LAM)], g[-1]
def tgt(t, l):
    """Target for a wavelength from a dict {wavelength: value}, interpolated over log wavelength."""
    k = sorted(t); return float(np.interp(math.log(l), [math.log(a) for a in k], [t[a] for a in k]))
def bandeq(rgb, tile, target, mean=None, lo=0.05, hi=4.0, rest=0.02, chroma=1.0):
    """Gives a ground layer the contrast (sd of relative linear luminance) wanted for every detail size; colour differences stay."""
    v = s2l(clip01(rgb)); L = v @ np.array([0.2126, 0.7152, 0.0722], np.float32) + 0.006; q = np.log(L); q = (q - q.mean()).astype(np.float32); B, r = octaves(q, tile); o = r * min(1.0, rest / (r.std() + 1e-6))
    for l, b in B: sd = b.std() + 1e-6; g = min(hi, max(lo, tgt(target, l) / sd)); w = 3.2 * sd; o = o + np.tanh(b / w) * w * g
    v = v * np.exp(o - q)[..., None]
    if chroma != 1: l_ = (v @ np.array([0.2126, 0.7152, 0.0722], np.float32))[..., None]; v = np.maximum(l_ + (v - l_) * chroma, 0)
    if mean is not None: v = v * (s2l(np.array(mean, np.float32) / 255) / v.reshape(-1, 3).mean(0))
    v = np.where(v > 0.75, 0.75 + 0.25 * np.tanh((v - 0.75) / 0.25), v); return l2s(v).astype(np.float32)
RANGE_M = 0.182                                            # metres of relief that 0..255 of the height channel stand for in the terrain shader
def slopes(z, tile, target, lo=0.0, hi=60.0):
    """Height field whose rms slope per detail size follows target {wavelength m: slope}; returns 0..1 in units of RANGE_M around 0.5."""
    B, r = octaves(z.astype(np.float32), tile); o = np.zeros_like(z, np.float32)
    for l, b in B: sd = b.std() + 1e-9; o = o + np.tanh(b / (3.5 * sd)) * 3.5 * (tgt(target, l) * l / 6.283)
    o = o - o.mean(); h = o / RANGE_M; return (0.5 + 0.47 * np.tanh(h / 0.47)).astype(np.float32)

# --- output ---------------------------------------------------------------------------------------------------------
def to8(a): return (clip01(a) * 255 + 0.5).astype(np.uint8)
def hnorm(h, mid=128, lo=1.0, hi=99.0, amp=1.0):
    """Height to 0..1 with mean at mid/255 and the bulk of the range used."""
    p, q = np.percentile(h, [lo, hi]); a = (h - p) / (q - p + 1e-9); a = (a - a.mean()) * amp + mid / 255; return clip01(a).astype(np.float32)
def save(p, a): os.makedirs(os.path.dirname(p), exist_ok=True); Image.fromarray(to8(a)).save(p)
def seam(a):
    """Ratio of the gradient across the tile border to the mean interior gradient, worst of both axes (about 1 = seamless)."""
    g = a if a.ndim == 2 else lum(a); dx = np.abs(np.diff(g, axis=1)).mean(0); dy = np.abs(np.diff(g, axis=0)).mean(1); sx, sy = np.abs(g[:, 0] - g[:, -1]).mean(), np.abs(g[0] - g[-1]).mean()
    return max(sx / (np.percentile(dx, 97) + 1e-6), sy / (np.percentile(dy, 97) + 1e-6))
