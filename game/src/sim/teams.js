// Fire teams. A squad that is shot at on its way does not run through it: everybody goes down behind the nearest thing that hides him, then one half keeps the enemy's heads down while the other runs to the next cover, and they swap. The same way an attack closes in and a squad falls back.
//   ORDERS    move (not at a run), attack and retreat. A move that leads away from the enemy is carried out like a retreat
//   TOGETHER  Three men and fewer, or men whose rifles do not reach the one who fires at them (a machine gun far off), cannot cover each other: they stay down behind their cover, throw smoke if they have some, and all run at once, from cover to cover
//   STATE     sq.tm = { k: 'move' | 'attack' | 'retreat', p: [x, y, ...] the way, d: [metres from its start], half: the half that goes, T: until when at the longest, n: men at the start, t0, in: [is each half at the end of the way?], ids: who takes part, sm: tick of the last smoke, w: they wait until this tick, all: 1 = they run together }      missing or null = they are not at it
//   A MAN     s.team2  his half: 0 with the machine guns, 1 the others      s.cf  until this tick he gives covering fire: up sooner, longer bursts, shorter pauses, at places where he has seen somebody too (soldier.js)
//   EVENT     team { sq, id: who calls it, k: 'go' | 'cover', x, y, n: men who run }
import { INF } from './nav.js';
import { NEAR, SLOT } from './near.js';
import { clamp, sin, cos, atan2, len, wrap } from './gmath.js';
export const FAR = 180, LEAST = 4; // metres from which on nobody bothers; men a squad needs for two halves
const LATE = 150, HOT = 170; // ticks a run may take; ticks after the last contact
export const foot = L => L.filter(s => s.mode === 0 && (!s.act || s.act.k === 'vault' || s.act.k === 'scale') && !s.task && !s.thrown && !s.hand && !s.away);
const gun = s => s.w[0].W.setup || s.w[0].W.mag >= 100;

// Metres along the way of the point of it that is nearest to x, y, and back: the point after r metres
export function far(T, x, y) { const p = T.p, d = T.d; let r = 0, b = 1e9; for (let j = 0; j + 1 < d.length; j++) { const X = p[j * 2], Y = p[j * 2 + 1], dx = p[j * 2 + 2] - X, dy = p[j * 2 + 3] - Y, l = d[j + 1] - d[j] || 1e-3, u = clamp(((x - X) * dx + (y - Y) * dy) / (l * l), 0, 1), q = len(X + dx * u - x, Y + dy * u - y); if (q < b - .01) { b = q; r = d[j] + u * l; } } return r; }
export function point(T, r) { const p = T.p, d = T.d, n = d.length - 1; let j = 0; while (j < n - 1 && d[j + 1] < r) j++; const u = clamp((r - d[j]) / (d[j + 1] - d[j] || 1), 0, 1); return [p[j * 2] + (p[j * 2 + 2] - p[j * 2]) * u, p[j * 2 + 1] + (p[j * 2 + 3] - p[j * 2 + 1]) * u]; }
const mid = L => { let x = 0, y = 0; for (const s of L) { x += s.x; y += s.y; } return [x / (L.length || 1), y / (L.length || 1)]; };

