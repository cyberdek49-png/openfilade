// How a squad walks together. Every march gets one common line, the way of the man in its middle. Every man has his place behind the head of the squad and beside this line, and his lane runs beside the line wherever there is room: in front of a gap the lanes close up, behind it they open again.
//   FORM      sq.form  what the player has picked: 'column' | 'staggered' | 'wedge' | 'line'; missing or 'auto' = the squad looks at the ground ahead and picks for itself: a column on roads, in trenches, woods and lanes and over bridges, a wedge over open ground, a line when the enemy is near and on arrival
//   COMMAND   form {ids, v}
//   IN USE    sq.formed  the one they walk in right now, 0 when they stand
//   THE WAY   sq.way = { p: [x, y, ...], d: [metres from the start], k: [number of the form at each point], r, l: [metres of room to the right and left], L: length, n: men at the start, hot, t }
//   A MAN     s.fi  number of his place: 0 goes first, odd ones to the right, even ones to the left      s.wj  the point of the way he has reached      s.eye  how far he looks to the side while he walks (rad, added to his direction; the last man looks back now and then)
import { NEAR } from './near.js';
import { INF } from './nav.js';
import { F_INF, F_DEEP, F_WATER, F_WIRE, F_WHL, F_DECK, F_BLD } from './grid.js';
import { STATICS } from './statics.js';
import { clamp, sin, atan2, sqrt, len } from './gmath.js';
export const FORMS = ['auto', 'column', 'staggered', 'wedge', 'line'];
const COL = 1, STG = 2, WDG = 3, LIN = 4, STEP = 3.6, SHY = .45, FRONT = 130; // the forms by number; metres between two points of the way; metres they keep from a wall; metres at which a known enemy makes them form a line

// Place i of a form: metres behind the first man, metres to the side. g widens (SPREAD OUT) or closes up (prisoners)
export const place = (k, i, g = 1) => { const r = (i + 1) >> 1, z = i & 1 ? 1 : -1; return k === COL ? [i * 4.2 * g, i ? .4 * z * g : 0] : k === STG ? [i * 3 * g, 2.3 * z * g] : k === WDG ? [r * 3.3 * g, r * 3.3 * z * g] : [(r & 1) * 1.2 * g, r * 4.4 * z * g]; };
// Metres from the middle to the outer man
export const half = (k, n, g = 1) => { let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(place(k, i, g)[1])); return m; };
// Metres a squad of n men takes up beside others, on the way or where it stops
export const wide = (q, n, way) => { const k = pickOf(q), g = q.gap > 1 ? 1.6 : 1; return Math.max(9, k || way ? 2 * half(k || WDG, n, g) + 5 : (n - 1) * 3.2 * g + 4); };
export const pickOf = sq => Math.max(0, FORMS.indexOf(sq?.form ?? 'auto'));

// n men, n places, cost(man, place): everybody to the nearest free place, then two men swap as long as that makes both ways together shorter. Returns the place of each man
export function match(n, cost) {
  const C = new Float64Array(n * n), to = new Array(n).fill(-1), used = new Uint8Array(n); for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) C[i * n + k] = cost(i, k);
  for (let m = 0; m < n; m++) { let a = -1, b = -1, bd = Infinity; for (let i = 0; i < n; i++) if (to[i] < 0) for (let k = 0; k < n; k++) if (!used[k] && C[i * n + k] < bd) { bd = C[i * n + k]; a = i; b = k; } to[a] = b; used[b] = 1; }
  for (let go = true, r = 0; go && r < 6; r++) { go = false; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (C[i * n + to[j]] + C[j * n + to[i]] < C[i * n + to[i]] + C[j * n + to[j]] - 1e-6) { const q = to[i]; to[i] = to[j]; to[j] = q; go = true; } } return to;
}

