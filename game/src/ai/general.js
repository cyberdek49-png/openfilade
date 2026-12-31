// The computer opponent. One General per computer player, asked once per tick: think(world) -> commands {p, c, ...}, the same commands a human's mouse makes. He never changes the world himself and never looks at what his side does not know.
//
// new General(world, playerIndex, { style, level, seed, land })   style: gambit | echelon | dem | fox | siege | random (styles.js)   level: 25..400 percent   land: coarse map shared by several generals (know.js survey)
// Parts, mixed into the class: know.js (land, memory of the enemy, danger, ways), base.js (supply, buildings, production), war.js (flags, task forces, attacks, retreats), works.js (trenches, wire, mines, nests), fire.js (guns, strikes, drones, helicopters), aides.js (support units, carriers, repairs), roads.js (escorts for the lorries, raids), team.js (allies and their marks on the map)
// State: plain data only (numbers, strings, arrays, typed arrays, Map, plain objects, one Rng), so a save game can take it along. No reference to the world or its objects: units are remembered by id.
//   u      Map unit id -> note { id, k kind, v 1 = vehicle, n men (or share of hp), n0, x, y, f force, job, hurtT, busy (tick until which nobody else gives orders), px, py (place he was sent to) }
//   F      Map force id -> task force, see war.js        q  orders waiting to be given, dearest first: a general has two hands, S.apm orders a minute
//   plans  last plans { t, k, pts, units, f }           log  short diary for tools/watch_ai.mjs           tally  attacks begun, storms, attacks that took their target, attacks broken off
import { Rng, clamp, len } from '../sim/gmath.js';
import { STYLES, STYLE_IDS, ALIAS, PLAN_TEXT, skill } from './styles.js';
import { KNOW, survey } from './know.js';
import { BASE } from './base.js';
import { WAR } from './war.js';
import { WORKS } from './works.js';
import { FIRE } from './fire.js';
import { AIDES } from './aides.js';
import { ROADS } from './roads.js';
import { TEAM } from './team.js';
import { today, army } from './today.js';
const own = { strict: false };

