// SANDBOX: a field to try things out. rules.sandbox = { free, instant, place, tech, god, enemy: none | idle | ai } (build.js and training.js read free, instant and tech themselves).
// COMMANDS   spawn { kind, x, y, team, dir, n, vet, v } puts squads, vehicles or structures of any side on the field (only with place: true)      wipe { x, y, r, team } takes units and structures away again      heal { ids } makes own units whole
//   stance2 { v, team, later } orders for the sides that nobody leads (team missing = all others): everybody of them on the field follows at once, and so does whoever is put down later (later: 1 = only those). spawn.v = the same for these units only
//     stand    stay there and shoot back        hold    defend this place: man the houses next to them, come back when they were driven off        attack    the way to the nearest unit, base or flag of the others, then to the next (default)        none    leave them alone: a general or the player himself leads this side
//     at the start: attack; standing targets (enemy idle): stand; a general of their own (enemy ai): none
// STATE G.m = { n: how many things were put there, v: [order of each side], L: [{ id, team, pl, card, v, st: '' new | 'post' | 'on', x, y, dir, b: house }], B: forces on their way (brain.js) }
import { SQUADS, VEHICLES, STRUCTURES } from '../data/units.js';
import { len, cos, sin, clamp } from '../gmath.js';
import { put, takeOff, home, facing, muster, alive } from './field.js';
import { task, think, retarget } from './brain.js';

