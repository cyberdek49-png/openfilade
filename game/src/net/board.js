// Public notice boards: where pages of the game find each other although no server is ours. Everybody opens the same few boards, pins up what the others should know, and reads what they have pinned up.
// They are Nostr relays: free servers run by many different people, open to everybody. What is written there is signed (keys.js) and can be read by all, except for mail: that is sealed for one person. The numbers of the messages are in kinds.js.
// One browser may have the game open twice: both pages are the same person then. So every page has a word of its own, and a peer is a page: 43 letters of the person's key, and the word of the page.
//   const B = new Board({ keys, page, got, changed, judge, trace })     B.start()   B.stop()       B.me = this page      trace(text) = for the diary: a board answers, or why it was left
//     got(peer, text, { kind, tag, age, old, e })     a message has come: kind = its name in kinds.js, tag('r') = first value of such a tag, age = ms since it was written, old = it hung there already when this page came, e = as it was signed      changed(point)     a board is there, or has gone
//     judge(event) -> { ok, prio }     the rules of src/world: whom nobody listens to, and who comes first when there is too much
//   B.read(name, filters | null)     what this page wants to see (filters of NIP-01). Mail for this page always comes
//   B.pin(kind, tags, text, { hold, echo, e }) -> on how many boards it hangs. hold = ms in which a board that comes later gets it too               B.keep(kind, name, tags, text, seconds)     one that stays: it replaces the older one of that name, and is thrown away after that time
//   B.post(peer, text, { copies, need, kind, key }) -> Promise of how many boards carry it         for one person only. Boards on which he has been heard come first
//     Every board bears only so much. What cannot go at once waits for its turn, and something newer of the same name (key, or the name of a pin) takes its place. need = how much a board must have in hand for it, see NEED: every three seconds of waiting one less is enough
//   B.free(peer, now) -> ms until a board may carry something for him      B.rich(peer, now) -> is there plenty        B.on = how many boards are there         B.points = all of them, with what is known about each
//   B.put(event)  B.ask(filter, f, done) -> off        the door for signed messages of somebody else's making (profiles, results): they go out as they are, and come back checked by size and shape only: f(event, point), done(point) = that was all it had
// The list is in one order for everybody: the first MANY that answer are used, so two people always share some. One that wants a name, money or work, that keeps silent, complains or passes on forged things is left out, and the next one comes.
// As long as nobody else is seen, SCOUTS walk through the rest of the list, a few seconds at each: perhaps the others cannot reach the first ones. A board where somebody is who is on no other one is kept. So nobody ever holds open more than a handful, however many play. B.more = so many in addition, for two who have no line to each other and fight over the boards
// Every board bears less than one message a second from this page (RATE), with a small reserve for the moments in which a lot happens (BURST), but never more than PACK in one second. Whoever complains gets a sixth of that for some minutes.
import { SYS, due, undue } from './wire.js';
import { bits, checked, long, mine, short, whole } from './keys.js';
import { KEPT, KIND, NAME, PACE, SIZE, TAG, WORK } from './kinds.js';
const STATE = new Set(['here', 'find', 'lobby']);
// What two people need to find a line to each other goes before everything else, what everybody shows can wait
export const NEED = { now: -99, call: -3, ask: -2, frame: 1, find: 1, line: 1, lobby: 1.5, show: 2, here: 3, rest: 3 };
export const RELAYS = ['nos.lol', 'relay.primal.net', 'nostr.bitcoiner.social', 'offchain.pub', 'nostrelay.circum.space', 'relay.nostr.net', 'nostr.mom', 'nostr.sathoarder.com', 'nostr.azzamo.net', 'relay.mostro.network', 'relay.damus.io', 'yabu.me'].map(h => 'wss://' + h);
// The list lies on the web page as a file of its own too: so a board that has closed can be replaced without a new version of the game. ["wss://...", ...] or { "relays": [...] }, in the same order for everybody. No file, or none that can be read: the list above
export async function posted() { const B = globalThis.document?.baseURI; if (!/^https?:/.test(B || '')) return RELAYS; try { const stop = new AbortController(), h = setTimeout(() => stop.abort(), 3000), r = await fetch(new URL('assets/relays.json', B), { cache: 'no-cache', signal: stop.signal }), j = r.ok ? await r.json() : null; clearTimeout(h); const L = [...new Set((Array.isArray(j) ? j : j?.relays || []).filter(u => typeof u === 'string' && u.length < 200 && /^wss:\/\/[\w.-]+(:\d+)?(\/[\w./-]*)?$/.test(u)))].slice(0, 40); return L.length ? L : RELAYS; } catch { return RELAYS; } }
export const MANY = 5, SCOUTS = 2, RATE = .8e-3, BURST = 10, PACK = 4, BIG = 80000, CHECKS = 3, SLICE = 16; // so many signatures in so many ms at most (1.6 ms each): a flood must not take the whole computer
const OUT = /auth|restrict|block|pow:|paid|pay |payment|whitelist|not allowed|not accept|unsupported|disallow|forbid/i, FAST = /rate|too (many|fast|much)|slow down|noting/i, TIME = /created_at|expired|too (old|late|early)|in the (future|past)|timestamp/i, MIN = 60e3, PAUSE = [5e3, 10e3, 20e3, 60e3, 300e3];
// Some do not want this computer at all: it has written too much, or it stands in a network they have shut out. That is no fault of anybody here, the next one takes its place
const SHUT = /\bbann?ed\b|\bASN\b|\bIP\b|country/i, LIVE = ['here', 'find', 'line', 'lobby'];
export const peerOf = (key, page) => short(key) + page, keyOf = peer => long(peer.slice(0, 43)), isPeer = p => typeof p === 'string' && /^[\w-]{43}[a-z0-9]{4}$/.test(p);
const shape = e => !!e && typeof e === 'object' && typeof e.id === 'string' && e.id.length === 64 && typeof e.pubkey === 'string' && e.pubkey.length === 64 && typeof e.content === 'string' && Number.isInteger(e.created_at) && Array.isArray(e.tags) && e.tags.length < 24 && e.tags.every(t => Array.isArray(t) && t.length < 8 && t.every(s => typeof s === 'string' && s.length < 200)) && NAME.has(e.kind) && e.content.length <= SIZE[NAME.get(e.kind)];
const tagOf = (e, k) => { for (const t of e.tags) if (t[0] === k) return t[1]; };

