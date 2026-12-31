// "Come and fight with me": somebody calls one other person into the game he is in himself. The question goes from page to page as sealed mail (free.js), so nobody else can read it, and nobody has to stand in between.
//   ring.call(who, { side, s, w }) -> Promise of '' or why not      who = the key of a person (64 letters) or one of his pages      side = where he would like to have him, s = sector of the front, -1 = does not matter      w may be left out: it is always the game this page is in
//        ''  his page has it and asks him      'away' nobody there answers      'fast' asked just now, or too many at once      'no' he has said no within PEACE      'game' this page is in no game      'server' no board
//   ring.reply(id, 'yes' | 'no' | 'busy') -> the question, or null: it is void meanwhile. Whoever says yes goes there by himself: net.join(e.w, e.pass, { side: e.side })
//   ring.open                     the questions that wait for an answer here
// What the page hears of it (net.on):
//   'called'    e = { id, key, peer, name, w, s, side, pass, until, game: { name, mode, map, taken, seats, bots, left, phase, lock } }      s and game are what the boards say of this game, not what the one who calls says. until = SYS.now() at which nobody waits any more
//   'uncalled'  e = { id, key, name, why }      the question is void: 'gone' the game has gone, or whoever called, 'late' nobody has answered for WAIT ms
//   'answered'  e = { key, peer, name, yes, why, w, s, side }      why: '' | 'no' | 'busy' he fights or loads just now | 'late' he has not answered | 'version' his page is older or newer | 'away' he has closed it
// Nobody can be annoyed with it. What gets through is decided here, in the page of the one who is called, whatever the other page is like: nobody he does not want to hear; the same person once in SPACE ms, and not for PEACE ms after a no; MOST questions at once; of people who are unknown here FEW at once and then one in SLOW ms.
// And only into a game that hangs on the boards, belongs to the one who shows it, and has the caller in it: the host shows it himself, a guest sends along what makes him one of those who may go on with it (deed.js). Whoever does not get through is not told why: for him nobody is there.
// In the mail: c = the question { i, n: name, g: game, q: side, p: password, d: deeds }, or { i, x: 1 } when it is taken back. d = the answer { i, y }, y = its place in SAID
import { isPeer, keyOf } from './board.js';
import { lawful } from './deed.js';
import { word } from './secret.js';
import { SYS, clean } from './wire.js';
const SPACE = 20e3, PEACE = 600e3, MOST = 3, WAIT = 30e3, AGAIN = [0, 2500, 5000], END = 8000, FEW = 5, SLOW = 30e3, SAID = ['', 'yes', 'no', 'busy', 'version', 'late'], num = (v, a, b) => Number.isInteger(v) && v >= a && v <= b ? v : -1, cap = (M, n) => { while (M.size > n) M.delete(M.keys().next().value); };

export class Ring {
  constructor(net) { this.net = net; this.out = new Map(); /* id -> what this page has asked */ this.in = new Map(); /* id -> what it is asked */ this.past = new Map(); /* answered: a second copy of the question gets the same answer */ this.asked = new Map(); this.heard = new Map(); /* key -> when he was asked last, when he has asked last, and until when it is no */ this.few = FEW; this.fewT = 0; }
  get room() { return this.net.space?.room; }
  get open() { return [...this.in.values()].filter(q => q.game).map(q => this.form(q)); }
  get busy() { return this.in.size + this.out.size > 0; }
  form(q) { const { id, key, peer, name, w, s, side, pass, at, game } = q; return { id, key, peer, name, w, s, side, pass, until: at + WAIT, game }; }
  // What the World knows of him comes first, then what he says himself. Somebody may have come in this very second
  named(key, peer, own = '') { const R = this.room; return clean(R?.W.person(key, R.time)?.name || R?.who.get(peer)?.n?.[0] || own, 20) || '?'; }

