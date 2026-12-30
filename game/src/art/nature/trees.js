// Broad-leaved trees: maple, oak, fruit tree, poplar, olive, birch, and the leafless winter form of all of them.
import { Plant, Skeleton, SLOT, TAU, add, sub, mul, dot, unit, len, dist, lerp3, mix, clamp, sstep, ball, bend, scatter, trunkLine, curveAt } from './grow.js';

// Crown described by its outline (height share -> radius share), slightly lopsided. Gives distance measures used for placing and shading.
class Crown {
  constructor(r, { base, top, R, prof, lop = .10 }) { this.b = base; this.t = top; this.R = R; this.f = prof; const a = r.range(0, TAU), b = r.range(0, TAU); this.k = z => 1 + lop * Math.sin(2 * z + a) + lop * .8 * Math.sin(3 * z + b); this.ox = 0; this.oz = 0; this.c = [0, mix(base, top, .47), 0]; }
  rad(y, az = 0) { const t = (y - this.b) / (this.t - this.b); return t <= 0 || t >= 1 ? 0 : this.R * curveAt(this.f, t) * this.k(az); }
  mid(y) { const u = clamp(y / this.t, 0, 1); return [this.ox * u, y, this.oz * u]; }
  // 0 in the middle, 1 at the surface (sideways or upwards, whichever is nearer)
  rho(p) { const m = this.mid(p[1]), dx = p[0] - m[0], dz = p[2] - m[2], h = Math.hypot(dx, dz), R = this.rad(p[1], Math.atan2(dz, dx)); if (R <= 0) return 1.2; const up = 1 - (this.t - p[1]) / (this.t - this.b) * 1.9; return Math.max(h / R, clamp(up, 0, 1)); }
  out(p) { const m = this.c; return unit([(p[0] - this.ox * .5) / this.R, (p[1] - m[1]) / ((this.t - this.b) * .55), (p[2] - this.oz * .5) / this.R]); }
  pick(r, lo, hi, tmin = 0.02, tmax = .97) { for (;;) { const y = mix(this.b, this.t, r.range(tmin, tmax)), a = r.range(0, TAU), R = this.rad(y, a); if (r() * this.R * 1.05 > R) continue; const f = Math.sqrt(mix(lo * lo, hi * hi, r())), m = this.mid(y); return [m[0] + Math.cos(a) * R * f, y, m[2] + Math.sin(a) * R * f]; } }
}
const PROF = {
  egg: [[0, .30], [.10, .66], [.25, .93], [.42, 1], [.60, .93], [.77, .73], [.90, .46], [1, .10]], round: [[0, .42], [.10, .76], [.28, .98], [.48, 1], [.68, .88], [.84, .62], [.95, .32], [1, .08]], broad: [[0, .52], [.10, .86], [.28, 1], [.50, .97], [.70, .82], [.86, .56], [.96, .28], [1, .08]],
  cone: [[0, .50], [.12, .90], [.28, 1], [.50, .80], [.72, .52], [.88, .28], [1, .06]], slim: [[0, .40], [.12, .74], [.30, .98], [.52, 1], [.74, .80], [.90, .48], [1, .10]], column: [[0, .55], [.08, .84], [.25, 1], [.55, .96], [.78, .72], [.92, .42], [1, .08]], umbrella: [[0, .30], [.14, .72], [.34, 1], [.58, .98], [.78, .78], [.92, .46], [1, .10]],
};

