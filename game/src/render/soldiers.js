// Soldiers: instanced skinned bodies, weapons and gear, all driven by one animation texture. Also the state machine that picks and blends clips.
//   const R = new SoldierRenderer(gfx, { capacity: 300 }); await R.load(); R.ground = (x, z) => height;
//   every frame: R.begin(); R.tick(dt); for each man { man.anim.update(dt, state); R.push({ body: 'west', weapon: 'rifle_west', gear: ['med'], cloth: M.cloth_west, x, y, z, yaw, ...man.anim.out }); } R.end();
// yaw is in radians, forward = (cos yaw, 0, sin yaw); y = height of the ground under the man; pitch tilts the figure to a slope (+ = nose up), roll to the right side. Frames count at 30 per second from the start of the clip.
// Around the men: drop() draws a thing that nobody holds, toss() lets a helmet or a rifle fly off and stay lying, fall() lets a man fall by physics, blend() brings him from there back into the clips, rope() and beam() draw lines.
import * as THREE from 'three';
import { M } from '../art/mats.js';
import { B, NB, REST, Pose, skin, frame, norm, len, euler, qmul, qinv, slerp, slerpBy, rot, armIK, mix as blendPose } from '../art/soldiers/rig.js';
import { Tumble, GUN, bends } from '../art/soldiers/tumble.js';
import { BODIES, GEAR, bodyName, hatOf } from '../art/soldiers/body.js';
import { WEAPONS, WINFO, restOf } from '../art/soldiers/weapons.js';
import { loadMotion, buildClips } from '../art/soldiers/clips.js';
import { detailMaps } from '../art/soldiers/detail.js';
import { soldierMesh, steps, keep } from '../art/soldiers/mesh.js';
export { bodyName, hatOf, bends };

const { sin, cos, PI, min, max, abs, floor, atan2 } = Math, RAD = PI / 180, SWING = 8.5 /* rad/s: a leg that falls over */, clamp = (x, a, b) => x < a ? a : x > b ? b : x, ease = t => t * t * (3 - 2 * t), wrap = a => a - 2 * PI * Math.round(a / (2 * PI)), mix = (a, b, k) => a + (b - a) * k;
const ONE = [1, 1, 1], DYE = new Map([[M.cloth_snow, [.5, .52, .56]], [M.cloth_west, [.76, .69, .56]], [M.cloth_east, [.64, .62, .52]]]); // tone of the uniform cloths under the strong low sun; white suits are never brighter than the snow
const ROPE = [.42, .36, .27], LASER = [[1.6, .1, .06], [.12, 1.5, .2]]; // colour of ropes; beams: red, East green
const SIDE = b => b[0] === 'w' ? 0 : b[0] === 'e' ? 1 : b[0] === 'r' ? 2 : 0; // side number of a body: 0 West, 1 East, 2 Rebels
const FADE = .14; // seconds in which a man who begins to fall gives up the last of the pose he was drawn in
const LIVE = 1000, WIDE = 16; // rows for poses that are computed while the game runs; poses side by side in one line of the texture (shaders.js boneM)
// Tool that belongs to a clip, drawn by the prop bone (or on the weapon bone for the rocket). The clip itself hides it before it is taken out and after it has left the hand.
export const CLIP_TOOL = { dig: 'shovel', hammer: 'hammer', repair: 'wrench', throw: 'grenade', throw_crouch: 'grenade', throw_low: 'smoke', rope_throw: 'rope', plant_charge: 'charge', plant_mine: 'mine', heal_kneel: null, binoculars_stand: 'binoculars', binoculars_crouch: 'binoculars', radio: 'handset', drone_operate: 'controller', carry_crate_run: 'crate', carry_front: 'stretcher', mortar_load: 'shell', gun_take: 'round', gun_carry: 'round', gun_load: 'round', at_reload: 'rocket' };
const CLIP_GEAR = { prisoner_walk: 'cuffs', prisoner_kneel: 'cuffs' };
// Place of the second man seen from the first: metres ahead, metres to the right, turned by (rad).
export const PAIR = { stack: [-.58, 0, 0], rope_haul: [-1.1, 0, 0], drag: [.98, 0, 0], on_stretcher: [1.2, 0, 0], carry_front: [2.25, 0, 0], carried: [0, 0, 0], carried_arms: [0, 0, 0], lifted: [0, 0, 0], pulled_up: [.95, 0, PI] };

const ON_BACK = new Set(['med', 'rockets', 'radio', 'fpv', 'tools', 'tube', 'plate']); // gear that takes the place of the rucksack
const PLAINEST = new Set(['cord', 'beam', 'case', 'case_steel']); // things without a finest version
const F1 = x => x.toFixed(1), SURFACES = { FOLDS: 1, L_CLOTH: F1(M.cloth_west), L_GEAR: F1(M.gear), L_SKIN: F1(M.skin), L_TAPE: F1(M.cloth_snow) }; // layers that the shader treats as cloth, webbing, skin and bands
const NONE = [], list = v => v ? typeof v === 'string' ? [v] : v : NONE;

// Looks of one man from his number: body, colours, height, build and dirt. Men whose numbers follow one another never look alike, so number the men of a squad through. The result goes straight into push().
const WARDROBE = { west: ['west', 'west_b', 'west_d', 'west_c'], east: ['east', 'east_c', 'east_b', 'east_d'], rebel: ['rebel_a', 'rebel_e', 'rebel_c', 'rebel_d', 'rebel_b'] };
const WARM = WARDROBE.rebel.filter(b => b !== 'rebel_c'); // nobody wears a T-shirt in the snow
const DYES = [[1.42, 1.3, 1.12], [1.08, .99, .94], [.92, 1.04, 1.26], [1.3, 1.04, .84], [1.18, 1.04, .9], [.86, .85, .86], [1.5, 1.46, 1.36], [1.34, .84, .74]]; // jackets of the Rebels: how each differs from the colour of the model
export function outfit(side, n, { winter = false, rank = 0, medic = false, crew = false } = {}) { // side: 'west' | 'east' | 'rebel'; rank 2 and more = veteran, medic = man of the ambulance
  const r = k => { let x = Math.imul(n + 1, 0x9E3779B1) ^ Math.imul(k + 7, 0x85EBCA6B); x = Math.imul(x ^ x >>> 15, 0xC2B2AE35); x = Math.imul(x ^ x >>> 13, 0x27D4EB2F); return ((x ^ x >>> 16) >>> 0) / 4294967296; }, R = side === 'rebel', T = R && winter ? WARM : WARDROBE[side], f = .88 + .24 * r(2), g = r(3) - .5;
  let body = crew && !R ? 'crew' : medic ? side + '_md' : rank >= 2 ? side + '_v' : T[(n % T.length + T.length) % T.length]; if (winter && !R) body += crew ? r(1) < .5 ? '_ws' : '' : r(1) < .55 ? '_w' : '_ws';
  const cloth = R ? r(4) < .2 ? M.cloth_east : r(4) < .3 ? M.cloth_west : M.cloth_rebel : side === 'east' ? M.cloth_east : M.cloth_west, D = DYE.get(cloth), base = !R ? D : cloth === M.cloth_rebel ? DYES[(n * 3 + (r(5) * 3 | 0)) % DYES.length] : D.map(v => v * 2.1); // bleached by the sun or still dark, a little browner or greener
  return { body, cloth, side: R ? 2 : side === 'east' ? 1 : 0, tint: [base[0] * f * (1 + .08 * g), base[1] * f, base[2] * f * (1 - .12 * g)], scale: .955 + .085 * r(6), build: .95 + .11 * r(7), seed: (n * .381966 + .13) % 1, dirt: .3 + .55 * r(8) };
}
// All bodies that outfit() may give to a side, to build them before the battle
export const wardrobe = (side, { winter = false } = {}) => { const L = [...side === 'rebel' && winter ? WARM : WARDROBE[side], side + '_v', side + '_md']; if (side !== 'rebel') { L.push('crew'); if (winter) return L.flatMap(b => b === 'crew' ? ['crew', 'crew_ws'] : [b + '_w', b + '_ws']); } return L; };
const PLAIN = new Map(); for (const [s, L] of Object.entries(WARDROBE)) L.forEach((b, i) => { const base = s === 'rebel' ? L[i % 3] : L[0]; for (const e of ['', '_w', '_ws']) PLAIN.set(b + e, base + e); }); // from far away (a man is under 25 pixels tall) fewer different bodies will do

