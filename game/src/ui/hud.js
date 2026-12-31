// The in-game HUD: puts the parts together, feeds them with the world and hands clicks on. HTML over the canvas, nothing here draws into the 3-D scene.
//
//   const hud = new Hud(game, document.getElementById('ui'));   game.ui = hud        (the element must fill the window)
//   hud.tick(w.ev)          after every w.step(): feed, alerts, floaters (all events of that tick)
//   hud.update(dt)          once per frame, seconds since the last frame
//   hud.hide(true)          everything off for pictures of the battlefield, only the frame counter stays when it is switched on (setting 'showfps')
//   hud.action(id)          a key of keys.js that belongs to the HUD: tab1..tab4, wheel, panel, map, players, strike, enter (chat), menu (Esc: closes whatever the HUD has open). true = used up
//   hud.key(event)          raw key press, ask BEFORE the key table: chat line, card keys after Alt+1..4. true = used up
//   hud.toast(text, kind)   one line above the order bar for 3.5 s, kind 'no' (refused, amber) | 'ok' | undefined
//   hud.alert({title, text, icon, x, y, kind})   banner under the ticket bar, click flies there, kind 'bad' | 'good' | undefined
//   hud.over(px, py)        is this screen point covered by the HUD (then the world ignores the mouse)
//   hud.nameOf(soldier)     "Miller";  hud.fullName(soldier) -> ["Owen", "Miller"]
//   hud.dispose()
//
// What it reads and calls on the page side. Everything is optional, a missing part only switches off its control:
//   game.w, game.me (-1 = spectator), game.team (whose eyes the picture shows, -1 = everybody's; watch.js changes it for those who only watch), game.cam {x, y, span, yaw}, game.alpha, game.speed, game.paused, game.net {ping, wait, lost, pausedBy}, game.keys (Keys), game.settings, game.audio.ui(id), game.live (false = replay or spectator)
//   game.sel                selection-model.js: list, set, drop, lead, active, men, man(id, add), next(d), groups, groupOf(e), look (a foreign unit), b (house)
//   game.fly(x, y, span)    camera glides there; game.look(x, y) = camera jumps there (drag on the minimap)
//   game.setMode(mode)      starts or ends (null) placing, drawing and targeting, see modes.js; card ids work: { card: 't:fire' }. game.mode is that object, the trench toolbar changes its type, shape and flip
//   game.act(id)            does what the key `id` of keys.js does (attack, smoke, stop, stance ...), so buttons and keys share one implementation; hud.give(id) adds the orders that have no key: secure, clear, breach, direct, shell, vsmoke, flares, pulldown
//   game.ask(name, data)    page business: 'menu', 'tips', 'pause', 'speed' {v: ±1, step: true}, 'watch' {id: soldier}
//   game.send(cmd)          commands for the world. The HUD itself sends: train, cancel, buystrike, sell, repair, rally, stance, hold, drill, fpvauto, flares, say, order (from the minimap)
//   game.under, game.setUnder(v)   view of the tunnels: shows the SURFACE button and the dig counter
// THE PARTS, each with update(now) and, where needed, tick(ev): topbar.js (buttons, unit tiles, tickets, front, supply), minimap.js, cards.js (tabs, build cards, queue), selection.js (cards of what is selected), orderbar.js (orders, drills, trench tools, drone),
// feed.js (messages, alerts, radio, chat, hints, toast), watch.js (spectators: comparison of the sides, whose eyes), modebar.js (morale, waves, missile silo, reserve), sandbox.js (put units down, switch the computer off, change sides), lesson.js (tutorial: plate with the step, marks, next lesson), scoreboard.js (players), tooltip.js.
import { installStyle, addCss, uiFactor, onScale, pcol, shade, crowded, deep, COL } from './style.js';
import { byArmy, sideHex } from '../render/warmap.js';
import { el, cls, show, sty, txt, esc } from './dom.js';
import { t, has } from './text.js';
import { nameOf } from '../sim/data/names.js';
import { SQUADS, VEHICLES, STRUCTURES } from '../sim/data/units.js';
import { iconImage } from './icons.js';
import { ACTIONS } from './keys.js';
import { Tips } from './tooltip.js';
import { TopBar } from './topbar.js';
import { MiniMap } from './minimap.js';
import { Cards } from './cards.js';
import { SelectionPanel } from './selection.js';
import { OrderBar } from './orderbar.js';
import { Feed } from './feed.js';
import { ScoreBoard } from './scoreboard.js';
import { Ballot } from './ballot.js';
import { Relief } from './relief.js';
import { Fallen } from './fallen.js';
import { DronePanel } from './dronepanel.js';
import { ModeBar } from './modebar.js';
import { SandBox } from './sandbox.js';
import { Watch } from './watch.js';
import { Lesson } from './lesson.js';

