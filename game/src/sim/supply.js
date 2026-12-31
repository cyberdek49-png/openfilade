// Ammunition: how much everybody still has, where he gets more, who carries crates to the front.
//
// SOURCES    headquarters, forward base, outpost, supply dump (s.crates, part of an opened crate in s.part), ammunition truck (never runs empty), crates on the ground: boxes[] {id, k: 'ammo', team, x, y, h, n: what is left of the crate 0..1, t}
//            One crate fills five men with empty pouches, one machine gun of a post or takes twelve bombs for a mortar. Outposts and dumps that are joined to a base by a trench get a crate a minute from it, runners bring two at a time.
// SQUADS     q.ammo 0..1 what they have left on average, q.ask = how many men are nearly out, q.need = crates it would take to fill everybody      q.norearm = 1 nobody leaves his place to fetch some, q.thrift = 1 they save rounds (soldier.js: no fire at what they can hardly hit)
//   - beside a source everybody fills up by himself (2.5 s, also behind a trench wall); in a quiet moment men with less than 70 % walk to one within 45 m (120 m through a trench that leads to a base), never more than half of the squad
//   - an ammunition bearer (s.crate = 1) puts his crate down when the others run low, everybody within 8 m takes from it. He fetches the next one from up to 170 m away
//   - whoever is short takes the rounds of a fallen comrade (3 s)
// SUPPORT SQUAD   without an order its men serve everybody within 120 m who asks: squads, mortars, gun posts, outposts. They fetch from up to 260 m
// RUNNER          belongs to an outpost (q.home) and carries crates from the nearest base to it, through the trench between them, bent down as long as the enemy is near or shoots
// MAN        s.act {k: 'rearm', id} | {k: 'loot', id} | {k: 'crate', id, n} picks crates up | {k: 'putdown', to}      s.task {k: 'ammo', st: 'go' | 'do' | 'bring' | 'home', id: source, n: crates, to: squad or structure, m: man}      s.carry = 'crate' while he has one in his arms, s.am 0..1 his own share, s.ls that of the weapon he has least for
// COMMANDS   rearm {ids, v}   thrift {ids, v} (the two switches)      ORDER  rearm {s: structure or truck; without it the nearest source} everybody goes there, fills up and waits
// EVENTS     box {id, x, y, z, by}   boxgone {id, x, y}   rearm {id, x, y, z}   loot {id, of, x, y, z}   crates {id: structure, x, y, z}      NOTES  outpostdry, basedry (economy.js), nosource
// VEHICLES   standing beside a base or an ammunition truck they fill up as well (vehicles.service)
import { TURN } from './fault.js'; import { ROLES } from './data/units.js';
import { INF } from './nav.js';
import { atan2, sin, cos, len, turn, PI } from './gmath.js';
export const PER_CRATE = 5, REARM = 2.5;
const LOW = .7, ASK = .42, WALK = 45, LINKED = 120, FETCH = 170, SERVE = 120, STORE = 260, RUN = 520, LOAD = 1.8, DOWN = 1.1, LOOT = 3, BOMBS = 12, OLD = 14400, TRUCK = 26, LOWT = 400, FEAR = 130;
// left = what the bar of the interface shows, rest = share of the pouches without the magazine in the weapon: that is what decides when somebody goes for more
const left = G => Math.min(1, (G.ammo + G.mag) / (G.W.ammo + (G.W.mag || 1))), rest = G => G.ammo / G.W.ammo, bearer = s => ROLES[s.role].crate && s.role !== 'loader', idleWork = s => s.task?.k === 'work';

export class Supply {
  constructor(w) {
    this.w = w; w.supply = this; this.boxes = []; this.stores = w.teams.map(() => []);
    w.cmds.rearm = (w, c) => { for (const q of w.mine(c)) if (q.isSquad) q.norearm = c.v ? 0 : 1; }; w.cmds.thrift = (w, c) => { for (const q of w.mine(c)) if (q.isSquad) q.thrift = c.v ? 1 : 0; };
    for (const k of ['rearm', 'loot', 'crate', 'putdown']) w.acts[k] = (s, A) => this['a_' + k](s, A); w.orders.rearm = (sq, o) => this.order(sq, o); w.ticks.rearm = (sq, o, men) => this.fillUp(sq, o, men);
  }
  start() { this.list(); }

