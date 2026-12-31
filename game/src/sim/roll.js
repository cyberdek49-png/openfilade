// The roll of a battle: who led his men himself, from when to when, and how many orders he gave. Part of the world: the same orders give the same roll on every machine, and it travels along when somebody comes back and starts from the state of another. So the signed result of a battle (src/world/witness.js) comes out the same on every page. Changes nothing, draws no random numbers.
//   w.roll.n[i]    orders of the person who has had seat i from the beginning       (what only talks or belongs to the network does not count)
//   w.roll.at[i]   [from, to, from, to ...]  ticks between which he led them; an open end = he is still there
//   w.roll.late    [{ i: seat, who: his row (witness.js, seatRow) or 0, at, n, did }]  everybody who has taken over a seat while the battle was running, in this order: the command { p: seat, c: 'seat', k: 'new', who }. Any other `seat` belongs to whoever has had this seat last
//   Whoever gives up alone while the others of his side fight on has gone at that moment, whether he looks on or not. When a side gives up together everybody was there until the end
//   LEAST = seconds that a battle has to last to count at all (src/world/result.js)      early(options, tick) = a battle for a sector in which nothing counts yet: whoever gives up as the last one of his side only leaves (rules.js, net/battle.js). Else somebody could step into every attack and end it just before it counts
//   w.roll.last[i] who leads seat i, or was the last to do so: -1 = the one from the beginning, else his number in `late`
//   w.roll.here(i, tick) -> did the person from the beginning lead them at that moment?       w.roll.here(i, tick, k) the same for late[k]
//   w.roll.of(i, tick, k) -> { from, to, orders, kills, lost } | null      times in seconds, kills and losses only while he led; null = he never sat there. Without k: whoever leads seat i, or was the last to do so
//   w.roll.row(i, k) -> [at, did, n] of one person        row(i, w.roll.last[i]) = of whoever leads seat i now
export const LEAST = 180, early = (opt, tick) => Number.isInteger(opt?.setup?.sector?.id) && tick < LEAST * 20;
const TALK = new Set(['say', 'mark', 'seat', 'plan', 'ping']);

export class Roll {
  constructor(w) { this.w = w; w.roll = this; this.n = w.players.map(() => 0); this.at = w.players.map(P => P.ai ? [] : [0]); this.did = w.players.map(() => [0, 0, 0, 0]); /* kills and losses while he led, and how they stood when he began */ this.late = []; this.last = w.players.map(() => -1); }
  row(i, k = -1) { const q = this.late[k]; return q ? [q.at, q.did, q.n] : [this.at[i], this.did[i], this.n[i]]; }
  turn(P, k) { const [A, D] = this.row(P.i, k), s = P.stat; if (A.length % 2) { D[0] += s.kills - D[2]; D[1] += s.lost - D[3]; } else { D[2] = s.kills; D[3] = s.lost; } A.push(this.w.tick); }
  heard(c, P) {
    const i = P.i, k = this.last[i]; if (c.c !== 'seat' && (P.away || P.out && !this.w.teams[P.team].out)) { if (this.row(i, k)[0].length % 2) this.turn(P, k); return; } if (c.c !== 'seat') { if (!P.ai && !TALK.has(c.c)) if (k < 0) this.n[i]++; else this.late[k].n++; return; } const here = !c.ai && !c.share, open = this.row(i, k)[0].length % 2 === 1;
    if (here && c.k === 'new') { if (open) this.turn(P, k); this.late.push({ i, who: Array.isArray(c.who) ? c.who.slice(0, 5) : 0, at: [], n: 0, did: [0, 0, 0, 0] }); this.turn(P, this.last[i] = this.late.length - 1); } else if (here !== open) this.turn(P, k);
  }
  here(i, tick, k = -1) { const A = this.row(i, k)[0]; for (let j = 0; j < A.length; j += 2) if (A[j] <= tick && (A[j + 1] ?? Infinity) > tick) return true; return false; }
  of(i, tick = this.w.over?.tick ?? this.w.tick, k = this.last[i]) { const [A, D, n] = this.row(i, k), s = this.w.players[i].stat, on = A.length % 2; if (!A.length) return null; return { from: Math.round(A[0] / 20), to: Math.round((on ? tick : A.at(-1)) / 20), orders: n, kills: D[0] + (on ? s.kills - D[2] : 0), lost: D[1] + (on ? s.lost - D[3] : 0) }; }
}