const THIN = { atgm_shoulder: 'rpg_aim', atgm_fire: 'rpg_fire', atgm_trench: 'rpg_trench', atgm_trench_fire: 'rpg_trench_fire', atgm_trench_lo: 'rpg_trench_lo', atgm_trench_lo_fire: 'rpg_trench_lo_fire' }; // the thin tube of the anti-air man lies on the shoulder like a rocket launcher
const snowy = (g, o) => g.includes('ghillie') && (o.cloth === M.cloth_snow || /_ws?(?=_|$)/.test(o.body || '')) ? g.map(q => q === 'ghillie' ? 'ghillie_w' : q) : g;
export class SoldierRenderer {
  constructor(gfx, { capacity = 256, base = '', ao = true, fine, maker = null } = {}) { this.gfx = gfx; this.maker = maker; this.jobs = new Map(); this.cap = capacity; this.fine = fine; this.hi = false; this.want = new Map(); this.shells = []; this.shell = 0; this.clock = null; this.auto = true; this.base = base; this.ao = ao; this.batches = new Map(); this.arrays = new Map(); this.lod = 0; this.tris = 0; this.quick = {}; this.m = new Float32Array(16); this.m[15] = 1; this.loose = []; this.falls = []; this.stills = []; this.pass = 0; this.ground = null; this.tmp = {}; }
  // Builds clips and the animation texture. clips: optional ready result of buildClips().
  async load(clips = null) {
    if (!clips) { await loadMotion(this.base); clips = buildClips(null, LIVE); } else if (!(clips.frames > clips.used + 99) || clips.frames % WIDE) { const n = clips.used || clips.frames, all = Math.ceil((n + LIVE) / WIDE) * WIDE, d = new Float32Array(all * NB * 12); d.set(clips.data.subarray(0, n * NB * 12)); clips = { ...clips, data: d, frames: all, used: n }; }
    this.anim = clips; this.clips = clips.clips; this.names = Object.keys(clips.clips); hips(clips); this.free = Array.from({ length: clips.frames - clips.used }, (_, i) => clips.frames - 1 - i);
    const t = this.tex = new THREE.DataTexture(clips.data, NB * 3 * WIDE, clips.frames / WIDE, THREE.RGBAFormat, THREE.FloatType); t.internalFormat = 'RGBA32F'; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 4; t.onUpdate = () => { this.sent = true; }; t.needsUpdate = true;
    const D = detailMaps(), f = this.detail = new THREE.DataArrayTexture(D.data, D.n, D.n, 2); f.format = THREE.RGBAFormat; f.type = THREE.UnsignedByteType; f.wrapS = f.wrapT = THREE.RepeatWrapping; f.minFilter = THREE.LinearMipmapLinearFilter; f.magFilter = THREE.LinearFilter; f.generateMipmaps = true; f.anisotropy = min(4, this.gfx.q.aniso); f.needsUpdate = true; return this;
  }
  model(kind, name, lod) { const k = `${kind}/${name}/${lod}`; let a = this.arrays.get(k); if (!a) this.arrays.set(k, a = soldierMesh(kind, name, lod, this.ao)); return a; }
  // Level of detail for one kind of thing. The finest models are made a few milliseconds per picture while the next lower ones stand in, so that zooming in does not stop the game.
  level(kind, name) { if (!this.hi || PLAINEST.has(name)) return kind === 'item' ? min(this.lod, 1) : this.lod; const k = `${kind}/${name}/3`; if (this.arrays.has(k)) return 3; if (this.rush) { this.model(kind, name, 3); return 3; } this.ask(kind, name); return 0; }
  // Orders a finest model ahead of time, e.g. while the match begins: for (const b of ['west', 'west_b']) R.ask('body', b). With maker = async (kind, name, lod) => soldierMesh(...) in a worker, the page has nothing to do at all.
  ask(kind, name) { const k = `${kind}/${name}/3`; if (this.jobs.has(k) || this.arrays.has(k)) return; const own = () => this.jobs.set(k, steps(kind, name, 3, this.ao)); if (!this.maker) { own(); return; } this.jobs.set(k, null); this.maker(kind, name, 3).then(a => { this.jobs.delete(k); this.arrays.set(k, keep(kind, name, 3, a, this.ao)); }, own); }
  work(ms) { const t = performance.now(); for (const [k, it] of this.jobs) while (it) { if (performance.now() - t > ms) return; const r = it.next(); if (r.done) { this.jobs.delete(k); this.arrays.set(k, keep(...k.split('/').slice(0, 2), 3, r.value, this.ao)); break; } } }
  // All figures and all they carry share one material; its colour and its depth share uniforms and defines
  figure(model, cap, o = {}) { const mesh = this.gfx.batch(model, cap, { skin: this.tex, snow: 0, material: this.mat, ...o }); if (!this.mat) { const u = this.mat = mesh.material; u.uniforms.uFold = { value: this.detail }; Object.assign(u.defines, SURFACES); } return mesh; }
  batch(kind, name) {
    const lod = this.level(kind, name), T = (this.quick[kind] ||= [])[lod] ||= new Map(); let b = T.get(name); if (b && b.n < b.mesh.cap) return b; const k = `${kind}/${name}/${lod}`; b = this.batches.get(k);
    const cap = b ? b.mesh.cap * 2 : lod === 3 ? 48 : kind === 'body' ? this.cap : max(32, this.cap >> 1), mesh = this.figure(this.model(kind, name, lod), cap, { shadow: kind === 'item' || lod === 0 || lod === 3 }), g = mesh.geometry.attributes; mesh.name = k; mesh.frustumCulled = false;
    const nb = { mesh, n: 0, tris: this.model(kind, name, lod).tris, mat: mesh.instanceMatrix.array, P: g.iP.array, Q: g.iQ.array, T: g.iT.array, A: g.iAn.array };
    if (b) { nb.n = b.n; for (const a of ['mat', 'P', 'Q', 'T', 'A']) nb[a].set(b[a]); this.gfx.scene.remove(b.mesh); this.gfx.uncast(b.mesh); b.mesh.geometry.dispose(); b.mesh.dispose(); }
    this.gfx.scene.add(mesh); this.batches.set(k, nb); T.set(name, nb); return nb;
  }
  // lod: undefined = by zoom, 0 = close-up, 1 = normal, 2 = far
  // 3 = finest (from about 90 pixels per metre on, only with high quality; option fine: false = never)
  begin(lod) {
    const z = this.gfx.U.uPxM.value, t = this.gfx.U.uTime.value; this.lod = lod ?? (z < 13 ? 2 : z < 45 ? 1 : 0); this.hi = lod === 3 || lod === undefined && z >= 88 && (this.fine ?? this.gfx.q.shadow > 2100); if (this.lod === 3) this.lod = 0; this.rush = lod === 3; if (this.jobs.size && !this.rush) this.work(this.hi ? 6 : 3); for (const b of this.batches.values()) b.n = 0; this.count = 0; this.pass++; for (let i = this.stills.length; i--;) { const s = this.stills[i]; if (this.pass - s.at > 3) { this.free.push(s.row); s.row = -2; this.stills[i] = this.stills[this.stills.length - 1]; this.stills.pop(); } }
    if (this.auto && this.clock !== null && t > this.clock) this.move(t - this.clock); this.clock = t; // falling things move by the clock of the picture as long as nobody calls tick()
  }
  row(clip, frame) { const c = this.clips[clip]; if (!c) throw new Error('soldiers: no clip ' + clip); return c.start + (c.loop ? ((frame % c.count) + c.count) % c.count : clamp(frame, 0, c.count - 1)) / (c.step || 1); }
  // Matrix of a figure or a thing: turned by yaw, then nose up by pitch, then right side down by roll
  place(x, y, z, yaw = 0, pitch = 0, roll = 0, k = 1, w = 1) { // k = size, w = how broad
    const c = cos(yaw), s = sin(yaw), cp = cos(pitch), sp = sin(pitch), m = this.m, q = k * w; m[0] = c * cp * q; m[1] = sp * q; m[2] = s * cp * q; m[4] = -c * sp * k; m[5] = cp * k; m[6] = -s * sp * k; m[8] = -s * q; m[9] = 0; m[10] = c * q; m[12] = x; m[13] = y; m[14] = z;
    if (roll) { const cr = cos(roll), sr = sin(roll); for (let i = 4; i < 7; i++) { const a = m[i], b = m[i + 4]; m[i] = a * cr + b * sr; m[i + 4] = b * cr - a * sr; } } return m;
  }
  // Matrix of a thing with the turning q (quaternion)
  pose3({ x, y, z, q }, k = 1) { const m = this.m, [a, b, c, d] = q; m[0] = (1 - 2 * (b * b + c * c)) * k; m[1] = 2 * (a * b + d * c) * k; m[2] = 2 * (a * c - d * b) * k; m[4] = 2 * (a * b - d * c) * k; m[5] = (1 - 2 * (a * a + c * c)) * k; m[6] = 2 * (b * c + d * a) * k; m[8] = 2 * (a * c + d * b) * k; m[9] = 2 * (b * c - d * a) * k; m[10] = (1 - 2 * (a * a + b * b)) * k; m[12] = x; m[13] = y; m[14] = z; return m; }
  put(kind, name, o, fa = 0, fb = 0, bl = 0, side = 0) { // writes one instance at the matrix of place(); row 0 leaves the model as it was built
    const b = this.batch(kind, name), i = b.n++, v = i * 4, t = o.heat || o.cloth !== M.cloth_snow && o.tint || DYE.get(o.cloth) || ONE; b.mat.set(this.m, i * 16); b.P[v] = o.cloth ?? M.cloth_west; b.P[v + 1] = o.burn || 0; b.P[v + 2] = 0; b.P[v + 3] = o.dirt ?? .6; const e = o.live ? null : o.lean; b.Q[v] = e ? e[0] : 0; b.Q[v + 1] = e ? e[1] : 0; b.Q[v + 2] = o.seed ?? .4; b.Q[v + 3] = o.highlight || 0;
    b.T[v] = t[0]; b.T[v + 1] = t[1]; b.T[v + 2] = t[2]; b.T[v + 3] = o.alpha ?? 1; b.A[v] = fa; b.A[v + 1] = fb; b.A[v + 2] = bl; b.A[v + 3] = side;
  }
  frames(o) { // the two rows of the texture and their blend
    if (o.weapon === 'manpads') { if (THIN[o.clipA]) o.clipA = THIN[o.clipA]; if (THIN[o.clipB]) o.clipB = THIN[o.clipB]; }
    const L = o.live, f = this.fr ||= [0, 0, 0]; if (L && L.row >= 0) { f[0] = L.row; f[2] = o.mix ?? 0; f[1] = f[2] > 0 ? this.row(o.clipA, o.frameA || 0) : L.row; return f; }
    if (L) { f[0] = f[1] = this.row(L.clip, 1e4); f[2] = 0; return f; } f[0] = o.still ? this.still(o.still) : this.row(o.clipA, o.frameA || 0); f[2] = o.clipB ? clamp(o.blend || 0, 0, 1) : 0; f[1] = f[2] > 0 ? this.row(o.clipB, o.frameB || 0) : f[0]; return f;
  }
  // o: { body, weapon, gear, cloth, side, x, y, z, yaw, pitch, roll, scale, build (how broad, about 1), clipA, frameA, clipB, frameB, blend, dy, tint, highlight, burn, alpha, tool, pack, helmet, wrap, laser, live }. weapon and gear: name or list of names.
  // side = 0 West, 1 East, 2 Rebels, 3, 4 (colour of the bands; by default from the body). The tool of a clip (shovel, stretcher, grenade ...) is added by itself, tool: null leaves it out.
  // pack: false = without rucksack, helmet: false = it was shot off (see hatOf, toss), laid: { x, y, z, q } = his weapon lies there on the ground, wrap: 'arm' | 'leg' | 'head' or a list = bandages. laser: false = off; veterans' rifles (name + '_v') show their beam when aimed while the lamps are on.
  push(o) {
    const L = o.live, w = L && o.mix === undefined ? L.at : o, side = o.side ?? SIDE(o.body || 'west'), f = this.frames(o), fa = f[0], fb = f[1], bl = f[2], clip = L ? null : bl > .5 ? o.clipB : o.clipA, caught = !!CLIP_GEAR[clip], gear = caught ? NONE : snowy(list(o.gear), o), wrap = list(o.wrap); // men with bound hands have lost helmet, rucksack and tools
    this.place(w.x, (w.y || 0) + (L && o.mix === undefined ? 0 : o.dy || 0), w.z, w.yaw || 0, w.pitch || 0, w.roll || 0, o.scale || 1, L ? L.w : o.build || 1);
    let n = o.body || 'west', bare = caught || o.helmet === false || wrap.includes('head'), flat = caught || o.pack === false || gear.length > 0 && gear.some(g => ON_BACK.has(g)); if (this.lod === 2) n = PLAIN.get(n) || n; if (bare || flat) { const k = bodyName(n, { pack: !flat, helmet: !bare }); n = BODIES[k] ? k : bare && BODIES[n + '_nh'] ? n + '_nh' : flat && BODIES[n + '_np'] ? n + '_np' : n; }
    if (o.fired && !L && o.weapon && this.gfx.U.uPxM.value > 28) this.eject(o);
    this.put('body', n, o, fa, fb, bl, side); for (const g of gear) if (g) this.put(GEAR[g] ? 'gear' : 'item', g, o, fa, fb, bl, side); for (const g of wrap) this.put('gear', 'wrap_' + g, o, fa, fb, bl, side); const cg = clip && CLIP_GEAR[clip]; if (cg && !gear.includes(cg)) this.put('gear', cg, o, fa, fb, bl, side);
    const arms = list(o.weapon), tool = o.tool === undefined ? CLIP_TOOL[clip] : o.tool; if (o.laid) this.pose3(o.laid, o.scale || 1); for (const g of arms) if (g) o.laid ? this.put('item', g, o, 0, 0, 0, side) : this.put('item', g, o, fa, fb, bl, side); if (tool && !L) this.put('item', tool, o, fa, fb, bl, side); this.count++;
    if (o.aiming && o.laser !== false && !L && this.gfx.U.uLit.value > .05) for (const g of arms) { const I = WINFO[g]; if (!I?.laser) continue; const p = this.point(this.tmp, o, B.wpn, I.laser), l = o.reach || 30; this.beam(p, { x: p.x + p.dx * l, y: p.y + p.dy * l, z: p.z + p.dz * l }, { tint: LASER[side === 1 ? 1 : 0] }); }
  }
  // One figure throws the shadows of all bodies while the models are the normal or the far ones: saves a drawing order for each kind of body
  shades() {
    let n = 0; for (const [k, b] of this.batches) if (b.n && k.startsWith('body/')) n += b.n; if (!n) return; let s = this.batches.get('gear/shade');
    if (!s || s.mesh.cap < n) { if (s) { this.gfx.scene.remove(s.mesh); this.gfx.uncast(s.mesh); s.mesh.geometry.dispose(); s.mesh.dispose(); } const mesh = this.figure(this.model('body', 'west', 2), max(this.cap, n + 32)), g = mesh.geometry.attributes; mesh.layers.disable(0); mesh.name = 'gear/shade'; this.gfx.scene.add(mesh); this.batches.set('gear/shade', s = { mesh, n: 0, tris: 0, mat: mesh.instanceMatrix.array, P: g.iP.array, Q: g.iQ.array, T: g.iT.array, A: g.iAn.array }); }
    for (const [k, b] of this.batches) if (b.n && k.startsWith('body/')) { s.mat.set(b.mat.subarray(0, b.n * 16), s.n * 16); for (const a of ['P', 'Q', 'T', 'A']) s[a].set(b[a].subarray(0, b.n * 4), s.n * 4); s.n += b.n; }
  }
  end() { const z = this.gfx.U.uPxM.value; if (z > 8) for (const q of this.loose) this.drop(q); if (z > 28) this.cases(z); if (this.lod) this.shades(); this.tris = 0; for (const b of this.batches.values()) { b.mesh.commit(b.n); this.tris += b.n * b.tris; } }

