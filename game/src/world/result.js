// What happened in a battle, signed by the people who were there. ONE signature per person is enough for a result, because every signature stands for all that came before it: the end names the card, a minute names the card, and nobody needs more than the last thing somebody has signed.
//
// THE CARD, made by the host when the battle begins, the same on every page:
//   const C = card({ battle: 'x7Kq2m9PzT', ver: '0.4.0', at, map: mapHash or '', mode: 'skirmish', layout: [10, 10], front: 31 | -1, arms: [0, 2], seats: [{ key, name, born, side, army, ally }], gen: [[1, 100]] })
//     at = seconds since 1970, gen = computer generals: side, strength in percent, arms = the army a side fights for (-1 none), army = the player's own (-1 none), ally = number of his alliance or ''
//   cardId(C) -> 'Jx3...' 22 letters, the number of the battle        cardOk(C) -> '' or why not. A page signs only a card that is ok, in which it finds itself in its own seat, with its own ground, and whose time is right by its own clock (5 minutes)
// WHAT A PAGE SIGNS (K = Keys, now = its own clock). A stamp = [time, signature, words]. It goes to the others over the direct lines, they look at it with stampOk(key, stamp, checked, id)
//   signCard(K, id, now, side)      at the beginning, and when somebody comes later      signMinute(K, id, { n, side, hash, score }, now)   every 60 s of the battle: n = 1, 2, 3 ..., score = one number for each side, more is better (tickets)
//   signEnd(K, id, endId(E), now)      protest(K, id, why, now, side)   "I was there, and it was not like that" (why = a short word: 'orders' 'hash' 'kicked')
//   Whoever has not signed for three minutes is out: the others give his army to a general. A minute whose hash or score is not one's own is not kept, the last good one stays
// THE END, the same on every page:
//   const E = end({ secs: 1510, won: 0 | -1, hash, score: [212, 0], people: [{ from: 0, to: 1510, orders: 412, kills: 61, lost: 40 }] (in the order of the card, then those who came later), late: [{ key, name, born, side, army, ally }] })      secs, from, to = time of the battle, not of the clock
// THE MESSAGE: gather(C, E, stamps) -> contents of `result` (kind 4720); stamps = Map(key -> last stamp, use later(a, b)). 40 people = about 10 KB. The host sends it; whoever is number i of the card sends his own after sendsAfter(C, key) seconds when nobody has done it yet, or when what was sent is not what he saw
//
//   valid(contents, { by, at, now, check, birth }) -> { ok: true, why: '', R }         by, at = writer and time of the event, check = checked of keys.js (1.6 ms for each person; without it everything else is looked at)
//     why: 'shape' 'size' 'world' (played in another world, ?world=) 'mode' (free play counts nothing) 'time' 'short' (under 8 minutes) 'few' (nobody played) 'born' 'twice' (one person in two seats) 'foreign' (sent by somebody who was not there) 'unsigned' (somebody is named who has signed nothing) 'forged' 'dispute' (somebody was still there after he is said to have left, or is said to have stayed without any sign of it)
//   merge([R, R, ...]) -> one R out of all that was sent about the same battle, whatever came first          fold() of front.js takes these
//     R = { id, at, t (end), ripe (from when on it counts), secs, front, arms, map, won, w: 1 | .5 | 0, sure, why: '' | 'dispute' | 'alarm', who: [{ k: key, n: name, s: side, a: army, al: alliance, in: 0 .. 1 (how much of the battle), o: active, x: kills, l: lost, gone, signed }], gen: [[side, percent]], quarrel: [keys], claims: [[won, [keys]]] }
//     Settled at once: more than half of those who were there at the end have signed the same, and one of every side that was still there. Without that it counts a quarter of an hour later, when nobody of the others has said anything else.
//     Two contrary ends or a protest: the last minute decides that somebody has signed AGAINST HIS OWN SIDE. Was the other side clearly ahead in it (65 %), it has won, for half; else nothing counts for anybody. Whoever signs two different ends has lied, his word is worth nothing.
import { KIND, MIN, HOUR, WORLD, canon, isKey, isShort, tight, whole, wide } from './base.js';
import { cleanName } from './names.js';
import { bornOk } from './profile.js';
import { sha } from '../net/secret.js';
import { hex } from '../net/keys.js';

