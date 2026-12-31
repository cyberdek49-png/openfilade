// Barracks, factory, helipad, tent: what a unit costs, what it needs, one queue per building, where the finished unit steps out. Also the off-map support that is bought first and placed later.
//
// COMMANDS
//   train {kind, at, n}   n units; at = id of the building (else the one that is done first). Supply and men are taken at once.     train {kind: 'sf', x, y}   the bought parachute drop lands there; without one in stock it is paid now
//   cancel {kind | id, i | at}   takes the last one of a kind (or entry i of building id) back, everything is refunded             rally {id, x, y}   where finished units go
//   buystrike {kind}   off-map support: it is prepared in the building it needs, then waits in P.strikes[kind] until strike {...} (artillery.js, air.js) uses it. Parachute drops wait in P.drops.sf
// EVENTS   ready {pl, kind, id, at}   order {pl, kind, n, at}   unorder {pl, kind}   Notes: poor men cap need limit full
// QUEUE ENTRY in s.q: {id, kind, t, T (ticks, t counts up), n: 1, cost, men, st: 1 for support}. Only the first entry of a queue makes progress. s.nth counts what came out, so that units do not stand on each other.
import { TURN } from './fault.js'; import { SQUADS, VEHICLES, STRUCTURES, STRIKES } from './data/units.js';
import { TRENCH } from './earth.js';
import { INF, TRK, WHL } from './nav.js';
import { clamp, len } from './gmath.js';
export const CHARGE = 21.5, LORRIES = 3, RUNNERS = 3, SUPPORT = { helipad: 'helipad', research: 'research', radar_truck: 'base' };

