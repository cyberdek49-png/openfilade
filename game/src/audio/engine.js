// The sound engine: turns the events of the world into sound for a camera that looks down on the battle. It only reads the game.
//
//   const audio = new Audio();                      works before any match: menus, music. Sound starts with the first click or key (browsers demand that).
//   audio.applySettings(settings)                   the Settings object of src/ui/settings.js; follows every change by itself
//   audio.ui('ui_click')                            interface sound
//   audio.music('menu')                             menu | desk | loading | win | loss | null (fades out)
//   audio.test('voice')                             short example of one volume bar, for the settings page
//   await audio.load(w, (done, all) => ...)         decodes what this battle needs, the rest follows in the background
//   audio.attach(game)                              game = { w, me, cam | gfx.view, speed, paused, on, emit }
//   w.step(); audio.tick(w.ev, w)                   after EVERY step of the world (also when several run in one picture)
//   audio.update(dt)                                once per picture, seconds since the last one
//   audio.select(units)                             the player selected something: short answer on the radio (done by itself when the game emits 'select')
//   audio.say('no_supply', { x, y })                a line of the headquarters or a unit, keys of docs/design/voice-script.md
//   audio.at('expl_mortar', x, y, z, { db, rate })  any sound at a place;   events may also carry snd: 'id' with x, y
//   audio.leave()                                   end of the match, back to the menu
// Out: game.emit('subtitle', { text, key, side, kind: 'hq' | 'report' | 'ack' | 'shout', bad, dur, x, y }) for every spoken line (or audio.onSay = line => ...).
//
// The listener hangs above the middle of the picture, higher the further the view is zoomed out. So a close view is near, detailed and wide, a far one distant, dull and calm; heavy guns still roll in from everywhere.
// Sound travels at 343 m/s: an explosion far away or seen from high up is heard after its flash.
import { SOUNDS, FIRE, WHISTLE, IMPACT, BREAK, WOODEN, ONLY, BED, DISTANT, CORE, RARE, STAND, ENGINE, STRIKE, hitFor, POPS, turretUp } from './map.js';
import { Bank } from './bank.js';
import { Mixer, level } from './mixer.js';
import { Loops } from './loops.js';
import { Voices } from './voices.js';
import { Music } from './music.js';
import { WEAPONS } from '../sim/data/weapons.js';
import { STATICS } from '../sim/statics.js';

const DT = .05, RAD = Math.PI / 180, AIR = 343, clamp = (v, a, b) => v < a ? a : v > b ? b : v, dB = v => 10 ** (v / 20), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const AHEAD = .14; // seconds a sound gets its strip before it starts; more when pictures take longer than that (this.ahead), so a slow machine hears every shot too
const BEHIND = .055; // a tick is played this long after it was computed: hides uneven frames, and the picture (which glides from the last tick to this one) is just as late
const QUIET = -55; // LUFS at the ear below which nothing is played
const TREBLE = { boom: 1, gun: 1, hit: 1, foley: 1, loop: .8 }, WIDE = { boom: 1, gun: .85, hit: .7, foley: .6, loop: .8 }, ASIDE = { boom: .6 }; // by kind of sound: treble, width of the stereo picture close by (it narrows with the distance), how far it moves to the side (a blast fills the room)
const FARGUN = 230; // metres from which a weapon is heard through its recording from far away
const FADE = { boom: 7, gun: 45, hit: 50, foley: 40 }; // dB per second a sound loses in importance after its start
const NO = new Map(Object.keys(WEAPONS).map((k, i) => [k, i])); // weapon -> number, for quick keys
const UIGAP = { ui_hover: .05, ui_ping: .45, ui_alert: .3, ui_ready: .4, ui_deny: .12, supply_in: .5 }; // the same interface sound not again within ... seconds (some are asked for by two modules)
export const MIDDLE = { master: 100, sfx: 90, voice: 80, music: 55, amb: 70, ui: 60 }; // position of the volume bars that sounds as mixed (the defaults of the settings; master 100 = full level)

export class Audio {
  constructor(game = null, { base = 'assets/audio/', ctx = null, rnd = Math.random, echo } = {}) {
    this.rnd = rnd; this.bank = new Bank(null, base, rnd); this.ahead = AHEAD; this.seen = 0; this.ctx = null; this.mix = null; this.game = null; this.w = null; this.echo_ = echo; this.offline = !!ctx; this.levels = { master: 1, sfx: 1, voice: 1, music: 1, amb: 1, ui: 1 }; this.lagOn = true; this.muteAway = true; this.onSay = null; this.faults = new Map();
    this.ear = { x: 0, y: 0, z: 0, span: 90, W: 160, sa: Math.SQRT1_2, ca: Math.SQRT1_2, half: 80, h2: 1, low2: 1, far: 0, width: .7, near: 0, under: false, dust: 0 }; this.q = { D: 0, db: 0, pan: 0, lp: 20000, send: 0, u: 0, w: 1 }; this.speed = 1; this.paused = false; this.hidden = false; this.stats = { cpu: 0, worst: 0, events: 0, most: 0 };
    this.loops = new Loops(this); this.voices = new Voices(this); this.tune = new Music(this); this.known = new Set(); this.clear(); this.uiT = {};
    if (ctx) this.start(ctx); else { this.arm(); setTimeout(() => this.bank.load(Object.values(SOUNDS).filter(d => d.ui).map(d => d.id)), 50); } if (game) this.attach(game); // menus need their clicks at once
  }
  clear() { this.wait = []; this.late = []; this.cost = 0; this.guns = new Map(); this.times = {}; this.last = new Map(); this.fly = new Map(); this.fell = new Set(); this.counted = new Map(); this.ev = null; this.tt = 0; this.stat = 0; this.war = 0; this.near = 0; this.loud = -60; this.loudT = 0; this.inFrame = 0; this.wreckT = []; this.over = false; this.known.clear(); this.scoutT = 0; this.bank.soft = false; }

  // --- start, settings, coming and going -------------------------------------------------------------------------------
  // Browsers allow sound only after a click or key. The listeners stay: some phones stop the sound after a call and need another touch.
  arm() { const D = globalThis.document; if (!D) return; const go = () => { if (!this.ctx) this.start(); else if (this.ctx.state !== 'running' && !this.hidden) this.ctx.resume?.().catch?.(() => {}); }; for (const t of ['pointerdown', 'keydown', 'touchend']) globalThis.addEventListener(t, go, { capture: true, passive: true }); D.addEventListener('visibilitychange', () => this.away(D.hidden)); }
  start(ctx) {
    if (this.mix || this.dead) return; const C = globalThis.AudioContext || globalThis.webkitAudioContext; try { try { this.ctx = ctx || new C({ latencyHint: 'interactive', sampleRate: 48000 }); } catch { this.ctx = new C(); } } catch (e) { this.dead = true; console.warn('[audio] no sound on this device: ' + e.message); return; }
    this.mix = new Mixer(this.ctx); this.bank.ctx = this.ctx; this.bank.fs = this.ctx.sampleRate; this.echoReady = this.echo_ === false ? null : this.bank.echoes((k, b, g) => this.mix.echo(k, b, g)); this.mix.volumes(this.levels, .001); if (this.ctx.state === 'suspended' && !this.offline) this.ctx.resume?.().catch?.(() => {}); if (this.paused) this.mix.gate(false); this.tune.wake(); this.onStart?.();
    if (!this.offline) setInterval(() => { if (!this.game) this.update(.1); }, 100); // menus have no frame loop that calls update()
  }
  get ready() { return !!this.mix && this.ctx.state === 'running'; }
  // Another tab: fade out, then stop the sound card. Coming back: what should have sounded meanwhile is dropped.
  away(hid) { if (!this.ctx || this.offline) return; if (hid && !this.muteAway) return; this.hidden = hid; clearTimeout(this.awayT); if (hid) { this.mix.volumes({ master: 0 }, .05); this.awayT = setTimeout(() => this.ctx.suspend?.(), 300); } else { this.ctx.resume?.().catch?.(() => {}); this.wait.length = 0; this.late.length = 0; this.guns.clear(); this.tt = 0; this.mix.volumes({ master: this.levels.master }, .12); } }
  // Volumes as factors (1 = as mixed) or the settings object / table with bars 0..100
  volumes(v) { Object.assign(this.levels, v); if (this.hidden) v = { ...v, master: 0 }; this.mix?.volumes(v); }
  applySettings(S) { const get = k => S.get ? S.get(k) : S[k], f = k => { const v = get(k); return v === undefined ? this.levels[k] : clamp(v / MIDDLE[k], 0, 2) ** 1.6; }, all = () => { const v = {}; for (const k in MIDDLE) v[k] = f(k); this.volumes(v); this.lagOn = get('soundlag') !== false; this.muteAway = get('muteaway') !== false; this.tune.quiet(!!get('battlemusic')); }; all(); if (S.on && this.setSub !== S) { this.setSub = S; S.on(() => all()); } }

