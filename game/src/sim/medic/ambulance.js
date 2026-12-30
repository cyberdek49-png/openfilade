// The ambulance: waits in front of its tent (or where the player left it), drives to wounded men nobody looks after, turns its rear to them, puts up smoke if there is shooting. Its two unarmed medics run out of the back, into houses and up to roofs too, carry the men over the shoulder into the vehicle, up to four, and at the tent from the vehicle into the beds.
// Part of the class Medical (sim/medical.js), which also lists the fields and events.
//   v.amb = {st, t, m: [ids of the medics who are outside], id: wounded man it drives to, want: one the player pointed at, x, y, set: 1 = the player chose this waiting place, smT}
//     st: 'park' waits | 'go' on its way to a wounded man | 'work' medics are out | 'home' on its way to the tent | 'unload' they carry them in | 'ordered' does what the player said
//   v.medOut = tick until which the crew counts as present although it is outside (vehicle/crew.js), v.recall = order that begins as soon as the medics are back
//   task of a medic {k: 'amb', v, id, st: 'go' | 'lift' | 'carry' | 'in' | 'bring', t}
import { INF } from '../nav.js';
import { atan2, cos, sin, len, PI } from '../gmath.js';
const RANGE = 170, RUN = 60, LIFT = 32, TAKE = 18, SHOULDER = .75, RAMP = 10, BOARD = 1200; // metres from the waiting place; how far a medic runs from the vehicle; ticks to get a man onto the shoulder on the ground, out of the vehicle; share of the walking speed with him; ticks until the ramp is down; until men are treated on board because there is no tent

