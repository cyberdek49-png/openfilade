# Turns the two light layers of tools/ui/desk.c into assets/ui/desk.webp and assets/ui/desk-candle.webp (what the candle adds on top, for a screen blend).
#   python3 tools/ui/desk.py <out of desk.c> <width> <height> <folder> [exposure]
import sys
import numpy as np
from PIL import Image
base, W, H, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; ex = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0
L, C = (np.fromfile(f'{base}.{n}.f32', np.float32).reshape(H, W, 3) * ex for n in ('lamp', 'candle'))
# filmic curve on brightness, colours keep their hue in the bright parts
def film(x): x = np.maximum(x, 0); y = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); return np.clip(y, 0, 1) ** (1 / 2.2)
a, b = film(L), film(L + C); add = np.clip((b - a) / np.maximum(1 - a, .02), 0, 1)
r = np.random.default_rng(1).normal(0, .006, (H, W, 1)); f = lambda v: Image.fromarray((np.clip(v + r, 0, 1) * 255 + .5).astype(np.uint8))
f(a).save(f'{out}/desk.webp', quality=84, method=6); f(add).save(f'{out}/desk-candle.webp', quality=80, method=6); f(b).save(f'{base}.png'); print('mean', a.mean().round(3), b.mean().round(3))
