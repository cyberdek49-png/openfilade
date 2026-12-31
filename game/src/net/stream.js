// Lines between pages that lose nothing and keep the order, made of short messages that may get lost, come twice, late or in another order. The room of a published page (room.js) offers no more than that: 4096 bytes a message, some forty of them a second for one page, and everybody who is there hears all of them.
//
// One page is the post (the hub runs there), the others call it. Every call is a LANE: packets with running numbers in both directions, kept until the other side has confirmed them. What goes out at once is a FRAME, a text of at most FRAME bytes:
//   [call sign of the post, number of the frame, time, { lane: [confirmed up to, bits of those that are further, time of your last frame, held for ms, please answer (1) and how many of your frames get lost (2 for each 4 %),  first packet, its place in here, how many,  ...], ... }, packet, packet, ...]
// A packet is a small message as it is, or a piece of a large one (packed, 13 bits in two letters). The same words for several guests stand in a frame only once: what a turn costs hardly depends on how many are playing.
// A small packet is said again in each of the next frames until it is confirmed: when one of them is lost, the next one has it, and nobody waits for a question and an answer. Pieces are said again only when they are really missing.
// With many guests that would double what the host has to send. There a small packet is said once, and again only when something behind it has arrived without it or its confirmation is overdue; whoever loses more than six in a hundred gets everything twice as before.
// What a battle says goes in the short form of brief.js, as a packet "E...". Not the first words of two pages: they have to understand each other in any version.
//   const air = new Air({ sign, way, post })     air.hear(from, by, text)     air.lane(name, peer) -> Lane     air.flush() say now what has arrived, this page will be busy for a while     air.onlane = lane => ...  (only the post: somebody new calls)     air.stop()
//     way    { up, cap, free(now) -> ms until it may speak again, rich(now) -> is there room for large things, send(text, now) -> did it go out }
//   lane     { send(text of a JSON object | bytes, done) done() = all of it has arrived there, close(), kill(), onmessage(object | bytes), onclose(code), rtt, seen, waiting, max }
import { SYS, pack, unpack } from './wire.js';
import { brief, long } from './brief.js';
export const FRAME = 4080, PIECE = 936, SMALL = 900, WINDOW = 96;
const GREET = /^{"t":"(hello|hi|old|busy|re)"/, PLAIN = /^[ -~]*$/, utf8 = new TextEncoder(), words = new TextDecoder(), ABC = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).filter(c => !' "\\`'.includes(c)).join(''), BACK = new Uint8Array(128).fill(255), clamp = (v, a, b) => v < a ? a : v > b ? b : v; [...ABC].forEach((c, i) => { BACK[c.charCodeAt(0)] = i; });
// Bytes as letters that need no escaping: two of 91 letters hold 13 bits, a rest of up to 6 bits takes one
export function letters(u) { let s = '', v = 0, n = 0; for (let i = 0; i < u.length; i++) { v |= u[i] << n; n += 8; if (n >= 13) { const k = v & 8191; s += ABC[k % 91] + ABC[k / 91 | 0]; v >>= 13; n -= 13; } } if (n > 6) s += ABC[v % 91] + ABC[v / 91 | 0]; else if (n) s += ABC[v]; return s; }
export function bytesOf(s) { const u = new Uint8Array(s.length * 13 >> 4), L = s.length & ~1; let v = 0, n = 0, o = 0; for (let i = 0; i < s.length; i += 2) { const a = BACK[s.charCodeAt(i) & 127]; if (i < L) { v |= a + BACK[s.charCodeAt(i + 1) & 127] * 91 << n; n += 13; } else { v |= a << n; n += 6; } while (n >= 8) { u[o++] = v; v >>= 8; n -= 8; } } return o === u.length ? u : u.subarray(0, o); }
// What a text costs inside the frame. Quotes change places with ` there, because each of them would be written with one more letter
export const swap = s => s.replace(/["`]/g, c => c === '"' ? '`' : '"');
export function weigh(s) { let n = s.length + (s.match(/[\\`]/g)?.length || 0); if (!PLAIN.test(s)) for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c > 127) n += c > 2047 && (c < 0xd800 || c > 0xdfff) ? 2 : 1; } return n; }
// A large message in pieces: letter A or B = text, the last or not, C or D = bytes
const pieces = (u, k) => { const L = []; let at = 0; do { const e = Math.min(u.length, at + PIECE), v = '"' + 'ABCD'[k + (e < u.length ? 1 : 0)] + letters(u.subarray(at, e)) + '"'; L.push({ v, b: v.length, big: true }); at = e; } while (at < u.length); return L; };

