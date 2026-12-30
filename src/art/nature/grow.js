// Building blocks for plants: a skeleton of branches (drawn as ribbons that turn to the viewer) and leaf cards. All numbers in metres, y up, foot of the plant at the origin.
import { rng } from '../kit.js';
export { rng };
export const TAU = Math.PI * 2, clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dist = (a, b) => len(sub(a, b)), lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const ball = r => { for (;;) { const p = [r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)], l = len(p); if (l < 1 && l > .05) return p; } };
export const curveAt = (pts, t) => { for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const a = pts[i - 1], b = pts[i], u = (t - a[0]) / (b[0] - a[0]); return mix(a[1], b[1], u * u * (3 - 2 * u) * .5 + u * .5); } return pts[pts.length - 1][1]; };

// What a card or ribbon is coloured with: 0-4 leaves, 5 trunk, 6 branches, 7 upper trunk. The renderer gives each slot a texture layer and a tint per season and tree.
export const SLOT = { A: 0, B: 1, C: 2, D: 3, E: 4, TRUNK: 5, LIMB: 6, UPPER: 7 };
// Card kinds: FREE turns towards the viewer around its middle, AXIS stands on its foot and turns around its own axis, FIXED is a strip of a frond or bough that keeps its place.
// CORE (free) and WHOLE (on an axis) are only seen from afar, where they stand in for the small cards that are no longer drawn.
export const FREE = 0, AXIS = 1, FIXED = 2, CORE = 3, WHOLE = 4;

export class Plant {
  constructor(seed) { this.r = rng(seed); this.cards = []; this.trunk = []; this.limbs = []; this.c = [0, 1, 0]; this.R = 1; this.Ry = 1; this.group = 1; this.min = 6; }
  // round spray of leaves: middle p, outward direction d, light normal n, width s
  spray(p, d, n, s, { ao = 1, slot = 0, roll = 0, asp = 1, max = 2.4, core = false } = {}) { this.cards.push({ p, a: [p[0], p[1], p[2], s, ...unit(d), roll, ...unit(n), ao, s * max, asp, this.r(), slot + 8 * (core ? CORE : FREE)] }); }
  // card on an axis: foot p, direction d, length L, width w. flip = the cell hangs from its upper edge; taper = width at the far end / width at the foot (0 = as wide)
  stand(p, d, n, L, w, { ao = 1, slot = 0, flip = false, max = 1.7, taper = 0, far = false, first = false } = {}) { this.cards.push({ first, p: add(p, unit(d), L * .5), a: [...p, L, ...unit(d), w, ...unit(n), ao, max, flip ? -(taper || 1) : taper, this.r(), slot + 8 * (far ? WHOLE : AXIS)] }); }
  // strip between a and b: sa = half width vector at a, ratio = width at b / width at a, v along the cell, uc/uh = middle and half width in the cell
  strip(a, b, sa, ratio, v0, v1, { ao = 1, slot = 0, uc = .5, uh = .49, last = false } = {}) { this.cards.push({ last, p: lerp3(a, b, .5), a: [...a, v0, ...b, v1, ...sa, ao, ratio, Math.round(uc * 1000) + uh, this.r(), slot + 8 * FIXED] }); }
  // branch along points with radii
  limb(pts, rad, slot = SLOT.LIMB, list = this.limbs) { const n = pts.length; let v = this.r() * 4; for (let i = 0; i < n - 1; i++) { const t0 = unit(sub(pts[i + 1], pts[Math.max(0, i - 1)])), t1 = unit(sub(pts[Math.min(n - 1, i + 2)], pts[i])); list.push({ w: (rad[i] + rad[i + 1]) / 2, a: [...pts[i], rad[i], ...pts[i + 1], rad[i + 1], ...t0, v, ...t1, slot] }); v += dist(pts[i], pts[i + 1]) / 1.6; } return this; }
  stem(pts, rad, slot = SLOT.TRUNK) { return this.limb(pts, rad, slot, this.trunk); }
  // Order of the cards: any first part of the list covers the whole crown evenly, so fewer (and larger) cards can be drawn from afar.
  finish() {
    const g = this.group, C = this.cards, N = Math.floor(C.length / g), core = []; let rest = []; for (let i = 0; i < N; i++) (C[i * g].a[15] >= 24 ? core : rest).push(i); const tail = rest.filter(i => C[i * g].last); rest = [...rest.filter(i => C[i * g].first), ...rest.filter(i => !C[i * g].first && !C[i * g].last)]; const lead = rest.filter(i => C[i * g].first).length; // `first`: cards that must not go missing, like the tip of a spruce; `last`: details only for the near view
    const pos = rest.map(i => C[i * g].p), d = new Float32Array(rest.length).fill(1e9), out = []; let cur = 0; for (let k = 0; k < rest.length; k++) { if (k < lead) cur = k; else if (k) { let m = -1; for (let i = 0; i < d.length; i++) if (d[i] > m) { m = d[i]; cur = i; } } out.push(rest[cur]); const p = pos[cur]; d[cur] = -1; for (let i = 0; i < d.length; i++) if (d[i] >= 0) { const q = pos[i], e = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (e < d[i]) d[i] = e; } }
    if (g > 1) for (let i = 0; i < C.length; i++) C[i].a[14] = C[i - i % g].a[14]; // one random value per frond: its pieces must sway together
    this.cards = [...core, ...out, ...tail].flatMap(i => C.slice(i * g, i * g + g)); this.limbs.sort((a, b) => b.w - a.w); delete this.r; return this;
  }
}
// Line of k steps from p along d. pull = drift of the direction (e.g. [0, .4, 0] rises), wob = unrest.
export function bend(r, p, d, L, k, { wob = .08, pull = [0, 0, 0] } = {}) { const o = [p]; d = unit(d); for (let i = 0; i < k; i++) { d = unit([d[0] + r.range(-wob, wob) + pull[0] / k, d[1] + r.range(-wob, wob) + pull[1] / k, d[2] + r.range(-wob, wob) + pull[2] / k]); p = add(p, d, L / k); o.push(p); } return o; }

