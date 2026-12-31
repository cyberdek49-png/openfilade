#!/usr/bin/env python3
"""Builds OpenFilade's own display typeface "Filade Block" (assets/ui/filade-block.woff2) and the outlines of the word mark (src/ui/logo-path.js).
Every letter is drawn here as polygons on a grid: wide, heavy, chamfered like hull numbers. Lower case shows the capitals. Run: PYTHONPATH=<fonttools> python3 tools/ui/build_font.py
Licence of the typeface: GPL-3.0-or-later with font exception (texts set in it are not covered by the licence)."""
import os
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
H, S, T, C = 700, 150, 132, 92          # cap height, stem, bar, outer chamfer
area = lambda p: sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p))) / 2
out = lambda p: p if area(p) < 0 else p[::-1]     # outer contours clockwise
hole = lambda p: p if area(p) > 0 else p[::-1]    # counters the other way round
rect = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def octo(x0, y0, x1, y1, bl, br=None, tr=None, tl=None):
    br = bl if br is None else br; tr = bl if tr is None else tr; tl = bl if tl is None else tl; p = []
    p += [(x0, y0 + bl), (x0 + bl, y0)] if bl else [(x0, y0)]; p += [(x1 - br, y0), (x1, y0 + br)] if br else [(x1, y0)]
    p += [(x1, y1 - tr), (x1 - tr, y1)] if tr else [(x1, y1)]; p += [(x0 + tl, y1), (x0, y1 - tl)] if tl else [(x0, y1)]; return p
G = {}
def g(ch, w, outs, holes=(), l=44, r=44): G[ch] = (w, [out(p) for p in outs], [hole(p) for p in holes], l, r)

