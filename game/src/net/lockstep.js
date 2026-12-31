// People on several machines fight one battle: every machine runs the whole simulation, only orders travel (wire.js explains the stream of turns). This is the session of such a battle for the page and for the tests, without any socket: messages come in through feed(), go out through link.
// Every machine keeps all turns with an order in them (past), as the hub does: when the page of the host has gone, any other can go on with the numbering (room.js).
//   new Lockstep({ me, link, from, ms, clock })      me = player index, -1 looks on        link = { send(message), state(request, n, z, packed bytes) }        from = { n, z } place of the state this machine starts from, null = the beginning
//
// How long an order takes: way to the server, up to one turn of waiting there, way back, and the turns this machine keeps in hand so that a late packet does not stop the picture. That reserve is measured all the time: 2 turns on a good line, up to 15 on a very bad one.
// Everybody has his own reserve, so a bad line slows down nobody else. Who falls behind plays faster until he is level again; a computer that is too slow for the battle makes the server lengthen the turns for all (message pace).
import { hash } from '../sim/hash.js';
import { save } from '../sim/save.js';
import { makeStaff, seal, think, tidy } from './session.js';
import { TURN, TURN_MS, MARK, SYS, pack } from './wire.js';
import { slim } from './slim.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const SUB = { general: 'gambit', difficulty: 100 }; // who leads the men of a player who has gone

export class Lockstep {
  constructor({ me = -1, link, from = null, ms = TURN_MS, clock = () => SYS.now() }) {
    this.me = me; this.live = me >= 0; this.link = link; this.clock = clock; this.ms = ms; this.gens = null; this.apply = null; this.w = null; this.turn = from?.n || 0; this.z = from?.z || 0; // next turn to play, extra packets before it that are done
    this.first = { n: this.turn, z: this.z }; this.past = []; this.zs = []; this.n1 = this.turn; this.z1 = this.z; this.buf = []; this.want = 2; this.gaps = []; this.last = 0; this.err = 0; this.dryT = 0; this.out = []; this.mine = []; this.delay = 0; this.asked = []; this.waits = []; this.waitTo = 0; this.hold = null; this.goAt = 0; this.offline = false; this.solo = false; this.box = []; this.here = false; this.ended = false; this.marks = [];
    this.net = { ping: 0, pings: {}, wait: '', waitT: 0, lost: false, pausedBy: '', count: 0, canPause: this.live, turns: 0 };
  }

  // The battle is running already: its state comes over the line and says which place of the stream it belongs to. got = share of it that is here
  place(n, z) { this.turn = this.n1 = n; this.z = this.z1 = z; this.first = { n, z }; this.past = []; this.zs = []; this.buf = []; this.last = 0; }

  // --- what comes from the server ----------------------------------------------------------------------------------
  feed(m) {
    switch (m.t) {
      case 'T': if (m.n !== this.n1) return m.n < this.n1; this.buf.push({ c: m.c || [] }); this.keep(m.c || []); this.beat(); this.hold = null; this.goAt = 0; this.waits = []; break;
      case 'Z': if (m.n !== this.n1 || m.z !== this.z1) return m.n < this.n1 || m.n === this.n1 && m.z < this.z1; this.buf.push({ z: 1, c: m.c }); this.zs.push(m.c); this.z1++; break;
      case 'B': { // everything since a place. Whoever asked twice gets it twice: what is here already is left out
        if (m.n > this.n1 || m.n === this.n1 && m.z > this.z1) return false; let i = 0; for (let n = m.n; n <= m.to; n++) { const e = m.L[i]?.[0] === n ? m.L[i++] : null; let z = n === m.n ? m.z : 0; for (const c of e?.[2] || []) if (n === this.n1 && z++ === this.z1) { this.buf.push({ z: 1, c }); this.zs.push(c); this.z1++; } if (n < m.to && n === this.n1) { this.buf.push({ c: e?.[1] || [] }); this.keep(e?.[1] || []); } } this.last = 0; break; }
      case 'pause': this.hold = { n: m.n, by: m.by || '?', to: m.left ? this.clock() + m.left * 1000 : 0 }; this.goAt = 0; break;
      case 'go': this.goAt = m.s ? this.clock() + m.s * 1000 : 0; this.last = 0; break;
      case 'pace': this.ms = m.ms; this.gaps.length = 0; break;
      case 'wait': this.waits = m.L || []; this.waitTo = m.left ? this.clock() + m.left * 1000 : 0; this.last = 0; break;
      case 'save': this.asked.push(m.id); break;
      case 'more': this.link.send(this.tail(m.n | 0, m.z | 0)); break;
      case 'pings': if (!this.net) break; /* the line is gone, he plays on alone */ this.net.pings = m.L || {}; if (this.me >= 0) this.net.ping = this.net.pings[this.me] || 0; break;
      case 'rights': if (this.net) this.net.canPause = !!m.pause; break;
    } return true; // false = something is missing in between, ask the server to go on from n1, z1
  }
  keep(c) { if (c.length || this.zs.length) { this.past.push([this.n1, c, this.zs]); this.zs = []; } this.n1++; this.z1 = 0; }
  // Everything from a place on, in the words of the hub: for one who has taken over and heard less than this machine
  tail(n, z) { const L = this.past.filter(e => e[0] >= n).map(e => e[0] === n && z ? [n, e[1], e[2].slice(z)] : e); if (this.zs.length) L.push([this.n1, null, this.n1 === n ? this.zs.slice(z) : this.zs]); return { t: 'B', n, z, to: this.n1, L }; }
  // Turns should arrive like the beat of a clock. The longest gaps of the last ten seconds say how many have to be kept in hand
  beat() { const t = this.clock(), g = t - this.last; if (this.last && g < 2500) { this.gaps.push(g); if (this.gaps.length > 100) this.gaps.shift(); if (this.gaps.length > 8) { const L = this.gaps.slice().sort((a, b) => a - b), q = L[Math.min(L.length - 1, Math.floor(L.length * .97))]; const v = clamp(1 + Math.round(q / this.ms), 2, 15); if (v > this.want || v < this.want && this.gaps.length > 60 && q < (this.want - 1.6) * this.ms) this.want = v; } } this.last = t; }

