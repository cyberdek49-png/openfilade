# Ground layers (1024 px). ground.py [names...] writes <work>/out/ground/<name>.png and <name>_h.png
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tx import *
OUT = WORK + '/out/ground/'; N = 1024; LAYERS = {}
SUN, SUN_D = 130, 262  # built-in light: autumn, summer and winter maps / desert maps
QF = float(os.environ.get('TXQ', 1))  # drawing size: 1 = final, .5 = quick test
def layer(f): LAYERS[f.__name__] = f; return f
# Real relief of each layer in metres. The terrain shader takes the full height range as about 18 cm, so flatter ground uses less of it.
TILE = __import__('regs').repeats('ground')
# Contrast per detail size (sd of relative linear luminance per octave; keys = wavelength in metres) and relief (rms slope per octave), set from measurements
# of the reference pictures: soft, no hard strokes, most of the structure between 0.3 and 2 m. Relief is multiplied by about 2.7 in light at 20 degrees of sun.
def B(*v): return dict(zip((.026, .053, .106, .21, .42, .85, 1.7, 3.4), v))
# Contrast on screen per detail size, light and shade included, as measured in the references (full-size screenshots at 25 to 70 px per metre), and the share of it that comes from relief.
WANT = dict(
    grass_autumn=(B(.020, .021, .024, .031, .044, .060, .066, .034), {.05: .10, .2: .12, .85: .16, 3.4: .06}, 20), grass_green=(B(.020, .021, .025, .033, .048, .066, .070, .036), {.05: .10, .2: .12, .85: .16, 3.4: .06}, 20), grass_dry=(B(.020, .022, .026, .033, .046, .058, .060, .030), {.05: .10, .2: .12, .85: .16, 3.4: .06}, 20),
    forest_floor=(B(.036, .050, .058, .054, .048, .050, .044, .022), {.05: .30, .2: .25, .85: .08, 3.4: .02}, 20), field_furrow=(B(.020, .026, .036, .056, .085, .046, .030, .012), {.05: .35, .2: .30, .45: .35, .85: .12, 3.4: .02}, 20), field_crop=(B(.020, .024, .031, .048, .076, .044, .032, .012), {.05: .30, .2: .25, .45: .30, .85: .15, 3.4: .02}, 20),
    dirt=(B(.022, .026, .032, .034, .034, .036, .032, .018), {.05: .40, .2: .30, .85: .12, 3.4: .03}, 20), mud=(B(.028, .040, .054, .068, .082, .082, .058, .026), .50, 20), gravel=(B(.022, .030, .042, .036, .024, .026, .024, .014), {.05: .40, .2: .35, .85: .06, 3.4: .02}, 20), asphalt=(B(.018, .020, .022, .024, .028, .032, .028, .016), {.05: .20, .2: .12, .85: .03, 3.4: .01}, 20),
    concrete_slab=(B(.016, .018, .022, .028, .036, .042, .038, .018), {.05: .25, .2: .20, .85: .06, 3.4: .01}, 20), rock=(B(.028, .042, .056, .068, .078, .080, .060, .028), .30, 20), scorch=(B(.030, .040, .052, .064, .076, .084, .070, .030), {.05: .30, .2: .25, .85: .08, 3.4: .02}, 20),
    snow=(B(.006, .008, .010, .012, .014, .015, .013, .007), .30, 18), snow_patchy=(B(.009, .011, .015, .022, .032, .040, .038, .022), {.05: .3, .2: .3, .85: .35, 3.4: .2}, 18), snow_trampled=(B(.012, .014, .018, .023, .028, .034, .034, .020), .4, 18), snow_furrow=(B(.010, .013, .020, .036, .062, .054, .034, .020), {.05: .3, .2: .3, .45: .45, .85: .30, 3.4: .3}, 18),
    sand=(B(.010, .012, .015, .020, .027, .034, .036, .024), {.05: .04, .2: .05, .85: .12, 3.4: .35}, 30), sand_ripple=(B(.009, .012, .017, .022, .030, .042, .042, .020), {.05: .2, .2: .35, .85: .40, 3.4: .3}, 30),
    rock_slab=(B(.030, .046, .062, .078, .092, .098, .084, .044), .30, 20), rock_desert=(B(.020, .030, .044, .062, .078, .080, .060, .026), {.05: .3, .2: .45, .85: .45, 3.4: .2}, 30), gravel_wash=(B(.022, .032, .048, .056, .046, .034, .030, .016), {.05: .35, .2: .45, .85: .12, 3.4: .03}, 30),
    flagstone=(B(.016, .022, .030, .040, .050, .052, .034, .016), {.05: .30, .2: .25, .85: .08, 3.4: .02}, 20), old_floor=(B(.016, .022, .030, .038, .046, .054, .046, .020), {.05: .30, .2: .25, .85: .08, 3.4: .02}, 20))
LIGHT_OF = dict(rock_desert='desert', gravel_wash='desert', snow='winter', snow_patchy='winter', snow_trampled='winter', snow_furrow='winter', sand='desert', sand_ripple='desert')
_LF = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'look.json')  # tables found by `ground.py tune`: they make the lit, tone-mapped picture reach WANT
import json
LOOK = {k: split(t, r_, e_) for k, (t, r_, e_) in WANT.items()}
def tables(name):
    try: d = json.load(open(_LF))[name]; return {float(k): v for k, v in d['albedo'].items()}, {float(k): v for k, v in d['slope'].items()}
    except Exception: return LOOK[name]
def tune(name, rounds=3):
    """Adjusts albedo contrast and relief per detail size until the layer, lit and tone-mapped as in the game, shows the contrast of the reference."""
    import qa; T = TILE[name]; want, share, _ = WANT[name]; q = np.load(f'{WORK}/raw/{name}.npy'); a, sl = [{l: tgt(v, l) for l in LAM} for v in LOOK[name]]; lw = np.array([.2126, .7152, .0722], np.float32); W_ = (int(T * 100), int(T * 100 / 1.732))
    def shown(rgb, h):
        g = s2l(qa.game(rgb, h, T, RANGE_M, 100, W_, LIGHT_OF.get(name, 'autumn'), ground=True)) @ lw; g = cv2.resize(g.astype(np.float32), None, fx=1, fy=1.732, interpolation=cv2.INTER_CUBIC); g = g / g.mean(); o = {}
        for l in LAM[1:]: s1, s2 = l / 1.414 * 100 / 6.283 * 1.2, l * 1.414 * 100 / 6.283 * 1.2; b = (blur(g, s1) if s1 > .3 else g) - blur(g, s2); o[l] = float(b.std())
        return o
    for _ in range(rounds):
        rgb = bandeq(q[..., :3], T, a, MEAN[name]); h = slopes(q[..., 3], T, sl); m = shown(rgb, h); flat_ = shown(np.broadcast_to(rgb.reshape(-1, 3).mean(0), rgb.shape).astype(np.float32), h); plain = shown(rgb, np.full_like(h, .5))
        for l in LAM:
            k = max(l, LAM[1]); w = tgt(want, l); sh = tgt(share, l) if isinstance(share, dict) else share; ka = w * math.sqrt(1 - sh) / max(plain[k], 1e-4) * (1 if l == k else tgt(want, l) / tgt(want, k) * a[k] / a[l]); ks = w * math.sqrt(sh) / max(flat_[k], 1e-4) * (1 if l == k else tgt(want, l) / tgt(want, k) * sl[k] / sl[l]); a[l] *= min(3, max(.33, ka)) ** .85; sl[l] *= min(3, max(.33, ks)) ** .85
    note(name, albedo={f'{k:g}': round(v, 4) for k, v in a.items()}, slope={f'{k:g}': round(v, 4) for k, v in sl.items()})
    print(name, 'shown', ' '.join('%.3f' % v for v in list(m.values())), '| wanted', ' '.join('%.3f' % tgt(want, l) for l in LAM[1:]), flush=True)
MEAN = dict(grass_blades=(128, 126, 112), soil=(104, 84, 65), rock_slab=(136, 121, 110), rock_desert=(168, 120, 80), gravel_wash=(174, 159, 137), flagstone=(152, 142, 128), old_floor=(112, 102, 89), grass_autumn=(150, 137, 60), grass_green=(101, 122, 54), grass_dry=(170, 150, 90), forest_floor=(116, 91, 60), field_furrow=(104, 85, 68), field_crop=(170, 145, 80), dirt=(121, 100, 79), mud=(74, 62, 52), gravel=(141, 132, 118), asphalt=(96, 95, 94), concrete_slab=(164, 160, 150), snow=(228, 229, 231), snow_patchy=(207, 200, 194), snow_trampled=(196, 191, 186), snow_furrow=(208, 201, 195), sand=(205, 170, 122), sand_ripple=(210, 176, 127), rock=(131, 125, 117), scorch=(36, 32, 29))
def note(name, **kv):
    """Keeps numbers of a layer in look.json."""
    try: d = json.load(open(_LF))
    except Exception: d = {}
    d.setdefault(name, {}).update(kv); t = _LF + f'.{os.getpid()}'; json.dump(d, open(t, 'w'), indent=1); os.replace(t, _LF)
def stretch(h):
    """Share of the full height range that a layer needs. It is stored stretched to 8 bits, so smooth snow and sand show no terraces; the shader multiplies by this number (manifest.ground.range)."""
    m = float(np.abs(h - .5).max()) * 2 * 1.01; return min(1.0, max(.02, math.ceil(m * 50) / 50))
def put(name, rgb, h, **_):
    if rgb.shape[0] != N: rgb = l2s(rsz(s2l(rgb), (N, N))); h = rsz(blur(h, rgb.shape[0] / 1024 * 0.7), (N, N))
    os.makedirs(WORK + '/raw', exist_ok=True); t = f'{WORK}/raw/{name}.{os.getpid()}.npy'; np.save(t, np.dstack([rgb, h]).astype(np.float32)); os.replace(t, f'{WORK}/raw/{name}.npy'); name in PHYS or tune(name); finish(name)
PHYS = {'grass_blades': 2.2, 'soil': 1.0, 'mud': 1.0, 'scorch': 1.0, 'dirt': 1.0, 'gravel': 1.0, 'sand': 1.0, 'sand_ripple': 1.0, 'snow_trampled': 1.0, 'field_furrow': 1.0, 'flagstone': 1.0, 'old_floor': 1.0, 'concrete_slab': 1.0, 'gravel_wash': 1.0, 'forest_floor': .6, 'asphalt': 1.0, 'field_crop': 1.0, 'snow_furrow': 1.0}  # layers whose height is stored as it is (z in m times this factor), so that single clods can lie on the neighbouring ground when the terrain shader blends by height
OVER = {}
def over(fn): OVER[fn.__name__[3:]] = fn; return fn  # on_<layer>(rgb, z in m, n): loose earth with its real size and height, laid on the finished ground below it
SMOOTH = {'snow', 'snow_patchy', 'snow_trampled', 'sand', 'sand_ripple', 'snow_furrow'}  # gentle relief: every step of the 8 bits would show in low sun, so pack.py stores these heights without loss
def dither(h, n=256):
    """Rounds a height (0..1) to 8 bits with blue noise, so that the steps turn into fine grain instead of contour lines."""
    a = rng(3).random((n, n)); f = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None]); G = 1 - np.exp(-(f / .3) ** 2 * 1.5)
    for _ in range(24): b = np.fft.irfft2(np.fft.rfft2(a - .5) * G, s=(n, n)); a = np.empty(n * n); a[np.argsort(b.ravel())] = (np.arange(n * n) + .5) / (n * n); a = a.reshape(n, n)
    k = h.shape[0] // n; return np.floor(h * 255 + .25 + .5 * np.tile(a, (k, k))) / 255
def finish(name):
    """Second half of every layer: contrast and relief per detail size, mean colour."""
    q = np.load(f'{WORK}/raw/{name}.npy'); rgb, h = q[..., :3], q[..., 3]; T = TILE[name]
    if name in PHYS: rgb = mean_to(even(rgb, 200, .5, .5), C(*MEAN[name])); h = .5 + .485 * np.tanh((h - np.median(h)) * PHYS[name] / RANGE_M / .485)
    elif name in LOOK: a, s = tables(name); rgb = bandeq(rgb, T, a, MEAN[name]); h = slopes(h, T, s)
    else: rgb = mean_to(rgb, C(*MEAN[name])); h = hnorm(h, 128, 1, 99, 0.5)
    if name in OVER:
        m = int(2048 * QF); rgb, z = OVER[name](l2s(np.maximum(rsz(s2l(rgb), (m, m)), 0)), rsz((h - .5) * RANGE_M, (m, m)), m); rgb = l2s(np.maximum(rsz(s2l(rgb), (N, N)), 0)); h = .5 + .485 * np.tanh(rsz(blur(z, m / N * .5), (N, N)) / RANGE_M / .485)
    save(OUT + name + '.png', rgb); rg = stretch(h); h = .5 + (h - .5) / rg; save(OUT + name + '_h.png', dither(h) if name in SMOOTH else h); note(name, range=rg)
def even(a, sigma=110, amt=0.8, chroma=0.7): return flatten(a, sigma * a.shape[0] / 1024, amt, chroma)
def tufts(n, spacing, seed, jitter=0.9):
    r = rng(seed); g = int(round(n / spacing)); X, Y = np.meshgrid(np.arange(g), np.arange(g)); k = g * g; x = (X.ravel() + .5 + (r.random(k) - .5) * jitter) * n / g; y = (Y.ravel() + .5 + (r.random(k) - .5) * jitter) * n / g; return x % n, y % n
def at(f, x, y): n = f.shape[0]; return f[np.mod(y.astype(int), n), np.mod(x.astype(int), n)]
def pick(cols, t, r, k, spread=0.12):
    """Colours along a ramp t (0..1) with random spread; cols = list of rgb 0..255."""
    c = np.array(cols, np.float32) / 255; q = np.clip(t + r.normal(size=k) * spread, 0, 1) * (len(c) - 1); i = np.minimum(q.astype(int), len(c) - 2); f = (q - i)[:, None]; return c[i] * (1 - f) + c[i + 1] * f

def grow(rgb, z, x, y, r, count, length, height, cols, base, tip, width=2.2, wind=(0.8, 0.5), wk=0.5, spread=0.35, tone=None, seed_heads=0, vs=0.12, z0=0.0, droop=0.55, lean=1.0):
    """Tufts of blades seen from above. x, y: tuft centres; length/height arrays in px; cols: ramp of body colours, tone: 0..1 per tuft."""
    k = len(x); idx = np.repeat(np.arange(k), count); m = len(idx); a = r.random(m) * 2 * np.pi; rad = np.sqrt(r.random(m)); L = length[idx] * (0.45 + 0.65 * r.random(m)); Hh = height[idx] * (0.5 + 0.6 * r.random(m))
    dx, dy = np.cos(a), np.sin(a); wx, wy = (at(w, x, y)[idx] if np.ndim(w) == 2 else np.full(m, w) for w in wind); sx = x[idx] + dx * rad * length[idx] * spread; sy = y[idx] + dy * rad * length[idx] * spread
    lx = dx * lean * (0.35 + 0.65 * rad) + wx * wk + r.normal(size=m) * 0.18; ly = dy * lean * (0.35 + 0.65 * rad) + wy * wk + r.normal(size=m) * 0.18; nx, ny = -ly, lx; bend = r.normal(size=m) * 0.16
    cx, cy = sx + lx * L * 0.42 + nx * bend * L, sy + ly * L * 0.42 + ny * bend * L; ex, ey = sx + lx * L + nx * bend * L * 0.3, sy + ly * L + ny * bend * L * 0.3
    P = np.stack([sx, sy, np.full(m, z0) + at(z, sx, sy).clip(0, 1e9) * 0, cx, cy, z0 + Hh * 1.25, ex, ey, z0 + Hh * droop], -1); t = (np.zeros(k) if tone is None else tone)[idx]; body = pick(cols, t, r, m, vs); br = np.exp(r.normal(size=m) * 0.13)[:, None]
    W = np.stack([width * (0.7 + 0.6 * r.random(m)), np.full(m, 0.8), (r.random(m) - .5) * 0.5, idx], -1); Cc = np.concatenate([body * base * br, body * br, clip01(body * tip * br)], -1); o = r.permutation(m); blades(rgb, z, P[o], W[o], Cc[o]); return idx
def shade_depth(rgb, z, rad, lo=0.35, k=1.0):
    """Darken what lies deep between taller neighbours."""
    d = (blur(z, rad) - z) / (blur(np.abs(z - blur(z, rad)), rad * 2).mean() + 1e-6); f = np.clip(1 - (d - 0.1) * 0.33 * k, lo, 1.12); return clip01(rgb * f[..., None])


