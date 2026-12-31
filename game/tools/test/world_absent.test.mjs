// What if the referee does not come? The job on the code host can be late, fail, or be switched off, while people go on fighting. world.json is 7 hours, 1, 3, 10 and 40 days old then: does a page come to the same front as the one he would have written, what does it say as long as it does not know everything, and can somebody use the gap?
//   node tools/test/world_absent.test.mjs [ages | alone | nobody | empty | limit | hour | clock | forged | dated | keep]
// Real battles with real signatures, five boards in memory that have been away for hours or have lost messages (world_kit.mjs, ask, does what src/net does with W.gap). The referee himself, when he comes back: world_referee.test.mjs, part back.
import { DAY, HOUR, KIND, begin, dice, inWorld, seasonOf } from '../../src/world/base.js';
import { fold, keep, open, pack, start } from '../../src/world/front.js';
import { latest } from '../../src/world/home.js';
import { valid } from '../../src/world/result.js';
import { World } from '../../src/world/world.js';
import { BITS, ask, battle, done, evening, ok, part, people, same } from './world_kit.mjs';
import { merge } from '../../src/world/result.js';
const S = '2027-01', T0 = begin(S), NOW = begin('2027-02') + 11 * DAY + 15 * HOUR, block = { birth: BITS }, P = await people(12, 'Falk'), r = dice('absent'); P.forEach((p, i) => { p.army = i % 3; p.skill = (r() - .5) * 400; });
const event = (p, m, at) => p.K.sign({ kind: KIND.result, created_at: at, tags: [['t', 'openfilade'], ['v', '1'], ['b', p.born], ['s', inWorld(seasonOf(at))], ['expiration', String(at + 71 * DAY)]], content: JSON.stringify(m) });
// Two or three battles a day from New Year to the 12th of February, one against one, told by the host and now and then by the other one too
const E = [], fight = (p, q, at, secs, front, arms, won = r() < .5 ? 0 : 1) => { const m = battle({ sides: [[p], [q]], at, secs, won, front, arms }).message(), L = [event(p, m, at + secs + 4)]; if (r() < .3) L.push(event(q, m, at + secs + 40)); return L; };
{ let s = start(S); for (let d = 0; d < 43; d++) { const t = T0 + d * DAY, L = evening(s, P, d < 31 ? d : d - 31, 3, r, { size: 1 }), M = []; for (const q of L) { const [a, b] = q.who.map(w => P.find(p => p.key === w.k)); M.push(...fight(a, b, q.at, q.secs, q.front, q.arms, q.won)); } E.push(...M); s = keep(s, told(M), t + DAY + 7300); } }
function told(L, now = NOW) { const M = new Map(); for (const e of L) { if (e.created_at > now) continue; const V = valid(e.content, { by: e.pubkey, at: e.created_at, now, birth: BITS }); if (!V.ok) { ok(false, 'not valid: ' + V.why); continue; } const q = M.get(V.R.id); if (q) q.push(V.R); else M.set(V.R.id, [V.R]); } return [...M.values()].map(merge).filter(Boolean); }
const all = E.filter(e => e.created_at <= NOW), world = now => { const L = told(E, now); return fold(keep(start(S), L, now), L, now); }, file = now => pack(world(now), { more: { made: now, upto: now, left: 0 } }), page = (json, p = P[0]) => new World({ keys: p.K, json, block }), right = world(NOW), T3 = W => [0, 1, 2].map(a => W.own.filter(v => v === a).length).join('/');
// Each board has been away at some time, none has all, but each message hangs on at least one
const away = (k, n, a, b) => e => Math.floor(e.created_at / DAY) % n !== k || e.created_at % DAY < a * HOUR || e.created_at % DAY > b * HOUR, lost = p => () => r() > p, holes = L => { const B = [away(0, 3, 0, 9), lost(.05), away(1, 4, 8, 20), lost(.1), away(0, 5, 0, 24)].map(f => L.filter(f)); for (const e of L) if (!B.some(b => b.includes(e))) B[0].push(e); return B; }, boards = holes(all);
const like = (W, now, what) => { const V = W.now(now), F = W.front(now), off = V.own.filter((o, i) => o !== right.own[i]).length, grip = Math.max(...V.grip.map((g, i) => Math.abs(g - right.grip[i]))); return ok(off === 0 && grip <= 1 && V.count[0] === right.count[0] && V.s === right.s && JSON.stringify(V.fame.map(f => [f.s, f.won, f.armies])) === JSON.stringify(right.fame.map(f => [f.s, f.won, f.armies])), `${what}: ${off} sectors wrong, grip ${grip / 10} %, ${V.count[0]} of ${right.count[0]} battles, ${T3(V)} instead of ${T3(right)}`) && F; };

