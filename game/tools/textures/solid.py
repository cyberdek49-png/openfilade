# Building, vehicle and prop layers (512 px, made at 1024). Images are drawn the natural way up; pack.py flips them because v runs upwards in the game.
# solid.py [names...] writes <work>/out/solid/<name>.png and <name>_h.png
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tx as T
from tx import *
import ground as G
from ground import domes, spill, cells, courses, per, lumps, tone_of, paint, bake, straw, clods, at, pick, even, shade_depth, mean_to, roots
OUT = WORK + '/out/solid/'; N = 512; LAYERS = {}; n = 1024
def layer(f): LAYERS[f.__name__] = f; return f
def put(name, rgb, h, mid=128, amp=1.0, lo=1, hi=99, raw=False):
    if rgb.shape[0] != N: rgb = l2s(rsz(s2l(rgb), (N, N))); h = rsz(h, (N, N))
    save(OUT + name + '.png', rgb); save(OUT + name + '_h.png', clip01(h) if raw else hnorm(h, mid, lo, hi, amp))
def grid(): return np.meshgrid(np.arange(n, dtype=np.float32) + .5, np.arange(n, dtype=np.float32) + .5)
def runs(seed, stretch=12, lo=4, hi=220, beta=1.1): return norm01(fbm(n, beta, lo, hi, seed, sx=1, sy=stretch))
def mott(seed, beta=2.0, lo=2, hi=60): return norm01(fbm(n, beta, lo, hi, seed))
def bump(rgb, h, k=0.25, a=0.5, rel=1.0, radii=(2, 5, 12)): return bake(rgb, h, rel, k, a, radii, az=268)
def blob(seed, lvl, lo=2, hi=9, rag=0.35, soft=0.04, sx=1, sy=1):
    """Ragged islands covering about `lvl` of the area. Returns mask and signed field (positive inside)."""
    f = zs(fbm(n, 2.4, lo, hi, seed, sx=sx, sy=sy)) + rag * zs(fbm(n, 1.3, 14, 180, seed + 500)) + rag * 0.5 * zs(fbm(n, 1.8, 6, 50, seed + 501)); t = np.percentile(f, 100 * (1 - lvl)); return sstep(-soft, soft, f - t), f - t
def growth(seed, lvl, lo=2, hi=12, mix=1.1, fine=(26, 420), soft=0.45, beta=1.1, sx=1, sy=1):
    """Lichen, moss, rust, grime: dense in the middle, dissolving into specks. Covers about lvl. Returns mask and field."""
    f = zs(fbm(n, 2.3, lo, hi, seed, sx=sx, sy=sy)) + mix * zs(fbm(n, beta, fine[0], fine[1], seed + 31)); f = zs(f); t = np.percentile(f, 100 * (1 - lvl)); return sstep(-soft, soft, f - t), f - t
def scr(count, length, seed, width=(1.0, 1.8), ang=None, val=(0.3, 1)):
    r = rng(seed); x, y = r.random(count) * n, r.random(count) * n; a = r.random(count) * 6.283 if ang is None else ang + r.normal(size=count) * 0.25; L = length[0] + (length[1] - length[0]) * r.random(count) ** 2.5; w = width[0] + (width[1] - width[0]) * r.random(count); v = val[0] + (val[1] - val[0]) * r.random(count); c = r.normal(size=count) * 0.12
    mx, my = x + np.cos(a) * L * .5 - np.sin(a) * L * c, y + np.sin(a) * L * .5 + np.cos(a) * L * c; ex, ey = x + np.cos(a) * L, y + np.sin(a) * L; return segs(n, np.concatenate([np.stack([x, y, mx, my, w * .5, w, v * .6, v], -1), np.stack([mx, my, ex, ey, w, w * .4, v, v * .5], -1)]), 0.6)
def neutral(a, target, keep=0.35, con=1.0): return recolor(a, C(*target), 1.0, con, keep)
# --- masonry ------------------------------------------------------------------------------------------------------------
def warmcool(r, k, amp, gm=0.25):
    """Hue factors along the warm/cool axis with a little green/magenta: natural materials never vary freely in RGB."""
    a, b = r.normal(size=k) * amp, r.normal(size=k) * amp * gm; return np.stack([a + b * 0.3, a * 0.12 - b, -a * 1.1 + b * 0.3], -1).astype(np.float32)
def bricks(rows, cols, seed, face, mortar, joint=0.010, rep=2.4, headers=4, var=0.09, tones=None, wear=0.5, chip=1.0, hue=0.028):
    r = rng(seed); X, Y = grid(); px = n / rep; wx = fbm(n, 1.6, 8, 120, seed + 1) * 0.9; wy = fbm(n, 1.6, 8, 120, seed + 2) * 0.7; ch = n / rows; yy = Y + wy; row = np.floor(yy / ch).astype(int) % rows; v = np.mod(yy, ch); hd = (row % headers == 0) if headers else np.zeros_like(row, bool)
    cw = np.where(hd, n / (cols * 2), n / cols); off = np.where(hd, 0.25 * n / cols, (row % 2) * 0.5 * n / cols) + (r.normal(size=rows) * 1.2)[row]; xx = np.mod(X + wx + off, n); col = np.floor(xx / cw).astype(int); u = np.mod(xx, cw); bid = (row * cols * 2 + col) % (rows * cols * 2); K = rows * cols * 2
    eu, ev = np.minimum(u, cw - u), np.minimum(v, ch - v); e = np.minimum(eu, ev); cor = np.maximum(3.2 - eu - ev, 0) * 0.5; rag = fbm(n, 1.2, 40, 400, seed + 3) * 0.55; j = joint * px * 0.5; d = e - cor - j + rag - chip * 2.2 * sstep(0.72, 0.95, norm01(fbm(n, 1.5, 20, 160, seed + 4))); m = sstep(-0.7, 0.9, d)
    ton = np.exp(r.normal(size=K) * var)[bid]; hue = warmcool(r, K, hue)[bid]; ti = (r.normal(size=K) * 0.6)[bid]; tb = (r.random(K))[bid]; f = face * ton[..., None] * (1 + hue)
    if tones is not None: f = f * np.array(tones, np.float32)[(r.random(K) ** 1.4 * len(tones)).astype(int)][bid]
    h = m * (4 + ti + (np.minimum(d, 3) / 3) * 1.6) + wear * zs(lum(face)) * 0.5 * m; return lerp(mortar, f, m), h, m, bid, d

# --- calm painted surfaces ------------------------------------------------------------------------------------------------
# Large quiet areas laid down in short soft strokes, few but crisp details: joints, cracks, stains, single stones and tiles.
def F(beta, lo, hi, seed, sx=1, sy=1): return fbm(n, beta, lo, hi, seed, sx=sx, sy=sy)
def wash(seed, base, ramp, ang=1.57, spread=.4, jit=.020, count=70000, length=(10, 48), width=(2, 6), z=None):
    """Lays a surface down in short soft strokes; base (0..1) picks the colour along the ramp."""
    return spill(n, seed, count, length, width, ang, base, np.zeros_like(base) if z is None else z, ramp, spread, jit, .01, .3)
def fissure(rgb, z, starts, seed, kink=66, bend=.42, rough=.18, br=.55, depth=3, chip=.22, dark=(38, 33, 30), halo=.4, soft=.85, deep=9, amt=.95):
    """Black branching crack with a dirty border and a light lower lip."""
    ck, _ = rifts(n, starts, seed, kink, bend, rough, br, depth, soft=soft, chip=chip); ck = clip01(ck * 1.05); rgb = lerp(rgb, rgb * C(152, 140, 120) / C(205, 197, 180), clip01(blur(ck, 7) * 1.6) * halo); rgb = rgb * (1 + .16 * clip01(np.roll(ck, (2, 1), (0, 1)) - ck))[..., None]; return lerp(rgb, C(*dark), ck * amt), z - ck * deep
def mould(seed, amt, extra=0.0, lo=2, hi=9, width=1.7):
    """Smoky damp stain with mottled borders: a thin veil and its black core. Higher amt = less of it."""
    f = zs(F(2.7, lo, hi, seed, 1, .8)) + .42 * zs(F(2.2, 7, 40, seed + 1)) + .10 * zs(F(1.5, 40, 200, seed + 2)) + .34 * zs(F(1.4, 6, 110, seed + 3, 1, 9)) + extra; return sstep(amt, amt + width, f), sstep(amt + width * .8, amt + width * 1.9, f)
def hole(field, soft=.05):
    """Mask of a broken-out patch from a signed field, its light rim and the shade below its upper border."""
    p = sstep(-soft, soft, field); return p, np.exp(-((field + soft * 1.2) / (soft * 1.3)) ** 2), clip01(np.roll(1 - p, 7, 0) - (1 - p)) * .8 + clip01(np.roll(1 - p, 3, 0) - (1 - p)) * .5
CREAM = ((98, 90, 76), (136, 127, 110), (170, 161, 143), (199, 190, 172), (222, 215, 199)); GREY = ((148, 145, 138), (177, 174, 167), (202, 199, 192), (221, 218, 211), (236, 234, 228))
def facade(seed):
    """Common base of the prefabricated panels: smooth cream concrete, joints on the tile border with grime creeping out of them, a faint row of tie marks."""
    X, Y = grid(); f, g, v = F(2.2, 1, 7, seed), F(1.7, 8, 70, seed + 1), zs(F(1.2, 5, 160, seed + 2, 1, 16)); t, rgb = wash(seed + 3, .66 + f * .026 + g * .012 + v * .012, CREAM, 1.57, .35); w1, w2 = np.mod(X + F(1.9, 3, 60, seed + 4) * 1.3, n), np.mod(Y + F(1.9, 3, 60, seed + 5) * 1.3, n); e = np.minimum(np.minimum(w1, n - w1), np.minimum(w2, n - w2)); m1, m2 = F(1.9, 2, 14, seed + 6), F(1.5, 10, 120, seed + 7)
    jw = 3.9 + .8 * m2; j = 1 - sstep(jw - 1.8, jw + 1.4, e); gr = clip01(np.exp(-e / (7 + 30 * sstep(-.4, 1.9, m1))) * sstep(-1.0, 1.1, m1 + .6 * m2)); S = []; r = rng(seed + 8); x = 18.0
    while x < n - 30: L = 11 + 9 * r.random(); S.append([x, n * .5 + r.normal() * .7, x + L, n * .5 + r.normal() * .7, 1.6, 1.2, .5 + .5 * r.random(), .5]); x += L + 8 + 8 * r.random()
    return X, Y, rgb, t, f, g, e, j, gr, segs(n, S, .7), m1
def joints(rgb, z, j, gr, tie, g, grime=(92, 80, 58)):
    rgb = lerp(rgb, rgb * C(*grime) / C(205, 197, 180), gr * .85); rgb = rgb * (1 - .30 * tie)[..., None]; return lerp(rgb, C(50, 43, 36) * (1 + .12 * g)[..., None], j), lerp(z - tie * .6, np.full_like(z, -6), j)
def smoke(rgb, veil, core, a=.80, b=.80): return lerp(lerp(rgb, rgb * C(120, 107, 74) / C(205, 197, 180), veil * a), C(44, 39, 31), core * b)
@layer
def panel():
    """Prefabricated facade panel, the clean one."""
    X, Y, rgb, t, f, g, e, j, gr, tie, m1 = facade(351); r = rng(352); z = zs(t) * .15 + f * .4; ve, co = mould(353, 2.0, .9 * np.exp(-e / 60)); rgb = smoke(rgb, ve, co, .6, .5); rgb, z = fissure(rgb, z, [(n * (.15 + .7 * r.random()), n * (.15 + .7 * r.random()), r.random() * 6.28, 160 + 300 * r.random(), 2.2) for _ in range(5)], 354, 60, .4, .15, .35, 2, .05, (92, 82, 68), .2, .7, 2, .8)
    rgb, z = joints(rgb, z, j, gr * .75, tie, g); return dict(rgb=mean_to(rgb, C(197, 189, 172)), h=z, lo=.2, hi=99.8, mid=168)
@layer
def panel_stained():
    """The same panel under black mould and rain dirt that creep out of the joints and down from the upper edge."""
    X, Y, rgb, t, f, g, e, j, gr, tie, m1 = facade(3511); z = zs(t) * .15 + f * .4; ex = .9 * np.exp(-e / 80) + .9 * np.exp(-Y / 170) - .25; ve, co = mould(3512, -.15, ex, 1, 6, 2.0); cu = zs(F(1.3, 8, 90, 3513, 1, 14)); dr = clip01(streak(sstep(.5, 1.0, co) * sstep(-.2, 1.0, cu), 230, 3514)); ve = np.maximum(ve, dr * .8 * sstep(-.6, 1.0, cu)); rgb = smoke(rgb, ve, co, .78, .78)
    r = rng(3516); rgb, z = fissure(rgb, z, [(n * (.15 + .7 * r.random()), n * (.15 + .7 * r.random()), r.random() * 6.28, 200 + 360 * r.random(), 3.4) for _ in range(4)], 3517, 62, .42, .16, .45, 2, .08, (52, 46, 38), .3, .75, 4, .85); rgb, z = joints(rgb, z, j, clip01(gr * 1.3), tie, g); return dict(rgb=mean_to(rgb, C(158, 147, 124)), h=z, lo=.2, hi=99.8, mid=168)
@layer
def panel_cracked():
    """The same panel with a wide black crack that branches from joint to joint."""
    X, Y, rgb, t, f, g, e, j, gr, tie, m1 = facade(3521); z = zs(t) * .15 + f * .4; ve, co = mould(3522, .95, .8 * np.exp(-e / 70)); rgb = smoke(rgb, ve, co, .75, .7); r = rng(3523); rgb, z = fissure(rgb, z, [(n * (.1 + .8 * r.random()), n * (.1 + .8 * r.random()), r.random() * 6.28, 220 + 420 * r.random(), 3.2) for _ in range(6)], 3524, 58, .42, .16, .5, 2, .08, (60, 52, 44), .3, .75, 4, .85)
    rgb, z = fissure(rgb, z, [(n * .34, 4, 1.35, n * .50, 15), (n * .34, n - 4, -1.75, n * .16, 11), (n - 4, n * .62, 2.95, n * .46, 13), (n * .52, n * .47, .75, n * .30, 7)], 3525, 46, .55, .24, .42, 2, .0, soft=.9, halo=.5, deep=12); rgb, z = joints(rgb, z, j, gr, tie, g); return dict(rgb=mean_to(rgb, C(182, 172, 152)), h=z, lo=.2, hi=99.8, mid=168)
def trowel(seed, rep, ramp=GREY, tone=.62):
    """Hand-smoothed render: nearly flat, faint overlapping trowel marks, soft vertical weathering."""
    f, g, v = F(2.2, 1, 7, seed), F(1.7, 8, 70, seed + 1), zs(F(1.2, 5, 160, seed + 2, 1, 14)); i, e, dx, dy, c = cells(n, .62 * n / rep, seed + 3, 1.25, .85, .22, .95); tn = per(i, c, seed + 4); arc = np.exp(-e / 5.0) * sstep(-.4, 1.0, F(1.8, 4, 40, seed + 5)); t, rgb = wash(seed + 6, tone + f * .030 + g * .014 + v * .012 + (tn - .5) * .028 - arc * .05, ramp, .4 + F(2, 2, 8, seed + 7) * .9, .4); return rgb, zs(t) * .2 + f * .5 + (tn - .5) * .8 * (1 - np.exp(-e / 12)) - arc * .5, f, g, v
def repairs(rgb, z, spots, seed, k=.86, hue=(1, .995, .98)):
    """Darker rectangular patches of newer render with soft, slightly crooked borders. spots = (x, y, w, h) in tiles."""
    X, Y = grid(); w1, w2 = F(1.8, 3, 60, seed) * 4, F(1.8, 3, 60, seed + 1) * 4
    for x, y, w, l in spots:
        q = np.maximum(np.abs(np.mod(X - x * n + n / 2, n) - n / 2 + w1) - w * n / 2, np.abs(np.mod(Y - y * n + n / 2, n) - n / 2 + w2) - l * n / 2); m = 1 - sstep(-4, 4, q); rgb = rgb * (1 - (1 - k * np.array(hue, np.float32)) * m[..., None]); rgb = rgb * (1 - .12 * np.exp(-(q / 4) ** 2))[..., None]; z = z + m * .8
    return rgb, z
@layer
def plaster():
    """Smooth exterior render: hardly any texture, soft weathering, two repaired patches, a few hairlines."""
    rgb, z, f, g, v = trowel(311, 3.6); X, Y = grid(); r = rng(312); rgb, z = repairs(rgb, z, ((.27, .66, .24, .15), (.74, .28, .15, .26)), 313, .965); st = clip01(np.exp(-Y / 210) * .5 + .30) * sstep(-.1, 1.7, v + .6 * f); rgb = lerp(rgb, rgb * C(182, 170, 148) / C(221, 218, 211), st * .55); ve, _ = mould(314, 1.9, 0, 3, 12); rgb = lerp(rgb, rgb * C(186, 176, 156) / C(221, 218, 211), ve * .6)
    rgb, z = fissure(rgb, z, [(n * r.random(), n * r.random(), r.random() * 6.28, 180 + 340 * r.random(), 2.2) for _ in range(6)], 315, 64, .4, .15, .35, 2, .05, (112, 104, 94), .2, .7, 2, .7); return dict(rgb=mean_to(rgb, C(214, 211, 204)), h=z, lo=.3, hi=99.7, mid=150)
def rough_bricks(seed, rows, cols, rep, ramp, mortar=(176, 164, 146), tone=.40, joint=.011, stain_=.05):
    """Calm brickwork: every brick has its own flat tone, soft cloudy dirt over it."""
    f, g = F(2.1, 2, 12, seed), F(1.6, 12, 110, seed + 1); r = rng(seed + 2); one = np.ones((n, n, 3), np.float32); _, h, m, bid, d = bricks(rows, cols, seed + 3, one, one, joint, rep, 6, .05, None, .0, .7); K = rows * cols * 2; tn = r.random(K).astype(np.float32)[bid]; odd = (r.random(K) < .09)[bid]; base = .52 + (tn - .5) * tone - odd * .16 + f * stain_ + g * .03; t, rgb = wash(seed + 4, base, ramp, .0, .35, .028, 80000, (8, 30), (2, 5), tn * 3); hu = warmcool(r, K, .022)[bid]; rgb = rgb * (1 + hu); mo = C(*mortar) * (1 + .06 * g + .05 * f)[..., None]; return lerp(mo, rgb, m), h + zs(t) * .15 * m, m, f, g
