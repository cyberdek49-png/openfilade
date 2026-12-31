// Turns a generated battlefield (output of src/sim/mapgen.js) into the few hundred lines and shapes a paper map needs: contours, woods, fields, water, roads, houses, flags, start zones, names.
// Pure and without DOM: runs in the map worker, in node tests and, as a fallback, in the page. Everything is in metres (x east, y south), lines are flat arrays [x, y, x, y, ...] in Float32Array.
import { S } from '../sim/surf.js';
import { STATICS } from '../sim/statics.js';
import { placeNames } from './places.js';
import { fixedOf, placeOf, mapCode } from './modes-def.js';
import { generateMap } from '../sim/mapgen.js';
import { makePlan } from '../sim/bplan.js';
import { cloneLand, editLand, fairness } from '../sim/mapedit.js';

// From map options to the sheet. A map with changes by hand keeps the ground it began with, so that the editor gets every new sheet at once. check: also measure the ways from the starts to the flags
let ground = null;
// make: where the ground of a map without changes comes from (the worker keeps the last one)
export function modelOf(opt, check, make = o => generateMap(o, { makePlan })) {
  if (!opt.edits) return { model: paperModel(make(opt), opt) }; const { edits, name, ...o } = opt, key = JSON.stringify([o.v, o.seed, o.type, o.size, o.theme, o.time, o.towns, o.rivers, o.woods, o.hills, o.city, o.starts, o.flags, edits.sides]);
  if (ground?.key !== key) { ground = null; let g = null; generateMap({ ...o, sides: edits.sides || o.sides }, { makePlan, last: (L, extra) => { g = { key, L: cloneLand(L), extra }; } }); ground = g; } const L = cloneLand(ground.L), failed = editLand(L, edits), fair = check ? fairness(L) : null; return { model: paperModel(L.finish(ground.extra), opt), failed, fair };
}

// share of cells of a class inside each block of f x f fine cells
function cover(a, N, f, test) { const n = Math.floor(N / f), g = new Float32Array(n * n), k = 1 / (f * f); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let c = 0; for (let b = 0; b < f; b++) { let q = (j * f + b) * N + i * f; for (let e = 0; e < f; e++, q++) if (test(a[q], q)) c++; } g[j * n + i] = c * k; } return { g, n }; }
function blur(g, n, times = 1) { let a = g, b = new Float32Array(g.length); for (let t = 0; t < times; t++) { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * n + i, l = i ? a[q - 1] : a[q], r = i < n - 1 ? a[q + 1] : a[q]; b[q] = (l + 2 * a[q] + r) / 4; } for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = j * n + i, u = j ? b[q - n] : b[q], d = j < n - 1 ? b[q + n] : b[q]; a[q] = (u + 2 * b[q] + d) / 4; } } return a; }

