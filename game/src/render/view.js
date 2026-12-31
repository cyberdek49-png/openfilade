// The whole picture of one battle: owns every drawing layer, feeds them from the world and answers the interface.
//   const V = new View(game);                 game = { w, me, team, gfx, settings, cam }; sets game.view
//   await V.load(stage)                       stage(id, share, progress) reports to the loading screen
//   after every world step V.tick(w.ev);      every picture V.frame(dt) and then the caller draws: gfx.render(dt)
//   V.ghost(kind, side) model of a building for the pointer;  V.cutFloor(building, storey | undefined);  V.setUnder(on) tunnels;  V.see(entity) may the player see it
import { overlap } from '../sim/structure.js';
import * as THREE from 'three';
import { loadTextures, leavesFor } from './textures.js';
import { Terrain } from './terrain.js';
import { landOf } from './landworks.js';
import { TrenchMesh } from './trenchmesh.js';
import { Marks } from './marks.js';
import { Foliage, leavesOf } from './foliage.js';
import { LIGHTS, VOID } from './light.js';
import { evening } from './evening.js';
import { ModelBank, mat, pose } from './bank.js';
import { VehicleLayer, modelOf } from './vehicles.js';
import { StructureLayer } from './structures.js';
import { HouseLayer } from './houses.js';
import { PropLayer } from './props.js';
import { PeopleLayer } from './people.js';
import { FlagLayer } from './flags.js';
import { Weather, Sand } from './weather.js';
import { Mountain } from './mountain.js';
import { BattleFx } from './battle.js';
import { Fx } from './fx/fx.js';
import { VEHICLES } from '../sim/data/units.js';
const { min, max, hypot, floor, ceil, cos, sin, abs, sqrt } = Math, mix = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => x < a ? a : x > b ? b : x;

export class View {
  constructor(game) { this.game = game; this.w = game.w; this.g = game.gfx; this.map = game.w.map; this.theme = this.map.theme; this.under = false; this.hot = new Map(); game.view = this; for (const s of game.how?.view?.ruins || []) this.fallen.set(s.id, { s, seen: s.seen }); this.frames = 0; this.cost = {}; this.span = 60; }
  get x() { return this.g.view.x; } get y() { return this.g.view.y; } get z() { return this.g.view.z; }
  see = e => this.game.team < 0 || this.w.knows(this.game.team, e);
  // A building: what nobody of ours has ever laid eyes on is not drawn, what was seen once stays in the picture (sim/build.js look)
  shows = s => this.game.team < 0 || !this.w.rules.fog || s.team === this.game.team || s.seen[this.game.team] > 0;