W = 620; g('A', W, [[(0, 0), (S, 0), (S, 186), (W - S, 186), (W - S, 0), (W, 0), (W, H - 165), (W - 165, H), (165, H), (0, H - 165)]], [[(S, 186 + T), (W - S, 186 + T), (W - S, H - T - 86), (W - S - 86, H - T), (S + 86, H - T), (S, H - T - 86)]], 36, 36)
W = 600; g('B', W, [[(0, 0), (W - 92, 0), (W, 92), (W, 288), (W - 62, 352), (W - 26, 394), (W - 26, H - 88), (W - 114, H), (0, H)]], [octo(S, T, W - S, 286, 0, 40, 40, 0), octo(S, 418, W - 26 - S, H - T, 0, 40, 40, 0)])
W = 590; g('C', W, [[(C, 0), (W - C, 0), (W, C), (W, 212), (W - S, 212), (W - S, T + 48), (W - S - 48, T), (S + 48, T), (S, T + 48), (S, H - T - 48), (S + 48, H - T), (W - S - 48, H - T), (W - S, H - T - 48), (W - S, H - 212), (W, H - 212), (W, H - C), (W - C, H), (C, H), (0, H - C), (0, C)]], (), 44, 36)
W = 620; g('D', W, [[(0, 0), (W - 150, 0), (W, 150), (W, H - 150), (W - 150, H), (0, H)]], [octo(S, T, W - S, H - T, 0, 82, 82, 0)])
W = 540; g('E', W, [[(0, 0), (W, 0), (W, T), (S, T), (S, 350 - T / 2), (W - 66, 350 - T / 2), (W - 66, 350 + T / 2), (S, 350 + T / 2), (S, H - T), (W, H - T), (W, H), (0, H)]], (), 44, 30)
W = 530; g('F', W, [[(0, 0), (S, 0), (S, 274), (W - 62, 274), (W - 62, 274 + T), (S, 274 + T), (S, H - T), (W, H - T), (W, H), (0, H)]], (), 44, 22)
W = 620; g('G', W, [[(C, 0), (W - C, 0), (W, C), (W, 396), (322, 396), (322, 396 - T), (W - S, 396 - T), (W - S, T + 40), (W - S - 40, T), (S + 48, T), (S, T + 48), (S, H - T - 48), (S + 48, H - T), (W - S - 48, H - T), (W - S, H - T - 48), (W - S, H - 200), (W, H - 200), (W, H - C), (W - C, H), (C, H), (0, H - C), (0, C)]])
W = 620; g('H', W, [[(0, 0), (S, 0), (S, 350 - T / 2), (W - S, 350 - T / 2), (W - S, 0), (W, 0), (W, H), (W - S, H), (W - S, 350 + T / 2), (S, 350 + T / 2), (S, H), (0, H)]])
g('I', S, [rect(0, 0, S, H)])
W = 540; g('J', W, [[(0, C), (C, 0), (W - C, 0), (W, C), (W, H), (W - S, H), (W - S, T + 48), (W - S - 48, T), (S + 48, T), (S, T + 48), (S, 226), (0, 226)]], (), 26, 44)
W = 614; g('K', W, [rect(0, 0, S, H), [(120, 350), (392, H), (594, H), (318, 350)], [(120, 350), (318, 350), (W, 0), (404, 0)]], (), 44, 20)
W = 520; g('L', W, [[(0, 0), (W, 0), (W, T), (S, T), (S, H), (0, H)]], (), 44, 20)
W = 770; g('M', W, [rect(0, 0, S, H), rect(W - S, 0, W, H), [(0, H), (178, H), (W / 2, 392), (W - 178, H), (W, H), (W, H - 100), (W - S, 462), (W / 2, 158), (S, 462), (0, H - 100)]])
W = 650; g('N', W, [rect(0, 0, S, H), rect(W - S, 0, W, H), [(0, H), (176, H), (W, 64), (W, 0), (W - 176, 0), (0, H - 64)]])
W = 640; g('O', W, [octo(0, 0, W, H, 150)], [octo(S, T, W - S, H - T, 82)], 40, 40)
W = 590; g('P', W, [[(0, 0), (S, 0), (S, 206), (W - 112, 206), (W, 318), (W, H - 112), (W - 112, H), (0, H)]], [octo(S, 206 + T, W - S, H - T, 0, 52, 52, 0)], 44, 28)
W = 640; g('Q', W, [octo(0, 0, W, H, 150), [(352, 236), (500, 236), (W + 24, -44), (W - 142, -44)]], [octo(S, T, W - S, H - T, 82)], 40, 40)
W = 610; g('R', W, [[(0, 0), (S, 0), (S, 206), (W - 126, 206), (W - 14, 318), (W - 14, H - 112), (W - 126, H), (0, H)], [(262, 250), (438, 250), (W + 4, 0), (424, 0)]], [octo(S, 206 + T, W - 14 - S, H - T, 0, 52, 52, 0)], 44, 30)
W = 580; a, b = 350 - T / 2, 350 + T / 2; g('S', W, [[(C, 0), (W - C, 0), (W, C), (W, b - C), (W - C, b), (S + 44, b), (S, b + 44), (S, H - T - 44), (S + 44, H - T), (W - S - 44, H - T), (W - S, H - T - 44), (W - S, H - 196), (W, H - 196), (W, H - C), (W - C, H), (C, H), (0, H - C), (0, a + C), (C, a), (W - S - 44, a), (W - S, a - 44), (W - S, T + 44), (W - S - 44, T), (S + 44, T), (S, T + 44), (S, 196), (0, 196), (0, C)]], (), 38, 38)
W = 590; g('T', W, [[(W / 2 - S / 2, 0), (W / 2 + S / 2, 0), (W / 2 + S / 2, H - T), (W, H - T), (W, H), (0, H), (0, H - T), (W / 2 - S / 2, H - T)]], (), 22, 22)
W = 620; g('U', W, [[(150, 0), (W - 150, 0), (W, 150), (W, H), (W - S, H), (W - S, T + 82), (W - S - 82, T), (S + 82, T), (S, T + 82), (S, H), (0, H), (0, 150)]])
W = 650; g('V', W, [[(0, H), (166, H), (W / 2, 206), (W - 166, H), (W, H), (W / 2 + 92, 0), (W / 2 - 92, 0)]], (), 14, 14)
W = 880; g('W', W, [[(0, H), (156, H), (240, 226), (372, 600), (508, 600), (640, 226), (724, H), (W, H), (730, 0), (570, 0), (440, 372), (310, 0), (150, 0)]], (), 16, 16)
W = 640; g('X', W, [[(0, H), (188, H), (W, 0), (W - 188, 0)], [(W - 188, H), (W, H), (188, 0), (0, 0)]], (), 18, 18)
W = 630; g('Y', W, [[(0, H), (172, H), (W / 2, 432), (W - 172, H), (W, H), (W / 2 + S / 2, 284), (W / 2 + S / 2, 0), (W / 2 - S / 2, 0), (W / 2 - S / 2, 284)]], (), 14, 14)
W = 580; g('Z', W, [[(0, H), (W, H), (W, H - 156), (220, T), (W, T), (W, 0), (0, 0), (0, 156), (360, H - T), (0, H - T)]], (), 34, 34)
# figures: all the same width, so tables and clocks do not jump. Only the 1 has a narrow form too: that is the normal one, because 1,074 must not fall apart; the wide one comes with font-variant-numeric: tabular-nums
W = 560; D = {}
D['0'] = ([octo(0, 0, W, H, 118)], [octo(S, T, W - S, H - T, 58)])
D['1'] = ([[(216, 0), (366, 0), (366, H), (240, H), (72, 552), (72, 404), (216, 526)]], ())
D['2'] = ([[(0, 0), (W, 0), (W, T), (206, T), (W, 356), (W, H - C), (W - C, H), (C, H), (0, H - C), (0, H - 196), (S, H - 196), (S, H - T - 44), (S + 44, H - T), (W - S - 44, H - T), (W - S, H - T - 44), (W - S, 408), (0, 164)]], ())
D['3'] = ([[(C, 0), (W - C, 0), (W, C), (W, 292), (W - 58, 351), (W, 410), (W, H - C), (W - C, H), (C, H), (0, H - C), (0, H - 188), (S, H - 188), (S, H - T - 40), (S + 40, H - T), (W - S - 40, H - T), (W - S, H - T - 40), (W - S, b + 34), (W - S - 34, b), (186, b), (186, a), (W - S - 34, a), (W - S, a - 34), (W - S, T + 40), (W - S - 40, T), (S + 40, T), (S, T + 40), (S, 188), (0, 188), (0, C)]], ())
D['4'] = ([[(318, 0), (468, 0), (468, 128), (W, 128), (W, 128 + T), (468, 128 + T), (468, H), (286, H), (0, 270), (0, 128), (318, 128)]], ([(164, 128 + T), (318, 128 + T), (318, 492)],))
D['5'] = ([[(0, H), (W - 24, H), (W - 24, H - T), (S, H - T), (S, 438), (W - C, 438), (W, 438 - C), (W, C), (W - C, 0), (C, 0), (0, C), (0, 192), (S, 192), (S, T + 40), (S + 40, T), (W - S - 44, T), (W - S, T + 44), (W - S, 438 - T - 44), (W - S - 44, 438 - T), (0, 438 - T)]], ())
six = ([[(C, 0), (W - C, 0), (W, C), (W, 438 - C), (W - C, 438), (S, 438), (S, H - T - 44), (S + 44, H - T), (W - 36, H - T), (W - 36, H), (C, H), (0, H - C), (0, C)]], [octo(S, T, W - S, 438 - T, 44, 44, 44, 0)]); D['6'] = six
D['7'] = ([[(0, H), (W, H), (W, H - 140), (276, 0), (104, 0), (384, H - T), (0, H - T)]], ())
D['8'] = ([[(C, 0), (W - C, 0), (W, C), (W, 290), (W - 58, 351), (W - 14, 398), (W - 14, H - C), (W - 14 - C, H), (14 + C, H), (14, H - C), (14, 398), (58, 351), (0, 290), (0, C)]], [octo(S, T, W - S, a, 40), octo(S + 10, b, W - S - 10, H - T, 40)])
D['9'] = tuple([[(W - x, H - y) for x, y in p] for p in q] for q in six)
for k, (o, h) in D.items(): g(k, W, o, h, 40, 40)
ONE = D['1'][0][0]; WIDE = [(x + 61, y) for x, y in ONE]; g('1', 294, [[(x - 72, y) for x, y in ONE]], (), 40, 44)
# signs
g('.', S, [rect(0, 0, S, 140)], (), 34, 34); g(',', S, [[(0, 140), (S, 140), (S, 20), (62, -124), (0, -124), (34, 0), (0, 0)]], (), 34, 34); g(':', S, [rect(0, 60, S, 200), rect(0, 430, S, 570)], (), 40, 40); g(';', S, [rect(0, 430, S, 570), [(0, 200), (S, 200), (S, 80), (62, -64), (0, -64), (34, 60), (0, 60)]], (), 40, 40)
g('-', 290, [rect(0, a, 290, b)]); g('\u2013', 430, [rect(0, a, 430, b)]); g('\u2014', 700, [rect(0, a, 700, b)]); g('_', 560, [rect(0, -130, 560, -20)]); g('+', 470, [rect(0, a, 470, b), rect(235 - T / 2, 115, 235 + T / 2, 585)]); g('=', 470, [rect(0, 190, 470, 305), rect(0, 395, 470, 510)])
g('/', 430, [[(0, -60), (146, -60), (430, 760), (284, 760)]], (), 14, 14); g("'", 132, [[(0, H), (132, H), (112, 456), (20, 456)]]); g('\u2019', 132, [[(0, H), (132, H), (112, 456), (20, 456)]]); g('"', 330, [[(0, H), (132, H), (112, 456), (20, 456)], [(198, H), (330, H), (310, 456), (218, 456)]])
g('!', S, [[(0, H), (S, H), (S - 14, 224), (14, 224)], rect(0, 0, S, 140)]); W = 540; g('?', W, [[(196, 224), (346, 224), (346, 300), (W - C + 0, 336), (W, 336 + C), (W, H - C), (W - C, H), (C, H), (0, H - C), (0, H - 196), (S, H - 196), (S, H - T - 44), (S + 44, H - T), (W - S - 44, H - T), (W - S, H - T - 44), (W - S, 452), (W - S - 24, 428), (196, 402)], rect(196, 0, 346, 140)], (), 30, 30)
g('(', 260, [[(120, -70), (260, -70), (260, 40), (190, 40), (150, 90), (150, 610), (190, 660), (260, 660), (260, 770), (120, 770), (0, 640), (0, 60)]], (), 40, 14); g(')', 260, [[(140, -70), (0, -70), (0, 40), (70, 40), (110, 90), (110, 610), (70, 660), (0, 660), (0, 770), (140, 770), (260, 640), (260, 60)]], (), 14, 40)
W = 640; g('&', W, [[(C, 0), (388, 0), (450, 62), (510, 0), (W, 0), (W, 110), (520, 168), (520, 250), (W, 250), (W, 250 + T), (186, 250 + T), (S, 250 + T + 34), (S, H - T - 40), (S + 40, H - T), (470, H - T), (470, H), (C - 8, H), (0, H - C + 8), (0, 386), (56, 322), (0, 260), (0, C)]], [[(S + 40, T), (350, T), (370, 152), (370, 250), (S + 36, 250), (S, 214), (S, T + 40)]])
W = 820; g('%', W, [octo(0, 360, 320, H, 70), octo(W - 320, 0, W, 340, 70), [(186, -20), (330, -20), (634, 720), (490, 720)]], [octo(112, 466, 208, 594, 26), octo(W - 208, 106, W - 112, 234, 26)]); g('\u00d7', 420, [[(0, 540), (92, 632), (420, 304), (328, 212)], [(328, 632), (420, 540), (92, 212), (0, 304)]]); g('\u00b7', S, [rect(0, 280, S, 420)], (), 60, 60); g('\u2022', S, [rect(0, 280, S, 420)], (), 60, 60)
g('#', 640, [rect(0, 190, 640, 300), rect(0, 400, 640, 510), [(110, 0), (230, 0), (290, H), (170, H)], [(350, 0), (470, 0), (530, H), (410, H)]]); g('>', 420, [[(0, 560), (0, 700), (150, 700), (420, 350), (150, 0), (0, 0), (0, 140), (238, 350)]]); g('<', 420, [[(420, 560), (420, 700), (270, 700), (0, 350), (270, 0), (420, 0), (420, 140), (182, 350)]])

