// What vehicles and engineers do besides driving and shooting: repairs, supply at a base, smoke launchers, towing a gun, setting it up, laying a bridge, the land drone, swimming, selling.
//   v.work = {k: 'hitch' | 'unhitch' | 'lay' | 'pick', t0, T (ticks), still: 1, ...} job in progress: the vehicle stands      v.tow = id of the gun behind it, v.towed = id of the vehicle in front
//   v.deploy 0..1 trails spread (moves toward v.want)      v.smokes = salvos left in the launchers, v.smokeT = tick until which missiles may lose it in the smoke
//   v.load = bridge on board (bridge tank)      this.bridges = laid bridges for the renderer: {id, x, y, dir, len, w, z0, z1, up, k 0..1 how far it is laid, by, pl, team}
import { clamp, sin, cos, atan2, len, wrap, turn, lerp, smooth, PI } from '../gmath.js';
import { ROLES } from '../data/units.js';
import { STATICS } from '../statics.js';
import { WEAPONS } from '../data/weapons.js';
import { INF, TRK } from '../nav.js';
import { F_DEEP, F_WATER, F_BLD } from '../grid.js';
import { PULLS, SWIMS } from './unit.js';
import { NEED } from './drive.js';
const DT = .05, FIX = 1.7, TRACKWORK = 36, HOOK = .35, AXLE = 2.46, HITCH = 60, LAY = 180; // points per second and engineer; seconds of one man's work on a thrown track; hook behind the stern; hook to the axle of the gun; ticks to hitch; ticks to lay a bridge
export const SPAN = { len: 22.1, w: 3.32, max: 18, stand: 13.9, rise: .66, hp: 320 }; // the assault bridge
// Heights of its two ends [rear, front]: the ramps begin flush with the banks, by the higher of the two tracks
export const banks = (map, x, y, dir) => { const c = cos(dir), s = sin(dir), L = SPAN.len / 2, H = (u, q) => map.hAt(x + c * u - s * q, y + s * u + c * q); return [-1, 1].map(f => Math.max(H(f * (L - .6), 0), H(f * L, 1) - .12, H(f * L, -1) - .12)); };
const CAN = { id: 'smoke', name: 'Smoke canister', kind: 'canister', smoke: 1 }; // bursts where it lands
const fixer = s => !s.state && !!ROLES[s.role].repair;
// Branches: metres to the next tree, ticks of cutting, metres of fast driving until they are all gone, ticks after a shot during which they do not help, share of the normal distance at which a covered vehicle is noticed standing | rolling slowly
export const LEAF = { reach: 40, T: 240, wear: 1200, hot: 160, still: .6, slow: .85 };
const GREEN = k => k.cls === 'bush' || k.cls === 'tree' && k.id !== 'dead', SHED = { shell: .03, missile: .05, cannon: .003, gun: .002, lob: .03, ballistic: .03 }; // what one shell, one round or one burst shakes off

