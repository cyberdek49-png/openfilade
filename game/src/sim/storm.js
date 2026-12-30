// Sandstorm in the desert: now and then a wall of dust rolls over the map from one side. Module of the world: new World(opt, { modules: [..., Storm] }), reached as w.storm. It only wakes up when the map has theme 'desert' and the option storm.
// State for the picture and the sound (plain data, the same on every machine):
//   on      0 | 1   1 from the warning until the last dust has left the map          n     number of this storm, 1, 2, ...
//   dir     angle the wall moves to          v   its speed in m/s                      front position of the front along dir, in metres from the middle of the map
//   x, y    middle of the front line         depth  metres of dust behind the front    h     height of the wall in m          k   strength 0..1 (grows at the start, fades at the end)
//   next    tick of the next warning         here   1 while dust is over the map (between the events on and off)
// Functions
//   densityAt(x, y) -> 0..1 how thick the dust is on the ground there: an uneven front, gusts that travel with the wall, thinner in the lee of houses and cliffs, hardly any inside a mountain
//   view(x, y)  factor on a sight radius (1 .. .25)      veil(x0, y0, x1, y1)  factor on a line of sight      shake(x, y)  factor on the spread of a shot (1 .. 2)
//   push(o)     blows a flying thing {id, x, y, h} along      begin(dir?)  the next storm comes at once (tests, sandbox)
// Events: {t: 'storm', k: 'warn' (25 s before the front reaches the map) | 'on' (it is there) | 'off' (over), x, y, dir}
import { Rng, clamp, sin, cos, len, noise, smooth, TAU } from './fmath.js';
const DT = .05, CELL = 7.2, AHEAD = 25, BLIND = 26, LEE = new WeakMap(); // cell of the lee grid; seconds of warning; metres one can look through the thickest dust

