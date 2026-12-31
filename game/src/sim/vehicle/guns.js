// Vehicle weapons: looking round, choosing targets, turning turrets, aiming ahead, firing, reloading, and the player's own hand on the gun.
// Mounts (turret, roof, bed) turn as a whole; every gun on them has its own target, but only the leading one steers. Anti-air guns belong to flak.js, howitzers and rocket launchers to artillery.js as soon as those modules are loaded.
//   v.tg = what the crew can see right now: [[id, distance, sight 0..1 (negative: behind the wall of a house), men close to it, own men close to it], ...], renewed every half second
//   v.fp = {x, y, z, b, w} = place to shoot at by order    v.skip[id] = tick until which a target is left alone because something is in the way
//   v.thx, thy, thK, thT = the biggest danger known: where, how big (0..4), when seen; the front plate is turned toward it
//   v.direct = {x, y, h, why, loadT, on, g, req} = the player aims himself: place under the mouse, why no shot can leave (load | range | line | low | ammo | moving | crew | null), seconds until loaded, 1 = barrel on target, number of the gun
// Reach against men is W.rangeMen (if the weapon has it), against vehicles and structures W.range.
import { clamp, sin, cos, atan2, sqrt, len, wrap, turn } from '../gmath.js';
import { Combat } from '../combat.js';
import { Infantry } from '../soldier.js';
import { MUZZLE } from './unit.js';
const DT = .05, G = 9.81, OUT = {}, S = {}, M = [1, 0, 2, 0, 1.8], LOW = -.17, HIGH = { shell: .36, cannon: 1.05, missile: .5, gun: 1.15 }; // how far down and up the barrels go
const MG = 2.4; // spread of the machine guns on vehicles, same unit as TUNE.acc of the infantry
const AIMS = { shell: 3, cannon: 1.8, gun: 1 }; // men are harder to find through the sight than vehicles: seconds until the first round x this
const SOLID = () => 0, HALF = () => .5; // for grid.bullet: a shell goes off at everything it touches, bullets only care about things that mostly stop them
// What a target is worth to a tank gun, an autocannon, a guided missile
const WORTH = { shell: { tank: 100, ifv: 92, aa: 86, art: 84, apc: 76, car: 56, util: 46, drone: 58 }, cannon: { tank: 30, ifv: 70, aa: 80, art: 96, apc: 94, car: 96, util: 80, drone: 90, heli: 62 }, missile: { tank: 100, ifv: 90, aa: 84, art: 80, apc: 66 } };
const DANGER = { tank: 3.2, ifv: 2, aa: 1.3, apc: .8, car: .5, art: .3, util: .1, drone: 1.5, heli: 1 };
// Does this man carry something that breaks tanks?
export const hunter = s => { const g = s.w[1]; return !!g && (g.W.kind === 'rocket' || g.W.kind === 'missile') && !g.W.air && g.mag + g.ammo > 0; };
const reach = (W, e) => e && !e.isVeh && !e.isStr && !e.isDrone ? W.rangeMen || W.range : W.range;

