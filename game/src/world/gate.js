// The gate: everything that comes from strangers goes through here before anybody spends work on it. The order is: what costs nothing first, the signature (1.6 ms) last.
//   const G = new Gate({ me, trust: key => 0 | 1 | 2, near: key => boolean, blocked: Set of keys, birth: 20, old: key => boolean })
//     birth = how much work the pass of a stranger must show who says something at this moment (LIVE), the dial of the owner in assets/block.json. What hangs on the boards or is signed by all who were there needs BIRTH for ever, however far the dial goes up later: nobody loses what he has done. old = he stands in the file of the referee, then his first pass is good enough here as well. The time in a pass proves nothing, everybody writes it himself
//     G.judge(event, now, { size, from }) -> { ok: false, why: 'fast', trust: 0, prio: 0 }        size = bytes of the raw message when Lines knows them. ok = worth its signature
//     G.good(event, now, ms)   the signature was right (it took ms): only now the message counts against its writer and is remembered. Whoever sends broken messages under a foreign name can neither use up that man's allowance nor hide his real message
//     G.bad(event, now, from) -> true when this board should be left for a while: three broken signatures in ten minutes, honest boards check them themselves
//     G.fire(now) -> 0 quiet | 1 strangers are left out | 2 only tried people and one's own          G.stats -> { in, ok, bad, why: { seen: 412, fast: 12 } }
//   judge(event, { now, trust, seen, blocked }) -> the same without memory: seen and blocked are anything with has(), trust a function or a Map. Everything but the first argument's shape is optional
//     why: 'shape' 'kind' 'size' 'seen' 'blocked' 'early' 'old' 'over' (run out) 'tag' (not one of ours, or tags missing) 'fast' (this person too often) 'crowd' (all strangers together too often) 'fire' (only known people just now) 'work' (too little proof of work) 'born' (no proof of birth) 'forged' (the number does not fit the contents)
//     prio: 0 stranger, 1 known, 2 tried, 3 friends, own alliance, own lobby, himself
//   workOf('line', trust) -> 18 | 14 | 10 bits, 0 for everything else
// Stronger than the first plan, and why: "seen" comes before the buckets (five of six messages are the same one from another board, they must not cost their writer anything), no bucket is emptied before the signature was right, and only messages with real work in them count as fire.
import { bits, whole } from '../net/keys.js';
import { AHEAD, APP, DAY, KIND, RULE } from './base.js';
import { BIRTH, bornOk } from './profile.js';

// How often: [strangers, known, tried] as [one in so many seconds, how many at once]. day = so many of a kind with the date of the same day, for what is stored and comes in any order
const PACE = { here: [[8, 3], [6, 4], [6, 4]], find: [[5, 3], [4, 4], [4, 4]], line: [[10, 2], [3, 3], [2, 4]], word: [[5, 3], [2.5, 6], [2.5, 8]], frame: [[1e9, 0], [1e9, 0], [1e9, 0]], lobby: [[6, 6], [3, 8], [2, 10]], profile: [[60, 4], [30, 6], [30, 6]], alliance: [[60, 4], [30, 8], [20, 10]], map: [[600, 5], [120, 10], [60, 20]], talk: [[1e9, 0], [1e9, 0], [1e9, 0]], letter: { day: [6, 24, 48] }, motion: { day: [0, 60, 120] }, report: { day: [2, 10, 20] }, result: { day: [16, 24, 24] } };
const NEAR = { here: [2, 10], find: [2, 6], line: [1, 6], word: [.1, 80], frame: [.02, 200], lobby: [1, 20], profile: [5, 10], alliance: [5, 20], map: [20, 20], talk: [2, 20] };
// All strangers of a hall together: so many a second, so many at once
export const CROWD = { here: [6, 60], find: [3, 20], line: [1.5, 10], word: [4, 16], lobby: [4, 60], profile: [4, 60], alliance: [2, 40], map: [2, 200], letter: [1, 30], motion: [1, 10], report: [1, 20], result: [2, 800] };
const LIVE = ['here', 'find', 'line', 'word', 'lobby'], WORK = [18, 14, 10], NAMES = Object.keys(PACE), BY = new Map(NAMES.map((k, i) => [KIND[k], { name: k, i, max: RULE[k].max, back: RULE[k].back, keep: RULE[k].keep, d: RULE[k].d || 0, day: PACE[k].day || null, pace: PACE[k], near: NEAR[k] || null, crowd: CROWD[k] || null, line: k === 'line', free: k === 'frame', all: k === 'result', live: LIVE.includes(k) }]));
const pass = (R, who, born, C) => { const n = C.birth || BIRTH; return n <= BIRTH || !R.live ? bornOk(who, born, Math.min(n, BIRTH)) : bornOk(who, born, n) || !!C.old?.(who) && bornOk(who, born, BIRTH); };
export const workOf = (kind, trust = 0) => kind === 'line' ? WORK[trust] : 0;
// The answers lie ready, a flood does not make rubbish for the memory
const WHY = ['shape', 'kind', 'size', 'seen', 'blocked', 'early', 'old', 'over', 'tag', 'fast', 'crowd', 'fire', 'work', 'born', 'forged'], NO = Object.fromEntries(WHY.map(why => [why, [0, 1, 2, 3].map(p => Object.freeze({ ok: false, why, trust: Math.min(p, 2), prio: p }))])), YES = [0, 1, 2, 3].map(p => [0, 1, 2].map(trust => Object.freeze({ ok: true, why: '', trust, prio: p })));
const num = Number.isInteger;

