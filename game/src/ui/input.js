// Mouse, keyboard and touch of the battlefield: what is under the pointer, selecting, right-click orders, keys, camera steering, hand-over to placing / drawing / targeting modes (modes.js).
//   const input = new Input(game)          needs game.{ w, me, team, cam, sel, send(cmd) } and a canvas (game.gfx.canvas or game.canvas). Fills in what is missing: game.keys, game.pick, game.project, game.setMode, game.act, game.fly, game.look
//   every frame: input.update(dt)          moves the camera, refreshes the pick, runs the mode      (before overlay.draw)
//   after every world step: input.onEvents(w.ev)
//   game.setMode({ k: 'build', kind: 'fob' }) / game.setMode(null)      game.act('stop')      input.deny('text')      input.dispose()
// RULES OF THE MOUSE
//   left click selects exactly what is hit: this one man, this vehicle, structure or house; a badge = the whole unit. Second click on a man = his whole squad, one more (or a second click on a badge or vehicle, or Ctrl) = all of that kind on screen
//   left drag = box, takes the men inside it; Shift adds or removes; a mark with a number (far away) = everybody in it
//   right click = the obvious order for what lies there (walk, attack, get in, man a post, help, dig, pull down, rally); second right click = run; Shift = queue
//   right button held still on something damaged = repair it;  right drag on the ground = the line faces where you drag
//   right button pressed ON an own vehicle and dragged behind it = it backs along this path (cut where it cannot go);  dragged forward = it turns that way
//   middle drag pulls the ground, wheel zooms to the pointer, Alt + wheel changes the floor of a house, edge of the screen scrolls;  Ctrl held = what the selected units can see
import { Keys, ACTIONS } from './keys.js';
import { cursorCss } from './cursors.js';
import { createMode, directGun, undoLast, why as reason } from './modes.js';
import { glassMan, leadMan } from './hand.js';
import { typeOf, alive } from './selection-model.js';
import { lerp, manH, hullDist, segDist, vehHull, strHull, houseHit, houseBox, balks } from './shape.js';
import { pickOf } from '../sim/forms.js';
import { nextForm, sendForm } from './formpick.js';
import { ROLES } from '../sim/data/units.js';
import { INF, TRK, WHL } from '../sim/nav.js';
import { DRILLS } from '../sim/drills.js';
import { F_DEEP, F_BLD, F_WATER } from '../sim/grid.js';
import { SPAN, banks } from '../sim/vehicle/work.js';
import { addText, has, t } from './text.js';
addText({
  'act.noway': 'Nobody gets there', 'act.nodrive': 'No way through for vehicles', 'act.noseat': 'No seat free', 'act.nodoor': 'No way into this ruin', 'act.nofloor': 'This floor is gone', 'act.nocrew': 'Every post is taken', 'act.none': 'Select somebody first', 'act.nosmoke': 'No smoke left', 'act.nonade': 'No grenades left', 'act.norocket': 'No rockets left', 'act.nogun': 'Nobody here can fire at a spot', 'act.nodrone': 'No drones left', 'act.nogroup': 'Group {n} is empty', 'act.noidle': 'Everybody is busy', 'act.nobase': 'No base left', 'act.noevent': 'Nothing happened yet', 'act.few': 'Select at least two squads', 'act.big': 'Together they are more than 14 men', 'act.nosplit': 'Too few men to split',
  'act.stored': 'Group {n} saved', 'act.viewStored': 'View {n} saved', 'act.hold': 'Hold fire', 'act.free': 'Fire free', 'act.marksOff': 'Unit marks are hidden, {key} brings them back', 'act.marksOn': 'Unit marks are back', 'act.follow': 'Following', 'act.nofollow': 'View released', 'act.st.auto': 'Stance: as needed', 'act.st.crouch': 'Stance: kneel', 'act.st.prone': 'Stance: lie flat', 'act.drill': 'Drill: {name}', 'act.sure': 'Press again to confirm',
  'act.h.enter': 'Right click: move in', 'act.h.man': 'Right click: man the posts', 'act.h.mount': 'Right click: get in ({n} free)', 'act.h.take': 'Right click: take it over', 'act.h.tow': 'Right click: hitch it up', 'act.h.repair': 'Right click: repair', 'act.h.help': 'Right click: help him', 'act.h.rearm': 'Right click: fetch ammunition', 'act.h.attack': 'Right click: attack', 'act.h.trench': 'Right click: into the trench', 'act.h.rally': 'Right click: gather here', 'act.h.bridge': 'Right click: lay the bridge here', 'act.h.bridgeback': 'Right click: take the bridge up again',
  'act.h.build': 'Right click: work on it', 'act.h.dig': 'Right click: dig here', 'act.h.pull': 'Right click: take it down', 'act.h.hold': 'Hold: repair', 'act.soldiers': 'That is a job for soldiers', 'act.noeng': 'Needs engineers with tools', 'act.nowork': 'Needs a digger or engineers', 'act.repairing': 'Repair',
  'act.rev.edge': 'Edge of the map', 'act.rev.water': 'Water in the way', 'act.rev.house': 'A house is in the way', 'act.rev.wreck': 'A wreck is in the way', 'act.rev.trench': 'A trench is in the way', 'act.rev.block': 'Something is in the way',
  'act.n.noroute': 'No way there', 'act.n.noentry': 'No way in', 'act.n.full': 'Full', 'act.n.auto': 'Drives on its own', 'act.n.track': 'Track is off', 'act.n.engine': 'Engine is dead', 'act.n.driver': 'Driver is down', 'act.n.vempty': 'Nobody aboard', 'act.n.cant': 'Not with this one', 'act.n.noammo': 'No ammunition', 'act.n.noline': 'No clear line', 'act.n.far': 'Too far', 'act.n.nosmoke': 'No smoke left', 'act.n.notow': 'Cannot tow that', 'act.n.nobridge': 'No bridge aboard', 'act.n.nogap': 'Nothing to bridge here', 'act.n.noleaf': 'No trees or bushes near', 'act.n.leaffull': 'Covered already', 'act.n.widegap': 'Too wide for the bridge', 'act.n.nobank': 'No firm bank', 'act.n.soldiers': 'That is a job for soldiers', 'act.n.notools': 'Needs engineers with tools', 'act.n.whole': 'Nothing broken', 'act.n.nothing': 'Nothing to do there',
  'act.w.range': 'Out of range', 'act.w.line': 'No clear line', 'act.w.armour': 'Armour too thick', 'act.w.load': 'Loading', 'act.w.ammo': 'No ammunition', 'act.w.low': 'Barrel does not go there', 'act.w.moving': 'Has to stand still', 'act.w.crew': 'Nobody at the gun', 'act.w.min': 'Too close',
});
const now = () => performance.now(), clamp = (v, a, b) => v < a ? a : v > b ? b : v, { hypot, cos, sin, PI, abs } = Math, wrap = a => a - 2 * PI * Math.round(a / (2 * PI));
export const STANCES = ['auto', 'crouch', 'prone']; export { DRILLS };
const DRAG = 6, FACE = 12, DOUBLE = 340; // pixels before a press becomes a drag, before a right press sets the facing, ms between two clicks
const HOLD0 = 150, HOLD = 460, MAN_K = 6.5, BOX_W = 160, BACK = 220; // ms until the repair ring shows and until it is full; pixels per metre from which single men can be clicked; width of view (m) up to which a box takes single men; longest way in reverse (m)

// Keys that still work while a line is being drawn: the camera, the floors, the clock, the big map
const DRAFT = /^(turn|zoom|floor|view|event|follow|base|markers|tilt|pause|slower|faster|save|undo|menu|map|log|players)/;
export class Input {
  constructor(game, el = game.gfx?.canvas || game.canvas) {
    this.game = game; this.el = el; this.keys = game.keys ||= new Keys(game.settings); this.p = { px: -1, py: -1, x: 0, y: 0, h: 0, on: false, inside: false, shift: false, ctrl: false, alt: false, touch: false }; this.hover = null; this.left = this.right = this.mid = null; this.box = null; this.boxed = new Set(); this.preview = null; this.last = { t: 0 }; this.lastOrder = { t: 0 }; this.spots = []; this.spotI = 0; this.cut = null; this.cutHover = null; this.touches = new Map(); this.moved = true; this.pickT = 0; this.cursor = ''; this.after = null; this.sure = null; this.baseI = 0; this.lens = false; this.hold1 = 0; this.given = null; this.off = []; this.open = new Map(); this.wish = new Map(); this.shut = false; this.roomT = -99; this.balked = new Map();
    game.input = this; game.mode ??= null; game.project ||= (x, y, h) => game.cam.project(x, y, h ?? game.w.map.hAt(x, y)); game.pick ||= (a, b) => this.pick(a, b); game.setMode ||= m => this.setMode(m); game.act ||= id => this.act(id); game.fly ||= (x, y, span) => game.cam.fly(x, y, { span }); game.look ||= (x, y) => game.cam.set({ x, y }); this.listen();
  }
  get w() { return this.game.w; }
  get cam() { return this.game.cam; }
  get sel() { return this.game.sel; }
  get mine() { return this.game.w.players[this.game.me]; }
  get team() { return this.game.team ?? this.mine?.team ?? 0; }
  opt(id, d) { const v = this.game.settings?.get?.(id); return v === undefined ? d : v; }
  sound(id) { this.game.audio?.ui?.(id); }
  get live() { return this.game.live !== false; }
  get shift() { return this.p.shift; }
  get back() { return this.right?.rev || null; } // the path a vehicle will back along, while it is drawn: { v, pts, len, why, at }

