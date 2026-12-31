// A player takes one of his soldiers into his own hands: he looks and shoots through the scope of this man, or he leads him himself, step by step (hand_walk.js).
// Module of the world, w.hand, last in w.mods (setup.js). As long as somebody leads a man, neither his squad nor he himself decides anything: soldier.js think() calls man(s) instead.
//
// COMMANDS  take   {id, on: 1 | 0, k: 'scope' | 'man'}       id = soldier. on 0 gives him back to his squad. Refused with the event hand {k: 'no', why}
//           hand   {id, yaw, pitch, z, e, mx, my, b, x, y, h}     where he looks (radians; pitch above the horizon), z = half the angle his lens shows, e = id of what is in the cross-hair. With k 'man' also where he walks (direction on the map, length 0..1),
//                                                            what he holds down (b: 1 run, 2 aim carefully, 4 trigger) and the point on the map he aims at (x, y, height h). Sent when something changes, once a second at the least
//           shoot  {id, yaw, pitch, e}           one shot along exactly this direction, computed here from the eye of the man
//           handle {id, k, x, y, v}               k: 'reload' | 'stance' (v: 0 stands, 1 kneels, 2 lies) | 'frag' | 'smoke' (thrown to x, y) | 'gun' (his other weapon) | 'use' (what() says what that is here) | 'lead' (v: 1 the squad comes along)
// MAN       s.hand = { p: player, k, yaw, pitch, z, e, mx, my, b, x, y, h, st: posture he was told to take, wi: weapon of the scope, cd: seconds until the next round is in the chamber, q: tick until which a pull of the trigger waits for that,
//                      heat: how far the muzzle has climbed 0..1, lock: seconds a missile has looked at e, t: tick of the last word from the player, go: 1 he still walks to his window, wind: breath for running 0..1, door, stair: on his way through one, lead }
// EVENTS    hand   {k: 'on' | 'off' | 'no', why, id, pl, m: 'scope' | 'man'}
//           hit    {w, id: who fired, team, ex, ey, ez, k: surface as in shot, dx, dy, dz}      a bullet with a time of flight has arrived. Its shot was the usual event with k 'none'
//           struck {w, id: who fired, who, part: 'head' | 'body' | 'limb' | 'armour', out: 'dead' | 'down' | 'hurt', x, y, z, d: metres}     somebody was hit by a man in a player's hand
import { STATICS } from './statics.js';
import { Combat } from './combat.js';
import { TUNE } from './tune.js';
import { F_VEH } from './grid.js';
import { clamp, sin, cos, atan2, sqrt, len, wrap, turn } from './gmath.js';
import { WALK } from './hand_walk.js';
const DT = .05, G = 9.81, FAR = 620, ZERO = 100, SILENT = 200; // metres a bullet is followed; distance the scopes are set to; ticks without a word from the player after which the man goes back to his squad

// What one can look through. Rifles: v speed at the muzzle, drag share of it lost per metre, bolt seconds from shot to shot, sp scatter in thousandths. Launchers: tube 'lock' holds the cross on a target first, 'wire' is steered with the cross. zoom: what the lens shows from top to bottom, in degrees
export const GLASS = {
  sniper: { v: 870, drag: .0006, bolt: 1.5, sp: .12, zoom: [11, 6, 3.4, 2.1] }, dmr: { v: 790, drag: .0009, bolt: .3, sp: .26, zoom: [12, 7, 4.4] }, svd: { v: 830, drag: .00085, bolt: .34, sp: .28, zoom: [12, 7, 4.4] },
  javelin: { tube: 'lock', zoom: [13, 6.5, 3.6] }, stinger: { tube: 'lock', zoom: [24, 12] }, igla: { tube: 'lock', zoom: [24, 12] }, kornet: { tube: 'wire', zoom: [13, 6.5, 3.6] },
};
// The weapon of a man one can look through: its number in s.w, -1 = none
export const glassOf = s => s.w0 ? -1 : s.w.findIndex(g => GLASS[g.W.id]);

// --- ballistics ------------------------------------------------------------------------------------------------------
const run1 = b => { const v = sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz), k = 1 - Math.min(.5, b.k * v * DT); b.vx *= k; b.vy *= k; b.vz = b.vz * k - G * DT; }; // speed after one tick
const FALL = new Map();
// Fall below a straight line and seconds of flight at d metres, exactly as the bullets of this module fly
export function fall(id, d) {
  let T = FALL.get(id); if (!T) { const L = GLASS[id], b = { vx: L.v, vy: 0, vz: 0, k: L.drag }; T = [[0, 0]]; let x = 0, z = 0; while (x < FAR + 60) { x += b.vx * DT; z += b.vz * DT - G * DT * DT / 2; run1(b); T.push([x, -z]); } FALL.set(id, T); }
  let i = 1; while (i < T.length - 1 && T[i][0] < d) i++; const a = T[i - 1], b = T[i], u = clamp((d - a[0]) / (b[0] - a[0]), 0, 1); return [a[1] + (b[1] - a[1]) * u, (i - 1 + u) * DT];
}
export const zero = id => fall(id, ZERO)[0] / ZERO; // how much higher than the line of sight the barrel points
export const hold = (id, d) => fall(id, d)[0] / d - zero(id); // angle below the cross-hair at which the bullet is at d metres

