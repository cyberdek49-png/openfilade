// The witness. While people fight a battle he sits in every page, signs what this page has seen and keeps what the others have signed. When it is over one of the pages sends everything together as `result` (result.js), and the front moves. No connection and no DOM of his own.
//   const N = new Witness({ keys: K, name, opt, me, ver, pass: d => ..., publish: async contents => ({ ok, id }), known: id => [R, ...], clock: () => seconds })
//     opt      options of the battle as all pages have got them. opt.war = { b: word of the battle, at: when it began, who: [row or 0 for every player] } comes from the hub (net/battle.js), row = seatRow(W): [key, name, born, army, alliance]
//     me       own player number, -1 = looks on: signs nothing and sends nothing. Somebody who has taken over a seat while the battle was running finds himself in the roll of the world (sim/roll.js, command `seat` with k 'new' and his row) and signs from there on
//     pass     to the witnesses of all others in the battle; what comes from them goes into N.heard(player number, d)          known    what has arrived from the boards about this battle: R of result.js, one for everybody who has sent something ([...W.res.get(id)?.by.values() ?? []])
//     name     what he calls himself: under a name that the hub has made up nobody signs
//   N.step(w)     after EVERY step of the world, also while catching up          N.move(me)   the hub has given him another seat in the same battle          N.tick()   a few times a second: looks at one signature, sends what is due          N.leave()   this player goes away before the end: nothing more is signed here
//   N.state() ->  { id ('' in the first minute), why, front (sector or -1), missing: [player numbers of whom nothing is signed yet], ends (it is over), signed: how many have signed the end, of: how many were there at the end, sent, done, short (over too soon to count), brief (it counts, but not for this player: he came in less than three minutes before the end), fail ('' or why it could not be sent), from: second of the battle in which this player came in, 0 = from the beginning }          N.onchange()
//     front -2 = it was opened for a sector, but of another season or on another ground: it brings points, but moves nothing
//     why = '' this battle counts, 'early' it has begun before the first season: practice, nothing is signed; 'none' this player has no card, or it is no battle of the online world; what cardOk says ('mode' 'shape' ...); 'seat' this page finds somebody else in its own seat; 'side' he has fought for another side of this battle before, and now he counts for nobody; 'false' the hub has given him a name that is not his; 'late' this page came when it was over. N.off = nothing of it will change any more
// NOBODY CAN SPOIL IT FOR THE OTHERS: whoever has no card, or one that is no good, or the key of somebody else, is a general to them, and what does not fit is left out before it gets into the common message.
// THE CARD is made after one minute, by every page for itself, and names those who are there then: whoever never got in or left at once is no part of it. ONE SIGNATURE of everybody is enough, the last one (result.js). Whoever comes in later or comes back with a fresh page asks the others for theirs, and the first two of them for what those have signed who have gone.
// WHO COMES LATER is a person of his own from the tick in which the world gives him the seat, with his own time, orders, kills and losses, also when three people have the same seat one after the other. The same key on the same side is the same person, whichever seat he has. On another side he is a general to everybody: nobody fights for both sides.
// WHOEVER STOPS SIGNING while he goes on playing counts as gone from his last signature on. Otherwise somebody who sees that he is losing would only have to keep quiet, and nothing would count for anybody.
import { MIN, seasonOf, tight } from './base.js';
import { LEAST, card, cardId, cardOk, end, endId, enough, eventOf, gather, later, seatOk, sendsAfter, signCard, signEnd, signMinute, stampOk, valid } from './result.js';
import { landOf, practice } from './front.js';
import { groundFor } from './land.js';
import { mapHash } from './maps.js';
import { hash } from '../sim/hash.js';
import { checked } from '../net/keys.js';