const less = (m, now) => m.need - (now - m.at) / 3000;

// One board. state: 'off' | 'calling' | 'on'     why = why it was left out      next = when it may be asked again      lag = ms until a message comes back from there
class Point {
  constructor(B, url) { this.B = B; this.url = url; this.host = url.replace(/^wss?:\/\//, ''); this.last = []; this.state = 'off'; this.why = ''; this.next = 0; this.fails = 0; this.tok = BURST; this.tt = SYS.now(); this.rate = RATE; this.lag = 0; this.mine = new Map(); this.kinds = new Map(); this.not = new Set(); this.scout = this.been = 0; this.queue = new Map(); this.deaf = this.no = this.false = 0; this.heard = 0; this.count = { calls: 0, out: 0, in: 0, bytes: 0, bad: 0 }; }
  get on() { return this.state === 'on'; }
  open() { this.state = 'calling'; this.count.calls++; let s; try { s = new this.B.Socket(this.url, ...this.words()); } catch { this.fail('blocked', 10 * MIN); return; } this.sock = s; s.binaryType = 'arraybuffer'; this.late = due(() => { if (this.sock === s && !this.on) this.fail('silent'); }, 8000); s.onopen = () => { if (this.sock === s) this.greet(); }; s.onmessage = e => { if (this.sock === s) this.hear(e.data); }; s.onclose = () => { if (this.sock === s) this.fail('closed'); }; s.onerror = () => {}; }
  words() { return []; }
  up() { if (this.on) return; undue(this.late); this.B.downT = 0; this.state = 'on'; this.why = ''; this.since = SYS.now(); this.B.trace(`board ${this.host} answers`); this.B.shift(this); }
  // rest = how long it is left alone. Without a number: longer after every time in vain
  fail(why, rest) { this.B.trace(`board ${this.host} ${this.on ? 'left' : 'not reached'}: ${String(why).slice(0, 80)}`); const s = this.sock, was = this.on; this.sock = null; undue(this.late); try { s?.close(); } catch { /* never opened */ } if (was && SYS.now() - this.since > MIN) this.fails = 0; this.state = 'off'; this.why = why; this.scout = 0; this.next = SYS.now() + (rest ?? (was && !this.fails ? 1500 : PAUSE[Math.min(this.fails, PAUSE.length - 1)])); this.B.none(this); this.fails++; this.mine.clear(); this.queue.clear(); this.B.shift(this); }
  // Not needed any more
  rest() { const s = this.sock; this.sock = null; undue(this.late); this.scout = 0; this.queue.clear(); this.mine.clear(); this.state = 'off'; this.next = SYS.now() + 5000; try { s?.close(); } catch { /* closed already */ } this.B.shift(this); }
  put(m) { if (this.sock?.readyState !== 1) return false; try { this.sock.send(m); this.count.bytes += m.length; return true; } catch { return false; } }
  // --- how much it bears ---
  fill(now) { this.tok = Math.min(BURST, this.tok + (now - this.tt) * this.rate); this.tt = now; if (this.rate < RATE && now - this.slowT > 5 * MIN) { this.slowT = now; this.rate = Math.min(RATE, this.rate * 1.5); } }
  // Some count what comes in one second, whatever has been saved up before
  gap(now) { const L = this.last; return L.length < PACK ? 0 : Math.max(0, L[0] + 1000 - now); }
  wait(now) { this.fill(now); return Math.max(this.gap(now), this.tok >= 1 ? 0 : (1 - this.tok) / this.rate); }
  get half() { return this.rate < RATE / 2 || LIVE.some(k => this.not.has(k)); }
  pay(now) { this.fill(now); this.tok--; }
  push(k, m, need) { const o = this.queue.get(k); this.queue.delete(k); this.queue.set(k, { ...m, need, at: o ? o.at : SYS.now() }); }
  // What may go now, goes. -> ms until the next one may
  flow(now) { if (!this.queue.size) return Infinity; this.fill(now); let t = Infinity; for (const [k, m] of [...this.queue].sort((a, b) => a[1].need + a[1].at / 3000 - b[1].need - b[1].at / 3000)) { const d = less(m, now) - this.tok, g = m.need > -50 ? this.gap(now) : 0; if (d > 0 || g) { t = Math.min(t, Math.max(g, d / (this.rate + 1 / 3000))); continue; } this.queue.delete(k); this.tok--; this.send(m.id, m.text, now, m.echo, m.kind); } return t; }
  slow(why) { this.B.trace(`board ${this.host} complains: ${String(why).slice(0, 80)}`); this.tok = Math.min(this.tok, -2); this.rate = Math.max(RATE / 12, Math.min(RATE / 6, this.rate / 2)); this.slowT = SYS.now(); this.why = 'slow'; }
  // echo = our own words must come back from there: only then the others get them too
  send(id, text, now, echo, kind) { if (this.not.has(kind) || !this.carry(text)) return false; this.count.out++; this.last.push(now); if (this.last.length > PACK) this.last.shift(); if (echo) this.mine.set(id, now); this.kinds.set(id, kind); if (this.kinds.size > 60) this.kinds.delete(this.kinds.keys().next().value); return true; }
  echo(id, now) { const t = this.mine.get(id); if (t === undefined) return; this.mine.delete(id); this.deaf = 0; this.lag = this.lag ? this.lag * .7 + (now - t) * .3 : now - t; }
  look(now) { for (const [id, t] of this.mine) if (now - t > 9000) { this.mine.delete(id); if (now - this.heard > 9000) this.deaf++; } if (this.deaf > 1) { this.deaf = 0; this.fail('deaf', 5 * MIN); } }
  // Some take live words but keep no lists, or the other way round: then they are still good for the rest
  // What is kept for long and may be large (results, maps, alliances) is not for everybody: one that does not take it is as good as before
  refused(why, id) { const k = this.kinds.get(id); this.count.bad++; if (SHUT.test(why)) this.fail(why, 10 * MIN); else if (FAST.test(why)) this.slow(why); else if (k && !LIVE.includes(k) && KEPT(k)) this.not.add(k); else if (OUT.test(why)) { if (k && !['here', 'word', 'frame'].includes(k)) { this.not.add(k); this.B.fill(); } else this.fail(why, 10 * MIN); } else if (TIME.test(why)) this.B.late(why); else if (++this.no > 4) { this.no = 0; this.fail(why, 5 * MIN); } }
  // An honest board checks what it passes on
  forged() { this.count.bad++; this.B.stats.forged++; if (++this.false > 2) { this.false = 0; this.fail('forged', 60 * MIN); } }
}
class Relay extends Point {
  greet() { this.first = ''; for (const [n, S] of this.B.subs) { this.first ||= S.id; this.ask(S); void n; } for (const S of this.B.asks.values()) this.ask(S); }
  ask(S) { this.put(JSON.stringify(['REQ', S.id, ...S.filters])); }
  carry(text) { return this.put('["EVENT",' + text + ']'); }
  hear(d) {
    if (typeof d !== 'string' || d.length > BIG) { this.count.bad++; return; } let m; try { m = JSON.parse(d); } catch { this.count.bad++; return; } if (!Array.isArray(m)) return; const S = this.B.byId.get(m[1]);
    if (m[0] === 'EVENT') { this.count.in++; if (!S) return; if (!shape(m[2])) { this.count.bad++; return; } if (S.f) S.f(m[2], this); else this.B.take(m[2], this, !S.all.has(this)); } else if (m[0] === 'EOSE') { S?.all.add(this); if (S?.done) S.done(this); if (m[1] === this.first) this.up(); } else if (m[0] === 'OK') { if (m[2]) this.B.lates = 0; if (m[2] === false && !/^(duplicate|replaced)/.test(m[3])) { this.mine.delete(m[1]); this.refused(String(m[3] || ''), m[1]); } else if (m[2]) this.no = 0; }
    else if (m[0] === 'CLOSED') { if (!S || S.f) return; const w = String(m[2] || 'closed'); this.count.bad++; if (FAST.test(w) && !SHUT.test(w)) this.fail('slow', MIN); else this.fail(w, 10 * MIN); } else if (m[0] === 'NOTICE') { const w = String(m[1]); if (SHUT.test(w)) this.fail(w, 10 * MIN); else if (FAST.test(w)) this.slow(w); }
  }
}

export class Board {
  constructor({ keys, page, got, changed = () => {}, judge = () => ({ ok: true, prio: 2 }), points = RELAYS, socket = globalThis.WebSocket, many = MANY, word, trace = () => {} }) {
    this.keys = keys; this.page = page; this.me = peerOf(keys.me, page); this.got = got; this.changed = changed; this.judge = judge; this.Socket = socket; this.many = many; this.word = word; this.trace = trace; this.points = points.map(u => new Relay(this, u)); this.subs = new Map(); this.asks = new Map(); this.byId = new Map(); this.seen = new Map(); this.where = new Map(); this.hangs = new Map(); this.buckets = new Map(); this.wait = new Map(); this.mail = new Map(); this.wrote = new Map(); this.own = new Set(); this.near = new Set(); this.line = [[], [], [], []]; this.busy = false; this.skew = this.lates = 0; this.sure = false; this.times = new Map(); this.alone = SYS.now(); this.more = this.framed = 0; this.stats = { pins: 0, posts: 0, letters: 0, forged: 0, again: 0, dropped: 0, checked: 0, late: 0, flood: 0 };
    this.read('mail', [{ kinds: [KIND.word, KIND.frame], '#p': [keys.me], limit: 40 }]);
  }
  get on() { let n = 0; for (const p of this.points) if (p.on) n++; return n; }
  start() { this.run = true; this.alone = SYS.now(); globalThis.addEventListener?.('online', this.wake = () => this.again()); this.tick(); }
  stop() { this.run = false; globalThis.removeEventListener?.('online', this.wake); SYS.stop(this.timer); SYS.stop(this.pump); SYS.stop(this.flowH); this.mail.clear(); for (const p of this.points) { const s = p.sock; p.sock = null; SYS.stop(p.late); p.state = 'off'; try { s?.close(); } catch { /* closed already */ } } }
  // A board that comes later gets what hangs on the others
  shift(p) { if (!this.run) return; const now = SYS.now(); if (p.on) for (const [k, e] of this.hangs) { if (now > e.until) this.hangs.delete(k); else p.push(k, e, e.need); } else for (const S of this.byId.values()) S.all.delete(p); this.changed(p); if (p.on) this.flow(); else queueMicrotask(() => this.fill()); }
  // Has this page stood still itself, then the answers of the boards lie here unread: they were not late
  tick() { if (!this.run) return; const now = SYS.now(), late = now - (this.tickT ?? now) - 1000; this.tickT = now; if (late > 400) for (const p of this.points) { p.heard += late; for (const [id, t] of p.mine) p.mine.set(id, t + late); } for (const p of this.points) if (p.on) p.look(now); for (const [k, j] of this.wait) if (this.may(j.b, PACE[j.kind], now)) { this.wait.delete(k); this.take(j.e, j.p, j.old, true); } this.fill(); for (const [id, t] of this.seen) { if (now - t < 10 * MIN && this.seen.size < 6000) break; this.seen.delete(id); } for (const [k, b] of this.buckets) { if (now - b.t < MIN && this.buckets.size < 4000) break; this.buckets.delete(k); } this.timer = SYS.later(() => this.tick(), 1000); this.timer?.unref?.(); }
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
  read(name, filters) { const o = this.subs.get(name); if (!filters?.length) { if (o) { this.subs.delete(name); this.end(o); } return; } const s = JSON.stringify(filters); if (o?.s === s) return; const S = { id: o?.id || this.word(10), s, filters, all: new Set() }; this.subs.set(name, S); this.byId.set(S.id, S); for (const p of this.points) if (p.sock?.readyState === 1 && p.first) p.ask(S); }
  end(S) { this.byId.delete(S.id); for (const p of this.points) if (p.on) p.put(JSON.stringify(['CLOSE', S.id])); }
  ask(filters, f, done) { const S = { id: this.word(10), filters: [].concat(filters), f, done, all: new Set() }; this.asks.set(S.id, S); this.byId.set(S.id, S); for (const p of this.points) if (p.on) p.ask(S); return () => { if (this.asks.delete(S.id)) this.end(S); }; }
  put(e) { this.mark(e.id); return this.hang(e.id, { id: e.id, text: JSON.stringify(e), kind: NAME.get(e.kind) }, NEED.rest); }
  mark(id) { this.own.add(id); if (this.own.size > 400) this.own.delete(this.own.values().next().value); }

  // --- what comes: size and shape have been looked at. Then the cheap questions first: too old, said before, too much, unwanted. Only what is left has its signature checked, and never more than a few in a moment ----
  // Somebody says more than he may: what tells how things stand with him (here, find, lobby) is not lost, the newest of it waits until it is his turn
  take(e, p, old, paid) {
    const now = SYS.now(); if (this.own.has(e.id)) { p.echo(e.id, now); return; } const kind = NAME.get(e.kind), page = tagOf(e, 'i') || '', peer = peerOf(e.pubkey, page), mail = kind === 'word' || kind === 'frame'; p.heard = now; if (!isPeer(peer) || peer === this.me || mail && tagOf(e, 'j') !== this.page) return; if (this.where.has(peer)) this.seenAt(peer, p, now); if (this.seen.has(e.id)) { this.stats.again++; return; } if (bits(e.id) < (WORK[kind] || 0)) { this.stats.dropped++; return; }
    const age = now + this.skew - e.created_at * 1000, live = !KEPT(kind); if (live) { if (!old && !this.sure) { this.times.delete(e.pubkey); this.times.set(e.pubkey, e.created_at * 1000 - now); if (this.times.size > 15) this.times.delete(this.times.keys().next().value); if (Math.abs(age) > 60e3) this.guess(); } if ((age > (old && kind === 'line' ? 3600e3 : 120e3) || age < -600e3) && (old || this.sure)) { this.stats.late++; return; } } else { const x = Number(tagOf(e, 'expiration')); if (x && x * 1000 < now + this.skew - 2000 || age < -600e3) { this.stats.late++; return; } }
    const near = this.near.has(peer); if (!near && !paid && !this.may(e.pubkey + kind, PACE[kind], now)) { this.stats.dropped++; if (STATE.has(kind)) { const k = peer + kind + (tagOf(e, 'd') || ''), o = this.wait.get(k); if (o ? e.created_at >= o.e.created_at : this.wait.size < 500) this.wait.set(k, { e, p, old, kind, b: e.pubkey + kind }); } return; } const J = near ? { ok: true, prio: 0 } : this.judge(e); if (!J.ok) { this.stats.dropped++; return; } this.seen.set(e.id, now); const job = { e, p, kind, peer, mail, old, age: Math.max(0, age) }, q = this.line[near ? 0 : Math.min(3, Math.max(1, J.prio))]; q.push(job);
    // Too much at once: the least important ones go, and of those the oldest
    let n = 0; for (const L of this.line) n += L.length; for (let i = 3; n > 400 && i > 0; i--) while (n > 400 && this.line[i].length) { this.line[i].shift(); this.stats.flood++; this.flooded = now; n--; } this.work();
  }
  work() { if (this.busy) return; for (let i = 0; i < CHECKS; i++) { const j = this.line[0].shift() || this.line[1].shift() || this.line[2].pop() || this.line[3].pop(); if (!j) return; this.check(j); } this.busy = true; this.pump = SYS.later(() => { this.busy = false; if (this.run) this.work(); }, SLICE); this.pump?.unref?.(); }
  check({ e, p, kind, peer, mail, old, age }) {
    this.stats.checked++; const say = text => { this.seenAt(peer, p, SYS.now()); this.got(peer, text, { kind, tag: k => tagOf(e, k), age, old, e }); }, no = () => { this.seen.delete(e.id); p.forged(); };
    if (!mail) { if (checked(e)) say(e.content); else no(); return; } if (!whole(e)) { no(); return; } this.keys.open(e.pubkey, e.content).then(say, () => { this.stats.dropped++; }); // sealed for this person: the seal itself proves who has written it
  }
  may(k, P, now) { if (!P) return true; let b = this.buckets.get(k); if (b) this.buckets.delete(k); else b = { n: P[0], t: now }; b.n = Math.min(P[0], b.n + (now - b.t) / 1000 * P[1]); b.t = now; this.buckets.set(k, b); if (b.n < 1) return false; b.n--; return true; }
  seenAt(peer, p, now) { let W = this.where.get(peer); if (!W) { this.where.set(peer, W = new Map()); if (this.where.size > 3000) this.where.delete(this.where.keys().next().value); } W.set(p, now); }

  // --- out -------------------------------------------------------------------------------------------------------------
  write(kind, tags, content, at = this.time()) { return this.wrap(kind, this.keys.sign({ kind: KIND[kind], created_at: at, tags: [['t', TAG], ['i', this.page], ...tags], content })); }
  wrap(kind, e) { this.mark(e.id); return { id: e.id, text: JSON.stringify(e), t: e.created_at, kind, e }; }
  // The same for what needs work in it
  async worked(kind, tags, content) { return this.wrap(kind, this.keys.sign(await mine({ kind: KIND[kind], created_at: this.time(), tags: [['t', TAG], ['i', this.page], ...tags], content, pubkey: this.keys.me }, WORK[kind]))); }
  hang(k, m, need) { let n = 0; for (const p of this.points) if (p.on && !p.not.has(m.kind)) { p.push(k, m, need); n++; } this.stats.pins++; this.flow(); return n; }
  flow() { const now = SYS.now(); let t = Infinity; for (const p of this.points) if (p.on) t = Math.min(t, p.flow(now)); for (const [k, m] of this.mail) { const need = less(m, now), w = Math.min(...this.for(m.peer, now).map(p => { p.fill(now); return Math.max(need > -50 ? p.gap(now) : 0, need > p.tok ? (need - p.tok) / (p.rate + 1 / 3000) : 0); })); if (w > 0) { t = Math.min(t, w); continue; } this.mail.delete(k); this.post(m.peer, m.text, { ...m, need: less(m, now), key: undefined }); } SYS.stop(this.flowH); if (t === Infinity) return; this.flowH = SYS.later(() => this.flow(), Math.min(1000, Math.max(5, Math.ceil(t)))); this.flowH?.unref?.(); }
  pin(kind, tags, content, { hold = 20e3, echo = false, need = NEED[kind], e = this.write(kind, tags, content) } = {}) { const k = kind === 'line' ? e.id : '.' + kind, m = { ...e, echo, need, until: SYS.now() + hold }; if (hold) this.hangs.set(k, m); return this.hang(k, m, need); }
  keep(kind, name, tags, content, seconds, need = NEED[kind]) { const t = Math.max(this.time(), (this.hangs.get(kind + name)?.t || 0) + 1), o = { ...this.write(kind, [['d', name], ...tags, ['expiration', String(t + Math.max(1, seconds))]], content, t), need, until: SYS.now() + seconds * 1000 }; this.hangs.set(kind + name, o); return this.hang(kind + name, o, need); }
  // He has a line to this page now: what still waits for him here is of no use any more
  spare(peer) { for (const k of [...this.mail.keys()]) if (k.startsWith(peer)) this.mail.delete(k); }
  // The boards for one person: those where he has been heard within the last minute and a half. Nothing known about him: all of them
  for(peer, now = SYS.now()) { const W = this.where.get(peer), all = this.points.filter(p => p.on), L = W ? all.filter(p => now - (W.get(p) || -1e9) < 90e3) : []; return L.length ? L : all; }
  // Frames one after the other at even distances, over one board after the other: five at once and then a second of nothing would make everybody keep a second of the battle in hand
  free(peer, now) { this.flow(); let t = Infinity, r = 0, full = 0; for (const p of this.for(peer, now)) { t = Math.min(t, p.wait(now)); r += p.rate; full = Math.max(full, p.tok); } return t === Infinity ? 400 : Math.max(t, this.framed + (full > 4 ? 40 : .9 / r) - now); }
  rich(peer, now, n = 3) { return this.for(peer, now).some(p => { p.fill(now); return p.tok >= n && !p.gap(now); }); }
  async post(peer, text, { copies = 1, need = NEED.frame, kind = 'word', key } = {}) {
    const to = keyOf(peer), t = SYS.now(); if (!to) return 0; const L = this.for(peer, t), k = key && peer + key, o = k && this.mail.get(k); for (const p of L) p.fill(t); L.sort((a, b) => (b.tok >= 1) - (a.tok >= 1) || b.tok - a.tok || a.lag - b.lag); const C = L.filter(p => p.tok >= need && !p.gap(t)).slice(0, copies); if (k) this.mail.delete(k); if (!C.length) { if (k) { this.mail.set(k, { peer, text, copies, need, kind, at: o ? o.at : t }); this.flow(); } return 0; } this.wrote.delete(peer); this.wrote.set(peer, t); if (this.wrote.size > 500) this.wrote.delete(this.wrote.keys().next().value);
    if (kind === 'frame') this.framed = t; for (const p of C) p.pay(t); let s; try { s = await this.keys.seal(to, text); } catch { return 0; } if (s.length > SIZE[kind]) { this.stats.long = (this.stats.long || 0) + 1; return 0; } const e = this.write(kind, [['p', to], ['j', peer.slice(43)]], s), now = SYS.now(); let n = 0; for (const p of C) if (p.on && p.send(e.id, e.text, now, false, kind)) n++; this.stats.posts++; this.stats.letters += e.text.length * n; return n; }
}
