// A general and his allies: other generals of his side tell him what they are up to (their plans are told to the whole side), a human ally marks a place on the map ("attack here", "hold here", "look here"). He joins attacks, waits for a partner who is on his way, comes from another side than the partner, and does what a mark asks for when he has the people.
// He answers with marks of his own: 'ok' = on the way, 'no' = too few people for that now, 'help' = my base is being overrun.
// He never touches what belongs to an ally: every command names his own units and buildings only.
//   ally   Map 'player:place' -> { pl, f flag or -1, x, y the target, t last news, t0 first news, st 'come' | 'ready' | 'go' | 'storm', g gathering point, a direction from the target to where they come from, u [unit ids] }
//   calls  [{ id, pl, k 'attack' | 'defend' | 'look', x, y, t, done tick when somebody was sent, told 1 'ok' | 2 'no' }]     sosT, okT last mark of his own
import { clamp, len, atan2 } from '../sim/gmath.js';
import { worth } from './war.js';
const STEP = { gather: 'come', prep: 'ready', scout: 'ready', siege: 'ready', front: 'go', left: 'go', right: 'go', both: 'go', storm: 'storm' }, LAST = { gather: 2, prep: 0, scout: -1, siege: 0, front: 1, left: 2, right: 2, both: 1, storm: 1, back: 0, weak: 1 }; // which point of a plan is its target (-1 = the last one)

