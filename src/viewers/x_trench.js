// Test scene: several trenches near the first start position.
import { Earth, TRENCH, shapePath } from '../sim/earth.js';
import { TrenchMesh } from '../render/trenchmesh.js';
import { Marks } from '../render/marks.js';
export default async function ({ g, map, terrain }) {
  const e = new Earth(map), s = map.starts[0], X = s.x + 40, Y = s.y, go = (type, pts, shape) => { const T = TRENCH[type]; e.carve(shapePath(pts, shape), T.w, T.d, 1, T.spoil, Object.keys(TRENCH).indexOf(type) + 1); };
  go('fire', [[X, Y - 26], [X + 4, Y - 8], [X, Y + 22]], 'snake'); go('comm', [[X, Y], [X - 14, Y + 4], [X - 30, Y - 2]], 'zigzag'); go('sap', [[X + 3, Y - 12], [X + 18, Y - 14]], 'line'); go('fire', [[X + 18, Y - 28], [X + 20, Y + 10]], 'square'); go('pit', [[X + 12, Y + 14]], 'line'); go('tank', [[X - 12, Y + 16], [X - 3, Y + 18]], 'line');
  e.mark('worn', X - 14, Y - 10, 8, 1); for (const [cx, cy, r] of [[X + 10, Y - 2, 1.8], [X + 12, Y - 22, 1.1], [X - 20, Y + 14, 4], [X - 9, Y - 12, 1.2], [X + 9, Y + 5, 1.2]]) { e.mark('burnt', cx, cy, r * 1.6, .4); e.crater(cx, cy, r); } const marks = new Marks(g, map, terrain), tm = new TrenchMesh(g, map, e, terrain, marks); let t = performance.now(); tm.sync(999); console.info('trench build ms', Math.round(performance.now() - t)); window.__x = { X, Y };
  // men walking about, two vehicles driving, some hits and blood
  for (let k = 0; k < 9; k++) { let x = X - 26 + k * 4.4, z = Y - 24 + (k * 7) % 11, a = .9 + k * .13; for (let i = 0; i < 60; i++) { a += Math.sin(i * .21 + k) * .05; x += Math.cos(a) * .68; z += Math.sin(a) * .68; marks.foot(x, z, a, i & 1); } }
  for (const [id, x0, z0, a0, tr] of [[1, X - 34, Y + 26, -.55, true], [2, X - 30, Y - 30, .35, false]]) { let x = x0, z = z0, a = a0; for (let i = 0; i < 260; i++) { a += Math.sin(i * .03 + id) * .006; x += Math.cos(a) * .25; z += Math.sin(a) * .25; marks.roll(id, x, z, a, tr ? 2.7 : 2.1, tr ? .55 : .38, tr); } }
  marks.add('blood', X + 7, Y - 15, 1.3); marks.add('spray', X + 8.2, Y - 14, 1.6, .7); marks.add('crumbs', X + 14, Y - 6, 4); for (let i = 0; i < 12; i++) marks.add('snowhit', X + 4 + i * .8, Y + 11 + (i * 5) % 3, .35); marks.add('scorch', X - 9, Y - 12, 6); marks.add('rubble', X + 15, Y + 4, 3); marks.update();
}
