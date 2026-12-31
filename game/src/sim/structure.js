// What a base building or a defence is made of: walls, gates, places for men, guns. Plain geometry and data, used by build.js (stamping, damage), by projectiles and by the renderer.
//
// LAYOUT[kind] = { box: [[u, v, hu, hv, h, hide, stop, block], ...], posts: [{ u, v, a, cover, gun, via, lift, step }], door: [u, v], pit, beds, gun, foot, gate, yard, park }
//   u = forward (the entrance side of a camp building, the firing side of a nest, a bunker, an outpost, a wall), v = to the right; metres from the middle. World: x = X + u cos(dir) - v sin(dir), y = Y + u sin(dir) + v cos(dir).
//   box: hu, hv = half sizes, h = height, hide = how much it blocks the view 0..1, stop = chance to stop a bullet 0..1, block: 1 soldiers, 2 vehicles, 3 both, 4 wheels only (tracks flatten it), 0 nobody (men step over it).
//   posts: a = facing relative to the structure, cover 0..1, gun = the heavy machine gun of the faction stands here, lift = height of the platform it stands on (tower), via = foot of the ladder to it, step = stands on a fire step.
//   door = where new units step out. gate = where lorries unload, park = place of the ambulance. pit = trench lines dug as part of it: [type, width, depth, [[u, v], ...]]. beds = places of the wounded. gun = place of the point-defence gun (s.gun, fired by flak.js).
//   guard = [u, v, facing] where the guard of a headquarters stands when all is quiet: in the open yard, clear of the way of the lorries
//   line = pieces of a stroke, 3.6 m across their front (v axis). The models of such pieces run along their X axis, so they are drawn with dir + 90 degrees.
import { STRUCTURES } from './data/units.js';
import { WEAPONS } from './data/weapons.js';
import { clamp, sin, cos, sqrt, PI } from './gmath.js';

const W = (u, v, hu, hv, h = 1.4) => [u, v, hu, hv, h, .97, 1, 3];           // wire baskets filled with earth: chest-high, stops everything
const T = (u, v, hu, hv, h = 2.7) => [u, v, hu, hv, h, 1, .3, 3];            // tent, shed: hides, hardly stops a bullet
const C = (u, v, hu, hv, h = 2.6) => [u, v, hu, hv, h, 1, .9, 3];            // container, generator, stack of crates
// Square camp: walls with open corners for men on foot and gates front and rear for vehicles. r = distance of the walls from the middle, g = half width of the front gate, b = half width of the rear gate
const camp = (r, g, b, k = 2.3) => { const e = r - k, f = (e + g) / 2, q = (e - g) / 2, o = [W(r, f, .62, q), W(r, -f, .62, q), W(0, r, e, .62), W(0, -r, e, .62)]; if (b) o.push(W(-r, (e + b) / 2, .62, (e - b) / 2), W(-r, -(e + b) / 2, .62, (e - b) / 2)); else o.push(W(-r, 0, .62, e)); return o; };
// Places at the inner side of the walls, 1.4 m from their middle, only where the yard is free of tents, crates and guns (measured at the models of all three sides): f front, p right, m left, b rear
const wallPosts = (r, { f, p, m, b }) => { const d = r - 1.4, c = (u, v, a) => ({ u, v, a, cover: .85 }); return [...f.map(v => c(d, v, 0)), ...p.map(u => c(u, d, PI / 2)), ...m.map(u => c(u, -d, -PI / 2)), ...b.map(v => c(-d, v, PI))]; };
const ring = (R, n, open, h, b = 2) => { const o = []; for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; if (Math.abs(a - PI) < open) continue; o.push([cos(a) * R, sin(a) * R, .34, .34, Math.abs(a) < .5 || a > PI * 2 - .5 ? h * .72 : h, .8, .94, b]); } return o; };
const row = (n, u0, du, v) => Array.from({ length: n }, (_, i) => [u0 + i * du, v]);