export class Lane {
  constructor(air, name, peer, by) { this.air = air; this.name = name; this.peer = peer; this.by = by || null; this.open = true; this.max = 1 << 16; this.born = this.seen = SYS.now(); this.wait = []; this.Q = []; this.una = 0; this.waiting = 0; this.next = 0; this.ahead = new Map(); this.part = null; this.inbox = []; this.owe = 0; this.ask = 0; this.hisT = -1; this.hisAt = 0; this.echo = -1; this.srtt = 0; this.dev = 60; this.hisN = 0; this.miss = 0; this.loss = 0; this.onmessage = this.onclose = null; }
  get rtt() { return Math.round(this.srtt); }
  get rto() { return clamp((this.srtt || 200) + 4 * this.dev + 130, 240, 2500); }
  // --- out ---------------------------------------------------------------------------------------------------------
  send(m, done) { if (!this.open || this.bye) return; const e = { L: null, done }; this.wait.push(e); if (typeof m !== 'string') e.L = pieces(m, 2); else { const v = this.air.short(m), b = weigh(v); if (b <= SMALL) e.L = [{ v, b, big: false }]; else this.air.packed(m).then(L => { e.L = L; this.settle(); }, () => this.fail(1007)); } this.settle(); }
  write(m) { this.send(m); }
  settle() { while (this.wait[0]?.L) { const e = this.wait.shift(); for (const p of e.L) { this.Q.push({ v: p.v, b: p.b, big: p.big, n: 0, at: 0, ok: false, skip: 0, done: p === e.L.at(-1) ? e.done : null }); this.waiting += p.b; } } this.air.soon(); }
  // How long to wait for a confirmation: longer after every time in vain, pieces of a state more so than an order. Among many it is only for the case that nothing at all arrives any more
  again(p) { return (this.rto + (p.big || !this.thrifty ? 0 : 180)) * Math.min(p.big ? 3 : 1.6, 1 + .15 * (p.n - 1)); }
  // May this packet go out (again)? now = in this frame, which goes out anyway
  due(p, now) { if (p.ok) return false; if (!p.n) return true; const w = now - p.at; if (w > this.again(p)) return true; if (!p.big && this.thrifty) return p.skip > 0 && w > 38; return p.big ? p.skip > 2 && w > Math.max(120, this.srtt) : p.n < 6 && w > (this.loss ? 38 : 70); }
  get thrifty() { return this.loss < 2 && (this.air.fan?.airs.size || 0) > 8; } // loss 1 = one lost frame in the last seconds is enough for that
  // When has the next frame to go out for this lane? 0 = at once
  when(now) { let t = this.owe || Infinity; const N = Math.min(this.Q.length, WINDOW); for (let i = 0; i < N; i++) { const p = this.Q[i]; if (p.ok) continue; if (!p.n) return 0; t = Math.min(t, p.big ? p.skip > 2 ? p.at + Math.max(120, this.srtt) : Infinity : (this.thrifty ? p.skip > 0 : this.loss && p.n < 3) ? p.at + 48 : Infinity, p.at + this.again(p)); } return t; }
  ping() { if (this.open) { this.ask = 1; this.owe ||= SYS.now(); this.air.soon(); } }
  // --- in ----------------------------------------------------------------------------------------------------------
  hear(F, H, now) {
    const [ack, bits, et, held, ask] = H; if (!Number.isInteger(ack) || typeof bits !== 'string') return; this.seen = now; this.loss = ask >> 1; this.count(F[1]); if (F[2] > this.hisT) { this.hisT = F[2]; this.hisAt = now; } if (et > this.echo && held >= 0) { this.echo = et; const r = this.air.age(now) - et - held; if (r >= 0 && r < 60e3) { this.dev = this.srtt ? this.dev * .8 + Math.abs(r - this.srtt) * .2 : r / 2; this.srtt = this.srtt ? this.srtt * .85 + r * .15 : r || 1; } }
    let moved = false; while (this.una < ack && this.Q.length) { const p = this.Q.shift(); this.una++; this.waiting -= p.b; moved = true; p.done?.(); } if (bits && ack <= this.una) { /* the bits count from the number in the same frame; one that comes late has an older number than this end already knows */ const at = ack - this.una + 1; let top = 0; for (let i = 0; i < bits.length; i++) { const v = BACK[bits.charCodeAt(i) & 127]; for (let k = 0; k < 6; k++) if (v >> k & 1) { const j = at + i * 6 + k, p = j < 0 ? null : this.Q[j]; if (p && !p.ok) { p.ok = moved = true; top = j; } } } for (let i = 0; i < top; i++) if (!this.Q[i].ok) this.Q[i].skip++; }
    if (this.Q[0]?.ok) for (const p of this.Q) p.ok = false; /* who has the first one would have confirmed it: something was wrong with those bits, so everything is said once more instead of never */
    for (let j = 5; j + 2 < H.length; j += 3) { const s = H[j], i = H[j + 1], n = H[j + 2]; if (!(s >= 0 && i >= 0 && n > 0 && n < 400)) break; for (let k = 0; k < n; k++) this.packet(s + k, F[4 + i + k], now); } if (ask & 1) this.owes(now, 0); if (moved) this.air.soon(); if (this.bye && !this.Q.length && !this.wait.length) this.fail(this.bye);
  }
  // How many of his frames get lost on the way: he numbers them
  count(n) { if (n > this.hisN) { const k = this.hisN ? Math.min(20, n - this.hisN - 1) : 0; for (let i = 0; i < k; i++) this.miss += (1 - this.miss) * .02; this.miss *= .98; this.hisN = n; } else if (n !== this.hisN) this.miss = Math.max(0, this.miss - .02); }
  owes(now, ms) { const t = now + ms; if (!this.owe || t < this.owe) { this.owe = t; this.air.soon(ms); } }
  packet(s, v, now) { if (v === undefined || !Number.isInteger(s)) return; if (s < this.next || this.ahead.has(s)) { this.owes(now, 160); return; } if (s > this.next + WINDOW * 2) return; this.ahead.set(s, v); this.owes(now, s > this.next ? 12 : typeof v === 'string' && v[0] !== 'E' ? 60 : 110); /* one is missing: he has to know it soon */ while (this.open && this.ahead.has(this.next)) { const x = this.ahead.get(this.next); this.ahead.delete(this.next++); this.take(x); } }
  take(v) {
    if (typeof v !== 'string') { if (v && typeof v === 'object') this.put(v); return; } if (v[0] === 'E') { let m; try { m = long(v.slice(1)); } catch { this.fail(1007); return; } this.put(m); return; } const k = 'ABCD'.indexOf(v[0]), P = this.part ||= { L: [], n: 0 }; if (k < 0) return; const u = bytesOf(v.slice(1)); P.L.push(u); P.n += u.length; if (P.n > Math.max(this.max, 65536)) { this.fail(1009); return; } if (k & 1) return; this.part = null; const all = new Uint8Array(P.n); let at = 0; for (const p of P.L) { all.set(p, at); at += p.length; } this.put(k > 1 ? all : unpack(all, Math.max(this.max, 65536) * 4).then(b => { const s = words.decode(b); return s.includes('"__proto__"') ? null : JSON.parse(s); }));
  }
  // Large messages take a moment to unpack: what comes after them waits for its turn
  put(x) { this.inbox.push(x); if (this.inbox.length === 1) this.drain(); }
  async drain() { while (this.inbox.length) { let x = this.inbox[0]; if (typeof x.then === 'function') try { x = await x; } catch { this.fail(1007); return; } this.inbox.shift(); if (this.open && x) try { this.onmessage?.(x); } catch (e) { console.error(e); } } }
  // --- the end -----------------------------------------------------------------------------------------------------
  close(code = 1000) { if (!this.open || this.bye) return; this.bye = code; if (!this.Q.length && !this.wait.length) this.fail(code); else SYS.later(() => this.fail(code), 3000); }
  kill() { this.fail(1006); }
  fail(code) { if (!this.open) return; this.open = false; this.air.drop(this); this.Q = []; this.wait = []; this.inbox = []; this.ahead.clear(); this.onclose?.(code); }
}

