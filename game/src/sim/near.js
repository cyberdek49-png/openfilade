// Who is near? Everybody who lives, sorted into squares of 8 m and these into blocks of 32 m. Made anew for every tick (World.lists) and brought up to date before the squads, the men, the machines and the shells have their turn.
// Everybody is read anew at the start of a tick and once more after the men have had their turn; nobody walks while the squads think.
// It only proposes: whoever asks looks at the man himself, because people walk on while the list stays as it was. SLACK = how far somebody may have got since then; who jumps farther (gets out of a vehicle, climbs out of a tunnel, comes down with a floor) is told with moved().
// Nothing of it belongs to the battle: it hangs on the world under a symbol and never gets into a saved game, and an answer depends on where people are and never on what was asked before: it comes in the order of w.sol, or its order does not matter.
import { clamp, sqrt } from './gmath.js';
export const NEAR = Symbol('near'), SLOT = Symbol('slot'), CELL = 8, BLOCK = 32, SLACK = 1.25, WIDE = 6, FIT = 8; // SLOT of a man: his place in w.sol * 2, + 1 if he is in the lists of enemies of this tick

// Points in squares of c metres, each with the number of the man it belongs to
class Points {
  constructor(size, c) { this.c = c; this.C = Math.ceil(size / c); this.head = new Int32Array(this.C * this.C).fill(-1); this.used = new Int32Array(this.C * this.C); this.nu = 0; this.inn = new Uint8Array(this.C * this.C); this.room(2048); } // used = the squares somebody has been in since the last clear(), inn = is it in there?
  room(n) { if (this.nxt?.length >= n) return; const cap = Math.max(n, (this.nxt?.length || 0) * 2), more = (T, a) => { const b = new T(cap); if (a) b.set(a); return b; }; this.nxt = more(Int32Array, this.nxt); this.cell = more(Int32Array, this.cell); this.X = more(Float64Array, this.X); this.Y = more(Float64Array, this.Y); }
  clear() { const { head, used, inn } = this; for (let q = this.nu - 1; q >= 0; q--) { const c = used[q]; head[c] = -1; inn[c] = 0; } this.nu = 0; }
  put(i, x, y) { const { C, c, head } = this, q = clamp((y / c) | 0, 0, C - 1) * C + clamp((x / c) | 0, 0, C - 1), h = head[q]; if (!this.inn[q]) { this.inn[q] = 1; this.used[this.nu++] = q; } this.nxt[i] = h; head[q] = i; this.cell[i] = q; this.X[i] = x; this.Y[i] = y; }
  // World.see: is there a circle in L (its points are ours, 3.5 m apart at most) that shows nearly the same?
  beside(L, x, y, r) { const { C, c, head, nxt } = this, i0 = clamp(((x - 3.5) / c) | 0, 0, C - 1), i1 = clamp(((x + 3.5) / c) | 0, 0, C - 1), j1 = clamp(((y + 3.5) / c) | 0, 0, C - 1); for (let j = clamp(((y - 3.5) / c) | 0, 0, C - 1); j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = head[j * C + i]; k >= 0; k = nxt[k]) { const o = L[k]; if (r <= o[2] + 3 && Math.abs(o[0] - x) < 3.5 && Math.abs(o[1] - y) < 3.5) return true; } return false; }
  drop(i) { const { head, nxt } = this, c = this.cell[i]; if (c < 0) return; let k = head[c]; this.cell[i] = -1; if (k !== i) { while (k >= 0 && nxt[k] !== i) k = nxt[k]; if (k >= 0) nxt[k] = nxt[i]; return; } head[c] = nxt[i]; }
}

// Vehicles and buildings are few: who looks for them goes through all of them, but through their places alone, which stand here side by side. L = the things themselves, K = their team, + 8 if they do not count as enemies any more (wreck, gone)
class Row {
  constructor() { this.n = 0; this.L = []; this.room(256); }
  room(n) { this.X = new Float64Array(n); this.Y = new Float64Array(n); this.K = new Uint8Array(n); this.L.length = 0; }
  // still: they stay where they are, so their places are read once
  take(A, still) { const n = this.n = A.length; if (n > this.X.length) this.room(n * 2); const { X, Y, K, L } = this; for (let i = 0; i < n; i++) { const o = A[i]; K[i] = (still ? o.gone : o.dead) ? o.team | 8 : o.team; if (still && L[i] === o) continue; L[i] = o; X[i] = o.x; Y[i] = o.y; } L.length = n; return this; }
  // Has nobody come or gone since?
  same(A) { const n = A.length; return this.n === n && (!n || this.L[n - 1] === A[n - 1]); }
}

