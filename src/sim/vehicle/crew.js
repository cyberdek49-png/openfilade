// People in vehicles. The crew is a hidden squad of kind 'crew' (sq.veh = vehicle) of named soldiers; passengers stay in their own squads.
//   seat numbers: 0 driver, 1 gunner, 2 commander, 3, 4 loaders; 10.. seats (inside, or in the open on pick-ups); 40.. places on the roof or the rear deck
//   s.open 0 inside (not drawn), 1 sits in the open, 2 stands in the open      v.line = men waiting at the rear door      v.out = getting out right now {sq, quick, open, t, slots}
//   v.empty = tick since which nobody is on board; whoever sends a squad into it ("mount") owns it      v.swapT = tick at which the next man takes over the wheel or the gun      v.hatch = tick until which the roof gunner looks out
import { clamp, sin, cos, atan2, len, turn, PI } from '../gmath.js';
import { INF } from '../nav.js';
import { OPEN, TOP, GUNCREW, MUZZLE } from './unit.js';
const DT = .05, SP = [0, 0, 0, 0, 0], RAD = PI / 180, SWAP = 60, DOOR = 19, STEPOFF = 8; // ticks: until the next man has taken over; between two men getting in; getting out

export const CREW = {
  // New crew for a vehicle that has just been built
  man(v) { const w = this.w, n = v.def.men; if (!n) return; const q = w.squads_.create(v.pl, 'crew', v.x, v.y, { roles: new Array(n).fill('crew'), dir: v.dir }); q.veh = v.id; v.cq = q.id; q.men.slice().forEach((s, i) => this.sit(v, s, i)); },
  // Where a seat is: [forward, height, right, facing, open] relative to the hull; null = inside
  spotOf(v, n) {
    if (n < 10) { if (v.def.towed) { if (v.towed) return null; const g = GUNCREW[n] || GUNCREW[4]; SP[0] = g[0]; SP[1] = 0; SP[2] = g[1]; SP[3] = g[2] * RAD; SP[4] = 2; return SP; } if (v.kind === 'technical' && n === 1) { const a = v.mounts[0].a, m = MUZZLE.technical.main; SP[0] = m[0] - cos(a) * .72; SP[1] = .76; SP[2] = -sin(a) * .72; SP[3] = a; SP[4] = 2; return SP; } if (v.kind === 'rebel4x4' && n === 0) { SP[0] = 0; SP[1] = .97; SP[2] = -.39; SP[3] = 0; SP[4] = 1; return SP; } return null; }
    const p = n >= 40 ? TOP[v.kind]?.[n - 40] : OPEN[v.kind]?.[n - 10]; if (!p) return null; SP[0] = p[0]; SP[1] = p[1]; SP[2] = p[2]; SP[3] = p[3] * RAD; SP[4] = 1; return SP;
  },
  // Puts a man where his seat is now. Gun crews walk to their places.
  place(v, s) {
    const p = this.spotOf(v, s.seat); if (!p) { s.x = v.x; s.y = v.y; s.h = v.h + 1; s.open = 0; s.spd = 0; if (!s.tgt) s.dir = s.aim = v.dir; return; } const x = v.x + v.c * p[0] - v.s * p[2], y = v.y + v.s * p[0] + v.c * p[2]; s.open = p[4]; s.stance = p[4] === 1 ? 1 : 0; s.up = true; s.cover = 0; s.lx = s.ly = 0;
    if (v.def.towed) { const dx = x - s.x, dy = y - s.y, d = len(dx, dy), k = Math.min(d, (d > 12 ? 5 : 3.1) * DT); if (d > .12) { s.x += dx / d * k; s.y += dy / d * k; s.spd = d > .6 ? 3 : 1; s.dir = turn(s.dir, atan2(dy, dx), .5); s.aim = s.dir; } else { s.spd = 0; s.dir = s.aim = turn(s.dir, v.dir + p[3], .2); } s.h = this.w.floorAt(s.x, s.y); return; }
    s.x = x; s.y = y; s.h = v.h + p[1] + sin(v.pitch) * p[0] - sin(v.roll) * p[2]; s.spd = 0; if (s.seat === 1) s.dir = s.aim = v.dir + p[3]; else { s.dir = v.dir + p[3]; if (!s.tgt && !s.act) s.aim = turn(s.aim, s.dir, 4 * DT); }
  },
  glue(v) { for (const s of v.crew) this.place(v, s); for (const s of v.riders) this.place(v, s); },
  sit(v, s, n) { const w = this.w; w.nav.cancel(s); w.squads_.leavePost(s); s.legs.length = 0; s.act = s.task = s.goal = s.back = null; s.mode = 2; s.veh = v.id; s.seat = n; s.spd = 0; s.inT = false; s.wade = 0; s.stance = 0; s.up = true; s.tgt = 0; s.burst = 0; const L = n < 10 ? v.crew : v.riders; if (!L.includes(s)) L.push(s); L.sort((a, b) => a.seat - b.seat); const x = s.x, y = s.y; this.place(v, s); if (v.def.towed && len(x - s.x, y - s.y) < 30) { s.x = x; s.y = y; } v.hpSoft = v.riders.some(m => m.open) ? 1 : 0; },
  offSeat(v, s) { for (const L of [v.crew, v.riders]) { const i = L.indexOf(s); if (i >= 0) L.splice(i, 1); } s.mode = 0; s.veh = 0; s.seat = -1; s.open = 0; s.stance = 1; s.tgt = 0; s.burst = 0; s.act = null; s.goal = null; s.legs.length = 0; v.hpSoft = v.riders.some(m => m.open) ? 1 : 0; },
  seatUsed(v, n) { for (const s of v.crew) if (s.seat === n) return true; for (const s of v.riders) if (s.seat === n) return true; return false; },
  vacant(v) { for (let k = 0; k < v.def.men; k++) if (!this.seatUsed(v, k)) return k; return -1; },
  // Seat for the next man who climbs in, -1 = full
  freeSeat(v) { const D = v.def, m = this.vacant(v); if (m >= 0 && (m === 0 || !D.seats || v.capT > this.w.tick)) return m; for (let k = 0; k < v.seats; k++) if (!this.seatUsed(v, 10 + k)) return 10 + k; for (let k = 0; k < v.top; k++) if (!this.seatUsed(v, 40 + k)) return 40 + k; return m; },
  // How many more people have room? sq = who wants to know: enemies only have room in abandoned vehicles
  room(v, sq = null) { const D = v.def; if (v.dead || v.towed || v.fireT || (D.dig || D.wounded) && !v.empty || v.auto && !v.empty) return 0; if (sq && sq.team !== v.team && !v.empty) return 0; const n = v.seats + (v.cls === 'heli' ? 0 : v.top) + Math.max(0, D.men - v.crew.length) - v.riders.length - v.line.length; return Math.max(0, n); },
  // Is somebody on his way to this vehicle or at its door?
  coming(v) { if (v.line.length) return true; for (const q of this.w.squads) if (q.team === v.team && (q.mv && q.mv.k === 'mount' && q.mv.v === v.id || q.order && q.order.t === 'mount' && q.order.v === v.id && q.men.some(s => !s.state && s.mode !== 2 && s.legs.some(l => l.k === 'mount')))) return true; return false; },

  // --- getting in --------------------------------------------------------------------------------------------------
  // A man has arrived at the vehicle: he queues up at the rear door
  board(s, v) { if (v.dead || s.state || s.mode === 2) return; if (v.cls === 'heli') { this.take(v, s); return; } if (v.line.includes(s.id)) return; if (!this.room(v, s.sq)) { this.leftOver(s, v); return; } v.line.push(s.id); s.act = { k: 'board', v: v.id, keep: 1, t: this.w.tick, f: 0 }; s.actT = 99; },
  leftOver(s, v) { const w = this.w, a = v.dir + PI + (s.id % 5 - 2) * .4, x = v.x + cos(a) * (v.rad + 5), y = v.y + sin(a) * (v.rad + 5), c = w.nav.nearest(x, y, INF, 0, 5); if (c >= 0) { const [px, py] = w.nav.pt(c, INF); w.squads_.send(s, { x: px, y: py, dir: v.dir, cover: 0 }); } },
  queueing(s, A) {
    const w = this.w, t = w.tick, v = w.byId.get(A.v), k = v ? v.line.indexOf(s.id) : -1; if (!v || v.dead || k < 0) return false; if (v.team !== s.team && !v.empty || t - A.t > 600) { v.line.splice(k, 1); this.leftOver(s, v); return false; } v.wait = Math.max(v.wait, t + 40); s.stance = 0; s.up = true;
    const r = v.box[0] + .8 + k * .85, q = k ? (k & 1 ? 1 : -1) * .35 : 0, dx = v.x - v.c * r - v.s * q - s.x, dy = v.y - v.s * r + v.c * q - s.y, d = len(dx, dy); if (d > .22) w.inf.go(s, dx / d, dy / d, k ? 2.4 : 2.8, d); else { s.spd = 0; s.dir = turn(s.dir, v.dir, .3); s.aim = s.dir; }
    if (!k && !A.f) A.f = t; if (!k && t >= v.doorT && Math.abs(v.spd) < .4 && (d < .6 || t - A.f > 60)) { v.line.shift(); v.doorT = t + DOOR; this.take(v, s); return false; }
  },
  take(v, s) {
    const w = this.w, n = this.freeSeat(v), q = s.sq; if (n < 0) { this.leftOver(s, v); return false; } if (v.empty) this.capture(v, s); if (n < 10) this.joinCrew(v, s, n); else this.sit(v, s, n); w.ev.push({ t: 'load', id: v.id, s: s.id, n: v.riders.length }); if (!q.gone && !q.veh && q.men.length && q.men.every(m => m.mode === 2 || m.state)) { q.order = q.mv = null; q.moving = false; w.ev.push({ t: 'boarded', id: v.id, sq: q.id }); if (q.queue.length) { q.queue.length = 0; } } return true;
  },
  // The first man in an abandoned vehicle decides whose it is from now on
  capture(v, s) { const w = this.w, from = v.pl; v.empty = 0; v.capT = w.tick + 600; v.swapT = 0; if (v.pl === s.pl) return; v.pl = s.pl; v.team = s.team; v.seen.fill(0); v.order = null; v.queue.length = 0; v.hold = false; w.ev.push({ t: 'capture', id: v.id, pl: s.pl, from }); w.note(s.pl, 'captured', v, { kind: v.kind }); w.note(from, 'taken', v, { kind: v.kind }); },
  // A soldier becomes a member of the crew and leaves his squad
  joinCrew(v, s, n) {
    const w = this.w, q = s.sq; let c = v.cq ? w.byId.get(v.cq) : null; if (!c || c.gone) { c = w.squads_.create(v.pl, 'crew', v.x, v.y, { roles: [] }); c.veh = v.id; v.cq = c.id; } if (q !== c) { const i = q.men.indexOf(s); if (i >= 0) q.men.splice(i, 1); s.sq = c; c.men.push(s); c.n0 = c.men.length; if (!q.men.length) { this.fold(q); w.ev.push({ t: 'crewed', id: v.id, pl: v.pl, sq: q.id }); } } const L = v.riders.indexOf(s); if (L >= 0) v.riders.splice(L, 1); this.sit(v, s, n);
  },
  // Takes a squad without men off the list: nobody died, so nobody mourns
  fold(q) { const w = this.w, i = w.squads.indexOf(q); w.nav.cancel(q); q.gone = 1; q.mv = null; if (i >= 0) w.squads.splice(i, 1); w.byId.delete(q.id); },

  // --- getting out -------------------------------------------------------------------------------------------------
  // o.sq = only this squad, o.quick = all at once, o.open = only those in the open, o.dir = way to face
  unload(v, o = {}) {
    const w = this.w, t = w.tick; if (!v.riders.some(s => !s.state && (!o.sq || s.sq.id === o.sq) && (!o.open || s.open))) return false; if (v.out) { if (o.quick) v.out.quick = 1; if (v.out.sq !== (o.sq || 0)) v.out.sq = 0; if (!o.open) v.out.open = 0; return true; }
    v.out = { sq: o.sq || 0, quick: o.quick || 0, open: o.open || 0, dir: o.dir, t, slots: {} }; v.doorT = Math.max(v.doorT, t + (o.quick ? 0 : 10)); if (!o.quick && (t - v.hitT < 120 || t - v.contact < 100) && v.thK > .2) this.launchers(v, 0, 1); return true; // smoke first, then the ramp
  },
  stepOut(v) { const t = this.w.tick, O = v.out; if (!O.quick && Math.abs(v.spd) > .3 && t - O.t < 160) return; const L = v.riders.filter(s => !s.state && (!O.sq || s.sq.id === O.sq) && (!O.open || s.open)); if (!L.length) { v.out = null; v.doorT = t + 16; v.stopT = t; return; } if (O.quick) { for (let i = 0; i < 2 && i < L.length; i++) this.getOff(v, L[i], 1); return; } if (t < v.doorT) return; v.doorT = t + STEPOFF; this.getOff(v, L[0], 0); },
  getOff(v, s, quick) {
    const w = this.w, t = w.tick, O = v.out, q = s.sq, foe = v.thK > .2 && t - v.thT < 400, face = O?.dir ?? (foe ? atan2(v.thy - v.y, v.thx - v.x) : v.dir); let S = O?.slots[q.id]; if (!S) { // places around the rear, behind whatever gives cover there
      const M = v.riders.filter(m => m.sq === q && !m.state), r = v.box[0] + (quick ? 5 : 6.5); let x = v.x - v.c * r, y = v.y - v.s * r; const c = w.nav.nearest(x, y, INF, 0, 7); if (c >= 0) [x, y] = w.nav.pt(c, INF); const P = w.squads_.slots(x, y, face, M, { R: quick ? 14 : 12 }); S = {}; M.forEach((m, i) => { S[m.id] = P[i]; }); if (O) O.slots[q.id] = S; }
    this.eject(v, s, quick ? 0 : 1); if (quick) s.supp = Math.max(s.supp, .35); const g = S[s.id]; if (g) w.squads_.send(s, g, quick ? 1 : 0); w.ev.push({ t: 'exit', id: v.id, s: s.id }); if (!v.riders.some(m => m.sq === q)) { q.dir = face; q.moving = true; if (q.after) { const o = q.after; q.after = null; w.squads_.start(q, o); } else w.ev.push({ t: 'dismounted', id: v.id, sq: q.id }); }
  },
  // Everybody leaves for good: the vehicle burns or was given up
  bailOut(v) {
    const w = this.w, t = w.tick, q = v.cq ? w.byId.get(v.cq) : null; if (v.dead) return; let n = 0; v.line.length = 0; for (const s of v.riders.slice()) { this.getOff(v, s, 1); n++; } v.out = null; for (const s of v.crew.slice()) { this.eject(v, s); s.supp = .45; n++; } if (q) { q.veh = 0; v.cq = 0; if (q.men.length) this.runFrom(q, v, v.fireT ? 16 : 9); else this.fold(q); } if (n) w.ev.push({ t: 'bail', id: v.id, n }); this.stop(v); v.empty = t; v.why = null; v.direct = null; v.hatch = 0;
  },
  // A man in the open who was killed falls off
  fallOff(v, s) { const h = s.h; this.eject(v, s); s.state = 2; s.h = Math.max(s.h, h - .4); },

  // --- every tick --------------------------------------------------------------------------------------------------
  // Called for every man on board before the vehicle moves
  rider(s) {
    const w = this.w, v = w.byId.get(s.veh); if (!v || !v.isVeh) { s.mode = 0; s.veh = 0; s.seat = -1; s.open = 0; return; } if (v.cls === 'heli' && w.air) return; this.place(v, s); if (!s.open || s.seat < 10 || v.dead) { s.tgt = 0; s.burst = 0; if (s.act) s.act = null; return; } s.ride = 1 + Math.abs(v.spd) * .13; if (s.act) { w.inf.doAct(s); if (s.act) return; } w.inf.fight(s, false); // men in the open shoot while driving, just less well
  },
  crewStep(v) {
    const w = this.w, t = w.tick, D = v.def; let lost = 0; for (const L of [v.crew, v.riders]) for (let i = L.length - 1; i >= 0; i--) { const s = L[i], here = s.mode === 2 && s.veh === v.id; if (here && (!s.state || s.state === 1 && D.wounded)) continue; lost = 1; L.splice(i, 1); if (here && s.open && s.state === 2) this.fallOff(v, s); } if (lost) v.hpSoft = v.riders.some(m => m.open) ? 1 : 0;
    if (v.line.length && t % 10 === 0) for (let i = v.line.length - 1; i >= 0; i--) { const s = w.byId.get(v.line[i]); if (!s || s.state || s.act?.k !== 'board' || s.act.v !== v.id) v.line.splice(i, 1); }
    if ((t + v.id) % 4 === 0) for (const s of v.riders) { const q = s.sq, o = s.state ? null : q?.order; /* a wounded man stays on board */ if (!o || q.veh || o.t === 'mount' && o.v === v.id) continue; w.nav.cancel(q); q.after = o; q.order = q.mv = null; q.moving = false; this.unload(v, { sq: q.id }); break; } // a new order for passengers: get out first
    v.door += clamp((v.out || v.line.length || v.doorT > t ? 1 : 0) - v.door, -DT * 1.2, DT * 2.2); if (!D.men) return; const C = v.crew; if (C.length >= D.men) { v.swapT = 0; return; } if (lost && v.cq) { const q = w.byId.get(v.cq); if (q && !q.men.length) { this.fold(q); v.cq = 0; } } if (v.empty || v.medOut > t) return; // medOut: the medics of an ambulance are outside at work, sim/medic/ambulance.js
    const need = !C.length || C[0].seat ? 0 : v.guns.length && D.men > 1 && !C.some(s => s.seat === 1) ? 1 : -1; if (need < 0) return; const b = C.find(s => s.seat === 2) || C.find(s => s.seat > 2) || (need ? null : C.find(s => s.seat === 1)) || v.riders.find(s => !s.state); if (!b) { if (!C.length) this.abandon(v); return; }
    if (!v.swapT) { v.swapT = t + SWAP; w.ev.push({ t: 'hitcrew', id: v.id, seat: need }); if (!need && !v.auto) w.note(v.pl, 'driver', v); return; } if (t < v.swapT) return; v.swapT = 0; if (b.seat < 10) { b.seat = need; C.sort((a, b) => a.seat - b.seat); } else this.joinCrew(v, b, need); w.ev.push({ t: 'swap', id: v.id, seat: need, s: b.id });
  },
  // Nobody left: the vehicle stands there for whoever wants it
  abandon(v) { const w = this.w; v.empty = w.tick || 1; v.swapT = 0; this.stop(v); v.why = null; v.direct = null; v.hatch = 0; w.ev.push({ t: 'empty', id: v.id }); if (!v.auto) w.note(v.pl, 'vempty', v, { kind: v.kind }); },
  // The crew patches itself up when it has peace
  rest(v) { const t = this.w.tick; if (t - v.hitT < 600) return; for (const s of v.crew) if (s.hp < 100) s.hp = Math.min(100, s.hp + .6); },
};
