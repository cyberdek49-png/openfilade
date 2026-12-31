// What a general knows: the lie of the land on a coarse grid (24 m cells), what his own side saw, where and when, how dangerous every cell is, where he lost people, and the ways that follow from it.
// Fair play: every enemy goes through w.knows(team, e) and is remembered at the last place where he was seen (e.kx, e.ky). Nothing else about the enemy is ever read. Structures carry their true position in kx, ky from birth, so they are only read while they are known.
//   G (land) = { n cells a side, c metres of a cell, X[k], Y[k] standing point per cell and kind of mover, ok[k], cost[k] (1 = easy ground), link[k] (bit per direction), cov 0..1 trees and houses, road 0..1, h height }   k = 0 men, 1 tracks, 2 wheels
//   this.mem Map id -> { id, k kind, c 'inf' | class of vehicle | 'str', x, y, t last seen, t0 first seen, n men seen, e men he reckons with (whoever sees three helmets over a trench knows that a squad has nine), in (men in a house), tr (men in a trench), b house, vx, vy, gone }
import { SQUADS } from '../sim/data/units.js';
import { clamp, len } from '../sim/gmath.js';
import { known, cars, works } from './today.js';
export const BLOCK = 10, DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];
// Fighting worth: [against men, reach, against vehicles, reach, against aircraft, reach]; squads per man, everything else per piece
export const PUNCH = {
  rifle: [1, 95, .32, 95, .08, 60], mg: [2.4, 165, .25, 100, .3, 110], at: [.8, 90, 3.2, 112, 0, 0], recon: [1.4, 150, 2, 300, .1, 60], engineer: [.6, 60, .5, 30, 0, 0], manpads: [.8, 60, .1, 20, 9, 300], mortar: [1.2, 60, .2, 30, 0, 0], sniper: [3.6, 250, .1, 10, 0, 0], atgm: [.8, 60, 5.4, 330, 1, 200], support: [.7, 80, .1, 20, 0, 0], sf: [2.4, 150, 1.6, 110, .1, 60], medevac: [0, 0, 0, 0, 0, 0], runner: [.4, 60, 0, 0, 0, 0], hqguard: [2.4, 165, 2.6, 110, 3, 300], outpostcrew: [1, 90, .1, 60, 0, 0], crew: [.2, 30, 0, 0, 0, 0],
  tank: [16, 150, 18, 264, .5, 80], ifv: [12, 145, 12, 225, 1.5, 110], apc: [6, 140, 3, 120, 1, 100], car: [5, 130, 2, 110, 1, 100], aa: [7, 150, 3, 120, 16, 290], art: [1, 40, 1, 40, 0, 0], heli: [14, 210, 16, 260, 5, 200], util: [0, 0, 0, 0, 0, 0], drone: [3, 25, 10, 25, 0, 0],
  outpost: [8, 210, 2, 160, .6, 140], bunker: [3, 95, .4, 80, 0, 0], pillbox: [5, 95, .6, 80, 0, 0], mgnest: [4, 200, .6, 120, .4, 120], tower: [4, 210, .6, 120, .5, 140], aagun: [2, 60, 1, 60, 18, 170], hq: [5, 165, 4, 110, 6, 260], fob: [2.5, 80, .6, 70, 0, 0], mines: [2, 6, 5, 6, 0, 0], wire: [.4, 5, 0, 0, 0, 0],
};
const NONE = [0, 0, 0, 0, 0, 0];
export const punch = m => PUNCH[m.c === 'inf' || m.c === 'str' ? m.k : m.c] || NONE;
export const hard = c => c === 'tank' || c === 'ifv' || c === 'apc' || c === 'aa';

