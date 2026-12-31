// FRONT: one battle of a Frontlines war (campaign.js makes the options and reads the result). Works like a conquest with bases, but the tickets are the morale each side brings along, both sides have units that kept their ranks and names, and a headquarters can fall.
// rules.front = { attacker, tickets: [a, b], start: [supply a, b], reserve: [[unit], [unit]] (come when they are called), army: [[unit], [unit]] (stand ready at the start), fort: [0..3, 0..3], hq: { men, r, time }, every: seconds between two groups of a computer's reserve, first, day, sector, name }
//   unit = { kind, vet, name, uid (number in the campaign), hp 0..1, men: [{ nm, look, rank, xp, kills, role }] }
// A people's commander calls his reserve himself: reserve(player) is the list, command { c: 'reserve', i }. `startnow` calls all of it. A computer's reserve comes in groups on a timer everybody can read: next(team) -> { left, n }.
// Beaten: morale 0, no base and nobody left, or a headquarters in which `men` enemies within `r` metres and nobody of its own stood for `time` seconds. With a time limit the defender has held the sector when it is over. even = 1: nobody defends here (a match of two people), the higher morale wins.
// STATE G.m = { att, def, res: [[unit]] still to come per side, gates: [{ x, y }] where they come in, way: [{ at: tick, team, pl, u: unit }] called and on the way, due: [tick of the next group, 0 = none], every, hq: [{ id, team, k: seconds, foe }], sent: [[uid, unit id, team, card, men at the start]] }     Events: reserve { k: called | here, team, pl, n, x, y }, cap
import { SQUADS } from '../data/units.js';
import { sin, cos, atan2, len, clamp } from '../gmath.js';
import { put, home, facing, known, alive, isAir, trench, stand, INF } from './field.js';

