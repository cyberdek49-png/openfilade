// Tools of the game modes: places and directions on the map, ways for attackers (asked from nav.js, answered some ticks later), units put on the field and taken off again.
// Everything works without vehicles.js and build.js too: then only men appear.
import { SQUADS, VEHICLES } from '../data/units.js';
import { INF, TRK, WHL } from '../nav.js';
import { clamp, sin, cos, atan2, len, wrap, PI, TAU } from '../gmath.js';

export const moverOf = card => SQUADS[card] ? INF : VEHICLES[card]?.cls === 'trk' ? TRK : WHL;
export const isAir = card => VEHICLES[card]?.cls === 'heli';
export const known = card => !!(SQUADS[card] || VEHICLES[card]);

// --- places ------------------------------------------------------------------------------------------------------------
export const home = (w, team) => w.map.starts[team] || w.map.starts[team % w.map.starts.length] || { x: w.map.size / 2, y: w.map.size / 2, ex: 0, ey: w.map.size / 2 };
// Direction from the start of a side to the middle of all the others
export function facing(w, team) { const h = home(w, team); let x = 0, y = 0, n = 0; w.teams.forEach((T, i) => { if (i === team) return; const s = home(w, i); x += s.x; y += s.y; n++; }); if (!n) { x = y = w.map.size / 2; n = 1; } return atan2(y / n - h.y, x / n - h.x); }
// Left, right, in front or behind, seen by a side that stands at h and looks along dir
export function sideOf(h, dir, x, y) { const a = wrap(atan2(y - h.y, x - h.x) - dir); return Math.abs(a) < .62 ? 'front' : Math.abs(a) > 2.3 ? 'behind' : a < 0 ? 'left' : 'right'; }
// Point where a ray from (x, y) leaves the map, `m` metres before the edge
export function edgeAt(w, x, y, a, m = 6) { const S = w.map.size, c = cos(a), s = sin(a), tx = c > 1e-6 ? (S - m - x) / c : c < -1e-6 ? (m - x) / c : 1e9, ty = s > 1e-6 ? (S - m - y) / s : s < -1e-6 ? (m - y) / s : 1e9, t = Math.max(0, Math.min(tx, ty)); return [clamp(x + c * t, m, S - m), clamp(y + s * t, m, S - m)]; }
export const edgeDist = (w, x, y) => Math.min(x, y, w.map.size - x, w.map.size - y);
// Label of the largest connected area for a kind of mover. Remembered for one tick only, so that a loaded game counts the same.
const AREA = new WeakMap();
export function mainArea(w, k) { let M = AREA.get(w.nav); if (!M || M.t !== w.tick) AREA.set(w.nav, M = { t: w.tick, m: [0, 0, 0] }); if (M.m[k]) return M.m[k]; const n = new Map(); for (const l of w.nav.comp[k]) if (l) n.set(l, (n.get(l) || 0) + 1); let b = 0, bn = 0; for (const [l, c] of n) if (c > bn) { bn = c; b = l; } return M.m[k] = b; }
export const areaAt = (w, x, y, k, R = 8) => { const c = w.nav.nearest(x, y, k, 0, R); return c < 0 ? 0 : w.nav.comp[k][c]; };
// Nearest point where such a mover can stand, inside the area `like` (0 = any)
export function stand(w, x, y, k, like = 0, R = 30) { const c = w.nav.nearest(clamp(x, 3, w.map.size - 3), clamp(y, 3, w.map.size - 3), k, like, R); return c < 0 ? null : w.nav.pt(c, k); }

