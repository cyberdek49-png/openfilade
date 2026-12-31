// Men who fall by physics: what they meet, how hard they are struck, how they lie, and how they come from there back into the clips.
//   Around: heights and walls near a place: ground, trenches with their step, shell holes, decks, floors and stairs of houses, walls with their windows, parapets, vehicles, sandbags, towers, trees, other bodies
//   Falls: belongs to the PeopleLayer. hear(events, w) once per tick, begin(w, dt, px) before the men of a picture, strike, lies, ease for each of them, end() after them. Fields it keeps in the record of a man:
//     fall = he is falling or lies as he fell (art/soldiers/tumble.js), lie = way from the place where the simulation has him to the place where he lies, ease = on the way from one pose to another, laid = his weapon on the ground, near = way to the wounded man he looks after
import { STATICS } from '../sim/statics.js';
import { LAYOUT } from '../sim/structure.js';
import { WEAPONS } from '../sim/data/weapons.js';
import { TILE } from '../sim/mapgen_kit.js';
import { F_DECK, F_WATER } from '../sim/grid.js';
import { CELL, WALL_T, PART_T, STOREY, OPEN, P_NONE, P_PART, P_PDOOR, P_RAIL, D_BREACH, D_GONE } from '../sim/bconst.js';
import { forget, bends } from '../art/soldiers/tumble.js';
import { B as BONE } from '../art/soldiers/rig.js';
const { floor, min, max, hypot, abs, cos, sin, sqrt, atan2, exp, random, PI } = Math, TAU = PI * 2, mix = (a, b, k) => a + (b - a) * k;

const DU = [1, 0, -1, 0], DV = [0, 1, 0, -1], STEP = [0, .42, 0, 0, .42, 0, 0]; // sides of a cell; height of the step to shoot from by type of the trench
const BOWL = [[0, -.33], [.2, -.32], [.42, -.26], [.60, -.15], [.75, -.03], [.86, .055], [.97, .085], [1.10, .072], [1.24, .044], [1.38, .014], [1.5, 0]]; // section of a shell hole as trenchmesh.js draws it: distance and height in radii
const HOLES = 8; // metres of a square in the list of shell holes

