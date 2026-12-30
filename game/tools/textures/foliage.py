# Cards for trees, bushes, grass: every leaf, needle and twig is a small 3D model that is rasterised here, so each cell has a colour, an alpha and a normal map.
# foliage.py [names...]      draws cells into <work>/out/foliage/<name>.png and <name>_n.png (normal x, normal y, openness)
# foliage.py pack            joins them into assets/tex/foliage.webp: colour cells of 512 px on top (order: FOLIAGE in src/art/mats.js, then EXTRA), below them the normal cells of 256 px, 12 in a row
# Card space: x right, y up, 0..1; z towards the viewer. Upright things (grass, twigs, fronds, boughs) grow from the lower edge.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tx import *
OUT = WORK + '/out/foliage/'; n = 2048; N = 512; NN = 256; CELLS = {}
EXTRA = ['maize', 'snow_lump', 'twig_fine', 'frond_dry', 'leaf_small', 'litter', 'birch_bare', 'spruce_tree', 'spruce_tree_snow', 'stalks', 'frost_tuft', 'sedge', 'grass_tall', 'thistle', 'nettle', 'bare_patch', 'hay_row', 'rut', 'maize_b', 'maize_green', 'maize_green_b', 'sunflower']
def cell(f): CELLS[f.__name__] = f; return f
def pick(cols, t, r, k, spread=0.12):
    """Colours along a ramp (rgb 0..255) at t = 0..1 with random spread."""
    c = np.array(cols, np.float32) / 255; q = np.clip(t + r.normal(size=k) * spread, 0, 1) * (len(c) - 1); i = np.minimum(q.astype(int), len(c) - 2) if len(c) > 1 else np.zeros(k, int); f = (q - i)[:, None]; return c[i] * (1 - f) + c[np.minimum(i + 1, len(c) - 1)] * f
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

# --- rasteriser ---------------------------------------------------------------------------------------------------------------------------
@njit(cache=True, fastmath=True)
def _tris(P, Q, U, Cc, T, K, tex, rgb, nrm, z, back):
    H, W = z.shape; s = tex.shape[1]
    for t in range(T.shape[0]):
        a, b, c = T[t, 0], T[t, 1], T[t, 2]; x0, y0, z0 = P[a, 0], P[a, 1], P[a, 2]; x1, y1, z1 = P[b, 0], P[b, 1], P[b, 2]; x2, y2, z2 = P[c, 0], P[c, 1], P[c, 2]; ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(ar) < 1e-5: continue
        k = K[t]; ia, ib = max(0, int(min(x0, x1, x2))), min(W - 1, int(max(x0, x1, x2)) + 1); ja, jb = max(0, int(min(y0, y1, y2))), min(H - 1, int(max(y0, y1, y2)) + 1)
        for y in range(ja, jb + 1):
            for x in range(ia, ib + 1):
                px, py = x + 0.5, y + 0.5; w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / ar; w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / ar; w2 = 1.0 - w0 - w1
                if w0 < -1e-6 or w1 < -1e-6 or w2 < -1e-6: continue
                zz = w0 * z0 + w1 * z1 + w2 * z2
                if zz <= z[y, x]: continue
                r = g = bl = 1.0; bx = by = 0.0
                if k >= 0:
                    u = (w0 * U[a, 0] + w1 * U[b, 0] + w2 * U[c, 0]) * s; v = (w0 * U[a, 1] + w1 * U[b, 1] + w2 * U[c, 1]) * s; iu = min(s - 1, max(0, int(u))); iv = min(s - 1, max(0, int(v)))
                    if tex[k, iv, iu, 3] < 0.5: continue
                    r, g, bl = tex[k, iv, iu, 0], tex[k, iv, iu, 1], tex[k, iv, iu, 2]
                nx = w0 * Q[a, 0] + w1 * Q[b, 0] + w2 * Q[c, 0]; ny = w0 * Q[a, 1] + w1 * Q[b, 1] + w2 * Q[c, 1]; nz = w0 * Q[a, 2] + w1 * Q[b, 2] + w2 * Q[c, 2]; m = 1.0
                if nz < 0.0: nx, ny, nz = -nx, -ny, -nz; m = back
                l = 1.0 / math.sqrt(nx * nx + ny * ny + nz * nz + 1e-12); z[y, x] = zz; nrm[y, x, 0] = nx * l; nrm[y, x, 1] = ny * l; nrm[y, x, 2] = nz * l
                rgb[y, x, 0] = (w0 * Cc[a, 0] + w1 * Cc[b, 0] + w2 * Cc[c, 0]) * r * m; rgb[y, x, 1] = (w0 * Cc[a, 1] + w1 * Cc[b, 1] + w2 * Cc[c, 1]) * g * m; rgb[y, x, 2] = (w0 * Cc[a, 2] + w1 * Cc[b, 2] + w2 * Cc[c, 2]) * bl * m
@njit(cache=True, fastmath=True)
def _tubes(S, Cc, Qn, fixed, rgb, nrm, z):
    # S: x0 y0 z0 r0 x1 y1 z1 r1 in pixels (y down); round stick seen from above
    H, W = z.shape
    for t in range(S.shape[0]):
        x0, y0, z0, r0, x1, y1, z1, r1 = S[t]; dx, dy = x1 - x0, y1 - y0; L2 = dx * dx + dy * dy + 1e-9; L = math.sqrt(L2); R = max(r0, r1) + 1; ux, uy = dx / L, dy / L; sl = (z1 - z0) / L; cs = 1.0 / math.sqrt(1 + sl * sl)
        for y in range(max(0, int(min(y0, y1) - R)), min(H - 1, int(max(y0, y1) + R)) + 1):
            for x in range(max(0, int(min(x0, x1) - R)), min(W - 1, int(max(x0, x1) + R)) + 1):
                px, py = x + 0.5 - x0, y + 0.5 - y0; q = (px * dx + py * dy) / L2; f = min(1.0, max(0.0, q)); r = r0 + (r1 - r0) * f; ex, ey = px - dx * f, py - dy * f; d2 = ex * ex + ey * ey
                if d2 >= r * r: continue
                h = math.sqrt(r * r - d2); zz = z0 + (z1 - z0) * f + h * cs
                if zz <= z[y, x]: continue
                nx, ny, nz = ex / r, ey / r, h / r; nx, ny, nz = nx - ux * sl * nz * cs, ny - uy * sl * nz * cs, nz * cs; l = 1.0 / math.sqrt(nx * nx + ny * ny + nz * nz + 1e-12)
                z[y, x] = zz; rgb[y, x, 0] = Cc[t, 0]; rgb[y, x, 1] = Cc[t, 1]; rgb[y, x, 2] = Cc[t, 2]
                if fixed: nrm[y, x, 0] = Qn[t, 0]; nrm[y, x, 1] = Qn[t, 1]; nrm[y, x, 2] = Qn[t, 2]
                else: nrm[y, x, 0] = nx * l; nrm[y, x, 1] = -ny * l; nrm[y, x, 2] = nz * l
class Card:
    """Colour, normal and depth buffer of one cell, 4 x 4 samples per final pixel."""
    def __init__(s): s.c = np.zeros((n, n, 3), np.float32); s.nr = np.zeros((n, n, 3), np.float32); s.nr[..., 2] = 1; s.z = np.full((n, n), -1e9, np.float32)
    def tris(s, P, Q, U, Cc, T, K, tex, back=0.86):
        p = P.astype(np.float32) * n; p[:, 1] = n - p[:, 1]; q = Q.astype(np.float32); _tris(p, q, U.astype(np.float32), Cc.astype(np.float32), T.astype(np.int64), K.astype(np.int64), tex, s.c, s.nr, s.z, back)
    def tubes(s, S, Cc, Q=None):
        S = np.asarray(S, np.float32).copy()
        if not len(S): return
        S *= n; S[:, 1] = n - S[:, 1]; S[:, 5] = n - S[:, 5]; _tubes(S, np.asarray(Cc, np.float32), np.zeros((1, 3), np.float32) if Q is None else np.asarray(Q, np.float32), Q is not None, s.c, s.nr, s.z)
    def leaves(s, p, d, nn, L, w, cols, shape, fold=0.25, curl=0.35, roll=0.0, back=0.86):
        """Leaves: base p (k,3), direction d, face normal nn, length L, width factor w; folded along the midrib, tips curled down."""
        tex = LEAF(shape); k = len(p); L = np.broadcast_to(L, k).astype(np.float32); w = np.broadcast_to(w, k); d = unit(d); nn = unit(nn - (nn * d).sum(-1, keepdims=True) * d); sd = np.cross(d, nn); nu, nv = 5, 7; u = np.linspace(-0.5, 0.5, nu); v = np.linspace(0, 1, nv); V, U = np.meshgrid(v, u, indexing='ij')
        fo = np.broadcast_to(fold, k)[:, None, None]; cu = np.broadcast_to(curl, k)[:, None, None]; ro = np.broadcast_to(roll, k)[:, None, None]; h = fo * np.abs(U) - cu * V ** 2 + ro * U * V; hv = -2 * cu * V + ro * U; hu = fo * np.sign(U + 1e-9) * (np.abs(U) > 0.01) + ro * V; e = lambda q: q[:, None, None, :]; LL = L[:, None, None, None]; ww = w[:, None, None, None]
        Vs = V - cu * V ** 3 * 0.33 * cu; P = e(p) + LL * (e(d) * Vs[..., None] + e(sd) * ww * U[None, ..., None] + e(nn) * h[..., None]); tv = e(d) + e(nn) * hv[..., None]; tu = e(sd) * ww + e(nn) * hu[..., None]; Q = np.cross(tu, tv); Q = unit(Q); Q *= np.sign((Q * e(nn)).sum(-1, keepdims=True) + 1e-9)
        uv = np.stack([U + 0.5, 1 - V], -1).reshape(-1, 2); i = (np.arange(nv - 1)[:, None] * nu + np.arange(nu - 1)).ravel(); t = np.concatenate([np.stack([i, i + 1, i + nu], -1), np.stack([i + 1, i + nu + 1, i + nu], -1)]); m = nu * nv; T = (t[None] + (np.arange(k) * m)[:, None, None]).reshape(-1, 3); vr = np.random.default_rng(k).integers(0, len(tex), k)
        s.tris(P.reshape(-1, 3), Q.reshape(-1, 3), np.tile(uv, (k, 1)), np.repeat(cols, m, 0), T, np.repeat(vr, len(t)), tex, back)
    def open(s, radii=(8, 22, 60), k=1.0):
        """1 where the sky is open, small where leaves lie deep between others."""
        m = (s.z > -1e8).astype(np.float32); zz = np.where(m > 0, s.z, 0); o = np.zeros_like(m)
        for r in radii: b = cv2.GaussianBlur(m, (0, 0), r); o += np.clip((cv2.GaussianBlur(zz * m, (0, 0), r) / np.maximum(b, 1e-3) - zz) / r, 0, 2.0) * b
        return np.exp(-o * k * 1.35).astype(np.float32)
_lf = {}
def LEAF(shape, s=192):
    """Cut-outs of single leaves with midrib, veins, darker rim and blemishes: (4 variants, s, s, rgba), tip at v = 0, stalk at v = 1."""
    if shape in _lf: return _lf[shape]
    r = rng(len(shape) * 7 + sum(map(ord, shape))); q = 4; m = s * q; Y, X = np.meshgrid(1 - (np.arange(m) + .5) / m, (np.arange(m) + .5) / m - .5, indexing='ij'); out = []
    for i in range(4):
        wob = zs(fbm(m, 2.2, 1, 9, 500 + i * 7 + len(shape))) * 0.012; x, t = X + wob, Y
        if shape == 'maple':
            j = lambda: 1 + (r.random() - .5) * .16
            half = [(0, .13), (.05, .10), (.17, .12), (.33, .05), (.35, .13), (.49, .16), (.38, .22), (.36, .27), (.25, .30), (.30, .35), (.45, .36), (.47, .43), (.60, .50), (.49, .54), (.51, .66), (.41, .61), (.35, .66), (.27, .55), (.17, .52), (.155, .62), (.27, .70), (.18, .74), (.19, .85), (.095, .83), (0, 1.0)]
            pr = [(a * j(), b * j() if b < .99 else 1.0) for a, b in half]; pl = [(-a * j(), b) for a, b in pr[::-1]]; pts = np.array([((a * .92 + .5) * m, (1 - b * .97) * m) for a, b in pr + pl], np.int32); a = np.zeros((m, m), np.uint8); cv2.fillPoly(a, [pts], 1); a = a.astype(np.float32); a[(np.abs(X) < .012) & (Y < .16)] = 1; ve = np.zeros((m, m), np.float32)
            for bx, by in ((0, 1.0), (.55, .52), (-.55, .52), (.45, .16), (-.45, .16)): dx, dy = bx * .92, by - .13; l = math.hypot(dx, dy); al = (X * dx + (Y - .13) * dy) / l; of = np.abs(X * dy - (Y - .13) * dx) / l; ve = np.maximum(ve, np.exp(-(of / (.010 + .010 * (1 - al / l))) ** 2) * (al > 0) * (al < l))
        else:
            if shape == 'oak': q = np.abs(np.sin(np.pi * (t * 4.6 + .25 + .1 * r.random() + np.abs(X) * -.55))); w = (.10 + .27 * np.sin(np.pi * np.clip(t, 0, 1) ** 1.25)) * (1 - .50 * (1 - q) ** 1.6) * np.clip((1 - t) * 7, 0, 1) ** .5 * np.clip(t * 5, 0, 1); vf = 5
            elif shape == 'ovate': w = .40 * np.sin(np.pi * np.clip(t * .94 + .05, 0, 1) ** .72) ** .85 * (1 + .045 * np.sin(t * 95)); vf = 7
            elif shape == 'birch': w = np.where(t < .30, .37 * np.clip(t / .30, 0, 1) ** .6, .37 * np.clip(1 - (t - .30) / .70, 0, 1) ** .95) * (1 + .09 * np.sin(t * 80)); vf = 7
            elif shape == 'lance': w = .105 * np.sin(np.pi * np.clip(t, 0, 1) ** .9) ** .7; vf = 0
            elif shape == 'round': w = .43 * np.sin(np.pi * np.clip(t * .97 + .02, 0, 1) ** .85) ** .6; vf = 5
            else: raise ValueError(shape)
            bow = (r.random() - .5) * .10 * np.sin(np.pi * t); a = ((np.abs(x - bow) < w) & (t > .05)).astype(np.float32); a[(np.abs(X - bow * .3) < .012) & (t < .10)] = 1; ve = np.exp(-((X - bow) / .013) ** 2); ve = np.maximum(ve, .7 * np.exp(-((np.mod((t - np.abs(X - bow) * .95) * vf, 1) - .5) / .06) ** 2)) if vf else ve
        ins = cv2.distanceTransform((np.pad(a, 1) > .5).astype(np.uint8), cv2.DIST_L2, 5)[1:-1, 1:-1] / m; rim = np.exp(-ins / .018); bl = sstep(.9, 1.9, zs(fbm(m, 2.4, 3, 30, 900 + i + len(shape)))); tone = 1 + .16 * ve - .14 * rim - .10 * bl + .05 * zs(fbm(m, 1.6, 6, 60, 70 + i)); c = np.stack([tone, tone * (1 - .10 * bl - .06 * rim), tone * (1 - .22 * bl - .10 * rim)], -1)
        out.append(cv2.resize(np.dstack([c, a]).astype(np.float32), (s, s), interpolation=cv2.INTER_AREA))
    _lf[shape] = np.stack(out).astype(np.float32); return _lf[shape]

