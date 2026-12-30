// Work bench for the tests of aircraft, drones, artillery and anti-air: worlds with ready bases and vehicles in a line of code. Uses vehicles.js and build.js when they exist, otherwise the small stand-ins below.
// world() makes a world, veh / str / sq put things into it, run() plays it, gone() takes things out again, again() empties the whole world for the next run.
import { World } from '../../src/sim/world.js'; import { generateMap } from '../../src/sim/mapgen.js'; import { makePlan } from '../../src/sim/bplan.js';
import { VEHICLES, STRUCTURES } from '../../src/sim/data/units.js'; import { Vehicle } from '../../src/sim/vehicle/unit.js'; import { Structure } from '../../src/sim/structure.js';
import { Air } from '../../src/sim/air.js'; import { Drones } from '../../src/sim/drones.js'; import { Artillery } from '../../src/sim/artillery.js';
import { clamp, atan2, cos, sin, len, turn, Rng } from '../../src/sim/gmath.js';
const get = async (f, n) => { try { return (await import(f))[n]; } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') { console.log('cannot use ' + f + ': ' + e.message); } return null; } };
export const stubs = process.argv.includes('--stubs'), Real = { Vehicles: stubs ? null : await get('../../src/sim/vehicles.js', 'Vehicles'), Build: stubs ? null : await get('../../src/sim/build.js', 'Build'), Trench: stubs ? null : await get('../../src/sim/trench.js', 'Trench'), Supply: stubs ? null : await get('../../src/sim/supply.js', 'Supply') };

export class StubVehicles {
  constructor(w) { this.w = w; w.vehicles = this; }
  create(pl, kind, x, y, dir = 0) { const w = this.w, D = VEHICLES[kind], v = new Vehicle(w, pl, D, x, y, dir); v.h = v.ph = w.map.hAt(x, y); w.veh.push(v); w.byId.set(v.id, v); if (D.men) for (let i = 0; i < D.men; i++) v.crew.push({ seat: i }); return v; }
  order(L, c) { for (const v of L) { if (c.o === 'move' || c.o === 'attack') this.go(v, c.x, c.y, { dir: c.dir }); v.order = { t: c.o, x: c.x, y: c.y }; } }
  go(v, x, y, o = {}) { v.goal = { x, y, dir: o.dir }; v.want = 0; }
  stop(v) { v.goal = null; v.order = null; } smoke(v) { v.smokeT = this.w.tick + 200; } pathDone() {} rider() {}
  room(v) { return v.seats - v.riders.length; }
  board(s, v) { if (this.room(v) <= 0) return; v.riders.push(s); s.mode = 2; s.veh = v.id; s.seat = v.riders.length; }
  hitGun(v, W, x, y, z, sh) { if (v.cls === 'heli') return this.w.air.gunHit(v, W, x, y, z, sh); this.hurt(v, W.pen > 1 ? W.pen * .8 : v.soft ? W.dmg * .05 : 0, sh); }
  hitBlast(v, k, x, y, sh, direct, W) { if (v.cls === 'heli') return this.w.air.blastHit(v, k, x, y, sh, direct, W); this.hurt(v, k * (.9 + this.w.rng.f() * .2), sh); }
  hurt(v, k, sh) { if (v.dead) return; v.hp -= k; if (v.hp <= 0) this.destroy(v, sh, 'burn'); }
  destroy(v, sh, how) { if (v.dead) return; v.dead = 1; v.hp = 0; v.deadT = this.w.tick; this.w.ev.push({ t: 'vdead', id: v.id, how, by: sh?.id }); }
  step() {
    const w = this.w; for (const v of w.veh) { if (v.cls === 'heli' || v.dead) continue; v.px = v.x; v.py = v.y; v.ph = v.h; v.pdir = v.dir; if (v.def.towed) v.deploy = clamp(v.deploy + (v.want ? 1 / 7 : -1 / 13) * .05, 0, 1); let sp = 0; const g = v.goal; if (g && !(v.deploy > 0)) { const dx = g.x - v.x, dy = g.y - v.y, d = len(dx, dy); if (d < .5) { v.goal = null; v.arrived = w.tick; if (g.dir !== undefined) v.dir = g.dir; } else { const a = atan2(dy, dx); v.dir = turn(v.dir, a, 1.6 * .05); sp = Math.min(v.def.v, d * 1.5 + .3); v.x += dx / d * sp * .05; v.y += dy / d * sp * .05; } } v.spd = sp; v.vx = cos(v.dir) * sp; v.vy = sin(v.dir) * sp; v.h = w.map.hAt(v.x, v.y); v.path = g ? { n: 1 } : null; }
  }
}
export class StubBuild {
  constructor(w) { this.w = w; w.build = this; this.plans = []; }
  place(pl, kind, x, y, dir = 0) { const w = this.w, s = new Structure(w, pl, kind, x, y, dir); s.built = 1; s.began = 1; s.hp = STRUCTURES[kind].hp; s.crates = STRUCTURES[kind].crates || 0; w.str.push(s); w.byId.set(s.id, s); return s; }
  damage(s, k, sh) { if (s.gone) return; s.hp -= k; if (s.hp <= 0) { s.gone = 1; s.goneT = this.w.tick; this.w.ev.push({ t: 'sdead', id: s.id, by: sh?.id }); } }
  charge() { return true; } zones() { return []; }
}
// --- worlds ----------------------------------------------------------------------------------------------------------
const maps = new Map();
// A meadow without anything on it (size in metres), or a generated map; every call returns a fresh copy
export function mapOf(o) { const k = JSON.stringify(o); let m = maps.get(k); if (!m) { m = generateMap({ size: 'small', theme: 'autumn', seed: 4, sides: 2, ...(o.flat ? { towns: 0, woods: 0, rivers: 0, hills: 0 } : {}), ...o }, { makePlan }); if (o.flat) { m.H.fill(0); m.surf.fill(1); m.roadD.fill(255); if (m.lines) m.lines.length = 0; m.statics.n = 0; for (const q of Object.keys(m.statics)) if (m.statics[q]?.length) m.statics[q] = m.statics[q].slice(0, 0); m.buildings.length = 0; if (m.roads) m.roads.length = 0; m.water?.fill?.(0); m.waterLevel = -99; } maps.set(k, m); } return copy(m); }
function copy(o) { if (!o || typeof o !== 'object') return o; if (ArrayBuffer.isView(o)) return o.slice(); if (Array.isArray(o)) return o.map(copy); const n = Object.create(Object.getPrototypeOf(o)); for (const k of Object.keys(o)) n[k] = copy(o[k]); return n; }
export const CITY = { seed: 977, size: 'medium', theme: 'winter', towns: 2, rivers: 0, woods: 1, hills: 0, city: 'city' };
export function world({ map = { flat: 1 }, seed = 1, a = 'west', b = 'east', rules = {}, mods = [] } = {}) {
  const w = new World({ mapData: mapOf(map), seed, map: {}, teams: [{ faction: a, players: [{ name: 'A' }] }, { faction: b, players: [{ name: 'B' }] }], rules: { endless: 1, tickets: 9999, drops: 0, flagTrench: 0, ...rules } }, { makePlan, modules: [Real.Vehicles || StubVehicles, Real.Trench, Real.Build || StubBuild, Real.Supply, Artillery, Drones, Air, ...mods].filter(Boolean) }); clean(w); w.game.check = () => {}; return w; // nobody loses for lack of a base
}
// The tests set up their own bases
export function clean(w) { for (const s of w.str) { s.gone = 1; w.byId.delete(s.id); } w.str.length = 0; for (const s of w.sol) w.byId.delete(s.id); w.sol.length = 0; for (const q of w.squads) w.byId.delete(q.id); w.squads.length = 0; for (const v of w.veh) w.byId.delete(v.id); w.veh.length = 0; w.lists(); }
export function veh(w, pl, kind, x, y, dir = 0) { const v = w.vehicles.create(pl, kind, x, y, dir); w.lists(); return v; }
export function str(w, pl, kind, x, y, dir = 0) { const b = w.build; let s = b.place(pl, kind, x, y, dir, 1); if (!s?.isStr) s = w.str[w.str.length - 1]; if (s.built < 1) { s.built = 1; s.began = 1; s.hp = s.max; } w.lists(); return s; }
export function sq(w, pl, kind, x, y, dir = 0, o = {}) { const q = w.squads_.create(pl, kind, x, y, { dir, ...o }); w.lists(); return q; }
// Empties a world for the next run, which is much cheaper than making a new one (.15 s each). The clock and the numbers of things go on, the random numbers start again from the seed
export function again(w, seed = 1) {
  const A = w.air; for (const v of w.veh.slice()) w.vehicles.remove?.(v); for (const s of w.str.slice()) w.build.vanish?.(s); for (const q of w.squads.slice()) w.game.disband(q); for (const L of [w.drones.list, A.planes]) { for (const d of L) { d.gone = true; w.byId.delete(d.id); } L.length = 0; }
  for (const L of [A.crates, A.jobs, A.jump, A.turn, A.burns, A.waves, A.thr, w.arty.air, w.combat.list, w.combat.fires, w.combat.smoke, ...w.arty.heard]) L.length = 0; A.busy = {}; for (const P of w.players) { P.strikes = {}; P.drops = {}; } clean(w); Object.assign(w.rng, new Rng(seed)); return w;
}
// Takes things out of the world without a trace, so that one world can serve for many runs
export function gone(w, ...L) { for (const o of L) { if (o.isSquad) { w.game.disband(o); continue; } if (o.isVeh && w.vehicles.remove) w.vehicles.remove(o); o.dead = o.gone = true; w.byId.delete(o.id); const A = o.isVeh ? w.veh : w.str, i = A.indexOf(o); if (i >= 0) A.splice(i, 1); } w.combat.fires.length = 0; w.combat.smoke.length = 0; w.lists(); }
// Runs until fn returns true or the seconds are over; returns the seconds that passed. on(e) sees every event.
export function run(w, sec, fn, on) { const n = Math.round(sec * 20); for (let i = 1; i <= n; i++) { w.step(); if (on) for (const e of w.ev) on(e); if (fn && fn(i / 20)) return i / 20; } return sec; }
export const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
