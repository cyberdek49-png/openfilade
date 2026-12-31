// Two people whose computers have the wrong time: one is four minutes fast, the other 35 hours. The web server and the notice boards have the right one. Both have to see each other and to read what the other says, a line no board has taken comes back into the field, everything they sign has the right time, and the battle they fight for a sector is signed by both and counts. The real page of the game, by mouse and keyboard.
//   node tools/test/clock_free.test.mjs        OUT=folder saves pictures        PART=hall stops before the battle (no 3D picture)        OFF=4,2100 = so many minutes fast
import { war } from '../lib/warpeople.mjs';
import { KIND } from '../../src/net/kinds.js';
const OFF = (process.env.OFF || '4,2100').split(',').map(Number), { ok, must, come, end, sleep, boards } = await war(), flat = s => (s || '').replace(/\s+/g, ' ').trim(), say = s => console.log('         ' + s);
// Whatever asks Date in this page gets the wrong time
const wrong = min => `(() => { const D = Date, off = ${min * 6e4}, N = function (...a) { return a.length ? new D(...a) : new.target ? new D(D.now() + off) : new D(D.now() + off).toString(); }; Object.setPrototypeOf(N, D); N.prototype = D.prototype; N.now = () => D.now() + off; N.parse = D.parse; N.UTC = D.UTC; globalThis.Date = N; })()`;
const events = () => boards.flatMap(b => b.core.seen).flatMap(m => { try { const q = JSON.parse(m.text); return q[0] === 'EVENT' && q[1]?.id ? [{ t: m.t / 1000, e: q[1] }] : []; } catch { return []; } });
let why; try {
  const A = await come('Ada', 0, wrong(OFF[0])), B = await come('Bodo', 1, wrong(OFF[1])), both = [A, B];
  for (const [i, P] of both.entries()) { const raw = await P.js(t => (Date.now() - t) / 6e4, Date.now()), d = await P.v('(V, t) => V.now() - t / 1000', Date.now()); ok(Math.abs(raw - OFF[i]) < .1 && Math.abs(d) < 4, `the computer of ${P.name} is ${raw.toFixed(0)} minutes off, the war ${d.toFixed(1)} s`); }
  for (const P of both) ok(await P.until(() => __app.net.witness.V.people === 2, 45e3, 'two people'), `${P.name} is told that two people are here`);
  for (const [i, P] of both.entries()) { const s = await P.js(() => document.querySelector('.on-until:not([hidden])')?.innerText || ''); ok(s.includes(OFF[i] < 100 ? `wrong by ${OFF[i]} minutes` : `wrong by ${Math.round(OFF[i] / 60)} hours`), `${P.name} reads: "${s}"`); await P.pic('1_front_' + P.name); }

  // --- the hall ---
  for (const P of both) await P.tab('hall'); for (const [P, n] of [[A, 'Bodo'], [B, 'Ada']]) ok(await P.until(n => [...document.querySelectorAll('.hl-p')].some(e => e.innerText.includes(n)), 45e3, n + ' in the list', n), `${P.name} sees ${n} in the hall`);
  const talk = async (P, s) => { await P.type('.tk input', s); await P.page.keyboard.press('Enter'); }, line = (P, s, ms = 20e3) => P.until(s => [...document.querySelectorAll('.tk-p')].some(e => e.innerText.includes(s)), ms, 'the line', s);
  await talk(A, 'who fights with me tonight'); ok(await line(B, 'who fights with me tonight'), 'Bodo reads what Ada says'); await talk(B, 'I do, where'); ok(await line(A, 'I do, where'), 'Ada reads what Bodo says'); for (const P of both) await P.pic('2_hall_' + P.name);
  // no board takes it: it comes back, and does not stand there as if somebody had read it
  await sleep(3200); for (const b of boards) b.core.bars = [KIND.line]; await talk(A, 'nobody will ever read this'); const back = await A.until(() => document.querySelector('.tk input').value === 'nobody will ever read this' && document.querySelector('.tk-w:not([hidden])')?.innerText, 15e3, 'the line comes back'); ok(back, `a line no board has taken comes back with the reason: "${back}"`); ok(!await line(A, 'nobody will ever read this', 300), 'and does not stand in the hall'); await A.pic('3_back'); for (const b of boards) b.core.bars = []; await A.js(() => { document.querySelector('.tk input').value = ''; });
  if (process.env.PART === 'hall') { times(); await end(); await new Promise(() => {}); }

  // --- a battle that counts ---
  for (const P of both) await P.tab('front'); await A.press('.on-do .on-go', 'a battle for a sector'); must(await A.until(() => __app.net.room && __app.sh.stack.at(-1).name === 'lobby', 40e3, 'the lobby'), 'Ada opens a battle for a sector'); const at = await A.js(() => __app.net.room.front);
  must(await B.until(id => __app.net.witness.V.games.get(id)?.n === 1 && /into the battle/i.test(document.querySelector('.on-do .on-go')?.innerText || ''), 45e3, 'the battle on his map', at), `Bodo sees it on his map, and his gold button says: "${flat(await B.js(() => document.querySelector('.on-do .on-go').innerText))}"`); await B.press('.on-do .on-go', 'into it'); must(await A.until(() => __app.net.room.guests.length === 2, 40e3, 'both'), 'both are in the lobby');
  await B.press('.lo-d .on-go', 'ready'); await A.until(() => !document.querySelector('.lo-d .on-go').disabled, 20e3, 'START'); await A.press('.lo-d .on-go', 'start'); for (const P of both) must(await P.until(() => window.__game?.running && __game.w.tick > 5, 150e3, 'a battle that runs'), `the battle runs for ${P.name}`);
  const t0 = Date.now(), tick = P => P.js(() => __game.w.tick); let n = 0; while (await tick(A) < 3720 && Date.now() - t0 < 9 * 60e3) { for (const P of both) await P.js(i => { const G = __game, L = G.w.squads.filter(q => q.pl === G.me && !q.gone && !q.veh && q.men.length), q = L[i % L.length]; if (q) G.session.send({ p: G.me, c: 'stance', ids: [q.id], v: i % 2 ? 'prone' : 'crouch' }); }, n); n++; await sleep(4000); }
  await A.page.bringToFront(); await A.page.keyboard.press('Escape'); await sleep(600); await A.click('give up'); await sleep(500); await A.press('.dlg .bad', 'yes, give up'); for (const P of both) ok(await P.until(() => __game.w.over && __app.sh.stack.at(-1)?.name === 'end', 30e3, 'the end'), `it is over for ${P.name}`);
  for (const P of both) { const S = await P.until(() => { const S = __app.net.witness.state(); return S?.done && S.brought && S; }, 90e3, 'the result'), s = flat(await P.js(() => document.querySelector('.af')?.innerText)); ok(S && S.signed === 2 && S.brought.front, `signed by ${S?.signed} of ${S?.of}, and it counts for ${P.name}: "${s.slice(0, 260)}"`); await sleep(500); await P.pic('4_end_' + P.name); }
  for (const P of both) { const q = await P.until(() => __app.net.witness.V.past(__app.net.witness.V.keys.me, 5)[0], 30e3, 'in the war book'); ok(q && q.sector === at && Math.abs(q.at - Date.now() / 1000) < 400, `and it stands in the war book of ${P.name}, for the right sector and hour`); }
  times();
} catch (e) { why = e || 'broken'; }
await end(why);

// Everything the two have signed: its own time, and every time inside of it
function times() {
  const L = events(), kinds = new Set(L.map(q => q.e.kind)), late = L.map(q => q.e.created_at - q.t), worst = Math.max(...late.map(Math.abs)), inside = L.flatMap(q => [...`${q.e.content} ${JSON.stringify(q.e.tags.filter(t => t[0] !== 'expiration'))}`.matchAll(/(?<![\d.])1[789]\d{8}(?!\d)/g)].map(m => [+m[0] - q.t, q.e.kind])).filter(([d, k]) => d > 130 && d < 40 * 3600);
  ok(L.length > 20 && worst < 90, `${L.length} signed messages of ${kinds.size} kinds, none more than ${worst.toFixed(0)} s off`); ok(!inside.length, 'and none of them speaks of a time that has not come yet' + (inside.length ? ': ' + inside.slice(0, 5).map(([d, k]) => `kind ${k} ${d.toFixed(0)} s`).join(', ') : ''));
}
