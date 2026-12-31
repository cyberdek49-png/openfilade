// Flags, tickets, manpower and the end of a battle. What differs from mode to mode lives in modes/*.js as tables of functions; what they remember lies in w.game.m (plain data, so that saves carry it along).
//
// STATE TO READ (w.game)
//   flags[]   { id, name, x, y, r, owner (-1 nobody), by (side that is taking it), k 0..1 (first half: the old colour drains, second half: the new one fills), n[team] strength in the circle, fight (two sides in it), left (seconds until it changes hands, 0 = nothing happens) }
//   hist[]    [tick, tickets of side 0, 1, ...] every five seconds      teams[].tickets, flags (flags that count), bleed (flags behind)      had[team] 1 = this side has had a base
//   m         state of the mode, documented at the top of its file      over = { team (-1 = draw), tick, why: tickets | bases | time | hold | men | rounds | hq | waves | gave | left }
//   head(team) -> headline of the mode for the top bar { key, v, text, left, tone, a, b, la, lb, max } or null: key + v for the text table (mode.*), text = the same in English
// FOR OTHER MODULES
//   baseLost(structure)  manLost(soldier)  surrender(player)  disband(squad)     bare(team) this side starts without a base     bar(player, kind, x, y) -> '' or the reason why nothing may be built there     keeps(structure) it cannot be taken by standing in it
//   waves(player) -> { n, all, ready: 1 = preparation, left, alive, start: [[x, y]], key, units: [[card, n]], arrows, hold } of DEFEND or null     reserve(player) -> [{ kind, vet, name }] units he can still call (front) or null: command { c: 'reserve', i }
//   drives(playerIndex)  the mode moves the units of this player itself (attackers of DEFEND, computer players in squads and search & destroy): no general for him
// COMMANDS of the modes: startnow = startwave (defend, front), reserve {i} (front), spawn {kind, x, y, team, dir, n, vet}, wipe {x, y, r, team} and heal {ids} (sandbox), lesson {k, n} and skip (tutorial)
import { len } from './gmath.js';
import { MODES } from './modes/index.js';
import { answer } from './modes/field.js';
export const CAPTURE = 40, BLEED_S = 14, MEN_MIN = 4, MEN_HQ = 3, MEN_MAX = 300, BASE_TICKETS = 25; // seconds one squad needs for a flag; seconds per ticket and missing flag; men a minute and flag; men a minute for a side that has a base, with or without flags

export class Rules {
  constructor(w) {
    this.w = w; const n = Math.max(4, w.teams.length); this.flags = w.map.flags.map(f => ({ ...f, owner: -1, by: -1, k: 0, n: new Array(n).fill(0), fight: false, left: 0 })); this.hist = []; this.m = {}; this.had = new Array(n).fill(0); this.why = new Array(n).fill(''); w.game = this;
    for (const B of Object.values(MODES)) for (const k in B.cmds) w.cmds[k] = (w, c, P) => w.game.mode.cmds?.[k]?.(w, w.game, c, P); w.cmds.surrender = (w, c, P) => this.surrender(P); w.cmds.seat = (w, c, P) => this.seat(c, P); this.mode.init?.(w, this);
  }
  // Network battles: a player has gone (ai = the computer leads his men from now on, share = his teammates may), or he is back (neither). The computer generals follow in net/session.js, the brains of the modes by themselves.
  seat(c, P) { const a = c.ai, was = P.sub || P.away; P.ai = a ? { general: String(a.general || 'gambit').slice(0, 12), difficulty: Math.min(400, Math.max(25, a.difficulty | 0 || 100)), supply: 1 } : null; P.sub = a ? 1 : 0; P.away = a || c.share ? 1 : 0; P.share = !!c.share; if (was || P.away) this.w.ev.push({ t: 'seat', pl: P.i, team: P.team, k: P.away ? c.k || 'gone' : 'back', ai: P.sub }); }
  get mode() { return MODES[this.w.rules.mode] || MODES.conquest; }
  start() { this.mode.start?.(this.w, this); this.w.lists(); this.count(); }
  bare(team) { return !!this.mode.bare?.(this.w, this, team); }
  bar(P, kind, x, y) { return this.mode.bar?.(this.w, this, P, kind, x, y) || ''; }
  keeps(s) { return !!this.mode.keeps?.(this.w, this, s); }
  drives(pl) { return !!this.mode.drives?.(this.w, this, pl); }
  sight(team, add) { this.mode.sight?.(this.w, this, team, add); } // places a side sees without having anybody there: add(x, y, radius)
  head(team) { return this.mode.head?.(this.w, this, this.w.teams[team] ? team : 0) || null; } // whoever only watches (-1) reads it from the side of the first team
  answer(q, path) { answer(q, path); } // the way finder has an answer to a question of the modes (ask in field.js)
  waves(pl = 0) { return this.mode.waves?.(this.w, this, pl) || null; }
  reserve(pl = 0) { return this.w.players[pl] && this.mode.reserve?.(this.w, this, pl) || null; }

