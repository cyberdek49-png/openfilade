// One running battle at the hub (hub.js), that is on the server or in the page of the host. The hub simulates nothing: it numbers the turns, puts the orders of all players into one order, sends them round and keeps them (wire.js explains the stream). Besides that it
//   waits for those who load, who have dropped out for a moment or who fall far behind, but never for long            makes the turns longer when a computer is too slow
//   hands the men of a player who has gone to the computer or to his teammates, and gives them back when he returns     (command `seat`, sim/rules.js)
//   lets people join later: somebody who is level sends his state, the newcomer gets that and all turns since then. Nobody there who could send one: all turns from the beginning
//   gives a newcomer the army of a computer general, or that of somebody who has gone for good (he said so, or has not been back for a quarter of an hour): free(army, arms) -> which seat. The side with fewer people comes first, then the army with the most men left (men, if the hub knows the world), seat(c, pl, ...) it is his. The general leads on until the newcomer is level, then the order `seat` with k 'new' carries his name, his id and his row (hub.js, card)
// More than CROWD people: nobody is waited for while the battle runs, whoever falls behind or drops out catches up by himself, and after some seconds a general leads his men. Otherwise forty people would stand still more often than they fight. At the beginning it is enough if three quarters are there
//   compares the fingerprints of the worlds. Whoever differs from the majority gets a clean state from one of them
// restore() goes on with a battle whose hub has gone, from what one of its players has heard (room.js). line = the hubs it has had: [call sign, up to which turn]. A place { n, z, s } is worth something only if it lies on that line.
// A player: { id = who sits there or null, team, ai = the general of the options, out = a general or a teammate leads there just now }
// A member M: { id, name, c = his connection (hub.js) or null, pl = player index, -1 looks on, me = the one his page has been told, fresh = { name, row } he has just come and is not level yet, state 'load' | 'join' | 'in' | 'lost', since, k = share loaded, n, z = done up to there, o = turns in hand beyond need, feed = gets the running turns, gone = somebody else leads his men, slow, bad }
import { TURN, TURN_MS, MARK, headOf, MAX, SYS, STEER } from './wire.js'; import { early } from '../sim/roll.js';
export const TIME = { look: 40e3, grace: 12e3, away: 3e3, again: 25e3, load: 600e3, lag: 15e3, empty: 180e3, pause: 120e3, state: 20e3, after: 200 };
const LAG = 30, LEVEL = 12, SUB = { general: 'gambit', difficulty: 100 }, CROWD = 8, MANY = { grace: 8e3, load: 15e3, longest: 120e3, behind: 300 }, GIVEN = 900e3;

// What such an order of a man who is led by hand can say
const HAND = ['mx', 'my', 'b', 'x', 'y', 'h', 'yaw', 'pitch', 'z', 'e'];