  // --- how much is left ------------------------------------------------------------------------------------------------
  // Share 0..1 of a full load a man still has, all his own weapons together
  share(s) { let a = 0, n = 0; for (const G of s.w0 || s.w) if (G.W.ammo) { a += left(G); n++; } return n ? a / n : 1; }
  post(s) { return s.w0 && s.w[0]?.W.ammo ? rest(s.w[0]) : 1; }
  // The weapon he has least for: a man with a launcher and no rocket left is short, however full his rifle is
  least(s) { let k = 1; for (const G of s.w0 || s.w) if (G.W.ammo) k = Math.min(k, rest(G)); return k; }
  // Fills a man (and the gun he stands at) from source e, for nothing without one. Returns how much of it he got 0..1
  fill(s, e = null) {
    const own = (s.w0 || s.w).filter(G => G.W.ammo), L = own.map(G => [G, G.W.kind === 'lob' ? (G.W.ammo - G.ammo) / BOMBS : (1 - rest(G)) / PER_CRATE / own.length]); if (s.w0) for (const G of s.w) if (G.W.ammo) L.push([G, 1 - rest(G)]); let k = .004; for (const q of L) k += Math.max(0, q[1]); const f = e && typeof e === 'object' ? this.take(e, k) : 1; if (f <= 0) return 0;
    for (const [G] of L) { G.ammo = Math.min(G.W.ammo, Math.ceil(G.ammo + (G.W.ammo - G.ammo) * f)); G.dry = 0; } if (f > .5) { const R = ROLES[s.role]; s.bare = 0; /* and a helmet, if he has lost his */ s.nades = Math.max(s.nades, R.nades || 0); s.smokes = Math.max(s.smokes, R.smokes || 0); if (e?.def?.base || e?.def?.resup) s.c4 = Math.max(s.c4, R.c4 || 0); } s.wantAmmo = 0; s.am = this.share(s); s.ls = this.least(s); return f;
  }

  // --- sources ---------------------------------------------------------------------------------------------------------
  list() { const w = this.w; this.stores = w.teams.map(() => []); for (const s of w.str) if (!s.gone && s.built >= 1 && s.def.crates) this.stores[s.team].push(s.id); for (const v of w.veh) if (!v.dead && !v.empty && v.def.resup) this.stores[v.team].push(v.id); }
  find(id) { return this.w.byId.get(id) || this.boxes.find(b => b.id === id) || null; }
  avail(e) { return e.k === 'ammo' ? e.n : e.isVeh ? e.dead || e.empty ? 0 : 99 : e.gone || e.built < 1 ? 0 : e.crates - (e.part || 0); }
  // Takes k crates out of e. Returns the part of it that was there
  take(e, k) {
    if (e.isVeh) return 1; const a = Math.min(k, this.avail(e)); if (a <= 0) return 0; if (e.k === 'ammo') { e.n -= a; if (e.n < .03) this.drop(e); return a / k; } e.part = (e.part || 0) + a; while (e.part >= .999 && e.crates > 0) { e.crates--; e.part = Math.max(0, e.part - 1); } if (e.crates <= 0) { e.crates = 0; e.part = 0; this.w.note(e.pl, e.kind === 'outpost' ? 'outpostdry' : e.def.base ? 'basedry' : 'noammo', e); } return a / k;
  }
  // From how far away it is handed over, and how far away somebody is
  hand(e) { return e.k === 'ammo' ? 8.5 : e.isVeh ? 9 : e.def.base ? 7 : e.kind === 'outpost' ? 4 : 9; }
  gap(s, e) { return e.k === 'ammo' ? Math.abs(e.h - s.h) > 2.6 ? 1e9 : len(e.x - s.x, e.y - s.y) : e.isVeh ? s.mode === 4 ? 1e9 : Math.max(0, len(e.x - s.x, e.y - s.y) - e.rad) : s.mode === 4 ? 1e9 : e.dist(s.x, s.y); }
  // All sources of a team with something in them within R metres of a place
  around(team, x, y, R, min = .02, box = 1) { const out = []; for (const id of this.stores[team]) { const e = this.w.byId.get(id); if (e && e.team === team && Math.abs(e.x - x) < R + 20 && Math.abs(e.y - y) < R + 20 && this.avail(e) >= min && !(e.isVeh && Math.abs(e.spd) > .5)) out.push(e); } if (box) for (const b of this.boxes) if (b.team === team && Math.abs(b.x - x) < R && Math.abs(b.y - y) < R && b.n >= min) out.push(b); return out; }
  nearest(s, L, R) { let b = null, bd = R; for (const e of L) { const d = this.gap(s, e); if (d < bd) { bd = d; b = e; } } return b; }
  // The nearest source for whole crates. `not` = structure that is to be filled itself
  source(s, R, min = 1, not = 0) { return this.nearest(s, this.around(s.team, s.x, s.y, R, min, 0).filter(e => e.id !== not), R); }
  // Where to stand when taking something out of it
  stand(s, e) {
    if (e.isVeh) { const a = atan2(s.y - e.y, s.x - e.x), r = e.rad + 1.4; return { x: e.x + cos(a) * r, y: e.y + sin(a) * r, mode: 0 }; } if (e.k === 'ammo' || e.isSoldier || !e.def) return e;
    if (e.def.base) { const [x, y] = e.at('yard'), a = s.id * 2.4; return { x: x + cos(a) * (1.2 + s.id % 3), y: y + sin(a) * (1.2 + s.id % 3), mode: 0 }; } if (e.kind === 'outpost') { const [x, y] = e.at('door'); return { x, y, mode: 0 }; } const a = atan2(s.y - e.y, s.x - e.x); let r = .5; while (r < 30 && e.dist(e.x + cos(a) * r, e.y + sin(a) * r) < 1.2) r += .4; return { x: e.x + cos(a) * r, y: e.y + sin(a) * r, mode: 0 };
  }
  at(s, e) { return this.gap(s, e) < (e.def?.base ? 1.5 : e.isVeh ? 3 : e.k === 'ammo' ? 2.2 : 3.6); }

