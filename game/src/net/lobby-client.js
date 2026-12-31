// The lobby side of the network: everything the pages of ui/lobby.js read and call; the header of that file describes each field. There is no socket in here: messages of the server come in through hear(m), and go out through send(m) and ask(m) of the class that extends this one (client.js).
import * as M from '../ui/modes-def.js';
import { MAX, SYS, clean } from './wire.js';

const seatsOf = s => s.teams.flatMap(T => T.seats);
// The options of a network battle, made once by the host and sent to everybody unchanged: names of the people, their ids (players[].net), one seed for all. The same as roomOpt() of ui/lobby.js, which cannot be read without a page.
export function optOf(setup, guests, seed) {
  const s = structuredClone(setup); for (const q of seatsOf(s)) if (q.who === 'net') q.name = guests.find(g => g.id === q.id)?.name || q.name; const o = M.buildOpt(s, seed ? { seed } : {}), L = seatsOf(s).filter(q => q.who !== 'open' && q.who !== 'closed');
  o.teams.flatMap(T => T.players).forEach((p, i) => { if (L[i]?.who === 'net') { p.net = L[i].id; p.ai = null; } }); o.me = -1; o.net = true; return o;
}
// Standard rules and a random battlefield for a quick match. people = [{ id, name }], one after the other on alternating sides. In the mode front nobody attacks and nobody has dug in more than the other: both have the same works, and when night falls the higher morale wins (rules.front.even)
export async function quickMatch(size, mode, people) {
  const f = mode === 'front', s = M.newSetup(f ? 'front' : 'skirmish', {}); M.setLayout(s, size, 'open'); M.randomMap(s, true); const L = []; for (let k = 0; k < 2; k++) for (const T of s.teams) if (T.seats[k]) L.push(T.seats[k]); people.forEach((p, i) => Object.assign(L[i], { who: 'net', id: p.id, name: p.name })); s.teams.forEach((T, i) => { T.faction = i ? 'east' : 'west'; }); M.colours(s); if (f) Object.assign(s.p, { start: 4000, limit: 30, tickets: 200 });
  const opt = optOf(s, people), F = opt.rules.front; if (F) { F.even = 1; F.fort = F.fort.map(() => 1); } return { setup: s, map: M.mapCode(s.map), opt };
}

export class LobbyClient {
  constructor({ version = 'dev', name } = {}) { this.version = version; this.newest = ''; this.id = ''; this.nameOf = typeof name === 'function' ? name : () => name || ''; this.games = []; this.room = null; this.quick = null; this.lost = null; this.ls = {}; this.sent = 0; }
  get me() { return { id: this.id, name: clean(this.nameOf(), MAX.name) || 'Commander' }; }
  on(k, f) { (this.ls[k] ||= []).push(f); return () => { this.ls[k] = this.ls[k].filter(g => g !== f); }; }
  tell(k, v) { for (const f of (this.ls[k] || []).slice()) f(v); }

