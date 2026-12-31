// Wounds and everything that is done about them. A man at 0 hit points lies there and calls; how long he lives depends on how often he was hit before.
// The parts live in src/sim/medic/: rescue.js (what comrades do: smoke, running out, dragging, the rope, treatment; how he crawls to cover himself), beds.js (tent, aid post below ground, the way back to the squad), litter.js (medevac men with a stretcher), ambulance.js, fallen.js (the dead are brought in when nobody wounded is left).
//
// A WOUNDED MAN p (p.state 1), for the interface and the renderer
//   p.bleed seconds left, p.bleed0 what they were at the start (the clock stands still while somebody treats, drags or carries him)      p.need 1 nobody comes | 2 helper on his way | 3 being treated | 4 dragged or carried | 5 in a bed or in an ambulance
//   p.helper = id of the helper      p.careT = seconds until he is on his feet again (need 3 and 5)      p.hot 0 quiet | 1 an enemy can shoot at whoever helps him | 2 an enemy is close by      p.crawl = tick at which he last crawled: he lies on his belly, head first along p.dir      p.toAmb = id of the ambulance a medic crawls back to
//   p.drag 1 moves over the ground, his picture turns with p.dir      p.act {k: 'towed', ph: 'grab' | 'tow', by}      mode 5 carried: p.by = id of the man who has him over his shoulder, p.lit = id of the stretcher, p.tent + p.bed = bed of a structure      mode 2 in an ambulance
// OTHER MEN
//   s.cut 1 bleeds slowly, s.band 1 bandaged, s.limp 1 limps until a tent has healed him, s.away 1 walks back to his squad, s.cross 1 + s.disarmed 1 crew of an ambulance (medevac men: disarmed), s.tent + mode 5 + state 0 rests in a bed
//   s.task {k: 'revive', id, st: 'go' | 'drag' | 'care' | 'cover' | 'rope'}   {k: 'haul', id, by} second man at the rope   {k: 'bear', lit, id} at the stretcher   {k: 'amb', v, id, st} crew of an ambulance   {k: 'heal', s} on his way to a bed
//   s.act {k: 'revive', id} kneels beside him, s.actT = seconds left   {k: 'treat', id} loads him   {k: 'drag', id}   {k: 'rope', ph: 'throw' | 'wind' (he pulls a rope back that fell short) | 'haul', to, n: 1 | 2}   {k: 'bandage'}   {k: 'helpup', id} and {k: 'pulledup', by}: face to face, .95 m apart, 2.4 s   {k: 'bear', lit}
//   s.carry 'drag' | 'man' (over the shoulder), s.bear 1 front | 2 rear end of the stretcher, s.roll 1 carries it folded
// ORDERS     heal {s: tent | aid post} the hurt go to bed, the others wait outside      revive {id} the best man of the squad goes      COMMAND  aid {ids, id} squads and ambulances go to this wounded man
// EVENTS     down {id, x, y, dx, dy, by, why}   up {id, by}   drag {id, by}   line {k: 'throw' | 'miss' | 'got' | 'in', id: thrower, to, x, y, z, tx, ty, tz, T}   litter {k: 'load' | 'lift' | 'down', id, p, a, b, x, y}   aid {k: 'go' (an ambulance sets out for him) | 'out' | 'lift' | 'load' | 'in', v, id, p}   bed {id, at}   healed {id, at, x, y}
//            body {k: 'up' | 'down' | 'in', id, ...} the dead are carried away, see fallen.js      care {id: the wounded man, by, x, y, z} treatment begins   band {id, x, y, z} he bandages himself      say {k: 'medic' calls | 'treat' | 'rope' | 'rope_got' | 'healed'}      NOTES  notent (no tent for the order heal), healthy (nobody is hurt)
// Worlds without build.js never call step(): first aid by comrades works there too, tents and ambulances do not exist.
import { TURN } from './fault.js'; import { pow, len, atan2 } from './gmath.js';
import { NEAR, SLOT } from './near.js';
import { RESCUE } from './medic/rescue.js';
import { BEDS } from './medic/beds.js';
import { LITTER } from './medic/litter.js';
import { AMBULANCE } from './medic/ambulance.js';
import { FALLEN } from './medic/fallen.js';
const DT = .05, SEE = 170, CLOSE = 22, CUT = .3; // metres at which an enemy makes a place dangerous; at which nobody goes there; hit points a second lost through an open wound
export const BLEED = 104, REVIVE = 11.5, REVIVE_MEDIC = 6, HEAL = 30;

