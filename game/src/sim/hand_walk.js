// One soldier led by hand: W A S D walks, the pointer aims, left fires, right aims carefully, E does what is in front of him. Part of the class Hand (hand.js, commands and fields are listed there).
// He answers in the tick in which the command arrives: full speed at once, still at once, and he faces the pointer within three ticks. No path finding: he goes where he is told, slides along walls, squeezes through gaps of .6 m, and walks through every door by walking against it.
import { SURF } from './surf.js';
import { ROLES, FACTIONS } from './data/units.js';
import { WEAPONS } from './data/weapons.js';
import { TILE } from './mapgen.js';
import { F_INF, F_WATER, F_DEEP, F_WIRE, F_BLD, F_DECK } from './grid.js';
import { CELL, OPEN, P_NONE, P_RAIL, P_WIN, P_BIGWIN, D_BREACH, D_GONE } from './bconst.js';
import { Combat } from './combat.js';
import { clamp, sin, cos, atan2, sqrt, len, wrap, turn } from './gmath.js';
const DT = .05, R = .27, WALL = .45, SWING = 24 * DT, SIDE = [[1, 0], [0, 1], [-1, 0], [0, -1]], { floor, abs, min, max } = Math; // radius of a man between things, his distance from the walls of a room, how far he turns in a tick
const V = { jog: 4.1, run: 5.9, aim: 1.9, kneel: 2.3, hurry: 3.3, kneelAim: 1.2, crawl: 1.05, crawlAim: .5, stairs: 1.25, wind: 9, rest: 7 }; // metres per second; seconds for a flight of stairs, until he is out of breath, until he has it back
const STOP = { revive: 1, bandage: 1, rearm: 1, loot: 1, crate: 1, putdown: 1, treat: 1 }; // work he leaves when the player walks on
const OVER = 13, FRAG = 27; // decimetres he gets over with one hand on the top; metres he throws