// --- the land ----------------------------------------------------------------------------------------------------------
export function survey(w) {
  const m = w.map, nav = w.nav, g = w.grid, C = nav.C, n = Math.ceil(C / BLOCK), N = n * n, NC = m.size / C, F3 = () => [new Float32Array(N), new Float32Array(N), new Float32Array(N)], G = { n, c: NC * BLOCK, size: m.size, X: F3(), Y: F3(), ok: [new Uint8Array(N), new Uint8Array(N), new Uint8Array(N)], cost: F3(), link: [new Uint8Array(N), new Uint8Array(N), new Uint8Array(N)], cov: new Float32Array(N), road: new Float32Array(N), h: new Float32Array(N) }, main = [0, 1, 2].map(k => { const c = new Map(); let b = 0, bn = -1; for (const l of nav.comp[k]) if (l) c.set(l, (c.get(l) || 0) + 1); for (const [l, v] of c) if (v > bn) { bn = v; b = l; } return b; });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = j * n + i, x0 = i * BLOCK, y0 = j * BLOCK, x1 = Math.min(C, x0 + BLOCK), y1 = Math.min(C, y0 + BLOCK); let rd = 0, hd = 0, sm = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { if (m.roadD[(y * 2 + 1) * m.N2 + x * 2 + 1] < 128) rd++; for (const o of [0, 2]) { hd += (g.t[(y * 4 + o) * g.N + x * 4 + o] >> 8 & 255) / 255; sm++; } } const all = (x1 - x0) * (y1 - y0) || 1; G.road[q] = rd / all; G.cov[q] = clamp(hd / (sm || 1) * 1.6, 0, 1);
    for (let k = 0; k < 3; k++) { let b = -1, bs = -1e9, sum = 0, cnt = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const p = y * C + x; if (nav.rep[k][p] < 0 || nav.comp[k][p] !== main[k]) continue; cnt++; sum += nav.cost[k][p]; const dx = x + .5 - x0 - BLOCK / 2, dy = y + .5 - y0 - BLOCK / 2, on = k && m.roadD[(y * 2 + 1) * m.N2 + x * 2 + 1] < 128 ? 14 : 0, s = on - dx * dx - dy * dy; if (s > bs) { bs = s; b = p; } } const c = (i + .5) * G.c, d = (j + .5) * G.c; if (b >= 0) { const P = nav.pt(b, k); G.ok[k][q] = 1; G.X[k][q] = P[0]; G.Y[k][q] = P[1]; G.cost[k][q] = sum / cnt / 16 * (1 + .9 * (1 - cnt / all)); } else { G.X[k][q] = c; G.Y[k][q] = d; G.cost[k][q] = 9; } }
    G.h[q] = m.hAt(G.X[0][q], G.Y[0][q]);
  }
  // Which neighbours can really be reached? A straight walk, or a small search inside the two cells
  const seen = new Int32Array(nav.n); let sid = 0; const Q = new Int32Array(BLOCK * BLOCK * 2 + 8), D = [1, 1 + C, C, C - 1, -1, -1 - C, -C, 1 - C];
  const joined = (k, a, b) => { if (!G.ok[k][a] || !G.ok[k][b]) return false; if (nav.clearLine(G.X[k][a], G.Y[k][a], G.X[k][b], G.Y[k][b], k)) return true; const s = nav.cell(G.X[k][a], G.Y[k][a]), e = nav.cell(G.X[k][b], G.Y[k][b]), E = nav.edge[k]; let h = 0, t = 0; sid++; Q[t++] = s; seen[s] = sid; while (h < t) { const q = Q[h++], M = E[q]; if (q === e) return true; for (let d = 0; d < 8; d++) if (M >> d & 1) { const p = q + D[d]; if (seen[p] === sid) continue; const z = (((p / C) | 0) / BLOCK | 0) * n + ((p % C) / BLOCK | 0); if (z !== a && z !== b) continue; seen[p] = sid; Q[t++] = p; } } return false; };
  for (let k = 0; k < 3; k++) { const L = G.link[k], tie = (a, b, d) => { L[a] |= 1 << d; L[b] |= 1 << (d + 4 & 7); }; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * n + i; if (i + 1 < n && joined(k, q, q + 1)) tie(q, q + 1, 0); if (j + 1 < n && joined(k, q, q + n)) tie(q, q + n, 2); }
    for (let j = 0; j + 1 < n; j++) for (let i = 0; i < n; i++) { const q = j * n + i; if (i + 1 < n && (L[q] & 1 && L[q + 1] & 4 || L[q] & 4 && L[q + n] & 1)) tie(q, q + n + 1, 1); if (i > 0 && (L[q] & 16 && L[q - 1] & 4 || L[q] & 4 && L[q + n] & 16)) tie(q, q + n - 1, 3); } }
  return G;
}
// Scratch memory of the searches (not part of the state)
const TMP = { n: 0, a: null }, SC = { n: 0, g: null, f: null, h: null, k: null, b: null }; const scratch = n => { if (SC.n < n) { SC.n = n; SC.g = new Float32Array(n); SC.f = new Int32Array(n); SC.h = new Int32Array(n * 9); SC.k = new Float32Array(n * 9); SC.z = new Uint8Array(n); } return SC; };
// Cheapest ways from the sources to everywhere (goal < 0) or to one cell. add = extra cost per cell (Float32Array) or null. Leaves distances in SC.g and where it came from in SC.f
function spread(G, k, src, goal, add) {
  const { n } = G, N = n * n, S = scratch(N), g = S.g, f = S.f, H = S.h, K = S.k, Z = S.z, L = G.link[k], C = G.cost[k]; let m = 0; g.fill(1e9, 0, N); Z.fill(0, 0, N); const gx = goal >= 0 ? goal % n : 0, gy = goal >= 0 ? (goal / n) | 0 : 0, est = q => goal < 0 ? 0 : len(q % n - gx, ((q / n) | 0) - gy) * G.c * .8;
  const push = (q, v) => { let i = m++; while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= v) break; H[i] = H[p]; K[i] = K[p]; i = p; } H[i] = q; K[i] = v; }; for (const q of src) { g[q] = 0; f[q] = -1; push(q, est(q)); }
  while (m > 0) { const q = H[0]; m--; if (m > 0) { const lq = H[m], lv = K[m]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= m) break; if (c + 1 < m && K[c + 1] < K[c]) c++; if (K[c] >= lv) break; H[i] = H[c]; K[i] = K[c]; i = c; } H[i] = lq; K[i] = lv; } if (Z[q]) continue; Z[q] = 1; if (q === goal) break; const M = L[q]; for (let d = 0; d < 8; d++) if (M >> d & 1) { const p = q + DX[d] + DY[d] * n; if (Z[p]) continue; const v = g[q] + G.c * (d & 1 ? 1.414 : 1) * ((C[p] + C[q]) * .5 + (add ? (add[p] + add[q]) * .5 : 0)); if (v < g[p]) { g[p] = v; f[p] = q; push(p, v + est(p)); } } }
  return S;
}