CLAY = ((88, 54, 43), (118, 74, 58), (145, 94, 74), (170, 116, 93), (194, 145, 119)); PALE = ((134, 96, 76), (160, 119, 95), (182, 142, 115), (201, 165, 138), (219, 191, 166))
@layer
def plaster_cracked():
    """Old render: black branching cracks, broken-out patches with pale brick behind a grey undercoat, dirt below them."""
    rgb, z, f, g, v = trowel(331, 3.6, GREY, .57); X, Y = grid(); r = rng(332); ve, co = mould(333, .9, .5 * np.exp(-Y / 160), 2, 9); rgb = lerp(rgb, rgb * C(142, 131, 108) / C(221, 218, 211), ve * .65); rgb = lerp(rgb, C(84, 77, 64), co * .45); fl = zs(F(2.8, 2, 5, 334)) + .26 * zs(F(1.9, 9, 60, 335)) + .10 * zs(F(1.4, 40, 240, 336)); fl = fl - np.percentile(fl, 91); br, bh, bm, _, _ = rough_bricks(337, 48, 14, 3.6, PALE, (178, 166, 147), .36); br = lerp(br, br * 0 + br.mean((0, 1)), .0); p, rim, sh = hole(fl + .05); q, rim2, sh2 = hole(fl - .16 + .06 * g)
    coat = C(168, 160, 146) * (1 + .05 * g + .03 * f)[..., None]; rgb = lerp(rgb, rgb * C(150, 138, 118) / C(221, 218, 211), clip01(blur(p, 26) * 1.5) * .45); rgb = lerp(rgb, C(234, 230, 221), rim * .35 * (1 - p)); rgb = lerp(rgb, lerp(coat, br, q) * (1 - .45 * np.maximum(sh, sh2 * .7))[..., None], p); z = lerp(z + 5, lerp(1 + .3 * g, bh * .25 - 3, q), p)
    rgb, z = fissure(rgb, z, [(n * r.random(), n * r.random(), 1.57 + r.normal() * .9, 300 + 460 * r.random(), 6 + 5 * r.random()) for _ in range(5)], 338, 50, .52, .22, .45, 2, .0, soft=.85, halo=.5, deep=9); rgb, z = fissure(rgb, z, [(n * r.random(), n * r.random(), r.random() * 6.28, 160 + 320 * r.random(), 2.6) for _ in range(9)], 339, 58, .42, .16, .4, 2, .08, (84, 76, 66), .25, .7, 3, .8); return dict(rgb=mean_to(rgb, C(192, 185, 173)), h=z, lo=.3, hi=99.7, mid=165)
@layer
def concrete():
    """Cast concrete: smooth grey with the lines of the shuttering, tie holes, soft rain dirt, few cracks."""
    X, Y = grid(); f, g, v = F(2.2, 1, 7, 381), F(1.7, 8, 70, 382), zs(F(1.2, 5, 160, 383, 1, 14)); lift = n / 4; wb = F(1.7, 3, 60, 384) * 1.4; q = np.mod(Y + wb, lift); el = np.minimum(q, lift - q); lid = (np.floor((Y + wb) / lift) % 4).astype(int); vb = np.mod(X + wb + (lid % 2) * n / 4, n / 2); ev = np.minimum(vb, n / 2 - vb); r = rng(385); tn = r.normal(size=8).astype(np.float32)[lid * 2 + (np.floor((X + wb + (lid % 2) * n / 4) / (n / 2)) % 2).astype(int)]; ln = np.maximum(np.exp(-(el / 2.0) ** 2), np.exp(-(ev / 1.7) ** 2) * .8) * sstep(-1.4, .4, F(1.6, 6, 80, 386))
    t, rgb = wash(387, .58 + f * .030 + g * .016 + v * .014 + tn * .016, ((128, 125, 119), (158, 155, 148), (184, 181, 173), (205, 202, 194), (222, 219, 212)), 1.57, .5); z = zs(t) * .2 + f * .5 + tn * .3 - ln * 2.2; rgb = rgb * (1 - .26 * ln)[..., None]; dirt = clip01(streak(np.exp(-(el / 5) ** 2) * sstep(.0, 1.2, F(1.4, 6, 80, 388)), 130, 389)) * .7; ve, co = mould(390, 1.25, 0, 2, 9); rgb = lerp(rgb, rgb * C(142, 132, 112) / C(205, 202, 194), np.maximum(ve * .7, dirt * runs(391, 14, 12, 260, .8)) * .8); rgb = lerp(rgb, C(110, 103, 90), co * .25)
    hs = [(n * (q_ + .125), n * (p_ + .125)) for q_ in (0, .25, .5, .75) for p_ in (0, .25, .5, .75)]; ti = segs(n, [[x, y, x + .1, y, 8, 8, 1, 1] for x, y in hs], .8); rgb = lerp(rgb, C(104, 98, 88), ti * .8); z = z - ti * 4; pi_ = segs(n, [[x, y, x + .1, y, w, w, 1, 1] for x, y, w in zip(r.random(160) * n, r.random(160) * n, 1.8 + 4 * r.random(160) ** 3)]); rgb = lerp(rgb, rgb * .66, pi_ * .8); z = z - pi_ * 2
    rgb, z = fissure(rgb, z, [(n * r.random(), n * r.random(), r.random() * 6.28, 220 + 420 * r.random(), 3.2) for _ in range(5)], 392, 70, .4, .16, .4, 2, .08, (72, 66, 58), .3, .75, 4, .85); return dict(rgb=mean_to(rgb, C(188, 185, 176)), h=z, lo=.3, hi=99.7, mid=165)
@layer
def brick_red():
    """Red brick wall: quiet brick tones, pale mortar, cloudy soot and lime bloom."""
    rgb, z, m, f, g = rough_bricks(411, 32, 9, 2.4, CLAY, (170, 158, 142), .42); s = zs(F(1.2, 5, 120, 412, 1, 10)); rgb = lerp(rgb, rgb * C(120, 108, 100) / C(220, 216, 210), sstep(.6, 2.2, f + .5 * s) * .5); ef = sstep(1.1, 2.4, zs(F(2.0, 3, 14, 413)) + .4 * g); rgb = lerp(rgb, C(196, 178, 160), ef * .30); return dict(rgb=mean_to(rgb, C(144, 96, 77)), h=z, mid=150)
@layer
def brick_white():
    """Sand-lime brick: off-white bricks in quiet tones, grey joints, faint rain dirt."""
    rgb, z, m, f, g = rough_bricks(421, 24, 9, 2.4, ((160, 154, 142), (186, 180, 168), (206, 201, 189), (221, 217, 206), (234, 231, 222)), (168, 161, 148), .40); s = zs(F(1.2, 5, 120, 422, 1, 10)); rgb = lerp(rgb, rgb * C(150, 138, 116) / C(221, 217, 206), sstep(.5, 2.2, f + .6 * s) * .5); return dict(rgb=mean_to(rgb, C(208, 203, 191)), h=z, mid=150)
@layer
def stone_wall():
    """Yard wall of coursed rubble: hand-sized tan and brown stones, recessed earth mortar, remains of render."""
    pm = n / 2.4; i, e, u, v, c = courses(n, (.15 * pm, .27 * pm), (.19 * pm, .50 * pm), 2001, 3.2, 14); f, g = F(2.1, 2, 12, 2002), F(1.6, 12, 110, 2003); tn, hu = per(i, c, 2004), per(i, c, 2005); tl = per(i, c, 2006, 'n') * u + per(i, c, 2007, 'n') * v; e = e + g * 1.5 + F(2.2, 24, 90, 2008) * 1.2; m = sstep(4.0, 8, e); rn = 1 - np.exp(-np.maximum(e - 5, 0) / 12); t, rgb = wash(2009, .50 + (tn - .5) * .60 + f * .03 + g * .035 + tl * .03 - (1 - rn) * .12, ((92, 70, 50), (130, 101, 72), (163, 131, 96), (192, 162, 123), (221, 197, 160)), per(i, c, 2010) * 3.14, .5, .035, 80000, (10, 44), (2, 7), per(i, c, 2011) * 4)
    rgb = rgb * (1 + (hu - .5)[..., None] * np.array([.10, .0, -.12], np.float32)); rgb = lerp(C(98, 80, 60) * (1 + .08 * g)[..., None], rgb, m); z = m * (5 + tl * 1.1 + (tn - .5) * 2) + rn * 4 * m + zs(t) * .25; p, rim, sh = hole(zs(F(2.8, 2, 6, 2012)) + .22 * zs(F(1.9, 12, 70, 2013)) - 1.55, .10); rgb = lerp(rgb, C(206, 186, 152) * (1 + .04 * g + .03 * f)[..., None], p * .88); z = lerp(z, 11 + f * .6, p); return dict(rgb=mean_to(rgb, C(168, 138, 102)), h=blur(z, .8), lo=.5, hi=99.5, mid=150)
@layer
def sandstone_block():
    """City wall and castle: big hewn blocks of tan sandstone, worn corners, dark joints, weathered beds."""
    pm = n / 3.0; i, e, u, v, c = courses(n, (.36 * pm, .46 * pm), (.48 * pm, 1.05 * pm), 2021, 3, 10); f, g = F(2.1, 2, 12, 2022), F(1.6, 12, 110, 2023); tn, hu, er = per(i, c, 2024), per(i, c, 2025), per(i, c, 2026); tl = per(i, c, 2027, 'n') * u + per(i, c, 2028, 'n') * v; nick = np.maximum(zs(F(2.1, 12, 60, 2029)) - 1.2, 0) * 9; e = e - nick + g * .9; m = sstep(2.0, 5.2, e); rn = 1 - np.exp(-np.maximum(e - 3, 0) / 9); bed = zs(F(1.3, 8, 160, 2030, .4, 3.0)); pit = sstep(.9, 2.0, zs(F(1.7, 12, 90, 2031)) + (er - .5) * 1.6)
    t, rgb = wash(2032, .53 + (tn - .5) * .34 + f * .045 + g * .03 + bed * .018 * (er > .4) - (1 - rn) * .10 - pit * .10, ((112, 86, 58), (148, 118, 82), (180, 148, 107), (204, 174, 131), (225, 200, 159)), .05, .35, .030, 80000, (12, 52), (2, 7), per(i, c, 2033) * 4); rgb = rgb * (1 + (hu - .5)[..., None] * np.array([.09, .0, -.10], np.float32)); rgb = lerp(C(78, 62, 45) * (1 + .1 * g)[..., None], rgb, m); st = sstep(.5, 2.3, zs(F(1.2, 5, 120, 2034, 1, 9)) + .7 * f); rgb = lerp(rgb, rgb * C(148, 132, 108) / C(204, 190, 165), st * .5); z = m * (6 + tl * .9 + (tn - .5) * 1.5) + rn * 3.5 * m - pit * 1.6 + zs(t) * .25
    r = rng(2035); rgb, z = fissure(rgb, z, [(n * r.random(), n * r.random(), 1.57 + r.normal(), 120 + 260 * r.random(), 3.6) for _ in range(5)], 2036, 50, .4, .16, .3, 1, .1, (78, 60, 44), .2, .75, 3, .8); return dict(rgb=mean_to(rgb, C(186, 156, 114)), h=blur(z, .8), lo=.5, hi=99.5, mid=155)
MUDB = ((98, 74, 52), (128, 100, 71), (156, 125, 91), (180, 149, 112), (202, 174, 138))
def washed_wall(seed, rep, cream, band=.0, amt=88, brick=MUDB, hts=(.10, .125), wds=(.24, .40), warm=(150, 126, 96), mort=(172, 144, 110), big=2):
    """Weathered light render over a wall of bricks: broken-out patches, small chips, a washed-out strip along the foot (band)."""
    X, Y = grid(); pm = n / rep; rgb, z, f, g, v = trowel(seed, rep, cream, .60); vv = np.abs(np.mod(Y / n - .93 + .5, 1) - .5); fl = zs(F(2.7, big, big * 3, seed + 20)) + .26 * zs(F(1.9, 7, 60, seed + 21)) + .10 * zs(F(1.4, 40, 240, seed + 22)); fl = fl - np.percentile(fl, amt); fl = np.maximum(fl, (band * 1.5 - vv / .062 + 1.05 * zs(F(1.9, 1, 9, seed + 23, 1, .6)) + .34 * zs(F(1.9, 10, 60, seed + 24))) * .5) if band else fl; chips = zs(F(1.8, 20, 120, seed + 25)) - 2.7; fl = np.maximum(fl, chips * .5)
    i, e, bu, bv, c = courses(n, [q * pm for q in hts], [q * pm for q in wds], seed + 26, 4, 8); tn = per(i, c, seed + 27); e = e + g * 1.6; m = sstep(2.5, 6, e); rn = 1 - np.exp(-np.maximum(e - 3, 0) / 8); t, br = wash(seed + 28, .50 + (tn - .5) * .42 + f * .05 + g * .04 - (1 - rn) * .08, brick, per(i, c, seed + 29) * 3.14, .6, .035, 60000, (8, 34), (2, 6)); br = lerp(C(*mort) * (1 + .06 * g + .04 * f)[..., None], br, m); bz = m * 2.5 + rn * 2 * m + (tn - .5) * m + zs(t) * .25
    p, rim, sh = hole(fl, .05); wash_ = clip01(blur(p, 30) * 1.7); st = sstep(.2, 2.0, v + .5 * f); rgb = lerp(rgb, rgb * C(*warm) / C(221, 212, 192), np.maximum(wash_ * .75, st * .35)); rgb = lerp(rgb, rgb * 1.06, rim * (1 - p)); rgb = lerp(rgb, br * (1 - .42 * sh)[..., None], p); z = lerp(z + 5.5, bz - 1.5, p); r = rng(seed + 30); return fissure(rgb, z, [(n * r.random(), n * r.random(), 1.57 + r.normal() * .8, 180 + 420 * r.random(), 2.8) for _ in range(8)], seed + 31, 60, .42, .16, .4, 2, .08, (104, 84, 62), .3, .7, 3, .8), f, g
@layer
def mud_plaster():
    """Desert ruins: cream render over mud brick, washed off along the foot of the wall and in holes."""
    (rgb, z), f, g = washed_wall(2041, 3.0, ((164, 150, 128), (192, 179, 157), (213, 202, 182), (229, 220, 203), (241, 235, 221)), 1.0, 93); return dict(rgb=mean_to(rgb, C(203, 187, 160)), h=blur(z, .7), lo=.3, hi=99.7, mid=165)
@layer
def stucco_old():
    """Mediterranean house front: warm beige render, cloudy stains, orange brick where it has fallen off."""
    (rgb, z), f, g = washed_wall(2061, 3.0, ((158, 134, 104), (188, 164, 131), (210, 189, 157), (225, 207, 178), (238, 224, 200)), .0, 95.5, ((124, 78, 56), (150, 100, 74), (174, 122, 92), (194, 145, 113), (212, 170, 138)), (.066, .078), (.22, .30), (150, 122, 90), (178, 154, 122), 1); ve, co = mould(2062, 1.0, 0, 2, 9); rgb = lerp(rgb, rgb * C(156, 134, 104) / C(222, 206, 178), ve * .45); return dict(rgb=mean_to(rgb, C(202, 178, 145)), h=blur(z, .7), lo=.3, hi=99.7, mid=165)
@layer
def terracotta_tiles():
    """Roman roof tiles: round covers over flat pans in rows down the slope, every tile with its own shade of burnt clay."""
    X, Y = grid(); R, K = 7, 12; rh, cw = n / R, n / K; r = rng(2081); f, g = F(2.0, 2, 14, 2082), F(1.6, 12, 110, 2083); u = np.mod(X + F(2.0, 2, 14, 2084) * 1.5, n) / cw; c0 = np.floor(u).astype(int) % K; u = u - np.floor(u); cov = u < .60; pr = np.where(cov, np.sin(np.clip(u / .60, 0, 1) * np.pi), -.42 * np.sin(np.clip((u - .60) / .40, 0, 1) * np.pi)); col = c0 * 2 + cov; jit = (r.normal(size=(R, 2 * K)) * 3.0).astype(np.float32); row = np.floor(Y / rh).astype(int) % R; yy = Y + jit[row, col] - pr * 7 + (cov == 0) * rh * .5; row = np.floor(yy / rh).astype(int) % R; v = (np.mod(yy, rh) / rh).astype(np.float32); i = row * 2 * K + col; tn = per(i, 2 * K * R, 2085); hu = per(i, 2 * K * R, 2086); odd = per(i, 2 * K * R, 2087)
    un = np.exp(-v * rh / 9); lip = np.exp(-(1 - v) * rh / 3); sj = np.exp(-((np.minimum(np.abs(u - .60), np.minimum(u, 1 - u)) * cw) / 2.6) ** 2); base = .50 + (tn - .5) * .46 + pr * .07 - un * .30 - sj * .20 + lip * .04 + f * .04 + g * .03 - (odd < .08) * .16; t, rgb = wash(2088, base, ((78, 40, 28), (122, 66, 44), (160, 94, 63), (188, 122, 85), (212, 156, 116)), 1.57, .25, .028, 80000, (8, 36), (2, 5), tn * 3); rgb = rgb * (1 + (hu - .5)[..., None] * np.array([.10, .03, -.14], np.float32)); rgb = np.where((odd > .96)[..., None], lerp(rgb, C(206, 164, 116) * (.8 + .4 * tn)[..., None], .45), rgb)
    li = sstep(1.0, 2.4, zs(F(2.0, 3, 16, 2089)) + .6 * g); rgb = lerp(rgb, C(168, 154, 122), li * .32); di = sstep(.8, 2.2, zs(F(2.0, 2, 12, 2090)) + .5 * g + .4 * (pr < 0)); rgb = lerp(rgb, rgb * C(120, 108, 92) / C(190, 170, 150), di * .38); z = pr * 11 + v * 10 - sj * 3 + zs(t) * .3; return dict(rgb=mean_to(rgb, C(164, 104, 72)), h=blur(z, .9), lo=.4, hi=99.6)