export const LAYOUT = {
  hq: { box: [...camp(14.1, 3.6, 3.4), T(-6.2, -7.6, 4.0, 2.7), C(-7.4, 7.2, 3.05, 1.25), C(-3.2, 10.4, 1.3, 1.1, 1.3), C(5.2, -10.2, 1.6, 1.1, 1.3), T(3.6, 9.2, 2.4, 1.9, 2.4), [-11.2, -11.2, .4, .4, 9, .1, .5, 1]], posts: wallPosts(14.1, { f: [4.9, -6.7, 6.8, -8.6], p: [6.9, -.1, -3.1], m: [5.2, -2.9, -5.6], b: [-6.8, 7.1] }), guard: [[9.4, 3.6, 0], [8.2, -3.3, -.15], [4.4, -4.3, .1], [4.6, 3.7, 0]], door: [18.6, 0], gun: [9.9, 9.9], gate: [19.6, 0], yard: [1.5, 0] },
  fob: { box: [...camp(10.2, 3.3, 0, 2.2), T(-4.9, 0, 2.5, 3.2, 2.5), C(-1.2, -6.9, 1.5, 1.1, 1.3), C(3.4, 7.2, 1.2, 1.1, 1.3), [-8.2, 7.8, .4, .4, 8, .1, .5, 1]], posts: wallPosts(10.2, { f: [5.5, -5.4, 6.9, -7.4], p: [4.2, 0, -3], m: [6, 3, -4.9], b: [4.3] }), door: [14.4, 0], gate: [15.6, 0], yard: [3.2, 0] },
  barracks: { box: [T(-.7, -2.75, 6.5, 2.2), T(-.7, 2.75, 6.5, 2.2)], posts: [{ u: 6.8, v: -6, a: 0, cover: .5 }, { u: 6.8, v: 5.9, a: 0, cover: .5 }, { u: -9.3, v: -3, a: PI, cover: .5 }, { u: -9.3, v: 3, a: PI, cover: .5 }], door: [9.4, 0] },
  factory: { box: [T(-1.4, -.6, 7.6, 5.2, 5.4), C(-3.4, 6.0, 3.05, .95), C(6.9, -6.1, 1.2, .8, 1.3)], posts: [{ u: 7.2, v: 3.8, a: 0, cover: .5 }, { u: 7.2, v: -4.2, a: 0, cover: .5 }, { u: -10.2, v: .1, a: PI, cover: .5 }], door: [14.6, 0] },
  research: { box: [C(-2.6, -2.6, 3.4, 2.2, 2.9), C(-1.6, 3.6, 3.05, 1.3), [3.9, -3.6, .8, .8, 5, .4, .6, 3]], posts: [{ u: 4.9, v: 1.7, a: 0, cover: .4 }, { u: -7.1, v: 0, a: PI, cover: .5 }], door: [8.2, .6] },
  helipad: { box: [[7.6, 7.8, .9, .8, 1.1, .8, .9, 3]], posts: [], door: [10.6, 0], flat: 1 },
  medic: { box: [T(-1.1, 0, 5.0, 3.1, 2.7), C(4.6, -3.4, .9, .7, 1.1)], posts: [{ u: 4.9, v: 4.7, a: 0, cover: .3 }], door: [7.1, .2], park: [10.2, -1.6], beds: [...row(7, -5.2, 1.35, -1.75), ...row(7, -5.2, 1.35, 1.75)] },
  // Sunken oval, bags on the rim, a gun at each front corner, room for six more rifles along the wall. The way in is the trench at the back.
  outpost: { box: [...[-.95, -.62, -.31, 0, .31, .62, .95].map(a => [cos(a) * 5.0 + .3, sin(a) * 5.6, .4, .75, .55, .55, .9, 0])], pit: [['pit', 5.4, 1.42, [[-.9, -1.9], [.1, 0], [-.9, 1.9]]], ['comm', 1.5, 1.42, [[-1.5, 0], [-6.4, 0]]]], posts: [{ u: 1.9, v: -2.6, a: -.42, cover: .93, gun: 1 }, { u: 1.9, v: 2.6, a: .42, cover: .93, gun: 1 }, { u: 2.35, v: -.8, a: 0, cover: .93, step: 1 }, { u: 2.35, v: .9, a: 0, cover: .93, step: 1 }, { u: -.4, v: -4.05, a: -1.45, cover: .93, step: 1 }, { u: -.4, v: 4.05, a: 1.45, cover: .93, step: 1 }, { u: -2.7, v: -3.1, a: -2.3, cover: .93, step: 1 }, { u: -2.7, v: 3.1, a: 2.3, cover: .93, step: 1 }], door: [-7.2, 0], mast: [-2.9, 1.3] },
  // Bags reach to the chest; men get in through the gap at the back
  mgnest: { box: ring(1.36, 14, .62, 1.0), posts: [{ u: .3, v: -.1, a: 0, cover: .82, gun: 1 }, { u: -.35, v: .62, a: .35, cover: .82 }], door: [-2.4, 0] },
  // Four metres square, the gun platform lies 5.6 m up; the ladder is on the back wall
  tower: { box: [[0, 0, 2.05, 2.05, 5.6, 1, 1, 3]], posts: [{ u: 1.15, v: 0, a: 0, cover: .74, gun: 1, via: [-3.0, -.9], lift: 5.6 }, { u: -.5, v: -1.3, a: -PI / 2, cover: .74, via: [-3.0, -.9], lift: 5.6 }, { u: -.5, v: 1.3, a: PI / 2, cover: .74, via: [-3.0, -.9], lift: 5.6 }], door: [-3.4, 0], light: [1.7, 1.7, 7.4] },
  // Stacked boxes behind a low wall of bags. Stands beside a trench or in the open
  dump: { box: [[1.75, 0, .34, 1.7, 1.05, .75, .96, 3], C(-.1, -1.2, .85, .42, 1.2), C(-.1, 1.2, .85, .42, 1.2)], posts: [{ u: .9, v: -.45, a: 0, cover: .8 }, { u: .9, v: .55, a: 0, cover: .8 }], door: [-2.6, 0] },
  bunker: { box: [[1.75, 0, .42, 2.1, 1.75, 1, .84, 3], [-.1, 1.75, 1.8, .42, 1.75, 1, .88, 3], [-.1, -1.75, 1.8, .42, 1.75, 1, .88, 3], [2.7, 0, .6, 2.6, .5, .1, 1, 0]], pit: [['comm', 2.3, 1.04, [[-.35, -.28], [.2, 0], [-.35, .28]]], ['comm', 1.35, 1.04, [[-.6, 0], [-2.7, 0]]]], posts: [{ u: .85, v: -.62, a: -.1, cover: .96 }, { u: .85, v: .62, a: .1, cover: .96 }, { u: -.35, v: -.95, a: -PI / 2, cover: .96 }, { u: -.35, v: .95, a: PI / 2, cover: .96 }], door: [-3.2, 0], rear: 2.7 },
  pillbox: { box: [[2.95, 0, .42, 3.3, 2.4, 1, .93, 3], [0, 2.95, 3.3, .42, 2.4, 1, .95, 3], [0, -2.95, 3.3, .42, 2.4, 1, .95, 3], [-2.95, 2.0, .42, 1.3, 2.4, 1, .97, 3], [-2.95, -2.0, .42, 1.3, 2.4, 1, .97, 3]], posts: [{ u: 1.9, v: -1.25, a: 0, cover: .97 }, { u: 1.9, v: 1.25, a: 0, cover: .97 }, { u: .2, v: -1.95, a: -PI / 2, cover: .97 }, { u: .2, v: 1.95, a: PI / 2, cover: .97 }, { u: 1.95, v: 0, a: 0, cover: .97 }], door: [-4.6, 0] },
  sandbags: { box: [[0, 0, .36, 1.82, 1.08, .75, .97, 5]], posts: [{ u: -.85, v: -.85, a: 0, cover: .8 }, { u: -.85, v: .85, a: 0, cover: .8 }], line: 1 },
  twall: { box: [[0, 0, .36, 1.82, 3.1, 1, 1, 3]], posts: [], line: 1 },
  wire: { box: [], posts: [], line: 1, wire: 1 },
  mines: { box: [], posts: [], line: 1, mines: [[-.95, -.85], [-.8, 1.0], [.9, -.95], [.85, .8]] },
  hedgehogs: { box: [[0, -1.2, .5, .5, 1.1, .2, .4, 2], [.15, 0, .5, .5, 1.1, .2, .4, 2], [0, 1.2, .5, .5, 1.1, .2, .4, 2]], posts: [], line: 1 },
  camonet: { box: [], posts: [], net: 1 },
  aagun: { box: [[-.2, 0, 1.5, 1.2, 2.2, .9, .95, 3], ...ring(2.35, 14, .5, .85)], posts: [], door: [-3.2, 0], gun: [0, 0] },
  ied: { box: [], posts: [], flat: 1 },
  // A plate of boards with a trap door in it, level with the ground
  tunnel: { box: [], posts: [], door: [0, 0], flat: 1, hatch: 1 },
  // Missile silo: a walled yard with the two steel doors of the shaft in the middle, a concrete control room at the back. The gate is at the front
  silo: { box: [...camp(9.2, 3.2, 0, 2.2), [0, 0, 2.7, 2.7, .8, .2, 1, 3], C(-5.6, 5.4, 2.4, 1.5, 2.8), C(-5.8, -5.6, 1.9, 1.2, 2.2), [5.6, 6.0, .4, .4, 7, .1, .5, 1]], posts: wallPosts(9.2, { f: [4.8, -5, -6.1], p: [5.3, 0, -4.8], m: [2.4, -.4, -3.4], b: [-3, 2.2] }), door: [12.6, 0], gate: [13.6, 0], yard: [5.4, 0] },
  // One click-and-drag piece of a defence line stands for a stretch of fire trench with wire in front (build.js makes both); as a structure it never exists
  dline: { box: [], posts: [], line: 1 },
  // Below ground (tunnels.js): one tile of tunnel, a charge under its roof, rooms of 7.2 x 7.2 m
  tile: { box: [], posts: [], under: 1 },
  charge: { box: [], posts: [], under: 1 },
  aidpost: { box: [], posts: [], door: [0, 0], under: 1, beds: [...row(4, -2.05, 1.55, -2.4), ...row(4, -2.05, 1.55, 2.4)] /* where the cots stand: the room is drawn turned by half a turn (render/under.js) */ },
  tbarracks: { box: [], posts: [], door: [0, 0], under: 1 },
};
export const heavyGun = side => side === 'west' ? 'm2' : 'dshk';
// How deep two rectangles overlap in metres (<= 0: apart). d = direction, hx, hy = half sizes, m = extra room around the first
export function overlap(ax, ay, ad, ahx, ahy, bx, by, bd, bhx, bhy, m = 0) {
  const ca = cos(ad), sa = sin(ad), cb = cos(bd), sb = sin(bd), dx = bx - ax, dy = by - ay, C = Math.abs(ca * cb + sa * sb), S = Math.abs(ca * sb - sa * cb), hx = ahx + m, hy = ahy + m; let p = hx + bhx * C + bhy * S - Math.abs(dx * ca + dy * sa), q; if (p <= 0) return p; q = hy + bhx * S + bhy * C - Math.abs(dy * ca - dx * sa); if (q < p) p = q; if (p <= 0) return p; q = bhx + hx * C + hy * S - Math.abs(dx * cb + dy * sb); if (q < p) p = q; if (p <= 0) return p; q = bhy + hx * S + hy * C - Math.abs(dy * cb - dx * sb); return q < p ? q : p;
}