export class Around {
  constructor(map) { this.map = map; this.w = null; this.holes = null; this.n = -1; this.seen = new Set(); }
  use(w) { this.w = w; this.G = w.grid; this.E = w.earth; const C = w.earth.craters || []; let n = C.length; if (n) n += C[n - 1][0] * 64 + C[n - 1][3]; if (n !== this.n) { this.n = n; this.sort(C); } }
  sort(C) { const H = this.holes = new Map(); for (const c of C) { const r = c[2] * 1.5; for (let j = floor((c[1] - r) / HOLES); j <= floor((c[1] + r) / HOLES); j++) for (let i = floor((c[0] - r) / HOLES); i <= floor((c[0] + r) / HOLES); i++) { const k = i * 4096 + j; if (H.has(k)) H.get(k).push(c); else H.set(k, [c]); } } }
  // Height of a shell hole against the ground around it: a bowl with a low rim
  bowl(x, z) {
    const L = this.holes?.get(floor(x / HOLES) * 4096 + floor(z / HOLES)); if (!L) return 0; let y = 0; for (const [cx, cz, r, hits] of L) { const d = hypot(x - cx, z - cz) / r; if (d >= 1.5) continue; let k = 1; while (BOWL[k][0] < d) k++; const a = BOWL[k - 1], b = BOWL[k], h = mix(a[1], b[1], (d - a[0]) / (b[0] - a[0])) * r * min(1.3, .8 + .06 * hits) / max(1, sqrt(r / 2.2)); if (h < 0 ? h < y : y >= 0 && h > y) y = h; } return y;
  }
  // Depth of the trench: its wall goes down within a hand's breadth, along it runs the step
  dig(x, z) {
    const E = this.E, N = E.N, D = E.sdf, u = x / TILE - .5, v = z / TILE - .5, i = floor(u), j = floor(v); if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return 0; const q = j * N + i, A = D[q], B = D[q + 1], C = D[q + N], F = D[q + N + 1]; if (A > 127 && B > 127 && C > 127 && F > 127) return 0;
    const e = (128 - mix(mix(A, B, u - i), mix(C, F, u - i), v - j)) / 50; if (e <= 0) return 0; const P = E.dep, d = max(P[q], P[q + 1], P[q + N], P[q + N + 1]) * .02; return (d > .95 && e < .56 ? d - (STEP[E.typ[floor(z / TILE) * N + floor(x / TILE)]] || 0) * min(1, (.56 - e) / .12) : d) * min(1, e / .08);
  }
  ground = (x, z) => { const { map, G } = this, q = G.idx(x, z), h = map.hAt(x, z); if (q < 0) return h; if (G.t[q] & F_DECK) return max(h, this.w.vehicles.deckAt(x, z)); const d = this.dig(x, z); return d > 0 ? h - d : h + this.bowl(x, z); };
  deck(x, z) { for (const s of this.w.str) if (s.kind === 'tower' && !s.gone && s.up > .95 && hypot(s.x - x, s.y - z) < 3.2) return s; return null; }
  // What bears a man who falls in storey s of a house at this place: the floor, a flight of stairs, a lower floor where this one has gone, the street
  floor(b, s, x, z) {
    const X = x - b.x, Z = z - b.y, u = X * b.c + Z * b.s + b.hx, v = Z * b.c - X * b.s + b.hy, i = floor(u / CELL), j = floor(v / CELL); if (i < 0 || j < 0 || i >= b.cw || j >= b.cd) return this.ground(x, z);
    const c = i + b.cw * j, n = b.cw * b.cd, up = k => { const f = b.stairAt.get(c + n * k); return f && f.side === undefined ? b.floorZ(k) + STOREY * min(1, max(0, ((u - (i + .5) * CELL) * DU[f.dir] + (v - (j + .5) * CELL) * DV[f.dir]) / CELL + .5)) : undefined; };
    for (let k = min(s, b.ns); k >= 0; k--) { if (!b.has(i, j, k)) continue; const h = k < b.ns ? up(k) : undefined; if (h !== undefined) return h; const l = k > 0 ? up(k - 1) : undefined; return l !== undefined ? l : b.floorZ(k); } return this.ground(x, z);
  }
  // x, z: where; b, fl: house and storey he is in (b < 0: in the open); reach: how far he may get; deck: height of the vehicle on which he sat. Heights and lengths in metres
  at(x, z, { b = -1, fl = 0, reach = 2.6, balls = null, y = 0, deck = 0 } = {}) {
    const { w, G } = this, L = [], H = b >= 0 && G.buildings[b] && !G.buildings[b].dead ? G.buildings[b] : null, q = G.idx(x, z), up = H || y - this.map.hAt(x, z) < 4 ? null : this.deck(x, z), env = { boxes: L, balls: balls || [], level: H ? 1 + (b * 12 + fl) % 24000 : up ? 24001 + up.id % 8000 : 0, tower: up, ground: H ? (X, Z) => this.floor(H, fl, X, Z) : up ? (X, Z) => { const [u, v] = up.local(X, Z); return abs(u) < 2.1 && abs(v) < 2.1 ? up.z + 5.6 : this.ground(X, Z); } : this.ground, water: q >= 0 && G.t[q] & F_WATER ? this.map.waterLevel : undefined };
    if (H) this.walls(H, fl, x, z, reach, L); else { for (const B of G.buildings) if (!B.dead && hypot(B.x - x, B.y - z) < reach + hypot(B.hx, B.hy)) for (let k = 0; k < B.ns && k < 3; k++) this.walls(B, k, x, z, reach, L); this.things(x, z, reach, L); this.works(x, z, reach, L); }
    for (const v of w.veh) { if (v.gone || !v.box || abs(v.spd || 0) > 1.5 || hypot(v.x - x, v.y - z) > reach + hypot(v.box[0], v.box[1]) || v.cls === 'heli' && v.h > y + 3) continue; L.push([v.x, v.y, cos(v.dir), sin(v.dir), v.box[0] * .95, v.box[1] * .93, v.h - .3, deck && abs(deck - v.h - v.box[2] * .6) < 1.6 ? deck : v.h + v.box[2] * .7]); } return env;
  }
  // Walls of one storey near a place, open where windows and doors are
  walls(b, s, x, z, r, L) {
    const X = x - b.x, Z = z - b.y, U = X * b.c + Z * b.s + b.hx, V = Z * b.c - X * b.s + b.hy, y = b.floorZ(s) - .12, i0 = max(0, floor((U - r) / CELL)), i1 = min(b.cw - 1, floor((U + r) / CELL)), j0 = max(0, floor((V - r) / CELL)), j1 = min(b.cd - 1, floor((V + r) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let d = 0; d < 4; d++) {
      const put = (a0, a1, h0, h1, t) => { const e = d & 1 ? [(i + .5) * CELL + (a0 + a1) / 2, (j + .5 + DV[d] / 2) * CELL] : [(i + .5 + DU[d] / 2) * CELL, (j + .5) * CELL + (a0 + a1) / 2], p = e[0] - b.hx, q = e[1] - b.hy, h = (a1 - a0) / 2; L.push([b.x + p * b.c - q * b.s, b.y + p * b.s + q * b.c, b.c, b.s, d & 1 ? h : t / 2, d & 1 ? t / 2 : h, y + h0, y + h1]); }, h = CELL / 2;
      if (s >= b.ns) { if (b.has(i, j, s) && !b.has(i + DU[d], j + DV[d], s)) put(-h, h, 0, .95, .22); continue; } // edge of a flat roof
      if (d > 1 && (d === 2 ? i > i0 : j > j0)) continue; const [t, dm] = b.panel(i, j, s, d); if (t === P_NONE || dm === D_GONE) continue; const T = t === P_PART || t === P_PDOOR ? PART_T : WALL_T; if (t === P_RAIL) { put(-h, h, 0, .95, .08); continue; }
      const o = OPEN[t], g = dm >= D_BREACH ? [1.7, 0, 2] : o; if (!g) { put(-h, h, 0, STOREY, T); continue; } put(-h, -g[0] / 2, 0, STOREY, T); put(g[0] / 2, h, 0, STOREY, T); if (g[1] > .05) put(-g[0] / 2, g[0] / 2, 0, g[1], T);
    }
  }
  // Trees, fences, walls, cars and whatever else stands about
  things(x, z, r, L) {
    const { G, seen } = this, S = this.map.statics, N = G.N, i0 = max(0, floor((x - r) / TILE)), i1 = min(N - 1, floor((x + r) / TILE)), j0 = max(0, floor((z - r) / TILE)), j1 = min(N - 1, floor((z + r) / TILE)); seen.clear();
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const n = G.obj[j * N + i]; if (n < 0 || seen.has(n) || !G.alive[n]) continue; seen.add(n); const k = STATICS[S.k[n]]; if (!k?.foot || L.length > 40) continue; const tree = k.cls === 'tree', f = tree ? S.s[n] : 1, a = S.a[n], y = this.map.hAt(S.x[n], S.y[n]), hx = k.line ? k.line / 2 : k.box ? k.box[0] / 2 : k.r * f * (tree ? .7 : .78), hz = k.line ? k.den > .9 ? .15 : .05 : k.box ? k.box[1] / 2 : hx; L.push([S.x[n], S.y[n], cos(a), sin(a), hx, hz, y - .4, y + k.h * f * (k.cls === 'rock' ? .85 : 1)]); }
  }
  // Sandbags, wire baskets, towers and tents
  works(x, z, r, L) {
    for (const s of this.w.str) { if (s.gone || !s.began || hypot(s.x - x, s.y - z) > r + hypot(s.hx, s.hy)) continue; for (const q of LAYOUT[s.kind]?.box || []) { if (q[6] < .25) continue; const [X, Z] = s.world(q[0], q[1]); if (hypot(X - x, Z - z) > r + hypot(q[2], q[3])) continue; L.push([X, Z, s.c, s.s, q[2], q[3], s.z - .4, s.z + q[4] * (s.up ?? 1)]); }
      if (s.kind === 'tower' && s.up > .95) for (let d = 0; d < 4; d++) { const [X, Z] = s.world(DU[d] * 2, DV[d] * 2); L.push([X, Z, s.c, s.s, d & 1 ? 2.05 : .07, d & 1 ? .07 : 2.05, s.z + 5.4, s.z + 6.55]); } } /* parapet of the platform */
  }
}

