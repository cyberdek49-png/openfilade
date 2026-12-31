// Masonry of the old halls inside the mountains (map.halls, docs/design/maps-contract.md 4): walls with niches and half pillars round every room and along the corridors, piers at the corners, arches at the mouths of the corridors, a mosaic, fires. Parts: hall_* in art/props.js.
// Walls whose face looks to the camera stand 6 m high, those that turn their back to it are cut down to the knee, as in an open house. Seen from a drone all of them stand.
//   rects(map) floor of all halls as turned rectangles [x, y, cos, sin, half length, half width], for the ground shader;   plan(hall) where the parts stand (pure, for tests)
//   const W = new Masonry(gfx, bank, map);   await W.load();   W.show(on, k, all)  on = one flag per hall, k = direction of the camera in steps of 15 degrees, all = nothing cut down
import { Batch, lodOf, mat, pose } from './bank.js';
import { M, TEAM } from '../art/mats.js';
const { min, max, abs, floor, cos, sin, hypot, round, atan2, PI } = Math, PIECE = 4.8, LODS = [0, .06, .14, .32, -.6];
export const rectsOf = h => [...h.rooms.map(r => [r.x, r.y, cos(r.dir), sin(r.dir), r.hx, r.hy]), ...h.ways.map(w => { const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], l = hypot(dx, dy), L = l + (w.gate >= 0 ? 1.6 : 0); return [w.a[0] + dx / l * L / 2, w.a[1] + dy / l * L / 2, dx / l, dy / l, L / 2, w.w / 2]; })];
export const rects = map => (map.halls || []).flatMap(rectsOf);
// metres from (x, y) to the floor of a hall, below 0 on it
export const outside = (R, x, y) => { let d = 1e9; for (const [X, Y, c, s, a, b] of R) { const u = abs((x - X) * c + (y - Y) * s) - a, v = abs(-(x - X) * s + (y - Y) * c) - b; d = min(d, hypot(max(u, 0), max(v, 0)) + min(max(u, v), 0)); } return d; };

export function plan(h) {
  const R = rectsOf(h), nr = h.rooms.length, walls = [], piers = [], arches = [], hash = (a, b) => { const s = sin(a * 12.9898 + b * 78.233 + h.x) * 43758.5453; return s - floor(s); };
  const on = (r, x, y) => abs((x - r[0]) * r[2] + (y - r[1]) * r[3]) < r[4] && abs(-(x - r[0]) * r[3] + (y - r[1]) * r[2]) < r[5];
  R.forEach((r, k) => {
    const [X, Y, c, s, hx, hy] = r, room = k < nr, end = room || !(h.ways[k - nr].gate >= 0) ? 0 : 4.6; // the last metres before the gate belong to the gate
    for (const [nx, ny, d, half] of room ? [[-c, -s, hx, hy], [c, s, hx, hy], [s, -c, hy, hx], [-s, c, hy, hx]] : [[s, -c, hy, hx], [-s, c, hy, hx]]) {
      const mx = X - nx * d, my = Y - ny * d, ux = ny, uy = -nx, st = .2, n = round(half * 2 / st), runs = []; let a = null; // the face looks along n, the wall runs along u
      for (let i = 0; i <= n; i++) { const t = -half + i * st, px = mx + ux * t, py = my + uy * t, free = !R.some((q, j) => j !== k && on(q, px - nx * .3, py - ny * .3)) && !(end && (px - X) * c + (py - Y) * s > hx - end); if (free && a === null) a = t; if ((!free || i === n) && a !== null) { const b = free ? half : t - st / 2; if (b - a > .7) runs.push([a > -half + .3 ? a - st / 2 : -half, b]); a = null; } }
      runs.forEach(([a, b], i) => {
        const l = b - a, m = max(1, round(l / PIECE)), sx = l / m / PIECE; for (let e = 0; e < m; e++) { const t = a + (e + .5) * l / m, f = hash(e * 3.1 + i, k * 7 + nx * 3 + ny); walls.push({ x: mx + ux * t, y: my + uy * t, a: atan2(uy, ux), nx, ny, s: sx, id: sx < .6 ? 'hall_wall' : room && m > 2 && (e & 1) ? 'hall_wall_niche' : f > .93 && e && e < m - 1 ? 'hall_wall_broken' : 'hall_wall' }); }
        // piers: at the corners of a room, and where a corridor opens
        for (const [t, g] of [[a, 1], [b, -1]]) { const x = mx + ux * t, y = my + uy * t, inner = abs(abs(t) - half) < .35; if (inner && !room) continue; if (inner && piers.some(p => hypot(p.x - x, p.y - y) < .8)) { const p = piers.find(p => hypot(p.x - x, p.y - y) < .8); p.N.push([nx, ny]); continue; } const ox = nx + ux * (inner ? g : -g), oy = ny + uy * (inner ? g : -g); piers.push({ x, y, a: atan2(oy, ox) - PI / 4, N: [[nx, ny]] }); }
        // arch over the opening up to the next piece of the same wall
        const q = runs[i + 1]; if (room && q) { const g = q[0] - b, t = (b + q[0]) / 2, x = mx + ux * t, y = my + uy * t, w = R.find((o, j) => j >= nr && on(o, x, y)); if (g > 8.4 && g < 13 && w && abs(w[2] * nx + w[3] * ny) > .9) arches.push({ x: x - nx * .4, y: y - ny * .4, a: atan2(uy, ux), nx, ny, s: g / 9.6 }); }
      });
    }
  });
  const fires = []; h.rooms.forEach((o, k) => { const c = cos(o.dir), s = sin(o.dir); const L = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = a * (o.hx - 1.5), v = b * (o.hy - 1.5); return { x: o.x + c * u - s * v, y: o.y + s * u + c * v, a: o.dir }; }).filter(p => outside(R.slice(nr), p.x, p.y) > .8); if (k && L.length > 2) { const p = L[0]; L.sort((a, b) => hypot(b.x - p.x, b.y - p.y) - hypot(a.x - p.x, a.y - p.y)); L.splice(1, L.length - 1, L[0] === p ? L[1] : L[0]); L[0] = p; } fires.push(...L); }); // none in the way of a corridor; four in the first room, two in the others
  return { walls, piers, arches, fires };
}

