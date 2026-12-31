// The connection to a hub (hub.js), here the one of a server of OpenFilade (server/relay.mjs): one WebSocket that finds its way back when the line breaks, the lobby on top of it (lobby-client.js), and the running battle (lockstep.js). Without a server the hub runs in the page of one of the players: room.js and direct.js put another line under the same thing.
//   const net = new Net({ version, name: () => settings.get('name') })        net.state 'none' = this copy of the page did not come from such a server and cannot reach one
// The server writes its address into the page it hands out: <meta name="openfilade-relay" content="/ws">. For tests and for a page from somewhere else:  ?relay=ws://host:port/ws
//   net.on('foul', e => ...)      e = { why: 'name' | 'less' | 'many', name of the host }     the page of the host passes on what cannot be right (lockstep.js, wrong): this page does not sign the battle
//   net.on('start', o => ...)     o = { opt, me, session, state, again, late = he comes into a running battle and is to take over the army of a general }     a battle begins: state = promise of the bytes of a running one to start from (joining, coming back), session.got = share of them that is here, again = this machine had gone wrong and gets a clean state
//   net.session                   the running battle, its session.net is what the interface shows
//   net.card = () => row | null   who this player is in the online world: with it his battles count (hub.js)
//   net.pass(d) -> boolean        something for the pages of all others who fight in this battle, up to 1200 letters as JSON: nothing gets lost, everything keeps its order, up to a minute after the end (pass.js).     net.on('pass', ({ pl, d }) => ...) what they say
//   net.diary                     what has happened on the way, the last lines of it: [when, what, how often]
//   net.line                      the line to the hub itself: 'none' 'off' 'connecting' 'on' 'failed'. net.state says the same to the pages, or how it stands with the room (room.js)
import { LobbyClient } from './lobby-client.js';
import { Lockstep } from './lockstep.js';
import { PROTO, SYS, cut, due, headOf, undue, unpack } from './wire.js';
import { fat } from './slim.js';
import { fair, sound, tame } from './tame.js';
import { Heard } from './pass.js';

const RETRY = [250, 500, 1000, 2000, 3000, 4000, 5000], GIVE_UP = 75e3; export const SILENT = 9000, LOADING = 60e3;
const word = n => { const a = new Uint8Array(n); globalThis.crypto.getRandomValues(a); return [...a].map(b => (b % 36).toString(36)).join(''); };
// Secret of this player: it proves who comes back into a battle. A second tab of the same browser gets its own.
export const slot = (k, v) => { for (const s of ['sessionStorage', 'localStorage']) try { if (v === undefined) { const o = globalThis[s]?.getItem(k); if (o) return o; } else globalThis[s]?.setItem(k, v); } catch { /* storage is switched off */ } return v; };
export const address = () => { const L = globalThis.location, q = new URLSearchParams(L?.search || '').get('relay'); if (q) return q; const m = globalThis.document?.querySelector?.('meta[name="openfilade-relay"]')?.content; return m && /^http/.test(L?.protocol) ? L.protocol.replace('http', 'ws') + '//' + L.host + m : ''; };

export const secretWord = word;

