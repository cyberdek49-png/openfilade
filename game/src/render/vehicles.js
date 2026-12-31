// Draws everything with an engine: vehicles, helicopters, jets, drones, and single models such as parachutes, crates and shells in the air.
// Every part of a model is one instanced batch. Parts hang on each other (hull > turret > gun); how each one moves is written in `move()`.
//   const L = new VehicleLayer(gfx, bank, { map, theme }); await L.preload(['leopard2', 't90']);
//   every frame: L.begin(dt); for (const v of w.veh) L.vehicle(v, w.tick, alpha); L.plane(p, alpha); L.drone(d, alpha); L.thing('crate_supply', x, y, z, {yaw}); L.end();
//   L.point(id, 'gun', [x, y, z]) -> world point on a part as it was drawn last (muzzles, exhaust, seats)
import * as THREE from 'three';
import { Batch, lodOf, mat, mul, pose, put } from './bank.js';
import { M, TEAM } from '../art/mats.js';
import * as SUPPORT from '../art/vehicles/support.js';

const { PI, sin, cos, min, max, abs, round } = Math, TAU = PI * 2, DEG = PI / 180, wrap = a => a - TAU * round(a / TAU), mix = (a, b, k) => a + (b - a) * k, turn = (a, b, k) => a + wrap(b - a) * k, clamp = (x, a, b) => x < a ? a : x > b ? b : x, smooth = x => (x = clamp(x, 0, 1), x * x * (3 - 2 * x));
export const LODS = [0, .045, .11, .28, -.4];
const SIDE = { west: 0, east: 1, rebel: 2 };
// Recoil of the barrel in metres, and how hard the shot rocks the hull (radians per second)
const KICK = { l55: [.42, .34], d125: [.38, .34], a100: [.24, .16], m119: [.8, .2], bushmaster: [.09, .03], a30: [.08, .03], kpvt: [.07, .02], gepard35: [.1, .03], cram: [.05, 0], m230: [.05, .004] };
const TAIL = 4.7, OPEN = 1 / 120; // how much faster the tail rotor turns; seconds that the shutter is open for the blur of the rotors (half of a picture, as with film cameras)

// Which model shows this vehicle?
export function modelOf(v) {
  const k = v.kind, west = v.side === 'west', reb = v.side === 'rebel';
  if (k === 'lorry') return west ? 'lorry_west' : reb ? 'lorry_east_open' : 'lorry_east'; if (k === 'ammo') return west ? 'ammo_west' : 'ammo_east'; if (k === 'radar_truck') return 'radar'; if (k === 'howitzer') return v.towed || v.deploy <= .02 && v.tow ? 'howitzer_towed' : 'howitzer'; return k;
}
export const paintOf = (side, theme) => side === 'rebel' ? M.camo_rebel : theme === 'desert' ? M.camo_desert : side === 'east' ? M.camo_east : M.camo_west;

