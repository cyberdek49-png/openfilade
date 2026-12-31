// Plan of a large battlefield: how many flags a size carries, flags in lanes so that the front is one line and not a knot, building plots for up to 20 players a side in two rows along their edge, and the measure of what is fair.
// Everything is laid out so that turning the map by one side (180, 120 or 90 degrees) gives the same plan again; small shifts come afterwards.
import { clamp, len, sin, cos, atan2, PI, TAU, noise } from './mapgen_kit.js';

export const BIG = 1400, ROW = [110, 240], LANE = 174; // from this size on (m) the plan below is used; metres from the edge to the two rows of plots and to the road between them
// plots a side: up to 20 against 20, three or four sides with 10 each
export const seatsOf = (size, sides) => size < BIG ? 1 : sides === 2 ? (size < 2000 ? 10 : 20) : size < 2000 ? 5 : 10;
// flags that suit a size, a number of sides and of players on a side
export const flagsFor = (size, sides = 2, men = 1) => { const s = size < BIG ? 3 : size < 2000 ? 5 : size < 2600 ? (men > 4 || sides > 2 ? 9 : 7) : men > 10 ? 15 : men > 5 ? 13 : men > 2 ? 11 : 9; return sides === 2 || size < BIG ? s : fit(s, sides); };
const fit = (n, k) => { while (n > 1 && n % k > 1) n--; return n; };
// flags per column, seen from one side to the other; the middle column is the front line, the outer ones belong to a side
const COLS = { 1: [[1]], 2: [[2]], 3: [[3]], 4: [[1, 2, 1]], 5: [[1, 3, 1], [2, 1, 2]], 6: [[2, 2, 2]], 7: [[2, 3, 2]], 8: [[3, 2, 3]], 9: [[3, 3, 3], [2, 5, 2], [3, 3, 3]], 10: [[3, 4, 3]], 11: [[3, 5, 3], [4, 3, 4]], 12: [[4, 4, 4]], 13: [[4, 5, 4]], 14: [[5, 4, 5]], 15: [[5, 5, 5]] };
// three and four sides: rings of flags. [angle in shares of half a sector: 0 = straight before a side, 1 = between two sides; distance from the middle as a share of the size]
const RING = { 3: [[], [[1, .25]], [[0, .2], [1, .27]], [[-.44, .27], [.44, .27], [1, .27]], [[0, .17], [-.5, .3], [.5, .3], [1, .24]], [[0, .17], [-.42, .31], [.42, .31], [1, .16], [1, .33]]], 4: [[], [[1, .3]], [[0, .27], [1, .3]], [[-.4, .32], [.4, .32], [1, .31]], [[0, .2], [-.46, .34], [.46, .34], [1, .3]]] };
// share of the size between the edge and the first column of flags
const DEEP = S => S < 2000 ? .345 : S < 2600 ? .305 : .268;

// The frame of a battle: directions of the sides, the point round which everything turns
export function frameOf(L, A) { const S = L.size, k = A.length, m = S / 2, t = k === 3 ? .077 * S * .9 : 0; return { k, A, S, sd: L.sd, x: m - A[0][0] * t, y: m - A[0][1] * t, ax: atan2(A[k === 2 ? 1 : 0][1], A[k === 2 ? 1 : 0][0]), diag: Math.abs(Math.abs(A[0][0]) - Math.abs(A[0][1])) < .1 }; }
export const turn = (f, p, e) => { const a = e * TAU / f.k, x = p[0] - f.x, y = p[1] - f.y, c = cos(a), s = sin(a); return [f.x + x * c - y * s, f.y + x * s + y * c]; };
// Point on the square that lies e metres inside the edge; t = share of its circumference from the corner (0, 0) with the clock
export const onRim = (S, e, t) => { const s = ((t % 1) + 1) % 1 * 4, i = Math.floor(s) & 3, d = S - 2 * e, u = (s - Math.floor(s)) * d; return i === 0 ? [e + u, e] : i === 1 ? [S - e, e + u] : i === 2 ? [S - e - u, S - e] : [e, S - e - u]; };
const rimAt = (S, x, y) => { const d = [y, S - x, S - y, x], i = d.indexOf(Math.min(...d)); return (i + clamp([x, y, S - x, S - y][i] / S, 0, 1)) / 4; };
// where the ray from the middle toward a side meets the edge, and how far its plots reach along the edge, as shares of the circumference
export function rims(f) { const S = f.S, span = f.k === 2 ? (f.diag ? .12 : .1155) : f.k === 3 ? .087 : f.diag ? .083 : S < 2000 ? .046 : .056; return f.A.map(([x, y]) => { const X = Math.abs(x) < 1e-6 ? 1e9 : ((x > 0 ? S : 0) - f.x) / x, Y = Math.abs(y) < 1e-6 ? 1e9 : ((y > 0 ? S : 0) - f.y) / y, t = Math.min(X, Y); return { at: rimAt(S, f.x + x * t, f.y + y * t), span }; }); }

