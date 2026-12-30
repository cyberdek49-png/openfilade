// The picture keeps fluid on weak machines (render/pace.js): simulated machines, no browser.
import { Pace, TOP, EASE, lighter } from '../../src/render/pace.js';
let ok = 0, bad = 0; const is = (c, what) => { if (c) ok++; else { bad++; console.log('  WRONG ' + what); } };
// how much of the full work each level leaves for a graphics card (rough shares of a picture at 1440p)
const LEFT = [1, .84, .72, .52, .43, .35, .27];
// ms = time the card needs for a full picture; hz = the screen; js = time of the game itself; when(t) = how heavy the scene is at second t
function run({ ms, hz = 60, js = 3, secs = 90, cap = 0, when = () => 1, level = 0, saver = 0, rigid = false, menu = true, flat = false }) {
  // the card works on one picture while the next is prepared; a picture appears with the next beat of the screen. rigid = the card waits for that beat before it goes on (then 17 ms already mean 30 pictures)
  const p = new Pace({ cap, level }), log = []; const v = 1000 / hz; let t = 0, free = 0, shown = 0; if (menu) for (let i = 0; i < 200; i++) p.screen((saver ? 1 / saver : 1 / hz) * (1 + (i % 3 - 1) * .02));
  while (t < secs * 1000) { const w = ms * (flat ? 1 : LEFT[p.level]) * when(t / 1000), start = Math.max(t + js, free), end = start + w; let at = Math.ceil(end / v - .02) * v; at = Math.max(at, shown + v, cap ? shown + 1000 / cap : 0, saver ? shown + 1000 / saver : 0); free = rigid ? at : end; const dt = at - shown; shown = at; t = Math.max(t + js, at - v); const n = p.add(dt / 1000, js / 1000); if (n >= 0) log.push([+(at / 1000).toFixed(1), n, p.why]); }
  return { p, log, level: p.level, fps: p.fps };
}
const show = (name, r) => { if (process.argv.includes('-v')) console.log(name.padEnd(34), 'level', r.level, 'fps', r.fps?.toFixed(0), JSON.stringify(r.log)); return r; };
let r = show('strong card', run({ ms: 7 })); is(r.level === 0 && !r.log.length, 'a strong card keeps everything');
r = show('strong card, 144 Hz', run({ ms: 11, hz: 144 })); is(r.level === 0, '90 pictures on a fast screen are fine, nothing is taken away');
r = show('a little too slow (24 ms)', run({ ms: 24 })); is(r.level >= 1 && r.level <= 3 && r.fps >= 47, 'a card that is a little too slow gets fluid without losing sharpness');
r = show('half as fast as needed (36 ms)', run({ ms: 36 })); is(r.level >= 3 && r.level <= 4 && r.fps >= 45, 'half as fast: fluid at level 3 or 4');
r = show('built-in graphics (60 ms)', run({ ms: 60 })); is(r.level >= 5 && r.fps >= 45, 'built-in graphics become playable'); is(r.log.filter(l => l[2] !== 'steady')[0][0] < 8 && r.log.length < 12, 'within seconds');
r = show('hopeless (200 ms)', run({ ms: 200 })); is(r.level === TOP, 'a hopeless one ends at the lightest picture');
r = show('no graphics card (900 ms)', run({ ms: 900 })); is(r.level === TOP && r.log[0][0] < 12, 'without a graphics card it goes to the lightest picture at once');
r = show('five seconds a picture, no gain', run({ ms: 5800, flat: true, secs: 200 })); is(r.level === TOP, 'far too slow: the lightest picture stays, whatever it gains');
r = show('24 ms, card waits for the screen', run({ ms: 24, rigid: true })); is(r.level >= 3 && r.fps >= 47, 'the same when the card waits for the screen');
r = show('screen of 30', run({ ms: 8, saver: 30, secs: 170 })); is(!r.log.length, 'a screen that only shows 30 changes nothing');
r = show('power saver switched on later', run({ ms: 8, saver: 30, secs: 900, menu: false })); is(r.level === 0, 'a browser that only draws 30 keeps the full picture'); is(r.log.length <= 12, 'and it is not tried again and again: ' + r.log.length);
r = show('processor too slow', run({ ms: 8, js: 45 })); is(r.level === 0, 'when the rules take the time the picture stays');
r = show('limit 30', run({ ms: 28, cap: 30 })); is(r.level === 0, 'with a limit of 30 a card that makes 30 is good enough');
r = show('one heavy minute', run({ ms: 13, secs: 220, when: t => t > 20 && t < 70 ? 2.1 : 1 })); is(r.log.some(l => l[1] > 0), 'a heavy minute makes it lighter'); is(r.level === 0, 'and afterwards everything comes back');
r = show('on the edge (20 ms)', run({ ms: 20.6, secs: 600 })); is(r.log.length <= 14, 'on the edge it does not swing to and fro, changes: ' + r.log.length);
{ const p = new Pace({}); let n = -1; for (let i = 0; i < 300; i++) n = Math.max(n, p.add(i % 40 ? 1 / 60 : .5, .002)); is(n === -1, 'single long pauses (loading, another tab) change nothing'); }
{ const q = { shadow: 3072, ao: 10, grass: 1, msaa: 4, scale: 1, soft: true }; for (let n = 1; n <= TOP; n++) { const a = lighter(q, n - 1), b = lighter(q, n); is(['shadow', 'ao', 'grass', 'msaa', 'scale'].every(k => b[k] <= a[k]), 'every level is lighter than the one before: ' + n); } for (let n = 0; n <= 3; n++) is(lighter(q, n).scale === 1, 'full sharpness on level ' + n); const l = { shadow: 1536, ao: 0, grass: 0, msaa: 0, scale: .8, soft: false }; is(lighter(l, 2).msaa === 0 && lighter(l, 2).shadow === 1536 && lighter(l, 2).ao === 0, 'never better than what is set'); is(EASE[0] && !Object.keys(EASE[0]).length, 'level 0 takes nothing away'); }
console.log(`${ok} ok, ${bad} failed`); process.exit(bad ? 1 : 0);
