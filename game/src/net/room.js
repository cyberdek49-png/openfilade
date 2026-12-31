// Playing together on a published page, without any server. Everybody who has the page open and is signed in stands in one room (the capability `room` of the platform): he hears what the others say there, and sees what each of them shows. The hub (hub.js) runs in the page of whoever opens a game, the others reach it over the lines of stream.js.
// The room allows 4096 bytes a message and some forty messages a second for one page; everybody hears all of them, and some get lost. A page may have to be content with showing things (presence): then its frames go into what it shows.
// The page has to declare { room: { topics: { play: 'interact' } } }. On the free web page the room is one of ours, made of public notice boards and lines from browser to browser (free.js): there everybody has an Air of his own (room.fan), and who plays together is told to the room (near), so that it makes lines between them.
// What everybody shows:
// Up to MESH people everybody has a line to everybody. With more of them only the host has one to each, and so have his two heirs (hub.js, choose): whoever of them has to go on with the game can do so at once, and a guest needs no more than three lines.
//   of   the games whose hub runs in his page, see advert()      q   he is looking for a quick match, see pool.js      f   a frame of stream.js, only if he may not speak or is not heard
//   n    [name, DOES] as long as he has something to do with the others: he looks at the page of the games, searches, stands in a lobby or fights. Whoever plays alone shows no name and is only counted
//   const net = new RoomNet({ version, name, way, use })     the same calls and events as Net (ui/lobby.js describes them); net.way = 'room' or 'free', net.state says how it stands with the room, net.why = 'room' there is none for this visitor, 'meet' no board answers
// And on the free web page, for the online world (src/world, src/ui/online):
//   net.self = async () => World      who this player is: asked for once, when he goes online for the first time       net.world = World      from now on this one. Another person than before: the lines are made anew as soon as no game needs them
//   net.publish(what, data) -> Promise({ ok, why, id })      something that has to stay: a result, a profile, an alliance ... (World.make, Board.publish). why = 'offline' | 'refused' | 'quiet', or what World.make has against it
//   net.go('eu-2') -> is there such a hall?      net.hall.name      net.visit('front' | 'hall' | true | false)      what is open on this page: that is what the others see, and what is read from the boards
//   net.boards = [{ host, on, ms, why }], event 'boards'      net.ways = { [id of a guest]: 'direct' | 'boards' | 'slow' | 'gone' }, event 'ways': how everybody in the game is reached by the page of its host      net.most = so many people can be in one battle
import { LOADING, Net, SILENT, slot } from './client.js';
import { Hub, order } from './hub.js';
import { Air } from './stream.js';
import { Pool } from './pool.js';
import { LINKS, PAGE_KIT, chain, print, proof, word } from './secret.js';
import { MAX, SYS, clean } from './wire.js';
import { isPeer, keyOf as longKey } from './board.js';
import { Ring } from './ring.js';
import { bound, deed, lawful, names } from './deed.js';
import { wakeful } from './clock.js';
import { Keys } from './keys.js';
import { World } from '../world/world.js';
import { birth } from '../world/profile.js';
import { mapHash } from '../world/maps.js';
// Who somebody is as long as no page has said it: a new person every time
const nobody = async () => { const keys = new Keys(), W = new World({ keys }); birth(keys.me, { now: Date.now() / 1000 }).then(born => W.setMe({ born })).catch(e => console.warn('birth', e)); return W; };
// The list of battles this browser is in: all its tabs write into it, one that is closed is found again by the next one
const drawer = (k, v) => { for (const s of ['localStorage', 'sessionStorage']) try { const S = globalThis[s]; if (!S) continue; if (v !== undefined) { S.setItem(k, v); return v; } const o = S.getItem(k); if (o !== null) return o; } catch { /* storage is switched off */ } return v; };
export const TOPIC = 'play', LIMIT = 4096, DOES = ['here', 'search', 'lobby', 'battle', 'here'];
const HOME = { shy: 40e3, perIp: 99, roomsPerIp: 9, rooms: 3, clients: 64 /* forty who fight, eight who look on, and some who are only told that it is full */ }, PHASE = ['open', 'running', 'away'], BATTLE = 'openfilade.battle', MUTE = 'openfilade.mute', RATE = .034, BURST = 40, MESH = 6, DEAF = 5000, size = o => new TextEncoder().encode(JSON.stringify(o)).length, bare = v => String(v).split('+')[0];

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
    for (const [id, k] of this.known) if (!here.has(id) && (this.room.left?.has(id) /* he has said goodbye */ || now - k.at > 2500 && now - this.back > 4000)) { this.known.delete(id); other = true; for (const a of this.airs) for (const L of [...a.lanes.values()]) if (L.peer === id) { L.gone = true; L.fail(1006); } }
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

// On the notice boards everybody signs with his key, so the line itself says which one it is
const pubOf = p => isPeer(p) ? keyOf(p) : '';
// --- the door of a hub in this page: who calls says who he is. If that was somebody else before, he has to prove it (secret.js, chain). A page numbers its calls (n): the first word of an old one may arrive after the new one stands, and then it must not take its place -----
export class Post {
  constructor(space, sign, hub) { this.space = space; this.hub = hub; this.keys = new Map(); this.mem = new Map(); this.air = space.open(sign, true); this.air.onlane = L => this.door(L); }
  door(L) {
    let id = '', K = null; const later = [], enter = () => { K.peer = L.peer; L.who = id; L.pub = pubOf(L.peer); if (!this.mem.has(L.peer)) this.mem.set(L.peer, {}); L.mem = this.mem.get(L.peer); L.onmessage = null; this.hub.add(L, 'room'); for (const m of later) L.onmessage?.(m); };
    L.onmessage = m => {
      if (!id) { if (m.t !== 'open' || !/^[\w-]{12}$/.test(m.id) || typeof m.k !== 'string' || m.k.length > 40) { L.close(1008); return; } id = m.id; K = this.keys.get(id); if (!K) this.keys.set(id, K = { k: m.k, peer: L.peer }); if (K.peer === L.peer) { if (m.n < K.n) { L.close(1000); return; } K.n = m.n; enter(); } else L.send(JSON.stringify(K.own ? { t: 'busy', own: 1 } : { t: 'prove', k: K.k })); return; } // the host himself in a second tab: there he is somebody else
      if (m.t !== 'proof') { if (later.length < 8) later.push(m); return; } if (typeof m.s === 'string' && print('link' + m.s, 24) === K.k) { K.k = m.s; K.n = undefined; enter(); } else L.close(1008);
    };
  }
  stop() { this.space.close(this.air); }
}
// The line of a guest to such a hub. For client.js it looks like a WebSocket
let calls = Date.now(); // every call has a higher number than the one before, also after the page has been loaded anew
class Call {
  constructor(space, { peer, sign }, id, secret) {
    this.readyState = 0; this.space = space; const L = this.lane = (this.air = space.open(sign)).lane(word(4), peer); L.max = 1 << 20; L.send(JSON.stringify({ t: 'open', id, k: chain(secret, 0), n: ++calls })); L.onclose = () => this.end();
    L.onmessage = m => { if (m.t !== 'prove') { this.onmessage?.({ data: m }); return; } for (let k = 1; k <= LINKS; k++) if (chain(secret, k - 1) === m.k) { L.send(JSON.stringify({ t: 'proof', s: chain(secret, k) })); return; } L.close(); }; queueMicrotask(() => { if (this.readyState) return; this.readyState = 1; this.onopen?.({}); });
  }
  send(m) { this.lane.send(m); }
  flush() { this.air.flush(); }
  ping() { this.lane.ping(); }
  close() { if (this.readyState > 1) return; this.readyState = 3; this.lane.onclose = null; this.lane.close(); SYS.later(() => this.space.close(this.air), 3300); }
  end() { if (this.readyState > 1) return; this.readyState = 3; SYS.later(() => this.space.close(this.air), 400); this.onclose?.({}); }
}
// The host sits beside his hub: two ends that hand over everything directly
export function inside(hub, id, pub = '') {
  const S = { readyState: 0, send(m) { if (S.readyState === 1) queueMicrotask(() => C.onmessage?.(m)); }, close() { if (S.readyState > 1) return; S.readyState = 3; queueMicrotask(() => C.gone(1000)); } }, C = { who: id, pub, local: true, rtt: 0, waiting: 0, max: 0, open: true, onmessage: null, onclose: null, get seen() { return SYS.now(); }, set seen(t) { void t; }, ping() {}, send(m) { queueMicrotask(() => { if (S.readyState === 1) S.onmessage?.({ data: m }); }); }, write(m) { C.send(m); }, close() { C.kill(); }, kill() { C.gone(1006); queueMicrotask(() => { if (S.readyState > 1) return; S.readyState = 3; S.onclose?.({}); }); }, gone(k) { if (!C.open) return; C.open = false; C.onclose?.(k); } };
  queueMicrotask(() => { hub.add(C, 'here'); if (S.readyState) return; S.readyState = 1; S.onopen?.({}); }); return S;
}