// Four regions that never overlap: left column, top centre, right column, bottom centre. What is inside flows, so nothing has a fixed place that something else could cover.
const CSS = `
.hud{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:10;--ownL:color-mix(in srgb,var(--own) 62%,#fff);--foeL:color-mix(in srgb,var(--foe) 62%,#fff)}
.hud button,.hud .hit{pointer-events:auto}
.of.hud .of-hide{display:none!important}
.hud .ic{width:1.5rem;height:1.5rem;flex:none}
/* capital-only labels are smaller here than in the menus: a battle screen shows many of them at once */
:where(.of.hud) .of-btn{font-size:var(--t2)!important}:where(.of.hud) .of-cap{font-size:var(--t2)}:where(.of.hud) .of-key{font-size:var(--t1);min-width:1.6rem;height:1.6rem}
.h-left{position:absolute;left:.96rem;top:1.1rem;bottom:1rem;width:46rem;display:flex;flex-direction:column;align-items:flex-start}
.h-gap{flex:1 1 0;min-height:.6rem}
/* centred with margins, not with transform: a shift by half a pixel would blur every hairline and letter in it */
.h-top{position:absolute;left:0;right:0;top:1.08rem;width:fit-content;margin:0 auto;display:flex;flex-direction:column;align-items:center;gap:.7rem;max-width:62rem}
.h-right{position:absolute;right:.85rem;top:.7rem;bottom:.8rem;width:34.9rem;display:flex;flex-direction:column}
.h-bottom{position:absolute;left:var(--bx,0px);right:calc(0px - var(--bx,0px));bottom:1rem;width:fit-content;margin:0 auto;display:flex;flex-direction:column;align-items:center;gap:.9rem;z-index:3}
.h-narrow .h-bottom{left:calc(var(--bx,0px) + 2.2rem);right:calc(-2.2rem - var(--bx,0px))}.h-short .h-left,.h-short .h-bottom{bottom:.5rem}
.h-noright .h-right{display:none!important}
.h-bare>:not(.fps){display:none!important}.fps{position:absolute;left:1.5rem;top:.95rem;font-size:1.25rem;font-weight:600;letter-spacing:.06em;color:#e9e9e5;text-shadow:0 0 3px #000,0 1px 2px #000;pointer-events:none;z-index:2}.hud:not(.h-bare)>.fps{left:auto;right:.9rem;top:auto;bottom:.2rem;font-size:var(--t3);opacity:.75}
/* snow and sand are bright: denser glass, so that the grey labels stay readable */.h-light .of-pan{background:rgba(14,13,11,.77)}
/* far out the ground is a paper map (h-paper): all glass becomes nearly solid, else its small letters fade into the light paper */.h-paper{--pan:rgba(14,13,11,.92);--pan2:rgba(11,10,9,.93);--btn:rgba(18,17,15,.92)}.h-paper.h-paper :is(.of-pan,.sp.sv,.pill,.chip,.ob-s,.sp-hd,.tr-i,.tb-btns .of-btn):not(.on,.dr){background:rgba(14,13,11,.92)!important}.h-paper.h-paper .of-pan2{background:var(--pan2)}.h-paper .sv-l span:not(.on){color:#9a9ca1}.h-paper .sv-h .cap{color:#babcc0}.h-paper.h-paper :is(.chip,.tb-btns .of-btn).on{background:linear-gradient(var(--actbg),var(--actbg)),rgba(14,13,11,.92)!important}.h-paper .tre.dr{background:rgba(14,13,11,.9)}.h-paper .tre.dr button:not(.on),.h-paper .tre.dr .tr-t{opacity:.86}.h-paper :is(.shn,.fps){background:rgba(14,13,11,.86);border-radius:.3rem;box-shadow:0 0 0 .3rem rgba(14,13,11,.86)}.h-paper.h-paper :is(.fdl,.cap-r){background:linear-gradient(90deg,rgba(9,9,8,.93) 82%,rgba(9,9,8,0))!important}
.h-lean .rs,.h-lean .tbs{display:none!important}.h-lean .mm{margin-top:1.3rem}
.h-fpv.h-rec .h-left{top:10.8rem}.h-fpv .hp-b,.h-fpv .h-left>:not(.fd),.h-fpv .h-right,.h-fpv .h-bottom,.h-fpv .h-top>:not(.al):not(.slw),.h-fpv>.hd,.h-fpv>.rv{display:none!important}
.hud .pill{display:flex;align-items:center;gap:.9rem;height:2.78rem;padding:0 1.15rem;font-size:max(1.1rem,9.6px);font-weight:600;letter-spacing:.1em;text-transform:uppercase;white-space:nowrap;color:#dcdcd8;background:rgba(12,12,11,.8);border-radius:var(--r)}
.hud .pill i.s{width:1px;height:1.7rem;background:rgba(222,222,212,.28)}
.hud .pill b{font-size:1.5rem;font-weight:550;letter-spacing:0;color:#f4f4f1}
@keyframes h-in{from{opacity:0}}
@keyframes h-blink{50%{opacity:.35}}
`;