export class Near {
  constructor(w) { this.w = w; this.B = Math.ceil(w.map.size / BLOCK); this.C = this.B * 4; this.head = new Int32Array(this.C * this.C).fill(-1); this.used = new Int32Array(this.C * this.C); this.inn = new Uint8Array(this.C * this.C); this.nu = 0; this.mask = new Uint8Array(this.B * this.B); this.n = 0; this.S = null; this.out = new Int32Array(512); this.bits = new Int32Array(64); this.grow(2048); const z = w.map.size; this.seen = w.teams.map(() => new Points(z, 16)); this.seenT = w.teams.map(() => -1); this.goals = new Points(z, 8); this.eyes = new Points(z, 7); this.on = -1; this.gn = 0; this.live = false; this.cars = new Row(); this.strs = new Row(); this.cars2 = new Row(); this.strs2 = new Row(); this.t2 = -1; }
  grow(n) { const old = this.nxt ? this : null, cap = Math.max(n, old ? this.nxt.length * 2 : 0), more = (T, a) => { const b = new T(cap); if (a) b.set(a); return b; }; this.nxt = more(Int32Array, this.nxt); this.cell = more(Int32Array, this.cell); this.X = more(Float32Array, this.X); this.Y = more(Float32Array, this.Y); this.tf = more(Uint8Array, this.tf); this.bits = new Int32Array((cap >> 5) + 2); }
  at(x, y) { const C = this.C; return clamp((y / CELL) | 0, 0, C - 1) * C + clamp((x / CELL) | 0, 0, C - 1); }
  link(i, c) { const { head } = this, h = head[c]; if (!this.inn[c]) { this.inn[c] = 1; this.used[this.nu++] = c; } this.nxt[i] = h; head[c] = i; this.cell[i] = c; const C = this.C; this.mask[(((c / C) | 0) >> 2) * this.B + (c % C >> 2)] |= 1 << (this.tf[i] & 7); }
  unlink(i) { const { head, nxt } = this, c = this.cell[i]; if (c < 0) return; let k = head[c]; if (k === i) head[c] = nxt[i]; else { while (k >= 0 && nxt[k] !== i) k = nxt[k]; if (k >= 0) nxt[k] = nxt[i]; } this.cell[i] = -1; }
  // Everybody anew. foes, downs: the lists of enemies and wounded of every side (World.lists), empty, are filled in the same round, and whoever stands on his feet now is in them; without them that stays as it was
  full(foes = null, downs = null) {
    const S = this.S = this.w.sol, n = this.n = S.length, m = foes ? foes.length : 0, { head, used, inn, mask, C, B } = this; for (let q = this.nu - 1; q >= 0; q--) { const c = used[q]; head[c] = -1; inn[c] = 0; mask[(((c / C) | 0) >> 2) * B + (c % C >> 2)] = 0; } let nu = 0; if (n > this.nxt.length) this.grow(n); const { nxt, cell, X, Y, tf } = this;
    for (let i = 0; i < n; i++) { const s = S[i], st = s.state, T = s.team, fit = foes ? st === 0 && !s.captive ? 1 : 0 : s[SLOT] & 1; s[SLOT] = i << 1 | fit; if (foes) { if (st === 1) downs[T].push(s); else if (fit) for (let t = 0; t < m; t++) if (t !== T) foes[t].sol.push(s); } if (st > 1) { cell[i] = -1; continue; } const x = s.x, y = s.y, cx = clamp((x / CELL) | 0, 0, C - 1), cy = clamp((y / CELL) | 0, 0, C - 1), c = cy * C + cx, h = head[c]; X[i] = x; Y[i] = y; tf[i] = T | (fit ? FIT : 0); if (h < 0) { used[nu++] = c; inn[c] = 1; } nxt[i] = h; head[c] = i; cell[i] = c; mask[(cy >> 2) * B + (cx >> 2)] |= 1 << T; } this.nu = nu;
  }
  // They have gone on a little: positions only
  fresh() {
    const S = this.w.sol; if (S !== this.S || S.length < this.n) { this.full(); return; } const { cell, X, Y, C } = this, n = this.n; for (let i = 0; i < n; i++) { if (cell[i] < 0) continue; const s = S[i]; if (s.state > 1) { this.unlink(i); continue; } const x = s.x, y = s.y, c = clamp((y / CELL) | 0, 0, C - 1) * C + clamp((x / CELL) | 0, 0, C - 1); X[i] = x; Y[i] = y; if (c !== cell[i]) { this.unlink(i); this.link(i, c); } } this.late();
  }
  // Those who have come since: they are nobody's enemy before the next tick
  late() { const S = this.w.sol; if (S.length === this.n) return; if (S.length > this.nxt.length) this.grow(S.length); for (let i = this.n; i < S.length; i++) { const s = S[i]; s[SLOT] = i << 1; if (s.state > 1) { this.cell[i] = -1; continue; } this.X[i] = s.x; this.Y[i] = s.y; this.tf[i] = s.team; this.link(i, this.at(s.x, s.y)); } this.n = S.length; }
  // live = inside World.step, where every jump is told. Whoever asks from outside (tests, tools, the screen) may have put people anywhere
  ready() { const S = this.w.sol; if (!this.live) this.fresh(); else if (S !== this.S || S.length < this.n) this.full(); else if (S.length !== this.n) this.late(); }
  moved(s) { this.ready(); const i = s[SLOT] >> 1; if (this.S[i] !== s || this.cell[i] < 0) return; this.X[i] = s.x; this.Y[i] = s.y; const c = this.at(s.x, s.y); if (c !== this.cell[i]) { this.unlink(i); this.link(i, c); } }