  // --- orders of this player ---------------------------------------------------------------------------------------
  send(c) { tidy(c); if (this.solo) { this.box.push(c); return; } if (this.offline) return; if (!this.out.length) queueMicrotask(() => this.flush()); this.out.push(c); }
  flush() { const L = this.out.splice(0); if (!L.length) return; const t = this.clock(); for (const c of L) { c.p ??= this.me; this.mine.push([t, JSON.stringify(c)]); } if (this.mine.length > 60) this.mine.splice(0, this.mine.length - 60); this.link.send({ t: 'c', L }); }
  // An order of this player is carried out: how long did it take? Orders before it that never came were lost with a broken line
  landed(c) { const s = JSON.stringify(c), i = this.mine.findIndex(e => e[1] === s); if (i < 0) return; const d = this.clock() - this.mine[i][0]; this.mine.splice(0, i + 1); this.delay = this.delay ? this.delay * .8 + d * .2 : d; }
  pause(on) { this.link.send({ t: 'pause', on: !!on }); }
  load(k) { const t = this.clock(); if (this.here || t - (this.loadT || -1e9) < 400) return; this.loadT = t; this.link.send({ t: 'load', k: Math.round(k * 100) / 100 }); }

  // --- the clock of the world --------------------------------------------------------------------------------------
  take(w) {
    this.w = w; this.arrive(); this.gens ||= makeStaff(w); const edge = w.tick % TURN === 0; if (this.solo && (!edge || !this.buf.length)) { seal(this, w); const L = this.box; this.box = []; for (const c of think(w, this.gens)) L.push(tidy(c)); return L; } if (!edge) return think(w, this.gens).map(tidy);
    if (this.asked.length) this.give(w); this.extra(w); const P = this.buf[0]; if (!P) { this.dryT ||= this.clock(); return null; } this.dryT = 0; seal(this, w); this.report(w); this.buf.shift(); this.turn++; this.z = 0;
    const L = []; for (const c of P.c) { if (c.p === this.me) this.landed(c); L.push(c); } for (const c of think(w, this.gens)) L.push(tidy(c)); return L;
  }
  // Extra packets: orders given while everything stands still
  extra(w) { while (this.buf[0]?.z) { const P = this.buf.shift(); this.z++; for (const c of P.c) { if (c.p === this.me) this.landed(c); if (this.apply) this.apply(c); else w.now(c); } } }
  // "Done up to here", now and then with the fingerprint of the world. All machines take it at the same place of the stream
  report(w) { const mark = w.tick % MARK === 0 && w.tick > 0 && !w.over; if (w.over && !this.ended) { this.ended = true; this.link.send({ t: 'end', tick: w.over.tick, team: w.over.team }); } if (mark || this.turn % 3 === 0) { const m = { t: 'a', n: this.turn, z: this.z, o: this.turns - this.want }; if (mark) m.h = [w.tick, hash(w)]; this.link.send(m); } }
  give(w) { const L = this.asked.splice(0), n = this.turn, z = this.z, u = save(w, { gens: this.gens }); slim(u, () => new Promise(ok => SYS.later(ok, 1))).then(pack).then(b => { for (const id of L) this.link.state(id, n, z, b); }).catch(e => console.warn('state', e)); }
  arrive() { if (!this.here) { this.here = true; this.link.send({ t: 'in' }); } }
  get turns() { let n = 0; for (const p of this.buf) if (!p.z) n++; return n; }
  get rate() { if (this.solo) return undefined; const w = this.w, have = this.turns + (w && w.tick % TURN ? .5 : 0), e = have - this.want, k = TURN_MS / this.ms; this.err += (e - this.err) * .1; if (e > 8) return Math.min(12, k * (1 + e * .3)); return k * (1 + clamp(this.err * .06, -.25, .4)); }

  update() {
    this.arrive(); const t = this.clock(), w = this.w, N = this.net; if (!N) return; const edge = !w || w.tick % TURN === 0; if (w && edge) { if (this.buf[0]?.z) this.extra(w); if (this.asked.length && !this.turns) this.give(w); } const still = edge && !this.turns, W = this.waits[0];
    N.turns = this.turns; N.lost = this.offline; N.count = this.goAt ? Math.max(0, Math.ceil((this.goAt - t) / 1000)) : 0; N.pausedBy = this.hold && still && this.turn >= this.hold.n ? this.hold.by : ''; N.pauseT = N.pausedBy && this.hold.to ? Math.max(0, Math.ceil((this.hold.to - t) / 1000)) : 0;
    N.wait = still && !N.pausedBy && !this.goAt ? W ? W.name : this.dryT && t - this.dryT > 1200 ? this.server || 'OpenFilade' : '' : ''; N.waitWhy = N.wait && W ? W.why : ''; N.waitT = N.wait && W && this.waitTo ? Math.max(0, Math.ceil((this.waitTo - t) / 1000)) : 0;
  }
  // The server is gone for good: the battle goes on at this machine alone, and the computer leads the men of all others
  alone() { if (this.solo) return; this.solo = true; this.offline = false; this.net = null; const w = this.w; if (w) for (const P of w.players) if (P.i !== this.me && !P.ai && !P.out) this.box.push({ p: P.i, c: 'seat', k: 'lost', ai: { ...SUB } }); }
  close() { this.closed = true; }
}
