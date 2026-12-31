// Two more things a player can steer himself with the command fpv {id, ...}: the land drone (a vehicle with a bomb) and the one-way drone on the last stretch of its flight. Methods are mixed into class Drones (drones.js).
//
//   fpv {id, on: 1}  /  {id, end: 1}         take it into the hands / hands off: the land drone stops, the one-way drone goes on by itself
//   land drone     fpv {id, f, s, r}         f = forward 1 .. back -1, s = turn right 1 .. left -1 (it turns on the spot), r 1 = full power;   fpv {id, boom: 1} = off it goes
//   one-way drone  fpv {id, yaw, pitch, dive}   where the nose is to point. It turns slowly, and only within REACH metres of the place it was sent to (before that it flies on by itself, event rc 'near' tells when it can be steered)
// STATE     vehicle.rc = null | { p: player, f, s, r, t }      Plane.rc = null | { p, yaw, pitch, dive, t }      without a word for three seconds the land drone stops, the one-way drone flies on alone
// EVENTS    rc {k: 'on' | 'off' | 'near', id, pl}
import { clamp, sin, cos, atan2, sqrt, len, wrap } from './gmath.js';
import { F_BLD, F_DEEP } from './grid.js';
const DT = .05, num = Number.isFinite; export const REACH = 280, TURN = .62, SPIN = 2.3; // metres; rad/s of the one-way drone, of the land drone on the spot

export const REMOTE = {
  // Is this command for one of these two? Then it is carried out here
  remote(c) {
    const w = this.w, e = w.byId.get(c.id), P = w.players[c.p]; if (!e || !(e.isVeh && e.def.bomb) && !(e.isPlane && e.small)) return false; if (e.dead || e.gone || e.hp <= 0 || e.team !== P.team || e.pl !== c.p && !w.players[e.pl]?.share || e.isPlane && e.m === 'fall') return true;
    if (c.end || c.on === 0 || c.on === false) { if (e.rc) { e.rc = null; w.ev.push({ t: 'rc', k: 'off', id: e.id, pl: c.p }); if (e.isVeh) { e.order = null; e.stopT = w.tick; } } return true; } if (e.rc && e.rc.p !== c.p) return true; // somebody else of the team has it
    if (!e.rc) { e.rc = e.isVeh ? { p: c.p, f: 0, s: 0, r: 0, t: w.tick } : { p: c.p, yaw: e.dir, pitch: 0, dive: 0, near: 0, t: w.tick }; if (e.isVeh) { w.vehicles.stop(e); e.order = null; e.queue.length = 0; } w.ev.push({ t: 'rc', k: 'on', id: e.id, pl: c.p }); } const R = e.rc; R.t = w.tick; if (c.on) return true;
    if (e.isVeh) { if (c.boom) { w.vehicles.detonate(e); return true; } if (num(c.f)) R.f = clamp(c.f, -1, 1); if (num(c.s)) R.s = clamp(c.s, -1, 1); R.r = c.r ? 1 : 0; } else { if (num(c.yaw)) R.yaw = wrap(c.yaw); if (num(c.pitch)) R.pitch = clamp(c.pitch, -1.35, .5); R.dive = c.dive ? 1 : 0; } return true;
  },
  // The land drone in a player's hands, once a tick from vehicle/drive.js steer(). Four driven wheels: it turns on the spot and slips through every gap a man fits through
  wheels(v) {
    const w = this.w, R = v.rc, idle = w.tick - R.t > 60, D = v.def, G = w.grid, C = w.nav.clr[v.nk], S = w.map.size; if (idle) R.f = R.s = R.r = 0; const V = w.vehicles.pace(v) * (R.r ? 1.25 : .8), to = R.f * (R.f < 0 ? .5 : 1) * V, acc = Math.abs(to) > Math.abs(v.spd) ? 5 : 7; v.spd += clamp(to - v.spd, -acc * DT, acc * DT); if (!to && Math.abs(v.spd) < .05) v.spd = 0; v.steer += clamp(R.s - v.steer, -.25, .25); void D;
    const nd = wrap(v.dir + v.steer * SPIN * (v.spd < -.2 ? -1 : 1) * (1 - Math.min(.45, Math.abs(v.spd) * .07)) * DT), free = (x, y) => { if (x < 2 || y < 2 || x > S - 2 || y > S - 2) return false; const q = G.idx(x, y), a = G.idx(v.x, v.y); return q === a || q >= 0 && !(G.t[q] & (F_BLD | F_DEEP)) && (C[q] >= 1 || C[q] >= C[a]); }; const m = v.spd * DT; let nx = v.x + cos(nd) * m, ny = v.y + sin(nd) * m;
    if (!free(nx, ny)) { if (free(nx, v.y)) ny = v.y; else if (free(v.x, ny)) nx = v.x; else { nx = v.x; ny = v.y; v.spd *= .3; } } const h = w.vehicles.touching(v, nx, ny, nd); if (h) { v.blk = h.id; nx = v.x; ny = v.y; v.spd *= .2; } const mx = nx - v.x, my = ny - v.y; v.x = nx; v.y = ny; v.dir = nd; v.vx = mx / DT; v.vy = my / DT; v.wheel += (v.spd < 0 ? -1 : 1) * len(mx, my); v.c = cos(nd); v.s = sin(nd); if (Math.abs(v.spd) > .15) w.vehicles.crush(v);
  },
  // The one-way drone in a player's hands, once a tick from strikes.js oneWay() before it moves. True = he has it, the autopilot keeps out
  wing(p, D) {
    const w = this.w, R = p.rc; if (!R || p.m === 'fall') return false; if (!R.near) { if (D > REACH) return false; R.near = 1; R.yaw = p.dir; R.pitch = 0; w.ev.push({ t: 'rc', k: 'near', id: p.id, pl: R.p }); } if (w.tick - R.t > 60) return false; p.dive = 1; p.tgt = 0; const v = sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz) || p.spd, now = atan2(p.vz, len(p.vx, p.vy)), a = p.dir + clamp(wrap(R.yaw - p.dir), -TURN * DT, TURN * DT), e = now + clamp(R.pitch - now, -.75 * DT, .6 * DT), to = clamp(p.spd * (1 - sin(e) * .55) * (R.dive ? 1.12 : 1), 30, 66), V = v + clamp(to - v, -7 * DT, 9 * DT), c = cos(e);
    p.vx = cos(a) * c * V; p.vy = sin(a) * c * V; p.vz = sin(e) * V; p.roll += (clamp(wrap(R.yaw - p.dir) * 1.4, -.9, .9) - p.roll) * .1; p.dir = wrap(a); p.pitch += (e - p.pitch) * .3; return true;
  },
};