// The eye of the man behind his lens. a = share of the tick that has passed (pictures between two ticks), yaw = where he looks. At a window or on the edge of a roof he holds the rifle out over the sill
export function lens(w, s, o = {}, a = 1, yaw = s.hand ? s.hand.yaw : s.aim) {
  o.x = s.px + (s.x - s.px) * a + s.lx; o.y = s.py + (s.y - s.py) * a + s.ly; o.z = s.ph + (s.h - s.ph) * a + Combat.eye(s); const p = s.mode === 1 ? s.post?.ref : null, b = p ? w.grid.buildings[s.b] : null;
  if (b && p.s === s.fl && p.a !== undefined && len(s.x - p.x, s.y - p.y) < .8) { const k = clamp(cos(yaw - p.a) * 3, 0, 1) * .78; o.x += cos(p.a) * k; o.y += sin(p.a) * k; if (k > .3) o.z = Math.max(o.z, b.floorZ(p.s) + (p.s === b.ns ? 1.12 : 1.04)); } return o;
}
// How far he can turn: a man at a window sees only what lies in front of it. [middle, half the angle] or null
export function arc(w, s) { const p = s.mode === 1 ? s.post?.ref : null; return p && p.a !== undefined && p.s < w.grid.buildings[s.b].ns ? [p.a, 1.32] : null; }

// --- where the parts of a man are ------------------------------------------------------------------------------------
// Measured from the pictures of the postures (art/soldiers/clips.js): [forward, height, to the right] of the middle of the head, both ends of the trunk, both ends of the legs
const POSE = {
  stand: [[.12, 1.63, 0], [.02, .95, 0, .04, 1.36, 0], [-.04, .1, 0, .04, .9, 0]], aim: [[.17, 1.56, .19], [.03, .95, .04, .07, 1.32, .09], [-.06, .1, 0, .04, .9, .03]], run: [[.38, 1.49, 0], [.03, .9, 0, .24, 1.3, 0], [-.12, .15, 0, .06, .85, 0]], trench: [[.3, 1.56, .09], [.04, .95, .03, .16, 1.33, .06], [.06, .1, 0, .03, .9, 0]],
  window: [[.16, 1.36, .23], [-.05, .8, .04, .04, 1.14, .12], [-.08, .1, .02, -.02, .72, .04]], kneel: [[.13, 1.18, .08], [-.08, .55, .03, .02, .94, .05], [-.34, .14, .03, .32, .42, 0]], kneelAim: [[.11, 1.15, .21], [-.08, .55, .04, .02, .92, .11], [-.34, .14, .03, .32, .42, 0]], stoop: [[.37, 1.33, .02], [0, .78, .02, .2, 1.12, .02], [-.02, .12, .03, .1, .68, 0]],
  prone: [[.26, .43, .09], [-.32, .15, 0, .12, .27, .06], [-1.12, .09, -.1, -.36, .13, 0]], lie: [null, [-.72, .17, 0, .1, .14, 0], [.1, .14, 0, .78, .16, 0]],
};
export function poseOf(w, s) {
  if (s.state) return 'lie'; const go = s.spd > .4, on = (s.tgt > 0 || s.hand || w.tick - s.lastShot < 45) && s.up !== false; if (s.stance === 2) return 'prone'; if (s.stance === 1) return go ? 'stoop' : on ? 'kneelAim' : 'kneel'; if (go) return s.spd > 2.2 ? 'run' : on ? 'aim' : 'stand'; return s.mode === 1 && s.post ? 'window' : s.inT && s.post?.step ? 'trench' : on ? 'aim' : 'stand';
}
// Way along the ray (x, y, z) + d·t, at most L long, to where it passes the line a-b at less than r metres; -1 = it does not
function pass(x, y, z, dx, dy, dz, L, ax, ay, az, bx, by, bz, r) {
  const ux = bx - ax, uy = by - ay, uz = bz - az, wx = x - ax, wy = y - ay, wz = z - az, b = dx * ux + dy * uy + dz * uz, c = ux * ux + uy * uy + uz * uz, d = dx * wx + dy * wy + dz * wz, e = ux * wx + uy * wy + uz * wz, D = c - b * b; let s = D > 1e-6 ? clamp((e - b * d) / D, 0, 1) : 0; const t = clamp(s * b - d, 0, L); if (c > 1e-6) s = clamp((e + t * b) / c, 0, 1);
  const px = wx + dx * t - ux * s, py = wy + dy * t - uy * s, pz = wz + dz * t - uz * s, q = px * px + py * py + pz * pz; return q < r * r ? Math.max(0, t - sqrt(r * r - q)) : -1;
}
// Does the ray hit this man, and where? f = share of the tick after which it gets to him. Returns [metres, part] or null
export function body(w, s, x, y, z, dx, dy, dz, L, f = 1) {
  const X = s.px + (s.x - s.px) * f + s.lx, Y = s.py + (s.y - s.py) * f + s.ly, Z = s.ph + (s.h - s.ph) * f, a = s.spd > .4 && !s.tgt && !s.hand || s.state ? s.dir : s.aim, c = cos(a), n = sin(a), P = POSE[poseOf(w, s)]; let best = null;
  const at = (q, i) => [X + q[i] * c - q[i + 2] * n, Y + q[i] * n + q[i + 2] * c, Z + q[i + 1]], test = (q, r, part) => { const A = at(q, 0), B = q.length > 3 ? at(q, 3) : A, t = pass(x, y, z, dx, dy, dz, L, ...A, ...B, r); if (t >= 0 && (!best || t < best[0] || part === 'head' && t < best[0] + .25)) best = [t, part]; };
  test(P[2], .16, 'limb'); test(P[1], .225, 'body'); if (P[0]) test(P[0], .135, 'head'); return best;
}