export class Hud {
  constructor(game, root) {
    installStyle(); addCss('hud', CSS, '.hud'); this.game = game; this.host = root; const R = this.root = el('div', 'of hud', root); this.left = el('div', 'h-left', R); this.top = el('div', 'h-top', R); this.right = el('div', 'h-right', R); cls(R, 'h-lean', this.lean); cls(R, 'h-light', ['winter', 'desert'].includes(this.w.map.theme)); this.bottom = el('div', 'h-bottom', R);
    this.now = 0; this.rightOff = false; this.names = new Map(); this.nameOf = this.nameOf.bind(this); // the overlay calls it without the object
    this.cover = []; this.cT = 0; this.broken = new Set(); this.fps = el('div', 'fps', R); this.fN = 0; this.fT = 0; show(this.fps, false);
    this.tips = new Tips(R); this.tips.boxes = () => this.cover; this.off = [onScale(() => this.layout())]; const rs = () => this.layout(); addEventListener('resize', rs); this.off.push(() => removeEventListener('resize', rs)); this.layout();
    // the signs over the units (overlay.js) are pictures that need a moment to load: all are asked for now, so that no unit stands without its sign in the first seconds
    for (const k of [...Object.keys(SQUADS), ...Object.keys(VEHICLES), ...Object.keys(STRUCTURES)]) for (const c of ['#f5f3ee', '#ffffff']) iconImage(k, c, 192).catch(() => {});
    // order of creation = order inside the regions
    this.feed = new Feed(this); this.topbar = new TopBar(this); this.feed.place(); this.map = new MiniMap(this); this.watch = new Watch(this); this.cards = new Cards(this); this.modebar = new ModeBar(this); this.sand = new SandBox(this); this.lesson = new Lesson(this); this.sel = new SelectionPanel(this); this.order = new OrderBar(this); this.board = new ScoreBoard(this); this.ballot = new Ballot(this); this.relief = new Relief(this); this.fallen = new Fallen(this); this.drones = new DronePanel(this); R.append(this.tips.box); sty(R, '--side', 'var(--own)'); this.parts = [this.topbar, this.sand, this.lesson, this.modebar, this.map, this.watch, this.cards, this.sel, this.order, this.feed, this.board, this.ballot, this.relief, this.fallen, this.drones];
    this.vis = true; this.hints = game.settings?.get?.('hints') !== false; if (game.settings?.on) this.off.push(game.settings.on('hints', v => { this.hints = v !== false; }) || (() => {})); this.layout();
  }
  // --- what the parts ask for ------------------------------------------------------------------------------------------
  get w() { return this.game.w; }
  get me() { return this.game.me; }
  get P() { return this.game.w.players[this.game.me]; }
  // The side that counts as "we". A spectator (game.me = -1) has none: for him the left side is simply the first team. sight = whose eyes the picture shows, -1 = everything (watch.js)
  get team() { return this.P ? this.P.team : 0; }
  get spec() { return !this.P; }
  get watching() { return !this.live || !!this.P?.out; }
  // The training ground explains one thing after the other, and a warning about something that has not had its turn yet would only frighten. false = not yet. 'supply': from the step of the lesson "base" on that asks for a lorry; 'flags' and 'map' are in no lesson: only after its end, when the player stays there
  told(what) { const m = this.w?.rules?.mode === 'tutorial' && this.w.game?.m; if (!m || m.done || what === 'flags' && m.war) return true; const i = m.steps?.findIndex(s => s.id === 'lorry') ?? -1; return what === 'supply' && i >= 0 && m.i >= i; }
  get lean() { const m = this.w?.rules?.mode; return m === 'squads' || m === 'sd'; } // ways to play without bases and supply: no shop, only the trench that costs nothing
  get sight() { const t = this.game.team; return t === undefined || t === null ? this.P?.team ?? -1 : t; }
  knows(e) { const s = this.sight; return s < 0 || e.team === s || this.w.knows(s, e); }
  sees(x, y) { const s = this.sight; return s < 0 || this.w.visible(s, x, y); }
  get palette() { return this.game.settings?.get?.('palette') || 'normal'; }
  get faction() { return this.P?.faction || 'west'; }
  get live() { return this.game.live !== false && !!this.P; }
  sound(id) { this.game.audio?.ui?.('ui_' + id); }
  ask(k, o) { this.game.ask?.(k, o); }
  send(c) { if (this.live) this.game.send?.(c); }
  act(id) { return this.game.act?.(id); }
  // Orders of the buttons. When the key table knows the id, button and key are the same thing (game.act). The others start the matching mode here; an order that the simulation has no handler for yet becomes its nearest relative
  give(id) {
    const g = this.game, w = this.w, U = (g.sel?.active || this.picked).filter(e => e.isSquad || e.isVeh), ids = U.map(e => e.id), mode = o => this.mode({ k: 'order', o }), known = o => !!(w.orders?.[o] || w.cmds?.[o]); const same = g.mode?.k === 'order' && g.mode.what; if (same && same === id) { this.sound('click'); return this.mode(null); } if (ACTIONS[id] && !/^(clear|breach|secure)$/.test(id)) return this.act(id); this.sound('click'); // second press on a lit button puts the order away
    switch (id) {
      case 'secure': case 'clear': case 'breach': { const o = known(id) ? id : id === 'breach' ? 'rocket' : 'assault'; return same === o ? this.mode(null) : mode(o); }
      case 'shell': return this.act('fire'); case 'direct': return this.mode(g.mode?.k === 'direct' ? null : { k: 'direct' });
      case 'vsmoke': if (w.cmds?.popsmoke) this.send({ c: 'popsmoke', ids }); else for (const v of U) if (v.isVeh) this.send({ c: 'smoke', ids: [v.id], x: v.x + Math.cos(v.dir) * 25, y: v.y + Math.sin(v.dir) * 25 }); this.sound('confirm'); return true;
      case 'flares': this.send({ c: 'flares', ids }); this.sound('confirm'); return true; case 'leaf': this.send({ c: 'leaf', ids }); this.sound('confirm'); return true;
      case 'pulldown': return this.mode(g.mode?.k === 'pulldown' ? null : { k: 'pulldown' });
    } return false;
  }
  fly(x, y, span) { if (Number.isFinite(x)) { if (this.game.fly) this.game.fly(x, y, span); else this.game.cam?.fly?.(x, y, { span }); } }
  look(x, y) { this.game.look?.(x, y); }
  mode(m) { return this.game.setMode?.(m); }
  // selection
  get picked() { return this.game.sel?.list || []; }
  isSelected(e) { return this.picked.includes(e); }
  select(L, add) { const g = this.game; if (g.mode && !add && !g.mode.steers) g.setMode?.(null); /* whoever picks a unit wants to command it, not to go on building */ g.sel?.set?.(L, add); }
  deselect(e) { this.game.sel?.drop?.(e); }
  groupOf(e) { return this.game.sel?.groupOf?.(e) ?? -1; }
  same(e) { return this.game.sel?.same?.(e.kind) || [e]; }
  // keys: "H", and the small cap that tooltips hang behind their text
  key$(id) { return this.game.keys?.label?.(id) || ''; }
  cap(id) { const k = this.key$(id); return k ? `<span class="key">${k}</span>` : ''; }
  // Words of the rules: { key, v } -> own text with [keyId] turned into a key cap. A key that the table does not know falls back to the plain English text of the rules
  words(H) { if (!H?.key) return esc(H?.text || ''); const v = {}; for (const k in H.v || {}) v[k] = esc(String(H.v[k] ?? '')); return has(H.key) ? t(H.key, v).replace(/\[(\w+)\]/g, (_, k) => this.cap(k) || k) : esc(H.text || ''); }
  // The colour of a side, the same one as on the battlefield and on the maps (sideHex)
  teamHex(i) { return i < 0 || !this.w.teams[i] ? COL.neut : sideHex(this.game, i); }
  teamColor(i) { return i < 0 ? 'var(--neut)' : i === this.team ? 'var(--own)' : this.w.teams.length > 2 ? this.teamHex(i) : 'var(--foe)'; }
  // The variables of the two sides on the root, so that every bar and flag follows
  tints() { const R = this.root.style, i = this.spec ? 0 : this.team; if (this.spec || byArmy(this.game)) { const a = this.teamHex(i), b = this.w.teams[1] ? this.teamHex(i ? 0 : 1) : COL.foe; for (const [k, v] of [['own', a], ['foe', b]]) { R.setProperty('--' + k, v); R.setProperty('--' + k + '2', deep(v)); } } else for (const k of ['own', 'own2', 'foe', 'foe2']) R.removeProperty('--' + k); R.setProperty('--side', 'var(--own)'); }
  // Name of a side for somebody who belongs to none: the army, or blue and red when both have the same one; with more than two sides the player
  sideName(i) { const w = this.w, T = w.teams, P = T[i] && w.players[T[i].players[0]]; if (!P) return t('flag.nobody'); if (T.length > 2) return P.name; const f = T.map(q => w.players[q.players[0]].faction); return f[0] !== f[1] ? t('side.' + P.faction) : t(i ? 'hud.red' : 'hud.blue'); }
  // In a crowd everybody wears a shade of what his side looks like to the viewer; else the colour he chose, and who chose the viewer's own blue gets the one the viewer chose
  playerColor(P) { const w = this.w, T = w.teams, me = this.spec ? null : w.players[this.me], c = pcol(P.color); if (crowded(T)) return P === me ? this.teamHex(P.team) : shade(this.teamHex(P.team), T[P.team].players.indexOf(P.i), !this.spec && P.team === this.team); if (me && P.team !== this.team && T.length > 2 && c === COL.own) return pcol(me.color); return T[P.team].players.length < 2 && (P.team === this.team || T.length < 3) ? this.teamColor(P.team) : pcol(P.color); }
  fullName(s) { let n = this.names.get(s.id); if (!n) this.names.set(s.id, n = nameOf(s.side || this.w.players[s.pl]?.faction || this.faction, s.nm)); return n; } // [first, last]
  nameOf(s) { return this.fullName(s)[1]; }