// How hard something strikes a man. Bullets: speed in m/s of the part that is hit, share of the rest of the body. Explosions: speed at the distance d from the middle
const LARGE = /^(m2|dshk|yakb|sniper)$/;
export const bursts = why => { const W = WEAPONS[why]; return W ? !!W.blast : /cook|blast/.test(why || ''); };
export const knock = (why, r) => { return LARGE.test(why || '') ? 2 + r * 1.6 : WEAPONS[why]?.dmg > 45 ? 1.2 + r * .8 : .6 + r * .9; };
export const thrust = (why, d) => { const W = WEAPONS[why], [dm, r1] = W?.blast || [240, 2.4], v = min(16, 1 + dm / 38); return v * min(1.15, 1.35 / (1 + (d / max(r1, 1)) ** 1.5)); };

const MOST = 60, NEAR = 8; // so many men fall at once; from so many pixels per metre on
const WAS = ['aim_stand', 'run', 'crouch_run', 'aim_crouch', 'walk', 'idle_stand', 'run', 'idle_crouch']; // what those did who fell while nobody looked
const FLAT = { back: ['death_back', 'death_back_b', 'death_back_c', 'death_back_d'], front: ['death_front', 'death_front_b', 'death_front_c', 'death_front_d'], side: ['death_side', 'death_side_b', 'death_back_b', 'death_front_c'] };
const HELD = /^(dragged|carried|on_str|towed|lifted)/, BORNE = /^(carried|on_str|lifted)/, SPOT = [[1, 0], [0, .02], [2, .03], [3, .16], [5, .16], [7, .05], [10, .05], [8, .08], [11, .08]]; // limbs that a bullet can meet, and by how many metres each is less likely
const clipOf = o => o.blend > .5 && o.clipB ? o.clipB : o.clipA || '', unit = (x, y) => { const l = hypot(x, y) || 1; return [x / l, y / l]; };

