// Building blocks of the screens outside the battle: element builder, option rows, sliders, tabs, emblems, and the focus handling that makes every screen work with mouse, keyboard and controller alike.
//   h('div.mrow.f', { onclick, title }, child, 'text')      element with classes; null children are skipped
//   row({ label, value, help, step: d => ..., })            grey label left, white value right. Click or right arrow = next, right click or left arrow = previous
//   bar({ label, value, min, max, step, help, set })        the same with a line to drag. The arrows of both are always visible and are buttons themselves
//   entry({ title, text, tag, help, go })                   entry of a list: capitals, below it one grey line, a hairline under both. tag = small word at its right end
//   new Focus(root, { back, sound, tabs })                  arrows walk to the nearest control in that direction, Enter presses, Esc goes back, Q / E or the shoulder buttons change the tab
// A control that takes part in the walk has the class f. The one the player is on has the class cur, no matter whether the mouse or the keys brought him there.
import { t } from './text.js';

// Long German names (Panzerabwehrtrupp) may be broken where their last word begins, with a hyphen that only shows there. Other languages are left alone, their words are short
const LAST = /(\p{L}{4})(?=(?:trupp|paar|fahrzeug|hubschrauber|platz|zentrum|graben|wagen|werfer|panzer|lager|sperren|zelt|teppich|angriff|schlag|transporter|rakete|drohne|schützen|abwurf|quartier|kräfte|besatzung|kanone|einstieg|kaserne)\p{L}{0,4}(?:\P{L}|$))/giu;
export const soft = s => s.length > 12 ? s.replace(LAST, '$1\u00ad') : s;
export function h(sel, props, ...kids) {
  const [tag, ...cn] = sel.split('.'), e = document.createElement(tag || 'div'); if (cn.length) e.className = cn.join(' '); if (tag === 'button') { e.type = 'button'; }
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const k in props || {}) { const v = props[k]; if (v === undefined || v === null || v === false) continue; if (k === 'html') e.innerHTML = v; else if (k === 'style' && typeof v === 'object') for (const s in v) s[0] === '-' ? e.style.setProperty(s, v[s]) : e.style[s] = v[s]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  put(e, kids); return e;
}
export function put(e, ...kids) { for (const k of kids.flat(9)) if (k !== null && k !== undefined && k !== false) e.append(k); return e; }
export const fill = (e, ...kids) => { e.replaceChildren(); return put(e, ...kids); };
export const html = s => { const d = document.createElement('span'); d.className = 'ico'; d.innerHTML = s; return d; };
export const btn = (label, onclick, cls = '', o = {}) => h('button.of-btn.f' + (cls ? '.' + cls : ''), { onclick, ...o }, label);

// The little arrows beside a value: a click on the left one goes back, on the right one (or anywhere else on the row) goes on
export const arrow = d => h('span.ar', { 'data-d': String(d), 'aria-hidden': 'true' }, d < 0 ? '‹' : '›'), arrowOf = ev => +(ev.target.closest?.('.ar')?.dataset.d || 0);

