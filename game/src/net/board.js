// Public notice boards: where pages of the game find each other although no server is ours. Everybody opens the same few boards, pins up what the others should know, and reads what they have pinned up.
// They are Nostr relays: free servers run by many different people, open to everybody. What is written there is signed (keys.js) and can be read by all, except for mail: that is sealed for one person. The numbers of the messages are in kinds.js.
// One browser may have the game open twice: both pages are the same person then. So every page has a word of its own, and a peer is a page: 43 letters of the person's key, and the word of the page.
//   const B = new Board({ keys, page, got, changed, judge, good, born, trace })     B.start()   B.stop()       B.me = this page      trace(text) = for the diary: a board answers, or why it was left
//     got(peer, text, { kind, tag, age, old, e })     a message has come: kind = its name in kinds.js, tag('r') = first value of such a tag, age = ms since it was written, old = it hung there already when this page came, e = as it was signed      changed(point)     a board is there, or has gone
//     judge(event, { from }) -> { ok, why, prio }     the rules of src/world (gate.js): whom nobody listens to, who says too much, and who comes first when there is too much. good(event, { from, mail }) -> false: nothing worth reading      its signature was right      born() = the proof that this person has been born (src/world/profile.js), it goes with everything he writes
//   B.read(name, filters | null, { n, once, raw })     what this page wants to see (filters of NIP-01), from n boards (without n: from all). once = only what hangs there now, what comes later does not matter. raw(event) gets it as it comes, unread and unchecked. Mail for this page always comes
//   B.pages(filter, from, n) -> Promise([[events] | null, ...])     the same question to n boards, beginning with number `from` in the order in which this page likes them, each of them for itself and to its end, unread and unchecked. null = it has not answered, [] = there are not so many boards
//   B.pin(kind, tags, text, { hold, echo, e }) -> on how many boards it hangs. hold = ms in which a board that comes later gets it too               B.keep(kind, name, tags, text, seconds)     one that stays: it replaces the older one of that name, and is thrown away after that time
//   B.post(peer, text, { copies, need, kind, key }) -> Promise of how many boards carry it         for one person only. Boards on which he has been heard come first
//     Every board bears only so much. What cannot go at once waits for its turn, and something newer of the same name (key, or the name of a pin) takes its place. need = how much a board must have in hand for it, see NEED: every three seconds of waiting one less is enough
//   B.free(peer, now) -> ms until a board may carry something for him      B.rich(peer, now) -> is there plenty        B.on = how many boards are there         B.points = all of them, with what is known about each
//   B.publish(event) -> Promise({ ok, why })        something signed that has to stay (a result, a profile, an alliance): on every board, once more after AGAIN ms where nobody has said OK, and for KEPT_FOR ms also on those that come back. ok = two boards have said that they have it (one, if there is only one). why = 'offline' | 'refused' | 'quiet'
//   B.expect(peer)        somebody who calls for the first time and has said who he is: now his frames are listened to, for a minute or two
// The list is in one order for everybody: the first MANY that answer are used, so two people always share some. One that wants a name, money or work, that keeps silent, complains or passes on forged things is left out, and the next one comes.
// As long as nobody else is seen, SCOUTS walk through the rest of the list, a few seconds at each: perhaps the others cannot reach the first ones. A board where somebody is who is on no other one is kept. So nobody ever holds open more than a handful, however many play. B.more = so many in addition, for two who have no line to each other and fight over the boards
// Every board bears less than one message a second from this page (RATE), with a small reserve for the moments in which a lot happens (BURST), but never two within GAP ms: some throw out whoever says six things in one second. Whoever complains gets a sixth of that for some minutes.
import { SYS, due, undue } from './wire.js';
import { checked, long, short, whole } from './keys.js';
import { FRAMES, KEPT, KIND, NAME, RULES, SIZE, TAG } from './kinds.js';
import { fnv } from '../world/base.js';
import { CROWD } from '../world/gate.js';
// How things stand with somebody: the newest of it counts, and is not lost when it comes too early. And what belongs to the lines of this page, everything else belongs to src/world alone
const STATE = new Set(['here', 'find', 'lobby']), OURS = new Set(['here', 'line', 'word', 'frame', 'find', 'lobby']);
// In this order strangers get their turn: who calls this page, who has a game, who is here, what they say, and then what is kept for longer. PER_S of all of them in a second, TURNS at once
const ORDER = ['word', 'find', 'lobby', 'here', 'line', 'talk', 'letter', 'motion', 'profile', 'alliance', 'result', 'report', 'map'], PER_S = 28, TURNS = 10, ROW = 500;
// What two people need to find a line to each other goes before everything else, what everybody shows can wait
export const NEED = { now: -99, call: -3, ask: -2, frame: 1, find: 1, line: 1, lobby: 1.5, show: 2, here: 3, rest: 3 };
export const RELAYS = ['nos.lol', 'relay.primal.net', 'nostr.bitcoiner.social', 'offchain.pub', 'nostrelay.circum.space', 'relay.nostr.net', 'nostr.mom', 'nostr.sathoarder.com', 'nostr.azzamo.net', 'relay.mostro.network', 'relay.damus.io', 'yabu.me'].map(h => 'wss://' + h);
// The list lies on the web page as a file of its own too: so a board that has closed can be replaced without a new version of the game. ["wss://...", ...] or { "relays": [...] }, in the same order for everybody. No file, or none that can be read: the list above
export async function posted() { const B = globalThis.document?.baseURI; if (!/^https?:/.test(B || '')) return RELAYS; try { const stop = new AbortController(), h = setTimeout(() => stop.abort(), 3000), r = await fetch(new URL('assets/relays.json', B), { cache: 'no-cache', signal: stop.signal }), j = r.ok ? await r.json() : null; clearTimeout(h); const L = [...new Set((Array.isArray(j) ? j : j?.relays || []).filter(u => typeof u === 'string' && u.length < 200 && /^wss:\/\/[\w.-]+(:\d+)?(\/[\w./-]*)?$/.test(u)))].slice(0, 40); return L.length ? L : RELAYS; } catch { return RELAYS; } }
export const MANY = 5, SCOUTS = 2, RATE = .8e-3, BURST = 10, GAP = 400, BIG = 80000, CHECKS = 3, SLICE = 16, EACH = 8 /* messages of one stranger that may wait */, AGAIN = 20e3, KEPT_FOR = 600e3, CALLS = 120e3, CALLERS = 24; // so many signatures in so many ms at most (1.6 ms each): a flood must not take the whole computer
const OUT = /auth|restrict|block|pow:|paid|pay |payment|whitelist|not allowed|not accept|unsupported|disallow|forbid/i, FAST = /rate|too (many|fast|much)|slow down|noting/i, TIME = /created_at|expired|too (old|late|early)|in the (future|past)|timestamp/i, MIN = 60e3, PAUSE = [5e3, 10e3, 20e3, 60e3, 300e3];
// Some do not want this computer at all: it has written too much, or it stands in a network they have shut out. That is no fault of anybody here, the next one takes its place
const SHUT = /\bbann?ed\b|\bASN\b|\bIP\b|country/i, LIVE = ['here', 'find', 'line', 'lobby'];
// ALL in the place of the page: whatever pages this person has open, a word reaches each of them
export const ALL = '*', peerOf = (key, page) => short(key) + page, keyOf = peer => long(peer.slice(0, 43)), isPeer = p => typeof p === 'string' && /^[\w-]{43}[a-z0-9]{4}$/.test(p);
const shape = e => !!e && typeof e === 'object' && typeof e.id === 'string' && e.id.length === 64 && typeof e.pubkey === 'string' && e.pubkey.length === 64 && typeof e.content === 'string' && Number.isInteger(e.created_at) && Array.isArray(e.tags) && e.tags.length < 24 && e.tags.every(t => Array.isArray(t) && t.length < 8 && t.every(s => typeof s === 'string' && s.length < 200)) && NAME.has(e.kind) && e.content.length <= SIZE[NAME.get(e.kind)];
const tagOf = (e, k) => { for (const t of e.tags) if (t[0] === k) return t[1]; };