// A hub in this page with everything that belongs to it.   w = the word this game is known by as long as it lasts (ids are made from it), sign = the call sign of this post, epoch = how often it has changed its place
class Nest {
  constructor(net, w, epoch = 0, deeds = []) { this.net = net; this.w = w; this.sign = word(5); this.epoch = epoch; this.deeds = deeds; this.named = ''; this.namedT = -1e9; this.hub = new Hub({ version: net.version, kit: PAGE_KIT, limits: net.free ? { ...HOME, secret: 8 } : HOME, /* a private game hangs on public boards, sealed with its code: all codes of eight letters cost a fast graphics card a week */ log: s => net.log?.(s), clock: () => net.time }); this.hub.onlist = () => net.advertise(); this.post = new Post(net.space, this.sign, this.hub); this.post.keys.set(net.idFor(w), { k: chain(net.secret(w), 0), peer: net.space.me, own: true });
    this.hub.cut = () => !net.space?.sure; this.hub.men = (R, i) => net.men(this, i); this.hub.extra = id => { const K = this.post.keys.get(id); return K ? { p: K.peer, q: K.k, ...(net.free ? { key: pubOf(K.peer), w: K.own ? '' : net.space?.room.how?.(K.peer) || '' } : {}) } : null; }; // where everybody is and how he proves himself: whoever has to go on with this hub needs it
    // Only for people who are known, or only for the alliance of the host: the line has proved who somebody is
    if (net.free) this.hub.may = (R, c) => { const W = net.space?.room.W, k = c.conn.pub; if (!W || !k) return ''; if (W.no?.has(k)) return 'blocked'; /* the gate throws away what he says over the boards, but his old line to this page may still stand */ if (net.ring.invited(k)) return ''; return R.lock === 'known' && !W.trust(k) && !W.own.friends.has(k) ? 'known' : R.lock === 'alliance' && !W.myAlly?.since.has(k) ? 'ally' : ''; }; }
  get room() { return this.hub.rooms.values().next().value || null; }
  // Who belongs to this game: those who fight or look on, before that those in the lobby
  get folk() { const R = this.room; return R ? [...(R.battle ? R.battle.M : R.guests).values()] : []; }
  // How many of them, whoever plays in this page too, have been heard here in the last ms
  with(ms) { const now = SYS.now(); let n = 0; for (const g of this.folk) if (g.c && (g.c.conn.local || now - g.c.conn.seen < ms)) n++; return n; }
  // Everybody who is in the game gets it in writing that he may go on with it (deed.js). Not for every single step while many come in
  title(now) {
    const R = this.room, K = this.net.space?.room.keys; if (!R || !K || !this.net.free || now - this.namedT < 2500) return; const L = [...new Set(this.folk.map(g => this.post.keys.get(g.id)?.peer).filter(p => p && keyOf(p) !== K.me).map(keyOf))].sort(), s = L.join(); if (s === this.named) return; this.named = s; this.namedT = now;
    R.deeds = !L.length || this.deeds.length && L.every(k => names(this.deeds.at(-1), k)) ? this.deeds : [...this.deeds, deed(K, this.w, L)]; const b = JSON.stringify({ t: 'deeds', L: R.deeds }); for (const c of this.hub.present(R)) c.sendText(b);
  }
  // One letter for each thing, src/world/world.js reads it too: n name, m mode, c code of the map and M what the map is like, y seats of each side, k [taken, all, generals, while it runs: armies to take over on each side], p phase, l lock, o in the list, f sector of the front, g armies, t since when, r its code (a private one keeps that to itself)
  // A home-made map has a number that says it all (src/world/maps.js). It takes up to 40 ms to work out, and every change of the setup brings a new object with the same map
  get ground() { const G = this.room.setup.map, { type, theme, time, size, seed } = G; if (!G.edits) return { type, theme, time, size, seed }; const s = JSON.stringify(G); if (this.home?.[0] !== s) this.home = [s, mapHash(G)]; return this.home[1] ? { own: this.home[1], name: G.edits.name } : { type, theme, time, size, seed }; }
  advert() { const R = this.room; if (!R) return null; const e = this.hub.entry(R); return { s: this.sign, w: this.w, e: this.epoch, v: e.version, n: e.name, m: e.mode, c: e.map, ...(this.net.free ? { M: this.ground, y: e.lay, t: e.since, ...(e.front >= 0 ? { f: e.front } : {}), ...(e.arms.length ? { g: e.arms } : {}) } : {}), k: [e.taken, e.seats, e.bots, ...e.left], ...(R.battle ? { u: this.with(1e9) } : {}), ...(this.deeds.length ? { d: this.deeds } : {}), p: PHASE.indexOf(e.phase), l: e.for || (e.lock ? 'pass' : 0), o: R.open ? 1 : 0, r: this.net.free && R.open ? R.code : R.id, x: print(R.code + this.w, 8) }; } // u = so many people are connected to this hub in a battle, d = the deeds that lead from the opener to this page
  stop() { this.hub.close(); this.post.stop(); }
}
// The public key of a page, 64 letters. Asked very often, for every game somebody shows
const known = new Map(), keyOf = p => { let k = known.get(p); if (k === undefined) { known.set(p, k = isPeer(p) ? longKey(p) : ''); if (known.size > 3000) known.delete(known.keys().next().value); } return k; };
const num = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, str = (s, n) => typeof s === 'string' && s.length <= n;
// An advert somebody shows, checked: anybody can show anything
function read(o, peer) { if (!o || !str(o.s, 8) || !str(o.w, 12) || !str(o.v, 40) || !str(o.m, 12) || !str(o.c, 24) || !str(o.r, 12) || !str(o.x, 12) || !Array.isArray(o.k) || !o.k.every(v => num(v, 0, 40)) || !num(o.p, 0, 2) || !num(o.e, 0, 999)) return null; return { peer, sign: o.s, w: o.w, epoch: o.e, version: clean(o.v, 40), name: clean(o.n, MAX.name) || '?', mode: o.m, map: clean(o.c, 24), taken: o.k[0], seats: o.k[1], bots: o.k[2] || 0, left: o.k.slice(3, 7), with: num(o.u, 0, 99) ? o.u : 0, phase: PHASE[o.p], lock: !o.l ? '' : str(o.l, 8) ? o.l : 'pass', open: !!o.o, room: o.r, x: o.x, front: num(o.f, 0, 999) ? o.f : -1, deeds: Array.isArray(o.d) ? o.d : [] }; }

