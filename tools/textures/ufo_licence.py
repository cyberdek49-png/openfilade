#!/usr/bin/env python3
"""Look up the licence of UFO: Alien Invasion texture files in the Debian machine-readable copyright file.
usage: python -I ufo_licence.py <copyright> [path-suffix ...]"""
import sys, re, fnmatch, collections

def parse(path):
    txt = open(path, encoding='utf8', errors='replace').read()
    out = []                                     # (patterns, licence, holders)
    for para in re.split(r'\n\s*\n', txt):
        if not para.lstrip().startswith('Files:'):
            continue
        cur, d = None, collections.defaultdict(list)
        for l in para.strip().split('\n'):
            m = re.match(r'^([A-Za-z-]+):\s*(.*)$', l)
            if m: cur = m.group(1); d[cur].append(m.group(2))
            elif cur: d[cur].append(l.strip())
        out.append((' '.join(d['Files']).split(), d['License'][0].strip(), [h for h in d['Copyright'] if h]))
    return out

def lookup(paras, f):
    hit = None
    for pats, lic, who in paras:                 # last match wins (DEP-5)
        if any(fnmatch.fnmatch(f, p) for p in pats): hit = (lic, who)
    return hit

if __name__ == '__main__':
    P = parse(sys.argv[1])
    if len(sys.argv) == 2:
        for pats, lic, who in P: print(lic, len(pats), '; '.join(who)[:120])
    for s in sys.argv[2:]:
        h = lookup(P, 'base/textures/' + s); print(s, '->', h[0] if h else None, '|', '; '.join(h[1])[:300] if h else '')