  // --- listening -----------------------------------------------------------------------------------------------------
  on(o, type, fn, opt) { o.addEventListener(type, fn, opt); this.off.push(() => o.removeEventListener(type, fn, opt)); }
  listen() {
    const el = this.el, W = window; el.style.touchAction = 'none'; this.on(el, 'mousedown', e => { this.track(e); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur?.(); this.press(e.button); e.preventDefault(); }); this.on(W, 'mousemove', e => { this.track(e); this.drag(e); }); this.on(W, 'mouseup', e => { this.track(e); this.release(e.button); });
    this.on(el, 'contextmenu', e => e.preventDefault()); this.on(el, 'auxclick', e => e.preventDefault()); this.on(el, 'dblclick', e => e.preventDefault()); this.on(document.documentElement, 'mouseleave', () => { this.p.inside = this.p.on = false; this.moved = true; });
    this.on(el, 'wheel', e => { e.preventDefault(); this.track(e); this.wheel(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 300 : e.deltaY || e.deltaX, e); }, { passive: false });
    this.on(W, 'keydown', e => this.keydown(e)); this.on(W, 'keyup', e => this.keyup(e)); this.on(W, 'blur', () => { this.keys.clear(); this.cancelDrags(); this.lens = false; this.game.mode?.blur?.(); });
    for (const k of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) this.on(el, k, e => { e.preventDefault(); this.touch(k.slice(5), e); }, { passive: false });
    this.on(document, 'pointerlockchange', () => { const on = document.pointerLockElement === el; if (this.locked && !on && this.game.mode?.steers && !this.unlocking) this.game.mode.unlocked?.(); this.locked = on; this.unlocking = false; });
  }
  dispose() { this.setMode(null); for (const f of this.off) f(); this.off.length = 0; this.keys.off?.(); this.el.style.cursor = ''; }
  track(e) { const p = this.p, r = this.rect ||= this.el.getBoundingClientRect(); p.px = e.clientX - r.left; p.py = e.clientY - r.top; p.shift = e.shiftKey; p.ctrl = e.ctrlKey || e.metaKey; p.alt = e.altKey; p.inside = true; p.on = e.target === this.el || !!(this.left || this.right || this.mid); p.touch = false; this.moved = true; }
  resized() { this.rect = null; }
  cancelDrags() { this.left = this.right = this.mid = null; this.box = null; this.boxed.clear(); this.preview = null; this.moved = true; }