export class Medical {
  constructor(w) {
    this.w = w; this.lits = []; this.litN = 1; this.bodies = []; const M = () => w.medical; for (const k of ['revive', 'bandage', 'treat', 'drag', 'rope', 'helpup', 'pulledup', 'bear']) w.acts[k] = (s, A) => M()['a_' + k](s, A);
    w.orders.heal = (sq, o) => M().healOrder(sq, o); w.ticks.heal = (sq, o, men) => M().healTick(sq, o, men); w.ticks.tend = (sq, o, men) => M().tendTick(sq, o, men); w.orders.revive = (sq, o) => { sq.order = null; M().aid(sq, w.byId.get(o.id)); for (const s of sq.fit) if (!s.goal && !s.task) s.goal = w.squads_.here(s, sq.dir); };
    w.cmds.aid = (w, c) => { const p = w.byId.get(c.id); if (!p || p.state !== 1 || p.team !== w.players[c.p].team) return; for (const u of w.mine(c)) M().aid(u, p); };
  }
  // A man falls. Those who sit in a vehicle or hang under a parachute do not survive it.
  down(s, sh, why, dx, dy) {
    const w = this.w, t = w.tick; if (s.mode === 2) { w.combat.kill(s, sh, why); return; } this.hands(s); if (s.tent) { const T = w.byId.get(s.tent); if (T?.beds?.[s.bed] === s.id) T.beds[s.bed] = 0; s.tent = 0; if (s.mode === 5) s.mode = 0; } s.state = 1; s.hp = 0; s.bleed = BLEED * pow(.6, s.downs); s.bleed0 = s.bleed; s.downs++; s.tgt = 0; s.act = null; s.task = null; s.legs.length = 0; w.nav.cancel(s); w.squads_.leavePost(s); s.goal = null; s.keepGoal = null; s.stance = 2; s.spd = 0; s.dash = 0; s.away = 0; s.cut = 0; s.band = 0; s.fdx = dx; s.fdy = dy; s.downT = t; if (s.tn) s.tn = null;
    s.helper = 0; s.need = 1; s.careT = 0; s.hot = 1; s.tx = s.thx; s.ty = s.thy; s.smk = 0; s.smN = 0; s.noGo = 0; s.noWay = 0; s.want = 0; s.wantT = 0; s.ropeN = 0; s.ropeT = 0; s.drag = 0; s.dragT = 0; s.cr = null; s.toAmb = 0; s.by = s.lit = 0; w.ev.push({ t: 'down', id: s.id, x: s.x, y: s.y, dx, dy, by: sh?.id, why }); w.ev.push({ t: 'say', k: 'medic', id: s.id });
  }
  // Every tick for every wounded man, wherever he is
  bleed(p) {
    const w = this.w, t = w.tick; if (p.mode === 2) { p.need = 5; return; } if (p.mode === 5) { this.held(p); return; } const h = p.helper ? w.byId.get(p.helper) : null, on = h && !h.state && h.task?.id === p.id; if (p.helper && !on) p.helper = 0; const care = on && h.act?.id === p.id && (h.act.k === 'revive' || h.act.k === 'treat'); if (p.drag && t - p.dragT > 2) this.letGo(p);
    p.need = care ? 3 : p.drag ? 4 : p.helper ? 2 : 1; p.careT = care && h.act.k === 'revive' ? h.actT : 0; if (!care && !p.drag) { p.bleed -= DT; if (p.bleed <= 0) { w.combat.kill(p, null, 'bled'); return; } } if (p.mode === 0) p.h += (w.floorAt(p.x, p.y) + (p.drag ? this.bump(p) : 0) - p.h) * .2;
    if ((t + p.id) % 10 === 0) this.look(p); if (p.need === 1 && (t - p.downT) % 160 === 120) w.ev.push({ t: 'say', k: 'medic', id: p.id });
    if (p.mode === 0 && p.need < 3) this.creep(p);
  }
  // Can somebody kneel beside him? Looks from the nearest enemies to this place, through smoke and walls
  look(p) {
    const w = this.w, t = w.tick, F = w.foes[p.team]; p.hot = 0; if (p.mode === 4) { for (const e of F.sol) if (e.mode === 4 && len(e.x - p.x, e.y - p.y) < 16 && w.tunnels.line(p.x, p.y, e.x, e.y)) p.hot = 2; return; } const L = [], see = (x, y, z) => { let k = w.grid.sight(x, y, z, p.x, p.y, p.h + .9); if (k > .2 && w.combat.smoke.length) k *= w.combat.smokeBlock(x, y, p.x, p.y); return k > .2; };
    const I = w[NEAR], T = p.team; for (let q = I.around(p.x, p.y, SEE) - 1; q >= 0; q--) { const e = w.sol[I.out[q]]; if (!(e[SLOT] & 1) || e.team === T || e.mode > 1 || e.disarmed) continue; const d = len(e.x - p.x, e.y - p.y), n = L.length; if (!(d < SEE) || n === 4 && (d > L[3][0] || d === L[3][0] && e.id > L[3][1].id) || !(d < 10 || e.seen[T] > t - 100 || !w.rules.fog)) continue; let i = n < 4 ? n : 3; while (i > 0 && (L[i - 1][0] > d || L[i - 1][0] === d && L[i - 1][1].id > e.id)) { L[i] = L[i - 1]; i--; } L[i] = [d, e]; } // the four nearest
    for (let i = 0; i < L.length && i < 4 && p.hot < 2; i++) { const [d, e] = L[i]; if (d < 8 && Math.abs(e.h - p.h) < 2.2) { p.hot = 2; p.tx = e.x; p.ty = e.y; } else if (see(e.x, e.y, e.h + (e.stance === 2 ? .4 : e.stance ? 1 : 1.6))) { if (!p.hot) { p.tx = e.x; p.ty = e.y; } p.hot = d < CLOSE ? 2 : 1; } }
    if (!p.hot) for (const v of F.veh) if (!v.empty && v.guns.length && v.cls !== 'heli' && v.seen[p.team] > t - 100 && len(v.x - p.x, v.y - p.y) < 200 && see(v.x, v.y, v.h + v.box[2] * .8)) { p.hot = 1; p.tx = v.x; p.ty = v.y; break; } if (!p.hot && t - p.fireT < 50 && p.mode === 0 && !w.earth.inside(p.x, p.y) && w.combat.smokeBlock(p.x, p.y, p.thx, p.thy) > .3) { p.hot = 1; p.tx = p.thx; p.ty = p.thy; }
  }
  // Mode 5: on a shoulder, on a stretcher (litter.js moves him) or in a bed
  held(p) {
    const w = this.w; if (p.by) { const c = w.byId.get(p.by); if (!c || c.state || c.mode > 1 || c.task?.id !== p.id) { this.lay(p, c); return; } p.x = c.x; p.y = c.y; p.h = c.h; p.dir = c.dir; p.need = 4; return; } if (p.lit) { p.need = 4; if (!this.lits.some(L => L.id === p.lit)) this.lay(p); return; }
    if (p.tent) { p.need = 5; p.healT -= DT; p.careT = p.healT; if (p.healT <= 0) this.discharge(p); return; } this.lay(p);
  }
  // Puts him down where he is (c = the man who carried him)
  lay(p, c = null) { const w = this.w; if (p.dead) { this.bodyDown(p, c); return; } p.by = p.lit = 0; p.helper = 0; p.need = 1; p.act = null; p.drag = 0; p.hot = 1; p.downT = Math.min(p.downT, w.tick - 60); p.cr = null; if (c && c.mode === 1 && w.grid.buildings[c.b] && !w.grid.buildings[c.b].dead) { p.mode = 1; p.b = c.b; p.fl = c.fl; w.grid.buildings[c.b].men++; p.x = c.x; p.y = c.y; return; } p.mode = 0; p.b = -1; if (!w.squads_.free(p.x, p.y)) { const q = w.nav.nearest(p.x, p.y, 0, 0, 8); if (q >= 0) { [p.x, p.y] = w.nav.pt(q, 0); w.moved(p); } } }
  // Takes him up from the ground (also from the floor of a house)
  lift(p, o) { const w = this.w; if (p.dead) { this.bodyUp(p, o); return; } if (p.mode === 1) { const b = w.grid.buildings[p.b]; if (b) b.men--; p.b = -1; p.fl = 0; p.stairH = undefined; } p.mode = 5; p.helper = 0; p.drag = 0; p.act = null; p.cr = null; p.need = 4; p.legs.length = 0; }
  // Nothing in his hands any more
  hands(s) { s.carry = 0; s.haul = 0; s.bear = 0; s.roll = 0; }
  // On his feet again
  up(p, s) {
    const w = this.w, t = w.tick; p.state = 0; p.hp = 58; p.supp = .5; p.helper = 0; p.need = 0; p.careT = 0; p.stance = 2; p.bleed = 0; p.goal = null; p.legs.length = 0; p.act = p.task = null; p.drag = 0; p.band = 1; p.bnd = 1; p.limp = 1; p.cut = 0; p.cutT = t; p.hitT = Math.min(p.hitT, t - 100); p.next = t + 12; p.cr = null; w.ev.push({ t: 'up', id: p.id, by: s?.id }); if (s) s.xp++;
    if (s && p.mode === 0 && s.mode === 0 && !p.hot && t - s.sq.contact > 120 && s.supp < .3) { s.act = { k: 'helpup', id: p.id, keep: 1, t: 0 }; p.act = { k: 'pulledup', by: s.id, keep: 1, t: 0 }; s.actT = p.actT = 9; s.dir = s.aim = atan2(p.y - s.y, p.x - s.x); s.stance = 0; return; } if (p.mode !== 4) this.rejoin(p); if (s) this.back(s);
  }
  // Own wounds: they bleed until a bandage is on. Every 8 ticks.
  wounds(sq, s) {
    const w = this.w, t = w.tick; if (s.hitT > (s.cutT ?? -999)) { s.cutT = s.hitT; if (s.hp < 88) { s.cut = 1; s.band = 0; } } if (s.mode === 2 || s.mode === 3 || s.mode === 5) return; if (s.cut && s.hp > 10) s.hp = Math.max(10, s.hp - CUT * .4); if (!s.cut && (s.band || s.hp >= 70 || sq.order?.t === 'heal') || s.act || s.task && s.task.k !== 'work' || s.legs.length || s.supp > .35 || t - s.hitT < 50 || t - s.fireT < 40 || s.tgt && s.hp > 45 || s.lift || s.tn) return;
    w.works?.free(s); s.act = { k: 'bandage' }; s.actT = 10; w.ev.push({ t: 'band', id: s.id, x: s.x, y: s.y, z: s.h, snd: 'bandage' });
  }
  a_bandage(s) { if (s.supp > .7 || this.w.tick - s.hitT < 3) return false; s.spd = 0; s.stance = 1; if (s.cover || s.post) s.up = false; if (s.actT <= 0) { s.hp = Math.min(100, s.hp + (s.bnd ? 6 : 24)); s.bnd = 1; s.band = 1; s.cut = 0; } return true; }
  a_treat(s, A) { const p = this.who(A.id, A.dead); if (!p || p.state !== 1 || s.supp > .95) return false; s.spd = 0; s.stance = 1; s.dir = s.aim = atan2(p.y - s.y, p.x - s.x); return true; }