// Two halves of about the same size, machine guns in the first. Neighbours stay together
export function halve(sq, L) {
  const n = L.length, a = L.filter(s => s.team2 === 0).length, g = L.filter(gun); if (Math.abs(n - 2 * a) < 2 && !g.some(s => s.team2)) return; const [x, y] = mid(L), c = cos(sq.toThreat || 0), z = sin(sq.toThreat || 0), at = s => -(s.x - x) * z + (s.y - y) * c, G = g.length ? at(g[0]) : -1e9, R = L.slice().sort((p, q) => gun(q) - gun(p) || Math.abs(at(p) - G) - Math.abs(at(q) - G) || p.id - q.id); R.forEach((s, i) => { s.team2 = i < n >> 1 ? 0 : 1; });
}
// Everybody to the nearest place that hides him from there and lets him shoot; who has none lies down where he is
export function scatter(Q, sq, L, x, y, R = 8) {
  const w = Q.w; for (const s of L) { if (s.post || s.cover && Math.abs(wrap(atan2(y - s.y, x - s.x) - (s.goal?.dir ?? 0))) < .8) continue; const a = atan2(y - s.y, x - s.x), g = Q.slots(s.x, s.y, a, [s], { R, see: [x, y] })[0]; if (g.cover || g.step) Q.send(s, g, 1); else { s.legs.length = 0; w.nav.cancel(s); Q.leavePost(s); s.goal = Q.here(s, a); } }
}
// Shall they begin? Somebody shoots at them from a place they know, and they have a way
export function wants(Q, sq, o, men) {
  const w = Q.w, t = w.tick, W = sq.way, back = o.t === 'retreat'; if (!W || sq.captive || sq.hold || sq.st !== 'auto' || sq.low || o.run || t - (back ? sq.contact : sq.under) > (back ? 160 : 24) || !sq.thx || t < (sq.tmT || 0)) return false; const d = len(sq.thx - sq.x, sq.thy - sq.y); if (d > FAR || !back && sq.supp < .1 && !men.some(s => t - s.hitT < 40)) return false; const L = foot(men); if (L.length < (back ? LEAST : 2) || L.length < men.length * .6) return false;
  const r = far(W, sq.x, sq.y); return W.d[W.d.length - 1] - r >= 20;
}
// Does every step take them away from him? Then it is a retreat, whatever it was called
const away = (sq, W) => { const [a, b] = point(W, far(W, sq.x, sq.y) + 22); return len(a - sq.thx, b - sq.thy) > len(sq.thx - sq.x, sq.thy - sq.y) + 11; };
export function begin(Q, sq, o, men) {
  const w = Q.w, t = w.tick, W = sq.way || { p: [sq.x, sq.y, o.x, o.y], d: [0, len(o.x - sq.x, o.y - sq.y)] }, hot = t - sq.contact < HOT, k = o.t === 'move' && away(sq, W) ? 'retreat' : o.t; sq.tm = { k, p: W.p.slice(), d: W.d.slice(), half: 0, T: hot && k !== 'retreat' ? t + 60 : t, n: men.length, t0: t, in: [0, 0], ids: [], sm: -999, w: 0, all: 0 }; w.nav.cancel(sq); sq.mv = null; sq.way = null; sq.formed = 0; const L = foot(men); halve(sq, L); join(Q, sq, L, hot);
}
// Whoever takes part from now on stops where he is, behind something. Men who come out of a house later join them then
function join(Q, sq, L, hot) { const w = Q.w, I = sq.tm.ids, N = L.filter(s => !I.includes(s.id)); if (!N.length) return; for (const s of N) { I.push(s.id); s.legs.length = 0; w.nav.cancel(s); s.fi = -1; s.load = s.eye = 0; if (!hot) s.goal = Q.here(s, s.dir); } if (hot) scatter(Q, sq, N, sq.thx, sq.thy, sq.tm.k === 'retreat' ? 4 : 8); }
// The end of it: all together on to where they were sent, in their form again
export function over(Q, sq, o, men) { const w = Q.w; sq.tm = null; sq.tmT = w.tick + 30; for (const s of men) if (s.mode === 0) { s.cf = 0; s.hose = null; } if (o) Q.march(sq, o.x, o.y, o.dir, men); }

