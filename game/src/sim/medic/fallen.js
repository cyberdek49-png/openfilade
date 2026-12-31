// The fallen: when nobody wounded is left to be fetched, medevac men (stretcher) and the ambulance (over the shoulder) bring in the dead of their own side. Nobody comes back to life and no number changes, but the field gets cleared.
// Part of the class Medical (sim/medical.js), which also lists the fields and events.
//   this.bodies = [{id: number of the man, pl, team, x, y, h, dir (px, py, ph, pdir one tick earlier), mode: 0 on the ground | 1 in a house (b, fl) | 5 carried (by = medic, lit = stretcher), t: tick of his death, helper, no: tick until which nobody goes there again, up: 1 = has been taken up once, from then on he is drawn from this list}]
//     dead: 1, state: 1, hot: 0: a body answers to the same names as a wounded man, so that stretcher, shoulder and ways into houses are the same for both. A soldier s has s.body 1 as soon as he is in the list and 2 when he has been taken up (then the renderer must not draw him where he fell)
//   v.amb.fallen = how many lie in the ambulance
// EVENT   body {k: 'up', id, by (medic) | lit, a, b (front and rear man of the stretcher) | 'down' he lies here again, x, y, h, dir | 'in' he is in the ambulance or in the tent}
import { F_DEEP } from '../grid.js';
import { len } from '../gmath.js';
const REST = 400, FULL = 6, MANY = 240, QUIET = 95, ARMOUR = 150, NEAR = 45, ALONG = 22; // ticks before anybody comes for him; places in an ambulance; entries; metres to an enemy, to an enemy vehicle; how far medics go from the vehicle for the dead, with wounded on board