  // --- losses ------------------------------------------------------------------------------------------------------
  get scored() { const m = this.w.rules.mode; return m === 'conquest' || m === 'front'; }
  pay(team, n) { const T = this.w.teams[team]; if (T) T.tickets = Math.max(0, T.tickets - n); }
  manLost(s) { if (this.mode.manLost) this.mode.manLost(this.w, this, s); else if (this.scored) this.pay(s.team, 1); }
  manBack(s) { if (this.mode.manBack) this.mode.manBack(this.w, this, s); else if (!this.mode.manLost && this.scored && !this.w.teams[s.team].out) this.pay(s.team, -1); } // a prisoner is free again, captives.js
  // Destroyed or taken by the enemy. build.js calls it; the event `sdead` is the safety net for a base that goes another way.
  baseLost(t) { if (t.counted === t.team + 1) return; t.counted = t.team + 1; this.had[t.team] = 1; if (this.mode.baseLost) this.mode.baseLost(this.w, this, t); else if (this.scored) this.pay(t.team, BASE_TICKETS); }

  // --- the tick ----------------------------------------------------------------------------------------------------
  step() {
    const w = this.w, t = w.tick, B = this.mode; for (const e of w.ev) if (e.t === 'sdead') { const s = w.byId.get(e.id); if (s?.def?.base && s.gone && (e.built ?? 1) >= 1) this.baseLost(s); }
    if (t % 10 === 0 && !B.noflags) this.capture(.5); if (t % 20 === 0) { this.count(); if (!B.noflags) this.recruits(); if (this.scored && !w.over) this.bleed(); } if (t % 100 === 0) this.hist.push([t, ...w.teams.map(T => Math.round(T.tickets))]);
    B.step?.(w, this); if (t % 20 === 0 && !w.over) { this.check(); const L = w.rules.limit; if (L && !w.over && !w.rules.endless && t >= L * 1200) this.timeUp(); }
  }
  // Men of one side alone in the circle: forty seconds for a squad, up to a third less for a crowd. Who already owns it wins it back twice as fast. An empty circle forgets slowly.
  capture(dt) {
    const w = this.w; for (const f of this.flags) {
      const n = f.n; n.fill(0); const r = f.r; for (const s of w.sol) if (!s.state && !s.captive && s.mode < 2 && Math.abs(s.x - f.x) < r && Math.abs(s.y - f.y) < r && len(s.x - f.x, s.y - f.y) < r) n[s.team]++; for (const v of w.veh) if (!v.dead && !v.empty && v.cls !== 'heli' && !v.auto && v.def.men && len(v.x - f.x, v.y - f.y) < r) n[v.team] += 2;
      let a = -1, many = 0; for (let i = 0; i < n.length; i++) if (n[i]) { many++; a = i; } f.fight = many > 1; f.left = 0; if (many !== 1) { if (!many && f.k > 0 && f.by !== f.owner) f.k = Math.max(0, f.k - dt / CAPTURE * .5); continue; }
      if (a === f.owner) { f.k = Math.max(0, f.k - dt / CAPTURE * 2); if (!f.k) f.by = a; continue; } if (f.by !== a) { if (f.k > 0) { f.k = Math.max(0, f.k - dt / CAPTURE * 2); if (f.k > 0) continue; } f.by = a; w.ev.push({ t: 'flag', k: 'start', f: f.id, team: a, from: f.owner, x: f.x, y: f.y }); }
      const v = 1 / CAPTURE * (n[a] <= 10 ? 1 : Math.min(1.5, 1 + (n[a] - 10) * .05)), o = f.k; f.k += dt * v; f.left = Math.max(0, (1 - f.k) / v); if (f.owner >= 0 && o < .5 && f.k >= .5) { w.ev.push({ t: 'flag', k: 'gone', f: f.id, team: a, from: f.owner, x: f.x, y: f.y }); this.count(); }
      if (f.k >= .9999) { const o = f.owner; f.owner = a; f.k = 0; f.left = 0; w.ev.push({ t: 'flag', k: 'taken', f: f.id, team: a, from: o, x: f.x, y: f.y }); this.count(); } }
  }
  // Whose flag it is for the score: a flag whose colour is gone counts for nobody
  holder(f) { return f.k >= .5 && f.by !== f.owner ? -1 : f.owner; }
  count() { const w = this.w; for (const T of w.teams) T.flags = 0; for (const f of this.flags) { const o = this.holder(f); if (o >= 0 && w.teams[o]) w.teams[o].flags++; } }
  // Men a minute for this player: some for the base, more for every flag, divided among the players of a side
  menRate(P) { const w = this.w, T = w.teams[P.team], n = T.players.filter(i => !w.players[i].out).length || 1, base = w.str.some(s => s.team === T.i && !s.gone && s.def.base && s.built >= 1); return this.mode.noflags ? 0 : ((w.rules.men ?? MEN_MIN) * T.flags + (base ? w.rules.menhq ?? MEN_HQ : 0)) / n; }
  recruits() { for (const P of this.w.players) if (!P.out) P.men = Math.max(P.men, Math.min(MEN_MAX, P.men + this.menRate(P) / 60)); }
  bleed() { const w = this.w, top = Math.max(...w.teams.map(T => T.out ? 0 : T.flags)); for (const T of w.teams) { T.bleed = T.out ? 0 : top - T.flags; if (!T.bleed) continue; T.acc = (T.acc || 0) + T.bleed / BLEED_S; if (T.acc >= 1) { T.acc -= 1; this.pay(T.i, 1); } } }

