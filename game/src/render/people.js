// Link between the soldiers of the simulation and their pictures: uniform, weapon and gear by role, pose by what the man is doing, bodies that stay on the field, footprints.
//   const P = new PeopleLayer(gfx, { map, theme, marks, houses }); await P.load(); every frame: P.draw(w, { tick, alpha, dt, show: s => bool, hl: s => 0..1 });
//   P.muzzle(id) -> { x, y, z, dx, dy, dz } of the weapon in his hands as drawn last        P.fallen(s, why, dx, dy) when a man dies
import { SoldierRenderer, AnimState, outfit, wardrobe, hatOf } from './soldiers.js';
import { B, REST } from '../art/soldiers/rig.js';
import { M } from '../art/mats.js';
import { S as SF } from '../sim/surf.js';
import { TILE } from '../sim/mapgen_kit.js';
const { sin, cos, PI, min, max, hypot, floor, abs, round, atan2 } = Math, TAU = PI * 2, wrap = a => a - TAU * round(a / TAU), mix = (a, b, k) => a + (b - a) * k, turn = (a, b, k) => a + wrap(b - a) * k, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const STANCE = ['stand', 'crouch', 'prone'];
// weapon of the rules -> model
const ARM = { m4: 'rifle_west', ak74: 'rifle_east', akm: 'rifle_rebel', carbine: 'carbine', pistol: 'pistol', m249: 'mg_west', m240: 'mg_west', pkm: 'mg_east', dmr: 'marksman', svd: 'svd', sniper: 'sniper', rpg7: 'rpg', at4: 'at_launcher', javelin: 'atgm_shoulder', stinger: 'manpads', igla: 'manpads', kornet: null, mortar: null, konkurs: null };
const HEAVY = { m249: 1, m240: 1, pkm: 1 }, BAGS = { sandbags: [1.09, .49], dump: [1.09, .51] }, SAND = ['ghillie_d'];
const VET = { rifle_west: 'rifle_west_v', rifle_east: 'rifle_east_v', rifle_rebel: 'rifle_rebel_v' }; // from the second rank on: sight, lamp and laser
const GEAR = { medic: ['med'], leader: ['radio'], engineer: ['tools'], drone: ['fpv'], sniper: ['ghillie'], mortar: ['plate'], loader: ['plate'], mg: ['belts'], saw: ['belts'], observer: ['radio'] };
// what a man is busy with -> clip, seconds it takes (0 = goes on), needs a kneeling man
const ACT = { throw: ['throw', 1.6], revive: ['heal_kneel', 0], treat: ['heal_kneel', 0], medic: ['heal_kneel', 0], bandage: ['bandage_self', 0], fpv: ['drone_operate', 0], feed: ['mortar_load', 0], tube: ['mortar_idle', 0], fix: ['repair', 0], build: ['hammer', 0], dig: ['dig', 0], mine: ['plant_mine', 0], plant: ['plant_charge', 0], spot: ['rpg_aim', 0], radio: ['radio', 0], look: ['binoculars_crouch', 0], surrender: ['surrender', 0], captive: ['prisoner_kneel', 0], towed: ['towed', 0], wait: ['sit_wounded', 0], stack: ['stack', 0],
  repair: ['repair', 0], rearm: ['heal_kneel', 0], loot: ['heal_kneel', 0], crate: ['heal_kneel', 0], putdown: ['heal_kneel', 0], helpup: ['help_up', 2.4], pulledup: ['pulled_up', 2.4], charge: ['plant_charge', 2.8], bomb: ['plant_charge', 0], mines: ['plant_mine', 0] }; // sim/supply.js, medical.js, works.js, tunnels.js
const BARE = new Set(['rearm', 'loot', 'crate', 'putdown']); // hands in a crate or in somebody's pockets, no bandage
const WRAP = ['arm', 'leg', 'head', 'arm', 'leg']; // where a man wears his bandage