def finish(name, cd, ao=0.75, k=1.0, radii=(8, 22, 60), bright=None, gain=1.0, flat=0.0):
    """Reduce to the final size, bleed colours outwards, write colour + alpha and normal + openness."""
    m = (cd.z > -1e8).astype(np.float32); op = cd.open(radii, k); lin = s2l(clip01(cd.c)) * (1 - ao * (1 - op))[..., None] * gain; down = lambda a, s: cv2.resize(a, (s, s), interpolation=cv2.INTER_AREA)
    al = down(m, N); col = down(lin * m[..., None], N) / np.maximum(al[..., None], 1e-4); w1 = m * (0.25 + 0.75 * np.clip(op, 0, 1)); a2 = down(m, NN); nr = cd.nr * (1 - flat) + np.array([0, 0, flat], np.float32); nr = down(nr * m[..., None], NN) / np.maximum(a2[..., None], 1e-4); op2 = down(op * m, NN) / np.maximum(a2, 1e-4)
    def bleed(c, a, s):
        good = (a > 0.5).astype(np.float32); out = np.zeros_like(c); acc = np.zeros((s, s), np.float32)
        for q in (0.7, 1.6, 4, 10, 30, 90): g = cv2.GaussianBlur(good, (0, 0), q); f = cv2.GaussianBlur(c * good[..., None], (0, 0), q) / np.maximum(g[..., None], 1e-6); t = (1 - acc) * np.clip(g * 40, 0, 1); out += f * t[..., None]; acc += t
        return np.where(good[..., None] > 0, c, out / np.maximum(acc[..., None], 1e-3))
    col = bleed(col, al, N); nr = bleed(np.dstack([nr, op2]).astype(np.float32), a2, NN); al = np.clip((al - 0.5) * 1.25 + 0.5, 0, 1); al[al < 0.03] = 0; e = np.minimum(np.arange(N), N - 1 - np.arange(N)); al *= np.clip((np.minimum(e[None, :], e[:, None]) - 1) / 2, 0, 1) if name not in STANDS else np.clip((np.minimum(e[None, :], np.arange(N)[:, None]) - 1) / 2, 0, 1); rgb = l2s(col)
    if bright: rgb = clip01(rgb * bright / 255 / lum(rgb)[al > 0.5].mean())
    os.makedirs(OUT, exist_ok=True); Image.fromarray(to8(np.dstack([rgb, al])), 'RGBA').save(OUT + name + '.png'); q = nr[..., :3] / np.maximum(np.linalg.norm(nr[..., :3], axis=-1, keepdims=True), 0.35); Image.fromarray(to8(np.dstack([q[..., 0] * .5 + .5, q[..., 1] * .5 + .5, nr[..., 3]]))).save(OUT + name + '_n.png'); print(name, 'coverage %.2f' % (al > 0.5).mean(), 'mean', (rgb[al > 0.5].mean(0) * 255).astype(int), flush=True)
STANDS = {'bush_dry', 'grass_tuft_green', 'grass_tuft_dry', 'reeds', 'wheat', 'weeds', 'flowers', 'maize', 'palm_frond', 'frond_dry', 'spruce', 'spruce_snow', 'bare_branch', 'bare_branch_snow', 'twig_fine', 'spruce_tree', 'spruce_tree_snow', 'stalks', 'frost_tuft', 'sedge', 'grass_tall', 'thistle', 'nettle', 'maize_b', 'maize_green', 'maize_green_b', 'sunflower'}

# --- broadleaf sprays ---------------------------------------------------------------------------------------------------------------------
def spread(r, k, R, tries=16, lob=0.10):
    """k points evenly spread over a disc with an uneven border."""
    p1, p2 = r.random(2) * 6.283; P = []
    for i in range(k):
        a, q = r.random(tries) * 6.283, np.sqrt(r.random(tries)) * R; q = q * (1 + lob * np.sin(2 * a + p1) + lob * np.sin(3 * a + p2)); c = np.stack([np.cos(a) * q, np.sin(a) * q], -1)
        P.append(c[0] if not P else c[np.argmax(np.min(np.linalg.norm(c[:, None] - np.array(P)[None], axis=-1), 1))])
    return np.array(P)
def spray(seed, shape, cols, leaf=0.060, wide=1.0, arms=9, gap=0.021, R=0.45, sub=3, fork=(26, 58), sag=0.16, roof=0.62, twig=(92, 74, 58), fold=0.22, curl=0.35, spreadc=0.16, lift=0.10, fill=0.14, wild=0.30, mid=5):
    """Branch end seen face-on: twigs leave the middle in all directions and fork, leaves stand along them like shingles on a roof. The outline is ragged at every scale, gaps run far inwards."""
    r = rng(seed); cd = Card(); S, C_, LP, LD, LN, LL, LT = [], [], [], [], [], [], []; a0 = r.random() * 6.283
    def line(p, an, L, z, wd, dep, tone):
        k = max(3, int(L / .035)); pts = [np.array([p[0], p[1], z])]; tn = np.tan(sag) * (.5 + r.random())
        for i in range(k): an += r.normal() * .10; q = (i + 1) / k; pts.append(pts[-1] + np.array([np.cos(an), np.sin(an), -tn * q * 1.6]) * L / k)
        P = np.array(pts)
        for i in range(k): S.append([*P[i], wd * (1 - .6 * i / k), *P[i + 1], wd * (1 - .6 * (i + 1) / k)]); C_.append(C(*twig) * (.8 + .4 * r.random()))
        m = max(3, int(L / gap)); t = (np.arange(m) + .3 + .6 * r.random(m)) / m; t0 = fill if dep == 0 else .06; t = t0 + (1.03 - t0) * t; i = np.minimum((t * k).astype(int), k - 1); f = (t * k - i)[:, None]; base = P[i] * (1 - f) + P[i + 1] * f; d = unit(P[i + 1] - P[i]); up = np.array([0, 0, 1.0]); sd = unit(np.cross(d, up)); sg = np.where(np.arange(m) % 2 == 0, 1., -1.) * np.where(r.random(m) < .12, -1, 1); an2 = np.radians(18 + 62 * r.random(m) ** .8) * (1 - .55 * np.clip(t - .75, 0, .25) * 4); dl = d * np.cos(an2)[:, None] + sd * (np.sin(an2) * sg)[:, None]
        ro = roof * sg * (.5 + .9 * r.random(m)); nn = up + sd * ro[:, None] + d * (.30 * r.random(m) + .05)[:, None] + r.normal(size=(m, 3)) * wild; dl = dl + np.array([0, 0, -1.0]) * (.10 + .35 * r.random(m))[:, None]; LP.append(base + np.array([0, 0, 1.0]) * (.012 * r.random(m))[:, None]); LD.append(dl); LN.append(nn); LL.append(leaf * (.66 + .56 * r.random(m)) * (1.08 - .30 * t)); LT.append(np.full(m, tone) + r.normal(size=m) * .05)
        if dep < 2:
            for j in range(sub if dep == 0 else max(1, sub - 2)):
                u = .24 + .62 * (j + r.random() * .8) / max(1, sub if dep == 0 else sub - 2); i = min(int(u * k), k - 1); g = 1 if (j + dep) % 2 else -1; ang = math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]) + g * np.radians(fork[0] + (fork[1] - fork[0]) * r.random()); line(P[i], ang, L * (1.02 - u) * (.62 + .35 * r.random()) + .03, P[i][2] + (r.random() - .35) * .035, wd * .62, dep + 1, tone + r.normal() * .10)
    for i in range(arms): an = a0 + (i + (r.random() - .5) * .75) / arms * 6.283; q = .02 + .05 * r.random(); L = R * (.62 + .38 * r.random()) - q; line((.5 + np.cos(an) * q, .5 + np.sin(an) * q), an, L, lift * (.35 + .9 * r.random()), .0050, 0, .15 + .7 * r.random())
    fill = 0.0
    for i in range(mid): an = a0 + 1.1 + (i + (r.random() - .5) * .8) / mid * 6.283; line((.5 - np.cos(an) * .05, .5 - np.sin(an) * .05), an, R * (.34 + .26 * r.random()), lift * (1.0 + .8 * r.random()), .0040, 1, .2 + .7 * r.random())
    if twig: cd.tubes(S, C_)
    p, d, nn, L, t = np.concatenate(LP), np.concatenate(LD), np.concatenate(LN), np.concatenate(LL), np.concatenate(LT); k = len(p); col = pick(cols, np.clip(t, 0, 1), r, k, spreadc) * np.exp(r.normal(size=(k, 1)) * .09); cd.leaves(p, d, unit(nn), L, wide * (.86 + .28 * r.random(k)), col, shape, fold * (.4 + r.random(k)), curl * (.2 + 1.3 * r.random(k)), r.normal(size=k) * .3); return cd
def scatterleaves(seed, shape, cols, leaf=.085, k=90, R=.45):
    """Single leaves lying about."""
    r = rng(seed); cd = Card(); P = spread(r, k, R, 5, .16); an = r.random(k) * 6.283; d = np.stack([np.cos(an), np.sin(an), r.normal(size=k) * .10], -1); nn = np.stack([r.normal(size=k) * .25, r.normal(size=k) * .25, np.ones(k)], -1); cd.leaves(np.concatenate([P + .5, r.random((k, 1)) * .03], -1), d, unit(nn), leaf * (.7 + .5 * r.random(k)), 1.05, pick(cols, r.random(k), r, k), shape, .15 + .2 * r.random(k), .1 + .5 * r.random(k), r.normal(size=k) * .3); return cd
MAPLE_O = [(178, 98, 34), (206, 126, 42), (222, 150, 54), (232, 174, 78)]; MAPLE_R = [(142, 56, 34), (174, 78, 40), (198, 104, 46), (214, 136, 60)]
@cell
def maple_orange(): finish('maple_orange', spray(1, 'maple', MAPLE_O, .068, 1.08))
@cell
def maple_red(): finish('maple_red', spray(2, 'maple', MAPLE_R, .068, 1.08))
OAK_G = [(168, 112, 32), (196, 140, 40), (214, 164, 58), (178, 128, 44)]; OAK_B = [(128, 72, 34), (156, 92, 40), (176, 112, 52), (146, 98, 48)]
GREEN = [(74, 98, 56), (90, 118, 66), (108, 138, 80), (124, 150, 92)]; OLIVE = [(104, 110, 58), (128, 130, 68), (152, 148, 80), (120, 124, 64)]
@cell
def oak_gold(): finish('oak_gold', spray(3, 'oak', OAK_G, .072, 1.12, 9))
@cell
def oak_brown(): finish('oak_brown', spray(4, 'oak', OAK_B, .072, 1.12, 9))
@cell
def leaf_green(): finish('leaf_green', spray(5, 'ovate', GREEN, .058, 1.0))
@cell
def leaf_olive(): finish('leaf_olive', spray(6, 'ovate', OLIVE, .058, 1.0))
@cell
def leaf_small(): finish('leaf_small', spray(7, 'birch', GREEN, .044, 1.05, 10, .024))
@cell
def bush_green(): finish('bush_green', spray(8, 'round', [(70, 88, 52), (86, 106, 60), (102, 122, 72), (118, 134, 84)], .054, .95, 10, .020))
@cell
def bush_autumn(): finish('bush_autumn', spray(9, 'round', [(140, 78, 40), (170, 102, 48), (190, 128, 60), (150, 112, 60)], .054, .95, 10, .020))
@cell
def olive_branch(): finish('olive_branch', spray(10, 'lance', [(80, 92, 62), (98, 112, 76), (120, 132, 96), (144, 152, 120)], .074, 1.15, 11, .013, twig=(120, 104, 84), curl=.15))

# --- birch: strands that hang from the upper edge ----------------------------------------------------------------------------------------------
def plume(seed, cols=None, leaf=.034, gap=.0085, n_=34, bare=.22, twig=(134, 124, 122), side=.30, L=.84):
    """Drooping branch end of a birch: a thin bough hangs from the upper edge, twigs arch out of it on both sides and fall like a mane; ragged below. Without cols only the twigs."""
    r = rng(seed); cd = Card(); S, C_, LP, LD, LN, LL, LT = [], [], [], [], [], [], []; ax = curve([.5, .985, 0], [r.normal() * .30, -1, .15], L, 24, r, .10, (0, -.5, -.2)); ax[:, 0] += (.5 - ax[:, 0]) * np.linspace(0, .65, 25)
    def rod(q, r0): k = len(q) - 1; t = np.linspace(0, 1, k + 1); rr = r0 * (1 - .75 * t); [(S.append([*q[i], rr[i], *q[i + 1], rr[i + 1]]), C_.append(C(*twig) * (.75 + .4 * r.random()))) for i in range(k)]
    def dress(q, t0, tone):
        ln = np.linalg.norm(np.diff(q, axis=0), axis=1).sum(); m = max(2, int(ln / gap)); u = np.clip(t0 + (1 - t0) * (np.arange(m) + r.random(m)) / m, 0, .999); k = len(q) - 1; i = (u * k).astype(int); f = (u * k - i)[:, None]; p = q[i] * (1 - f) + q[i + 1] * f; d = unit(q[i + 1] - q[i]); sg = np.where(r.random(m) < .5, -1., 1.); sd = np.stack([-d[:, 1], d[:, 0], np.zeros(m)], -1) * sg[:, None]; dl = d * (.55 + .5 * r.random(m))[:, None] + sd * (.25 + .75 * r.random(m))[:, None] + r.normal(size=(m, 3)) * .18 + np.array([0, -.35, 0]); nn = np.array([0, .25, 1.0]) + sd * (.55 * r.random(m))[:, None] + r.normal(size=(m, 3)) * .30; LP.append(p + np.array([0, 0, 1.0]) * (.010 * r.random(m))[:, None]); LD.append(dl); LN.append(nn); LL.append(leaf * (.65 + .6 * r.random(m)) * (1.08 - .28 * u)); LT.append(tone + r.normal(size=m) * .06)
    rod(ax, .0050)
    if cols: dress(ax, .10, .5)
    for i in range(n_):
        t = .02 + .88 * ((i + r.random() * .9) / n_) ** 1.05; j = min(23, int(t * 24)); g = 1 if i % 2 else -1; an = np.radians(34 + 40 * r.random()) * g; ln = (.10 + side * np.sin(np.pi * np.clip(.20 + t * .72, 0, 1)) ** .8) * (.62 + .62 * r.random()) * (1.25 if not cols else 1); d = np.array([np.sin(an), -np.cos(an), (r.random() - .5) * .9]); q = curve(ax[j], d, ln, 12, r, .10, (-g * .35, -1.6, -.15)); rod(q, .0026); tone = .12 + .76 * r.random()
        if cols and r.random() > bare: dress(q, .10 * r.random(), tone)
        for h in range(2 if cols else 4):
            m = 2 + int(r.random() * 7); a2 = np.radians(24 + 26 * r.random()) * (1 if h % 2 else -1); e = unit(q[m + 1] - q[m]); f = np.array([e[0] * np.cos(a2) + e[1] * np.sin(a2), -e[0] * np.sin(a2) + e[1] * np.cos(a2), e[2] + (r.random() - .5) * .4]); v = curve(q[m], f, ln * (.30 + .35 * r.random()), 8, r, .10, (0, -1.4, -.1)); rod(v, .0019)
            if cols and r.random() > bare: dress(v, .05, tone)
    cd.tubes(S, C_)
    if cols: p, d, nn, l, t = np.concatenate(LP), np.concatenate(LD), np.concatenate(LN), np.concatenate(LL), np.concatenate(LT); k = len(p); cd.leaves(p, d, unit(nn), l, .95 + .25 * r.random(k), pick(cols, np.clip(t, 0, 1), r, k, .14) * np.exp(r.normal(size=(k, 1)) * .09), 'birch', .20 * r.random(k), .2 + .5 * r.random(k), r.normal(size=k) * .3)
    return cd
