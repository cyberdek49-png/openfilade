// Deterministic maths for the simulation. Only + - * / and sqrt are guaranteed identical in every browser, so angles use our own polynomials.
export const PI = 3.141592653589793, TAU = 6.283185307179586, HALF = 1.5707963267948966;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const len = (x, y) => Math.sqrt(x * x + y * y);
export const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
export const dist = (ax, ay, bx, by) => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function wrap(a) { a = a - TAU * Math.floor(a / TAU); return a > PI ? a - TAU : a; } // to (-pi, pi]
export function sin(a) {
  a = a - TAU * Math.floor((a + PI) / TAU); if (a > HALF) a = PI - a; else if (a < -HALF) a = -PI - a;
  const x = a * a; return a * (1 + x * (-0.16666666666666607 + x * (0.008333333333320 + x * (-0.00019841269823 + x * (0.0000027557301 - x * 0.0000000250476)))));
}
export const cos = a => sin(a + HALF);
export function atan2(y, x) {
  if (x === 0 && y === 0) return 0; const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y, sw = ay > ax, t = sw ? ax / ay : ay / ax, s = t * t;
  let r = t * (0.99999999 + s * (-0.33333134 + s * (0.19993694 + s * (-0.14211106 + s * (0.10667486 + s * (-0.07556900 + s * (0.04327811 + s * (-0.01641316 + s * 0.00293370)))))))); // atan on [0,1]
  if (sw) r = HALF - r; if (x < 0) r = PI - r; return y < 0 ? -r : r;
}
export const angTo = (ax, ay, bx, by) => atan2(by - ay, bx - ax);
export const angDiff = (a, b) => wrap(b - a);
export function turn(a, b, max) { const d = wrap(b - a); return wrap(d > max ? a + max : d < -max ? a - max : b); } // rotate a toward b by at most max

// Seeded generator (xorshift128). The state is four integers, so it can be saved and hashed.
export class Rng {
  constructor(seed = 1) { let h = (seed | 0) ^ 0x9e3779b9; const n = () => { h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h = (h ^ (h >>> 16)) + 0x6d2b79f5 | 0; return h >>> 0; }; this.a = n() || 1; this.b = n(); this.c = n(); this.d = n(); for (let i = 0; i < 8; i++) this.u32(); }
  u32() { const t = (this.a ^ (this.a << 11)) >>> 0; this.a = this.b; this.b = this.c; this.c = this.d; this.d = ((this.d ^ (this.d >>> 19)) ^ (t ^ (t >>> 8))) >>> 0; return this.d; }
  f() { return this.u32() / 4294967296; }
  range(a, b) { return a + (b - a) * this.f(); }
  int(a, b) { return a + Math.floor(this.f() * (b - a + 1)); } // inclusive
  chance(p) { return this.f() < p; }
  pick(a) { return a[Math.floor(this.f() * a.length)]; }
  gauss() { return (this.f() + this.f() + this.f() + this.f() - 2) * 1.2247; } // bell curve, about sigma 0.7
  save() { return [this.a, this.b, this.c, this.d]; }
  load(s) { [this.a, this.b, this.c, this.d] = s; return this; }
}
// Smooth value noise on integers, 0..1
const h2 = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, s = 0) { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (h2(i, j, s) * (1 - u) + h2(i + 1, j, s) * u) * (1 - v) + (h2(i, j + 1, s) * (1 - u) + h2(i + 1, j + 1, s) * u) * v; }
export function fbm(x, y, s = 0, oct = 4) { let v = 0, a = 0.5, t = 0; for (let i = 0; i < oct; i++) { v += a * noise(x, y, s + i * 17); t += a; a *= 0.5; x *= 2.03; y *= 2.03; } return v / t; }
// Powers and logarithms built from + - * / alone: Math.exp and Math.pow may differ in the last digit from browser to browser, and one digit is enough to pull a network game apart.
export function exp(x) { if (x < -700) return 0; if (x > 700) x = 700; const k = Math.floor(x * 1.4426950408889634 + .5), r = x - k * .6931471805599453; let s = 1, t = 1; for (let i = 1; i < 14; i++) { t *= r / i; s += t; } let b = k < 0 ? .5 : 2, n = k < 0 ? -k : k; while (n) { if (n & 1) s *= b; b *= b; n >>= 1; } return s; }
export function log(x) { if (!(x > 0)) return -Infinity; let k = 0; while (x > 1.4142135623730951) { x *= .5; k++; } while (x < .7071067811865476) { x *= 2; k--; } const z = (x - 1) / (x + 1), q = z * z; let s = 0; for (let i = 21; i > 0; i -= 2) s = s * q + 1 / i; return 2 * z * s + k * .6931471805599453; }
export const pow = (x, y) => x > 0 ? exp(y * log(x)) : y === 0 ? 1 : 0; // for x >= 0
