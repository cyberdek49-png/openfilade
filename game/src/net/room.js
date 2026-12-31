// Playing together on a published page, without any server. Everybody who has the page open and is signed in stands in one room (the capability `room` of the platform): he hears what the others say there, and sees what each of them shows. The hub (hub.js) runs in the page of whoever opens a game, the others reach it over the lines of stream.js.
// The room allows 4096 bytes a message and some forty messages a second for one page; everybody hears all of them, and some get lost. A page may have to be content with showing things (presence): then its frames go into what it shows.
// The page has to declare { room: { topics: { play: 'interact' } } }. On the free web page the room is one of ours, made of public notice boards and lines from browser to browser (free.js): there everybody has an Air of his own (room.fan), and who plays together is told to the room (near), so that it makes lines between them.
// What everybody shows:
//   of   the games whose hub runs in his page, see advert()      q   he is looking for a quick match, see pool.js      f   a frame of stream.js, only if he may not speak or is not heard
//   n    [name, DOES] as long as he has something to do with the others: he looks at the page of the games, searches, stands in a lobby or fights. Whoever plays alone shows no name and is only counted
//   const net = new RoomNet({ version, name, way, use })     the same calls and events as Net (ui/lobby.js describes them); net.way = 'room' or 'free', net.state says how it stands with the room, net.why = 'room' there is none for this visitor, 'meet' no board answers
import { LOADING, Net, SILENT, slot } from './client.js';
import { Hub, order } from './hub.js';
import { Air } from './stream.js';
import { Pool } from './pool.js';
import { LINKS, PAGE_KIT, chain, print, proof, word } from './secret.js';
import { MAX, SYS, clean } from './wire.js';
import { wakeful } from './clock.js';
// The list of battles this browser is in: all its tabs write into it, one that is closed is found again by the next one
const drawer = (k, v) => { for (const s of ['localStorage', 'sessionStorage']) try { const S = globalThis[s]; if (!S) continue; if (v !== undefined) { S.setItem(k, v); return v; } const o = S.getItem(k); if (o !== null) return o; } catch { /* storage is switched off */ } return v; };
export const TOPIC = 'play', LIMIT = 4096, DOES = ['here', 'search', 'lobby', 'battle'];
const HOME = { perIp: 99, roomsPerIp: 9, rooms: 3, clients: 40 }, PHASE = ['open', 'running', 'away'], BATTLE = 'openfilade.battle', MUTE = 'openfilade.mute', RATE = .034, BURST = 40, size = o => new TextEncoder().encode(JSON.stringify(o)).length, bare = v => String(v).split('+')[0];