@cell
def birch_yellow(): finish('birch_yellow', plume(20, [(176, 126, 44), (202, 156, 58), (220, 182, 84), (168, 134, 62)]), ao=.6)
@cell
def birch_green(): finish('birch_green', plume(21, [(92, 112, 56), (112, 132, 66), (134, 150, 80), (150, 158, 90)], bare=.05), ao=.6)
@cell
def birch_bare():
    """Leafless birch twigs: a few arched boughs with long strands hanging from them like an open curtain, rime on one side."""
    r = rng(24); cd = Card(); S, C_ = [], []
    def rod(q, r0, r1): k = len(q) - 1; c = C(118, 106, 108) * (.8 + .4 * r.random()); [(S.append([*q[i], r0 + (r1 - r0) * i / k, *q[i + 1], r0 + (r1 - r0) * (i + 1) / k]), C_.append(c), S.append([*(q[i] + [-.0012, .0012, .002]), (r0 + (r1 - r0) * i / k) * .72, *(q[i + 1] + [-.0012, .0012, .002]), (r0 + (r1 - r0) * (i + 1) / k) * .72]), C_.append(C(214, 214, 220) * (.9 + .1 * r.random()))) for i in range(k)]
    for x, l in ((-.42, .40), (-.18, .46), (.06, .50), (.24, .44), (.46, .38)):
        ax = curve([.5, .985, r.random() * .1], [x * 1.7, -.55, r.normal() * .2], l * (.9 + .2 * r.random()), 14, r, .10, (0, -.75, 0)); rod(ax, .0056, .0030)
        for j in range(2, 15, 2):
            q = ax[j]; ln = min(q[1] - .02, (.30 + .34 * r.random()) * (1.0 if j < 13 else .7)); v = curve(q, [np.sign(x) * .25 + r.normal() * .35, -.8, r.normal() * .3], ln, 14, r, .08, (0, -1.3, 0)); rod(v, .0030, .0020)
            for h in range(r.integers(1, 4)): m = r.integers(3, 11); e = unit(v[m + 1] - v[m]); a = np.radians(22 + 26 * r.random()) * (1 if h % 2 else -1); w = curve(v[m], [e[0] * np.cos(a) + e[1] * np.sin(a), -e[0] * np.sin(a) + e[1] * np.cos(a), r.normal() * .2], min(ln * (.25 + .3 * r.random()), max(.03, v[m][1] - .02)), 8, r, .08, (0, -1.1, 0)); rod(w, .0024, .0018)
    cd.tubes(np.array(S), C_); finish('birch_bare', cd, ao=.4)

# --- needles ------------------------------------------------------------------------------------------------------------------------------------
def curve(p, d, L, k, r, wob=.05, pull=(0, 0, 0), g=0.0):
    """Bent line of k steps from p along d; pull = drift of the direction per unit length."""
    p = np.array(p, float); d = unit(np.array(d, float)); o = [p.copy()]
    for i in range(k): d = unit(d + r.normal(size=3) * wob * np.array([1, 1, .6]) + np.array(pull) / k); p = p + d * L / k; o.append(p.copy())
    return np.array(o)
def brush(S, C_, Q, r, ax, ln, w, cols, gap=.0022, ang=(28, 62), up=.55, t0=0.0):
    """Needles around a twig; their light direction follows the round of the whole twig, not of the single needle."""
    seg = np.linalg.norm(np.diff(ax, axis=0), axis=1); cu = np.concatenate([[0], np.cumsum(seg)]); k = max(4, int(cu[-1] / gap * 2)); s = (t0 + (1 - t0) * r.random(k)) * cu[-1]; i = np.clip(np.searchsorted(cu, s) - 1, 0, len(seg) - 1); f = ((s - cu[i]) / np.maximum(seg[i], 1e-6))[:, None]; p = ax[i] * (1 - f) + ax[i + 1] * f; d = unit(ax[i + 1] - ax[i]); a = np.stack([-d[:, 1], d[:, 0], np.zeros(k)], -1); a = unit(a); b = np.cross(a, d); b *= np.sign(b[:, 2:] + 1e-9); ph = r.random(k) * np.pi * 1.16 - .08 * np.pi; o = a * np.cos(ph)[:, None] + b * np.sin(ph)[:, None]; th = np.radians(ang[0] + (ang[1] - ang[0]) * r.random(k))[:, None]; v = d * np.cos(th) + o * np.sin(th); L = (ln * (.7 + .5 * r.random(k)) * (1 - .25 * s / cu[-1]))[:, None]; e = p + v * L; c = pick(cols, .30 + .45 * np.sin(ph).clip(0, 1) + .2 * s / cu[-1], r, k, .14) * np.exp(r.normal(size=(k, 1)) * .10)
    S.append(np.concatenate([p, np.full((k, 1), w), e, np.full((k, 1), w * .35)], 1)); C_.append(c); Q.append(unit(o * .9 + np.array([0, 0, up]) + d * .15))
NEEDLE = [(34, 48, 32), (50, 68, 42), (72, 92, 54), (102, 122, 70)]
def bough(seed, cols=NEEDLE, twigs=11, L=.90, wide=.46, nl=.030, w=.0020):
    """Spruce bough: a fishbone of brush-like twigs swept towards the tip, shorter and shorter, dark gaps between them; grows from the lower edge."""
    r = rng(seed); cd = Card(); S, C_, Q, wood, wc = [], [], [], [], []; ax = curve([.5, .012, 0], [r.normal() * .04, 1, 0], L, 22, r, .035); brush(S, C_, Q, r, ax, nl, w, cols, gap=.0019, t0=.05); arms = [ax]
    for i in range(twigs * 2):
        t = np.clip(.04 + .84 * (i * .5 + .5 + r.normal() * .16) / twigs, .03, .92); j = min(20, int(t * 22)); g = 1 if i % 2 else -1; b, d = ax[j], unit(ax[j + 1] - ax[j]); ln = wide * (1 - t) ** .78 * (.74 + .40 * r.random()) * (.72 + .28 * min(1, t * 6)) + .025; an = g * np.radians(60 - 16 * t + r.normal() * 6); dd = np.array([d[0] * np.cos(an) + d[1] * np.sin(an), -d[0] * np.sin(an) + d[1] * np.cos(an), .10 + r.normal() * .10]); q = curve(b, dd, ln, 12, r, .06, (0, .55, -.75)); brush(S, C_, Q, r, q, nl * .92, w, cols, gap=.0019); arms.append(q)
        for h in range(int(ln / .085)):
            u = .20 + .66 * (h + r.random() * .7) / (ln / .085); m = min(10, int(u * 12)); e = unit(q[m + 1] - q[m]); a2 = np.radians(40 + r.normal() * 7) * (1 if h % 2 else -1); f = np.array([e[0] * np.cos(a2) + e[1] * np.sin(a2), -e[0] * np.sin(a2) + e[1] * np.cos(a2), e[2] - .05]); v = curve(q[m], f, ln * .30 * (1 - .5 * u) + .022, 6, r, .05, (0, .4, -.4)); brush(S, C_, Q, r, v, nl * .84, w, cols, gap=.0019); arms.append(v)
    for a in arms: k = len(a) - 1; t = np.linspace(0, 1, k + 1); rr = (.0070 if a is ax else .0032) * (1 - .7 * t); [(wood.append([*a[i], rr[i], *a[i + 1], rr[i + 1]]), wc.append(C(92, 72, 54))) for i in range(k)]
    cd.tubes(wood, wc); cd.tubes(np.concatenate(S), np.concatenate(C_), np.concatenate(Q)); return cd, arms, r
@cell
def spruce(): finish('spruce', bough(30)[0], ao=.7, radii=(6, 16, 40))
def whole(seed, snow=False):
    """A whole spruce for the far view; it fills the cell sideways, the renderer squeezes it to its real width."""
    r = rng(seed); cd = Card(); P, D, Q, L, W_, Co = [], [], [], [], [], []; m = 2600; t = np.sort(r.random(m) ** 1.25); wh = 19; t = (np.floor(t * wh) + .12 + .55 * r.random(m)) / wh; y = .045 + .93 * t; half = .475 * (1 - t ** 1.10) * (.86 + .14 * np.sin(t * wh * 6.283 + 1)) + .012; a = (r.random(m) - .5) * np.pi; q = np.sqrt(.18 + .82 * r.random(m)); lob = 1 + .16 * np.sin(np.floor(t * wh) * 2.4 + a * 3)
    x = .5 + np.sin(a) * half * q * lob; z = np.cos(a) * half * q * .6; y2 = y - .055 * q * (1 - t) ** .5 + .01; p = np.stack([x, y2, z], -1); out = np.stack([np.sin(a), np.full(m, -.38), np.cos(a) * .7], -1) + r.normal(size=(m, 3)) * .16; nn = np.stack([np.sin(a) * .7, np.full(m, .62), np.cos(a) * .8], -1) + r.normal(size=(m, 3)) * .22; ln = (.030 + .055 * (1 - t)) * (.7 + .6 * r.random(m)); c = pick(NEEDLE, .30 + .55 * q ** 2 * (.6 + .4 * r.random(m)), r, m, .10)
    if snow: w = (r.random(m) < .62 * q ** 1.5) & (np.cos(a) > -.3); c[w] = (.93, .95, .98) * (1 - .10 * r.random((w.sum(), 1))); ln = np.where(w, ln * 1.05, ln)
    cd.tubes([[.5, .0, -.02, .012, .5, .9, -.02, .003]], [C(84, 66, 50)]); cd.leaves(p, out, nn, ln, np.where(c[:, 0] > .8, 3.6, 2.3) * (.7 + .5 * r.random(m)), c, 'lance', .2, .5 + .4 * r.random(m), 0); return cd
@cell
def spruce_tree(): finish('spruce_tree', whole(36), ao=.75, radii=(10, 26, 60))
@cell
def spruce_tree_snow(): finish('spruce_tree_snow', whole(37, True), ao=.55, radii=(10, 26, 60))
def pillows(cd, r, arms, size=(.016, .034), cover=.6, start=.15, seed=0, col=(247, 249, 252), shade=(216, 224, 238), thick=.9):
    """Cushions of snow lying along twigs: one smooth lumpy surface with a clear border, needles stay visible between them."""
    m = np.zeros((n, n), np.float32); top = np.zeros((n, n), np.float32)
    for a in arms:
        k = len(a) - 1; ln = np.linalg.norm(np.diff(a, axis=0), axis=1).sum(); t = start + (1 - start) * r.random() * .3
        while t < 1.0:
            run = (.05 + .09 * r.random()) / max(ln, .02); on = r.random() < cover; R0 = size[0] + (size[1] - size[0]) * r.random() ** 1.3
            for s in np.arange(t, min(1.0, t + run), .012 / max(ln, .02)):
                if on: j = min(k - 1, int(s * k)); p = a[j] + (a[j + 1] - a[j]) * (s * k - j); u = (s - t) / run; R = R0 * (.62 + .5 * np.sin(np.pi * np.clip(u, 0, 1))) * (.85 + .3 * r.random()); cv2.circle(m, (int((p[0] + r.normal() * .003) * n), int((1 - p[1] - .004 + r.normal() * .003) * n)), max(2, int(R * n)), 1.0, -1)
            t += run * (.75 + .5 * r.random())
    h = cv2.GaussianBlur(m, (0, 0), 15) + .10 * cv2.GaussianBlur(zs(fbm(n, 1.6, 12, 90, 300 + seed)), (0, 0), 3); d = cv2.GaussianBlur(cv2.distanceTransform((h > .5).astype(np.uint8), cv2.DIST_L2, 5), (0, 0), 2.5); H = np.sqrt(np.clip(d / (size[1] * n * 1.1), 0, 1)) * size[1] * n * thick + 4 * cv2.GaussianBlur(zs(fbm(n, 2.4, 4, 24, 310 + seed)), (0, 0), 10) * np.clip(d / 30, 0, 1); H = cv2.GaussianBlur(H.astype(np.float32), (0, 0), 7); gx = (np.roll(H, -2, 1) - np.roll(H, 2, 1)) / 4; gy = (np.roll(H, -2, 0) - np.roll(H, 2, 0)) / 4; q = h > .5; nr = unit(np.stack([-gx, gy, np.ones_like(H)], -1)); c = C(*shade) + (C(*col) - C(*shade)) * np.clip(H / (size[1] * n * .7), 0, 1)[..., None]; cd.c[q] = c[q]; cd.nr[q] = nr[q]; cd.z[q] = cv2.GaussianBlur(np.maximum(cd.z, 0).astype(np.float32), (0, 0), 26)[q] + H[q] + 60
