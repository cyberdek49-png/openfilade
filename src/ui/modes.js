// Placing, drawing and targeting: what the mouse does while a card, an order button or the ping key is active. One class per tool, all with the same small interface.
//   game.setMode({ k: 'build', kind: 'fob' })          structure: click = place, press and drag = turn it, R + wheel = turn in steps
//   game.setMode({ k: 'line', kind: 'wire' })          wall, wire, mines, tank traps: drag or click from point to point, the next stretch starts where the last one ended
//   game.setMode({ k: 'trench', type: 'fire', shape: 'zigzag' })   freehand (press and draw) or point to point (click, click, Enter); shape and flip may be changed on the mode object at any time
//   game.setMode({ k: 'strike', kind: 'jdam' })        one click or start and direction, jets: ring for the missiles, line for the gun run, R switches (mode.how);   { k: 'drop', kind: 'sf' } parachutes
//   game.setMode({ k: 'order', o: 'attack' | 'assault' | 'retreat' | 'smoke' | 'grenade' | 'rocket' | 'fire' | 'drone' })   order with a target
//   game.setMode({ k: 'direct' })                      the player is the gunner of the selected tanks: turret follows the pointer, left click fires, right click drives (mode.drives), F or Esc ends
//   game.setMode({ k: 'pulldown' })                    take down own buildings: first press marks (drag over the pieces of a line), second press confirms
//   game.setMode({ k: 'ping', p: 'look' })             { k: 'fpv', drone: id } steers a drone
// A mode offers: enter() -> reason or nothing, exit(), down / drag / up (p, button), wheel, key(id) (true = used), tick(dt, p), undo(). drawing = a stroke is being drawn (the HUD fades its lower bar). Everything works while the game is paused.
// For the drawing side: cursor (cursors.js), tip { title, sub, lines, tone, x, y, why: words of the refusal, key: its reason; both together let the overlay say what the violet ground means }, ghost { kind, x, y, dir, ok }, prims() (ground shapes, drawn by render/ghosts.js; plots are outlines without filling: what is planned must never look like water), pieces() (models of a row: kind, side, x, y, dir, tone = a colour of C) and zone { kind, dir() } (which rule decides where the ground is violet).
// PRIMS  { t: 'line', p: [[x, y], ...], c, a, w (m) | px, dash: [on, off] in m }   { t: 'poly', p, fill, a, edge, ea, px }   { t: 'ring', x, y, r, c, a, px, dash }   { t: 'disc', x, y, r, fill, a }   { t: 'sector', x, y, r, a0, a1, fill, a, edge }
//        top: 1 = drawn by overlay.js over smoke, trees and houses (strikes and parachutists always are)
//        { t: 'band', p, w, fill, a, fade: metres over which the ends run out }   { t: 'rungs', p, w, c, a } thin lines across the stroke of a drawing hand   { t: 'loop', p, h, w, fill, a } stripe of the width w right round the stroke p at the distance h
import { STRUCTURES, STRIKES, SQUADS } from '../sim/data/units.js';
import { WEAPONS } from '../sim/data/weapons.js';
import { TRENCH, SHAPES, resamplePath } from '../sim/earth.js';
import { flight, isLob } from '../sim/artillery.js';
import { addText, has, t, num, clock, nameOfKind, orderName } from './text.js';
addText({
  'act.m.draft': 'Finish the line first: {key} digs it, {esc} drops it',
  'act.m.place': 'Click to place, drag to turn', 'act.m.aim': 'Press and drag to aim', 'act.m.line': 'Drag a line', 'act.m.next': 'Next stretch, right click to stop', 'act.m.trench': 'Draw, or click from point to point', 'act.m.trench2': 'Click on, Enter to finish', 'act.m.section': '{n} sections', 'act.m.section1': '1 section', 'act.m.perload': 'per delivery', 'act.m.tint.near': 'Violet: too close to a base', 'act.m.tint.far': 'Violet: too far from a base', 'act.m.tint.enemy': 'Violet: enemy ground', 'act.m.tint.fog': 'Violet: out of sight', 'act.m.tint.edge': 'Violet: outside the map', 'act.m.tint.house': 'Violet: a house stands here', 'act.m.tint.block': 'Violet: something is in the way', 'act.m.tint.road': 'Violet: roads stay open', 'act.m.tint.water': 'Violet: water', 'act.m.tint.steep': 'Violet: too steep', 'act.m.tint.trench': 'Violet: a trench runs here', 'act.m.tint.unit': 'Violet: units stand here', 'act.m.tint.all': 'Violet: blocked ground', 'act.m.short': '{n} supply short', 'act.m.nothing': 'Nothing to take back',
  'act.m.strike': 'Click the target', 'act.m.strike1': 'Click the start of the run', 'act.m.strike2': 'Now the direction', 'act.m.drop': 'Click where they land', 'act.m.nohouse': 'Point at a house',
  'act.m.tooclose': 'Too close: {n} m, minimum {m} m', 'act.m.toofar': 'Out of reach: {n} m of {m} m', 'act.m.flight': '{n} m, {s} s in the air', 'act.m.points': '{n} of {m} rockets laid', 'act.m.pointsGo': 'Enter fires, {key} takes one back', 'act.m.circle': 'Drag wider: more ground, thinner fire', 'act.m.radius': 'Circle {n} m', 'act.m.pullkeep': 'Coming down, {n} %. Click to keep it', 'act.m.ownmen': 'Own men in the circle',
  'act.m.missiles': 'Two missiles into the ring', 'act.m.guns': 'Gun run: middle, then direction', 'act.m.howto': '{key}: {name} instead', 'act.m.how.missiles': 'missiles', 'act.m.how.guns': 'gun run', 'act.m.pull': 'Click a building to pull it down', 'act.m.pull1': 'Let go: it comes down', 'act.m.pullN': '{n} marked, click again to pull down', 'act.m.back': 'comes back', 'act.m.pullno': 'Only your own buildings', 'act.m.pullstop': 'Click to leave it standing', 'act.m.pulltr': 'Trench', 'act.m.direct': '{n} m, click fires', 'act.m.direct2': 'Shift: machine gun', 'act.m.loading': 'Loading, {n} s', 'act.m.nodirect': 'Select a vehicle with a gun first',
  'act.ping.look': 'Look here', 'act.ping.attack': 'Attack here', 'act.ping.defend': 'Hold this', 'act.fpv.lost': 'Signal lost',
  'why.far': 'Too far from a base', 'why.near': 'Too close to a base', 'why.block': 'Something is in the way', 'why.notrench': 'Has to start at a trench', 'why.blocked': 'Something is in the way', 'why.steep': 'Too steep', 'why.water': 'Water', 'why.road': 'Roads stay open', 'why.edge': 'Outside the map', 'why.enemy': 'Enemy ground', 'why.poor': 'Not enough supply', 'why.supply': 'Not enough supply', 'why.need': 'Something else is needed first', 'why.limit': 'Limit reached', 'why.house': 'A house stands here', 'why.trench': 'A trench runs here', 'why.short': 'Too short', 'why.long': 'Too long', 'why.fog': 'Out of sight', 'why.range': 'Out of reach', 'why.unit': 'Units stand here', 'why.notyet': 'Not possible here', 'why.load': 'Loading', 'why.loading': 'Loading', 'why.los': 'No clear line', 'why.line': 'No clear line', 'why.noline': 'No clear line', 'why.outrange': 'Out of range', 'why.min': 'Too close', 'why.ammo': 'No ammunition', 'why.empty': 'No ammunition', 'why.crew': 'Nobody at the gun', 'why.armor': 'Cannot hurt this armour', 'why.armour': 'Cannot hurt this armour', 'why.turn': 'Turret is turning', 'why.low': 'The barrel does not go there', 'why.moving': 'Has to stand still for that', 'why.nogun': 'No gun to aim',
});
// Colours of everything drawn on the battlefield, measured in sharp reference pictures: coral = attack and fire, walk = men on their way, drive = vehicles on their way, goal = plan of the half that goes round and its doors, spot = what is under the pointer, pale = ring of a selected vehicle, green = digging plan, cyan = building plan, mint = allowed, pale yellow = refused, amber = too expensive
// tint = ground where the tool in hand is refused, with its edge rim and the edge of the free side mint;  band = stroke while a trench is drawn, cyan = the same trench once it is ordered, tile = tunnel tile under the pointer, bad = tile that is not possible
export const C = { ok: '#9fe6bd', no: '#ecdc86', plan: '#4cc6ee', dig: '#5bd47c', wall: '#a2ccf2', band: '#7fb6e6', cyan: '#28b0e6', tile: '#7fb6dc', bad: '#e2766a', tick: '#fbe5a4', cream: '#f6efda', walk: '#d3f1e1', drive: '#d29c50', pale: '#efe2a8', goal: '#ebe670', red: '#f58a6e', tint: '#7a48ff', rim: '#b196ff', mint: '#c4f5d3', amb: '#f3a73f', white: '#ffffff', ray: '#f6ecae', spot: '#ece676' };
const { cos, sin, atan2, hypot, PI, round, floor, max, min, abs } = Math, TAU = PI * 2, wrap = a => a - TAU * round(a / TAU), clamp = (v, a, b) => v < a ? a : v > b ? b : v, SEC = 3.6, now = () => performance.now();
// Signs on the ground stand out from it: pale on grass and earth, dark on snow and sand by day, mint below ground. overlay.js calls it for the map and when the view goes down into the tunnels
const TONES = { pale: { walk: C.walk, drive: C.drive, goal: C.goal, red: C.red, rim: C.rim, mint: C.mint }, dark: { walk: '#0a7a36', drive: '#8d4a1a', goal: '#9c6a00', red: '#d53c26', rim: '#6a35f0', mint: '#17a05c' }, deep: { walk: '#93dbac', drive: C.drive, goal: C.goal, red: C.red, rim: C.rim, mint: C.mint } };
export const tone = (theme, time, under) => Object.assign(C, TONES[under ? 'deep' : (theme === 'winter' || theme === 'desert') && !/night|dusk|dawn/.test(time) ? 'dark' : 'pale']);
export const why = r => !r?.why ? t('why.notyet') : has('why.' + r.why) ? t('why.' + r.why, r) : has(r.why) ? t(r.why, r) : String(r.why);