export class Battle {
  constructor(room, opt, { turn = TURN_MS, ready = m => m, say = () => {}, changed = () => {}, done = () => {} } = {}) {
    this.ready = ready; this.room = room; this.opt = opt; this.base = this.ms = turn; this.note = say; this.changed = changed; this.onDone = done; this.n = 0; this.box = []; this.zs = []; this.log = []; this.M = new Map(); this.phase = 'load'; this.t0 = SYS.now(); this.paused = null; this.goAt = 0; this.holding = false; this.reqs = new Map(); this.rq = 1; this.marks = new Map(); this.good = new Map(); this.hot = this.cool = 0; this.sec = 0; this.dead = false; this.desyncs = 0; this.stats = { turns: 0, orders: 0, held: 0 };
    this.players = opt.teams.flatMap((T, t) => T.players.map(p => ({ id: p.net || null, team: t, ai: p.ai || null, out: !p.net }))); this.sent = JSON.stringify(opt); this.first = { n: 0, z: 0 }; this.line = []; this.cut = null; this.stay = []; this.openT = 0; this.spoke = false; this.sat = [] /* [seat, [id, name, row]] of everybody who has taken over an army, in this order */; this.mostT = 0; this.hands = new Map(); this.men = () => 1;
  }
  get big() { let n = 0; for (const M of this.M.values()) if (M.pl >= 0) n++; return n > CROWD; }
  get grace() { return this.big ? MANY.grace : TIME.grace; }
  // --- seats that somebody can take over ----------------------------------------------------------------------------
  // The waves of the enemy in DEFEND are no army that somebody could lead
  open_(i, now = SYS.now()) { return this.vacant(i, now) && this.men(i) > 0; }
  vacant(i, now = SYS.now()) { const P = this.players[i], M = P.id && this.M.get(P.id); if (this.opt.rules?.mode === 'defend' && P.team === 1) return false; return M ? !M.c && M.gone && now - M.since > (M.fresh ? 30e3 /* he has never led it */ : GIVEN) : P.out; }
  // How many armies there are to take over, on each side
  get lefts() { const L = this.opt.teams.map(() => 0); if (this.phase !== 'over' && this.phase !== 'done') this.players.forEach((P, i) => { if (this.open_(i)) L[P.team]++; }); return L; }
  // What has somebody been in this battle? [his side or -1, how many armies he has had]. The same key is the same person, whatever page he sits at
  been(id, key) { let side = -1, n = 0; const W = this.opt.war?.who || [], hit = (i, q, r) => { if (this.players[i] && (q === id || key && r?.[0] === key)) { side = this.players[i].team; n++; } }; this.opt.teams.flatMap(T => T.players).forEach((p, i) => hit(i, p.net, W[i])); for (const [i, q] of this.sat) hit(i, q[0], q[2]); return [side, n]; }
  // On the side where the fewest people fight, there the army with the most men. army >= 0: on the front only a side that wants this army (arms). Whoever has fought for one side never gets an army of another, and nobody gets a third one: else somebody could go from army to army and spoil them all
  // wish = the side he has been called to, if there is an army for him
  free(army = -1, arms = [], id, key, wish = -1) { if (this.phase === 'over' || this.phase === 'done') return -1; const [side, had] = this.been(id, key), T = this.opt.teams.map(() => 0); if (had > 1) return -1; this.players.forEach((P, i) => { if (P.id && !this.vacant(i)) T[P.team]++; }); const F = this.players.map((P, i) => this.vacant(i) ? this.men(i) : 0), L = this.players.map((P, i) => i).filter(i => F[i] > 0 && (side < 0 || side === this.players[i].team) && (army < 0 || !arms.length || !(arms[this.players[i].team] >= 0) || arms[this.players[i].team] === army)); return L.sort((a, b) => (this.players[b].team === wish) - (this.players[a].team === wish) || T[this.players[a].team] - T[this.players[b].team] || F[b] - F[a] || a - b)[0] ?? -1; }
  seat(c, i, fresh) { const P = this.players[i], old = P.id && this.M.get(P.id), was = this.M.get(c.id); if (old) old.pl = -1; P.id = c.id; if (was) this.M.delete(c.id); const M = this.member(c.id, fresh.name, c); M.gone = P.out = true; M.fresh = fresh; M.me = null; this.changed(); return M; }
  // Was he one of those who fight, and has somebody else his army now?
  ousted(M) { return M.pl < 0 && (!!M.fresh || this.been(M.id)[1] > 0); }