// Rotor blur: what the blades leave behind them while the shutter is open. iB: the angle they turn meanwhile (negative = clockwise), their width as a part of the radius (a disc is flat, so nobody needs its height here)
const DISC_V = `in vec4 iA; in vec4 iB; in vec4 iC; in vec4 iD; out vec2 vP; flat out vec4 vD; flat out vec2 vE; void main(){ vP = position.xz; vD = iD; vE = iB.xy; vec3 p = (iA.xyz * position.x + iC.xyz * position.z) * iD.x + vec3(iA.w, iB.w, iC.w); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
const DISC_F = `in vec2 vP; flat in vec4 vD; flat in vec2 vE; out vec4 o; void main(){
  float r = length(vP); if (r > 1.0) discard; float q = 6.2831853 / vD.z, s = abs(vE.x), w = vE.y / max(r, 0.04), u = mod(sign(vE.x) * (vD.y + atan(vP.y, vP.x)) + w * 0.25, q), c = 0.0; // w: angle that a blade covers here, u: angle behind the front edge of the next one (a quarter of the blade is ahead of its axis)
  for (int i = 0; i < 4; i++) { c += max(0.0, min(u, s) - max(u - w, 0.0)); u += q; } c = pow(min(c / s, 1.0), 0.8); // how long this blade and the ones ahead of it were over this place
  vec3 a = mix(vec3(0.030, 0.031, 0.028), vec3(0.43, 0.32, 0.07), smoothstep(0.955, 0.970, r) * 0.8) * (uSunCol * 0.42 + uSkyCol * 0.70); o = vec4(a, (0.03 + 0.97 * c) * smoothstep(1.0, 0.985, r) * smoothstep(0.05, 0.12, r) * vD.w);
}`;

export class VehicleLayer {
  constructor(gfx, bank, { theme = 'autumn', map = null, accent = null } = {}) {
    this.g = gfx; this.bank = bank; this.theme = theme; this.map = map; this.accent = accent || (e => TEAM[SIDE[e.side] ?? 4]); this.models = new Map(); this.vis = new Map(); this.time = 0; this.dt = 0; this.frame = 0; this.seen = 0; this.R = mat(); this.L = mat(); this.p = [0, 0, 0, 0]; this.q = [0, 0, 0, 0]; this.t = [1, 1, 1, 1]; this.discs = this.makeDiscs(48); this.zero = [0, 0, 0];
  }
  makeDiscs(cap) {
    const g = new THREE.InstancedBufferGeometry(), n = 48, P = [0, 0, 0], I = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU; P.push(cos(a) * 1.02, 0, sin(a) * 1.02); if (i) I.push(0, i, i + 1); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); const at = {};
    for (const k of ['iA', 'iB', 'iC', 'iD']) { at[k] = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); at[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at[k]); } g.instanceCount = 0;
    const m = new THREE.Mesh(g, this.g.custom({ vertex: DISC_V, fragment: DISC_F, uniforms: {}, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = -5; this.g.fxScene.add(m); return { m, g, at, cap, n: 0 };
  }
  // w: matrix of the hull, at: middle of the disc on it, [n, R, c, a0, dir]: the rotor (art/vehicles/air.js turns), angle: how far it has turned, sweep: angle while the shutter is open, up: stands upright like a tail rotor
  disc(w, at, [n, R, c, a0, dir], angle, sweep, k, up) { const D = this.discs, i = D.n; if (i >= D.cap || k <= .01) return; D.n++; const P = put(w, at, this._d ||= {}), z = up ? 4 : 8, f = up ? -1 : 1; D.at.iA.array.set([w[0], w[1], w[2], P.x], i * 4); D.at.iB.array.set([max(.02, sweep) * dir, c / R, 0, P.y], i * 4); D.at.iC.array.set([w[z] * f, w[z + 1] * f, w[z + 2] * f, P.z], i * 4); D.at.iD.array.set([R, (angle * dir + a0 * DEG) % TAU, n, k], i * 4); }
  // 1: a blur can be seen here, 0: not, for the ground behind it lies in the mist beyond the edge of the map, which covers all that writes no depth (post.js). There the blades stay solid
  clear(x, y, z) { const g = this.g, E = g.post?.params?.edge, D = g.viewDir, M = this.map; if (!E || !D || !M || g.U.uPersp.value > .5) return 1; const k = (y - E[2]) / D.y, a = x - D.x * k, b = z - D.z * k, S = M.size; return 1 - smooth((max(-a, -b, a - S, b - S) - E[0] + 24) / 14); }

  // --- models --------------------------------------------------------------------------------------------------------
  model(id, kind = 'veh', args = {}) {
    let m = this.models.get(id); if (m) return m; m = { id, ok: false, bad: false, parts: [], def: {} }; this.models.set(id, m);
    m.p = this.bank.load({ kind, id, args, lods: LODS }, 6).then(r => {
      m.def = r.def; const S = r.parts.map(p => p.name), done = new Set(), add = i => { if (done.has(i)) return; const p = r.parts[i], up = p.parent ? S.indexOf(p.parent) : -1; if (up >= 0) add(up); done.add(i); m.parts.push({ ...p, thin: /_blades$/.test(p.name), up: up >= 0 ? m.parts.findIndex(q => q.name === p.parent) : -1, lods: null, b: new Batch(this.g, p.lods, 4, { cut: p.cut, snow: .5, dirt: kind === 'veh' && (p.name === 'hull' || p.name === 'main') ? r.def.dirt ?? .5 : 0 }) }); };
      r.parts.forEach((_, i) => add(i)); m.has = new Set(m.parts.map(p => p.name)); m.ok = true; return m;
    }).catch(e => { m.bad = true; console.warn('model', id, e.message); return m; }); return m;
  }
  preload(ids, kind) { return Promise.all(ids.map(k => this.model(k, kind).p)); }

  // --- frame ---------------------------------------------------------------------------------------------------------
  begin(dt) { this.dt = min(dt, .1); this.time += dt; this.frame++; this.seen = 0; this.th = this.g.U.uHeat.value > .5 ? this.g.heat : null; /* thermal picture (thermal.js) */ const lod = this.lod = lodOf(this.g.U.uPxM.value); for (const m of this.models.values()) if (m.ok) for (const p of m.parts) p.b.begin(lod); this.discs.n = 0; const v = this.g.view, a = this.g.w / this.g.h; this.reach = .5 * Math.hypot(v.span * a, v.span * 1.74) + 16; if (this.g.fpv) this.reach = 420; }
  end() {
    for (const m of this.models.values()) if (m.ok) for (const p of m.parts) p.b.end(); const D = this.discs; D.g.instanceCount = D.n; D.m.visible = D.n > 0; if (D.n) for (const a of Object.values(D.at)) { a.clearUpdateRanges(); a.addUpdateRange(0, D.n * 4); a.needsUpdate = true; }
    if (this.frame % 120 === 0) for (const [id, S] of this.vis) if (this.frame - S.f > 600) this.vis.delete(id);
  }
  inView(x, z, h = 0) { const v = this.g.view, r = this.reach + h * 3; return abs(x - v.x) < r && abs(z - v.z) < r && (x - v.x) ** 2 + (z - v.z) ** 2 < r * r; }
  state(id) { let S = this.vis.get(id); if (!S) { S = { f: -99, W: [], rp: 0, rr: 0, vp: 0, vr: 0, wl: 0, wr: 0, dir: null, w: null, rot: 0, sp: 0, burn: 0, fade: 0, m: null }; this.vis.set(id, S); } S.new = this.frame - S.f > 30; S.f = this.frame; return S; }
  // World point on a part, as drawn last. null if the thing was not on screen.
  point(id, part, at = this.zero, out = {}) { const S = this.vis.get(id); if (!S?.m || this.frame - S.f > 2) return null; const i = S.m.parts.findIndex(p => p.name === part), w = S.W[i < 0 ? 0 : i]; return w ? put(w, at, out) : null; }
  matrix(id, part = 'hull') { const S = this.vis.get(id); if (!S?.m || this.frame - S.f > 2) return null; const i = S.m.parts.findIndex(p => p.name === part); return S.W[i < 0 ? 0 : i] || null; }
  // A shot: barrel recoil comes from the simulation, the rocking of the hull from here. a = direction of the shot in the world
  kick(id, weapon, a) { const S = this.vis.get(id), K = KICK[weapon]; if (!S || !K || S.dir === null) return; const r = a - S.dir; S.vp += K[1] * cos(r) * 2; S.vr += K[1] * -sin(r) * 2.6; }
  hit(id, power, a) { const S = this.vis.get(id); if (!S || S.dir === null) return; const k = min(.5, power * .004), r = a - S.dir; S.vp -= k * cos(r); S.vr += k * sin(r) * 1.4; }

  // Draws a model whose root stands at matrix `root`. move(part, S, out) fills [yaw, pitch, roll, dx, dy, dz] or returns false to leave the part out.
  draw(S, m, root, move, tone) {
    const t = this.t, p = this.p, q = this.q, o = this.o ||= [0, 0, 0, 0, 0, 0], L = this.L; S.m = m; t[0] = tone[0]; t[1] = tone[1]; t[2] = tone[2]; t[3] = S.fade; p[1] = S.burn; p[2] = S.air ? -1e4 : S.wl; p[3] = S.wr; /* -1e4: flies, so no snow lies on it (shaders.js) */ q[0] = (S.wl + S.wr) / 2; q[1] = S.steer || 0; q[2] = S.rot; q[3] = S.hl || 0; const H = this.th && S.heat;
    for (let i = 0; i < m.parts.length; i++) {
      const P = m.parts[i], W = S.W[i] ||= mat(); if (H) this.th.part(t, H, P, m); t[3] = P.thin && S.blur ? S.fade * (1 - S.blur) : S.fade; /* blades at speed: only their shadow is left of them (the shadow pass does not look at this number), disc() draws the rest */ o[0] = P.yaw; o[1] = o[2] = o[3] = o[4] = o[5] = 0; const r = move ? move(P, S, o) : true, up = P.up < 0 ? root : S.W[P.up]; S.off ||= []; S.off[i] = r === false || P.up >= 0 && S.off[P.up]; if (r === null) { S.off[i] = 0; P.b.add(W, p, q, t); continue; } // null: the part flies on its own, W is filled already
      pose(L, P.at[0] + o[3], P.at[1] + o[4], P.at[2] + o[5], o[0], o[1], o[2]); mul(W, up, L); if (!S.off[i]) P.b.add(W, p, q, t);
    }
  }

  // --- vehicles and helicopters --------------------------------------------------------------------------------------
  vehicle(v, tick, k, { hl = 0, show = true } = {}) {
    const S = this.state(v.id), dt = this.dt; S.fade = S.new ? (show ? 1 : 0) : clamp(S.fade + (show ? 1 : -1) * dt * 4, 0, 1); if (S.fade <= 0) { S.dir = null; return; }
    const x = mix(v.px, v.x, k), z = mix(v.py, v.y, k), h = mix(v.ph, v.h, k), dir = turn(v.pdir, v.dir, k); if (!this.inView(x, z, this.map ? max(0, h - this.map.hAt(x, z)) : 0)) { S.dir = null; return; } const m = this.model(modelOf(v)); if (!m.ok) return; this.seen++;
    const heli = v.cls === 'heli', D = v.def, hw = (v.box?.[1] || D.dims[1]) * .85, pit = mix(v.ppitch || 0, v.pitch || 0, k), rol = mix(v.proll || 0, v.roll || 0, k); this.p[0] = paintOf(v.side, this.theme); S.v = v; S.k = k; S.hl = hl; S.steer = -(v.steer || 0); S.tick = tick + k;
    // belts and wheels: way driven plus the turn of the hull
    const w = v.wheel || 0; if (S.dir === null || abs(w - S.w) > 6) { S.w = w; S.lw = w; } else { const d = w - S.w, a = wrap(dir - S.dir) * hw; S.wl += d + a; S.wr += d - a; S.w = w; if (S.wl > 4800 || S.wl < -4800) { S.wl %= 1.2; S.wr %= 1.2; } }
    // springs: the hull dips when it brakes, sinks back when it starts, rocks after a shot
    if (!heli) { const acc = S.sp0 === undefined || !dt ? 0 : clamp((v.spd - S.sp0) / .05, -9, 9); if (S.tk !== tick) { S.acc = mix(S.acc || 0, acc, .3); S.sp0 = v.spd; S.tk = tick; } const wh = v.nk ? 1 : .6, tp = (S.acc || 0) * .011 * wh, tr = clamp((v.steer || 0) * v.spd * .012, -.04, .04) * wh; for (let n = 0; n < 2; n++) { const e = dt / 2; S.vp += ((tp - S.rp) * 90 - S.vp * 7) * e; S.vr += ((tr - S.rr) * 90 - S.vr * 7) * e; S.rp += S.vp * e; S.rr += S.vr * e; } if (v.dead) { S.rp *= .9; S.rr *= .9; } }
    else { S.air = !v.dead && this.map && h - this.map.hAt(x, z) > 1.5 ? 1 : 0; S.rp = S.rr = 0; const f = v.rot ?? 0, rate = f * (v.kind === 'uh60' ? 25.5 : 27.2); S.rot += dt * rate; S.sweep = rate * OPEN; S.blur = v.dead ? 0 : smooth((f - .15) / .25) * this.clear(x, h, z); if (S.rot > 1e4) S.rot %= TAU * 10; /* ten turns are 47 of the tail rotor */ }
    const dead = v.dead ? (tick + k - v.deadT) * .05 : 0; S.dead = dead; if (this.th) S.heat = this.th.car(v, tick, S.heat || [0, 0, 0]); S.burn = v.dead ? v.how === 'crash' && dead < .2 ? .3 : smooth(dead / 5) * .98 + .02 : v.fireT > 0 ? .28 : 0; S.dir = dir;
    S.pit = pit + S.rp; S.rol = rol + S.rr; pose(this.R, x, h - (v.dead && !heli ? .06 : 0), z, -dir, S.pit, S.rol); this.draw(S, m, this.R, this.move, this.accent(v));
    if (S.blur) for (const n in m.def.turns) { const k = n === 'tail' ? TAIL : 1; this.disc(S.W[0], m.def.mounts[n], m.def.turns[n], S.rot * k, S.sweep * k, S.blur * S.fade, k > 1); }
  }
  move = (P, S, o) => {
    const v = S.v, k = S.k, G = v.guns, n = P.name, mount = part => { for (let i = 0; i < G.length; i++) if (G[i].part === part) return G[i]; return null; }, A = g => turn(g.pa ?? g.a, g.a, k), E = g => mix(g.pe ?? g.e, g.e, k);
    switch (n) {
      case 'hull': case 'main': return true;
      case 'turret': { const g = mount('turret') || mount('roof') || mount('bed') || mount('hull') || G[0]; if (v.dead && v.toss !== null && v.toss !== undefined && !v.def.towed) return this.blown(P, S); if (g) o[0] -= A(g); return true; }
      case 'gun': { const g = mount('nose') || mount('turret') || mount('roof') || mount('bed') || G[0]; if (!g) return true; if (P.up <= 0 && v.cls === 'heli') o[0] -= A(g); let e = E(g); if (v.def.towed && g.rl > 0) { const r = g.rl + (1 - k) * .05; e = mix(e, min(e, .2), smooth((9.3 - r) / 1.4) * smooth((r - 3) / 1.6)); } /* goes down to be loaded, people.js serve() */ if (v.dead) e = mix(e, -.07, smooth(S.dead)); o[1] += e; let r = 0; for (const q of G) if (q.part === g.part && q.rec > r && KICK[q.W.id]) { r = q.rec; o[3] = -KICK[q.W.id][0] * q.rec * cos(e); o[4] = -KICK[q.W.id][0] * q.rec * sin(e); } return true; }
      case 'roof': { const g = mount('roof'), t = mount('turret'); if (g) { o[0] -= A(g) - (t ? A(t) : 0); } return true; }
      case 'radar': o[0] += v.dead ? 1 : this.time * (v.kind === 'gepard' ? 5.2 : 1.5) + v.id; return true;
      case 'rotor': o[0] = S.rot * (S.m.def.turns?.rotor[4] ?? 1); return !v.dead || S.dead < 1.5 || v.how !== 'crash'; case 'rotor2': o[0] = -S.rot; return !v.dead || S.dead < 1.5; case 'tail': o[1] = S.rot * TAIL; return true;
      case 'gunR': case 'gunL': case 'gun_r': case 'gun_l': { const r = n === 'gunR' || n === 'gun_r', g = mount(r ? 'gunR' : 'gunL'); if (g && !v.dead) { o[0] -= A(g); o[1] = E(g) - (g.tgt ? 0 : .35); } else { o[0] += r ? -PI / 2 : PI / 2; o[1] = -.35; } return true; }
      case 'door_r': case 'door_l': { const g = mount(n === 'door_r' ? 'gunR' : 'gunL'), up = this.map ? v.h - this.map.hAt(v.x, v.y) : 0, open = v.dead || up < 14 || g && (g.tgt || g.busy); S[n] = clamp((S[n] ?? 1) + (open ? 1 : -1) * this.dt * .9, 0, 1); o[3] = 1.81 * (1 - smooth(S[n])); return true; } // shut on the way, open for the gunner and before landing
      case 'rockets': { const g = G[0]; return !g || g.mag > 0; }
      case 'missile1': case 'missile2': case 'missile3': return !v.dead && (G[0]?.mag ?? 3) >= +n[7];
      case 'launcher': case 'ram': case 'rod': case 'missile': { const g = G[0], a = (g ? E(g) : 0) / DEG, r = SUPPORT.RIGS?.scud?.rig?.({ launcher: a }); if (n === 'missile') return g ? g.mag > 0 || g.rl <= 0 && g.ammo > 0 : true; o[1] += (r ? r[n] || 0 : n === 'launcher' ? a : 0) * DEG; return true; }
      case 'bridge1': case 'bridge2': return this.span(P, S, o);
      case 'barrels': o[2] = this.time * (G[0]?.busy || G[0]?.burst ? 30 : 0); return true;
      default: { const D = SUPPORT.RIGS?.digger; if (v.kind !== 'digger' || !D) return true; const A0 = this.arm(v, S, D)[n]; if (A0) { if (n === 'swing') o[0] += A0 * DEG; else o[1] += A0 * DEG; } return true; }
    }
  };
  // Bridge tank: the bridge turns over the bow and opens, 0 = on the tank ... 1 = on the ground, in the time the simulation needs for it (v.work). On the way it leaves the slope of the hull and comes to lie exactly where `laid` (view.js) has it, so nobody sees the change from one model to the other. Taking it up runs backward.
  span(P, S, o) {
    const v = S.v, W = v.work, on = W && (W.k === 'lay' || W.k === 'pick'), t = on ? clamp((S.tick - W.t0) / W.T, 0, 1) : v.load ? 0 : 1, a = v.dead ? S.deck?.gone && this.laid?.includes(S.deck) ? S.fold : t : S.fold = on && W.k === 'pick' ? 1 - t : t, first = P.name === 'bridge1', s = smooth(a); if (a >= 1 && !on) return false; o[1] += (first ? -1 : 1) * s * PI; if (!first) return true;
    const d = v.dead ? S.deck : S.deck = on ? this.laid?.find(d => d.id === W.deck) : null; if (!d) return true; const A = SUPPORT.RIGS.bridgelayer.at[0], f = cos(d.dir - S.dir) < 0 ? -1 : 1, r = wrap(d.dir + (f < 0 ? PI : 0) - S.dir), q = f * Math.atan2(d.z1 - d.z0, d.len), l = cos(q) * A;
    pose(this.H ||= mat(), mix(v.x, d.x - cos(S.dir + r) * l, s), mix(v.h, (d.z0 + d.z1) / 2 - sin(q) * A, s), mix(v.y, d.y - sin(S.dir + r) * l, s), -S.dir - r * s, mix(S.pit, q, s), S.rol * (1 - s)); pose(this.L, P.at[0], P.at[1], P.at[2], o[0], o[1]); mul(S.W[S.m.parts.indexOf(P)], this.H, this.L); return null;
  }
  // A laid bridge that was shot to pieces: broken in the middle, each half hangs from its bank into what the bridge led over. d = { x, y, dir, len, z, z1 (banks), side, bed (ground under the middle) }, t = seconds since then
  ruin(d, t) {
    if (!this.inView(d.x, d.y)) return; const m = this.model('bridgelayer'), A = m.parts.find(p => p.name === 'bridge1'), B = m.parts.find(p => p.name === 'bridge2'); if (!m.ok || !A || !B) return; const L = d.len / 2, q = Math.atan2(d.z1 - d.z, d.len), f = min(Math.asin(clamp(((d.z + d.z1) / 2 - d.bed) / L, .04, .5)), .67 * t * t), k = smooth(t / .7), c = cos(d.dir) * L, s = sin(d.dir) * L, T = TEAM[SIDE[d.side] ?? 4], N = this.H ||= mat(); this.p[0] = paintOf(d.side, this.theme); this.p[1] = .55 * k; this.p[2] = this.p[3] = 0; for (let i = 0; i < 4; i++) { this.q[i] = 0; this.t[i] = i < 3 ? T[i] : 1; }
    pose(this.R, d.x - c, d.z, d.y - s, -d.dir + .05 * k, q - f, .1 * k); pose(this.L, L - SUPPORT.RIGS.bridgelayer.at[0] + A.at[0], A.at[1], 0, 0, PI); A.b.add(mul(N, this.R, this.L), this.p, this.q, this.t); pose(this.R, d.x + c, d.z1, d.y + s, -d.dir - .06 * k, q + f, -.14 * k); pose(this.L, -L, 0, 0); B.b.add(mul(N, this.R, this.L), this.p, this.q, this.t);
  }
  // Digging cycle of the excavator arm: reach, bite, curl, lift, swing, dump, back. Mixed between poses, one round takes about five seconds.
  arm(v, S, D) {
    if (S.armT === this.frame) return S.arm; S.armT = this.frame; const P = D.poses, C = [['reach', .7], ['bite', .75], ['curl', 1.0], ['lift', .9], ['dump', 1.0], ['dump', .35]], W = v.work, on = W && !v.dead && abs(v.spd) < .25; S.dig = clamp((S.dig || 0) + (on ? 1 : -1) * this.dt * 1.4, 0, 1); if (!on && !S.dig) return S.arm = P.travel;
    let T = 0; for (const c of C) T += c[1]; let t = ((S.clock = (S.clock || 0) + (on ? this.dt : 0)) % T), i = 0; while (t > C[i][1]) { t -= C[i][1]; i = (i + 1) % C.length; } const a = P[C[i][0]], b = P[C[(i + 1) % C.length][0]], f = smooth(t / C[i][1]), R = S.arm && S.arm !== P.travel ? S.arm : {}; S.phase = C[i][0]; let face = 0; if (W && W.x !== undefined) face = -wrap(Math.atan2(W.y - v.y, W.x - v.x) - S.dir) / DEG; S.face = turn((S.face ?? face) * DEG, face * DEG, min(1, this.dt * 3)) / DEG;
    for (const n in a) { let q = mix(a[n], b[n], f); if (n === 'swing') q += S.face; R[n] = mix(P.travel[n] || 0, q, smooth(S.dig)); } return S.arm = R;
  }
  // Ammunition went up: the turret jumps out of the hull, turns over in the air and stays where it falls.
  blown(P, S) {
    const v = S.v, t = S.dead; if (!S.fly) { const r = q => { const s = sin(v.id * 12.9898 + q * 78.233) * 43758.5453; return s - Math.floor(s); }, vz = 8.5 + 4.5 * r(1), T = vz / 9.81 * 2; S.fly = { vz, vh: (2.2 + 2.6 * r(2)), T, yaw: (r(3) - .5) * 9, flip: r(4) < .62 ? PI : 0, turns: r(5) < .5 ? 1 : 0, tilt: (r(6) - .5) * .35 }; }
    const F = S.fly, W = S.W[S.m.parts.indexOf(P)], c = cos(S.dir), s = sin(S.dir), bx = v.x + c * P.at[0], bz = v.y + s * P.at[0], by = v.h + P.at[1], ta = min(t, F.T * 1.15), X = bx + cos(v.toss) * F.vh * ta, Z = bz + sin(v.toss) * F.vh * ta, gy = (this.map ? this.map.hAt(X, Z) : 0) + (F.flip ? .62 : .12); let y = by + F.vz * ta - 4.905 * ta * ta; const q = clamp(ta / F.T, 0, 1); if (y < gy) y = gy;
    const R = this.L; pose(R, X, y, Z, -S.dir - v.toss * 0 + F.yaw * q, F.tilt * q, (F.flip + F.turns * TAU) * smooth(q * .98 + .02 * q)); W.set(R); return null;
  }

  // --- aircraft with wings, drones, loose things ---------------------------------------------------------------------
  plane(p, tick, k, { show = true } = {}) {
    const S = this.state(p.id), x = mix(p.px, p.x, k), z = mix(p.py, p.y, k), h = mix(p.ph, p.h, k), dir = turn(p.pdir, p.dir, k); S.fade = show ? 1 : 0; if (!show || !this.inView(x, z, max(0, h - (this.map ? this.map.hAt(x, z) : 0)) * .8)) { S.dir = null; return; } let m = this.model(p.kind); if (m.bad && p.look) m = this.model(p.look); if (!m.ok) return; this.p[0] = paintOf(p.side, this.theme); S.dir = dir; S.burn = p.burn > .5 ? .25 : 0; (S.heat ||= [.95, 0, 0])[2] = p.burn > .5 ? .7 : 0; S.hl = 0; S.air = 1; S.rot += this.dt * 40; pose(this.R, x, h, z, -dir, mix(p.ppitch, p.pitch, k), mix(p.proll, p.roll, k)); S.v = p; this.draw(S, m, this.R, this.spin, this.accent(p));
  }
  spin = (P, S, o) => { const n = P.name; if (/^(rotor|prop|fan)/.test(n)) o[n[0] === 'r' ? 0 : 2] += S.rot; else if (n === 'bay_l' || n === 'bay_r') { S.bay = clamp((S.bay || 0) + (S.v?.drop || S.v?.bay ? 1 : -1) * this.dt * .35, 0, 1); o[2] += (n === 'bay_l' ? 1 : -1) * 85 * DEG * smooth(S.bay); } return true; };
  drone(d, tick, k, { show = true, hl = 0 } = {}) { const S = this.state(d.id), x = mix(d.px, d.x, k), z = mix(d.py, d.y, k), h = mix(d.ph, d.h, k), dir = turn(d.pdir ?? d.dir, d.dir, k); S.fade = 1; if (!show || !this.inView(x, z, 12)) return; const m = this.model(d.kind === 'recon' ? 'drone_recon' : 'drone_fpv'); if (!m.ok) return; this.p[0] = M.camo_west; S.dir = dir; S.hl = hl; S.air = 1; S.heat ||= [.6, 0, 0]; S.rot += this.dt * 70; S.v = d; pose(this.R, x, h, z, -dir, mix(d.ppitch ?? d.pitch, d.pitch, k), mix(d.proll ?? d.roll, d.roll, k), max(1, 11 / this.g.U.uPxM.value)); this.draw(S, m, this.R, this.spin, this.accent(d)); }
  // One model without moving parts: shells, bombs, parachutes, crates. o = {yaw, pitch, roll, s, kind, args, side, burn}
  thing(id, x, y, z, o = {}) { if (!o.near && !this.inView(x, z, max(0, y - (this.map ? this.map.hAt(x, z) : 0)))) return; const m = this.model(id, o.kind || 'ammo', o.args); if (!m.ok) return; const S = this._t ||= { W: [], wl: 0, wr: 0, rot: 0, off: [] }; this.p[0] = o.paint ?? (o.side ? paintOf(o.side, this.theme) : M.camo_west); S.fade = o.a ?? 1; S.burn = o.burn || 0; S.hl = o.hl || 0; S.air = o.air ?? (this.map && y - this.map.hAt(x, z) > 1 ? 1 : 0); pose(this.R, x, y, z, o.yaw || 0, o.pitch || 0, o.roll || 0, o.s || 1); this.draw(S, m, this.R, null, o.tone || (o.side ? TEAM[SIDE[o.side] ?? 4] : TEAM[4])); }
  dispose() { for (const m of this.models.values()) for (const p of m.parts) p.b.dispose(); this.discs.m.removeFromParent(); this.discs.g.dispose(); this.discs.m.material.dispose(); this.models.clear(); this.vis.clear(); }
}