const CARE = { bandage: 1, rearm: 1, loot: 1, crate: 1, putdown: 1, spot: 1, work: 1, dig: 1, fix: 1, tube: 1, feed: 1, stack: 1, bomb: 1 }; // what he drops at once when somebody takes him
export class Hand {
  constructor(w) {
    this.w = w; w.hand = this; this.men = []; this.b = []; this.r = {}; this.o = {};
    w.cmds.take = (w, c) => w.hand.take(c); w.cmds.hand = (w, c) => { const s = w.hand.mine(c); if (s) w.hand.hear(s.hand, c); }; w.cmds.shoot = (w, c) => { const s = w.hand.mine(c); if (s) { w.hand.hear(s.hand, c); s.hand.q = w.tick + 5; } }; w.cmds.handle = (w, c) => { const s = w.hand.mine(c); if (s) w.hand.handle(s, c); }; w.acts.vault = (s, A) => w.hand.a_vault(s, A);
  }
  mine(c) { const s = this.w.byId.get(c.id); return s?.hand && s.hand.p === c.p ? s : null; }
  // What the player says about looking and walking. Everything is checked: a number that is none stays what it was
  hear(H, c) { const n = (k, a, b) => { const v = c[k]; if (typeof v === 'number' && v === v) H[k] = clamp(v, a, b); }, M = this.w.map.size; n('yaw', -50, 50); n('pitch', -1.35, 1.35); n('z', .01, .4); n('mx', -1, 1); n('my', -1, 1); n('x', 0, M); n('y', 0, M); n('h', -50, 400); if (c.e !== undefined) H.e = c.e | 0; if (c.b !== undefined) H.b = c.b & 7; H.t = this.w.tick; }