// --- the room: who is there, what they show, and the way of the frames ---------------------------------------------------------------
export class Space {
  constructor(room, { onchange = () => {}, onstate = () => {}, onend = () => {} } = {}) {
    this.room = room; this.onchange = onchange; this.onstate = onstate; this.onend = onend; this.airs = new Set(); this.known = new Map(); this.shown = {}; this.me = ''; this.mute = false; this.tok = BURST; this.tt = SYS.now(); this.pAt = 0; this.shut = SYS.now(); this.was = false; this.helpT = 0; this.stats = { said: 0, shown: 0, bytes: 0 };
    const bad = e => this.trouble(e); room.on(TOPIC, m => { if (!m.sameTab) this.heard(m.peer, m.by, m.data?.q); }, bad); room.onPeers(() => this.look(), bad); room.onConnection(() => this.look(), bad); this.beat();
  }
  // Not only connected, but long enough to know who is there and what they show. A hub that was away for some seconds may have been replaced meanwhile
  get sure() { return this.up && !(this.long && SYS.now() - this.back < 1600); }
  get up() { try { return !this.dead && !!this.room.connected(); } catch { return false; } }
  beat() { SYS.stop(this.timer); if (this.dead) return; this.look(); this.timer = SYS.later(() => this.beat(), this.airs.size ? 40 : 300); this.timer?.unref?.(); }
  // Who is there, and what he shows. The page may be hidden: then nobody calls onPeers, but peers() is up to date
  look() {
    const now = SYS.now(), up = this.up; if (up) { if (!this.was || now - this.shut > 1500) { this.long = !!this.back; this.back = now; if (!this.was) { this.was = true; this.onstate(true); } } this.shut = now; } else { if (this.was && now - this.shut > 2500) { this.was = false; this.onstate(false); } for (const k of this.known.values()) k.at = now; return; }
    let other = false; const here = new Set(); for (const p of this.room.peers()) { if (p.sameTab) { this.me = p.peer; continue; } const P = p.presence || {}; let k = this.known.get(p.peer); here.add(p.peer); if (!k) { this.known.set(p.peer, k = { peer: p.peer, by: p.by, s: '', f: '' }); other = true; } k.at = now; if (P.f !== k.f) { k.f = P.f; if (P.f) this.heard(p.peer, p.by, P.f); } if (P.of !== k.rawOf || P.q !== k.rawQ || P.n !== k.rawN) { k.rawOf = P.of; k.rawQ = P.q; k.rawN = P.n; const s = JSON.stringify([P.of, P.q, P.n]); if (s !== k.s) { k.s = s; k.of = P.of; k.q = P.q; k.n = P.n; other = true; } } }
    for (const [id, k] of this.known) if (!here.has(id) && now - k.at > 2500 && now - this.back > 4000) { this.known.delete(id); other = true; for (const a of this.airs) for (const L of [...a.lanes.values()]) if (L.peer === id) { L.gone = true; L.fail(1006); } }
    if (this.shown.f && now - this.helpT > 4000 && !this.mute) this.set({ f: null }); if (other) this.onchange();
  }
  has(peer) { const k = this.known.get(peer); return !!k && SYS.now() - k.at < 1500; }
  heard(peer, by, text) { if (typeof text !== 'string') return; if (text.charCodeAt(text.length - 1) === 0x200b) text = text.slice(0, -1); const i = text.indexOf('`', 2), sign = text.slice(2, i); if (i < 0 || i > 20) return; for (const a of this.airs) if (a.sign === sign) a.hear(peer, by, text); }
  trouble(e) { const c = e?.code; if (c === 'not_permitted') { this.mute = true; return; } if (['revoked', 'not_granted', 'capability_disabled', 'capability_removed', 'transform_error'].includes(c) && !this.dead) { this.dead = true; for (const a of [...this.airs]) a.stop(); this.onend(c); } }
  open(sign, post) { const a = this.room.fan ? this.room.fan(sign, post) : new Air({ sign, way: this, post }); this.airs.add(a); this.beat(); return a; }
  close(a) { a.stop(); this.airs.delete(a); }
  // What this page shows. An invisible letter at the end of a frame keeps it out of the hands of the assistant beside the page: only what people can read is meant for it
  set(patch) { for (const [k, v] of Object.entries(patch)) if (v === null) delete this.shown[k]; else this.shown[k] = v; this.pAt = SYS.now(); this.tok--; this.stats.shown++; try { this.room.presence(patch)?.catch?.(e => this.trouble(e)); } catch (e) { this.trouble(e); } }
  // --- the way of the frames (stream.js) ---
  get cap() { if (!this.mute) return LIMIT - 16; const { f, ...rest } = this.shown; void f; return LIMIT - 24 - size(rest); }
  fill(now) { this.tok = Math.min(BURST, this.tok + (now - this.tt) * RATE); this.tt = now; }
  free(now) { this.fill(now); const w = this.tok >= 1 ? 0 : (1 - this.tok) / RATE; return this.mute ? Math.max(w, this.pAt + 45 - now) : w; }
  rich(now) { this.fill(now); return this.tok >= 6; }
  send(text, now, help) {
    if (!this.up) return false; if (this.mute) { this.stats.bytes += text.length; this.set({ f: text + '\u200b' }); return true; } this.tok--; this.stats.said++; this.stats.bytes += text.length;
    const no = e => { if (e?.code === 'not_permitted') { this.mute = true; if (text.length <= this.cap) this.set({ f: text + '\u200b' }); } else this.trouble(e); }; try { this.room.emit(TOPIC, { q: text })?.catch?.(no); } catch (e) { no(e); }
    if (help && now - this.helpT > 200) { this.helpT = now; const { f, ...rest } = this.shown; void f; if (text.length < LIMIT - 24 - size(rest)) this.set({ f: text + '\u200b' }); } return true; // said several times and not confirmed: perhaps it is seen
  }
  stop() { this.dead = true; SYS.stop(this.timer); for (const a of [...this.airs]) this.close(a); try { this.room.presence({ of: null, q: null, f: null, n: null })?.catch?.(() => {}); this.room.stop?.(); } catch { /* the room is gone */ } }
}