  member(id, name, c) { const pl = this.players.findIndex(p => p.id === id), M = { id, name, c, pl, state: 'load', since: SYS.now(), k: 0, n: 0, z: 0, o: 0, feed: false, gone: pl >= 0 && this.players[pl].out && this.n > 0, fresh: null, tok: 60, slow: 0, bad: 0, held: 0, waited: 0, pauses: 0, bytes: 60e3, bt: SYS.now(), end: 0 }; this.M.set(id, M); return M; }
  // Building the world keeps the page of the host busy for seconds, and nobody hears anything from it meanwhile: first all the others have to know that it begins
  start(guests) { const own = [], t = SYS.now(), go = () => { if (this.dead) return; if (SYS.now() - t < 6000 && [...this.M.values()].some(M => M.c && !M.c.conn?.local && !M.told)) { SYS.later(go, 40); return; } for (const M of own) if (M.c && !M.feed) this.open(M, 0); }; for (const g of guests) { const M = this.member(g.id, g.name, g.c); if (!g.c) M.state = 'lost'; else if (g.c.conn?.local) own.push(M); else this.open(M, 0); } if (own.length) SYS.later(go, 40); this.due = SYS.now() + this.ms; this.timer = SYS.later(() => this.loop(), this.ms); this.changed(); }
  stop() { this.dead = true; SYS.stop(this.timer); }
  // people: [{ id, name, gone }] who was in it. All of them have to call first; the one who takes over is among them
  restore({ n, zs, log, first, line, over, people, sat = [], out = [] }) { for (const [i, q] of sat) if (this.players[i]) { this.players[i].id = q[0]; this.sat.push([i, q]); } this.players.forEach((P, i) => { P.out = !P.id || !!out[i]; }); this.n = n; this.zs = zs.slice(); this.log = log.slice(); this.first = first; this.line = line; this.phase = 'run'; if (over) { this.phase = 'over'; this.overN = n + 20; } for (const p of people) { const M = this.member(p.id, p.name, null); M.state = 'lost'; M.gone = !!p.gone; if (M.pl >= 0) this.players[M.pl].out = M.gone; M.k = 1; M.me = M.pl; M.absent = !!p.away; } for (const M of this.M.values()) if (M.absent) M.since -= this.grace - this.away_; this.openT = SYS.now() + 2500; this.due = SYS.now() + this.ms; this.timer = SYS.later(() => this.loop(), this.ms); this.changed(); }
  knows(at) { if (!at || !Number.isInteger(at.n) || at.n < this.first.n || at.n === this.first.n && (at.z | 0) < this.first.z) return false; if (at.s === undefined || !this.line.length) return true; const L = this.line, i = L.findIndex(l => l[0] === at.s); return i === L.length - 1 || i >= 0 && (at.n <= L[i][1] || i === L.length - 2 && this.listens); /* the last: he has heard more of the old hub than this one, and nothing new has been said yet, see more() */ }
  // Until its first own word this hub may be told more of the old ones. So for a moment it says nothing: neither turns nor orders, as long as somebody may still come who has heard more than it has
  get listens() { return this.line.length > 1 && !this.spoke && this.n === this.line.at(-2)[1]; }
  get asking() { if (!this.listens) return false; const now = SYS.now(); for (const M of this.M.values()) if (M.further || !M.c && !M.absent && now < this.openT) return true; return false; }
  // m = what somebody has heard from m.n and m.z on (Lockstep.tail). Has it been taken?
  more(m) {
    if (!this.listens || !Number.isInteger(m.n) || !Number.isInteger(m.to) || m.n > this.n || m.to < this.n || m.to - this.n > 400 || m.n === this.n && (m.z | 0) > this.zs.length || !Array.isArray(m.L)) return false; let i = 0;
    for (let n = m.n; n <= m.to; n++) { const e = m.L[i]?.[0] === n ? m.L[i++] : null; if (n < this.n) continue; let z = n === m.n ? m.z | 0 : 0; for (const c of e?.[2] || []) if (Array.isArray(c) && z++ === this.zs.length) { this.zs.push(c); this.cast({ t: 'Z', n, z: this.zs.length - 1, c }); } if (n === m.to) break; const c = Array.isArray(e?.[1]) ? e[1] : []; if (c.length || this.zs.length) this.log.push([n, c, this.zs]); this.zs = []; this.n = n + 1; this.cast({ t: 'T', n, c }); } this.line.at(-2)[1] = this.n; return true;
  }

  // --- sending -----------------------------------------------------------------------------------------------------
  to(M, m) { M.c?.send(m); }
  cast(m, f) { let b = null; for (const M of this.M.values()) if (M.c && M.feed && (!f || f(M))) M.c.write(b ||= this.ready(JSON.stringify(m))); }
  open(M, state, again) { M.feed = false; M.me = M.pl; M.c?.sendText(`{"t":"start","code":"${this.room.code}","me":${M.pl},"ms":${this.ms},"state":${state}${again ? ',"again":1' : ''}${M.fresh ? ',"late":1' : ''}${this.sat.length ? `,"who":${JSON.stringify(this.sat)}` : ''},"opt":${this.sent}}`, () => { M.told = true; }); if (!state) this.bulk(M, 0, 0); }
  // All turns from a place on. Afterwards this member gets the running ones
  bulk(M, n, z) { let a = 0, b = this.log.length; while (a < b) { const m = (a + b) >> 1; if (this.log[m][0] < n) a = m + 1; else b = m; } const L = this.log.slice(a); if (z && L[0]?.[0] === n) L[0] = [n, L[0][1], L[0][2].slice(z)]; if (this.zs.length) L.push([this.n, null, this.n === n ? this.zs.slice(z) : this.zs]); this.to(M, { t: 'B', n, z, to: this.n, L }); M.feed = true; if (this.paused) this.to(M, this.pauseText()); if (this.ms !== this.base || this.base !== TURN_MS) this.to(M, { t: 'pace', ms: this.ms }); }