const ARMY = ['west', 'east', 'rebel'], TICKS = 1200, WAIT = 5, LONG = 20, AFTER = 45, QUIET = 240, ROOM = 50 /* people in one message at most: forty, and at least ten who came later */;
export const seatRow = (W, now) => { const p = W?.keys && W.me(now); return p ? [p.key, p.name, W.own.born || '', p.army, p.ally?.id || ''] : null; };
// Is this the ground that belongs to the sector? Everything but the light of the day decides about that, and a battle fought somewhere else does not move the front. For more than four a side it is a size larger, if the sector is made for so many
const same = (a, b) => a && ['type', 'theme', 'size', 'seed', 'towns', 'woods', 'rivers', 'flags'].every(k => b[k] === undefined || a[k] === b[k]) && !a.edits;
export function sectorOf(opt) { const s = opt.setup?.sector, at = opt.war?.at || 0; if (!s) return -1; if (!Number.isInteger(s.id) || s.season !== seasonOf(at)) return -2; const S = landOf(s.season).sectors[s.id]; return S && [1, 5, 11].some(n => (n < 2 || n * 2 <= S.seats) && same(opt.setup.map, groundFor(S.map, n))) ? s.id : -2; }
const seat = (r, side) => ({ key: r[0], name: r[1], born: r[2], side, army: r[3], ally: r[4] });
// The rows that can stand on a card, 0 for all others: well made, and no key twice
const rowsOf = opt => { const had = new Set(), S = opt.teams.flatMap((T, i) => T.players.map(() => i)), R = opt.war?.who; return S.map((side, i) => { const r = Array.isArray(R) && R.length === S.length ? R[i] : 0; if (!Array.isArray(r) || r.length !== 5 || !seatOk(seat(r, side), opt.teams.length) || had.has(r[0])) return 0; had.add(r[0]); return r; }); };
// here(i) = is player i on the card? The seats of all others belong to generals
export function cardOf(opt, ver, here = () => true) {
  const R = rowsOf(opt), P = opt.teams.flatMap((T, side) => T.players.map(p => ({ p, side }))), on = i => R[i] && here(i); if (!R.some((r, i) => on(i))) return null; const f = sectorOf(opt);
  return card({ battle: opt.war.b, ver, at: opt.war.at, map: mapHash(opt.setup?.map), mode: opt.mode, layout: opt.teams.map(T => T.players.length), front: f, arms: opt.teams.map(T => f >= 0 ? ARMY.indexOf(T.faction) : -1), seats: P.map((q, i) => on(i) && seat(R[i], q.side)).filter(Boolean), gen: P.filter((q, i) => !on(i)).map(q => [q.side, q.p.ai?.difficulty || 100]) });
}
// One number for each side, more is better: tickets, or rounds won, or how long the middle was held
export const scoreOf = w => { const m = w.game.m || {}, L = w.opt.mode === 'sd' ? m.wins : w.opt.mode === 'squads' ? m.held : null; return w.teams.map((T, i) => Math.max(0, Math.round((L ? L[i] : T.tickets) || 0))); };