export class RoomNet extends Net {
  constructor({ use, keep, self = nobody, way = 'room', ...o } = {}) { super({ ...o, where: 'room', socket: Space }); this.way = way; this.free = way === 'free'; this.self = self; this.W = null; this.most = way === 'free' ? 40 : 8; this.wish = null; /* the game this page would like to get into: a new wish ends the one before */ this.slow = ''; /* and what that is waiting for: '' | 'seek' nobody shows it (yet) | 'host' his page does not answer */ this.ways = {}; this.votes = new Map(); this.wakeT = 0; this.deeds = []; this.dumb = null; this.silent = new Map(); this.boards = []; this.paths = this.points = '{}'; this.warT = -1e12; this.ring = this.free ? new Ring(this) : null; if (this.free) globalThis.addEventListener?.('pagehide', () => this.space?.room.bye?.()); this.use = use || (() => globalThis.claude.use('room')); this.keep = keep || { get: k => drawer(k), set: (k, v) => { drawer(k, v); } }; this.space = null; this.nests = []; this.target = null; this.pool = null; this.again = false; this.listed = ''; this.renew(); wakeful(); }
  // Seconds since 1970. The boards want to know them exactly, so there the web server has been asked
  // A battle may go on without the boards: then the last answer still holds
  get time() { this.skew = this.space?.room.board?.skew ?? this.skew ?? 0; return (SYS.now() + this.skew) / 1000; }
  idFor(w) { return print(this.key + '\n' + w, 12); }
  secret(w) { return print(this.key + '|' + w, 32); }
  // The word of the next game of this page: the pages of the lobby want to know who we are before it is opened
  // On the free web page it is tied to our key, so that nobody else can show it (deed.js)
  renew() { const me = this.free && this.space?.me; this.own = me && isPeer(me) ? bound(keyOf(me)) : word(6); this.id = this.idFor(this.own); }
  // What leads into the game of this page and into no other: its code, and the word of the game. Two games may have the same short code
  get ref() { const R = this.room, w = this.target?.w; return !R ? '' : w?.length === 12 ? R.code + '.' + w : R.code; }
  set(line, why = '') { if (this.line !== line) this.trace(`line ${line} ${why}`); this.line = line; }
  mark(state, why = '') { if (this.state === state && this.why === why) return; this.trace(`${state} ${why}`); this.state = state; this.why = why; this.tell('state'); }

  // --- who this player is, and what he says to the world -------------------------------------------------------------------
  get world() { return this.W; }
  set world(W) { if (!W || W === this.W) return; this.W = W; this.other(); }
  other() { const R = this.space?.room, W = this.W; if (!R?.world || !W || R.W === W) return; if (R.W.id === W.id) { R.world(W); return; } if (this.target || this.pool || this.nests.length || this.session && !this.session.solo) return; this.trace('another person'); this.shut(); this.connect(); }
  async publish(what, data) {
    if (!this.free || !await this.within(20e3)) return { ok: false, why: 'offline', id: '' }; const R = this.space?.room; let e = null; try { await R.birth(); e = await R.W.make(what, data, R.time); } catch (x) { return { ok: false, why: String(x?.message || x), id: '' }; } const r = await R.publish(e); this.trace(`${what}: ${r.ok ? 'on ' + r.n + ' boards' : r.why}`); return { ok: r.ok, why: r.why, id: e.id };
  }
  go(hall) { const R = this.space?.room; if (!this.free) return false; if (R) { const y = R.go(hall); if (y) this.place = hall; return y; } this.place = hall; return true; }