export class General {
  constructor(w, i, opt = {}) {
    const P = w.players[i]; this.isGeneral = true; this.p = i; this.team = P.team; this.side = P.faction; this.level = clamp(Math.round(opt.level ?? 100), 25, 400); this.seed = (opt.seed ?? w.opt?.seed ?? 1) | 0; this.rng = new Rng(this.seed * 7349 + i * 977 + 5);
    const s = ALIAS[opt.style] || opt.style; this.style = s === 'random' ? this.rng.pick(STYLE_IDS) : STYLES[s] ? s : 'gambit'; this.K = { ...STYLES[this.style] }; for (const k in this.K) if (typeof this.K[k] === 'number' && !['pair', 'hush', 'fake'].includes(k)) this.K[k] *= this.rng.range(.92, 1.08); this.S = skill(this.level); // no two battles with the same man are quite the same
    this.G = opt.land || survey(w); const N = this.G.n * this.G.n; this.risk = [new Float32Array(N), new Float32Array(N), new Float32Array(N)]; this.loss = new Float32Array(N); this.mem = new Map(); this.intel = {};
    this.u = new Map(); this.F = new Map(); this.nf = 1; this.q = []; this.tok = 4 + this.S.q * 6; this.gap = 0; this.pend = []; this.plans = []; this.log = []; this.errs = 0; this.err = ''; this.sent = 0; this.tally = { att: 0, won: 0, back: 0, storm: 0 }; this.now = w.tick; this.born = w.tick; this.bare = 0; this.zone = this.spare = this.tide = this.weak = this.mob = this.few = this.axis0 = this.awayOf = undefined; /* what he gets later: see Soldier */
    const st = w.map.starts, me = st[this.team] || st[0], C = w.eco?.camps, h = C?.[this.team] && w.str.find(s => s.pl === i && s.kind === 'hq' && !s.gone); this.home = h ? [h.x, h.y] : [me.x, me.y]; this.foes = []; st.forEach((s, k) => { if (k !== this.team && w.teams[k]) for (const c of C?.[k] || [s]) this.foes.push({ t: k, x: c.x, y: c.y, ex: c.ex, ey: c.ey }); }); /* a side of many people starts from several camps (sim/camps.js): everybody knows where they lie */ this.war0(w); this.base0(w); this.works0(w); this.fire0(w); this.road0(); this.team0();
  }
  // --- once a tick ---------------------------------------------------------------------------------------------------
  think(w) {
    const P = w.players[this.p], out = []; if (!P || P.out || w.over) return out; const t = this.now = w.tick, ph = (t + this.p * 3) % 20, slot = ((t + this.p * 3) / 20) | 0;
    try {
      if (!this.ally) { this.road0(); this.team0(); } if (!this.host) { this.press ||= []; this.vain ||= {}; this.host = []; } /* a general out of an older saved game */ this.news(w); if (ph % 10 === 0) this.look(w); else if (ph === 1) this.census(w); else if (ph === 3 && slot % 3 === 0) this.chart(w); else if (ph === 5) this.economy(w); else if (ph === 7 && slot % 2 === 0) this.works(w); else if (ph === 9) this.guns(w); else if (ph === 11 && slot % 2 === 1) this.wings(w); else if (ph === 13 && slot % 3 === 1) this.strategy(w); else if (ph === 15) this.aides(w); else if (ph === 17) this.buses(w); else if (ph === 19 && slot % 5 === 0) this.spirit(w); else if (ph & 1 || ph % 4 === 2) this.forces(w);
    } catch (e) { this.errs++; this.err = String(e && e.stack || e).slice(0, 700); if (own.strict) throw e; }
    this.send(w, out); return out;
  }
  // Own squads, vehicles, structures (references, valid for this tick only)
  own(w) {
    const D = today(w), L = D.own ||= []; return L[this.p] ||= { S: D.S[this.p], V: D.V[this.p], B: D.B[this.p] };
  }
  // The sides against him that are still there, each with the camps it started from: one, or several when it has many people
  rivals(w) { const D = today(w), L = D.rivals ||= []; if (L[this.p]) return L[this.p]; const M = new Map(); for (const f of this.foes) if (!w.teams[f.t].out) { const C = M.get(f.t); if (C) C.push(f); else M.set(f.t, [f]); } return L[this.p] = [...M.values()]; }
  camp(C, x, y) { let b = C[0]; if (C.length > 1) for (const f of C) if (len(f.x - x, f.y - y) < len(b.x - x, b.y - y)) b = f; return b; }
  unit(w, id) { const o = w.byId.get(id); return o && !o.gone && !o.dead && o.pl === this.p ? o : null; }
  // Notes about every own unit; whoever is missing men has bled here
  census(w) {
    const t = w.tick, U = this.u, O = this.own(w); for (const q of O.S) { let n = 0; for (const s of q.men) if (!s.state) n++; this.note(w, q, n, Math.max(q.n0, 1), 0); } for (const v of O.V) this.note(w, v, v.hp / v.def.hp, 1, 1);
    for (const u of U.values()) if (u.t !== t) { this.bleed(u.x, u.y, u.v ? 5 : Math.max(1, u.n)); const F = this.F.get(u.f); if (F) F.lost += u.v ? 1 : u.n; this.fallen(w, u); U.delete(u.id); }
  }
  note(w, o, n, n0, v) {
    const t = w.tick; let u = this.u.get(o.id); if (!u) { this.u.set(o.id, u = { id: o.id, k: v ? o.kind : o.kind, c: v ? o.def.cls2 : 'inf', v, n, n0, x: o.x, y: o.y, t0: t, t, f: 0, job: '', hurtT: -9999, hurt: 0, busy: 0, px: o.x, py: o.y, pt: -9999, post: null, still: t, o: undefined, sT: undefined, careT: undefined, pb: undefined, pi: undefined, holdT: undefined, site: undefined, siteT: undefined, leg: undefined, site0: undefined, fireT: undefined, shot: undefined, aidT: undefined, inT: undefined, jobT: undefined, healT: undefined, healO: undefined, tgt: undefined, bus: undefined, road: undefined, roadT: undefined, spot: undefined, skip: undefined, pullT: undefined, lead: undefined, leadT: undefined, flee: undefined, eye: undefined, eyeT: undefined, sx: undefined, sy: undefined, stk: undefined, moved: undefined, lase: undefined, fire: undefined, careO: undefined, careK: undefined }); this.arrived(w, o, u); }
    if (n < u.n - (v ? .02 : 0)) { const d = v ? (u.n - n) * 6 : u.n - n; this.bleed(o.x, o.y, d); if (v && o.run) this.ambushed(w, o.x, o.y); u.hurt = u.hurt * (t - u.hurtT < 400 ? 1 : 0) + d; u.hurtT = t; const F = this.F.get(u.f); if (F) F.lost += d; } if (t - u.hurtT > 600) u.hurt = 0; if (len(o.x - u.x, o.y - u.y) > 1.5) u.still = t; u.n = n; if (n > u.n0 || !v) u.n0 = Math.max(n0, n); u.x = o.x; u.y = o.y; u.t = t;
  }
  // What the game tells this player: refusals, new units
  news(w) { for (const e of today(w).news) if (e.t === 'note' && e.pl === this.p) this.refused(w, e); else if (e.t === 'vdead' && e.by) this.caught(w, e); else if (e.t === 'ping' && e.team === this.team && e.pl !== this.p) this.heard(w, e); else if (e.t === 'siren') this.siren = { t: w.tick, x: e.x, y: e.y, team: e.team, T: e.T || 20 }; }