@layer
def copper_green():
    """Copper sheet of domes and spires: verdigris in soft vertical runs, standing seams, brown patina near the seams."""
    X, Y = grid(); K = 4; cw = n / K; f, g, v = F(2.1, 2, 12, 2101), F(1.6, 12, 110, 2102), zs(F(1.3, 5, 120, 2103, 1, 12)); r = rng(2104); c = np.floor(X / cw).astype(int) % K; u = np.mod(X, cw); d = np.minimum(u, cw - u); yj = (r.random(K) * n)[c]; q = np.mod(Y - yj, n / 2); lap = np.minimum(q, n / 2 - q); tn = r.normal(size=2 * K).astype(np.float32)[c * 2 + (np.floor(np.mod(Y - yj, n) / (n / 2))).astype(int) % 2]; seam = np.exp(-(d / 4.5) ** 2); t, rgb = wash(2105, .52 + f * .055 + g * .03 + v * .055 + tn * .02, ((38, 72, 62), (68, 112, 96), (100, 149, 128), (136, 180, 157), (176, 208, 187)), 1.57, .18, .030, 80000, (14, 70), (2, 6))
    br = clip01(sstep(.6, 2.2, zs(F(1.3, 5, 120, 2106, 1, 9)) + .5 * f + .9 * np.exp(-d / 16))); rgb = lerp(rgb, C(104, 84, 58) * (1 + .08 * g)[..., None], br * .55); pa = sstep(1.0, 2.6, v + .5 * g); rgb = lerp(rgb, C(196, 216, 198), pa * .4); rgb = rgb * (1 - .30 * np.exp(-((d - 7) / 4) ** 2) - .35 * np.exp(-(lap / 2.2) ** 2))[..., None]; rgb = lerp(rgb, rgb * 1.18, seam * .7); z = seam * 12 + np.exp(-(lap / 4) ** 2) * 2 + f * .8 + zs(t) * .15; return dict(rgb=mean_to(rgb, C(106, 146, 126)), h=blur(z, .8), lo=.3, hi=99.7, mid=110)
@layer
def checker_tiles():
    """Old tiled hall floor: pale and mauve-grey squares, worn in the middle of the way, dirty joints, some cracked."""
    X, Y = grid(); K = 4; p = n / K; f, g = F(2.1, 1, 10, 2121), F(1.6, 10, 100, 2122); w1, w2 = X + F(1.8, 6, 60, 2123) * .8, Y + F(1.8, 6, 60, 2124) * .8; ci, cj = np.floor(w1 / p).astype(int) % K, np.floor(w2 / p).astype(int) % K; u, v = np.mod(w1, p), np.mod(w2, p); e = np.minimum(np.minimum(u, p - u), np.minimum(v, p - v)); i = cj * K + ci; tn = per(i, K * K, 2125, 'n'); dk = (ci + cj) % 2 == 1; vein = zs(F(1.8, 5, 60, 2126, .8, 1.4)); base = .55 + tn * .035 + f * .05 + g * .03 + vein * .03 - np.exp(-e / 14) * .05; t, a = wash(2127, base, ((138, 126, 108), (166, 154, 135), (190, 179, 160), (208, 199, 181), (224, 217, 202)), per(i, K * K, 2128) * 3.14, .7, .025); b = gmap(clip01(t), [(0, (62, 54, 55)), (.25, (86, 76, 77)), (.5, (110, 99, 99)), (.75, (134, 122, 121)), (1, (160, 149, 146))])
    rgb = np.where(dk[..., None], b, a); wr = sstep(.2, 2.0, zs(F(2.2, 1, 8, 2129)) + .4 * g); rgb = lerp(rgb, C(166, 154, 138), wr * .38); du = sstep(.9, 2.4, zs(F(1.9, 3, 18, 2130)) + .5 * g); rgb = lerp(rgb, C(118, 104, 84), du * .40); z = 4 + tn * .5 + zs(t) * .1 + sstep(0, 6, e); r = rng(2131); rgb, z = fissure(rgb, z, [(n * r.random(), n * r.random(), r.random() * 6.28, 120 + 300 * r.random(), 2.6) for _ in range(8)], 2132, 60, .35, .12, .45, 2, .15, (64, 55, 46), .25, .7, 2, .85); j = 1 - sstep(1.6, 4.2, e); rgb = lerp(rgb, C(74, 64, 53) * (1 + .1 * g)[..., None], j); return dict(rgb=mean_to(rgb, C(150, 139, 126)), h=lerp(z, 0 * z, j), lo=.3, hi=99.7, mid=165)
def peeling(seed, paint_, under=((150, 142, 126), (178, 170, 153), (200, 193, 177), (218, 212, 198), (232, 228, 217)), amt=78, moss=.0):
    """Painted wall of a derelict room: paint in quiet clouds, flaking off to pale plaster in ragged islands with curled borders."""
    X, Y = grid(); rgb, z, f, g, v = trowel(seed, 3.0, under, .55); fl = zs(F(2.3, 2, 9, seed + 20)) + .55 * zs(F(1.6, 9, 70, seed + 21)) + .30 * zs(F(1.1, 50, 300, seed + 22)); fl = fl - np.percentile(fl, amt); i, e, dx, dy, c = cells(n, 46, seed + 23, 1, 1, .25); fl = fl + (per(i, c, seed + 24) - .5) * .55; q = zs(F(2.2, 2, 10, seed + 25)); t, pa = wash(seed + 26, .52 + q * .07 + g * .03 + v * .02, paint_, 1.57, .5, .025); p, rim, sh = hole(fl, .035); pa = lerp(pa, pa * C(236, 226, 206) / C(214, 214, 214), sstep(.6, 2.0, zs(F(1.2, 5, 120, seed + 27, 1, 10)) + .4 * q) * .35)
    ed = np.exp(-((fl + .05) / .05) ** 2); pa = lerp(pa, pa * 1.22 + .03, ed * .7); out = lerp(pa, rgb * (1 - .40 * sh)[..., None], p); z = lerp(z * .4 + 5 + ed * 1.6, z * .4 + 1.5, p)
    if moss: ms = sstep(.3, 2.2, 1.9 * np.exp(-(n - Y) / 120) + 1.9 * np.exp(-Y / 40) * .6 + .8 * zs(F(1.9, 4, 30, seed + 28)) + .4 * g - .6); out = lerp(out, C(58, 60, 34) * (1 + .12 * g)[..., None], ms * moss)
    r = rng(seed + 29); return fissure(out, z, [(n * r.random(), n * r.random(), 1.57 + r.normal() * .8, 240 + 520 * r.random(), 4.4) for _ in range(5)], seed + 30, 66, .44, .18, .5, 3, .15, (48, 44, 38), .4, .8, 5, .9)
@layer
def peeling_green():
    """Derelict room, grey-green oil paint."""
    rgb, z = peeling(2141, ((44, 50, 38), (66, 73, 56), (88, 95, 74), (108, 115, 92), (134, 140, 116)), amt=84, moss=.75); return dict(rgb=mean_to(rgb, C(104, 106, 86)), h=blur(z, .6), lo=.3, hi=99.7, mid=150)
@layer
def peeling_blue():
    """Derelict room, blue-grey oil paint with large white bare patches."""
    rgb, z = peeling(2161, ((40, 50, 60), (60, 74, 86), (80, 96, 109), (101, 118, 130), (128, 144, 154)), amt=72, moss=.25); return dict(rgb=mean_to(rgb, C(116, 124, 128)), h=blur(z, .6), lo=.3, hi=99.7, mid=150)
@layer
def plywood_warm():
    """Tunnel lining: sheets of warm plywood with broad flame grain, butt joints, screw heads, soil stains."""
    X, Y = grid(); K = 2; cw = n / K; c = np.floor(X / cw).astype(int) % K; u = np.mod(X, cw); yj = np.array([.0, .5])[c] * n; q = np.mod(Y - yj, n); e = np.minimum(np.minimum(u, cw - u), np.minimum(q, n - q)); f, g = F(2.1, 2, 12, 2181), F(1.6, 12, 110, 2182); r = rng(2183); off = np.array([0, 377])[c]; h1 = sample(F(2.6, 1, 5, 2184, 2.2, .55), X + off, Y + off * .7); h2 = sample(F(1.6, 6, 60, 2185, 2.4, .22), X + off, Y); ph1 = h1 * 3.4 + h2 * .22; ring = .5 + .5 * np.sin(ph1 * 6.283); fib = zs(F(.9, 30, 420, 2186, 1, 22)); tn = np.array([.02, -.02], np.float32)[c]; t, rgb = wash(2187, .54 + tn + (ring ** 1.5 - .4) * .13 + fib * .014 + f * .03, ((132, 88, 52), (164, 114, 70), (190, 140, 91), (210, 164, 115), (227, 189, 142)), 1.57, .06, .018, 90000, (20, 90), (1.6, 4))
    du = sstep(.6, 2.2, zs(F(2.0, 2, 14, 2188)) + .5 * g); rgb = lerp(rgb, rgb * C(176, 158, 134) / C(214, 204, 190), du * .5); hd = [((k + a) * cw, (yj_ * n + b * n) % n) for k, yj_ in ((0, 0), (1, .5)) for a in (.035, .5, .965) for b in (.03, .27, .5, .73, .97)]; sc = segs(n, [[x, y, x + .1, y, 5, 5, 1, 1] for x, y in hd], .7); rgb = lerp(rgb, C(92, 74, 56), sc * .85); j = 1 - sstep(1.4, 3.6, e); rgb = rgb * (1 - .14 * np.exp(-e / 9))[..., None]; rgb = lerp(rgb, C(58, 42, 29), j); z = lerp(3 + ring * .35 + zs(t) * .1 + tn * 20 - sc * 1.2, 0 * X, j); return dict(rgb=mean_to(rgb, C(186, 140, 94)), h=z, lo=.3, hi=99.7, mid=165)
@layer
def roof_terrace():
    """Flat roof or courtyard paved with half-metre tiles in mixed grey, beige and brown, thin dark joints, drifted dust."""
    X, Y = grid(); K = 6; p = n / K; f, g = F(2.1, 1, 10, 2241), F(1.6, 10, 100, 2242); w1, w2 = X + F(1.8, 6, 60, 2243) * .9, Y + F(1.8, 6, 60, 2244) * .9; ci, cj = np.floor(w1 / p).astype(int) % K, np.floor(w2 / p).astype(int) % K; u, v = np.mod(w1, p), np.mod(w2, p); e = np.minimum(np.minimum(u, p - u), np.minimum(v, p - v)); i = cj * K + ci; r = rng(2245); pal = np.array([(176, 164, 144), (190, 178, 156), (168, 158, 142), (154, 146, 134), (164, 148, 124), (146, 128, 104), (182, 172, 156), (138, 130, 120), (198, 186, 164)], np.float32) / 255; k = r.integers(0, len(pal), K * K); tn = per(i, K * K, 2246, 'n'); t, w = wash(2247, .52 + tn * .025 + f * .045 + g * .03 - np.exp(-e / 12) * .04, ((104, 104, 104), (134, 134, 134), (162, 162, 162), (190, 190, 190), (218, 218, 218)), per(i, K * K, 2248) * 3.14, .7, .022); rgb = pal[k][i] * (w[..., :1] / .635)
    du = sstep(.3, 2.2, zs(F(2.1, 1, 9, 2249)) + .4 * g); rgb = lerp(rgb, C(198, 178, 146), du * .42); st = sstep(1.0, 2.4, zs(F(2.0, 2, 12, 2250)) + .4 * g); rgb = lerp(rgb, rgb * .72, st * .5); z = 4 + tn * .5 + zs(t) * .1 + sstep(0, 6, e); rgb, z = fissure(rgb, z, [(n * r.random(), n * r.random(), r.random() * 6.28, 90 + 200 * r.random(), 2.6) for _ in range(6)], 2251, 50, .35, .12, .4, 2, .12, (84, 72, 58), .25, .7, 2, .8); j = 1 - sstep(1.8, 4.6, e); rgb = lerp(rgb, C(92, 80, 64) * (1 + .1 * g)[..., None], j * .92); return dict(rgb=mean_to(rgb, C(166, 154, 134)), h=lerp(z, 0 * z, j), lo=.3, hi=99.7, mid=165)

# --- wood ----------------------------------------------------------------------------------------------------------------
def nails(rgb, h, count, seed, ys, col=(70, 62, 56), rust=0.5, size=4.0, len_=46):
    r = rng(seed); bw = n / count; pts = [((c + q) * bw + r.normal() * 1.5, y + r.normal() * 3) for c in range(count) for y in ys for q in (0.26, 0.74)]; m = segs(n, [[x, y, x + .1, y, size, size, 1, 1] for x, y in pts]); st = clip01(streak(m, len_, seed + 1)); rgb = lerp(rgb, rgb * C(150, 104, 74) / C(225, 225, 225), st * rust); rgb = lerp(rgb, C(*col), m * 0.9); return rgb, h - m * 1.2
def planks(count, seed, ramp, tone=.30, grain=.030, gap=2.6, butt=.5, knots=1.0, vary=.16, hue=.035, soft=.10, len_=(24, 110)):
    """Vertical boards in quiet tones: soft lengthwise grain bent around a few knots, thin dark gaps, some butt joints. Returns colour, height, gap mask, distance to the edge, board number, distance from the board end, soft fields."""
    X, Y = grid(); r = rng(seed); w = 1 + (r.random(count) - .5) * 2 * vary; ed = np.concatenate([[0], np.cumsum(w / w.sum() * n)]); xx = np.mod(X + F(2.6, 1, 7, seed + 1, 1, .5) * 1.0, n); b = np.clip(np.searchsorted(ed, xx, 'right') - 1, 0, count - 1); u = (xx - ed[b]).astype(np.float32); bw = (ed[b + 1] - ed[b]).astype(np.float32); yj = (r.random(count) * n)[b]; has = (r.random(count) < butt)[b]; q = np.mod(Y - yj, n); end = np.where(has, np.minimum(q, n - q), 1e3).astype(np.float32); half = has & (q > n * .0); e = np.minimum(np.minimum(u, bw - u), end)
    f, g = F(2.1, 2, 12, seed + 2), F(1.6, 12, 110, seed + 3); off = (r.random(count) * 977)[b]; dis = np.zeros((n, n), np.float32); kn = dis.copy()
    for k in range(r.poisson(count * .8 * knots)):
        c = r.integers(count); x = ed[c] + (ed[c + 1] - ed[c]) * (.25 + .5 * r.random()); y = r.random() * n; s_ = 3 + 4.5 * r.random(); dx, dy = np.mod(xx - x + n / 2, n) - n / 2, np.mod(Y - y + n / 2, n) - n / 2; m = b == c; dis += np.where(m, np.sign(dx) * s_ * 1.6 * np.exp(-np.abs(dx) / (s_ * 2)) * np.exp(-(dy / (s_ * 6)) ** 2), 0); kn = np.maximum(kn, np.where(m, 1 - sstep(s_ * .6, s_ * 1.15, np.hypot(dx, dy * .75)), 0))
    lon = sample(F(1.4, 8, 180, seed + 4, 1, 16), xx - dis + off * 3.1, Y + off); cat = sample(F(2.6, 1, 5, seed + 5, 2.0, .6), xx * 1.0 + off * 5.7, Y + off * 1.7); ring = np.sin((u - bw / 2 - dis) ** 2 / bw * .09 + cat * 5.0) * (np.abs(u - bw / 2) < bw); tn = (r.random(count) - .5)[b].astype(np.float32); base = .54 + tn * tone + lon * grain + ring * grain * .55 + f * .030 + g * .016 - kn * .22; t, rgb = wash(seed + 6, base, ramp, 1.57, .03, .018, 90000, len_, (1.6, 4.2), tn * 9)
    rgb = rgb * (1 + warmcool(r, count, hue)[b]); gm = 1 - sstep(gap * .45, gap, e); rgb = rgb * (1 - soft * np.exp(-e / 5))[..., None]; z = 3 + (r.normal(size=count) * .7)[b] + lon * .16 + (1 - np.exp(-e / 4)) * .9 - kn * .3; return rgb, z, gm, e, b, end, f, g, u, bw
def nailed(rgb, z, count, seed, ys, e, amt=.7, rust=.35):
    """Rows of nail heads with a faint rust tail."""
    r = rng(seed); bw = n / count; pts = [((c + q) * bw + r.normal() * 2, y + r.normal() * 3) for c in range(count) for y in ys for q in (.30, .72) if r.random() < .85]; m = segs(n, [[x, y, x + .1, y, 3.4, 3.4, 1, 1] for x, y in pts], .8); st = clip01(streak(clip01(m), 34, seed + 1)); rgb = lerp(rgb, rgb * C(168, 128, 98) / C(225, 225, 225), st * rust); return lerp(rgb, rgb * .42, clip01(m) * amt), z - clip01(m) * .6
@layer
def wood_paint():
    """Painted boards: each board one quiet tone, thin dark gaps, paint chipped off along some edges and board ends."""
    rgb, z, gm, e, b, end, f, g, u, bw = planks(15, 441, ((138, 137, 133), (168, 167, 163), (194, 193, 189), (213, 212, 208), (229, 228, 224)), .24, .016, 2.4, .35, .4, .14, .010, .10); wd, wz, *_ = planks(15, 441, ((86, 74, 62), (112, 98, 82), (138, 122, 103), (160, 144, 124), (182, 167, 147)), .24, .035, 2.4, .35, .4, .14, .02, .10); s = zs(F(1.2, 5, 140, 442, 1, 14)); ls = zs(F(2.0, 3, 20, 443)) * .8 + .5 * zs(F(1.4, 12, 160, 444, 1, 5)) + 1.0 * np.exp(-e / 3.5) + .9 * np.exp(-end / 14); p, rim, sh = hole(ls - 2.35, .05); rgb = lerp(rgb, rgb * C(168, 158, 138) / C(213, 212, 208), sstep(.5, 2.3, s + .6 * f) * .45); rgb = lerp(rgb, wd * (1 - .25 * sh)[..., None], p); z = z + (1 - p) * .5
    rgb, z = nailed(rgb, z, 15, 445, (170, 690), e, .5, .3); rgb = lerp(rgb, C(70, 64, 57), gm * .9); return dict(rgb=mean_to(rgb, C(203, 201, 196)), h=lerp(z, 0 * z, gm), lo=.3, hi=99.7, mid=165)
