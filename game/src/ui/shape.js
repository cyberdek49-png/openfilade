// Where things are on the screen: smooth positions between two simulation ticks, projected outlines of men, vehicles, structures and houses. Used for picking (input.js) and for drawing on top (overlay.js).
// cam is a Camera (camera.js); a = game.alpha, 0..1 between the previous and the current tick.
import { CELL, STOREY, C_DOWN } from '../sim/bconst.js';
const TAU = Math.PI * 2, wrap = a => a - TAU * Math.round(a / TAU), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (e, a) => [e.px + (e.x - e.px) * a, e.py + (e.y - e.py) * a, e.ph + (e.h - e.ph) * a];
export const turnOf = (e, a) => e.pdir === undefined ? e.dir : e.pdir + wrap(e.dir - e.pdir) * a;
export const manH = s => s.state ? .35 : s.stance === 2 ? .45 : s.stance === 1 ? 1.2 : 1.75; // height of a man standing, kneeling, lying
// Height of structures for outlines and picking (metres above ground); everything not listed is knee to chest high
export const STR_H = { hq: 4.6, fob: 3.6, barracks: 3.8, factory: 6.4, research: 5.6, helipad: .5, medic: 3.4, outpost: 1.1, tunnel: 1.2, ied: .3, mgnest: 1.2, bunker: 1.7, pillbox: 2.2, sandbags: 1.1, twall: 3, wire: .9, mines: .1, hedgehogs: 1.3, camonet: 2.6, aagun: 2.8, tower: 7.4, dump: 1.2, silo: 3.2, dline: .7, tile: .1, charge: .3, aidpost: .1, tbarracks: .1 };

// Convex hull of screen points (monotone chain), counted around once
export function hull(P) { P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const n = P.length, H = []; if (n < 3) return P; const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); for (let i = 0; i < n; i++) { while (H.length > 1 && cr(H[H.length - 2], H[H.length - 1], P[i]) <= 0) H.pop(); H.push(P[i]); } const l = H.length + 1; for (let i = n - 2; i >= 0; i--) { while (H.length >= l && cr(H[H.length - 2], H[H.length - 1], P[i]) <= 0) H.pop(); H.push(P[i]); } H.pop(); return H; }
// Distance of a point to a convex outline: negative inside
export function hullDist(H, x, y) { let inside = false, d = 1e9; for (let i = 0, j = H.length - 1; i < H.length; j = i++) { const [ax, ay] = H[j], [bx, by] = H[i]; if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside; const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); d = Math.min(d, Math.hypot(x - ax - dx * t, y - ay - dy * t)); } return inside ? -d : d; }
export const segDist = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
// Four ground corners of a rectangle turned by dir: half length l along dir, half width w
export const rect = (x, y, dir, l, w) => { const c = Math.cos(dir), s = Math.sin(dir); return [[l, w], [-l, w], [-l, -w], [l, -w]].map(([a, b]) => [x + a * c - b * s, y + a * s + b * c]); };
export function boxHull(cam, x, y, h, dir, l, w, H) { const P = []; for (const [a, b] of rect(x, y, dir, l, w)) P.push(cam.project(a, b, h), cam.project(a, b, h + H)); return hull(P); }
export const vehBox = v => v.box || v.def.dims || [3, 1.3, 2.4];
export function vehHull(cam, v, a, grow = 0) { const [x, y, h] = lerp(v, a), [l, w, H] = vehBox(v); return boxHull(cam, x, y, h, turnOf(v, a), l + grow, w + grow, H + grow); }
// Who is on the way to a building site or a dig: M = id -> { d: metres still to go of the nearest one, v: 1 digger | 0 squad }, at(pl) = the diggers that would work for player pl: dig all of them, free those without work, held those that wait for a click because AUTO-BUILD is off
export function comers(w, team) {
  const M = new Map(), put = (id, d, v) => { const o = M.get(id); if (!o || d < o.d) M.set(id, { d, v }); }; const L = []; for (const v of w.veh) { if (!v.def.dig || v.team !== team || v.dead || v.empty) continue; L.push(v); if (v.job) put(v.job.id, Math.hypot(v.job.sx - v.x, v.job.sy - v.y) || 0, 1); }
  for (const q of w.squads) { const id = q.gone || q.team !== team ? 0 : q.work?.id || q.order?.t === 'work' && q.order.j; if (!id) continue; const s = w.byId.get(id); if (s?.isStr) { put(id, Math.max(0, s.dist(q.x, q.y)), 0); continue; } const p = w.trench?.plans.find(p => p.id === id); if (p) { let d = 1e9; for (const c of p.pcs) if (!c.s) d = Math.min(d, Math.hypot(c.x - q.x, c.y - q.y)); if (d < 1e9) put(id, d, 0); } } return { M, at: pl => { const N = { dig: 0, free: 0, held: 0 }; for (const v of L) if (v.pl === pl || w.players[pl]?.share) { if (v.hold && !v.job && !v.order) N.held++; else { N.dig++; if (!v.job && !v.order) N.free++; } } return N; } };
}
// Why men do not fire at what they were told to attack: 'armour' nothing they carry hurts it, 'ammo' the launchers are empty, 'min' nearer than the missile can be steered, 'range', 'line' nobody sees it, 'load'. '' = they fire, or are still on their way. Only reads
export function balks(w, q) {
  const o = q.order, E = o?.id && (o.t === 'attack' || o.t === 'assault') ? w.byId.get(o.id) : null; if (!E || !E.isVeh || E.dead || E.gone) return ''; const M = q.men.filter(s => !s.state && s.mode < 2); if (!M.length) return ''; const D = s => Math.hypot(E.x - s.x, E.y - s.y), can = (s, d) => w.inf.pickFor(s, E, d) >= 0, tube = s => s.w.some(a => a.W.kind === 'rocket' || a.W.kind === 'missile');
  if (!M.some(s => can(s, 20) || can(s, 60) || can(s, 100))) return M.some(s => s.w.some(a => (a.W.kind === 'rocket' || a.W.kind === 'missile') && a.mag + a.ammo <= 0)) ? 'ammo' : 'armour'; if (q.moving) return ''; const L = M.filter(s => can(s, D(s))); if (!L.length) return M.some(s => D(s) < 60 && can(s, 60) && !can(s, D(s))) ? 'min' : 'range';
  if (!L.some(s => w.inf.los(s, E) > .12)) return 'line'; const R = L.filter(tube); return R.length && R.every(s => s.rl > 0) ? 'load' : '';
}
export const strSize = s => s.def?.size || [4, 4];
export const strH = (s, map) => s.z ?? map.hAt(s.x, s.y);
export function strHull(cam, s, map, grow = 0) { const [l, w] = strSize(s), b = s.built ?? 1; return boxHull(cam, s.x, s.y, strH(s, map), s.dir || 0, l / 2 + grow, w / 2 + grow, Math.max(.3, (STR_H[s.kind] ?? 1.2) * (.25 + .75 * b)) + grow); }

