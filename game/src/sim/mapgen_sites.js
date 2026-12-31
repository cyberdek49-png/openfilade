// Places outside the villages for the large maps: dairy farm with long sheds, fuel depot, sawmill, chapel on a knoll, railway station; and the railway itself: a bank or a cutting with a track on it.
// Each one is laid out in its own frame (u along dir, v across, the gate looks to +v) and returns what the generator needs: middle, radius, name, gates [x, y, dx, dy], spot of the flag. mud: 1 = no streets a road could leave from.
import { clamp, lerp, len, smooth, sin, cos, atan2, PI, HALF, S, OC, TRACK, sqrt, resample, tangent } from './mapgen_kit.js';
import { frame, play, TREES, GARDEN, STREETT, NOBUILD } from './mapgen_town.js';

const B0 = { mask: OC.BUILD | OC.ROAD | OC.WATER | OC.OBJ, gap: .5, steep: 7 }, M0 = 255 & ~OC.LOT, BOX = ['container_blue', 'container_red', 'container_green'];
// clears and levels the ground; null when something stands there
function ground(L, x, y, dir, hx, hy) { if (!L.free(x, y, dir, hx + 1, hy + 1, NOBUILD | OC.OBJ)) return null; L.flatten(x, y, dir, hx + 1, hy + 1, L.mean(x, y, Math.min(hx, hy)), 16); L.paint(x, y, dir, hx, hy, S.LAWN, 0); const P = frame(x, y, dir); return { P, pr: (id, u, v, d = 0) => L.prop(id, ...P(u, v), dir + d, 0, M0), b: (t, u, v, d = 0, o = {}) => L.build(t, ...P(u, v), dir + d, { ...B0, ...o }), done: (name, kind, gu, gv, r, fu, fv) => { L.mark(x, y, dir, hx, hy, OC.LOT); const [gx, gy] = P(gu, gv), [fx, fy] = P(fu, fv); return { x, y, r, name, kind, dir, mud: 1, gates: [[gx, gy, -sin(dir), cos(dir)]], fx, fy }; } }; }
const fence = (L, P, id, hx, hy, gate, w = 7) => { const C = [P(-hx, hy), P(-hx, -hy), P(hx, -hy), P(hx, hy)]; for (let i = 0; i < 3; i++) L.row(id, ...C[i], ...C[i + 1], { gap: .05 }); L.row(id, ...C[3], ...C[0], { gates: [[hx - gate, w]], gap: .04 }); };

