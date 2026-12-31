// Prisoners. Not everybody fights to the last man: when the last men of a beaten squad lie there pinned down, far outnumbered and without their leader, above all when they are surrounded, they put their hands up and drop their weapons. Nobody shoots at them any more.
// The nearest enemy on foot fetches them and takes them to the nearest base or outpost of his side. There they kneel; after half a minute they talk, and their side's bases stay on the map of the others for a while. They are free again as soon as nobody guards them.
// Some of them change sides. After the talk each man is asked, and once more later on: he is the more willing the worse his own side stands, the better they were treated (nobody hurt after giving up, wounds dressed), the less he has been through with his comrades. He gets a uniform and a rifle and is a soldier of the player who took him, in a squad of his own.
//
// A MAN (all other fields as usual, he stays in w.sol with state 0)      s.captive  0 free | 1 hands up: waits, or comes out of a house | 2 walks with his hands bound | 3 kneels at the base      s.captor  the team that holds him, -1 = free      s.guard  id of the man who leads him, 0 = nobody
// THE GUARD      s.task = { k: 'escort', id: the first of his prisoners, st: 'fetch' | 'lead' }. As long as he is away he does not belong to the fit men of his squad (squad.js fit), so orders to the squad do not reach him.
// THE GROUP      his old squad loses him as if he had fallen. Up to three men who give up together are one Squad in this.L: { captive: 1, by: team, to: player who took them, st: 'wait' | 'walk' | 'kneel', guard, str: base or 0, t1: tick of the last change, told, asks: how often they have been asked, askT: when the next time, bad: how often one of them was hurt by those who hold him, care: 1 = wounds dressed }. It is not in w.squads: no card, no orders, no general counts it.
// EVENTS         surrender { id, sq, pl, team, by, w: weapon he drops, x, y, z, i, n }      prisoner_in { id, pl, team, by, str, x, y, i, n }      prisoner_talks { id, pl, team, by, T seconds, x, y, L: ids of the bases that are known now }      prisoner_freed { id, pl, team, by, x, y, why: 'guard' | 'friend' | 'base' }      turned { id, sq: his new squad, pl, team: the new ones, from: his old side, x, y, i, n }
// NOTES          prisoner (to who took them), captured_men (to who lost them), talks (to the whole side that asked), freed, turned (to who gets them), defected (to who had them)
// RULE           rules.prisoners = false switches it off; it is off in the lessons and in search & destroy, where every man alive counts
import { TURN } from './fault.js'; import { Squad } from './squad.js';
import { ROLES } from './data/units.js';
import { WEAPONS } from './data/weapons.js';
import { INF } from './nav.js';
import { atan2, clamp, cos, sin, len, turn, wrap } from './gmath.js';
const DT = .05, REACH = 55, HOLD = 22, TALK = 700, SHOWN = 90, PACE = 1.7, CARE = 200, ASK = 460, AGAIN = 1500, ASKS = 2, /* ticks until their wounds are dressed; from the talk until they are asked; until they are asked again; how often */ NEVER = { medevac: 1, hqguard: 1, outpostcrew: 1, crew: 1 }; // metres within which enemies count as around them; metres at which a man of the other side still guards them; ticks until they talk; seconds their bases stay known; metres a second on the way

export class Captives {
  constructor(w) { this.w = w; w.captives = this; this.L = []; const m = w.rules.mode; this.on = w.rules.prisoners !== false && m !== 'sd' && m !== 'tutorial'; }
  step() {
    const w = this.w, t = w.tick; if (this.on) for (const q of w.squads) if ((t + q.id) % 30 === 0) { w[TURN] = q; this.weigh(q); } if (!this.L.length) return;
    let n = 0; for (const H of this.L) { w[TURN] = H; if ((t + H.id) % 4 === 0) this.lead(H); if (H.men.length) this.L[n++] = H; else this.release(H); } this.L.length = n;
  }