export const FALLEN = {
  // The man with this number: a wounded soldier or a body
  who(id, dead) { return dead ? this.bodies.find(p => p.id === id) || null : this.w.byId.get(id) || null; },
  // Every tick: new ones into the list, carried ones with their bearers
  stepFallen() {
    const w = this.w, t = w.tick, L = this.bodies; if (t % 20 === 11) { for (const s of w.sol) { if (s.state !== 2 || s.body || t - s.deadT < 60) continue; s.body = 1; if (s.mode > 1 || w.grid.t[Math.max(0, w.grid.idx(s.x, s.y))] & F_DEEP) continue; /* the river has taken him */ L.push({ id: s.id, pl: s.pl, team: s.team, x: s.x, y: s.y, h: s.h, dir: s.dir, px: s.x, py: s.y, ph: s.h, pdir: s.dir, up: 0, mode: s.mode, b: s.mode === 1 ? s.b : -1, fl: s.fl, t: s.deadT, helper: 0, by: 0, lit: 0, no: 0, hot: 0, dead: 1, state: 1 }); } if (L.length > MANY) { const i = L.findIndex(p => p.mode < 2 && !p.helper); if (i >= 0) L.splice(i, 1); } }
    for (const p of L) { p.px = p.x; p.py = p.y; p.ph = p.h; p.pdir = p.dir; if (p.helper && t % 10 === 3) { const h = w.byId.get(p.helper); if (!h || h.state || h.task?.id !== p.id) p.helper = 0; } if (p.mode === 5) { if (p.by) { const c = w.byId.get(p.by); if (!c || c.state || c.mode > 1 || c.task?.id !== p.id) { this.lay(p, c); continue; } p.x = c.x; p.y = c.y; p.h = c.h; p.dir = c.dir; } else if (!this.lits.some(l => l.id === p.lit)) this.lay(p); } else if (p.mode === 1 && w.grid.buildings[p.b]?.dead) { p.mode = 0; p.b = -1; p.h = w.floorAt(p.x, p.y); } }
  },
  // Nobody of the enemy near who could do them harm, and nobody of ours under fire close by
  calm(team, x, y) {
    const w = this.w, t = w.tick, F = w.foes[team], known = e => !w.rules.fog || e.seen[team] > t - 300; for (const e of F.sol) if (!e.disarmed && !e.captive && len(e.x - x, e.y - y) < QUIET && known(e)) return false; for (const v of F.veh) if (!v.empty && v.guns.length && len(v.x - x, v.y - y) < ARMOUR && known(v)) return false; for (const q of w.squads) if (q.team === team && !q.gone && t - q.under < 200 && len(q.x - x, q.y - y) < 60) return false; return true;
  },
  // Is a wounded man still waiting around here (free = 1: one nobody looks after)? The living come first
  waiting(team, x, y, R, free = 0) { for (const p of this.w.downs[team]) if (p.mode < 2 && !(free && (p.helper || p.lit || p.hot > 1)) && len(p.x - x, p.y - y) < R) return true; return false; },
  // The nearest body within r metres of (x, y) and R of (cx, cy). house: also those in houses
  corpse(team, x, y, r, cx = x, cy = y, R = r, house = 0) { const t = this.w.tick; let b = null, bd = r; for (const p of this.bodies) { if (p.team !== team || p.mode > house || p.helper || p.lit || t < p.no || t - p.t < REST || len(p.x - cx, p.y - cy) > R) continue; const d = len(p.x - x, p.y - y); if (d < bd) { bd = d; b = p; } } return b && this.calm(team, b.x, b.y) ? b : null; },
  // He is under a roof now: the list forgets him
  handIn(p) { const i = this.bodies.indexOf(p); if (i >= 0) this.bodies.splice(i, 1); this.w.ev.push({ t: 'body', k: 'in', id: p.id }); return true; },
  // Taken up from the ground or put down again
  bodyUp(p, o) { const w = this.w, s = w.byId.get(p.id); if (s) s.body = 2; p.up = 1; p.mode = 5; p.b = -1; p.helper = 0; w.ev.push({ t: 'body', k: 'up', id: p.id, by: 0, lit: 0, a: 0, b: 0, ...o }); },
  bodyDown(p, c) { const w = this.w; p.by = p.lit = p.helper = 0; p.no = w.tick + 300; const b = c && c.mode === 1 ? w.grid.buildings[c.b] : null; if (b && !b.dead) { p.mode = 1; p.b = c.b; p.fl = c.fl; } else { p.mode = 0; p.b = -1; p.h = w.floorAt(p.x, p.y); } w.ev.push({ t: 'body', k: 'down', id: p.id, x: p.x, y: p.y, h: p.h, dir: p.dir, b: p.b }); },
  // A heavy shell or bomb leaves nothing to be carried away
  blown(x, y, r) { const L = this.bodies; for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; if (p.mode < 2 && (p.up || !this.w.byId.get(p.id)) && len(p.x - x, p.y - y) < r) L.splice(i, 1); } },
  // --- the ambulance -------------------------------------------------------------------------------------------------
  // Its next trip when nobody wounded waits: a body in the reach of its waiting place
  forFallen(v, A, R) { if (v.hold || v.imm || v.hp < v.def.hp * .5 || !v.crew.length || (A.fallen || 0) >= FULL || !this.tentNear(v.team, v.x, v.y)) return null; const [cx, cy] = this.home(v, A); if (this.waiting(v.team, cx, cy, R + 40)) return null; return this.corpse(v.team, v.x, v.y, 2 * R, cx, cy, R, 1); },
  // Those its medics can take along from where it stands
  cold(v, A) { const n = this.loadOf(v).length, r = n ? ALONG : NEAR; if (n && (A.cold || 0) > 1 || this.waiting(v.team, v.x, v.y, 60)) return null; /* with wounded men on board each of the two medics takes one along, no more */ let out = 0; for (const id of A.m) if (this.w.byId.get(id)?.task?.dead) out++; return (A.fallen || 0) + out < FULL ? this.corpse(v.team, v.x, v.y, r, v.x, v.y, r, 1) : null; },
};