export class PeopleLayer {
  constructor(gfx, { map, theme = 'autumn', marks = null, houses = null, base = '', capacity = 260 } = {}) { this.g = gfx; this.map = map; this.theme = theme; this.marks = marks; this.houses = houses; this.R = new SoldierRenderer(gfx, { capacity, base }); this.men = new Map(); this.dead = []; this.frame = 0; this.sit = { sit_ride: .62, sit_seat: .5 }; this.st = {}; }
  async load(clips) { await this.R.load(clips); const o = {}; for (const c of ['sit_ride', 'sit_seat']) if (this.R.clips[c]) { this.R.point(o, { clipA: c, frameA: 0, x: 0, y: 0, z: 0, yaw: 0 }, B.pelvis, REST[B.pelvis]); this.sit[c] = o.y - .06; } return this; }
  // Builds the meshes of everything that this side may wear, so that nothing stutters later
  warm(sides) { const R = this.R; for (const s of sides) for (const lod of [0, 1, 2]) { R.lod = lod; for (const b of this.bodies(s)) R.model('body', b, lod); } }
  bodies(side) { return wardrobe(side, { winter: this.theme === 'winter' }); }
  look(s) { // fixed appearance of a man
    const win = this.theme === 'winter', L = outfit(s.side, s.id, { winter: win, rank: s.rank, medic: !!s.cross, crew: s.role === 'crew' }); if (!this.has(L.body)) L.body = s.side === 'rebel' ? 'rebel_a' : s.side; if (win && s.role === 'sniper') L.cloth = M.cloth_snow; L.gear = s.role === 'sniper' && this.theme === 'desert' ? SAND : GEAR[s.role] || null; return L; // men whose numbers follow one another never look alike
  }
  has(b) { return !b || this._b?.[b] !== undefined ? this._b[b] : ((this._b ||= {})[b] = (() => { try { this.R.model('body', b, 2); return true; } catch { return false; } })()); }
  man(s) { let m = this.men.get(s.id); if (!m) { m = { a: new AnimState(this.R.clips, s.look + s.id), L: this.look(s), f: -9, o: {}, yaw: s.aim, step: 0, left: 0, act: null, actAt: 0, die: 0, s }; this.men.set(s.id, m); } return m; }

