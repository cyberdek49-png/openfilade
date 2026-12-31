// Fire that burns on: wrecks, houses, fuel on the ground. A fire is a handful of places, each with its own size, beginning and end: tongues grow out of them, tear off and are eaten away, the smoke is born
// inside the flames. So no fire looks like a torch, and each has a life: it takes hold, roars, sinks, glows and smoulders. Metres and seconds.
import { BLACK, WHITE, STEEL, n4, puff, sparks, mul, mix, tongue } from './parts.js';
const lim = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { x = lim((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// Smoke of a fire: one body after the other, each half inside the one before, so that they read as one column. Born black inside the flames and still glowing there, it swells, rolls and leans with the wind
// r: how wide the column is at its root (m), big: at its end, a: how dense, thin: only a veil, the way small flames smoke
const GONE = [.108, .114, .125]; // smoke of oil and rubber as it thins out: a cool grey, the low sun makes it warm enough
const soot = (f, q, r, { up = 3.2, big = 3, life = [5.5, 9], a = .95, c = BLACK, c2 = GONE, hot = .6, wind = .8, v = [0, 0, 0], thin = 0, hard = 0 } = {}) => {
  const k = f.rr(.82, 1.22), y = f.rr(-.2, .5) * r; puff(f, { x: q.x + f.rr(-.38, .38) * r, y: q.y + y, z: q.z + f.rr(-.38, .38) * r, v: [f.rr(-.12, .12) * up + v[0], up * f.rr(.9, 1.12), f.rr(-.12, .12) * up + v[2]], drag: v[0] || v[2] ? .5 : .06, s: [.8 * r * k, big * k], st: thin ? .5 : .72, asp: f.rr(.85, 1.1), life: f.rr(life[0], life[1]), c: [mul(c, f.rr(.8, 1.25)), c2], a: a * f.rr(.85, 1.05), h: hot ? [hot, 0] : 0, cool: hot ? .5 : 0, fin: .035, fout: .32, from: thin ? f.rr(.2, .4) : f.rr(.03, .2), upto: .92, wind, turb: .2, vr: f.rr(-.12, .12), dens: thin ? .3 : 1, wear: .2, bias: .15 * r, hard });
};
// Keeps a list of places burning: { at: () => {x, y, z}, s: size, a, b: burns from .. to (s), tall: a narrow flame, bias: how far it is drawn in front of what it burns on }
export function burner(f, L, { rate = 1.05, ember = 8, reach = 6, glow = [3.6, 1.5, .4], up = 3.2, big = 3, wide = 1, ...so }) {
  let sm = 0, em = 0, lamp = null, root = null; for (const p of L) p.e = f.r(), p.m = f.r(); const some = () => { for (let i = 0; i < 9; i++) { const p = f.pick(L); if (p.k > 0 && p.q && f.r() * 1.3 < p.s * p.k) return p; } return L.find(p => p.k > 0 && p.q); };
  return {
    step(dt, t) {
      const q = .45 + .55 * f.q.rate, far = f.pxm < 7; let sum = 0, W = 0, X = 0, Y = 0, Z = 0;
      for (const p of L) {
        const u = (t - p.a) / (p.b - p.a); p.k = u < 0 || u > 1 ? 0 : Math.min(1, (t - p.a) / .9 + .15) * (1 - .72 * ss(.5, 1, u)); if (!p.k || far && p.s < .6) continue; const w = p.s * p.k; sum += w; p.e += dt * rate * q * f.rr(.6, 1.4);
        if (p.e > 1 || !p.q) { p.q = p.at(); if (p.e > 1) { p.e--; tongue(f, p.q, 2.4 * w * f.rr(.75, 1.25) * (far ? 1.35 : 1), p.tall && f.r() < .7, p.bias ? { bias: p.bias * 2.4 * w, top: p.top } : {}); } } const e = w * w * w * (p.low ? .2 : 1); W += e; X += p.q.x * e; Y += (p.q.y + .75 * w) * e; Z += p.q.z * e;
        if (!far && root && (p.m += dt * 1.6 * q) > 1) { p.m -= f.rr(.8, 1.2); const D = [root.x - p.q.x, 0, root.z - p.q.z]; soot(f, { x: p.q.x, y: p.q.y + 1.1 * w, z: p.q.z }, .32 * w + .06, { ...so, up: up * .7, big: .42 * big, life: [1.6, 3], a: .42, v: D.map(v => v * .55), thin: 1, hot: .5 }); } // small flames smoke thinly, and what they give is drawn into the column
      }
      if (W > .01) {
        const n = Math.min(1, sum / 2.6), e = root ? Math.min(1, dt * .9) : 1; root ||= { x: 0, y: 0, z: 0 }; root.x += (X / W - root.x) * e; root.y += (Y / W - root.y) * e; root.z += (Z / W - root.z) * e; const r = lim(.44 * Math.sqrt(sum) * wide, .2, 1.8) * (far ? 1.4 : 1) / Math.sqrt(q); // the column stands where most of it burns
        sm += dt * up / (Math.max(.5, r) * .62) * (far ? .6 : 1); while (sm > 1) { sm--; const g = Math.max(0, 1 - n * 2.6); soot(f, root, r, { ...so, up: up * (1 - .35 * g), big: big * (.6 + .4 * n) * (far ? 1.25 : 1), a: (so.a ?? .95) * (1 - .5 * g), c2: mix(so.c2 || GONE, [.24, .24, .25], g), thin: g > .6 }); } // the last flames smoke grey and thin
        em += far ? 0 : dt * ember * n * q; while (em > 1) { em--; const p = some(); if (p) f.p({ cell: 'ember', x: p.q.x + f.rr(-.4, .4) * p.s, y: p.q.y + p.s * f.rr(.3, 1.6), z: p.q.z + f.rr(-.4, .4) * p.s, v: [f.rr(-.5, .5), f.rr(1.4, 3.6), f.rr(-.5, .5)], s: f.rr(.025, .06), life: f.rr(.7, 2.2), h: [.97, .4], add: 1, wind: 1, drag: .4, turb: 1.3, fout: .6 }); }
      }
      lamp ||= f.light(0, -99, 0, reach + 3, glow, 1e9, { flick: .3, pow: 0 }); const g = Math.min(1.25, Math.sqrt(sum / 2)); lamp.c = glow.map(v => v * g); if (W > .01) { lamp.x = X / W; lamp.y = Y / W + .3; lamp.z = Z / W; }
      return sum;
    },
    end() { if (lamp) lamp.life = 0; }
  };
}
// a burning patch: one flame in the middle, smaller ones around it
const patch = (n, R, s, q) => (f, o) => {
  let cur = null, time = 0; const k = o.scale || 1, L = []; for (let i = 0; i < n; i++) { const a = i * 2.4 + f.r(), r = i ? R * k * f.rr(.55, 1) : 0, X = Math.cos(a) * r, Z = Math.sin(a) * r; L.push({ at: () => { const x = cur.x + X, z = cur.z + Z; return { x, y: Math.abs(cur.y - cur.gy) < .5 ? f.ground(x, z) : cur.y, z }; }, s: s * k * (i ? f.rr(.42, .72) : f.rr(.9, 1.05)), a: i * .12, b: 1e9, tall: i % 3 === 1, bias: i ? .9 : 1.3 }); }
  const B = burner(f, L, { ...q, big: q.big * k, reach: s * k * 4.5 + 2, c: o.color || BLACK }); return { step(p, dt) { cur = p; time += dt; B.step(dt, time); }, end: B.end };
};

export const FIRES = {
  fire_small: patch(2, .28, .42, { rate: 1.1, big: 1, up: 1.6, a: .5, ember: 3, life: [2.2, 3.6] }), fire_medium: patch(4, .75, .85, { big: 1.9, up: 2.4, a: .8, ember: 6, life: [3.2, 5.4] }), fire_big: patch(6, 1.55, 1.3, { big: 3.1, up: 3.2, a: .95, ember: 11, life: [4.5, 7.5] }),
  // A vehicle that burns out. p: its middle, p.d: where it looks. o.at(u, h, v): place on its hull in the world (metres forward, up, to the right), o.box: half length, half width, height, o.T: how long it burns, o.end: how long it smokes, o.soft: lorry or car, o.open: the turret is gone, o.ammo: cartridges go off in it
  hulk(f, o) {
    const [l, w, h] = o.box || [3.3, 1.7, 2.1], T = o.T || 34, end = o.end || T * 3, K = o.scale || 1, L = []; let cur = null, t = o.age || 0, sm = 0, turn = 0, pop = f.rr(2, 5);
    const place = (u, e, v) => () => { const r = o.at?.(u * l, e * h, v * w); if (r) return { x: r.x, y: r.y, z: r.z }; const d = cur.d, x = cur.x + d[0] * u * l - d[2] * v * w, z = cur.z + d[2] * u * l + d[0] * v * w; return { x, y: (cur.gy ?? cur.y) + e * h, z }; }, add = (u, e, v, s, a, b, more) => L.push({ at: place(u + f.rr(-.06, .06), e, v), s: s * K * f.rr(.85, 1.18), a: a * T, b: b * T, ...more }), low = (u, v, s, a, b) => { const q = place(u, 0, v); L.push({ at: () => { const r = q(); r.y = f.ground(r.x, r.z); return r; }, s: s * K * f.rr(.8, 1.2), a: a * T, b: b * T, bias: .7, low: 1 }); };
    if (o.soft) { // engine, cab, load, tyres, petrol running out
      add(.68, .62, 0, .85, 0, .95); add(.34, .95, .1, .72, .03, .62, { tall: 1 }); add(-.22, .74, .35, 1.0, 0, .85); add(-.62, .7, -.3, .95, .05, .72, { tall: 1 }); for (const s of [1, -1]) for (const u of [.6, -.55]) add(u, .12, s * 1.02, f.rr(.4, .6), f.rr(.02, .15), f.rr(.6, 1.2), { bias: .5 }); low(f.rr(-.4, .3), 1.5, .8, 0, .42); low(f.rr(-.5, .2), -1.5, .55, .02, .3);
    } else { // engine deck, turret ring or hatch, driver's hatch, rubber of the tracks, oil on the ground
      add(-.62, .70, .32, .92, 0, .98); add(-.74, .70, -.34, .78, .02, .8); add(-.38, .74, .05, .66, .04, .62); if (o.open) add(.02, .70, 0, 1.12, 0, .66, { tall: 1 }); else add(.02, 1.0, .2, .74, 0, .5, { tall: 1 }); add(.56, .68, -.14, .5, .08, .5);
      for (const s of [1, -1]) for (const u of [-.7, .05, .7]) if (f.r() < .75) add(u + f.rr(-.15, .15), .12, s * 1.05, f.rr(.3, .6), f.rr(0, .2), f.rr(.45, 1.12), { bias: .5 }); low(-.5, 1.6, .72, 0, .42); low(f.rr(-.2, .4), -1.55, .55, .02, .32);
    }
    add(-.6, .7, .1, .42, .88, 1.5); add(f.rr(-.7, .7), .12, 1.05, .28, .9, 1.5, { bias: .5 }); const B = burner(f, L, { rate: 1.1, big: 3.1 * K, up: 3.1, a: .96, life: [5.5, 9], ember: 9, reach: 5.5 + 1.5 * K }), deck = place(-.5, .75, 0), ring = place(.02, .85, 0);
    return { step(p, dt) {
      cur = p; t += dt; const heat = B.step(dt, t); if (heat < .16 && t > T * .5 && t < end) { // glowing shell: thin smoke out of every opening, less and less of it
        const k = 1 - ss(T * .9, end, t); sm += dt * (2.6 + 3.4 * k) * (.45 + .55 * f.q.rate); if (sm > 1) { sm--; soot(f, o.open || ++turn % 3 ? ring() : deck(), (.24 + .2 * k) * K, { big: (1.2 + 1.2 * k) * K, up: 1.5 + .9 * k, life: [3, 5.5], a: .16 + .34 * k, c: [.075, .074, .076], c2: [.25, .25, .26], hot: 0, wind: .85, thin: 1 }); }
      }
      if (o.ammo !== 0 && !o.soft && heat > .8 && (pop -= dt) < 0) { pop = f.rr(1.6, 6.5) * (1 + t / T); const q = (f.r() < .5 ? ring : deck)(); sparks(f, 3 + (f.r() * 7 | 0), { x: q.x, y: q.y + .2, z: q.z, v: [5, 15], life: [.25, .7], len: .5, s: .013, heat: [1.05, .5] }); f.p({ cell: n4(f, 'star'), x: q.x, y: q.y + .3, z: q.z, s: .45, life: .05, h: 1, add: 1, bias: 1.5 }); if (f.r() < .25) { const a = f.r() * 6.283, b = f.rr(.5, .95), r = Math.sqrt(1 - b * b), v = f.rr(8, 15); f.debris.add({ kind: 'crumb', x: q.x, y: q.y + .3, z: q.z, v: [Math.cos(a) * r * v, b * v, Math.sin(a) * r * v], size: [.05, .04, .04], c: mul(STEEL, .5), heat: 1, metal: true, life: 3, trail: f.trail({ soft: 1, w: [.03, .22], life: f.rr(.8, 1.5), c: WHITE, a: .5, gap: .35, tex: 2, wob: .4, rough: .5, heat: .9, heatLife: .06 }) }); } }
    }, end: B.end };
  },
  // A house or a tent that burns. o.width, length, height: its size. Flames stand on the roof and lick out of the openings, the smoke creeps up the walls
  fire_building(f, o) {
    const W = (o.width || 8) / 2, D = (o.length || 8) / 2, H = o.height || 5, S = o.scale || 1, L = []; let cur = null, t = 0; const at = (x, y, z) => () => ({ x: cur.x + x, y: cur.y + y, z: cur.z + z });
    for (let i = 0; i < 5; i++) L.push({ at: at(f.rr(-.7, .7) * W, H * f.rr(.8, .98), f.rr(-.7, .7) * D), s: f.rr(.8, 1.45) * S, a: i * .5, b: 1e9, tall: i % 2, bias: 1.8 }); for (let i = 0; i < 6; i++) { const n = [[1, 0], [0, 1], [-1, 0], [0, -1]][i & 3], u = f.rr(-.65, .65); L.push({ at: at(n[0] ? n[0] * (W + .08) : u * W, H * f.rr(.28, .5), n[1] ? n[1] * (D + .08) : u * D), s: f.rr(.5, .8) * S, a: .4 + i * .6, b: 1e9, bias: .35 }); }
    const B = burner(f, L, { rate: 1, big: 4.2 * S, up: 3.1, life: [6.5, 10.5], ember: 15, reach: 13 * S, glow: [5, 2.1, .6] }); return { step(p, dt) { cur = p; t += dt; B.step(dt, t); }, end: B.end };
  },
  // A machine that comes down burning and slowly enough to be looked at, a helicopter: the air of the fall tears the flames off its engine, the soot stays where it was born and lies along the way without gaps
  fire_fall(f, o) {
    const S = o.scale || 1, v = [0, 0, 0]; let l = null, fl = 0, so = 0, em = 0, L = null; return { step(p, dt) {
      if (p.y < -500) return; const n = [p.x, p.y, p.z], b = l || n, q = .45 + .55 * f.q.rate, far = f.pxm < 7; if (l && dt > 0) n.forEach((c, i) => { v[i] += (lim((c - l[i]) / dt, -90, 90) - v[i]) * Math.min(1, 10 * dt); }); l = n;
      const r = () => f.rr(-.45, .45) * S, on = () => { const u = f.r(); return { x: b[0] + (n[0] - b[0]) * u + r(), y: b[1] + (n[1] - b[1]) * u + .4 * r(), z: b[2] + (n[2] - b[2]) * u + r() }; };
      fl += dt * 15 * q * (far ? .5 : 1); while (fl > 1) { fl--; const H = f.rr(1.8, 3.3) * S * (far ? 1.4 : 1); tongue(f, on(), H, f.r() < .6, { life: f.rr(.4, .75), v: [v[0] * .8, v[1] * .55 + 1.4, v[2] * .8], drag: 1.1, h: [f.rr(1, 1.1), .92], fin: .08, bias: .5 * H + 1.2 * S }); }
      so += dt * lim(Math.hypot(...v) / (.6 * S), 8, 26) * q * (far ? .6 : 1); while (so > 1) { so--; const P = on(); P.y += .7 * S; soot(f, P, .8 * S * (far ? 1.3 : 1), { up: f.rr(1.8, 2.8), big: 2.6 * S, life: [3.4, 5.6], v: [v[0] * .3, 0, v[2] * .3], hot: .7 }); }
      em += far ? 0 : dt * 9 * q; while (em > 1) { em--; f.p({ cell: 'ember', ...on(), v: [v[0] * .5 + f.rr(-2, 2), f.rr(0, 4), v[2] * .5 + f.rr(-2, 2)], s: f.rr(.03, .06) * S, life: f.rr(.5, 1.5), h: [1, .4], add: 1, wind: 1, drag: .4, grav: 2, fout: .6 }); }
      L ||= f.light(p.x, p.y, p.z, 9 * S, [7, 2.9, .75], 1e9, { flick: .3, pow: 0 }); L.x = p.x; L.y = p.y; L.z = p.z;
    }, end() { if (L) L.life = 0; } };
  }
};
