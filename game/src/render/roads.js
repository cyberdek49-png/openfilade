// How the roads of a map look where they meet. The generators lay every road as a line with a width and a kind, and the simulation knows for every cell the distance to the nearest road and its kind;
// from the list of lines this file works out how they run into each other and draws one picture of distances for every kind (field track, gravel, asphalt), so that the ground can show them on top of
// each other, each with its own soft edge (terrain.js). Corners are rounded the way wheels cut them, as far as nothing stands there; the smaller road runs into the larger one and gravel thins out into
// the ruts of a track; asphalt ends with a straight edge on an apron of gravel; no end sticks out on the far side of the road it meets. Only for the eye: nothing in the simulation changes.
//   const F = roadPicture(map)   four numbers per cell of 1.2 m on the whole ground, the land beyond the edge included: track, gravel, asphalt as 128 + 20 * metres from the edge of the road (below 128 = on it), 255
import { clamp, lerp, len, smooth, sin, atan2, noise, TAU } from '../sim/fmath.js';
import { STATICS } from '../sim/statics.js';

const TRACK = 1, GRAVEL = 2, ASPHALT = 3, CELL2 = 1.2, REACH = 6.4, RADIUS = [0, 5.5, 6, 6.5]; // radius of a square corner by the kind of its smaller road (m)

// One road: length along it, nearest point, half width at a place, and what is done with its two ends
class Line {
  constructor(r) {
    const P = this.P = r.pts, n = P.length, S = this.S = new Float64Array(n); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < n; i++) { const [x, y] = P[i]; if (i) S[i] = S[i - 1] + len(x - P[i - 1][0], y - P[i - 1][1]); if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    this.r = r; this.k = r.kind; this.h = r.w / 2; this.L = S[n - 1]; this.box = [x0, y0, x1, y1]; this.cut = [0, 0]; this.flat = [0, 0]; this.slim = [null, null];
  }
  by(x, y, m) { const b = this.box; return x > b[0] - m && y > b[1] - m && x < b[2] + m && y < b[3] + m; }
  near(x, y) { const P = this.P, S = this.S; let bd = 1e18, bs = 0; for (let i = 1; i < P.length; i++) { const ax = P[i - 1][0], ay = P[i - 1][1], dx = P[i][0] - ax, dy = P[i][1] - ay, l = dx * dx + dy * dy || 1, t = clamp(((x - ax) * dx + (y - ay) * dy) / l, 0, 1), ex = ax + dx * t - x, ey = ay + dy * t - y, d = ex * ex + ey * ey; if (d < bd) { bd = d; bs = S[i - 1] + (S[i] - S[i - 1]) * t; } } return { d: Math.sqrt(bd), s: bs }; }
  pos(s) { const P = this.P, S = this.S; s = clamp(s, 0, this.L); let i = 1; while (i < P.length - 1 && S[i] < s) i++; const t = (s - S[i - 1]) / (S[i] - S[i - 1] || 1); return [lerp(P[i - 1][0], P[i][0], t), lerp(P[i - 1][1], P[i][1], t)]; }
  half(s) { let h = this.h; const [a, b] = this.slim; if (a && s < a.l) h = lerp(a.h, h, smooth(0, a.l, s)); if (b && this.L - s < b.l) h = Math.min(h, lerp(b.h, this.h, smooth(0, b.l, this.L - s))); return h; }
  // the way from s outwards in direction e (+1 / -1) as points, at most m metres
  way(s, e, m) { const O = [this.pos(s)], P = this.P, S = this.S, end = clamp(s + e * m, 0, this.L); if (e > 0) { for (let i = 0; i < P.length; i++) if (S[i] > s + .3 && S[i] < end - .3) O.push(P[i]); } else for (let i = P.length - 1; i >= 0; i--) if (S[i] < s - .3 && S[i] > end + .3) O.push(P[i]); O.push(this.pos(end)); return O; }
}