export class Net extends LobbyClient {
  constructor({ version, name, where, key, socket = globalThis.WebSocket, quiet = false } = {}) {
    super({ version, name }); this.url = where ?? address(); this.where = this.url.replace(/^wss?:\/\//, '').replace(/\/.*$/, ''); this.way = 'server'; this.Socket = socket; this.state = this.line = this.url && socket ? 'off' : 'none'; this.why = ''; this.key = key || slot('openfilade.key') || word(24); this.tab = word(8); this.asks = new Map(); this.q = 0; this.session = null; this.tries = 0; this.down = 0; this.coming = null; this.quiet = quiet; this.heard = 0; this.fixed = !!key; this.until = 0; this.diary = []; this.handed = new Heard({ send: m => this.send(m), tell: o => this.tell('pass', o) });
    globalThis.document?.addEventListener?.('visibilitychange', () => { if (this.room) this.send({ t: 'away', on: document.hidden }); }); globalThis.document?.addEventListener?.('securitypolicyviolation', e => { if (String(e.effectiveDirective).startsWith('connect')) this.barred = true; });
  }
  // For whoever has to find out why a line did not hold: the tests print it, a player reads it in the console
  trace(s) { const L = this.diary, now = SYS.now(), o = L.at(-1); if (o?.[1] === s) { o[2]++; return; } L.push([now, s, 1]); if (L.length > 120) L.shift(); }
  set(line, why = '') { if (this.line === line && this.why === why) return; this.trace(`line ${line} ${why}`); this.line = line; this.why = why; this.show(line, why); }
  // What the pages see of it
  show(state) { this.state = state; this.tell('state'); }

  // --- the line ----------------------------------------------------------------------------------------------------
  connect(where) { if (where) { this.url = where; this.where = where.replace(/^wss?:\/\//, '').replace(/\/.*$/, ''); } if (!this.url || !this.Socket) { this.set('none'); return Promise.resolve(false); } return this.dial(); }
  dial() { if (this.line === 'on') return Promise.resolve(true); this.wanted = true; this.old = this.barred = false; return this.up ||= new Promise(ok => { this.upOk = v => { this.up = null; this.upOk = null; ok(v); }; this.open(); }); }
  open() {
    SYS.stop(this.timer); if (!this.session) this.set('connecting'); let s; try { s = this.plug(); } catch (e) { this.barred = e?.name === 'SecurityError'; this.failed(); return; } this.sock = s; s.binaryType = 'arraybuffer'; const late = due(() => { if (this.sock === s && this.line !== 'on') this.cutOff('no answer to the call'); }, this.respite);
    s.onopen = () => { this.heard = SYS.now(); const S = this.session; this.raw(this.hello(S && !S.solo && !this.coming ? { at: { n: S.n1, z: S.z1 } } : {})); };
    s.onmessage = e => { if (this.sock !== s) return; this.heard = SYS.now(); const d = e.data; if (typeof d === 'string') { let m; try { m = JSON.parse(d); } catch { return; } this.got(m); } else if (d instanceof ArrayBuffer || ArrayBuffer.isView(d)) this.bytes(new Uint8Array(d)); else this.got(d); };
    s.onclose = () => { undue(late); if (this.sock === s) { this.sock = null; this.failed(); } }; s.onerror = () => {};
  }
  plug() { return new this.Socket(this.url); }
  // in = the game this page believes to be in: its battle may have begun while the line was down
  hello(at) { const R = this.room?.code || this.coming?.code, S = this.session, card = this.row(true); this.carded = JSON.stringify(card); if (at?.at) at.at.h = S.here ? 1 : 0; return { t: 'hello', proto: PROTO, v: this.version, key: this.key, tab: this.tab, name: this.me.name, ...(card ? { card } : {}), ...(R ? { in: R } : {}), ...(S?.solo && S.ended ? { end: 1 } : {}), ...at }; }
  pass(d) { return this.handed.say(d); }
  cutOff(why) { this.trace('hangs up: ' + why); const s = this.sock; this.sock = null; try { s?.close(); } catch { /* never opened */ } this.failed(); }
  // The line is down: try again for a while, longer when there is something to go back to
  failed() {
    const was = this.line === 'on', S = this.session && !this.session.solo ? this.session : null; for (const f of this.asks.values()) f({ ok: false, why: 'server' }); this.asks.clear(); if (this.old || !this.wanted) { this.set('failed', this.old ? 'old' : 'server'); this.upOk?.(false); return; } if (was) { this.down = SYS.now(); this.tries = 0; } if (S) S.offline = true;
    const keep = S || this.room || this.quick || was; if (keep && SYS.now() - this.down < (S ? GIVE_UP : 25e3) || SYS.now() < this.until) { this.set('connecting'); this.timer = SYS.later(() => this.open(), RETRY[Math.min(this.tries++, RETRY.length - 1)] * (.8 + Math.random() * .4)); return; }
    this.set('failed', this.barred ? 'blocked' : 'server'); this.upOk?.(false); this.lose('lost'); if (S) S.alone(); if (this.room && !S) { this.room = null; this.tell('left', { why: 'lost' }); } if (this.quick) { this.quick = null; this.tell('quick'); }
  }
  raw(m) { if (this.sock?.readyState !== 1) return false; try { this.sock.send(m instanceof Uint8Array ? m : JSON.stringify(m)); return true; } catch { return false; } }
  send(m) { return this.line === 'on' && this.raw(m); }
  async ask(m) { if (this.line !== 'on' && !await this.dial()) return { ok: false, why: 'server' }; const q = ++this.q; return new Promise(ok => { const t = due(() => { this.asks.delete(q); ok({ ok: false, why: 'server' }); }, this.respite); this.asks.set(q, r => { undue(t); this.asks.delete(q); ok(r); }); if (!this.raw({ ...m, q })) this.asks.get(q)?.({ ok: false, why: 'server' }); }); }
  close() { this.wanted = false; SYS.stop(this.timer); SYS.stop(this.pulse); const s = this.sock; this.sock = null; try { s?.close(); } catch { /* gone already */ } this.set(this.url ? 'off' : 'none'); }
  // Nothing heard for some seconds although a battle runs: the line is dead even if nobody said so (changed network, sleep)
  // While this page stands still itself (it builds a world, or the computer slept) nobody reads its post: that is no silence of the line
  // The hub may run in the page of a player (room.js, direct.js). That one stands still for seconds while it builds the world of a new battle: until the first turn has come nobody is surprised at silence
  get patience() { return SILENT; }
  // So long a hub may take for an answer
  get respite() { return SILENT; }
  get loading() { const S = this.session, R = this.room; return !!this.coming || (S ? !S.solo && !S.n1 : !!R && R.phase !== 'lobby'); }
  beat() { const S = this.session, now = SYS.now(), late = now - this.beatT - 1500; this.beatT = now; if (late > 400) this.heard += late; if (this.line !== 'on' || !(S && !S.solo || this.room)) return; this.heard = Math.max(this.heard, (this.sock?.lane || this.sock)?.seen || 0); const quiet = now - this.heard; if (quiet > this.patience) this.cutOff(`nothing heard for ${Math.round(quiet / 1000)} s`); else if (quiet > 2400) this.sock?.ping?.(); /* a hub that has given this line up says so at once when it is asked */ }

  // --- messages ----------------------------------------------------------------------------------------------------
  got(m) {
    if (!m || typeof m !== 'object') return; tame(m); if (m.q && this.asks.has(m.q)) { this.asks.get(m.q)(m.ok ? { ok: true, ...(m.code ? { code: m.code } : {}), ...(Number.isInteger(m.seat) ? { seat: m.seat } : {}) } : { ok: false, why: m.why || 'server', lock: m.lock }); if (m.t === 're') return; }
    switch (m.t) {
      case 'hi': this.trace(`the hub knows this page: battle ${m.battle | 0}, room ${m.room | 0}`); this.until = 0; this.id = m.id; this.newest = m.newest || ''; this.key = m.key || this.key; if (!this.fixed) slot('openfilade.key', this.key); this.tries = 0; this.beatT = SYS.now(); SYS.stop(this.pulse); { const again = () => { this.beat(); this.pulse = SYS.later(again, 1500); this.pulse?.unref?.(); }; this.pulse = SYS.later(again, 1500); this.pulse?.unref?.(); } if (this.session && !m.battle) { const S = this.session; S.offline = false; this.lose('over'); if (!S.solo) { this.session = null; S.alone(); } } else if (this.session) this.session.offline = false; if (this.room && !m.room && !m.battle) { this.room = null; this.set('on'); this.tell('left', { why: 'lost' }); } this.set('on'); this.upOk?.(true); if (this.quick?.phase === 'search') this.send({ t: 'find', size: this.quick.size, mode: this.quick.mode, name: this.me.name }); if (this.watch !== undefined) this.list({ host: this.watch }); if (m.battle === 1 && this.session?.here) this.send({ t: 'in' }); /* his world may have become ready between the greeting and this answer, and then nobody has heard of it: the battle would wait for him for ever */ if (m.battle || m.room) this.handed.come(true); return;
      case 'busy': if (!this.twice && !m.own) { this.twice = true; const s = this.sock; this.sock = null; s.close(); this.timer = SYS.later(() => this.open(), 1300); return; } this.twice = false; this.key = word(24); this.fixed = true; try { globalThis.sessionStorage?.setItem('openfilade.key', this.key); } catch { /* no storage */ } { const s = this.sock; this.sock = null; s.close(); } this.open(); return; // the same browser is here already: the page that was just closed, or really another tab
      case 'old': this.old = true; this.why = 'old'; this.newest = m.newest || ''; this.sock?.close(); return;
      case 'start': if (!fair(m.opt)) { this.trace('a battle that nobody can build'); this.leave(); this.tell('left', { why: 'lost' }); return; } this.trace(`start, place ${m.me}${m.state ? ', with a state' : ''}${m.again ? ', once more' : ''}`); this.begin(m); return;
      case 'pass': case 'passed': this.handed.got(m); return;
      case 'done': if (this.session && !this.session.solo) this.session.alone(); return; // the battle is over and the hub stops counting: what is still to be seen goes on here alone
      case 'desync': if (!this.quiet) console.warn(`this machine went another way at tick ${m.tick}, it gets a clean state`); return;
    }
    if (this.hear(m)) return; const S = this.session; if (S && S.feed(m) === false) this.send({ t: 'from', n: S.n1, z: S.z1 });
  }

  back() { if (this.link) this.link.dead = true; return super.back(); }

  // --- a battle ----------------------------------------------------------------------------------------------------
  // The page begins to load at once, while the state of a running battle is still on its way. If that has to be asked for anew (its giver has gone, a line broke) the page does not notice
  begin(m) {
    const R = this.room; if (R && R.code === m.code && R.phase !== 'battle') { R.phase = 'battle'; R.count = 0; for (const g of R.guests) if (g.state !== 'lost') g.state = 'load'; } // START says it, the new list of the guests comes only behind it. If the host goes just now, whoever goes on with the hub has to know that this is a battle and no lobby any more
    if (this.quick) { this.quick = null; this.tell('quick'); } if (this.lost) { this.lost = null; this.tell('lost'); } const C = this.coming; if (C && C.code === m.code && C.S === this.session) { C.S.offline = false; if (m.state) { C.id = m.state; C.parts = []; } else { this.coming = null; C.S.place(0, 0); C.ok(null); } return; }
    this.lose('gone'); if (this.link) this.link.dead = true; this.session = null; const S = this.make(m, null), O = m.opt; let state = null; this.handed.begin(O?.war?.b || m.code + ' ' + O?.seed, (O?.teams || []).flatMap(T => T.players.map(p => p.net || '')), m.me); for (const [i, q] of S.sit) this.handed.seat(i, q[0]); if (m.state) { const D = this.coming = { id: m.state, code: m.code, S, parts: [], got: 0, size: 0 }; S.got = 0; state = new Promise((ok, no) => { D.ok = ok; D.no = no; }); state.catch(() => {}); } const go = () => { if (this.session === S) this.tell('start', { opt: m.opt, me: m.me, session: S, state, again: !!m.again, late: !!m.late }); }; if (this.sock?.flush) { this.sock.flush(); SYS.later(go, 120); } else go(); /* this page will hardly do anything else for some seconds now: first the hub has to know that START has arrived, its page waits for that before it builds its own world */
  }
  // Calling one person into the game of this page (ring.js) goes only where everybody meets
  async call() { return 'server'; }
  reply() { return null; }
  get calls() { return []; }
  // In whose page the hub of this game runs: { id, name, key }. With a server in between it is the host who has to answer for the game
  get carrier() { const R = this.room; return { id: R?.host || '', name: R?.guests.find(g => g.id === R.host)?.name || '', key: '' }; }
  // The state will not come any more
  lose(why) { const C = this.coming; this.coming = null; C?.no(new Error('net.left.' + why)); }
  make(m, from) { const link = this.link = { dead: false, send: o => !link.dead && this.send(o), state: (id, n, z, b) => { if (!link.dead) for (const f of cut(id, n, z, b)) this.raw(f); } }; const S = this.session = new Lockstep({ me: m.me, link, from, ms: m.ms }); S.server = this.where; S.feed({ t: 'rights', pause: m.me >= 0 }); S.onseat = (i, q) => { this.handed.seat(i, q[0]); this.tell('seat', { i, id: q[0], name: q[1] }); }; S.onfoul = (why, c) => { const R = this.room; this.trace(why === 'name' ? 'an order in the name of this page that it has not given: ' + JSON.stringify(c).slice(0, 160) : why === 'less' ? 'orders of this page do not come back' : 'more orders of one player than the rules allow'); this.tell('foul', { why, ...this.carrier }); }; if (Array.isArray(m.who)) for (const e of m.who) if (Array.isArray(e)) S.seated(e[0], e[1]); return S; }
  bytes(u) {
    const h = u[0] === 1 && u.length > 5 ? headOf(u) : null, C = this.coming; if (!h || !C || h.id !== C.id) return; if (h.first) { C.parts = []; C.got = 0; C.size = h.size; C.S.place(h.n, h.z); } C.parts.push(h.body.slice()); C.got += h.body.length; C.S.got = Math.max(C.S.got, C.got / Math.max(1, C.size)); if (!h.last) return;
    this.coming = null; const all = new Uint8Array(C.got); let at = 0; for (const p of C.parts) { all.set(p, at); at += p.length; } unpack(all).then(fat).then(u => { if (!sound(u)) throw new Error('signs'); return u; }).then(C.ok, e => { console.warn('state', e); if (this.session !== C.S) { C.no(e); return; } this.coming = C; this.send({ t: 'badstate' }); });
  }
}
