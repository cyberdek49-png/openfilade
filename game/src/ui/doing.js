// What a player is doing, in a few words: for the table of players and the names on the large map. Read from the state of the battle, only of those the viewer may see.
//   const D = new Doing(hud); D.read() -> [{ men, veh, x, y, hot, say }] by number of the player, at most once a second        x, y = where most of what he has stands (undefined: he has nothing)        say = 'fights at B', 'to B', 'at B', 'on the move', 'at the base', 'nobody in the field' or ''
import { placeNames } from './places.js';
import { local } from './placewords.js';
import { t } from './text.js';

const NEAR = 110, HOT = 240, len = (a, b) => Math.sqrt(a * a + b * b);
export class Doing {
  constructor(h) { this.h = h; this.at = -1e9; this.L = []; }
  // The name of a place: a flag, else a village, else nothing
  place(x, y) { const w = this.h.w; let b = '', d = NEAR; for (const f of w.game?.flags || []) { const q = len(f.x - x, f.y - y) - (f.r || 0); if (q < d) { d = q; b = f.name; } } if (b) return b; const T = w.map.towns || [], N = this.names ||= placeNames(w.opt?.map || w.map.opt || {}, T.length); T.forEach((v, i) => { const q = len(v.x - x, v.y - y) - (v.r || 0); if (q < d) { d = q; b = local(v.name || N[i + 1] || ''); } }); return b; }
  read() {
    const w = this.h.w; if (w.tick - this.at < 20 && w.tick >= this.at && this.L.length === w.players.length) return this.L; this.at = w.tick; const L = this.L = w.players.map(() => ({ men: 0, veh: 0, U: [] }));
    for (const q of w.squads) if (!q.gone && q.men.length && L[q.pl]) { const o = L[q.pl]; o.men += q.men.length; if (!q.veh) o.U.push([q.x, q.y, q.men.length, w.tick - (q.contact ?? -1e9) < HOT, q.order]); } for (const v of w.veh) if (!v.dead && !v.auto && !v.empty && L[v.pl]) { const o = L[v.pl]; o.veh++; o.U.push([v.x, v.y, 5, w.tick - (v.hitT ?? -1e9) < HOT, v.order]); }
    L.forEach((o, i) => { if (o.U.length) this.sum(o, i); else o.say = t('sb.none'); delete o.U; }); return L;
  }
  // Most of them count, and those in a fight before all others
  sum(o, i) {
    const hot = o.U.filter(u => u[3]), all = hot.length ? hot : o.U, at = new Map(); for (const u of all) { const p = this.place(u[0], u[1]), q = at.get(p) || { p, n: 0, L: [] }; q.n += u[2]; q.L.push(u); at.set(p, q); } const G = [...at.values()].sort((a, b) => b.n - a.n)[0], m = G.L.slice().sort((a, b) => b[2] - a[2])[0]; o.x = m[0]; o.y = m[1]; o.hot = !!hot.length;
    const go = G.L.find(u => u[4] && u[4].x !== undefined && len(u[4].x - u[0], u[4].y - u[1]) > 60)?.[4], to = go && this.place(go.x, go.y), home = this.h.w.str.some(s => s.pl === i && !s.gone && s.def.base && len(s.x - o.x, s.y - o.y) < 90);
    o.say = o.hot ? G.p ? t('sb.fights', { p: G.p }) : t('sb.fight') : go ? to && to !== G.p ? t('sb.goes', { p: to }) : t('sb.moves') : G.p ? t('sb.at', { p: G.p }) : home ? t('sb.home') : '';
  }
}