const RIFLES = { west: ['rifle', 'mg', 'at'], east: ['rifle', 'mg', 'at'], rebel: ['rifle', 'mg', 'at'] }, MACHINES = { west: ['bradley', 'leopard2'], east: ['bmp3', 't90'], rebel: ['technical', 't72'] };
export const sandbox = {
  init(w, G) { const v = { ai: 'none', idle: 'stand' }[w.rules.sandbox?.enemy] || 'attack'; G.m = { n: 0, v: w.teams.map(() => v), L: [], B: { n: 0, F: [] } }; },
  bare: (w, G, team) => team > 0 && w.rules.sandbox?.enemy === 'none',
  start(w, G) {
    const R = w.rules.sandbox || {}; this.stock(w, R); if (R.enemy === 'none') { for (const T of w.teams) if (T.i) clear(w, T.i); return; } if (R.enemy !== 'idle') return;
    for (const T of w.teams) { if (!T.i) continue; const P = w.players[T.players[0]], f = P.faction, a = facing(w, T.i), h = home(w, T.i), c = cos(a), s = sin(a); muster(w, T.i, [...RIFLES[f], ...MACHINES[f]], { at: { x: h.x + c * 34, y: h.y + s * 34 } }); for (const q of G.flags) { const d = len(q.x - h.x, q.y - h.y), mine = home(w, 0); if (d < len(q.x - mine.x, q.y - mine.y) * 1.15) muster(w, T.i, RIFLES[f].slice(0, 2), { at: { x: q.x - c * 6, y: q.y - s * 6 } }); } }
  },
  step(w, G) { if (w.tick % 20 === 0) this.stock(w, w.rules.sandbox || {}); if (w.tick % 40 === 7 && G.m.L.length) lead(w, G); think(w, G, G.m.B); },
  // Free: the purse of the player never gets empty. God: his people cannot be hurt
  stock(w, R) { for (const P of w.players) if (P.team === 0 || !P.ai) { if (R.free) { P.supply = Math.max(P.supply, 9999); P.men = Math.max(P.men, 300); } if (P.team === 0 && R.god) P.god = 1; } if (R.god) { for (const s of w.sol) if (s.team === 0) s.god = 1; for (const v of w.veh) if (v.team === 0 && !v.dead) { v.god = 1; if (v.hp < v.def.hp) v.hp = v.def.hp; } } },
  lost: () => '',
  cmds: {
    spawn(w, G, c, P) {
      const R = w.rules.sandbox || {}; if (!R.place || !Number.isFinite(c.x + c.y)) return; const team = clamp(c.team ?? P.team, 0, w.teams.length - 1) | 0, pl = team === P.team ? P.i : w.teams[team].players[0], dir = Number.isFinite(c.dir) ? c.dir : facing(w, team), n = clamp(c.n || 1, 1, 12) | 0, D = STRUCTURES[c.kind]; if (pl === undefined) return;
      if (D) { if (!w.build.place) return; const r = w.build.ground ? w.build.spot(pl, c.kind, c.x, c.y, 8, dir, 1) : { x: c.x, y: c.y, dir }; if (!r) { w.note(P.i, 'block', { x: c.x, y: c.y }); return; } w.build.place(pl, c.kind, r.x, r.y, r.dir, { done: 1 }); G.m.n++; return; } if (!SQUADS[c.kind] && !VEHICLES[c.kind]) return;
      for (let i = 0; i < n; i++) { const k = ((i + 1) >> 1) * (i & 1 ? 1 : -1) * (SQUADS[c.kind] ? 12 : 9), q = put(w, pl, c.kind, c.x - sin(dir) * k, c.y + cos(dir) * k, dir, { vet: clamp(c.vet || 0, 0, 3) | 0, any: 1 }); if (q) { G.m.n++; if (team !== P.team) enrol(G, q, c.kind, ORDERS.includes(c.v) ? c.v : G.m.v[team], dir); w.ev.push({ t: 'ready', pl, kind: c.kind, id: q.id }); } } w.lists();
    },
    wipe(w, G, c) { if (!w.rules.sandbox?.place) return; const r = clamp(c.r || 6, 1, 60), hit = o => len(o.x - c.x, o.y - c.y) < r && (c.team === undefined || o.team === c.team); for (const v of w.veh.slice()) if (hit(v)) takeOff(w, v); for (const q of w.squads.slice()) if (!q.veh && q.men.some(hit)) takeOff(w, q); for (const s of w.str.slice()) if (!s.gone && hit(s) && w.build.vanish) { w.build.vanish(s); w.ev.push({ t: 'pulled', id: s.id, kind: s.kind, pl: s.pl, n: 0, x: s.x, y: s.y, z: s.z, dir: s.dir, hx: s.hx, hy: s.hy }); } w.lists(); },
    stance2(w, G, c, P) {
      if (!ORDERS.includes(c.v)) return; const m = G.m; for (const T of w.teams) {
        if (T.i === P.team || c.team !== undefined && c.team !== T.i) continue; m.v[T.i] = c.v; if (c.later) continue; for (const F of m.B.F) if (F.team === T.i) F.u = []; m.B.F = m.B.F.filter(F => F.u.length); m.L = m.L.filter(u => u.team !== T.i); if (c.v === 'none') continue;
        for (const q of w.squads) if (q.team === T.i && !q.gone && q.men.length && SQUADS[q.kind] && !SQUADS[q.kind].hidden) { enrol(G, q, q.kind, c.v, q.dir ?? facing(w, T.i)); if (c.v === 'stand') w.squads_.give(q, { t: 'hold' }); } for (const v of w.veh) if (v.team === T.i && !v.dead && !v.empty && !v.auto && VEHICLES[v.kind]) { enrol(G, v, v.kind, c.v, v.dir); if (c.v === 'stand') halt(w, v); }
      }
    },
    heal(w, G, c) { for (const o of w.mine(c)) { if (o.isVeh) { o.hp = o.def.hp; if (o.imm !== undefined) o.imm = 0; continue; } for (const s of o.men || []) if (s.state < 2) { s.hp = 100; s.supp = 0; if (s.state === 1) { s.state = 0; s.bleed = 0; } } } },
  },
};
// --- orders for units that nobody leads ----------------------------------------------------------------------------------------
const ORDERS = ['attack', 'hold', 'stand', 'none'], HOUSE = ['rifle', 'mg', 'at', 'sniper', 'atgm', 'recon', 'sf', 'manpads', 'engineer'], halt = (w, v) => v.cls === 'heli' ? w.air?.order([v], { o: 'hold', p: v.pl }) : w.vehicles.stop?.(v);
function enrol(G, o, card, v, dir) { if (v === 'none') return; G.m.L.push({ id: o.id, team: o.team, pl: o.pl, card, v, st: v === 'stand' ? 'post' : '', x: o.x, y: o.y, dir }); }
function lead(w, G) {
  const m = G.m; m.L = m.L.filter(u => alive(w, u.id)); for (const u of m.L) if (u.st === 'on' && !m.B.F.some(F => F.u.some(q => q.id === u.id))) u.st = ''; /* his group broke up: into the next one */ for (const T of w.teams) for (const v of ['hold', 'attack']) { const L = m.L.filter(u => u.team === T.i && u.v === v && !u.st); while (L.length) { // those who stand together go together
    const C = [L.shift()]; for (let i = 0; i < C.length; i++) for (let k = L.length - 1; k >= 0; k--) if (len(L[k].x - C[i].x, L[k].y - C[i].y) < 60 && L[k].pl === C[0].pl) C.push(L.splice(k, 1)[0]); if (v === 'hold') for (const u of C) post(w, G, u); else march(w, G, C); } }
  for (const u of m.L) if (u.v === 'hold' && u.st === 'post' && u.b === undefined) { const o = w.byId.get(u.id); if (o.isSquad && !o.order && !o.veh && w.tick - o.contact > 400 && len(o.x - u.x, o.y - u.y) > 18) w.squads_.give(o, { t: 'move', x: u.x, y: u.y, dir: u.dir }); } for (const F of m.B.F) aim(w, G, F);
}
// Defend here: the closest free house for a squad, everybody else stays with the front to where he looks
function post(w, G, u) {
  const o = w.byId.get(u.id); u.st = 'post'; if (o.isVeh) { halt(w, o); return; } let b = -1, bd = 26; if (HOUSE.includes(u.card)) w.grid.buildings.forEach((B, i) => { const d = len(B.x - o.x, B.y - o.y); if (d < bd && !B.dead && B.doors.length && !G.m.L.some(q => q.b === B.id)) { bd = d; b = i; } });
  if (b >= 0) { u.b = w.grid.buildings[b].id; w.squads_.give(o, { t: 'garrison', b: u.b }); } else w.squads_.give(o, { t: 'move', x: o.x, y: o.y, dir: u.dir });
}
// Attack: a force with the nearest goal. Where nothing is left to attack they wait for something to come
function march(w, G, C) { let x = 0, y = 0; for (const u of C) { const o = w.byId.get(u.id); x += o.x / C.length; y += o.y / C.length; } const g = goalOf(w, G, C[0].team, x, y); if (!g) return; const F = task(w, G.m.B, { team: C[0].team, pl: C[0].pl, sk: .6 }, C.map(u => { const o = w.byId.get(u.id); u.st = 'on'; return { card: u.card, o, n0: o.isSquad ? o.men.length : 1 }; }), g, 'storm'); if (!F) return; F.keep = 1; for (const u of F.u) { const o = w.byId.get(u.id); if (o.isSquad && o.veh) u.in = o.veh; } }
function goalOf(w, G, team, x, y) { let b = null, bd = 1e9; const see = (X, Y, k, g) => { const d = len(X - x, Y - y) * k; if (d < bd) { bd = d; b = { x: X, y: Y, r: 0, ...g, d }; } }; for (const q of w.squads) if (q.team !== team && !q.gone && !q.veh && q.fit.length) see(q.x, q.y, 1, { id: q.id }); for (const v of w.veh) if (v.team !== team && !v.dead && !v.empty && v.cls !== 'heli' && !v.auto) see(v.x, v.y, 1, { id: v.id }); for (const s of w.str) if (s.team !== team && !s.gone && s.def.base) see(s.x, s.y, 1.1, { id: s.id }); G.flags.forEach((f, i) => { if (f.owner !== team) see(f.x, f.y, 1.1, { f: i, r: f.r || 20 }); }); return b; }
// Every five seconds: is the goal still there, has it walked away, is something much closer now?
function aim(w, G, F) {
  if (!F.P || w.tick - (F.t1 || F.t0) < 100) return; F.t1 = w.tick; let x = 0, y = 0, n = 0; for (const u of F.u) { const o = w.byId.get(u.id); if (o) { x += o.x; y += o.y; n++; } } if (!n) return; x /= n; y /= n; const g = F.goal, o = g.id ? w.byId.get(g.id) : null, on = g.f !== undefined ? G.flags[g.f].owner !== F.team : o && !o.gone && !o.dead && !o.empty && o.team !== F.team && (!o.isSquad || o.fit.length > 0), b = goalOf(w, G, F.team, x, y); if (!b) return;
  if (on && (b.id !== g.id || b.f !== g.f) && b.d > len((o || g).x - x, (o || g).y - y) * .55) { if (!o || len(o.x - g.x, o.y - g.y) < 35) return; retarget(w, F, { x: o.x, y: o.y, r: 0, id: o.id }); return; } if (on && b.id === g.id && b.f === g.f && len(b.x - g.x, b.y - g.y) < 35) return; const { d, ...q } = b; void d; retarget(w, F, q);
}
// Takes everything of a side away
function clear(w, team) { for (const v of w.veh.slice()) if (v.team === team) takeOff(w, v); for (const q of w.squads.slice()) if (q.team === team) takeOff(w, q); for (const s of w.str.slice()) if (s.team === team && !s.gone) w.build.vanish?.(s); w.str = w.str.filter(s => !(s.gone && s.team === team)); w.build.tally?.(); w.lists(); }