// --- option rows -----------------------------------------------------------------------------------------------------------
// el.set(text) changes the value, el.step(d) turns it. off = shown but not changeable.
export function row({ label, value = '', help, step, press, off, cls = '', extra }) {
  const v = h('span.v', value), e = h('button.mrow.f' + (cls ? '.' + cls : ''), { 'data-help': help, 'data-step': step && !off ? '1' : null, disabled: !!off }, h('span.k', label), extra || null, step && !off ? arrow(-1) : null, v, step && !off ? arrow(1) : null);
  e.set = s => { v.replaceChildren(s); }; e.step = d => { step?.(d); }; if (step) { e.addEventListener('click', ev => { sound(e, 'ui_tab'); step(arrowOf(ev) || 1); }); e.addEventListener('contextmenu', ev => { ev.preventDefault(); sound(e, 'ui_tab'); step(-1); }); } else if (press) e.addEventListener('click', () => press(e)); return e;
}
// A row that turns through a list of values
export function pick({ label, values, get, set, text = String, help, off, cls }) { let e; const turn = d => { const i = values.indexOf(get()), n = values.length; set(values[((i < 0 ? 0 : i) + d + n) % n]); e.set(text(get())); }; e = row({ label, value: text(get()), help, step: values.length > 1 ? turn : null, off, cls }); e.sync = () => e.set(text(get())); return e; }
export function bar({ label, get, set, min = 0, max = 100, step = 5, text = v => String(v), help, off }) {
  const line = h('i.mbar', h('b')), v = h('span.v', text(get())), e = h('div.mrow.mslide.f', { tabindex: '0', role: 'slider', 'aria-label': label, 'aria-valuemin': String(min), 'aria-valuemax': String(max), 'data-help': help, 'data-step': '1', onclick: ev => { const d = arrowOf(ev); if (d) e.step(d); } }, h('span.k', label), line, arrow(-1), v, arrow(1));
  const show = () => { const x = get(); line.firstChild.style.width = (x - min) / (max - min) * 100 + '%'; v.textContent = text(x); e.setAttribute('aria-valuenow', String(x)); }, to = x => { x = Math.max(min, Math.min(max, Math.round(x / step) * step)); if (x !== get()) { set(x); show(); return true; } return false; };
  e.step = d => { if (to(get() + d * step)) sound(e, 'ui_tab'); }; e.sync = show; const at = ev => { const r = line.getBoundingClientRect(); to(min + (ev.clientX - r.left) / r.width * (max - min)); }; line.addEventListener('pointerdown', ev => { if (off) return; ev.preventDefault(); line.setPointerCapture(ev.pointerId); line.onpointermove = at; at(ev); }); line.addEventListener('pointerup', () => { line.onpointermove = null; sound(e, 'ui_tab'); }); e.addEventListener('wheel', ev => { ev.preventDefault(); e.step(ev.deltaY < 0 ? 1 : -1); }, { passive: false }); show(); return e;
}
export function entry({ id, title, text, tag, help, go, cls = '', first, on }) { const e = h('button.ent.f' + (cls ? '.' + cls : '') + (on ? '.on' : ''), { 'data-id': id, 'data-help': help, 'data-first': first ? '' : null, onclick: ev => { sound(e, 'ui_click'); go(ev); } }, h('span.ent-t', h('b', title), tag ? h('i', tag) : null), text ? h('span.ent-d', text) : null); return e; }
export function tabs(list, cur, onpick, cls = '') { const e = h('div.mtabs' + (cls ? '.' + cls : ''), { role: 'tablist' }), B = list.map(([id, name]) => h('button.mtab.f', { role: 'tab', 'data-id': id, onclick: () => { if (e.cur !== id) { sound(e, 'ui_tab'); e.go(id); } } }, name)); put(e, B); e.cur = null; e.ids = list.map(q => q[0]); e.go = id => { e.cur = id; for (const b of B) { const on = b.dataset.id === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); } onpick(id); }; if (cur !== undefined) queueMicrotask(() => { if (e.cur === null) e.go(cur); }); return e; }
// Sounds go up to the shell as an event, so that parts need no reference to it
export const sound = (e, id) => e.dispatchEvent(new CustomEvent('ofsound', { bubbles: true, detail: id }));
export const say = (e, text) => e.dispatchEvent(new CustomEvent('ofhelp', { bubbles: true, detail: text }));

// Signs that icons.js of the HUD does not have, on the same 24 grid
const ICO = { plus: '<path d="M12 4v16M4 12h16" fill="none" stroke="currentColor" stroke-width="2"/>', find: '<path d="M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.300 15.300L21 21" fill="none" stroke="currentColor" stroke-width="2.200"/>', keys: '<path d="M2.500 6h19v12h-19z" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linejoin="round"/><path d="M6 9.500h1.800M10 9.500h1.800M14 9.500h1.800M17.500 9.500h.8M6 12.300h1.800M10 12.300h1.800M14 12.300h1.800M17.500 12.300h.8M8 15.200h8" stroke="currentColor" stroke-width="1.700"/>' };
export const ico = n => html(`<svg viewBox="0 0 24 24" aria-hidden="true">${ICO[n]}</svg>`);