// Flags of the plan: groups of places that turn into each other. front = 1: every member is equally far from the sides next to it (front line), else member e lies before side e
export function lanes(L, f, n) {
  const R = L.R, S = f.S, G = [], c = [f.x, f.y], push = (p, front, m) => { const jx = R.range(-.022, .022) * S * m, jy = R.range(-.026, .026) * S * m, g = { front, pts: [] }; for (let e = 0; e < f.k; e++) { const q = turn(f, [p[0] + jx, p[1] + jy], e); g.pts.push([q[0] + R.range(-.007, .007) * S, q[1] + R.range(-.007, .007) * S]); } G.push(g); };
  if (f.k === 2) {
    const C = R.pick(COLS[clamp(n, 1, 15)]), [m, mid] = C.length > 1 ? C : [0, C[0]], ca = cos(f.ax), sa = sin(f.ax), at = (u, v) => [c[0] + ca * u - sa * v, c[1] + sa * u + ca * v], U = (.5 - DEEP(S)) * S * (f.diag ? 1.12 : 1), W = S < 2000 ? .33 : .365, wide = u => f.diag ? Math.min(W * 1.22 * S, .54 * S - Math.abs(u)) : W * S, gap = mid > 1 ? 2 * wide(0) / (mid - 1) : wide(0);
    for (let j = 0; j < mid; j++) { const v = (j - (mid - 1) / 2) * Math.min(gap, .4 * S); if (v < -1) continue; if (v < 1) G.push({ front: 1, pts: [[...c]], mid: 1 }); else push(at(0, v), 1, .8); }
    for (let j = 0; j < m; j++) { const w = wide(U), g = m > 1 ? Math.min(2 * w / (m - 1), gap * (m < mid ? 1.12 : 1.4), .46 * S) : 0; push(at(-U, (j - (m - 1) / 2) * g), 0, 1); }
    return G;
  }
  n = clamp(n, 1, 15); const a = atan2(f.A[0][1], f.A[0][0]), rest = n % f.k, b = a + PI / f.k; if (rest & 1) G.push({ front: 1, pts: [c.slice()], mid: 1 }); if (rest > 1) G.push({ front: 1, two: 1, pts: [-1, 1].map(e => [c[0] + cos(b) * e * S * (rest > 2 ? .135 : .085), c[1] + sin(b) * e * S * (rest > 2 ? .135 : .085)]) }); /* what is left over stands in the middle */ for (const [b, r] of RING[f.k][Math.floor(n / f.k)]) { const g = a + b * PI / f.k, d = r * S * (f.k === 4 && !f.diag ? .92 : 1); push([c[0] + cos(g) * d, c[1] + sin(g) * d], b === 1 ? 1 : 0, .8); } return G;
}