  // --- into the room --------------------------------------------------------------------------------------------------
  connect() {
    return this.entering ||= (async () => {
      this.mark('connecting'); let room = null; try { if (this.free) this.W ||= await this.self(); room = await this.use({ trace: s => this.trace(s), world: this.W }); } catch (e) { if (!this.quiet) console.warn('room', e); } if (!room) { this.entering = null; this.mark('failed', this.free ? 'meet' : 'room'); return false; }
      const S = this.space = new Space(room, { onchange: () => this.look(), onstate: up => this.cut(!up), onend: () => { this.entering = null; this.space = null; this.mark('failed', 'room'); } }); this.since = this.busyT = SYS.now(); while (!S.up && !S.dead) await new Promise(r => SYS.later(r, 100)); if (S.dead) return false; S.look(); if (this.free) { room.onTalk = () => this.tell('hall'); room.onLines = () => this.lines(); room.onring = (p, k, m) => this.ring.got(p, k, m); room.onalarm = (p, w) => { if (w === this.target?.w) this.votes.set(p, SYS.now()); }; if (this.quietHall) room.hush(true); if (this.place) room.go(this.place); this.tell('hall'); this.lines(); if (!this.target) this.renew(); } this.mark('on'); this.tick(); return true;
    })();
  }
  // One person is called into the game of this page, or this page into the game of somebody else: ring.js says it all
  call(who, o) { return this.ring ? this.ring.call(who, o) : super.call(); }
  reply(id, a) { return this.ring?.reply(id, a) || null; }
  get calls() { return this.ring?.open || []; }
  // Early and without a word: whoever opens the page of the games finds them there already. On the free web page nothing is contacted before somebody asks for other people
  warm() { if (this.state === 'off' && !this.free) this.connect(); }
  // The talk in the hall, only where everybody meets (free.js): null | { name, lines: [{ id, at, key, name, text, own }], off }. speak(text) -> Promise of '' or why not ('empty' 'fast' 'server'). Whom this page has muted is not heard any more, on any day
  get hall() { const R = this.space?.room; return R?.say ? { name: R.hall, lines: R.talk.filter(l => !this.muted.includes(l.key)), off: !!R.deaf } : null; }
  async speak(text) { const R = this.space?.room; return R?.say ? R.say(text) : 'server'; }
  get muted() { if (!this.mutes) { try { this.mutes = JSON.parse(this.keep.get(MUTE) || '[]'); } catch { /* not ours */ } if (!Array.isArray(this.mutes)) this.mutes = []; } return this.mutes; }
  mute(key) { this.mutes = [...this.muted.filter(k => k !== key), key].slice(-300); this.keep.set(MUTE, JSON.stringify(this.mutes)); this.tell('hall'); }
  hush(on) { this.quietHall = on; this.space?.room.hush?.(on); }
  // Nobody plays with others any more: the free room is closed a while after its page
  sleep() { if (!this.free || !this.space) return; const now = SYS.now(); if (this.looks || this.target || this.room || this.quick || this.pool || this.nests.length || this.ring.busy || this.session && !this.session.solo) { this.busyT = now; return; } if (this.space.room.busy) { this.busyT = Math.max(this.busyT, now - 30e3); return; } if (now - this.busyT < 50e3) return; this.shut(); }
  shut() { const S = this.space; if (!S) return; this.ring?.stop(); this.space = null; this.entering = null; this.greeted = this.said = undefined; SYS.stop(this.clock); S.stop(); this.games = []; this.folk = []; this.people = 0; this.listed = ''; this.lines(); this.mark('off'); this.tell('games'); }
  // Which boards answer, and how the page of the host reaches everybody who is in the same game
  lines() {
    if (!this.free) return; const R = this.space?.room, B = R ? R.board.points.filter(p => p.state !== 'off' || p.why).map(p => ({ host: p.host, on: p.on, ms: Math.round(p.lag), why: p.on ? '' : String(p.why).slice(0, 80) })) : [], b = JSON.stringify(B.map(p => [p.host, p.on, p.why])), W = {}, G = this.room, T = this.target;
    if (R && T && G) for (const g of G.guests) { if (g.id === this.id) continue; const w = T.nest ? R.how(g.p) : g.p === this.post?.peer ? R.how(g.p) : g.w || (this.space.has(g.p) ? 'boards' : ''); W[g.id] = g.state === 'lost' || !w ? 'gone' : w === 'direct' && g.ping > 600 ? 'slow' : w; } const w = JSON.stringify(W); this.boards = B; if (b !== this.points) { this.points = b; this.tell('boards'); } if (w !== this.paths) { this.paths = w; this.ways = W; this.tell('ways'); }
  }
  // What this page is needed for just now: it reads no more from the boards than that. The results of the others matter to whoever looks at the front, or has just fought
  needs() { const R = this.space?.room, S = this.session, now = SYS.now(); if (!R?.show) return; const play = !!S && !S.solo && !S.ended; if (play) this.warT = now + 300e3; R.show({ war: this.looks === 'front' || now < this.warT, play, all: !!this.watch }); }
  // Who plays with this page, so that the room makes lines to them: all who are let into the same game. And where the game is, in case it moves on to another page
  // On the way into a game the line to its host is made while the hub is still being asked, and in a quick match as soon as two have said yes: so it stands when the battle begins
  near() { const R = this.space?.room; if (!R?.near) return; const S = new Set(), G = this.room?.guests || [], T = this.target, q = this.quick, add = p => { if (p && p !== this.space.me) S.add(p); }; let soon = null; if (T && G.length) { const N = this.room, all = G.length <= MESH || !!T.nest || !!N.heirs?.includes(this.id); for (const g of G) if (all || g.id === N.host || N.heirs?.includes(g.id)) add(g.p); add(this.post?.peer); if (T.nest) soon = S; } else if (T && q) { if (q.players.some(p => p.id === this.id && p.yes)) for (const p of q.players) if (p.yes) add(p.p); if (T.nest) soon = S; } else if (T && !T.nest && !this.pool) { add(this.post?.peer); soon = S; } for (const n of this.nests) if (n !== T?.nest) for (const g of n.folk) add(n.post.keys.get(g.id)?.peer); /* a battle whose host has left it: the hub is still in here, and without lines all of it would go over the boards */ R.near(S, soon); if (T) R.seek('game', { w: T.w, code: this.room?.code }, 20e3); R.codes(new Map(this.nests.filter(n => n.room).map(n => [n.w, n.room.code]))); }
  // This page is cut off from the room, or in there again. A hub in here makes no turns meanwhile: nobody would hear them
  cut(off) { this.mark(off ? 'connecting' : 'on'); const S = this.session; if (this.target?.nest && S && !S.solo) S.offline = off; }
  // A line from browser to browser says by itself when the other browser has gone. As long as it stands his page is only busy
  // The page of a host who has just let somebody in may stand still for half a minute on a slow computer: while it still shows the game it only has to be waited for
  get patience() { return this.loading ? LOADING : this.space?.room.how?.(this.post?.peer) === 'direct' ? SILENT * 2 : this.free && SYS.now() - this.postT < 60e3 ? 45e3 : SILENT; }
  get respite() { return this.free && !this.room && !this.session && !this.quick ? 40e3 : SILENT; }
  within(ms) { if (this.free) ms = Math.max(ms, 15e3); return Promise.race([this.connect(), new Promise(r => SYS.later(() => r(false), ms))]); }
  // The same for whoever wants to speak to the others: nobody listens to somebody who has not been born yet. That takes a second or two, on a slow computer a minute, and only once in a life: he waits as long as it takes, and then goes on by himself
  async born(ms, still) { if (!await this.within(ms)) return false; if (!this.free) return true; const R = this.space?.room; try { await R.birth(still); return this.space?.room === R; } catch { return false; } }
  // on = the page of the games is open here, 'front' = the map of the war
  visit(on) { this.looks = on; this.greet(); this.needs(); }
  greet() { if (!this.space?.up) return; const S = this.session, d = S && !S.solo && !S.ended ? 3 : this.room ? 2 : this.quick ? 1 : this.looks === 'front' ? 4 : this.looks ? 0 : -1, n = d < 0 ? null : [this.me.name, d], s = JSON.stringify(n); if (s === this.greeted) return; this.greeted = s; this.space.set({ n }); }
  tick() { if (this.gone) return; const now = SYS.now(); if (now - (this.tickT ?? now) > 1600) this.wakeT = now; this.tickT = now; this.clock = SYS.later(() => this.tick(), 1000); this.clock?.unref?.(); if (this.loading) this.space?.room.calm?.(5000); if (this.free) { this.other(); this.needs(); this.lines(); for (const n of this.nests) n.title?.(now); } this.look(); this.eager(); this.prune(); this.greet(); this.near(); this.ring?.tick(now); const S = this.session; if (S && !S.solo && S.live && !S.ended && SYS.now() - (this.noted || 0) > 15e3) this.note(); this.sleep(); }
  close() { this.gone = true; SYS.stop(this.clock); this.pool?.stop(); super.close(); for (const n of this.nests.splice(0)) n.stop(); this.space?.stop(); this.space = null; }