class Mode {
  constructor(game, input, m) { this.g = game; this.in = input; this.o = m; this.k = m.k; this.kind = m.kind; this.cursor = 'place'; this.tip = null; this.ghost = null; this.zone = null; this.ver = 0; this.groundOnly = true; }
  get w() { return this.g.w; }
  get P() { return this.g.w.players[this.g.me]; }
  get p() { return this.in.p; }
  sound(id) { this.in.sound(id); }
  fx(...a) { this.in.fx(...a); }
  done() { this.g.setMode(null); return true; }
  short(cost) { return t('act.m.short', { n: num(Math.ceil(cost - this.P.supply)) }); }
  // Default facing: toward the enemy, in steps of 15 degrees
  front(x, y) { const b = this.w.enemyBase?.(this.P.team, x, y); return b ? round(atan2(b.y - y, b.x - x) / (PI / 12)) * PI / 12 : 0; }
  // Changes whenever the world may have changed. While the game is paused the clock stands still, but plans and buildings can still be added and taken back
  stamp(s = 3) { const w = this.w; return (w.tick >> s) + '|' + w.str.length + '|' + (w.trench?.plans.length || 0) + '|' + (this.P.supply | 0); }
  prims() { return []; }
}
const box = (x, y, dir, l, w) => { const c = cos(dir), s = sin(dir); return [[l, w], [-l, w], [-l, -w], [l, -w]].map(([a, b]) => [x + a * c - b * s, y + a * s + b * c]); };

// ---------------------------------------------------------------- structures
class Build extends Mode {
  constructor(g, i, m) { super(g, i, m); const d = this.def = STRUCTURES[m.kind]; this.dir = m.dir ?? 0; this.own = m.dir !== undefined; this.round = m.kind === 'outpost' || m.kind === 'mgnest'; this.wedge = !!(d?.posts || d?.crew); this.zone = { kind: m.kind, dir: () => this.dir }; this.r = { ok: false }; this.cursor = 'none'; }
  enter() { if (!this.def) return t('why.notyet'); if (this.p.on) this.check(); }
  cost() { return this.w.build.price(this.g.me, this.kind); }
  // own = the player has turned it himself; otherwise it faces the enemy, wherever the pointer goes
  check() {
    const p = this.at || this.p; if (!this.own && !this.at) this.dir = this.front(p.x, p.y); const r = this.r = this.w.build.legal(this.g.me, this.kind, p.x, p.y, this.dir) || { ok: false }, s = r.snap, x = s?.x ?? s?.[0] ?? p.x, y = s?.y ?? s?.[1] ?? p.y, dir = s?.dir ?? s?.[2] ?? this.dir, cost = this.cost(), poor = this.poor = this.P.supply < cost; this.ghost = { kind: this.kind, side: this.P.faction, x, y, dir, ok: !!r.ok }; this.x = x; this.y = y; this.gdir = dir; this.why = r.ok ? null : why(r);
    const v = r.value !== undefined && r.value !== null; this.tip = { tone: r.ok ? poor ? 'amb' : 'ok' : 'no', title: v ? '+' + num(r.value) : cost ? num(cost) : null, icon: v ? null : cost ? 'supply' : null, sub: v ? t('act.m.perload') : null, lines: [r.ok ? poor ? this.short(cost) : this.wedge && !this.at ? t('act.m.aim') : null : this.why].filter(Boolean), why: this.why, key: r.ok ? null : r.why, big: v, x, y, off: max(...this.def.size) / 2 }; this.ver++;
  }
  tick() { if (!this.p.on && !this.at) { this.ghost = this.tip = null; this.sig = ''; return; } const p = this.at || this.p, s = p.x.toFixed(2) + p.y.toFixed(2) + this.dir.toFixed(3) + this.stamp(2); if (s !== this.sig) { this.sig = s; this.check(); } }
  down(p, b) { if (b) return false; this.at = { x: p.x, y: p.y }; this.turned = false; return true; }
  drag(p, b, s) { if (b || !this.at) return; if (this.turned || hypot(p.px - s.px, p.py - s.py) > 14) { this.turned = this.own = true; this.dir = round(atan2(p.y - this.at.y, p.x - this.at.x) / (PI / 36)) * PI / 36; } }
  up(p, b) { if (b || !this.at) return; this.check(); this.at = null; this.sig = ''; if (!this.r.ok) { this.in.deny(this.why); return; } if (this.poor) { this.in.deny(this.short(this.cost())); return; } if (this.turned && !this.kept) this.own = false; this.g.send({ c: 'build', kind: this.kind, x: this.x, y: this.y, dir: this.gdir }); this.sound('ui_place'); this.fx('ripple', this.x, this.y, 'plan'); if (!p.shift) this.done(); /* one building per click on its card, Shift keeps it in hand: otherwise the next right click would only put it away instead of giving an order */ }
  wheel(st, p, turn) { if (!turn) return false; this.spin(st > 0 ? 1 : -1); this.spun = true; return true; }
  spin(n, step = PI / 12) { this.own = this.kept = true; this.dir = wrap(round(this.dir / step) * step + n * step); this.sig = ''; }
  key(id) { if (id === 'turn') { this.spun = false; return true; } if (id === 'undo') return undoLast(this); return false; }
  keyup(id) { if (id === 'turn') { if (!this.spun) this.spin(1, PI / 4); this.spun = false; } }
  undo() { undoLast(this); }
  prims() {
    const G = this.ghost, out = []; if (!G) return out; const c = G.ok ? this.poor ? C.amb : C.ok : C.no, d = this.def, [l, w] = d.size; if (this.round) out.push({ t: 'disc', x: G.x, y: G.y, r: l / 2, fill: c, a: 0 }, { t: 'ring', x: G.x, y: G.y, r: l / 2, c: C.white, a: .95, px: 2.3 }); else out.push({ t: 'poly', p: box(G.x, G.y, G.dir, l / 2 + .4, w / 2 + .4), fill: c, a: 0, edge: c, ea: .95, px: 2 });
    if (this.wedge && G.ok) { const nest = this.kind !== 'outpost', half = (nest ? 55 : 65) * PI / 180, r = nest ? 14 : 26; if (nest) out.push({ t: 'sector', x: G.x, y: G.y, r, a0: G.dir - half, a1: G.dir + half, fill: C.ray, a: .08, edge: C.ray, ea: .8, px: 1.8 }); else { if (this.raySig !== G.x.toFixed(1) + G.y.toFixed(1) + G.dir.toFixed(2)) { this.raySig = G.x.toFixed(1) + G.y.toFixed(1) + G.dir.toFixed(2); this.rays = []; for (let i = 0; i < 7; i++) { const a = G.dir - half + 2 * half * i / 6; this.rays.push([a, this.reach(G.x, G.y, a, 46)]); } } for (const [a, e] of this.rays) out.push({ t: 'line', p: [[G.x + cos(a) * l * .5, G.y + sin(a) * l * .5], [G.x + cos(a) * e, G.y + sin(a) * e]], c: C.ray, a: .92, px: 2.2 }); } }
    if (this.at && this.turned) { const q = l * .5 + 5, hx = G.x + cos(G.dir) * q, hy = G.y + sin(G.dir) * q; out.push({ t: 'line', p: [[G.x, G.y], [hx, hy]], c: C.white, a: .95, px: 2.6 }, { t: 'disc', x: hx, y: hy, r: .8, fill: C.white, a: 1 }); } const L = this.link(G); if (L?.length > 1 && G.ok) out.push({ t: 'rungs', p: L, w: 1.9, c: C.white, a: .4 }, { t: 'band', p: L, w: 1.9, edge: C.white, ea: .9, px: 1.6 }); if (this.r.road?.length > 1) out.push({ t: 'line', p: this.r.road, c: '#c8955c', a: .95, px: 2.6, dash: [4, 3] }); return out;
  }
  // The trench that ties an outpost to the nearest base. Finding the way is expensive: at most five times a second, only after a move of two metres
  link(G) { if (this.r.link !== undefined) return this.r.link; if (this.kind !== 'outpost' || !G.ok || !this.w.trench?.link) return null; const T = now(), q = this.lk; if (q && (hypot(q.x - G.x, q.y - G.y) < 2 && abs(wrap(q.d - G.dir)) < .2 || T - q.t < 200)) return q.L; const L = this.w.trench.link(this.g.me, G.x - cos(G.dir) * this.def.size[0] * .5, G.y - sin(G.dir) * this.def.size[0] * .5, G.x, G.y); this.lk = { x: G.x, y: G.y, d: G.dir, t: T, L }; return L; }
  // How far a gunner in the position sees along one direction (his eyes 1.1 m over the ground)
  reach(x, y, a, R) { const g = this.w.grid, m = this.w.map, z = m.hAt(x, y) + 1.1; let r = 8; for (; r < R; r += 3) { const ex = x + cos(a) * r, ey = y + sin(a) * r; if (ex < 1 || ey < 1 || ex > m.size - 1 || ey > m.size - 1 || g.sight(x + cos(a) * 7, y + sin(a) * 7, z, ex, ey, m.hAt(ex, ey) + .9) < .3) break; } return r; }
}
// Takes back the newest building of this player that is only planned (nobody works on it yet, the whole price comes back)
export function undoLast(m) { const me = m.g.me, q = m.w.str.filter(s => s.pl === me && !s.gone && s.built < 1 && !s.began).pop(); if (!q) { m.in.deny(t('act.m.nothing')); return true; } m.g.send({ c: 'sell', id: q.id }); m.sound('ui_sell'); return true; }

