// Earthworks: trenches are carved into a distance field over 0.6 m tiles, so junctions, curves and craters join by themselves.
// sdf: 128 = trench wall, 2 cm per step, < 128 inside. dep: floor depth below ground in centimetres / 2.  spoil, burnt, worn: 0..255 ground marks for the renderer.
import { clamp, len, sin, cos, atan2, PI, noise } from './fmath.js';
import { TILE, segDist } from './mapgen.js';

// w = width between the walls (m), d = depth (m), men = firing posts per 3.6 m, step = fire step (soldiers can shoot out), hp per section, cost per section, time = seconds for one soldier to dig a section
export const TRENCH = {
  fire:   { name: 'Fire trench', w: 1.65, d: 1.55, men: 2, step: true, hp: 220, cost: 0, time: 26, spoil: 1.25 },
  comm:   { name: 'Communication trench', w: 1.4, d: 1.7, men: 0, step: false, hp: 200, cost: 0, time: 20, spoil: 1.0 },
  sap:    { name: 'Slit trench', w: 1.1, d: 1.35, men: 0, step: false, hp: 150, cost: 0, time: 12, spoil: .75 },
  pit:    { name: 'Rifle pit', w: 3.0, d: 1.3, men: 4, step: true, hp: 180, cost: 0, time: 22, spoil: 1.0 },
  dugout: { name: 'Dugout', w: 3.0, d: 1.9, men: 0, step: false, hp: 420, cost: 0, time: 46, spoil: 1.2 },
  tank:   { name: 'Tank trench', w: 4.9, d: 1.45, men: 0, step: false, hp: 400, cost: 26, time: 60, spoil: 1.7 },
};
// Where the thrown-up earth lies, by type number: metres from the wall where it is dense, and over how many more metres it thins out
const BANK = [[.7, 2.2], [.7, 2.6], [.55, 2.2], [.4, 1.5], [.6, 2.4], [.7, 2.4], [1.3, 3.4]];
export const SHAPES = ['line', 'zigzag', 'sawtooth', 'square', 'snake', 'ring', 'bays', 'straight'];

const chaikin = P => { const Q = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; Q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } Q.push(P[P.length - 1]); return Q; };
export function resamplePath(P, step) { const out = [P[0].slice()]; let acc = 0; for (let i = 1; i < P.length; i++) { let [ax, ay] = P[i - 1]; const [bx, by] = P[i]; let L = len(bx - ax, by - ay); while (acc + L >= step && L > 1e-6) { const t = (step - acc) / L; ax += (bx - ax) * t; ay += (by - ay) * t; out.push([ax, ay]); L = len(bx - ax, by - ay); acc = 0; } acc += L; } const e = P[P.length - 1], l = out[out.length - 1]; if (len(e[0] - l[0], e[1] - l[1]) > step * .35) out.push(e.slice()); return out; }