export class Falls {
  constructor(layer) { this.L = layer; this.R = layer.R; this.map = layer.map; this.A = new Around(layer.map); this.booms = []; this.later = []; this.goals = {}; this.busy = 0; this.stale = false; this.R.spill = () => this.spill(); forget(); }
  get full() { return this.busy >= MOST || this.px < NEAR; }
  // What the simulation reports in one tick: who is struck, by what and how high, and where something goes off
  hear(ev, w) {
    const men = this.L.main; for (const e of ev) switch (e.t) {
      case 'boom': if (e.r > 2) this.booms.push(e); if (e.c > 0) this.stale = true; break;
      case 'down': case 'die': { const m = men.get(e.id); if (m) m.hit = { t: w.tick, why: e.why || '', by: e.by, dx: e.dx || 0, dy: e.dy || 0, z: NaN }; break; }
      case 'thrown': { const m = men.get(e.id); if (m && !m.hit) m.hit = { t: w.tick, why: e.w || '', by: 0, dx: 0, dy: 0, z: NaN }; break; }
      case 'blood': { const H = men.get(e.id)?.hit; if (H && H.t === w.tick && H.z !== H.z) { H.z = e.z; H.dx = e.dx; H.dy = e.dy; } break; }
      case 'dig': case 'bld': case 'cavein': case 'bridge': this.stale = true; } if (this.booms.length > 48) this.booms.splice(0, this.booms.length - 48);
  }
  // At the start of a picture: everybody who falls moves on
  begin(w, dt, px) { this.w = w; this.px = px; this.A.use(w); this.later.length = 0; if (this.stale) { forget(); this.stale = false; } this.R.tick(dt); this.busy = 0; for (const f of this.R.falls) if (!f.T.still) { this.busy++; if (!f.live) this.limp(f); } }
  // A dead man does not stay on his knees or curled up: once he has met the ground his limbs come to lie as they do in one of the ready poses, each time in another one
  limp(f) { const T = f.T; if (f.flat) { if (T.goal && T.t > f.flat + 1.5) T.pull(null, 0); return; } if (!T.hits || T.t < T.hits + .22 || T.wet || T.hung) return; f.flat = T.t; const n = this.sky(T), L = n > .3 ? FLAT.back : n < -.3 ? FLAT.front : FLAT.side; T.pull(this.goal(L[floor(random() * L.length)], 1e4), 3.2 + random() * 2.2); }
  // The other bodies that lie here
  heap(x, z, f0) { const L = []; for (const f of this.R.falls) if (f !== f0 && f.T.still && L.length < 12) { const P = f.T.P, k = f.k; if (abs(P[0] * k - x) < 2.4 && abs(P[2] * k - z) < 2.4) for (const [i, r] of [[0, .15], [1, .18], [2, .1]]) L.push([P[i * 3] * k, P[i * 3 + 1] * k, P[i * 3 + 2] * k, r * k]); } return L; }
  // Slope of the ground along a man who lies there
  tilt(g, x, z, yaw) { const c = cos(yaw) * .8, n = sin(yaw) * .8, d = g(x + c, z + n) - g(x - c, z - n); return abs(d) > 1.1 ? 0 : atan2(d, 1.6); }
  sky(T) { const Q = T.Q, x = Q[4], y = Q[5], z = Q[6], w = Q[7]; return 2 * (x * y + w * z); } // how far his chest is turned to the sky: 1 on his back, -1 on his face
  up(T) { return this.sky(T) > 0; }
  body(f, s, env, b) { f.env = env; f.b = b; f.fl = s.fl || 0; f.ver = b >= 0 ? this.w.grid.buildings[b]?.ver : 0; f.sx = s.x; f.sy = s.y; f.live = s.state !== 2; return f; }