  // --- crates on the ground --------------------------------------------------------------------------------------------
  put(team, x, y, h, n = 1, s = null) { const w = this.w, by = s?.id || 0, b = { id: w.nextId++, k: 'ammo', team, x, y, h, n, t: w.tick, by, mode: s?.mode || 0, b: s?.mode === 1 ? s.b : -1, fl: s?.fl || 0 }; this.boxes.push(b); w.ev.push({ t: 'box', id: b.id, x, y, z: h, by, snd: 'crate_drop' }); return b; }
  drop(b) { const i = this.boxes.indexOf(b); if (i >= 0) { this.boxes.splice(i, 1); b.n = 0; this.w.ev.push({ t: 'boxgone', id: b.id, x: b.x, y: b.y }); } }

  // --- a squad thinks (every 8 ticks) ----------------------------------------------------------------------------------
  squad(sq, men) {
    const w = this.w, t = w.tick; let a = 0, n = 0, low = 0, ask = 0, need = 0; for (const s of sq.men) { if (s.state) continue; const k = s.ls = this.least(s), g = this.post(s), T = s.w[1]?.W.kind === 'lob' ? s.w[1] : null; a += s.am = this.share(s); n++; need += (T ? (T.W.ammo - T.ammo) / BOMBS : (1 - k) / PER_CRATE) + 1 - g; if (k < LOW || g < .5) low++; if (k < ASK || g < .25 || s.wantAmmo) ask++; } sq.ammo = n ? a / n : 0; sq.ask = ask; sq.need = need; if (sq.veh) return; let empty = 0; for (const s of men) { if (s.task?.k === 'ammo') this.trip(s, s.task); if (!s.crate && bearer(s)) empty = 1; }
    if (sq.def.auto === 'runner') { this.runner(sq, men); return; } if (!low && !ask && !empty && sq.kind !== 'support' || t < (sq.amT || 0)) return; const calm = t - sq.contact > 120 && t - sq.under > 80; sq.amT = t + (ask ? 8 : 24);
    const near = low || ask ? this.around(sq.team, sq.x, sq.y, WALK + 15) : [], still = !sq.order && !sq.moving && !sq.queue.length, free = s => !s.act && !s.legs.length && !s.dash && (!s.task || idleWork(s)) && s.mode !== 2 && s.mode !== 3 && s.mode !== 5 && !s.away && !w.nav.pending(s);
    // beside a source: a hand in the crate, whatever else is going on
    if (near.length) for (const s of men) { const k = Math.min(s.ls, this.post(s)); if (s.act?.k === 'tube' && s.ls < .5) { const e = this.nearest(s, near, 8.5); if (e?.k === 'ammo') this.fill(s, e); continue; } /* the loader hands him the bombs of a crate beside the tube */ if (k >= (calm ? .9 : .55) || !free(s) || s.supp > .72 || !calm && s.tgt && k > .2) continue; let b = null, bd = 1e9; for (const e of near) { const d = this.gap(s, e); if (d < this.hand(e) && d < bd) { bd = d; b = e; } } if (!b) continue; if (idleWork(s)) w.works.free(s); s.act = { k: 'rearm', id: b.id }; s.actT = REARM; s.tgt = 0; s.burst = 0; }
    if (sq.def.auto) return; let busy = 0; for (const s of men) if (s.task?.k === 'ammo' || s.act?.k === 'rearm') busy++; const half = Math.ceil(men.length / 2);
    // rounds of the dead: they lie close by, and nobody else needs them any more
    if (low && busy < half) { const M = men.filter(s => s.ls < .5 && free(s) && s.supp < .5 && s.mode < 2 && !s.w0 && (calm || !s.tgt)); if (M.length && (calm || (t + sq.id) % 5 === 0)) { const R = calm ? 26 : 7, D = w.sol.filter(d => d.state === 2 && !d.looted && d.team === sq.team && d.mode < 2 && Math.abs(d.x - sq.x) < 60 && Math.abs(d.y - sq.y) < 60 && this.share(d) > .12); for (const s of M) { if (busy >= half) break; let b = null, bd = R; for (const d of D) { const m = len(d.x - s.x, d.y - s.y); if (!d.looted && m < bd && d.mode === s.mode && (d.mode !== 1 || d.b === s.b && d.fl === s.fl)) { bd = m; b = d; } } if (b && !near.some(e => this.gap(s, e) < bd + 4)) { b.looted = 1; this.go(s, b, { loot: 1 }); busy++; } } } }
    // the bearer's own crate
    const box = near.some(e => e.k === 'ammo' && e.n > .25 && len(e.x - sq.x, e.y - sq.y) < 14); if (!box && sq.kind !== 'support' && (ask > 1 || ask && men.length < 4 || calm && low > 2 || ask && t - sq.contact > 40)) { let b = null; for (const s of men) if (s.crate && free(s) && s.supp < .6 && !s.w0 && (!b || s.supp < b.supp)) b = s; if (men.some(s => s.act?.k === 'putdown') || t - (sq.boxT || -999) < 160) b = null; if (b && !near.some(e => this.gap(b, e) < this.hand(e))) { b.act = { k: 'putdown' }; b.actT = DOWN; return; } }
    if (!calm || !still || sq.norearm || busy >= half) return; const join = low && men.some(s => s.inT) && w.trench?.linkedNear?.(sq.team, sq.x, sq.y, 8);
    if (low) { const far = join ? this.around(sq.team, sq.x, sq.y, LINKED) : near, L = men.filter(s => s.ls < LOW && free(s) && !s.lift && s.supp < .3 && (s.amN || 0) < t).sort((p, q) => p.ls - q.ls || p.id - q.id); for (const s of L) { if (busy >= half) break; const e = this.nearest(s, far, join && s.inT ? LINKED : WALK); if (e) { this.go(s, e, {}); busy++; } } }
    // whoever serves a gun cannot leave with it: a comrade brings a crate to him; the bearer fetches his next one
    if (busy < half && (empty || ask)) { let b = null; for (const s of men) if (!s.crate && free(s) && s.supp < .3 && !s.w0 && !s.lift && (bearer(s) || !box && men.some(o => this.post(o) < .3)) && (!b || bearer(s) && !bearer(b))) b = s; if (b && !(sq.kind === 'support')) { const e = this.source(b, FETCH); if (e) this.go(b, e, { n: 1 }); } }
    if (sq.kind === 'support') this.carriers(sq, men, free);
  }

