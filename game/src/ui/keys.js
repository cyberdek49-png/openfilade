// Key table: every keyboard command of the game, rebindable, in one place. Nothing else in the page listens for letters.
//   const keys = new Keys(settings)     own choices are kept in the settings store under 'keys' (settings.js); without settings they last until the page closes
//   keys.press(event, tool) -> action id      exact match including Ctrl / Shift / Alt; null = not ours. tool = a tool is in hand and needs Shift for itself: W A S D and the arrows then only move the view
//   keys.held('panUp')                  is it down right now (movement, lens, reverse). A key that just triggered another command (Shift+S) does not count
//   keys.label('stop') -> 'H'           what to print on a key cap, in the player's own keyboard layout
//   keys.bind('stop', 0, 'KeyJ')        -> { ok } or { ok: false, clash: 'otherAction' };  keys.reset();  keys.list() for the settings page
// Keys are stored by position (event.code), so W A S D stay together on every layout.
import { addText, t } from './text.js';

const D = {}, G = {}, TX = {}; let grp = '';
const group = (id, name) => { grp = id; TX['keys.' + id] = name; };
const key = (id, combos, name, o = {}) => { D[id] = { id, group: grp, keys: [].concat(combos), ...o }; (G[grp] ||= []).push(id); TX['key.' + id] = name; };
// hold = state is read while the key is down, other modifier keys may be pressed too
group('view', 'View');
key('panUp', ['KeyW', 'ArrowUp'], 'Move view up', { hold: 1 }); key('panDown', ['KeyS', 'ArrowDown'], 'Move view down', { hold: 1 }); key('panLeft', ['KeyA', 'ArrowLeft'], 'Move view left', { hold: 1 }); key('panRight', ['KeyD', 'ArrowRight'], 'Move view right', { hold: 1 });
key('turnLeft', 'KeyQ', 'Turn view left'); key('turnRight', 'KeyE', 'Turn view right'); key('zoomIn', ['Equal', 'NumpadAdd'], 'Zoom in', { repeat: 1 }); key('zoomOut', ['Minus', 'NumpadSubtract'], 'Zoom out', { repeat: 1 });
key('event', 'KeyI', 'Jump to the latest event'); key('follow', 'KeyL', 'Follow the selection'); key('base', 'KeyN', 'Next base'); key('lens', ['ControlLeft', 'ControlRight'], 'What my units see (hold)', { hold: 1 });
for (let i = 1; i < 5; i++) { const f = i < 4 ? i : 6; key('view' + i, 'F' + f, `Saved view ${i}`); key('viewSave' + i, 'Ctrl+F' + f, `Save view ${i}`); }
key('markers', 'F4', 'Hide unit marks');
key('floorUp', 'PageUp', 'Floor up'); key('floorDown', 'PageDown', 'Floor down'); key('floorAll', 'Home', 'Show the whole building'); key('tilt', 'F8', 'Miniature look');
group('select', 'Selection');
for (let i = 1; i < 11; i++) { const d = 'Digit' + i % 10; key('group' + i % 10, d, `Group ${i % 10}`); key('groupSave' + i % 10, 'Ctrl+' + d, `Save group ${i % 10}`); key('groupAdd' + i % 10, 'Shift+' + d, `Add to group ${i % 10}`); }
key('typeNext', 'Tab', 'Next unit type'); key('typePrev', 'Shift+Tab', 'Previous unit type'); key('idle', 'Period', 'Next idle squad'); key('idleDigger', 'Comma', 'Next idle digger'); key('army', 'Ctrl+KeyA', 'Select the whole army');
group('order', 'Orders');
key('attack', 'KeyT', 'Attack move'); key('assault', 'Shift+KeyT', 'Assault'); key('retreat', 'Shift+KeyR', 'Retreat'); key('stop', 'KeyH', 'Stop'); key('hold', 'KeyV', 'Hold fire'); key('stance', 'KeyZ', 'Next stance'); key('drill', 'Shift+KeyZ', 'Next drill'); key('form', 'Shift+KeyY', 'Next formation');
key('smoke', 'KeyX', 'Smoke'); key('grenade', 'KeyC', 'Grenade'); key('rocket', 'KeyG', 'Rocket'); key('fire', 'KeyF', 'Fire mission / direct fire'); key('shell', 'Shift+KeyF', 'Shell'); key('unload', 'KeyU', 'Dismount'); key('drone', 'KeyK', 'Drone');
key('clear', 'Shift+KeyC', 'Clear house'); key('breach', 'Shift+KeyG', 'Blow wall'); key('secure', 'Shift+KeyV', 'Secure'); key('bound', 'Shift+KeyB', 'Bound, on or off'); key('ambush', 'Shift+KeyH', 'Ambush'); key('fly', 'Shift+KeyK', 'Fly it yourself (drone)'); key('scope', 'Shift+KeyE', 'Shoot through a scope or gun sight'); key('man', 'Shift+KeyQ', 'Lead one man yourself'); key('rearm', 'Shift+KeyM', 'Auto re-arm, on or off'); key('thrift', 'Shift+KeyN', 'Preserve ammo, on or off');
key('merge', 'Shift+KeyS', 'Merge into one squad'); key('split', 'Shift+KeyX', 'Split the squad'); key('disband', 'Delete', 'Disband, give back, pull down');
key('turn', 'KeyR', 'Reverse (hold, right click) / turn a building', { hold: 1 });
group('build', 'Building');
key('wheel', 'KeyB', 'Build menu'); key('pulldown', 'KeyJ', 'Pull down'); key('undo', ['Backspace', 'Ctrl+KeyZ'], 'Undo last piece', { repeat: 1 }); key('enter', ['Enter', 'NumpadEnter'], 'Confirm / open chat'); for (let i = 1; i < 5; i++) key('tab' + i, 'Alt+Digit' + i, ['Bases', 'Defences', 'Infantry', 'Vehicles'][i - 1]);
group('game', 'Game');
key('pause', ['Space', 'Pause'], 'Pause'); key('strike', 'KeyP', 'Aim the next strike'); key('drones', 'Shift+KeyD', 'All drones'); key('dronecam', 'Shift+KeyP', 'Drone camera beside the map'); key('slower', 'BracketLeft', 'Slower'); key('faster', 'BracketRight', 'Faster'); key('under', 'Shift+KeyU', 'Tunnels / surface'); key('startnow', 'Shift+Enter', 'Next wave now'); key('log', 'Shift+KeyL', 'Radio log'); key('ping', 'KeyY', 'Ping'); key('map', 'KeyM', 'Big map'); key('players', 'KeyO', 'Players'); key('panel', 'Backslash', 'Hide the right panel'); key('save', 'F5', 'Quick save'); key('load', 'F9', 'Quick load'); key('menu', 'Escape', 'Cancel / menu');
addText(TX);
export const ACTIONS = D, GROUPS = G;
// Ready-made alternative for players used to Space = latest event: keys.preset('classic')
export const PRESETS = { standard: {}, classic: { pause: ['KeyP', 'Pause'], event: ['Space'], strike: ['KeyI'] } };

