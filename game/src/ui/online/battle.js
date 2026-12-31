// The online world and the battle that is fought on this page: beside every battle over the network sits a witness (src/world/witness.js), and what he knows can be read here. Made by war.js, once for the page.
//   const B = new Battle(V)
//   B.state() -> null (no battle, or one without the online world) | { id, why, front, missing, ends, signed, of, sent, done, short, fail } as Witness.state() says it, plus { names: [of those whose game signs nothing], sector: name of the sector or '', brought: W.battle(id) | null as soon as it counts }
//   V.on() says 'battle' when something of it has changed
// What it needs from the connection (src/net): net.card (called for the row of this player when a battle is made up), net.pass(d) and 'pass' { pl, d } (from page to page, for everybody in the battle), net.publish('result', contents), and session.after(world) after every step.
import { Witness, seatRow } from '../../world/witness.js';

export class Battle {
  constructor(V) {
    this.V = V; this.N = null; this.word = ''; this.offs = []; const net = this.net = V.sh.net; if (!net?.on) return; net.witness = this; /* the lobby and the tests find him there */
    net.card = () => V.step === 'in' && V.m.born ? seatRow(V.W, V.now()) : null; this.offs.push(net.on('start', o => this.begin(o)), net.on('pass', o => this.safe(() => this.N?.heard(o.pl, o.d))), net.on('foul', () => this.safe(() => { const N = this.N; if (N && !N.E && !N.why) { N.why = 'foul'; V.tell('battle'); } })));
  }
  safe(f) { try { return f(); } catch (e) { console.warn('witness', e); return null; } } // whatever goes wrong here: the battle goes on
  begin({ opt, me, session }) {
    const V = this.V, net = this.net; if (this.N && !this.N.gone && opt.war?.b && opt.war.b === this.word) { this.safe(() => this.N.move(me)); this.beside(session); return; } /* the same battle, only with a clean state, or in another seat of it */ this.end(); if (!opt.war || !session) return;
    this.word = opt.war.b; this.opt = opt; this.N = this.safe(() => new Witness({ keys: V.keys, name: V.W.me?.(V.now())?.name, opt, me, ver: V.sh.version, clock: () => V.now(), pass: d => net.pass?.(d), publish: async m => net.publish ? net.publish('result', m) : { ok: false, why: 'offline' }, known: id => [...V.W.res?.get(id)?.by.values() || []] })); if (!this.N) return;
    this.N.onchange = () => V.tell('battle'); this.beside(session); this.timer = setInterval(() => this.tick(), 120); V.tell('battle');
  }
  beside(session) { session.after = w => this.safe(() => { const N = this.N; if (!N) return; if (session.solo && !w.over) N.leave(); else N.step(w); }); }
  tick() { const N = this.N; if (!N) return; this.safe(() => N.tick()); if (N.done && !this.brought && !(this.looked > this.V.now() - 2)) { this.looked = this.V.now(); void this.V.front; this.brought = N.id ? this.V.W.battle?.(N.id) || null : null; if (this.brought) this.V.tell('battle'); } if (N.off || N.gone || N.done && this.V.now() > (N.endAt || 0) - N.skew + 900) clearInterval(this.timer); }
  leave() { this.safe(() => this.N?.leave()); }
  state() { const N = this.N; if (!N) return null; const s = N.state(), P = this.opt.teams.flatMap(T => T.players); return { ...s, names: s.missing.map(i => P[i]?.name || ''), sector: s.front >= 0 ? this.V.front.sectors[s.front]?.name || '' : '', brought: this.brought || null }; }
  end() { clearInterval(this.timer); this.N = null; this.word = ''; this.brought = null; this.looked = 0; }
  close() { this.end(); for (const f of this.offs.splice(0)) f?.(); }
}
