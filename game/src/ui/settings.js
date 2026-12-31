// Player settings: one flat table with defaults, kept in localStorage, applied at once. No interface code in here (that is settings-ui.js).
//   settings.get('shake')              value or default
//   settings.set("shake", 30)          stores and tells every listener at once
//   settings.on((key, value) => ...)   all changes; settings.on('hud', value => ...) one key, called immediately with the current value. Both return a function that stops listening.
//   settings.preset('medium')          writes the video values of a quality preset
//   settings.reset('sound')            defaults of one page, without a name everything
//   settings.video()                   what the renderer needs in its own units; settings.volumes() the same for the sound engine
//   settings.frame(w, h)               part of the window the battle may use: everything, or at most 16 : 9 in the middle when "fill the screen" is off
//   settings.cam                       live plain object for src/ui/camera.js: { reduced, shake, pan, zoom, edge, push, zoomTo }, hand it over once
//   new Keys(settings)                 the key table of src/ui/keys.js stores its changes here too (name 'keys')
// Values: percentages are 0..100, factors are 1 = normal. The table SCHEMA below is the list of everything that exists.
import { LANGS } from './lang.js';
import { COL, HEX, PCOL, setScale, setShade } from './style.js';

// kind: pick (one of values) | bar (min..max in steps) | flag (on / off) | text. tab = page of the settings screen, now = takes effect without a restart of the battle.
const D = (id, tab, kind, def, o = {}) => ({ id, tab, kind, def, ...o });
export const SCHEMA = [
  // picture
  D('quality', 'video', 'pick', 'high', { values: ['low', 'medium', 'high', 'ultra', 'own'] }),
  D('fill', 'video', 'flag', true),
  D('scale', 'video', 'pick', 1, { values: [.5, .6, .7, .8, .9, 1, 1.25, 1.5], video: 1 }),
  D('shadows', 'video', 'pick', 'high', { values: ['off', 'low', 'medium', 'high'], video: 1 }),
  D('effects', 'video', 'pick', 'high', { values: ['low', 'medium', 'high'], video: 1 }),
  D('grass', 'video', 'pick', 'full', { values: ['off', 'sparse', 'full', 'dense'], video: 1 }),
  D('aa', 'video', 'pick', 'fine', { values: ['off', 'normal', 'fine'], video: 1 }),
  D('fps', 'video', 'pick', 0, { values: [30, 60, 90, 120, 144, 0] }),
  D('smooth', 'video', 'flag', true),
  D('flash', 'video', 'pick', 'full', { values: ['full', 'soft', 'off'] }),
  D('shake', 'video', 'bar', 50, { min: 0, max: 100, step: 10 }),
  D('tilt', 'video', 'flag', false),
  D('far', 'video', 'pick', 'real', { values: ['real', 'paper'] }),
  D('weather', 'video', 'flag', true),
  D('calm', 'video', 'flag', !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
  D('fullscreen', 'video', 'flag', false, { live: 1 }),
  D('showfps', 'video', 'flag', false),
  // sound, all 0..100
  D('master', 'sound', 'bar', 80, { min: 0, max: 100, step: 5 }),
  D('sfx', 'sound', 'bar', 90, { min: 0, max: 100, step: 5 }),
  D('voice', 'sound', 'bar', 80, { min: 0, max: 100, step: 5 }),
  D('music', 'sound', 'bar', 55, { min: 0, max: 100, step: 5 }),
  D('amb', 'sound', 'bar', 70, { min: 0, max: 100, step: 5 }),
  D('ui', 'sound', 'bar', 60, { min: 0, max: 100, step: 5 }),
  D('soundlag', 'sound', 'flag', true),
  D('muteaway', 'sound', 'flag', true),
  D('battlemusic', 'sound', 'flag', false),
  // steering
  D('camspeed', 'keys', 'pick', 1, { values: [.25, .5, .75, 1, 1.25, 1.5, 2, 3] }),
  D('edge', 'keys', 'bar', 50, { min: 0, max: 100, step: 10 }),
  D('pan', 'keys', 'bar', 50, { min: 10, max: 100, step: 10 }),
  D('zoom', 'keys', 'bar', 50, { min: 10, max: 100, step: 10 }),
  D('dragpan', 'keys', 'pick', 'grab', { values: ['grab', 'push'] }),
  D('zoomto', 'keys', 'flag', true),
  D('handsens', 'keys', 'bar', 50, { min: 0, max: 100, step: 5 }), // steering by hand: drones (pilot.js), lens and single man
  D('handinvert', 'keys', 'flag', false),
  D('pad', 'keys', 'flag', true),
  D('padsens', 'keys', 'bar', 50, { min: 0, max: 100, step: 5 }),
  // game
  D('lang', 'game', 'pick', 'en', { values: Object.keys(LANGS) }),
  D('name', 'game', 'text', '', { max: 20 }),
  D('hud', 'game', 'pick', 1, { values: [.8, .9, 1, 1.1, 1.2, 1.3, 1.4] }),
  D('palette', 'game', 'pick', 'normal', { values: ['normal', 'deutan', 'protan', 'tritan'] }),
  D('labels', 'game', 'pick', 'all', { values: ['all', 'far', 'own', 'off'] }),
  D('bars', 'game', 'pick', 'hurt', { values: ['always', 'hurt', 'selected'] }),
  D('blood', 'game', 'flag', true),
  D('hints', 'game', 'flag', true),
  D('autosave', 'game', 'pick', 5, { values: [0, 2, 5, 10] }),
  D('awaypause', 'game', 'flag', true),
  D('record', 'game', 'flag', true),
];
export const DEF = Object.fromEntries(SCHEMA.map(s => [s.id, s]));
export const TABS = ['game', 'video', 'sound', 'keys'];

// Quality presets write these values; changing one of them by hand turns the preset into 'own'. The names low..ultra are the presets of render/gfx.js.
export const PRESETS = {
  low:    { scale: .8, shadows: 'low', effects: 'low', grass: 'off', aa: 'off' },
  medium: { scale: 1, shadows: 'medium', effects: 'medium', grass: 'sparse', aa: 'normal' },
  high:   { scale: 1, shadows: 'high', effects: 'high', grass: 'full', aa: 'fine' },
  ultra:  { scale: 1.25, shadows: 'high', effects: 'high', grass: 'dense', aa: 'fine' },
};

// Team and player colours that stay apart for colour-blind players (blue / orange pairs for red-green blindness, teal / red-pink for blue-yellow blindness).
// own, own2 = our side bright and deep; foe, foe2 = the enemy; ok = allowed; no = refused; amb = losing; p = the eight player colours in the order of PCOL.
export const PALETTES = {
  normal: { ...Object.fromEntries(['own', 'own2', 'foe', 'foe2', 'ok', 'ok2', 'amb', 'no'].map(k => [k, COL[k]])), p: PCOL.slice() }, // as in style.js
  deutan: { own: '#5aa9ff', own2: '#0a5bc4', foe: '#ff9a2e', foe2: '#b45f00', ok: '#a9d7ff', ok2: '#3f7fb8', amb: '#ffe07a', no: '#d8c9a0', p: ['#4a9dff', '#ff8f1f', '#ffe27a', '#0fb5ae', '#f2ede0', '#c9a0ff', '#c65d00', '#9fd0ff'] },
  protan: { own: '#58a6ff', own2: '#0b57c0', foe: '#ffb000', foe2: '#a86f00', ok: '#a6d5ff', ok2: '#3a79b3', amb: '#fff0a0', no: '#cfc3a4', p: ['#4a9dff', '#ffb000', '#fff08a', '#12b0c4', '#f2ede0', '#b9a2ff', '#b87a00', '#a5d4ff'] },
  tritan: { own: '#3fc6d0', own2: '#0d7c88', foe: '#ff4f6d', foe2: '#a8193a', ok: '#8be0d8', ok2: '#2f8d87', amb: '#ffb3c0', no: '#e6d3d6', p: ['#35bfc9', '#ff4560', '#ffc2cb', '#0f8f7a', '#f0eaea', '#8f8fb0', '#c2274a', '#a6e5ea'] },
};
export function applyPalette(id) {
  const P = PALETTES[id] || PALETTES.normal, root = globalThis.document?.documentElement; PCOL.splice(0, PCOL.length, ...P.p); setShade(P === PALETTES.normal ? 1 : .2);
  for (const k of ['own', 'own2', 'foe', 'foe2', 'ok', 'ok2', 'amb', 'no']) { COL[k] = P[k]; HEX[k] = parseInt(P[k].slice(1), 16); root?.style.setProperty('--' + k, P[k]); }
}

// localStorage that never throws (private windows, blocked storage): falls back to memory.
export const store = (() => { const mem = new Map(); let ls = null; try { ls = globalThis.localStorage; ls.setItem('of.test', '1'); ls.removeItem('of.test'); } catch { ls = null; } return {
  get(k, def = null) { try { const s = ls ? ls.getItem(k) : mem.get(k); return s == null ? def : JSON.parse(s); } catch { return def; } },
  set(k, v) { const s = JSON.stringify(v); try { if (ls) ls.setItem(k, s); else mem.set(k, s); return true; } catch { mem.set(k, s); return false; } },
  del(k) { try { ls?.removeItem(k); } catch { /* blocked */ } mem.delete(k); }, safe: !!ls }; })();

const KEY = 'openfilade.settings';
export class Settings {
  constructor(key = KEY) { this.key = key; this.v = {}; this.binds = {}; this.subs = new Set(); this.cam = {}; this.load(); this.camera(); this.on(() => this.camera()); }
  load() { const o = store.get(this.key) || {}; this.v = {}; for (const s of SCHEMA) if (o.v && s.id in o.v && this.valid(s, o.v[s.id])) this.v[s.id] = o.v[s.id]; this.binds = o.binds && typeof o.binds === 'object' ? o.binds : {}; }
  valid(s, v) { return s.kind === 'pick' ? s.values.includes(v) : s.kind === 'bar' ? typeof v === 'number' && v >= s.min && v <= s.max : s.kind === 'flag' ? typeof v === 'boolean' : typeof v === 'string'; }
  save() { store.set(this.key, { v: this.v, binds: this.binds }); }
  get(id) { return id === 'keys' ? this.binds : id in this.v ? this.v[id] : DEF[id]?.def; }
  set(id, v, quiet) { if (id === 'keys') { this.binds = v || {}; this.save(); this.tell('keys', this.binds); return true; } const s = DEF[id]; if (!s || !this.valid(s, v)) return false; if (id === 'quality' && PRESETS[v]) return this.preset(v); if (this.get(id) === v) return false; this.v[id] = v; if (s.video) { const q = Object.keys(PRESETS).find(k => Object.entries(PRESETS[k]).every(([a, b]) => this.get(a) === b)) || 'own'; if (q !== this.get('quality')) { this.v.quality = q; this.tell('quality', q); } } if (!quiet) this.save(); this.tell(id, v); return true; }
  preset(q) { const P = PRESETS[q]; if (!P) return false; this.v.quality = q; Object.assign(this.v, P); this.save(); this.tell('quality', q); for (const k in P) this.tell(k, P[k]); return true; }
  reset(tab) { for (const s of SCHEMA) if (!tab || s.tab === tab) { delete this.v[s.id]; this.tell(s.id, s.def); } if (!tab || tab === 'keys') { this.binds = {}; this.tell('keys', this.binds); } this.save(); }
  on(id, fn) { if (typeof id === 'function') { fn = id; id = null; } const e = { id, fn }; this.subs.add(e); if (id) fn(this.get(id), id); return () => this.subs.delete(e); }
  tell(id, v) { for (const e of [...this.subs]) { if (!e.id) e.fn(id, v); else if (e.id === id) e.fn(v, id); } }
  // what the renderer and the sound engine need, in their own units
  video() { return { quality: this.get('quality') === 'own' ? 'high' : this.get('quality'), scale: this.get('scale'), shadows: this.get('shadows'), effects: this.get('effects'), grass: { off: 0, sparse: .5, full: 1, dense: 1.5 }[this.get('grass')], msaa: { off: 0, normal: 2, fine: 4 }[this.get('aa')], fps: this.get('fps'), flash: { full: 1, soft: .35, off: 0 }[this.get('flash')], shake: this.get('shake') / 100, tilt: this.get('tilt') }; }
  volumes() { const m = this.get('master') / 100, q = k => Math.pow(this.get(k) / 100, 1.6) * Math.pow(m, 1.6); return { master: Math.pow(m, 1.6), sfx: q('sfx'), voice: q('voice'), music: q('music'), amb: q('amb'), ui: q('ui') }; }
  frame(w, h) { const m = this.get('fill') ? w : Math.min(w, Math.round(h * 16 / 9)); return { x: Math.round((w - m) / 2), y: 0, w: m, h }; }
  // 50 % on a slider is the speed the game was tuned with, 100 % is twice as fast, 0 switches edge scrolling off; camspeed multiplies all three
  camera() { const f = k => this.get(k) / 50 * this.get('camspeed'); Object.assign(this.cam, { reduced: this.get('calm'), shake: this.get('shake') > 0 ? this.get('shake') / 50 : false, pan: f('pan'), zoom: f('zoom'), edge: f('edge'), push: this.get('dragpan') === 'push', zoomTo: this.get('zoomto') }); }
}
export const settings = new Settings();
// Things that belong to the page itself and need no other module: interface size, colours, full screen. Called once by the shell.
let live = false;
export function applyPageSettings() {
  if (live) return; live = true; settings.on('hud', v => setScale(v)); settings.on('palette', v => applyPalette(v)); settings.on('calm', v => globalThis.document?.documentElement.classList.toggle('calm', v));
  settings.on((k, v) => { if (k !== 'fullscreen' || !globalThis.document) return; const d = document; try { if (v && !d.fullscreenElement) d.documentElement.requestFullscreen?.()?.catch?.(() => {}); else if (!v && d.fullscreenElement) d.exitFullscreen?.()?.catch?.(() => {}); } catch { /* not allowed here */ } });
  globalThis.document?.addEventListener?.('fullscreenchange', () => { const on = !!document.fullscreenElement; if (settings.get('fullscreen') !== on) { settings.v.fullscreen = on; settings.save(); settings.tell('fullscreen', on); } });
}