export class Air {
  constructor({ sign, way, post = false }) { this.sign = sign; this.way = way; this.post = post; this.lanes = new Map(); this.t0 = SYS.now(); this.n = 0; this.over = new Set(); this.past = new Set(); this.first = 0; this.onlane = null; this.timer = null; this.at = Infinity; this.quick = false; this.packs = new Map(); this.briefs = new Map(); this.stats = { out: 0, bytes: 0, in: 0, again: 0 }; }
  age(now) { return Math.max(0, Math.round(now - this.t0)); }
  lane(name, peer, by) { const L = new Lane(this, name, peer, by); this.lanes.set(name, L); return L; }
  drop(L) { if (this.lanes.get(L.name) === L) { this.lanes.delete(L.name); this.over.add(L.name); this.ended(L.name); this.soon(); } }
  ended(name) { this.past.add(name); if (this.past.size > 200) this.past.delete(this.past.values().next().value); }
  stop() { this.dead = true; SYS.stop(this.timer); for (const L of [...this.lanes.values()]) { L.open = false; L.onclose?.(1006); } this.lanes.clear(); }
  // The same message for several people is written in the short form once, and packed once if it is a large one
  short(m) { let v = this.briefs.get(m); if (v === undefined) { v = GREET.test(m) || m.length > 9000 ? '' : brief(m); this.briefs.set(m, v = v ? `"E${v}"` : m); if (this.briefs.size > 8) this.briefs.delete(this.briefs.keys().next().value); } return v; }
  packed(m) { let e = this.packs.get(m); if (!e) { this.packs.set(m, e = pack(utf8.encode(m)).then(u => pieces(u, 0))); if (this.packs.size > 6) this.packs.delete(this.packs.keys().next().value); } return e; }