await part('ages', () => {
  for (const [name, age] of [['7 hours', 7 * HOUR], ['1 day', DAY], ['3 days', 3 * DAY], ['10 days', 10 * DAY], ['40 days', 40 * DAY]]) {
    const W = page(file(NOW - age)), before = W.front(NOW), n0 = before.known, wrong = before.sectors.filter((s, i) => s.own !== right.own[i]).length, n = ask(W, boards, NOW, { limit: 300 }), F = like(W, NOW, name); same([n0.upto, n0.old, n0.busy], [NOW - age, age > 9 * HOUR, false], name + ': before it has asked it says how far it knows everything'); if (F) same(F.known, { upto: NOW, busy: false, old: false }, name + ': afterwards nothing is missing'); console.log(`  ${name}: ${wrong} of 75 sectors wrong at first, ${n} questions, then ${T3(W.now(NOW))} as it should be; ${all.filter(e => e.created_at > NOW - age).length} messages were missing`); ok(n < 40, 'not too many questions: ' + n);
    // it stays right: a new battle, and the next small question ten minutes later
    ok(W.gap(NOW + 300) === null && !!W.gap(NOW + 700), 'then one small question every ten minutes');
  }
  const W = page(''); same([W.front(NOW).known.upto, W.now(NOW).s], [begin('2027-02'), '2027-02'], 'without any file it begins with this month'); ask(W, boards, NOW, { limit: 300 }); ok(W.now(NOW).count[0] === right.count[0] && W.front(NOW).known.upto === NOW, 'and has all battles of it');
});

await part('alone', () => {
  // three of five boards do not answer, or only one is left
  const W = page(file(NOW - 3 * DAY)); ask(W, [null, null, all, null, null], NOW); like(W, NOW, 'only one board answers'); const X = page(file(NOW - 3 * DAY)); ask(X, [null, boards[1], null, boards[3], null], NOW); const B = new Set([...boards[1], ...boards[3]]), L = told(all.filter(e => e.created_at <= NOW - 3 * DAY || B.has(e))), due = fold(keep(start(S), L, NOW), L, NOW); same([X.now(NOW).count[0], X.now(NOW).own.join()], [due.count[0], due.own.join()], 'two boards with holes: all that hangs on them'); const Y = page(file(NOW - 3 * DAY)); ask(Y, [[], all, []], NOW); like(Y, NOW, 'the first one is empty');
});

await part('nobody', () => {
  // no board can be reached: it does not ask all the time, it says that something may be missing, and it goes on as soon as somebody is back
  const W = page(file(NOW - 3 * DAY)); let asked = 0; const T = []; for (let t = NOW; t < NOW + 3600; t += 5) { if (W.gap(t)) { asked++; T.push(t - NOW); W.fill([null, null], t); } } const F = W.front(NOW + 3600); ok(asked > 5 && asked < 60, `an hour without anybody: asked ${asked} times`); same([F.known.busy, F.known.old, F.known.upto], [false, true, NOW - 3 * DAY], 'it says until when it knows everything'); let t = NOW + 3600; for (; t < NOW + 4400; t += 5) { ask(W, boards, t, { most: 50 }); if (W.front(t).known.upto > NOW) break; } const V = W.now(t); ok(V.count[0] === right.count[0] && V.own.join() === fold(keep(start(S), told(all), t), told(all), t).own.join(), `they are back: after ${Math.round((t - NOW - 3600) / 60)} minutes everything is there`);
});

const crowd = (W, n, now) => { for (let i = 0; i < n; i++) W.take({ id: String(i).padStart(64, 'a'), pubkey: String(i).padStart(64, 'b'), kind: KIND.here, created_at: now - 5, tags: [['t', 'openfilade'], ['h', 'eu-1'], ['r', 'eu']], content: JSON.stringify({ T: 400, name: 'Man ' + i, doing: 'hall' }), sig: '0'.repeat(128) }, now, { sure: true }); };
await part('empty', () => {
  // more than 160 people online: each page asks one board only. If that one does not take battles it has none, and must not be believed
  const W = page(file(NOW - 3 * DAY)); crowd(W, 200, NOW); ok(!W.small(NOW), 'a large world'); const q = W.gap(NOW); same([q.boards, q.from], [1, 0], 'one board'); W.fill([[]], NOW); same([W.gap(NOW)?.from, W.gap(NOW + 1)], [1, null], 'it had nothing: the next one is asked'); const X = page(file(NOW - 3 * DAY)); crowd(X, 200, NOW); ask(X, [[], all, []], NOW, { limit: 300 }); like(X, NOW, 'the first one is empty');
});