// --- the way of the squad ------------------------------------------------------------------------------------------------
// Points every few metres along a path, all its corners are kept: between them every step has been checked
function points(nav, x, y, path) { const p = [x, y], d = [0], o = [0]; let L = 0; for (let i = 0; i < path.length; i += 2) { const dx = path[i] - x, dy = path[i + 1] - y, l = len(dx, dy); if (l < .3) continue; const c = nav.clearLine(x, y, path[i], path[i + 1], INF), n = c ? Math.ceil(l / STEP - .25) || 1 : 1; for (let k = 1; k <= n; k++) { p.push(x + dx * k / n, y + dy * k / n); d.push(L + l * k / n); o.push(c ? 0 : 1); } L += l; x = path[i]; y = path[i + 1]; } return { p, d, L, o }; }
// From one point of a lane to the next, at point j of the way: straight on, or over a wall where the common way goes over it too. They cross it side by side
const climbs = (W, j) => { if (W.o) for (let k = Math.max(0, j - 4); k <= j + 4; k++) if (W.o[k]) return true; return false; }, pass = (nav, W, j, a, b, c, d) => nav.clearLine(a, b, c, d, INF) || climbs(W, j) && nav.overLine(a, b, c, d) > 0;
// Direction of the way at point j: from the one before to the one after
function along(W, j) { const p = W.p, m = p.length / 2 - 1, a = Math.max(0, j - 1), b = Math.min(m, j + 1), dx = p[b * 2] - p[a * 2], dy = p[b * 2 + 1] - p[a * 2 + 1], l = len(dx, dy) || 1; return [dx / l, dy / l]; }
// Metres of free ground from a point to one side. Water and wire end it as walls do. A way inside a trench stays inside, one above ground may cross trenches
function room(w, x, y, ux, uy, max, inT, over = false) { const g = w.grid, e = w.earth, t = g.t; let r = 0; for (let k = 1; k * .5 <= max + .5; k++) { const q = g.idx(x + ux * k * .5, y + uy * k * .5); if (over && q >= 0 && t[q] & F_INF && w.nav.hurdle(q)) continue; /* the wall they are about to climb runs at a slant */ if (q < 0 || t[q] & (F_INF | F_DEEP | F_WATER | F_WIRE | F_BLD) || inT && !(e.sdf[q] < 128 && e.dep[q] >= 42)) break; r = k * .5; } return r; }
// Does the way run along inside a trench here? Crossing one does not count
const dug = (w, W, j) => { const e = w.earth, f = i => { const q = i >= 0 && i * 2 < W.p.length ? w.grid.idx(W.p[i * 2], W.p[i * 2 + 1]) : -1; return q >= 0 && e.sdf[q] < 128 && e.dep[q] >= 42; }; return f(j) && (f(j - 1) || f(j + 1)); };
const onRoad = (m, x, y) => m.roadD[Math.floor(y / 1.2) * m.N2 + Math.floor(x / 1.2)] < 128;
// What the ground at point j asks for
function ground(w, W, j) {
  const p = W.p, g = w.grid, m = w.map, x = p[j * 2], y = p[j * 2 + 1], q = g.idx(x, y); if (q < 0) return COL; if (g.t[q] & F_DECK || dug(w, W, j) || W.r[j] + W.l[j] < 7) return COL;
  if (onRoad(m, x, y)) { const n = p.length / 2; let k = 1; for (const o of [-3, -2, -1, 1, 2, 3]) if (j + o >= 0 && j + o < n && onRoad(m, p[(j + o) * 2], p[(j + o) * 2 + 1])) k++; if (k > 4 || n < 5) return COL; } // along it, not across
  let n = 0; const N = g.N, st = m.statics; for (let b = -14; b <= 14; b += 2) for (let a = -14 + (b & 2) / 2; a <= 14; a += 3) { const o = q + b * N + a; if (o >= 0 && o < N * N && g.t[o] & F_WHL && g.obj[o] >= 0 && STATICS[st.k[g.obj[o]]].cls === 'tree') n++; } return n > 2 ? COL : WDG; // a wood
}
// Fills in the form for every point of the way from j on: what the player picked, else what the ground asks for. In a narrow place they go one behind the other whatever was picked
function choose(w, sq, W, j0 = 0) {
  const n = W.d.length, pick = sq.captive ? COL : pickOf(sq), K = W.k; for (let j = j0; j < n; j++) { const q = w.grid.idx(W.p[j * 2], W.p[j * 2 + 1]), dk = q >= 0 && w.grid.t[q] & F_DECK, tight = W.r[j] + W.l[j] < 4.2 || dk && pick !== STG || dug(w, W, j); K[j] = pick ? tight ? COL : pick : ground(w, W, j); }
  if (pick) return; for (let a = j0; a < n;) { let b = a; while (b < n && K[b] === K[a]) b++; if (b < n && a > j0 && W.d[b - 1] - W.d[a] < 16 && K[a] === WDG) for (let i = a; i < b; i++) K[i] = K[a - 1]; a = b; } /* no wedge for a few steps between two woods */ for (let j = j0; j < n; j++) if (K[j] === WDG) { if (W.tip && W.L - W.d[j] < 22) K[j] = COL; else if (W.hot || W.L > 40 && W.L - W.d[j] < 24) K[j] = LIN; } // contact, arrival, one behind the other through a door
}

