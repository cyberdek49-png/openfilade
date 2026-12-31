// Driving: from a route of the pathfinder to a smooth line on the right side of the road, following it, turning, stopping, crushing, men in the way.
// Methods are mixed into class Vehicles (this.w = world). Who gives way to whom is decided in traffic.js, bridges in decks.js.
//   v.goal {x, y, dir, hard, rev}  where it drives to      v.path flat list [x, y, ...] of the way (v.pi = next entry), v.way the same with everything the follower needs (tn = side to which it turns the long way round)
import { NEAR } from '../near.js';
import { clamp, sin, cos, atan2, sqrt, len, wrap, PI } from '../gmath.js';
import { SURF, surfId } from '../surf.js';
import { STATICS } from '../statics.js';
import { TRK } from '../nav.js';
import { F_WATER, F_DEEP, F_DECK, F_BLD, F_VEH } from '../grid.js';
import { SWIMS } from './unit.js';
export const DT = .05, NEED = [0, 5, 4]; // NEED: same clearance (half tiles) as in nav.js
const O = [0, 0, 0, 0], BRAKE = 3.4, STEP = 3.6, NONE = [0, 0], RES = [0, 0];
const on = (m, x, y) => { const N2 = m.N2, i = Math.floor(x / 1.2), j = Math.floor(y / 1.2); return i >= 0 && j >= 0 && i < N2 && j < N2 && m.roadD[j * N2 + i] < 128; };

// Point on a way at a distance s along it: writes x, y and the direction there. Beyond the end it goes straight on.
export function at(P, s, o) { const L = P.L, p = P.p, n = P.n; let i = P.i; while (i > 0 && L[i] > s) i--; while (i < n - 2 && L[i + 1] < s) i++; const l = L[i + 1] - L[i] || 1, dx = (p[i * 2 + 2] - p[i * 2]) / l, dy = (p[i * 2 + 3] - p[i * 2 + 1]) / l, u = s - L[i]; o[0] = p[i * 2] + dx * u; o[1] = p[i * 2 + 1] + dy * u; o[2] = dx; o[3] = dy; return o; }
// How deep two hulls overlap in metres (<= 0: apart). Boxes = [half length, half width], m = extra room around the first.
export function lap(ax, ay, ad, ab, bx, by, bd, bb, m = 0) {
  const ca = cos(ad), sa = sin(ad), cb = cos(bd), sb = sin(bd), dx = bx - ax, dy = by - ay, C = Math.abs(ca * cb + sa * sb), S = Math.abs(ca * sb - sa * cb), hx = ab[0] + m, hy = ab[1] + m; let p = hx + bb[0] * C + bb[1] * S - Math.abs(dx * ca + dy * sa); if (p <= 0) return p; let q = hy + bb[0] * S + bb[1] * C - Math.abs(-dx * sa + dy * ca); if (q < p) p = q; if (p <= 0) return p; q = bb[0] + hx * C + hy * S - Math.abs(dx * cb + dy * sb); if (q < p) p = q; if (p <= 0) return p; q = bb[1] + hx * S + hy * C - Math.abs(-dx * sb + dy * cb); return q < p ? q : p;
}

