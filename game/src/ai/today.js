// What every general asks for in the same tick is put together once for all of them: the units of every player and side, who leads how many people, the news worth hearing, the enemies a side sees. Forty generals would otherwise walk over everybody forty times.
// Nobody moves while they think, so nothing in here can be old: the lists hold for one tick and are made again when the numbers of units differ (tools put units into a standing battle). Not part of the state, and gone with its battle.
const DAYS = new WeakMap(), FIGHT = new Set(['tank', 'ifv', 'apc', 'car']), NEWS = new Set(['note', 'vdead', 'ping', 'siren']);
const each = (n, f) => Array.from({ length: n }, f), row = () => [];
export function today(w) {
  let D = DAYS.get(w); if (D && D.t === w.tick && D.a === w.squads.length && D.b === w.veh.length && D.c === w.str.length && D.d === w.sol.length && D.ev === w.ev) return D;
  const n = w.players.length, m = w.teams.length; DAYS.set(w, D = { t: w.tick, a: w.squads.length, b: w.veh.length, c: w.str.length, d: w.sol.length, ev: w.ev, S: each(n, row), V: each(n, row), B: each(n, row), q: each(n, row), tq: each(m, row), f: each(n, row), tf: each(m, row), men: null, news: w.ev.filter(e => NEWS.has(e.t)), seen: [], sv: [], ss: [] });
  for (const q of w.squads) { if (q.gone) continue; D.q[q.pl]?.push(q); D.tq[q.team]?.push(q); if (!q.veh && q.men.length) D.S[q.pl]?.push(q); }
  for (const v of w.veh) { if (v.dead) continue; D.V[v.pl]?.push(v); if (FIGHT.has(v.def.cls2)) { D.f[v.pl]?.push(v); D.tf[v.team]?.push(v); } }
  for (const s of w.str) if (!s.gone && !s.def.line && !s.def.flat) D.B[s.pl]?.push(s); return D;
}
// World.army for everybody at once
export function army(w, pl) { const D = today(w); if (!D.men) { const L = D.men = new Array(w.players.length).fill(0); for (const s of w.sol) if (s.state < 2 && !s.captive && !s.sq?.veh) L[s.pl]++; for (const v of w.veh) if (!v.dead) L[v.pl] += v.def.slots; } return D.men[pl]; }
// The enemies side T knows about: squads [id, kind, side, sum of x, sum of y, men, men in a house, men in a trench, house], then vehicles and structures themselves
export function known(w, T) {
  const D = today(w); if (D.seen[T]) return D.seen[T]; const fog = w.rules.fog, F = w.foes[T], acc = new Map(); for (const s of F.sol) { if (!w.knows(T, s) || s.mode === 2 || s.mode === 4 || !s.sq) continue; const q = s.sq; let a = acc.get(q.id); if (!a) acc.set(q.id, a = [q.id, q.kind, s.team, 0, 0, 0, 0, 0, -1]); a[3] += fog ? s.kx[T] : s.x; a[4] += fog ? s.ky[T] : s.y; a[5]++; if (s.mode === 1) { a[6]++; a[8] = s.b; } else if (s.inT) a[7]++; }
  D.sv[T] = F.veh.filter(v => w.knows(T, v) && !v.empty); D.ss[T] = F.str.filter(s => w.knows(T, s) && s.kind !== 'tile'); return D.seen[T] = [...acc.values()];
}
export const cars = (w, T) => { known(w, T); return today(w).sv[T]; }, works = (w, T) => { known(w, T); return today(w).ss[T]; };