export function judge(e, C) {
  // 1. what it looks like
  if (e === null || typeof e !== 'object') return NO.shape[0]; const R = BY.get(e.kind); if (!R) return NO.kind[0]; const { id, pubkey: who, content, tags, created_at: at, sig } = e;
  if (typeof content !== 'string' || typeof id !== 'string' || typeof who !== 'string' || typeof sig !== 'string' || id.length !== 64 || who.length !== 64 || sig.length !== 128 || !num(at) || !Array.isArray(tags)) return NO.shape[0]; if (content.length > R.max || C.size > R.max + 40) return NO.size[0];
  // 2. have we had it, do we want it. A result is signed by all who were there: it does not matter who has carried it here, and whom somebody does not want to hear must not change the front he sees
  if (C.seen?.has(id)) return NO.seen[0]; if (!R.all && C.blocked?.has(who)) return NO.blocked[0]; const trust = C.trust ? (typeof C.trust === 'function' ? C.trust(who) : C.trust.get(who)) || 0 : 0, near = !!C.near?.(who), prio = near ? 3 : trust, now = C.now;
  if (at > now + AHEAD) return NO.early[prio]; if (at < now - R.back) return NO.old[prio];
  // 3. the tags, counted with the rest of the size
  if (tags.length > 20) return NO.shape[prio]; let len = content.length + 300, ours = false, born = '', name = '', end = 0; for (let i = 0; i < tags.length; i++) { const t = tags[i]; if (!Array.isArray(t) || t.length < 2 || t.length > 5) return NO.shape[prio]; for (let k = 0; k < t.length; k++) { if (typeof t[k] !== 'string') return NO.shape[prio]; len += t[k].length + 3; } switch (t[0]) { case 't': if (t[1] === APP) ours = true; break; case 'b': born = t[1]; break; case 'd': name = t[1]; break; case 'expiration': end = +t[1] || 0; } }
  if (len > R.max) return NO.size[prio]; if (!ours || R.d && (!name || name.length > 64)) return NO.tag[prio]; if (R.keep) { if (end < now) return end ? NO.over[prio] : NO.tag[prio]; if (end > at + R.keep + DAY) return NO.tag[prio]; }
  // 4. how often this person, then the work: the zeros of the number (they cost nothing to count), the birth (7 microseconds, once for each key), whether the number is the true one (7 microseconds)
  const G = C.gate; if (G && !G.may(R, who, trust, near, at, now)) return NO.fast[prio]; if (R.line && !near && bits(id) < WORK[trust]) return NO.work[prio]; if (!prio && !R.free && C.birth !== 0 && !pass(R, who, born, C)) return NO.born[0]; if (!whole(e)) return NO.forged[prio];
  // 5. all strangers together. Only what has shown its work comes this far: rubbish that costs nothing cannot close a hall for honest newcomers
  if (G) { G.n[0]++; if (prio < 3 && prio < G.hot) return NO.fire[prio]; if (!prio && R.crowd && !G.room(R, now)) return NO.crowd[0]; } return YES[prio][trust];
}