  // --- one man on his way ----------------------------------------------------------------------------------------------
  go(s, e, o) { const w = this.w; if (idleWork(s)) w.works.free(s); s.keepGoal = s.goal || w.squads_.here(s, s.dir); s.act = null; s.task = { k: 'ammo', st: 'go', id: e.id, n: 0, to: 0, m: 0, loot: 0, t0: w.tick, t1: w.tick, c: 0, ...o }; this.walk(s, this.stand(s, e)); }
  // Runners keep to the trench that ties their outpost to its base: open ground counts double for them
  walk(s, p) {
    const w = this.w; w.medical.goTo(s, p); const g = s.goal; if (s.sq?.def.auto !== 'runner' || s.mode !== 0 || !g || g.b0 !== undefined || !w.byId.get(s.sq.home)?.linked || len(g.x - s.x, g.y - s.y) < 12) return;
    const N = w.nav, D = new Uint8Array(N.n), R = N.rep[INF], e = w.earth.sdf; for (let q = 0; q < N.n; q++) if (R[q] >= 0 && e[R[q]] >= 128) D[q] = 16; s.legs.length = 0; N.request(s, INF, [[s.x, s.y]], g.x, g.y, { urgent: true, flat: 1, danger: D });
  }
  quit(s, run = 0) { this.w.medical.quit(s, null, run); }
  trip(s, T) {
    const w = this.w, t = w.tick, sq = s.sq, onWay = s.legs.length || s.tn || w.nav.pending(s) || s.goal?.then; if (s.act) return; if (T.st === 'home') { if (!onWay) { s.task = null; w.medical.hands(s); } return; } if (T.st === 'do') { this.done(s, T); return; }
    if (T.st === 'go') {
      const e = this.find(T.id); if (!e || e.gone || e.dead || !T.loot && this.avail(e) < Math.min(1, T.n || .02) || s.hitT > T.t0 || !T.n && t - sq.contact < 20 && !(T.loot && t - T.t0 < 60)) { if (e && T.loot) e.looted = 0; this.quit(s, 1); return; }
      if (T.loot ? len(e.x - s.x, e.y - s.y) < 1.7 : this.at(s, e)) { s.legs.length = 0; w.nav.cancel(s); s.dash = 0; T.st = 'do'; s.act = T.loot ? { k: 'loot', id: e.id } : T.n ? { k: 'crate', id: e.id, n: T.n } : { k: 'rearm', id: e.id }; s.actT = T.loot ? LOOT : T.n ? LOAD : REARM; return; }
      if (!onWay && t - T.t1 > 16) { if (++T.c > 4 || t - T.t0 > 2400) { s.amN = t + 1200; if (T.loot) e.looted = 0; this.quit(s); } else this.walk(s, this.stand(s, e)); } return;
    }
    // with the crate to those who asked for it
    const q = w.byId.get(T.to); if (!q || q.gone || q.isSquad && !q.fit.length || s.hitT > T.t0) { this.quit(s, 1); return; } if (!q.isSquad) { if (this.gap(s, q) < 4.2) { s.legs.length = 0; w.nav.cancel(s); s.act = { k: 'putdown', to: q.id }; s.actT = DOWN; T.st = 'do'; return; } if (!onWay && t - T.t1 > 16) { if (++T.c > 5) this.quit(s); else this.walk(s, this.stand(s, q)); } return; }
    let m = w.byId.get(T.m); if (!m || m.state || m.sq !== q || m.mode === 2) { m = this.whom(q); if (!m) { this.quit(s); return; } T.m = m.id; this.walk(s, m); return; } const d = len(m.x - s.x, m.y - s.y); if (d < 3.2 && s.mode === m.mode || d < 6 && !onWay && s.mode === m.mode) { s.legs.length = 0; w.nav.cancel(s); s.act = { k: 'putdown' }; s.actT = DOWN; T.st = 'do'; return; }
    if (!onWay && t - T.t1 > 16) { if (++T.c > 6) this.quit(s); else this.walk(s, m); } else if (onWay && s.goal && !s.goal.then && len(s.goal.x - m.x, s.goal.y - m.y) > 6 && t - T.t1 > 40) this.walk(s, m);
  }
  // An act of his trip is over: what comes next?
  done(s, T) {
    const w = this.w; if (T.n && s.crate) { s.carry = 'crate'; s.haul = .86; if (T.to && w.byId.get(T.to)) { T.st = 'bring'; T.t0 = T.t1 = w.tick; T.c = 0; const q = w.byId.get(T.to), m = q.isSquad ? this.whom(q) : null; T.m = m?.id || 0; if (q.isSquad && !m) { this.quit(s); return; } this.walk(s, m || this.stand(s, q)); return; } const run = 0; s.task = null; w.medical.back(s, run); if (s.legs.length || w.nav.pending(s) || s.goal?.then) s.task = { k: 'ammo', st: 'home', t0: w.tick, t1: w.tick, id: 0, n: 0 }; else w.medical.hands(s); return; }
    this.quit(s);
  }
  // The man of a squad the crate goes to: he who has least, but in a place one can get to
  whom(q) { let b = null, bk = 1e9; for (const m of q.fit) { if (m.mode === 2 || m.mode === 3 || m.mode === 5) continue; const k = Math.min(this.least(m), this.post(m)) + m.supp * .5 + (m.lift ? .5 : 0); if (k < bk) { bk = k; b = m; } } return b; }