  // --- giving up ---------------------------------------------------------------------------------------------------
  // Three men at most are left of a real squad, nobody gives orders any more, fire keeps them down, the others are more, no comrades near, and there is no way out: enemies on more than one side, right in front of them, or between them and their own nearest base
  weigh(q) {
    const w = this.w, t = w.tick, n0 = q.n0; if (n0 < 3 || q.men.length > 6 || t - q.under > 120 || q.veh || q.gone || NEVER[q.kind]) return; const men = q.fit, n = men.length; if (!n || n > 3 || n > n0 * .45 || q.men.length > n && q.men.some(s => !s.state && !men.includes(s))) return;
    let supp = 0, hurt = 0, rank = 0; for (const s of men) { if (s.role === 'leader' || s.mode > 1 || s.god || s.disarmed || s.tent || s.lift || s.act?.k === 'throw') return; supp += s.supp / n; rank += s.rank / n; if (s.hp < 60 || s.w[0].mag + s.w[0].ammo <= 0) hurt++; } if (supp < .4 && !hurt) return;
    let e = 0, close = 0, c = null, cd = 1e9; const A = [], x = q.x, y = q.y; for (const o of w.foes[q.team].sol) { if (o.mode > 1 || o.disarmed) continue; const dx = o.x - x, dy = o.y - y, d = len(dx, dy); if (d > REACH || t - (o.sq?.contact ?? -999) > 200) continue; e++; A.push(atan2(dy, dx)); if (d < 20) close++; if (d < cd) { cd = d; c = o; } }
    if (!c) return; for (const v of w.foes[q.team].veh) if (!v.empty && v.guns.length && v.cls !== 'heli' && len(v.x - x, v.y - y) < REACH) { e += 4; A.push(atan2(v.y - y, v.x - x)); } if (e < n + 2) return; for (const o of w.sol) if (o.team === q.team && !o.state && !o.captive && o.sq !== q && o.mode !== 2 && len(o.x - x, o.y - y) < 28) return;
    A.sort((a, b) => a - b); let gap = A[0] - A[A.length - 1] + 2 * Math.PI; for (let i = 1; i < A.length; i++) gap = Math.max(gap, A[i] - A[i - 1]); const shut = gap <= 4.2 || close >= n || this.cut(q, A); /* who still has a way out gives up three times less often */ if (w.rng.f() > (.2 + .25 * supp + .1 * hurt / n - .1 * rank - (q.kind === 'sf' ? .25 : 0)) * (shut ? 1 : .35)) return; this.giveUp(q, men, c);
  }
  // Do the enemies they see stand where their own people are?
  cut(q, A) { let b = null, bd = 1e9; for (const s of this.w.str) if (s.team === q.team && !s.gone && s.built >= 1 && (s.def.base || s.kind === 'outpost')) { const d = len(s.x - q.x, s.y - q.y); if (d < bd) { bd = d; b = s; } } if (!b || bd < 60) return false; const a = atan2(b.y - q.y, b.x - q.x); return A.some(k => Math.abs(wrap(k - a)) < .8); }
  giveUp(q, men, c) {
    const w = this.w, t = w.tick, n = men.length, W = []; for (const s of men) { if (s.mode === 1) { w.squads_.exit(s, c.x, c.y); W.push(s.door ? w.squads_.outLeg(s) : null); } else W.push(null); if (s.mode === 1 && !W[W.length - 1]) return; }
    const H = new Squad(w, q.pl, q.kind, q.vet); H.captive = 1; H.by = c.team; H.to = c.pl; H.st = 'wait'; H.guard = H.str = H.told = 0; H.t1 = t; H.n0 = n; H.pace = PACE; H.fx = c.x; H.fy = c.y; H.x = q.x; H.y = q.y; H.tries = 0; H.hold = true; this.L.push(H); w.nav.cancel(q); q.mv = null; q.order = null; q.queue.length = 0; if (q.dr) w.drills.drop(q);
    men.forEach((s, i) => {
      if (s.task?.k === 'work') w.works?.free(s); if (s.w0) w.build.unarm?.(s); w.nav.cancel(s); w.squads_.leavePost(s); w.medical.hands(s); q.men.splice(q.men.indexOf(s), 1); s.sq = H; H.men.push(s); s.captive = 1; s.captor = H.by; s.guard = 0; s.act = s.task = s.goal = s.keepGoal = s.lent = s.back = s.hose = null; s.tgt = s.burst = s.dash = s.away = s.crate = 0; s.legs = W[i] ? [W[i]] : []; s.rl = s.jamT = 0; s.up = true; s.cut = 0;
      if (W[i]) { const d = s.door, a = atan2(c.y - d.y, c.x - d.x) + (i - (n - 1) / 2) * .8, x = d.x + cos(a) * 2.4, y = d.y + sin(a) * 2.4; if (w.squads_.free(x, y)) s.legs.push({ k: 'walk', p: [x, y] }); }
      w.players[s.pl].stat.lost++; w.players[s.pl].stat.captured = (w.players[s.pl].stat.captured || 0) + 1; w.teams[s.team].losses++; w.game.manLost(s); w.ev.push({ t: 'surrender', id: s.id, sq: q.id, pl: s.pl, team: s.team, by: H.by, w: s.w[0]?.W.id || '', x: s.x, y: s.y, z: s.h, i, n });
    }); const P = w.players[H.to]; if (P) P.stat.taken = (P.stat.taken || 0) + n; w.note(H.to, 'prisoner', men[0]); w.note(H.pl, 'captured_men', men[0]);
  }