  // --- in ----------------------------------------------------------------------------------------------------------
  hear(from, by, text) {
    if (this.dead || text.length > 9000 || text.includes('__proto__')) return; let F; try { F = JSON.parse(swap(text)); } catch { return; } if (!Array.isArray(F) || F[0] !== this.sign || !Number.isInteger(F[2]) || !F[3] || typeof F[3] !== 'object') return; const now = SYS.now(); this.stats.in++; let n = 0;
    // 0 = he has ended this call. If its first frame is still on the way somewhere it must not begin anew when that one arrives
    for (const [name, H] of Object.entries(F[3])) { if (++n > 40) break; if (!/^[\w-]{1,8}$/.test(name)) continue; let L = this.lanes.get(name); if (H === 0) { if (!L) this.ended(name); else if (L.peer === from) { this.lanes.delete(name); this.ended(name); L.fail(1000); } continue; } if (!Array.isArray(H) || H.length < 5) continue; if (L && L.peer !== from) continue; if (!L) { if (!this.post) { if (this.past.has(name)) { this.over.add(name); this.soon(); } continue; } if (H[5] !== 0 || this.lanes.size > 60 || this.past.has(name)) { this.over.add(name); this.soon(); continue; } L = this.lane(name, from, by); this.over.delete(name); this.onlane?.(L); } L.hear(F, H, now); }
    if (!this.post) for (const L of this.lanes.values()) if (!F[3][L.name]) L.count(F[1]); /* where all hear everything: a frame for the others has arrived too */
  }

