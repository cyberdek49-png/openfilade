// A room for everybody who has the game open, free of charge and without a server of ours. It offers what the room of a published page offers (room.js, Space), so everything above it stays the same: list of games, who is here, quick match, lobby, talk, going on when the host leaves, coming back.
// With thousands of people nothing may cost everybody something for everybody. So there are different messages on the boards (board.js, kinds.js), and a page reads only those it needs:
//   lobby   a game that is open: the boards keep it, so a newcomer has the whole list at once. Written when something changes, and every RENEW ms (while its battle runs every RUNS ms). It hangs under its part of the world, and under a print of its code: a friend finds it with the code wherever he is. A private one hangs only there, sealed with the code
//   here    "I am here", every T seconds, and T says so itself: a hall hears one a second, however full it is
//   find    looking for a match: only those who search read and write it
//   line    what somebody says in the hall. The last LINES are kept by everybody as they were signed: a newcomer asks one of those who are there for them
//   word    for one person, sealed: how to make a line (link.js), what I show, are you still there        frame    the same for the battle, as long as there is no direct line
// As long as few people are online (World.small) everybody reads everything from all boards: all halls of all parts of the world are one hall. With more of them a page reads its own hall and the games of its own part, from two boards. How many there are everywhere it knows from a look at one board: LOOK ms long, when it comes in and every LOOKS ms after that. During a battle it reads nothing but its mail and what those say of themselves who fight along.
// Who is in one game with this page (near) gets everything at once and directly, whatever else is going on. Only these people get a line: a stranger never does, he would see its internet address.
// Who somebody is, whom nobody listens to, and everything that is kept (results, profiles, alliances) is the matter of the World (src/world/world.js): what comes in goes through W.judge, and when its signature was right through W.take. Whoever has not been born yet (profile.js) can read, but nobody would listen to him: what he has to say waits until then.
//   const R = await openFree({ world, points, socket, rtc, trace }) -> the room | null: no board answers. trace(text) = for the diary of the page (client.js)        R.on / onPeers / onConnection / connected / peers / presence        as in the room of a published page
//   R.fan(sign, post)    in place of one Air for all: everybody has one of his own     R.near(set of peers)     R.how(peer) -> 'direct' | 'boards' | ''     R.seek(name, { w, code }, ms) look for a game wherever it hangs     R.codes(map of w -> code) those of this page     R.tells(peers) what I show, to them at once     R.say(text) -> Promise of '' or why not     R.talk the lines of the hall, onTalk() a new one     R.calm(ms) those who play with this page may be silent so long now     R.bye() this page is closed     R.stop()
//   R.world(W) another World of the same person        R.go(hall) into another hall        R.show({ war, play, all }) what this page is needed for: the front is looked at, a battle runs, the games of all parts of the world are wanted        R.publish(event) -> Promise({ ok, why }) something that has to stay        R.onLines() a board or a line has come or gone
//   R.mail(peer or key, 'c' | 'd', {}) something of ring.js for this page alone, or for all pages this person has open, onring(peer, letter, {}) something came
//   R.alarm([peers], w) tells them that this page hears nothing from the host of the game w, onalarm(peer, w) somebody says so
// Over a line go frames as they are, or a letter and words: P what I show, B I go, H I hear nothing from the host. In a word: s for link.js, p what I show, q are you still there, a yes, l what has been said, L that, c and d for ring.js.
import { ALL, Board, NEED, RELAYS, keyOf, peerOf, posted } from './board.js';
import { Keys, able, lock, unlock } from './keys.js';
import { REGIONS, TAG, KIND, inWorld, region } from './kinds.js';
import { Lines } from './link.js';
import { Air } from './stream.js';
import { stretch, word } from './secret.js';
import { SYS, clean } from './wire.js';
import { foul } from './tame.js';
import { tagOf } from '../world/base.js';
import { World } from '../world/world.js';
import { cleanName } from '../world/names.js';
export const RENEW = 90e3, SHOWN = 125e3, KEEP = 240, RUNS = 480e3, RUN_KEEP = 1200, LINES = 50, LOOK = 8000, LOOKS = 900e3, WANT = 5000, ASK = 600e3, DOING = ['hall', 'search', 'lobby', 'battle', 'front'];
const bytes = new TextEncoder(), PEOPLE = 600, LOBBIES = 400, plain = o => !!o && typeof o === 'object' && !Array.isArray(o), parse = s => { if (typeof s !== 'string' || foul(s)) return null; try { const o = JSON.parse(s); return plain(o) ? o : null; } catch { return null; } };

// Nobody hangs up a new notice for somebody who comes back to the lobby pages after a while, and what a board shows a second time is thrown away. So this stays for the next room with the same World: the newest notice of every game and the last word of everybody about himself (hung), and the talk
const READ = new WeakMap(), HUNG = 1200;