  async load(stage = async () => {}, { at = null, near = 240 } = {}) {
    const { g, map, w, game } = this, th = this.theme, t0 = performance.now(), T = this.times = {}, lap = n => { T[n] = Math.round(performance.now() - t0); }; const start = at || map.starts?.[max(0, game.team)] || { x: map.size / 2, y: map.size / 2 };
    this.bank = new ModelBank(); const tex = g.loaded ? null : (g.loading ||= loadTextures(g, undefined, { leaves: false }).then(() => { g.loaded = true; })), leaves = leavesOf(map), cut = leavesFor(g, leaves.need, th === 'winter'); // the worker threads start while the pictures are decoded
    this.houses = new HouseLayer(g, this.bank, { season: th }); this.houses.add(w.grid.buildings); let part = 0; const H = this.houses.ready(start, near, p => { part = p; });
    await stage('models', 0, () => part); await tex; lap('textures'); g.setLight(LIGHTS[(map.time === 'dusk' ? 'dusk_' : '') + th]); g.post.params.void = VOID[th]; g.post.params.fogDark = .42; if (map.time === 'dusk') { g.post.params.fogDark = .5; g.post.params.void = VOID[th].map((v, i) => v * [.60, .50, .50][i]); } this.eve = evening(w, th);
    await stage('ground', .08); this.terrain = new Terrain(g, map, game.works); this.tracks(); this.marks = new Marks(g, map, this.terrain, {}); this.trench = new TrenchMesh(g, map, w.earth, this.terrain, this.marks); this.trench.sync?.(400); lap('ground');
    await stage('picture', .25); this.fx = new Fx(g, { ground: (x, z) => { x = clamp(x, 0, map.size); z = clamp(z, 0, map.size); const A = this.people?.falls?.A, e = this.w.earth; /* into a trench everything falls down to its floor, unless it has a roof */ return e?.depth(x, z) > 0 ? A?.w ? A.ground(x, z) : map.hAt(x, z) - e.depth(x, z) : map.hAt(x, z); }, decals: this.marks }); const F = this.fx.load(game.base + 'assets/fx/'); this.people = new PeopleLayer(g, { map, theme: th, marks: this.marks, houses: this.houses, base: game.base }); const P = this.people.load(); F.then(() => lap('fx'), () => {}); P.then(() => lap('men'), () => {}); await Promise.all([F, P]); lap('effects'); this.soldiers = this.people.R;
    await stage('ways', .45); leaves.art = await cut; const land = landOf(map, this.terrain); this.foliage = new Foliage(g, land, w.grid, { terrain: this.terrain, works: game.works, leaves }); game.works = null; this.terrain.cliff?.bald(this.foliage.cover); lap('plants'); this.props = new PropLayer(g, this.bank, land, w.grid, { theme: th }); const PR = this.props.load();
    await stage('sides', .58, () => part); this.veh = new VehicleLayer(g, this.bank, { map, theme: th }); this.str = new StructureLayer(g, this.bank, { map, theme: th, terrain: this.terrain }); this.str.man = id => w.byId.get(id); this.str.clearing = s => { const R = hypot(s.hx, s.hy) + .5, c = cos(s.dir), n = sin(s.dir), ring = /nest|outpost/.test(s.kind); this.foliage.cover?.bare?.(s.x - R, s.y - R, s.x + R, s.y + R, (x, y) => { x -= s.x; y -= s.y; return ring ? hypot(x, y) < s.hx + .3 : abs(x * c + y * n) < s.hx && abs(y * c - x * n) < s.hy; }); }; /* nothing grows through the floor of a work */ this.people.heavy = (s, o) => this.str.heavy(w.byId.get(s.post?.st), s, o); this.flags = new FlagLayer(g, this.bank, { map }); this.weather = new Weather(g, th); this.weather.amount = game.settings?.get?.('weather') === false ? 0 : 1; if (w.storm?.may) this.sand = new Sand(g, map, w.storm, { fx: this.fx, foliage: this.foliage }); if (map.halls?.length) { this.rock = new Mountain(g, map, this.terrain, { fx: this.fx, foliage: this.foliage, props: this.props, bank: this.bank }); this.walls = this.rock.load(); this.deep = []; if (game.cam) game.cam.surface = (x, y) => this.rock.height(x, y); }
    const sides = [...new Set(w.players.map(p => p.faction))]; this.people.warm(sides); lap('people'); const first = sides.flatMap(s => [['fob', s], ['hq', s], ['outpost', s]]), later = sides.flatMap(s => [['barracks', s], ['factory', s], ['helipad', s], ['research', s], ['medic', s], ['tower', s], ['bunker', s], ['dump', s], ['mgnest', s]]);
    const S1 = this.str.preload(first), V1 = this.veh.preload([...new Set(w.veh.map(v => modelOf(v)))]); await Promise.all([H, PR, S1, V1, this.flags.p0, this.walls]); /* walls of the halls in a mountain */ lap('models');
    // the rest arrives while the battle already runs
    this.rest = (async () => { const cars = sides.flatMap(s => Object.values(VEHICLES).filter(d => d.side.includes(s)).map(d => modelOf({ kind: d.id, side: s, deploy: 0 }))); await this.veh.preload([...new Set(cars), 'bridge_deployed']); await this.veh.preload(['shell', 'tank_shell', 'mortar_bomb', 'rocket_rpg', 'rocket_small', 'missile_atgm', 'missile_manpads', 'grenade', 'smoke_grenade', 'parachute_man', 'parachute_cargo', 'crate_supply'], 'ammo'); await this.str.preload(later); this.ready = true; lap('all'); })().catch(e => console.warn('models', e.message));
    this.fxl = new BattleFx({ gfx: g, fx: this.fx, marks: this.marks, veh: this.veh, str: this.str, men: this.people, foliage: this.foliage, houses: this.houses, map, cam: game.cam, theme: th, game, w }); this.makeFog(); await stage('light', .9); this.apply(); this.frame(0); lap('first'); return this;
  }
  apply() { const s = this.game.settings; if (!s?.video) return; const v = s.video(); this.tilt = typeof v.tilt === 'number' ? v.tilt / 100 : v.tilt === false ? 0 : 1; this.flash = v.flash; if (this.fx) { this.fx.flash = v.flash ?? 1; /* 1 full, .35 soft, 0 off */ if (v.effects) this.fx.quality = v.effects; } }
  remake() { this.g.remake([this.terrain?.holeMat]); } // main.js, after a change of the settings that the shaders have to learn
  setQuality(name) { this.g.setQuality(name); this.foliage?.setQuality(name); this.fx.quality = name; }