export const LEAST = 8 * MIN, ORDERS = 20, SETTLE = 15 * MIN, CLEAR = .65, MOST = 60, MAX = 15600, MODES = ['skirmish', 'front', 'squads', 'sd', 'defend'];
const digest = o => tight(hex(sha(canon(o)))).slice(0, 22), isId = s => typeof s === 'string' && /^[\w-]{22}$/.test(s), num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, list = (v, a, b) => Array.isArray(v) && v.length >= a && v.length <= b, text = (v, n) => typeof v === 'string' && v.length <= n, isAlly = s => s === '' || isShort(s);
const row = p => [tight(p.key), p.name, p.born || '', p.side, p.army ?? -1, p.ally || ''], round = v => Math.max(0, Math.round(v) || 0);

export const card = o => ({ v: 1, ...(WORLD && { w: WORLD }), b: o.battle, ver: o.ver, at: Math.floor(o.at), map: o.map || '', mode: o.mode, lay: o.layout.slice(), f: o.front ?? -1, arms: o.arms.slice(), who: o.seats.map(row), gen: (o.gen || []).map(g => [g[0], Math.round(g[1])]) });
export const cardId = digest, endId = digest;
export const end = o => ({ t: round(o.secs), w: o.won, h: o.hash, sc: o.score.map(round), add: (o.late || []).map(row), p: o.people.map(q => [round(q.from), round(q.to), round(q.orders), round(q.kills), round(q.lost)]) });
const rowOk = (r, sides) => { if (!list(r, 6, 6)) return 'shape'; const k = typeof r[0] === 'string' && r[0].length === 43 ? wide(r[0], 64) : ''; if (!isKey(k) || tight(k) !== r[0] || !text(r[1], 48) || !text(r[2], 18) || !whole(r[3], 0, sides - 1) || !whole(r[4], -1, 2) || !isAlly(r[5])) return 'shape'; const N = cleanName(r[1]); return N.ok && N.name === r[1] ? '' : 'shape'; };
export function cardOk(C) { if (!C || C.v !== 1 || !text(C.b, 24) || C.b.length < 8 || !text(C.ver, 24) || !whole(C.at, 1.7e9, 4e9) || !text(C.map, 24) || !text(C.mode, 12) || !list(C.lay, 2, 4) || !C.lay.every(n => whole(n, 1, 20)) || !whole(C.f, -1, 74) || !list(C.arms, C.lay.length, C.lay.length) || !C.arms.every(a => whole(a, -1, 2)) || !list(C.who, 1, 40) || !list(C.gen, 0, 40) || !C.gen.every(g => list(g, 2, 2) && whole(g[0], 0, C.lay.length - 1) && whole(g[1], 1, 1000))) return 'shape'; if ((C.w || '') !== WORLD) return 'world'; if (!MODES.includes(C.mode)) return 'mode'; for (const r of C.who) { const w = rowOk(r, C.lay.length); if (w) return w; } return new Set(C.who.map(r => r[0])).size === C.who.length ? '' : 'twice'; }

// --- signatures. A stamp is an event of kind 26324 without tags; what can be worked out again is not kept of it
const stamp = (K, words, now) => { const e = K.sign({ kind: KIND.stamp, created_at: Math.floor(now), tags: [], content: JSON.stringify(words) }); return [e.created_at, tight(e.sig), words]; };
export const signCard = (K, id, now, side = 0) => stamp(K, ['c', id, side], now), signMinute = (K, id, m, now) => stamp(K, ['m', id, m.side, m.n, m.hash, m.score.map(round)], now), signEnd = (K, id, eid, now) => stamp(K, ['e', id, eid], now), protest = (K, id, why, now, side = 0) => stamp(K, ['p', id, side, String(why).slice(0, 12)], now);
export function eventOf(key, s) { const e = { pubkey: key, created_at: s[0], kind: KIND.stamp, tags: [], content: JSON.stringify(s[2]), sig: wide(s[1], 128) }; e.id = hex(sha(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content]))); return e; }
const wordsOk = (w, id) => list(w, 3, 6) && w[1] === id && (w[0] === 'e' ? w.length === 3 && isId(w[2]) : whole(w[2], 0, 3) && (w[0] === 'c' && w.length === 3 || w[0] === 'm' && w.length === 6 && whole(w[3], 1, 2000) && text(w[4], 32) && list(w[5], 2, 4) && w[5].every(v => num(v, 0, 1e7)) || w[0] === 'p' && w.length === 4 && text(w[3], 12)));
export const stampOk = (key, s, check, id = s?.[2]?.[1]) => list(s, 3, 3) && whole(s[0], 1.7e9, 4e9) && typeof s[1] === 'string' && s[1].length === 86 && wordsOk(s[2], id) && (!check || check(eventOf(key, s)));
const height = w => w[0] === 'e' ? 1e6 : w[0] === 'p' ? 1e5 : w[0] === 'm' ? w[3] : 0;
export const later = (a, b) => !a ? b : !b ? a : height(b[2]) > height(a[2]) ? b : a; // the one that says more
// In the message the number of the battle and of the end stand only once
const pack = w => w[0] === 'e' ? ['e'] : [w[0], ...w.slice(2)], unpack = (s, id, eid) => [s[0], s[1], s[2] === 'e' ? ['e', id, eid] : [s[2], id, ...s.slice(3)]];
export function gather(C, E, stamps) { return { c: C, e: E, s: [...C.who, ...E.add].map(r => { const s = stamps.get(wide(r[0], 64)); return s ? [s[0], s[1], ...pack(s[2])] : 0; }) }; }
export const sendsAfter = (C, key) => { const i = C.who.findIndex(r => r[0] === tight(key)); return i < 0 ? 400 : i * 8; };