// --- the door of a hub in this page: who calls says who he is. If that was somebody else before, he has to prove it (secret.js, chain) -----
export class Post {
  constructor(space, sign, hub) { this.space = space; this.hub = hub; this.keys = new Map(); this.mem = new Map(); this.air = space.open(sign, true); this.air.onlane = L => this.door(L); }
  door(L) {
    let id = '', K = null; const later = [], enter = () => { K.peer = L.peer; L.who = id; if (!this.mem.has(L.peer)) this.mem.set(L.peer, {}); L.mem = this.mem.get(L.peer); L.onmessage = null; this.hub.add(L, 'room'); for (const m of later) L.onmessage?.(m); };
    L.onmessage = m => {
      if (!id) { if (m.t !== 'open' || !/^[\w-]{12}$/.test(m.id) || typeof m.k !== 'string' || m.k.length > 40) { L.close(1008); return; } id = m.id; K = this.keys.get(id); if (!K) this.keys.set(id, K = { k: m.k, peer: L.peer }); if (K.peer === L.peer) enter(); else L.send(JSON.stringify(K.own ? { t: 'busy', own: 1 } : { t: 'prove', k: K.k })); return; } // the host himself in a second tab: there he is somebody else
      if (m.t !== 'proof') { if (later.length < 8) later.push(m); return; } if (typeof m.s === 'string' && print('link' + m.s, 24) === K.k) { K.k = m.s; enter(); } else L.close(1008);
    };
  }
  stop() { this.space.close(this.air); }
}
// The line of a guest to such a hub. For client.js it looks like a WebSocket
class Call {
  constructor(space, { peer, sign }, id, secret) {
    this.readyState = 0; this.space = space; const L = this.lane = (this.air = space.open(sign)).lane(word(4), peer); L.max = 1 << 20; L.send(JSON.stringify({ t: 'open', id, k: chain(secret, 0) })); L.onclose = () => this.end();
    L.onmessage = m => { if (m.t !== 'prove') { this.onmessage?.({ data: m }); return; } for (let k = 1; k <= LINKS; k++) if (chain(secret, k - 1) === m.k) { L.send(JSON.stringify({ t: 'proof', s: chain(secret, k) })); return; } L.close(); }; queueMicrotask(() => { if (this.readyState) return; this.readyState = 1; this.onopen?.({}); });
  }
  send(m) { this.lane.send(m); }
  flush() { this.air.flush(); }
  ping() { this.lane.ping(); }
  close() { if (this.readyState > 1) return; this.readyState = 3; this.lane.onclose = null; this.lane.close(); SYS.later(() => this.space.close(this.air), 3300); }
  end() { if (this.readyState > 1) return; this.readyState = 3; SYS.later(() => this.space.close(this.air), 400); this.onclose?.({}); }
}
// The host sits beside his hub: two ends that hand over everything directly
export function inside(hub, id) {
  const S = { readyState: 0, send(m) { if (S.readyState === 1) queueMicrotask(() => C.onmessage?.(m)); }, close() { if (S.readyState > 1) return; S.readyState = 3; queueMicrotask(() => C.gone(1000)); } }, C = { who: id, local: true, rtt: 0, waiting: 0, max: 0, open: true, onmessage: null, onclose: null, get seen() { return SYS.now(); }, set seen(t) { void t; }, ping() {}, send(m) { queueMicrotask(() => { if (S.readyState === 1) S.onmessage?.({ data: m }); }); }, write(m) { C.send(m); }, close() { C.kill(); }, kill() { C.gone(1006); queueMicrotask(() => { if (S.readyState > 1) return; S.readyState = 3; S.onclose?.({}); }); }, gone(k) { if (!C.open) return; C.open = false; C.onclose?.(k); } };
  queueMicrotask(() => { hub.add(C, 'here'); if (S.readyState) return; S.readyState = 1; S.onopen?.({}); }); return S;
}

// A hub in this page with everything that belongs to it.   w = the word this game is known by as long as it lasts (ids are made from it), sign = the call sign of this post, epoch = how often it has changed its place
class Nest {
  constructor(net, w, epoch = 0) { this.net = net; this.w = w; this.sign = word(5); this.epoch = epoch; this.hub = new Hub({ version: net.version, kit: PAGE_KIT, limits: net.free ? { ...HOME, secret: 8 } : HOME, /* a private game hangs on public boards, sealed with its code: all codes of eight letters cost a fast graphics card a week */ log: s => net.log?.(s) }); this.hub.onlist = () => net.advertise(); this.post = new Post(net.space, this.sign, this.hub); this.post.keys.set(net.idFor(w), { k: chain(net.secret(w), 0), peer: net.space.me, own: true });
    this.hub.cut = () => !net.space?.sure; this.hub.extra = id => { const K = this.post.keys.get(id); return K ? { p: K.peer, q: K.k } : null; }; } // where everybody is and how he proves himself: whoever has to go on with this hub needs it
  get room() { return this.hub.rooms.values().next().value || null; }
  advert() { const R = this.room; if (!R) return null; const e = this.hub.entry(R); return { s: this.sign, w: this.w, e: this.epoch, v: e.version, n: e.name, m: e.mode, c: e.map, k: [e.taken, e.seats, e.bots], p: PHASE.indexOf(e.phase), l: e.lock ? 1 : 0, o: R.open ? 1 : 0, r: R.id, x: print(R.code + this.w, 8) }; }
  stop() { this.hub.close(); this.post.stop(); }
}
const num = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, str = (s, n) => typeof s === 'string' && s.length <= n;
// An advert somebody shows, checked: anybody can show anything
function read(o, peer) { if (!o || !str(o.s, 8) || !str(o.w, 12) || !str(o.v, 40) || !str(o.m, 12) || !str(o.c, 24) || !str(o.r, 12) || !str(o.x, 12) || !Array.isArray(o.k) || !o.k.every(v => num(v, 0, 32)) || !num(o.p, 0, 2) || !num(o.e, 0, 999)) return null; return { peer, sign: o.s, w: o.w, epoch: o.e, version: clean(o.v, 40), name: clean(o.n, MAX.name) || '?', mode: o.m, map: clean(o.c, 24), taken: o.k[0], seats: o.k[1], bots: o.k[2] || 0, phase: PHASE[o.p], lock: !!o.l, open: !!o.o, room: o.r, x: o.x }; }