  // --- one man, every tick (soldier.js think()) ----------------------------------------------------------------------
  man(s) {
    const w = this.w, H = s.sq; s.tgt = s.burst = 0; s.supp = Math.max(0, s.supp - .4 * DT); if (s.legs.length && !(s.captive === 2 && H.halt)) w.inf.move(s); else { s.spd = Math.max(0, s.spd - 9 * DT); const a = s.captive === 1 ? atan2(H.fy - s.y, H.fx - s.x) : s.captive === 3 ? s.goal?.dir ?? s.dir : s.dir; s.dir = turn(s.dir, a, 3 * DT); s.aim = turn(s.aim, s.dir, 4 * DT); s.lx = s.ly = 0; } s.stance = s.captive === 3 && !s.legs.length ? 1 : 0; w.inf.settle(s);
  }

  // --- the group, five times a second ----------------------------------------------------------------------------------
  // Men of a side near a place: on foot, able to fight
  near(team, x, y, r) { let n = 0; for (const s of this.w.sol) if (s.team === team && !s.state && !s.captive && !s.disarmed && s.mode < 2 && Math.abs(s.x - x) < r && Math.abs(s.y - y) < r && len(s.x - x, s.y - y) < r) n++; return n; }
  lead(H) {
    const w = this.w, t = w.tick, L = H.men; if (!L.length) return; let x = 0, y = 0; for (const s of L) { x += s.x; y += s.y; for (let k = 0; k < w.teams.length; k++) if (k === H.by || w.visible(k, s.x, s.y)) { s.seen[k] = t + 12; s.kx[k] = s.x; s.ky[k] = s.y; } } x = H.x = x / L.length; y = H.y = y / L.length;
    let g = H.guard ? w.byId.get(H.guard) : null; if (H.guard && (!g || g.state || g.captive || g.task?.k !== 'escort')) { g = null; H.guard = 0; for (const s of L) s.guard = 0; if (H.st === 'walk') { this.stop(H); H.tries = 0; if (!this.fetch(H, 30)) { this.free(H, 'guard'); return; } return; } } if (g) g.task.id = L[0].id;
    if (t % 20 < 4 && this.near(H.team, x, y, 9) && !this.near(H.by, x, y, H.st === 'kneel' ? HOLD : 14)) { this.free(H, 'friend'); return; }
    if (H.st === 'wait') { this.wait(H, g, t); return; } if (H.st === 'walk') { this.walk(H, g, t); return; }
    const E = H.str ? w.byId.get(H.str) : null; if (H.str && (!E || E.gone || E.team !== H.by)) { this.free(H, 'base'); return; } if (!H.str) { if (this.near(H.by, x, y, 40)) H.t2 = t; else if (t - (H.t2 || 0) > 200) { this.free(H, 'guard'); return; } } if (!H.told && t - H.t1 > TALK) { H.told = 1; this.talk(H); H.askT = t + ASK + H.id * 37 % 160; }
    if (!H.care && E && t - H.t1 > CARE) { H.care = 1; for (const s of L) if (s.hp < 80 || s.cut) { s.hp = Math.max(s.hp, 80); s.cut = 0; s.band = 1; s.bnd = 1; w.ev.push({ t: 'aid', k: 'bandage', id: s.id, p: s.id, x: s.x, y: s.y }); } } if (H.told && E && (H.asks || 0) < ASKS && t >= (H.askT || 0)) this.ask(H, E, t);
  }
  // --- changing sides ------------------------------------------------------------------------------------------------
  // How the battle stands for side a against side b: 0 hopeless .. 1 won. Soldiers alive and what is left of the tickets
  stands(a, b) { const w = this.w, n = T => { let k = 0; for (const s of w.sol) if (s.team === T && s.state < 2 && !s.captive) k++; return k; }, A = n(a), B = n(b), x = w.teams[a].tickets, y = w.teams[b].tickets, m = (A + 4) / (A + B + 8); return w.game.scored && x + y > 0 ? (m + x / (x + y)) / 2 : m; }
  willing(H, s) { return clamp(.12 + (this.stands(H.by, H.team) - .5) * 1.3 + (H.bad ? -.2 * Math.min(2, H.bad) : .08) + (H.care ? .05 : 0) - .07 * s.rank - (H.kind === 'sf' ? .25 : 0), .03, .8) * (H.asks > 1 ? .5 : 1); }
  ask(H, E, t) {
    const w = this.w, P = w.players[H.to]; H.asks = (H.asks || 0) + 1; H.askT = t + AGAIN; const L = H.men.filter(s => w.rng.f() < this.willing(H, s)); if (!L.length || !P || P.out || P.team !== H.by || w.army(H.to) + L.length > (w.rules.cap || 1e9)) return; const n = L.length, from = H.team, pl = H.pl;
    const q = w.squads_.create(H.to, 'rifle', L[0].x, L[0].y, { roles: [], dir: E.dir }); q.turned = 1; q.n0 = n; L.forEach((s, i) => this.enlist(s, q, i)); H.men = H.men.filter(s => !L.includes(s)); L.forEach((s, i) => w.ev.push({ t: 'turned', id: s.id, sq: q.id, pl: q.pl, team: q.team, from, x: s.x, y: s.y, i, n }));
    P.stat.turned = (P.stat.turned || 0) + n; w.note(H.to, 'turned', L[0], { n }); w.note(pl, 'defected', L[0], { n }); const R = w.training?.rallyOf && E.def.base ? w.training.rallyOf(E) : null; if (R) w.squads_.start(q, { t: 'move', x: R.x, y: R.y });
  }
  // The same man on the other side: their uniform, their rifle, full pouches
  enlist(s, q, i) {
    const w = this.w, R = ROLES.rifle; w.nav.cancel(s); s.sq = q; q.men.push(s); s.team = q.team; s.pl = q.pl; s.side = q.side; s.role = 'rifle'; s.team2 = i & 1; s.w = R.w[q.side].map(id => ({ W: WEAPONS[id], mag: WEAPONS[id].mag || 1, ammo: WEAPONS[id].ammo, cd: 0 })); s.wi = 0; s.w0 = null; s.nades = R.nades || 0; s.smokes = R.smokes || 0; s.c4 = s.drones = s.crate = 0; s.sight = R.sight; s.bare = 0;
    s.captive = 0; s.captor = -1; s.guard = 0; s.act = s.task = s.back = s.hose = s.keepGoal = null; s.legs.length = 0; s.post = null; s.cover = 0; s.goal = w.squads_.here(s, s.dir); s.next = w.tick + 8; s.supp = 0; s.stance = 0; s.tgt = 0; s.rl = s.jamT = 0; s.seen = s.seen.map(() => 0); s.turned = 1;
  }
  // Hands up. Somebody has to come for them; if nobody can, they are free after a while
  wait(H, g, t) {
    const w = this.w, L = H.men, out = L.every(s => s.mode === 0 && !s.legs.length); if (!g) { if (t % 20 < 4 && !this.fetch(H, 75) && t - H.t1 > 500 && !this.near(H.by, H.x, H.y, 45) && !w.veh.some(v => v.team === H.by && !v.dead && !v.empty && len(v.x - H.x, v.y - H.y) < 60)) this.free(H, 'guard'); return; }
    let d = 1e9, p = null; for (const s of L) { const k = len(s.x - g.x, s.y - g.y); if (k < d) { d = k; p = s; } } H.fx = g.x; H.fy = g.y; if (d < 3.4 && g.mode === 0) { if (g.legs.length) { g.legs.length = 0; g.goal = w.squads_.here(g, atan2(p.y - g.y, p.x - g.x)); } if (out && t - H.t1 > 60) this.go(H, g); return; } if (g.legs.length || w.nav.pending(g) || g.act) return;
    if (H.tries++ > 6) { H.no = g.id; this.dismiss(H, g); return; } const a = atan2(g.y - p.y, g.x - p.x), door = p.mode === 1 ? p.door : null, q = w.nav.nearest((door || p).x + cos(a) * 2, (door || p).y + sin(a) * 2, INF, 0, 6); if (q >= 0) { const [gx, gy] = w.nav.pt(q, INF); w.squads_.send(g, { x: gx, y: gy, dir: a + Math.PI, cover: 0 }, 0); }
  }
  // The nearest man on foot who has nothing better to do goes to them. Gunners, medics and leaders only if there is nobody else
  fetch(H, r) {
    const w = this.w; let b = null, bs = 1e9; for (const s of w.sol) { if (s.team !== H.by || s.state || s.captive || s.mode > 1 || s.id === H.no || s.act || s.task && s.task.k !== 'work' || s.disarmed || s.away || s.w0 || s.post?.gun || s.lift || s.tent || !s.sq || s.sq.veh || s.supp > .7) continue; const d = len(s.x - H.x, s.y - H.y); if (d > r) continue; const k = d + (s.role === 'leader' || s.w[0].W.setup || s.role === 'medic' || s.role === 'sniper' ? 25 : 0) + (s.sq.men.length < 3 ? 40 : 0) + (s.mode ? 12 : 0) + (s.hp < 50 || s.limp ? 15 : 0) + (s.pl === H.to ? 0 : 15); if (k < bs) { bs = k; b = s; } }
    if (!b) return false; if (b.task) w.works?.free(b); b.keepGoal = b.goal; w.squads_.leavePost(b); b.legs.length = 0; w.nav.cancel(b); b.hose = null; b.task = { k: 'escort', id: H.men[0].id, st: 'fetch', t0: w.tick }; b.goal = w.squads_.here(b, b.dir); H.guard = b.id; H.tries = 0; for (const s of H.men) s.guard = b.id; return true;
  }
  dismiss(H, g) { H.guard = 0; for (const s of H.men) s.guard = 0; if (g) this.off(g); }
  // A guard is done: back to his squad. If he was the last of it he carries out what it was told meanwhile
  off(g) { const w = this.w; if (g.task?.k !== 'escort') return; const alone = !g.sq.fit.length, o = g.sq.order; g.task = null; g.load = 0; g.legs.length = 0; w.nav.cancel(g); g.goal = w.squads_.here(g, g.dir); g.keepGoal = null; if (g.state || g.mode > 1) return; if (alone && o) w.squads_.start(g.sq, o); else w.medical.rejoin(g); }
  release(H) { const g = H.guard ? this.w.byId.get(H.guard) : null; H.guard = 0; if (g && !g.state) this.off(g); }
  stop(H) { const w = this.w; w.nav.cancel(H); H.mv = null; H.st = 'wait'; H.t1 = w.tick; H.halt = 0; for (const s of H.men) { s.captive = 1; s.legs.length = 0; w.nav.cancel(s); s.goal = null; } }

