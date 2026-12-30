// Floor plans of civilian buildings: pure data shared by the simulation and the mesh builder (docs/design/buildings-contract.md).
// No Math.random and no trigonometry: the same random sequence gives the same plan on every machine.
import { P_NONE, P_WALL, P_WIN, P_DOOR, P_BIGWIN, P_GATE, P_PART, P_PDOOR, P_RAIL } from './bconst.js';

// Values of plan.use. 0 in a cell with a room number = under the open sky: walled yard on the ground, roof deck or terrace above. porch = roofed but open at the sides: arcade, loggia, colonnade.
export const USE = { empty: 0, living: 1, bed: 2, kitchen: 3, bath: 4, hall: 5, stairs: 6, shop: 7, office: 8, store: 9, workshop: 10, classroom: 11, nave: 12, stable: 13, porch: 14 };
const { living: LIVING, bed: BED, kitchen: KITCHEN, bath: BATH, hall: HALL, stairs: STAIRS, shop: SHOP, office: OFFICE, store: STORE, workshop: WORK, classroom: CLASS, nave: NAVE, stable: STABLE, porch: PORCH } = USE;

// Size ranges in cells and storeys; opts.cw / cd / ns fix a value.
export const TYPES = {
  house_small: { cw: [2, 3], cd: [2, 2], ns: [1, 1] }, house: { cw: [3, 4], cd: [2, 3], ns: [1, 2] }, farmhouse: { cw: [4, 5], cd: [3, 4], ns: [1, 1] },
  barn: { cw: [3, 5], cd: [2, 3], ns: [1, 1] }, shed: { cw: [1, 2], cd: [1, 1], ns: [1, 1] }, dacha: { cw: [2, 2], cd: [2, 3], ns: [1, 2] },
  shop: { cw: [2, 4], cd: [2, 2], ns: [1, 1] }, village_school: { cw: [5, 7], cd: [3, 3], ns: [1, 2] }, town_hall: { cw: [5, 7], cd: [3, 4], ns: [2, 3] },
  church: { cw: [3, 3], cd: [5, 6], ns: [4, 4] }, block5: { cw: [6, 14], cd: [3, 4], ns: [5, 5] }, block9: { cw: [6, 14], cd: [3, 4], ns: [9, 9] },
  block_tower: { cw: [4, 5], cd: [4, 5], ns: [9, 12] }, office: { cw: [5, 9], cd: [3, 4], ns: [3, 5] }, factory_hall: { cw: [9, 15], cd: [4, 6], ns: [2, 3] },
  warehouse: { cw: [5, 8], cd: [3, 5], ns: [1, 2] }, garage_row: { cw: [3, 8], cd: [2, 2], ns: [1, 1] }, pipe_bridge: { cw: [4, 12], cd: [1, 1], ns: [2, 2] },
  desert_house: { cw: [2, 4], cd: [2, 3], ns: [2, 3] }, desert_villa: { cw: [3, 4], cd: [3, 4], ns: [3, 4] }, desert_shop: { cw: [2, 4], cd: [2, 2], ns: [1, 1] },
  desert_ruin: { cw: [2, 4], cd: [2, 3], ns: [1, 1] },
  // desert ruins: roofs are storeys of their own (decks, roof kind 'deck'), so a house with two floors has ns = 3
  mudhouse_s: { cw: [2, 3], cd: [2, 3], ns: [2, 2] }, mudhouse_m: { cw: [3, 4], cd: [3, 4], ns: [3, 3] }, mudhouse_l: { cw: [4, 6], cd: [4, 5], ns: [4, 4] }, waterwheel: { cw: [4, 5], cd: [3, 3], ns: [3, 3] },
  caravanserai: { cw: [9, 11], cd: [8, 10], ns: [3, 3] }, castle: { cw: [8, 10], cd: [7, 9], ns: [4, 4] },
  citywall: { cw: [2, 2], cd: [1, 1], ns: [3, 3] }, citywall_broken: { cw: [3, 4], cd: [1, 1], ns: [3, 3] }, citywall_tower: { cw: [2, 2], cd: [2, 2], ns: [4, 4] }, citywall_gate: { cw: [4, 4], cd: [2, 2], ns: [4, 4] },
  // old town below the mountains
  hiphouse_s: { cw: [2, 3], cd: [2, 2], ns: [2, 2] }, hiphouse_m: { cw: [3, 4], cd: [3, 3], ns: [2, 2] }, flathouse: { cw: [3, 4], cd: [2, 3], ns: [2, 3] }, arcadehouse: { cw: [4, 5], cd: [3, 3], ns: [2, 3] },
  oldtown_hall: { cw: [9, 11], cd: [5, 6], ns: [2, 2] }, clock_tower: { cw: [2, 2], cd: [2, 2], ns: [8, 8] },
};
const MUD = ['mudhouse_s', 'mudhouse_m', 'mudhouse_l', 'waterwheel', 'caravanserai'], FORT = ['castle', 'citywall', 'citywall_broken', 'citywall_tower', 'citywall_gate'], OLD = ['hiphouse_s', 'hiphouse_m', 'flathouse', 'arcadehouse', 'oldtown_hall', 'clock_tower'];

// --- reading a plan ---------------------------------------------------------------------------------------------------
// Sides of a cell: 0:+u 1:+v 2:-u 3:-v (same numbers as stairs.dir)
export const DU = [1, 0, -1, 0], DV = [0, 1, 0, -1];
export const roomAt = (p, i, j, s) => i < 0 || j < 0 || s < 0 || i >= p.cw || j >= p.cd || s >= p.ns ? 0 : p.room[i + p.cw * (j + p.cd * s)];
export const useAt = (p, i, j, s) => roomAt(p, i, j, s) ? p.use[i + p.cw * (j + p.cd * s)] : 0;
const wuI = (p, i, j, s, d) => i + (d === 0 ? 1 : 0) + (p.cw + 1) * (j + p.cd * s), wvI = (p, i, j, s, d) => i + p.cw * (j + (d === 1 ? 1 : 0) + (p.cd + 1) * s);
export const panelAt = (p, i, j, s, d) => d & 1 ? p.wv[wvI(p, i, j, s, d)] : p.wu[wuI(p, i, j, s, d)];
export const stairAt = (p, i, j, s) => { for (const f of p.stairs) if (f.i === i && f.j === j && f.s === s) return f; return null; };
// Flights with a `side` are narrow and hug that wall of their cell: the cell keeps its floor, one steps onto them from the middle of the room and leaves them in the same cell one storey up.
const filled = f => f !== null && f.side === undefined, hugs = (p, i, j, s, d) => { for (const f of p.stairs) if (f.side === d && f.i === i && f.j === j && (f.s === s || f.s === s - 1)) return true; return false; };
// No floor under this cell: a stair comes up through it, or the hall is open to the storey below (same room number below).
export const slabOpen = (p, i, j, s) => { if (s < 1) return false; const r = roomAt(p, i, j, s); return r !== 0 && (r === roomAt(p, i, j, s - 1) || filled(stairAt(p, i, j, s - 1))); };
// Cell under the open sky (yard, roof deck, terrace); isOpen: also arcades, whose walls towards rooms are outside walls
export const isTerrace = (p, i, j, s) => roomAt(p, i, j, s) !== 0 && useAt(p, i, j, s) === 0;
export const isOpen = (p, i, j, s) => roomAt(p, i, j, s) !== 0 && (useAt(p, i, j, s) === 0 || useAt(p, i, j, s) === PORCH);
export const passable = t => t === P_NONE || t === P_DOOR || t === P_PDOOR || t === P_GATE;

// Cells a man can walk to from the outside doors: Uint8Array like room, 1 = reached.
// Stairs that fill their cell are entered from the side opposite to dir and left at the dir side one storey up.
export function reach(p) {
  const { cw, cd, ns } = p, n = cw * cd * ns, seen = new Uint8Array(n), q = [], c = (i, j, s) => i + cw * (j + cd * s), up = new Int8Array(n + cw * cd).fill(-1), slim = new Uint8Array(n + cw * cd), floor = new Uint8Array(n);
  for (const f of p.stairs) if (f.side === undefined) up[c(f.i, f.j, f.s)] = f.dir; else slim[c(f.i, f.j, f.s)] = 1;
  const m = cw * cd; for (let k = 0; k < n; k++) floor[k] = p.room[k] && up[k] < 0 && (k < m || up[k - m] < 0 && p.room[k] !== p.room[k - m]) ? 1 : 0; // ordinary cells one can stand in
  const visit = (i, j, s) => { if (i < 0 || j < 0 || i >= cw || j >= cd || s >= ns) return; const k = c(i, j, s); if (floor[k] && !seen[k]) { seen[k] = 1; q.push(i, j, s); } };
  for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) if (p.room[c(i, j, 0)]) for (let d = 0; d < 4; d++) if (!roomAt(p, i + DU[d], j + DV[d], 0) && passable(panelAt(p, i, j, 0, d))) visit(i, j, 0);
  while (q.length) {
    const s = q.pop(), j = q.pop(), i = q.pop(), e = c(i, j, s); if (slim[e]) visit(i, j, s + 1); if (s && slim[e - m]) visit(i, j, s - 1);
    for (let d = 0; d < 4; d++) {
      const a = i + DU[d], b = j + DV[d]; if (a < 0 || b < 0 || a >= cw || b >= cd || !passable(panelAt(p, i, j, s, d))) continue; visit(a, b, s); const k = c(a, b, s);
      if (up[k] === d && s + 1 < ns) { seen[k] = 1; if (passable(panelAt(p, a, b, s + 1, d))) { seen[k + m] = 1; visit(a + DU[d], b + DV[d], s + 1); } }
      if (s > 0 && up[k - m] === (d + 2) % 4) { seen[k] = 1; if (passable(panelAt(p, a, b, s - 1, d))) { seen[k - m] = 1; visit(a + DU[d], b + DV[d], s - 1); } }
    }
  }
  return seen;
}