  // --- the clock ---------------------------------------------------------------------------------------------------
  // The page of this hub may have stood still itself: that is not to be held against anybody
  loop() { if (this.dead) return; const now = SYS.now(), late = now - this.due; if (late > 1000) { this.t0 += late; for (const M of this.M.values()) { M.since += late; if (M.held) M.held += late; if (M.req) M.req.at += late; } } try { this.step(now); } catch (e) { this.note('battle: ' + (e?.stack || e)); } if (this.dead) return; this.due += this.ms; if (now - this.due > this.ms * 5) this.due = now + this.ms; this.timer = SYS.later(() => this.loop(), Math.max(1, this.due - SYS.now())); }
  step(now) {
    if (now - this.sec > 1000) { this.sec = now; this.second(now); if (this.dead) return; } if (this.phase === 'done') return; for (const [id, M] of this.M) if (M.pl < 0) { if (M.state === 'lost' && now - M.since > TIME.look) { this.M.delete(id); this.changed(); } } else if (!M.gone && M.state === 'lost' && now - M.since >= (this.phase === 'load' ? this.big ? MANY.load : 60e3 : this.grace)) this.vacate(M, 'lost');
    for (const M of this.M.values()) if (M.further && now - M.since > 5000) { M.further = false; if (M.c) this.need(M); } if (this.asking) return; if (this.stay.length) for (const L of this.stay.splice(0)) this.put(L);
    if (this.cut?.()) return; const W = this.waiting(now); if (W.length || !this.alive) { this.holding = true; this.stats.held++; if (now - (this.waitT || 0) > 1000) { this.waitT = now; this.cast({ t: 'wait', L: W.map(([M, why]) => ({ id: M.id, name: M.name, why, ms: now - (M.held || M.since) })), left: W.length ? Math.max(1, Math.round(Math.max(...W.map(w => w[2])) / 1000)) : 0 }); this.changed(); } return; }
    if (this.holding) { this.holding = false; this.waitT = 0; this.cast({ t: 'wait', L: [] }); this.changed(); } if (this.paused) { if (this.paused.to && now > this.paused.to && !this.goAt) this.resume(); if (!this.goAt || now < this.goAt) return; this.paused = null; this.goAt = 0; } if (this.phase === 'load') { this.phase = 'run'; this.changed(); }
    const n = this.n++, c = this.box, zs = this.zs; this.box = []; this.zs = []; if (c.length || zs.length) this.log.push([n, c, zs]); this.cast(c.length ? { t: 'T', n, c } : { t: 'T', n }); this.stats.turns++; if (this.phase === 'over' && this.n >= this.overN) { this.phase = 'done'; this.cast({ t: 'done' }); this.onDone(this); }
  }
  get alive() { for (const M of this.M.values()) if (M.c) return true; return false; }
  // Who may do what only the host may, when he has left: the first of those who still fight
  get first_() { return [...this.M.values()].filter(M => M.c && M.pl >= 0 && !M.gone).sort((a, b) => a.pl - b.pl)[0] || null; }
  // For whom does the battle stand still? [member, why, ms it may still take]
  waiting(now) {
    const L = [], big = this.big; if (big && this.phase === 'load') { const F = [...this.M.values()].filter(M => M.pl >= 0 && !M.gone), n = F.filter(M => M.state === 'in').length; if (n * 4 >= F.length * 3) this.mostT ||= now; else this.mostT = 0; for (const M of F) if (M.state !== 'in') { const ms = Math.min(MANY.longest - (now - this.t0), this.mostT ? MANY.load - (now - this.mostT) : 1e9); if (ms > 0) L.push([M, M.state, ms]); else this.vacate(M, 'lost'); } return L; }
    for (const M of this.M.values()) { if (M.pl < 0 || M.gone) continue; if (big) { const lag = this.n - M.n; if (M.state !== 'in') continue; if (lag > LAG) M.slow = 1; else if (lag < LEVEL) M.slow = 0; if (lag > MANY.behind) { this.vacate(M, 'lost'); M.state = 'join'; } continue; } if (this.phase === 'load') { if (M.state !== 'in') L.push([M, M.state, TIME.load - (now - this.t0)]); if (now - this.t0 > TIME.load) this.vacate(M, 'lost'); continue; } if (M.state === 'lost') { L.push([M, 'lost', TIME.grace - (now - M.since)]); continue; } if (M.state === 'join') { if (now - M.since < TIME.again) L.push([M, M.drift ? 'drift' : 'join', TIME.again - (now - M.since)]); else this.vacate(M, 'lost'); continue; }
      const lag = this.n - M.n; if (M.slow) { if (lag < LEVEL) M.slow = 0; continue; } if (lag > LAG || M.held && lag > 8) { M.held ||= now; if (now - M.held > TIME.lag || M.waited > 60e3) { M.slow = 1; M.waited += now - M.held; M.held = 0; } else L.push([M, 'slow', TIME.lag - (now - M.held)]); } else if (M.held) { M.waited += now - M.held; M.held = 0; } }
    return L;
  }
  second(now) {
    const L = [...this.M.values()]; if (!this.alive) { this.emptyT ||= now; if (now - this.emptyT > TIME.empty) { this.stop(); this.onDone(this, true); } return; } this.emptyT = 0; if (this.late?.length) for (const M of this.late.splice(0)) if (M.c && M.state === 'join' && !M.feed) this.need(M); for (const [id, M] of this.reqs) if (now - M.req.at > TIME.state) { this.reqs.delete(id); if (M.c) this.need(M, null, M.req.D); }
    const R = L.filter(M => M.pl >= 0 && M.state === 'in' && !M.slow).map(M => M.o).sort((a, b) => b - a), worst = R.length ? R[this.big ? Math.floor(R.length / 5) : 0] : 0; /* one slow computer of forty does not slow down all the others */ let ms = this.ms; if (worst > 5) { this.cool = 0; if (++this.hot > 2) { ms = Math.min(this.base * 1.9, ms * 1.08); this.hot = 1; } } else { this.hot = 0; if (worst < 3 && ms > this.base && ++this.cool > 6) { ms = Math.max(this.base, ms * .95); this.cool = 4; } } ms = Math.round(ms * 10) / 10; if (ms !== this.ms) { this.ms = ms; this.cast({ t: 'pace', ms }); }
    if (!this.pingT || now - this.pingT > 3000) { this.pingT = now; const P = {}; for (const M of L) if (M.pl >= 0 && M.c) P[M.pl] = M.c.rtt; this.cast({ t: 'pings', L: P }); } for (const M of L) M.waited = Math.max(0, M.waited - 100);
  }