// The pieces of a trench plan as unbroken lines: k = 0 will be dug, 1 is there already, 2 cannot be dug
function runsOf(pcs, k) { const out = []; let cur = null, end = null; for (const c of pcs) { const s = c.old ? 1 : c.s === 2 ? 2 : 0, a = c.p[0]; if (s !== k) { cur = null; continue; } if (cur && hypot(a[0] - end[0], a[1] - end[1]) < .05) cur.push(...c.p.slice(1)); else out.push(cur = c.p.slice()); end = c.p[c.p.length - 1]; } return out; }
// ---------------------------------------------------------------- walls, wire, mines
class Line extends Mode {
  constructor(g, i, m) { super(g, i, m); this.def = STRUCTURES[m.kind]; this.sec = this.def?.size[1] || SEC; this.flip = false; this.a = null; this.n = 0; this.len = 0; this.cost = 0; this.S = []; this.zone = { kind: m.kind, dir: () => 0 }; this.cursor = 'none'; }
  enter() { if (!this.def) return t('why.notyet'); }
  unit() { return this.w.build.price(this.g.me, this.kind); }
  // A piece stands across the stroke: its front (dir) looks toward the enemy, R turns it to the other side
  face(a, x, y) { const d = a - PI / 2; return wrap((cos(d - this.front(x, y)) >= 0) === this.flip ? d + PI : d); }
  // Sections from a to the pointer, each checked on its own
  lay(a, b) {
    const d = hypot(b.x - a.x, b.y - a.y), SEC = this.sec, n = clamp(round(d / SEC), 1, 60), dir = d > .5 ? atan2(b.y - a.y, b.x - a.x) : this.d0 ?? this.front(a.x, a.y) + PI / 2, fd = this.fd = this.face(dir, a.x, a.y), u = this.unit(), can = u ? floor(this.P.supply / u) : 1e9, S = []; let why0 = null, key = null, good = 0; for (let i = 0; i < n; i++) { const x = a.x + cos(dir) * SEC * (i + .5), y = a.y + sin(dir) * SEC * (i + .5), r = this.w.build.legal(this.g.me, this.kind, x, y, fd) || {}; if (!r.ok) { why0 ||= why(r); key ||= r.why; } S.push({ x, y, ok: !!r.ok, pay: good < can }); if (r.ok) good++; }
    this.S = S; this.dir = dir; this.n = good; this.len = n * SEC; this.cost = good * u; this.why = why0; this.end = { x: a.x + cos(dir) * SEC * n, y: a.y + sin(dir) * SEC * n }; const poor = this.cost > this.P.supply; this.tip = { title: this.cost ? num(this.cost) : null, icon: this.cost ? 'supply' : null, lines: [t(good === 1 ? 'act.m.section1' : 'act.m.section', { n: good }) + ', ' + round(this.len) + ' m', poor ? this.short(this.cost) : why0].filter(Boolean), why: why0, key: this.no = key, tone: why0 ? 'no' : poor ? 'amb' : 'ok' }; if (this.def.combo) this.combo(S.filter(q => q.ok && q.pay), fd); this.ver++;
  }
  tick() { const p = this.p; if (!p.on && !this.a) { this.S = []; this.tip = null; this.sig = ''; return; } const s = p.x.toFixed(1) + '|' + p.y.toFixed(1) + (this.a ? this.a.x.toFixed(1) : '') + this.stamp(); if (s === this.sig) return; this.sig = s; if (this.a) { this.lay(this.a, p); return; } const d = this.d0 ?? this.front(p.x, p.y) + PI / 2; const h = this.sec / 2; this.lay({ x: p.x - cos(d) * h, y: p.y - sin(d) * h }, { x: p.x + cos(d) * h, y: p.y + sin(d) * h }); this.tip = { title: this.unit() ? num(this.unit()) : null, icon: 'supply', lines: [this.why || t('act.m.line')], why: this.why, key: this.no, tone: this.why ? 'no' : 'ok' }; }
  down(p, b) { if (b === 2) { if (this.a) { this.a = null; this.chain = false; this.sig = ''; this.sound('ui_click'); return true; } return false; } if (!this.a) { this.a = { x: p.x, y: p.y }; this.chain = false; this.sound('ui_click'); } this.sig = ''; return true; }
  drag() { this.sig = ''; }
  up(p, b, s) { if (b === 2 || !this.a) return; if (hypot(p.px - s.px, p.py - s.py) <= 8 && !this.chain) { this.chain = true; return; } this.lay(this.a, p); this.commit(); }
  commit() { const G = this.S.filter(q => q.ok && q.pay); if (!G.length) { this.in.deny(this.n ? this.short(this.unit()) : this.why || t('why.notyet')); if (!this.chain) this.a = null; return; } const at = G.map(q => [+q.x.toFixed(2), +q.y.toFixed(2)]); this.g.send({ c: 'build', kind: this.kind, x: at[0][0], y: at[0][1], dir: +this.fd.toFixed(4), at }); this.sound('ui_place'); this.d0 = this.dir; this.a = { ...this.end }; this.chain = true; this.sig = ''; }
  key(id) { if (id === 'turn') { this.flip = !this.flip; this.sig = ''; return true; } if (id === 'undo') return undoLast(this); if ((id === 'enter' || id === 'menu') && this.a) { this.a = null; this.chain = false; this.sig = ''; return true; } return false; }
  undo() { undoLast(this); }
  tone(q) { return !q.ok ? 'no' : q.pay ? 'wall' : 'amb'; }
  pieces() { const side = this.P.faction, dir = this.fd; return this.def.combo ? this.S.length ? this.wire.map(q => ({ kind: 'wire', side, x: q.x, y: q.y, dir, tone: 'wall' })) : [] : this.S.map(q => ({ kind: this.kind, side, x: q.x, y: q.y, dir, tone: this.tone(q) })); }
  // A whole position in one stroke (DEFENCE LINE): the zigzag trench and the wire 9 m in front of it, just as the order will plan them (sim/build.js: defenceLine)
  combo(L, a) {
    this.cut = null; this.wire = []; const w = this.w, me = this.g.me, A = L[0], Z = L[L.length - 1], ux = -sin(a), uy = cos(a); if (!A) return; const f = L.length > 1 && (L[1].x - A.x) * ux + (L[1].y - A.y) * uy < 0 ? -1.8 : 1.8, T = w.trench.plan(me, 'fire', 'zigzag', [[A.x - ux * f, A.y - uy * f], ...L.map(q => [q.x, q.y]), [Z.x + ux * f, Z.y + uy * f]], { amp: .8, face: a }); if (T.ok) this.cut = T; this.wire = L.map(q => ({ x: q.x + cos(a) * 9, y: q.y + sin(a) * 9 })).filter(q => w.build.legal(me, 'wire', q.x, q.y, a).ok);
  }
  prims() { const out = [], SEC = this.sec, h = this.def.size[0] / 2 + .25, c = cos(this.dir), s = sin(this.dir), P = this.S; for (let i = 0; i < P.length; i++) { const q = P[i], col = C[this.tone(q)]; if (this.cut && q.ok && q.pay) continue; out.push({ t: 'poly', p: box(q.x, q.y, this.dir, SEC / 2, h), fill: col, a: 0, edge: col, ea: 1, px: 2 }); if (i) { const x = q.x - c * SEC / 2, y = q.y - s * SEC / 2, k = h + .7; out.push({ t: 'line', p: [[x - s * k, y + c * k], [x + s * k, y - c * k]], c: C.white, a: .9, px: 1.8 }); } } if (this.cut && P.length) { const w = this.cut.w + .45; for (const L of runsOf(this.cut.pcs, 0)) out.push({ t: 'rungs', p: L, w, c: C.wall, a: .5 }, { t: 'band', p: L, w, edge: C.wall, ea: .95, px: 1.8 }); for (const q of this.wire) out.push({ t: 'poly', p: box(q.x, q.y, this.dir, SEC / 2, 1.05), fill: C.wall, a: 0, edge: C.wall, ea: .9, px: 1.6 }); } return out; }
}

