// Ground vehicles: the module that owns w.veh. The parts live in src/sim/vehicle/: unit.js (data of one vehicle), drive.js, traffic.js, decks.js (bridges), guns.js, damage.js, crew.js, work.js (repair, smoke, tow, bridge tank ...), orders.js.
// Helicopters are entries of w.veh too; air.js moves and arms them, this module only gives them crews, passengers and their end.
//
// Functions for other modules (w.vehicles.*):
//   create(pl, kind, x, y, dir) -> vehicle    order(list, cmd)    stop(v)    go(v, x, y, {dir, hard, rev})    drive(v, x, y, {dir}) and then v.arrived = tick or v.noway = tick (for v.auto vehicles; routes keep to roads by themselves)    halt(v)
//   room(v, squad) free places    board(soldier, v)    unload(v, {sq, quick, dir})    bailOut(v)    rider(soldier)    coming(v)    hitGun, hitBlast, mineHit(v, W, x, y, sh), harm(v, points, sh)    destroy(v, sh, how)
//   repair(v, points)    service(v, points, ammoShare) -> {hp, ammo} used    smoke(v) = launchers(v)    scrap(v) (half price back)    remove(v) (gone without a trace)    deckAt(x, y) height of a bridge deck, -99 if none    bridgeBlast    bridges[] laid bridges    knots {on, ask, back, fail, drop} = how knots of vehicles were undone: driven round, others made room, made room for others, no way found, given up (plan.js)
// Commands: order {ids, o, ...} with the types listed in orders.js, unload {ids, x, y}, popsmoke {ids}, bail {ids} (crew leaves the vehicle), detonate {ids} (land drone),
//   leaf {ids} (cut branches and cover the vehicle, 12 s standing, trees or bushes within 40 m),   direct {id, on}, aim {id, x, y, h, sec}, fire {id, x, y, h, sec} = the player's own hand on the gun (sec 0 main gun, 1, 2 the other guns of the turret)
// Squad order: repair {id} for squads with engineers
// Events: vfire {id, g, w, x, y, z, a, e} per shell, once per burst of a machine gun    vhit {id, x, y, z, k: pen | splash | gun | mine, f side, d points}    vdead {id, how: burn | cook | crash | bomb, by}    bail {id, n}    launchers {id, dir, n}    nofire {id, why, loadT}
//   track {id, k: 1 track | 2 engine}, fixed {id}, fix {id, s}, vburn {id}, cook {id, x, y, z}, crush {id, x, y, k}, load {id, s, n}, boarded {id, sq}, exit {id, s}, dismounted {id, sq}, hitcrew {id, seat}, swap {id, seat, s}, empty {id}, capture {id, pl, from}, crewed {id, pl, sq}
//   leaf {id, k: cut (x, y = the tree, T ticks) | done | off (n = share knocked off)}   v.leaf 0..1 = share of the hull under branches
//   hitch {id, g, on}, hooked, unhooked {id, g}, deploy {id, on, T}, bridge {k: lay | laid | take | taken | down, id, x, y, dir}, swim {id, on}, scrap {id, x, y, kind}, why {id, k}
// Notes (feed keys): noroute, auto, track, engine, driver, vempty, captured, taken, vlost, cant, noammo, noline, far, nosmoke, noleaf, leaffull, notow, nobridge, nogap, widegap, nobank, whole, notools, scrapfire, rev_edge, rev_water, rev_house, rev_wreck, rev_trench, rev_block
import { TURN } from './fault.js'; import { len, wrap, cos, sin } from './gmath.js';
import { VEHICLES } from './data/units.js';
import { F_DEEP, F_DECK } from './grid.js';
import { Vehicle, SWIMS } from './vehicle/unit.js';
import { DRIVE, NEED, lap } from './vehicle/drive.js';
import { TRAFFIC } from './vehicle/traffic.js';
import { PLAN } from './vehicle/plan.js';
import { DECKS } from './vehicle/decks.js';
import { GUNS } from './vehicle/guns.js';
import { DAMAGE } from './vehicle/damage.js';
import { CREW } from './vehicle/crew.js';
import { WORK } from './vehicle/work.js';
import { ORDERS } from './vehicle/orders.js';
export { Vehicle };