// --- building a plan --------------------------------------------------------------------------------------------------
class Builder {
  constructor(cw, cd, ns, R) {
    this.cw = cw; this.cd = cd; this.ns = ns; this.R = R; this.basement = false; this.stairs = [];
    this.room = new Uint8Array(cw * cd * ns); this.use = new Uint8Array(cw * cd * ns); this.wu = new Uint8Array((cw + 1) * cd * ns); this.wv = new Uint8Array(cw * (cd + 1) * ns);
    this.ids = Array.from({ length: ns + 2 }, () => new Uint8Array(260)); // room numbers taken, per storey (index s + 1)
  }
  int(a, b) { return a + Math.floor(this.R() * (b - a + 1)); }
  chance(p) { return this.R() < p; }
  pick(a) { return a[Math.floor(this.R() * a.length)]; }
  at(i, j, s) { return roomAt(this, i, j, s); }
  get(i, j, s, d) { return panelAt(this, i, j, s, d); }
  set(i, j, s, d, t) { if (d & 1) this.wv[wvI(this, i, j, s, d)] = t; else this.wu[wuI(this, i, j, s, d)] = t; }
  // One room over a block of cells; s0 < s1 = a high hall without slabs. Numbers never repeat in neighbouring storeys, because equal numbers mean "no slab between".
  fill(s0, s1, i0, j0, i1, j1, use) {
    let id = 1 + (s0 & 1) * 128; const taken = k => { for (let s = s0 - 1; s <= s1 + 1; s++) if (this.ids[s + 1][k]) return true; return false; }; while (taken(id)) id++;
    for (let s = s0; s <= s1; s++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.add(id, i, j, s, use); return id;
  }
  add(id, i, j, s, use) { const c = i + this.cw * (j + this.cd * s); this.room[c] = id; this.use[c] = use; this.ids[s + 1][id] = 1; }
  // Cuts the free cells of a storey into rooms of 1, 2 or 4 cells.
  split(s, i0, j0, i1, j1, inside = null, big = 0.1) {
    const out = [], free = (i, j) => i <= i1 && j <= j1 && !this.at(i, j, s) && (!inside || inside(i, j));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (!free(i, j)) continue; const r = free(i + 1, j), d = free(i, j + 1), w = [0.32, r ? 0.36 : 0, d ? 0.36 : 0, r && d && free(i + 1, j + 1) ? big * 3 : 0];
      let x = this.R() * (w[0] + w[1] + w[2] + w[3]), k = 0; while (k < 3 && x >= w[k]) x -= w[k++]; while (!w[k]) k--;
      const a = k & 1, b = k >> 1; out.push({ id: this.fill(s, s, i, j, i + a, j + b, BED), s, i0: i, j0: j, i1: i + a, j1: j + b, n: (a + 1) * (b + 1) });
    }
    return out;
  }
  // Uses for rooms: the largest get `big` in order, the smallest `small`, the others `rest` in turn.
  assign(rooms, big, small, rest) {
    const o = rooms.map((r, k) => [r, k]).sort((a, b) => b[0].n - a[0].n || a[1] - b[1]).map(x => x[0]), m = o.length;
    o.forEach((r, k) => { const back = m - 1 - k, use = k < big.length ? big[k] : back < small.length ? small[back] : rest[(k - big.length) % rest.length]; for (let j = r.j0; j <= r.j1; j++) for (let i = r.i0; i <= r.i1; i++) this.use[i + this.cw * (j + this.cd * r.s)] = use; });
  }
  // Walls wherever room numbers change; railings round terraces and open arcades.
  edges(s) {
    const T = (i, j) => isOpen(this, i, j, s), kind = (a, b, ta, tb) => a === b ? P_NONE : !a || !b ? (ta || tb ? P_RAIL : P_WALL) : ta !== tb ? P_WALL : P_PART;
    for (let j = 0; j < this.cd; j++) for (let i = 0; i <= this.cw; i++) this.wu[i + (this.cw + 1) * (j + this.cd * s)] = kind(this.at(i - 1, j, s), this.at(i, j, s), T(i - 1, j), T(i, j));
    for (let j = 0; j <= this.cd; j++) for (let i = 0; i < this.cw; i++) this.wv[i + this.cw * (j + (this.cd + 1) * s)] = kind(this.at(i, j - 1, s), this.at(i, j, s), T(i, j - 1), T(i, j));
  }
  flight(i, j, s, dir, side) { if (side !== undefined) return this.stairs.push({ i, j, s, dir, side }); this.stairs.push({ i, j, s, dir }); this.use[i + this.cw * (j + this.cd * s)] = STAIRS; }
  hugs(i, j, s, d) { return hugs(this, i, j, s, d) || hugs(this, i + DU[d], j + DV[d], s, (d + 2) % 4); } // a narrow flight runs along this panel: no door, no window
  // Opens the two ends of every flight and closes or guards its other sides.
  finishStairs() {
    const open = new Map(), o = (i, j, s, d) => { const k = i + this.cw * (j + this.cd * s); open.set(k, (open.get(k) || 0) | 1 << d); };
    for (const f of this.stairs) if (f.side === undefined) { o(f.i, f.j, f.s, (f.dir + 2) % 4); if (f.s + 1 < this.ns) o(f.i, f.j, f.s + 1, f.dir); }
    for (const [c, mask] of open) {
      const i = c % this.cw, j = Math.floor(c / this.cw) % this.cd, s = Math.floor(c / (this.cw * this.cd)), up = stairAt(this, i, j, s), a = this.at(i, j, s);
      for (let d = 0; d < 4; d++) {
        const b = this.at(i + DU[d], j + DV[d], s); if (!b) continue;
        if (mask >> d & 1) this.set(i, j, s, d, a === b ? P_NONE : this.get(i, j, s, d) === P_WALL ? P_DOOR : P_PDOOR);
        else if (a === b) this.set(i, j, s, d, up && up.dir === d ? P_PART : P_RAIL);
      }
    }
  }
  // Opens doors in partitions until every cell of the storey can be reached. extra = chance of a second way between two rooms.
  connect(s, extra = 0.1) {
    const { cw, cd } = this, from = [2, 8, 1, 4, -30, 14, 14, 9, 3, 3, 9, 1, 9, 5, 12], near = new Set(), stair = (i, j) => filled(stairAt(this, i, j, s)) || filled(stairAt(this, i, j, s - 1));
    for (; ;) {
      const seen = reach(this), cand = [];
      for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) {
        const c = i + cw * (j + cd * s); if (!this.room[c] || seen[c] || slabOpen(this, i, j, s) || stair(i, j)) continue;
        for (let d = 0; d < 4; d++) { const a = i + DU[d], b = j + DV[d], e = this.get(i, j, s, d); if (this.at(a, b, s) && seen[a + cw * (b + cd * s)] && !stair(a, b) && (e === P_PART || e === P_WALL) && !this.hugs(i, j, s, d)) cand.push([from[useAt(this, a, b, s)] + this.R() * 3, i, j, d]); }
      }
      if (!cand.length) break; let k = 0; for (let q = 1; q < cand.length; q++) if (cand[q][0] > cand[k][0]) k = q;
      const [, i, j, d] = cand[k]; this.set(i, j, s, d, this.get(i, j, s, d) === P_WALL ? P_DOOR : P_PDOOR); near.add(this.pair(i, j, s, d));
    }
    if (extra) for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) for (let d = 0; d < 2; d++) {
      const a = i + DU[d], b = j + DV[d]; if (this.get(i, j, s, d) !== P_PART || stair(i, j) || stair(a, b) || near.has(this.pair(i, j, s, d)) || this.hugs(i, j, s, d)) continue;
      if (useAt(this, i, j, s) === BATH || useAt(this, a, b, s) === BATH || !this.chance(extra)) continue; this.set(i, j, s, d, P_PDOOR); near.add(this.pair(i, j, s, d));
    }
  }
  pair(i, j, s, d) { const a = this.at(i, j, s), b = this.at(i + DU[d], j + DV[d], s); return Math.min(a, b) * 256 + Math.max(a, b); }
  // Copies the panels of one storey to another that has the same rooms.
  copyPanels(a, b) { const n = (this.cw + 1) * this.cd, m = this.cw * (this.cd + 1); this.wu.copyWithin(b * n, a * n, (a + 1) * n); this.wv.copyWithin(b * m, a * m, (a + 1) * m); }
  // Calls fn(k, i, j, s, side, use) for every solid outside panel (k = position along that side); a returned type replaces it.
  facade(fn) {
    for (let s = 0; s < this.ns; s++) for (let j = 0; j < this.cd; j++) for (let i = 0; i < this.cw; i++) if (this.at(i, j, s) && !isOpen(this, i, j, s)) for (let d = 0; d < 4; d++) {
      const a = i + DU[d], b = j + DV[d]; if (this.at(a, b, s) && !isOpen(this, a, b, s) || this.get(i, j, s, d) !== P_WALL || this.hugs(i, j, s, d)) continue;
      const t = fn(d & 1 ? i : j, i, j, s, d, useAt(this, i, j, s)); if (t !== undefined) this.set(i, j, s, d, t);
    }
  }
  // At least one window per three cells on every facade of two or more cells, on every storey: the firing posts.
  posts(top = this.ns) {
    for (let s = 0; s < top; s++) for (let d = 0; d < 4; d++) {
      const solid = []; let n = 0, w = 0;
      for (let j = 0; j < this.cd; j++) for (let i = 0; i < this.cw; i++) { if (!this.at(i, j, s) || isOpen(this, i, j, s) || this.at(i + DU[d], j + DV[d], s)) continue; const e = this.get(i, j, s, d); n++; if (e === P_WIN || e === P_BIGWIN) w++; else if (e === P_WALL && !this.hugs(i, j, s, d)) solid.push([i, j]); }
      while (n > 1 && w < Math.ceil(n / 3) && solid.length) { const [i, j] = solid.splice(this.int(0, solid.length - 1), 1)[0]; this.set(i, j, s, d, P_WIN); w++; }
    }
  }
}

// --- layouts ----------------------------------------------------------------------------------------------------------
// Dwelling: entrance hall, optional stairs zigzagging in one cell, rooms cut out of the rest. Returns the column of the front door.
function dwelling(b, { inside = null, front = 0.9, side = 0.5, veranda = false } = {}) {
  const { cw, cd, ns } = b, ok = (i, j) => i >= 0 && j >= 0 && i < cw && j < cd && (!inside || inside(i, j)), jf = cd - 1; let st = null;
  if (ns > 1) { // start cell, stair cell and arrival cell lie in one line: [i, j, i, j, i, j, dir, weight]
    const L = []; for (let j = 0; j < cd; j++) for (let i = 1; i < cw - 1; i++) for (const e of [1, -1]) if (ok(i - 1, j) && ok(i, j) && ok(i + 1, j) && ok(i - e, jf)) L.push([i - e, j, i, j, i + e, j, e > 0 ? 0 : 2, j === jf ? 1 : 4]);
    for (let i = 0; i < cw; i++) for (let j = 1; j < cd - 1; j++) if (ok(i, j - 1) && ok(i, j) && ok(i, j + 1)) L.push([i, j + 1, i, j, i, j - 1, 3, 3]);
    let x = b.R() * L.reduce((a, l) => a + l[7], 0), k = 0; while (k < L.length - 1 && x >= L[k][7]) x -= L[k++][7]; st = L[k];
  }
  const cols = []; for (let i = 0; i < cw; i++) if (ok(i, jf)) cols.push(i); const h = st ? st[0] : b.pick(cols);
  for (let s = 0; s < ns; s++) {
    if (s === 0) { const id = b.fill(0, 0, h, st ? st[1] : jf, h, jf, HALL); if (st) b.add(id, st[2], st[3], 0, STAIRS); }
    else { const z = s & 1 ? 4 : 0, id = b.fill(s, s, st[z], st[z + 1], st[z], st[z + 1], HALL); b.add(id, st[2], st[3], s, STAIRS); }
    const R = b.split(s, 0, 0, cw - 1, cd - 1, inside, cw * cd >= 9 ? 0.18 : 0.06);
    if (s === 0) b.assign(R, [LIVING], R.length > 3 ? [BATH, KITCHEN] : [KITCHEN], [BED, BED, STORE]); else b.assign(R, [], R.length > 2 ? [BATH] : [], [BED, LIVING, BED]);
  }
  if (st) for (let s = 0; s < ns - 1; s++) b.flight(st[2], st[3], s, s & 1 ? (st[6] + 2) % 4 : st[6]);
  for (let s = 0; s < ns; s++) b.edges(s); b.finishStairs(); b.set(h, jf, 0, 1, P_DOOR);
  if (b.chance(0.4)) { const o = []; for (let i = 0; i < cw; i++) if (ok(i, 0) && i !== h && [KITCHEN, STORE, LIVING, HALL].includes(useAt(b, i, 0, 0))) o.push(i); if (o.length) b.set(b.pick(o), 0, 0, 3, P_DOOR); }
  for (let s = 0; s < ns; s++) b.connect(s, 0.14);
  // windows: the same columns on every storey
  const pat = [0, 1, 2, 3].map(d => { const n = d & 1 ? cw : cd, a = Array.from({ length: n }, () => b.chance(d & 1 ? front : side)); for (let k = 1; k < n; k += 3) if (!a[k] && !a[k - 1]) a[k] = true; return a; });
  b.facade((k, i, j, s, d, use) => pat[d][k] || d & 1 && [LIVING, KITCHEN].includes(use) ? (veranda && d === 1 && s === 0 ? P_BIGWIN : P_WIN) : undefined);
  b.posts(); return h;
}