// Marching squares: level lines of a grid whose samples sit at (i * cell + off). closed = treat everything outside as 0, so that every line is a closed ring (for areas).
export function trace(g, n, iso, cell, off, closed) {
  const m = closed ? n + 2 : n, o = closed ? off - cell : off, at = closed ? (i, j) => i < 1 || j < 1 || i > n || j > n ? 0 : g[(j - 1) * n + i - 1] : (i, j) => g[j * n + i], next = new Map(), P = new Map(), lim = n * cell - cell + off;
  const pt = (k, ax, ay, bx, by, a, b) => { if (!P.has(k)) { const t = Math.abs(b - a) < 1e-9 ? .5 : (iso - a) / (b - a); let x = o + (ax + (bx - ax) * t) * cell, y = o + (ay + (by - ay) * t) * cell; if (closed) { x = Math.max(0, Math.min(lim + off, x)); y = Math.max(0, Math.min(lim + off, y)); } P.set(k, [x, y]); } return k; };
  const add = (a, b) => { const l = next.get(a); if (l) l.push(b); else next.set(a, [b]); };
  const cut = (i, j, s) => {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), q = (j * m + i) * 2;
    const T = () => pt(q, i, j, i + 1, j, a, b), R = () => pt(q + 3, i + 1, j, i + 1, j + 1, b, c), B = () => pt(q + m * 2, i, j + 1, i + 1, j + 1, d, c), L = () => pt(q + 1, i, j, i, j + 1, a, d);
    switch (s) { case 1: add(L(), T()); break; case 2: add(T(), R()); break; case 3: add(L(), R()); break; case 4: add(R(), B()); break; case 5: add(L(), T()); add(R(), B()); break; case 6: add(T(), B()); break; case 7: add(L(), B()); break; case 8: add(B(), L()); break; case 9: add(B(), T()); break; case 10: add(T(), R()); add(B(), L()); break; case 11: add(B(), R()); break; case 12: add(R(), L()); break; case 13: add(R(), T()); break; case 14: add(T(), L()); break; }
  };
  // most cells lie wholly inside or outside: s = which of their four corners are above, two of them taken over from the neighbour on the left
  const e = closed ? 1 : 0, Z = 0 > iso ? 6 : 0; for (let j = 0; j < m - 1; j++) { const u = (j - e) * n, v = j - e + 1 < n ? u + n : -1; let l = closed ? Z && 9 : (g[u] > iso ? 1 : 0) | (g[v] > iso ? 8 : 0); for (let i = 0, x = 1 - e; i < m - 1; i++, x++) { const t = x < n ? (u < 0 ? Z & 2 : g[u + x] > iso ? 2 : 0) | (v < 0 ? Z & 4 : g[v + x] > iso ? 4 : 0) : Z, s = l | t; l = t >> 1 & 1 | (t & 4) << 1; if (s && s !== 15) cut(i, j, s); } }
  const into = new Map(); for (const [a, l] of next) for (const b of l) into.set(b, (into.get(b) || 0) + 1); const lines = [], run = k => { const l = []; let c = k; for (;;) { l.push(P.get(c)); const q = next.get(c); if (!q || !q.length) break; const nx = q.pop(); if (!q.length) next.delete(c); c = nx; if (c === k) { l.push(P.get(k)); break; } } return l; };
  for (const k of [...next.keys()]) if (!into.get(k) && next.has(k)) lines.push(run(k)); for (const k of [...next.keys()]) while (next.has(k)) lines.push(run(k)); return lines.filter(l => l.length > 2);
}
// Douglas-Peucker: drops points that do not change the shape by more than tol metres
export function thin(p, tol) { const n = p.length; if (n < 4) return p; const keep = new Uint8Array(n), st = [[0, n - 1]]; keep[0] = keep[n - 1] = 1; if (p[0] === p[n - 1] || Math.hypot(p[0][0] - p[n - 1][0], p[0][1] - p[n - 1][1]) < 1e-6) { let d = 0, k = n >> 1; for (let i = 1; i < n - 1; i++) { const q = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (q > d) { d = q; k = i; } } keep[k] = 1; st.length = 0; st.push([0, k], [k, n - 1]); } while (st.length) { const [a, b] = st.pop(), [x0, y0] = p[a], dx = p[b][0] - x0, dy = p[b][1] - y0, L = Math.hypot(dx, dy) || 1e-9; let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const d = L < 1e-6 ? Math.hypot(p[i][0] - x0, p[i][1] - y0) : Math.abs((p[i][0] - x0) * dy - (p[i][1] - y0) * dx) / L; if (d > m) { m = d; k = i; } } if (m > tol) { keep[k] = 1; st.push([a, k], [k, b]); } } return p.filter((_, i) => keep[i]); }
const flat = l => { const o = new Float32Array(l.length * 2); l.forEach((p, i) => { o[i * 2] = p[0]; o[i * 2 + 1] = p[1]; }); return o; };
const area = l => { let a = 0; for (let i = 0; i < l.length; i++) { const p = l[i], q = l[(i + 1) % l.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
const rings = (g, n, cell, iso, tol, min) => trace(g, n, iso, cell, cell / 2, true).filter(l => area(l) > min).map(l => flat(thin(l, tol)));

// opt = the map options the battlefield was made from (needed for the names and the code)
export function paperModel(map, opt = map.opt) {
  const { size, N2, C, H, surf, water } = map, out = { v: 1, size, theme: map.theme, time: map.time, opt: { ...opt }, code: opt.edits ? '' : mapCode(opt), fixed: opt.edits ? '' : fixedOf(opt) };
  // heights: every third sample, softened, then level lines at a step that gives about ten of them
  { const f = 3, n = Math.floor(C / f) + 1, C1 = C + 1, g = new Float32Array(n * n); let lo = 1e9, hi = -1e9; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) g[j * n + i] = H[Math.min(C, j * f) * C1 + Math.min(C, i * f)]; blur(g, n, 3); for (const h of g) { if (h < lo) lo = h; if (h > hi) hi = h; } const span = hi - lo, step = [.5, 1, 2, 2.5, 5, 10].find(s => span / s <= 13) || 10; out.relief = { lo, hi, step }; out.contours = []; for (let k = Math.ceil((lo + step * .3) / step); k * step < hi - step * .1; k++) for (const l of trace(g, n, k * step, f * 2.4, 0, false)) if (l.length > 6) out.contours.push({ h: k * step, major: k % 5 === 0, p: flat(thin(l, .7)) });
    // relief shading: light from the north west, 0..255 with 128 = flat ground
    const sh = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = g[j * n + Math.max(0, i - 1)], b = g[j * n + Math.min(n - 1, i + 1)], c = g[Math.max(0, j - 1) * n + i], d = g[Math.min(n - 1, j + 1) * n + i]; sh[j * n + i] = Math.max(0, Math.min(255, 128 + (b - a + d - c) * 26)); } out.shade = { n, a: sh }; }
  const FF = 4, cell = 1.2 * FF;
  { const { g, n } = cover(surf, N2, FF, s => s === S.FOREST); blur(g, n, 1); out.woods = rings(g, n, cell, .42, .9, 130); out.woodGrid = { g, n, cell }; }
  { const { g, n } = cover(water, N2, 2, s => s > 0); blur(g, n, 1); out.water = rings(g, n, 2.4, .5, .5, 30); }
  { const { g, n } = cover(surf, N2, FF, s => s === S.CONCRETE || s === S.ASPHALT || s === S.YARD || s === S.LAWN); blur(g, n, 3); out.urban = rings(g, n, cell, .4, 2, 500); }
  // fields: areas of one crop and one direction of ploughing
  out.fields = []; { const D = map.fang || map.fdir, part = map.fang ? 256 : 8, f = 2, n = Math.floor(C / f), id = new Int16Array(n * n).fill(-1), K = [S.FURROW, S.CROP, S.WHEAT]; const kind = new Int16Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const s = surf[(j * f * 2 + 2) * N2 + i * f * 2 + 2], q = K.indexOf(s); kind[j * n + i] = q < 0 ? -1 : q * 256 + D[(j * f + 1) * C + i * f + 1]; }
    let c = 0; for (let q0 = 0; q0 < n * n; q0++) { if (id[q0] >= 0 || kind[q0] < 0) continue; const st = [q0], cells = [], v = kind[q0]; id[q0] = c; while (st.length) { const q = st.pop(), x = q % n, y = (q / n) | 0; cells.push(q); if (x && id[q - 1] < 0 && kind[q - 1] === v) { id[q - 1] = c; st.push(q - 1); } if (x < n - 1 && id[q + 1] < 0 && kind[q + 1] === v) { id[q + 1] = c; st.push(q + 1); } if (y && id[q - n] < 0 && kind[q - n] === v) { id[q - n] = c; st.push(q - n); } if (y < n - 1 && id[q + n] < 0 && kind[q + n] === v) { id[q + n] = c; st.push(q + n); } } c++; if (cells.length < 30) continue; const m = new Float32Array(n * n); for (const q of cells) m[q] = 1; let x0 = n, x1 = 0, y0 = n, y1 = 0; for (const q of cells) { const x = q % n, y = (q / n) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } const w = Math.max(x1 - x0, y1 - y0) + 1, g = new Float32Array(w * w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (x0 + x < n && y0 + y < n) g[y * w + x] = m[(y0 + y) * n + x0 + x]; const L = trace(g, w, .5, f * 2.4, f * 1.2, true).filter(l => area(l) > 120).map(l => flat(thin(l.map(p => [p[0] + x0 * f * 2.4, p[1] + y0 * f * 2.4]), 2.2))); if (L.length) out.fields.push({ k: v >> 8, dir: (v & 255) / part * Math.PI, p: L }); } }
  out.roads = map.roads.map(r => ({ w: r.w, k: r.kind, p: flat(thin(r.pts, .35)) })); out.rivers = map.rivers.map(r => ({ w: r.w, p: flat(thin(r.pts, .6)) })); out.rails = (map.rails || []).map(r => flat(thin(r.pts, .35))); out.fords = map.rivers.map(r => r.ford).filter(Array.isArray).map(f => [f[0], f[1]]);
  out.bridges = map.bridges.map(b => [b.x, b.y, b.dir, b.len, b.w]); out.houses = map.buildings.map(b => [b.x, b.y, b.dir, b.hx, b.hy, /hall|factory|barn|church|panel|tower|depot|warehouse|office|school/.test(b.type) ? 1 : 0]);
  // rock nobody can climb, halls inside it, trenches that are there from the beginning
  { const B = map.block; if (B) { const { g, n } = cover(B, N2, FF, b => (b & 1) > 0); blur(g, n, 1); out.rock = rings(g, n, cell, .45, .8, 60); } else out.rock = []; out.halls = (map.halls || []).flatMap(h => (h.rooms || []).map(r => [r.x, r.y, r.dir, r.hx, r.hy])); out.trenches = (map.trenches || []).map(t => flat(t.pts)); }
  // trees: one symbol per 9 m in the woods, every single tree outside; hedges and walls as short strokes
  { const st = map.statics, tr = [], hg = [], wl = [], seen = new Set(), W = out.woodGrid, inW = (x, y) => { const i = Math.min(W.n - 1, (x / W.cell) | 0), j = Math.min(W.n - 1, (y / W.cell) | 0); return W.g[j * W.n + i] > .42; }; for (let i = 0; i < st.n; i++) { const T = STATICS[st.k[i]], x = st.x[i], y = st.y[i]; if (T.cls === 'tree') { const w = inW(x, y), c = w ? 9.5 : 6, k = ((y / c) | 0) * 4096 + ((x / c) | 0) + (w ? 0 : 1 << 25); if (seen.has(k)) continue; seen.add(k); tr.push(x, y, w ? 1 : 0); } else if (T.id === 'hedge' || T.id === 'bush' || T.id === 'reeds') { const k = ((y / 5) | 0) * 4096 + ((x / 5) | 0) + (1 << 26); if (seen.has(k) || inW(x, y)) continue; seen.add(k); hg.push(x, y); } else if (T.line) wl.push(x, y, st.a[i]); } out.walls = new Float32Array(wl); out.trees = new Float32Array(tr); out.hedges = new Float32Array(hg); delete out.woodGrid; }
  out.flags = map.flags.map(f => ({ n: f.name, x: f.x, y: f.y, r: f.r })); out.starts = map.starts.map(s => ({ x: s.x, y: s.y, ex: s.ex, ey: s.ey, ...(s.seats && { seats: s.seats.map(q => [q.x, q.y]) }) }));
  // names: biggest settlements first; a flag inside a settlement takes its name
  const T = map.towns.slice().sort((a, b) => b.r - a.r), N = placeNames(opt, T.length + map.flags.length + 1); out.place = placeOf(opt); out.towns = T.map((t, i) => ({ x: t.x, y: t.y, r: t.r, k: t.kind, n: t.name || N[i + 1] })); let extra = T.length + 1; for (const [i, f] of out.flags.entries()) { if (map.flags[i].title) { f.name = map.flags[i].title; continue; } const near = out.towns.map(t => [Math.hypot(t.x - f.x, t.y - f.y) - t.r, t]).filter(q => q[0] < 30).sort((a, b) => a[0] - b[0])[0]; f.name = near ? near[1].n : N[extra++]; }
  return out;
}
// The buffers a worker can hand over instead of copying
export function buffersOf(m) { const s = new Set(), add = a => a?.buffer && s.add(a.buffer); add(m.shade.a); add(m.trees); add(m.hedges); add(m.walls); m.trenches.forEach(add); m.rails.forEach(add); for (const k of ['contours', 'roads', 'rivers']) m[k].forEach(o => add(o.p)); for (const k of ['woods', 'water', 'urban', 'rock']) m[k].forEach(add); m.fields.forEach(f => f.p.forEach(add)); return [...s]; }