export class Vehicles {
  constructor(w) {
    this.w = w; w.vehicles = this; this.decks = []; this.bridges = []; this.pops = []; const cells = () => [0, 1, 2].map(k => new Uint8Array(k ? w.map.C * w.map.C : 0)); this.park = cells(); this.parkQ = [[], [], []]; this.gaps = cells(); this.gapsT = [-9999, -9999, -9999]; this.squeezes = 0; this.searches = 0; this.planT = -1; this.knots = { on: 0, ask: 0, back: 0, fail: 0, drop: 0 }; this.initDecks(); const T = () => w.vehicles;
    w.acts.board = (s, A) => T().queueing(s, A); w.acts.fix = (s, A) => T().fixAct(s, A); const all = (w, c) => w.mine(c).filter(v => v.isVeh && !v.auto);
    w.cmds.unload = (w, c) => { for (const v of all(w, c)) if (v.cls === 'heli' && w.air) w.air.order([v], { ...c, o: 'unload' }); else T().give(v, { t: 'unload', x: c.x, y: c.y, dir: c.dir }, c.q); };
    w.cmds.popsmoke = (w, c) => { for (const v of all(w, c)) if (v.cls === 'heli' && w.air) w.air.flare(v); else T().launchers(v, 1); }; w.cmds.leaf = (w, c) => { for (const v of all(w, c)) if (T().canLeaf(v)) T().give(v, { t: 'leaf' }, c.q); }; w.cmds.bail = (w, c) => { for (const v of all(w, c)) if (v.cls !== 'heli') T().bailOut(v); }; w.cmds.detonate = (w, c) => { for (const v of all(w, c)) T().detonate(v); }; this.directCmds(w); this.wire();
  }
  // Repairs of vehicles are ours, repairs of structures belong to build.js: whoever registers the order first, both work
  wire() { const w = this.w, T = () => w.vehicles, a = w.orders.repair, b = w.ticks.repair, who = o => w.byId.get(o.v ?? o.id ?? o.s); if (a?.mine) return; const f = w.orders.repair = (sq, o) => { const e = who(o); if (e?.isVeh) T().fixOrder(sq, o, e); else if (a) a(sq, o); else sq.order = null; }; f.mine = 1; w.ticks.repair = (sq, o, men) => { const e = who(o); if (e?.isVeh || !e && !b) T().fixTick(sq, o, men, e); else b?.(sq, o, men); }; }
  start() { this.wire(); }

  // A new vehicle with its crew. Moves aside a little if the place is taken.
  create(pl, kind, x, y, dir = 0) {
    const w = this.w, D = VEHICLES[kind]; if (!D) return null; const v = new Vehicle(w, pl, D, x, y, dir); if (v.cls !== 'heli') { const p = this.freeSpot(v, x, y); v.x = v.px = v.mx = p[0]; v.y = v.py = v.my = p[1]; } w.veh.push(v); w.byId.set(v.id, v); v.c = cos(dir); v.s = sin(dir); if (v.cls === 'heli') { v.h = v.ph = w.map.hAt(v.x, v.y); } else { this.ground(v, 1); v.ph = v.h; v.ppitch = v.pitch; v.proll = v.roll; } for (const g of v.guns) if (this.ours(g)) v.reach = Math.max(v.reach, g.W.range); this.man(v); this.glue(v); for (const s of v.crew) { s.px = s.x; s.py = s.y; s.ph = s.h; } return v;
  }
  // Closest place where the hull touches neither walls nor other hulls
  freeSpot(v, x, y) { const w = this.w, C = w.nav.clr[v.nk], N = w.veh.filter(o => o !== v && this.solid(o) && Math.abs(o.x - x) < 75 && Math.abs(o.y - y) < 75), ok = (X, Y) => { const q = w.grid.idx(X, Y); if (q < 0 || C[q] < NEED[v.nk]) return false; for (const o of N) if (Math.abs(o.x - X) < 13 && Math.abs(o.y - Y) < 13 && lap(X, Y, v.dir, v.box, o.x, o.y, o.dir, o.box, .4) > 0) return false; return true; }; if (ok(x, y)) return [x, y]; for (let r = 2; r < 60; r += 2) for (let k = 0; k < 8 + (r >> 1); k++) { const a = k / (8 + (r >> 1)) * 6.283, X = x + cos(a) * r, Y = y + sin(a) * r; if (ok(X, Y)) return [X, Y]; } return [x, y]; }
  // For the economy: send an automatic vehicle somewhere
  drive(v, x, y, o = {}) { v.order = null; v.queue.length = 0; this.go(v, x, y, { dir: o.dir, hard: o.dir !== undefined ? 1 : 0 }); }