@njit(cache=True, fastmath=True)
def _hairs(t, P, V, wrap=True):
    # Soft strokes blended over a tone field. P: x0 y0 cx cy x1 y1 width alpha ; V: value at root, middle, tip
    H, Wd = t.shape
    for b in range(P.shape[0]):
        x0, y0, cx, cy, x1, y1, w, a = P[b]; n = int(math.hypot(cx - x0, cy - y0) + math.hypot(x1 - cx, y1 - cy)) + 2
        for i in range(n + 1):
            s = i / n; u = 1 - s; x = u * u * x0 + 2 * u * s * cx + s * s * x1; y = u * u * y0 + 2 * u * s * cy + s * s * y1; dx = u * (cx - x0) + s * (x1 - cx); dy = u * (cy - y0) + s * (y1 - cy); d = math.hypot(dx, dy) + 1e-6; nx, ny = -dy / d, dx / d
            tp = min(1.0, s * 5 + .15) * min(1.0, (1 - s) * 1.8 + .08); m = .5 * w * (.35 + .65 * tp) + .5; k = int(m); v = V[b, 0] + (V[b, 1] - V[b, 0]) * s * 2 if s < .5 else V[b, 1] + (V[b, 2] - V[b, 1]) * (s * 2 - 1)
            for j in range(-k, k + 1):
                q = j / m; al = a * (1 - q * q) * tp; X = int(math.floor(x + nx * j)) % Wd; Y = int(math.floor(y + ny * j)) % H; t[Y, X] += (v - t[Y, X]) * al
def hairs(t, r, count, length, width, alpha, ang, base, order, spread=.3, jit=.05, tip=.04, bow=.10, sel=None, add=0.0, off=0.0):
    """Lays soft hairs over the tone field t: rooted where the field `base` gives their tone, drawn in the order of `order` so that high places hang over low ones."""
    n = t.shape[0]; x, y = r.random(count) * n, r.random(count) * n
    if sel is not None: k = r.random(count) < at(sel, x, y); x, y = x[k], y[k]
    k = len(x); a = at(ang, x, y) + r.normal(size=k) * spread; L = length[0] + (length[1] - length[0]) * r.random(k) ** 1.5; w = width[0] + (width[1] - width[0]) * r.random(k) ** 1.6; c, s = np.cos(a), np.sin(a); bw = r.normal(size=k) * bow * L; v = at(base, x, y) + r.normal(size=k) * jit + add; o = np.argsort(at(order, x, y) + r.random(k) * .5); x, y = x - s * off * w, y + c * off * w
    P = np.stack([x, y, x + c * L * .5 - s * bw, y + s * L * .5 + c * bw, x + c * L, y + s * L, w, np.full(k, alpha)], -1).astype(np.float32); _hairs(t, P[o], np.stack([v - tip * .5, v, v + tip], -1).astype(np.float32)[o])
WIND = .47    # main direction of the grass hairs (radians from +x towards +z). With the second look of the terrain shader, turned by 36 degrees, both lie within 18 degrees of the line of sight, as in the reference.
ACROSS = -1.10  # the same for things that run from left to right on the screen (sand grain, wind marks in snow)
DRIFT = -1.85   # and for long hollows that climb to the right on the screen
def fur(seed, ramp, soil, hues, T=9, thin=0.0, gaps=1.0, k_=1.0, n=None):
    """Meadow seen from above as long soft fur: broad soft hills and hollows, small dark gaps that wisps of hair hang over, everything combed by a curly wind. No outlined tufts.
    ramp = colours from the gaps to the tips, hues = two colour factors for broad patches."""
    n = n or int(2048 * QF); m = n // 2; pm = n / T; pl = m / T; w_ = pm / 227.6; r = rng(seed); up = lambda a: rsz(a, (n, n)).astype(np.float32); c = lambda v: int(v * k_ * (T / 9) ** 2); L = lambda a, b: (a * w_, b * w_)
    am = (WIND + fbm(m, 2.4, 1, max(2, T * .5), seed + 1) * .25 + fbm(m, 2.2, T * .45, T * 2.6, seed + 9) * .80).astype(np.float32); hill = zs(afbm(m, 2.0, max(1.5, T * .28), T * 2.0, seed + 2, DRIFT, 1.7) + .35 * fbm(m, 1.8, T * 1.2, T * 5, seed + 3)); hill = np.tanh(hill * .5) / .5
    w1 = zs(lic(fbm(m, 1.0, T * 3.5, T * 12, seed + 12), am, .46 * pl, 12)); w2 = zs(lic(fbm(m, .8, T * 11, T * 32, seed + 13), am, .30 * pl, 10)); w1, w2 = zs(np.exp(w1 * .42)), zs(np.exp(w2 * .34)); mid = zs(afbm(m, 1.4, T * .7, T * 2.6, seed + 16, DRIFT + .5, 1.6) + .55 * afbm(m, 1.0, T * 1.8, T * 5.0, seed + 17, ACROSS, 1.5))
    ga = afbm(m, 1.0, T * .8, T * 2.6, seed + 14, ACROSS - .25, 1.7) + .50 * fbm(m, 1.0, T * 2.2, T * 6, seed + 15) - .45 * hill - .55 * mid; ga = zs(ga) - .30 * w1 - .20 * w2; gap = sstep(.15, 2.3, ga) * gaps; q_ = hill * .072 + mid * .062; tone = .55 + np.where(q_ < 0, np.tanh(q_ / .16) * .16, q_) + w1 * .042 + w2 * .028 - gap * .070
    base, hs, gap, ang, w1 = up(tone), up(hill), up(gap), up(am), up(w1); t = base.copy(); od = (hs * .15 + w1 * .20 - gap * .5).astype(np.float32); f1 = fbm(n, 2.3, max(1, T * .22), T, seed + 4)
    hairs(t, r, c(30000), L(60, 190), L(8, 18), .22, ang, base, od, .20, .020, .02, bow=.10)                 # locks
    hairs(t, r, c(60000), L(45, 150), L(3.5, 8), .20, ang, base, od, .26, .020, .0, add=-.075, off=.8)       # the shade beside a strand
    hairs(t, r, c(110000), L(45, 150), L(3.2, 7.5), .36, ang, base, od, .28, .028, .03, bow=.13)             # strands
    hairs(t, r, c(200000), L(22, 90), L(1.4, 3.2), .50, ang, base, od, .40, .045, .045, bow=.16)             # blades
    hairs(t, r, c(20000), L(40, 140), L(2.0, 4.4), .62, ang, base, od, .50, .035, .04, add=.12, bow=.20, sel=clip01(.45 + .25 * hs + .3 * gap)); hairs(t, r, c(9000), L(30, 90), L(1.6, 3.4), .50, ang, base, od, .60, .03, .0, add=-.12, bow=.2)
    rgb = gmap(clip01(t), [(i / (len(ramp) - 1), v) for i, v in enumerate(ramp)])
    if thin: k = clip01(blur(gap, 3 * w_) * 1.3) * thin * sstep(.58, .34, t); rgb = lerp(rgb, C(*soil) * (.80 + .9 * (t - .30))[..., None], k)
    e = sstep(-1.4, 1.4, f1 * .6 + fbm(n, 2.1, T * .55, T * 2, seed + 7) * .4)[..., None]; rgb = rgb * (np.array(hues[0], np.float32) * (1 - e) + np.array(hues[1], np.float32) * e); return rgb, blur(hs * .6 + w1 * .22 - gap * 1.1, 5 * w_) + zs(blur(t, 1.6 * w_) - blur(t, 9 * w_)) * .06
_ls = {}
def leaf_set(shape, s=64):
    """Procedural leaf cut-outs with veins, folds and blemishes: neutral colour (mean about 1) x relief x mask."""
    if shape in _ls: return _ls[shape]
    r = rng({'leaf': 1, 'maple': 2, 'oak': 3, 'birch': 4, 'flower': 5, 'long': 6, 'chip': 7}[shape]); S, Sh, Sa = [], [], []; q = 4; m = s * q; Y, X = np.meshgrid((np.arange(m) + .5) / m - .5, (np.arange(m) + .5) / m - .5, indexing='ij'); vn = [norm01(fbm(256, 2, 2, 40, 70 + i)) for i in range(4)]
    for v in range(12 if shape != 'flower' else 6):
        th = np.arctan2(X, -(Y - 0.32)); rr = np.hypot(X, Y - 0.32); t = np.clip((0.40 - Y) / 0.84, 0, 1); veins = np.zeros((m, m), np.float32); wob = (vn[v % 4] - .5)
        if shape in ('leaf', 'birch', 'long'):
            w = {'leaf': 0.23, 'birch': 0.33, 'long': 0.09}[shape] * (0.85 + 0.3 * r.random()); pr = np.sin(np.pi * t ** (0.75 if shape == 'birch' else 0.9)) ** 0.8 * w * (1 + 0.08 * np.sin(t * 60) * (shape == 'birch')); bow = (r.random() - .5) * 0.25 * np.sin(np.pi * t); mask = (np.abs(X - bow) < pr) & (Y > -0.46) & (Y < 0.40); veins = np.exp(-((X - bow) / 0.012) ** 2) + 0.6 * np.exp(-((np.mod((Y + np.abs(X - bow) * 0.9) * 9, 1) - .5) / 0.09) ** 2)
            mask |= (np.abs(X - bow * 0.4) < 0.010) & (Y >= 0.38) & (Y < 0.49); d = np.abs(X - bow) / np.maximum(pr, 1e-3)
        elif shape == 'oak':
            lob = 0.20 + 0.075 * np.sin(t * 25 + r.random()); pr = np.sin(np.pi * np.clip(t, 0, 1) ** 0.8) ** 0.6 * lob * (0.7 + 0.5 * t); mask = (np.abs(X) < pr) & (Y > -0.46) & (Y < 0.40); mask |= (np.abs(X) < 0.011) & (Y >= 0.36) & (Y < 0.49); veins = np.exp(-(X / 0.012) ** 2) + 0.6 * np.exp(-((np.mod((Y + np.abs(X) * 0.7) * 6, 1) - .5) / 0.07) ** 2); d = np.abs(X) / np.maximum(pr, 1e-3)
        elif shape == 'maple':
            lobes = np.zeros_like(X); 
            for ang, ln in ((0, .74), (.72, .62), (-.72, .62), (1.5, .40), (-1.5, .40)):
                dd = np.angle(np.exp(1j * (th - ang))); al_ = rr * np.cos(dd); off = np.abs(rr * np.sin(dd)); u = al_ / ln; wd = 0.155 * np.clip(1 - u, 0, 1) ** 0.65 * (0.35 + 1.25 * np.clip(u, 0, 1)) * (1 + 0.35 * np.sign(np.sin(u * 17)) * np.clip(u * 1.4, 0, 1)); lobes = np.maximum(lobes, (off < wd) & (al_ > 0)); veins = np.maximum(veins, np.exp(-(off / 0.009) ** 2) * (al_ > 0) * (u < 0.95))
            mask = lobes > 0; mask |= (np.abs(X) < 0.010) & (Y >= 0.30) & (Y < 0.49); d = np.clip(rr / 0.7, 0, 1)
        elif shape == 'flower':
            r0 = np.hypot(X, Y); a0 = np.arctan2(Y, X); mask = r0 < 0.30 + 0.14 * np.cos(a0 * (5 + v % 3)); d = r0; veins = -1.2 * (r0 < 0.12)
        else: d = np.abs(X); mask = (np.abs(X) < 0.16 + 0.1 * vn[v % 4][:m, :m][0] ) & (np.abs(Y) < 0.42)
        fold = (r.random() - .5) * 0.5; col = 1.0 + 0.20 * veins + wob * 0.55 + fold * np.sign(X) * 0.35 - 0.18 * np.clip(d, 0, 1) ** 2; brown = sstep(0.62, 0.8, vn[(v + 1) % 4]); c = np.stack([col * (1 - 0.30 * brown), col * (1 - 0.45 * brown), col * (1 - 0.5 * brown)], -1)
        Sm = cv2.resize(mask.astype(np.float32), (s, s), interpolation=cv2.INTER_AREA); S.append(cv2.resize(c.astype(np.float32), (s, s), interpolation=cv2.INTER_AREA)); Sa.append(Sm); Sh.append(cv2.resize(((np.abs(X) * 2.5 * (1 if fold > 0 else -1) + (Y ** 2) * 3 * r.random() + wob) * 5).astype(np.float32), (s, s), interpolation=cv2.INTER_AREA))
    _ls[shape] = (np.stack(S), np.stack(Sh), np.stack(Sa)); return _ls[shape]

@layer
def grass_autumn():
    """Golden autumn meadow."""
    return fur(11, [(92, 78, 44), (120, 100, 50), (147, 124, 56), (173, 148, 62), (201, 175, 72), (226, 201, 88)], (122, 98, 74), ((1.0, .990, .955), (.99, 1.004, .985)), thin=.34)
@layer
def grass_green():
    """Olive green meadow with yellow tips."""
    return fur(23, [(58, 66, 34), (83, 91, 43), (109, 115, 53), (134, 138, 64), (158, 159, 77), (180, 176, 94)], (98, 86, 62), ((1.02, .99, .965), (.975, 1.006, .97)), thin=.35)
@layer
def grass_dry():
    """Pale straw-coloured grass of late summer and dry places, earth showing through."""
    return fur(37, [(104, 86, 58), (134, 113, 74), (162, 138, 91), (185, 161, 109), (205, 182, 129), (223, 203, 154)], (140, 116, 86), ((1.01, .988, .955), (.985, 1.0, .98)), thin=.75, gaps=1.25)
def bake(rgb, z, rel=1.0, k=0.35, a=0.6, radii=(3, 8, 22), az=SUN):
    """Soft built-in light and cavity darkening. z in px. The terrain shader shows every layer in two directions 90 degrees apart, so the light sits between both."""
    s = lit(z * rel, az, 42, 1.0, 1 - k); s = s / s.mean(); o = ao(z * rel, radii, a); return clip01(rgb * (s * o / o.mean())[..., None])
def straw(rgb, z, r, n, count, length, cols, width=1.6, lift=4, sel=None, ang=None, tip=1.05):
    x, y = r.random(count) * n, r.random(count) * n
    if sel is not None: k = r.random(count) < at(sel, x, y); x, y = x[k], y[k]
    k = len(x); a = r.random(k) * 6.283 if ang is None else ang[0] + r.normal(size=k) * ang[1]; L = length[0] + (length[1] - length[0]) * r.random(k) ** 1.5; b = r.normal(size=k) * 0.12 * L; dx, dy = np.cos(a) * L, np.sin(a) * L; z0 = at(z, x, y); zc = at(z, x + dx * .5, y + dy * .5); z1 = at(z, x + dx, y + dy); m = np.maximum(np.maximum(z0, z1), zc * 0.9) + lift
    P = np.stack([x, y, m, x + dx * .5 - np.sin(a) * b, y + dy * .5 + np.cos(a) * b, m + 1, x + dx, y + dy, m], -1); c = pick(cols, r.random(k), r, k, 0.1) * np.exp(r.normal(size=(k, 1)) * 0.12); W = np.stack([width * (0.7 + 0.7 * r.random(k)), width * (0.5 + 0.5 * r.random(k)), (r.random(k) - .5) * .7, np.arange(k)], -1); blades(rgb, z, P, W, np.concatenate([c * 0.92, c, c * tip], -1))
def clods(rgb, z, r, n, count, rad, col, seed, sink=0.35, squash=0.75, spread=0.13, sel=None, tex=None, power=2.6, planes=11, elong=0.35):
    """Angular lumps or stones pressed into the surface. rad = (min, max) px, most are small."""
    x, y = r.random(count) * n, r.random(count) * n
    if sel is not None: k = r.random(count) < at(sel, x, y); x, y = x[k], y[k]
    k = len(x); R = rad[0] + (rad[1] - rad[0]) * r.random(k) ** power; zb = at(blur(z, 4), x, y) - R * sink * squash; z2, ident, lx, ly, o = stones(n, x, y, zb, R, seed, planes, squash, elong=elong); hit = (ident >= 0) & (z2 > z); c = pick(col, r.random(k), r, k, 0.12) * np.exp(r.normal(size=(k, 1)) * spread); t = (lum(tex) / lum(tex).mean())[..., None] if tex is not None else 1.0
    new = c[o][np.maximum(ident, 0)] * t; rgb[...] = np.where(hit[..., None], new, rgb); z[...] = np.where(hit, z2, z); return hit