  // What a battle needs. w = World, or { sides: ['west', 'east'], theme, time, towns, rivers }. first: decoded while it loads, most important first; later: in quiet moments; everything in RARE only when the unit or weapon turns up.
  needs(w) {
    const m = w.map || w, sides = new Set(w.sides || (w.players || []).map(p => p.faction || p.side?.id || p.side)); if (!sides.size) ['west', 'east', 'rebel'].forEach(s => sides.add(s)); const ok = id => !ONLY[id] || ONLY[id].some(s => sides.has(s)), base = BED[m.theme || 'summer'] || 'amb_field';
    const first = [base, 'amb_battle_far', ...CORE.filter(ok)], has = new Set(first), later = Object.values(SOUNDS).filter(d => !has.has(d.id) && !RARE.has(d.id) && ok(d.id) && (d.cat !== 'amb' || (d.id === 'amb_night' ? m.time === 'dusk' : d.id === 'amb_river' ? m.rivers === undefined || m.rivers.length : d.id === 'amb_town' ? m.towns === undefined || m.towns.length : d.id === 'amb_forest' && m.theme !== 'desert'))).map(d => d.id);
    return { first, later, sides: [...sides] };
  }
  async load(w, onProgress) {
    const B = this.bank, N = this.needs(w), guns = ['m4', 'ak74', 'akm', 'm240', 'pkm', 'm249', 'carbine', 'm2', 'dshk'].filter(k => N.first.includes(FIRE[WEAPONS[k].snd]?.id)), all = N.first.length + guns.length + 1; let n = 0; this.loaded = w; B.soft = !!this.game && !this.offline; await B.load(N.first, k => onProgress?.(n = k, all));
    for (const k of guns) { this.layout(WEAPONS[k]); onProgress?.(++n, all); await new Promise(r => setTimeout(r)); } const me = w.players?.[this.game?.me ?? w.me ?? 0]; const talk = this.voices.preload(w.voice || me?.faction || N.sides[0]); if (w.sol || w.veh) this.scout(w); onProgress?.(all, all); B.soft = !this.offline; this.rest = Promise.all([talk, B.load(N.later), this.echoReady]); return this; // nobody waits for voices: they come ready while the battle begins
  }
  // Sounds of units and weapons that have turned up are decoded before they are needed the first time
  scout(w) {
    const B = this.bank, S = this.known, fresh = k => k && !S.has(k) && S.add(k), arm = id => { if (!fresh(id)) return; const W = WEAPONS[id], F = W && (FIRE.w[id] || FIRE[W.snd]); if (F) { B.want(F.id); if (DISTANT[F.id]) B.want(DISTANT[F.id][0]); } if (W?.blast) { B.want(hitFor(id, W.blast[2])[0]); if (WHISTLE[id]) B.want('shell_incoming'); } };
    for (const v of w.veh || []) if (fresh(v.kind)) { const E = v.kind in ENGINE.k ? ENGINE.k[v.kind] : ENGINE[v.def?.cls2 || v.cls], H = ENGINE.heli[v.kind]; for (const k of H ? [H[0], 'flare_pop', 'rope_throw'] : E ? [E.idle, E.move, E.trk && 'tracks', 'turret_loop'] : []) if (k) B.want(k); for (const g of v.def?.guns || []) arm(g[0]?.id || g[0] || g.W?.id); B.want('expl_cookoff'); if (v.kind === 'digger') B.want('hydraulics'); }
    for (const s of w.sol || []) if (!s.state) for (const g of s.w || []) arm(g.W?.id || g); for (const s of w.str || []) if (fresh(s.kind)) for (const g of [s.gun, ...(s.guns || [])]) arm(g?.W?.id); for (const p of w.air?.planes || []) if (fresh(p.kind)) for (const k of p.small ? ['drone_buzz', 'oneway_loop', 'expl_bomb'] : ['jet_loop', 'jet_flyby', 'expl_airburst']) B.want(k); if (w.drones?.list?.length && fresh('drones')) { B.want('drone_buzz'); arm('fpv'); }
  }
  attach(game) { this.leave(true); this.bank.soft = !this.offline; this.game = game; this.w = game.w; if (game.on && game !== this.sub) { this.sub = game; game.on('tick', ev => this.tick(ev?.length !== undefined ? ev : game.w.ev, game.w)); game.on('select', sel => { if (this.game === game) this.select(sel); }); } if (game.settings?.get) this.applySettings(game.settings); this.ev = this.w.ev; if (this.loaded !== game.w && !this.offline) this.load(game.w); this.voices.begin(); if (!this.offline && this.voices.live) this.voices.preload(this.voices.set); this.listen(); }
  leave(quiet) { this.mix?.hush(); this.loops.stop(); this.voices.stop(); this.leaving = true; if (!quiet) this.tune.play(null); this.leaving = false; const soft = this.bank.soft; this.clear(); this.bank.soft = soft && quiet; this.game = this.w = null; if (!quiet) this.sub = this.loaded = null; /* nothing of the battle stays */ this.speed = 1; if (this.paused) { this.paused = false; this.mix?.gate(true); } }

  // --- the ear ------------------------------------------------------------------------------------------------------------
  listen() {
    const g = this.game, c = g?.cam, v = g?.gfx?.view, L = this.ear; if (!c && !v) return; const span = c?.span ?? v.span ?? 90, yaw = (c?.yaw ?? v.yaw ?? 45) * RAD, w = c?.w || g.gfx?.w || 16, h = c?.hpx || g.gfx?.h || 9; L.x = c?.x ?? v.x; L.y = c?.y ?? v.z; L.z = c?.h ?? v?.y ?? 0; L.span = span; L.W = span * w / h; L.sa = Math.sin(yaw); L.ca = Math.cos(yaw); L.half = L.W / 2; L.under = !!g.under;
    const d = g.mode?.k === 'fpv' ? g.mode.body?.() : g.mode?.ear?.(); L.own = 0; if (d) { L.own = d.id; L.x = d.x; L.y = d.y; L.z = d.h; L.W = 46; L.half = 23; L.sa = -Math.sin(d.dir); L.ca = -Math.cos(d.dir); L.under = false; } // whoever flies a drone himself hears the battle from the drone, left and right as it looks
    L.h2 = (L.W * .45) ** 2; L.low2 = L.W * L.W; L.far = 25 + .6 * L.W + .0045 * L.W * L.W; if (d) { L.h2 = Math.max(9, d.alt || 0) ** 2; L.far = 4; } L.width = .75 - .27 * smooth(40, 400, L.W); L.near = 1 - smooth(40, 130, L.W); // measured: see the mix reference in docs/design/audio-bible.md
  }
  // How a sound arrives from a place: q = { D: distance, db: loss, pan, lp: treble limit, send: echo, w: width of its stereo picture }
  space(d, x, y, z = 0) {
    const L = this.ear, q = this.q, dx = x - L.x, dy = y - L.y, r2 = dx * dx + dy * dy, up = z - L.z, D = Math.sqrt(r2 + L.h2 + (up > 15 ? up * up * .25 : 0)), u = (dx * L.sa - dy * L.ca) / L.half, far = Math.sqrt(r2 + L.low2) / 120, big = d.cat === 'boom'; q.D = D; q.u = u; const ref = big ? d.ref * .8 : d.ref; q.db = D > ref ? -20 * d.roll * Math.log10(D / ref) : 0; if (big && D > 100) q.db -= (D - 100) / 130;
    q.pan = clamp(u / (1 + .6 * Math.abs(u)), -1, 1) * L.width * (ASIDE[d.cat] || 1); q.lp = 21000 / (1 + Math.pow(far, 1.25)) * (TREBLE[d.cat] || 1); q.send = big ? Math.min(.45, .14 + D / 1200) : Math.min(.5, .15 + D / 800); q.w = (WIDE[d.cat] || .7) * (1 - .7 * smooth(50, 420, D)); if (L.dust > .02 && D > 40) { q.lp *= 1 - .45 * L.dust; q.db -= 3 * L.dust; } return q; // a sandstorm swallows what is not close by
  }
  // Sound needs its time: 343 m/s. But what happens in the middle of the picture is heard at once, however high the camera stands: only the way it is further off than that takes time. At 60 m of picture height the edge comes .03 s later, a blast 340 m away .7 s
  lag(x, y, z = 0) { if (!this.lagOn) return 0; const L = this.ear, dx = x - L.x, dy = y - L.y; return Math.min(2.5, (Math.sqrt(dx * dx + dy * dy + L.far * L.far + z * z * .25) - L.far) / AIR) / this.speed; }
  get team() { const g = this.game, P = g?.w?.players?.[g.me]; return P && g.live !== false ? P.team : -1; }
  sees(x, y) { const t = this.team; return t < 0 || !this.w?.visible || this.w.visible(t, x, y); }
  // Closed places with an echo of their own: tunnels (the man in it knows), halls inside a mountain (the map knows)
  inside(x, y, z, who) { if (who && who.mode === 4) return 'tunnel'; const m = this.w?.map, h = m?.roofAt ? m.roofAt(x, y) : 0; return h > 0 && z < m.hAt(x, y) + h ? 'hall' : ''; }