// roads: [{pts, w, kind}], n: cells on a side, m: metres of land around the map, hold: Uint8Array, 1 where something stands that a corner may not run over (or null)
function roadworks(roads, n, m, hold = null) {
  const F = new Uint8Array(n * n * 4).fill(255), L = roads.filter(r => r.pts.length > 1).map(r => new Line(r)), nodes = [], far = n * CELL2 - m;
  const low = (q, c, d) => { const v = clamp(Math.round(128 + 20 * d), 0, 255); if (v < F[q * 4 + c]) F[q * 4 + c] = v; };
  const box = (x0, y0, x1, y1, fn) => { const i0 = Math.max(0, Math.floor((x0 + m) / CELL2)), i1 = Math.min(n - 1, Math.floor((x1 + m) / CELL2)), j0 = Math.max(0, Math.floor((y0 + m) / CELL2)), j1 = Math.min(n - 1, Math.floor((y1 + m) / CELL2)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * n + i, (i + .5) * CELL2 - m, (j + .5) * CELL2 - m); };
  // draws a line of points into channel c; half(s) = half width s metres from its first point, flat = straight end instead of a round one
  const strip = (P, c, half, flat0 = 0, flat1 = 0) => { let s = 0; for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], l = len(bx - ax, by - ay); if (l < 1e-6) continue; const ux = (bx - ax) / l, uy = (by - ay) / l, h0 = half(s), h1 = half(s + l), e = Math.max(h0, h1) + REACH, a0 = flat0 && i === 1, a1 = flat1 && i === P.length - 1;
    box(Math.min(ax, bx) - e, Math.min(ay, by) - e, Math.max(ax, bx) + e, Math.max(ay, by) + e, (q, x, y) => { const u = (x - ax) * ux + (y - ay) * uy, v = Math.abs((y - ay) * ux - (x - ax) * uy); let d; if (u < 0) d = a0 ? Math.max(v - h0, -u) : Math.sqrt(u * u + v * v) - h0; else if (u > l) d = a1 ? Math.max(v - h1, u - l) : Math.sqrt((u - l) * (u - l) + v * v) - h1; else d = v - h0 - (h1 - h0) * u / l; if (d < REACH) low(q, c, d); }); s += l; } };

  // 1. the places where roads meet: ends on other roads, and crossings
  const node = (x, y, a = null) => { let o = nodes.find(o => len(o.x - x, o.y - y) < 4.5); if (!o) nodes.push(o = { x, y, arms: [], who: new Set() }); if (a) o.who.add(a); return o; };
  for (const a of L) for (const p of [a.P[0], a.P[a.P.length - 1]]) if (L.some(b => b !== a && b.by(p[0], p[1], b.h + 1.5) && b.near(p[0], p[1]).d < b.h + 1.5)) node(p[0], p[1], a);
  for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) { const A = L[i], B = L[j], a = A.box, b = B.box; if (a[0] > b[2] || b[0] > a[2] || a[1] > b[3] || b[1] > a[3]) continue; for (let k = 1; k < A.P.length; k++) { const [ax, ay] = A.P[k - 1], [bx, by] = A.P[k], dx = bx - ax, dy = by - ay; if (Math.max(ax, bx) < b[0] || Math.min(ax, bx) > b[2] || Math.max(ay, by) < b[1] || Math.min(ay, by) > b[3]) continue;
    for (let e = 1; e < B.P.length; e++) { const [cx, cy] = B.P[e - 1], ex = B.P[e][0] - cx, ey = B.P[e][1] - cy, z = dx * ey - dy * ex; if (Math.abs(z) < .2 * len(dx, dy) * len(ex, ey)) continue; const t = ((cx - ax) * ey - (cy - ay) * ex) / z, u = ((cx - ax) * dy - (cy - ay) * dx) / z; if (t >= 0 && t < 1 && u >= 0 && u < 1) node(ax + dx * t, ay + dy * t); } } }
  // the arms of every place: a road that ends there has one, a road that passes has two
  for (const o of nodes) { for (const a of L) { const own = o.who.has(a); if (!own && !a.by(o.x, o.y, a.h + 1.5)) continue; const w = a.near(o.x, o.y); if (!own && w.d > a.h + 1.5) continue; const at0 = w.s < 5 && w.s <= a.L - w.s, at1 = !at0 && a.L - w.s < 5; for (const e of [1, -1]) { if (e > 0 ? at1 : at0) continue; const W = a.way(w.s, e, 42), p = a.pos(w.s + e * 8), l = len(p[0] - W[0][0], p[1] - W[0][1]); if (l < 2) continue; const ux = (p[0] - W[0][0]) / l, uy = (p[1] - W[0][1]) / l; o.arms.push({ a, k: a.k, h: a.h, s: w.s, e, W, ux, uy, g: atan2(uy, ux), end: at0 ? 1 : at1 ? 2 : 0 }); } } o.arms.sort((p, q) => p.g - q.g || p.a.P[0][0] - q.a.P[0][0]); o.top = o.arms.reduce((k, p) => Math.max(k, p.k), 0); }

  // 2. ends. A road that runs into one of its own or a higher kind ends below it; the only one of the highest kind has to run out on the smaller ones
  const met = new Set(), tail = []; for (const o of nodes) for (const p of o.arms) { if (!p.end) continue; const a = p.a, i = p.end - 1; met.add(a.P[i ? a.P.length - 1 : 0]); const R = o.arms.filter(q => q !== p), up = R.filter(q => q.k > p.k), eq = R.filter(q => q.k === p.k), dn = R.filter(q => q.k < p.k), max = A => A.reduce((h, q) => Math.max(h, q.h), 0), on = q => q.ux * p.ux + q.uy * p.uy < -.82;
    if (up.length) a.cut[i] = Math.max(0, p.h - max(up) + .6); else if (eq.length > 1) a.cut[i] = Math.max(0, p.h - max(eq)); else if (eq.length) { if (p.h > eq[0].h + .15) a.slim[i] = { l: 9, h: eq[0].h }; }
    else if (dn.length) { const h = max(dn), g = dn.some(on), k = dn.reduce((k, q) => Math.max(k, q.k), 0); if (p.k === ASPHALT) { a.flat[i] = 1; if (!g) a.cut[i] = Math.max(0, h - .3); else if (k === GRAVEL && p.h > h + .3) a.slim[i] = { l: 8, h: h + .1 }; if (k < GRAVEL) { const w = p.h - .15, u = g && dn.find(on), f = a.cut[i] + 3; tail.push([a.way(p.s, p.e, f), () => g ? w : Math.max(1, h)]); if (g) tail.push([u.a.way(u.s, u.e, 15), s => s < 8 ? lerp(w, h - .1, smooth(0, 8, s)) : lerp(h - .1, .2, smooth(8, 15, s))]); } } else if (g) a.slim[i] = { l: 10, h }; else a.cut[i] = Math.max(0, p.h - h); } }
  // ends in the open: gravel gets thin, asphalt stops at a straight edge and goes on as gravel for some metres
  for (const a of L) for (const i of [0, 1]) { const p = a.P[i ? a.P.length - 1 : 0]; if (met.has(p) || p[0] < 9 - m || p[1] < 9 - m || p[0] > far - 9 || p[1] > far - 9) continue; if (a.k === GRAVEL) a.slim[i] = { l: 8, h: a.h * .6 }; if (a.k !== ASPHALT) continue; a.flat[i] = 1; const q = a.pos(i ? a.L - 4 : 4), l = len(p[0] - q[0], p[1] - q[1]) || 1, ux = (p[0] - q[0]) / l, uy = (p[1] - q[1]) / l; let t = 0; while (t < 10) { const x = p[0] + ux * (t + 1), y = p[1] + uy * (t + 1), k = Math.floor((y + m) / CELL2) * n + Math.floor((x + m) / CELL2); if (hold && [0, 1, -1, n, -n].some(e => hold[k + e])) break; t++; } if (t > 3) tail.push([[[p[0] - ux * 3, p[1] - uy * 3], p, [p[0] + ux * t, p[1] + uy * t]], s => s < 3 ? a.h - .15 : lerp(a.h - .15, .7, smooth(3, 3 + t, s))]); }

  // 3. the roads themselves, then gravel that wheels carried out on the tracks
  for (const a of L) if (a.L - a.cut[0] - a.cut[1] > .5) strip(a.cut[0] || a.cut[1] ? a.way(a.cut[0], 1, a.L - a.cut[0] - a.cut[1]) : a.P, a.k - 1, s => a.half(s + a.cut[0]), a.flat[0], a.flat[1]);
  for (const [P, half] of tail) strip(P, GRAVEL - 1, half);
  for (const o of nodes) if (o.top > TRACK) for (const p of o.arms) if (p.k === TRACK) { const h = o.arms.reduce((h, q) => q.k > TRACK ? Math.max(h, q.h) : h, 0), l = Math.min(h + 5.5 + 4 * noise(o.x / 7, o.y / 7, 3), p.a.L * .6); strip(p.a.way(p.s, p.e, l), GRAVEL - 1, s => lerp(p.h - .1, .2, smooth(h * .6, l, s))); }

  // 4. corners: between two neighbouring arms the smaller road is drawn out along a circle that touches both edges
  for (const o of nodes) { const A = o.arms, own = A.filter(p => p.k === o.top).length === 1; for (let i = 0; i < A.length && A.length > 1; i++) { const p = A[i], q = A[(i + 1) % A.length], g = i < A.length - 1 ? q.g - p.g : q.g + TAU - p.g; if (g < .25 || g > 2.9) continue; const k = Math.min(p.k, q.k), K = Math.max(p.k, q.k); corner(o, p, q, g, k, RADIUS[k]); if (k === TRACK && K > TRACK) corner(o, p, q, g, GRAVEL, own ? 5.2 : 3.4); } }
  function corner(o, p, q, g, k, R0) {
    const sf = sin(g / 2), R = R0 * clamp(sf / .707, .45, 1.4), sg = sin(g), cg = sin(g + TAU / 4), tl = R * sin(g / 2 + TAU / 4) / sf, reach = Math.min(40, Math.max((q.h + p.h * cg) / sg, (p.h + q.h * cg) / sg) + tl + Math.max(p.h, q.h) + 1), f1 = (1 - sf) / .293, C = [], B = [];
    const dist = (W, x, y) => { let bd = 1e18, sd = 0; for (let i = 1; i < W.length; i++) { const ax = W[i - 1][0], ay = W[i - 1][1], dx = W[i][0] - ax, dy = W[i][1] - ay, l = dx * dx + dy * dy || 1, t = clamp(((x - ax) * dx + (y - ay) * dy) / l, 0, 1), ex = ax + dx * t - x, ey = ay + dy * t - y, d = ex * ex + ey * ey; if (d < bd) { bd = d; sd = dx * (y - ay) - dy * (x - ax); } } out = sd; return Math.sqrt(bd); }; let out = 0;
    const r1 = R * f1; box(o.x - reach, o.y - reach, o.x + reach, o.y + reach, (c, x, y) => { const a = dist(p.W, x, y) - p.h; if (a >= r1 || out < 0) return; const b = dist(q.W, x, y) - q.h; if (b >= r1 || out > 0) return; C.push(c, a, b); if (hold && hold[c] && Math.min(a, b) > .15) B.push(a, b); });
    const round = (a, b, r) => a >= r || b >= r ? Math.min(a, b) : Math.max(r, Math.min(a, b)) - len(r - a, r - b); let r = 0; for (const t of [1, .75, .55, .4, .25]) { let ok = true; for (let i = 0; i < B.length && ok; i += 2) if (round(B[i], B[i + 1], r1 * t) < .45) ok = false; if (ok) { r = r1 * t; break; } } if (!r) return;
    for (let i = 0; i < C.length; i += 3) if (C[i + 1] < r && C[i + 2] < r) low(C[i], k - 1, round(C[i + 1], C[i + 2], r));
  }
  return F;
}
// Cells where something stands: small things, houses, old trenches, water
function standing(map, n, m) {
  const H = new Uint8Array(n * n), set = (x, y) => { const i = Math.floor((x + m) / CELL2), j = Math.floor((y + m) / CELL2); if (i >= 0 && j >= 0 && i < n && j < n) H[j * n + i] = 1; };
  for (const st of [map.statics, map.margin?.statics]) for (let i = 0; i < (st?.n || 0); i++) { const T = STATICS[st.k[i]], x = st.x[i], y = st.y[i]; set(x, y); if (T.box && T.box[0] > 1.6) { const c = sin(st.a[i] + TAU / 4), s = sin(st.a[i]), h = T.box[0] / 2 - .2; for (let t = -h; t <= h; t += .9) set(x + c * t, y + s * t); } }
  for (const b of map.buildings) { const c = sin(b.dir + TAU / 4), s = sin(b.dir), hx = (b.hx ?? b.plan.cw * 1.8) + .4, hy = (b.hy ?? b.plan.cd * 1.8) + .4; for (let u = -hx; u <= hx + .5; u += 1) for (let v = -hy; v <= hy + .5; v += 1) { const a = Math.min(u, hx), e = Math.min(v, hy); set(b.x + c * a - s * e, b.y + s * a + c * e); } }
  for (const t of map.trenches || []) for (let k = 1; k < t.pts.length; k++) { const [ax, ay] = t.pts[k - 1], [bx, by] = t.pts[k], l = Math.max(1, Math.ceil(len(bx - ax, by - ay))); for (let e = 0; e <= l; e++) set(lerp(ax, bx, e / l), lerp(ay, by, e / l)); }
  const W = map.margin?.water || map.water; if (W) for (let q = 0; q < n * n; q++) if (W[q]) H[q] = 1; return H;
}
export function roadPicture(map) {
  const M = map.margin, n = M ? M.N2 : map.N2, m = M ? M.m : 0, D = M ? M.roadD : map.roadD, K = M ? M.roadK : map.roadK, all = M?.roads?.length, roads = all ? M.roads : map.roads || [], F = roads.length ? roadworks(roads, n, m, standing(map, n, m)) : new Uint8Array(n * n * 4).fill(255);
  if (!all) { const b = Math.round(m / CELL2), e = roads.length ? n - b : b; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { if (i >= b && j >= b && i < e && j < e) continue; const q = j * n + i, k = K[q]; F[q * 4] = F[q * 4 + 1] = F[q * 4 + 2] = 255; if (k) F[q * 4 + k - 1] = D[q]; } } // maps without lines, or without lines beyond the edge: as the cells have it
  return F;
}