export class RoomNet extends Net {
  constructor({ use, keep, way = 'room', ...o } = {}) { super({ ...o, where: 'room', socket: Space }); this.way = way; this.free = way === 'free'; if (this.free) globalThis.addEventListener?.('pagehide', () => this.space?.room.bye?.()); this.use = use || (() => globalThis.claude.use('room')); this.keep = keep || { get: k => drawer(k), set: (k, v) => { drawer(k, v); } }; this.space = null; this.nests = []; this.target = null; this.pool = null; this.again = false; this.listed = ''; this.renew(); wakeful(); }
  idFor(w) { return print(this.key + '\n' + w, 12); }
  secret(w) { return print(this.key + '|' + w, 32); }
  // The word of the next game of this page: the pages of the lobby want to know who we are before it is opened
  renew() { this.own = word(6); this.id = this.idFor(this.own); }
  set(line, why = '') { if (this.line !== line) this.trace(`line ${line} ${why}`); this.line = line; }
  mark(state, why = '') { if (this.state === state && this.why === why) return; this.trace(`${state} ${why}`); this.state = state; this.why = why; this.tell('state'); }

  // --- into the room --------------------------------------------------------------------------------------------------
  connect() {
    return this.entering ||= (async () => {
      this.mark('connecting'); let room = null; try { room = await this.use(s => this.trace(s)); } catch (e) { if (!this.quiet) console.warn('room', e); } if (!room) { this.entering = null; this.mark('failed', this.free ? 'meet' : 'room'); return false; }
      const S = this.space = new Space(room, { onchange: () => this.look(), onstate: up => this.cut(!up), onend: () => { this.entering = null; this.space = null; this.mark('failed', 'room'); } }); this.since = this.busyT = SYS.now(); while (!S.up && !S.dead) await new Promise(r => SYS.later(r, 100)); if (S.dead) return false; S.look(); if (this.free) { room.onTalk = () => this.tell('hall'); if (this.quietHall) room.hush(true); this.tell('hall'); } this.mark('on'); this.tick(); return true;
    })();
  }
  // Early and without a word: whoever opens the page of the games finds them there already. On the free web page nothing is contacted before somebody asks for other people
  warm() { if (this.state === 'off' && !this.free) this.connect(); }
  // The talk in the hall, only where everybody meets (free.js): null | { lines: [{ id, at, key, name, text, own }], off }. speak(text) -> Promise of '' or why not ('empty' 'fast' 'server'). Whom this page has muted is not heard any more, on any day
  get hall() { const R = this.space?.room; return R?.say ? { lines: R.talk.filter(l => !this.muted.includes(l.key)), off: !!R.deaf } : null; }
  async speak(text) { const R = this.space?.room; return R?.say ? R.say(text) : 'server'; }
  get muted() { if (!this.mutes) { try { this.mutes = JSON.parse(this.keep.get(MUTE) || '[]'); } catch { /* not ours */ } if (!Array.isArray(this.mutes)) this.mutes = []; } return this.mutes; }
  mute(key) { this.mutes = [...this.muted.filter(k => k !== key), key].slice(-300); this.keep.set(MUTE, JSON.stringify(this.mutes)); this.tell('hall'); }
  hush(on) { this.quietHall = on; this.space?.room.hush?.(on); }
  // Nobody plays with others any more: the free room is closed a while after its page
  sleep() { if (!this.free || !this.space) return; const now = SYS.now(); if (this.looks || this.target || this.room || this.quick || this.pool || this.nests.length || this.session && !this.session.solo) { this.busyT = now; return; } if (now - this.busyT < 50e3) return; const S = this.space; this.space = null; this.entering = null; this.greeted = this.said = undefined; SYS.stop(this.clock); S.stop(); this.games = []; this.folk = []; this.people = 0; this.listed = ''; this.mark('off'); this.tell('games'); }
  // Who plays with this page, so that the room makes lines to them: all who are let into the same game. And where the game is, in case it moves on to another page
  // On the way into a game the line to its host is made while the hub is still being asked, and in a quick match as soon as two have said yes: so it stands when the battle begins
  near() { const R = this.space?.room; if (!R?.near) return; const S = new Set(), G = this.room?.guests || [], T = this.target, q = this.quick, add = p => { if (p && p !== this.space.me) S.add(p); }; let soon = null; if (T && G.length) { for (const g of G) add(g.p); add(this.post?.peer); if (T.nest) soon = S; } else if (T && q) { if (q.players.some(p => p.id === this.id && p.yes)) for (const p of q.players) if (p.yes) add(p.p); if (T.nest) soon = S; } else if (T && !T.nest && !this.pool) { add(this.post?.peer); soon = S; } R.near(S, soon); if (T) R.seek('game', { w: T.w, code: this.room?.code }, 20e3); R.codes(new Map(this.nests.filter(n => n.room).map(n => [n.w, n.room.code]))); }
  // This page is cut off from the room, or in there again. A hub in here makes no turns meanwhile: nobody would hear them
  cut(off) { this.mark(off ? 'connecting' : 'on'); const S = this.session; if (this.target?.nest && S && !S.solo) S.offline = off; }
  // A line from browser to browser says by itself when the other browser has gone. As long as it stands his page is only busy
  get patience() { return this.loading ? LOADING : this.space?.room.how?.(this.post?.peer) === 'direct' ? SILENT * 2 : SILENT; }
  within(ms) { if (this.free) ms = Math.max(ms, 15e3); return Promise.race([this.connect(), new Promise(r => SYS.later(() => r(false), ms))]); }
  // on = the page of the games is open here
  visit(on) { this.looks = on; this.greet(); }
  greet() { if (!this.space?.up) return; const S = this.session, d = S && !S.solo && !S.ended ? 3 : this.room ? 2 : this.quick ? 1 : this.looks ? 0 : -1, n = d < 0 ? null : [this.me.name, d], s = JSON.stringify(n); if (s === this.greeted) return; this.greeted = s; this.space.set({ n }); }
  tick() { if (this.gone) return; this.clock = SYS.later(() => this.tick(), 1000); this.clock?.unref?.(); if (this.loading) this.space?.room.calm?.(5000); this.look(); this.eager(); this.prune(); this.greet(); this.near(); const S = this.session; if (S && !S.solo && S.live && !S.ended && SYS.now() - (this.noted || 0) > 15e3) this.note(); this.sleep(); }
  close() { this.gone = true; SYS.stop(this.clock); this.pool?.stop(); super.close(); for (const n of this.nests.splice(0)) n.stop(); this.space?.stop(); this.space = null; }

