// Dug earth: trenches (plank lip, boarded walls, dark floor with duckboards), thrown-up banks with loose clods, and shell holes.
// Everything is rebuilt in 24 m chunks from the simulation's distance field when digging or shelling changes it.
import * as THREE from 'three';
import { M } from '../art/mats.js';
import { TILE } from '../sim/mapgen.js';
import { noise } from '../sim/fmath.js';
import { tintFor } from './colour.js';
import { MODELS as KIT } from '../art/defence.js';

const Q = 40, SUB = 2, STEP = TILE / SUB; // tiles per chunk side; bank grid is 0.3 m
const h2 = (x, y, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// finished pieces of equipment that are copied into the trench mesh; built once per kind, seed and theme
const KITS = new Map(), kit = (id, seed, theme) => { const k = id + seed + theme; if (!KITS.has(k)) { let a = null; try { a = KIT[id]({ seed, theme, side: 'west' }).arrays(); } catch (e) { console.warn('trench kit', id, e.message); } KITS.set(k, a); } return KITS.get(k); };

class Buf { // growing vertex buffers
  constructor() { this.P = []; this.Nn = []; this.U = []; this.C = []; this.L = []; this.I = []; this.n = 0; }
  v(x, y, z, nx, ny, nz, u, w, lay, c, ao) { this.P.push(x, y, z); this.Nn.push(nx, ny, nz); this.U.push(u, w); this.C.push(c[0], c[1], c[2], ao); this.L.push(lay); return this.n++; }
  t(a, b, c) { this.I.push(a, b, c); }
  // copy of a finished model, standing at x, y, z and turned like everything else (clockwise from above); up = tilt of the ground is ignored
  model(a, x, y, z, dir, s = 1, t = [1, 1, 1]) {
    if (!a) return; const c = Math.cos(dir), d = Math.sin(dir), P = a.pos, N = a.nor, U = a.uv, C = a.col, L = a.lay, n = L.length, o = this.n; for (let i = 0; i < n; i++) { const px = P[i * 3] * s, py = P[i * 3 + 1] * s, pz = P[i * 3 + 2] * s, nx = N[i * 4] / 127, nz = N[i * 4 + 2] / 127; this.P.push(x + c * px - d * pz, y + py, z + d * px + c * pz); this.Nn.push(c * nx - d * nz, N[i * 4 + 1] / 127, d * nx + c * nz); this.U.push(U[i * 2], U[i * 2 + 1]); this.C.push(C[i * 4] / 127.5 * t[0], C[i * 4 + 1] / 127.5 * t[1], C[i * 4 + 2] / 127.5 * t[2], C[i * 4 + 3] / 255); this.L.push(L[i]); } this.n += n; for (const i of a.idx) this.I.push(o + i);
  }
  // sandbag lying along (dx, dz): pillow with rounded ends
  bag(x, y, z, dx, dz, l, w, h, lay, c, sag = 0) {
    const R = [], n = 8, sec = [[-.5, .30, .45], [-.42, .78, .85], [-.18, 1, 1], [.18, 1, 1], [.42, .78, .85], [.5, .30, .45]]; for (const [t, kw, kh] of sec) { const row = []; for (let i = 0; i < n; i++) { const a = i / n * 6.28318 + .39, ca = Math.cos(a), sa = Math.sin(a), sg = v => Math.sign(v) * Math.sqrt(Math.abs(v)), u = sg(ca) * w * .5 * kw, v = h * .5 + sg(sa) * h * .5 * kh - sag * h * .25 * (1 - 4 * t * t), nx = ca, ny = sa, e = Math.abs(t) > .4 ? t * 1.6 : 0; row.push(this.v(x + dx * t * l - dz * u, y + v, z + dz * t * l + dx * u, dx * e - dz * nx * .9, ny, dz * e + dx * nx * .9, t * l, a * .16, lay, c, .45 + .55 * Math.min(1, v / h + .15))); } R.push(row); }
    for (let k = 1; k < R.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.t(R[k - 1][i], R[k - 1][j], R[k][i]); this.t(R[k - 1][j], R[k][j], R[k][i]); } for (const [q, f] of [[0, 0], [R.length - 1, 1]]) for (let i = 2; i < n; i++) f ? this.t(R[q][0], R[q][i - 1], R[q][i]) : this.t(R[q][0], R[q][i], R[q][i - 1]);
  }
  // box from a to b (centre line of the top edge), half width along s, height h downwards
  bar(ax, ay, az, bx, by, bz, w, h, lay, c, ao, ao2 = ao) {
    let dx = bx - ax, dz = bz - az, dy = by - ay; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; let sx = -dz, sz = dx; const sl = Math.hypot(sx, sz); if (sl < .01) { sx = 1; sz = 0; } else { sx /= sl; sz /= sl; }
    const ux = dy * sz, uy = dz * sx - dx * sz, uz = -dy * sx, sg = uy < 0 ? -1 : 1, Ux = ux * sg, Uy = uy * sg, Uz = uz * sg; // up vector of the bar
    const o = Math.abs(ax * 7.31 + az * 3.17 + ay * 5.3) % 1; // timber: the grain runs along the bar, every bar shows another strip of the texture
    const f = (n, p, u0, u1, v1, A = ao, B = ao) => { const i = this.n; this.v(...p[0], ...n, o, u0 + o, lay, c, A); this.v(...p[1], ...n, o, u1 + o, lay, c, A); this.v(...p[2], ...n, o + v1, u1 + o, lay, c, B); this.v(...p[3], ...n, o + v1, u0 + o, lay, c, B); const a = p[0], b = p[1], d = p[3], e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], q = (e1[1] * e2[2] - e1[2] * e2[1]) * n[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * n[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * n[2]; if (q > 0) this.I.push(i, i + 1, i + 2, i, i + 2, i + 3); else this.I.push(i, i + 2, i + 1, i, i + 3, i + 2); };
    const P = (e, s, u) => [(e ? bx : ax) + sx * s * w - Ux * u * h, (e ? by : ay) - Uy * u * h, (e ? bz : az) + sz * s * w - Uz * u * h], k = l / 2.4;
    f([Ux, Uy, Uz], [P(0, -1, 0), P(1, -1, 0), P(1, 1, 0), P(0, 1, 0)], 0, k, w); f([sx, 0, sz], [P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1)], 0, k, h / 2.4, ao, ao2); f([-sx, 0, -sz], [P(0, -1, 0), P(1, -1, 0), P(1, -1, 1), P(0, -1, 1)], 0, k, h / 2.4, ao, ao2); f([-dx, -dy, -dz], [P(0, -1, 0), P(0, 1, 0), P(0, 1, 1), P(0, -1, 1)], 0, .06, h / 2.4, ao, ao2); f([dx, dy, dz], [P(1, -1, 0), P(1, 1, 0), P(1, 1, 1), P(1, -1, 1)], 0, .06, h / 2.4, ao, ao2);
  }
}

// How the parts look on screen in full sun; turned into tints for the material layers when the map is loaded.
const EARTH = {
  autumn: { bank: '#6c5b48', clod: ['#6c5b48', '#83705a', '#4a3d31'], lip: '#8d7859', wall: '#6f5b46', board: '#8f7c62', post: '#a08b69', rail: '#b9a583', floor: '#4b3e31', bag: '#b8a784' },
  winter: { bank: '#73665d', clod: ['#6f6259', '#8d8077', '#473d38'], lip: '#94806c', wall: '#766554', board: '#97836c', post: '#a68f72', rail: '#bdab95', floor: '#4d4238', bag: '#cdc1aa' },
  desert: { bank: '#a67c55', clod: ['#a67c55', '#c49a70', '#7d5a3e'], lip: '#c9a276', wall: '#ad865e', board: '#ab9170', post: '#b99f79', rail: '#d3ba94', floor: '#7d5f44', bag: '#d2b88d' },
};
EARTH.summer = EARTH.autumn;
const GEAR = { olive: '#5b6045', crate: '#a88d60', cable: '#23251d', steel: '#7c7a74', shaft: '#a9895f' }; // things soldiers bring along, the same everywhere
const LAYERS = { bank: M.spoil, clod: M.spoil, lip: M.spoil, wall: M.trench_wall, board: M.wood_old, post: M.wood_old, rail: M.wood_old, floor: M.spoil, bag: M.burlap, olive: M.metal_paint, crate: M.wood_new, cable: M.plastic, steel: M.metal_bare, shaft: M.wood_new };
// posts = distance between posts, plank = share of straight stretches that are boarded, rail/lone = share of stretches with a rail / of bare stretches with a post, bags = rows of sandbags on the edge
const BUILD = { 1: { posts: 1.35, plank: .72, rail: .85, lone: .35, bags: .22 }, 2: { posts: 1.5, plank: .45, rail: .55, lone: .3, bags: .05 }, 3: { posts: 2.4, plank: 0, rail: 0, lone: .15, bags: 0 }, 4: { posts: 1.3, plank: .85, rail: .9, lone: .4, bags: .3 }, 5: { posts: 1.4, plank: .8, rail: .6, lone: .4, bags: .1 }, 6: { posts: 2.6, plank: 0, rail: 0, lone: .1, bags: 0 } };

const TREAD = [0, 1, 0, 0, 1, 0, 0]; // by type number: these have a step to shoot from (same table as in sim/squad.js)

export class TrenchMesh {
  constructor(gfx, map, earth, terrain, marks = null) {
    this.g = gfx; this.marks = marks; this.map = map; this.e = earth; this.t = terrain; this.chunks = new Map(); this.queue = new Set(); this.mat = gfx.solid({ snow: 0 }); this.group = new THREE.Group(); gfx.scene.add(this.group); this.near = true;
    const T = { ...(EARTH[map.theme] || EARTH.autumn), ...GEAR }, c = (k, v) => tintFor(gfx, LAYERS[k], v, map.theme); this.col = {}; for (const k in T) this.col[k] = Array.isArray(T[k]) ? T[k].map(v => c(k, v)) : c(k, T[k]); this.holes = new Map();
    for (let b = 0; b < Math.ceil(earth.N / Q); b++) for (let a = 0; a < Math.ceil(earth.N / Q); a++) { let any = false; for (let j = b * Q; j < Math.min(earth.N, (b + 1) * Q) && !any; j++) for (let i = a * Q; i < Math.min(earth.N, (a + 1) * Q); i++) if (earth.sdf[j * earth.N + i] < 180 || earth.spoil[j * earth.N + i] > 40) { any = true; break; } if (any) this.queue.add(a + ',' + b); }
    this.all();
  }
  // The ground as it stands: a loaded battle has trenches, holes and burnt earth, but no list of what changed
  all() {
    const { e } = this, N = e.N; for (let b = 0; b < N; b += Q) for (let a = 0; a < N; a += Q) { const i1 = Math.min(N, a + Q) - 1, j1 = Math.min(N, b + Q) - 1; let any = this.cratersIn(a * TILE, b * TILE, (i1 + 1) * TILE, (j1 + 1) * TILE).length > 0; for (let j = b; j <= j1 && !any; j++) for (let q = j * N + a, z = j * N + i1; q <= z; q++) if (e.sdf[q] < 255 || e.spoil[q] || e.burnt[q] || e.worn[q]) { any = true; break; } if (any) this.paint(a, b, i1, j1); }
    this.t.flush();
  }
  // Takes over changed areas from the simulation: updates the ground texture and queues chunks.
  sync(max = 4) {
    const { e, t } = this, N = e.N; if (this.seen !== e.craters.length || this.hits !== (this.hits = e.craters.reduce((a, c) => a + c[3], 0))) { this.seen = e.craters.length; this.holesOf = null; }
    for (const [i0, j0, i1, j1] of e.changes) { this.paint(i0, j0, i1, j1); for (let b = Math.floor((j0 - 1) / Q); b <= Math.floor((j1 + 1) / Q); b++) for (let a = Math.floor((i0 - 1) / Q); a <= Math.floor((i1 + 1) / Q); a++) this.queue.add(a + ',' + b); }
    e.changes.length = 0; t.flush(); this.marks?.craters(e.craters); let n = 0; for (const k of this.queue) { if (n++ >= max) break; this.queue.delete(k); const [a, b] = k.split(',').map(Number); this.build(a, b, k); } return this.queue.size;
  }
  cratersIn(x0, z0, x1, z1) { const o = []; for (const c of this.e.craters) if (c[0] + c[2] * 2.2 > x0 && c[0] - c[2] * 2.2 < x1 && c[1] + c[2] * 2.2 > z0 && c[1] - c[2] * 2.2 < z1) o.push(c); return o; }
  // ground texture: distance to the wall (shell holes cut the ground open too), soil, burnt, trampled
  paint(i0, j0, i1, j1) {
    const { e, t } = this, N = e.N, C = this.cratersIn(i0 * TILE, j0 * TILE, (i1 + 1) * TILE, (j1 + 1) * TILE);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * N + i; let s = e.sdf[q]; if (s > 128) for (const c of C) { const v = 128 + (Math.hypot((i + .5) * TILE - c[0], (j + .5) * TILE - c[1]) - c[2] * 1.03) * 50; if (v < s) s = Math.max(0, v); } t.dyn.put(i, j, s, e.spoil[q], e.burnt[q], e.worn[q]); } t.dirty(i0, j0, i1, j1);
  }
  // how much is drawn: loose clods and duckboards only when they can be seen
  setView(span) { const near = span < 95; if (near === this.near) return; this.near = near; for (const m of this.chunks.values()) m.geometry.setDrawRange(0, near ? Infinity : m.userData.far); }
  build(ca, cb, key = ca + ',' + cb) {
    const { e, map, col } = this, N = e.N, old = this.chunks.get(key); if (old) { this.group.remove(old); this.g.uncast(old); old.geometry.dispose(); this.chunks.delete(key); } if (ca < 0 || cb < 0) return;
    const B = new Buf(), at = (i, j) => i < 0 || j < 0 || i >= N || j >= N ? 127 : e.sdf[j * N + i] - 128, sp = (i, j) => i < 0 || j < 0 || i >= N || j >= N ? 0 : e.spoil[j * N + i] / 255, x00 = ca * Q * TILE, z00 = cb * Q * TILE;
    const bil = (f, x, z) => { const u = x / TILE - .5, w = z / TILE - .5, i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j; return (f(i, j) * (1 - a) + f(i + 1, j) * a) * (1 - b) + (f(i, j + 1) * (1 - a) + f(i + 1, j + 1) * a) * b; }, D = (x, z) => bil(at, x, z) * .02;
    const grad = (x, z) => { const h = .22, gx = D(x + h, z) - D(x - h, z), gz = D(x, z + h) - D(x, z - h), l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; }, depAt = (x, z) => { const i = Math.floor(x / TILE), j = Math.floor(z / TILE); let d = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = i + a, q = j + b; if (p >= 0 && q >= 0 && p < N && q < N && e.sdf[q * N + p] < 150) d = Math.max(d, e.dep[q * N + p] * .02); } return d || .4; };
    const typAt = (x, z) => { const i = Math.floor(x / TILE), j = Math.floor(z / TILE); return i >= 0 && j >= 0 && i < N && j < N ? e.typ[j * N + i] : 0; };
    const segs = [], pt = new Map(), nx = new Map(); let any = false;
    // 1. floor, and the contour of the walls
    for (let j = cb * Q; j < (cb + 1) * Q; j++) for (let i = ca * Q; i < (ca + 1) * Q; i++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); if (a >= 0 && b >= 0 && c >= 0 && d >= 0) continue; any = true; const x0 = (i + .5) * TILE, z0 = (j + .5) * TILE, K = [[0, 0, a], [1, 0, b], [1, 1, c], [0, 1, d]], poly = [], cr = [];
      for (let k = 0; k < 4; k++) { const p = K[k], q = K[(k + 1) & 3]; if (p[2] < 0) poly.push([p[0], p[1], p[2]]); if ((p[2] < 0) !== (q[2] < 0)) { const t = p[2] / (p[2] - q[2]), r = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 0]; poly.push(r); const id = k === 0 ? `h${i},${j}` : k === 1 ? `v${i + 1},${j}` : k === 2 ? `h${i},${j + 1}` : `v${i},${j}`; pt.set(id, [x0 + r[0] * TILE, z0 + r[1] * TILE]); cr.push([id, p[2] < 0]); } }
      const f = poly.map(([u, w, s]) => { const x = x0 + u * TILE, z = z0 + w * TILE; return B.v(x, map.hAt(x, z) - depAt(x, z) + (noise(x * 1.7, z * 1.7, 11) - .5) * .09, z, 0, 1, 0, x / 3, z / 3, M.spoil, col.floor, .20 + .16 * Math.min(1, -s * .02 / .6)); }); for (let k = 1; k < f.length - 1; k++) B.t(f[0], f[k + 1], f[k]);
      // contour pieces run with the inside on their left; two pieces in saddle cells
      for (let k = 0; k < cr.length; k++) if (cr[k][1]) { const o = cr[(k + 1) % cr.length]; if (!o[1]) segs.push([cr[k][0], o[0]]); }
    }
    // 2. chain the contour pieces into lines
    const from = new Map(), into = new Set(); for (const s of segs) { from.set(s[0], s[1]); into.add(s[1]); } const lines = []; const walk = id => { const L = [id]; let c = id; while (from.has(c)) { const n = from.get(c); from.delete(c); L.push(n); if (n === id) return [L, true]; c = n; } return [L, false]; }; for (const s of segs) if (!into.has(s[0]) && from.has(s[0])) lines.push(walk(s[0])); for (const s of segs) if (from.has(s[0])) lines.push(walk(s[0])); void nx;
    const later = []; for (const [ids, closed] of lines) this.wall(B, ids.map(k => pt.get(k)), closed, { D, grad, depAt, typAt, later });
    const CR = this.cratersIn(x00, z00, x00 + Q * TILE, z00 + Q * TILE), mine = c => c[0] >= x00 && c[0] < x00 + Q * TILE && c[1] >= z00 && c[1] < z00 + Q * TILE; const HB = { P: [], Nn: [], D: [], O: [], I: [], n: 0 }; for (const c of CR) if (mine(c)) this.crater(HB, c); this.holesMesh(HB, key);
    const far = B.I.length; for (const f of later) f();
    // 3. loose clods on the thrown-up earth and around shell holes (only drawn near); the flat part of it is painted by the ground shader
    const inHole = (x, z) => { for (const c of CR) if (Math.hypot(x - c[0], z - c[1]) < c[2] * 1.3) return true; return false; };
    for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const gi = ca * Q + i, gj = cb * Q + j, s = sp(gi, gj); if (s < .1) continue; for (let k = 0; k < 4; k++) { if (h2(gi, gj, 3 + k) > s * .62) continue; const x = x00 + (i + h2(gi, gj, 10 + k)) * TILE, z = z00 + (j + h2(gi, gj, 20 + k)) * TILE; if (D(x, z) < .12 || inHole(x, z)) continue; const u = h2(gi, gj, 30 + k); this.clod(B, x, map.hAt(x, z), z, .022 + .085 * u * u * u + .02 * s, h2(gi, gj, 40 + k)); } }
    for (const c of CR) if (mine(c)) for (let k = 0, n = Math.min(70, 14 + c[2] * 16); k < n; k++) { const q = h2(Math.round(c[0] * 9) + k, Math.round(c[1] * 9), 81), a = q * 40, l = c[2] * (1.05 + 1.5 * Math.pow(h2(k, Math.round(c[0] * 7), 83), 1.6)), x = c[0] + Math.cos(a) * l, z = c[1] + Math.sin(a) * l, u = h2(k, Math.round(c[1] * 7), 85); if (D(x, z) > .15) this.clod(B, x, map.hAt(x, z), z, .02 + .10 * u * u * u + .012 * c[2], q); }
    for (const [ids, closed] of lines) this.boards(B, ids.map(k => pt.get(k)), closed, { D, grad, depAt, typAt });
    if (!B.I.length) return; const n = B.n, nor = new Int8Array(n * 4), cl = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { nor[i * 4 + k] = B.Nn[i * 3 + k] * 127; cl[i * 4 + k] = Math.max(0, Math.min(255, B.C[i * 4 + k] * 127.5)); } cl[i * 4 + 3] = Math.max(0, Math.min(255, B.C[i * 4 + 3] * 255)); }
    const geo = this.g.geometry({ pos: new Float32Array(B.P), nor, uv: new Float32Array(B.U), col: cl, lay: new Uint8Array(B.L), idx: n > 65535 ? new Uint32Array(B.I) : new Uint16Array(B.I) }), m = new THREE.Mesh(geo, this.mat); m.matrixAutoUpdate = false; m.userData.far = far; if (!this.near) geo.setDrawRange(0, far); this.group.add(m); this.g.cast(m); this.chunks.set(key, m); void any;
  }
  // Rounds the marching-squares contour a little and puts the points back on the exact edge.
  smooth(P, closed, F) {
    let R = P; if (P.length > 2) { R = []; const n = P.length, m = closed ? n - 1 : n - 1; if (!closed) R.push(P[0]); for (let i = 0; i < m; i++) { const a = P[i], b = P[i + 1]; if (closed || i > 0) R.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25]); if (closed || i < m - 1) R.push([a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } if (!closed) R.push(P[n - 1]); else R.push(R[0]); }
    return R.map((p, i) => { if (!closed && (i === 0 || i === R.length - 1)) return p; const g = F.grad(p[0], p[1]), d = F.D(p[0], p[1]); return [p[0] - g[0] * d, p[1] - g[1] * d]; });
  }
  wall(B, P, closed, F) {
    const { map, col } = this, R = this.smooth(P, closed, F), n = R.length; if (n < 2) return; const S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1])); const T = S[n - 1];
    const mp = R[n >> 1], mg = F.grad(mp[0], mp[1]), ty = F.typAt(mp[0] - mg[0] * .4, mp[1] - mg[1] * .4) || 1, K = BUILD[ty] || BUILD[1], row = [];
    // cut earth from the edge down to the floor, with a thin rim of loose earth on top
    for (let i = 0; i < n; i++) {
      const [x, z] = R[i], g = F.grad(x, z), gy = map.hAt(x, z), d = F.depAt(x - g[0] * .3, z - g[1] * .3), u = S[i] / 3, q = noise(x * 1.9, z * 1.9, 57), rim = .018 + .022 * q, wd = .08 + .12 * noise(x * 1.1, z * 1.1, 59), bul = (noise(x * .9, z * .9, 63) - .5) * .10, o = [-g[0], -g[1]], lt = .88 + .24 * q, L = col.lip.map(v => v * lt), W = col.wall.map(v => v * (.92 + .16 * noise(x * .7, z * .7, 65)));
      const cr = (noise(x * 5.3, z * 5.3, 67) - .5) * .07, cr2 = (noise(x * 4.1, z * 4.1, 69) - .5) * .06; // crumbled edge
      row.push([
        B.v(x + g[0] * wd, gy - .012, z + g[1] * wd, g[0] * .3, .95, g[1] * .3, (x + g[0] * wd) / 3, (z + g[1] * wd) / 3, M.spoil, L, 1), B.v(x + g[0] * (.012 + cr), gy + rim, z + g[1] * (.012 + cr), o[0] * .25, .97, o[1] * .25, (x + g[0] * (.012 + cr)) / 3, (z + g[1] * (.012 + cr)) / 3, M.spoil, L, 1),
        B.v(x + g[0] * (.012 + cr), gy + rim, z + g[1] * (.012 + cr), o[0] * .7, .7, o[1] * .7, u, 0, M.spoil, L, 1), B.v(x - g[0] * (.045 - cr2), gy - .19 - cr2, z - g[1] * (.045 - cr2), o[0], .15, o[1], u, .20 / 3, M.spoil, W, .84),
        B.v(x - g[0] * (.045 - cr2), gy - .19 - cr2, z - g[1] * (.045 - cr2), o[0], .12, o[1], u, .24, M.trench_wall, W, .84), B.v(x - g[0] * (.06 + bul), gy - d * .5, z - g[1] * (.06 + bul), o[0], .05, o[1], u, .24 + (d * .5 - .19) / 3, M.trench_wall, W, .55), B.v(x - g[0] * .15, gy - d - .06, z - g[1] * .15, o[0], .12, o[1], u, .24 + (d - .19) / 3, M.trench_wall, W, .14)]);
      if (i) { const A = row[i - 1], C = row[i]; for (const k of [0, 2, 4, 5]) { B.t(A[k], C[k + 1], C[k]); B.t(A[k], A[k + 1], C[k + 1]); } }
    }
    // posts at regular steps; straight stretches between them carry boards, a rail along the top, sometimes sandbags
    const at = s => { let i = 1; while (i < n - 1 && S[i] < s) i++; const t = Math.max(0, Math.min(1, (s - S[i - 1]) / (S[i] - S[i - 1] || 1))), x = R[i - 1][0] + (R[i][0] - R[i - 1][0]) * t, z = R[i - 1][1] + (R[i][1] - R[i - 1][1]) * t, g = F.grad(x, z); return { x, z, g, y: map.hAt(x, z), d: F.depAt(x - g[0] * .3, z - g[1] * .3) }; };
    const m = Math.max(1, Math.round(T / K.posts)), Pk = Array.from({ length: m + 1 }, (_, k) => at(T * k / m)), key = Math.round(R[0][0] * 3) * 31 + Math.round(R[0][1] * 3), stood = new Uint8Array(m + 1), h = (k, q) => h2(key, k, q), g0 = F.grad(mp[0], mp[1]), lined = (ty === 1 || ty === 2) && g0[0] + g0[1] * .37 >= 0 && h2(key, 1, 91) < .75; // a telephone cable runs along one side
    for (let k = 0; k < m; k++) {
      const a = Pk[k], b = Pk[k + 1], c = at(T * (k + .5) / m), bow = Math.hypot((a.x + b.x) / 2 - c.x, (a.z + b.z) / 2 - c.z), turn = a.g[0] * b.g[0] + a.g[1] * b.g[1], straight = bow < .14 && turn > .84, bend = !straight && bow < .42 && turn > .1, off = .085, dep = Math.min(a.d, b.d, c.d), planked = (straight || bend) && h2(key, k >> 2, 5) < K.plank && dep > .8, legs = bow < .07 ? [[a, b]] : bow < .30 ? [[a, c], [c, b]] : [[a, at(T * (k + .25) / m)], [at(T * (k + .25) / m), c], [c, at(T * (k + .75) / m)], [at(T * (k + .75) / m), b]]; // a bend is boarded in two pieces
      for (const [e0, [p, q]] of legs.entries()) {
        const px = p.x - p.g[0] * off, pz = p.z - p.g[1] * off, qx = q.x - q.g[0] * off, qz = q.z - q.g[1] * off, kk = k * 7 + e0 * 3;
        if (planked) { stood[k] = stood[k + 1] = 1; const cnt = Math.min(7, Math.floor((dep - (TREAD[ty] && dep > 1 ? .5 : .30)) / .155)); for (let r = 0; r < cnt; r++) { if (h(kk * 9 + r, 19) < .04) continue; const y = -.25 - r * .155 + (h(kk + r, 21) - .5) * .02, lt = .80 + .36 * h(kk * 3 + r, 23), ao = Math.max(.24, .98 - r * .13), e = (h(kk + r, 25) - .5) * .02; B.bar(px, p.y + y + e, pz, qx, q.y + y - e, qz, .016, .130, M.wood_old, col.board.map(v => v * lt), ao, ao * .72); } }
        if ((planked && h(k, 31) < K.rail) || (straight && h(k, 33) < K.rail * .25)) { stood[k] = stood[k + 1] = 1; const y = .015 + .03 * h(k, 35); B.bar(p.x - p.g[0] * .02, p.y + y + .045, p.z - p.g[1] * .02, q.x - q.g[0] * .02, q.y + y + .045, q.z - q.g[1] * .02, .036, .07, M.wood_old, col.rail, 1, .7); }
        if (TREAD[ty] && dep > .95) this.bench(B, p, q, F, (r, v) => h(kk + r, v));
        if (lined && (straight || bend) && dep > 1) { const y = -.33 + .05 * (h(k, 91) - .5), mx = (px + qx) / 2, mz = (pz + qz) / 2, my = (p.y + q.y) / 2 + y - .035, i = .035; B.bar(px - p.g[0] * i, p.y + y, pz - p.g[1] * i, mx - p.g[0] * i, my, mz - p.g[1] * i, .007, .014, M.plastic, col.cable, .9); B.bar(mx - p.g[0] * i, my, mz - p.g[1] * i, qx - q.g[0] * i, q.y + y, qz - q.g[1] * i, .007, .014, M.plastic, col.cable, .9); }
      }
      if (bend && planked) { const p = c, o = .135, px = p.x - p.g[0] * o, pz = p.z - p.g[1] * o; this.post(B, px, p.y + .05 + .2 * h(k, 53) * h(k, 58), pz, px, p.y - p.d - .05, pz, .042, -p.g[1], p.g[0], col.post); }
      if (straight && dep > 1.1 && h(k, 81) < (ty === 2 ? .10 : ty === 1 ? .05 : 0)) F.later.push(() => this.ladder(B, c, (r, v) => h(k * 3 + r, v))); if (straight && ty < 3 && h(k, 83) < .13) F.later.push(() => this.things(B, a, b, (r, v) => h(k * 5 + r, v)));
      if (straight && h(k, 41) < K.bags) { const cnt = 2 + (h(k, 43) * 2 | 0), dx = (b.x - a.x), dz = (b.z - a.z), l = Math.hypot(dx, dz) || 1; for (let q = 0; q < cnt; q++) { const t = (q + .5) / cnt, o = .24 + .05 * h(k * 5 + q, 45); B.bag(a.x + dx * t + a.g[0] * o, map.hAt(a.x, a.z) - .015, a.z + dz * t + a.g[1] * o, dx / l, dz / l, .54, .30, .19, M.burlap, col.bag.map(v => v * (.92 + .14 * h(k * 5 + q, 47))), .5); } }
    }
    for (let k = 0; k <= m; k++) { if (closed && k === m) continue; if (!stood[k] && h(k, 51) > K.lone) continue; const p = Pk[k], w = .042, o = .135, px = p.x - p.g[0] * o, pz = p.z - p.g[1] * o, up = .06 + .26 * h(k, 53) * h(k, 55), lx = (h(k, 57) - .5) * .06, lz = (h(k, 59) - .5) * .06, tx = -p.g[1], tz = p.g[0]; this.post(B, px + lx, p.y + up, pz + lz, px, p.y - p.d - .05, pz, w, tx, tz, col.post.map(v => v * (.88 + .24 * h(k, 61)))); }
  }
  // Fire step: a boarded bench along the wall. Its top lies exactly where sim/soldier.js lets a man stand (.42 m above the floor).
  bench(B, p, q, F, h) {
    if (F.D(p.x - p.g[0] * .62, p.z - p.g[1] * .62) > -.40 || F.D(q.x - q.g[0] * .62, q.z - q.g[1] * .62) > -.40) return; const { col } = this, W = .50, yp = p.y - p.d + .42, yq = q.y - q.d + .42, P = (o, y) => [p.x - p.g[0] * o, yp + y, p.z - p.g[1] * o], R = (o, y) => [q.x - q.g[0] * o, yq + y, q.z - q.g[1] * o], bar = (o, y, w, t, lt, ao, ao2, j = 0) => { const a = P(o, y + j), b = R(o, y - j); B.bar(a[0], a[1], a[2], b[0], b[1], b[2], w, t, M.wood_old, col.board.map(v => v * lt), ao, ao2 ?? ao); };
    const f = col.floor, quad = (a, b, c, d, n, x, y) => { const i = B.n; for (const [v, u, w, ao] of [[a, 0, 0, x], [b, .4, 0, x], [c, .4, .16, y], [d, 0, .16, y]]) B.v(...v, ...n, v[0] / 3 + u * 0, v[2] / 3 + w, M.spoil, f, ao); B.t(i, i + 2, i + 1); B.t(i, i + 3, i + 2); B.t(i, i + 1, i + 2); B.t(i, i + 2, i + 3); };
    quad(P(.06, -.05), R(.06, -.05), R(W - .012, -.05), P(W - .012, -.05), [0, 1, 0], .30, .34); quad(P(W - .012, -.04), R(W - .012, -.04), R(W - .012, -.46), P(W - .012, -.46), [-p.g[0], .1, -p.g[1]], .3, .1);
    for (const [r, o] of [[0, .165], [1, .375]]) if (h(r, 111) > .05) bar(o + (h(r, 113) - .5) * .02, 0, .098, .038, .86 + .34 * h(r, 115), .62 - .10 * r, .4, (h(r, 117) - .5) * .014); for (let r = 0; r < 2; r++) if (h(r, 119) > .08) bar(W, -.045 - r * .165, .016, .15, .74 + .3 * h(r, 121), .46 - .16 * r, .34 - .14 * r, (h(r, 123) - .5) * .02);
    const s = P(W + .035, .03 + .05 * h(2, 125)); this.post(B, s[0], s[1], s[2], s[0], yp - .44, s[2], .028, -p.g[1], p.g[0], col.post.map(v => v * .8));
  }
  // A timber ladder: foot on the floor, top leaning against the edge
  ladder(B, c, h) { const a = kit('trench_ladder', 1 + (h(0, 131) * 3 | 0), this.map.theme); if (!a) return; if (!this.lean) { let zt = 0, zb = 0, nt = 0, nb = 0, top = 0; for (let i = 0; i < a.pos.length; i += 3) { top = Math.max(top, a.pos[i + 1]); } for (let i = 0; i < a.pos.length; i += 3) { if (a.pos[i + 1] > top * .85) { zt += a.pos[i + 2]; nt++; } else if (a.pos[i + 1] < top * .15) { zb += a.pos[i + 2]; nb++; } } this.lean = [zt / nt, zb / nb]; } const [zt, zb] = this.lean, s = zt < zb ? 1 : -1, dir = Math.atan2(c.g[1], c.g[0]) + (s > 0 ? Math.PI / 2 : -Math.PI / 2), o = -.06 - Math.abs(zt) * 0, x = c.x + c.g[0] * (o + s * zt), z = c.z + c.g[1] * (o + s * zt); B.model(a, x, c.y - c.d, z, dir, 1, [.80, .97, 1.35]); }
  // What lies about beside a trench: ammunition boxes and tins, jerrycans, a spade stuck in the earth
  things(B, a, b, h) {
    const { map, col } = this, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, tx = dx / l, tz = dz / l, gx = (a.g[0] + b.g[0]) / 2, gz = (a.g[1] + b.g[1]) / 2, along = Math.atan2(tz, tx), spot = (t, o) => { const x = a.x + dx * t + gx * o, z = a.z + dz * t + gz * o; return [x, map.hAt(x, z), z]; }, k = h(0, 141), sd = 1 + (h(4, 143) * 3 | 0), put = (id, t, o, turn, seed = sd) => { const [x, y, z] = spot(t, o); B.model(kit(id, seed, map.theme), x, y - .015, z, along + turn); };
    if (k < .24) { put('ammo_crate', .3, .60, (h(1, 145) - .5) * .5); if (h(2, 145) < .6) put('ammo_crate', .95, .66, .2 + (h(3, 145) - .5) * 1.2, sd % 3 + 1); }
    else if (k < .36) put('ammo_crate_open', .5, .78, (h(1, 147) - .5) * .6 + (h(2, 147) < .5 ? 3.14 : 0));
    else if (k < .48) put('jerrycans', .5, .72, (h(1, 149) - .5) * .7);
    else if (k < .78) for (let i = 0, n = 2 + (h(1, 153) * 3 | 0); i < n; i++) { const [x, y, z] = spot(.12 + i * .19, .32 + .26 * h(i, 155)), t = .80 + .36 * h(i, 157), r = along + (h(i, 159) - .5) * 1.7, stack = i === 1 && h(1, 160) < .35; this.tin(B, x, y - .008, z, r, col.olive.map(v => v * t)); if (stack) this.tin(B, x + .02, y + .185, z - .01, r + .3, col.olive.map(v => v * t * 1.06)); }
    else if (k < .90) { const [x, y, z] = spot(.4, .45), lean = (h(2, 161) - .5) * .5, X = x + gx * lean, Z = z + gz * lean, q = .045; B.bar(X, y + .93, Z, x, y + .10, z, .016, .032, M.wood_new, col.shaft, 1); B.bar(X - tx * .075, y + .955, Z - tz * .075, X + tx * .075, y + .955, Z + tz * .075, .016, .03, M.wood_new, col.shaft, 1); B.bar(x - gx * .01, y + .22, z - gz * .01, x, y + .06, z, .021, .03, M.metal_bare, col.steel, 1); B.bar(x - tx * .1, y + .12, z - tz * .1, x + tx * .1, y + .12, z + tz * .1, .005, .15, M.metal_bare, col.steel, 1, .6); for (const s of [-1, 1]) B.bar(x + tx * s * .055 - tx * q, y + .128, z + tz * s * .055 - tz * q, x + tx * s * .055 + tx * q, y + .128, z + tz * s * .055 + tz * q, .013, .012, M.metal_bare, col.steel, 1); }
    else put('med_crate', .5, .62, (h(1, 165) - .5) * .8);
  }
  // Steel ammunition tin with overhanging lid, clasp, folded handle and pressed ribs
  tin(B, x, y, z, r, c) {
    const u = Math.cos(r), w = Math.sin(r), L = .28, W = .15, H = .17, P = (f, s) => [x + u * f - w * s, z + w * f + u * s], bar = (f0, s0, y0, f1, s1, y1, hw, h, lay, k, ao = 1, a2 = ao) => { const [ax, az] = P(f0, s0), [bx, bz] = P(f1, s1); B.bar(ax, y + y0, az, bx, y + y1, bz, hw, h, lay, k, ao, a2); }, lid = c.map(v => v * 1.10), dark = c.map(v => v * .72), st = this.col.steel;
    bar(-L / 2, 0, H, L / 2, 0, H, W / 2, H, M.metal_paint, c, .96, .42); bar(-L / 2 - .006, 0, H + .014, L / 2 + .006, 0, H + .014, W / 2 + .006, .026, M.metal_paint, lid, 1, .8); bar(-L / 2 + .02, 0, H + .019, L / 2 - .02, 0, H + .019, W / 2 - .022, .006, M.metal_paint, lid, 1);
    bar(-.05, 0, H + .030, .05, 0, H + .030, .007, .008, M.metal_bare, st, 1); for (const s of [-.05, .05]) bar(s - .006, 0, H + .028, s + .006, 0, H + .028, .012, .012, M.metal_paint, dark, 1); // handle
    bar(L / 2 + .004, 0, H + .006, L / 2 + .012, 0, H + .006, .020, .085, M.metal_paint, dark, 1, .7); bar(L / 2 + .011, 0, H - .020, L / 2 + .017, 0, H - .020, .013, .014, M.metal_bare, st, 1); // clasp
    for (const s of [-1, 1]) { bar(-L / 2 + .03, s * (W / 2 + .0015), H - .045, L / 2 - .03, s * (W / 2 + .0015), H - .045, .0022, .010, M.metal_paint, lid, .95); bar(-L / 2 + .03, s * (W / 2 + .0015), H - .115, L / 2 - .03, s * (W / 2 + .0015), H - .115, .0022, .010, M.metal_paint, lid, .8); bar(-.055, s * (W / 2 + .0018), H - .066, .055, s * (W / 2 + .0018), H - .066, .0018, .030, M.metal_paint, [Math.min(1.99, lid[0] * 1.5), Math.min(1.99, lid[1] * 1.35), lid[2] * .7], .95); } // ribs and yellow stencil
  }
  // round-ish timber post, dark towards the floor
  post(B, x0, y0, z0, x1, y1, z1, r, tx, tz, c) { const n = 6, A = [], C = [], top = []; for (let i = 0; i < n; i++) { const a = i / n * 6.28318, nx = Math.cos(a) * tx - Math.sin(a) * tz, nz = Math.cos(a) * tz + Math.sin(a) * tx, u = i / n * .3; A.push(B.v(x0 + nx * r, y0, z0 + nz * r, nx, 0, nz, 0, u, M.wood_old, c, 1)); C.push(B.v(x1 + nx * r * 1.1, y1, z1 + nz * r * 1.1, nx, 0, nz, (y0 - y1) / 2.4, u, M.wood_old, c, .16)); top.push(B.v(x0 + nx * r, y0, z0 + nz * r, 0, 1, 0, nx * .02, nz * .02, M.wood_old, c.map(v => v * 1.12), 1)); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; B.t(A[i], A[j], C[i]); B.t(A[j], C[j], C[i]); if (i > 1) B.t(top[0], top[i], top[i - 1]); } }
  // Boards on the floor of some stretches: laid from one wall only, so they are not doubled.
  boards(B, P, closed, F) {
    const { map, col } = this, R = this.smooth(P, closed, F); let run = 0, next = .2; for (let i = 1; i < R.length; i++) { const a = R[i - 1], b = R[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (run + l >= next) { const t = (next - run) / l, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; next += .24; if (noise(x * .11, z * .11, 77) < .56) continue; const g = F.grad(x, z); if (g[0] + g[1] * .37 < 0) continue; const ty = F.typAt(x - g[0] * .4, z - g[1] * .4); if (ty !== 1 && ty !== 2) continue; let w = .3; while (w < 2 && F.D(x - g[0] * (w + .1), z - g[1] * (w + .1)) < F.D(x - g[0] * w, z - g[1] * w) - .02) w += .1; if (w < .4 || w > 1.3) continue; const cx = x - g[0] * w, cz = z - g[1] * w, r = h2(Math.round(cx * 9), Math.round(cz * 9), 51); if (r < .06) continue; const y = map.hAt(cx, cz) - F.depAt(cx, cz) + .07 + r * .02, s = .30, k = (r - .5) * .12; B.bar(cx - g[0] * s + g[1] * k, y, cz - g[1] * s - g[0] * k, cx + g[0] * s - g[1] * k, y + (r - .5) * .03, cz + g[1] * s + g[0] * k, .07, .05, M.wood_old, col.board.map(v => v * .8), .40); } run += l; }
  }
  // A lump of earth: flat-bottomed and rounded, bigger ones with one more ring
  clod(B, x, y, z, r, q) {
    const lt = 1.0 + .30 * ((q * 13.7) % 1), c = this.col.clod[q < .62 ? 0 : q < .9 ? 1 : 2].map(v => v * lt), n = r > .05 ? 7 : 5, a0 = q * 40, lx = (((q * 5.1) % 1) - .5) * r * .5, h = r * (.55 + .35 * ((q * 7.3) % 1)), top = B.v(x + lx, y + h, z - lx * .6, 0, 1, 0, x / 3, z / 3, M.spoil, c, 1), low = B.n;
    for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283, rr = r * (.78 + .44 * ((q * 31.7 + i * .37) % 1)), cx = Math.cos(a), cz = Math.sin(a); B.v(x + cx * rr, y - r * .2, z + cz * rr, cx * .95, .25, cz * .95, (x + cx * (rr + h)) / 3, (z + cz * (rr + h)) / 3, M.spoil, c, .62); }
    if (r <= .05) { for (let i = 0; i < n; i++) B.t(top, low + (i + 1) % n, low + i); return; } const mid = B.n;
    for (let i = 0; i < n; i++) { const a = a0 + (i + .15) / n * 6.283, rr = r * (.60 + .28 * ((q * 17.3 + i * .61) % 1)), cx = Math.cos(a), cz = Math.sin(a); B.v(x + cx * rr + lx * .5, y + h * (.62 + .22 * ((q * 23.9 + i * .43) % 1)), z + cz * rr - lx * .3, cx * .6, .8, cz * .6, (x + cx * (rr + h * .25)) / 3, (z + cz * (rr + h * .25)) / 3, M.spoil, c, .95); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; B.t(top, mid + j, mid + i); B.t(mid + i, mid + j, low + i); B.t(mid + j, low + j, low + i); }
  }
  // Shell hole: dark bowl with slumped, ribbed sides and a low crumbly rim. The splash of mud around it comes from marks.js.
  crater(B, [cx, cz, r, hits]) {
    const { map } = this, A = Math.max(44, Math.min(96, Math.round(r * 28))), prof = [[0, -.33], [.2, -.32], [.42, -.26], [.60, -.15], [.75, -.03], [.86, .055], [.97, .085], [1.10, .072], [1.24, .044], [1.38, .014], [1.52, -.03]], dp = Math.min(1.3, .8 + .06 * hits) / Math.max(1, Math.sqrt(r / 2.2)), rings = [], ph = h2(Math.round(cx * 7), Math.round(cz * 7), 61) * 9, S = Math.min(1.5, r), last = prof.length - 1;
    for (let k = 0; k <= last; k++) { const row = []; for (let i = 0; i < A; i++) { const a = i / A * 6.28318, ca = Math.cos(a), sa = Math.sin(a), n1 = noise(ca * 2.1 + ph, sa * 2.1 + cx, 71) - .5, rib = noise(ca * 5.5 + ph, sa * 5.5 + cz, 75) - .5, n2 = k ? noise(ca * r * 2.4 * prof[k][0] + cx, sa * r * 2.4 * prof[k][0] + cz, 73) - .5 : 0, n3 = k ? noise(ca * r * 6 * prof[k][0] + cx, sa * r * 6 * prof[k][0] + cz, 79) - .5 : 0, rr = prof[k][0] * r * (1 + n1 * .30 * Math.min(1, k / 4) + rib * .16 * (k > 2 ? 1 : 0)), x = cx + ca * rr, z = cz + sa * rr, w = k >= last - 1 ? .10 : k > 3 ? .42 : 1, y = prof[k][1] * r * dp + ((n2 * .16 + n3 * .09 + rib * (k > 1 && k < 6 ? .15 : k ? .04 : 0)) * S * w) * (k ? 1 : .4); B.P.push(x, map.hAt(x, z) + y, z); B.Nn.push(0, 1, 0); B.D.push(k < 7 ? Math.max(.1, Math.min(1, -prof[k][1] / .33 * (1 + n2 * .5))) : 0); /* .1 = bare soil up to the crest: where the rim sagged to the level of the ground a strip of grass, sand or snow lay in the hole */ B.O.push(Math.min(1, rr / r / 2)); /* how far out: the rim ends where the next hole begins */ row.push(B.n++); } rings.push(row); }
    for (let k = 1; k < rings.length; k++) for (let i = 0; i < A; i++) { const j = (i + 1) % A, a = rings[k - 1][i], b = rings[k - 1][j], d = rings[k][i], e = rings[k][j]; if (k > 1) B.I.push(a, b, d); B.I.push(b, e, d); }
    const P = B.P, Nn = B.Nn; for (let k = 0; k < rings.length; k++) for (let i = 0; i < A; i++) { const p = q => [P[q * 3], P[q * 3 + 1], P[q * 3 + 2]], l = p(rings[k][(i + A - 1) % A]), rr = p(rings[k][(i + 1) % A]), u = p(rings[Math.max(0, k - 1)][i]), d = p(rings[Math.min(last, k + 1)][i]), ax = rr[0] - l[0], ay = rr[1] - l[1], az = rr[2] - l[2], bx = d[0] - u[0], by = d[1] - u[1], bz = d[2] - u[2]; let nX = ay * bz - az * by, nY = az * bx - ax * bz, nZ = ax * by - ay * bx; const L = Math.hypot(nX, nY, nZ) || 1, s = nY < 0 ? -1 : 1, q = rings[k][i] * 3; if (k === 0 || k === last) { Nn[q] = 0; Nn[q + 1] = 1; Nn[q + 2] = 0; } else { Nn[q] = nX / L * s; Nn[q + 1] = nY / L * s; Nn[q + 2] = nZ / L * s; } }
  }
  holesMesh(B, key) {
    const old = this.holes.get(key); if (old) { this.group.remove(old); this.g.uncast(old); old.geometry.dispose(); this.holes.delete(key); } if (!B.n || !this.t.holeMat) return; const n = B.n, nor = new Int8Array(n * 4), dp = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) nor[i * 4 + k] = B.Nn[i * 3 + k] * 127; dp[i * 4] = B.D[i] * 255; dp[i * 4 + 1] = (B.O?.[i] || 0) * 255; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aDeep', new THREE.BufferAttribute(dp, 4, true)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(B.I) : new Uint16Array(B.I), 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, this.t.holeMat); m.matrixAutoUpdate = false; this.group.add(m); this.g.cast(m); this.holes.set(key, m);
  }
  dispose() { for (const m of [...this.chunks.values(), ...this.holes.values()]) { this.g.uncast(m); m.geometry.dispose(); } this.chunks.clear(); this.holes.clear(); this.g.scene.remove(this.group); }
}
