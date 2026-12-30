// SQUADS: two battle groups, no bases, nothing to buy. Won by holding the middle flag for `hold` seconds in total, or by beating everybody (goal 'wipe': only that way).
// Relief: when half of a side's men are down, what it has lost comes again `gap` seconds later at the edge of the map, `relief` times.
// STATE G.m = { goal, flag (index of the middle flag, -1 = none), hold (seconds needed), held: [seconds per side], units: [[{ card, id, pl, n0 }]], n0: [men and machines at the start], left: [reliefs still to come], due: [tick at which the next one arrives, 0 = none on its way], hot (an enemy stands in the circle, the clock is stopped) }
// Events: relief { team, k: 'called' | 'here', T, x, y }
import { SQUADS } from '../data/units.js';
import { sin, cos, len } from '../gmath.js';
import { home, muster, count, put, facing, alive } from './field.js';
import { recruitBrain, think } from './brain.js';

const cards = (R, i) => R.kit?.[i] || [], secs = (w, t) => Math.max(0, Math.ceil((t - w.tick) / 20));
export const squads = {
  bare: () => true,
  drives: (w, G, pl) => !!w.players[pl].ai && w.players[pl].ai.general !== 'idle',
  init(w, G) {
    const R = w.rules.squads || {}, S = w.map.size, n = w.teams.length, a = home(w, 0), b = home(w, 1); w.rules.drops ??= 0; let flag = -1, bd = 1e9; G.flags.forEach((f, i) => { const d = n === 2 ? Math.abs(len(f.x - a.x, f.y - a.y) - len(f.x - b.x, f.y - b.y)) + len(f.x - S / 2, f.y - S / 2) * .4 : len(f.x - S / 2, f.y - S / 2); if (d < bd) { bd = d; flag = i; } });
    G.m = { goal: R.goal || 'hold', flag: R.goal === 'wipe' ? -1 : flag, hold: R.hold || 180, held: new Array(n).fill(0), units: w.teams.map(() => []), n0: new Array(n).fill(0), left: new Array(n).fill(R.relief || 0), due: new Array(n).fill(0), gap: R.gap || 90, hot: 0, brain: null };
  },
  start(w, G) { const m = G.m, R = w.rules.squads || {}; for (const T of w.teams) { m.units[T.i] = muster(w, T.i, cards(R, T.i)); m.n0[T.i] = count(w, m.units[T.i])[1]; } m.brain = recruitBrain(w, G); },
  step(w, G) {
    const m = G.m, t = w.tick; if (w.over) return;
    if (t % 10 === 0 && m.flag >= 0) { const f = G.flags[m.flag], o = G.holder(f); m.hot = 0; if (o >= 0) { for (let i = 0; i < w.teams.length; i++) if (i !== o && f.n[i]) m.hot = 1; if (!m.hot && (m.held[o] += .5) >= m.hold) { G.end(o, 'hold'); return; } } }
    if (t % 20 === 0) for (const { i, out } of w.teams) { if (out || !m.n0[i]) continue; if (m.due[i]) { if (t >= m.due[i]) arrive(w, G, i); continue; } if (m.left[i] && count(w, m.units[i])[0] <= m.n0[i] / 2) { m.due[i] = t + m.gap * 20; m.left[i]--; w.ev.push({ t: 'relief', team: i, k: 'called', T: m.gap }); } }
    if (m.brain) think(w, G, m.brain);
  },
  lost(w, G, T) { const m = G.m, i = T.i; if (!m.n0[i]) return w.tick > 100 ? 'men' : ''; return m.due[i] || m.left[i] || G.hasMen(i) || w.veh.some(v => v.team === i && !v.dead && !v.empty) ? '' : 'men'; },
  // Time is over: who held longer, else who has more men left
  timeUp(w, G) { const m = G.m, n = w.teams.map(T => count(w, m.units[T.i])[0]), L = w.teams.filter(T => !T.out).sort((a, b) => m.held[b.i] - m.held[a.i] || n[b.i] - n[a.i] || a.i - b.i), a = L[0], b = L[1]; G.end(b && m.held[a.i] === m.held[b.i] && n[a.i] === n[b.i] ? -1 : a.i, 'time'); },
  head(w, G, team) {
    const m = G.m, foe = w.teams.find(T => T.i !== team && !T.out)?.i ?? (team ? 0 : 1), H = w.rules.limit ? { left: Math.max(0, w.rules.limit * 60 - w.tick / 20) } : {}, men = i => count(w, m.units[i] || [])[0], due = m.due[team] ? secs(w, m.due[team]) : 0;
    if (m.flag < 0) return { ...H, ...(w.rules.fog && !w.over ? {} : { a: men(team), b: men(foe), la: 'men', lb: 'men', max: Math.max(1, m.n0[team], m.n0[foe]) }), key: due ? 'mode.relief' : 'mode.wipe', v: { t: due }, text: due ? `Relief in ${due} s` : 'Leave nobody standing', tone: '' };
    const f = G.flags[m.flag], o = G.holder(f), a = m.held[team] || 0, b = m.held[foe] || 0, k = o < 0 ? 'open' : m.hot ? 'hot' : o === team ? 'ours' : 'theirs', n = Math.ceil(m.hold - (o === team ? a : b));
    return { ...H, a: Math.floor(a), b: Math.floor(b), la: 'held', lb: 'held', max: m.hold, key: 'mode.hold.' + k, v: { f: f.name, n }, text: { open: `Take flag ${f.name}`, hot: 'Enemy in the circle, the clock stands still', ours: `Hold ${n} seconds more`, theirs: `They need ${n} seconds more` }[k], tone: k === 'ours' ? 'good' : k === 'theirs' ? 'bad' : '' };
  },
};
// What is gone comes again: whole cards, and for a squad that has shrunk to less than half the men it misses. They come in at the edge and go to the start zone by themselves.
function arrive(w, G, i) {
  const m = G.m, S = home(w, i), dir = facing(w, i), c = cos(dir), s = sin(dir), x0 = S.ex ?? S.x, y0 = S.ey ?? S.y, L = m.units[i], back = [], P = w.teams[i].players.filter(p => !w.players[p].out); m.due[i] = 0; if (!P.length) return;
  for (const u of L) { const o = alive(w, u.id), D = SQUADS[u.card]; if (!o) { back.push([u, null]); continue; } if (o.isVeh || !D || o.men.length > u.n0 / 2) continue; const have = o.men.map(s => s.role), miss = []; for (const r of D.roles) { const k = have.indexOf(r); if (k >= 0) have.splice(k, 1); else miss.push(r); } if (miss.length) back.push([u, miss]); }
  back.forEach(([u, roles], k) => { const v = (k % 4 - 1.5) * 13, r = ((k / 4) | 0) * 13, pl = w.players[u.pl].out ? P[k % P.length] : u.pl, q = put(w, pl, u.card, x0 - s * v, y0 + c * v, dir, roles ? { roles } : {}), x = S.x + c * (14 - r) - s * v, y = S.y + s * (14 - r) + c * v; if (!q) return; if (roles) L.push({ card: u.card, id: q.id, pl, n0: q.men.length }); else { u.id = q.id; u.pl = pl; } if (q.isSquad) w.squads_.give(q, { t: 'move', x, y, dir, run: 1 }); else w.vehicles.order?.([q], { o: 'move', x, y, p: pl }); });
  m.n0[i] = Math.max(1, count(w, L.filter(u => alive(w, u.id)))[0]); w.ev.push({ t: 'relief', team: i, k: 'here', T: 0, x: Math.max(4, Math.min(w.map.size - 4, x0)), y: Math.max(4, Math.min(w.map.size - 4, y0)) });
}