  // --- taking a man and giving him back ------------------------------------------------------------------------------
  take(c) {
    const w = this.w, s = w.byId.get(c.id), P = w.players[c.p]; if (!s?.sq || s.role === undefined || s.team !== P.team || !(s.pl === c.p || w.players[s.pl]?.share)) return; if (!c.on) { if (s.hand?.p === c.p) this.drop(s, 'given'); return; }
    const k = c.k === 'man' ? 'man' : 'scope', wi = glassOf(s), no = why => { w.ev.push({ t: 'hand', k: 'no', why, id: s.id, pl: c.p, m: k }); }; if (s.hand && s.hand.p !== c.p) return no('taken'); if (s.state) return no('down'); if (s.captive || s.disarmed || s.cross || s.task?.k === 'escort' || s.sq.veh) return no('busy'); if (s.mode === 2) return no('aboard'); if (s.mode > 1 || s.lift || s.act && /^(hatch|climbout|postin|climbdown|rope|towed|carried)$/.test(s.act.k)) return no('away'); if (k === 'scope' && wi < 0) return no('noscope');
    for (const id of this.men.slice()) { const o = w.byId.get(id); if (o && o !== s && o.hand?.p === c.p) this.drop(o, 'other'); } const was = s.hand, q = s.sq; if (s.task?.k === 'work') w.works?.free(s); w.nav.cancel(s); if (s.task) { const p = s.task.k === 'revive' ? w.byId.get(s.task.id) : null; if (p && p.helper === s.id) p.helper = 0; s.goal = s.keepGoal || s.goal; s.keepGoal = null; } w.medical.hands(s); if (s.act && (CARE[s.act.k] || s.task)) { s.act = null; s.actT = 0; } s.task = s.lent = s.back = s.hide = s.hose = null; s.tgt = s.burst = s.dash = s.away = 0; s.pauseT = 0;
    s.hand = { p: c.p, k, yaw: s.aim, pitch: 0, z: .1, e: 0, mx: 0, my: 0, b: 0, x: s.x + cos(s.aim) * 30, y: s.y + sin(s.aim) * 30, h: s.h + 1.2, st: 0, wi: k === 'scope' ? wi : 0, cd: was ? was.cd : .2, q: 0, heat: 0, lock: 0, t: w.tick, t0: w.tick, go: 0, wind: was ? was.wind : 1, door: null, stair: null, lead: was ? was.lead : 0, band: 0 }; if (!this.men.includes(s.id)) this.men.push(s.id);
    if (k === 'scope') { if (q.moving && q.men.length < 3) w.squads_.give(q, { t: 'hold' }); this.settleIn(s, s.hand); s.wi = wi; } else { w.squads_.leavePost(s); s.goal = null; s.legs.length = 0; s.hand.st = s.stance; if (s.w0) w.build.unarm?.(s); s.wi = 0; }
    w.ev.push({ t: 'hand', k: 'on', id: s.id, pl: c.p, m: k });
  }
  // Behind the lens: where he is if he sees something from there. In a house he first goes to the nearest free window
  settleIn(s, H) {
    const w = this.w, g = s.goal; s.legs.length = 0; H.st = s.post || s.cover ? s.cover && s.cover < .85 && !s.post ? 1 : 0 : 1; if (s.mode === 1) { const b = w.grid.buildings[s.b], [u, v] = b.local(s.x, s.y); if (s.post?.ref && s.post.ref.a !== undefined) return; let p = null, bd = 1e9; const yaw = s.sq.thx ? atan2(s.sq.thy - s.y, s.sq.thx - s.x) : s.aim; for (const q of b.posts) { if (q.by >= 0 && q.by !== s.id) continue; const d = len(q.u - u, q.v - v) + Math.abs(q.s - s.fl) * 9 + Math.abs(wrap(q.a - yaw)) * 3; if (d < bd) { bd = d; p = q; } } if (p) { w.squads_.leavePost(s); s.goal = { x: p.x, y: p.y, dir: p.a, kind: 'win', cover: .95, b0: b.id, fl: p.s, u: p.u, v: p.v, ci: p.i, cj: p.j, ref: p }; if (w.squads_.roomTo(s, s.goal)) { p.by = s.id; H.go = 1; } else s.goal = g; } return; }
    if (!g || len(g.x - s.x, g.y - s.y) > 1.5) { w.squads_.leavePost(s); s.goal = w.squads_.here(s, s.aim); } else if (s.goal && !s.post) { s.post = g.step || g.kind ? g : null; s.cover = g.cover || 0; }
  }
  drop(s, why) {
    const w = this.w, H = s.hand, i = this.men.indexOf(s.id); if (i >= 0) this.men.splice(i, 1); if (!H) return; s.hand = null; s.wi = 0; s.tgt = s.burst = 0; s.next = w.tick + 4; s.setup = 0; w.ev.push({ t: 'hand', k: 'off', why, id: s.id, pl: H.p, m: H.k });
    if (s.state || s.captive || s.mode > 1 || !s.sq) return; if (H.door) this.through(s, H, 9); if (H.stair) s.stairH = undefined; const q = s.sq; if (s.act?.k === 'throw') return this.home(s, H); if (H.k === 'scope' && !H.go && s.goal && !q.moving && !(q.order && q.order.t !== 'hold')) { if (s.goal.cover || s.goal.kind) { s.post = s.goal.step || s.goal.kind ? s.goal : null; s.cover = s.goal.cover || 0; } return; } this.home(s, H);
  }
  // Back to his comrades. A man alone stays where he is
  home(s, H) { const w = this.w, q = s.sq; s.keepGoal = null; if (H.k === 'man') w.squads_.leavePost(s); if (!q.men.some(m => m !== s && !m.state && !m.away)) { if (H.k === 'man' || !s.goal) s.goal = this.rest(s); q.x = s.x; q.y = s.y; return; } if (q.moving || q.order && q.order.t !== 'hold') { s.away = 1; if (!s.legs.length) s.goal = w.squads_.here(s, s.dir); return; } w.medical.rejoin(s); }
  // The place he stands at, with the cover it gives
  rest(s) { const w = this.w; if (s.mode === 1) { const b = w.grid.buildings[s.b], [u, v] = b.local(s.x, s.y), i = clamp(Math.floor(u / 3.6), 0, b.cw - 1), j = clamp(Math.floor(v / 3.6), 0, b.cd - 1), p = s.post?.ref; if (p && p.a !== undefined) { p.by = s.id; return { x: p.x, y: p.y, dir: p.a, kind: 'win', cover: .95, b0: b.id, fl: p.s, u: p.u, v: p.v, ci: p.i, cj: p.j, ref: p }; } return { x: s.x, y: s.y, dir: s.aim, kind: 'room', cover: 0, b0: b.id, fl: s.fl, u, v, ci: i, cj: j }; } return { x: s.x, y: s.y, dir: s.aim, cover: s.cover || 0, step: s.inT && s.post?.step ? 1 : 0 }; }

