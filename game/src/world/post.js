// Lines from one person to another: "tonight at eight again?" to somebody who is not here just now. Each is a letter (kind 4722) that only he can open. The boards keep it for a fortnight; what has come and what was written stays in the browser of each of the two, nowhere else. The boards see who writes to whom and when, not what, and not how long it is.
// WHO: people who have each other among their friends, and people who have been together in a battle for two and a half minutes that both have signed. The page of the writer asks before it writes, the page of the reader asks again before it shows anything, because a changed page writes what it likes. Nobody is told that he was not heard.
// HOW OFTEN: five to one person in 24 hours, twenty to all together, and three in a row: then it is the turn of the other one, until he answers or they have fought together again. With the five alone the loser of one battle could write to somebody who never answers five times a day, for weeks.
//   box(kept, me) -> B        what the page has kept (keep), or nothing: also when it belongs to somebody else        B = { id, met: Map(key -> { at, name }), lines: [{ id, key: the other one, at, mine, read, text }] oldest first }        keep(B) -> plain data
//   meets(R, me) -> those of a result (merge() of result.js) he was together with        meet(B, key, at, name) -> is it new? at = end of the battle
//   may(B, key, now, friend) -> { ok, why: '' | 'stranger' | 'wait' | 'day' | 'all', left: so many more to him just now, sure: they have fought together. If not, he is only heard when the other one has him among his friends as well, and nobody but the other one knows that }
//   fits(B, line) -> is this line of somebody else within what he may write? In any order: the boards bring the newest first        put(B, line) -> is it there now, and was not before?
//   pack(o) -> the text that is sealed: always as long as a multiple of 256 bytes
import { DAY, isKey, isShort, tight, whole, wide } from './base.js';
import { plain } from './names.js';

export const LONG = 200, ONE = 5, ALL = 20, ROW = 3, TOGETHER = 150, MEN = 300, EACH = 80, MOST = 400, SAME = 120;
const list = L => Array.isArray(L) ? L : [], size = s => new TextEncoder().encode(s).length;
export const pack = o => { const s = JSON.stringify(o); return s + ' '.repeat(-size(s) & 255); };
export function box(o, me = '') {
  const B = { id: me && tight(me), met: new Map(), lines: [] }, key = s => { const k = typeof s === 'string' && s.length === 43 ? wide(s, 64) : ''; return isKey(k) && k !== me ? k : ''; }; if (!me || o?.id !== B.id) return B;
  for (const q of list(o.met).slice(-MEN)) { const k = key(q?.[0]); if (k && whole(q[1], 1, 4e9)) B.met.set(k, { at: q[1], name: plain(q[2], 20) }); }
  for (const q of list(o.lines).slice(-MOST)) { const k = key(q?.[1]), text = plain(q?.[4], LONG); if (k && text && isShort(q[0]) && whole(q[2], 1, 4e9)) B.lines.push({ id: q[0], key: k, at: q[2], mine: q[3] === 1, read: q[3] > 0, text }); } return B;
}
export const keep = B => ({ id: B.id, met: [...B.met].map(([k, q]) => [tight(k), q.at, q.name]), lines: B.lines.map(l => [l.id, tight(l.key), l.at, l.mine ? 1 : l.read ? 2 : 0, l.text]) });

// Whoever has signed nothing of a battle does not stand in its result. For how long they were in it together is worked out as for standing (front.js)
export function meets(R, me) { const m = R.who.find(p => p.k === me), t = p => [p.f || 0, (p.f || 0) + p.in * R.secs]; if (!m) return []; const [a, b] = t(m); return R.who.filter(p => { const [x, y] = t(p); return p !== m && Math.min(b, y) - Math.max(a, x) >= TOGETHER; }); }
export function meet(B, key, at, name = '') { const q = B.met.get(key); if (!B.id || q?.at >= at) return false; B.met.set(key, { at, name: plain(name, 20) || q?.name || '' }); if (B.met.size > MEN) { let old = null; for (const [k, v] of B.met) if (k !== key && (!old || v.at < old[1])) old = [k, v.at]; B.met.delete(old[0]); } return true; }

// What one of the two has said since the other one had a say (he has written, or they have fought together), and before he had one again
const turn = (B, key, at, mine) => { let a = 0, b = 1e12; const say = t => { if (t <= at) a = Math.max(a, t); else b = Math.min(b, t); }; for (const l of B.lines) if (l.key === key && l.mine !== mine) say(l.at); if (B.met.has(key)) say(B.met.get(key).at); return B.lines.filter(l => l.key === key && l.mine === mine && l.at > a && l.at <= b).length; };
export function may(B, key, now, friend = false) { const sure = B.met.has(key); if (!sure && !friend) return { ok: false, why: 'stranger', left: 0, sure }; const L = B.lines.filter(l => l.mine && l.at > now - DAY), one = L.filter(l => l.key === key).length, row = turn(B, key, 1e11, true), left = Math.max(0, Math.min(ONE - one, ALL - L.length, ROW - row)); return { ok: left > 0, why: left ? '' : row >= ROW ? 'wait' : one >= ONE ? 'day' : 'all', left, sure }; }
export function fits(B, l) { const L = B.lines.filter(q => q.key === l.key && !q.mine), n = (a, b) => L.filter(q => q.at > a && q.at < b).length; return turn(B, l.key, l.at, false) < ROW && n(l.at - DAY, l.at + 1) < ONE && n(l.at - 1, l.at + DAY) < ONE && !L.some(q => q.text === l.text && Math.abs(q.at - l.at) <= SAME); }
export function put(B, l) { if (B.lines.some(q => q.id === l.id)) return false; const L = B.lines; L.push(l); L.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)); const own = L.filter(q => q.key === l.key); if (own.length > EACH) L.splice(L.indexOf(own[0]), 1); while (L.length > MOST) L.shift(); return L.includes(l); }