  // --- this page calls ----------------------------------------------------------------------------------------------------
  async call(who, { side = -1, s = -1, w = '' } = {}) {
    const { net } = this, G = net.room, T = net.target, ref = net.ref, key = isPeer(who) ? keyOf(who) : String(who), now = SYS.now(), A = this.asked.get(key); if (!G || !T || G.quick || !ref.includes('.') || w && w.split('.').at(-1) !== T.w) return 'game'; if (now < A?.no) return 'no'; if (now - A?.t < SPACE || this.out.size > 5) return 'fast';
    if (!await net.born(12e3)) return 'server'; const R = this.room; if (!R.board?.on) return 'server'; if (key.length !== 64 || key === R.keys.me) return 'away';
    // A guest gets it in writing that he is in the game, a moment after he has come in
    for (let i = 0; i < 20 && !T.nest && lawful(T.w, R.keys.me, net.deeds) < 0; i++) { await new Promise(r => SYS.later(r, 300)); if (net.target !== T) return 'game'; }
    const C = { id: word(6), key, to: isPeer(who) ? who : key, w: ref, s, side, at: SYS.now(), pages: new Map() /* which of his pages have answered, and what */, here: false }, m = { i: C.id, n: net.me.name, g: ref, q: side, ...(G.lock === 'pass' && net.pw ? { p: net.pw } : {}), ...(!T.nest && net.deeds.length ? { d: net.deeds } : {}) }; this.out.set(C.id, C); this.asked.set(key, { t: C.at, no: 0 }); cap(this.asked, 300); net.trace(`calls ${this.named(key)}`);
    for (const t of AGAIN) SYS.later(() => { if (this.out.get(C.id) === C && !C.here) this.room?.mail(C.to, 'c', m); }, t); return new Promise(ok => { C.ok = ok; SYS.later(() => { if (C.here || this.out.get(C.id) !== C) return; this.out.delete(C.id); ok('away'); }, END); });
  }
  // Somebody this page has asked itself comes in, though the door is only open for people it knows
  invited(key) { return SYS.now() - (this.asked.get(key)?.t ?? -1e12) < 300e3; }
  back(peer, m) {
    const C = this.out.get(m.i), y = SAID[m.y]; if (!C || keyOf(peer) !== C.key || y === undefined || C.pages.size > 7) return; C.pages.set(peer, y || 'asks'); if (!C.here) { C.here = true; C.ok(''); } if (y && !(['busy', 'version', 'late'].includes(y) && [...C.pages.values()].includes('asks'))) this.end(C, y, peer); /* another page of his still asks him */
  }
  end(C, y, peer = [...C.pages.keys()][0]) { this.out.delete(C.id); if (y === 'no') this.asked.set(C.key, { t: SYS.now(), no: SYS.now() + PEACE }); this.undo(C, peer); this.net.trace(`${this.named(C.key, peer)} answers the call: ${y}`); const e = { key: C.key, peer, name: this.named(C.key, peer), yes: y === 'yes', why: y === 'yes' ? '' : y, w: C.w, s: C.s, side: C.side }; SYS.later(() => this.net.tell('answered', e), 0); }
  // Nobody has to answer any more
  undo(C, but) { if (!C.pages.size) this.room?.mail(C.to, 'c', { i: C.id, x: 1 }); for (const [p, y] of C.pages) if (p !== but && y === 'asks') this.room?.mail(p, 'c', { i: C.id, x: 1 }); }