  // He is struck: from now on he falls by physics, or what makes him fall already gets one more push
  strike(s, m) {
    const H = m.hit, { w, R } = this, o = m.o, r = random, th = s.thrown && s.thrown.t0 >= H.t - 2 ? s.thrown : null; m.hit = null; if (s.state && s.mode < 3 && /^sit_(ride|seat|aim|fire|rpg)/.test(clipOf(o)) && !m.fall) m.rode = o.y + (this.L.sit.sit_ride || .3); if (s.state && s.mode === 2 && s.open && w.tick - H.t < 4) { m.hit = H; return; } /* the simulation takes him off the deck in the next tick */ if (!s.state && !th || w.tick - H.t > 8 || this.full && !m.fall || !o.clipA || this.L.frame - m.f > 3 || s.mode === 2 && !s.open || s.mode > 3) return;
    const live = s.state !== 2, burst = bursts(H.why); let f = m.fall, E = null, d = 1e9; if (burst) for (const e of this.booms) { const q = hypot(e.x - o.x, e.y - o.z) + abs(e.z - o.y) * .5 + (e.w === H.why ? 0 : 3); if (q < d && q < e.r * 1.4 + 3) { d = q; E = e; } }
    if (!E && /^(cook|burn|bomb|crash)$/.test(H.why)) for (const v of w.veh) { const q = hypot(v.x - o.x, v.y - o.z); if (v.dead && q < d && q < 7) { d = q; E = { x: v.x, y: v.y, z: v.h + .8, w: 'cook' }; } } // his vehicle has burst
    if (!f) { const b = s.mode === 1 ? s.b : -1, air = s.mode === 3 && s.jp?.k !== 'rope', rode = m.rode, env = this.A.at(o.x, o.z, { b, fl: s.fl, reach: E ? 7 : rode ? 6 : 3, y: rode ? rode - .5 : o.y, balls: this.heap(o.x, o.z), deck: rode || 0 }), run = hypot(m.ux, m.uz), slow = run > 5.5 ? 5.5 / run : 1, tool = R.toolOf(o);
      f = R.fall(o, { v: [m.ux * slow, 0, m.uz * slow], env, tone: H.why === 'bled' ? .5 : live ? .45 + r() * .3 : .1 + r() * .22, hold: live ? .5 + r() * .5 : .1 + r() * .5, sling: live || r() < .5 ? .62 : 0, seed: s.id * 31 + w.tick, gun: !m.laid, pack: o.pack !== false }); if (!f) return; m.fall = this.body(f, s, env, b); this.busy++; if (m.ease) this.eased(m); m.lie = null;
      if (tool && !/stretcher|crate|rope|shell|rocket|grenade|smoke/.test(tool)) { const p = R.point({}, o, BONE.prop, [0, 0, 0]); R.toss({ item: tool, x: p.x, y: p.y, z: p.z, yaw: o.yaw, side: o.side }, { vx: m.ux * .5 + r() - .5, vy: .6, vz: m.uz * .5 + r() - .5, spin: 4, ground: env.ground }); } // what he had in his hands
      if (air) f.T.hang(o.x, o.y, o.z); else if (rode && !E) { const [x, z] = unit(s.x - o.x, s.y - o.z), v = max(1.8, min(3.6, (hypot(s.x - o.x, s.y - o.z) - .3) / .5)) * (.9 + r() * .2); f.T.shift(x * v, 1.3, z * v); f.T.slip = .12; } /* down from the vehicle */ m.rode = 0;
      if (!E && !air) f.T.aim = rode ? { x: s.x, z: s.y, f: 5, d: 2.4, max: 9 } : { x: s.x, z: s.y, f: 2, d: 1.1, max: 3.4 }; }
    const T = f.T; if (!live) { T.pull(null, 0); if (f.live) T.tone0 = .06; } f.live = live; if (/^(bled|collapse|drown|)$/.test(H.why)) return;
    if (E || th) { if (E) T.blast(E.x, min(E.z, o.y + .5) - .1, E.y, thrust(H.why, hypot(E.x - o.x, E.y - o.z)) * (live ? .6 : 1) * (.85 + r() * .3), .52 + r() * .2); if (th) { const t = max(.25, th.T * .05); T.launch((th.x - o.x) / t, min(4.4, 4.9 * t), (th.y - o.z) / t, E ? .55 : .9); T.aim = { x: th.x, z: th.y, f: 5, d: 3, max: 7 }; } return; }
    let dx = H.dx, dy = H.dy; if (!dx && !dy) { const q = w.byId.get(H.by); if (s.hitT >= H.t - 1 && (s.hdx || s.hdy)) { dx = s.hdx; dy = s.hdy; } else if (q) { dx = s.x - q.x; dy = s.y - q.y; } else { const a = r() * TAU; dx = cos(a); dy = sin(a); } } [dx, dy] = unit(dx, dy);
    if (H.why === 'crush') { T.hit(0, dx, .1, dy, 3, .8); return; } const z = H.z === H.z ? H.z : o.y + (o.live ? .3 : [.95, 1.25, 1.1, 1.3][floor(r() * 4)]); let n = 1, best = 1e9; for (const [i, q] of SPOT) { const e = abs(T.P[i * 3 + 1] * f.k - z) + (live && i === 2 ? 9 : q) + r() * .05; if (e < best) { best = e; n = i; } } // which part of him the bullet meets
    if (n === 2) { T.tone0 = .02; T.hit(2, dx, .05, dy, 1.9 + r() * .8, .1); } else T.hit(n, dx, .08, dy, knock(H.why, r()) * (n > 6 ? 1.25 : 1), n > 6 ? .12 : .3);
  }
  // Was he carried in the last picture, and has the man who carried him fallen?
  falling(s, m) { if (s.mode === 5 && (s.by || s.lit)) { const L = s.lit ? this.w.medical.lits?.find(L => L.id === s.lit) : null; m.by = s.by || L?.a || 0; m.by2 = L?.b || 0; return false; } if (!m.by) return false; const a = this.w.byId.get(m.by), b = m.by2 ? this.w.byId.get(m.by2) : null; m.by = 0; return (!a || a.state > 0 || !!b && b.state > 0) && BORNE.test(clipOf(m.o)) && !m.o.live; }
  // A man who was carried when his carrier fell: he drops
  dropped(s, m) { m.hit = { t: this.w.tick, why: '', by: 0, dx: 0, dy: 0, z: NaN }; this.strike(s, m); }
  // How the body of a wounded man wants to lie: pose of the clip in which he goes on
  goal(clip, frame) { return this.goals[clip + frame] ||= bends(this.R.pose({ clipA: clip, frameA: frame })); }