def litter(rgb, z, n, pm, seed, shape, per_m2, size, cols, sel=None, tilt=.35, lift=(.002, .012), curl=.35, bright=.14):
    """Fallen leaves lying loosely on the ground, z in m, size = smallest and largest length in m. Every leaf is bent a little and shades the ground beside it."""
    T = n / pm; r = rng(seed); k = int(per_m2 * T * T); x, y = r.random(k) * n, r.random(k) * n
    if sel is not None: q = r.random(k) < at(sel, x, y); x, y = x[q], y[q]; k = len(x)
    S, Sh, Sa = leaf_set(shape); zz = z * pm; b = at(blur(zz, .02 * pm), x, y); c = np.array(cols, np.float32)[r.integers(0, len(cols), k)] / 255 * np.exp(r.normal(size=(k, 1)) * bright) * (1 + r.normal(size=(k, 1)) * np.array([[.05, .0, -.06]])); P = np.stack([x, y, b + (lift[0] + (lift[1] - lift[0]) * r.random(k) ** 1.5) * pm, r.random(k) * 6.283, (size[0] + (size[1] - size[0]) * r.random(k)) * pm, (r.random(k) - .5) * 2 * tilt, (r.random(k) - .5) * 2 * tilt, np.where(r.random(k) < .5, 1, -1)], -1); al = np.zeros_like(zz); m0 = zz.copy(); sprites(rgb, zz, al, S, Sh * curl, Sa, r.integers(0, len(S), k), P, c)
    on = (zz > m0 + 1e-3).astype(np.float32); sh = np.clip(blur(on, .006 * pm) - on, 0, 1); return (rgb * (1 - .42 * sh)[..., None]).astype(np.float32), zz / pm, on
@layer
def forest_floor():
    """Woodland floor: dark crumbly humus mostly hidden under fallen leaves in faded browns, twigs, a little moss and thin grass."""
    T = 7; n = int(2048 * QF); pm = n / T; f, g = zs(fbm(n, 2.1, 2, 10, 42)), zs(fbm(n, 1.7, 8, 50, 43)); z = f * .0055 + g * .0045 + fbm(n, 1.8, T / .2, T / .02, 44) * .0022; z, i1, k1 = clumps(n, T, 45, [(.018, .045), (.007, .018)], (70, 800), None, z, .35, rough=.5, out=.0015); rgb = earthy(n, T, 46, z, i1, k1, ((54, 42, 32), (76, 60, 45), (98, 79, 59), (118, 97, 73), (140, 117, 90)), .4, .5, .5, .12, .02, .08, .03, .006); mo = sstep(1.2, 2.2, g * .8 - f * .5) * .7; rgb = lerp(rgb, gmap(clip01(.5 + .2 * fbm(n, 1.0, T / .05, T / .005, 47)), [(0, (68, 68, 34)), (.5, (92, 90, 46)), (1, (120, 116, 66))]), mo * .75)
    dens = clip01(.84 + .16 * f + .20 * g); rgb, z = roots(rgb, z, rng(48), n, pm, 26, (.05, .16), (.0018, .0034), [(150, 132, 84), (116, 104, 62), (134, 112, 74), (96, 92, 50)], 1.1 - dens, .3, .006); brown = [(100, 77, 55), (112, 87, 61), (124, 98, 68), (136, 109, 77), (112, 93, 71), (92, 72, 54)]; warm = brown + [(146, 116, 72), (134, 98, 60), (152, 127, 82)]
    for shp, c, sz, cl, sd in (('leaf', 190, (.050, .095), brown, 49), ('birch', 210, (.040, .070), warm, 50), ('oak', 90, (.075, .125), brown, 51), ('maple', 44, (.080, .135), warm, 52)): rgb, z, _ = litter(rgb, z, n, pm, sd, shp, c, sz, cl, dens, .16, (.001, .007), .22, .09)
    rgb, z = roots(rgb, z, rng(53), n, pm, 3.2, (.12, .55), (.005, .012), [(92, 76, 60), (112, 96, 78), (70, 58, 47)], None, .22, .010); zp = z * pm; rgb = rgb * (1 - .16 * crease(zp, .008 * pm) - .14 * crease(zp, .030 * pm))[..., None]; return lerp(rgb, blur(rgb, .09 * pm), .30).astype(np.float32), blur(z, 1.0)
def rowlines(n, T, R, seed, wob=.035, lam=(.35, 8), slope=.75, pair=.6, spread=.45):
    """Rows along U that differ from each other: place across the row in m (0 = crest), number of the row, how strong it is at each place (about -2.5 .. 2.5): long stretches along the row, every second row weaker."""
    pm = n / T; X, Y = np.meshgrid(np.arange(n), np.arange(n)); w = fbm(n, 2.0, 1, 5, seed, sx=.7, sy=3) * wob * pm + fbm(n, 1.7, 5, 40, seed + 1, sx=.8, sy=1.3) * .010 * pm; ph = (Y + w) / n * R; k = np.floor(ph).astype(int) % R; r = rng(seed + 2)
    u = np.fft.rfftfreq(n, 1 / n); a = np.where(u >= T / lam[1] * .999, np.maximum(u, 1) ** -slope, 0) * np.exp(-(u / (T / lam[0])) ** 4); S = np.stack([(lambda s: s / s.std())(np.fft.irfft((r.normal(size=len(u)) + 1j * r.normal(size=len(u))) * a, n)) for _ in range(R)]); o = r.normal(size=R) * spread + np.where(np.arange(R) % 2 == 0, pair, -pair); o -= o.mean()
    return ((ph % 1 - .5) * T / R).astype(np.float32), k, (S + o[:, None])[k, X].astype(np.float32)
@layer
def field_furrow():
    """Ploughed field, rows along U every 67 cm: broad rounded ridges of crumbly earth; every row is different: in places it stands sharp and full of clods up to two hands wide, in places rain has washed it flat; moist smooth furrows between, a little stubble turned under."""
    n = int(2048 * QF); T = 8; R = 12; pm = n / T; d, k, s = rowlines(n, T, R, 51, .045, lam=(.7, 8), slope=.9, pair=.35, spread=.55); f, g = zs(fbm(n, 2.2, 2, 9, 54)), zs(fbm(n, 1.8, 7, 40, 55)); al = zs(fbm(n, 1.5, 3, 60, 56, sx=.5, sy=3)); st = sstep(-1.7, 1.5, s + .35 * f); cr = np.cos(d * R / T * 6.2832 + .5 * fbm(n, 2.0, 4, 30, 63)) * .5 + .5
    z = cr ** .9 * (.012 + .027 * st) + f * .0050 + (g * .55 + al * .45) * .0052 * (.4 + .6 * cr) + fbm(n, 1.9, T / .16, T / .02, 57) * .0016; sel = clip01(.10 + (.10 + .85 * st) * cr + .16 * al - .10 * f)
    z, i1, k1 = clumps(n, T, 58, [(.10, .21), (.050, .10), (.024, .050)], (8, 60, 230), sel, z, .34, squash=.74, power=1.4); z, i2, k2 = clumps(n, T, 59, [(.010, .024)], (620,), clip01(sel + .15), z, .30, rough=.3, out=.0015); ix = np.where(i2 >= 0, i2 + k1, i1)
    rgb = earthy(n, T, 60, z, ix, k1 + k2, ((40, 31, 25), (64, 50, 40), (92, 74, 59), (119, 98, 79), (147, 125, 102)), .34, .55, .49, .15, .020, .11, .020, .010); moist = sstep(.50, .02, cr) * sstep(-1.4, 1.0, al + .6 * s); rgb = rgb * (1 - .16 * moist + .05 * (cr - .5) * st + .03 * f)[..., None]; r = rng(62)
    rgb, z = roots(rgb, z, r, n, pm, 4, (.04, .15), (.0024, .0048), [(142, 121, 86), (120, 100, 71), (160, 139, 101), (104, 84, 60)], clip01(.35 + .4 * al), .22, .005); return rgb, blur(z, .8)
@layer
def field_crop():
    """Ripe crop in rows along U every 67 cm, every row a little different: tufts of straw-coloured stalks and leaves leaning with the wind and running together over brown crumbly earth, thinner in places."""
    n = int(2048 * QF); T = 8; pm = n / T; R = 12; r = rng(72); d, k_, s = rowlines(n, T, R, 71, .045, lam=(.6, 8), slope=.9, pair=.12, spread=.35); rk = sstep(-1.9, 1.3, s); cr = (np.cos(d * R / T * 6.2832) * .5 + .5) ** .8; f, g = zs(fbm(n, 2.2, 2, 9, 73)), zs(fbm(n, 1.7, 6, 50, 74)); thin = sstep(.7, 2.0, f + .5 * g); z = cr * .010 + g * .003 + fbm(n, 1.8, T / .15, T / .015, 75) * .0012
    z, i1, k1 = clumps(n, T, 76, [(.030, .070), (.010, .030)], (20, 300), clip01(1.05 - .8 * cr), z, .3, rough=.6, out=.0015); rgb = earthy(n, T, 77, z, i1, k1, ((62, 49, 36), (88, 70, 51), (112, 91, 66), (134, 111, 82), (158, 134, 102)), .4, .5, .5, .12, .02, .08, .03, .006); rgb, z = roots(rgb, z, r, n, pm, 60, (.04, .16), (.0022, .0045), [(186, 160, 98), (158, 134, 80), (206, 184, 128)], None, .15, .004); g0 = z.copy()
    ramp = [(112, 91, 52), (134, 110, 61), (155, 130, 73), (173, 148, 86), (191, 167, 105), (208, 187, 130)]; zz = z * pm; wind = .35 + zs(fbm(n, 2.2, 1, 6, 78)) * .22; H = zs(fbm(n, 1.9, 8, 60, 79, sx=.6, sy=1.4))
    for m_, dns, L0, L1, w0, w1, up, sp in ((15, 380, .10, .22, .0040, .0080, .018, .60), (11, 460, .07, .17, .0028, .0055, .027, .85)):
        k = int(dns * T * T); x, y = r.random(k) * n, r.random(k) * n; q = r.random(k) < (.10 + .90 * at(cr, x, y) ** 1.8) * (1.05 - .70 * at(thin, x, y)) * (.70 + .45 * at(rk, x, y)); x, y = x[q], y[q]; k = len(x); tn = np.repeat(r.normal(size=k) * .10 + at(H, x, y) * .06, m_); x, y = np.repeat(x, m_) + r.normal(size=k * m_) * .014 * pm, np.repeat(y, m_) + r.normal(size=k * m_) * .014 * pm; k *= m_; a = at(wind, x, y) + r.normal(size=k) * sp; L = (L0 + (L1 - L0) * r.random(k) ** 1.3) * pm; u = up * pm * (.55 + .8 * r.random(k)); z0 = at(g0, x, y) * pm; bw = r.normal(size=k) * .14 * L; c, s_ = np.cos(a), np.sin(a)
        P = np.stack([x, y, z0, x + c * L * .45 - s_ * bw, y + s_ * L * .45 + c * bw, z0 + u * 1.5, x + c * L, y + s_ * L, z0 + u * (.5 + .6 * r.random(k))], -1); t = .46 + tn + r.normal(size=k) * .11 + (u / pm - up) * 1.6; V = np.concatenate([pick(ramp, t - .28, r, k, .02), pick(ramp, t, r, k, .03), pick(ramp, t + .10, r, k, .03)], -1); w = (w0 + (w1 - w0) * r.random(k)) * pm; o = np.argsort(z0 + u); blades(rgb, zz, P[o], np.stack([w, w * .45, (r.random(k) - .5) * .5, np.arange(k)], -1)[o], V[o])
    on = (zz > g0 * pm + 1.5).astype(np.float32); sh = np.clip(blur(on, .020 * pm) - on, 0, 1); rgb = rgb * (1 - .30 * sh - .13 * crease(zz, .006 * pm) - .10 * crease(zz, .025 * pm))[..., None]; return rgb.astype(np.float32), blur(zz / pm, .9)
@layer
def grass_blades():
    """Single blades of grass, combed by the wind, for the view from close by: terrain.js lays them over the meadows with a small repeat. Nearly colourless, so that every meadow keeps its own tone."""
    T = 1.8; n = 2048; pm = n / T; r = rng(77); rgb = np.full((n, n, 3), .16, np.float32) * C(120, 108, 88); z = np.full((n, n), -.004 * pm, np.float32); am = WIND + zs(fbm(n, 2.2, 1, 5, 78)) * .30; low = zs(fbm(n, 2.0, 5, 24, 79))
    ramp = [(58, 56, 42), (86, 84, 62), (116, 114, 86), (146, 143, 112), (178, 173, 142), (212, 206, 178)]
    for k, L0, L1, w0, w1, tone, z0, z1, side in ((15000, .04, .10, .0025, .0050, .22, .000, .004, 1.1), (17000, .06, .15, .0028, .0062, .46, .003, .010, .55), (6500, .08, .19, .0030, .0085, .70, .007, .015, .42)):
        x, y = r.random(k) * n, r.random(k) * n; lo = at(low, x, y); a = at(am, x, y) + r.normal(size=k) * side; L = (L0 + (L1 - L0) * r.random(k) ** 1.2) * pm; w = (w0 + (w1 - w0) * r.random(k) ** 1.6) * pm; up = (z0 + (z1 - z0) * r.random(k)) * pm; bw = r.normal(size=k) * .20 * L; c, s_ = np.cos(a), np.sin(a); x, y = x - c * L * .5, y - s_ * L * .5
        P = np.stack([x, y, up * .4, x + c * L * .45 - s_ * bw, y + s_ * L * .45 + c * bw, up * 1.3, x + c * L, y + s_ * L, up * (.5 + .5 * r.random(k))], -1); t = tone + r.normal(size=k) * .13 + lo * .05; q = r.random(k)[:, None]; hue = np.where(q < .4, C(112, 104, 78), np.where(q < .75, C(98, 108, 78), C(118, 100, 74))) / C(106, 104, 76); V = np.concatenate([pick(ramp, t - .16, r, k, .02) * hue, pick(ramp, t, r, k, .03) * hue, pick(ramp, t + .12, r, k, .04) * hue], -1); o = np.argsort(up)
        blades(rgb, z, P[o], np.stack([w, w * .30, (r.random(k) - .5) * .7, np.arange(k)], -1)[o], V[o])
    rgb = greyer(rgb * (1 - .30 * crease(z, .003 * pm) - .22 * crease(z, .010 * pm))[..., None], .55); return np.maximum(rgb, .01).astype(np.float32), blur(z / pm, .8)
def paint(n, seed, count, length, width, ang, fields, z=None, spread=0.35, jit=(0.0, 0.0, 0.0), bow=0.12):
    """Covers the tile with short brush strokes that carry the value of up to three fields from where they start: soft areas with a hand-made edge."""
    r = rng(seed); x, y = r.random(count) * n, r.random(count) * n; a = (at(ang, x, y) if np.ndim(ang) == 2 else ang) + r.normal(size=count) * spread; L = length[0] + (length[1] - length[0]) * r.random(count); w = width[0] + (width[1] - width[0]) * r.random(count); c, s_ = np.cos(a), np.sin(a); b = r.normal(size=count) * bow * L
    f = list(fields) + [fields[0]] * (3 - len(fields)); can = np.stack(f, -1).astype(np.float32).copy(); v = np.stack([at(q, x, y) + r.normal(size=count) * e for q, e in zip(f, jit)], -1); zz = (at(z, x, y) if z is not None else 0) + r.random(count); x0, y0 = x - c * L * .5, y - s_ * L * .5
    P = np.stack([x0, y0, zz, x - s_ * b, y + c * b, zz, x0 + c * L, y0 + s_ * L, zz], -1); W = np.stack([w, w * 0.6, np.zeros(count), np.zeros(count)], -1); blades(can, np.full((n, n), -1e9, np.float32), P, W, np.concatenate([v, v, v], -1)); return [can[..., k] for k in range(len(fields))]
