// What comes out of engines: the exhaust of one that works, the smoke of one that has been hit. Both follow a vehicle or a machine: p = {x, y, z, d: where the pipe blows, speed: m/s, hurt: 0 (sound) .. 1 (about to burn)}.
import { puff } from './parts.js';
const lim = (v, a, b) => v < a ? a : v > b ? b : v, to = (a, b, k) => a + (b - a) * k, blend = (a, b, k) => a.map((v, i) => to(v, b[i], k));
// Calls put(x, y, z, k) rate times a second, spread over the way since the last picture: the distance of two puffs never depends on the picture rate
function strew(f, put) { let acc = f.r(), L = null; return (p, dt, rate) => { if (p.y < -500) { L = null; return; } if (!L || Math.abs(p.x - L[0]) + Math.abs(p.z - L[2]) > 12) L = [p.x, p.y, p.z]; acc += rate * dt; const n = Math.min(6, Math.floor(acc)); acc -= Math.floor(acc); for (let i = 0; i < n; i++) { const k = (i + 1) / (n + .5); put(to(L[0], p.x, k), to(L[1], p.y, k), to(L[2], p.z, k), i); } L[0] = p.x; L[1] = p.y; L[2] = p.z; }; }

export const MOTOR = {
  // Exhaust. An engine that pulls away from standstill blows a short dark cloud, a warm one under way is nearly clear, a damaged one smokes grey all the time; in frost every breath is white vapour. o.power: how much (a generator .6), o.color: fixed colour
  exhaust(f, o) {
    const S = o.scale || 1; let cur, sv = null, load = 0, go = 0, hurt = 0, kick = [0, 0];
    const out = strew(f, (x, y, z) => {
      const d = cur.d, k = f.rr(.8, 1.25), cold = f.snowy ? 1 : 0, u = to(2.1, 6.5, load) * k * (load > .3 ? f.rr(.35, 1.25) : 1), big = 1 + .75 * load + .5 * hurt, soot = lim(load * 1.15, 0, 1), c0 = o.color || blend(blend([.090, .102, .122], [.015, .018, .025], soot), [.095, .106, .128], hurt * (1 - soot)), c1 = o.color || blend(blend([.18, .195, .22], [.044, .051, .066], soot), [.175, .19, .22], hurt * (1 - soot)), vap = cold * (1 - .75 * soot);
      const a = (to(.17, .075, go) + .20 * load + .26 * hurt) * f.rr(.7, 1.3); puff(f, { x: x + f.rr(-.04, .04) * S, y: y + f.rr(-.03, .05) * S, z: z + f.rr(-.04, .04) * S, v: [d[0] * u + kick[0] * .35 + f.rr(-.7, .7) * load, .55 + 1.5 * load * f.rr(.5, 1.4) + d[1] * u * .9, d[2] * u + kick[1] * .35 + f.rr(-.7, .7) * load], drag: 1.9, s: [.13 * S * (1 + .4 * load), .82 * S * k * big], st: .46, asp: f.rr(.62, 1), life: f.rr(.8, 1.7) * (1 + .4 * load + .9 * hurt), c: [blend(c0, [.60, .61, .64], vap), blend(c1, [.70, .71, .74], vap)], a: a + vap * .10, fin: .06, fout: .1, from: f.rr(.22, .5), wind: .9, turb: .3, wear: .2, dens: 0, mist: -.2 });
    });
    return { step(p, dt) {
      cur = p; const v = Math.abs(p.speed || 0), pw = o.power ?? p.power ?? 1; if (sv === null) sv = v; sv += (v - sv) * Math.min(1, 4 * dt); const want = lim((v - sv) * 1.9 * (1.25 - v * .05), 0, 1); load += (want - load) * Math.min(1, (want > load ? 8 : 1.5) * dt); go = lim(v / 3, 0, 1); hurt = p.hurt || 0; kick[0] = -p.d[0] * v; kick[1] = -p.d[2] * v;
      out(p, dt, pw * (13 + 17 * load + 8 * hurt + 7 * go) * lim(f.pxm / 26, .4, 1) * (.4 + .6 * f.q.rate));
    } };
  },
  // Smoke from the engine deck of a vehicle that has taken hits: thin grey wisps at first, a black plume that trails far behind when it is badly hurt
  smoke_hurt(f, o) {
    const S = o.scale || 1; let cur, h = 0, v = 0;
    const out = strew(f, (x, y, z) => {
      const p = cur, k = f.rr(.8, 1.25), bad = lim((h - .35) / .4, 0, 1), s = to(.75, 1.25, bad) * S, w = .32 * S; puff(f, { x: x + f.rr(-w, w), y: y + f.rr(-.05, .2), z: z + f.rr(-w, w), v: [f.rr(-.3, .3) - p.d[0] * v * .35, to(1.5, 2.7, bad) * k, f.rr(-.3, .3) - p.d[2] * v * .35], drag: .75, s: [.24 * s, 1.75 * s * k], st: .62, life: f.rr(2.2, 3.6) * to(.8, 1.35, bad), c: [blend([.098, .106, .122], [.034, .033, .034], bad), blend([.185, .197, .222], [.115, .113, .114], bad)], a: to(.36, .82, bad) * f.rr(.8, 1.15), fin: .05, fout: .16, from: f.rr(.02, .22), wind: .9, turb: .32, wear: .3, dens: to(.1, .75, bad), vr: f.rr(-.15, .15), soft: .5 });
      if (bad > .5 && f.r() < .10) f.p({ cell: 'ember', x, y: y + .1, z, v: [f.rr(-.4, .4), f.rr(1.5, 3.5), f.rr(-.4, .4)], s: f.rr(.025, .05), life: f.rr(.5, 1.3), h: [.95, .4], add: 1, wind: 1, drag: .4, turb: 1.4 });
    });
    return { step(p, dt) { cur = p; h += ((p.hurt || 0) - h) * Math.min(1, 1.5 * dt); if (h < .02 || p.y < -500) return; v = Math.abs(p.speed || 0); out(p, dt, (to(5.5, 9.5, h) + v * to(.25, .6, h)) * lim(f.pxm / 20, .5, 1) * (.45 + .55 * f.q.rate)); } };
  }
};