@cell
def spruce_snow(): cd, arms, r = bough(31); pillows(cd, r, arms, (.014, .030), .40, .20); finish('spruce_snow', cd, ao=.6, radii=(8, 24, 60))
@cell
def pine():
    """End of a pine branch: shoots like candles that bend upwards, each a bottle brush of long needles. No middle point, so that a crown of these cards is a cushion and not a bunch of stars."""
    r = rng(32); cd = Card(); S, C_, Q, W, wc = [], [], [], [], []; cols = [(44, 56, 32), (62, 78, 42), (88, 102, 54), (122, 130, 72)]
    def arm(p, an, L, z, dep):
        ax = curve([p[0], p[1], z], [np.cos(an), np.sin(an), .10], L, 12, r, .10, (0, .5, -.3)); W.extend([*ax[i], .0062 / (1 + dep * .6) - .0003 * i, *ax[i + 1], .0058 / (1 + dep * .6) - .0003 * i] for i in range(12)); wc.extend(C(112, 88, 66) * (.8 + .4 * r.random()) for i in range(12)); brush(S, C_, Q, r, ax, .064, .0024, cols, gap=.0021, ang=(20, 52), up=.6, t0=.42 if dep == 0 else .10)
        if dep < 2:
            for h in range(5 if dep == 0 else 2): m = 3 + int((h + r.random()) * (8 / (5 if dep == 0 else 2))); m = min(m, 10); an2 = math.atan2(ax[m + 1][1] - ax[m][1], ax[m + 1][0] - ax[m][0]) + (1 if h % 2 else -1) * np.radians(32 + 26 * r.random()); arm(ax[m], an2, L * ((.36 if dep == 0 else .5) + .18 * r.random()), ax[m][2] + .03 * r.random(), dep + 1)
    for i, d in enumerate((92, 58, 128, 26, 156, 75, 108)): arm((.5 + .03 * (r.random() - .5), .09), np.radians(d + 10 * (r.random() - .5)), (.60, .54, .54, .42, .42, .40, .44)[i] * (.9 + .2 * r.random()), .03 + .10 * r.random() * (i > 4), 0)
    cd.tubes(W, wc); cd.tubes(np.concatenate(S), np.concatenate(C_), np.concatenate(Q)); finish('pine', cd, ao=.8, radii=(6, 18, 50))

# --- leafless twigs, growing from the lower edge -------------------------------------------------------------------------------------------------
def twigs(seed, thick=.010, depth=4, col=(104, 88, 76), n0=2, L0=.40, taper=.60, spreada=(24, 52), thin=.0022, lumps=0.0, every=.085, up=.15):
    """Branching fan. lumps > 0: every twig is wrapped in uneven frost (nearly white; the bark is added by the shader on the under side)."""
    r = rng(seed); cd = Card(); S, C_ = [], []
    def grow(p, d, L, w, dep):
        k = max(4, int(L / .028)); ax = curve(p, d, L, k, r, .085, (0, up, 0)); c = C(*col) * (.82 + .36 * r.random())
        for i in range(k):
            t0, t1 = i / k, (i + 1) / k; r0, r1 = (max(thin, w * (1 - (1 - taper) * t)) for t in (t0, t1))
            if lumps: r0, r1 = r0 * (1 + lumps * (r.random() - .35)), r1 * (1 + lumps * (r.random() - .35))
            S.append([*ax[i], r0, *ax[i + 1], r1]); C_.append(c * (.93 + .14 * r.random()))
        if dep <= 0: return
        m = max(1, int(round(L / every * (.8 + .4 * r.random())))); sd = 1 if r.random() < .5 else -1
        for i in range(m): t = .22 + .74 * (i + r.random() * .7) / m; j = min(k - 1, int(t * k)); e = unit(ax[j + 1] - ax[j]); a = np.radians(spreada[0] + (spreada[1] - spreada[0]) * r.random()) * sd; sd = -sd; q = np.array([e[0] * np.cos(a) + e[1] * np.sin(a), -e[0] * np.sin(a) + e[1] * np.cos(a), e[2] + r.normal() * .30]); grow(ax[j], q, L * (.36 + .26 * r.random()) * (1.12 - .5 * t), max(thin, w * .62), dep - 1)
        if dep > 1: grow(ax[-1], ax[-1] - ax[-2], L * .55, max(thin, w * taper), dep - 1)
    for i in range(n0): a = np.radians((i - (n0 - 1) / 2) * 34 + r.normal() * 6); grow([.5 + (i - (n0 - 1) / 2) * .01, .008, 0], [np.sin(a), np.cos(a), r.normal() * .1], L0 * (.9 + .2 * r.random()), thick, depth)
    S = np.array(S); m = 1 / max(1e-6, max(1.0, (np.abs(S[:, [0, 4]] - .5).max() + .015) / .5, (S[:, [1, 5]].max() + .012))); S = (S - [.5, 0, 0, 0, .5, 0, 0, 0]) * np.array([m, m, m, 1, m, m, m, 1]) + [.5, 0, 0, 0, .5, 0, 0, 0]; cd.tubes(S, C_); return cd
@cell
def bare_branch(): finish('bare_branch', twigs(50, .0105, 4, n0=2, thin=.0034, L0=.46, every=.060, spreada=(24, 58)), ao=.35)
def rime(seed, thick, tip, every, depth=3, n0=2, L0=.62, fork=(30, 66), up=.10, wob=.17, bark=(62, 56, 58), ice=(238, 242, 249), lean=(-.50, .86)):
    """Frosted twigs: few, thick, crooked sticks that run out into points. Every stick is dark bark with a crust of rime along one side, so that the tree is white where the light comes from and dark in its core."""
    r = rng(seed); cd = Card(); S, C_ = [], []; le = np.array([*unit(np.array(lean)), 1.5])
    def grow(p, d, L, w, dep, w1):
        k = max(4, int(L / .020)); ax = curve(p, d, L, k, r, wob, (0, up, 0)); c = C(*bark) * (.75 + .5 * r.random()); ci = C(*ice) * (.90 + .12 * r.random()); ph = r.random(3) * 6.283; R = lambda t: w1 + (w - w1) * (1 - t) ** .85; fr = lambda t: np.clip(.86 + .14 * np.sin(t * L * 60 + ph[0]) + .12 * np.sin(t * L * 131 + ph[1]), .50, 1.1)
        for i in range(k):
            t0, t1 = i / k, (i + 1) / k; r0, r1 = R(t0), R(t1); S.append([*ax[i], r0 * .84, *ax[i + 1], r1 * .84]); C_.append(c * (.9 + .2 * r.random())); q0, q1 = fr(t0), fr(t1); S.append([*(ax[i] + le * r0 * .54), r0 * q0 * .70, *(ax[i + 1] + le * r1 * .54), r1 * q1 * .70]); C_.append(ci * (.94 + .10 * r.random()))
        if dep <= 0: return
        m = max(1, int(round(L / every * (.8 + .4 * r.random())))); sd = 1 if r.random() < .5 else -1; turn = lambda e, a: [e[0] * np.cos(a) + e[1] * np.sin(a), -e[0] * np.sin(a) + e[1] * np.cos(a), e[2] + r.normal() * .35]
        for i in range(m): t = .22 + .70 * (i + r.random() * .7) / m; j = min(k - 1, int(t * k)); a = np.radians(fork[0] + (fork[1] - fork[0]) * r.random()) * sd; sd = -sd; grow(ax[j], turn(unit(ax[j + 1] - ax[j]), a), L * (.42 + .30 * r.random()) * (1.12 - .50 * t), R(t) * .74, dep - 1, tip)
        if w1 > tip * 1.2: e = unit(ax[-1] - ax[-2]); [grow(ax[-1], turn(e, np.radians(a)), L * (.40 + .20 * r.random()), w1 * .92, max(0, dep - 1), tip) for a in (-20 - 16 * r.random(), 18 + 18 * r.random())]
    for i in range(n0): a = np.radians((i - (n0 - 1) / 2) * 76 / n0 + r.normal() * 7); grow([.5 + (i - (n0 - 1) / 2) * .012, .008, 0], [np.sin(a), np.cos(a), r.normal() * .1], L0 * (.85 + .3 * r.random()), thick, depth, thick * .52)
    S = np.array(S); m = 1 / max(1e-6, max((np.abs(S[:, [0, 4]] - .5).max() + .03) / .5, (S[:, [1, 5]].max() + .03))); S = (S - [.5, 0, 0, 0, .5, 0, 0, 0]) * np.array([m, m, m, 1, m, m, m, 1]) + [.5, 0, 0, 0, .5, 0, 0, 0]; cd.tubes(S, C_); return cd
@cell
def bare_branch_snow(): finish('bare_branch_snow', rime(63, .0185, .0044, .150, n0=3, up=.17), ao=.6)
@cell
def twig_fine(): finish('twig_fine', rime(56, .0140, .0036, .115, n0=3), ao=.6)
@cell
def stalks():
    """Dry stems of last year with branching heads; some are broken."""
    r = rng(80); cd = Card(); S, C_ = [], []; cols = [(120, 102, 80), (150, 130, 102), (96, 80, 66), (172, 152, 124)]
    for i in range(11):
        x = .5 + .30 * np.clip(r.normal() * .6, -1, 1); H = .50 + .44 * r.random(); c = C(*cols[r.integers(4)]) * (.85 + .3 * r.random()); k = 12; ax = curve([x, .005, r.random() * .1], [(x - .5) * .9 + r.normal() * .10, 1, 0], H, k, r, .05); w = .0078
        if r.random() < .3: q = r.integers(5, 9); a = r.normal() * .4 + (1.4 if r.random() < .5 else -1.4); ax[q:] = ax[q] + np.stack([np.sin(a) * np.arange(k + 1 - q), -np.abs(np.cos(a)) * .4 * np.arange(k + 1 - q), 0 * np.arange(k + 1 - q)], -1) * H / k
        [(S.append([*ax[j], w * (1 - .4 * j / k), *ax[j + 1], w * (1 - .4 * (j + 1) / k)]), C_.append(c)) for j in range(k)]
        for j in range(5, k + 1):
            if j < k and r.random() < .35: e = unit(ax[j] - ax[j - 1]); a = np.radians(24 + 26 * r.random()) * (1 if j % 2 else -1); b = curve(ax[j], [e[0] * np.cos(a) + e[1] * np.sin(a), -e[0] * np.sin(a) + e[1] * np.cos(a), r.normal() * .3], .06 + .10 * r.random(), 4, r, .08); [(S.append([*b[q], .0052, *b[q + 1], .0044]), C_.append(c)) for q in range(4)]; heads = [b[-1]]
            elif j == k: heads = [ax[-1]]
            else: heads = []
            for h in heads: # umbel: a fan of short rays, each with a crumb of seed
                m = r.integers(5, 9); an = np.linspace(-1.0, 1.0, m) + r.normal(size=m) * .1; l = (.026 + .022 * r.random()) * (1 - .15 * an ** 2); [(S.append([*h, .0030, *(h + [np.sin(q) * v, np.cos(q) * v, 0]), .0028]), C_.append(c), S.append([*(h + [np.sin(q) * v, np.cos(q) * v, 0]), .0058, *(h + [np.sin(q) * v * 1.14, np.cos(q) * v * 1.14, 0]), .0050]), C_.append(c * .72)) for q, v in zip(an, l)]
    cd.tubes(np.array(S), C_); finish('stalks', cd, ao=.4, radii=(6, 18, 50))
@cell
def frost_tuft():
    """Stiff grass tuft, white with rime on one side of every blade."""
    r = rng(81); cd = Card(); k = 46; u = np.clip(r.normal(size=k) * .55, -1.15, 1.15); L = .86 * (.45 + .55 * r.random(k)) * (1 - .10 * np.abs(u)); z = r.random(k) * .14; w = .024 * (.7 + .6 * r.random(k)); a = u * .95 + r.normal(size=k) * .10; b = u * .35 + r.normal(size=k) * .22; blades(cd, r, .5 + u * .10, L, w, a, b, [(112, 104, 96), (142, 134, 124), (96, 90, 88)], z, t=r.random(k), base=.6, tip=1.0); q = np.random.default_rng(3).random(k) < .84; blades(cd, r, (.5 + u * .10 - .006)[q], (L * 1.01)[q], (w * .62)[q], a[q], b[q], [(226, 232, 242), (244, 247, 252)], z[q] + .016, t=r.random(q.sum()), base=.78, tip=1.0); finish('frost_tuft', cd, ao=.5, radii=(6, 18, 50))
@cell
def sedge():
    """Poor tuft of dry ground: a few long blades that fall outwards in arcs, short ones at the foot."""
    r = rng(82); cd = Card(); k = 30; u = np.clip(r.normal(size=k) * .62, -1.2, 1.2); L = .92 * (.50 + .50 * r.random(k)) * (1 - .06 * np.abs(u)); blades(cd, r, .5 + u * .07, L, .0125 * (.8 + .5 * r.random(k)), u * .50 + r.normal(size=k) * .10, np.sign(u) * (.25 + .85 * r.random(k)), [(126, 118, 56), (164, 146, 76), (196, 172, 100), (142, 138, 66)], r.random(k) * .14, t=r.random(k), base=.72, tip=1.08, seg=11); k = 44; u = np.clip(r.normal(size=k) * .6, -1.2, 1.2); blades(cd, r, .5 + u * .11, .30 * (.5 + .6 * r.random(k)), .0110 * (.8 + .5 * r.random(k)), u * .75 + r.normal(size=k) * .15, u * .5 + r.normal(size=k) * .3, [(120, 100, 56), (156, 130, 76), (182, 156, 98)], r.random(k) * .16, t=r.random(k), base=.6, tip=1.0); finish('sedge', cd, ao=.5, radii=(6, 18, 50))
@cell
def snow_lump():
    """Heap of snow: round caps melted together, flat below."""
    r = rng(53); cd = Card(); Y, X = np.mgrid[0:n, 0:n].astype(np.float32) / n; Y = 1 - Y; e = np.zeros((n, n), np.float32)
    for b in [(.40, .50, .20), (.60, .53, .19), (.50, .60, .17), (.26, .47, .13), (.76, .46, .13), (.66, .66, .10), (.36, .67, .09), (.50, .40, .16)]: x, y, R = b[0] + r.normal() * .015, b[1] + r.normal() * .015, b[2] * (.92 + .16 * r.random()); h = np.sqrt(np.clip(1 - ((X - x) / R) ** 2 - ((Y - y) / (R * .92)) ** 2, 0, 1)) * R; e += np.exp(h * 34) - 1
    H = np.log1p(e) / 34; H = cv2.GaussianBlur(H, (0, 0), 12) + .0022 * cv2.GaussianBlur(zs(fbm(n, 2.2, 3, 14, 77)), (0, 0), 14) * (H > .02); q = H > .035; G = H * n; gx = (np.roll(G, -3, 1) - np.roll(G, 3, 1)) / 6; gy = (np.roll(G, -3, 0) - np.roll(G, 3, 0)) / 6; nr = unit(np.stack([-gx, gy, np.ones_like(H)], -1)); cd.c[q] = (C(214, 223, 238) + (C(248, 249, 252) - C(214, 223, 238)) * np.clip(H / .16, 0, 1)[..., None])[q]; cd.nr[q] = nr[q]; cd.z[q] = G[q]; finish('snow_lump', cd, ao=.25)