@layer
def wood_old():
    """Weathered grey-brown boards: quiet tones, soft grain, silvered patches, thin dark gaps, nails."""
    rgb, z, gm, e, b, end, f, g, u, bw = planks(14, 431, ((74, 63, 52), (105, 91, 75), (134, 118, 99), (159, 143, 122), (184, 169, 148)), .42, .040, 3.0, .6, 1.0, .18, .035, .14); s = zs(F(1.2, 5, 140, 432, 1, 14)); gy = sstep(-.2, 2.0, zs(F(2.0, 2, 12, 433)) + .5 * s); L = lum(rgb)[..., None]; rgb = lerp(rgb, L * np.array([1.03, 1.0, .95], np.float32), gy * .6); rgb = lerp(rgb, rgb * C(120, 102, 80) / C(159, 143, 122), sstep(.7, 2.4, s - .3 * f) * .5); rgb, z = nailed(rgb, z, 14, 434, (150, 660), e, .7, .45); rgb = lerp(rgb, C(40, 33, 26), gm * .92); return dict(rgb=mean_to(rgb, C(135, 119, 99)), h=lerp(z, 0 * z, gm), lo=.3, hi=99.7, mid=165)
@layer
def wood_new():
    """Fresh sawn timber laid level: warm boards with soft flame grain, knots, thin gaps."""
    rgb, z, gm, e, b, end, f, g, u, bw = planks(10, 451, ((132, 96, 58), (162, 123, 78), (190, 150, 101), (211, 175, 127), (229, 199, 155)), .26, .040, 2.8, .5, 1.4, .10, .025, .10); du = sstep(.6, 2.2, zs(F(2.0, 2, 14, 452)) + .4 * g); rgb = lerp(rgb, rgb * C(168, 150, 122) / C(211, 190, 160), du * .5); rgb, z = nailed(rgb, z, 10, 453, (140, 640), e, .6, .2); rgb = lerp(rgb, C(66, 47, 30), gm * .92); z = lerp(z, 0 * z, gm); return dict(rgb=mean_to(rgb, C(184, 147, 100)).transpose(1, 0, 2).copy(), h=z.T.copy(), lo=.3, hi=99.7, mid=165)
@layer
def floor_wood():
    """Old floorboards: brown stain worn pale in the middle of the room, thin gaps."""
    rgb, z, gm, e, b, end, f, g, u, bw = planks(16, 461, ((76, 57, 42), (103, 80, 60), (131, 105, 81), (157, 129, 102), (182, 155, 127)), .30, .034, 2.0, .9, .8, .10, .02, .10); wr = sstep(-.1, 2.0, zs(F(2.3, 1, 8, 462)) + .3 * g); rgb = lerp(rgb, lum(rgb)[..., None] * np.array([1.10, 1.02, .88], np.float32) * 1.10, wr * .5); du = sstep(1.0, 2.5, zs(F(1.9, 3, 18, 463)) + .5 * g); rgb = lerp(rgb, C(150, 136, 114), du * .4); rgb = lerp(rgb, C(44, 30, 20), gm * .9); z = lerp(z, 0 * z, gm); return dict(rgb=mean_to(rgb, C(140, 113, 87)).transpose(1, 0, 2).copy(), h=z.T.copy(), lo=.3, hi=99.7, mid=165)
@layer
def duckboard():
    """Trench gratings: worn slats across the way with wide muddy gaps, trodden earth on the wood."""
    k = 11; rgb, z, gm, e, b, end, f, g, u, bw = planks(k, 472, ((66, 51, 37), (96, 76, 56), (126, 103, 77), (150, 126, 97), (174, 150, 119)), .34, .040, 2.6, .0, .6, .08, .03, .16); gp = 1 - sstep(6, 9, e + F(1.8, 8, 90, 473) * .8 - (rng(474).random(k) * 2.5)[b]); md, mz = zs(F(1.9, 6, 50, 475)), lumps(n, n / 1.6, 476, (.07, .04), (90, 260), .2, .4, .6)[0]; _, mc = wash(477, .45 + md * .05 + zs(mz) * .06, ((40, 32, 25), (58, 47, 37), (77, 63, 50), (96, 80, 64), (116, 99, 80)), .5, 1.2, .04, 40000, (6, 24), (2, 5)); ms = sstep(-.6, 2.4, zs(F(2.4, 1, 7, 478)) + .28 * zs(F(1.9, 8, 60, 479)) + .8 * np.exp(-e / 14)) * (1 - gp); rgb = lerp(rgb, mc * 1.30, ms * .72)
    z = z * 1.2 + 9 + ms * (1.0 + .3 * md); rgb, z = nailed(rgb, z, k, 480, (.10 * n, .60 * n), e, .7 , .2); rgb = lerp(rgb, mc * .82, gp); z = lerp(z, 1.5 + md * .5 + zs(mz) * .8, gp); return dict(rgb=mean_to(rgb, C(112, 91, 68)), h=blur(z, .9), lo=.3, hi=99.7, mid=150)

# --- roofs ----------------------------------------------------------------------------------------------------------------

@layer
def roof_patched():
    """Hall roof mended for decades: small overlapping sheets in faded rust, brown, grey-green, beige and steel, streaked down the slope."""
    pm = n / 3.0; i, e, u, v, c = courses(n, (.40 * pm, .52 * pm), (.62 * pm, 1.10 * pm), 2201, 1.4, 1); f, g = F(2.0, 2, 12, 2202), F(1.6, 12, 110, 2203); r = rng(2204); pal = np.array([(112, 94, 80), (122, 104, 88), (104, 94, 83), (118, 109, 97), (110, 109, 100), (118, 118, 108), (134, 126, 112), (142, 134, 119), (126, 123, 117), (112, 112, 109), (138, 108, 84), (98, 87, 76), (108, 102, 93)], np.float32) / 255; k = r.integers(0, len(pal), c); tn = per(i, c, 2205); s = zs(F(1.2, 6, 140, 2206, 1, 9)); t, w = wash(2207, .52 + (tn - .5) * .13 + f * .05 + g * .03 + s * .05 + v * .03, ((92, 92, 92), (126, 126, 126), (160, 160, 160), (192, 192, 192), (224, 224, 224)), 1.57, .18, .03, 80000, (12, 60), (2, 6), per(i, c, 2208) * 5); rgb = pal[k][i] * (w[..., :1] / .627)
    ru = sstep(.6, 2.4, zs(F(1.6, 4, 40, 2209, 1, 4)) + .5 * s + .6 * np.exp(-e / 12)); rgb = lerp(rgb, C(112, 80, 60) * (1 + .1 * g)[..., None], ru * .38); hd = .46 * pm; lo_ = np.exp(-((1 - v) * .5 * hd / 3.0) ** 2); up = np.exp(-((1 + v) * .5 * hd / 6.0)); sd = np.exp(-(e / 1.8) ** 2); rgb = rgb * (1 - .40 * up - .22 * sd)[..., None]; rgb = lerp(rgb, rgb * 1.25 + .02, lo_ * .4); z = per(i, c, 2210) * 4 + (v + 1) * 3 + u * per(i, c, 2211, 'n') * .8 + f * .5 + zs(t) * .1; return dict(rgb=mean_to(rgb, C(121, 107, 91)), h=blur(z, .7), lo=.3, hi=99.7)
@layer
def roof_snow():
    """Snow on a roof: one smooth cushion with faint wind relief, slightly sagged towards the eaves, a few broad dents, fine crust. RELIEF .10 = full range of the height."""
    f, g, w = F(2.6, 1, 5, 2223), F(2.2, 5, 22, 2224), F(2.4, 4, 14, 2221, .5, 1.8); d = zs(F(2.6, 3, 8, 2222)); dent = sstep(1.0, 2.4, d); fine = F(1.6, 40, 300, 2226); z = f * .9 + g * .30 + w * .42 - dent * .9 + fine * .035
    t, rgb = wash(2225, .66 + f * .025 + g * .018 + w * .018 - dent * .05, ((178, 187, 203), (202, 207, 217), (222, 224, 229), (236, 236, 238), (247, 246, 245)), .5, .8, .010, 60000, (12, 60), (3, 9)); rgb = rgb * (1 + .012 * fine)[..., None]
    return dict(rgb=mean_to(rgb, C(224, 226, 231)), h=z, amp=.42)
def sheets(seed, K, rows, seamw=2.2):
    """Columns of long sheets down the slope with staggered overlaps. Returns column offset, distance to the seam, overlap position v (0 = just below an overlap), tone per sheet."""
    X, Y = grid(); cw = n / K; wb = F(2.0, 2, 14, seed) * 1.0; xx = np.mod(X + wb, n); c = np.floor(xx / cw).astype(int) % K; u = np.mod(xx, cw); r = rng(seed + 1); yj = (r.random(K) * n / rows)[c]; q = np.mod(Y - yj + F(2.0, 2, 14, seed + 2) * 1.2, n); v = np.mod(q, n / rows); k = c * rows + np.floor(q / (n / rows)).astype(int) % rows; return X, Y, xx, u, np.minimum(u, cw - u), v, per(k, K * rows, seed + 3, 'n'), k
@layer
def roof_slate():
    """Village roof: long fibre-cement sheets with broad soft ribs down the slope, a seam every metre, fine even grain, a few rust and lichen specks."""
    X, Y, xx, u, d, v, tn, k = sheets(501, 3, 2); f, g, fi, s = F(2.1, 2, 12, 504), F(1.6, 12, 110, 505), zs(F(.9, 80, 500, 506)), zs(F(1.2, 5, 140, 507, 1, 14)); wave = np.cos(xx / n * 6.2832 * 6 + np.pi); seam = np.exp(-(d / 2.0) ** 2) * sstep(-1.6, .2, zs(F(1.4, 4, 90, 508))); un = np.exp(-v / 5) * sstep(-1.2, .6, F(1.5, 6, 80, 509)); t, rgb = wash(510, .56 + wave * .045 + f * .040 + g * .020 + fi * .018 + s * .022 + tn * .025, ((120, 116, 109), (152, 148, 141), (181, 177, 170), (203, 200, 193), (221, 218, 212)), 1.57, .25, .025, 80000, (8, 40), (2, 5))
    rgb = rgb * (1 - .52 * seam - .34 * un)[..., None]; di = sstep(.4, 2.2, zs(F(2.1, 2, 12, 511)) + .5 * s - .3 * wave); rgb = lerp(rgb, rgb * C(156, 148, 130) / C(203, 200, 193), di * .5); sp = segs(n, [[x, y, x + r1, y + l_, w, w * .5, 1, .4] for x, y, r1, l_, w in zip(*(lambda r: (np.concatenate([r.integers(0, 3, 26) * n / 3 + r.normal(size=26) * 9, r.random(24) * n]), r.random(50) * n, r.normal(size=50) * 1.5, 4 + 14 * r.random(50), 2 + 3 * r.random(50)))(rng(512)))], .8); rgb = lerp(rgb, C(172, 108, 74), clip01(sp) * .55); li = sstep(1.5, 2.6, zs(F(2.0, 4, 20, 513)) + .8 * g); rgb = lerp(rgb, C(176, 174, 146), li * .4); return dict(rgb=mean_to(rgb, C(187, 184, 177)), h=blur(wave * 3 - seam * 2.4 - un * 1.2 + (v / n) * 1.6 + zs(t) * .08, .9), lo=.2, hi=99.8, amp=.75)
@layer
def roof_tile():
    """Clay pantiles in quiet rows, every tile with its own shade, soft dirt in the channels."""
    X, Y = grid(); R, K = 9, 12; rh, cw = n / R, n / K; r = rng(521); f, g = F(2.0, 2, 14, 522), F(1.6, 12, 110, 523); c0 = np.floor(X / cw).astype(int) % K; u = np.mod(X, cw) / cw; pr = np.where(u < .44, np.sin(np.clip(u / .44, 0, 1) * np.pi), -.45 * np.sin(np.clip((u - .44) / .56, 0, 1) * np.pi)); jit = (r.normal(size=(R, K)) * 1.6).astype(np.float32); row = np.floor(Y / rh).astype(int) % R; yy = Y + jit[row, c0] - pr * 4; row = np.floor(yy / rh).astype(int) % R; v = (np.mod(yy, rh) / rh).astype(np.float32); i = row * K + c0; tn, hu, od = per(i, R * K, 524), per(i, R * K, 525), per(i, R * K, 526); un = np.exp(-v * rh / 8); sj = np.exp(-((np.minimum(u, 1 - u) * cw) / 1.8) ** 2); lip = np.exp(-(1 - v) * rh / 3)
    t, rgb = wash(527, .56 + (tn - .5) * .34 + pr * .05 - un * .34 - sj * .14 + lip * .04 + f * .035 + g * .025 - (od < .08) * .12, ((112, 107, 101), (150, 145, 138), (184, 179, 172), (208, 203, 197), (227, 223, 217)), 1.57, .25, .025, 80000, (8, 32), (2, 5), tn * 3); rgb = rgb * (1 + (hu - .5)[..., None] * np.array([.06, .0, -.07], np.float32)); di = sstep(.5, 2.2, zs(F(2.1, 2, 12, 528)) + .5 * g + .5 * (pr < 0)); rgb = lerp(rgb, rgb * C(150, 142, 124) / C(208, 203, 197), di * .5); mo = sstep(1.7, 2.9, zs(F(2.3, 3, 14, 529)) + .3 * g + .5 * un); rgb = lerp(rgb, C(108, 110, 72), mo * .5); return dict(rgb=mean_to(rgb, C(196, 190, 183)), h=blur(pr * 5.5 + v * 11 - sj * 2 + zs(t) * .15, .9), lo=.3, hi=99.7, amp=.7)
@layer
def roof_metal():
    """Sheet-metal roof with crisp standing seams every half metre, slightly buckled, soft runs of dirt and a little rust."""
    X, Y, xx, u, d, v, tn, k = sheets(531, 6, 1); f, g, s = F(2.2, 1, 9, 534), F(1.6, 12, 110, 535), zs(F(1.2, 5, 140, 536, 1, 14)); can = F(2.8, 2, 8, 537, 1, 1.6); seam = np.exp(-(d / 3.6) ** 2); sd = np.exp(-((u - 9) / 5) ** 2); lap = np.exp(-(np.minimum(v, n - v) / 2.0) ** 2) * (d > 4); t, rgb = wash(538, .60 + f * .030 + can * .022 + g * .012 + s * .024 + tn * .022, ((134, 133, 130), (164, 163, 160), (190, 189, 186), (210, 209, 206), (227, 226, 223)), 1.57, .12, .018, 80000, (14, 70), (2, 6))
    di = sstep(.4, 2.2, s + .7 * f + .9 * np.exp(-d / 14)); rgb = lerp(rgb, rgb * C(152, 143, 126) / C(210, 209, 206), di * .5); ru = sstep(2.1, 3.6, zs(F(1.7, 4, 40, 539, 1, 3)) + .6 * s + 1.0 * np.exp(-d / 10) + 1.1 * lap); rgb = lerp(rgb, C(142, 96, 68), ru * .55); rgb = rgb * (1 - .30 * sd - .30 * lap)[..., None]; rgb = lerp(rgb, rgb * 1.16, seam * .8); return dict(rgb=mean_to(rgb, C(202, 201, 197)), h=blur(seam * 12 + lap * 1.5 + can * 1.2 + zs(t) * .05, .8), lo=.2, hi=99.8, mid=106)
@layer
def roof_bitumen():
    """Old flat roof: charcoal felt in cracked plates, broad cushions of olive moss with soft borders, pale dust, a few newer strips."""
    pm = n / 6.0; X, Y = grid(); f, g = F(2.2, 2, 10, 551), F(1.6, 12, 110, 552); i, e, dx, dy, c = cells(n, 1.25 * pm, 553, 1.25, .9, .13, .9); tn = per(i, c, 554); jag = F(1.6, 30, 200, 555) * 1.1; op = sstep(-.5, .9, zs(F(1.9, 3, 14, 556))); ck = (1 - sstep(1.2, 4.6, e + jag)) * op; r = rng(557); c2, _ = rifts(n, [(r.random() * n, r.random() * n, r.random() * 6.28, 120 + 300 * r.random(), 3.2) for _ in range(16)], 558, 34, .5, .2, .5, 2, soft=.8); ck = np.maximum(ck, clip01(c2) * .85); cr = G.crumple(n, 14, 60, 559, .1, .4)
    t, rgb = wash(560, .48 + (tn - .5) * .24 + f * .06 + g * .035 + cr * .02, ((44, 41, 39), (66, 62, 58), (88, 83, 77), (112, 106, 98), (142, 135, 124)), F(2, 2, 9, 561) * 1.5, .8, .035, 70000, (8, 40), (2, 6), tn * 3); w1, w2 = F(1.9, 3, 40, 562) * 3, F(1.9, 3, 40, 563) * 3
    for x, y, w, l, m_ in ((.22, .30, .46, .15, .80), (.72, .66, .15, .52, 1.16)):
        q = np.maximum(np.abs(np.mod(X - x * n + n / 2, n) - n / 2 + w1) - w * n / 2, np.abs(np.mod(Y - y * n + n / 2, n) - n / 2 + w2) - l * n / 2); m = 1 - sstep(-2.5, 2.5, q); rgb = rgb * (1 + (m_ - 1) * m * .8)[..., None]; rgb = rgb * (1 - .35 * np.exp(-(q / 3.0) ** 2) * sstep(-1, .5, g))[..., None]; ck = ck * (1 - m * .8)
    du = sstep(.7, 2.2, zs(F(2.2, 2, 9, 564)) + .4 * g); rgb = lerp(rgb, C(138, 129, 113), du * .45); rgb = lerp(rgb, C(22, 20, 19), clip01(ck) * .88); mf = zs(F(2.4, 2, 8, 565)) + .42 * zs(F(1.8, 9, 60, 566)) + .14 * zs(F(1.2, 50, 300, 567)) + .5 * ck; mo = sstep(.62, 1.05, mf); mt = clip01(.45 + .20 * zs(F(1.8, 9, 90, 568)) + .16 * (mf - 1)); _, mc = wash(569, mt, ((38, 44, 19), (57, 66, 25), (76, 87, 33), (97, 107, 45), (122, 128, 64)), 0, 3.0, .06, 50000, (4, 14), (2, 5)); rgb = rgb * (1 - .30 * clip01(blur(mo, 6) - mo))[..., None]; rgb = lerp(rgb, mc, mo * .92)
    z = (tn - .5) * 1.6 + cr * .25 - ck * 3.2 + mo * (1.6 + mt * 2.6) + zs(t) * .12; return dict(rgb=mean_to(rgb, C(70, 67, 54)), h=blur(z, .8), lo=.3, hi=99.7, mid=120)