# German: dots above the capitals, ß as the SS that capitals use, quotation marks
for ch, b in (('Ä', 'A'), ('Ö', 'O'), ('Ü', 'U')): w, o, h, l, r = G[b]; G[ch] = (w, o + [out(rect(x, H + 46, x + 132, H + 164)) for x in (w / 2 - 188, w / 2 + 56)], h, l, r)
w, o, h, l, r = G['S']; G['ß'] = (2 * w + l + r, o + [[(x + w + l + r, y) for x, y in c] for c in o], h, l, r)
for ch in '\u201c\u201d': G[ch] = G['"']
w, o, h, l, r = G['"']; G['\u201e'] = (w, [[(x, y - 556) for x, y in c] for c in o], h, l, r)

names, cmap, glyphs, metrics = ['.notdef', 'space'], {32: 'space', 0xa0: 'space'}, {}, {}
def draw(cs):
    p = TTGlyphPen(None)
    for c in cs: p.moveTo((round(c[0][0]), round(c[0][1]))); [p.lineTo((round(x), round(y))) for x, y in c[1:]]; p.closePath()
    return p.glyph()
glyphs['.notdef'] = draw([out(rect(40, 0, 460, 700)), hole(rect(100, 60, 400, 640))]); metrics['.notdef'] = (500, 40); glyphs['space'] = TTGlyphPen(None).glyph(); metrics['space'] = (300, 0)
for ch, (w, o, h, l, r) in G.items():
    n = 'u%04X' % ord(ch); names.append(n); cmap[ord(ch)] = n
    if ch.isalpha(): cmap[ord(ch.lower())] = n
    glyphs[n] = draw([[(x + l, y) for x, y in c] for c in o + h]); metrics[n] = (round(w + l + r), l)