  // A man who falls, lies wounded where he fell, or kneels beside such a man. o = what the clips show; changed here
  lies(s, m, dt, o) {
    const { w, R, L } = this, f = m.fall; if (f) {
      const T = f.T, B = w.grid.buildings; if (f.b >= 0 && (s.mode !== 1 || B[f.b].dead || B[f.b].ver !== f.ver)) this.loosen(f, s.mode === 1 && !B[f.b].dead ? f.b : -1, f.fl); else if (f.b >= 0 && f.fl > 0 && !T.still && T.P[1] * f.k < B[f.b].floorZ(f.fl) - 1) this.loosen(f, f.b, f.fl - 1); else if (f.env.tower?.gone) this.loosen(f, -1, 0); // he has fallen through a hole or down the stairs, or the tower gives way under him
      if (T.hung) { if (s.mode === 3) T.hang(mix(s.px, s.x, L.alpha), mix(s.ph, s.h, L.alpha), mix(s.py, s.y, L.alpha)); else { T.hang(null); this.loosen(f, -1, 0); } }
      if (s.state === 2) { o.live = f; o.x = T.P[0] * f.k; o.z = T.P[2] * f.k; return; } const th = s.thrown, held = s.drag || s.mode === 5 || s.act?.k === 'towed' || !s.state && (th ? w.tick >= th.up || s.act?.k === 'pulledup' : T.still || T.t > 2.5) || !th && hypot(s.x - f.sx, s.y - f.sy) > .6, face = this.up(T) ? 'back' : 'front';
      if (!T.calm && !held || !s.state && th && !held) { // the living hold out their arms, and once they have hit the ground they draw themselves together
        if (!T.hits) { if (T.t > .1 && !f.arms) { f.arms = 1; T.pull(this.goal('dive_prone', 15), 20, true); } } else if (T.t > T.hits + .35 && f.goal !== face) { f.goal = face; f.fr = s.state ? floor(random() * 100) : 0; T.pull(s.state ? this.goal(face === 'back' ? 'downed_lie' : 'downed_front', f.fr) : this.goal(face === 'back' ? 'get_up' : 'idle_prone', 0), 9); } o.live = f; o.x = T.P[0] * f.k; o.z = T.P[2] * f.k; return; }
      const clip = face === 'back' ? 'downed_lie' : 'downed_front', p = R.lieAt(f, clip, f.fr || 0), g = f.env.ground, y = g(p.hx, p.hz), pitch = this.tilt(g, p.hx, p.hz, p.yaw); p.y = y; p.pitch = pitch; m.lie = { x: p.x - s.x, z: p.z - s.y, y: y - s.h, sx: s.x, sy: s.y, g };
      m.yaw = p.yaw; m.pitch = pitch; m.ease = { row: -1, P: R.from({ clipA: clip, frameA: 0, live: f, scale: f.k }, p), u: 0, d: held ? .4 : .9, t: 0, gun: null }; m.laid = R.laid(f) || m.laid; R.let_(f); m.fall = null; m.a.lay(face, clip, f.fr || 0); Object.assign(o, m.a.update(0, L.st)); o.yaw = m.yaw;
    }
    const Q = m.lie; if (Q) { if (hypot(s.x - Q.sx, s.y - Q.sy) > .12 || s.mode === 5 || !s.state && m.v > .25) { const l = hypot(Q.x, Q.z), k = l < .02 ? 0 : 1 - min(1, dt * max(s.drag || s.mode === 5 ? 1.4 : .3, m.v * .4, l * (s.drag || s.mode === 5 ? 3 : .5)) / l); Q.x *= k; Q.z *= k; const y = abs(Q.y); Q.y *= y > .01 ? max(exp(-dt * 4), 1 - dt * 3 / y) : 0; if (!k && !Q.y) m.lie = null; } o.x += Q.x; o.z += Q.z; o.y += Q.y; }
    // whoever looks after such a man kneels beside the place where he really lies
    const A = s.act, T = s.task, id = A && /^(revive|treat|medic|loot)$/.test(A.k) ? A.id : T && /^(revive|amb|bear)$/.test(T.k) ? T.id : 0, q = id ? L.main.get(id) : null, t = q && this.away(q); if (t || m.near) { const W = m.near ||= { x: 0, z: 0 }, u = t ? min(1, max(0, 1.2 - hypot(q.s.x - s.x, q.s.y - s.y) / 7)) : 0, dx = (t ? t.x * u : 0) - W.x, dz = (t ? t.z * u : 0) - W.z, l = hypot(dx, dz), k = l < 1e-4 ? 1 : min(1, dt * max(t ? .5 : .06, m.v * .3) / l); W.x += dx * k; W.z += dz * k; o.x += W.x; o.z += W.z; if (!t && hypot(W.x, W.z) < .02) m.near = null; }
  }
  // Way from the place of the simulation to the place where he lies in the picture
  away(m) { if (m.lie) return m.lie; const f = m.fall; if (!f) return null; const x = f.T.P[0] * f.k - m.s.x, z = f.T.P[2] * f.k - m.s.y, l = hypot(x, z), c = l > 1.6 ? 1.6 / l : 1; return { x: x * c, z: z * c }; }
  // From the pose in which he came to rest into the clips, and the rifle from the ground back into his hands
  ease(s, m, dt, o) {
    if (!m.ease && s.state === 1 && m.a.old && !o.live && this.px > 24) m.ease = { row: -1, P: null, u: 1, d: 1, t: 0, gun: null }; const E = m.ease; if (!E || o.live) { if (m.laid && !(E && E.gun)) o.laid = m.laid; return; } E.u = min(1, E.u + dt / E.d); if (m.laid) { if (s.state && s.mode !== 5 && !HELD.test(o.clipA)) o.laid = m.laid; else if (o.weapon) { if (!/^downed/.test(clipOf(o))) { E.gun = m.laid; E.t += dt; } else o.laid = m.laid; } else this.leave(m, o); }
    const laid = o.laid, taken = !E.gun || E.t > .95; if (E.gun && taken) m.laid = E.gun = null; if (E.u >= 1 && !m.a.old) E.over = (E.over || 0) + dt; if (E.u >= 1 && taken && !m.a.old && !E.late || !this.R.blend(o, E, dt)) this.eased(m); if (laid) o.laid = laid;
  }
  // He rolls from his back to his belly or the other way round; the clip he goes to begins where he lies. o = what the last picture showed
  roll(s, m, o) {
    const { R } = this, a = m.a, k = a.cur; a.over = 0; if (m.fall || this.px < NEAR || !o?.clipA || this.L.frame - m.f > 1) return; const p = R.lieAt(o, k.clip, k.f), g = m.lie?.g || this.A.ground, E = m.ease, w = o.live && o.mix === undefined ? o.live.at : o; p.y = w.y || 0; p.pitch = this.tilt(g, p.hx, p.hz, p.yaw); const P = R.from(o, p);
    m.ease = { row: E ? E.row : -1, P, mid: R.side(P, R.pose({ clipA: k.clip, frameA: k.f })), u: 0, d: .8, t: E?.t || 0, gun: E?.gun || null, arm: E?.arm }; m.lie = { x: p.x - s.x, z: p.z - s.y, y: m.lie?.y || 0, sx: s.x, sy: s.y, g }; m.yaw = p.yaw; m.pitch = p.pitch; a.old = null; a.t = 1; const q = a.out; q.clipA = k.clip; q.frameA = k.f; q.clipB = q.still = null; q.blend = 0;
  }
  eased(m) { const E = m.ease; if (E.row >= 0) this.R.free.push(E.row); m.ease = null; if (m.o.live === E) m.o.live = null; }
  // The same man in a second picture of the same moment (livecam.js): as the large one has him
  again(s, th, T, team) { const m = this.L.main.get(s.id), o = m?.o; if (!o?.body || !(m.fall || m.lie || m.ease)) return false; if (m.fall) o.live = m.fall; o.heat = th ? th.man(s, T, team, m.heat ||= [0, 0, 0]) : null; this.L.shown++; this.R.push(o); return true; }
  // The body of a dead man is taken up (sim/medic/fallen.js): his weapon stays where it lies, and he is lifted out of the pose in which he lay
  part(d, o) { const f = d.fall, G = f ? this.R.laid(f) : o.laid; if (G) for (const item of [].concat(o.weapon)) if (item) this.R.loose.push({ item, x: G.x, y: G.y, z: G.z, q: G.q, side: o.side, still: true }); }
  lifted(c, o, dt) { const W = c.was; if (W) { c.was = null; c.ease = { row: -1, P: this.R.from(W.o, o), u: 0, d: .8, t: 0, gun: null }; this.free(W.d); } const E = c.ease; if (!E) return; E.u += dt / E.d; if (E.u >= 1) E.over = (E.over || 0) + dt; if (E.u >= 1 && !E.late || !this.R.blend(o, E, dt)) { if (E.row >= 0) this.R.free.push(E.row); c.ease = null; } }
  lost(c) { if (c?.was) this.free(c.was.d); if (c?.ease?.row >= 0) this.R.free.push(c.ease.row); if (c) c.was = c.ease = null; }
  // The rifle of a man who is carried off stays behind
  leave(m, o) { const G = m.laid; m.laid = null; if (m.arms) for (const item of [].concat(m.arms)) this.R.loose.push({ item, x: G.x, y: G.y, z: G.z, q: G.q, side: o.side, still: true }); }
  // The ground under a body has changed: it moves again
  loosen(f, b, fl) { const P = f.T.P, k = f.k, x = P[0] * k, z = P[2] * k; f.b = b; f.fl = fl; f.ver = b >= 0 ? this.w.grid.buildings[b].ver : 0; f.env = this.A.at(x, z, { b, fl, reach: 4, y: P[1] * k, balls: this.heap(x, z, f) }); f.T.world(f.env); f.T.wake(); f.T.pull(null, 0); }