  // --- what the hands do -----------------------------------------------------------------------------------------------
  face(s, e) { s.stance = s.stance === 2 ? 2 : 1; s.spd = 0; s.up = false; if (e && len(e.x - s.x, e.y - s.y) > .4) { s.dir = turn(s.dir, atan2(e.y - s.y, e.x - s.x), .2); s.aim = s.dir; } }
  a_rearm(s, A) { const w = this.w, e = this.find(A.id); if (!e || e.gone || e.dead || this.avail(e) <= 0 || s.supp > .9) return false; this.face(s, e); if (s.actT > 0) return true; if (this.gap(s, e) < this.hand(e) + 3 && this.fill(s, e) > 0) w.ev.push({ t: 'rearm', id: s.id, x: s.x, y: s.y, z: s.h }); return false; }
  a_loot(s, A) {
    const w = this.w, d = w.byId.get(A.id); if (!d || s.supp > .85) { if (d) d.looted = 0; return false; } this.face(s, d); s.stance = 1; if (s.actT > 0) return true; const D = d.w0 || d.w; let k = 0; for (const G of D) if (G.W.kind === 'gun' && G.W.ammo) k = Math.max(k, left(G)); for (const G of s.w0 || s.w) { if (!G.W.ammo) continue; const same = D.find(o => o.W.id === G.W.id); if (same) { const n = Math.min(G.W.ammo - G.ammo, same.ammo + same.mag); G.ammo += Math.max(0, n); } else if (G.W.kind === 'gun') G.ammo = Math.min(G.W.ammo, Math.round(G.ammo + G.W.ammo * k * .8)); if (G.ammo > 0) G.dry = 0; } const R = ROLES[s.role]; s.nades = Math.min(Math.max(s.nades, R.nades || 0), s.nades + d.nades); s.smokes = Math.min(Math.max(s.smokes, R.smokes || 0), s.smokes + d.smokes); for (const G of D) G.ammo = 0; d.nades = d.smokes = 0; s.wantAmmo = 0; s.am = this.share(s); s.ls = this.least(s); w.ev.push({ t: 'loot', id: s.id, of: d.id, x: s.x, y: s.y, z: s.h }); return false;
  }
  a_crate(s, A) { const e = this.find(A.id); if (!e || e.gone || e.dead || this.avail(e) < 1) return false; this.face(s, e); s.stance = 1; if (s.actT > 0) return true; const n = Math.min(A.n, Math.floor(this.avail(e) + .001)); if (n > 0 && this.take(e, n) > 0) { s.crate = n; s.carry = 'crate'; this.fill(s, e); } return false; }
  a_putdown(s, A) {
    const w = this.w; this.face(s, null); s.stance = 1; if (s.actT > 0) return true; if (!s.crate) return false; const n = s.crate; s.crate = 0; if (A.to) { const q = w.byId.get(A.to); if (q && !q.gone && q.def?.crates) { q.crates = Math.min(q.def.crates + 2, q.crates + n); w.ev.push({ t: 'crates', id: q.id, x: s.x, y: s.y, z: s.h, snd: 'crate_drop' }); return false; } }
    const a = s.dir; let x = s.x + cos(a) * .8, y = s.y + sin(a) * .8; if (s.mode === 0 && !w.squads_.free(x, y)) { x = s.x; y = s.y; } this.put(s.team, x, y, s.h, n, s); if (s.sq) s.sq.boxT = w.tick; return false;
  }