  // --- single sounds --------------------------------------------------------------------------------------------------------
  // A sound at a place. o: t audio time it happens (without travel time), db, rate, dull 0..1 (treble), lp limit in Hz, prio, as = another sound whose loudness and reach it borrows, bus, room, now = without travel time, v = fixed recording
  at(id, x, y, z = 0, o = {}) {
    const d = SOUNDS[id]; if (!d || !this.mix || this.hidden) return null; const as = o.as || d, q = this.space(as, x, y, z), seen = this.sees(x, y); if (!seen && !d.fog) return null; let db = (o.db || 0) - (seen ? 0 : 2.5), dull = (o.dull || 1) * (seen ? 1 : .6); const room = o.room ?? this.inside(x, y, z, o.who); if (room === 'tunnel' !== this.ear.under) { db -= 12; dull *= .05; } if (as.L + db + q.db < QUIET) return null; // through the ground only a dull thud gets
    const it = { id, d, as, x, y, z, db, rate: o.rate || 1, dull, lp: o.lp || 0, prio: o.prio || 0, bus: o.bus || d.bus, cat: o.cat || d.cat, room, v: o.v || null, shape: o.shape || null, env: null, t: (o.t ?? this.mix.now) + (o.now ? 0 : this.lag(x, y, z)), s: null, end: 0 }; if (!this.bank.has(id)) this.bank.want(id, 2); if (it.t > this.mix.now + this.ahead) this.push(it); else this.fire(it); return it;
  }
  // Starts it: place, loudness and filter come from where the camera is now. A recording that is still being decoded may come up to 0.3 s late.
  fire(it) {
    const now = this.mix.now, e = this.bank.get(it.id); if (!e) { const m = this.bank.m.get(it.id); if (m && !m.gone && !it.late) { it.late = 1; m.p.then(r => { if (r && this.w && this.mix.now < it.t + .3) this.fire(it); }); } return; } if (it.t < now - (it.late ? .3 : .12)) return;
    const { d, as } = it, q = this.space(as, it.x, it.y, it.z), lev = as.L + it.db + q.db; if (lev < QUIET || !this.room(it.id, it.t, d.lim)) return; const s = this.mix.take(it.cat, lev + d.prio + it.prio); if (!s) return; const v = it.v || this.bank.pick(e), rate = it.rate * (it.v ? 1 : 1 + (this.rnd() * 2 - 1) * d.kin); it.k = v.k; it.g = v.g * dB(as.L - d.L + it.db + (it.v ? 0 : this.rnd() * 2 - 1));
    this.put(s, it, q, it.g); const n = s.play(v.b, it.t, { rate, at: v.lead, env: !!it.shape }); if (it.shape) { const [h, tc, to] = it.shape, G = it.env = n.env.gain; G.setValueAtTime(1, it.t); if (to < 1) G.setTargetAtTime(to, it.t + h / this.speed, tc / this.speed); } s.id = it.id; s.from = it.t + .2; s.fade = FADE[it.cat] || 20; s.own = it; it.s = s; it.end = s.end; it.gone = () => { it.s = null; };
    if (it.cat === 'boom' && lev > -22) { const k = Math.min(6, (lev + 22) * .6), t = it.t; this.mix.duck('guns', k * .6, .12, .7, t); this.mix.duck('loops', k * .9, .15, .9, t); this.mix.duck('near', k, .15, .8, t); this.mix.duck('amb', k * 1.3, .3, 1.4, t); this.mix.duck('music', k, .2, 1.2, t); }
  }
  // Puts a sound (o: lp, dull, k = width of its recording, room) on a strip as it arrives from its place
  put(s, o, q, gain) { const two = o.k !== undefined; s.set(this.mix.bus[o.bus], gain * dB(q.db) * level(o.k, q.w, q.pan), q.pan, o.lp || q.lp * o.dull, (o.room ? .8 : q.send) * (two ? 1 : Math.SQRT1_2), two ? q.w : 1, o.room); }
  // At most `lim` starts of one sound within a tenth of a second
  room(id, t, lim) { const r = this.times[id] ||= { a: new Float64Array(8).fill(-9), i: 0 }; let n = 0; for (let i = 0; i < 8; i++) if (Math.abs(r.a[i] - t) < .1) n++; if (n >= Math.min(8, Math.max(1, Math.round(lim / (this.speed > 1 ? 1.5 : 1))))) return false; r.a[r.i] = t; r.i = r.i + 1 & 7; return true; }
  // Waiting sounds, the next one on top (binary heap)
  push(it) { const H = this.wait; let i = H.length; H.push(it); while (i) { const p = i - 1 >> 1; if (H[p].t <= it.t) break; H[i] = H[p]; i = p; } H[i] = it; }
  pop() { const H = this.wait, top = H[0], it = H.pop(), n = H.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && H[c + 1].t < H[c].t) c++; if (H[c].t >= it.t) break; H[i] = H[c]; i = c; } H[i] = it; } return top; }

  // --- shots -----------------------------------------------------------------------------------------------------------------
  shot(src, W, x, y, z, T, n = 1) {
    const F = FIRE.w[W.id] || FIRE[W.snd]; if (!F || F.once) return; const d = SOUNDS[F.id], q = this.space(d, x, y, z), D = q.D; if (d.L + (F.db || 0) + q.db < QUIET + 3) return; if (F.a && src > 0) { this.auto(src, W, F, x, y, z, T, n); return; }
    if (F.gap) { const k = src + F.id, l = this.last.get(k); if (l && T - l < F.gap / this.speed) return; this.last.set(k, T); if (this.last.size > 400) this.last.clear(); } const o = { t: T + this.rnd() * DT / this.speed, db: F.db || 0, rate: F.rate || 1, who: this.w.byId?.get(src) }, far = this.remote(F, D, .5); if (d.cat === 'boom') { this.blast(F.id, x, y, z, o); return; }
    if (!far) { this.at(F.id, x, y, z, o); return; } const k = smooth(FARGUN * .6, FARGUN * 1.5, D); if (k < .97) this.at(F.id, x, y, z, { ...o, db: o.db + 10 * Math.log10(1 - k) }); if (k > .03) this.at(far[0], x, y, z, { ...o, as: d, db: o.db + far[1] + 10 * Math.log10(k), rate: o.rate * far[2], dull: 2 }); // near and distant recording cross over
  }
  // The recording from far away, if the weapon has one and it is far enough
  remote(F, D, k = 1) { const f = DISTANT[F.id]; return f && D > FARGUN * k && this.bank.has(f[0]) ? f : null; }
  // Automatic fire: a burst is one source, a row of single recorded shots at the exact rate of fire, however unevenly the ticks fall. The gun says how many shots are left; when it does not, the burst goes on as long as shots keep coming.
  auto(src, W, F, x, y, z, T, n) {
    const key = src * 128 + NO.get(W.id), tick = this.w.tick, sim = tick * DT, P = 60 / W.rpm; let g = this.guns.get(key);
    if (g && !g.done && (g.tick === tick || sim <= g.sim + g.n * P + DT * 1.5)) { g.n += n; if (g.first === tick && g.plan) g.plan += n; g.tick = tick; return; } if (g) g.done = true; const left = this.left(src, W), who = this.w.byId?.get(src), room = this.inside(x, y, z, who);
    g = { key, W, F, d: SOUNDS[F.id], as: SOUNDS[F.id], x, y, z, sim, first: tick, tick, n, plan: left < 0 ? 0 : left + n, P, t: T + this.rnd() * DT / this.speed + this.lag(x, y, z), s: null, done: false, seen: this.sees(x, y), m: 0, i0: 0, k_: 0, src: null, tail: null, A: null, lp: 0, dull: 1, bus: 'guns', room, gone() { this.s = null; } }; this.guns.set(key, g); this.late.push(g);
  }
  left(src, W) { const s = this.w.byId?.get(src); if (!s) return -1; if (s.w && s.burst !== undefined) return s.burst; if (s.guns) for (const g of s.guns) if ((g.W?.id || g.w || g.id) === W.id) return s.fly || W.air ? g.bl ?? -1 : g.burst ?? g.bl ?? -1; if (s.aa?.W?.id === W.id) return s.aa.bl ?? -1; return -1; } // helicopters and anti-air guns count in bl
  layout(W, far) { const F = FIRE.w[W.id] || FIRE[W.snd]; return this.bank.burst(far ? far[0] : F.id, W.rpm, (F.rate || 1) * (far ? far[2] : 1), W.rpm > 1500 ? 40 : clamp(W.burst[1] + 3, 7, 17)); }
  // Bursts wait in `late` until just before they are heard; by then most of them are complete
  bursts(now) {
    const sp = this.speed; let n = 0; for (const g of this.late) { if (g.t < now + this.ahead) this.open(g, now); else this.late[n++] = g; } this.late.length = n;
    for (const [k, g] of this.guns) { if (!g.done || g.t >= now + this.ahead) continue; if (g.s) this.cut(g, now, Math.round(g.n / sp)); this.guns.delete(k); }
  }
  open(g, now) {
    if (g.t < now - .15) return; const { d, F, W } = g, sp = this.speed, q = this.space(d, g.x, g.y, g.z), hid = g.room === 'tunnel' !== this.ear.under, dense = clamp(W.rpm * .4 / 60, 1, 5), shots = g.plan ? Math.max(g.n, g.plan) : g.done ? g.n : 0, m = shots ? Math.max(1, Math.round(shots / sp)) : 0; g.dull = (g.seen ? 1 : .6) * (hid ? .05 : 1);
    const db = (F.db || 0) - (g.seen ? 0 : 2.5) - (hid ? 12 : 0) - (sp > 1 ? 2 : 0) - (m === 1 ? 0 : 5.5 * Math.log10(Math.min(dense, m || 5))), lev = d.L + db + q.db; if (lev < QUIET + 3) return; // several shots within 0.4 s add up: a machine gun is louder than a rifle, but not by as much as the sum
    if (m === 1) { this.fire({ id: F.id, d, as: d, x: g.x, y: g.y, z: g.z, db, rate: F.rate || 1, dull: g.dull, lp: 0, prio: 0, bus: d.bus, cat: d.cat, room: g.room, v: null, t: g.t, s: null, end: 0 }); return; }
    const far = this.remote(F, q.D), A = this.layout(W, far) || far && this.layout(W); if (!A) { this.singles(g, m || clamp(W.burst?.[0] || 4, 3, 7), db); return; } const s = this.room(F.id, g.t, d.lim) ? this.mix.take('gun', lev + d.prio + 2) : null; if (!s) { this.join(F.id, q.pan); return; } if (far) g.dull *= 2; let k = Math.floor(this.rnd() * A.v.length); if (k === A.last) k = (k + 1) % A.v.length; A.last = k;
    const i0 = Math.floor(this.rnd() * A.N); g.k = A.k; g.g = A.g * dB(db + (far ? far[1] + d.L - SOUNDS[far[0]].L : 0) + this.rnd() * 1.6 - .8); this.put(s, g, q, g.g); g.src = s.play(A.v[k], g.t, { at: i0 * A.P, loop: [0, A.N * A.P], env: true }); s.id = F.id; s.from = 1e9; s.fade = FADE.gun; s.own = g; g.s = s; g.A = A; g.k_ = k; g.i0 = i0; g.m = 0; if (m) this.cut(g, now, m); // every burst starts at another shot of the row
  }
  // The row of this weapon is still being laid out (its first moments in a battle): its shots are played one by one
  singles(g, n, db) { const { d, F } = g; for (let i = 0; i < n; i++) this.push({ id: F.id, d, as: d, x: g.x, y: g.y, z: g.z, db, rate: F.rate || 1, dull: g.dull, lp: 0, prio: 0, bus: d.bus, cat: d.cat, room: g.room, v: null, t: g.t + i * g.P, s: null, end: 0 }); }
  // Ends a burst after n shots: the row fades within 6 ms just before the next shot would come, the echo of the last one takes over. May be called again when the gunner stopped earlier than planned.
  cut(g, now, n) {
    const { A, s } = g, m = Math.max(1, n, Math.ceil((now + .012 - g.t) / A.P)); if (g.m && m >= g.m || s.dying) return; const T = g.t + m * A.P, X = .006, e = g.src.env.gain; e.cancelScheduledValues(0); e.setValueAtTime(1, T - X); e.linearRampToValueAtTime(0, T); g.src.stop(T + .002); if (g.tail) { const y = g.tail.env.gain; y.cancelScheduledValues(0); y.setValueAtTime(0, now); g.tail = null; }
    const h = A.seq[g.k_][(g.i0 + m - 1) % A.N], v = A.e.v[h.i], at = v.lead + (A.P - X) * h.r; s.end = T + .01; s.from = T; g.m = m; if (at < v.dur - .03) { const u = g.tail = s.play(v.b, T - X, { rate: h.r, at, env: true }), y = u.env.gain; y.value = 0; y.setValueAtTime(0, T - X); y.linearRampToValueAtTime(v.g / A.g * h.g, T); }
  }
  // No strip left for a burst: a similar gun that plays already gets a little louder instead (two guns are 3 dB louder than one)
  join(id, pan) { let b = null, bd = .5; const now = this.mix.now; for (const s of this.mix.strips) if (s.id === id && s.cat === 'gun' && !s.dying && s.end > now + .05) { const k = Math.abs(s.vp - pan); if (k < bd) { bd = k; b = s; } } if (b && b.boost < 1.6) { b.boost *= 1.12; b.glide(b.gain, b.vp, b.vl, undefined, .02); } }

  // A bullet that passes the middle of a close view cracks
  crack(e, T) {
    const L = this.ear; if (L.W > 130) return; const dx = e.ex - e.x, dy = e.ey - e.y, len = Math.hypot(dx, dy); if (len < 30) return; const p = ((L.x - e.x) * dx + (L.y - e.y) * dy) / (len * len), R = L.W * .2 + 3; if (p < 0 || p > 1.03 || p * len < 24) return; const x = e.x + dx * p, y = e.y + dy * p, q = Math.hypot(x - L.x, y - L.y); if (q > R || this.rnd() > .6) return; this.at('bullet_snap', x, y, e.z, { t: T + (p * len / 850 + this.rnd() * DT) / this.speed, db: -7 * q / R });
  }
  impact(e, T) {
    const I = IMPACT[e.k]; if (!I) return; const id = I[4] && this.bank.has(I[4]) ? I[4] : I[0], d = SOUNDS[id]; if (d.L + I[1] + this.space(d, e.ex, e.ey, e.ez).db < -51) return; const len = Math.hypot(e.ex - e.x, e.ey - e.y), t = T + (len / 800 + this.rnd() * DT) / this.speed; this.at(id, e.ex, e.ey, e.ez, { t, db: id === I[0] ? I[1] : 0, rate: id === I[0] ? I[2] : 1 }); if (e.tr && e.k === 'ground' && this.ear.W < 90 && this.rnd() < .2 && this.bank.has('tracer_burn')) this.at('tracer_burn', e.ex, e.ey, 0, { t: t + .02 }); if (this.rnd() < I[3] && T - (this.last.get('ric') || -9) > .8) { this.last.set('ric', T); this.at('ricochet', e.ex, e.ey, e.ez, { t: t + .015, rate: .92 + this.rnd() * .2 }); }
  }
  // Falling shell: the whistle ends when the bang is heard. The ballistic missile falls silent two seconds earlier: that is the most frightening moment.
  whistle(e, T) { const k = WHISTLE[e.w], E = this.bank.get('shell_incoming'); if (!k || !E || !e.T) return; const v = this.bank.pick(E), end = T + e.T / this.speed + this.lag(e.tx, e.ty) - (e.w === 'scud' ? 2.1 / this.speed : 0), t = end - (v.dur - v.lead) / k[0]; if (t < this.mix.now - .02) return; const it = this.at('shell_incoming', e.tx, e.ty, 0, { t, now: 1, rate: k[0], db: k[1], v }); if (it) { it.stop = end; this.fly.set(e.id, it); if (this.fly.size > 200) this.fly.delete(this.fly.keys().next().value); } }

  // --- explosions ---------------------------------------------------------------------------------------------------------------
  // Near: the blast itself, wide and full. From about 140 m on the recording of a distant one takes over, narrow and dark; heavy blasts have some of that long rumble close by too, it carries their weight for 3-5 s.
  // shape = [seconds at full level, time constant, level it falls to]: a bang shorter than its recording. Returns what it started
  blast(id, x, y, z, { t = this.mix.now, db = 0, rate = 1, dull = 1, prio = 0, who, shape } = {}) {
    const d = SOUNDS[id], D = this.space(d, x, y, z).D, roll = d.far === undefined ? 0 : smooth(140, 520, D), heavy = d.far > -7, L = [this.at(id, x, y, z, { t, db: db - roll * 7, rate, dull: dull * (1 - roll * .35), prio, who, shape })];
    if (roll > .05 || heavy) L.push(this.at('expl_far', x, y, z, { t: t + .02 / this.speed, as: d, db: db - 7 + d.far * .6 + 20 * Math.log10(heavy ? .6 + .4 * roll : .3 + .7 * roll), lp: 130 + 900 * roll, rate: .92 + this.rnd() * .2, bus: 'far', cat: 'boom', prio: prio - 3, who, shape })); return L;
  }
  // Ammunition that goes off piece by piece in a wreck (q = its entry in wreckT): short hard bangs of different size, and each one takes the place of the tail before it. Played in full, five of them would add up to one long roar
  bang(q, e, T, big) {
    const t = T + this.lag(e.x, e.y, e.z), i = q[4] = (q[4] ?? Math.floor(this.rnd() * 9)) + 1, [id, db, rate] = big ? ['expl_cookoff', 0, .95] : POPS[i % POPS.length]; for (const it of q[3]) if (it?.env && it.s && it.t < t) { it.env.cancelScheduledValues(t); it.env.setTargetAtTime(.1, t, .07); }
    q[3] = this.blast(id, e.x, e.y, e.z, { t: T, db: db - this.rnd() * 2, rate: rate * (1 + (this.rnd() - .5) * .12), shape: big ? [.45, .4, .2] : [.14, .24, .1] }); this.at('armor_clang', e.x, e.y, e.z, { t: T + .02, db: big ? -4 : -8, rate: .7 + this.rnd() * .3 }); this.heat(e.x, e.y, .1);
  }
  boom(e, w, T) {
    const W = WEAPONS[e.w], up = e.z - w.map.hAt(e.x, e.y), [id0, db, rate] = hitFor(e.w, e.r, up > 2); let id = id0, k = 1; if (id === 'expl_scud') { if (T - (this.last.get('scud') || -9) < 4) id = 'expl_howitzer'; else this.last.set('scud', T); } // several warheads in a row: one giant blast, then big ones
    let wreck = null; if (id === 'expl_vehicle') { const q = e.wat ? null : this.wreckT.find(q => T - q[2] > .2 && T - q[2] < 60 && Math.hypot(q[0] - e.x, q[1] - e.y) < 4); if (q) { this.bang(q, e, T, e.w === 'cookoff'); return; } if (this.wreckT.length > 60) this.wreckT.splice(0, 30); this.wreckT.push(wreck = [e.x, e.y, T, []]); } let dull = 1, r = rate, v = db + (e.dome ? 1.5 : 0); if (e.wat) { if (this.bank.has('expl_water')) this.at('expl_water', e.x, e.y, e.z, { t: T, db: clamp((e.r - 9) * .4, -5, 3) }); dull = .4; r *= .85; } else if (up < .1 && w.earth?.depth?.(e.x, e.y) > .8) { dull = .6; v -= 1.5; } // under water, inside a trench
    if (W?.kind === 'cannon' && e.dir) { this.at('armor_clang', e.x, e.y, e.z, { t: T, db: -7, rate: 1.15 }); v -= 3; k = .6; } const L = this.blast(id, e.x, e.y, e.z, { t: T, db: v, rate: r, dull, shape: wreck ? [.9, .8, .45] : undefined }); if (wreck) wreck[3] = L; if (e.dir && k === 1) this.at('armor_clang', e.x, e.y, e.z, { t: T + .01 }); this.heat(e.x, e.y, e.r * .02);
    if (e.r > 4.5 && !e.wat && up < 3) this.at('debris_rain', e.x, e.y, 0, { t: T + (.45 + this.rnd() * .6) / this.speed, db: clamp((e.r - 9) * .5, -4, 4), rate: 1.08 - e.r * .006 });
  }
  // How much fighting there is, inside and outside the picture: drives the distant-battle bed and the music
  heat(x, y, k) { const L = this.ear, out = Math.hypot(x - L.x, y - L.y) > L.W * .75; if (out) this.war = Math.min(1.6, this.war + k); else this.near = Math.min(1.6, this.near + k); }

  // --- one tick of the world ------------------------------------------------------------------------------------------------------
  tick(ev, w = this.game?.w) {
    if (!w || ev === this.ev) return; this.ev = ev; this.w = w; if (!this.mix) return; const t0 = performance.now(), now = this.mix.now, step = DT / this.speed; let T = this.tt + step; const due = now + BEHIND + this.inFrame * step, err = due - T; T = Math.abs(err) > .15 ? due : T + err * .06; this.tt = T; // even clock: ticks come in clumps, sound must not. When a slow picture brings several ticks at once, each is due one step after the other
    this.broken(w, T); if (++this.inFrame > 12 || this.hidden) return; // catching up after a pause of the page: the past stays silent
    for (const e of ev) try { const f = ON[e.t]; if (f) f(this, e, w, T); if (e.snd && SOUNDS[e.snd]) this.named(e, w, T); } catch (x) { this.fault('event ' + e.t, x); } this.stats.events += ev.length; for (const g of this.guns.values()) if (!g.done && (g.plan && g.n >= g.plan || w.tick * DT > g.sim + g.n * g.P + DT * 1.6)) g.done = true; this.cost += performance.now() - t0;
  }
  // An event with a field missing costs its own sound, never the battle: one warning per kind, and the tests look at `faults`
  fault(k, x) { if (this.faults.has(k)) return; this.faults.set(k, x); console.warn('[audio] ' + k + ': ' + (x.stack || x)); }
  // The event names its sound itself. Men who dig or hammer in a close view are heard one by one already (see loops.js), so their share of `job` is left out there.
  named(e, w, T) { const who = w.byId?.get(e.id); if (e.t === 'job' && this.ear.W <= 120 && !who?.isVeh && who?.mode !== 4) return; this.at(e.snd, e.x, e.y, e.z || 0, { t: T, db: e.db, rate: e.rate, who, room: e.z !== undefined && e.z < w.map.hAt(e.x, e.y) - 2.4 ? 'tunnel' : undefined }); }
  // Trees, fences, cars that broke: the grid keeps a list that the renderer empties
  broken(w, T) {
    const C = w.grid?.changed; if (!C) return; if (C.length < this.stat) this.stat = 0; if (!this.mix || this.hidden || C.length - this.stat > 60) { this.stat = C.length; return; } const st = w.map.statics;
    for (; this.stat < C.length; this.stat++) { const c = C[this.stat], i = c[0] ?? c, K = STATICS[st.k[i]]; if (!K) continue; for (const [id, db, r] of BREAK[K.id] || BREAK[K.cls] || []) this.at(id, st.x[i], st.y[i], 0, { t: T + this.rnd() * .05, db, rate: r * (K.cls === 'tree' ? clamp(1.25 - K.h * .03, .85, 1.2) : 1) }); }
  }
  // --- one picture --------------------------------------------------------------------------------------------------------------------
  update(dt = .016) {
    this.bank.now += dt; if (!this.mix || this.hidden) return; const t0 = performance.now(), g = this.game, now = this.mix.now; this.listen(); const gap = now - this.seen; this.seen = now; if (gap < 1) this.ahead = clamp(Math.max(this.ahead * .97, gap * 1.35 + .03), AHEAD, .6); if (g) { const sp = g.speed || 1, pa = !!g.paused; if (sp !== this.speed) this.retime(now, sp); if (pa !== this.paused) { this.paused = pa; this.mix.gate(!pa); if (pa) this.pauseT = now; else this.shift(now - this.pauseT); } if (g.w && g.w.ev !== this.ev) this.tick(g.w.ev, g.w); } this.inFrame = 0;
    if (!this.paused && g) { while (this.wait.length && this.wait[0].t < now + this.ahead) this.fire(this.pop()); this.bursts(now); this.follow(now); const k = Math.exp(-dt * .16 * this.speed); this.war *= k; this.near *= k; this.loops.update(dt * this.speed, dt); if ((this.loudT -= dt) < 0) { this.loudT = .2; const v = this.mix.rms(); this.loud += (v - this.loud) * (v > this.loud ? .3 : .08); } if ((this.scoutT -= dt) < 0) { this.scoutT = 2.5; this.scout(this.w); } } this.voices.update(dt); this.tune.update(dt); if ((this.trimT = (this.trimT || 0) + dt) > 8) { this.trimT = 0; this.bank.trim(); while (this.wreckT.length > 6) this.wreckT.shift(); }
    const c = this.cost + performance.now() - t0; this.cost = 0; this.stats.cpu += (c - this.stats.cpu) * .03; this.stats.worst = Math.max(this.stats.worst * .995, c); this.stats.most = this.mix.most;
  }
  // Long sounds keep their place on the map while the camera moves
  follow(now) { const L = this.ear; if (Math.abs(L.x - this.fx) + Math.abs(L.y - this.fy) < L.W * .02 && Math.abs(L.W / this.fw - 1) < .03 && L.sa === this.fa || now < this.ft) return; this.fx = L.x; this.fy = L.y; this.fw = L.W; this.fa = L.sa; this.ft = now + .06; for (const s of this.mix.strips) { const o = s.own; if (!o?.g || s.dying || s.end < now + .3) continue; const q = this.space(o.as, o.x, o.y, o.z), two = o.k !== undefined; s.glide(o.g * dB(q.db) * level(o.k, q.w, q.pan), q.pan, o.lp || q.lp * o.dull, (o.room ? .8 : q.send) * (two ? 1 : Math.SQRT1_2), .06, two ? q.w : undefined); } }
  // Speed changed or the game was paused: what waits moves with the clock of the battle
  retime(now, sp) { const k = this.speed / sp; for (const it of this.wait) it.t = now + (it.t - now) * k; for (const g of this.late) g.t = now + (g.t - now) * k; this.speed = sp; this.tt = 0; }
  shift(by) { for (const it of this.wait) it.t += by; for (const g of this.late) g.t += by; this.tt = 0; }

  // --- interface --------------------------------------------------------------------------------------------------------------------------
  ui(id, { db = 0, rate = 1, at = 0 } = {}) {
    if (!this.mix || this.hidden) return; const d = SOUNDS[id]; if (!d) return; const now = this.mix.now, gap = UIGAP[id] || .035; if (now - (this.uiT[id] ?? -9) < gap) return; this.uiT[id] = now; const e = this.bank.get(id); if (e) { const v = this.bank.pick(e); this.uiPlay(d, v, db, rate, at); return v.dur; }
    const m = this.bank.m.get(id); if (!m?.gone) { m?.p.then(r => { if (r && this.mix.now - now < .25) this.uiPlay(d, r.v[0], db, rate, 0); }); return; } const S = STAND[id], q = S && this.bank.get(S[0]); if (q) { const v = this.bank.pick(q); this.uiPlay(d, v, db + S[1] + d.L - SOUNDS[S[0]].L, rate, at); return v.dur; } // file missing: another recording takes its place
  }
  uiPlay(d, v, db, rate, at) { const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = v.b; s.playbackRate.value = rate; g.gain.value = v.g * dB(db) * (v.k === undefined ? Math.SQRT1_2 : 1); s.connect(g); g.connect(this.mix.bus[d.bus]); s.start(Math.max(c.currentTime, at), v.lead); }
  select(units) { this.voices.select(units); }
  say(key, o) { return this.voices.say(key, o); }
  music(mood) { const m = { win: 'victory', loss: 'defeat' }[mood] || mood || null; if (m === null && this.over && !this.leaving) return; this.tune.play(m); } // the piece at the end of a battle is not cut off by a closing page
  // Example of what a volume bar changes; dragging the bar does not pile them up
  test(id) {
    const t = performance.now(); if (!this.mix || t - (this.testT || 0) < 450) return; this.testT = t; const L = this.ear, go = (k, o) => this.bank.want(k).then(e => { if (e) this.at(k, L.x + (this.rnd() - .5) * L.W * .5, L.y, 0, { now: 1, ...o }); });
    if (id === 'ui' || id === 'master') this.ui('ui_click'); else if (id === 'sfx') go(this.rnd() < .5 ? 'expl_grenade' : 'sniper'); else if (id === 'voice') this.voices.test(); else if (id === 'music') { const T = this.tune; if (!T.now) T.play('trial'); if (T.mood === 'trial') T.now?.p.then(() => { clearTimeout(this.testM); this.testM = setTimeout(() => { if (T.mood === 'trial') T.play(null); }, 4500); }); } else if (id === 'amb' && !this.game) this.bank.want('amb_field').then(e => { const s = e && this.mix.take('amb', 0); if (!s) return; s.set(this.mix.bus.amb, e.v[0].g * 1.6, 0, 20000, 0); s.play(e.v[0].b, this.mix.now, { dur: 2.2 }); });
  }
}

