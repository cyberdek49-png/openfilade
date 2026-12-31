// What hits do to vehicles: armour by side, near misses, tracks and engines, crews killed one by one, fire, the end and what is left of it.
// Explosive points count x1 from the front, x1.5 from the side, x3.8 from the rear, always exactly: a tank (300 points) takes four rockets or three shells in front, one rocket in the rear. Soft vehicles feel every hit up to 4.2 times. def.weak = { shell | rocket | missile: factor } is multiplied on top of that for direct hits of one kind of weapon.
//   v.hp below 60 % light smoke, below 35 % heavy smoke, v.fireT > 0 on fire (the crew leaves, the hull burns down)      v.imm 0 | 1 track thrown | 2 engine hit: stands until engineers have fixed it (v.fix = seconds of work done)
//   dead: v.dead, v.deadT = tick, v.how = burn | cook | crash, v.toss = direction in which the turret flies or null, v.tiles = what the wreck covers in the grid, v.sink = fell from a bridge
import { clamp, sin, cos, atan2, sqrt, len, wrap, pow, PI } from '../gmath.js';
import { WEAPONS } from '../data/weapons.js';
import { INF } from '../nav.js';
import { F_INF, F_VEH, F_WHL, F_WATER, F_DEEP, F_WIRE, F_BLD, F_DECK } from '../grid.js';
import { ARMOUR, NEARMISS } from './unit.js';
const DT = .05, SIDES = [1, 1.5, 3.8], PLATE = [1, .7, .45], BITE = [1, 1.25, 1.6]; // points by side; share of the armour that a side has; how well bullets work there
const TRACK = [.08, .35, .6], KILL = [.2, .38, .6], MINE = { tank: .55, ifv: .8, aa: .75, apc: .9, car: .22, art: 1, util: 1, drone: 1 }; // chance that a hit that goes through stops the vehicle; that it kills one of the crew; share of a mine's force that a floor feels (mine-proof trucks: a fifth)