// Leafy tree. H height, base = where the crown begins, R crown radius, clumps = branch ends, per = sprays at each, s = spray width, thin = how open the lower crown is
export function leafy(seed, o) {
  const P = new Plant(seed), r = P.r, H = o.H * r.range(.96, 1.04), base = o.base * r.range(.92, 1.1), R = o.R * r.range(.95, 1.06), cr = new Crown(r, { base, top: H, R, prof: PROF[o.prof], lop: o.lop ?? .09 }), S = new Skeleton(r), bare = o.bare, thin = o.thin ?? .62;
  const fork = mix(base, H, o.fork ?? .34), tk = trunkLine(P, r, fork, o.r0, { lean: o.lean ?? .07, top: o.top ?? .56, k: o.nodes ?? 7, roots: o.roots ?? 5, wob: o.wob ?? .05 }), n0 = tk.pts.length; const tip = tk.pts[n0 - 1]; cr.ox = tip[0] * 1.15; cr.oz = tip[2] * 1.15; S.chain(tk.pts);
  // main limbs first, then every clump finds its way to them
  const ml = o.limbs ?? 5, a0 = r.range(0, TAU); for (let i = 0; i < ml; i++) { const a = a0 + (i + r.range(-.25, .25)) / ml * TAU, y = mix(base, H, r.range(.36, .62)), q = cr.rad(y, a) * r.range(.46, .64), m = cr.mid(y); S.reach([m[0] + Math.cos(a) * q, y, m[2] + Math.sin(a) * q], { rise: .5, from: 2, bow: .12 }); } S.reach([cr.ox, mix(base, H, .74), cr.oz], { rise: .8, from: n0 - 2 });
  const ht = y => (y - base) / (H - base), T = scatter(o.clumps, () => { if (bare) return cr.pick(r, .50, .90); for (;;) { const p = cr.pick(r, .58, .93), h = ht(p[1]); if (h > .45 || r() < 1 - thin * (1 - h / .45)) return p; } }), rc = o.rc; T.sort((a, b) => dist(a, tip) - dist(b, tip)); for (const t of T) S.reach(t, { rise: o.rise ?? .42, from: 2, bow: o.bow ?? .18 });
  if (bare) return leafless(P, S, cr, tk, o);
  S.emit(P, { tip: o.tip ?? .017, pow: .50, trunkTo: n0, stem: tk.rad });
  // large cards for the far view only: they grow to the size of the crown and close it
  const nc = o.core ?? 9; for (let i = 0; i < nc; i++) { const p = i ? cr.pick(r, .30, .50, .16, .84) : cr.mid(mix(base, H, .5)), d = cr.out(p); P.spray(p, d, d, o.s * 1.15, { ao: .5, slot: o.slot0 ?? 0, roll: r.range(0, TAU), max: clamp(R * (i ? 1.12 : 1.45) / (o.s * 1.15), 1.2, 6), core: true }); }
  for (const t of T) {
    const oc = cr.out(t), h0 = ht(t[1]), low = 1 - sstep(.05, .45, h0), k = Math.max(3, Math.round(o.per * r.range(.80, 1.20) * mix(1, .8, low))), slot = o.slots ? o.slots[r.int(0, o.slots.length - 1)] : 0, sq = mix(.86, .62, low), tone = r.range(.90, 1.06);
    for (let i = 0; i < k; i++) {
      let u = unit(add(unit(ball(r)), oc, .50)); u = [u[0], u[1] * sq + .10, u[2]]; const p = add(t, u, rc * r.range(.42, 1.0)), rho = cr.rho(p); if (rho > 1.20) { p[0] = mix(p[0], cr.ox, .10); p[2] = mix(p[2], cr.oz, .10); } const hh = sstep(-.05, .55, ht(p[1])); const ao = mix(.46, 1, sstep(.45, .98, rho)) * mix(.76, 1, hh) * mix(.74, 1.05, u[1] * .5 + .5) * tone, d = unit(add(mul(u, .6), cr.out(p), .75)), n = unit(add(add(mul(u, .75), cr.out(p), .70), [0, 1, 0], .16));
      P.spray(p, d, n, o.s * r.range(.82, 1.18), { ao: clamp(ao, .3, 1), slot, roll: r.range(-.7, .7) + (r() < .5 ? 0 : Math.PI), max: 3.2 });
    }
  }
  P.c = [cr.ox * .6, mix(base, H, .46), cr.oz * .6]; P.R = R; P.Ry = (H - base) * .56; P.H = H; return P.finish();
}
// The same tree in winter: more and finer branches, twig cards at the ends (the shader lays frost on their upper sides).
function leafless(P, S, cr, tk, o) {
  const r = P.r, n0 = tk.pts.length, H = cr.t, base = cr.b, ends = S.n.map((a, i) => i).filter(i => S.n[i].end); const extra = scatter(Math.round(o.clumps * (o.fine ?? .9)), () => cr.pick(r, .42, .98), 8); for (const t of extra) S.reach(t, { rise: .30, from: n0 - 2, bow: .10, step: .5 }); for (let i = 0; i < S.n.length; i++) if (S.n[i].end && !ends.includes(i)) ends.push(i);
  S.emit(P, { tip: o.tipB ?? .020, pow: .44, trunkTo: n0, stem: tk.rad });
  const card = (p, d, L, ao, slot) => P.stand(p, d, unit(add(cr.out(add(p, d, L * .5)), [0, 1, 0], .3)), L, L * r.range(.92, 1.1), { ao, slot, max: 1.9 });
  for (const e of ends) { const p = S.n[e].p, o1 = cr.out(p), rho = cr.rho(p); const d0 = unit(add(add(S.n[e].d, o1, .7), [0, 1, 0], .28)), ao = mix(.55, 1, sstep(.3, 1, rho)); const k = o.per2 ?? 3; for (let i = 0; i < k; i++) card(add(p, S.n[e].d, -.10), unit(add(d0, ball(r), i ? .85 : .15)), o.tw * r.range(.80, 1.15) * mix(1, .8, i / k), ao, i & 1); }
  // twigs along the branches, not only at their ends
  const mid = []; for (let i = n0; i < S.n.length; i++) if (!S.n[i].end && S.n[i].load <= 4) mid.push(i); const want = Math.min(mid.length, Math.round(ends.length * (o.along ?? 1.2))); for (let i = 0; i < want; i++) { const a = S.n[mid[Math.floor(i * mid.length / want)]], o1 = cr.out(a.p); card(a.p, unit(add(add(mul(a.d, .4), o1, .75), ball(r), .8)), o.tw * r.range(.62, .95), mix(.5, .95, sstep(.3, 1, cr.rho(a.p))), i & 1); }
  P.c = [cr.ox * .6, mix(base, H, .48), cr.oz * .6]; P.R = cr.R; P.Ry = (H - base) * .54; P.H = H; P.min = 14; return P.finish();
}
// Birch: slim stems, thin rising branches, curtains of hanging twigs.
export function birch(seed, o) {
  const P = new Plant(seed), r = P.r, H = o.H * r.range(.95, 1.05), stems = o.stems ?? 1, R = o.R * r.range(.94, 1.08), base = o.base, a1 = r.range(0, TAU); P.H = H; const cr = new Crown(r, { base, top: H, R, prof: PROF.slim, lop: .14 }); let left = 0;
  for (let s = 0; s < stems; s++) {
    const a = a1 + s * TAU / Math.max(2, stems), off = stems > 1 ? .32 : 0, h = H * (s ? r.range(.80, .93) : .96), S = new Skeleton(r), tk = trunkLine(P, r, h, o.r0 * (s ? .85 : 1), { lean: stems > 1 ? .20 : .07, top: .10, k: 12, roots: 4, flare: 1.4, x: Math.cos(a) * off, z: Math.sin(a) * off, dir: stems > 1 ? a : null, wob: .035 }), n0 = tk.pts.length; S.chain(tk.pts); const k = Math.round(o.clumps / stems), T = scatter(k, () => cr.pick(r, .40, .92, .06, .98)); T.sort((p, q) => q[1] - p[1]); for (const t of T) S.reach(add(t, [0, .25, 0]), { rise: .75, from: 3, bow: -.10, step: .6 }); S.emit(P, { tip: .014, pow: .42, trunkTo: n0, stem: tk.rad });
    const ends = S.n.filter(a => a.end); for (const e of ends) {
      const p = e.p, u = cr.out(p), rho = cr.rho(p), ht = sstep(0, .5, (p[1] - base) / (H - base)), ao = mix(.5, 1, sstep(.35, 1, rho)) * mix(.8, 1, ht); const n = unit(add(u, [0, 1, 0], .25)), side = unit([u[0] + r.range(-.4, .4), 0, u[2] + r.range(-.4, .4)]);
      if (o.bare) { P.stand(add(p, [0, .05, 0]), unit([side[0] * .75, r.range(-.1, .5), side[2] * .75]), n, r.range(1.1, 1.5), r.range(1.1, 1.4), { ao, slot: 1 }); for (let i = 0; i < (o.per2 ?? 2); i++) P.stand(add(p, ball(r), .3), [side[0] * r.range(.1, .4), -1, side[2] * r.range(.1, .4)], n, r.range(1.3, 2.3), r.range(1.2, 1.9), { ao: ao * .95, slot: 0, flip: true }); continue; }
      const m = o.per ?? 3, bareEnd = r() < (o.twigs ?? .30); for (let i = 0; i < m; i++) { const q = add(p, [r.range(-.55, .55), r.range(-.25, .45), r.range(-.55, .55)]), L = Math.min(q[1] - .4, r.range(1.15, 2.7)); P.stand(q, [side[0] * r.range(.05, .42), -1, side[2] * r.range(.05, .42)], unit(add(n, ball(r), .35)), L, L * r.range(.82, 1.2), { ao: ao * r.range(.86, 1.08), slot: bareEnd ? (i ? 2 : 0) : r() < .86 ? 0 : 2, flip: true, max: 1.8 }); }
      const nt = bareEnd ? 1 : ht > .35 ? (o.top ?? 3) : 1; for (let i = 0; i < nt; i++) { const d = unit(add(ball(r), u, .9)); P.spray(add(p, d, r.range(.15, .6)), d, unit(add(d, u, .8)), o.s * r.range(.75, 1.2), { ao: ao * mix(.85, 1.05, d[1] * .5 + .5), slot: 1, roll: r.range(-.6, .6), max: 3 }); }
    } left += ends.length;
  }
  if (!o.bare) for (let i = 0; i < 7; i++) { const p = i ? cr.pick(r, .25, .5, .2, .85) : cr.mid(mix(base, H, .5)), d = cr.out(p); P.spray(p, d, d, .9, { ao: .5, slot: 1, roll: r.range(0, TAU), max: clamp(R * 1.25 / .9, 1.2, 4), core: true }); }
  P.c = [0, mix(base, H, .5), 0]; P.R = R; P.Ry = (H - base) * .54; if (o.bare) P.min = 14; return P.finish();
}
// Dead tree: thick broken limbs, hardly any twigs.
export function dead(seed, o) {
  const P = new Plant(seed), r = P.r, H = o.H, S = new Skeleton(r), fork = H * r.range(.34, .5), tk = trunkLine(P, r, fork, o.r0, { lean: .12, top: .78, k: 6, roots: 6, wob: .09, flare: 1.7 }), n0 = tk.pts.length, tip = tk.pts[n0 - 1]; S.chain(tk.pts); const k = o.limbs ?? 7, a0 = r.range(0, TAU), T = []; for (let i = 0; i < k; i++) { const a = a0 + (i + r.range(-.3, .3)) / k * TAU * 1.6, y = mix(fork * .9, H, i / (k - 1)) * r.range(.92, 1.02), q = o.R * r.range(.35, 1) * mix(1, .35, i / (k - 1)); T.push([tip[0] + Math.cos(a) * q, y, tip[2] + Math.sin(a) * q]); }
  for (const t of T) S.reach(t, { rise: .9, from: 3, bow: .05, step: .7 }); const m = o.fine ?? 12; for (let i = 0; i < m; i++) { const t = T[i % k], v = ball(r); S.reach(add(t, [v[0] * 1.3, Math.abs(v[1]) * 1.1 - .2, v[2] * 1.3]), { rise: .3, from: n0, bow: .05, step: .6 }); } S.emit(P, { tip: .026, pow: .55, trunkTo: n0, stem: tk.rad });
  if (o.tw) for (const e of S.n.filter(a => a.end)) for (let i = 0; i < 2; i++) { const d = unit(add(add(e.d, ball(r), .7), [0, 1, 0], .2)); P.stand(add(e.p, e.d, -.1), d, unit(add(d, [0, 1, 0], .5)), o.tw * r.range(.7, 1.2), o.tw * r.range(.7, 1.1), { ao: .9, slot: i & 1 }); }
  P.c = [0, H * .6, 0]; P.R = o.R; P.Ry = H * .4; P.H = H; P.min = 8; return P.finish();
}
