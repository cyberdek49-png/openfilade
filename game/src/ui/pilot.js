// The player steers a drone from its own camera (game.mode.k === 'fpv'): FPV drone, scout drone, land drone, one-way drone, with mouse and keys, without a caught pointer, or with a gamepad (gamepad.js).
//   modes.js:  const Fpv = pilotMode(Mode)            game.setMode({ k: 'fpv', drone: id })       { ..., watch: 1 } only looks through it (spectator, recording, drones of an ally)
// The picture comes from render/dronecam.js, everything sharp over it from goggles.js. Both read here: body(), kd (kind), mine, loose, yaw, pitch, zoom, head, out, hot, pal, aim, tool, tools(), help, words.
// CONTROLS       all        mouse looks, T thermal picture (Shift+T another palette), N / Shift+N next, previous drone, R come home, H or F1 shows the controls, Esc hands off, wheel
//   FPV drone    W S throttle, A D turn, Space or E climb, C or Q sink, left button = dive
//   scout drone  W A S D fly, Space or E up, C or Q down, Shift slow, wheel zoom 1..8, left button = laser on the place and the chosen guns fire at it (or the chosen strike comes), right button = laser on, off, G grenade, digits = what the left button does
//   land drone   W A S D drive, Shift full power, mouse looks round, left button = boom
//   one-way      mouse or W A S D bend its path on the last 280 m, left button = straight down with full power
//   gamepad      left stick fly, right stick look, RT / LT throttle and dive or up and down, A fire / boom / dive, X grenade, Y thermal picture, D-pad up, down zoom, left, right other drone, LB, RB weapon, BACK home, START help, B hands off
// Nothing is written into the world from here: all of it goes out as commands (fpv, scout, drone, strike). When the flight is over the noise lasts a third of a second, then the map shows the place of the hit and glides back to where the player was.
import { kindOf, alive, nextOf, flyers } from './flyers.js';
import { Pad } from './gamepad.js';
import { store } from './settings.js';
import { STRIKES } from '../sim/data/units.js';
import { SCOUT } from '../sim/scout.js';
import { addText, t, has, nameOfKind } from './text.js';
const { sin, cos, tan, atan2, hypot, max, min, abs, sign, round, PI } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => atan2(sin(a), cos(a)), now = () => performance.now(), KNOWN = 'openfilade.flown';
addText({
  'act.fly.back': 'Flies home. Steer to take it back', 'act.fly.dead': 'Battery nearly empty', 'act.fly.near': 'It is yours. Mouse steers, click dives', 'act.fly.wait': 'Autopilot. You take over in {n} m', 'act.fly.catch': 'Click to steer with the mouse', 'act.fly.none': 'No other drone in the air', 'act.fly.noguns': 'No gun in reach', 'act.fly.shells': '{n} guns fire, {s} s', 'act.fly.shells1': '1 gun fires, {s} s', 'act.fly.laser': 'Laser on', 'act.fly.laser0': 'Laser off', 'act.fly.nobomb': 'No grenades left', 'act.fly.drop': 'Grenade away', 'act.fly.called': '{name} called', 'act.fly.sky': 'Point at the ground', 'act.fly.watch': 'You are watching', 'act.fly.taken': 'Somebody else steers it',
  'act.go.recon': 'Click where it should watch', 'act.go.fpv': 'Click where it should strike', 'act.go.land': 'Click where it should drive', 'act.go.hunt': 'Click, or drag the circle wider', 'act.go.r': 'Circle {n} m', 'act.go.way': '{n} m, {s} s', 'act.go.far': 'Out of radio range: {n} m of {m} m',
});
// How far its camera looks up or down when it is taken into the hands. An aircraft has a field look too, but there it is the name of a model
const tilt = (e, k) => { const v = k === 'land' ? 0 : k === 'wing' ? e.pitch : e.look; return Number.isFinite(v) ? v : 0; };
// What the left button of the scout drone does: every number keeps its key. 1 all guns, 2 mortars, 3 howitzers, 4 rockets, then the strikes of the own army in the order of units.js
export const GUNS = ['all', 'mortar', 'gun', 'rocket'], CALLS = { west: ['jdam', 'a10', 'airstrike', 'napalm', 'mines', 'nuke'], east: ['su35', 'airstrike', 'napalm', 'shahed', 'mines', 'nuke'], rebel: ['barrage', 'shahed', 'nuke'] };