  // --- things without a man -------------------------------------------------------------------------------------------------------------------
  // o: { item, x, y, z, yaw, pitch, roll, rest: number of a resting position (helmet: 0 on its rim, 1 upside down, 2 and 3 on the side; rifle: 0 and 1 on its sides), cloth, tint, side, scale }. Call it between begin() and end().
  drop(o) { if (o.q) { this.pose3(o, o.scale || 1); this.put('item', o.item, o, 0, 0, 0, o.side || 0); return; } const r = o.rest === undefined ? null : restOf(o.item)[o.rest % restOf(o.item).length]; this.place(o.x, (o.y || 0) + (r ? r[2] : 0), o.z, o.yaw || 0, (o.pitch || 0) + (r ? r[1] * RAD : 0), (o.roll || 0) + (r ? r[0] * RAD : 0), o.scale || 1); this.put('item', o.item, o, 0, 0, 0, o.side || 0); }
  // Something flies off and stays lying: a helmet shot off a head (item: hatOf(body)), the rifle of a man blown away. x, y, z = where it starts, speeds in m/s. It is drawn by itself from now on; take it out of R.loose to remove it. R.tick(dt) moves it.
  toss(o, { vx = 0, vy = 2, vz = 0, spin = 9, ground = this.ground } = {}) {
    const r = Math.random, L = restOf(o.item), q = { yaw: r() * 6, pitch: 0, roll: 0, ...o, vx, vy, vz, g: ground, wy: (r() - .5) * spin, wp: (r() - .5) * spin, wr: (r() - .5) * spin * 1.6, to: L[floor(r() * L.length)], k: 0, hits: 0, still: false }; this.loose.push(q); if (this.loose.length > 200) this.loose.shift(); return q;
  }
  tick(dt) { this.auto = false; this.move(dt); }
  move(dt) {
    dt = min(dt, .1); this.fly(dt); for (const q of this.loose) {
      if (q.still) continue; const gy = q.g ? q.g(q.x, q.z) : 0;
      if (q.k > 0) { q.k = min(1, q.k + dt * 4.5); const u = ease(q.k); q.roll = q.r0 + wrap(q.to[0] * RAD - q.r0) * u; q.pitch = q.p0 + wrap(q.to[1] * RAD - q.p0) * u; q.y = mix(q.y0, gy + q.to[2], u); q.still = q.k >= 1; continue; }
      q.vy -= 9.81 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.yaw += q.wy * dt; q.pitch += q.wp * dt; q.roll += q.wr * dt; if (q.y > gy + .1 || q.vy > 0) continue;
      q.y = max(q.y, gy + .06); q.hits++; for (const k of ['vx', 'vz', 'wy', 'wp', 'wr']) q[k] *= .55; q.vy *= -.32; if (q.hits > 2 || q.vy < .5) { q.k = .01; q.r0 = wrap(q.roll); q.p0 = wrap(q.pitch); q.y0 = q.y; }
    }
    for (const f of this.falls) if (!f.T.still || f.t < FADE) { f.t += dt; f.T.step(dt); this.write(f); }
  }
  // Empty cartridges: push() lets them fly by itself whenever o.fired is set. They fall to R.ground, or to the level of the man's feet where he stands on a floor or in a trench, and stay for a while.
  eject(o) {
    const w = list(o.weapon)[0], I = WINFO[w]; if (!I?.port) return; const p = this.point(this.tmp, o, B.wpn, I.port), z = o.live ? o.live.at : o, yaw = o.yaw || 0, c = cos(yaw), s = sin(yaw), r = Math.random, g = this.ground ? this.ground(p.x, p.z) : z.y || 0, feet = (z.y || 0) + (o.dy || 0), [f, u, d] = I.eject, a = f + (r() - .5) * .9, b = d + (r() - .5) * .9, q = this.shells[this.shell] ||= {}; this.shell = (this.shell + 1) % 420;
    q.x = p.x; q.y = p.y; q.z = p.z; q.vx = c * a - s * b; q.vz = s * a + c * b; q.vy = u + r() * .7; q.g = (abs(g - feet) > .3 ? feet : g) + .006; q.yaw = r() * 6.3; q.pitch = r() * 3 - 1.5; q.wy = (r() - .5) * 40; q.wp = 12 + r() * 22; q.t = 0; q.still = false; q.item = I.shell; q.k = I.size;
  }
  // Row with a pose that was shown in the middle of a crossfade { from, clipA, frameA, clipB, frameB, w }: the next crossfade starts from it. The row is free again when nobody has drawn it for three pictures.
  still(s) {
    if (s.row < 0) {
      const D = this.anim.data, n = NB * 12, a = s.from && s.from.row >= 0 ? s.from.row : this.row(s.clipA, s.frameA), b = this.row(s.clipB, s.frameB), w = s.w; if (this.free.length < 48) return w > .5 ? b : a; const r = s.row = this.free.pop(), to = r * n, i = floor(a), j = floor(b), u = a - i, v = b - j, A = i * n, C = j * n, A1 = u > 0 ? A + n : A, C1 = v > 0 ? C + n : C;
      for (let k = 0; k < n; k++) D[to + k] = (D[A + k] * (1 - u) + D[A1 + k] * u) * (1 - w) + (D[C + k] * (1 - v) + D[C1 + k] * v) * w; if (this.sent) this.tex.addUpdateRange(to, n); this.tex.needsUpdate = true; s.from = null; this.stills.push(s);
    }
    s.at = this.pass; return s.row;
  }
  fly(dt) { for (const q of this.shells) { q.t += dt; if (q.still || q.t > 14) continue; q.vy -= 9.81 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.yaw += q.wy * dt; q.pitch += q.wp * dt; if (q.y > q.g || q.vy > 0) continue; q.y = q.g; q.vx *= .5; q.vz *= .5; q.wy *= .5; q.wp *= .4; q.vy *= -.34; if (q.vy < .45) { q.still = true; q.pitch = 0; } } }
  cases(z) { const o = this.so ||= { alpha: 1, dirt: .3 }, k = clamp(190 / z, 1, 1.8); for (const q of this.shells) { if (q.t > 14) continue; o.alpha = min(1, 14 - q.t); this.place(q.x, q.y, q.z, q.yaw, q.pitch, 0, q.k * k); this.put('item', q.item, o); } }
  // A line between two points { x, y, z }. sag = how far the middle hangs down in m, r = half thickness; ground(x, z) keeps it from sinking in.
  rope(a, b, { sag = .15, r = .014, n = 10, tint = ROPE, ground = this.ground } = {}) {
    const z = this.gfx.U.uPxM.value; if (z < 7) return; r = max(r, .5 / z); let px, py, pz; const o = this.ro ||= { cloth: M.canvas }; o.tint = tint;
    for (let i = 0; i <= n; i++) { const t = i / n, x = mix(a.x, b.x, t), w = mix(a.z, b.z, t); let y = mix(a.y, b.y, t) - sag * 4 * t * (1 - t); if (ground) y = max(y, ground(x, w) + r); if (i) this.line('cord', px, py, pz, x, y, w, r, o); px = x; py = y; pz = w; }
  }
  beam(a, b, { r = .003, tint = LASER[0], alpha = .8 } = {}) { const o = this.bo ||= { cloth: M.glass_lit }; o.tint = tint; o.alpha = alpha; this.line('beam', a.x, a.y, a.z, b.x, b.y, b.z, max(r, .45 / this.gfx.U.uPxM.value), o); }
  line(item, x, y, z, x1, y1, z1, r, o) { const m = this.m, X = x1 - x, Y = y1 - y, Z = z1 - z, l = Math.hypot(X, Y, Z) || 1e-6, h = Math.hypot(X, Z), a = h > 1e-5 ? -Z / h : 0, c = h > 1e-5 ? X / h : 1; m[0] = X; m[1] = Y; m[2] = Z; m[4] = -Y * c / l * r; m[5] = (Z * -a + X * c) / l * r; m[6] = Y * a / l * r; m[8] = a * r; m[9] = 0; m[10] = c * r; m[12] = x; m[13] = y; m[14] = z; this.put('item', item, o); }