  step() {
    const w = this.w, t = w.tick, L = []; for (const v of w.veh) if (!(v.cls === 'heli' && w.air)) { L.push(v); v.px = v.x; v.py = v.y; v.ph = v.h; v.pdir = v.dir; v.ppitch = v.pitch; v.proll = v.roll; for (const g of v.guns) { g.pa = g.a; g.pe = g.e; } } else if (!v.dead) { w[TURN] = v; this.crewStep(v); if (v.line.length) v.line.length = 0; }
    if (t % 4 === 0 && w.combat.list.length) this.alarm(); if (t % 40 === 7) this.helpers(); this.stepPops(); this.stepDecks(); for (const v of L) if (!v.dead) { w[TURN] = v; this.tick(v); } for (const v of L) if (!v.dead && v.tow) { w[TURN] = v; this.follow(v); } for (const v of L) if (!v.dead && (v.crew.length || v.riders.length)) { w[TURN] = v; this.glue(v); } w[TURN] = null;
  }
  tick(v) {
    const w = this.w, t = w.tick, k = t + v.id; this.crewStep(v); if (v.out) this.stepOut(v); if (v.fireT) { this.burning(v); if (v.dead) return; } if (v.work?.t0 !== undefined) this.stepWork(v); if (v.def.bomb && v.order) { this.bombTick(v, v.order); if (v.dead) return; } if (k % 8 === 0) this.think(v); if (k % 20 === 0) { this.rest(v); this.habit(v); }
    if (v.towed) { for (const g of v.guns) if (this.ours(g)) this.feed(v, g, 0); if (v.fm && !v.deploy) { const p = w.byId.get(v.towed); if (p && p.order?.t !== 'unhitch' && !p.work) this.give(p, { t: 'unhitch' }); } return; }
    if (k % 10 === 0 && (v.leaf > 0 || v.net || v.stealthK !== (v.def.stealth || 1))) this.hide(v); if (k % 5 === 0 || !v.near.length && k % 2) this.mates(v); if (k % 3 === 0) this.look(v); if (k % 10 === 0) this.jam(v); if (k % 20 === 0) this.watch(v); if (SWIMS.has(v.kind)) { const q = w.grid.idx(v.x, v.y), f = q >= 0 ? w.grid.t[q] : 0; v.swim = f & F_DEEP && !(f & F_DECK) ? 1 : 0; }
    if (v.way || v.spd || v.face !== null || v.kt || v.man || v.rc) { this.steer(v); v.settle = 12; } if (v.settle > 0 || k % 10 === 0) { const d = this.ground(v); if (v.settle > 0 && d < .01) v.settle--; } if (v.setup) this.setUp(v); this.people(v); if (v.guns.length) this.shootAll(v);
  }

  // --- for replays and tests -----------------------------------------------------------------------------------------
  hash(h) { for (const v of this.w.veh) { h.n(v.spd).n(v.deploy).i(v.tow | 0).i(v.crew.length * 16 + v.riders.length).i(v.smokes | 0).i(v.pl).i(v.imm); for (const g of v.guns) h.n(g.a).n(g.e).i(g.mag | 0).i(g.ammo | 0).i(g.tgt | 0); } for (const d of this.decks) h.i(d.id).n(d.hp).n(d.k); }
  check(bad) {
    const w = this.w, say = (m, v) => bad.push(`${m} #${v?.id ?? '?'} ${v?.kind || ''}`); for (const v of w.veh) { if (![v.spd, v.pitch, v.roll, v.vx, v.vy, v.wheel, v.deploy].every(Number.isFinite)) say('vehicle not finite', v); for (const g of v.guns) { if (![g.a, g.e].every(Number.isFinite)) say('gun not finite', v); if (g.mag < 0 || g.ammo < 0) say('gun with negative ammunition', v); } if (w.byId.get(v.id) !== v) say('vehicle not in index', v); if (Math.abs(wrap(v.dir)) > 7) say('vehicle angle', v);
      const S = new Set(); for (const L of [v.crew, v.riders]) for (const s of L) { if (s.mode !== 2 || s.veh !== v.id) say('man on board who is somewhere else', v); if (S.has(s.seat)) say('two men on one seat', v); S.add(s.seat); } if (v.dead && S.size) say('men in a wreck', v); if (v.cls !== 'heli' && v.riders.length > v.seats + v.top) say('too many riders', v); if (v.crew.length > v.def.men) say('too many crew', v); if (v.tow && w.byId.get(v.tow)?.towed !== v.id && !v.work) say('gun does not know its truck', v); if (v.towed && w.byId.get(v.towed)?.tow !== v.id && w.byId.get(v.towed)?.work?.id !== v.id) say('truck does not know its gun', v); if (!v.dead && v.def.men && !v.crew.length && !v.empty && !v.swapT && w.tick - v.born > 2 && !v.riders.length && !(v.medOut > w.tick)) say('no crew but not abandoned', v); }
    for (const s of w.sol) if (s.mode === 2 && s.state < 2) { const v = w.byId.get(s.veh); if (v && !v.crew.includes(s) && !v.riders.includes(s)) bad.push(`man #${s.id} rides without a seat`); }
  }
}
// All parts share one name space: a name that exists twice would silently replace the first one
for (const part of [DRIVE, TRAFFIC, PLAN, DECKS, GUNS, DAMAGE, CREW, WORK, ORDERS]) for (const k of Object.keys(part)) { if (k in Vehicles.prototype) throw new Error('two functions of the vehicle module are called ' + k); Vehicles.prototype[k] = part[k]; }