// ---------------------------------------------------------------- tunnels: square tiles in the grid of the map, painted one after the other
const GRID = 2.4;
class Tiles extends Mode {
  constructor(g, i, m) { super(g, i, m); this.def = STRUCTURES[m.kind]; this.cursor = 'none'; this.S = []; this.n = this.len = this.cost = 0; }
  enter() { if (!this.def) return t('why.notyet'); if (this.g.setUnder && !this.g.under) { this.g.setUnder(true); this.down1 = true; } }
  exit() { if (this.down1 && this.g.under) this.g.setUnder(false); }
  get drawing() { return !!this.path; }
  cell(p) { return [floor(p.x / GRID), floor(p.y / GRID)]; }
  // Steps from one tile to the next sideways or forward, never across a corner
  to(i, j) { const L = this.path, l = L[L.length - 1]; let [a, b] = l; while (a !== i || b !== j) { if (abs(i - a) > abs(j - b)) a += Math.sign(i - a); else b += Math.sign(j - b); const k = L.findIndex(q => q[0] === a && q[1] === b); if (k >= 0) L.length = k + 1; else L.push([a, b]); if (L.length > 120) return; } }
  tick() { const p = this.p; if (!p.on && !this.path) { this.S = []; this.tip = null; this.sig = ''; return; } const [i, j] = this.cell(p), s = i + '|' + j + '|' + (this.path?.length || 0) + this.stamp(); if (s === this.sig) return; this.sig = s; this.ver++; const L = this.path || [[i, j]], u = this.w.build.price(this.g.me, this.kind), can = u ? floor(this.P.supply / u) : 1e9; let why0 = null, good = 0; this.S = L.map(([a, b]) => { const x = (a + .5) * GRID, y = (b + .5) * GRID, r = this.w.build.legal(this.g.me, this.kind, x, y, 0, L) || {}; if (!r.ok) why0 ||= why(r); const o = { x, y, ok: !!r.ok, pay: good < can }; if (r.ok) good++; return o; }); this.n = good; this.len = L.length * GRID; this.cost = good * u; this.why = why0; const poor = this.cost > this.P.supply; this.tip = { title: num(this.cost || u), icon: 'supply', lines: [this.path ? t(good === 1 ? 'act.m.section1' : 'act.m.section', { n: good }) + ', ' + round(this.len) + ' m' : why0 || t('act.m.line'), this.path ? poor ? this.short(this.cost) : why0 : null].filter(Boolean), tone: why0 ? 'no' : poor ? 'amb' : 'ok' }; }
  down(p, b) { if (b) { if (!this.path) return false; this.path = null; this.sig = ''; this.sound('ui_click'); return true; } this.path = [this.cell(p)]; this.sig = ''; this.sound('ui_click'); return true; }
  drag(p, b) { if (b || !this.path) return; this.to(...this.cell(p)); this.sig = ''; }
  up(p, b) { if (b || !this.path) return; this.sig = ''; this.tick(); const G = this.S.filter(q => q.ok && q.pay); this.path = null; this.sig = ''; if (!G.length) { this.in.deny(this.why || this.short(this.def.cost)); return; } const at = G.map(q => [+q.x.toFixed(2), +q.y.toFixed(2)]); this.g.send({ c: 'build', kind: this.kind, x: at[0][0], y: at[0][1], dir: 0, at }); this.sound('ui_place'); }
  key(id) { return id === 'undo' ? undoLast(this) : false; }
  undo() { undoLast(this); }
  // Plain light blue plates, salmon where it is not possible; once ordered they turn green (ghosts.js: plan)
  prims() { const h = GRID * .46; return this.S.map(q => ({ t: 'poly', p: [[q.x - h, q.y - h], [q.x + h, q.y - h], [q.x + h, q.y + h], [q.x - h, q.y + h]], fill: !q.ok ? C.bad : q.pay ? C.tile : C.amb, a: .92 })); }
}

// ---------------------------------------------------------------- trenches
class Trench extends Mode {
  constructor(g, i, m) { super(g, i, m); this.type = TRENCH[m.type] ? m.type : 'fire'; this.shape = m.shape || (this.type === 'fire' ? 'zigzag' : 'line'); this.flip = !!m.flip; this.pts = []; this.free = this.drawing = false; this.r = null; this.n = this.len = this.cost = this.time = this.undoN = 0; this.why = null; this.cursor = 'normal'; }
  get T() { return TRENCH[this.type]; }
  get spot() { return this.type === 'pit' || this.type === 'dugout'; } // a click is a finished job
  // Way the crew looks: toward the enemy, unless the player turned it round
  face(x, y) { const b = this.w.enemyBase?.(this.P.team, x, y), a = b ? atan2(b.y - y, b.x - x) : 0; return this.flip ? wrap(a + PI) : a; }
  // Ends catch existing and planned trenches, so junctions close by themselves
  join(x, y) { const j = this.w.trench.joint(x, y, this.P.team, this.type === 'tank' ? 2.4 : 3.4); return j ? { x: j[0], y: j[1], on: true } : { x, y }; }
  tick() {
    const p = this.p, l = this.pts[this.pts.length - 1], s = [this.type, this.shape, this.flip, this.pts.length, l, this.free ? 0 : p.x.toFixed(1), this.free ? 0 : p.y.toFixed(1), this.stamp(), p.on].join(); if (s === this.sig) return; this.sig = s; this.ver++; this.j = p.on ? this.join(p.x, p.y) : null; let L = this.pts; if (!this.free && L.length && this.j) L = [...L, [this.j.x, this.j.y]]; if (!L.length && this.j) L = [this.type === 'dugout' ? [p.x, p.y] : [this.j.x, this.j.y]];
    if (!L.length) { this.r = this.tip = null; this.n = this.len = this.cost = this.time = 0; return; } this.lay(L);
  }
  // The simulation's own plan is the preview: what is shown is what will be dug
  lay(L) {
    const r = this.r = this.w.trench.plan(this.g.me, this.type, this.shape, L, { face: this.face(L[0][0], L[0][1]) }); this.n = r.n; this.len = r.len; this.cost = r.cost; this.time = r.time.digger; this.squadTime = r.time.squad; this.why = r.ok ? null : why(r); const poor = this.poor = this.cost > this.P.supply, m = round(r.len) + ' m', going = this.pts.length > 0;
    this.tip = { icon: this.cost ? 'supply' : 'dig', title: this.cost ? num(this.cost) : r.ok ? this.spot ? clock(r.time.digger) : m : null, lines: [this.why || (this.cost ? m + ', ' : '') + (this.spot ? '' : clock(r.time.digger)), !r.ok ? null : poor ? this.short(this.cost) : !going && !this.spot ? t('act.m.trench') : !this.free && going ? t('act.m.trench2') : null].filter(Boolean), tone: this.why ? 'no' : poor ? 'amb' : 'ok' }; return r;
  }
  down(p, b) { if (b === 2) { if (!this.pts.length) return false; if (this.pts.length > 1 && !this.free) this.finish(this.pts); else { this.reset(); this.sound('ui_click'); } return true; } const j = this.type === 'dugout' ? p : this.join(p.x, p.y); if (this.spot) { this.finish([[j.x, j.y]]); return true; } const l = this.pts[this.pts.length - 1]; if (l && hypot(l[0] - j.x, l[1] - j.y) < 1.2) { this.finish(this.pts); return true; } this.pts.push([j.x, j.y]); this.drawing = true; this.first = this.pts.length === 1; this.sound('ui_click'); return true; }
  drag(p, b, s) { if (b || this.spot || !this.pts.length) return; if (!this.free) { if (!this.first || hypot(p.px - s.px, p.py - s.py) < 12) return; this.free = true; } const l = this.pts[this.pts.length - 1]; if (hypot(l[0] - p.x, l[1] - p.y) > .9) { this.pts.push([p.x, p.y]); this.sig = ''; } }
  up(p, b) { if (b || !this.free) return; const j = this.join(p.x, p.y); if (j.on) this.pts.push([j.x, j.y]); this.finish(this.pts); }
  finish(L) { const r = this.lay(L); if (!r.ok) this.in.deny(this.why); else if (this.poor) this.in.deny(this.short(this.cost)); else { const P = (this.free ? resamplePath(L, 1.2) : L).map(q => [+q[0].toFixed(2), +q[1].toFixed(2)]), ids = this.g.sel.units.filter(e => e.isSquad || e.def?.dig).map(e => e.id), c = { c: 'dig', type: this.type, shape: this.shape, pts: P, face: +r.face.toFixed(3) }; if (ids.length) c.ids = ids; this.g.send(c); this.sound('ui_place'); this.undoN++; for (const q of this.runs(0)) this.g.overlay?.fx?.('flash', { pts: q, w: r.w }); } this.reset(); }
  reset() { this.pts = []; this.free = this.drawing = false; this.r = null; this.sig = ''; this.why = null; }
  key(id) { if (id === 'enter' && this.pts.length) { this.finish(this.pts); return true; } if (id === 'undo') { this.undo(); return true; } if (id === 'turn') { this.spun = false; return true; } if (id === 'menu' && this.pts.length) { this.reset(); return true; } return false; }
  keyup(id) { if (id === 'turn') { if (!this.spun) this.flip = !this.flip; this.spun = false; } }
  wheel(st, p, turn) { if (!turn || this.spot || this.type === 'tank') return false; const i = SHAPES.indexOf(this.shape); this.shape = SHAPES[(i + (st > 0 ? 1 : -1) + SHAPES.length) % SHAPES.length]; this.spun = true; this.sig = ''; return true; }
  undo() { if (this.pts.length && !this.free) { this.pts.pop(); this.sig = ''; if (!this.pts.length) this.reset(); this.sound('ui_click'); return; } if (!this.w.trench.plans.some(q => q.pl === this.g.me && !q.str)) { this.in.deny(t('act.m.nothing')); return; } this.g.send({ c: 'digundo' }); this.sound('ui_sell'); this.undoN = max(0, this.undoN - 1); }
  exit() { this.reset(); }
  // Pieces of the preview joined to strokes. k: 0 will be dug, 1 is there already, 2 left out
  runs(k) { return runsOf(this.r?.pcs || [], k); }
  prims() {
    // while drawing: a light blue stroke of sharp edges and thin rungs, nothing filled. Before that only a square patch in the grid of the ground lies under the pointer
    const out = [], r = this.r, j = this.j, T = this.type, going = this.pts.length > 0 || this.spot, patch = (x, y, h, fill, a) => out.push({ t: 'poly', p: [[x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y + h]], fill, a }); if (r?.pcs && going) { const w = max(1.6, r.w + .45), ink = (P, col, a) => out.push({ t: 'rungs', p: P, w, c: col, a }, { t: 'band', p: P, w, edge: col, ea: .95, px: 1.8 }); for (const P of this.runs(1)) out.push({ t: 'band', p: P, w, edge: C.white, ea: .6, px: 1.4 }); for (const P of this.runs(2)) ink(P, C.bad, .6); for (const P of this.runs(0)) { ink(P, this.poor ? C.amb : C.band, .5); /* short dashes on the side that looks at the enemy, the same side all along */ if (T !== 'tank' && P.length > 1) { const A = P[0], Z = P[P.length - 1], k = (Z[0] - A[0]) * sin(r.face) - (Z[1] - A[1]) * cos(r.face) < 0 ? -1 : 1; let l = 2.4; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], s = hypot(b[0] - a[0], b[1] - a[1]); for (; l < s; l += 5.5) { const u = (b[0] - a[0]) / s, v = (b[1] - a[1]) / s, x = a[0] + u * l, y = a[1] + v * l, n = w / 2 + .4; out.push({ t: 'line', p: [[x - v * k * n, y + u * k * n], [x - v * k * (n + .65), y + u * k * (n + .65)]], c: '#b9def4', a: .9, px: 3 }); } l -= s; } } } for (const q of r.joins || []) out.push({ t: 'ring', x: q[0], y: q[1], r: 1.6, c: C.white, a: .95, px: 2 }); }
    if (this.pts.length && !this.free) for (const q of this.pts) patch(q[0], q[1], .45, C.white, .95); if (j && !this.free) patch(j.x, j.y, .78, j.on ? C.white : this.why && going ? C.bad : C.band, .92); return out;
  }
}