  // --- fog of war: distance to the border of the seen area, so that the circles stay round at every zoom ----------------------------------
  makeFog() { const w = this.w, F = this.fn = w.F; this.fa = new Float32Array(F * F); this.fb = new Float32Array(F * F); this.fl = new Int32Array(F * F); this.fn1 = 0; this.ft = new THREE.DataTexture(new Uint8Array(F * F), F, F, THREE.RedFormat, THREE.UnsignedByteType); this.ft.minFilter = this.ft.magFilter = THREE.LinearFilter; this.ft.needsUpdate = true; this.fkey = -1; this.fog(1, true); }
  fog(dt, now = false) {
    const w = this.w, team = this.game.team, on = w.rules.fog && team >= 0 && !this.game.reveal; this.g.post.fogTex = on ? this.ft : null; if (!on) return; const F = this.fn, c = w.fogC, a = this.fa, b = this.fb;
    if (this.fkey !== w.tick - w.tick % 5) { this.fkey = w.tick - w.tick % 5; this.glow(w.circles[team], c); }
    const L = this.fl, n = this.fn1; if (!n) return; const k = now ? 1 : min(1, dt * 5), o = this.ft.image.data; let m = 0; for (let z = 0; z < n; z++) { const i = L[z], d = b[i] - a[i]; if (abs(d) < .006) a[i] = b[i]; else { a[i] += d * k; L[m++] = i; } o[i] = a[i] * 255; } this.fn1 = m; this.ft.needsUpdate = true;
  }
  // How brightly every cell is to be shown (fb), and the list of those that are not yet as bright as that (fl). The rows inside a circle are filled in one go, only the soft rim is worked out
  glow(circles, c) {
    const F = this.fn, a = this.fa, b = this.fb, L = this.fl, W = c * 2.4, H = W / 2; b.fill(0); for (const [x, y, r] of circles) {
      const i0 = max(0, floor((x - r) / c) - 1), i1 = min(F - 1, ceil((x + r) / c) + 1), j0 = max(0, floor((y - r) / c) - 1), j1 = min(F - 1, ceil((y + r) / c) + 1), s = max(0, r - H), l = r + H; for (let j = j0; j <= j1; j++) {
        const dy = (j + .5) * c - y, yy = dy * dy, q = j * F, out = l * l - yy, inn = s * s - yy; if (out <= 0) continue; let p0 = F, p1 = -1; if (inn > 0) { const h = sqrt(inn); p0 = max(i0, ceil((x - h) / c - .5)); p1 = min(i1, floor((x + h) / c - .5)); if (p1 >= p0) b.fill(1, q + p0, q + p1 + 1); else p0 = F; }
        const h = sqrt(out), e = min(i1, ceil((x + h) / c - .5)); for (let i = max(i0, floor((x - h) / c - .5)); i <= e; i++) { if (i === p0) { i = p1; continue; } if (b[q + i] >= 1) continue; const dx = (i + .5) * c - x, d = .5 + (r - sqrt(dx * dx + yy)) / W; if (d > b[q + i]) b[q + i] = d > 1 ? 1 : d; }
      }
    }
    let n = 0; for (let i = 0; i < b.length; i++) if (b[i] !== a[i]) L[n++] = i; this.fn1 = n;
  }