names.append('one.wide'); glyphs['one.wide'] = draw([out([(x + 40, y) for x, y in WIDE])]); metrics['one.wide'] = (640, 40 + 72 + 61)
fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(names); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs); fb.setupHorizontalMetrics(metrics); fb.setupHorizontalHeader(ascent=900, descent=-220)
fb.setupNameTable({'familyName': 'Filade Block', 'styleName': 'Regular', 'copyright': 'OpenFilade project', 'licenseDescription': 'GPL-3.0-or-later with font exception'}); fb.setupOS2(sTypoAscender=900, sTypoDescender=-220, sTypoLineGap=0, usWinAscent=900, usWinDescent=220, sCapHeight=700, sxHeight=700, usWeightClass=800); fb.setupPost(); fb.addOpenTypeFeatures('feature tnum { sub u0031 by one.wide; } tnum;')
f = fb.font; f['head'].flags |= 1
for n in names: # overlapping contours are intended
    q = f['glyf'][n]
    if getattr(q, 'flags', None) is not None and len(q.flags): q.flags[0] |= 0x40
f.flavor = 'woff2'; dst = os.path.join(ROOT, 'assets/ui/filade-block.woff2'); f.save(dst); print(dst, os.path.getsize(dst), 'bytes', len(names), 'glyphs')
# word mark: one path per letter, y down, for src/ui/menu.js. It stands taller than the typeface: LH instead of H. The bars keep their thickness, only the room between them grows (RIGID = where the bars of each letter lie)
LH = 910; RIGID = {'O': [(0, T), (H - T, H)], 'P': [(206, 206 + T), (H - T, H)], 'E': [(0, T), (350 - T / 2, 350 + T / 2), (H - T, H)], 'N': [], 'F': [(274, 274 + T), (H - T, H)], 'I': [], 'L': [(0, T)], 'A': [(186, 186 + T), (H - T, H)], 'D': [(0, T), (H - T, H)]}
def tall(ch, y):
    R = RIGID[ch]; k = (LH - sum(b - a for a, b in R)) / (H - sum(b - a for a, b in R)); at = new = 0
    for a, b in R:
        if y <= a: break
        new += (a - at) * k; at = a
        if y <= b: return new + y - at
        new += b - a; at = b
    return new + (y - at) * k
def word(txt, gap):
    x, res = 0, []
    for ch in txt:
        w, o, h, l, r = G[ch]; res.append((ch, x, ''.join('M' + 'L'.join(f'{round(px + x)} {round(LH - tall(ch, py))}' for px, py in c) + 'Z' for c in o + h))); x += w + gap
    return res, x - gap
L, total = word('OPENFILADE', 104)
with open(os.path.join(ROOT, 'src/ui/logo-path.js'), 'w') as fh: fh.write('// Made by tools/ui/build_font.py: outlines of the word mark, one path per letter.\nexport const LOGO_W = %d, LOGO_H = %d;\nexport const LOGO = %s;\n' % (total, LH, '[\n' + ',\n'.join("  ['%s', %d, '%s']" % q for q in L) + '\n]'))
print('logo', total, LH)