// Apartment house: sections of 4-6 cells, each with its own staircase. The flights zigzag in one cell between a front landing (even storeys) and a back landing (odd storeys).
function flats(b, { shops = false, tower = false } = {}) {
  const { cw, cd, ns } = b, jf = cd === 3 ? 1 : cd - 2, k = tower ? 1 : Math.max(1, Math.round(cw / 4.7)), sec = []; let x = 0;
  for (let q = 0; q < k; q++) { const w = Math.floor((cw - x) / (k - q)), c = x + (q < k / 2 ? Math.floor((w - 1) / 2) : Math.ceil((w - 1) / 2)); sec.push({ a: x, z: x + w - 1, c, shop: shops && b.chance(0.75) }); x += w; } b.cols = sec.map(q => q.c); // staircases, for the entrances and the glazing of the mesh
  const storey = s => {
    for (const { a, z, c, shop } of sec) {
      const even = !(s & 1), land = even ? jf + 1 : jf - 1, id = b.fill(s, s, c, land, c, land, HALL); b.add(id, c, jf, s, STAIRS);
      if (even) b.fill(s, s, c, jf - 1, c, jf - 1, KITCHEN); else b.fill(s, s, c, jf + 1, c, cd - 1, HALL);
      for (const [i0, i1] of [[a, c - 1], [c + 1, z]]) {
        if (i0 > i1) continue; const near = i1 === c - 1 ? i1 : i0;
        if (s === 0 && shop) { b.fill(0, 0, i0, jf, i1, cd - 1, SHOP); b.assign(b.split(0, i0, 0, i1, jf - 1), [STORE], [], [STORE, OFFICE, BATH]); continue; }
        b.fill(s, s, near, land, near, land, HALL); b.assign(b.split(s, i0, 0, i1, cd - 1, null, 0.05), [LIVING], [BATH, KITCHEN], [BED, LIVING]);
      }
      for (let j = 0; j < jf - 1; j++) if (!b.at(c, j, s)) b.fill(s, s, c, j, c, j, BATH);
    }
  };
  const made = Math.min(ns, 3), n = cw * cd; for (let s = 0; s < made; s++) storey(s);
  for (let s = 3; s < ns; s++) { b.room.copyWithin(s * n, (s - 2) * n, (s - 1) * n); b.use.copyWithin(s * n, (s - 2) * n, (s - 1) * n); }
  for (const { c } of sec) for (let s = 0; s < ns - (b.hip ? 1 : 0); s++) b.flight(c, jf, s, s & 1 ? 1 : 3); // the last flight leads to the flat roof
  for (let s = 0; s < ns; s++) b.edges(s); b.finishStairs();
  for (const { a, z, c, shop } of sec) { b.set(c, cd - 1, 0, 1, P_DOOR); if (shop) for (const [i0, i1] of [[a, c - 1], [c + 1, z]]) if (i0 <= i1) b.set(b.int(i0, i1), cd - 1, 0, 1, P_DOOR); }
  for (let s = 0; s < made; s++) b.connect(s, 0.05); for (let s = 3; s < ns; s++) b.copyPanels(s - 2, s);
  // facade columns: S stair glazing, B balcony, W window; sections mirror each other
  const columns = (p, front) => { const m = Array.from({ length: cw }, () => 'W'), pat = Array.from({ length: 8 }, () => b.chance(p)); const w = sec[0].z + 1, h = (w - 1) >> 1; if (front && w > 2 && !pat.some((v, i) => v && i < w && i !== h)) pat[h + 1] = pat[h ? h - 1 : h + 2] = true; sec.forEach(({ a, z }, q) => { for (let i = a; i <= z; i++) if (pat[q & 1 ? z - i : i - a]) m[i] = 'B'; }); return m; };
  const F = columns(tower ? 0.6 : 0.5, true), K = columns(b.chance(0.6) ? 0.45 : 0.1); for (const { c } of sec) { F[c] = 'S'; K[c] = 'W'; }
  const E = [0, 1].map(() => { const e = Array.from({ length: cd }, () => tower && b.chance(0.75)); if (tower || b.chance(0.85)) e[jf] = true; return e; }), low = b.chance(0.35) ? -1 : 0;
  b.facade((p, i, j, s, d, use) => {
    if (!(d & 1)) return E[d >> 1][j] ? P_WIN : undefined; if (use === SHOP && d === 1) return P_BIGWIN;
    const t = (d === 1 ? F : K)[i]; return t === 'S' || t === 'B' && s > low ? P_BIGWIN : P_WIN;
  });
  if (!tower && cw > 7) for (const [i, d] of [[cw - 1, 0], [0, 2]]) if (b.chance(0.45) && b.get(i, jf, 0, d) === P_WIN) b.set(i, jf, 0, d, P_DOOR);
  b.posts(); b.basement = b.chance(0.7);
}

// Building with a corridor along its length: school, office, town hall. The stairs lie in the front row, all flights of a staircase climb the same way. Returns the entrance column.
function corridor(b, { back, front, wide = 2, big = 0, glass = 0.3, roof = false, rows = b.cd, extra = null }) { // rows: depth of the wing with the corridor, extra(s): fills what lies in front of it
  const { cw, ns } = b, cd = rows, jc = cd - 2, jf = cd - 1, e = cw >> 1, g = e + 2 < cw && (e - 2 < 0 || b.chance(0.5)) ? 1 : -1, stairs = []; // stairs: [start, flight, arrival column, dir]
  if (ns > 1) { stairs.push([e, e + g, e + 2 * g, g > 0 ? 0 : 2]); if (cw >= 8) { const x = g > 0 ? 0 : cw - 1; stairs.push([x + 2 * g, x + g, x, g > 0 ? 2 : 0]); } }
  const cut = (i0, i1, w) => { const o = []; for (let i = i0; i <= i1;) { let n = Math.min(i1 - i + 1, b.int(1, w)); if (i1 - i + 1 - n === 1 && n < w && b.chance(0.6)) n++; o.push([i, i + n - 1]); i += n; } return o; };
  const busy = i => i === e || stairs.some(q => q[0] === i || q[1] === i || q[2] === i), frontCut = []; for (let i = 0; i < cw; i++) if (!busy(i)) { let z = i; while (z + 1 < cw && !busy(z + 1)) z++; frontCut.push(...cut(i, z, 2)); i = z; }
  const backCut = cut(0, cw - 1, wide + (b.chance(0.4) ? 1 : 0));
  for (let s = 0; s < ns; s++) {
    const id = b.fill(s, s, 0, jc, cw - 1, jc, HALL); b.add(id, e, jf, s, HALL);
    for (const [a, f, z] of stairs) { b.add(id, a, jf, s, HALL); b.add(id, f, jf, s, STAIRS); if (s) b.add(id, z, jf, s, HALL); else b.fill(0, 0, z, jf, z, jf, STORE); }
    for (const [a, z] of frontCut) b.fill(s, s, a, jf, z, jf, b.pick(front));
    if (big && s === ns - 1) { const a = (cw - 3) >> 1; b.fill(s, s, a, 0, a + 2, jc - 1, big); if (a > 0) b.fill(s, s, 0, 0, a - 1, jc - 1, OFFICE); if (a + 3 < cw) b.fill(s, s, a + 3, 0, cw - 1, jc - 1, OFFICE); }
    else backCut.forEach(([a, z], k) => b.fill(s, s, a, 0, z, jc - 1, k === backCut.length - 1 && z === a ? BATH : b.pick(back)));
  }
  if (extra) for (let s = 0; s < ns; s++) extra(s, e); stairs.forEach(([, f, , d], k) => { for (let s = 0; s < ns - (roof && !k ? 0 : 1); s++) b.flight(f, jf, s, d); });
  for (let s = 0; s < ns; s++) b.edges(s); b.finishStairs(); b.set(e, jf, 0, 1, b.at(e, jf + 1, 0) ? P_PDOOR : P_DOOR); if (extra) extra(-1, e);
  if (b.chance(0.6)) { const d = b.pick([0, 2]); b.set(d ? 0 : cw - 1, jc, 0, d, P_DOOR); }
  for (let s = 0; s < ns; s++) b.connect(s, 0.06);
  const all = b.chance(glass), ends = b.chance(0.5);
  b.facade((k, i, j, s, d, use) => d & 1 ? (use === STAIRS || s > 0 && i === e && d === 1 || all && use !== BATH ? P_BIGWIN : P_WIN) : j === jc || ends ? P_WIN : undefined);
  b.posts(); b.basement = b.chance(0.4); return e;
}