  // --- every tick ----------------------------------------------------------------------------------------------------
  // Called by soldier.js think() for a man somebody leads
  man(s) {
    const w = this.w, I = w.inf, t = w.tick, H = s.hand; s.tgt = 0; s.burst = 0; s.hose = null; s.pauseT = 0; if (s.act?.k !== 'revive') s.task = null; s.away = 0; H.cd -= DT; if (H.k === 'man') { this.walk(s, H); return; }
    const S = s.w[H.wi], L = S && GLASS[S.W.id]; if (!L) { this.drop(s, 'noscope'); return; } if (s.act) { if (CARE[s.act.k]) s.act = null; else { I.doAct(s); if (s.act) { I.settle(s); return; } } } this.dress(s, H); if (H.go) { if (s.legs.length) { I.move(s); I.settle(s); return; } H.go = 0; if (!s.post) { s.post = s.goal; s.cover = s.goal?.cover || 0; } H.yaw = s.aim; }
    s.legs.length = 0; s.spd = Math.max(0, s.spd - 9 * DT); if (s.climb > 0) s.climb -= DT; s.up = true; s.stance = H.st; s.wi = H.wi; const A = arc(w, s); if (A) H.yaw = A[0] + clamp(wrap(H.yaw - A[0]), -A[1], A[1]); s.aim = turn(s.aim, H.yaw, 7 * DT); s.dir = s.aim; const g = s.goal, n = g?.lean; s.lx += clamp((n ? n[0] : 0) - s.lx, -.12, .12); s.ly += clamp((n ? n[1] : 0) - s.ly, -.12, .12);
    if (s.setup < (S.W.setup || 0)) s.setup += DT; if (S.mag <= 0 && s.rl <= 0 && H.cd <= 0 && S.ammo > 0) I.reload(s, H.wi); s.up = true; if (L.tube) this.tube(s, H, S, L); else if (H.q >= t && H.cd <= 0 && s.rl <= 0 && S.mag > 0) { H.q = 0; this.fire(s, H, S, L); } H.cd = Math.max(H.cd, 0); if ((t + s.id) % 4 === 0) this.watch(s, H, L); if ((t + s.id) % 16 === 0) I.scan(s); s.tgt = 0; I.settle(s);
  }
  // He binds up his wounds himself as soon as nobody shoots and he does not either
  dress(s, H) { const t = this.w.tick; if (s.cut && t - s.lastShot > 80 && t - s.hitT > 80) { H.band += DT; if (H.band > 7) { H.band = 0; s.hp = Math.min(100, s.hp + (s.bnd ? 6 : 24)); s.bnd = 1; s.band = 1; s.cut = 0; this.w.ev.push({ t: 'band', id: s.id, x: s.x, y: s.y, z: s.h, snd: 'bandage' }); } } else H.band = 0; }
  // Whoever is inside the picture of the lens and not hidden is known to the whole team. A heat picture looks through thin smoke
  watch(s, H) {
    const w = this.w, F = w.foes[s.team], o = lens(w, s, this.o), t = w.tick, half = Math.max(H.z, .02) * 1.25, see = (x, y, z, d) => { const k = w.grid.sight(o.x, o.y, o.z, x, y, z); return k < .12 ? 0 : w.combat.smoke.length ? k * sqrt(w.combat.smokeBlock(o.x, o.y, x, y)) : k; }, inn = (e, wide) => { const dx = e.x - o.x, dy = e.y - o.y, d = sqrt(dx * dx + dy * dy); return d < 460 && d > 2 && Math.abs(wrap(atan2(dy, dx) - H.yaw)) < half + wide / d ? d : 0; };
    let n = 0; for (const e of F.sol) { if (e.mode === 2 || e.mode > 3) continue; const d = inn(e, 1); if (!d || n > 24) continue; n++; if (see(e.x + e.lx, e.y + e.ly, e.h + Combat.top(e) * .92, d) > .12) { w.inf.spot(e, s.team); s.sq.contact = Math.max(s.sq.contact, t - 60); } }
    for (const v of F.veh) { if (v.dead) continue; const d = inn(v, 4); if (d && see(v.x, v.y, v.h + v.box[2] * .85, d) > .1) w.inf.spot(v, s.team); } for (const b of F.str) if (!b.gone && b.def.sight && inn(b, 6)) b.seen[s.team] = Math.max(b.seen[s.team], t + 2000);
  }
  // Ground that is lit up for the team because somebody looks at it through a lens
  sight(team, add) { const w = this.w; for (const id of this.men) { const s = w.byId.get(id), H = s?.hand; if (!H || s.team !== team || H.k !== 'scope' || H.go) continue; const p = clamp(H.pitch, -.6, 0), z = lens(w, s, this.o).z, c = cos(H.yaw), n = sin(H.yaw); for (let d = 60; d < 430; d += 34) { const x = s.x + c * d, y = s.y + n * d; if (x < 0 || y < 0 || x > w.map.size || y > w.map.size) break; if (Math.abs(atan2(w.map.hAt(x, y) + 1 - z, d) - p) < H.z * 1.6 + 4 / d) add(x, y, 14 + d * H.z * .6); } } }