  // --- the games of the others ----------------------------------------------------------------------------------------
  *all() { if (this.space) for (const k of this.space.known.values()) if (Array.isArray(k.of)) for (const o of k.of.slice(0, 4)) { const A = read(o, k.peer); if (A) yield A; } }
  // Where a game is now: after its host has gone it may have moved on to another page. Two pages may both go on with it, if they could not hear each other: for somebody outside the one counts where more people are.
  // In a game this page is in itself only those count who are in it too, a stranger could show any advert. And it stays where it is as long as it hears something from there (listen)
  best(w) {
    const T = this.target, G = T?.w === w && this.room; if (!G) return this.fair(w).get(w) || null; const own = new Set([...G.guests.map(g => g.p), this.post?.peer]), P = !T.nest ? this.post?.sign : ''; let b = null; const v = A => [A.sign === P ? 1 : 0, A.epoch, A.with], more = (a, b) => { const x = v(a), y = v(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return a.sign < b.sign; };
    for (const A of this.all()) if (A.w === w && own.has(A.peer) && !this.mute_(A.sign) && (!b || more(A, b))) b = A; return b;
  }
  // The same for all games this page is not in, w -> the notice that counts. Whoever shows one has to prove that the game is his; those of another version nobody can join, they are only shown. Of several the one who had it first counts, as long as he answers:
  // somebody who plays along could say as well that he goes on with it. Only after him the one where more people are
  fair(w) {
    const M = new Map(), now = SYS.now(), v = A => { const own = A.version === this.version, n = !this.free || !own ? 0 : lawful(A.w, keyOf(A.peer), A.deeds); return n < 0 ? null : [own ? 1 : 0, this.silent.get(A.sign) > now ? 0 : 1, this.free ? -n : 0, A.with, A.epoch]; };
    for (const A of this.all()) { if (w && A.w !== w) continue; const x = v(A), o = M.get(A.w); if (!x) continue; let d = 0; if (o) for (let i = 0; i < 5 && !d; i++) d = x[i] - o.x[i]; if (!o || d > 0 || !d && A.sign < o.A.sign) M.set(A.w, { x, A }); } for (const [k, o] of M) M.set(k, o.A); return M;
  }
  // id = the word of a game (the list), a code, or both with a dot between them (a link). Two games may have the same code: then those of friends and of people who are known come first, and if that does not help all of them are given back
  seek(id) {
    const s = String(id).trim(), [c, w] = s.split('.'), code = c.toUpperCase(), L = [...this.fair().values()].filter(A => w ? A.w === w : A.w === s || A.sign === s || A.x === print(code + A.w, 8)); if (L.length < 2 || !this.free) return L.slice(0, 1); const W = this.space.room.W, v = A => { const k = keyOf(A.peer); return W.own.friends.has(k) ? 9 : +W.trust(k) || 0; }, top = Math.max(...L.map(v)); return L.filter(A => v(A) === top);
  }
  look() {
    if (!this.space) return; const L = [], h = (this.watch || '').toLowerCase(), own = this.nests.map(n => n.w); let N = this.newest; for (const A of this.fair().values()) { if (order(A.version, N || this.version) > 0 && /^\d/.test(this.version)) N = bare(A.version); if (!A.open || own.includes(A.w) || h && !A.name.toLowerCase().startsWith(h)) continue; L.push({ id: A.w, name: A.name, mode: A.mode, map: A.map, taken: A.taken, seats: A.seats, bots: A.bots, left: A.left, phase: A.phase, lock: A.lock, version: A.version, ping: 0 }); }
    this.people = this.space.room.people ?? this.space.known.size; const folk = []; for (const { n } of this.space.known.values()) if (Array.isArray(n) && num(n[1], 0, DOES.length - 1) && typeof n[0] === 'string') folk.push({ name: clean(n[0], MAX.name) || '?', does: DOES[n[1]] });
    const s = JSON.stringify([L, N, this.people, folk]); if (s !== this.listed) { this.listed = s; this.games = L; this.newest = N; this.folk = folk; this.tell('games'); } this.missed(); this.pool?.tick(); this.listen(SYS.now()); this.moved(); this.orphan();
  }
  list({ host = '' } = {}) { this.watch = clean(host, MAX.name); this.look(); }
  // to = people who have to know it at once and will have no line to this page any more after that
  advertise(to) { if (!this.space) return; const L = this.nests.map(n => n.advert()).filter(Boolean), s = JSON.stringify(L); if (s !== this.said) { this.said = s; this.space.set({ of: L.length ? L : null }); } if (to) this.space.room.tells?.(to); this.near(); }
  prune() { for (const n of this.nests.slice()) if (!n.room && this.target?.nest !== n && !n.waits) { this.nests.splice(this.nests.indexOf(n), 1); n.stop(); } this.advertise(); }

  // --- the line of this page to the hub of its game ---------------------------------------------------------------------
  plug() { const T = this.target; if (!T || !this.space) throw new Error('no game'); this.id = this.idFor(T.w); if (T.nest) { this.post = T.nest; return inside(T.nest.hub, this.id, pubOf(this.space.me)); } const A = T.sign ? T : this.best(T.w); if (!A) throw new Error('the game is not here'); if (this.post?.sign !== A.sign) this.postT = SYS.now(); this.post = A; this.near(); this.space.room.call?.(A.peer); return new Call(this.space, A, this.id, this.secret(T.w)); }
  hello(at) { const m = super.hello(at); if (this.again && this.told?.code) m.in = this.told.code; delete m.key; if (this.free) m.u = [Math.round(this.time * 10) / 10, this.space?.room.board?.sure ? 1 : 0]; /* what time it is here, and whether a web server has said so */ if (m.at) m.at.s = this.session.sign; return m; } // everybody would hear it. The line itself has proved who we are
  // The door of a game: its number, and the word if it has one
  async knock(id, pass, o) { let r = await super.join(id, '', o); if (r.why === 'server' && this.target && await this.dial()) r = await super.join(id, '', o); if (r.why === 'pass' && pass && r.lock) r = await this.ask({ t: 'join', id, name: this.me.name, ...(o?.look ? { look: 1 } : {}), ...(o?.side >= 0 ? { side: o.side } : {}), proof: proof(String(pass).slice(0, 40), r.lock, this.id) }); return r; }
  // He was in this lobby and believes that he still is, but the hub does not know him: it runs in another page now, or he was away too long. He goes in again by himself
  async anew(R) { this.trace('goes into the lobby again'); const r = await this.knock(this.post.room, this.pw); if (r.ok || this.room !== R) return; this.trace('is not let in: ' + r.why); this.room = null; this.tell('left', { why: 'lost' }); this.part(); }
  // Out of the game this page is in. What was said last still arrives: the lines close by themselves after a moment
  part() { const T = this.target; this.wanted = this.again = false; SYS.stop(this.timer); SYS.stop(this.pulse); const s = this.sock; this.sock = null; this.set('off'); this.until = 0; this.target = null; for (const f of [...this.asks.values()]) f({ ok: false, why: 'gone' }); this.upOk?.(false); try { s?.close(); } catch { /* closed already */ } if (T?.nest) { T.nest.waits = true; SYS.later(() => { T.nest.waits = false; this.prune(); }, 1500); } this.renew(); }
  // How much is left of the army of a general, as the world of this page has it: nobody is given one that is beaten
  men(N, i) {
    const S = this.session, w = this.target?.nest === N && S && !S.solo && S.w, now = SYS.now(); if (!w?.squads) return 1; if (this.menOf?.w === w && now - this.menOf.t < 1000) return this.menOf.L[i] || 0; const L = w.players.map(() => 0); for (const q of w.squads) if (!q.gone) L[q.pl] += q.men.length; for (const v of w.veh) if (!v.dead) L[v.pl] += 3; for (const s of w.str) if (!s.gone && s.def.base) L[s.pl]++;
    for (const P of w.players) if (P.out || w.teams[P.team]?.out) L[P.i] = 0; /* beaten or has given up: nobody can lead them any more */ this.menOf = { w, t: now, L }; return L[i] || 0;
  }
  nest(w = this.own, epoch = 0, deeds) { const n = new Nest(this, w, epoch, deeds); this.nests.push(n); this.target = { w, nest: n }; return n; }
  failed() { if (this.pool && !this.session) { this.sock = null; this.line = 'off'; for (const f of [...this.asks.values()]) f({ ok: false, why: 'server' }); this.upOk?.(false); this.pool.loose(); return; } super.failed(); }

  // Whoever has made the setup before this page was connected has another id in it
  async host(o) { this.wish = null; if (this.target) this.leave(); this.pool?.stop(); this.busyT = SYS.now(); if (!await this.within(12e3)) return { ok: false, why: 'server' }; /* a lobby in this page needs no board: whoever is new here may already set it up while his first work is still being done, after that the others see it */ if (this.free && this.own.length < 12) this.renew(); this.nest(); const own = o.setup?.teams?.flatMap(T => T.seats || []).filter(s => s.who === 'net') || []; if (own.length === 1 && own[0].id !== this.id) { o = { ...o, setup: structuredClone(o.setup) }; for (const T of o.setup.teams) for (const s of T.seats) if (s.who === 'net') s.id = this.id; } this.room = null; this.pw = o.pass || ''; if (!await this.dial()) { this.part(); return { ok: false, why: 'server' }; } const r = await super.host(o); if (r.ok) this.advertise(); else this.part(); return r; }
  // A new wish ends the one before ('else'). Right after coming in not everybody is seen yet; and whoever has just given his code to a friend may be new here himself: nobody sees his game before his pass is ready, so the friend goes on looking for a minute
  async join(id, pass = '', o = {}) { if (this.wish && this.target && !this.room && !this.session) this.part(); const my = this.wish = {}, r = await this.enter(id, pass, o, () => this.wish === my); if (this.wish !== my) return r.ok ? r : { ok: false, why: 'else' }; this.wish = null; this.lag(''); return r; }
  lag(s) { if (this.slow !== s) { this.slow = s; this.tell('slow'); } }
  async enter(id, pass, o, still) {
    this.busyT = SYS.now(); this.lag(''); if (!await this.born(12e3, still)) return { ok: false, why: 'server' }; let L = this.seek(id); const [code, w] = String(id).trim().split('.'), t = SYS.now(), until = Math.max(this.since + 6000, !this.free ? 0 : t + (/^\w{5}(\w{3})?$/.test(code) ? 60e3 : 7000));
    while (!L.length && SYS.now() < until) { this.busyT = SYS.now(); this.space.room.seek?.('join', { code, w }, 20e3); if (SYS.now() - t > 7000) this.lag('seek'); await new Promise(r => SYS.later(r, 200)); if (!still()) return { ok: false }; if (!this.space) return { ok: false, why: 'server' }; L = this.seek(id); } this.lag(''); if (!L.length) return { ok: false, why: 'gone' };
    if (L.length > 1) return { ok: false, why: 'two', who: L.map(A => A.name) }; let A = L[0]; const d = order(A.version, this.version); if (d || A.version !== this.version) return { ok: false, why: d > 0 ? 'newer' : d < 0 ? 'older' : 'other' }; const my = this.wish; if (this.target) this.leave(); this.wish = my; this.pool?.stop(); const slow = SYS.later(() => { if (still() && !this.room && !this.session) this.lag('host'); }, 8000);
    // If nobody answers there, perhaps somebody else goes on with the game already
    try {
      for (let n = 0; ; n++) { this.target = { w: A.w }; this.tries = 0; this.until = SYS.now() + (this.free ? n ? 20e3 : 45e3 : n ? 8e3 : 12e3); if (await this.reach()) break; if (!still()) return { ok: false }; this.silent.set(A.sign, SYS.now() + 90e3); this.part(); const B = this.space && n < 2 && this.fair(A.w).get(A.w); if (!B || B.sign === A.sign) return { ok: false, why: B || !this.free ? 'server' : 'gone' }; A = B; }
      const r = await this.knock(A.room, pass, o); if (!still()) return { ok: false }; if (!r.ok) this.part(); else this.pw = pass; return r;
    } finally { SYS.stop(slow); }
  }
  // Calls the page of the host. As long as it shows the game it is only busy; when it does not any more nobody waits for it
  async reach() { const T = this.target, up = this.dial(); if (!this.free) return up; let y; up.then(v => { y = v; }); for (let n = 0; y === undefined && this.target === T;) { await new Promise(r => SYS.later(r, 250)); if (y === undefined && this.target === T && (n = this.best(T.w) ? 0 : n + 1) > 16) return false; } return up; }
  leave() { this.wish = null; this.trace('leaves'); this.keen = null; this.note(null); super.leave(); if (this.target) this.part(); }
  // For whom does the battle wait when nothing comes: for the page of the host
  // The time that everybody will sign must be the right one. This page only knows better if a web server has told it; then such a battle is fought like any other, but it signs nothing, and says why
  timely(m) { const w = m.opt?.war, R = this.space?.room; if (this.free && w && !m.state && !m.again && R?.board?.sure && !(Math.abs(w.at - this.time) < 300)) { this.trace(`the clock of this battle is wrong by ${Math.round(w.at - this.time)} s`); m.opt.war = 0; this.tell('no', { why: 'clock', who: [this.room?.guests.find(g => g.id === this.room.host)?.name || ''] }); } }
  get carrier() { const p = this.target?.nest ? this.space?.me : this.post?.peer, g = p && this.room?.guests.find(g => g.p === p); return { id: g?.id || '', name: g?.name || '', key: this.free && p && p !== this.space?.me ? pubOf(p) : '' }; }
  make(m, from) { const S = super.make(m, from); S.hosts = () => { const C = this.carrier; return [C.id, C.name]; }; S.server = S.hosts()[1]; S.sign = this.post?.sign; S.opt = m.opt; return S; }
  // 'lost' = the hub keeps a seat for him in a battle. He has called because he wants to be in there: nobody has to ask him
  got(m) { if (Array.isArray(m.deeds)) this.deeds = m.deeds; if (m.t === 'deeds') { if (Array.isArray(m.L)) this.deeds = m.L; return; } if (m.t === 'lost' && this.target && !this.pool && (m.L || this.again)) { this.again = false; if (m.L) { this.trace('back into the battle'); this.send({ t: 'rejoin', code: m.L.code }); } else this.stray(); return; } if (this.pool?.got(m)) return; const R = this.room, S = this.session; if (m.t === 'hi' && !m.room && !m.battle && R && R.phase !== 'battle' && (!S || S.solo) && this.post?.room) { m.room = 1; this.anew(R); } super.got(m); if (m.t === 'left') { this.keen = null; this.part(); } if (m.t === 'hi' && m.battle === 1 && this.session) this.session.sign = this.post?.sign; }
  back() { this.note(null); return super.back(); }
  hear(m) { const r = super.hear(m); if (m.t === 'room') this.advertise(); else if (m.t === 'guests' || m.t === 'quick') this.near(); return r; }

  // --- the page of the host has gone ------------------------------------------------------------------------------------------
  // It is the page that carries the hub that counts, not the host by name: he may have left the battle and gone back to the menu, his page carries it on.
  // [For how many ms nothing has come from there, although in a battle something comes several times a second, for how many ms nothing by the direct line, if there has been one]. If this page stood still itself it has not read its post yet
  silence(now) {
    const S = this.session, R = this.room, L = this.sock?.lane; if (!S || S.solo || S.ended || !S.here || S.n1 <= S.first.n || R?.phase !== 'battle' || !L) { this.near_ = null; return [0, 0]; }
    const p = this.post?.peer, t = Math.max(L.seen, this.wakeT); if (this.near_?.id !== p) this.near_ = { id: p, t: Infinity }; const d = p && this.space.room.heardT?.(p); if (d) this.near_.t = d; return [now - t, Math.max(0, now - Math.max(this.near_.t, this.wakeT))];
  }
  // Perhaps only the own line is broken. So whoever hears nothing, or only by way of the boards, tells those he has a line to, and if half of them say the same the page of the host counts as gone after DEAF ms: the boards help one or two, they never carry half a battle. If there is nobody to ask only silence counts, and it takes twice as long
  listen(now) {
    const T = this.target, R = this.room, [s, far] = T && !T.nest && R ? this.silence(now) : [0, 0], q = Math.max(s, far); if (q < 2500) { this.deaf = false; if (this.sock && this.line === 'on' && this.post?.sign === this.dumb?.sign) this.dumb = null; return; } const O = R.guests.filter(g => g.id !== this.id && g.p !== this.post?.peer && this.space.room.how?.(g.p) === 'direct'); if (now - (this.votedT || 0) > 900) { this.votedT = now; this.space.room.alarm?.(O.map(g => g.p), T.w); }
    const was = this.deaf; this.deaf = (O.length ? q > DEAF : s > DEAF * 2) && O.filter(g => now - (this.votes.get(g.p) ?? -1e9) < 3500).length * 2 >= O.length; if (this.deaf) this.dumb = { sign: this.post?.sign, until: now + 20e3 }; /* whoever is on his way to another page must not fall back to this one in between */ if (this.deaf && !was) this.trace(`${s > DEAF ? 'nothing' : 'no line'} from the page of the host for ${Math.round(q / 1000)} s`);
  }
  mute_(sign) { return this.dumb?.sign === sign && SYS.now() < this.dumb.until; }
  // Who sits where: as the options say, and who has come since then
  owners(S) { const P = S.opt.teams.flatMap(q => q.players.map(p => p.net)); for (const [i, q] of S.sit) P[i] = q[0]; return P; }
  // Everybody has heard every turn, knows who is in the game and how each of them proves himself. So the first one of those who are left goes on with the hub, under the same code: first the heirs the hub has named, then who fights, in the order of the seats, then who looks on. If nothing happens for some seconds it is the turn of the next one
  orphan() {
    const T = this.target, S = this.session, R = this.room, now = SYS.now(); if (!T || T.nest || this.pool || !R || !this.post || !this.space?.up || S?.solo && !S.ended /* he goes on alone */ || this.again || this.best(T.w)) { if (T) T.gone = 0; return; } T.gone ||= now; if (S && !(S.here && S.w)) return;
    const B = S && R.phase === 'battle', P = B ? this.owners(S) : [], H = R.heirs || [], at = g => { const h = H.indexOf(g.id), i = P.indexOf(g.id); return h >= 0 ? h - 9 : i < 0 ? 99 : i; }, there = g => g.id === this.id || !!g.p && g.p !== this.post.peer && (B ? g.state === 'in' : g.state !== 'lost') && this.sees(g), L = R.guests.filter(there) /* all of them have to find the same order: after a battle some are in the lobby again while others still look at its end */.sort((a, b) => at(a) - at(b)), i = L.findIndex(g => g.id === this.id), late = R.phase === 'count' ? 8000 : 0; /* the battle is just beginning: his line may only be broken for a moment, and nobody wants to be back in the lobby */ if (i >= 0 && now - T.gone >= late + i * 3500 && !this.heir) { this.heir = true; this.inherit(L).catch(e => console.warn('takeover', e)).finally(() => { this.heir = false; }); }
  }
  // In a large game this page has no line to most of the others: of those it can only know that they have said goodbye
  sees(g) { const R = this.room, H = R.heirs || []; return R.guests.length <= MESH || H.includes(this.id) || H.includes(g.id) ? this.space.has(g.p) : !this.space.room.left?.has(g.p); }
  async inherit(here) {
    const T = this.target, S = this.session, R = this.room, old = this.post, pass = R.lock === 'pass' && this.pw ? await PAGE_KIT.lock(this.pw) : null; if (this.target !== T || this.session !== S) return; SYS.stop(this.timer); const s = this.sock; this.sock = null; try { s?.close(); } catch { /* closed already */ } if (S && !S.solo) S.offline = true;
    const N = this.nest(T.w, (old.epoch || 0) + 1, this.free && lawful(T.w, keyOf(this.space.me), this.deeds) > 0 ? this.deeds : []), me = { id: this.id, name: R.guests.find(g => g.id === this.id)?.name || this.me.name }; for (const g of R.guests) if (g.p && g.q && g.id !== this.id) N.post.keys.set(g.id, { k: g.q, peer: g.p }); let battle = null;
    if (S && !S.solo && R.phase === 'battle') { /* otherwise it is over, and what goes on is the lobby */ const away = new Map(S.w.players.map(p => [p.i, !!p.away])); for (const b of S.buf) for (const c of b.c) if (c.c === 'seat') away.set(c.p, !!(c.ai || c.share)); const P = this.owners(S); battle = { opt: S.opt, sat: S.sat, out: P.map((id, i) => !!away.get(i)), n: S.n1, zs: S.zs, log: S.past, first: S.first, line: [[S.sign, S.n1], [N.sign, 1e9]], over: S.ended, people: R.guests.map(g => ({ id: g.id, name: g.name, gone: away.get(P.indexOf(g.id)), away: g.id !== this.id && !(g.p && g.p !== old.peer && this.sees(g)) })) }; }
    N.hub.inherit({ me, room: { ...R, setup: structuredClone(R.setup) }, version: this.version, pass, battle, people: battle ? R.guests : here, said: this.handed.pack() }); this.advertise(); this.tries = 0; this.set('connecting'); this.open(); this.trace('goes on with the hub of this game'); this.log?.('goes on with the hub of ' + T.w);
  }
  // Another page goes on with a game this page knows: guests go there, and a host who was cut off for a while finds that he has been replaced
  // Who else says that he goes on with a game of this page? Only somebody who is in it can, and only if no more than half of all who are still there are connected to this page: as long as they are, nobody has had to take over, whatever he shows.
  // In a battle the one with fewer people gives way: it may be somebody who had only lost his own line. The page this one has just taken over from, because nothing came from there any more, does not count until the others have had time to come here
  rival(n) {
    const B = !!n.room?.battle, L = [...this.all()].filter(A => A.w === n.w && A.sign !== n.sign && !this.mute_(A.sign)), K = new Set([...n.post.keys.values()].map(k => k.peer)), my = n.with(B ? 4500 : 9000), says = new Set(L.map(A => A.peer)); if (!L.length || my * 2 > n.folk.filter(g => { const p = n.post.keys.get(g.id)?.peer; return g.c?.conn.local || p && (this.space.has(p) || says.has(p)); }).length) return null;
    for (const A of L) if (K.has(A.peer)) { const d = B ? A.with - my : 0; if (d > 0 || !d && (A.epoch > n.epoch || A.epoch === n.epoch && A.sign < n.sign)) return A; } return null;
  }
  // The page this one is connected to says itself that it does not go on with this game any more
  get quits() { const H = this.post && this.space.known.get(this.post.peer); return !!H && !(Array.isArray(H.of) && H.of.some(o => o?.s === this.post.sign)); }
  moved() { for (const n of this.nests.slice()) { const A = this.rival(n); if (!A) continue; const P = n.folk.map(g => n.post.keys.get(g.id)?.peer).filter(p => p && p !== this.space.me); this.trace(`another page goes on with this game, ${A.with} people are there`); this.nests.splice(this.nests.indexOf(n), 1); if (this.target?.nest === n) { this.target = { w: n.w }; if (this.session && !this.session.solo) this.session.offline = true; } n.stop(); this.advertise(P); } const T = this.target; if (T && !T.nest && this.line === 'connecting' && !this.sock && this.wanted && this.best(T.w)) { SYS.stop(this.timer); this.tries = 0; this.open(); } else if (T && !T.nest && this.sock && (this.deaf || this.quits)) { const A = this.best(T.w); if (A && A.sign !== this.post?.sign) this.cutOff('another page goes on with this game'); } }

  // --- a battle that goes on without this page: the seat is kept, a fresh page finds it by what the old one has written down ----------------
  begin(m) { this.timely(m); this.again = false; if (this.target && !this.target.nest) this.target = { w: this.target.w }; if (m.me >= 0 && this.keen?.w !== this.target?.w) this.keen = { w: this.target?.w, until: SYS.now() + 60e3, n: 0, next: 0 }; super.begin(m); this.pool?.stop(true); if (m.me >= 0) { this.told = { w: this.target?.w, code: m.code, mode: m.opt?.rules?.mode === 'front' ? 'front' : this.room?.setup?.mode || 'skirmish', map: this.room?.map || '' }; this.note(); } }
  // Every tab has a note of its own, with the word it proves itself by: a second tab of the same browser is somebody else in the game (see 'busy' in client.js), and the page that comes after it has to be the same one again
  notes() { let L = null; try { L = JSON.parse(this.keep.get(BATTLE) || 'null'); } catch { /* not ours */ } return (Array.isArray(L) ? L : L ? [L] : []).filter(B => B && typeof B.w === 'string' && SYS.now() - B.at < 900e3); }
  note(v = this.told) { this.noted = SYS.now(); const me = this.space?.me, o = v || this.told, L = this.notes().filter(B => !(B.p && B.p === me) && !(o && B.w === o.w && (B.k || this.key) === this.key)); if (v === null) this.told = null; else if (v) L.push({ ...v, p: me, k: this.key, at: SYS.now() }); this.keep.set(BATTLE, L.length ? JSON.stringify(L.slice(-6)) : ''); }
  missed() { let L = null; if (!this.session && !this.target && !this.pool) for (const B of this.notes().sort((a, b) => b.at - a.at)) { if (B.p && B.p !== this.space.me && this.space.known.has(B.p)) continue; /* another tab of this browser is still fighting there. Not has(): this page may just have stood still for two seconds, then nobody has been seen lately */ this.space.room.seek?.('lost', { w: B.w, code: B.code }, 20e3); const A = this.best(B.w); if (A && A.phase === 'running' && A.version === this.version) { L = { w: B.w, code: B.code, mode: B.mode, map: A.map || B.map, until: B.at + 900e3, k: B.k }; break; } } if (L?.w !== this.lost?.w || L?.k !== this.lost?.k) { this.lost = L; this.tell('lost'); } }
  // Who drops out before the first turn or in the first minute never wanted to: he goes back in by himself, as often as it takes
  eager() { const K = this.keen, S = this.session, now = SYS.now(); if (!K) return; if (S ? !S.solo && S.turn === S.first.n : this.target) K.until = Math.max(K.until, now + 60e3); if (now > K.until || K.n > 11) { this.keen = null; return; } if (S || this.target || this.lost?.w !== K.w || now < K.next) return; K.n++; K.next = now + 1000 * Math.min(5, K.n); this.trace('goes back in by itself'); this.rejoin(); }
  async rejoin() { const L = this.lost; if (!L) return; if (L.k && L.k !== this.key) { this.key = L.k; this.fixed = true; try { globalThis.sessionStorage?.setItem('openfilade.key', L.k); } catch { /* no storage */ } } this.told = { w: L.w, code: L.code, mode: L.mode, map: L.map }; this.lost = null; this.tell('lost'); const T = this.target = { w: L.w }; this.again = true; this.tries = 0; this.until = SYS.now() + (this.free ? 45e3 : 12e3); if (!await this.reach()) { if (this.target === T) this.stray(true); return; } SYS.later(() => { if (this.again && this.target === T) this.stray(true); }, this.free ? 30e3 : 9000); }
  // keep = the battle may still be there: the card comes back
  stray(keep) { this.trace('did not get in'); if (keep) this.told = null; else this.note(null); this.part(); this.tell('left', { why: 'lost' }); }
  forget() { const L = this.lost; if (L) this.keep.set(BATTLE, JSON.stringify(this.notes().filter(B => B.w !== L.w || B.k !== L.k))); this.lost = null; this.tell('lost'); }

  // --- quick match: everybody who is searching shows it, and the first one of a group that fits lets the hub run in his page (pool.js) ----------
  // Nobody would hear a newcomer: his search begins when his pass is ready
  find({ size, mode }) { this.wish = null; if (this.target) this.leave(); const q = this.quick = { phase: 'search', since: SYS.now(), until: 0, size, mode, looking: 1, players: [], map: '' }; this.tell('quick'); this.pool?.stop(true); this.pool = null; this.born(20e3, () => this.quick === q).then(ok => { if (this.quick !== q) return; if (ok) this.pool = new Pool(this, { size, mode }); else this.stop(); }); }
  stop() { const q = this.quick; if (q && this.line === 'on') this.send({ t: 'stop' }); this.quick = null; this.pool?.stop(); if (q) this.tell('quick'); }
  decline() { super.decline(); this.pool?.stop(); }
}