  // --- what comes in -----------------------------------------------------------------------------------------------
  hear(m) {
    const now = SYS.now(), R = this.room, people = L => (L || []).map(g => ({ ...g, since: now - (g.ago || 0) })); switch (m.t) {
      case 'games': this.games = m.L; this.newest = m.newest || this.newest; this.tell('games'); break;
      case 'room': { // the host edits his own copy: while a change of his is still on the way, an older one must not come back over it
        const keep = R && R.code === m.r.code && m.r.host === this.id && m.r.ack < this.sent; this.room = { ...m.r, setup: keep ? R.setup : m.r.setup, guests: people(m.g), chat: m.chat || (R?.code === m.r.code ? R.chat : []) }; if (!R || R.code !== m.r.code) this.sent = m.r.ack || 0; this.tell('room'); if (m.chat) this.tell('chat'); break; }
      case 'guests': if (R) { R.guests = people(m.g); if (m.host) R.host = m.host; if (m.phase) { if (m.phase !== R.phase) this.trace?.('the game: ' + m.phase); R.phase = m.phase; R.count = m.count || 0; } this.tell('room'); } break;
      case 'chat': if (R) { R.chat.push(m.m); if (R.chat.length > 200) R.chat.shift(); this.tell('chat'); } break;
      case 'left': { this.trace?.('sent away: ' + m.why); const S = this.session; this.room = null; this.session = null; if (S) S.gone = m.why; /* sent away in the middle of a battle: it ends for him here */ this.lose?.(m.why); this.tell('left', { why: m.why, session: S }); break; }
      case 'quick': { const q = m.q; this.quick = q ? { players: [], looking: 0, map: '', ...q, since: now - (q.ago || 0), until: now + (q.left || 0) } : null; this.tell('quick'); break; }
      case 'again': this.tell('again', { why: m.why }); break;
      case 'lost': this.lost = m.L ? { code: m.L.code, mode: m.L.mode, map: m.L.map, until: now + m.L.left } : null; this.tell('lost'); break;
      case 'make': quickMatch(m.size, m.mode, m.people).then(o => this.send({ t: 'made', k: m.k, ...o })).catch(e => { console.warn('quick match', e); this.send({ t: 'made', k: m.k, bad: 1 }); }); break;
      default: return false; } return true;
  }

  // --- what the pages call -----------------------------------------------------------------------------------------
  list({ host = '' } = {}) { this.watch = clean(host, MAX.name); this.send({ t: 'list', host: this.watch }); }
  async host({ setup, pass = '', open = true }) { this.room = null; return this.ask({ t: 'host', setup, map: M.mapTag(setup.map), pass, open: !!open, name: this.me.name }); }
  async join(id, pass = '') { return this.ask({ t: 'join', id: String(id).slice(0, 12), pass: String(pass), name: this.me.name }); }
  leave() { this.send({ t: 'leave' }); /* also when nothing of the room has arrived yet */ this.room = null; this.session = null; this.sent = 0; this.lose?.('gone'); }
  // The battle is over: back to the lobby it came from, with everybody who comes along. The hub does it as soon as it knows of the end
  back() { const c = this.room?.code; if (!c) return false; this.session = null; let n = 0; const again = () => { const R = this.room; if (!R || R.code !== c || this.session || R.phase !== 'battle' && R.guests.find(g => g.id === this.id)?.state !== 'end' || n++ > 15) return; this.send({ t: 'lobby' }); SYS.later(again, 700); }; again(); return true; }
  setup(s) { const R = this.room; if (!R || R.host !== this.id) return; R.setup = s; this.sent++; this.send({ t: 'setup', setup: s, map: M.mapTag(s.map), k: this.sent, v: R.v }); }
  sit(team, seat) { this.send({ t: 'sit', team, seat }); }
  ready(on) { this.send({ t: 'ready', on: !!on }); }
  colour(c) { this.send({ t: 'colour', c }); }
  kick(id) { this.send({ t: 'kick', id }); }
  say(text) { this.send({ t: 'say', text: clean(text, MAX.chat) }); }
  start(opt) { this.send({ t: 'start', opt }); }
  cancel() { this.send({ t: 'cancel' }); }
  find({ size, mode }) { this.quick = { phase: 'search', since: SYS.now(), until: 0, size, mode, looking: 0, players: [], map: '' }; this.tell('quick'); this.send({ t: 'find', size, mode, name: this.me.name }); }
  stop() { this.quick = null; this.tell('quick'); this.send({ t: 'stop' }); }
  accept() { const p = this.quick?.players.find(q => q.id === this.id); if (p) p.yes = true; this.tell('quick'); this.send({ t: 'accept' }); }
  decline() { this.quick = null; this.tell('quick'); this.send({ t: 'decline' }); }
  rejoin() { const L = this.lost; if (!L) return; this.lost = null; this.tell('lost'); this.send({ t: 'rejoin', code: L.code }); }
  forget() { const L = this.lost; this.lost = null; this.tell('lost'); if (L) this.send({ t: 'forget', code: L.code }); }
}
