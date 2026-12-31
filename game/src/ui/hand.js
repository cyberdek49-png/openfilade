// What the player does with his own hands, one man or one gun at a time (modes of the mouse, see ui/modes.js):
//   game.setMode({ k: 'scope', man: id })     looks and shoots through the scope of a sniper or marksman, through the sight of a missile launcher. Without man: the best one of the selection
//   game.setMode({ k: 'sight', id })          the same for the gunner of a tank or of any vehicle with a turret: turret and gun follow the cross-hair
//   game.setMode({ k: 'man', man: id })       leads one man by hand, seen from above as always (class Man below). Without man: the one under the pointer, or the first of the selection
// Scope and sight show the world from the eye of that man (render/scopecam.js reads mode.eye), the marks in the lens are drawn by ui/reticle.js. The battle goes on meanwhile, and so do his comrades.
// Mouse: aim, left button: shot, wheel: magnification, right button or Esc: back. Shift: holds his breath. T: heat or daylight. Tab: next target. R: reload. C, Z: posture
// The shot itself is computed by the simulation (sim/hand.js) from the angles that are sent with it: what trembles here trembles there, and nothing is decided on this side.
import { GLASS, glassOf, lens, arc, body } from '../sim/hand.js';
import { Combat } from '../sim/combat.js';
import { STOREY } from '../sim/bconst.js';
import { t, addText } from './text.js';
import { directGun, C } from './modes.js';
import { lerp, manH, segDist, hullDist, vehHull, houseHit, houseBox, houseTop } from './shape.js';
const { sin, cos, tan, atan2, hypot, min, max, abs, exp, PI, sign, round } = Math, TAU = PI * 2, wrap = a => a - TAU * round(a / TAU), clamp = (v, a, b) => v < a ? a : v > b ? b : v, now = () => performance.now(), RAD = PI / 180, HALF = () => .5;
const SWAY = [.00165, .0009, .00042], REST = .00042, BREATH = 5, AIR = 4; // how far the cross-hair wanders for a man who stands, kneels, lies (radians), with the rifle on something firm; seconds he can hold his breath, seconds until he has it back
const OPEN = 260, REACH = 430; // milliseconds until the eye is behind the lens; metres
const NEAR = 15, WIDE = 64, SP = .57735, CP = .81650, BREAST = 1.2, THROW = 27, WALL = /^(Space|Pause|Escape|Enter|NumpadEnter|F\d+|Bracket\w+|Backquote|Digit\d|KeyM|KeyO|Control\w*|Alt\w*|Meta\w*)$/; // metres of ground from top to bottom of the picture, closest and widest; slope of the picture; height over the ground a shot is aimed at; metres a grenade flies; keys that go on doing what they always do
let heat = null, span = 30; // the picture the player used last, how much ground he likes to see round a man
addText({
  'act.hand.noglass': 'Nobody here has a scope', 'act.hand.window': 'He goes to a window', 'act.hand.bolt': 'Bolt', 'act.hand.reload': 'Reloading, {n} s', 'act.hand.empty': 'No ammunition left', 'act.hand.setup': 'Setting up, {n} s', 'act.hand.lock': 'Hold it on the target, {n} s', 'act.hand.nolock': 'Nothing to lock on', 'act.hand.fly': 'Keep the cross on it', 'act.hand.loading': 'Loading, {n} s',
  'act.hand.kill': 'Killed', 'act.hand.head': 'Head shot', 'act.hand.down': 'Wounded, he is down', 'act.hand.hurt': 'Hit', 'act.hand.wreck': 'Destroyed', 'act.hand.armour': 'Hit', 'act.hand.none': 'No effect', 'act.hand.at': '{s}, {n} m', 'act.hand.kills': '{n} killed',
  'act.hand.zoom': 'Zoom', 'act.hand.breath': 'Hold breath', 'act.hand.heat': 'Daylight', 'act.hand.day': 'Heat', 'act.hand.next': 'Next target', 'act.hand.back': 'Back', 'act.hand.fire': 'Fire', 'act.hand.mg': 'Machine gun', 'act.hand.k.click': 'Click', 'act.hand.k.wheel': 'Wheel', 'act.hand.k.shift': 'Shift',
  'act.hand.no.taken': 'Somebody else leads him', 'act.hand.no.down': 'He is wounded', 'act.hand.no.busy': 'He has his hands full', 'act.hand.no.aboard': 'He is on board', 'act.hand.no.away': 'Not from there', 'act.hand.no.noscope': 'He has no scope',
  'act.hand.nobody': 'Nobody here can be led', 'act.hand.jam': 'Jam', 'act.hand.blocked': 'In the way', 'act.hand.nextman': 'Next man', 'act.hand.reload1': 'Reload', 'act.hand.walk': 'Walk', 'act.hand.aim': 'Aim carefully', 'act.hand.k.right': 'Right', 'act.hand.run': 'Run', 'act.hand.low': 'Crouch, lie', 'act.hand.frag': 'Grenade', 'act.hand.use': 'Use', 'act.hand.lead': 'Squad follows', 'act.hand.lead1': 'The squad follows him', 'act.hand.lead0': 'The squad stays',
  'act.hand.w.care': 'Bandage him', 'act.hand.w.up': 'Upstairs', 'act.hand.w.down': 'Downstairs', 'act.hand.w.rearm': 'Take ammunition', 'act.hand.w.loot': 'Take his ammunition', 'act.hand.w.mount': 'Get in', 'act.hand.w.take': 'Take it over', 'act.hand.w.post': 'Man it', 'act.hand.w.leave': 'Leave the post', 'act.hand.w.enter': 'Go in', 'act.hand.w.climb': 'Climb in', 'act.hand.w.jump': 'Out of the window', 'act.hand.w.over': 'Climb over',
  'act.hand.off.hit': '{s} is hit', 'act.hand.off.dead': '{s} has fallen', 'act.hand.off.caught': '{s} has been captured', 'act.hand.off.aboard': '{s} is on board', 'act.hand.off.noscope': 'He has no scope',
});

// The man of the selection who gets the scope: first a sniper, then a marksman, then the gunner of a launcher; the healthy ones first
export const glassMan = (g, L = g.sel?.squads || []) => { let b = null, bs = -1; for (const q of L) for (const s of q.men) { const i = s.w ? glassOf(s) : -1; if (i < 0 || s.state || s.captive || s.mode === 2 || s.hand && s.hand.p !== g.me) continue; const id = s.w[i].W.id, v = (id === 'sniper' ? 40 : GLASS[id].tube ? 10 : 20) + s.hp / 20 + (g.sel.menOf?.(q).length < q.men.length && g.sel.menOf(q).includes(s) ? 100 : 0) + (s.w[i].mag + s.w[i].ammo > 0 ? 5 : 0); if (v > bs) { bs = v; b = s; } } return b; };
// The man the player wants to lead: whoever lies under the pointer, the one who is selected alone, else the first of the squad who can walk
const free = (g, s) => !!s && !s.state && !s.captive && s.mode < 2 && !!s.w && !(s.hand && s.hand.p !== g.me);
export const leadMan = (g, L = g.sel?.squads || [], here = true) => { const h = here && g.input?.p.on ? g.hover : null; if (h?.kind === 'squad' && h.m && !h.badge && g.sel.mine(h.e) && free(g, h.m)) return h.m; for (const q of L) { const M = g.sel.menOf?.(q) || q.men, s = M.length < q.men.length && M.find(m => free(g, m)); if (s) return s; } for (const q of L) { const s = q.men.find(m => free(g, m)); if (s) return s; } return null; };
// Power of a lens as it is written on it: 42 degrees are what the bare eye takes in
export const power = deg => round(42 / deg);

