# Packs finished layers into the strips the game loads, and writes manifest.json. pack.py [ground] [solid] [foliage] [clean]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tx import *
import json, re, io, hashlib, regs
OUT = WORK + '/out/'; DST = ROOT + '/assets/tex/'; os.makedirs(DST, exist_ok=True)
# Walls use v upwards while image rows run downwards, so pictures drawn the natural way up are stored mirrored.
# The trench mesh counts v downwards from the lip, so that layer stays as drawn.
AS_DRAWN = {'trench_wall'}
# Final mean colours (sRGB) after comparing the game with the reference: applied here so that no layer has to be drawn again.
TRIM = {'grass_autumn': (137, 124, 50), 'grass_green': (98, 113, 46), 'grass_dry': (160, 138, 77), 'camo_desert': (135, 118, 88), 'camo_winter': (165, 170, 170)}
def trim(a, name):
    if name not in TRIM: return a
    v = s2l(a.astype(np.float32) / 255); m = v.reshape(-1, 3).mean(0); g = s2l(np.array(TRIM[name], np.float32) / 255) / m; v = v * g; v = np.where(v > 0.8, 0.8 + 0.2 * np.tanh((v - 0.8) / 0.2), v); return (np.clip(l2s(v), 0, 1) * 255 + 0.5).astype(np.uint8)
def put(stem, a, **kw):
    """Writes one picture under a name that changes with its content and never shows a half-written file: a game that is loading keeps its old set, the new manifest switches over in one step."""
    b = io.BytesIO(); Image.fromarray(a).save(b, 'WEBP', **kw); b = b.getvalue(); f = f'{stem}_{hashlib.sha1(b).hexdigest()[:6]}.webp'; t = DST + '.' + f; open(t, 'wb').write(b); os.replace(t, DST + f); return f
def runs(layers, per, smooth):
    """Cuts the list into strips of at most `per` layers; layers with gentle relief get strips of their own."""
    out = []
    for name in layers:
        s = name in smooth
        if not out or out[-1][1] != s or len(out[-1][0]) == per: out.append(([], s))
        out[-1][0].append(name)
    return out
def strip(kind, layers, S, per, qa, qh, flip, smooth=()):
    files = {'albedo': [], 'height': []}
    for n, (part, exact) in enumerate(runs(layers, per, smooth)):
        A = np.zeros((S * len(part), S, 3), np.uint8); H = np.zeros((S * len(part), S), np.uint8)
        for i, name in enumerate(part):
            p = f'{OUT}{kind}/{name}.png'
            if not os.path.exists(p): print('MISSING', kind, name); A[i * S:(i + 1) * S] = 128; H[i * S:(i + 1) * S] = 128; continue
            a, h = trim(np.asarray(Image.open(p).convert('RGB')), name), np.asarray(Image.open(p[:-4] + '_h.png').convert('L')); assert a.shape[:2] == (S, S) and h.shape == (S, S), name
            if flip and name not in AS_DRAWN: a, h = a[::-1], h[::-1]
            A[i * S:(i + 1) * S] = a; H[i * S:(i + 1) * S] = h
        fa, fh = put(f'{kind}_albedo_{n}', A, quality=qa, method=5), put(f'{kind}_height_{n}', np.dstack([H] * 3), **(dict(lossless=True, quality=80, method=5) if exact else dict(quality=qh, method=5))); files['albedo'].append(fa); files['height'].append(fh)
        print(fa, os.path.getsize(DST + fa) // 1024, 'kB', fh, os.path.getsize(DST + fh) // 1024, 'kB', flush=True)
    return dict(size=S, layers=layers, **files)
def foliage(q=86):
    C_, cols = regs.FOLIAGE_CELL, regs.FOLIAGE_COLS; rows = -(-len(regs.FOLIAGE) // cols); A = np.zeros((rows * C_, cols * C_, 4), np.uint8)
    for i, name in enumerate(regs.FOLIAGE):
        p = f'{OUT}foliage/{name}.png'
        if not os.path.exists(p): print('MISSING foliage', name); continue
        A[(i // cols) * C_:(i // cols + 1) * C_, (i % cols) * C_:(i % cols + 1) * C_] = np.asarray(Image.open(p).convert('RGBA'))
    Image.fromarray(A, 'RGBA').save(DST + 'foliage.webp', quality=q, method=5, exact=True, alpha_quality=80); print('foliage.webp', os.path.getsize(DST + 'foliage.webp') // 1024, 'kB'); return dict(cell=C_, cols=cols, rows=rows, names=regs.FOLIAGE)
if __name__ == '__main__':
    todo = sys.argv[1:] or ['ground', 'solid', 'foliage']; mp = DST + 'manifest.json'; man = json.load(open(mp)) if os.path.exists(mp) else {}
    Q = dict(ga=int(os.environ.get('QGA', 86)), gh=int(os.environ.get('QGH', 90)), sa=int(os.environ.get('QSA', 86)), sh=int(os.environ.get('QSH', 86)), fo=int(os.environ.get('QFO', 86)))
    if 'ground' in todo: import qa; from ground import SMOOTH; rg = qa.ranges(); man['ground'] = strip('ground', [g[0] for g in regs.GROUND], regs.GROUND_SIZE, 9, Q['ga'], Q['gh'], False, SMOOTH); man['ground']['range'] = [rg.get(g[0], 1.0) for g in regs.GROUND]  # height = 0.5 + (stored - 0.5) * range
    if 'solid' in todo: man['solid'] = strip('solid', [g[0] for g in regs.SOLID], regs.SOLID_SIZE, 26, Q['sa'], Q['sh'], True)
    if 'foliage' in todo: man['foliage'] = foliage(Q['fo'])
    json.dump(man, open(mp + '.new', 'w'), indent=1); os.replace(mp + '.new', mp); used = {f for k in ('ground', 'solid') if k in man for q in ('albedo', 'height') for f in man[k][q]}
    for f in os.listdir(DST) if 'clean' in todo else []:  # what the old manifest used stays until `pack.py clean`, for games that are still loading
        if re.match(r'(ground|solid)_(albedo|height)_\d+(_\w+)?\.webp$', f) and f not in used: os.remove(DST + f); print('removed', f)
    print('total', sum(os.path.getsize(DST + f) for f in os.listdir(DST)) / 1e6, 'MB')
