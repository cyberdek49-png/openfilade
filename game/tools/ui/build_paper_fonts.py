# Makes the two typefaces of the paper documents (report, desk): fewer characters, no features that are not needed.
#   python3 -I tools/ui/build_paper_fonts.py <special-elite-latin-400-normal.woff2> <caveat-latin-600-normal.woff2>
# The sources come from the npm packages @fontsource/special-elite 6.0.0 (Apache-2.0) and @fontsource/caveat 6.0.1 (OFL-1.1). Needs fonttools and brotli.
import sys, os
from fontTools import subset
from fontTools.ttLib import TTFont
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'ui')
CHARS = set(range(0x20, 0x7f)) | set(range(0xa0, 0x180)) | {0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x201e, 0x2022, 0x2026, 0x2212, 0x00d7}
for src, name in ((sys.argv[1], 'typed.woff2'), (sys.argv[2], 'pencil.woff2')):
    f = TTFont(src); o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'liga', 'calt'] if name == 'pencil.woff2' else ['kern']; o.hinting = False; o.drop_tables += ['DSIG', 'FFTM', 'GDEF'] if name == 'typed.woff2' else ['DSIG']; o.name_IDs = ['*']; o.notdef_outline = True
    s = subset.Subsetter(o); s.populate(unicodes=CHARS); s.subset(f); f.flavor = 'woff2'; p = os.path.join(OUT, name); f.save(p); print(name, os.path.getsize(p), 'bytes', len(f.getBestCmap()), 'characters')