  // --- orders ------------------------------------------------------------------------------------------------------
  get still() { return this.holding || !!this.paused; }
  extra(L) { if (!L.length) return; this.zs.push(L); this.cast({ t: 'Z', n: this.n, z: this.zs.length - 1, c: L }); for (const c of L) this.hands.delete(c.p); }
  put(L) { if (!L.length) return; if (this.phase === 'load' && !this.n) return; if (this.asking) { this.stay.push(L); return; } this.spoke = true; this.stats.orders += L.length; if (this.still) { if (this.n) this.extra(this.box.splice(0)); /* given a moment before everything stood still: they come first, otherwise the older order would win when it goes on */ this.extra(L); } else for (const c of L) { const s = STEER(c); if (!s) this.hands.delete(c.p); this.box.push(s ? this.steer(c) : c); } }
  // Somebody who steers a man or a drone himself says up to twenty times a second where he looks and goes. All orders of a turn are carried out in the same tick, so only his last word counts, and the one before it goes out of the turn, unless he pressed something else or gave another order in between.
  // Of a man all the rest stays as it was (src/sim/hand.js, hear): what is the same as in his last word is left out. Not after a second of silence, because then he has let go of everything
  steer(c) {
    const L = this.box, k = c.c, H = k === 'hand', m = this.hands.get(c.p), known = H && m?.id === c.id && this.n - m.n < 11; let i = L.length - 1; while (i >= 0 && L[i].p !== c.p) i--; const o = i >= 0 ? L[i] : null, same = o && o.c === k && o.id === c.id && (H ? known && (c.b === undefined || m.v.b === c.b) : Object.keys(o).join() === Object.keys(c).join()); if (same) { L.splice(i, 1); this.stats.once = (this.stats.once | 0) + 1; } if (!H) return c;
    const v = known ? m.v : {}, d = { c: k, id: c.id }; for (const f of HAND) { const x = c[f], y = same ? o[f] : undefined; if (typeof x !== 'number') { if (y !== undefined) d[f] = y; continue; } if (v[f] !== x || y !== undefined) d[f] = x; v[f] = x; } d.p = c.p; this.hands.set(c.p, { id: c.id, n: this.n, v }); return d;
  }
  orders(M, L) { // only what a player may say, always in his own name, and not more than a hand can do: thirty a second, eight kilobytes, and some in reserve
    const now = SYS.now(); if (M.pl < 0 || M.gone || !Array.isArray(L)) return; M.bytes = Math.min(96e3, M.bytes + (now - M.bt) * 8); M.tok = Math.min(90, M.tok + (now - M.bt) * .03); M.bt = now; const out = []; for (const c of L.slice(0, MAX.cmds)) { if (!c || typeof c !== 'object' || typeof c.c !== 'string' || c.c.length > 16 || c.c === 'seat' || c.c === 'plan' || M.tok < 1) continue; c.p = M.pl; const n = JSON.stringify(c).length; if (n > MAX.cmd || n > M.bytes) continue; M.bytes -= n; M.tok--; if (c.c === 'surrender' || c.c === 'giveup') { if (this.soon(M)) { this.put(out); const k = M.c; this.to(M, { t: 'left', why: 'early' }); if (k?.hub) k.hub.on_leave(k); else this.leave(M, 'left'); return; } M.gave = true; } out.push(c); } this.put(out);
  }
  // Whoever gives up as the last person of his side ends the battle for the others (sim/rules.js, fate). In a battle for a sector that is not possible as long as nothing counts yet: then he only leaves, and a general takes his men. gave = has given up while others of his side went on
  soon(M) { const t = this.players[M.pl].team, L = [...this.M.values()].filter(o => o !== M && o.pl >= 0 && !o.gone && !o.gave).map(o => this.players[o.pl].team); return this.phase === 'run' && early(this.opt, this.n * TURN) && !L.includes(t) && L.length > 0; }
  // A player has gone: teammates who are still there may lead his men, else the computer does
  vacate(M, k) { if (M.pl < 0 || M.gone || this.phase === 'over' || this.phase === 'done') return; const P = this.players[M.pl], t = P.team; M.gone = P.out = true; const mate = [...this.M.values()].some(o => o !== M && o.pl >= 0 && !o.gone && o.c && this.players[o.pl].team === t); const c = { p: M.pl, c: 'seat', k, ...(mate && !this.big ? { share: 1 } : { ai: { ...SUB, ...(P.ai ? { general: P.ai.general, difficulty: P.ai.difficulty } : {}) } }) }; /* among many a teammate has enough to do with his own men */ if (this.n) this.put([c]); else this.box.push(c); this.note(`${this.room.code}: ${M.name} has gone (${k}), ${c.share ? 'a teammate' : 'the computer'} leads his men`); this.changed(); }
  level(M) { M.state = 'in'; M.drift = false; M.since = SYS.now(); M.held = 0; M.slow = 0; if (M.gone && M.pl >= 0 && this.phase !== 'over' && this.phase !== 'done') { const F = M.fresh; M.gone = this.players[M.pl].out = false; M.fresh = null; if (F) this.sat.push([M.pl, [M.id, F.name, F.row]]); this.put([F ? { p: M.pl, c: 'seat', k: 'new', name: F.name, id: M.id, who: F.row } : { p: M.pl, c: 'seat', k: 'back' }]); this.note(`${this.room.code}: ${M.name} ${F ? 'takes over an army' : 'is back'}`); } this.changed(); }