  // --- window ----------------------------------------------------------------------------------------------------------
  // Sizes in design units: W x H is never smaller than 1400 x 800 (style.js), so three cases are enough
  layout() { const f = uiFactor(), R = this.root, b = this.host.getBoundingClientRect(), W = this.W = (b.width || innerWidth) / f, H = this.H = (b.height || innerHeight) / f; cls(R, 'h-slim', W < 1480); /* the smallest windows and the largest letters */ cls(R, 'h-narrow', W < 1600); /* only from here on the strike chips fit between the card and the order bar; below they stand over the card */ cls(R, 'h-side', this.side = W >= 1830); cls(R, 'h-wide', W >= 2040); cls(R, 'h-fine', f < .9); cls(R, 'h-tiny', f < .78); /* the smallest letters are 9 px: below these factors they need more room than the design gives them */ cls(R, 'h-short', H < 960); cls(R, 'h-noright', this.rightOff); if (this.parts) for (const p of this.parts) p.layout?.(W, H); }
  toggleRight(v = !this.rightOff) { this.rightOff = v; this.sound('ui_tab'.slice(3)); this.layout(); this.cards.t = 0; }
  over(px, py) { const e = document.elementFromPoint(px, py); return !!e && this.root.contains(e); }
  // Everything off for pictures of the battlefield
  hide(v) { this.vis = !v; this.cover = []; cls(this.root, 'h-bare', !!v); }
  // Frames per second (setting 'showfps'); it stays when everything else is hidden
  count(now) { this.fN++; if (now < this.fT) return; const on = !!this.game.settings?.get?.('showfps'); show(this.fps, on); if (on && this.fT) txt(this.fps, t('hud.fps', { n: Math.round(this.fN / Math.max(.05, now - this.fT + .5)) })); this.fT = now + .5; this.fN = 0; }

