// Buildings as cells: walls with openings, floors, stairs, collapse. Soldiers inside use straight lines between cells.
import { CELL, STOREY, OPEN, P_NONE, P_WALL, P_WIN, P_DOOR, P_BIGWIN, P_GATE, P_PART, P_PDOOR, P_RAIL, D_OK, D_HOLED, D_BREACH, D_GONE, C_OK, C_HURT, C_DOWN } from './bconst.js';
import { clamp, sin, cos, atan2, sqrt, PI, square } from './gmath.js';
import { F_BLD, F_INF, F_VEH, F_WHL } from './grid.js';

const TOUGH = { block5: 2.2, block9: 2.4, block_tower: 2.4, office: 1.8, factory_hall: 1.7, warehouse: 1.3, church: 1.8, town_hall: 1.6, village_school: 1.5, shed: .35, barn: .6, dacha: .7, garage_row: .9 };
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export class Building {
  constructor(r, w) {
    const p = r.plan; this.id = r.id; this.type = r.type; this.x = r.x; this.y = r.y; this.dir = r.dir; this.z0 = r.z0; this.seed = r.seed; this.plan = p; this.w = w; this.cw = p.cw; this.cd = p.cd; this.ns = p.ns; this.hx = p.cw * CELL / 2; this.hy = p.cd * CELL / 2; this.c = cos(r.dir); this.s = sin(r.dir);
    const n = p.cw * p.cd * p.ns; this.dwu = new Uint8Array(p.wu.length); this.dwv = new Uint8Array(p.wv.length); this.dc = new Uint8Array(n); this.dr = new Uint8Array(p.cw * p.cd); this.rub = new Uint8Array(p.cw * p.cd); this.hp = new Float32Array(n).fill(100 * (TOUGH[r.type] || 1)); this.maxHp = 100 * (TOUGH[r.type] || 1); this.flat = p.roof?.kind === 'flat'; this.ver = 0; this.dead = false; this.owner = -1; this.men = 0;
    this.stairAt = new Map(); for (const s of p.stairs || []) this.stairAt.set(s.i + p.cw * (s.j + p.cd * s.s), s); this.findPosts();
  }
  local(x, y) { const dx = x - this.x, dy = y - this.y; return [dx * this.c + dy * this.s + this.hx, -dx * this.s + dy * this.c + this.hy]; }
  world(u, v) { const a = u - this.hx, b = v - this.hy; return [this.x + a * this.c - b * this.s, this.y + a * this.s + b * this.c]; }
  floorZ(s) { return this.z0 + s * STOREY + (s >= this.ns ? .05 : .12); }
  cell(u, v) { const i = Math.floor(u / CELL), j = Math.floor(v / CELL); return i < 0 || j < 0 || i >= this.cw || j >= this.cd ? -1 : i + this.cw * j; }
  has(i, j, s) { if (i < 0 || j < 0 || i >= this.cw || j >= this.cd) return false; if (s === -1) return !!this.plan.basement; if (s === this.ns) return this.flat && this.plan.room[i + this.cw * (j + this.cd * (this.ns - 1))] > 0 && this.dc[i + this.cw * (j + this.cd * (this.ns - 1))] < C_DOWN && this.dr[i + this.cw * j] < C_DOWN; if (s < 0 || s > this.ns) return false; const c = i + this.cw * (j + this.cd * s); return this.plan.room[c] > 0 && this.dc[c] < C_DOWN; }
  // Panel on side d (0:+u 1:+v 2:-u 3:-v) of a cell: [type, damage, array 'u'|'v', index]
  panel(i, j, s, d) { if (d === 0 || d === 2) { const k = i + (d === 0 ? 1 : 0) + (this.cw + 1) * (j + this.cd * s); return [this.plan.wu[k], this.dwu[k], 0, k]; } const k = i + this.cw * (j + (d === 1 ? 1 : 0) + (this.cd + 1) * s); return [this.plan.wv[k], this.dwv[k], 1, k]; }
  // May a soldier step through this panel?
  passable(t, dm) { return t === P_NONE || t === P_DOOR || t === P_PDOOR || t === P_GATE || dm >= D_BREACH; }
  opening(t, dm, a, h, sight) { // a = distance from the panel centre, h = height above the floor. Returns share that gets through.
    if (dm === D_GONE) return h < .5 ? .3 : 1; const o = OPEN[t]; if (dm === D_BREACH && a < .85 && h > .1 && h < 2.0) return 1; if (!o) return dm === D_HOLED && sight ? .06 : 0; if (a * 2 < o[0] && h > o[1] && h < o[2]) return sight ? (t === P_WIN || t === P_BIGWIN) ? (dm ? .8 : .6) : (t === P_DOOR || t === P_PDOOR || t === P_GATE) ? (dm ? 1 : .15) : 1 : (t === P_DOOR || t === P_PDOOR) && !dm ? .35 : 1; return 0;
  }
  // Walks a ray through the cells. visit(t, share) is called at every wall or slab with the share that gets through; return true to stop.
  walk(x0, y0, z0, dx, dy, dz, tMax, sight, visit) {
    const { cw, cd, ns } = this, [u0, v0] = this.local(x0, y0), du = dx * this.c + dy * this.s, dv = -dx * this.s + dy * this.c, Z = z0 - this.z0, W = cw * CELL, D = cd * CELL, e = 1e-9; let t0 = 0, t1 = tMax;
    if (Math.abs(du) < e) { if (u0 <= 0 || u0 >= W) return; } else { let a = -u0 / du, b = (W - u0) / du; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); }
    if (Math.abs(dv) < e) { if (v0 <= 0 || v0 >= D) return; } else { let a = -v0 / dv, b = (D - v0) / dv; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); } if (t0 > t1) return;
    let i = clamp(Math.floor((u0 + du * (t0 + 1e-4)) / CELL), 0, cw - 1), j = clamp(Math.floor((v0 + dv * (t0 + 1e-4)) / CELL), 0, cd - 1), t = t0; const si = du > 0 ? 1 : -1, sj = dv > 0 ? 1 : -1;
    const side = (T, uSide, I, J) => { const h = Z + dz * T, s = Math.floor(h / STOREY); if (s < 0) return true; if (s >= ns) return false; const l = uSide ? v0 + dv * T - (J + .5) * CELL : u0 + du * T - (I + .5) * CELL; const k = uSide ? I + (cw + 1) * (J + cd * s) : I + cw * (J + (cd + 1) * s); const ty = uSide ? this.plan.wu[k] : this.plan.wv[k], dm = uSide ? this.dwu[k] : this.dwv[k]; if (ty === P_NONE) return false; return visit(T, this.opening(ty, dm, Math.abs(l), h - s * STOREY, sight), ty === P_PART || ty === P_PDOOR); };
    if (t0 > 0) { // entering from outside through the first wall
      const uIn = Math.abs(du) > e && Math.abs((du > 0 ? -u0 / du : (W - u0) / du) - t0) < 1e-6; if (side(t0, uIn, uIn ? (du > 0 ? 0 : cw) : i, uIn ? j : (dv > 0 ? 0 : cd))) return; }
    for (let g = 0; g < cw + cd + 4; g++) {
      const ta = Math.abs(du) < e ? 1e9 : ((i + (si > 0 ? 1 : 0)) * CELL - u0) / du, tb = Math.abs(dv) < e ? 1e9 : ((j + (sj > 0 ? 1 : 0)) * CELL - v0) / dv, tn = Math.min(ta, tb, tMax);
      const ha = Z + dz * t, hb = Z + dz * tn; let sa = Math.floor(ha / STOREY), sb = Math.floor(hb / STOREY); if (sa !== sb) { const up = sb > sa ? 1 : -1; while (sa !== sb) { const lv = up > 0 ? sa + 1 : sa; if (lv >= 0 && lv <= ns) { const c = i + cw * j; let solid = false; if (lv === ns) solid = this.plan.room[c + cw * cd * (ns - 1)] > 0 && this.dr[c] < C_DOWN && this.dc[c + cw * cd * (ns - 1)] < C_DOWN; else if (lv > 0) solid = this.plan.room[c + cw * cd * lv] > 0 && this.dc[c + cw * cd * lv] < C_DOWN && !this.stairAt.has(c + cw * cd * (lv - 1)); else solid = true; if (solid && visit((lv * STOREY - Z) / dz, 0, false)) return; } sa += up; } }
      if (tn >= tMax) return; if (ta <= tb) { if (side(ta, true, i + (si > 0 ? 1 : 0), j)) return; i += si; if (i < 0 || i >= cw) return; } else { if (side(tb, false, i, j + (sj > 0 ? 1 : 0))) return; j += sj; if (j < 0 || j >= cd) return; } t = tn;
    }
  }
  through(x0, y0, z0, x1, y1, z1) { let k = 1; this.walk(x0, y0, z0, x1 - x0, y1 - y0, z1 - z0, 1, true, (t, s) => { if (t > .985 || t < .004) return false; k *= s; return k < .1; }); return k < .1 ? 0 : k; }
  trace(x0, y0, z0, dx, dy, dz, from, rnd, pierce) { let r = -1; this.walk(x0, y0, z0, dx, dy, dz, 400, false, (t, s, part) => { if (t < .35) return false; if (s >= 1 || rnd() < s + (1 - s) * (part ? .45 + pierce * .5 : pierce * .35)) return false; r = t; return true; }); return r; }

  // Firing posts: behind windows and along the parapet of flat roofs.
  findPosts() {
    const P = this.posts = []; const { cw, cd, ns } = this; this.doors = [];
    for (let s = 0; s < ns; s++) for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) { if (!this.has(i, j, s)) continue; for (let d = 0; d < 4; d++) { const [a, b] = DIRS[d]; if (this.plan.room[(i + a) + cw * ((j + b) + cd * s)] > 0 && i + a >= 0 && i + a < cw && j + b >= 0 && j + b < cd) continue; const [t, dm, arr, k] = this.panel(i, j, s, d), cu = (i + .5) * CELL, cv = (j + .5) * CELL; if (dm < D_GONE && (t === P_WIN || t === P_BIGWIN || dm === D_BREACH)) for (const o of t === P_BIGWIN ? [-.75, .75] : [-.36, .36]) P.push({ s, i, j, d, u: cu + a * 1.28 - b * o, v: cv + b * 1.28 + a * o, a: this.dir + d * PI / 2, by: -1, arr, k }); if (s === 0 && this.passable(t, dm)) this.doors.push({ i, j, d, u: cu + a * 2.6, v: cv + b * 2.6, w: t === P_GATE ? 3 : 1.1 }); } }
    if (this.flat) for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) if (this.has(i, j, ns)) for (let d = 0; d < 4; d++) { const [a, b] = DIRS[d]; if (this.has(i + a, j + b, ns)) continue; const cu = (i + .5) * CELL, cv = (j + .5) * CELL; for (const o of [-.9, .9]) P.push({ s: ns, i, j, d, u: cu + a * 1.3 - b * o, v: cv + b * 1.3 + a * o, a: this.dir + d * PI / 2, by: -1 }); }
    for (const p of P) { const [x, y] = this.world(p.u, p.v); p.x = x; p.y = y; p.z = this.floorZ(p.s); } for (const d of this.doors) { const [x, y] = this.world(d.u, d.v); d.x = x; d.y = y; }
    if (!this.doors.length) for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) if (this.has(i, j, 0)) for (let d = 0; d < 4; d++) { const [a, b] = DIRS[d], [t] = this.panel(i, j, 0, d); if (t === P_WIN && !this.has(i + a, j + b, 0)) { const u = (i + .5) * CELL + a * 2.6, v = (j + .5) * CELL + b * 2.6, [x, y] = this.world(u, v); this.doors.push({ i, j, d, u, v, x, y, w: 1, win: true }); } }
  }
  // Route between two cells, as local points: [{u, v, s}, ...]; null if there is none.
  route(i0, j0, s0, i1, j1, s1, all) {
    const { cw, cd, ns } = this, L = ns + 2, id = (i, j, s) => i + cw * (j + cd * (s + 1)), n = cw * cd * L, from = new Int32Array(n).fill(-2), Q = [id(i1, j1, s1)]; if (!this.has(i0, j0, s0) || !this.has(i1, j1, s1)) return null; from[Q[0]] = -1; const goal = id(i0, j0, s0); let h = 0;
    while (h < Q.length && (all || from[goal] === -2)) { const q = Q[h++], i = q % cw, j = ((q / cw) | 0) % cd, s = ((q / (cw * cd)) | 0) - 1; for (let d = 0; d < 4; d++) { const a = i + DIRS[d][0], b = j + DIRS[d][1]; if (!this.has(a, b, s)) continue; const p = id(a, b, s); if (from[p] !== -2) continue; if (s >= 0 && s < ns) { const [t, dm] = this.panel(i, j, s, d); if (!this.passable(t, dm)) continue; } from[p] = q; Q.push(p); }
      const c = i + cw * (j + cd * Math.max(0, s)); const up = s === -1 ? this.stairAt.has(i + cw * j) : s < ns && (this.stairAt.has(c) || s === ns - 1 && this.flat && this.topStair() === i + cw * j), dn = s === 0 ? this.plan.basement && this.stairAt.has(i + cw * j) : s === ns ? this.topStair() === i + cw * j : s > 0 && this.stairAt.has(c - cw * cd); if (up && this.has(i, j, s + 1)) { const p = id(i, j, s + 1); if (from[p] === -2) { from[p] = q; Q.push(p); } } if (dn && this.has(i, j, s - 1)) { const p = id(i, j, s - 1); if (from[p] === -2) { from[p] = q; Q.push(p); } } }
    if (all) return from; if (from[goal] === -2) return null; const out = []; for (let q = goal; q >= 0; q = from[q]) out.push({ u: (q % cw + .5) * CELL, v: (((q / cw) | 0) % cd + .5) * CELL, s: ((q / (cw * cd)) | 0) - 1 }); return out;
  }
  // Every place one gets to from this cell, by cellNo(); -2 = no way there. Houses can have parts with doors of their own, and tall rooms have high windows without a floor (church tower, halls)
  reach(i, j, s) { return this.route(i, j, s, i, j, s, true); }
  cellNo(i, j, s) { return i + this.cw * (j + this.cd * (s + 1)); }
  topStair() { if (this._ts === undefined) { let b = -1; for (const s of this.plan.stairs || []) if (b < 0 || s.s > b.s) b = s; this._ts = b === -1 ? 0 : b.i + this.cw * b.j; } return this._ts; }
  // Explosion at a world point. pw = blast strength (a tank shell is about 100). Returns what broke, for effects: {cells, walls}
  blast(x, y, z, pw, r) {
    const [u, v] = this.local(x, y), h = z - this.z0, { cw, cd, ns, plan } = this, out = { cells: 0, walls: 0, down: [] }, lost = [], col = new Uint8Array(cw * cd); if (u < -r - 1 || v < -r - 1 || u > cw * CELL + r + 1 || v > cd * CELL + r + 1) return out; const rnd = () => this.w.rng.f();
    const hitP = (A, D, k, du, dv, dh) => { const t = A[k]; if (!t || D[k] === D_GONE) return; const d = sqrt(du * du + dv * dv + dh * dh); if (d > r + 1.5) return; const f = pw * (1 - d / (r + 1.5)) * (t === P_PART || t === P_PDOOR ? 2.2 : 1) / Math.sqrt(this.maxHp / 100) * (.75 + rnd() * .5); const n = f > 105 ? D_GONE : f > 46 ? D_BREACH : f > 7 ? D_HOLED : 0, o = D[k]; if (n > o) D[k] = n; else if (n && n === o && n < D_GONE && f > 25 && rnd() < .5) D[k] = n + 1; if (D[k] !== o) out.walls++; };
    for (let s = 0; s < ns; s++) { const dh = h - (s + .5) * STOREY; if (Math.abs(dh) > r + 3) continue; for (let j = 0; j < cd; j++) for (let i = 0; i <= cw; i++) hitP(plan.wu, this.dwu, i + (cw + 1) * (j + cd * s), i * CELL - u, (j + .5) * CELL - v, dh * .8); for (let j = 0; j <= cd; j++) for (let i = 0; i < cw; i++) hitP(plan.wv, this.dwv, i + cw * (j + (cd + 1) * s), (i + .5) * CELL - u, j * CELL - v, dh * .8);
      for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) { const c = i + cw * (j + cd * s); if (!plan.room[c] || this.dc[c] === C_DOWN || col[i + cw * j]) continue; const du = Math.max(0, Math.abs((i + .5) * CELL - u) - 1.4), dv = Math.max(0, Math.abs((j + .5) * CELL - v) - 1.4), d = sqrt(du * du + dv * dv + dh * dh * .7); if (d > r) continue; this.hp[c] -= pw * (1 - d / (r + .01)) * (.8 + rnd() * .4); if (this.hp[c] <= 0) { lost.push([i, j, s]); col[i + cw * j] = s ? 1 : 2; } else if (this.hp[c] < this.maxHp * .55 && !this.dc[c]) { this.dc[c] = C_HURT; out.cells++; } } }
    if (lost.length) { let all = 0, gone = 0; for (let c = 0; c < cw * cd; c++) if (plan.room[c]) { all++; if (this.dc[c] === C_DOWN || col[c] === 2) gone++; } if (!this.dead && gone > all * .58 && this.w.build?.falls) { out.fell = 1; out.cells += lost.length; } /* one blow takes the ground floor: nothing vanishes, the storeys come down one after the other (settle, build.js) */ else for (const [i, j, s] of lost) this.drop(i, j, s, out); }
    if (h > ns * STOREY - 1.5) for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) { const c = i + cw * j, d = sqrt(square((i + .5) * CELL - u) + square((j + .5) * CELL - v)); if (d > r + 1 || this.dr[c] === C_DOWN) continue; const f = pw * (1 - d / (r + 1)); if (f > 40) { this.dr[c] = C_DOWN; out.cells++; } else if (f > 12) this.dr[c] = Math.min(2, this.dr[c] + 1); }
    if (out.cells || out.walls) this.settle(out); return out;
  }
  drop(i, j, s, out) { // this cell and everything above it comes down
    const { cw, cd, ns, plan } = this; for (let k = s; k < ns; k++) { const c = i + cw * (j + cd * k); if (plan.room[c] && this.dc[c] !== C_DOWN) { this.dc[c] = C_DOWN; this.hp[c] = 0; out.cells++; out.down.push([i, j, k]); this.rub[i + cw * j] = Math.min(26, this.rub[i + cw * j] + 4 + Math.floor(this.w.rng.f() * 3)); } for (let d = 0; d < 4; d++) { const [t, , arr, q] = this.panel(i, j, k, d); if (!t) continue; const D = arr ? this.dwv : this.dwu, a = i + DIRS[d][0], b = j + DIRS[d][1], alive = a >= 0 && b >= 0 && a < cw && b < cd && plan.room[a + cw * (b + cd * k)] > 0 && this.dc[a + cw * (b + cd * k)] !== C_DOWN; D[q] = alive ? Math.max(D[q], this.w.rng.f() < .5 ? D_BREACH : D_HOLED) : D_GONE; } } this.dr[i + cw * j] = C_DOWN;
  }
  settle(out) {
    const { cw, cd, ns, plan } = this; let all = 0, down = 0; for (let c = 0; c < cw * cd; c++) if (plan.room[c]) { all++; if (this.dc[c] === C_DOWN) down++; } if (!this.dead && (out.fell || down > all * .58)) { this.dead = true; if (this.w.build?.falls) this.w.build.falls(this); /* storey by storey, sim/build.js */ else for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) if (plan.room[i + cw * j] && this.dc[i + cw * j] !== C_DOWN) this.drop(i, j, 0, out); }
    this.ver++; this.w.grid.restamp(this); this.findPosts(); this._ts = undefined; }
}