// Several squads with one order keep beside each other, everybody on the side where he will stop. S = squads, at = where each will stop, from squad.js abreast(), x, y = the place they were sent to. For each: { id, a, b: metres they give way to the side at the start and at the end of the march, + = right, back: metres behind the first row }
export function group(S, at, x, y, id) {
  const n = S.length; let cx = 0, cy = 0; for (const q of S) { cx += q.x / n; cy += q.y / n; } const ux = x - cx, uy = y - cy, l = len(ux, uy); if (l < 30) return S.map(() => null); const lat = (a, b) => ((a - cx) * -uy + (b - cy) * ux) / l, out = S.map(() => ({ id, a: 0, b: 0, back: 0 })), A = S.map(q => lat(q.x, q.y)), B = at.map(q => lat(q[0], q[1]));
  for (let r = 0; r < n; r++) { const R = S.map((_, i) => i).filter(i => at[i][3] === r).sort((a, b) => B[a] + A[a] * .05 - B[b] - A[b] * .05 || S[a].id - S[b].id); if (!R.length) break; apart(R.map(i => [i, A[i]]), S, (i, v) => { out[i].a = v; }); apart(R.map(i => [i, B[i]]), S, (i, v) => { out[i].b = v; }); for (const i of R) out[i].back = r * 26; } return out;
}
// Pushes neighbours apart until each has room for its form, nobody further than he must; their order stays. L = [[squad, metres to the side]]
function apart(L, S, set) {
  const W = L.map(([i]) => wide(S[i], S[i].fit.length, 1)), C = []; let c = 0; const B = []; L.forEach((q, k) => { if (k) c += (W[k - 1] + W[k]) / 2; C.push(c); B.push([q[1] - c, 1]); while (B.length > 1 && B[B.length - 2][0] > B[B.length - 1][0]) { const [v, m] = B.pop(), o = B[B.length - 1]; o[0] = (o[0] * o[1] + v * m) / (o[1] + m); o[1] += m; } }); let k = 0; for (const [v, m] of B) for (let i = 0; i < m; i++, k++) set(L[k][0], v + C[k] - L[k][1]);
}
// Moves the way of one of several squads to its own side, as far as there is room
function aside(w, W, G) {
  const n = W.d.length, p = W.p, L = W.L, P = p.slice(), O = new Array(n).fill(0), A = G.a; G.a = 0; if (L < 45 || Math.abs(A) + Math.abs(G.b) < 1) return;
  for (let j = 0; j < n; j++) { const s = W.d[j]; O[j] = clamp((A * (1 - s / L) + G.b * s / L) * Math.min(1, s / 28, (L - s) / 36), -90, 90); }
  for (let j = 1; j < n; j++) { const a = O[j], [c, s] = along(W, j), z = a > 0 ? 1 : -1, r = Math.abs(a) < .5 ? 0 : room(w, p[j * 2], p[j * 2 + 1], -s * z, c * z, Math.abs(a) + 3, dug(w, W, j)) - 3; O[j] = z * clamp(Math.abs(a), 0, Math.max(0, r)); }
  for (let j = 1; j < n; j++) { const m = (W.d[j] - W.d[j - 1]) * .8; O[j] = clamp(O[j], O[j - 1] - m, O[j - 1] + m); } for (let j = n - 2; j >= 0; j--) { const m = (W.d[j + 1] - W.d[j]) * .8; O[j] = clamp(O[j], O[j + 1] - m, O[j + 1] + m); }
  let ok = true; for (let j = 1; j < n && ok; j++) { const [c, s] = along(W, j); P[j * 2] = p[j * 2] - s * O[j]; P[j * 2 + 1] = p[j * 2 + 1] + c * O[j]; ok = pass(w.nav, W, j, P[j * 2 - 2], P[j * 2 - 1], P[j * 2], P[j * 2 + 1]); } if (!ok) return; if (W.o.includes(1)) for (let j = 1; j < n; j++) W.o[j] = w.nav.clearLine(P[j * 2 - 2], P[j * 2 - 1], P[j * 2], P[j * 2 + 1], INF) ? 0 : 1; W.p = P; W.d[0] = 0; for (let j = 1; j < n; j++) W.d[j] = W.d[j - 1] + len(P[j * 2] - P[j * 2 - 2], P[j * 2 + 1] - P[j * 2 - 1]); W.L = W.d[n - 1];
}