# --- palms: three leaves side by side in one cell ----------------------------------------------------------------------------------------------
def frond(cd, r, cx, cols, rib=(178, 164, 84), L=.86, half=.118, k=74, lw=.0125, ang=(40, 15), droop=.0, ragged=.10, start=.10, gold=.0):
    """Lance-shaped feather leaf: stiff leaflets that point forward, folded into a shallow roof."""
    y0 = .010; p, d, nn, ln, col = [], [], [], [], []
    for s in (-1, 1):
        t = start + (1 - start) * (np.arange(k) + r.random(k) * .5) / k; prof = np.sin(np.pi * np.clip(.13 + .72 * t ** 1.05, 0, 1)) ** .75 * np.clip((1.04 - t) * 5, .35, 1); a = np.radians(ang[0] + (ang[1] - ang[0]) * t + r.normal(size=k) * 2.5); le = half * prof / np.sin(a) * (1 - ragged * r.random(k)); le = np.minimum(le, (1.0 - y0 - .012 - t * L) / np.cos(a) + .02); p.append(np.stack([cx + s * .002 * np.ones(k), y0 + t * L, .012 * np.ones(k)], -1)); d.append(np.stack([s * np.sin(a), np.cos(a), -.32 * np.ones(k)], -1)); nn.append(np.stack([s * .52 + r.normal(size=k) * .10, -.10 + r.normal(size=k) * .08, np.ones(k)], -1)); ln.append(le); g = (np.clip(1 - t / .42, 0, 1) * gold)[:, None]; col.append(pick(cols, np.clip(.08 + .74 * r.random(k) + .22 * t, 0, 1), r, k, .14) * (1 - g) + C(*rib) * g)
    P, D, Q, Ln, Co = map(np.concatenate, (p, d, nn, ln, col)); o = r.permutation(len(P)); cd.leaves(P[o], D[o], Q[o], Ln[o], (lw / np.maximum(Ln[o], .01)) * 4.6, Co[o], 'lance', .10, .10, 0); m = 24; t = np.linspace(0, 1, m + 1); w = lambda q: .0088 * (1 - q) ** 1.25 + .0016; cd.tubes([[cx, y0 + t[i] * L * .985, .014, w(t[i]), cx, y0 + t[i + 1] * L * .985, .014, w(t[i + 1])] for i in range(m)], [C(*rib) * (.95 + .1 * r.random()) for i in range(m)])
@cell
def palm_frond():
    """Four narrow, stiff leaves of a date palm, side by side: golden stalk and rib, dark green leaflets with lighter ones between them."""
    r = rng(60); cd = Card(); G = [(32, 54, 18), (56, 84, 26), (104, 126, 42), (186, 184, 82)]; rib = (224, 176, 70)
    frond(cd, r, 1 / 8, G, rib, half=.056, k=58, lw=.0118, ang=(38, 16), ragged=.14, gold=.75, start=.17); frond(cd, r, 3 / 8, [(40, 64, 20), (68, 94, 30), (120, 136, 48), (198, 190, 90)], rib, half=.052, k=54, lw=.0118, ang=(36, 15), ragged=.22, gold=.80, start=.18); frond(cd, r, 5 / 8, [(48, 72, 22), (80, 104, 32), (134, 146, 52), (206, 194, 92)], rib, half=.058, k=54, lw=.0122, ang=(40, 17), ragged=.26, gold=.85, start=.16); frond(cd, r, 7 / 8, [(98, 98, 32), (144, 134, 46), (184, 164, 66), (214, 188, 94)], rib, half=.052, k=50, lw=.0118, ang=(34, 14), ragged=.36, gold=.7, start=.18); finish('palm_frond', cd, ao=.6, radii=(5, 12, 24))
@cell
def frond_dry():
    r = rng(61); cd = Card(); frond(cd, r, 1 / 6, [(150, 128, 46), (182, 156, 62), (206, 180, 88)], (200, 168, 92), half=.062, ragged=.35, k=50); frond(cd, r, .5, [(132, 96, 52), (164, 124, 70), (188, 150, 92)], (150, 112, 70), half=.056, ragged=.5, k=42, ang=(30, 14)); S, C_ = [], []
    for i in range(16):  # date bunch: strings of beads hanging down from a bent stalk; drawn standing, so the stalk is below
        a = np.radians((i / 15 - .5) * 46 + r.normal() * 4); ax = curve([5 / 6, .30, 0], [np.sin(a), np.cos(a), r.normal() * .2], .52 + .14 * r.random(), 20, r, .03); [(S.append([*ax[j], .0016, *ax[j + 1], .0016]), C_.append(C(206, 170, 90))) for j in range(20)]
        for j in range(4, 21): q = ax[j] + r.normal(size=3) * .006; S.append([*q, .0092, *(q + unit(ax[-1] - ax[0]) * .010), .0085]); C_.append(pick([(176, 92, 26), (206, 126, 40), (226, 158, 62)], np.array([r.random()]), r, 1, .1)[0])
    S.append([5 / 6, .01, 0, .006, 5 / 6, .30, 0, .005]); C_.append(C(200, 170, 84)); cd.tubes(S, C_); finish('frond_dry', cd, ao=.4, radii=(5, 12, 24))

# --- things that stand on the ground, seen from the side ------------------------------------------------------------------------------------------
def blades(cd, r, x, L, w, lean, bend, cols, z=0.0, y0=.004, seg=7, t=None, fold=.5, spreadc=.12, base=.62, tip=1.12, up=.35):
    """Grass-like leaves: foot x, length L, width w, lean and bend in radians; pointed, folded along the middle, darker at the foot."""
    k = len(x); s = np.linspace(0, 1, seg + 1); an = lean[:, None] + bend[:, None] * s[None] ** 1.3; st = (L / seg)[:, None]; px = x[:, None] + np.concatenate([np.zeros((k, 1)), np.cumsum(np.sin(an[:, :-1]) * st, 1)], 1); py = y0 + np.concatenate([np.zeros((k, 1)), np.cumsum(np.cos(an[:, :-1]) * st, 1)], 1); pz = (np.broadcast_to(z, k) + 0)[:, None] + np.abs(bend)[:, None] * s[None] ** 2 * .02; hw = (np.broadcast_to(w, k)[:, None] * .5) * np.clip(np.minimum((s[None] + .35) * 1.6, (1.02 - s[None]) * 2.6), 0, 1); tx, ty = np.sin(an), np.cos(an); P = np.stack([np.stack([px - ty * hw, py + tx * hw, pz], -1), np.stack([px, py, pz + hw * fold], -1), np.stack([px + ty * hw, py - tx * hw, pz], -1)], 2)
    q = np.stack([np.stack([-ty * .75, tx * .75 + up, np.ones_like(tx)], -1), np.stack([0 * tx, 0 * tx + up, np.ones_like(tx)], -1), np.stack([ty * .75, -tx * .75 + up, np.ones_like(tx)], -1)], 2); c = pick(cols, np.full(k, .5) if t is None else t, r, k, .28)[:, None, None, :] * np.exp(r.normal(size=(k, 1, 1, 1)) * .10) * (base + (tip - base) * s ** .8)[None, :, None, None] * np.array([1.0, .90, .97])[None, None, :, None]; c = np.broadcast_to(c, P.shape); m = (seg + 1) * 3; j = np.arange(seg) * 3; T = np.concatenate([np.stack([j + a, j + a + 1, j + a + 3], -1) for a in (0, 1)] + [np.stack([j + a + 1, j + a + 4, j + a + 3], -1) for a in (0, 1)]); T = (T[None] + (np.arange(k) * m)[:, None, None]).reshape(-1, 3); cd.tris(P.reshape(-1, 3), unit(q).reshape(-1, 3), np.zeros((k * m, 2)), c.reshape(-1, 3), T, np.full(len(T), -1), LEAF('lance'), .9); return np.stack([px[:, -1], py[:, -1], pz[:, -1]], -1), an[:, -1]
def tuft(seed, cols, k=210, H=.60, w=.013, wide=.17, fan=.95, seeds=0, seedc=None, hi=.95):
    """Soft grass tuft, thick at the foot, falling outwards."""
    r = rng(seed); cd = Card(); u = np.clip(r.normal(size=k) * .5, -1.1, 1.1); L = H * (.45 + .55 * r.random(k)) * (1 - .22 * np.abs(u)); blades(cd, r, .5 + u * wide, L, w * (.7 + .6 * r.random(k)), u * fan * .55 + r.normal(size=k) * .13, (np.sign(u + r.normal(size=k) * .5) * (.25 + .75 * r.random(k))) * fan * .75, cols, r.random(k) * .16, t=r.random(k))
    if seeds:
        u = np.clip(r.normal(size=seeds) * .5, -1, 1); L = hi * (.70 + .28 * r.random(seeds)); e, a = blades(cd, r, .5 + u * wide * .8, L, np.full(seeds, .0055), u * fan * .34 + r.normal(size=seeds) * .06, u * .30 + r.normal(size=seeds) * .12, seedc, .17 + r.random(seeds) * .04, base=.8, tip=1.05); S, C_, Q = [], [], []
        for p, an in zip(e, a): ax = np.stack([p - np.array([np.sin(an), np.cos(an), 0]) * .085 * (1 - q) for q in np.linspace(0, 1, 5)]); brush(S, C_, Q, r, ax, .016, .0024, seedc, .0030, (14, 40))
        cd.tubes(np.concatenate(S), np.concatenate(C_), np.concatenate(Q))
    return cd
GRASS = [(98, 112, 48), (122, 134, 58), (148, 154, 74), (170, 168, 92)]; STRAW = [(146, 122, 60), (180, 152, 78), (206, 180, 104), (226, 206, 138)]
def sward(seed, cols, k=300, H=.86, w=.0125, lean=.10, fall=.50, seeds=0, seedc=None):
    """A strip of uncut meadow: long blades of very different length that lean mostly to the right, feet at different heights so that the strip has no border; it runs together with its neighbours."""
    r = rng(seed); cd = Card(); g = np.linspace(0, 1, 65); wv = lambda q, a: np.interp(q, g, cv2.GaussianBlur(r.normal(size=(1, 65)).astype(np.float32), (0, 0), a, borderType=cv2.BORDER_REFLECT)[0] * a ** .5)
    x = .48 + .40 * np.sign(r.random(k) - .5) * r.random(k) ** .85; u = (x - .48) / .40; e = np.clip((np.abs(u) - .45) / .55, 0, 1); lock, tone, le = wv(x, 2.6), wv(x, 2.0), wv(x, 3.6); L = H * np.clip(.30 + .62 * r.random(k) ** 1.35 + .10 * lock, .20, 1.0) * (1 - .50 * e ** 1.3); y0 = .004 + .15 * r.random(k) ** 1.6 * (1 - .5 * e); z = .30 - y0 * 1.1 - .16 * L / H + r.random(k) * .05
    an = lean + .30 * u + .10 * le + r.normal(size=k) * .16; bd = fall * (.10 + 1.0 * r.random(k) ** 1.3) * np.where(r.random(k) < .72, 1, -.8) + .12 * u; blades(cd, r, x, L, w * (.55 + .8 * r.random(k)), an, bd, cols, z, y0=y0[:, None], t=np.clip(.36 + .16 * tone + .34 * (r.random(k) - .5) + .30 * L / H, 0, 1), base=.72, tip=1.18, seg=10, fold=.4)
    if seeds:
        x = .12 + .70 * r.random(seeds); L = H * (.80 + .28 * r.random(seeds)) * (1 - .3 * np.clip((np.abs(x - .46) - .2) / .24, 0, 1)); y0 = .02 + .08 * r.random(seeds); e, a = blades(cd, r, x, np.minimum(L, .93 - y0), np.full(seeds, .0040), lean * .7 + r.normal(size=seeds) * .12, .26 + r.normal(size=seeds) * .16, seedc, .30 + r.random(seeds) * .04, y0=y0[:, None], base=.9, tip=1.05); S, C_, Q = [], [], []
        for p, an in zip(e, a): ax = np.stack([p - np.array([np.sin(an), np.cos(an), 0]) * .075 * (1 - q) for q in np.linspace(0, 1, 5)]); brush(S, C_, Q, r, ax, .011, .0020, seedc, .0036, (14, 40))
        cd.tubes(np.concatenate(S), np.concatenate(C_), np.concatenate(Q))
    return cd
@cell
def grass_tuft_green(): finish('grass_tuft_green', sward(70, GRASS, 270, .84, .0145, fall=.62), ao=.42, radii=(6, 18, 50))
@cell
def grass_tuft_dry(): finish('grass_tuft_dry', sward(71, STRAW, 300, .86, .0125, seeds=9, seedc=[(206, 178, 108), (222, 196, 130)]), ao=.42, radii=(6, 18, 50))
@cell
def litter(): finish('litter', scatterleaves(72, 'maple', [(120, 76, 40), (150, 98, 48), (176, 122, 60), (134, 100, 58)]), ao=.3)
@cell
def wheat():
    """Ripe wheat: thin stalks of very different height with nodding ears, the low ones in front, so that the card has no hard upper edge and shows ears all over its upper half."""
    r = rng(73); cd = Card(); m = 170; blades(cd, r, .02 + .96 * r.random(m), .26 + .36 * r.random(m), .009 + .004 * r.random(m), r.normal(size=m) * .20, r.normal(size=m) * .9, [(140, 104, 44), (172, 136, 64), (196, 162, 88)], .02 + r.random(m) * .1, t=r.random(m), base=.45)
    k = 128; x = .02 + .96 * (np.arange(k) + r.random(k)) / k; h = .44 + .42 * r.random(k) ** .75; zz = .32 * (1 - h) + .04 * r.random(k); e, a = blades(cd, r, x, h, np.full(k, .0050), .05 + r.normal(size=k) * .07, .08 + r.normal(size=k) * .20, [(166, 128, 58), (198, 162, 88)], zz, base=.50); S, C_, Q = [], [], []
    for p, an in zip(e, a):
        an = an + .20 + r.normal() * .35; dn = .35 + .6 * r.random(); ln = .112 + .036 * r.random(); ax = np.stack([p + np.array([np.sin(an + q * dn), np.cos(an + q * dn), 0]) * ln * q for q in np.linspace(0, 1, 6)]); brush(S, C_, Q, r, ax, .0175, .0042, [(158, 114, 48), (190, 146, 68), (212, 174, 98)], .0042, (14, 34)); brush(S, C_, Q, r, ax, .058, .0010, [(196, 160, 88), (222, 192, 124)], .0085, (6, 18))
    cd.tubes(np.concatenate(S), np.concatenate(C_), np.concatenate(Q)); finish('wheat', cd, ao=.62, radii=(6, 18, 50))