  // --- the shot --------------------------------------------------------------------------------------------------------
  fire(s, H, S, L) {
    const w = this.w, W = S.W, r = w.rng, o = lens(w, s, this.o), sp = L.sp * .001 * (1 + 2 * s.supp) * (s.stance === 2 ? .85 : s.stance ? 1 : 1.2) * (w.storm?.on ? w.storm.shake(s.x, s.y) : 1), a = H.yaw + r.gauss() * sp, p = H.pitch + r.gauss() * sp + zero(W.id), c = cos(p), dx = cos(a) * c, dy = sin(a) * c, dz = sin(p);
    S.mag--; s.lastShot = w.tick; H.cd = L.bolt; H.heat = 1; this.b.push({ W, id: s.id, sh: w.src(s), x: o.x, y: o.y, z: o.z, x0: o.x, y0: o.y, vx: dx * L.v, vy: dy * L.v, vz: dz * L.v, k: L.drag, d: 0, near: s.cover || s.post ? 2.4 : 1.4 }); w.ev.push({ t: 'shot', w: W.id, id: s.id, x: s.x + s.lx + cos(a) * .7, y: s.y + s.ly + sin(a) * .7, z: w.inf.eyeZ(s) - .06, ex: o.x + dx * 380, ey: o.y + dy * 380, ez: o.z + dz * 380, k: 'none', tr: 0, team: s.team, eye: 1 }); w.reveal(s);
    if (w.inf.jams(s, W)) { s.jamT = w.tick || 1; s.rl = 2.8; w.ev.push({ t: 'jam', id: s.id, x: s.x, y: s.y }); }
  }
  // Launchers. A missile that finds its own way wants to look at its target for a while first; one on a wire flies where the cross points
  tube(s, H, S, L) {
    const w = this.w, W = S.W, t = w.tick, e = H.e ? w.byId.get(H.e) : null, o = lens(w, s, this.o), fly = H.fly ? w.combat.list.find(p => p.id === H.fly) : null, c = cos(H.pitch), dx = cos(H.yaw) * c, dy = sin(H.yaw) * c, dz = sin(H.pitch); if (fly) { if (L.tube === 'wire') { const d = len(fly.x - o.x, fly.y - o.y) + 34; fly.tx = o.x + dx * d; fly.ty = o.y + dy * d; fly.tz = o.z + dz * d; } } else H.fly = 0;
    let ok = 1; if (L.tube === 'lock') { const E = e && !e.dead && !e.gone && e.team !== s.team && (e.isVeh ? W.air ? e.cls === 'heli' && !e.low : e.cls !== 'heli' || e.low : !!W.air && (e.isDrone || e.isPlane)) ? e : null, d = E ? len(E.x - o.x, E.y - o.y) : 0, on = E && d > W.min && d < W.range * 1.15 && Math.abs(wrap(atan2(E.y - o.y, E.x - o.x) - H.yaw)) < .03 + 3 / d && Math.abs(atan2(E.h + (E.box ? E.box[2] * .5 : .5) - o.z, d) - H.pitch) < .04 + 3 / d && w.grid.sight(o.x, o.y, o.z, E.x, E.y, E.h + (E.box ? E.box[2] * .85 : .3)) > .15; if (on && s.setup >= (W.setup || 0) && s.rl <= 0 && S.mag > 0) H.lock = Math.min(W.lock, H.lock + DT); else H.lock = Math.max(0, H.lock - 3 * DT); ok = H.lock >= W.lock - .01; }
    if (H.q < t || H.cd > 0 || s.rl > 0 || S.mag <= 0 || !ok || s.setup < (W.setup || 0) || H.fly) return; H.q = 0; const a = H.yaw, tgt = L.tube === 'lock' ? e.id : 0, D = 60, p = w.combat.launch({ k: 'mis', W, x: o.x + cos(a) * .5, y: o.y + sin(a) * .5, z: o.z + .1, dx: dx * .99, dy: dy * .99, dz: W.guided === 'top' ? .55 : W.air ? Math.max(.5, dz) : dz + .05, v: W.v * .35, sh: w.src(s), tgt, tx: tgt ? e.x : o.x + dx * D, ty: tgt ? e.y : o.y + dy * D, tz: tgt ? e.h + 1 : o.z + dz * D, max: W.range * 1.5, near: 3 });
    H.fly = p.id; H.lock = 0; S.mag--; H.cd = 1.2; H.heat = 1; s.lastShot = t; w.reveal(s); w.ev.push({ t: 'muzzle', w: W.id, x: s.x, y: s.y, z: w.inf.eyeZ(s) - .1, a, id: s.id, back: 1 });
  }

