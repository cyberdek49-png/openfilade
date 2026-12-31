// Bases and defences: where something may stand and what it costs, how it rises, burns, falls and changes hands, the guns on its posts, mines, the silo. World module; owns w.str.
// Helpers made here and stepped by the world like every other module: works.js (who builds, digs, repairs), training.js (queues, prices, off-map support), economy.js (lorries, income), and trench.js, supply.js, tunnels.js if they are not loaded yet.
//
// COMMANDS {p, c, ...}
//   build {kind, x, y, dir, at: [[x, y], ...], ids}   without dir it faces the enemy. at = middles of the sections of a line (wire, walls, mines, sandbags, tank traps, defence line) or tiles of a tunnel; or x2, y2 for a straight line. ids = diggers or squads that shall do it. dir = front of the thing
//   sell {id | ids}       a plan nobody has begun: all of the price back, at once. A finished one: taken down at once by its own people, half of the price (tower: all) times what is left of it
//   pulldown {ids}        the same as work for diggers and soldiers: structures, line pieces, trench pieces. Order 'pulldown' {s} sends a squad to do it
//   pausebuild {id, v}    repair {ids}  repair now (diggers and engineers do it by themselves when it is quiet)     blow {id}  roadside bomb
//   training.js: train, cancel, rally, buystrike      outpost.js: people for an outpost, staff(s, kind) -> {n, max}      economy.js: give      trench.js: dig, digundo, digcancel, undig      works.js: work
// FUNCTIONS FOR UI AND AI (change nothing)
//   legal(pl, kind, x, y, dir, path) -> {ok, why, snap: {x, y, dir}, value (supply per delivery), road: [[x, y], ...]}    why = far near block steep water road edge enemy house trench unit need limit notyet
//   price(pl, kind)   offer(pl, card) -> {ok, why, need, lock, cost}   locked(pl, card) -> null or reason   zones(pl, kind) -> [{x, y, r, k: 'in' | 'out'}]   strikeLegal / dropLegal(pl, kind, x, y)   spot(pl, kind, x, y, R, dir) -> {x, y, dir} or null
// FOR OTHER MODULES
//   place(pl, kind, x, y, dir, done | {done, cost})   damage(s, points, shot, x, y)   charge(pl, n)  refund(pl, n)  instant   clearStatic(i)   assign(ids, jobId, pl)   scatter(pl, x, y, dir) one mine from the air   netAt(x, y, team)
// EVENTS
//   plan {id, pl, k: 'build', kind}  unplan {id}  began {id, kind}  built {id, pl, kind}  sdmg {id, k: 1 | 2} below 66 % / 33 %  sdead {id, kind, pl, team, by, x, y, z, dir, how}  floor {id, fl, x, y, z, hx, hy, dir, str: 1 | b} one storey of a structure (str) or of house number b comes down, top first
//   pulled {id, kind, pl, n, x, y, hx, hy, dir} dust of a demolition  capture {id, team, pl, from}  cap {id, team} somebody is taking it  flat {x0, y0, x1, y1} the ground was levelled (map.H)  mine {x, y, id}  silo {k: 'arm' | 'ready' | 'stop' | 'lost', id, pl, team, T}  research {pl}
// STATE of a structure: structure.js. P.has[kind] = how many finished ones of a kind the player owns (vehicles that unlock things too), P.disc = barracks + factories (2 % off everything each), P.strikes / P.drops = off-map support that is ready.
import { NEAR } from './near.js';
import { Structure, LAYOUT, overlap } from './structure.js';
import { STRUCTURES } from './data/units.js';
import { WEAPONS } from './data/weapons.js';
import { STATICS } from './statics.js';
import { Works } from './works.js';
import { Training } from './training.js';
import { Economy } from './economy.js';
import { campOf } from './camps.js';
import { Trench, TNUM } from './trench.js';
import { Supply } from './supply.js';
import { Tunnels } from './tunnels.js';
import { OUTPOST } from './outpost.js';
import { F_INF, F_VEH, F_WHL, F_WATER, F_DEEP, F_WIRE, F_BLD, F_DECK } from './grid.js';
import { INF, TRK, WHL } from './nav.js';
import { clamp, smooth, sin, cos, atan2, sqrt, len, wrap, PI } from './gmath.js';
const MINE_MEN = { ...WEAPONS.mine, blast: [150, 1.5, 4.4], crater: .6 }; // what a man sets off is the small mine of the section, vehicles meet the big one
const DT = .05, KEEP = F_WATER | F_DEEP | F_WIRE | F_BLD | F_DECK, CK = 16, MEMO = new WeakMap(), NO = why => ({ ok: false, why });
// Metres: buildings stand this close to an own base; an outpost can be tied to a base over this distance; ground a base keeps free of enemies; a new headquarters may stand closer to the own forward bases than they to each other
export const ZONE = 54, LINK = 150, FOE_BASE = 120, FOE_POST = 80, HQ_ROOM = 72, CAP_BASE = 30, CAP_HOUSE = 15, CAP_POST = 4;
// Ground in front of gates and doors that stays open: [forward, half length, half width]
const LANE = { hq: [[18.4, 3.3, 3.1], [-18.2, 3.1, 2.9]], fob: [[14.4, 3.3, 2.9]], factory: [[13.4, 3.3, 3.4]], silo: [[12.8, 2.7, 2.8]], medic: [[8.6, 2, 2]], barracks: [[9.4, 1.3, 1.6]] };
// Things that lean on a trench: [how near the pointer must be, how far their middle stands in front of the middle of the trench]
const SNAP = { bunker: [4.5, 2.7], mgnest: [3.6, 1.9], dump: [4.4, -3.35] };
// A machine gun beside a trench digs itself in: a round pit with a short way into the trench
const NESTPIT = [['pit', 2.7, 1.15, [[-.35, 0], [.35, 0]]], ['comm', 1.3, 1.3, [[-.6, 0], [-1.9, 0]]]];
const STOREYS = { tower: 2, factory: 2, silo: 2 }, FALL = 8, WALL = 3.1; // storeys that come down one after the other, every 8 ticks; height of a blast wall
const cookoff = { hq: 5, fob: 4, factory: 2, dump: 3, silo: 5, aagun: 1, helipad: 2 };
// Room two structures need between them in metres (negative: they may overlap that far), null = never in each other's way
const gap = (k, D, j, E) => { const a = D.size[0], b = E.size[0]; if (k === 'camonet' || j === 'camonet') return k === j ? -.3 : a > 8 && k !== 'outpost' || b > 8 && j !== 'outpost' ? -.5 : null; if (D.line && E.line) return -(Math.max(a, b) / 2 + .06); if (D.line || E.line) return -.15; return D.tab === 'base' && E.tab === 'base' ? 2.2 : .3; };