@layer
def corrugated():
    """Corrugated steel: even waves, long sheets with overlaps, soft vertical dirt, rust growing from the overlaps and screws."""
    X, Y, xx, u, d, v, tn, k = sheets(571, 3, 1); f, g, s = F(2.1, 2, 12, 574), F(1.6, 12, 110, 575), zs(F(1.2, 5, 140, 576, 1, 14)); wave = np.cos(xx / n * 6.2832 * 24 + F(2.6, 2, 8, 577) * .25); seam = np.exp(-(d / 1.8) ** 2); up = np.exp(-v / 7); dn = np.exp(-(n - v) / 3); t, rgb = wash(578, .58 + wave * .040 + f * .030 + g * .014 + s * .024 + tn * .030 - up * .10, ((126, 125, 122), (158, 157, 154), (186, 185, 182), (208, 207, 204), (226, 225, 222)), 1.57, .10, .018, 80000, (14, 60), (1.6, 4)); di = sstep(.4, 2.2, s + .7 * f - .35 * wave); rgb = lerp(rgb, rgb * C(150, 139, 120) / C(208, 207, 204), di * .5)
    hd = [((q + .5) / 24 * n, (y_ * n) % n) for q in range(0, 24, 3) for y_ in (.08, .42, .75)]; sc = segs(n, [[x, y, x + .1, y, 5, 5, 1, 1] for x, y in hd], .8); dr = clip01(streak(clip01(sc), 60, 579)); rq = zs(F(2.5, 1, 8, 580, 1, 1.3)); ru = sstep(1.5, 2.6, rq + .40 * zs(F(1.7, 10, 80, 581, 1, 1.5)) + 1.3 * np.exp(-v / 26) + .3 * s); rl = sstep(.4, 1.9, rq + .3 * g + .6 * np.exp(-v / 60)); rgb = lerp(rgb, rgb * C(196, 164, 134) / C(208, 207, 204), rl * .35 + dr * .5); rgb = lerp(rgb, C(134, 86, 57) * (1 + .10 * g + .10 * wave)[..., None], ru * .70); rgb = lerp(rgb, C(104, 86, 72), sc * .8); rgb = rgb * (1 - .40 * seam)[..., None]; return dict(rgb=mean_to(rgb, C(196, 190, 181)), h=blur(wave * 6 + dn * 1.5 - seam * 2 + f * .4, .8), lo=.2, hi=99.8, amp=.42)
# --- cloth, metal, rubble, floors: calm versions ---
def blocks(n, x, y, a, b, c, z0, seed, tilt=.35, cuts=2, base=None, yaw=None):
    """Splat of tilted broken boxes (half sizes a, b, c in px). Returns height, piece number (-1 = none), local coordinates, order."""
    r = rng(seed); k = len(x); yw = r.random(k) * 6.283 if yaw is None else yaw; t1, t2 = r.normal(size=k) * tilt, r.normal(size=k) * tilt; cy, sy, c1, s1, c2, s2 = np.cos(yw), np.sin(yw), np.cos(t1), np.sin(t1), np.cos(t2), np.sin(t2); Z = np.zeros(k); ax = [np.stack([cy * c2 + sy * s1 * s2, sy * c2 - cy * s1 * s2, -c1 * s2], -1), np.stack([-sy * c1, cy * c1, s1], -1), np.stack([cy * s2 - sy * s1 * c2, sy * s2 + cy * s1 * c2, c1 * c2], -1)]
    rad = np.hypot(a, b) / 1.25; PL = np.zeros((k, 6 + cuts, 4), np.float32)
    for q, (v, hf) in enumerate(zip(ax, (a, b, c))): PL[:, q * 2, :3] = v; PL[:, q * 2, 3] = hf / rad; PL[:, q * 2 + 1, :3] = -v; PL[:, q * 2 + 1, 3] = hf / rad
    for q in range(cuts): w = r.random(k) * 6.283; up = r.random(k) * .5; h = np.sqrt(1 - up * up); PL[:, 6 + q] = np.stack([np.cos(w) * h, np.sin(w) * h, up, .62 + .5 * r.random(k)], -1)
    P = np.stack([x, y, z0, rad, np.ones(k), np.ones(k), np.ones(k)], -1).astype(np.float32); o = np.argsort(-rad); z = np.full((n, n), -1e9, np.float32) if base is None else base.astype(np.float32).copy(); i = np.full((n, n), -1, np.int64); lx = np.zeros((n, n), np.float32); ly = lx.copy(); T._stones(z, i, P[o], PL[o], 6 + cuts, True, lx, ly); return z, i, lx, ly, o
@layer
def rubble():
    """Heap of a collapsed house: broken concrete and bricks tumbled over each other, sunk in pale dust."""
    pm = n / 3.0; f, g = F(2.1, 2, 12, 981), F(1.6, 12, 110, 982); r = rng(984); z = f * 5 + g * 1.5; ident = np.full((n, n), -1, np.int64); tot = 0; KI = []
    for q, (cnt, lo, hi, brick) in enumerate(((2600, .018, .045, .3), (620, .05, .10, .35), (150, .11, .20, .0), (260, .125, .125, 1.0), (34, .20, .34, .0))):
        k = cnt; x, y = r.random(k) * n, r.random(k) * n; bk = r.random(k) < brick; s_ = (lo + (hi - lo) * r.random(k)) * pm; a = np.where(brick == 1.0, .125 * pm * np.where(r.random(k) < .5, 1, .4 + .5 * r.random(k)), s_); b_ = np.where(brick == 1.0, .060 * pm, s_ * (.5 + .45 * r.random(k))); c_ = np.where(brick == 1.0, .033 * pm, s_ * (.25 + .30 * r.random(k)) if lo < .19 else s_ * .22); zz = at(z, x, y) + c_ * (.1 + .3 * r.random(k)); zn, i, lx, ly, o = blocks(n, x, y, a, b_, c_, zz, 990 + q, .30 if lo < .19 else .22, 0 if brick == 1.0 else 3, z); m = i >= 0; ident = np.where(m, tot + i, ident); KI.append(np.where(bk[o], 1, 0)); tot += k; z = zn
    ki = np.concatenate(KI); tn, tq = r.normal(size=tot).astype(np.float32), r.random(tot); G_ = np.array([(150, 145, 136), (166, 160, 150), (136, 131, 123), (184, 178, 167), (158, 149, 134)], np.float32); R_ = np.array([(152, 104, 84), (138, 92, 75), (166, 121, 99), (174, 138, 116)], np.float32); W_ = np.array([(196, 190, 178)], np.float32); pal = np.where(ki[:, None] == 1, R_[r.integers(0, 4, tot)], np.where(tq[:, None] < .10, W_[np.zeros(tot, int)], G_[r.integers(0, 5, tot)])) / 255 * (1 + .06 * tn[:, None]); hit = ident >= 0; col = pal[np.maximum(ident, 0)].astype(np.float32)
    gx, gy = grad(blur(z, 1.2)); stp = np.hypot(gx, gy); top = np.exp(-(stp / 1.1) ** 2); _, w = wash(985, .55 + f * .05 + g * .05, ((168, 166, 162), (190, 188, 184), (210, 208, 204), (226, 224, 221), (238, 237, 235)), 0, 3, .030, 60000, (6, 24), (2, 6)); col = col * (w / .82) * (.74 + .30 * top)[..., None]; dust = wash(983, .50 + f * .06 + g * .05, ((112, 102, 90), (136, 126, 112), (158, 147, 131), (178, 166, 149), (198, 186, 168)), 0, 3, .035, 60000, (5, 22), (2, 6))[1]; rgb = np.where(hit[..., None], col, dust * .92)
    lowp = sstep(.0, 1.6, zs(blur(z, 26) - blur(z, 3))) ; rgb = lerp(rgb, dust * .90, sstep(-.6, 1.6, f * .8 + g * .5 - .6 * (z - blur(z, 30)) / 14) * .55 * (.45 + .55 * top)); rgb = rgb * (1 - .30 * lowp)[..., None]; return dict(rgb=mean_to(rgb, C(150, 138, 123)), h=blur(z, .8), lo=.3, hi=99.7, amp=.9)
@layer
def concrete_broken():
    """Broken concrete: angular fractured faces stepping over each other in quiet greys, gravel in the breaks, a few bent rusty rods."""
    pm = n / 3.0; f, g = F(2.1, 2, 12, 401), F(1.6, 12, 110, 402); r = rng(403); z = f * 4; ident = np.full((n, n), -1, np.int64); tot = 0
    for q, (k, lo, hi, tl) in enumerate(((900, .05, .10, .30), (330, .13, .26, .24), (110, .28, .46, .16))):
        x, y = r.random(k) * n, r.random(k) * n; s_ = (lo + (hi - lo) * r.random(k)) * pm; zn, i, lx, ly, o = blocks(n, x, y, s_, s_ * (.55 + .4 * r.random(k)), s_ * (.16 + .12 * r.random(k)), at(z, x, y) - s_ * .05, 404 + q, tl, 4, z); ident = np.where(i >= 0, tot + i, ident); tot += k; z = zn
    tn = r.normal(size=tot + 1).astype(np.float32)[ident]; gx, gy = grad(blur(z, 1.2)); top = np.exp(-(np.hypot(gx, gy) / 1.0) ** 2); t, rgb = wash(407, .56 + tn * .035 + f * .025 + g * .035 - (1 - top) * .16, ((104, 99, 92), (134, 128, 119), (161, 155, 144), (185, 178, 167), (207, 201, 190)), F(2, 2, 9, 408) * 1.5, .7, .030, 80000, (8, 34), (2, 6), tn * 4); k = 700; x, y = r.random(k) * n, r.random(k) * n; s_ = 2.4 + 6 * r.random(k) ** 2; h, i = domes(n, x, y, s_, s_ * (.6 + .4 * r.random(k)), r.random(k) * 6.283, 1.0, .6); m = sstep(.1, .4, h) * (1 - top * .55); rgb = lerp(rgb, C(148, 140, 128) * (.80 + .40 * tone_of(i, 410))[..., None], m * .6); z = z + m * 1.2; rgb = rgb * (1 - .28 * sstep(0, 1.6, zs(blur(z, 26) - blur(z, 3))))[..., None]; S = []
    for q, (y0, x0, L) in enumerate(((.16, .05, .55), (.47, .40, .50), (.80, .12, .62))):
        xs = np.linspace(x0, x0 + L, 26) * n; ys = y0 * n + np.cumsum(r.normal(size=26)) * 2.2; S += [[xs[j], ys[j], xs[j + 1], ys[j + 1], 6.5, 6.5, 1, 1] for j in range(25)]
    rod = clip01(segs(n, S, 1.0)); dv = blur(rod, 2.4); sh = clip01(np.roll(rod, 7, 0) - rod); rgb = rgb * (1 - .45 * blur(sh, 2))[..., None]; rgb = lerp(rgb, C(110, 76, 58) * (.75 + .5 * clip01(np.roll(dv, 3, 0) - np.roll(dv, -3, 0) + .5))[..., None], rod); z = lerp(z, blur(z, 14) + 14, rod); return dict(rgb=mean_to(rgb, C(160, 153, 142)), h=blur(z, .8), lo=.3, hi=99.7, amp=.9)
@layer
def sandbag():
    """Four courses of filled bags: plump, slightly slumped, soft creases at the tied ends, each bag its own quiet tone."""
    X, Y = grid(); R, K = 4, 3; rh, bw = n / R, n / K; r = rng(821); q = Y + F(2.4, 1, 6, 822, 1, .6) * 5; row = np.floor(q / rh).astype(int) % R; v = np.mod(q, rh) / rh; xx = X + (row % 2) * bw * .5 + (r.normal(size=R) * 16)[row] + F(2.4, 2, 8, 823) * 5; c = np.floor(xx / bw).astype(int) % K; u = np.mod(xx, bw) / bw; i = row * K + c; k = R * K; sg = (r.normal(size=k) * .05).astype(np.float32)[i]; uu, vv = (u - .5) * 2, (v - .5) * 2 + sg * (u - .5) * 2; f, g = F(2.0, 3, 16, 824), F(1.7, 12, 100, 825); p = np.clip(1 - np.abs(uu) ** 5.0, 0, 1) ** .42 * np.clip(1 - np.abs(vv) ** 2.6, 0, 1) ** .60; ed = np.minimum(1 - np.abs(uu), 1 - np.abs(vv)); en = np.exp(-(1 - np.abs(uu)) / .12); fold = np.sin(vv * 9 + F(2.2, 2, 10, 826) * 1.6 + np.sign(uu) * 1.2) * en; crk = F(2.2, 4, 18, 827, .7, 1.6); tn, hu = per(i, k, 828, 'n'), per(i, k, 829, 'n')
    wv = np.sin(X / n * 6.2832 * 170) * np.sin(Y / n * 6.2832 * 170); t, rgb = wash(830, .55 + p * .07 + tn * .045 + f * .025 + g * .022 + fold * .030 + crk * .014, ((98, 84, 60), (130, 114, 84), (160, 143, 108), (184, 167, 132), (206, 190, 156)), .2, 1.3, .022, 60000, (6, 30), (2, 5), tn * 4); rgb = rgb * (1 + hu[..., None] * np.array([.020, 0, -.030], np.float32)) * (1 + .022 * wv)[..., None]; di = sstep(.4, 2.2, zs(F(2.1, 2, 12, 831)) + .5 * g + (v > .6) * .4); rgb = lerp(rgb, rgb * C(148, 128, 98) / C(184, 167, 132), di * .5); gp = np.exp(-(clip01(ed) / .055) ** 1.4); rgb = lerp(rgb, C(54, 45, 34), gp * .82); st = np.exp(-((np.abs(uu) - .86) / .016) ** 2) * (np.mod(Y, 14) < 9); rgb = rgb * (1 - .22 * st)[..., None]
    return dict(rgb=mean_to(rgb, C(172, 153, 117)), h=blur(p * 40 + fold * 1.6 + crk * 1.3 + f * .6, 1.6) + wv * .12, lo=.2, hi=99.9, mid=150)
@layer
def hesco():
    """Earth-filled wire basket: sand-coloured felt bulging softly between the wires of a welded mesh."""
    X, Y = grid(); K = 16; p = n / K; w1, w2 = X + F(2.4, 2, 8, 841) * 1.6, Y + F(2.4, 2, 8, 842) * 1.6; u, v = np.mod(w1, p) / p - .5, np.mod(w2, p) / p - .5; i = (np.floor(w2 / p).astype(int) % K) * K + np.floor(w1 / p).astype(int) % K; tn = per(i, K * K, 843, 'n'); f, g, s = F(2.2, 1, 9, 844), F(1.6, 12, 110, 845), zs(F(1.3, 5, 120, 846, 1, 7)); bul = np.cos(u * np.pi) * np.cos(v * np.pi) * (1 + .25 * tn); big = np.cos(X / n * 6.2832) * .5 + F(2.4, 1, 5, 847) * .6; t, rgb = wash(848, .57 + bul * .055 + f * .040 + g * .022 + s * .024 + big * .02, ((126, 113, 88), (156, 142, 113), (182, 167, 136), (203, 189, 158), (221, 208, 180)), 1.57, .9, .022, 60000, (8, 36), (2, 5)); di = sstep(.3, 2.2, s + .8 * f); rgb = lerp(rgb, rgb * C(166, 146, 112) / C(203, 189, 158), di * .5)
    a, b = np.abs(np.mod(w1 + p / 2, p) - p / 2), np.abs(np.mod(w2 + p / 2, p) - p / 2); d = np.minimum(a, b); wr = 1 - sstep(1.7, 3.0, d); d2 = np.minimum(np.abs(np.mod(w1 - 5 + p / 2, p) - p / 2), np.abs(np.mod(w2 - 5 + p / 2, p) - p / 2)); rgb = rgb * (1 - .34 * np.exp(-(d2 / 3.4) ** 2))[..., None]; rgb = lerp(rgb, C(132, 130, 124) * (1 + .1 * g)[..., None], wr); ru = sstep(1.0, 2.4, zs(F(1.8, 4, 30, 849))) * wr; rgb = lerp(rgb, C(124, 88, 64), ru * .7); return dict(rgb=mean_to(rgb, C(187, 171, 138)), h=blur(bul * 7 + big * 9 + f * 1.5, 1.6) + wr * 4.5, lo=.2, hi=99.8, amp=.9)
@layer
def glass_lit():
    """Lit window at dusk: warm light through a curtain, soft vertical folds, brighter in the middle, dim edge."""
    X, Y = grid(); f = F(2.2, 1, 8, 701, .6, 4); fo = np.sin(X / n * 6.2832 * 14 + F(2.6, 1, 4, 702, .8, 3) * 1.5); gl = np.cos((X / n - .5) * 6.2832) * .5 + np.cos((Y / n - .42) * 6.2832) * .35; t = clip01(.58 + gl * .16 + fo * .055 + f * .05); rgb = gmap(t, [(0, (150, 84, 34)), (.3, (206, 132, 60)), (.55, (246, 190, 104)), (.8, (255, 224, 156)), (1, (255, 242, 202))]); return dict(rgb=mean_to(rgb, C(252, 200, 122)), h=fo)
