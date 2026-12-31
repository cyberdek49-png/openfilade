// What comrades do for a wounded man, without being told: wait for the first shock to pass, cover the place with smoke or fire, one man runs, drags him behind something, kneels down and treats him. If the runner is hit nobody goes again: a rope is thrown and two men haul him in.
// Part of the class Medical (sim/medical.js), which also lists the fields and events.
import { ROLES } from '../data/units.js';
import { INF } from '../nav.js';
import { F_INF, F_DEEP, F_WIRE, F_BLD, F_WATER } from '../grid.js';
import { TILE } from '../mapgen.js';
import { clamp, cos, sin, atan2, len, turn, PI } from '../gmath.js';
const DT = .05, REVIVE = 11.5, REVIVE_MEDIC = 6; // the same numbers as in medical.js (importing them from there would be a circle)
const OWN = 36, OTHER = 14, MEDOWN = 80, MED = 61.5; // how far a man goes for one of his own squad, for a stranger; a medic for both
const DRAG = .55, GRIP = .98, HAUL = 1.1, SHOCK = 50, SCREEN = 60, COVER = 90, SHY = 400; // m/s along the ground; distance of the two while dragging, at the rope; ticks: before anybody moves, until smoke stands, of covering fire without smoke, nobody goes after a runner was hit
const CREEP = [.85, .55, .3], WAKE = 50, AGAIN = 220, PULL = .28, FAR = 9, HOME = 13; // how likely he has the strength (first wound, second, later); ticks until he comes to, until he tries again; metres per second; metres to a place that hides him; to the ambulance a medic belongs to
const NX = [1, 1, 0, -1, -1, -1, 0, 1], NY = [0, 1, 1, 1, 0, -1, -1, -1];
const LOW = 12; // decimetres: a wall of this height is no obstacle for a man on a rope
const WIND = 1.5, FLY = .7, TAUT = .9; // seconds: the coil leaves his hand, is in the air, he has got hold of it and the rope is tight
const work = s => s.task?.k === 'work';
const BESIDE = 12, GOES = new Set(['move', 'attack', 'assault', 'garrison', 'man', 'secure', 'clear', 'breach']); // metres; orders that lead away

