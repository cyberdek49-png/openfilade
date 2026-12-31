// Pathfinding on 2.4 m cells. Every cell stores the best free 0.6 m tile inside it, so paths thread doors, gaps and trenches.
// One search runs from the goal backwards until all men of a squad are reached; long searches are spread over several ticks. Men who stand in places that are cut off from each other get a search of their own.
// Men also get over things (hop, hi): fences, garden walls, heaps and sandbags. A step over one of them costs as much as a few metres more, over a wall as high as a man as forty-five, so they take the gate where there is one near. soldier.js hurdle() does the climbing.
import { TILE, NAV } from './mapgen.js';
import { clamp, sqrt, len } from './gmath.js';
import { SURF, surfId } from './surf.js';
import { STATICS } from './statics.js';
import { F_INF, F_VEH, F_WHL, F_WATER, F_DEEP, F_WIRE, F_BLD, F_DECK } from './grid.js';

export const INF = 0, TRK = 1, WHL = 2;
const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1], DL = [1, 1.41421356, 1, 1.41421356, 1, 1.41421356, 1, 1.41421356];
const RING = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
const NEED = [0, 5, 4]; // half tiles of free space a vehicle needs around its middle (tracks 1.6 m, wheels 1.3 m)
// What a man gets over: 1 = one hand on the top (up to 1.3 m), 2 = he pulls himself up (up to 2.1 m), 0 = not at all: trees, cars, containers, and everything that is built to stop him (concrete, the walls of a base, wire, tank traps). Of what soldiers build only sandbags
const OVER = STATICS.map(s => !s.foot || s.cls === 'tree' ? 0 : s.cls === 'line' ? s.h <= 1.3 ? 1 : s.h <= 2.1 ? 2 : 0 : s.h <= 1.3 && s.crush < 3 ? 1 : 0), BAGS = 11 | 191 << 8 | 247 << 16, LOW = 36, HIGH = 300; // cost of a step over it, 16 = one cell of open ground