const MODS = { ControlLeft: 1, ControlRight: 1, ShiftLeft: 1, ShiftRight: 1, AltLeft: 1, AltRight: 1, MetaLeft: 1, MetaRight: 1 };
// 'Ctrl+Shift+KeyA' for an event; the modifier keys themselves have no prefix
export const comboOf = e => MODS[e.code] ? e.code : (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Shift+' : '') + e.code;
const NAME = { Space: 'Space', Escape: 'Esc', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', ShiftLeft: 'Shift', ShiftRight: 'Shift', AltLeft: 'Alt', AltRight: 'Alt', ArrowUp: '\u2191', ArrowDown: '\u2193', ArrowLeft: '\u2190', ArrowRight: '\u2192', PageUp: 'PgUp', PageDown: 'PgDn', Delete: 'Del', Backspace: 'Bksp', Enter: 'Enter', NumpadEnter: 'Num Enter', Tab: 'Tab', Home: 'Home', End: 'End', Insert: 'Ins', Pause: 'Pause',
  Equal: '+', Minus: '-', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backquote: '`' };

export class Keys {
  constructor(settings = null) { this.st = settings; this.map = new Map(); this.down = new Set(); this.eaten = new Set(); this.layout = null; this.over = {}; this.build(); this.off = settings?.on?.('keys', b => { this.over = b || {}; this.build(); this.onchange?.(); }); navigator.keyboard?.getLayoutMap?.().then(m => { this.layout = m; this.onchange?.(); }).catch(() => {}); }
  combos(id) { const o = this.over[id]; return Array.isArray(o) ? o : D[id]?.keys || []; }
  build() { this.map.clear(); for (const id in D) for (const c of this.combos(id)) if (c && !this.map.has(c)) this.map.set(c, id); }
  put(id, list) { const o = { ...this.over }; if (list) o[id] = list; else delete o[id]; if (this.st?.set) this.st.set('keys', o); else { this.over = o; this.build(); this.onchange?.(); } } // the settings store answers through on('keys')
  // --- live state
  press(e, tool = false) {
    if (!e.code) return null; const v = tool && D[this.map.get(e.code)], c = v?.hold && v.group === 'view' ? e.code : comboOf(e), id = this.map.get(c) || null, d = id && D[id]; this.down.add(e.code); if (d && !d.hold) this.eaten.add(e.code); else this.eaten.delete(e.code);
    if (d && (!e.repeat || d.repeat)) return id; if (!d && !MODS[e.code]) { const p = this.map.get(e.code); if (p && D[p].hold) return e.repeat ? null : p; } return null; // hold keys work under any modifier
  }
  release(e) { this.down.delete(e.code); this.eaten.delete(e.code); return this.map.get(e.code) || null; }
  clear() { this.down.clear(); this.eaten.clear(); }
  held(id) { for (const c of this.combos(id)) if (this.down.has(c) && !this.eaten.has(c)) return true; return false; }
  ours(e) { return this.map.has(comboOf(e)) || (this.map.has(e.code) && D[this.map.get(e.code)].hold); }
  // --- rebinding
  clash(combo, except) { const o = this.map.get(combo); return o && o !== except ? o : null; }
  bind(id, slot, combo, force = false) { if (!D[id]) return { ok: false }; const o = this.clash(combo, id); if (o && !force) return { ok: false, clash: o }; if (o) this.put(o, this.combos(o).filter(c => c !== combo)); const k = this.combos(id).slice(); k[slot] = combo; this.put(id, k.filter(Boolean)); return { ok: true, clash: o }; }
  preset(name) { this.reset(); for (const [id, k] of Object.entries(PRESETS[name] || {})) this.put(id, k); }
  reset(id) { for (const k of id ? [id] : Object.keys(this.over)) this.put(k, null); }
  // --- names
  capOf(combo) { return combo.split('+').map(k => { const m = /^Key([A-Z])$/.exec(k), d = /^Digit(\d)$/.exec(k); if (m) return (this.layout?.get(k) || m[1]).toUpperCase(); if (d) return d[1]; return NAME[k] || k.replace('Numpad', 'Num '); }).join('+'); }
  label(id, slot = 0) { const c = this.combos(id)[slot]; return c ? this.capOf(c) : ''; }
  name(id) { return t('key.' + id); }
  list() { return Object.keys(G).map(g => ({ id: g, name: t('keys.' + g), rows: G[g].map(id => ({ id, name: this.name(id), keys: this.combos(id), caps: this.combos(id).map(c => this.capOf(c)), changed: !!this.over[id] })) })); }
}