export class Training {
  constructor(w, B) {
    this.w = w; this.B = B; w.training = this; this.RUNNERS = RUNNERS; const C = w.cmds; C.train = (w, c) => w.training.train(c); C.cancel = (w, c) => w.training.cancel(c); C.buystrike = (w, c) => w.training.buy(c.p, c.kind); C.rally = (w, c) => { for (const s of w.mine({ p: c.p, ids: [c.id] })) if (s.isStr) s.rally = Number.isFinite(c.x + c.y) ? { x: clamp(c.x, 3, w.map.size - 3), y: clamp(c.y, 3, w.map.size - 3) } : null; };
  }
  // --- prices and requirements ---------------------------------------------------------------------------------------
  // Off-map support is asked for as 's:mines' (there is a minefield called mines too)
  def(id) { return id[1] === ':' ? id[0] === 's' ? STRIKES[id.slice(2)] || null : TRENCH[id.slice(2)] || null : SQUADS[id] || VEHICLES[id] || STRUCTURES[id] || STRIKES[id] || TRENCH[id] || null; }
  // Forward bases become dearer with every base the player owns, Rebels pay half for men, every barracks and factory takes 2 % off everything
  price(pl, id) {
    const w = this.w, P = w.players[pl], D = this.def(id); if (!P || !D || this.B.free) return 0; const side = P.faction; let n = D.costs?.[side] ?? D.cost ?? 0; if (id === 'fob') n *= 1 + .2 * this.B.bases(pl); else if (SQUADS[id]) n *= P.side.disc; return w.cost(pl, n);
  }
  owns(pl, kind) { const P = this.w.players[pl]; return kind === 'base' ? (P.has.hq || 0) + (P.has.fob || 0) > 0 : (P.has[kind] || 0) > 0; }
  // First thing that is missing for a card, or ''. 'base' = any base
  need(pl, id) {
    const P = this.w.players[pl], D = this.def(id), side = P.faction, reb = side === 'rebel'; if (!D) return ''; let n = D.needs?.[side] ?? D.need; if (n === 'research' && reb) n = 'radar_truck'; const L = []; if (n) L.push(n);
    if (SQUADS[id]) { const f = D.from || 'barracks'; if (D.drop) { if (!n) L.push(f); } else if (f === 'barracks') { if (!this.owns(pl, 'tbarracks')) L.push(f); } else if (f !== n) L.push(f); } else if (VEHICLES[id]) { const f = this.from(pl, D); if (f !== n) L.unshift(f); } else if (STRUCTURES[id] && D.tab === 'base' && !D.base) L.unshift('base'); else if (id[0] === 's' && id[1] === ':' && id !== 's:nuke') L.push('base'); return L.find(k => !this.owns(pl, k)) || '';
  }
  from(pl, D) { return D.from || (this.w.players[pl].faction === 'rebel' || D.cls2 === 'util' ? 'base' : 'factory'); }
  // Everything the card has to know. Shortage of supply or men is shown by the card itself.
  offer(pl, card) {
    const st = card[1] === ':' && card[0] === 's', id = card[1] === ':' ? card.slice(2) : card, D = st ? STRIKES[id] : SQUADS[id] || VEHICLES[id] || STRUCTURES[id], w = this.w, P = w.players[pl], cost = this.price(pl, st ? card : id), no = (why, x) => ({ ok: false, why, lock: 1, cost, ...x }); if (!D || !P) return no('card.air'); if (D.side && !D.side.includes(P.faction)) return no('card.air');
    if (!w.rules.sandbox?.tech) { const n = this.need(pl, st ? card : id); if (n === 'base') return no('card.needAny'); if (n) return no('', { need: n }); } if (STRUCTURES[id] && !st) { const b = this.B.bar(pl, id); if (b === 'limit') return no(D.unique ? 'card.unique' : 'card.limit'); if (b === 'notyet') return no('card.air'); } if (VEHICLES[id] && !st) { const l = this.limit(pl, D); if (l) return no(l); } if (st && id !== 'nuke' && (P.strikes[id] || 0) + this.queued(pl, id) >= 3) return no('card.limit'); return { ok: true, why: '', cost };
  }
  queued(pl, kind) { let n = 0; for (const s of this.w.str) if (s.pl === pl && !s.gone) for (const e of s.q) if (e.kind === kind) n++; return n; }
  alive(pl, kind) { let n = 0; for (const v of this.w.veh) if (v.pl === pl && v.kind === kind && !v.dead) n++; return n; }
  limit(pl, D) { const w = this.w, n = () => this.alive(pl, D.id) + this.queued(pl, D.id), H = w.players[pl].has, B = (H.hq || 0) + (H.fob || 0); if (D.unique) return n() ? 'card.unique' : ''; if (D.id === 'lorry') return n() >= LORRIES * B ? 'card.limit' : ''; if (D.dig) return n() >= 1 + B ? 'card.limit' : ''; if (D.id === 'ambulance') return n() >= (H.medic || 0) ? 'card.limit' : ''; return ''; }
  // Men a squad has now: a medic comes along if the player owns a tent, a marksman if he has a research centre (Rebels: a radar truck)
  roles(pl, kind) { const D = SQUADS[kind], P = this.w.players[pl], R = D.roles.slice(); if (D.up) { if (P.has.medic || P.has.aidpost) R[D.up.med[0]] = D.up.med[1]; if (P.has.research || P.has.radar_truck) R[D.up.research[0]] = D.up.research[1]; } return R; }
  // Buildings that can make it
  makers(pl, kind) { const w = this.w, D = SQUADS[kind] || VEHICLES[kind], L = []; let f = SQUADS[kind] ? D.from || (D.drop ? 'research' : 'barracks') : this.from(pl, D); if (f === 'research' && w.players[pl].faction === 'rebel') f = 'base'; for (const s of w.str) if (s.pl === pl && !s.gone && s.built >= 1 && (f === 'base' ? s.def.base : s.kind === f || f === 'barracks' && s.kind === 'tbarracks')) L.push(s); return L; }
  // More barracks train faster together, at most twice as fast; the ones below ground need four times as long
  speed(s, e) { const H = this.w.players[s.pl].has, k = s.kind === 'barracks' || s.kind === 'tbarracks' ? H.barracks || 0 : s.kind === 'factory' ? H.factory || 0 : 1; let v = Math.min(2, .75 + .25 * Math.max(1, k)); if (s.kind === 'tbarracks') v *= .25; if (s.burning) v *= .5; if (e.st) v = 1; return v; }
  wait(s) { let t = 0; for (const e of s.q) t += (e.T - e.t) / this.speed(s, e); return t; }

