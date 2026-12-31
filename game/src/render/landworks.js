// What the picture of the ground is made of, as far as it is nothing but numbers: fields, roads, moisture, heights, cliffs, meadows and the plan of the ground cover. No graphics card and no page is needed: the worker that makes a
// battlefield makes this too (ui/mapworker.js), while the page goes on showing its loading picture. terrain.js, foliage.js and view.js make themselves whatever nobody has made for them.
//   for (const share of landWorks(map, L = {})) ...   fills L part by part; share 0..1 = how much of it is done, a place to take a breath
//   L = { fields: { pic, ground }, road, roadD, moist, line, bed, cliff, scree, life, herbs, cover }
import { S } from '../sim/surf.js';
import { K } from '../sim/statics.js';
import { roadPicture } from './roads.js';
import { moisture, SWARD } from '../art/nature/moist.js';
import { meadow } from '../art/nature/meadow.js';
import { coverPlan } from './coverplan.js';
import { Cliffs, scree } from './cliffs.js';
import { Patches } from './patches.js';

// Ground beyond the edge: the generators give 120 m more on every side (docs/design/maps-contract.md 3); a map without it goes on flat for one cell
export const wideOf = map => { const M = map.margin; if (M) return { m: M.m, B: Math.round(M.m / 2.4), C: M.C, N2: M.N2, H: M.H, surf: M.surf, ang: M.fang || M.fdir.map(v => Math.round(v * 31.875)), roadD: M.roadD, roadK: M.roadK }; return { m: 0, B: 0, C: map.C, N2: map.N2, H: map.H, surf: map.surf, ang: map.fang || map.fdir.map(v => Math.round(v * 31.875)), roadD: map.roadD, roadK: map.roadK }; };
// Fields are a layer of their own over the ground around them; the cells of 1.2 m alone would show as steps. pic: angle of the rows / PI, distance to the edge (128 = edge, 16 per metre, more = inside), kind of field + 1, tone (128 = plain). ground: the surfaces with every field filled up from its surroundings
export function fieldsOf(W, plain) {
  const n = W.N2, Q = n * n, C = W.C, F = W.surf, is = new Uint8Array(256); is[S.FURROW] = is[S.CROP] = is[S.WHEAT] = 1; const pic = new Uint8Array(Q * 4), ground = Uint8Array.from(F), key = new Uint16Array(Q), list = new Int32Array(Q); let m = 0;
  for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) if (is[F[q]]) { key[q] = 1 + W.ang[(j >> 1) * C + (i >> 1)] + 256 * F[q]; m++; } if (!m) return { pic, ground };
  for (let q = 2; q < Q - 2; q++) if (key[q] && key[q - 2] === key[q + 2] && key[q] !== key[q + 2] && key[q + 2] >> 8 === key[q] >> 8) list[q] = key[q + 2]; for (let q = 2; q < Q - 2; q++) if (list[q]) { key[q] = list[q]; list[q] = 0; } // single cells with another angle
  for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) if (key[q] && (i < n - 1 && key[q + 1] && key[q + 1] !== key[q] || j < n - 1 && key[q + n] && key[q + n] !== key[q])) list[q] = 1; for (let q = 0; q < Q; q++) if (list[q]) { key[q] = 0; list[q] = 0; } // a balk between fields that touch
  for (let q0 = 0; q0 < Q; q0++) { if (!key[q0] || pic[q0 * 4 + 2]) continue; const k = key[q0]; let a = 0, e = 1, X = 0, Y = 0, XX = 0, XY = 0, YY = 0; list[0] = q0; pic[q0 * 4 + 2] = F[q0] + 1; const add = q => { if (key[q] === k && !pic[q * 4 + 2]) { pic[q * 4 + 2] = F[q] + 1; list[e++] = q; } };
    while (a < e) { const q = list[a++], i = q % n, j = (q / n) | 0; X += i; Y += j; XX += i * i; XY += i * j; YY += j * j; if (i) add(q - 1); if (i < n - 1) add(q + 1); if (j) add(q - n); if (j < n - 1) add(q + n); }
    let an = (k - 1) & 255; if (e < 330 && !plain) { const xx = XX / e - (X / e) ** 2, yy = YY / e - (Y / e) ** 2, xy = XY / e - X * Y / e / e, r = Math.hypot(xx - yy, 2 * xy); if (xx + yy + r > 1.6 * (xx + yy - r)) an = Math.round((Math.atan2(2 * xy, xx - yy) / 2 / Math.PI + 1) * 255) % 255; } // small plots: rows along the longer side
    const tone = plain ? 128 : 1 + (Math.imul(q0 + 77, 0x9E3779B1) >>> 24) % 126 * 2; for (a = 0; a < e; a++) { pic[list[a] * 4] = an; pic[list[a] * 4 + 3] = tone; } }
  const D = new Float32Array(Q).fill(99), E = new Float32Array(Q), near = (q, r, d) => { if (key[q] === key[r] && D[r] + d < D[q]) D[q] = D[r] + d; };
  for (let j = 1; j < n - 1; j++) for (let i = 1, q = j * n + 1; i < n - 1; i++, q++) { const k = key[q]; if (key[q - 1] !== k || key[q + 1] !== k || key[q - n] !== k || key[q + n] !== k) D[q] = .5; else if (key[q - n - 1] !== k || key[q - n + 1] !== k || key[q + n - 1] !== k || key[q + n + 1] !== k) D[q] = .71; }
  for (let j = 1; j < n - 1; j++) for (let i = 1, q = j * n + 1; i < n - 1; i++, q++) { near(q, q - 1, 1); near(q, q - n, 1); near(q, q - n - 1, 1.414); near(q, q - n + 1, 1.414); } for (let j = n - 2; j > 0; j--) for (let i = n - 2, q = j * n + i; i > 0; i--, q--) { near(q, q + 1, 1); near(q, q + n, 1); near(q, q + n + 1, 1.414); near(q, q + n - 1, 1.414); }
  for (let q = 0; q < Q; q++) D[q] = Math.min(6.6, D[q]) * (key[q] ? 1 : -1); for (let k = 0; k < 2; k++) for (const [s, A, B] of [[1, D, E], [n, E, D]]) for (let q = 0; q < Q; q++) B[q] = (A[Math.max(0, q - s)] + 2 * A[q] + A[Math.min(Q - 1, q + s)]) / 4;
  let e = 0; for (let q = 0; q < Q; q++) { pic[q * 4 + 1] = Math.max(0, Math.min(255, Math.round(128 + D[q] * 19.2))); if (key[q]) list[e++] = q; }
  const flood = (deep, free, copy) => { let a = 0; for (let k = 0; k < deep && a < e; k++) for (const end = e; a < end; a++) { const q = list[a], i = q % n; for (const r of [i ? q - 1 : -1, i < n - 1 ? q + 1 : -1, q - n, q + n]) if (r >= 0 && r < Q && free(r)) { copy(q, r); list[e++] = r; } } };
  flood(4, r => !pic[r * 4 + 2], (q, r) => { pic[r * 4] = pic[q * 4]; pic[r * 4 + 2] = pic[q * 4 + 2]; pic[r * 4 + 3] = pic[q * 4 + 3]; }); // the ground beside a field knows it too, for the ragged edge
  e = 0; for (let q = 0; q < Q; q++) if (is[F[q]]) ground[q] = 255; else list[e++] = q; flood(1e9, r => ground[r] === 255, (q, r) => { ground[r] = ground[q]; }); for (let q = 0; q < Q; q++) if (ground[q] === 255) ground[q] = S.MEADOW;
  return { pic, ground };
}
// The middle line of the nearest road as every cell beside it sees it: distance to it with its side (16 per metre around 128, 0 = no road near), its direction (/ PI), half the width of the road (32 per metre), its kind
export function middleLines(W, roads) {
  const n = W.N2, D = new Float32Array(n * n).fill(1e9), O = new Uint8Array(n * n * 4); for (const r of roads) { const P = r.pts, h = r.w / 2, hb = Math.min(255, Math.round(h * 32)), m = h + 3.4; for (let k = 0; k < P.length - 1; k++) { const ax = P[k][0] + W.m, ay = P[k][1] + W.m, dx = P[k + 1][0] - P[k][0], dy = P[k + 1][1] - P[k][1], l = dx * dx + dy * dy; if (l < 1e-6) continue; const e = Math.sqrt(l), an = ((Math.atan2(dy, dx) / Math.PI) % 1 + 1) % 1, back = Math.sin(an * Math.PI) * dy + Math.cos(an * Math.PI) * dx < 0 ? -1 : 1, i0 = Math.max(0, Math.floor((Math.min(ax, ax + dx) - m) / 1.2)), i1 = Math.min(n - 1, Math.floor((Math.max(ax, ax + dx) + m) / 1.2)), j0 = Math.max(0, Math.floor((Math.min(ay, ay + dy) - m) / 1.2)), j1 = Math.min(n - 1, Math.floor((Math.max(ay, ay + dy) + m) / 1.2));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + .5) * 1.2 - ax, y = (j + .5) * 1.2 - ay, t = Math.max(0, Math.min(1, (x * dx + y * dy) / l)), d = Math.hypot(x - dx * t, y - dy * t) - h, q = j * n + i; const v = d < .3 ? d - 100 * r.kind : d; if (v < D[q] && d < 3.3) { D[q] = v; /* on the road itself the one on top counts */ O[q * 4] = Math.max(1, Math.min(255, Math.round(128 + (dx * y - dy * x) / e * back * 16))); O[q * 4 + 1] = Math.round(an * 255); O[q * 4 + 2] = hb; O[q * 4 + 3] = r.kind; } } } }
  return O;
}
// what stands beyond the edge of the map (map.margin) belongs to the picture too; its numbers follow those of the map, so sim/grid.js never speaks of it
export const withRim = (map, loose = []) => { const a = map.statics; let b = map.margin?.statics; if (loose.length) { /* stones at the cliffs (cliffs.js) */ const n = b?.n || 0, L = loose.map(o => ({ ...o, k: K[o.id] })), c = { n: n + L.length }; for (const k of ['k', 'x', 'y', 'a', 's']) { c[k] = new a[k].constructor(c.n); if (n) c[k].set(b[k].subarray(0, n)); L.forEach((o, i) => { c[k][n + i] = o[k]; }); } b = c; } if (!b?.n) return map; const s = { n: a.n + b.n }; for (const k of ['k', 'x', 'y', 'a', 's']) { const A = a[k], O = s[k] = new A.constructor(s.n); O.set(A.subarray(0, a.n)); O.set(b[k].subarray(0, b.n), a.n); } return { ...map, statics: s }; };
// Numbers of 32 bits as the half ones the graphics card takes, cut off like THREE.DataUtils.toHalfFloat does it
const HB = new Uint16Array(512), HS = new Uint8Array(512); for (let i = 0; i < 256; i++) { const e = i - 127, b = e < -27 ? 0 : e < -14 ? 0x0400 >> -e - 14 : e <= 15 ? e + 15 << 10 : 0x7c00; HB[i] = b; HB[i | 256] = b | 0x8000; HS[i] = HS[i | 256] = e < -27 ? 24 : e < -14 ? -e - 1 : e <= 15 ? 13 : e < 128 ? 24 : 13; }
export function halves(A, O = new Uint16Array(A.length)) { const F = A instanceof Float32Array ? A : Float32Array.from(A), U = new Uint32Array(F.buffer, F.byteOffset, F.length); for (let i = 0; i < O.length; i++) { const f = U[i], e = f >>> 23; O[i] = HB[e] + ((f & 0x7fffff) >> HS[e]); } return O; }
// The land as the plants see it: with everything beyond the edge, loose stones included, and grass that keeps off the rounded corners of the roads
export const landOf = (map, L) => ({ ...withRim(map, L.scree), ...(map.margin && { margin: { ...map.margin, roadD: L.roadD } }) });
// The first bases level the ground they stand on (sim/build.js), and a loaded battle has many: do the cliffs still fit it? C = plain ones out of a worker
export function fits(map, C) { const { H, H0, C: c } = map, { n, B, k } = C; if (H0) for (let j = B; j < B + c; j++) for (let i = B; i < B + c; i++) if (k[j * n + i]) { const q = (j - B) * (c + 1) + i - B; for (const p of [q, q + 1, q + c + 1, q + c + 2]) if (H[p] !== H0[p]) return false; } return true; }
export function cliffsOf(map, W, L) { const C = map.block ? new Cliffs(map, { ...W, water: map.margin ? map.margin.water : map.water }) : null; L.cliff = C?.any ? C.bare() : null; L.scree = C?.any ? scree(map, C) : []; }
// Standing plants (or things that lie: plants = 0) in areas of 36 m, inside an area by the number of the plant: the first part of each area is an even, thinner stand. O: metres beyond the edge
export function areas(d, O, plants) {
  const n = d.length / 8, C = new Map(), W = 36, out = new Float32Array(Math.max(1, n) * 8), list = []; for (let i = 0; i < n; i++) { const o = i * 8, x = plants ? d[o] : (d[o] + d[o + 2]) / 2, y = plants ? d[o + 1] : (d[o + 1] + d[o + 3]) / 2, k = Math.floor((x + O) / W) * 512 + Math.floor((y + O) / W); (C.get(k) || C.set(k, []).get(k)).push(i); }
  let at = 0; for (const [k, I] of C) { if (plants) I.sort((a, b) => d[a * 8 + 3] - d[b * 8 + 3]); list.push({ o: at, n: I.length, x: (Math.floor(k / 512) + .5) * W - O, y: (k % 512 + .5) * W - O, h: 0 }); for (const i of I) { for (let e = 0; e < 8; e++) out[at * 8 + e] = d[i * 8 + e]; at++; } } return { d: out, list, n };
}
// ground: only what terrain.js needs
export function* landWorks(map, L = {}, ground = false) {
  const W = wideOf(map); L.fields = fieldsOf(W, !map.opt); yield .25; const R = roadPicture(map), D = L.roadD = new Uint8Array(W.N2 * W.N2); for (let i = 0, k = 0; i < D.length; i++, k += 4) D[i] = Math.min(R[k], R[k + 1], R[k + 2]); /* for the plants: nothing grows on the rounded corners */ yield .35;
  L.moist = SWARD[map.theme] || map.theme === 'desert' ? moisture(map, W) : null; yield .5; L.road = Patches.of(W.N2, [255, 255, 255, 255], R).plain(); L.line = Patches.of(W.N2, [0, 0, 0, 0], middleLines(W, (map.margin?.roads?.length ? map.margin.roads : map.roads) || [])).plain(); L.bed = halves(W.H); /* the ground as it was at the start, beyond the edge too: beds of rivers, grass outside */ yield .55;
  cliffsOf(map, W, L); yield .65; if (ground || !map.margin) return;
  const land = landOf(map, L), M = land.margin; L.life = meadow(land, M); yield .8; L.herbs = areas(L.life.stand, M.m, 1); L.life.stand = null; yield .85; L.cover = coverPlan({ ...land, size: land.size + 2 * M.m, N2: M.N2, C: M.C, surf: M.surf, fdir: M.fdir, roadD: M.roadD }, M.m, L.life.cut);
}