  // --- messages of a member ------------------------------------------------------------------------------------------
  hear(M, m) {
    switch (m.t) {
      case 'c': this.orders(M, m.L); break;
      case 'a': if (!M.feed || !Number.isInteger(m.n) || m.n > this.n) break; M.n = m.n; M.z = m.z | 0; M.o = Math.max(-9, Math.min(999, +m.o || 0)); if (M.state === 'join' && this.n - M.n < LEVEL) this.level(M); if (Array.isArray(m.h) && Number.isInteger(m.h[0]) && typeof m.h[1] === 'string' && m.h[1].length < 24) this.mark(M, m.h[0], m.h[1]); break;
      case 'in': M.k = 1; if (M.state === 'load') { M.state = M.gone ? 'join' : 'in'; M.since = SYS.now(); } if (M.state === 'join' && M.feed && this.n - M.n < LEVEL) this.level(M); /* perhaps the battle stands still because of him: then no turn comes that he could report */ this.changed(); break;
      case 'load': M.k = Math.max(0, Math.min(1, +m.k || 0)); if (SYS.now() - (M.kt || 0) > 700) { M.kt = SYS.now(); this.changed(); } break;
      case 'from': if (Number.isInteger(m.n) && m.n >= 0 && m.n <= this.n) this.bulk(M, m.n, m.z | 0); break;
      case 'pause': this.pause(M, !!m.on); break;
      case 'badstate': if (M.state !== 'join') break; if (++M.bad < 5) this.need(M); else { this.to(M, { t: 'left', why: 'drift' }); this.leave(M, 'lost'); } break;
      case 'B': if (M.further) { M.further = false; if (!this.more(m)) { M.k = 0; this.need(M); this.changed(); break; } M.n = Math.min(M.n, this.n); M.state = 'in'; M.since = SYS.now(); this.bulk(M, M.n, M.z); if (M.gone) this.level(M); this.changed(); } break;
      case 'end': if (!M.end) { M.end = 1; const R = [...this.M.values()].filter(o => o.state === 'in' && o.c); if (this.phase === 'run' && R.filter(o => o.end).length * 2 >= R.length) { this.phase = 'over'; this.overN = this.n + TIME.after; this.room.over = { team: m.team | 0, tick: m.tick | 0 }; this.changed(); } } break;
      default: return false;
    } return true;
  }
  pauseText() { const P = this.paused; return { t: 'pause', n: this.n, by: P.by, left: P.to ? Math.max(1, Math.round((P.to - SYS.now()) / 1000)) : 0 }; }
  // The host may stop the battle as long as he likes, everybody else three times for two minutes. On again after three seconds
  pause(M, on) {
    const host = M.id === this.room.host, P = this.paused; if (M.pl < 0 && !host || this.phase !== 'run') return; if (on) { if (P) { if (this.goAt && (host || P.id === M.id)) { this.goAt = 0; this.cast(this.pauseText()); } return; } if (!host && ++M.pauses > 3) return; this.paused = { id: M.id, by: M.name, at: SYS.now(), to: host ? SYS.now() + TIME.load : SYS.now() + TIME.pause }; if (host) this.paused.to = this.room.quick ? SYS.now() + TIME.pause : 0; this.goAt = 0; this.cast(this.pauseText()); }
    else if (P && !this.goAt && (host || P.id === M.id || SYS.now() - P.at > 45e3 || !this.M.get(P.id)?.c)) this.resume();
  }
  resume() { this.goAt = SYS.now() + 30 * this.base; this.cast({ t: 'go', s: Math.round(.3 * this.base) / 10 }); }