// --- ways --------------------------------------------------------------------------------------------------------------
// ask() puts a question to the path finder; answer(w, q) gives the corners [[x, y], ...] once they are there, null if there is no way, undefined while it is still thinking. The question object is plain data and lies in the state of the mode.
export function ask(w, k, x0, y0, x1, y1) { const q = { isWay: 1, state: 1, id: w.nextId++, k, x: x0, y: y0, gx: x1, gy: y1, pts: undefined }; w.nav.request(q, k, [[x0, y0]], x1, y1); return q; }
export function listen(w) { for (const r of w.nav.done) if (r.owner.isWay) { const p = r.paths[0], q = r.owner; if (!p) { q.pts = null; continue; } q.pts = [[q.x, q.y]]; for (let i = 0; i < p.length; i += 2) q.pts.push([p[i], p[i + 1]]); } }
export const length = P => { let l = 0; for (let i = 1; i < P.length; i++) l += len(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return l; };
// The same line with a corner every `step` metres
export function even(P, step) { if (P.length < 2) return P.slice(); const L = length(P), n = Math.max(1, Math.round(L / step)), out = [P[0].slice()]; let i = 1, d = 0, x = P[0][0], y = P[0][1]; for (let k = 1; k < n; k++) { const want = L * k / n; while (i < P.length) { const s = len(P[i][0] - x, P[i][1] - y); if (d + s >= want) { const u = s ? (want - d) / s : 0; x += (P[i][0] - x) * u; y += (P[i][1] - y) * u; d = want; out.push([x, y]); break; } d += s; x = P[i][0]; y = P[i][1]; i++; } } out.push(P[P.length - 1].slice()); return out; }
// Part of a line from its start, `m` metres long
export function cut(P, m) { const out = [P[0].slice()]; let d = 0; for (let i = 1; i < P.length; i++) { const s = len(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (d + s >= m) { const u = s ? (m - d) / s : 0; out.push([P[i - 1][0] + (P[i][0] - P[i - 1][0]) * u, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * u]); return out; } d += s; out.push(P[i].slice()); } return out; }
export const round = P => P.map(p => [Math.round(p[0]), Math.round(p[1])]);

// --- units -------------------------------------------------------------------------------------------------------------
// Puts one card of the lists SQUADS / VEHICLES on the field. o = { vet, roles, fly (helicopter: already in the air) }. Returns the squad or vehicle, null if there is no such thing (yet).
export function put(w, pl, card, x, y, dir = 0, o = {}) {
  const S = w.map.size, k = moverOf(card), sq = SQUADS[card], D = VEHICLES[card]; if (!sq && (!D || !w.vehicles.create)) return null; x = clamp(x, 5, S - 5); y = clamp(y, 5, S - 5); if (!isAir(card)) { const p = stand(w, x, y, k, o.any ? 0 : mainArea(w, k)) || stand(w, x, y, k); if (p) [x, y] = p; }
  if (sq) { const q = w.squads_.create(pl, card, x, y, { dir, roles: o.roles || sq.roles, vet: Math.max(o.vet || 0, sq.vet || 0), spread: 1.35 }); if (o.st) q.st = o.st; return q; }
  const v = w.vehicles.create(pl, card, x, y, dir); if (!v) return null; if (o.vet) { v.rank = o.vet; v.xp = o.vet * 4; for (const s of v.crew) if (s.id !== undefined) { s.rank = o.vet; s.xp = o.vet * 4; } } if (o.hp && o.hp < 1) v.hp = Math.max(v.def.hp * .15, v.def.hp * o.hp);
  if (v.cls === 'heli' && o.fly && w.air) { w.air.order([v], { o: 'move', x: x + cos(dir) * 30, y: y + sin(dir) * 30, p: pl }); if (v.fly) { v.fly.m = 'air'; v.fly.rot = v.rot = 1; v.h = v.ph = w.air.hover ? w.air.hover(x, y) : v.h + 17; v.low = false; } } return v;
}
// Takes a unit off the field without a trace: nobody dies, nobody mourns. Only at the end of a tick or in a command.
export function takeOff(w, u) {
  if (!u || u.gone) return; const men = u.isSquad ? u.men.slice() : [...u.crew, ...u.riders].filter(s => s.id !== undefined); for (const s of men) drop(w, s); if (u.isSquad) fold(w, u);
  else { u.crew.length = u.riders.length = 0; if (u.line) u.line.length = 0; if (w.vehicles.remove) w.vehicles.remove(u); else { const i = w.veh.indexOf(u); if (i >= 0) w.veh.splice(i, 1); w.byId.delete(u.id); w.ev.push({ t: 'del', id: u.id }); } u.gone = 1; } w.sol = w.sol.filter(s => s.state !== 3);
}
function fold(w, q) { const i = w.squads.indexOf(q); w.nav.cancel(q); q.gone = 1; q.mv = null; q.order = null; q.queue.length = 0; if (i >= 0) w.squads.splice(i, 1); w.byId.delete(q.id); }
function drop(w, s) { w.nav.cancel(s); if (s.mode !== 2) w.squads_.leavePost(s); if (s.mode === 1 && w.grid.buildings[s.b]) w.grid.buildings[s.b].men--; s.state = 3; w.byId.delete(s.id); w.ev.push({ t: 'del', id: s.id }); const q = s.sq; if (!q) return; const i = q.men.indexOf(s); if (i >= 0) q.men.splice(i, 1); if (!q.men.length && !q.gone) fold(w, q); }
// Everything that lives off the field (a new round of search and destroy). The scars of the ground stay.
export function sweepField(w) { for (const v of w.veh.slice()) takeOff(w, v); for (const q of w.squads.slice()) takeOff(w, q); for (const s of w.sol.slice()) if (s.state < 2) drop(w, s); w.sol = w.sol.filter(s => s.state !== 3); for (const p of w.combat.list) w.ev.push({ t: 'gone', id: p.id, x: p.x, y: p.y, z: p.z }); w.combat.list.length = 0; w.combat.fires.length = 0; for (const f of ['pops', 'ghostQ']) if (Array.isArray(w.vehicles[f])) w.vehicles[f].length = 0; w.lists(); }
export const alive = (w, id) => { const u = w.byId.get(id); return u && !u.gone && !u.dead && (u.isVeh ? !u.empty : u.men.some(s => s.state < 2)) ? u : null; };
export const strength = u => u.isVeh ? 1 : u.fit.length;

// A battle group in its start zone: squads in rows with the front to the enemy, vehicles behind them. The players of the side share the cards in turn. at = other place (map edge). Returns [{ card, id, pl, n0 }]
export function muster(w, team, cards, { at, dir = facing(w, team), vet = 0, front = 12 } = {}) {
  const T = w.teams[team], P = T.players.filter(i => !w.players[i].out), S = at || home(w, team), c = cos(dir), s = sin(dir), out = []; if (!P.length) return out; const foot = [], cars = []; cards.forEach((card, i) => { if (known(card)) (SQUADS[card] ? foot : cars).push([card, P[i % P.length]]); });
  const row = (L, n, gap, u0, du) => L.forEach(([card, pl], i) => { const r = (i / n) | 0, m = Math.min(n, L.length - r * n), k = i % n - (m - 1) / 2, u = u0 - r * du, v = k * gap, x = S.x + c * u - s * v, y = S.y + s * u + c * v, q = put(w, pl, card, x, y, dir, { vet }); if (q) out.push({ card, id: q.id, pl, n0: q.isSquad ? q.men.length : 1 }); }); row(foot, 4, 14, front, 12); row(cars, 4, 12, front - 12 * Math.ceil(foot.length / 4) - 4, 13); return out;
}
// How many fit men or machines of a list are left, and how many there were
export function count(w, L) { let n = 0, n0 = 0; for (const u of L) { n0 += u.n0; const o = w.byId.get(u.id); if (o && !o.gone && !o.dead) n += o.isVeh ? (o.empty ? 0 : 1) : o.fit.length; } return [n, n0]; }
export { INF, TRK, WHL, PI, TAU };
// A finished fire trench along a line, as if somebody had dug it yesterday
export function trench(w, pl, pts, face, type = 'fire') { const T = w.trench; if (!T?.plan || !T.add) return 0; const p = T.plan(pl, type, 'zigzag', pts, { amp: .8, face }); let n = 0; for (const c of p.pcs || []) if (!c.s) { T.clearWay?.(c.p, p.w); T.carveSeg(T.add({ t: type, p: c.p, w: p.w, d: p.d, pl, team: w.players[pl].team }), 1); n++; } return n; }