// House of cubes: column (i, j) has h(i, j) floors; the storey above them is an open deck (use 0), unless the building ends there under a sloping roof.
// stairs: [{ i, j, side, dir, from, head }] narrow flights, one above the other along one wall; head = a room stands over them on the deck, otherwise they come up through a hatch.
// yard(i, j): walled open cell on the ground. gap(i, j, s): left out, e.g. a gateway. pre(s): fills special rooms first. doors(): sets outside doors after the walls. win: share of windows, crenel: share of deck sides with gaps to fire through.
function stacked(b, h, { stairs, yard = null, gap = null, pre = null, doors = null, win = 0.6, low = 0.7, crenel = 0.6, big = 0.08, uses = null }) {
  const { cw, cd, ns } = b, each = fn => { for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) fn(i, j); }, sheet = (s, ok) => { let id = 0; each((i, j) => { if (b.at(i, j, s) || !ok(i, j)) return; if (id) b.add(id, i, j, s, 0); else id = b.fill(s, s, i, j, i, j, 0); }); };
  const L = stairs.map(q => ({ from: 0, head: false, ...q })); b.h = h; b.L = L; b.yard = yard;
  for (let s = 0; s < ns; s++) {
    if (pre) pre(s); for (const { i, j, from, head } of L) if (!b.at(i, j, s) && s >= from && (s < h(i, j) || head && s === h(i, j))) b.fill(s, s, i, j, i, j, s < h(i, j) ? HALL : STAIRS);
    const R = b.split(s, 0, 0, cw - 1, cd - 1, (i, j) => h(i, j) > s && !(gap && gap(i, j, s)), big); if (uses) b.assign(R, ...uses(s, R.length)); else if (s) b.assign(R, [LIVING], R.length > 3 ? [BATH] : [], [BED, LIVING, BED]); else b.assign(R, [LIVING], R.length > 2 ? [STORE, KITCHEN] : [KITCHEN], [STORE, LIVING, BED]);
    if (s) sheet(s, (i, j) => h(i, j) === s); else if (yard) sheet(0, yard);
  }
  for (const { i, j, side, dir, from } of L) for (let s = from; s < Math.min(h(i, j), ns - 1); s++) b.flight(i, j, s, dir, side);
  for (let s = 0; s < ns; s++) b.edges(s); if (yard) each((i, j) => { if (yard(i, j) && isTerrace(b, i, j, 0)) for (let d = 0; d < 4; d++) if (!b.at(i + DU[d], j + DV[d], 0)) b.set(i, j, 0, d, P_WALL); });
  let run = 0; for (let s = 1; s < ns; s++) for (let d = 0; d < 4; d++) { run = 0; each((i, j) => { if (!isTerrace(b, i, j, s) || b.at(i + DU[d], j + DV[d], s)) return; if (run || b.chance(crenel)) { b.set(i, j, s, d, P_WIN); run = 0; } else run = 1; }); }
  const door = doors ? doors() : undefined; for (let s = 0; s < ns; s++) b.connect(s, s ? 0.1 : 0.14);
  const pat = [0, 1, 2, 3].map(d => Array.from({ length: d & 1 ? cw : cd }, () => b.R())); b.facade((k, i, j, s, d) => pat[d][k] * 0.65 + b.R() * 0.35 < (s ? win : win * low) ? P_WIN : undefined); b.posts(); return door;
}
// Street doors for stacked houses: through the yard if there is one (gate = chance of a wide one), else straight into a room of the front row
const entrance = (b, gate = 0.4, park = []) => () => {
  const { cw, cd } = b, jf = cd - 1, Y = [], H = []; for (let i = 0; i < cw; i++) if (isTerrace(b, i, jf, 0)) Y.push(i); else if (b.at(i, jf, 0) && !isOpen(b, i, jf, 0) && !b.hugs(i, jf, 0, 1)) H.push(i);
  if (!Y.length || H.length && b.chance(0.5)) { const best = H.filter(i => [HALL, LIVING, SHOP].includes(useAt(b, i, jf, 0))), i = b.pick(best.length ? best : H); b.set(i, jf, 0, 1, P_DOOR); if (!Y.length) return i; }
  const g = b.pick(Y); b.set(g, jf, 0, 1, b.chance(gate) ? P_GATE : P_DOOR); park.push(g);
  const c = []; for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) if (isTerrace(b, i, j, 0)) for (let d = 0; d < 4; d++) { const a = i + DU[d], e = j + DV[d]; if (b.at(a, e, 0) && !isOpen(b, a, e, 0) && !b.hugs(i, j, 0, d)) c.push([i, j, d, [HALL, LIVING].includes(useAt(b, a, e, 0)) ? 3 : 1]); }
  let x = b.R() * c.reduce((a, q) => a + q[3], 0), k = 0; while (k < c.length - 1 && x >= c[k][3]) x -= c[k++][3]; if (c.length) b.set(c[k][0], c[k][1], 0, c[k][2], P_DOOR); return g;
};
// Shell of a building before parts of it fell long ago: the simulation gets a plan without the fallen cells, the mesh (style.whole) the complete one with its damage, so it can draw broken edges and rubble.
function ruined(b, fell, rub) {
  const { cw, cd, ns } = b, n = cw * cd, w = { room: b.room.slice(), use: b.use.slice(), wu: b.wu.slice(), wv: b.wv.slice(), stairs: b.stairs, dwu: new Uint8Array(b.wu.length), dwv: new Uint8Array(b.wv.length), dc: new Uint8Array(n * ns), dr: new Uint8Array(n), rub: new Uint8Array(n) };
  for (let s = 0; s < ns; s++) for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) if (b.at(i, j, s) && fell(i, j, s)) w.dc[i + cw * (j + cd * s)] = 2;
  const down = (i, j, s) => !b.at(i, j, s) || w.dc[i + cw * (j + cd * s)] === 2, live = b.stairs.filter(f => !down(f.i, f.j, f.s) && !down(f.i, f.j, f.s + 1));
  for (let s = 0; s < ns; s++) for (const [A, D, nu, nv, k] of [[b.wu, w.dwu, cw + 1, cd, 0], [b.wv, w.dwv, cw, cd + 1, 1]]) for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const c = i + nu * (j + nv * s), p = k ? [i, j - 1] : [i - 1, j], dp = down(...p, s), dq = down(i, j, s); if (!A[c] || !(b.at(...p, s) && dp || b.at(i, j, s) && dq)) continue; if (dp && dq) { D[c] = 3; A[c] = P_NONE; } else { D[c] = b.chance(0.6) ? 2 : 1; A[c] = D[c] === 2 ? P_NONE : P_WALL; } }
  for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) { let top = 0; for (let s = 0; s < ns; s++) if (b.at(i, j, s) && down(i, j, s)) top++; if (top) { w.dr[i + cw * j] = 2; w.rub[i + cw * j] = down(i, j, 0) ? rub(i, j) : 3; } }
  for (let c = 0; c < n * ns; c++) if (w.dc[c]) b.room[c] = b.use[c] = 0; b.stairs = live; b.whole = w;
}