  // --- the order: everybody to the crates ------------------------------------------------------------------------------
  order(sq, o) {
    const w = this.w; if (!sq.fit.length) { sq.order = null; return; } let e = o.s || o.v ? this.find(o.s || o.v) : null; if (!e || e.team !== sq.team || !e.isVeh && !e.isStr && e.k !== 'ammo' || this.avail(e) <= 0) e = this.nearest(sq.fit[0] || sq, this.around(sq.team, sq.x, sq.y, RUN), RUN); if (!e) { sq.order = null; w.note(sq.pl, 'nosource', sq); return; } o.live = 1; o.id = e.id; o.t0 = w.tick; const p = this.stand({ x: sq.x, y: sq.y, id: 0 }, e), a = atan2(e.y - p.y, e.x - p.x) + PI; if (this.gap(sq.fit[0], e) > this.hand(e) * .7) w.squads_.march(sq, p.x, p.y, a, sq.fit); else sq.moving = false;
  }
  fillUp(sq, o, men) {
    const w = this.w, e = this.find(o.id); if (!e || e.gone || e.dead || this.avail(e) <= 0 || w.tick - o.t0 > 4000) { sq.order = null; if (e) w.note(sq.pl, 'noammo', sq); } else { if (men.some(s => s.legs.length || w.nav.pending(s)) || sq.mv) return; let n = 0; for (const s of men) { if (s.mode > 1 || Math.min(this.least(s), this.post(s)) >= .97) continue; if (s.act || s.task) { n++; continue; } if (this.gap(s, e) < this.hand(e)) { s.act = { k: 'rearm', id: e.id }; s.actT = REARM; n++; } else if ((s.amN || 0) < w.tick) { this.go(s, e, {}); n++; } } if (n) return; sq.order = null; w.ev.push({ t: 'say', k: 'arrived', sq: sq.id }); } if (sq.queue.length) w.squads_.start(sq, sq.queue.shift());
  }

