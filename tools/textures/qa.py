# Checks and previews of finished layers. qa.py sheet <kind> [names...] | game <kind> [names...] | stats <kind> [names...]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tx import *
from regs import GROUND, SOLID, RELIEF
OUT = WORK + '/out/'
import json
def ranges():
    """Share of the full relief range each ground layer uses; its height picture is stretched by the inverse."""
    try: return {k: v.get('range', 1.0) for k, v in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'look.json'))).items()}
    except Exception: return {}
def get(kind, name):
    a, h = np.asarray(Image.open(f'{OUT}{kind}/{name}.png').convert('RGB'), np.float32) / 255, np.asarray(Image.open(f'{OUT}{kind}/{name}_h.png').convert('L'), np.float32) / 255; return a, .5 + (h - .5) * ranges().get(name, 1.0) if kind == 'ground' else h

def label(a, t): b = to8(a).copy(); cv2.putText(b, t, (5, 15), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 0, 0), 3, cv2.LINE_AA); cv2.putText(b, t, (5, 15), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 240, 120), 1, cv2.LINE_AA); return b
def grid(cells, cols, gap=4):
    h, w = cells[0].shape[:2]; rows = (len(cells) + cols - 1) // cols; o = np.full((rows * (h + gap), cols * (w + gap), 3), 30, np.uint8)
    for i, c in enumerate(cells): y, x = (i // cols) * (h + gap), (i % cols) * (w + gap); o[y:y + c.shape[0], x:x + c.shape[1]] = c
    return o

def _lights():
    """Light moods straight from the game."""
    t = open(ROOT + '/src/render/light.js').read(); o = {}
    for m in re.finditer(r"(\w+): \{ az: ([\d.]+), el: ([\d.]+), sun: \[([^\]]+)\], sky: \[([^\]]+)\], ground: \[([^\]]+)\].*?exposure: ([\d.]+)", t): v = lambda q: tuple(float(x) for x in q.split(',')); o[m[1]] = dict(az=float(m[2]), el=float(m[3]), sun=v(m[4]), sky=v(m[5]), gnd=v(m[6]), exp=float(m[7]))
    return o
import re
LIGHTS = _lights(); LIGHTS['day'] = LIGHTS['autumn']
def aces(v):
    v = v @ np.array([[0.59719, 0.35458, 0.04823], [0.07600, 0.90834, 0.01566], [0.02840, 0.13383, 0.83777]], np.float32).T; a = v * (v + 0.0245786) - 0.000090537; b = v * (0.983729 * v + 0.4329510) + 0.238081
    return clip01((a / b) @ np.array([[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]], np.float32).T)
def game(rgb, h, rep, relief, pxm=20, size=(480, 320), light='day', wall=False, tint=None, pitch=35.264, yaw=45, sun=0.85, ground=False):
    """The texture on a big plane with the game's camera, light and tone curve. Ground is horizontal; a wall faces the camera's left side with v upwards."""
    L = LIGHTS[light]; n = rgb.shape[0]; ss = 2; W, H = size[0] * ss, size[1] * ss; p, y = math.radians(pitch), math.radians(yaw)
    X, Y = np.meshgrid((np.arange(W) + .5 - W / 2) / ss / pxm, (H / 2 - np.arange(H) - .5) / ss / pxm); V = np.array([math.cos(y) * math.cos(p), math.sin(p), math.sin(y) * math.cos(p)])
    R = np.cross([0, 1, 0], V); R /= np.linalg.norm(R); U = np.cross(V, R); P = X[..., None] * R + Y[..., None] * U
    N = np.array([1., 0, 0]) if wall else np.array([0, 1., 0]); P = P - (P @ N / (V @ N))[..., None] * V; u, v = (P[..., 2], P[..., 1]) if wall else (P[..., 0], P[..., 2]); T, B = (np.array([0, 0, 1.]), np.array([0, 1., 0])) if wall else (np.array([1., 0, 0]), np.array([0, 0, 1.]))
    lv = max(0, int(math.floor(math.log2(max(1, n / rep / pxm / ss) + 1e-6)))); a = s2l(rgb); hh = h
    if lv: a = down(a, 2 ** lv); hh = down(h, 2 ** lv)
    m = a.shape[0]; pt = rep / m; gx, gy = grad(hh); tx_, ty_ = u / pt - .5, v / pt - .5; A = sample(a, tx_, ty_); hs = sample(hh, tx_, ty_); gx = sample(gx, tx_, ty_) / pt * relief; gy = sample(gy, tx_, ty_) / pt * relief
    if tint is not None: A = A * s2l(np.array(tint, np.float32) / 255)
    n3 = N - gx[..., None] * T - gy[..., None] * B; n3 /= np.linalg.norm(n3, axis=-1, keepdims=True); az, el = math.radians(L['az']), math.radians(L['el']); S = np.array([math.cos(az) * math.cos(el), math.sin(el), math.sin(az) * math.cos(el)])
    if wall: S = np.array([S[2], S[1], -S[0]]) if S[2] > 0 else np.array([S[0], S[1], S[2]])
    d = np.maximum(n3 @ S, 0)[..., None]; am = np.array(L['gnd']) + (np.array(L['sky']) - np.array(L['gnd'])) * clip01(n3[..., 1:2] * .5 + .5); am = am * (.86 + .28 * np.maximum(n3 @ V, 0)[..., None]); o = np.clip(.62 + .62 * hs, 0, 1)[..., None] if ground else np.clip(.80 + .30 * hs, 0, 1)[..., None]; c = A * (np.array(L['sun']) * d * sun * (.65 + .35 * o) + am * o)
    c = cv2.resize(c.astype(np.float32), size, interpolation=cv2.INTER_AREA); c = aces(c * 1.25 * L['exp']) ** (1 / 2.2); l = lum(c)[..., None]; c = l + (c - l) * 1.04; return clip01((c - .5) * 1.05 + .5)
def target(name, light):
    """Colour a ground layer has on screen in the game after `node tools/calibrate.mjs` (LAYER in src/render/palette.js), sRGB 0..1."""
    import re; t = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/render/palette.js')).read(); f = lambda q: re.search(r'\b' + name + r": '#(\w{6})'", q); th = light if light in ('autumn', 'summer', 'winter', 'desert') else 'autumn'; m = f(re.search(r'LAYER = \{.*?\n\};', t, re.S).group(0).split(th + ': {')[1].split('},')[0]) or f(t.split('COMMON = {')[1].split('}')[0]); return None if m is None else np.array([int(m.group(1)[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255
def matched(rgb, h, rep, relief, light, name):
    """The layer tinted as the game tints it: its mean colour on screen is the target colour."""
    want = target(name, light)
    if want is None: return rgb
    a = s2l(rgb); small, hs = l2s(down(a, 4)), down(h, 4); k = np.ones(3, np.float32)
    for _ in range(5): got = s2l(game(l2s(s2l(small) * k), hs, rep, relief, 14, (300, 180), light, ground=True)).reshape(-1, 3).mean(0); k = k * (s2l(want) / np.maximum(got, 1e-4)) ** .85
    return l2s(a * k)
def light_of(name): return 'winter' if 'snow' in name or 'winter' in name else 'desert' if 'sand' in name and name != 'sandbag' or 'desert' in name or name in ('gravel_wash', 'mud_plaster') else 'day'
def rel(kind, name): return .182 if kind == 'ground' else RELIEF.get(name, 0)
from regs import repeats as reps

if __name__ == '__main__':
    mode, kind = sys.argv[1], sys.argv[2]; R = reps(kind); names = [a for a in sys.argv[3:] if '=' not in a] or [k for k in R if os.path.exists(f'{OUT}{kind}/{k}.png')]; opt = dict(a.split('=') for a in sys.argv[3:] if '=' in a); out = opt.get('out', f'{WORK}/{mode}_{kind}.png')
    if mode == 'sheet':  # each layer 3x3
        c = int(opt.get('cell', 330)); cells = []
        for k in names: a, h = get(kind, k); a = l2s(rsz(s2l(a), (c // 3, c // 3))); cells.append(label(tile(a, 3), k))
        Image.fromarray(grid(cells, int(opt.get('cols', 6)))).save(out)
    elif mode == 'one':  # full resolution albedo and height next to each other
        cells = []
        for k in names:
            a, h = get(kind, k); s = int(opt.get('crop', a.shape[0])); a, h = a[:s, :s], h[:s, :s]; cells += [label(a, k), label(np.repeat(h[..., None], 3, 2), 'height')]
        Image.fromarray(grid(cells, int(opt.get('cols', 2)))).save(out)
    elif mode == 'game':  # game look at several zooms
        cells = []; w, hh = int(opt.get('w', 420)), int(opt.get('h', 280)); z = [float(x) for x in opt.get('px', '10,22,48').split(',')]
        for k in names:
            a, h = get(kind, k)
            for q in z: cells.append(label(game(a, h, R[k], rel(kind, k), q, (w, hh), opt.get('light') or light_of(k), wall=opt.get('wall') == '1', ground=kind == 'ground'), f'{k} {q:g}px/m'))
        Image.fromarray(grid(cells, int(opt.get('cols', len(z))))).save(out)
    elif mode == 'stats':
        for k in names:
            a, h = get(kind, k); L = lum(a); n = L.shape[0]; lo = blur(L, n / 8); print(f"{k:16s} mean {tuple(int(x) for x in a.mean((0,1))*255)} sd {L.std()*255:5.1f} low-freq sd {lo.std()*255:4.1f} seam {seam(a):.2f}/{seam(h):.2f} h mean {h.mean()*255:5.1f} sd {h.std()*255:4.1f} lin {s2l(a).mean():.3f}")