  // --- this page is called ------------------------------------------------------------------------------------------------
  got(peer, k, m) { if (!m || typeof m.i !== 'string' || !/^\w{4,12}$/.test(m.i)) return; if (k === 'd') this.back(peer, m); else this.ask(peer, m).catch(e => console.warn('call', e)); }
  // Does he want to hear this person at all, and not too often?
  lets(key, now) {
    const { net } = this, W = this.room.W, h = this.heard.get(key); if (W.no.has(key) || W.own.muted.has(key) || net.muted.includes(key) || now < h?.no || now - h?.t < SPACE - 2000 || this.in.size >= MOST) return false; if (!W.own.friends.has(key) && !W.trust(key) && !W.myAlly?.since.has(key)) { this.few = Math.min(FEW, this.few + (now - this.fewT) / SLOW); this.fewT = now; if (this.few < 1) return false; this.few--; }
    this.heard.delete(key); this.heard.set(key, { t: now, no: 0 }); cap(this.heard, 500); return true;
  }
  async ask(peer, m) {
    const { net } = this, R = this.room, key = keyOf(peer), id = m.i, now = SYS.now(), was = this.in.get(id) || this.past.get(id); if (was) { if (was.peer !== peer) return; if (m.x) { if (this.in.has(id)) this.void_(was, 'gone'); } else if (was.game || was.y) this.say(was); return; }
    if (m.x || typeof m.g !== 'string' || !/^[A-Z0-9]{5,8}\.[\w-]{12}$/.test(m.g) || key === R.keys.me || !this.lets(key, now)) return; const S = net.session, q = { id, peer, key, name: this.named(key, peer, m.n), w: m.g, s: -1, side: num(m.q, 0, 3), pass: typeof m.p === 'string' ? clean(m.p, 40) : '', at: now, y: 0, game: null }, [code, w] = m.g.split('.');
    if (S && !S.solo && !S.ended || net.loading || net.quick && net.quick.phase !== 'search' || net.engaged?.()) { this.done(q, 'busy'); return; } this.in.set(id, q); let A = null; for (let i = 0; i < 40 && !(A = net.seek(m.g)[0]); i++) { if (!(i % 20)) R.seek('call' + id, { code, w }, 10e3); await new Promise(r => SYS.later(r, 200)); if (this.in.get(id) !== q || this.room !== R) return; }
    if (!A || A.peer !== peer && lawful(A.w, key, m.d) < 0) { this.in.delete(id); return; } if (net.target?.w === A.w) { this.done(q, 'yes'); return; } if (A.version !== net.version) { this.done(q, 'version'); return; }
    const { name, mode, map, taken, seats, bots, left, phase, lock } = A; q.s = A.front; q.game = { name, mode, map, taken, seats, bots, left, phase, lock }; net.trace(`${q.name} calls this page into a game`); this.say(q); net.tell('called', this.form(q));
  }
  say(q) { this.room?.mail(q.peer, 'd', { i: q.id, y: q.y }); }
  done(q, y) { this.in.delete(q.id); q.y = SAID.indexOf(y); this.past.set(q.id, q); cap(this.past, 60); if (y === 'no') this.heard.set(q.key, { t: SYS.now(), no: SYS.now() + PEACE }); this.say(q); }
  void_(q, why) { this.in.delete(q.id); if (why === 'late') this.done(q, 'late'); if (q.game) this.net.tell('uncalled', { id: q.id, key: q.key, name: q.name, why }); }
  reply(id, a) { const q = this.in.get(id); if (!q?.game || !['yes', 'no', 'busy'].includes(a)) return null; this.done(q, a); return this.form(q); }

  // Every second. A game may be gone, whoever has called may have left it, and nobody waits for ever
  tick(now) {
    const { net } = this, R = this.room; if (!R || !this.busy) return; for (const q of [...this.in.values()]) { if (!q.game) continue; q.miss = net.seek(q.w).length ? 0 : (q.miss || 0) + 1; if (q.miss > 4 || R.left.has(q.peer)) this.void_(q, 'gone'); else if (now - q.at > WAIT) this.void_(q, 'late'); }
    for (const C of [...this.out.values()]) if (net.target?.w !== C.w.split('.')[1]) { this.out.delete(C.id); this.undo(C); C.ok?.('game'); } else if (C.here && [...C.pages.keys()].every(p => R.left.has(p))) this.end(C, 'away'); else if (now - C.at > WAIT + 15e3) this.end(C, 'late');
  }
  // The room is closed
  stop() { for (const q of [...this.in.values()]) this.void_(q, 'gone'); for (const C of this.out.values()) C.ok?.('server'); this.out.clear(); }
}