export class Storm {
  constructor(w) {
    this.w = w; w.storm = this; const m = w.map, o = m.opt || w.opt.map || {}; this.may = m.theme === 'desert' && o.storm ? 1 : 0; this.rng = new Rng((o.seed || 1) * 131 + (w.opt.seed || 1) * 17 + 977); this.on = this.here = this.n = 0; this.dir = 0; this.ux = 1; this.uy = 0; this.v = 10; this.front = -1e4; this.x = this.y = 0; this.depth = 200; this.h = 55; this.k = 0; this.next = Math.round(this.rng.range(4, 7) * 1200);
    if (this.may) w.grid.veil = this;
  }
  get reach() { return (Math.abs(this.ux) + Math.abs(this.uy)) * this.w.map.size / 2; } // from the middle of the map to the line where the front meets its first corner
  begin(dir = null) {
    const R = this.rng; this.dir = dir ?? R.range(0, TAU); this.ux = cos(this.dir); this.uy = sin(this.dir); this.v = R.range(9, 12); this.depth = R.range(150, 250); this.h = R.range(45, 70); this.on = 1; this.here = 0; this.n++; this.k = .2; this.front = -this.reach - AHEAD * this.v; this.place(); this.say('warn');
  }
  say(k) { const S = this.w.map.size; this.w.ev.push({ t: 'storm', k, x: clamp(this.x, 0, S), y: clamp(this.y, 0, S), dir: this.dir }); }
  place() { const c = this.w.map.size / 2; this.x = c + this.ux * this.front; this.y = c + this.uy * this.front; }
  step() {
    if (!this.may) return; const t = this.w.tick; if (!this.on) { if (t >= this.next) this.begin(); return; }
    this.front += this.v * DT; this.place(); const E = this.reach, left = E + this.depth - this.front; this.k = Math.min(1, this.k + DT / 12, Math.max(.05, left / 70)); if (!this.here && this.front >= -E) { this.here = 1; this.say('on'); } if (left <= 0) { this.on = this.here = 0; this.k = 0; this.next = t + Math.round(this.rng.range(6, 10) * 1200); this.say('off'); }
  }
  densityAt(x, y) {
    if (!this.on) return 0; const m = this.w.map, c = m.size / 2, X = x - c, Y = y - c, s = X * this.ux + Y * this.uy, b = this.front - s; if (b < -22 || b > this.depth + 22) return 0; const l = Y * this.ux - X * this.uy, a = b + (noise(l / 46, this.n * 7.3, 5) - .5) * 30 + (noise(l / 13, this.front / 70, 6) - .5) * 9; if (a <= 0 || a >= this.depth) return 0;
    return clamp(smooth(0, 15, a) * (1 - smooth(this.depth * .6, this.depth, a)) * (.78 + .44 * noise(b / 27, l / 35, this.n + 11)) * this.k * (1 - .62 * this.lee(x, y)) * (m.roof && m.roofAt(x, y) ? .14 : 1), 0, 1);
  }
  view(x, y) { return 1 - .75 * this.densityAt(x, y); }
  shake(x, y) { return 1 + this.densityAt(x, y); }
  veil(x0, y0, x1, y1) {
    const c = this.w.map.size / 2, a = this.front - (x0 - c) * this.ux - (y0 - c) * this.uy, b = this.front - (x1 - c) * this.ux - (y1 - c) * this.uy; if (a < -20 && b < -20 || a > this.depth + 20 && b > this.depth + 20) return 1; const L = len(x1 - x0, y1 - y0), n = clamp(Math.ceil(L / 15), 1, 6); let s = 0; for (let i = 0; i < n; i++) { const u = (i + .5) / n; s += this.densityAt(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u); } return clamp(1.15 - s / n * L / BLIND, 0, 1);
  }
  push(o) { const k = this.densityAt(o.x, o.y); if (k < .02) return; const t = this.w.tick * DT, g = (i, f) => (noise(t * f, o.id * 1.37 + i, 31) - .5) * 2; o.x += (this.ux * 1.9 + g(1, 1.1) * 3.4) * k * DT; o.y += (this.uy * 1.9 + g(5, 1.1) * 3.4) * k * DT; o.h += g(9, 1.6) * 2.2 * k * DT; }
  // Shelter 0..1 behind everything that stands higher against the wind. Made from the map as it was at the start, so it can be made again at any time and is not part of the state
  lee(x, y) {
    let C = LEE.get(this.w); if (!C) { const m = this.w.map, n = Math.ceil(m.size / CELL), H = new Float32Array(n * n), T = new Float32Array(n * n), top = m.topAt || m.hAt; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = (i + .5) * CELL, Y = (j + .5) * CELL; H[j * n + i] = m.hAt(X, Y); T[j * n + i] = top(X, Y); } for (const b of m.buildings) { const c = cos(b.dir), s = sin(b.dir), hx = b.plan.cw * 1.8, hy = b.plan.cd * 1.8, z = b.z0 + (b.plan.ns || 1) * 2.9; for (let v = -hy; v <= hy; v += 3) for (let u = -hx; u <= hx; u += 3) { const i = Math.floor((b.x + c * u - s * v) / CELL), j = Math.floor((b.y + s * u + c * v) / CELL); if (i >= 0 && j >= 0 && i < n && j < n) T[j * n + i] = Math.max(T[j * n + i], z); } } C = { n, H, T, G: new Uint8Array(n * n), k: 0 }; LEE.set(this.w, C); }
    const { n, G } = C; if (C.k !== this.n) { C.k = this.n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let b = 0; for (let d = 1; d < 7; d++) { const X = Math.round(i - this.ux * d), Y = Math.round(j - this.uy * d); if (X < 0 || Y < 0 || X >= n || Y >= n) break; const o = C.T[Y * n + X] - C.H[j * n + i] - (d - 1) * CELL * .2; if (o > 1.2) b = Math.max(b, Math.min(1, o / 6) * (1.1 - d * .13)); } G[j * n + i] = b * 255; } }
    const i = Math.floor(x / CELL), j = Math.floor(y / CELL); return i < 0 || j < 0 || i >= n || j >= n ? 0 : G[j * n + i] / 255;
  }
  hash(h) { h.i(this.on).i(this.n).i(this.next).n(this.front); }
  check(bad) { if (![this.front, this.k, this.x, this.y].every(Number.isFinite)) bad.push('storm not finite'); }
}