// What was there lately. Two sets that take turns: nothing has to be searched for and thrown out one by one
class Seen { constructor(max = 12000, time = 900) { this.max = max; this.time = time; this.a = new Set(); this.b = new Set(); this.t = 0; } has(id) { return this.a.has(id) || this.b.has(id); } add(id, now) { if (this.a.size >= this.max || now - this.t > this.time) { this.b = this.a; this.a = new Set(); this.t = now; } this.a.add(id); } }
// One bucket for each person and kind: time and contents in one number each. Whoever has not been heard for a long time is forgotten, his buckets are full again by then
class Rates {
  constructor() { this.m = new Map(); this.old = new Map(); this.t = 0; }
  row(who, now) { let r = this.m.get(who); if (r) return r; r = this.old.get(who); if (!r) return null; this.m.set(who, r); return r; }
  has(who, i, every, most, now) { const r = this.row(who, now); if (!r) return most > 0; const t = r[i * 2]; return Math.min(most, t ? r[i * 2 + 1] + (now - t) / every : most) >= 1; }
  take(who, i, every, most, now) { let r = this.row(who, now); if (!r) { if (this.m.size > 6000 || now - this.t > 900) { this.old = this.m; this.m = new Map(); this.t = now; } this.m.set(who, r = new Float64Array(NAMES.length * 2)); } const t = r[i * 2]; r[i * 2 + 1] = Math.min(most, t ? r[i * 2 + 1] + Math.max(0, now - t) / every : most) - 1; r[i * 2] = Math.max(now, t); }
}
export class Gate {
  constructor({ me = '', trust = () => 0, near = () => false, blocked = new Set(), birth = BIRTH, old = null } = {}) { this.me = me; this.trust = trust; this.near = k => k === me || near(k); this.blocked = blocked; this.birth = birth; this.seen = new Seen(); this.rates = new Rates(); this.perDay = new Map(); this.pots = {}; this.boards = new Map(); this.hot = 0; this.sec = 0; this.n = [0, 0]; this.ms = [0, 0]; this.quiet = 0; this.stats = { in: 0, ok: 0, bad: 0, why: {} }; this.C = { gate: this, trust, near: this.near, seen: this.seen, blocked, birth, old, now: 0, size: 0 }; }
  // The clock was wrong and goes back (world.js, tick): nobody has to wait until the wrong time has come
  back(now) { this.rates = new Rates(); this.pots = {}; this.boards.clear(); this.seen.t = now; this.hot = this.sec = 0; this.quiet = now; }
  judge(e, now, { size = 0 } = {}) { const C = this.C; C.now = now; C.size = size; C.blocked = this.blocked; C.birth = this.birth; if (Math.floor(now) !== this.sec) this.fire(now); const v = judge(e, C), s = this.stats; s.in++; if (v.ok) s.ok++; else s.why[v.why] = (s.why[v.why] || 0) + 1; return v; }
  may(R, who, trust, near, at, now) { if (R.day) { if (near) return true; const n = this.perDay.get(who + R.i + Math.floor(at / DAY)) || 0; return n < R.day[trust]; } const [every, most] = near && R.near ? R.near : R.pace[trust]; return this.rates.has(who, R.i, every, most, now); }
  room(R, now) { const p = this.pots[R.name] ||= { n: R.crowd[1], t: now }; p.n = Math.min(R.crowd[1], p.n + Math.max(0, now - p.t) * R.crowd[0]); p.t = now; return p.n >= 1; }
  good(e, now, ms = 1.6) { this.seen.add(e.id, now); this.ms[0] += ms; const R = BY.get(e.kind), trust = this.trust(e.pubkey) || 0, near = this.near(e.pubkey); if (R.day) { const k = e.pubkey + R.i + Math.floor(e.created_at / DAY); if (this.perDay.size > 40000) this.perDay.clear(); this.perDay.set(k, (this.perDay.get(k) || 0) + 1); } else { const [every, most] = near && R.near ? R.near : R.pace[trust]; this.rates.take(e.pubkey, R.i, every, most, now); } if (!near && !trust && R.crowd && this.room(R, now)) this.pots[R.name].n--; }
  bad(e, now, from = '') { this.stats.bad++; this.ms[0] += 1.6; const L = (this.boards.get(from) || []).filter(t => now - t < 600); L.push(now); this.boards.set(from, L); return !!from && L.length > 2; }
  // More than 40 new messages in a second, or more than a third of the time spent on signatures: strangers wait outside. More than that also from known people: they too. Quiet for 20 s: open again
  fire(now) { const s = Math.floor(now); if (s !== this.sec) { const gap = s - this.sec; this.n = [0, gap === 1 ? this.n[0] : 0]; this.ms = [0, gap === 1 ? this.ms[0] : 0]; this.sec = s; const n = this.n[1], ms = this.ms[1], want = ms > 320 && this.hot ? 2 : n > 40 || ms > 320 ? 1 : 0; if (want > this.hot) { this.hot = want; this.quiet = s; } else if (want) this.quiet = s; else if (this.hot && s - this.quiet > 20) { this.hot--; this.quiet = s; } } return this.hot; }
}