export const RESCUE = {
  // Called by squad.js every 8 ticks for every squad. men = those who are with it
  squad(sq, men) {
    const w = this.w; if (sq.veh) return; if (sq.kind === 'crew') for (const s of men) if (s.cross) this.back2arms(s); const bearers = sq.kind === 'medevac'; let rope = 0;
    for (const s of sq.men) { if (s.state || s.hand) continue; if (bearers && !s.disarmed) { s.disarmed = 1; s.next = 1e9; s.tgt = 0; } if (s.goal?.then) this.atDoor(s); if (s.away) this.follow(sq, s); this.wounds(sq, s); const T = s.task; if (!T) { if (s.carry || s.bear) this.hands(s); continue; } if (T.k === 'revive') { this.rescue(s, T); if (T.st === 'rope') rope = 1; } else if (T.k === 'haul') this.second(s, T); else if (T.k === 'heal') this.toBed(s, T); }
    if (rope) { let n = 0; for (const s of men) if (n < 2 && !s.task && !s.act && (s.cover || s.post) && s.supp < .8 && s.mode < 2) { s.up = true; s.pk = Math.max(s.pk, 1.2); n++; } } // the others rise and shoot while two men stand at the rope
    if (bearers || sq.order?.t === 'retreat') return; const D = w.downs[sq.team]; for (const p of D) if (!p.helper && p.mode !== 2 && p.mode !== 3 && p.mode !== 5) this.assign(p, sq, men); if (!sq.order && !sq.moving) this.restUp(sq, men);
  },
  // ORDER tend {then, who, T}: a squad that stands is sent away while one of its own lies within twelve metres and nobody can shoot at whoever kneels beside him. First he is dressed, then they go, and he goes with them. The next click, a double click and a retreat mean: now
  tend(sq, o) {
    const w = this.w, t = w.tick; if (sq.order || sq.low || o.run || !GOES.has(o.t)) return false; const men = sq.fit; if (men.filter(s => s.legs.length && !s.task).length * 2 > men.length) return false; const p = sq.men.find(p => p.state === 1 && p.mode < 2 && !p.hot && !(t < p.noWay) && men.some(s => len(s.x - p.x, s.y - p.y) < BESIDE)); if (!p) return false;
    if (!p.helper) this.aid(sq, p, 1); /* never with a walk: that would be a new order, and the way back to here */ if (!p.helper) return false; if (!o.told) w.note(sq.pl, 'tend', sq); sq.order = { ...o, t: 'tend', then: { ...o, told: 1 }, who: p.id, T: t + 640 }; return true;
  },
  tendTick(sq, o, men) {
    const w = this.w, t = w.tick, p = w.byId.get(o.who); if (p && t < o.T) { if (p.state === 1 && p.mode < 2 && !p.hot) { if (!p.helper) this.aid(sq, p, 1); if (p.helper) return; } else if (!p.state && (p.act?.k === 'pulledup' || men.some(s => s.act?.k === 'helpup' && s.act.id === p.id))) return; }
    sq.order = null; if (!(t < o.T && this.tend(sq, o.then))) w.squads_.start(sq, o.then);
  },
  // Does this squad do something for p now?
  assign(p, sq, men) {
    const w = this.w, t = w.tick, own = p.sq === sq; if (Math.abs(p.x - sq.x) > 130 || Math.abs(p.y - sq.y) > 130 || p.hot === 2 || t < p.noWay || p.want && p.want !== sq.id && t < p.wantT) return;
    if (p.hot) { // whoever goes there is shot at
      if (!own || t - p.downT < SHOCK) return; if (t < p.noGo || p.smk && t > p.smk && !p.smN) { if (this.throwRope(p, sq, men)) return; if (t < p.noGo) return; }
      if (!p.smk || t > p.smk + 160 && p.smN && p.smN < 3) { const k = this.screen(p, sq, men); if (k) p.smN = (p.smN || 0) + 1; if (k || !p.smk) p.smk = t + (k ? SCREEN : COVER); } if (t < p.smk) return; if (this.throwRope(p, sq, men)) return;
      let bold = .035; for (const s of men) bold = Math.max(bold, .035 + .03 * s.rank); if (t - sq.born > 6000) bold += .02; if (sq.leadOk) bold += .015; if (w.rng.f() > bold * (1 - sq.supp)) return; // men under fire hesitate; old squads less than new ones
    } else if (t - p.downT < 20) return;
    const b = this.pick(p, sq, men); if (b) this.sendTo(b, p);
  },
  // Who goes? The nearest one who can be spared, medics first
  pick(p, sq, men, force = 0) {
    const w = this.w, t = w.tick, own = p.sq === sq || force, fight = t - sq.contact < 100; let b = null, bd = 1e9, busy = 0; for (const s of men) if (s.task?.k === 'revive' || s.task?.k === 'haul') busy++; if (!force && busy >= Math.max(1, Math.ceil(men.length / 3))) return null;
    for (const s of men) {
      if (s.task && !work(s) || s.act && !work(s) && !(force && s.act.k === 'bandage') || s.dash && !force || s.away || s.mode === 2 || s.mode === 3 || s.mode === 5 || (s.mode === 4) !== (p.mode === 4) || s.post?.gun || s.w0 || s.lift || s.id === p.id) continue; const med = !!ROLES[s.role].heal, d = len(p.x - s.x, p.y - s.y); if (!force) { if (d > (med ? own ? MEDOWN : MED : own ? OWN : OTHER)) continue; if (s.supp > (p.hot ? .35 : .5) + .06 * s.rank || s.hp < 25) continue; if (p.mode === 1 && (s.mode !== 1 || s.b !== p.b) && (!own && !med || d > 32)) continue; if (!med && (s.w[0].W.setup && men.length > 1 && (fight || men.some(o => o !== s && !o.w[0].W.setup && !o.task)) || men.length < 3 && fight && sq.supp > .25)) continue; } /* the gun stays manned */
      const k = d * (med ? .4 : 1) + s.supp * 18 - s.rank * 2 + (s.w[0].W.setup ? 25 : 0); if (k < bd) { bd = k; b = s; }
    } return b;
  },
  sendTo(s, p) { const w = this.w; if (work(s)) w.works.free(s); s.keepGoal = s.goal; s.act = null; s.task = { k: 'revive', id: p.id, st: 'go', t0: w.tick, t1: w.tick, n: 0 }; p.helper = s.id; p.need = 2; this.goTo(s, p); },
  // To the side of the wounded man from which he comes. Also into houses and through tunnels
  goTo(s, p) {
    const w = this.w; if (s.task) s.task.t1 = w.tick; if (p.mode === 4) { w.tunnels.walkTo(s, w.tunnels.cell(p.x, p.y), p.x + .7, p.y, 0); return; }
    if (p.mode === 1) { const b = w.grid.buildings[p.b], C = 3.6, [u, v] = b.local(p.x, p.y), ci = clamp(Math.floor(u / C), 0, b.cw - 1), cj = clamp(Math.floor(v / C), 0, b.cd - 1); if (!this.into(s, b, { x: p.x, y: p.y, dir: 0, kind: 'room', cover: 0, b0: p.b, fl: p.fl, u: clamp(u + (u - ci * C > C / 2 ? -.8 : .8), ci * C + .4, ci * C + C - .4), v, ci, cj })) { p.noWay = w.tick + 300; this.quit(s, p); } return; }
    const a = atan2(s.y - p.y, s.x - p.x); let x = p.x, y = p.y; for (const k of [0, .8, -.8, 1.6, -1.6, 2.4, -2.4, PI]) { x = p.x + cos(a + k) * .85; y = p.y + sin(a + k) * .85; if (w.squads_.free(x, y)) break; } w.squads_.send(s, { x, y, dir: a + PI, cover: 0 }, p.hot || w.tick - s.sq.contact < 200 ? 1 : 0);
  },
  // Into a house: to the nearest door first, the rooms begin there (atDoor)
  into(s, b, g) {
    const w = this.w; if (!b || b.dead) return false; if (s.mode === 1 && s.b === b.id) { w.squads_.send(s, g); return s.legs.length > 0; } let d = null, bd = 1e9; for (const k of b.doors) { const m = len(k.x - s.x, k.y - s.y) + len(k.x - g.x, k.y - g.y); if (m < bd && w.squads_.free(k.x, k.y) && b.route(k.i, k.j, 0, g.ci, g.cj, g.fl)) { bd = m; d = k; } } if (!d) return false; w.squads_.send(s, { x: d.x, y: d.y, dir: atan2(b.y - d.y, b.x - d.x), cover: 0, then: g }, s.dash); return true;
  },
  atDoor(s) { const w = this.w, G = s.goal, g = G.then; if (s.mode !== 0 || s.legs.length || s.act || w.nav.pending(s)) return; const b = w.grid.buildings[g.b0]; s.goal = w.squads_.here(s, s.dir); if (!b || b.dead || len(G.x - s.x, G.y - s.y) > 2.2) return; let d = b.doors[0]; for (const k of b.doors) if (len(k.x - s.x, k.y - s.y) < len(d.x - s.x, d.y - s.y)) d = k; const l = w.squads_.inLeg(b, d, g); if (l) { s.goal = g; s.legs = [l]; } },

  // --- one man on his way and at work --------------------------------------------------------------------------------
  rescue(s, T) {
    const w = this.w, t = w.tick, p = w.byId.get(T.id); if (!p || p.state !== 1 || p.helper !== s.id || p.mode === 2 || p.mode === 5) { this.quit(s, p); return; }
    if (T.st === 'go') {
      if (s.act) return; if (p.hot === 2 && !T.own || p.hot && s.hitT > T.t0) { if (s.hitT > T.t0) p.noGo = t + SHY; this.quit(s, p, 1); return; } // hit on the way, or the enemy stands beside him: back, and nobody goes again for a while
      if (len(p.x - s.x, p.y - s.y) < 1.9 && s.mode === p.mode && (s.mode !== 1 || s.fl === p.fl)) { s.legs.length = 0; w.nav.cancel(s); s.tn = null; s.dash = 0; this.reach(s, p, T); return; } if (s.legs.length || s.tn || w.nav.pending(s) || s.goal?.then) { const g = s.goal?.then || s.goal; if (g && p.mode !== 4 && len(g.x - p.x, g.y - p.y) > 3 && t - T.t1 > 30) this.goTo(s, p); return; }
      if (t - T.t1 < 16) return; if (++T.n > 6 || t - T.t0 > 1200) { p.noWay = t + 300; this.quit(s, p); return; } this.goTo(s, p);
    } else if (T.st === 'cover') { if (s.act || s.legs.length || w.nav.pending(s)) { if (t - T.t0 > 300) this.quit(s, p); return; } if (len(s.x - T.x, s.y - T.y) > 2.4 || !p.hot) { if (!p.hot) { T.st = 'go'; this.goTo(s, p); } else this.quit(s, p); return; } s.goal = { x: s.x, y: s.y, dir: atan2(p.ty - s.y, p.tx - s.x), cover: .8 }; s.cover = .8; this.cast(s, p, T); }
    else if (!s.act) this.quit(s, p);
  },
  // Beside him. In the open and with the enemy about he is first dragged behind something
  reach(s, p, T) {
    const w = this.w, t = w.tick; if (p.mode === 0 && (p.hot || t - s.sq.contact < 200 || t - p.fireT < 160) && !w.earth.inside(p.x, p.y)) { const q = this.refuge(p.x, p.y, FAR, p.tx, p.ty); if (q && (q.length > 2 || len(q[0] - p.x, q[1] - p.y) > 1)) { T.st = 'drag'; s.act = { k: 'drag', id: p.id, x: q[0], y: q[1], way: q.slice(2), on: 0, keep: 1 }; s.actT = 99; w.ev.push({ t: 'drag', id: p.id, by: s.id }); return; } } this.care(s, p, T);
  },
  care(s, p, T) { const w = this.w; T.st = 'care'; s.carry = 0; s.act = { k: 'revive', id: p.id, keep: 1 }; s.actT = ROLES[s.role].heal ? REVIVE_MEDIC : REVIVE; w.ev.push({ t: 'say', k: 'treat', id: s.id }, { t: 'care', id: p.id, by: s.id, x: p.x, y: p.y, z: p.h, snd: 'bandage' }); },
  a_revive(s, A) {
    const w = this.w, p = w.byId.get(A.id); if (!p || p.state !== 1 || p.mode === 5 || p.mode === 2 || len(p.x - s.x, p.y - s.y) > 2.6 || s.supp > .93 || p.hot === 2 && !s.task?.own || p.hot && w.tick - s.hitT < 3) { if (p && p.hot && w.tick - s.hitT < 3) p.noGo = w.tick + SHY; this.quit(s, p, 1); return false; } s.spd = 0; s.stance = 1; s.up = true; s.dir = s.aim = atan2(p.y - s.y, p.x - s.x); if (s.actT > 0) return true;
    s.act = null; s.task = null; this.up(p, s); return s.act !== null;
  },
  // Backwards, his hands under the arms of the wounded man. (A.x, A.y) = the place behind cover, or the next corner on the way to it (A.way)
  a_drag(s, A) {
    const w = this.w, p = w.byId.get(A.id); if (!p || p.state !== 1 || p.mode !== 0 || s.supp > .96) { this.quit(s, p); return false; } const dx = A.x - p.x, dy = A.y - p.y, d = len(dx, dy), ux = dx / (d || 1), uy = dy / (d || 1), hx = p.x + ux * GRIP, hy = p.y + uy * GRIP; s.stance = 1; s.up = true;
    if (d < .3 && A.way?.length) { A.x = A.way[0]; A.y = A.way[1]; A.way = A.way.slice(2); A.on = 0; A.t = 0; return true; } // round the corner
    if (d < .3 || A.on && !w.squads_.free(hx, hy)) { s.carry = 0; p.drag = 0; if (s.task) this.care(s, p, s.task); return !!s.task; }
    if (!A.on) { const ex = hx - s.x, ey = hy - s.y, e = len(ex, ey), k = Math.min(e, 1.7 * DT); if (e > .12 && (A.t = (A.t || 0) + DT) < 2.5) { s.x += ex / e * k; s.y += ey / e * k; s.spd = 1.7; s.dir = s.aim = turn(s.dir, atan2(p.y - s.y, p.x - s.x), .3); return true; } A.on = 1; }
    const k = Math.min(d, DRAG * (s.hp < 50 ? .75 : 1) * DT); p.x += ux * k; p.y += uy * k; s.x = p.x + ux * GRIP; s.y = p.y + uy * GRIP; s.dir = s.aim = p.dir = atan2(-uy, -ux); p.drag = 1; p.dragT = w.tick; s.carry = 'drag'; s.spd = DRAG; return true;
  },
  // "You good?" He pulls him up by the hand.
  a_helpup(s, A) { const p = this.w.byId.get(A.id); A.t += DT; s.spd = 0; s.stance = 0; if (!p || p.state || p.act?.k !== 'pulledup' || s.supp > .5 || A.t >= 2.4) { this.back(s); return false; } return true; },
  a_pulledup(p, A) { const w = this.w, s = w.byId.get(A.by); A.t += DT; if (!s || s.state || p.supp > .7 || A.t >= 2.4) { p.stance = A.t >= 2.4 ? 0 : 2; this.rejoin(p); return false; } const x = s.x + cos(s.dir) * .95, y = s.y + sin(s.dir) * .95, dx = x - p.x, dy = y - p.y, d = len(dx, dy), k = Math.min(d, 1.4 * DT); if (d > .02 && w.squads_.free(x, y)) { p.x += dx / d * k; p.y += dy / d * k; } p.spd = 0; p.stance = 1; p.dir = p.aim = turn(p.dir, s.dir + PI, .35); return true; },
  // He gives up or has finished. run = 1: back into cover at once
  quit(s, p, run = 0) { s.task = null; s.act = null; this.hands(s); s.dash = 0; if (p) { if (p.helper === s.id) p.helper = 0; if (p.drag) this.letGo(p); } this.back(s, run); },
  // Nobody pulls him any more. If that happens on top of a sandbag wall he slides down
  letGo(p) { const w = this.w; p.drag = 0; p.act = null; if (p.mode === 0 && !w.squads_.free(p.x, p.y)) { const c = w.nav.nearest(p.x, p.y, INF, 0, 6); if (c >= 0) [p.x, p.y] = w.nav.pt(c, INF); } },
  // To the place where he was before
  back(s, run = 0) {
    const w = this.w, S = w.squads_, q = s.sq; let g = s.keepGoal; s.keepGoal = null; if (s.state || s.mode > 1 || !q) return; if (g?.ref && g.ref.by >= 0 && g.ref.by !== s.id && !w.byId.get(g.ref.by)?.state) g = null; const L = q.men.some(m => m !== s && !m.state && !m.away && len(m.x - s.x, m.y - s.y) < 40), off = q.moving && (q.order || q.mv); /* on the march; one man walking about does not count */
    if (g && !off && (L || q.men.length < 2 || !q.order)) { const r = g.ref; if (g.b0 !== undefined && !(s.mode === 1 && s.b === g.b0)) { if (!this.into(s, w.grid.buildings[g.b0], g)) this.rejoin(s); } else S.send(s, g, run); if (r) r.by = s.id; } else if (!s.goal || !L || s.task) this.rejoin(s); else if (!s.legs.length && !off) s.goal = S.here(s, q.dir);
  },

  // --- by himself ----------------------------------------------------------------------------------------------------
  // Whoever lies under fire does not wait to be fetched: when he has come to he pulls himself, arm over arm and with rests, behind the nearest thing that hides him. A medic crawls back to his ambulance and in through the rear door
  creep(p) {
    const w = this.w, t = w.tick, n = t - p.downT, C = CREEP[Math.min(2, Math.max(0, p.downs - 1))]; if (n < WAKE || p.act) return; const v = p.toAmb ? w.byId.get(p.toAmb) : null, by = v && !v.dead && !v.goal && Math.abs(v.spd) < .4;
    if (!p.cr && !w.earth.inside(p.x, p.y)) { const k = (n - WAKE) % AGAIN; if (by && k % 40 === 0) { const e = this.tail(v, 1.2); if (len(e[0] - p.x, e[1] - p.y) < HOME && w.nav.clearLine(p.x, p.y, e[0], e[1], INF)) p.cr = e; } if (!p.cr && k === 0 && (p.hot || t - p.fireT < 160) && w.rng.f() < (n < AGAIN ? C : C * .4)) p.cr = this.refuge(p.x, p.y, FAR, p.tx, p.ty) || this.refuge(p.x, p.y, FAR, p.tx, p.ty, .4) || this.refuge(p.x, p.y, FAR * .6, p.tx, p.ty, 0) || this.towards(p); }
    if (!p.cr) return; const dx = p.cr[0] - p.x, dy = p.cr[1] - p.y, d = len(dx, dy), a = atan2(dy, dx); if (by && d < .5) { const n = this.seatFor(v); p.cr = null; if (n < 0) return; w.vehicles.sit(v, p, n); p.need = 5; p.amb = p.toAmb = p.helper = 0; v.doorT = Math.max(v.doorT, t + 20); w.ev.push({ t: 'aid', k: 'load', v: v.id, id: p.id, p: p.id, n: this.loadOf(v).length, x: p.x, y: p.y }); return; }
    if (d < .2) { p.cr = p.cr.length > 2 ? p.cr.slice(2) : null; return; } if ((n + p.id * 7) % 100 > 72) return; /* out of breath */ p.crawl = t; p.dir = turn(p.dir, a, .07); if (Math.abs(sin((a - p.dir) / 2)) > .3) return; const x = p.x + dx / d * PULL * DT, y = p.y + dy / d * PULL * DT; if (!w.squads_.free(x, y)) { p.cr = null; return; } p.x = x; p.y = y;
  },

  // --- smoke, cover --------------------------------------------------------------------------------------------------
  // A smoke grenade between him and those who shoot. Returns 1 if there is smoke or will be
  screen(p, sq, men) {
    const w = this.w, t = w.tick, a = atan2(p.ty - p.y, p.tx - p.x), r = clamp(len(p.tx - p.x, p.ty - p.y) * .3, 3.5, 8), x = p.x + cos(a) * r, y = p.y + sin(a) * r; if (w.combat.smokeBlock(p.x, p.y, p.tx, p.ty) < .3) return 1; if (t < (sq.smkT || 0)) return 0; let b = null, bd = 29; for (const s of men) { if (!(s.smokes > 0) || s.act && !work(s) || s.mode > 1 || s.mode === 1 && s.goal?.kind !== 'win' || s.supp > .8 || s.task && !work(s)) continue; const d = len(x - s.x, y - s.y); if (d < bd && d > 3) { bd = d; b = s; } } if (!b) return 0; if (work(b)) w.works.free(b); sq.smkT = t + 300; return w.inf.throw_(b, 'smoke', x, y) ? 1 : 0;
  },
  // Does something solid stand close before (x, y) on the side of (tx, ty)? A low wall right in front of a man is no good, he is seen over it: two to four tiles. near = 1: only what stops bullets for a man who lies behind it, a tree trunk too
  hid(x, y, tx, ty, near = 0) {
    const g = this.w.grid, N = g.N, d = len(tx - x, ty - y) || 1, ux = (tx - x) / d * TILE, uy = (ty - y) / d * TILE; for (let k = 1; k < (near ? 3 : 5); k++) { const i = Math.floor((x + ux * k) / TILE), j = Math.floor((y + uy * k) / TILE); if (i < 0 || j < 0 || i >= N || j >= N) return false; const v = g.t[j * N + i]; if ((v & 255) >= 7 && (v >>> 16 & 255) > 110 && (near || k > 1 || v & F_BLD)) return true; } return false;
  },
  // Nearest place within R metres where a kneeling man is out of sight of (tx, ty): a trench, or behind something on that side, in a straight line. r0 = not nearer than this
  shelter(x, y, R, tx, ty, r0 = 0, rope = 0) {
    const w = this.w, g = w.grid, e = w.earth, N = g.N, L = [], f = v => clamp(Math.floor(v / TILE), 1, N - 2); if (!Number.isFinite(tx + ty)) return null;
    for (let j = f(y - R); j <= f(y + R); j++) for (let i = f(x - R); i <= f(x + R); i++) { const q = j * N + i; if (g.t[q] & (F_INF | F_DEEP | F_WIRE | F_BLD | F_WATER)) continue; const px = (i + .5) * TILE, py = (j + .5) * TILE, d = len(px - x, py - y); if (d > R || d < r0) continue; const T = e.sdf[q] < 112 && e.dep[q] > 45; if (!T && !this.hid(px, py, tx, ty)) continue; L.push([d + (T ? 0 : 1.5), px, py, q]); }
    L.sort((a, b) => a[0] - b[0] || a[3] - b[3]); const z0 = w.map.hAt(tx, ty) + 1.4; for (let k = 0, n = 0; k < L.length && n < 9; k++) { const [, px, py] = L[k]; if (rope ? !this.roped(px, py, x, y) : !w.nav.clearLine(x, y, px, py, INF)) continue; n++; if (g.sight(tx, ty, z0, px, py, w.floorAt(px, py) + .85) < .2) return [px, py]; } return null;
  },

  // The way along the ground to the nearest place that hides him, round corners too: [x, y, x, y ...], null if there is none. R = metres of the way, tall = height of what must be hidden, 0 = behind anything that stops bullets
  refuge(x, y, R, tx, ty, tall = .85) {
    if (!Number.isFinite(tx + ty)) return null; const w = this.w, g = w.grid, e = w.earth, N = g.N, n = Math.ceil(R / TILE), W = 2 * n + 1, i0 = Math.floor(x / TILE) - n, j0 = Math.floor(y / TILE) - n, D = new Int16Array(W * W).fill(9999), F = new Int16Array(W * W).fill(-1), B = [[n * W + n]], open = k => { const i = i0 + k % W, j = j0 + (k / W | 0); return i > 0 && j > 0 && i < N - 1 && j < N - 1 && !(g.t[j * N + i] & (F_INF | F_DEEP | F_WIRE | F_BLD | F_WATER)); }, z0 = w.map.hAt(tx, ty) + 1.4; D[n * W + n] = 0; let tests = 0;
    for (let c = 0, end = Math.round(R / TILE * 5); c < B.length && c <= end; c++) for (const k of B[c] || []) {
      if (D[k] !== c) continue; const a = k % W, b = k / W | 0, i = i0 + a, j = j0 + b, q = j * N + i, px = (i + .5) * TILE, py = (j + .5) * TILE; if (c > 4) { if (e.sdf[q] < 112 && e.dep[q] > 45 || this.hid(px, py, tx, ty, tall ? 0 : 1)) { if (++tests > 24) return null; if (!tall || g.sight(tx, ty, z0, px, py, w.floorAt(px, py) + tall) < .2) return this.straight(x, y, k, F, W, i0, j0); } }
      for (let m = 0; m < 8; m++) { const u = a + NX[m], v = b + NY[m]; if (u < 0 || v < 0 || u >= W || v >= W) continue; const r = v * W + u, d = c + (m & 1 ? 7 : 5); if (d >= D[r] || !open(r) || m & 1 && !(open(b * W + u) && open(v * W + a))) continue; D[r] = d; F[r] = k; (B[d] ||= []).push(r); }
    } return null;
  },
  // The tiles of a way as few straight pieces
  straight(x, y, k, F, W, i0, j0) { const P = [], O = [], S = this.w.squads_, at = k => [(i0 + k % W + .5) * TILE, (j0 + (k / W | 0) + .5) * TILE], clear = (a, b, c, d) => { const n = Math.ceil(len(c - a, d - b) / .25); for (let i = 1; i <= n; i++) if (!S.free(a + (c - a) * i / n, b + (d - b) * i / n)) return false; return true; }; for (; F[k] >= 0; k = F[k]) P.unshift(at(k)); for (let i = 0; i < P.length;) { let j = P.length - 1; while (j > i && !clear(x, y, P[j][0], P[j][1])) j--; [x, y] = P[j]; O.push(x, y); i = j + 1; } return O.length ? O : null; },
  // Nothing to hide behind: a few metres towards his comrades, but not towards the enemy
  towards(p) { let b = null, bd = 28; for (const m of p.sq.men) { if (m === p || m.state || m.mode > 1) continue; const dx = m.x - p.x, dy = m.y - p.y, d = len(dx, dy); if (d < 3 || d >= bd || dx * (p.tx - p.x) + dy * (p.ty - p.y) > .35 * d * len(p.tx - p.x, p.ty - p.y)) continue; bd = d; b = m; } if (!b) return null; const k = Math.min(4.5, bd - 1.5) / bd; return [p.x + (b.x - p.x) * k, p.y + (b.y - p.y) * k]; },

  // --- the rope ------------------------------------------------------------------------------------------------------
  // Can he be pulled along this line? Sandbags and low walls are no obstacle, he is lifted over them
  roped(x0, y0, x1, y1) { const g = this.w.grid, n = Math.ceil(len(x1 - x0, y1 - y0) / .3); let b = 0; for (let i = 1; i < n; i++) { const q = g.idx(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n), f = q < 0 ? F_BLD : g.t[q]; if (f & (F_BLD | F_DEEP | F_WIRE) || f & F_INF && ((f & 255) > LOW || ++b > 5)) return false; } return true; },
  // Height of the low wall he is just being pulled over
  bump(p) { const g = this.w.grid, q = g.idx(p.x, p.y), f = q < 0 ? 0 : g.t[q]; return f & F_INF && (f & 255) <= LOW ? (f & 255) * .1 : 0; },
  // Where he will lie: in front of the thrower, or beside him if there is a wall in between
  landing(s, p) { const S = this.w.squads_, a = atan2(p.y - s.y, p.x - s.x), c = cos(a), n = sin(a), ok = (x, y) => S.free(x, y) && S.free((x + s.x) / 2, (y + s.y) / 2); for (const [u, v] of [[HAUL, 0], [.35, .95], [.35, -.95], [-.3, 1], [-.3, -1], [-1, 0]]) { const x = s.x + c * u - n * v, y = s.y + n * u + c * v; if (ok(x, y)) return [x, y]; } return [s.x + c * .7, s.y + n * .7]; },
  // A man in cover 5 to 22 m from him throws; if there is none, somebody creeps to the nearest cover from which it works
  throwRope(p, sq, men) {
    const w = this.w, t = w.tick; if (p.mode !== 0 || p.ropeN > 2 || p.bleed < 12 || t < p.ropeT || w.earth.inside(p.x, p.y)) return false; const can = s => s.mode === 0 && (!s.act || work(s)) && (!s.task || work(s)) && s.supp < .75 && !s.legs.length && !s.w0 && !s.post?.gun && !s.lift && !(s.w[0].W.setup && men.length > 2); let b = null, bd = 22;
    for (const s of men) { const d = len(p.x - s.x, p.y - s.y); if (d < 5 || d >= bd || !can(s) || !(s.inT || s.cover > .3 || s.post) || !this.roped(s.x, s.y, p.x, p.y)) continue; bd = d; b = s; } if (b) { if (work(b)) w.works.free(b); b.keepGoal = b.goal; b.task = { k: 'revive', id: p.id, st: 'rope', t0: t, t1: t, n: 0 }; p.helper = b.id; this.cast(b, p, b.task); return true; }
    p.ropeT = t + 100; const q = this.shelter(p.x, p.y, 20, p.tx, p.ty, 5, 1); if (!q) return false; bd = 34; for (const s of men) { if (!can(s) || s.supp > .45) continue; const d = len(q[0] - s.x, q[1] - s.y); if (d < bd) { bd = d; b = s; } } if (!b) return false; if (work(b)) w.works.free(b); b.keepGoal = b.goal; b.task = { k: 'revive', id: p.id, st: 'cover', x: q[0], y: q[1], t0: t, t1: t, n: 0 }; p.helper = b.id; w.squads_.send(b, { x: q[0], y: q[1], dir: atan2(p.ty - q[1], p.tx - q[0]), cover: .8 }, 1); return true;
  },
  cast(s, p, T) { T.st = 'rope'; p.ropeN++; p.ropeT = this.w.tick + 200; s.legs.length = 0; s.act = { k: 'rope', ph: 'throw', to: p.id, n: 1, t: 0, tries: 0, keep: 1 }; s.actT = 99; },
  line(k, s, p, T = 0) { this.w.ev.push({ t: 'line', k, id: s.id, to: p.id, x: s.x, y: s.y, z: s.h + 1.2, tx: p.x, ty: p.y, tz: p.h + .2, T, snd: k === 'throw' || k === 'miss' ? 'rope_throw' : undefined }); },
  a_rope(s, A) {
    const w = this.w, t = w.tick, p = w.byId.get(A.to); if (!p || p.state !== 1 || p.mode !== 0 || s.supp > .95 || t - s.hitT < 2 || A.n === 2 && w.byId.get(A.by)?.act?.k !== 'rope') { this.quit(s, A.n === 1 ? p : null); return false; } A.t += DT; s.spd = 0; s.stance = A.ph !== 'haul' || !s.inT && s.cover < 1.5 ? 1 : 0; s.up = true; const dx = p.x - s.x, dy = p.y - s.y, d = len(dx, dy), a = atan2(dy, dx); s.dir = s.aim = turn(s.dir, a, .3); if (A.n === 2) return true;
    if (A.ph === 'throw') { if (!A.out && A.t >= WIND) { A.out = 1; A.miss = !A.tries && w.rng.f() < .3 ? 1 : 0; this.line(A.miss ? 'miss' : 'throw', s, p, FLY); if (!A.tries) w.ev.push({ t: 'say', k: 'rope', id: s.id }); } if (!A.out || A.t < WIND + FLY) return true; if (A.miss) { s.act = { k: 'rope', ph: 'wind', to: p.id, n: 1, t: 0, tries: 1, keep: 1 }; return true; } /* he winds it in and throws again */
      p.act = { k: 'towed', ph: 'grab', by: s.id }; p.drag = 1; p.dragT = t; p.dir = a; const E = this.landing(s, p); s.act = { k: 'rope', ph: 'haul', to: p.id, n: 1, t: 0, d0: d, x: E[0], y: E[1], keep: 1 }; this.line('got', s, p); w.ev.push({ t: 'say', k: 'rope_got', id: s.id }); this.mate(s, p); return true; }
    if (A.ph === 'wind') { if (A.t >= .9) s.act = { k: 'rope', ph: 'throw', to: p.id, n: 1, t: 0, tries: 1, keep: 1 }; return true; }
    p.drag = 1; p.dragT = t; if (A.t < TAUT) return true; if (p.act) p.act.ph = 'tow'; const near = d < 2.4, gx = near ? A.x - p.x : dx * -1, gy = near ? A.y - p.y : dy * -1, g = len(gx, gy); if (near && g < .12) { p.act = null; p.drag = 0; this.line('in', s, p); s.act = null; const T = s.task; if (T) this.reach(s, p, T); return s.act !== null; }
    const two = w.sol.some(m => m.act?.k === 'rope' && m.act.n === 2 && m.act.to === p.id && !m.state), v = clamp((A.d0 - HAUL) / 4.2, .8, 3.1) * (two ? 1 : .55), k = Math.min(v * DT, g); p.x += gx / g * k; p.y += gy / g * k; p.dir = a; return true;
  },
  // Somebody close by takes the end of the rope behind him
  mate(s, p) { const w = this.w, a = s.dir, L = s.sq.men; let b = null, bd = 10; for (const m of L) { if (m === s || m.state || m.mode !== 0 || m.act && !work(m) || m.task && !work(m) || m.supp > .7 || m.away || m.hand || m.post?.gun || m.w0) continue; const d = len(m.x - s.x, m.y - s.y) + (m.w[0].W.setup ? 6 : 0); if (d < bd) { bd = d; b = m; } } if (!b) return; if (work(b)) w.works.free(b); let x = s.x - cos(a) * HAUL, y = s.y - sin(a) * HAUL; if (!w.squads_.free(x, y)) { x = s.x - cos(a) * .5 - sin(a) * .8; y = s.y - sin(a) * .5 + cos(a) * .8; } b.keepGoal = b.goal; b.task = { k: 'haul', id: 0, by: s.id, to: p.id, x, y, t0: w.tick }; w.squads_.send(b, { x, y, dir: a, cover: 0 }, 1); },
  second(s, T) { const w = this.w, m = w.byId.get(T.by); if (!m || m.state || m.act?.k !== 'rope' || w.tick - T.t0 > 260) { if (s.act?.k !== 'rope' || !m || m.state) this.quit(s, null); return; } if (s.act) return; if (len(s.x - T.x, s.y - T.y) < .9) { s.legs.length = 0; w.nav.cancel(s); s.dash = 0; s.act = { k: 'rope', ph: 'haul', to: T.to, by: T.by, n: 2, t: 0, keep: 1 }; s.actT = 99; } },
};