// --- lanes -----------------------------------------------------------------------------------------------------------------
// How far beside the way man i walks at each point from j0 on: his place in the form there, less where a wall is near, and never a jump to the side
function lateral(w, W, i, g, j0, tip = false) {
  const n = W.d.length, O = new Array(n).fill(0), z = place(STG, i)[1] > 0 ? 1 : -1, slope = () => { for (let j = j0 + 1; j < n; j++) O[j] = Math.min(O[j], O[j - 1] + (W.d[j] - W.d[j - 1]) * .7); for (let j = n - 2; j >= j0; j--) O[j] = Math.min(O[j], O[j + 1] + (W.d[j + 1] - W.d[j]) * .9); }; for (let j = j0; j < n; j++) { const v = Math.abs(place(W.k[j], i, g)[1]); O[j] = Math.min(v, Math.max(0, (z > 0 ? W.r[j] : W.l[j]) - SHY)); } if (tip) O[n - 1] = 0; /* a door, a vehicle: all of them to the same spot */ slope();
  // Something stands between two points of his lane: it runs closer to the middle there, and narrows in good time, so that nobody jumps to the side and back
  const at = j => { const [c, s] = along(W, j), o = O[j] * z; return [W.p[j * 2] - s * o, W.p[j * 2 + 1] + c * o]; }, seen = new Int8Array(n); for (let r = 0; r < 5; r++) { let bad = false, a = null; for (let j = j0 + 1; j < n; j++) { if (seen[j] || !O[j] && !O[j - 1]) { a = null; continue; } a ||= at(j - 1); const b = at(j); if (climbs(W, j) && !w.squads_.free(b[0], b[1])) { seen[j] = 1; continue; } if (pass(w.nav, W, j, a[0], a[1], b[0], b[1])) seen[j] = 1; else { bad = true; O[j] = r < 3 && O[j] > 1 ? O[j] * .55 : 0; O[j - 1] = r < 3 && O[j - 1] > 1 ? O[j - 1] * .55 : 0; } a = b; } if (!bad) break; const P = O.slice(); slope(); for (let j = j0 + 1; j < n; j++) if (O[j] !== P[j] || O[j - 1] !== P[j - 1] || !seen[j]) seen[j] = 0; }
  for (let j = j0; j < n; j++) O[j] *= z; return O;
}
// Where he is along the way: the nearest piece of it close to where he was last. Before its start the metres count below zero
export function reach(W, s, x = s.x, y = s.y, far = 0) { const p = W.p, n = W.d.length, a = far ? 0 : Math.max(0, (s.wj || 0) - 2), b = Math.min(n - 2, far ? 17 : (s.wj || 0) + 5); let r = 0, bd = 1e9, bj = 0; for (let j = a; j <= b; j++) { const dx = p[j * 2 + 2] - p[j * 2], dy = p[j * 2 + 3] - p[j * 2 + 1], l = W.d[j + 1] - W.d[j] || 1e-3, u = clamp(((x - p[j * 2]) * dx + (y - p[j * 2 + 1]) * dy) / (l * l), j ? 0 : -30, 1), d = len(p[j * 2] + dx * u - x, p[j * 2 + 1] + dy * u - y); if (d < bd - 1e-6) { bd = d; bj = j; r = W.d[j] + u * l; } } s.wj = bj; return r; }
// His lane from a place on: the points of it, ending where he can walk straight to his own place at the goal. null = he does not get into it from there
function lane(w, W, s, x, y, i, g, from) {
  const nav = w.nav, n = W.d.length, p = W.p, G = s.goal, own = G && !G.b0, j0 = Math.max(0, from), O = lateral(w, W, i, g, j0, !own), at = j => { const [c, z] = along(W, j); return [p[j * 2] - z * O[j], p[j * 2 + 1] + c * O[j]]; }, out = []; let lx = x, ly = y, j = -1;
  if (own && len(x - G.x, y - G.y) < 20 && nav.clearLine(x, y, G.x, G.y, INF)) return [G.x, G.y]; for (const k of [2, 1, 0, 3, 4, -1]) { const q = j0 + k; if (q < 0 || q >= n) continue; const [a, b] = at(q); if (w.squads_.free(a, b) && nav.clearLine(x, y, a, b, INF)) { j = q; break; } if (nav.clearLine(x, y, p[q * 2], p[q * 2 + 1], INF)) { O[q] = 0; j = q; break; } } if (j < 0) return null;
  for (; j < n; j++) {
    let [a, b] = at(j); if (O[j] && climbs(W, j) && !w.squads_.free(a, b)) continue; if (O[j] && !pass(nav, W, j, lx, ly, a, b)) { a = p[j * 2]; b = p[j * 2 + 1]; if (out.length && !pass(nav, W, j, lx, ly, a, b)) { out.push(p[j * 2 - 2], p[j * 2 - 1]); } } else if (O[j] && j && out.length > 2) { const dx = a - lx, dy = b - ly, [c, z] = along(W, j); if (dx * c + dy * z < .4) continue; } /* inside of a bend: his lane is shorter there */
    out.push(a, b); lx = a; ly = b; if (own && W.L - W.d[j] < 26 && len(a - G.x, b - G.y) < 26 && nav.clearLine(a, b, G.x, G.y, INF)) { out.push(G.x, G.y); return thin(w, x, y, out); }
  }
  if (own) s.local = 1; else if (out.length && len(out[out.length - 2] - p[n * 2 - 2], out[out.length - 1] - p[n * 2 - 1]) > .1) out.push(p[n * 2 - 2], p[n * 2 - 1]); return thin(w, x, y, out);
}
// Leaves out the points on a straight line. In a trench all of them are kept, so that he stays below ground
function thin(w, x, y, q) {
  const n = q.length / 2, out = [], e = w.earth, inT = j => { const k = w.grid.idx(q[j * 2], q[j * 2 + 1]); return k >= 0 && e.sdf[k] < 128; }; let ax = x, ay = y; for (let j = 0; j < n - 1; j++) { const bx = q[j * 2 + 2], by = q[j * 2 + 3], mx = q[j * 2], my = q[j * 2 + 1], dx = bx - ax, dy = by - ay, l = len(dx, dy) || 1; const off = inT(j) || l > 45 ? 9 : Math.abs((mx - ax) * dy - (my - ay) * dx) / l; if (off < .04 || off < .3 && w.nav.clearLine(ax, ay, bx, by, INF)) continue; out.push(mx, my); ax = mx; ay = my; } out.push(q[n * 2 - 2], q[n * 2 - 1]); return out;
}