def lumps(n, ppm, seed, sizes, count, warp_=0.16, flat=0.62, pw=0.42, sel=None, fill=0.0):
    """Loose earth: rounded clods of several sizes (m) heaped on each other, borders frayed. count = clods per square metre for each size. Returns height (m) and the clod index."""
    r = rng(seed); z = np.zeros((n, n), np.float32) + fill; ident = np.full((n, n), -1, np.int64); off = 0
    for sz, c in zip(sizes, count):
        k = int(c * (n / ppm) ** 2); x, y = r.random(k) * n, r.random(k) * n
        if sel is not None: q = r.random(k) < at(sel, x, y); x, y = x[q], y[q]; k = len(x)
        s_ = sz * (0.6 + 0.8 * r.random(k) ** 1.5); id2 = np.full((n, n), -1, np.int64); z2, id2 = domes(n, x, y, s_ * ppm * .5, s_ * ppm * .5 * (.62 + .38 * r.random(k)), r.random(k) * 6.283, s_ * flat * (.7 + .5 * r.random(k)), pw, z0=at(z, x, y) - s_ * flat * .42, base=z, ident=id2); ident = np.where(id2 >= 0, id2 + off, ident); z = z2; off += k
    w = np.mean(sizes) * ppm; hi = n / (w * .75); q = (fbm(n, 1.8, 5, hi, seed + 5) * w * warp_, fbm(n, 1.8, 5, hi, seed + 6) * w * warp_); X, Y = np.meshgrid(np.arange(n), np.arange(n)); ix, iy = np.mod((X + q[0]).astype(int), n), np.mod((Y + q[1]).astype(int), n); return warp(z, q[0], q[1]), ident[iy, ix]
def tone_of(ident, seed, base=0.5): t = rng(seed).random(int(ident.max()) + 2).astype(np.float32); return np.where(ident >= 0, t[ident], base).astype(np.float32)