  // Fills the simple state that the animation understands
  state(s, m, tick, moving, w) {
    const o = this.st, G = s.w[s.wi] || s.w[0], W = G?.W, now = tick * .05; o.action = o.prisoner = undefined; o.jam = false; o.ladder = o.hatch = undefined; o.time = undefined; o.len = undefined; o.carry = undefined; o.dead = undefined; o.down = false; o.call = false; o.cover = undefined; o.pinned = false; o.yaw = m.yaw; o.supp = s.supp; o.rest = o.ahead = undefined; o.stance = STANCE[s.stance] || 'stand'; o.move = moving; o.hurt = s.hp < 45 || s.limp > 0; o.kind = W ? HEAVY[W.id] ? 'mg' : W.kind === 'rocket' ? 'rpg' : W.kind === 'missile' ? 'atgm' : 'rifle' : 'rifle';
    const fresh = tick - s.lastShot < 45, sees = s.tgt > 0 || fresh; o.aim = sees && s.up !== false || s.role === 'crew' && s.open === 2; o.shot = max(0, (tick - s.lastShot) * .05);
    if (s.state === 2) { o.dead = m.how || 'back'; o.time = (tick - (s.deadT ?? tick)) * .05; return o; } if (s.state === 1) { o.down = true; o.call = (floor(now / 4) + s.id) % 3 === 0; if (s.mode === 5) o.action = s.act?.k === 'fireman' || s.by && !s.bear ? 'carried' : 'on_stretcher'; else if (s.drag && s.act?.k !== 'towed') o.action = 'dragged'; else if (s.act?.k === 'towed') { o.action = s.act.ph === 'grab' ? 'rope_grab' : 'towed'; if (m.act !== s.act.ph) { m.act = s.act.ph; m.actAt = tick; } if (s.act.ph === 'grab') o.time = (tick - m.actAt) * .05; } return o; } if (s.mode === 5) { o.action = 'on_stretcher'; return o; } /* rests in a bed */
    if (s.captive) { o.prisoner = s.captive === 1 ? 'up' : 'bound'; o.aim = false; o.stance = 'stand'; return o; } /* hands up, then tied: sim/captives.js */
    if (s.mode === 3) { o.action = s.jp?.k === 'rope' ? 'rope_slide' : 'para_hang'; return o; } if (s.mode === 2) { o.action = s.open === 1 ? 'sit_ride' : undefined; if (s.open === 2) { o.stance = 'stand'; o.aim = true; } return o; }
    const A = s.act; if (A && (A.k === 'postin' || A.k === 'climbdown')) { o.ladder = 1; o.move = abs(s.h - s.ph) * 20; return o; } if (A && (A.k === 'hatch' || A.k === 'climbout')) { o.hatch = A.k === 'hatch' ? 'in' : 'out'; return o; } if (A) { if (m.act !== A) { m.act = A; m.actAt = tick; } let C = ACT[A.k]; if (A.k === 'tube' && A.st === 'load') C = ACT.feed; if (A.k === 'build' && A.m) C = ACT.mines; if (A.k === 'sam') { o.aim = true; o.kind = 'atgm'; } else if (A.k === 'rope') { o.action = { throw: 'rope_throw', grab: 'rope_grab', haul: 'rope_haul' }[A.ph] || 'rope_haul'; if (A.ph === 'throw' || A.ph === 'grab') { o.time = (tick - m.actAt) * .05; } return o; } else if (C && this.R.clips[C[0]]) { o.action = C[0]; if (C[1]) { o.time = (tick - m.actAt) * .05; o.len = C[1]; } return o; } } else m.act = null;
    if (s.carry === 'man') o.carry = 'man'; else if (moving > .15 || s.bear || s.carry === 'drag') { if (s.carry === 'crate' || s.crateN || s.task?.k === 'shells' && s.crate) o.carry = 'crate'; else if (s.bear === 1 || s.carry === 'front') o.carry = 'front'; else if (s.bear === 2 || s.carry === 'back') o.carry = 'back'; else if (s.carry === 'drag') o.carry = 'drag'; }
    if (s.rl > 0 && s.jamT > 0) { if (moving < .3) { o.jam = true; return o; } } else if (s.rl > 0 && W) { o.action = 'reload'; o.len = W.reload || 2.4; o.time = clamp(o.len - s.rl, 0, o.len); } // goes on: how he reloads depends on his cover
    o.pinned = s.supp > .72 && moving < .3 || s.up === false && !sees; if (s.inT) { o.cover = 'floor'; if (s.post?.step) { this.edge(s, m, o, w); m.away = cos(m.yaw) * m.nx + sin(m.yaw) * m.ny < (m.away ? .36 : .16); if (m.away) o.ahead = undefined; else { o.cover = 'trench'; if (this.map) o.rest = this.map.hAt(s.x, s.y) - s.h; } } else m.away = false; } else if (s.mode === 1 && s.post && !(moving > .2)) o.cover = 'window'; else if (s.post?.st && !(moving > .2) && this.bags(s, m, o, w)) o.cover = 'wall'; else if (s.cover > .3 && s.up === false) o.cover = 'low'; else if (s.lx || s.ly) { const c = cos(s.aim), n = sin(s.aim), side = -s.lx * n + s.ly * c; if (abs(side) > .12) o.cover = side > 0 ? 'right' : 'left'; }
    return o;
  }
  // The post of a man is the middle of a tile, anywhere between .1 and .9 m from the edge of the trench; the poses are made for .44 m, a little more if he stands at an angle. Where is the edge, and how far is he from it?
  edge(s, m, o, w) {
    const e = w.earth, N = e.N, D = e.sdf, g = s.post; if (m.post !== g) { const q = floor(g.y / TILE) * N + floor(g.x / TILE), a = D[q + 1] - D[q - 1], b = D[q + N] - D[q - N], l = hypot(a, b); m.post = g; m.nx = l ? a / l : cos(g.dir); m.ny = l ? b / l : sin(g.dir); m.at = NaN; }
    if (m.at !== s.x + s.y * 4096) { m.at = s.x + s.y * 4096; m.gap = undefined; for (let t = 0, f0 = 0; t < 1.35; t += .15) { const u = (s.x + m.nx * t) / TILE - .5, v = (s.y + m.ny * t) / TILE - .5, i = floor(u), j = floor(v), q = j * N + i, f = mix(mix(D[q], D[q + 1], u - i), mix(D[q + N], D[q + N + 1], u - i), v - j); if (f >= 128) { m.gap = t ? t - .15 * (f - 128) / (f - f0 || 1) : 0; break; } f0 = f; } }
    if (m.gap !== undefined) o.ahead = m.gap - .1 - .12 * abs(sin(m.yaw - atan2(m.ny, m.nx)));
  }
  // A trench is narrow and the men of the simulation walk from tile to tile: whoever is not leaning on its edge keeps clear of the wall and of the fire step. How far he is moved to the inside: m.kx, m.kz. Whoever has his post at one wall and looks out over the other one (m.away) stands on the floor (m.kd), for the step is too narrow to stand with the back to the wall.
  clear_(s, m, w, dt, gap, o) {
    let x = 0, z = 0; if (s.inT && s.mode === 0 && (this.st.ahead === undefined || m.v > .3)) {
      const e = w.earth, N = e.N, D = e.sdf, u = s.x / TILE - .5, v = s.y / TILE - .5, i = floor(u), j = floor(v), q = j * N + i, a = u - i, b = v - j, A = D[q], B = D[q + 1], C = D[q + N], E = D[q + N + 1], t = e.typ[floor(s.y / TILE) * N + floor(s.x / TILE)];
      const lack = (s.post?.step && m.v < .3 && !m.away ? .38 : (t === 1 || t === 4) && !s.act && !s.state && !s.carry && !s.bear ? .68 : .42) - (128 - mix(mix(A, B, a), mix(C, E, a), b)) / 50; if (lack > 0) { const gx = mix(B - A, E - C, b), gz = mix(C - A, E - B, a), l = hypot(gx, gz); if (l > 2) { x = -gx / l * min(lack, 1); z = -gz / l * min(lack, 1); } }
    }
    const dx = x - (m.kx || 0), dz = z - (m.kz || 0), l = hypot(dx, dz), k = gap || l < 1e-4 ? 1 : min(1, dt * min(2.4, .4 + 5 * l) / l); m.kx = (m.kx || 0) + dx * k; m.kz = (m.kz || 0) + dz * k; o.x += m.kx; o.z += m.kz;
    const down = s.inT && m.away ? 1 : 0, h = m.kd || 0; m.kd = gap || abs(down - h) < .01 ? down : h + (down - h) * min(1, dt * 5); if (m.kd && this.map) o.y -= clamp(o.y - this.map.hAt(s.x, s.y) + w.earth.depth(s.x, s.y), 0, .5) * m.kd;
  }
  // Works with a low wall of bags to lean on: height of the bags, distance of their face from the post
  bags(s, m, o, w) { const g = s.post, B = BAGS[w.byId.get(g.st)?.kind]; if (!B || g.gun) return false; m.post = g; m.nx = cos(g.dir); m.ny = sin(g.dir); o.rest = B[0]; o.ahead = B[1] + (g.x - s.x) * m.nx + (g.y - s.y) * m.ny; return true; }
  draw(w, { tick = w.tick, alpha = 1, dt = .016, show = () => true, hl = () => 0, under = false, team = -1 } = {}) {
    const R = this.R, v = this.g.view, reach = this.g.fpv ? 420 : .5 * hypot(v.span * this.g.w / this.g.h, v.span * 1.74) + 12, r2 = reach * reach, T = tick + alpha - 1; this.frame++; R.begin(); dt = min(dt, .1); this.shown = 0; const px = this.g.U.uPxM.value;
    for (const s of w.sol) {
      if (s.state === 2 && s.gone) continue; if (s.mode === 2 && !s.open) continue; if ((s.mode === 4) !== under && !(under && s.mode === 0)) continue; const x = mix(s.px, s.x, alpha), z = mix(s.py, s.y, alpha); if ((x - v.x) ** 2 + (z - v.z) ** 2 > r2 || !show(s)) continue; const m = this.man(s); if (s.state === 2 && m.kept) continue;
      if (s.mode === 1 && this.houses) { const b = w.grid.buildings[s.b]; if (b && s.fl > this.houses.storey(b)) continue; }
      const gap = this.frame - m.f > 3, sp = s.mode === 2 ? 0 : hypot(s.x - s.px, s.y - s.py) * 20; m.v = gap ? sp : mix(m.v, sp, min(1, dt * 9)); m.f = this.frame; let y = mix(s.ph, s.h, alpha), a = this.state(s, m, T, m.v < .12 ? 0 : m.v, w), yaw = m.v > .3 && !(s.tgt && abs(wrap(s.aim - s.dir)) < 1.1) ? turn(s.pdir ?? s.dir, s.dir, alpha) : turn(s.paim ?? s.aim, s.aim, alpha); if (s.state || s.mode === 5) yaw = s.drag || s.mode === 5 || s.act?.k === 'towed' ? turn(s.pdir ?? s.dir, s.dir, alpha) : m.yaw; { const v = dt * (m.v > .3 ? 6.5 : 4.5); m.yaw = gap ? yaw : m.yaw + clamp(wrap(yaw - m.yaw), -v, v); }
      this.shown++; if (gap) { m.a.cur = null; m.a.tr = 0; } const out = m.a.update(dt, a), o = m.o, L = m.L, G = s.w[s.wi] || s.w[0], id = G?.W.id; o.body = L.body; o.cloth = L.cloth; o.tint = L.tint; o.scale = L.scale; o.build = L.build; o.dirt = L.dirt; o.side = L.side; o.helmet = s.bare ? false : undefined; o.x = x; o.y = y; o.z = z; o.yaw = m.yaw; o.highlight = hl(s); o.own = s.team === team ? 1 : 0; o.burn = s.burnt || 0; Object.assign(o, out); if (o.fwd) { o.x += m.nx * o.fwd; o.z += m.ny * o.fwd; } if (s.inT || m.kx || m.kz || m.kd) this.clear_(s, m, w, dt, gap, o);
      if (s.mode === 2 && s.open === 1) o.y -= this.sit.sit_ride; { let p = 0; if (m.a.level === 2 && s.mode === 0 && !s.inT && this.map) { const c = cos(m.yaw) * .8, n = sin(m.yaw) * .8; p = atan2(this.map.hAt(x + c, z + n) - this.map.hAt(x - c, z - n), 1.6); } o.pitch = m.pitch = gap || m.pitch === undefined ? p : mix(m.pitch, p, min(1, dt * 6)); } // whoever lies there lies along the slope
      o.weapon = this.arms(s, id, a, m); o.gear = px < 9 ? null : s.cross ? GEAR.medic : this.pack(s, L, id); if (a.action === 'on_stretcher') o.tool = 'stretcher'; else o.tool = s.act && (BARE.has(s.act.k) || s.act.k === 'rope' && s.act.out) ? null : undefined; o.wrap = s.band ? m.wrap ||= WRAP[s.id % 5] : m.wrap = null; /* bandaged: sim/medical.js */ R.push(o); if (s.act?.k === 'rope') (this.ropes ||= []).push(s); this.stand(s, m, id, R);
      if (this.marks && m.v > .5 && s.mode === 0 && !s.inT && px > 6) { m.step += m.v * dt; if (m.step > .78) { m.step = 0; m.left ^= 1; const q = this.map.surf[floor(z / 1.2) * this.map.N2 + floor(x / 1.2)]; const k = this.print(q); if (k) this.marks.foot(x, z, m.yaw, m.left, k); } }
    }
    for (const d of this.dead) { if (d.b >= 0 && w.grid.buildings[d.b]?.dead) { d.b = -1; d.o.y = this.map.hAt(d.o.x, d.o.z); } /* the house he lay in has come down */ if ((d.o.x - v.x) ** 2 + (d.o.z - v.z) ** 2 > r2 || !show(d.s, 1)) continue; if (d.t < 6) { d.t += dt; Object.assign(d.o, d.a.update(dt, { dead: d.how, time: 9 + d.t })); } R.push(d.o); }
    if (this.ropes?.length) { for (const s of this.ropes) this.cable(w, s, alpha); this.ropes.length = 0; }
    R.end(); if (this.frame % 200 === 0) for (const [id, m] of this.men) if (this.frame - m.f > 1200) this.men.delete(id);
  }
  // The rescue rope (sim/medic/rescue.js): it flies to the wounded man, falls short and is wound in, is tight while two men haul
  cable(w, s, k) {
    const A = s.act, R = this.R, on = id => { const m = this.men.get(id); return m && m.f === this.frame && m.o.clipA ? m.o : null; }, o = on(s.id), p = w.byId.get(A.to); if (!o || !p) return; const a = R.grip(this.g1 ||= {}, o), b = this.g2 ||= {}, ground = this.map ? (this.gnd ||= (x, z) => this.map.hAt(x, z)) : null, t = A.t + (k - 1) * .05, z = s.id % 2 ? 1 : -1;
    if (A.n === 2) { const f = on(A.by); if (f) R.rope(a, R.grip(b, f), { sag: .02, n: 3 }); return; }
    const lie = short => { const dx = p.x - a.x, dz = p.y - a.z, d = hypot(dx, dz) || 1, u = short ? .8 : 1 - .35 / d; b.x = a.x + dx * u - (short ? dz / d * z * .9 : 0); b.z = a.z + dz * u + (short ? dx / d * z * .9 : 0); b.y = (this.map ? this.map.hAt(b.x, b.z) : p.h) + .06; return d; };
    if (A.ph === 'throw') { if (!A.out) return; const d = lie(A.miss), u = clamp((t - 1.5) / .7, 0, 1); b.x = mix(a.x, b.x, u); b.z = mix(a.z, b.z, u); b.y = mix(a.y, b.y, u) + d * .5 * u * (1 - u); R.rope(a, b, { sag: u < 1 ? -.05 * d * u : .3, ground }); if (u < 1) R.drop({ item: 'rope', x: b.x, y: b.y + .1, z: b.z, yaw: t * 9, pitch: t * 7 }); return; }
    if (A.ph === 'wind') { lie(1); const u = clamp(1 - t / .9, 0, 1); b.x = mix(a.x, b.x, u); b.z = mix(a.z, b.z, u); if (u > .05) { b.y = (this.map ? this.map.hAt(b.x, b.z) : p.h) + .04; R.rope(a, b, { sag: .35, ground }); } return; }
    const f = on(p.id); if (f) R.grip(b, f); else lie(0); R.rope(a, b, { sag: t < .9 ? .3 * (1 - t / .9) + .04 : .04, ground });
  }
  // Deep prints in snow, fainter ones in mud, sand and ploughed earth
  print(q) { const c = (this.pr ||= (() => { const t = {}; for (const [k, i] of Object.entries(SF)) t[i] = /SNOW/.test(k) ? 1 : /MUD|SAND/.test(k) ? .7 : /FIELD|FURROW|DIRT|SOIL|PLOUGH/.test(k) ? .45 : 0; return t; })()); const k = c[q] || 0; return this.theme === 'winter' ? max(k, .85) : k; }
  arms(s, id, a, m) {
    if (s.captive) return null; if (s.mode === 3 && s.jp?.k !== 'rope') return this.back(id); if (a.action && /stretcher|carried|surrender|prisoner|towed/.test(a.action)) return null; /* with full hands the rifle hangs on his back: part of the clips */ if (s.post?.gun) return null; if (s.mode === 2 && s.open === 2) return null; if (s.disarmed) return null;
    const G = s.w[s.wi]; let n = ARM[id]; if (n === undefined) n = 'rifle_west'; if (n === null) return a.moving ? 'carbine' : null; if (n === 'rpg' && G.mag > 0) return this.two ||= ['rpg', 'rpg_rocket']; void m; return s.rank > 1 && VET[n] || n;
  }
  back() { return null; }
  // He lets go of his weapon: it falls to the ground and stays lying there
  letGo(s, id) { const n = ARM[id], a = s.aim, h = s.h; if (!n) return; this.R.toss({ item: s.rank > 1 && VET[n] || n, x: s.x + cos(a) * .55, y: h + 1.15, z: s.y + sin(a) * .55, yaw: a + .6, side: s.side }, { vx: cos(a) * 1.1, vy: .5, vz: sin(a) * 1.1, spin: 4, ground: s.mode === 1 || s.inT || !this.map ? () => h : (x, z) => this.map.hAt(x, z) }); }
  // His helmet flies off and stays lying where it falls (combat.js unhat). Men with a cloth or a cap round the head lose what they wear, or nothing
  hatOff(s, e) { const m = this.man(s), n = hatOf(m.L.body), h = s.h, l = hypot(e.dx, e.dy) || 1, k = 1.4 + s.id % 5 * .35; if (!n) return; this.R.toss({ item: n, x: s.x, y: max(e.z, h + .3), z: s.y, yaw: s.aim, side: s.side, cloth: m.L.cloth, tint: m.L.tint }, { vx: e.dx / l * k, vy: 2.1, vz: e.dy / l * k, spin: 12, ground: s.mode === 1 || s.inT || !this.map ? () => h : (x, z) => this.map.hAt(x, z) }); }
  pack(s, L, id) { if (s.role === 'at') return id === 'rpg7' || id === 'at4' ? s.side === 'west' ? null : this.rk ||= ['rockets'] : this.tb ||= ['tube']; if (s.role === 'manpads') return id === 'stinger' || id === 'igla' ? null : this.tb ||= ['tube']; return L.gear; }
  // Things that stand on the ground beside their gunner: mortar, tripod missile
  stand(s, m, id, R) {
    const k = id === 'mortar' && s.act?.k === 'tube' ? 'mortar' : id === 'kornet' && s.setup > .5 && m.v < .2 ? 'atgm_tripod' : null; if (!k) return; const c = cos(s.aim), n = sin(s.aim), d = k === 'mortar' ? .78 : .62, q = m.g ||= { body: null }; q.x = s.x + c * d; q.z = s.y + n * d; q.y = s.h; q.yaw = s.aim; q.pitch = 0; const b = R.batch('item', k), i = b.n++, t = i * 16, v4 = i * 4, M4 = b.mat; M4.fill(0, t, t + 16); M4[t] = c; M4[t + 2] = n; M4[t + 5] = 1; M4[t + 8] = -n; M4[t + 10] = c; M4[t + 12] = q.x; M4[t + 13] = q.y; M4[t + 14] = q.z; M4[t + 15] = 1; b.P[v4] = M.camo_west; b.P[v4 + 1] = b.P[v4 + 2] = b.P[v4 + 3] = 0; b.Q.fill(0, v4, v4 + 4); b.T[v4] = b.T[v4 + 1] = b.T[v4 + 2] = b.T[v4 + 3] = 1; b.A[v4] = b.A[v4 + 1] = b.A[v4 + 2] = b.A[v4 + 3] = 0;
  }
  // A man has died: how he falls depends on the weapon and the direction. The body stays when the simulation forgets him.
  fallen(s, why = '', dx = 0, dy = 0) { const m = this.man(s), rel = dx || dy ? cos(m.yaw) * dx + sin(m.yaw) * dy : 0; m.how = /blast|nade|frag|mortar|shell|bomb|m119|l55|d125|c4|mine|rocket|rpg|cook|nuke|fpv|charge/.test(why) ? 'blast' : rel > .25 ? 'front' : rel < -.25 ? 'back' : s.id % 3 ? 'back' : 'side'; }
  // called when the simulation removes a dead man: his body becomes part of the field
  keep(s) { const m = this.men.get(s.id); if (!m || !m.o.body || m.kept || s.state !== 2 || s.mode === 1 && this.houses && this.map.buildings?.[s.b]?.dead) return; m.kept = 1; const o = { ...m.o, highlight: 0, x: s.x, y: s.h, z: s.y, helmet: s.bare ? false : undefined }; this.dead.push({ o, a: m.a, t: 0, b: s.mode === 1 ? s.b : -1, how: m.how || 'back', s: { id: s.id, team: s.team, x: s.x, y: s.y, state: 2, mode: 0, seen: s.seen, dead: 1 } }); if (this.dead.length > 220) this.dead.shift(); this.men.delete(s.id); }
  clear(x, y, r) { this.dead = this.dead.filter(d => hypot(d.o.x - x, d.o.z - y) > r); } // a heavy explosion leaves no bodies
  muzzle(id, rear = false, out = {}) { const m = this.men.get(id); if (!m || this.frame - m.f > 2 || !m.o.clipA || !m.o.weapon) return null; return this.R.muzzle(out, m.o, rear); }
  dispose() { for (const b of this.R.batches.values()) { this.g.uncast(b.mesh); b.mesh.removeFromParent(); b.mesh.geometry.dispose(); b.mesh.material.dispose(); b.mesh.dispose(); } this.R.batches.clear(); this.men.clear(); this.dead.length = 0; }
}
