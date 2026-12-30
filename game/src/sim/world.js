// The whole battle: owns every object, applies commands, advances 20 ticks per second. No randomness outside w.rng, no clock, no DOM.
import { generateMap } from './mapgen.js';
import { Earth } from './earth.js';
import { Grid, F_DECK } from './grid.js';
import { Building } from './buildings.js';
import { Nav, INF } from './nav.js';
import { Infantry } from './soldier.js';
import { Squads } from './squad.js';
import { Combat } from './combat.js';
import { Medical } from './medical.js';
import { Rules } from './rules.js';
import { FACTIONS, SQUADS, VEHICLES, STRUCTURES, STRIKES } from './data/units.js';
import { WEAPONS } from './data/weapons.js';
import { Rng, clamp, len, sin, cos, atan2 } from './gmath.js';
export const TPS = 20, DT = 1 / TPS;
export const DEFAULT_RULES = { mode: 'conquest', tickets: 400, start: 840, supply: 1, cap: 150, fog: true, minimap: 'research', friendly: true };

export class World {
  // opt: { map: {...mapgen options}, seed, teams: [{ faction, players: [{ name, color, ai: null | {level, style, supply} }] }], rules }
  constructor(opt, { makePlan, modules = [] }) {
    this.opt = opt; this.rules = { ...DEFAULT_RULES, ...opt.rules }; this.tick = 0; this.rng = new Rng((opt.seed ?? 1) * 7919 + 13); this.nextId = 1; this.ev = []; this.over = null; this.orders = {}; this.ticks = {}; this.acts = {}; this.cmds = {}; this.byId = new Map(); this.sol = []; this.squads = []; this.veh = []; this.str = []; this.log = [];
    this.map = opt.mapData || generateMap({ ...opt.map, sides: Math.max(2, opt.teams.length) }, { makePlan }); this.earth = new Earth(this.map); this.grid = new Grid(this.map, this.earth); this.grid.buildings = []; for (const r of this.map.buildings) { const b = new Building(r, this); this.grid.buildings.push(b); this.grid.restamp(b); } this.grid.dirtyNav.length = 0; this.nav = new Nav(this.grid, this.earth);
    this.teams = opt.teams.map((t, i) => ({ i, players: [], tickets: this.rules.tickets, flags: 0, kills: 0, losses: 0, out: false, supplyLost: 0 })); this.players = []; opt.teams.forEach((t, i) => t.players.forEach((p, k) => { const f = p.faction || t.faction, F = FACTIONS[f]; this.teams[i].players.push(this.players.length); this.players.push({ i: this.players.length, team: i, slot: k, name: p.name || 'Player', color: p.color ?? this.players.length, faction: f, side: F, ai: p.ai || null, supply: this.rules.start, men: F.men, income: 0, mapOn: this.rules.minimap === 'always', has: {}, stat: { kills: 0, lost: 0, veh: 0, vehLost: 0, bases: 0, spent: 0, earned: 0, built: 0, shots: 0 }, out: false }); }));
    this.foes = []; this.downs = []; this.fogC = 4.8; this.F = Math.ceil(this.map.size / this.fogC); this.vis = this.teams.map(() => new Uint8Array(this.F * this.F)); this.circles = this.teams.map(() => []);
    this.combat = new Combat(this); this.inf = new Infantry(this); this.squads_ = new Squads(this); this.medical = new Medical(this); this.game = new Rules(this); this.vehicles = NO_VEH; this.build = NO_BUILD; this.mods = [];
    for (const M of modules) this.mods.push(new M(this)); this.lists(); this.see(); for (const m of this.mods) m.start?.(); this.game.start?.(); this.lists(); this.see(); /* once more with the units that stand there now: otherwise the first picture of every battle is dark */
  }
  // --- stepping ----------------------------------------------------------------------------------------------------
  step(cmds) {
    if (this.over && this.tick > this.over.tick + 400) return this.ev; this.ev = this.early || []; this.early = null; this.tick++; if (cmds) for (const c of cmds) this.apply(c); this.lists(); if (this.tick % 5 === 0) this.see();
    for (const r of this.nav.update(9000, this.tick)) { const o = r.owner; if (o.isSquad) this.squads_.pathDone(o, r.paths); else if (o.isVeh) this.vehicles.pathDone(o, r.paths[0], r.paths); else this.squads_.manPath(o, r.paths[0]); }
    this.squads_.step(); this.inf.step(); for (const m of this.mods) m.step?.(); this.combat.step(); this.game.step(); if (this.tick % 20 === 0) this.sweep(); return this.ev;
  }
  // An order while the battle stands still: carried out at once, but as the first of the step to come, so that a recording gives the same battle. Returns what happened; the next step begins with it.
  now(c) { const ev = this.ev, T = this.tick; this.tick = T + 1; this.ev = []; this.apply(c); const L = this.ev; (this.early ||= []).push(...L); this.tick = T; this.ev = ev; return L; }
  lists() { const n = this.teams.length; for (let t = 0; t < n; t++) { const f = this.foes[t] ||= { sol: [], veh: [], str: [], air: [] }; f.sol.length = f.veh.length = f.str.length = f.air.length = 0; (this.downs[t] ||= []).length = 0; } for (const s of this.sol) { if (s.state === 1) this.downs[s.team].push(s); if (s.state === 0 && !s.captive) for (let t = 0; t < n; t++) if (t !== s.team) this.foes[t].sol.push(s); } for (const v of this.veh) if (!v.dead) for (let t = 0; t < n; t++) if (t !== v.team) this.foes[t].veh.push(v); for (const s of this.str) if (!s.gone) for (let t = 0; t < n; t++) if (t !== s.team) this.foes[t].str.push(s); for (const m of this.mods || []) m.lists?.(); }
  sweep() { let n = 0; for (const s of this.sol) { if (s.state === 2 && this.tick - s.deadT > 2400) { this.byId.delete(s.id); this.ev.push({ t: 'del', id: s.id }); continue; } this.sol[n++] = s; } this.sol.length = n; n = 0; for (const q of this.squads) { if (q.gone) { this.byId.delete(q.id); continue; } this.squads[n++] = q; } this.squads.length = n; n = 0; for (const s of this.str) { if (s.gone && this.tick - s.goneT > 200) { this.byId.delete(s.id); continue; } this.str[n++] = s; } this.str.length = n; }
  // --- fog of war: union of circles ---------------------------------------------------------------------------------
  see() {
    const F = this.F, c = this.fogC, dusk = this.map.time === 'dusk' ? .85 : 1, dust = this.storm?.on ? this.storm : null; for (let t = 0; t < this.teams.length; t++) { const V = this.vis[t], L = this.circles[t]; V.fill(0); L.length = 0; const add = (x, y, r) => { if (dust) r *= dust.view(x, y); for (const o of L) if (r <= o[2] + 3 && Math.abs(o[0] - x) < 3.5 && Math.abs(o[1] - y) < 3.5) return; L.push([x, y, r]); };
      for (const s of this.sol) if (s.team === t && !s.state && !s.captive && s.mode !== 2 && s.mode !== 4) add(s.x, s.y, s.sight * dusk * .92); for (const v of this.veh) if (v.team === t && !v.dead && !v.empty) add(v.x, v.y, v.def.sight * dusk * (v.cls === 'heli' ? 1.1 : 1)); for (const b of this.str) if (b.team === t && !b.gone && b.def.sight) add(b.x, b.y, (b.built < 1 ? 14 : b.def.sight) * dusk); for (const m of this.mods) m.sight?.(t, add); this.game.sight?.(t, add);
      for (const [x, y, r] of L) { const j0 = clamp(Math.floor((y - r) / c), 0, F - 1), j1 = clamp(Math.floor((y + r) / c), 0, F - 1); for (let j = j0; j <= j1; j++) { const dy = (j + .5) * c - y, h = r * r - dy * dy; if (h <= 0) continue; const w = Math.sqrt(h), i0 = clamp(Math.floor((x - w) / c + .5), 0, F), i1 = clamp(Math.floor((x + w) / c + .5), 0, F); if (i1 > i0) V.fill(1, j * F + i0, j * F + i1); } } }
  }
  visible(team, x, y) { if (!this.rules.fog || team < 0) return true; /* spectators see everything */ const F = this.F, i = Math.floor(x / this.fogC), j = Math.floor(y / this.fogC); return i >= 0 && j >= 0 && i < F && j < F && this.vis[team][j * F + i] > 0; }
  knows(team, e) { return e.team === team && !e.captive || team < 0 || !this.rules.fog || (e.seen ? e.seen[team] > this.tick : !!e.men?.some(m => m.seen[team] > this.tick)); } // a squad is known by any of its men, our own captured men only while somebody of ours sees them
  // --- helpers for the modules --------------------------------------------------------------------------------------
  floorAt(x, y) { const q = this.grid.idx(x, y); return q >= 0 && this.grid.t[q] & F_DECK ? Math.max(this.map.hAt(x, y), this.vehicles.deckAt(x, y)) : this.map.hAt(x, y) - this.earth.depth(x, y); }
  src(s) { return { id: s.id, team: s.team, pl: s.pl, x: s.x, y: s.y, sq: s.sq?.id || 0, sid: s.st || 0, vid: s.mode === 2 ? s.veh : 0 }; }
  reveal() {}
  note(pl, k, ref, x = {}) { this.ev.push({ t: 'note', pl, k, id: ref?.id, x: ref?.x, y: ref?.y, ...x }); }
  enemyBase(team, x, y) { let b = null, d = 1e9; for (const s of this.str) if (!s.gone && s.def.base && s.team !== team) { const k = len(s.x - x, s.y - y); if (k < d) { d = k; b = s; } } if (b) return b; const S = this.map.starts; for (let t = 0; t < S.length; t++) if (t !== team) { const k = len(S[t].x - x, S[t].y - y); if (k < d) { d = k; b = S[t]; } } return b; }
  credit(sh, s) { if (sh.pl === undefined || sh.pl === null || sh.team === s.team || s.captive) return; const P = this.players[sh.pl]; if (P) P.stat.kills++; const k = this.byId.get(sh.id); if (k && k.xp !== undefined) { k.kills++; k.xp += 2; const r = k.xp >= 16 ? 3 : k.xp >= 8 ? 2 : k.xp >= 3 ? 1 : 0; if (r > k.rank) { k.rank = r; this.ev.push({ t: 'rank', id: k.id, r }); } } const q = this.byId.get(sh.sq); if (q) q.kills++; this.teams[sh.team].kills++; }
  died(s, sh, why) { const q = s.sq; this.nav.cancel(s); this.squads_.leavePost(s); s.legs.length = 0; s.act = null; if (s.mode === 1 && this.grid.buildings[s.b]) this.grid.buildings[s.b].men--; if (q) { const i = q.men.indexOf(s); if (i >= 0) q.men.splice(i, 1); } if (!s.captive) { this.players[s.pl].stat.lost++; this.teams[s.team].losses++; this.game.manLost(s); } /* a prisoner was counted when he gave up, captives.js */ this.ev.push({ t: 'die', id: s.id, x: s.x, y: s.y, why, by: sh?.id }); }
  lostSquad(q) { this.nav.cancel(q); if (q.veh) return; this.ev.push({ t: 'say', k: 'lost', pl: q.pl, sq: q.id, x: q.x, y: q.y }); }
  collapse(b, down, sh) { for (const s of this.sol) { if (s.mode !== 1 || s.b !== b.id) continue; const [u, v] = b.local(s.x, s.y), i = Math.floor(u / 3.6), j = Math.floor(v / 3.6), hit = b.dead || down.some(d => d[0] === i && d[1] === j && d[2] <= s.fl); if (!hit) continue; if (s.state > 1) { s.mode = 0; s.b = -1; s.h = this.map.hAt(s.x, s.y); continue; } /* the dead come down with their floor */ s.mode = 0; b.men--; s.b = -1; s.fl = 0; s.legs.length = 0; this.squads_.leavePost(s); s.goal = null; s.stairH = undefined; this.combat.hurt(s, 45 + this.rng.f() * 130, sh, 'collapse'); } }
  cost(pl, base) { return Math.round(base * (1 - Math.min(.2, .02 * (this.players[pl].disc || 0)))); }
  pay(pl, c) { const P = this.players[pl]; if (P.supply < c) return false; P.supply -= c; P.stat.spent += c; return true; }
  army(pl) { let n = 0; for (const s of this.sol) if (s.pl === pl && s.state < 2 && !s.captive && !s.sq?.veh) n++; for (const v of this.veh) if (v.pl === pl && !v.dead) n += v.def.slots; return n; }
  // --- commands: {p: player, c: name, ...}. ids of units the player may use are checked here ---------------------------
  apply(c) { const P = this.players[c.p]; if (!P || P.out && c.c !== 'say') return; const f = this.cmds[c.c] || CMDS[c.c]; if (f) { f(this, c, P); this.game.mode?.heard?.(this, this.game, c, P); } }
  mine(c) { const out = []; for (const id of c.ids || []) { const o = this.byId.get(id); if (o && this.players[c.p].team === o.team && (o.pl === c.p || this.players[o.pl]?.share) && !o.dead && !o.gone) { o.who = c.p; /* who gave the last order, for units that a team shares */ out.push(o); } } return out; }
}
export const spreadOut = (n, x, y, dir, gap) => { const out = []; for (let i = 0; i < n; i++) { const k = ((i + 1) >> 1) * (i & 1 ? 1 : -1) * gap; out.push([x - sin(dir) * k, y + cos(dir) * k]); } return out; };
export const CMDS = {
  // orders for any mix of squads and vehicles. o = order name, several units spread side by side
  order(w, c, P) { const U = w.mine(c), S = U.filter(u => u.isSquad), V = U.filter(u => u.isVeh), dir = c.dir ?? (U[0] ? atan2(c.y - U[0].y, c.x - U[0].x) : 0), at = spreadOut(S.length, c.x, c.y, dir, 15); S.sort((a, b) => a.id - b.id); S.forEach((s, i) => { const o = { t: c.o, x: at[i][0], y: at[i][1], dir: c.dir, run: c.run, b: c.b, f: c.f, s: c.s, v: c.v, id: c.id, w: c.w, r: c.r, pts: c.pts, n: c.n, mode: c.mode || c.m }; if (c.o === 'fire' || c.o === 'drone') { o.x = c.x; o.y = c.y; if (c.o === 'drone' && w.drones) { w.drones.order([s], c, P); return; } if (w.arty?.spot(s, c)) return; } w.squads_.give(s, o, c.q); }); const H = V.filter(v => v.cls === 'heli' && w.air), A = V.filter(v => !H.includes(v) && w.arty && w.arty.gunOf(v) >= 0), G = V.filter(v => !H.includes(v) && !(A.includes(v) && c.o === 'fire')); if (H.length) w.air.order(H, c); for (const v of A) if (c.o === 'fire') w.arty.order(v, c); else w.arty.moved(v, c); if (G.length) w.vehicles.order(G, c); if (U.length) w.ev.push({ t: 'say', k: 'ack', pl: c.p, sq: U[0].id, o: c.o }); void P; },
  stance(w, c) { for (const s of w.mine(c)) if (s.isSquad) s.st = c.v; }, hold(w, c) { for (const s of w.mine(c)) s.hold = !!c.v; }, drill(w, c) { for (const s of w.mine(c)) s.drill = c.v; },
  stop(w, c) { for (const s of w.mine(c)) if (s.isSquad) w.squads_.give(s, { t: 'hold' }); else if (s.cls === 'heli' && w.air) w.air.stop(s); else if (s.isVeh) { w.arty?.clear(s, 1); w.vehicles.stop(s); } },
  smoke(w, c) { for (const q of w.mine(c)) if (q.isSquad) { let n = 0; for (const s of q.fit) if (n < 2 && s.smokes > 0 && s.mode !== 2 && len(c.x - s.x, c.y - s.y) < 200) { const d = len(c.x - s.x, c.y - s.y) || 1, k = Math.min(1, 29 / d), o = (n - .5) * 5; if (w.inf.throw_(s, 'smoke', s.x + (c.x - s.x) * k - (c.y - s.y) / d * o, s.y + (c.y - s.y) * k + (c.x - s.x) / d * o)) n++; } } else if (q.cls === 'heli' && w.air) w.air.flare(q); else w.vehicles.smoke(q); },
  grenade(w, c) { for (const q of w.mine(c)) if (q.isSquad) { let n = 0; for (const s of q.fit) if (n < 2 && s.nades > 0 && len(c.x - s.x, c.y - s.y) < 27 && w.inf.throw_(s, 'frag', c.x + w.rng.range(-1, 1), c.y + w.rng.range(-1, 1))) n++; if (!n) w.note(c.p, 'far', q); } },
  // squads: disband, merge, split
  disband(w, c) { for (const s of w.mine(c)) if (s.isSquad) w.game.disband(s); else if (s.isVeh) w.vehicles.scrap?.(s); else w.build.sell?.(s, c.p); },
  merge(w, c) { const S = w.mine(c).filter(s => s.isSquad); if (S.length < 2) return; const a = S.sort((x, y) => y.men.length - x.men.length || x.id - y.id)[0]; for (const b of S) if (b !== a && a.men.length + b.men.length <= 14) { for (const m of b.men) { m.sq = a; m.team2 = a.men.length & 1; a.men.push(m); } b.men = []; b.gone = 1; w.nav.cancel(b); } a.n0 = Math.max(a.n0, a.men.length); w.squads_.give(a, { t: 'move', x: a.x, y: a.y }); w.ev.push({ t: 'squads', pl: c.p, sel: [a.id] }); },
  split(w, c) { for (const a of w.mine(c)) if (a.isSquad && a.men.length > 1) { const M = c.men ? a.men.filter(m => c.men.includes(m.id)) : a.men.filter(m => m.team2 === 1); if (!M.length || M.length === a.men.length) continue; const b = w.squads_.create(a.pl, a.kind, a.x, a.y, { roles: [] }); b.vet = a.vet; for (const m of M) { a.men.splice(a.men.indexOf(m), 1); m.sq = b; b.men.push(m); } b.n0 = b.men.length; a.n0 = a.men.length; a.men.forEach((m, i) => { m.team2 = i & 1; }); b.men.forEach((m, i) => { m.team2 = i & 1; }); b.x = a.x; b.y = a.y; w.ev.push({ t: 'squads', pl: c.p, sel: [a.id, b.id] }); } },
  ping(w, c, P) { w.ev.push({ t: 'ping', pl: c.p, team: P.team, x: c.x, y: c.y, k: c.k || 'look' }); }, say(w, c, P) { w.ev.push({ t: 'chat', pl: c.p, team: c.team ? P.team : -1, text: String(c.text || '').slice(0, 200) }); }, share(w, c, P) { P.share = !!c.v; }, giveup(w, c, P) { w.game.surrender(P); },
  // what a computer general is up to, for the report after the battle (src/ai): k = text key, pts = where, units = who, f = flag id or -1. Events 'plan' of build.js and trench.js have an id and no pts
  plan(w, c, P) { w.ev.push({ t: 'plan', pl: c.p, team: P.team, k: String(c.k || '').slice(0, 24), pts: (c.pts || []).slice(0, 12), units: (c.units || []).slice(0, 40), f: c.f ?? -1 }); },
};
// Stand-ins until the real modules are loaded
const NO_VEH = { deckAt: () => -99, rider() {}, board() {}, room: () => 0, order() {}, stop() {}, smoke() {}, hitGun() {}, hitBlast() {}, pathDone() {} }, NO_BUILD = { damage() {} };
export { SQUADS, VEHICLES, STRUCTURES, STRIKES, WEAPONS, INF };