def cells(n, size, seed, sx=1.0, sy=1.0, warp_=.2, jitter=.9, shear=0, m=1024, wlo=8):
    """Irregular stones, slabs or facets: periodic cells of about size*sx by size*sy px (at n px per tile), optionally slanted (shear = whole number of tiles).
    Returns the index of the cell, distance to its edge (px), local offsets from its centre (px)."""
    k = m / n; sz = size * k; r = rng(seed); g = (max(2, int(round(m / (sz * sx)))), max(2, int(round(m / (sz * sy))))); X, Y = np.meshgrid(np.arange(g[0]), np.arange(g[1])); c = g[0] * g[1]; pts = np.stack([(X.ravel() + .5 + (r.random(c) - .5) * jitter + .5 * (Y.ravel() % 2)) * m / g[0], (Y.ravel() + .5 + (r.random(c) - .5) * jitter) * m / g[1]], -1); pts[:, 0] %= m; pts[:, 1] %= m
    a = (m / g[0]) / (m / g[1]); t = cKDTree(np.mod(pts * [1, a], [m, m * a]), boxsize=[m, m * a]); w = sz * min(sx, sy) * warp_; hi = m / max(3, sz * min(sx, sy) * .3); XX, YY = np.meshgrid(np.arange(m, dtype=np.float64), np.arange(m, dtype=np.float64)); q0, q1 = fbm(m, 1.7, wlo, hi, seed + 1) * w * min(2.5, max(1, sx / sy) ** .5), fbm(m, 1.7, wlo, hi, seed + 2) * w
    U = np.mod(XX + q0, m) % m; V = np.mod(YY + q1 + shear * XX, m) % m; d, i = t.query(np.stack([U.ravel(), (V * a).ravel() % (m * a)], -1), k=2, workers=2); d = d.reshape(m, m, 2); i = i.reshape(m, m, 2); dx = np.mod(U - pts[i[..., 0], 0] + m / 2, m) - m / 2; dy = np.mod(V - pts[i[..., 0], 1] + m / 2, m) - m / 2
    bx = np.mod(pts[i[..., 1], 0] - pts[i[..., 0], 0] + m / 2, m) - m / 2; by = np.mod(pts[i[..., 1], 1] - pts[i[..., 0], 1] + m / 2, m) - m / 2; e = (bx * bx + by * by) * .5 - (dx * bx + dy * by) if a == 1 else ((d[..., 1] ** 2 - d[..., 0] ** 2) * .5); L = np.hypot(bx, by * (1 if a == 1 else a * a)) + 1e-6; e = e / L
    f = n / m; up = lambda q: rsz(q.astype(np.float32), (n, n)); ii = i[..., 0]; ii = np.repeat(np.repeat(ii, n // m, 0), n // m, 1); return ii, up(np.maximum(e, 0)) * f, np.repeat(np.repeat(dx, n // m, 0), n // m, 1).astype(np.float32) * f, np.repeat(np.repeat(dy, n // m, 0), n // m, 1).astype(np.float32) * f, c
def courses(n, hts, wds, seed, wob=2.0, joint=0):
    """Rectangular stones in courses along U: hts, wds = range of heights and widths in px. Returns index, distance to the edge (px), offsets from the centre as shares (-1..1)."""
    r = rng(seed); H = []; 
    while sum(H) < n * .985: H.append(hts[0] + (hts[1] - hts[0]) * r.random())
    H = np.array(H) * n / sum(H); y = np.concatenate([[0], np.cumsum(H)]); X, Y = np.meshgrid(np.arange(n) + .5, np.arange(n) + .5); wx, wy = fbm(n, 1.8, 8, 120, seed + 1) * wob, fbm(n, 1.8, 8, 120, seed + 2) * wob; V = np.mod(Y + wy, n); row = np.clip(np.searchsorted(y, V, 'right') - 1, 0, len(H) - 1); idn = np.zeros((n, n), np.int64); du = np.zeros((n, n), np.float32); wd = np.ones((n, n), np.float32); base = 0; U = np.mod(X + wx, n)
    for k in range(len(H)):
        W = []
        while sum(W) < n - wds[0] * .5: W.append(wds[0] + (wds[1] - wds[0]) * r.random())
        W = np.array(W) * n / sum(W); x = np.concatenate([[0], np.cumsum(W)]); m = row == k; u = np.mod(U[m] + r.random() * n, n); c = np.clip(np.searchsorted(x, u, 'right') - 1, 0, len(W) - 1); idn[m] = base + c; du[m] = u - x[c]; wd[m] = W[c]; base += len(W)
    dv = (V - y[row]).astype(np.float32); hd = H[row].astype(np.float32); e = np.minimum(np.minimum(du, wd - du), np.minimum(dv, hd - dv)); eu, ev = np.minimum(du, wd - du), np.minimum(dv, hd - dv); rad = joint + 10; cor = np.where((eu < rad) & (ev < rad), rad - np.hypot(rad - eu, rad - ev), np.minimum(eu, ev)); return idn, cor.astype(np.float32), du / wd * 2 - 1, dv / hd * 2 - 1, base
def per(ids, count, seed, kind='u'): r = rng(seed); return (r.random(count) if kind == 'u' else r.normal(size=count)).astype(np.float32)[ids]
def spill(n, seed, count, length, width, ang, base, z, ramp, spread=.4, jit=.05, tip=.03, lift=.1):
    """Brush strokes over the whole tile: colour from the field `base` at their root (ramp 0..1), drawn in the order of z."""
    r = rng(seed); x, y = r.random(count) * n, r.random(count) * n; a = (at(ang, x, y) if np.ndim(ang) == 2 else ang) + r.normal(size=count) * spread; L = length[0] + (length[1] - length[0]) * r.random(count) ** 1.4; w = width[0] + (width[1] - width[0]) * r.random(count); v = at(base, x, y) + r.normal(size=count) * jit; z0 = at(z, x, y) + r.random(count) * lift; c, s_ = np.cos(a), np.sin(a); bw = r.normal(size=count) * .12 * L; t = clip01(base)[..., None].repeat(3, 2).astype(np.float32); o = np.argsort(z0)
    P = np.stack([x, y, z0, x + c * L * .5 - s_ * bw, y + s_ * L * .5 + c * bw, z0, x + c * L, y + s_ * L, z0], -1); blades(t, np.full((n, n), -1e9, np.float32), P[o], np.stack([w, np.full(count, .85), 0 * w, 0 * w], -1)[o], np.stack([v, v, v + tip], -1).repeat(3, 1)[o]); return t[..., 0], gmap(clip01(t[..., 0]), [(i / (len(ramp) - 1), q) for i, q in enumerate(ramp)])

@layer
def dirt():
    """Packed earth of paths and yards: smooth trodden crust with shallow dents, fine grit, a few crumbs, small stones and hairline cracks."""
    T = 6; n = int(2048 * QF); pm = n / T; f, g = zs(fbm(n, 2.4, 2, 9, 61)), zs(fbm(n, 2.0, 6, 40, 62)); loose = sstep(.3, 1.8, .7 * g + .5 * zs(fbm(n, 1.8, 3, 18, 63))); z = f * .0045 + g * .0032 + fbm(n, 1.7, T / .16, T / .012, 64) * .0011
    ck, _ = rifts(n, [(q[0] * n, q[1] * n, q[2] * 6.28, (.3 + .7 * q[3]) * pm, 2.2) for q in rng(65).random((26, 4))], 66, 70, .5, .2, .35, 2, soft=.8, chip=.1); ck = clip01(ck) * (1 - loose); z = z - ck * .004; sel = clip01(.10 + .75 * loose)
    z, i1, k1 = clumps(n, T, 67, [(.035, .075), (.014, .034)], (3.5, 46), sel, z, .38, squash=.62, rough=.6, power=1.8); z, i2, k2 = clumps(n, T, 68, [(.006, .015), (.0035, .007)], (420, 1500), clip01(sel * .8 + .12), z, .38, squash=.62, rough=.2, out=.001); ix = np.where(i2 >= 0, i2 + k1, i1)
    rgb = earthy(n, T, 69, z, ix, k1 + k2, ((74, 57, 42), (98, 78, 59), (120, 98, 76), (140, 117, 93), (164, 141, 114)), .3, .5, .53, .14, .024, .09, .034); rgb = rgb * (1 - .40 * ck)[..., None]; pol = sstep(.6, -.9, loose * 1.5 + .4 * f); rgb = lerp(rgb, C(134, 112, 89) * (1 + .035 * fbm(n, 1.3, T / .3, T / .01, 70) + .03 * g)[..., None], pol * .35)
    rgb, z = pebbles(rgb, z, n, pm, 78, 34, (.010, .042), ((150, 140, 126), (120, 110, 98), (168, 156, 138), (106, 92, 78)), .4, .006, 2.2, .95); r = rng(79); rgb, z = roots(rgb, z, r, n, pm, 2.5, (.02, .09), (.0014, .003), [(172, 150, 100), (140, 116, 80), (192, 172, 124)], bow=.2); return rgb, blur(z, .8)
def roots(rgb, z, r, n, pm, per_m2, length, width, cols, sel=None, bow=.45, lift=.004, pieces=3):
    """Thin curved rootlets and grass bits lying on the ground, with a soft contact shadow. Lengths in m, z in m."""
    T = n / pm; k = int(per_m2 * T * T); x, y = r.random(k) * n, r.random(k) * n
    if sel is not None: q = r.random(k) < at(sel, x, y); x, y = x[q], y[q]; k = len(x)
    a = r.random(k) * 6.283; L = (length[0] + (length[1] - length[0]) * r.random(k) ** 1.6) * pm / pieces; w = (width[0] + (width[1] - width[0]) * r.random(k)) * pm; c = np.array(cols, np.float32)[r.integers(0, len(cols), k)] / 255 * np.exp(r.normal(size=(k, 1)) * .14); S, V = [], []; sh = np.zeros((n, n), np.float32)
    for i in range(pieces):
        b = r.normal(size=k) * bow; x1, y1 = x + np.cos(a + b * .5) * L, y + np.sin(a + b * .5) * L; S.append(np.stack([x, y, x + np.cos(a) * L * .5, y + np.sin(a) * L * .5, x1, y1], -1)); V.append(c); x, y, a = x1, y1, a + b
    S, V = np.concatenate(S), np.concatenate(V); W = np.tile(w, pieces); zz = z * pm; q = np.maximum(at(zz, S[:, 0], S[:, 1]), at(zz, S[:, 4], S[:, 5])) + lift * pm; P = np.stack([S[:, 0], S[:, 1], q, S[:, 2], S[:, 3], q + 1, S[:, 4], S[:, 5], q], -1); m0 = zz.copy(); blades(rgb, zz, P, np.stack([W, W * .8, (r.random(len(q)) - .5) * .6, np.arange(len(q))], -1), np.concatenate([V * .9, V, V * 1.05], -1)); on = (zz > m0 + 1e-3).astype(np.float32); sh = np.clip(blur(on, 2.2) - on, 0, 1); return rgb * (1 - .55 * sh)[..., None], np.where(on > 0, m0 + np.minimum(zz - m0, lift * pm), zz) / pm
SOILS = ((36, 25, 17), (61, 44, 31), (92, 70, 50), (121, 95, 69), (150, 121, 90))
def earthy(n, T, seed, z, idn, k, ramp=SOILS, wet=.5, dry=.5, tone=.5, var=.15, hue=.022, up=.13, grit=.022, drift=.02):
    """Colours crumbly earth from its own shape: moist and dark in the hollows, dry and light on the crumbs that stick out, every clod a little different."""
    pm = n / T; zp = z * pm; r = rng(seed + 40); f, g = zs(fbm(n, 2.2, 1, 7, seed + 41)), fbm(n, 1.2, T / .10, T / .005, seed + 42); tc = np.where(idn >= 0, r.normal(size=k + 1).astype(np.float32)[idn], 0); hc = np.where(idn >= 0, r.normal(size=k + 1).astype(np.float32)[idn], 0); c1, c2, c3 = crease(zp, .005 * pm), crease(zp, .018 * pm), crease(zp, .065 * pm); up_ = zp - blur(zp, .022 * pm); up_ = np.clip(up_ / (np.percentile(up_, 97) + 1e-6), 0, 1.3)
    low = sstep(.2, -1.7, zs(blur(z, .04 * pm) - blur(z, .40 * pm)) + .15 * f); t = tone + tc * var * .5 + f * .018 + g * grit + up_ * up * dry * 2 - (c1 * .10 + c2 * .17 + c3 * .12) - low * .16 * wet; rgb = gmap(clip01(blur(t.astype(np.float32), .5)), [(i / (len(ramp) - 1), c) for i, c in enumerate(ramp)]); return rgb * (1 + (hc * hue + f * drift)[..., None] * np.array([.9, .0, -1.1], np.float32)) * (1 + (low * wet * .10)[..., None] * np.array([.3, -.2, -.6], np.float32))
def dug(n, T, seed):
    """Freshly dug earth: sieved fine soil, crumbs and rounded clods of 1 to 15 cm, moist and dark in the hollows, dry light crumbs on top, rootlets and bits of grass. T = size of the picture in m; gives colour and height in m."""
    pm = n / T; f, g = fbm(n, 2.2, max(1, T * .75), T * 2.25, seed + 1), fbm(n, 1.8, T * 1.5, T * 6.5, seed + 2); heap = zs(.6 * f + g); z = heap * .006 + fbm(n, 2.0, T / .30, T / .05, seed + 3) * .0035; sel = clip01(.55 + .30 * heap)
    z, i1, k1 = clumps(n, T, seed + 4, [(.080, .16), (.045, .085), (.022, .048)], (11, 58, 210), sel, z, .22, power=1.25); z, i2, k2 = clumps(n, T, seed + 5, [(.010, .023), (.005, .010)], (800, 2600), clip01(sel + .2), z, .25, rough=.35, out=.0012); ix = np.where(i2 >= 0, i2 + k1, i1)
    rgb = earthy(n, T, seed + 6, z, ix, k1 + k2); r = rng(seed + 7); rgb, z = roots(rgb, z, r, n, pm, 5, (.03, .11), (.0012, .0028), [(150, 122, 88), (118, 88, 60), (176, 152, 116)]); rgb, z = roots(rgb, z, r, n, pm, 7, (.03, .10), (.0018, .0038), [(168, 146, 84), (142, 124, 70), (190, 170, 112)], bow=.2)
    return rgb, blur(z, .7)
@layer
def soil():
    """Freshly dug earth beside trenches and round shell holes."""
    return dug(int(2048 * QF), 4, 400)
def prints(n, pts, L, W, r, tread=0.25, soft=0.16):
    """Boot prints as a height field: sole and heel pressed in (negative), small raised rim."""
    z = np.zeros((n, n), np.float32); m = int(L * 0.8); yy, xx = np.mgrid[-m:m + 1, -m:m + 1].astype(np.float32)
    for x, y, a, d in pts:
        fx = x - int(x); u = (xx - fx) * math.cos(a) + yy * math.sin(a); v = -(xx - fx) * math.sin(a) + yy * math.cos(a); t = u / L * 2; w = v / W * 2; qs = np.sqrt(((t - 0.30) / 0.68) ** 2 + (w / 0.98) ** 2); qh = np.sqrt(((t + 0.62) / 0.36) ** 2 + (w / 0.78) ** 2); q = np.minimum(qs, qh); q = q + 0.05 * np.sin(np.arctan2(w, t) * 5 + x); ins = 1 - sstep(1 - soft * 2, 1 + soft, q); rim = np.exp(-((q - 1.28) / 0.16) ** 2) * 0.30; tr = tread * sstep(-0.2, 0.2, np.sin(u * 6.283 / (L * 0.085)))
        p = (-ins * (1 - tr) + rim * (1 - ins)) * d; ix = np.ix_((np.arange(-m, m + 1) + int(y)) % n, (np.arange(-m, m + 1) + int(x)) % n); z[ix] = np.where(np.abs(p) > np.abs(z[ix]) * 0.7, p, z[ix])
    return z
def tracks(n, count, width, gauge, r, seed, block=20, chev=True):
    """Tyre tracks: returns depth (0..1 pressed), tread pattern."""
    d = np.zeros((n, n), np.float32); tr = np.zeros((n, n), np.float32); Y, X = np.mgrid[0:n, 0:n].astype(np.float32)
    for i in range(count):
        hor = i % 2 == 0; c0 = r.random() * n; ph = r.random() * 6.283; A = n * (0.03 + 0.05 * r.random()); t, o = (X, Y) if hor else (Y, X); mid = c0 + A * np.sin(t / n * 6.283 + ph) + A * 0.3 * np.sin(t / n * 12.566 + ph * 2)
        for s in (-0.5, 0.5):
            q = np.mod(o - mid - s * gauge + n / 2, n) - n / 2; m = 1 - sstep(width * 0.44, width * 0.54, np.abs(q)); nb = round(n / block); k = np.sin((t / n * nb + (np.abs(q) / width * 1.5 if chev else 0)) * 6.283); e = sstep(-0.1, 0.35, k) * (np.abs(q) > width * 0.05) * m; better = m > d; tr = np.where(better | (m > 0.5), e, tr); d = np.maximum(d, m)
    return d, tr

def crumple(n, lo, hi, seed, bend=.35, sharp=.16):
    """Kneaded earth: rounded lumps pressed against each other with creases between them (billowed noise, bent by itself)."""
    w = n / lo * bend; a = fbm(n, 1.9, lo, hi, seed); a = warp(a, fbm(n, 2.4, max(1, lo * .4), lo * 2.2, seed + 1) * w, fbm(n, 2.4, max(1, lo * .4), lo * 2.2, seed + 2) * w); return zs(np.sqrt(a * a + sharp * sharp))
@layer
def mud():
    """Churned wet earth of ruts, craters and trodden yards: soft lumps pressed into smooth dark mud, crumbs on top, a few stalks."""
    T = 6; n = int(2048 * QF); pm = n / T; f, g = zs(fbm(n, 2.2, 3, 10, 71)), zs(fbm(n, 1.9, 7, 34, 72)); base = f * .006 + g * .0050; sel = clip01(.62 + .30 * g)
    z, i1, k1 = clumps(n, T, 74, [(.13, .25), (.07, .14), (.035, .075)], (8, 34, 80), sel, base, .36, squash=.56, rough=.7, pieces=(6, 11), power=1.2, out=.003); on = blur((z - base > .0025).astype(np.float32), .006 * pm); wet = 1 - on; z = lerp(z, blur(z, .012 * pm), clip01(.35 + .65 * wet)) + fbm(n, 2.4, T / .5, T / .03, 80) * .0011
    z, i2, k2 = clumps(n, T, 75, [(.012, .028), (.0045, .012)], (90, 520), clip01(.22 + .6 * on), z, .32, rough=.0, out=.0012); ix = np.where(i2 >= 0, i2 + k1, i1); z = z + fbm(n, 2.0, T / .07, T / .014, 79) * .0004
    rgb = earthy(n, T, 76, z, ix, k1 + k2, ((25, 18, 13), (43, 32, 24), (67, 52, 39), (93, 74, 56), (122, 100, 77)), .8, .5, .50, .12, .02, .055, .026); rgb = lerp(rgb, C(50, 39, 30) * (1 + .06 * g + .05 * fbm(n, 1.4, T / .2, T / .008, 78))[..., None], wet * .55); rgb, z = roots(rgb, z, rng(77), n, pm, 1.6, (.03, .12), (.0016, .0032), [(100, 84, 54), (84, 66, 44), (118, 102, 70)], None, .25); return rgb, blur(z, .9)
@layer
def gravel():
    """Gravel road: crushed stone of 1 to 6 cm rolled into grey-brown fines, loose stones lying thicker in some places, smooth rolled stretches where only their tops show."""
    T = 5; n = int(2048 * QF); pm = n / T; r = rng(103); f, g, c = zs(fbm(n, 2.3, 2, 8, 101)), zs(fbm(n, 1.9, 6, 36, 102)), zs(fbm(n, 1.7, T / .5, T / .05, 108)); fine = fbm(n, 1.0, T / .05, T / .004, 106)
    loose = sstep(-1.0, 2.0, .8 * f + .7 * g + .4 * c); base = f * .0016 + g * .0013 + c * .0002 + fine * .00045; z = base.copy(); ix = np.full((n, n), -1, np.int32); off = 0; sz = []
    for d0, d1, per_, lo, sink, sq in ((.0035, .008, 9000, .60, .20, .80), (.008, .016, 2600, .34, .28, .74), (.016, .030, 680, .20, .34, .68), (.030, .052, 95, .14, .40, .62), (.052, .080, 6, .10, .45, .52)):
        k = int(per_ * T * T); x, y = r.random(k) * n, r.random(k) * n; q = r.random(k) < lo + (1 - lo) * at(loose, x, y); x, y = x[q], y[q]; k = len(x); R = .5 * (d0 + (d1 - d0) * r.random(k) ** 1.3)
        if d1 < .010: z2, i2 = domes(n, x, y, R * pm, R * pm * (.62 + .36 * r.random(k)), r.random(k) * 6.283, R * sq * 1.3, .55, z0=at(z, x, y) - R * sink, base=z)
        else: z2, i2, _, _, o = stones(n, x, y, at(z, x, y) * pm - R * pm * sink * sq, R * pm, 103 + off % 97, 9, sq, base=z * pm, elong=.75); z2 = z2 / pm; i2 = np.where(i2 >= 0, o[np.maximum(i2, 0)], -1)
        ix = np.where(i2 >= 0, i2.astype(np.int32) + off, ix); z = z2.astype(np.float32); off += k; sz.append(R); del z2, i2
    fill = blur(z, .030 * pm) - .0019 - .0018 * loose; dust = sstep(-.0008, .0014, fill - z); z = np.maximum(z, lerp(z, fill, .9)) + fine * .0002; on = blur((ix >= 0).astype(np.float32) * (1 - dust), .5)
    sz = np.concatenate(sz + [np.zeros(1, np.float32)]); kd = r.random(off + 1); kd[-1] = .5; tn = r.normal(size=off + 1).astype(np.float32); big = np.clip((sz - .004) / .012, 0, 1).astype(np.float32)
    pal = np.select([kd[:, None] < .46, kd[:, None] < .72, kd[:, None] < .84, kd[:, None] < .93], [C(130, 122, 111)[None], C(134, 118, 97)[None], C(102, 97, 91)[None], C(152, 144, 130)[None]], C(122, 101, 86)[None]) * (1 + .10 * tn)[:, None]; pal = lerp(np.broadcast_to(C(136, 124, 107), pal.shape), pal, (.45 + .55 * big)[:, None]).astype(np.float32)
    up_ = np.clip(zs(z - blur(z, .012 * pm)), -2, 2); st = pal[np.where(ix >= 0, ix, off)] * (1 + .055 * fine + .045 * up_)[..., None]; fi = C(124, 110, 91) * (1 + .085 * fine + .008 * c + .022 * g + .018 * f)[..., None]; film = clip01(.18 + .30 * (1 - loose) + .06 * fine)
    rgb = lerp(fi, lerp(st, fi, film), on); con = np.clip(blur(on, .005 * pm) - on, 0, 1); rgb = rgb * (1 - .42 * con)[..., None]; rgb, z = roots(rgb, z, rng(107), n, pm, 1.2, (.02, .07), (.0014, .0028), [(160, 140, 98), (128, 108, 78)], bow=.2)
    return clip01(rgb), blur(z, .6)
@layer
def asphalt():
    """Worn asphalt: grit and small stones standing out of grey tar, smoother rolled stretches, fine branching cracks with ravelled edges, pale dust lying between the stones, loose chippings. No repairs or other marks that would show the repeat along a road."""
    T = 6; n = int(2048 * QF); pm = n / T; r = rng(111); f, g, c = zs(fbm(n, 2.2, 2, 9, 114)), zs(fbm(n, 1.6, 9, 70, 115)), zs(fbm(n, 2.0, 4, 24, 116)); fine = fbm(n, .7, T / .03, T / .0045, 112)
    open_ = clip01(.80 + .10 * g + .08 * c); z = f * .0016 + c * .0009 + g * .0004; z, ix, k_ = clumps(n, T, 121, [(.018, .032), (.011, .019), (.006, .011)], (420, 2300, 6500), open_, z, .06, squash=.26, rough=.05, pieces=(1, 3), out=.0004); st = ix >= 0; tn, hu = (np.where(st, r.normal(size=k_ + 1).astype(np.float32)[ix], 0) for _ in range(2)); on = blur(st.astype(np.float32), .4)
    c1, _ = rifts(n, [(.3 * pm, 3.1 * pm, .12, 4.0 * pm, 3.2 * n / 2048)], 120, 120, .26, .16, .10, 1, soft=.8); c2, _ = rifts(n, [(r.random() * n, r.random() * n, r.random() * 6.28, (.4 + 1.1 * r.random()) * pm, 2.2 * n / 2048) for _ in range(5)], 122, 70, .42, .17, .30, 2, soft=.7); ck = clip01(np.maximum(c1, c2)); near = clip01(blur(ck, .016 * pm) * 2.6); zp = z * pm; hol = sstep(.0010, -.0010, z - blur(z, .020 * pm))
    t = .42 + f * .004 + g * .004 + c * .004 + fine * .036 + on * .055 + tn * .130 - crease(zp, .0045 * pm) * .24 - near * .06; rgb = gmap(clip01(blur(t.astype(np.float32), .35)), [(0, (36, 36, 36)), (.25, (66, 65, 64)), (.5, (97, 95, 92)), (.75, (130, 126, 119)), (1, (176, 168, 156))]) * (1 + (hu * .040)[..., None] * np.array([1, .1, -1.1], np.float32)); rgb = lerp(rgb, C(38, 37, 36), ck * .88); z = z - ck * .007 - near * .0012
    low = clip01(.42 + .045 * f + .04 * c + .04 * g + .10 * fine); du = clip01(low * (.16 + .80 * hol) + near * .25 * hol) * (1 - .8 * ck); rgb = lerp(rgb, C(130, 121, 106) * (1 + .07 * fine)[..., None], du * .60)
    z, ix, k_ = clumps(n, T, 125, [(.012, .028), (.006, .012)], (30, 300), clip01(low * .5 + near * .8), z, .22, squash=.62, rough=.05, pieces=(1, 3), out=.0008); on = blur((ix >= 0).astype(np.float32), .5); tn = np.where(ix >= 0, r.normal(size=k_ + 1).astype(np.float32)[ix], 0); con = np.clip(blur(on, .006 * pm) - on, 0, 1); return lerp(rgb * (1 - .45 * con)[..., None], C(134, 126, 115) * (1 + .20 * tn)[..., None], on), blur(z, .6)
@layer
def concrete_slab():
    """Cast concrete slabs of 1.5 by 3 m: broom marks, pores, stones showing where the skin has gone, broken corners, rust and oil stains, weeds in the joints."""
    T = 6; n = int(2048 * QF); pm = n / T; X, Y = np.meshgrid((np.arange(n, dtype=np.float32) + .5) / pm, (np.arange(n, dtype=np.float32) + .5) / pm); wb = fbm(n, 2.0, 6, 120, 134) * .003; row = np.floor(Y / 1.5).astype(int) % 4; off = (row % 2) * 1.5; col = np.floor(np.mod(X + off, 6) / 3).astype(int) % 2; u, v = np.mod(X + off + wb, 3), np.mod(Y + wb, 1.5); eu, ev = np.minimum(u, 3 - u), np.minimum(v, 1.5 - v); e = np.minimum(eu, ev) - np.maximum(.05 - eu - ev, 0) * .8; i = row * 2 + col
    rgb, z, gap, f, g = paved(n, T, 131, i, 8, e, u / 1.5 - 1, v / .75 - 1, ((112, 107, 98), (142, 137, 127), (166, 161, 150), (186, 181, 170), (208, 203, 192)), .024, tone=.16, hue=.012, crack=9, cut=.3, rough=.8, chip=.75, green=.6, lichen=.25, level=.004, tilt=.004); fine = fbm(n, 1.0, T / .03, T / .004, 141); br = afbm(n, .3, T / .018, T / .007, 142, .02, 14.0) * (1 - gap); z = z + br * .00030; rgb = rgb * (1 + .018 * br)[..., None]
    wornm = sstep(1.0, 1.25, zs(fbm(n, 1.8, T / 1.4, T / .03, 143))) * (1 - gap); z = z - wornm * .003; z, ix, k = clumps(n, T, 144, [(.010, .022), (.005, .011)], (900, 2600), clip01(wornm), z, .55, squash=.55, rough=.1, pieces=(1, 3), out=.0006); on = blur((ix >= 0).astype(np.float32), .5); tn = np.where(ix >= 0, rng(145).normal(size=k + 1).astype(np.float32)[ix], 0); rgb = lerp(rgb, rgb * C(214, 206, 190), wornm * .6); rgb = lerp(rgb, C(140, 131, 118) * (1 + .14 * tn + .04 * fine)[..., None], on * .85)
    r = rng(146); st = np.zeros((n, n), np.float32)
    for sx, sy in ((.5, .3), (2.5, 1.2), (4.9, .32), (1.0, 1.8), (3.6, 2.7), (.55, 4.15), (5.3, 3.2), (2.6, 5.7)): x0, y0 = sx * pm, sy * pm; st = np.maximum(st, segs(n, [[x0, y0, x0 + (.05 + .1 * r.random()) * pm, y0 + (r.random() - .5) * .1 * pm, 10 * n / 2048, 5 * n / 2048, 1, .7]]))
    ru = clip01(blur(st, .028 * pm) * 2.0 + blur(st, .008 * pm) * .4) * sstep(-1.4, 1.0, g + fine * .5); rgb = lerp(rgb, rgb * C(208, 162, 122) * 1.12, ru * .50); oil = stain(n, 140, .05, 4, 14, .5); dm = stain(n, 147, .22, 3, 12, 1.0); rgb = lerp(rgb, rgb * C(208, 194, 170), dm * .5); return rgb * (1 - .20 * oil[..., None]), z
# --- snow and sand ------------------------------------------------------------------------------------------------------
def drifts(n, seed, lo=2, hi=9, bend=150, crest=0.35):
    """Soft wind drifts without a regular direction: warped noise with a few rounded crests."""
    q = (fbm(n, 2.6, 1, 4, seed + 1) * bend, fbm(n, 2.6, 1, 4, seed + 2) * bend); a = warp(fbm(n, 2.6, lo, hi, seed, sx=.8, sy=1.5), *q); b = warp(fbm(n, 2.4, lo, hi * 1.4, seed + 3, sx=1.3, sy=.8), q[1], q[0]); c = 1 - np.sqrt((a * .7 + b * .5) ** 2 + .12); return zs(zs(a) * (1 - crest) + zs(c) * crest + zs(b) * .35)
EARTH_W = ((44, 40, 38), (68, 62, 58), (93, 86, 80), (120, 112, 105), (152, 143, 136))  # wet and dry earth beside snow: cold grey-brown
def crumbs_on(rgb, z, n, T, seed, dens, sizes, per_m2, ramp=SOILS, amt=1.0, sh=.35, soft=.6, stain=0.0, cap=None, sink=.30):
    """Loose crumbs of earth lying on another layer where dens (0..1) allows, z in m: contact shadow, a soft stain around them, snow (cap = its colour) left on some of the bigger ones."""
    pm = n / T
    if stain: rgb = lerp(rgb, rgb * C(206, 199, 194), clip01(blur(clip01(dens), .08 * pm) * stain))
    zz, idn, k = clumps(n, T, seed, sizes, per_m2, clip01(dens), z, sink, rough=.45, out=.002); on = (idn >= 0).astype(np.float32); m = blur(on, soft); con = np.clip(blur(on, .010 * pm) - on * .7, 0, 1); rgb = rgb * (1 - sh * con)[..., None]; c = earthy(n, T, seed + 7, zz, idn, k, ramp)
    if cap is not None: q = np.where(idn >= 0, rng(seed + 9).random(k + 1).astype(np.float32)[idn], 0); c = lerp(c, np.broadcast_to(C(*cap), c.shape), sstep(.62, .75, q) * sstep(.006, .016, zz - z) * sstep(-.6, .4, fbm(n, 1.6, T / .12, T / .015, seed + 11)) * .85)
    return lerp(rgb, c, m * amt), lerp(z, zz, m)
def smudged(n, seed, k, sizes, amp=1.0):
    """Soft dents and smudges of many sizes, 0..1."""
    r = rng(seed); x, y = r.random(k) * n, r.random(k) * n; s_ = sizes[0] + (sizes[1] - sizes[0]) * r.random(k) ** 1.8; d, _ = domes(n, x, y, s_, s_ * (.5 + .45 * r.random(k)), r.random(k) * 6.283, .25 + .75 * r.random(k) ** 2, 1.1); w = np.mean(sizes) * .22; return blur(warp(d, fbm(n, 1.8, 10, 60, seed + 1) * w, fbm(n, 1.8, 10, 60, seed + 2) * w), np.mean(sizes) * .10) * amp
def creamsnow(n, pm, seed, cols=((0, (190, 182, 178)), (.35, (212, 204, 199)), (.65, (227, 220, 214)), (1, (240, 234, 226))), con=1.0):
    """Snow that has been lying for days: cream and grey brush marks, small soft dents. Returns colour and relief."""
    f, g = fbm(n, 2.3, 2, 9, seed), fbm(n, 1.7, 8, 60, seed + 1); an = .45 + fbm(n, 2.4, 1, 6, seed + 2) * .45; t, u = paint(n, seed + 3, 70000, (16, 62), (4, 11), an, (.56 + (f * .085 + g * .055) * con, .5 + fbm(n, 2, 3, 20, seed + 4) * .2), spread=.45, jit=(.045 * con, .05, 0)); dn = smudged(n, seed + 5, int(1.6 * (n / pm) ** 2), (.03 * pm, .11 * pm)); rgb = gmap(clip01(t - .16 * dn * con), list(cols)) * (1 + (u - .5)[..., None] * np.array([.045, .01, -.045], np.float32)); return rgb, f, g, dn
@layer
def snow():
    """Clean snow: nearly smooth and creamy, faint broad brush marks, hardly any relief."""
    n = 2048; pm = n / 9; rgb, f, g, dn = creamsnow(n, pm, 81, ((0, (214, 212, 215)), (.35, (226, 223, 223)), (.65, (235, 231, 228)), (1, (243, 240, 235))), .8); d = fbm(n, 2.1, 3, 40, 85, sx=.8, sy=1.35); d = d + .35 * fbm(n, 1.8, 14, 120, 86, sx=.7, sy=1.5); return rgb * (1 + .010 * d)[..., None], blur(d - dn * .35, 5)
def patches(n):
    """Where earth lies on the old snow: 0..1 loose crumbs, and the bare middle of the patches."""
    q = zs(zs(fbm(n, 2.1, 3, 12, 95)) * .42 + zs(fbm(n, 1.4, 12, 90, 96)) * .9); return q, sstep(.10, 2.3, q), sstep(1.05, 1.95, zs(q + .45 * fbm(n, 1.1, 40, 300, 94)))
@layer
def snow_patchy():
    """Thin old snow with ragged patches where grey-brown earth shows through; the crumbs are laid on by on_snow_patchy."""
    n = 2048; pm = n / 9; rgb, f, g, dn = creamsnow(n, pm, 92); d = fbm(n, 2.2, 3, 24, 91, sx=.8, sy=1.3); q, den, mid = patches(n); r = rng(99); rgb = lerp(rgb, rgb * C(204, 191, 180), sstep(-.2, 1.5, q) * .75); z = d * .5 - dn * .4 - mid * .5
    w = np.full((n, n), -1e9, np.float32); k = 1500; x, y = r.random(k) * n, r.random(k) * n; s_ = r.random(k) < at(den, x, y) * .9; x, y = x[s_], y[s_]; grow(rgb, w, x, y, r, 2, 14 + 20 * r.random(len(x)), 8 + 8 * r.random(len(x)), [(122, 106, 84), (158, 140, 112), (184, 166, 136)], .85, 1.05, 1.3, (.7, .4), .7, .6, vs=.3); return rgb, blur(z, 1.8)
def greyer(rgb, k):
    """Takes colour out without changing the brightness: k = how much of the tint is left."""
    l = np.maximum(lum(rgb), .004)[..., None]; return clip01(l * (np.maximum(rgb, .002) / l) ** k)
@over
def on_snow_patchy(rgb, z, n):
    T = 9; q, den, mid = patches(n); fine = fbm(n, 1.1, 60, 420, 97); z = z + fine * .0008; t = clip01(.40 + .09 * fbm(n, 1.4, 20, 160, 90) + .10 * fine); rgb = lerp(rgb, gmap(t, [(i / 4, c) for i, c in enumerate(EARTH_W)]), blur(sstep(.35, .75, mid + .16 * fine), .8) * .85); rgb, z = crumbs_on(rgb, z, n, T, 98, mid * .95, [(.055, .12), (.026, .055), (.012, .026)], (26, 210, 700), EARTH_W, sink=.22); rgb, z = crumbs_on(rgb, z, n, T, 118, den ** 1.3 * .60 + .010, [(.050, .11), (.024, .05), (.012, .024)], (12, 110, 420), EARTH_W, stain=1.0, cap=(214, 208, 204)); return greyer(rgb, .42), z
def bootprints(z, n, T, seed, per_m2, trails, depth=(.009, .020), crisp=(.2, 1.0), stride=(9, 17)):
    """Presses boot prints into soft ground (z in m): sole with chevron tread, narrow waist, heel, a pushed-up broken rim. Later prints wipe out earlier ones. Returns the height, how deep trodden each spot is (0..1) and the rims (0..1)."""
    pm = n / T; r = rng(seed); z = z.copy(); low = blur(z, .09 * pm); nz = fbm(n, 1.5, T / .07, T / .009, seed + 1); pr, rm = np.zeros((n, n), np.float32), np.zeros((n, n), np.float32); pts = [(r.random() * n, r.random() * n, r.random() * 6.283, crisp[0] + (crisp[1] - crisp[0]) * r.random() ** 1.6) for _ in range(int(per_m2 * T * T))]
    for _ in range(trails):
        x, y, a = r.random() * n, r.random() * n, r.random() * 6.283; st, bend, c = (.62 + .16 * r.random()) * pm, r.normal() * .05, crisp[1] * (.7 + .3 * r.random())
        for i in range(int(r.integers(*stride))): a += bend + r.normal() * .05; x += math.cos(a) * st; y += math.sin(a) * st; q = 1 if i % 2 else -1; pts.insert(int(r.integers(len(pts) // 2, len(pts) + 1)), (x - math.sin(a) * q * .10 * pm, y + math.cos(a) * q * .10 * pm, a + q * .12 + r.normal() * .08, c))
    W = int(.205 * pm) + 2; gy, gx = np.mgrid[-W:W + 1, -W:W + 1].astype(np.float32); el = lambda v, u, p, q: (np.sqrt((v / p) ** 2 + (u / q) ** 2) - 1) * q; sm = lambda p, q, k=.012: np.minimum(p, q) - np.maximum(k - np.abs(p - q), 0) ** 2 / (4 * k)
    for x, y, a, c in pts:
        ix, iy = int(x), int(y); X, Y = (gx.astype(int) + ix) % n, (gy.astype(int) + iy) % n; dx, dy = (gx - (x - ix)) / pm, (gy - (y - iy)) / pm; v, u = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a); e = nz[Y, X]; f = sm(sm(el(v - .046, u, .100, .053), el(v + .102, u, .050, .042)), np.maximum(np.abs(v + .035) - .065, np.abs(u) - .034)) + e * .0045 * (1.35 - c)
        so = .0055 + .010 * (1 - c); p = sstep(so, -so, f); dp = depth[0] + (depth[1] - depth[0]) * r.random(); in_ = sstep(-.006, -.012, f); tr = np.sin((v + .45 * np.abs(u)) * 6.283 / .022) * (v > -.022) + np.sin(v * 6.283 / .020) * (v < -.066); zc = z[Y, X]; new = low[Y, X] - dp * (1 + .12 * np.sin(v * 14 + 1)) + np.clip(tr * 1.6, -1, 1) * .0017 * c * in_ + (zc - low[Y, X]) * .22 + e * .0009; q = np.exp(-((f - .017) / .015) ** 2) * (1 - p) * c; z[Y, X] = zc * (1 - p) + new * p + q * dp * np.maximum(.24 + .34 * e, 0); pr[Y, X] = np.maximum(pr[Y, X] * (1 - .6 * q), p * (.45 + .55 * c)); rm[Y, X] = np.maximum(rm[Y, X] * (1 - p), q)
    return z.astype(np.float32), pr, rm
SNOWS = ((138, 132, 131), (172, 165, 161), (198, 191, 186), (219, 213, 207), (236, 231, 225))
@layer
def snow_trampled():
    """Trodden snow of yards and roads: packed smooth and grey-cream, trails of single boot prints with soft dark hollows, two spots where people stood about, very little dirt."""
    n = int(2048 * QF); T = 6; pm = n / T; f, g, b = zs(fbm(n, 2.4, 2, 7, 101)), zs(fbm(n, 2.2, 6, 30, 102)), zs(fbm(n, 2.1, 3, 40, 103, sx=.7, sy=1.5)); fine = fbm(n, 2.3, T / .10, T / .010, 107); r = rng(131)
    base = f * .0060 + g * .0026 + fine * .00045; z0, p0, _ = bootprints(base, n, T, 104, .11, 3, (.020, .032), (.0, .10), (8, 15)); z0 = blur(z0, .019 * pm); p0 = np.minimum(blur(p0, .022 * pm) * 1.2, 1)
    # two places where people stood about: many prints over each other, trodden flat and grey
    st = np.zeros((n, n), np.float32)
    for x, y, R in ((.27, .68, .62), (.74, .22, .48)):
        yy, xx = np.mgrid[0:n, 0:n].astype(np.float32); d = np.hypot((xx / n - x + .5) % 1 - .5, (yy / n - y + .5) % 1 - .5) * T; st = np.maximum(st, sstep(R * 1.35, R * .35, d + .16 * g + .10 * b)); del yy, xx, d
    z1, p1, _ = bootprints(base, n, T, 105, 7, 0, (.008, .018), (.0, .3)); z1, p1 = blur(z1, .022 * pm), blur(p1, .022 * pm); z = lerp(z0, z1 - .006, st); p = lerp(p0, p1 * .55 + .22, st); del z0, z1, p0, p1
    z, p2, r2 = bootprints(z, n, T, 106, .06, 2, (.018, .028), (.20, .50), (8, 14)); z = lerp(z, blur(z, .012 * pm), .75); p2 = np.minimum(blur(p2, .012 * pm) * 1.15, 1); z, i1, k1 = clumps(n, T, 108, [(.018, .045), (.005, .018)], (4, 150), clip01(.10 + r2 * .8 + .3 * p + .10 * g), z, .34, rough=.35, out=.0012); on = blur((i1 >= 0).astype(np.float32), .6)
    zp = z * pm; low = np.clip(-zs(z - blur(z, .14 * pm)), 0, 2.5); c3 = crease(zp, .030 * pm); t = .66 + f * .018 + g * .020 + b * .020 + fine * .010 + on * .05; rgb = gmap(clip01(blur(t.astype(np.float32), .5)), [(i / 4, v) for i, v in enumerate(SNOWS)])
    pk = sstep(-.2, 1.6, .8 * zs(fbm(n, 2.2, 2, 6, 114)) + .4 * g); rgb = rgb * lerp(np.ones(3, np.float32), np.array([.935, .93, .935], np.float32), pk * .7); dk = clip01(.24 * p + .34 * p2 + .08 * low); rgb = lerp(rgb, rgb * np.array([.66, .65, .665], np.float32), dk * (1 - .5 * on)) * (1 - .08 * c3)[..., None]
    d = sstep(.6, 2.4, zs(.7 * fbm(n, 2.0, 3, 12, 109) + .6 * fbm(n, 1.6, 12, 60, 110))); rgb = lerp(rgb, rgb * C(204, 190, 176), d * .22 * (1 - on)); return crumbs_on(rgb, z, n, T, 119, .02 + .10 * d, [(.016, .035), (.008, .016), (.004, .008)], (2, 40, 260), EARTH_W, stain=.5)
@layer
def snow_furrow():
    """Snowed-in ploughed field, rows along U every 67 cm: low soft ridges under packed snow; along the ridges the wind has laid bare broken lines of dark clods, whole stretches are drowned in snow, every row is different."""
    n = int(2048 * QF); T = 8; R = 12; pm = n / T; d, k, s = rowlines(n, T, R, 111, lam=(.45, 8), slope=.95, pair=.50, spread=.55); f, g = zs(fbm(n, 2.1, 2, 9, 112)), zs(fbm(n, 1.8, 8, 60, 113)); nz = fbm(n, 1.4, T / .30, T / .03, 114); al = zs(fbm(n, 1.5, 6, 90, 115, sx=3.2, sy=.55)); side = fbm(n, 2.0, 2, 24, 116, sx=.5, sy=2) * .032; gap = fbm(n, 1.2, T / .75, T / .12, 123, sx=.8, sy=2.5)
    s = s + .25 * f; wd = .078 + .040 * sstep(-.8, 1.6, s); dd = d + side + nz * .024; bell = np.exp(-(dd / wd) ** 2); faint = np.exp(-(dd / (wd * 1.5)) ** 2) * sstep(-1.9, .6, s + .35 * gap); den = bell * sstep(-.95, 1.0, s + .60 * gap); low = np.exp(-((np.abs(d) - T / R / 2) / .12) ** 2)
    crest = np.cos(d * R / T * 6.2832) * .5 + .5; z = crest ** 1.2 * (.026 + .016 * sstep(-1.4, 1.6, s)) + f * .0036 + g * .0010 + al * .0012 + fbm(n, 2.2, T / .16, T / .02, 117) * .00040
    rgb, f2, g2, dn = creamsnow(n, pm, 118, con=.75); rgb = rgb * (1 + .016 * al)[..., None]; rgb = lerp(rgb, rgb * C(168, 158, 153), clip01(blur(faint, .03 * pm) * .85 + .16 * low * sstep(-1.2, .8, s) + .10 * sstep(-.8, 1.2, s)))
    bare = sstep(.34, .82, den + nz * .22 + g * .06); e = gmap(clip01(.31 + .08 * g + .09 * nz + .06 * fbm(n, 1.1, 60, 420, 119)), [(i / 4, c) for i, c in enumerate(EARTH_W)]); rgb = lerp(rgb, e, blur(bare, 1.0) * (.62 + .28 * sstep(-1, 1.2, gap))); z = z - blur(bare, .02 * pm) * .003
    rgb, z = crumbs_on(rgb, z, n, T, 120, den * .95, [(.060, .160), (.030, .066), (.010, .028)], (30, 130, 460), EARTH_W, stain=.30, cap=(216, 209, 204), sink=.34); rgb, z = crumbs_on(rgb, z, n, T, 131, .008 + .05 * faint, [(.028, .060), (.009, .026)], (8, 70), EARTH_W)
    r = rng(122); rgb, z = roots(rgb, z, r, n, pm, 7, (.04, .15), (.0020, .0040), [(168, 148, 112), (130, 112, 84), (190, 172, 138)], clip01(.05 + den), .25, .005); return greyer(rgb, .42), blur(z, .7)
def ripples(n, waves, seed, aniso=0.28, ang=0.0, it=26, noise=0.0):
    """Ripple pattern with natural forks: repeated band-pass filtering and saturation (Swift-Hohenberg-like)."""
    u = np.fft.rfftfreq(n, 1 / n); v = np.fft.fftfreq(n, 1 / n)[:, None]; ca, sa = math.cos(ang), math.sin(ang); al, ac = u * ca + v * sa, -u * sa + v * ca; f = np.sqrt(u * u + v * v); G = np.exp(-((f - waves) / (waves * 0.16)) ** 2) * np.exp(-(al / (waves * aniso)) ** 2); z = fbm(n, 0, 1, waves * 4, seed)
    for i in range(it): z = zs(sfft.irfft2(sfft.rfft2(z, workers=2) * G, s=(n, n), workers=2).astype(np.float32)); z = np.tanh(z * 1.3)
    return z
def wavefield(n, T, lam, crest, seed, along=.11, across=.10):
    """Waves lam metres apart with crests along the angle `crest`, as they grow in nature: lines wander, end, fork and fade in patches. Returns strength (mean square 1) and phase (0 = crest, growing across the crests)."""
    k0 = T / lam; f = np.fft.fftfreq(n) * n; fx, fy = f[None, :], f[:, None]; w = crest + math.pi / 2; kp, ks = fx * math.cos(w) + fy * math.sin(w), -fx * math.sin(w) + fy * math.cos(w); r = rng(seed)
    G = np.exp(-.5 * ((kp - k0) / (along * k0)) ** 2 - .5 * (ks / (across * k0)) ** 2) * (np.hypot(fx, fy) > .5); q = np.fft.ifft2(G * np.exp(2j * np.pi * r.random((n, n)))); a = np.abs(q); return (a / math.sqrt(float((a * a).mean()))).astype(np.float32), np.angle(q).astype(np.float32)
def windsand(n, T, seed, lam, dune, shade=1.0, patch=(.10, 1.0), tone=1.0, ripple=.0012):
    """Bare desert sand, heights in m: low dunes `dune` metres long that show only as soft light and shade (painted into the colour, so that the two looks of the ground shader blend without a cut), over them fine wavy wind ripples lam metres apart in patches: a thin pale crest where the coarse grains lie, a soft warmer shade on the side towards the viewer."""
    pm = n / T; m = n // 2; mm = m / T; up = lambda a: rsz(a, (n, n)).astype(np.float32); tau = 2 * math.pi
    a, p = wavefield(m, T, dune, ACROSS + math.pi / 2, seed + 1, .33, .27); wx, wy = [fbm(m, 2.4, T / 4.5, T / .9, seed + i) * .10 * mm for i in (11, 12)]; ca, sa = warp(np.cos(p) * a, wx, wy), warp(np.sin(p) * a, wx, wy); a, p = np.hypot(ca, sa), np.arctan2(sa, ca); a = 1.25 * a * a / (.60 + a * a); q = np.mod(p, tau)  # q: way behind the crest, on the side away from the sun
    low = blur((a * (.38 * np.exp((q - tau) / .95) - np.exp(-q / 1.7) + .206)).astype(np.float32), .100 * mm); hill = blur((a * (np.sin(p) - .36 * np.sin(2 * p) + .15 * np.sin(3 * p))).astype(np.float32), .05 * mm); low = np.where(low < 0, -.42 * np.tanh(-low / .42), low); low, hill = up(low - low.mean()), up(hill); dent = up(afbm(m, 1.7, T / 1.3, T / .28, seed + 2, ACROSS, 2.2)); mask = up(sstep(-.7, 1.2, fbm(m, 2.0, T / 3.0, T / .7, seed + 3)))
    a, p = wavefield(n, T, lam, ACROSS, seed + 4, .15, .17); wx, wy = [up(fbm(m, 2.0, T / 1.5, T / .26, seed + i)) * .043 * pm for i in (5, 6)]; ca, sa = warp(np.cos(p) * a, wx, wy), warp(np.sin(p) * a, wx, wy); a, p = np.minimum(np.hypot(ca, sa), 1.7), np.arctan2(sa, ca); a = a * (patch[0] + patch[1] * mask)
    crest = np.exp(3.2 * (np.cos(p) - 1)); lee = np.exp(1.7 * (np.cos(p - 1.35) - 1)); rip = np.cos(p) + .28 * np.cos(2 * p + .8); f = fbm(n, 1.5, T / 2.2, T / .22, seed + 7, sx=1.2, sy=1.0); g = fbm(n, .9, T / .05, T / .012, seed + 8); st = afbm(n, 1.4, T / .8, T / .09, seed + 9, ACROSS, 2.0); f2 = fbm(n, 1.0, T / .30, T / .06, seed + 10)
    z = hill * .0050 + dent * .0014 + a * rip * ripple + st * .00016 + g * .00005; k = np.array([1.0, 1.42, 1.95], np.float32); v = (tone * (a * (crest - .32) * .058 - a * (lee - .47) * .048) + st * .013 + f * .031 + f2 * .015 + low * .235 * shade)[..., None] * k + (g * .010)[..., None]; return z.astype(np.float32), v.astype(np.float32)
def pits(rgb, z, n, T, seed, per_m2, size=(.06, .17), dark=.20):
    """A few worn oval hollows in sand, warmer and darker inside, with a soft raised lip."""
    pm = n / T; r = rng(seed); k = max(1, int(per_m2 * T * T)); x, y = r.random(k) * n, r.random(k) * n; s_ = (size[0] + (size[1] - size[0]) * r.random(k) ** 1.5) * .5 * pm; p, _ = domes(n, x, y, s_, s_ * (.55 + .2 * r.random(k)), ACROSS + r.normal(size=k) * .5, 1.0, .9); p = blur(warp(p, fbm(n, 1.8, T / .3, T / .05, seed + 1) * .008 * pm, fbm(n, 1.8, T / .3, T / .05, seed + 2) * .008 * pm), .009 * pm); lip = np.clip(blur(p, .022 * pm) - p, 0, 1); return rgb * (1 - p[..., None] * dark * np.array([.8, 1.0, 1.3], np.float32) + lip[..., None] * .06), z - p * .005 + lip * .003
SANDBASE = C(205, 166, 115)
@layer
def sand():
    """Desert ground: low soft dunes two to four metres long, over them fine wavy wind ripples 25 cm apart that come and go in patches; a few worn hollows and tiny stones."""
    T = 9; n = int(2048 * QF); pm = n / T; z, v = windsand(n, T, 181, .25, 2.6); rgb = SANDBASE * (1 + v); rgb, z = pits(rgb, z, n, T, 195, .10); rgb, z = pebbles(rgb.astype(np.float32), z, n, pm, 189, 1.0, (.006, .020), ((178, 150, 116), (150, 120, 88), (196, 172, 140), (132, 104, 76)), .30, .004, 2.4, .9); return rgb, blur(z, .8)
@layer
def sand_ripple():
    """The same sand where the wind has more hold: ripples 27 cm apart, more of them and clearer, the dunes a little longer and flatter."""
    T = 10; n = int(2048 * QF); pm = n / T; z, v = windsand(n, T, 201, .27, 2.9, .8, (.35, .75), 1.1, .0014); rgb = SANDBASE * (1 + v); rgb, z = pits(rgb, z, n, T, 215, .06); rgb, z = pebbles(rgb.astype(np.float32), z, n, pm, 214, .7, (.006, .022), ((178, 150, 116), (150, 120, 88), (196, 172, 140), (132, 104, 76)), .30, .005, 2.4, .9); return rgb, blur(z, .8)
def pebbles(rgb, z, n, pm, seed, per_m2, size, cols=((150, 112, 74), (128, 96, 66), (168, 132, 92), (112, 88, 66)), sh=.35, lift=1.0, power=2.0, amt=.9):
    """Single flat stones lying on the surface, with a soft contact shadow. size in m."""
    T = n / pm; k = int(per_m2 * T * T); r = rng(seed); x, y = r.random(k) * n, r.random(k) * n; s_ = (size[0] + (size[1] - size[0]) * r.random(k) ** power) * pm * .5; h, i = domes(n, x, y, s_, s_ * (.55 + .4 * r.random(k)), r.random(k) * 6.283, 1.0, .5); w = np.mean(s_) * .3; h = warp(h, fbm(n, 1.6, 20, 160, seed + 1) * w, fbm(n, 1.6, 20, 160, seed + 2) * w); m = sstep(.12, .35, h); c = np.array(cols, np.float32) / 255; tn = tone_of(i, seed + 3); j = (tone_of(i, seed + 4) * (len(c) - 1e-3)).astype(int); rgb = rgb * (1 - sh * np.maximum(blur(m, np.mean(s_) * .5) - m * .5, 0))[..., None]; return lerp(rgb, blur(c[j], 1.5) * (.88 + .24 * tn)[..., None], m * amt), z + h * m * lift
def cells2(m, T, size, seed, ang=0.0, ratio=1.0, warp_=((.14, .5, 2), (.035, 2, 8)), jitter=1.0, vary=.35):
    """Natural cells about `size` m across (`ratio` times longer along ang) with wavy borders: distance to the border in m, index, position inside the cell (-1 .. 1 along x and y)."""
    pm = m / T; r = rng(seed); g = max(2, int(round(T / size / math.sqrt(ratio)))); q = (np.stack(np.meshgrid(np.arange(g), np.arange(g)), -1).reshape(-1, 2) + .5 + (r.random((g * g, 2)) - .5) * jitter) * T / g; k = len(q); X, Y = np.meshgrid((np.arange(m, dtype=np.float32) + .5) / pm, (np.arange(m, dtype=np.float32) + .5) / pm)
    for i, (am, lo, hi) in enumerate(warp_): X = X + fbm(m, 2.2, max(1, T * lo), T * hi, seed + 11 + i) * am; Y = Y + fbm(m, 2.2, max(1, T * lo), T * hi, seed + 21 + i) * am
    ca, sa = math.cos(ang), math.sin(ang); M = np.array([[ca / ratio, sa / ratio], [-sa, ca]]); off = np.array([(i, j) for i in (-1, 0, 1) for j in (-1, 0, 1)], np.float64) * T; P = (q[None] + off[:, None]).reshape(-1, 2); t = cKDTree(P @ M.T); d, ix = t.query(np.stack([X.ravel(), Y.ravel()], -1) @ M.T, k=5, workers=1)
    w = (r.random(k) - .5) * size * vary; d = d - w[ix % k]; o = np.argsort(d, 1)[:, :2]; rw = np.arange(len(d)); d1, d2, i1 = d[rw, o[:, 0]], d[rw, o[:, 1]], ix[rw, o[:, 0]]; c = P[i1]; return ((d2 - d1) * .5).reshape(m, m).astype(np.float32), (i1 % k).reshape(m, m), ((X.ravel() - c[:, 0]) / size * 2).reshape(m, m).astype(np.float32), ((Y.ravel() - c[:, 1]) / size * 2).reshape(m, m).astype(np.float32), k
# --- rock and stone floors --------------------------------------------------------------------------------------------------
def cliff(d, m, n, seed, cell=0, size=1.0, soft=.85, k=5, sigma=.2):
    """Rock photograph with its relief: slow light removed, grain painted away, edges kept. cell = 0 keeps the picture whole, otherwise it is re-laid in pieces."""
    a, h = load(d), n2h(load(m)); a = flatten(a, a.shape[0] * sigma, .8, .5); q = int(n * size); a = kuwahara(rsz(a, (1024, 1024)), k, 6, soft); a, h = rsz(a, (q, q)), rsz(blur(h, h.shape[0] / 1100), (q, q)); return (a, zs(h)) if not cell else synth([(a, zs(h))], n, cell, seed, k=1.5, flip=False, rot=False, edge=.6)
def soft_floor(h, k): return np.where(h < -k, -k - np.tanh((-h - k) / k) * k * .5, h).astype(np.float32)  # keeps a few very deep cracks from standing out in the repeat
def stonetint(a, ramp, keep=.35, lo=2, hi=98):
    """Colours a rock photograph along a ramp of our own; keep = share of the photo's own hues."""
    L = lum(a); t = norm01(L, lo, hi); b = gmap(t, [(i / (len(ramp) - 1), c) for i, c in enumerate(ramp)]); ch = a / np.maximum(L[..., None], 1e-3); ch = ch / ch.mean((0, 1)); return clip01(b * (1 + (ch - 1) * keep))
def mineral(rgb, z, n, T, seed, chips=.20, relief=.0045, ang=.6, ratio=1.6, grain=1.0, cr_n=70, lich=.5, patina=0.0, cols=((176, 176, 150), (150, 142, 84), (74, 72, 68))):
    """Fresh fracture surface laid over a rock layer, z in m: small faces each tilted its own way, hairline cracks, crystal grain with light and dark specks, pale broken edges, crusts of lichen."""
    pm = n / T; m = n // 2; r = rng(seed); rgb = even(rgb, 95, .65, .85); fine = fbm(n, .8, T / .07, T / .009, seed + 1); f, g = zs(fbm(n, 2.1, 2, 12, seed + 2)), zs(fbm(n, 1.7, 10, 70, seed + 3)); add = np.zeros((n, n), np.float32); gr = np.zeros((n, n), np.float32); tone = np.zeros((n, n), np.float32)
    for sz, am, q in ((chips, 1.0, 5), (chips * .38, .42, 6)): e, i, u, v, k = cells2(m, T, sz, seed + q, ang, ratio, ((.05, 1, 6), (.012, 6, 30)), 1.0, .6); a, b, c = (r.normal(size=k).astype(np.float32)[i] for _ in range(3)); gate = sstep(-.9, .7, rsz(c, (n, n)) + .7 * g); add += rsz(a * u / ratio + b * v + c * .5, (n, n)) * relief * am * gate; gr = np.maximum(gr, np.exp(-(rsz(e, (n, n)) / (.0045 * am ** .5)) ** 2) * gate * am); tone += rsz(c, (n, n)) * am
    ck, _ = rifts(n, [(r.random() * n, r.random() * n, (ang if r.random() < .6 else ang + 1.4) + r.normal() * .35, (.25 + 1.1 * r.random() ** 2) * pm, 1.4 + 1.6 * r.random()) for _ in range(cr_n)], seed + 8, 60, .35, .15, .35, 2, soft=.7, chip=.10); ck = clip01(ck); pit = sstep(1.5, 2.5, fbm(n, .7, T / .05, T / .014, seed + 9)); z = z + add + fine * .0007 * grain - gr * .0022 - ck * .0045 - pit * .0018; zp = z * pm; ed = np.clip(zp - blur(zp, .012 * pm), -2, 2)
    sp = fbm(n, .4, T / .026, T / .010, seed + 10); t = 1 + fine * .050 * grain + tone * .022 + sstep(1.5, 2.4, sp) * .16 - sstep(1.6, 2.5, -sp) * .20 - pit * .14 + np.clip(ed, 0, 1.2) * .10 - np.clip(-ed, 0, 1.5) * .10 - gr * .12 - crease(zp, .02 * pm) * .10; rgb = rgb * t[..., None]; rgb = lerp(rgb, rgb * .38, ck * .85)
    if lich:
        for q, c in enumerate(cols): b = fbm(n, 1.4, T / .22, T / .013, seed + 20 + q) + .9 * zs(fbm(n, 2.0, T / 2.2, T / .6, seed + 30 + q)); w = sstep(2.25, 2.6, b) * (1 - .8 * ck); rgb = lerp(rgb, C(*c) * (1 + .12 * fine + .10 * tone * .3)[..., None], w * lich * (1, .7, .8)[q % 3]); z = z + w * .0008
    if patina: b = sstep(.5, 1.6, zs(fbm(n, 1.9, 3, 40, seed + 40, sx=1.6, sy=.5)) + .3 * fine); rgb = lerp(rgb, rgb * C(168, 140, 122), b * patina)
    return rgb.astype(np.float32), z
@over
def on_rock(rgb, z, n): return mineral(rgb, z, n, 8, 321)
@over
def on_rock_slab(rgb, z, n): return mineral(rgb, z, n, 8, 361, .26, .0050, .9, 2.0, lich=.35)
@over
def on_rock_desert(rgb, z, n): return mineral(rgb, z, n, 8, 401, .24, .0040, .0, 2.4, 1.2, 50, 0, .35)
@layer
def rock():
    """Grey rock of outcrops and boulders: broken faces, cracks, some lichen."""
    n = 2048; a, h = cliff('t3d:rock023_alb_ht.png', 't3d:rock023_nrm_rgh.png', n, 221); b, hb = cliff('sr:textures/terrain/mntn_white_d.jpg', 'sr:textures/terrain/jungle_stone_n.jpg', n, 222, 900, .8, soft=.8, k=4, sigma=.3); f, g = fbm(n, 2.1, 2, 12, 224), fbm(n, 1.6, 10, 80, 225); m = sstep(-.35, .35, f + .4 + .5 * h - .5 * hb); R = ((58, 55, 52), (92, 88, 82), (124, 119, 111), (152, 146, 136), (184, 177, 165)); rgb = lerp(stonetint(a, R, .10), stonetint(b, R, .05), m); z = lerp(soft_floor(h, .7), soft_floor(hb, .9), m) * 3; li = sstep(1.0, 1.9, .8 * f + .7 * g) * .4; rgb = lerp(rgb, rgb * C(222, 224, 172) / C(215, 215, 215), li); return rgb, blur(z, 1.2)
@layer
def rock_slab():
    """Mountain side: big slanted slabs of pinkish grey-brown rock, blue-grey where they turn away, cracks along the slabs."""
    n = 2048; a, h = cliff('sr:textures/terrain/mntn_white_d.jpg', 'sr:textures/terrain/jungle_stone_n.jpg', n, 231, soft=.8, k=4, sigma=.3); f, g = fbm(n, 2.1, 1, 8, 234), fbm(n, 1.6, 10, 80, 235); rgb = stonetint(a, ((50, 44, 46), (88, 76, 73), (124, 104, 93), (156, 130, 112), (194, 164, 138)), .10); sh = sstep(.1, -1.2, zs(blur(lum(a), 14)) + .5 * f) * .55; rgb = lerp(rgb, rgb * C(216, 222, 236) / C(230, 222, 216), sh); return rgb * (1 + .025 * g)[..., None], blur(soft_floor(h, 1.2), 1.2) * 3
@layer
def rock_desert():
    """Layered orange-brown sandstone: beds of different hardness with dark undercuts, joints where the blocks are shifted against each other, dust on the ledges."""
    n = 2048; T = 8; pm = n / T; r = rng(241); w = fbm(n, 2.4, 1, 6, 242) * .13 * pm + fbm(n, 1.6, 8, 90, 243) * .026 * pm; j, ej, jx, jy, cj = cells(n, 1.25 * pm, 250, sx=1.25, sy=1.0, warp_=.22); sj, uj = rng(251).normal(size=cj).astype(np.float32)[j], rng(252).random(cj).astype(np.float32)[j]; w = w + sj * .085 * pm; Y = np.meshgrid(np.arange(n, dtype=np.float32), np.arange(n, dtype=np.float32))[1]; H = []
    while sum(H) < n * .97: H.append((.10 + .62 * r.random() ** 1.7) * pm)
    H = np.array(H) * n / sum(H); y = np.concatenate([[0], np.cumsum(H)]); V = np.mod(Y + w, n); k = np.clip(np.searchsorted(y, V, 'right') - 1, 0, len(H) - 1); v = ((V - y[k]) / H[k]).astype(np.float32); hard = r.random(len(H)).astype(np.float32)[k]; tone = r.normal(size=len(H)).astype(np.float32)[k]; i, e, dx, dy, c = cells(n, .55 * pm, 244, sx=1.7, sy=.8, warp_=.2); u = rng(245).random(c).astype(np.float32)[i]
    z = hard * 1.5 + (1 - (2 * v - 1) ** 6) * .6 + (u - .5) * 1.0 * hard - .8 * np.exp(-e / (.014 * pm)) * (.3 + hard) + (uj - .5) * 1.3 - 1.5 * np.exp(-ej / (.024 * pm)); und = sstep(.16, .0, v) * .9 + sstep(.90, 1.0, v) * .35; z = z - und * .8; f, g = fbm(n, 2.1, 2, 12, 246), fbm(n, 1.6, 8, 90, 247, sx=.5, sy=2.4); base = .53 + tone * .085 + (hard - .5) * .16 + (u - .5) * .08 - und * .20 + g * .05 + f * .03 - .13 * np.exp(-e / (.009 * pm)) * (.3 + hard) - .20 * np.exp(-ej / (.013 * pm)) + (uj - .5) * .07
    t, rgb = spill(n, 248, 110000, (14, 70), (2, 6), .0 + fbm(n, 2.0, 2, 10, 249) * .10, base, z * .3, ((98, 62, 42), (136, 90, 58), (168, 118, 77), (196, 147, 100), (222, 180, 130)), .16, .05, .02, .3); du = sstep(.55, .95, v) * sstep(-.2, 1.2, f) * .45; rgb = lerp(rgb, C(206, 162, 112), du); return rgb, blur(z, 1.8)
@layer
def gravel_wash():
    """Dry river bed: washed round cobbles of 5 to 28 cm and pebbles half sunk in pale sand and grit."""
    T = 6; n = int(2048 * QF); pm = n / T; f, g = zs(fbm(n, 2.2, 2, 9, 261)), zs(fbm(n, 1.7, 7, 50, 262)); sandy = sstep(.0, 1.7, f + g * .5); rip = afbm(n, .5, T / .16, T / .08, 264, .6, 4.5); z = f * .006 + g * .003 + rip * .0009 + fbm(n, 1.2, T / .05, T / .006, 265) * .0004; r = rng(263); ix = np.full((n, n), -1, np.int64); off = 0; sel = 1 - .82 * sandy; wx, wy = (fbm(n, 2.0, T / .3, T / .03, 266 + q) * .0045 * pm for q in (0, 1)); XX, YY = np.meshgrid(np.arange(n), np.arange(n))
    for d0, d1, c, sk in ((.004, .012, 2600, .30), (.012, .030, 620, .32), (.030, .060, 130, .34), (.060, .110, 26, .36), (.110, .180, 6.5, .38), (.180, .280, 1.5, .40)):
        k = int(c * T * T); x, y = r.random(k) * n, r.random(k) * n; q = r.random(k) < at(sel, x, y) + .10 * (d1 < .02); x, y = x[q], y[q]; k = len(x); R = .5 * (d0 + (d1 - d0) * r.random(k)); h_ = R * (.72 + .3 * r.random(k)); z2, i2 = domes(n, x, y, R * pm, R * pm * (.62 + .34 * r.random(k)), .6 + r.normal(size=k) * .7, h_, .50, z0=at(z, x, y) - h_ * sk, base=z); ix = np.where(i2 >= 0, i2 + off, ix); z = z2; off += k
    z = warp(z, wx, wy); ix = ix[np.mod(np.rint(YY + wy).astype(int), n), np.mod(np.rint(XX + wx).astype(int), n)]; fine = fbm(n, 1.2, T / .05, T / .004, 268); on = (ix >= 0); tn, hu, bd = (np.where(on, r.normal(size=off + 1).astype(np.float32)[ix], 0) for _ in range(3)); band = np.sin((XX * .8 + YY * .6) / pm * 260 + bd * 40 + g * 3) * (bd > .9); zp = z * pm; wh = sstep(.018, .002, z - blur(z, .05 * pm) + .012) * on
    t = .52 + tn * .13 + fine * .035 + band * .035 - crease(zp, .006 * pm) * .10 - crease(zp, .025 * pm) * .10; st = gmap(clip01(blur(t.astype(np.float32), .4)), [(0, (92, 84, 77)), (.3, (128, 118, 107)), (.6, (164, 153, 139)), (1, (212, 203, 189))]) * (1 + hu[..., None] * np.array([.045, .004, -.050], np.float32)); sa = gmap(clip01(.55 + g * .03 + fine * .06 + rip * .02 - crease(zp, .02 * pm) * .16), [(0, (138, 118, 94)), (.4, (172, 151, 122)), (.7, (196, 177, 147)), (1, (216, 200, 173))])
    rgb = lerp(sa, lerp(st, sa, wh * .55), blur(on.astype(np.float32), .6)); return rgb, blur(z, .8)
def paved(n, T, seed, i, c, e, u, v, ramp, joint, tone=.40, hue=.05, crack=7, cut=.6, rough=1.0, chip=.5, soil_=((40, 32, 25), (66, 54, 42), (94, 78, 61), (124, 104, 82)), green=.4, lichen=.5, level=.003, tilt=.0025, low=.0):
    """Worn stone or concrete paving, heights in m. i, c = number of the stone and how many there are, e = distance to its edge in m, u, v = place in the stone (-1..1). Grain, pores, tool marks, flaked skin, broken edges, cracks, lichen; joints with earth, crumbs and moss."""
    pm = n / T; r = rng(seed); f, g = zs(fbm(n, 2.1, 2, 12, seed + 1)), zs(fbm(n, 1.7, T / .6, T / .06, seed + 2)); fine = fbm(n, 1.0, T / .035, T / .0036, seed + 3); tn, hu, si = per(i, c, seed + 4), per(i, c, seed + 5), per(i, c, seed + 6, 'n'); rag = fbm(n, 1.6, T / .25, T / .010, seed + 7); bad = sstep(.9, 1.8, zs(fbm(n, 1.5, T / .32, T / .02, seed + 8))) * chip; e = e + rag * .0026 - bad * .020; top = sstep(joint * .42, joint * .42 + .006, e); edge = np.maximum(e - joint * .42, 0)
    cm = np.where(per(i, c, seed + 9) > .5, afbm(n, .7, T / .045, T / .008, seed + 10, .7, 5.0), afbm(n, .7, T / .045, T / .008, seed + 11, -.8, 5.0)).astype(np.float32); pore = sstep(1.8, 2.8, fbm(n, .5, T / .024, T / .006, seed + 12)); skin = sstep(.75, 1.15, zs(fbm(n, 1.8, T / .55, T / .016, seed + 13))) * (per(i, c, seed + 14) > .45) * chip * 1.6; ck = np.zeros((n, n), np.float32)
    if crack: ck, _ = rifts(n, [(r.random() * n, r.random() * n, r.random() * 6.28, (.5 + 1.2 * r.random()) * pm, 2.6) for _ in range(crack)], seed + 15, 80, .40, .14, .30, 2, soft=.8, chip=.12); ck = clip01(ck)
    z = level * si + tilt * (per(i, c, seed + 16, 'n') * u + per(i, c, seed + 17, 'n') * v) + g * .0008 + fine * .00042 * rough + cm * .0006 * cut - pore * .0016 - skin * .0026 - .0045 * np.exp(-edge / .009) - ck * .004; z = lerp(-.013 + fbm(n, 1.7, T / .12, T / .010, seed + 18) * .0022, z, top); gap = 1 - top; z, ix, k = clumps(n, T, seed + 19, [(.010, .024), (.004, .010)], (130, 700), clip01(blur(gap, .006 * pm) * 1.1), z, .35, squash=.6, rough=.3, out=.001)
    t = .53 + (tn - .5) * tone + f * .022 + g * .030 + fine * .042 + cm * .016 * cut - pore * .16 - skin * (.05 + .05 * fine) - .10 * np.exp(-edge / .020) - low * np.exp(-edge / .10); rgb = gmap(clip01(blur(t.astype(np.float32), .5)), [(q / (len(ramp) - 1), w) for q, w in enumerate(ramp)]) * (1 + ((hu - .5) * 2 * hue + f * .008)[..., None] * np.array([1, 0, -1], np.float32)); rgb = lerp(rgb, rgb * .45, ck * .9)
    if lichen: sp = fbm(n, 1.3, T / .14, T / .012, seed + 20) + .8 * zs(fbm(n, 2.0, T / 1.6, T / .4, seed + 21)); li = sstep(2.1, 2.6, sp) * top; rgb = lerp(rgb, C(170, 168, 140) * (1 + .10 * fine)[..., None], li * .75 * lichen); li = sstep(2.0, 2.4, -sp) * top; rgb = lerp(rgb, C(70, 68, 62) * (1 + .12 * fine)[..., None], li * .6 * lichen)
    rgb = lerp(rgb, earthy(n, T, seed + 22, z, ix, k, soil_, .3, .5, .45, .12, .02, .08, .05), np.maximum(blur(gap, .8), blur((ix >= 0).astype(np.float32), .6)))
    if green: ms = clip01(blur(gap, .010 * pm) * 1.8 - .25) * sstep(.1, 1.3, f * .7 + g * .6) * green * 2; ms = clip01(ms + .25 * ms * fine); rgb = lerp(rgb, gmap(clip01(.5 + .22 * fine), [(0, (52, 62, 28)), (.5, (88, 98, 44)), (1, (132, 138, 70))]), clip01(ms) * .85); z = z + clip01(ms) * .006 * (1 + .3 * fine); rgb, z = roots(rgb, z, rng(seed + 23), n, pm, 60 * green, (.02, .07), (.0018, .0034), [(92, 104, 46), (120, 126, 60), (74, 88, 38), (150, 144, 84)], clip01(ms), .3, .006)
    return rgb, blur(z, .8), gap, f, g
def slabs(n, T, seed, hts, wds, wob=3.0):
    """Stones in courses for paved(): number, count, distance to the edge in m, place in the stone."""
    pm = n / T; i, e, u, v, c = courses(n, [q * pm for q in hts], [q * pm for q in wds], seed, wob); return i, c, e / pm, u, v
@layer
def flagstone():
    """Old town square: hewn grey-beige flags of mixed sizes, worn and pitted, earth, moss and a little grass in the joints."""
    T = 6; n = int(2048 * QF); rgb, z, *_ = paved(n, T, 271, *slabs(n, T, 272, (.34, .62), (.42, 1.05)), ((86, 79, 72), (120, 111, 101), (150, 141, 128), (178, 169, 154), (208, 199, 183)), .022, tone=.36, hue=.045, crack=9, cut=1.0, chip=.6, green=.5); return rgb, z
@layer
def old_floor():
    """Floor of the mountain halls: big worn slabs of dark warm stone, chipped edges, long cracks, grit in the joints and dust in the corners."""
    T = 6; n = int(2048 * QF); pm = n / T; rgb, z, gap, f, g = paved(n, T, 281, *slabs(n, T, 282, (.75, 1.25), (.80, 1.70)), ((56, 49, 43), (84, 75, 66), (110, 100, 88), (138, 127, 112), (170, 158, 140)), .018, tone=.24, hue=.035, crack=13, cut=.35, chip=.8, green=0, lichen=.25, level=.004, low=.05); du = clip01(sstep(.6, 2.2, f + .6 * g) * .5 + np.clip(blur(gap, .10 * pm) * 2.2, 0, .5)); rgb = lerp(rgb, C(158, 143, 118) * (1 + .05 * fbm(n, 1.0, T / .04, T / .004, 283))[..., None], du * .42); return rgb, z
@layer
def scorch():
    """Burnt ground: black-brown fine soot and charred crumbs, brown earth showing through, pale ash dusted into the hollows, burnt stalks."""
    T = 6; n = int(2048 * QF); pm = n / T; f, g = zs(fbm(n, 2.3, 2, 9, 291)), zs(fbm(n, 1.9, 6, 40, 292)); z = f * .006 + g * .005 + fbm(n, 1.9, T / .25, T / .03, 293) * .0022; sel = clip01(.5 + .25 * g)
    z, i1, k1 = clumps(n, T, 294, [(.05, .12), (.022, .05)], (6, 60), sel, z, .30, rough=.7, power=1.6); z, i2, k2 = clumps(n, T, 295, [(.009, .022), (.004, .009)], (420, 1500), clip01(sel + .15), z, .28, rough=.35, out=.0012); ix = np.where(i2 >= 0, i2 + k1, i1)
    rgb = earthy(n, T, 296, z, ix, k1 + k2, ((13, 11, 10), (25, 21, 18), (42, 34, 28), (64, 52, 42), (92, 77, 63)), .5, .5, .42, .22, .03, .12, .03); fine = fbm(n, 1.1, T / .06, T / .004, 297); ash = clip01(sstep(-.6, 2.4, .60 * zs(fbm(n, 1.7, 5, 60, 298)) + .55 * zs(blur(z, .04 * pm) - z) + .34 * fine)); up_ = sstep(.0, 1.6, zs(z - blur(z, .012 * pm))); rgb = lerp(rgb, C(86, 77, 69) * (1 + .08 * fine)[..., None], ash * (.60 - .38 * up_)); brown = sstep(.7, 1.9, zs(fbm(n, 2.0, 2, 14, 299))) * (1 - ash); rgb = lerp(rgb, rgb * C(370, 330, 292), brown * .5)
    r = rng(300); rgb, z = roots(rgb, z, r, n, pm, 9, (.02, .11), (.0014, .0032), [(17, 15, 14), (30, 25, 22), (58, 50, 44)], bow=.25); return rgb, blur(z, .8)
if __name__ == '__main__':
    import time
    if sys.argv[1:2] == ['finish']:  # only contrast, relief and mean colour, from the stored raw pictures
        for nm in sys.argv[2:] or [k for k in LAYERS if os.path.exists(f'{WORK}/raw/{k}.npy')]: tune(nm); finish(nm)
        sys.exit()
    for nm in sys.argv[1:] or list(LAYERS):
        t = time.time(); r = LAYERS[nm](); r = r if isinstance(r, dict) else dict(rgb=r[0], h=r[1]); put(nm, **r); print(nm, f'{time.time() - t:.1f}s', flush=True)