// The way of the frames to one person (stream.js, way)
class Way {
  constructor(R, peer) { this.R = R; this.peer = peer; this.at = this.helpT = 0; }
  get line() { const l = this.R.lines.get(this.peer); return l?.on ? l : null; }
  get up() { return !this.R.dead && (!!this.line || this.R.board.on > 0); }
  get cap() { return this.line ? 4080 : 6000; }
  free(now) { const l = this.line; return l ? l.waiting > 48e3 ? 12 : Math.max(0, this.at + 4 - now) : this.R.board.free(this.peer, now); }
  rich(now) { return !!this.line || this.R.board.rich(this.peer, now); }
  // help: something has been said several times and was never confirmed. Perhaps the line is dead and nobody has noticed yet: then it goes over the boards as well
  send(text, now, help) { const { R } = this, l = this.line; if (l) { const ok = l.send(text); this.at = now; if (ok) { R.sum.direct++; R.sum.directBytes += text.length; } if (ok && !help || now - this.helpT < 900) return ok; this.helpT = now; } if (!R.board.on) return !!l; R.sum.boards++; R.sum.boardBytes += text.length; R.board.post(this.peer, text, { copies: R.board.rich(this.peer, now, 5) ? 2 : 1, kind: 'frame' }); return true; }
}
// The lanes of one post, everybody on his own way
class Fan {
  constructor(R, sign, post) { this.R = R; this.sign = sign; this.post = post; this.airs = new Map(); this.packs = new Map(); this.briefs = new Map(); this.onlane = null; }
  get lanes() { const M = new Map(); for (const [p, a] of this.airs) for (const [n, L] of a.lanes) M.set(p + n, L); return M; }
  of(peer) { let a = this.airs.get(peer); if (!a) { this.airs.set(peer, a = new Air({ sign: this.sign, way: new Way(this.R, peer), post: this.post })); a.packs = this.packs; a.briefs = this.briefs; a.fan = this; /* the same large message for several people is packed once */ a.onlane = L => this.onlane?.(L); } return a; }
  lane(name, peer, by) { return this.of(peer).lane(name, peer, by); }
  flush() { for (const a of this.airs.values()) a.flush(); }
  hear(peer, by, text) { if (this.dead || !this.airs.has(peer) && (!this.post || this.airs.size > 80)) return; this.of(peer).hear(peer, by, text); }
  look(now) { for (const [p, a] of this.airs) if (a.lanes.size) a.idle = 0; else if (now - (a.idle ||= now) > 60e3) { a.stop(); this.airs.delete(p); } }
  stop() { this.dead = true; for (const a of this.airs.values()) a.stop(); this.R.fans.delete(this); }
}

export class FreeRoom {
  constructor({ world, keys, points = RELAYS, socket, rtc, log, trace = () => {}, where = region() } = {}) {
    this.trace = trace; this.W = world || new World({ keys: keys || new Keys(), block: { birth: 0 } }); /* without one everybody is as good as the other */ this.memo = READ.get(this.W) || { hung: new Map(), talk: [], hall: '' }; READ.set(this.W, this.memo); this.papers = new Map(); this.wanted = new Map(); this.shows_ = {}; this.askN = 0; this.wantT = this.lookT = -1e12; this.onLines = null;
    this.keys = this.W.keys; this.region = inWorld(where); this.hall = this.region + '-1'; this.who = new Map(); this.left = new Map(); this.mine = {}; this.s = 0; this.fresh = true; this.hears = []; this.sees = []; this.turns = []; this.fans = new Set(); this.close_ = new Set(); this.newT = new Map(); /* those with whom no line has stood yet -> since when they belong to this page */ this.list = null; this.was = this.dead = false; this.log = log; this.sum = { direct: 0, directBytes: 0, boards: 0, boardBytes: 0 }; this.own = new Map(); this.code = new Map(); this.sought = new Map(); this.jobs = new Map(); this.talk = this.memo.hall === this.hall ? this.memo.talk.slice() : []; this.onTalk = null; this.saidT = this.toldT = -1e9; this.wishes = new Set();
    this.board = new Board({ keys: this.keys, page: word(4), points, socket, word, trace, judge: (e, o) => this.W.judge(e, this.time, o), good: (e, o) => this.good(e, o), again: (kind, p, e) => this.again(kind, p, e), born: () => this.W.own.born, got: (p, s, o) => this.got(p, s, o), changed: () => this.shift() }); this.me = this.board.me;
    this.lines = new Lines({ me: this.me, rtc, word, log, tell: (p, m) => { this.board.post(p, 's' + JSON.stringify(m), { copies: 3, need: NEED.call, key: 's' + m.t }); }, heard: (p, s) => this.over(p, s), changed: p => this.turn(p) }); this.board.called = () => this.beside(); this.follow(); this.reads();
  }
  // Seconds since 1970, as the web server and the others see them
  get time() { return (SYS.now() + this.board.skew) / 1000; }
  get born() { return !!this.W.own.born || this.W.rules.birth === 0; }
  // How long that work takes is luck, and a slow computer needs a minute for what another one does in a second. So whoever waits for it waits until it is done.     still() = is it still wanted, what he waits for?
  async birth(still) { for (const t = SYS.now(); !this.born;) { if (this.dead || still && !still() || SYS.now() - t > 600e3) throw new Error('born'); await new Promise(r => SYS.later(r, 100)); } }