export const AMBULANCE = {
  // Whoever belongs to the crew of an ambulance is a medic: green cross, no weapon
  medicOf(s) { s.cross = 1; s.disarmed = 1; s.next = 1e9; s.tgt = 0; s.role0 = s.role; s.role = 'medic'; s.smokes = Math.max(s.smokes, 3); },
  // Their vehicle is gone: a soldier who had taken over the wheel is a soldier again, the others stay medics on foot
  back2arms(s) { s.cross = 0; if (s.role0 && s.role0 !== 'crew') { s.role = s.role0; s.disarmed = 0; s.next = this.w.tick + 20; } },
  loadOf(v) { return v.riders.filter(s => s.state === 1); },
  tail(v, r = .9) { return [v.x - v.c * (v.box[0] + r), v.y - v.s * (v.box[0] + r)]; },
  release(v, A) { const p = A.id && this.w.byId.get(A.id); if (p && p.amb === v.id) p.amb = 0; A.id = 0; },
  // Every tick for every ambulance
  ambulance(v) {
    const w = this.w, t = w.tick, V = w.vehicles; let A = v.amb; if (v.dead || v.empty) { if (A) { this.release(v, A); for (const id of A.m) { const s = w.byId.get(id); if (s && !s.state && s.task?.k === 'amb') { s.task = null; s.act = null; this.hands(s); } } v.amb = null; v.medOut = 0; v.recall = null; } return; }
    if (!A) A = v.amb = { st: 'park', t: t - 20, m: [], id: 0, want: 0, x: 0, y: 0, set: 0, smT: 0 }; for (const s of v.crew) if (!s.cross) this.medicOf(s);
    for (let i = A.m.length - 1; i >= 0; i--) { const s = w.byId.get(A.m[i]); if (!s || s.state || s.mode === 2 || s.task?.k !== 'amb') { A.m.splice(i, 1); continue; } this.medic(v, A, s); } v.medOut = A.m.length ? t + 10 : 0; if (A.m.length) v.doorT = Math.max(v.doorT, t + 12);
    if (v.recall && !A.m.length) { const o = v.recall; v.recall = null; V.begin(v, o); } if ((t + v.id) % 5 || v.towed || v.fireT) return;
    if (v.recall || v.order || v.queue.length) { if (A.st !== 'ordered') { this.release(v, A); A.st = 'ordered'; } A.x = v.x; A.y = v.y; A.set = 1; A.t = t; return; } if (A.st === 'ordered') { A.st = 'park'; A.t = t - 20; } // where the player sent it is its place from now on
    const L = this.loadOf(v), p = A.id ? w.byId.get(A.id) : null, still = Math.abs(v.spd) < .4; if (A.want && A.st !== 'work' && A.st !== 'unload' && A.want !== A.id) { const q = w.byId.get(A.want); A.want = 0; if (q && q.state === 1 && q.mode < 2 && !this.toMan(v, A, q)) w.note(v.pl, 'noroute', v); return; }
    switch (A.st) {
      case 'park': { if (t - A.t < 20) return; A.t = t; if (L.length < v.seats) { const q = this.casualty(v, A); if (q && this.toMan(v, A, q)) return; } if (L.length) { A.st = 'home'; A.t = t; A.n = 0; return; } this.wait(v, A); return; }
      case 'go': if (!this.needs(p, v)) { this.release(v, A); A.st = 'park'; A.t = t - 20; if (!L.length) V.halt(v); return; } p.ambT = t + 400; if (v.arrived && still) { this.arriveAt(v, A, p); return; } if (v.noway || t - A.t > 1800) { p.noAmb = t + 900; this.release(v, A); A.st = 'park'; A.t = t; return; }
        if (!v.goal && !v.req && !v.way && !v.arrived) { this.release(v, A); A.x = v.x; A.y = v.y; A.set = 1; A.st = 'park'; A.t = t + 300; return; } /* somebody stopped it: it stays here for a while */ if (len(p.x - A.px, p.y - A.py) > 7) this.toMan(v, A, p); return;
      case 'work': this.work(v, A, L); return;
      case 'home': { const T = this.tentNear(v.team, v.x, v.y); if (!T) { if (t - A.t > BOARD) { this.aboard(v, L[0]); A.t = t - BOARD + 40; if (L.length < 2) { A.st = 'park'; A.t = t; } } return; } if (!L.length) { A.st = 'park'; A.t = t; return; } const P = this.place(v, T); const near = len(v.x - P[0], v.y - P[1]) < 5; if (still && (near && (v.arrived && v.face === null || !v.goal && !v.req && !v.way && v.face === null || v.arrived && t - v.arrived > 200) || A.n > 3 && len(v.x - T.x, v.y - T.y) < 34)) { V.halt(v); A.st = 'unload'; A.t = t; A.T = T.id; return; } // it turns round first, if there is room for it
        if (v.goal || v.req || v.way || near && v.arrived || v.noway && t - v.noway < 100) return; if (++A.n > 8) { this.aboard(v, L[0]); return; } V.drive(v, P[0], P[1], { dir: P[2] }); return; }
      case 'unload': this.unloadAt(v, A, L); return;
    }
  },
  // Is he still waiting for this ambulance?
  needs(p, v) { if (!p || p.state !== 1 || p.mode > 1 || p.hot === 2 || p.lit) return false; const h = p.helper ? this.w.byId.get(p.helper) : null; return !h || h.task?.k === 'amb' && h.task.v === v.id; },
  // Who is fetched next? Only men nobody looks after
  casualty(v, A) {
    const w = this.w, t = w.tick; if (v.hold || v.imm || v.hp < v.def.hp * .35 || !v.crew.length) return null; const [cx, cy] = this.home(v, A); let b = null, bs = 1e9; for (const p of w.downs[v.team]) {
      if (p.mode > 1 || p.helper || p.lit || p.hot === 2 || t - p.downT < 120 || t < (p.noAmb || 0) || p.amb && p.amb !== v.id && t < p.ambT || p.want && p.want !== v.id && t < p.wantT) continue; const d = len(p.x - v.x, p.y - v.y); if (len(p.x - cx, p.y - cy) > RANGE && d > RUN || d * 1.3 / 7 + 8 > p.bleed) continue; const k = d + (p.hot ? 70 : 0) + (p.mode ? 20 : 0) + p.bleed * .3; if (k < bs) { bs = k; b = p; } } return b;
  },
  // Where it stands while he is loaded: nine to sixteen metres from him, on the side away from the enemy, out of sight if possible, its rear to him
  toMan(v, A, p) {
    const w = this.w, t = w.tick, V = w.vehicles, D = len(p.x - v.x, p.y - v.y); let x0 = p.x, y0 = p.y; if (p.mode === 1) { let bd = 1e9; for (const d of w.grid.buildings[p.b].doors) { const m = len(d.x - v.x, d.y - v.y); if (m < bd) { bd = m; x0 = d.x; y0 = d.y; } } } const hot = p.hot || t - p.fireT < 200, a0 = hot ? atan2(y0 - p.ty, x0 - p.tx) : atan2(v.y - y0, v.x - x0), c0 = w.nav.nearest(v.x, v.y, v.nk, 0, 5), like = c0 >= 0 ? w.nav.comp[v.nk][c0] : 0; let b = null, bs = 1e9; if (!v.crew.length) return false;
    const seen = (x, y) => hot && w.grid.sight(p.tx, p.ty, w.map.hAt(p.tx, p.ty) + 1.5, x, y, w.map.hAt(x, y) + 1.4) > .3 ? 16 : 0; if (D < 24 && Math.abs(v.spd) < .4 && w.nav.clearLine(v.x, v.y, x0, y0, INF) && !seen(v.x, v.y)) b = [v.x, v.y]; else for (const r of [9, 12, 16, 22]) for (const k of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4, PI]) { const x = x0 + cos(a0 + k) * r, y = y0 + sin(a0 + k) * r, s = len(x - v.x, y - v.y) * .12 + Math.abs(k) * (hot ? 5 : 2) + (r - 9) * .7; if (s >= bs) continue; const c = w.nav.nearest(x, y, v.nk, like, 2); if (c < 0) continue; const [X, Y] = w.nav.pt(c, v.nk); if (V.taken(X, Y, v) || !w.nav.clearLine(X, Y, x0, y0, INF)) continue; const m = s + seen(X, Y); if (m < bs) { bs = m; b = [X, Y]; } }
    if (!b) { p.noAmb = t + 700; return false; } if (A.id !== p.id) { this.release(v, A); w.ev.push({ t: 'aid', k: 'go', v: v.id, id: p.id }); } A.id = p.id; p.amb = v.id; p.ambT = t + 400; A.st = 'go'; A.t = t; A.px = p.x; A.py = p.y; if (len(b[0] - v.x, b[1] - v.y) < 2.5) { V.halt(v); v.arrived = t; } else V.drive(v, b[0], b[1], { dir: atan2(b[1] - y0, b[0] - x0) }); return true;
  },
  arriveAt(v, A, p) { const w = this.w, t = w.tick; A.st = 'work'; A.t = t; v.doorT = t + 40; v.stopT = t; if (p.hot || t - v.hitT < 200) { if (!(v.thK > 0 && t - v.thT < 600)) { v.thx = p.tx; v.thy = p.ty; v.thT = t; v.thK = Math.max(v.thK, .5); } w.vehicles.launchers(v, 0); } },
  // The wounded a medic of this vehicle can run to, nearest first
  around(v, A) { const w = this.w, t = w.tick, L = []; for (const p of w.downs[v.team]) { if (p.mode > 1 || p.hot === 2 || p.lit || t < (p.noAmb2 || 0) || p.amb && p.amb !== v.id && t < p.ambT) continue; if (p.helper) continue; const d = len(p.x - v.x, p.y - v.y); if (d < RUN && d / 3 < p.bleed) L.push([d + (p.id === A.id ? -20 : 0) + (p.hot ? 25 : 0), p]); } L.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id); return L.map(e => e[1]); },
  // Somebody has to go out: one after the other through the rear door. The driver stays at the wheel if there is only one man to fetch.
  work(v, A, L) {
    const w = this.w, t = w.tick, V = w.vehicles; if (t - A.t < RAMP) return; let room = v.seats - L.length; for (const id of A.m) { const s = w.byId.get(id); if (s?.task?.id && s.task.st !== 'in') room--; } const W = room > 0 && t - A.t < 1500 ? this.around(v, A) : [];
    for (const s of v.crew.slice().reverse()) { if (!W.length || room <= 0 || s.hp < 30) break; const p = W[0]; if (s.seat === 0 && v.crew.length + A.m.length > 1 && A.m.length && W.length < 2 && !this.alone(A)) break; if (v.doorT < t + 2) v.doorT = t + 30; W.shift(); room--; V.eject(v, s, 1); s.stance = 0; A.m.push(s.id); this.sendMedic(v, s, p); w.ev.push({ t: 'aid', k: 'out', v: v.id, id: s.id, p: p.id, x: s.x, y: s.y }); v.medOut = t + 10; return; } // the next one a quarter of a second later
    if (A.m.length) return; this.release(v, A); A.st = L.length ? 'home' : 'park'; A.n = 0; A.t = t;
  },
  alone(A) { return A.m.every(id => { const s = this.w.byId.get(id); return !s || s.hp < 45; }); },
  sendMedic(v, s, p) { s.task = { k: 'amb', v: v.id, id: p.id, st: 'go', t: 0, t0: this.w.tick, t1: this.w.tick, n: 0 }; p.helper = s.id; p.need = 2; p.amb = v.id; p.ambT = this.w.tick + 400; this.goTo(s, p); if (!s.task) this.inside(v, s, 0); },
  // Back to the vehicle
  inside(v, s, id) { const [x, y] = this.tail(v); s.act = null; s.task = { k: 'amb', v: v.id, id, st: id ? 'carry' : 'in', t: 0, t0: this.w.tick, t1: this.w.tick, n: 0 }; this.w.squads_.send(s, { x, y, dir: v.dir, cover: 0 }, 1); },
  // One medic outside, every tick
  medic(v, A, s) {
    const w = this.w, t = w.tick, V = w.vehicles, T = s.task, p = T.id ? w.byId.get(T.id) : null; s.tgt = 0; s.next = 1e9; if (s.goal?.then) this.atDoor(s); if (s.act && s.act.k !== 'treat') return; if ((t + s.id) % 2) return;
    if (T.st === 'go') { const gone = !p || p.state !== 1 || p.helper !== s.id || p.mode > 1; if (gone || p.hot === 2 || v.recall || s.hp < 45 && s.hitT > T.t0) { if (!gone) { p.helper = 0; if (s.hp >= 45 && !v.recall) p.noAmb2 = t + 200; } this.inside(v, s, 0); return; }
      if (t - s.fireT < 16 && t > A.smT && s.smokes > 0 && s.mode === 0) { const a = atan2(s.thy - s.y, s.thx - s.x), r = Math.min(9, len(s.thx - s.x, s.thy - s.y) * .4); if (w.combat.smokeBlock(s.x, s.y, s.thx, s.thy) > .4 && r > 2.5) { A.smT = t + 200; w.inf.throw_(s, 'smoke', s.x + cos(a) * r, s.y + sin(a) * r); return; } }
      if (len(p.x - s.x, p.y - s.y) < 1.7 && s.mode === p.mode && (s.mode !== 1 || s.fl === p.fl)) { s.legs.length = 0; w.nav.cancel(s); s.dash = 0; s.act = { k: 'treat', id: p.id, keep: 1 }; s.actT = 9; T.st = 'lift'; T.t = t + LIFT; return; } if (s.legs.length || w.nav.pending(s) || s.goal?.then) { const g = s.goal?.then || s.goal; if (g && len(g.x - p.x, g.y - p.y) > 3 && t - T.t1 > 30) this.again(v, s, p, T); return; } if (t - T.t1 > 14) this.again(v, s, p, T); return; }
    if (T.st === 'lift') { if (!p || p.state !== 1 || p.mode > 1 && p.mode !== 2 || !s.act) { if (p && p.state === 1 && p.mode < 2 && p.hot < 2) { T.st = 'go'; T.t1 = t - 20; } else this.inside(v, s, 0); return; } if (t < T.t) return; this.shoulder(s, p); this.inside(v, s, p.id); w.ev.push({ t: 'aid', k: 'lift', v: v.id, id: s.id, p: p.id, x: p.x, y: p.y }); return; }
    if (T.st === 'carry' && (!p || p.mode !== 5 || p.by !== s.id)) { this.hands(s); T.st = 'in'; T.id = 0; } const [x, y] = this.tail(v), d = len(x - s.x, y - s.y);
    if (T.st === 'bring') { this.bring(v, A, s, T, p); return; } if (s.mode === 0 && (d < 1.5 || d < 3.4 && !s.legs.length && t - T.t1 > 20)) { s.legs.length = 0; w.nav.cancel(s); s.dash = 0; if (T.st === 'carry') { this.hands(s); const n = this.seatFor(v); if (n < 0) { this.lay(p); return; } p.by = 0; p.mode = 0; V.sit(v, p, n); p.need = 5; p.amb = 0; v.doorT = t + 20; w.ev.push({ t: 'aid', k: 'load', v: v.id, id: s.id, p: p.id, n: this.loadOf(v).length, x: s.x, y: s.y }); T.id = 0; T.st = 'in'; }
      if (!v.recall && A.st === 'work' && s.hp >= 45 && this.loadOf(v).length < v.seats) { const q = this.around(v, A)[0]; if (q) { this.sendMedic(v, s, q); return; } } if (!v.recall && A.st === 'unload' && this.take2(v, A, s)) return; const n = V.vacant(v); if (n < 0) return; V.sit(v, s, n); s.next = 1e9; v.doorT = t + 14; w.ev.push({ t: 'aid', k: 'in', v: v.id, id: s.id }); return; }
    if (!s.legs.length && !w.nav.pending(s) && t - T.t1 > 12) { T.t1 = t; if (++T.n > 14) { const n = V.vacant(v); if (T.st === 'in' && n >= 0 && d < 12) { V.sit(v, s, n); s.next = 1e9; return; } if (T.n > 40) { s.task = null; this.hands(s); return; } } w.squads_.send(s, { x, y, dir: v.dir, cover: 0 }, 1); }
  },
  again(v, s, p, T) { const w = this.w; T.t1 = w.tick; if (++T.n > 7) { p.helper = 0; p.noAmb2 = w.tick + 500; this.inside(v, s, 0); return; } this.goTo(s, p); if (!s.task) this.inside(v, s, 0); },
  shoulder(s, p) { s.act = null; this.lift(p); p.by = s.id; s.carry = 'man'; s.haul = SHOULDER; s.stance = 0; },
  seatFor(v) { for (let k = 0; k < v.seats; k++) if (!this.w.vehicles.seatUsed(v, 10 + k)) return 10 + k; return -1; },

  // --- at the tent ---------------------------------------------------------------------------------------------------
  // In front of the tent, its rear to the door. If that place is taken: the nearest free one
  place(v, T) { const w = this.w, V = w.vehicles, [x0, y0] = T.at('park'), x = x0 + T.c * 2.8, y = y0 + T.s * 2.8 /* room to turn round */, f = (a, b) => w.nav.clr[v.nk][w.grid.idx(a, b)] >= 5 && !w.veh.some(o => o !== v && !o.dead && len(o.x - a, o.y - b) < o.rad + v.rad - .4); if (f(x, y)) return [x, y, T.dir]; for (const [a, b] of [[0, 4.4], [0, -4.4], [4, 0], [7, 5], [7, -5], [11, 0], [3, 9], [3, -9]]) { const X = x + T.c * a - T.s * b, Y = y + T.s * a + T.c * b; if (f(X, Y)) return [X, Y, T.dir]; } const P = V.near(v, x, y); return [P[0], P[1], T.dir]; },
  unloadAt(v, A, L) {
    const w = this.w, t = w.tick, V = w.vehicles, T = w.byId.get(A.T); if (!this.works_(T) || len(T.x - v.x, T.y - v.y) > 60) { if (!A.m.length) { A.st = L.length ? 'home' : 'park'; A.t = t; A.n = 0; } return; } if (t - A.t < RAMP) return; if (!L.length) { if (!A.m.length) { A.st = 'park'; A.t = t; } return; }
    if (this.freeBeds(T, A) <= 0) { if (t - A.t > BOARD && !A.m.length) { this.aboard(v, L[0]); A.t = t - BOARD + 40; } return; } for (const s of v.crew.slice().reverse()) { if (s.seat === 0 && L.length < 2 && A.m.length) break; V.eject(v, s, 1); s.stance = 0; A.m.push(s.id); s.task = { k: 'amb', v: v.id, id: 0, st: 'in', t: 0, t0: t, t1: t, n: 0 }; v.medOut = t + 10; v.doorT = t + 20; w.ev.push({ t: 'aid', k: 'out', v: v.id, id: s.id, p: 0, x: s.x, y: s.y }); return; }
  },
  freeBeds(T, A) { let n = 0; for (const b of T.beds) if (!b) n++; for (const id of A.m) if (this.w.byId.get(id)?.task?.st === 'bring') n--; return n; },
  // Takes the next man out of the vehicle and carries him in
  take2(v, A, s) {
    const w = this.w, t = w.tick, T = w.byId.get(A.T), p = this.loadOf(v)[0]; if (!p || !this.works_(T) || this.freeBeds(T, A) <= 0) return false; w.vehicles.offSeat(v, p); p.x = s.x; p.y = s.y; p.h = s.h; this.shoulder(s, p); s.task = { k: 'amb', v: v.id, id: p.id, st: 'bring', t: t + TAKE, t0: t, t1: t, n: 0 }; s.legs.length = 0; v.doorT = t + 20; return true;
  },
  bring(v, A, s, K, p) {
    const w = this.w, t = w.tick, T = w.byId.get(A.T); if (!p || p.by !== s.id || !this.works_(T)) { this.hands(s); this.inside(v, s, 0); return; } if (t < K.t) return; const [x, y] = T.at('door'); if (len(s.x - x, s.y - y) < 1.9) { s.legs.length = 0; w.nav.cancel(s); const ok = this.bed(p, T); this.hands(s); if (!ok) this.lay(p); this.inside(v, s, 0); return; }
    if (s.legs.length || w.nav.pending(s) || t - K.t1 < 10) return; K.t1 = t; if (++K.n > 6) { this.hands(s); if (!this.bed(p, T)) this.lay(p); this.inside(v, s, 0); return; } w.squads_.send(s, { x, y, dir: T.dir + PI, cover: 0 });
  },
  // No tent far and wide: they are patched up in the vehicle and get out
  aboard(v, p) { if (!p) return; const w = this.w; w.vehicles.eject(v, p, 1); p.state = 1; p.mode = 0; this.up(p, null); w.ev.push({ t: 'healed', id: p.id, at: 0, x: p.x, y: p.y }); },
  // The waiting place: chosen by the player, else the rally point of the tent ("casualty point"), else in front of the tent
  home(v, A) { const w = this.w; if (A.set) return [A.x, A.y]; let T = w.byId.get(v.tent); if (!this.works_(T)) { T = this.tentNear(v.team, v.x, v.y, 400); if (T) v.tent = T.id; } if (!T) return [v.x, v.y]; if (T.rally) return [T.rally.x, T.rally.y]; const P = this.place(v, T); return P; },
  wait(v, A) { if (v.goal || v.req || v.way || v.hold) return; const w = this.w, P = this.home(v, A); if (len(P[0] - v.x, P[1] - v.y) < (P.length > 2 ? 2.7 : 9) || w.tick - (A.wT || -999) < 300) return; A.wT = w.tick; const q = P.length > 2 ? P : w.vehicles.near(v, P[0], P[1]); w.vehicles.drive(v, q[0], q[1], { dir: P[2] }); },
};