  // After all men of a picture
  end() { if (this.px >= NEAR) { if (this.booms.length) this.shake(); this.settle(); } this.booms.length = 0; }
  // Bodies that lie near an explosion are thrown about
  shake() {
    const L = []; for (const d of this.L.dead) L.push(d); for (const m of this.L.main.values()) if (m.s.state === 2 && this.L.frame - m.f < 3 && !m.kept) L.push(m);
    for (const e of this.booms) for (const d of L) { const f = d.fall, o = d.o, P = f?.T.P, x = P ? P[0] * f.k : o.x, z = P ? P[2] * f.k : o.z, q = hypot(x - e.x, z - e.y); if (q > max(e.r, e.c * 2) || f && f.t < .3 || !o.clipA) continue; const v = thrust(e.w, q) * .62; if (v < .9 && !(e.c && q < e.c * 2)) continue; if (this.busy >= MOST) return; const F = f || this.slack(d); if (!F) return; if (f) this.loosen(f, f.b, f.fl); F.T.blast(e.x, e.z - .25, e.y, v, .7); this.busy++; }
  }
  // A body that lies in the pose of a clip becomes one that moves by physics
  slack(d) { const o = d.o, b = d.b ?? (d.s.mode === 1 ? d.s.b : -1), env = this.A.at(o.x, o.z, { b, fl: d.fl ?? d.s.fl, reach: 3, y: o.y, balls: this.heap(o.x, o.z) }), f = this.R.fall(o, { env, tone: .02, hold: .05, gun: !!o.weapon && !o.laid, seed: d.s.id * 31 + 5 }); if (!f) return null; this.body(f, d.s, env, b); f.fl = d.fl ?? d.s.fl ?? 0; d.fall = f; if (d.t !== undefined) o.live = f; return f; }
  // Whoever died where nobody looked, or while he was only a few points high, comes to lie as the ground is: one in each picture, in no time
  settle() {
    for (const d of this.later) { if (this.busy > 24 || this.R.free.length < 200) return; if (d.fall || d.kept || d.tried > 2 || (d.s.mode ?? 0) > 1) continue; d.tried = (d.tried || 0) + 1; const o = d.o, s = d.s, r = random, b = d.b ?? (s.mode === 1 ? s.b : -1), fl = d.fl ?? s.fl, up = b < 0 && s.lift > 1 ? this.A.deck(s.x, s.y) : null; let f, x = s.x, z = s.y;
      if (up) { [x, z] = up.local(x, z); [x, z] = up.world(max(-.9, min(.9, x)), max(-.9, min(.9, z))); if (o.clipA) { o.x = x; o.z = z; } } // on the platform of a tower he lies between the parapets, not through one
      if (o.clipA) f = this.slack(d); else { const c = WAS[up ? [0, 3, 5, 7][floor(r() * 4)] : floor(r() * WAS.length)], y = b >= 0 ? s.h : up ? up.z + 5.6 : this.A.ground(x, z), /* where he stood, there he lies */ env = this.A.at(x, z, { b, fl, reach: 3, y, balls: this.heap(x, z) }); this.L.dress(s, d); Object.assign(o, { x, y, z, dy: 0, yaw: r() * TAU, pitch: 0, clipA: c, frameA: r() * this.R.clips[c].count, clipB: null, frameB: 0, blend: 0 }); f = this.R.fall(o, { env, v: up ? [0, 0, 0] : [cos(s.dir) * r() * 2.5, 0, sin(s.dir) * r() * 2.5], tone: .1 + r() * .2, hold: r() * .5, sling: r() < .5 ? .62 : 0, seed: s.id * 31 + 7 }); if (f) { d.fall = this.body(f, s, env, b); f.fl = fl || 0; const a = r() * TAU; f.T.hit(1, cos(a), .1, sin(a), .8 + r() * 1.4); } }
      if (!f) return; f.T.soft = .4; for (let i = 0; i < 150 && !f.T.still; i++) { f.T.step(1 / 30); this.limp(f); } f.t = 1; this.R.write(f); return; }
  }
  // Rows are running short: the oldest body gives up its own pose for a ready one
  spill() { const d = this.L.dead.find(d => d.fall?.T.still); if (!d) return; const f = d.fall, c = this.up(f.T) ? 'death_back' : 'death_front', p = this.R.lieAt(f, c, 1e4); Object.assign(d.o, { live: null, laid: this.R.laid(f), x: p.x, z: p.z, y: f.env.ground(p.hx, p.hz), yaw: p.yaw, pitch: 0, clipA: c, frameA: 1e4, clipB: null, blend: 0, still: null, dy: 0 }); d.t = 9; d.tried = 9; this.free(d); }
  free(d) { if (d.fall) this.R.let_(d.fall); d.fall = null; if (d.o) d.o.live = null; }
}