// ---------------------------------------------------------------- strikes from outside the map
// Jets know two ways: two guided missiles at the worst things inside a ring, or a run of the cannon along a line. R (or the HUD through mode.how) switches between them.
class Strike extends Mode {
  constructor(g, i, m) { super(g, i, m); this.def = STRIKES[m.kind]; this.jet = !!this.def?.ring; this.how = this.jet ? m.mode === 'gun' || m.mode === 'guns' ? 'guns' : 'missiles' : null; this.cursor = 'target'; this.a = null; this.zone = { kind: 's:' + m.kind, dir: () => 0, strike: 1 }; }
  enter() { if (!this.def) return t('why.notyet'); }
  get line() { return !!this.def.line && this.how !== 'missiles'; }
  get drawing() { return !!this.a; }
  legal(x, y) { return this.w.build.strikeLegal(this.g.me, this.kind, x, y); }
  key(id) { if (id === 'turn' && this.jet) { this.how = this.how === 'guns' ? 'missiles' : 'guns'; this.a = null; this.sound('ui_click'); return true; } return false; }
  // Where the plane comes from: the nearest own landing pad, for bombers from outside the map the own edge
  from(x, y) { const w = this.w, me = this.g.me, L = w.str.filter(s => s.pl === me && !s.gone && (s.built ?? 1) >= 1 && s.kind === (this.jet ? 'helipad' : 'hq')); let b = null, bd = 1e9; for (const s of L.length ? L : [w.map.starts[this.P.team] || { x: 0, y: 0 }]) { const d = hypot(s.x - x, s.y - y); if (d < bd) { bd = d; b = s; } } return atan2(y - b.y, x - b.x); }
  // The strip that will be hit: { x0, y0, x, y, a, l }. A gun run is always 60 m long with the first click in its middle, everything else begins at the first click
  end(p) { const A = this.a, d = hypot(p.x - A.x, p.y - A.y), a = d > 2 ? atan2(p.y - A.y, p.x - A.x) : this.from(A.x, A.y), l = this.jet ? RUN : clamp(d, 24, this.def.line), b = this.jet ? l / 2 : 0; return { x0: A.x - cos(a) * b, y0: A.y - sin(a) * b, x: A.x + cos(a) * (l - b), y: A.y + sin(a) * (l - b), a, l }; }
  tick() { const p = this.p; this.ver++; if (!p.on) { this.tip = null; return; } const r = this.r = this.legal(p.x, p.y); this.why = r.ok ? null : why(r); this.tip = { lines: [r.ok || this.a ? t(this.jet ? this.a ? 'act.m.strike2' : 'act.m.' + this.how : this.def.line ? this.a ? 'act.m.strike2' : 'act.m.strike1' : 'act.m.strike') : this.why, this.jet && !this.a ? t('act.m.howto', { key: this.g.keys.label('turn'), name: t('act.m.how.' + (this.how === 'guns' ? 'missiles' : 'guns')) }) : null].filter(Boolean), why: this.a ? null : this.why, key: r.ok || this.a ? null : r.why, tone: r.ok || this.a ? 'ok' : 'no' }; this.cursor = r.ok || this.a ? 'target' : 'forbidden'; }
  down(p, b) { if (b) { if (!this.a) return false; this.a = null; this.sound('ui_click'); return true; } if (!this.a && this.r && !this.r.ok) { this.in.deny(this.why); return true; } if (!this.line) { this.go(this.jet ? { x: p.x, y: p.y, dir: +this.from(p.x, p.y).toFixed(3) } : { x: p.x, y: p.y }); return true; } if (!this.a) { this.a = { x: p.x, y: p.y }; this.fresh = true; this.sound('ui_click'); } return true; }
  up(p, b, s) { if (b || !this.a) return; if (this.fresh && hypot(p.px - s.px, p.py - s.py) < 14) { this.fresh = false; return; } this.fresh = false; const e = this.end(p); this.go({ x: this.a.x, y: this.a.y, x2: e.x, y2: e.y }); }
  go(o) { const c = { c: 'strike', kind: this.kind, ...o }; if (this.o.id !== undefined) c.id = this.o.id; if (this.jet) c.mode = this.how === 'guns' ? 'gun' : 'missiles'; for (const k of ['x', 'y', 'x2', 'y2']) if (c[k] !== undefined) c[k] = +c[k].toFixed(1); this.g.send(c); this.sound('ui_confirm'); this.fx('ripple', o.x, o.y, 'attack'); this.done(); }
  prims() {
    const p = this.p, out = [], d = this.def, W = WEAPONS[this.kind]; if (!p.on && !this.a) return out; const c = this.why && !this.a ? C.no : C.red; if (this.jet && this.how === 'missiles') { // the ring they search, crossed hairs and the arrow of their approach
      const R = d.ring, a = this.from(p.x, p.y), ca = cos(a), sa = sin(a), at = (u, v) => [p.x + ca * u - sa * v, p.y + sa * u + ca * v]; out.push({ t: 'disc', x: p.x, y: p.y, r: R, fill: c, a: .07 }, { t: 'ring', x: p.x, y: p.y, r: R, c, a: .95, px: 2.6, dark: 1 }); for (const k of [0, 1, 2, 3]) { const q = a + PI / 4 + k * PI / 2; out.push({ t: 'line', p: [[p.x + cos(q) * R * .82, p.y + sin(q) * R * .82], [p.x + cos(q) * R, p.y + sin(q) * R]], c, a: .95, px: 2.3 }); } out.push({ t: 'line', p: [at(-R * 1.95, 0), at(-R * .3, 0)], c, a: .95, px: 3 }, { t: 'line', p: [at(-R * .3 - 5, -3.4), at(-R * .3, 0), at(-R * .3 - 5, 3.4)], c, a: .95, px: 3 }); return out; }
    if (!this.a) { const r1 = d.r || W?.blast?.[1] || 8, r2 = d.r ? d.r + 9 : W?.blast?.[2] || 0; out.push({ t: 'disc', x: p.x, y: p.y, r: r1, fill: c, a: .1 }, { t: 'ring', x: p.x, y: p.y, r: r1, c, a: .95, px: 2.3 }); if (r2) out.push({ t: 'ring', x: p.x, y: p.y, r: r2, c, a: .7, px: 1.8, dash: [2.4, 1.8] }); return out; }
    const e = this.end(p), w = this.kind === 'mines' ? 9 : this.kind === 'airstrike' ? 16 : this.kind === 'napalm' ? 14 : this.jet ? 7 : 11, n = max(2, round(e.l / 12)); out.push({ t: 'poly', p: box((e.x0 + e.x) / 2, (e.y0 + e.y) / 2, e.a, e.l / 2, w / 2), fill: c, a: .1, edge: c, ea: .95, px: 2.3 }); for (let i = 1; i < n; i++) { const k = i / n, x = e.x0 + (e.x - e.x0) * k, y = e.y0 + (e.y - e.y0) * k, q = w * .26, cx = cos(e.a) * q, cy = sin(e.a) * q; out.push({ t: 'line', p: [[x - cx - cy, y - cy + cx], [x + cx, y + cy], [x - cx + cy, y - cy - cx]], c, a: .95, px: 2.3 }); } out.push({ t: 'disc', x: this.a.x, y: this.a.y, r: 1, fill: c, a: 1 }); return out;
  }
}
// Parachutists: one click
class Drop extends Mode {
  constructor(g, i, m) { super(g, i, m); this.cursor = 'target'; this.zone = { kind: 'd:' + m.kind, dir: () => 0, strike: 1 }; }
  enter() { if (!SQUADS[this.kind]) return t('why.notyet'); }
  tick() { const p = this.p; this.ver++; if (!p.on) { this.tip = null; return; } const r = this.w.build.dropLegal(this.g.me, this.kind, p.x, p.y), cost = this.w.cost(this.g.me, SQUADS[this.kind].cost), poor = !this.o.paid && cost > this.P.supply; this.why = r.ok ? poor ? this.short(cost) : null : why(r); this.tip = { lines: [this.why || t('act.m.drop')], why: this.why, key: r.ok ? null : r.why, tone: this.why ? r.ok ? 'amb' : 'no' : 'ok' }; this.cursor = this.why ? 'forbidden' : 'target'; }
  down(p, b) { if (b) return false; if (this.why) { this.in.deny(this.why); return true; } this.g.send({ c: 'train', kind: this.kind, x: p.x, y: p.y }); this.sound('ui_confirm'); this.fx('ripple', p.x, p.y, 'plan'); return this.done(); }
  prims() { const p = this.p, c = this.why ? C.no : C.plan; return p.on ? [{ t: 'disc', x: p.x, y: p.y, r: 9, fill: c, a: .06 }, { t: 'ring', x: p.x, y: p.y, r: 9, c, a: .95, px: 2.3 }] : []; }
}

