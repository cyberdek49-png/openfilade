// Where the orders of a battle come from. The page (game.js), the tests and a server without a picture all drive a battle through this one interface, whoever is on the other side:
//   Local      this machine alone: own orders and those of the computer generals
//   Lockstep   people on several machines (lockstep.js)          Playback   a recording (replay.js)
//
//   session.live         may the player at this machine give orders?
//   session.send(cmd)    an order of this player. It is carried out with one of the next steps, on all machines with the same one
//   session.take(world)  -> [commands] of the next step, or null while they are not here yet. Called once before every step
//   session.update(dt)   once per picture, also while the battle stands still
//   session.net          null, or what the interface shows of the network: { ping, pings, wait, waitT, lost, pausedBy, count, canPause }
//   session.pause(on)    session.rate  = speed the world has to run at, undefined = as the player likes       session.close()
//   session.apply        set by the owner of the world: apply(cmd) carries out an order while the battle stands still (world.now) and shows what it does
//   session.marks        fingerprints for the recording
//   session.gens         the computer generals. All machines run all of them; they are part of a saved state
//
// new Runner(world, session) plays a battle without a page: update(seconds) steps the world, runner.ev = everything that happened since the last call.
import { General, makeGenerals, thinkAll, kind, survey } from '../ai/index.js';
import { remember } from '../sim/save.js';
import { hash } from '../sim/hash.js'; import { fault } from '../sim/fault.js';
import { BUILD } from '../sim/stamp.js';
export const STEP = .05;

// Who is led by the computer can change during a battle: a player leaves, a player comes back. The command `seat` (sim/rules.js) writes it into the world, and here the generals follow.
export function staff(w, gens) {
  for (let i = gens.length - 1; i >= 0; i--) if (!w.players[gens[i].p].ai) gens.splice(i, 1);
  for (const P of w.players) if (P.sub && P.ai && !P.out && !gens.some(g => g.p === P.i)) try { const k = kind(P.ai); if (k && !w.game.drives?.(P.i)) gens.push(new General(w, P.i, { style: k.style, level: k.level, seed: (w.opt?.seed ?? 1) + w.tick, land: gens[0]?.G || survey(w) })); } catch (e) { fault(w, e, null, 'new general ' + P.i); } /* before the step: the battle would stand still, sim/fault.js */
  return gens;
}
export const makeStaff = w => { const L = makeGenerals(w); remember(w, L); return L; };
export const think = (w, gens) => thinkAll(w, staff(w, gens));

// An order as it survives every way of writing it down (network, recording, saved list): no NaN, no undefined, no minus zero, at most three decimals. What is carried out here is then exactly what the others and the recording get.
export function tidy(c) { const L = Array.isArray(c); for (const k in c) { const v = c[k]; if (typeof v === 'number') { if (v !== v || v === Infinity || v === -Infinity) { if (L) c[k] = 0; else delete c[k]; } else c[k] = Number.isInteger(v) ? v + 0 : Math.round(v * 1000) / 1000 + 0; } else if (v === undefined || typeof v === 'function') { if (L) c[k] = 0; else delete c[k]; } else if (v && typeof v === 'object') tidy(v); } return c; }
// Fingerprints for the recording, every ten seconds
const SEAL = 200; export const seal = (S, w) => { if (w.tick % SEAL === 0 && w.tick && !w.over && S.marks.at(-1)?.[0] !== w.tick) S.marks.push([w.tick, hash(w)]); };

export class Local {
  constructor() { this.live = true; this.net = null; this.box = []; this.gens = null; this.apply = null; this.marks = []; }
  send(c) { this.box.push(tidy(c)); }
  take(w) { this.gens ||= makeStaff(w); seal(this, w); const L = this.box; this.box = []; for (const c of think(w, this.gens)) L.push(tidy(c)); return L; }
  update() {}
  close() {}
}

export class Runner {
  // rec = keep the list of commands for a replay
  constructor(w, session, { rec = false, most = 40 } = {}) { this.w = w; this.session = session; this.acc = 0; this.speed = 1; this.ev = []; this.rec = rec ? [] : null; this.most = most; this.stall = 0; this.each = null; session.apply = c => this.now(c); }
  now(c) { const w = this.w; this.rec?.push([w.tick + 1, c, 1]); for (const e of w.now(c)) this.ev.push(e); this.told = w.early.length; }
  step() { const w = this.w, L = this.session.take(w); if (!L) return false; if (this.rec) for (const c of L) this.rec.push([w.tick + 1, c]); const n = this.told || 0; this.told = 0; const E = w.step(L); for (let i = n; i < E.length; i++) this.ev.push(E[i]); this.each?.(w); return true; }
  update(dt) { this.ev.length = 0; this.session.update(dt); if (this.session.net?.pausedBy) return this.ev; this.acc += dt * (this.session.rate || this.speed); let n = 0; while (this.acc >= STEP && n < this.most) { if (!this.step()) { this.acc = Math.min(this.acc, STEP); this.stall += dt; break; } this.acc -= STEP; n++; } if (this.acc > STEP * this.most) this.acc = STEP; return this.ev; }
  recording() { const w = this.w; return { build: BUILD, cmds: this.rec, ticks: w.tick, me: this.session.me ?? 0, marks: this.session.marks || [], end: w.over ? { team: w.over.team, tick: w.over.tick } : null }; }
}