const GEN = {
  house_small: b => dwelling(b, { front: 0.85, side: 0.6 }),
  house: b => { b.basement = b.chance(0.25); return dwelling(b, { front: 0.85, side: 0.55 }); },
  dacha: b => dwelling(b, { front: 0.9, side: 0.6, veranda: b.chance(0.7) }),
  farmhouse: b => { const { cw, cd } = b, left = b.chance(0.5); return dwelling(b, { inside: (i, j) => j >= cd - 2 || (left ? i < 2 : i >= cw - 2), front: 0.85, side: 0.6 }); },
  barn: b => {
    const { cw, cd } = b, k = cw >= 4 ? b.int(1, 2) : 0; if (k) b.fill(0, 0, 0, 0, k - 1, cd - 1, STORE); b.fill(0, 0, k, 0, cw - 1, cd - 1, b.chance(0.6) ? STABLE : STORE); b.edges(0);
    b.set(b.int(k, cw - 1), cd - 1, 0, 1, P_GATE); if (b.chance(0.7)) b.set(cw - 1, cd >> 1, 0, 0, P_GATE); if (k && b.chance(0.5)) b.set(0, 0, 0, 2, P_DOOR); b.connect(0, 0);
    b.facade((q, i, j, s, d) => d & 1 && (i + d) % 2 ? P_WIN : undefined); b.posts();
  },
  shed: b => { const h = b.int(0, b.cw - 1); b.fill(0, 0, 0, 0, b.cw - 1, 0, STORE); b.edges(0); b.set(h, 0, 0, 1, P_DOOR); b.set(b.int(0, b.cw - 1), 0, 0, 3, P_WIN); if (b.cw > 1) b.set(1 - h, 0, 0, 1, P_WIN); },
  shop: b => {
    const { cw } = b, e = b.pick([0, cw - 1]); b.flat = b.chance(0.6); b.fill(0, 0, 0, 1, cw - 1, 1, SHOP); b.assign(b.split(0, 0, 0, cw - 1, 0), [STORE], [], [OFFICE, BATH, STORE]); if (b.flat) b.flight(e, 0, 0, e ? 2 : 0, 3); b.edges(0);
    b.set(b.int(0, cw - 1), 1, 0, 1, P_DOOR); b.set(b.flat ? cw - 1 - e : b.int(0, cw - 1), 0, 0, 3, P_DOOR); b.connect(0, 0.1); b.facade((k, i, j, s, d) => d === 1 ? P_BIGWIN : d === 3 || b.chance(0.4) ? P_WIN : undefined); b.posts();
  },
  village_school: b => corridor(b, { back: [CLASS], front: [CLASS, OFFICE, CLASS], glass: 0.25 }),
  town_hall: b => corridor(b, { back: [OFFICE], front: [OFFICE], big: CLASS, glass: 0.15 }),
  office: b => corridor(b, { back: [OFFICE], front: [OFFICE, OFFICE, STORE], glass: 0.65, roof: true }),
  church: b => { // two-storey nave, tower in front of it that is one open shaft
    const { cd, ns } = b, jt = cd - 1; b.fill(0, 1, 0, 0, 2, jt - 1, NAVE); b.fill(0, ns - 1, 1, jt, 1, jt, HALL); for (let s = 0; s < ns; s++) b.edges(s);
    b.set(1, jt, 0, 1, P_DOOR); b.set(1, jt, 0, 3, P_PDOOR); b.set(b.pick([0, 2]), 0, 0, 3, P_DOOR); b.connect(0, 0);
    b.facade((k, i, j, s, d) => j === jt ? (s === ns - 1 || d === 1 && s === 1 ? P_WIN : undefined) : d === 1 ? (s === 0 ? P_WIN : undefined) : d === 3 ? undefined : j % 2 === jt % 2 ? undefined : s ? P_WIN : P_BIGWIN); b.posts();
  },
  block5: (b, o) => { b.hip = !o.desert && b.chance(0.08); return flats(b, { shops: o.shops ?? b.chance(0.25) }); }, block9: (b, o) => flats(b, { shops: o.shops ?? b.chance(0.3) }), block_tower: (b, o) => flats(b, { tower: true, shops: o.shops ?? b.chance(0.2) }),
  factory_hall: b => {
    const { cw, cd, ns } = b, annex = b.chance(0.5), a = annex ? 1 : 0; b.fill(0, ns - 1, a, 0, cw - 1, cd - 1, WORK);
    if (annex) { b.fill(0, 1, 0, 0, 0, 1, HALL); b.flight(0, 1, 0, 1); b.fill(0, 0, 0, 2, 0, cd - 1, STORE); b.assign(b.split(1, 0, 2, 0, cd - 1), [OFFICE], [], [OFFICE]); } // two-storey office strip at one end, its stair hall is open to the top
    for (let s = 0; s < ns; s++) b.edges(s); b.finishStairs(); if (annex) { b.set(0, 0, 0, 3, P_DOOR); b.set(1, b.int(2, cd - 1), 0, 2, P_PDOOR); }
    const bay = [0, 1].map(() => { const o = []; for (let i = a; i < cw; i += 2) o.push(b.pick([1, 1, 1, 0, 1, 2])); if (!o.includes(2)) o[b.int(0, o.length - 1)] = 2; return o; }), high = b.chance(0.35), m = (cd - 1) >> 1; // 0 blank, 1 two windows, 2 gate
    for (const [d, j] of [[1, cd - 1], [3, 0]]) bay[d >> 1].forEach((v, k) => { if (v === 2) { const i = Math.min(cw - 1, a + k * 2 + b.int(0, 1)); b.set(i, j, 0, d, d === 1 || b.chance(0.5) ? P_GATE : P_DOOR); } });
    b.set(cw - 1, m, 0, 0, P_GATE); if (cd > 4) b.set(cw - 1, m + 1, 0, 0, P_GATE); if (!annex) b.set(0, m, 0, 2, P_GATE); b.connect(0, 0); if (annex) b.connect(1, 0);
    b.facade((k, i, j, s, d) => i < a && s < 2 ? (d === 2 || s ? P_WIN : undefined) : d & 1 ? (s ? (s === ns - 1 && high && k % 2 ? P_WIN : undefined) : bay[d >> 1][(i - a) >> 1] === 1 ? P_BIGWIN : undefined) : s === 0 && (j === 0 || j === cd - 1) ? P_BIGWIN : s === ns - 1 && (j === m || j === cd - 1 - m) ? P_WIN : undefined); b.posts(1);
  },
  warehouse: b => {
    const { cw, cd, ns } = b, off = b.chance(0.6), left = b.chance(0.5), i0 = left ? 0 : cw - 1, far = cw - 1 - i0; let id = 0, n = 0; if (off) b.fill(0, ns - 1, i0, cd - 1, i0, cd - 1, OFFICE);
    for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) if (!b.at(i, j, 0)) { if (!id) id = b.fill(0, ns - 1, i, j, i, j, STORE); else for (let s = 0; s < ns; s++) b.add(id, i, j, s, STORE); }
    for (let s = 0; s < ns; s++) b.edges(s); for (let i = b.int(0, 1); i < cw; i += 2) if (!(off && i === i0)) { b.set(i, cd - 1, 0, 1, P_GATE); n++; } if (!n) b.set(far, cd - 1, 0, 1, P_GATE);
    if (off) b.set(i0, cd - 1, 0, left ? 2 : 0, P_DOOR); if (b.chance(0.6)) b.set(far, 0, 0, left ? 0 : 2, P_GATE); b.connect(0, 0);
    b.facade((k, i, j, s, d, use) => use === OFFICE && s === 0 || d & 1 && (s === ns - 1 || d === 3) && (i + s) % 2 ? P_WIN : undefined); b.posts(1);
  },
  garage_row: b => {
    const { cw, cd } = b, w = b.int(0, cw - 1); for (let i = 0; i < cw; i++) b.fill(0, 0, i, 0, i, cd - 1, i === w || b.chance(0.2) ? WORK : STORE); b.edges(0);
    for (let i = 0; i < cw; i++) if (i !== w) b.set(i, cd - 1, 0, 1, P_GATE); b.connect(0, 0.08); b.facade((k, i, j, s, d) => d === 1 || d === 3 && (i % 2 || b.chance(0.3)) ? P_WIN : undefined); b.posts();
  },
  pipe_bridge: b => { // pipes on legs: a pair of legs every third cell, the spans between them are free to pass
    const { cw } = b, n = Math.max(1, Math.round((cw - 1) / 2.6)); for (let k = 0; k <= n; k++) { const i = Math.round((cw - 1) * k / n); if (!b.at(i, 0, 0)) { b.fill(0, 1, i, 0, i, 0, WORK); } }
  },
  mudhouse_s: b => { // one floor under a deck, sometimes with a small yard in front
    const { cw, cd } = b, y = cd > 2 ? 1 : 0, e = b.chance(0.5) ? 0 : cw - 1, v = b.chance(0.5); return stacked(b, (i, j) => j < cd - y ? 1 : 0, { stairs: [{ i: e, j: 0, side: v ? 3 : e ? 0 : 2, dir: v ? (e ? 2 : 0) : 1, head: b.chance(0.65) }], yard: y ? (i, j) => j === cd - 1 : null, doors: entrance(b, 0.25), win: 0.7 });
  },
  mudhouse_m: b => { // two floors, yard in front, often a wing beside the yard and a lower part at one end
    const { cw, cd } = b, jf = cd - 1, e = b.chance(0.5) ? 0 : cw - 1, far = cw - 1 - e, wing = b.chance(0.55) ? b.pick([e, far]) : -1, wh = b.int(1, 2), low = cw > 3 && b.chance(0.6) ? far : -1;
    return stacked(b, (i, j) => j === jf ? (i === wing ? (i === low ? 1 : wh) : 0) : i === low ? 1 : 2, { stairs: [{ i: e, j: 0, side: 3, dir: e ? 2 : 0, head: true }], yard: (i, j) => j === jf && i !== wing, doors: entrance(b, 0.4), win: 0.72, low: 0.6 });
  },
  mudhouse_l: b => { // tower-like house of three floors between lower parts, walled yard
    const { cw, cd } = b, e = b.chance(0.5) ? 0 : cw - 1, far = cw - 1 - e, m = Math.min(cw - 1, b.int(3, 4)), wing = b.chance(0.6) ? b.pick([e, far]) : -1, lh = b.int(1, 2), wh = Math.min(b.int(1, 2), wing === far && m < cw ? lh : 2), main = i => e ? i > cw - 1 - m : i < m;
    return stacked(b, (i, j) => j > 2 ? (i === wing ? wh : 0) : main(i) ? 3 : lh, { stairs: [{ i: e, j: 0, side: 3, dir: e ? 2 : 0, head: true }], yard: (i, j) => j > 2 && i !== wing, doors: entrance(b, 0.65), win: 0.78, low: 0.55, big: 0.14 });
  },
  waterwheel: b => { // mill beside a channel: the last column is left free for the wheel
    const { cw } = b, w = cw - 1; b.wheel = w; return stacked(b, (i, j) => i === w ? 0 : i >= cw - 3 ? 2 : 1, { stairs: [{ i: w - 1, j: 0, side: 3, dir: 2, head: b.chance(0.5) }], pre: s => { if (!s) b.fill(0, 0, w - 1, 1, w - 1, 2, WORK); }, doors: entrance(b), win: 0.55 });
  },
  caravanserai: b => { // inn for caravans: rooms round a court with an arcade, a high gateway for vehicles
    const { cw, cd } = b, jf = cd - 1, g = (cw >> 1) - 1, ring = (i, j) => !i || !j || i === cw - 1 || j === jf, arc = (i, j) => !ring(i, j) && (i === 1 || j === 1 || i === cw - 2 || j === jf - 1) && !(j === jf - 1 && (i === g || i === g + 1)), block = (i, j) => j === jf && i >= g - 1 && i <= g + 2, way = (i, j) => j === jf && (i === g || i === g + 1);
    return stacked(b, (i, j) => block(i, j) ? 2 : ring(i, j) || arc(i, j) ? 1 : 0, {
      stairs: [{ i: g - 1, j: jf, side: 1, dir: 2 }, { i: cw - 1, j: 0, side: 3, dir: 2, head: true }], gap: (i, j, s) => way(i, j) && s < 2, win: 0.45, crenel: 0.45, uses: s => s ? [[STORE], [], [STORE]] : [[LIVING, KITCHEN], [STORE, STABLE], [BED, STORE, BED, LIVING]],
      pre: s => { if (s) return; let id = 0; for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) if (arc(i, j)) { if (id) b.add(id, i, j, 0, PORCH); else id = b.fill(0, 0, i, j, i, j, PORCH); } },
      doors: () => { for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) if (arc(i, j)) for (let d = 0; d < 4; d++) { const a = i + DU[d], e = j + DV[d]; if (!b.at(a, e, 0)) b.set(i, j, 0, d, P_NONE); else if (ring(a, e) && !b.hugs(i, j, 0, d) && b.chance(0.62)) b.set(i, j, 0, d, P_DOOR); } return g; },
    });
  },
  castle: b => { // four towers of three floors, walls of two floors with a wall-walk, gatehouse, open court
    const { cw, cd } = b, jf = cd - 1, g = (cw >> 1) - 1, T = [[0, 0], [cw - 2, 0], [0, cd - 2], [cw - 2, cd - 2]], tower = (i, j) => (i < 2 || i > cw - 3) && (j < 2 || j > cd - 3), house = (i, j) => j === jf && i >= g - 1 && i <= g + 2, way = (i, j) => j === jf && (i === g || i === g + 1), ring = (i, j) => !i || !j || i === cw - 1 || j === jf;
    const h = (i, j) => tower(i, j) || house(i, j) ? 3 : ring(i, j) ? 2 : 0; b.towers = T; b.gate = g; b.court = [2, 1];
    return stacked(b, h, {
      stairs: [...T.map(([i, j]) => { const a = i ? i + 1 : 0, c = j ? j + 1 : 0; return { i: a, j: c, side: a ? 0 : 2, dir: c ? 3 : 1 }; }), { i: g - 1, j: jf, side: 1, dir: 0, from: 2 }], gap: (i, j, s) => way(i, j) && s < 2, win: 0.5, low: 0.4, crenel: 1, uses: s => s ? [[BED], [], [BED, STORE, LIVING]] : [[STABLE, KITCHEN], [STORE], [STORE, STABLE, WORK, LIVING]],
      pre: s => { if (s < 3) for (const [i, j] of T) b.fill(s, s, i, j, i + 1, j + 1, s ? BED : STORE); if (s === 2) b.fill(2, 2, g - 1, jf, g + 2, jf, HALL); },
      doors: () => { for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) { for (let d = 0; d < 4; d++) { const a = i + DU[d], e = j + DV[d], out = a < 0 || e < 0 || a >= cw || e >= cd; if (!out && b.at(i, j, 2) && !b.at(a, e, 2) && isTerrace(b, i, j, 2)) b.set(i, j, 2, d, P_RAIL); if (!out && ring(i, j) && b.at(i, j, 0) && !b.at(a, e, 0) && !b.hugs(i, j, 0, d) && b.chance(0.45)) b.set(i, j, 0, d, useAt(b, i, j, 0) === STABLE && !tower(i, j) ? P_GATE : P_DOOR); } } b.set(1, 1, 0, 1, P_DOOR); return undefined; },
    });
  },
  citywall: b => { // front (+v) = field side with battlements, back = town side with the door; longer pieces with opts.cw
    const { cw } = b; b.ends = 1; return stacked(b, () => 2, { stairs: [{ i: 0, j: 0, side: 1, dir: 0 }], win: 0.55, low: 0.4, crenel: 1, uses: () => [[STORE], [], [STORE, BED]], doors: () => { for (const i of b.torn ? [0, cw - 1] : [b.int(0, cw - 1)]) b.set(i, 0, 0, 3, P_DOOR); for (let i = 0; i < cw; i++) b.set(i, 0, 2, 3, P_RAIL); b.set(0, 0, 2, 2, P_NONE); b.set(cw - 1, 0, 2, 0, P_NONE); } });
  },
  citywall_broken: b => { // breach of one or two cells between a high stump with the stairs and a low one
    const { cw } = b; b.torn = 1; GEN.citywall(b); const z = cw - 2, high = b.chance(0.6); ruined(b, (i, j, s) => i >= 1 && i <= z || (i > z ? s > 0 : s > 1 && !high), () => b.int(6, 10));
  },
  citywall_tower: b => stacked(b, () => 3, { stairs: [{ i: 0, j: 0, side: 2, dir: 1, head: true }], win: 0.75, low: 0.5, crenel: 1, pre: s => { if (s < 3) b.fill(s, s, 0, 0, 1, 1, s === 1 ? BED : STORE); }, doors: () => { b.set(1, 0, 0, 3, P_DOOR); } }),
  citywall_gate: b => { // gateway two cells wide and two storeys high between piers, guard room above it, battlements
    b.gate = 1; return stacked(b, () => 3, { stairs: [{ i: 0, j: 0, side: 2, dir: 1 }, { i: 3, j: 0, side: 0, dir: 1 }], gap: (i, j, s) => i > 0 && i < 3 && s < 2, win: 0.7, low: 0.3, crenel: 1, pre: s => { if (s < 3) for (const i of [0, 3]) b.fill(s, s, i, 0, i, 1, s === 1 ? BED : STORE); if (s === 2) b.fill(2, 2, 1, 0, 2, 1, HALL); }, doors: () => { b.set(0, 1, 0, 0, P_DOOR); b.set(3, 1, 0, 2, P_DOOR); b.set(b.pick([0, 3]), 0, 0, 3, P_DOOR); } });
  },
  hiphouse_s: b => { const { cw, ns } = b, e = b.chance(0.5) ? 0 : cw - 1; return stacked(b, () => ns, { stairs: [{ i: e, j: 0, side: 3, dir: e ? 2 : 0 }], doors: entrance(b), win: 0.92, low: 0.9 }); },
  hiphouse_m: b => { // with a shop on the street in some of them
    const { cw, ns } = b, e = b.chance(0.5) ? 0 : cw - 1, shop = b.chance(0.4), k = cw - 1 - b.int(0, 1); return stacked(b, () => ns, { stairs: [{ i: e, j: 0, side: 3, dir: e ? 2 : 0 }], pre: s => { if (!s && shop) b.fill(0, 0, 0, 2, k, 2, SHOP); }, doors: () => { const d = entrance(b)(); if (shop) { const q = b.int(0, k); b.set(q, 2, 0, 1, P_DOOR); for (let i = 0; i <= k; i++) if (b.get(i, 2, 0, 1) === P_WALL) b.set(i, 2, 0, 1, P_BIGWIN); } return d; }, win: 0.9, low: 0.85 });
  },
  flathouse: b => { // capped parapets, terrace with a pergola; with two floors the front row is the terrace
    const { cw, cd, ns } = b, e = b.chance(0.5) ? 0 : cw - 1, two = ns > 2, jf = cd - 1, shop = b.chance(0.6), a = e ? 0 : cw - 2; b.pergola = two ? [a, jf, a + 1, jf, 1] : [e ? 0 : cw - b.int(1, 2), 0, e ? b.int(0, 1) : cw - 1, b.int(0, cd - 2), 1];
    return stacked(b, (i, j) => two && j === jf ? 1 : ns - 1, { stairs: [{ i: e, j: 0, side: 3, dir: e ? 2 : 0 }], pre: s => { if (!s && shop) b.fill(0, 0, 0, jf, cw - 1, jf, SHOP); }, doors: () => { const d = b.int(0, cw - 1); b.set(d, jf, 0, 1, P_DOOR); if (shop) for (let i = 0; i < cw; i++) if (b.get(i, jf, 0, 1) === P_WALL) b.set(i, jf, 0, 1, P_BIGWIN); return d; }, win: 0.8, low: 0.8, crenel: 0.35 });
  },
  arcadehouse: b => { // shops behind an arcade on the street, flats above
    const { cw, ns } = b, e = b.chance(0.5) ? 0 : cw - 1; return stacked(b, () => ns, { stairs: [{ i: e, j: 0, side: 3, dir: e ? 2 : 0 }], pre: s => { if (s) return; b.fill(0, 0, 0, 2, cw - 1, 2, PORCH); for (let i = 0; i < cw;) { const n = Math.min(cw - i, b.int(1, 2)); b.fill(0, 0, i, 1, i + n - 1, 1, SHOP); i += n; } }, uses: s => s ? [[LIVING], [BATH], [BED, LIVING, KITCHEN, BED]] : [[STORE], [], [STORE, KITCHEN]],
      doors: () => { for (let i = 0; i < cw; i++) b.set(i, 2, 0, 1, P_NONE); b.set(0, 2, 0, 2, P_NONE); b.set(cw - 1, 2, 0, 0, P_NONE); let id = 0; for (let i = 0; i < cw; i++) { const r = b.at(i, 1, 0); b.set(i, 1, 0, 1, r !== id ? P_DOOR : P_BIGWIN); id = r; } b.set(cw - 1 - e, 0, 0, 3, P_DOOR); return 0; }, win: 0.95 });
  },
  oldtown_hall: b => { // wings with a corridor, in the middle a hall behind a colonnade of two storeys
    const { cw, cd, ns } = b, w = cw & 1 ? 3 : 4, a = (cw - w) >> 1, jf = cd - 1; b.mid = [a, a + w - 1];
    return corridor(b, { back: [OFFICE], front: [OFFICE, OFFICE, STORE], big: CLASS, glass: 0, rows: 3, extra: (s, e) => {
      if (s === 0) b.fill(0, ns - 1, a, jf, a + w - 1, jf, PORCH); if (s >= 0) b.fill(s, s, a, 3, a + w - 1, jf - 1, s ? OFFICE : HALL);
      if (s < 0) { for (let i = a; i < a + w; i++) for (let k = 0; k < ns; k++) b.set(i, jf, k, 1, P_NONE); for (let k = 0; k < ns; k++) { b.set(a, jf, k, 2, P_NONE); b.set(a + w - 1, jf, k, 0, P_NONE); } b.set(e, jf - 1, 0, 1, P_DOOR); for (const i of [e - 1, e + 1]) if (i >= a && i < a + w) b.set(i, jf - 1, 0, 1, P_DOOR); }
    } });
  },
  clock_tower: b => { // landmark: stairs wind along the walls up to an open belfry of two storeys
    const { ns } = b, m = ns - 2, W = [[0, 0, 3, 0], [1, 0, 3, 0], [1, 0, 0, 1], [1, 1, 0, 1], [1, 1, 1, 2], [0, 1, 1, 2], [0, 1, 2, 3], [0, 0, 2, 3]]; for (let s = 0; s < m; s++) b.fill(s, s, 0, 0, 1, 1, s ? STORE : HALL); b.fill(m, ns - 1, 0, 0, 1, 1, PORCH);
    for (let s = 0; s < m; s++) { const [i, j, side, dir] = W[s % 8]; b.flight(i, j, s, dir, side); } for (let s = 0; s < ns; s++) b.edges(s); for (let s = m; s < ns; s++) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) for (const d of [i ? 0 : 2, j ? 1 : 3]) b.set(i, j, s, d, b.hugs(i, j, s, d) ? P_RAIL : P_BIGWIN); // nobody stands over the stair hole
    b.set(0, 1, 0, 1, P_DOOR); b.set(1, 0, 0, 3, P_DOOR); if (b.hugs(1, 0, 0, 3)) b.set(1, 0, 0, 3, P_WALL); b.facade((k, i, j, s) => s < 2 || s === 3 ? P_WIN : undefined); return 0;
  },
  desert_ruin: b => { // old walls without a roof, waist-high to man-high
    const { cw, cd } = b; b.assign(b.split(0, 0, 0, cw - 1, cd - 1, null, 0.3), [LIVING], [], [STORE]); b.edges(0); const o = [];
    for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) for (let d = 0; d < 4; d++) { const t = b.get(i, j, 0, d), out = !b.at(i + DU[d], j + DV[d], 0); if (t !== P_WALL && t !== P_PART) continue; b.set(i, j, 0, d, b.chance(out ? 0.8 : 0.55) ? P_RAIL : P_NONE); if (out) o.push([i, j, d]); }
    b.set(b.int(0, cw - 1), cd - 1, 0, 1, P_NONE); for (let k = 0; k < 2; k++) { const [i, j, d] = b.pick(o); b.set(i, j, 0, d, b.chance(0.6) ? P_WIN : P_WALL); }
    for (; ;) { const seen = reach(b); let c = -1; for (let k = 0; k < cw * cd && c < 0; k++) if (!seen[k]) c = k; if (c < 0) break; b.set(c % cw, Math.floor(c / cw), 0, b.int(0, 3), P_NONE); }
  },
  desert_house: b => { // one or two floors, a corner may be left out or lower
    const { cw, cd, ns } = b, n = ns - 1, e = b.chance(0.5) ? 0 : cw - 1, notch = cw >= 3 && cd >= 3 && b.chance(0.65), i0 = cw - 1 - e, j0 = b.chance(0.5) ? 0 : cd - 1, v = b.chance(0.5);
    return stacked(b, (i, j) => notch && i === i0 && j === j0 ? n - 1 : n, { stairs: [{ i: e, j: 0, side: v ? 3 : e ? 0 : 2, dir: v ? (e ? 2 : 0) : 1, head: cw * cd > 4 || b.chance(0.4) }], doors: entrance(b), win: 0.75, crenel: 0.4 });
  },
  desert_villa: b => { // two or three floors, the highest covers only a part
    const { cw, cd, ns } = b, n = ns - 1, e = b.chance(0.5) ? 0 : cw - 1, k = b.int(1, cw - 2), front = cd > 3 && b.chance(0.5);
    return stacked(b, (i, j) => (e ? i < k : i >= cw - k) || front && j === cd - 1 ? n - 1 : n, { stairs: [{ i: e, j: 0, side: 3, dir: e ? 2 : 0, head: true }], doors: entrance(b), win: 0.85, low: 0.8, crenel: 0.4 });
  },
  desert_shop: b => { // row of shops one or two cells wide; at least one of them has a shop window
    const { cw } = b, w = b.int(0, cw - 2), units = []; for (let i = 0; i < cw;) { const n = i === w || i > w + 1 && i + 1 < cw && b.chance(0.4) ? 2 : 1; units.push([i, i + n - 1]); i += n; }
    for (const [a, z] of units) { b.fill(0, 0, a, 1, z, 1, SHOP); b.fill(0, 0, a, 0, z, 0, b.chance(0.7) ? STORE : LIVING); } const e = b.pick([0, cw - 1]); b.flight(e, 0, 0, e ? 2 : 0, 3); b.edges(0);
    for (const [a, z] of units) b.set(b.int(a, z), 1, 0, 1, z === a && b.chance(0.6) ? P_GATE : P_DOOR); b.connect(0, 0.1); b.facade((k, i, j, s, d) => d === 1 ? P_BIGWIN : d === 3 || b.chance(0.35) ? P_WIN : undefined); b.posts();
  },
};