// The list of drones (dronepanel.js) sends one somewhere: { k: 'errand', of: 'recon' | 'fpv' | 'land', q: id of its team, e: id of the thing, what: 'go' | 'hunt' }. One click; for the hunt also a drag that makes the circle wider. With Shift the tool stays in hand
export const errandMode = (Mode, C) => class Errand extends Mode {
  constructor(g, i, m) { super(g, i, m); this.of = m.of; this.q = m.q; this.e = m.e; this.what = m.what; this.cursor = m.of === 'land' ? 'place' : 'target'; this.rad = 55; this.t = 0; }
  is(r) { return !!r && r.k === this.of && (this.q ? r.q?.id === this.q : r.e?.id === this.e); }
  enter() { this.r = flyers(this.g).find(r => this.is(r)); if (!this.r) return t('act.nodrone'); }
  tick() {
    const p = this.at || this.p, T = now(); if (T - this.t > 200) { this.t = T; this.r = flyers(this.g).find(r => this.is(r)); } this.ver++; const r = this.r; if (!r) { this.done(); return; } const a = r.st !== 'lost' && r.e || r.op || r.q || r, far = hypot(p.x - (r.op || r.q || r).x, p.y - (r.op || r.q || r).y), top = this.of === 'recon' ? SCOUT.reach : this.of === 'fpv' ? 615 : 1e9, d = hypot(p.x - a.x, p.y - a.y); this.from = a; this.why = far > top ? t('act.go.far', { n: round(far), m: top }) : null;
    this.tip = this.p.on || this.at ? { lines: [this.why || t('act.go.' + (this.what === 'hunt' ? 'hunt' : this.of)), this.at && this.what === 'hunt' ? t('act.go.r', { n: round(this.rad) }) : t('act.go.way', { n: round(d), s: round(d / (this.of === 'recon' ? SCOUT.v : this.of === 'fpv' ? 15.5 : 5.5)) + (r.e ? 0 : 3) })], tone: this.why ? 'no' : 'ok' } : null;
  }
  down(p, b) { if (b) return false; this.tick(); if (this.why) { this.in.deny(this.why); return true; } this.at = { x: p.x, y: p.y }; this.rad = 55; return true; }
  drag(p, b, s) { if (b || !this.at || this.what !== 'hunt') return; if (hypot(p.px - s.px, p.py - s.py) > 9) this.rad = clamp(hypot(p.x - this.at.x, p.y - this.at.y), 25, 150); }
  up(p, b) {
    if (b || !this.at) return; const a = this.at, x = +a.x.toFixed(1), y = +a.y.toFixed(1), k = this.of; this.at = null; this.g.send(k === 'recon' ? { c: 'scout', ids: [this.q || this.e], m: 'go', x, y } : k === 'land' ? { c: 'order', o: 'move', ids: [this.e], x, y } : { c: 'drone', ids: [this.q], m: 'area', x, y, r: this.what === 'hunt' ? round(this.rad) : 22 }); this.sound('ui_confirm'); this.fx('ripple', x, y, k === 'fpv' ? 'attack' : 'move'); if (this.r?.e) this.g.ui?.drones?.watch?.(this.r.e.id); if (!p.shift) this.done();
  }
  prims() {
    const p = this.at || this.p, a = this.from; if (!a || !this.p.on && !this.at) return []; const c = this.why ? C.no : this.of === 'fpv' ? C.red : C.mint, r = this.what === 'hunt' ? this.rad : this.of === 'recon' ? 46 : this.of === 'fpv' ? 22 : 3, d = hypot(p.x - a.x, p.y - a.y), out = [{ t: 'ring', x: p.x, y: p.y, r, c, a: .95, px: 2.2, dash: [max(1.2, r * .06), max(.9, r * .045)], dark: 1, top: 1 }]; if (d > r + 2) out.push({ t: 'line', p: [[a.x, a.y], [p.x - (p.x - a.x) / d * r, p.y - (p.y - a.y) / d * r]], c, a: .8, px: 1.8, dash: [3, 2.2], top: 1 }); return out;
  }
};