  // --- the World: who the others are ----------------------------------------------------------------------------------
  // Its picture may be replaced while the lines stand, because the file of the referee has come in. The new one has to learn who is here
  world(W) { if (W === this.W || W.id !== this.W.id) return; this.W = W; READ.set(W, this.memo); this.follow(); const t = this.time; for (const e of [...this.papers.values(), ...this.talk.map(l => l.e)]) W.take(e, t, { sure: true }); for (const k of this.wanted.keys()) this.board.read(k, null); this.wanted.clear(); this.board.forget(); this.wantT = -1e12; this.beside(); }
  follow() { this.unfollow?.(); this.unfollow = this.W.on(what => { if (what === 'wants') this.wantT = -1e12; if (what !== 'me') return; if (!this.fresh) this.job('here', 100, 5000, () => this.here()); }); }
  // A signature was right: now the world hears of it. What it finds wrong with it nobody gets to see. Mail and private games are sealed, there it only counts how much somebody says
  good(e, { from, mail, bad }) { const W = this.W, t = this.time; if (bad) { W.gate.bad(e, t, from); return false; } if (mail || e.content[0] === '*') { W.gate.good(e, t, .1); return true; } const r = W.take(e, t, { sure: true, from }); if (r.ok) this.paper(e); return r.ok; }
  paper(e) { if (e.kind !== KIND.here && e.kind !== KIND.lobby) return; const k = e.kind + e.pubkey + (e.tags.find(t => t[0] === 'd')?.[1] || ''); this.papers.delete(k); this.papers.set(k, e); if (this.papers.size > PEOPLE + LOBBIES) this.papers.delete(this.papers.keys().next().value); }
  // What this page says itself is not heard by it from the boards
  own_(m) { this.W.take(m.e, this.time, { sure: true }); this.paper(m.e); }
  // Those who play with this page, and those who are just knocking at its door, are never held back
  beside() { this.W.room([...new Set([...this.close_, ...this.board.calls.keys()].map(keyOf))]); }
  // What is kept on the boards and this page wants to know. The results are many: they are read as long as somebody looks at the front, and after a battle
  want() {
    const now = SYS.now(), W = this.W, small = this.small, names = new Set(); this.wantT = now; for (const f of W.wants(this.time)) {
      const kind = f.kinds[0]; if (kind === KIND.profile) { this.board.read('who' + this.askN++, [f], { n: 3, once: true }); continue; } const res = kind === KIND.result, { since, limit, ...rest } = f, k = 'w' + JSON.stringify(rest), o = this.wanted.get(k); void limit; if (res && (!this.shows_.war || this.shows_.play)) continue; names.add(k); if (o?.on && now - o.t < ASK && o.small === small) { if (!res || small) o.upto = this.time; continue; }
      this.wanted.set(k, { t: now, small, on: true, upto: this.time }); this.board.read(k, [o && since ? { ...f, since: Math.max(since, Math.floor(o.upto - 300)) } : f], { n: res ? small ? 2 : 1 : kind === KIND.map ? 2 : 3, once: res && !small });
    } for (const [k, o] of this.wanted) if (o.on && !names.has(k)) { this.board.read(k, null); o.on = false; }
    // What has happened since world.json was written: one question after the other, only while somebody looks at the front
    if (this.shows_.war && !this.shows_.play && !this.gaps) { const q = W.gap(this.time); if (q) { this.gaps = true; this.board.pages(q.filter, q.from, q.boards).then(L => { this.gaps = false; if (!this.dead) W.fill(L, this.time); }); } }
  }
  // war = the front is looked at, or a battle has just been signed. play = a battle runs. all = the games of all parts of the world
  show(o) { const p = this.shows_; if (!!o.war === !!p.war && !!o.play === !!p.play && !!o.all === !!p.all) return; this.shows_ = o; this.wantT = -1e12; this.reads(); if (p.play && !o.play) { this.fresh = true; this.wishes.clear(); this.job('here', 300, 2000, () => this.here()); this.lookT = Math.min(this.lookT, SYS.now() - LOOKS + 3000); } }
  async publish(e) { this.W.take(e, this.time, { sure: true }); return this.board.publish(e); }
  // Is there something that still has to go out?
  get busy() { const now = SYS.now(); for (const m of this.board.told.values()) if (now - m.at < 40e3 && m.yes.size < 2) return true; return false; }
  start() { if (!this.board.sure) this.watch(); this.board.start(); this.tick(); }
  stop() { if (this.dead) return; this.bye(); this.dead = true; this.unfollow?.(); for (const j of this.jobs.values()) SYS.stop(j.h); this.jobs.clear(); SYS.stop(this.clock); this.lines.stop(); this.board.stop(); }
  // Boards refuse what seems to be written at another time
  async watch() { const ms = await rightTime(); if (ms !== null && !this.dead) this.board.clock(ms); }
  // Something to be done soon, but not more often than every `gap` ms. The same name again before that changes nothing, unless it is to be sooner
  job(k, ms, gap, f) { if (this.dead) return; let j = this.jobs.get(k); if (!j) this.jobs.set(k, j = { last: -1e9, due: Infinity, h: null }); const t = Math.max(SYS.now() + ms, j.last + gap); if (t >= j.due) return; SYS.stop(j.h); j.due = t; j.h = SYS.later(() => { j.due = Infinity; if (this.dead) return; if (k !== 'near' && (!this.board.on || !this.born)) { this.job(k, 500, 0, f); return; } j.last = SYS.now(); f(); }, t - SYS.now()); j.h?.unref?.(); }
  last(k) { return this.jobs.get(k)?.last ?? -1e9; }
  drop(k) { const j = this.jobs.get(k); if (j) { SYS.stop(j.h); this.jobs.delete(k); } }

  // --- what the room of a published page offers too --------------------------------------------------------------------
  on(topic, f) { this.hears.push(f); return () => { this.hears = this.hears.filter(g => g !== f); }; }
  onPeers(f) { this.sees.push(f); return () => { this.sees = this.sees.filter(g => g !== f); }; }
  onConnection(f) { this.turns.push(f); f(this.connected()); return () => { this.turns = this.turns.filter(g => g !== f); }; }
  connected() { return !this.dead && (this.board.on > 0 || this.lines.on > 0); }
  peers() { return this.list ||= [{ peer: this.me, by: null, sameTab: true, presence: this.mine }, ...[...this.who.values()].map(w => ({ peer: w.peer, by: null, sameTab: false, presence: w.P }))]; }
  async presence(patch) { const o = this.mine, n = { ...o }, same = k => JSON.stringify(n[k]) === JSON.stringify(o[k]); for (const [k, v] of Object.entries(patch)) if (v === null) delete n[k]; else n[k] = v; this.mine = n; this.list = null; const a = same('of'), b = same('q'), c = same('n'); if (!a) this.lobbies(); if (!b) this.find(); if (!c) this.job('here', 60, !this.small ? 45e3 : o.n || !n.n ? 5000 : 1200, () => this.here()); if (!a || !b || !c) this.job('near', 20, 250, () => this.nears()); }
  async emit() { /* nobody speaks to all at once here: see fan */ }