// --- called by squad.js ----------------------------------------------------------------------------------------------------
const door = s => s.mode === 1 && s.door ? s.door : s, spare = s => s.role === 'leader' || s.w[0].W.setup || s.w[1] || s.role === 'medic' || s.role === 'sniper' || s.role === 'engineer';
// Numbers for the men: who is on the right gets a place on the right, who is in front one in front. Leader, gunners and medic do not go first
function number(w, sq, W, L, g) {
  const n = L.length, k = W.k[Math.min(W.d.length - 1, 4)], [c, s] = along(W, Math.min(W.d.length - 1, 2)), A = L.map(m => { const q = door(m); return [(q.x - W.p[0]) * c + (q.y - W.p[1]) * s, -(q.x - W.p[0]) * s + (q.y - W.p[1]) * c]; }), B = L.map((_, i) => { const [a, b] = place(k, i, g); return [-a, b]; }), mid = (M, i) => M.reduce((a, q) => a + q[i], 0) / n, ax = mid(A, 0), ay = mid(A, 1), bx = mid(B, 0), by = mid(B, 1);
  match(n, (i, j) => { const dx = A[i][0] - ax - B[j][0] + bx, dy = A[i][1] - ay - B[j][1] + by; return dx * dx + dy * dy * 1.5 + (!j && n > 2 && spare(L[i]) ? 400 : 0) + (j === n - 1 && n > 4 && L[i].w[0].W.setup ? 120 : 0); }).forEach((j, i) => { L[i].fi = j; });
}
// The way has been found (squad.js pathDone()): lanes for everybody. true = the men have their legs
export function lay(Q, sq, m, paths) {
  const w = Q.w, L = []; m.men.forEach((s, i) => { if (!s.state && s.mode < 2 && w.nav.has(paths, i) && (s.goal || m.k)) L.push(s); }); if (!L.length || L.length < 2 && !sq.captive) return false; /* nobody gets there: oneLeg() keeps them where they are */ let cx = 0, cy = 0; for (const s of L) { const q = door(s); cx += q.x / L.length; cy += q.y / L.length; } if (len(m.x - cx, m.y - cy) < 14) return false;
  let b = null, bd = 1e9; for (const s of L) { const q = door(s), d = len(q.x - cx, q.y - cy) + (s.mode ? 15 : 0); if (d < bd) { bd = d; b = s; } } const q = door(b), W = points(w.nav, q.x, q.y, w.nav.way(paths, m.men.indexOf(b))), g = sq.captive ? .5 : sq.gap > 1 ? 1.6 : 1; if (W.L < 14) return false; const G = sq.order?.grp; if (G) aside(w, W, G);
  const n = W.d.length, max = half(LIN, L.length, g) + 1; W.k = new Array(n).fill(COL); W.r = []; W.l = []; for (let j = 0; j < n; j++) { const [c, s] = along(W, j), T = dug(w, W, j), C = climbs(W, j); W.r.push(room(w, W.p[j * 2], W.p[j * 2 + 1], -s, c, max, T, C)); W.l.push(room(w, W.p[j * 2], W.p[j * 2 + 1], s, -c, max, T, C)); }
  W.g = g; if (sq.order?.trail) halt(w, sq, W, L, g); W.tip = m.k ? 1 : 0; W.n = L.length; W.t = w.tick; W.hot = pickOf(sq) || sq.captive ? 0 : +near(w, sq, W); choose(w, sq, W); number(w, sq, W, L, g); seats(w, W, L, g); sq.way = W; sq.formed = FORMS[W.k[0]];
  m.men.forEach((s, i) => {
    if (s.state || s.mode === 2) return; s.eye = 0; if (!L.includes(s)) { s.fi = -1; Q.oneLeg(sq, s, w.nav.way(paths, i), i); return; } s.legs.length = 0; if (s.mode === 1) { const o = Q.outLeg(s); if (o) s.legs.push(o); } const o = door(s), r = reach(W, s, o.x, o.y, 1), j0 = s.wj; let R = lane(w, W, s, o.x, o.y, s.fi, g, s.wj + (r > 0 ? 1 : 0));
    const P = R ? null : w.nav.way(paths, i); if (!R) for (let k = 0; k < P.length && !R; k += 2) { const x = P[k], y = P[k + 1]; reach(W, s, x, y); if (k + 2 < P.length && k < 40) { let a = null, bj = -1; for (let j = s.wj; j < Math.min(n, s.wj + 30); j += 3) { const d = len(W.p[j * 2] - x, W.p[j * 2 + 1] - y); if (d < 24 && (bj < 0 || d < a)) { a = d; bj = j; } } if (bj < 0) continue; s.wj = bj; } R = lane(w, W, s, x, y, s.fi, g, s.wj + 1); if (R) R = P.slice(0, k + 2).concat(R); } /* round the corner first, then into his lane */ s.wj = j0;
    s.legs.push({ k: 'walk', p: R || P.slice() }); if (!R && s.goal && !m.k) s.local = 1; if (m.k) Q.lastLeg(s, m);
  }); return true;
}
// A column or a staggered column without an ordered front stops as it came: the first man at the goal, the others behind him along the way
function halt(w, sq, W, L, g) {
  const k = pickOf(sq), n = W.d.length; if (k !== COL && k !== STG || L.some(s => !s.goal || s.goal.step || s.goal.ref || s.goal.b0 !== undefined)) return; const S = []; for (let i = 0; i < L.length; i++) { const [a, b] = place(k, i, g), d = W.L - a; if (d < 2) return; let j = n - 2; while (j > 0 && W.d[j] > d) j--; const u = (d - W.d[j]) / (W.d[j + 1] - W.d[j] || 1), dx = W.p[j * 2 + 2] - W.p[j * 2], dy = W.p[j * 2 + 3] - W.p[j * 2 + 1], l = len(dx, dy) || 1, x = W.p[j * 2] + dx * u, y = W.p[j * 2 + 1] + dy * u; let q = [x - dy / l * b, y + dx / l * b]; if (!w.squads_.free(q[0], q[1]) || !w.nav.clearLine(x, y, q[0], q[1], INF)) q = [x, y]; S.push({ x: q[0], y: q[1], dir: atan2(dy, dx), cover: 0 }); } L.forEach((s, i) => { s.goal = S[i]; });
}
// The places at the goal go to those whose lanes end there: nobody crosses over on the last metres. Posts that belong to somebody (windows, guns) stay his, and gunners keep the firing steps they were given
function seats(w, W, L, g) {
  const n = W.d.length - 1, [c, s] = along(W, n), ex = W.p[n * 2], ey = W.p[n * 2 + 1], k = W.k[n]; for (const gun of [0, 1]) { const M = L.filter(m => m.goal && !m.goal.ref && !m.goal.kind && !m.goal.b0 && (m.w[0].W.setup || m.w[1] ? 1 : 0) === gun); if (M.length < 2) continue; const S = M.map(m => m.goal), U = S.map(q => (q.x - ex) * c + (q.y - ey) * s), V = S.map(q => -(q.x - ex) * s + (q.y - ey) * c), A = M.map(m => place(k, m.fi, g)); match(M.length, (i, j) => { const dx = A[i][0] + U[j], dy = A[i][1] - V[j]; return dx * dx * .4 + dy * dy; }).forEach((j, i) => { M[i].goal = S[j]; }); }
}
// Is somebody of theirs known close to the way ahead?
function near(w, sq, W) { if (w.tick - sq.contact < 200) return true; const T = sq.team, t = w.tick - 200, x = sq.x, y = sq.y; const I = w[NEAR]; for (let q = I.known(T, x, y, FRONT) - 1; q >= 0; q--) if (w.sol[I.out[q]].seen[T] > t) return true; for (const v of w.foes[T]?.veh || []) if (v.seen[T] > t && !v.empty && v.cls !== 'heli' && len(v.x - x, v.y - y) < FRONT) return true; return false; }
const walks = s => s.mode === 0 && s.fi >= 0 && s.legs[0]?.k === 'walk' && !s.hide && (!s.act || s.act.k === 'vault' || s.act.k === 'scale') && !s.task && !s.away;