// Dairy farm: three long sheds of two or three parts, silos, a water tower, fodder, an office at the gate
export function dairy(L, x, y, dir, { name = '' } = {}) {
  const R = L.R, hx = 43, hy = 33, G = ground(L, x, y, dir, hx, hy); if (!G) return null; const { P, pr, b } = G, s = R.chance(.5) ? 1 : -1; L.paint(...P(s * 4, -1), dir, hx - 9, hy - 6, S.YARD, 2.4); L.paint(...P(s * 21, 6), dir, 12, hy - 9, S.CONCRETE, 1.4); L.paint(...P(s * 21, hy - 4), dir, 3.2, 6, S.CONCRETE, .4);
  for (const [i, u] of [-31, -14, 3].entries()) { const v0 = -hy + 11.5 + (i & 1) * 2; for (let k = 0; k < (i === 1 ? 2 : R.int(2, 3)); k++) if (v0 + k * 18.6 < hy - 9) b('barn', s * u, v0 + k * 18.6, s * HALF, { cw: 5, cd: 3, gap: .3 }); }
  b('farmhouse', s * (hx - 9), hy - 9, 0) || b('house', s * (hx - 9), hy - 8, 0); b('shed', s * (hx - 5), 4, s * HALF); for (let i = 0; i < 4; i++) pr('silo', s * (hx - 4 - (i & 1) * 5.6), -hy + 4 + (i >> 1) * 5.6); pr('water_tower', s * (hx - 17), -hy + 5); for (let i = 0; i < 6; i++) pr('haybale_square', s * (14 + (i % 3) * 3), -hy + 4 + (i > 2 ? 2.8 : 0)); for (let i = 0; i < 7; i++) pr('haybale_round', s * (-hx + 3 + (i % 4) * 2.1), hy - 3 - (i > 3 ? 2.1 : 0));
  for (const [id, u, v, d] of [['tractor', 19, 2, .5], ['tractor', 24, -9, 2.2], ['trailer', 15.5, 11, 1.3], ['trailer', 28, -14, .2], ['truck_civil', 17, 18, HALF], ['pallets', 31, 11, .2], ['barrels', 33, 12.6, 0], ['tyres_stack', 13, -10, 0], ['tyres_stack', 13, -7.6, 0], ['woodpile', hx - 1.6, 12, HALF]]) pr(id, s * u, v, s * d);
  fence(L, P, R.pick(['fence_mesh', 'fence_plank', 'fence_wood_picket']), hx, hy, s * 21); for (let i = 0; i < 9; i++) L.tree(...P(R.range(-hx, hx), -hy - R.range(2.4, 5)), TREES[L.theme], 1.6, M0); return G.done(name, 'farm', s * 21, hy + 2, 50, s * 20, 6);
}
// Fuel depot: tanks between low banks, stores, a guard house, a wall round it
export function depot(L, x, y, dir, { name = '' } = {}) {
  const R = L.R, hx = 33, hy = 27, G = ground(L, x, y, dir, hx, hy); if (!G) return null; const { P, pr, b } = G, s = R.chance(.5) ? 1 : -1; L.paint(...P(0, 2), dir, hx - 3, hy - 4, S.YARD, 1.8); L.paint(...P(0, 8), dir, hx - 5, 6, S.CONCRETE, .8); L.paint(...P(0, hy - 4), dir, 3.6, 6, S.CONCRETE, 0);
  for (let i = 0; i < 8; i++) pr('silo', s * (-hx + 5.5 + (i & 3) * 7.4), -hy + 5.4 + (i >> 2) * 7.4); pr('pipes_big', s * -6, -hy + 21); pr('pipes_big', s * -14, -hy + 21); b('garage_row', s * (hx - 15), -hy + 5.6, 0, { cw: 7 }); b('shed', s * 7.6, hy - 5, s * HALF); b('warehouse', s * (-hx + 14), hy - 8, PI, { cw: 6, cd: 3 }); for (let i = 0; i < 5; i++) pr(R.pick(BOX), s * (hx - 5 - (i % 3) * 7), hy - 5 - (i > 2 ? 3 : 0));
  for (const [id, u, v, d] of [['truck_civil', 4, 8, 0], ['truck_civil', -9, 9, .1], ['barrels', 14, -6, 0], ['barrels', 15.7, -5.4, 0], ['barrels', 13.4, -4, 0], ['pallets', 20, -5, .3], ['concrete_blocks', 5.4, hy - 1, HALF], ['concrete_blocks', -5.4, hy + 3.5, HALF], ['tyres_stack', 25, -4, 0]]) pr(id, s * u, v, d);
  fence(L, P, R.pick(['wall_brick', 'fence_mesh']), hx, hy, 0); return G.done(name, 'depot', 0, hy + 2, 40, 0, 7);
}
// Sawmill at the edge of a wood: a long shed, stacks of logs and boards
export function sawmill(L, x, y, dir, { name = '' } = {}) {
  const R = L.R, hx = 31, hy = 24, G = ground(L, x, y, dir, hx, hy); if (!G) return null; const { P, pr, b } = G, s = R.chance(.5) ? 1 : -1; L.paint(...P(0, 1), dir, hx - 3, hy - 3, S.DIRT, 2.6); L.paint(...P(0, hy - 3), dir, 3, 5, S.DIRT, .6); b('warehouse', s * -14, -hy + 7.6, 0, { cw: 7, cd: 3 }); b('shed', s * 6, -hy + 4, 0); b('house', s * (hx - 7), hy - 7, 0);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) if (R.chance(.9)) pr('log', s * (hx - 4 - j * 5), -hy + 9 + i * 1.05, 0); for (let i = 0; i < 9; i++) pr('woodpile', s * (-hx + 3 + (i % 3) * 3.4), 1 + ((i / 3) | 0) * 2.4, 0); for (let i = 0; i < 5; i++) pr('pallets', s * (-12 + (i % 3) * 2), hy - 6 - (i > 2 ? 2 : 0), .1 * i);
  for (const [id, u, v, d] of [['truck_civil', 5, 3, .3], ['tractor', 14, -3, 2.4], ['trailer', 9, -7, 2.6], ['barrels', -3, -hy + 6, 0], ['car_van', hx - 14, hy - 5, HALF]]) pr(id, s * u, v, d); fence(L, P, 'fence_mesh', hx, hy, 0); return G.done(name, 'mill', 0, hy + 2, 36, s * 2, 5);
}
// Chapel with its graves and old trees behind a stone wall
export function chapel(L, x, y, dir, { name = '' } = {}) {
  const R = L.R, hx = 21, hy = 19, G = ground(L, x, y, dir, hx, hy); if (!G) return null; const { P, pr, b } = G; const c = b('church', 0, -3, 0, { gap: .3 }); L.paint(...P(0, hy - 5), dir, 2.4, 6, S.GRAVEL, .4); for (let v = -hy + 3; v < hy - 5; v += 3.4) for (let u = -hx + 3; u < hx - 2; u += 2.2) { if (c && Math.abs(u) < c.hx + 1.6 && Math.abs(v + 3) < c.hy + 1.6 || Math.abs(u) < 3 || R.chance(.3)) continue; const [X, Y] = P(u, v); if (L.clear(X, Y, .5, OC.BUILD | OC.ROAD | OC.OBJ)) { L.put('gravestone', X, Y, dir, 1); L.occ[L.at(X, Y)] |= OC.OBJ; } }
  fence(L, P, 'wall_stone', hx, hy, 0, 4); for (const [u, v] of [[-hx - 2.6, -hy - 2], [hx + 2.6, -hy - 2], [-hx - 2.8, 4], [hx + 2.8, 2], [-5, hy + 3], [5.4, hy + 3], [0, -hy - 3]]) L.tree(...P(u, v), L.winter ? ['spruce', 'dead'] : ['oak', 'maple', 'oak'], 1.4, M0, 1, 1.3); pr('bench', 5, hy - 5, 0); return G.done(name, 'chapel', 0, hy + 2, 27, 0, hy - 5);
}
// Station: the rails lie at v = -17 and run along u. House and goods shed at the platform, second track with wagons, forecourt with a square of trees
export function station(L, x, y, dir, { name = '' } = {}) {
  const R = L.R, P = frame(x, y, dir), m = OC.ROAD | OC.BUILD | OC.WATER | OC.OBJ, s = R.chance(.5) ? 1 : -1, pr = (id, u, v, d = 0) => L.prop(id, ...P(u, v), dir + d, 0, m), b = (t, u, v, d = 0, o = {}) => L.build(t, ...P(u, v), dir + d, { mask: m, gap: .4, steep: 7, ...o }); L.flatten(...P(0, 4), dir, 58, 17, L.mean(x, y, 18), 14); L.paint(...P(0, 5), dir, 56, 17, S.LAWN, .6); L.paint(...P(0, -10.4), dir, 46, 2.6, S.CONCRETE, 0); L.paint(...P(0, 12), dir, 21, 9, S.CONCRETE, .6); L.paint(...P(s * 38, 4), dir, 16, 12, S.GRAVEL, 1.4);
  b('town_hall', s * -4, -1.6, 0, { cw: 6 }) || b('shop', s * -4, -3, 0); b('warehouse', s * 37, -2.4, PI, { cw: 7, cd: 3 }); b('shed', s * -26, -4, 0); pr('water_tower', s * -34, -2); for (let i = 0; i < 5; i++) pr(R.pick(BOX), s * (26 + (i % 3) * 7.2), 10 + (i > 2 ? 3 : 0)); for (const u of [-18, -9, 12, 20]) pr('bench', u, -9.6, 0); for (const u of [-40, -22, 6, 24]) pr('street_lamp', u, -11.8, HALF); pr('bus_stop', s * 12, 19, PI); pr('truck_civil', s * 47, 9, HALF); pr('pallets', s * 27, -8.6); pr('pallets', s * 29, -8.8, .3); pr('barrels', s * 23, 5); for (let i = -3; i <= 3; i++) L.tree(...P(i * 6, 20.4), STREETT[L.theme], 1, m, .85, 1.1); for (const u of [-42, -48, -36, -44]) L.tree(...P(s * u, R.range(2, 16)), GARDEN[L.theme], 1.6, m); play(L, ...P(s * -30, 12), dir); for (let i = 0; i < 3; i++) pr(R.pick(['car_sedan', 'car_hatch', 'car_van']), s * (-14 + i * 3.4), 15, HALF);
  L.mark(...P(0, 5), dir, 57, 17, OC.LOT); const [gx, gy] = P(0, 24), [fx, fy] = P(s * 13, 9); return { x, y, r: 60, name, kind: 'station', dir, mud: 1, gates: [[gx, gy, -sin(dir), cos(dir)]], fx, fy };
}