  // --- and what is different here ----------------------------------------------------------------------------------------
  fan(sign, post) { const f = new Fan(this, sign, !!post); this.fans.add(f); return f; }
  // soon = those who do not know yet that this page is on its way to them: it makes the line itself, and at once
  near(S, soon) { const N = [...S].filter(p => !this.close_.has(p)); for (const p of N) this.newT.set(p, SYS.now()); for (const p of this.newT.keys()) if (!S.has(p)) this.newT.delete(p); this.close_ = this.board.near = S; this.beside(); if (this.shows_.play) this.reads(); this.lines.want(S, soon); if (N.length) { const s = this.words(); for (const p of N) this.direct(p, s); } }
  // They build a battle now, and a page that does so says nothing for a while
  calm(ms) { this.calmT = SYS.now() + ms; }
  how(peer) { return this.lines.get(peer)?.on ? 'direct' : this.who.has(peer) ? 'boards' : ''; }
  // When something last came from there by the direct line, 0 = never. A browser needs eight seconds until it says that a line is broken
  heardT(peer) { return this.lines.get(peer)?.last || 0; }
  // Something these people have to know at once, though they do not play with this page (yet)
  // This page calls somebody it does not play with yet: he gets a word first, only after that he takes frames from a stranger. And his answers come through here
  call(peer) { if (this.close_.has(peer) || this.lines.get(peer)?.on) return; this.board.expect(peer); this.direct(peer, this.words(), 2, NEED.call); }
  // To a person as a whole it goes over more boards: he may be in another hall, or this page reads no hall just now, and then nobody knows which of them he reads
  mail(to, k, o) { const all = to.length === 64; this.board.post(all ? peerOf(to, ALL) : to, k + JSON.stringify(o), { copies: all ? 5 : 3, need: NEED.call, key: k + o.i }); }
  alarm(L, w) { for (const p of L) this.lines.get(p)?.send('H' + w); }
  tells(L) { const s = this.words(); for (const p of L) if (this.who.has(p)) this.direct(p, s, 2, NEED.ask); }
  words() { return JSON.stringify({ s: ++this.s, P: this.mine }); }
  direct(peer, s, copies = 1, need = NEED.show) { const l = this.lines.get(peer); if (l?.on) l.send('P' + s); else this.board.post(peer, 'p' + s, { copies, need, key: 'p' }); }
  // far = only those without a line who have not heard anything from here for a while: they have to be told again and again, a line tells by itself that somebody is there
  nears(far) { const now = SYS.now(), L = [...this.close_].filter(p => !far || !this.lines.get(p)?.on && now - (this.board.wrote.get(p) || 0) > 4500); if (!L.length) return; const s = this.words(); for (const p of L) this.direct(p, s); }

  // --- what this page wants to read -------------------------------------------------------------------------------------------
  // Not known yet how many there are: the first halls, and some of the games, from two boards
  get small() { return this.sizeT ? this.W.small(this.time) : true; }
  reads() {
    const B = this.board, known = !!this.sizeT, small = this.small, o = known && small ? {} : { n: 2 }, P = REGIONS.map(inWorld), H = small ? { '#t': [TAG] } : { '#h': [this.hall] }, play = !!this.shows_.play, F = play ? [...new Set([...this.close_].map(keyOf))] : []; this.wasSmall = known ? small : null;
    // During a battle only those who fight along: whoever closes his page says goodbye there, and then nobody waits for him
    B.read('hall', !play ? [{ kinds: [KIND.here], ...H, limit: !known ? 40 : small ? 200 : 160 }] : F.length ? [{ kinds: [KIND.here], authors: F, limit: F.length * 2 }] : null, play ? {} : o); B.read('talk', this.deaf || play ? null : [{ kinds: [KIND.line], ...H, limit: known ? LINES : 20 }], o); B.read('games', play ? null : [{ kinds: [KIND.lobby], '#r': small || this.shows_.all ? P : [this.region], limit: !known ? 40 : small ? 300 : 150 }], o); B.read('find', this.mine.q ? [{ kinds: [KIND.find], ...(small ? { '#t': [TAG] } : { '#r': [this.region] }), limit: 60 }] : null, o);
    const c = [...this.sought.values()].map(o => o.c).filter(Boolean), d = [...this.sought.values()].map(o => o.w).filter(Boolean), L = []; if (c.length) L.push({ kinds: [KIND.lobby], '#c': c, limit: 40 }); if (d.length) L.push({ kinds: [KIND.lobby], '#d': d, limit: 40 }); B.read('codes', L);
  }
  // From the code come the print under which a game can be found and the key of what hangs there. It takes a moment to compute: that is meant for those who would like to try out all codes
  codeOf(code) { const k = stretch(String(code).toUpperCase(), TAG + ' code'); return { c: k.slice(0, 16), key: k.slice(16) }; }
  codes(M) { for (const [w, code] of M) if (this.code.get(w)?.code !== code) this.code.set(w, { code, ...this.codeOf(code) }); for (const w of this.code.keys()) if (!M.has(w) && !this.own.has(w)) this.code.delete(w); }
  // A game somebody has the code of, or one that may have moved to another page: it is looked for in all parts of the world
  seek(name, { w = '', code = '' } = {}, ms = 30e3) { code = String(code).trim().toUpperCase(); if (!/^([A-Z0-9]{5}|[A-Z0-9]{8})$/.test(code)) code = ''; if (!w && !code) { if (this.sought.delete(name)) this.reads(); return; } const o = this.sought.get(name); if (o && o.w === w && o.code === code) { o.until = Math.max(o.until, SYS.now() + ms); return; } this.sought.set(name, { w, code, ...(code ? this.codeOf(code) : {}), until: SYS.now() + ms }); this.reads(); }