  // --- men who fall by physics (art/soldiers/tumble.js) ------------------------------------------------------------------------------------------------
  // Lets the man that push(o) shows fall from the pose he is in. v = his speed [x, y, z] in m/s, env = what is around him (falls.js), tone, hold, sling, seed: see Tumble; gun: false = there is nothing in his hands.
  // Put the result into his state as o.live: from then on push() shows him where it takes him. f.T is the body: T.hit(), T.blast(), T.pull(), T.still = has come to rest. R.tick(dt) moves him. free(f) when he is taken away. null = no room
  fall(o, { v = [0, 0, 0], env, tone = .3, hold = .4, sling = 0, seed = (Math.random() * 1e6) | 0, gun = true, pack = true } = {}) {
    const row = this.room(); if (row < 0) return null; const L = o.live, w = L && o.mix === undefined ? L.at : o, at = { x: w.x, y: (w.y || 0) + (w === o ? o.dy || 0 : 0), z: w.z, yaw: 0 }, k = o.scale || 1, c = this.clips[o.clipA], n = NB * 12, D = this.anim.data, P = this.pose(o), was = L || o.still ? null : this.pose({ ...o, frameA: (o.frameA || 0) - 1, frameB: (o.frameB || 0) - 1 }), s = Math.hypot(v[0], v[2]), arm = list(o.weapon)[0];
    const T = new Tumble(P, { was, gap: c?.speed && s > .3 ? abs(c.speed) / s / 30 : 1 / 30, turn: euler(-(w.yaw || 0) / RAD, -(w.pitch || 0) / RAD, (w.roll || 0) / RAD), x: at.x, y: at.y, z: at.z, k, w: L ? L.w : o.build || 1, v, env, tone, hold, sling, seed, pack, gun: gun && arm && P.sw > .5 ? this.ends(arm) : null });
    const f = { row, at, k, T, w: 1, t: 0, D: new Float32Array(n) }; T.write(D, row * n, at.x, at.y, at.z); this.seen(o, w, f.D); for (let i = 0; i < n; i++) f.D[i] -= D[row * n + i]; if (!T.gun) f.D.fill(0, B.wpn * 12, B.wpn * 12 + 12); f.D.fill(0, B.prop * 12, B.prop * 12 + 12); this.falls.push(f); this.write(f); return f;
  }
  // The bones as push(o) shows them, turned and leaned as he is: 12 numbers each
  seen(o, w, out) {
    const [fa, fb, bl] = this.frames(o), D = this.anim.data, n = NB * 12, i = floor(fa), j = floor(fb), u = fa - i, v = fb - j, e = o.live ? null : o.lean, b = o.live ? o.live.w : o.build || 1, m = this.place(0, 0, 0, w.yaw || 0, w.pitch || 0, w.roll || 0, 1, 1), M = new Float64Array(12);
    for (let q = 0; q < n; q += 12) { for (let a = 0; a < 12; a++) { const k = q + a; M[a] = (D[i * n + k] * (1 - u) + (u > 0 ? D[(i + 1) * n + k] * u : 0)) * (1 - bl) + (bl > 0 ? (D[j * n + k] * (1 - v) + (v > 0 ? D[(j + 1) * n + k] * v : 0)) * bl : 0); } for (let a = 0; a < 4; a++) { const y = M[4 + a], x = (M[a] + (e ? e[0] * y : 0)) * b, z = (M[8 + a] + (e ? e[1] * y : 0)) * b; for (let r = 0; r < 3; r++) out[q + r * 4 + a] = m[r] * x + m[4 + r] * y + m[8 + r] * z; } } return out;
  }
  // The thing in his hands besides the weapon, as push(o) shows it
  toolOf(o) { return o.live ? null : o.tool === undefined ? CLIP_TOOL[o.blend > .5 && o.clipB ? o.clipB : o.clipA] : o.tool; }
  // Where a weapon ends, measured from its grip: muzzle, butt, lowest point
  ends(name) { return (this.gunEnds ||= {})[name] ||= (() => { const p = this.model('item', name, 1).pos; let a = 0, b = 0, c = 0; for (let i = 0; i < p.length; i += 3) { if (p[i] > p[a]) a = i; if (p[i] < p[b]) b = i; if (p[i + 1] < p[c + 1]) c = i; } return { muzzle: [p[a] - .02, p[a + 1], 0], butt: [p[b] + .03, p[b + 1], 0], mag: [p[c], p[c + 1] + .02, 0] }; })(); }
  // A row of the texture for one more pose; when hardly any are left, somebody has to give his up (spill)
  room() { if (this.free.length < 80) this.spill?.(); return this.free.length > 48 ? this.free.pop() : -1; }
  let_(f) { const i = this.falls.indexOf(f); if (i >= 0) this.falls.splice(i, 1); if (f.row >= 0) this.free.push(f.row); f.row = -1; }
  write(f) { const n = NB * 12, a = f.row * n, D = this.anim.data; f.T.write(D, a, f.at.x, f.at.y, f.at.z); if (f.t < FADE) { const u = (1 - f.t / FADE) ** 2; for (let i = 0; i < n; i++) D[a + i] += f.D[i] * u; } this.sendRow(f.row); }
  sendRow(r) { const n = NB * 12; if (this.sent) this.tex.addUpdateRange(r * n, n); this.tex.needsUpdate = true; }
  // Where a man must stand so that this frame of a clip lies like the body (f of fall(), or what push() got): same hips, same direction to the head
  lieAt(f, clip, frame) {
    const T = f.T, k = T ? f.k : f.scale || 1, o = { clipA: clip, frameA: frame, x: 0, y: 0, z: 0, yaw: 0, scale: k }, a = this.point({}, o, B.pelvis, REST[B.pelvis]), b = this.point({}, o, B.head, REST[B.head]), p = T ? { x: T.P[0] * k, z: T.P[2] * k } : this.point({}, f, B.pelvis, REST[B.pelvis]), q = T ? { x: T.P[6] * k, z: T.P[8] * k } : this.point({}, f, B.head, REST[B.head]), yaw = atan2(q.z - p.z, q.x - p.x) - atan2(b.z - a.z, b.x - a.x), c = cos(yaw), s = sin(yaw), x = p.x, z = p.z; return { x: x - (c * a.x - s * a.z), z: z - (s * a.x + c * a.z), yaw: wrap(yaw), hx: x, hz: z };
  }
  // The pose of a body as seen by a man who stands at p { x, y, z, yaw, pitch }, and the place of the weapon in the world
  from(o, p) { const w = o.live && o.mix === undefined ? o.live.at : o, k = o.scale || 1, P = this.pose(o), y = (w.y || 0) + (w === o ? o.dy || 0 : 0), a = euler(-(w.yaw || 0) / RAD, -(w.pitch || 0) / RAD, 0), i = qinv(euler(-(p.yaw || 0) / RAD, -(p.pitch || 0) / RAD, 0)), t = qmul(i, a), d = rot(i, [(w.x - p.x) / k, (y - p.y) / k, (w.z - p.z) / k]); for (let b = 0; b < NB; b++) { const v = rot(t, P.x[b]); P.x[b] = [v[0] + d[0], v[1] + d[1], v[2] + d[2]]; P.q[b] = qmul(t, P.q[b]); } return P; }
  laid(f) { const P = f.T.P, Q = f.T.Q, k = f.k; return f.T.gun ? { x: P[GUN * 3] * k, y: P[GUN * 3 + 1] * k, z: P[GUN * 3 + 2] * k, q: [...Q.subarray(GUN * 4, GUN * 4 + 4)] } : null; }
  // The pose of push(o) with its two clips turned into each other bone by bone: the straight mix of the graphics card shrinks an arm that swings far
  two(o, E) { const t = o.clipB ? clamp(o.blend || 0, 0, 1) : 0; if (!t) return this.pose(o); const k = o.clipA + '>' + o.clipB; if (E.pair !== k) { E.pair = k; E.turn = []; } return blendPose(this.pose({ ...o, clipB: null, blend: 0 }), this.pose({ ...o, clipA: o.clipB, frameA: o.frameB, clipB: null, blend: 0, still: null }), t, new Pose(), E.turn); }
  // No bone turns faster than a limb that falls, seen from the picture before (E.last). Two blends at once, or one that has to change its way round because the pose it goes to has turned on, would throw a leg about in one picture. E.late = something has not yet arrived; E.over = seconds since all blends have ended, from then on it may go faster. held = the rifle goes with the hand
  calm(P, o, E, dt, held) {
    const a = euler(-(o.yaw || 0) / RAD, -(o.pitch || 0) / RAD, 0), L = E.last || E.P && { a, q: E.P.q }, H = B.handR, W = B.wpn; E.late = false;
    if (L) { const t = qmul(qinv(a), L.a), most = min(3, SWING * dt * (1 + 4 * (E.over || 0))) / 2, c = cos(most), h = P.x[H], q0 = P.q[H]; for (let b = 0; b < W; b++) { const q = qmul(t, L.q[b]), p = P.q[b], d = abs(q[0] * p[0] + q[1] * p[1] + q[2] * p[2] + q[3] * p[3]); if (d < c) { P.q[b] = slerp(q, p, most / Math.acos(d)); E.late = true; } } if (E.late) { P.place(0); if (held && P.sw > .5) { const d = qmul(P.q[H], qinv(q0)), v = rot(d, P.x[W].map((x, i) => x - h[i])); P.x[W] = v.map((x, i) => x + P.x[H][i]); P.q[W] = qmul(d, P.q[W]); } } }
    E.last = { a, q: P.q.map(q => [...q]) };
  }
  // A pose put together for this picture: what the clips show, mixed with the pose E.P he comes from (E.u 0..1), and a hand that takes his rifle up from the ground: E.gun { x, y, z, q }, E.t = seconds since he began to. Changes o so that push() shows it. dt = time since the last picture. false = no room
  blend(o, E, dt) {
    if (!(E.row >= 0) && (E.row = this.room()) < 0) return false; let P = this.two(o, E); const k = o.scale || 1, y = (o.y || 0) + (o.dy || 0); if (E.u < 1 && E.P) { const w = P.sw, x = P.x[B.wpn], q = P.q[B.wpn], a = E.P.x[B.wpn]; const e = ease(E.u); P = !E.mid ? blendPose(E.P, P, e, new Pose(), E.way ||= []) : e < .5 ? blendPose(E.P, E.mid, e * 2, new Pose(), E.way ||= []) : blendPose(E.mid, P, e * 2 - 1, new Pose(), E.wa2 ||= []); if (E.mid) for (const x of P.x) x[1] += .4 * e * (1 - e); P.sw = w; P.x[B.wpn] = x; P.q[B.wpn] = q; if (!E.gun && E.P.sw > .5) { const u = ease(E.u); P.x[B.wpn] = a.map((v, i) => mix(v, x[i], u)); P.q[B.wpn] = slerp(E.P.q[B.wpn], q, u); } }
    if (E.gun) {
      const G = E.gun, i = qinv(euler(-(o.yaw || 0) / RAD, -(o.pitch || 0) / RAD, 0)), g = rot(i, [(G.x - o.x) / k, (G.y - y) / k, (G.z - o.z) / k]), gq = qmul(i, G.q), W = B.wpn, H = B.handR, S = P.x[B.armR], a = ease(clamp(E.t / .42, 0, 1)), b = ease(clamp((E.t - .42) / .5, 0, 1)), far = len(g.map((v, j) => v - S[j])), pull = far > .5 ? (1 - .5 / far) * a : 0; // out of reach: he draws it nearer by the sling
      const G0 = this.hand0 ||= (() => { const Z = this.pose({ clipA: 'idle_crouch', frameA: 0 }), i = qinv(Z.q[W]); return { q: qmul(i, Z.q[H]), x: rot(i, Z.x[H].map((v, j) => v - Z.x[W][j])) }; })(), T = E.arm ||= [], hx = P.x[H], hq = P.q[H], el = P.x[B.foreR].map((v, j) => v - (S[j] + hx[j]) / 2); // how a hand holds the grip; in the end it is where the clip has it
      const at = g.map((v, j) => mix(mix(v, j === 1 ? v : S[j], pull), P.x[W][j], b) + (j === 1 ? .1 * b * (1 - b) : 0)), q = slerpBy(gq, P.q[W], b, T, 40), hold = b > 0 || a >= 1 ? 1 : a; P.x[W] = at; P.q[W] = q;
      if (hold > 0 && b < 1) { const X = P.clone(), t = rot(q, G0.x).map((v, j) => mix(v + at[j], hx[j], b)), pole = norm(rot(P.q[B.chest], [-.3, -.4, .85]).map((v, j) => mix(v, el[j] / (len(el) || 1), b))); armIK(X, 'R', t, slerpBy(qmul(q, G0.q), hq, b, T, 41), pole); for (const n of ['clavR', 'armR', 'foreR', 'handR']) { const n1 = B[n]; P.q[n1] = slerpBy(P.q[n1], X.q[n1], hold, T, n1); } P.place(B.clavR); }
    }
    this.calm(P, o, E, dt, !E.gun || E.t >= .42);
    skin(P, this.anim.data, E.row * NB * 12); this.sendRow(E.row); o.live = E; E.at = E.at || {}; E.at.x = o.x; E.at.y = y; E.at.z = o.z; E.at.yaw = o.yaw; E.at.pitch = o.pitch || 0; E.w = o.build || 1; o.mix = undefined; o.laid = undefined; return true;
  }
  // Half way between two poses that lie on opposite sides: on his side, all limbs turned the same way about the line from the hips to the head
  side(a, b) { const d = norm(a.x[B.head].map((v, i) => v - a.x[B.pelvis][i])), q = qmul(b.q[B.pelvis], qinv(a.q[B.pelvis])), s = (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) * q[3] < 0 ? -1 : 1, h = Math.SQRT1_2, A = [d[0] * h * s, d[1] * h * s, d[2] * h * s, h], C = [-A[0], -A[1], -A[2], h], P = new Pose(); for (let i = 0; i < NB; i++) P.q[i] = slerp(qmul(A, a.q[i]), qmul(C, b.q[i]), .5); P.x[0] = a.x[0].map((v, i) => (v + b.x[0][i]) / 2); P.sw = b.sw; P.sp = b.sp; return P.place(0); }
  pose(o, P = new Pose()) { // the bones of the figure that push(o) shows
    const D = this.anim.data, [fa, fb, bl] = this.frames(o), m = new Float64Array(12), take = (r, w, b) => { const i = floor(r), u = r - i; for (const [f, q] of [[i, w * (1 - u)], [i + 1, w * u]]) if (q > 1e-6) for (let j = 0, k = (f * NB + b) * 12; j < 12; j++) m[j] += q * D[k + j]; };
    for (let b = 0; b < NB; b++) { m.fill(0); take(fa, 1 - bl, b); if (bl > 0) take(fb, bl, b); const X = [m[0], m[4], m[8]], Y = [m[1], m[5], m[9]], r = REST[b], big = len(X) > .3; P.x[b] = [0, 4, 8].map(i => m[i] * r[0] + m[i + 1] * r[1] + m[i + 2] * r[2] + m[i + 3]); if (big) P.q[b] = frame([1, 0, 0], [0, 1, 0], norm(X), norm(Y)); if (b === B.wpn) P.sw = big ? 1 : 0; if (b === B.prop) P.sp = 0; } return P;
  }