export class Witness {
  constructor({ keys, name = '', opt, me = -1, ver = '', pass = () => {}, publish = async () => ({ ok: false }), known = () => [], clock = () => Date.now() / 1000 }) {
    this.K = keys; this.name = name; this.opt = opt; this.me = me; this.ver = ver; this.pass = pass; this.publish = publish; this.known = known; this.clock = clock; this.S = new Map() /* player -> his last signature */; this.M = new Map() /* minute -> what this page has seen */; this.wait = new Map(); this.todo = new Map(); this.at = 0; this.skew = 0; this.C = this.E = null; this.sent = this.done = this.short = false; this.fail = ''; this.sendAt = Infinity; this.onchange = null; this.told = new Map(); this.clocks = []; this.cardAt = 0; this.R = rowsOf(opt); this.side = opt.teams.flatMap((T, i) => T.players.map(() => i)); /* everybody has a number: first the seats from the beginning, then those who came later, in the order of the roll */ this.n = this.R.length; this.seat = this.R.map((_, i) => i); this.same = new Map() /* number -> the one he had before */; this.met = 0; this.roll = null; this.mine = -1; this.early = new Map() /* seat -> what came from there before anybody was known to sit there */; this.last = new Map(); this.asks = 0; this.askAt = Infinity; this.from = 0;
    const C = cardOf(opt, ver); this.why = C ? cardOk(C) : 'none'; if (!this.why && practice(opt.war.at)) this.why = 'early'; this.off = !!this.why; this.front = C ? C.f : -1; if (this.off || me < 0) return; const own = keys && this.R[me]?.[0] === keys.me; if (own && this.R[me][1] === (name || this.R[me][1])) this.mine = me; else this.why = own ? 'false' : opt.war.who[me] ? 'seat' : 'none'; /* he may still find himself in the roll: meet() */
  }
  get now() { return this.clock() + this.skew; }
  // --- what this page sees ---------------------------------------------------------------------------------------------------
  step(w) {
    if (this.off || this.gone) return; const first = !this.at, t = this.at = w.tick; if (first && t > TICKS) this.fresh = t; /* came in later */
    if (w.over && !this.E && t !== w.over.tick) { this.why = 'late'; this.off = true; this.onchange?.(); return; } this.meet(w); if (!this.C) { if (w.over) { this.short = this.done = this.gone = true; this.onchange?.(); return; } if (t < TICKS) return; this.begin(w); if (this.off) return; }
    if (w.over) { if (!this.E) this.finish(w); return; } if (t % TICKS) return;
    const n = t / TICKS, m = { n, hash: hash(w), score: scoreOf(w) }; this.M.set(n, m); this.M.delete(n - 5); if (this.mine >= 0 && this.sits(this.mine)) this.sign(signMinute(this.K, this.id, { ...m, side: this.side[this.mine] }, this.now)); this.again();
  }
  // --- who has taken over a seat since ------------------------------------------------------------------------------------------
  meet(w) {
    const L = w.roll.late; this.roll = w.roll; this.teams = w.teams; for (; this.met < L.length; this.met++) {
      const q = L[this.met], j = this.n + this.met, side = this.side[q.i], r = q.who && seatOk(seat(q.who, side), this.opt.teams.length) ? q.who : 0, old = r ? this.R.findIndex(z => z && z[0] === r[0]) : -1; this.seat[j] = q.i; this.side[j] = side; this.R[j] = old < 0 ? r : 0; if (old >= 0 && this.side[old] === side) this.same.set(j, old);
      if (r && r[0] === this.K?.me && q.i === this.me) this.be(j); /* his key in another seat is somebody else's doing */
      const E = this.early.get(q.i), s = this.last.get(q.i); this.early.delete(q.i); this.last.delete(q.i); if (E) for (const [d, t] of E) if (this.clock() - t < 10) this.heard(q.i, d); if (s && this.R[j] && this.clock() - s[1] < 10) this.weigh(j, s[0]); /* he was a moment ahead of this page */
    }
  }
  // This page is number j. What the others have signed before he does not know yet, and he cannot check it any more
  be(j) { const i = this.R[j] ? j : this.same.get(j) ?? -1; this.mine = this.R[i]?.[1] === (this.name || this.R[i]?.[1]) ? i : -1; this.why = i < 0 ? 'side' : this.mine < 0 ? 'false' : ''; if (this.mine < 0) return void this.onchange?.(); this.from = i < this.n ? 0 : Math.round(this.roll.late[i - this.n].at[0] / 20); this.fresh = this.at; if (this.C) this.ask(); this.onchange?.(); }
  // The hub has given it another seat: until now it has only looked on, or its own was taken while the line was broken
  move(me) { if (me === this.me || this.off) return; this.me = me; const k = this.roll?.last[me] ?? -1; if (k >= 0 && k < this.met && this.roll.late[k].who?.[0] === this.K?.me) this.be(this.n + k); }
  // all numbers of one person, whoever has a seat now, does he sit there, and does he lead men at this moment? Whoever looks on after his side was beaten sits there and signs, but nobody relies on him: he may go any time
  all(i) { const L = [i]; for (const [j, k] of this.same) if (k === i) L.push(j); return L; }
  holder(pl) { const k = this.roll?.last[pl] ?? -1, j = k < 0 ? pl : this.n + k; return this.same.get(j) ?? j; }
  leads(i) { return !this.teams?.[this.side[i]]?.out && this.sits(i); }
  sits(i) { return !!this.roll && this.all(i).some(j => this.roll.row(this.seat[j], j - this.n)[0].length % 2 === 1); }
  ask() { this.pass({ ask: ++this.asks }); this.askAt = this.clock() + 8; if (this.asks < 2) this.cardAt = this.clock() + 3; }
  begin(w) {
    this.C = cardOf(this.opt, this.ver, i => w.roll.here(i, TICKS)); const bad = this.C ? cardOk(this.C) : 'none'; if (bad) { this.why = bad; this.off = true; this.onchange?.(); return; } this.id = cardId(this.C); this.L = this.R.map((r, i) => i < this.n && r && w.roll.here(i, TICKS) ? i : -1).filter(i => i >= 0);
    // Two clocks are never the same. All pages get to this minute at about the same time: whoever is far off goes by the clock of the host, otherwise nobody could make sense of the times
    if (this.fresh) { if (this.mine >= 0) this.ask(); } else { const off = this.C.at + TICKS / 20 - this.clock(); if (Math.abs(off) > 90) this.skew = off; } if (this.at % TICKS) this.again(); /* on the full minute only when this page has written down that minute itself, see step(): the page of the host is always a little ahead, and what it has signed waits here already */ this.onchange?.();
  }
  sign(s) { const old = this.S.get(this.mine); if (later(old, s) !== s) return; this.S.set(this.mine, s); this.pass({ s }); }
  again() { const L = [...this.wait]; this.wait.clear(); for (const [i, s] of L) this.weigh(i, s); }
  finish(w) {
    // of several sides one can be beaten while the others fight on. For its people the battle was over at that moment (result.js, o): whether they look on or go home is all the same
    const secs = Math.round(w.over.tick / 20), H = hash(w), score = scoreOf(w), F = w.teams.map(T => { const t = T.out ? Math.round((T.fell || 0) / 20) : 0; return t < secs - 90 ? t : 0; }), fell = F.filter(Boolean).length <= F.length - 2 ? F : F.map(() => 0), until = i => fell[this.side[i]] || secs; this.at = w.tick; this.ends = { secs, H, score }; for (const i of [...this.todo.keys()]) this.look(i); // everything that has come in, before it is written down who was there
    // what the roll knows of him, as long as there was a sign of him: whoever stops signing counts as gone from his last signature on, and whoever has signed a later minute was still there
    const look = i => { let p = null; for (const j of this.all(i)) { const q = w.roll.of(this.seat[j], fell[this.side[i]] * 20 || w.over.tick, j - this.n); if (q) p = p ? { from: Math.min(p.from, q.from), to: Math.max(p.to, q.to), orders: p.orders + q.orders, kills: p.kills + q.kills, lost: p.lost + q.lost } : q; } if (!p) return null; p.to = Math.min(p.to, until(i)); p.from = Math.min(p.from, p.to); const s = this.S.get(i)?.[2], last = s?.[0] === 'm' ? s[3] * 60 : p.from; if (p.to > last + QUIET) p.to = Math.max(p.from, last); if (last > p.to + 120) p.to = Math.min(until(i), last); if (i !== this.mine && !s) p.to = p.from; /* never signed anything: to the others a general sat there (result.js) */ return p; };
    // who came later: everybody of whom there is a signature and who was there for three minutes, less is worth nothing. Are they too many for one message, then those who were there the longest
    const C = new Map(this.L.map(i => [i, look(i)])), late = this.R.map((r, i) => i).filter(i => this.R[i] && !C.has(i) && this.S.has(i)).map(i => { const p = look(i); if (p && i < this.n) { const A = w.roll.at[i]; p.from = Math.min(p.to, Math.round((A.find((t, k) => k % 2 === 0 && t > TICKS) ?? A[0]) / 20)); } return [i, p]; }).filter(q => q[1] && q[1].to - q[1].from >= 180).sort((a, b) => b[1].to - b[1].from - a[1].to + a[1].from || (this.R[a[0]][0] < this.R[b[0]][0] ? -1 : 1)).slice(0, ROOM - this.L.length).sort((a, b) => a[0] - b[0]); for (const [i, p] of late) C.set(i, p); this.come = new Set(late.map(q => q[0])); this.L.push(...this.come); const P = this.L.map(i => C.get(i));
    this.E = end({ secs, won: w.over.team, hash: H, score, people: P, late: late.map(([i]) => seat(this.R[i], this.side[i])), fell }); this.eid = endId(this.E); const stays = i => { const s = this.S.get(i)?.[2]; return i === this.mine || s?.[0] === 'm' && s[3] * 60 > secs - 150; }; this.fell = new Set(this.L.filter((i, k) => fell[this.side[i]] && P[k].to >= until(i) - 90)); this.here = this.L.filter((i, k) => P[k].to >= until(i) - 90 && (!this.fell.has(i) || stays(i))); this.gone_ = new Set(this.L.filter((i, k) => P[k].to < until(i) - 90 && this.S.has(i))); this.short = secs < LEAST; this.again();
    if (!this.L.includes(this.mine) || this.short) { this.brief = !this.short; this.done = true; this.onchange?.(); return; } this.sign(signEnd(this.K, this.id, this.eid, this.now)); this.endAt = this.now; this.sendAt = this.endAt + WAIT + sendsAfter(this.C, this.K.me); this.onchange?.();
  }
  leave() { if (!this.E) this.gone = true; }
  // --- what the others have signed. Only what fits to one's own battle is kept: a minute with another score stays outside, the last good one counts ------------
  heard(pl, d) {
    if (this.off || this.gone || this.mine < 0 || pl === this.me || !d || typeof d !== 'object' || !Number.isInteger(pl)) return; const i = this.holder(pl); if (!this.R[i]) { const E = this.early.get(pl) || []; if (pl >= 0 && pl < this.n && E.length < 6) this.early.set(pl, [...E, [d, this.clock()]]); return; } if (d.s) this.last.set(pl, [d.s, this.clock()]);
    if (d.ask) {
      const mine = this.S.get(this.mine), t = this.told.get(pl) || []; if (d.ask === 1 && mine && !(this.clock() - t[0] < 3)) { t[0] = this.clock(); this.told.set(pl, t); this.pass({ s: mine, t: this.now, of: [pl, this.S.get(i) || 0] }); }
      // what those have signed who have gone: he cannot ask them any more. The first two who are there tell him, and when he asks again the next two
      const k = this.R.map((r, j) => j).filter(j => this.R[j] && j !== i && this.S.has(j) && this.leads(j)).indexOf(this.mine), n = d.ask - 1; if (k < 0 || k >> 1 !== n || this.clock() - t[1] < 20) return; t[1] = this.clock(); this.told.set(pl, t); const L = [...this.S].filter(([j]) => j !== i && !this.leads(j)).slice(0, 40).map(([j, s]) => [tight(this.R[j][0]), s]); for (let a = 0; a < L.length; a += 4) this.pass({ rest: L.slice(a, a + 4), to: pl }); return;
    }
    if (Array.isArray(d.rest)) { if (d.to === this.me) for (const q of d.rest.slice(0, 4)) { const j = Array.isArray(q) ? this.R.findIndex(r => r && tight(r[0]) === q[0]) : -1; if (j >= 0 && j !== this.mine) this.weigh(j, q[1]); } return; }
    if (this.fresh && typeof d.t === 'number' && d.t > 1.7e9 && d.t < 4e9 && this.clocks.length < 40) { const L = this.clocks; L.push(d.t - this.clock()); L.sort((a, b) => a - b); const off = L[L.length >> 1]; this.skew = Math.abs(off) > 90 ? off : 0; } /* the middle one of all answers: one liar cannot turn his clock */
    if (d.sent) { if (this.E && d.sent === this.eid) this.sendAt = Math.max(this.sendAt, Math.min(this.now, this.endAt + 30) + AFTER); return; } /* somebody has told the same end: wait whether it comes back from the boards, but not for ever */ if (Array.isArray(d.of) && d.of[0] === this.me && d.of[1]) this.weigh(this.mine, d.of[1]); if (d.s) this.weigh(i, d.s);
  }
  weigh(i, s) {
    if (!this.id) { if (Array.isArray(s?.[2])) this.wait.set(i, s); return; } if (!stampOk(this.R[i][0], s, null, this.id) || s[0] < this.C.at - 4 * MIN || s[0] > this.now + 4 * MIN) return; const w = s[2], side = this.side[i], old = this.todo.get(i) || this.S.get(i); if (old && later(old, s) !== s) return;
    if (this.E && w[0] !== 'e') return; /* who was there until when is written down by now */ if (w[0] === 'e') { if (!this.E) { this.wait.set(i, s); return; } if (Math.abs(s[0] - this.now) > 4 * MIN) return; /* one false time would make the message of all worthless */ if (w[2] !== this.eid) { this.other = (this.other || 0) + 1; return; } } else if (w[2] !== side) return; else if (w[0] === 'm') { const m = this.M.get(w[3]); if (m ? m.hash !== w[4] || m.score.join() !== w[5].join() : w[3] * TICKS <= this.at && w[3] * TICKS > (this.fresh || 0)) return; if (!m && w[3] * TICKS > this.at) { this.wait.set(i, s); return; } }
    this.todo.set(i, s);
  }
  look(i) { const s = this.todo.get(i); this.todo.delete(i); if (!s || !checked(eventOf(this.R[i][0], s)) || later(this.S.get(i), s) !== s) return; this.S.set(i, s); if (s[2][0] === 'e' || !this.E) this.onchange?.(); }
  // Is it settled the moment it is read? The same question as result.js asks
  get sure() { return enough(this.L.map(i => ({ s: this.side[i], late: this.come.has(i), gone: this.gone_.has(i), out: this.fell.has(i), signed: this.S.get(i)?.[2][0] === 'e' })), this.E.w); }
  tick() {
    if (this.off || this.gone || this.mine < 0) return; const c = this.clock(); if (this.cardAt && c > this.cardAt) { this.cardAt = 0; if (!this.E) this.sign(signCard(this.K, this.id, this.now, this.side[this.mine])); } if (c > this.askAt) { this.askAt = Infinity; if (this.asks < 4 && !this.E && !this.todo.size && this.R.some((r, i) => r && i !== this.mine && !this.S.has(i) && !this.leads(i) && this.all(i).some(j => { const p = this.roll.of(this.seat[j], this.at, j - this.n); return p && p.to - p.from > 90; }))) this.ask(); } const q = this.todo.keys().next(); if (!q.done) this.look(q.value); if (!this.E || this.busy || !this.L.includes(this.mine) || this.short) return; const t = this.now;
    // what was sent was not enough to settle it, and now it is: once more, with the signatures that came afterwards
    if (this.done) { if (this.weak && this.sure && t < this.endAt + 600) { this.weak = false; this.send(); } return; }
    if (this.known(this.id).some(R => R.eid === this.eid && (R.sure || !this.sure))) { this.done = this.sent = true; this.onchange?.(); return; } /* something else about it, or less than this page has, does not count as told */ const all = !this.todo.size && this.here.every(i => this.S.get(i)?.[2][0] === 'e'), first = this.sendAt <= this.endAt + WAIT + .5; if (all && first ? t < this.endAt + 1 : t < this.sendAt + (this.sure ? 0 : LONG)) return; this.send();
  }
  async send() {
    const sure = this.sure, m = gather(this.C, this.E, new Map(this.L.map(i => [this.R[i][0], this.S.get(i)]))), V = valid(m, { by: this.K.me, at: Math.floor(this.now), now: this.now, birth: 0 }); if (!V.ok) { this.done = true; this.fail = V.why; this.onchange?.(); return; } this.busy = true; this.tries = (this.tries || 0) + 1; let r = null; try { r = await this.publish(m); } catch (e) { r = { ok: false, why: String(e?.message || e) }; }
    this.busy = false; if (r?.ok) { this.sent = this.done = true; this.weak = !sure; this.fail = ''; this.pass({ sent: this.eid }); } else if (this.tries >= 6) { this.done = true; this.fail = r?.why || 'offline'; } else this.sendAt = this.now + 15; this.onchange?.();
  }
  state() { const E = this.E, L = E ? this.here : []; return { id: this.id || '', why: this.why, front: this.front, missing: this.C && !this.why && this.L ? this.L.filter(i => i < this.n && i !== this.mine && !this.S.has(i)) : [], ends: !!E, signed: L.filter(i => this.S.get(i)?.[2][0] === 'e').length, of: L.length, sent: this.sent, done: this.done, short: this.short, brief: !!this.brief, fail: this.fail, from: this.from }; }
}