// The rows of a side and the road between them do not run along a ruler: metres that they lie farther from the edge at place t (-1..1 along the row), the same for every side
const swell = (f, t) => { const u = t * (f.span ??= rims(f)[0].span) * 4 * f.S / 420; return clamp((noise(u + 7.3, 4.7, f.sd || 0) - .28) * 118, 0, 62); };
// Building plots of every side: n places along its edge, by turns in the rear and in the front row, with room left where a river or a railway comes through. cuts: lines [[x, y], [x, y], half width]
export function plots(f, n, cuts = []) {
  const S = f.S; return rims(f).map(({ at, span }) => {
    const long = span * 4 * S, no = []; for (const [a, b, w] of cuts) for (let t = -1.8; t <= 1.8; t += .01) for (const e of ROW) { const p = onRim(S, e, at + t * span), l = len(b[0] - a[0], b[1] - a[1]) || 1, d = Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / l; if (d < w + 46) no.push(t); }
    let free = []; for (let far = 1; far < (f.k > 3 && !f.diag && S < 2000 ? 1.25 : 1.7); far += .1) { free = []; for (let t = -far; t <= far; t += .005) if (!no.some(q => Math.abs(q - t) < 24 / long)) free.push(t); if (free.length * .005 * long > n * 66) break; } /* a river takes its share: then the rows reach farther along the edge */ const P = []; for (let i = 0; i < n; i++) { const t = free.length ? free[Math.min(free.length - 1, Math.floor((i + .5) / n * free.length))] : (i + .5) / n * 2 - 1, row = i & 1; P.push({ t, row, e: ROW[row], f: at + t * span }); } const wide = p => { p.w = swell(f, (p.f - at) / span); p.e = ROW[p.row] + p.w; }; P.forEach(wide);
    const shut = t => no.some(q => Math.abs(q - t) < 24 / long); for (let k = 0; k < 40; k++) for (let i = 0; i < n; i++) for (const j of [i - 1, i + 1, i + 2, i - 2]) { if (j < 0 || j >= n) continue; const a = onRim(S, P[i].e, P[i].f), b = onRim(S, P[j].e, P[j].f), d = len(a[0] - b[0], a[1] - b[1]); if (d >= 106) continue; const g = P[i].f + (P[i].f < P[j].f || P[i].f === P[j].f && i < j ? -1 : 1) * Math.min(6, 106 - d) * .25 / (4 * S); if (!shut((g - at) / span)) { P[i].f = g; wide(P[i]); } }
    return P.map(p => { const [x, y] = onRim(S, p.e, p.f); return { ...p, x, y }; });
  });
}
// Flags of a side that lie too close to its bases move toward the middle, the same way for every side: a walk of 200 m on 1.4 km, of 300 m and more on the larger ones
export function apart(f, G, pads, room = f.S < 2000 ? 200 : 340) { for (const g of G) if (!g.front) for (let n = 0; n < 30 && g.pts.some(p => pads.some(q => len(p[0] - q.x, p[1] - q.y) < room)); n++) g.pts = g.pts.map(([x, y]) => { const l = len(f.x - x, f.y - y) || 1; return [x + (f.x - x) / l * 14, y + (f.y - y) / l * 14]; }); return G; }
// Line of the road between the two rows of a side, a little uneven
export function rear(f, i, seed) { const S = f.S, { at, span } = rims(f)[i], n = Math.ceil(span * 8 * S / 70), P = []; for (let k = -1; k <= n + 1; k++) { const t = (k / n * 2 - 1) * 1.02; P.push(onRim(S, LANE + swell(f, t) + (noise(k * .7, i * 5 + 2.5, seed) - .5) * 22, at + t * span)); } return P; }

// The seats that n players of a side take: spread evenly over the edge, so that every part of the front has its base. s = map.starts[side]
export function seatsFor(s, n) { const Q = s.seats; if (!Q || n < 2) return [s]; const m = Q.length, out = [], used = new Set(); for (let k = 0; k < n; k++) { let i = clamp(Math.floor((k + .5) / n * m), 0, m - 1); for (let d = 1; used.has(i) && used.size < m; d++) i = ((i + (d & 1 ? d : -d)) % m + m) % m; used.add(i); out.push(Q[i]); } return out; }

// How fair a plan is. F = way lengths from every flag (Ways.from), W = Ways. Returns for every side the mean way to the next flag, the same for a single player, and the mean way to all flags, each with longest / shortest between the sides
export function balance(W, F, sides) {
  const near = [], one = [], all = []; for (const s of sides) { let a = 0, b = 0, m = 0; for (const p of s.seats) { const q = W.cell(p.x, p.y); let lo = 1e9, sum = 0, k = 0; for (const D of F) if (D[q] < 1e8) { lo = Math.min(lo, D[q]); sum += D[q]; k++; } a += Math.min(lo, 1e5); b += k ? sum / k : 1e5; m++; } near.push(a / m); all.push(b / m); const q = W.cell(s.x, s.y); one.push(Math.min(...F.map(D => D[q]))); } const r = a => Math.max(...a) / Math.max(1, Math.min(...a)); return { near, one, all, rn: r(near), ro: r(one), ra: r(all) };
}