  // --- support squads and runners --------------------------------------------------------------------------------------
  // Crates that are on their way to a squad or structure
  way(id) { let n = 0; for (const o of this.w.sol) if (!o.state && o.task?.k === 'ammo' && o.task.to === id) n += o.task.n; return n; }
  // Who within R of a place needs a crate most? Squads first, then outposts that run low
  customer(team, x, y, R, me) {
    const w = this.w; let b = null, bk = -1e9; for (const q of w.squads) { if (q.team !== team || q === me || q.gone || !q.ask || q.veh || !q.fit.length || q.kind === 'crew' || q.def.auto) continue; const d = len(q.x - x, q.y - y); if (d > R) continue; const k = q.ask * 14 - d - (w.tick - q.contact < 60 ? 15 : 0); if (k <= bk) continue; let have = this.way(q.id); for (const e of this.around(team, q.x, q.y, 16, .1)) if (len(e.x - q.x, e.y - q.y) < 16) have += this.avail(e); if (q.need - have > .12) { bk = k; b = q; } }
    if (!b) for (const id of this.stores[team]) { const s = w.byId.get(id); if (!s || s.kind !== 'outpost' || s.gone || s.crates + this.way(id) > s.def.crates - 2) continue; const d = len(s.x - x, s.y - y); if (d < R && -d > bk) { bk = -d; b = s; } } return b;
  }
  carriers(sq, men, free) {
    const w = this.w, t = w.tick; for (const s of men) { if (!free(s) || s.supp > .5 || s.mode > 1 || (s.amN || 0) > t) continue; const c = this.customer(sq.team, sq.x, sq.y, SERVE, sq); if (s.crate) { if (!c) continue; s.keepGoal = s.goal || w.squads_.here(s, s.dir); s.carry = 'crate'; s.haul = .86; s.task = { k: 'ammo', st: 'bring', id: 0, n: s.crate, to: c.id, m: 0, loot: 0, t0: t, t1: t, c: 0 }; const m = c.isSquad ? this.whom(c) : null; s.task.m = m?.id || 0; if (c.isSquad && !m) { s.task = null; continue; } this.walk(s, m || this.stand(s, c)); }
      else { const e = this.source(s, STORE, 1, c && !c.isSquad ? c.id : 0); if (e) this.go(s, e, { n: 1, to: c?.id || 0 }); } }
  }
  runner(sq, men) {
    const w = this.w, t = w.tick, hot = t - sq.under < LOWT || t < (sq.lowT || 0); sq.st = hot ? 'crouch' : 'auto'; if (t < (sq.amT || 0)) return; sq.amT = t + 24; let H = w.byId.get(sq.home); if (!H || H.gone || H.team !== sq.team || H.kind !== 'outpost') { let bd = 300; H = null; for (const id of this.stores[sq.team]) { const s = w.byId.get(id); if (s && s.kind === 'outpost' && !s.gone && s.pl === sq.pl) { const d = len(s.x - sq.x, s.y - sq.y); if (d < bd) { bd = d; H = s; } } } if (H) sq.home = H.id; else return; } const c = w.build.crewOf(H); if (c && t - c.under < 200 || w.works.danger(sq.team, sq.x, sq.y, FEAR) || w.works.danger(sq.team, H.x, H.y, FEAR)) sq.lowT = t + 200; // his head stays below the edge while the enemy is about
    for (const s of men) {
      if (s.act || s.task || s.legs.length || s.mode > 1 || s.away || w.nav.pending(s) || (s.amN || 0) > t) continue; if (s.crate > 0) { s.carry = 'crate'; s.haul = .86; s.keepGoal = null; s.task = { k: 'ammo', st: 'bring', id: 0, n: s.crate, to: H.id, m: 0, loot: 0, t0: t, t1: t, c: 0 }; this.walk(s, this.stand(s, H)); continue; }
      if (H.crates + this.way(H.id) < H.def.crates - 1) { const e = this.nearest(s, this.around(s.team, H.x, H.y, RUN, 1, 0).filter(e => e.kind !== 'outpost'), RUN); if (e) { this.go(s, e, { n: 2, to: H.id }); s.keepGoal = null; continue; } }
      if (H.crates > 1) { const c = this.customer(sq.team, H.x, H.y, 70, sq); if (c && c.isSquad) { this.go(s, H, { n: 1, to: c.id }); s.keepGoal = null; continue; } } if (H.dist(s.x, s.y) > 5) { const [x, y] = H.at('door'), a = s.id * 1.9; w.squads_.send(s, { x: x + cos(a) * 1.3, y: y + sin(a) * 1.3, dir: H.dir, cover: 0 }, hot ? 1 : 0); }
    }
  }