await part('limit', () => {
  // a busy day, and boards that give a hundred at once
  const t = NOW - DAY - 9 * HOUR, L = []; for (let i = 0; i < 130; i++) L.push(...fight(P[i % 12], P[(i + 1 + (i % 5)) % 12], t + i * 600, 580, -1, [-1, -1])); const M = [...all, ...L].sort((a, b) => a.created_at - b.created_at), W = page(file(NOW - 3 * DAY)), n = ask(W, [M, M], NOW, { limit: 100 }); const R = told(M), due = fold(keep(start(S), R, NOW), R, NOW), V = W.now(NOW); ok(V.count[0] === due.count[0] && V.own.join() === due.own.join() && due.count[0] > right.count[0] + 100 && W.front(NOW).known.upto === NOW, `${L.length} messages of one day, a hundred at once: ${V.count[0]} of ${due.count[0]} battles in ${n} questions`);
});

await part('hour', () => {
  // the boards are free, so a page takes only so much from them in an hour, whatever hangs there. Then it says so, and goes on in the next one
  const e = all.at(-1), junk = []; for (let i = 0; i < 40000; i++) junk.push({ ...e, id: i.toString(16).padStart(64, '0'), pubkey: (i % 3000).toString(16).padStart(64, 'c'), created_at: NOW - 3 * DAY + ((i * 6) % (3 * DAY)) }); const W = page(file(NOW - 3 * DAY)); let got = 0; const fill = W.fill.bind(W); W.fill = (A, t) => { got += A.reduce((n, L) => n + (L?.length || 0), 0); fill(A, t); }; junk.sort((a, b) => b.created_at - a.created_at); let n = 0; for (let q; n < 200 && (q = W.gap(NOW)); n++) { const A = junk.filter(e => e.created_at >= q.filter.since && e.created_at <= q.filter.until).slice(0, 500); W.fill([A, A].slice(0, q.boards), NOW); W.raw.length = 0; W.todo.length = 0; if (W.hole.win) { W.hole.win.left = 0; W.filled(W.hole.win); } } const F = W.front(NOW); ok(got > 6000 && got < 14000, `${got} messages, then it is enough`); same([F.known.old, F.known.busy, F.known.upto < NOW - 9 * HOUR], [true, false, true], 'and says that something is missing'); ok(!!W.gap(NOW + 3700), 'an hour later it goes on');
});

await part('clock', async () => {
  // The clock of this computer is wrong: whole hours when somebody has set the wrong time zone, days when its battery is empty. Net finds it out some seconds after it has connected, until then the page has asked, listened and worked out the front with the wrong time. Afterwards it has to be like a page whose clock was right
  const later = NOW + 7 * HOUR, due = world(later), here = (p, at) => p.K.sign({ kind: KIND.here, created_at: at, tags: [['t', 'openfilade'], ['b', p.born], ['h', 'eu-1'], ['r', 'eu'], ['expiration', String(at + 90)]], content: JSON.stringify({ T: 20, doing: 'hall', name: p.name, a: p.army }) }), after = E.filter(e => e.created_at > NOW + 60 && e.created_at < later - 60);
  for (const [name, off] of [['9 hours slow', -9 * HOUR], ['10 minutes slow', -600], ['4 minutes fast', 240], ['2 hours fast', 2 * HOUR], ['13 hours fast', 13 * HOUR], ['3 days fast', 3 * DAY], ['60 days fast', 60 * DAY]]) for (const json of [file(NOW - 7 * HOUR), '']) {
    const W = page(json), what = `${name}, ${json ? 'with' : 'without'} a file`, o = NOW + off, t = NOW + 6; W.setMe({ profile: { name: 'Falk 0', emblem: [1, 2, 3, 4], motto: '', army: 0, alliance: '', since: T0 }, born: P[0].born }); W.see('person', P[3].key); W.wants(o); W.front(o); ask(W, boards, o, { limit: 300, most: 6 }); for (let i = 0; i < 3; i++) W.take(here(P[1], NOW - 9 + i * 3), o + i); W.due(o);
    // now net knows it
    W.front(t); W.front(o + 1); /* another part of the page has not heard of it yet */ const F = W.front(t), q = W.wants(t), h = [0, 1, 2].map(i => W.take(here(P[1], t + i * 7), t + i * 7).why); same([F.season, F.day, off < 0 || q.some(f => f.authors?.includes(P[3].key)), h], ['2027-02', 11, true, ['', '', '']], what + ': the right day at once, it asks again, people are heard'); same([(await W.make('here', {}, t)).created_at, W.online(t + 20)], [t, 1], what + ': what it signs has the right time'); const n = ask(W, boards, t + 20, { limit: 300 }); if (json) like(W, NOW + 20, what); else ok(W.now(NOW + 20).count[0] === right.count[0] && W.now(NOW + 20).own.join() === fold(keep(start('2027-02'), told(all), NOW), told(all), NOW).own.join(), `${what}: ${W.now(NOW + 20).count[0]} of ${right.count[0]} battles`); ok(n < 40, what + ': questions ' + n);
    // and the evening goes on: what comes in now counts on the day on which it was fought
    for (const e of after) { W.take(e, e.created_at + 2); while (W.work(e.created_at + 2, 50)); } if (json) same([W.now(later).own.join(), W.now(later).count[0]], [due.own.join(), due.count[0]], what + ': seven hours later'); }
});