  // --- the games of the others ----------------------------------------------------------------------------------------
  *all() { if (this.space) for (const k of this.space.known.values()) if (Array.isArray(k.of)) for (const o of k.of.slice(0, 4)) { const A = read(o, k.peer); if (A) yield A; } }
  // Where a game is now: after its host has gone it may have moved on to another page. In a game this page is in itself only those count who are in it too, a stranger could show any advert
  best(w) { const T = this.target, own = T?.w === w && this.room ? new Set([...this.room.guests.map(g => g.p), this.post?.peer]) : null; let b = null; for (const A of this.all()) if (A.w === w && (!own || own.has(A.peer)) && (!b || A.epoch > b.epoch || A.epoch === b.epoch && A.sign < b.sign)) b = A; return b; }
  // Who else says that he goes on with a game of this page? Only somebody who is in it can, and only if no more than half of all who are still there are connected to this page: as long as they are, nobody has had to take over, whatever he shows
  rival(n) {
    const R = n.room, now = SYS.now(), F = R ? [...(R.battle ? R.battle.M : R.guests).values()] : [], L = [...this.all()].filter(A => A.w === n.w && A.sign !== n.sign), K = new Set([...n.post.keys.values()].map(k => k.peer)), says = new Set(L.map(A => A.peer)); let my = 1; for (const g of F) if (g.c && !g.c.conn.local && now - g.c.conn.seen < (R.battle ? 4500 : 9000)) my++;
    if (!L.length || my * 2 > F.filter(g => { const p = n.post.keys.get(g.id)?.peer; return g.c?.conn.local || p && (this.space.has(p) || says.has(p)); }).length) return null; for (const A of L) if (K.has(A.peer) && (A.epoch > n.epoch || A.epoch === n.epoch && A.sign < n.sign)) return A; return null;
  }
  seek(id) { const code = String(id).trim().toUpperCase(); for (const A of this.all()) if (A.sign === id || A.x === print(code + A.w, 8)) return this.best(A.w); return null; }
  look() {
    if (!this.space) return; const L = [], h = (this.watch || '').toLowerCase(), own = this.nests.map(n => n.w); let N = this.newest; for (const A of this.all()) { if (order(A.version, N || this.version) > 0 && /^\d/.test(this.version)) N = bare(A.version); if (!A.open || own.includes(A.w) || h && !A.name.toLowerCase().startsWith(h) || this.best(A.w)?.sign !== A.sign) continue; L.push({ id: A.sign, name: A.name, mode: A.mode, map: A.map, taken: A.taken, seats: A.seats, bots: A.bots, phase: A.phase, lock: A.lock, version: A.version, ping: 0 }); }
    this.people = this.space.room.people ?? this.space.known.size; const folk = []; for (const { n } of this.space.known.values()) if (Array.isArray(n) && num(n[1], 0, 3) && typeof n[0] === 'string') folk.push({ name: clean(n[0], MAX.name) || '?', does: DOES[n[1]] });
    const s = JSON.stringify([L, N, this.people, folk]); if (s !== this.listed) { this.listed = s; this.games = L; this.newest = N; this.folk = folk; this.tell('games'); } this.missed(); this.pool?.tick(); this.moved(); this.orphan();
  }
  list({ host = '' } = {}) { this.watch = clean(host, MAX.name); this.look(); }
  advertise() { if (!this.space) return; this.near(); const L = this.nests.map(n => n.advert()).filter(Boolean), s = JSON.stringify(L); if (s === this.said) return; this.said = s; this.space.set({ of: L.length ? L : null }); }
  prune() { for (const n of this.nests.slice()) if (!n.room && this.target?.nest !== n && !n.waits) { this.nests.splice(this.nests.indexOf(n), 1); n.stop(); } this.advertise(); }