  // How many are there? For a few seconds one board tells everything it hears of the whole world. Only the number counts, nobody looks at who it is
  look() { const L = []; this.lookT = SYS.now(); const S = this.board.read('look', [{ kinds: [KIND.here], '#t': [TAG], limit: 1 }], { n: 1, raw: e => { if (L.length < 5000) L.push(e); } }); const sum = end => { if (this.dead) return; if (S.t && (end || SYS.now() - S.t > 1200)) { this.W.look(L, (S.t + this.board.skew) / 1000, this.time); this.sizeT = SYS.now(); } if (end) this.board.read('look', null); this.reads(); }; SYS.later(() => sum(false), 2500)?.unref?.(); SYS.later(() => sum(true), LOOK)?.unref?.(); } /* nothing heard in the first two seconds: then it is no crowd, and the end of the look says it more exactly */
  // Into another hall
  go(name) { if (typeof name !== 'string' || !/^([a-z0-9]{1,12}\.)?[a-z]{2}(-[a-z])?-\d{1,3}$/.test(name)) return false; if (name === this.hall) return true; this.hall = name; this.talk = this.talk.filter(l => l.own); this.wishes.clear(); this.reads(); this.job('here', 60, 2000, () => this.here()); this.wish(); this.onTalk?.(); return true; }

  // --- what this page pins up ----------------------------------------------------------------------------------------------
  // The name all pages can show: what somebody calls himself in his own lobby may be shorter or longer
  get name() { const n = this.mine.n?.[0]; if (!n) return ''; const C = cleanName(n); return C.ok ? C.name : cleanName(n.slice(0, 16)).ok ? cleanName(n.slice(0, 16)).name : 'Commander'; }
  here() { const T = this.W.every(this.time, this.hall).T * 1000 * (.9 + Math.random() * .2), does = this.mine.n?.[1], name = this.name, p = this.W.own.profile, m = { s: ++this.s, T: Math.round(T / 1000) }; if (name) Object.assign(m, { name, doing: DOING[does] || DOING[0] }, p?.alliance && { al: p.alliance }, p?.emblem && { em: p.emblem }, p?.army >= 0 && { a: p.army }); if (this.fresh) { m.hello = 1; this.fresh = false; } const e = this.board.write('here', [['r', this.region], ['h', this.hall]], JSON.stringify(m)); this.board.pin('here', [], '', { echo: true, e }); this.own_(e); this.job('here', T, 0, () => this.here()); }
  // --- the talk in the hall. Every line has some work in it (world.js, make), and one person says one in three seconds ----------------------------
  async say(text) { const x = clean(text, 200), now = SYS.now(); if (!x) return 'empty'; if (now - this.saidT < 3000) return 'fast'; if (!this.board.on) return 'server'; this.saidT = now; let e = null; try { await this.birth(); e = this.board.wrap('line', await this.W.make('line', { x }, this.time, [['i', this.board.page], ['r', this.region], ['h', this.hall], ['n', this.name || 'Commander']])); } catch { /* not born yet */ } if (!e || this.dead || !this.board.pin('line', [], '', { e, hold: 15e3 })) { this.saidT = -1e9; return 'server'; } this.taken = this.board.heed(e).then(r => ({ ...r, id: e.id })); /* whether any board has it, that takes a moment */ this.own_(e); this.line(e.e, true); return ''; }
  line(e, own = false) { if (this.talk.some(l => l.e.id === e.id)) return; const m = parse(e.content), text = clean(m?.x, 200); if (!text) return; this.talk.push({ e, id: e.id, at: Math.min(SYS.now(), e.created_at * 1000 - this.board.skew), key: e.pubkey, name: this.W.person(e.pubkey, this.time)?.name || clean(e.tags.find(t => t[0] === 'n')?.[1], 20) || '?', text, own }); this.talk.sort((a, b) => a.e.created_at - b.e.created_at); if (this.talk.length > LINES) this.talk.shift(); this.memo.talk = this.talk; this.memo.hall = this.hall; this.onTalk?.(); }
  hush(on) { this.deaf = on; if (on) this.talk = []; this.reads(); if (!on) this.wish(); this.onTalk?.(); }
  // Boards forget what was said after a few minutes. Somebody who has been there longer knows it
  wish() { if (this.deaf) return; this.job('wish', 2500, 6000, () => { if (this.talk.length > 9 || this.wishes.size > 2) return; const p = [...this.who.values()].filter(w => w.n && !this.wishes.has(w.peer)).sort(() => Math.random() - .5)[0]; if (p) { this.wishes.add(p.peer); this.board.post(p.peer, 'l', { copies: 2, need: NEED.rest, key: 'l' }); } if (this.wishes.size < 3) this.wish(); }); }
  tale(peer) { const now = SYS.now(); if (now - this.toldT < 1500 || !this.talk.length) return; this.toldT = now; const L = []; let n = 0; for (const l of this.talk.slice().reverse()) { n += bytes.encode(JSON.stringify(l.e)).length + 1; if (n > 4000) break; /* kinds.js, SIZE: sealed it is a third longer */ L.push(l.e); } this.board.post(peer, 'L' + JSON.stringify({ L }), { copies: 2, need: NEED.rest, key: 'L' }); }
  find() { this.reads(); const say = () => { const q = this.mine.q || null; this.board.pin('find', [['r', this.region]], JSON.stringify({ s: ++this.s, q }), { hold: q ? 10e3 : 0 }); if (q) this.job('find', 9000 + Math.random() * 2000, 0, say); }; this.job('find', 30, 1200, say); }
  // One message for every game of this page. A game that is gone gets one more, that says so
  lobbies() {
    const L = new Map((this.mine.of || []).map(a => [a.w, a])); for (const [w, o] of this.own) if (!L.has(w)) { this.own.delete(w); this.drop('of' + w); if (o.said) this.note(w, o, null); }
    for (const [w, a] of L) { let o = this.own.get(w); const s = JSON.stringify(a); if (!o) this.own.set(w, o = { s: '', said: false }); if (o.s === s) continue; o.s = s; o.a = a; const say = () => { if (this.own.get(w) !== o) return; o.said = true; this.note(w, o, o.a); this.job('of' + w, (o.a.p === 1 ? RUNS : RENEW) * (.9 + Math.random() * .2), 0, say); }; this.job('of' + w, 30, this.small ? 2500 : 15e3, say); }
  }
  // One that has become private is taken out of the list by the message that takes its place
  async note(w, o, a, need = NEED.lobby) { const c = this.code.get(w), T = c ? [['c', c.c]] : []; let s = JSON.stringify({ s: ++this.s, a }); if (a?.o) T.push(['r', this.region]); else if (o.open && o.list !== false) { if (!a) T.push(['r', this.region]); else this.own_(this.board.keep('lobby', w, [['r', this.region]], JSON.stringify({ s: this.s, a: null }), 3, need)); } o.open = !!a?.o; if (!T.length) return; if (c && a && !a.o) s = '*' + await lock(c.key, s); const m = this.board.keep('lobby', w, T, s, !a ? 3 : a.p === 1 ? RUN_KEEP : KEEP, need); if (s[0] !== '*') this.own_(m); }