  // --- orders --------------------------------------------------------------------------------------------------------
  train(c) {
    const w = this.w, pl = c.p, P = w.players[pl], D = SQUADS[c.kind] || VEHICLES[c.kind]; if (!D || this.B.off) return; if (D.hidden && D.from !== 'outpost') return; if (D.side && !D.side.includes(P.faction)) return; if (D.drop) { this.drops(c, D); return; } const n = clamp(c.n | 0 || 1, 1, 10); let k = 0, why = ''; for (; k < n; k++) { why = this.one(pl, c.kind, D, c.at); if (why) break; } if (k) w.ev.push({ t: 'order', pl, kind: c.kind, n: k }); else w.note(pl, why, w.byId.get(c.at));
  }
  one(pl, kind, D, at) {
    const w = this.w, P = w.players[pl], tech = w.rules.sandbox?.tech; let L = this.makers(pl, kind); if (!L.length || !tech && this.need(pl, kind)) return 'need'; const a = at ? L.find(s => s.id === at) : null; if (VEHICLES[kind] && this.limit(pl, D)) return 'limit'; if (kind === 'runner' || D.post) { const full = s => { const S = this.B.staff(s, kind); return S.n >= S.max; }; if (a && full(a)) return 'limit'; L = L.filter(s => !full(s)); if (!L.length) return 'limit'; } const men = D.men || 0, cost = this.price(pl, kind); if (w.army(pl) + this.menQueued(pl) + (VEHICLES[kind] ? D.slots : men) > (w.rules.cap || 1e9)) return 'cap'; if (P.men < men) return 'men'; if (!this.B.charge(pl, cost)) return 'poor'; P.men -= men;
    const s = a || L.slice().sort((x, y) => this.wait(x) - this.wait(y) || x.id - y.id)[0], e = { id: w.nextId++, kind, t: 0, T: Math.max(1, Math.round(D.t * 20)), n: 1, cost, men }; s.q.push(e); if (this.B.instant) e.t = e.T; return '';
  }
  // What a building sells itself, for its card: [{ kind, n: there are or on order, max: 0 = as many as he likes }]
  wares(s) {
    const w = this.w, pl = s.pl, L = [], q = k => { let n = 0; for (const e of s.q) if (e.kind === k) n++; return n; }; if (s.gone || s.built < 1) return L; if (s.kind === 'outpost') for (const kind of ['opgunner', 'opwatch', 'opmedic', 'runner']) L.push({ kind, ...this.B.staff(s, kind) }); else if (s.def.base) { const H = w.players[pl].has; L.push({ kind: 'lorry', n: w.eco.count(s.id) + q('lorry'), max: LORRIES }, { kind: 'ammo', n: this.alive(pl, 'ammo') + this.queued(pl, 'ammo'), max: 0 }, { kind: 'digger', n: this.alive(pl, 'digger') + this.queued(pl, 'digger'), max: 1 + (H.hq || 0) + (H.fob || 0) }); }
    else if (s.kind === 'medic') { let n = this.queued(pl, 'medevac'); for (const u of w.squads) if (u.pl === pl && !u.gone && u.kind === 'medevac') for (const m of u.men) if (m.state < 2) n++; L.push({ kind: 'medevac', n, max: 0 }, { kind: 'ambulance', n: this.alive(pl, 'ambulance') + this.queued(pl, 'ambulance'), max: w.players[pl].has.medic || 1 }); } return L;
  }
  runners(s) { let n = 0; for (const q of this.w.squads) if (!q.gone && q.kind === 'runner' && q.home === s.id && q.men.length) n++; for (const e of s.q) if (e.kind === 'runner') n++; return n; }
  menQueued(pl) { let n = 0; for (const s of this.w.str) if (s.pl === pl && !s.gone) for (const e of s.q) if (!e.st) n += VEHICLES[e.kind] ? VEHICLES[e.kind].slots : e.men; return n; }
  // Special forces: a click on the map spends the drop that is ready, or buys and flies one at once
  drops(c, D) {
    const w = this.w, pl = c.p, P = w.players[pl]; if (!Number.isFinite(c.x + c.y)) { const why = this.support(pl, c.kind, D, 1); if (why) w.note(pl, why, null); else w.ev.push({ t: 'order', pl, kind: c.kind, n: 1 }); return; } const ok = this.B.dropLegal(pl, c.kind, c.x, c.y); if (!ok.ok) { w.note(pl, ok.why, c); return; }
    if (P.drops[c.kind] > 0) P.drops[c.kind]--; else { if (!w.rules.sandbox?.tech && this.need(pl, c.kind)) { w.note(pl, 'need', null); return; } if (P.men < D.men) { w.note(pl, 'men', null); return; } if (w.army(pl) + this.menQueued(pl) + D.men > (w.rules.cap || 1e9)) { w.note(pl, 'cap', null); return; } if (!this.B.charge(pl, this.price(pl, c.kind))) { w.note(pl, 'poor', null); return; } P.men -= D.men; } if (w.air?.drop) w.air.drop(pl, c.kind, c.x, c.y); else { const q = w.squads_.create(pl, c.kind, c.x, c.y, { roles: this.roles(pl, c.kind) }); w.ev.push({ t: 'ready', pl, kind: c.kind, id: q.id }); }
  }
  buy(pl, kind) { const w = this.w, D = STRIKES[kind], P = w.players[pl]; if (!D || D.hidden || kind === 'nuke' || !D.side.includes(P.faction) || this.B.off) return; const why = this.support(pl, kind, D, 0); if (why) w.note(pl, why, null); else w.ev.push({ t: 'order', pl, kind, n: 1 }); }
  // Prepared in the building it needs, or in any base whose queue is empty
  support(pl, kind, D, drop) {
    const w = this.w, P = w.players[pl], card = drop ? kind : 's:' + kind, cost = this.price(pl, card), men = drop ? D.men : 0; if (!w.rules.sandbox?.tech && this.need(pl, card)) return 'need'; if (((drop ? P.drops : P.strikes)[kind] || 0) + this.queued(pl, kind) >= 3) return 'limit'; let n = D.needs?.[P.faction] ?? D.need, L = w.str.filter(s => s.pl === pl && !s.gone && s.built >= 1 && s.kind === n); if (!L.length) L = w.str.filter(s => s.pl === pl && !s.gone && s.built >= 1 && s.def.base); if (!L.length) return 'need'; if (men) { if (P.men < men) return 'men'; if (w.army(pl) + this.menQueued(pl) + men > (w.rules.cap || 1e9)) return 'cap'; } if (!this.B.charge(pl, cost)) return 'poor'; P.men -= men; const s = L.sort((x, y) => this.wait(x) - this.wait(y) || x.id - y.id)[0]; s.q.push({ id: w.nextId++, kind, t: this.B.instant ? 1e6 : 0, T: Math.round(CHARGE * 20), n: 1, cost, men, st: 1 }); return '';
  }
  cancel(c) { const w = this.w, pl = c.p; let s = null, i = -1; if (c.id) { s = w.mine({ p: pl, ids: [c.id] })[0]; if (!s?.isStr) return; i = c.kind ? s.q.map(e => e.kind).lastIndexOf(c.kind) : c.i === undefined ? s.q.length - 1 : c.i | 0; } else { let bt = -1; for (const o of w.str) if (o.pl === pl && !o.gone && (!c.at || o.id === c.at)) o.q.forEach((e, k) => { if (e.kind !== c.kind) return; const t = k * 1e6 + (e.T - e.t); if (t > bt) { bt = t; s = o; i = k; } }); } const e = s?.q[i]; if (!e) return; s.q.splice(i, 1); this.back(s.pl, e); w.ev.push({ t: 'unorder', pl: s.pl, kind: e.kind, at: s.id }); }
  back(pl, e) { this.B.refund(pl, e.cost); const P = this.w.players[pl]; if (P) P.men += e.men; }
  // The building is gone: what was paid for comes back (or not, if it was captured with everything in it)
  drop(s, refund) { if (refund) for (const e of s.q) this.back(s.pl, e); else for (const e of s.q) { const P = this.w.players[s.pl]; if (P) P.men += e.men; } s.q = []; }

