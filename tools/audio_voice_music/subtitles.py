"""Subtitles of the radio lines.   subtitles.py [--check]

English   from script.py into the table LINES of src/audio/lines.js (only the table, nothing around it)
others    from captions_<language>.txt into the part #say of src/ui/lang-<language>.js: say.<side>.<key> = all variants, separated by " / "
After a line of script.py has got another wording, its translations have to be looked at, too: the number of lines must agree."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from script import SCRIPT, SHOUT

HERE = os.path.dirname(os.path.abspath(__file__))
F = os.path.join(HERE, '..', '..', 'src', 'audio', 'lines.js')
UI = os.path.join(HERE, '..', '..', 'src', 'ui')


def table():
    o = ['export const LINES = {']
    for side, d in SCRIPT.items():
        o.append(f'  {side}: {{')
        o += [f'    {k}: [' + ', '.join(json.dumps(x['text'], ensure_ascii=False) for x in L) + '],' for k, L in d.items()]
        o.append('  },')
    return '\n'.join(o + ['};'])


def captions(lang):
    """translations in the same order as script.py -> lines for the language table"""
    side, T = None, {}
    for ln in open(os.path.join(HERE, f'captions_{lang}.txt'), encoding='utf8').read().split('\n'):
        if ln.startswith('#'):
            side = ln[1:]
            T[side] = {}
        elif ln and not ln.startswith('//'):
            k, v = ln.split(': ', 1)
            assert k not in T[side], (lang, side, k, 'twice')
            T[side][k] = v.split(' / ')
    bad = [f'{s}/{k}' for s in SCRIPT for k in set(SCRIPT[s]) | set(T[s]) if len(SCRIPT[s].get(k, [])) != len(T[s].get(k, []))]
    assert not bad and set(T) == set(SCRIPT), (lang, 'other lines than in script.py', bad)
    return [f"{s}.{k}|{' / '.join(T[s][k])}" for s in SCRIPT for k in SCRIPT[s]]


def put(path, text):
    open(path + '.tmp', 'w', encoding='utf8').write(text)
    os.replace(path + '.tmp', path)                   # the game may be loading at this moment


def translate(lang, check):
    f = os.path.join(UI, f'lang-{lang}.js')
    s = open(f, encoding='utf8').read()
    body, end = s[:s.rindex('\n`')], s[s.rindex('\n`'):]
    new = '\n#say\n' + '\n'.join(captions(lang))
    if '\n#say\n' in body:                           # the old part goes, wherever it stands
        a = body.index('\n#say\n')
        b = body.find('\n#', a + 5)
        old = body[a:b if b > 0 else None]
        body = body.replace(old, new)
    else:
        old, body = '', body + new
    n = len(set(new.split('\n')) - set(old.split('\n')))
    print(f'{lang}: {n} rows of captions differ')
    if n and not check:
        put(f, body + end)


if __name__ == '__main__':
    s = open(F, encoding='utf8').read()
    a = s.index('export const LINES = {')
    b = s.index('\n};', a) + 3
    new = s[:a] + table() + s[b:]
    field = set(re.search(r'FIELD = new Set\((\[.*?\])\)', s).group(1).strip('[]').replace('"', '').replace("'", '').replace(' ', '').split(','))
    print('open-air keys agree' if field == set(SHOUT) else f'FIELD differs: {field ^ set(SHOUT)}')
    old = s[a:b].split('\n')
    diff = [x.strip()[:110] for x in table().split('\n') if x not in old]
    print(len(diff), 'lines differ', *diff[:12], sep='\n  ')
    if '--check' not in sys.argv and new != s:
        put(F, new)
        print('written')
    for lang in ('de', 'zh'):
        translate(lang, '--check' in sys.argv)