export class Build {
  constructor(w) {
    this.w = w; w.build = this; this.cells = new Map(); this.mineAt = new Map(); this.fuses = []; this.fall = []; this.off = w.rules.mode === 'squads' || w.rules.mode === 'sd' ? 1 : 0; const S = w.map.size; this.apart = clamp(S * .16, 98, 184); this.maxBases = S < 700 ? 4 : S < 1000 ? 5 : 6;
    if (w.map.H0) w.map.H.set(w.map.H0); else w.map.H0 = w.map.H.slice(); // a map that is played again gets its old ground back
    for (const P of w.players) { P.has ||= {}; P.disc = 0; P.strikes ||= {}; P.drops ||= {}; }
    if (!w.mods.includes(w.medical)) w.mods.push(w.medical); w.mods.push(new Works(w, this), new Training(w, this), new Economy(w, this)); const C = w.cmds, mine = (w, c, fn) => { for (const s of w.mine({ p: c.p, ids: c.ids || [c.id] })) if (s.isStr) fn(s); };
    C.build = (w, c) => w.build.cmdBuild(c); C.sell = (w, c) => mine(w, c, s => w.build.sell(s, c.p)); C.pausebuild = (w, c) => mine(w, c, s => { s.paused = c.v === undefined ? s.paused ? 0 : 1 : c.v ? 1 : 0; });
    C.repair = (w, c) => mine(w, c, s => { s.fix = 1; }); C.blow = (w, c) => mine(w, c, s => { if (s.kind === 'ied' && s.built >= 1) w.build.blowUp(s); else if (s.kind === 'charge') w.tunnels.blow(s); });
    C.pulldown = (w, c) => { let n = 0; mine(w, c, s => { if (!s.began) w.build.sell(s, c.p); else if (w.build.mayGo(s, c.p)) { s.pull = s.pull ? 0 : 1; s.pullT = w.tick; } n++; }); for (const id of c.ids || [c.id]) { const g = w.trench.byId.get(id); if (g && g.team === w.players[c.p].team && !g.str && !(g.lk && !(w.byId.get(g.lk)?.gone ?? 1))) { g.fill = g.fill ? 0 : 1; g.done = 0; n++; } } if (!n) w.note(c.p, 'nothing', null); if (w.build.instant) for (const s of w.str) if (s.pull && !s.gone) w.build.raze(s); };
    w.acts.postin = (s, A) => w.build.climb(s, A); w.acts.climbdown = (s, A) => w.build.climbDown(s, A);
  }
  get instant() { return !!this.w.rules.sandbox?.instant; }
  get free() { return !!this.w.rules.sandbox?.free; }
  // Everything that stands at the start: a headquarters per player with its guard, one rifle squad, one digger
  start() {
    const w = this.w, M = w.mods, R = w.rules, D = R.defend; if (!w.trench) M.push(new Trench(w)); if (!w.tunnels) M.push(new Tunnels(w)); if (!w.supply) M.push(new Supply(w)); if (this.off) return;
    for (const T of w.teams) { const S = w.map.starts[T.i]; if (!S || w.game.bare?.(T.i) || D && D.team !== undefined && D.team !== T.i) continue; const C = w.eco.camps?.[T.i], n = T.players.length; T.players.forEach((pl, k) => { const c = C ? campOf(k, n, C.length) : 0, at = C ? !k || campOf(k - 1, n, C.length) !== c ? C[c] : this.campSite(T.i, C[c], k) : k ? this.campSite(T.i, S, k) : S; if (!at) return; const b = w.enemyBase(T.i, at.x, at.y), dir = Math.round((b ? atan2(b.y - at.y, b.x - at.x) : 0) / (PI / 2)) * PI / 2, h = this.place(pl, 'hq', at.x, at.y, dir, { done: 1 }); this.crewStart(pl, h); if (D && D.fob && D.fob !== 'none') { const r = D.fob === 'far' ? 190 : 118, p = this.spot(pl, 'fob', at.x + cos(dir) * r, at.y + sin(dir) * r, 60, dir, 1); if (p) this.place(pl, 'fob', p.x, p.y, p.dir, { done: 1 }); } }); }
    w.game.bases = true; this.tally();
  }
  crewStart(pl, h) {
    const w = this.w, c = h.c, s = h.s, at = (u, v) => [h.x + c * u - s * v, h.y + s * u + c * v]; this.guardFor(h, 1); let [x, y] = at(27, -7); w.squads_.create(pl, 'rifle', x, y, { dir: h.dir, roles: w.training.roles(pl, 'rifle') }); if (!w.vehicles.create) return; [x, y] = at(8, 21.5); /* beside the wall, not in front of the gate: lorries pass there */ const q = w.nav.nearest(x, y, TRK, 0, 10); if (q >= 0) [x, y] = w.nav.pt(q, TRK); w.vehicles.create(pl, 'digger', x, y, h.dir);
  }
  guardFor(h, now = 0) { const w = this.w, [x, y] = h.world(8, 1), g = w.squads_.create(h.pl, 'hqguard', x, y, { dir: h.dir }); h.guard = g.id; g.guard = 1; this.rest(h, g, now); }
  // A headquarters that was lost and built again has its guard like the first one, and a mode that is decided by headquarters (modes/front.js, defend.js) counts it
  founded(h) { this.guardFor(h); const m = this.w.game.m, L = m?.hq; if (Array.isArray(L) && (m.team ?? h.team) === h.team && !L.some(o => o.id === h.id)) L.push({ id: h.id, team: h.team, k: 0, foe: 0 }); }
  // The guard stands in the open yard. When enemies come in sight or it is shot at it mans the walls, half a minute after the last alarm it comes back. An order of the player ends that: from then on it is a squad like any other.
  rest(h, q, now = 0) {
    const S = this.w.squads_, L = LAYOUT[h.kind].guard, free = (x, y) => { if (S.free(x, y)) return [x, y]; const c = this.w.nav.nearest(x, y, INF, 0, 3); return c < 0 ? null : this.w.nav.pt(c, INF); }; if (!L) return; q.fit.forEach((s, i) => { const [u, v, a] = L[i % L.length], p = free(...h.world(u, v)), dir = h.dir + a; if (!p) return; if (now) { s.x = s.px = p[0]; s.y = s.py = p[1]; this.w.moved(s); s.dir = s.pdir = s.aim = s.paim = dir; s.goal = S.here(s, dir); } else S.send(s, { x: p[0], y: p[1], dir, cover: 0 }); });
  }
  guards() {
    const w = this.w, t = w.tick; for (const h of w.str) { if (!h.guard || h.gone) continue; const q = w.byId.get(h.guard); if (!q || q.gone || !q.guard || q.order && !q.order.auto) { if (q) q.guard = 0; h.guard = 0; continue; } if (!q.fit.length) continue; const alarm = t - q.under < 60 || t - q.contact < 60 || w.works.danger(h.team, h.x, h.y, 130); if (alarm) q.alarmT = t; if (q.guard === 1 && alarm) { q.guard = 2; w.squads_.give(q, { t: 'man', s: h.id, auto: 1 }); } else if (q.guard === 2 && !q.order && t - q.alarmT > 600) { q.guard = 1; this.rest(h, q); } }
  }
  // A second, third, fourth headquarters of a team: beside or behind the first, out of its way, on good ground that a lorry can reach
  campSite(team, S, k) {
    const w = this.w, D = STRUCTURES.hq, P = w.players[w.teams[team].players[k]], b = w.enemyBase(team, S.x, S.y), f = b ? atan2(b.y - S.y, b.x - S.x) : 0, home = w.nav.comp[WHL][w.nav.nearest(S.x, S.y, WHL, 0, 14)]; let best = null, bs = 1e9; for (let r = 62; r <= 136; r += 9) for (let i = 0; i < 28; i++) { const a = f + (i / 28) * 2 * PI, x = S.x + cos(a) * r, y = S.y + sin(a) * r; let bad = 0; for (const s of w.str) if (s.def.base && !s.gone && len(s.x - x, s.y - y) < (s.team === team ? 60 : this.apart)) { bad = 1; break; } if (bad) continue; w.map.starts.forEach((o, i) => { if (i !== team && len(o.x - x, o.y - y) < this.apart) bad = 1; }); if (bad || this.ground(D, 'hq', x, y, 0, null, 3.4)) continue; const q = w.nav.nearest(x, y, WHL, home, 10); if (q < 0) continue; const v = r + Math.abs(wrap(a - f)) * -9 + (Math.abs(cos(a - f)) > .8 ? 12 : 0); if (v < bs) { bs = v; best = { x, y }; } } return best || { x: S.x + 62, y: S.y };
  }