  // --- out of the door -----------------------------------------------------------------------------------------------
  step() { const w = this.w; for (const s of w.str) { if (!s.q.length || s.gone || s.built < 1) continue; w[TURN] = s; const e = s.q[0]; if (e.t < e.T) e.t = Math.min(e.T, e.t + this.speed(s, e)); if (e.t >= e.T && this.deliver(s, e)) s.q.shift(); } }
  rallyOf(s) { if (s.rally) return s.rally; const [x, y] = s.at('door'), k = s.nth % 6, o = ((k + 1) >> 1) * (k & 1 ? 1 : -1) * 7; return { x: x + s.c * (13 + (k > 2 ? 6 : 0)) - s.s * o, y: y + s.s * (13 + (k > 2 ? 6 : 0)) + s.c * o }; }
  deliver(s, e) {
    const w = this.w, pl = s.pl, P = w.players[pl]; if (e.st) { const D = STRIKES[e.kind] && !SQUADS[e.kind] ? P.strikes : P.drops; D[e.kind] = (D[e.kind] || 0) + 1; w.ev.push({ t: 'ready', pl, kind: e.kind, id: 0, at: s.id }); return true; } const D = VEHICLES[e.kind], R = this.rallyOf(s); let id = 0;
    if (D) { if (!w.vehicles.create) { this.back(pl, e); return true; } const at = this.exit(s, D); if (!at) return false; const v = w.vehicles.create(pl, e.kind, at.x, at.y, at.dir); id = v.id; v.home = s.id; if (D.auto === 'supply') w.eco.enlist(v, s); else if (e.kind === 'ambulance') v.tent = s.id; else if (D.cls === 'heli') { if (s.rally) this.go(v, R.x, R.y); } else this.go(v, R.x, R.y); P.stat.veh2 = (P.stat.veh2 || 0) + 1; }
    else {
      const S = SQUADS[e.kind], roles = this.roles(pl, e.kind); let q; if (S.post) q = this.B.hire(s, e.kind); else if (s.def.under) q = w.tunnels.muster(s, e.kind, roles, R); else { let [x, y] = s.at('door'); const c = w.nav.nearest(x, y, INF, 0, 8); if (c >= 0 && !w.squads_.free(x, y)) [x, y] = w.nav.pt(c, INF); q = w.squads_.create(pl, e.kind, x, y, { dir: s.dir, roles, spread: 1.15 }); q.home = s.id; if (!S.auto) w.squads_.give(q, { t: 'move', x: R.x, y: R.y, dir: s.rally ? undefined : s.dir }); } if (!q) return false; id = q.id; }
    s.nth++; w.ev.push({ t: 'ready', pl, kind: e.kind, id, at: s.id, x: s.x, y: s.y }); return true;
  }
  go(v, x, y) { const w = this.w; if (w.vehicles.order) w.vehicles.order([v], { o: 'move', x, y, p: v.pl }); }
  // Free spot for a new vehicle: in front of the door, then to both sides of it. Nothing free: it waits inside.
  exit(s, D) { const w = this.w, hx = D.dims[0], hy = D.dims[1], r = len(hx, hy), clear = (x, y) => { for (const v of w.veh) if (!v.dead && len(v.x - x, v.y - y) < r + v.rad * .8) return false; return true; }; if (D.cls === 'heli') return clear(s.x, s.y) ? { x: s.x, y: s.y, dir: s.dir } : null; if (D.auto === 'supply') for (const [x, y, dir] of w.eco.dock(s)) if (clear(x, y)) return { x, y, dir }; const [x, y] = s.at('door'), k = D.cls === 'trk' ? TRK : WHL; for (const [f, l] of [[0, 0], [2, 6], [2, -6], [7, 0], [6, 11], [6, -11], [12, 4], [12, -4]]) { const X = x + s.c * f - s.s * l, Y = y + s.s * f + s.c * l, q = w.nav.nearest(X, Y, k, 0, 3); if (q < 0) continue; const [a, b] = w.nav.pt(q, k); if (clear(a, b)) return { x: a, y: b, dir: s.dir }; } return null; }
  hash(h) { for (const s of this.w.str) for (const e of s.q) h.i(e.id).n(e.t); }
  check(bad) { for (const s of this.w.str) { if (s.gone && s.q.length) bad.push(`queue of ${s.kind} ${s.id} survives it`); for (const e of s.q) if (!(e.T > 0) || !Number.isFinite(e.t) || !(e.cost >= 0)) bad.push(`queue entry ${e.kind} of ${s.id}`); } for (const P of this.w.players) for (const k of ['strikes', 'drops']) for (const [i, n] of Object.entries(P[k])) if (!(n >= 0)) bad.push(`player ${P.i} ${k} ${i} ${n}`); }
}
