// The setup of a battle of the online world (what a setup is, says ../modes-def.js), without a page around it: how it is made up for a sector of the front, how it is read when it comes from a room, how it goes out.
//   battleFor(V, id, me, { most, lay, foe }) -> { setup, front, arms }, foe = the army that stands on the other side when more than one could      setupOf(room) -> setup      clean(setup) -> the same in the form in which it goes out      groundMap(sector) -> its map options      strongest(front, id, mine) -> army
import * as M from '../modes-def.js';
import { MAP_V } from '../../sim/mapgen.js';
import { groundFor, season } from '../../world/land.js';

export const seats = s => s.teams.flatMap((T, i) => T.seats.map((q, k) => ({ q, i, k }))), FILL = [0, 50, 75, 100, 125, 150]; // FILL: how strong the generals are who take the free seats, 0 = these stay empty
// who attacks a sector of one's own: the neighbour with the most ground beside it
export const strongest = (f, id, mine) => { const c = [0, 0, 0]; for (const j of f.sectors[id].links) if (f.sectors[j].own !== mine) c[f.sectors[j].own]++; return c.indexOf(Math.max(...c)); };
// The battlefield of a sector as a setup keeps it: a season names the generator that has made its ground (v), a setup says "the older one" (old, see modes-def.js)
export const groundMap = S => { const { v, ...m } = S.map; return v < MAP_V ? { ...m, old: v } : m; };
// A battle for a sector is fought on its ground, for as many as there are seats: whoever chooses another number of seats changes size and flags without wanting to (fitSize and fitFlags in modes-def.js), and on another ground the battle would not count for the front
const onGround = s => { const q = s.sector, S = q && /^20\d\d-\d\d$/.test(q.season) ? season(q.season).sectors[q.id] : null; if (!S) return s; const { time, storm, ...m } = groundMap({ map: groundFor(S.map, Math.max(...s.teams.map(T => T.seats.length))) }); delete s.was; delete s.map.old; delete s.map.edits; Object.assign(s.map, m); return s; };
// The setup of a room as this version understands it, with the fields only a lobby knows
export const setupOf = R => { const s = M.repair(R.setup, R.setup.mode, true); s.fill = FILL.includes(R.setup.fill) ? R.setup.fill : 0; if (R.setup.sector && typeof R.setup.sector === 'object') s.sector = R.setup.sector; const at = R.setup.sat; /* seats of generals who only sit there for this one battle */ if (Array.isArray(at) && at.length && at.length <= 40 && at.every(p => Array.isArray(p) && s.teams[p[0]]?.seats[p[1]])) s.sat = at.map(([i, k]) => [i, k]); return onGround(s); };
// How a setup goes out: exactly as every other page makes it up again out of what comes in. The hub compares, and one number that is different looks like new rules: then nobody is ready any more
export const clean = s => setupOf({ setup: structuredClone(s) });
// The setup of a battle that this player opens at a sector of the front, or anywhere (id -1): { setup, front, arms }. me = { id, name }, most = how many people the lines carry, lay = '' means as large as there are people for it: a field for forty is of no use to three. The side of the player is the one his army has there
// For how many a new battle is opened: for as many as there are people to fill it with, never more than the ground or the connection has seats. The sheet of a sector says it, the lobby does it
export const layFor = (V, S, most = 8, sides = 2, top) => { const n = V.people, w = top ?? Math.max(2, Math.min(most, S?.seats || 40, n < 6 ? 4 : n < 30 ? 8 : n < 90 ? 16 : n < 200 ? 20 : 40)); return [...M.MODE_LAYOUTS.skirmish, ...M.BIG_LAYOUTS.skirmish].filter(l => { const L = M.LAYOUTS[l]; return L.length === sides && L.every(q => q === L[0]) && L[0] * sides <= w; }).sort((a, b) => M.LAYOUTS[a][0] - M.LAYOUTS[b][0]).at(-1) || Array(sides).fill(1).join('v'); };
export function battleFor(V, id, me, { most = 8, lay = '', ground, foe = -1 } = {}) {
  const F = V.front, S = F.sectors[id], s = M.newSetup('skirmish'), mine = V.army(), arms = S ? [V.role(id) === 'hold' ? foe >= 0 && foe !== S.own && S.links.some(j => F.sectors[j].own === foe) ? foe : strongest(F, id, S.own) : mine >= 0 && mine !== S.own ? mine : strongest(F, id, S.own), S.own] : [];
  if (S) { s.map = { ...s.map, ...groundMap(S) }; s.fixed = ''; s.sector = { id, season: F.season, name: S.name }; }
  const own = !S && ground && M.setOwn(s, ground.map), n_ = own ? Math.max(2, Math.min(4, ground.map.edits.sides || 2)) : 2, top_ = own ? Math.max(n_, Math.min(most, ground.seats || most)) : undefined; /* a map of a player says itself for how many it was drawn */
  M.setLayout(s, lay || layFor(V, S, most, n_, top_), 'open');
  arms.forEach((a, i) => { s.teams[i].faction = M.SIDES[a]; }); if (!S && mine >= 0 && s.teams[0].faction !== M.SIDES[mine]) { s.teams[0].faction = M.SIDES[mine]; if (s.teams[1].faction === M.SIDES[mine]) s.teams[1].faction = M.SIDES[(mine + 1) % 3]; } if (!S && n_ === 2 && foe >= 0 && foe !== mine) s.teams[1].faction = M.SIDES[foe]; if (n_ > 2) s.teams.forEach((T, i) => { T.faction = M.SIDES[(Math.max(0, mine) + i) % 3]; });
  for (const { q } of seats(s)) Object.assign(q, { who: 'open', id: undefined, name: '', color: -1 }); Object.assign(s.teams[Math.max(0, arms.indexOf(mine))].seats[0], { who: 'net', id: me.id, name: me.name }); M.colours(s); s.fill = 100; return { setup: clean(s), front: S ? id : -1, arms };
}