  // --- the line of this page to the hub of its game ---------------------------------------------------------------------
  plug() { const T = this.target; if (!T || !this.space) throw new Error('no game'); this.id = this.idFor(T.w); if (T.nest) { this.post = T.nest; return inside(T.nest.hub, this.id); } const A = T.sign ? T : this.best(T.w); if (!A) throw new Error('the game is not here'); this.post = A; this.near(); return new Call(this.space, A, this.id, this.secret(T.w)); }
  hello(at) { const m = super.hello(at); if (this.again && this.told?.code) m.in = this.told.code; delete m.key; if (m.at) m.at.s = this.session.sign; return m; } // everybody would hear it. The line itself has proved who we are
  // The door of a game: its number, and the word if it has one
  async knock(id, pass) { let r = await super.join(id); if (r.why === 'server' && this.target && await this.dial()) r = await super.join(id); if (r.why === 'pass' && pass && r.lock) r = await this.ask({ t: 'join', id, name: this.me.name, proof: proof(String(pass).slice(0, 40), r.lock, this.id) }); return r; }
  // He was in this lobby and believes that he still is, but the hub does not know him: it runs in another page now, or he was away too long. He goes in again by himself
  async anew(R) { this.trace('goes into the lobby again'); const r = await this.knock(this.post.room, this.pw); if (r.ok || this.room !== R) return; this.trace('is not let in: ' + r.why); this.room = null; this.tell('left', { why: 'lost' }); this.part(); }
  // Out of the game this page is in. What was said last still arrives: the lines close by themselves after a moment
  part() { const T = this.target; this.wanted = this.again = false; SYS.stop(this.timer); SYS.stop(this.pulse); const s = this.sock; this.sock = null; this.set('off'); this.until = 0; this.target = null; for (const f of [...this.asks.values()]) f({ ok: false, why: 'gone' }); this.upOk?.(false); try { s?.close(); } catch { /* closed already */ } if (T?.nest) { T.nest.waits = true; SYS.later(() => { T.nest.waits = false; this.prune(); }, 1500); } this.renew(); }
  nest(w = this.own, epoch = 0) { const n = new Nest(this, w, epoch); this.nests.push(n); this.target = { w, nest: n }; return n; }
  failed() { if (this.pool && !this.session) { this.sock = null; this.line = 'off'; for (const f of [...this.asks.values()]) f({ ok: false, why: 'server' }); this.upOk?.(false); this.pool.loose(); return; } super.failed(); }

  async host(o) { if (this.target) this.leave(); this.pool?.stop(); this.busyT = SYS.now(); if (!await this.within(12e3)) return { ok: false, why: 'server' }; this.nest(); this.room = null; this.pw = o.pass || ''; if (!await this.dial()) { this.part(); return { ok: false, why: 'server' }; } const r = await super.host(o); if (r.ok) this.advertise(); else this.part(); return r; }
  async join(id, pass = '') {
    this.busyT = SYS.now(); if (!await this.within(12e3)) return { ok: false, why: 'server' }; let A = this.seek(id); if (!A) this.space.room.seek?.('join', { code: id }, 20e3); for (const until = Math.max(this.since + 6000, this.free ? SYS.now() + 7000 : 0); !A && SYS.now() < until;) { await new Promise(r => SYS.later(r, 200)); if (!this.space) return { ok: false, why: 'server' }; A = this.seek(id); } if (!A) return { ok: false, why: 'gone' }; // right after coming in not everybody is seen yet
    const d = order(A.version, this.version); if (d || A.version !== this.version) return { ok: false, why: d > 0 ? 'newer' : d < 0 ? 'older' : 'other' }; if (this.target) this.leave(); this.pool?.stop(); this.target = { w: A.w }; this.tries = 0; this.until = SYS.now() + 12e3; if (!await this.dial()) { this.part(); return { ok: false, why: 'server' }; }
    const r = await this.knock(A.room, pass); if (!r.ok) this.part(); else this.pw = pass; return r;
  }
  leave() { this.trace('leaves'); this.keen = null; this.note(null); super.leave(); if (this.target) this.part(); }
  // For whom does the battle wait when nothing comes: for the page of the host
  make(m, from) { const S = super.make(m, from); S.server = this.room?.guests.find(g => g.id === this.room.host)?.name || ''; S.sign = this.post?.sign; S.opt = m.opt; return S; }
  // 'lost' = the hub keeps a seat for him in a battle. He has called because he wants to be in there: nobody has to ask him
  got(m) { if (m.t === 'lost' && this.target && !this.pool && (m.L || this.again)) { this.again = false; if (m.L) { this.trace('back into the battle'); this.send({ t: 'rejoin', code: m.L.code }); } else this.stray(); return; } if (this.pool?.got(m)) return; const R = this.room, S = this.session; if (m.t === 'hi' && !m.room && !m.battle && R && R.phase !== 'battle' && (!S || S.solo) && this.post?.room) { m.room = 1; this.anew(R); } super.got(m); if (m.t === 'left') { this.keen = null; this.part(); } if (m.t === 'hi' && m.battle === 1 && this.session) this.session.sign = this.post?.sign; }
  back() { this.note(null); return super.back(); }
  hear(m) { const r = super.hear(m); if (m.t === 'room') this.advertise(); else if (m.t === 'guests' || m.t === 'quick') this.near(); return r; }