  // --- the end -----------------------------------------------------------------------------------------------------
  hasBase(team) { for (const s of this.w.str) if (s.team === team && !s.gone && s.def.base && s.built >= 1) return true; return false; }
  // Anybody who could still do something? Drivers of supply lorries do not count.
  hasMen(team) { const w = this.w; for (const s of w.sol) if (s.team === team && s.state < 2 && !s.captive && !(s.mode === 2 && w.byId.get(s.veh)?.auto)) return true; return !!w.air?.jobs?.some?.(j => j.k === 'jump' && j.team === team); }
  stranded(team) { return this.w.tick > 600 && !this.hasBase(team) && !this.hasMen(team); }
  check() {
    const w = this.w, B = this.mode; for (const T of w.teams) if (!this.had[T.i] && this.hasBase(T.i)) this.had[T.i] = 1; if (w.rules.endless && !B.always) return;
    for (const T of w.teams) { if (T.out) continue; const why = B.lost ? B.lost(w, this, T) : T.tickets <= 0 ? 'tickets' : this.stranded(T.i) ? 'bases' : ''; if (why) this.beaten(T, why); }
    const L = w.teams.filter(T => !T.out); if (L.length < 2 && w.teams.length > 1) this.end(L[0]?.i ?? -1, this.last || 'bases');
  }
  beaten(T, why) { const w = this.w; if (T.out) return; T.out = true; this.why[T.i] = this.last = why; for (const i of T.players) w.players[i].out = true; w.ev.push({ t: 'out', team: T.i, why }); }
  // Time is over: more tickets win, then more flags, then more kills
  timeUp() { const w = this.w; if (this.mode.timeUp) { this.mode.timeUp(w, this); return; } const L = w.teams.filter(T => !T.out).sort((a, b) => b.tickets - a.tickets || b.flags - a.flags || b.kills - a.kills || a.i - b.i), a = L[0], b = L[1]; this.end(b && a.tickets === b.tickets && a.flags === b.flags && a.kills === b.kills ? -1 : a.i, 'time'); }
  end(team, why = '') { const w = this.w; if (w.over) return; w.over = { team, tick: w.tick, why }; w.ev.push({ t: 'over', team, why }); }
  // A player gives up. His side fights on without him: his men can be led by the others.
  surrender(P, why = 'gave') { const w = this.w, T = w.teams[P.team]; if (P.out) return; P.out = true; P.share = true; w.ev.push({ t: 'gaveup', pl: P.i, team: P.team, why }); if (T.players.every(i => w.players[i].out)) { this.beaten(T, why); if (!w.over) { const L = w.teams.filter(T => !T.out); if (L.length < 2) this.end(L[0]?.i ?? -1, why); } } }
  disband(q) { const w = this.w, P = w.players[q.pl]; for (const s of q.men.slice()) { w.nav.cancel(s); w.squads_.leavePost(s); if (s.mode === 1) w.grid.buildings[s.b].men--; w.byId.delete(s.id); w.ev.push({ t: 'del', id: s.id }); s.state = 3; P.men++; } w.sol = w.sol.filter(s => s.state !== 3); q.men = []; q.gone = 1; w.nav.cancel(q); }

  // --- replays, tests ----------------------------------------------------------------------------------------------
  hash(h) { for (const f of this.flags) h.i(f.by).i(f.owner).n(f.k); for (const T of this.w.teams) h.n(T.tickets).i(T.out ? 1 : 0); dig(h, this.m, 0); }
  verify(bad) { for (const f of this.flags) if (!(f.k >= 0 && f.k <= 1)) bad.push(`flag ${f.name} k ${f.k}`); for (const T of this.w.teams) if (!(T.tickets >= 0)) bad.push(`side ${T.i} tickets ${T.tickets}`); this.mode.check?.(this.w, this, bad); }
}
// Fingerprint of any plain state
function dig(h, o, d) { if (o === null || o === undefined || d > 7) return; switch (typeof o) { case 'number': h.n(o); break; case 'string': h.s(o); break; case 'boolean': h.i(o ? 1 : 0); break; case 'object': if (o.isSquad || o.isVeh || o.isStr) { h.i(o.id); break; } if (Array.isArray(o)) { h.i(o.length); for (const v of o) dig(h, v, d + 1); } else for (const k of Object.keys(o).sort()) if (o[k] !== undefined) dig(h, o[k], d + 1); } }
