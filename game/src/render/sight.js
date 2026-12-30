// What can be seen from where. Two tools with the same rays as the simulation (ground, houses, hedges, smoke):
//   Blind   one spot: scan(x, y, z, R, { rmin, lob, aim, own }) fills a polar picture (rays around, distance outward) with 0 hidden, 110 half hidden, 255 open
//   Sight   the selected units together: a picture of the map in squares of 1.2 m, 255 = somebody of them sees a man standing there. sight.run(units, sel, ms) works on it a few milliseconds per frame; sight.a, sight.n, sight.dirty
import { houseTop } from '../ui/shape.js';
import { F_BLD } from '../sim/grid.js';
import { TILE } from '../sim/mapgen.js';
import { CELL } from '../sim/bconst.js';
const { cos, sin, hypot, atan2, asin, PI, round, floor, ceil, max, min } = Math, TAU = PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export class Blind {
  constructor(w) { this.w = w; this.N = 512; this.M = 160; this.a = new Uint8Array(this.N * this.M); this.sl = new Float32Array(64); this.op = new Float32Array(64); this.near = new Uint8Array(this.N); this.hit = new Set(); }
  // x, y, z = eye, R = how far, rmin = dead circle, lob = shells fly over everything, own = house he sits in. this.hit = houses that are in sight
  scan(x, y, z, R, { rmin = 0, lob = false, aim = .9, own = -1 } = {}) {
    const { N, M, a, sl, op, near, hit } = this, w = this.w, g = w.grid, t = g.t, n = g.N, map = w.map, S = map.size, st = R / M, pw = st / TILE, tops = new Map(), smoke = w.combat?.smoke || []; this.R = R; hit.clear(); near.fill(0); const top = b => { let v = tops.get(b); if (v === undefined) { const B = g.buildings[b - 1]; v = !B || B.dead || b - 1 === own ? -99 : houseTop(B) - .3; tops.set(b, v); } return v; };
    if (!lob) for (const s of smoke) { const d = hypot(s.x - x, s.y - y), r = s.r + 1; if (d > R + r) continue; if (d <= r) { near.fill(1); break; } const m = asin(r / d), c = atan2(s.y - y, s.x - x), i0 = floor((c - m) / TAU * N), i1 = ceil((c + m) / TAU * N); for (let i = i0; i <= i1; i++) near[((i % N) + N) % N] = 1; } // rays that touch a cloud ask the simulation's own rule
    for (let i = 0; i < N; i++) { const an = i / N * TAU, dx = cos(an) * st, dy = sin(an) * st; let hard = -99, ns = 0, px = x, py = y; for (let k = 0; k < M; k++) { px += dx; py += dy; const d = (k + 1) * st; let v = 0; if (px > 0 && py > 0 && px < S && py < S && d >= rmin) { if (lob) v = 255; else { const h = map.hAt(px, py), q = floor(py / TILE) * n + floor(px / TILE), W = t[q], s = (h + aim - z) / d; let open = s > hard ? 1 : 0; for (let e = 0; e < ns && open > .12; e++) if (sl[e] > s) open *= op[e]; if (near[i] && open >= .12) open *= w.combat.smokeBlock(x, y, px, py); v = open >= .3 ? 255 : open >= .12 ? 110 : 0; if (k > 1) { const sg = (h - .05 - z) / d; if (sg > hard) hard = sg; if (W & F_BLD) { const b = g.bld[q], T = (top(b) - z) / d; if (T > hard) { if (!hit.has(b) && b - 1 !== own) hit.add(b); hard = T; } } else if (W) { const hide = (W >>> 8 & 255) / 255, H = W & 255, T = (h + H * .1 - z) / d; if (hide > .9) { if (T > hard) hard = T; } else if (hide > .02 && ns < 64) { sl[ns] = T; op[ns++] = Math.pow(1 - hide * (H > 60 ? .5 : 1), pw); } } } } } a[k * N + i] = v; } } return a;
  }
}