// --- houses: made of cells, so an L-shaped block has an L-shaped outline ----------------------------------------------
const up = (b, i, j, s) => b.plan.room[i + b.cw * (j + b.cd * s)] > 0 && b.dc[i + b.cw * (j + b.cd * s)] < C_DOWN;
const roofUp = (b, i, j) => up(b, i, j, b.ns - 1) && b.dr[i + b.cw * j] < C_DOWN;
// Height of a pitched roof over the walls at a local point
export function roofAt(b, u, v) { const r = b.plan.roof; if (!r || r.kind === 'flat') return .35; const along = r.axis !== 'v', half = along ? b.hy : b.hx, t = Math.abs((along ? v : u) - half), p = r.pitch || .5; return r.kind === 'shed' ? p * half : Math.max(.2, p * (half + (r.over || 0) - t)); }
// Which storey does the sight line through this pixel meet first? cut = number of storeys drawn (undefined = whole house). Returns { s, i, j, z } with s = ns for the roof, or null.
export function houseHit(cam, b, px, py, cut) {
  const n = Math.min(cut ?? b.ns, b.ns), whole = cut === undefined || cut > b.ns, W = b.cw * CELL, D = b.cd * CELL, top = b.z0 + n * STOREY + (whole ? (b.plan.roof?.kind === 'flat' ? .4 : (b.plan.roof?.pitch || .5) * Math.max(b.hx, b.hy)) : 0);
  for (let z = top; z > b.z0; z -= .3) { const [x, y] = cam.plane(px, py, z), [u, v] = b.local(x, y); if (u < 0 || v < 0 || u >= W || v >= D) continue; const i = Math.floor(u / CELL), j = Math.floor(v / CELL), s = Math.floor((z - b.z0) / STOREY); if (s >= n) { if (whole && roofUp(b, i, j) && z - b.z0 - n * STOREY <= roofAt(b, u, v)) return { s: b.ns, i, j, z, x, y }; continue; } if (up(b, i, j, s)) return { s, i, j, z, x, y }; }
  return null;
}
export const houseTop = (b, s = b.ns) => { if (s < b.ns) return b.z0 + (s + 1) * STOREY; const r = b.plan.roof; return b.z0 + b.ns * STOREY + (!r || r.kind === 'flat' ? .4 : (r.pitch || .5) * (r.axis !== 'v' ? b.hy : b.hx)); };
// Screen outlines of all standing cells between two storeys (one convex piece per run of cells; draw them as one path)
export function houseParts(cam, b, s0 = 0, s1 = b.ns - 1, roof = true) {
  const out = []; for (let j = 0; j < b.cd; j++) for (let i = 0; i < b.cw; i++) { let lo = -1, hi = -1; for (let s = s0; s <= s1 && s < b.ns; s++) if (up(b, i, j, s)) { if (lo < 0) lo = s; hi = s; } if (lo < 0) continue; const z0 = b.z0 + lo * STOREY, zr = roof && hi === b.ns - 1 && roofUp(b, i, j), P = []; for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const u = (i + a) * CELL, v = (j + c) * CELL, [x, y] = b.world(u, v); P.push(cam.project(x, y, z0), cam.project(x, y, b.z0 + (hi + 1) * STOREY + (zr ? roofAt(b, u, v) : 0))); } if (zr && b.plan.roof && b.plan.roof.kind !== 'flat') { const [x, y] = b.world((i + .5) * CELL, (j + .5) * CELL); P.push(cam.project(x, y, b.z0 + (hi + 1) * STOREY + roofAt(b, (i + .5) * CELL, (j + .5) * CELL))); } out.push(hull(P)); } return out;
}
// Screen box around a house: [x0, y0, x1, y1]
export function houseBox(cam, b, s1 = b.ns) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const t = houseTop(b, s1); for (const [u, v] of [[0, 0], [b.hx * 2, 0], [b.hx * 2, b.hy * 2], [0, b.hy * 2]]) { const [x, y] = b.world(u, v); for (const z of [b.z0, t]) { const [a, c] = cam.project(x, y, z); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, c); y1 = Math.max(y1, c); } } return [x0, y0, x1, y1]; }