// --- is it true? ----------------------------------------------------------------------------------------------------------
const no = why => ({ ok: false, why, R: null });
export function valid(o, { by = '', at = 0, now = Infinity, check = null, birth = 22 } = {}) {
  if (typeof o === 'string') { if (o.length > MAX) return no('size'); try { o = JSON.parse(o); } catch { return no('shape'); } } if (!o || typeof o !== 'object') return no('shape'); const { c: C, e: E, s: S } = o, bad = cardOk(C); if (bad) return no(bad); const sides = C.lay.length;
  if (!E || !whole(E.t, 0, 86400) || !whole(E.w, -1, sides - 1) || !text(E.h, 32) || !list(E.sc, sides, sides) || !E.sc.every(v => num(v, 0, 1e7)) || !list(E.add, 0, MOST - C.who.length)) return no('shape'); for (const r of E.add) { const w = rowOk(r, sides); if (w) return no(w); } const who = [...C.who, ...E.add], n = who.length; if (new Set(who.map(r => r[0])).size !== n) return no('twice');
  if (!list(E.p, n, n) || !list(S, n, n)) return no('shape'); for (const p of E.p) if (!list(p, 5, 5) || !p.every(v => whole(v, 0, 1e6)) || p[1] > E.t || p[0] > p[1]) return no('shape');
  const id = cardId(C), eid = endId(E), keys = who.map(r => wide(r[0], 64)); if (by && !keys.includes(by)) return no('foreign'); if (birth) for (let i = 0; i < n; i++) if (!bornOk(keys[i], who[i][2], birth)) return no('born');
  // everybody who is named has signed something of this battle, and for the side he is said to have fought on
  const stamps = []; for (let i = 0; i < n; i++) { const s = S[i]; if (!list(s, 3, 7)) return no('unsigned'); const u = unpack(s, id, eid); if (!stampOk(keys[i], u, null, id)) return no('shape'); if (u[2][0] !== 'e' && u[2][2] !== who[i][3]) return no('dispute'); stamps.push(u); }
  // time: the end is when it was signed (the middle one of all signatures). It took eight minutes on the clock too, not only in fast motion, and it is told soon afterwards
  const T = stamps.filter(s => s[2][0] === 'e').map(s => s[0]).sort((a, b) => a - b); if (!T.length) return no('unsigned'); const t = T[T.length - 1 >> 1], real = t - C.at; if (E.t < LEAST || real < LEAST - 30) return no('short'); if (T.some(v => Math.abs(v - t) > 5 * MIN) || real < E.t / 3 - MIN || real > E.t * 2 + 4 * HOUR || stamps.some(s => s[0] < C.at - 5 * MIN || s[0] > t + 5 * MIN) || t > now + 10 * MIN || at && (at < t - 5 * MIN || at > t + 2 * HOUR)) return no('time');
  // whoever is said to have left has signed no later minute, whoever is said to have stayed has given a sign of it
  for (let i = 0; i < n; i++) { const w = stamps[i][2], to = E.p[i][1]; if (w[0] === 'm' && w[3] * MIN > to + 150 || w[0] !== 'e' && w[0] !== 'p' && to > (w[0] === 'm' ? w[3] * MIN : E.p[i][0]) + 4 * MIN) return no('dispute'); }
  if (check) for (let i = 0; i < n; i++) if (!check(eventOf(keys[i], stamps[i]))) return no('forged');
  const P = who.map((r, i) => { const [from, to, orders, x, l] = E.p[i], secs = to - from; return { k: keys[i], n: r[1], b: r[2], s: r[3], a: r[4], al: r[5], in: Math.round(secs / E.t * 100) / 100, o: secs >= 3 * MIN && orders >= Math.max(8, ORDERS * Math.min(1, secs / LEAST)), x, l, gone: to < E.t - 90, signed: stamps[i][2][0] === 'e' }; }); if (!P.some(p => p.o)) return no('few');
  return { ok: true, why: '', R: settle({ id, at: C.at, t, ripe: t, sent: at || t, secs: E.t, ver: C.ver, mode: C.mode, front: C.map ? -1 : C.f, arms: C.arms, lay: C.lay, map: C.map, won: E.w, w: 1, sure: false, why: '', who: P, gen: C.gen, quarrel: [], claims: [], eid, stamps }) };
}
// Who was there at the end has signed? Then it is so
const there = R => R.who.filter(p => !p.gone), sidesOf = L => new Set(L.map(p => p.s));
function settle(R) { const H = there(R), Y = H.filter(p => p.signed), S = sidesOf(Y); R.sure = Y.length * 2 > H.length && [...sidesOf(H)].every(s => S.has(s)) && S.size === sidesOf(R.who).size; R.ripe = R.sure ? R.t : R.t + SETTLE; return R; }
const front = sc => { let b = -1; if (sc) sc.forEach((v, i) => { if (b < 0 || v > sc[b]) b = i; }); return b; }, lead = (sc, s) => { const sum = sc ? sc.reduce((a, b) => a + b, 0) : 0; return sum ? sc[s] / sum : 0; };
// The last minute that somebody has signed although another side was ahead in it: nobody lies against himself
function admitted(L) { let b = null; for (const R of L) R.stamps.forEach(s => { const w = s[2]; if (w[0] === 'm' && front(w[5]) !== w[2] && (!b || w[3] > b[3] || w[3] === b[3] && canon(w) < canon(b))) b = w; }); return b ? b[5] : null; }
const strip = R => { const { stamps, eid, sent, ...o } = R; void stamps; void eid; void sent; return o; };

