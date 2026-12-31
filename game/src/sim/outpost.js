// The people of an outpost. It comes with two gunners and an observer; whoever falls is replaced for money, and more can be ordered for it: a medic and up to three runners.
// Part of the class Build (sim/build.js).
//   COMMAND train {kind, at: outpost}    kinds opgunner (2), opwatch (1), opmedic (1), runner (3, sim/supply.js)      staff(s, kind) -> {n: there are or on order, max}
//   s.crew = number of the squad of kind 'outpostcrew' that belongs to it (q.home = outpost). Led away by the player they are soldiers like others and the places are free again
import { SQUADS } from './data/units.js';
import { INF } from './nav.js';
import { len } from './gmath.js';
const NEAR = 30, EMPTY = 60, HOT = 60, armed = m => !!(m.goal?.ref?.gun || m.post?.ref?.gun); // metres from the outpost within which the crew counts as its crew; ticks a gun stands empty until somebody else takes it; ticks without fire before anybody changes places; does this man have one of its guns, or is he on his way to one?

export const OUTPOST = {
  crewIn(s) { const w = this.w, [x, y] = s.at('door'), q = w.squads_.create(s.pl, 'outpostcrew', x, y, { dir: s.dir, spread: 1.2 }); q.home = s.id; s.crew = q.id; s.crewed = 1; w.squads_.give(q, { t: 'man', s: s.id }); },
  crewOf(s) { const q = s.crew ? this.w.byId.get(s.crew) : null; return q && !q.gone && q.men.length && len(q.x - s.x, q.y - s.y) < NEAR ? q : null; },
  staff(s, kind) {
    const D = SQUADS[kind]; if (kind === 'runner') return { n: this.w.training.runners(s), max: this.w.training.RUNNERS }; if (!D?.post) return { n: 0, max: 0 }; let n = 0; const q = this.crewOf(s); if (q) for (const m of q.men) if (m.role === D.roles[0]) n++; for (const e of s.q) if (e.kind === kind) n++; return { n, max: D.post };
  },
  // A new man comes up the trench and joins the others
  hire(s, kind) {
    const w = this.w, S = w.squads_, q = this.crewOf(s); let [x, y] = s.at('door'); if (!S.free(x, y)) { const c = w.nav.nearest(x, y, INF, 0, 8); if (c >= 0) [x, y] = w.nav.pt(c, INF); } const n = S.create(s.pl, 'outpostcrew', x, y, { dir: s.dir, roles: SQUADS[kind].roles, spread: .6 });
    if (!q) { n.home = s.id; s.crew = n.id; s.crewed = 1; S.give(n, { t: 'man', s: s.id }); return n; } const m = n.men[0]; n.men = []; n.gone = 1; w.nav.cancel(n); m.sq = q; q.men.push(m); q.n0 = Math.max(q.n0, q.men.length); this.toPost(s, m); return q;
  },
  // To the place of his trade: gunners at the guns (whoever helped out there makes room), the others at the edge, the observer in front
  toPost(s, m) {
    const w = this.w, B = w.byId, at = p => p.by >= 0 ? B.get(p.by) : null, free = p => { const o = at(p); return !o || !!o.state; }, P = s.posts, go = (o, p) => { w.squads_.send(o, { x: p.x, y: p.y, dir: p.dir, cover: p.cover || .9, step: p.step ?? 1, kind: 'post', ref: p, st: s.id }); p.by = o.id; }, edge = o => { let b = null, bd = 1e9; for (const p of P) { if (p.gun || !free(p)) continue; const d = len(p.x - o.x, p.y - o.y) - (o.role === 'observer' ? 9 * (s.local(p.x, p.y)[0] > 1 ? 1 : 0) : 0); if (d < bd) { bd = d; b = p; } } return b; };
    if (m.role === 'gunner') { let p = P.find(p => p.gun && free(p)); if (!p) { p = P.find(p => p.gun && at(p).sq === m.sq && at(p).role !== 'gunner'); if (p) { const o = at(p), e = edge(o); if (e) go(o, e); else w.squads_.leavePost(o); } } if (p) { go(m, p); return; } } const p = edge(m); if (p) go(m, p); else if (!m.goal) m.goal = w.squads_.here(m, s.dir);
  },
  // Twice a second: an empty gun is taken by whoever can be spared, and a gunner who is well again gets his gun back
  staffing() {
    const w = this.w, t = w.tick; for (const s of w.str) {
      if (!s.crew || s.gone || s.built < 1 || !s.posts.length) continue; const q = this.crewOf(s); if (!q || q.order && q.order.t !== 'man' || q.moving || q.queue.length || t - q.under < HOT) continue; const idle = m => !m.state && m.mode === 0 && !m.task && !m.act && !m.away && !m.lift && !m.legs.length && !w.nav.pending(m) && len(m.x - s.x, m.y - s.y) < NEAR, on = p => { const o = p.by >= 0 ? w.byId.get(p.by) : null; return o && !o.state ? o : null; };
      const G = q.men.find(m => m.role === 'gunner' && idle(m) && !armed(m)); if (G && s.posts.some(p => p.gun && on(p)?.role !== 'gunner' && (!on(p) || on(p).sq === q))) { s.gunT = 0; this.toPost(s, G); continue; }
      const e = s.posts.find(p => p.gun && !on(p)); if (!e) { s.gunT = 0; continue; } if (!s.gunT) { s.gunT = t; continue; } if (t - s.gunT < EMPTY) continue; s.gunT = 0; const m = q.men.find(m => m.role === 'observer' && idle(m) && !armed(m)) || q.men.find(m => m.role === 'medic' && idle(m) && !armed(m)); if (!m) continue; w.squads_.send(m, { x: e.x, y: e.y, dir: e.dir, cover: e.cover || .9, step: e.step ?? 1, kind: 'post', ref: e, st: s.id }); e.by = m.id;
    }
  },
};
