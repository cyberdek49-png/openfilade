// Snowmen for the winter maps, two to five of them: one at an outpost (a strongpoint or another place with a flag outside the villages), one on a village square, the others in front gardens where they look to the street.
// Works on the finished map of either generator with dice of its own, so everything else stays where it was; they stand at the end of map.statics.
// Never on a road or a path, in water, in or next to a trench (nor in the ring that is dug round a flag), at a wall, on the building ground of a start. A shell or a tank makes a heap of snow of them (render/props.js).
import { Rng, clamp, len, cos, sin, PI, TAU } from './fmath.js';
import { K, STATICS } from './statics.js';
import { S } from './surf.js';
import { segDist } from './mapgen_kit.js';

const HOMES = new Set(['house', 'house_small', 'dacha', 'farmhouse']), SNOW = [S.MEADOW, S.LAWN, S.DRY], TROD = [...SNOW, S.GRAVEL, S.CONCRETE, S.YARD, S.DIRT];
// metres between a point and a rectangle hx, hy (half lengths) that is turned by a
const off = (x, y, X, Y, a, hx, hy) => { const c = cos(a), s = sin(a), dx = x - X, dy = y - Y; return len(Math.max(0, Math.abs(dx * c + dy * s) - hx), Math.max(0, Math.abs(dy * c - dx * s) - hy)); };

export function snowmen(map) {
  if (map.theme !== 'winter') return map; const { size, N2, statics: st, flags, starts, hAt } = map, R = new Rng((map.opt.seed || 1) * 131 + 17), men = [], want = clamp(Math.round(size / 260 + R.range(-.5, .5)), 2, 5), mix = A => { for (let i = A.length - 1; i > 0; i--) { const j = R.int(0, i); [A[i], A[j]] = [A[j], A[i]]; } return A; };
  const free = (x, y, on) => {
    if (x < 9 || y < 9 || x > size - 9 || y > size - 9 || men.some(m => len(m[0] - x, m[1] - y) < 38) || starts.some(s => len(s.x - x, s.y - y) < 48)) return false;
    for (const f of flags) { const d = len(f.x - x, f.y - y); if (d < 4.2 || !f.dug && Math.abs(d - 14.9) < 3.1) return false; }
    const h = hAt(x, y); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j, q = Math.floor(Y / 1.2) * N2 + Math.floor(X / 1.2); if (map.water[q] || map.roadD[q] < 156 || !on.includes(map.surf[q]) || map.block?.[q] || map.roof?.[q] || Math.abs(hAt(X, Y) - h) > .3) return false; }
    for (const b of map.buildings) if (off(x, y, b.x, b.y, b.dir, b.hx, b.hy) < 1.5) return false; for (const t of map.trenches || []) for (let i = 1; i < t.pts.length; i++) if (segDist(x, y, ...t.pts[i - 1], ...t.pts[i]) < 2.6) return false;
    for (let i = 0; i < st.n; i++) { const X = st.x[i], Y = st.y[i]; if (Math.abs(X - x) > 9 || Math.abs(Y - y) > 9) continue; const k = STATICS[st.k[i]], [a, b, r] = k.line ? [k.line / 2, .1, 1] : k.box ? [k.box[0] / 2, k.box[1] / 2, 1] : [0, 0, k.cls === 'tree' ? 1.9 : k.r * st.s[i] + 1]; if (off(x, y, X, Y, st.a[i], a, b) < r) return false; } return true;
  };
  const set = (n, on, at) => { for (let i = 0; i < n; i++) { const [x, y, a] = at(); if (free(x, y, on)) { men.push([x, y, a + R.range(-.3, .3), R.range(.92, 1.06)]); return true; } } return false; };
  const watch = f => set(50, TROD, () => { const a = R.range(0, TAU), d = R.range(4.6, 11.6); return [f.x + cos(a) * d, f.y + sin(a) * d, a]; }), square = t => set(50, TROD, () => { const a = R.range(0, TAU), d = R.range(4.5, 15), x = t.fx ?? t.x, y = t.fy ?? t.y; return [x + cos(a) * d, y + sin(a) * d, a + PI]; });
  const garden = b => set(16, SNOW, () => { const c = cos(b.dir), s = sin(b.dir), u = R.range(-1, 1) * (b.hx + 3), v = b.hy + (Math.abs(u) > b.hx + 1.5 ? R.range(-3, 4) : R.range(1.6, 4.6)); return [b.x + c * u - s * v, b.y + s * u + c * v, b.dir + PI / 2]; });
  const rank = f => f.kind === 'strong' ? 0 : f.kind === 'square' || f.kind === 'works' || f.kind === 'hall' ? 2 : 1, posts = mix(flags.slice()).sort((a, b) => rank(a) - rank(b)), towns = mix(map.towns.filter(t => t.kind !== 'industrial')), homes = mix(map.buildings.filter(b => HOMES.has(b.type)));
  posts.some(watch); if (want > 2 || R.chance(.5)) towns.some(square); for (const b of homes) { if (men.length >= want) break; garden(b); } for (const f of posts) { if (men.length >= Math.min(want, 2)) break; watch(f); }
  const n = st.n + men.length, wide = (A, fn) => { const O = new A.constructor(n); O.set(A); men.forEach((m, i) => { O[st.n + i] = fn(m); }); return O; }; map.statics = { n, k: wide(st.k, () => K.snowman), x: wide(st.x, m => m[0]), y: wide(st.y, m => m[1]), a: wide(st.a, m => m[2]), s: wide(st.s, m => m[3]) }; return map;
}