  // --- what the others have pinned up -----------------------------------------------------------------------------------------
  shift() { const on = this.connected(), B = this.board.on > 0; if (B && this.wasB === false) this.lines.wake(); this.wasB = B; if (on !== this.was) { this.was = on; for (const f of this.turns.slice()) f(on); } if (this.board.on && this.fresh) { this.job('here', 250, 2000, () => this.here()); this.wish(); } if (B && SYS.now() - this.lookT > LOOKS && !this.shows_.play) this.look(); this.onLines?.(); }
  // How somebody is called in the diary
  called(peer) { return this.who.get(peer)?.n?.[0] || peer.slice(-4); }
  tell() { this.list = null; if (this.told) return; this.told = true; queueMicrotask(() => { this.told = false; if (!this.dead) for (const f of this.sees.slice()) f(); }); }
  // Somebody has given a sign of life
  met(peer, at) { let w = this.who.get(peer); if (!w) { if (this.left.has(peer) || this.who.size >= PEOPLE + LOBBIES && !this.close_.has(peer)) return null; this.who.set(peer, w = { peer, P: {}, of: new Map(), q: null, qT: 0, n: null, nT: 0, near: false, sq: 0, sn: 0, sp: 0, at, lost: 0, line: false }); this.board.met(); if (this.close_.has(peer)) this.lines.wake(peer); this.tell(); } w.at = Math.max(w.at, at); if (w.lost && at > w.lost) w.lost = 0; return w; }
  gone(peer, s = 1e9) { if (this.close_.has(peer)) this.trace(`${this.called(peer)} says that he goes`); this.left.set(peer, s); if (this.left.size > 1000) this.left.delete(this.left.keys().next().value); this.lines.end(peer); if (this.who.delete(peer)) this.tell(); }
  back(peer, s) { const l = this.left.get(peer); if (l === undefined) return true; if (s <= l) return false; this.left.delete(peer); return true; }
  // All that is known about somebody as one thing, as the room of a published page shows it
  form(w, now) { const P = {}, L = []; for (const [k, o] of w.of) if (now >= o.until) w.of.delete(k); else L.push(o.a); if (L.length) P.of = L; if (w.q && now < w.qT) P.q = w.q; if (w.n && now < w.nT) P.n = w.n; if (JSON.stringify(P) === JSON.stringify(w.P)) return; w.P = P; this.tell(); }
  // What a board shows once more: is it still the newest from there, and does this room not have it (any more)? Then it counts, in our own copy
  again(kind, peer, e) { const d = kind === 'lobby' ? tagOf(e, 'd') || '' : '', h = this.memo.hung.get(peer + d), w = this.who.get(peer); if (h?.id !== e.id || (d ? w?.of.has(d.slice(0, 12)) : w?.n)) return; this.got(peer, h.content, { kind, tag: k => tagOf(h, k), age: Math.max(0, SYS.now() + this.board.skew - h.created_at * 1000), old: true, e: h }); }
  async got(peer, text, o) {
    if (o.kind === 'here' || o.kind === 'lobby') { const M = this.memo.hung, k = peer + (o.kind === 'lobby' ? o.tag('d') || '' : ''), h = M.get(k); if (!h || h.id !== o.e.id && h.created_at <= o.e.created_at) { M.delete(k); M.set(k, o.e); if (M.size > HUNG) M.delete(M.keys().next().value); } }
    const { kind, tag, age } = o, now = SYS.now(), at = now - age; if (kind === 'frame') { if (this.met(peer, now)) this.frame(peer, text); return; } if (kind === 'word') { const k = text[0], t = text.slice(1), w = k !== 'c' && tag('j') === ALL ? null /* only a call goes to all pages of a person */ : this.met(peer, now); if (!w) return; if (k === 's') this.lines.signal(peer, parse(t), age); else if (k === 'p') this.shows(peer, parse(t)); else if (k === 'q') this.board.post(peer, 'a', { copies: 2, need: NEED.ask, key: 'a' }); else if (k === 'l') this.tale(peer); else if (k === 'c' || k === 'd') { if (age < 30e3) this.onring?.(peer, k, parse(t)); } else if (k === 'L' && this.wishes.delete(peer)) { this.wishes.add('-' + peer); const m = parse(t); if (Array.isArray(m?.L)) this.board.old(m.L.slice(0, 30)); } return; }
    if (kind === 'line') { this.line(o.e, o.e.pubkey === this.keys.me); return; } if (!['here', 'find', 'lobby'].includes(kind)) return; /* the World has it already */
    let s = text; if (kind === 'lobby' && s[0] === '*') { const c = [...this.sought.values()].find(o => o.key && (o.c === tag('c') || o.w && o.w === tag('d'))); if (!c) return; try { s = await unlock(c.key, s.slice(1)); } catch { return; } } const m = parse(s); if (!m || !Number.isInteger(m.s)) return;
    if (kind === 'here') { if (!this.back(peer, m.s)) return; if (m.bye) { this.gone(peer, m.s); return; } const T = Math.min(900, Math.max(5, m.T | 0)) * 1000; if (age > T * 1.6) return; const w = this.met(peer, at); if (!w || m.s <= w.sn) return; w.sn = m.s; const d = DOING.indexOf(m.doing), name = clean(m.name, 20); w.n = name && d >= 0 ? [name, d] : null; w.nT = at + T * 1.6 + 3000; this.form(w, now); if (m.hello && age < 5000 && this.who.size < 16 && now - this.last('here') > 1500) this.job('here', 150 + Math.random() * 60 * (4 + this.who.size), 0, () => this.here()); return; } // he is new, and there are few enough of us to say hello
    if (kind === 'find') { if (!this.mine.q || age > 14e3 || !this.back(peer, m.s)) return; const w = this.met(peer, at); if (!w || m.s <= w.sq) return; const first = !w.q || now > w.qT; w.sq = m.s; w.q = plain(m.q) ? m.q : null; w.qT = at + 25e3; this.form(w, now); if (first && w.q && now - this.last('find') > 1200) this.job('find', 80 + Math.random() * 400, 0, () => this.find()); return; }
    if (kind === 'lobby') { const id = String(tag('d')).slice(0, 12); const stay = m.a?.p === 1 ? RUN_KEEP * 1000 : SHOWN; if (age > stay || m.a && (!plain(m.a) || m.a.w !== id) || !m.a && !this.who.has(peer) || !this.back(peer, m.s)) return; const w = this.met(peer, at), o = w?.of.get(id); if (!w || o && o.s >= m.s || !o && w.of.size > 3) return; if (m.a) w.of.set(id, { a: m.a, s: m.s, until: at + stay }); else w.of.delete(id); this.form(w, now); }
  }
  // Somebody who plays with this page tells it directly, all at once. Every message of a person has a number: whichever way it came, the newer one counts
  shows(peer, m) { if (!m || !Number.isInteger(m.s) || !plain(m.P)) return; const now = SYS.now(), w = this.met(peer, now); if (!w || m.s <= w.sp) return; w.sp = m.s; w.near = true; const P = m.P, t = now + 25e3, L = Array.isArray(P.of) ? P.of.slice(0, 4).filter(a => plain(a) && typeof a.w === 'string') : []; for (const [k, o] of w.of) if (o.s < m.s && !L.some(a => a.w === k)) w.of.delete(k); for (const a of L) if (!(w.of.get(a.w)?.s > m.s)) w.of.set(a.w, { a, s: m.s, until: t }); if (m.s > w.sq) { w.sq = m.s; w.q = plain(P.q) ? P.q : null; w.qT = t; } if (m.s > w.sn) { w.sn = m.s; w.n = Array.isArray(P.n) ? P.n : null; w.nT = t; } this.form(w, now); }
  over(peer, s) { if (typeof s !== 'string') return; if (s[0] === '[') this.frame(peer, s); else if (s[0] === 'P') this.shows(peer, parse(s.slice(1))); else if (s[0] === 'H') this.onalarm?.(peer, s.slice(1, 14)); else if (s[0] === 'B') this.gone(peer); }
  frame(peer, text) { for (const f of this.hears) f({ peer, by: null, sameTab: false, data: { q: text } }); }
  // How many other people have the game open
  get people() { const t = this.time; return Math.max(0, this.W.online(t) - (this.W.P.get(this.keys.me)?.here ? 1 : 0)); }