  // --- bullets on their way --------------------------------------------------------------------------------------------
  step() {
    const w = this.w; if (this.b.length) { let n = 0; for (const b of this.b) if (this.fly(b)) this.b[n++] = b; this.b.length = n; }
    for (const id of this.men.slice()) { const s = w.byId.get(id), H = s?.hand; if (!H) { const i = this.men.indexOf(id); if (i >= 0) this.men.splice(i, 1); continue; } if (H.heat > 0) H.heat = Math.max(0, H.heat - DT * (H.k === 'scope' ? 1.6 : H.b & 4 ? .5 : 2.6)); if (s.state) this.drop(s, s.state === 1 ? 'hit' : 'dead'); else if (s.captive) this.drop(s, 'caught'); else if (s.mode > 1) this.drop(s, 'aboard'); else if (w.tick - H.t > SILENT || w.players[H.p]?.out) this.drop(s, 'silent'); else { const q = s.sq; if (!q.men.some(m => m !== s && !m.state && !m.hand)) { q.x = s.x; q.y = s.y; q.dir = s.aim; if (H.k === 'man') q.moving = false; } } }
  }
  // One tick of flight, against everything that stands in the way and against the men where they are at that moment. false = it has arrived
  fly(b) {
    const w = this.w, C = w.combat, R = w.rng, W = b.W, sh = b.sh, vz = b.vz - G * DT / 2, n = sqrt(b.vx * b.vx + b.vy * b.vy + vz * vz), L = n * DT, dx = b.vx / n, dy = b.vy / n, dz = vz / n, back = b.d ? .4 : 0, x = b.x, y = b.y, z = b.z, ih = 1 / Math.max(.02, dx * dx + dy * dy); 
    const r = w.grid.bullet(x - dx * back, y - dy * back, z - dz * back, dx, dy, dz, L + back, () => R.f(), this.r, b.d ? 0 : b.near, W.pen > 1.5 ? .35 : W.dmg > 50 ? .2 : 0); let hd = r.hit === 'none' ? L : Math.max(0, r.d - back), hit = null, part = '';
    for (const s of w.sol) {
      if (s.state > 1 || s.mode === 2 || s.mode > 3 || s.captive || s.id === b.id) continue; const ox = s.x - x, oy = s.y - y, t = (ox * dx + oy * dy) * ih; if (t < -2 || t > L + 2) continue; const px = ox - dx * t, py = oy - dy * t, d2 = px * px + py * py; if (d2 > 7) continue; if (s.team === sh.team) continue; const f = clamp(t / L, 0, 1), q = d2 < 4 ? body(w, s, x, y, z, dx, dy, dz, L, f) : null;
      if (q && q[0] < hd + .12) { if (!hit || q[0] < hd) { hd = q[0]; hit = s; part = q[1]; } } else if (s.state === 0 && t < hd + 1.6 && t > 0) { const zz = z + dz * t, lo = s.h, hi = s.h + Combat.top(s), dv = zz < lo ? lo - zz : zz > hi ? zz - hi : 0, m = sqrt(d2 + dv * dv); if (m < 2.4) C.suppress(s, W.supp * TUNE.suppShot * (1 - m / 2.6) * (s.cover ? .75 : 1), sh); }
    }
    for (const e of w.veh) { if (e.dead || e.id === sh.vid) continue; const ox = e.x - x, oy = e.y - y, t = (ox * dx + oy * dy) * ih, Q = e.rad; if (t < -Q || t > hd + Q) continue; const px = ox - dx * t, py = oy - dy * t; if (px * px + py * py > Q * Q) continue; const q = C.hitBox(x, y, z, dx, dy, dz, e); if (q >= 0 && q < hd) { hd = q; hit = e; part = 'armour'; } }
    const dr = w.drones?.ray(x, y, z, dx, dy, dz, hd, sh.team); if (dr) { hd = dr.d; hit = null; r.hit = 'metal'; dr.o.hurt(W.dmg, sh); w.ev.push({ t: 'struck', w: W.id, id: b.id, who: dr.o.id, part: 'armour', out: 'hurt', x: x + dx * hd, y: y + dy * hd, z: z + dz * hd, d: b.d + hd }); }
    b.d += hd; if (!hit && !dr && r.hit === 'none') { b.x = x + dx * L; b.y = y + dy * L; b.z = z + dz * L; run1(b); return b.d < FAR && b.x > 0 && b.y > 0 && b.x < w.map.size && b.y < w.map.size; }
    const ex = x + dx * hd, ey = y + dy * hd, ez = z + dz * hd; let kind = dr ? 'metal' : hit ? hit.isVeh ? 'metal' : 'flesh' : this.surface(r, W, sh, ex, ey, ez, dx, dy); if (hit?.isVeh) { const hp = hit.hp; w.vehicles.hitGun(hit, W, ex, ey, ez, sh); w.ev.push({ t: 'struck', w: W.id, id: b.id, who: hit.id, part, out: hit.dead ? 'dead' : hit.hp < hp ? 'hurt' : 'none', x: ex, y: ey, z: ez, d: b.d }); } else if (hit) this.wound(hit, W, part, sh, b, ex, ey, ez, dx, dy, b.d);
    w.ev.push({ t: 'hit', w: W.id, id: b.id, team: sh.team, ex, ey, ez, k: kind, dx, dy, dz }); return false;
  }
  // What the bullet struck when it was neither a man nor a vehicle, and what that does to it (as in combat.js shot())
  surface(r, W, sh, x, y, z, dx, dy) {
    const w = this.w; let k = r.hit; if (k === 'object' && r.obj >= 0) { w.combat.hurtStatic(r.obj, W.dmg * .12 + W.pen * 2, 'blast', dx, dy); const K = STATICS[w.map.statics.k[r.obj]]; return K.soft ? 'ground' : { tree: 'wood', bush: 'leaf', line: 'stone', rock: 'stone', prop: 'metal' }[K.cls]; } const st = k === 'object' && w.build.at ? w.build.at(x + dx * .3, y + dy * .3) : null; if (st) { if (W.pen > 1) w.build.damage(st, W.pen * .5, sh, x, y); return st.mat; } if (k === 'object') return w.grid.t[w.grid.idx(x, y)] & F_VEH ? 'metal' : 'stone';
    if (k === 'ground') for (const t of w.str) if (!t.gone && t.solidAt && t.solidAt(x, y, z)) { if (W.pen > 1) w.build.damage(t, W.pen * .5, sh); return 'stone'; } return k;
  }
  // One of our bullets has found somebody: what it does depends on where it struck
  wound(s, W, part, sh, b, x, y, z, dx, dy, d) {
    const w = this.w, C = w.combat, R = w.rng; let k = W.dmg * (part === 'head' ? 2.7 : part === 'limb' ? .6 : 1) * (.9 + R.f() * .25); if (part === 'head' && !s.bare && R.f() < .6) { C.unhat(s, z, dx, dy); if (W.dmg < 100 && s.side !== 'rebel' && R.f() < .2) k *= .3; } const was = s.state; C.hurt(s, k, sh, W.id, dx, dy); w.ev.push({ t: 'blood', x, y, z, dx, dy, id: s.id }, { t: 'struck', w: W.id, id: b.id, who: s.id, part, out: s.state > 1 ? 'dead' : s.state > was ? 'down' : 'hurt', x, y, z, d });
  }
  hash(h) { for (const id of this.men) { const H = this.w.byId.get(id)?.hand; if (H) h.i(id).n(H.yaw).n(H.pitch).n(H.cd).i(H.b).n(H.x).n(H.y); } for (const b of this.b) h.n(b.x).n(b.y).n(b.z).n(b.vx); }
  check(bad) { for (const id of this.men) { const s = this.w.byId.get(id); if (!s) bad.push(`nobody #${id} is led`); else if (s.hand && ![s.hand.yaw, s.hand.pitch, s.hand.cd, s.hand.x, s.hand.y].every(Number.isFinite)) bad.push(`led man #${id} not finite`); } for (const s of this.w.sol) if (s.hand && !this.men.includes(s.id)) bad.push(`man #${s.id} is led by nobody`); }
}
Object.assign(Hand.prototype, WALK);