// ---------------------------------------------------------------- orders with a target
// Pulling down: a click begins at once, a click on something that is coming down keeps it. A stroke over the pieces of a line takes them all when the button is let go. What comes back stands at the pointer.
class PullDown extends Mode {
  constructor(g, i, m) { super(g, i, m); this.cursor = 'pull'; this.groundOnly = false; this.marked = new Set(); this.stroke = false; if (m.ids) for (const id of m.ids) this.marked.add(id); }
  get drawing() { return this.stroke; }
  under() { const h = this.g.hover, e = h?.kind === 'str' ? h.e : null; if (e) return !e.gone && e.pl === this.g.me ? e : null; const p = this.p, T = this.w.trench; if (!p.on || !T || h?.kind === 'house') return null; let b = null, bd = 1.4; for (const s of T.near(p.x, p.y, 1.5)) { if (s.str || s.team !== this.P.team) continue; for (const [x, y] of s.p) { const d = hypot(x - p.x, y - p.y); if (d < bd) { bd = d; b = s; } } } return b; }
  get(id) { const e = this.w.byId.get(id); return e?.isStr ? e.gone ? null : e : this.w.trench?.byId.get(id) || null; }
  // Half the price, a tower all of it; what is only planned costs nothing yet and comes back whole. Nothing for a trench
  back(e) { return !e.isStr ? 0 : e.began ? this.w.build.worth(e) : round(e.cost || 0); }
  tick() { for (const id of this.marked) if (!this.get(id)) this.marked.delete(id); this.ver++; const p = this.p, e = this.under(); if (!p.on) { this.tip = null; return; } const L = [...this.marked].map(i => this.get(i)), on = e && this.marked.has(e.id), sum = (L.length && (on || !e) ? L : e ? [e] : []).reduce((a, s) => a + this.back(s), 0); if (!e && this.g.hover?.kind === 'str') { this.tip = { lines: [t('act.m.pullno')], tone: 'no' }; return; } const f = e || L[0], keep = f?.isStr && f.pull; this.tip = f ? { title: sum && !keep ? '+' + num(sum) : null, icon: sum && !keep ? 'supply' : null, lines: [L.length > 1 && (on || !e) ? t('act.m.pullN', { n: L.length }) : keep ? t('act.m.pullkeep', { n: round(100 * (f.pulled || 0)) }) : f.fill ? t('act.m.pullstop') : on ? t('act.m.pull1') : f.isStr ? nameOfKind(f.kind) : t('act.m.pulltr')], tone: 'amb' } : { lines: [t('act.m.pull')], tone: 'ok' }; }
  down(p, b) { if (b) { if (!this.marked.size) return false; this.marked.clear(); this.sound('ui_click'); return true; } const e = this.under(); if (!e) { if (this.g.hover?.kind === 'str') this.in.deny(t('act.m.pullno')); this.marked.clear(); return true; } if (this.marked.has(e.id)) { this.go(p); return true; } this.marked.clear(); this.marked.add(e.id); this.stroke = !e.isStr || !!e.def.line; if (this.stroke) this.sound('ui_click'); else this.go(p); return true; }
  drag(p, b) { if (b || !this.stroke) return; const e = this.under(); if (e && (!e.isStr || e.def.line)) this.marked.add(e.id); }
  up(p) { if (!this.stroke) return; this.stroke = false; this.go(p); }
  go(p) { const all = [...this.marked], neu = all.filter(i => { const e = this.get(i); return e && !e.pull && !e.fill; }), ids = neu.length ? neu : all; /* the command turns each one round: what is coming down already is left alone when others are meant */ if (!ids.length) return; this.g.send({ c: 'pulldown', ids }); this.sound('ui_sell'); for (const id of ids.slice(0, 12)) { const e = this.get(id); if (e) this.fx('ripple', e.x, e.y, 'attack'); } this.marked.clear(); if (!p?.shift) this.done(); }
  key(id) { if (id === 'pulldown' || id === 'enter') { if (this.marked.size) this.go(this.p); else if (id === 'pulldown') this.done(); return true; } if (id === 'menu' && this.marked.size) { this.marked.clear(); return true; } return false; }
  prims() { const out = [], h = this.under(), put = (e, c, a) => { if (!e.isStr) { out.push({ t: 'band', p: e.p, w: e.w + .6, fill: c, a, edge: c, ea: 1, px: 2.2 }); return; } const [l, b] = e.def.size, m = .5; out.push({ t: 'poly', p: box(e.x, e.y, e.dir || 0, l / 2 + m, b / 2 + m), fill: c, a, edge: c, ea: 1, px: 2.4 }); }; for (const id of this.marked) { const e = this.get(id); if (e) put(e, C.red, .06); } if (h && !this.marked.has(h.id)) put(h, C.amb, .04); return out; }
}

// The player as gunner: the turret of every selected tank follows the pointer, each left click fires one round there. The right button drives as always. Why it cannot fire stands at the pointer.
// Commands (vehicles.js), one per vehicle: direct { id, on }, aim { id, x, y, h } at most ten times a second, fire { id, x, y, h, sec }: sec 1 = the machine gun beside the main gun (Shift). Reads v.direct = { why, loadT, on }.
export const directGun = v => v?.isVeh && !v.dead && v.cls !== 'heli' && v.def?.men ? v.guns?.find(q => q.W && (q.W.kind === 'shell' || q.W.kind === 'cannon')) || v.guns?.find(q => q.W?.kind === 'gun' && q.part !== 'roof') || null : null;
const RUN = 60; // metres a jet's cannon strikes (strikes.js: STRIP)
class Direct extends Mode {
  constructor(g, i, m) { super(g, i, m); this.cursor = 'target'; this.groundOnly = false; this.drives = true; this.sent = 0; this.L = (m.ids ? m.ids.map(id => this.w.byId.get(id)) : this.g.sel.vehicles).filter(v => directGun(v) && this.g.sel.mine(v)); }
  enter() { if (!this.L.length) return t('act.m.nodirect'); this.ids = this.L.map(v => v.id); const s = this.spot(); this.every({ c: 'direct', on: 1, ...(this.p.on ? s : {}) }); }
  exit() { for (const id of this.ids || []) { const v = this.w.byId.get(id); if (v && !v.dead) this.g.send({ c: 'direct', id, on: 0 }); } }
  every(c) { for (const id of this.ids) this.g.send({ ...c, id }); }
  // The point the barrel shall look at: the body of an enemy, the storey of a house, otherwise the ground
  spot() { const h = this.g.hover, p = this.p, w = this.w, r = (x, y, z) => ({ x: +x.toFixed(1), y: +y.toFixed(1), h: +z.toFixed(1) }), k = this.g.alpha ?? 1; if (h?.e && h.kind !== 'down' && this.in.enemy(h.e)) { const e = h.m || h.e; if (h.kind === 'str') return r(e.x, e.y, w.map.hAt(e.x, e.y) + 1.1); return r(e.px + (e.x - e.px) * k, e.py + (e.y - e.py) * k, e.h + (e.isVeh ? (e.box?.[2] || 2) * .55 : [1.15, .75, .3][e.stance] || 1)); } if (h?.kind === 'house') { const b = w.grid.buildings[h.b]; if (b) return r(b.x, b.y, b.z0 + min(h.fl ?? 0, b.ns - 1) * 3 + 1.4); } return r(p.x, p.y, w.floorAt(p.x, p.y) + .3); }
  tick() {
    const w = this.w, p = this.p, L = this.L = this.L.filter(v => !v.dead && w.byId.get(v.id) === v && this.g.sel.has(v)); this.ver++; if (!L.length) { this.done(); return; } this.ids = L.map(v => v.id); if (!p.on) { this.tip = null; return; } const v = L[0], W = directGun(v).W, d = hypot(v.x - p.x, v.y - p.y), s = this.at = this.spot(), key = s.x + '|' + s.y + '|' + s.h, T = now(); if (key !== this.last && T - this.sent > 95) { this.last = key; this.sent = T; this.every({ c: 'aim', ...s }); }
    const D = v.direct, q = D?.why, wait = q === 'load' ? D.loadT || 0 : 0; this.why = q === 'load' ? wait > .4 ? t('act.m.loading', { n: wait.toFixed(wait < 3 ? 1 : 0) }) : null : q ? why({ why: q }) : d > W.range ? t('act.m.toofar', { n: round(d), m: W.range }) : null; const second = this.sec1(v); this.tip = { lines: [this.why || t('act.m.direct', { n: round(d) }), second && !q ? t('act.m.direct2') : null].filter(Boolean), tone: this.why ? 'no' : 'ok' }; this.cursor = this.why ? 'forbidden' : 'target';
  }
  // Is there a machine gun beside the main gun?
  sec1(v) { return v.guns.filter(q => q.W && q.part !== 'roof' && (q.part ?? '') === (directGun(v).part ?? '')).length > 1; }
  down(p, b) { if (b) return true; const v = this.L[0], sec = p.shift && v && this.sec1(v) ? 1 : 0; if (this.why && !(sec && v.direct?.why === 'load')) { this.in.deny(this.why); return true; } this.every({ c: 'fire', ...this.spot(), sec }); this.fx('ripple', p.x, p.y, 'attack'); return true; }
  key(id) { if (id === 'fire') { this.done(); return true; } return false; }
  prims() { const out = []; for (const v of this.L.slice(0, 6)) { const W = directGun(v).W, R = W.range; out.push({ t: 'ring', x: v.x, y: v.y, r: R, c: C.ray, a: .9, px: 2.2, dash: [max(1.2, R * .03), max(1, R * .024)], dark: 1 }); } return out; }
  aim() { const v = this.L[0], p = this.p; return v && p.on ? [[v.x, v.y], [p.x, p.y], this.why ? C.no : C.red] : null; }
}