  // --- the lines -----------------------------------------------------------------------------------------------------------------
  // A line stands, or has broken. Then the other one may have closed his page, or only lost his network: ask him over the boards
  turn(peer) { const w = this.who.get(peer), l = this.lines.get(peer), now = SYS.now(); if (l?.on || w?.line) this.trace(`line to ${this.called(peer)} ${l?.on ? 'stands' : 'broken'}`); else if (l) this.trace(`no line to ${this.called(peer)} yet, attempt ${l.tries}`); if (l?.on) { if (w) w.lost = 0; this.newT.delete(peer); this.board.spare(peer); l.send('P' + this.words()); } else if (w?.line) { w.lost = now; this.board.post(peer, 'q', { copies: 3, need: NEED.call, key: 'q' }); } if (w) w.line = !!l?.on; this.shift(); }
  // Every half second. Whoever has only just come into the same game, or is being called, is not given up so soon: a page that lets somebody in, builds a map and makes its first line may stand still for half a minute on a slow computer, and nothing has gone wrong then
  tick() {
    if (this.dead) return; const now = SYS.now(), late = now - (this.tickT ?? now) - 500, calm = now < (this.calmT || 0); this.tickT = now; /* this page stood still itself: what the others have said meanwhile is still to be read */ if (late > 400) { for (const w of this.who.values()) { w.at += late; if (w.lost) w.lost += late; } for (const [p, t] of this.newT) this.newT.set(p, t + late); } if (late > 2500) this.trace(`this page stood still for ${Math.round(late / 1000)} s`); let gone = false; if (this.who.size) this.board.met(); for (const w of this.who.values()) {
      const line = this.lines.get(w.peer)?.on, close = this.close_.has(w.peer), quiet = now - w.at; if (line) w.at = now; /* he is there, so what he has shown last still holds */ if (line || close && (calm || quiet < 7000)) { if (w.near) { const t = now + 12e3; for (const o of w.of.values()) o.until = Math.max(o.until, t); w.nT = Math.max(w.nT, t); w.qT = Math.max(w.qT, t); } }
      if (!line && close) { if (w.lost && now - w.lost > (calm ? 40e3 : 5000) || quiet > (calm ? 60e3 : now - (this.newT.get(w.peer) ?? -1e12) < 60e3 ? 45e3 : 14e3)) { this.trace(`${this.called(w.peer)} has not been heard for ${Math.round(quiet / 1000)} s`); this.who.delete(w.peer); this.tell(); continue; } if (quiet > 6000 && now - (w.asked || 0) > 2500) { w.asked = now; this.board.post(w.peer, 'q', { copies: 2, need: NEED.ask, key: 'q' }); } }
      this.form(w, now); if (!line && !close && quiet > 12e3 && !w.P.of && !w.P.q && now > w.nT) { this.who.delete(w.peer); this.tell(); }
    }
    this.beside(); this.W.work(this.time, 2); if (this.board.on) { if (now - this.wantT > WANT) this.want(); if (now - this.lookT > LOOKS && !this.shows_.play) this.look(); if (this.sizeT && this.small !== this.wasSmall) this.reads(); }
    for (const [k, o] of this.sought) if (now > o.until) { this.sought.delete(k); gone = true; } if (gone) this.reads(); if (this.close_.size && now - this.last('near') > 5000) this.job('near', 0, 0, () => this.nears(true)); for (const f of this.fans) f.look(now);
    // A battle over the boards: a few more of them carry it, on both sides the same ones
    let far = false; for (const f of this.fans) for (const [p, a] of f.airs) if (a.lanes.size && !this.lines.get(p)?.on && this.who.has(p)) far = true; if (!far) this.farT = 0; else this.farT ||= now; this.board.more = far && now - this.farT > 10e3 ? 3 : 0; this.clock = SYS.later(() => this.tick(), 500); this.clock?.unref?.();
  }
  // This page is being closed: the others do not have to find out by waiting
  bye() { if (this.dead || this.said) return; this.said = true; try { for (const l of this.lines.all.values()) if (l.on) l.send('B'); for (const [w, o] of this.own) if (o.said) this.note(w, o, null, NEED.now); this.board.pin('here', [['r', this.region], ['h', this.hall]], JSON.stringify({ s: ++this.s, bye: 1 }), { hold: 0, need: NEED.now }); } catch { /* no board */ } }
}