  // --- the list of structures by place -------------------------------------------------------------------------------
  put(s) { const k = Math.floor(s.y / CK) * 512 + Math.floor(s.x / CK), L = this.cells.get(k); if (L) L.push(s); else this.cells.set(k, [s]); }
  take(s) { const L = this.cells.get(Math.floor(s.y / CK) * 512 + Math.floor(s.x / CK)), i = L ? L.indexOf(s) : -1; if (i >= 0) L.splice(i, 1); }
  around(x, y, r, fn) { const R = r + 15.5, i0 = Math.floor((x - R) / CK), i1 = Math.floor((x + R) / CK), j0 = Math.floor((y - R) / CK), j1 = Math.floor((y + R) / CK); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const L = this.cells.get(j * 512 + i); if (L) for (const s of L) if (!s.gone) fn(s); } }
  // The structure whose wall stands at a point (bullets, combat.js)
  at(x, y) { let b = null, bd = .75; this.around(x, y, 1, s => { if (!s.tiles.length || LAYOUT[s.kind].wire) return; const d = s.dist(x, y); if (d < bd) { bd = d; b = s; } }); return b; }
  bases(pl) { let n = 0; for (const s of this.w.str) if (s.pl === pl && !s.gone && s.def.base) n++; return n; }
  // Nearest finished base of a player (all = of his team) and its distance
  base(pl, x, y, all = 0) { let b = null, bd = 1e9; const t = this.w.players[pl].team; for (const s of this.w.str) if (!s.gone && s.built >= 1 && s.def.base && (all ? s.team === t : s.pl === pl)) { const d = len(s.x - x, s.y - y); if (d < bd) { bd = d; b = s; } } return b ? [b, bd] : null; }

  // --- may it stand here? --------------------------------------------------------------------------------------------
  legal(pl, kind, x, y, dir = 0, path = null) {
    const w = this.w, D = STRUCTURES[kind], P = w.players[pl]; if (!D || !P || !Number.isFinite(x + y + dir)) return NO('notyet'); const b = this.bar(pl, kind) || w.game.bar?.(P, kind, x, y); if (b) return NO(b); if (D.under) return w.tunnels.legal(pl, kind, x, y, dir, path); if (kind === 'dline') { const r = w.trench.bad(x, y, 1.65); return r ? NO(r) : { ok: true, why: '' }; }
    const s = this.snap(P.team, kind, x, y, dir), X = s ? s.x : x, Y = s ? s.y : y, A = s ? s.dir : dir, why = this.range(P, D, kind, X, Y) || this.ground(D, kind, X, Y, A, s) || this.clash(P, D, kind, X, Y, A, s); if (why) return { ok: false, why, snap: s || undefined }; const r = { ok: true, why: '', snap: s || undefined };
    if (D.base) { const E = this.w.eco; r.value = E.value(pl, X, Y); Object.defineProperty(r, 'road', { enumerable: true, get: () => E.route(P.team, X, Y) }); } return r;
  }
  // Reasons that are the same for every spot. The green tint on the ground asks for thousands of spots in one frame.
  bar(pl, kind) { const w = this.w; let M = MEMO.get(w); if (!M || M.t !== w.tick) MEMO.set(w, M = { t: w.tick, m: new Map() }); const k = pl + kind; let r = M.m.get(k); if (r === undefined) M.m.set(k, r = this.barred(pl, kind)); return r; }
  barred(pl, kind) { const D = STRUCTURES[kind], P = this.w.players[pl]; if (this.off || !D.side.includes(P.faction) || D.hidden && kind !== 'hq') return 'notyet'; if (kind === 'hq') return this.w.str.some(s => s.pl === pl && s.kind === 'hq' && !s.gone) ? 'limit' : ''; if (!this.w.rules.sandbox?.tech && this.w.training.need(pl, kind)) return 'need'; if (D.base && this.bases(pl) >= this.maxBases || D.unique && this.w.str.some(s => s.pl === pl && s.kind === kind && !s.gone)) return 'limit'; return ''; }
  room(kind) { return kind === 'hq' ? Math.min(HQ_ROOM, this.apart) : this.apart; }
  // Distances to own and enemy bases
  range(P, D, kind, x, y) {
    const w = this.w, t = P.team; if (D.base) { const R = this.room(kind); for (const s of w.str) if (!s.gone && s.def.base) { const d = len(s.x - x, s.y - y); if (s.team === t ? d < R : d < FOE_BASE && (s.kind === 'hq' || w.knows(t, s))) return s.team === t ? 'near' : 'enemy'; } return ''; }
    if (kind === 'outpost') { for (const s of w.str) if (!s.gone && s.team !== t && s.def.base && len(s.x - x, s.y - y) < FOE_POST && (s.kind === 'hq' || w.knows(t, s))) return 'enemy'; const b = this.base(P.i, x, y, 1); return b && b[1] < LINK || w.trench.linkedNear?.(t, x, y, 60) ? '' : 'far'; }
    if (D.tab === 'base') { const b = this.base(P.i, x, y); return b && b[1] <= ZONE ? '' : 'far'; } for (const s of w.str) if (!s.gone && s.team !== t && s.def.base && len(s.x - x, s.y - y) < 42 && w.knows(t, s)) return 'enemy'; return '';
  }
  // Water, houses, rocks, roads, trenches, slope under the footprint
  ground(D, kind, x, y, dir, snap, slope = 0) {
    const w = this.w, m = w.map, g = w.grid, e = w.earth, hx = D.size[0] / 2, hy = D.size[1] / 2, c = cos(dir), s = sin(dir), ex = Math.abs(c) * hx + Math.abs(s) * hy + 3, ey = Math.abs(s) * hx + Math.abs(c) * hy + 3, S = m.size, N2 = m.N2; if (x < ex || y < ey || x > S - ex || y > S - ey) return 'edge';
    const st = hx > 3.4 ? 1.2 : .6, nu = Math.ceil(2 * hx / st), nv = Math.ceil(2 * hy / st), net = kind === 'camonet', road = !D.line && !net && kind !== 'ied', tr = net || snap?.tr; let lo = 1e9, hi = -1e9; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = 2 * hx * i / nu - hx, v = 2 * hy * j / nv - hy, X = x + u * c - v * s, Y = y + u * s + v * c, q = g.idx(X, Y), f = g.t[q]; if (f) { if (f & (F_WATER | F_DEEP)) return 'water'; if (f & F_BLD) return 'house'; if (f & F_DECK) return 'road'; const o = g.obj[q]; if (o >= 0 && g.alive[o]) { const K = STATICS[m.statics.k[o]]; if (K.cls === 'rock' && K.hp > 400 || K.hp >= 400) return 'block'; } } if (g.blk && (g.rock(q) || m.roof && (D.tab === 'base' || D.sight > 90) && m.roofAt(X, Y))) return 'block'; if (!tr && e.sdf[q] < 128) return 'trench'; if (road && m.roadD[clamp((Y / 1.2) | 0, 0, N2 - 1) * N2 + clamp((X / 1.2) | 0, 0, N2 - 1)] < 128) return 'road'; const h = m.hAt(X, Y); if (h < lo) lo = h; if (h > hi) hi = h; } return hi - lo > (slope || (D.line ? 1.7 : 1.15 + D.size[0] * .05)) ? 'steep' : '';
  }
  // Other structures, gates that must stay open, enemies standing there
  clash(P, D, kind, x, y, dir, snap) {
    const w = this.w, hx = D.size[0] / 2, hy = D.size[1] / 2, R = sqrt(hx * hx + hy * hy), own = LANE[kind]; let why = '';
    this.around(x, y, R + 6, t => {
      if (why || snap?.on && t.id === snap.on) return; const E = t.def; if (E.under || t.on && !(D.line)) return; const foe = t.team !== P.team; if (foe && !w.knows(P.team, t)) return; const m = gap(kind, D, t.kind, E); if (m !== null && overlap(t.x, t.y, t.dir, t.hx, t.hy, x, y, dir, hx, hy, m) > 0) { why = foe ? 'enemy' : 'block'; return; }
      if (kind !== 'camonet' && LANE[t.kind]) for (const [u, a, b] of LANE[t.kind]) if (overlap(t.x + t.c * u, t.y + t.s * u, t.dir, a, b, x, y, dir, hx, hy) > 0) why = 'block'; if (own && t.kind !== 'camonet') for (const [u, a, b] of own) if (overlap(x + cos(dir) * u, y + sin(dir) * u, dir, a, b, t.x, t.y, t.dir, t.hx, t.hy) > 0) why = 'block'; }); if (why) return why;
    const c = cos(dir), s = sin(dir), r = R + 2; for (const e of w.foes[P.team].sol) if (e.seen[P.team] > w.tick && Math.abs(e.x - x) < r && Math.abs(e.y - y) < r) { const u = (e.x - x) * c + (e.y - y) * s, v = -(e.x - x) * s + (e.y - y) * c; if (Math.abs(u) < hx + .6 && Math.abs(v) < hy + .6) return 'unit'; } for (const e of w.foes[P.team].veh) if (e.seen[P.team] > w.tick && len(e.x - x, e.y - y) < R + e.rad * .7) return 'unit'; return '';
  }
  // Where the thing really goes: bunkers, machine guns and dumps lean on a trench, a second blast wall on top of the first, headquarters stand square to the map
  snap(team, kind, x, y, dir) {
    if (kind === 'hq') return { x, y, dir: Math.round(dir / (PI / 2)) * PI / 2 }; if (kind === 'twall') { let b = null, bd = 1.3; this.around(x, y, 2, t => { if (t.kind !== 'twall' || t.team !== team || t.on || t.up2) return; const d = len(t.x - x, t.y - y); if (d < bd) { bd = d; b = t; } }); return b ? { x: b.x, y: b.y, dir: b.dir, on: b.id } : null; } const F = SNAP[kind]; if (!F) return null;
    let bd = F[0], px = 0, py = 0, a = 0, ok = 0; for (const s of this.w.trench.near(x, y, F[0])) { if (s.fill || s.str || s.st > 1 || s.t === 'tank' || s.t === 'dugout' || s.t === 'pit') continue; for (let k = 1; k < s.p.length; k++) { const [ax, ay] = s.p[k - 1], dx = s.p[k][0] - ax, dy = s.p[k][1] - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = len(ax + dx * t - x, ay + dy * t - y); if (d < bd) { bd = d; px = ax + dx * t; py = ay + dy * t; a = atan2(s.p[s.p.length - 1][1] - s.p[0][1], s.p[s.p.length - 1][0] - s.p[0][0]); ok = 1; } } } if (!ok) return null; a += PI / 2; if (cos(a - dir) < 0) a += PI; a = wrap(a); return { x: px + cos(a) * F[1], y: py + sin(a) * F[1], dir: a, tr: 1 };
  }
  // Circles for the map: where the thing may stand ('in') and where not ('out')
  zones(pl, kind) { const w = this.w, D = STRUCTURES[kind], P = w.players[pl], out = []; if (!D || !P) return out; for (const s of w.str) { if (s.gone || !s.def.base) continue; const own = s.team === P.team; if (D.base) { if (own) out.push({ x: s.x, y: s.y, r: this.room(kind), k: 'out' }); else if (s.kind === 'hq' || w.knows(P.team, s)) out.push({ x: s.x, y: s.y, r: FOE_BASE, k: 'out' }); } else if (kind === 'outpost') { if (own && s.built >= 1) out.push({ x: s.x, y: s.y, r: LINK, k: 'in' }); } else if (D.tab === 'base' && s.pl === pl && s.built >= 1) out.push({ x: s.x, y: s.y, r: ZONE, k: 'in' }); } return out; }
  strikeLegal(pl, k, x, y) { const A = this.w.air; return A?.strikeOk ? A.strikeOk(pl, k, x, y) : { ok: true, why: '' }; }
  dropLegal(pl, k, x, y) { const A = this.w.air; return A?.dropOk ? A.dropOk(pl, x, y) : { ok: true, why: '' }; }
  // A good spot near a point, for the AI and for bases that stand from the start. any = distance rules do not count
  spot(pl, kind, x, y, R = 40, dir = 0, any = 0) { const D = STRUCTURES[kind], P = this.w.players[pl], S = this.w.map.size; for (let r = 0; r <= R; r += 3.5) { const n = r ? Math.ceil(r * 1.6) : 1; for (let i = 0; i < n; i++) { const a = dir + ((i + 1) >> 1) * (i & 1 ? 1 : -1) * (2 * PI / n), X = clamp(x + cos(a) * r, 5, S - 5), Y = clamp(y + sin(a) * r, 5, S - 5), l = any ? { ok: !(this.ground(D, kind, X, Y, dir, null) || this.clash(P, D, kind, X, Y, dir, null)) } : this.legal(pl, kind, X, Y, dir); if (l.ok) return { x: l.snap ? l.snap.x : X, y: l.snap ? l.snap.y : Y, dir: l.snap ? l.snap.dir : dir }; } } return null; }
  price(pl, kind) { return this.w.training.price(pl, kind); }
  offer(pl, card) { return this.w.training.offer(pl, card); }
  locked(pl, card) { const o = this.offer(pl, card); return o.ok ? null : o.need ? 'need' : o.why || 'limit'; }
  value(pl, x, y) { return this.w.eco.value(pl, x, y); }
  charge(pl, n) { return n <= 0 || this.w.pay(pl, n); }
  refund(pl, n) { const P = this.w.players[pl]; if (!P || !(n > 0)) return; n = Math.round(n); P.supply += n; P.stat.spent -= n; }

  // --- placing -------------------------------------------------------------------------------------------------------
  cmdBuild(c) {
    const w = this.w, D = STRUCTURES[c.kind], pl = c.p; if (!D) return; let at = Array.isArray(c.at) ? c.at.slice(0, 130).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) : null; const q = at?.[0] || [c.x, c.y]; if (!Number.isFinite(q[0] + q[1])) return; const foe = Number.isFinite(c.dir) ? null : w.enemyBase(w.players[pl].team, q[0], q[1]), dir = Number.isFinite(c.dir) ? c.dir : foe ? atan2(foe.y - q[1], foe.x - q[0]) : 0; let a = dir;
    if (!at && D.line && Number.isFinite(c.x2 + c.y2)) { const L = len(c.x2 - c.x, c.y2 - c.y), n = clamp(Math.round(L / D.size[1]), 1, 60), u = atan2(c.y2 - c.y, c.x2 - c.x); at = []; for (let i = 0; i < n; i++) at.push([c.x + cos(u) * D.size[1] * (i + .5), c.y + sin(u) * D.size[1] * (i + .5)]); if (c.dir === undefined || Math.abs(cos(u - dir)) > .5) { a = u - PI / 2; const b = w.enemyBase(w.players[pl].team, c.x, c.y); if (b && cos(atan2(b.y - c.y, b.x - c.x) - a) < 0) a += PI; } } at ||= [[c.x, c.y]];
    if (D.under) { w.tunnels.order(c, at, a); return; } if (c.kind === 'dline') { this.defenceLine(c, at, a); return; } const ids = []; let why = '';
    for (const [x, y] of at) { const r = this.legal(pl, c.kind, x, y, a); if (!r.ok) { why ||= r.why; continue; } const n = this.price(pl, c.kind); if (!this.charge(pl, n)) { why ||= 'poor'; break; } const s = r.snap, t = this.place(pl, c.kind, s ? s.x : x, s ? s.y : y, s ? s.dir : a, { cost: n, on: s?.on, tr: s?.tr }); ids.push(t.id); }
    if (!ids.length) { w.note(pl, why || 'block', { x: at[0]?.[0], y: at[0]?.[1] }); return; } if (c.ids?.length) this.assign(c.ids, ids[0], pl);
  }
  // One stroke, a whole position: a zigzag fire trench and a belt of wire 9 m in front of it
  defenceLine(c, at, a) {
    const w = this.w, pl = c.p, n = this.price(pl, 'dline'), good = at.filter(p => this.legal(pl, 'dline', p[0], p[1], a).ok); if (this.bar(pl, 'dline')) return; if (!good.length) { w.note(pl, 'block', { x: at[0][0], y: at[0][1] }); return; } const k = n ? Math.min(good.length, Math.floor(w.players[pl].supply / n)) : good.length; if (!k) { w.note(pl, 'poor', null); return; } const L = good.slice(0, k), ux = -sin(a), uy = cos(a), f = L.length > 1 && (L[1][0] - L[0][0]) * ux + (L[1][1] - L[0][1]) * uy < 0 ? -1 : 1, z = L[L.length - 1], pts = [[L[0][0] - ux * 1.8 * f, L[0][1] - uy * 1.8 * f], ...L, [z[0] + ux * 1.8 * f, z[1] + uy * 1.8 * f]], T = w.trench.plan(pl, 'fire', 'zigzag', pts, { amp: .8, face: a });
    if (!T.ok) { w.note(pl, T.why, { x: L[0][0], y: L[0][1] }); return; } this.charge(pl, n * k); const p = w.trench.order(pl, T, c.ids); if (w.trench.plans.includes(p)) { p.cost = p.paid = Math.round(n * k * .5); } for (const [x, y] of L) { const X = x + cos(a) * 9, Y = y + sin(a) * 9; if (this.legal(pl, 'wire', X, Y, a).ok) this.place(pl, 'wire', X, Y, a, { cost: Math.round(n * .5) }); }
  }
  place(pl, kind, x, y, dir = 0, o = {}) {
    const w = this.w, s = new Structure(w, pl, kind, x, y, wrap(dir)); if (o === 1 || o === true) o = { done: 1 }; s.cost = o.cost || 0; if (o.tr) s.tr = 1; if (o.on) { const b = w.byId.get(o.on); if (b && !b.gone) { s.on = b.id; b.up2 = s.id; s.z = s.h = s.ph = s.z + WALL; } } w.str.push(s); w.byId.set(s.id, s); this.put(s); MEMO.delete(w); if (s.def.base && w.tick) s.far = w.eco.metres(s.team, s.x, s.y); /* a load will be worth what the blueprint said, whatever happens to the roads */
    if (s.def.under) { w.tunnels.add(s, o.done || this.instant); if (!o.done && !this.instant) w.ev.push({ t: 'plan', id: s.id, pl, k: 'build', kind, x: s.x, y: s.y }); return s; } if (s.def.stealth) s.seen.fill(0); if (o.done || this.instant) { this.begin(s); this.finish(s, 1); } else { w.ev.push({ t: 'plan', id: s.id, pl, k: 'build', kind, x: s.x, y: s.y }); this.makeWay(s); } return s;
  }
  // Own vehicles that stand idle on the site drive off it
  makeWay(s) { if (s.def.flat || s.def.line) return; const w = this.w, R = Math.max(s.hx, s.hy); for (const v of w.veh) { if (v.dead || v.team !== s.team || v.cls === 'heli' || v.order || v.goal || v.auto || !s.inside(v.x, v.y, v.rad * .6)) continue; const a = atan2(v.y - s.y, v.x - s.x), q = w.nav.nearest(s.x + cos(a) * (R * 1.3 + 7), s.y + sin(a) * (R * 1.3 + 7), v.nk ?? TRK, 0, 8); if (q >= 0) { const [x, y] = w.nav.pt(q, v.nk ?? TRK); w.works.drive(v, x, y); } } }
  assign(ids, id, pl) { this.w.works.assign(ids, id, pl); }
  scatter(pl, x, y, a) { const w = this.w, t = w.players[pl].team; if (w.grid.t[Math.max(0, w.grid.idx(x, y))] & (F_BLD | F_WATER | F_DEEP | F_DECK)) return; let s = null; this.around(x, y, 1, o => { if (!s && o.kind === 'mines' && o.team === t && o.air && o.m.length < 10 && len(o.x - x, o.y - y) < 4.5) s = o; }); if (s) { s.m.push([x, y, 1]); s.ver++; this.mineIn(s, s.m.length - 1); return; } s = this.place(pl, 'mines', x, y, a, { done: 1 }); s.air = 1; for (const m of s.m) m[2] = 0; this.mineOut(s); s.m = [[x, y, 1]]; this.mineIn(s, 0); }
  netAt(x, y, team = -1) { let n = null; this.around(x, y, 1, s => { if (!n && s.kind === 'camonet' && s.built >= 1 && (team < 0 || s.team === team) && s.inside(x, y, .4)) n = s; }); return n; }

  // --- rising --------------------------------------------------------------------------------------------------------
  clearStatic(i) { const g = this.w.grid; if (i < 0 || !g.alive[i]) return; g.alive[i] = 0; g.stampStatic(i, false); g.changed.push([i, 'clear', 0, 0]); }
  begin(s) {
    if (s.began) return; const w = this.w, g = w.grid, D = s.def, L = LAYOUT[s.kind]; s.began = w.tick || 1; s.hp = Math.max(1, s.max * .12); if (!D.flat && !s.on || s.kind === 'helipad' || L.hatch) { const S = new Set(); g.rect(s.x, s.y, s.dir, s.hx + .5, s.hy + .5, q => { const o = g.obj[q]; if (o >= 0 && g.alive[o]) S.add(o); }); for (const o of S) this.clearStatic(o); }
    if (D.size[0] >= 7 && !L.net) this.level(s); s.z = s.h = s.ph = w.map.hAt(s.x, s.y) + (s.on ? WALL : 0); if (s.gun) s.gun.z = s.z + 1.9; this.stamp(s); this.pushOut(s); if (D.size[0] >= 7 && !L.net && s.kind !== 'outpost') w.earth.mark('worn', s.x, s.y, Math.max(s.hx, s.hy) * 1.15, .7); w.ev.push({ t: 'began', id: s.id, pl: s.pl, kind: s.kind, x: s.x, y: s.y });
  }
  // k = seconds of work of one digger. Returns true when it is finished
  build(s, k) {
    if (s.gone || s.built >= 1) return true; if (!s.began) this.begin(s); const w = this.w, D = s.def, d = k / Math.max(.1, D.t); s.built = Math.min(1, s.built + d); s.hp = Math.min(s.max, s.hp + s.max * d * .9); s.workT = w.tick; this.stamp(s); if (!s.dug && s.built > .4) this.pits(s); if (s.built >= 1) { this.finish(s); return true; } return false;
  }
  finish(s, quiet = 0) {
    const w = this.w, D = s.def, P = w.players[s.pl]; s.built = 1; s.hp = quiet ? s.max : Math.max(s.hp, s.max * .85); s.workers = 0; s.lastLoad = w.tick; s.paused = 0; this.stamp(s); if (!s.dug) this.pits(s); s.crates = D.crates || 0; if (s.m) s.m.forEach((m, i) => this.mineIn(s, i)); if (P) { P.stat.built++; if (D.base) P.stat.bases++; }
    w.ev.push({ t: 'built', id: s.id, pl: s.pl, team: s.team, kind: s.kind, x: s.x, y: s.y, quiet, snd: D.line || D.flat || quiet ? undefined : 'build_complete', z: s.z }); MEMO.delete(w); if (D.crew) this.crewIn(s); if (D.arm) this.arm(s); if (s.kind === 'hq' && !quiet) this.founded(s); if (!D.line) this.tally(); if (s.kind === 'tunnel') w.tunnels.hatch(s); if (s.kind === 'research') w.ev.push({ t: 'research', pl: s.pl }); if (D.crew) this.tie(s); if (D.base) for (const o of w.str) if (o.kind === 'outpost' && o.team === s.team && !o.gone && o.built >= 1 && !o.linked && !this.tying(o) && len(o.x - s.x, o.y - s.y) < LINK + 20) this.tie(o);
  }
  // Men who belong to an outpost walk in through the back
  // Own link trench from an outpost to the nearest base or to a trench that leads there
  tie(s) { const w = this.w, [x, y] = s.at('door'), L = w.trench.link(s.pl, x, y, s.x - s.c * 30, s.y - s.s * 30, LINK + 20); s.tieT = w.tick; if (!L || L.length < 2) { w.note(s.pl, 'nolink', s); return; } const p = w.trench.plan(s.pl, 'comm', 'line', L, { own: s.id, str: 1, face: s.dir }); if (p.ok) { const q = w.trench.order(s.pl, p, null, s.id); s.tie = w.trench.plans.includes(q) ? q.id : 0; } }
  // The parts of it that lie in the ground
  pits(s) { const w = this.w, L = s.kind === 'mgnest' ? s.tr ? NESTPIT : null : LAYOUT[s.kind].pit; s.dug = 1; if (!L) return; for (const [type, wd, d, P] of L) { const p = []; for (let i = 0; i < P.length; i++) { const [x, y] = s.world(P[i][0], P[i][1]); if (i) { const [ax, ay] = p[p.length - 1], n = Math.floor(len(x - ax, y - ay) / 1.4); for (let k = 1; k <= n; k++) p.push([ax + (x - ax) * k / (n + 1), ay + (y - ay) * k / (n + 1)]); } p.push([x, y]); } w.trench.carveSeg(w.trench.add({ t: type, p, w: wd, d, pl: s.pl, team: s.team, str: s.id }), 1); } if (s.tr && s.kind === 'mgnest') for (const p of s.posts) { p.step = 1; p.cover = .93; } }
  // Writes walls, obstacles and wire into the grid. Three steps while it rises.
  stamp(s) {
    const g = this.w.grid, L = LAYOUT[s.kind], st = !s.began ? -1 : s.built >= 1 ? 3 : s.built > .62 ? 2 : s.built > .3 ? 1 : 0; if (st === s.stage) return; const first = s.stage < 0; if (!first) this.unstamp(s, 1); s.stage = st; s.ver++; if (st < 0) return; const k = [.34, .55, .8, 1][st], t = g.t, T = s.tiles, base = s.on ? WALL : 0;
    if (L.wire) g.rect(s.x, s.y, s.dir, Math.max(.45, s.hx - .1), s.hy, q => { if (!(t[q] & (F_BLD | F_WIRE))) { t[q] |= F_WIRE; T.push(q); } });
    for (const b of L.box) { const [x, y] = s.world(b[0], b[1]), h = clamp(Math.round((b[4] * k + base) * 10), 1, 255), B = b[7], f = (B & 1 && B !== 4 ? F_INF : 0) | (B === 2 || B === 3 ? F_VEH | F_WHL : 0) | (B >= 4 ? F_WHL : 0), v = h | Math.round(b[5] * 255) << 8 | Math.round(b[6] * 255) << 16 | f; g.rect(x, y, s.dir, Math.max(.33, b[2]), Math.max(.33, b[3]), q => { if (t[q] & F_BLD) return; if (g.obj[q] < 0 && (t[q] & 255) > h) t[q] |= f; else { t[q] = t[q] & KEEP | v; g.obj[q] = -1; } T.push(q); }); }
    if (s.def.base) this.yard(s, 1); if (T.length) g.touch(s.x, s.y, sqrt(s.hx * s.hx + s.hy * s.hy)); else if (first && !L.net) g.dirtyNav.push([s.x - s.hx - 1, s.y - s.hy - 1, s.x + s.hx + 1, s.y + s.hy + 1]);
  }
  unstamp(s, again = 0) { const g = this.w.grid, t = g.t, wire = LAYOUT[s.kind].wire; for (const q of s.tiles) if (wire) t[q] &= ~F_WIRE; else { t[q] &= KEEP; g.obj[q] = -1; } const n = s.tiles.length; s.tiles = []; if (again || !n) return; if (s.def.base) this.yard(s, 0); const R = sqrt(s.hx * s.hx + s.hy * s.hy); this.around(s.x, s.y, R, o => { if (o !== s && o.tiles.length && overlap(o.x, o.y, o.dir, o.hx, o.hy, s.x, s.y, s.dir, s.hx, s.hy, .7) > 0) { o.stage = -1; o.tiles = []; this.stamp(o); } }); g.touch(s.x, s.y, R); }
  // Through traffic does not use the yard of a base (nav.yard, read by nav.build)
  yard(s, v) { const n = this.w.nav, C = n.C, Y = n.yard ||= new Uint8Array(C * C), r = Math.ceil(sqrt(s.hx * s.hx + s.hy * s.hy) / 2.4), c = Math.floor(s.x / 2.4), d = Math.floor(s.y / 2.4); for (let j = Math.max(0, d - r); j <= Math.min(C - 1, d + r); j++) for (let i = Math.max(0, c - r); i <= Math.min(C - 1, c + r); i++) if (s.inside((i + .5) * 2.4, (j + .5) * 2.4, -.6)) Y[j * C + i] = v; }
  // Nobody may stand inside a wall that has just been put up
  pushOut(s) { if (!s.tiles.length) return; const w = this.w, g = w.grid, N = g.N, r = Math.max(s.hx, s.hy) + 1.5; for (const m of w.sol) { if (m.state > 1 || m.mode !== 0 || m.lift || Math.abs(m.x - s.x) > r * 1.45 || Math.abs(m.y - s.y) > r * 1.45) continue; const q = g.idx(m.x, m.y); if (q < 0 || !(g.t[q] & F_INF)) continue; let b = -1, bd = 1e9; const i0 = q % N, j0 = (q / N) | 0; for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const a = i0 + i, c = j0 + j, d = i * i + j * j; if (a < 1 || c < 1 || a >= N - 1 || c >= N - 1 || d >= bd || g.t[c * N + a] & (F_INF | F_DEEP)) continue; bd = d; b = c * N + a; } if (b >= 0) { m.x = (b % N + .5) * .6; m.y = (((b / N) | 0) + .5) * .6; w.moved(m); if (!m.legs.length && m.goal && !m.goal.ref) m.goal = { ...m.goal, x: m.x, y: m.y }; } } }
  // Camps stand on level ground: cut and fill to the middle height, the edge runs out over 4 m. Houses, other camps and water keep their ground.
  level(s) {
    const w = this.w, m = w.map, H = m.H, C1 = m.C + 1, K = 2.4, F = 4.2, hx = s.hx + 1.2, hy = s.hy + 1.2, r = sqrt(hx * hx + hy * hy) + F, i0 = clamp(Math.floor((s.x - r) / K), 0, m.C), i1 = clamp(Math.ceil((s.x + r) / K), 0, m.C), j0 = clamp(Math.floor((s.y - r) / K), 0, m.C), j1 = clamp(Math.ceil((s.y + r) / K), 0, m.C), L = []; let z = 0, n = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = i * K, y = j * K, [u, v] = s.local(x, y), a = Math.max(0, Math.abs(u) - hx), b = Math.max(0, Math.abs(v) - hy), d = sqrt(a * a + b * b); if (d > F) continue; if (!d) { z += H[j * C1 + i]; n++; } L.push([j * C1 + i, d, x, y]); } if (!n) return; z /= n; let top = 0;
    for (const [q, d, x, y] of L) { let keep = 0; if (d) { for (const [a, b] of [[0, 0], [1.8, 0], [-1.8, 0], [0, 1.8], [0, -1.8]]) { const p = w.grid.idx(x + a, y + b); if (p < 0 || w.grid.t[p] & (F_BLD | F_WATER | F_DEEP | F_DECK) || w.earth.sdf[p] < 128) keep = 1; } if (!keep) this.around(x, y, 1, o => { if (o !== s && o.began && o.hx >= 3.5 && !LAYOUT[o.kind].net && o.dist(x, y) < 1.3) keep = 1; }); } if (keep) continue; const e = (z - H[q]) * (1 - smooth(0, F, d)); H[q] += e; if (Math.abs(e) > top) top = Math.abs(e); }
    if (top < .02) return; this.around(s.x, s.y, r, o => { if (o !== s) { const h = m.hAt(o.x, o.y) + (o.on ? WALL : 0); if (o.gun) o.gun.z += h - o.z; o.z = o.h = o.ph = h; } }); w.ev.push({ t: 'flat', x0: i0 * K, y0: j0 * K, x1: i1 * K, y1: j1 * K, x: s.x, y: s.y });
  }

  // --- hits, fire, collapse ------------------------------------------------------------------------------------------
  damage(s, pts, sh, x, y) {
    if (s.gone || !s.began || !(pts > 0)) return; const w = this.w; if (w.players[s.pl]?.god || w.rules.sandbox?.god && s.team === 0) return; if (s.def.under) { w.tunnels.damage(s, pts, sh); return; }
    if (s.m && s.built >= 1) { if (sh?.mine || x === undefined) return; const r = clamp(sqrt(pts) * .15, .9, 3.4); for (const m of s.m) if (m[2] && len(m[0] - x, m[1] - y) < r) { m[2] = 0; s.ver++; if (w.rng.f() < .4) this.fuses.push({ at: w.tick + w.rng.int(2, 9), k: 'boom', w: 'mine', x: m[0], y: m[1], z: w.map.hAt(m[0], m[1]) + .05, sh: { id: s.id, team: s.team, pl: s.pl, x: m[0], y: m[1], mine: 1 } }); } if (!s.m.some(m => m[2])) this.vanish(s); return; }
    const o = s.hp; s.hp -= pts; s.hitT = w.tick; s.hitBy = sh?.team ?? -1; if (s.hp <= 0) { this.destroy(s, sh); return; } const a = o / s.max, b = s.hp / s.max; if (a >= .66 && b < .66 || a >= .33 && b < .33) w.ev.push({ t: 'sdmg', id: s.id, k: b < .33 ? 2 : 1, x: s.x, y: s.y, z: s.z }); if (b < .35 && s.built >= 1 && s.def.tab === 'base' && s.kind !== 'outpost' && !s.burning) s.burning = 1; if ((s.armT || s.armed) && b < .5) this.disarm(s, 'stop');
  }
  destroy(s, sh, how = 'blast') {
    if (s.gone) return; const w = this.w, D = s.def, R = w.rng; s.by = sh?.team ?? -1; s.hp = 0; for (const p of s.posts) { const m = p.by >= 0 ? w.byId.get(p.by) : null; if (!m || m.state || len(m.x - (p.tx ?? p.x), m.y - (p.ty ?? p.y)) > 1.6) continue; if (D.roof) w.combat.hurt(m, 40 + R.f() * 120, sh, 'collapse'); } w.training.drop(s, 1); if (D.base && s.built >= 1) { w.game.baseLost(s); const P = w.players[s.pl]; if (P) P.basesLost = (P.basesLost || 0) + 1; } if (s.armT || s.armed) this.disarm(s, 'lost');
    const done = s.built >= 1; this.vanish(s); if (D.size[0] >= 5 || s.kind === 'tower' || s.kind === 'twall') this.rubble(s); w.ev.push({ t: 'sdead', id: s.id, kind: s.kind, pl: s.pl, team: s.team, by: s.by, x: s.x, y: s.y, z: s.z, dir: s.dir, how, hx: s.hx, hy: s.hy, built: done ? 1 : s.built }); if (!D.line && !D.flat) for (let n = STOREYS[s.kind] || 1, i = 0; i < n; i++) this.fuses.push({ at: w.tick + i * FALL, k: 'floor', id: s.id, fl: n - 1 - i, x: s.x, y: s.y, z: s.z + (n - 1 - i) * 3, hx: s.hx, hy: s.hy, dir: s.dir });
    if (done) for (let n = cookoff[s.kind] || 0, i = 0; i < n; i++) { const [x, y] = s.world(R.range(-.7, .7) * s.hx, R.range(-.7, .7) * s.hy); this.fuses.push({ at: w.tick + 6 + i * R.int(9, 24), k: 'boom', w: 'cookoff', x, y, z: w.map.hAt(x, y) + .8, sh: null }); } if (D.size[0] >= 11) for (let i = 0; i < 3; i++) { const [x, y] = s.world(R.range(-.6, .6) * s.hx, R.range(-.6, .6) * s.hy); w.combat.addFire(x, y, R.range(1.6, 3), R.range(20, 45)); } w.earth.mark('burnt', s.x, s.y, Math.max(s.hx, s.hy) * .9, .55); this.tally();
  }
  // A house that has lost its hold (buildings.js) comes down storey by storey, top first. fall: [house, next storey, tick]
  falls(b) { this.fall.push([b.id, b.ns - 1, this.w.tick + 2]); }
  stepFalls() {
    const w = this.w, L = this.fall; this.fall = []; for (const f of L) { if (f[2] > w.tick) { this.fall.push(f); continue; } const b = w.grid.buildings[f[0]], fl = f[1], out = { cells: 0, walls: 0, down: [] }; for (let j = 0; j < b.cd; j++) for (let i = 0; i < b.cw; i++) if (b.has(i, j, fl)) b.drop(i, j, fl, out);
      if (out.cells) { b.ver++; w.ev.push({ t: 'floor', id: b.id, b: b.id, fl, x: b.x, y: b.y, z: b.floorZ(fl), hx: b.hx, hy: b.hy, dir: b.dir, snd: fl ? 'collapse_small' : 'collapse_big' }); w.collapse(b, out.down, null); } if (fl > 0) this.fall.push([f[0], fl - 1, w.tick + (out.cells ? FALL : 1)]); else { b._ts = undefined; b.findPosts(); } if (out.cells || !fl) w.grid.restamp(b); }
  }
  rubble(s) { const g = this.w.grid; for (const b of LAYOUT[s.kind].box) { const [x, y] = s.world(b[0], b[1]), h = clamp(b[4] * 1.4, 2, 7); if (b[6] < .5 && b[4] > 2) continue; g.rect(x, y, s.dir, b[2] + .5, b[3] + .5, q => { const n = (Math.imul(q, 2654435761) >>> 24) / 255; if (n < .62 && !(g.t[q] & (F_BLD | F_WATER | F_DECK))) g.low(q, Math.round(h * (.5 + n)), .45, .85); }); } g.touch(s.x, s.y, sqrt(s.hx * s.hx + s.hy * s.hy) + 1); }
  // Takes it out of the world: grid, posts, mines, the wall on top of it, the pits it dug (they stay as broken trench)
  vanish(s) {
    if (s.gone) return; const w = this.w; if (s.m) this.mineOut(s); s.gone = 1; s.goneT = w.tick; s.crewed = 0; s.pull = 0; this.take(s); this.unstamp(s); MEMO.delete(w); if (s.kind === 'tunnel') w.tunnels.shut(s); for (const p of s.posts) { const m = p.by >= 0 ? w.byId.get(p.by) : null; p.by = -1; if (!m) continue; if (m.goal?.ref === p) { m.goal = { x: p.x, y: p.y, dir: m.dir, cover: 0 }; m.post = null; m.cover = 0; } } if (s.on) { const b = w.byId.get(s.on); if (b) b.up2 = 0; } if (s.up2) { const u = w.byId.get(s.up2); if (u && !u.gone) this.destroy(u, null, 'fall'); }
    if (s.tie) { const p = w.trench.plans.find(p => p.id === s.tie); if (p) w.trench.drop(p); } for (const g of w.trench.segs) if (g.str === s.id) { g.str = 0; if (s.began && s.by !== undefined && g.t === 'pit') w.trench.batter(g.x, g.y, 90, 1); } const q = s.crew ? w.byId.get(s.crew) : null; if (q) q.home = 0;
  }
  // Half of the price comes back (a tower: all of it) times what is left of the thing; people come out alive
  mayGo(s, pl) { const w = this.w; if (s.def.base && s.built >= 1 && this.bases(s.pl) < 2 && w.game.bases && !w.rules.endless) { w.note(pl, 'lastbase', s); return false; } return true; }
  worth(s) { const k = clamp(s.hp / s.max, 0, 1) * clamp(s.built, 0, 1); return Math.round(s.kind === 'tbarracks' ? 0 : s.cost * k * (s.kind === 'tower' ? 1 : .5)); }
  sell(s, pl) { if (s.gone || !s.isStr) return; if (!s.began) { this.refund(s.pl, s.cost); if (s.def.under) this.w.tunnels.unplan(s); this.vanish(s); this.w.ev.push({ t: 'unplan', id: s.id, pl: s.pl }); return; } if (s.def.under) { this.w.tunnels.unbuild(s); return; } if (this.mayGo(s, pl)) this.raze(s); }
  raze(s) {
    if (s.gone) return; const w = this.w, n = this.worth(s); this.refund(s.pl, n); w.training.drop(s, 1); if (s.armT || s.armed) this.disarm(s, 'lost'); const q = s.crew ? w.byId.get(s.crew) : null; if (q && !q.gone && q.fit.length) { q.home = 0; q.free = 1; const [x, y] = s.at('door'); w.squads_.give(q, { t: 'move', x: x - s.c * 6, y: y - s.s * 6, dir: s.dir }); } s.razed = 1; this.vanish(s); if (s.def.size[0] >= 5) w.earth.mark('worn', s.x, s.y, Math.max(s.hx, s.hy) * .8, .6); w.ev.push({ t: 'pulled', id: s.id, kind: s.kind, pl: s.pl, n, x: s.x, y: s.y, z: s.z, dir: s.dir, hx: s.hx, hy: s.hy, snd: s.def.size[0] >= 5 ? 'collapse_small' : 'wood_break' }); this.tally();
  }

  // --- who owns what -------------------------------------------------------------------------------------------------
  tally() { const w = this.w; for (const P of w.players) P.has = {}; for (const s of w.str) if (!s.gone && s.built >= 1 && !s.def.line) { const H = w.players[s.pl]?.has; if (H) H[s.kind] = (H[s.kind] || 0) + 1; } for (const v of w.veh) if (!v.dead) { const H = w.players[v.pl]?.has; if (H) H[v.kind] = (H[v.kind] || 0) + 1; } for (const P of w.players) { P.disc = Math.min(10, (P.has.barracks || 0) + (P.has.factory || 0)); const m = w.rules.minimap; P.mapOn = m === 'always' || m !== 'never' && !!(P.has.research || P.has.radar_truck); } MEMO.delete(w); }
  // An empty enemy building is taken by standing in it: a base in half a minute, a house in a quarter, a nest in a few seconds
  capture() {
    const w = this.w, I = w[NEAR]; for (const s of w.str) {
      const D = s.def; if (s.gone || s.built < 1 || D.line || D.under || D.flat && s.kind !== 'helipad' || s.kind === 'aagun' || w.game.keeps?.(s)) continue; const r = Math.max(s.hx, s.hy) + 4; let own = 0, foe = -1, n = 0, pl = -1; for (let q = 0, k = I.disc(s.x, s.y, len(s.hx, s.hy) + 4.3); q < k; q++) { const m = w.sol[I.out[q]]; if (!m.state && !m.captive && m.mode < 2 && Math.abs(m.x - s.x) < r && Math.abs(m.y - s.y) < r && s.inside(m.x, m.y, D.base ? 3 : 1.6)) { if (m.team === s.team) own++; else if (!w.rules.friendlyTeams) { n++; foe = m.team; pl = m.pl; } } } if (n && !own) for (const v of w.veh) if (!v.dead && v.team === s.team && !v.auto && v.def.men && s.inside(v.x, v.y, 4)) own++;
      if (!n || own) { if (s.capT > 0) s.capT = Math.max(0, s.capT - 1); if (!s.capT) s.capBy = -1; continue; } if (s.capBy !== foe) { s.capBy = foe; s.capT = 0; if (D.tab === 'base') { w.ev.push({ t: 'cap', id: s.id, team: foe, x: s.x, y: s.y }); w.note(s.pl, 'captured', s); } } s.capT += .5 * Math.min(1.5, .7 + n * .1); s.capN = D.base ? CAP_BASE : D.tab === 'base' ? CAP_HOUSE : CAP_POST; if (s.capT >= s.capN) this.change(s, pl); }
  }
  change(s, pl) { const w = this.w, P = w.players[pl], from = s.team; w.training.drop(s, 0); if (s.def.base) { w.game.baseLost(s); P.stat.bases++; } if (s.armT || s.armed) this.disarm(s, 'stop'); s.pl = pl; s.team = P.team; s.capT = 0; s.capBy = -1; s.rally = null; s.pull = s.fix = 0; s.crew = 0; s.crewed = 0; s.lastLoad = w.tick; s.crates = Math.min(s.crates, 3); s.seen[from] = w.tick + 2000; s.ver++; for (const g of w.trench.segs) if (g.str === s.id) { g.team = s.team; g.pl = pl; } if (s.def.arm) this.arm(s); w.ev.push({ t: 'capture', id: s.id, kind: s.kind, team: s.team, pl, from, x: s.x, y: s.y }); this.tally(); }
  // Structures stay known once they were seen. Mines, bombs and hatches are only noticed from close by, engineers find them from further away
  look() { const w = this.w, t = w.tick, n = w.teams.length, I = w[NEAR]; for (const s of w.str) { if (s.gone || !s.began || s.def.under) continue; const hid = s.def.stealth !== undefined || s.kind === 'tunnel'; for (let k = 0; k < n; k++) { if (k === s.team || s.seen[k] > t + 1600) continue; if (!hid) { if (w.visible(k, s.x, s.y) || s.hx > 6 && (w.visible(k, s.x + s.hx * .9, s.y) || w.visible(k, s.x - s.hx * .9, s.y) || w.visible(k, s.x, s.y + s.hy * .9) || w.visible(k, s.x, s.y - s.hy * .9))) s.seen[k] = t + (s.def.tab === 'base' ? 1e8 : 2400); continue; } if (!w.visible(k, s.x, s.y)) continue; for (let q = 0, c = I.disc(s.x, s.y, 13); q < c; q++) { const m = w.sol[I.out[q]]; if (m.team !== k || m.state || m.captive || m.mode) continue; const d = len(m.x - s.x, m.y - s.y); if (d < (m.role === 'engineer' ? 13 : s.kind === 'tunnel' ? 12 : 4.5) && w.rng.f() < (m.role === 'engineer' ? .5 : .16)) { s.seen[k] = t + 1e8; /* what has been found stays on the map, as it stays in the picture */ w.ev.push({ t: 'found', id: s.id, kind: s.kind, team: k, x: s.x, y: s.y }); break; } } } } }

  // --- guns on posts, ladders ----------------------------------------------------------------------------------------
  // A man on a post with a heavy gun fires that gun and gets his own weapon back when he leaves. Targets outside its arc he takes with his own rifle.
  posts() {
    const w = this.w; for (const s of w.sol) {
      const p = s.state ? null : s.post?.ref, G = p?.g; if (s.w0 && (!G || s.gp !== p || s.mode)) this.unarm(s); else if (G && !s.w0 && !s.mode && w.tick >= (s.gq || 0) && (!p.lift || s.lift > p.lift - .1)) { s.w0 = s.w; s.gp = p; s.w = [G]; s.wi = 0; s.setup = 0; this.swap(s); } else if (s.w0 && s.tgt) { const e = w.byId.get(s.tgt); if (e && Math.abs(wrap(atan2(e.y - s.y, e.x - s.x) - p.dir)) > 1.25) { this.unarm(s); s.gq = w.tick + 70; } }
      if (p?.lift && !(s.lift > p.lift - .1) && !s.mode && s.act?.k !== 'postin' && s.act?.k !== 'throw') { if (len(s.x - p.x, s.y - p.y) < 2.2 || s.lift > 0) { s.ladder = [p.x, p.y]; s.goal = s.post = { ...s.post, x: p.tx, y: p.ty }; s.legs.length = 0; s.act = { k: 'postin', keep: 1 }; } } else if (s.lift > 0 && !p?.lift && s.act?.k !== 'climbdown' && s.act?.k !== 'postin' && s.act?.k !== 'ladder') { if (s.state === 1) { if (w.tick - (s.downT || 0) > 60) { s.lift = 0; if (s.ladder) { [s.x, s.y] = s.ladder; w.moved(s); } } } else if (!s.state) s.act = { k: 'climbdown', keep: 1 }; } }
    for (const t of w.str) if (!t.gone && t.posts.length) t.crewed = t.posts.some(p => p.by >= 0 && w.byId.get(p.by)?.state === 0) ? 1 : 0;
  }
  swap(s) { s.rl = 0; s.jamT = 0; s.rlw = 0; s.burst = 0; s.aimT = Math.max(s.aimT, .5); s.wv = undefined; s.tgt = 0; }
  unarm(s) { s.w = s.w0; s.w0 = null; s.gp = null; s.wi = 0; this.swap(s); }
  climb(s) { const p = s.post?.ref; if (!p?.lift || s.state) { s.act = { k: 'climbdown', keep: 1 }; return true; } s.spd = 0; s.stance = 0; s.lift = Math.min(p.lift, (s.lift || 0) + 1.5 * DT); const k = clamp((s.lift - p.lift * .86) / (p.lift * .14), 0, 1); s.x = p.x + (p.tx - p.x) * k; s.y = p.y + (p.ty - p.y) * k; s.dir = s.aim = k ? p.dir : atan2(p.ty - p.y, p.tx - p.x); if (s.lift < p.lift) return true; s.cover = s.post.cover || 0; return false; }
  climbDown(s) { const L = s.ladder; s.spd = 0; s.stance = 0; s.lift = Math.max(0, (s.lift || 0) - 2.2 * DT); if (L) { const k = 1.8 * DT, d = len(L[0] - s.x, L[1] - s.y); if (d > .05) { s.x += (L[0] - s.x) / d * Math.min(d, k * 1.6); s.y += (L[1] - s.y) / d * Math.min(d, k * 1.6); } } if (s.lift > 0) return true; if (L) [s.x, s.y] = L; s.ladder = null; return false; }

  // --- mines, bombs, nets --------------------------------------------------------------------------------------------
  mcell(x, y) { const C = this.w.map.C; return clamp(Math.floor(y / 2.4), 0, C - 1) * C + clamp(Math.floor(x / 2.4), 0, C - 1); }
  mineIn(s, i) { const k = this.mcell(s.m[i][0], s.m[i][1]), L = this.mineAt.get(k); if (L) L.push([s.id, i]); else this.mineAt.set(k, [[s.id, i]]); }
  mineOut(s) { for (const m of s.m) { const k = this.mcell(m[0], m[1]), L = this.mineAt.get(k); if (!L) continue; const n = L.filter(e => e[0] !== s.id); if (n.length) this.mineAt.set(k, n); else this.mineAt.delete(k); } }
  mines() {
    const w = this.w, C = w.map.C, M = this.mineAt; if (M.size) { const test = (x, y, r, fn) => { const i0 = Math.floor((x - r) / 2.4), i1 = Math.floor((x + r) / 2.4), j0 = Math.floor((y - r) / 2.4), j1 = Math.floor((y + r) / 2.4); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const L = M.get(j * C + i); if (L) for (const [id, k] of L) { const s = w.byId.get(id), m = s?.m?.[k]; if (m && m[2] && !s.gone && fn(s, m)) return true; } } return false; };
      for (const u of w.sol) if (!u.state && !u.mode && u.spd > .3) test(u.x, u.y, .6, (s, m) => { if (s.team === u.team || len(m[0] - u.x, m[1] - u.y) > .6 || u.role === 'engineer' && s.seen[u.team] > w.tick) return false; this.trip(s, m, null); return true; }); for (const v of w.veh) if (!v.dead && v.cls !== 'heli' && (v.spd > .15 || v.spd < -.15)) { const c = cos(v.dir), k = sin(v.dir), hx = v.box[0] + .1, hy = v.box[1] + .1; test(v.x, v.y, v.rad, (s, m) => { if (s.team === v.team) return false; const dx = m[0] - v.x, dy = m[1] - v.y; if (Math.abs(dx * c + dy * k) > hx || Math.abs(-dx * k + dy * c) > hy) return false; this.trip(s, m, v); return true; }); } }
    for (const s of w.str) if (s.kind === 'ied' && !s.gone && s.built >= 1) { let n = 0; for (const v of w.foes[s.team].veh) if (v.cls !== 'heli' && len(v.x - s.x, v.y - s.y) < v.rad * .7 + .8) n = 9; if (!n) for (const m of w.foes[s.team].sol) if (!m.mode && len(m.x - s.x, m.y - s.y) < 3) n++; if (n > 2) this.blowUp(s); }
  }
  trip(s, m, v) { const w = this.w; m[2] = 0; s.ver++; for (let t = 0; t < w.teams.length; t++) if (t !== s.team && w.visible(t, m[0], m[1])) s.seen[t] = w.tick + 3000; w.ev.push({ t: 'mine', id: s.id, x: m[0], y: m[1] }); w.combat.explode(m[0], m[1], w.map.hAt(m[0], m[1]) + .05, v ? WEAPONS.mine : MINE_MEN, { id: s.id, team: s.team, pl: s.pl, x: m[0], y: m[1], mine: 1 }, v); if (!s.gone && !s.m.some(m => m[2])) this.vanish(s); }
  blowUp(s) { const w = this.w; if (s.gone) return; this.vanish(s); w.ev.push({ t: 'mine', id: s.id, x: s.x, y: s.y, k: 'ied' }); w.combat.explode(s.x, s.y, s.z + .1, WEAPONS.ied, { id: s.id, team: s.team, pl: s.pl, x: s.x, y: s.y, mine: 1 }); }
  nets() { const w = this.w, t = w.tick, I = w[NEAR]; for (const v of w.veh) if (v.net) v.net = 0; /* what a net and branches do for a vehicle together: hide() in vehicle/work.js */ for (const s of w.str) { if (s.kind !== 'camonet' || s.gone || s.built < 1) continue; for (let q = I.around(s.x, s.y, 7.4) - 1; q >= 0; q--) { const m = w.sol[I.out[q]]; if (m.state < 2 && !m.mode && Math.abs(m.x - s.x) < 5.2 && Math.abs(m.y - s.y) < 5.2 && s.inside(m.x, m.y, .2)) m.netT = t + 15; } for (const v of w.veh) if (!v.dead && !v.net && s.inside(v.x, v.y, .8) && Math.abs(v.spd || 0) < 1) v.net = 1; } }

  // --- missile silo --------------------------------------------------------------------------------------------------
  // Three minutes from the last screw to a missile that is ready. Everybody is told. Heavy damage (below half) stops the clock or makes a ready missile useless until the silo is repaired and has armed again; the loss of the silo ends it.
  arm(s) { const w = this.w; s.armT = w.tick + s.def.arm * 20; s.armed = 0; this.tell(s, 'arm', s.def.arm); }
  disarm(s, k) { const P = this.w.players[s.pl]; if (s.armed && P?.strikes.nuke > 0) P.strikes.nuke--; s.armT = 0; s.armed = 0; this.tell(s, k, 0); }
  tell(s, k, T) { const w = this.w; w.ev.push({ t: 'silo', k, id: s.id, pl: s.pl, team: s.team, x: s.x, y: s.y, T }); for (const P of w.players) w.ev.push({ t: 'note', pl: P.i, k: 'silo_' + k, id: s.id, x: s.x, y: s.y, own: P.team === s.team ? 1 : 0 }); if (k === 'arm') for (let t = 0; t < w.teams.length; t++) s.seen[t] = 1e9; }
  silos() { const w = this.w; for (const s of w.str) { if (!s.def.arm || s.gone || s.built < 1) continue; if (s.armT && w.tick >= s.armT) { s.armT = 0; s.armed = 1; const P = w.players[s.pl]; P.strikes.nuke = (P.strikes.nuke || 0) + 1; this.tell(s, 'ready', 0); w.ev.push({ t: 'ready', pl: s.pl, kind: 'nuke', id: 0, at: s.id }); } else if (!s.armT && !s.armed && !s.spent && s.hp > s.max * .8) this.arm(s); else if (s.armed && !(w.players[s.pl].strikes.nuke > 0)) { s.armed = 0; s.spent = 1; } } }

  // --- the tick ------------------------------------------------------------------------------------------------------
  step() {
    const w = this.w, t = w.tick; if (this.fuses.length) { const L = this.fuses; this.fuses = []; for (const f of L) { if (f.at > t) { this.fuses.push(f); continue; } if (f.k === 'floor') w.ev.push({ t: 'floor', id: f.id, fl: f.fl, str: 1, x: f.x, y: f.y, z: f.z, hx: f.hx, hy: f.hy, dir: f.dir }); else w.combat.explode(f.x, f.y, f.z, WEAPONS[f.w], f.sh); } }
    if (this.fall.length) this.stepFalls(); if (t % 2 === 0) { this.posts(); this.mines(); } if (t % 10 === 3) { this.capture(); this.look(); this.nets(); } if (t % 20 === 7) { this.tally(); this.silos(); this.burn(); } if (t % 20 === 11) { this.pulls(); this.guards(); } if (t % 10 === 9) this.staffing(); if (t % 100 === 51) { this.ties(); this.idle(); this.aid(); }
  }
  burn() { const w = this.w; for (const s of w.str) { if (s.gone) continue; if (s.burning) { const k = s.hp / s.max; if (k > .45) s.burning = 0; else if (k > .2) s.hp -= s.max * .0015; if (s.burning && w.rng.f() < .12) { const [x, y] = s.world(w.rng.range(-.6, .6) * s.hx, w.rng.range(-.6, .6) * s.hy); w.combat.addFire(x, y, 1.6, 12); } } if (s.fix && s.hp >= s.max * .995) s.fix = 0; } }
  // Nobody comes to pull it down: its own people do it, slowly
  pulls() { const w = this.w; for (const s of w.str) if (s.pull && !s.gone && w.tick - (s.pullT || 0) > 160) w.works.pull(s, .3); }
  // A plan waits and nobody is left who could build it: the player is told once a minute (note nodigger)
  idle() {
    const w = this.w, t = w.tick; for (const s of w.str) { const P = w.players[s.pl], D = s.def; if (s.gone || s.built > 0 || s.paused || !P || t - s.born < 120 || t - (P.idleT ?? -1200) < 1200 || D.under || D.hands || D.line || D.small) continue; if (w.players.some(Q => Q.has.digger && Q.team === P.team && (Q === P || P.share)) || w.squads.some(q => q.pl === s.pl && !q.gone && q.kind === 'engineer' && q.fit.length) || w.str.some(b => b.pl === s.pl && !b.gone && b.q.some(e => e.kind === 'digger' || e.kind === 'engineer'))) continue; P.idleT = t; w.note(s.pl, 'nodigger', s); }
  }
  // Whoever has lost his last base and every digger and engineer, or cannot pay for a new base, could only watch from here on: nothing brings supply without one. His army helps him out a quarter of a minute later: a digger comes in on the road for nothing, and as much supply as a forward base costs. At most once in five minutes, and only people: a general gives up when it is hopeless (note aid)
  aid() {
    const w = this.w, t = w.tick; if (this.off || w.rules.sandbox || w.over || !w.eco) return;
    for (const P of w.players) {
      if (P.ai || P.out) { P.bare = 0; continue; } let base = 0, plan = null, last = null; for (const s of w.str) if (s.pl === P.i && s.def.base) { if (!s.gone) { if (s.built >= 1) base = 1; else plan = s; } else last = s; } if (base) { P.based = 1; P.bare = 0; continue; } if (!P.based) continue; /* a battle without bases */
      const hand = w.veh.some(v => v.pl === P.i && !v.dead && v.kind === 'digger') || w.squads.some(q => q.pl === P.i && !q.gone && q.kind === 'engineer' && q.fit.length), miss = plan ? 0 : Math.max(0, Math.ceil(this.price(P.i, 'fob')) - P.supply); if (hand && !miss) { P.bare = 0; continue; } P.bare ||= t; if (t - P.bare < 300 || t - (P.aidT ?? -6000) < 6000) continue; P.aidT = t; P.bare = 0;
      if (miss) w.eco.earn(P.i, miss, undefined, undefined, 'air'); let v = null; if (!hand) { const q = plan || w.squads.find(q => q.pl === P.i && !q.gone && q.men.length) || last || w.map.starts[P.team], [p, , a] = w.eco.lane(P.team, -1, w.eco.gateAt(P.team, q.x, q.y)); v = w.vehicles.create(P.i, 'digger', p[0], p[1], a); if (v && plan) this.assign([v.id], plan.id, P.i); } w.note(P.i, 'aid', v, { n: miss, k2: v ? 'digger' : 'supply' });
    }
  }
  // Outposts that lost their base (or never had a way to it) look for the next one
  tying(s) { return !!s.tie && this.w.trench.plans.some(p => p.id === s.tie); }
  ties() { const w = this.w; for (const s of w.str) { if (s.kind !== 'outpost' || s.gone || s.built < 1) continue; if (s.linked) { s.tied = 1; continue; } if (this.tying(s)) continue; if (s.tied) { s.tied = s.tie = 0; s.tieT = w.tick - 601; } /* its base is gone: to the next one at once */ else if (s.tie) { s.tie = 0; s.tieT = w.tick; continue; } if (w.tick - (s.tieT || 0) > 600 && this.base(s.pl, s.x, s.y, 1)?.[1] < LINK + 20) this.tie(s); } }
  hash(h) { h.i(this.fall.length).i(this.fuses.length).i(this.mineAt.size); for (const s of this.w.str) h.i(s.pl).i(s.stage).i(s.crates).n(s.capT).i(s.armT).i(s.pull); for (const P of this.w.players) h.i(P.disc).i(P.strikes.nuke || 0); }
  check(bad) {
    const w = this.w; for (const s of w.str) { if (![s.x, s.y, s.z, s.hp, s.built].every(Number.isFinite)) bad.push(`structure ${s.kind} ${s.id} not finite`); if (s.gone) { if (s.tiles.length) bad.push(`structure ${s.kind} ${s.id} is gone but still stands in the grid`); continue; } if (s.hp > s.max + 1e-6) bad.push(`structure ${s.kind} ${s.id} hp ${s.hp}`); if (s.built >= 1 && s.hp <= 0) bad.push(`structure ${s.kind} ${s.id} without hp`); if (w.byId.get(s.id) !== s) bad.push(`structure ${s.kind} ${s.id} not in the index`); for (const p of s.posts) if (p.by >= 0) { const m = w.byId.get(p.by); if (!m || m.state || m.goal?.ref !== p) bad.push(`post ${p.i} of ${s.kind} ${s.id} is held by nobody (${p.by})`); } }
    for (const s of w.sol) if (s.w0 && s.state < 2 && !s.gp) bad.push(`soldier ${s.id} has a borrowed gun and no post`);
  }
}
Object.assign(Build.prototype, OUTPOST);
export { STRUCTURES, LAYOUT, INF, TNUM };
