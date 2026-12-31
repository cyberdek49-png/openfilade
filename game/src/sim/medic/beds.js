// The medic tent and the aid post below ground: fourteen or eight beds, half a minute in one of them makes a man whole again. Also the way of a single man back to his squad, and the orders that have to do with wounded.
// Part of the class Medical (sim/medical.js), which also lists the fields and events.
import { LAYOUT } from '../structure.js';
import { INF } from '../nav.js';
import { atan2, cos, sin, len, PI } from '../gmath.js';
const DT = .05, HEAL = 30, NEAR = 40, CALM = 160; // seconds in bed for a man at death's door; an idle squad sends its hurt men to a tent within this many metres; ticks without contact
const hurt = s => s.hp < 90 || s.limp > 0 || s.cut > 0;

export const BEDS = {
  works_(s) { return s && !s.gone && s.built >= 1 && !!s.beds; },
  // Best tent (or aid post: under = 1) of a team near a point: one with a free bed comes first
  tentNear(team, x, y, R = 1e9, under = 0) { let b = null, bd = R; for (const s of this.w.str) { if (s.team !== team || !this.works_(s) || !!s.def.under !== !!under) continue; const d = len(s.x - x, s.y - y) + (s.beds.includes(0) ? 0 : 60); if (d < bd) { bd = d; b = s; } } return b; },
  bed(p, s) {
    const w = this.w, i = this.works_(s) ? s.beds.indexOf(0) : -1; if (i < 0) return false; if (p.mode === 1) this.lift(p); w.nav.cancel(p); if (!p.state) w.squads_.leavePost(p); this.hands(p); s.beds[i] = p.id; p.bed = i; p.tent = s.id; p.by = p.lit = p.helper = 0; p.drag = 0; p.act = p.task = p.goal = null; p.legs.length = 0; p.away = 0; p.tgt = 0; p.burst = 0; p.spd = 0; const b = LAYOUT[s.kind].beds[i], [x, y] = s.world(b[0], b[1]); p.healT = p.state ? HEAL : Math.max(p.limp || p.cut ? 12 : 3, (100 - p.hp) / 100 * HEAL); p.need = p.state ? 5 : 0; p.cut = 0;
    if (s.def.under) { p.tn = null; p.x = x; p.y = y; } else { p.mode = 5; p.x = x; p.y = y; p.h = w.map.hAt(s.x, s.y); p.inT = false; } w.moved(p); p.dir = p.aim = s.dir + (b[1] < 0 ? PI / 2 : -PI / 2); w.ev.push({ t: 'bed', id: p.id, at: s.id }); return true;
  },
  // Out of bed. early = 1: his squad has another order, he goes as he is
  discharge(p, early = 0) {
    const w = this.w, s = w.byId.get(p.tent); if (s?.beds && s.beds[p.bed] === p.id) s.beds[p.bed] = 0; p.tent = 0; p.bed = -1; p.healT = 0; if (!early) { p.state = 0; p.hp = 100; p.limp = 0; p.band = 0; p.bnd = 0; p.cut = 0; p.need = 0; p.careT = 0; p.bleed = 0; p.supp = 0; p.stance = 0; w.ev.push({ t: 'healed', id: p.id, at: s?.id || 0, x: p.x, y: p.y }); } p.cutT = Math.max(p.cutT ?? -999, p.hitT); if (p.mode === 4) return; p.mode = 0; p.b = -1; p.inT = false; if (s) { let [x, y] = s.at('door'); x += s.c * .4 - s.s * (p.id % 3 - 1) * .7; y += s.s * .4 + s.c * (p.id % 3 - 1) * .7; if (!w.squads_.free(x, y)) { const q = w.nav.nearest(x, y, INF, 0, 8); if (q >= 0) [x, y] = w.nav.pt(q, INF); } p.x = p.px = x; p.y = p.py = y; p.h = p.ph = w.floorAt(x, y); w.moved(p); p.dir = p.aim = s.dir; }
    p.next = Math.max(w.tick + 6, p.disarmed ? 1e9 : 0); if (!early) this.rejoin(p);
  },
  // Every tick: who lies in bed gets better; whose squad has marched off gets up; a tent that is gone spares nobody
  stepBeds() {
    const w = this.w, t = w.tick; for (const p of w.sol) {
      if (!p.tent || p.state > 1) continue; const s = w.byId.get(p.tent); if (!s || s.gone) { if (p.mode === 5) { p.tent = 0; this.lay(p); if (p.state) p.bleed = Math.max(4, p.bleed - 20); else { p.goal = w.squads_.here(p, p.dir); w.combat.hurt(p, 15 + w.rng.f() * 45, null, 'collapse'); } } p.tent = 0; continue; } if (p.state) continue; // the clock of the badly wounded runs in held()
      if (p.legs.length || p.mode === 4 && (p.tn || p.act)) { const L = p.legs, g = p.goal; if (p.mode === 4) { if (s.beds[p.bed] === p.id) s.beds[p.bed] = 0; p.tent = 0; continue; } this.discharge(p, 1); p.legs = L; p.goal = g; continue; } if (p.mode === 5) p.supp = 0; p.healT -= DT; if (p.healT <= 0) { this.discharge(p); continue; } p.hp += (100 - p.hp) * Math.min(1, DT / (p.healT + DT));
    }
    if (t % 40 === 9) for (const s of w.str) if (s.beds) for (let i = 0; i < s.beds.length; i++) { const p = s.beds[i] && w.byId.get(s.beds[i]); if (s.beds[i] && (!p || p.tent !== s.id || p.state > 1)) s.beds[i] = 0; }
  },
  // Nothing to do and a tent close by: the hurt men go there one by one
  restUp(sq, men) {
    const w = this.w, t = w.tick; if (t - sq.contact < CALM || t < (sq.bedT || 0) || !men.some(hurt)) return; sq.bedT = t + 40; for (const s of men) { if (!hurt(s) || s.task || s.act || s.away || s.tent || s.mode > 1 && s.mode !== 4 || s.legs.length || s.tn || s.w0 || s.post?.gun) continue; const T = this.tentNear(sq.team, s.x, s.y, NEAR, s.mode === 4); if (!T || !T.beds.includes(0)) continue; if (s.mode === 4 && !w.tunnels.path(w.tunnels.cell(s.x, s.y), w.tunnels.cell(T.x, T.y))) continue; s.keepGoal = s.goal; s.task = { k: 'heal', s: T.id, n: 0, t0: t }; this.toBed(s, s.task); }
  },
  toBed(s, T) {
    const w = this.w, t = w.tick, A = w.byId.get(T.s), stop = () => { s.task = null; s.tn = null; if (s.mode !== 4) this.back(s); }; if (!this.works_(A) || t - s.sq.contact < 60 || t - T.t0 > 2400) { stop(); return; } if (s.act) return; if (s.mode === 4) { if (len(s.x - A.x, s.y - A.y) < 3.4) { if (!this.bed(s, A)) stop(); return; } if (!s.tn) { if (T.n++ > 3 || !w.tunnels.walkTo(s, w.tunnels.cell(A.x, A.y))) stop(); } return; }
    const [x, y] = A.at('door'), d = len(s.x - x, s.y - y); if (d < 2.3 && s.mode === 0) { const k = s.keepGoal; if (this.bed(s, A)) s.keepGoal = k; else if (!s.legs.length && !s.goal) s.goal = w.squads_.here(s, A.dir); return; } if (s.legs.length || w.nav.pending(s)) return; if (T.n++ > 5) { stop(); return; } w.squads_.send(s, { x, y, dir: A.dir + PI, cover: 0 });
  },
  // --- orders --------------------------------------------------------------------------------------------------------
  healOrder(sq, o) {
    const w = this.w, s = w.byId.get(o.s) || this.tentNear(sq.team, o.x ?? sq.x, o.y ?? sq.y); if (!this.works_(s) || s.team !== sq.team) { sq.order = null; w.note(sq.pl, 'notent', sq); return; } if (s.def.under) { w.squads_.start(sq, { t: 'tunnel', s: s.id }); return; } if (!sq.fit.some(hurt)) { sq.order = null; w.note(sq.pl, 'healthy', sq); for (const m of sq.fit) m.goal = w.squads_.here(m, sq.dir); return; }
    o.live = 1; o.s = s.id; const [x, y] = s.at('door'), men = sq.fit.filter(m => m.mode !== 5); w.squads_.march(sq, x + s.c * 7, y + s.s * 7, s.dir, men);
  },
  healTick(sq, o) {
    const w = this.w, s = w.byId.get(o.s), L = sq.fit; if (!this.works_(s)) { sq.order = null; return; } const [x, y] = s.at('door'); let left = 0; for (const m of L) { if (m.tent) { left++; continue; } if (!hurt(m)) continue; left++; if (m.task || m.act || m.away || m.mode > 1 || w.nav.pending(m) || sq.mv || len(m.x - x, m.y - y) > 26) continue; m.legs.length = 0; m.keepGoal = m.goal; m.task = { k: 'heal', s: s.id, n: 0, t0: w.tick }; this.toBed(m, m.task); } if (left || L.some(m => m.legs.length)) return; sq.order = null; sq.dir = s.dir; if (sq.queue.length) w.squads_.start(sq, sq.queue.shift()); else w.ev.push({ t: 'say', k: 'healed', sq: sq.id });
  },
  // Somebody was told to help this man: a squad sends its best one (or walks there), an ambulance drives there. near: only if he is not far off, nobody walks there
  aid(u, p, near = 0) {
    const w = this.w, t = w.tick; if (!u || !p || p.state !== 1 || p.team !== u.team) return; if (u.isVeh) { if (u.kind === 'ambulance' && u.amb && !u.dead) { p.want = u.id; p.wantT = t + 1600; p.noAmb = 0; u.amb.want = p.id; u.order = null; u.queue.length = 0; } return; } if (u.veh || p.mode === 2 || p.mode === 5) return; const men = u.fit.filter(s => !s.away), b = this.pick(p, u, men, 1), h = p.helper ? w.byId.get(p.helper) : null; if (h && !h.state && h.sq === u) return; const far = !!b && len(b.x - p.x, b.y - p.y) > 70; if (far && near) return; p.want = u.id; p.wantT = t + 1200; p.noWay = 0; if (!b) return;
    if (far) { w.squads_.give(u, { t: 'move', x: p.x, y: p.y }); return; } if (h && !h.state && h.task?.id === p.id && h.act?.k !== 'revive') this.quit(h, p); if (p.helper) return; this.sendTo(b, p); if (b.task) b.task.own = 1;
  },

  // --- the way back --------------------------------------------------------------------------------------------------
  // To his comrades: a place beside them if they are near, else he follows them
  rejoin(s) {
    const w = this.w, q = s.sq, S = w.squads_; s.away = 0; if (s.state || s.mode > 1 || !q || q.veh) return; const A = this.lead(q, s); if (!A) { if (!s.goal || !s.legs.length) s.goal = S.here(s, q.dir); return; } const g = s.keepGoal; if (g && !q.order && !q.moving && len(g.x - s.x, g.y - s.y) < 60) { this.back(s); return; } s.keepGoal = null; if (q.order && q.order.t !== 'heal' && q.order.t !== 'tend' || q.moving || len(A.x - s.x, A.y - s.y) > 18 || A.mode > 1) { s.away = 1; if (!s.legs.length) s.goal = S.here(s, s.dir); return; } this.slot(s, q, A);
  },
  lead(q, s) { return q.men.find(m => m !== s && !m.state && !m.away && m.mode < 2) || q.men.find(m => m !== s && !m.state && !m.away && m.mode !== 5) || null; },
  slot(s, q, A) { const w = this.w; if (A.mode === 1) { const b = w.grid.buildings[A.b], C = 3.6, u0 = b.local(A.x, A.y), i = Math.floor(u0[0] / C), j = Math.floor(u0[1] / C), u = (i + .5) * C + (s.id % 3 - 1) * .8, v = (j + .5) * C + (s.id % 2 ? .8 : -.8), [x, y] = b.world(u, v); if (!this.into(s, b, { x, y, dir: A.goal?.dir ?? q.dir, kind: 'room', cover: 0, b0: A.b, fl: A.fl, u, v, ci: i, cj: j })) s.goal = w.squads_.here(s, q.dir); return; } w.squads_.send(s, w.squads_.slots(q.x, q.y, q.dir, [s], { R: 13 })[0]); },
  follow(q, s) {
    const w = this.w; if (s.mode > 1) { if (s.mode !== 5) s.away = 0; return; } const A = this.lead(q, s); if (!A) { s.away = 0; return; } if (s.act || s.task || w.nav.pending(s)) return; const d = len(A.x - s.x, A.y - s.y); if (A.mode === 2 || A.mode === 3) return; /* they ride: he waits until they get off */ if (A.mode === 4) { const T = w.tunnels, h = T.hatches(T.cell(A.x, A.y)).sort((a, b) => len(a.x - s.x, a.y - s.y) - len(b.x - s.x, b.y - s.y) || a.id - b.id)[0]; if (!h) return; if (len(h.x - s.x, h.y - s.y) < 3 && s.mode === 0) { s.legs.length = 0; s.away = 0; s.act = { k: 'hatch', h: h.id, keep: 1, n: 0 }; s.actT = 9; } else if (!s.legs.length) w.squads_.send(s, { x: h.x, y: h.y + .9, dir: 0, cover: 0 }); return; }
    if (d < 14 && !(A.mode === 1 && (s.mode !== 1 || s.b !== A.b) && q.moving)) { s.away = 0; if (!q.order && !q.moving) this.slot(s, q, A); else if (!s.legs.length && !q.mv /* the way for all of them is being looked for, he has his place at the end of it */) s.goal = w.squads_.here(s, q.dir); return; } const g = s.goal, o = q.order; if (s.legs.length && g && (len(g.x - A.x, g.y - A.y) < 22 || o && o.x !== undefined && len(g.x - o.x, g.y - o.y) < 24)) return; // he is already on his way to them or to where they are going
     const a = atan2(s.y - A.y, s.x - A.x); let x = A.x + cos(a) * 4, y = A.y + sin(a) * 4; if (!w.squads_.free(x, y)) { const c = w.nav.nearest(x, y, INF, 0, 10); if (c < 0) return; [x, y] = w.nav.pt(c, INF); } w.squads_.send(s, { x, y, dir: a + PI, cover: 0 });
  },
};