  // --- the clock of the module (needs build.js) ----------------------------------------------------------------------
  start() { this.on = 1; }
  step() { const w = this.w, t = w.tick; this.stepBeds(); this.stepFallen(); if (this.lits.length) this.stepLits(); if (t % 20 === 5) this.dispatch(); for (const v of w.veh) if (v.kind === 'ambulance') { w[TURN] = v; this.ambulance(v); } }
  hash(h) { for (const s of this.w.sol) if (s.state === 1) h.n(s.bleed).i(s.helper | 0).i(s.need | 0); else if (s.tent) h.i(s.tent).n(s.healT || 0); for (const L of this.lits) h.i(L.id).i(L.p).i(L.a | 0).i(L.b | 0); for (const v of this.w.veh) if (v.amb) h.i(v.amb.m.length).i(v.amb.id | 0).i(v.amb.fallen | 0); for (const p of this.bodies) h.i(p.id).n(p.x).n(p.y); }
  check(bad) {
    const w = this.w; for (const s of w.sol) { if (s.state > 1) continue; if (s.mode === 5 && !s.tent && !s.lit && !s.by) bad.push(`man #${s.id} is carried by nobody`); if (s.state === 1 && !(s.bleed > 0)) bad.push(`wounded #${s.id} without a clock`); if (s.tent) { const T = w.byId.get(s.tent); if (T && !T.gone && T.beds?.[s.bed] !== s.id) bad.push(`man #${s.id} lies in a bed that does not know him`); } if ((s.bear || s.carry === 'man') && s.task?.k !== 'bear' && s.task?.k !== 'amb') bad.push(`man #${s.id} carries nothing`); }
    for (const p of this.bodies) if (p.mode === 5 && !p.by && !p.lit) bad.push(`the dead man #${p.id} is carried by nobody`);
    for (const T of w.str) if (T.beds && !T.gone) { const S = T.beds.filter(Boolean); if (new Set(S).size !== S.length) bad.push(`tent #${T.id}: one man in two beds`); }
  }
}
Object.assign(Medical.prototype, RESCUE, BEDS, LITTER, AMBULANCE, FALLEN);