@layer
def bark():
    """Old bark: long soft ridges between dark furrows, grey-brown, a breath of green on one side."""
    pm = n / 1.6; i, e, dx, dy, c = cells(n, .075 * pm, 1021, .62, 2.6, .20, .95, wlo=5); f, g, s = F(2.0, 2, 12, 1022), F(1.7, 10, 100, 1023), zs(F(1.4, 6, 140, 1024, 1, 7)); tn = per(i, c, 1025, 'n'); ri = 1 - np.exp(-np.maximum(e, 0) / 6.0); t, rgb = wash(1026, .30 + ri * .27 + tn * .035 + f * .04 + g * .028 + s * .04, ((44, 36, 28), (70, 58, 46), (97, 82, 66), (124, 107, 88), (152, 134, 112)), 1.57, .22, .028, 80000, (8, 36), (2, 5), tn * 4); mo = sstep(.7, 2.2, zs(F(2.2, 1, 8, 1027)) + .5 * g + .3 * ri); rgb = lerp(rgb, C(96, 102, 58), mo * .42); return dict(rgb=mean_to(rgb, C(94, 79, 63)), h=blur(ri * 9 + tn * .8 + s * .5 + g * .4, 1.2), lo=.3, hi=99.7, mid=150, amp=.8)
@layer
def hay():
    """Pressed straw: fine stalks lying in soft layers, broad slanting bands of orange and beige."""
    X, Y = grid(); f, g = F(2.0, 2, 12, 1041), F(1.6, 10, 90, 1042); lay = zs(F(1.6, 6, 60, 1043, .5, 2.6)); bd = np.sin((X * 2 + Y * 3) / n * 6.2832 + F(2.2, 1, 6, 1044) * 1.1); an = .12 + F(2.0, 2, 10, 1045) * .35; t, rgb = wash(1046, .55 + bd * .075 + f * .035 + lay * .020 + g * .016, ((112, 86, 48), (152, 120, 70), (184, 150, 94), (208, 178, 122), (228, 204, 154)), an, .30, .055, 120000, (18, 70), (1.5, 3.4), lay); og = sstep(.0, .9, -bd + .3 * f); rgb = lerp(rgb, rgb * C(216, 160, 104) / C(208, 178, 122), og * .6); return dict(rgb=mean_to(rgb, C(196, 168, 112)), h=blur(zs(t) * .5 + lay * .8 + f * 1.4, 1.6), lo=.3, hi=99.7, amp=.32)
@layer
def burlap():
    """Sacking: fine even weave that melts into one tone from afar, soft dents, a little dust."""
    X, Y = grid(); f, g = F(2.4, 2, 9, 811), F(1.8, 9, 60, 812); w = np.sin(X / n * 6.2832 * 128 + F(2, 4, 30, 813) * .5) * np.sin(Y / n * 6.2832 * 128 + F(2, 4, 30, 814) * .5); th = zs(F(1.0, 40, 400, 815, .3, 3)) + zs(F(1.0, 40, 400, 816, 3, .3)); t, rgb = wash(817, .57 + f * .055 + g * .025 + th * .014, ((142, 128, 100), (172, 156, 125), (199, 183, 150), (218, 203, 172), (233, 221, 194)), 0, 1.6, .020, 50000, (8, 40), (2, 5)); rgb = rgb * (1 + .045 * w)[..., None]; du = sstep(.7, 2.3, zs(F(2.0, 3, 16, 818)) + .4 * g); rgb = lerp(rgb, rgb * C(176, 156, 122) / C(218, 203, 172), du * .5); return dict(rgb=mean_to(rgb, C(204, 189, 156)), h=blur(f * 2.2 + g * .5, 2) + w * .16 + th * .08, lo=.3, hi=99.7, amp=.8)
def cloth(seed, ramp, tone=.60, fold=1.0, sx=1.0, sy=1.0, lo=2, hi=9):
    """Soft fabric: rounded folds with narrow valleys, no visible thread. Returns colour, height, soft fields."""
    f, g = F(2.6, lo, hi, seed, sx, sy), F(2.2, hi, hi * 5, seed + 1, sx, sy); a = 1 - np.sqrt((F(2.6, lo, hi * 1.3, seed + 2, sx, sy)) ** 2 + .10); a = zs(a); z = f * .8 + a * .8 * fold + g * .22; t, rgb = wash(seed + 3, tone + zs(z) * .035 * fold + g * .012, ramp, 0, 3.0, .016, 60000, (8, 36), (2, 6)); return rgb, blur(z, 3), f, g
NEUT = ((132, 130, 126), (164, 162, 157), (192, 190, 185), (213, 211, 206), (230, 229, 225))
@layer
def canvas():
    """Tent and truck tarpaulin: smooth heavy cloth with broad soft folds, a stitched seam, rain marks."""
    X, Y = grid(); rgb, z, f, g = cloth(801, NEUT, .60, .8, 1.5, .6, 2, 7); s = zs(F(1.2, 5, 120, 804, 1, 14)); q = np.mod(X + F(2.2, 1, 6, 805) * 2, n / 2); d = np.minimum(q, n / 2 - q); hem = np.exp(-((d - 9) / 1.8) ** 2) * (np.mod(Y, 9) < 6); sm = np.exp(-(d / 2.0) ** 2); di = sstep(.3, 2.2, s + .7 * f); rgb = lerp(rgb, rgb * C(164, 152, 128) / C(213, 211, 206), di * .45); rgb = rgb * (1 - .24 * hem - .30 * sm)[..., None]; du = sstep(1.0, 2.6, zs(F(2.0, 2, 14, 806)) + .4 * g); rgb = lerp(rgb, rgb * .80, du * .5); return dict(rgb=mean_to(rgb, C(206, 203, 196)), h=z * 1.6 - sm * 1.0 + np.exp(-(d / 12) ** 4) * .6, lo=.3, hi=99.7)
@layer
def metal_paint():
    """Painted steel: even coat with very soft weathering, thin rain marks, few scratches and small chips."""
    f, g, s = F(2.3, 1, 8, 591), F(1.6, 12, 110, 592), zs(F(1.2, 5, 140, 593, 1, 14)); t, rgb = wash(594, .62 + f * .018 + g * .009 + s * .012, NEUT, 1.57, .6, .012, 60000, (10, 50), (2, 7)); di = sstep(.5, 2.4, s + .7 * f); rgb = lerp(rgb, rgb * C(172, 162, 142) / C(213, 211, 206), di * .38); sc = scr(70, (8, 80), 595, (.7, 1.5)); rgb = lerp(rgb, C(232, 231, 228), sc * .30); s2 = scr(26, (8, 60), 596, (.9, 1.9)); rgb = lerp(rgb, C(140, 134, 126), s2 * .45)
    c1 = zs(F(1.7, 24, 200, 597)) + .9 * zs(F(2.3, 3, 10, 598)); cq = np.percentile(c1, 99.25); ch = sstep(0, .18, c1 - cq); pr = sstep(-.22, -.02, c1 - cq) * (1 - ch); rgb = lerp(rgb, C(176, 164, 148), pr * .55); rgb = lerp(rgb, C(122, 98, 80), ch * .80); dr = clip01(blur(streak(ch, 40, 599), 1.6, 3.0)) * (1 - ch); rgb = lerp(rgb, rgb * C(184, 150, 122) / C(213, 211, 206), dr * .35); return dict(rgb=mean_to(rgb, C(207, 206, 202)), h=f * .8 + g * .15 - ch * 1.4 - s2 * .6 + 3)
@layer
def metal_bare():
    """Gun steel: dark smooth metal, faint brushing along its length, dull patches, a trace of rust."""
    f, g, s = F(2.3, 2, 9, 611), F(1.6, 12, 110, 612), zs(F(1.0, 10, 300, 613, 1, 20)); t, rgb = wash(614, .55 + f * .014 + g * .016 + s * .024, ((66, 66, 67), (88, 88, 89), (110, 110, 110), (134, 134, 133), (160, 160, 158)), 1.57, .10, .020, 70000, (12, 70), (1.4, 4)); ru = sstep(1.4, 2.8, zs(F(1.8, 5, 50, 615)) + .5 * f); rgb = lerp(rgb, C(112, 84, 64), ru * .5); sc = scr(120, (8, 90), 616, (.7, 1.5), 1.57); rgb = lerp(rgb, C(172, 172, 170), sc * .35); return dict(rgb=mean_to(rgb, C(110, 109, 107)), h=f * .25 + s * .12 + g * .12)
@layer
def metal_rust():
    """Rusted steel: dark brown to orange-brown clouds, pitted crust, soft vertical runs."""
    f, g, s = F(2.1, 2, 12, 621), F(1.7, 10, 100, 622), zs(F(1.3, 5, 120, 623, 1, 7)); t, rgb = wash(624, .49 + f * .034 + g * .048 + s * .045, ((54, 36, 28), (82, 54, 40), (110, 73, 52), (138, 94, 66), (168, 124, 90)), 1.57, .5, .035, 80000, (6, 34), (2, 5)); og = sstep(.7, 2.2, zs(F(2.0, 3, 20, 625)) + .5 * g); rgb = lerp(rgb, C(156, 96, 56), og * .45); pt = sstep(1.3, 2.4, zs(F(1.5, 24, 180, 626))); rgb = rgb * (1 - .34 * pt)[..., None]; return dict(rgb=mean_to(rgb, C(112, 77, 56)), h=g * .7 + f * .3 - pt * 1.0, amp=.55)
@layer
def wallpaper():
    """Faded wallpaper: pale stripes with a small sprig, water stains, torn off to grey plaster in a few places."""
    X, Y = grid(); f, g, s = F(2.2, 1, 8, 1061), F(1.6, 12, 110, 1062), zs(F(1.2, 5, 120, 1063, 1, 12)); K = 12; u, v = np.mod(X / n * K, 1) - .5, Y / n * K; st = sstep(.24, .30, np.abs(u)); q = np.hypot(u * 1.1, np.mod(v, 1) - .5); an = np.arctan2(np.mod(v, 1) - .5, u); fl = 1 - sstep(-.02, .03, q - (.12 + .05 * np.cos(an * 5))); vine = 1 - sstep(-.01, .02, np.abs(u - .09 * np.sin(v * 6.2832)) - .014); t, rgb = wash(1064, .60 + f * .025 + g * .012, ((150, 140, 120), (182, 171, 149), (208, 197, 175), (225, 215, 194), (238, 230, 213)), 1.57, .5, .016, 50000); fade = .5 + .5 * sstep(-1.2, 1.0, f); rgb = lerp(rgb, C(204, 190, 164), st * .45 * fade); rgb = lerp(rgb, C(166, 158, 126), vine * (1 - st) * .35 * fade); rgb = lerp(rgb, C(188, 146, 120), fl * (1 - st) * .40 * fade)
    w = zs(F(2.6, 1, 6, 1065)) + .25 * zs(F(1.8, 8, 50, 1066)); wm = sstep(.9, 1.1, w); ring = np.exp(-((w - .98) / .07) ** 2); rgb = lerp(rgb, rgb * C(196, 168, 126) / C(225, 215, 194), wm * .30 + ring * .50); fq = zs(F(2.6, 1, 6, 1067, 1.2, .8)) + .30 * zs(F(1.8, 8, 60, 1068)); fq = fq - np.percentile(fq, 92); p, rim, sh = hole(fq, .04); pl, pz, *_ = trowel(1069, 2.4, GREY, .45); rgb = lerp(rgb, C(236, 230, 218), np.exp(-((fq + .05) / .05) ** 2) * .5); rgb = lerp(rgb, pl * .93 * (1 - .18 * sh)[..., None], p); return dict(rgb=mean_to(rgb, C(207, 196, 175)), h=blur((1 - p) * 1.2, 1.2) + pz * .3 + f * .2, amp=.7)
@layer
def cloth_rebel():
    """Plain civilian cloth, tinted by the model."""
    rgb, z, f, g = cloth(881, ((128, 118, 100), (156, 145, 126), (182, 171, 151), (202, 192, 172), (220, 211, 193)), .58, 1.3, 1, 1, 2, 8); return dict(rgb=mean_to(rgb, C(190, 179, 159)), h=z, amp=.8)
@layer
def cloth_snow():
    """White winter overall: soft folds with blue-grey valleys."""
    rgb, z, f, g = cloth(891, ((168, 174, 186), (194, 199, 208), (215, 218, 223), (231, 232, 234), (243, 243, 242)), .62, 1.4, 1, 1, 2, 8); return dict(rgb=mean_to(rgb, C(226, 228, 232)), h=z, amp=.8)
@layer
def gear():
    """Webbing, pouches and helmets covers: sturdy cloth with stitched straps, tinted by the model."""
    X, Y = grid(); rgb, z, f, g = cloth(901, ((116, 112, 100), (144, 139, 126), (170, 165, 151), (192, 187, 173), (212, 207, 194)), .58, .7, 1, 1, 3, 11); K = 4; q = np.mod(Y + F(2, 1, 6, 904) * 1.5, n / K); st = sstep(6, 10, q) * (1 - sstep(78, 82, q)); ed = np.exp(-(np.minimum(np.abs(q - 8), np.abs(q - 80)) / 3) ** 2); ti = np.exp(-(np.minimum(np.abs(q - 18), np.abs(q - 70)) / 1.6) ** 2) * (np.mod(X, 16) < 10); rgb = rgb * (1 + .07 * st - .22 * ed + .10 * ti)[..., None]; return dict(rgb=mean_to(rgb, C(181, 175, 160)), h=z + st * 1.6 - ed * .4, amp=.8)
@layer
def floor_tile():
    """Kitchen and stairwell floor: small brown and cream squares, each its own tone, thin dirty joints, a few cracked."""
    X, Y = grid(); K = 12; p = n / K; f, g = F(2.1, 1, 10, 1081), F(1.6, 10, 100, 1082); w1, w2 = X + F(1.9, 6, 50, 1083) * .5, Y + F(1.9, 6, 50, 1084) * .5; ci, cj = np.floor(w1 / p).astype(int) % K, np.floor(w2 / p).astype(int) % K; u, v = np.mod(w1, p), np.mod(w2, p); e = np.minimum(np.minimum(u, p - u), np.minimum(v, p - v)); i = cj * K + ci; tn = per(i, K * K, 1085, 'n'); dk = (ci + cj) % 2 == 1; t, a = wash(1086, .56 + tn * .050 + f * .022 + g * .025 - np.exp(-e / 7) * .04, ((128, 113, 92), (154, 138, 115), (177, 161, 136), (195, 180, 155), (212, 199, 176)), per(i, K * K, 1087) * 3.14, .7, .022); b = gmap(clip01(t), [(0, (78, 56, 42)), (.25, (104, 77, 58)), (.5, (130, 99, 76)), (.75, (153, 120, 95)), (1, (176, 144, 118))]); rgb = np.where(dk[..., None], b, a)
    wr = sstep(.1, 2.0, zs(F(2.2, 1, 8, 1088)) + .4 * g); rgb = lerp(rgb, C(162, 146, 124), wr * .36); z = 4 + tn * .4 + sstep(0, 4, e) + zs(t) * .08; r = rng(1089); rgb, z = fissure(rgb, z, [(n * r.random(), n * r.random(), r.random() * 6.28, 60 + 150 * r.random(), 2.2) for _ in range(9)], 1090, 44, .35, .12, .45, 2, .1, (72, 60, 48), .2, .7, 2, .8); j = 1 - sstep(1.3, 3.4, e); rgb = lerp(rgb, C(92, 78, 62) * (1 + .1 * g)[..., None], j * .9); return dict(rgb=mean_to(rgb, C(158, 138, 114)), h=lerp(z, 0 * z, j), lo=.3, hi=99.7, mid=165)

# --- metal ----------------------------------------------------------------------------------------------------------------
# --- rubber, tracks, glass --------------------------------------------------------------------------------------------------
@layer
def rubber():
    f, g = mott(641, 2.1, 2, 20), mott(642, 1.2, 20, 420); rgb = np.ones((n, n, 3), np.float32) * C(37, 37, 38) * (0.86 + 0.22 * f + 0.10 * g)[..., None]; du, _ = blob(643, 0.34, 3, 30, 0.8, 0.6); rgb = lerp(rgb, C(92, 82, 68), du * 0.30 * (0.5 + g)[..., None][..., 0]); sc = scr(260, (10, 90), 644, (0.8, 2.0)); rgb = lerp(rgb, C(70, 68, 66), sc * 0.4); z = fbm(n, 1.0, 40, 420, 645) * 0.6 + fbm(n, 2.0, 4, 40, 646) * 0.8 - sc * 0.8; ck = np.exp(-(np.abs(fbm(n, 1.6, 12, 120, 647, sx=1, sy=2.5)) / 0.05) ** 2) * sstep(0.5, 0.8, f); rgb = rgb * (1 - 0.35 * ck)[..., None]; z = z - ck * 1.2; return dict(rgb=mean_to(even(rgb, 240, 0.7, 0.8), C(40, 39, 38)), h=z)
def boxf(X, Y, cx, cy, w, h_, r_=4.0, soft=1.5):
    dx, dy = np.abs(np.mod(X - cx + n / 2, n) - n / 2) - w / 2 + r_, np.abs(np.mod(Y - cy + n / 2, n) - n / 2) - h_ / 2 + r_; d = np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - r_; return 1 - sstep(-soft, soft, d), d
