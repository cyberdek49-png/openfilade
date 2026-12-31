// Map generator: same options + seed -> same map everywhere. Produces terrain, roads, rivers, villages, a city or an industrial zone, fields with hedgerows, woods and small objects.
import { Rng, noise, fbm, clamp, lerp, len, smooth, sin, cos, atan2, PI } from './fmath.js';
import { S } from './surf.js';
import { K, STATICS } from './statics.js';
import { CELL } from './bconst.js';
import { TILE, NAV, SIZES, segDist, resample, chaikin, simplify, surround, readers } from './mapgen_kit.js';
import { farmland } from './mapgen_farm.js';
import { desertland } from './mapgen_ruins.js';
import { bigland } from './mapgen_big.js';
import { bigsand } from './mapgen_bigsand.js';
import { BIG, flagsFor, seatsOf, seatsFor } from './mapgen_lanes.js';
import { editLand } from './mapedit.js';
import { snowmen } from './mapgen_snow.js';

export { TILE, NAV, SIZES, segDist, resample, readers };   // fine tile and navigation cell (m), sizes, line tools used by other modules
export { flagsFor, seatsOf, seatsFor }; // large maps: flags by size, sides and players; plots of a side; which of them its players take (mapgen_lanes.js)
export const THEMES = ['autumn', 'summer', 'winter', 'desert'], MAP_V = 3;
export const DEFAULT_MAP = { seed: 1, size: 'medium', theme: 'autumn', time: 'day', towns: 3, rivers: 0, woods: 2, hills: 1, city: 'none', starts: 'facing', sides: 2, flags: 3 };
// Ready-made maps: chosen seeds and settings.
export const FIXED_MAPS = {
  golden_fields: { name: 'Golden Fields', seed: 4182, size: 'medium', theme: 'autumn', towns: 3, rivers: 0, woods: 2, hills: 1, city: 'none' },
  panel_city: { name: 'Panel City', seed: 977, size: 'medium', theme: 'winter', towns: 2, rivers: 0, woods: 1, hills: 0, city: 'city' },
  frozen_village: { name: 'Frozen Village', seed: 311, size: 'medium', theme: 'winter', towns: 3, rivers: 1, woods: 3, hills: 1, city: 'none' },
  dry_wells: { name: 'Dry Wells', seed: 58, size: 'medium', theme: 'desert', towns: 3, rivers: 0, woods: 1, hills: 2, city: 'none' },
  green_river: { name: 'Green River', seed: 640, size: 'large', theme: 'desert', towns: 4, rivers: 1, woods: 2, hills: 1, city: 'none' },
  steelworks: { name: 'Steelworks', seed: 2206, size: 'medium', theme: 'summer', towns: 2, rivers: 1, woods: 2, hills: 1, city: 'industrial' },
  clock_hill: { name: 'Clock Hill', seed: 22, type: 'oldtown', size: 'medium', theme: 'autumn', towns: 3, rivers: 0, woods: 2, hills: 2, city: 'none' },
  white_quarry: { name: 'White Quarry', seed: 33, type: 'oldtown', size: 'medium', theme: 'winter', towns: 3, rivers: 0, woods: 2, hills: 2, city: 'none' },
  mill_ponds: { name: 'Mill Ponds', seed: 81, type: 'village', size: 'medium', theme: 'summer', towns: 3, rivers: 1, woods: 2, hills: 1, city: 'none' },
  broken_gate: { name: 'Broken Gate', seed: 61, type: 'ruins', size: 'large', theme: 'desert', towns: 3, rivers: 1, woods: 1, hills: 3, city: 'none', storm: true },
};

// Ready-made battlefields for up to forty, out of the table of measured ones (mapgen_picks.js), with the number of flags they were measured with
export const VAST_MAPS = {
  iron_winter: { name: 'Iron Winter', seed: 132, type: 'xlarge', size: 'huge', theme: 'winter', towns: 10, rivers: 1, woods: 2, hills: 1, city: 'none', flags: 9 },
  amber_country: { name: 'Amber Country', seed: 110, type: 'xlarge', size: 'huge', theme: 'autumn', towns: 10, rivers: 1, woods: 2, hills: 2, city: 'none', flags: 9 },
  wide_harvest: { name: 'Wide Harvest', seed: 112, type: 'xlarge', size: 'huge', theme: 'summer', towns: 10, rivers: 1, woods: 2, hills: 2, city: 'none', flags: 9 },
  palm_river: { name: 'Palm River', seed: 209, type: 'xlarge', size: 'huge', theme: 'desert', towns: 10, rivers: 1, woods: 0, hills: 1, city: 'none', flags: 9 },
  thirteen_bells: { name: 'Thirteen Bells', seed: 110, type: 'xlarge', size: 'giant', theme: 'autumn', towns: 10, rivers: 1, woods: 2, hills: 2, city: 'none', flags: 13 },
  long_winter: { name: 'Long Winter', seed: 114, type: 'xlarge', size: 'giant', theme: 'winter', towns: 10, rivers: 1, woods: 2, hills: 2, city: 'none', flags: 13 },
  high_summer: { name: 'High Summer', seed: 112, type: 'xlarge', size: 'giant', theme: 'summer', towns: 10, rivers: 1, woods: 2, hills: 2, city: 'none', flags: 13 },
  kingdom_of_sand: { name: 'Kingdom of Sand', seed: 116, type: 'xlarge', size: 'giant', theme: 'desert', towns: 10, rivers: 1, woods: 1, hills: 2, city: 'none', flags: 13 },
};