// --- looks: only read by the mesh builder -------------------------------------------------------------------------------
// Tints are multiplied with light-grey textures and lit by a strong low sun, so "white" is a warm light grey.
const WALLS = ['#cdc8bb', '#d1cbba', '#c4c3ba', '#cfc4a6', '#c9c5b8', '#a3b4bb', '#abb59d', '#c6af78', '#c2a898'], TRIMS = ['#d2cdc0', '#cbc7bb', '#6f8fab', '#5f7f86', '#6d8a72', '#7a5f48'];
const ROOFS = [['roof_metal', '#6b6157'], ['roof_metal', '#5b544c'], ['roof_metal', '#4b443b'], ['roof_metal', '#4e5b4d'], ['roof_metal', '#46566c'], ['roof_metal', '#774c3b'], ['roof_slate', '#6f6a60'], ['roof_slate', '#5d5a53'], ['roof_slate', '#574f45'], ['roof_tile', '#8c5b48'], ['roof_tile', '#6d6055']]; // dark old sheets, now and then tiles
const HIPS = ['#3f5f82', '#4a6a86', '#7b3a30', '#a89f8a', '#56685a', null, null, null], SHUT = ['#3f6890', '#3c6c54', '#4d7f95', '#7a4a35', '#5d7d62', '#8a7a52'], DADO = ['#7f95a3', '#6f8f78', '#8f9a7a', '#a08c6c', '#7d8c98', '#8a7468'], GABLES = ['#5a4636', '#4b3b30', '#66503c', '#544a40', '#6f8fab', '#8a8f86'];
const DOORS = ['#6d4a32', '#50694f', '#4d6b8c', '#7b3d31', '#7d6a50'], SAND = ['#c49a63', '#cba673', '#bb9159', '#d2b382', '#c79f6b', '#b98f60', '#cfb48c'], CHALK = ['#dccfb4', '#d8cbae', '#e0d6c2'], DTRIM = ['#d9c39a', '#cfb587', '#e0cfaa'], DDOOR = ['#4d7f7c', '#4b6f90', '#5d7550', '#6e4c32', '#5a4434'];
const FLATS = ['#b9a272', '#b7a681', '#aeaba1', '#b8b2a2', '#a4a5a0', '#b7a585', '#aaaa99', '#b4aa98'], ROSE = ['#b27c72', '#a9776f', '#b98a78'], ACC = ['#73899b', '#5f4a3a', '#8b7a5e', '#7f8b86', '#a18a60', '#8d5f4a', '#6f7d6a'], SIGN = ['#3f6fa8', '#a83a32', '#3f8a55', '#c9962e', '#6b4a8a'];
const VILLAGE = ['house_small', 'house', 'farmhouse', 'dacha'];
const EARTH = ['#c4a274', '#bd9a6b', '#caaa7e', '#b89366', '#c7a67c'], WASH = ['#d9d0be', '#d5cab4', '#dcd4c4', '#d2c6ac'], ASHLAR = ['#b99a6e', '#b3936a', '#bfa379', '#ab8b62'], OCHRE = ['#c1945f', '#c9a877', '#cbbb9b', '#b58757', '#c2ac86', '#b98a66', '#c7b08a', '#bcae98'], LEAF = ['#4c6650', '#5b6b62', '#74392f', '#64747a', '#3d5b56', '#7a6a4c'], CLAY = ['#a65f40', '#a0573b', '#ad6946', '#96563c', '#a4623f'];

