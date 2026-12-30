# Layer lists read from the game's own registry, so names, order and repeat sizes never drift apart.
import re, os
_r = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
_s = open(_r + '/src/art/mats.js').read()
def _list(name): b = re.search(r'export const ' + name + r' = \[(.*?)\n\];', _s, re.S).group(1); return [(m[0], float(m[1])) for m in re.findall(r"\['(\w+)',\s*([\d.]+)", b)]
GROUND, SOLID = _list('GROUND'), _list('SOLID')
FOLIAGE = re.findall(r"'(\w+)'", re.search(r'export const FOLIAGE = \[(.*?)\];', _s, re.S).group(1))
GROUND_SIZE, SOLID_SIZE = (int(re.search(k + r' = (\d+)', _s).group(1)) for k in ('GROUND_SIZE', 'SOLID_SIZE'))
FOLIAGE_CELL, FOLIAGE_COLS = (int(re.search(k + r' = (\d+)', _s).group(1)) for k in ('FOLIAGE_CELL', 'FOLIAGE_COLS'))
_g = open(_r + '/src/render/gfx.js').read(); _m = re.search(r'const RELIEF = \{(.*?)\};', _g, re.S)
RELIEF = {k: float(v) for k, v in re.findall(r'(\w+):\s*([\d.]+)', _m.group(1))} if _m else {}
# Layers that are drawn but not in the registry yet (size of the repeat in metres); used for previews only.
WAITING = dict(ground=[], solid=[])
def repeats(kind): o = dict(WAITING[kind]); o.update(dict(GROUND if kind == 'ground' else SOLID)); return o
if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1: print(' '.join(x if isinstance(x, str) else x[0] for x in dict(ground=GROUND, solid=SOLID, foliage=FOLIAGE)[sys.argv[1]])); sys.exit()
    print(len(GROUND), len(SOLID), len(FOLIAGE), GROUND_SIZE, SOLID_SIZE, FOLIAGE_CELL, FOLIAGE_COLS, RELIEF)