  // --- fingerprints --------------------------------------------------------------------------------------------------
  mark(M, tick, h) {
    if (M.state !== 'in' || this.phase !== 'run' || tick % MARK) return; const g = this.good.get(tick); if (g) { if (g !== h) this.wrong(M, tick, null); return; } let R = this.marks.get(tick); if (!R) this.marks.set(tick, R = new Map()); R.set(M.id, h); const L = [...this.M.values()].filter(o => o.state === 'in' && o.c && !o.slow); if (L.every(o => R.has(o.id) || o.n * 2 > tick + 8)) this.judge(tick, R);
    for (const [t, Q] of this.marks) if (t < tick - 600) this.judge(t, Q);
  }
  judge(tick, R) {
    this.marks.delete(tick); const G = new Map(); for (const [id, h] of R) { const M = this.M.get(id); if (M && M.state === 'in') (G.get(h) || G.set(h, []).get(h)).push(M); } if (!G.size) return; const L = [...G].sort((a, b) => b[1].length - a[1].length || a[1].reduce((s, M) => s + M.bad, 0) - b[1].reduce((s, M) => s + M.bad, 0) || Math.min(...a[1].map(M => M.pl < 0 ? 99 : M.pl)) - Math.min(...b[1].map(M => M.pl < 0 ? 99 : M.pl))), [h, right] = L[0]; this.good.set(tick, h); if (this.good.size > 80) this.good.delete(this.good.keys().next().value); for (const [, W] of L.slice(1)) for (const M of W) this.wrong(M, tick, right);
  }
  wrong(M, tick, right) { this.desyncs++; M.bad++; this.note(`${this.room.code}: the world of ${M.name} differs at tick ${tick}`); this.to(M, { t: 'desync', tick }); if (M.bad > 4) { this.to(M, { t: 'left', why: 'drift' }); this.leave(M, 'lost'); return; } M.drift = true; M.state = 'join'; M.since = SYS.now(); M.k = 0; this.need(M, right); this.changed(); }