const MAT = { barracks: 'wood', medic: 'wood', tower: 'wood', dump: 'wood', factory: 'metal', research: 'metal', helipad: 'metal', hedgehogs: 'metal', bunker: 'stone', pillbox: 'stone', twall: 'stone', silo: 'stone' };
const DEF = Symbol('def'); // its entry of STRUCTURES, at hand: it is asked for twenty times in a tick. Under a symbol it stays out of saved battles
export class Structure {
  constructor(w, pl, kind, x, y, dir = 0) {
    this[DEF] = null; if (!w) return; const P = w.players[pl], D = this[DEF] = STRUCTURES[kind], L = LAYOUT[kind]; /* at the front what nearly every tick looks at: see Soldier */ this.team = P ? P.team : -1; this.kind = kind; this.gone = 0; this.x = this.y = this.built = this.c = this.s = this.hx = this.hy = this.z = .5; this.workers = 0; this.q = []; this.began = 0; this.gun = null; this.posts = null; this.pl = pl; this.crewed = 0; this.beds = undefined; this.seen = [0, 0, 0, 0]; this.id = w.nextId++; this.isStr = true; this.kind = kind; this.pl = pl; this.team = P ? P.team : -1; this.side = P ? P.faction : 'west'; this.x = this.px = x; this.y = this.py = y; this.dir = this.pdir = dir; this.c = cos(dir); this.s = sin(dir); this.z = this.h = this.ph = w.map.hAt(x, y); this.hx = D.size[0] / 2; this.hy = D.size[1] / 2;
    this.hp = 0; this.built = 0; this.gone = 0; this.goneT = 0; this.burning = 0; this.began = 0; this.paused = 0; this.cost = 0; this.workT = -999; this.workers = 0; this.hitT = -9999; this.fixT = -999; this.seed = w.rng.int(1, 99999); this.kx = [x, x, x, x]; this.ky = [y, y, y, y]; this.ver = 0; this.born = w.tick; this.tiles = []; this.stage = -1;
    this.rally = null; this.crates = 0; this.crewed = 0; this.on = 0; this.up2 = 0; this.pull = 0; this.fix = 0; this.dug = 0; this.armT = 0; this.nth = 0; this.capT = 0; this.capBy = -1; this.lastLoad = w.tick; this.linked = 0; this.gun = null;
    this.crew = this.tie = this.tieT = this.tied = this.broke = this.gunT = this.who = this.evT = this.evN = this.evB = this.razed = this.counted = this.pullT = this.pulled = this.capN = this.armed = this.spent = this.rc = this.drill = this.hold = this.nadeT = this.foeT = this.lad = this.ladT = undefined; this.guard = undefined; this.way = undefined; this.docks = undefined; this.far = undefined; this.dockT = undefined; this.fpv = undefined; this.fpvT = undefined; this.hitBy = undefined; this.lastShot = undefined; this.cuts = undefined; this.air = undefined; this.part = undefined; this.workN = undefined; this.tr = undefined; this.by = undefined; this.beds = undefined; this.m = undefined; this.exit = undefined; // what it gets later: see Soldier
    this.posts = L.posts.map((p, i) => { const [px, py] = this.world(p.u, p.v), o = { i, x: px, y: py, dir: dir + p.a, by: -1, cover: p.cover, step: p.step || 0, lift: undefined, tx: undefined, ty: undefined, gun: undefined, g: undefined }; if (p.lift) { const [vx, vy] = this.world(p.via[0], p.via[1]); o.lift = p.lift; o.tx = px; o.ty = py; o.x = vx; o.y = vy; } if (p.gun) { const id = heavyGun(this.side); o.gun = id; o.g = { W: WEAPONS[id], mag: WEAPONS[id].mag, ammo: WEAPONS[id].ammo, cd: 0 }; } return o; });
    if (L.gun) { const [gx, gy] = this.world(L.gun[0], L.gun[1]), W = WEAPONS.cram; this.gun = { W, x: gx, y: gy, z: this.z + 1.9, a: dir, pa: dir, e: .5, pe: .5, mag: W.mag, ammo: W.ammo, cd: 0, rl: 0, rec: 0, tgt: 0, on: undefined, idle: undefined, tk: undefined, bl: undefined, wait: undefined, los: undefined, losT: undefined, expo: undefined, pz: undefined, sh: undefined, lk: undefined, gap: undefined, more: undefined }; }
    if (L.beds && D.beds) this.beds = new Array(D.beds).fill(0); if (L.mines) this.m = L.mines.map(([u, v]) => { const [mx, my] = this.world(u + w.rng.range(-.25, .25), v + w.rng.range(-.25, .25)); return [mx, my, 1]; });
  }
  get def() { return this[DEF] || (this[DEF] = STRUCTURES[this.kind]); }
  get max() { return this.def.hp; }
  get mat() { return MAT[this.kind] || 'ground'; } // what a bullet throws up when it hits
  world(u, v) { return [this.x + u * this.c - v * this.s, this.y + u * this.s + v * this.c]; }
  local(x, y) { const dx = x - this.x, dy = y - this.y; return [dx * this.c + dy * this.s, -dx * this.s + dy * this.c]; }
  // A named place of the layout in world coordinates: door, gate, yard, park
  at(k) { const p = LAYOUT[this.kind][k] || LAYOUT[this.kind].door || [this.hx + 2, 0]; return this.world(p[0], p[1]); }
  // Distance from a point to the footprint, 0 inside
  dist(x, y) { const [u, v] = this.local(x, y), a = Math.max(0, Math.abs(u) - this.hx), b = Math.max(0, Math.abs(v) - this.hy); return sqrt(a * a + b * b); }
  inside(x, y, m = 0) { const [u, v] = this.local(x, y); return Math.abs(u) <= this.hx + m && Math.abs(v) <= this.hy + m; }
  // How high the walls stand while it is being built
  get up() { return this.built >= 1 ? 1 : clamp(this.built * 1.25, 0, 1); }
  // Is this point inside something hard? (m = tolerance: bullets are traced in half-metre steps)
  solidAt(x, y, z, m = .5) { if (!this.began) return false; const k = this.up, [u, v] = this.local(x, y), h = z - this.z; if (Math.abs(u) > this.hx + 3 || Math.abs(v) > this.hy + 3) return false; for (const b of LAYOUT[this.kind].box) if (Math.abs(u - b[0]) <= b[2] + m && Math.abs(v - b[1]) <= b[3] + m && h > -2.5 && h < b[4] * k + .25) return true; return false; }
  // Where a gun at x, y aims: the widest hard face on its side, never the open yard behind the gate. hi = the tallest thing instead, over a wall or a bank; o = -1..1 along the face. Returns [x, y, z] or null if there is nothing hard
  mark(x, y, hi = 0, o = 0) {
    const [u, v] = this.local(x, y), d = sqrt(u * u + v * v) || 1, cu = u / d, cv = v / d, k = this.up; let b = null, bs = 0; for (const q of LAYOUT[this.kind].box) { const h = q[4] * k; if (h < .35) continue; const s = (hi ? h * h : Math.min(h, 1.4)) * Math.min(4, Math.abs(cv) * q[2] + Math.abs(cu) * q[3]) * (1 + .5 * (q[0] * cu + q[1] * cv) / (this.hx + this.hy)); if (s > bs) { bs = s; b = q; } }
    if (!b) return null; const a = b[0] + (b[2] > b[3] ? o * .6 * b[2] : 0), c = b[1] + (b[2] > b[3] ? 0 : o * .6 * b[3]), h = b[4] * k; return [this.x + a * this.c - c * this.s, this.y + a * this.s + c * this.c, this.z + (hi ? h * .8 : Math.min(.9, h * .62))];
  }
  // Flight of a shell or rocket: distance to the first hard face or -1. Canvas counts too: a rocket bursts on it.
  ray(x, y, z, dx, dy, dz, max) {
    if (!this.began) return -1; const ox = x - this.x, oy = y - this.y, R = this.hx + this.hy + 1, t = -(ox * dx + oy * dy) / Math.max(.02, dx * dx + dy * dy); if (t < -R || t > max + R) return -1; const px = ox + dx * t, py = oy + dy * t; if (px * px + py * py > R * R) return -1;
    const u = ox * this.c + oy * this.s, v = -ox * this.s + oy * this.c, au = dx * this.c + dy * this.s, av = -dx * this.s + dy * this.c, h = z - this.z, k = this.up; let best = -1;
    for (const b of LAYOUT[this.kind].box) {
      if (b[4] * k < .35) continue; let t0 = 0, t1 = max; const f = (o, d, lo, hi) => { if (d > -1e-7 && d < 1e-7) return o >= lo && o <= hi; let p = (lo - o) / d, q = (hi - o) / d; if (p > q) { const r = p; p = q; q = r; } if (p > t0) t0 = p; if (q < t1) t1 = q; return t0 <= t1; };
      if (f(u, au, b[0] - b[2], b[0] + b[2]) && f(v, av, b[1] - b[3], b[1] + b[3]) && f(h, dz, -1.5, b[4] * k) && (best < 0 || t0 < best)) best = t0;
    }
    return best;
  }
}