const DELAY = 160, GAP = 70; // ticks from a call to the first unit, and between two of them
const DARK = .68; // how far everybody sees in the middle of the night, of what he sees by day. rules.front.night = [from, to]: between these minutes the dusk (.85) goes over into it (a battle that began by day only ends in evening light), and the light of the picture goes along (render/evening.js)
const people = (w, team) => w.teams[team].players.filter(i => !w.players[i].ai), clockT = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
export const front = {
  init(w, G) {
    const R = w.rules.front || {}, n = w.teams.length, S = w.map.size, L = k => w.teams.map((_, i) => R[k]?.[i]); G.m = { att: R.attacker || 0, def: R.attacker ? 0 : 1, res: L('reserve').map(r => (r || []).filter(u => known(u.kind))), gates: [], way: [], due: new Array(n).fill(0), every: R.every || 300, hq: [], sent: [], had: [] };
    L('tickets').forEach((v, i) => { if (v > 0) w.teams[i].tickets = v; }); L('start').forEach((v, i) => { if (v !== undefined) for (const p of w.teams[i].players) w.players[p].supply = v / w.teams[i].players.length; }); for (const T of w.teams) { const h = home(w, T.i); G.m.gates.push({ x: clamp(h.ex ?? (h.x < S / 2 ? 6 : S - 6), 6, S - 6), y: clamp(h.ey ?? h.y, 6, S - 6) }); }
  },
  start(w, G) {
    const m = G.m, R = w.rules.front || {}, a = home(w, m.att), d = home(w, m.def); G.bases = true; for (const T of w.teams) for (const pl of T.players) if (!w.str.some(s => s.pl === pl && s.def.base) && w.build.place && pl === T.players[0]) { const h = home(w, T.i), p = w.build.spot ? w.build.spot(pl, 'hq', h.x, h.y, 60, 0, 1) : h; w.build.place(pl, 'hq', (p || h).x, (p || h).y, 0, { done: 1 }); }
    for (const f of G.flags) { const near = len(f.x - d.x, f.y - d.y) - len(f.x - a.x, f.y - a.y); f.owner = near < w.map.size * .16 ? m.def : near > w.map.size * .4 ? m.att : -1; f.by = f.owner; } m.hq = w.str.filter(s => s.kind === 'hq').map(s => ({ id: s.id, team: s.team, k: 0, foe: 0 }));
    for (const T of w.teams) { fortify(w, G, T.i, clamp(R.fort?.[T.i] || 0, 0, 3)); army(w, G, T.i, (R.army?.[T.i] || []).filter(u => known(u.kind))); if (m.res[T.i].length && !people(w, T.i).length) m.due[T.i] = w.tick + (R.first || 150) * 20; }
  },
  // Units still to come, for the panel of the page
  reserve: (w, G, pl) => G.m.res[w.players[pl].team] || [],
  // When the next group of a computer's reserve arrives, null = nothing left
  next(w, G, team) { const m = G.m, on = m.way.filter(o => o.team === team); if (m.due[team] && m.res[team].length) return { left: Math.max(0, (m.due[team] - w.tick) / 20), n: Math.min(m.res[team].length, m.lot?.[team] || 1) }; return on.length ? { left: Math.max(0, (on[0].at - w.tick) / 20), n: on.length } : null; },
  step(w, G) {
    const m = G.m, t = w.tick, N = w.rules.front?.night; if (w.over) return; if (N && w.map.time === 'dusk' && t % 20 === 6) { const k = clamp((t / 1200 - N[0]) / (N[1] - N[0]), 0, 1); w.dark = Math.round((.85 - (.85 - DARK) * k * k * (3 - 2 * k)) * 1000) / 1000; } if (t % 10 === 0) this.watch(w, G); if (w.over || t % 10 !== 4) return; m.lot ||= m.res.map(r => Math.max(1, Math.ceil(r.length / 4)));
    for (const T of w.teams) { const i = T.i; if (!m.due[i] || t < m.due[i] || T.out) continue; const pl = T.players.find(p => !w.players[p].out); if (pl === undefined) continue; for (let k = 0; k < m.lot[i] && m.res[i].length; k++) this.call(w, G, pl, 0, 20 + k * GAP, 1); m.due[i] = m.res[i].length ? t + m.every * 20 : 0; }
    const L = m.way.filter(o => o.at <= t); if (!L.length) return; m.way = m.way.filter(o => o.at > t); for (const o of L) this.arrive(w, G, o); w.lists();
  },
  call(w, G, pl, i, wait = DELAY, quiet = 0) { const m = G.m, P = w.players[pl], L = m.res[P.team], u = L[i]; if (!u) return false; L.splice(i, 1); const last = m.way.filter(o => o.team === P.team).reduce((a, o) => Math.max(a, o.at), 0); m.way.push({ at: quiet ? w.tick + wait : Math.max(w.tick + wait, last + GAP), team: P.team, pl, u }); m.way.sort((a, b) => a.at - b.at || a.team - b.team); w.ev.push({ t: 'reserve', k: 'called', team: P.team, pl, kind: u.kind, n: 1 }); return true; },
  // It drives in over the supply road and reports at the headquarters
  arrive(w, G, o) { const g = G.m.gates[o.team], h = home(w, o.team), a = atan2(h.y - g.y, h.x - g.x), pl = w.players[o.pl].out ? w.teams[o.team].players.find(p => !w.players[p].out) ?? o.pl : o.pl, q = this.field(w, G, pl, o.u, g.x + cos(a) * 6, g.y + sin(a) * 6, a, 1); if (!q) return; const f = facing(w, o.team), x = h.x + cos(f) * 34, y = h.y + sin(f) * 34; if (q.isSquad) w.squads_.give(q, { t: 'move', x, y, dir: f, run: 1 }); else if (q.cls === 'heli') w.air?.order([q], { o: 'move', x, y, p: pl }); else w.vehicles.order?.([q], { o: 'move', x, y, dir: f, p: pl }); w.ev.push({ t: 'reserve', k: 'here', team: o.team, pl, kind: o.u.kind, id: q.id, n: 1, x: g.x, y: g.y }); if (w.players[pl]) w.ev.push({ t: 'ready', pl, kind: o.u.kind, id: q.id }); },
  // A unit of the campaign with its own people
  field(w, G, pl, u, x, y, dir, any = 0) {
    const M = u.men?.length ? u.men : null, q = put(w, pl, u.kind, x, y, dir, { vet: u.vet || 0, hp: u.hp, roles: M && SQUADS[u.kind] ? M.map(m => m.role).filter(Boolean).length === M.length ? M.map(m => m.role) : SQUADS[u.kind].roles.slice(0, M.length) : null, fly: any && isAir(u.kind), any }); if (!q) return null; if (u.name) q.name = u.name; if (u.uid !== undefined) { q.uid = u.uid; G.m.sent.push([u.uid, q.id, q.team, u.kind, q.isSquad ? q.men.length : q.crew.length]); }
    if (M) (q.isSquad ? q.men : q.crew).forEach((s, i) => { const o = M[i]; if (!o || s.id === undefined) return; if (o.nm !== undefined) s.nm = o.nm; if (o.look !== undefined) s.look = o.look; s.rank = o.rank ?? s.rank; s.xp = o.xp ?? s.xp; s.kills = o.kills || 0; s.k0 = s.kills; }); return q;
  },
  watch(w, G) {
    const m = G.m, R = w.rules.front?.hq || {}, men = R.men || 3, r = R.r || 70, T = R.time || 180; for (const h of m.hq) { const s = w.byId.get(h.id); if (!s || s.gone || s.team !== h.team) { if (!h.lost) { h.lost = 1; } continue; } const foe = new Array(w.teams.length).fill(0); let own = 0; for (const q of w.sol) if (!q.state && !q.captive && q.mode < 2 && len(q.x - s.x, q.y - s.y) < r) { if (q.team === s.team) own++; else foe[q.team]++; } let b = -1; foe.forEach((n, i) => { if (n && (b < 0 || n > foe[b])) b = i; }); h.foe = b < 0 ? 0 : foe[b]; h.by = b; h.own = own; if (h.foe >= men && !own) { if (!h.k || w.tick % 300 === 0) w.ev.push({ t: 'cap', id: s.id, team: b, x: s.x, y: s.y }); h.k = Math.min(T, h.k + .5); } else h.k = Math.max(0, h.k - (own ? 2 : .5)); if (h.k >= T) { h.lost = 1; w.ev.push({ t: 'capture', id: s.id, kind: s.kind, team: b, pl: w.teams[b].players[0], from: s.team, x: s.x, y: s.y }); G.beaten(w.teams[s.team], 'hq'); G.check(); } }
  },
  keeps: (w, G, s) => s.kind === 'hq',
  lost: (w, G, T) => T.tickets <= 0 ? 'tickets' : G.stranded(T.i) && !G.m.way.some(o => o.team === T.i) ? 'bases' : '',
  timeUp(w, G) { const T = w.teams.slice().sort((a, b) => b.tickets - a.tickets); G.end(w.rules.front?.even ? Math.ceil(T[0].tickets) > Math.ceil(T[1].tickets) ? T[0].i : -1 : G.m.def, 'time'); },
  head(w, G, team) {
    const m = G.m, foe = w.teams.find(T => T.i !== team)?.i ?? 1, T = w.rules.front?.hq?.time || 180, h = m.hq.find(h => !h.lost && h.k > 0), H = { a: Math.ceil(w.teams[team]?.tickets || 0), b: Math.ceil(w.teams[foe]?.tickets || 0), ...(w.rules.limit ? { left: Math.max(0, w.rules.limit * 60 - w.tick / 20) } : {}) }; if (h) { const n = Math.ceil(T - h.k), own = h.team === team; return { ...H, key: own ? 'mode.front.ourhq' : 'mode.front.theirhq', v: { t: clockT(n) }, text: own ? `Enemy at our headquarters, it falls in ${clockT(n)}` : `Their headquarters falls in ${clockT(n)}`, tone: own ? 'bad' : 'good' }; }
    // Men at a headquarters that does not fall yet: what is missing
    const M = w.rules.front?.hq?.men || 3, q = m.hq.find(h => !h.lost && h.foe > 0 && h.team !== team && h.by === team) || m.hq.find(h => !h.lost && h.foe > 0 && h.team === team); if (q) { const own = q.team === team, few = q.foe < M && !q.own; return own ? { ...H, key: 'mode.front.ourhq.near', v: { n: q.foe }, text: `Enemies at our headquarters: ${q.foe}`, tone: 'bad' } : { ...H, key: 'mode.front.theirhq.' + (few ? 'few' : 'held'), v: { n: few ? M - q.foe : q.own || 0 }, text: few ? `Their headquarters: ${M - q.foe} more needed` : `Defenders in their headquarters: ${q.own || 0}`, tone: '' }; }
    const N = this.next(w, G, foe); if (N && !G.flags.some(f => f.fight || f.left)) return { ...H, key: 'mode.front.foes', v: { t: clockT(N.left), n: N.n }, text: `Enemy reinforcements in ${clockT(N.left)}`, tone: '' }; return H;
  },
  cmds: {
    reserve(w, G, c, P) { front.call(w, G, P.i, c.i | 0); },
    startnow(w, G, c, P) { const L = G.m.res[P.team]; while (L.length) front.call(w, G, P.i, 0); }, startwave(w, G, c, P) { front.cmds.startnow(w, G, c, P); },
  },
  check(w, G, bad) { for (const h of G.m.hq) if (!(h.k >= 0)) bad.push('front: hq clock'); },
};
// The units that stand on the field from the first minute: attackers in front of their headquarters, defenders at their flags and in their works
function army(w, G, team, L) {
  const m = G.m, h = home(w, team), f = facing(w, team), c = cos(f), s = sin(f), pls = w.teams[team].players, posts = w.str.filter(q => q.team === team && !q.gone && q.posts?.length && !q.def.base && !q.crew), own = G.flags.filter(q => q.owner === team); let k = 0, n = 0; L.forEach((u, i) => { const pl = pls[i % pls.length], foot = !!SQUADS[u.kind], at = team === m.def && foot && own.length && i % 3 !== 2 ? own[n++ % own.length] : null, v = ((k % 4) - 1.5) * 14, r = 40 + ((k / 4) | 0) * 13; if (!at) k++; const x = at ? at.x + c * 9 + (n % 3 - 1) * 13 * -s : h.x + c * r - s * v, y = at ? at.y + s * 9 + (n % 3 - 1) * 13 * c : h.y + s * r + c * v, q = front.field(w, G, pl, u, x, y, f); if (!q?.isSquad || team !== m.def) return; const p = posts.findIndex(o => len(o.x - q.x, o.y - q.y) < 45); if (p >= 0) w.squads_.give(q, { t: 'man', s: posts.splice(p, 1)[0].id }); });
}
// How well a side has dug in: 1 nests and wire before the headquarters, 2 also trenches, bunkers and works at the flags, 3 also towers, walls, mines and a second line
function fortify(w, G, team, k) {
  if (!k || !w.build.place) return; const B = w.build, pl = w.teams[team].players[0], h = home(w, team), f = facing(w, team), set = (kind, x, y, R = 9, dir = f) => { const p = B.spot ? B.spot(pl, kind, x, y, R, dir, 1) : { x, y, dir }; return p ? B.place(pl, kind, p.x, p.y, p.dir, { done: 1 }) : null; }, at = (o, a, u, v) => [o.x + cos(a) * u - sin(a) * v, o.y + sin(a) * u + cos(a) * v];
  const line = (o, a, u, n, bunker) => { if (k > 1) trench(w, pl, [at(o, a, u, -n * 9), at(o, a, u, 0), at(o, a, u, n * 9)], a); for (let i = 0; i < n; i++) { const v = (i - (n - 1) / 2) * 19, p = at(o, a, u + (k > 1 ? 2.6 : 0), v); set(bunker && i % 2 ? 'bunker' : 'mgnest', p[0], p[1], 7, a); } for (let i = -n; i <= n; i++) { const p = at(o, a, u + 17, i * 7.2); if (i % 3) set('wire', p[0], p[1], 0, a); } };
  line(h, f, 52, 1 + k, k > 1); if (k > 1) for (const q of G.flags) if (q.owner === team) line(q, f, 15, k, k > 2); if (k > 2) { const p = at(h, f, 34, 24), q = at(h, f, 34, -24); set('tower', p[0], p[1], 14); set('dump', q[0], q[1], 14); line(h, f, 96, 3, 1); for (let i = -4; i <= 4; i++) { const m = at(h, f, 124, i * 7.6); set('mines', m[0], m[1], 0); } }
  // a squad for the nests at the headquarters
  const free = w.str.filter(s => s.team === team && !s.gone && s.posts?.length && !s.def.base && !s.crew), n = Math.min(free.length, k); for (let i = 0; i < n; i++) { const s = free[i], p = stand(w, s.x - cos(f) * 6, s.y - sin(f) * 6, INF, 0, 12); if (p) { const q = put(w, pl, 'mg', p[0], p[1], f); if (q) w.squads_.give(q, { t: 'man', s: s.id }); } }
}
void alive;