export const GUNS = {
  ours(g) { const k = g.W.kind; return !(g.W.air && this.w.air) && k !== 'lob' && k !== 'ballistic'; },
  // Who serves this mount? 0 = nobody, 1 = the right man, less = somebody who does it beside his own work. A roof gunner who is under fire ducks.
  hands(v, m) {
    const D = v.def, C = v.crew, n = C.length; if (!n || D.men < 2) return 0; let a = null, b = null; for (const s of C) if (s.seat === 1) a = s; else if (s.seat === 2) b = s; if (m.part === 'roof') { const s = D.men > 2 ? b || (a && !v.mounts[0].tgt ? a : null) : a; if (!s) return n === 1 && !v.way && this.w.tick - v.stopT > 40 ? .5 : 0; if (s.supp > .78) return 0; return s === a && D.men > 2 ? .8 : 1; }
    if (a) return 1 - .16 * Math.max(0, D.men - n); return n === 1 && !v.way && this.w.tick - v.stopT > 40 ? .55 : 0;
  },
  // Visits every soldier on foot within r of a place
  round(x, y, r, fn) { const w = this.w, I = w.inf, C = w.map.C, A = w.sol, i0 = clamp(((x - r) / 2.4) | 0, 0, C - 1), i1 = clamp(((x + r) / 2.4) | 0, 0, C - 1), j0 = clamp(((y - r) / 2.4) | 0, 0, C - 1), j1 = clamp(((y + r) / 2.4) | 0, 0, C - 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = I.head[j * C + i]; k >= 0; k = I.nxt[k]) { const s = A[k]; if (s && s.state < 2 && s.mode !== 2 && len(s.x - x, s.y - y) < r) fn(s); } },

  // How well the crew sees in a direction, 0..1: fully over the gun and ahead, badly behind. In closed vehicles the commander sweeps the rest of the horizon every twelve seconds, so somebody who comes from behind has a chance.
  eyes(v, a) { const m = v.mounts[0], g = m && m.part !== 'hull' ? v.dir + m.a : v.dir, p = Math.abs(wrap(a - g)), q = Math.abs(wrap(a - v.dir)); if (p < .55 || q < .75) return 1; if (p < 1.25 || q < 1.4) return .8; const c = v.def.cls2; if (v.hpSoft || !v.def.men || c === 'car' || c === 'util' && v.kind !== 'bridgelayer' || v.hatch > this.w.tick) return .7; return Math.abs(wrap(a - v.dir - (this.w.tick + v.id * 37) * .026)) < .42 ? .6 : .3; },

  // --- seeing ------------------------------------------------------------------------------------------------------
  lookout(v) {
    const w = this.w, t = w.tick, T = v.team, F = w.foes[T], L = v.tg, C = [], n0 = v.crew.length, R = v.def.sight * (w.map.time === 'dusk' ? .85 : 1) * (n0 < 2 && v.def.men > 1 ? .75 : 1), far = v.reach, z = v.h + v.box[2] - .12, ord = v.order?.id || v.order?.man || 0; L.length = 0; if (v.def.men && !n0) return;
    for (const e of F.sol) { if (e.mode === 2 || e.mode > 3) continue; const dx = e.x - v.x, dy = e.y - v.y; if (dx > 260 || dx < -260 || dy > 260 || dy < -260) continue; const d = sqrt(dx * dx + dy * dy), kn = e.seen[T] > t; if (d > (kn ? Math.max(R, far) : R)) continue; if (!kn && d > 9 && d > R * Infantry.show(w, e) * this.eyes(v, atan2(dy, dx))) continue; C.push([d * (hunter(e) ? .45 : 1) + (kn ? 0 : 3) - (e.id === ord ? 999 : 0), e, d]); }
    for (const e of F.veh) { if (e.empty && e.id !== ord) continue; const d = len(e.x - v.x, e.y - v.y); if (d > (e.seen[T] > t ? Math.max(R * 1.7, far * 1.2) * (e.leaf > 0 ? .5 + .5 * e.stealthK : 1) : R * 1.5 * (e.stealthK || 1) * (.45 + .55 * this.eyes(v, atan2(e.y - v.y, e.x - v.x))))) continue; C.push([d * .4 - 40 - (e.id === ord ? 999 : 0), e, d]); } // a covered vehicle that keeps quiet is lost again sooner
    if (far) { for (const e of F.air) if (e.isDrone) { const d = len(e.x - v.x, e.y - v.y); if (d < 125) C.push([d * .5, e, d]); } for (const e of F.str) if (!e.gone && (e.id === ord || e.crewed)) { const d = len(e.x - v.x, e.y - v.y); if (d < far) C.push([d + 40 - (e.id === ord ? 999 : 0), e, d]); } }
    C.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id); let K = t - v.thT > 200 ? 0 : v.thK * .97;
    for (let i = 0; i < C.length && i < 9; i++) {
      const [, e, d] = C[i], tz = e.isVeh ? e.h + e.box[2] * .8 : e.isStr ? e.z + 1.3 : e.isDrone ? e.h : e.h + Combat.top(e) * .92; let k = w.grid.sight(v.x, v.y, z, e.x + (e.lx || 0), e.y + (e.ly || 0), tz); if (k > .1 && w.combat.smoke.length) k *= w.combat.smokeBlock(v.x, v.y, e.x, e.y);
      if (k >= .12) { if (e.seen) w.inf.spot(e, T); } else if (e.mode === 1 && e.seen[T] > t && d < far) { const q = w.grid.sight(v.x, v.y, z, e.x, e.y, e.h + 1.2, e.b); if (q < .3) continue; k = -q; } else if (e.id !== ord) continue; else k = 0; let n = 0, own = 0; if (!e.isDrone) this.round(e.x, e.y, 8.5, s => { if (s.team === T) own++; else if (s.state === 0 && s.seen[T] > t && len(s.x - e.x, s.y - e.y) < 5) n++; }); L.push([e.id, d, k, n, own]);
      if (k > 0 && e.kind !== 'recon') { v.contact = t; const g = e.isVeh ? DANGER[e.def.cls2] || 0 : e.isDrone || e.isStr ? 0 : hunter(e) ? e.w[1].W.kind === 'missile' ? 3.4 : d < 125 ? 2.6 : .6 : .25, q = g * (1.25 - d / 330); if (q > K) { K = q; v.thx = e.x; v.thy = e.y; v.thK = q; v.thT = t; } } }
  },
  // --- choosing ----------------------------------------------------------------------------------------------------
  worth(v, g, e, q) {
    const W = g.W, d = q[1], k = q[2], t = this.w.tick, left = g.mag + g.ammo, ord = v.order && (v.order.id === e.id || v.order.man === e.id); if (left <= 0 || d > reach(W, e) * 1.01 || d < (W.min || 0) || k === 0 && !ord) return 0; const c = e.isVeh ? e.def.cls2 : ''; if (c === 'heli' && !(e.low || d < W.range * .6)) return 0;
    if (W.kind === 'missile') { if (!c || k < .3 && k !== 0) return 0; return WORTH.missile[c] || (ord ? 30 : 0); }
    if (W.kind === 'shell') { if (e.isDrone || c === 'heli') return 0; if (c) return (WORTH.shell[c] || 40) * (q[4] && d < 40 ? .5 : 1); if (q[4]) return 0; if (e.isStr) return left > 12 ? 46 : 0; if (left <= 10 && !ord) return 0; return (hunter(e) ? 58 : 14) + 7.5 * Math.min(5, q[3]) + (e.mode === 1 ? 14 : 0) - (e.inT ? 12 : 0); } // a lone rifleman is work for the machine gun
    if (W.kind === 'cannon') { if (e.isDrone) return d < 90 ? e.kind === 'recon' ? 30 : 42 : 0; if (c) { const f = c === 'tank' || c === 'ifv' ? this.face(e, v.x, v.y) : 1; return (WORTH.cannon[c] || 60) * (c === 'tank' ? f ? 1.9 : 1 : f ? 1.1 : .9); } if (q[4] > 1) return 0; if (e.isStr) return 40; return (hunter(e) ? 84 : 48) + 5 * Math.min(6, q[3]) - (e.inT ? 8 : 0); }
    if (e.isDrone) return d < W.range * .6 ? e.kind === 'recon' ? 36 : 88 : 0; if (k < .12) return 0; if (c) return e.soft || e.hpSoft ? 46 + 20 * (e.soft || 0) : W.pen > 1.5 && (c === 'car' || c === 'apc' || c === 'drone' || c === 'heli') ? 40 : 0; if (e.isStr) return 0; return 62 + (hunter(e) ? 24 : 0) + (d < 45 ? 14 : 0) + 2 * Math.min(6, q[3]);
  },
  choose(v, m) {
    const w = this.w, t = w.tick, still = v.hold && t - v.hitT > 80, o = v.order, own = o && (o.t === 'attack' || o.t === 'assault') ? o.b !== undefined ? o.man || 0 : o.id || 0 : 0; if (v.direct && m === v.mounts[0]) { for (const i of m.g) { v.guns[i].tgt = 0; v.guns[i].val = 0; } return; } let lead = null; for (const i of m.g) {
      const g = v.guns[i]; if (!this.ours(g)) continue; let b = null, bs = 20; if (!(g.busy > t)) for (const q of v.tg) { const e = w.byId.get(q[0]); if (!e || e.dead || e.gone || e.state || v.skip[e.id] > t || still && e.id !== own) continue; let s = this.worth(v, g, e, q); if (s <= 0) continue; s *= clamp(1.15 - q[1] / g.W.range * .45, .45, 1.1) * (.6 + .4 * Math.min(1, Math.abs(q[2]))); if (e.id === g.tgt) s *= 1.22; if (e.id === v.hitBy && t - v.hitT < 160) s *= 1.35; const a = Math.abs(wrap(atan2(e.y - v.y, e.x - v.x) - v.dir - (lead ? lead.aa : m.a))); s -= lead && g.W.kind === 'gun' ? Math.min(30, a * 90) : a * 6 / m.tr; if (e.id === own) s += 1000; if (s > bs) { bs = s; b = e; } }
      const id = b ? b.id : 0; if (id !== g.tgt && !(g.burst > 0 && g.tgt && id)) { g.tgt = id; g.lock = 0; g.miss = 0; g.hi = 0; if (id) g.aimT = w.rng.range(.35, .8) * (b.isVeh || b.isDrone ? 1 : AIMS[g.W.kind] || 1) * (1 - .1 * v.rank) * (Math.abs(v.spd) > 1 ? 1.4 : 1); } g.val = b ? bs : 0; if (b && !lead && g.W.kind !== 'gun' && (g.rl < 2.6 || g.W.kind === 'cannon')) { lead = g; g.aa = wrap(atan2(b.y - v.y, b.x - v.x) - v.dir); }
      if (b && g.W.kind === 'missile' && g.mag > 0 && !(g.rl > 0) && Math.abs(v.spd) > .25 && t > v.pauseT + 240 && o?.t !== 'retreat' && !v.way?.rev) v.pauseT = t + 56; // stop for the launch
    }
  },

  // --- every tick --------------------------------------------------------------------------------------------------
  shootAll(v) { const t = this.w.tick, p = v.guns.length ? 10 : 20; if ((t + v.id * 3) % p === 0) { this.lookout(v); for (const m of v.mounts) this.choose(v, m); if (t % 400 < p) for (const id in v.skip) if (v.skip[id] < t) delete v.skip[id]; } for (const m of v.mounts) this.turret(v, m); },
  feed(v, g, h) { const W = g.W, n = v.def.men - v.crew.length; if (g.cd > 0) g.cd -= DT; if (g.rec > 0) g.rec = Math.max(0, g.rec - DT * (W.kind === 'shell' ? 1.6 : 7)); if (g.fly?.gone) { if (g.fly.run < g.fly.D0 - 7) g.miss++; else g.miss = 0; g.fly = null; } if (g.rl > 0) { if (h) g.rl -= DT * (W.mag === 1 ? 1 / (1 + .3 * Math.max(0, n)) : 1) * (1 + .05 * v.rank); if (g.rl <= 0) { g.rl = 0; const k = Math.min(W.mag || 1, g.ammo); g.mag = k; g.ammo -= k; } } else if (g.mag <= 0 && g.ammo > 0 && h) { g.rl = W.reload; g.burst = 0; this.w.ev.push({ t: 'reload', id: v.id, w: W.id, T: W.reload }); } },
  turret(v, m) {
    const w = this.w, t = w.tick, h = this.hands(v, m); let any = 0, L = null, bv = 0; for (const i of m.g) { const g = v.guns[i]; if (!this.ours(g)) continue; any = 1; this.feed(v, g, h); if (!h || !g.tgt && !(v.fp && this.fits(v, g))) continue; let k = g.tgt ? g.val : 60; if (g.rl > 2.6 || g.mag + g.ammo <= 0) k *= .25; if (k > bv) { bv = k; L = g; } } if (!any) return; if (v.direct && m === v.mounts[0]) { this.byHand(v, m, h); return; } m.tgt = L ? L.tgt : 0; if (m.part === 'roof' && L && h) v.hatch = t + 100;
    let a = null, e = 0; if (L && this.solve(v, m, L)) { a = wrap(S.a - v.dir); e = S.e; } else if (h && t - v.thT < 240 && v.thK > .4) a = wrap(atan2(v.thy - v.y, v.thx - v.x) - v.dir); else if (t - v.lastShot > 90) a = 0; if (a !== null && h) this.swing(v, m, a, e, h * (L ? 1 : .4));
    for (const i of m.g) { const g = v.guns[i]; g.a = m.a; g.e = m.e; if (!this.ours(g)) continue; if (h && (g.tgt || v.fp && this.fits(v, g))) this.fire(v, m, g, i, h); else g.burst = 0; }
  },
  swing(v, m, a, e, k) { m.a = turn(m.a, a, m.tr * DT * k); m.e += clamp(clamp(e, LOW, 1.15) - m.e, -.8 * DT, .8 * DT); },
  // May this gun shoot at the place that was ordered?
  fits(v, g) { const f = v.fp, W = g.W, d = len(f.x - v.x, f.y - v.y); return d < W.range && d > (W.min || 0) && (f.w ? f.w === W.id || f.w === W.kind : f.b === undefined ? W.kind === this.best(v) : W.kind !== 'missile'); },
  // The heaviest kind of gun that still has something to fire: it does the shelling, the others keep to their own targets
  best(v) { let k = ''; for (const g of v.guns) if (this.ours(g) && g.mag + g.ammo > 0 && g.W.kind !== 'missile') { if (g.W.kind === 'shell') return 'shell'; if (g.W.kind === 'cannon' || !k) k = g.W.kind; } return k; },
  // Pivot of a gun in the world: S.px, py, pz. Roof guns ride on the turret.
  pivot(v, m, g) { const p = MUZZLE[v.kind]?.[g.name] || M; let f = p[0], r = p[1]; if (m.part === 'roof' && v.mounts[0].part === 'turret') { const a = v.mounts[0].a, c = cos(a), s = sin(a), F = f; f = F * c - r * s; r = F * s + r * c; } S.px = v.x + v.c * f - v.s * r; S.py = v.y + v.s * f + v.c * r; S.pz = v.h + p[4]; return p; },
  // Aims higher by the drop on the way, added up tick by tick just as combat.js does it.
  // Fills S for a gun that shall hit the point x, y, z: muzzle x y z, target tx ty tz, distance d, angle a (absolute), elevation e
  lay(v, m, g, x, y, z, e = null) { const W = g.W, p = this.pivot(v, m, g), dx = x - S.px, dy = y - S.py, D = sqrt(dx * dx + dy * dy) || .1; S.z0 = z; if (W.kind === 'shell' || W.kind === 'cannon') { const q = Math.max(0, D - p[2]) / W.v; z += G * .25 * q * Math.max(0, q - DT); } const a = v.dir + m.a, ce = cos(m.e), f = D < p[2] + 1.5 ? 1 : p[2]; S.x = S.px + cos(a) * f * ce - sin(a) * p[3]; S.y = S.py + sin(a) * f * ce + cos(a) * p[3]; S.z = S.pz + sin(m.e) * f; S.tx = x; S.ty = y; S.tz = z; S.d = D; S.a = atan2(dy, dx); S.e = atan2(z - S.pz, D); S.ent = e; return true; },
  // Where to point gun g at its target or the ordered place. False = nothing to shoot at.
  solve(v, m, g) {
    const w = this.w, W = g.W; let x, y, z, e = null; if (g.tgt) {
      e = w.byId.get(g.tgt); if (!e || e.dead || e.gone || e.state || e.captive || e.team === v.team || e.mode === 2) { g.tgt = 0; g.val = 0; g.burst = 0; return false; } const d = len(e.x - v.x, e.y - v.y), T = W.kind === 'gun' || W.kind === 'missile' ? 0 : d / W.v; x = e.x + (e.lx || 0); y = e.y + (e.ly || 0); if (e.isVeh || e.isDrone) { x += (e.vx || 0) * T; y += (e.vy || 0) * T; } else if (!e.isStr && e.spd > .4) { x += cos(e.dir) * e.spd * T; y += sin(e.dir) * e.spd * T; }
      if (e.isVeh) z = e.h + e.box[2] * (g.hi ? .82 : .5); else if (e.isDrone) z = e.h; else if (e.isStr) { const q = e.mark(v.x, v.y, g.hi, sin(w.tick * .011 + v.id * 1.7)); if (q) [x, y, z] = q; else z = e.z + .9; } else if (e.mode === 1) z = e.h + 1.25; else if (W.kind === 'gun') z = e.h + Combat.top(e) * (e.up && (e.cover || e.post) ? .88 : e.stance === 2 ? .5 : .66); else z = e.inT ? w.map.hAt(e.x, e.y) + (g.hi ? .45 : .1) : e.h + (W.kind === 'shell' ? g.hi ? Combat.top(e) * .9 : .04 : Combat.top(e) * (g.hi ? .9 : .5)); } // high explosive goes to the feet, over a bump in the ground at the chest
    else if (v.fp) { x = v.fp.x; y = v.fp.y; z = v.fp.z; if (W.kind === 'gun') { x += sin(w.tick * .021 + v.id) * 2.4; y += cos(w.tick * .017 + v.id) * 2.4; } } else return false;
    return this.lay(v, m, g, x, y, z, e);
  },
  // Is the line from the turret to the target free? 0 yes, 1 something solid, 2 our own people. Uses S; b = house that is the target itself
  blocked(v, g, b = -1) {
    const w = this.w, W = g.W, e = S.ent, heavy = W.kind !== 'gun', dx = S.tx - S.px, dy = S.ty - S.py, dz = S.tz - S.pz, L = sqrt(dx * dx + dy * dy + dz * dz) || 1, ux = dx / L, uy = dy / L, uz = dz / L, face = e?.isStr ? e.ray(S.px, S.py, S.pz, ux, uy, uz, L + 1) : -1, slack = e?.isVeh ? e.rad + .4 : e?.isStr ? face < 0 ? e.hx + 1.5 : L - face + 1.5 : W.kind === 'shell' ? 2.6 : 1.2; if (W.guided === 'top') return 0; const r = w.grid.bullet(S.px, S.py, S.pz, ux, uy, uz, L, heavy ? SOLID : HALF, OUT, 3.2, 0); let hd = L; if (r.hit !== 'none' && r.d < L - slack && !(r.hit === 'wall' && (e?.mode === 1 && r.bld === e.b || b >= 0 && r.bld === b))) return 1; if (r.hit !== 'none') hd = Math.min(hd, r.d);
    for (const o of w.veh) { if (o === v || o.dead || o.team !== v.team || Math.abs(o.x - S.px) > L + 9 || Math.abs(o.y - S.py) > L + 9) continue; const q = w.combat.hitBox(S.px, S.py, S.pz, ux, uy, uz, o); if (q >= 0 && q < hd) return 2; } for (const t of w.str) if (!t.gone && t !== e && t.ray && Math.abs(t.x - S.px) < L + 20 && Math.abs(t.y - S.py) < L + 20) { const q = t.ray(S.px, S.py, S.pz, ux, uy, uz, hd); if (q >= 0 && q < L - slack) return 1; }
    if (W.kind === 'gun' || W.kind === 'cannon') for (const s of w.sol) { if (s.team !== v.team || s.state > 1 || s.mode === 2) continue; const ox = s.x - S.px, oy = s.y - S.py, u = ox * ux + oy * uy; if (u < 3 || u > hd) continue; const q = Math.abs(-ox * uy + oy * ux), zz = S.pz + uz * u; if (q < .5 && zz < s.h + Combat.top(s) + .15 && zz > s.h - .2) return 2; } if (W.blast && W.kind !== 'missile' && !v.direct) { let n = 0; const R = W.kind === 'shell' ? 6.5 : 2.2; if (!(e?.isVeh && R < 3)) this.round(S.tx, S.ty, R, s => { if (s.team === v.team) n++; }); if (n) return 2; } return 0;
  },
  // Own vehicles or own men in a line of fire, a little to its left and right too? For guns that do not aim through solve(): flak.js
  ownLine(v, x, y, z, tx, ty, tz) {
    const w = this.w, L = len(tx - x, ty - y) || 1, a = atan2(ty - y, tx - x), k = (tz - z) / L, n = 1 / sqrt(1 + k * k), ux = cos(a), uy = sin(a); for (const o of w.veh) { if (o === v || o.dead || o.away || o.team !== v.team || Math.abs(o.x - x) > L + 9 || Math.abs(o.y - y) > L + 9) continue; for (const e of [0, .014, -.014]) { const q = w.combat.hitBox(x, y, z, cos(a + e) * n, sin(a + e) * n, k * n, o); if (q >= 0 && q < L) return true; } }
    for (const s of w.sol) { if (s.team !== v.team || s.state > 1 || s.mode === 2) continue; const ox = s.x - x, oy = s.y - y, u = ox * ux + oy * uy, h = z + k * u; if (u > 3 && u < L && Math.abs(oy * ux - ox * uy) < .5 + u * .014 && h < s.h + Combat.top(s) + .3 && h > s.h - .3) return true; } return false;
  },
  // Could gun g hit the point x, y, z from where the vehicle stands?
  freeLine(v, g, m, x, y, z, e, b = -1) { this.lay(v, m, g, x, y, z, e); return S.e < (HIGH[g.W.kind] || 1) && S.e > LOW - .03 && !this.blocked(v, g, b ?? -1); },
  // Spread in mil. Machine guns have a scale of their own (MG): they are mounted and have a sight, so that tuning the firefights of the infantry (TUNE.acc) does not change what a tank can do; autocannon spray a little when they shoot at men.
  aim(v, W, h, e = null) { const u = W.kind === 'gun' ? MG : W.kind === 'cannon' && e && !e.isVeh && !e.isDrone ? 1.5 : 1, m = clamp(Math.abs(v.spd) / 4, 0, 1) + (v.steer && Math.abs(v.spd) < .3 && v.nk === 1 ? .25 : 0); return W.acc * u * (1 + m * (W.kind === 'shell' ? v.kind === 't72' ? 1.7 : .7 : 1)) * (1 - .08 * v.rank) * (1.45 - .45 * h); },
  flash(v, g, i, x) { this.shedFire(v, g.W); this.w.ev.push({ t: 'vfire', id: v.id, g: i, w: g.W.id, x: S.x, y: S.y, z: S.z, a: v.dir + g.a, e: g.e, ...x }); v.lastShot = this.w.tick; },
  giveUp(v, g, T) { const t = this.w.tick; g.miss = 0; g.hi = 0; v.blkShot = t; v.blkId = g.tgt; if (g.tgt) { v.skip[g.tgt] = t + T; g.tgt = 0; g.val = 0; } },
  fire(v, m, g, i, h) {
    const w = this.w, t = w.tick, W = g.W, R = w.rng, o = v.order; if (g.rl > 0 || g.mag <= 0) { g.burst = 0; return; } if (!this.solve(v, m, g)) return; const er = Math.abs(wrap(S.a - v.dir - m.a)), ee = Math.abs(S.e - m.e), tol = W.kind === 'gun' ? .05 : W.kind === 'missile' ? .14 : clamp(1.1 / S.d, .008, .04); if (S.e > (HIGH[W.kind] || 1) || S.e < LOW - .04) { if (g.burst <= 0) this.giveUp(v, g, 80); return; } // too high or too low for the barrel
    if (g.burst > 0 ? er > .15 : er > tol || ee > .06) { if (g.burst > 0) { g.burst = 0; g.cd = .3; } g.lock = Math.max(0, g.lock - DT); return; } if (g.aimT > 0) { g.aimT -= DT * h; return; } if (g.burst <= 0 && g.cd > 0) return;
    if (W.kind === 'missile') { if (Math.abs(v.spd) > .3) return; const p = g.last; if (p && !p.gone && g.lastId === g.tgt) return; g.lock += DT; if (g.lock < W.lock) return; g.lock = 0; }
    if (g.burst <= 0) { // before every shell and every burst: is there something in the way?
      const hb = v.fp?.b ?? -1; let b = S.d > reach(W, S.ent) * 1.03 ? 1 : this.blocked(v, g, hb); if (b === 1 && S.ent && !g.hi) { g.hi = 1; this.solve(v, m, g); b = this.blocked(v, g, hb); if (b) g.hi = 0; } if (b) { g.cd = .45; if (++g.miss > 1) this.giveUp(v, g, b === 2 ? 50 : 120); return; } if (W.kind !== 'missile' && g.miss > 1) { this.giveUp(v, g, 120); return; } }
    if ((o?.t === 'shell' || o?.b !== undefined) && g.burst <= 0 && W.kind === this.best(v)) o.k = (o.k || 0) + (W.kind === 'shell' ? 1 : .34); this.loose(v, m, g, i, h); void R;
  },
  // One tank shell. Its path is so flat that the usual scatter in height would throw it ten metres too far or too short when it is meant for the ground: there it is limited to 2 m (a place) or 3.5 m (men).
  shell(W, sp, sh, tgt) { const w = this.w, R = w.rng, e = S.ent, dx = S.tx - S.x, dy = S.ty - S.y, D = sqrt(dx * dx + dy * dy) || 1, a = atan2(dy, dx) + R.gauss() * sp * .001; let q = sp * .0006; if (!e || !e.isVeh && !e.isStr) q = Math.min(q, (e ? 3.5 : 2) * Math.max(.004, (S.z - S.z0) / D + G * .25 * D / (W.v * W.v)) / D); const k = (S.tz - S.z) / D + clamp(R.gauss(), -1.9, 1.9) * q, n = 1 / sqrt(1 + k * k); return w.combat.launch({ k: 'dir', W, x: S.x, y: S.y, z: S.z, dx: cos(a) * n, dy: sin(a) * n, dz: k * n, v: W.v, sh, max: W.range * 1.35, tgt, near: 2.5, tx: S.tx, ty: S.ty, tz: S.tz }); },
  // Lets go: one shell or missile, or the next rounds of a burst
  loose(v, m, g, i, h) {
    const w = this.w, W = g.W, R = w.rng, sp = this.aim(v, W, h, S.ent), sh = w.src(v); if (W.kind === 'shell') { const p = this.shell(W, sp, sh, g.tgt); p.D0 = S.d; g.fly = p; g.mag--; g.rec = 1; g.cd = R.range(W.pause[0], W.pause[1]); this.flash(v, g, i, {}); return; }
    if (W.kind === 'missile') { const a = v.dir + m.a, p = w.combat.launch({ k: 'mis', W, x: S.x, y: S.y, z: S.z, dx: cos(a) * .98, dy: sin(a) * .98, dz: W.guided === 'top' ? .55 : .1, v: W.v * .35, sh, tgt: g.tgt, tx: S.tx, ty: S.ty, tz: S.tz, max: W.range * 1.5, near: 4 }); g.last = p; g.lastId = g.tgt; g.mag--; g.rec = 1; g.cd = R.range(W.pause[0], W.pause[1]); this.flash(v, g, i, { back: 1 }); return; }
    if (g.burst <= 0) { g.burst = R.int(W.burst[0], W.burst[1]) + (W.kind === 'gun' && S.d < 40 ? 4 : 0); g.shotT = 0; if (W.kind === 'gun') this.flash(v, g, i, {}); } g.shotT -= DT; let n = 0; while (g.shotT <= 0 && g.burst > 0 && g.mag > 0 && n < 4) { n++; g.shotT += 60 / W.rpm; g.burst--; g.mag--; g.rec = W.kind === 'gun' ? .5 : 1; if (W.kind === 'cannon') { w.combat.fireAt(W, S.x, S.y, S.z, S.tx, S.ty, S.tz, sp, sh, { k: 'dir', near: 2.5, tgt: g.tgt }); this.flash(v, g, i, {}); } else w.combat.shot(W, S.x, S.y, S.z, S.tx, S.ty, S.tz, sp, sh, S.ent, 2.5); }
    if (n) v.lastShot = w.tick; if (g.burst <= 0) g.cd = R.range(W.pause[0], W.pause[1]) * (S.d < 40 ? .6 : 1);
  },

  // --- the player's own hand on the gun ----------------------------------------------------------------------------
  // The turret follows the mouse as fast as it can; a click fires as soon as the barrel is there, or says why not.
  byHand(v, m, h) {
    const w = this.w, t = w.tick, D = v.direct, L = m.g.filter(i => this.ours(v.guns[i])), rank = i => ({ shell: 0, cannon: 1, gun: 2, missile: 3 })[v.guns[i].W.kind]; L.sort((a, b) => rank(a) - rank(b) || a - b); const Q = D.req, i = L[Math.min(Q ? Q.sec : D.sec || 0, L.length - 1)], g = v.guns[i], W = g.W; for (const k of m.g) { const u = v.guns[k]; u.tgt = 0; u.a = m.a; u.e = m.e; if (u !== g) u.burst = 0; } m.tgt = 0;
    this.lay(v, m, g, D.x, D.y, D.h); if (h) this.swing(v, m, wrap(S.a - v.dir), S.e, h); for (const k of m.g) { v.guns[k].a = m.a; v.guns[k].e = m.e; } if ((t + v.id) % 4 === 0 || D.bl === undefined) { D.bl = this.blocked(v, g) === 1 ? 1 : 0; this.lay(v, m, g, D.x, D.y, D.h); } const er = Math.abs(wrap(S.a - v.dir - m.a)), ee = Math.abs(S.e - m.e);
    D.g = i; D.loadT = g.rl > 0 ? g.rl : 0; D.on = er < Math.max(.012, .8 / S.d) && ee < .05 ? 1 : 0; const why = !h ? 'crew' : g.mag <= 0 && g.ammo <= 0 && !(g.rl > 0) ? 'ammo' : S.d > W.range * 1.01 || S.d < (W.min || 0) ? 'range' : S.e > (HIGH[W.kind] || 1) || S.e < LOW ? 'low' : D.bl ? 'line' : W.kind === 'missile' && Math.abs(v.spd) > .3 ? 'moving' : g.rl > 0 || g.mag <= 0 ? 'load' : null; D.why = why;
    if (g.last && !g.last.gone && g.last.hand) { g.last.tx = D.x; g.last.ty = D.y; g.last.tz = D.h; } if (!Q) { g.burst = 0; return; } if (g.burst > 0) { if (er < .2 && !why) this.loose(v, m, g, i, h); else g.burst = 0; if (g.burst <= 0) D.req = null; return; } if (why && !(why === 'load' && g.rl < .3)) { D.req = null; w.ev.push({ t: 'nofire', id: v.id, why, loadT: D.loadT }); return; } if (why) return; if (!D.on) { if (t - Q.t > 90) D.req = null; return; }
    g.cd = 0; this.loose(v, m, g, i, h); if (W.kind === 'missile') { g.last.hand = 1; for (const e of w.foes[v.team].veh) if (this.inHull(e, D.x, D.y, 1)) { g.last.tgt = e.id; g.last.hand = 0; } } if (g.burst <= 0) D.req = null;
  },
  directCmds(w) {
    const get = c => { const v = w.byId.get(c.id ?? c.ids?.[0]), P = w.players[c.p]; return v?.isVeh && !v.dead && !v.empty && !v.auto && P && P.team === v.team && (v.pl === c.p || w.players[v.pl].share) ? v : null; }, num = (a, b) => Number.isFinite(a) ? a : b;
    w.cmds.direct = (w, c) => { const v = get(c), T = w.vehicles; if (!v) return; if (!c.on) { v.direct = null; return; } const m = v.mounts[0]; if (!m || !m.g.some(i => T.ours(v.guns[i]))) { w.ev.push({ t: 'nofire', id: v.id, why: 'nogun' }); return; } const a = v.dir + m.a, x = v.x + cos(a) * 40, y = v.y + sin(a) * 40; v.direct = { x: num(c.x, x), y: num(c.y, y), h: num(c.h, w.map.hAt(clamp(x, 0, w.map.size), clamp(y, 0, w.map.size))), why: null, loadT: 0, on: 0, g: m.g[0], req: null, sec: 0 }; v.fp = null; for (const i of m.g) { v.guns[i].tgt = 0; v.guns[i].burst = 0; } };
    w.cmds.aim = (w, c) => { const v = get(c), D = v?.direct; if (!D) return; D.x = clamp(num(c.x, D.x), 0, w.map.size); D.y = clamp(num(c.y, D.y), 0, w.map.size); D.h = num(c.h, w.floorAt(D.x, D.y)); if (c.sec !== undefined) D.sec = c.sec | 0; };
    w.cmds.fire = (w, c) => { const v = get(c), D = v?.direct; if (!D) return; w.cmds.aim(w, c); D.req = { sec: c.sec | 0, t: w.tick }; };
  },
  // A place close by from where the target can be hit: [x, y] or null
  vantage(v, x, y, z, g) {
    const w = this.w, W = g?.W, p = MUZZLE[v.kind]?.[g?.name] || M, a = atan2(y - v.y, x - v.x), D = len(x - v.x, y - v.y); for (const [f, s] of [[5, 0], [0, 6], [0, -6], [9, 4], [9, -4], [-6, 0], [4, 11], [4, -11], [16, 0], [14, 14], [14, -14], [26, 0], [0, 20], [0, -20], [20, 26], [20, -26], [34, 10], [34, -10]]) { if (f > D - 14) continue; const nx = v.x + cos(a) * f - sin(a) * s, ny = v.y + sin(a) * f + cos(a) * s, q = w.grid.idx(nx, ny); if (q < 0 || w.nav.clr[v.nk][q] < 5 || !w.nav.clearLine(v.x, v.y, nx, ny, v.nk)) continue; const pz = w.map.hAt(nx, ny) + p[4], dx = x - nx, dy = y - ny, dz = z - pz, L = sqrt(dx * dx + dy * dy + dz * dz) || 1; if (W && len(dx, dy) > W.range * .98) continue; const r = w.grid.bullet(nx, ny, pz, dx / L, dy / L, dz / L, L, SOLID, OUT, 3.2, 0); if (r.hit === 'none' || r.d > L - 3) return [nx, ny]; } return null;
  },
};