// Every 8 ticks: who is ahead of his place walks slower, who is behind faster. false = this squad does not march in a form
export function keep(Q, sq, men) {
  const W = sq.way; if (!W) return false; const w = Q.w, t = w.tick, L = men.filter(walks), n = L.length; for (const s of men) if (!L.includes(s)) { s.load = 0; s.eye = 0; } if (!n) { if (!sq.mv && !men.some(s => s.legs.length || w.nav.pending(s))) { sq.way = null; sq.formed = 0; } return true; }
  if (n < W.n && t - W.t > 30 && !sq.captive && (W.left ?? W.L) > 45) { W.t = t; W.n = n; L.slice().sort((a, b) => a.fi - b.fi).forEach((s, i) => { if (s.fi !== i) { s.fi = i; s.re = 1; } }); } // gaps close
  const R = L.map(s => reach(W, s)), pick = pickOf(sq); if (!pick && !sq.captive && (t + sq.id * 8) % 24 < 8) { const h = +near(w, sq, W); if (h !== W.hot && (h || t - (W.ht || 0) > 200)) { W.hot = h; W.ht = t; again(Q, sq, L); } }
  let k = COL; const at = d => { let j = 0; const D = W.d, m = D.length - 1; while (j < m && D[j + 1] <= d) j++; return W.k[j]; }, mean = f => { let H = 0, m = 0, top = -1e9; for (let i = 0; i < n; i++) { const h = R[i] + place(f, L[i].fi, W.g)[0]; if (m && h < H / m - 40) continue; H += h; m++; top = Math.max(top, h); } return H / m + Math.min(3.5, (top - H / m) * .6); }; // where the first man should be. Rather those behind run a little than those in front wait
  let H = mean(pick || WDG); k = at(H); const f = at(H + 14); if (f === COL || k !== COL && f !== k && f !== WDG) k = f; /* they draw apart before the narrow place, not in it */ H = mean(k); sq.formed = FORMS[k]; let G = 1; const o = sq.order?.grp; if (o) { let s = 0, c = 0; for (const q of w.squads) if (q.way && q.order?.grp?.id === o.id && q.team === sq.team) { const r = (q === sq ? W.L - H : q.way.left ?? q.way.L) - q.order.grp.back; if (Math.abs(r - W.L + H + o.back) < 90) { s += r; c++; } } if (c > 1) G = clamp(1 + (W.L - H - o.back - s / c) / 40, sq.order.t === 'retreat' ? .9 : .7, 1.12); } W.left = W.L - H;
  const hot = t - sq.contact < 120 || sq.order?.t === 'retreat', lo = hot ? .85 : .42, hi = hot ? 1.12 : 1.32, at_ = []; for (let i = 0; i < n; i++) at_[L[i].fi] = R[i]; for (let i = 0; i < n; i++) {
    const s = L[i], a = place(k, s.fi, W.g)[0], e = H - a - R[i], end = W.L - R[i] < 13, b = s.fi - (k === WDG ? 2 : 1), gap = b >= 0 && at_[b] !== undefined && k !== LIN ? (at_[b] - R[i]) / (a - place(k, b, W.g)[0]) : 1; s.load = end ? 1 : clamp(Math.abs(e) < .4 ? 1 : 1 + e / (e < 0 ? 14 : 9), lo, s.fi ? hi : Math.min(hi, 1.15)) * G; if (gap < 1 && !hot && !end) s.load = Math.min(s.load, clamp(.42 + .58 * gap, .42, 1)); /* he waits until the man before him has his distance */ if (s.re) { s.re = 0; relane(Q, sq, s); }
    s.eye = look(s, n, k, t);
  } return true;
}
// Everybody watches his side, the first man the front; the last one looks back every few seconds
function look(s, n, k, t) { const i = s.fi, u = t + s.nm % 97; if (!i) return .3 * sin(u * .035); if (i === n - 1 && n > 2 && u % 170 < 46) return i & 1 ? 2.3 : -2.3; const z = i & 1 ? 1 : -1; return z * ((k === LIN ? .3 : k === WDG ? .55 : .85) + .3 * sin(u * .03)); }
// A new lane from where he is now, for instance because another form was picked
function relane(Q, sq, s) { const W = sq.way, r = reach(W, s), R = lane(Q.w, W, s, s.x, s.y, s.fi, W.g, s.wj + (r > 0 ? 1 : 0)); if (R) { s.legs[0] = { k: 'walk', p: R }; s.moveT = 0; } }
function again(Q, sq, L) { choose(Q.w, sq, sq.way); for (const s of L) relane(Q, sq, s); }
export function change(Q, sq) { const W = sq.way; if (!W) return; W.hot = pickOf(sq) ? 0 : +near(Q.w, sq, W); again(Q, sq, sq.fit.filter(walks)); }

