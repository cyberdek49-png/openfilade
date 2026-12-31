// Where the people of a side begin when they do not all fit round one start. Then a side has several camps, spread along its edge of the map, each with a road of its own over the edge: every commander has a piece of the front before him, and sixty lorries do not queue at one gate.
//   campsOf(w, team) -> null (one camp, the start of the map, as ever) or [{ x, y, ex, ey, a }] in the order along the edge
//     x, y first headquarters of the camp, the others stand round it (build.js campSite)   ex, ey where its lorries disappear, outside the map   a direction in which they leave
//   A large map has a place for everybody (starts[team].seats, mapgen_lanes.js): then every camp is one headquarters, from two people on. On any other ground a side of more than PER people gets camps of up to PER headquarters, as far as there is room.
//   campOf(k, n, K) number of the camp of the k-th of n people in K camps: neighbours in the list are neighbours in the field
// Worked out once, before the first tick, and kept in the state (economy.js, camps): the ground changes during a battle, the camps do not.
import { STRUCTURES } from './data/units.js';
import { WHL } from './nav.js';
import { seatsFor } from './mapgen.js';
import { clamp, cos, sin, len, atan2, PI } from './gmath.js';
export const PER = 4, OUT = 18;
const WIDE = [230, 480], LEAST = 170; // metres between two camps of a side: wished, at least
export const campOf = (k, n, K) => Math.min(K - 1, Math.floor(k * K / n));

export function campsOf(w, team) {
  const n = w.teams[team].players.length, S = w.map.starts[team], size = w.map.size, Q = S?.seats; if (Array.isArray(Q) && Q.length > 1) return n < 2 ? null : seatsFor(S, Math.min(n, Q.length)).map(({ x, y, ex, ey }) => ({ x, y, ex, ey, a: atan2(ey - y, ex - x) }));
  let K = Math.ceil(n / PER); if (K < 2 || !S) return null;
  // Along which line? The edge the road of this side leaves by, or both edges of its corner. at(v) = point v metres along that line from the start of the map
  const N = w.nav, a0 = outward(S, size), dx = Math.round(cos(a0)), dy = Math.round(sin(a0)), flat = dx !== 0, off = q => Math.min(q, size - q), deep = clamp(flat ? off(S.x) : off(S.y), 66, 150), far = Math.max(off(S.x), off(S.y)), corner = far < size * .25, m = clamp(size * .05, 70, 130), sx = S.x < size / 2 ? 1 : -1, sy = S.y < size / 2 ? 1 : -1, X0 = sx > 0 ? 0 : size, Y0 = sy > 0 ? 0 : size;
  const at = corner ? v => v < 0 ? [X0 + sx * deep, Y0 + sy * (deep - v)] : [X0 + sx * (deep + v), Y0 + sy * deep] : v => flat ? [dx < 0 ? deep : size - deep, S.y + v] : [S.x + v, dy < 0 ? deep : size - deep], u = flat ? S.y : S.x, H = size * (w.teams.length > 2 ? .34 : .6), lo = corner ? -H : m - u, hi = corner ? H : size - m - u;
  const home = N.comp[WHL][N.nearest(S.x, S.y, WHL, 0, 14)], foes = w.map.starts.filter((_, i) => i !== team && w.teams[i]), apart = w.build.apart, D = STRUCTURES.hq;
  for (; K > 1; K--) {
    const d = Math.min(clamp(size * .2, ...WIDE), (hi - lo) / (K - 1)); if (d < LEAST) continue; const w0 = d * (K - 1) / 2, mid = clamp(0, lo + w0, hi - w0), C = [];
    for (let i = 0; i < K; i++) { const v = mid + d * i - w0, p = Math.abs(v) < 60 ? [S.x, S.y] : site(...at(v)); if (p) C.push({ x: p[0], y: p[1], ...gate(p[0], p[1], d) }); }
    if (C.length > 1 && C.length >= K - 1) return C;
  }
  return null;
  // Good ground for a headquarters near a point, that a lorry reaches and that is out of the way of all the others
  function site(x, y) { for (let r = 0; r <= 170; r += 12) { const n = Math.max(1, Math.round(r / 3.6)); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, X = x + cos(a) * r, Y = y + sin(a) * r; if (len(X - S.x, Y - S.y) < LEAST * .8 || foes.some(f => len(f.x - X, f.y - Y) < apart * 1.5) || w.build.ground(D, 'hq', X, Y, 0, null, 3.4) || N.nearest(X, Y, WHL, home, 10) < 0) continue; return [X, Y]; } } return null; }
  // The way out: a road that leaves the map near by, otherwise straight over the edge
  function gate(x, y, d) {
    let b = null, bs = 1e9; const M = w.map, I = 6, near = len(x - S.x, y - S.y) < 1; if (near) return { ex: S.ex, ey: S.ey, a: atan2(S.ey - S.y, S.ex - S.x) };
    for (const [ux, uy, a] of [[-1, 0, PI], [1, 0, 0], [0, -1, -PI / 2], [0, 1, PI / 2]]) for (let q = 14; q < size - 14; q += 2.4) { const X = ux ? ux < 0 ? I : size - I : q, Y = uy ? uy < 0 ? I : size - I : q, l = len(X - x, Y - y); if (l > d * .8 + deep) continue; const c = N.cell(X, Y); if (N.rep[WHL][c] < 0 || N.comp[WHL][c] !== home) continue; const s = l + (M.roadD[clamp((Y / 1.2) | 0, 0, M.N2 - 1) * M.N2 + clamp((X / 1.2) | 0, 0, M.N2 - 1)] < 128 ? 0 : 130); if (s < bs) { bs = s; b = { ex: ux ? ux < 0 ? -OUT : size + OUT : X, ey: uy ? uy < 0 ? -OUT : size + OUT : Y, a }; } }
    return b || { ex: S.ex, ey: S.ey, a: atan2(S.ey - S.y, S.ex - S.x) };
  }
}
// Which edge does the road leave by? As a direction, square to it
function outward(c, size) { const L = [[c.ex, PI], [size - c.ex, 0], [c.ey, -PI / 2], [size - c.ey, PI / 2]].sort((a, b) => a[0] - b[0]); return L[0][1]; }