export const WORK = {
  // --- repairs -----------------------------------------------------------------------------------------------------
  damaged(v) { return !v.dead && (v.hp < v.def.hp - .5 || v.imm > 0); },
  // Puts points back. A thrown track or a dead engine comes first. Returns true while there is something left to do.
  mend(v, k) { if (v.dead || v.fireT) return false; if (v.imm) { v.fix += k / FIX; if (v.fix >= TRACKWORK) { v.imm = 0; v.fix = 0; v.sideD = 0; this.w.ev.push({ t: 'fixed', id: v.id }); if (v.goal && !v.way) this.route(v); } return true; } v.hp = Math.min(v.def.hp, v.hp + k); if (v.hp >= v.def.hp - .01) { v.sideD = 0; return false; } return true; },
  repair(v, k) { return this.mend(v, k); },
  // Squad order repair {id}: every man with tools kneels down at the hull, the others look out
  fixOrder(sq, o, v) { const w = this.w, men = sq.fit, F = men.filter(fixer); if (!this.damaged(v) || !F.length || v.team !== sq.team) { sq.order = null; if (!o.auto) w.note(sq.pl, F.length ? 'whole' : 'notools', v); return; } o.live = 1; sq.moving = true; if (v.way && !v.auto && w.tick - v.contact > 100) this.stop(v); const R = men.filter(s => !F.includes(s)), S = R.length ? w.squads_.slots(v.x - v.c * 7, v.y - v.s * 7, sq.dir, R, { R: 12 }) : []; R.forEach((s, i) => w.squads_.send(s, S[i])); F.forEach((s, i) => this.toHull(s, v, i, F.length)); },
  // A place at the side of the hull, not in front of the guns
  toHull(s, v, i, n) { const w = this.w, sd = i & 1 ? 1 : -1, u = lerp(-v.box[0] * .8, v.box[0] * .55, (i + .5) / Math.max(2, n)), q = sd * (v.box[1] + .75); let x = v.x + v.c * u - v.s * q, y = v.y + v.s * u + v.c * q; if (!w.squads_.free(x, y)) { const c = w.nav.nearest(x, y, INF, 0, 4); if (c >= 0) [x, y] = w.nav.pt(c, INF); } w.squads_.send(s, { x, y, dir: v.dir - sd * PI / 2, cover: 0 }); },
  fixTick(sq, o, men, v) {
    const w = this.w; if (!v || v.dead || !this.damaged(v) || v.team !== sq.team) { for (const s of men) if (s.act?.k === 'fix') s.act = null; sq.order = null; sq.moving = false; if (v && !v.dead && !o.auto) { w.ev.push({ t: 'say', k: 'repaired', sq: sq.id }); } if (sq.queue.length) w.squads_.start(sq, sq.queue.shift()); else if (o.home && w.tick - sq.contact > 100) w.squads_.start(sq, { t: 'move', ...o.home }); return; }
    if (o.auto && w.tick - sq.under < 60) { for (const s of men) if (s.act?.k === 'fix') s.act = null; sq.order = null; return; } const F = men.filter(fixer); if (!F.length) { sq.order = null; return; } sq.moving = false; F.forEach((s, i) => { if (s.act || s.mode === 2) return; const d = this.gapTo(v, s.x, s.y); if (d < 1.9) { s.legs.length = 0; w.nav.cancel(s); s.act = { k: 'fix', id: v.id, keep: 1 }; s.actT = 9; } else if (!s.legs.length && !w.nav.pending(s)) this.toHull(s, v, i, F.length); });
  },
  // Metres between a point and the outline of a hull
  gapTo(v, x, y) { const dx = x - v.x, dy = y - v.y; return len(Math.max(0, Math.abs(dx * v.c + dy * v.s) - v.box[0]), Math.max(0, Math.abs(-dx * v.s + dy * v.c) - v.box[1])); },
  fixAct(s, A) { const w = this.w, v = w.byId.get(A.id); if (!v || v.dead || Math.abs(v.spd) > .3 || s.supp > .7 || this.gapTo(v, s.x, s.y) > 2.2) return false; s.stance = 1; s.up = true; s.spd = 0; const a = atan2(v.y - s.y, v.x - s.x); s.dir = turn(s.dir, a, .3); s.aim = s.dir; v.fixT = w.tick; if ((w.tick + s.id) % 16 === 0) w.ev.push({ t: 'fix', id: v.id, s: s.id }); return this.mend(v, FIX * DT * (1 + .06 * s.rank)); },
  // Engineers without orders help vehicles of their side within 30 m
  helpers() { const w = this.w, t = w.tick; for (const q of w.squads) { if (q.veh || q.order || q.moving || q.queue.length || q.hold || t - q.contact < 200 || !q.men.some(fixer) || q.men.some(s => s.mode === 2 || s.act && s.act.k !== 'fix')) continue; let b = null, bd = 30; for (const v of w.veh) { if (v.team !== q.team || !this.damaged(v) || v.fireT || Math.abs(v.spd) > .3 || v.way || v.cls === 'heli' && !v.low || t - v.hitT < 160) continue; const d = len(v.x - q.x, v.y - q.y); if (d < bd) { bd = d; b = v; } } if (b) w.squads_.start(q, { t: 'repair', id: b.id, auto: 1, home: { x: q.x, y: q.y, dir: q.dir } }); } },
  // Field service near a base or an ammunition truck: points of repair, share of a full ammunition load. Returns how much was used of each (0..).
  service(v, points = 0, share = 0) {
    const w = this.w, D = v.def, out = { hp: 0, ammo: 0 }; if (v.dead || Math.abs(v.spd) > .5 || v.fireT) return out; if (points > 0 && this.damaged(v)) { this.mend(v, points); out.hp = points; }
    if (share > 0) { for (const g of v.guns) { const m = g.W.ammo || 0; if (!m || g.ammo >= m || g.W.kind === 'lob') continue; /* shells: artillery.js */ g.fill = (g.fill || 0) + m * share; const k = Math.min(m - g.ammo, Math.floor(g.fill)); if (k > 0) { g.fill -= k; g.ammo += k; out.ammo += k / m; } } if (D.smoke && v.smokes < D.smoke) { v.smokeF = (v.smokeF || 0) + share * 2; if (v.smokeF >= 1) { v.smokeF = 0; v.smokes++; out.ammo += .2; } }
      if (D.men && v.crew.length && v.crew.length < D.men && w.tick - v.contact > 300 && !v.auto && !(v.medOut > w.tick)) { v.manF = (v.manF || 0) + share * 3; const P = w.players[v.pl]; if (v.manF >= 1 && P.men >= 1) { v.manF = 0; P.men--; const q = w.squads_.create(v.pl, 'crew', v.x, v.y, { roles: ['crew'] }), s = q.men[0]; this.joinCrew(v, s, this.vacant(v)); if (!q.gone && !q.men.length) this.fold(q); } } } return out;
  },

  // --- smoke launchers ---------------------------------------------------------------------------------------------
  // Four to six canisters in a fan toward the threat, 25 to 35 m out. auto = the crew does it by itself (keeps quiet if it cannot)
  launchers(v, ask = 1, auto = 0) {
    const w = this.w, t = w.tick, R = w.rng, n = v.def.smoke > 1 ? 6 : 4; if (v.dead || v.empty || !v.def.smoke || v.def.men && !v.crew.length) return false; if (v.smokes <= 0) { if (ask) w.note(v.pl, 'nosmoke', v); return false; } if (t < v.smokeCd) return false; if (auto && v.smokeT > t) return false; const foe = t - v.thT < 600 && v.thK > 0, m = v.mounts[0], a = foe ? atan2(v.thy - v.y, v.thx - v.x) : v.dir + (m?.part === 'turret' ? m.a : 0), D = foe ? clamp(len(v.thx - v.x, v.thy - v.y) * .55, 14, 31) : 30; v.smokes--; v.smokeCd = t + 120; v.smokeT = t + 260;
    for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * .22, r = D * R.range(.88, 1.12), sd = i & 1 ? 1 : -1, x = v.x + v.c * v.box[0] * .3 - v.s * sd * v.box[1] * .8, y = v.y + v.s * v.box[0] * .3 + v.c * sd * v.box[1] * .8; w.combat.lob(CAN, x, y, v.h + v.box[2] * .85, v.x + cos(b) * r, v.y + sin(b) * r, 0, w.src(v), { T: .85 + .05 * (i % 3), H: 5.5 }); } w.ev.push({ t: 'launchers', id: v.id, dir: a, n }); if (!v.auto) w.ev.push({ t: 'say', k: 'smoke', id: v.id, pl: v.pl }); return true;
  },
  smoke(v) { return this.launchers(v, 1); },
  // A guided missile is on its way to one of ours: smoke, if there is still time for it
  alarm() { const w = this.w; for (const p of w.combat.list) { if (p.k !== 'mis' || p.gone || !p.tgt || p.W.air || p.warn > 1) continue; const v = w.byId.get(p.tgt); if (!v?.isVeh || v.cls === 'heli' || v.dead || p.sh?.team === v.team) continue; const d = len(v.x - p.x, v.y - p.y); if (!p.warn) { p.warn = 1; if (p.sh) this.danger(v, p.sh, 3.6); continue; } if (d > 25 && d < 260 && v.def.smoke) { p.warn = 2; this.launchers(v, 0, 1); } } },

  // --- cut branches ------------------------------------------------------------------------------------------------
  // v.leaf 0..1 = how much of the hull is covered (missing in older saves = 0). The nearest tree, bush or hedge within reach: its number or -1
  green(x, y, r = LEAF.reach) { const g = this.w.grid, S = this.w.map.statics; let b = -1, bd = r * r; for (let i = 0; i < S.n; i++) { const dx = S.x[i] - x, dy = S.y[i] - y, d = dx * dx + dy * dy; if (d < bd && g.alive[i] && GREEN(STATICS[S.k[i]])) { bd = d; b = i; } } return b; },
  canLeaf(v) { return v.cls !== 'heli' && !v.dead && !v.empty && !v.auto && v.def.men > 0 && v.crew.length > 0 && !v.towed && !v.fireT; },
  // Order: stop, cut, tie on. Any other order ends it at once, what is on the hull stays there
  leafTick(v, o) {
    const w = this.w; if (v.work || v.way || v.req || Math.abs(v.spd) > .1) return; if (o.st) { this.done(v, 1); return; } if (!this.canLeaf(v)) { this.done(v, 1); return; } if (v.leaf > .97) { w.note(v.pl, 'leaffull', v); this.done(v, 1); return; } const i = this.green(v.x, v.y); if (i < 0) { w.note(v.pl, 'noleaf', v); this.done(v, 1); return; }
    const S = w.map.statics; o.st = 1; v.work = { k: 'leaf', t0: w.tick, T: Math.round(LEAF.T * (1 - .75 * (v.leaf || 0))), still: 1, a: v.leaf || 0, x: S.x[i], y: S.y[i] }; w.ev.push({ t: 'leaf', id: v.id, k: 'cut', x: S.x[i], y: S.y[i], T: v.work.T });
  },
  // Crews of a computer general do it by themselves when the vehicle has stood without orders and in peace for a quarter of a minute (a player has the button). v.restT = since when
  habit(v) {
    const w = this.w, t = w.tick; if (!v.guns.length || !w.players[v.pl]?.ai || v.auto || v.def.dig || v.order || v.work || v.way || v.req || v.queue.length || t - v.hitT < 400 || t - v.lastShot < 400 || Math.abs(v.spd) > .2) { v.restT = t; return; } if (v.restT === undefined) v.restT = t; if (v.leaf > .5 || t - v.restT < 300 || !this.canLeaf(v)) return;
    if (this.green(v.x, v.y) < 0) v.restT = t + 1200; else this.give(v, { t: 'leaf' }, 0);
  },
  shed(v, k) { if (v.leaf > 0) { v.leaf -= k; if (v.leaf < .05) v.leaf = 0; } },
  shedFire(v, W) { if (v.leaf > 0) this.shed(v, SHED[W.kind] || .02); },
  // Every half second: driving fast wears them off; and how far away the vehicle can be noticed now, as a share of the normal distance (v.stealthK). A net above it and branches: the better of the two counts, the other one adds half of what it could do alone
  hide(v) {
    const s = Math.abs(v.spd), t = this.w.tick; if (v.leaf > 0 && s > v.def.v * .6) this.shed(v, s * .5 / LEAF.wear); if (v.leaf > 0 && v.swim) this.shed(v, .01); const l = v.leaf || 0, e = l > 0 && t - v.lastShot > LEAF.hot && s < 2.6 ? 1 - l * (1 - (s < .3 ? LEAF.still : LEAF.slow)) : 1, n = v.net ? .45 : 1; v.stealthK = (v.def.stealth || 1) * Math.min(e, n) * (.5 + .5 * Math.max(e, n));
  },

  // --- towing ------------------------------------------------------------------------------------------------------
  canTow(v, g) { return !v.dead && !v.tow && (v.def.tow || PULLS.has(v.kind)) && g && !g.dead && g.def?.towed && !g.towed && g.team === v.team; },
  hook(v, o) { const r = v.box[0] + HOOK; o[0] = v.x - v.c * r; o[1] = v.y - v.s * r; return o; },
  // Order: drive up to the gun, then the crew rolls it onto the hook
  towTick(v, o) {
    const w = this.w, g = w.byId.get(o.id); if (v.work) return; if (!this.canTow(v, g)) { v.order = null; if (!v.tow) w.note(v.pl, 'notow', v); return; } const d = len(g.x - v.x, g.y - v.y); if (o.st && d < 9.5 && !v.way) { if (g.deploy > 0) { g.want = 0; return; } if (g.crew.length || g.empty) { w.arty?.clear?.(g, 1); g.want = 0; this.stop(g); v.work = { k: 'hitch', id: g.id, t0: w.tick, T: HITCH, still: 1, x: g.x, y: g.y, dir: g.dir }; w.ev.push({ t: 'hitch', id: v.id, g: g.id, on: 1 }); } return; }
    if (v.way || v.req) return; if (o.st > 3) { v.order = null; w.note(v.pl, 'noroute', v); return; } o.st = (o.st || 0) + 1; if (g.deploy > 0) g.want = 0; // the stern should end up at the trails: stop just past them, looking away from the gun
    const a = g.dir + PI, r = 2.7 + v.box[0] + HOOK + .6; for (const k of [0, .4, -.4, .8, -.8, 1.3, -1.3, PI]) { const x = g.x + cos(a + k) * r, y = g.y + sin(a + k) * r, q = w.grid.idx(x, y); if (q >= 0 && w.nav.clr[v.nk][q] >= NEED[v.nk] && !this.taken(x, y, v)) { this.go(v, x, y, { dir: a + k, hard: o.st < 3 ? 1 : 0 }); return; } } this.go(v, g.x + cos(a) * 8, g.y + sin(a) * 8);
  },
  unhitchTick(v, o) { const w = this.w; if (!v.tow) { v.order = null; return; } if (v.work) return; if (o.x !== undefined && !o.st) { o.st = 1; if (len(o.x - v.x, o.y - v.y) > 3) { const a = o.dir ?? atan2(o.y - v.y, o.x - v.x); this.go(v, o.x + cos(a + PI) * 0, o.y, {}); return; } } if (v.way || v.req || Math.abs(v.spd) > .2) return; const g = w.byId.get(v.tow); v.work = { k: 'unhitch', id: g.id, t0: w.tick, T: HITCH, still: 1, dir: o.dir ?? wrap(g.dir), a0: g.dir }; w.ev.push({ t: 'hitch', id: v.id, g: g.id, on: 0 }); g.towed = 0; for (const s of g.crew) { s.x = v.x - v.c * (v.box[0] - .5) + (s.seat % 2 ? .6 : -.6) * -v.s; s.y = v.y - v.s * (v.box[0] - .5) + (s.seat % 2 ? .6 : -.6) * v.c; } g.towed = v.id; },
  // The gun behind its truck: the axle follows the hook, the barrel points backward
  follow(v) { const g = this.w.byId.get(v.tow); if (!g || g.dead) { v.tow = 0; return; } if (v.work && v.work.id === g.id) return; const H = this.hook(v, [0, 0]), a = atan2(H[1] - g.y, H[0] - g.x), x = H[0] - cos(a) * AXLE, y = H[1] - sin(a) * AXLE; g.wheel += len(x - g.x, y - g.y); g.vx = (x - g.x) / DT; g.vy = (y - g.y) / DT; g.x = x; g.y = y; g.dir = wrap(a + PI); g.spd = Math.abs(v.spd); g.c = cos(g.dir); g.s = sin(g.dir); this.ground(g); },
  unhitchNow(v) { const w = this.w, g = v.tow ? w.byId.get(v.tow) : null, p = v.towed ? w.byId.get(v.towed) : null; if (g) { g.towed = 0; g.spd = 0; g.stopT = w.tick; } if (p) { p.tow = 0; if (p.work?.id === v.id) p.work = null; } v.tow = v.towed = 0; },

  // --- jobs that take time -----------------------------------------------------------------------------------------
  stepWork(v) {
    const w = this.w, t = w.tick, W = v.work, k = clamp((t - W.t0) / W.T, 0, 1); if (W.k === 'hitch' || W.k === 'unhitch') {
      const g = w.byId.get(W.id); if (!g || g.dead) { v.work = null; v.tow = 0; return; } const H = this.hook(v, [0, 0]); if (W.k === 'hitch') { const hx = H[0] - v.c * AXLE, hy = H[1] - v.s * AXLE, e = smooth(0, 1, k); this.shift(g, lerp(W.x, hx, e), lerp(W.y, hy, e), W.dir + wrap(v.dir + PI - W.dir) * e); if (k >= 1) { v.work = null; v.tow = g.id; g.towed = v.id; g.want = 0; if (v.order?.t === 'tow') v.order = null; w.ev.push({ t: 'hooked', id: v.id, g: g.id }); w.ev.push({ t: 'say', k: 'ready', id: v.id, pl: v.pl }); } }
      else { if (t - W.t0 === 24) { g.towed = 0; } if (k > .4) { const e = smooth(0, 1, (k - .4) / .6), a = W.a0 + wrap(W.dir - W.a0) * e, x0 = H[0] - v.c * AXLE, y0 = H[1] - v.s * AXLE; this.shift(g, x0 - v.c * 1.6 * e, y0 - v.s * 1.6 * e, a); } if (k >= 1) { v.work = null; v.tow = 0; g.towed = 0; g.stopT = t; g.spd = 0; if (v.order?.t === 'unhitch') v.order = null; w.ev.push({ t: 'unhooked', id: v.id, g: g.id }); } } return; }
    if (W.k === 'leaf') { v.leaf = Math.max(v.leaf || 0, W.a + (1 - W.a) * k); if (v.fireT || v.empty || t - v.heavyT < 10) { v.work = null; return; } if (k >= 1) { v.work = null; v.leaf = 1; w.ev.push({ t: 'leaf', id: v.id, k: 'done', x: v.x, y: v.y }); } return; }
    if (W.k === 'lay' || W.k === 'pick') { const d = this.decks.find(d => d.id === W.deck); if (!d) { v.work = null; return; } d.k = W.k === 'lay' ? k : 1 - k; if (k < 1) return; v.work = null; if (W.k === 'lay') { this.openDeck(d); v.load = 0; w.ev.push({ t: 'bridge', k: 'laid', id: d.id, i: -1, x: d.x, y: d.y, z: d.z0, dir: d.dir, len: d.len, w: d.w, by: v.id }); w.ev.push({ t: 'say', k: 'ready', id: v.id, pl: v.pl }); } else { const i = this.decks.indexOf(d), j = this.bridges.indexOf(d); if (i >= 0) this.decks.splice(i, 1); if (j >= 0) this.bridges.splice(j, 1); v.load = 1; w.ev.push({ t: 'bridge', k: 'taken', id: d.id, i: -1, x: d.x, y: d.y, z: d.z0, dir: d.dir, len: d.len, w: d.w, by: v.id }); } if (v.order?.t === 'bridge') v.order = null; }
  },
  shift(g, x, y, a) { const m = len(x - g.x, y - g.y); g.wheel += m; g.x = x; g.y = y; g.dir = wrap(a); g.c = cos(g.dir); g.s = sin(g.dir); g.spd = m / DT; this.ground(g); },
  // Trails of a gun: spread and closed by the crew
  setUp(v) { const n = v.setup, o = v.deploy; if (!n || v.towed) return; const k = v.def.men ? v.crew.length / v.def.men : 1, r = DT * (.4 + .6 * k); if (v.want > 0 && o < 1 && Math.abs(v.spd) < .1 && v.crew.length) { v.deploy = Math.min(1, o + r / n); if (!o) this.w.ev.push({ t: 'deploy', id: v.id, on: 1, T: n }); if (v.deploy >= 1) this.w.ev.push({ t: 'say', k: 'set', id: v.id, pl: v.pl }); } else if (v.want <= 0 && o > 0 && v.crew.length) { v.deploy = Math.max(0, o - r / (v.pack || n)); if (o >= 1) this.w.ev.push({ t: 'deploy', id: v.id, on: 0, T: v.pack }); if (!v.deploy && v.goal && !v.way) this.route(v); } },

  // --- bridge tank -------------------------------------------------------------------------------------------------
  // Shortest way over the obstacle at a point: {x, y (middle), dir, w (width), a, b (the banks)} or {why}
  gapAt(x, y, dir) {
    const w = this.w, C = w.nav.clr[TRK], ok = (X, Y) => { const q = w.grid.idx(X, Y); return q >= 0 && C[q] >= NEED[TRK]; }, wet = (X, Y) => { const q = w.grid.idx(X, Y); return q >= 0 && !!(w.grid.t[q] & F_BLD); }; let px = x, py = y; if (ok(x, y)) { let b = 1e9; for (let r = 1.2; r <= 12 && b > 1e8; r += 1.2) for (let k = 0; k < 16; k++) { const X = x + cos(k * PI / 8) * r, Y = y + sin(k * PI / 8) * r; if (!ok(X, Y) && !wet(X, Y) && r < b) { b = r; px = X; py = Y; } } if (b > 1e8) return { why: 'nogap' }; }
    let B = null; for (let k = 0; k < 24; k++) { const a = dir === undefined || dir === null ? k * PI / 24 : dir + (k & 1 ? 1 : -1) * ((k + 1) >> 1) * .03, c = cos(a), s = sin(a); if (k > 12 && dir !== undefined && dir !== null) break; let u = 0, v = 0; while (u < 20 && !(ok(px + c * u, py + s * u) && ok(px + c * (u + 1.8), py + s * (u + 1.8)))) { if (wet(px + c * u, py + s * u)) { u = 99; break; } u += .4; } while (v < 20 && !(ok(px - c * v, py - s * v) && ok(px - c * (v + 1.8), py - s * (v + 1.8)))) { if (wet(px - c * v, py - s * v)) { v = 99; break; } v += .4; } const W = u + v; if (W > 40) continue; if (!B || W < B.w - .3) B = { x: px + c * (u - v) / 2, y: py + s * (u - v) / 2, dir: a, w: W }; }
    if (!B) return { why: 'widegap' }; const over = B.w - 2 * NEED[TRK] * .3; if (over > SPAN.max) return { why: 'widegap' }; const S = SPAN.stand; for (const f of [1, -1]) if (!ok(B.x + cos(B.dir) * (SPAN.len / 2 + .8) * f, B.y + sin(B.dir) * (SPAN.len / 2 + .8) * f)) return { why: 'nobank' }; void S; return B;
  },
  bridgeTick(v, o) {
    const w = this.w; if (v.work || !v.def.bridge) { if (!v.def.bridge) v.order = null; return; } if (!o.st) {
      const d = v.load ? null : this.bridges.find(b => !b.gone && len(b.x - o.x, b.y - o.y) < b.len / 2 + 5 && b.team === v.team); if (!v.load && !d) { v.order = null; w.note(v.pl, 'nobridge', v); return; } const G = d ? { x: d.x, y: d.y, dir: d.dir } : this.gapAt(o.x, o.y, o.dir); if (G.why) { v.order = null; w.note(v.pl, G.why, v); return; } o.g = { x: G.x, y: G.y, dir: G.dir }; o.d = d ? d.id : 0; const c = w.nav.comp[TRK]; const ends = [1, -1].map(f => { const x = G.x - cos(G.dir) * SPAN.stand * f, y = G.y - sin(G.dir) * SPAN.stand * f, q = w.nav.nearest(x, y, TRK, 0, 3), m = w.nav.nearest(v.x, v.y, TRK, 0, 3); return { f, x, y, d: len(v.x - x, v.y - y) + (q < 0 ? 1e6 : m >= 0 && c[q] !== c[m] ? 1e4 : 0) }; }).sort((a, b) => a.d - b.d); const e = ends[0]; if (e.d > 1e5) { v.order = null; w.note(v.pl, 'nobank', v); return; } o.f = e.f; o.st = 1; o.x1 = e.x; o.y1 = e.y; this.go(v, e.x, e.y, { dir: wrap(G.dir + (e.f > 0 ? 0 : PI)), hard: 1 }); return; }
    if (v.way || v.req || v.face !== null || Math.abs(v.spd) > .05) return; const want = wrap(o.g.dir + (o.f > 0 ? 0 : PI)); if (len(v.x - o.x1, v.y - o.y1) > 2.4 || Math.abs(wrap(v.dir - want)) > .12) { if (o.st > 4) { v.order = null; w.note(v.pl, 'noroute', v); return; } o.st++; if (len(v.x - o.x1, v.y - o.y1) > 1.2) this.go(v, o.x1, o.y1, { dir: want, hard: 1 }); else v.face = want; return; }
    if (o.d) { const d = this.decks.find(d => d.id === o.d); if (!d) { v.order = null; return; } if (d.use.length || w.veh.some(u => u.deck === d.id && !u.dead)) return; for (const s of w.sol) if (s.state < 2 && s.mode === 0 && this.deckOf(s.x, s.y) === d) return; this.closeDeck(d); v.work = { k: 'pick', deck: d.id, t0: w.tick, T: LAY, still: 1 }; w.ev.push({ t: 'bridge', k: 'take', id: d.id, by: v.id }); return; }
    const c = cos(want), s = sin(want), x = v.x + c * SPAN.stand, y = v.y + s * SPAN.stand, [z0, z1] = banks(w.map, x, y, want), d = { id: w.nextId++, isDeck: true, gone: w.tick, i: -1, x, y, dir: want, len: SPAN.len, w: SPAN.w, z0, z1, up: SPAN.rise, kind: 'laid', hp: SPAN.hp, hp0: SPAN.hp, two: 0, use: [], last: 0, cnt: 0, wt: [-999, -999], rf: 0, rt: 0, pl: v.pl, team: v.team, k: 0, by: v.id }; this.decks.push(d); this.bridges.push(d); v.work = { k: 'lay', deck: d.id, t0: w.tick, T: LAY, still: 1 }; w.ev.push({ t: 'bridge', k: 'lay', id: d.id, by: v.id, x, y, dir: want });
  },

  // --- land drone --------------------------------------------------------------------------------------------------
  bombTick(v, o) { // every tick: drives at the target and goes off
    const w = this.w, e = o.id ? w.byId.get(o.id) : null; if (o.id && (!e || e.dead || e.gone || e.state)) { v.order = null; return; } const x = e ? e.x : o.x, y = e ? e.y : o.y, r = e?.isVeh ? this.gapTo(e, v.x, v.y) : e?.isStr ? e.dist(v.x, v.y) : len(x - v.x, y - v.y); if (r < (e ? e.isVeh || e.isStr ? v.box[0] + 1.1 : 2.2 : 1.8)) { this.detonate(v); return; }
    const g = v.goal; if (!g && v.arrived && r < 6 && !v.req) { this.detonate(v); return; } if ((!g && !v.req || g && len(g.x - x, g.y - y) > 4) && (w.tick + v.id) % 20 === 0) { if (v.noway && w.tick - v.noway < 60) { v.order = null; return; } const q = w.nav.nearest(x, y, v.nk, 0, 12), p = q >= 0 ? w.nav.pt(q, v.nk) : [x, y]; this.go(v, p[0], p[1]); } },
  detonate(v) { const w = this.w; if (v.dead || !v.def.bomb) return; const sh = w.src(v), x = v.x, y = v.y, z = v.h + .4; v.hp = 0; v.dead = w.tick || 1; v.deadT = w.tick; v.how = 'bomb'; w.nav.cancel(v); this.dropWay(v); w.ev.push({ t: 'vdead', id: v.id, how: 'bomb', by: 0, x, y, z: v.h }); let T = null, b = v.box[0] + 1.6; for (const e of w.veh) if (e !== v && !e.dead && e.team !== v.team && !(e.cls === 'heli' && !e.low)) { const d = this.gapTo(e, x, y); if (d < b) { b = d; T = e; } } w.combat.explode(x, y, z, WEAPONS[v.def.bomb], sh, T); this.remove(v); }, // right under or beside a vehicle it hits squarely
  remove(v) { const w = this.w, i = w.veh.indexOf(v); this.unwreck(v); this.unhitchNow(v); this.dropWay(v); w.nav.cancel(v); if (i >= 0) w.veh.splice(i, 1); w.byId.delete(v.id); w.ev.push({ t: 'del', id: v.id }); for (const o of w.veh) { const k = o.near.indexOf(v); if (k >= 0) o.near.splice(k, 1); } },

  // --- swimming ----------------------------------------------------------------------------------------------------
  // No road over the water: amphibious carriers look for a place where one straight leg leads across
  swimPlan(v, g) {
    if (!SWIMS.has(v.kind) || v.imm) return null; const w = this.w, C = w.nav.clr[v.nk], G = w.grid, dry = (x, y) => { const q = G.idx(x, y); return q >= 0 && C[q] >= NEED[v.nk] + 1 && !(G.t[q] & F_WATER); }, D = len(g.x - v.x, g.y - v.y), c = (g.x - v.x) / (D || 1), s = (g.y - v.y) / (D || 1), m0 = w.nav.nearest(v.x, v.y, v.nk, 0, 4), m1 = w.nav.nearest(g.x, g.y, v.nk, 0, 8), co = w.nav.comp[v.nk]; if (m0 < 0 || m1 < 0) return null; let best = null;
    for (const off of [0, 8, -8, 16, -16, 26, -26, 40, -40, 60, -60]) { if (best && Math.abs(off) > best.c) break; let a = null, wet = 0; for (let u = 0; u <= D + 1; u += 1.2) { const x = v.x + c * u - s * off, y = v.y + s * u + c * off, q = G.idx(x, y); if (q < 0) break; if (G.t[q] & F_DEEP) { wet = 1; continue; } if (G.t[q] & F_BLD) { a = null; wet = 0; continue; } if (!dry(x, y)) continue; if (wet && a) { const na = w.nav.nearest(a[0], a[1], v.nk, 0, 3), nb = w.nav.nearest(x, y, v.nk, 0, 3); if (na >= 0 && nb >= 0 && co[na] === co[m0] && co[nb] === co[m1] && len(x - a[0], y - a[1]) < 90) { const k = Math.abs(off); if (!best || k < best.c) best = { c: k, ax: a[0], ay: a[1], bx: x, by: y }; } a = [x, y]; wet = 0; break; } a = [x, y]; wet = 0; } } return best;
  },
  trySwim(v) { const g = v.goal; if (!g || v.swimQ) return false; const S = this.swimPlan(v, g); if (!S) return false; v.swimQ = { ...S, x: g.x, y: g.y, dir: g.dir, hard: g.hard }; g.x = S.ax; g.y = S.ay; g.dir = undefined; g.hard = 0; this.route(v); return true; },
  // Arrived at the bank: into the water, straight across
  swimIn(v) { const S = v.swimQ; v.goal = { x: S.bx, y: S.by, hard: 0, rev: 0 }; this.setWay(v, [S.bx, S.by], 0); if (v.way) v.way.swim = 1; this.w.ev.push({ t: 'swim', id: v.id, on: 1 }); },
  swimOut(v) { const S = v.swimQ; this.dropWay(v); v.swim = 0; v.swimQ = null; v.stopT = this.w.tick; if (S) this.go(v, S.x, S.y, { dir: S.dir, hard: S.hard }); this.w.ev.push({ t: 'swim', id: v.id, on: 0 }); },

  // --- selling -----------------------------------------------------------------------------------------------------
  // Half the price for what is left of it, the men go home
  scrap(v) { const w = this.w, P = w.players[v.pl]; if (v.dead) return false; if (w.tick - v.hitT < 200) { w.note(v.pl, 'scrapfire', v); return false; } this.unload(v, { quick: 1 }); for (const s of v.riders.slice()) this.getOff(v, s, 1); const n = Math.round(w.cost(v.pl, v.def.cost) * .5 * clamp(v.hp / v.def.hp, 0, 1)); P.supply += n; const q = v.cq ? w.byId.get(v.cq) : null; for (const s of v.crew.slice()) { P.men = Math.min(300, P.men + 1); s.state = 3; w.nav.cancel(s); w.byId.delete(s.id); w.ev.push({ t: 'del', id: s.id }); } w.sol = w.sol.filter(s => s.state !== 3); v.crew.length = 0; if (q) { q.men.length = 0; this.fold(q); } w.ev.push({ t: 'supply', pl: v.pl, n, x: v.x, y: v.y }); w.ev.push({ t: 'scrap', id: v.id, x: v.x, y: v.y, kind: v.kind }); this.remove(v); return true; },
};