// Green River stays the map it always was, also when the menus or a map code name a type with it
const isOld = o => { const { name, ...m } = FIXED_MAPS.green_river; return Object.keys(m).every(k => o[k] === m[k]); };
export const newer = o => !!(o.edits || o.type && !isOld(o)); // false: the oldest generator makes it, see below
// Without opt.type (title screen, tests, old saves) the older, plainer generator below is used; with one of the types village large xlarge farms rivers city oldtown (green themes) or any type with theme desert (ruins: mountains with halls) the newer ones
// opt.v: version of the generator. Saves, recordings and map lists keep only the options, so what a version made it has to make for ever: whatever changes a map gets a new number, and maps without one stay version 1 (checksums in tools/test/maps.test.mjs). New battles take MAP_V. 2 = asphalt on main streets and through roads. 3 = from 1440 m on (BIG) another generator: flags in lanes, plots for up to 20 players a side (starts[side].seats), sizes huge and giant (mapgen_big.js, mapgen_bigsand.js)
// opt.edits: changes by hand (mapedit.js), made for a map of edits.sides sides, always on the newer ground. last(L, extra) is called with the finished land before the playable part is cut out (map editor)
export function generateMap(opt, { makePlan, last }) {
  const hand = opt.edits || last; if (!hand && (!opt.type || isOld(opt))) return snowmen(surround(classic(opt, { makePlan }))); const o = { ...DEFAULT_MAP, ...(hand && { type: 'village' }), ...opt, ...(opt.edits && { sides: opt.edits.sides || opt.sides }) }; if (hand) Object.defineProperty(o, 'last', { value: (L, extra) => { if (o.edits) editLand(L, o.edits); last?.(L, extra); } }); const vast = (o.v ?? 1) > 2 && (SIZES[o.size] || +o.size) >= BIG, make = o.theme === 'desert' ? (vast ? bigsand : desertland) : vast ? bigland : farmland; if (!vast) { let map = null; for (let salt = 0; !map; salt++) map = make(o, makePlan, salt); return snowmen(map); } // null: no fair starts on this ground, once more with other dice
  const off = []; for (let salt = 0; salt < 4; salt++) { const m = make(o, makePlan, salt); if (typeof m === 'object') return snowmen(m); off.push(m); } return snowmen(make(o, makePlan, off.indexOf(Math.min(...off)), 1)); // a number: how far from fair. After four tries the best of them
}
function classic(opt, { makePlan }) {
  const o = { ...DEFAULT_MAP, ...opt }, R = new Rng(o.seed), size = SIZES[o.size] || +o.size, desert = o.theme === 'desert', winter = o.theme === 'winter';
  const N = Math.round(size / TILE), C = N / 4, C1 = C + 1, N2 = N / 2, sd = o.seed & 0xffff;
  const H = new Float32Array(C1 * C1), surf = new Uint8Array(N2 * N2), occ = new Uint8Array(N2 * N2), fdir = new Uint8Array(C * C), water = new Uint8Array(N2 * N2), roadD = new Uint8Array(N2 * N2).fill(255), roadK = new Uint8Array(N2 * N2);
  const roads = [], rivers = [], bridges = [], buildings = [], towns = [], st = { k: [], x: [], y: [], a: [], s: [] }, lines = [];
  const at2 = (x, y) => { const i = Math.floor(x / 1.2), j = Math.floor(y / 1.2); return i < 0 || j < 0 || i >= N2 || j >= N2 ? -1 : j * N2 + i; };
  const inMap = (x, y, m = 0) => x > m && y > m && x < size - m && y < size - m;
  const hAt = (x, y) => { const u = clamp(x / NAV, 0, C - 1e-4), v = clamp(y / NAV, 0, C - 1e-4), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = j * C1 + i; return (H[q] * (1 - a) + H[q + 1] * a) * (1 - b) + (H[q + C1] * (1 - a) + H[q + C1 + 1] * a) * b; };
  const put = (id, x, y, a = 0, s = 1) => { if (!inMap(x, y, 1)) return -1; st.k.push(K[id]); st.x.push(x); st.y.push(y); st.a.push(a); st.s.push(s); return st.k.length - 1; };
  const eachDisc = (x, y, r, fn) => { const i0 = Math.max(0, Math.floor((x - r) / 1.2)), i1 = Math.min(N2 - 1, Math.floor((x + r) / 1.2)), j0 = Math.max(0, Math.floor((y - r) / 1.2)), j1 = Math.min(N2 - 1, Math.floor((y + r) / 1.2)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i + .5) * 1.2 - x, dy = (j + .5) * 1.2 - y, d = dx * dx + dy * dy; if (d <= r * r) fn(j * N2 + i, Math.sqrt(d)); } };
  // rotated rectangle: ex along dir, ey across
  const eachRect = (x, y, dir, hx, hy, fn) => { const c = cos(dir), s = sin(dir), r = len(hx, hy); eachDisc(x, y, r, (q) => { const i = q % N2, j = (q / N2) | 0, dx = (i + .5) * 1.2 - x, dy = (j + .5) * 1.2 - y, u = dx * c + dy * s, v = -dx * s + dy * c; if (Math.abs(u) <= hx && Math.abs(v) <= hy) fn(q, u, v); }); };
  const free = (x, y, dir, hx, hy, mask = 255) => { if (!inMap(x, y, len(hx, hy) + 4)) return false; let ok = true; eachRect(x, y, dir, hx, hy, q => { if (occ[q] & mask) ok = false; }); return ok; };
  const OC = { ROAD: 1, BUILD: 2, WATER: 4, BASE: 8, LOT: 16, OBJ: 32, CITY: 64 };

  // 1. starting positions and flags ---------------------------------------------------------------------------------
  const m = Math.max(62, size * .1), starts = [], sides = clamp(o.sides, 2, 4);
  if (sides === 2) { if (o.starts === 'corners') starts.push([m, size - m], [size - m, m]); else starts.push([m * .9, size * R.range(.42, .58)], [size - m * .9, size * R.range(.42, .58)]); }
  else for (const c of [[m, size - m], [size - m, m], [m, m], [size - m, size - m]].slice(0, sides)) starts.push(c);
  const cx = size / 2, cy = size / 2, fl = [], nf = clamp(o.flags, 1, 7);
  if (sides === 2) {
    const [a, b] = starts, dx = (b[0] - a[0]) / len(b[0] - a[0], b[1] - a[1]), dy = (b[1] - a[1]) / len(b[0] - a[0], b[1] - a[1]), px = -dy, py = dx, sp = size * (nf > 3 ? .24 : .29);
    fl.push([cx, cy]); if (nf > 1) fl.unshift([cx + px * sp, cy + py * sp]); if (nf > 2) fl.push([cx - px * sp, cy - py * sp]);
    for (let i = 3; i < nf; i++) { const s = i % 2 ? 1 : -1, k = i < 5 ? 1 : 2; fl.push([cx + dx * s * size * .2 * k + px * R.range(-.1, .1) * size, cy + dy * s * size * .2 * k + py * R.range(-.1, .1) * size]); }
  } else { fl.push([cx, cy]); for (let i = 1; i < nf; i++) { const a = PI * 2 * i / (nf - 1) + PI / 4 * (sides === 3 ? .5 : 0); fl.push([cx + cos(a) * size * .24, cy + sin(a) * size * .24]); } }
  fl.forEach((f, i) => { if (len(f[0] - cx, f[1] - cy) > 20) { f[0] += R.range(-.035, .035) * size; f[1] += R.range(-.035, .035) * size; } });

  // 2. rivers -------------------------------------------------------------------------------------------------------
  const rdist = new Float32Array(C1 * C1).fill(999);
  for (let r = 0; r < Math.min(2, o.rivers); r++) {
    const across = r === 0 ? (o.starts === 'corners' ? R.chance(.5) : false) : true, pos = r === 0 ? size * (o.city !== 'none' ? R.pick([R.range(.245, .275), R.range(.725, .755)]) : R.range(.40, .60)) : size * R.pick([R.range(.18, .3), R.range(.7, .82)]), w = R.range(15, 23), P = [];
    for (let i = -1; i <= 25; i++) { const t = i / 24, wob = (fbm(t * 3.1 + 7 * r, 3.3, sd + 71, 3) - .5) * size * (o.city !== 'none' ? .10 : .30) + (noise(t * 9, r * 5, sd + 5) - .5) * 26, a = t * size, b = pos + wob * smooth(-.1, .15, t) * smooth(1.1, .85, t); P.push(across ? [a, b] : [b, a]); }
    const Q = resample(chaikin(P, 2), 6), fords = []; for (let i = 0; i < 3; i++) fords.push(R.range(.12, .88)); rivers.push({ pts: Q, w, fords });
    for (let i = 0; i < Q.length - 1; i++) { const [ax, ay] = Q[i], [bx, by] = Q[i + 1], x0 = clamp(Math.floor((Math.min(ax, bx) - 90) / NAV), 0, C), x1 = clamp(Math.ceil((Math.max(ax, bx) + 90) / NAV), 0, C), y0 = clamp(Math.floor((Math.min(ay, by) - 90) / NAV), 0, C), y1 = clamp(Math.ceil((Math.max(ay, by) + 90) / NAV), 0, C); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const d = segDist(x * NAV, y * NAV, ax, ay, bx, by) - w / 2, q = y * C1 + x; if (d < rdist[q]) rdist[q] = d; } }
  }
  const riverAt = (x, y) => rdist[clamp(Math.round(y / NAV), 0, C) * C1 + clamp(Math.round(x / NAV), 0, C)];
  // keep flags and starts on dry land
  for (const p of fl.concat(starts)) for (let k = 0; k < 40 && riverAt(p[0], p[1]) < 42; k++) { let bx = 0, by = 0, bd = riverAt(p[0], p[1]); for (let a = 0; a < 8; a++) { const x = p[0] + cos(a * PI / 4) * 8, y = p[1] + sin(a * PI / 4) * 8, d = riverAt(x, y); if (d > bd && inMap(x, y, 50)) { bd = d; bx = x; by = y; } } if (!bx) break; p[0] = bx; p[1] = by; }

  // 3. relief -------------------------------------------------------------------------------------------------------
  const amp = [0.8, 5, 10, 17][clamp(o.hills, 0, 3)], wl = size > 900 ? 250 : 210;
  for (let y = 0; y <= C; y++) for (let x = 0; x <= C; x++) {
    const X = x * NAV, Y = y * NAV, q = y * C1 + x; let h = (fbm(X / wl + 3.7, Y / wl + 9.1, sd, 4) - .44) * amp * 1.9 + (fbm(X / 34, Y / 34, sd + 9, 3) - .5) * .7;
    if (desert) h += (1 - Math.abs(noise(X / 62 + fbm(X / 90, Y / 90, sd + 3, 2) * 2.4, Y / 150, sd + 40) * 2 - 1)) * 2.4 * smooth(.38, .7, noise(X / 190, Y / 190, sd + 41));
    h = Math.max(h, -.5 + h * .12); const rd = rdist[q]; h *= smooth(4, 75, rd) * .96 + .04; H[q] = h;
  }
  const flatten = (x, y, dir, hx, hy, z, soft) => { const c = cos(dir), s = sin(dir), r = len(hx, hy) + soft, x0 = clamp(Math.floor((x - r) / NAV), 0, C), x1 = clamp(Math.ceil((x + r) / NAV), 0, C), y0 = clamp(Math.floor((y - r) / NAV), 0, C), y1 = clamp(Math.ceil((y + r) / NAV), 0, C); for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const dx = i * NAV - x, dy = j * NAV - y, u = Math.max(0, Math.abs(dx * c + dy * s) - hx), v = Math.max(0, Math.abs(-dx * s + dy * c) - hy), k = 1 - smooth(0, soft, len(u, v)); if (k > 0) H[j * C1 + i] = lerp(H[j * C1 + i], z, k); } };
  for (const s of starts) flatten(s[0], s[1], 0, 26, 26, hAt(s[0], s[1]), 34);

  // 4. ground cover before anything is built --------------------------------------------------------------------------
  const base = desert ? S.SAND : S.MEADOW;
  for (let j = 0; j < N2; j++) for (let i = 0; i < N2; i++) { const X = i * 1.2, Y = j * 1.2, n = fbm(X / 70, Y / 70, sd + 21, 3); let s = base; if (desert) { const rk = fbm(X / 48, Y / 48, sd + 33, 4); s = rk > .69 ? S.ROCK : n > .67 ? S.DIRT : n < .33 ? S.DRY : S.SAND; } else if (n > .63) s = S.DRY; surf[j * N2 + i] = s; }

  // 5. city or industrial zone ----------------------------------------------------------------------------------------
  const zones = [], B = fl[Math.min(1, fl.length - 1)] || [cx, cy];
  const addRoad = (pts, w, kind) => { const P = resample(pts, 4); roads.push({ pts: P, w, kind }); for (let i = 0; i < P.length - 1; i++) { const [ax, ay] = P[i], [bx, by] = P[i + 1], r = w / 2 + 4; eachDisc((ax + bx) / 2, (ay + by) / 2, r + 3, q => { const px = (q % N2 + .5) * 1.2, py = (((q / N2) | 0) + .5) * 1.2, d = segDist(px, py, ax, ay, bx, by), v = clamp(Math.round((d - w / 2) * 20 + 128), 0, 255); if (v < roadD[q]) { roadD[q] = v; roadK[q] = kind; } if (d < w / 2 + .6) occ[q] |= OC.ROAD; }); } };
  const TRACK = 1, GRAVEL = 2, ASPHALT = 3;
  const addBuilding = (type, x, y, dir, opts = {}) => {
    const seed = R.int(1, 1e9), plan = makePlan(type, opts, new Rng(seed)), hx = plan.cw * CELL / 2, hy = plan.cd * CELL / 2, gap = opts.gap ?? 1.8;
    if (!free(x, y, dir, hx + gap, hy + gap, opts.mask ?? 255 & ~OC.CITY & ~OC.LOT)) return null;
    let z = 0, n = 0; eachRect(x, y, dir, hx, hy, q => { z += hAt((q % N2) * 1.2, ((q / N2) | 0) * 1.2); n++; }); z = n ? z / n : hAt(x, y); if (rivers.length && riverAt(x, y) < Math.max(hx, hy) + 5) return null; flatten(x, y, dir, hx + 1.5, hy + 1.5, z, 6);
    eachRect(x, y, dir, hx + .5, hy + .5, q => { occ[q] |= OC.BUILD; }); const b = { id: buildings.length, type, x, y, dir, z0: z, plan, seed, hx, hy }; buildings.push(b); return b;
  };
  const paint = (x, y, dir, hx, hy, s, rag = 0, over = null) => eachRect(x, y, dir, hx + rag, hy + rag, (q, u, v) => { if (rag) { const e = Math.max(Math.abs(u) - hx, Math.abs(v) - hy); if (e > (noise(u * .35 + x, v * .35 + y, 5) - .5) * 2 * rag) return; } if (over && !over.includes(surf[q])) return; surf[q] = s; });
  const row = (id, ax, ay, bx, by, { gap = 0, gate = -1 } = {}) => { const L = len(bx - ax, by - ay), n = Math.round(L / 2.4); if (n < 1) return; const a = atan2(by - ay, bx - ax); for (let i = 0; i < n; i++) { if (i === gate || i === gate + 1 && gate >= 0 || R.chance(gap)) continue; const t = (i + .5) / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, q = at2(x, y); if (q < 0 || occ[q] & (OC.ROAD | OC.BUILD | OC.WATER)) continue; put(id, x, y, a, 1); } };
  const treeKinds = desert ? ['palm', 'palm', 'olive'] : winter ? ['spruce', 'spruce', 'pine', 'birch', 'dead', 'dead'] : o.theme === 'summer' ? ['oak', 'maple', 'birch', 'spruce', 'oak', 'poplar'] : ['maple', 'oak', 'oak', 'maple', 'birch', 'spruce', 'poplar'];
  const yardTree = desert ? ['palm', 'olive'] : winter ? ['dead', 'fruit', 'spruce'] : ['fruit', 'fruit', 'maple', 'birch', 'oak'];
  const tree = (x, y, list = treeKinds, clear = 1.4) => { const q = at2(x, y); if (q < 0) return; let ok = true; eachDisc(x, y, clear, k => { if (occ[k] & (OC.ROAD | OC.BUILD | OC.WATER | OC.OBJ)) ok = false; }); if (!ok) return; occ[q] |= OC.OBJ; put(R.pick(list), x, y, R.range(0, 6.28), R.range(.78, 1.22)); };
  const prop = (id, x, y, a = R.range(0, 6.28), clear = STATICS[K[id]].r + .3) => { let ok = inMap(x, y, 4); eachDisc(x, y, clear, k => { if (occ[k] & (OC.ROAD | OC.BUILD | OC.WATER | OC.OBJ)) ok = false; }); if (!ok) return false; eachDisc(x, y, clear, k => { occ[k] |= OC.OBJ; }); put(id, x, y, a); return true; };

  if (o.city === 'city') {
    const hs = size * .17, sp = R.range(66, 72), k = Math.max(2, Math.round(hs * 2 / sp)), x0 = B[0] - k * sp / 2, y0 = B[1] - k * sp / 2; zones.push({ kind: 'city', x: B[0], y: B[1], hx: k * sp / 2 + 8, hy: k * sp / 2 + 8 });
    flatten(B[0], B[1], 0, k * sp / 2 + 6, k * sp / 2 + 6, hAt(B[0], B[1]), 40); paint(B[0], B[1], 0, k * sp / 2 + 5, k * sp / 2 + 5, S.LAWN, 4);
    for (let i = 0; i <= k; i++) { const w = i === (k >> 1) ? 11 : 8; addRoad([[x0 + i * sp, y0 - 14], [x0 + i * sp, y0 + k * sp + 14]], w, ASPHALT); addRoad([[x0 - 14, y0 + i * sp], [x0 + k * sp + 14, y0 + i * sp]], w, ASPHALT); }
    for (let i = 0; i <= k; i++) for (let j = 0; j <= k; j++) { if (i < k) for (const s of [-1, 1]) paint(x0 + (i + .5) * sp, y0 + j * sp + s * 6.6, 0, sp / 2 - 5, 1.2, S.CONCRETE); if (j < k) for (const s of [-1, 1]) paint(x0 + i * sp + s * 6.6, y0 + (j + .5) * sp, 0, 1.2, sp / 2 - 5, S.CONCRETE); }
    const mid = k >> 1, order = []; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) order.push([i, j]);
    order.forEach(([i, j], n) => {
      const X = x0 + (i + .5) * sp, Y = y0 + (j + .5) * sp, inner = sp / 2 - 9, centre = i === Math.min(mid, k - 1) && j === Math.min(mid, k - 1); let pat = centre ? 'square' : R.pick(['court', 'court', 'court', 'high', 'high', 'tower', 'school', 'mixed']); const turnIt = R.chance(.5), D = turnIt ? PI / 2 : 0, U = (u, v) => turnIt ? [X - v, Y + u] : [X + u, Y + v];
      const P = (type, u, v, d, op) => { const [x, y] = U(u, v); return addBuilding(type, x, y, D + d, { ...op, gap: 1 }); };
      if (pat === 'court') { P('block5', 0, -inner + 6.5, PI, { cw: 12, cd: 3, ns: 5 }); P('block5', 0, inner - 6.5, 0, { cw: 12, cd: 3, ns: R.pick([4, 5, 5]) }); if (R.chance(.45)) P('block5', -inner + 6.5, 0, PI / 2, { cw: 6, cd: 3, ns: 5 }); const [a, b] = U(2, 0); prop('playground_swing', a, b, D); const [c, d] = U(8, 4); prop('playground_slide', c, d, D + 1); for (let q = 0; q < 4; q++) { const [e, f] = U(R.range(-16, 16), R.range(-9, 9)); prop('bench', e, f, D); } }
      else if (pat === 'high') { P('block9', 0, -inner + 7, PI, { cw: 12, cd: 3, ns: 9 }); P(R.pick(['shop', 'garage_row']), R.range(-8, 8), inner - 6, 0, {}); const [a, b] = U(0, 4); paint(a, b, D, 17, 6, S.ASPHALT); for (let q = -3; q <= 3; q++) if (R.chance(.6)) { const [e, f] = U(q * 4.4, 1.5); prop(R.pick(['car_sedan', 'car_hatch', 'car_van']), e, f, D + PI / 2 + (R.chance(.5) ? PI : 0), 1.2); } }
      else if (pat === 'tower') { P('block_tower', -11, -9, 0, { cw: 5, cd: 4, ns: 9 }); P('block_tower', 12, 10, PI, { cw: 5, cd: 4, ns: R.pick([9, 12]) }); }
      else if (pat === 'school') { P('village_school', 0, -9, PI, { ns: 2 }); const [a, b] = U(0, 12); paint(a, b, D, 15, 7, S.DIRT, 1); }
      else if (pat === 'mixed') { P('office', -9, -10, PI, {}); P('block5', 0, inner - 6.5, 0, { cw: 10, cd: 3, ns: 5 }); P('shop', 16, -12, PI, {}); }
      else { paint(X, Y, 0, 15, 15, S.CONCRETE); B[0] = X; B[1] = Y; prop('statue', X + 9, Y + 9, PI / 4); prop('fountain', X - 9, Y - 9, 0); for (const [u, v] of [[-13, 9], [13, -9], [-4, 13], [4, -13]]) prop('bench', X + u, Y + v, 0); }
      for (let q = 0; q < 16; q++) tree(X + R.range(-inner, inner), Y + R.range(-inner, inner), winter ? ['dead', 'birch', 'spruce'] : ['maple', 'birch', 'poplar', 'oak'], 2.6);
      for (let q = 0; q < 3; q++) prop(R.pick(['garbage_container', 'garage_metal', 'pallets', 'concrete_blocks']), X + R.range(-inner, inner), Y + R.range(-inner, inner), R.pick([0, PI / 2]));
      for (const s of [-1, 1]) for (let q = -2; q <= 2; q++) { if (R.chance(.45)) prop(R.pick(['car_sedan', 'car_hatch', 'car_van', 'car_sedan']), X + q * 7 + R.range(-1, 1), Y + s * (sp / 2 - 5.2), R.chance(.5) ? 0 : PI, .9); if (q % 2) prop('street_lamp', X + q * 13, Y + s * (sp / 2 - 6.4), s > 0 ? PI / 2 : -PI / 2, .3); }
    });
    towns.push({ x: B[0], y: B[1], r: k * sp / 2, kind: 'city' }); eachRect(B[0], B[1], 0, k * sp / 2 + 6, k * sp / 2 + 6, q => { occ[q] |= OC.CITY; });
  } else if (o.city === 'industrial') {
    const hx = clamp(size * .13, 84, 120), hy = hx * .78, X = B[0], Y = B[1]; zones.push({ kind: 'industrial', x: X, y: Y, hx, hy }); flatten(X, Y, 0, hx + 4, hy + 4, hAt(X, Y), 40); paint(X, Y, 0, hx, hy, S.YARD, 5); paint(X, Y, 0, hx - 8, hy - 8, S.CONCRETE, 7, [S.YARD]);
    addRoad([[X - hx - 16, Y], [X + hx + 16, Y]], 8, ASPHALT); addRoad([[X, Y - hy - 16], [X, Y + hy + 16]], 7, ASPHALT); addRoad([[X - hx + 12, Y - hy + 12], [X + hx - 12, Y - hy + 12]], 5, GRAVEL); addRoad([[X - hx + 12, Y + hy - 12], [X + hx - 12, Y + hy - 12]], 5, GRAVEL);
    addBuilding('factory_hall', X - hx * .5, Y - hy * .47, 0, {}); addBuilding('factory_hall', X + hx * .5, Y + hy * .47, PI, {}); addBuilding('warehouse', X + hx * .48, Y - hy * .47, 0, {}); addBuilding('office', X - hx * .3, Y + hy * .35, PI, {}); addBuilding('warehouse', X - hx * .72, Y + hy * .5, PI / 2, {});
    prop('water_tower', X + hx * .14, Y - hy * .3, 0); prop('silo', X - hx * .12, Y - hy * .28, 0); prop('silo', X - hx * .12, Y - hy * .28 - 6.4, 0); prop('silo', X - hx * .12 - 6, Y - hy * .28, 0);
    for (let i = 0; i < 26; i++) { const a = R.pick([0, PI / 2]); prop(R.pick(['container_blue', 'container_red', 'container_green', 'pipes_big', 'concrete_blocks', 'pallets', 'barrels', 'tyres_stack', 'truck_civil', 'garage_metal']), X + R.range(-hx + 8, hx - 8), Y + R.range(-hy + 8, hy - 8), a); }
    for (let i = -2; i <= 2; i++) prop('rail_wagon', X + i * 14, Y + hy - 5, 0, 2.2); for (const s of [-1, 1]) { row('wall_brick', X - hx, Y + s * hy, X - 7, Y + s * hy, { gap: .05 }); row('wall_brick', X + 7, Y + s * hy, X + hx, Y + s * hy, { gap: .05 }); row('wall_brick', X + s * hx, Y - hy, X + s * hx, Y - 7, { gap: .05 }); row('wall_brick', X + s * hx, Y + 7, X + s * hx, Y + hy, { gap: .05 }); }
    towns.push({ x: X, y: Y, r: hx, kind: 'industrial' }); eachRect(X, Y, 0, hx + 2, hy + 2, q => { occ[q] |= OC.CITY; });
  }
  // villages: at the free flags first, then anywhere with room
  const nT = clamp(o.towns, 0, 5), spots = fl.filter(f => !zones.some(z => len(z.x - f[0], z.y - f[1]) < 40)).map(f => f.slice()).sort((a, b) => len(b[0] - cx, b[1] - cy) - len(a[0] - cx, a[1] - cy));
  if (!zones.length) spots.reverse(); // the middle first
  for (let i = 0; i < 200 && spots.length < nT; i++) { const x = R.range(.16, .84) * size, y = R.range(.16, .84) * size; if (riverAt(x, y) > 45 && spots.concat(starts, zones.map(z => [z.x, z.y])).every(s => len(s[0] - x, s[1] - y) > size * .2)) spots.push([x, y]); }
  for (const s of spots.slice(0, nT)) towns.push({ x: s[0], y: s[1], r: R.range(62, 88), kind: 'village' });

  // 6. roads ----------------------------------------------------------------------------------------------------------
  const g = Math.round(size / 9.6), gs = size / g, isRoad = new Uint8Array(g * g), gi = v => clamp(Math.floor(v / gs), 0, g - 1);
  const markRoad = r => { for (const p of r.pts) if (inMap(p[0], p[1])) isRoad[gi(p[1]) * g + gi(p[0])] = 1; }; roads.forEach(markRoad);
  const route = (a, b) => { // cheapest way over the coarse grid
    const n = g * g, cost = new Float32Array(n).fill(1e9), from = new Int32Array(n).fill(-1), open = [], s = gi(a[1]) * g + gi(a[0]), e = gi(b[1]) * g + gi(b[0]); cost[s] = 0; const push = (q, f) => { open.push([f, q]); let i = open.length - 1; while (i) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } }, pop = () => { const t = open[0], l = open.pop(); if (open.length) { open[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[i][0] <= open[c][0]) break; [open[c], open[i]] = [open[i], open[c]]; i = c; } } return t; };
    push(s, 0); const ex = e % g, ey = (e / g) | 0; while (open.length) { const [, q] = pop(); if (q === e) break; const x = q % g, y = (q / g) | 0; for (let d = 0; d < 8; d++) { const dx = [1, 1, 0, -1, -1, -1, 0, 1][d], dy = [0, 1, 1, 1, 0, -1, -1, -1][d], X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= g || Y >= g) continue; const p = Y * g + X, L = dx && dy ? 1.414 : 1, wx = (X + .5) * gs, wy = (Y + .5) * gs, rd = riverAt(wx, wy), dh = Math.abs(hAt(wx, wy) - hAt((x + .5) * gs, (y + .5) * gs)); let c = L * (isRoad[p] ? .32 : 1) * (1 + dh * 1.1 + noise(X * .35, Y * .35, sd + 51) * 1.3) + (rd < 3 && !isRoad[p] ? 9 : rd < 16 && !isRoad[p] ? 2 : 0) + (X < 2 || Y < 2 || X > g - 3 || Y > g - 3 ? 2 : 0); const wq = at2(wx, wy); if (wq >= 0 && occ[wq] & (OC.BUILD | OC.CITY) && !isRoad[p]) c += 12; const f = cost[q] + c; if (f < cost[p]) { cost[p] = f; from[p] = q; push(p, f + len(X - ex, Y - ey) * .3); } } }
    const P = []; for (let q = e; q >= 0; q = from[q]) P.push(q); return P.reverse();
  };
  const nearestRoad = (x, y, max = 1e9) => { let bd = max, bp = null; for (const r of roads) for (const p of r.pts) { const d = len(p[0] - x, p[1] - y); if (d < bd) { bd = d; bp = p; } } return bp; };
  const connect = (a, b, w, kind) => { // new stretches only where there is no road yet
    const Q = route(a, b); let run = []; const flush = (endOnRoad) => { if (run.length > 1) { let P = run.map(q => [(q % g + .5) * gs, (((q / g) | 0) + .5) * gs]); if (run.startRoad) { const s = nearestRoad(P[0][0], P[0][1], 16); if (s) P[0] = s.slice(); } else P[0] = a.slice(); if (endOnRoad) { const s = nearestRoad(P[P.length - 1][0], P[P.length - 1][1], 16); if (s) P[P.length - 1] = s.slice(); } else P[P.length - 1] = b.slice(); P = chaikin(simplify(P, 5.5), 3); addRoad(P, w, kind); markRoad(roads[roads.length - 1]); } run = []; };
    const old = isRoad.slice(); for (let i = 0; i < Q.length; i++) { const r = old[Q[i]]; if (!r) { if (!run.length && i > 0) { run.push(Q[i - 1]); run.startRoad = true; } run.push(Q[i]); } else if (run.length) { run.push(Q[i]); flush(true); } } flush(false);
  };
  // supply roads from the map edge behind each base
  const edges = starts.map(([x, y]) => { const c = [[x, 0, y], [size - x, 1, y], [y, 2, x], [size - y, 3, x]].sort((p, q) => p[0] - q[0])[0]; const off = clamp(c[2] + R.range(-.06, .06) * size, 20, size - 20); return c[1] === 0 ? [-18, off] : c[1] === 1 ? [size + 18, off] : c[1] === 2 ? [off, -18] : [off, size + 18]; });
  const hub = towns.length ? towns.slice().sort((a, b) => len(a.x - cx, a.y - cy) - len(b.x - cx, b.y - cy))[0] : { x: cx, y: cy }, mainKind = desert ? GRAVEL : o.city === 'none' ? GRAVEL : ASPHALT;
  starts.forEach((s, i) => { const e = edges[i], ie = [clamp(e[0], 5, size - 5), clamp(e[1], 5, size - 5)]; connect(ie, s, 6, GRAVEL); const r = roads.find(r => r.pts.some(p => len(p[0] - ie[0], p[1] - ie[1]) < 6)); if (r) addRoad([e, ie], 6, GRAVEL); connect(s, [hub.x, hub.y], 6.5, mainKind); });
  for (const t of towns) if (t !== hub) { const o2 = towns.filter(u => u !== t).sort((a, b) => len(a.x - t.x, a.y - t.y) - len(b.x - t.x, b.y - t.y)); connect([t.x, t.y], [o2[0].x, o2[0].y], 5.4, desert ? TRACK : GRAVEL); const s = starts.slice().sort((a, b) => len(a[0] - t.x, a[1] - t.y) - len(b[0] - t.x, b[1] - t.y)); connect([t.x, t.y], s[0], 4.6, TRACK); connect([t.x, t.y], s[1], 4.6, TRACK); }
  for (const f of fl) if (!nearestRoad(f[0], f[1], 26)) connect(f, [hub.x, hub.y], 4.4, TRACK);
  { const ps = [[-8, size * R.range(.2, .8)], [size + 8, size * R.range(.2, .8)], [size * R.range(.2, .8), -8], [size * R.range(.2, .8), size + 8]]; for (const p of ps) if (R.chance(.8)) { const i = [clamp(p[0], 5, size - 5), clamp(p[1], 5, size - 5)], t = nearestRoad(i[0], i[1]); if (t) { connect(i, t, 4.6, TRACK); addRoad([p, i], 4.6, TRACK); } } }

  // 7. carve the rivers, find bridges -----------------------------------------------------------------------------------
  const LEVEL = -1.05; // water surface height
  for (const r of rivers) r.ford = r.fords.map(t => r.pts[Math.floor(t * (r.pts.length - 1))]);
  if (rivers.length) {
    for (let y = 0; y <= C; y++) for (let x = 0; x <= C; x++) { const q = y * C1 + x, d = rdist[q]; if (d > 9) continue; const n = (noise(x * .5, y * .5, sd + 8) - .5) * 1.6; let deep = 2.7; for (const r of rivers) for (const f of r.ford) { const k = len(f[0] - x * NAV, f[1] - y * NAV); if (k < 20) deep = Math.min(deep, lerp(1.32, 2.7, smooth(9, 20, k))); } H[q] = Math.min(H[q], lerp(-deep, H[q], smooth(-5.5 + n, 5 + n, d))); }
    for (let j = 0; j < N2; j++) for (let i = 0; i < N2; i++) { const h = hAt((i + .5) * 1.2, (j + .5) * 1.2), q = j * N2 + i; if (h < LEVEL && riverAt(i * 1.2, j * 1.2) < 9) { water[q] = clamp(Math.round((LEVEL - h) * 10), 1, 255); occ[q] |= OC.WATER; surf[q] = S.BED; } else if (h < LEVEL + .55 && riverAt(i * 1.2, j * 1.2) < 12) surf[q] = desert ? S.SAND : S.MUD; }
    for (const r of roads) { let a = -1; for (let i = 0; i <= r.pts.length; i++) { const p = r.pts[i], q = p ? at2(p[0], p[1]) : -1, wet = q >= 0 && hAt(p[0], p[1]) < -.55 && riverAt(p[0], p[1]) < 8; if (wet && a < 0) a = i; if (!wet && a >= 0) { const p0 = r.pts[Math.max(0, a - 1)], p1 = r.pts[Math.min(r.pts.length - 1, i)], L = len(p1[0] - p0[0], p1[1] - p0[1]); if (L > 6 && L < 70) { const X = (p0[0] + p1[0]) / 2, Y = (p0[1] + p1[1]) / 2; if (!bridges.some(b => len(b.x - X, b.y - Y) < 18)) bridges.push({ x: X, y: Y, dir: atan2(p1[1] - p0[1], p1[0] - p0[0]), len: L + 6, w: r.kind === TRACK ? 5.2 : 7.6, z: .35, kind: r.kind === TRACK ? 'wood' : 'road' }); } a = -1; } } }
    for (const b of bridges) for (const s of [-1, 1]) flatten(b.x + cos(b.dir) * s * (b.len / 2 + 4), b.y + sin(b.dir) * s * (b.len / 2 + 4), b.dir, 5, b.w / 2 + 1, b.z, 7);
  }

  // 8. bases: cleared ground -----------------------------------------------------------------------------------------
  starts.forEach(s => { eachDisc(s[0], s[1], 44, (q, d) => { occ[q] |= OC.BASE; if (d < 20 + (noise(q % N2 * .3, (q / N2 | 0) * .3, 3) - .5) * 12 && !(occ[q] & OC.WATER)) surf[q] = S.DIRT; }); });

  // 9. villages --------------------------------------------------------------------------------------------------------
  const lot = (x, y, fx, fy, type, opts) => { // (x, y): point at the road edge, f: unit vector from the house to the road
    const seedDir = atan2(-fx, fy), probe = makePlan(type, opts, new Rng(7)), hy = (opts.cd || probe.cd) * CELL / 2, hx = (opts.cw || probe.cw) * CELL / 2, set = R.range(4, 8), X = x - fx * (set + hy), Y = y - fy * (set + hy); const b = addBuilding(type, X, Y, seedDir, opts); if (!b) return null;
    const lw = b.hx + R.range(3.5, 7), back = b.hy + R.range(11, 20), front = b.hy + set - 1, ux = -fy, uy = fx, P = (u, v) => [X + ux * u + fx * v, Y + uy * u + fy * v];
    eachRect(X - fx * (back - front) / 2, Y - fy * (back - front) / 2, seedDir, lw, (back + front) / 2, q => { occ[q] |= OC.LOT; if (surf[q] === S.MEADOW || surf[q] === S.DRY) surf[q] = S.LAWN; else if (surf[q] === S.SAND && desert) surf[q] = S.YARD; });
    { const [a, c] = P(0, b.hy + 1.6); paint(a, c, seedDir, 2.2, 2.4, desert ? S.YARD : S.GRAVEL, 1); }
    const fence = desert ? 'wall_mud' : R.pick(['fence_wood_picket', 'fence_wood_picket', 'fence_plank', 'fence_mesh', 'wall_stone', 'fence_metal_sheet', 'wall_brick']), gp = desert ? .06 : .1;
    if (R.chance(desert ? .85 : .8)) { const [a, c] = P(-lw, front), [d, e] = P(-lw, -back), [f, h] = P(lw, -back), [i, j] = P(lw, front); row(fence, a, c, d, e, { gap: gp }); row(fence, d, e, f, h, { gap: gp, gate: R.chance(.5) ? R.int(1, 4) : -1 }); row(fence, f, h, i, j, { gap: gp }); row(desert ? fence : R.chance(.5) ? fence : 'fence_wood_picket', i, j, a, c, { gap: gp, gate: Math.max(1, Math.round(lw / 2.4) - 1) }); }
    if (!desert && R.chance(.7)) { const u = R.range(-.4, .4) * lw, [a, c] = P(u, -b.hy - R.range(6, 9)); paint(a, c, seedDir, lw * .45, 3.4, S.FURROW, .6); const f = at2(a, c); if (f >= 0) fdir[((c / NAV) | 0) * C + ((a / NAV) | 0)] = 0; }
    if (R.chance(.75)) { const [a, c] = P(R.pick([-1, 1]) * (lw - 3), -back + 4); addBuilding('shed', a, c, seedDir + (R.chance(.5) ? PI : 0), { gap: .4 }); }
    const n = R.int(1, 4); for (let i = 0; i < n; i++) { const [a, c] = P(R.range(-lw + 1, lw - 1), R.range(-back + 1, -b.hy - 1)); tree(a, c, yardTree, 1.5); }
    const things = desert ? ['pallets', 'barrels', 'well', 'market_stall', 'car_van'] : ['woodpile', 'haybale_square', 'greenhouse', 'well', 'barrels', 'garage_metal', 'tractor', 'trailer', 'bench']; for (let i = R.int(0, 2); i > 0; i--) { const [a, c] = P(R.range(-lw + 2, lw - 2), R.range(-back + 2, -b.hy - 2)); prop(R.pick(things), a, c, seedDir + R.pick([0, PI / 2])); }
    if (R.chance(.4)) { const [a, c] = P(R.pick([-1, 1]) * (b.hx + 2.4), R.range(-1, b.hy)); prop(R.pick(['car_sedan', 'car_hatch', 'car_van']), a, c, seedDir + PI / 2, 1.1); } return b;
  };
  for (const t of towns) if (t.kind === 'village') {
    // lanes off the through road
    const main = roads.flatMap(r => r.pts.map((p, i) => ({ p, r, i }))).filter(q => len(q.p[0] - t.x, q.p[1] - t.y) < t.r * .75 && q.i > 0 && q.i < q.r.pts.length - 1);
    for (let k = 0, made = 0; k < 14 && made < 4 && main.length; k++) { const q = R.pick(main), a = q.r.pts[q.i - 1], b = q.r.pts[q.i + 1], L = len(b[0] - a[0], b[1] - a[1]) || 1, s = R.pick([-1, 1]), nx = -(b[1] - a[1]) / L * s, ny = (b[0] - a[0]) / L * s, l = R.range(44, 88), bend = R.range(-.35, .35), P = []; for (let i = 0; i <= 5; i++) { const u = i / 5 * l; P.push([q.p[0] + nx * u - ny * bend * u * u / l, q.p[1] + ny * u + nx * bend * u * u / l]); } if (P.slice(2).some(p => !inMap(p[0], p[1], 24) || riverAt(p[0], p[1]) < 12 || nearestRoad(p[0], p[1], 22))) continue; addRoad(chaikin(P, 2), 4.2, TRACK); made++; }
    const list = desert ? ['desert_house', 'desert_house', 'desert_house', 'desert_villa', 'desert_shop'] : ['house', 'house_small', 'house', 'dacha', 'farmhouse', 'house_small'];
    { const p = nearestRoad(t.x, t.y, 40) || [t.x, t.y]; const sp = desert ? null : R.pick(['church', 'village_school', 'shop', 'town_hall']); for (let k = 0; sp && k < 20; k++) { const a = R.range(0, 6.28), d = R.range(16, 30), X = p[0] + cos(a) * d, Y = p[1] + sin(a) * d, L = len(p[0] - X, p[1] - Y); if (addBuilding(sp, X, Y, atan2(-(p[0] - X) / L, (p[1] - Y) / L), { gap: 2.5 })) { paint(X, Y, 0, 11, 11, S.GRAVEL, 3, [S.MEADOW, S.DRY, S.LAWN]); if (sp === 'church') for (let i = 0; i < 14; i++) prop('gravestone', X + R.range(-14, 14), Y + R.range(-14, 14), 0, .5); break; } } }
    for (const r of roads.slice()) for (const side of [-1, 1]) { let skip = R.range(0, 10); for (let i = 1; i < r.pts.length - 1; i++) { const p = r.pts[i]; skip -= 4; if (skip > 0 || len(p[0] - t.x, p[1] - t.y) > t.r) continue; const a = r.pts[i - 1], b = r.pts[i + 1], L = len(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L * side, ny = (b[0] - a[0]) / L * side; const h = lot(p[0] + nx * r.w / 2, p[1] + ny * r.w / 2, -nx, -ny, R.pick(list), {}); skip = h ? h.hx * 2 + R.range(8, 15) : 4; } }
    // power line along the longest road through the village
    const lr = roads.filter(r => r.pts.some(p => len(p[0] - t.x, p[1] - t.y) < 30)).sort((a, b) => b.pts.length - a.pts.length)[0]; if (lr) { let last = -1, side = R.pick([-1, 1]); const run = []; for (let i = 2; i < lr.pts.length - 2; i += 8) { const p = lr.pts[i], a = lr.pts[i - 1], b = lr.pts[i + 1], L = len(b[0] - a[0], b[1] - a[1]) || 1, x = p[0] - (b[1] - a[1]) / L * side * (lr.w / 2 + 1.6), y = p[1] + (b[0] - a[0]) / L * side * (lr.w / 2 + 1.6), q = at2(x, y); if (q < 0 || !inMap(x, y, 3) || occ[q] & (OC.BUILD | OC.WATER)) { last = -1; continue; } const id = put('power_pole', x, y, atan2(b[1] - a[1], b[0] - a[0])); if (last >= 0) run.push([last, id]); last = id; } lines.push(...run); }
    for (let i = 0; i < 12; i++) tree(t.x + R.range(-1, 1) * t.r, t.y + R.range(-1, 1) * t.r, treeKinds, 2.4);
  }
  // 10. farms ---------------------------------------------------------------------------------------------------------
  for (let i = 0, made = 0; i < 40 && made < Math.round(size / 330) && !desert; i++) { const x = R.range(.1, .9) * size, y = R.range(.1, .9) * size; if (riverAt(x, y) < 30 || towns.some(t => len(t.x - x, t.y - y) < t.r + 45) || starts.some(s => len(s[0] - x, s[1] - y) < 95) || !free(x, y, 0, 24, 20)) continue; const d = R.pick([0, PI / 2, PI, -PI / 2]) + R.range(-.3, .3), c = cos(d), s = sin(d), P = (u, v) => [x + c * u - s * v, y + s * u + c * v]; if (!addBuilding('farmhouse', ...P(-11, -7), d, {})) continue; addBuilding('barn', ...P(10, -8), d, {}); addBuilding('shed', ...P(14, 9), d + PI / 2, {}); paint(x, y, d, 17, 8, S.YARD, 4, [S.MEADOW, S.DRY]); prop('tractor', ...P(2, 3), d + .4); prop('trailer', ...P(-6, 6), d - .2); prop('haybale_square', ...P(16, 0), d); prop('haybale_square', ...P(16, -3), d); prop('well', ...P(-14, 4), 0); const [q0, q1] = [P(-22, -18), P(22, -18)], [q2, q3] = [P(22, 16), P(-22, 16)]; row('fence_wood_picket', ...q0, ...q1, { gap: .12 }); row('fence_wood_picket', ...q1, ...q2, { gap: .12, gate: 5 }); row('fence_wood_picket', ...q2, ...q3, { gap: .12, gate: 8 }); row('fence_wood_picket', ...q3, ...q0, { gap: .12 }); const t = nearestRoad(x, y); if (t) connect(P(0, 17), t, 4, TRACK); for (let k = 0; k < 6; k++) tree(...P(R.range(-22, 22), R.range(-18, 16)), yardTree, 2.2); eachRect(x, y, d, 23, 18, q => { occ[q] |= OC.LOT; }); made++; }

  // 11. fields and hedgerows: jittered cells, boundaries become hedges, tree lines or grass strips -----------------------
  const ps = desert ? 74 : 104, pn = Math.ceil(size / ps) + 2, site = [], par = new Int16Array(C * C).fill(-1);
  for (let j = 0; j < pn; j++) for (let i = 0; i < pn; i++) { const kind = R.f(); site.push({ x: (i - .5 + R.range(-.28, .28)) * ps, y: (j - .5 + R.range(-.28, .28)) * ps, use: desert ? (kind < .4 ? S.FURROW : kind < .7 ? S.CROP : kind < .85 ? S.LAWN : -1) : kind < .20 ? S.FURROW : kind < .40 ? S.CROP : kind < .50 ? S.WHEAT : kind < .58 ? S.LAWN : kind < .70 ? S.DRY : -1, dir: R.int(0, 7) }); }
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const X = x * NAV + (fbm(x / 26, y / 26, sd + 61, 2) - .5) * 26, Y = y * NAV + (fbm(x / 26, y / 26, sd + 62, 2) - .5) * 26, a = Math.floor(X / ps), b = Math.floor(Y / ps); let bd = 1e9, bk = 0; for (let j = Math.max(0, b); j <= Math.min(pn - 1, b + 2); j++) for (let i = Math.max(0, a); i <= Math.min(pn - 1, a + 2); i++) { const s = site[j * pn + i], dx = Math.abs(s.x - X), dy = Math.abs(s.y - Y), d = Math.max(dx, dy) + .35 * Math.min(dx, dy); if (d < bd) { bd = d; bk = j * pn + i; } } par[y * C + x] = bk; }
  const built = (x, y, r) => { let b = false; eachDisc(x, y, r, q => { if (occ[q] & (OC.LOT | OC.BUILD | OC.CITY | OC.BASE | OC.WATER)) b = true; }); return b; };
  const woodsAt = (x, y) => { if (desert) return -1; const lim = [2, .665, .60, .545][clamp(o.woods, 0, 3)], ed = Math.min(x, y, size - x, size - y); return fbm(x / 95 + 11, y / 95 + 4, sd + 80, 3) + smooth(60, 0, ed) * .07 * o.woods - lim; };
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    const q = y * C + x, s = site[par[q]], X = (x + .5) * NAV, Y = (y + .5) * NAV; fdir[q] = s.dir; if (s.use < 0) continue; if (desert && (rivers.length === 0 || riverAt(X, Y) > 58 || riverAt(X, Y) < 9)) continue; if (woodsAt(X, Y) > -.012) continue;
    let edge = false; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [0, 2], [-2, 0], [0, -2]]) { const i = x + a, j = y + b; if (i < 0 || j < 0 || i >= C || j >= C || par[j * C + i] !== par[q]) edge = true; } if (edge) continue;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const k = (y * 2 + j) * N2 + x * 2 + i; if (!(occ[k] & (OC.LOT | OC.BUILD | OC.CITY | OC.BASE | OC.WATER)) && roadD[k] > 158 && surf[k] !== S.MUD) surf[k] = s.use; }
  }
  if (!desert) { const pair = new Map(); for (let y = 1; y < C - 1; y++) for (let x = 1; x < C - 1; x++) { const a = par[y * C + x]; for (const [dx, dy] of [[1, 0], [0, 1]]) { const b = par[(y + dy) * C + x + dx]; if (a === b) continue; const key = Math.min(a, b) * 4096 + Math.max(a, b); let t = pair.get(key); if (t === undefined) { const r = R.f(); pair.set(key, t = r < .42 ? 1 : r < .60 ? 2 : r < .72 ? 3 : 0); } if (!t) continue; const X = (x + .5 + dx * .5) * NAV, Y = (y + .5 + dy * .5) * NAV; if (built(X, Y, 3)) continue; if (noise(X / 17, Y / 17, sd + 77) > .72) continue; const jx = X + R.range(-.5, .5), jy = Y + R.range(-.5, .5), k = at2(jx, jy); if (k < 0 || occ[k] & OC.ROAD || roadD[k] < 150) continue; if (t !== 2) { put(R.chance(.8) ? 'hedge' : 'bush', jx, jy, R.range(0, 6.28), R.range(.8, 1.25)); occ[k] |= OC.OBJ; } if (t >= 2 && R.chance(t === 2 ? .34 : .14)) tree(jx + .6, jy + .6, treeKinds, .8); } } }
  // desert greenery follows the water
  if (desert && rivers.length) for (let i = 0; i < size * 1.1; i++) { const r = R.pick(rivers), p = R.pick(r.pts), a = R.range(0, 6.28), d = r.w / 2 + R.range(3, 46), x = p[0] + cos(a) * d, y = p[1] + sin(a) * d; if (riverAt(x, y) < 3 || built(x, y, 2)) continue; if (R.chance(.55)) tree(x, y, ['palm', 'palm', 'olive'], 1.2); else put(R.chance(.5) ? 'reeds' : 'bush', x, y, R.range(0, 6.28), R.range(.7, 1.2)); }

  // 12. woods, single trees, bushes, rocks ------------------------------------------------------------------------------
  const step = 4.1; for (let y = step; y < size - 3; y += step) for (let x = step; x < size - 3; x += step) { const w = woodsAt(x, y); if (w < 0) continue; const X = x + R.range(-1.7, 1.7), Y = y + R.range(-1.7, 1.7), q = at2(X, Y); if (q < 0 || occ[q] & ~OC.OBJ || roadD[q] < 165) continue; if (w > .012 || R.chance(.5)) { const con = noise(X / 60, Y / 60, sd + 90); tree(X, Y, winter ? (con > .5 ? ['spruce', 'spruce', 'pine'] : ['birch', 'dead', 'dead', 'spruce']) : con > .62 ? ['spruce', 'pine', 'spruce'] : con < .35 ? ['birch', 'birch', 'maple'] : treeKinds, 1.3); } if (R.chance(w < .03 ? .3 : .08)) put(R.chance(.75) ? 'bush' : 'stump', X + 1.7, Y + 1.2, R.range(0, 6.28), R.range(.7, 1.2)); }
  if (!desert) for (let j = 0; j < N2; j++) for (let i = 0; i < N2; i++) { const q = j * N2 + i; if ((surf[q] === S.MEADOW || surf[q] === S.DRY) && woodsAt(i * 1.2, j * 1.2) > .004) surf[q] = S.FOREST; }
  const area = size * size / 1e4; for (let i = 0; i < area * (desert ? 5 : 3.2); i++) { const x = R.range(8, size - 8), y = R.range(8, size - 8), q = at2(x, y); if (occ[q] & ~OC.OBJ || roadD[q] < 150) continue; const s = surf[q], r = R.f(); if (desert) { if (r < .45) put('shrub_dry', x, y, r * 90, R.range(.7, 1.4)); else if (r < .62 || s === S.ROCK) prop(R.pick(['rock_1', 'rock_1', 'rock_2', 'rock_3']), x, y); else if (r < .66) tree(x, y, ['palm', 'olive']); } else if (s === S.CROP) { if (r < .5) prop('haybale_round', x, y); } else if (s === S.MEADOW || s === S.DRY) { if (r < .3) tree(x, y); else if (r < .62) put('bush', x, y, r * 90, R.range(.7, 1.3)); else if (r < .7) prop(R.pick(['rock_1', 'rock_2', 'log', 'stump']), x, y); } }
  for (const r of rivers) for (const p of r.pts) for (const s of [-1, 1]) if (R.chance(desert ? .3 : .5)) { const x = p[0] + R.range(-3, 3), y = p[1] + s * (r.w / 2 + R.range(-1, 2.5)); if (inMap(x, y, 3) && Math.abs(riverAt(x, y)) < 4) put('reeds', x, y, R.range(0, 6.28), R.range(.7, 1.3)); }

  const flags = fl.map((f, i) => ({ id: i, name: 'ABCDEFG'[i], x: f[0], y: f[1], r: 26 }));
  // the flag itself must stand in the open
  for (const f of flags) { for (let k = 0; k < 60; k++) { const a = k * 2.4, d = k * .8, x = f.x + cos(a) * d, y = f.y + sin(a) * d; let ok = true; eachDisc(x, y, 3.2, q => { if (occ[q] & (OC.BUILD | OC.WATER | OC.OBJ)) ok = false; }); if (ok) { f.x = x; f.y = y; break; } } }
  const statics = { n: st.k.length, k: Uint8Array.from(st.k), x: Float32Array.from(st.x), y: Float32Array.from(st.y), a: Float32Array.from(st.a), s: Float32Array.from(st.s) };
  return { opt: o, size, N, C, N2, H, surf, fdir, water, waterLevel: LEVEL, roadD, roadK, roads, rivers, bridges, buildings, statics, lines, flags, towns, zones, starts: starts.map((s, i) => ({ x: s[0], y: s[1], ex: edges[i][0], ey: edges[i][1] })), theme: o.theme, time: o.time, hAt };
}