// What the clock of this computer is behind the right time, in ms (below zero: it is fast), or null when nobody can say it. The web server this page came from knows it, nobody new has to be asked. An answer out of a store on the way (age) is as old as it is: the question is a new one every time, so that no store has it
export async function rightTime(wait = 6000) { const L = globalThis.location; if (!/^https?:$/.test(L?.protocol || '')) return null; try { const a = SYS.now(), r = await fetch(L.origin + L.pathname + '?now=' + a, { method: 'HEAD', cache: 'no-store', signal: globalThis.AbortSignal?.timeout?.(wait) }), t = Date.parse(r.headers.get('date')); return Number.isFinite(t) && !(+r.headers.get('age') > 1) ? t + 500 - (a + SYS.now()) / 2 : null; } catch { return null; } }
// Into the hall. null = none of the boards can be reached from here. What time it is has to be known before the first word is read or written: with a clock that is three minutes fast everybody else seems to have gone
export async function openFree(o = {}) { if (!able()) return null; const [points, ms] = await Promise.all([o.points || posted(), rightTime(2500)]), R = new FreeRoom({ ...o, points }), t = SYS.now(); if (ms !== null) R.board.clock(ms); R.start(); while (!R.connected() && SYS.now() - t < 12e3) await new Promise(r => SYS.later(r, 100)); if (R.connected()) return R; R.stop(); return null; }