export class Masonry {
  constructor(gfx, bank, map) { this.g = gfx; this.bank = bank; this.map = map; this.B = {}; this.m = mat(); this.p = [M.camo_east, 0, 0, 0]; this.q = [0, 0, 0, 0]; this.t = [...TEAM[4], 1]; this.halls = map.halls.map(h => ({ h, ...plan(h) })); this.key = ''; }
  load() {
    const L = [['hall_wall', 1], ['hall_wall', 2], ['hall_wall_niche', 1], ['hall_wall_niche', 2], ['hall_wall_broken', 1], ['hall_wall_low', 1], ['hall_corner', 1], ['hall_corner_low', 1], ['hall_arch', 1, { w: 9.6 }], ['hall_floor_mosaic', 1], ['brazier', 1]]; return Promise.all(L.map(([id, seed, more]) => this.bank.load({ kind: 'prop', id, args: { seed, theme: this.map.theme, ...more }, lods: LODS }, 3).then(r => { this.B[id + seed] = r.parts.map(p => new Batch(this.g, p.lods, 48, { cut: p.cut, dirt: .15, shadow: false })); this.key = ''; }).catch(e => console.warn('hall', id, e.message)))).then(() => { this.ready = true; });
  }
  add(id, x, h, y, a, sx = 1, sy = 1) { const B = this.B[id], m = this.m; if (!B) return; pose(m, x, h, y, -a); for (const i of [0, 1, 2]) m[i] *= sx; for (const i of [4, 5, 6]) m[i] *= sy; for (const b of B) b.add(m, this.p, this.q, this.t); }
  show(on, k, all) {
    const key = on.join('') + ',' + k + ',' + (all ? 1 : 0) + ',' + lodOf(this.g.U.uPxM.value); if (key === this.key) return; this.key = key; const lod = lodOf(this.g.U.uPxM.value), a = k * PI / 12, cx = cos(a), cy = sin(a), high = (nx, ny) => all || nx * cx + ny * cy > -.05; for (const B of Object.values(this.B)) for (const b of B) b.begin(lod);
    this.halls.forEach((o, i) => {
      if (!on[i]) return; const F = o.h.floor; o.walls.forEach((w, j) => high(w.nx, w.ny) ? this.add(w.id === 'hall_wall_broken' ? w.id + 1 : w.id + (1 + j % 2), w.x, F, w.y, w.a, w.s) : this.add('hall_wall_low1', w.x, F, w.y, w.a, w.s));
      for (const p of o.piers) this.add(p.N.some(n => high(...n)) ? 'hall_corner1' : 'hall_corner_low1', p.x, F, p.y, p.a); for (const p of o.arches) if (high(p.nx, p.ny)) this.add('hall_arch1', p.x, F, p.y, p.a, p.s); for (const p of o.fires) this.add('brazier1', p.x, F, p.y, p.a, 1.25, 1.25); const r = o.h.rooms[0]; this.add('hall_floor_mosaic1', r.x, F - .035, r.y, r.dir, 1.3);
    });
    for (const B of Object.values(this.B)) for (const b of B) b.end();
  }
  dispose() { for (const B of Object.values(this.B)) for (const b of B) b.dispose(); this.B = {}; }
}
