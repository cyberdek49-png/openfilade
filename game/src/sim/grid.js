// The physical world on 0.6 m tiles: what stands where, how high, how solid. All sight lines and bullets are traced through it.
import { STATICS } from './statics.js';
import { TILE, NAV } from './mapgen.js';
import { clamp, sin, cos, sqrt } from './gmath.js';
import { C_DOWN } from './bconst.js';

// tile word: bits 0-7 height in dm, 8-15 how much it hides (0..255), 16-23 chance to stop a bullet (0..255), 24-31 flags
export const F_INF = 1 << 24, F_VEH = 1 << 25, F_WHL = 1 << 26, F_WATER = 1 << 27, F_DEEP = 1 << 28, F_WIRE = 1 << 29, F_BLD = 1 << 30, F_DECK = 1 << 31; // blocks soldiers, blocks tracks, blocks wheels, shallow water, deep water, barbed wire, building footprint, deck of a bridge (height from vehicles.deckAt)

// The large maps of version 3 keep what most tiles do not have in smaller fields. Battles saved before there were such maps never meet them
export const lean = g => g.N >= 2400 && (g.map.opt?.v ?? 1) > 2;
export class Grid {
  // R = the finished number fields when somebody else has made them already (ready.js)
  constructor(map, earth, R = null) {
    const N = this.N = map.N; this.map = map; this.earth = earth; this.t = R ? R.t : new Int32Array(N * N); this.bld = R ? R.bld : new Uint16Array(N * N); this.obj = R ? R.obj : new Int32Array(N * N).fill(-1); this.cov = R ? R.cov : new Uint8Array(N * N); this.crater = R ? R.crater : new Uint8Array(N * N); this.size = map.size;
    const st = map.statics; this.hp = R ? R.hp : new Float32Array(st.n); this.alive = R ? R.alive : new Uint8Array(st.n).fill(1); this.dirtyNav = []; this.changed = []; /* changed statics for the renderer: [index, how] */ if (R) { this.veil = null; this.blk = map.block || null; return; }
    for (let i = 0; i < st.n; i++) { this.hp[i] = STATICS[st.k[i]].hp * (STATICS[st.k[i]].cls === 'tree' ? st.s[i] : 1); this.stampStatic(i, true); }
    for (let q = 0; q < map.N2 * map.N2; q++) if (map.water[q]) { const i = (q % map.N2) * 2, j = ((q / map.N2) | 0) * 2, f = map.water[q] >= 8 ? F_DEEP | F_WATER : F_WATER; for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) this.t[(j + b) * N + i + a] |= f; }
    for (const b of map.bridges) this.rect(b.x, b.y, b.dir, b.len / 2, b.w / 2, q => { this.t[q] &= ~(F_DEEP | F_WATER); });
    this.veil = null; this.blk = map.block || null; if (this.blk) for (let j = 0, k = 0; j < N; j += 2) for (let i = 0; i < N; i += 2, k++) { const f = this.blk[k] << 24, q = j * N + i; if (f) { this.t[q] |= f; this.t[q + 1] |= f; this.t[q + N] |= f; this.t[q + N + 1] |= f; } } this.coverAll();
  }
  // Mountains (docs/design/maps-contract.md): rock too steep for men, tracks, wheels as flags of a tile; lid: 0 = open sky, 1 = in a hall under the roof, 2 = in the rock or above it
  rock(q) { const N = this.N; return this.blk[((q / N) >> 1) * (N >> 1) + (q % N >> 1)] << 24; }
  lid(x, y, z) { const m = this.map, h = m.roof ? m.roofAt(x, y) : 0; return h ? z < m.hAt(x, y) + h ? 1 : 2 : 0; }
  // Share 0..1 of its way after which a lobbed shell or bomb strikes a mountain or the rock over a hall, 0 = the way is free
  strike(p) {
    const m = this.map, D = sqrt((p.tx - p.x0) * (p.tx - p.x0) + (p.ty - p.y0) * (p.ty - p.y0)), n = clamp(Math.ceil(Math.max(D * .5, (Math.max(p.z0, p.tz) + p.H - Math.min(p.z0, p.tz)) * .8)), 8, 900); let in_ = this.lid(p.x0, p.y0, p.z0) === 1;
    for (let i = 1; i < n; i++) { const u = i / n, x = p.x0 + (p.tx - p.x0) * u, y = p.y0 + (p.ty - p.y0) * u, z = p.z0 + (p.tz - p.z0) * u + 4 * p.H * u * (1 - u); if (x < 0 || y < 0 || x >= this.size || y >= this.size) continue; const r = m.roof ? m.roofAt(x, y) : 0, h = m.hAt(x, y); if (r) { if (z > h + r ? in_ || z < m.topAt(x, y) : !in_ && i > 1 && this.above(p, (i - 1) / n)) return u; in_ = z <= h + r; } else { in_ = false; if (z < h - 1.2 && u < .98) return u; } } return this.lid(p.tx, p.ty, p.tz) === 1 && !in_ ? 1 - 1e-3 : 0;
  }
  above(p, u) { return this.lid(p.x0 + (p.tx - p.x0) * u, p.y0 + (p.ty - p.y0) * u, p.z0 + (p.tz - p.z0) * u + 4 * p.H * u * (1 - u)) === 2; }
  idx(x, y) { const i = Math.floor(x / TILE), j = Math.floor(y / TILE); return i < 0 || j < 0 || i >= this.N || j >= this.N ? -1 : j * this.N + i; }
  disc(x, y, r, fn) { const N = this.N, i0 = clamp(Math.floor((x - r) / TILE), 0, N - 1), i1 = clamp(Math.floor((x + r) / TILE), 0, N - 1), j0 = clamp(Math.floor((y - r) / TILE), 0, N - 1), j1 = clamp(Math.floor((y + r) / TILE), 0, N - 1), r2 = (r + .3) * (r + .3); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i + .5) * TILE - x, dy = (j + .5) * TILE - y; if (dx * dx + dy * dy <= r2) fn(j * N + i); } }
  rect(x, y, dir, hx, hy, fn) { const N = this.N, c = cos(dir), s = sin(dir), r = sqrt(hx * hx + hy * hy) + .5, i0 = clamp(Math.floor((x - r) / TILE), 0, N - 1), i1 = clamp(Math.floor((x + r) / TILE), 0, N - 1), j0 = clamp(Math.floor((y - r) / TILE), 0, N - 1), j1 = clamp(Math.floor((y + r) / TILE), 0, N - 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i + .5) * TILE - x, dy = (j + .5) * TILE - y, u = dx * c + dy * s, v = -dx * s + dy * c; if (u >= -hx && u <= hx && v >= -hy && v <= hy) fn(j * N + i, u, v); } }
  tilesOf(i, fn) { const st = this.map.statics, k = STATICS[st.k[i]], x = st.x[i], y = st.y[i], a = st.a[i]; if (k.flat) return; if (k.line) this.rect(x, y, a, k.line / 2, .3, fn); else if (k.box) this.rect(x, y, a, k.box[0] / 2, k.box[1] / 2, fn); else if (k.r > .35) this.disc(x, y, k.r * st.s[i], fn); else { const q = this.idx(x, y); if (q >= 0) fn(q); } }
  stampStatic(i, on) {
    const st = this.map.statics, k = STATICS[st.k[i]], h = clamp(Math.round(k.h * (k.cls === 'tree' || k.cls === 'bush' ? st.s[i] : 1) * 10), 1, 255), w = h | Math.round(k.hide * 255) << 8 | Math.round(k.den * 255) << 16 | (k.foot ? F_INF : 0) | (k.crush < 1 ? F_VEH : 0) | (k.crush < 2 ? F_WHL : 0), keep = F_WATER | F_DEEP | F_WIRE | F_BLD | F_DECK;
    this.tilesOf(i, q => { if (on) { if ((this.t[q] & 255) <= h || this.obj[q] < 0) { this.t[q] = (this.t[q] & keep) | w; this.obj[q] = i; } } else if (this.obj[q] === i) { this.t[q] &= keep; this.obj[q] = -1; } }); if (this.blk) this.tilesOf(i, q => { this.t[q] |= this.rock(q); });
  }
  // Removes or wrecks a small object. how: 'crush' | 'blast' | 'fire'; dx, dy = push direction for falling trees.
  killStatic(i, how = 'blast', dx = 1, dy = 0) {
    if (!this.alive[i]) return; this.alive[i] = 0; const st = this.map.statics, k = STATICS[st.k[i]]; this.stampStatic(i, false); let left = null;
    if (k.cls === 'tree' && k.h * st.s[i] > 3) { const L = k.h * st.s[i] * .55, x = st.x[i] + dx * L * .55, y = st.y[i] + dy * L * .55; this.lay(x, y, dx, dy, L, 5, .35, .8); left = [x, y, L]; }
    else if (k.cls === 'line' && k.den > .8) this.rect(st.x[i], st.y[i], st.a[i], k.line / 2, .5, q => { this.low(q, 5, .5, .8); }); else if (k.boom || k.den > .8 && k.box) this.tilesOf(i, q => { this.low(q, Math.min(12, k.h * 6), .7, .85); });
    this.changed.push([i, how, dx, dy]); this.touch(st.x[i], st.y[i], (k.box ? k.box[0] : 3) + (left ? left[2] : 0)); return k;
  }
  low(q, h, hide, den) { if ((this.t[q] & 255) < h) this.t[q] = (this.t[q] & (F_WATER | F_DEEP | F_WIRE | F_BLD | F_DECK)) | h | Math.round(hide * 255) << 8 | Math.round(den * 255) << 16 | (this.blk ? this.rock(q) : 0); }
  lay(x, y, dx, dy, L, h, hide, den) { for (let u = -L / 2; u <= L / 2; u += .5) { const q = this.idx(x + dx * u, y + dy * u); if (q >= 0) this.low(q, h, hide, den); } }
  // Marks a building's footprint; ground cells that fell down become low rubble that gives cover.
  restamp(b) {
    const { cw, cd, plan } = b; this.rect(b.x, b.y, b.dir, b.hx + .1, b.hy + .1, (q, u, v) => { const c = b.cell(clamp(u + b.hx, 0, b.hx * 2 - .01), clamp(v + b.hy, 0, b.hy * 2 - .01)); if (c < 0 || !plan.room[c]) return; if (b.dc[c] < C_DOWN) { this.t[q] = (this.t[q] & (F_WATER | F_DEEP)) | F_BLD | F_INF | F_VEH | F_WHL | 255 << 16 | 255 << 8 | 30; this.bld[q] = b.id + 1; this.obj[q] = -1; } else { const h = clamp(3 + ((q * 2654435761) >>> 28) * .5 + b.rub[c] * .35, 4, 15); this.bld[q] = 0; this.t[q] = (this.t[q] & (F_WATER | F_DEEP)) | F_WHL | Math.round(h) | 150 << 8 | 235 << 16; } });
    this.touch(b.x, b.y, Math.max(b.hx, b.hy) * 1.45); void cw; void cd;
  }
  // Something changed here: cover directions and navigation must be refreshed.
  touch(x, y, r) { this.dirtyNav.push([x - r - 1, y - r - 1, x + r + 1, y + r + 1]); const N = this.N, i0 = clamp(Math.floor((x - r) / TILE) - 1, 1, N - 2), i1 = clamp(Math.floor((x + r) / TILE) + 1, 1, N - 2), j0 = clamp(Math.floor((y - r) / TILE) - 1, 1, N - 2), j1 = clamp(Math.floor((y + r) / TILE) + 1, 1, N - 2); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.coverAt(j * N + i); }
  // cov: bit d set = solid cover at least 0.7 m high right next to this tile in direction d (0:+x, then every 45 degrees toward +y)
  coverAt(q) { const N = this.N, t = this.t; if (t[q] & F_INF) { this.cov[q] = 0; return; } const g = p => (t[p] & 255) >= 7 && (t[p] >>> 16 & 255) > 110 ? 1 : 0; this.cov[q] = g(q + 1) | g(q + N + 1) << 1 | g(q + N) << 2 | g(q + N - 1) << 3 | g(q - 1) << 4 | g(q - N - 1) << 5 | g(q - N) << 6 | g(q - N + 1) << 7; }
  coverAll() { const N = this.N, n = N * N, t = this.t, c = this.cov, D = [-1, -N - 1, -N, 1 - N, 1, N + 1, N, N - 1]; for (let p = 0; p < n; p++) { const w = t[p]; if (w === 0 || (w & 255) < 7 || (w >>> 16 & 255) <= 110) continue; for (let d = 0; d < 8; d++) { const q = p + D[d]; if (q >= 0 && q < n && !(t[q] & F_INF)) c[q] |= 1 << d; } } for (let i = 0; i < N; i++) c[i] = c[n - 1 - i] = c[i * N] = c[i * N + N - 1] = 0; }
  // Ground height as a bullet meets it: terrain, minus trench depth, plus the low bank of earth along trenches.
  ground(x, y) { const e = this.earth, i = Math.floor(x / TILE), j = Math.floor(y / TILE), h = this.map.hAt(x, y); if (i < 0 || j < 0 || i >= this.N || j >= this.N) return h; const q = j * this.N + i, s = e.sdf[q]; return s < 128 ? h - e.dep[q] * .02 : s < 178 ? h + .24 : h; }

  // Share of a sight line that gets through (0 = blocked). Heights are absolute.
  sight(x0, y0, z0, x1, y1, z1, ignoreBld = -1) {
    const dx = x1 - x0, dy = y1 - y0, L = sqrt(dx * dx + dy * dy), R = this.map.roof, N2 = this.map.N2; if (R && this.lid(x0, y0, z0) + this.lid(x1, y1, z1) === 3) return 0; if (L < 1.2) { const b = Math.abs(z1 - z0) > 1.5 ? this.bld[this.idx(x0, y0)] : 0; return b && !this.buildings[b - 1].through(x0, y0, z0, x1, y1, z1) ? 0 : 1; } /* straight up or down in a house: the floor is in between */ const n = Math.ceil(L / .6), N = this.N, t = this.t, sx = dx / n, sy = dy / n, sz = (z1 - z0) / n; let x = x0, y = y0, z = z0, open = 1, last = 0, gh = 0;
    for (let i = 1; i < n; i++) {
      x += sx; y += sy; z += sz; const q = Math.floor(y / TILE) * N + Math.floor(x / TILE); if (q < 0 || q >= N * N) return 0; const w = t[q]; if (R) { const c = R[Math.floor(y / 1.2) * N2 + Math.floor(x / 1.2)]; if (c && z > this.map.hAt(x, y) + c * .1 && z < this.map.topAt(x, y)) return 0; }
      if ((i & 3) === 1 || w) { gh = this.map.hAt(x, y); if (z < gh - .02) { const s = this.earth.sdf[q]; if (s >= 128 || z < gh - this.earth.dep[q] * .02) return 0; } }
      if (!w) continue;
      if (w & F_BLD) { const b = this.bld[q]; if (b && b !== last && b - 1 !== ignoreBld) { last = b; const k = this.buildings[b - 1].through(x0, y0, z0, x1, y1, z1, true); if (k <= 0) return 0; open *= k; if (open < .12) return 0; } continue; }
      if (i > 2 && i < n - 2 && z < gh + (w & 255) * .1) { open *= 1 - (w >>> 8 & 255) / 255 * ((w & 255) > 60 ? .5 : 1); if (open < .12) return 0; }
    }
    return this.veil?.on ? open * this.veil.veil(x0, y0, x1, y1) : open; // veil: the sandstorm (storm.js)
  }
  // Traces a bullet. rnd() decides partial cover. Returns {x, y, z, d, hit: 'none'|'ground'|'object'|'wall'|'water', obj, bld}
  bullet(x0, y0, z0, dx, dy, dz, max, rnd, out, skipNear = 1.4, pierce = 0) {
    const N = this.N, t = this.t, e = this.earth, S = .5, n = Math.floor(max / S); let x = x0, y = y0, z = z0, last = 0; out.hit = 'none'; out.obj = -1; out.bld = -1; const sx = dx * S, sy = dy * S, sz = dz * S, R = this.map.roof, N2 = this.map.N2; let lastObj = -1;
    for (let i = 1; i <= n; i++) {
      x += sx; y += sy; z += sz; if (x < 0 || y < 0 || x >= this.size || y >= this.size) break; const q = Math.floor(y / TILE) * N + Math.floor(x / TILE), w = t[q], s = e.sdf[q]; let g = 0, has = false; if (R) { const c = R[Math.floor(y / 1.2) * N2 + Math.floor(x / 1.2)]; if (c && z > this.map.hAt(x, y) + c * .1 && z < this.map.topAt(x, y)) { out.hit = 'ground'; break; } }
      if ((i & 1) || w || s < 178) { g = this.map.hAt(x, y); has = true; const gg = s < 128 ? g - e.dep[q] * .02 : s < 178 && i * S > skipNear ? g + .24 : g; if (z < gg) { out.hit = w & F_WATER ? 'water' : 'ground'; break; } }
      if (!w) continue;
      if (w & F_BLD) { const b = this.bld[q]; if (b && b !== last) { last = b; const B = this.buildings[b - 1], r = B.trace(x0, y0, z0, dx, dy, dz, i * S - .7, rnd, pierce); if (r >= 0 && r <= max) { out.hit = 'wall'; out.bld = b - 1; out.x = x0 + dx * r; out.y = y0 + dy * r; out.z = z0 + dz * r; out.d = r; return out; } } continue; }
      if (i * S > skipNear && z < g + (w & 255) * .1) { const o = this.obj[q]; if (o === lastObj && o >= 0) continue; lastObj = o; if (rnd() * 255 < (w >>> 16 & 255) * (1 - pierce)) { out.hit = 'object'; out.obj = o; break; } }
      void has;
    }
    const k = Math.min(out.hit === 'none' ? max : sqrt((x - x0) * (x - x0) + (y - y0) * (y - y0) + (z - z0) * (z - z0)), max); out.x = x0 + dx * k; out.y = y0 + dy * k; out.z = z0 + dz * k; out.d = k; return out;
  }
}