// The bank of a railway: heights along the line are drawn out over some hundred metres, so it runs on a bank through hollows and in a cutting through hills. Keeps off the water: there the line is broken (the bridge is gone)
export function bed(L, P, { w = 5, soft = 6, lift = .55, far = 70 } = {}) {
  const Q = resample(P, 12), n = Q.length, H = L.H; let Z = Q.map(p => Math.max(.25, L.h(p[0], p[1]))); for (let k = 0; k < far; k++) { const o = Z.slice(); for (let i = 0; i < n; i++) Z[i] = (o[Math.max(0, i - 1)] + 2 * o[i] + o[Math.min(n - 1, i + 1)]) / 4; } const best = new Map();
  for (let k = 0; k < n - 1; k++) { const [ax, ay] = Q[k], dx = Q[k + 1][0] - ax, dy = Q[k + 1][1] - ay, l2 = dx * dx + dy * dy || 1, m = w / 2 + 1.2 + soft; L.verts(Math.min(ax, ax + dx) - m, Math.min(ay, ay + dy) - m, Math.max(ax, ax + dx) + m, Math.max(ay, ay + dy) + m, (q, x, y) => { const t = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1), ex = ax + dx * t - x, ey = ay + dy * t - y, d = sqrt(ex * ex + ey * ey); if (d > m) return; const b = best.get(q); if (!b || d < b[0]) best.set(q, [d, Z[k] + (Z[k + 1] - Z[k]) * t + lift]); }); }
  for (const [q, [d, z]] of best) { const e = smooth(6, 14, L.wet[q]); if (e > 0) H[q] = lerp(H[q], z, (1 - smooth(w / 2 + 1.2, w / 2 + 1.2 + soft, d)) * e); }
}
export function railway(L, P) { bed(L, P); L.strip(resample(P, 6), 3.4, (q, d) => { if (L.occ[q] & OC.WATER) return; L.occ[q] |= OC.ROAD; if (d < 2.5) L.surf[q] = S.GRAVEL; }); (L.rails ||= []).push({ pts: P }); }
// An old position among rocks: where the ground round the flag or on the way to it goes in steps, the middle is levelled and a cart track is cut through, so that vehicles get up there too
export function ramp(L, t) {
  const [gx, gy] = t.gates[0], l = len(t.x - gx, t.y - gy), at = d => [gx + (t.x - gx) * d / l, gy + (t.y - gy) * d / l]; let bad = false; for (let d = -4; d < l; d += 2) { const [ax, ay] = at(d), [bx, by] = at(d + 2); if (Math.abs(L.h(bx, by) - L.h(ax, ay)) > .9) bad = true; } for (let k = 0; k < 8; k++) if (Math.abs(L.h(t.x + cos(k * PI / 4) * 8, t.y + sin(k * PI / 4) * 8) - L.h(t.x, t.y)) > 2.6) bad = true;
  if (bad) { L.level(t.x, t.y, 13, 17, .85); L.road([at(-6), at(l * .3), at(l - 9)], 3.4, TRACK, { soft: 9 }); } return t;
}
// A street that runs out of a place ends at the bank and not in the river
export function dryEnds(L) {
  const D = L.roadD, KD = L.roadK, O = L.occ, paint = r => L.strip(r.pts, r.w / 2 + 6.4, (q, d) => { const v = clamp(Math.round((d - r.w / 2) * 20 + 128), 0, 255), o = D[q]; if (d < r.w / 2 + .6) O[q] |= OC.ROAD; if (o < 128 && KD[q] > r.kind || v >= o) return; D[q] = v; KD[q] = r.kind; });
  for (const r of L.roads) for (let e = 0; e < 2; e++) {
    const P = r.pts, [x, y] = P[P.length - 1]; if (L.water(x, y) < 4 && !L.bridges.some(b => { const c = cos(b.dir), s = sin(b.dir), dx = x - b.x, dy = y - b.y; return Math.abs(dx * c + dy * s) < b.len / 2 + 9 && Math.abs(dy * c - dx * s) < b.w / 2 + 2; })) { const Q = resample(P, 1.5), off = []; while (Q.length > 4 && L.water(...Q[Q.length - 1]) < 5) off.push(Q.pop()); if (off.length > 1 && L.water(...Q[Q.length - 1]) >= 5) { r.pts = Q; L.strip(off, r.w / 2 + 6.4, q => { D[q] = 255; O[q] &= ~OC.ROAD; }); for (const o of L.roads) if (o.pts.some(p => len(p[0] - x, p[1] - y) < 60)) paint(o); } }
    r.pts.reverse();
  }
}
// the track, when every road is there: it stops at the edge of a road that crosses it and at the water
export function track(L, { wagons = 0 } = {}) {
  const R = L.R, D = L.roadD, on = (x, y) => { const q = L.at(x, y); return q < 0 || D[q] < 134 || L.water(x, y) < 9; }; for (const r of L.rails || []) { const Q = resample(r.pts, 3.6); let run = []; const cross = () => { if (run.length < 9 && run.every(p => L.water(p[0], p[1]) >= 9)) for (const p of run) L.put('rail_cross', ...p); run = []; }; for (let i = 0; i < Q.length - 1; i++) { const [ax, ay] = Q[i], [bx, by] = Q[i + 1], x = (ax + bx) / 2, y = (ay + by) / 2, a = atan2(by - ay, bx - ax); if (on(ax, ay) || on(x, y) || on(bx, by)) { run.push([x, y, a]); continue; } cross(); L.put('rail_track', x, y, a); } cross(); // over a road it goes level with planks; along a road or at a river it has a gap
    for (let k = 0; k < wagons; k++) { let i = R.int(20, Q.length - 30); for (let e = R.int(1, 3); e > 0; e--, i += 4) { const [tx, ty] = tangent(Q, i), [x, y] = Q[i]; if (!L.near(x, y, 9) || [-6, -3, 0, 3, 6].some(d => { const q = L.at(x + tx * d, y + ty * d); return q < 0 || D[q] < 150 || L.water(x + tx * d, y + ty * d) < 12; })) break; L.rect(x, y, atan2(ty, tx), 6.2, 1.6, q => { L.occ[q] |= OC.OBJ; }); L.put('rail_wagon', x, y, atan2(ty, tx)); } } }
}
