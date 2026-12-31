// What the pages of a battle hand each other beside the battle itself: each tells the others what it has signed of it (src/world/witness.js). All who fight in it hear everything once and in the order in which it was said, also when a line breaks in between, when the hub moves to another page, and for a minute after the end.
// So everybody keeps what was said lately, those too who only look on: their pages show nothing of it, but one of them may have to go on with the hub. Whoever comes to a hub, for the first time or again, tells it which words he has; the hub adds what he is missing and says which of his own it knows; then he says the others once more, and only after that anything new.
//   const H = new Heard({ send, tell })     in the page.     H.begin(name of the battle, [id of each player], me)     H.say(d) -> is it on its way?     H.got(message)     H.come(new line) a hub can be reached     H.pack() -> what a new hub in this page has to know     tell({ pl, d })
//   const S = new Said({ who, L, there })     at the hub.     S.say(client, message)     S.come(client, message)     S.over() the battle has ended     S.shut = nothing more is said     there() -> the clients that can be reached: { id, sendText(text) }
// To the hub go  pass { i, d }  and  passed { L: [i, ...] },  from it come  pass { pl, i, d }  and  passed { L: [those of his own] }.   i = the word by which something said is known, pl = number of the player: the hub knows it, nobody can write another one.
import { SYS } from './wire.js';
import { word } from './secret.js';
const LONG = 1200, KEEP = 90e3, AFTER = 75e3, MOST = 600;

export class Heard {
  constructor({ send, tell }) { this.send = send; this.tell = tell; this.k = ''; this.who = []; this.me = -1; this.L = []; this.Q = []; this.tok = 10; this.tt = 0; this.w = word(6); this.n = 0; this.held = true; /* until the hub has said what it knows */ }
  begin(k, who, me) { if (k !== this.k) { this.k = k; this.L = []; this.Q = []; } this.who = who; this.me = me; this.come(); }
  say(d) { let s = ''; try { s = JSON.stringify(d); } catch { return false; } if (!this.k || this.me < 0 || !s || s.length > LONG) return false; const e = [this.me, this.w + (this.n++).toString(36), JSON.parse(s), SYS.now()]; this.L.push(e); this.Q.push(e); this.go(); return true; }
  seat(i, id) { this.who[i] = id; } // somebody has taken over the army of a general
  // Ten at once and one in a second after that: more the hub does not take
  go() { if (this.held) return; const now = SYS.now(); this.tok = Math.max(this.tok, Math.min(10, this.tok + (now - this.tt) / 1000)); this.tt = now; SYS.stop(this.T); while (this.Q.length && this.tok >= 1) { const [, i, d] = this.Q[0]; if (!this.send({ t: 'pass', i, d })) return; /* the line is down: as soon as it stands again come() says it */ this.tok--; this.Q.shift(); } if (this.Q.length) { this.T = SYS.later(() => this.go(), 1000); this.T?.unref?.(); } }
  come(fresh) { if (!this.k) return; const now = SYS.now(); this.held = true; if (fresh) { this.tok = 18; this.tt = now; } /* a new line: the hub counts anew */ this.L = this.L.filter(e => now - e[3] < KEEP * 1.5); this.send({ t: 'passed', L: this.L.map(e => e[1]) }); }
  known(m) { const now = SYS.now(), S = new Set(Array.isArray(m.L) ? m.L : []); this.Q = this.L.filter(e => e[0] === this.me && !S.has(e[1]) && now - e[3] < KEEP); this.held = false; this.go(); }
  got(m) { if (m.t === 'passed') return this.known(m); if (!Number.isInteger(m.pl) || typeof m.i !== 'string' || this.L.some(e => e[0] === m.pl && e[1] === m.i)) return; this.L.push([m.pl, m.i, m.d, SYS.now()]); if (this.L.length > MOST) this.L.shift(); if (this.me >= 0) this.tell({ pl: m.pl, d: m.d }); }
  pack() { return this.k ? { who: this.who, L: this.L.slice() } : null; }
}

export class Said {
  constructor({ who, L = [], there }) { this.who = new Map(who.map((id, i) => [id, i]).filter(([id]) => id)); this.L = L; this.there = there; this.Q = []; this.T = null; this.until = Infinity; }
  seat(i, id) { for (const [k, v] of this.who) if (v === i) this.who.delete(k); this.who.set(id, i); }
  over() { if (this.until === Infinity) this.until = SYS.now() + AFTER; }
  get shut() { return SYS.now() > this.until; }
  say(c, m) {
    const pl = this.who.get(c.id), now = SYS.now(), { i, d } = m; if (pl === undefined || this.shut || typeof i !== 'string' || i.length > 16 || this.L.some(e => e[0] === pl && e[1] === i)) return; const B = c.words ||= { n: 20, t: now }; B.n = Math.min(20, B.n + (now - B.t) / 1000); B.t = now; if (B.n < 1 || (JSON.stringify(d)?.length ?? 1e9) > LONG) return; B.n--;
    const e = [pl, i, d, now]; this.L.push(e); while (this.L[0][3] < now - KEEP || this.L.length > MOST) this.L.shift(); this.Q.push(e); this.go();
  }
  // Until he has said what he knows already nothing goes to him: otherwise he would hear the new before the old
  come(c, m) { const pl = this.who.get(c.id), have = new Set(Array.isArray(m.L) ? m.L.slice(0, MOST) : []); if (this.shut) return; c.hears = true; for (const e of this.L) if (e[0] !== pl && !have.has(e[1]) && !this.Q.includes(e)) c.sendText(this.text(e)); c.sendText(JSON.stringify({ t: 'passed', L: this.L.filter(e => e[0] === pl).map(e => e[1]) })); }
  text([pl, i, d]) { return JSON.stringify({ t: 'pass', pl, i, d }); }
  // All of them sign at the same moment. Forty people times forty would be half a million letters at once out of the page of the host, and the orders would have to wait behind them: so many go one after the other
  go() { if (this.T) return; const C = [...this.there()].filter(c => c.hears), many = C.length > 10; for (const e of this.Q.splice(0, many ? 1 : 1e9)) { const s = this.text(e); for (const c of C) if (this.who.get(c.id) !== e[0]) c.sendText(s); } if (!this.Q.length) return; this.T = SYS.later(() => { this.T = null; this.go(); }, 125); this.T?.unref?.(); }
}