export const DRIVE = {
  driver(v) { return !v.def.men || v.crew.length > 0 && v.crew[0].seat === 0; },
  mobile(v) { return !v.imm && !v.towed && v.deploy <= 0 && !v.work?.still && this.driver(v) && !v.dead; },
  // --- getting a route ---------------------------------------------------------------------------------------------
  // Send a vehicle to a place. g: {dir: final facing, hard: 1 = the player asked for that facing (wheels manoeuvre for it), rev: drive backwards}
  go(v, x, y, g = {}) {
    const S = this.w.map.size; this.halt(v); v.goal = { x: clamp(x, 4, S - 4), y: clamp(y, 4, S - 4), dir: g.dir, hard: g.hard || 0, rev: g.rev || 0, pit: g.pit || 0, via: null }; v.arrived = 0; v.noway = 0; v.want = 0; v.tries = 0; v.crowdT = 0; v.swimQ = null; this.route(v);
  },
  // (Re)plans the way to v.goal from where the vehicle stands
  route(v, avoid = null) {
    const w = this.w, g = v.goal; if (!g) return; const D = len(g.x - v.x, g.y - v.y), rel = Math.abs(wrap(atan2(g.y - v.y, g.x - v.x) - v.dir)); this.dropWay(v); w.nav.cancel(v); v.req = 0; v.replanT = w.tick; v.jamT = 0;
    if (D < .5) { this.arrive(v); return; } g.via = null; const V = g.pit ? this.pitAt(v, g.x, g.y)?.way : null; if (V && V.length > 1) { const p = V[0]; if (len(p[0] - v.x, p[1] - v.y) < 24 && w.nav.clearLine(v.x, v.y, p[0], p[1], v.nk)) { this.setWay(v, V.flat(), 0); return; } g.via = V.slice(1).flat(); v.req = 1; w.nav.request(v, v.nk, [[v.x, v.y]], p[0], p[1], { danger: this.parked([v], avoid), urgent: D < 40 }); return; } /* into a pit: from behind, orders.js */
    const free = !avoid && D < 45 && w.nav.clearLine(v.x, v.y, g.x, g.y, v.nk);
    if (free && !v.tow && (g.rev === 1 || D < (v.nk === TRK ? 13 : 17) && rel > 2.1)) { this.setWay(v, [g.x, g.y], 1); return; } // close behind: just back up
    if (free && D < 22) { this.setWay(v, [g.x, g.y], v.tow ? 0 : g.rev); return; } v.req = 1; w.nav.request(v, v.nk, [[v.x, v.y]], g.x, g.y, { danger: this.parked([v], avoid), urgent: D < 40 });
  },
  // Several vehicles of one kind with neighbouring starts and goals share one search. L: vehicles whose v.goal is set
  routeGroup(L, x, y) { const w = this.w, G = { isVeh: true, group: 1, ids: L.map(v => v.id), id: w.nextId++ }; for (const v of L) { this.dropWay(v); w.nav.cancel(v); v.req = G.id; v.replanT = w.tick; v.jamT = 0; } w.nav.request(G, L[0].nk, L.map(v => [v.x, v.y]), x, y, { danger: this.parked(L) }); },
  // The pathfinder has finished. owner = vehicle or group; path = flat corner list or null, all = one per start
  pathDone(o, path, all) {
    const w = this.w; if (!o.group) { if (!o.req || !o.goal || o.dead) { o.req = 0; return; } o.req = 0; if (path) { if (o.goal.via) { path = [...path, ...o.goal.via]; o.goal.via = null; } let L = 0, x = o.x, y = o.y; for (let i = 0; i < path.length; i += 2) { L += len(path[i] - x, path[i + 1] - y); x = path[i]; y = path[i + 1]; } if (SWIMS.has(o.kind) && !o.swimQ && L > 110 + 1.6 * len(o.goal.x - o.x, o.goal.y - o.y) && this.trySwim(o)) return; this.setWay(o, path, o.tow ? 0 : o.goal.rev); } else this.noRoute(o); return; }
    o.ids.forEach((id, i) => { const v = w.byId.get(id); if (!v || v.dead || v.req !== o.id || !v.goal) return; v.req = 0; const p = all ? all[i] : null, g = v.goal; if (!p || !p.length) { this.route(v); return; } // cut off from the others: search alone
      const n = p.length / 2; let k = -1; if (len(v.x - g.x, v.y - g.y) < 40 && w.nav.clearLine(v.x, v.y, g.x, g.y, v.nk)) k = -2; else for (let j = 0; j < n; j++) if (len(p[j * 2] - g.x, p[j * 2 + 1] - g.y) < 34 && w.nav.clearLine(p[j * 2], p[j * 2 + 1], g.x, g.y, v.nk)) { k = j; break; } if (k === -1) { this.route(v); return; } const q = k < 0 ? [] : p.slice(0, k * 2 + 2); q.push(g.x, g.y); this.setWay(v, q, g.rev); });
  },
  noRoute(v) { const w = this.w; if (this.trySwim(v)) return; v.swimQ = null; this.dropWay(v); v.goal = null; v.req = 0; v.noway = w.tick; v.arrived = 0; if (!v.auto) w.note(v.pl, 'noroute', v); },
  // Extra cost of places where two vehicles do not fit past each other, so that the traffic of both directions keeps to the road if the way through a gap is not much shorter, and of the yards of bases and the ring round them where lorries unload and turn: who only wants to get past keeps clear of them. Looked at again every 20 s.
  tight(k) {
    const w = this.w, T = this.gaps[k]; if (w.tick - this.gapsT[k] < 400) return T; this.gapsT[k] = w.tick; const C = w.map.C, N = w.map.N, c = w.nav.clr[k], g = w.grid.t, n = NEED[k]; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const q = (j * 4 + 1) * N + i * 4 + 1, m = Math.max(c[q], c[q + 1], c[q + N], c[q + N + 1]); T[j * C + i] = m < n || m > n + 5 || g[q] & F_DECK ? 0 : m < n + 3 ? 26 : 13; } for (const s of w.str) if (s.def.base && !s.gone) { const r = s.hx + s.hy + 14, i1 = Math.min(C - 1, ((s.x + r) / 2.4) | 0), j1 = Math.min(C - 1, ((s.y + r) / 2.4) | 0); for (let j = Math.max(0, ((s.y - r) / 2.4) | 0); j <= j1; j++) for (let i = Math.max(0, ((s.x - r) / 2.4) | 0); i <= i1; i++) { const d = s.dist((i + .5) * 2.4, (j + .5) * 2.4), q = j * C + i; if (d < 14) T[q] = Math.max(T[q], d < .5 ? 45 : 16); } } this.park[k].set(T); this.parkQ[k].length = 0; return T;
  },
  // Cells where other vehicles or wrecks stand for good (and everything in `avoid`): the search goes round them if it can. One shared array per class, refreshed for every request.
  parked(L, avoid = null) {
    const w = this.w, k = L[0].nk, T = this.tight(k), own = L[0].run && w.eco?.wary ? w.eco.wary(L[0].team, T) : null /* supply lorries also keep away from danger, economy.js */, A = own || this.park[k], U = own ? [] : this.parkQ[k], C = w.map.C; for (const q of U) A[q] = T[q]; U.length = 0; for (const o of w.veh) { if (L.includes(o) || o.towed || !this.solid(o)) continue; const hot = avoid && avoid.includes(o.id); if (!hot && (o.way || o.req || o.goal)) continue; const wide = hot && o.dead ? 4.5 : 2 /* a wreck that nobody gets past closes the whole street, so that a long way round is worth it */, r = o.rad + wide - .7, i0 = clamp(((o.x - r) / 2.4) | 0, 0, C - 1), i1 = clamp(((o.x + r) / 2.4) | 0, 0, C - 1), j0 = clamp(((o.y - r) / 2.4) | 0, 0, C - 1), j1 = clamp(((o.y + r) / 2.4) | 0, 0, C - 1), c = cos(o.dir), s = sin(o.dir); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i + .5) * 2.4 - o.x, dy = (j + .5) * 2.4 - o.y; if (Math.abs(dx * c + dy * s) < o.box[0] + wide && Math.abs(-dx * s + dy * c) < o.box[1] + wide) { const q = j * C + i; A[q] = hot ? 250 : 90; U.push(q); } } } return A;
  },
  dropWay(v) { v.man = null; if (v.way) { v.way = null; v.path = null; this.leaveDecks(v); } v.kt = null; v.offW = v.off = 0; v.blk = 0; v.blkT = 0; v.lim = 99; },
  // Forget where it was going (it rolls to a stop)
  halt(v) { this.w.nav.cancel(v); this.dropWay(v); v.goal = null; v.swimQ = null; v.req = 0; v.face = null; v.sideT = null; v.stopT = this.w.tick; },

  // Wheels cannot turn on the spot: the last metres become an arc that ends in the wanted direction, if there is room for it (otherwise it shuffles round at the goal)
  curveIn(v, raw) {
    const w = this.w, g = v.goal, k = v.nk; if (!g || k === TRK || !g.hard || g.dir === undefined || g.dir === null) return raw; const n = raw.length / 2, X = i => i < 0 ? v.x : raw[i * 2], Y = i => i < 0 ? v.y : raw[i * 2 + 1], c = cos(g.dir), s = sin(g.dir), r = v.R * 1.12, free = (ax, ay, bx, by) => w.nav.clearLine(ax, ay, bx, by, k); if (Math.abs(wrap(atan2(g.y - Y(n - 2), g.x - X(n - 2)) - g.dir)) < .35 && len(g.x - X(n - 2), g.y - Y(n - 2)) > r) return raw; let best = null, bl = 1e9;
    for (const st of [r, r * .45]) for (let j = n - 2; j >= Math.max(-1, n - 5); j--) for (const e of [1, -1]) { // e = 1: turning right at the end. Centre of the circle, tangent from the corner j, arc, and st metres straight to the goal
      const ex = g.x - c * st, ey = g.y - s * st, cx = ex - s * r * e, cy = ey + c * r * e, dx = X(j) - cx, dy = Y(j) - cy, d = len(dx, dy); if (d < r * 1.02) continue; const b = atan2(dy, dx) + e * atan2(sqrt(d * d - r * r), r), a1 = atan2(ey - cy, ex - cx); let turn = e * (a1 - b); turn -= Math.floor(turn / (2 * PI)) * 2 * PI; if (turn > 4.4) continue; const L = sqrt(d * d - r * r) + turn * r + st + (n - 2 - j) * 6 + (st < r ? 8 : 0); if (L >= bl) continue; const m = Math.max(1, Math.ceil(turn / .42)), A = []; let ok = true, px = X(j), py = Y(j); for (let i = 0; i <= m && ok; i++) { const q = b + e * turn * i / m, x = cx + cos(q) * r, y = cy + sin(q) * r; if (!free(px, py, x, y)) ok = false; A.push(x, y); px = x; py = y; } if (ok && free(px, py, g.x, g.y)) { A.push(g.x, g.y); bl = L; best = raw.slice(0, j * 2 + 2).concat(A); } }
    return best || raw;
  },
  // Turns the corner list into a line in steps of about 3.6 m, kept to the right half of roads and bridges, with everything needed to follow it.
  setWay(v, raw, rev = 0) {
    if (!rev && !v.sideT) raw = this.curveIn(v, raw);
    const w = this.w, nav = w.nav, k = v.nk, hw = v.box[1], X = [v.x], Y = [v.y], clr = nav.clr[k], okAt = (x, y) => { const q = w.grid.idx(x, y); return q >= 0 && clr[q] >= NEED[k]; }, line = (a, b) => nav.clearLine(X[a], Y[a], X[b], Y[b], k); let x = v.x, y = v.y;
    for (let i = 0; i < raw.length; i += 2) { const dx = raw[i] - x, dy = raw[i + 1] - y, d = len(dx, dy); if (d < .4 && i < raw.length - 2) continue; const m = Math.max(1, Math.ceil(d / STEP)); for (let j = 1; j <= m; j++) { X.push(x + dx * j / m); Y.push(y + dy * j / m); } x = raw[i]; y = raw[i + 1]; } if (X.length < 2) { X.push(v.x + .01); Y.push(v.y); }
    const n = X.length, F = new Array(n).fill(0); // F = 1: exactly here (lane of a bridge)
    if (rev !== 1 && n > 3) {
      const S = new Array(n).fill(0), T = [0], G = v.goal?.pit ? v.goal : null; let L = 0; for (let i = 1; i < n; i++) { L += len(X[i] - X[i - 1], Y[i] - Y[i - 1]); T.push(L); } // S = shift to the right. G = it drives into a pit: the way round that is driven exactly, or it turns on the edge of it
      for (let i = 1; i < n - 1; i++) { let tx = X[i + 1] - X[i - 1], ty = Y[i + 1] - Y[i - 1]; const l = len(tx, ty) || 1; tx /= l; ty /= l; const f = clamp(T[i] / 7, 0, 1) * clamp((L - T[i] - (v.goal?.hard && k !== TRK ? v.R * 2 : 0)) / 9, 0, 1) * (G ? clamp((len(X[i] - G.x, Y[i] - G.y) - 14) / 8, 0, 1) : 1), r = this.lane(X[i], Y[i], tx, ty, hw); S[i] = (r === NONE && L > 24 ? hw + .3 : r[0]) * (r[1] ? clamp(T[i] / 4, 0, 1) : f); F[i] = r[1]; } // off the road too everybody keeps to the right of the line, so that those who come the other way on the same line get past
      const Q = S.slice(); for (let i = 1; i < n - 1; i++) if (!F[i]) { let a = 0, b = 0; for (let j = -2; j <= 2; j++) if (i + j >= 0 && i + j < n) { const g = 3 - Math.abs(j); a += Q[i + j] * g; b += g; } S[i] = a / b; }
      const X0 = X.slice(), Y0 = Y.slice(), put = i => { const tx = X0[i + 1] - X0[i - 1], ty = Y0[i + 1] - Y0[i - 1], l = len(tx, ty) || 1; X[i] = X0[i] - ty / l * S[i]; Y[i] = Y0[i] + tx / l * S[i]; }; for (let i = 1; i < n - 1; i++) { put(i); if (F[i]) continue; for (let c = 0; c < 4 && S[i] !== 0 && !okAt(X[i], Y[i]); c++) { S[i] = c < 3 ? S[i] * .5 : 0; put(i); } }
      const need = Math.max(NEED[k] + 2, Math.ceil((hw + .1) / .3) + 1), low = (x, y, tx, ty) => { let m = 99; for (const u of [-1.2, 0, 1.2]) { const q = w.grid.idx(x + tx * u, y + ty * u); m = Math.min(m, q < 0 ? 0 : clr[q]); } return m; };
      for (let i = 1; i < n - 1; i++) { if (F[i]) continue; let tx = X0[i + 1] - X0[i - 1], ty = Y0[i + 1] - Y0[i - 1]; const l = len(tx, ty) || 1; tx /= l; ty /= l; let m = low(X[i], Y[i], tx, ty), b = 0; if (m < need) for (const o of [.6, -.6, 1.2, -1.2, 1.8, -1.8]) { const a = low(X[i] - ty * o, Y[i] + tx * o, tx, ty); if (a > m) { m = a; b = o; if (a >= need) break; } } if (b) { S[i] += b; put(i); } } // the search cuts gate posts and corners as close as it can: so much more that the whole width of the hull clears them, if there is room
      for (let c = 0; c < 4; c++) { let bad = 0; for (let i = 1; i < n; i++) { if (F[i] || F[i - 1] || line(i - 1, i)) continue; bad = 1; for (const j of [i - 1, i]) if (j > 0 && j < n - 1) { S[j] = c < 2 ? S[j] * .5 : 0; put(j); } } if (!bad) break; }
      for (let c = 0; c < 3; c++) for (let i = 1; i < n - 1; i++) if (!F[i] && !F[i - 1] && !F[i + 1]) { const ax = X[i], ay = Y[i]; X[i] = (X[i - 1] + ax * 2 + X[i + 1]) / 4; Y[i] = (Y[i - 1] + ay * 2 + Y[i + 1]) / 4; if (!okAt(X[i], Y[i]) || clr[w.grid.idx(X[i], Y[i])] < Math.min(need, clr[Math.max(0, w.grid.idx(ax, ay))]) || !line(i - 1, i) || !line(i, i + 1)) { X[i] = ax; Y[i] = ay; } } // round the corners
    }
    const p = [X[0], Y[0]], D = [0], f = [F[0]]; let s = 0; for (let i = 1; i < n; i++) { const d = len(X[i] - p[p.length - 2], Y[i] - p[p.length - 1]); if (d < .05 && i < n - 1) continue; s += Math.max(d, .01); p.push(X[i], Y[i]); D.push(s); f.push(F[i]); }
    const tight = f.map((u, i) => i < f.length - 1 && !u && !f[i + 1] && !nav.clearLine(p[i * 2], p[i * 2 + 1], p[i * 2 + 2], p[i * 2 + 3], k) ? 1 : 0); // pieces that are narrow from the start: watch() looks for changes only
    this.dropWay(v); v.way = { p, L: D, f, k: tight, n: D.length, i: 0, s: 0, e: 0, len: s, rev: rev === 1 ? 1 : 0, revTo: 0, x: [], cut: 0, side: 0, swim: 0, tn: 0 }; if (rev !== 1) this.backFirst(v, rev); v.path = p; v.pi = 0; v.stopT = 0; v.mx = v.x; v.my = v.y; this.crossings(v); return v.way;
  },
  // Starts backward although it wants to go on forward: always when backing out of a fight (rev = 2, some 40 m), and in lanes too narrow to turn in, until there is room
  backFirst(v, rev) {
    const w = this.w, P = v.way, C = w.nav.clr[v.nk], q0 = w.grid.idx(v.x, v.y); if (v.tow) return; at(P, Math.min(P.len, 5), O); if (Math.abs(wrap(atan2(O[1] - v.y, O[0] - v.x) - v.dir)) < 1.75) return; if (rev === 2) { P.rev = 1; P.revTo = P.len > 56 ? 42 : 0; return; } const need = Math.min(14, Math.ceil(v.rad / .3) + 1) - 1; if (q0 < 0 || C[q0] >= need) return;
    for (let i = 1; i < P.n && P.L[i] < 75; i++) { const q = w.grid.idx(P.p[i * 2], P.p[i * 2 + 1]); if (q >= 0 && C[q] >= need) { P.rev = 1; P.revTo = P.L[i] + .6; return; } } if (P.len < 60) P.rev = 1;
  },
  // How far to the right of a point of the route the vehicle should drive: [shift, exact]. Two lanes where the road is wide enough, the middle of narrow tracks.
  lane(x, y, tx, ty, hw) {
    const d = this.deckLane(x, y, tx, ty, hw); if (d) return d; const m = this.w.map; let a = 99, b = -99; for (let k = 0; k <= 5 && a > 98; k++) for (const o of k ? [k * .6, -k * .6] : [0]) if (on(m, x - ty * o, y + tx * o)) { a = b = o; break; } if (a > 98) return NONE; while (b < 9 && on(m, x - ty * (b + .6), y + tx * (b + .6))) b += .6; while (a > -9 && on(m, x - ty * (a - .6), y + tx * (a - .6))) a -= .6; const W = b - a + .6; if (W > 12.5) return NONE; // crossing or square: keep the line of the search
    RES[0] = (a + b) / 2 + (W >= 5 ? clamp(W / 2 - hw + .35, 0, 2.05) : 0); RES[1] = 0; return RES;
  },

  // --- following it ------------------------------------------------------------------------------------------------
  // Top speed here and now, m/s
  pace(v) {
    const w = this.w, m = w.map, q = w.grid.idx(v.x, v.y); if (v.swim) return 2.3; if (q < 0) return 2; const f = w.grid.t[q], s = SURF[surfId(m, (((q / m.N) | 0) >> 1) * m.N2 + ((q % m.N) >> 1))]; let k = f & F_DECK ? .9 : v.nk === TRK ? s.trk : s.whl; if (f & F_WATER) k *= .5; if (w.earth.sdf[q] < 128 && !(f & F_DECK)) k *= .55; k *= clamp(1 - sin(v.pitch) * (v.spd < 0 ? -1.7 : 1.7), .45, 1.08); if (v.hp < v.def.hp * .35) k *= .78; if (v.tow) k *= .72; if (v.def.towed) return 1.15 * k; return Math.max(1.5, v.def.v * k);
  },
  // Moves one vehicle for one tick
  steer(v) {
    if (v.rc) { if (v.order || v.goal) v.rc = null; else { this.w.drones.wheels(v); return; } } /* land drone in a player's hands, remote.js; any order ends that */ if (v.man) { this.drill(v); return; } const w = this.w, t = w.tick, trk = v.nk === TRK, can = this.mobile(v); let sp = 0, err = 0, k = 0, pivot = 0; const P = v.way;
    if (P && can) {
      this.progress(v); if (P.revTo && P.s > P.revTo) { P.rev = 0; P.revTo = 0; v.kt = null; } const as = Math.abs(v.spd), rem = P.len - P.s; if (rem < .3) this.arrive(v); else {
        if (rem < 9 && !v.blk && v.offW) v.offW = 0; const r = (.02 + as * .3) * DT; v.off += clamp(v.offW - v.off, -r, r); const Ld = trk ? clamp(2.2 + as * .7, 2.4, 6.5) : clamp(v.R * .5 + as * .55, 2.8, 10); at(P, P.s + Ld, O); let gx = O[0] - O[3] * v.off, gy = O[1] + O[2] * v.off; if ((t + v.id) % 3 === 0 && (v.off || v.offW)) for (const d of [1.5, 4, 7]) { at(P, P.s + d + as * .3, O); const q = w.grid.idx(O[0] - O[3] * v.off, O[1] + O[2] * v.off); if (q < 0 || w.nav.clr[v.nk][q] < NEED[v.nk] && !(w.grid.t[q] & F_DECK)) { v.offW *= .5; v.off *= .86; if (Math.abs(v.off) < .15) v.off = v.offW = 0; break; } } /* the way bends toward a wall: back in line */ if ((t + v.id) % 3 === 0) P.cut = P.swim || w.nav.clearLine(v.x, v.y, gx, gy, v.nk) ? 0 : 1; if (P.cut) { at(P, P.s + Ld * .45, O); gx = O[0] - O[3] * v.off; gy = O[1] + O[2] * v.off; }
        const gd = len(gx - v.x, gy - v.y); let a = atan2(gy - v.y, gx - v.x); if (P.rev) a = wrap(a + PI); err = gd > .25 ? wrap(a - v.dir) : 0; sp = this.pace(v); if (P.rev) sp = Math.max(1.1, sp * (trk && v.goal?.line ? .85 : .45)); /* tracks along a way the player has drawn: nearly as fast as forward */ const ae = Math.abs(err);
        at(P, P.s + .4, O); const ux = O[2], uy = O[3]; at(P, P.s + 2.5 + as * 1.25, O); const th = Math.abs(atan2(ux * O[3] - uy * O[2], ux * O[2] + uy * O[3])); sp *= clamp(1.22 - th * .8, trk ? .3 : .26, 1); const lim = Math.min(sqrt(3.4 * Math.max(0, rem - .1)) + .12, v.lim, v.manLim, this.gate(v)); sp = Math.min(sp, lim);
        if (v.kt) { const R = this.shuffle(v, err); sp = v.kt ? clamp(R[0], -lim, lim) : 0; k = R[1]; }
        else if (trk) { if (ae > .9) { sp = 0; pivot = 1; } else sp *= clamp(1.28 - ae * 1.2, .12, 1); if (P.rev) sp = -sp; }
        else if (v.bump > 5 && ae > .2 && !P.rev && !P.swim) { v.kt = { s: err > 0 ? 1 : -1, f: -1, d: 0, n: 0, w: 0, fr: 0, still: 0, face: 0, min: ae * .35 }; v.bump = 0; sp = 0; } // too wide for this bend: back with opposite lock at once
        else if (P.tn || ae > 1.15 && as < 3) { const e = err > 0 ? 1 : -1; if (P.tn === e) P.tn = 0; const s = P.tn || e, need = Math.min(v.R * (P.tn ? 2 * PI - ae : ae), P.tn ? 26 : 14); if (P.rev || this.arc(v, s, 1, need) < need - .5) { if (!P.rev && !P.tn && ae > 1.9 && !v.tow && this.arc(v, -s, 1, v.R * (2 * PI - ae)) > v.R * (2 * PI - ae) - 1.5) { P.tn = -s; k = -s; sp = Math.min(sp, 3); } else { P.tn = 0; /* the short way round is blocked: the other way in one sweep if it is free, otherwise in several moves */ v.kt = { s, f: this.arc(v, s, 1, 2) > 1.5 && !P.rev ? 1 : -1, d: 0, n: 0, w: 0, fr: 0, still: 0, face: 0 }; sp = 0; } } else { k = s; sp = Math.min(sp, 3); } }
        else { k = clamp(2 * sin(clamp(err, -1.5, 1.5)) * v.R / Math.max(2.5, gd), -1, 1); if (P.rev) k = -k; sp = Math.max(sp * clamp(1.35 - ae * .95, .3, 1), Math.min(1.2, lim)); if (P.rev) sp = -sp; } // wheels only turn while they roll
        if (v.out || v.pauseT > t || v.wait > t && this.coming(v)) sp = 0;
      }
    } else if (v.face !== null && can && !v.out && !v.req) { // turn to the wanted direction on the spot
      err = wrap(v.face - v.dir); const ae = Math.abs(err); if (ae < (trk ? .025 : .1) || v.rot > 60) { /* there, or wedged in between others for three seconds */ v.rot = 0; v.face = null; v.kt = null; } else if (trk) pivot = 1; else { if (!v.kt) v.kt = { s: err > 0 ? 1 : -1, f: this.arc(v, err > 0 ? 1 : -1, 1, 2) > 1.4 ? 1 : -1, d: 0, n: 0, w: 0, fr: 0, still: 0, face: 1 }; const R = this.shuffle(v, err); sp = Math.min(R[0], v.manLim); k = R[1]; if (!v.kt) v.face = null; }
    } else if (v.kt) v.kt = null;
    this.roll(v, sp, err, k, pivot && can);
  },
  // Speed, heading and place after this tick; walls and other hulls stop it
  roll(v, sp, err, k, pivot) {
    const w = this.w, trk = v.nk === TRK, D = v.def, lim = Math.abs(sp) > Math.abs(v.spd) && sp * v.spd >= 0 ? D.acc : BRAKE; v.spd += clamp(sp - v.spd, -lim * DT, lim * DT); if (Math.abs(v.spd) < .02 && sp === 0) v.spd = 0; let dd = 0; const as = Math.abs(v.spd);
    if (trk) { const r = D.tr * (as < .6 ? 1 : .85) * DT; if (v.way && this.mobile(v) && !v.out && !(v.wait > w.tick && this.coming(v)) || pivot) dd = clamp(err * .22, -r, r); v.steer += clamp(clamp(dd / r, -1, 1) - v.steer, -.15, .15); }
    else { v.steer += clamp(k - v.steer, -3.2 * DT, 3.2 * DT); dd = clamp(v.spd * DT * v.steer / v.R, -D.tr * 1.25 * DT, D.tr * 1.25 * DT); if (v.kt?.still) dd = v.kt.s * D.tr * .3 * DT; }
    if (!v.spd && !dd) { v.vx = v.vy = 0; v.rot = 0; return; }
    let nd = dd ? wrap(v.dir + dd) : v.dir; const m = v.spd * DT, S = w.map.size; let nx = v.x + cos(nd) * m, ny = v.y + sin(nd) * m; if ((nx < 2 || ny < 2 || nx > S - 2 || ny > S - 2) && !v.leave) { nx = v.x; ny = v.y; v.spd = 0; }
    if (!this.open(v, nx, ny)) { nx = v.x; ny = v.y; const f = v.spd < 0 ? -1 : 1, c = cos(v.dir) * f, s = sin(v.dir) * f, C = w.nav.clr[v.nk]; let e = 0, b = -1; for (const o of [1, -1]) { const X = v.x + c * .5 - s * o * .6, Y = v.y + s * .5 + c * o * .6, q = w.grid.idx(X, Y); if (q >= 0 && C[q] > b && this.open(v, X, Y)) { b = C[q]; e = o; } } /* grazes a post or a corner: slides off it to the side where there is room */ v.spd *= .4; if (e) { nx = v.x + (c * .4 - s * e) * .05; ny = v.y + (s * .4 + c * e) * .05; if (!this.open(v, nx, ny)) { nx = v.x - s * e * .05; ny = v.y + c * e * .05; if (!this.open(v, nx, ny)) { nx = v.x; ny = v.y; } } } if (++v.bump > 30 && v.goal) { v.bump = 0; this.backOff(v); return; } } else if (v.bump) v.bump--;
    const h = this.touching(v, nx, ny, nd); if (h) { v.blk = h.id; if (v.goal && !v.sideT && !pivot && v.lim > 90 && (v.bump += 2) > 40) { v.bump = 0; if (!this.untie(v)) this.backOff(v); return; } // the way is clear, but the hull has caught on him: a manoeuvre, or back out. No room: slide on without turning, turn without moving, or stop
      if (!this.touching(v, nx, ny, v.dir)) { nd = v.dir; if (pivot || Math.abs(err) > .5) v.rot++; } else if (!this.touching(v, v.x, v.y, nd)) { nx = v.x; ny = v.y; v.spd *= .3; } else { nx = v.x; ny = v.y; nd = v.dir; v.spd = 0; v.rot++; }
      if (v.rot > 6 && v.goal) { const c = cos(v.dir), s = sin(v.dir), g = (h.x - v.x) * c + (h.y - v.y) * s > 0 ? -1 : 1, X = v.x + c * g * .05, Y = v.y + s * g * .05; if (this.open(v, X, Y) && !this.touching(v, X, Y, v.dir)) { nx = X; ny = Y; } } } else v.rot = 0; // no room to turn: creep away from the neighbour first
    const mx = nx - v.x, my = ny - v.y; v.x = nx; v.y = ny; v.dir = nd; v.vx = mx / DT; v.vy = my / DT; v.wheel += (v.spd < 0 ? -1 : 1) * len(mx, my); v.c = cos(nd); v.s = sin(nd); if (as > .15) this.crush(v);
  },
  // Can the middle of the hull be here? Never worse than where it stands now (so nothing stays caught on an edge that appeared under it).
  open(v, x, y) { const w = this.w, C = w.nav.clr[v.nk], T = w.grid.t, q = w.grid.idx(x, y), q0 = w.grid.idx(v.x, v.y); if (q === q0) return true; if (q < 0) return !!v.leave; if (T[q] & F_DECK) return true; if (v.swim || v.way?.swim) return !(T[q] & F_BLD); if (v.squeeze > w.tick) return !(T[q] & (F_BLD | F_DEEP)) && !(T[q] & F_VEH && w.grid.obj[q] < 0); return C[q] >= NEED[v.nk] - 1 || C[q] >= C[q0]; },
  // Another hull that this one would push into (it may always move apart)
  touching(v, x, y, d, m0 = 0) { const L = v.near; for (let i = 0; i < L.length; i++) { const o = L[i]; if (Math.abs(o.x - x) > 13 || Math.abs(o.y - y) > 13) continue; const m = m0 || (o.team === v.team || o.dead ? .02 : .06), p = lap(x, y, d, v.box, o.x, o.y, o.dir, o.box, m); if (p > 0 && p > lap(v.x, v.y, v.dir, v.box, o.x, o.y, o.dir, o.box, m) + 1e-4) return o; } return null; },
  // Where on the way are we? Looks a few pieces ahead, never far back.
  progress(v) {
    const P = v.way, p = P.p, L = P.L; let bd = 1e9, bi = P.i, bu = 0; for (let i = P.i; i < Math.min(P.i + 4, P.n - 1); i++) { const ax = p[i * 2], ay = p[i * 2 + 1], dx = p[i * 2 + 2] - ax, dy = p[i * 2 + 3] - ay, l = L[i + 1] - L[i], u = clamp(((v.x - ax) * dx + (v.y - ay) * dy) / (l * l), 0, 1), ex = ax + dx * u - v.x, ey = ay + dy * u - v.y, d = ex * ex + ey * ey + (i - P.i) * .3; if (d < bd) { bd = d; bi = i; bu = u; } }
    P.i = bi; v.pi = bi * 2 + 2; P.s = Math.max(P.s - .5, L[bi] + (L[bi + 1] - L[bi]) * bu); at(P, P.s, O); P.e = -(v.x - O[0]) * O[3] + (v.y - O[1]) * O[2];
  },
  // Free metres on the turning circle: s = side (+1 right), f = +1 forward, -1 backward
  arc(v, s, f, L) { const w = this.w, C = w.nav.clr[v.nk], c0 = C[Math.max(0, w.grid.idx(v.x, v.y))]; let x = v.x, y = v.y, d = v.dir; for (let u = 1; u <= L + .01; u += 1) { d += s / v.R; x += cos(d) * f; y += sin(d) * f; const q = w.grid.idx(x, y); if (q < 0 || C[q] < Math.min(NEED[v.nk], c0) || this.touching(v, x, y, d)) return u - 1; } return L; },
  // Turning a wheeled vehicle in little space: forward with full lock, back with opposite lock, again. Returns [speed, steering]
  shuffle(v, err) {
    const w = this.w, K = v.kt, t = w.tick, ae = Math.abs(err), out = (a, b) => { RES[0] = a; RES[1] = b; return RES; }; K.still = 0; if (ae < (K.face ? .1 : K.min || .42) || K.n > 24) { v.kt = null; return out(0, 0); } if (err * K.s < 0 && ae < 2.4) { K.s = -K.s; K.d = 0; } K.d += Math.abs(v.spd) * DT; if (K.w > t) return out(0, K.s * K.f); if ((t + v.id) % 3 === 0 || !K.fr) K.fr = this.arc(v, K.s, K.f, 2);
    if (K.fr < 1 || K.d > (K.face ? 4.6 : 5.5)) { const o = this.arc(v, K.s, -K.f, 2); if (o >= 1) { K.f = -K.f; K.d = 0; K.n++; K.w = t + 6; K.fr = 0; return out(0, K.s * K.f); } if (K.fr < 1) { K.still = 1; return out(0, 0); } } return out(K.f * 2.1, K.s * K.f);
  },
  // Pushed against something the route does not know: back a little and plan again
  backOff(v) { const w = this.w, f = v.spd >= 0 && !v.way?.rev ? -1 : 1, x = v.x + cos(v.dir) * f * 4, y = v.y + sin(v.dir) * f * 4; v.tries++; if (v.tries > 4) v.squeeze = w.tick + 50; if (w.nav.clearLine(v.x, v.y, x, y, v.nk)) this.stepAside(v, x, y, f < 0 ? 1 : 0, 0, null); else this.route(v); },
  arrive(v) {
    const w = this.w, P = v.way, g = v.goal; if (P?.swim === 1) { this.swimOut(v); return; } if (v.swimQ && g && !P?.side && len(g.x - v.x, g.y - v.y) < 4) { this.swimIn(v); return; } this.dropWay(v); v.stopT = w.tick; if (P?.side && v.sideT) { v.sideT.st = 1; v.sideT.t = w.tick; return; } v.goal = null; v.arrived = w.tick; v.jamT = 0; v.tries = 0; if (g && g.dir !== undefined && g.dir !== null && (v.nk === TRK || g.hard)) v.face = g.dir;
  },
  // Every second: is the way ahead still open (new trench, wreck, wall)?
  watch(v) { const P = v.way, w = this.w, p = P?.p; if (!P || P.swim || P.side) return; for (let i = P.i; i < Math.min(P.n - 1, P.i + 9); i++) if (!P.f[i] && !P.f[i + 1] && !P.k[i] && !w.nav.clearLine(p[i * 2], p[i * 2 + 1], p[i * 2 + 2], p[i * 2 + 3], v.nk) && (i > P.i || len(p[i * 2 + 2] - v.x, p[i * 2 + 3] - v.y) > 2.5)) { this.route(v); return; } for (const x of P.x) if (x[0].gone) { this.route(v); return; } },

  // --- ground, things and men under the tracks ---------------------------------------------------------------------
  // Height of what carries a hull: decks, the floor of a vehicle bay; narrow trenches are bridged and give only a small bump
  floor(x, y) { const w = this.w, h = w.map.hAt(x, y), q = w.grid.idx(x, y); if (q < 0) return h; if (w.grid.t[q] & F_DECK) return Math.max(h, this.deckAt(x, y)); return w.earth.sdf[q] < 128 ? h - w.earth.dep[q] * (w.earth.typ[q] === 6 ? .02 : .0024) : h; },
  // Height, pitch and roll from the ground under the ends and sides of the hull
  ground(v, snap = 0) {
    const w = this.w, c = cos(v.dir), s = sin(v.dir), a = v.box[0] * .72, b = v.box[1] * .8; v.c = c; v.s = s; let f = this.floor(v.x + c * a, v.y + s * a), r = this.floor(v.x - c * a, v.y - s * a), R = this.floor(v.x - s * b, v.y + c * b), L = this.floor(v.x + s * b, v.y - c * b); if (w.grid.t[w.grid.idx(v.x, v.y)] & F_DECK) R = L = this.floor(v.x, v.y); /* both tracks stand on a deck, also where they reach over the edge of a narrow one */ if (v.swim) f = r = R = L = w.map.waterLevel - 1.05; const h = (f + r + R + L) / 4, p = atan2(f - r, 2 * a), q = atan2(L - R, 2 * b), k = snap ? 1 : .3; v.h += (h - v.h) * k; v.pitch += (p - v.pitch) * k; v.roll += (q - v.roll) * k; return Math.abs(h - v.h) + Math.abs(p - v.pitch) + Math.abs(q - v.roll);
  },
  // Flattens what the hull drives over: hedges, fences, small trees, wire, sandbags. Looks along the bow (or the stern in reverse) and the far edge of a turn.
  crush(v) {
    const w = this.w, g = w.grid, trk = v.nk === TRK, [hx, hy] = v.box, c = v.c, s = v.s, f = v.spd < 0 ? -1 : 1, n = Math.ceil(hy * 2 / .55); for (const u of [hx - .1, hx - .7, -hx + .3]) for (let i = 0; i <= n; i++) {
      const b = -hy + .1 + (hy * 2 - .2) * i / n, q = g.idx(v.x + c * u * f - s * b, v.y + s * u * f + c * b); if (q < 0) continue; const o = g.obj[q]; if (o < 0 || !g.alive[o]) continue; const st = w.map.statics, k = STATICS[st.k[o]]; if (k.crush < (trk ? 1 : 2)) continue; g.killStatic(o, 'crush', c * f, s * f); if (k.cls === 'tree' && k.h > 5 || k.cls === 'prop' && k.hp > 90 || k.den > .9 && k.cls === 'line') v.spd *= .6; else if (k.cls !== 'bush') v.spd *= .86; w.ev.push({ t: 'crush', id: v.id, x: st.x[o], y: st.y[o], k: k.id }); }
    if (trk && (w.tick + v.id) % 4 === 0) { const x = v.x + c * f * (hx - .5), y = v.y + s * f * (hx - .5); const B = w[NEAR].buildings(); for (let i = 0; i < B.n; i++) { if (Math.abs(B.X[i] - x) > 5 || Math.abs(B.Y[i] - y) > 5) continue; const o = B.L[i]; if (!o.gone && (o.kind === 'wire' || o.kind === 'sandbags') && (o.team !== v.team || o.built >= 1 && !v.def.dig) /* what the own side is still laying is not run over, and its diggers spare the finished ones too */ && Math.abs(o.x - x) < 5 && Math.abs(o.y - y) < 5 && o.dist(x, y) < hy) { w.build.damage(o, (o.hp || 100) + 50, w.src(v), x, y); w.ev.push({ t: 'crush', id: v.id, x: o.x, y: o.y, k: o.kind }); if (o.kind === 'sandbags') v.spd *= .6; } } }
  },
  // Men near a hull: those in front jump aside and the vehicle slows down for them, those inside the outline are pushed out. Own men are never hurt.
  people(v) {
    const w = this.w, I = w.inf, S = w.sol, C = w.map.C, [hx, hy] = v.box, f = v.spd < 0 ? -1 : 1, c = v.c * f, s = v.s * f, as = Math.abs(v.spd), go = as > .3, t = w.tick; v.manLim = 99; if (!go && !v.way && (t + v.id & 3)) return; const look = go || v.way ? 1.2 + as * 1.15 : .15, mx = v.x + c * look * .5, my = v.y + s * look * .5, R = hx + look * .5 + 1, i0 = clamp(((mx - R) / 2.4) | 0, 0, C - 1), i1 = clamp(((mx + R) / 2.4) | 0, 0, C - 1), j0 = clamp(((my - R) / 2.4) | 0, 0, C - 1), j1 = clamp(((my + R) / 2.4) | 0, 0, C - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let a = I.head[j * C + i], N = I.next; a >= 0; a = N[a]) {
      const o = S[a]; if (!o || o.mode !== 0 || o.state > 1 || o.inT || o.act?.k === 'board') continue; const dx = o.x - v.x, dy = o.y - v.y, u = dx * c + dy * s, q = -dx * s + dy * c, aq = Math.abs(q); if (u < -hx - .15 || u > hx + look || aq > hy + (u > hx ? .75 : .2)) continue; const side = q > 0 || q === 0 && o.id & 1 ? 1 : -1, foe = o.team !== v.team && !o.captive, gap = u - hx;
      if (gap <= 0) { // already under the outline
        if (foe && as > 1.2 && aq < hy - .15 && u > -hx + .5) { if (!(t - (o.runT ?? -99) < 40)) { o.runT = t; w.combat.hurt(o, o.state ? 80 : 150, w.src(v), 'crush', c, s); } continue; }
        if (o.state) { if (go) v.manLim = Math.min(v.manLim, 1.6); continue; } const k = Math.min(go ? .17 : .3, hy + .25 - aq), nx = o.x - s * side * k, ny = o.y + c * side * k; if (w.squads_.free(nx, ny)) { o.x = nx; o.y = ny; o.spd = Math.max(o.spd, 1.4); } else if (go && !foe) v.manLim = Math.min(v.manLim, .5); continue; }
      if (o.state) { if (!foe) v.manLim = Math.min(v.manLim, 1.6 + gap * .5); continue; } if (foe && (o.supp > .75 || o.stance === 2 && w.rng.f() < .6)) continue; // pinned enemies stay down
      if (gap < 1.1 || o.act) I.go(o, -s * side + c * .25, c * side + s * .25, 3.4, 1); else if (!(o.dodgeT > t)) { o.dodgeT = t + 24; const e = hy + 1.3 - aq, nx = o.x - s * side * e, ny = o.y + c * side * e; if (w.nav.clearLine(o.x, o.y, nx, ny, 0)) { o.legs.unshift({ k: 'walk', p: [nx, ny] }); if (o.legs.length < 2 && o.goal) o.back = o.goal; } }
      if (!foe) v.manLim = Math.min(v.manLim, Math.max(.4, (gap - .3) * 1.5 + (hy + .75 - aq) * -.4 + .8));
    }
  },
};