// fire = mortars, guns and launchers, with dispersion, minimum range and time of flight; shell = tank guns, straight onto a spot; both also with vehicles
const GLYPH = { attack: 'attack', assault: 'attack', secure: 'attack', clear: 'attack', breach: 'attack', retreat: 'move', smoke: 'smoke', grenade: 'target', rocket: 'attack', fire: 'target', shell: 'target', drone: 'attack' }, WALK = { attack: 1, assault: 1, retreat: 1, secure: 1, clear: 1, breach: 1 };
class Order extends Mode {
  constructor(g, i, m) { super(g, i, m); this.what = m.o; this.cursor = GLYPH[m.o] || 'target'; this.groundOnly = false; this.pts = []; this.rad = 0; this.G = []; }
  get units() { const s = this.g.sel; return (s.type ? s.active : s.units).filter(e => e.isSquad || e.isVeh); }
  enter() { if (!this.units.length) return t('act.none'); this.G = this.guns(); this.gun = this.G[0]?.W; this.multi = this.gun?.id === 'tos'; }
  // The weapons that will answer: [{ e unit, m man, W weapon, x, y }]
  guns() {
    const o = this.what, out = []; if (WALK[o] || o === 'drone') return out; if (o === 'fire' || o === 'shell') return this.in.gunners(this.units); for (const e of this.units) { if (e.isSquad) { const m = e.men.find(m => !m.state && (o === 'rocket' ? m.w.some(q => q.W.kind === 'rocket' && q.mag + q.ammo > 0) : (o === 'grenade' ? m.nades : m.smokes) > 0)); if (m) out.push({ e, m, W: o === 'rocket' ? m.w.find(q => q.W.kind === 'rocket').W : WEAPONS[o === 'grenade' ? 'frag' : 'smoke'], x: m.x, y: m.y }); } else if (o === 'rocket') { const q = (e.guns || []).find(q => q.W && (q.W.kind === 'missile' || q.W.kind === 'rocket' || q.W.kind === 'shell')); if (q) out.push({ e, W: q.W, x: e.x, y: e.y }); } } return out;
  }
  tick() {
    const p = this.p, o = this.what; this.ver++; if (!this.units.length) { this.g.setMode(null); return; } const G = this.G = this.guns(), W = this.gun = G[0]?.W; this.why = null; if (!p.on) { this.tip = null; return; } if (!W) { const no = this.house(); this.tip = { lines: [this.label(), no ? t('act.m.nohouse') : null].filter(Boolean), tone: no ? 'no' : 'ok' }; return; }
    let best = null, bd = 1e9; for (const q of G) { const d = hypot(q.x - p.x, q.y - p.y), miss = d > q.W.range ? d - q.W.range : q.W.min && d < q.W.min ? q.W.min - d : 0; if (miss < bd || miss === bd && d < best.d) { bd = miss; best = { q, d }; } } this.best = best; const d = best.d, w = best.q.W; if (o === 'smoke') { this.tip = { lines: [orderName(o)], tone: 'ok' }; return; } if (w.min && d < w.min && o !== 'grenade') this.why = t('act.m.tooclose', { n: round(d), m: w.min }); else if (d > w.range) this.why = t('act.m.toofar', { n: round(d), m: w.range }); const fly = isLob(w) ? flight(w, d) : 0, red = !this.why && (o === 'grenade' || isLob(w)) && this.own(this.at || p, this.at ? this.rad : isLob(w) ? this.spread(d, w) : w.blast?.[1] || 2, w) ? t('act.m.ownmen') : null;
    this.tip = { lines: [this.why || (fly ? t('act.m.flight', { n: round(d), s: round(fly) }) : orderName(o === 'fire' && (w.kind === 'shell' || w.kind === 'cannon') ? 'shell' : o)), this.multi ? t('act.m.points', { n: this.pts.length, m: w.mag }) : this.drags && !this.why ? this.at ? t('act.m.radius', { n: round(this.rad) }) : t('act.m.circle') : null, this.multi && this.pts.length ? t('act.m.pointsGo', { key: this.g.keys.label('undo') }) : null, red].filter(Boolean), red, tone: this.why ? 'no' : 'ok' };
  }
  // Do soldiers of our side stand where it can hurt them? r = the circle that is drawn; the splinters fly further (outer ring)
  own(p, r, w) { const R = r + (w.blast && r < 30 ? w.blast[2] : 0), T = this.P.team; return this.w.sol.some(m => m.state < 2 && !m.gone && this.w.players[m.pl]?.team === T && hypot(m.x - p.x, m.y - p.y) < R); }
  // The next click by its name. An assault also says how: the leader of the first squad reads the ground under the pointer as he will when the order arrives (only ground that is seen, or the words would give away what hides there)
  label(h = this.g.hover) {
    const o = this.order(h); if (o !== 'assault') return orderName(o); const w = this.w, q = this.units.find(e => e.isSquad), D = w.drills, p = this.p, set = q?.drill || 'auto'; if (!q || !D?.pick || !w.visible(this.P.team, p.x, p.y)) return orderName(o, set);
    const B = h?.kind === 'house' ? w.grid.buildings[h.b] : null, E = h?.e && h.kind !== 'down' && this.in.enemy(h.e) ? h.m || h.e : null; return orderName(o, set === 'smoke' && !q.fit.some(m => m.smokes > 0) ? 'direct' /* pick() would complain aloud */ : D.pick(q, { t: 'assault', x: E?.x ?? p.x, y: E?.y ?? p.y }, B && !B.dead ? B : null, E, set));
  }
  // CLEAR HOUSE at a bunker or another work of the enemy is an assault on it
  order(h) { return this.what === 'clear' && h?.kind !== 'house' && h?.e?.isStr && this.in.enemy(h.e) ? 'assault' : this.what; }
  // CLEAR HOUSE with nothing under the pointer that could be cleared
  house(h = this.g.hover) { return this.order(h) === 'clear' && h?.kind !== 'house'; }
  get drags() { return (this.what === 'fire' || this.what === 'shell') && !!this.gun?.rocket && !this.multi; } // rocket launchers: drag the size of the circle
  // Two thirds of the rounds fall inside this radius. Ground that somebody watches is hit more tightly (artillery.js: tight)
  spread(d, w, x = this.p.x, y = this.p.y) { const k = this.w.visible(this.P.team, x, y) ? 1.02 : 1.35; return max(1.5, d * (w.acc || 10) * .00122 * (w.rocket ? .5 + .5 * k : k)); }
  down(p, b) {
    if (b) { if (!this.pts.length) return false; this.pts.pop(); this.sound('ui_click'); return true; } const o = this.what; this.tick(); if (this.why || this.house()) { this.in.deny(this.why || t('act.m.nohouse')); return true; } if (WALK[o] || this.drags) { this.at = { x: p.x, y: p.y, hit: this.g.hover }; this.rad = this.rad0 = this.drags ? this.spread(this.best.d, this.best.q.W) : 0; this.dir = undefined; return true; }
    if (this.multi) { this.pts.push([p.x, p.y]); this.sound('ui_click'); if (this.pts.length >= this.gun.mag) this.fire(); return true; } this.fire(p); return true;
  }
  drag(p, b, s) { if (b || !this.at) return; const d = hypot(p.px - s.px, p.py - s.py); if (this.drags) { if (d > 8) this.rad = clamp(hypot(p.x - this.at.x, p.y - this.at.y), this.rad0, 45); } else if (d > 12) { this.dir = this.in.cam.heading(p.px - s.px, p.py - s.py); if (!this.pv || now() - this.pv > 170) { this.pv = now(); this.in.preview = this.in.formation(this.at.x, this.at.y, this.dir); } else if (this.in.preview) this.in.preview.dir = this.dir; } }
  up(p, b) {
    if (b || !this.at) return; const a = this.at; this.at = null; this.in.preview = null; if (this.drags) { this.fire(a, this.rad); return; } const h = a.hit, o = this.order(h), foe = h?.e && h.kind !== 'down' && this.in.enemy(h.e) ? h : null, cmd = { c: 'order', o, x: a.x, y: a.y }; if (this.dir !== undefined) cmd.dir = this.dir; if (o !== 'retreat') { if (foe) cmd.id = foe.m?.id ?? foe.e.men?.find(m => !m.state)?.id ?? foe.id; /* a click on the sign of a squad means one of its men, as with the right button */ if (h?.kind === 'house') { cmd.b = h.b; cmd.x = h.x; cmd.y = h.y; if (h.fl >= h.bld?.ns && h.bld.flat) cmd.f = h.fl; /* a click on a flat roof: they go up and stay there */ } } if (p.shift) cmd.q = 1; this.in.give(cmd); this.fx('ripple', cmd.x, cmd.y, o === 'retreat' ? 'move' : 'attack', foe ? { id: foe.id } : h?.kind === 'house' ? { b: h.b } : null); if (!p.shift) this.done();
  }
  fire(p, r) { const o = this.what, ids = this.units.map(e => e.id), W = this.gun, q = this.p.shift ? { q: 1 } : {}; if (o === 'smoke' || o === 'grenade') this.g.send({ c: o, ids, x: p.x, y: p.y }); else if (this.multi) { const P = this.pts.map(q => [+q[0].toFixed(1), +q[1].toFixed(1)]); if (!P.length) return; p = { x: P[0][0], y: P[0][1] }; this.g.send({ c: 'order', o: 'fire', ids, ...q, x: p.x, y: p.y, pts: P, w: W.id }); } else { const h = this.g.hover, foe = h?.e && h.kind !== 'down' && this.in.enemy(h.e) ? h : null, c = { c: 'order', o: o === 'drone' ? 'drone' : W && (W.kind === 'shell' || W.kind === 'cannon') && !foe ? 'shell' : 'fire', ids, ...q, x: p.x, y: p.y }; if (r) c.r = +r.toFixed(1); if (W) c.w = W.id; if (foe) c.id = foe.m?.id ?? foe.e.men?.find(m => !m.state)?.id ?? foe.id; this.g.send(c); } this.sound('ui_confirm'); this.fx('ripple', p.x, p.y, o === 'smoke' ? 'move' : 'attack'); if (!this.p.shift || this.multi) this.done(); }
  // Pressing the same key again gives the order at the pointer at once; falling back twice means: to the nearest base
  key(id) { const o = this.what, p = this.p; if ((id === o || id === 'shell' && o === 'fire') && p.on) { if (o === 'retreat') { const b = this.w.str.filter(s => s.pl === this.g.me && !s.gone && s.def.base).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0] || this.w.map.starts[this.P.team]; this.in.give({ c: 'order', o, x: b.x, y: b.y }); this.fx('ripple', b.x, b.y, 'move'); return this.done(); } if (!this.multi) { this.down(p, 0); if (this.g.mode === this && this.at) this.up(p, 0); } return true; } if (id === 'enter' && this.multi) { this.fire(); return true; } if (id === 'undo' && this.multi) { this.pts.pop(); return true; } return false; }
  undo() { this.pts.pop(); }
  prims() {
    const out = [], p = this.p, o = this.what; if (!this.gun) return out; const seen = new Set(); for (const q of this.G) { const k = round(q.x / 6) + '|' + round(q.y / 6); if (seen.has(k) || seen.size > 5) continue; seen.add(k); const R = o === 'smoke' ? 30 : q.W.range; out.push({ t: 'ring', x: q.x, y: q.y, r: R, c: C.ray, a: .95, px: 2.3, dash: [max(1.2, R * .035), max(1, R * .028)], dark: 1 }); if (q.W.min > 10) out.push({ t: 'ring', x: q.x, y: q.y, r: q.W.min, c: C.red, a: .95, px: 2, dash: [2.4, 1.8], dark: 1 }); }
    const w = this.best?.q.W || this.gun, spot = (x, y, r, sure) => { const c = this.why && !sure ? C.no : C.red, top = 1; out.push({ t: 'disc', x, y, r, fill: c, a: .08, top }, { t: 'ring', x, y, r, c, a: .95, px: 2.3, top }, { t: 'disc', x, y, r: .35, fill: c, a: 1, top }); if (w.blast && r < 30) out.push({ t: 'ring', x, y, r: r + w.blast[2], c, a: .6, px: 1.6, dash: [1.6, 1.3], top }); }; if (this.multi) for (const q of this.pts) out.push({ t: 'ring', x: q[0], y: q[1], r: w.blast[1], c: C.red, a: .95, px: 2, top: 1 }, { t: 'disc', x: q[0], y: q[1], r: .5, fill: C.red, a: 1, top: 1 });
    if (this.at) spot(this.at.x, this.at.y, this.rad, 1); else if (p.on && this.best) { const q = this.best.q, d = this.best.d; if (o === 'smoke') { const k = min(1, 29 / (d || 1)), x = q.x + (p.x - q.x) * k, y = q.y + (p.y - q.y) * k; out.push({ t: 'disc', x, y, r: 6.5, fill: C.white, a: .12 }, { t: 'ring', x, y, r: 6.5, c: C.white, a: .95, px: 2.3 }); if (k < 1) out.push({ t: 'line', p: [[x, y], [p.x, p.y]], c: C.white, a: .6, px: 1.8, dash: [1.2, 1.2] }); } else spot(p.x, p.y, this.multi ? w.blast[1] : isLob(w) ? this.spread(d, w) : w.blast?.[1] || 2); } return out;
  }
  // Straight dotted line from the weapon to the spot (the overlay draws it like the fire line of an order)
  aim() { return this.gun && this.what !== 'smoke' && !this.why && this.best && this.p.on ? [[this.best.q.x, this.best.q.y], this.at ? [this.at.x, this.at.y] : [this.p.x, this.p.y]] : null; }
}