  // --- the tick --------------------------------------------------------------------------------------------------------
  step() {
    const w = this.w, t = w.tick; if (t % 20 !== 5) return; this.list(); for (let i = this.boxes.length - 1; i >= 0; i--) if (t - this.boxes[i].t > OLD) this.drop(this.boxes[i]);
    // vehicles beside a base or a truck
    for (const v of w.veh) { if (v.dead || v.empty || v.away || v.cls === 'heli' || Math.abs(v.spd) > .5 || !v.guns.length && !v.def.smoke) continue; w[TURN] = v; let b = null; for (const id of this.stores[v.team]) { const e = w.byId.get(id); if (!e || e === v || !(e.isVeh ? len(e.x - v.x, e.y - v.y) < TRUCK && Math.abs(e.spd) < .5 : e.def.base && e.dist(v.x, v.y) < 12) || this.avail(e) < .05) continue; b = e; if (e.isVeh) break; } if (!b) continue; const o = w.vehicles.service?.(v, 0, .04); if (o?.ammo > 0) this.take(b, o.ammo * .5); }
    if (t % 1200 === 605) for (const s of w.str) { if (s.gone || s.built < 1 || !s.linked || s.def.base || !(s.crates < s.def.crates)) continue; let b = null, bd = 260; for (const e of w.str) if (e.team === s.team && !e.gone && e.def.base && e.built >= 1 && e.crates > 3) { const d = len(e.x - s.x, e.y - s.y); if (d < bd) { bd = d; b = e; } } if (b) { b.crates--; s.crates++; w.ev.push({ t: 'crates', id: s.id, x: s.x, y: s.y, z: s.z }); } } // along the trench, hand to hand
  }
  hash(h) { h.i(this.boxes.length); for (const b of this.boxes) h.i(b.id).n(b.x).n(b.y).n(b.n); for (const q of this.w.squads) h.n(q.ammo || 0); }
  check(bad) { for (const b of this.boxes) if (![b.x, b.y, b.h, b.n].every(Number.isFinite) || b.n < -1e-6 || b.n > 2.001) bad.push(`crate ${b.id} is broken (${b.n})`); for (const s of this.w.str) if (s.crates < 0 || !Number.isFinite(s.crates ?? 0)) bad.push(`structure ${s.kind} ${s.id} has ${s.crates} crates`); for (const s of this.w.sol) if (s.crate > 2 || s.crate < 0) bad.push(`soldier ${s.id} carries ${s.crate} crates`); }
}