// --- what each event of the world sounds like -------------------------------------------------------------------------------------------------
const STRUCT = /wire|sandbag|net|trap|hedgehog|crate|fence|sign|ied|mine/; // light structures a vehicle drives over
const mine = (a, w, pl) => a.game && pl === a.game.me, pos = (w, id) => w.byId?.get(id);
export const ON = {
  hit(a, e, w, T) { a.impact({ ...e, x: e.ex, y: e.ey }, T); }, // a bullet that was on its way for a while arrives (sim/hand.js): it says where it is now, not where it came from
  shot(a, e, w, T) { const W = WEAPONS[e.w]; if (!W) return; if (a.counted.get(e.id) !== w.tick) a.shot(e.id, W, e.x, e.y, e.z, T); a.crack(e, T); a.impact(e, T); a.heat(e.x, e.y, .012); },
  launch(a, e, w, T) { const W = WEAPONS[e.w]; if (!W) return; const cold = W.kind === 'ballistic' && w.combat?.list?.some(p => p.id === e.id && p.boost), pot = W.id === 'smoke' && pos(w, e.src)?.isVeh; if (a.counted.get(e.src) !== w.tick && !cold && !pot) a.shot(e.src || 0, W, e.x, e.y, e.z, T); if (e.T && W.kind !== 'grenade') { a.whistle(e, T); a.voices.shells(e, w); } if (W.kind !== 'cannon' && W.kind !== 'grenade') a.voices.shot(W, e.src, w); a.heat(e.x, e.y, .05); },
  gone(a, e, w, T) { const it = a.fly.get(e.id); if (!it) return; a.fly.delete(e.id); if (T + a.lag(e.x, e.y) > it.stop - .3) return; if (it.s) it.s.kill(.02); else it.t = -1e9; }, // ended early (house, shot down): no whistle to the old end
  boom(a, e, w, T) { a.boom(e, w, T); },
  smoke(a, e, w, T) { if (e.veh && a.bank.has('smoke_launcher')) { a.at('smoke_launcher', e.x, e.y, e.z, { t: T }); return; } a.at('smoke_pop', e.x, e.y, e.z, { t: T, db: e.r > 6 ? 0 : -5 }); },
  // Houses: a hole, falling cells, the whole block. Then rubble keeps trickling.
  bld(a, e, w, T) {
    const B = w.grid?.buildings?.[e.b], wood = WOODEN[B?.type], n = e.cells || 0, down = e.down || 0, t = T + .03 / a.speed; if (n) a.at(wood ? 'wood_break' : 'wall_break', e.x, e.y, e.z, { t, db: clamp(Math.log2(n + 1) * 1.5 - 3, -3, 3), rate: 1.05 - Math.min(.15, n * .02) }); if (a.rnd() < .65) a.at('glass_break', e.x, e.y, e.z, { t: t + .04, db: wood ? -5 : 0 });
    if (e.dead || down > 4) {
      const n = Math.min(7, (B?.ns || 2) - 1), tall = (B?.ns || 0) > 4 && a.bank.has('collapse_tower'); if ((B?.ns || 0) > 4) a.bank.want('collapse_tower', 1); a.blast(tall ? 'collapse_tower' : 'collapse_big', e.x, e.y, 0, { t: T + .15 / a.speed, db: e.dead ? 1 : -1, prio: 4 }); if (a.bank.has('collapse_floor')) for (let i = 0, u = .3; i < n; i++, u += .5 - i * .035) a.at('collapse_floor', e.x, e.y, 0, { t: T + u / a.speed, db: -4 + i * .7, rate: 1.03 - i * .012 }); // storey hits storey, faster and faster
      a.at('glass_break', e.x, e.y, 6, { t: T + .5, db: 2, rate: .95 }); a.at('debris_rain', e.x, e.y, 0, { t: T + 2.6 / a.speed, db: 4, rate: .9 });
    } else if (down) { a.at(wood ? 'wood_break' : 'collapse_small', e.x, e.y, e.z, { t: T + .12 / a.speed, db: Math.min(3, down - 1), rate: wood ? .8 : 1 }); a.at('debris_rain', e.x, e.y, 0, { t: T + 1.1 / a.speed }); }
  },
  // Men
  reload(a, e, w, T) { const s = pos(w, e.id); a.voices.reload(s); if (s && !s.isVeh && a.ear.W < 110) a.at(/^(sniper|svd|dmr)$/.test(e.w) ? 'bolt' : 'reload', s.x, s.y, s.h, { t: T + .15 / a.speed, db: /^(m240|pkm|m249|m2|dshk)$/.test(e.w) ? 2 : 0, rate: /^(m240|pkm|m249|m2|dshk)$/.test(e.w) ? .9 : 1 }); },
  helmet(a, e, w, T) { if (a.ear.W < 90) a.at('bullet_metal', e.x, e.y, e.z, { t: T, db: -3, rate: 1.35 }); },
  jam(a, e, w, T) { a.at('bolt', e.x, e.y, 0, { t: T, db: 2 }); },
  down(a, e, w, T) { a.fell.add(e.id); a.voices.fell(e.id, w); if (a.ear.W > 150) return; if (a.rnd() < .75) a.at('pain', e.x, e.y, 0, { t: T + .02 }); a.at('body_fall', e.x, e.y, 0, { t: T + .38 / a.speed }); },
  die(a, e, w, T) { const was = a.fell.delete(e.id), s = pos(w, e.id); if (!was) a.voices.fell(e.id, w, e.by); if (a.ear.W > 150 || s?.mode === 2) return; if (!was) { if (a.rnd() < .6) a.at('death', e.x, e.y, 0, { t: T + .02 }); a.at('body_fall', e.x, e.y, 0, { t: T + .42 / a.speed, db: 1 }); } },
  // Vehicles and structures
  // Anti-air guns say how many rounds left the barrels in this tick; for everybody else the shot or launch event of the same tick is the sound
  vfire(a, e, w, T) { const v = pos(w, e.id), W = WEAPONS[e.w]; if (!W) return; if (e.n) { a.counted.set(e.id, w.tick); a.shot(e.id, W, e.x, e.y, e.z, T, e.n); a.heat(e.x, e.y, .02); return; } if (v && !w.ev.some(o => (o.t === 'shot' && o.id === e.id || o.t === 'launch' && o.src === e.id) && o.w === e.w)) a.shot(e.id, W, e.x ?? v.x, e.y ?? v.y, e.z ?? (v.h || 0) + 2, T); },
  vhit(a, e, w, T) { const big = e.k === 'boom' || e.k === 'pen' || e.k === 'heli', near = e.k === 'splash'; a.at('armor_clang', e.x, e.y, e.z || 1.5, { t: T, db: big ? 0 : near ? -6 : -10, rate: big ? 1 : 1.15 }); if (big) a.voices.hit(pos(w, e.id)); },
  vdead(a, e, w, T) { const v = pos(w, e.id); if (!v) return; const soft = v.def?.soft; if (!a.wreckT.some(q => Math.abs(q[2] - T) < .6 && Math.hypot(q[0] - v.x, q[1] - v.y) < 9)) a.wreckT.push([v.x, v.y, T, a.blast('expl_vehicle', v.x, v.y, v.h || 0, { t: T, db: soft ? -2 : e.how === 'cook' ? 1.5 : 0, rate: soft ? 1.06 : .98, shape: [.9, .8, .45] })]); if (e.how === 'cook' && v.toss !== null && v.toss !== undefined && v.def?.cls2 === 'tank') { const t = T + turretUp(v.id) / a.speed; a.at('armor_clang', v.x, v.y, .5, { t, db: 5, rate: .56 }); a.at('crate_drop', v.x, v.y, .5, { t, db: 9, rate: .5 }); a.at('armor_clang', v.x, v.y, .5, { t: t + .2 / a.speed, db: -5, rate: .82 }); } if (e.how === 'crash') a.at('collapse_small', v.x, v.y, 0, { t: T + .1, rate: 1.15 }); a.heat(v.x, v.y, .2); },
  bail(a, e, w, T) { const v = pos(w, e.id); if (v) a.at('hatch', v.x, v.y, 2, { t: T }); }, exit(a, e, w, T) { const v = pos(w, e.id); if (v && v.isVeh && !v.fly) a.at('hatch', v.x, v.y, 2, { t: T, db: -2 }); }, load(a, e, w, T) { const v = pos(w, e.id); if (v) a.at('hatch', v.x, v.y, 1, { t: T, rate: .85 }); },
  // Mending a hull, chains laid on before a gun is coupled (see hooked), driving into a river and out of it
  fix(a, e, w, T) { const v = pos(w, e.id); if (v && a.ear.W < 150) a.at('build_hammer', v.x, v.y, 1, { t: T + a.rnd() * .3, db: -2, rate: 1.12 }); }, hitch(a, e, w, T) { const v = pos(w, e.g) || pos(w, e.id); if (v && a.ear.W < 150) a.at('bolt', v.x, v.y, 1, { t: T + .2, db: 4, rate: .76 }); }, cap(a, e, w) { a.voices.on(e, w); }, up(a, e, w) { a.voices.on(e, w); },
  swim(a, e, w, T) { const v = pos(w, e.id); if (v) a.at('bullet_water', v.x, v.y, 0, { t: T + .4 / a.speed, db: e.on ? 9 : 6, rate: e.on ? .42 : .5 }); },
  // Air: cannon run of the jet, flares, parachutes, ropes, crates, machines that fall
  brrt(a, e, w, T) { a.at('gatling_brrt', e.x, e.y, e.z, { t: T }); a.heat(e.x, e.y, .3); }, flare(a, e, w, T) { for (let i = 0; i < Math.min(4, e.n || 1); i++) a.at('flare_pop', e.x, e.y, e.z, { t: T + i * .13 / a.speed, db: i ? -2 : 0, rate: 1 + i * .03 }); },
  canopy(a, e, w, T) { a.at('parachute', e.x, e.y, e.z, { t: T }); }, rope(a, e, w, T) { if (e.on) a.at('rope_throw', e.x, e.y, e.z, { t: T }); }, land(a, e, w, T) { a.at('body_fall', e.x, e.y, 0, { t: T, db: -5, rate: 1.1 }); }, mark(a, e, w, T) { if (e.k === 'spoil') a.at('dig', e.x, e.y, 0, { t: T, db: 2, rate: .85 }); else a.at('smoke_pop', e.x, e.y, e.z, { t: T, db: -6 }); },
  crate(a, e, w, T) { if (e.k === 'down') a.at('crate_drop', e.x, e.y, 0, { t: T, db: 4, rate: .8 }); a.voices.on(e, w); }, drop(a, e, w) { a.voices.on(e, w); },
  flak(a, e, w, T) { const [id, db, r] = hitFor(e.w, 2); a.at(id, e.x, e.y, e.z, { t: T, db: db - 2, rate: r }); }, cut(a, e, w, T) { a.at('expl_airburst', e.x, e.y, e.z, { t: T, db: e.big ? 2 : -5, rate: e.big ? .9 : 1.15 }); },
  vfall(a, e, w, T) { a.at('expl_rocket', e.x, e.y, e.z, { t: T, db: -5, rate: .9 }); }, pfall(a, e, w, T) { a.blast('expl_airburst', e.x, e.y, e.z, { t: T, db: 1, rate: .9 }); },
  crash(a, e, w, T) { const lit = w.ev.some(o => o.t === 'boom' && Math.hypot(o.x - e.x, o.y - e.y) < 14); if (e.k !== 'soft' && !lit) a.blast('expl_vehicle', e.x, e.y, 0, { t: T, db: 1, rate: .92 }); a.at('collapse_small', e.x, e.y, 0, { t: T, rate: 1.2, db: e.k === 'soft' ? -3 : 1 }); a.at('armor_clang', e.x, e.y, 0, { t: T + .06, rate: .7, db: 1 }); a.heat(e.x, e.y, .3); },
  // Digging and mines
  filled(a, e, w, T) { a.at('dig', e.x, e.y, 0, { t: T }); }, mine(a, e, w, T) { a.at('dig', e.x, e.y, 0, { t: T, rate: .9 }); }, batter(a, e, w, T) { a.at('debris_rain', e.x, e.y, 0, { t: T + .2 / a.speed, db: -5, rate: 1.1 }); a.voices.on(e, w); },
  strike(a, e, w) { if (a.team < 0 || w.players[e.pl]?.team === a.team) a.ui('ui_radio_on'); for (const k of STRIKE[e.k] || []) a.bank.want(k, 1); }, // called some ten seconds before it arrives: time to decode
  // Fire bombs, the nuclear missile with its sirens, bridges, the ballistic missile
  napalm(a, e, w, T) { for (let i = 0; i < 3; i++) { const k = (i + .5) / 3; a.blast(a.bank.has('napalm') ? 'napalm' : 'expl_thermobaric', e.x + (e.x2 - e.x) * k, e.y + (e.y2 - e.y) * k, 0, { t: T + i * .12 / a.speed, db: -4, rate: .9 + i * .05 }); } a.heat(e.x, e.y, .5); },
  siren(a, e, w, T) { a.voices.on(e, w); const k = SOUNDS.nuke_siren; a.bank.want('nuke_siren', 1); if (k) for (const [i, x, y] of [[0, e.x, e.y], [1, a.ear.x - 90, a.ear.y + 70]]) a.loops.extra.push({ key: 'siren' + e.pl + i, id: 'nuke_siren', x, y, z: 10, end: a.mix.now + (e.T || 20) / a.speed - i * .8, db: i ? -5 : 0 }); }, // one at the silo, one somewhere near the view: everybody hears it
  nuke(a, e, w, T) { const own = a.bank.has('expl_nuke'), id = own ? 'expl_nuke' : 'expl_scud'; a.at(id, e.x, e.y, 0, { t: T, db: own ? 0 : 5, rate: own ? 1 : .62, prio: 30 }); for (let i = 0; i < 5; i++) a.at('expl_far', e.x, e.y, 0, { t: T + (.4 + i * 1.7) / a.speed, as: SOUNDS.expl_scud, db: 1 - i * 1.5, lp: 420 - i * 60, rate: .62 + i * .04, bus: 'far', prio: 20 }); a.at('debris_rain', e.x, e.y, 0, { t: T + 3 / a.speed, db: 6, rate: .8 }); a.at('nuke_shock', a.ear.x, a.ear.y, 0, { t: T + Math.hypot(e.x - a.ear.x, e.y - a.ear.y) / 340 / a.speed, now: 1 }); a.heat(e.x, e.y, 1.5); }, // the shock wave crosses the view with the speed of sound
  // Ballistic missile: the tube rises, the lid flies off and gas pushes the missile out, a moment later the engine lights; near the target the warhead splits
  scud(a, e, w, T) { if (e.k === 'raise') { a.at('hydraulics', e.x, e.y, e.z, { t: T, db: 5, rate: .85 }); a.bank.want('scud_launch', 1); a.bank.want('expl_scud', 1); } else if (e.k === 'cap') { a.at('mortar_fire', e.x, e.y, e.z, { t: T, db: 5, rate: .72 }); a.at('atgm_launch', e.x, e.y, e.z, { t: T + .05, db: -2, rate: .7 }); } else if (e.k === 'ignite') a.shot(e.id, WEAPONS.scud, e.x, e.y, e.z, T); else if (e.k === 'split') a.at('expl_airburst', e.x, e.y, e.z, { t: T, db: -1, rate: .9 }); },
  track(a, e, w, T) { const v = pos(w, e.id); if (v) a.at('armor_clang', v.x, v.y, .5, { t: T, db: -3, rate: .8 }); },
  bridge(a, e, w, T) { if (e.k === 'lay' || e.k === 'take') { const v = pos(w, e.by); if (v) a.at('hydraulics', v.x, v.y, 2, { t: T, db: 5, rate: .9 }); } else if (e.k === 'laid') a.at('armor_clang', e.x, e.y, 0, { t: T, db: 1, rate: .7 }); else if (e.k === 'down') { a.blast('collapse_big', e.x, e.y, 0, { t: T, db: 1, rate: .95 }); a.at('wood_break', e.x, e.y, 0, { t: T + .1, db: 3, rate: .75 }); } }, crush(a, e, w, T) { if (typeof e.k === 'string' && STRUCT.test(e.k)) a.at('wood_break', e.x, e.y, 0, { t: T, db: -4 }); }, plane(a, e, w) { for (const k of e.loud ? ['drone_buzz', 'oneway_loop'] : ['jet_loop', 'jet_flyby']) a.bank.want(k, 1); a.voices.on(e, w); },
  refill(a, e, w, T) { const o = pos(w, e.id); if (o && a.ear.W < 130) a.at('crate_drop', o.x, o.y, 0, { t: T, db: -4, rate: 1.15 }); }, research(a, e, w) { a.voices.on(e, w); }, wave(a, e, w) { if (e.team === undefined || e.team === a.team) { if (e.k === 'broken' || e.k === 'nobridge') a.ui('ui_ready'); else if (e.k !== 'next') a.ui('ui_alert'); } a.voices.on(e, w); },
  dig(a, e, w, T) { a.at('dig', e.x, e.y, 0, { t: T }); },
  built(a, e, w, T) { const s = pos(w, e.id); if (s && !('snd' in e)) a.at('build_complete', s.x, s.y, 0, { t: T, now: 1 }); a.voices.on(e, w); }, // structures that make a sound name it themselves (e.snd, see tick)
  muzzle(a, e, w, T) { const W = WEAPONS[e.w]; if (e.under && W) a.shot(e.id, W, e.x, e.y, e.z, T, 3); }, // men who fight in a tunnel have no shot events
  job(a, e, w) { if (pos(w, e.id)?.isVeh) a.loops.job[e.id] = a.mix.now + 1.9; }, cavein(a, e, w, T) { a.at('collapse_small', e.x, e.y, e.z || 0, { t: T, db: -4, rate: .84 }); a.at('debris_rain', e.x, e.y, 0, { t: T + .5 / a.speed, db: -5, rate: .85 }); }, vburn(a, e, w, T) { const v = pos(w, e.id); if (v) a.at('smoke_pop', v.x, v.y, 2, { t: T, db: 1, rate: .78 }); }, touch(a, e, w, T) { a.at('crate_drop', e.x, e.y, 0, { t: T, db: 1, rate: .7 }); }, hitcrew(a, e, w, T) { const v = pos(w, e.id); if (v && a.ear.W < 110) a.at('pain', v.x, v.y, 2, { t: T + .1, db: -5, dull: .4 }); },
  // Rounds with a charge, reserves, mines that were found
  round(a, e, w) { a.ui(e.k === 'start' ? 'ui_alert' : e.win === a.team ? 'flag_taken' : 'flag_lost'); a.voices.on(e, w); }, charge(a, e, w, T) { const mine = w.players[e.pl]?.team === a.team; if (e.k === 'set') a.ui('ui_alert'); else if (e.k === 'safe') a.ui(mine ? 'flag_taken' : 'flag_lost'); if (e.k !== 'blast') a.at(e.k === 'take' || e.k === 'drop' ? 'crate_drop' : 'reload', e.x, e.y, 0, { t: T, db: -2, rate: e.k === 'take' || e.k === 'drop' ? 1.25 : .85 }); }, relief(a, e, w) { a.voices.on(e, w); }, reserve(a, e, w) { a.voices.on(e, w); }, found(a, e, w) { if (e.team === a.team) a.ui('ui_alert', { db: -5 }); a.voices.on(e, w); }, gaveup(a, e) { if (e.team === a.team && e.pl !== a.game?.me) a.ui('ui_alert'); },
  storm(a, e, w) { a.bank.want('sandstorm_loop', 1); if (e.k === 'warn') a.ui('ui_alert'); a.voices.on(e, w); }, seat(a, e) { if (e.pl !== a.game?.me) a.ui(e.k === 'back' ? 'ui_ready' : 'ui_alert', { db: -6 }); }, early(a, e, w) { if (mine(a, w, e.pl)) a.ui('supply_in'); }, // a player left or came back; a wave called early pays supply
  lesson(a, e) { a.ui(e.k === 'done' ? 'flag_taken' : 'ui_ready'); },
  sdmg(a, e, w, T) { a.at('wood_break', e.x, e.y, e.z, { t: T + .05, db: e.k > 1 ? 1 : -3, rate: .82 }); }, floor(a, e, w, T) { if (!e.snd) a.at(a.bank.has('collapse_floor') ? 'collapse_floor' : 'collapse_small', e.x, e.y, e.z, { t: T, rate: 1.04 - (e.fl || 0) * .03 }); }, silo(a, e, w, T) { if (e.k === 'arm' || e.k === 'ready') a.at('hydraulics', e.x, e.y, 0, { t: T, db: 5, rate: .8 }); a.voices.on(e, w); },
  capture(a, e, w, T) { const o = pos(w, e.id); if (o?.isVeh) a.at('hatch', o.x, o.y, 2, { t: T }); else if (a.team >= 0) { if (e.team === a.team) a.ui('flag_taken'); else if (e.from === a.team || w.players[e.from]?.team === a.team) a.ui('flag_lost'); } },
  // Vehicles at work
  crewed(a, e, w, T) { const v = pos(w, e.id); if (v) a.at('hatch', v.x, v.y, 2, { t: T, rate: .95 }); }, hooked(a, e, w, T) { const v = pos(w, e.id); if (v) a.at('hatch', v.x, v.y, 1, { t: T, rate: .8, db: 2 }); }, unhooked(a, e, w, T) { ON.hooked(a, e, w, T); }, deploy(a, e, w, T) { const v = pos(w, e.id); if (v) a.at('crate_drop', v.x, v.y, 0, { t: T + .3 / a.speed, db: -1, rate: e.on ? .95 : 1.1 }); },
  launchers(a, e, w, T) { a.voices.on(e, w); const v = pos(w, e.id); a.bank.want('smoke_launcher', 1); if (!v) return; if (a.bank.has('smoke_launcher')) a.at('smoke_launcher', v.x, v.y, 2, { t: T }); else for (let i = 0; i < 3; i++) a.at('smoke_pop', v.x, v.y, 2, { t: T + i * .05, db: -2, rate: .9 + i * .05 }); },
  jet(a, e, w) { a.voices.on(e, w); if (!mine(a, w, e.pl)) return; if (e.k === 'ready') a.ui('ui_ready'); else if (e.k === 'lost') a.ui('ui_alert'); },
  sdead(a, e, w, T) { const s = pos(w, e.id); if (s) { a.at('wood_break', s.x, s.y, 0, { t: T, db: 3, rate: .85 }); a.at('collapse_small', s.x, s.y, 0, { t: T + .1, db: s.def?.base ? 2 : -3 }); } a.voices.on(e, w); },
  ready(a, e, w) { if (mine(a, w, e.pl)) a.ui('ui_ready'); a.voices.on(e, w); },
  supply(a, e, w, T) { if (e.x !== undefined) a.at('crate_drop', e.x, e.y, 0, { t: T }); if (mine(a, w, e.pl)) a.ui('supply_in'); },
  // Interface and radio
  ping(a, e) { if (a.team < 0 || e.team === a.team) a.ui('ui_ping'); },
  chat(a, e) { if (!mine(a, a.w, e.pl) && (e.team < 0 || e.team === a.team)) a.ui('ui_tab'); },
  note(a, e, w) { if (mine(a, w, e.pl)) { if (/^(silo_|bridge_|vlost|taken|captured_men|cavein|scrapfire|sinking)/.test(e.k)) a.ui('ui_alert'); else if (!/^(supplydrop|captured|cratetaken|track|engine|driver|vempty|routed|prisoner|talks|freed|gift|dronedone|auto)$/.test(e.k)) a.ui('ui_deny'); a.voices.on(e, w); } }, // bad news, small news without a sound, everything else is a refusal
  flag(a, e, w) { if (a.team >= 0 && e.k === 'taken') { if (e.team === a.team) a.ui('flag_taken'); else if (e.from === a.team) a.ui('flag_lost'); } a.voices.on(e, w); },
  over(a, e, w) { if (a.over) return; a.over = true; const won = e.team === a.team || a.team < 0; a.voices.on(e, w); a.tune.play(won ? 'victory' : 'defeat', { wait: .4, fade: .3, or: won ? 'sting_victory' : 'sting_defeat' }); }, // the short signal only when the piece is missing: two melodies at once would clash
  say(a, e, w) { a.voices.on(e, w); }, out(a, e, w) { a.voices.on(e, w); }, rank(a, e, w) { a.voices.on(e, w); },
  drone(a, e, w, T) { if (e.k === 'lost' && e.id === a.ear.own) a.ui('ui_radio_off', { db: 7, rate: .8 }); else if (e.k === 'net') a.at('wood_break', e.x, e.y, e.z, { t: T, db: -8, rate: 1.3 }); else if (e.k === 'falls' || e.k === 'down' && e.kind === 'recon') a.at('wood_break', e.x, e.y, e.z, { t: T, db: -7, rate: 1.7 }); }, // the link of the own drone breaks, a net caught one, one is shot
};