  // --- on the way ------------------------------------------------------------------------------------------------------
  // Nearest base or outpost of the side that took them
  base(H) { let b = null, bd = 1e9; for (const s of this.w.str) if (s.team === H.by && !s.gone && s.built >= 1 && (s.def.base || s.kind === 'outpost')) { const d = len(s.x - H.x, s.y - H.y) - (s.def.base ? 30 : 0); if (d < bd) { bd = d; b = s; } } return b; }
  // A row of free places along a wall of the base, back to the wall
  row(E, n) {
    const w = this.w, Q = w.squads_, T = []; for (const H of this.L) for (const s of H.men) T.push(s.goal || s); for (const d of [2.2, 3.6, 5.5, 8]) for (const k of [1, -1, 2, -2]) { const side = k === 1 || k === -1, sg = k > 0 ? 1 : -1, h = (side ? E.hy : E.hx) + d, R = Math.max(side ? E.hx : E.hy, n * .7), out = []; for (let u = -R + .5; u <= R && out.length < n; u += 1.3) { const a = side ? u : sg * h, b = side ? sg * h : u, x = E.x + E.c * a - E.s * b, y = E.y + E.s * a + E.c * b; if (!Q.free(x, y) || w.earth.inside(x, y) || T.some(p => len(p.x - x, p.y - y) < 1.1) || w.nav.nearest(x, y, INF, 0, 1) < 0) continue; out.push({ x, y, dir: E.dir + (side ? sg * Math.PI / 2 : sg > 0 ? 0 : Math.PI), cover: 0 }); } if (out.length === n) return out; }
    return null;
  }
  go(H, g) {
    const w = this.w, E = this.base(H), S = E ? this.row(E, H.men.length) : null; H.t1 = w.tick; if (!S) { this.kneel(H, 0); return; } H.st = 'walk'; H.str = E.id; H.halt = 0; g.task.st = 'lead'; for (const s of H.men) s.captive = 2; w.squads_.march(H, S[0].x, S[0].y, S[0].dir, H.men, { slots: S });
  }
  walk(H, g, t) {
    const w = this.w, L = H.men, E = w.byId.get(H.str); if (!g) return; if (!E || E.gone || E.team !== H.by) { this.go(H, g); return; } const d = len(g.x - H.x, g.y - H.y); H.halt = d > (H.halt ? 7 : 13) ? 1 : 0; const f = L.reduce((a, s) => Math.max(a, len(s.x - s.goal.x, s.y - s.goal.y)), 0), on = L.some(s => s.legs.length || w.nav.pending(s)) || !!H.mv || w.nav.pending(H);
    if (!on) { if (f < 4 || H.tries++ > 3) { this.kneel(H, f < 45 ? E.id : 0); return; } this.go(H, g); return; }
    // the guard walks behind them at their pace, a little to the side, his rifle on them
    const m = L[0], a = m.dir, gx = H.x - cos(a) * 2 - sin(a) * .8, gy = H.y - sin(a) * 2 + cos(a) * .8; g.load = d < 5 && g.hp >= 50 && !g.limp ? .66 : 0; if (len(gx - g.x, gy - g.y) > 1.5 && !w.nav.pending(g) && !g.act && (!g.legs.length || len(gx - g.goal.x, gy - g.goal.y) > 1.8)) { const ok = w.squads_.free(gx, gy); w.squads_.send(g, { x: ok ? gx : m.x, y: ok ? gy : m.y, dir: a, cover: 0 }, 0); }
    void t;
  }
  kneel(H, str) { const w = this.w, n = H.men.length; w.nav.cancel(H); H.mv = null; H.st = 'kneel'; H.str = str; H.t1 = H.t2 = w.tick; H.men.forEach((s, i) => { s.captive = 3; s.guard = 0; s.legs.length = 0; w.nav.cancel(s); s.goal = { x: s.x, y: s.y, dir: s.goal?.dir ?? s.dir, cover: 0 }; s.post = null; w.ev.push({ t: 'prisoner_in', id: s.id, pl: s.pl, team: s.team, by: H.by, str, x: s.x, y: s.y, i, n }); }); this.release(H); }
  // What they know: where their own side has built
  talk(H) {
    const w = this.w, t = w.tick, by = H.by, s = H.men[0], L = []; let b = null; for (const e of w.str) if (e.team === H.team && !e.gone && (e.def.base || e.def.tab === 'base')) { e.seen[by] = Math.max(e.seen[by] || 0, t + SHOWN * 20); L.push(e.id); if (!b || e.def.base && !b.def.base) b = e; } if (!b) return; w.ev.push({ t: 'prisoner_talks', id: s.id, pl: s.pl, team: s.team, by, T: SHOWN, x: s.x, y: s.y, L }); for (const p of w.teams[by].players) w.note(p, 'talks', b);
  }
  // Free again, with the weapon of the man who is not there any more. Alone among enemies they run for their own people
  free(H, why) {
    const w = this.w, t = w.tick, L = H.men, q = w.squads_.create(H.pl, H.kind, H.x, H.y, { roles: [], vet: H.vet, dir: L[0].dir }); w.nav.cancel(H); H.mv = null; H.men = []; q.n0 = L.length; L.forEach((s, i) => {
      w.nav.cancel(s); s.sq = q; q.men.push(s); s.team2 = i & 1; s.captive = 0; s.captor = -1; s.guard = 0; s.legs.length = 0; s.post = null; s.cover = 0; s.goal = w.squads_.here(s, s.dir); s.next = t + 8; s.supp = .2; s.stance = 1; w.players[s.pl].stat.lost--; w.players[s.pl].stat.captured--; w.teams[s.team].losses--; w.game.manBack?.(s); w.ev.push({ t: 'prisoner_freed', id: s.id, pl: s.pl, team: s.team, by: H.by, x: s.x, y: s.y, why });
    }); this.release(H); w.note(H.pl, 'freed', L[0]); if (why === 'friend' || w.players[H.pl].out) return;
    let b = null, bd = 420; for (const o of w.squads) if (o !== q && o.team === q.team && o.men.length > 2 && !o.veh && !o.gone) { const d = len(o.x - H.x, o.y - H.y); if (d < bd) { bd = d; b = o; } } for (const s of w.str) if (s.team === q.team && !s.gone && s.def.base) { const d = len(s.x - H.x, s.y - H.y); if (d < bd) { bd = d; b = s; } } if (b && bd > 15) w.squads_.start(q, { t: 'retreat', x: b.x, y: b.y });
  }

  // --- replays, tests --------------------------------------------------------------------------------------------------
  hash(h) { h.i(this.L.length); for (const H of this.L) { h.i(H.by).i(H.guard).i(H.str).i(H.told).i(H.men.length); for (const s of H.men) h.i(s.captive); } }
  check(bad) {
    const w = this.w; for (const H of this.L) { if (w.squads.includes(H)) bad.push(`prisoners #${H.id} have a card`); for (const s of H.men) { if (!s.captive || s.state) bad.push(`man #${s.id} is no prisoner but kept as one`); if (s.sq !== H) bad.push(`prisoner #${s.id} belongs to another squad`); } const g = H.guard ? w.byId.get(H.guard) : null; if (g && !g.state && g.task?.k !== 'escort') bad.push(`guard #${g.id} does not know that he is one`); }
    for (const s of w.sol) if (s.captive && s.state < 2 && !this.L.includes(s.sq)) bad.push(`prisoner #${s.id} is held by nobody`); else if (!s.state && s.task?.k === 'escort' && !this.L.some(H => H.guard === s.id)) bad.push(`man #${s.id} guards nobody`);
  }
}