  // --- the page of the host has gone ------------------------------------------------------------------------------------------
  // Everybody has heard every turn, knows who is in the game and how each of them proves himself. So the first one of those who are left goes on with the hub, under the same code: first who fights, in the order of the seats, then who looks on. If nothing happens for some seconds it is the turn of the next one
  orphan() {
    const T = this.target, S = this.session, R = this.room, now = SYS.now(); if (!T || T.nest || this.pool || !R || !this.post || !this.space?.up || S?.solo || this.again || this.best(T.w)) { if (T) T.gone = 0; return; } T.gone ||= now; if (S && !(S.here && S.w)) return;
    const P = S ? S.opt.teams.flatMap(q => q.players.map(p => p.net)) : [], at = g => { const i = P.indexOf(g.id); return i < 0 ? 99 : i; }, L = R.guests.filter(g => g.id === this.id || g.p && this.space.has(g.p) && (!S || g.state === 'in')).sort((a, b) => at(a) - at(b)), i = L.findIndex(g => g.id === this.id), late = R.phase === 'count' ? 8000 : 0; /* the battle is just beginning: his line may only be broken for a moment, and nobody wants to be back in the lobby */ if (i >= 0 && now - T.gone >= late + i * 3500 && !this.heir) { this.heir = true; this.inherit(L).catch(e => console.warn('takeover', e)).finally(() => { this.heir = false; }); }
  }
  async inherit(here) {
    const T = this.target, S = this.session, R = this.room, old = this.post, pass = R.lock && this.pw ? await PAGE_KIT.lock(this.pw) : null; if (this.target !== T || this.session !== S) return; SYS.stop(this.timer); const s = this.sock; this.sock = null; try { s?.close(); } catch { /* closed already */ }
    const N = this.nest(T.w, (old.epoch || 0) + 1), me = { id: this.id, name: R.guests.find(g => g.id === this.id)?.name || this.me.name }; for (const g of R.guests) if (g.p && g.q && g.id !== this.id) N.post.keys.set(g.id, { k: g.q, peer: g.p }); let battle = null;
    if (S) { const away = new Map(S.w.players.map(p => [p.i, !!p.away])); for (const b of S.buf) for (const c of b.c) if (c.c === 'seat') away.set(c.p, c.k !== 'back'); const P = S.opt.teams.flatMap(q => q.players.map(p => p.net)); battle = { opt: S.opt, n: S.n1, zs: S.zs, log: S.past, first: S.first, line: [[S.sign, S.n1], [N.sign, 1e9]], over: S.ended, people: R.guests.map(g => ({ id: g.id, name: g.name, gone: away.get(P.indexOf(g.id)), away: g.id !== this.id && !(g.p && this.space.has(g.p)) })) }; }
    N.hub.inherit({ me, room: { ...R, setup: structuredClone(R.setup) }, version: this.version, pass, battle, people: battle ? R.guests : here }); this.advertise(); this.tries = 0; this.set('connecting'); this.open(); this.trace('goes on with the hub of this game'); this.log?.('goes on with the hub of ' + T.w);
  }
  // Another page goes on with a game this page knows: guests go there, and a host who was cut off for a while finds that he has been replaced
  moved() { for (const n of this.nests.slice()) { if (!this.rival(n)) continue; this.nests.splice(this.nests.indexOf(n), 1); if (this.target?.nest === n) { this.target = { w: n.w }; if (this.session && !this.session.solo) this.session.offline = true; } n.stop(); this.advertise(); } const T = this.target; if (T && !T.nest && this.line === 'connecting' && !this.sock && this.wanted && this.best(T.w)) { SYS.stop(this.timer); this.tries = 0; this.open(); } }