// --- emblems of the three armies: own signs, one colour, drawn on a 48 grid ------------------------------------------------
const EM = {
  west: '<path d="M24 3l17 6v13c0 11-7 19-17 23C14 41 7 33 7 22V9z" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M14 30l10-9 10 9M14 22l10-9 10 9" fill="none" stroke="currentColor" stroke-width="3.4"/>',
  east: '<path d="M24 3l18.2 10.5v21L24 45 5.8 34.5v-21z" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M14 33V19M24 36V12M34 33V19" fill="none" stroke="currentColor" stroke-width="4"/><path d="M11.500 37h25" stroke="currentColor" stroke-width="2.4"/>',
  rebel: '<circle cx="24" cy="24" r="20.500" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M8.500 32l9-12 6 7 7-11 9 16z" fill="currentColor"/><path d="M15 38h18" stroke="currentColor" stroke-width="2.6"/>',
};
export const emblem = (f, cls = '') => { const s = document.createElement('span'); s.className = 'emb ' + f + (cls ? ' ' + cls : ''); s.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${EM[f] || EM.west}</svg>`; return s; };

// --- walking through a screen with keys or a controller ---------------------------------------------------------------------
const box = e => e.getBoundingClientRect(), seen = e => { if (e.disabled) return false; const r = box(e); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
export class Focus {
  constructor(root, { back, sound: snd, help } = {}) { this.root = root; this.stack = []; this.back = back; this.snd = snd || (() => {}); this.help = help || (() => {}); this.cur = null; this.keysUsed = false; this.pad = {}; this.on = true;
    root.addEventListener('pointermove', e => { this.keysUsed = false; const f = e.target.closest?.('.f'); if (f && f !== this.cur && this.scope().contains(f)) { this.set(f, false); this.snd('ui_hover'); } }); root.addEventListener('pointerleave', () => this.clear()); root.addEventListener('pointerout', e => { if (!this.keysUsed && this.cur && e.target.closest?.('.f') === this.cur && !this.cur.contains(e.relatedTarget)) this.clear(); }); root.addEventListener('focusin', e => { const f = e.target.closest?.('.f'); if (f && f !== this.cur) this.set(f, false, true); });
    this.keydown = e => this.key(e); addEventListener('keydown', this.keydown, true); this.poll = setInterval(() => this.gamepad(), 40); }
  dispose() { removeEventListener('keydown', this.keydown, true); clearInterval(this.poll); }
  // the innermost open dialog, else the whole screen
  scope() { return this.stack.at(-1) || this.root; }
  push(e) { this.stack.push(e); this.clear(); } pop(e) { this.stack = this.stack.filter(q => q !== e); this.clear(); }
  all() { return [...this.scope().querySelectorAll('.f')].filter(seen); }
  clear() { this.cur?.classList.remove('cur'); this.cur = null; this.help(''); }
  set(f, focus = true, quiet) { if (this.cur !== f) { this.cur?.classList.remove('cur'); this.cur = f; f?.classList.add('cur'); } this.help(f?.dataset.help || f?.closest?.('[data-help]')?.dataset.help || ''); if (f && focus) { f.focus?.({ preventScroll: true }); f.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); } }
  first() { const L = this.all(); return L.find(e => e.dataset.first !== undefined) || L[0]; }
  // nearest control in a direction: distance along the way counts once, distance to the side twice; controls that overlap in the cross direction are preferred
  move(dx, dy) { const L = this.all(); if (!L.length) return; if (!this.cur || !L.includes(this.cur)) { this.set(this.first()); return; } const a = box(this.cur), ax = (a.left + a.right) / 2, ay = (a.top + a.bottom) / 2; let best = null, bd = 1e9; for (const e of L) { if (e === this.cur) continue; const b = box(e), x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2, along = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : dy > 0 ? b.top - a.bottom : a.top - b.bottom, mid = dx ? (x - ax) * dx : (y - ay) * dy; if (mid <= 1 || along < -Math.min(a.width, b.width, a.height, b.height) * .6) continue; const over = dx ? Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) : Math.min(a.right, b.right) - Math.max(a.left, b.left), side = over > 0 ? 0 : -over, d = Math.max(0, along) + side * 2.4 + (dx ? Math.abs(y - ay) : Math.abs(x - ax)) * .12; if (d < bd) { bd = d; best = e; } } if (best) { this.set(best); this.snd('ui_hover'); } }
  step(d) { const c = this.cur; if (c?.dataset.step && c.step) { c.step(d); this.snd('ui_tab'); return true; } return false; }
  tab(d) { const T = this.scope().querySelector('.mtabs'); if (!T?.ids) return; const i = T.ids.indexOf(T.cur); this.snd('ui_tab'); T.go(T.ids[(i + d + T.ids.length) % T.ids.length]); this.clear(); }
  // Enter without a highlight made by the keys (loose = the mouse only happens to lie on something): in a small window the golden button, a red one and a page first show what the next Enter will press
  press(loose) { let c = this.cur; if (!c || loose && this.stack.length) { const g = this.stack.at(-1)?.querySelector('.dlg-b .go:not(:disabled)') || this.stack.at(-1)?.querySelector('.dlg-b [data-first]:not(:disabled)'); if (g && !g.matches('.bad')) c = g; else if (!c) { this.set(g || this.first()); return; } } if (c.matches('input,textarea')) { c.focus(); return; } c.click(); }
  key(e) {
    if (!this.on || e.defaultPrevented || this.root.offsetParent === null && !this.stack.length) return; if (this.capture && !this.stack.length) { this.capture(e); return; } /* a small window on top has the keys for itself */ const typing = e.target.matches?.('input,textarea'), k = e.key; if (e.ctrlKey || e.metaKey || e.altKey) return; const eat = () => { e.preventDefault(); e.stopPropagation(); this.keysUsed = true; };
    if (k === 'Escape') { eat(); if (typing && e.target.dataset.esc === undefined && !this.stack.length) { e.target.blur(); return; } this.back?.(); return; } if (typing) { if (k === 'Enter') { e.stopPropagation(); e.target.dispatchEvent(new CustomEvent('enter')); } else if ((k === 'ArrowDown' || k === 'ArrowUp') && e.target.tagName === 'INPUT') { eat(); this.move(0, k === 'ArrowDown' ? 1 : -1); } return; }
    switch (k) { case 'ArrowUp': eat(); this.move(0, -1); break; case 'ArrowDown': eat(); this.move(0, 1); break; case 'ArrowLeft': eat(); if (!this.step(-1)) this.move(-1, 0); break; case 'ArrowRight': eat(); if (!this.step(1)) this.move(1, 0); break; case 'Enter': case ' ': { const loose = !this.keysUsed; eat(); if (!e.repeat) this.press(loose && k === 'Enter'); break; } case 'q': case 'Q': case 'PageUp': eat(); this.tab(-1); break; case 'e': case 'E': case 'PageDown': eat(); this.tab(1); break; case 'Tab': { eat(); const L = this.all(), i = L.indexOf(this.cur); if (L.length) this.set(L[(i + (e.shiftKey ? -1 : 1) + L.length) % L.length]); break; } case 'Backspace': eat(); this.back?.(); break; }
  }
  // standard controller: cross or left stick walks, A presses, B goes back, shoulder buttons change the tab
  gamepad() { if (!this.on || document.hidden || !document.hasFocus()) return; const g = [...(navigator.getGamepads?.() || [])].find(q => q?.connected); if (!g) return; const now = performance.now(), b = i => g.buttons[i]?.pressed, ax = g.axes[0] || 0, ay = g.axes[1] || 0, S = { up: b(12) || ay < -.6, down: b(13) || ay > .6, left: b(14) || ax < -.6, right: b(15) || ax > .6, a: b(0), b: b(1), l: b(4), r: b(5) }, P = this.pad; if (this.root.offsetParent === null && !this.stack.length) { this.pad = { ...S, held: true }; return; } for (const k in S) { const was = P[k], rep = ['up', 'down', 'left', 'right'].includes(k) && S[k] && now > (P['t' + k] || 0); if (S[k] && (!was || rep)) { P['t' + k] = now + (was ? 110 : 380); this.keysUsed = true; ({ up: () => this.move(0, -1), down: () => this.move(0, 1), left: () => this.step(-1) || this.move(-1, 0), right: () => this.step(1) || this.move(1, 0), a: () => this.press(), b: () => this.back?.(), l: () => this.tab(-1), r: () => this.tab(1) })[k](); } P[k] = S[k]; } }
}

// --- small things ----------------------------------------------------------------------------------------------------------
export const when = ms => { const d = new Date(ms), now = new Date(), two = n => String(n).padStart(2, '0'), time = two(d.getHours()) + ':' + two(d.getMinutes()), day = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(), y = new Date(now); y.setDate(now.getDate() - 1); return day(d, now) ? t('when.today', { t: time }) : day(d, y) ? t('when.yesterday', { t: time }) : `${d.getDate()} ${t('month.' + d.getMonth())}${d.getFullYear() === now.getFullYear() ? '' : ' ' + d.getFullYear()}, ${time}`; };
export async function copyText(s) { try { await navigator.clipboard.writeText(s); return true; } catch { const a = h('textarea', { style: { position: 'fixed', opacity: '0' } }); a.value = s; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* refused */ } a.remove(); return ok; } }
export function saveFile(name, blob) { const u = URL.createObjectURL(blob), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
export function openFile(accept) { return new Promise(ok => { const i = h('input', { type: 'file', accept, style: { display: 'none' } }); i.addEventListener('change', () => { ok(i.files[0] || null); i.remove(); }); i.addEventListener('cancel', () => { ok(null); i.remove(); }); document.body.append(i); i.click(); }); }
