// The frame around the battle: owns every screen that is not the HUD and switches between them.
//
//   const sh = new Shell(root, { audio, onStart, onReplay, onLoad, net, worker, version });  sh.home();
//     root       an element that covers the window, above the canvas and the HUD
//     audio      { ui(id), music?(mood) }   ids of audio-bible.md; mood 'menu' | 'desk' | 'win' | 'loss' | null
//     onStart(opt, how)   begin a battle: opt from modes-def.js. Show progress with sh.loading(opt), then sh.close(). how is undefined, or { me, rec, campaign: { id, label, finish(w) }, onStart(game) }: onStart is called when the battle runs
//     onLoad(entry)   go on with a saved battle, onReplay(entry) watch one: entry from library.js, entry.data holds what main.js stored
//     net        multiplayer connection, interface at the top of lobby.js
//     assets     folder of the assets as seen from the page, default 'assets/'
//     worker     where mapworker.js lies (url, or function that returns a Worker, or null for none). Default: right for the development server and for a file beside the page
//   sh.setBackdrop(el, tell)  canvas of the running game to show behind the menus, once its first picture is drawn (null = take it away). tell({ fps, level, w, h, dpr }) says how much work it is worth at the moment, see backdrop.js
//   sh.loading(opt)           -> { stage(id, share), progress(0..1), done(), fail(error) }   see loading.js
//   sh.pause(ctx)             opens the pause menu over the battle. ctx = { w, me, speed, onResume(), onSave(name) -> Promise, onRestart(), onSurrender(), onQuit(), canSave }   see pause.js
//   sh.waiting(o)             network battle: the card with everybody who is still loading. o = { guests: () => net.room.guests, onLeave() }
//   sh.end(ctx)               the end of the battle: bars, lettering, report. ctx = { w, me, opt, stats, onAgain(), onQuit(), onReplay(), onStay() }   see endscreen.js
//   sh.open(name, arg)  sh.back()  sh.home(name)  sh.close()     screens: title, single, maps, gen, side, rules (arg = mode, rules: { mode, at }), lessons, campaign, saves, bench, multi, lobby, war (the online front, arg = sector; online/front.js), hall (its people, their talk and all open battles; online/hall.js), library, manual, settings, keys, credits, editor, edit (arg { map, id, name, mode }), report (arg { S, me, opt, ctx }: also for a finished recording)
//   sh.isOpen                 true while any of these screens covers the battle (then the game must not listen to keys)
//   sh.settings, sh.library   the two stores
import { installStyle, addCss, assetUrl } from './style.js';
import { settings, store, applyPageSettings } from './settings.js';
import { Focus, h, btn, fill, put, html } from './kit.js';
import { Backdrop, BD_CSS } from './backdrop.js';
import { MapMaker } from './papermap.js';
import { loadPictures } from './pictures.js';
import { Library } from './library.js';
import { buildOpt, newSetup, repair } from './modes-def.js';
import { t } from './text.js';
import './text-menu.js';
import { BASE_CSS } from './shell-css.js';
import { scope, legible } from './scope.js';
import { loadCardIndex } from './icons.js';
import { titleScreen, singleScreen, LOGO_CSS, MENU_CSS } from './menu.js';
import { mapsScreen, generatorScreen, MAPS_CSS } from './maps.js';
import { sideScreen, rulesScreen, lessonScreen, SETUP_CSS } from './setup.js';
import { settingsScreen, SET_CSS } from './settings-ui.js';
import { hotkeysScreen, HOTKEYS_CSS } from './hotkeys.js';
import { setLang } from './lang.js';
import { loadingScreen, LOAD_CSS } from './loading.js';
import { goesOn, pauseScreen, PAUSE_CSS } from './pause.js';
import { endScreen, END_CSS } from './endscreen.js';
import { reportScreen, REPORT_CSS, grit } from './report.js';
import { manualScreen, creditsScreen, HELP_CSS } from './help.js';
import { libraryScreen, savesScreen, LIB_CSS } from './library.js';
import { multiScreen, waitScreen, attachNet, LOBBY_CSS, parting, stands } from './lobby.js';
import { benchScreen, BENCH_CSS } from './bench.js';
import { campaignScreen, campaignOf, DESK_CSS } from './desk.js';
import { editorScreen, editScreen, EDITOR_CSS } from './editor.js';
import { warScreen, WAR_CSS } from './online/front.js';
import { ENTER_CSS } from './online/enter.js';
import { hallScreen, HALL_CSS } from './online/hall.js';
import { SHEET_CSS } from './online/sheet.js';
import { meScreen, ME_CSS } from './online/me.js';
import { ranksScreen, RANKS_CSS } from './online/ranks.js';
import { alliesScreen, ALLIES_CSS } from './online/allies.js';
import { chartsScreen, CHARTS_CSS } from './online/charts.js';
import { lobbyScreen, ROOM_CSS } from './online/room.js';
import { AFTER_CSS, unsigned, who } from './online/after.js';
import { TALK_CSS } from './online/talk.js';
import { PERSON_CSS } from './online/person.js';
import { RING_CSS } from './online/ring.js';
import { canWar, warAt } from './online/war.js';