export class Sight {
  constructor(w) { this.w = w; this.s = 1.2; const n = this.n = ceil(w.map.size / this.s); this.a = new Uint8Array(n * n); this.b = new Uint8Array(n * n); this.blind = new Blind(w); this.key = ''; this.jobs = []; this.i = 0; this.first = true; this.dirty = false; this.t = 0; }
  // Eyes of the selection: every man picked alone, otherwise the men of a squad who do not stand shoulder to shoulder; vehicles from the roof
  eyes(units, sel) {
    const w = this.w, dusk = w.map.time === 'dusk' ? .85 : 1, out = [], many = units.length > 12; for (const e of units) {
      if (e.isSquad) { const L = (sel?.part?.(e) || e.men).filter(s => !s.state && s.mode !== 2 && s.mode !== 4); let n = 0; for (const s of L) { const x = s.x + (s.lx || 0), y = s.y + (s.ly || 0), own = s.mode === 1 ? s.b : -1; if (n && out.some(o => o.e === e && o.own === own && hypot(o.x - x, o.y - y) < (many ? 14 : 2.6))) continue; out.push({ e, x, y, z: w.inf?.eyeZ?.(s) ?? s.h + 1.5, R: (s.sight || 110) * dusk * .92, own }); if (++n >= (many ? 1 : 8)) break; } }
      else if (e.isVeh) out.push({ e, x: e.x, y: e.y, z: e.h + (e.box?.[2] || 2.2) + .2, R: (e.def.sight || 100) * dusk * (e.cls === 'heli' ? 1.1 : 1), own: -1 });
      else if (e.def?.sight) out.push({ e, x: e.x, y: e.y, z: w.map.hAt(e.x, e.y) + (e.kind === 'tower' ? 7 : 2.2), R: (e.built < 1 ? 14 : e.def.sight) * dusk, own: -1 });
    } return out.length > 48 ? out.filter((_, i) => i % ceil(out.length / 48) === 0) : out;
  }
  // Called every frame while the key is held. The old picture stays until the new one is finished, the very first one grows eye by eye
  run(units, sel, ms = 8) {
    const T = performance.now(); if (this.i >= this.jobs.length && T - this.t > 160) { this.t = T; const E = this.eyes(units, sel), k = E.map(o => round(o.x * 1.6) + ',' + round(o.y * 1.6) + ',' + round(o.z * 2)).join(';') + '|' + (this.w.combat?.smoke.length ? this.w.tick >> 3 : ''); if (k !== this.key) { this.key = k; this.jobs = E; this.i = 0; this.b.fill(0); if (!E.length) { this.a.fill(0); this.dirty = true; } } }
    if (this.i < this.jobs.length) { do this.merge(this.jobs[this.i++]); while (this.i < this.jobs.length && performance.now() - T < ms); if (this.first || this.i >= this.jobs.length) { this.a.set(this.b); this.dirty = true; if (this.i >= this.jobs.length) this.first = false; } } return this.jobs.length;
  }
  stop() { this.key = ''; this.jobs = []; this.i = 0; this.first = true; this.t = 0; }
  merge(o) {
    const { b, n, s, blind: B } = this, { x, y, R } = o, A = B.scan(x, y, o.z, R, { aim: 1.2, own: o.own }), N = B.N, M = B.M, i0 = max(0, floor((x - R) / s)), i1 = min(n - 1, floor((x + R) / s)), j0 = max(0, floor((y - R) / s)), j1 = min(n - 1, floor((y + R) / s)), kn = N / TAU, km = M / R; for (let j = j0; j <= j1; j++) { const dy = (j + .5) * s - y; for (let i = i0; i <= i1; i++) { const q = j * n + i; if (b[q] === 255) continue; const dx = (i + .5) * s - x, d = Math.sqrt(dx * dx + dy * dy); if (d >= R) continue; let r = Math.round(atan2(dy, dx) * kn); if (r < 0) r += N; else if (r >= N) r -= N; const v = d < 2 ? 255 : A[min(M - 1, floor(d * km)) * N + r]; if (v > b[q]) b[q] = v; } }
    // a house that is seen is bright as a whole, not only up to its front wall
    for (const id of B.hit) this.house(id - 1); if (o.own >= 0) this.house(o.own);
  }
  house(id) { const h = this.w.grid.buildings[id], { b, n, s } = this; if (!h || h.dead) return; for (let v = .3; v < h.cd * CELL; v += .8) for (let u = .3; u < h.cw * CELL; u += .8) { const [x, y] = h.world(u, v), i = floor(x / s), j = floor(y / s); if (i >= 0 && j >= 0 && i < n && j < n) b[j * n + i] = 255; } }
}
