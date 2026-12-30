// Checks the floor plans: 200 random plans of every type.   node tools/test/bplan.test.mjs
import assert from 'node:assert/strict';
import { makePlan, TYPES, USE, reach, roomAt, useAt, panelAt, isTerrace, slabOpen, DU, DV } from '../../src/sim/bplan.js';
import { P_NONE, P_WALL, P_WIN, P_DOOR, P_BIGWIN, P_GATE, P_PART, P_PDOOR, P_RAIL } from '../../src/sim/bconst.js';

const gen = seed => () => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9E3779B9 | 0; let t = Math.imul(seed ^ seed >>> 12, 0x297a2d39); t ^= t >>> 15; return (t >>> 0) / 4294967296; };
const same = (a, b) => JSON.stringify(a, (k, v) => ArrayBuffer.isView(v) ? Array.from(v) : v) === JSON.stringify(b, (k, v) => ArrayBuffer.isView(v) ? Array.from(v) : v);
const N = 200, OUT = new Set([P_WALL, P_WIN, P_DOOR, P_BIGWIN, P_GATE]), DECK = new Set([P_RAIL, P_WIN, P_NONE]), YARD = new Set([P_WALL, P_DOOR, P_GATE]), OPEN = new Set([P_NONE, P_RAIL, P_BIGWIN]), t0 = performance.now(); let plans = 0, rooms = 0;

function check(p, name) {
  const { cw, cd, ns } = p, T = TYPES[p.type], n = cw * cd * ns, at = (i, j, s) => roomAt(p, i, j, s), torn = !!p.style.whole, wide = p.type === 'pipe_bridge' || p.type === 'desert_ruin', gate = p.style.gateAt !== undefined, porch = (i, j, s) => useAt(p, i, j, s) === USE.porch, along = (i, j, s, d) => p.stairs.some(f => f.side === d && f.i === i && f.j === j && (f.s === s || f.s === s - 1)), msg = (t, i, j, s) => `${name}: ${t} at ${i},${j},${s}`;
  for (const [k, v] of [['cw', cw], ['cd', cd], ['ns', ns]]) assert(v >= T[k][0] && v <= T[k][1], `${name}: ${k}=${v} outside ${T[k]}`);
  assert.equal(p.room.length, n); assert.equal(p.use.length, n); assert.equal(p.wu.length, (cw + 1) * cd * ns); assert.equal(p.wv.length, cw * (cd + 1) * ns); assert.equal(typeof p.basement, 'boolean');
  assert(['hip', 'gable', 'half', 'flat', 'shed', 'barrel', 'sawtooth', 'dome', 'spire', 'deck'].includes(p.roof.kind), name + ': roof ' + p.roof.kind);
  // every cell that has a floor can be walked to; stair cells and halls open to the storey below only need their flight or their floor
  const seen = reach(p); for (let s = 0; s < ns; s++) for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) if (at(i, j, s)) {
    if (s) assert(at(i, j, s - 1) || gate && !at(i, j, 0) && !at(i, j, 1) && s === 2, msg('cell hangs in the air', i, j, s)); assert(p.use[i + cw * (j + cd * s)] <= 14); if (p.roof.kind === 'flat') assert(p.use[i + cw * (j + cd * s)] > 0, msg('open cell under a flat roof', i, j, s)); if (!slabOpen(p, i, j, s) || p.stairs.some(f => f.i === i && f.j === j && f.s === s)) assert(seen[i + cw * (j + cd * s)], msg('not reachable', i, j, s));
  }
  // panels agree with the rooms on both sides
  if (!wide && !torn) for (let s = 0; s < ns; s++) for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) if (at(i, j, s)) for (let d = 0; d < 4; d++) { // (low ruins and breached walls are open in any direction)
    const a = at(i, j, s), b = at(i + DU[d], j + DV[d], s), t = panelAt(p, i, j, s, d), ta = isTerrace(p, i, j, s) || porch(i, j, s), tb = b && (isTerrace(p, i + DU[d], j + DV[d], s) || porch(i + DU[d], j + DV[d], s));
    if (!b) assert((porch(i, j, s) ? OPEN : ta ? s ? DECK : YARD : OUT).has(t), msg('hole in the outside wall, side ' + d + ' type ' + t, i, j, s)); else if (a !== b) assert(t !== P_NONE && t !== P_RAIL, msg('no partition, side ' + d + ' type ' + t, i, j, s)); else assert(!OUT.has(t), msg('wall inside a room, side ' + d, i, j, s));
    if (b && a !== b && ta === !!tb) assert(t === P_PART || t === P_PDOOR, msg('bad partition ' + t, i, j, s));
  }
  for (let s = 0; s < ns; s++) for (let j = 0; j < cd; j++) for (let i = 0; i <= cw; i++) if (!at(i - 1, j, s) && !at(i, j, s)) assert.equal(p.wu[i + (cw + 1) * (j + cd * s)], P_NONE, name + ': panel outside');
  for (const f of p.stairs) { assert(at(f.i, f.j, f.s) && (at(f.i, f.j, f.s + 1) || f.s === ns - 1 && p.roof.kind === 'flat'), name + ': stair into nowhere'); assert(f.dir >= 0 && f.dir < 4); if (f.side !== undefined) { assert((f.side - f.dir) & 1, name + ': narrow flight across its wall'); for (const s of [f.s, f.s + 1]) if (s < ns && at(f.i, f.j, s)) assert(isTerrace(p, f.i, f.j, s) || [P_WALL, P_PART, P_RAIL].includes(panelAt(p, f.i, f.j, s, f.side)) || at(f.i, f.j, s) === at(f.i + DU[f.side], f.j + DV[f.side], s), name + ': opening behind a flight'); } }
  if (p.roof.kind === 'flat') assert(['garage_row'].includes(p.type) || p.stairs.some(f => f.s === ns - 1), name + ': no way to the roof');
  // firing posts: each facade of two or more cells has a window for every three cells (gable ends of long buildings may be blind, and so may the upper part of a high hall, where nobody can stand)
  const long = Math.max(cw, cd); for (let s = 0; s < ns; s++) for (let d = 0; d < 4; d++) { let len = 0, w = 0; for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) if (at(i, j, s) && !isTerrace(p, i, j, s) && !porch(i, j, s) && !at(i + DU[d], j + DV[d], s) && !along(i, j, s, d) && !(slabOpen(p, i, j, s) && !p.stairs.some(f => f.i === i && f.j === j))) { const t = panelAt(p, i, j, s, d); len++; if (t === P_WIN || t === P_BIGWIN) w++; } if (len > 1 && (d & 1 ? cw : cd) === long && !torn && !wide && !(p.type === 'clock_tower' && [2, 4, 5].includes(s))) assert(w > 0 && (w >= Math.floor(len / 3) || gates(p, s, d) + w >= Math.floor(len / 3)), `${name}: ${w} windows on a facade of ${len}, storey ${s} side ${d}`); }
  if (!wide && !gate) assert(outDoors(p) > 0 || p.use.subarray(0, cw * cd).includes(USE.porch), name + ': no outside door'); let f = 0; for (let i = 0; i < cw; i++) if ([P_DOOR, P_GATE, P_NONE].includes(panelAt(p, i, cd - 1, 0, 1)) && at(i, cd - 1, 0)) f++; assert(f > 0 || wide || gate || p.type.startsWith('citywall'), name + ': no door on the street side'); rooms += new Set(p.room).size - 1;
}
const gates = (p, s, d) => { let n = 0; for (let j = 0; j < p.cd; j++) for (let i = 0; i < p.cw; i++) if (roomAt(p, i, j, s) && !roomAt(p, i + DU[d], j + DV[d], s) && [P_GATE, P_DOOR].includes(panelAt(p, i, j, s, d))) n++; return n; };
const outDoors = p => { let n = 0; for (let d = 0; d < 4; d++) n += gates(p, 0, d); return n; };