// The setting 'less motion' (class on the page itself, see applyPageSettings): everything arrives at once and stands still, in the menus and in the HUD
const CALM_CSS = ['.ofs', '.of'].map(r => `.calm ${r} *,.calm ${r} *::before,.calm ${r} *::after`).join() + '{animation-duration:.01s!important;animation-delay:0s!important;animation-iteration-count:1!important;transition-duration:.01s!important}';
// A whole page over a running battle (options, saved games, hotkeys, wiki): nothing of the battle display and of the signs over the units shines through. visibility and not opacity: that one fades for half a second (index.html, for the end of a battle)
const COVER_CSS = '.of-covered #ui,.of-covered #ui *,.of-covered #marks{visibility:hidden!important}';
// The pages of the online world: while one of them is open the address says so (…#war, with a sector of the front …#war=31), and whoever loads it again or passes it on is there at once
const WAR = new Set(['war', 'hall']), inHash = () => { const m = /^#war(?:=(\d{1,2}))?$/.exec(globalThis.location?.hash || ''); return m && { sector: m[1] !== undefined && +m[1] < 75 ? +m[1] : undefined }; };
const inWar = (on, id = -1) => { try { const h = location.hash, to = on ? '#war' + (id >= 0 ? '=' + id : '') : ''; if (h !== to && (on ? !/^#join/.test(h) : inHash())) history.replaceState(null, '', to || location.pathname + location.search); } catch { /* a page without an address */ } };
const SCREENS = { title: titleScreen, single: singleScreen, maps: mapsScreen, gen: generatorScreen, side: sideScreen, rules: rulesScreen, lessons: lessonScreen, campaign: campaignScreen, multi: multiScreen, lobby: lobbyScreen, wait: waitScreen, library: libraryScreen, saves: savesScreen, bench: benchScreen, manual: manualScreen, settings: settingsScreen, keys: hotkeysScreen, credits: creditsScreen, editor: editorScreen, edit: editScreen, war: warScreen, hall: hallScreen, me: meScreen, ranks: ranksScreen, allies: alliesScreen, charts: chartsScreen, loading: loadingScreen, pause: pauseScreen, end: endScreen, report: reportScreen };

export class Shell {
  constructor(root, o = {}) {
    installStyle(o.assets === undefined ? {} : { assets: o.assets }); addCss('shell', scope(legible(BASE_CSS() + BD_CSS + LOGO_CSS + MENU_CSS + SETUP_CSS + MAPS_CSS + SET_CSS + HOTKEYS_CSS + LOAD_CSS + PAUSE_CSS + END_CSS + REPORT_CSS() + LIB_CSS + HELP_CSS + LOBBY_CSS + BENCH_CSS + DESK_CSS + EDITOR_CSS + WAR_CSS + ENTER_CSS + TALK_CSS + PERSON_CSS + RING_CSS + HALL_CSS + SHEET_CSS + ME_CSS + RANKS_CSS + ALLIES_CSS + CHARTS_CSS + ROOM_CSS + AFTER_CSS)) + CALM_CSS + COVER_CSS); root.style.setProperty('--grit', grit()); applyPageSettings(); setLang(settings.get('lang')); settings.on((k, v) => { if (k === 'lang') { setLang(v); this.redraw(); } }); this.o = o; this.root = root; this.settings = settings; this.store = store; this.version = o.version || '0.1'; this.library = o.library || new Library(); this.library.version = this.version; this.net = o.net || null; root.classList.add('of', 'ofs');
    this.maker = new MapMaker({ worker: o.worker }); this.bd = new Backdrop({ maker: this.maker, version: o.version }); this.holder = h('div.ofs-scr'); this.top = h('div.ofs-top'); this.toasts = h('div.ofs-toast', { 'aria-live': 'polite' }); root.append(this.bd.el, this.holder, this.top, this.toasts); this.stack = []; this.dialogs = [];
    this.focus = new Focus(root, { back: () => this.back(true), sound: id => this.sound(id), help: s => { const e = this.holder.querySelector('.hlp'); if (e) e.textContent = s || e.dataset.idle || ''; } }); root.addEventListener('ofsound', e => this.sound(e.detail)); root.addEventListener('ofhelp', e => this.focus.help(e.detail)); root.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
    // a list that goes on below its lower edge fades out there, so that nobody takes the last visible line for the last one
    let due = 0; const later = () => { due ||= requestAnimationFrame(edge); }, size = globalThis.ResizeObserver ? new ResizeObserver(later) : null, edge = () => { due = 0; for (const e of root.querySelectorAll('.scr,.rp-tl,.rp-sc,.rp-roll')) { const more = e.scrollHeight - e.clientHeight - e.scrollTop > 8; if (more !== e.hasAttribute('data-more')) { if (more) e.style.setProperty('--pb', getComputedStyle(e).paddingBottom); /* the arrow stands on the very edge, not above the inner margin */ e.toggleAttribute('data-more', more); } size?.observe(e); } }; new MutationObserver(later).observe(root, { childList: true, subtree: true }); root.addEventListener('scroll', later, true);
    // the second click of a double click was meant for the page before: what lies under the mouse right after a page or a small window has opened or closed does not hear it
    this.since = -999; const late = e => { if (e.isTrusted && e.timeStamp - this.since < 250) { e.preventDefault(); e.stopPropagation(); } }; for (const k of ['click', 'dblclick']) root.addEventListener(k, late, true);
    // a page that draws itself anew between pressing and letting go (a clock, a list that comes in over the net) takes the button away under the finger, and the browser gives the click to nobody: the one that stands there now gets it, if it is the same one
    const B = 'button,[role=button],a', same = (a, b) => a.g && b.g ? a.g.id === b.g.id : a.className === b.className && a.textContent.slice(0, 40) === b.textContent.slice(0, 40); let held = null; root.addEventListener('pointerdown', e => { held = e.button === 0 ? e.target.closest?.(B) : null; }, true);
    root.addEventListener('pointerup', e => { const a = held; held = null; if (!a || a.isConnected || e.button !== 0) return; const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(B); if (b && root.contains(b) && !b.disabled && same(a, b)) b.click(); }, true);
    root.hidden = true; this.ready = Promise.all([loadPictures(), loadCardIndex()]).catch(() => {}); this.library.ready?.catch(() => {}); attachNet(this); globalThis.addEventListener?.('hashchange', () => { const w = inHash(), top = this.stack.at(-1); if (!w || !this.isOpen || !canWar(this)) return; if (top?.name === 'war' && w.sector !== undefined) top.at(w.sector); else if (!this.stack.some(s => WAR.has(s.name))) this.home('war', w.sector); });
    // nothing half finished: the word "unsaved" does not exist, settings and setups are stored at every change
  }
  get isOpen() { return !this.root.hidden; }
  get audio() { return this.o.audio; } set audio(a) { this.o.audio = a; }
  sound(id) { try { this.o.audio?.ui?.(id); } catch { /* a missing sound never stops a button */ } }
  music(m) { try { this.o.audio?.music?.(m); } catch { /* same */ } }
  setBackdrop(el, tell) { this.bd.set(el, tell); }

  // --- screens -----------------------------------------------------------------------------------------------------------
  // name = key of SCREENS. The old screen stays in memory under the new one, so that Back finds it as it was left.
  open(name, arg, { replace, silent } = {}) {
    const make = SCREENS[name]; if (!make) throw new Error('no screen ' + name); const old = this.stack.at(-1); if (name === 'lessons') this.toFront = this.stack.some(s => s.name === 'war'); const s = make(this, arg) || {}; s.name = name; s.arg = arg; if (replace && old) { this.stack.pop(); this.drop(old); } else if (old) { old.hide?.(); old.el.remove(); } this.stack.push(s); this.present(s, 'in'); if (!silent && old && !replace) this.sound('ui_confirm'); return s; }
  present(s, dir) {
    this.since = performance.now(); if (s.name === 'title') this.toFront = false; this.root.hidden = false; this.root.classList.toggle('over', !!s.over); this.cover(!!s.over && s.el.matches('.pg,.pa')); this.holder.replaceChildren(s.el); s.el.classList.remove('in', 'out'); void s.el.offsetWidth; if (dir) s.el.classList.add(dir); this.bd.shade(s.shade || 'page'); this.bd.el.hidden = !!s.over; if (s.over || s.shade === 'dark') this.bd.stop(); else this.bd.start(); this.focus.clear(); if (WAR.has(s.name) || ['title', 'single', 'multi'].includes(s.name)) { inWar(this.warring = WAR.has(s.name)); warAt(this, this.warring ? s.name : ''); } s.show?.(); if (s.music !== undefined) this.music(s.music); document.title = s.title ? `${s.title} · ${t('game')}` : t('game'); this.searchStrip?.(); }
  cover(on) { document.documentElement.classList.toggle('of-covered', on); }
  // everything again in another language: the same screens, the same tabs (arg), the highlight on the same control
  redraw() { if (!this.stack.length) return; const L = this.stack.map(s => [s.name, s.arg]), i = this.focus.all().indexOf(this.focus.cur), y = [...this.holder.querySelectorAll('.scr')].map(e => e.scrollTop); while (this.stack.length) this.drop(this.stack.pop()); L.forEach(([n, a]) => { const s = SCREENS[n](this, a) || {}; s.name = n; s.arg = a; this.stack.push(s); }); this.present(this.stack.at(-1), ''); queueMicrotask(() => { this.holder.querySelectorAll('.scr').forEach((e, k) => { e.scrollTop = y[k] || 0; }); const f = this.focus.all()[i]; if (f) this.focus.set(f, this.focus.keysUsed); }); }
  drop(s) { s.hide?.(); s.dispose?.(); s.el.remove(); }
  back(byKey) {
    if (this.dialogs.length) { this.dialogs.at(-1).close(null); return; } const s = this.stack.at(-1); if (!s) return; if (s.back?.(byKey)) return; if (this.stack.length < 2) return; this.sound('ui_deny'); this.stack.pop(); this.drop(s); this.present(this.stack.at(-1), 'out'); }
  // Back to a page that lies further down, or up to it when it is not there: the way into the lobby in which this player still stands (lobby.js, toRoom)
  backTo(name) { for (const d of [...this.dialogs]) d.close(null); const i = this.stack.findIndex(s => s.name === name); if (i < 0) return this.open(name); if (i === this.stack.length - 1) return this.stack[i]; while (this.stack.length > i + 1) this.drop(this.stack.pop()); this.present(this.stack[i], 'out'); return this.stack[i]; }
  // back to the start, optionally with another screen on top
  // The address …#war leads straight to the front. Whoever came from there comes back there, not to the page MULTIPLAYER
  // Whoever went from the front to the lessons comes back to the front: from the list, out of a lesson and at the end of one
  get schooling() { return !!this.toFront && canWar(this) && this.lastOpt?.rules?.mode === 'tutorial'; }
  home(name, arg) { const front = this.toFront && canWar(this); if (!name && this.schooling) name = 'war'; this.clear(); const w = !name && !this.begun && inHash(); if (w) { name = 'war'; arg = w.sector; } if (name === 'multi' && !arg && this.warring) name = 'war'; this.begun = true; if (name === 'war' && !canWar(this)) name = 'multi'; this.open('title', null, { silent: true }); if (name === 'lessons' && front) this.open('war', undefined, { silent: true }); if (name) this.open(name, arg, { silent: true }); }
  // the front tells which sector is picked (-1 = none)
  frontAt(id) { inWar(true, id); }
  clear() { for (const d of this.dialogs.splice(0)) d.close(null); while (this.stack.length) this.drop(this.stack.pop()); this.holder.replaceChildren(); }
  // hides everything: the battle has the window
  close() { this.clear(); this.root.hidden = true; this.cover(false); this.bd.stop(); this.focus.clear(); this.music(null); document.title = t('game'); }

  // --- small windows -------------------------------------------------------------------------------------------------------
  dialog(cls, build) { return new Promise(ok => { const box = h('div.dlg' + (cls ? '.' + cls : ''), { role: 'dialog', 'aria-modal': 'true' }), wrap = h('div.dlg-wrap', { onpointerdown: e => { if (e.target === wrap && !box.classList.contains('must') && e.timeStamp - this.since > 250) d.close(null); } }, box), d = { close: v => { this.since = performance.now(); this.dialogs = this.dialogs.filter(q => q !== d); this.focus.pop(wrap); wrap.remove(); ok(v); } }; this.since = performance.now(); this.dialogs.push(d); build(box, d.close); this.top.append(wrap); this.focus.push(wrap); const f = box.querySelector('input:not([data-quiet])') || box.querySelector('[data-first]') || box.querySelector('.f'); if (f?.matches('input')) { f.focus(); f.select?.(); } else if (this.focus.keysUsed && f) this.focus.set(f); this.sound('ui_click'); }); }
  ask({ title, text, yes = t('yes'), no = t('no'), bad }) { return this.dialog('', (b, close) => put(b, h('h2', title), text ? h('p', text) : null, h('div.dlg-b', btn(yes, () => close(true), bad ? 'bad' : 'go', { 'data-first': '' }), no ? btn(no, () => close(false)) : null))).then(v => !!v); }
  prompt({ title, text, value = '', ok = t('ok'), max = 40, place = '' }) { return this.dialog('', (b, close) => { const i = h('input.f', { type: 'text', maxlength: String(max), placeholder: place, spellcheck: 'false', autocomplete: 'off', 'data-esc': '' }); i.value = value.slice(0, max); const n = h('small.dlg-n', { 'aria-hidden': 'true' }), count = () => { if (i.value.length > max) i.value = i.value.slice(0, max); n.textContent = `${i.value.length} / ${max}`; n.classList.toggle('full', i.value.length >= max); }, done = () => { count(); close(i.value.trim()); }; i.addEventListener('input', count); count(); i.addEventListener('enter', done); put(b, h('h2', title), text ? h('p', text) : null, h('div.dlg-i', i, max < 100 ? n : null), h('div.dlg-b', btn(ok, done, 'go'), btn(t('cancel'), () => close(null)))); }); }
  toast(text, kind = '') { const e = h('div.tst' + (kind ? '.' + kind : ''), text); this.toasts.append(e); if (kind === 'no') this.sound('ui_deny'); /* a whole sentence needs longer than two words, and a Chinese sign says as much as three letters */ const T = Math.max(3200, 1300 + 56 * [...e.textContent].reduce((n, c) => n + (c > '\u2e80' ? 3 : 1), 0)); setTimeout(() => e.classList.add('go'), T); setTimeout(() => e.remove(), T + 500); while (this.toasts.children.length > 3) this.toasts.firstChild.remove(); return e; }

  // --- battles ---------------------------------------------------------------------------------------------------------------
  setupOf(mode) { const s = repair(store.get('openfilade.setup.' + mode), mode); return s; }
  keepSetup(s) { store.set('openfilade.setup.' + s.mode, s); }
  knowsPage(name) { return !!SCREENS[name]; }
  /** For the HUD: whose game signs nothing in a battle for the front, as one sentence, else '' */
  unsigned(good) { return unsigned(this, good); }
  who(i, late) { return who(this, i, late); }
  knows(mode) { return !!store.get('openfilade.setup.' + mode); }
  // s = setup from the setup screen, or a finished World opt (campaign, lobby, "again")
  // watch: every seat is played by the computer, opt.me is -1
  // how: goes on to onStart as second value, for the speed test and the campaign ({ me, rec, campaign, onStart(game) })
  start(s, { watch, how, sure } = {}) { if (!sure && stands(this.net)) { parting(this).then(y => { if (y) { this.net.leave(); this.start(s, { watch, how, sure: true }); } }); return null; } const o = s.rules ? s : buildOpt(s, { player: settings.get('name'), watch }); this.sound('ui_confirm'); this.lastOpt = o; if (this.o.onStart) this.o.onStart(o, how); else this.toast('onStart(opt) is not connected'); return o; }
  // the newest saved battle, and going on with one: from the store of main.js (o.saves) when there is one, else from the library
  async latest() { const S = this.o.saves; if (S) return (await S.list())[0] || null; return this.library.latest('save'); }
  async resume(e) { this.sound('ui_confirm'); const full = this.o.saves ? await this.o.saves.load(e.id) : await this.library.get(e.id); if (full) this.o.onLoad?.(full); else this.toast(t('lib.gone'), 'no'); }
  // a battle of Frontlines that comes from a save: what the end of it has to call
  campaignOf(id) { return campaignOf(this, id); }
  again(opt) { return this.start({ ...opt, seed: 1 + Math.floor(Math.random() * 999998) }); }
  quick(mode) { return this.start(newSetup(mode)); }
  loading(opt) { this.clear(); return this.open('loading', opt, { silent: true }).api; }
  pause(ctx) { this.clear(); return this.open('pause', ctx, { silent: true }); }
  end(ctx) { if (ctx?.me >= 0 && !store.get('openfilade.fought')) store.set('openfilade.fought', 1); this.clear(); return this.open('end', ctx, { silent: true }); }
  // Nobody has finished a lesson or a battle in this browser yet. Before 0.5.0 nobody noted a finished battle: there the help boxes tell it that have been read in one (feed.js)
  get green() { let read = 0; try { read = JSON.parse(localStorage.getItem('of.help') || '[]').length; } catch { /* private window */ } return !(store.get('openfilade.lessons') || []).length && !store.get('openfilade.fought') && !(read > 6); }
  // card over the first picture of a network battle until everybody is in: { guests(), onLeave() }. Take it away with close()
  waiting(o) { this.clear(); return this.open('wait', o, { silent: true }); }
  dispose() { this.clear(); this.cover(false); this.focus.dispose(); this.bd.stop(); this.maker.dispose(); this.root.replaceChildren(); }
}

// Frame of a normal page: path, title, one line of explanation, body, foot with help line. Returns the parts.
export function page(sh, { id, path = [], title, sub, foot, idle = '', cls = '', backText = t('back') }) {
  const E = sh.stack.find(e => e.name === 'pause' && e.arg?.net), runs = () => sh.battle?.() || (E && sh.stack.includes(E) ? E.arg : null), over = runs(), live = over && h('b.pg-live'); if (live) { live.textContent = goesOn(over); const iv = setInterval(() => { const B = runs(); if (B?.w === over.w) live.textContent = goesOn(B); else clearInterval(iv); }, 1000); } // over a battle with others (main.js says which): it does not wait, and every page says so
  const body = h('div.pg-body'), hlp = h('div.hlp', { 'data-idle': idle }, idle), ft = h('footer.pg-foot', h('div.pg-btn', foot || null, h('button.of-btn.plain.f', { onclick: () => sh.back() }, backText)), hlp, h('div.pg-keys', keyHint('Esc', t('key.hint.back')), keyHint('↵', t('key.hint.ok')))), head = h('header.pg-head', h('div.pg-path', [t('game'), ...path.map(p => (p === t('pau.title') && over ? t('pau.title.net') : p))].flatMap((p, i) => [i ? h('i', '/') : null, h('span', p)]), live), h('h1', title), sub ? h('p.pg-sub', sub) : null), el = h('section.pg.pg-' + id + (cls ? '.' + cls : ''), head, body, ft); return { el, body, head, foot: ft, hlp, title };
}
export const keyHint = (k, text) => h('span.kh', h('kbd.of-key', k), text);
export { assetUrl, fill, html };
