// One vehicle: data only, no behaviour. Also the few shapes the simulation needs and the unit table does not hold: gun pivots, seats in the open, doors, armour.
import { WEAPONS } from '../data/weapons.js';
import { len } from '../gmath.js';
import { TRK, WHL } from '../nav.js';

// Guns by muzzle name: [pivot forward, pivot right, muzzle forward of the pivot, muzzle right of the barrel line, muzzle height], metres, taken from the models.
export const MUZZLE = {
  leopard2: { main: [.05, 0, 7.06, 0, 2.09], coax: [.05, 0, 2.1, -.26, 2.11], roof: [-.2, -.5, .7, 0, 3.05] }, t90: { main: [.15, 0, 5.98, 0, 1.66], coax: [.15, 0, 1.65, .21, 1.72], roof: [-.05, .46, 1.36, .27, 2.59] }, t72: { main: [.15, 0, 5.98, 0, 1.66], coax: [.15, 0, 1.65, .21, 1.72], roof: [.01, .46, 1.69, 0, 2.73] },
  bradley: { main: [.02, .12, 2.87, 0, 2.25], coax: [.02, .12, 1.33, .15, 2.27], tow: [.02, .12, .76, -1.3, 2.63] }, bmp3: { main: [.3, 0, 3.7, 0, 2.02], tow: [.3, 0, 3.7, 0, 2.02], second: [.3, 0, 3.44, .19, 2.04], coax: [.3, 0, 1.66, -.17, 2.04] }, btr80: { main: [.62, 0, 2.6, 0, 2.48], coax: [.62, 0, .88, -.2, 2.5] },
  stryker: { roof: [.42, .32, 1.24, 0, 2.7] }, mrap_west: { roof: [-.32, 0, 1.72, 0, 3.2] }, mrap_east: { roof: [-.8, 0, 1.58, 0, 3.2] }, technical: { main: [-1.5, 0, 1.26, 0, 1.95] }, gepard: { main: [.1, 0, 4.15, 1.33, 2.22] }, kub: { main: [-.35, 0, 3.06, 0, 2.76] },
  howitzer: { main: [.42, 0, 2.69, 0, .89] }, grad: { main: [-1.75, 0, 1.3, 0, 2.24] }, katyusha: { main: [-2.05, 0, 3.6, 0, 2.56] }, tos: { main: [.25, 0, 2.25, 0, 2.24] }, scud: { main: [-5, 0, 0, 0, 3] },
};
// Riders in the open: [forward, height, right, facing in degrees]. On these kinds the ordinary seats are in the open ...
export const OPEN = { technical: [[-1.95, 1.09, .78, 90], [-1.1, 1.09, .78, 90], [-1.15, 1.09, -.78, -90]], rebel4x4: [[0, .97, .39, 0], [-1.24, .9, .64, 150], [-1.24, .9, -.64, -150], [-.84, .94, .28, 20], [-1.62, 1.22, 0, 180]], utility: [[-1.7, 1.12, .8, 90], [-1.7, 1.12, -.8, -90], [-1.2, 1.12, .8, 90]] };
// ... and on these a few men may climb on top when the inside is full (tanks: always on top). Four men on a tank's rear deck, as everybody does.
export const TOP = {
  t90: [[-1.35, 1.44, .92, 90], [-1.35, 1.44, -.92, -90], [-2.15, 1.42, 1, 90], [-2.15, 1.42, -1, -90]], t72: [[-1.4, 1.44, .8, 90], [-1.4, 1.44, -.8, -90], [-2.45, 1.42, .95, 90], [-2.75, 1.42, 0, 180]], leopard2: [[-2.15, 1.72, .95, 90], [-2.15, 1.72, -.95, -90], [-3.05, 1.7, 1, 90], [-3.05, 1.7, -1, -90]],
  bmp3: [[-1.55, 1.78, 1.05, 90], [-1.55, 1.78, -1.05, -90], [-2.7, 1.8, 1.05, 90], [-2.7, 1.8, -1.05, -90]], btr80: [[-.6, 2.1, .92, 90], [-.6, 2.1, -.92, -90], [-1.62, 2.08, .92, 90], [-1.62, 2.08, -.92, -90]], bradley: [[-1.7, 1.98, 1.05, 90], [-1.7, 1.98, -1.05, -90]],
};
// Where the gun crew of a towed gun stands: [forward, right, facing in degrees]
export const GUNCREW = [[-.75, .62, 0], [-.35, -.95, 0], [-1.35, .95, 20], [-2.5, -.95, -20], [-1.7, -1.2, 60]];
export const JOBS = ['driver', 'gunner', 'commander', 'loader', 'loader'];
// Armour against bullets and small cannon, in points taken off every hit from the front (sides 70 %, rear 45 %). Rockets, missiles and tank shells ignore it.
export const ARMOUR = { tank: 12, ifv: 3.2, aa: 2, apc: 1.9, car: 1.6, art: 4, util: 2.6, drone: 0, heli: 0 };
// Share of a near miss that an armoured hull feels (soft vehicles feel all of it, times their softness)
export const NEARMISS = { tank: .35, ifv: .55, aa: .6, apc: .7, car: .8, art: .6, util: .7, drone: 1, heli: 1 };
// Vehicles that can pull a gun (besides those with def.tow)
export const PULLS = new Set(['technical', 'lorry', 'ammo', 'mrap_west', 'mrap_east', 'radar_truck']);
export const SWIMS = new Set(['btr80', 'bmp3']);