export const KNOW = {
  cellAt(x, y) { const G = this.G, n = G.n; return clamp(Math.floor(y / G.c), 0, n - 1) * n + clamp(Math.floor(x / G.c), 0, n - 1); },
  // Nearest cell of the land where this kind of mover can stand
  spotAt(x, y, k = 0) { const G = this.G, n = G.n, q = this.cellAt(x, y); if (G.ok[k][q]) return q; let b = -1, bd = 1e9; const i = q % n, j = (q / n) | 0; for (let r = 1; r < 5 && b < 0; r++) for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const a = i + u, c = j + v; if (a < 0 || c < 0 || a >= n || c >= n) continue; const p = c * n + a; if (!G.ok[k][p]) continue; const d = len(G.X[k][p] - x, G.Y[k][p] - y); if (d < bd) { bd = d; b = p; } } return b; },
  // A way as a short list of corners (without the start), or null. add = extra cost per cell
  way(k, ax, ay, bx, by, add = null) {
    const G = this.G, a = this.spotAt(ax, ay, k), b = this.spotAt(bx, by, k); if (a < 0 || b < 0) return null; if (a === b) return [[bx, by]]; const S = spread(G, k, [a], b, add); if (S.g[b] > 1e8) return null; const P = []; for (let q = b; q >= 0; q = S.f[q]) P.push(q); P.reverse(); const pts = P.map((q, i) => i === 0 ? [ax, ay] : i === P.length - 1 ? [bx, by] : [G.X[k][q], G.Y[k][q]]), keep = new Uint8Array(pts.length); keep[pts.length - 1] = 1;
    const cut = (i, j) => { if (j - i < 2) return; const [x0, y0] = pts[i], dx = pts[j][0] - x0, dy = pts[j][1] - y0, l = len(dx, dy) || 1; let m = -1, md = 19; for (let c = i + 1; c < j; c++) { const d = Math.abs((pts[c][0] - x0) * dy - (pts[c][1] - y0) * dx) / l; if (d > md) { md = d; m = c; } } if (m > 0) { keep[m] = 1; cut(i, m); cut(m, j); } }; cut(0, pts.length - 1); const out = pts.filter((_, i) => keep[i]); out.L = S.g[b]; return out;
  },
  // Distances (metres of easy ground) from a list of points to every cell
  reachMap(k, from, add = null) { const src = from.map(p => this.spotAt(p[0], p[1], k)).filter(q => q >= 0); if (!src.length) return new Float32Array(this.G.n * this.G.n).fill(1e9); return spread(this.G, k, src, -1, add).g.slice(0, this.G.n * this.G.n); },

  // --- looking (twice a second) -------------------------------------------------------------------------------------
  look(w) {
    const T = this.team, t = w.tick, F = w.foes[T], M = this.mem, fog = w.rules.fog, X = e => fog ? e.kx[T] : e.x, Y = e => fog ? e.ky[T] : e.y;
    const put = a => { const o = M.get(a.id), dt = o ? (t - o.t) * .05 : 0; a.t = t; a.t0 = o && t - o.t < 400 ? o.t0 : t; if (o && dt > .2 && dt < 6) { a.vx = o.vx * .5 + (a.x - o.x) / dt * .5; a.vy = o.vy * .5 + (a.y - o.y) / dt * .5; } else { a.vx = o && dt <= .2 ? o.vx : 0; a.vy = o && dt <= .2 ? o.vy : 0; } if (a.c === 'inf') a.n = Math.max(a.n, o && t - o.nt < 500 ? o.n - (a.n < o.n ? (t - o.t) * .004 : 0) : 0); a.nt = o && a.n <= o.n && t - o.nt < 500 ? o.nt : t; if (a.c === 'inf') a.e = Math.max(a.n, o ? a.n + (o.e - a.n) * (a.in + a.tr ? .992 : .965) : (SQUADS[a.k]?.men || 5) * .72); a.gone = 0; M.set(a.id, a); };
    for (const [id, k, team, x, y, n, inside, tr, b] of known(w, T)) put({ id, k, c: 'inf', team, x: x / n, y: y / n, n, in: inside, tr, b, hp: undefined, dir: undefined, built: undefined, t, t0: t, nt: t, vx: 0, vy: 0, e: undefined, gone: 0, hunt: undefined });
    for (const v of cars(w, T)) put({ id: v.id, k: v.kind, c: v.def.cls2, team: v.team, x: X(v), y: Y(v), n: 1, in: undefined, tr: undefined, b: undefined, hp: Math.round(v.hp / v.def.hp * 4) / 4, dir: v.dir, built: undefined, t, t0: t, nt: t, vx: 0, vy: 0, e: undefined, gone: 0, hunt: undefined });
    for (const s of works(w, T)) { const o = M.get(s.id); if (o) { o.t = t; o.built = s.built >= 1 ? 1 : 0; o.team = s.team; } else M.set(s.id, { id: s.id, k: s.kind, c: 'str', team: s.team, x: s.x, y: s.y, n: 1, in: undefined, tr: undefined, b: undefined, hp: undefined, dir: s.dir, built: s.built >= 1 ? 1 : 0, t, t0: t, nt: t, vx: 0, vy: 0, e: undefined, gone: 0, hunt: undefined }); /* three sorts of enemies, one sort of object */ }
    let dr = 0, pl = 0; for (const a of F.air) if (w.knows(T, a)) { if (a.isPlane) pl++; else if (a.kind !== 'recon') dr++; } const I = this.intel, old = o => !o || t - o.t > 9000; if (old(I.fpv)) I.fpv = { n: 0, t, now: 0 }; I.fpv.now = dr; if (dr) { I.fpv.n = Math.max(I.fpv.n, dr); I.fpv.t = t; } if (old(I.plane)) I.plane = { n: 0, t, now: 0 }; I.plane.now = pl; if (pl) { I.plane.n = Math.max(I.plane.n, pl); I.plane.t = t; } this.planes = I.plane.n; // drones and jets in the air
    for (const m of M.values()) { // what is no longer where it was
      const a = t - m.t; if (a < 60) continue; if (m.c === 'str' && w.byId.get(m.id)?.team === T) { M.delete(m.id); continue; } if (m.c === 'str') { if (a > 100 && w.visible(T, m.x, m.y)) { const e = w.byId.get(m.id); if (!e || e.gone) M.delete(m.id); } continue; } if (!m.gone && w.visible(T, m.x, m.y)) { m.gone = 1; const e = w.byId.get(m.id); if (e && e.dead) M.delete(m.id); } if (a > (m.c === 'inf' ? 3600 : 7200)) M.delete(m.id); }
    for (const m of M.values()) { const k = m.c === 'inf' || m.c === 'str' ? m.k : m.c, o = this.intel[k]; if (!o || t - o.t > 9000) this.intel[k] = { n: 0, t, now: 0 }; this.intel[k].now = 0; } for (const m of M.values()) { const o = this.intel[m.c === 'inf' || m.c === 'str' ? m.k : m.c]; o.now += m.c === 'inf' ? m.n : 1; if (o.now >= o.n) { o.n = o.now; o.t = t; } }
  },
  // How much a remembered enemy still counts: fresh news fully, old news less, news that has not reached him yet not at all
  trust(w, m) { const a = w.tick - m.t; if (w.tick - m.t0 < this.S.react * 20) return 0; if (m.c === 'str') return m.built || m.k === 'silo' ? 1 : .4; if (m.gone) return a < 500 ? .35 : a < 1600 ? .15 : 0; return a < 300 ? 1 : a < 1800 ? 1 - .6 * (a - 300) / 1500 : a < 3600 ? .3 : .15; },
  // Known enemy strength around a place: w3 = 0 against men, 1 against vehicles, 2 against aircraft. dug = count trenches and houses as stronger
  foe(w, x, y, r, k = 0, dug = 1) { let s = 0; for (const m of this.mem.values()) { const dx = m.x - x, dy = m.y - y; if (dx > r || dx < -r || dy > r || dy < -r || dx * dx + dy * dy > r * r) continue; const p = punch(m)[k * 2]; if (!p) continue; s += p * (m.e || m.n) * this.trust(w, m) * (dug && m.c === 'inf' ? 1 + .55 * Math.min(1, (m.in + m.tr) / m.n) : 1) * (m.hp ? .4 + .6 * m.hp : 1); } return s; },
  foesAt(w, x, y, r, f = null) { const L = []; for (const m of this.mem.values()) if (!m.gone && len(m.x - x, m.y - y) < r && (!f || f(m)) && this.trust(w, m) > .25) L.push(m); return L; },

  // --- danger maps (every three seconds) ----------------------------------------------------------------------------
  chart(w) {
    const G = this.G, n = G.n, [A, B, D] = this.risk; A.fill(0); B.fill(0); D.fill(0); for (const m of this.mem.values()) { const u = this.trust(w, m); if (u <= .05) continue; const P = punch(m), q = m.c === 'inf' ? m.e : 1; for (let k = 0; k < 3; k++) { const s = P[k * 2] * q * u, R = P[k * 2 + 1]; if (s < .3 || !R) continue; const M = this.risk[k], i0 = clamp(Math.floor((m.x - R) / G.c), 0, n - 1), i1 = clamp(Math.floor((m.x + R) / G.c), 0, n - 1), j0 = clamp(Math.floor((m.y - R) / G.c), 0, n - 1), j1 = clamp(Math.floor((m.y + R) / G.c), 0, n - 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = len((i + .5) * G.c - m.x, (j + .5) * G.c - m.y); if (d < R) M[j * n + i] += s * (1.15 - d / R); } } }
    this.glance(w); for (let i = 0; i < this.loss.length; i++) this.loss[i] *= .988; // half of it is forgotten after three minutes
  },
  // Own people died here
  bleed(x, y, k) { const G = this.G, n = G.n, q = this.cellAt(x, y), i = q % n, j = (q / n) | 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const a = i + u, b = j + v; if (a >= 0 && b >= 0 && a < n && b < n) this.loss[b * n + a] += k * (u || v ? .4 : 1); } },
  danger(x, y, k = 0) { return this.risk[k][this.cellAt(x, y)]; },
  // Extra cost per cell for a way: known guns, places of old losses, less for cover. shy = how much it matters (0..2). Optional ring {x, y, r, a, w}: keep out of the circle except from direction a
  fear(k, shy = 1, ring = null) {
    const G = this.G, N = G.n * G.n, o = TMP.n === N ? TMP.a : (TMP.n = N, TMP.a = new Float32Array(N)), R = this.risk[k ? 1 : 0], L = this.loss; for (let q = 0; q < N; q++) o[q] = shy * (Math.min(6, R[q] * .16) + Math.min(5, L[q] * .55)) * (k ? 1 : 1 - .45 * G.cov[q]);
    if (ring) for (let q = 0; q < N; q++) { const dx = (q % G.n + .5) * G.c - ring.x, dy = (((q / G.n) | 0) + .5) * G.c - ring.y, d = len(dx, dy); if (d > ring.r) continue; const c = d > 1 ? (dx * ring.cx + dy * ring.cy) / d : 1; if (c < .72) o[q] += ring.w * (1.2 - d / ring.r); }
    for (const z of this.zone || []) { if (!z.foe || ring && len(ring.x - z.x, ring.y - z.y) < 40) continue; /* who owns a flag is known to everybody, and somebody will be there: nobody marches past it */ const n = G.n, r = 112, i0 = clamp(Math.floor((z.x - r) / G.c), 0, n - 1), i1 = clamp(Math.floor((z.x + r) / G.c), 0, n - 1), j0 = clamp(Math.floor((z.y - r) / G.c), 0, n - 1), j1 = clamp(Math.floor((z.y + r) / G.c), 0, n - 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = len((i + .5) * G.c - z.x, (j + .5) * G.c - z.y); if (d < r) o[j * n + i] += shy * 1.7 * (1.2 - d / r); } } return o;
  },
};