  // --- buttons -------------------------------------------------------------------------------------------------------
  press(b) {
    const g = this.game, p = this.p; this.refresh(true); const at = { px: p.px, py: p.py, x: p.x, y: p.y, h: p.h, t: now(), drag: false, hit: this.hover };
    if (b === 1) { if (!g.mode?.steers) this.mid = at; return; }
    const M = g.mode; if (M && !(b === 2 && M.drives)) { const u = M.down?.(p, b); if (u) { this[b ? 'right' : 'left'] = { ...at, mode: M }; /* also when the tool has finished with this press: letting go is no click then */ return; } if (b === 2) { this.setMode(null); this.sound('ui_click'); this.right = { ...at, dead: true }; return; } }
    if (b === 0) this.left = at; else if (b === 2) { this.right = at; const h = at.hit, e = h?.kind === 'veh' ? h.e : null, U = this.sel.units; if (!this.live) return; if (e && !h.badge && this.sel.mine(e) && e.cls !== 'heli' && !e.towed && (U.includes(e) || !U.length)) at.car = e; at.hold = this.context(h)?.hold || null; }
  }
  drag() {
    const p = this.p, m = this.mid, l = this.left, r = this.right; if (m) { const dx = p.px - (m.lx ?? m.px), dy = p.py - (m.ly ?? m.py); if (m.drag || Math.hypot(p.px - m.px, p.py - m.py) > 3) { m.drag = true; if (!this.cam.st.push) this.cam.grab(dx, dy); m.lx = p.px; m.ly = p.py; } }
    if (l && !l.mode && !l.dead) { if (!l.drag && Math.hypot(p.px - l.px, p.py - l.py) > DRAG) l.drag = true; if (l.drag) this.box = [l.px, l.py, p.px, p.py]; }
    if (r && !r.mode && !r.dead && this.live) { const d = hypot(p.px - r.px, p.py - r.py); if (d > FACE) r.hold = null; if (!r.drag && d > FACE && !r.car) r.hit = this.under(r); if (!r.drag && d > FACE && (r.car || this.sel.units.length && r.hit && (r.hit.kind === 'ground' || r.hit.trench))) { r.drag = true; if (r.car && abs(wrap(this.cam.heading(p.px - r.px, p.py - r.py) - r.car.dir)) > 1.75) r.rev = { v: r.car, pts: [[r.car.x, r.car.y]], len: 0, why: null, at: null }; } if (r.rev) { this.refresh(true); this.trail(r.rev); } else if (r.drag) this.face(r); }
    if (this.game.mode?.drag) { const b = l?.mode ? 0 : r?.mode ? 2 : -1; if (b >= 0) { this.refresh(true); this.game.mode.drag(p, b, (l?.mode ? l : r)); } }
  }
  // A direction is often pulled from the very place where one's own men stand, or from the sandbags they lie behind. A click there would mean nothing more than "go there", so a pull means the ground below them
  under(r) { const h = r.hit; if (!h || !['squad', 'group', 'str'].includes(h.kind)) return h; const c = this.context(h); if (c && c.o !== 'move') return h; const [x, y] = h.badge ? [h.e.x, h.e.y] : [r.x, r.y]; return { kind: 'ground', x, y, h: this.w.map.hAt(x, y), trench: this.trenchAt(x, y) }; }
  release(b) {
    const g = this.game, p = this.p, s = b === 0 ? this.left : b === 2 ? this.right : this.mid; if (!s) return; if (b === 1) { this.mid = null; if (!s.drag && g.mode?.middle) g.mode.middle(p); return; } this[b ? 'right' : 'left'] = null; if (s.dead) return; if (s.mode) { if (g.mode === s.mode) { this.refresh(true); g.mode.up?.(p, b, s); } return; }
    if (b === 0) { if (s.drag) this.boxSelect(p.shift); else this.click(s); this.box = null; this.boxed.clear(); } else if (this.live) { const v = this.preview; this.preview = null; if (s.rev) this.reverse(s.rev); else if (s.car && s.drag) this.turnTo(s); else if (s.drag) this.order(s.hit, { q: p.shift, dir: v?.dir ?? this.cam.heading(p.px - s.px, p.py - s.py), rev: this.keys.held('turn') }); else this.rightClick(s); } this.moved = true;
  }
  // --- driving backward along a drawn path ----------------------------------------------------------------------------
  trail(R) {
    const p = this.p, P = R.pts, v = R.v, N = this.w.nav; for (let i = 0; i < P.length - 3; i++) if (hypot(P[i][0] - p.x, P[i][1] - p.y) < 1.7) { P.length = i + 1; R.why = null; break; } /* pulling back shortens it */ let [x, y] = P[P.length - 1]; R.len = 0; for (let i = 1; i < P.length; i++) R.len += hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    for (let n = 0; n < 60; n++) { const d = hypot(p.x - x, p.y - y); if (d < 1.2 || R.len >= BACK) break; const s = Math.min(d, 2), X = x + (p.x - x) / d * s, Y = y + (p.y - y) / d * s, M = this.w.map.size; if (X < 3 || Y < 3 || X > M - 3 || Y > M - 3 || !N.clearLine(x, y, X, Y, v.nk)) { R.why = this.blocked(v, X + (p.x - x) / d, Y + (p.y - y) / d); R.at = [X, Y]; return; } P.push([X, Y]); R.len += s; x = X; y = Y; R.why = null; R.at = null; }
  }
  // What stands in the way of a vehicle at this point
  blocked(v, x, y) { const w = this.w, G = w.grid, M = w.map.size, has = f => { for (const [a, b] of [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) { const i = G.idx(x + a, y + b); if (i >= 0 && G.t[i] & f) return true; } return false; }; if (x < 5 || y < 5 || x > M - 5 || y > M - 5) return 'edge'; if (has(F_DEEP)) return 'water'; if (has(F_BLD)) return 'house'; if (w.veh.some(o => o !== v && o.dead && hypot(o.x - x, o.y - y) < 6)) return 'wreck'; if (w.earth.depth(x, y) > .6) return 'trench'; return 'block'; }
  reverse(R) { const v = R.v, sel = this.sel; if (R.len < 2) return this.deny(t('act.rev.' + (R.why || 'block'))); if (!sel.has(v)) sel.set(v); const L = [v, ...sel.vehicles.filter(o => o !== v && o.cls !== 'heli')], pts = R.pts.slice(1).filter((q, i, A) => i % 2 || i === A.length - 1).map(q => [+q[0].toFixed(1), +q[1].toFixed(1)]), e = pts[pts.length - 1], c = { c: 'order', o: 'reverse', x: e[0], y: e[1], pts }; if (this.p.shift) c.q = 1; this.give(c, 'ui_confirm', L); this.fx('ripple', e[0], e[1], 'move'); if (R.why) this.fx('word', ...(R.at || e), null, { text: t('act.rev.' + R.why) }); return true; }
  // Pressed on a vehicle and dragged forward: it turns toward this side
  turnTo(s) { const v = s.car, p = this.p, sel = this.sel, a = this.cam.heading(p.px - s.px, p.py - s.py), x = v.x + cos(a) * 30, y = v.y + sin(a) * 30; if (!sel.has(v)) sel.set(v); this.give({ c: 'order', o: 'face', x: +x.toFixed(1), y: +y.toFixed(1) }, 'ui_confirm', sel.vehicles.filter(o => o.cls !== 'heli')); return true; }
  wheel(dy, e) { const g = this.game, st = dy / 100; if (g.mode?.wheel?.(st, this.p, this.keys.held('turn'))) return; if (e?.altKey) { this.floor(dy < 0 ? 1 : -1); return; } this.cam.zoom(clamp(st, -4, 4), this.p.px, this.p.py); this.moved = true; }

  // --- touch: one finger moves the map, two fingers zoom, tap selects or orders, long press opens the facing drag ----------
  touch(k, e) {
    const T = this.touches, r = this.rect ||= this.el.getBoundingClientRect(), p = this.p, put = o => { p.px = o.x; p.py = o.y; p.on = p.inside = p.touch = true; p.shift = p.ctrl = p.alt = false; this.moved = true; };
    if (k === 'start') { for (const q of e.changedTouches) T.set(q.identifier, { x: q.clientX - r.left, y: q.clientY - r.top, x0: q.clientX - r.left, y0: q.clientY - r.top, t: now() }); const o = [...T.values()][0]; put(o); clearTimeout(this.hold); if (T.size === 1) { this.gest = { k: 'tap' }; if (this.game.mode) { this.refresh(true); if (this.game.mode.grabs?.(p) && this.game.mode.down(p, 0)) { this.gest = { k: 'mode' }; this.left = { ...o, px: o.x, py: o.y, mode: this.game.mode }; } } else this.hold = setTimeout(() => { if (this.gest?.k !== 'tap' || !this.sel.units.length) return; this.gest = { k: 'face' }; this.press(2); navigator.vibrate?.(12); }, 420); } else { if (this.left?.mode) { this.left = null; } this.gest = { k: 'pinch', d: 0, tap: T.size === 2 && now() - o.t < 250 }; } return; }
    if (k === 'move') { let first = true, dx = 0, dy = 0; for (const q of e.changedTouches) { const o = T.get(q.identifier); if (!o) continue; const x = q.clientX - r.left, y = q.clientY - r.top; if (first) { dx = x - o.x; dy = y - o.y; first = false; } o.x = x; o.y = y; } const L = [...T.values()], o = L[0]; if (!o) return; const G = this.gest; if (G.k === 'pinch' && L.length > 1) { const [a, b] = L, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, d = Math.hypot(a.x - b.x, a.y - b.y); if (G.d) { if (Math.abs(d - G.d) > 1) G.tap = false; this.cam.trip = null; const c = this.cam, [wx, wy] = c.plane(G.x, G.y); c.span = c.spanTo = clamp(c.span * G.d / d, c.minSpan, c.maxSpan); const [nx, ny] = c.plane(cx, cy); c.x += wx - nx; c.y += wy - ny; c.limit(); } G.d = d; G.x = cx; G.y = cy; return; }
      put(o); if (G.k === 'mode' || G.k === 'face') { this.drag(); return; } if (G.k === 'tap' && Math.hypot(o.x - o.x0, o.y - o.y0) > 10) { G.k = 'pan'; clearTimeout(this.hold); } if (G.k === 'pan') this.cam.grab(dx, dy); return; }
    clearTimeout(this.hold); const G = this.gest; let o = null; for (const q of e.changedTouches) { o = T.get(q.identifier) || o; T.delete(q.identifier); } if (T.size) return; if (o) put(o); if (G?.k === 'mode') this.release(0); else if (G?.k === 'face') this.release(2); else if (G?.k === 'pinch' && G.tap) { if (this.game.mode) this.setMode(null); else this.sel.clear(); } else if (G?.k === 'tap') { this.refresh(true); if (this.game.mode) { this.press(0); this.release(0); } else { const c = this.context(this.hover); this.press(c && this.sel.units.length && !this.isMine(this.hover) ? 2 : 0); this.release(c && this.sel.units.length && !this.isMine(this.hover) ? 2 : 0); } } this.gest = null; p.on = false;
  }
  isMine(h) { return !!h?.e && this.sel.mine(h.e.sq || h.e) && h.kind !== 'down'; }

  // --- what is under the pointer -----------------------------------------------------------------------------------
  // -> { kind: 'squad' | 'veh' | 'str' | 'down' (wounded man) | 'group' (mark of several units, list) | 'house' | 'ground', e (unit), id, m (man), b, fl (house, storey), x, y, h, trench: [x, y] inside it, badge }
  pick(px, py, { ground = false } = {}) {
    const g = this.game, w = this.w, cam = this.cam, a = g.alpha ?? 1, k = cam.k, team = this.team, G = cam.ground(px, py), low = !!g.ghosts?.low?.on; /* the picture shows the tunnels */ if (ground) return { kind: 'ground', ...G };
    const sign = g.overlay?.hitSign?.(px, py); if (sign) return { kind: 'str', e: sign.e, id: sign.e.id, x: sign.e.x, y: sign.e.y, h: w.map.hAt(sign.e.x, sign.e.y), sign }; /* plate beside a hatch */
    const lies = g.overlay?.hitDown?.(px, py); if (lies) { const [x, y, h] = lerp(lies, a); return { kind: 'down', e: lies, id: lies.id, m: lies, x, y, h }; } // the ring over a wounded man, or his line in an opened one: they lie above the badges
    const badge = g.overlay?.hitBadge?.(px, py); if (badge?.list) return { kind: 'group', list: badge.list, e: badge.list[0], id: badge.list[0].id, x: badge.x, y: badge.y, h: badge.h, badge: true }; if (badge && alive(badge)) return { kind: typeOf(badge), e: badge, id: badge.id, x: badge.x, y: badge.y, h: badge.h ?? w.map.hAt(badge.x, badge.y), badge: true };
    // the house in front decides whether a man behind it can be meant
    let H = null, hz = -1e9; if (!low) for (const b of w.grid.buildings) { if (b.dead) continue; const [x0, y0, x1, y1] = houseBox(cam, b); if (px < x0 - 2 || px > x1 + 2 || py < y0 - 2 || py > y1 + 2) continue; const c = this.cutOf(b.id), q = houseHit(cam, b, px, py, c === undefined ? undefined : c + 1); if (q && q.z > hz) { hz = q.z; H = { kind: 'house', b: b.id, fl: q.s, x: b.x, y: b.y, h: q.z, bld: b }; } }
    let best = null, bs = 1.0001; const take = (s, r) => { if (s < bs) { bs = s; best = r; } }, reach = Math.max(k * .42, 10);
    for (const s of w.sol) { if (s.state > 1 || s.captive || s.mode === 2 || s.mode === 5 || (low ? s.mode !== 4 : s.mode === 4 && !g.under) || !w.knows(team, s)) continue; const inH = s.mode === 1; if (inH && !this.shows(s)) continue; const [x, y, h] = lerp(s, a), [fx, fy] = cam.project(x, y, h); if (Math.abs(fx - px) > reach + 2 || py > fy + reach || py < fy - k * 1.7 - reach) continue; const [tx, ty] = cam.project(x, y, h + manH(s)), d = segDist(px, py, fx, fy, tx, ty) / reach; if (d > 1) continue; take(d * .8 + (H && !inH && hz > h + 1.2 ? .75 : 0) + (s.team === team ? 0 : .05), s.state === 1 ? { kind: 'down', e: s, id: s.id, m: s, x, y, h } : s.sq ? { kind: 'squad', e: s.sq, id: s.sq.id, m: s, x, y, h } : null); }
    if (low) { const T = w.tunnels, q = T ? T.cell(G.x, G.y) : -1; if (q >= 0) for (const s of w.str) if (!s.gone && (s.def.under || s.kind === 'tunnel' && s.built >= 1) && w.knows(team, s) && T.cells(s).includes(q)) take(s.kind === 'charge' ? .8 : .95, { kind: 'str', e: s, id: s.id, x: s.x, y: s.y, h: G.h }); return best || { kind: 'ground', ...G, trench: null }; } /* below: men first, then what stands on the tile under the pointer */
    for (const v of w.veh) { if (v.dead || !w.knows(team, v)) continue; const [x, y, h] = lerp(v, a), [cx, cy] = cam.project(x, y, h); if (Math.abs(cx - px) > k * 9 + 20 || Math.abs(cy - py) > k * 9 + 20) continue; const d = hullDist(vehHull(cam, v, a), px, py); if (d < 6) take(d < 0 ? .45 + clamp(1 + d / (k * 1.2), 0, 1) * .2 : .7 + d / 6 * .25, { kind: 'veh', e: v, id: v.id, x, y, h }); }
    for (const s of w.str) { if (s.gone || !w.knows(team, s) || s.def.under && !g.under && (s.built >= 1 || g.view?.bank) /* what is dug or planned below is not seen from above, so a click cannot mean it */) continue; const [cx, cy] = cam.project(s.x, s.y, w.map.hAt(s.x, s.y)), r = Math.max(...(s.def.size || [4, 4])) * k; if (Math.abs(cx - px) > r + 12 || Math.abs(cy - py) > r + 12) continue; const d = hullDist(strHull(cam, s, w.map), px, py); if (d < 4) take(d < 0 ? .8 : .95, { kind: 'str', e: s, id: s.id, x: s.x, y: s.y, h: w.map.hAt(s.x, s.y) }); }
    if (best) return best; if (H) return H; return { kind: 'ground', ...G, trench: this.trenchAt(G.x, G.y) };
  }
  // Right beside a trench counts as well: the nearest point inside it, or null
  trenchAt(x, y) { const E = this.w.earth, M = this.w.map.size, ok = (a, b) => a > 1 && b > 1 && a < M - 1 && b < M - 1 && E.inside(a, b); if (ok(x, y)) return [x, y]; for (const r of [.7, 1.4]) for (let i = 0; i < 8; i++) { const c = cos(i * PI / 4), s = sin(i * PI / 4); if (ok(x + c * r, y + s * r)) return ok(x + c * (r + .6), y + s * (r + .6)) ? [x + c * (r + .6), y + s * (r + .6)] : [x + c * r, y + s * r]; } return null; }
  refresh(force) { const p = this.p; this.cam.deep = this.game.under ? this.game.view?.depth || 0 : 0; if (!p.inside) { this.hover = this.game.hover = null; return; } const G = this.cam.ground(p.px, p.py); p.x = G.x; p.y = G.y; p.h = G.h; if (force || this.moved || now() - this.pickT > 90) { this.pickT = now(); this.moved = false; this.hover = this.game.hover = p.on ? this.pick(p.px, p.py, { ground: !!this.game.mode?.groundOnly }) : null; } }
  enemy(e) { return !!e && e.team !== this.team; }

  // --- selecting -----------------------------------------------------------------------------------------------------
  click(s) {
    const g = this.game, sel = this.sel, h = s.hit, sh = this.p.shift, T = now(), dbl = T - this.last.t < DOUBLE && Math.hypot(s.px - this.last.px, s.py - this.last.py) < 8; const F = g.overlay?.hitFloor?.(s.px, s.py); if (F) { this.pickFloor(F.b, F.fl); return; } const A = g.overlay?.hitArrow?.(s.px, s.py); if (A) { this.sound('ui_click'); this.cam.fly(A[0], A[1]); return; } /* arrow at the rim: fly there */ const n = dbl && this.last.id === h?.id ? this.last.n + 1 : 1; this.last = { t: T, px: s.px, py: s.py, id: h?.id, n };
    if (!h) return; if (h.sign) { this.sound('ui_click'); h.sign.run(); return; } if (h.kind === 'group') { const L = h.list.filter(e => sel.mine(e)); if (L.length) { if (sh && L.every(e => sel.has(e))) for (const e of L) sel.drop(e); else sel.set(L, sh); this.setCut(null); } else if (!sh) sel.view(h.e); this.sound('ui_click'); return; }
    if (h.kind === 'squad' || h.kind === 'veh' || h.kind === 'str') {
      const e = h.e; if (!sel.mine(e)) { if (!sh) { sel.view(e); this.setCut(null); this.sound('ui_click'); } return; } const man = this.single(h), all = this.p.ctrl || n > (man ? 2 : 1); this.sound('ui_click'); if (all && e.kind) { sel.set(sel.same(e.kind, o => this.onScreen(o)), sh); return; }
      if (sh) { if (man && n === 1) sel.toggleMan(man); else if (man) sel.set(e, true); else sel.toggle(e); return; } if (man && n === 1) sel.pick([man]); else sel.set(e); this.setCut(null); if (e.isSquad) { const m = man || e.men.find(m => m.mode === 1); if (m?.mode === 1) sel.house(m.b, m.fl); } return; }
    if (h.kind === 'down') { if (h.m.sq && sel.mine(h.m.sq)) { sel.set(h.m.sq, sh); this.sound('ui_click'); } return; }
    if (h.kind === 'house') { this.sound('ui_click'); if (!sel.list.length) { const L = [...new Set(this.w.sol.filter(m => m.mode === 1 && m.b === h.b && !m.state && m.sq && sel.mine(m.sq)).map(m => m.sq))]; if (L.length) sel.set(L); } sel.house(h.b, undefined); return; }
    if (!sh) { sel.clear(); this.setCut(null); }
  }
  // The man a click means by himself: only when he is big enough on the screen to be hit on purpose
  single(h) { return h?.kind === 'squad' && h.m && !h.badge && this.cam.k >= MAN_K && h.e.men.length > 1 ? h.m : null; }
  onScreen(e) { const [x, y] = this.game.overlay?.anchor?.(e) || [e.x, e.y]; return this.cam.sees(x, y, this.w.map.hAt(x, y), 4); }
  // Everything of one's own inside a box: { men: soldiers in the open, units: vehicles, structures (only when nothing else is there) and squads that show nothing but their badge (in houses, aboard, or far away) }
  inBox(B, final) {
    const w = this.w, me = this.sel, cam = this.cam, a = this.game.alpha ?? 1, x0 = Math.min(B[0], B[2]), x1 = Math.max(B[0], B[2]), y0 = Math.min(B[1], B[3]), y1 = Math.max(B[1], B[3]), near = cam.viewW <= BOX_W, hit = (x, y, h) => { const [px, py] = cam.project(x, y, h); return px >= x0 && px <= x1 && py >= y0 && py <= y1; }, badge = e => !!this.game.overlay?.badgeIn?.(e, x0, y0, x1, y1), men = [], units = [], low = !!this.game.ghosts?.low?.on;
    for (const q of w.squads) { if (!me.mine(q) || !alive(q)) continue; const M = [], n = men.length; for (const s of q.men) { if (s.state || s.mode === 2 || (low ? s.mode !== 4 : s.mode === 4 && !this.game.under)) continue; if (s.mode === 1) { const c = this.cutOf(s.b); if (near && (c === undefined || s.fl > c)) continue; } M.push(s); const [x, y, h] = lerp(s, a); if (hit(x, y, h + .8)) men.push(s); } const got = men.length > n; if (!near && got) { men.length = n; units.push(q); } else if (!got && (!near || !M.length) && badge(q)) units.push(q); }
    if (!low) for (const v of w.veh) if (me.mine(v) && !v.dead) { const [x, y, h] = lerp(v, a); if (hit(x, y, h + 1) || !near && badge(v)) units.push(v); } if (!men.length && !units.length && final && !low) for (const s of w.str) if (me.mine(s) && !s.gone && hit(s.x, s.y, w.map.hAt(s.x, s.y) + 1)) units.push(s); return { men, units };
  }
  boxSelect(add) { const { men, units } = this.inBox(this.box, true), fight = men.length || units.some(e => e.isSquad || e.isVeh && e.def.cls2 !== 'util'), L = fight ? units.filter(e => !(e.isVeh && e.def.auto)) : units; if (men.length || L.length || !add) { if (men.length || L.length) this.sel.pick(men, add, L); else this.sel.set([]); } if (men.length || L.length) this.sound('ui_click'); this.setCut(null); }

  // --- houses: floor selector ------------------------------------------------------------------------------------------
  // Highest storey that is drawn, undefined = the whole house with its roof. First the cell under the pointer, then what the player has picked, then the houses that stand open because men of ours are inside (rooms)
  cutOf(b) { if (this.shut) return undefined; const c = this.cutHover?.b === b ? this.cutHover : this.cut?.b === b ? this.cut : this.open.get(b); return c && c.fl < this.w.grid.buildings[b].ns ? c.fl : undefined; }
  shows(s) { const c = this.cutOf(s.b); return c === undefined ? s.fl >= this.w.grid.buildings[s.b].ns : s.fl <= c; } // is a man in a house seen: his storey is open, or he is on the roof
  drawn(b) { this.game.view?.cutFloor?.(this.w.grid.buildings[b], this.cutOf(b)); }
  setCut(c) { const o = this.cut; this.cut = c; if (o && o.b !== c?.b) this.drawn(o.b); if (c) this.drawn(c.b); }
  peek(c) { const o = this.cutHover; if (o?.b === c?.b && o?.fl === c?.fl) return; this.cutHover = c; if (o && o.b !== c?.b) this.drawn(o.b); if (c) this.drawn(c.b); }
  // The player picks a storey: it stays as long as men of his are in the house
  storey(b, fl) { const o = this.open.get(b); if (o) { o.fl = fl; o.hand = 1; } this.setCut(fl >= this.w.grid.buildings[b].ns ? null : { b, fl }); this.drawn(b); }
  // Houses with men of ours in them stand open, seen from near enough: at the storey on which the first one walks in, higher when somebody climbs higher, never to and fro. A few seconds after the last one has left the house is whole again. From behind a scope, from a drone and from high above all houses are whole
  // A squad that was sent against a vehicle it cannot hurt, reach or see says so over its badge: at once when it carries nothing for it, otherwise when it has stood there for a second and a half
  balk() { const w = this.w, B = this.balked, T = w.tick; if (!w.inf) return; for (const q of w.squads) if (q.pl === this.game.me && !q.gone && q.order?.id) { const k = balks(w, q), o = B.get(q.id); if (!k || k === 'load') { if (o) B.delete(q.id); continue; } if (!o || o.k !== k || o.e !== q.order.id) B.set(q.id, { k, e: q.order.id, t: T, said: 0 }); const p = B.get(q.id); if (!p.said && (k === 'armour' || k === 'ammo' || T - p.t > 28)) { p.said = 1; this.word(t('act.w.' + k), { id: q.id }); } } else if (B.size && B.has(q.id)) B.delete(q.id); }
  rooms() {
    const g = this.game, w = this.w, shut = !!g.mode?.eye || g.mode?.k === 'fpv' || (g.overlay?.far || 0) > .5; if (shut !== this.shut) { this.shut = shut; for (const b of this.open.keys()) this.drawn(b); if (this.cut) this.drawn(this.cut.b); } if (w.tick >= this.roomT && w.tick < this.roomT + 8) return; this.roomT = w.tick; this.balk(); const B = w.grid.buildings, In = new Map(); for (const s of w.sol) if (s.mode === 1 && s.state < 2 && (g.me < 0 || s.pl === g.me)) { const q = In.get(s.b); if (q === undefined || s.fl > q) In.set(s.b, s.fl); }
    for (const [b, fl] of In) { const o = this.open.get(b); if (o) { o.t = w.tick; if (o.hand || fl <= o.fl) continue; o.fl = fl; } else { const p = this.wish.get(b); this.wish.delete(b); this.open.set(b, { fl: p ?? fl, hand: p === undefined ? 0 : 1, t: w.tick }); } this.drawn(b); } for (const [b, o] of this.open) if (w.tick - o.t > 60 || w.tick < o.t || B[b].dead) { this.open.delete(b); if (o.hand && this.cut?.b === b) this.cut = null; this.drawn(b); }
  }
  pickFloor(b, fl) { // click in the selector: squads that are selected go there, otherwise it only opens the house at that level
    const S = this.sel.squads, B = this.w.grid.buildings[b]; this.sound('ui_click'); if (S.length && this.live) { this.order({ kind: 'house', b, fl, x: B.x, y: B.y, h: B.z0 }, { f: fl, q: this.p.shift }); this.sel.house(b, fl); if (this.open.has(b)) this.storey(b, fl); else this.wish.set(b, fl); } else { this.sel.house(b, fl); this.storey(b, fl); } }
  floor(d) { const h = this.hover, b = this.sel.b >= 0 ? this.sel.b : h?.kind === 'house' ? h.b : this.cut ? this.cut.b : -1; if (b < 0) return false; const B = this.w.grid.buildings[b], c = this.cutOf(b) ?? B.ns, n = d === 0 ? B.ns : clamp(c + d, 0, B.ns); if (this.sel.b !== b) this.sel.house(b, undefined); this.storey(b, n); return true; }

  // --- orders ----------------------------------------------------------------------------------------------------------
  // The obvious order of the selection for a target: { o, cur, hint, ... } or { no: reason } or null
  context(h) {
    if (!h || !this.live) return null; const sel = this.sel, w = this.w, S = sel.squads, V = sel.vehicles, U = sel.units; if (!U.length) { if (h.kind === 'ground' && sel.structures.some(s => this.trains(s))) return { o: 'rally', cur: 'rally', hint: 'act.h.rally' }; return null; }
    const e = h.e, dig = V.some(v => v.def.dig), E = w.vehicles; if (h.kind === 'veh' && e.empty && S.length && E.room(e, S[0]) > 0) return { o: 'mount', cur: 'mount', v: e.id, hint: this.enemy(e) || e.pl !== this.game.me ? 'act.h.take' : 'act.h.mount', n: E.room(e, S[0]) }; if (e && h.kind !== 'down' && this.enemy(e)) return { o: 'attack', cur: 'attack', id: h.kind === 'squad' ? h.m?.id ?? e.men[0]?.id : e.id, tgt: e.id, hint: 'act.h.attack' };
    if (h.kind === 'down') { if (this.enemy(e)) return { o: 'move', cur: 'move' }; return { o: 'move', cur: 'help', hint: 'act.h.help', help: e.id }; }
    if (h.kind === 'group') return { o: 'move', cur: 'move' };
    // a quick right click always means getting in; repairing is the same button held a little longer
    if (h.kind === 'veh') { if (V.includes(e) && !S.length) return null; const hurt = this.damaged(e), fix = hurt && this.tools(S) ? { o: 'repair', cur: 'repair', v: e.id, id: e.id, hint: 'act.h.repair' } : null, n = S.length ? E.room(e, S[0]) : 0; if (n > 0) return { o: 'mount', cur: 'mount', v: e.id, hint: 'act.h.mount', n, hold: fix }; if (fix) return { ...fix, hold: fix }; if (V.length && e.def.towed) return { o: 'tow', cur: 'enter', id: e.id, hint: 'act.h.tow' }; if (hurt && dig && !S.length) return { no: 'act.soldiers' }; if (hurt && S.length) return { no: 'act.noeng' }; if (S.length && (e.def.seats || e.def.wounded)) return { no: 'act.noseat' }; return S.length || V.length ? { o: 'move', cur: 'move' } : null; }
    if (h.kind === 'squad') return U.length === 1 && U[0] === e ? null : { o: 'move', cur: 'move' };
    if (h.kind === 'str') {
      const work = this.jobAt(e, S, dig); if (work && (e.built < 1 || e.pull)) return work; const fix = work && !work.no ? work : null; if (e.kind === 'tunnel' && S.length) return w.tunnels?.left(e) ? { work: e.id, below: 1, cur: 'dig', hint: 'act.h.dig' } : { o: 'tunnel', cur: 'enter', s: e.id, hint: 'act.h.enter', hold: fix }; if (S.length && e.def.crates && e.kind !== 'outpost' && e.crates > 0 && S.some(q => (q.ammo ?? 1) < .6)) return { o: 'rearm', cur: 'enter', s: e.id, hint: 'act.h.rearm', hold: fix }; /* sim/supply.js */ if (e.posts?.length && S.length) return { o: 'man', cur: 'enter', s: e.id, hint: 'act.h.man', hold: fix }; if (S.length && e.def.beds && S.some(q => q.men.some(m => m.hp < 70))) return { o: 'heal', cur: 'help', s: e.id, hold: fix }; if (fix) return { ...fix, hold: fix }; return this.way(h, S, V); }
    if (h.kind === 'house') { if (!S.length) return { o: 'attack', cur: 'attack', b: h.b, house: 1 }; const foes = w.sol.some(m => m.mode === 1 && m.b === h.b && !m.state && !m.captive && this.enemy(m) && w.knows(this.team, m)); if (foes) return { o: 'attack', cur: 'attack', b: h.b, house: 1, hint: 'act.h.attack' }; if (!h.bld && !w.grid.buildings[h.b].doors.length || h.bld && !h.bld.doors.length) return { no: 'act.nodoor' }; return { o: 'garrison', cur: 'enter', b: h.b, hint: 'act.h.enter' }; }
    if (S.length || dig) { const q = w.trench?.planAt(h.x, h.y, 1.7); if (q && q.team === this.team) return { work: q.id, cur: 'dig', hint: 'act.h.dig' }; }
    if (this.game.under && S.length && w.tunnels?.near(h.x, h.y, 3, this.team) >= 0) return { o: 'tunnel', cur: 'enter', hint: 'act.h.enter' };
    const B = h.kind === 'ground' && !S.length && this.bridge(h, V); if (B) return B;
    const c = this.way(h, S, V); return h.trench && S.length && !c.no ? { ...c, cur: 'enter', hint: 'act.h.trench', at: h.trench } : c;
  }
  // Work waiting at an own structure: planned or half finished, to be pulled down, damaged
  jobAt(e, S, dig) { const D = e.def, men = S.length > 0, eng = this.tools(S); if (e.pull) return men || dig ? { work: e.id, cur: 'pull', hint: 'act.h.pull' } : null; if (e.built < 1) { if (!men && !dig) return null; if (!men && (D.hands || D.under)) return { no: 'act.soldiers' }; if (!dig && !eng && !D.hands && !D.small && !D.under) return { no: 'act.nowork' }; return { work: e.id, below: D.under ? 1 : 0, cur: D.under ? 'dig' : 'repair', hint: D.under ? 'act.h.dig' : 'act.h.build' }; } if (!this.damaged(e)) return null; return dig || eng || men && D.small ? { work: e.id, cur: 'repair', hint: 'act.h.repair' } : men ? { no: 'act.noeng' } : null; }
  damaged(e) { const max = e.max || e.def?.hp; return e.isVeh ? !!this.w.vehicles.damaged(e) : e.built >= 1 && !!max && e.hp < max * .985; }
  tools(S) { return S.some(q => this.sel.menOf(q).some(m => !m.state && ROLES[m.role].repair)); }
  trains(s) { return s.def.id === 'barracks' || s.def.id === 'factory' || s.def.id === 'helipad' || s.def.id === 'medic' || s.def.id === 'tbarracks' || s.def.id === 'fob' || s.def.id === 'hq'; }

  // Bridge tank: a right click on water or a tank trench lays the bridge across at this place; one that has laid its bridge takes it up again with a click on it. Only the nearest tank gets the order
  bridge(h, V) {
    const w = this.w, E = w.vehicles, T = V.filter(v => v.def.bridge && !v.dead).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y)); if (!T.length || this.game.under) return null; const one = T.find(v => v.load && !v.work), bare = T.find(v => !v.load);
    const own = bare && E.bridges.find(b => { const c = Math.cos(b.dir), s = Math.sin(b.dir), x = h.x - b.x, y = h.y - b.y; return !b.gone && b.team === this.team && Math.abs(x * c + y * s) < b.len / 2 && Math.abs(y * c - x * s) < b.w / 2 + .8; }); if (own) return { o: 'bridge', cur: 'enter', at: [own.x, own.y], dir: own.dir, one: bare, hint: 'act.h.bridgeback' };
    const q = w.grid.idx(h.x, h.y); if (!one || q < 0 || w.nav.clr[TRK][q] >= 5 || !(w.grid.t[q] & (F_DEEP | F_WATER)) && w.earth.sdf[q] > 127) return null; // tanks get along here
    const K = this.gap; let g = K; if (!K || K.hx !== h.x || K.hy !== h.y || K.t !== w.tick >> 4) { const a = E.gapAt(h.x, h.y); g = this.gap = { hx: h.x, hy: h.y, t: w.tick >> 4, a, b: a.why ? a : E.gapAt(a.x, a.y, a.dir) }; } // b: the same question that the tank asks when it gets the order
    const { a, b } = g; if (b.why) return this.way(h, [], V).no ? { no: 'act.n.' + b.why } : null; return Math.abs((h.x - b.x) * Math.cos(b.dir) + (h.y - b.y) * Math.sin(b.dir)) < b.w / 2 ? { o: 'bridge', cur: 'place', at: [a.x, a.y], dir: a.dir, one, hint: 'act.h.bridge', ghost: this.laying(b, one) } : null;
  }
  laying(g, v) { const [z0, z1] = banks(this.w.map, g.x, g.y, g.dir); return { kind: 'bridge_deployed', side: v.side, x: g.x, y: g.y, dir: g.dir, z: (z0 + z1) / 2, pitch: Math.atan2(z1 - z0, SPAN.len), ok: true }; }
  // What render/ghosts.js shows while no tool is in hand: the bridge under the pointer, or the one that a selected bridge tank is on its way to lay
  get plan() { if (this.ctx?.ghost) return this.ctx.ghost; for (const v of this.sel.vehicles) { const o = v.order; if (v.def.bridge && o?.t === 'bridge' && o.g && !o.d && !v.work) return this.laying(o.g, v); } return null; }
  way(h, S, V) { const nav = this.w.nav, ok = kind => nav.nearest(h.x, h.y, kind, 0, 7) >= 0; if (S.length ? !ok(INF) : V.length && !V.some(v => v.cls === 'heli' || ok(v.cls === 'whl' ? WHL : TRK))) return { no: S.length ? 'act.noway' : 'act.nodrive' }; const at = this.bank(h, S.length ? S : V.filter(v => v.cls !== 'heli'), S.length ? INF : V.find(v => v.cls !== 'heli')?.cls === 'whl' ? WHL : TRK); return at ? { o: 'move', cur: 'move', at } : { o: 'move', cur: 'move' }; }
  // A click into the water or onto a cliff means the side where the units stand: the mark jumps to that bank, and nobody marches to a far bridge to stand on the other one
  bank(h, L, kind) { const N = this.w.nav, q = L.length ? N.nearest(h.x, h.y, kind, 0, 7) : -1; if (q < 0) return null; const p = N.pt(q, kind); if (Math.hypot(p[0] - h.x, p[1] - h.y) < 3) return null; let x = 0, y = 0; for (const e of L) { x += e.x / L.length; y += e.y / L.length; } const D = Math.hypot(x - h.x, y - h.y) || 1; for (let r = 1.2; r < Math.min(D, 30); r += 1.2) { const c = N.nearest(h.x + (x - h.x) * r / D, h.y + (y - h.y) * r / D, kind, 0, 0); if (c >= 0) { const o = N.pt(c, kind); return [+o[0].toFixed(1), +o[1].toFixed(1)]; } } return null; }
  rightClick(s) { const T = now(), L = this.lastOrder, dbl = T - L.t < DOUBLE + 40 && Math.hypot(s.px - L.px, s.py - L.py) < 12; this.lastOrder = { t: T, px: s.px, py: s.py }; this.order(dbl ? L.hit || s.hit : s.hit, { q: this.p.shift, run: dbl ? 1 : undefined, rev: this.keys.held('turn') }); this.lastOrder.hit = s.hit; if (dbl) this.lastOrder.t = 0; }
  // Gives the obvious order. opt: q queue, run, rev reverse, dir facing, f storey, hold = the button was held (repair)
  order(h, opt = {}) {
    const g = this.game, sel = this.sel, c0 = this.context(h), c = opt.hold && c0?.hold || c0; if (!c) return false; if (c.no) { this.deny(t(c.no)); return false; }
    if (c.work) { if (c.below) this.give({ c: 'order', o: 'work', id: c.work, x: h.x, y: h.y }, 'ui_confirm', sel.squads); else this.give(opt.q ? { c: 'work', id: c.work, q: 1 } : { c: 'work', id: c.work }); this.fx('ripple', h.x, h.y, c.cur === 'pull' ? 'attack' : 'enter', h.e ? { id: h.e.id } : null, h.h); return true; }
    if (c.help) { this.give({ c: 'aid', id: c.help }); this.fx('ripple', h.x, h.y, 'enter', { id: c.help }, h.h); return true; } // the best man of each squad, an ambulance, sim/medical.js
    if (c.o === 'rally') { for (const s of sel.structures) if (this.trains(s)) g.send({ c: 'rally', id: s.id, x: h.x, y: h.y }); this.fx('ripple', h.x, h.y, 'rally'); this.sound('ui_confirm'); return true; }
    const x = c.at?.[0] ?? h.x, y = c.at?.[1] ?? h.y; const cmd = { c: 'order', o: c.o, x, y, q: opt.q ? 1 : undefined, run: opt.run, rev: opt.rev ? 1 : undefined, dir: opt.dir ?? c.dir, b: c.b, f: opt.f, s: c.s, v: c.v, id: c.id }; for (const k in cmd) if (cmd[k] === undefined) delete cmd[k]; this.give(cmd, 'ui_confirm', c.one ? [c.one] : null); this.fx('ripple', x, y, c.o === 'attack' ? 'attack' : c.o === 'move' ? (opt.run ? 'run' : 'move') : 'enter', c.house || c.o === 'garrison' ? { b: h.b, fl: opt.f } : c.tgt ? { id: c.tgt } : c.v || c.s ? { id: c.v || c.s } : null, h.h); return true;
  }
  // Sends an order for the selection (or for the units L). Men picked one by one are split off first; the orders follow as soon as their new squads exist, and those are selected then.
  give(cmd, sound = 'ui_confirm', L = null) {
    const g = this.game, sel = this.sel, U = (L || (sel.type ? sel.active : sel.units)).filter(e => e.isSquad || e.isVeh), P = U.filter(e => sel.part(e)); if (!U.length) return false; if (sound) this.sound(sound); if (Number.isFinite(cmd.x + cmd.y)) this.given = { x: cmd.x, y: cmd.y, ids: U.map(e => e.id), t: now() }; if (this.after && P.length) { this.after.cmds.push(cmd); return true; }
    if (!P.length) { g.send({ ...cmd, ids: U.map(e => e.id) }); return true; } this.after = { wait: new Set(P.map(q => q.id)), ids: U.filter(e => !P.includes(e)).map(e => e.id), got: [], cmds: [cmd], rest: sel.list.filter(e => !U.includes(e)).map(e => e.id), t: this.w.tick }; for (const q of P) g.send({ c: 'split', ids: [q.id], men: sel.part(q).map(m => m.id) }); return true;
  }
  // All new squads are there: pass the orders on and select who got them
  settle() { const A = this.after, ids = [...A.ids, ...A.got, ...A.wait]; this.after = null; this.sel.set([...ids, ...A.rest]); if (this.given) this.given.ids = ids; for (const c of A.cmds) this.game.send({ ...c, ids }); }
  face(r) { if (r.car) { const v = r.car, d = this.cam.heading(this.p.px - r.px, this.p.py - r.py), [l, w] = v.def.dims || [3, 1.4]; this.preview = { x: v.x, y: v.y, dir: d, t: now(), men: [], veh: [{ x: v.x, y: v.y, dir: d, l, w, v }] }; return; } const p = this.p, dir = this.cam.heading(p.px - r.px, p.py - r.py), v = this.preview, T = now(); if (v && v.x === r.hit.x && Math.abs(v.dir - dir) < .02) return; if (v && T - v.t < 170) { v.dir = dir; v.late = true; return; } this.preview = this.formation(r.hit.x, r.hit.y, dir); }
  // Where everybody will stand: the same rules the simulation uses, read only
  formation(x, y, dir) { const w = this.w, S = this.sel.squads.slice().sort((a, b) => a.id - b.id), V = this.sel.vehicles, P = { x, y, dir, t: now(), men: [], veh: [] }; const at = w.squads_.abreast(S, x, y, dir); S.forEach((q, i) => { const M = this.sel.part(q)?.filter(m => !m.state) || q.fit; if (M.length) for (const s of w.squads_.slots(at[i][0], at[i][1], dir, M, { form: pickOf(q) })) P.men.push({ x: s.x, y: s.y, dir: s.dir ?? dir, cover: s.cover, step: s.step }); }); const F = V.length && w.vehicles.formation?.(V, { x, y, dir }); V.forEach((v, i) => { const q = F ? F[i] : null, k = ((i + 1) >> 1) * (i & 1 ? 1 : -1) * 9, [l, b] = v.def.dims || [3, 1.4]; P.veh.push(q ? { x: q[0], y: q[1], dir: q[2] ?? dir, l, w: b, v } : { x: x - Math.sin(dir) * k, y: y + Math.cos(dir) * k, dir, l, w: b, v }); }); return P; }

  // --- feedback --------------------------------------------------------------------------------------------------------
  fx(k, x, y, tone, target, h) { this.game.overlay?.fx?.(k, { x, y, h: h ?? this.w.map.hAt(x, y), tone, ...target }); }
  // Refused: a sound, a shake and the reason, never in two places. What the label at the pointer says already is only shaken; other words stand at the pointer when the mouse asked and in the line above the order bar ('deny': feed.js) when a key or a button did
  deny(text, sound = true) { const g = this.game, p = this.p, T = p.on && g.mode?.tip; if (sound) this.sound('ui_deny'); if (T && (T.why === text || T.lines?.includes(text))) g.overlay?.fx?.('deny', { tip: text, px: p.px, py: p.py }); /* a line that is refused takes its label with it: then the words stay behind (overlay.js, effects) */ else if (p.on && !this.keyed) g.overlay?.fx?.('deny', { text, px: p.px, py: p.py }); else g.emit?.('deny', text); g.emit?.('refused', text); return false; }
  // Nobody is selected. With a tool in hand that is no mistake, so nothing is said
  nobody() { return this.game.mode ? false : this.deny(t('act.none')); }
  // A quiet word at a place or over a unit: why an order was refused there, why a unit does not fire
  word(text, o) { if (o.id !== undefined) this.fx('word', undefined, undefined, null, { text, id: o.id }, 0); else this.fx('word', o.x, o.y, null, { text }); }
  say(text, kind) { if (this.game.ui?.toast) this.game.ui.toast(text, kind); else this.game.overlay?.fx?.('say', { text }); }

  // --- modes -----------------------------------------------------------------------------------------------------------
  setMode(m) { const g = this.game, o = g.mode; if (this.entering) return o; /* a tool that opens the view below while it starts: changing the view ends tools */ if (o) { g.mode = null; o.exit?.(); } if (this.left?.mode) this.left = null; if (this.right?.mode) this.right = null; if (m && (this.live || m.watch)) { /* watch: who only watches may still look through a drone */ const n = m.down || m.enter ? m : createMode(g, this, m); if (n) { g.mode = n; this.entering = true; let why; try { why = n.enter?.(); } finally { this.entering = false; } if (why) { g.mode = null; n.exit?.(); this.deny(why); } } } this.moved = true; g.emit?.('mode', g.mode); return g.mode; }

  // --- keyboard --------------------------------------------------------------------------------------------------------
  typing(e) { const el = e.target; return el && (el.tagName === 'INPUT' && !/^(button|checkbox|radio|range)$/.test(el.type) || el.tagName === 'TEXTAREA' || el.isContentEditable); }
  keydown(e) {
    const g = this.game; this.p.shift = e.shiftKey; this.p.ctrl = e.ctrlKey || e.metaKey; this.p.alt = e.altKey; if (g.mode?.steers && !this.typing(e) && g.mode.key?.(e, true) === true) { this.keys.down.add(e.code); this.keys.eaten.delete(e.code); e.preventDefault(); return; } /* whoever steers a drone, looks through a lens or leads a man has the first word */ if (g.ui?.key?.(e)) { if (!this.typing(e)) e.preventDefault(); /* a key pressed in the line of the chat is a letter: whoever cancels it lets nobody write a word */ return; } if (this.typing(e)) return; const id = this.keys.press(e, !!g.mode); if (this.keys.ours(e) || e.key === 'Alt') e.preventDefault(); if (!id) return; this.moved = true; this.keyed = true; try { if (!g.mode?.steers && g.mode?.key?.(id, e) || ACTIONS[id]?.hold) return; if (g.mode?.pts?.length && !DRAFT.test(id)) { this.deny(t('act.m.draft', { key: this.keys.label('enter'), esc: this.keys.label('menu') })); return; } /* a half drawn trench is not lost to a slip on the keys */ /* W A S D, the arrows, Ctrl and R are asked for while they are down (keys.held); they are no orders */ this.act(id, e); } finally { this.keyed = false; }
  }
  keyup(e) { this.p.shift = e.shiftKey; this.p.ctrl = e.ctrlKey || e.metaKey; this.p.alt = e.altKey; const id = this.keys.release(e), M = this.game.mode; this.moved = true; if (M?.steers && M.key?.(e, false) === true) { e.preventDefault(); return; } if (id) M?.keyup?.(id, e); }
  // Everything a key or a button of the order bar can do. Returns true when it did something.
  act(id) {
    const g = this.game, sel = this.sel, cam = this.cam, w = this.w; let m = /^(group|groupSave|groupAdd|view|viewSave)(\d)$/.exec(id); if (m) return this[m[1]](+m[2]);
    switch (id) {
      case 'turnLeft': cam.turn(-1); return true; case 'turnRight': cam.turn(1); return true; case 'zoomIn': cam.zoom(-1.4, this.p.inside ? this.p.px : undefined, this.p.inside ? this.p.py : undefined); return true; case 'zoomOut': cam.zoom(1.4, this.p.inside ? this.p.px : undefined, this.p.inside ? this.p.py : undefined); return true;
      case 'event': return this.nextSpot(); case 'follow': return this.follow(); case 'base': return this.nextBase(); case 'floorUp': return this.floor(1); case 'floorDown': return this.floor(-1); case 'floorAll': return this.floor(0); case 'markers': { const o = g.overlay; if (!o) return false; o.bare = !o.bare; this.say(t(o.bare ? 'act.marksOff' : 'act.marksOn', { key: this.keys.label('markers') })); return true; } case 'tilt': g.settings?.set?.('tilt', !g.settings.get('tilt')); return true;
      case 'typeNext': return sel.next(1); case 'typePrev': return sel.next(-1); case 'idle': return this.goIdle(null); case 'idleDigger': return this.goIdle('digger'); case 'army': sel.set(sel.army()); this.sound('ui_click'); return true;
      case 'pause': g.ask?.('pause'); return true; case 'slower': g.ask?.('speed', { v: -1, step: true }); return true; case 'faster': g.ask?.('speed', { v: 1, step: true }); return true; case 'save': g.ask?.('save'); return true; case 'load': g.ask?.('load'); return true;
      case 'ping': this.setMode({ k: 'ping', wheel: true }); return true; case 'undo': if (g.mode) g.mode.undo?.(); else if (this.live) undoLast({ g, w: g.w, in: this, sound: n => this.sound(n) }); return true; // also without a tool: the building placed last is taken back as long as nobody works on it
      case 'menu': if (this.right?.drag || this.left?.drag) { this.cancelDrags(); this.right = this.left = null; return true; } if (g.mode) { this.setMode(null); return true; } if (g.ui?.action?.('menu')) return true; if (this.cut) { this.setCut(null); if (sel.b >= 0) sel.house(-1); return true; } if (sel.clear()) return true; g.ask?.('menu'); return true;
      case 'wheel': case 'tab1': case 'tab2': case 'tab3': case 'tab4': case 'panel': case 'map': case 'players': case 'strike': case 'enter': case 'clear': case 'breach': case 'secure': case 'bound': case 'ambush': case 'fly': case 'rearm': case 'thrift': case 'under': case 'startnow': case 'log': case 'drones': case 'dronecam': return !!g.ui?.action?.(id);
    }
    return this.live ? this.command(id) : false;
  }
  command(id) {
    const g = this.game, sel = this.sel, U = sel.type ? sel.active : sel.units, S = U.filter(e => e.isSquad), V = U.filter(e => e.isVeh), ids = U.map(e => e.id), twice = () => { if (this.sure?.id === id && now() - this.sure.t < 4000 && this.sure.ver === sel.ver) { this.sure = null; return true; } this.sure = { id, t: now(), ver: sel.ver }; this.say(t('act.sure'), 'no'); return false; }; if (id === 'disband') { const L = sel.list; if (!L.length) return this.nobody(); if (!twice()) return true; if (sel.men.size) this.give({ c: 'disband' }, null); else g.send({ c: 'disband', ids: L.map(e => e.id) }); this.sound('ui_sell'); return true; }
    if (id === 'pulldown') { const B = sel.structures; if (g.mode?.k === 'pulldown') { this.setMode(null); return true; } if (!B.length || U.length) { this.setMode({ k: 'pulldown' }); return true; } if (now() - (this.pullT || 0) < 700) return true; this.pullT = now(); const on = B.filter(s => s.pull); /* one press begins, one press keeps what is coming down (as the button of the card, selection.js) */ g.send({ c: 'pulldown', ids: (on.length ? on : B).map(s => s.id) }); this.sound(on.length ? 'ui_click' : 'ui_sell'); return true; }
    if (id === 'man') { if (g.mode?.k === 'man') { this.setMode(null); return true; } if (!leadMan(g)) return U.length ? this.deny(t('act.hand.nobody')) : this.nobody(); this.setMode({ k: 'man' }); return true; }
    if (id === 'scope') { const s = glassMan(g, S), v = !s && V.find(q => directGun(q)); if (!s && !v) return U.length ? this.deny(t('act.hand.noglass')) : this.nobody(); this.setMode(s ? { k: 'scope', man: s.id } : { k: 'sight', id: v.id }); return true; }
    if (id === 'turn') return true; if (!U.length) return this.nobody(); const mode = o => { this.setMode({ k: 'order', ...o }); return true; };
    switch (id) {
      case 'retreat': if (g.mode?.what === 'retreat') return g.mode.home(); // the button pressed twice
      // falls through
      case 'attack': case 'assault': return mode({ o: id });
      case 'stop': this.given = null; this.give({ c: 'stop' }); this.fx('pulse', 0, 0, 'stop', { ids }); return true;
      case 'hold': { const v = U.some(e => !e.hold) ? 1 : 0; g.send({ c: 'hold', ids, v }); this.sound('ui_click'); this.say(t(v ? 'act.hold' : 'act.free')); return true; }
      case 'stance': { if (!S.length) return false; const v = STANCES[(STANCES.indexOf(S[0].st) + 1) % STANCES.length]; g.send({ c: 'stance', ids, v }); this.sound('ui_click'); this.say(t('act.st.' + v)); return true; }
      case 'form': { if (!S.length) return false; const v = nextForm(S[0].form); sendForm(g, S, v); this.sound('ui_click'); this.say(t('form.now', { name: t('form.' + v) })); return true; }
      case 'drill': { if (!S.length) return false; const v = DRILLS[(DRILLS.indexOf(S[0].drill) + 1) % DRILLS.length]; g.send({ c: 'drill', ids, v }); this.sound('ui_click'); this.say(t('act.drill', { name: t('drill.' + v) })); return true; }
      case 'smoke': if (!S.length) { g.send({ c: 'smoke', ids, x: V[0].x + Math.cos(V[0].dir) * 25, y: V[0].y + Math.sin(V[0].dir) * 25 }); this.sound('ui_confirm'); return true; } if (!S.some(q => q.men.some(m => m.smokes > 0)) && !V.length) return this.deny(t('act.nosmoke')); return mode({ o: 'smoke' });
      case 'grenade': if (!S.some(q => q.men.some(m => m.nades > 0))) return this.deny(t('act.nonade')); return mode({ o: 'grenade' });
      case 'rocket': if (!S.some(q => q.men.some(m => m.w[1] && m.w[1].ammo + m.w[1].mag > 0)) && !V.length) return this.deny(t('act.norocket')); return mode({ o: 'rocket' });
      // F: turret guns are aimed by hand, tubes and launchers get a spot. Shift + F: everybody with a gun shells a spot
      case 'direct': this.setMode(V.some(v => directGun(v)) ? { k: 'direct' } : null); return V.some(v => directGun(v)) || this.deny(t('act.m.nodirect'));
      case 'fire': { const G = this.gunners(U); if (V.some(v => directGun(v)) && !G.some(q => q.W.kind === 'lob' || q.W.kind === 'ballistic')) { this.setMode({ k: 'direct' }); return true; } if (!G.length) return this.deny(t('act.nogun')); return mode({ o: 'fire' }); }
      case 'shell': { const G = this.gunners(U); if (!G.length) return this.deny(t('act.nogun')); return mode({ o: G.some(q => q.W.kind === 'lob' || q.W.kind === 'ballistic') ? 'fire' : 'shell' }); }
      case 'unload': g.send({ c: 'unload', ids }); this.sound('ui_confirm'); return true;
      case 'drone': return mode({ o: 'drone' });
      case 'merge': { const n = S.reduce((a, q) => a + q.men.length, 0); if (S.length < 2) return this.deny(t('act.few')); if (n > 14 && S.length === 2) return this.deny(t('act.big')); g.send({ c: 'merge', ids: S.map(q => q.id) }); this.sound('ui_confirm'); return true; }
      case 'split': { if (!S.some(q => q.men.length > 1)) return this.deny(t('act.nosplit')); g.send({ c: 'split', ids: S.map(q => q.id), men: sel.men.size ? [...sel.men] : undefined }); this.sound('ui_confirm'); return true; }
    }
    return false;
  }
  // Units of the selection with a weapon that can be laid on a spot of ground: mortars, guns, rocket launchers, tank guns
  gunners(U) { const out = [], ok = W => W && (W.kind === 'lob' || W.kind === 'ballistic' || W.kind === 'shell' || W.kind === 'cannon'); for (const e of U) { if (e.isVeh) { const G = (e.guns || []).find(G => ok(G.W)); if (G) out.push({ e, W: G.W, x: e.x, y: e.y }); } else for (const m of e.men) { const q = !m.state && m.w.find(q => ok(q.W)); if (q) out.push({ e, W: q.W, m, x: m.x, y: m.y }); } } return out; }

  // --- groups, views, jumps ---------------------------------------------------------------------------------------------
  groupSave(n) { if (!this.sel.store(n)) return this.nobody(); this.sound('ui_confirm'); this.say(t('act.stored', { n })); return true; }
  groupAdd(n) { if (!this.sel.list.length) return this.nobody(); this.sel.join(n); this.sound('ui_confirm'); return true; }
  group(n) { const T = now(), dbl = this.lastGroup?.n === n && T - this.lastGroup.t < DOUBLE + 60, L = this.sel.recall(n); this.lastGroup = { n, t: T }; if (!L.length) return this.deny(t('act.nogroup', { n })); this.sound('ui_click'); if (dbl) { const [x, y] = middle(L); this.cam.fly(x, y); this.lastGroup = null; } return true; }
  viewSave(n) { this.cam.store(n); this.sound('ui_confirm'); this.say(t('act.viewStored', { n })); return true; }
  view(n) { return this.cam.recall(n); }
  goIdle(kind) { const e = this.sel.idle(kind); if (!e) return this.deny(t('act.noidle')); this.sound('ui_click'); if (!this.onScreen(e)) this.cam.fly(e.x, e.y); return true; }
  follow() { const cam = this.cam; if (cam.lock) { cam.follow(null); this.say(t('act.nofollow')); return true; } const U = this.sel.units; if (!U.length) return this.nobody(); const set = U.map(e => e.id); cam.follow(() => { const L = set.map(i => this.w.byId.get(i)).filter(alive); if (!L.length) return null; let x = 0, y = 0; for (const e of L) { const [a, b] = this.game.overlay?.anchor?.(e) || (e.isVeh ? lerp(e, this.game.alpha ?? 1) : [e.x, e.y]); x += a; y += b; } return [x / L.length, y / L.length]; }); this.say(t('act.follow')); return true; }
  nextBase() { const L = this.w.str.filter(s => s.pl === this.game.me && !s.gone && s.def.base); if (!L.length) return this.deny(t('act.nobase')); const b = L[this.baseI++ % L.length]; this.sel.set(b); this.cam.fly(b.x, b.y); return true; }
  // Key `event`: the newest event, pressing again within three seconds goes one further back
  nextSpot() { const L = this.spots, T = now(); if (!L.length) return this.deny(t('act.noevent')); this.spotI = T - (this.spotT || 0) < 3000 ? Math.min(this.spotI + 1, L.length - 1) : 0; if (T - (this.spotT || 0) < 3000 && this.spotI === L.length - 1 && L.length > 1 && this.spotEnd) { this.spotI = 0; this.spotEnd = false; } else this.spotEnd = this.spotI === L.length - 1; this.spotT = T; const s = L[L.length - 1 - this.spotI]; this.cam.fly(s.x, s.y); return true; }
  spot(x, y, k) { if (x === undefined || y === undefined) return; const L = this.spots, l = L[L.length - 1]; if (l && Math.hypot(l.x - x, l.y - y) < 45) { l.t = now(); l.x = x; l.y = y; return; } L.push({ x, y, k, t: now() }); if (L.length > 12) L.shift(); }
  onEvents(ev) {
    const g = this.game, w = this.w, me = g.me, team = this.team; for (const e of ev) {
      if (e.t === 'squads' && e.pl === me) { const A = this.after; if (A && A.wait.has(e.sel[0]) && e.sel[1] !== undefined) { A.wait.delete(e.sel[0]); A.got.push(e.sel[1]); if (!A.wait.size) this.settle(); } else this.sel.set(e.sel); }
      else if (e.t === 'note' && e.pl === me) this.note(e); else if (e.t === 'why') { const v = w.byId.get(e.id); if (v && this.sel.mine(v) && has('act.w.' + e.k) && this.quiet(e.id, 4000)) this.word(t('act.w.' + e.k), { id: e.id }); } else if (e.t === 'nofire' && this.sel.mine(w.byId.get(e.id))) { if (g.mode?.k === 'direct' && g.mode.ids?.[0] === e.id && e.why) this.deny(e.why === 'load' ? t('act.m.loading', { n: (e.loadT || 0).toFixed(1) }) : reason({ why: e.why })); } else if (e.t === 'say' && e.k === 'lost' && e.pl === me) this.spot(e.x, e.y, 'lost'); else if (e.t === 'flag') this.spot(e.x, e.y, 'flag'); else if (e.t === 'ping' && e.team === team) this.spot(e.x, e.y, 'ping'); else if ((e.t === 'built' || e.t === 'sdead' || e.t === 'vdead') && w.byId.get(e.id)?.team === team) { const o = w.byId.get(e.id); this.spot(o.x, o.y, e.t); } else if (e.t === 'boom' && e.w && e.r > 14) this.shake(e);
      else if ((e.t === 'drone' && e.k === 'fly' || e.t === 'rc' && e.k === 'on') && e.pl === me && this.live) { if (g.mode?.k !== 'fpv' || g.mode.drone !== e.id) this.setMode({ k: 'fpv', drone: e.id }); } // the pilot asked for the controls (when he is looking through it already the mode has asked itself)
    } g.mode?.onEvents?.(ev);
  }
  // Is this note shown where it happened? Then the HUD need not say it again
  owns(e) { const k = e.k, G = this.given; return k.startsWith('rev_') || has('act.n.' + k) && (Number.isFinite(e.x) || !!G && now() - G.t < 6000 && (e.id === undefined || G.ids.includes(e.id))); }
  // Refused orders: a quiet word where the order was given (reverse: where the way ends)
  note(e) {
    const k = e.k, G = this.given; if (k.startsWith('rev_')) this.word(t('act.rev.' + k.slice(4)), e); else if (this.owns(e)) { this.word(t('act.n.' + k), G && now() - G.t < 6000 && (e.id === undefined || G.ids.includes(e.id)) ? G : e); this.sound('ui_deny'); } else if (!has('act.n.' + k)) this.spot(e.x, e.y, k);
  }
  // Not the same word over the same unit again within ms
  quiet(id, ms) { const Q = this.said ||= new Map(), T = now(), l = Q.get(id); if (l && T - l < ms) return false; Q.set(id, T); if (Q.size > 200) for (const [k, v] of Q) if (T - v > 9000) Q.delete(k); return true; }
  shake(e) { const W = e.r || 0, c = this.cam.center(), d = Math.hypot(c.x - e.x, c.y - e.y) / Math.max(20, this.cam.span); this.cam.shake(clamp((W - 12) / 22, .25, 1) * clamp(1.5 - d, 0, 1)); }

  // --- every frame -------------------------------------------------------------------------------------------------------
  update(dt) {
    const g = this.game, p = this.p, K = this.keys, cam = this.cam; if (this.after && this.w.tick > this.after.t + 20) this.settle(); if (g.mode && !this.live && !g.mode.only) this.setMode(null); /* the match is over */ this.sel.prune();
    { const r = this.right, T = r?.hold && !r.drag && !r.dead && !r.mode ? now() - r.t : 0; this.hold1 = clamp((T - HOLD0) / (HOLD - HOLD0), 0, 1); if (T >= HOLD) { r.dead = true; this.order(r.hit, { hold: true, q: p.shift }); } } let x = (K.held('panRight') ? 1 : 0) - (K.held('panLeft') ? 1 : 0), y = (K.held('panDown') ? 1 : 0) - (K.held('panUp') ? 1 : 0); if (g.mode?.steers) x = y = 0;
    // edge of the screen: works over the HUD too, because the bars sit exactly there
    const E = cam.st.edge ?? 1; if (E > 0 && p.inside && !p.touch && !this.mid && !g.mode?.steers && document.hasFocus?.() !== false && !this.noEdge) { const m = 2.5, W = cam.w, H = cam.hpx, s = E / Math.max(.05, cam.st.pan ?? 1); if (p.px <= m) x -= s; if (p.px >= W - 1 - m) x += s; if (p.py <= m) y -= s; if (p.py >= H - 1 - m) y += s; }
    if (this.mid?.drag && cam.st.push) { x += clamp((p.px - this.mid.px) / 160, -2, 2); y += clamp((p.py - this.mid.py) / 160, -2, 2); } const L = Math.hypot(x, y); if (L > 1 && Math.abs(x) <= 1 && Math.abs(y) <= 1) { x /= L; y /= L; }
    const v = cam.ver; cam.update(dt, { x, y }); if (cam.span !== cam.spanTo || x || y || cam.trip || cam.lock || v !== cam.ver - 1) this.moved = true; this.refresh(); if (this.box) { this.boxed.clear(); const { men, units } = this.inBox(this.box); for (const e of men) this.boxed.add(e.id); for (const e of units) this.boxed.add(e.id); } if (this.preview?.late && now() - this.preview.t > 170 && this.right?.drag) this.preview = this.formation(this.preview.x, this.preview.y, this.preview.dir);
    const F = p.on && !g.mode ? g.overlay?.hitFloor?.(p.px, p.py) : null; this.peek(F ? { b: F.b, fl: F.fl } : null); this.lens = !g.mode?.steers && K.held('lens') && !this.left && !this.right && !(g.mode && g.mode.k !== 'order'); g.mode?.tick?.(dt, p); this.rooms(); this.show(F);
  }
  show(F) { const g = this.game, h = this.hover; let c = 'normal'; this.ctx = null; if (this.mid?.drag) c = 'grab'; else if (this.right?.rev) c = this.right.rev.why ? 'forbidden' : 'move'; else if (g.mode) c = g.mode.cursor || 'place'; else if (this.right?.drag) c = 'move'; else if (F) c = this.sel.squads.length ? 'enter' : 'select'; else if (h && p_on(this)) { const own = h.e && h.kind !== 'down' && this.sel.mine(h.e), q = this.context(h); this.ctx = q; if (q && !(own && q.o === 'move')) c = q.no ? 'forbidden' : q.cur; else if (own || h.kind === 'house') c = 'select'; } if (c !== this.cursor) { this.cursor = c; this.el.style.cursor = cursorCss(c); } }
}
const p_on = i => i.p.on && !i.left?.drag;
const middle = L => { let x = 0, y = 0; for (const e of L) { x += e.x; y += e.y; } return [x / L.length, y / L.length]; };