export class Nav {
  constructor(grid, earth) {
    this.g = grid; this.e = earth; this.map = grid.map; const C = this.C = grid.map.C, N = this.N = grid.N; this.n = C * C;
    this.rep = [new Int32Array(C * C), new Int32Array(C * C), new Int32Array(C * C)]; // tile index of the standing point, -1 = blocked
    this.edge = [new Uint8Array(C * C), new Uint8Array(C * C), new Uint8Array(C * C)]; this.cost = [new Uint8Array(C * C), new Uint8Array(C * C), new Uint8Array(C * C)]; // cost in 1/16 of normal walking
    this.wide = new Uint8Array(C * C); // bit per kind: every tile of the cell is free
    this.tr = new Uint8Array(C * C); // edge mask: this step stays inside a trench
    this.hop = new Uint8Array(C * C); this.hi = new Uint8Array(C * C); this.joint = null; this.hopV = 0; // edge masks: steps over something low, over something as high as a man; areas that are one for somebody who climbs; 0 = a battle from before there was climbing, the masks have to be made
    this.comp = [new Int32Array(C * C), new Int32Array(C * C), new Int32Array(C * C)]; this.compDirty = true;
    this.clr = [null, new Uint8Array(N * N), new Uint8Array(N * N)];
    this.gs = new Float32Array(C * C); this.st = new Int32Array(C * C); this.par = new Uint8Array(C * C); this.closed = new Int32Array(C * C); this.sid = 0; this.hN = new Int32Array(C * C + 1); this.hF = new Float32Array(C * C + 1); this.hn = 0;
    this.queue = []; this.active = null; this.done = []; this.nextId = 1; this.chg = 0; /* counts every step of wheels that opens or closes: economy.js looks at its roads again */ this.build(0, 0, C - 1, C - 1); this.components(); this.old = [new Map(), new Map(), new Map()]; this.nid = [C * C + 1, C * C + 1, C * C + 1]; // cells whose steps have changed since the areas were last labelled -> their steps before; next free number of an area
  }
  cell(x, y) { const C = this.C; return clamp(Math.floor(y / NAV), 0, C - 1) * C + clamp(Math.floor(x / NAV), 0, C - 1); }
  // --- building the graph ------------------------------------------------------------------------------------------
  rect(x0, y0, x1, y1) { const C = this.C, f = v => clamp(Math.floor(v / NAV), 0, C - 1); this.build(Math.max(0, f(x0) - 1), Math.max(0, f(y0) - 1), Math.min(C - 1, f(x1) + 1), Math.min(C - 1, f(y1) + 1)); if (this.old.some(m => m.size)) this.compDirty = true; }
  clear(kind, i0, j0, i1, j1) { // distance to the nearest obstacle in half tiles (chamfer), up to 14
    const N = this.N, t = this.g.t, sdf = this.e.sdf, dep = this.e.dep, d = this.clr[kind], bad = kind === TRK ? F_VEH | F_DEEP : F_VEH | F_WHL | F_DEEP, a0 = Math.max(0, i0 - 8), b0 = Math.max(0, j0 - 8), a1 = Math.min(N - 1, i1 + 8), b1 = Math.min(N - 1, j1 + 8);
    for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) { const q = j * N + i; if (t[q] & bad || sdf[q] < 48 && dep[q] >= 70 && !(t[q] & F_DECK)) { d[q] = 0; continue; } let v = Math.min(14, 1 + 2 * Math.min(i, j, N - 1 - i, N - 1 - j)); if (i > a0) v = Math.min(v, d[q - 1] + 2); if (j > b0) { v = Math.min(v, d[q - N] + 2); if (i > a0) v = Math.min(v, d[q - N - 1] + 3); if (i < a1) v = Math.min(v, d[q - N + 1] + 3); } d[q] = v; }
    for (let j = b1; j >= b0; j--) for (let i = a1; i >= a0; i--) { const q = j * N + i; let v = d[q]; if (!v) continue; if (i < a1) v = Math.min(v, d[q + 1] + 2); if (j < b1) { v = Math.min(v, d[q + N] + 2); if (i < a1) v = Math.min(v, d[q + N + 1] + 3); if (i > a0) v = Math.min(v, d[q + N - 1] + 3); } d[q] = v; }
  }
  build(c0, r0, c1, r1) {
    const { C, N } = this, t = this.g.t, sdf = this.e.sdf, map = this.map, N2 = map.N2; this.clear(TRK, c0 * 4, r0 * 4, c1 * 4 + 3, r1 * 4 + 3); this.clear(WHL, c0 * 4, r0 * 4, c1 * 4 + 3, r1 * 4 + 3);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const q = r * C + c, o = r * 4 * N + c * 4; let best = -1, bs = -1e9, bt = -1, tv = -1, bw = -1, wv = -1, wet = 0, wire = 0, bush = 0, wd = 7; const cT = this.clr[TRK], cW = this.clr[WHL];
      for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) {
        const k = o + b * N + a, w = t[k], mid = -((a - 1.5) * (a - 1.5) + (b - 1.5) * (b - 1.5)); if (w & (F_INF | F_DEEP)) wd &= 6; if (cT[k] < NEED[TRK]) wd &= 5; if (cW[k] < NEED[WHL]) wd &= 3; if (w & F_WATER) wet++; if (w & F_WIRE) wire++; if ((w & 255) > 6 && !(w & F_INF)) bush++;
        if (!(w & (F_INF | F_DEEP))) { const s = mid + (sdf[k] < 128 ? 30 + (128 - sdf[k]) * .12 : 0); if (s > bs) { bs = s; best = k; } }
        const v = Math.min(cT[k], 9) * 10 + mid; if (cT[k] >= NEED[TRK] && v > tv) { tv = v; bt = k; } const u = Math.min(cW[k], 9) * 10 + mid; if (cW[k] >= NEED[WHL] && u > wv) { wv = u; bw = k; }
      }
      if (this.old) { this.note(0, q, best); this.note(1, q, bt); this.note(2, q, bw); } this.wide[q] = wd; this.rep[0][q] = best; this.rep[1][q] = bt; this.rep[2][q] = bw; const si = (r * 2 + 1) * N2 + c * 2 + 1, sf = SURF[map.surf[si]], sv = SURF[surfId(map, si)], inTr = best >= 0 && sdf[best] < 128; let ci = 16 / sf.inf; if (wet > 5) ci *= 2.4; if (wire) ci += 60; if (bush > 5) ci *= 1.25; if (inTr) ci = 15; let ct = 16 / sv.trk + (wet > 5 ? 20 : 0), cw = 16 / sv.whl + (wet > 5 ? 34 : 0); const tree = this.count(o, F_WHL); ct += tree * 1.2; const tr = this.trenchIn(o); ct += tr * 3; cw += tr * 7; if (this.yard?.[q]) { ct *= 3; cw *= 3; } // yard of a base (build.js): who only passes by drives round it, its gate is one lane wide
      if (this.deck) { if (best >= 0 && t[best] & F_DECK) ci = 16; if (bt >= 0 && t[bt] & F_DECK) ct = 17; if (bw >= 0 && t[bw] & F_DECK) cw = 17; } /* on a bridge it is the planks that count, not the river bed below */ this.cost[0][q] = clamp(Math.round(ci), 1, 255); this.cost[1][q] = clamp(Math.round(ct), 1, 255); this.cost[2][q] = clamp(Math.round(cw), 1, 255);
    }
    const W = this.wide, a0 = Math.max(0, c0 - 1), b0 = Math.max(0, r0 - 1), a1 = Math.min(C - 1, c1 + 1), b1 = Math.min(C - 1, r1 + 1);
    for (let r = b0; r <= b1; r++) for (let c = a0; c <= a1; c++) { const q = r * C + c; for (let k = 0; k < 3; k++) { let m = 0, tm = 0; const p = this.rep[k][q]; if (p >= 0) for (let d = 0; d < 8; d++) { const x = c + DX[d], y = r + DY[d]; if (x < 0 || y < 0 || x >= C || y >= C) continue; const n = this.rep[k][y * C + x]; if (n < 0) continue; if (W[q] >> k & 1 && W[y * C + x] >> k & 1 && (!(d & 1) || W[r * C + x] >> k & 1 && W[y * C + c] >> k & 1) || this.tileLine(p, n, k)) m |= 1 << d; if (k === 0 && m >> d & 1 && sdf[p] < 128 && sdf[n] < 128 && this.trenchLine(p, n)) tm |= 1 << d; } if (this.old && this.edge[k][q] !== m) { if (k === WHL) this.chg++; if (!this.old[k].has(q)) this.old[k].set(q, this.edge[k][q]); } this.edge[k][q] = m; if (k === 0) this.tr[q] = tm; } this.hopAt(q, c, r); }
  }
  // --- climbing ------------------------------------------------------------------------------------------------------
  hopAt(q, c, r) { const { C, N } = this, R = this.rep[INF], m = this.edge[INF][q], p = R[q]; let a = 0, b = 0; if (p >= 0 && m !== 255) for (let d = 0; d < 8; d++) { const x = c + DX[d], y = r + DY[d]; if (m >> d & 1 || x < 0 || y < 0 || x >= C || y >= C) continue; const n = R[y * C + x], h = n < 0 ? 0 : this.over(p % N, (p / N) | 0, n % N, (n / N) | 0); if (h === 1) a |= 1 << d; else if (h) b |= 1 << d; } if (this.hop[q] !== a || this.hi[q] !== b) { this.hop[q] = a; this.hi[q] = b; this.joint = null; } }
  hurdle(k) { const g = this.g, t = g.t[k]; if (!(t & F_INF) || t & (F_BLD | F_DEEP)) return 0; const o = g.obj[k]; return o >= 0 ? OVER[this.map.statics.k[o]] : (t & 0xffffff) === BAGS ? 1 : 0; }
  // Can a man get straight from one tile to the other over what stands between them? 0 = no (or nothing stands there), else the higher of the two kinds. Never over more than three metres of it
  over(x0, y0, x1, y1) {
    const N = this.N, t = this.g.t, dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x1 > x0 ? 1 : -1, sy = y1 > y0 ? 1 : -1; let n = dx + dy, e = dx - dy, x = x0, y = y0, top = 0, m = 0; const at = k => { if (t[k] & (F_BLD | F_DEEP)) return false; if (!(t[k] & F_INF)) return true; const h = this.hurdle(k); if (!h || ++m > 5) return false; if (h > top) top = h; return true; };
    while (n-- > 0) { if (e > 0) { x += sx; e -= 2 * dy; } else if (e < 0) { y += sy; e += 2 * dx; } else { if (!at(y * N + x + sx) && !at((y + sy) * N + x)) return 0; x += sx; y += sy; e += 2 * dx - 2 * dy; n--; } if (!at(y * N + x)) return 0; } return top;
  }
  overLine(x0, y0, x1, y1) { const N = this.N, f = v => clamp(Math.floor(v / TILE), 0, N - 1); return this.over(f(x0), f(y0), f(x1), f(y1)); }
  // Areas that hang together for somebody who climbs: number of an area -> number of the whole
  joined() {
    if (this.joint) return this.joint; const { C, n } = this, L = this.comp[INF], A = this.hop, B = this.hi, J = new Map(), root = a => { while (J.has(a)) a = J.get(a); return a; }, A4 = new Uint32Array(A.buffer, 0, n >> 2), B4 = new Uint32Array(B.buffer, 0, n >> 2);
    for (let q = 0; q < n; q++) { if ((q & 3) === 0) while (q >> 2 < A4.length && !(A4[q >> 2] | B4[q >> 2])) q += 4; if (q >= n) break; const m = A[q] | B[q]; if (!m || !L[q]) continue; for (let d = 0; d < 8; d++) if (m >> d & 1) { const p = L[q + DX[d] + DY[d] * C]; if (!p || p === L[q]) continue; const a = root(L[q]), b = root(p); if (a !== b) J.set(Math.max(a, b), Math.min(a, b)); } }
    for (const a of J.keys()) J.set(a, root(a)); return this.joint = J;
  }
  // Does a man who is here get away at all? Not from the inside of a rock or out of the middle of a lake
  afoot(x, y) { const q = this.from(x, y, INF); if (q < 0) return false; const [a, b] = this.pt(q, INF); return this.clearLine(x, y, a, b, INF) || this.overLine(x, y, a, b) > 0; }
  // The area of a place, without climbing. 0 = nobody can walk there
  area(x, y) { const q = this.from(x, y, INF); return q < 0 ? 0 : this.comp[INF][q]; }
  // The area of a man at this place, climbing counted in. 0 = he is not on ground one can walk on
  whole(x, y) { const q = this.from(x, y, INF), a = q < 0 ? 0 : this.comp[INF][q]; return this.joined().get(a) ?? a; }
  // Where can they go when they are sent to a point? null = right there; else [x, y] the nearest place that somebody of them can reach; false = nowhere near it
  toward(S, x, y) { const c = this.from(x, y, INF), J = this.joined(), a = c < 0 ? 0 : J.get(this.comp[INF][c]) ?? this.comp[INF][c], near = c >= 0 && len(this.pt(c, INF)[0] - x, this.pt(c, INF)[1] - y) < 5, N = new Map(); for (const s of S) { const b = this.whole(s[0], s[1]); if (near && b && b === a) return null; if (b) N.set(b, (N.get(b) || 0) + 1); } let b = 0; for (const [k, n] of N) if (!b || n > N.get(b)) b = k; const q = b ? this.nearest(x, y, INF, b, 60, J) : -1; return q < 0 ? false : this.pt(q, INF); }
  count(o, f) { const t = this.g.t, N = this.N; let n = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) if (t[o + b * N + a] & f) n++; return n; }
  trenchIn(o) { const s = this.e.sdf, N = this.N; let n = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) if (s[o + b * N + a] < 128) n++; return n; }
  tileLine(p, q, kind) { const N = this.N; return this.free(p % N, (p / N) | 0, q % N, (q / N) | 0, kind); }
  // Supercover walk between two tiles: is every tile on the way free for this kind of mover?
  free(x0, y0, x1, y1, kind) {
    const N = this.N, t = this.g.t, clr = this.clr[kind], dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x1 > x0 ? 1 : -1, sy = y1 > y0 ? 1 : -1, need = NEED[kind]; let n = dx + dy, e = dx - dy, x = x0, y = y0; const ok = kind === 0 ? q => !(t[q] & (F_INF | F_DEEP)) : q => clr[q] >= need;
    while (n-- > 0) { if (e > 0) { x += sx; e -= 2 * dy; } else if (e < 0) { y += sy; e += 2 * dx; } else { if (!ok(y * N + x + sx) && !ok((y + sy) * N + x)) return false; x += sx; y += sy; e += 2 * dx - 2 * dy; n--; } if (!ok(y * N + x)) return false; } return true;
  }
  trenchLine(p, q) { const N = this.N, s = this.e.sdf, x0 = p % N, y0 = (p / N) | 0, x1 = q % N, y1 = (q / N) | 0, n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 1; i < n; i++) if (s[Math.round(y0 + (y1 - y0) * i / n) * N + Math.round(x0 + (x1 - x0) * i / n)] > 142) return false; return true; }
  // Straight walk between two world points
  clearLine(x0, y0, x1, y1, kind) { const N = this.N, f = v => clamp(Math.floor(v / TILE), 0, N - 1); return this.free(f(x0), f(y0), f(x1), f(y1), kind); }
  note(k, q, r) { if (this.rep[k][q] < 0 !== r < 0 && !this.old[k].has(q)) this.old[k].set(q, this.edge[k][q]); }
  // Connected areas: comp[kind][cell] = number of the area, 0 = blocked. After a change only the surroundings are looked at (patch); counting the whole map again takes 20 to 90 ms and is needed only when something has really been cut in two.
  components() { if (!this.old) { for (let k = 0; k < 3; k++) this.label(k); this.compDirty = false; return; } if (this.old[INF].size) this.joint = null; for (let k = 0; k < 3; k++) { if (!this.old[k].size) continue; if (!this.patch(k)) { this.label(k); this.nid[k] = this.n + 1; } this.old[k].clear(); } this.compDirty = false; }
  // Windows round the changed cells. As long as the cells on the rim of a window hang together inside it as before, nothing has changed for the rest of the map; if more of them do, two areas have become one; if fewer do, they may still meet outside: false.
  patch(k) {
    const { C } = this, O = this.old[k], M = 7; let B = []; for (const q of O.keys()) { const x = q % C, y = (q / C) | 0, b = B.find(b => x >= b[0] - M && x <= b[2] + M && y >= b[1] - M && y <= b[3] + M); if (b) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } else B.push([x, y, x, y]); }
    for (const m of [M, 26]) { for (let again = true; again;) { again = false; for (let i = 0; i < B.length && !again; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (a[0] - 2 * m <= b[2] && b[0] - 2 * m <= a[2] && a[1] - 2 * m <= b[3] && b[1] - 2 * m <= a[3]) { B[i] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; B.splice(j, 1); again = true; break; } } } B = B.filter(b => !this.window(k, Math.max(0, b[0] - m), Math.max(0, b[1] - m), Math.min(C - 1, b[2] + m), Math.min(C - 1, b[3] + m))); if (!B.length) return true; } return false;
  }
  window(k, x0, y0, x1, y1) {
    const { C, n } = this, W = x1 - x0 + 1, H = y1 - y0 + 1, A = W * H, O = this.old[k], E = this.edge[k], R = this.rep[k], L = this.comp[k]; if (A > n / 5) return false; const Q = new Int32Array(A), rim = [], flood = old => { const P = new Int32Array(A); let id = 0; for (let s = 0; s < A; s++) { const g = (y0 + ((s / W) | 0)) * C + x0 + s % W; if (P[s] || (old ? !L[g] : R[g] < 0)) continue; id++; let h = 0, t = 0; Q[t++] = s; P[s] = id; while (h < t) { const c = Q[h++], i = c % W, j = (c / W) | 0, q = (y0 + j) * C + x0 + i, m = old && O.has(q) ? O.get(q) : E[q]; for (let d = 0; d < 8; d++) if (m >> d & 1) { const a = i + DX[d], b = j + DY[d]; if (a < 0 || b < 0 || a >= W || b >= H) continue; const p = b * W + a; if (!P[p]) { P[p] = id; Q[t++] = p; } } } } return P; };
    for (let i = 0; i < W; i++) { if (y0 > 0) rim.push(i); if (y1 < C - 1) rim.push((H - 1) * W + i); } for (let j = 0; j < H; j++) { if (x0 > 0) rim.push(j * W); if (x1 < C - 1) rim.push(j * W + W - 1); } const P = flood(true), N = flood(false), to = new Map(), name = new Map(), swap = new Map(), root = a => { while (swap.has(a)) a = swap.get(a); return a; };
    for (const c of rim) { if (!N[c]) continue; const v = to.get(P[c]); if (v === undefined) to.set(P[c], N[c]); else if (v !== N[c]) return false; } for (const c of rim) { if (!N[c]) continue; const g = root(L[(y0 + ((c / W) | 0)) * C + x0 + c % W]), o = name.get(N[c]); if (o === undefined) name.set(N[c], g); else { const r = root(o); if (r !== g) swap.set(Math.max(r, g), Math.min(r, g)); } }
    if (swap.size) for (let i = 0; i < n; i++) if (swap.has(L[i])) L[i] = root(L[i]); for (let c = 0; c < A; c++) { const q = (y0 + ((c / W) | 0)) * C + x0 + c % W; if (!N[c]) { L[q] = 0; continue; } let v = name.get(N[c]); if (v === undefined) name.set(N[c], v = this.nid[k]++); L[q] = root(v); }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) O.delete((y0 + j) * C + x0 + i); return true;
  }
  label(k) { const { C, n } = this, Q = this._q ||= new Int32Array(n); { const L = this.comp[k], E = this.edge[k], R = this.rep[k]; L.fill(0); let id = 0; for (let s = 0; s < n; s++) { if (L[s] || R[s] < 0) continue; id++; let h = 0, t = 0; Q[t++] = s; L[s] = id; while (h < t) { const q = Q[h++], m = E[q]; for (let d = 0; d < 8; d++) if (m >> d & 1) { const p = q + DX[d] + DY[d] * C; if (!L[p]) { L[p] = id; Q[t++] = p; } } } } } }
  // Nearest usable cell to a point, optionally in the same connected area as `like` (J = joined(): areas that hang together for somebody who climbs)
  nearest(x, y, kind, like = 0, maxR = 14, J = null) { const { C } = this, R = this.rep[kind], L = this.comp[kind], c = clamp(Math.floor(x / NAV), 0, C - 1), r = clamp(Math.floor(y / NAV), 0, C - 1); let best = -1, bd = 1e9; for (let k = 0; k <= maxR; k++) { for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== k) continue; const a = c + i, b = r + j; if (a < 0 || b < 0 || a >= C || b >= C) continue; const q = b * C + a; if (R[q] < 0 || like && L[q] !== like && (!J || J.get(L[q]) !== like)) continue; const [px, py] = this.pt(q, kind), d = (px - x) * (px - x) + (py - y) * (py - y); if (d < bd) { bd = d; best = q; } } if (best >= 0 && k * NAV > sqrt(bd)) break; } return best; }
  // Cell in which the way of a man begins. The point of his own cell may lie behind a wall he stands at: then the closest one he can walk to straight on.
  from(x, y, kind) { const q = this.nearest(x, y, kind, 0, 5); if (q < 0 || kind !== INF) return q; const p = this.pt(q, kind); if (this.clearLine(x, y, p[0], p[1], kind)) return q; const { C } = this, R = this.rep[kind], c = Math.floor(x / NAV), r = Math.floor(y / NAV); let b = q, bd = 1e9; for (let j = Math.max(0, r - 2); j <= Math.min(C - 1, r + 2); j++) for (let i = Math.max(0, c - 2); i <= Math.min(C - 1, c + 2); i++) { const o = j * C + i; if (R[o] < 0) continue; const [px, py] = this.pt(o, kind), d = (px - x) * (px - x) + (py - y) * (py - y); if (d < bd && this.clearLine(x, y, px, py, kind)) { bd = d; b = o; } } return b; }
  // Where a man can walk from a place without a long way round. Returns a question: is this point among those within `far` metres of walking? Behind a fence or a wall it is not, however near it is
  around(x, y, far) {
    const { C } = this, E = this.edge[INF], s = this.from(x, y, INF); if (s < 0) return () => true; const m = Math.ceil(far / NAV) + 1, c0 = s % C - m, r0 = ((s / C) | 0) - m, W = 2 * m + 1, D = new Float32Array(W * W).fill(1e9), Q = [s], lim = far / NAV; D[m * W + m] = 0; for (let h = 0; h < Q.length; h++) { const q = Q[h], c = q % C, r = (q / C) | 0, g = D[(r - r0) * W + c - c0], e = E[q]; for (let d = 0; d < 8; d++) if (e >> d & 1) { const a = c + DX[d] - c0, b = r + DY[d] - r0; if (a < 0 || b < 0 || a >= W || b >= W) continue; const v = g + DL[d], k = b * W + a; if (v < D[k] - 1e-4 && v <= lim) { D[k] = v; Q.push(q + DX[d] + DY[d] * C); } } }
    return (px, py) => { const a = Math.floor(px / NAV), b = Math.floor(py / NAV); for (const [i, j] of RING) { const u = a + i - c0, v = b + j - r0; if (u < 0 || v < 0 || u >= W || v >= W || !(D[v * W + u] <= lim)) continue; const p = this.pt((b + j) * C + a + i, INF); if (this.clearLine(px, py, p[0], p[1], INF)) return true; } return false; };
  }
  pt(q, kind) { const p = this.rep[kind][q], N = this.N; return [(p % N + .5) * TILE, (((p / N) | 0) + .5) * TILE]; }

  // --- requests ----------------------------------------------------------------------------------------------------
  // starts: [[x, y], ...]. danger: Uint8Array per nav cell (extra cost) or null. flat: they carry somebody or something and climb over nothing. The result comes out of update(): one path (flat [x, y, x, y, ...]) per start or null; for a squad the object that way() and has() read
  request(owner, kind, starts, gx, gy, { danger = null, urgent = false, flat = 0 } = {}) { this.cancel(owner); const r = { id: this.nextId++, owner, kind, starts, gx, gy, danger: danger || null, flat }; if (urgent) this.queue.unshift(r); else this.queue.push(r); return r.id; }
  cancel(owner) { for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i].owner === owner) this.queue.splice(i, 1); if (this.active?.owner === owner) this.active = null; }
  pending(owner) { return this.active?.owner === owner || this.queue.some(q => q.owner === owner); }
  // Works on the queue. Returns finished requests: [{owner, paths}]
  update(budget, tick) {
    if (!this.deck && tick > 0) { this.deck = 1; for (const b of this.map.bridges || []) { const r = b.len / 2 + 3; this.rect(b.x - r, b.y - r, b.x + r, b.y + r); } } // not before the first tick: the number fields at the start have to stay what they are for old saves
    if (this.active && !this.active.L) { this.queue.unshift(this.active); this.active = null; } /* begun by an older version */ if (!this.hopV) { this.hopV = 1; if (tick > 2) for (let q = 0; q < this.n; q++) this.hopAt(q, q % this.C, (q / this.C) | 0); } const dn = this.g.dirtyNav; if (dn.length) { for (const r of dn) this.rect(...r); dn.length = 0; } if (this.compDirty && (tick % 20 === 0)) this.components();
    const out = []; /* used up in this very step and never part of the state: a battle can be saved at any moment */ while (budget > 0) { if (!this.active) { const r = this.queue.shift(); if (!r) break; if (!this.begin(r)) { out.push({ owner: r.owner, paths: this.finish(r) }); continue; } this.active = r; } budget -= this.run(this.active, budget); if (this.active.finished) { this.collect(this.active); if (this.next(this.active)) continue; out.push({ owner: this.active.owner, paths: this.finish(this.active) }); budget -= this.active.starts.length > 1 ? 2500 : 600; /* what the corners and lanes cost, in searched cells */ this.active = null; } } return out;
  }
  begin(r) { const k = r.kind; r.sc = r.starts.map(s => this.from(s[0], s[1], k)); r.L = r.sc.map(() => null); r.to = r.sc.map(() => -1); r.did = r.sc.map(c => c < 0 ? 1 : 0); return this.next(r); } // L = the cells each man passes, to = the cell where his way ends, did = he has had his search
  // They may stand in several places that are cut off from each other (the far bank, a ring of concrete): one search for each, the place with the most men first. Everybody comes as near to the goal as he can. Vehicles: only those that can reach the first one
  next(r) {
    const k = r.kind, C = this.C, A = this.comp[k], J = k === INF && !r.flat ? this.joined() : null, area = c => J ? J.get(A[c]) ?? A[c] : A[c]; if (k !== INF && r.did.some((d, i) => d && r.sc[i] >= 0)) return false;
    for (;;) {
      const N = new Map(); r.sc.forEach((c, i) => { if (!r.did[i]) N.set(area(c), (N.get(area(c)) || 0) + 1); }); let a = -1; for (const [b, n] of N) if (a < 0 || k === INF && n > N.get(a)) a = b; if (a < 0) return false; const goal = a ? this.nearest(r.gx, r.gy, k, a, 60, J) : -1, I = []; r.sc.forEach((c, i) => { if (!r.did[i] && area(c) === a) { r.did[i] = 1; I.push(i); } }); if (goal < 0) { if (k !== INF) return false; continue; }
      let mx = 0, my = 0; r.goal = goal; r.want = new Set(); for (const i of I) { const c = r.sc[i]; r.to[i] = goal; r.want.add(c); mx += c % C; my += (c / C) | 0; } r.mx = mx / I.length; r.my = my / I.length; r.left = r.want.size; r.spread = 0; for (const c of r.want) r.spread = Math.max(r.spread, sqrt((c % C - r.mx) ** 2 + (((c / C) | 0) - r.my) ** 2));
      this.sid++; this.hn = 0; this.gs[goal] = 0; this.st[goal] = this.sid; this.par[goal] = 255; this.push(goal, 0); r.finished = false; const mk = this.mark ||= new Int32Array(this.n); for (const c of r.want) mk[c] = this.sid; return true;
    }
  }
  push(q, f) { const N = this.hN, F = this.hF; let i = ++this.hn; while (i > 1) { const p = i >> 1; if (F[p] <= f) break; F[i] = F[p]; N[i] = N[p]; i = p; } F[i] = f; N[i] = q; }
  pop() { const N = this.hN, F = this.hF, r = N[1], n = this.hn--, f = F[n], q = N[n]; let i = 1; const m = n - 1; while (true) { let c = i * 2; if (c > m) break; if (c < m && F[c + 1] < F[c]) c++; if (F[c] >= f) break; F[i] = F[c]; N[i] = N[c]; i = c; } F[i] = f; N[i] = q; return r; }
  run(r, budget) {
    const { C, gs, st, par, closed, sid } = this, E = this.edge[r.kind], K = this.cost[r.kind], T = this.tr, D = r.danger, inf = r.kind === INF, H1 = inf && !r.flat ? this.hop : null, H2 = this.hi, mark = this.mark, off = this.off ||= DX.map((x, d) => x + DY[d] * C), mx = r.mx, my = r.my, spread = r.spread, hk = r.kind === WHL ? 14.5 : 15.2; let n = 0;
    while (n < budget) {
      if (!this.hn) { r.finished = true; break; } const q = this.pop(); if (closed[q] === sid) continue; closed[q] = sid; n++; if (mark[q] === sid && --r.left <= 0) { r.finished = true; break; }
      const m = E[q], h = H1 !== null && m !== 255 ? H1[q] | H2[q] : 0, g = gs[q], kq = K[q], tq = inf ? T[q] : 0, c0 = kq + (D !== null ? D[q] : 0); for (let d = 0; d < 8; d++) { if (((m | h) >> d & 1) === 0) continue; const p = q + off[d]; if (closed[p] === sid) continue; const kp = K[p]; let w = (c0 + kp + (D !== null ? D[p] : 0)) * .5 * DL[d]; if (inf) { if ((kp === 15) !== (kq === 15)) w += 14; if (tq >> d & 1) w *= .82; if ((m >> d & 1) === 0) w += H1[q] >> d & 1 ? LOW : HIGH; } const v = g + w; if (st[p] !== sid || v < gs[p]) { st[p] = sid; gs[p] = v; par[p] = (d + 4) & 7; const px = p % C, x = Math.abs(px - mx), y = Math.abs((p - px) / C - my), dd = (x > y ? x + y * .4142 : y + x * .4142) - spread; this.push(p, dd > 0 ? v + dd * hk : v); } }
    }
    return n || 1;
  }
  collect(r) { const { C, closed, sid, par } = this; r.sc.forEach((c, i) => { if (r.L[i] || r.to[i] !== r.goal || closed[c] !== sid) return; const P = r.L[i] = []; let q = c, n = 0; while (n++ < this.n) { P.push(q); const d = par[q]; if (d === 255) break; q += DX[d] + DY[d] * C; } }); }
  finish(r) { const W = { r, L: r.L, P: [] }; return r.owner?.isSquad ? W : r.L.map((_, i) => this.way(W, i)); }
  // The ways of a squad W = { r: request, L: the cells each man passes or null, P: ways }: the corners are worked out for a man only when somebody asks for his way. Most men of a squad never need it, they walk beside the common one (forms.js)
  has(W, i) { return !!W.L[i]; }
  way(W, i) { const r = W.r; return W.L[i] ? W.P[i] ||= this.pull(W.L[i], r.kind, r.starts[i][0], r.starts[i][1], r.gx, r.gy, r.to[i]) : null; }
  // String pulling: keeps only the corners. Trench stretches keep all their points so that men stay below ground.
  pull(P, kind, sx, sy, gx, gy, goal) {
    const pts = [], n = P.length, inT = i => kind === INF && i >= 0 && i < n - 1 && P[i] !== undefined && this.isTr(P[i], P[i + 1]), out = []; for (let i = 0; i < n; i++) pts.push(this.pt(P[i], kind)); if (this.cell(gx, gy) === goal || this.clearLine(...pts[n - 1], gx, gy, kind)) pts.push([gx, gy]);
    let x = sx, y = sy, i = 0; const m = pts.length, J = []; while (i < m) { let j = i; if (!inT(i - 1) && !inT(i)) { const lim = Math.min(m - 1, i + 26); for (let k = i + 1; k <= lim; k++) { if (inT(k - 1)) { if (this.clearLine(x, y, pts[k][0], pts[k][1], kind)) j = k; break; } if (this.clearLine(x, y, pts[k][0], pts[k][1], kind) && this.cheap(P, i, k, kind)) j = k; } } out.push(pts[j][0], pts[j][1]); J.push(inT(j - 1) || inT(j) ? -1 : j); x = pts[j][0]; y = pts[j][1]; i = j + 1; } if (kind !== INF || J.length < 2) return out;
    // Second pass for men: over open ground straight on, the first one looks only sixty metres ahead and leaves a kink there
    const o2 = []; let c = 0; x = sx; y = sy; for (let a = 0; a < J.length;) { let b = a; if (J[a] >= 0 && c >= 0) for (let k = a + 1; k < J.length && k < a + 12 && J[k] >= 0; k++) if (this.clearLine(x, y, out[k * 2], out[k * 2 + 1], kind) && this.cheap(P, c, J[k], kind)) b = k; x = out[b * 2]; y = out[b * 2 + 1]; c = J[b]; o2.push(x, y); a = b + 1; } return o2;
  }
  // Cutting a corner must not leave a road or enter wire: compare the cost of the cells on both ways roughly.
  cheap(P, i, k, kind) { if (kind === INF && k - i < 12) return true; const K = this.cost[kind], C = this.C, a = P[i], b = P[Math.min(k, P.length - 1)]; let s = 0; for (let q = i; q <= Math.min(k, P.length - 1); q++) s += K[P[q]]; const ax = a % C, ay = (a / C) | 0, bx = b % C, by = (b / C) | 0, n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) || 1; let l = 0; for (let q = 0; q <= n; q++) l += K[Math.round(ay + (by - ay) * q / n) * C + Math.round(ax + (bx - ax) * q / n)]; return l <= s * 1.04 + 6; }
  isTr(a, b) { const C = this.C, dx = b % C - a % C, dy = ((b / C) | 0) - ((a / C) | 0); for (let d = 0; d < 8; d++) if (DX[d] === dx && DY[d] === dy) return !!(this.tr[a] >> d & 1); return false; }
}