  // --- where things are ---------------------------------------------------------------------------------------------------------------------------
  // World position of a point fixed to a bone, for the same state object that push() gets. Writes x, y, z and the bone's forward direction dx, dy, dz.
  point(out, o, bone, p) {
    const D = this.anim.data, [fa, fb, bl] = this.frames(o), R = [0, 0, 0], F = [0, 0, 0], one = (r, w) => { const i = floor(r), u = r - i; for (const [f, q] of [[i, w * (1 - u)], [i + 1, w * u]]) { if (q < 1e-5) continue; const k = (f * NB + bone) * 12; for (let a = 0; a < 3; a++) { const j = k + a * 4; R[a] += q * (D[j] * p[0] + D[j + 1] * p[1] + D[j + 2] * p[2] + D[j + 3]); F[a] += q * D[j]; } } };
    one(fa, 1 - bl); if (bl > 0) one(fb, bl); this.local(out, o, R); const x = out.x, y = out.y, z = out.z; this.local(out, o, F, 0); const l = Math.hypot(out.x, out.y, out.z) || 1; out.dx = out.x / l; out.dy = out.y / l; out.dz = out.z / l; out.x = x; out.y = y; out.z = z; return out;
  }
  // World position of a point given in the man's own axes (metres ahead, up, to the right); at = 0: only a direction
  local(out, o, v, at = 1) { const w = o.live && o.mix === undefined ? o.live.at : o, c = cos(w.yaw || 0), s = sin(w.yaw || 0), cp = cos(w.pitch || 0), sp = sin(w.pitch || 0), k = o.scale || 1, b = o.live ? o.live.w : o.build || 1, e = o.live ? null : o.lean, u = e ? at ? max(v[1], 0) : v[1] : 0, V = (e ? v[0] + e[0] * u : v[0]) * b, r = (e ? v[2] + e[1] * u : v[2]) * b, x = V * cp - v[1] * sp, y = V * sp + v[1] * cp; out.x = (c * x - s * r) * k + at * w.x; out.y = y * k + (at ? (w.y || 0) + (w === o ? o.dy || 0 : 0) : 0); out.z = (s * x + c * r) * k + at * w.z; return out; }
  muzzle(out, o, rear = false) { const w = list(o.weapon)[0] || 'rifle_west', I = WINFO[w] || WINFO.rifle_west; return this.point(out, o, B[I.bone || 'wpn'], rear && I.rear ? I.rear : I.muzzle); }
  lamp(out, o) { const I = WINFO[list(o.weapon)[0]]; return I?.light ? this.point(out, o, B.wpn, I.light) : null; } // the light on a veteran's rifle, null = he has none
  grip(out, o) { const c = this.clips[o.clipA]; if (c.rope) return this.local(out, o, c.rope); const a = this.point({}, o, B.handL, REST[B.handL]), b = this.point(out, o, B.handR, REST[B.handR]); out.x = (a.x + b.x) / 2; out.y = (a.y + b.y) / 2; out.z = (a.z + b.z) / 2; return out; } // where a rope meets the hands: ends for rope()
}

