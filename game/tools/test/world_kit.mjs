// People and battles on paper for the tests of the online world: everybody signs with a real key, only nobody has played.
//   const A = await people(6, 'Falk') -> [{ K, key, name, born, army, ally }]        const G = battle({ sides: [[A[0]], [A[1]]], at, secs, won, ... }) -> { C, E, id, stamps, message(by?), left(p, minute), late ... }
//   paper(people, { at, secs, won, front, arms }) -> R as merge() returns it, without any signature: for large numbers
import { Keys, checked } from '../../src/net/keys.js';
import { birth } from '../../src/world/profile.js';
import { B64, canon, dice } from '../../src/world/base.js';
import { card, cardId, end, endId, gather, later, merge, protest, signCard, signEnd, signMinute, valid } from '../../src/world/result.js';
let good = 0, bad = 0; const want = process.argv[2] || '';
export const ok = (c, m) => { if (c) good++; else { bad++; console.log('  FAILED: ' + m); } return !!c; }, same = (a, b, m) => ok(canon(a) === canon(b), `${m}: ${canon(a)} instead of ${canon(b)}`.slice(0, 700));
export async function part(name, f) { if (!name.startsWith(want)) return; const t = performance.now(); try { await f(); } catch (e) { ok(false, name + ': ' + (e?.stack || e)); } console.log(name.padEnd(16), ((performance.now() - t) / 1000).toFixed(1) + ' s'); }
export const done = () => { console.log(`${good} ok, ${bad} failed`); process.exit(bad ? 1 : 0); };
export const BITS = 8, NOW = 1799800000;
export async function people(n, name = 'Man', o = {}) { const L = []; for (let i = 0; i < n; i++) { const K = new Keys(); L.push({ K, key: K.me, name: `${name} ${i + 1}`, born: await birth(K.me, { now: NOW - 9e6, need: o.bits ?? BITS }), army: o.army ?? -1, ally: o.ally || '' }); } return L; }
let nr = 0; const HASH = 'a1b2c3d4e5f60718';
export function battle({ sides, at = NOW, secs = 1500, won = 0, front = -1, arms = sides.map(() => -1), gen = [], map = '', mode = 'skirmish', score, orders = 200, hash = HASH, minutes }) {
  const all = sides.flatMap((L, side) => L.map(p => ({ key: p.key, name: p.name, born: p.born, side, army: p.army, ally: p.ally }))), who = sides.flat(), C = card({ battle: 'test-' + String(++nr).padStart(8, '0'), ver: 'test', at, map, mode, layout: sides.map((L, i) => Math.max(1, L.length + gen.filter(g => g[0] === i).length)), front, arms, seats: all, gen }), id = cardId(C), side = new Map(all.map(p => [p.key, p.side])), sc = score || sides.map((_, i) => i === won ? 180 : won < 0 ? 100 : 0), n = minutes ?? Math.floor(secs / 60);
  const from = new Map(all.map(p => [p.key, 0])), to = new Map(all.map(p => [p.key, secs])), stamps = new Map(who.map(p => [p.key, signCard(p.K, id, at, side.get(p.key))])), late = [];
  const G = { C, id, stamps, who, side, secs, at, score: (k, won_ = won) => sides.map((_, i) => won_ < 0 ? 200 - k * 4 : Math.max(0, Math.round(200 - k * (i === won_ ? 1 : 8)))),
    minute(p, k, sc = G.score(k)) { stamps.set(p.key, later(stamps.get(p.key), signMinute(p.K, id, { n: k, side: side.get(p.key), hash, score: sc }, at + k * 60))); return G; },
    left(p, minute) { to.set(p.key, minute * 60); return minute > 0 ? G.minute(p, minute) : G; },
    come(p, s, minute) { who.push(p); late.push({ key: p.key, name: p.name, born: p.born, side: s, army: p.army, ally: p.ally }); side.set(p.key, s); from.set(p.key, minute * 60); to.set(p.key, secs); stamps.set(p.key, signCard(p.K, id, at + minute * 60, s)); return G; },
    end(o = {}) { return end({ secs, won, hash, score: sc, people: who.map(p => ({ from: from.get(p.key), to: to.get(p.key), orders, kills: 10, lost: 10 })), late, ...o }); },
    sign(E, L = who, now = at + secs) { for (const p of L) if (to.get(p.key) > secs - 90) stamps.set(p.key, signEnd(p.K, id, endId(E), now)); return G; },
    protest(p, why = 'kicked', now = at + secs) { stamps.set(p.key, protest(p.K, id, why, now, side.get(p.key))); return G; },
    message(E = null, L = undefined) { const e = E || G.end(); if (L !== null) G.sign(e, L || who); return gather(C, e, stamps); } }; void n; return G;
}
// Everything as a page does it: look at the message, put the messages of one battle together
export const told = (msgs, o = {}) => { const V = msgs.map(m => valid(m.m || m, { check: checked, birth: BITS, now: NOW + 9e5, ...o, ...(m.by ? { by: m.by, at: m.at } : {}) })); return { V, why: V.map(v => v.why), R: merge(V.map(v => v.R)) }; };
// What Lines does with W.gap(): every board answers from its own list, newest first, never more than `limit` at once. boards = [[events] | null (does not answer), ...]        -> how many questions it took
export function ask(W, boards, now, { limit = 500, most = 999 } = {}) { let n = 0; for (let q; n < most && (q = W.gap(now)); n++) { W.fill(boards.slice(q.from, q.from + q.boards).map(L => L && L.filter(e => q.filter.kinds.includes(e.kind) && e.created_at >= q.filter.since && e.created_at <= q.filter.until).sort((a, b) => b.created_at - a.created_at || (a.id < b.id ? -1 : 1)).slice(0, Math.min(limit, q.filter.limit))), now); while (W.work(now, 50)); } return n; }
const number = () => { const r = dice('paper', ++nr); return Array.from({ length: 22 }, () => B64[(r() * 64) | 0]).join(''); };
export function paper(sides, { id, at = NOW, secs = 1500, won = 0, front = -1, arms = sides.map(() => -1), gen = [], sure = true, w = 1, gone = new Set(), mode = 'skirmish' } = {}) { return { id: id || number(), at, t: at + secs, ripe: at + secs + (sure ? 0 : 900), secs, ver: 'test', mode, front, arms, lay: sides.map(L => Math.max(1, L.length)), map: '', won, w, sure, why: '', who: sides.flatMap((L, s) => L.map(p => ({ k: p.key, n: p.name, b: '', s, a: p.army ?? -1, al: p.ally || '', in: gone.has(p.key) ? .3 : 1, o: true, x: 40, l: 40, gone: gone.has(p.key), signed: !gone.has(p.key) }))), gen, quarrel: [], claims: [] }; }