  // --- giving orders -------------------------------------------------------------------------------------------------
  // One order (or a chain with q: 1) for units; replaces what is still waiting for the same units
  do(cs, pr = 5, ids = null, life = 300, w = null) { const L = Array.isArray(cs) ? cs : [cs]; if (ids) for (const e of this.q) if (e.ids) { e.ids = e.ids.filter(i => !ids.includes(i)); if (!e.ids.length) e.dead = 1; } this.q.push({ cs: L, pr, ids: ids ? ids.slice() : null, n: this.sent++, till: life, t: this.now }); void w; }
  // Move, attack ... for squads or vehicles of a force. via = corners to pass first
  order(w, ids, o, x, y, { via = null, dir, pr = 5, run, id, b, s, v, f, rev, r, mode, first = 'move' } = {}) {
    if (pr < 7 && o !== 'retreat' && o !== 'hold') ids = ids.filter(i => { const q = this.unit(w, i); return !q || !q.isSquad || !this.care(w, q); }); /* the wounded first */ if (o === 'retreat') first = o; /* a retreat over several points is run, not walked */
    if (!ids.length) return; const cs = [], c = (o, x, y, q, last) => { const e = { c: 'order', ids: ids.slice(), o, x: +x.toFixed(1), y: +y.toFixed(1) }; if (q) e.q = 1; if (run && o === 'move') e.run = 1; if (last) { if (dir !== undefined) e.dir = +dir.toFixed(3); if (id) e.id = id; if (b !== undefined) e.b = b; if (f !== undefined) e.f = f; if (s) e.s = s; if (v) e.v = v; if (rev) e.rev = 1; if (r) e.r = r; if (mode) e.mode = mode; } cs.push(e); };
    if (via && via.length > 1) for (let i = 0; i < via.length - 1; i++) c(first, via[i][0], via[i][1], i > 0, 0); c(o, x, y, cs.length > 0, 1); this.do(cs, pr, ids); for (const i of ids) { const u = this.u.get(i); if (u) { u.px = x; u.py = y; u.pt = w.tick; u.o = o; } }
  }
  send(w, out) {
    this.now = w.tick; const t = w.tick, S = this.S; for (const p of this.pend) out.push(p); this.pend.length = 0; this.tok = Math.min(3 + S.q * 7, this.tok + S.apm / 1200); if (this.gap > t) return; let guard = 0;
    while (this.tok >= 1 && this.q.length && guard++ < 6) { let b = -1; for (let i = 0; i < this.q.length; i++) { const e = this.q[i]; if (e.dead) continue; if (b < 0 || e.pr > this.q[b].pr || e.pr === this.q[b].pr && e.n < this.q[b].n) b = i; } if (b < 0) { this.q.length = 0; break; } const e = this.q[b]; this.q.splice(b, 1); if (e.t !== undefined && t - e.t > e.till) continue; let any = 0;
      for (const c of e.cs) { const k = { p: this.p, ...c }; if (e.ids) { k.ids = e.ids.filter(i => this.unit(w, i)); if (!k.ids.length) continue; } out.push(k); any++; } if (any) { this.tok -= 1 + .3 * (any - 1); if (S.q < .8) { this.gap = t + 1 + Math.round((1 - S.q) * 5); break; } } }
    if (this.q.length > 60) this.q = this.q.filter(e => !e.dead).slice(-60);
  }
  // Tell the report (and nobody else) what he is up to. The same plan for the same place is only told once a minute
  plan(w, k, pts, units = [], f = -1) { const t = w.tick; if (f < 0 && PLAN_TEXT[k + 'Base']) k += 'Base'; for (const p of this.plans) if (p.k === k && p.f === f && t - p.t < 1200) return; const P = pts.filter(p => p && Number.isFinite(p[0]) && Number.isFinite(p[1])).slice(0, 8).map(p => [Math.round(p[0]), Math.round(p[1])]); this.plans.push({ t, k, pts: P, units: units.slice(0, 24), f }); if (this.plans.length > 60) this.plans.shift(); this.pend.push({ p: this.p, c: 'plan', k, pts: P, units: units.slice(0, 24), f }); this.say(w, 'plan ' + k + (f >= 0 ? ' ' + (w.map.flags[f]?.name || f) : '')); }
  say(w, s) { this.log.push([w.tick, s]); if (this.log.length > 200) this.log.shift(); }
  // Imperfect estimates: the same wrong idea for a while, not a new one every second
  guess(w, v, key) { const e = this.S.err; if (!e) return v; const h = ((key * 2654435761 >>> 0) ^ ((w.tick / 600 | 0) * 40503 + this.seed * 97 + this.p * 7)) >>> 0, r = ((h ^ h >>> 13) % 1000) / 500 - 1; return v * (1 + r * e); }
  // Is it still worth it? Checked every five seconds
  spirit(w) {
    const t = w.tick, T = w.teams[this.team]; if (T.flags || !w.game.flags.length) this.bare = 0; else this.bare ||= t; if (t < 9600 || this.gone) return; const top = Math.max(...w.teams.filter(o => o.i !== this.team && !o.out).map(o => o.tickets), 1), O = this.own(w), base = O.B.some(s => s.def.base && s.built >= 1), str = this.power(w), foe = this.seenPower(w), low = w.rules.mode === 'conquest' && T.tickets < 24 && top > T.tickets * 5 + 90, lost = !base && str < 14 && w.players[this.p].supply < 200, crush = T.flags === 0 && T.tickets < top * .22 && str < 20 && foe > str * 3.5, men = O.S.reduce((a, q) => a + (q.kind === 'hqguard' ? 0 : q.men.length), 0) + Math.min(w.players[this.p].men, w.players[this.p].supply / 30), /* recruits count only as far as he can pay for them */ last = 18000 + ((this.seed + this.p * 31) * 2654435761 >>> 8) % 3600, /* how long he holds on whatever happens: between minute 15 and 18, not the same in every battle */ dry = T.flags === 0 && t > last && men < 10 && O.V.filter(v => v.guns.length).length < 2 && w.game.flags.some(f => f.owner >= 0); // no flag, so no recruits, and nobody left who could take one
    const beaten = this.bare && t - this.bare > 7200 && str < foe * .5 && T.tickets < top * .85; // six minutes without a single flag and not half as strong as what he has seen
    const weak = w.rules.mode === 'conquest' && t > 16800 && T.tickets < top * .56 && T.flags * 3 <= w.game.flags.length && str < foe * .6; this.weak = weak ? (this.weak || 0) + 1 : 0; // two minutes in a row far behind in everything: a won game need not be played to the last ticket
    // Hopelessly outnumbered: three times his men seen lately (they never all stand in front of him at the same time, so the most he saw fades slowly) or reckoned up from flags and losses, and the others hold all flags or all but one. Ninety seconds in a row, and not before minute 15: the winner wants to see his victory
    let eyes = 0; for (const m of this.mem.values()) if (!m.gone) eyes += m.c === 'inf' ? (m.e || m.n) * this.trust(w, m) : m.c === 'str' ? 0 : 3 * this.trust(w, m); eyes /= Math.max(1, w.players.filter(P => P.team !== this.team && !w.teams[P.team].out).length); this.mob = Math.max(eyes, (this.mob || 0) * .985); const many = this.reckon(w), mine = army(w, this.p);
    const theirs = w.teams.reduce((a, o) => Math.max(a, o.i !== this.team && !o.out ? o.flags : 0), 0), few = w.rules.mode === 'conquest' && t > last && T.tickets < top && theirs >= w.game.flags.length - 1 && T.flags <= 1 && (Math.max(4, mine) * 3 <= this.mob || Math.max(8, mine + Math.min(w.players[this.p].men, w.players[this.p].supply / 30)) * 3 <= many); this.few = few ? (this.few || 0) + 1 : 0;
    if (w.teams[this.team].players.some(i => i !== this.p && !w.players[i].ai && !w.players[i].out && !w.players[i].away)) { this.doom = 0; return; } /* a person is still fighting on his side: he does not leave him alone, and the person decides when it is over */
    if (low || lost || crush || dry || beaten) this.doom = (this.doom || 0) + 1; else this.doom = 0; if (this.doom >= (dry ? 16 : 7) || this.weak >= 24 || this.few >= 18) { this.gone = 1; this.plan(w, 'giveup', [this.home]); this.pend.push({ p: this.p, c: 'giveup' }); }
  }
}
export const PARTS = { KNOW, BASE, WAR, WORKS, FIRE, AIDES, ROADS, TEAM };
for (const part of [KNOW, BASE, WAR, WORKS, FIRE, AIDES, ROADS, TEAM]) for (const k in part) { if (k in General.prototype) throw new Error('two parts of the general have a function called ' + k); General.prototype[k] = part[k]; } // one name twice, and he sits there and does nothing
// For tests: errors are thrown instead of counted
export const strict = v => { own.strict = v; };