// ------------------------------------------------------------------------------------------------------------------------------------------
// Turns the simple state of a soldier into blended clips. State fields, all optional:
//   stance 'stand' | 'crouch' | 'prone';  move  speed over ground in m/s;  aim  weapon up;  shot  seconds since the last shot;  hit  seconds since something struck him or close by
//   kind 'rifle' | 'mg' | 'rpg' | 'atgm' (shoulder launcher);  armed  false = without weapon (medics, freed prisoners);  jam  clears a stoppage;  hurt  limps, crawls wounded;  stunned  dazed by a flash or a blast
//   yaw  his direction in rad (as for push): he takes steps when he turns on the spot and leans into bends;  supp  0..1 fire that he is under: ducks and flinches when it jumps;  struck  seconds since a bullet hit him: staggers
//   cover 'trench' (rest = height of the edge above his feet: 1.13 on the step of a fire trench, .88 in a rifle pit, more than 1.36 = he stands on the floor; stands .34 m from the wall) | 'wall' (leans on sandbags: rest = their height, ahead = distance of their face; move him out.fwd metres forward) | 'floor' (in a trench, but not at its edge) | 'window' | 'left' | 'right' | 'low' | 'stack' (behind another man, hand on his shoulder) | 'wall_left' | 'wall_right' (first man of a stack, that shoulder at the wall);  pinned  head down (with aim: fires blindly round or over the cover)
//   action  clip name, or 'reload' | 'throw' (picks the clip by stance and weapon); time  seconds since it began, len  seconds it takes in the game (both keep it in step with the game). clips[name].ev = frame in which the thing leaves the hand
//   carry 'crate' | 'mg' | 'front' | 'back' (stretcher) | 'drag' | 'man' (over the shoulder) | 'arms';  carried 'shoulder' | 'arms' | 'stretcher' | 'drag' | 'rope' = the man at the other end;  lead  AnimState of the partner whose steps he takes over, offset  part of a loop later
//   rope 'throw' | 'haul' | 'grab' | 'tow', pull  speed of the rope;  prisoner 'bound' | 'up' (hands);  sit 'wounded' | 'rest';  ride  on top of a vehicle (with aim: fires);  mount  at a gun on a mount;  hatch 'out' | 'in' | 'idle';  ladder  (move = speed upwards)
//   water  depth in m: wades, from 1.25 m on swims (the figure is lifted to the surface);  fall  in the air;  blown 'back' | 'front' | true  thrown down alive, gets up when it ends
//   down  lies wounded (falls first, gets up when it ends), call  waves for help;  dead 'back' | 'front' | 'side' | 'blast' | 'fall' | 'drown';  from  where the explosion was, seen from him in rad (0 ahead, + right), near  right under him
// Steps follow the distance covered, so feet do not slide; every man has his own rate, phase and habits. out goes straight into SoldierRenderer.push().
const GAIT = new Set(['gun_carry', 'walk', 'walk_aim', 'jog', 'run', 'run_b', 'crouch_run', 'crouch_jog', 'sprint', 'sprint_b', 'mg_carry_run', 'crouch_walk', 'limp', 'limp_run', 'carry_crate_run', 'carry_front', 'carry_back', 'drag', 'crawl', 'wounded_crawl', 'dragged', 'stack_walk', 'prisoner_walk', 'surrender_walk', 'walk_free', 'run_free', 'crouch_run_free', 'wade', 'carry_man', 'carried', 'carry_arms', 'carried_arms', 'towed', 'swim', 'ladder']);
const FIRE = { aim_stand: 'fire_stand', aim_crouch: 'fire_crouch', aim_prone: 'fire_prone', aim_trench: 'fire_trench', aim_trench_lo: 'fire_trench_lo', window_aim: 'fire_window', peek_left: 'fire_left', peek_right: 'fire_right', mg_prone_aim: 'mg_prone_fire', rpg_aim: 'rpg_fire', rpg_aim_stand: 'rpg_fire_stand', atgm_shoulder: 'atgm_fire', rpg_trench: 'rpg_trench_fire', atgm_trench: 'atgm_trench_fire', rpg_trench_lo: 'rpg_trench_lo_fire', atgm_trench_lo: 'atgm_trench_lo_fire', gunner: 'gunner_fire', sit_aim: 'sit_fire', sit_rpg: 'sit_rpg_fire', blindfire_over: 'blindfire_over_shot', blindfire_left: 'blindfire_left_shot', blindfire_right: 'blindfire_right_shot' };
const CARRY = { shell: 'gun_carry', crate: 'carry_crate_run', front: 'carry_front', back: 'carry_back', drag: 'drag', man: 'carry_man', arms: 'carry_arms' }, CARRIED = { shoulder: 'carried', arms: 'carried_arms', stretcher: 'on_stretcher', drag: 'dragged', rope: 'towed' }, ROPES = { throw: 'rope_throw', haul: 'rope_haul', grab: 'rope_grab', tow: 'towed' };
const WALKS = { prisoner_kneel: 'prisoner_walk', surrender: 'surrender_walk', stack: 'stack_walk' }, COVERED = { low: 'blind', stack: 'stack', wall_left: 'wall_left', wall_right: 'wall_right' }, BLIND = { low: 'blindfire_over', left: 'blindfire_left', right: 'blindfire_right' }, HEAVY = k => k === 'rpg' || k === 'atgm', EDGED = c => c === 'trench' || c === 'wall';
const LEVEL = c => /prone|crawl|^down|dragged|on_str|towed|rope_grab|^death|^blown|^fall_l|^roll|^carried|lifted|^float|^drown/.test(c) ? 2 : /crouch|blind$|fire_over|radio|drone|rpg_aim$|rpg_fire$|at_reload|atgm_[^t]|heal|hammer|mortar_idle|climb|jump|plant|prisoner_k|^sit_w|^sit_rest|bandage/.test(c) ? 1 : 0; // at the end of the clip: 0 upright, 1 kneeling or bent, 2 lying
const BELOW = /^(towed|rope_grab|dragged|on_str|carried|lifted|downed_[lc])/, ONBACK = /^(death|blown|fall_land)_back/; // lies on his back or is carried: gets up through get_up, is laid hold of without a change of stance
const BACKS = /^(downed_[lc]|dragged|towed|rope_grab|get_up|death_back|blown_back|fall_land_back)/, BELLY = /prone|crawl|^downed_front|^death_front|^blown_front|^roll|^dive/; // lying on his back, on his belly: from one to the other he rolls over (falls.js)
const AFTER = /^(throw|plant|rope_t|lift|help|signal|roll)/, GROUND = /^(roll|rope_grab|lifted|pulled_up|get_up)/; // begin only in the right stance; vaults, jumps, dives and the like break in at once
const UPRIGHT = /^(trench|wall|window|floor)$/; // nobody lies down on a fire step, across the floor of a trench, behind a parapet or under a window: his arms would be in the wall; "prone" means head down there
const TURN = 100 * RAD, FIXED = /^(trench|window|stack|wall|low)/, WAITS = ['idle_stand', 'idle_stand2', 'idle_stand3']; // TURN: angle per loop of the turning steps
const SOFT = /^(get_up|pulled_up|lift|rope_grab|sit_w|sit_rest|towed|dragged|on_str|carried|bandage)/; // long crossfade
const LATE = { death_back: 8, death_side: 8, death_front: 11, death_blast: 2, death_blast_b: 3, death_blast_c: 3, death_blast_e: 3 }; // first frame of a death for men who knelt
const TRAITS = new Map(), about = c => { let t = TRAITS.get(c); if (!t) TRAITS.set(c, t = { level: LEVEL(c), gait: GAIT.has(c), below: BELOW.test(c), back: BACKS.test(c), belly: BELLY.test(c), onback: ONBACK.test(c), turn: /^turn/.test(c), quick: /^(fall|blown|death|flinch|stagger|trench_duck)/.test(c), timed: /reload|^jam/.test(c), water: /^(swim|drown|float)/.test(c), after: AFTER.test(c), ground: GROUND.test(c), idle: /^(idle|duck)/.test(c), jam: /^jam/.test(c), flinch: /^flinch/.test(c), stagger: /^stagger/.test(c) }); return t; };
// Height of the hips in every frame of every clip
const hips = a => { const D = a.data, p = REST[B.pelvis]; for (const c of Object.values(a.clips)) { if (c.hip) continue; const h = c.hip = new Float32Array(c.count); for (let i = 0; i < c.count; i++) { const k = ((c.start + floor(i / (c.step || 1))) * NB + B.pelvis) * 12 + 4; h[i] = D[k] * p[0] + D[k + 1] * p[1] + D[k + 2] * p[2] + D[k + 3]; } } };
export class AnimState {
  constructor(clips, seed = floor(performance.now() * 1000) & 0xffff) {
    this.c = clips; let s = (seed * 2654435761) >>> 0 || 1; this.rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; for (let i = 0; i < 4; i++) this.rnd();
    this.rate = .94 + this.rnd() * .12; this.alt = this.rnd() < .4; this.phase = this.rnd(); this.cur = null; this.old = null; this.t = 1; this.d = 1; this.tr = 0; this.level = 0; this.gear = 0; this.kick = 1; this.lastShot = 9; this.shotF = 0; this.fell = 0; this.face = 'back'; this.how = 'death_'; this.end = null; this.one = null; this.moving = false; this.dy = 0; this.fwd = 0; this.habit = floor(this.rnd() * 3); this.yaw = undefined; this.tv = 0; this.da = 0; this.turning = 0; this.v = 0; this.lx = this.ly = this.vx = this.vy = 0; this.supp = 0; this.near = 9; this.nearK = 0; this.struck = 9; this.hit = 9; this.w = 0; this.over = undefined; this.idleF = undefined; this.out = { clipA: 'idle_stand', frameA: 0, clipB: null, frameB: 0, blend: 0, dy: 0, fwd: 0, still: null, aiming: false, fired: false, lean: [0, 0], seed: this.rnd() };
  }
  // Which set of clips fits the edge of the trench: 0 fire step (1.13 m above his feet), 1 rifle pit (.88 m, crouched), 2 he stands on the floor and cannot look out
  step(s) { const h = s.rest ?? 1.13; return h > 1.36 ? 2 : h < 1 ? 1 : 0; }
  ended() { return this.cur.f >= this.c[this.cur.clip].count - 1.5; }
  // The clip of a state that stands for one clip
  act(s, st, v) {
    let a = s.prisoner ? s.prisoner === 'up' ? 'surrender' : 'prisoner_kneel' : s.carried ? CARRIED[s.carried] : s.rope ? ROPES[s.rope] : s.hatch ? s.hatch === 'out' || s.hatch === 'in' ? 'hatch_' + s.hatch : 'hatch_idle' : s.ride ? 'sit_ride' : s.mount ? 'gunner' : s.ladder ? 'ladder' : s.sit ? s.sit === 'rest' ? 'sit_rest' : 'sit_wounded' : s.stunned ? 'stunned' : s.jam ? 'jam_' + (EDGED(s.cover) ? 'crouch' : st) : s.action; if (!a) return null;
    if (a === 'reload') a = HEAVY(s.kind) ? 'at_reload' : EDGED(s.cover) && this.step(s) < 2 ? 'reload_trench' : 'reload_' + st; else if (a === 'throw' && st !== 'stand') a = 'throw_crouch'; else if (a === 'sit_ride' && s.aim) a = HEAVY(s.kind) ? 'sit_rpg' : 'sit_aim'; else if (v > .12 && WALKS[a]) a = WALKS[a]; return this.c[a] ? a : null;
  }
  death(s) {
    if (s.water > 1.25) return s.dead === 'drown' ? 'drown' : 'float'; const V = n => n + ['', '_b', '_c', '_d'][floor(this.rnd() * 4)]; if (this.fell) return V('death_' + this.face); if (s.dead === 'fall' || this.cur?.clip === 'fall_air') return this.rnd() < .5 ? 'fall_land' : 'fall_land_back';
    if (s.dead === 'blast') { if (this.level === 2) return 'death_blast_f'; if (s.near || s.from === undefined && this.rnd() < .12) return 'death_blast_e'; const a = wrap(s.from ?? this.rnd() * 6.283), q = abs(a); return q < .8 ? 'death_blast' : q > 2.3 ? 'death_blast_b' : a > 0 ? 'death_blast_c' : 'death_blast_d'; }
    if (this.level === 2) return V('death_front'); if (s.dead === 'side') return this.rnd() < .5 ? 'death_side' : 'death_side_b'; if (this.c['death_' + s.dead] && s.dead !== 'front' && s.dead !== 'back') return 'death_' + s.dead; // no two men of a group lie there alike
    return this.level === 0 && this.rnd() < .24 ? this.rnd() < .5 ? 'death_fold' : 'death_fold_b' : V(s.dead === 'front' ? 'death_front' : 'death_back');
  }
  // The clip that fits the state
  pick(s) {
    const v = abs(s.move || 0), low = s.stance === 'prone' && UPRIGHT.test(s.cover), st = low ? 'crouch' : s.stance || 'stand', lying = this.level === 2, act = this.act(s, st, v), free = s.armed === false; this.one = act && !this.c[act].loop ? act : null;
    if (s.dead) return this.end ||= this.death(s); this.end = null; const cc = this.cur?.clip; if (cc && (about(cc).below || about(cc).onback && this.ended())) { this.fell = 2; this.face = 'back'; } if (s.fall) return 'fall_air'; if (s.water > 1.25) { this.fell = 0; return v > .12 ? 'swim' : 'swim_idle'; }
    if (s.down || s.blown) { // falls on the back or on the face; a man who was lying stays on his belly
      if (!this.fell) { this.fell = lying ? 2 : 1; this.how = this.cur?.clip === 'fall_air' ? 'fall_land' : s.blown ? 'blown_' : 'death_'; this.face = lying ? 'front' : s.blown === 'back' || s.blown === 'front' ? s.blown : s.from !== undefined ? abs(wrap(s.from)) < PI / 2 ? 'back' : 'front' : this.rnd() < .35 ? 'front' : 'back'; }
      const F = this.how === 'fall_land' ? this.face === 'back' ? 'fall_land_back' : 'fall_land' : this.how + this.face; if (this.fell === 1 && this.cur?.clip === F && this.ended()) this.fell = 2;
      return act || (this.fell === 1 || !s.down && this.cur?.clip === F ? F : this.face === 'front' ? 'downed_front' : s.call ? 'downed_call' : 'downed_lie');
    }
    if (this.fell) { if (this.face === 'front' || act && BELOW.test(act) || act === 'pulled_up' || this.cur?.clip === 'get_up' && this.ended()) this.fell = 0; else return 'get_up'; }
    if (act) return act; const carry = CARRY[s.carry]; if (carry) { this.moving = v > .1; return carry; }
    if (v > (this.moving ? .08 : .2)) {
      this.moving = true; if (st === 'prone') return s.hurt ? 'wounded_crawl' : 'crawl'; if (s.water > .75) return 'wade'; if (s.hurt) return v > 1.2 ? 'limp_run' : 'limp'; if (s.cover === 'stack' && v < 1.6) return 'stack_walk';
      const g = this.gear, up = (x, lim) => v > (g >= x ? lim * .92 : lim * 1.05); if (st === 'crouch') { this.gear = up(3, 2.4) ? 3 : up(2, 1.45) ? 2 : 1; return free ? this.gear > 1 ? 'crouch_run_free' : 'walk_free' : ['crouch_walk', 'crouch_jog', 'crouch_run'][this.gear - 1]; }
      this.gear = up(4, 4.35) ? 4 : up(3, 2.6) ? 3 : up(2, 1.7) ? 2 : 1; if (free) return this.gear > 1 ? 'run_free' : 'walk_free'; if (this.gear === 1) return s.aim ? 'walk_aim' : 'walk'; if (s.kind === 'mg' || s.carry === 'mg') return 'mg_carry_run'; return this.gear === 4 ? this.alt ? 'sprint_b' : 'sprint' : this.gear === 3 ? this.alt ? 'run_b' : 'run' : 'jog';
    }
    this.moving = false; this.gear = 0; const tr = EDGED(s.cover), k = tr ? this.step(s) : 0, H = this.hit; if (this.struck < 1.3 && st !== 'prone' && this.level === 0 && !s.pinned) return this.nearK ? 'stagger_b' : 'stagger';
    if (H < .62 && st !== 'prone' && !s.pinned && !tr && this.level === (st === 'crouch' ? 1 : 0)) return 'flinch_' + st; if (tr && H < .8 && !s.pinned && k < 2) return 'trench_duck';
    if (this.turning && st !== 'prone' && !s.pinned && !(s.cover && FIXED.test(s.cover))) return (this.tv > 0 ? 'turn_right' : 'turn_left') + (st === 'crouch' ? '_crouch' : '');
    if (s.pinned && st !== 'prone') return s.aim && !free && BLIND[s.cover] || (tr ? k > 1 ? 'duck' : 'trench_duck' : 'blind'); if (tr && low && !s.aim) return k > 1 ? 'duck' : 'trench_duck';
    if (s.cover === 'floor' && !free) { // in a trench without a place at its edge: he gets up to fire, otherwise he squats, kneels or, when all is calm, stands about
      if (s.aim) return s.kind === 'rpg' ? 'rpg_aim_stand' : s.kind === 'atgm' ? 'atgm_trench' : 'aim_stand'; if (low) return this.habit ? 'duck' : 'blind'; return st === 'crouch' ? this.habit > 1 ? 'idle_crouch' : 'duck' : ['idle_stand', 'duck', 'idle_crouch2'][this.habit];
    }
    if (s.aim && !free) { if (HEAVY(s.kind) && tr && k < 2) return s.kind + (k ? '_trench_lo' : '_trench'); if (s.kind === 'rpg') return st === 'stand' ? 'rpg_aim_stand' : 'rpg_aim'; if (s.kind === 'atgm') return 'atgm_shoulder'; if (st === 'prone') return s.kind === 'mg' ? 'mg_prone_aim' : 'aim_prone'; if (tr && k < 2) return k ? 'aim_trench_lo' : 'aim_trench'; if (s.cover === 'window') return 'window_aim'; if (s.cover === 'left') return 'peek_left'; if (s.cover === 'right') return 'peek_right'; return st === 'crouch' ? 'aim_crouch' : 'aim_stand'; }
    if (st === 'prone') return 'idle_prone'; if (tr) return k > 1 ? 'duck' : k ? 'trench_watch_lo' : this.alt ? 'trench_watch2' : 'trench_watch'; if (COVERED[s.cover]) return COVERED[s.cover]; if (free) return st === 'crouch' ? 'crouch_free' : 'idle_free'; return st === 'crouch' ? this.habit > 1 ? 'idle_crouch2' : 'idle_crouch' : WAITS[this.habit];
  }
  // Switches to a clip with a crossfade of d seconds.
  go(clip, d, frame = null) {
    const c = this.c[clip], o = this.cur, both = o && GAIT.has(clip) && GAIT.has(o.clip), k = both ? this.c[o.clip] : null; let f = frame ?? (!c.loop ? 0 : both ? (((o.f / k.count - (k.ph || 0) + (c.ph || 0)) % 1 + 1) % 1) * c.count : this.phase * c.count); // gaits keep step
    const q = this.out; if (o) this.old = q.clipB && q.blend < .02 ? { clip: q.clipA, f: q.frameA, dir: 0, rate: 1, still: q.still } : q.clipB && q.blend < .98 ? { clip: q.blend > .5 ? q.clipB : q.clipA, f: q.blend > .5 ? q.frameB : q.frameA, still: { from: q.still, clipA: q.clipA, frameA: q.frameA, clipB: q.clipB, frameB: q.frameB, w: q.blend, row: -1, at: 0 } } : o; if (o && d > 0 && (about(o.clip).back && about(clip).belly || about(o.clip).belly && about(clip).back)) this.over = 1; this.cur = { clip, f, dir: 1, rate: 1 }; this.t = d > 0 && this.old ? 0 : 1; this.d = max(d, .001); return this.cur;
  }
  // Height of the hips in the picture before this one
  hip() { const q = this.out, C = this.c, h = (c, f) => { const H = C[c]?.hip; return H ? H[clamp(floor(f + .5), 0, H.length - 1)] : .95; }; return q.clipB && q.blend > 0 ? mix(h(q.clipA, q.frameA), h(q.clipB, q.frameB), q.blend) : h(q.clipA, q.frameA); }
  // First frame of a fall in which the hips are not higher than his are now
  low(clip, h) { const H = this.c[clip].hip; if (!H) return null; const n = H.length >> 1; let f = 0; while (f < n && H[f] > h + .02) f++; return f; }
  // After a fall by physics: he lies there on his back or on his face, in this frame of this clip
  lay(face, clip, f = 0) { this.fell = 2; this.face = face; this.level = 2; this.tr = 0; this.end = null; this.cur = this.old = null; this.go(clip, 0, f); this.moving = false; }
  adv(k, dt, s) {
    const c = this.c[k.clip], a = about(k.clip); if (a.gait && c.speed) { const v = abs(s.move || 0); if (v > .05 || c.ph === undefined) k.f += min(v / abs(c.speed), k === this.old ? 1.6 : 9) * dt * 30; else { const d = ((((c.ph - k.f / c.count) % .5) + .5) % .5) * c.count; k.f += min(d, 26 * dt); } } // comes to rest with both feet on the ground
    else if (a.turn) k.f += min(abs(this.da) / TURN, 2.8 * dt) * c.count;
    else if (k.clip === 'rope_haul' && s.pull !== undefined) k.f += s.pull * dt / c.speed * 30; else { if (k.rate < 1) k.rate = min(1, k.rate + dt * 3.2); k.f += dt * 30 * (c.loop ? this.rate : k.dir * k.rate); } k.f = c.loop ? ((k.f % c.count) + c.count) % c.count : clamp(k.f, 0, c.count - 1);
  }
  // What he feels: turning, speeding up and braking, bullets that pass, a hit
  sense(dt, s) {
    dt = max(dt, 1e-4); if (s.yaw !== undefined) { const d = this.yaw === undefined ? 0 : wrap(s.yaw - this.yaw); this.yaw = s.yaw; this.da = d; this.tv = mix(this.tv, d / dt, min(1, dt * 16)); this.turning = abs(this.tv) > (this.turning > 0 ? .3 : .75) ? .22 : max(0, this.turning - dt); }
    this.near += dt; this.struck = s.struck ?? 9; if (s.supp !== undefined) { if (s.supp > this.supp + .07 && this.near > 1.2) { this.near = 0; this.nearK = this.rnd() < .5 ? 1 : 0; } this.supp = s.supp; } this.hit = min(s.hit ?? 9, this.near); if (this.struck < dt * 1.5) { this.nearK = this.rnd() < .5 ? 1 : 0; this.vx -= .9; this.vy += (this.rnd() - .5) * 1.2; }
    const v = s.move || 0, a = clamp((v - this.v) / dt, -14, 14), up = !s.down && !s.dead && !s.water && !s.ride && !s.mount && (s.stance || 'stand') !== 'prone' && !s.carried, w = this.w = mix(this.w || 0, a, min(1, dt * 9)); this.v = v; // the trunk goes ahead when he starts, stays behind when he brakes, and leans into bends
    const tx = up ? clamp(w * .026, -.1, .15) : 0, ty = up && v > .5 ? clamp(v * this.tv / 9.81 * .8, -.16, .16) : 0, K = 150, D = 17; let n = Math.ceil(dt / .02); const h = min(dt, .1) / n; while (n--) { this.vx += ((tx - this.lx) * K - this.vx * D) * h; this.lx += this.vx * h; this.vy += ((ty - this.ly) * K - this.vy * D) * h; this.ly += this.vy * h; } const L = this.out.lean; L[0] = this.lx; L[1] = this.ly;
  }
  update(dt, s) {
    this.sense(dt, s); const C = this.c, want = this.pick(s), W = about(want), b = W.level, moving = W.gait, one = want === this.one && !W.timed, quick = s.dead || W.quick || one && this.level === b || one && !W.after && (this.level < 2 || W.ground); // falls, dives and jumps do not wait for a change of stance
    if (!this.cur) { this.go(want, 0, s.dead && !(s.time < 2) ? C[want].count - 1 : null); this.level = b; this.dy = W.water ? s.water || 0 : 0; }
    if (this.tr) { // between two stances: tr - 1 is the upper one (frame 0 of the clip); turns round if the state has changed meanwhile
      const k = this.cur, n = C[k.clip].count, lo = this.tr - 1, down = b > lo; k.dir = down ? 1 : -1; k.rate = one || moving ? 1.6 : 1.15; if (quick) this.tr = 0; else if (down ? k.f >= n - 1.2 : k.f <= (moving ? n * .3 : .4)) { this.level = down ? lo + 1 : lo; this.tr = 0; }
    }
    if (!this.tr && want !== this.cur.clip && (this.t >= 1 || quick)) {
      const a = this.level, was = GAIT.has(this.cur.clip); if (s.dead && (this.fell && !/blast|float|drown/.test(want) || a === 2 && /^death_front/.test(want))) { this.go(want, this.fell ? .7 : .45, C[want].count - 1); this.level = 2; this.fell = 0; } // was lying already
      else if (/^death_/.test(want) && a < 2) { this.go(want, /blast/.test(want) ? .09 : a ? .24 : .2, this.low(want, this.hip()) ?? (a ? LATE[want] ?? LATE[want.replace(/_[a-d]$/, '')] ?? 0 : 0)); if (this.cur.f > 3 && !/blast/.test(want)) this.cur.rate = .3; this.level = 2; } // falls from the height where his hips are now, a kneeling man from his knees, and slowly at first
      else if (quick || want === 'get_up' || this.cur.clip === 'get_up' || BELOW.test(want) || a === b || a < 2 && b < 2 && (moving || was)) { const after = /_to_/.test(this.cur.clip), H = C[want].hip, up = quick || W.water || !H ? 0 : abs(H[C[want].loop ? floor(this.phase * C[want].count) : 0] - this.hip()) / (after ? .9 : 1.3); this.go(want, max(up, s.dead ? .08 : SOFT.test(want) ? .36 : /^trench_d/.test(want) ? .24 : quick ? .14 : /^idle/.test(want) && /^(idle|turn)/.test(this.cur.clip) ? .45 : /trench/.test(want) ? .3 : /^downed/.test(want) ? .5 : /^swim/.test(want) ? .4 : after ? .14 : moving && was ? .22 : .2)); this.level = b; }
      else { const lo = b > a ? was && b === 2 ? 1 : a : a - 1, clip = lo ? 'crouch_to_prone' : 'stand_to_crouch', down = b > a; this.go(clip, was ? .2 : /^(blown|fall|death|downed|dive|roll)/.test(this.cur.clip) ? .4 : .12, down ? was ? 3 : 0 : C[clip].count - 1).dir = down ? 1 : -1; this.tr = lo + 1; }
    }
    if (this.t < 1) this.t = min(1, this.t + dt / this.d); if (this.old && this.t < 1) { if (!this.old.still) this.adv(this.old, dt, s); } else this.old = null; this.adv(this.cur, dt, s); const k = this.cur, n = C[k.clip].count, L = s.lead?.cur;
    if (k.clip === want) { if (want === this.one && s.time !== undefined) k.f = clamp(s.len ? s.time / s.len * (n - 1) : s.time * 30, 0, n - 1); else if (W.jam && this.ended()) k.f = 0; else if (W.flinch) k.f = min(this.hit * 30, n - 1); else if (W.stagger) k.f = min(this.struck * 30, n - 1); if (L && C[L.clip].count === n) k.f = C[want].loop ? (L.f + (s.offset || 0) * n) % n : L.f; }
    if (about(k.clip).idle && k.f < this.idleF && this.rnd() < .6) this.habit = floor(this.rnd() * 3); this.idleF = k.f; // another habit after every round
    this.dy += ((about(k.clip).water ? s.water || 0 : C[k.clip].wall && s.rest !== undefined ? clamp(s.rest - C[k.clip].rest, k.clip === 'trench_duck' || k.clip === 'reload_trench' && k.f > 10 && k.f < 58 ? -.1 : -.26, .2) : 0) - this.dy) * min(1, dt * 5);
    this.fwd += ((C[k.clip].wall && s.ahead !== undefined ? clamp(s.ahead - C[k.clip].wall - (s.cover === 'wall' && s.kind === 'mg' ? .2 : 0), -.35, .5) : 0) - this.fwd) * min(1, dt * 5);
    const o = this.out, sh = s.shot ?? 9, F = s.kind === 'mg' && k.clip === 'aim_trench' ? 'mg_trench_fire' : FIRE[k.clip]; o.fired = sh < this.lastShot - .001 && sh < .2; if (o.fired) this.kick = .72 + this.rnd() * .28; this.lastShot = sh; const u = ease(this.t); o.aiming = !!F && (this.t >= 1 || !this.old); o.dy = this.dy; o.fwd = this.fwd; o.still = null;
    if (o.aiming && C[F] && sh < (C[F].loop ? .14 : C[F].count / 30)) { o.clipA = k.clip; o.frameA = k.f; o.clipB = F; o.frameB = C[F].loop ? (this.shotF = (this.shotF + dt * 30) % C[F].count) : sh * 30; o.blend = this.kick; }
    else if (this.old && this.t < 1) { o.still = this.old.still || null; o.clipA = this.old.clip; o.frameA = this.old.f; o.clipB = k.clip; o.frameB = k.f; o.blend = u; } else { o.clipA = k.clip; o.frameA = k.f; o.clipB = null; o.frameB = 0; o.blend = 0; }
    return o;
  }
}