  // --- coming in later -----------------------------------------------------------------------------------------------
  // A state from somebody who is level, passed on in the pieces in which it arrives
  need(M, from, not) {
    const D = [...this.M.values()].filter(d => d !== M && d !== not && d.c && d.state === 'in' && !d.slow && (!from || from.includes(d))).sort((a, b) => (b.c.conn?.local ? 1 : 0) - (a.c.conn?.local ? 1 : 0) /* beside the hub: then the state travels only once */ || a.o - b.o || a.c.rtt - b.c.rtt)[0]; if (!D) { if (from) return this.need(M, null, not); if (this.first.n || this.first.z) { this.late ||= []; this.late.push(M); return; } this.open(M, 0, M.bad > 0); return; } const id = this.rq++; M.req = { D, at: SYS.now(), n: 0, z: 0, size: 0 }; this.reqs.set(id, M); this.open(M, id, M.bad > 0); this.to(D, { t: 'save', id });
  }
  bytes(D, u) { const h = headOf(u), M = this.reqs.get(h.id); if (!M || M.req.D !== D || !M.c) return; if (h.first) { if (h.size > MAX.state || h.n > this.n) { this.reqs.delete(h.id); return; } M.req.n = h.n; M.req.z = h.z; } M.req.at = SYS.now(); if ((M.req.size += h.body.length) > MAX.state) { this.reqs.delete(h.id); return; } M.c.write(this.ready(u)); if (h.last) { const { n, z } = M.req; /* only the first piece says for which place it is */ this.reqs.delete(h.id); M.n = n; this.bulk(M, n, z); } }
  // Somebody new who looks on, or a player who comes back with a fresh page (at = null) or with a page that still has the battle (at = { n, z })
  join(c, at) {
    let M = this.M.get(c.id); if (!M) M = this.member(c.id, c.name, c); if (at && (!this.knows(at) || M.me !== undefined && M.me !== M.pl /* his page still leads an army that is not his any more */)) at = null; const early = this.phase === 'load' && !this.n; M.c = c; M.since = SYS.now(); M.req = null; M.further = false; if (at && (at.n > this.n || at.n === this.n && (at.z | 0) > this.zs.length)) { if (this.listens) { M.further = true; M.state = 'join'; M.n = at.n; M.z = at.z | 0; this.to(M, { t: 'more', n: this.n, z: this.zs.length }); this.changed(); return M; } at = null; } if (at && Number.isInteger(at.n) && at.n <= this.n) { M.state = !early ? 'join' : at.h ? 'in' : 'load'; M.n = at.n; if (!M.gone && this.n - at.n < LAG * 3 && !early) { M.state = 'in'; M.held = 0; } this.bulk(M, at.n, at.z | 0); } else if (early) { M.state = 'load'; this.open(M, 0); } else { M.state = 'join'; M.k = 0; this.need(M); } this.changed(); return M;
  }
  // The line of a member broke, or he left on purpose
  // away = his whole page has gone, not only his line: nobody can be back from that within some seconds, so nobody waits for long
  drop(M, away) { M.c = null; M.feed = false; M.state = 'lost'; M.since = SYS.now() - (away && this.phase !== 'load' ? this.grace - this.away_ : 0); M.held = 0; this.changed(); }
  get away_() { return this.M.size > 4 ? 0 : TIME.away; }
  leave(M, k = 'left') { M.c = null; M.feed = false; this.vacate(M, k); if (M.fresh && this.players[M.pl]?.id === M.id) this.players[M.pl].id = null; /* never got in: the seat is free again */ this.M.delete(M.id); this.changed(); if (![...this.M.values()].some(o => o.pl >= 0)) { this.stop(); this.onDone(this, true); } }
  // What the card of those who are still loading shows
  guests(now) { return [...this.M.values()].map(M => ({ id: M.id, name: M.name, ping: M.c?.rtt || 0, ready: true, state: M.state === 'join' && M.k < 1 ? 'load' : M.state, load: M.k, ago: now - M.since })); }
}