@layer
def track():
    r = rng(651); X, Y = grid(); L, B = 8, 4; pl, pb = n / L, n / B; z = np.zeros((n, n), np.float32); f, g = mott(652, 2.0, 2, 24), mott(653, 1.3, 14, 300); steel = np.ones((n, n, 3), np.float32) * C(84, 78, 72) * (0.8 + 0.25 * f + 0.15 * g)[..., None]; rgb = lerp(steel, C(92, 78, 62), sstep(0.35, 0.8, f) * 0.6) * 0.42; so = G.dug(n, 1.2, 654)[0]; rgb = lerp(rgb, recolor(so, C(78, 64, 48), 0.7, 0.9, 0.5) * 0.55, 0.55)
    for i in range(L):
        cx = (i + 0.5) * pl; body, _ = boxf(X, Y, cx, 0, pl * 0.80, n * 2, 6); z = np.maximum(z, body * 9); rgb = lerp(rgb, steel * (0.86 + 0.08 * r.random()), body * 0.9); pin, _ = boxf(X, Y, i * pl, 0, 15, n * 2, 3)
        for k in range(B):
            cy = (k + 0.5) * pb; con_, d2 = boxf(X, Y, i * pl, k * pb, pl * 0.30, pb * 0.26, 7); z = np.maximum(z, con_ * 17); rgb = lerp(rgb, C(112, 106, 98) * (0.75 + 0.4 * g)[..., None], con_ * 0.85); bo = np.exp(-((np.hypot(np.mod(X - i * pl + n / 2, n) - n / 2, np.mod(Y - k * pb + n / 2, n) - n / 2) - 9) / 2.5) ** 2); rgb = rgb * (1 - 0.45 * bo * con_)[..., None]
            pad, dp = boxf(X, Y, cx, cy, pl * 0.60, pb * 0.66, 9); z = np.maximum(z, pad * (24 + sstep(0, -8, dp) * 4)); pc = C(48, 47, 46) * (0.8 + 0.3 * g + 0.25 * r.random())[..., None]; rgb = lerp(rgb, pc, pad); wear = pad * np.exp(-((dp + 3) / 4) ** 2); rgb = lerp(rgb, C(112, 98, 80), wear * 0.55); rgb = lerp(rgb, C(124, 106, 82), pad * sstep(0.55, 0.9, f + (g - .5) * .5) * 0.5)
    dirt = sstep(0.42, 0.9, mott(655, 1.7, 4, 70)); low = sstep(20, 4, z); mudc = recolor(so, C(116, 94, 68), 0.8, 0.9, 0.5); rgb = lerp(rgb, mudc, clip01(low * (0.35 + 0.5 * dirt) + dirt * 0.22) * 0.8); z = z + fbm(n, 1.4, 20, 240, 656) * 0.7 + low * dirt * 5; zz = blur(z, 1.2); rgb = bake(rgb, zz, 0.7, 0.24, 0.8, (3, 8, 18), 268); return dict(rgb=mean_to(even(rgb, 300, 0.4, 0.5), C(82, 74, 64)), h=zz, lo=0.2, hi=99.8)
@layer
def glass():
    f, g, s = mott(661, 2.3, 1, 8), mott(662, 1.3, 12, 300), runs(663, 14); rgb = lerp(np.ones((n, n, 3), np.float32) * C(28, 38, 46), C(58, 72, 82), f * 0.75); hz = mott(664, 2.6, 1, 6, ); rgb = lerp(rgb, C(84, 96, 102), sstep(0.5, 1.0, hz) * 0.35); dirt = clip01(sstep(0.45, 1.0, s * 0.7 + f * 0.3) * 0.45 + sstep(0.6, 1, g) * 0.18); rgb = lerp(rgb, C(104, 100, 90), dirt * 0.45); sp = scr(700, (1, 6), 665, (1.2, 3.5)); rgb = lerp(rgb, C(128, 126, 116), sp * 0.22); return dict(rgb=mean_to(rgb, C(44, 53, 60)), h=fbm(n, 2.2, 3, 60, 666) + sp)
# --- cloth and bags -----------------------------------------------------------------------------------------------------------
def weave(p, seed, jit=0.5):
    """Plain weave with p threads per tile: height about -1..1."""
    X, Y = grid(); wx, wy = fbm(n, 1.6, 6, 90, seed) * jit, fbm(n, 1.6, 6, 90, seed + 1) * jit; u, v = (X + wx) / n * p, (Y + wy) / n * p; iu, iv = np.floor(u).astype(int), np.floor(v).astype(int); over = ((iu + iv) % 2) == 0; a = np.sin(np.pi * np.mod(u, 1)); b = np.sin(np.pi * np.mod(v, 1)); r = rng(seed + 2); tu, tv = (r.normal(size=p))[iu % p], (r.normal(size=p))[iv % p]; h = np.where(over, a * (0.55 + 0.45 * b), b * (0.55 + 0.45 * a) * 0.92); return (h - h.mean()) * 1.6, np.where(over, tu, tv)
def dirn(seed, ang, lo, hi, stretch=4.5, beta=1.6):
    """Noise whose features run along one direction (any angle, still periodic)."""
    u = np.fft.rfftfreq(n, 1 / n); v = np.fft.fftfreq(n, 1 / n)[:, None]; c, s = math.cos(ang), math.sin(ang); f = np.hypot(u * c + v * s, (v * c - u * s) * stretch); f[0, 0] = 1; a = f ** (-beta / 2 - 0.5) * np.exp(-(f / hi) ** 4) * (f >= lo * 0.999); a[0, 0] = 0
    r = rng(seed); return zs(sfft.irfft2((r.normal(size=f.shape) + 1j * r.normal(size=f.shape)) * a, s=(n, n), workers=2).astype(np.float32))
def folds(seed, lo=2, hi=9, sharp=1.0, dirs=3):
    """Cloth: soft hills crossed by long rounded folds with narrow valleys that fade in and out. Unit spread."""
    r = rng(seed); z = 0.7 * fbm(n, 2.8, max(1, lo * 0.7), hi * 0.8, seed); a0 = r.random() * math.pi
    for k in range(dirs): d = dirn(seed + 3 + k, a0 + k * math.pi / dirs + r.normal() * 0.25, lo * 1.4, hi * 2.0); m = sstep(0.30, 0.85, norm01(fbm(n, 2.4, 1, lo * 2.5, seed + 20 + k))); z = z + (np.sqrt(d * d + 0.012) - 0.8) * m * sharp * (1.25 - 0.2 * k)
    return zs(z)
# --- paint schemes --------------------------------------------------------------------------------------------------------------
def weather(rgb, seed, chip=(74, 66, 57), dust=(158, 142, 112), dk=.22, chips=.006):
    """Field wear on vehicle paint: soft bleaching, a thin film of dust in broad clouds, rain marks, a few scratches and chips."""
    f, g, s = F(2.3, 1, 8, seed), F(1.7, 10, 90, seed + 1), zs(F(1.2, 5, 140, seed + 2, 1, 14)); t, w = wash(seed + 3, .58 + f * .030 + g * .018 + s * .016, NEUT, 1.57, .8, .016, 60000, (8, 40), (2, 6)); rgb = rgb * (w / .80); L = lum(rgb)[..., None]; rgb = lerp(rgb, L * .4 + rgb * .6 + .03, sstep(.4, 2.2, zs(F(2.2, 2, 9, seed + 4))) * .4); rgb = lerp(rgb, C(*dust), clip01(sstep(-.3, 2.4, zs(F(2.2, 1, 9, seed + 5)) + .4 * g) * dk + sstep(.6, 2.4, s) * dk * .6))
    s1 = scr(90, (8, 80), seed + 6, (.7, 1.4)); rgb = lerp(rgb, rgb * 1.3 + .04, s1 * .3); s2 = scr(36, (6, 50), seed + 7, (.8, 1.7)); rgb = lerp(rgb, C(*chip), s2 * .4); c1 = zs(F(1.7, 24, 200, seed + 8)) + .9 * zs(F(2.3, 3, 10, seed + 9)); q = np.percentile(c1, 100 * (1 - chips)); ch = sstep(0, .18, c1 - q); hl = sstep(-.22, -.02, c1 - q) * (1 - ch); rgb = lerp(rgb, rgb * 1.18 + .02, hl * .5); rgb = lerp(rgb, C(*chip), ch * .75); return rgb, 5 + f * .5 + g * .15 - ch * 1.4 - s2 * .6
def edge_field(seed, lo, hi, sx=1.0, sy=1.0, wob=9): w = fbm(n, 2.2, 4, 26, seed + 50) * wob; w2 = fbm(n, 2.2, 4, 26, seed + 51) * wob; return warp(zs(fbm(n, 3.2, lo, hi, seed, sx=sx, sy=sy)), w, w2) + zs(fbm(n, 1.4, 40, 300, seed + 52)) * 0.006
@layer
def camo_west():
    """Three-colour woodland paint: large green, brown and black shapes with softly sprayed borders."""
    a, b = edge_field(741, 2, 5, 1.0, 1.15), edge_field(742, 2.6, 6, 1.0, 1.7); g_, br, bk = C(92, 104, 72), C(104, 86, 68), C(58, 57, 53); rgb = np.ones((n, n, 3), np.float32) * g_; t = np.percentile(a, 66); rgb = lerp(rgb, br, sstep(-.045, .045, a - t)); rid = np.abs(b); t2 = np.percentile(rid + .35 * np.abs(a - t), 18); rgb = lerp(rgb, bk, 1 - sstep(-.035, .035, rid + .35 * np.abs(a - t) - t2)); rgb, z = weather(rgb, 744, dk=.20); return dict(rgb=mean_to(rgb, C(90, 92, 71)), h=z)
@layer
def camo_east():
    """Dark green paint with soft darker and olive clouds."""
    a, b = edge_field(761, 2, 5), edge_field(762, 2, 6, 1.0, 1.4); rgb = np.ones((n, n, 3), np.float32) * C(78, 90, 62); rgb = lerp(rgb, C(60, 71, 48), sstep(-.09, .09, a - np.percentile(a, 58)) * .85); rgb = lerp(rgb, C(100, 103, 72), sstep(-.09, .09, b - np.percentile(b, 78)) * .65); rgb, z = weather(rgb, 763, dk=.20, dust=(150, 136, 108)); return dict(rgb=mean_to(rgb, C(83, 90, 63)), h=z)
def brush(seed, ang_vert=True): return norm01(fbm(n, .9, 18, 300, seed, sx=1 if ang_vert else 16, sy=16 if ang_vert else 1))
@layer
def camo_rebel():
    """Home-made paint: sand colour with broad olive and brown stripes put on with a brush, rust breaking through."""
    a, b = edge_field(781, 2, 6, 1.0, 1.3, 14), edge_field(782, 2, 7, 1.3, 1.0, 14); b1, b2 = brush(783, True), brush(784, False); base = np.ones((n, n, 3), np.float32) * C(166, 147, 108) * (.94 + .10 * b2)[..., None]; m = sstep(-.05, .05, a - np.percentile(a, 63) + (b1 - .5) * .22); rgb = lerp(base, C(104, 105, 73) * (.92 + .14 * b1)[..., None], m * .92); m2 = sstep(-.05, .05, b - np.percentile(b, 86) + (b2 - .5) * .22); rgb = lerp(rgb, C(112, 88, 65) * (.92 + .14 * b2)[..., None], m2 * .9); rgb, z = weather(rgb, 785, dk=.24, chips=.014, chip=(112, 78, 56), dust=(176, 156, 120)); return dict(rgb=mean_to(rgb, C(150, 134, 100)), h=z + (b1 * m + b2 * (1 - m)) * .8)
@layer
def camo_desert():
    """Desert tan with large faint grey-brown clouds."""
    a, b = edge_field(801, 2, 5, 1.0, 1.4), edge_field(809, 2, 6, 1.2, 1.0); rgb = np.ones((n, n, 3), np.float32) * C(150, 133, 103); rgb = lerp(rgb, C(126, 116, 94), sstep(-.10, .10, a - np.percentile(a, 60)) * .75); rgb = lerp(rgb, C(166, 146, 110), sstep(-.10, .10, b - np.percentile(b, 76)) * .6); rgb, z = weather(rgb, 802, dk=.24, chips=.007, chip=(92, 84, 70), dust=(172, 150, 114)); return dict(rgb=mean_to(rgb, C(135, 119, 91)), h=z)
@layer
def camo_winter():
    """Whitewash over green: thin and streaky, rubbed off in soft patches."""
    a, b1 = edge_field(821, 2, 6, 1.0, 1.2, 14), brush(822, True); f, g = F(2.0, 3, 30, 824), F(1.7, 10, 90, 825); gr = np.ones((n, n, 3), np.float32) * C(92, 100, 76); wh = np.ones((n, n, 3), np.float32) * C(196, 199, 199) * (.95 + .07 * b1)[..., None]; cov = a * .5 + f * .30 + g * .12 - (b1 - .5) * .5; cov = cov - np.percentile(cov, 17); m = sstep(-.22, .22, cov); th = sstep(.9, .1, cov) * m; rgb = lerp(gr, wh, m * (.96 - .22 * th)); rgb, z = weather(rgb, 827, dk=.12, chips=.006, dust=(150, 140, 122)); return dict(rgb=mean_to(rgb, C(166, 170, 168)), h=z + m * .8)
@layer
def carpaint():
    """Old car paint: even coat, a film of road dust, thin rain marks, single rust spots."""
    f, g, s = F(2.4, 1, 7, 1121), F(1.7, 10, 90, 1122), zs(F(1.2, 5, 140, 1123, 1, 14)); t, rgb = wash(1124, .62 + f * .014 + g * .007 + s * .009, NEUT, 1.57, .5, .010, 50000, (10, 50), (2, 7)); rgb = lerp(rgb, rgb * C(180, 168, 146) / C(213, 211, 206), clip01(sstep(.2, 2.4, s * .6 + f) * .40)); s1 = scr(50, (10, 120), 1125, (.7, 1.2)); rgb = lerp(rgb, C(236, 235, 233), s1 * .25); c1 = zs(F(1.7, 20, 180, 1126)) + .9 * zs(F(2.3, 3, 10, 1127)); ch = sstep(0, .2, c1 - np.percentile(c1, 99.55)); rgb = lerp(rgb, C(130, 96, 74), ch * .8); return dict(rgb=mean_to(rgb, C(208, 207, 204)), h=f * .5 + g * .1 - ch)
@layer
def plastic():
    """Plain plastic: even colour, soft handling marks."""
    f, g = F(2.3, 1, 9, 1101), F(1.7, 10, 90, 1102); t, rgb = wash(1103, .62 + f * .016 + g * .010, NEUT, 0, 3, .010, 40000); rgb = lerp(rgb, rgb * C(182, 172, 154) / C(213, 211, 206), sstep(.4, 2.4, f + .5 * g) * .4); s2 = scr(40, (8, 60), 1104, (.8, 1.6)); rgb = lerp(rgb, C(152, 148, 141), s2 * .35); return dict(rgb=mean_to(rgb, C(207, 206, 203)), h=f * .5 + g * .1)
def clothz(seed, wvp=260, k=1.0):
    wv, tn = weave(wvp, seed); fo = folds(seed + 3, 2.5, 9, 1.0); return wv * 0.6 + fo * 8 * k, wv, tn, fo
@layer
def cloth_west():
    z, wv, tn, fo = clothz(841); W = lambda s, lo, hi, w=8: edge_field(s, lo, hi, wob=w); base = lerp(C(134, 126, 92), C(108, 112, 74), sstep(-0.7, 0.7, W(842, 2, 6))[..., None]); a, b, c, d = W(843, 4, 12), W(844, 5, 14), W(845, 6, 18), W(846, 7, 22); rgb = base; rgb = lerp(rgb, C(96, 104, 62), sstep(-.05, .05, a - 0.55) * 0.9); rgb = lerp(rgb, C(112, 84, 56), sstep(-.05, .05, b - 0.75) * 0.9); rgb = lerp(rgb, C(66, 58, 42), sstep(-.04, .04, np.minimum(a - 0.3, 0.35 - np.abs(c)) - 0.05) * 0.9); rgb = lerp(rgb, C(176, 164, 128), sstep(-.04, .04, d - 1.15) * 0.9); rgb = rgb * (0.94 + 0.05 * wv + 0.03 * tn + 0.06 * (mott(847) - .5))[..., None]; return dict(rgb=mean_to(even(bump(rgb, z, 0.24, 0.45, 0.5, (4, 12, 30)), 240, 0.6, 0.6), C(110, 105, 78)), h=z)
def pixels(seed, cells, ws):
    r = rng(seed); f = sum(w * zs(cv2.resize(fbm(256, 2.0, lo, hi, seed + i), (cells, cells), interpolation=cv2.INTER_AREA)) for i, (lo, hi, w) in enumerate(ws)); f = zs(f + r.normal(size=(cells, cells)).astype(np.float32) * 0.28); return cv2.resize(f, (n, n), interpolation=cv2.INTER_NEAREST)
@layer
def cloth_east():
    z, wv, tn, fo = clothz(861); a, b, c = (pixels(862 + 7 * i, 64, ((2, 7, 1.0), (7, 24, 0.8))) for i in range(3)); rgb = np.ones((n, n, 3), np.float32) * C(108, 113, 78); rgb = np.where((a > 0.25)[..., None], C(80, 86, 55), rgb); rgb = np.where((b > 0.95)[..., None], C(130, 126, 92), rgb); rgb = np.where((c > 0.85)[..., None], C(82, 64, 46), rgb); rgb = np.where(((a > 1.25) & (b < 0.5))[..., None], C(46, 52, 38), rgb); rgb = rgb * (0.94 + 0.05 * wv + 0.03 * tn + 0.06 * (mott(866) - .5))[..., None]; return dict(rgb=mean_to(even(bump(rgb, z, 0.24, 0.45, 0.5, (4, 12, 30)), 240, 0.6, 0.6), C(94, 97, 69)), h=z)
@layer
def skin():
    f, g = mott(921, 2.2, 2, 10), mott(922, 1.1, 40, 460); r2 = mott(923, 2.0, 3, 20); rgb = lerp(np.ones((n, n, 3), np.float32) * C(212, 164, 134), C(200, 142, 114), sstep(0.35, 0.9, f)[..., None] * 0.45); rgb = rgb * (0.95 + 0.09 * g)[..., None]; rgb = lerp(rgb, C(162, 124, 98), growth(926, 0.16, 3, 14, 1.0, (20, 300), 0.8)[0] * 0.30); po = scr(2600, (0.2, 1.5), 924, (1.2, 2.6)); rgb = lerp(rgb, C(160, 108, 84), po * 0.22); z = g * 1.2 + fbm(n, 2.4, 3, 24, 925) * 0.8 - po; return dict(rgb=mean_to(even(rgb, 240, 0.6, 0.6), C(204, 154, 124)), h=z)