  // --- out ---------------------------------------------------------------------------------------------------------
  soon(ms = 0) { if (this.dead) return; if (ms <= 0) { if (!this.quick) { this.quick = true; queueMicrotask(() => { this.quick = false; this.pump(); }); } return; } ms = Math.ceil(ms); const t = SYS.now() + ms; if (t >= this.at) return; SYS.stop(this.timer); this.at = t; this.timer = SYS.later(() => { this.at = Infinity; this.pump(); }, ms); }
  flush() { const now = SYS.now(); for (const L of this.lanes.values()) if (L.owe > now) L.owe = now; this.pump(); }
  pump() {
    if (this.dead) return; const now = SYS.now(); let t = this.over.size ? 0 : Infinity; for (const L of this.lanes.values()) { t = Math.min(t, L.when(now)); if (!t) break; } if (t === Infinity) return; if (t > now) { this.soon(t - now); return; } if (!this.way.up) { this.soon(150); return; } const w = this.way.free(now); if (w > 0) { this.soon(w); return; }
    const F = this.frame(now, this.way.cap, this.way.rich(now)); if (!F) { this.soon(30); return; } if (!this.way.send(F.text, now, F.said.some(([, p]) => p.n > 5))) { this.n--; this.soon(60); return; } this.stats.out++; this.stats.bytes += F.text.length; for (const [L, p] of F.said) { if (p.n++) this.stats.again++; p.at = now; p.skip = 0; void L; } for (const L of F.who) { L.owe = 0; L.ask = 0; } for (const n of F.over) this.over.delete(n); this.first++; this.soon(Math.max(1, this.way.free(now)));
  }
  // The next frame: what is new, what may have been lost, and for everybody what has arrived from him
  frame(now, cap, rich) {
    let used = this.sign.length + 34; const P = [], at = new Map(), said = [], who = [], over = [], all = [...this.lanes.values()], H = []; for (const n of this.over) if (used < 600) { H.push(`"${n}":0`); used += n.length + 6; over.push(n); }
    // everybody is the first one in turn, and the small things of all come before the pieces: a long state for one does not hold up the others
    const runs = new Map(), head = L => 44 + Math.min(34, Math.ceil(L.ahead.size / 3)); for (const big of [false, true]) { if (big && !rich && !said.length && !over.length && !all.some(L => L.owe)) break; /* messages are scarce, not letters: pieces ride along in whatever goes out anyway, only a frame of nothing but pieces needs a reserve */ for (let q = 0; q < all.length; q++) { const L = all[(q + this.first) % all.length], N = Math.min(L.Q.length, WINDOW); let R = runs.get(L); for (let i = 0; i < N; i++) {
      const p = L.Q[i]; if (p.big !== big || !L.due(p, now) && (i || L.una)) continue; /* the very first packet opens the line: until it is confirmed every frame begins with it */ let k = at.get(p.v); const cost = (k === undefined ? p.b + 1 : 0) + 10 + (R ? 0 : head(L)); if (used + cost > cap) { if (big) break; continue; } used += cost; if (!R) runs.set(L, R = []); if (k === undefined) { k = P.length; P.push(p.v); at.set(p.v, k); } const s = L.una + i, r = R.at(-1); if (r && r[0] + r[2] === s && r[1] + r[2] === k) r[2]++; else R.push([s, k, 1]); said.push([L, p]);
    } } }
    for (const L of all) {
      const R = runs.get(L) || []; if (!R.length) { if (!L.owe || used + head(L) > cap) continue; used += head(L); } who.push(L); let bits = ''; if (L.ahead.size) { let top = 0; for (const s of L.ahead.keys()) top = Math.max(top, s - L.next); for (let i = 1; i <= top && bits.length < 34; i += 6) { let v = 0; for (let k = 0; k < 6; k++) if (L.ahead.has(L.next + i + k)) v |= 1 << k; bits += ABC[v]; } }
      R.sort((a, b) => a[0] - b[0]); H.push(`"${L.name}":[${L.next},"${bits}",${L.hisT},${L.hisT < 0 ? 0 : Math.round(now - L.hisAt)},${L.ask + 2 * Math.min(15, Math.round(L.miss * 25))}${R.map(r => ',' + r.join()).join('')}]`);
    } if (!H.length) return null; return { text: swap(`["${this.sign}",${++this.n},${this.age(now)},{${H.join()}}${P.length ? ',' + P.join() : ''}]`), said, who, over };
  }
}