  // Vehicles and buildings anew, with the lists of enemies (World.lists): cars and strs hold exactly those who are in these lists until the next tick, the vehicles at most WIDE away from where they stand here
  rows() { this.cars.take(this.w.veh); this.strs.take(this.w.str, true); }
  // All vehicles and all buildings there are at this moment, in the order of w.veh and w.str
  vehicles() { const A = this.w.veh, t = this.w.tick; if (this.live) { if (this.cars.same(A)) return this.cars; if (this.t2 === t && this.cars2.same(A)) return this.cars2; } this.t2 = t; return this.cars2.take(A); }
  buildings() { const A = this.w.str; return this.strs.same(A) ? this.strs : this.strs2.same(A) ? this.strs2 : this.strs2.take(A, true); }
  // A vehicle has not driven but jumped
  car(v) { for (const R of [this.cars, this.cars2]) { const i = R.L.indexOf(v); if (i >= 0) { R.X[i] = v.x; R.Y[i] = v.y; } } }

  // --- while the squads think (World.step): nobody sees anything new then, and who goes where changes only for the squad whose turn it is ---
  begin() { this.ready(); this.on = this.w.tick; const S = this.S, G = this.goals, n = this.n; G.room(this.nxt.length); G.clear(); this.gn = n; for (let i = 0; i < n; i++) this.aims(S[i], i); } // gn = how many of w.sol have their goal in here. Men who are made while the squads think come with the next tick, Squads.taken walks through everybody until then
  end() { this.on = -1; }
  // The place where a man stands or will stand: his goal, or the one he has lent (sim/works.js)
  aims(s, i) { if (s.state || s.mode !== 0) { this.goals.cell[i] = -1; return; } const g = s.lent || s.goal || s; this.goals.put(i, g.x, g.y); }
  again(L) { const G = this.goals, S = this.S; for (const s of L) { const i = s[SLOT] >> 1; if (S[i] !== s || i >= this.gn) continue; G.drop(i); this.aims(s, i); } }
  // Places in w.sol of those whose places are less than r away from (x, y), in no order
  taken(x, y, r) { const { C, head, nxt, X, Y } = this.goals, i0 = clamp(((x - r) / 8) | 0, 0, C - 1), i1 = clamp(((x + r) / 8) | 0, 0, C - 1), j0 = clamp(((y - r) / 8) | 0, 0, C - 1), j1 = clamp(((y + r) / 8) | 0, 0, C - 1); let { out } = this, n = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = head[j * C + i]; k >= 0; k = nxt[k]) { const dx = X[k] - x, dy = Y[k] - y; if (!(sqrt(dx * dx + dy * dy) < r)) continue; if (n === out.length) out = this.wider(); out[n++] = k; } return n; }
  // The enemies of team T who were seen within the last 400 ticks, by the places where they were seen last: those less than r away from (x, y), in the order of w.sol
  known(T, x, y, r) {
    const P = this.seen[T], w = this.w; if (this.seenT[T] !== w.tick) { this.seenT[T] = w.tick; P.room(this.nxt.length); P.clear(); const t = w.tick - 400; for (const e of w.foes[T].sol) if (e.seen[T] > t) P.put(e[SLOT] >> 1, e.kx[T], e.ky[T]); }
    const { C, head, nxt, X, Y } = P, i0 = clamp(((x - r) / 16) | 0, 0, C - 1), i1 = clamp(((x + r) / 16) | 0, 0, C - 1), j0 = clamp(((y - r) / 16) | 0, 0, C - 1), j1 = clamp(((y + r) / 16) | 0, 0, C - 1); let { out } = this, n = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = head[j * C + i]; k >= 0; k = nxt[k]) { const dx = X[k] - x, dy = Y[k] - y; if (!(sqrt(dx * dx + dy * dy) < r)) continue; if (n === out.length) out = this.wider(); out[n++] = k; } this.sort(n); return n;
  }

  // --- questions: they fill this.out with places in w.sol and return how many ---
  // Everybody at most r away from (x, y), in no order
  around(x, y, r) {
    this.ready(); const { C, head, nxt, X, Y } = this, R = r + SLACK, R2 = R * R, i0 = clamp(((x - R) / CELL) | 0, 0, C - 1), i1 = clamp(((x + R) / CELL) | 0, 0, C - 1), j0 = clamp(((y - R) / CELL) | 0, 0, C - 1), j1 = clamp(((y + R) / CELL) | 0, 0, C - 1); let { out } = this, n = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0, q = j * C + i0; i <= i1; i++, q++) for (let k = head[q]; k >= 0; k = nxt[k]) { const dx = X[k] - x, dy = Y[k] - y; if (dx * dx + dy * dy > R2) continue; if (n === out.length) out = this.wider(); out[n++] = k; } return n;
  }
  // The enemies of team T who are in its list (w.foes[T].sol), at most r away, in no order. For wide circles: blocks without an enemy are left out
  foes(T, x, y, r) {
    this.ready(); const { C, B, head, nxt, X, Y, tf, mask } = this, R = r + SLACK, R2 = R * R, foes = ~(1 << T), i0 = clamp(((x - R) / BLOCK) | 0, 0, B - 1), i1 = clamp(((x + R) / BLOCK) | 0, 0, B - 1), j0 = clamp(((y - R) / BLOCK) | 0, 0, B - 1), j1 = clamp(((y + R) / BLOCK) | 0, 0, B - 1); let { out } = this, n = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (!(mask[j * B + i] & foes)) continue; for (let v = 0, q = j * 4 * C + i * 4; v < 4; v++, q += C) for (let u = 0; u < 4; u++) for (let k = head[q + u]; k >= 0; k = nxt[k]) { const g = tf[k]; if (!(g & FIT) || (g & 7) === T) continue; const dx = X[k] - x, dy = Y[k] - y; if (dx * dx + dy * dy > R2) continue; if (n === out.length) out = this.wider(); out[n++] = k; } } return n;
  }
  // around() in the order of w.sol
  disc(x, y, r) { const n = this.around(x, y, r); this.sort(n); return n; }
  // Everybody at most r beside the line that starts at (x, y), runs along (ux, uy) and is L long, in the order of w.sol
  line(x, y, ux, uy, L, r) {
    this.ready(); const { C, head, nxt, X, Y } = this, R = r + SLACK, R2 = R * R, F = L + SLACK, flat = Math.abs(ux) >= Math.abs(uy), m = flat ? uy / ux : ux / uy, q = R * sqrt(1 + m * m), a0 = flat ? x : y, b0 = flat ? y : x, a1 = a0 + (flat ? ux : uy) * L, lo = Math.min(a0, a1) - R, hi = Math.max(a0, a1) + R, i0 = clamp((lo / CELL) | 0, 0, C - 1), i1 = clamp((hi / CELL) | 0, 0, C - 1); let { out } = this, n = 0;
    for (let i = i0; i <= i1; i++) {
      const u = b0 + ((i === i0 ? lo : i * CELL) - a0) * m, v = b0 + ((i === i1 ? hi : i * CELL + CELL) - a0) * m, j0 = clamp((((u < v ? u : v) - q) / CELL) | 0, 0, C - 1), j1 = clamp((((u < v ? v : u) + q) / CELL) | 0, 0, C - 1);
      for (let j = j0; j <= j1; j++) for (let k = head[flat ? j * C + i : i * C + j]; k >= 0; k = nxt[k]) { const px = X[k] - x, py = Y[k] - y, side = px * uy - py * ux, f = px * ux + py * uy; if (side * side > R2 || f < -SLACK || f > F) continue; if (n === out.length) out = this.wider(); out[n++] = k; }
    } this.sort(n); return n;
  }
  wider() { const o = new Int32Array(this.out.length * 2); o.set(this.out); return this.out = o; }
  sort(n) {
    const { out, bits } = this; if (n < 20) { for (let i = 1; i < n; i++) { const v = out[i]; let j = i - 1; while (j >= 0 && out[j] > v) { out[j + 1] = out[j]; j--; } out[j + 1] = v; } return; }
    let lo = 1e9, hi = 0; for (let i = 0; i < n; i++) { const v = out[i], b = v >> 5; bits[b] |= 1 << (v & 31); if (b < lo) lo = b; if (b > hi) hi = b; } let k = 0; for (let b = lo; b <= hi; b++) { let v = bits[b]; if (!v) continue; bits[b] = 0; while (v) { const l = v & -v; out[k++] = (b << 5) + 31 - Math.clz32(l); v ^= l; } }
  }
}
