// Rings of walls: nobody walls himself in. Whoever builds a ring works on it from the outside, whoever stands about inside goes out while there is still a gap, and that is where they gather afterwards.
// Men who stay inside (a garrison, a squad at its posts) and are sent out later put a ladder to their own wall and climb over it one after the other. Vehicles need a gap: pull a piece down.
// Mixed into Works (works.js).
//   ring(e, k)          k = INF or TRK -> {side, ...}: from which side of wall piece e one gets away once everything planned around it stands: 1 = in front, -1 = behind, 0 = no difference
//   leave(q, men, e)    the squad that builds piece e: idle men and the places they would go back to move outside
//   evict(e)            piece e is about to be closed: true while a digger is still in there and on its way out
//   shutIn(sq, x, y, men)   squad.js march() asks: own walls between them and the point? Then they get the order ladder first, afterwards the one they had
// ORDER ladder {s: piece, d: 1 | -1 side they come from, x, y, then: order}      ACT ladder {s, d, t}, then climbdown (build.js); s.lift = height above the ground, s.ladder = where he comes down      STATE piece.lad = [side, tick] a ladder leans there until then
import { INF, TRK } from './nav.js';
import { NAV } from './mapgen.js';
import { LAYOUT } from './structure.js';
import { clamp, len, atan2, PI } from './gmath.js';
const DT = .05, HALF = 26, DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1], TOP = 3.12, CLIMB = 1.5, OVER = .7, NEXT = 26; // cells the search looks around; the wall is as high as this, a man climbs so many metres a second, needs that long on the top; ticks until the next one takes hold of the ladder
const BARS = {}; // kind -> bit 0 stops men (whatever they could climb over does not count), bit 1 stops tracks
export const stops = (kind, k) => { let b = BARS[kind]; if (b === undefined) { b = 0; for (const q of LAYOUT[kind]?.box || []) { if (q[7] & 1 && q[7] !== 4 && q[4] > 1.3) b |= 1; if (q[7] === 2 || q[7] === 3) b |= 2; } BARS[kind] = b; } return b >> (k === INF ? 0 : 1) & 1; };
const cut = (ax, ay, bx, by, cx, cy, dx, dy) => { const s = (x, y, X, Y, u, v) => (X - x) * (v - y) - (Y - y) * (u - x), a = s(ax, ay, bx, by, cx, cy), b = s(ax, ay, bx, by, dx, dy), c = s(cx, cy, dx, dy, ax, ay), d = s(cx, cy, dx, dy, bx, by); return a > 0 !== b > 0 && c > 0 !== d > 0; };