export const DAMAGE = {
  // Side seen from a point: 0 front, 1 side, 2 rear
  face(v, x, y) { const a = Math.abs(wrap(atan2(y - v.y, x - v.x) - v.dir)); return a < .87 ? 0 : a > 2.36 ? 2 : 1; },
  // Side of the hull that a point on or beside it belongs to
  plate(v, x, y) { const dx = x - v.x, dy = y - v.y, u = (dx * v.c + dy * v.s) / v.box[0], q = (-dx * v.s + dy * v.c) / v.box[1]; return Math.abs(u) >= Math.abs(q) ? u > 0 ? 0 : 2 : 1; },
  inHull(v, x, y, m = 0) { const dx = x - v.x, dy = y - v.y; return Math.abs(dx * v.c + dy * v.s) < v.box[0] + m && Math.abs(-dx * v.s + dy * v.c) < v.box[1] + m; },
  // Points that one direct hit takes: k = strength of the weapon, q = its kind, f = side
  points(v, k, q, f) { const D = v.def; return k * (D.towed ? .65 : SIDES[f] * (1 + 3.2 * v.soft)) * (D.weak?.[q] ?? 1); },

  // A bullet strikes. Rifles only hurt vehicles without armour and the men who show themselves.
  hitGun(v, W, x, y, z, sh) {
    const w = this.w, R = w.rng; if (v.cls === 'heli' && w.air) { w.air.gunHit(v, W, x, y, z, sh); return; } if (v.dead) return; const f = this.face(v, sh?.x ?? x, sh?.y ?? y), D = v.def, A = (ARMOUR[D.cls2] || 0) * PLATE[f] * (1 - v.soft); let k = W.pen > 1 ? Math.max(0, W.pen - A) * 1.5 * BITE[f] * (1 + .6 * v.soft) : W.dmg * .045 * v.soft; if (D.towed) k *= .5;
    const E = []; for (const s of v.crew) if (s.open) E.push(s); for (const s of v.riders) if (s.open) E.push(s); const blood = s => { w.ev.push({ t: 'blood', x: s.x, y: s.y, z: s.h + 1, dx: x - (sh?.x ?? x), dy: y - (sh?.y ?? y), id: s.id }); w.combat.hurt(s, W.dmg * R.range(.65, 1.25), sh, W.id); };
    if (E.length && z > v.h + .75 && R.f() < Math.min(.6, .1 + E.length * .12) * (D.towed ? 1.3 : 1)) blood(E[R.int(0, E.length - 1)]); else { const g = v.hatch > w.tick && z > v.h + v.box[2] * .72 ? v.crew.find(s => s.seat === (D.men > 2 ? 2 : 1)) : null; // the man at the roof gun shows head and shoulders
      if (g && R.f() < .2) blood(g); else if (v.soft >= .4 && f < 2 && !D.towed && v.crew.length && R.f() < .045 * v.soft * (W.pen > 1 ? 1.6 : 1)) w.combat.hurt(v.crew[R.int(0, Math.min(1, v.crew.length - 1))], W.dmg * R.range(.6, 1.3), sh, W.id); } // through the windscreen
    if (sh && sh.team !== v.team) { v.hitBy = sh.id; if (w.tick - v.thT > 60 || k > .5) this.danger(v, sh, k > .5 ? 1.5 : .3); } v.hitT = w.tick; if (k > 0) this.harm(v, k, sh, W, f, '', x, y, z);
  },
  danger(v, sh, k) { const t = this.w.tick; if (k < v.thK && t - v.thT < 160) return; v.thx = sh.x; v.thy = sh.y; v.thK = k; v.thT = t; v.contact = t; },
  // An explosion or a shell. k = points at the hull, direct = 1 hit squarely, x, y = where it went off (cannon: where the round came from)
  hitBlast(v, k, x, y, sh, direct, W) {
    const w = this.w; if (v.cls === 'heli' && w.air) { w.air.blastHit(v, k, x, y, sh, direct, W); return; } if (v.dead) return; const D = v.def, c = D.cls2, q = W?.kind || '', S = v.soft; let f, p, how = 'splash';
    if (q === 'cannon' && direct) { f = this.face(v, sh?.x ?? x, sh?.y ?? y); p = Math.max(k * .05, k - (ARMOUR[c] || 0) * PLATE[f] * (1 - S)) * SIDES[f] * (1 + .5 * S) * (D.towed ? .6 : 1); how = p > 3 ? 'pen' : 'gun'; }
    else if (direct || (q === 'lob' || q === 'ballistic' || q === 'bomb') && this.inHull(v, x, y, .3)) { // squarely: from above always like a side hit
      const top = !direct || W.guided === 'top'; f = top ? 1 : q === 'charge' ? this.plate(v, x, y) : this.face(v, sh?.x ?? x, sh?.y ?? y); p = this.points(v, direct ? k : W.pen, q, f); how = 'pen'; }
    else { f = this.plate(v, x, y); p = k * ((NEARMISS[c] ?? 1) * (1 - S) + S * (q === 'lob' ? 4.2 : 2.6)) * (D.towed ? .7 : 1); }
    this.shake(v, x, y, W, sh); if (sh && sh.team !== v.team && p > 1) { v.hitBy = sh.id; this.danger(v, sh, how === 'pen' && q !== 'cannon' ? 4 : 1.6); } if (p > .5) this.harm(v, p, sh, W, f, how, x, y, v.h + 1.1);
  },
  // Men who sit in the open or stand at a gun feel an explosion like everybody else, and then they are gone from their seats
  shake(v, x, y, W, sh) {
    const w = this.w, B = W?.blast; if (!B) return; let n = 0; for (const L of [v.crew, v.riders]) for (let i = L.length - 1; i >= 0; i--) { const s = L[i]; if (!s.open || s.state > 1) continue; n++; const d = len(s.x - x, s.y - y), k = d <= B[1] ? 1 : d < B[2] ? pow(1 - (d - B[1]) / (B[2] - B[1]), 1.5) : 0, g = B[0] * k * .8 * w.rng.range(.7, 1.15); if (g > 3) w.combat.hurt(s, g, sh, W.id); if (!s.state) w.combat.suppress(s, (W.supp || .4) * .8, sh); } if (n && W.kind !== 'cannon' && v.riders.some(s => s.open && !s.state)) this.unload(v, { quick: 1, open: 1 });
  },

  // Takes points off and draws the consequences
  harm(v, k, sh, W, f = 0, how = '', x = v.x, y = v.y, z = v.h + 1) {
    const w = this.w, t = w.tick, R = w.rng, D = v.def; if (v.keep && k > v.hp - v.keep) k = v.hp - v.keep; /* the target of the training ground is not destroyed before its last step */ if (v.dead || v.god || !(k > 0)) return; v.hp -= k; v.hitT = t; if (v.leaf > 0) { const n = Math.min(.6, k / D.hp * 1.3); this.shed(v, n); if (n > .08) w.ev.push({ t: 'leaf', id: v.id, k: 'off', x, y, n }); } if (k > 8) v.heavyT = t; if (k > .3) w.ev.push({ t: 'vhit', id: v.id, x, y, z, k: how || 'gun', f, d: k }); const q = v.crew[0]?.sq; if (q) q.contact = t; if (v.hp <= 0) { this.destroy(v, sh, null, W); return; }
    if (how === 'pen' && k >= 25) { // it went through: one of the crew, somebody in the back, tracks or engine
      const C = v.crew.filter(s => !s.state && !s.open), big = Math.min(1.25, k / 90); if (C.length && R.f() < KILL[f] * big) { const s = R.f() < .45 ? C.find(s => s.seat === 0) || C[0] : R.f() < .6 ? C.find(s => s.seat === 1) || C[0] : C[R.int(0, C.length - 1)]; w.combat.hurt(s, 150, sh, W?.id || 'hit'); } for (const s of v.riders.slice()) if (!s.state && !s.open && R.f() < .08 + k / D.hp * .16) w.combat.hurt(s, R.range(35, 130), sh, W?.id || 'hit');
      if (f) v.sideD += k; if (!v.imm && (v.sideD >= 199 || R.f() < TRACK[f] * big)) this.stall(v, f === 2 && R.f() < .6 ? 2 : 1); }
    if (v.hp < D.hp * .17 && D.soft !== 1 && !v.fireT && how !== 'gun' && k > D.hp * .03) { // it burns: the crew has a moment to get out (trucks without armour skip this stage)
      v.fireT = t; v.leaf = 0; v.bailT = t + R.int(24, 56); w.ev.push({ t: 'vburn', id: v.id }); }
  },
  stall(v, k) { const w = this.w; if (v.imm) return; v.imm = k; v.fix = 0; w.ev.push({ t: 'track', id: v.id, k }); if (!v.auto) w.note(v.pl, k === 1 ? 'track' : 'engine', v); },
  // Drove on a mine (called by whoever keeps the mines). The weapon's points come from below.
  mineHit(v, W, x, y, sh) { const w = this.w; if (v.dead) return; const m = MINE[v.def.cls2] ?? 1, imm = v.imm; this.harm(v, W.pen * m * (1 + 2.2 * v.soft * (m > .5 ? 1 : 0)), sh, W, 0, 'mine', x, y, v.h + .3); if (!v.dead && !imm && w.rng.f() < (m > .5 ? .8 : .2)) this.stall(v, 1); if (!v.dead) { v.spd *= .2; if (v.riders.some(s => s.open)) this.unload(v, { quick: 1, open: 1 }); } },

  // --- the end -----------------------------------------------------------------------------------------------------
  destroy(v, sh = null, how = null, W = null) {
    if (v.dead) return; const w = this.w, t = w.tick, R = w.rng, D = v.def, heli = v.cls === 'heli', boom = D.boom ?? .22; void W; if (!how) how = R.f() < boom ? 'cook' : 'burn'; v.dead = t || 1; v.deadT = t; v.hp = 0; v.how = how; v.killer = sh?.id || 0; v.fireT = 0; v.spd = v.vx = v.vy = 0; w.nav.cancel(v); this.dropWay(v); v.goal = v.order = v.face = v.out = v.fp = v.direct = v.work = null; v.queue.length = 0; v.req = 0; v.wait = 0; v.why = null; for (const g of v.guns) { g.tgt = 0; g.burst = 0; } this.unhitchNow(v);
    w.ev.push({ t: 'vdead', id: v.id, how, by: sh?.id || 0, x: v.x, y: v.y, z: v.h }); w.players[v.pl].stat.vehLost++; if (!v.auto) { w.note(v.pl, 'vlost', v, { kind: v.kind }); w.ev.push({ t: 'say', k: 'lost', pl: v.pl, id: v.id, x: v.x, y: v.y }); } if (sh && sh.team !== v.team && w.players[sh.pl]) { w.players[sh.pl].stat.veh++; const k = w.byId.get(sh.id); if (k && k.xp !== undefined) { k.kills++; k.xp += 4; const r = k.xp >= 16 ? 3 : k.xp >= 8 ? 2 : k.xp >= 3 ? 1 : 0; if (r > k.rank) { k.rank = r; w.ev.push({ t: 'rank', id: k.id, r }); } } }
    if (heli) { const q = v.cq && w.byId.get(v.cq); if (q) q.veh = 0; v.cq = 0; return; } // air.js does the rest: explosion, survivors
    if (how === 'cook') { w.combat.explode(v.x, v.y, v.h + 1.2, boom >= 1 && D.cls2 !== 'tank' ? WEAPONS.mk82 : WEAPONS.cookoff, sh); v.toss = R.range(-PI, PI); const n = R.int(3, 6); let T = t; for (let i = 0; i < n; i++) { T += R.int(12, i < 2 ? 40 : 90); this.pops.push([T, v.id, R.f() < .3 ? 'cookoff' : 'fuel']); } } else if (how === 'burn' && D.cls2 !== 'drone') { w.combat.addFire(v.x, v.y, Math.max(2, v.box[1] * 1.6), 16); if (R.f() < .4) this.pops.push([t + R.int(30, 160), v.id, 'fuel']); }
    this.spill(v, how, sh); this.wreck(v);
  },
  // Who gets out? One to three of the crew, some of the passengers, most of them hurt
  spill(v, how, sh) {
    const w = this.w, R = w.rng, crew = v.crew.filter(s => s.state < 2), ride = v.riders.filter(s => s.state < 2), n = crew.length, cook = how === 'cook'; v.crew = []; v.riders = []; v.line.length = 0; const live = cook ? R.f() < .35 ? 1 : 0 : n > 1 ? R.int(1, Math.min(3, n)) : R.f() < .6 ? 1 : 0, out = [], S = crew.slice(); while (S.length > live) S.splice(R.int(0, S.length - 1), 1); const q = v.cq ? w.byId.get(v.cq) : null;
    for (const s of crew) { const o = s.open; if (S.includes(s)) { this.eject(v, s); s.hp = Math.min(s.hp, R.range(30, 80)); s.supp = .7; out.push(s); } else { if (o) this.eject(v, s); w.combat.kill(s, sh, how, true); } } for (const s of ride) { const o = s.open, ok = R.f() < (o ? .8 : cook ? .34 : .68); if (ok || o) this.eject(v, s); if (!ok) w.combat.kill(s, sh, how, true); else { s.supp = .8; out.push(s); if (!o || cook) w.combat.hurt(s, R.range(12, cook ? 105 : 96), sh, how); } }
    if (out.length) w.ev.push({ t: 'bail', id: v.id, n: out.length }); if (q) { q.veh = 0; if (q.men.length) this.runFrom(q, v, 15); else this.fold(q); } v.cq = 0; for (const g of new Set(ride.filter(s => s.state === 0).map(s => s.sq))) if (g !== q && g.men.length) this.runFrom(g, v, 15);
  },
  // The survivors look for cover some metres away, on the side away from the danger
  runFrom(q, v, r) { const w = this.w, a0 = w.tick - v.thT < 400 ? atan2(v.y - v.thy, v.x - v.thx) : v.dir + PI; for (const k of [0, .6, -.6, 1.2, -1.2, 2, -2, PI]) { const x = v.x + cos(a0 + k) * r, y = v.y + sin(a0 + k) * r, c = w.nav.nearest(x, y, INF, 0, 3); if (c < 0) continue; const [px, py] = w.nav.pt(c, INF); w.squads_.start(q, { t: 'move', x: px, y: py, run: 1, dir: wrap(a0 + PI) }); return; } },
  // Puts a man on the ground beside the hull. rear = 1: at the back
  eject(v, s, rear = 0) {
    const w = this.w, R = w.rng, [hx, hy] = v.box; let x = v.x, y = v.y, ok = 0; for (let k = 0; k < 12 && !ok; k++) { const e = rear ? 2 : R.int(0, 2), u = e === 2 ? -hx - .7 - R.f() * .5 : R.range(-hx, hx * .5), q = e === 2 ? R.range(-hy, hy) : (e ? 1 : -1) * (hy + .7 + R.f() * .6); x = v.x + v.c * u - v.s * q; y = v.y + v.s * u + v.c * q; ok = w.squads_.free(x, y) && !this.taken(x, y, v); } if (!ok) { const c = w.nav.nearest(x, y, INF, 0, 12); if (c >= 0) [x, y] = w.nav.pt(c, INF); }
    this.offSeat(v, s); s.x = s.px = clamp(x, 1, w.map.size - 1); s.y = s.py = clamp(y, 1, w.map.size - 1); s.h = s.ph = w.floorAt(s.x, s.y); w.moved(s); s.dir = s.aim = atan2(s.y - v.y, s.x - v.x);
  },
  // Is another hull there?
  taken(x, y, but) { for (const o of this.w.veh) if (o !== but && !o.dead && Math.abs(o.x - x) < 8 && Math.abs(o.y - y) < 8 && !(o.cls === 'heli' && !o.low) && this.inHull(o, x, y, .25)) return true; return false; },

  // --- wrecks: obstacle and cover for the rest of the battle -----------------------------------------------------------
  wreck(v) {
    const w = this.w, g = w.grid, [hx, hy, hz] = v.box, h = clamp(Math.round(hz * 7.4), 6, 60), T = v.tiles = [], d = v.deck ? this.decks.find(d => d.id === v.deck) : null; if (d && !d.two) { // no room on a narrow bridge: it goes over the edge
      const s = (v.x - d.x) * -sin(d.dir) + (v.y - d.y) * cos(d.dir) >= 0 ? 1 : -1, m = d.w / 2 + hy + .7 - Math.abs((v.x - d.x) * -sin(d.dir) + (v.y - d.y) * cos(d.dir)); v.x += -sin(d.dir) * s * m; v.y += cos(d.dir) * s * m; v.h = w.map.hAt(v.x, v.y) + .1; v.roll = s * .5; v.sink = 1; }
    g.rect(v.x, v.y, v.dir, hx - .12, hy - .05, q => { if (g.t[q] & F_BLD) return; T.push(q, g.t[q], g.obj[q]); g.t[q] = g.t[q] & (F_WATER | F_DEEP | F_WIRE | F_DECK) | F_INF | F_VEH | F_WHL | h | 235 << 8 | 245 << 16; g.obj[q] = -1; }); g.touch(v.x, v.y, v.rad); this.clearMen(v);
  },
  clearMen(v) { const w = this.w; this.round(v.x, v.y, v.rad + .5, s => { if (s.mode !== 0 || !this.inHull(v, s.x, s.y, .1)) return; const c = w.nav.nearest(s.x, s.y, INF, 0, 5); let x = s.x, y = s.y; for (let k = 0; k < 24 && !w.squads_.free(x, y); k++) { const a = k * .8, r = 1.5 + k * .2; x = s.x + cos(a) * r; y = s.y + sin(a) * r; } if (w.squads_.free(x, y)) { s.x = x; s.y = y; } else if (c >= 0) [s.x, s.y] = w.nav.pt(c, INF); w.moved(s); }); },
  // Takes a wreck out of the grid again
  unwreck(v) { const g = this.w.grid, T = v.tiles; if (!T) return; for (let i = 0; i < T.length; i += 3) { const q = T[i]; if (!(g.t[q] & F_VEH) || g.obj[q] >= 0) continue; const o = T[i + 2]; if (o >= 0 && g.alive[o]) { g.t[q] = T[i + 1]; g.obj[q] = o; } else g.t[q] = g.t[q] & (F_WATER | F_DEEP | F_WIRE | F_DECK) | (g.blk ? g.rock(q) : 0); } v.tiles = null; g.touch(v.x, v.y, v.rad); },
  // Ammunition that goes off one after the other
  stepPops() { const w = this.w, t = w.tick, P = this.pops; if (!P.length) return; const now = P.filter(p => p[0] <= t); if (!now.length) return; this.pops = P.filter(p => p[0] > t); for (const p of now) { const v = w.byId.get(p[1]); if (!v) continue; w.combat.explode(v.x, v.y, v.h + 1.6, WEAPONS[p[2]], null); w.ev.push({ t: 'cook', id: v.id, x: v.x, y: v.y, z: v.h + 1.6 }); } },
  // A vehicle on fire: the crew jumps out after a moment, then the hull burns down
  burning(v) { const w = this.w, t = w.tick; if (t === v.bailT) this.bailOut(v); if (t > v.bailT) { v.hp -= v.def.hp * .18 * DT / 11; if (v.hp <= 0) { const k = w.byId.get(v.hitBy); this.destroy(v, k ? w.src(k) : null, w.rng.f() < (v.def.boom ?? .2) ? 'cook' : 'burn'); } } },
};
