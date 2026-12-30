// Medevac men: unarmed, not under anybody's command. They wait beside the tent, two of them fetch a wounded man with the stretcher, up to 170 m away, and carry him into a bed. A single one borrows a rifleman who has nothing to do, or treats the man where he lies.
// Part of the class Medical (sim/medical.js), which also lists the fields and events.
//   this.lits = [{id, p: wounded, a: front man, b: rear man (0 = still to be found), tent, st: 'go' | 'load' | 'carry', t: seconds left to load, bt: tick at which the rear man sets out, tr: [x, y, ...] way of the front man, dir}]
import { INF } from '../nav.js';
import { atan2, cos, sin, len } from '../gmath.js';
const DT = .05, REACH = 170, LOAN = 40, GAP = 2.25, BODY = 1.2, LOAD = 3.6, FILE = 46, SLOW = .55; // metres from the tent; from which a rifleman is borrowed; between the two bearers; from the rear one to the middle of the wounded man; seconds to unroll and load; ticks between the two when they walk out: 6 to 7 m; share of the walking speed with a load
const NEVER = new Set(['medevac', 'runner', 'crew', 'hqguard', 'outpostcrew', 'sniper', 'recon', 'mortar', 'atgm', 'sf']);

export const LITTER = {
  tentOf(s) { const T = this.w.byId.get(s.sq.home); if (this.works_(T)) return T; const N = this.tentNear(s.team, s.x, s.y); if (N) s.sq.home = N.id; return N; },
  // Once a second: who has time looks for the next one
  dispatch() {
    const w = this.w, t = w.tick, free = []; for (const q of w.squads) if (q.kind === 'medevac' && !q.gone && !q.order) for (const s of q.men) if (!s.state && s.mode < 2 && !s.task && !s.act) free.push(s); for (const L of this.lits) if (L.st === 'go' && !L.b) this.partner(L, free); if (!free.length) return; const nth = {};
    for (const s of free) {
      if (s.task) continue; const T = this.tentOf(s); if (!T) continue; let b = null, bs = 1e9; if (s.hp > 25 && t - s.fireT > 60) for (const p of w.downs[s.team]) {
        if (p.helper || p.lit || p.mode > 1 || p.hot === 2 || t < (p.noLit || 0) || p.want && t < p.wantT || p.amb && t < p.ambT || t - p.downT < 100 /* his comrades come first */ || len(p.x - T.x, p.y - T.y) > REACH) continue; const d = len(p.x - s.x, p.y - s.y); if (d * 1.25 / 2.9 > p.bleed - 4 || p.hot && p.bleed > 45) continue; const k = d + (p.hot ? 60 : 0) + (p.mode ? 30 : 0) + p.bleed * .2; if (k < bs) { bs = k; b = p; } }
      if (b && b.mode === 1) { s.goal = null; this.sendTo(s, b); continue; } // no room for a stretcher on the stairs: he is treated there
      if (b) { const [x, y] = T.at('door'), L = { id: this.litN++, team: s.team, p: b.id, a: s.id, b: 0, tent: T.id, st: 'go', t: 0, t0: t, t1: 0, bt: 0, n: 0, tr: [], dir: atan2(y - b.y, x - b.x) }; this.lits.push(L); this.hire(L, s, b); this.partner(L, free); continue; }
      const i = nth[T.id] = (nth[T.id] || 0) + 1; if (s.legs.length || w.nav.pending(s) || s.hp < 90 && this.near1(s, T)) continue; let [x, y] = T.world(7.1 + (i & 1) * .9, 1.4 + i * 1.05); if (len(s.x - x, s.y - y) < 1.6) continue; if (!w.squads_.free(x, y)) { const c = w.nav.nearest(x, y, INF, 0, 4); if (c < 0) continue; [x, y] = w.nav.pt(c, INF); if (len(s.x - x, s.y - y) < 2.4) continue; } w.squads_.send(s, { x, y, dir: T.dir, cover: 0 });
    }
  },
  near1(s, T) { return !s.task && T.beds.includes(0) && (s.task = { k: 'heal', s: T.id, n: 0, t0: this.w.tick }, true); },
  hire(L, s, p) { if (s.task?.k === 'work') this.w.works.free(s); s.keepGoal = s.sq.kind === 'medevac' ? null : s.goal; s.task = { k: 'bear', lit: L.id, id: p.id }; if (s.id === L.a) { p.helper = s.id; s.roll = 1; } },
  // A second man: another medevac, else a rifleman close to the wounded man
  partner(L, free) {
    const w = this.w, t = w.tick, p = w.byId.get(L.p), a = w.byId.get(L.a); if (!p || !a) return; let b = null, bd = 90; for (const s of free) { if (s.task || s.team !== L.team || s.id === L.a || s.hp < 25) continue; const d = Math.min(len(s.x - a.x, s.y - a.y), len(s.x - p.x, s.y - p.y)); if (d < bd) { bd = d; b = s; } }
    if (!b) { bd = LOAN; for (const q of w.squads) { if (q.team !== L.team || q.gone || q.veh || q.order || q.moving || NEVER.has(q.kind) || t - q.contact < 100 || q.men.length < 2 || Math.abs(q.x - p.x) > 90 || Math.abs(q.y - p.y) > 90) continue; for (const s of q.men) { if (s.state || s.mode !== 0 || s.task && s.task.k !== 'work' || s.act && s.task?.k !== 'work' || s.away || s.tent || s.w[0].W.setup || s.w0 || s.lift || s.hp < 45 || s.post?.gun) continue; const d = len(s.x - p.x, s.y - p.y) - (q === p.sq ? 8 : 0); if (d < bd) { bd = d; b = s; } } } }
    if (!b) return; L.b = b.id; L.bt = len(a.x - b.x, a.y - b.y) < 9 ? t + FILE : t; this.hire(L, b, p);
  },
  bearer(L, id) { const s = id ? this.w.byId.get(id) : null; return s && !s.state && s.task?.k === 'bear' && s.task.lit === L.id ? s : null; },
  stepLits() { let n = 0; const A = this.lits; for (let i = 0; i < A.length; i++) { const L = A[i]; if (this.litter(L)) A[n++] = L; else L.over = 1; } A.length = n; },
  // One stretcher, every tick. false = finished
  litter(L) {
    const w = this.w, t = w.tick, p = w.byId.get(L.p); let a = this.bearer(L, L.a), b = this.bearer(L, L.b); if (!b) L.b = 0; if (!a && b) { L.a = b.id; L.b = 0; a = b; b = null; if (p && p.state === 1 && L.st !== 'carry') p.helper = a.id; } if (!a || !p || p.state !== 1 || p.mode === 2 || p.mode === 5 && p.lit !== L.id) return this.endLit(L, a, b, p); let T = w.byId.get(L.tent); if (!this.works_(T)) { T = this.tentNear(L.team, p.x, p.y, 260); if (!T) return this.endLit(L, a, b, p); L.tent = T.id; }
    if (L.st === 'carry') { if (b) return this.carry(L, a, b, p, T); this.lay(p); w.ev.push({ t: 'litter', k: 'down', id: L.id, p: p.id, a: a.id, b: 0, x: p.x, y: p.y }); L.st = 'go'; a.act = null; this.hands(a); p.helper = a.id; L.n = 0; return true; } // one of them was hit: the wounded man lies on the ground again, the other one looks for help
    if (L.st === 'load') { if (!b || a.act?.k !== 'treat' || b.act?.k !== 'treat') { L.st = 'go'; if (a.act?.k === 'treat') a.act = null; if (b?.act?.k === 'treat') b.act = null; return true; } L.t -= DT; if (L.t > 0) return true; a.act = null; this.lift(p); p.lit = L.id; a.bear = 1; b.bear = 2; a.roll = 0; a.haul = SLOW; b.act = { k: 'bear', lit: L.id, keep: 1 }; b.actT = 9; L.tr = [b.x, b.y]; L.st = 'carry'; L.n = 0; L.t1 = 0; w.ev.push({ t: 'litter', k: 'lift', id: L.id, p: p.id, a: a.id, b: b.id, x: p.x, y: p.y }); return true; }
    if (p.helper !== a.id) { if (p.helper) return this.endLit(L, a, b, p); p.helper = a.id; } if ((t + L.id) % 6) return true; if (p.hot === 2 || t - L.t0 > 2600) { p.noLit = t + 240; return this.endLit(L, a, b, p); }
    const ra = this.beside(L, a, p, 1.05), rb = b && t >= L.bt ? this.beside(L, b, p, -BODY) : 0; if (ra < 0 || rb < 0) { p.noLit = t + 500; return this.endLit(L, a, b, p); } if (ra && !b) { L.n1 = (L.n1 || 0) + 1; if (L.n1 > 12) { this.endLit(L, a, null, p); if (p.state === 1 && !p.helper && a.sq.kind === 'medevac') { a.legs.length = 0; w.nav.cancel(a); a.task = { k: 'revive', id: p.id, st: 'care', t0: t, t1: t, n: 0 }; p.helper = a.id; this.reach(a, p, a.task); } return false; } } // nobody to help him: he treats the man himself
    if (ra && rb) { L.st = 'load'; L.t = LOAD; for (const s of [a, b]) { s.legs.length = 0; w.nav.cancel(s); s.act = { k: 'treat', id: p.id, keep: 1 }; s.actT = 9; } a.roll = 0; w.ev.push({ t: 'litter', k: 'load', id: L.id, p: p.id, a: a.id, b: b.id, x: p.x, y: p.y, z: p.h, T: LOAD, snd: 'bandage' }); } return true;
  },
  // Walks to his end of the stretcher (u = metres from the wounded man along the way home). 1 there, 0 on the way, -1 cannot get there
  beside(L, s, p, u) {
    const w = this.w; let x = p.x + cos(L.dir) * u, y = p.y + sin(L.dir) * u; if (!w.squads_.free(x, y)) { x = p.x - sin(L.dir) * u * .85; y = p.y + cos(L.dir) * u * .85; } const d = len(s.x - x, s.y - y); if (d < .75 || d < 1.6 && !s.legs.length && w.tick - (s.task.t1 || 0) > 30) return 1; if (s.legs.length || w.nav.pending(s) || s.act) { if (s.goal && len(s.goal.x - x, s.goal.y - y) < 2) return 0; } if (w.tick - (s.task.t1 || -99) < 20) return 0; s.task.t1 = w.tick; if ((s.task.n = (s.task.n || 0) + 1) > 9) return -1; w.squads_.send(s, { x, y, dir: atan2(p.y - y, p.x - x), cover: 0 }, p.hot ? 1 : 0); return 0;
  },
  // On the way to the tent: the front man walks, the rear one and the stretcher follow on his track
  carry(L, a, b, p, T) {
    const w = this.w, t = w.tick, [x, y] = T.at('door'), Q = L.tr; a.haul = SLOW; a.tgt = b.tgt = 0; a.next = Math.max(a.next, t + 20); b.next = Math.max(b.next, t + 20); if (len(a.x - x, a.y - y) < 2.4) { if (this.bed(p, T)) return this.endLit(L, a, b, null); a.legs.length = 0; a.spd = 0; } // all beds taken: they stand at the door and wait
    else if (!a.legs.length && !w.nav.pending(a) && !a.act && t - L.t1 > 16) { L.t1 = t; if (++L.n > 10) { this.lay(p); p.noLit = t + 600; return this.endLit(L, a, b, p); } w.squads_.send(a, { x, y, dir: T.dir, cover: 0 }); }
    const n = Q.length; if (len(a.x - Q[n - 2], a.y - Q[n - 1]) > .2) Q.push(a.x, a.y); if (Q.length > 48) Q.splice(0, 8); let r = GAP, X = a.x, Y = a.y; for (let i = Q.length - 2; i >= 0 && r > 0; i -= 2) { const dx = Q[i] - X, dy = Q[i + 1] - Y, d = len(dx, dy); if (d >= r) { X += dx / d * r; Y += dy / d * r; r = 0; } else { r -= d; X = Q[i]; Y = Q[i + 1]; } }
    b.x = X; b.y = Y; b.spd = a.spd; b.stance = 0; const d = len(a.x - X, a.y - Y); if (d > .3) b.dir = b.aim = p.dir = atan2(a.y - Y, a.x - X); const k = Math.min(1, BODY / GAP); p.x = X + (a.x - X) * k; p.y = Y + (a.y - Y) * k; p.h = b.h + (a.h - b.h) * k; if (a.act?.k === 'treat') a.act = null; return true;
  },
  a_bear(s, A) { if (!this.lits.some(L => L.id === A.lit && L.st === 'carry' && L.b === s.id)) return false; s.stance = 0; return true; },
  endLit(L, a, b, p) { const w = this.w; for (const s of [a, b]) if (s) { if (s.act && (s.act.k === 'treat' || s.act.k === 'bear')) s.act = null; s.task = null; this.hands(s); s.dash = 0; s.next = s.disarmed ? 1e9 : Math.min(s.next, w.tick + 10); if (p && p.helper === s.id) p.helper = 0; if (s.sq.kind === 'medevac') { s.legs.length = 0; w.nav.cancel(s); s.goal = w.squads_.here(s, s.dir); } else this.back(s); } if (p && p.lit === L.id && p.state === 1) this.lay(p); return false; },
};
