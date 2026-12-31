// A battlefield that was made somewhere else. On a large map the ground, the tiles and the ways of a battle take seconds; a worker makes them while the page goes on showing its loading picture, and the page takes the finished number fields over.
//   field(opt, { makePlan, step, map }) -> { map, grid, nav }     in the worker: plain data, nothing but numbers, lists and typed arrays, so that postMessage can carry it. step(name, share) is told how far it is; map: when it is there already
//   Only for maps of the newer generators (mapgen.js newer): the oldest one reads its heights a little differently
//   freight(field) -> [ArrayBuffer]                           the large ones, to be handed over instead of copied
//   wake(field) -> field                                      in the page: the map gets its readers back (hAt, surfAt, topAt, roofAt)
// new World(opt, { ready }) builds on it. The numbers are those the page would have made itself, tools/test/ready.test.mjs compares both ways field by field.
import { generateMap, readers } from './mapgen.js';
import { Earth } from './earth.js';
import { Grid } from './grid.js';
import { Nav } from './nav.js';
import { Building } from './buildings.js';

const isObj = v => v !== null && typeof v === 'object';
// Own typed arrays of an object, also those that lie in a list (one per kind of mover)
const fields = o => { const R = {}; for (const k of Object.keys(o)) { const v = o[k]; if (ArrayBuffer.isView(v) || Array.isArray(v) && v.some(a => ArrayBuffer.isView(a)) && v.every(a => a === null || ArrayBuffer.isView(a))) R[k] = v; } return R; };
export function field(opt, { makePlan, step, map = null } = {}) {
  step?.('ground', 0); map ||= generateMap(opt, { makePlan }); step?.('tiles', .6); const earth = new Earth(map), grid = new Grid(map, earth), w = { map, earth, grid }; grid.buildings = []; for (const r of map.buildings) { const b = new Building(r, w); grid.buildings.push(b); grid.restamp(b); } step?.('ways', .75); const nav = new Nav(grid, earth), bare = {}; step?.('done', 1); for (const k of Object.keys(map)) if (typeof map[k] !== 'function') bare[k] = map[k];
  return { map: bare, grid: fields(grid), nav: fields(nav) };
}
export function freight(F) { const L = new Set(), seen = new Set(), S = [F]; while (S.length) { const o = S.pop(); if (!isObj(o) || seen.has(o)) continue; seen.add(o); if (ArrayBuffer.isView(o)) { if (o.byteLength > 65536 && o.byteLength === o.buffer.byteLength) L.add(o.buffer); continue; } if (Array.isArray(o)) { if (typeof o[0] === 'number') continue; for (const v of o) S.push(v); } else for (const k of Object.keys(o)) S.push(o[k]); } return [...L]; }
export function wake(F) { const m = F.map, M = m.margin; Object.assign(m, readers({ C: m.C, C1: m.C + 1, N2: m.N2, ce: M.C, c1: M.C + 1, ne: M.N2, H: m.H, HE: M.H, surf: M.surf, T: m.top, F: m.roof })); return F; }