for (const type of Object.keys(TYPES)) {
  for (let k = 0; k < N; k++) { const a = makePlan(type, {}, gen(k * 7919 + 13)), b = makePlan(type, {}, gen(k * 7919 + 13)); assert(same(a, b), `${type} ${k}: not deterministic`); check(a, `${type} ${k} (${a.cw}x${a.cd}x${a.ns})`); plans++; }
  const T = TYPES[type]; for (let cw = T.cw[0]; cw <= T.cw[1]; cw++) for (let cd = T.cd[0]; cd <= T.cd[1]; cd++) for (let ns = T.ns[0]; ns <= T.ns[1]; ns++) for (let k = 0; k < 12; k++) { const p = makePlan(type, { cw, cd, ns, desert: k % 3 === 0 }, gen(k + 99)); assert.equal(p.cw, cw); assert.equal(p.cd, cd); check(p, `${type} fixed ${cw}x${cd}x${ns} ${k}`); plans++; } // every size
}
assert(!same(makePlan('house', {}, gen(1)), makePlan('house', {}, gen(2))), 'seeds make no difference'); assert(same(makePlan('house', {}, 5), makePlan('house', {}, 5))); assert.throws(() => makePlan('igloo'));
const src = await (await import('node:fs/promises')).readFile(new URL('../../src/sim/bplan.js', import.meta.url), 'utf8'); assert(!/Math\.(random\(|sin|cos|tan|atan|exp|log|pow|sqrt)/.test(src), 'bplan.js uses functions that differ between machines');
console.log(`ok: ${plans} plans of ${Object.keys(TYPES).length} types, ${rooms} rooms, ${(performance.now() - t0).toFixed(0)} ms`);