// Turns the player's stroke into a trench centre line of the wanted shape. stroke: [[x, y], ...]; returns points about 0.9 m apart.
export function shapePath(stroke, shape = 'line', amp = 1) {
  let P = stroke.map(p => p.slice()); if (P.length === 1) P.push([P[0][0] + .1, P[0][1]]); if (shape === 'straight') return resamplePath([P[0], P[P.length - 1]], .9);
  P = resamplePath(P, 1.2); // calm the hand-drawn wobble
  for (let k = 0; k < 6; k++) P = P.map((p, i) => i === 0 || i === P.length - 1 ? p : [(P[i - 1][0] + p[0] * 2 + P[i + 1][0]) / 4, (P[i - 1][1] + p[1] * 2 + P[i + 1][1]) / 4]);
  if (shape === 'ring') { const a = P[0], b = P[P.length - 1], r = Math.max(3.2, len(b[0] - a[0], b[1] - a[1])), Q = []; const n = Math.max(12, Math.round(r * 6)); for (let i = 0; i <= n; i++) { const t = i / n * PI * 2; Q.push([a[0] + cos(t) * r, a[1] + sin(t) * r]); } return resamplePath(Q, .9); }
  if (shape === 'line') return resamplePath(chaikin(P), .9);
  // walk along the stroke and shift sideways by a periodic profile; legs of about 7 m break up blast and enfilade fire
  const wave = { zigzag: 14, sawtooth: 13, square: 15, snake: 16, bays: 15 }[shape] || 14, A = { zigzag: 2.6, sawtooth: 2.4, square: 2.2, snake: 2.4, bays: 3 }[shape] * amp, S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + len(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const T = S[S.length - 1]; if (T < 6) return resamplePath(P, .9);
  const n = Math.max(1, Math.round(T / wave)), W = T / n, off = u => { const t = u / W - Math.floor(u / W); if (shape === 'snake') return sin(t * PI * 2) * A; if (shape === 'zigzag') return (t < .25 ? t * 4 : t < .75 ? 2 - t * 4 : t * 4 - 4) * A; if (shape === 'bays') return (t < .28 ? 0 : t < .4 ? (t - .28) / .12 : t < .84 ? 1 : t < .96 ? (.96 - t) / .12 : 0) * A; /* fire bays on one side, the way through behind them stays straight */ if (shape === 'sawtooth') return (t < .72 ? t / .72 * 2 - 1 : 1 - (t - .72) / .28 * 2) * A; return (t < .08 ? t / .08 : t < .42 ? 1 : t < .5 ? 1 - (t - .42) / .08 : t < .58 ? -(t - .5) / .08 : t < .92 ? -1 : -1 + (t - .92) / .08) * A; };
  const Q = []; let j = 1; for (let u = 0; u <= T; u += .45) { while (j < S.length - 1 && S[j] < u) j++; const a = P[j - 1], b = P[j], L = S[j] - S[j - 1] || 1, t = (u - S[j - 1]) / L, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, fade = clamp(Math.min(u, T - u) / 3, 0, 1), o = off(u) * fade; Q.push([a[0] + (b[0] - a[0]) * t + nx * o, a[1] + (b[1] - a[1]) * t + ny * o]); }
  let R = Q; if (shape === 'snake') R = chaikin(R); return resamplePath(R, .9);
}

export class Earth {
  constructor(map) { const N = this.N = map.N; this.map = map; this.sdf = new Uint8Array(N * N).fill(255); this.dep = new Uint8Array(N * N); this.typ = new Uint8Array(N * N); this.spoil = new Uint8Array(N * N); this.burnt = new Uint8Array(N * N); this.worn = new Uint8Array(N * N); this.changes = []; this.craters = []; /* [x, y, radius, hits] */ }
  inside(x, y) { const i = Math.floor(x / TILE), j = Math.floor(y / TILE); return i >= 0 && j >= 0 && i < this.N && j < this.N && this.sdf[j * this.N + i] < 128; }
  depth(x, y) { const i = Math.floor(x / TILE), j = Math.floor(y / TILE); return i >= 0 && j >= 0 && i < this.N && j < this.N && this.sdf[j * this.N + i] < 128 ? this.dep[j * this.N + i] * .02 : 0; }
  // Carves part of a centre line. p = 0..1 how far it is dug (width first, then depth). spoil = how much earth is thrown up (0 none).
  carve(pts, w, d, p = 1, spoil = 1, type = 1) {
    const N = this.N, hw = w / 2 * clamp(.35 + p * .9, 0, 1), dd = d * clamp(p * 1.05, 0, 1), [b0, b1] = BANK[type] || BANK[1], reach = hw + b0 + b1 + .6; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of pts) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const i0 = clamp(Math.floor((x0 - reach) / TILE), 0, N - 1), i1 = clamp(Math.ceil((x1 + reach) / TILE), 0, N - 1), j0 = clamp(Math.floor((y0 - reach) / TILE), 0, N - 1), j1 = clamp(Math.ceil((y1 + reach) / TILE), 0, N - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = (i + .5) * TILE, y = (j + .5) * TILE; let m = 1e9; if (pts.length === 1) m = len(x - pts[0][0], y - pts[0][1]); else for (let k = 1; k < pts.length; k++) { const s = segDist(x, y, pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1]); if (s < m) m = s; }
      const e = m - hw, q = j * N + i, v = clamp(Math.round(128 + e * 50), 0, 255); if (v < this.sdf[q]) this.sdf[q] = v; if (e < .75) { const z = Math.round(dd * 50); if (z > this.dep[q]) this.dep[q] = z; if (e < 0 && (!this.typ[q] || type === 1)) this.typ[q] = type; }
      if (spoil > 0) { const n = noise(x * .8, y * .8, 17), t = clamp((e - b0) / (b1 * (.65 + n * .7)), 0, 1), g = Math.round(255 * (1 - t) * (1 - t) * Math.min(1, p * 1.5) * clamp(.35 + spoil * .5, 0, 1)); if (g > this.spoil[q]) this.spoil[q] = g; }
      if (e < .05) this.spoil[q] = 0;
    }
    this.changes.push([i0, j0, i1, j1]);
  }
  // A shell hole with a real bowl (drawn by the renderer), radius in metres
  crater(x, y, r) { const C = this.craters; for (const c of C) if (len(c[0] - x, c[1] - y) < Math.max(c[2], r) * .45) { c[2] = Math.min(9, Math.max(c[2], r) * 1.06); c[3]++; this.touch(x, y, c[2] * 2.4); return; } C.push([x, y, r, 1]); if (C.length > 900) C.shift(); this.touch(x, y, r * 2.4); }
  touch(x, y, r) { const N = this.N, f = v => clamp(Math.floor(v / TILE), 0, N - 1); this.changes.push([f(x - r), f(y - r), f(x + r), f(y + r)]); }
  // Two ruts drawn by wheels along a line, trodden grass between them. k = how deep, 0..1
  ruts(P, k = 1, w = 4) { const N = this.N, A = this.worn, f = v => clamp(Math.floor(v / TILE), 0, N - 1); for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], i0 = f(Math.min(ax, bx) - 2), i1 = f(Math.max(ax, bx) + 2), j0 = f(Math.min(ay, by) - 2), j1 = f(Math.max(ay, by) + 2); for (let b = j0; b <= j1; b++) for (let a = i0; a <= i1; a++) { const x = (a + .5) * TILE, y = (b + .5) * TILE, d = segDist(x, y, ax, ay, bx, by), o = w / 2 - .58; if (d > w / 2 + .3) continue; const q = b * N + a, v = Math.round(255 * k * Math.max(clamp(1.35 - Math.abs(d - o) / .5, 0, 1), d < o ? .45 : 0) * (.86 + .28 * (noise(x * .7, y * .7, 29) - .5))); if (v > A[q]) A[q] = clamp(v, 0, 255); } this.changes.push([i0, j0, i1, j1]); } }
  // Burnt/trampled/bare patches. kind: 'spoil' | 'burnt' | 'worn'
  mark(kind, x, y, r, k = 1) { const N = this.N, A = this[kind], i0 = clamp(Math.floor((x - r) / TILE), 0, N - 1), i1 = clamp(Math.ceil((x + r) / TILE), 0, N - 1), j0 = clamp(Math.floor((y - r) / TILE), 0, N - 1), j1 = clamp(Math.ceil((y + r) / TILE), 0, N - 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i + .5) * TILE - x, dy = (j + .5) * TILE - y, d = Math.sqrt(dx * dx + dy * dy) / r, a = atan2(dy, dx), e = d + (noise(a * 2.6 + 9, r + x * .1, 5) - .5) * .7; if (e >= 1) continue; const q = j * N + i, v = Math.round(255 * k * clamp((1 - e) * 1.7, 0, 1)); if (v > A[q]) A[q] = v; } this.changes.push([i0, j0, i1, j1]); }
}