const less = (m, now) => m.need - (now - m.at) / 3000;

// One board. state: 'off' | 'calling' | 'on'     why = why it was left out      next = when it may be asked again      lag = ms until a message comes back from there
class Point {
  constructor(B, url) { this.B = B; this.url = url; this.host = url.replace(/^wss?:\/\//, ''); this.rank = fnv(B.me + url); this.lastT = -1e9; this.state = 'off'; this.why = ''; this.next = 0; this.fails = 0; this.tok = BURST; this.tt = SYS.now(); this.rate = RATE; this.lag = 0; this.mine = new Map(); this.kinds = new Map(); this.not = new Set(); this.scout = this.been = 0; this.queue = new Map(); this.deaf = this.no = this.false = 0; this.heard = 0; this.count = { calls: 0, out: 0, in: 0, bytes: 0, bad: 0 }; }
  get on() { return this.state === 'on'; }
  open() { this.state = 'calling'; this.count.calls++; let s; try { s = new this.B.Socket(this.url, ...this.words()); } catch { this.fail('blocked', 10 * MIN); return; } this.sock = s; s.binaryType = 'arraybuffer'; this.late = due(() => { if (this.sock === s && !this.on) this.fail('silent'); }, 8000); s.onopen = () => { if (this.sock === s) this.greet(); }; s.onmessage = e => { if (this.sock === s) this.hear(e.data); }; s.onclose = () => { if (this.sock === s) this.fail('closed'); }; s.onerror = () => {}; }
  words() { return []; }
  up() { if (this.on) return; undue(this.late); this.B.downT = 0; this.state = 'on'; this.why = ''; this.since = SYS.now(); this.B.trace(`board ${this.host} answers`); this.B.shift(this); this.B.spread(); }
  // rest = how long it is left alone. Without a number: longer after every time in vain
  fail(why, rest) { this.B.trace(`board ${this.host} ${this.on ? 'left' : 'not reached'}: ${String(why).slice(0, 80)}`); const s = this.sock, was = this.on; this.sock = null; undue(this.late); try { s?.close(); } catch { /* never opened */ } if (was && SYS.now() - this.since > MIN) this.fails = 0; this.state = 'off'; this.why = why; this.scout = 0; this.next = SYS.now() + (rest ?? (was && !this.fails ? 1500 : PAUSE[Math.min(this.fails, PAUSE.length - 1)])); this.B.none(this); this.fails++; this.mine.clear(); this.queue.clear(); this.B.shift(this); }
  // Not needed any more
  rest() { const s = this.sock; this.sock = null; undue(this.late); this.scout = 0; this.queue.clear(); this.mine.clear(); this.state = 'off'; this.next = SYS.now() + 5000; try { s?.close(); } catch { /* closed already */ } this.B.shift(this); }
  put(m) { if (this.sock?.readyState !== 1) return false; try { this.sock.send(m); this.count.bytes += m.length; return true; } catch { return false; } }
  // --- how much it bears ---
  fill(now) { this.tok = Math.min(BURST, this.tok + (now - this.tt) * this.rate); this.tt = now; if (this.rate < RATE && now - this.slowT > 5 * MIN) { this.slowT = now; this.rate = Math.min(RATE, this.rate * 1.5); } }
  // Some count what comes in one second, whatever has been saved up before
  gap(now) { return Math.max(0, this.lastT + GAP - now); }
  wait(now) { this.fill(now); return Math.max(this.gap(now), this.tok >= 1 ? 0 : (1 - this.tok) / this.rate); }
  get half() { return this.rate < RATE / 2 || LIVE.some(k => this.not.has(k)); }
  pay(now) { this.fill(now); this.tok--; }
  push(k, m, need, at) { const o = this.queue.get(k); this.queue.delete(k); this.queue.set(k, { ...m, need, at: o ? o.at : at ?? SYS.now() }); }
  // What may go now, goes. -> ms until the next one may
  flow(now) { if (!this.queue.size) return Infinity; this.fill(now); let t = Infinity; for (const [k, m] of [...this.queue].sort((a, b) => a[1].need + a[1].at / 3000 - b[1].need - b[1].at / 3000)) { const d = less(m, now) - this.tok, g = m.need > -50 ? this.gap(now) : 0; if (d > 0 || g) { t = Math.min(t, Math.max(g, d / (this.rate + 1 / 3000))); continue; } this.queue.delete(k); this.tok--; this.send(m.id, m.text, now, m.echo, m.kind); } return t; }
  slow(why) { this.B.trace(`board ${this.host} complains: ${String(why).slice(0, 80)}`); this.tok = Math.min(this.tok, -2); this.rate = Math.max(RATE / 12, Math.min(RATE / 6, this.rate / 2)); this.slowT = SYS.now(); this.why = 'slow'; }
  // echo = our own words must come back from there: only then the others get them too
  send(id, text, now, echo, kind) { if (this.not.has(kind) || !this.carry(text)) return false; this.count.out++; this.lastT = now; if (echo) this.mine.set(id, now); this.kinds.set(id, kind); if (this.kinds.size > 60) this.kinds.delete(this.kinds.keys().next().value); return true; }
  echo(id, now) { const t = this.mine.get(id); if (t === undefined) return; this.mine.delete(id); this.deaf = 0; this.lag = this.lag ? this.lag * .7 + (now - t) * .3 : now - t; }
  look(now) { for (const [id, t] of this.mine) if (now - t > 9000) { this.mine.delete(id); if (now - this.heard > 9000) this.deaf++; } if (this.deaf > 1) { this.deaf = 0; this.fail('deaf', 5 * MIN); } }
  // Some take live words but keep no lists, or the other way round: then they are still good for the rest
  // What is kept for long and may be large (results, maps, alliances) is not for everybody: one that does not take it is as good as before
  refused(why, id) { const k = this.kinds.get(id); this.count.bad++; if (SHUT.test(why)) this.fail(why, 10 * MIN); else if (FAST.test(why)) this.slow(why); else if (k && !LIVE.includes(k) && KEPT(k)) this.not.add(k); else if (OUT.test(why)) { if (k && !['here', 'word', 'frame'].includes(k)) { this.not.add(k); this.B.fill(); } else this.fail(why, 10 * MIN); } else if (TIME.test(why)) this.B.late(why); else if (++this.no > 4) { this.no = 0; this.fail(why, 5 * MIN); } }
  // An honest board checks what it passes on
  forged() { this.count.bad++; this.B.stats.forged++; if (++this.false > 2) { this.false = 0; this.fail('forged', 60 * MIN); } }
}
class Relay extends Point {
  greet() { this.first = ''; for (const S of this.B.subs.values()) if (S.n === Infinity) { this.first ||= S.id; this.ask(S); } }
  ask(S) { S.at.add(this); S.all.delete(this); S.t ||= SYS.now(); this.put(JSON.stringify(['REQ', S.id, ...S.filters])); }
  // Not from this one any more
  drop(S) { if (S.at.delete(this)) this.put(JSON.stringify(['CLOSE', S.id])); }
  carry(text) { return this.put('["EVENT",' + text + ']'); }
  hear(d) {
    if (typeof d !== 'string' || d.length > BIG) { this.count.bad++; return; } let m; try { m = JSON.parse(d); } catch { this.count.bad++; return; } if (!Array.isArray(m)) return; const S = this.B.byId.get(m[1]);
    if (m[0] === 'EVENT') { this.count.in++; if (!S) return; if (!shape(m[2])) { this.count.bad++; return; } if (S.raw) S.raw(m[2]); else this.B.take(m[2], this, !S.all.has(this)); } else if (m[0] === 'EOSE') { S?.all.add(this); if (S?.once) { this.drop(S); this.B.over(S); } if (m[1] === this.first) this.up(); } else if (m[0] === 'OK') { if (m[2]) this.B.lates = 0; this.B.okay(m[1], this, m[2] || /^(duplicate|replaced)/.test(m[3]), String(m[3] || '')); if (m[2] === false && !/^(duplicate|replaced)/.test(m[3])) { this.mine.delete(m[1]); this.refused(String(m[3] || ''), m[1]); } else if (m[2]) { this.no = 0; if (!this.B.hears(this)) this.echo(m[1], SYS.now()); } }
    else if (m[0] === 'CLOSED') { if (!S || S.once) { if (S) { S.at.delete(this); S.all.add(this); S.shut = true; this.B.over(S); } return; } const w = String(m[2] || 'closed'); this.count.bad++; if (FAST.test(w) && !SHUT.test(w)) this.fail('slow', MIN); else this.fail(w, 10 * MIN); } else if (m[0] === 'NOTICE') { const w = String(m[1]); if (SHUT.test(w)) this.fail(w, 10 * MIN); else if (FAST.test(w)) this.slow(w); }
  }
}

export class Board {
  constructor({ keys, page, got, changed = () => {}, judge, good = () => true, again = () => {}, born = () => '', points = RELAYS, socket = globalThis.WebSocket, many = MANY, word, trace = () => {} }) {
    this.keys = keys; this.page = page; this.me = peerOf(keys.me, page); this.got = got; this.changed = changed; this.judge = judge; this.good = good; this.twice = again; this.born = born; this.Socket = socket; this.many = many; this.word = word; this.trace = trace; this.points = points.map(u => new Relay(this, u)); this.subs = new Map(); this.byId = new Map(); this.seen = new Map(); this.kept = new Set(); this.where = new Map(); this.hangs = new Map(); this.told = new Map(); this.rows = new Map(); this.pots = new Map(); this.turns = TURNS; this.turnT = SYS.now(); this.fireT = 0; this.each = new Map(); this.calls = new Map(); this.early = new Map(); this.wrote = new Map(); this.own = new Set(); this.near = new Set(); this.line = [[], [], [], []]; this.busy = false; this.skew = this.lates = 0; this.sure = false; this.times = new Map(); this.alone = SYS.now(); this.more = this.framed = 0; this.stats = { pins: 0, posts: 0, letters: 0, forged: 0, again: 0, dropped: 0, checked: 0, late: 0, flood: 0 };
    this.read('mail', [{ kinds: [KIND.word, KIND.frame], '#p': [keys.me], limit: 40 }]);
  }
  get on() { let n = 0; for (const p of this.points) if (p.on) n++; return n; }
  start() { this.run = true; this.alone = SYS.now(); globalThis.addEventListener?.('online', this.wake = () => this.again()); this.tick(); }
  stop() { this.run = false; globalThis.removeEventListener?.('online', this.wake); SYS.stop(this.timer); SYS.stop(this.pump); SYS.stop(this.flowH); SYS.stop(this.spreadH); SYS.stop(this.serveH); for (const m of this.told.values()) m.done({ ok: false, why: 'offline' }); this.told.clear(); for (const p of this.points) { const s = p.sock; p.sock = null; SYS.stop(p.late); p.state = 'off'; try { s?.close(); } catch { /* closed already */ } } }
  // A board that comes later gets what hangs on the others
  shift(p) { if (!this.run) return; const now = SYS.now(); if (p.on) { for (const [k, e] of this.hangs) if (now > e.until) this.hangs.delete(k); else p.push(k, e, e.need); for (const [k, m] of this.told) if (!m.yes.has(p) && !m.no.has(p)) p.push(k, m, m.need); } else for (const S of this.byId.values()) { S.all.delete(p); if (S.at.delete(p) && S.n < Infinity) this.moveT = 1; } this.changed(p); if (p.on) this.flow(); else queueMicrotask(() => { if (this.moveT) { this.moveT = 0; this.spread(); } this.fill(); }); }
  // Has this page stood still itself, then the answers of the boards lie here unread: they were not late
  tick() { if (!this.run) return; const now = SYS.now(), late = now - (this.tickT ?? now) - 1000; this.tickT = now; if (late > 400) for (const p of this.points) { p.heard += late; for (const [id, t] of p.mine) p.mine.set(id, t + late); } for (const p of this.points) if (p.on) p.look(now); this.tell(now); this.fill(); for (const [id, t] of this.seen) { if (now - t < 10 * MIN && this.seen.size < 6000) break; this.seen.delete(id); this.kept.delete(id); } for (const M of [this.calls, this.early]) for (const [k, o] of M) if (now > o.until) M.delete(k); this.timer = SYS.later(() => this.tick(), 1000); this.timer?.unref?.(); }
  // The first ones of the list that can be had
  fill() {
    if (!this.run) return; const now = SYS.now(), many = this.many + this.more, worth = p => p.half ? .5 : 1; let n = 0, s = 0; for (const p of this.points) if (p.state !== 'off') { if (p.scout) s++; else n += worth(p); }
    for (const p of this.points) { if (n >= many) break; if (p.scout) { p.scout = 0; s--; n += worth(p); } else if (p.state === 'off' && now >= p.next) { p.open(); n++; } }
    if (now - (this.tidyT || 0) > 5000) { this.tidyT = now; const only = this.only(now); for (const p of this.points.slice().reverse()) if (p.on && !only.has(p)) { if (p.scout ? now > p.scout : n - worth(p) >= many) { if (p.scout) s--; else n -= worth(p); p.rest(); } } }
    if (now - this.alone > 15e3) for (const p of this.points.filter(p => p.state === 'off' && now >= p.next).sort((a, b) => a.been - b.been)) { if (s >= SCOUTS) break; p.been = now; p.scout = now + 20e3; p.open(); s++; }
  }
  // Boards where somebody has been heard who is on no other one
  only(now) { const S = new Set(); for (const W of this.where.values()) { let one = null, n = 0; for (const [p, t] of W) if (p.on && now - t < 90e3) { n++; one = p; } if (n === 1 && now - (one.since || 0) > 5000) S.add(one); } return S; }
  met() { this.alone = SYS.now(); }
  // The last board has gone. Then it is hardly the fault of all of them: this computer has lost its network. They are asked again soon, and at once when the browser says that it is back
  none(p) { if (this.on) { this.downT = 0; return; } const now = SYS.now(); this.downT ||= now; p.next = Math.min(p.next, now + Math.min(30e3, Math.max(1500, (now - this.downT) / 5))); }
  again() { if (this.on) return; for (const p of this.points) if (p.state === 'off') p.next = 0; this.fill(); }
  // The clock of this computer may be wrong, then the boards refuse what it writes. The web server knows the time (free.js), or at least three other people agree on another one
  time() { return Math.floor((SYS.now() + this.skew) / 1000); }
  clock(ms) { this.skew = Math.abs(ms) > 5000 ? ms : 0; this.sure = true; }
  // Several boards complain about the time, and none of them takes anything: what we have been told about it was wrong too
  late(why) { this.wrongTime = why; if (++this.lates > 3 && this.skew) { this.skew = this.lates = 0; this.sure = false; } this.guess(); }
  guess() { if (this.sure || this.times.size < 3) return; const s = [...this.times.values()].sort((a, b) => a - b), m = s[s.length >> 1]; if (Math.abs(m) > 20e3) this.skew = m; }

  // --- what this page wants to read ----------------------------------------------------------------------------------
  read(name, filters, { n = Infinity, once = false, raw = null } = {}) { const o = this.subs.get(name); if (!filters?.length) { if (o) this.end(o); return; } const s = JSON.stringify(filters); if (o?.s === s && o.n === n && !once) return o; const S = { name, id: o?.id || this.word(10), s, filters, n, once, raw, at: new Set(o?.at), all: new Set() }; this.subs.set(name, S); this.byId.set(S.id, S); if (o?.s === s) { S.all = o.all; } else for (const p of S.at) p.ask(S); if (once) S.end = SYS.later(() => this.end(S), 15e3); this.spread(S); return S; }
  end(S) { if (this.byId.get(S.id) !== S) return; SYS.stop(S.end); this.byId.delete(S.id); if (this.subs.get(S.name) === S) this.subs.delete(S.name); for (const p of [...S.at]) p.drop(S); S.over?.(); }
  // What one board has is not what the other one has, so each is asked for itself. Whoever wants more than a board gives at once (500 at most) asks again with an earlier `until`
  pages(filter, from = 0, n = 1) { return Promise.all(this.points.filter(p => p.on).sort((a, b) => a.rank - b.rank).slice(from, from + n).map(p => new Promise(ok => { const L = [], S = { name: '', id: this.word(10), s: '', filters: [filter], n: 1, once: true, raw: e => { if (L.length < 1000) L.push(e); }, at: new Set(), all: new Set(), over: () => ok(S.all.has(p) && !S.shut ? L : null) }; this.byId.set(S.id, S); S.end = SYS.later(() => this.end(S), 12e3); p.ask(S); }))); }
  // All boards that were asked have said what they had
  over(S) { if (!S.at.size) this.end(S); }
  // What does not have to be read everywhere: every page has an order of its own in which it likes the boards, so that no board has to hand out everything to all. If one goes the next one takes its place. Right after opening there is a moment of waiting, otherwise everybody would choose the quickest one
  spread(one) { const now = SYS.now(), L = this.points.filter(p => p.on).sort((a, b) => a.rank - b.rank), calm = L.length >= Math.min(3, this.many) || now - (this.upT ||= now) > 700; for (const S of one ? [one] : [...this.subs.values()]) { if (S.n === Infinity) { for (const p of this.points) if (p.sock?.readyState === 1 && p.first && !S.at.has(p)) p.ask(S); continue; } if (!L.length) continue; if (!calm) { this.spreadH ||= SYS.later(() => { this.spreadH = null; if (this.run) this.spread(); }, 750); continue; } const has = L.filter(p => S.at.has(p)), W = [...has, ...L.filter(p => !S.at.has(p))].slice(0, S.n); if (S.once) { if (!S.at.size && !S.all.size) for (const p of W) p.ask(S); continue; } for (const p of W) if (!S.at.has(p)) p.ask(S); for (const p of [...S.at]) if (!W.includes(p)) p.drop(S); } }
  // Lines of the hall from the memory of somebody who has been there longer. They hang nowhere any more, so nobody else has looked at them
  old(L) { for (const e of L) if (shape(e) && e.kind === KIND.line && !this.own.has(e.id) && !this.seen.has(e.id) && Math.abs(this.time() - e.created_at) < 10800) { this.seen.set(e.id, SYS.now()); this.line[2].push({ e, p: null, kind: 'line', peer: peerOf(e.pubkey, tagOf(e, 'i') || ''), mail: false, old: true, age: Math.max(0, this.time() - e.created_at) * 1000 }); } this.work(); }
  // Do we read there what everybody says? Only then our own words can come back from it, everywhere else its yes has to do
  hears(p) { const S = this.subs.get('hall'); return !!S && S.at.has(p) && !S.filters.some(f => f.authors); /* during a battle only those are read who fight along */ }
  mark(id) { this.own.add(id); if (this.own.size > 400) this.own.delete(this.own.values().next().value); }

  // --- what comes: size and shape have been looked at. Then the cheap questions first: too old, said before, too much, unwanted. Only what is left has its signature checked, and never more than a few in a moment ----
  // Who plays with this page never waits. Frames come only from those people, or from somebody who has just called (expect). Everybody else stands in line
  take(e, p, old) {
    const now = SYS.now(); if (this.own.has(e.id)) { p.echo(e.id, now); this.okay(e.id, p, true); return; } const kind = NAME.get(e.kind), page = tagOf(e, 'i') || '', peer = peerOf(e.pubkey, page), mail = kind === 'word' || kind === 'frame', ours = OURS.has(kind); p.heard = now; if (ours && (!isPeer(peer) || peer === this.me || mail && tagOf(e, 'j') !== this.page && !(kind === 'word' && tagOf(e, 'j') === ALL))) return; if (this.where.has(peer)) this.seenAt(peer, p, now); if (this.seen.has(e.id)) { this.again(kind, peer, e); return; }
    const age = now + this.skew - e.created_at * 1000, near = ours && this.near.has(peer); if (!KEPT(kind) && !old && !this.sure) { this.times.delete(e.pubkey); this.times.set(e.pubkey, e.created_at * 1000 - now); if (this.times.size > 15) this.times.delete(this.times.keys().next().value); if (Math.abs(age) > 60e3) this.guess(); }
    const j = { e, p, kind, peer, mail, old, t: 0 }; if (near && mail) { this.mind(j); this.enter(j, 4); return; }
    if (kind === 'frame') { const c = this.calls.get(peer); if (!c) { const w = this.early.get(peer) || { L: [], until: now + 5000 }; if (w.L.length < 4 && (w.L.length || this.early.size < CALLERS)) { w.L.push([e, p, old]); this.early.set(peer, w); } return; } c.n = Math.min(FRAMES[0], c.n + (now - c.t) / 1000 * FRAMES[1]); c.t = now; if (c.n < 1) { this.stats.dropped++; return; } c.n--; this.mind(j); this.enter(j, 3); return; }
    if (near) { const J = this.judge(e, { from: p.host }); if (J.ok) { this.mind(j); this.enter(j, 4); return; } if (J.why !== 'fast' || !STATE.has(kind)) { if (J.why === 'seen') this.reread(kind, peer, e); this.stats.dropped++; return; } }
    if (ours && (this.each.get(e.pubkey) || 0) >= EACH) { this.stats.dropped++; return; } this.queue(j);
  }
  // Read before, here or by an earlier room of this page. What tells how things stand with somebody may have been forgotten since: whoever has it from then takes his own copy of it (free.js, again), so this one needs no look at its signature
  reread(kind, peer, e) { this.stats.again++; if (kind === 'lobby' || kind === 'here') this.twice(kind, peer, e); }
  // Known from now on: the same message from another board costs nothing any more
  mind({ e, kind }) { this.each.set(e.pubkey, (this.each.get(e.pubkey) || 0) + 1); this.seen.set(e.id, SYS.now()); if (!OURS.has(kind)) this.kept.add(e.id); }
  // To the signatures. Too much at once: the least important ones go, and of those the oldest
  enter(j, prio) { this.line[prio > 3 ? 0 : 3 - prio].push(j); let n = 0; for (const L of this.line) n += L.length; for (let i = 3; n > 400 && i > 0; i--) while (n > 400 && this.line[i].length) { this.left(this.line[i].shift().e); this.stats.flood++; this.flooded = SYS.now(); n--; } this.work(); }
  // --- strangers stand in line. A full hall says a few hundred things at once to a page that has just come in, and that is no attack: they get their turn one after the other, the newest first, as quickly as the gate (src/world/gate.js) takes them. Of what tells how things stand with somebody only the newest waits. Rubbish is thrown out at once and costs nobody his turn ---
  queue(j) { const { e, kind } = j, R = this.rows.get(kind) || new Map(), k = STATE.has(kind) ? j.peer + (tagOf(e, 'd') || '') : e.id, o = R.get(k); this.rows.set(kind, R); if (o && o.e.created_at > e.created_at) { this.seen.set(e.id, SYS.now()); return; } if (o) this.left(o.e); this.mind(j); R.delete(k); R.set(k, j); if (R.size > ROW) { const [a, b] = R.entries().next().value; R.delete(a); this.left(b.e); this.stats.flood++; } this.serve(); }
  pot(kind, now) { const [each, most] = CROWD[kind] || [4, 30]; let o = this.pots.get(kind); if (!o) this.pots.set(kind, o = { n: most * .9, t: now }); o.n = Math.min(most * .9, o.n + (now - o.t) / 1000 * each * .95); o.t = now; return o; }
  serve() {
    if (this.serving || !this.run) return; this.serving = true; const now = SYS.now(); this.turns = Math.min(TURNS, this.turns + (now - this.turnT) * PER_S / 1000); this.turnT = now; let n = 0, more = false;
    for (const kind of ORDER) { const R = this.rows.get(kind); if (!R?.size) continue; const P = this.pot(kind, now); if (now >= this.fireT && this.turns >= 1 && P.n >= 1) for (const [k, j] of [...R].sort((a, b) => b[1].e.created_at - a[1].e.created_at)) {
      if (this.turns < 1 || P.n < 1 || ++n > 80) break; if (j.t > now) continue; const J = this.judge(j.e, { from: j.p.host }), wait = J.why === 'crowd' || J.why === 'fire'; if (J.ok || wait) this.turns--; if (wait) { if (J.why === 'fire') this.fireT = now + 3000; else P.n = 0; break; } if (J.why === 'fast' && STATE.has(kind)) { j.t = now + 3000; continue; }
      R.delete(k); if (!J.ok) { this.left(j.e); this.stats.dropped++; if (J.why === 'seen') this.reread(kind, j.peer, j.e); continue; } if (!J.prio) P.n--; this.enter(j, J.prio);
    } if (R.size) more = true; }
    this.serving = false; if (more) { this.serveH ||= SYS.later(() => { this.serveH = null; this.serve(); }, 100); this.serveH?.unref?.(); }
  }
  // What is kept on the boards is wanted once more: somebody new is going to look at it
  forget() { for (const id of this.kept) this.seen.delete(id); this.kept.clear(); }
  left(e) { const n = this.each.get(e.pubkey) - 1; if (n > 0) this.each.set(e.pubkey, n); else this.each.delete(e.pubkey); }
  work() { if (this.busy) return; for (let i = 0; i < CHECKS; i++) { const j = this.line[0].shift() || this.line[1].shift() || this.line[2].pop() || this.line[3].pop(); if (!j) return; this.check(j); } this.busy = true; this.pump = SYS.later(() => { this.busy = false; if (this.run) this.work(); }, SLICE); this.pump?.unref?.(); }
  check({ e, p, kind, peer, mail, old }) {
    const age = Math.max(0, SYS.now() + this.skew - e.created_at * 1000); this.stats.checked++; this.left(e); const say = text => { if (OURS.has(kind) && p) this.seenAt(peer, p, SYS.now()); if (this.good(e, { from: p?.host || '', mail }) === false) return; if (kind === 'word' && !this.near.has(peer)) this.expect(peer); this.got(peer, text, { kind, tag: k => tagOf(e, k), age, old, e }); }, no = () => { this.seen.delete(e.id); p?.forged(); this.good(e, { from: p?.host || '', bad: true }); };
    if (!mail) { if (checked(e)) say(e.content); else no(); return; } if (!whole(e)) { no(); return; } this.keys.open(e.pubkey, e.content).then(say, () => { this.stats.dropped++; }); // sealed for this person: the seal itself proves who has written it
  }
  // Somebody has sent a word to this page, with all that a word needs: now he may also send frames, those included that have overtaken his word
  expect(peer) { const now = SYS.now(), o = this.calls.get(peer), w = this.early.get(peer); this.calls.delete(peer); this.calls.set(peer, { n: FRAMES[0], t: now, ...o, until: now + CALLS }); if (this.calls.size > CALLERS) this.calls.delete(this.calls.keys().next().value); this.called?.(); if (w) { this.early.delete(peer); for (const a of w.L) this.take(...a); } }
  seenAt(peer, p, now) { let W = this.where.get(peer); if (!W) { this.where.set(peer, W = new Map()); if (this.where.size > 3000) this.where.delete(this.where.keys().next().value); } W.set(p, now); }

  // --- out -------------------------------------------------------------------------------------------------------------
  write(kind, tags, content, at = this.time()) { const b = kind === 'frame' ? '' : this.born(); return this.wrap(kind, this.keys.sign({ kind: KIND[kind], created_at: at, tags: [['t', TAG], ['i', this.page], ...(b ? [['v', String(RULES)], ['b', b]] : []), ...tags], content })); }
  wrap(kind, e) { this.mark(e.id); return { id: e.id, text: JSON.stringify(e), t: e.created_at, kind, e }; }
  hang(k, m, need) { let n = 0; for (const p of this.points) if (p.on && !p.not.has(m.kind)) { p.push(k, m, need); n++; } this.stats.pins++; this.flow(); return n; }
  flow() { const now = SYS.now(); let t = Infinity; for (const p of this.points) if (p.on) t = Math.min(t, p.flow(now)); SYS.stop(this.flowH); if (t === Infinity) return; this.flowH = SYS.later(() => this.flow(), Math.min(1000, Math.max(5, Math.ceil(t)))); this.flowH?.unref?.(); }
  pin(kind, tags, content, { hold = 20e3, echo = false, need = NEED[kind], e = this.write(kind, tags, content) } = {}) { const k = kind === 'line' ? e.id : '.' + kind, m = { ...e, echo, need, until: SYS.now() + hold }; if (hold) this.hangs.set(k, m); return this.hang(k, m, need); }
  keep(kind, name, tags, content, seconds, need = NEED[kind]) { const t = Math.max(this.time(), (this.hangs.get(kind + name)?.t || 0) + 1), o = { ...this.write(kind, [['d', name], ...tags, ['expiration', String(t + Math.max(1, seconds))]], content, t), need, until: SYS.now() + seconds * 1000 }; this.hangs.set(kind + name, o); this.hang(kind + name, o, need); return o; }
  // Something that has to stay
  publish(e) { const kind = NAME.get(e.kind), now = SYS.now(); this.mark(e.id); return new Promise(done => { const m = { id: e.id, text: JSON.stringify(e), kind, need: NEED.rest, at: now, until: now + KEPT_FOR, yes: new Set(), no: new Map(), done: r => { m.done = () => {}; done(r); } }; this.told.set(e.id, m); if (this.told.size > 60) this.told.delete(this.told.keys().next().value); this.hang(e.id, m, m.need); this.tell(now); }); }
  // Something that hangs already, a line of the hall: does any board have it? One is enough, whoever reads there has it. -> Promise({ ok, why, n }) as above, after a few seconds at most
  heed(o) { const now = SYS.now(); return new Promise(done => { const m = { id: o.id, text: o.text, kind: o.kind, need: NEED[o.kind], at: now, again: true /* what hangs comes back by itself */, one: true, until: now + AGAIN, yes: new Set(), no: new Map(), done: r => { m.done = () => {}; done(r); } }; this.told.set(o.id, m); if (this.told.size > 60) this.told.delete(this.told.keys().next().value); }); }
  // A board has answered: it has it, or it does not want it
  okay(id, p, yes, why = '') { const m = this.told.get(id); if (!m) return; if (yes) m.yes.add(p); else if (!FAST.test(why)) m.no.set(p, why); this.count(m); }
  count(m) { const n = m.yes.size, on = this.points.filter(p => p.on && !p.not.has(m.kind)), wait = on.filter(p => !m.yes.has(p) && !m.no.has(p)).length; if (n >= 2 || n && (m.one || !wait)) m.done({ ok: true, why: '', n }); else if (on.length && !wait || this.on && !on.length) m.done({ ok: false, why: 'refused', n }); }
  tell(now) { for (const [id, m] of this.told) { if (now - m.at > AGAIN && !m.again) { m.again = true; for (const p of this.points) if (p.on && !m.yes.has(p) && !m.no.has(p) && !p.not.has(m.kind)) p.push(id, m, m.need); this.flow(); } if (now - m.at > (m.one ? 9e3 : AGAIN * 1.75)) m.done({ ok: m.yes.size > 0 && (m.one || this.on < 2), why: this.on ? 'quiet' : 'offline', n: m.yes.size }); if (now > m.until) this.told.delete(id); } }
  // He has a line to this page now: what still waits for him here is of no use any more
  spare(peer) { for (const p of this.points) for (const k of [...p.queue.keys()]) if (k.startsWith(peer)) p.queue.delete(k); }
  // The boards for one person: those where he has been heard within the last minute and a half. Nothing known about him: all of them
  for(peer, now = SYS.now()) { const all = this.points.filter(p => p.on), M = !peer.endsWith(ALL) ? [this.where.get(peer)] : [...this.where].filter(([q]) => q.startsWith(peer.slice(0, 43))).map(q => q[1]), L = all.filter(p => M.some(W => W && now - (W.get(p) || -1e9) < 90e3)); return L.length ? L : all; }
  // Frames one after the other at even distances, over one board after the other: five at once and then a second of nothing would make everybody keep a second of the battle in hand
  free(peer, now) { this.flow(); let t = Infinity, r = 0, full = 0; for (const p of this.for(peer, now)) { t = Math.min(t, p.wait(now)); r += p.rate; full = Math.max(full, p.tok); } return t === Infinity ? 400 : Math.max(t, this.framed + (full > 4 ? 40 : .9 / r) - now); }
  rich(peer, now, n = 3) { return this.for(peer, now).some(p => { p.fill(now); return p.tok >= n && !p.gap(now); }); }
  async post(peer, text, { copies = 1, need = NEED.frame, kind = 'word', key } = {}) {
    const to = keyOf(peer), t = SYS.now(); if (!to) return 0; const L = this.for(peer, t), k = key && peer + key; for (const p of L) p.fill(t); L.sort((a, b) => (b.tok >= 1) - (a.tok >= 1) || a.gap(t) - b.gap(t) || b.tok - a.tok || a.lag - b.lag); const C = (k ? L : L.filter(p => p.tok >= need && !p.gap(t))).slice(0, copies); if (!C.length) return 0; this.wrote.delete(peer); this.wrote.set(peer, t); if (this.wrote.size > 500) this.wrote.delete(this.wrote.keys().next().value);
    // What has a name waits at its boards until they may carry it, and takes the place of the older one of that name
    let at = t; if (k) for (const p of this.points) { const o = p.queue.get(k); if (o) { at = Math.min(at, o.at); p.queue.delete(k); } } else { if (kind === 'frame') this.framed = t; for (const p of C) { p.pay(t); p.lastT = t; } }
    let s; try { s = await this.keys.seal(to, text); } catch { return 0; } if (s.length > SIZE[kind]) { this.stats.long = (this.stats.long || 0) + 1; return 0; } const e = this.write(kind, [['p', to], ['j', peer.slice(43)]], s), now = SYS.now(); let n = 0; for (const p of C) if (k) { if (p.on) { p.push(k, { id: e.id, text: e.text, kind }, need, at); n++; } } else if (p.on && p.send(e.id, e.text, now, false, kind)) n++; this.stats.posts++; this.stats.letters += e.text.length * n; if (k) this.flow(); return n; }
}