@cell
def reeds():
    r = rng(75); cd = Card(); k = 130; u = np.clip(r.normal(size=k) * .50, -1.05, 1.05); blades(cd, r, .5 + u * .27, (.62 + .24 * r.random(k)) * (1 - .52 * np.abs(u) ** 1.4), .010 + .008 * r.random(k), u * .26 + r.normal(size=k) * .10, np.sign(u + r.normal(size=k) * .5) * (.2 + .7 * r.random(k)), [(92, 108, 42), (126, 134, 58), (160, 152, 80), (186, 168, 104)], r.random(k) * .2, t=r.random(k), base=.5); m = 24; u = np.clip(r.normal(size=m) * .50, -1, 1); e, a = blades(cd, r, .5 + u * .25, (.70 + .20 * r.random(m)) * (1 - .30 * np.abs(u)), np.full(m, .0065), u * .20 + r.normal(size=m) * .05, u * .12 + r.normal(size=m) * .12, [(160, 142, 82), (186, 166, 104)], .2 + r.random(m) * .04, base=.7); S, C_, Q = [], [], []
    for p, an in zip(e, a): an += .22 + r.normal() * .15; ax = np.stack([p + np.array([np.sin(an + q * .6), np.cos(an + q * .6), 0]) * .095 * q for q in np.linspace(0, 1, 6)]); brush(S, C_, Q, r, ax, .028, .0030, [(112, 84, 62), (146, 116, 88), (176, 148, 118)], .0026, (14, 44))
    cd.tubes(np.concatenate(S), np.concatenate(C_), np.concatenate(Q)); finish('reeds', cd, ao=.6, radii=(6, 18, 50))
@cell
def weeds():
    r = rng(76); cd = Card(); k = 80; blades(cd, r, np.clip(.5 + r.normal(size=k) * .20, .08, .92), .20 + .25 * r.random(k), np.full(k, .013), r.normal(size=k) * .35, r.normal(size=k) * .8, GRASS, r.random(k) * .1, t=r.random(k), base=.5)
    for i in range(9):
        x = .5 + (i + .5 - 4.5) * .075 + r.normal() * .02; ax = curve([x, .005, .05 + .1 * r.random()], [(x - .5) * 1.1, 1, 0], .42 + .34 * r.random(), 14, r, .05); cd.tubes([[*ax[j], .0050 - .0002 * j, *ax[j + 1], .0048 - .0002 * j] for j in range(14)], [C(112, 110, 58)] * 14); m = 22; s = .15 + .85 * r.random(m); j = np.minimum((s * 14).astype(int), 13); p = ax[j]; sd = np.where(np.arange(m) % 2, 1, -1); d = np.stack([sd * 1.0, .35 + r.normal(size=m) * .3, r.normal(size=m) * .4], -1); nn = np.stack([r.normal(size=m) * .3, .7 + 0 * s, .9 + 0 * s], -1); cd.leaves(p, d, nn, (.115 - .06 * s) * (.7 + .5 * r.random(m)), .62, pick([(74, 98, 38), (96, 118, 48), (124, 138, 62)], r.random(m), r, m, .15), 'ovate', .3, .6, 0)
    finish('weeds', cd, ao=.6, radii=(8, 20, 50))
@cell
def flowers():
    r = rng(77); cd = tuft(77, GRASS, 150, .44, .011, .24, .8); k = 34; x = np.clip(.5 + r.normal(size=k) * .20, .08, .92); e, a = blades(cd, r, x, .40 + .38 * r.random(k), np.full(k, .0050), (x - .5) * .8, r.normal(size=k) * .3, [(104, 116, 48), (128, 134, 62)], .18, base=.7); hue = [(240, 238, 228), (238, 204, 64), (170, 122, 182), (240, 238, 228), (200, 70, 48), (236, 214, 90)]
    for p in e:
        h = C(*hue[r.integers(6)]); m = 9; az = np.arange(m) / m * 6.283; rr = .017 + .012 * r.random(); ti = .5 + .4 * r.random(); o = np.stack([np.cos(az), np.sin(az) * ti, .3 + 0 * az], -1); cd.leaves(np.repeat(p[None], m, 0) + [0, 0, .02], o, np.tile([0., 1 - ti, ti + .2], (m, 1)), rr * 1.6, .7, np.tile(h, (m, 1)) * (.9 + .2 * r.random((m, 1))), 'round', .1, .1, 0); cd.tubes([[*(p + [0, 0, .024]), .006, *(p + [0, .001, .024]), .006]], [C(196, 150, 40)])
    finish('flowers', cd, ao=.5, radii=(6, 18, 50))
@cell
def bush_dry():
    r = rng(78); cd = Card(); S, C_ = [], []
    def grow(p, d, L, w, dep):
        k = 7; ax = curve(p, d, L, k, r, .13, (0, .25, 0)); c = C(*[(146, 118, 78), (170, 142, 98), (126, 98, 66), (184, 158, 112)][r.integers(4)]) * (.8 + .35 * r.random()); [(S.append([*ax[i], w * (1 - .05 * i), *ax[i + 1], w * (1 - .05 * (i + 1))]), C_.append(c)) for i in range(k)]
        if dep > 0:
            for i in range(5): t = .25 + .75 * r.random(); j = min(k - 1, int(t * k)); e = unit(ax[j + 1] - ax[j]); a = (24 + 34 * r.random()) * np.pi / 180 * (1 if i % 2 else -1); grow(ax[j], [e[0] * np.cos(a) + e[1] * np.sin(a), -e[0] * np.sin(a) + e[1] * np.cos(a), e[2] + r.normal() * .4], L * (.45 + .2 * r.random()), max(.0022, w * .62), dep - 1)
    for i in range(17): u = (i + .5) / 17 * 2 - 1; grow([.5 + u * .05, .004, r.random() * .1], [np.sin(u * 1.25), np.cos(u * 1.25), r.normal() * .3], .50 * (.8 + .3 * r.random()) * (1 - .15 * abs(u)), .0052, 3)
    S = np.array(S); m = min(1.0, .47 / np.abs(S[:, [0, 4]] - .5).max(), .97 / S[:, [1, 5]].max()); S[:, [0, 4]] = (S[:, [0, 4]] - .5) * m + .5; S[:, [1, 5]] *= m; cd.tubes(S, C_); finish('bush_dry', cd, ao=.6, radii=(8, 24, 60))

# --- patches of the meadow -------------------------------------------------------------------------------------------------------------------
@cell
def grass_tall():
    """Stand of tall dry grass that nobody mows: upright blades of very different height, feathery plumes above them; no border left and right."""
    r = rng(90); cd = sward(90, [(150, 124, 66), (184, 154, 86), (212, 184, 112), (232, 212, 150)], 330, .84, .0130, lean=.05, fall=.26); k = 34; x = .07 + .84 * (np.arange(k) + r.random(k)) / k; L = (.62 + .30 * r.random(k)) * (1 - .30 * np.clip((np.abs(x - .5) - .30) / .20, 0, 1)); y0 = .02 + .06 * r.random(k)
    e, a = blades(cd, r, x, np.minimum(L, .90 - y0), np.full(k, .0052), .05 + r.normal(size=k) * .09, .12 + r.normal(size=k) * .12, [(196, 166, 98), (224, 200, 138)], .30 + r.random(k) * .05, y0=y0[:, None], base=.8, tip=1.05); S, C_, Q = [], [], []
    for p, an in zip(e, a): an += .10 + r.normal() * .16; ln = .10 + .05 * r.random(); ax = np.stack([p + np.array([np.sin(an + q * .5), np.cos(an + q * .5), 0]) * ln * (q - .35) for q in np.linspace(0, 1, 7)]); brush(S, C_, Q, r, ax, .021, .0026, [(150, 112, 78), (186, 150, 106), (214, 186, 140)], .0026, (14, 40))
    cd.tubes(np.concatenate(S), np.concatenate(C_), np.concatenate(Q)); finish('grass_tall', cd, ao=.55, radii=(6, 18, 50))
@cell
def thistle():
    """Dead thistles and docks: stiff dark stems that branch above, round spiny heads and rusty seed spikes, a few curled leaves."""
    r = rng(91); cd = Card(); S, C_, Q = [], [], []; k = 60; blades(cd, r, np.clip(.5 + r.normal(size=k) * .17, .08, .92), .12 + .22 * r.random(k), np.full(k, .013), r.normal(size=k) * .5, r.normal(size=k) * .9, [(112, 96, 56), (146, 126, 74), (176, 154, 98)], r.random(k) * .1, t=r.random(k), base=.55)
    for i in range(7):
        x = .5 + (i - 3) * .085 + r.normal() * .02; H = .60 + .30 * r.random(); dock = i % 3 == 1; c = C(*[(92, 72, 52), (108, 86, 62), (82, 66, 52)][r.integers(3)]); ax = curve([x, .005, .05 + .12 * r.random()], [(x - .5) * .9, 1, 0], H, 14, r, .05); w = .0085; [(S.append([[*ax[j], w * (1 - .045 * j), *ax[j + 1], w * (1 - .045 * (j + 1))]]), C_.append([c]), Q.append([[r.normal() * .2, .2, 1]])) for j in range(14)]
        if dock: # dock: rusty spike
            for q0 in (0, 1, -1): b = ax[8:] if q0 == 0 else curve(ax[7 + r.integers(3)], [q0 * .55, 1, 0], .20 + .08 * r.random(), 7, r, .05); brush(S, C_, Q, r, b, .026, .0050, [(84, 58, 42), (108, 74, 50), (134, 98, 66)], .0034, (30, 70))
        else:
            tips = [(ax[-1], unit(ax[-1] - ax[-2]))]
            for j in (6, 8, 9, 11, 12):
                e = unit(ax[j] - ax[j - 1]); a = np.radians(28 + 22 * r.random()) * (1 if j % 2 else -1); b = curve(ax[j], [e[0] * np.cos(a) + e[1] * np.sin(a), -e[0] * np.sin(a) + e[1] * np.cos(a), r.normal() * .3], .09 + .12 * r.random(), 5, r, .07); [(S.append([[*b[q], .0056, *b[q + 1], .0050]]), C_.append([c]), Q.append([[0, .2, 1]])) for q in range(5)]; tips.append((b[-1], unit(b[-1] - b[-2])))
            for h, e in tips: # head: ball of bracts with a tuft of pale down on top
                m = 26; an = r.random(m) * 6.283; R = .021 + .008 * r.random(); d = np.stack([np.cos(an), np.sin(an) * .9 + .15, .5 * r.random(m)], -1); S.append(np.array([[*(h + e * R * .7), .008, *(h + e * R * .7 + v * R * 1.25), .0026] for v in d])); C_.append(pick([(76, 58, 44), (110, 84, 60), (138, 108, 76)], r.random(m), r, m)); Q.append(unit(d * .8 + [0, .2, .8])); S.append(np.array([[*(h + e * R * .4), R * .80, *(h + e * R * 1.05), R * .62]])); C_.append([C(96, 72, 52)]); Q.append([[0, .3, 1]]); m = 12; f = np.stack([e[0] + r.normal(size=m) * .45, e[1] + r.normal(size=m) * .2, r.random(m) * .3], -1); S.append(np.array([[*(h + e * R * 1.3), .0028, *(h + e * R * 1.3 + v * R * 1.3), .0014] for v in f])); C_.append(np.tile(C(196, 178, 146), (m, 1))); Q.append(np.tile([0, .5, .8], (m, 1)))
        m = 9; s = .10 + .55 * r.random(m); j = np.minimum((s * 14).astype(int), 13); sd = np.where(np.arange(m) % 2, 1, -1); cd.leaves(ax[j], np.stack([sd * 1.0, -.25 + r.normal(size=m) * .35, r.normal(size=m) * .4], -1), np.stack([r.normal(size=m) * .4, .5 + 0 * s, .8 + 0 * s], -1), (.13 - .06 * s) * (.7 + .5 * r.random(m)), .34, pick([(104, 92, 56), (134, 114, 70), (92, 78, 52)], r.random(m), r, m, .15), 'lance', .6, 1.1, 0)
    cd.tubes(np.concatenate(S), np.concatenate(C_), np.concatenate(Q)); finish('thistle', cd, ao=.55, radii=(8, 22, 50))
@cell
def nettle():
    """Dense clump of nettles: many upright stems, pairs of hanging toothed leaves, dark below, some already yellow."""
    r = rng(92); cd = Card()
    for i in range(20):
        u = (i + .5) / 20 * 2 - 1 + r.normal() * .04; x = .5 + .40 * u; H = (.66 + .26 * r.random()) * (1 - .30 * abs(u) ** 2.2); z = .24 * r.random() * (1 - .4 * abs(u)); ax = curve([x, .005, z], [u * .22 + r.normal() * .06, 1, 0], H, 14, r, .045); cd.tubes([[*ax[j], .0052 - .0002 * j, *ax[j + 1], .0050 - .0002 * j] for j in range(14)], [C(104, 98, 52)] * 14)
        m = 30; s = np.sort(.10 + .90 * (np.arange(m) + r.random(m)) / m); j = np.minimum((s * 14).astype(int), 13); f = (s * 14 - j)[:, None]; p = ax[j] * (1 - f) + ax[j + 1] * f; sd = np.where(np.arange(m) % 2, 1, -1); d = np.stack([sd * (.9 + .2 * r.random(m)), .10 - .75 * r.random(m), r.normal(size=m) * .55], -1); nn = np.stack([sd * .25 + r.normal(size=m) * .3, .75 + 0 * s, .75 + 0 * s], -1); old = r.random(m) < .16 * (1.2 - s); c = pick([(56, 76, 36), (74, 96, 42), (96, 118, 52), (122, 140, 66)], .15 + .60 * s, r, m, .16); c[old] = pick([(168, 146, 62), (190, 168, 84)], r.random(old.sum()), r, old.sum(), .1); cd.leaves(p, d, nn, (.105 - .045 * s) * (.75 + .45 * r.random(m)), .66, c, 'ovate', .3, .7, 0)
    finish('nettle', cd, ao=.70, radii=(8, 24, 60))
def crumbs(seed, a=2.0, lo=4, hi=80): return zs(fbm(n, a, lo, hi, seed))
def carve(cd, r, x, y, a, L, w):
    """Cut blades of grass out of what is drawn: the real ground shows there, so the torn edge has the colour of every meadow."""
    m = Card(); blades(m, r, x, L, w, a, r.normal(size=len(x)) * .6, STRAW, 0, y0=y[:, None]); q = m.z > -1e8; cd.z[q] = -1e9; cd.c[q] = 0; cd.nr[q] = (0, 0, 1)