// How many men find something to hide behind around x, y, seen from direction a
function hides(w, x, y, a, R = 8) { const g = w.grid, k = Math.round(a / (Math.PI / 4)) & 7, e = w.earth, C = []; for (let j = -R; j <= R; j += .6) for (let i = -R; i <= R; i += .6) { const q = g.idx(x + i, y + j); if (q < 0 || !(g.cov[q] >> k & 1 || e.sdf[q] < 121 && e.sdf[q] > 84 && e.dep[q] >= 42) || !w.squads_.free(x + i, y + j)) continue; if (!C.some(c => Math.abs(c[0] - i) < 1.7 && Math.abs(c[1] - j) < 1.7)) C.push([i, j]); if (C.length > 8) return 9; } return C.length; }
function foeAt(w, sq, at) { const I = w[NEAR]; for (let q = I.around(sq.thx, sq.thy, 40) - 1; q >= 0; q--) { const e = w.sol[I.out[q]]; if (e[SLOT] & 1 && e.team !== sq.team && !e.state && at(e)) return true; } return false; }
// Every 8 ticks. 'go' = they are at it, 'there' = both halves have reached the end of the way, 'quiet' = nobody shoots any more. last(men) = asked before each run: true = something else happens now (storming the place, squad.js advance())
export function leap(Q, sq, o, men, last = null) {
  const w = Q.w, t = w.tick, T = sq.tm, L = foot(men), age = t - sq.contact, O = w.foes[sq.team], at = e => len(e.x - sq.thx, e.y - sq.thy) < 40, known = foeAt(w, sq, at) || O.veh.some(e => !e.dead && at(e)), real = age < HOT && (known || t - sq.under < 60), /* dead men and prisoners are nobody to fire at any more */ end = T.d[T.d.length - 1]; if (!sq.bound && (T.k === 'attack' ? age > 260 : !real || t - sq.under > 130 && age > 50) || !L.length) return 'quiet'; join(Q, sq, L, real);
  const idle = s => !s.legs.length && !w.nav.pending(s), still = L.filter(idle), hits = s => s.gun.W.kind === 'gun' && len(sq.thx - s.x, sq.thy - s.y) < s.gun.W.range * 1.05, U = real ? L.filter(hits) : L, all = L.length < LEAST || U.length * 2 < L.length ? 1 : 0;
  if (real && known) { for (const s of still) if (!hits(s) && (s.cover || s.post)) { s.up = false; s.pk = Math.max(s.pk, .6); } w.drills?.pin(sq, still.filter(hits), sq.thx, sq.thy, 26); }
  const A = T.all ? L : L.filter(s => s.team2 === T.half); if (A.some(s => !idle(s)) && t < T.T || t < T.w) return 'go'; if (last?.(L)) return 'go'; if (T.in[0] && T.in[1]) return 'there';
  const back = T.k === 'retreat'; if (real && !all && t < T.T + (back ? T.all || T.t0 === T.T ? 0 : 30 : 90) && !fires(w, still.filter(s => T.all || s.team2 === T.half || !A.length))) return 'go'; // nobody gets up before the others keep the enemy's heads down
  const F = real && w.drills ? w.drills.foes(sq, sq.thx, sq.thy, 26, 300) : [], held = F.length ? F.reduce((a, e) => a + e.supp, 0) / F.length : .3, hurt = L.some(s => t - s.hitT < 200) || men.length < T.n && t - T.w > 200; let hid = 0;
  if (real && held < .4 && (all || hurt || sq.supp > .5) && t > T.sm + 260) hid = veil(w, sq, L.filter(s => s.supp < .85 && idle(s)), T, far(T, ...mid(L)), end); if (hid) { T.sm = t; T.w = t + 70; T.n = men.length; return 'go'; } // smoke first, and time for it to spread
  if (real && !back && sq.supp > (all ? .35 : .62) && t < T.T + 200 && t - T.sm > 90) return 'go';
  halve(sq, L); T.all = all || back && w.drills && w.drills.foes(sq, sq.thx, sq.thy, 50, 300).length > L.length * 1.7 || !back && t - T.sm < 300 && held < .4 ? 1 : 0; /* far too many of them: only smoke and legs help */ let B = L; if (!T.all) { T.half ^= 1; B = L.filter(s => s.team2 === T.half); if (!B.length) { T.half ^= 1; B = L.filter(s => s.team2 === T.half); } }
  const r0 = far(T, ...mid(B)), n = B.length; let r = Math.min(end, r0 + (back ? 26 : sq.supp < .2 && !hurt ? 24 : 16)); if (real && end - r0 > 12) { let b = -1e9; for (const d of back ? [18, 22, 26, 30, 34] : [10, 14, 18, 22, 26]) { const q = Math.min(end, r0 + d), [x, y] = point(T, q), v = Math.min(n, hides(w, x, y, atan2(sq.thy - y, sq.thx - x))) * 24 / n - Math.abs(d - (back ? 28 : held > .4 ? 20 : 15)); if (v > b) { b = v; r = q; } } } // rather to where there is cover than so and so far
  const fin = end - r < 7; let [x, y] = fin ? [o.x, o.y] : point(T, r); if (!fin) { const c = w.nav.nearest(x, y, INF, 0, 8); if (c >= 0) [x, y] = w.nav.pt(c, INF); }
  const S = Q.slots(x, y, real ? atan2(sq.thy - y, sq.thx - x) : o.dir ?? sq.dir, B, { R: fin ? 13 : 11, see: real && !fin && !all ? [sq.thx, sq.thy] : null }); B.forEach((s, i) => { s.cf = s.eyeK = s.eyeT = 0; s.hose = null; Q.send(s, S[i], real ? 1 : 0); }); if (T.all) T.in[0] = T.in[1] = fin ? 1 : 0; else T.in[T.half] = fin ? 1 : 0; T.T = t + LATE; const c = B.find(s => s.role === 'leader') || B[0]; w.ev.push({ t: 'team', k: 'go', sq: sq.id, id: c.id, x: c.x, y: c.y, n }); return 'go';
}
// Do they hold somebody down? A third of those who lie still must have fired within the last two seconds
export const fires = (w, L) => { let n = 0, m = 0; for (const s of L) { if (s.state || s.legs.length) continue; m++; if (w.tick - s.lastShot < 44) n++; } return !m || n * 3 >= m; };
// Smoke between the next piece of the way and the enemy: one to three clouds side by side, thrown by whoever stands right for it. Returns how many
function veil(w, sq, L, T, r0, end) {
  const [ax, ay] = point(T, r0), [bx, by] = point(T, Math.min(end, r0 + 20)), mx = (ax + bx) / 2, my = (ay + by) / 2, d = len(sq.thx - mx, sq.thy - my) || 1, ux = (sq.thx - mx) / d, uy = (sq.thy - my) / d, hv = Math.abs((bx - ax) * -uy + (by - ay) * ux) / 2, hu = Math.abs((bx - ax) * ux + (by - ay) * uy) / 2, out = Math.min(hu + 8, d * .6), k = clamp(Math.round((2 * hv + 8) / 8), 1, 3), P = L.filter(s => s.smokes > 0 && !s.act); let n = 0;
  for (let i = 0; i < k; i++) { const v = (i - (k - 1) / 2) * 8, x = mx + ux * out - uy * v, y = my + uy * out + ux * v; if (w.combat.smoke.some(c => c.T - c.t > 9 && len(c.x - x, c.y - y) < 5)) continue; let b = null, bd = 29; for (const s of P) { const q = len(s.x - x, s.y - y); if (q < bd && q > 3 && !s.act) { bd = q; b = s; } } if (b && w.inf.throw_(b, 'smoke', x, y)) n++; } return n;
}