  // --- a battle that goes on without this page: the seat is kept, a fresh page finds it by what the old one has written down ----------------
  begin(m) { this.again = false; if (this.target && !this.target.nest) this.target = { w: this.target.w }; if (m.me >= 0 && this.keen?.w !== this.target?.w) this.keen = { w: this.target?.w, until: SYS.now() + 60e3, n: 0, next: 0 }; super.begin(m); this.pool?.stop(true); if (m.me >= 0) { this.told = { w: this.target?.w, code: m.code, mode: m.opt?.rules?.mode === 'front' ? 'front' : this.room?.setup?.mode || 'skirmish', map: this.room?.map || '' }; this.note(); } }
  // Every tab has a note of its own, with the word it proves itself by: a second tab of the same browser is somebody else in the game (see 'busy' in client.js), and the page that comes after it has to be the same one again
  notes() { let L = null; try { L = JSON.parse(this.keep.get(BATTLE) || 'null'); } catch { /* not ours */ } return (Array.isArray(L) ? L : L ? [L] : []).filter(B => B && typeof B.w === 'string' && SYS.now() - B.at < 900e3); }
  note(v = this.told) { this.noted = SYS.now(); const me = this.space?.me, o = v || this.told, L = this.notes().filter(B => !(B.p && B.p === me) && !(o && B.w === o.w && (B.k || this.key) === this.key)); if (v === null) this.told = null; else if (v) L.push({ ...v, p: me, k: this.key, at: SYS.now() }); this.keep.set(BATTLE, L.length ? JSON.stringify(L.slice(-6)) : ''); }
  missed() { let L = null; if (!this.session && !this.target && !this.pool) for (const B of this.notes().sort((a, b) => b.at - a.at)) { if (B.p && B.p !== this.space.me && this.space.known.has(B.p)) continue; /* another tab of this browser is still fighting there. Not has(): this page may just have stood still for two seconds, then nobody has been seen lately */ this.space.room.seek?.('lost', { w: B.w, code: B.code }, 20e3); const A = this.best(B.w); if (A && A.phase === 'running' && A.version === this.version) { L = { w: B.w, code: B.code, mode: B.mode, map: A.map || B.map, until: B.at + 900e3, k: B.k }; break; } } if (L?.w !== this.lost?.w || L?.k !== this.lost?.k) { this.lost = L; this.tell('lost'); } }
  // Who drops out before the first turn or in the first minute never wanted to: he goes back in by himself, as often as it takes
  eager() { const K = this.keen, S = this.session, now = SYS.now(); if (!K) return; if (S ? !S.solo && S.turn === S.first.n : this.target) K.until = Math.max(K.until, now + 60e3); if (now > K.until || K.n > 11) { this.keen = null; return; } if (S || this.target || this.lost?.w !== K.w || now < K.next) return; K.n++; K.next = now + 1000 * Math.min(5, K.n); this.trace('goes back in by itself'); this.rejoin(); }
  async rejoin() { const L = this.lost; if (!L) return; if (L.k && L.k !== this.key) { this.key = L.k; this.fixed = true; try { globalThis.sessionStorage?.setItem('openfilade.key', L.k); } catch { /* no storage */ } } this.told = { w: L.w, code: L.code, mode: L.mode, map: L.map }; this.lost = null; this.tell('lost'); const T = this.target = { w: L.w }; this.again = true; this.tries = 0; this.until = SYS.now() + 12e3; if (!await this.dial()) { if (this.target === T) this.stray(true); return; } SYS.later(() => { if (this.again && this.target === T) this.stray(true); }, 9000); }
  // keep = the battle may still be there: the card comes back
  stray(keep) { this.trace('did not get in'); if (keep) this.told = null; else this.note(null); this.part(); this.tell('left', { why: 'lost' }); }
  forget() { const L = this.lost; if (L) this.keep.set(BATTLE, JSON.stringify(this.notes().filter(B => B.w !== L.w || B.k !== L.k))); this.lost = null; this.tell('lost'); }

  // --- quick match: everybody who is searching shows it, and the first one of a group that fits lets the hub run in his page (pool.js) ----------
  find({ size, mode }) { if (this.target) this.leave(); this.quick = { phase: 'search', since: SYS.now(), until: 0, size, mode, looking: 1, players: [], map: '' }; this.tell('quick'); this.pool?.stop(true); this.pool = new Pool(this, { size, mode }); this.within(20e3).then(ok => { if (!ok && this.quick) this.stop(); }); }
  stop() { const q = this.quick; if (q && this.line === 'on') this.send({ t: 'stop' }); this.quick = null; this.pool?.stop(); if (q) this.tell('quick'); }
  decline() { super.decline(); this.pool?.stop(); }
}