# --- earth and debris -------------------------------------------------------------------------------------------------------------
@layer
def spoil():
    """Freshly dug loose earth for trench banks and floors, clods and mounds: the same crumbs and rounded clods as the ground layer soil. Height in m over RELIEF.spoil (0.10 m in src/render/gfx.js)."""
    rgb, z = G.dug(2048, 3, 930); return dict(rgb=mean_to(even(rgb, 120, .6, .6), C(96, 82, 67)), h=.5 + .485 * np.tanh((z - np.median(z)) / .10 / .485), raw=True)
@layer
def trench_wall():
    """Cut clay seen from the front, v 0 = lip: paler brown band of topsoil, below it smooth grey-brown clay with soft vertical streaks that darkens towards the floor. Close up: flat faces left by the spade with crisp edges, small stones and their holes, cut roots, crumbs. Stored as drawn."""
    X, Y = grid(); d = Y / n * 3.0; pm = n / 3.0; f = zs(fbm(n, 2.2, 2, 12, 951)); st = zs(fbm(n, 1.5, 5, 60, 952, sx=1, sy=9)); hair = zs(fbm(n, 1.1, 40, 300, 953, sx=1, sy=26)); broad = zs(fbm(n, 2.4, 3, 14, 954, sx=1, sy=5)); edge = .27 + .045 * zs(fbm(n, 1.6, 3, 60, 955, sx=1, sy=40)) + .02 * st; fine = F(1.1, 60, 340, 957)
    prof = gmap(clip01(d / 3), [(0, (112, 97, 79)), (.03, (108, 94, 77)), (.10, (98, 86, 72)), (.25, (88, 78, 66)), (.42, (74, 66, 57)), (.55, (62, 56, 49)), (.75, (62, 56, 49)), (.95, (108, 94, 77)), (1, (112, 97, 79))]); top = sstep(.05, -.05, d - edge) + sstep(2.80, 2.95, d); band = gmap(clip01(.5 + st * .16 + f * .10), [(0, (102, 84, 63)), (.4, (120, 101, 78)), (.7, (134, 115, 90)), (1, (152, 133, 106))])
    r = rng(956)
    # spade: slices 16 to 24 cm wide and 25 to 45 cm deep, each face tilted a little against its neighbour, with a crisp step where one ends
    cw = n / 14; xw = np.mod(X + F(2.0, 2, 10, 959) * 5, n).astype(np.float32); col = np.floor(xw / cw).astype(np.int32) % 14; u = np.mod(xw, cw) / cw - .5; off = (r.random(14) * n).astype(np.float32)[col]; rows = 9; ch = n / rows; q = np.mod(Y + off + F(2.0, 3, 16, 960) * 7 - 14 * (1 - (2 * u) ** 2), n); row = np.floor(q / ch).astype(int) % rows; v = np.mod(q, ch) / ch; sid = col * rows + row; tx, ty, lv = (r.normal(size=14 * rows).astype(np.float32)[sid] for _ in range(3)); step = np.exp(-v * ch / 3.2) * sstep(-.6, 1.2, F(1.8, 5, 30, 961)); side = np.exp(-(.5 - np.abs(u)) * cw / 2.6) * sstep(.2, 1.6, F(1.8, 5, 30, 962)); face = tx * u * .9 + ty * (v - .5) * .7 + lv * .35
    rgb = prof * (1 + .040 * st + .022 * hair + .040 * broad + .03 * f + .022 * lv + .030 * fine)[..., None]; rgb = lerp(rgb, band * (1 + .022 * hair + .035 * fine)[..., None], clip01(top) * .92); lip = sstep(.07, .0, np.abs(d - edge)) * .16; rgb = rgb * (1 - lip * (.6 + .4 * norm01(st)))[..., None]; rgb = rgb * (1 - .22 * step - .12 * side)[..., None]; rgb = rgb * (1 + .10 * np.exp(-((v * ch - 7) / 4.0) ** 2) * step.max() * sstep(-.6, 1.2, F(1.8, 5, 30, 961)))[..., None]
    xs = r.random(34) * n; S = [[x, (.20 + .12 * r.random()) * n / 3, x + r.normal() * 6, (.45 + .75 * r.random()) * n / 3, 5 + 16 * r.random(), 2, .8, 0] for x in xs]; run = blur(segs(n, S, 3), 3, 7); rgb = lerp(rgb, C(92, 74, 54), run * .38)
    z = (broad * .9 + st * .22 + hair * .05 + f * .3 + face * .8 - step * 1.4 - side * .9 + clip01(top) * .8) * .010 + fine * .0009
    z, ix, k = clumps(n, 3.0, 963, [(.030, .070), (.012, .030), (.005, .012)], (4, 34, 260), clip01(.55 + .25 * f + .25 * top), z, .62, squash=.55, rough=.12, pieces=(2, 4), out=.0012); on = blur((ix >= 0).astype(np.float32), .6); tn, hu = (np.where(ix >= 0, r.normal(size=k + 1).astype(np.float32)[ix], 0) for _ in range(2)); sc = lerp(rgb * 1.10, C(128, 118, 103) * (.55 + .45 * clip01(lum(rgb) / .33))[..., None], (sstep(-.2, .5, tn) * .75)) * (1 + .09 * hu)[..., None]; rgb = lerp(rgb, sc, on * .9); con = np.clip(blur(on, 3) - on, 0, 1); rgb = rgb * (1 - .45 * con)[..., None]
    sel = clip01(.20 + 1.1 * top + .3 * sstep(1.0, .4, d)); rgb, z = roots(rgb, z, rng(964), n, pm, 15, (.04, .18), (.0018, .0040), [(84, 66, 47), (66, 51, 37), (104, 84, 61)], sel, .45)
    return dict(rgb=mean_to(rgb, C(90, 78, 64)), h=clip01(.5 + (blur(z, .6) - np.median(z)) / .10), raw=True)
_rag = []
def rags(s=64):
    """Irregular frayed pieces of cloth as tied into camouflage nets: colour, relief, mask."""
    if _rag: return _rag[0]
    r = rng(990); q = 4; m = s * q; Y, X = np.meshgrid((np.arange(m) + .5) / m - .5, (np.arange(m) + .5) / m - .5, indexing='ij'); wv, fr = zs(fbm(m, 1.4, 6, 60, 989)), zs(fbm(m, 1.0, 14, 120, 988)); S, Sh, Sa = [], [], []
    for v in range(16):
        th = np.arctan2(Y, X); rr = np.hypot(X * (1.5 + 1.1 * r.random()), Y); ph_ = r.random(6) * 6.283; rad = 0.36 + 0.75 * sum(w * np.cos((k + 2) * th + ph_[k]) for k, w in enumerate((.09, .09, .07, .06, .05, .04))); mask = rr < rad + np.roll(fr, v * 37, 0) * 0.014
        for _ in range(v % 3): a0 = r.random() * 6.283; dd = np.angle(np.exp(1j * (th - a0))); mask &= ~((np.abs(dd) < 0.06 + 0.35 * rr) & (rr > 0.10 + 0.12 * r.random()))
        fo = X * (r.random() - .5) * 1.8 + 0.10 * np.sin(Y * 11 + ph_[0]) + 0.05 * np.roll(wv, v * 53, 1); col = 1 + 0.42 * fo + 0.05 * np.roll(wv, v * 29, 0) - 0.12 * sstep(0.6, 1.0, rr / np.maximum(rad, 0.05)); c = np.repeat(col[..., None], 3, 2).astype(np.float32); S.append(cv2.resize(c, (s, s), interpolation=cv2.INTER_AREA)); Sa.append(cv2.resize(mask.astype(np.float32), (s, s), interpolation=cv2.INTER_AREA)); Sh.append(cv2.resize((fo * 9).astype(np.float32), (s, s), interpolation=cv2.INTER_AREA))
    _rag.append((np.stack(S), np.stack(Sh), np.stack(Sa))); return _rag[0]
@layer
def net():
    r = rng(991); rgb = np.ones((n, n, 3), np.float32) * C(80, 84, 52); z = np.full((n, n), -100.0, np.float32); K = 24; p = n / K; f = norm01(fbm(n, 2.2, 2, 9, 992)); cord = []
    for i in range(K):
        for j in range(K):
            x0, y0 = i * p, j * p; jx, jy = (r.normal(size=2) * 3); cord.append([x0, y0, 0, x0 + p / 2 + jx, y0 + jy, 0, x0 + p, y0, 0]); cord.append([x0, y0, 0, x0 + jx, y0 + p / 2 + jy, 0, x0, y0 + p, 0])
    P = np.array(cord); blades(rgb, z, P, np.tile([4.4, 4.4, 0.5, 0], (len(P), 1)), np.tile(np.concatenate([C(70, 68, 48)] * 3), (len(P), 1))); S, Sh, Sa = rags(); cols = [(74, 82, 46), (90, 97, 57), (108, 109, 70), (118, 106, 74), (100, 86, 60), (82, 92, 53)]; al = np.zeros_like(z); zc = norm01(fbm(n, 1.9, 3, 26, 993))
    for L, (cnt, h0, size) in enumerate(((1500, 2, (50, 84)), (1200, 14, (44, 74)), (800, 26, (36, 64)))):
        x, y = np.round(r.random(cnt) * K) * p + r.normal(size=cnt) * 7, r.random(cnt) * n; sw = r.random(cnt) < .5; x, y = np.where(sw, x, y), np.where(sw, y, x); k_ = r.random(cnt) < 0.25 + 1.0 * at(f, x, y); x, y, sw = x[k_], y[k_], sw[k_]; k = len(x); c = pick(cols, np.clip(at(zc, x, y) + r.normal(size=k) * 0.22, 0, 1), r, k, 0.08) * np.exp(r.normal(size=(k, 1)) * 0.09) * (0.86 + 0.09 * L); P = np.stack([x, y, h0 + 14 * r.random(k), np.where(sw, 0, 1.57) + r.normal(size=k) * 0.7, size[0] + (size[1] - size[0]) * r.random(k), (r.random(k) - .5) * 1.2, (r.random(k) - .5) * 1.0, np.where(r.random(k) < .5, 1, -1)], -1); sprites(rgb, z, al, S, Sh, Sa, r.integers(0, len(S), k), P, c)
    cov = (z > -50).astype(np.float32); zz = np.where(cov > 0, z, -8.0); rgb = shade_depth(rgb, zz, 12, 0.45, 0.8); wgt = blur(cov, 3) + 1e-3; fill = blur(rgb * cov[..., None], 3) / wgt[..., None]; w2 = blur(cov, 14) + 1e-3; fill2 = blur(rgb * cov[..., None], 14) / w2[..., None]; fill = lerp(fill2, fill, sstep(0.02, 0.2, wgt)); rgb = np.where(cov[..., None] > 0, rgb, fill); rgb = mean_to(rgb, C(94, 97, 64)); c5 = rsz(cov, (N, N)); print('net coverage', c5.mean(), (c5 > .5).mean()); return dict(rgb=rgb, h=clip01((c5 - 0.5) * 1.35 + 0.5), raw=True)
@layer
def bark_birch():
    r = rng(1021); X, Y = grid(); f, g = mott(1022, 2.1, 2, 14), mott(1023, 1.3, 14, 280); hz = fbm(n, 1.0, 10, 300, 1024, sx=9, sy=1); rgb = np.ones((n, n, 3), np.float32) * C(222, 218, 209) * (0.93 + 0.06 * f + 0.035 * hz * 0.6)[..., None]; pk = sstep(0.5, 0.9, mott(1025, 2.0, 2, 14)); rgb = lerp(rgb, rgb * C(214, 186, 160) / C(228, 228, 228), pk * 0.5); z = hz * 1.0 + fbm(n, 2.2, 3, 30, 1026) * 1.4 + 10; k = 520; x, y = r.random(k) * n, r.random(k) * n; L = 12 + 80 * r.random(k) ** 2.4; w = 2 + 5.0 * r.random(k) ** 2; le = segs(n, np.stack([x - L / 2, y, x + L / 2, y + r.normal(size=k) * 2, w * .6, w, 0.7 + .3 * r.random(k), 0.9 * np.ones(k)], -1), 0.8); rgb = lerp(rgb, C(70, 60, 54), clip01(le) * 0.85); z = z - le * 2.5
    dk, df = blob(1027, 0.075, 3, 14, 0.9, 0.14, 2.6, 1.0); rgb = lerp(rgb, C(48, 42, 38) * (0.7 + 0.7 * g)[..., None], dk * 0.92); ed = np.exp(-((df + 0.05) / 0.10) ** 2); rgb = lerp(rgb, C(170, 146, 124), ed * 0.4); z = z + dk * 4 + dk * g * 5; pe, pf = blob(1028, 0.06, 4, 18, 0.5, 0.05, 3.2, 1.0); rgb = lerp(rgb, C(214, 178, 146) * (0.9 + 0.2 * g)[..., None], pe * 0.55); z = z - pe * 1.5; gr = sstep(0.7, 1, mott(1029, 1.8, 3, 40)); rgb = lerp(rgb, C(150, 154, 130), gr * 0.35); return dict(rgb=mean_to(even(bump(rgb, z, 0.15, 0.4, 0.7), 260, 0.6, 0.6), C(208, 203, 193)), h=z)
# --- interiors and smooth things ------------------------------------------------------------------------------------------------------
@layer
def solar():
    a = load('osm:SolarPanel001/SolarPanel001_Color.jpg', 1024); f, g = mott(1141, 2.2, 2, 10), mott(1142, 1.3, 14, 300); L = lum(a); X, Y = grid(); rgb = recolor(a, C(36, 44, 58), 0.7, 1.15, 0.6); ln = sstep(0.42, 0.7, L); rgb = lerp(rgb, C(118, 126, 134), ln * 0.45); rgb = lerp(rgb, C(74, 88, 104), sstep(0.45, 1.0, f) * 0.25); rgb = lerp(rgb, C(112, 104, 90), sstep(0.55, 1.0, mott(1143, 1.8, 3, 60)) * 0.22); return dict(rgb=mean_to(rgb, C(42, 49, 61)), h=ln * 3 + g * 0.5)

@layer
def grain_stone():
    """Bare mineral grain for the view from close by: sand grains, pores, faint scratches. Laid over plaster, concrete, stone, tiles and roofing felt with a repeat of 1.2 m; nothing in it can be recognised a second time."""
    r = rng(2001); a, b, c = F(1.1, 60, 300, 2002), F(1.6, 18, 110, 2003), F(1.8, 5, 26, 2004); z = a * .55 + b * .40 + c * .25
    k = 5200; x, y = r.random(k) * n, r.random(k) * n; R = 1.6 + 3.6 * r.random(k) ** 3; g_, gi = domes(n, x, y, R, R * (.6 + .4 * r.random(k)), r.random(k) * 6.283, R * .55, .6); on = blur((gi >= 0).astype(np.float32), .6); tn = np.where(gi >= 0, r.normal(size=k + 1).astype(np.float32)[gi], 0)
    k = 900; x, y = r.random(k) * n, r.random(k) * n; R = 1.8 + 5.0 * r.random(k) ** 3; p_, pi = domes(n, x, y, R, R * (.55 + .45 * r.random(k)), r.random(k) * 6.283, 1.0, .7); pit = blur(clip01(p_ * 1.4), .7); s = scr(46, (14, 90), 2005, (.8, 1.7))
    z = z + g_ * .42 - pit * 2.0 - s * .7; t = .55 + a * .020 + b * .020 + c * .010 + on * tn * .060 - pit * .20 - crease(z, 2.0) * .06 + s * .05
    return dict(rgb=gmap(clip01(t), [(0, (62, 60, 57)), (.35, (116, 113, 108)), (.55, (150, 147, 142)), (.75, (180, 177, 171)), (1, (214, 210, 203))]) * (1 + (on * tn)[..., None] * np.array([.02, .0, -.025], np.float32)), h=z)
@layer
def grain_paint():
    """Close view of painted steel: orange-peel lacquer, hair scratches in all directions, chips down to primer and rust, dust. Laid over camouflage and car paint with a repeat of 1.2 m."""
    r = rng(2101); a, b = F(1.0, 70, 260, 2102), F(1.8, 5, 40, 2103); s1, s2 = scr(150, (10, 90), 2104, (.6, 1.3)), scr(60, (16, 150), 2105, (.8, 1.8)); q = zs(F(1.5, 40, 260, 2106)) + 1.3 * zs(F(2.2, 4, 14, 2107)); cq = np.percentile(q, 98.9); ch = sstep(0, .22, q - cq); ed = sstep(-.30, -.03, q - cq) * (1 - ch); core = sstep(.45, .9, q - cq); du = sstep(.6, 2.4, zs(F(1.3, 30, 300, 2108)) + .7 * b)
    t = .56 + a * .014 + b * .016 + s1 * .085 - s2 * .12 + ed * .10 - ch * .16; rgb = gmap(clip01(t), [(0, (58, 57, 55)), (.35, (112, 111, 108)), (.55, (148, 147, 144)), (.75, (178, 177, 173)), (1, (212, 210, 205))]); rgb = lerp(rgb, C(118, 98, 84), core * .7); rgb = lerp(rgb, C(166, 157, 140), du * .28); return dict(rgb=rgb, h=a * .30 + b * .25 - s2 * .8 - s1 * .25 - ch * 1.6 + ed * .25 + 3)
if __name__ == '__main__':
    import time
    for nm in sys.argv[1:] or list(LAYERS):
        t = time.time(); r_ = LAYERS[nm](); r_ = r_ if isinstance(r_, dict) else dict(rgb=r_[0], h=r_[1]); put(nm, **r_); print(nm, f'{time.time() - t:.1f}s', flush=True)