export const WALLS = {
  // Two floods over the cells of the way finder, one from each side of the piece, as if all that is planned here stood already
  ring(e, k) {
    const w = this.w, M = this.rg; if (M && M.t === w.tick && M.id === e.id && M.k === k && M.n === w.str.length) return M;
    const N = w.nav, C = N.C, R = N.rep[k], E = N.edge[k], H = k === INF ? N.hop : null, I = N.hi, c0 = clamp(Math.floor(e.x / NAV), 0, C - 1), r0 = clamp(Math.floor(e.y / NAV), 0, C - 1), a0 = Math.max(0, c0 - HALF), b0 = Math.max(0, r0 - HALF), a1 = Math.min(C - 1, c0 + HALF), b1 = Math.min(C - 1, r0 + HALF), W = a1 - a0 + 1, no = new Uint8Array(W * (b1 - b0 + 1));
    this.B.around(e.x, e.y, HALF * NAV + 4, s => {
      if (s.gone || s.built >= 1 || s.pull || !stops(s.kind, k)) return; const line = s.def.line, m = line ? 2 : Math.ceil(Math.max(s.hx, s.hy) * 1.45 / NAV) + 1, ci = Math.floor(s.x / NAV), ri = Math.floor(s.y / NAV), [px, py] = s.world(0, -s.hy - .35), [qx, qy] = s.world(0, s.hy + .35);
      for (let r = Math.max(b0, ri - m); r <= Math.min(b1, ri + m); r++) for (let c = Math.max(a0, ci - m); c <= Math.min(a1, ci + m); c++) { const q = r * C + c, i = (r - b0) * W + c - a0; if (R[q] < 0) continue; const [x, y] = N.pt(q, k); if (!line) { if (s.inside(x, y, .5)) no[i] = 255; continue; } for (let d = 0; d < 8; d++) { const u = c + DX[d], v = r + DY[d]; if (no[i] >> d & 1 || u < 0 || v < 0 || u >= C || v >= C || R[v * C + u] < 0) continue; const [X, Y] = N.pt(v * C + u, k); if (cut(x, y, X, Y, px, py, qx, qy)) no[i] |= 1 << d; } }
    });
    const go = sd => {
      let q = -1; for (const g of [1.7, 2.9, 4.1]) { const [x, y] = e.world(sd * (e.hx + g), 0), o = N.cell(x, y); if (R[o] < 0 || e.local(...N.pt(o, k))[0] * sd < e.hx + .15) continue; q = o; break; } if (q < 0) return null; const seen = new Uint8Array(no.length), Q = [q]; seen[(((q / C) | 0) - b0) * W + q % C - a0] = 1;
      for (let i = 0; i < Q.length; i++) { const o = Q[i], c = o % C, r = (o / C) | 0, z = (r - b0) * W + c - a0; if (c === a0 && a0 > 0 || r === b0 && b0 > 0 || c === a1 && a1 < C - 1 || r === b1 && b1 < C - 1) return { open: 1, seen }; const m = (E[o] | (H ? H[o] | I[o] : 0)) & ~no[z]; for (let d = 0; d < 8; d++) { if (!(m >> d & 1)) continue; const u = c + DX[d], v = r + DY[d], j = (v - b0) * W + u - a0; if (u < a0 || v < b0 || u > a1 || v > b1 || seen[j]) continue; seen[j] = 1; Q.push(v * C + u); } } return { open: 0, seen };
    }, f = go(1), b = go(-1), side = !f || !b ? f?.open ? 1 : b?.open ? -1 : 0 : f.open === b.open ? 0 : f.open ? 1 : -1; return this.rg = { t: w.tick, id: e.id, k, n: w.str.length, side, seen: side ? (side > 0 ? b : f)?.seen || null : null, a0, b0, a1, b1, W };
  },
  // Is this place in the part that will be shut?
  within(G, x, y, k) { if (!G.seen) return false; const N = this.w.nav, q = N.from(x, y, k); if (q < 0) return false; const c = q % N.C, r = (q / N.C) | 0; return c >= G.a0 && r >= G.b0 && c <= G.a1 && r <= G.b1 && G.seen[(r - G.b0) * G.W + c - G.a0] === 1; },
  // A place before the open side of piece e, null if there is none. So far away that nobody who looks for cover around it (squad.js slots) ends up behind the wall again
  outside(G, e, k, r = 17) { const w = this.w, p = e.world(G.side * (e.hx + r), 0), c = w.nav.nearest(p[0], p[1], k, 0, 4); if (c < 0) return null; const o = w.nav.pt(c, k); return this.within(G, o[0], o[1], k) ? null : o; },
  leave(q, men, e) {
    if (!stops(e.kind, INF)) return; const G = this.ring(e, INF), o = G.side ? this.outside(G, e, INF) : null; if (!o) return; const w = this.w, S = w.squads_, [x, y] = o, F = q.workFrom; if (F && this.within(G, F.x, F.y, INF)) q.workFrom = { x, y, dir: F.dir };
    const L = men.filter(s => s.mode === 0 && !s.post?.ref && (s.lent && this.within(G, s.lent.x, s.lent.y, INF) || !s.task && !s.act && !w.nav.pending(s) && this.within(G, s.legs.length && s.goal ? s.goal.x : s.x, s.legs.length && s.goal ? s.goal.y : s.y, INF))); if (!L.length) return; const P = S.slots(x, y, atan2(e.y - y, e.x - x) + PI, L); L.forEach((s, i) => { if (s.lent) s.lent = P[i]; if (!s.task && !s.act) S.send(s, P[i]); });
  },
  evict(e) {
    if (!stops(e.kind, TRK)) return false; const w = this.w, t = w.tick; e.evT ||= t; if (t - e.evT > 600) return false; if (e.evN > t) return e.evB === 1; e.evN = t + 10; e.evB = 0; const D = w.veh.filter(v => v.def.dig && v.team === e.team && !v.dead && !v.empty && !v.hold && !v.imm && v.crew.length && len(v.x - e.x, v.y - e.y) < HALF * NAV); if (!D.length) return false; const G = this.ring(e, TRK); if (!G.side) return false;
    const o = this.outside(G, e, TRK, 9); if (!o) return false; const [X, Y] = o; for (const v of D) if (this.within(G, v.x, v.y, TRK)) { e.evB = 1; this.release(v); v.restT = t + 60; if (!v.goal || len(v.goal.x - X, v.goal.y - Y) > 3) this.drive(v, X, Y); } return e.evB === 1;
  },

  // --- over the wall --------------------------------------------------------------------------------------------------
  shutIn(sq, x, y, men) {
    const w = this.w, N = w.nav, o = sq.order; if (!o || o.t === 'ladder' || sq.captive || sq.veh || men.some(m => m.bear || m.carry === 'man')) return false; const c = N.from(x, y, INF), J = N.joined(), b = c < 0 ? 0 : J.get(N.comp[INF][c]) ?? N.comp[INF][c]; if (!b) return false; let s = null, a = 0; for (const m of men) if (m.mode === 0 && (a = N.whole(m.x, m.y)) && a !== b) { s = m; break; } if (!s) return false; let B = null, bd = 1e9;
    this.B.around(s.x, s.y, 60, p => { if (p.gone || p.team !== sq.team || p.kind !== 'twall' || p.built < 1 || p.on || p.up2 || p.pull) return; for (const d of [1, -1]) { const I = p.world(d * (p.hx + .8), 0), O = p.world(-d * (p.hx + .8), 0); if (!w.squads_.free(I[0], I[1]) || !w.squads_.free(O[0], O[1]) || N.whole(I[0], I[1]) !== a) continue; const h = N.whole(O[0], O[1]); if (!h || h === a) continue; const k = len(I[0] - s.x, I[1] - s.y) + len(O[0] - x, O[1] - y) * .3 + (h === b ? 0 : 200); if (k < bd) { bd = k; B = [p, d]; } } }); if (!B) return false;
    w.squads_.start(sq, { t: 'ladder', s: B[0].id, d: B[1], x, y, dir: o.dir, then: o }); return true;
  },
  // Places at the foot of the ladder: the first one takes hold of it, the others wait behind him in twos
  queue(p, d, i) { return i ? p.world(d * (p.hx + 1.7 + ((i - 1) >> 1) * 1.1), i & 1 ? -.55 : .6) : p.world(d * (p.hx + .5), 0); },
  ladder(sq, o) { const w = this.w; o.live = 1; o.t0 = w.tick; sq.moving = true; this.climbers(sq, o, sq.fit); },
  climbers(sq, o, men) {
    const w = this.w, t = w.tick, S = w.squads_, N = w.nav, p = w.byId.get(o.s), go = () => { sq.order = null; if (o.then && sq.men.some(s => !s.state)) S.start(sq, o.then); }; if (!p || p.kind !== 'twall' || p.gone || p.up2) { go(); return; } if (t - o.t0 > 2400) { sq.order = null; S.tell(sq, 'noroute'); return; } if ((t + sq.id) % 4 && t !== o.t0) return; const I = p.world(o.d * (p.hx + .8), 0), a = N.whole(I[0], I[1]), L = []; let on = 0;
    for (const s of men) { if (s.mode === 1 && s.legs.length || s.act?.k === 'climbdown') { on++; continue; } if (s.act?.k === 'ladder') { on++; continue; } if (s.mode === 0 && !s.act && N.whole(s.x, s.y) === a) L.push(s); else if (s.act) on++; } if (!L.length) { if (!on) go(); return; } p.lad = [o.d, t + 60]; L.sort((a, b) => p.dist(a.x, a.y) - p.dist(b.x, b.y) || a.id - b.id);
    L.forEach((s, i) => { const q = this.queue(p, o.d, i), d = len(s.x - q[0], s.y - q[1]); if (!i && d < .7 && !s.legs.length) { if (t < (p.ladT || 0)) return; p.ladT = t + NEXT; w.nav.cancel(s); s.act = { k: 'ladder', s: p.id, d: o.d, t: 0, keep: 1 }; s.actT = 9; s.ladder = q; s.goal = null; w.ev.push({ t: 'vault', id: s.id, x: s.x, y: s.y, h: TOP }); return; } if (d > .6 && (!s.legs.length && !N.pending(s) || s.goal && len(s.goal.x - q[0], s.goal.y - q[1]) > .4)) S.send(s, { x: q[0], y: q[1], dir: p.dir + (o.d > 0 ? PI : 0), cover: 0 }); });
  },
  // Up, over the top, and down on the other side (climbdown)
  rung(s, A) {
    const w = this.w, p = w.byId.get(A.s); if (!p || p.gone || s.state) { s.act = { k: 'climbdown', keep: 1 }; return true; } s.spd = 0; s.stance = 0; s.dir = s.aim = p.dir + (A.d > 0 ? PI : 0); s.lift = Math.min(TOP, (s.lift || 0) + CLIMB * DT); if (s.lift < TOP) { [s.x, s.y] = p.world(A.d * (p.hx + .42), 0); this.w.moved(s); return true; } A.t += DT; const k = clamp(A.t / OVER, 0, 1); [s.x, s.y] = p.world(A.d * (p.hx + .42) * (1 - 2 * k), 0); if (k > .5) s.ladder = p.world(-A.d * (p.hx + .55), 0); if (k < 1) return true; s.goal ||= w.squads_.here({ x: s.ladder[0], y: s.ladder[1] }, s.dir); s.act = { k: 'climbdown', keep: 1 }; return true;
  },
  // Somebody is left on the wrong side of the wall: he was on the ladder when the order changed, or lay there wounded. He comes after the others when they have stopped
  strand() {
    const w = this.w, t = w.tick, N = w.nav, T = new Set(); for (const s of w.str) if (s.kind === 'twall' && !s.gone && s.built >= 1) T.add(s.team); if (!T.size) return;
    for (const q of w.squads) {
      if (q.gone || q.order || q.moving || q.veh || q.captive || !T.has(q.team) || t - q.contact < 100 || (q.wallT || 0) > t) continue; const M = q.men.filter(s => !s.state && s.mode === 0 && !s.act && !s.task && !s.legs.length && !s.lift && !s.away && !s.hand); if (M.length < 2) continue; const A = new Map(), at = new Map(); for (const s of M) { const a = N.whole(s.x, s.y); at.set(s, a); if (a) A.set(a, (A.get(a) || 0) + 1); } if (A.size < 2) continue; let b = 0; for (const [a, n] of A) if (!b || n > A.get(b)) b = a;
      const R = M.filter(s => at.get(s) === b), F = M.filter(s => at.get(s) && at.get(s) !== b), x = R.reduce((k, s) => k + s.x, 0) / R.length, y = R.reduce((k, s) => k + s.y, 0) / R.length; q.wallT = t + 200; q.order = { t: 'move', x, y, dir: q.dir }; if (!this.shutIn(q, x, y, F)) q.order = null;
    }
  },
};