// --- a season on paper: people who play every evening, some more, some less -------------------------------------------------
//   invent(300, r) -> people without real keys, with an army and a skill of their own        evening(S, people, day, battles, r) -> R of one day: half of them where it is hot, a third where a sector is about to fall, the rest anywhere
//   month(people, battles a day, r, { more: (day, S) => further R, ...o }) -> { S: the state after the season, days: [T of every fifth day], falls, first (on the first day), moved (by generals), end }
import { DAY, begin, short } from '../../src/world/base.js';
import { keep, show, start } from '../../src/world/front.js';
export const invent = (n, r, o = {}) => Array.from({ length: n }, (_, i) => { let key = ''; for (let k = 0; k < 8; k++) key += ((r() * 4294967296) >>> 0).toString(16).padStart(8, '0'); return { key, name: (o.name || 'Man') + ' ' + i, army: o.army ?? (r() * 3) | 0, ally: '', skill: (r() + r() + r() - 1.5) * 400 }; });
export function evening(S, P, day, n, r, o = {}) {
  const L = [], M = show(S, begin(S.s) + 1).sectors, line = M.filter(q => q.line), hot = M.filter(q => q.hot && q.line), weak = line.slice().sort((a, b) => a.grip - b.grip).slice(0, 5), own = M.map(q => q.own); for (let i = 0; i < n; i++) {
    const size = o.size ?? [1, 1, 1, 2, 2, 3, 4, 5, 5, 10][(r() * 10) | 0], pick = (army, k) => { const out = new Set(); let tries = 0; while (out.size < k && tries++ < 500) { const p = P[(r() * P.length) | 0]; if (p.army === army || tries > 200) out.add(p); } return [...out]; }, u = r(), G = u < .5 && hot.length ? hot : u < .8 ? weak : line, s = r() < .9 ? G[(r() * G.length) | 0] : null, near = s ? s.links.map(j => own[j]).filter(q => q !== own[s.id]) : [], a = (r() * 3) | 0, A = s && near.length ? near[(r() * near.length) | 0] : a, B = s ? own[s.id] : (a + 1 + ((r() * 2) | 0)) % 3; if (A === B) continue;
    const x = pick(A, size), y = pick(B, size).filter(p => !x.includes(p)); if (!x.length || !y.length) continue; const sk = L => L.reduce((a, p) => a + p.skill, 0) / L.length, d = sk(x) - sk(y), chance = 1 / (1 + 10 ** (-d / 400)); L.push(paper([x, y], { at: begin(S.s) + day * DAY + Math.floor(r() * 84000), secs: 900 + Math.floor(r() * 1500), won: r() < chance ? 0 : 1, front: s ? s.id : -1, arms: [A, B] }));
  } return L;
}
export function month(P, battles, r, o = {}) {
  const s = '2027-01', t0 = begin(s); let S = start(s, null, o), falls = 0, moved = 0, first = 0; const days = []; for (let d = 0; d < 31; d++) { const A = o.grow ? P.slice(0, Math.round(o.grow * (P.length / o.grow) ** (d / 30))) : P, n = battles < 1 ? A.length * battles : battles, L = evening(S, A, d, n ? Math.max(1, Math.round(n * (.6 + r() * .8))) : 0, r, o); if (o.more) L.push(...o.more(d, S, A)); S = keep(S, L, t0 + (d + 1) * DAY + 7300, o); if (o.look) o.look(d, S, A); if (S.s !== s) break; const mid = t0 + (d + 1) * DAY, by = S.moves.filter(m => m[0] > mid - DAY && m[0] < mid).length; falls += by; if (!d) first = by; moved += S.moves.filter(m => m[0] === mid).length; if (d % 5 === 0) days.push([0, 1, 2].map(a => S.own.filter(v => v === a).length).join('/')); }
  return { S, days, falls, first, moved, end: S.fame[0], last: o.last };
}
export const sum = (S, L) => L.reduce((a, p) => a + (S.people.get(short(p.key))?.s || 0), 0);
