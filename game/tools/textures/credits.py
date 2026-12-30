# Writes assets/tex/CREDITS.md. Photo sources are read out of the scripts themselves, the description of a layer is the first line of the function that draws it, so the list cannot go stale.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ast, re, regs
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(HERE + '/../..')
# pattern of the source name, work and author, licence, where it was taken from
SOURCES = [
    (r'^t3d:rock023', '"Rock 023" by Lennart Demes, ambientcg.com', 'CC0 1.0', 'demo of the Terrain3D plugin (github.com/TokisanGames/Terrain3D)'),
    (r'^sr:textures/terrain/', '"Free tiling textures pack" by Nobiax / yughues, opengameart.org/users/yughues; recoloured by Crystal Hammer (CC0)', 'CC0 1.0', 'Stunt Rally 3 (github.com/stuntrally/stuntrally3)'),
    (r'^osm:SolarPanel001', '"Solar Panel 001" by Lennart Demes, ambientcg.com', 'CC0 1.0', 'OSM2World default style (github.com/tordanik/OSM2World-default-style)'),
]
def scan(fn):
    """Layer -> (photo sources of the function and of every helper it calls, first line of its description)."""
    src = open(f'{HERE}/{fn}.py').read(); F = {f.name: f for f in ast.walk(ast.parse(src)) if isinstance(f, ast.FunctionDef)}; own = {k: ast.get_source_segment(src, f) or '' for k, f in F.items()}
    ph = {k: set(re.findall(r"'((?:sr|osm|osmx|t3d):[^']+)'", t)) for k, t in own.items()}; calls = {k: set(re.findall(r'\b([a-z_0-9]+)\(', t)) & set(F) for k, t in own.items()}
    def deep(k, seen): return ph[k].union(*[deep(c, seen | {k}) for c in calls[k] if c not in seen and c != k])
    return {k: (deep(k, set()), (ast.get_docstring(f) or '').split('\n')[0]) for k, f in F.items()}
used = []
def ref(x):
    for i, (p, *_) in enumerate(SOURCES):
        if re.match(p, x):
            if i not in used: used.append(i)
            return f'S{i + 1}'
    raise SystemExit('no licence entry for ' + x)
def table(title, names, tab):
    rows = [f'\n## {title}\n', '| Layer | Photographs in it | What it is |', '|---|---|---|']
    for k in names: s, d = tab.get(k, (set(), '')); rows.append(f"| `{k}` | {'<br>'.join(f'`{ref(x)}` {x.split(chr(58))[1]}' for x in sorted(s)) or 'none, drawn by script'} | {d or k.replace('_', ' ')} |")
    return rows
if __name__ == '__main__':
    body = table('Ground (`ground_*`)', [x[0] for x in regs.GROUND], scan('ground')) + table('Buildings, vehicles, props, cloth (`solid_*`)', [x[0] for x in regs.SOLID], scan('solid')) + table('Leaves, grass, branches (`foliage.webp`)', regs.FOLIAGE, scan('foliage'))
    head = ['# Texture credits', '', 'All textures were made for OpenFilade by the scripts in `tools/textures`; nearly all of them are drawn entirely by script. The few photographs that are part of a layer are listed here; they were re-laid, recoloured and given a new relief. No image of a commercial game was used.', '', '| Key | Work and author | Licence | Taken from |', '|---|---|---|---|'] + [f'| `S{i + 1}` | {SOURCES[i][1]} | {SOURCES[i][2]} | {SOURCES[i][3]} |' for i in sorted(used)]
    t = ROOT + '/assets/tex/CREDITS.md'; open(t + '.new', 'w').write('\n'.join(head + body) + '\n'); os.replace(t + '.new', t); print('photo sources used:', len(used), 'lines', len(head + body))