export const WALK = {
  // What the keys do, apart from walking and aiming
  handle(s, c) {
    const w = this.w, H = s.hand, t = w.tick, v = c.v | 0, G = s.w[s.wi], num = k => typeof c[k] === 'number' && c[k] === c[k]; H.t = t;
    if (c.k === 'stance') { H.st = clamp(v, 0, 2); return; } if (c.k === 'reload') { if (G && s.rl <= 0 && !s.act && G.mag < G.W.mag) { w.inf.reload(s, s.wi); s.up = true; } return; } if (c.k === 'lead') { H.lead = v ? 1 : 0; H.lx = undefined; return; } if (s.act || H.door || H.stair) return;
    if (c.k === 'frag' || c.k === 'smoke') { if (!num('x') || !num('y') || H.k !== 'man' || (c.k === 'frag' ? s.nades : s.smokes) <= 0) return; let dx = c.x - s.x, dy = c.y - s.y; const d = len(dx, dy) || 1, k = clamp(d, 3.5, FRAG) / d; dx *= k; dy *= k; if (w.inf.throw_(s, c.k, s.x + dx, s.y + dy)) { s.stance = min(s.stance, 1); const b = this.room(s, s.x + dx, s.y + dy, c); if (b !== null) s.act.z = b; } return; }
    if (c.k === 'gun') { if (s.w0 || H.k !== 'man') return; for (let i = 1; i < s.w.length; i++) { const n = (s.wi + i) % s.w.length, W = s.w[n].W; if (W.kind === 'lob' || s.w[n].ammo + s.w[n].mag <= 0) continue; s.wi = n; s.setup = 0; s.rl = 0; s.jamT = 0; H.cd = max(H.cd, .45); H.lock = 0; H.heat = 0; break; } return; }
    if (c.k === 'use' && H.k === 'man') this.use(s, H, v);
  },
  // Storey of a house the pointer lies on: grenades fly in at the window. null = open ground
  room(s, x, y, c) { const b = this.w.grid.buildings[c.v2 ?? -1]; void s; if (!b || b.dead || typeof c.h !== 'number') return null; const [u, v] = b.local(x, y); return u > -.5 && v > -.5 && u < b.hx * 2 + .5 && v < b.hy * 2 + .5 ? clamp(c.h, b.z0, b.z0 + b.ns * 3 + .5) : null; },

  // --- every tick ----------------------------------------------------------------------------------------------------
  walk(s, H) {
    const w = this.w, I = w.inf, t = w.tick, mute = t - H.t > 30; let mx = H.mx, my = H.my, m = len(mx, my); if (mute) { m = 0; H.b = 0; } if (w.nav.pending(s)) w.nav.cancel(s); s.legs.length = 0; s.goal = s.post ? s.goal : null; s.dash = 0; s.away = 0; s.keepGoal = null; s.hide = null; s.lent = null; s.back = null;
    if (s.mode === 1 && w.grid.buildings[s.b].dead) { w.grid.buildings[s.b].men--; s.mode = 0; s.b = -1; s.stairH = undefined; H.door = H.stair = null; } if (s.climb > 0) s.climb -= DT;
    if (s.act) { if (m > .2 && STOP[s.act.k]) this.quit(s); else { const k = s.act.k; I.doAct(s); if (s.act) { if (k !== 'vault') { s.spd = k === 'postin' || k === 'climbdown' ? s.spd : 0; } I.settle(s); return; } s.legs.length = 0; } }
    if (H.door) { this.through(s, H); this.face(s, H, 0); I.settle(s); return; } if (H.stair) { this.rise(s, H); I.settle(s); return; } if (m > 1) { mx /= m; my /= m; m = 1; }
    const fine = (H.b & 2) > 0, G = s.w[s.wi], gun = G?.W, shoots = (H.b & 4) > 0 || H.q >= t, go = m > .08, run = (H.b & 1) > 0 && go && !fine && !shoots && H.st < 2, ux = go ? mx / m : 0, uy = go ? my / m : 0; H.wind = clamp(H.wind + (run && H.st === 0 ? -DT / V.wind : DT / V.rest * (go ? .5 : 1)), 0, 1);
    // posture: as told, but whoever aims from behind something rises until he can see over it
    let st = H.st; if ((fine || shoots) && st && !go) { if (t % 3 === 0 || H.see === undefined) { H.see = st; for (let k = st; k >= 0; k--) if (w.grid.sight(s.x + s.lx, s.y + s.ly, s.h + (k === 2 ? .38 : k ? .98 : 1.58), H.x, H.y, H.h + .25) > .3) { H.see = k; break; } } st = min(st, H.see); H.upT = t; } else if (st && !go && t - (H.upT ?? -99) < 12 && H.see !== undefined) st = min(st, H.see); else H.see = undefined; s.stance = s.climb > 0 ? 1 : st;
    if (go && s.post) this.unpost(s); let v = 0; if (go) {
      v = st === 2 ? fine ? V.crawlAim : V.crawl : st ? fine ? V.kneelAim : run ? V.hurry : V.kneel : fine ? V.aim : run ? V.jog + (V.run - V.jog) * min(1, H.wind * 5) : V.jog; v *= m; if (s.rl > 0 || gun?.setup && s.wi === 0) v *= .86; if (s.hp < 40) v *= .74; else if (s.limp) v *= .88; if (s.climb > 0) v = min(v, 1.4);
      if (s.mode === 0) { const q = w.grid.idx(s.x, s.y); if (q >= 0) { const f = w.grid.t[q], N = w.map.N; if (!(f & F_DECK)) v *= SURF[w.map.surf[((q / N) >> 1) * w.map.N2 + ((q % N) >> 1)]].inf; if (f & F_WATER) v *= .5; if (f & F_WIRE) v *= .2; } } else v = min(v, 4.3);
    }
    const ox = s.x, oy = s.y; if (go) { if (s.mode === 1) this.indoors(s, H, ux, uy, v); else this.outdoors(s, H, ux, uy, v); } if (!H.door) { const d = len(s.x - ox, s.y - oy); s.spd = d / DT < .15 ? 0 : d / DT; if (run && !s.act && s.mode === 0 && s.spd < v * .35) { H.bump = (H.bump || 0) + 1; if (H.bump > 2) { H.bump = 0; this.hurdle(s, atan2(uy, ux), 1); } } else H.bump = 0; }
    if (go) s.dir = turn(s.dir, atan2(uy, ux), SWING); this.face(s, H, run ? atan2(uy, ux) : null); if (!go) s.dir = turn(s.dir, s.aim, 7 * DT); if (s.act) { I.settle(s); return; }
    // what covers him where he stands: the wall of a trench, a window, something solid on the side he looks to
    if (!go) this.lean(s, H, fine || shoots); else if (!s.post) { s.cover = s.inT ? .5 : 0; s.lx = s.ly = 0; } s.up = fine || shoots || t - s.lastShot < 30 || !(H.st && (s.cover || s.post)); if (gun?.setup) s.setup = go ? 0 : min(gun.setup, s.setup + DT); if (go) H.band = 0; else this.dress(s, H);
    if (G) this.fight(s, H, G, fine, shoots, run, go); if ((t + s.id) % 12 === 0) { I.scan(s); s.tgt = 0; } if (H.lead && t % 20 === 0) this.bring(s, H); I.settle(s);
  },
  // He looks where the pointer is. While he sprints he looks where he runs (a)
  face(s, H, a) { if (a !== null && a !== 0) { s.aim = turn(s.aim, a, SWING); return; } const dx = H.x - s.x - s.lx, dy = H.y - s.y - s.ly; if (dx * dx + dy * dy > .12) { let b = atan2(dy, dx); const p = s.w0 ? s.post?.ref : null; if (p) b = p.dir + clamp(wrap(b - p.dir), -1.2, 1.2); s.aim = turn(s.aim, b, SWING); H.yaw = s.aim; } },
  quit(s) { const w = this.w, k = s.act?.k, p = s.task?.k === 'revive' ? w.byId.get(s.task.id) : null, d = k === 'loot' ? w.byId.get(s.act.id) : null; if (p?.helper === s.id) p.helper = 0; if (d) d.looted = 0; s.act = null; s.actT = 0; s.task = null; w.medical.hands(s); },
  unpost(s) { const g = s.goal || s.post; if (g?.ref?.by === s.id) g.ref.by = -1; if (s.w0) this.w.build.unarm(s); s.post = null; s.goal = null; s.cover = 0; s.lx = s.ly = 0; s.setup = 0; },
  // Standing still: at a window he takes his place there, in a trench he steps up when he aims over the edge, behind a wall it covers him
  lean(s, H, up) {
    const w = this.w, g = w.grid, P = s.post; if (P?.st) return; if (s.mode === 1) { if (P) { if (P.ref?.by === s.id && cos(s.aim - P.dir) > .1) return; this.unpost(s); } if ((w.tick + s.id) % 4) return; const b = g.buildings[s.b]; for (const p of b.posts) if (p.s === s.fl && (p.by < 0 || p.by === s.id) && cos(s.aim - p.a) > .5 && len(p.x - s.x, p.y - s.y) < .75) { p.by = s.id; s.goal = s.post = { x: p.x, y: p.y, dir: p.a, kind: 'win', cover: .95, b0: b.id, fl: p.s, u: p.u, v: p.v, ci: p.i, cj: p.j, ref: p }; s.cover = .95; return; } s.cover = 0; return; }
    if (s.inT) { s.cover = .9; if (up && H.st < 2) { if (!P || abs(wrap(P.dir - s.aim)) > .7) s.post = { step: 1, x: s.x, y: s.y, dir: s.aim, cover: .9 }; H.upT = w.tick; } else if (P && w.tick - (H.upT ?? -99) > 25) s.post = null; return; } if (P) s.post = null;
    const q = g.idx(s.x, s.y); s.cover = q >= 0 && g.cov[q] >> (Math.round(s.aim / (Math.PI / 4)) + 16) % 8 & 1 ? .8 : 0;
  },

  // --- in the open ---------------------------------------------------------------------------------------------------
  outdoors(s, H, ux, uy, v) {
    const w = this.w, M = w.map.size, k = v * DT; let x = clamp(s.x + ux * k, 1.2, M - 1.2), y = clamp(s.y + uy * k, 1.2, M - 1.2); const D = this.doorAt(s, ux, uy); if (D) { const [b, d, lat, nx, ny] = D, room = d.w / 2 - .2; if (abs(lat) < room) { this.enter(s, H, b, d, v); return; } const q = min(abs(lat) - room + .05, v * DT) * (lat < 0 ? -1 : 1); x = s.x + ny * q; y = s.y - nx * q; }
    for (const e of w.veh) { if (e.cls === 'heli' && e.h - s.h > 2.5 || s.act) continue; const dx = x - e.x, dy = y - e.y, q = e.rad + R; if (dx * dx + dy * dy > q * q) continue; const c = cos(e.dir), n = sin(e.dir), a = dx * c + dy * n, b = -dx * n + dy * c, ha = e.box[0] + R, hb = e.box[1] + R; if (abs(a) >= ha || abs(b) >= hb) continue; let A = a, B = b; if (ha - abs(a) < hb - abs(b)) A = a < 0 ? -ha : ha; else B = b < 0 ? -hb : hb; x = e.x + A * c - B * n; y = e.y + A * n + B * c; }
    this.way(s, ux, uy); [x, y] = this.apart(s, x, y); [s.x, s.y] = this.clear(x, y, s.x, s.y);
  },
  // Comrades who only stand about step aside when he comes, so that he is never stuck in his own squad. Who lies behind cover or works stays where he is
  way(s, ux, uy) { const w = this.w, { head, next: nxt } = w.inf, C = w.map.C, S = w.sol, ci = (s.x / 2.4) | 0, cj = (s.y / 2.4) | 0; for (let j = max(0, cj - 1); j <= min(C - 1, cj + 1); j++) for (let i = max(0, ci - 1); i <= min(C - 1, ci + 1); i++) for (let k = head[j * C + i]; k >= 0; k = nxt[k]) { const o = S[k]; if (!o || o === s || o.team !== s.team || o.state || o.mode || o.hand || o.act || o.cover || o.inT || o.stance === 2) continue; const dx = o.x - s.x, dy = o.y - s.y, f = dx * ux + dy * uy, l = ux * dy - uy * dx; if (f < -.15 || f > 1.7 || abs(l) > .66) continue; const q = min(.66 - abs(l), .115) * (l > .02 ? 1 : l < -.02 ? -1 : o.id & 1 ? 1 : -1); [o.x, o.y] = this.clear(o.x - uy * q, o.y + ux * q, o.x, o.y); } },
  // but nobody walks through them
  apart(s, x, y) { const w = this.w, { head, next: nxt } = w.inf, C = w.map.C, S = w.sol, ci = (x / 2.4) | 0, cj = (y / 2.4) | 0; for (let j = max(0, cj - 1); j <= min(C - 1, cj + 1); j++) for (let i = max(0, ci - 1); i <= min(C - 1, ci + 1); i++) for (let k = head[j * C + i]; k >= 0; k = nxt[k]) { const o = S[k]; if (!o || o === s || o.state || o.mode !== s.mode || s.mode === 1 && o.fl !== s.fl) continue; const dx = x - o.x, dy = y - o.y, d = sqrt(dx * dx + dy * dy); if (d > .5 || d < 1e-4) continue; x += dx / d * (.5 - d) * .6; y += dy / d * (.5 - d) * .6; } return [x, y]; },
  // A round man among square tiles: out of everything solid, so that he slides along walls and round corners. (x0, y0) = where he comes from
  clear(x, y, x0, y0) {
    const g = this.w.grid, t = g.t, N = g.N, T = TILE, bad = (i, j) => i < 0 || j < 0 || i >= N || j >= N || (t[j * N + i] & (F_INF | F_DEEP)) !== 0; if (bad(floor(x0 / T), floor(y0 / T))) return this.freed(x, y, x0, y0, bad);
    for (let n = 0; n < 4; n++) { const ci = floor(x / T), cj = floor(y / T); let bd = R - 1e-3, px = 0, py = 0, hit = false; if (bad(ci, cj)) return [x0, y0]; for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) { if (!bad(i, j)) continue; const dx = x - clamp(x, i * T, (i + 1) * T), dy = y - clamp(y, j * T, (j + 1) * T), d = sqrt(dx * dx + dy * dy); if (d < bd && d > 1e-6) { bd = d; px = dx / d * (R - d); py = dy / d * (R - d); hit = true; } } if (!hit) return [x, y]; x += px; y += py; }
    return bad(floor(x / T), floor(y / T)) ? [x0, y0] : [x, y];
  },
  // Something was built or fell where he stands: he gets out of it at a walk, to the nearest free tile
  freed(x, y, x0, y0, bad) { const T = TILE, ci = floor(x0 / T), cj = floor(y0 / T); let b = null, bd = 1e9; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { if (bad(ci + i, cj + j)) continue; const X = (ci + i + .5) * T, Y = (cj + j + .5) * T, d = len(X - x0, Y - y0) + len(X - x, Y - y); if (d < bd) { bd = d; b = [X, Y]; } } if (!b) return [x0, y0]; const d = len(b[0] - x0, b[1] - y0) || 1, k = min(d, .12); return [x0 + (b[0] - x0) / d * k, y0 + (b[1] - y0) / d * k]; },
  // A low wall, a fence, a row of sandbags straight ahead with room behind it: over it, one hand on the top
  hurdle(s, a, go = 0) {
    const w = this.w, g = w.grid, c = cos(a), n = sin(a); let hit = 0, top = 0; for (let i = .15; i < 2.6; i += .15) { const x = s.x + c * i, y = s.y + n * i, q = g.idx(x, y); if (q < 0) return null; const f = g.t[q]; if (f & (F_BLD | F_DEEP)) return null; if (f & F_INF) { if (!hit) { if (i > 1.05) return null; hit = i; } top = max(top, f & 255); if (top > OVER) return null; continue; } if (!hit) continue; const [X, Y] = this.clear(x, y, x, y); if (len(X - x, Y - y) > .3) continue; if (go) { s.act = { k: 'vault', x0: s.x, y0: s.y, x1: X, y1: Y, h: top / 10, T: .5 + len(X - s.x, Y - s.y) * .16, t: 0, keep: 1 }; s.actT = 9; s.dir = a; } return [X, Y, top / 10]; }
    return null;
  },
  a_vault(s, A) { A.t += DT; const k = min(1, A.t / A.T), x = A.x0 + (A.x1 - A.x0) * k, y = A.y0 + (A.y1 - A.y0) * k; s.spd = len(x - s.x, y - s.y) / DT; s.x = x; s.y = y; s.stance = 0; const a = atan2(A.y1 - A.y0, A.x1 - A.x0); s.dir = turn(s.dir, a, SWING); s.aim = turn(s.aim, a, SWING); return k < 1; },

  // --- houses --------------------------------------------------------------------------------------------------------
  // The door, gate or hole he walks against: [house, door, how far beside its middle he is, direction into the house] or null
  doorAt(s, ux, uy, near = .95, turned = .5) {
    for (const b of this.w.grid.buildings) { if (b.dead || !b.doors.length) continue; const dx = s.x - b.x, dy = s.y - b.y, r = len(b.hx, b.hy) + 1.8; if (dx * dx + dy * dy > r * r) continue; for (const d of b.doors) { const [a, e] = SIDE[d.d], nx = -(a * b.c - e * b.s), ny = -(a * b.s + e * b.c), ex = s.x - d.x, ey = s.y - d.y, on = ex * nx + ey * ny, lat = -ex * ny + ey * nx; if (on > -near && on < .9 && abs(lat) < d.w / 2 + .35 && ux * nx + uy * ny > turned) return [b, d, lat, nx, ny]; } }
    return null;
  },
  inside(b, d, u = .75) { const [a, e] = SIDE[d.d], k = CELL / 2 - u; return b.world((d.i + .5) * CELL + a * k, (d.j + .5) * CELL + e * k); },
  enter(s, H, b, d, v) { const [x, y] = this.inside(b, d), L = len(x - s.x, y - s.y) || 1; this.unpost(s); H.door = { b: b.id, in: 1, x0: s.x, y0: s.y, x1: x, y1: y, L, k: 0, v: d.win ? 1.3 : clamp(v, 1.6, 4.2), a: atan2(y - s.y, x - s.x) }; },
  leave(s, H, b, d, v) { if (!this.w.squads_.free(d.x, d.y)) return false; const L = len(d.x - s.x, d.y - s.y) || 1; this.unpost(s); H.door = { b: b.id, in: 0, x0: s.x, y0: s.y, x1: d.x, y1: d.y, L, k: 0, v: d.win ? 1.3 : clamp(v, 1.6, 4.2), a: atan2(d.y - s.y, d.x - s.x) }; return true; },
  // On his way through: a straight line, one half of it outside. all = 1: at once (he is given back in the middle of it)
  through(s, H, all = 0) {
    const w = this.w, D = H.door, b = w.grid.buildings[D.b], x0 = s.x, y0 = s.y; D.k = all ? 1 : min(1, D.k + D.v * DT / D.L); if (b.dead && s.mode === 0 && D.in) { H.door = null; return; } s.x = D.x0 + (D.x1 - D.x0) * D.k; s.y = D.y0 + (D.y1 - D.y0) * D.k; if (all) w.moved(s); s.spd = len(s.x - x0, s.y - y0) / DT; s.dir = turn(s.dir, D.a, SWING); s.stance = H.st ? 1 : 0; s.up = true;
    if (D.k >= .5 && !D.on) { D.on = 1; s.stairH = undefined; if (D.in) { s.mode = 1; s.b = b.id; s.fl = 0; b.men++; b.owner = s.team; } else { s.mode = 0; s.b = -1; b.men--; } } if (D.k >= 1) H.door = null;
  },
  indoors(s, H, ux, uy, v) {
    const b = this.w.grid.buildings[s.b], C = CELL, [u0, q0] = b.local(s.x, s.y), du = ux * b.c + uy * b.s, dq = -ux * b.s + uy * b.c, i = clamp(floor(u0 / C), 0, b.cw - 1), j = clamp(floor(q0 / C), 0, b.cd - 1), k = v * DT; let u = u0 + du * k, q = q0 + dq * k; const mu = (i + .5) * C, mq = (j + .5) * C, reach = C / 2 - WALL;
    for (let d = 0; d < 4; d++) {
      const [a, e] = SIDE[d], out = a ? a * (u - mu) : e * (q - mq), was = a ? a * (u0 - mu) : e * (q0 - mq); if (out <= reach) continue; const top = s.fl >= b.ns || s.fl < 0, P = top ? null : b.panel(i, j, s.fl, d), inn = b.has(i + a, j + e, s.fl), t = P ? P[0] : inn ? P_NONE : P_RAIL, dm = P ? P[1] : 0, half = t === P_NONE || dm >= D_GONE ? C / 2 : dm >= D_BREACH ? .85 : b.passable(t, dm) ? OPEN[t][0] / 2 : 0, on = a * du + e * dq, lat = a ? q - mq : u - mu, lat0 = a ? q0 - mq : u0 - mu; if (inn && half >= C / 2) continue;
      if (half && inn) { const w = half - .2; if (abs(lat0) <= w + .02) { /* in the opening: the frame holds him, nothing else */ if (was > reach - .02) { if (a) q = mq + clamp(lat, -w, w); else u = mu + clamp(lat, -w, w); } continue; } if (abs(lat0) < half + .55 && on > .3) { const g = min(abs(lat0) - w, k) * (lat0 < 0 ? 1 : -1); if (a) q = q0 + g; else u = u0 + g; } }
      else if (half && s.fl === 0 && !inn && on > .35 && abs(lat0) < half + .4) { const D = b.doors.find(o => o.i === i && o.j === j && o.d === d); if (D) { const w = half - .2; if (abs(lat0) <= w) { if (this.leave(s, H, b, D, v)) return; } else { const g = min(abs(lat0) - w + .02, k) * (lat0 < 0 ? 1 : -1); if (a) q = q0 + g; else u = u0 + g; } } }
      if (a) u = mu + a * max(reach, min(was, out)); else q = mq + e * max(reach, min(was, out));
    }
    let [x, y] = b.world(u, q); [x, y] = this.apart(s, x, y); const [U, Q] = b.local(x, y); if (b.has(clamp(floor(U / C), 0, b.cw - 1), clamp(floor(Q / C), 0, b.cd - 1), s.fl) && U > .3 && Q > .3 && U < b.cw * C - .3 && Q < b.cd * C - .3) { s.x = x; s.y = y; }
  },
  // The stairs within reach: { up, down } storeys one gets to, or null
  stairs(s) {
    if (s.mode !== 1) return null; const b = this.w.grid.buildings[s.b], [u, v] = b.local(s.x, s.y), n = b.cw * b.cd, f = s.fl; let best = null, bd = 1.9; for (let j = 0; j < b.cd; j++) for (let i = 0; i < b.cw; i++) { const c = i + b.cw * j, d = len(u - (i + .5) * CELL, v - (j + .5) * CELL); if (d >= bd) continue; const up = f < b.ns && (f < 0 ? b.stairAt.has(c) : b.stairAt.has(c + n * f) || f === b.ns - 1 && b.flat && b.topStair() === c) && b.has(i, j, f + 1), dn = (f === 0 ? b.plan.basement && b.stairAt.has(c) : f === b.ns ? b.topStair() === c : f > 0 && b.stairAt.has(c + n * (f - 1))) && b.has(i, j, f - 1); if (!up && !dn) continue; bd = d; const [x, y] = b.world((i + .5) * CELL, (j + .5) * CELL); best = { up: up ? f + 1 : null, down: dn ? f - 1 : null, x, y }; } return best;
  },
  rise(s, H) { const S = H.stair, b = this.w.grid.buildings[s.b], z0 = b.floorZ(s.fl), z1 = b.floorZ(S.to), d = len(S.x - s.x, S.y - s.y), k = min(d, 2.6 * DT); S.k = min(1, S.k + DT / V.stairs); if (d > .02) { s.x += (S.x - s.x) / d * k; s.y += (S.y - s.y) / d * k; } s.spd = 2.1; s.stance = 0; s.stairH = z0 + (z1 - z0) * S.k; s.up = true; if (S.k >= 1) { s.fl = S.to; s.stairH = undefined; H.stair = null; s.spd = 0; } },

  // --- E -------------------------------------------------------------------------------------------------------------
  // What he can do where he stands: { k, id, x, y, h: where the sign belongs, down: 1 = there is a second thing on Shift + E } or null. Changes nothing, the picture asks for it as well
  what(s) {
    const w = this.w, H = s.hand; if (!H || H.k !== 'man' || s.act || H.door || H.stair || s.state) return null; const say = (k, e, o) => ({ k, id: e?.id || 0, x: e?.x ?? s.x, y: e?.y ?? s.y, h: e?.h ?? s.h, ...o }), far = e => len(e.x - s.x, e.y - s.y), best = (L, r, ok) => { let b = null, bd = r; for (const e of L) { const d = far(e) - (e.isVeh ? e.rad : 0) - (abs(wrap(atan2(e.y - s.y, e.x - s.x) - s.aim)) < .6 ? .4 : 0); if (d < bd && ok(e)) { bd = d; b = e; } } return b; };
    if (s.post?.st && s.w0) return say('leave', s, { h: s.h }); const p = best(w.downs[s.team] || [], 2, e => e.state === 1 && e !== s && e.mode === s.mode && (s.mode !== 1 || e.b === s.b && e.fl === s.fl)); if (p) return say('care', p);
    const f = this.stairs(s); if (f) return { k: f.up !== null ? 'up' : 'down', id: 0, x: f.x, y: f.y, h: s.h, to: f.up ?? f.down, down: f.up !== null && f.down !== null ? f.down + 1 : 0 }; const S = w.supply, short = S && (S.least(s) < .9 || s.nades < (ROLES[s.role].nades || 0) || s.smokes < (ROLES[s.role].smokes || 0) || s.bare); if (short) { const e = S.nearest(s, S.around(s.team, s.x, s.y, 16), 12); if (e && S.gap(s, e) < S.hand(e)) return say('rearm', e, { h: e.h ?? w.map.hAt(e.x, e.y) }); const d = S.least(s) < .75 ? best(w.sol, 1.7, e => e.state === 2 && !e.gone && !e.looted && e.mode === s.mode && (e.w0 || e.w).some(G => G.ammo > 0)) : null; if (d) return say('loot', d); }
    if (s.mode === 0) {
      const v = best(w.veh, 1.8, e => !e.dead && !(e.cls === 'heli' && w.air && !w.air.boardable(e)) && (e.team === s.team || e.empty) && w.vehicles.room(e, s.sq) > 0); if (v) return say(v.team === s.team ? 'mount' : 'take', v); let g = null, gd = 2.6; for (const e of w.str) if (!e.gone && e.team === s.team && e.built >= 1 && e.posts.length && len(e.x - s.x, e.y - s.y) < 14) for (const q of e.posts) { const m = q.by >= 0 && q.by !== s.id && w.byId.get(q.by); if (m && !m.state || !q.g) continue; const d = len(q.x - s.x, q.y - s.y); if (d < gd) { gd = d; g = { k: 'post', id: e.id, x: q.x, y: q.y, h: w.map.hAt(q.x, q.y), n: e.posts.indexOf(q) }; } } if (g) return g;
      const D = this.doorAt(s, cos(s.aim), sin(s.aim), 1.7, .3); if (D) return { k: D[1].win ? 'climb' : 'enter', id: D[0].id, x: D[1].x, y: D[1].y, h: s.h + 1, n: D[0].doors.indexOf(D[1]) }; const W = this.pane(s, 1); if (W) return W; const o = this.hurdle(s, s.aim); if (o) return { k: 'over', id: 0, x: (s.x + o[0]) / 2, y: (s.y + o[1]) / 2, h: w.map.hAt(o[0], o[1]) + o[2] };
    } else return this.pane(s, 0); return null;
  },
  // A window on the ground floor right before him, from outside or from inside
  pane(s, out) {
    const w = this.w, c = cos(s.aim), n = sin(s.aim), at = (b, i, j, d) => { const [a, e] = SIDE[d], [t, dm] = b.panel(i, j, 0, d); if (dm >= D_GONE || t !== P_WIN && t !== P_BIGWIN || !b.has(i, j, 0) || b.has(i + a, j + e, 0)) return null; const X = a * b.c - e * b.s, Y = a * b.s + e * b.c, [x, y] = b.world((i + .5 + a / 2) * CELL, (j + .5 + e / 2) * CELL), dx = x - s.x, dy = y - s.y, on = dx * X + dy * Y, lat = abs(-dx * Y + dy * X); return lat < .8 && (out ? on < 0 && on > -1.6 && c * X + n * Y < -.6 : on > 0 && on < 1 && c * X + n * Y > .6) && w.squads_.free(x + X * .8, y + Y * .8) ? { k: out ? 'climb' : 'jump', id: b.id, x, y, h: b.z0 + 1.2, i, j, d } : null; };
    if (!out) { if (s.fl !== 0) return null; const b = w.grid.buildings[s.b], [u, v] = b.local(s.x, s.y), i = clamp(floor(u / CELL), 0, b.cw - 1), j = clamp(floor(v / CELL), 0, b.cd - 1); for (let d = 0; d < 4; d++) { const r = at(b, i, j, d); if (r) return r; } return null; }
    for (const b of w.grid.buildings) { if (b.dead) continue; const dx = s.x - b.x, dy = s.y - b.y, r = len(b.hx, b.hy) + 1.8; if (dx * dx + dy * dy > r * r) continue; const [u, v] = b.local(s.x, s.y), i = floor(clamp(u, .01, b.cw * CELL - .01) / CELL), j = floor(clamp(v, .01, b.cd * CELL - .01) / CELL); for (let d = 0; d < 4; d++) { const q = at(b, i, j, d); if (q) return q; } } return null;
  },
  use(s, H, second) {
    const w = this.w, t = w.tick, q = this.what(s), act = (k, T, o) => { s.act = { k, ...o }; s.actT = T; s.spd = 0; H.at = t; }; if (!q) return; const e = q.id ? w.byId.get(q.id) : null;
    switch (q.k) {
      case 'care': { const o = e.helper ? w.byId.get(e.helper) : null; if (o && o !== s && o.task?.id === e.id) w.medical.quit(o, null); e.helper = s.id; s.task = { k: 'revive', id: e.id, st: 'care', t0: t, t1: t, n: 0, own: 1 }; w.medical.care(s, e, s.task); H.at = t; return; }
      case 'up': case 'down': { const f = this.stairs(s), to = second && f.down !== null ? f.down : f.up ?? f.down; this.unpost(s); H.stair = { to, x: f.x, y: f.y, k: 0 }; return; }
      case 'rearm': return act('rearm', 1.8, { id: q.id }); case 'loot': e.looted = 1; return act('loot', 2, { id: q.id }); case 'mount': case 'take': this.unpost(s); w.vehicles.board(s, e); return;
      case 'post': { const p = e.posts[q.n]; this.unpost(s); p.by = s.id; H.st = 0; if (!p.lift) { s.x = p.x; s.y = p.y; this.w.moved(s); } s.goal = s.post = { x: p.x, y: p.y, dir: p.dir, cover: p.cover || .9, step: p.step ?? 1, kind: 'post', ref: p, st: e.id }; s.cover = s.post.cover; s.aim = s.dir = p.dir; return; } case 'leave': this.unpost(s); return;
      case 'enter': case 'climb': case 'jump': { const b = w.grid.buildings[q.id]; if (!b || b.dead) return; if (q.n !== undefined) { this.enter(s, H, b, b.doors[q.n], 3); return; } const [a, n] = SIDE[q.d], d = { i: q.i, j: q.j, d: q.d, win: 1, w: 1 }; [d.x, d.y] = b.world((q.i + .5) * CELL + a * 2.6, (q.j + .5) * CELL + n * 2.6); if (q.k === 'climb') this.enter(s, H, b, d, 1.3); else this.leave(s, H, b, d, 1.3); return; }
      case 'over': this.hurdle(s, s.aim, 1); return;
    }
  },

  // --- shooting ------------------------------------------------------------------------------------------------------
  // The point he aims at: the man or vehicle under the pointer, else the spot on the ground, on a wall
  mark(s, H, o = {}) { const w = this.w, e = H.e ? w.byId.get(H.e) : null; o.e = null; if (e && !e.dead && !e.gone && !(e.state > 1) && e.team !== s.team) { o.e = e; o.x = e.x + (e.lx || 0); o.y = e.y + (e.ly || 0); o.z = e.isVeh ? e.h + e.box[2] * .5 : e.def ? (e.z ?? w.map.hAt(e.x, e.y)) + 1 : e.isDrone || e.isPlane ? e.h : e.h + Combat.top(e) * (e.state ? .5 : .62); } else { o.x = H.x; o.y = H.y; o.z = H.h; } return o; },
  fight(s, H, G, fine, shoots, run, go) {
    const w = this.w, I = w.inf, t = w.tick, W = G.W, one = W.kind !== 'gun' || W.rpm < 120 || !!W.guided; if (!shoots) { H.cd = max(0, H.cd); if (G.mag <= 0 && s.rl <= 0 && H.cd <= 0 && G.ammo > 0) { I.reload(s, s.wi); s.up = true; } if (!W.lock || !fine) { H.lock = max(0, H.lock - 3 * DT); return; } }
    if (s.rl > 0) return; if (G.mag <= 0) { if (H.cd <= 0) { I.reload(s, s.wi); s.up = true; } H.q = 0; return; } const o = this.mark(s, H, this.o), dx = o.x - s.x - s.lx, dy = o.y - s.y - s.ly, d = len(dx, dy), a = atan2(dy, dx); if (abs(wrap(s.aim - a)) > .5 && d > 1) return; const z = I.eyeZ(s) - .06, inR = s.mode === 1, m = inR ? 0 : w.squads_.free(s.x + cos(a) * .7, s.y + sin(a) * .7) ? .7 : .1, x = s.x + s.lx + cos(a) * m, y = s.y + s.ly + sin(a) * m, near = inR || s.inT || s.cover ? 2.2 : .5;
    const k = this.spread(s, H, fine, go);
    if (W.kind === 'gun') { let n = 0; while (H.cd <= 0 && G.mag > 0 && n < 3) { G.mag--; n++; H.cd += 60 / W.rpm * (one ? .8 : 1); const v = w.combat.shot(W, x, y, z, o.x, o.y, o.z, k, w.src(s), o.e, near); if (v && v.team !== s.team) w.ev.push({ t: 'struck', w: W.id, id: s.id, who: v.id, part: v.isVeh ? 'armour' : 'body', out: v.isVeh ? v.dead ? 'dead' : 'hurt' : v.state > 1 ? 'dead' : v.state ? 'down' : 'hurt', x: v.x, y: v.y, z: v.h + (v.isVeh ? v.box[2] * .5 : 1), d: len(v.x - s.x, v.y - s.y) }); s.lastShot = t; H.heat = min(1, H.heat + (one ? .5 : W.setup ? .05 : .1)); if (I.jams(s, W)) { s.jamT = t || 1; s.rl = 2.8; w.ev.push({ t: 'jam', id: s.id, x: s.x, y: s.y }); break; } if (one) break; } if (n) { w.reveal(s); if (one || !(H.b & 4)) H.q = 0; } if (G.mag <= 0) H.q = 0; return; }
    if (H.cd > 0 || run) return; if (W.lock) { const e = o.e, ok = e && (e.isVeh ? W.air ? e.cls === 'heli' && !e.low : e.cls !== 'heli' || e.low : !!W.air && (e.isDrone || e.isPlane)) && d > W.min && d < W.range * 1.15 && w.grid.sight(s.x, s.y, z, e.x, e.y, o.z + .3) > .15; H.lock = ok ? min(W.lock, H.lock + DT) : max(0, H.lock - 3 * DT); if (H.lock < W.lock - .01 || H.q < t) return; } else if (H.q < t) return; if (d < W.min * .6) return; H.q = 0; const sh = w.src(s);
    if (W.kind === 'rocket') w.combat.fireAt(W, s.x + cos(a) * .9, s.y + sin(a) * .9, z, o.x, o.y, o.z, k * .6, sh, { k: 'rocket', tgt: o.e?.id || 0 }); else w.combat.launch({ k: 'mis', W, x: s.x + cos(a) * .9, y: s.y + sin(a) * .9, z: z + .2, dx: cos(a) * .9, dy: sin(a) * .9, dz: W.guided === 'top' ? .55 : W.air ? .5 : .12, v: W.v * .35, sh, tgt: o.e?.id || 0, tx: o.x, ty: o.y, tz: o.z, max: W.range * 1.5, near: 3 }); G.mag--; H.cd = .7; H.lock = 0; s.lastShot = t; w.reveal(s); w.ev.push({ t: 'muzzle', w: W.id, x: s.x, y: s.y, z, a, id: s.id, back: 1 });
  },
  // How far his shots stray, in thousandths of the distance (the page draws the cross at the pointer by it)
  spread(s, H, fine, go) { const W = s.w[s.wi].W; let k = W.acc * FACTIONS[s.side].spread * (fine ? .5 : 1.5) * (s.stance === 2 ? .7 : s.stance ? .85 : 1.1) * (s.cover || s.post ? .8 : 1) * (go ? fine ? 1.5 : 2 : 1) * (1 + s.supp * 1.3) * (1 + H.heat * 1.6) * (1 - .08 * s.rank) * (W.setup && W.kind === 'gun' ? s.setup >= W.setup ? .6 : 1.7 : 1); if (s.hp < 40) k *= 1.25; return k; },
  // The squad stays with him: whenever he has gone on ten metres it follows
  bring(s, H) { const w = this.w, q = s.sq, n = q.men.filter(m => m !== s && !m.state && !m.hand); if (!n.length || s.mode > 1) return; if (H.lx !== undefined && len(s.x - H.lx, s.y - H.ly) < 9) return; H.lx = s.x; H.ly = s.y; if (len(q.x - s.x, q.y - s.y) < 7 && s.mode === 0) return; if (s.mode === 1) { w.squads_.give(q, { t: 'garrison', b: s.b, x: s.x, y: s.y, dir: s.aim }); return; } const a = s.dir; w.squads_.give(q, { t: 'move', x: s.x - cos(a) * 3, y: s.y - sin(a) * 3, dir: s.aim, run: H.b & 1 ? 1 : 0 }); },
};
export const THROW = FRAG, frag = WEAPONS.frag;