export const pilotMode = Mode => class Fpv extends Mode {
  constructor(g, i, m) { super(g, i, m); this.drone = m.drone; this.only = m.watch; this.steers = true; this.cursor = 'none'; this.born = now(); this.yaw = this.pitch = this.head = 0; this.zoom = 1; this.thr = .6; this.sent = this.lastSent = 0; this.out = 0; this.pal = 'white'; this.hot = 0; this.tool = 'all'; this.aim = null; this.help = 0; this.words = []; this.nolock = 0; this.tried = 0; this.pic = {}; }
  body() { const e = this.w.byId.get(this.drone); return e && !e.gone ? e : null; }
  get pad() { return this.P0; }
  hands(e) { return e.isDrone && !e.isPlane ? e.m === 'man' : !!e.rc && e.rc.p === this.g.me; } // is it really in our hands? The command needs a moment, over the network longer
  enter() {
    const g = this.g, c = g.cam, e = this.body(); if (!e) return t('act.nodrone'); this.home = { x: c.x, y: c.y, span: c.span, yaw: c.yaw }; this.take(e); if (this.mine) this.lock();
    this.mv = v => { if (!this.in.locked || this.out) return; const m = q => clamp(q || 0, -180, 180) * .0032 * this.sens; /* now and then a browser reports a jump right across the screen */ this.turn(m(v.movementX), -m(v.movementY) * this.inv, 1); }; window.addEventListener('mousemove', this.mv);
  }
  get sens() { return 2 ** (((this.g.settings?.get?.('handsens') ?? 50) - 50) / 25); }
  get inv() { return this.g.settings?.get?.('handinvert') ? -1 : 1; }
  // A caught pointer turns the camera without end. Where the page may not have it (a frame in another page), the pointer steers like a stick, and with the scout drone it is the crosshair
  lock() { const el = this.in.el, ok = navigator.userActivation ? navigator.userActivation.isActive : true; this.tried++; if (!el?.requestPointerLock) { this.nolock = 1; return; } try { el.requestPointerLock()?.catch?.(() => { if (ok) this.nolock = 1; }); } catch { this.nolock = 1; } }
  // Into the hands (or before the eyes): this drone, also straight from another one
  take(e) {
    const g = this.g, P = g.live !== false ? g.w.players[g.me] : null, k = this.kd = kindOf(e); this.drone = g.pilot = e.id; g.ui?.drones?.watch?.(e.id); this.mine = !this.only && !!P && e.team === P.team && (e.pl === g.me || !!g.w.players[e.pl]?.share) && !(e.rc && e.rc.p !== g.me); this.had = this.hands(e); this.loose = 0; this.told = 0; this.yaw = e.dir || 0; this.pitch = clamp(tilt(e, k), k === 'fpv' ? -.6 : -1.56, .3); this.zoom = e.zm || 1; this.head = 0; this.dive = false; this.aim = null; this.last = ''; this.took = now(); this.guns = null;
    if (this.mine && !this.had) g.send({ c: 'fpv', id: e.id, on: 1 }); const K = store.get(KNOWN) || {}; if (this.mine && !K[k]) { K[k] = 1; store.set(KNOWN, K); this.help = max(this.help, now() + 5600); } // the first flight with each kind
  }
  // The one before it stays where it is and goes on by itself
  next(step) { const r = nextOf(this.g, this.drone, step), o = this.body(); if (!r || r.e.id === this.drone) { this.say('act.fly.none'); return this.in.sound('ui_deny'); } if (o && this.mine && this.hands(o)) this.g.send({ c: 'fpv', id: o.id, end: 1 }); this.out = this.quit = this.boom = 0; this.hit = null; this.take(r.e); this.in.sound('ui_tab'); }
  exit() {
    const g = this.g, e = this.body(); window.removeEventListener('mousemove', this.mv); if (this.in.locked) { this.in.unlocking = true; document.exitPointerLock?.(); } if (e && !this.out && this.mine && this.hands(e)) g.send({ c: 'fpv', id: e.id, end: 1 }); g.pilot = 0; g.gfx?.heat?.on(0); const H = this.home, c = g.cam; if (!H) return;
    if (!this.hit) { c.set(H); return; } // to where the player has seen it happen, and back when he has seen enough and touches nothing
    c.set({ x: this.hit.x, y: this.hit.y, span: clamp(H.span, 34, 58), yaw: H.yaw }); c.fly(H.x, H.y, { span: H.span, time: hypot(c.x - H.x, c.y - H.y) > 200 ? .5 : .8, wait: 2.7, ok: () => !g.mode });
  }
  unlocked() { this.g.setMode(null); }
  blur() { this.dive = false; this.fire1 = false; }
  // One line in the picture for two seconds. o: numbers for the text, k: tone
  say(id, o, k = '') { const s = has(id) ? t(id, o) : String(id); this.words = [...this.words.filter(q => q.s !== s && q.t > now()), { s, k, t: now() + 2300 }].slice(-2); }
  // Turns the view: a = right, b = up, in radians of the picture without zoom. byHand: a mouse, so that what is seen follows it one to one
  turn(a, b, byHand = 0) {
    const z = this.zoom, k = this.kd, q = z > 1 ? z ** (byHand ? -.92 : -.8) : 1; if (!this.mine) return; if (this.loose && abs(a) + abs(b) > .004) this.grab(); if (k === 'land') { this.head = clamp(this.head + a, -1.25, 1.25); this.pitch = clamp(this.pitch + b, -.5, .45); this.still = now(); return; } this.yaw = wrap(this.yaw + a * q); this.pitch = clamp(this.pitch + b * q, k === 'recon' ? -PI / 2 + .002 : -1.35, k === 'recon' ? .35 : k === 'wing' ? .5 : .8);
  }
  // It was flying home by itself or an ally has let go: back into the hands
  grab() { const e = this.body(); if (!e || !this.mine) return; this.loose = 0; this.had = false; this.yaw = e.dir || 0; this.pitch = tilt(e, this.kd); this.zoom = e.zm || this.zoom; this.g.send({ c: 'fpv', id: e.id, on: 1 }); }

  tick(dt) {
    const g = this.g, T = now(), e = this.body(), k = this.kd, p = this.p, P = this.P0 = (this.in.pad ||= new Pad(g.settings)).read(g.t); g.gfx?.heat?.on(this.hot && !this.out ? 1 : 0); if (P) this.buttons(P);
    if (g.mode !== this) return; if (this.quit) { g.setMode(null); return; } /* it has landed in the hand of its pilot */ if (this.out || !e || !alive(e)) { this.gone(T, e); return; } const h = this.hands(e); if (h) this.had = true; else if (this.had && !this.loose && this.mine) { this.loose = 1; if (e.ph_ === 'home') this.say('act.fly.back', null, 'amb'); } if (this.mine && e.rc && e.rc.p !== g.me) { this.mine = false; this.say('act.fly.taken', null, 'no'); }
    if (this.mine) this.steer(dt, e, k, p, P, T); if (k === 'recon' && this.mine && T - (this.aimT || 0) > 45) { this.aimT = T; this.look(e); } if (!this.mine) this.zoom = e.zm || 1;
    // the renderer keeps ready what lies round this point, the sound comes from there: in front of the drone, for a camera high up the place it looks at
    const f = k === 'recon' ? clamp(e.gd > 0 ? hypot(e.gx - e.x, e.gy - e.y) : 160, 0, 250) : k === 'land' ? 14 : k === 'wing' ? 60 : 26, S = g.w.map.size; g.cam.set({ x: clamp(e.x + cos(this.mine && k === 'recon' ? this.yaw : e.dir) * f, 2, S - 2), y: clamp(e.y + sin(this.mine && k === 'recon' ? this.yaw : e.dir) * f, 2, S - 2), span: 60 });
  }
  steer(dt, e, k, p, P, T) {
    const g = this.g, K = this.in.keys, h = id => K.held(id) ? 1 : 0, c = (...L) => L.some(q => K.down.has(q)) ? 1 : 0, free = !this.in.locked, W = g.cam.w, H = g.cam.hpx, q = P?.k || 1, inv = this.inv; let f = h('panUp') - h('panDown'), s = h('panRight') - h('panLeft'), u = c('Space', 'KeyE') - c('KeyC', 'KeyQ', 'KeyX'), dive = this.dive || this.dive1 ? 1 : 0; const slow = c('ShiftLeft', 'ShiftRight');
    if (free && !P?.live && p.inside && T - this.took > 350 && (this.nolock || k === 'fpv' || k === 'wing')) { // the pointer as a stick: still in the middle, faster towards the rim
      const a = p.px / W * 2 - 1, b = p.py / H * 2 - 1, st = (v, d) => sign(v) * max(0, (abs(v) - d) / (1 - d)) ** 1.5; if (k === 'recon') this.turn(st(a, .36) * dt * 1.9, -st(b, .36) * dt * 1.4 * inv); else if (k === 'land') { this.head = st(a, .1) * 1.1; this.pitch = -st(b, .14) * .4 * inv; } else { const v = -b * inv; this.yaw = wrap(this.yaw + st(a, .07) * dt * 2.7 * this.sens); this.pitch += (clamp(v * 1.25, -1.35, .8) - this.pitch) * min(1, dt * 7); } }
    if (P) { const r = (k === 'recon' ? 1.7 : 2.5) * dt * q; if (P.rx || P.ry) this.turn(P.rx * r, -P.ry * r * .75 * inv); if (k === 'recon' || k === 'land') { f = clamp(f - P.ly, -1, 1); s = clamp(s + P.lx, -1, 1); } if (k === 'recon') u = clamp(u + P.rt - P.lt, -1, 1); if (k === 'land') f = clamp(f + P.rt - P.lt, -1, 1); if (k === 'fpv' || k === 'wing') { if (P.lx) this.turn(P.lx * dt * 2.1 * q, 0); if (P.lt > .4) dive = 1; if (P.rt > .05) this.thr = .3 + .7 * P.rt; else if (P.ly) this.thr = clamp(this.thr - P.ly * dt * 1.4, .2, 1); } }
    if (this.loose) { if (!(abs(f) + abs(s) + abs(u) > .2 || dive)) return; this.grab(); } let o;
    if (k === 'fpv') { this.thr = clamp(this.thr + f * dt * 1.4, .2, 1); if (s) this.yaw = wrap(this.yaw + s * dt * 1.8); o = { yaw: this.yaw, pitch: clamp(this.pitch + u * .6, -1.35, .9), thr: this.thr, dive }; }
    else if (k === 'recon') { const m = slow ? .35 : 1; o = { yaw: this.yaw, pitch: this.pitch, f: f * m, s: s * m, u: u * m, z: this.zoom }; }
    else if (k === 'land') { o = { f, s, r: slow }; if (this.in.locked || P?.live) { if (f && T - (this.still || 0) > 1400) { this.head *= 1 - min(1, dt * 3); this.pitch *= 1 - min(1, dt * 3); } } }
    else { if (e.rc?.near) { if (s) this.yaw = wrap(this.yaw + s * dt * .9); if (f) this.pitch = clamp(this.pitch - f * dt * .7, -1.35, .5); } else { this.yaw = e.dir; this.pitch = 0; } o = { yaw: this.yaw, pitch: this.pitch, dive: e.rc?.near ? dive : 0 }; }
    for (const i in o) o[i] = +(+o[i] || 0).toFixed(i === 'yaw' || i === 'pitch' ? 4 : 2); const sig = Object.values(o).join(), due = T - this.sent; if (T - this.took > 60 && (due > 90 && sig !== this.last || due > 1000)) { this.sent = T; this.last = sig; g.send({ c: 'fpv', id: e.id, ...o }); }
  }
  // The picture is gone: noise for a moment, longer when nothing was hit, then the map. Another camera is one key away as long as the noise runs
  gone(T, e) { if (!this.out) { this.out = T; if (e && !this.hit) this.hit = { x: e.x, y: e.y }; this.pad && this.in.pad.rumble(.9, 260); } if (T - this.out > (this.boom ? 430 : 900)) this.g.setMode(null); }

  // --- the scout drone: what is in the crosshair --------------------------------------------------------------------------------------------------
  // Middle of the picture, or the pointer where it cannot be caught
  cross() { const p = this.p, c = this.g.cam; return this.in.locked || !this.nolock || !p.inside || this.pad?.live ? [0, 0] : [p.px / c.w * 2 - 1, 1 - p.py / c.hpx * 2]; }
  // Along the line of sight to the first roof, crown or piece of ground, and which known enemy stands next to that line
  look(e) {
    const g = this.g, w = g.w, C = g.gfx?.fpv, A = w.air, S = w.map.size; let f, x0, y0, h0; if (C) { const [a, b] = this.cross(), M = C.matrixWorld.elements, h = tan(C.fov * PI / 360), r = a * h * C.aspect, u = b * h, v = [M[0] * r + M[4] * u - M[8], M[1] * r + M[5] * u - M[9], M[2] * r + M[6] * u - M[10]], l = hypot(...v); f = v.map(q => q / l); x0 = M[12]; h0 = M[13]; y0 = M[14]; } else { const c = cos(this.pitch); f = [cos(this.yaw) * c, sin(this.pitch), sin(this.yaw) * c]; x0 = e.x; y0 = e.y; h0 = e.h; }
    const top = (x, y) => A ? A.under(x, y) : w.map.hAt(x, y); let d = 0, D = 0; for (let s = 3; s < 900; s += s < 200 ? 1.5 : 3) { const x = x0 + f[0] * s, y = y0 + f[2] * s, z = h0 + f[1] * s; if (x < 1 || y < 1 || x > S - 1 || y > S - 1 || z > h0 + 60) break; if (z <= top(x, y)) { let a = d, b = s; for (let i = 0; i < 7; i++) { const q = (a + b) / 2; if (h0 + f[1] * q <= top(x0 + f[0] * q, y0 + f[2] * q)) b = q; else a = q; } D = b; break; } d = s; }
    let b = null, bs = 1; const F = w.foes[w.players[g.me]?.team ?? 0], put = (o, r, z) => { const x = o.x - x0, y = o.y - y0, u = z - h0, s = x * f[0] + y * f[2] + u * f[1]; if (s < 3 || D && s > D + 14) return; const m = hypot(x - f[0] * s, y - f[2] * s, u - f[1] * s) / (r + s * .011 / this.zoom); if (m < bs && w.knows(this.P.team, o)) { bs = m; b = o; } }; for (const o of F?.veh || []) if (!o.dead && !o.gone) put(o, (o.box?.[0] || 6) * .5, o.h + (o.box?.[2] || 2) * .5); for (const o of F?.sol || []) if (o.mode < 2 && o.state < 2) put(o, .9, o.h + .8); for (const o of F?.str || []) if (!o.gone && !o.def.under && !o.def.flat && o.seen?.[this.P.team] > 0) put(o, max(o.hx || 2, o.hy || 2), (o.z || 0) + 1.2);
    if (!D && !b) { this.aim = null; return; } const x = b && b.isStr ? b.x : D ? x0 + f[0] * D : b.x, y = b && b.isStr ? b.y : D ? y0 + f[2] * D : b.y; this.aim = { x, y, z: b ? b.isStr ? (b.z || 0) + 1.2 : b.h + (b.isVeh ? .9 : .8) : top(x, y), d: b ? hypot(b.x - x0, b.y - y0, b.h - h0 || 0) : D, e: b, bx: b ? b.x : x, by: b ? b.y : y };
  }
  // The row of weapons: [{ id, key, n, T, on, strike }]. Guns that reach the place in the crosshair with the time of flight, strikes that are ready. Asked for twice a second
  tools() {
    const w = this.w, g = this.g, a = this.aim, T = now(); if (this.TL && T - this.TT < 480) return this.TL; this.TT = T; const P = this.P, G = a && w.drones?.gunsFor ? w.drones.gunsFor(g.me, a.x, a.y) : [], L = GUNS.map((id, i) => { const q = id === 'all' ? G : G.filter(o => o.k === id); return { id, key: i + 1, n: q.length, T: q.length ? min(...q.map(o => o.T)) : 0 }; }), own = this.owned(); for (const o of L) if (o.id !== 'all') o.has = own[o.id] || o.n > 0; L[0].has = true;
    (CALLS[P.faction] || []).forEach((id, i) => { const n = w.air?.stock ? w.air.stock(g.me, id) : P.strikes?.[id] || 0; if (n > 0) L.push({ id, key: (i + 5) % 10, n, T: STRIKES[id].delay || 0, strike: 1, has: true }); }); this.TL = L.filter(o => o.has); if (!this.TL.some(o => o.id === this.tool)) this.tool = 'all'; return this.TL;
  }
  owned() { const T = now(); if (this.OW && T - this.OT < 3000) return this.OW; this.OT = T; const w = this.w, me = this.g.me, o = {}; for (const q of w.squads) if (!q.gone && q.pl === me && q.men.some(s => !s.state && s.role === 'mortar')) o.mortar = 1; for (const v of w.veh) if (v.pl === me && !v.dead) { if (v.kind === 'howitzer') o.gun = 1; if (v.kind === 'grad' || v.kind === 'katyusha' || v.kind === 'tos') o.rocket = 1; } return this.OW = o; }
  pick(o) { if (!o || !this.mine) return; this.tool = o.id; this.in.sound('ui_tab'); }
  // Left button: laser and guns, or the strike that was chosen
  fire(quiet = 0) {
    const g = this.g, a = this.aim, e = this.body(); if (!e || !this.mine) return; this.look(e); const A = this.aim || a; if (!A) { this.say('act.fly.sky', null, 'no'); this.in.sound('ui_deny'); return; } const o = this.tools().find(q => q.id === this.tool);
    if (o?.strike && !quiet) { const D = STRIKES[o.id], x = A.bx, y = A.by, r = this.w.build.strikeLegal(g.me, o.id, x, y); if (r && !r.ok) { const id = 'why.' + r.why; this.say(has(id) ? id : 'why.notyet', r, 'no'); this.in.sound('ui_deny'); return; } if (o.id === 'jdam') this.mark(A, 0); const c = cos(this.yaw), s = sin(this.yaw), l = D.ring ? 0 : (D.line || 0) / 2, S = this.w.map.size, at = v => +clamp(v, 3, S - 3).toFixed(2); g.send({ c: 'strike', kind: o.id, x: at(x - c * l), y: at(y - s * l), ...(l ? { x2: at(x + c * l), y2: at(y + s * l) } : {}) }); /* along the line of sight; a jet decides by itself between missiles and guns */ this.say('act.fly.called', { name: nameOfKind(o.id) }, 'ok'); this.in.sound('ui_confirm'); this.tool = 'all'; this.TT = 0; return; }
    this.mark(A, quiet ? 0 : 1); this.in.sound('ui_confirm');
  }
  mark(A, fire) { this.g.send({ c: 'scout', ids: [this.drone], m: 'mark', x: +A.x.toFixed(2), y: +A.y.toFixed(2), z: +A.z.toFixed(2), e: A.e?.id || 0, fire, ...(fire && this.tool !== 'all' && !STRIKES[this.tool] ? { w: this.tool } : {}) }); }
  boom1() { const e = this.body(); if (e && this.mine && now() - this.took > 450) { this.boom = 1; this.hit = { x: e.x, y: e.y }; this.g.send({ c: 'fpv', id: e.id, boom: 1 }); } }
  drop() { const e = this.body(); if (!e || !this.mine || this.kd !== 'recon') return; if (!e.b) { this.say('act.fly.nobomb', null, 'no'); this.in.sound('ui_deny'); return; } this.g.send({ c: 'scout', ids: [e.id], m: 'drop' }); }
  recall() { const e = this.body(); if (!e || !this.mine) return; if (this.kd === 'recon') this.g.send({ c: 'scout', ids: [e.id], m: 'home' }); else if (this.kd === 'fpv') { const q = this.w.byId.get(e.sq) || this.w.byId.get(e.op)?.sq; if (q) this.g.send({ c: 'drone', ids: [q.id], m: 'home' }); } else return; this.in.sound('ui_confirm'); }

  // --- mouse, keys, gamepad ---------------------------------------------------------------------------------------------------------------------------
  down(p, b) {
    if (this.out) return true; if (!this.in.locked && !this.nolock && this.mine && b === 0) { this.lock(); if (this.kd !== 'fpv') return true; } // the first click only catches the pointer
    if (!this.mine) return b === 0; const k = this.kd; if (b === 0) { if (k === 'recon') { if (this.loose) this.grab(); this.fire(); } else if (k === 'land') this.boom1(); else { if (this.loose) this.grab(); this.dive = true; } } else if (b === 2 && k === 'recon') { const e = this.body(); if (e?.lz) { this.g.send({ c: 'scout', ids: [e.id], m: 'unmark' }); this.in.sound('ui_click'); } else this.fire(1); } return true; // the right button ends every other tool, but nobody drops a drone by a slip of the finger
  }
  up() { this.dive = false; }
  wheel(st) { if (!this.mine) return true; if (this.kd === 'recon') { if (this.loose) this.grab(); this.zoom = clamp(this.zoom * 1.25 ** clamp(-st, -4, 4), 1, 8); } else if (this.kd === 'fpv') this.thr = clamp(this.thr - st * .08, .2, 1); return true; }
  thermal(next) { const L = ['white', 'black', 'green']; if (next && this.hot) this.pal = L[(L.indexOf(this.pal) + 1) % 3]; else this.hot = this.hot ? 0 : 1; this.in.sound('ui_tab'); }
  key(e, on) {
    if (!on) return false; const c = e.code, r = e.repeat; if (e.ctrlKey || e.metaKey || e.altKey) return false; if (c === 'Escape') return false;
    if (c === 'KeyT') { if (!r) this.thermal(e.shiftKey); return true; } if (c === 'KeyN') { if (!r) this.next(e.shiftKey ? -1 : 1); return true; } if (c === 'KeyH' || c === 'F1') { if (!r) this.help = this.help > now() ? 0 : Infinity; return true; } if (c === 'KeyR') { if (!r) this.recall(); return true; }
    if (/^(Space|KeyE|KeyC|KeyQ|KeyX)$/.test(c)) return this.kd !== 'land'; if (c === 'KeyG' || c === 'KeyF') { if (!r) { if (this.kd === 'recon') c === 'KeyG' ? this.drop() : this.fire(); else if (this.kd === 'land' && c === 'KeyF') this.boom1(); } return true; }
    const d = /^Digit(\d)$/.exec(c); if (d) { if (!r && this.kd === 'recon') this.pick(this.tools().find(o => o.key === +d[1])); return true; } if ((c === 'Equal' || c === 'NumpadAdd') && this.kd === 'recon') { this.wheel(-1); return true; } if ((c === 'Minus' || c === 'NumpadSubtract') && this.kd === 'recon') { this.wheel(1); return true; } return false;
  }
  buttons(P) {
    const H = P.hit, D = P.down, k = this.kd; if (H.has('b')) { this.done(); return; } if (H.has('start')) this.help = this.help > now() ? 0 : Infinity; if (H.has('y')) this.thermal(D.has('lt') && k !== 'recon'); if (H.has('left')) this.next(-1); if (H.has('right')) this.next(1); if (H.has('back')) this.recall(); this.dive1 = false; if (!this.mine || this.out) return;
    if (k === 'recon') { if (H.has('a')) this.fire(); if (H.has('x')) this.drop(); if (D.has('up')) this.zoom = clamp(this.zoom * 1.035, 1, 8); if (D.has('down')) this.zoom = clamp(this.zoom / 1.035, 1, 8); if (H.has('lb') || H.has('rb')) { const L = this.tools(), i = L.findIndex(o => o.id === this.tool); this.pick(L[(i + (H.has('rb') ? 1 : -1) + L.length) % L.length]); } } else if (k === 'land') { if (H.has('a')) this.boom1(); } else this.dive1 = D.has('a');
  }

  onEvents(ev) {
    const me = this.g.me, id = this.drone; for (const v of ev) {
      if (v.t === 'drone' && v.id === id) { if (v.k === 'hit' || v.k === 'down' || v.k === 'lost' || v.k === 'dud' || v.k === 'net') { this.hit = { x: v.x, y: v.y }; if (v.k === 'hit') this.boom = 1; } else if (v.k === 'low') this.say('act.fly.dead', null, 'no'); else if (v.k === 'drop') { this.say('act.fly.drop', null, 'ok'); this.in.pad?.rumble(.3, 90); } else if (v.k === 'land') this.quit = 1; }
      else if (v.t === 'pdive' && v.id === id) this.hit = { x: v.x, y: v.y }; else if (v.t === 'rc' && v.id === id && v.k === 'near') this.say('act.fly.near', null, 'ok'); else if (v.t === 'lase' && v.id === id) { if (v.k === 'on') { this.guns = v.n ? { n: v.n, T: v.T, t: now() } : null; this.say(v.n ? v.n === 1 ? 'act.fly.shells1' : 'act.fly.shells' : 'act.fly.laser', { n: v.n, s: Math.round(v.T || 0) }, 'ok'); } else { this.guns = null; this.say('act.fly.laser0'); } }
      else if (v.t === 'note' && v.pl === me && (v.k === 'nogun' || v.k === 'nobomb')) this.say(v.k === 'nogun' ? 'act.fly.noguns' : 'act.fly.nobomb', null, 'no');
    } if (this.kd === 'wing' || this.kd === 'land') { const e = this.w.byId.get(id); if (e && !e.gone) this.hit = this.boom ? this.hit : { x: e.x, y: e.y }; else this.boom = 1; }
  }
};