export const TEAM = {
  team0() { this.ally = new Map(); this.calls = []; this.nc = 1; },
  heard(w, e) {
    const t = w.tick; if (e.t === 'ping') { if (w.players[e.pl].ai || e.k !== 'attack' && e.k !== 'defend' && e.k !== 'look') return; for (const c of this.calls) if (c.pl === e.pl && len(c.x - e.x, c.y - e.y) < 40) c.done = -1; this.calls = this.calls.filter(c => c.done >= 0 && t - c.t < 4200).slice(-4); this.calls.push({ id: this.nc++, pl: e.pl, k: e.k, x: e.x, y: e.y, t, done: 0 }); return; }
    const k = String(e.k).replace(/Base$/, ''); if (LAST[k] === undefined) return; const p = e.pts?.[LAST[k] < 0 ? e.pts.length - 1 : LAST[k]]; if (!p) return; let key = null, o = null; for (const [q, a] of this.ally) if (a.pl === e.pl && (e.f >= 0 ? a.f === e.f : a.f < 0 && len(a.x - p[0], a.y - p[1]) < 45)) { key = q; o = a; } if (k === 'back' || k === 'weak') { if (key) this.ally.delete(key); return; } if (!o) { o = { pl: e.pl, f: e.f, x: p[0], y: p[1], t0: t, g: null, a: undefined, u: [] }; this.ally.set(e.pl + ':' + (e.f >= 0 ? 'f' + e.f : (p[0] | 0) + ',' + (p[1] | 0)), o); }
    o.t = t; o.st = STEP[k]; if (e.units?.length) o.u = e.units.slice(); if (k === 'gather') { o.t0 = t; o.g = e.pts[1]; o.a = atan2(e.pts[1][1] - p[1], e.pts[1][0] - p[0]); } else if (k === 'left' || k === 'right') o.a = atan2(e.pts[1][1] - p[1], e.pts[1][0] - p[0]);
  },
  // Attacks of allies on the same place: { pl, st, s strength, late = still on the way and worth waiting for, a, g }
  partners(w, F, x = F.x, y = F.y, f = F.f) {
    const L = [], t = w.tick; if (!this.ally.size || this.S.q < .2) return L; for (const [k, o] of this.ally) { if (t - o.t > 3600 || w.players[o.pl].out) { this.ally.delete(k); continue; } if (f >= 0 ? o.f !== f : o.f >= 0 || len(o.x - x, o.y - y) > 60) continue; let s = 0, X = 0, Y = 0, n = 0; for (const id of o.u) { const q = w.byId.get(id); if (!q || q.gone || q.dead || q.pl !== o.pl) continue; const v = q.isVeh ? q.guns.length ? worth(q) : 0 : worth(q); s += v; X += q.x; Y += q.y; n++; } if (!n || s < 5) continue; const d = len(X / n - x, Y / n - y); if (d > 560) continue; L.push({ pl: o.pl, st: o.st, s, d, late: o.st === 'come' && d > 185 && t - o.t0 < 2200, a: o.a, g: o.g }); } return L;
  },
  // Strength of allies who are already there with him
  alongside(w, F) { let s = 0; for (const o of this.partners(w, F)) if (o.d < 190) s += o.s * .8; return s; },
  // Strength of allies who are about to attack this place
  joint(w, x, y, f) { let s = 0; for (const o of this.partners(w, null, x, y, f)) s += o.s; return s; },
  // Which allies are stronger here than he is, so that nobody has to sit at the same flag as well?
  guarded(w, z) { return z.m >= 7 && z.m > z.e * .9 && z.m >= z.o; },

  // --- marks of an ally ------------------------------------------------------------------------------------------------
  people(w) { return w.teams[this.team].players.some(i => i !== this.p && !w.players[i].ai); },
  mark(w, k, x, y) { this.pend.push({ p: this.p, c: 'ping', x: +x.toFixed(1), y: +y.toFixed(1), k }); },
  // His base is being overrun and he cannot stop it alone: a person on his side is told, at most once in ninety seconds
  sos(w, A, have) { const t = w.tick; if (A.k !== 'base' || t - (this.sosT ?? -9999) < 1800 || A.E < 10 || have + A.D * .7 > A.E || !this.people(w)) return; this.sosT = t; this.mark(w, 'help', A.x, A.y); },
  answer(w, pool) {
    const t = w.tick; for (const c of this.calls) if (c.done > 0 && c.told !== 1) { c.told = 1; this.mark(w, 'ok', c.x, c.y); } else if (!c.done && !c.told && t - c.t > 700) { c.told = 2; this.mark(w, 'no', c.x, c.y); }
    for (const c of this.calls) {
      if (c.done || t - c.t < this.S.react * 20 || t - c.t > 1200) continue; const P = pool.filter(q => q.isSquad ? q.men.some(s => !s.state) : q.hp > q.def.hp * .5), fast = this.near(P.filter(q => q.isVeh && q.def.cls2 !== 'tank'), c.x, c.y, 1)[0];
      if (c.k === 'look') { const L = fast ? [fast] : this.near(P.filter(q => q.isSquad), c.x, c.y, 1); if (!L.length) continue; this.take_(pool, L); this.raise(w, 'look', c.x, c.y, L, { r: 25, till: t + 2400, tag: 'c' + c.id }); this.plan(w, 'look', [this.mid(L), [c.x, c.y]], L.map(q => q.id)); c.done = t; c.told = 1; this.mark(w, 'ok', c.x, c.y); continue; }
      if (c.k === 'defend') { const E = this.guess(w, this.foe(w, c.x, c.y, 100), c.id + 300), need = Math.max(9, E * 1.2), L = []; let s = 0; for (const G of this.F.values()) if (G.m === 'reserve' || G.m === 'hold' && this.foe(w, G.x, G.y, 130) < 2 && G.sq.length > 1) P.push(...this.squads(w, G).slice(1)); for (const q of this.near(P, c.x, c.y)) { if (s >= need || L.length > 4 || len(q.x - c.x, q.y - c.y) > 700) break; if (this.u.get(q.id)?.bus) continue; L.push(q); s += worth(q); } if (!L.length) continue; this.take_(pool, L); const f = w.game.flags.find(f => len(f.x - c.x, f.y - c.y) < 60); let H = null; for (const G of this.F.values()) if (G.m === 'hold' && f && G.f === f.id) H = G; if (H) for (const q of L) this.give(H, this.u.get(q.id)); else this.raise(w, E > 3 ? 'counter' : 'hold', c.x, c.y, L, { f: f && f.owner === this.team ? f.id : -1, st: E > 3 ? 'go' : 'hold', r: 80, till: t + 3000, tag: 'c' + c.id }); this.plan(w, 'help', [this.mid(L), [c.x, c.y]], L.map(q => q.id)); c.done = t; c.told = 1; this.mark(w, 'ok', c.x, c.y); } }
  },
  looking(w, F, L, V) { const t = w.tick, all = L.concat(V), E = this.foe(w, F.x, F.y, 110), D = Math.min(...all.map(q => len(q.x - F.x, q.y - F.y))); if (D < 30) F.seen ||= t; if (F.seen && t - F.seen > 200 || t > F.till || E > 3 && D < 140 && all.some(q => t - q.contact < 60 || t - (q.hitT ?? -9999) < 60)) { const c = this.mid(all), p = this.fallback(w, F.x, F.y, c); for (const q of all) this.order(w, [q.id], 'move', p[0], p[1], { pr: 6 }); this.scatter(w, F, L, V); return; } for (const q of all) this.send1(w, q, 'move', F.x, F.y, { pr: 6, tol: 12, shy: 1.4 }); },
  // An attack somebody has asked for: worth much more than one of his own ideas
  asked(w, x, y) { const t = w.tick; for (const c of this.calls) if (c.k === 'attack' && !(c.done > 0) && t - c.t < 4200 && len(c.x - x, c.y - y) < 95) return c; return null; },
};
void clamp;