// Weapons with .skirmish (missiles of the carriers) reach only so far in the main mode, with tickets or without; the whole battle shares one copy with that range
const arm = (w, id) => { const W = WEAPONS[id], m = w.rules.mode; return W.skirmish && (!m || m === 'conquest' || m === 'legacy') ? (w.arms ||= {})[id] ||= { ...W, range: W.skirmish } : W; };

export class Vehicle {
  constructor(w, pl, D, x, y, dir) {
    if (!w) return; const P = w.players[pl], [hx, hy] = D.dims, n = w.teams.length < 4 ? 4 : w.teams.length;
    // At the front and side by side what nearly every tick looks at: see Soldier. The values follow below
    this.def = D; this.kind = D.id; this.cls = D.cls; this.team = P.team; this.dead = 0; this.x = this.y = this.h = this.dir = this.pitch = this.roll = this.px = this.py = this.ph = this.pdir = this.ppitch = this.proll = this.spd = this.rad = this.c = this.s = .5; this.id = 0; this.isVeh = true; this.guns = null; this.run = undefined; this.box = null; this.towed = 0; this.way = null; this.crew = []; this.riders = []; this.line = []; this.out = null; this.door = .5; this.doorT = this.swapT = 0; this.man = null; this.manLim = this.lim = .5; this.near = []; this.grant = this.deck = this.fireT = this.tow = this.setup = 0; this.work = null; this.settle = 0; this.kt = null; this.seen = null; this.empty = this.swim = 0; this.away = undefined; this.hp = this.vx = this.vy = .5; this.imm = 0; this.nk = 0; this.wheel = this.steer = this.deploy = this.rot = this.off = this.offW = this.R = this.stealthK = .5;
    this.wait = this.bump = this.pi = 0; this.pauseT = -9999; this.job = undefined; this.goal = this.order = null; this.face = null; this.fm = null; this.squeeze = 0; this.direct = null; this.pl = pl; this.blk = 0; this.lastShot = this.thT = -9999; this.fp = null; this.mounts = null; this.req = 0; this.auto = 0;
    this.id = w.nextId++; this.isVeh = true; this.kind = D.id; this.def = D; this.pl = pl; this.team = P.team; this.side = P.faction; this.cls = D.cls; this.nk = D.cls === 'trk' ? TRK : WHL;
    this.x = this.px = x; this.y = this.py = y; this.h = this.ph = 0; this.dir = this.pdir = dir; this.pitch = this.roll = this.ppitch = this.proll = 0; this.vx = this.vy = 0; this.spd = 0; this.wheel = 0; this.steer = 0; this.hp = D.hp; this.dead = 0; this.deadT = 0; this.low = false; this.box = D.dims.slice(); this.rad = len(hx, hy); this.soft = D.soft || 0; this.stealthK = D.stealth || 1;
    this.R = Math.min(9.5, Math.max(4.2, hx * 1.9)); // turning circle of wheels
    this.guns = D.guns.map(([id, part, name, tr]) => ({ W: arm(w, id), part, name, tr, a: 0, pa: 0, e: 0, pe: 0, mag: WEAPONS[id].mag || 1, ammo: WEAPONS[id].ammo, cd: 0, rl: 0, rec: 0, tgt: 0, burst: 0, shotT: 0, lock: 0, miss: 0, busy: 0, val: undefined, hi: undefined, aimT: undefined, aa: undefined, fly: undefined, last: undefined, lastId: undefined, fill: undefined, bl: undefined, pz: undefined, sh: undefined, fr: undefined }));
    this.mounts = []; this.guns.forEach((g, i) => { const m = this.mounts.find(m => m.part === g.part); if (m) m.g.push(i); else this.mounts.push({ part: g.part, tr: g.tr, g: [i], a: 0, e: 0, tgt: 0, pt: null, aimT: 0, blk: 0, idle: 0, los: 0 }); });
    this.seats = D.seats || D.wounded || 0; this.top = TOP[D.id]?.length || 0; this.door = 0; this.doorT = 0; this.inT = 0; this.empty = 0; this.swapT = 0;
    this.order = null; this.queue = []; this.hold = false; this.auto = D.auto || 0; this.wait = 0;
    this.path = null; this.pi = 0; this.way = null; this.goal = null; this.req = 0; this.arrived = 0; this.noway = 0; this.face = null; this.off = 0; this.offW = 0; this.lim = 99; this.manLim = 99; this.blk = 0; this.blkT = 0; this.jamT = 0; this.ghostT = 0; this.kt = null; this.man = null; this.first = 0; this.gave = 0; this.gaveN = 0; this.stuck = 0; this.sideT = null; this.replanT = 0; this.stopT = w.tick; this.grant = 0; this.gateT = -99; this.gateW = 0; this.offT = 0; this.askT = 0; this.askId = 0; this.askAt = -9999; this.crowdT = 0; this.offK = 0; this.knot = [x, y, 0, dir]; this.deck = 0; this.rot = 0; this.bump = 0; this.squeeze = 0; this.tries = 0; this.mx = x; this.my = y; this.c = 1; this.s = 0;
    this.seen = new Array(n).fill(0); this.kx = new Array(n).fill(0); this.ky = new Array(n).fill(0); this.skip = {}; this.hitT = -9999; this.heavyT = -9999; this.hx = this.hy = 0; this.thx = this.thy = 0; this.thK = 0; this.thT = -9999; this.lastShot = -9999; this.contact = -9999;
    this.flareT = 0; this.smokeT = 0; this.smokes = D.smoke || 0; this.smokeCd = 0; this.imm = 0; this.sideD = 0; this.fix = 0; this.burn = 0; this.fireT = 0; this.xp = 0; this.kills = 0; this.rank = 0; this.toss = null; this.stamp = 0;
    this.leaf = 0; this.tow = 0; this.towed = 0; this.deploy = 0; this.want = 0; this.setup = Math.max(0, ...this.guns.map(g => g.W.setup || 0)); this.pack = Math.max(0, ...this.guns.map(g => g.W.pack || (g.W.setup || 0) * .6)); this.load = D.bridge ? 1 : 0; this.work = null; this.swim = 0; this.cq = 0; this.hpSoft = 0; this.born = w.tick;
    this.tg = []; this.fp = null; this.direct = null; this.why = null; this.reach = 0; this.pauseT = -9999; this.hitBy = 0; this.killer = 0; this.how = ''; this.tiles = null; this.sink = 0; this.hatch = 0; this.bailT = 0; this.capT = 0; this.blkShot = -9999; this.blkId = 0; this.swimQ = null; this.fixT = -9999; this.leave = 0; this.settle = 0; this.fm = null;
    this.broke = this.uid = this.jskip = this.smokeF = this.manF = this.drill = this.net = this.rc = this.god = this.keep = undefined; this.restT = undefined; this.who = undefined; this.seek = undefined; this.job = undefined; this.jobT = undefined; this.only = undefined; this.jq = undefined; this.ready = undefined; this.fillT = undefined; this.fly = undefined; this.flares = undefined; this.amb = undefined; this.medOut = undefined; this.last = undefined; this.fq = undefined; this.cuts = undefined; this.halted = undefined; this.loudT = undefined; this.recall = undefined; this.store = undefined; this.home = undefined; this.run = undefined; this.cargo = undefined; this.away = undefined; this.loads = undefined; this.tent = undefined; // what it gets later: see Soldier
  }
}