export function merge(L) {
  L = L.filter(Boolean); if (!L.length) return null; const first = Math.min(...L.map(R => R.t)); L = L.filter(R => R.sure || R.sent <= first + SETTLE).sort((a, b) => a.eid < b.eid ? -1 : a.eid > b.eid ? 1 : a.sent - b.sent); if (!L.length) return null;
  // the same end from several people: their signatures are put together. Two different ends with one signature under both: that man has lied
  const by = new Map(), signed = new Map(), liars = new Set(), protests = new Map(); for (const R of L) { const G = by.get(R.eid); if (!G) by.set(R.eid, { ...R, who: R.who.map(p => ({ ...p })), stamps: R.stamps.slice() }); else R.who.forEach((p, i) => { G.stamps[i] = later(G.stamps[i], R.stamps[i]); if (p.signed) G.who[i].signed = true; }); R.who.forEach((p, i) => { if (p.signed) { const old = signed.get(p.k); if (old && old !== R.eid) liars.add(p.k); signed.set(p.k, R.eid); } if (R.stamps[i][2][0] === 'p') protests.set(p.k, p.s); }); }
  const E = [...by.values()]; for (const R of E) { for (const p of R.who) if (liars.has(p.k)) p.signed = false; settle(R); } const sure = E.filter(R => R.sure), no_ = [...liars].sort();
  if (sure.length === 1) { const R = sure[0], P = [...protests].filter(([k]) => !liars.has(k)), all = P.length * 3 >= R.who.length && P.some(q => q[1] === R.won); return strip({ ...R, quarrel: all ? P.map(q => q[0]).sort() : no_, w: all ? 0 : 1, won: all ? -1 : R.won, why: all ? 'alarm' : '' }); }
  const claims = E.filter(R => R.who.some(p => p.signed)), R = claims[0]; if (!R) return strip({ ...E[0], w: 0, why: 'dispute', won: -1, quarrel: no_ }); const mine = sidesOf(R.who.filter(p => p.signed)), against = [...protests].filter(([k, s]) => !mine.has(s) && !liars.has(k)).map(q => q[0]), sc = admitted(claims), best = front(sc);
  // one end and silence on the other side: they went away. Were they still ahead when they were last heard of, it is worth half
  if (claims.length === 1 && !against.length) return strip({ ...R, w: R.won >= 0 && (!sc || lead(sc, R.won) >= .5) ? 1 : .5, quarrel: no_ });
  const clear = sc && lead(sc, best) >= CLEAR, all = [...new Set([...claims.flatMap(q => q.who.filter(p => p.signed).map(p => p.k)), ...against, ...no_])].sort();
  return strip({ ...R, ripe: Math.max(...claims.map(q => q.ripe)), won: clear ? best : -1, w: clear ? .5 : 0, why: clear ? '' : 'dispute', quarrel: all, claims: [...claims.map(q => [q.won, q.who.filter(p => p.signed).map(p => p.k).sort()]), ...(against.length ? [[-1, against.sort()]] : [])] });
}