function looks(type, b, o) {
  const p = a => b.pick(a), c = q => b.chance(q), near = (a, z) => a + (z - a) * b.R(), sand = type.startsWith('desert'), mud = MUD.includes(type), fort = FORT.includes(type), old = OLD.includes(type), desert = !old && !!o.desert || sand || mud || fort, [rm, rc] = p(ROOFS);
  const st = {
    seed: b.int(1, 1 << 30), desert, wall: 'plaster', wallC: p(WALLS), core: c(0.75) ? 'brick_red' : 'brick_white', slab: 'wood', plinthC: p(['#4f4138', '#443a33', '#5b4c41', '#6a625a']), trimC: p(TRIMS), corner: false, band: false, surround: 0, shutters: false, shutC: p(SHUT), dado: c(0.8) ? p(DADO) : null,
    frame: b.int(0, 2), frameC: c(0.75) ? '#d6d3ca' : p(TRIMS), doorC: p(DOORS), roof: rm, roofC: rc, hipC: p(HIPS), gable: c(0.75) ? 'wood_paint' : 'same', gableC: p(GABLES), porch: 0, dormer: 0, chim: [], accC: p(ACC), signC: p(SIGN), age: 0.4 + 0.5 * b.R(), moss: near(0.2, 0.65),
  };
  let roof = { kind: 'flat', pitch: 0, over: 0.3, axis: b.cd > b.cw ? 'v' : 'u' }; const brick = (w, col = w === 'brick_white' ? '#cfc7b6' : '#e2d2c6') => { st.wall = w; st.wallC = col; st.core = w; };
  if (VILLAGE.includes(type)) {
    const x = b.R(), dacha = type === 'dacha', farm = type === 'farmhouse'; if (x > 0.88) brick('brick_white'); else if (x > 0.8) brick('brick_red'); else if (x < (dacha ? 0.6 : 0.3)) { st.wall = 'wood_paint'; st.core = 'wood_old'; st.wallC = p(['#6f8c74', '#7f98a8', '#b39e70', '#6d5440', '#a8a498', '#57483b', '#463b32', '#84583f']); st.dado = null; }
    st.corner = st.wall !== 'brick_white' && c(0.75); st.surround = c(0.6) ? 1 : 0; st.band = b.ns > 1 && c(0.5); st.shutters = c(0.55); st.porch = b.int(1, 2); st.dormer = c(dacha ? 0.5 : 0.35) ? 1 : 0;
    roof = { kind: p(['hip', 'hip', 'gable', 'gable', 'half']), pitch: near(0.6, 0.85), over: near(0.4, 0.6), axis: b.cw > b.cd || c(0.5) ? 'u' : 'v' };
    if (dacha) { roof.kind = c(0.6) ? 'gable' : 'half'; roof.pitch = near(0.85, 1.15); roof.axis = 'v'; st.porch = 1; } if (farm) { roof.axis = 'u'; roof.kind = p(['hip', 'gable']); roof.pitch = near(0.55, 0.7); }
    const mid = roof.axis === 'u' ? (farm ? b.cd - 1 : b.cd / 2) + near(0.12, 0.3) * (c(0.5) ? 1 : -1) : b.cw / 2 + near(0.12, 0.3) * (c(0.5) ? 1 : -1), u = near(0.9, b.cw - 0.9); st.chim = roof.axis === 'u' ? [[u, mid]] : [[mid, near(0.9, b.cd - 0.9)]]; if (b.cw > 3 && roof.axis === 'u' && Math.abs(b.cw - 2 * u) > 1.2 && c(0.4)) st.chim.push([b.cw - u, mid]);
  } else switch (type) {
    case 'barn': st.wall = p(['wood_old', 'wood_paint', 'brick_red', 'brick_white', 'wood_old']); if (st.wall.startsWith('brick')) brick(st.wall); else { st.core = 'wood_old'; st.wallC = st.wall === 'wood_paint' ? p(['#8c4a3a', '#7b8570', '#8d7a62', '#a39b8a']) : p(['#e6dccb', '#cfc6ba']); } st.gable = 'wood_old'; st.gableC = '#d8cdbc'; st.doorC = p(['#6b5a48', '#7a4a3c', '#66705a']); st.dado = null;
      roof = { kind: p(['gable', 'gable', 'half']), pitch: near(0.7, 0.95), over: 0.5, axis: 'u' }; if (st.roof === 'roof_tile' || c(0.5)) { st.roof = 'roof_slate'; st.roofC = '#7b766b'; } break;
    case 'shed': st.wall = p(['wood_old', 'wood_paint', 'wood_paint', 'wood_paint', 'corrugated', 'brick_red']); if (st.wall === 'brick_red') brick(st.wall); else { st.core = 'wood_old'; st.wallC = st.wall === 'wood_paint' ? p(['#b9b6ac', '#a5b2b8', '#b3a894', '#8c4a3c', '#74897a', '#a99a7c']) : st.wall === 'corrugated' ? '#9aa19f' : '#dcd2c2'; } st.dado = null; st.trimC = p(['#8a3f35', '#b9b5a8', '#5a4a3c', '#55707e']);
      st.gable = 'same'; roof = c(0.25) ? { kind: 'shed', pitch: near(0.16, 0.26), over: 0.3, axis: 'u' } : { kind: 'gable', pitch: near(0.55, 0.8), over: 0.32, axis: 'u' }; [st.roof, st.roofC] = p([['roof_bitumen', '#d9cdb8'], ['roof_bitumen', '#b9a88f'], ['roof_metal', '#7d3a31'], ['roof_metal', '#4c6152'], ['roof_slate', '#7d776c'], ['corrugated', '#8a8378']]); break;
    case 'shop': { const w = p(['plaster', 'plaster', 'brick_white', 'brick_red']); if (w !== 'plaster') brick(w); st.slab = 'concrete'; roof = b.flat ? { kind: 'flat', pitch: 0, over: 0.3, axis: 'u' } : { kind: p(['hip', 'gable']), pitch: near(0.4, 0.55), over: 0.45, axis: 'u' }; st.porch = 3; break; }
    case 'village_school': { const w = p(['plaster', 'plaster', 'brick_white', 'brick_red']); if (w !== 'plaster') brick(w); else { st.wallC = p(['#cfc4a6', '#c6af78', '#cdc8bb', '#abb59d']); st.core = 'brick_red'; st.corner = true; }
      st.slab = 'concrete'; st.band = b.ns > 1; st.trimC = '#d2cdc0'; st.hipC = null; st.dado = p(DADO); roof = { kind: p(['hip', 'hip', 'gable']), pitch: near(0.45, 0.6), over: 0.6, axis: 'u' }; st.porch = 4; st.chim = [[1.2, b.cd / 2 + 0.2], [b.cw - 1.2, b.cd / 2 + 0.2]]; break; }
    case 'town_hall': st.wallC = p(['#cfc4a6', '#c6af78', '#bf9c78', '#cdc8bb', '#b8a694']); st.trimC = '#d8d3c6'; st.core = 'brick_red'; st.slab = 'concrete'; st.corner = st.band = true; st.surround = 2; st.hipC = null; roof = { kind: 'hip', pitch: near(0.4, 0.55), over: 0.55, axis: 'u' };
      st.roof = p(['roof_metal', 'roof_metal', 'roof_tile']); st.roofC = st.roof === 'roof_tile' ? '#8f4d39' : p(['#4e6a56', '#774c3b', '#6d777c']); st.porch = 5; break;
    case 'church': st.wallC = p(['#d5d0c3', '#cfc4a6', '#a5b6c0', '#ccb888']); st.trimC = '#dcd8cc'; st.core = 'brick_red'; st.corner = true; st.surround = 1; st.slab = 'concrete'; st.dado = null; roof = { kind: c(0.65) ? 'dome' : 'spire', pitch: near(0.75, 0.95), over: 0.45, axis: 'v' };
      st.roof = 'roof_metal'; st.roofC = p(['#4e6a56', '#4a6480', '#774c3b', '#6d777a']); st.domeC = p(['#b8923f', '#3f6480', '#4d7558', '#b8923f']); st.porch = 4; st.gable = 'same'; st.hipC = null; break;
    case 'block5': case 'block9': case 'block_tower':
      st.wall = type === 'block5' && c(0.3) ? p(['plaster', 'brick_white']) : 'panel'; st.wallC = desert ? p(['#cdbd9c', '#c4ab7e', '#bfae90', '#d3cbb8']) : st.wall === 'brick_white' ? '#cabfa8' : p(FLATS); st.core = st.wall === 'panel' ? 'concrete' : st.wall === 'brick_white' ? 'brick_white' : 'brick_red'; st.slab = 'concrete';
      st.trimC = desert ? '#d6c7a6' : '#c9c5b9'; st.frameC = c(0.7) ? '#d8d8d2' : p(['#8f9fae', '#8a6c50']); st.frame = b.int(0, 1); st.doorC = p(['#4a3a2e', '#3f4d40', '#4b5865', '#5e362d']); st.plinthC = desert ? '#8a7350' : '#7a776f'; st.age = 0.6 + 0.4 * b.R(); st.moss = near(0.35, 0.65); st.balc = b.int(0, 3); st.stairs = b.cols; st.scheme = c(0.5) ? 0 : b.int(1, 3); // which panels carry the second colour: none, staircases, bands on the ends, top storey
      if (st.wall === 'panel' && !desert && c(0.22)) { st.wallC = p(ROSE); st.joint = '#bdb8ac'; st.accC = p(['#6f8799', '#7f929e']); st.scheme = 0; } // red panels with pale joints
      { // housing estates of the seventies: ochre (1) or grey (2) panels black with dirt, balconies of maroon sheet metal all over the front
        const est = o.estate ?? (st.wall === 'panel' && !st.joint && c(0.62) ? c(0.6) ? 1 : 2 : 0); if (est) { st.estate = est; st.wall = 'panel'; st.core = 'concrete'; st.scheme = 0; st.balc = 2; st.joint = undefined; st.age = 0.9 + 0.1 * b.R(); st.frameC = c(0.8) ? '#d8d8d2' : '#b9bdbd'; st.accC = p(['#40292c', '#3b272a', '#462d2e', '#422b2b']); st.wallC = est === 1 ? p(['#d5b480', '#cfae7b', '#d7b986', '#d1b179']) : p(['#acb0b1', '#b3b5b3', '#a5aaab', '#b4b4ae']); }
      }
      if (b.hip) { roof = { kind: 'hip', pitch: 0.38, over: 0.5, axis: 'u' }; st.roof = 'roof_slate'; st.roofC = '#7d7a72'; st.hipC = null; } break;
    case 'office': st.wall = p(['panel', 'plaster', 'brick_white', 'concrete']); st.wallC = desert ? p(['#cdbd9c', '#c4ab7e']) : st.wall === 'concrete' ? '#b9b6ac' : p(FLATS); st.core = st.wall === 'brick_white' ? 'brick_white' : 'concrete'; st.slab = 'concrete'; st.frameC = p(['#d6d3ca', '#7d8386', '#5f4d3e']); st.frame = 1; st.trimC = '#c4c0b4'; st.porch = 4; st.plinthC = '#77736a'; break;
    case 'factory_hall': st.wall = p(['brick_white', 'brick_white', 'brick_red', 'corrugated']); if (st.wall === 'corrugated') { st.wallC = p(['#5a3f40', '#46564c', '#4d5358']); st.core = 'corrugated'; } else brick(st.wall, st.wall === 'brick_white' ? p(['#b0865c', '#a87c56', '#b59468']) : '#cdb8a4'); st.slab = 'concrete'; st.dado = null; st.frameC = p(['#55605e', '#5d5a52', '#4f5c68']); st.frame = 3; st.doorC = p(['#4f6a56', '#4a647e', '#6a5a48', '#774c3b']); st.pillarC = p(['#a8621f', '#a8621f', '#9a5a2c', '#6d6a3c']); st.plinthC = '#6a5b50';
      if (c(0.8)) { roof = { kind: 'gable', pitch: near(0.28, 0.36), over: 0.35, axis: 'u' }; st.ridge = 1; } else roof = { kind: 'sawtooth', pitch: 0.5, over: 0.3, axis: 'u' }; st.stack = c(0.3) ? 1 : 0; st.gable = 'same'; st.hipC = null; st.roof = p(['corrugated', 'roof_metal']); st.roofC = '#8c8074'; break; // sheets of many ages: see patched() in civil.js
    case 'warehouse': st.wall = p(['corrugated', 'corrugated', 'corrugated', 'brick_white', 'panel']); if (st.wall === 'brick_white') brick(st.wall, p(['#b0865c', '#c2b8a4'])); else { st.wallC = st.wall === 'corrugated' ? p(['#46564c', '#5a3f40', '#53606a', '#7d7a6c', '#8a5a44']) : '#bdb9ad'; st.core = st.wall === 'corrugated' ? 'corrugated' : 'concrete'; } st.slab = 'concrete'; st.frame = 3; st.frameC = '#6f7679'; st.gable = 'same'; st.dado = null; st.hipC = null; st.plinthC = '#6f6b62'; st.pillarC = p(['#a8621f', '#6d6a3c', '#7d8386']);
      st.doorC = p(['#5f6c74', '#4f6a56', '#774c3b', '#4a647e']); roof = { kind: p(['shed', 'shed', 'gable', 'barrel']), pitch: near(0.2, 0.3), over: 0.35, axis: 'u' }; if (roof.kind === 'shed') roof.pitch = 0.09; if (roof.kind === 'barrel') roof.pitch = 0.4; if (roof.kind === 'shed') { st.roof = 'concrete'; st.roofC = p(['#c4c2ba', '#b3b2ac', '#a8a79f']); } else { st.roof = c(0.5) ? 'corrugated' : 'roof_metal'; st.roofC = p(['#8f9496', '#84898a', '#776a5e']); } break;
    case 'garage_row': st.wall = p(['brick_red', 'brick_white', 'concrete']); if (st.wall === 'concrete') { st.wallC = '#aeaba2'; st.core = 'concrete'; } else brick(st.wall); st.slab = 'concrete'; st.gable = 'same'; st.dado = null; roof = { kind: 'shed', pitch: 0.06, over: 0.3, axis: 'u' }; st.roof = p(['roof_bitumen', 'roof_slate', 'roof_bitumen']); st.roofC = st.roof === 'roof_slate' ? '#7d7a72' : '#d9d2c4'; st.hipC = null; break;
    case 'pipe_bridge': st.wall = 'corrugated'; st.core = 'corrugated'; st.slab = 'concrete'; st.pillarC = p(['#7a756a', '#5c5148', '#6d6a3c']); st.accC = p(['#b5752f', '#a8683a', '#b08a4a', '#8f9494']); st.dado = null; st.open = 1; roof = { kind: 'gable', pitch: 0.01, over: 0, axis: 'u' }; break; // open: nothing on top
  }
  if (sand) {
    const chalk = c(0.3), blue = c(0.45); st.wall = 'plaster'; st.wallC = p(chalk ? CHALK : SAND); st.core = c(0.7) ? 'mud' : 'brick_white'; st.slab = c(0.5) ? 'wood' : 'concrete'; st.trimC = p(DTRIM); st.frameC = c(0.5) ? '#5a4a38' : p(DDOOR); st.doorC = p(DDOOR); st.shutC = p(DDOOR); st.plinthC = c(0.6) ? '#4a3b2e' : '#8a6a42'; st.surround = c(0.25) ? 1 : 0; st.shutters = c(0.2); st.dado = c(0.7) ? p(['#7f9468', '#6f8f93', '#8fa0a0', '#a88a5a']) : null; st.sillC = p(['#8a9aa8', '#9aa3a6', '#b7a17a']);
    st.porch = type === 'desert_shop' ? 3 : c(0.35) ? 1 : 0; st.vigas = st.slab === 'wood' && c(0.6); st.roof = 'plaster'; st.roofC = chalk ? '#d8ceb8' : '#cbb48c'; st.tiles = c(0.7); st.parapet = near(0.6, 0.85); st.merlon = chalk || c(0.3) ? 1 : 0; st.access = b.ns === 1 && type === 'desert_house' ? (c(0.5) ? 1 : 2) : 0; st.quoin = c(0.5); st.awnC = p(['#b8923f', '#8c3a34', '#a8566a', '#3f6a94', '#b9a57c']); st.hipC = null; void blue; // access to the roof: 1 hole with a ladder, 2 stairs outside
    roof = type === 'desert_shop' ? { kind: 'flat', pitch: 0, over: 0, axis: 'u' } : { kind: 'deck', pitch: 0.01, over: 0, axis: 'u' }; if (type === 'desert_ruin') { st.wall = 'plaster'; st.core = 'mud'; st.open = 1; st.dado = null; roof.kind = 'gable'; } // deck: every roof is a storey of its own in the plan
  } else if (mud) { // plastered mud brick, often whitewashed at the top only; wash = whitewashed storeys counted from the top
    const w = type === 'waterwheel' ? 0 : c(0.42) ? 9 : c(0.72) ? 1 : 0, heads = b.L.filter(q => q.head), big = type !== 'mudhouse_s' && type !== 'waterwheel'; Object.assign(st, { kit: 'mud', wallC: p(EARTH), washC: p(WASH), wash: w, core: 'mud', slab: 'wood', trimC: p(WASH), frameC: p(['#5a4632', '#4b3927', '#6b563c']), doorC: p(['#6a4a30', '#5a3f2a', '#77563a', '#4d6a66']), shutC: p(DDOOR), plinthC: w > 1 ? '#a88f69' : '#96764e', dado: c(0.4) ? p(['#8f9f8a', '#8a9ea3', '#a88a5a']) : null,
      arch: near(0.25, 0.75), rim: w || c(0.4) ? 1 : 0, vigas: 1, roof: 'plaster', roofC: p(['#cbb992', '#d0c2a2', '#c4b089']), parapet: near(0.72, 0.9), wavy: near(0.5, 1), awnC: p(['#a24a30', '#8f3f2c', '#b0592f', '#a8875a', '#7f4a3c']), matC: p(['#c9a94e', '#bfa25a', '#c8b070']), age: near(0.6, 1), hipC: null, shutters: false, surround: 0, porch: 0, gable: 'same' });
    st.huts = heads.map(q => [q.i, q.j, b.h(q.i, q.j)]); if (heads.length && big) { const q = st.huts[0]; if (c(type === 'mudhouse_l' ? 0.75 : 0.4)) st.tower = q; if (c(0.42)) st.dome = q; } if (type === 'waterwheel') st.wheel = b.wheel; if (type === 'caravanserai') { st.gateAt = (b.cw >> 1) - 1; st.gateD = 1; }
    roof = { kind: 'deck', pitch: 0.01, over: 0, axis: 'u' };
  } else if (fort) {
    Object.assign(st, { kit: 'fort', wall: 'ashlar', wallC: p(ASHLAR), core: 'ashlar', slab: 'concrete', trimC: '#cdb88f', frameC: '#4b3927', doorC: p(['#5a4530', '#6a4a30']), plinthC: '#8f7350', dado: null, arch: 1, roof: 'plaster', roofC: p(['#bfa67c', '#b99d72', '#c4ad84']), parapet: 1.0, merlon: 1, wavy: 0, age: near(0.6, 1), hipC: null, shutters: false, surround: 0, porch: 0, gable: 'same', vousC: p([['#d2c3a0', '#7a5a3e'], ['#d6c8aa', '#6a5340'], ['#cfbf9c', '#8a5a3c']]), awnC: '#a24a30', matC: '#c9a94e' });
    st.huts = b.L.filter(q => q.head).map(q => [q.i, q.j, b.h(q.i, q.j)]); if (b.gate !== undefined) { st.gateAt = b.gate; st.gateD = type === 'castle' ? 1 : 2; } if (b.ends) st.ends = 1; if (b.whole) st.whole = b.whole; roof = { kind: 'deck', pitch: 0.01, over: 0, axis: 'u' };
  } else if (old) {
    const tower = type === 'clock_tower', hall = type === 'oldtown_hall'; Object.assign(st, { kit: 'old', wall: 'plaster', wallC: tower ? p(['#c9b48c', '#c5ad84']) : hall ? p(['#cdb98e', '#c9b38a']) : p(OCHRE), core: 'brick_red', slab: hall || tower ? 'concrete' : 'wood', trimC: p(['#d6cfbe', '#d1c8b4', '#d9d3c5']), quoin: tower || hall || c(0.6) ? 1 : 0, band: true, corner: false, surround: 0, rim: 2, arch: tower || hall ? 0.4 : near(0, 0.6), shutters: !tower && (hall || c(0.8)), shutC: p(LEAF), frameC: p(['#5a4a3c', '#d2cdc0', '#6b5442']), doorC: p(['#6a4630', '#4c6650', '#5f3a2c', '#44606c']), plinthC: p(['#8b7f6c', '#7f7463', '#978a74']),
      roof: 'roof_tile', roofC: p(CLAY), capC: p(['#a8523a', '#b05c3e', '#9f4d38']), hipC: null, porch: 0, gable: 'same', dormer: 0, dado: c(0.5) ? p(DADO) : null, age: near(0.55, 0.95), moss: near(0.1, 0.5), awnC: p([['#b04a34', '#ddd3bd'], ['#4c6a58', '#ddd3bd'], ['#3f5a74', '#d9d2c2'], ['#8a5a3a', '#d8ccae']]), signC: p(['#4a3a2e', '#3f5648', '#6a3a30', '#3a4a58']) });
    if (type === 'flathouse') { st.parapet = 0.85; st.roof = 'plaster'; st.roofC = p(['#d2c5a8', '#cdbf9f']); st.perg = b.pergola; roof = { kind: 'deck', pitch: 0.01, over: 0, axis: 'u' }; } else if (tower) { st.domeC = p(['#5b8f7c', '#62947f', '#558a7a']); roof = { kind: 'dome', pitch: 0.5, over: 0.6, axis: 'u' }; }
    else { roof = { kind: 'hip', pitch: near(0.4, 0.5), over: hall ? 0.6 : 0.45, axis: b.cw >= b.cd ? 'u' : 'v' }; if (hall) { st.mid = b.mid; st.chim = [[b.cw * 0.18, 1.9], [b.cw * 0.82, 1.9]]; } else { const e = c(0.5) ? 1 : -1; st.chim = [[b.cw / 2 + e * near(0.25, b.cw / 2 - 0.75), b.cd / 2 - near(0.1, 0.35)]]; } }
  } else if (roof.kind === 'flat') { st.roof = desert ? 'concrete' : 'roof_bitumen'; st.roofC = desert ? '#c9b994' : '#e4dccd'; st.parapet = type === 'shop' ? 0.35 : 0.68; }
  return [st, roof];
}