def earth(cd, q, d, seed, dark=(112, 86, 58), light=(166, 136, 98)):
    """Trodden dry earth on the mask q; d: distance to its edge, 0..1 of the card."""
    H = .010 * crumbs(seed, 1.7, 5, 40) + .006 * crumbs(seed + 1, 1.2, 40, 220) - .016 * np.exp(-np.clip(d, 0, 1) / .02); G = cv2.GaussianBlur(H, (0, 0), 1.6) * n; gx = (np.roll(G, -2, 1) - np.roll(G, 2, 1)) / 4; gy = (np.roll(G, -2, 0) - np.roll(G, 2, 0)) / 4; nr = unit(np.stack([-gx, gy, np.ones_like(H)], -1)); t = np.clip(.52 + .20 * crumbs(seed + 2, 2.0, 3, 20) + .13 * crumbs(seed + 3, 1.1, 50, 240), 0, 1)[..., None]
    col = (C(*dark) * (1 - t) + C(*light) * t) * (1 - .26 * np.exp(-np.clip(d, 0, 1) / .020))[..., None]; cd.c[q] = col[q]; cd.nr[q] = nr[q]; cd.z[q] = 10
def stones(cd, r, x, y, big=.008): k = len(x); w = .0025 + big * r.random(k) ** 3; cd.tubes([[a, b, 20 / n, v, a + v * .6, b + v * .4, 20 / n, v * .85] for a, b, v in zip(x, y, w)], pick([(126, 108, 84), (176, 160, 132), (96, 80, 62)], r.random(k), r, k))
@cell
def bare_patch():
    """Bare spot in the meadow from above: trodden dry earth with small stones; the edge is torn, grass hangs over it and grows back inside."""
    r = rng(94); cd = Card(); Y, X = np.mgrid[0:n, 0:n].astype(np.float32) / n; Y = 1 - Y; d = np.hypot(X - .5, Y - .5); edge = .385 + .055 * crumbs(941, 2.2, 2, 6) + .020 * crumbs(942, 1.8, 8, 30) + .006 * crumbs(943, 1.3, 40, 160); q = d < np.minimum(edge, .485); isl = (crumbs(944, 2.0, 5, 16) > 1.25) & (d > .08); q &= ~isl; earth(cd, q, edge - d, 945); k = 120; a = r.random(k) * 6.283; l = .36 * np.sqrt(r.random(k)); stones(cd, r, .5 + np.cos(a) * l, .5 + np.sin(a) * l)
    k = 900; a = r.random(k) * 6.283; ix = lambda v: np.clip((v * n).astype(int), 0, n - 1); e = edge[ix(1 - (.5 + np.sin(a) * .385)), ix(.5 + np.cos(a) * .385)] + .012; x, y = .5 + np.cos(a) * e, .5 + np.sin(a) * e; carve(cd, r, x, y, np.arctan2(.5 - x, .5 - y) + r.normal(size=k) * .75, .025 + .070 * r.random(k) ** 1.5, .0055 + .005 * r.random(k)); k = 260; a = r.random(k) * 6.283; l = .37 * np.sqrt(r.random(k)); g = crumbs(948, 2.0, 4, 12)[ix(1 - (.5 + np.sin(a) * l)), ix(.5 + np.cos(a) * l)] > .35; x, y = (.5 + np.cos(a) * l)[g], (.5 + np.sin(a) * l)[g]; b0 = r.random(g.sum()) * 6.283
    for j in range(7): carve(cd, r, x, y, b0 + j * .9 + r.normal(size=len(x)) * .3, .016 + .026 * r.random(len(x)), np.full(len(x), .0055)) # small tufts inside
    finish('bare_patch', cd, ao=.30, radii=(6, 16, 40))
@cell
def hay_row():
    """What mowing leaves, from above, running along x and joining its own other end. Upper half: the raked row; lower half: the bits that stay behind the baler."""
    r = rng(95); cd = Card()
    for y0, k, sp, th in ((.755, 2100, .046, .10), (.255, 420, .068, .02)):
        x = r.random(k) * 1.2 - .1; wv = .020 * np.sin(x * 6.283 + y0 * 9) + .012 * np.sin(x * 12.566 + 1); off = np.clip(r.normal(size=k), -2.4, 2.4) * (sp + .014 * np.sin(x * 12.566 + 2)); L = (.05 + .14 * r.random(k)) * (1 if th > .05 else .8); a = np.where(r.random(k) < .5, 1, -1) * np.pi / 2 + r.normal(size=k) * .42
        for s_ in (-1, 0, 1): # the same stalks once more beyond both ends, so the piece joins itself
            q = np.random.default_rng(int(y0 * 1000)); X_ = x + s_; m = (X_ > -.25) & (X_ < 1.25) & ((x >= 0) & (x < 1)); blades(cd, q, (X_ - np.sin(a) * L / 2)[m], L[m], .0052 + .0036 * np.random.default_rng(7).random(k)[m], a[m], np.random.default_rng(8).normal(size=k)[m] * .5, [(166, 136, 74), (200, 170, 100), (224, 200, 134), (240, 224, 170)], (.02 + th * np.random.default_rng(9).random(k) * np.exp(-(off / .07) ** 2))[m], y0=(np.clip(y0 + wv + off, y0 - .20, y0 + .20) - np.cos(a) * L / 2)[m][:, None], t=np.random.default_rng(10).random(k)[m], base=.92, tip=1.04, fold=.8)
    finish('hay_row', cd, ao=.62, radii=(5, 14, 36))