  // Boxes of all panels, buttons and unit tiles in pixels of the page. The overlay wipes its canvas there (overlay.js), so that no badge, name or line shines through a panel. Read five times a second before anything is written in the frame, so it costs no extra layout. The toolbar that turns pale while a trench is drawn does not count: the line under it must stay visible
  covers(now) { if (now < this.cT) return; this.cT = now + .2; const R = this.root, L = []; this.pans ||= [...['of-pan', 'of-pan2', 'pill', 'tile-b', 'nol', 'af', 'al-b'].map(c => R.getElementsByClassName(c)), R.querySelector('.tb-btns')?.children || []]; for (const C of this.pans) for (const e of C) { if (e.classList.contains('dr')) continue; const r = e.getBoundingClientRect(); if (r.width > 2 && r.height > 2) { r.tile = e.classList.contains('tile-b'); r.keep = /\b(lsn|nol|al-b)\b/.test(e.className); L.push(r); } } this.cover = L; }

  // --- calls from outside ------------------------------------------------------------------------------------------------
  toast(text, kind) { this.feed.toast(text, kind); }
  alert(o) { this.feed.alert(o); }
  tick(ev) { if (this.w.tick > 2400 && this.w.tick % 1200 === 300) this.safe(this, 'signs'); if (this.w.over && this.watching && !this.shown) { this.shown = 1; const g = this.game; if (g.team !== undefined) g.team = this.P ? this.P.team : -1; } for (const p of this.parts) this.safe(p, 'tick', ev); } // the result belongs to the side of the player, not to the side a spectator looked at last
  // A fault in one part of the HUD must not stop the battle: it is reported once, the other parts go on
  // a battle of the online world that will count for nothing, because somebody's game signs nothing: said once, and only when the same thing is missing at two looks a minute apart: everybody signs every full minute, so a lost message or a slow computer is no reason to frighten anybody. Should the missing signature come after all, that is said too
  signs() { const S = this.sig ||= { n: 0, said: 0 }, sh = this.game?.shell, s = sh?.unsigned?.() || ''; S.n = s ? S.n + 1 : 0; if (S.n > 1 && !S.said) { S.said = 1; this.feed.line({ icon: 'warn', text: s, kind: 'amb', sec: 14, key: 'signs' }); } else if (S.said === 1 && !s) { const ok = sh.unsigned(true); if (ok) { S.said = 2; this.feed.line({ icon: 'check', text: ok, kind: 'good', sec: 10, key: 'signs' }); } } }
  safe(p, f, ...a) { if (p[f]) try { p[f](...a); } catch (e) { const k = this.parts.indexOf(p) + f + e?.message; if (!this.broken.has(k)) { this.broken.add(k); console.error(`HUD part ${this.parts.indexOf(p)}, ${f}():`, e); } } }
  update(dt) { const now = this.now = performance.now() / 1000; this.count(now); if (!this.w || !this.vis) return; this.covers(now); const tn = this.spec + this.palette + this.faction + this.team; if (tn !== this.tn) { this.tn = tn; this.tints(); this.map.ly.tKey = ''; } const fpv = this.game.mode?.k === 'fpv' || !!this.game.mode?.eye /* the lens of a scope or a gun sight */; cls(this.root, 'h-fpv', fpv); cls(this.root, 'h-rec', fpv && this.game.mode.kd === 'recon'); cls(this.root, 'h-paper', (this.game.ghosts?.far || 0) > .3); for (const p of this.parts) this.safe(p, 'update', now, dt); this.tips.brief = this.hints === false; this.tips.update(dt); }
  action(id) {
    if (this.watching && /^tab|^wheel/.test(id)) return id === 'wheel' ? true : this.watch.pick(+id[3] - 2);
    switch (id) {
      case 'tab1': case 'tab2': case 'tab3': case 'tab4': return this.cards.open(+id[3] - 1, true); case 'wheel': return this.cards.open(-1, true);
      case 'panel': this.toggleRight(); return true; case 'map': this.map.toggleBig(); return true; case 'players': this.board.toggle(); return true; case 'drones': this.drones.toggle(); return true; case 'dronecam': this.drones.camera(); return true; case 'strike': return this.feed.next(); case 'enter': return this.feed.talk();
      case 'clear': if (this.watching) return false; this.sel.clear(); return true; case 'breach': case 'secure': return !this.watching && !!this.give(id); case 'bound': case 'ambush': case 'fly': case 'rearm': case 'thrift': return !this.watching && this.sel.press(id);
      case 'under': return this.topbar.under(); case 'startnow': return this.modebar.now(); case 'log': this.feed.rad.click(); return true;
      case 'menu': return this.feed.shut() || this.sand.shut() || this.map.shut() || this.board.shut() || this.drones.shut() || this.cards.shut() || this.sel.shut();
    } return false;
  }
  key(e) { return this.feed.key(e) || this.cards.key(e) || this.sand.key(e); }
  // The same display once more in another language (game.js, anew): what the player had opened and what was reported stays. Only plain data goes over, never something of the old page
  take(o) { const c = (k, ...F) => { const a = this[k], b = o[k]; if (a && b) for (const f of F) if (b[f] !== undefined) a[f] = b[f]; }; this.names = o.names; this.hints = o.hints; this.shown = o.shown; c('feed', 'said', 'cool', 'seen', 'runs', 'open'); c('sel', 'hulls', 'marks', 'open', 'more'); c('modebar', 'sir', 'open'); c('sand', 'o', 'rest'); this.drones.take(o.drones); if (this.sand.on) this.sand.label(); if (this.map.ly && o.map.ly) this.map.ly.pings = o.map.ly.pings; this.feed.showLog(); this.cards.open(Math.max(0, o.cards.tab), false, true); if (o.rightOff) { this.rightOff = true; this.layout(); } if (!o.vis) this.hide(true); }
  dispose() { for (const f of this.off) f?.(); for (const p of this.parts) p.dispose?.(); this.root.remove(); }
}