// rng: function returning [0,1), an object with such a method, or a seed number.
function source(rng) {
  if (typeof rng === 'function') return () => Math.min(0.9999999, rng());
  for (const k of ['next', 'float', 'random', 'f']) if (rng && typeof rng[k] === 'function') return () => Math.min(0.9999999, rng[k]());
  let s = Math.imul((rng | 0) + 1, 0x9E3779B1) >>> 0 || 1; const f = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; f(); f(); return f;
}

export function makePlan(type, opts = {}, rng = 1) {
  const T = TYPES[type]; if (!T) throw new Error('unknown building type ' + type);
  const R = source(rng), size = k => { const [a, z] = T[k], r = a + Math.floor(R() * (z - a + 1)); return opts[k] === undefined ? r : opts[k]; }, cw = size('cw'), cd = size('cd'); let ns = size('ns');
  if (VILLAGE.includes(type) && cw < 3 && cd < 3) ns = 1; // no room for a stair: start, flight and arrival need three cells in a row
  const b = new Builder(cw, cd, ns, R), h = GEN[type](b, opts), [st, roof] = looks(type, b, opts); if (h !== undefined) st.door = h;
  return { type, cw, cd, ns, basement: b.basement, room: b.room, use: b.use, wu: b.wu, wv: b.wv, stairs: b.stairs, roof: { ...roof, ...opts.roof }, style: { ...st, ...opts.style } };
}