await part('forged', () => {
  // A BAD BOARD, the first one in the order of this page: it hides all battles of the last three days, and hands out thirty forged ones a day in the names of honest people, so that their own would be too many. Every honest board checks what it passes on, this one does not
  const lies = []; for (const e of all.filter(e => e.created_at > NOW - 3 * DAY)) for (let i = 0; i < 30; i++) lies.push({ ...e, id: (lies.length + 1).toString(16).padStart(64, 'd'), created_at: e.created_at + i, content: e.content.replace(/"w":\d/, '"w":' + (i % 2)) }); let W = page(file(NOW - 3 * DAY)), sigs = 0; const run = W => { for (let q, i = 0; i < 99 && (q = W.gap(NOW)); i++) { W.fill([lies, all].slice(q.from, q.from + q.boards).map(L => L.filter(e => e.created_at >= q.filter.since && e.created_at <= q.filter.until).sort((a, b) => b.created_at - a.created_at).slice(0, 500)), NOW); for (let k = 0; W.work(NOW, 1) && k < 5000; k++) sigs++; } }; run(W); like(W, NOW, `${lies.length} forged ones`); ok(sigs < 400, `that costs ${sigs} signatures`); ok(W.liars.size === 0, 'and no honest person counts as a liar');
});

await part('dated', async () => {
  // A CHEAT USES THE GAP: as long as nobody closes the days, two friends can write battles into them that were never fought, with the dates of those days. What does it bring compared with somebody who really plays every evening? No more than those evenings would have brought: every day has its own limits
  const [a, b] = await people(2, 'Wasp'), day = d => begin('2027-02') + d * DAY, faked = d => Array.from({ length: 6 }, (_, i) => event(a, battle({ sides: [[a], [b]], at: day(d) + 9 * HOUR + i * 1800, secs: 1300, won: 0 }).message(), day(d) + 9 * HOUR + i * 1800 + 1304)), all10 = Array.from({ length: 10 }, (_, i) => faked(1 + i)).flat(), points = W => Math.round(W.person(a.key, NOW).points); const with_ = async (json, L) => { const W = page(json); ask(W, [[...all, ...L].sort((x, y) => x.created_at - y.created_at), all], NOW); return points(W); };
  const old = await with_(file(NOW - 11 * DAY), all10), one = await with_(file(NOW - 11 * DAY), faked(10)), fresh = await with_(file(NOW - 7 * HOUR), all10); console.log(`  sixty invented battles of two friends, dated back over ten days: ${old} points when the referee has been away for eleven days (${one} for one such day), ${fresh} when he was there`); ok(fresh === 0, 'a day that is closed takes nothing any more'); ok(old <= one * 10.5 && one < 120, 'ten days bring what ten evenings would have brought');
});

await part('keep', async () => {
  // what a page has worked out itself lasts until the next visit, and a newer file takes its place
  const old = file(NOW - 3 * DAY), W = page(old); same(W.save(NOW), '', 'before it knows everything there is nothing to keep'); ask(W, boards, NOW, { limit: 300 }); const kept = W.save(NOW), K = open(kept); same([K.file.upto, K.own.join(), K.count[0]], [NOW, right.own.join(), right.count[0]], 'its own picture, in the form of world.json'); same(page(file(NOW - 7 * HOUR)).save(NOW), '', 'a good file needs no other');
  const H = 'https://raw.githubusercontent.com/cyberdek49-png/openfilade/world/world.json', net = t => async url => ({ ok: url === H, text: async () => t }), base = 'https://somebody.example/game/', go = async (t, k, now = NOW + 600) => (await latest({ fetch: net(t), base, kept: k, now })).json, fresh = file(NOW - HOUR); ok(await go(old, kept) === kept && await go(fresh, kept) === fresh && await go(old, kept.slice(0, 500)) === old && await go(old, undefined) === old && await go(old, kept, NOW - DAY) === old, 'at the next visit: the newer of the two, and never a broken one or one from the future'); const X = page(kept); same([X.now(NOW + 600).own.join(), X.front(NOW + 600).known.old], [right.own.join(), false], 'so it goes on where it was');
  const Y = page(old), told_ = []; Y.on(k => told_.push(k)); const now2 = NOW; ok(Y.renew(fresh) && told_.includes('front') && !Y.renew(fresh) && !Y.renew(old) && !Y.renew('{"v":1'), 'a page that stays open takes a newer file, once'); ask(Y, boards, now2, { limit: 300 }); like(Y, now2, 'after a newer file');
});
done();