// Skeleton that reaches every target point: each new branch starts at the nearest suitable place of what has grown so far; thickness follows the load it carries.
export class Skeleton {
  constructor(r) { this.r = r; this.n = []; } // node: p, parent, load, dir
  chain(pts, parent = -1) { for (const p of pts) { this.n.push({ p, q: parent, load: 0, d: parent < 0 ? [0, 1, 0] : unit(sub(p, this.n[parent].p)) }); parent = this.n.length - 1; } return parent; }
  reach(t, { rise = .35, from = 0, bow = .22, step = .55 } = {}) {
    const N = this.n; let best = 1e9, k = 0; for (let i = from; i < N.length; i++) { const p = N[i].p, v = sub(t, p), h = Math.hypot(v[0], v[2]), l = len(v), low = p[1] + h * rise - t[1], c = l * (1 + .25 * (1 - dot(v, N[i].d) / (l || 1))) + (low > 0 ? low * 2.2 : 0) + (N[i].end ? .8 : 0); if (c < best && l > .05) { best = c; k = i; } }
    const a = N[k], L = dist(a.p, t), m = Math.max(2, Math.round(L / step)), c1 = add(lerp3(a.p, t, .45), [this.r.range(-1, 1) * L * .10, -L * bow * .5 + a.d[1] * L * .10, this.r.range(-1, 1) * L * .10]), c0 = add(a.p, a.d, L * .22), pts = []; for (let i = 1; i <= m; i++) { const u = i / m, w = 1 - u; pts.push([0, 1, 2].map(j => a.p[j] * w * w * w + 3 * c0[j] * w * w * u + 3 * c1[j] * w * u * u + t[j] * u * u * u)); }
    const e = this.chain(pts, k); this.n[e].end = true; for (let i = e; i >= 0; i = this.n[i].q) this.n[i].load++; return e;
  }
  // Writes all branches into the plant. tip = thinnest radius, pow = how fast it thickens; trunkTo = number of nodes that belong to the stem.
  emit(plant, { tip = .018, pow = .46, trunkTo = 0, stem = null, slot = SLOT.LIMB, upper = 0 } = {}) {
    const N = this.n, kids = N.map(() => []); N.forEach((a, i) => { if (a.q >= 0) kids[a.q].push(i); }); const rad = N.map((a, i) => i < trunkTo ? stem[i] : tip * Math.pow(Math.max(1, a.load), pow)); const done = new Uint8Array(N.length);
    const run = i => { let line = [N[i].q, i], j = i; done[i] = 1; for (;;) { let b = -1; for (const c of kids[j]) if (!done[c] && (b < 0 || N[c].load > N[b].load)) b = c; if (b < 0) break; done[b] = 1; line.push(b); j = b; } const R = line.map(q => rad[q]); R[0] = Math.min(R[0], R[1] * 1.35); if (line[line.length - 1] >= 0) R[R.length - 1] *= .55; plant.limb(line.map(q => N[q].p), R, slot); };
    for (let i = trunkTo; i < N.length; i++) if (!done[i]) run(i); return rad;
  }
}
// Points spread evenly over a region: gen() proposes, the farthest of `tries` proposals wins.
export function scatter(k, gen, tries = 14) { const P = []; for (let i = 0; i < k; i++) { let best = null, bd = -1; for (let t = 0; t < tries; t++) { const c = gen(); let d = 1e9; for (const q of P) d = Math.min(d, (c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2 + (c[2] - q[2]) ** 2); if (d > bd) { bd = d; best = c; } } P.push(best); } return P; }
// Stem with a flared foot and short roots.
export function trunkLine(plant, r, H, r0, { lean = .06, wob = .05, top = .35, k = 9, roots = 5, flare = 1.55, x = 0, z = 0, dir = null, slot = SLOT.TRUNK } = {}) {
  const a = dir ?? r.range(0, TAU), l = lean * r.range(.4, 1), pts = bend(r, [x, 0, z], [Math.cos(a) * l, 1, Math.sin(a) * l], H, k, { wob, pull: [0, .12, 0] }), rad = pts.map((p, i) => r0 * mix(1, top, Math.pow(i / k, .9))); const p0 = [], q0 = []; const d0 = unit(sub(pts[1], pts[0]));
  for (const [h, f] of [[-.35, 1.9], [0, flare], [.16, 1 + (flare - 1) * .5], [.42, 1 + (flare - 1) * .16]]) { p0.push(add(pts[0], d0, h * Math.max(.5, r0 / .28))); q0.push(r0 * f); }
  const j = pts.findIndex(p => p[1] > p0[3][1] + .15), P = [...p0, ...pts.slice(Math.max(1, j))], R = [...q0, ...rad.slice(Math.max(1, j))], e = pts.length - 1; if (rad[e] > .05) { P.push(add(pts[e], unit(sub(pts[e], pts[e - 1])), rad[e] * 2.6)); R.push(rad[e] * .22); } plant.stem(P, R, slot); // a thick stem that ends in a crown closes to a point, never flat
  for (let i = 0; i < roots; i++) { const b = (i + r.range(-.3, .3)) / roots * TAU, c = [Math.cos(b), 0, Math.sin(b)], w = r0 * r.range(.30, .48), L = r0 * r.range(1.9, 3.2); plant.limb([add(add(pts[0], [0, r0 * r.range(1.0, 1.7), 0]), c, r0 * .55), add(add(pts[0], [0, r0 * .40, 0]), c, r0 * 1.35), add(add(pts[0], [0, -r0 * .25, 0]), c, L)], [w * .9, w, w * .5], slot); }
  return { pts, rad };
}