// ---------------------------------------------------------------- pings: three kinds, chosen by a flick of the mouse
export const PINGS = ['look', 'attack', 'defend'];
class Ping extends Mode {
  constructor(g, i, m) { super(g, i, m); this.cursor = 'ping'; this.pick = PINGS.includes(m.p) ? m.p : 'look'; this.open = !!m.wheel; }
  enter() { const p = this.p; if (this.open && p.on) { this.at = { px: p.px, py: p.py, x: p.x, y: p.y, h: p.h }; this.t = now(); this.pick = null; } else this.open = false; }
  // up: look, lower right: attack, lower left: defend
  tick() { const p = this.p; if (!this.open) { this.tip = p.on ? { lines: [t('act.ping.' + this.pick)], tone: 'ok' } : null; return; } const dx = p.px - this.at.px, dy = p.py - this.at.py; this.pick = hypot(dx, dy) < 16 ? null : PINGS[(round((atan2(dy, dx) + PI / 2) / (TAU / 3)) + 3) % 3]; }
  down(p, b) { if (b) return false; if (this.open) this.go(this.pick || 'look', this.at); else this.go(this.pick, p); return true; }
  keyup(id) { if (id === 'ping' && this.open) { if (this.pick) this.go(this.pick, this.at); else if (now() - this.t < 260) this.go('look', this.at); } }
  key(id) { if (id !== 'ping') return false; this.go(this.pick || 'look', this.at || this.p); return true; }
  go(k, a) { this.g.send({ c: 'ping', x: a.x, y: a.y, k }); this.done(); }
}

// ---------------------------------------------------------------- steering a drone from its own camera
// Sends { c: 'fpv', id, yaw, pitch, thr, dive } at most ten times a second, { c: 'fpv', id, end: 1 } when the player lets go. The renderer shows the drone's view while game.mode.k === 'fpv' (game.mode.drone = its id, yaw and pitch are the newest input).
class Fpv extends Mode {
  constructor(g, i, m) { super(g, i, m); this.drone = m.drone; this.steers = true; this.cursor = 'none'; this.born = now(); this.yaw = this.pitch = 0; this.thr = .6; this.sent = 0; this.out = 0; }
  body() { const d = this.w.byId.get(this.drone); return d && !d.gone ? d : null; }
  enter() {
    const g = this.g, d = this.body(), c = g.cam; if (!d) return t('act.nodrone'); this.yaw = d.dir || 0; this.pitch = clamp(d.look || 0, -.6, .3); this.home = { x: c.x, y: c.y, span: c.span, yaw: c.yaw }; g.pilot = this.drone; if (d.m !== 'man') g.send({ c: 'fpv', id: this.drone, on: 1 }); this.in.el.requestPointerLock?.()?.catch?.(() => {}); // refused without a click: then the pointer steers like a stick
    this.mv = e => { if (!this.in.locked) return; this.yaw += e.movementX * .0032; this.pitch = clamp(this.pitch - e.movementY * .0032, -1.35, .8); }; window.addEventListener('mousemove', this.mv);
  }
  exit() { const g = this.g; window.removeEventListener('mousemove', this.mv); if (this.in.locked) { this.in.unlocking = true; document.exitPointerLock?.(); } if (this.body() && !this.out) g.send({ c: 'fpv', id: this.drone, end: 1 }); g.pilot = 0; if (this.home) g.cam.set(this.home); }
  unlocked() { this.g.setMode(null); }
  tick(dt) {
    const K = this.in.keys, g = this.g, p = this.p, d = this.body(), h = id => K.held(id) ? 1 : 0; if (this.out || !d || d.dead) { this.out ||= now(); if (now() - this.out > 850) g.setMode(null); return; } // the picture breaks up, then the battlefield is back
    if (!this.in.locked && p.inside) { const s = v => Math.sign(v) * Math.max(0, Math.abs(v) - .07) ** 1.4, a = s(p.px / g.cam.w * 2 - 1), b = p.py / g.cam.hpx * 2 - 1; this.yaw += a * dt * 2.7; this.pitch += (clamp(-b * 1.25, -1.35, .8) - this.pitch) * Math.min(1, dt * 7); } this.thr = clamp(this.thr + (h('panUp') - h('panDown')) * dt * 1.4, .2, 1); this.yaw += (h('panRight') - h('panLeft')) * dt * 1.8;
    g.cam.set({ x: d.x + Math.cos(d.dir) * 26, y: d.y + Math.sin(d.dir) * 26, span: 60 }); /* the renderer keeps ready what lies around this point */ const s = [this.yaw.toFixed(3), this.pitch.toFixed(3), this.thr.toFixed(2), !!this.dive].join(), q = now() - this.sent; if (q > 95 && s !== this.last || q > 1000) { this.sent = now(); this.last = s; g.send({ c: 'fpv', id: this.drone, yaw: +wrap(this.yaw).toFixed(3), pitch: +this.pitch.toFixed(3), thr: +this.thr.toFixed(2), dive: this.dive ? 1 : 0 }); }
  }
  down(p, b) { if (b) return false; this.dive = true; return true; }
  up() { this.dive = false; }
}

const KINDS = { build: Build, line: Line, tiles: Tiles, trench: Trench, strike: Strike, drop: Drop, order: Order, ping: Ping, fpv: Fpv, direct: Direct, pulldown: PullDown };
// Card ids work as well: { card: 't:fire' | 's:jdam' | 'wire' | 'fob' | 'sf' }
export function createMode(game, input, m) { if (m.card) { const c = m.card; m = c[1] === ':' ? c[0] === 't' ? { k: 'trench', type: c.slice(2), ...m } : { k: 'strike', kind: c.slice(2), ...m } : STRUCTURES[c] ? { k: 'build', kind: c, ...m } : { k: 'drop', kind: c, ...m }; } const D = STRUCTURES[m.kind]; if (m.k === 'build' && D?.line) m = { ...m, k: 'line' }; if (m.k === 'line' && D?.under) m = { ...m, k: 'tiles' }; const K = KINDS[m.k]; return K ? new K(game, input, m) : null; }
export const modeName = m => m.kind ? nameOfKind(m.kind) : m.type ? TRENCH[m.type].name : '';
