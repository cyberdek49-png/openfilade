// The living picture behind the menus is a small world of its own with parts of the battle in it. The page tests leave it out, because it takes a minute to draw without a graphics card: so here it is built and lives for three minutes without being drawn. Whatever the battle asks of a world has to be there too.
//   node tools/test/title.test.mjs
import { TitleScene, SCENES } from '../../src/title.js';
let bad = 0, n = 0; const ok = (v, what) => { n++; if (!v) bad++; console.log(`${v ? 'ok    ' : 'FAILED'} ${what}`); };
for (const S of SCENES) {
  const T = new TitleScene({}, S); let w = null, e = null; try { w = T.w = TitleScene.world(S); T.dress(w); } catch (x) { e = x; } ok(!e, `${S.theme}, ${S.time}: the scene is put up ${e ? String(e.stack).split('\n').slice(0, 3).join(' | ') : ''}`); if (e) continue;
  const N = k => w.str.filter(s => s.kind === k).length, men = () => w.sol.filter(s => s && s.mode < 2 && !s.gone).length, was = men(), at0 = T.patrol.x; ok(N('outpost') === 1 && N('wire') === 9 && N('mgnest') === 1 && N('dump') === 1, `outpost, nest, dump and nine lengths of wire stand (${w.str.length})`); ok(w.trench.list ? w.trench.list.length > 8 : true, 'trenches are dug'); ok(T.wreck.dead || T.wreck.gone || T.wreck.hp <= 0, 'the wreck is a wreck');
  try { for (let i = 0; i < 3600; i++) { w.step([]); if (T.patrol && !T.patrol.order && !T.patrol.moving && i % 140 === 0) { const [x, y] = T.walk[T.leg++ % 2]; w.squads_.give(T.patrol, { t: 'move', x, y }); } } } catch (x) { e = x; } ok(!e, `it lives for three minutes ${e ? String(e.stack).split('\n').slice(0, 3).join(' | ') : ''}`); ok(men() === was && was > 15, `${was} men, all of them still there`); ok(T.leg > 1, `the patrol walks its way (${T.leg} times)`); ok(!w.over, 'and the battle in it never ends');
}
console.log(`${n - bad} ok, ${bad} failed`); process.exit(bad ? 1 : 0);