  // --- world step ----------------------------------------------------------------------------------------------------------------------------
  tick(ev) { if (this.w.tick % 10 === 3) this.tracks(); this.people.hear(ev, this.w); /* who is struck and by what: people.js */ this.fxl.events(ev, this.w); for (const e of ev) if (e.t === 'sdead') this.fell(this.w.byId.get(e.id)); else if (e.t === 'bridge' && e.k === 'down' && e.i < 0) (this.ruins ||= []).push({ ...e, t0: this.w.tick, team: this.w.players[e.pl]?.team, side: this.w.players[e.pl]?.faction, bed: this.map.hAt(e.x, e.y) }); if (this.w.earth.craters) this.marks.craters?.(this.w.earth.craters); }
  // Field tracks to new bases (sim/economy.js ways): the own ones at once, those of the enemy as soon as somebody has seen the base or a piece of the track
  tracks() { const { w, game } = this, t = game.team, D = this.worn ||= new Set(); (w.eco?.ways || []).forEach((W, i) => { if (D.has(i)) return; const b = w.byId.get(W.b); if (!(b && this.shows(b)) && !W.p.some(q => w.visible(t, q[0], q[1]))) return; D.add(i); this.terrain.track(W.p, W.w); this.foliage?.cover?.way(W.p, W.w); }); }
  // --- picture ---------------------------------------------------------------------------------------------------------------------------------
  frame(dt) {
    const { g, w, game } = this, k = game.alpha ?? 1, tick = w.tick, see = this.see, v = g.view, hl = this.hot, slow = game.paused ? 0 : dt * (game.speed || 1), span = v.span; this.span = span; this.frames++; const T = this.cost, t0 = performance.now(); let t1 = t0; const lap = n => { const t = performance.now(); T[n] = mix(T[n] || 0, t - t1, .05); t1 = t; };
    if (this.eve) { if (this.low?.on) this.eve(); else this.eve(g, tick / 20); } this.fog(dt); g.post.params.tilt = this.tilt * clamp((23 - span) / 12, 0, 1); lap('fog'); this.houses.hover(game.hover?.kind === 'house' ? w.grid.buildings[game.hover.b] : null); this.houses.update(); lap('houses'); this.trench.sync?.(3); this.trench.update?.(dt); this.terrain.flush?.(); lap('ground');
    this.veh.begin(slow); this.str.begin(slow); this.flags.begin(); const hid = !!game.ghosts?.covers; if (hid) this.veh.reach = this.str.reach = 0; /* the paper map lies over everything (ghosts.js): time goes on for all of them, but nobody is drawn */ const under = !!this.low?.on; /* render/under.js: the tunnels are what the picture shows */
    this.spans(tick, k); for (const e of w.veh) if (!e.gone) this.veh.vehicle(e, tick, k, { hl: hl.get(e.id) || 0, show: see(e) || e.dead }); if (w.air) { for (const p of w.air.planes || []) if (!p.gone) this.plane(p, tick, k); for (const c of w.air.crates || []) this.crate(c, k); } for (const c of w.supply?.boxes || []) if (game.team < 0 || c.team === game.team || w.visible(game.team, c.x, c.y)) this.crate(c, k); /* ammunition crates on the ground, sim/supply.js */ if (w.drones) for (const d of w.drones.list || []) if (game.pilot !== d.id) this.veh.drone(d, tick, k, { show: see(d), hl: hl.get(d.id) || 0 }); lap('vehicles');
    for (const s of w.str) { const show = this.shows(s); if (s.gone) this.fell(s); if (hid) continue; this.str.draw(s, { show, hl: hl.get(s.id) || 0, tick, alpha: k }); this.flagOf(s, show); } this.remains(tick, k); lap('bases');
    this.people.draw(w, { tick, alpha: k, dt: slow, show: (s, dead) => (s.mode === 4) === under && (dead || see(s) || s.state === 2), hl: s => hl.get(s.id) || (s.sq && hl.get(s.sq.id)) || 0, team: game.team, under, hid }); this.chutes(tick, k); lap('people'); this.fxl.frame(slow, w, tick, k, see); this.flags.capture(w.game.flags || [], w); this.veh.end(); this.str.end(); this.flags.end(); lap('effects');
    if (this.rock) { /* who of those the player sees is inside a mountain? */ if (this.frames % 4 === 1) { const L = this.deep, m = this.map, add = e => { if (m.roofAt(e.x, e.y) > 0 && see(e)) L.push(e); }; L.length = 0; for (const s of w.sol) if (s.state < 2) add(s); for (const e of w.veh) if (!e.gone && !e.dead) add(e); for (const d of w.drones?.list || []) if (game.pilot !== d.id) add(d); } this.rock.update(dt, this.deep); } this.sand?.update(slow, k);
    this.props.update(); lap('props'); if (this.frames % 6 === 0) this.clear(); this.foliage.tread?.(w, this.people, k, see); this.foliage.update(slow); this.marks.update(); lap('plants'); this.fx.update(slow); this.weather.update(slow); lap('smoke'); T.all = mix(T.all || 0, performance.now() - t0, .05);
  }
  // The battle forgets a destroyed base or wall after ten seconds, its rubble stays as cover: the picture keeps what is left of it until something new stands there. Saves carry it along (game.js eyes)
  fallen = new Map();
  fell(s) { if (s?.isStr && s.gone && s.began && !s.razed && !s.def.under && !this.fallen.has(s.id)) this.fallen.set(s.id, { s, seen: this.shows(s) ? 1 : 0 }); }
  remains(tick, k) {
    const F = this.fallen, { w, game } = this, look = this.frames % 30 === 0; if (F.size > 260) F.delete(F.keys().next().value);
    for (const [id, o] of F) { const s = o.s; if (s.goneT > tick || look && w.str.some(q => !q.gone && q.began && q.id > id && overlap(q.x, q.y, q.dir, q.hx, q.hy, s.x, s.y, s.dir, s.hx, s.hy) > .3)) { F.delete(id); continue; } if (!o.seen && (game.team < 0 || s.team === game.team || w.visible(game.team, s.x, s.y))) o.seen = 1; if (o.seen && !w.byId.has(id)) this.str.draw(s, { tick, alpha: k }); }
  }
  ruinsOf() { return [...this.fallen.values()].map(({ s, seen }) => ({ id: s.id, kind: s.kind, side: s.side, team: s.team, seed: s.seed, x: s.x, y: s.y, z: s.z, dir: s.dir, hx: s.hx, hy: s.hy, goneT: s.goneT, gone: 1, began: 1, built: 1, hp: 0, max: 1, seen })); }
  // Bridges laid by bridge tanks (sim/vehicle/work.js) and what is left of those that were shot to pieces. While one is being laid or taken up its tank shows it (vehicles.js span)
  spans(tick, k) {
    const { w, veh, game } = this, L = veh.laid = w.vehicles.bridges || [], R = this.ruins || [], see = b => game.team < 0 || b.team === game.team || w.visible(game.team, b.x, b.y);
    for (const b of L) if (!b.gone && see(b)) veh.thing('bridge_deployed', b.x, (b.z0 + b.z1) / 2, b.y, { kind: 'veh', side: w.players[b.pl]?.faction, yaw: -b.dir, pitch: Math.atan2(b.z1 - b.z0, b.len), air: 0, burn: clamp(1 - b.hp / b.hp0, 0, 1) * .5 });
    for (let i = R.length - 1; i >= 0; i--) { const b = R[i]; if (L.some(d => hypot(d.x - b.x, d.y - b.y) < 12)) R.splice(i, 1); else if (b.seen ||= see(b)) veh.ruin(b, (tick + k - b.t0) * .05); }
  }
  plane(p, tick, k) { this.veh.plane(p, tick, k, { show: this.see(p) || p.team !== this.game.team }); }
  crate(c, k) { const x = c.x, z = c.y, fall = c.fall > 0 ? c.fall : 0, h = c.h !== undefined ? mix(c.ph ?? c.h, c.h, k) : this.map.hAt(x, z); this.veh.thing(c.k === 'ammo' ? 'crate_ammo' : 'crate_supply', x, h, z, { yaw: c.id % 7 }); if (c.air || fall) this.veh.thing('parachute_cargo', x, h + 1.2, z, { yaw: c.id % 5 }); }
  // canopies above men who jump
  chutes(tick, k) { for (const s of this.w.sol) if (s.mode === 3 && s.jp?.k !== 'rope' && (s.jp?.open ?? 1)) { const x = mix(s.px, s.x, k), z = mix(s.py, s.y, k), h = mix(s.ph, s.h, k); this.veh.thing('parachute_man', x, h + 1.4, z, { yaw: -s.dir, pitch: sin((tick + k) * .09 + s.id) * .07, roll: cos((tick + k) * .07 + s.id) * .07, side: s.side }); } }
  flagOf(s, show) { if (!show || s.gone || s.built < .9) return; const d = this.str.def(s); if (!d) return; const at = d.flag || (s.kind === 'outpost' ? d.mounts?.cloth : null); if (!at) return; const p = this.str.point(s, at, this._p ||= {}); if (p) this.flags.add(p.x, p.y, p.z, s.side, { w: d.flag ? 2.6 : 1.8, h: d.flag ? 1.65 : 1.15, seed: s.id }); }
  // Leaves get out of the way where own men, the pointer or a fight would be hidden
  clear() { const L = [], v = this.g.view, G = this.game, w = this.w, add = (x, y, r) => { for (const q of L) if (hypot(q[0] - x, q[1] - y) < 1.6) return; if (L.length < 240) L.push([x, y, r]); }; if (v.span < 90) { for (const e of G.sel?.list || []) { if (e.isSquad) for (const s of e.men) { if (s.mode === 0 || s.mode === 2) add(s.x, s.y, 2.6); } else if (e.isVeh) add(e.x, e.y, 4.5); } for (const s of w.sol) { if (L.length >= 240) break; if (s.team === G.team && s.state < 2 && s.mode === 0 && hypot(s.x - v.x, s.y - v.z) < v.span) add(s.x, s.y, 2.2); } } this.foliage.fade(L); }