export function handModes(Mode) {
  // --- what all of them share: a lens that is turned with the mouse ------------------------------------------------------
  class Lens extends Mode {
    constructor(g, i, m) { super(g, i, m); this.steers = true; this.cursor = 'none'; this.groundOnly = false; this.born = now(); this.eye = null; this.yaw = this.pitch = 0; this.mx = this.my = 0; this.step = 1; this.zoom = [12, 6, 3.4]; this.h = .1; this.far = 150; this.d = 150; this.sent = 0; this.rec = null; this.jolt = 0; this.ph = Math.random() * 60; this.breath = 1; this.calls = []; this.kills = 0; this.msg = null; this.hits = []; this.cases = []; this.heat = heat ?? 1; }
    begin() {
      const c = this.g.cam; this.home = { x: c.x, y: c.y, span: c.span, yaw: c.yaw }; this.in.setCut(null); this.h = tan(this.zoom[this.step] * RAD / 2) * 1.6; const s = this.in.el; s.requestPointerLock?.()?.catch?.(() => {}); // refused without a click: then the bare pointer turns the lens
      this.mv = e => { this.mx += e.movementX || 0; this.my += e.movementY || 0; }; window.addEventListener('mousemove', this.mv);
    }
    end() { window.removeEventListener('mousemove', this.mv); if (this.in.locked) { this.in.unlocking = true; document.exitPointerLock?.(); } this.eye = null; this.g.ghosts?.scope?.leave(); if (this.home) this.g.cam.set(this.home); }
    unlocked() { this.g.setMode(null); }
    blur() { this.hush = false; this.trig = false; }
    set(id, d) { return this.g.settings?.get?.(id) ?? d; }
    get calm() { return !!this.g.cam.reduced; }
    // Where the ears are (audio/engine.js): behind the lens, left and right as he looks
    ear() { const e = this.eye; return e ? { id: 0, x: e.x, y: e.y, h: e.z, dir: this.yaw, alt: 9 } : null; }
    // Mouse and edges of the screen -> angles. A quick sweep turns further than a slow one, so nobody has to lift the mouse to look round
    steer(dt) {
      let x = this.mx, y = this.my; this.mx = this.my = 0; const g = this.g, p = this.p, k = 2 * this.h / g.cam.hpx * clamp(this.set('handsens', 50) / 50, .1, 4), v = hypot(x, y) / max(dt, .004), b = 1 + clamp((v - 900) / 1700, 0, 3) * clamp(this.h * 14, .25, 1); if (!this.in.locked && p.inside && !p.touch) { const e = q => sign(q) * max(0, abs(q) - .84) / .16; x += e(p.px / g.cam.w * 2 - 1) * dt * 900; y += e(p.py / g.cam.hpx * 2 - 1) * dt * 900; } const P = g.pad; if (P) { x += P.rx * abs(P.rx) * dt * 1500; y += P.ry * abs(P.ry) * dt * 1500; }
      if (x || y) this.slew = null; this.yaw = wrap(this.yaw + x * k * b); this.pitch = clamp(this.pitch - y * k * b * (this.set('handinvert') ? -1 : 1), -1.2, 1.2);
      if (this.slew) { const S = this.slew, e = this.angles(S.id) || S.to; S.t = min(1, S.t + dt / S.T); const q = S.t * S.t * (3 - 2 * S.t); this.yaw = wrap(S.y0 + wrap(e[0] - S.y0) * q); this.pitch = S.p0 + (e[1] - S.p0) * q; if (S.t >= 1) this.slew = null; }
      const to = tan(this.zoom[this.step] * RAD / 2); this.h += (to - this.h) * (this.calm ? 1 : 1 - exp(-dt * 14)); if (abs(to - this.h) < to * .004) this.h = to;
    }
    // A shot: the muzzle climbs at once and comes down slowly, never quite to where it was
    kick(a) { if (this.rec) { const [y, p] = this.jump(); this.yaw += y; this.pitch += p; } this.rec = { t: 0, a: a * (this.calm ? .35 : 1), y: (Math.random() - .5) * a * .5 }; this.shook = now(); }
    jump() { const R = this.rec; if (!R) return [0, 0]; const u = R.t, k = u < .055 ? sin(u / .055 * PI / 2) : .10 + .90 * exp(-(u - .055) / .24) * (1 + .22 * sin((u - .055) * 21)); return [R.y * k, R.a * k]; }
    settle(dt) { const R = this.rec; if (R && (R.t += dt) > 1.7) { this.pitch += R.a * .10; this.yaw += R.y * .10; this.rec = null; } this.jolt = max(0, this.jolt - dt * 2.6); }
    // Everything the picture needs. T: seconds, amp: how far the hands tremble
    show(amp, x, y, z, near) {
      const e = this.eye ||= { pal: 'white', zone: 1 }, T = now() / 1000 + this.ph, [ky, kp] = this.jump(), j = this.jolt * .012, w = [sin(T * .83) * .62 + sin(T * 1.71 + 1.3) * .30 + sin(T * 4.7 + .4) * .07, sin(T * 1.76) * .60 + sin(T * .67 + 2) * .34 + sin(T * 5.3 + 1) * .09]; e.x = x; e.y = y; e.z = z; e.near = near; e.yaw = this.yaw + w[0] * amp + ky + j * sin(T * 47); e.pitch = clamp(this.pitch + w[1] * amp + kp + j * sin(T * 39 + 1), -1.3, 1.3); e.h = this.h; e.far = this.far; e.heat = this.heat ? 1 : 0;
      const u = this.rec ? this.rec.t : 9; e.kick = u < .2 ? sin(min(1, u / .2) * PI) ** .7 : 0; e.roll = (this.roll || 0) + (this.calm ? 0 : j * .8 * sin(T * 31)); e.sx = w[0] * amp * 5 - ky / this.h * .06; e.sy = -kp / this.h * .10; const o = clamp((now() - (this.at ||= now())) / OPEN, 0, 1); e.dark = max((1 - o) ** 2, u < .16 ? .22 * (1 - u / .16) : 0); return e;
    }
    // What the cross-hair rests on: metres, and who it is
    probe(near) {
      const T = now(); if (T - (this.probed || 0) < 70) return; this.probed = T; const w = this.w, e = this.eye, c = cos(e.pitch), dx = cos(e.yaw) * c, dy = sin(e.yaw) * c, dz = sin(e.pitch), team = this.g.team, F = w.foes[team] || { sol: [], veh: [], air: [] }, L = 700, r = w.grid.bullet(e.x, e.y, e.z, dx, dy, dz, L, HALF, this.r1 ||= {}, near); let d = r.hit === 'none' ? L : r.d, id = 0;
      for (const s of F.sol) { if (s.state > 1 || s.mode === 2 || s.mode > 3 || !w.knows(team, s)) continue; const ox = s.x - e.x, oy = s.y - e.y, u = ox * dx + oy * dy; if (u < 2 || u > d + 3 || abs(ox * dy - oy * dx) > 2.6) continue; const q = body(w, s, e.x, e.y, e.z, dx, dy, dz, d + 1); if (q) { d = q[0]; id = s.id; } }
      for (const v of F.veh) { if (v.dead || !w.knows(team, v) || hypot(v.x - e.x, v.y - e.y) > d + 9) continue; const q = w.combat.hitBox(e.x, e.y, e.z, dx, dy, dz, v); if (q > 1 && q < d) { d = q; id = v.id; } }
      if (!id && this.tube) { let b = .02 + this.h * .10; for (const v of [...F.veh, ...F.air || []]) { if (v.dead || v.gone || !w.knows(team, v)) continue; const A = this.angles(v.id); if (!A) continue; const o = hypot(wrap(A[0] - e.yaw), A[1] - e.pitch) - (v.rad || .5) / A[2]; if (o < b) { b = o; id = v.id; d = A[2]; } } }
      this.d = d; this.hot = id; this.sky = r.hit === 'none' && !id; let m = 1e9; for (const [a, b] of [[0, 0], [-.7, 0], [.7, 0], [-1.3, -.8], [1.3, -.8], [0, -.9], [0, .9]]) { const p = e.pitch + b * this.h, y = e.yaw + a * this.h, q = cos(p), o = w.grid.bullet(e.x, e.y, e.z, cos(y) * q, sin(y) * q, sin(p), 60, HALF, this.r2 ||= {}, near); if (o.hit !== 'none' && o.d < m) m = o.d; } this.front = m; e.close = m < this.far * .16 && m < 26 ? 1 : 0;
    }
    // Direction to somebody: [yaw, pitch, metres], or null when he is gone
    angles(id) { const e = this.w.byId.get(id), o = this.eye; if (!e || !o || e.dead || e.gone || e.state > 1) return null; const a = this.g.alpha ?? 1, m = (p, q) => p === undefined ? q : p + (q - p) * a, x = m(e.px, e.x) + (e.lx || 0) - o.x, y = m(e.py, e.y) + (e.ly || 0) - o.y, z = m(e.ph, e.h ?? 0) + (e.isVeh ? e.box[2] * .5 : e.isDrone || e.isPlane ? 0 : Combat.top(e) * .72) - o.z, d = hypot(x, y); return [atan2(y, x), atan2(z, d), hypot(d, z)]; }
    // Enemies the team knows about: whoever stands beside him calls them out, the lens shows where at its rim
    spot(A) {
      const T = now(); if (T - (this.spotT || 0) < 160) return; this.spotT = T; const w = this.w, team = this.g.team, F = w.foes[team], L = []; if (!F) return; for (const e of [...F.veh, ...F.sol]) { if (e.dead || e.gone || e.state || e.mode === 2 || e.empty || !w.knows(team, e)) continue; const q = this.angles(e.id); if (!q || q[2] > REACH || A && abs(wrap(q[0] - A[0])) > A[1] + .05) continue; L.push({ id: e.id, veh: !!e.isVeh, yaw: q[0], pitch: q[1], d: q[2] }); }
      L.sort((a, b) => a.d - b.d); const O = []; for (const q of L) { const n = O.find(o => abs(wrap(o.yaw - q.yaw)) < .035 && o.veh === q.veh); if (n) n.n++; else if (O.length < 14) O.push({ ...q, n: 1 }); } this.calls = O;
    }
    // Tab: over to the next one, to the right (dir 1) or to the left
    next(dir = 1) { const L = this.calls; if (!L.length) { this.sound('ui_deny'); return; } const from = this.slew ? this.slew.to[0] : this.yaw, S = L.map(q => [wrap(q.yaw - from) * dir, q]).map(([a, q]) => [a > this.h * .12 ? a : a + TAU, q]).sort((a, b) => a[0] - b[0]), q = S[0][1]; this.slew = { id: q.id, to: [q.yaw, q.pitch], y0: this.yaw, p0: this.pitch, t: 0, T: this.calm ? .01 : clamp(.22 + abs(wrap(q.yaw - this.yaw)) * .28, .22, .6) }; this.sound('ui_click'); }
    // Where to look first: at the nearest enemy in front, else at the ground some way ahead
    first(aim, A) { this.spotT = 0; this.spot(A); let b = null, bs = 1e9; for (const q of this.calls) { const v = abs(wrap(q.yaw - aim)) * 90 + q.d * .35; if (v < bs && abs(wrap(q.yaw - aim)) < 1.5) { bs = v; b = q; } } if (b) { this.yaw = b.yaw; this.pitch = b.pitch; this.far = b.d; return; } const e = this.eye, m = this.w.map, x = clamp(e.x + cos(aim) * 140, 1, m.size - 1), y = clamp(e.y + sin(aim) * 140, 1, m.size - 1); this.yaw = aim; this.pitch = atan2(m.hAt(x, y) + 1.2 - e.z, 140); }
    wheel(st) { const n = clamp(this.step + (st < 0 ? 1 : -1), 0, this.zoom.length - 1), T = now(); if (T - (this.wheelT || 0) < 90) return true; this.wheelT = T; if (n !== this.step) { this.step = n; this.sound('ui_click'); } return true; }
    say(s, tone = 'ok', big = 0) { this.msg = { s, tone, big, t: now() }; }
    // What the camera of the battlefield keeps ready lies round this point; in steps, so that the props are not sorted anew for every tremble
    ground() { const e = this.eye, q = 24, d = clamp(this.far, 60, 190), x = round((e.x + cos(e.yaw) * d) / q) * q, y = round((e.y + sin(e.yaw) * d) / q) * q; if (x !== this.gx || y !== this.gy) { this.gx = x; this.gy = y; this.g.cam.set({ x, y, span: 100 }); } }
    // Keys that belong to the lens. Everything else that is a letter does nothing here; pause, speed, chat and the quick save go on working
    key(e, down) {
      const c = e.code; if (/^(Space|Pause|Escape|Enter|NumpadEnter|F\d+|Bracket\w+|Backquote)$/.test(c)) return false; if (/^Shift/.test(c)) { this.hush = down; return true; } if (!down) return true; if (e.repeat) return true; const n = /^Digit([1-6])$/.exec(c);
      if (n) this.step = min(this.zoom.length, +n[1]) - 1; else if (c === 'Tab') this.next(e.shiftKey ? -1 : 1); else if (c === 'KeyT' || c === 'KeyN') { this.heat = heat = this.heat ? 0 : 1; this.sound('ui_click'); } else if (/^(Equal|NumpadAdd)$/.test(c)) this.wheel(-1); else if (/^(Minus|NumpadSubtract)$/.test(c)) this.wheel(1); else this.press(c); return true;
    }
    press() { }
    caught(s, part, x, y, z) { this.hits.push({ x, y, z, part, out: s, t: now() }); if (this.hits.length > 4) this.hits.shift(); }
    result(e) { const o = e.out, armour = e.part === 'armour'; this.caught(o, e.part, e.x, e.y, e.z); if (o === 'dead') { this.kills++; this.sound('ui_confirm'); } this.say(t('act.hand.at', { s: t('act.hand.' + (armour ? o === 'dead' ? 'wreck' : o === 'none' ? 'none' : 'armour' : o === 'dead' ? e.part === 'head' ? 'head' : 'kill' : o === 'down' ? 'down' : 'hurt')), n: round(e.d) }), o === 'none' ? 'no' : o === 'dead' ? 'kill' : 'ok', o === 'dead' ? 1 : 0); }
  }

  // --- the scope of a man --------------------------------------------------------------------------------------------------
  class Scope extends Lens {
    get s() { return this.w.byId.get(this.id); }
    enter() {
      const g = this.g, s = this.o.man ? this.w.byId.get(this.o.man) : glassMan(g); if (!s?.w || glassOf(s) < 0) return t('act.hand.noglass'); this.id = s.id; this.W = s.w[glassOf(s)].W; this.L = GLASS[this.W.id]; this.tube = this.L.tube || ''; this.zoom = this.L.zoom; this.step = min(1, this.zoom.length - 1); this.yaw = s.aim; this.begin(); g.send({ c: 'take', id: s.id, on: 1, k: 'scope' });
    }
    exit() { const s = this.s; if (s?.hand && s.hand.p === this.g.me && !this.keep) this.g.send({ c: 'take', id: this.id, on: 0 }); this.end(); }
    look() { const s = this.s, e = this.eye; if (!s || !e) return; const o = lens(this.w, s, this.o1 ||= {}, this.g.alpha ?? 1, this.yaw); e.x = o.x; e.y = o.y; }
    tick(dt) {
      const g = this.g, w = this.w, s = this.s, H = s?.hand, T = now(); if (!H || H.p !== g.me || s.state) { if (this.was || T - this.born > 3000) { this.over ||= T; if (this.eye) this.eye.dark = clamp((T - this.over) / 260, 0, 1); if (T - this.over > 420 || !this.eye) g.setMode(null); } return; }
      if (H.go) { this.was = 1; g.cam.set({ x: s.x, y: s.y, span: 34 }); this.eye = null; this.wait = 1; return; } this.wait = 0; const o = lens(w, s, this.o1 ||= {}, g.alpha ?? 1, this.yaw), A = arc(w, s); this.z = this.z === undefined || !this.eye ? o.z : this.z + (o.z - this.z) * (1 - exp(-dt * 11)); if (!this.eye) { this.eye = { x: o.x, y: o.y, z: o.z, pal: 'white', zone: 1 }; this.at = T; if (this.o.yaw === undefined) this.first(s.aim, A); else { this.yaw = this.o.yaw; this.pitch = this.o.pitch || 0; } } this.was = 1;
      if (!this.over) this.steer(dt); if (A) this.yaw = wrap(A[0] + clamp(wrap(this.yaw - A[0]), -A[1], A[1])); this.settle(dt); const firm = s.post || s.mode === 1 && s.post, S = s.w[H.wi] || s.w[0], hard = this.tube ? .5 : 1; let amp = (firm ? REST : SWAY[s.stance] ?? SWAY[1]) * hard * (1 + 1.4 * s.supp); this.gasp = max(0, (this.gasp || 0) - dt); const hold = this.hush && this.breath > 0 && !this.gasp;
      this.breath = clamp(this.breath + (hold ? -dt / BREATH : dt / AIR), 0, 1); if (hold && this.breath <= 0) this.gasp = 2.4; this.held = (this.held || 0) + ((hold ? 1 : 0) - (this.held || 0)) * (1 - exp(-dt * 7)); amp *= 1 - .88 * this.held; if (this.gasp) amp *= 1 + min(1, this.gasp) * 1.1; if (this.calm) amp *= .4; const bolt = this.L.bolt > 1 && this.shook && T - this.shook > 330 && T - this.shook < 1150 ? sin((T - this.shook - 330) / 820 * PI) : 0, rl = s.rl > 0 ? sin(clamp(1 - s.rl / (S.W.reload || 3), 0, 1) * PI) : 0; amp *= 1 + 2.4 * bolt + 2 * rl; this.roll = this.calm ? 0 : bolt * .022 * sin((T - this.shook) / 90) - rl * .03; if (s.hitT !== this.hitT) { if (this.hitT !== undefined && w.tick - s.hitT < 6) { this.jolt = 1; this.hurtT = T; } this.hitT = s.hitT; }
      const near0 = s.cover || s.post ? 2.4 : 1.4; this.far += (clamp(this.d, 14, 700) - this.far) * (1 - exp(-dt * 9)); const e = this.show(amp, o.x, o.y, this.z, clamp((this.front || 9) * .7, near0, 7)); this.probe(near0); this.spot(A); this.ground(); g.ghosts?.scope?.place();
      // his direction goes to the world: without the trembling as long as nothing is fired
      const lock = this.tube && (H.fly || this.tube === 'lock'), id = this.tube ? this.hot || 0 : 0, y = lock ? e.yaw : this.yaw, p = lock ? e.pitch : this.pitch, key = y.toFixed(3) + p.toFixed(3) + this.h.toFixed(2) + id, q = T - this.sent; if (q > (lock ? 48 : 95) && key !== this.last || q > 900) { this.sent = T; this.last = key; g.send({ c: 'hand', id: this.id, yaw: +wrap(y).toFixed(4), pitch: +p.toFixed(4), z: +this.h.toFixed(3), e: id }); }
      this.state = this.ready(s, H, S); if (this.trig && this.state.k === 'ready' && (this.L.bolt || 9) < .6 && T - (this.shotT || 0) > this.L.bolt * 1000) this.shoot();
    }
    // What the weapon is doing: k = ready | bolt | reload | empty | setup | lock | fly, n seconds, u 0..1 how far
    ready(s, H, S) { const W = S.W; if (H.fly && this.w.combat.list?.some(p => p.id === H.fly)) return { k: 'fly' }; if (s.rl > 0) return { k: 'reload', n: s.rl, u: 1 - s.rl / (W.reload || 3) }; if (S.mag <= 0 && S.ammo <= 0) return { k: 'empty' }; if (H.cd > .06) return { k: 'bolt', n: H.cd, u: 1 - H.cd / (this.L.bolt || 1.2) }; if (S.mag <= 0) return { k: 'reload', n: W.reload, u: 0 }; if (W.setup && s.setup < W.setup - .01) return { k: 'setup', n: W.setup - s.setup, u: s.setup / W.setup }; if (this.tube === 'lock' && H.lock < W.lock - .03) return { k: 'lock', n: W.lock - H.lock, u: H.lock / W.lock }; return { k: 'ready' }; }
    why() { const q = this.state, n = q?.n ? q.n.toFixed(q.n < 3 ? 1 : 0) : ''; return q.k === 'reload' ? t('act.hand.reload', { n }) : q.k === 'empty' ? t('act.hand.empty') : q.k === 'setup' ? t('act.hand.setup', { n }) : q.k === 'lock' ? this.hot ? t('act.hand.lock', { n }) : t('act.hand.nolock') : q.k === 'fly' ? t('act.hand.fly') : ''; }
    shoot() { const e = this.eye; this.shotT = now(); this.g.send({ c: 'shoot', id: this.id, yaw: +wrap(e.yaw).toFixed(5), pitch: +e.pitch.toFixed(5), e: this.hot || 0 }); }
    down(p, b) { if (b === 2) return false; if (b || !this.eye || this.over) return true; this.trig = true; const q = this.state; if (!q || q.k === 'ready' || q.k === 'bolt' && q.n < .22) this.shoot(); else { const s = this.why(); if (s) this.say(s, 'no'); this.sound('ui_deny'); } return true; }
    up() { this.trig = false; }
    press(c) { const g = this.g, s = this.s, h = (k, v) => g.send({ c: 'handle', id: this.id, k, ...(v === undefined ? {} : { v }) }); if (!s?.hand) return; if (c === 'KeyR') h('reload'); else if (c === 'KeyC') { h('stance', s.hand.st === 1 ? 0 : 1); } else if (c === 'KeyZ') h('stance', s.hand.st === 2 ? 1 : 2); }
    onEvents(ev) {
      for (const e of ev) {
        if (e.t === 'shot' && e.id === this.id || e.t === 'muzzle' && e.id === this.id) { if (!this.eye) continue; const big = e.t === 'muzzle'; this.kick((this.L.bolt || 1) > 1 || big ? this.h * .52 + .003 : this.h * .26 + .0012); if (!big) this.cases.push({ t: now() + (this.L.bolt > 1 ? 420 : 20), v: Math.random() }); if (this.cases.length > 5) this.cases.shift(); if (this.L.bolt > 1) { const s = this.s, A = this.g.audio; if (s && A?.at && A.mix) A.at('bolt', s.x, s.y, s.h, { t: A.mix.now + .38, db: -1, now: true }); } }
        else if (e.t === 'struck' && e.id === this.id) this.result(e); else if (e.t === 'hand' && e.id === this.id && e.pl === this.g.me) { if (e.k === 'no') { this.over = 1; this.in.deny(t('act.hand.no.' + e.why)); this.g.setMode(null); return; } if (e.k === 'off' && /^(hit|dead|caught|aboard|noscope)$/.test(e.why)) { const s = this.s, n = this.g.nameOf || this.g.ui?.nameOf; this.in.say?.(t('act.hand.off.' + e.why, { s: s && n ? n(s) : '' })); } }
      }
    }
  }

  // --- the sight of a vehicle -------------------------------------------------------------------------------------------------
  // Commands and rules are those of direct fire (ui/modes.js Direct, sim/vehicle/guns.js): the turret needs its time, a small ring shows where the barrel points
  class Sight extends Lens {
    get v() { return this.w.byId.get(this.id); }
    enter() { const g = this.g, v = this.o.id ? this.w.byId.get(this.o.id) : g.sel.vehicles.find(q => directGun(q)); if (!v || !directGun(v)) return t('act.m.nodirect'); this.id = v.id; this.zoom = [18, 9, 4.6, 2.6]; this.step = 1; this.yaw = v.dir + (v.mounts[0]?.a || 0); this.begin(); g.send({ c: 'direct', id: v.id, on: 1 }); }
    exit() { const v = this.v; if (v && !v.dead && !this.keep) this.g.send({ c: 'direct', id: this.id, on: 0 }); this.end(); }
    place() { const v = this.v, a = this.g.alpha ?? 1, m = (p, q) => p + (q - p) * a, y = this.yaw; return [m(v.px, v.x) + cos(y) * .7, m(v.py, v.y) + sin(y) * .7, m(v.ph, v.h) + v.box[2] + .42]; }
    look() { const v = this.v, e = this.eye; if (v && e) [e.x, e.y, e.z] = this.place(); }
    tick(dt) {
      const g = this.g, v = this.v, T = now(); if (!v || v.dead || v.gone || !g.sel.mine(v)) { this.over ||= T; if (this.eye) this.eye.dark = clamp((T - this.over) / 260, 0, 1); if (T - this.over > 420 || !this.eye) g.setMode(null); return; } const [x, y, z] = this.place(); if (!this.eye) { this.eye = { x, y, z, pal: 'white', zone: 1 }; this.at = T; this.first(this.yaw, null); }
      this.steer(dt); this.settle(dt); const go = min(1, abs(v.spd) / 8); this.far += (clamp(this.d, 14, 700) - this.far) * (1 - exp(-dt * 9)); const e = this.show(this.calm ? 0 : .00012 + .0011 * go, x, y, z, 3.4); this.probe(3.4); this.spot(null); this.ground(); g.ghosts?.scope?.place(); if (v.hitT !== this.hitT) { if (this.hitT !== undefined && this.w.tick - v.hitT < 6) this.jolt = 1; this.hitT = v.hitT; }
      const c = cos(e.pitch), D = min(this.d, 600), P = { x: +(e.x + cos(e.yaw) * c * D).toFixed(1), y: +(e.y + sin(e.yaw) * c * D).toFixed(1), h: +(e.z + sin(e.pitch) * D).toFixed(1) }, key = P.x + '|' + P.y + '|' + P.h; this.lay = P; if (T - this.sent > 95 && key !== this.last || T - this.sent > 900) { this.sent = T; this.last = key; g.send({ c: 'aim', id: this.id, ...P }); }
      const R = v.direct, q = R?.why, G = directGun(v); this.gun = G; this.state = q === 'load' ? { k: 'reload', n: R.loadT, u: 1 - R.loadT / (G.W.reload || 6) } : q ? { k: q } : R?.on ? { k: 'ready' } : { k: 'turn' }; if (this.trig && G.W.kind !== 'shell' && T - (this.shotT || 0) > 240) this.shoot(this.p.shift);
    }
    // Where the barrel really points: [yaw, pitch]
    barrel() { const v = this.v, m = v?.mounts[0]; return m ? [v.dir + m.a, m.e] : null; }
    second() { const v = this.v; return v.guns.filter(q => q.W && q.part !== 'roof' && (q.part ?? '') === (directGun(v).part ?? '')).length > 1; }
    shoot(sec) { this.shotT = now(); if (this.lay) this.g.send({ c: 'fire', id: this.id, ...this.lay, sec: sec && this.second() ? 1 : 0 }); }
    down(p, b) { if (b === 2) return false; if (b || !this.eye || this.over) return true; this.trig = true; this.shoot(p.shift); return true; }
    up() { this.trig = false; }
    press(c) { if (c === 'KeyF') this.g.setMode(null); }
    onEvents(ev) { for (const e of ev) if (e.t === 'vfire' && e.id === this.id) this.kick(this.v?.guns[e.g]?.W.kind === 'shell' ? this.h * .30 + .002 : this.h * .035); else if (e.t === 'nofire' && e.id === this.id && e.why) { this.say(e.why === 'load' ? t('act.hand.loading', { n: (e.loadT || 0).toFixed(1) }) : t('nofire.' + e.why), 'no'); this.sound('ui_deny'); } else if (e.t === 'vdead' && e.by === this.id) { const v = this.w.byId.get(e.id); this.kills++; if (v) this.say(t('act.hand.at', { s: t('act.hand.wreck'), n: round(hypot(v.x - this.eye.x, v.y - this.eye.y)) }), 'kill', 1); } }
  }

  // --- one man led by hand ---------------------------------------------------------------------------------------------------
  // W A S D walk along the picture, he looks and shoots where the pointer is. Right button: careful aim, the picture reaches further ahead. Shift: run. C, Z: down on his knees, flat. G, X: grenade, smoke, held down it shows where to. E: whatever lies in front of him (V: the other way on stairs). F: other weapon. L: the squad comes along. Tab: next man
  // What he shoots at lies under the pointer: an enemy close to it, the wall of a house, otherwise the air at breast height over the ground, so every tracer passes through the cross
  class Man extends Mode {
    constructor(g, i, m) { super(g, i, m); this.steers = true; this.cursor = 'aim'; this.groundOnly = false; this.born = now(); this.q = null; this.kills = 0; this.hits = []; this.msg = null; this.sent = 0; this.trig = this.fine = false; this.b = 0; this.u = this.v = this.kx = this.ky = 0; this.cuts = new Map(); this.lob = ''; this.out = new Set(); }
    get s() { return this.w.byId.get(this.id); }
    enter() {
      const g = this.g, s = this.o.man ? this.w.byId.get(this.o.man) : leadMan(g); if (!free(g, s)) return t('act.hand.nobody'); this.id = s.id; const c = g.cam, q = c.center(); this.home = this.o.home || { span: c.spanTo }; c.trip = c.lock = c.ax = null; this.fx_ = q.x - s.x; this.fy_ = q.y - s.y; this.z = q.h; c.spanTo = span; this.at = now(); if (!g.sel.has(s.sq)) g.sel.set(s.sq); this.sound('ui_confirm'); g.send({ c: 'take', id: s.id, on: 1, k: 'man' });
    }
    exit() { const s = this.s, c = this.g.cam; if (s?.hand && s.hand.p === this.g.me) this.g.send({ c: 'take', id: this.id, on: 0 }); this.roofs(null); if (!this.hop && this.home) { c.ax = null; c.spanTo = this.home.span; } }
    blur() { this.trig = this.fine = false; this.lob = ''; }
    say(s, tone = 'ok', big = 0) { this.msg = { s, tone, big, t: now() }; }
    result(e) { this.hits.push({ x: e.x, y: e.y, z: e.z, out: e.out, t: now() }); if (this.hits.length > 5) this.hits.shift(); if ((e.out === 'dead' || e.out === 'down') && !this.out.has(e.who)) { this.out.add(e.who); this.kills++; this.sound('ui_confirm'); this.say(t('act.hand.at', { s: t(e.part === 'armour' ? 'act.hand.wreck' : e.out === 'dead' ? 'act.hand.kill' : 'act.hand.down'), n: round(e.d) }), 'kill', 1); } }
    // The camera: he stands still in it, the picture only leans towards the pointer, further while he aims carefully
    film(dt, s) {
      const g = this.g, c = g.cam, p = this.p, a = g.alpha ?? 1, m = (u, v) => u + (v - u) * a, x = m(s.px, s.x) + s.lx, y = m(s.py, s.y) + s.ly, z = m(s.ph, s.h), k = c.k, on = p.inside ? 1 : 0, ox = clamp(p.px / c.w * 2 - 1, -1, 1) * on, oy = clamp(p.py / c.hpx * 2 - 1, -1, 1) * on, f = this.fine ? .6 : .24, u = ox * c.w / 2 / k * f, v = oy * c.hpx / 2 / k * (oy < 0 ? min(f, .46) : min(f, .5)), q = this.calm ? 1 : 1 - exp(-dt * (this.fine ? 5.5 : 7)), e = this.calm ? 0 : exp(-dt * 8.5), r = exp(-dt * 17);
      this.u += (u - this.u) * q; this.v += (v - this.v) * q; this.z += (z - this.z) * (1 - exp(-dt * 9)); this.fx_ *= e; this.fy_ *= e; if (abs(this.fx_) + abs(this.fy_) < .03) this.fx_ = this.fy_ = 0; this.kx *= r; this.ky *= r; c.trip = c.lock = null; c.vx = c.vy = 0; c.h = this.z; c.x = x + this.fx_ + this.kx + this.u * c.sa + this.v / SP * c.ca; c.y = y + this.fy_ + this.ky - this.u * c.ca + this.v / SP * c.sa; c.limit(); c.apply();
    }
    get calm() { return !!this.g.cam.reduced; }
    // Houses that would hide him: his own is open down to his storey, one that stands between him and the eye down to its ground floor
    roofs(s) {
      const g = this.g, B = this.w.grid.buildings, T = now(), want = new Map(); if (s) { if (s.mode === 1 && s.fl < B[s.b].ns) want.set(s.b, s.fl); const c = g.cam; for (let q = .8; q < 17; q += .8) { const x = s.x + c.ca * q, y = s.y + c.sa * q, z = s.h + 1 + q * .7071, i = this.w.grid.idx(x, y), b = i >= 0 ? this.w.grid.bld[i] - 1 : -1; if (b >= 0 && !want.has(b) && !B[b].dead && z < houseTop(B[b])) want.set(b, s.mode === 1 && s.b === b ? B[b].ns : 0); } }
      for (const [b, fl] of want) { const o = this.cuts.get(b); if (o) { o.t = T; if (o.fl === fl) continue; } this.cuts.set(b, { fl, t: T }); g.view?.cutFloor?.(B[b], fl); } for (const [b, o] of this.cuts) if (!want.has(b) && (!s || T - o.t > 350)) { this.cuts.delete(b); if (this.in.drawn) this.in.drawn(b); else g.view?.cutFloor?.(B[b], undefined); } const o = s?.mode === 1 ? this.cuts.get(s.b) : null, I = this.in, n = o && o.fl < B[s.b].ns ? { b: s.b, fl: o.fl } : null; if ((I.cut?.b !== n?.b || I.cut?.fl !== n?.fl)) { if (I.cut && this.cuts.has(I.cut.b)) I.cut = null; I.setCut(n); }
    }
    cutOf(b) { const o = this.cuts.get(b); return o ? o.fl : this.in.cutOf(b); }
    // What lies under the pointer: { x, y, h, e: enemy, b: house, floor: height of what a grenade would land on }
    point(s) {
      const w = this.w, g = this.g, c = g.cam, p = this.p, k = c.k, px = p.px, py = p.py, a = g.alpha ?? 1, F = w.foes[g.team] || { sol: [], veh: [], air: [] }, R = max(k * .55, 15); let e = null, bs = 1; for (const q of F.sol) { if (q.state > 1 || q.mode === 2 || q.mode > 3 || !w.knows(g.team, q)) continue; const [x, y, h] = lerp(q, a), A = c.project(x + q.lx, y + q.ly, h); if (abs(A[0] - px) > R + 4 || abs(A[1] - py) > R + k * 1.8) continue; const Z = c.project(x + q.lx, y + q.ly, h + manH(q)), d = segDist(px, py, A[0], A[1], Z[0], Z[1]) / R + (q.state ? .45 : 0) + (this.q?.e === q.id ? -.12 : 0); if (d < bs) { bs = d; e = q; } }
      for (const v of F.veh) { if (v.dead || v.empty || !w.knows(g.team, v)) continue; const A = c.project(v.x, v.y, v.h); if (abs(A[0] - px) > k * 9 + 9 || abs(A[1] - py) > k * 9 + 9) continue; const d = hullDist(vehHull(c, v, a), px, py), n = d < 0 ? .5 : .8 + d / 40; if (d < 8 && n < bs) { bs = n; e = v; } } for (const v of F.air || []) { if (v.dead || v.gone || v.isVeh || !w.knows(g.team, v)) continue; const [x, y, h] = v.px === undefined ? [v.x, v.y, v.h] : lerp(v, a), A = c.project(x, y, h), d = hypot(A[0] - px, A[1] - py) / max(k * .9, 20); if (d < bs) { bs = d; e = v; } }
      let H = null, hz = -1e9; for (const b of w.grid.buildings) { if (b.dead || s.mode === 1 && s.b === b.id) continue; const [x0, y0, x1, y1] = houseBox(c, b); if (px < x0 || px > x1 || py < y0 || py > y1) continue; const n = this.cutOf(b.id), q = houseHit(c, b, px, py, n === undefined ? undefined : n + 1); if (q && q.z > hz) { hz = q.z; H = { b: b.id, x: q.x, y: q.y, h: q.z, fl: q.s }; } } const G = c.ground(px, py); let O = H ? { x: H.x, y: H.y, h: H.h, b: H.b, floor: H.h } : null;
      if (s.mode === 1 && !O) { const b = w.grid.buildings[s.b], [x, y] = c.plane(px, py, s.h + BREAST), [u, v] = b.local(x, y); if (u > 0 && v > 0 && u < b.hx * 2 && v < b.hy * 2) O = { x, y, h: s.h + BREAST, b: -1, floor: s.h }; } if (!O) { const U = c.ground(px, py + BREAST * CP * k); O = { x: U.x, y: U.y, h: U.h + BREAST, b: -1, floor: G.h }; } O.gx = H ? H.x : s.mode === 1 && O.floor === s.h ? O.x : G.x; O.gy = H ? H.y : s.mode === 1 && O.floor === s.h ? O.y : G.y; O.e = 0; if (e) { const [x, y, h] = e.px === undefined ? [e.x, e.y, e.h] : lerp(e, a); O.e = e.id; O.x = x + (e.lx || 0); O.y = y + (e.ly || 0); O.h = h + (e.isVeh ? e.box[2] * .5 : e.isDrone || e.isPlane ? 0 : Combat.top(e) * (e.state ? .5 : .62)); O.gx = x; O.gy = y; O.floor = h; if (e.mode === 1) O.b = e.b; } return O;
    }
    // Does something stand in the way of the shot? The first obstacle well before the point aimed at, or null
    path(s, q) { const w = this.w, d = hypot(q.x - s.x, q.y - s.y); if (d < 2.5) return null; const a = atan2(q.y - s.y - s.ly, q.x - s.x - s.lx), z = w.inf.eyeZ(s) - .06, m = s.mode === 1 ? 0 : .7, x = s.x + s.lx + cos(a) * m, y = s.y + s.ly + sin(a) * m, dx = q.x - x, dy = q.y - y, dz = q.h - z, L = hypot(dx, dy, dz), r = w.grid.bullet(x, y, z, dx / L, dy / L, dz / L, L, HALF, this.r1 ||= {}, s.mode === 1 || s.inT || s.cover ? 2.2 : .5); return r.hit !== 'none' && r.d < L - (q.b >= 0 ? 1.6 : q.e ? 1.3 : 2.2) ? { x: x + dx / L * r.d, y: y + dy / L * r.d, h: z + dz / L * r.d } : null; }
    tick(dt) {
      const g = this.g, w = this.w, s = this.s, H = s?.hand, T = now(), c = g.cam, K = this.in.keys; this.ver++; if (!H || H.p !== g.me) { if (s) this.film(dt, s); if (this.lost ? T - this.lost > 2600 : this.was || T - this.born > 3000) g.setMode(null); return; } this.was = 1; if (!g.sel.has(s.sq)) { g.setMode(null); return; }
      const P = g.pad, kx = (K.held('panRight') ? 1 : 0) - (K.held('panLeft') ? 1 : 0) + (P?.lx || 0), ky = (K.held('panDown') ? 1 : 0) - (K.held('panUp') ? 1 : 0) + (P?.ly || 0); let mx = kx * c.sa + ky * c.ca, my = -kx * c.ca + ky * c.sa; const l = hypot(mx, my); if (l > 1) { mx /= l; my /= l; } this.run = K.down.has('ShiftLeft') || K.down.has('ShiftRight'); this.go = l > .08; const b = this.b = (this.run ? 1 : 0) | (this.fine ? 2 : 0) | (this.trig ? 4 : 0); this.film(dt, s); this.roofs(s); const q = this.q = this.point(s), S = s.w[s.wi];
      if (T - (this.pathT || 0) > 70) { this.pathT = T; this.stop = this.path(s, q); this.what = w.hand.what(s); } this.state = this.ready(s, H, S); const X = +q.x.toFixed(1), Y = +q.y.toFixed(1), Z = +q.h.toFixed(1), k1 = mx.toFixed(2) + '|' + my.toFixed(2) + '|' + b, k2 = X + '|' + Y + '|' + Z + '|' + q.e; if (k1 !== this.k1 || k2 !== this.k2 && T - this.sent > 45 || T - this.sent > 900) { this.k1 = k1; this.k2 = k2; this.sent = T; g.send({ c: 'hand', id: this.id, mx: +mx.toFixed(3), my: +my.toFixed(3), b, x: X, y: Y, h: Z, e: q.e }); }
    }
    ready(s, H, S) { if (!S) return { k: 'empty' }; const W = S.W; if (s.rl > 0) return { k: s.jamT > 0 ? 'jam' : 'reload', n: s.rl, u: clamp(1 - s.rl / (s.jamT > 0 ? 2.8 : W.reload || 2.4), 0, 1) }; if (S.mag <= 0 && S.ammo <= 0) return { k: 'empty' }; if (W.lock) return H.lock >= W.lock - .03 ? { k: 'ready' } : { k: 'lock', u: H.lock / W.lock }; if (W.setup && W.kind === 'gun' && s.setup < W.setup - .01 && !this.go) return { k: 'setup', u: s.setup / W.setup }; return { k: 'ready' }; }
    down(p, b) { if (b === 2) { this.fine = true; return true; } if (b || this.lost || !this.s?.hand) return true; this.trig = true; const q = this.q = this.point(this.s); if (this.state?.k === 'empty') { this.say(t('act.hand.empty'), 'no'); this.sound('ui_deny'); } this.g.send({ c: 'shoot', id: this.id, x: +q.x.toFixed(1), y: +q.y.toFixed(1), h: +q.h.toFixed(1), e: q.e, b: this.b | 4 }); return true; }
    up(p, b) { if (b === 2) this.fine = false; else this.trig = false; }
    wheel(st) { span = clamp(span * 1.16 ** (clamp(st, -2, 2)), NEAR, WIDE); const c = this.g.cam; c.ax = null; c.trip = null; c.spanTo = span; return true; }
    // The next one of the squad who can be led, in the order of the card
    hopTo(dir = 1) { const s = this.s, L = (s?.sq || this.g.sel.squads[0])?.men || [], i = L.indexOf(s), n = L.length; for (let k = 1; k <= n; k++) { const m = L[(((i + k * dir) % n) + n) % n]; if (m && m !== s && this.jump(m.id)) return true; } this.sound('ui_deny'); return false; }
    // Straight to that man (a click on his bar in the card)
    jump(id) { const m = this.w.byId.get(id); if (id === this.id || !free(this.g, m)) return false; this.hop = true; this.g.setMode({ k: 'man', man: id, home: this.home }); return true; }
    act(k, o) { if (this.s?.hand) this.g.send({ c: 'handle', id: this.id, k, ...o }); }
    key(e, down) {
      const c = e.code, H = this.s?.hand; if (WALL.test(c)) return false; if (c === 'KeyG' || c === 'KeyX') { const k = c === 'KeyG' ? 'frag' : 'smoke'; if (down) { if (e.repeat || !H) return true; const n = k === 'frag' ? this.s.nades : this.s.smokes; if (n > 0) this.lob = k; else { this.say(t(k === 'frag' ? 'act.nonade' : 'act.nosmoke'), 'no'); this.sound('ui_deny'); } } else if (this.lob === k) { this.lob = ''; const q = this.q; if (q && H) this.act(k, { x: +q.gx.toFixed(1), y: +q.gy.toFixed(1), h: +q.floor.toFixed(1), v2: q.b }); } return true; } if (!down || e.repeat) return true;
      if (c === 'Tab') this.hopTo(e.shiftKey ? -1 : 1); else if (c === 'KeyQ') this.g.cam.turn(e.shiftKey ? 1 : -1); else if (/^(Equal|NumpadAdd)$/.test(c)) this.wheel(-1); else if (/^(Minus|NumpadSubtract)$/.test(c)) this.wheel(1); else if (!H) return true; else if (c === 'KeyR') this.act('reload'); else if (c === 'KeyC') this.act('stance', { v: H.st === 1 ? 0 : 1 }); else if (c === 'KeyZ') this.act('stance', { v: H.st === 2 ? 0 : 2 }); else if (c === 'KeyF') this.act('gun'); else if (c === 'KeyE') this.act('use'); else if (c === 'KeyV') this.act('use', { v: 1 }); else if (c === 'KeyL') { const v = H.lead ? 0 : 1; this.act('lead', { v }); this.say(t('act.hand.lead' + v)); } return true;
    }
    onEvents(ev) {
      for (const e of ev) {
        if ((e.t === 'shot' || e.t === 'muzzle') && e.id === this.id) { const s = this.s, S = s?.w[s.wi], k = this.calm || !S ? 0 : clamp((S.W.dmg || 40) / 45, .4, 3) * .05 + (e.t === 'muzzle' ? .1 : 0); if (s) { this.kx = clamp(this.kx - cos(s.aim) * k, -.3, .3); this.ky = clamp(this.ky - sin(s.aim) * k, -.3, .3); } }
        else if (e.t === 'struck' && e.id === this.id) this.result(e); else if (e.t === 'die' && e.by === this.id && !this.out.has(e.id)) this.result({ who: e.id, out: 'dead', part: '', x: e.x, y: e.y, z: this.w.map.hAt(e.x, e.y) + .6, d: this.s ? hypot(e.x - this.s.x, e.y - this.s.y) : 0 }); else if (e.t === 'jam' && e.id === this.id) this.say(t('act.hand.jam'), 'no'); else if (e.t === 'hand' && e.id === this.id && e.pl === this.g.me) { const n = this.g.nameOf || this.g.ui?.nameOf, s = this.s; if (e.k === 'no') { this.in.deny(t('act.hand.no.' + e.why)); this.g.setMode(null); return; } if (e.k !== 'off' || this.g.mode !== this) continue; if (/^(hit|dead|caught)$/.test(e.why)) { this.lost = now(); this.trig = this.fine = false; this.lob = ''; this.name = s && n ? n(s) : ''; this.why = e.why; } else { if (e.why === 'aboard') this.in.say(t('act.hand.off.aboard', { s: s && n ? n(s) : '' })); this.g.setMode(null); return; } }
      }
    }
    // Where the grenade would burst while its key is down
    prims() { const q = this.q, s = this.s; if (!this.lob || !q || !s) return []; const [x, y] = this.land(s, q), r = this.lob === 'frag' ? 7 : 6, own = this.lob === 'frag' && this.w.sol.some(o => o.team === s.team && !o.state && o.mode !== 2 && hypot(o.x - x, o.y - y) < 5); return [{ t: 'disc', x, y, r, fill: own ? C.no : C.red, a: .07, top: 1 }, { t: 'ring', x, y, r, c: own ? C.no : C.red, a: .95, px: 2.2, top: 1 }]; }
    land(s, q) { const dx = q.gx - s.x, dy = q.gy - s.y, d = hypot(dx, dy) || 1, k = clamp(d, 3.5, THROW) / d; return [s.x + dx * k, s.y + dy * k, d > THROW ? this.w.map.hAt(s.x + dx * k, s.y + dy * k) : q.floor]; }
  }
  return { scope: Scope, sight: Sight, man: Man };
}