@cell
def rut():
    """Old wheel track from above, running along x and joining its own other end: bare earth between grass that hangs in. Upper half: worn open; lower half: half grown over."""
    r = rng(96); cd = Card(); Y, X = np.mgrid[0:n, 0:n].astype(np.float32) / n; Y = 1 - Y; ix = lambda v: np.clip((v * n).astype(int), 0, n - 1)
    for y0, hw, hole, sd in ((.75, .118, 1.7, 960), (.25, .092, .30, 970)):
        mid = y0 + .012 * crumbs(sd, 2.4, 1, 4)[n // 2][None, :]; w = hw + .016 * crumbs(sd + 1, 2.0, 2, 10) + .008 * crumbs(sd + 2, 1.5, 14, 60); d = w - np.abs(Y - mid); q = (d > 0) & (np.abs(Y - y0) < .235) & (crumbs(sd + 3, 2.0, 3, 12) < hole); earth(cd, q, np.where(q, d, 0), sd + 4, (104, 80, 54), (156, 128, 92)); k = 60 if hole > 1 else 24; x = r.random(k); stones(cd, r, x, y0 + (r.random(k) - .5) * hw * 1.5, .006)
        k = 760; x = r.random(k) * 1.1 - .05; s_ = np.where(r.random(k) < .5, 1, -1); y = mid[0][ix(x)] + s_ * (w[ix(1 - (mid[0][ix(x)] + s_ * hw)), ix(x)] + .010); carve(cd, r, x, y, np.where(s_ > 0, np.pi, 0) + r.normal(size=k) * .8, .016 + .050 * r.random(k) ** 1.6, .0050 + .0045 * r.random(k)); k = 60 if hole > 1 else 200; x = r.random(k); y = y0 + (r.random(k) - .5) * hw * 1.7; b0 = r.random(k) * 6.283
        for j in range(6): carve(cd, r, x, y, b0 + j + r.normal(size=k) * .3, .012 + .022 * r.random(k), np.full(k, .005))
    finish('rut', cd, ao=.30, radii=(6, 16, 40))
# --- crops: single plants, drawn as the game sees them -------------------------------------------------------------------------------------
# Plant space: x right, y up, z towards the viewer. The game looks down at 35 degrees, so the upper faces of the leaves show; a point is put where it covers the upright card, and the normals are those the viewer sees.
VS, VC = .5774, .8165
def seen(p): p = np.asarray(p, float); return np.stack([p[..., 0], p[..., 1] - p[..., 2] * VS / VC, p[..., 1] * VS + p[..., 2] * VC], -1)
def turned(v): v = np.asarray(v, float); return np.stack([v[..., 0], v[..., 1] * VC - v[..., 2] * VS, v[..., 1] * VS + v[..., 2] * VC], -1)
_st = {}
def STRAP(kind, s=256):
    """Long leaf laid flat, foot at v = 0: ribs along it and a pale midrib. 'dry': brown spots, splits, frayed margins. 'crisp': shrivelled leaf of a sunflower with veins that leave the midrib."""
    if kind in _st: return _st[kind]
    r = rng(640 + len(kind)); m = s * 3; Y, X = np.meshgrid((np.arange(m) + .5) / m, (np.arange(m) + .5) / m - .5, indexing='ij'); out = []; line = lambda q, a: zs(cv2.GaussianBlur(r.normal(size=(1, m)).astype(np.float32), (0, 0), m * a, borderType=cv2.BORDER_REFLECT))[0]
    for i in range(4):
        b, f = zs(fbm(m, 2.2, 2, 26, 700 + i + len(kind))), zs(fbm(m, 1.5, 10, 120, 720 + i)); e = .5 - np.abs(X); a = np.ones((m, m), np.float32); mid = np.exp(-(X / .026) ** 2); sp = 0 * b
        if kind == 'crisp': vein = np.exp(-((np.mod((Y - np.abs(X) * .8) * 6, 1) - .5) / .07) ** 2); tone = 1 + .16 * b + .07 * f + .16 * mid + .12 * vein; a[e < .03 + .07 * np.clip(line(0, .012)[:, None] + .4 * f, 0, 2)] = 0
        else:
            tone = 1 + (.075 if kind == 'dry' else .045) * line(0, .006)[None] + .05 * line(0, .02)[None] + (.26 if kind == 'dry' else .42) * mid - .12 * np.exp(-((np.abs(X) - .07) / .03) ** 2)
            if kind == 'dry':
                sp = sstep(.5, 1.7, b + .4 * f + 1.0 - 5 * np.clip(e, 0, .5)); tone -= .20 * sp - .04 * f; a[e < .015 + .05 * np.clip(line(0, .010)[:, None] + .3 * f, 0, 2.4)] = 0
                for j in range(3): x0, t0, L = (r.random() - .5) * .8, .15 + .6 * r.random(), .10 + .22 * r.random(); u = np.clip((Y - t0) / L, 0, 1); a[(np.abs(X - x0 - .10 * np.sign(x0) * (Y - t0)) < .018 * np.sin(np.pi * u)) & (u > 0) & (u < 1)] = 0
        out.append(cv2.resize(np.dstack([tone, tone * (1 - .10 * sp), tone * (1 - .24 * sp), a]).astype(np.float32), (s, s), interpolation=cv2.INTER_AREA))
    _st[kind] = np.stack(out).astype(np.float32); return _st[kind]
def limp(r, foot, az, L, e0, e1, sk, soft, m=26, sway=.35, wob=.10):
    """A leaf that leaves the stalk at the angle e0 above the horizon, breaks over after the share sk of its length and hangs at e1: middle line, upper face, direction."""
    s = np.linspace(0, 1, m); g = lambda k: np.interp(s, np.linspace(0, 1, k), r.normal(size=k)); th = e0 + (e1 - e0) * sstep(sk - soft, sk + soft, s) + wob * g(8) * np.clip(s * 4, 0, 1); a = az + sway * g(5) * s; h = np.stack([np.cos(a), 0 * a, np.sin(a)], -1); up = np.array([0, 1., 0]); d = h * np.cos(th)[:, None] + up * np.sin(th)[:, None]
    return np.asarray(foot) + np.concatenate([np.zeros((1, 3)), np.cumsum((d[1:] + d[:-1]) / 2, 0)]) * L / (m - 1), -h * np.sin(th)[:, None] + up * np.cos(th)[:, None], d
def strap(cd, r, P, F, w, col, kind='dry', fold=.4, wave=0.0, back=.84):
    """One leaf as a ribbon along P with the face F, width w and colour col at every step; folded along the midrib, the margins wave."""
    m = len(P); u = np.linspace(-1, 1, 7); s = np.linspace(0, 1, m); T = unit(np.gradient(P, axis=0)); F = unit(F - (F * T).sum(-1, keepdims=True) * T); D = np.cross(T, F); ph = r.random() * 6.3; h = (fold * np.abs(u)[None] + wave * np.sin(s[:, None] * 34 + ph + np.sign(u)[None] * 1.3) * u[None] ** 2) * w[:, None] * .5; Q = P[:, None] + D[:, None] * (u[None, :, None] * w[:, None, None] * .5) + F[:, None] * h[..., None]
    N_ = unit(np.cross(np.gradient(Q, axis=1), np.gradient(Q, axis=0))); v = np.array([0, VS, VC]); face = N_ * np.sign((N_ * v).sum(-1, keepdims=True) + 1e-9); top = .72 + .34 * np.clip((face * unit(np.array([.10, .90, .42]))).sum(-1), 0, 1); c = np.asarray(col)[:, None] * top[..., None]
    i = (np.arange(m - 1)[:, None] * 7 + np.arange(6)).ravel(); t = np.concatenate([np.stack([i, i + 1, i + 7], -1), np.stack([i + 1, i + 8, i + 7], -1)]); U = np.stack(np.broadcast_arrays(u[None] * .5 + .5, s[:, None]), -1); cd.tris(seen(Q).reshape(-1, 3), turned(N_).reshape(-1, 3), U.reshape(-1, 2), c.reshape(-1, 3), t, np.full(len(t), r.integers(4)), STRAP(kind), back)
def turn(F, d, q): return F * np.cos(q)[:, None] + np.cross(d, F) * np.sin(q)[:, None]
def rods(cd, ax, w, cols): p = seen(ax); cd.tubes([[*p[i], w[i], *p[i + 1], w[i + 1]] for i in range(len(p) - 1)], cols[:len(p) - 1])
def side_by_side(name, plants, **o):
    """Several plants in one cell, each drawn alone and kept inside its own strip, so that the game can show one of them."""
    cd = Card(); k = len(plants)
    for i, f in enumerate(plants): c = Card(); f(c, (i + .5) / k); m = c.z > -1e8; x = np.arange(n); q = m & ((x > i / k * n + 14) & (x < (i + 1) / k * n - 14))[None]; print(name, i, 'cut off %.3f' % (1 - q.sum() / m.sum()), 'height %.2f' % (1 - np.nonzero(q.any(1))[0][0] / n)); cd.c[q] = c.c[q]; cd.nr[q] = c.nr[q]; cd.z[q] = c.z[q]
    finish(name, cd, **o)
HUSK = [(196, 168, 118), (224, 202, 154), (240, 224, 184)]
def maize_plant(seed, H=.80, az=0.0, lean=0.0, broken=0.0, m=12, ear=-1, green=False, reach=1.0, dx=0.0):
    """Maize 2 m tall (the card is 2.25 m): stalk with rings, two ranks of long leaves, an ear in its husk, the tassel on top. Dry: leaves break over and hang limp and twisted. broken: share of the stalk below the place where it has snapped."""
    def draw(cd, x0):
        r = rng(seed); k = 20; ax = curve([x0 + dx - lean * H * .5, .02, 0], [lean, 1, r.normal() * .05], H, k, r, .012); j = int(broken * k)
        if broken: ax = np.concatenate([ax[:j + 1], curve(ax[j], [np.cos(az) * .80, -.25, np.sin(az) * .6], H * (1 - broken), k - j, r, .03, (0, -2.6, 0))[1:]])
        t = np.arange(k + 1) / k; low, high = (C(122, 128, 62), C(104, 128, 56)) if green else (C(150, 118, 76), C(208, 180, 122)); sc = [(low * (1 - q) + high * q) * (.85 + .3 * r.random()) for q in t]; rods(cd, ax, .0066 * (1 - .50 * t), sc)
        nodes = np.linspace(.07, .97, m) + r.normal(size=m) * .008; at = lambda q: ax[min(k - 1, int(q * k))] * (1 - (q * k - min(k - 1, int(q * k)))) + ax[min(k - 1, int(q * k)) + 1] * (q * k - min(k - 1, int(q * k))); S, C_, Q = [], [], []
        for i, q in enumerate(nodes):
            foot, s = at(q), np.linspace(0, 1, 26); a = az + (np.pi if i % 2 else 0) + r.normal() * .30; down = broken and q > broken; ring = seen(np.stack([foot - [0, .003, 0], foot + [0, .003, 0]])); cd.tubes([[*ring[0], .0076 * (1 - .4 * q), *ring[1], .0076 * (1 - .4 * q)]], [sc[0] * .72])
            if green: L = .345 * (.62 + .38 * np.sin(np.pi * min(1, .12 + .80 * q))) * (.90 + .18 * r.random()); w = .042 * (.85 + .25 * r.random()); e0, e1, sk, soft = np.radians(66 - 10 * r.random()), np.radians(-52 - 25 * r.random() + 40 * max(0, q - .75)), .50 + .16 * r.random() + .3 * max(0, q - .75), .42; tw = r.normal() * .5 * s; col = pick([(52, 80, 34), (78, 108, 44), (108, 138, 56), (140, 164, 76)], .34 + .44 * q, r, 1, .12)[0]; col = col if q > .20 else pick([(150, 140, 66), (184, 164, 96)], r.random(1), r, 1)[0]; col = col[None] * (1.0 + .10 * s[:, None])
            else: L = .37 * (.62 + .38 * np.sin(np.pi * min(1, .15 + .85 * q))) * (.76 + .40 * r.random()); w = .051 * (.70 + .45 * r.random()); e0 = np.radians(8 + 50 * q + r.normal() * 11); e1 = np.radians(-88 + 12 * r.random()); sk = (.10 + .38 * q) * (.55 + .95 * r.random()); soft = .05 + .12 * r.random(); tw = r.normal() * 1.1 * s ** 1.3 + .25 * np.sin(s * 9 + r.random() * 6) * s; col = pick([(120, 90, 56), (164, 130, 84), (204, 174, 120), (228, 206, 158), (238, 222, 184)], .22 + .56 * q, r, 1, .15)[0]; col = col[None] * (1.05 - .20 * s[:, None])
            if down: e0, e1, sk = np.radians(-30), np.radians(-88), .1
            P, F, d = limp(r, foot, a, L * reach, e0, e1, sk, soft); W = w * np.minimum(1, .48 + 2.4 * s) * np.clip((1.0 - s) * 2.2, 0, 1) ** .75 * (1 if green else 1 - .28 * np.clip(np.sin(s * 7 + r.random() * 6), 0, 1)); strap(cd, r, P, turn(F, d, tw), W, col * np.exp(r.normal() * .07), 'green' if green else 'dry', .34 if green else .50, .16 if green else .10)
            b = [at(max(0, q - .055 * g / 4)) for g in range(5)][::-1]; rods(cd, np.array(b), np.full(5, .0080 * (1 - .40 * q)), [col[0] * (.80 + .05 * g) for g in range(5)]) # the foot of the leaf wraps the stalk
        if ear >= 0: # ear: ripe ones hang, the husk gapes like dry paper
            i = m // 2 - 1 + ear; q = nodes[i]; a = az + (np.pi if i % 2 else 0) + .5; hang = not green and r.random() < .6; d = unit(np.array([np.cos(a) * .55, -.80 if hang else .90, .35 + .3 * abs(np.sin(a))])); L = .105; b = np.array([at(q) + unit(np.array([np.cos(a), .3, np.sin(a) * .5 + .3])) * .012 + d * L * g / 9 for g in range(10)]); g = np.linspace(0, 1, 10); hc = pick([(120, 146, 70), (150, 170, 92)] if green else HUSK, .35 + .3 * r.random(10), r, 10, .1); rods(cd, b, .0118 * np.sin(np.pi * np.clip(.18 + .76 * g, 0, 1)) ** .6, hc)
            for h in range(3 if green else 4): e = unit(d + r.normal(size=3) * (.14 if green else .22)); s = np.linspace(0, 1, 12); P = b[1] + e[None] * (L * (.95 + .5 * r.random()) * s)[:, None] + np.array([0, 0, .010]); F = unit(np.array([r.normal() * .6, .3, 1.0]))[None].repeat(12, 0); strap(cd, r, P, F, .021 * np.sin(np.pi * np.clip(.15 + .85 * s, 0, 1)) ** .7, pick([(120, 146, 70), (150, 170, 92)] if green else HUSK, r.random(1), r, 1)[0][None].repeat(12, 0), 'green' if green else 'dry', -.7)
            brush(S, C_, Q, r, seen(np.array([b[-1], b[-1] + d * .012, b[-1] + d * .022 - [0, .006, 0]])), .012, .0016, [(74, 46, 32), (112, 72, 46)], .0030, (10, 50))
        top, d = ax[-1], unit(ax[-1] - ax[-2]); tas = [(150, 140, 72), (184, 170, 96), (208, 194, 126)] if green else [(178, 142, 92), (216, 186, 134), (242, 222, 178)]; c = curve(top, d, .150, 9, r, .05, (0, -.3, 0)); axs = [c] # tassel
        for i in range(12): u = r.integers(0, 4); f = i * 2.4 + r.random(); an = np.radians(24 + 40 * r.random()); v = d * np.cos(an) + (np.array([np.cos(f), 0, np.sin(f)])) * np.sin(an); axs.append(curve(c[u], v, .070 + .050 * r.random(), 7, r, .06, (0, -.5 if green else -1.1, 0)))
        for q in axs: brush(S, C_, Q, r, seen(q), .0092, .0021, tas, .0030, (8, 34))
        cd.tubes(np.concatenate(S), np.concatenate(C_), np.concatenate(Q))
    return draw
@cell
def maize():
    """Dry maize in autumn, three plants."""
    side_by_side('maize', [maize_plant(1741, .79, .25, .02, m=14, ear=0), maize_plant(1742, .74, -.55, -.05, m=14, ear=1), maize_plant(1743, .80, .75, .03, m=14, ear=0)], ao=.60, radii=(8, 24, 60))
@cell
def maize_b():
    """Three more: a tall slim one, one that has snapped in the middle, a short one bent aside."""
    side_by_side('maize_b', [maize_plant(1751, .82, -.15, .0, m=13, reach=.90), maize_plant(1752, .78, .35, .05, broken=.60, m=13, ear=0, dx=-.042), maize_plant(1753, .66, .10, .10, m=13, ear=1, dx=-.012)], ao=.60, radii=(8, 24, 60))
@cell
def maize_green(): side_by_side('maize_green', [maize_plant(1761, .79, .20, .02, m=12, ear=0, green=True), maize_plant(1762, .75, -.75, -.03, m=12, ear=1, green=True)], ao=.70, radii=(8, 26, 70))
@cell
def maize_green_b(): side_by_side('maize_green_b', [maize_plant(1763, .81, .95, -.02, m=13, ear=0, green=True), maize_plant(1764, .70, .05, .06, m=11, ear=0, green=True)], ao=.70, radii=(8, 26, 70))
def sunflower_plant(seed, H=.80, R=.062, look=(.55, -.80, .25), lean=.03, m=11, dx=0.0):
    """Ripe sunflower, 1.7 m (the card is 1.95 m): the neck bends over like a hook and the heavy head hangs with its seeds to the ground; brown shrivelled leaves hang along the stem."""
    def draw(cd, x0):
        r = rng(seed); k = 16; f = unit(np.array(look, float)); ax = curve([x0 + dx - .035 - lean * H * .4, .02, 0], [lean, 1, r.normal() * .04], H, k, r, .016); d = unit(ax[-1] - ax[-2]); nk = [ax[-1]]; side = unit(np.array([f[0], 0, f[2]]))
        for u in np.linspace(0, 1, 9)[1:]: a = np.pi * .5 - u * (np.pi * .5 + np.arcsin(np.clip(-f[1], 0, 1))); nk.append(nk[-1] + (side * np.cos(a) + np.array([0, 1., 0]) * np.sin(a)) * .0150)
        nk = np.array(nk); t = np.arange(k + 1) / k; stem = [(C(112, 88, 58) * (1 - q) + C(168, 144, 92) * q) * (.85 + .3 * r.random()) for q in t]; rods(cd, ax, .0085 * (1 - .30 * t), stem); rods(cd, nk, np.linspace(.0060, .0085, len(nk)), [stem[-1]] * len(nk))
        for i, q in enumerate(np.linspace(.12, .96, m) + r.normal(size=m) * .02): # leaves
            j = min(k - 1, int(q * k)); foot = ax[j]; a = i * 2.4 + r.random() * .6; h = np.array([np.cos(a), 0, np.sin(a)]); pt = curve(foot, [h[0], .55, h[2]], .034 + .022 * r.random(), 5, r, .05, (0, -1.2, 0)); col = pick([(66, 50, 36), (96, 74, 50), (128, 102, 68), (160, 134, 92)], .20 + .45 * q, r, 1, .22)[0]; rods(cd, pt, np.full(6, .0026), [col * 1.1] * 6); L = (.115 + .06 * r.random()) * (1.1 - .35 * q); s = np.linspace(0, 1, 18); P, F, dd = limp(r, pt[-1], a, L, np.radians(-15), np.radians(-88), .12, .12, m=18, sway=.5, wob=.22); W = L * (.62 + .22 * r.random()) * np.clip(s * 5 + .15, 0, 1) ** .8 * np.clip((1 - s) * 1.45, 0, 1) ** .8; strap(cd, r, P, turn(F, dd, r.normal() * .9 * s + .35 * np.sin(s * 7 + r.random() * 6)), W, col[None] * (1.06 - .22 * s[:, None]), 'crisp', 1.05, .42)
        c = nk[-1] + f * .010; a1 = unit(np.cross(f, [0.02, 1, .01])); a2 = np.cross(f, a1); A, B = np.meshgrid(np.linspace(0, 2 * np.pi, 57), np.linspace(0, 1, 13)); rim = 1 + .05 * np.interp(A, np.linspace(0, 2 * np.pi, 12), np.append(q := r.normal(size=11), q[0])); ra = a1 * np.cos(A)[..., None] + a2 * np.sin(A)[..., None]; idx = (np.arange(12)[:, None] * 57 + np.arange(56)).ravel(); T = np.concatenate([np.stack([idx, idx + 1, idx + 57], -1), np.stack([idx + 1, idx + 58, idx + 57], -1)]); wr = np.interp(A * 9 % (2 * np.pi), np.linspace(0, 2 * np.pi, 9), np.append(q := r.normal(size=8), q[0]))
        for back in (1, 0): # the domed back in the colour of old straw, the face full of dark seeds
            P = c + ra * (R * B * rim * (1 if back else .90))[..., None] - f * ((R * .46 * (1 - B ** 2)) if back else (-R * .12 * (1 - B ** 2)))[..., None]; N_ = unit(ra * (B * .95)[..., None] - f) if back else np.broadcast_to(f, P.shape); g = B[..., None]; col = (C(134, 110, 72) * (1 - g) + C(74, 56, 40) * g) * (1 + .10 * wr * B)[..., None] if back else (C(40, 32, 28) * (g < .82) + C(104, 80, 50) * (g >= .82)) * (.72 + .56 * r.random(B.shape))[..., None]; cd.tris(seen(P).reshape(-1, 3), turned(N_).reshape(-1, 3), np.zeros((P.size // 3, 2)), (col * (.80 + .26 * np.clip(N_[..., 1:2], 0, 1))).reshape(-1, 3), T, np.full(len(T), -1), STRAP('dry'), 1.0)
        for i in range(30): # dried bracts round the rim
            a = (i + r.random() * .7) / 30 * 2 * np.pi; o = a1 * np.cos(a) + a2 * np.sin(a); d = unit(o * .75 - f * (r.random() * 1.3 - .35) + r.normal(size=3) * .22); s = np.linspace(0, 1, 7); L = .026 + .024 * r.random(); P = c + o * R * .95 + d[None] * (L * s)[:, None] + np.array([0, -.010, 0]) * (s ** 2)[:, None]; strap(cd, r, P, np.broadcast_to(unit(-f + o * .6), P.shape), .016 * np.sin(np.pi * np.clip(.25 + .75 * s, 0, 1)) ** .7, pick([(70, 52, 36), (108, 84, 54), (152, 126, 80)], r.random(1), r, 1)[0][None].repeat(7, 0), 'crisp', .8)
    return draw
@cell
def sunflower():
    """Ripe sunflowers in autumn, three plants; all heads hang to the right, the game mirrors them so that a whole field looks to one side."""
    side_by_side('sunflower', [sunflower_plant(1771, .80, .076, (.50, -.84, .22), dx=.012), sunflower_plant(1772, .74, .068, (.42, -.66, .62), .06), sunflower_plant(1773, .84, .070, (.74, -.64, .16), -.02, dx=.010)], ao=.60, radii=(8, 24, 60))
def pack(q=88):
    import regs
    names = regs.FOLIAGE + EXTRA; cols = 6; rows = -(-len(names) // cols); nr = -(-len(names) // 12); A = np.zeros((rows * N + nr * NN, cols * N, 4), np.uint8); A[rows * N:] = (128, 128, 255, 255)
    for i, nm in enumerate(names):
        p = OUT + nm + '.png'
        if not os.path.exists(p): print('MISSING', nm); continue
        y, x = i // cols * N, i % cols * N; A[y:y + N, x:x + N] = np.asarray(Image.open(p).convert('RGBA')); y, x = rows * N + i // 12 * NN, i % 12 * NN; A[y:y + NN, x:x + NN, :3] = np.asarray(Image.open(p[:-4] + '_n.png').convert('RGB'))
    f = ROOT + '/assets/tex/foliage.webp'; w = ROOT + '/assets/tex/.foliage.tmp'; Image.fromarray(A, 'RGBA').save(w, 'WEBP', quality=q, method=5, exact=True, alpha_quality=85); os.replace(w, f); print(f, A.shape, os.path.getsize(f) // 1024, 'kB')
if __name__ == '__main__':
    import time
    if sys.argv[1:] == ['pack']: pack(); sys.exit()
    for nm in sys.argv[1:] or list(CELLS): t = time.time(); CELLS[nm](); print(nm, f'{time.time() - t:.1f}s', flush=True)