  // --- for the interface --------------------------------------------------------------------------------------------------------------------------------
  // Lights up units, 0..1. key -> strength; empty list clears
  mark(list) { this.hot.clear(); for (const [id, k] of list) this.hot.set(id, k); }
  cutFloor(b, storey) { this.houses.cut(b, storey); }
  setUnder(on) { this.under = !!on; }
  // Building model for the pointer: null while it is still being made (ghosts.js then shows a block and asks again)
  ghost(kind, side) {
    const m = kind === 'bridge_deployed' ? this.veh.model(kind) : this.str.of(kind, side); if (!m?.ok) return null; const G = new THREE.Group(), W = []; m.parts.forEach((p, i) => { const w = W[i] = mat(), l = mat(); pose(l, p.at[0], p.at[1], p.at[2], p.yaw, 0, 0); if (p.up >= 0) { const a = W[p.up]; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) w[c * 4 + r] = a[r] * l[c * 4] + a[4 + r] * l[c * 4 + 1] + a[8 + r] * l[c * 4 + 2] + a[12 + r] * l[c * 4 + 3]; } else w.set(l); if (p.ground || p.name === 'cloth' || p.name === 'missile') return; const o = new THREE.Mesh(p.b.geom(1)); o.matrixAutoUpdate = false; o.matrix.fromArray(w); o.matrixWorld.copy(o.matrix); G.add(o); }); return G;
  }
  dispose() {
    const g = this.g, M = new Set(); for (const s of [g.scene, g.fxScene, g.uiScene, this.fx?.ss]) s?.traverse(o => { for (const m of [o.material].flat()) if (m) M.add(m); }); /* the effects make theirs themselves */ if (this.game.cam) this.game.cam.surface = null; for (const k of ['rock', 'sand', 'houses', 'props', 'veh', 'str', 'flags', 'weather', 'people', 'foliage', 'marks', 'trench', 'fxl', 'fx', 'terrain']) this[k]?.dispose?.(); this.bank?.dispose(); this.ft?.dispose(); g.post.fogTex = g.landAt = null; for (const s of [g.scene, g.fxScene, g.uiScene]) for (const c of s.children.slice()) { s.remove(c); c.traverse?.(o => { o.geometry?.dispose?.(); }); } g.casters.clear(); g.sweep(M); this.game.view = null;
  }
}
