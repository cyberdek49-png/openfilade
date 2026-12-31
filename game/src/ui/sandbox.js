// Workshop of the sandbox (only when w.rules.sandbox is set): four buttons in the top row and the panels behind them, in the place of the unit tiles.
//   AI PANEL  K   every computer player: what he plans, a switch that stops him thinking, his strength in percent. Players that nobody leads can be handed to the computer
//   UNITS     U   puts squads, vehicles and buildings of any side on the field: side, kind, number, experience; REMOVE takes away what is under the ring, HEAL makes the selection whole
//                 THEIR ORDERS: what the units of a side that nobody leads do on their own: attack, defend here, stand. For everybody on the field and for whoever comes later
//   BUILD     B   opens the cards at the right (same key as everywhere)
//   COMMAND       changes sides: from now on the mouse, the cards, the minimap and the fog belong to the other player. The label and the line above it have the colour of the side
// K and U keep their usual meaning (drone, everybody out) while the selection has a use for them.
// Sends { c: 'spawn', kind, x, y, team, dir, n, vet }, { c: 'wipe', x, y, r }, { c: 'stance2', v, team, later } and { c: 'heal', ids } (src/sim/modes/sandbox.js, only with rules.sandbox.place). The generals are those of the local session (game.session.gens), taken out of the list while they pause.
import { addCss, uiFactor, SIDE } from './style.js';
import { el, txt, htm, cls, sty, show, btn, esc } from './dom.js';
import { icon, cardImage } from './icons.js';
import { t, has, nameOfKind, clock } from './text.js';
import { nameLines, cardName } from './cards.js';
import { SQUADS, VEHICLES, STRUCTURES, cardsFor } from '../sim/data/units.js';
import { General, STYLES, PLAN_TEXT, skill } from '../ai/index.js';

const CSS = `
.h-sb:not(.h-tk) .tb2,.h-sb:not(.h-tk) .tb2.mid{margin-top:3.7rem}/* below the long row of buttons */
.tb-btns .sbc::before{content:"";position:absolute;left:0;right:0;top:-1px;height:.2rem;background:var(--sc);border-radius:.5rem .5rem 0 0}.tb-btns .sbc{color:#cfd0d1!important}
.h-left.sbx>.tl{display:none!important}
.sbp{width:45.4rem;margin:1.1rem 0 0 .44rem;padding:1.05rem 1.16rem 1.16rem;display:flex;flex-direction:column;gap:.85rem;flex:0 1 auto;min-height:0}
.sbp h5{margin:0;font-size:var(--t4);font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#a6a8ac;display:flex;align-items:center;gap:1rem}.sbp h5 .x{margin-left:auto;width:2.2rem;height:2.2rem;display:grid!important;place-items:center;color:#8d8f94}.sbp h5 .x:hover{color:#fff}.sbp h5 .x .ic{width:1.2rem;height:1.2rem}
.sbr{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;flex:none}.sbr .of-btn{height:2.7rem;min-height:0;padding:0 1.05rem!important}.h-narrow .sbr.eq .of-btn{padding:0 .74rem!important}.sbr .of-lab{margin:0 .3rem 0 0;font-size:var(--t3);font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:#96979c}.sbr .mid{flex:1 1 0;min-width:0}.h-fine .sbr{gap:.4rem}.h-fine .sbr .of-btn{padding:0 .72rem!important;letter-spacing:.06em!important}.h-fine .sbr .of-lab{letter-spacing:.05em}.sbr .of-btn i.cl{width:.8rem;height:.8rem;background:var(--sc);transform:rotate(45deg);margin-right:.2rem}.sbr .of-btn .ic{width:1.5rem;height:1.5rem}
.sbg{display:grid;grid-template-columns:repeat(5,1fr);gap:.6rem .55rem;overflow:hidden auto;min-height:0;scrollbar-width:thin;scrollbar-color:rgba(222,222,212,.35) transparent}
.sbg .cd{height:6.6rem;--cut:.9rem}.sbg .cd .nm{left:.6rem;right:.3rem;bottom:.5rem}.h-fine .sbg{grid-template-columns:repeat(4,1fr)}
.sba{display:grid;grid-template-columns:minmax(0,1fr);gap:.6rem;padding:.8rem 0;border-top:1px solid var(--line)}.sba .n{display:flex;align-items:center;gap:.8rem;font-size:1.4rem;font-weight:600;color:#f1f1ee;white-space:nowrap}.sba .n i{width:.9rem;height:.9rem;background:var(--pc);transform:rotate(45deg)}.sba .n em{font-style:normal;font-weight:500;font-size:1.25rem;color:#9b9da2;overflow:hidden;text-overflow:ellipsis}.sba .pl{font-size:1.25rem;color:#c9cac9;min-height:1.5rem}.sba .pl b{font-weight:600;color:#fff}
`;
const QTY = [1, 3, 5], LEVEL = [50, 100, 150, 250], SIDES = ['blue', 'red', 'green', 'yellow'], TINT = ['#4e9bf5', '#ee5a45', '#5fce7e', '#f2c14e'];
const { cos, sin, atan2, hypot } = Math;

// The tool behind the UNITS panel: click = there, press and drag = they look that way. Stays on until Esc or a right click
class Spawn {
  constructor(h, o) { Object.assign(this, { h, o, k: 'spawn', kind: o.kind, cursor: 'place', tip: null, ghost: null, zone: null, ver: 0, groundOnly: true, dir: null }); }
  enter() {} exit() { this.at = null; }
  spots(x, y) { const o = this.o, d = this.dir ?? 0, w = SQUADS[o.kind] ? 12 : 9, L = []; for (let i = 0; i < o.n; i++) { const k = ((i + 1) >> 1) * (i & 1 ? 1 : -1) * w; L.push([x - sin(d) * k, y + cos(d) * k]); } return L; }
  tick(dt, p) { this.p = p; this.ver++; const o = this.o, at = this.at || p, S = STRUCTURES[o.kind]; if (this.at) { const dx = p.x - this.at.x, dy = p.y - this.at.y; this.dir = hypot(dx, dy) > 2.5 ? atan2(dy, dx) : null; } this.tip = p.on ? { title: nameOfKind(o.kind) + (o.n > 1 ? ' \u00d7' + o.n : ''), lines: [t('sand.place')], tone: 'ok' } : null; this.ghost = S && p.on ? { kind: o.kind, x: at.x, y: at.y, dir: this.dir ?? 0, ok: true } : null; }
  down(p, b) { if (b) return false; this.at = { x: p.x, y: p.y }; return true; }
  drag() { return !!this.at; }
  up(p, b) { if (b || !this.at) return false; const o = this.o, c = { c: 'spawn', kind: o.kind, x: this.at.x, y: this.at.y, team: o.team, n: STRUCTURES[o.kind] ? 1 : o.n, vet: o.vet }; if (this.dir !== null) c.dir = this.dir; this.h.game.send(c); this.h.sound('confirm'); this.at = null; this.dir = null; return true; }
  prims() { const p = this.p; if (!p?.on || STRUCTURES[this.o.kind]) return []; const at = this.at || p, c = TINT[this.o.team] || '#fff', r = SQUADS[this.o.kind] ? 3.6 : 3.2, L = []; for (const [x, y] of this.spots(at.x, at.y)) { L.push({ t: 'disc', x, y, r, fill: c, a: .2 }, { t: 'ring', x, y, r, c, a: .95, px: 2.2 }); if (this.dir !== null) L.push({ t: 'line', p: [[x + cos(this.dir) * r, y + sin(this.dir) * r], [x + cos(this.dir) * (r + 4), y + sin(this.dir) * (r + 4)]], c, a: .95, px: 2.4 }); } return L; }
}
// Eraser: everything under the ring goes, also while dragging
class Wipe {
  constructor(h) { Object.assign(this, { h, k: 'wipe', cursor: 'target', tip: null, ghost: null, zone: null, ver: 0, groundOnly: true, r: 5 }); }
  enter() {} exit() { this.on = false; }
  tick(dt, p) { this.p = p; this.ver++; this.tip = p.on ? { lines: [t('sand.wipe2')], tone: 'no' } : null; }
  hit(p) { const l = this.last; if (l && hypot(p.x - l.x, p.y - l.y) < 2) return; this.last = { x: p.x, y: p.y }; this.h.game.send({ c: 'wipe', x: p.x, y: p.y, r: this.r }); }
  down(p, b) { if (b) return false; this.on = true; this.last = null; this.hit(p); this.h.sound('sell'); return true; }
  drag(p) { if (this.on) this.hit(p); return this.on; }
  up(p, b) { if (b || !this.on) return false; this.on = false; return true; }
  wheel(e) { this.r = Math.max(2, Math.min(40, this.r * ((e.deltaY ?? e) > 0 ? 1.2 : 1 / 1.2))); return true; }
  prims() { const p = this.p; return p?.on ? [{ t: 'disc', x: p.x, y: p.y, r: this.r, fill: '#f58a6e', a: .2 }, { t: 'ring', x: p.x, y: p.y, r: this.r, c: '#f58a6e', a: .95, px: 2.2 }] : []; }
}

export class SandBox {
  constructor(h) {
    this.h = h; this.on = !!h.w?.rules?.sandbox && !!h.P; this.t = 0; if (!this.on) return; addCss('sandbox', CSS, '.hud'); h.root.classList.add('h-sb'); const T = h.topbar, b = (cn, html, fn, tip) => { const e = btn('of-btn soft ' + cn, null, html, () => { h.sound('click'); fn(); }); h.tips.on(e, tip, { side: 'down' }); return e; }, k = id => `<i class="k">${id}</i>`;
    this.o = { team: 1, tab: 0, kind: null, n: 1, vet: 0 }; this.rest = new Map(); this.open = '';
    this.bA = b('', t('hud.ai') + k('K'), () => this.show('ai'), () => t('tip.ai')); this.bU = b('', t('hud.units') + k('U'), () => this.show('units'), () => t('tip.units')); this.bB = b('', t('hud.build') + `<i class="k">${h.key$('wheel')}</i>`, () => { if (h.rightOff) h.toggleRight(false); else h.toggleRight(true); }, () => t('tip.build') + h.cap('wheel')); this.bC = b('sbc', '<span></span>', () => this.command(), () => t('tip.command')); T.bTips.after(this.bA, this.bU, this.bB, this.bC); show(this.bU, !!h.w.rules.sandbox.place);
    this.box = el('div', 'sbp of-pan2 hit'); T.tl.before(this.box); show(this.box, false); this.label();
  }
  layout() { this.t = 0; }
  // Which side the player commands: in the colour of the team
  label() { const h = this.h, i = h.team, s = SIDES[i] || 'blue'; txt(this.bC.firstChild, t('hud.command', { side: t('hud.' + s) })); sty(this.bC, '--sc', TINT[i] || '#ccc'); }
  // Next player in the list who is still in the battle
  command() {
    const h = this.h, g = h.game, w = h.w, n = w.players.length; if (h.game.net || n < 2) return; let i = g.me; for (let k = 0; k < n; k++) { i = (i + 1) % n; if (!w.players[i].out) break; } if (i === g.me) return; const from = h.team, to = w.players[i].team, V = w.game.m?.v; h.mode(null); g.sel?.clear?.(); if (V && to !== from) { (this.was ||= {})[to] = V[to]; h.send({ c: 'stance2', v: 'none', team: to }); /* his men listen to the player now */ } g.me = i; g.team = to; if (V && to !== from) h.send({ c: 'stance2', v: this.was[from] || V[from], team: from, later: 1 }); g.audio?.voices?.begin?.(); sty(h.root, '--side', SIDE[h.faction]); h.topbar.order = ''; h.topbar.lastSup = null; h.topbar.old = null; h.cards.t = 0; h.map.dirty?.(); this.label(); h.toast(t('sand.now', { side: t('hud.' + (SIDES[g.team] || 'blue')) }), 'ok'); this.key_ = '';
  }
  show(k) { this.open = this.open === k ? '' : k; const h = this.h; show(this.box, !!this.open); cls(h.left, 'sbx', !!this.open); cls(this.bA, 'on', this.open === 'ai'); cls(this.bU, 'on', this.open === 'units'); if (!this.open && (h.game.mode?.k === 'spawn' || h.game.mode?.k === 'wipe')) h.mode(null); this.key_ = ''; this.t = 0; h.sound('tab'); return true; }
  shut() { if (!this.on || !this.open) return false; if (this.h.game.mode?.k === 'spawn' || this.h.game.mode?.k === 'wipe') return false; this.show(this.open); return true; }
  // K and U: only without a modifier and only while nothing selected needs them
  key(e) {
    if (!this.on || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || document.activeElement?.tagName === 'INPUT') return false; const L = this.h.picked;
    if (e.code === 'KeyK' && !L.some(q => q.isSquad && q.men.some(m => m.role === 'drone'))) return this.show('ai'); if (e.code === 'KeyU' && this.h.w.rules.sandbox.place && !L.some(q => q.isVeh && q.riders?.length)) return this.show('units'); return false;
  }
  update(now) {
    if (!this.on || now < this.t) return; this.t = now + .3; const h = this.h, w = h.w, m = h.game.mode; if (this.team !== h.team) { this.team = h.team; this.label(); } cls(this.bB, 'on', !h.rightOff && !!h.cards.keyed); if (!this.open) return;
    const key = this.open + uiFactor().toFixed(3) + (this.open === 'units' ? [this.o.team, this.o.tab].join() : [...this.rest.keys()].join() + '|' + (h.game.session?.gens || []).map(g => g.p).join()); if (key !== this.key_) { this.key_ = key; this.box.textContent = ''; this.P = {}; const H = el('h5', '', this.box, `<span>${t(this.open === 'ai' ? 'sand.ai' : 'sand.units')}</span>`); btn('x', H, icon('close'), () => this.show(this.open)); if (this.open === 'ai') this.staff(); else this.units(); }
    if (this.open === 'units') { const o = this.o, P = this.P, on = m?.k === 'spawn'; for (const [k, b] of P.c) cls(b, 'on', on && o.kind === k); P.n.forEach((b, i) => cls(b, 'on', o.n === QTY[i])); P.v.forEach((b, i) => cls(b, 'on', o.vet === i)); cls(P.w, 'on', m?.k === 'wipe'); cls(P.h, 'off', !h.picked.some(e => e.isSquad || e.isVeh)); const free = o.team !== h.team && !this.led(o.team); for (const [v, b] of P.o) { cls(b, 'on', free && w.game.m?.v?.[o.team] === v); cls(b, 'off', !free); } }
    else for (const o of this.P.L) { const g = o.g(), p = g?.plans?.[g.plans.length - 1]; htm(o.pl, !g || this.rest.has(o.i) ? `<span class="of-dim">${t(this.rest.has(o.i) ? 'sand.rests' : 'sand.nobody')}</span>` : p ? `<b>${esc((PLAN_TEXT[p.k] || p.k).replace('{f}', w.game.flags?.[p.f]?.name || t('sand.spot')))}</b>\u2002${clock(Math.max(0, (w.tick - p.t) / 20))}` : t('sand.thinks')); txt(o.s.lastChild, t(g && !this.rest.has(o.i) ? 'sel.on' : 'sel.off')); cls(o.s, 'on', !!g && !this.rest.has(o.i)); o.lv.forEach((b, i) => { cls(b, 'on', g?.level === LEVEL[i]); cls(b, 'off', !g); }); }
  }
  // --- UNITS ---------------------------------------------------------------------------------------------------------------
  units() {
    const h = this.h, w = h.w, o = this.o, P = this.P, B = this.box, row = () => el('div', 'sbr', B), put = () => { this.t = 0; if (o.kind) h.mode(new Spawn(h, { ...o })); }, r1 = row(); if (!w.teams[o.team]) o.team = 0;
    w.teams.forEach((T, i) => { const Q = w.players[T.players[0]], b = btn('of-btn' + (o.team === i ? ' on' : ''), r1, `<i class="cl"></i>${t('hud.' + (SIDES[i] || 'blue'))}`, () => { o.team = i; o.kind = null; if (h.game.mode?.k === 'spawn') h.mode(null); h.sound('click'); this.t = 0; }); sty(b, '--sc', TINT[i]); h.tips.on(b, () => esc(Q?.name || '') + '\u2002' + t('side.' + Q?.faction), { side: 'down' }); }); el('span', 'mid', r1); P.w = btn('of-btn', r1, icon('sell') + `<span>${t('sand.wipe')}</span>`, () => { h.sound('click'); h.mode(h.game.mode?.k === 'wipe' ? null : new Wipe(h)); this.t = 0; }); P.h = btn('of-btn', r1, icon('medical') + `<span>${t('sand.heal')}</span>`, () => { const ids = h.picked.filter(e => e.isSquad || e.isVeh).map(e => e.id); if (ids.length) { h.send({ c: 'heal', ids }); h.sound('confirm'); } }); h.tips.on(P.w, () => t('sand.wipe.tip'), { side: 'down' }); h.tips.on(P.h, () => t('sand.heal.tip'), { side: 'down' });
    const r2 = el('div', 'of-tabs', B); ['t_inf', 't_veh', 't_base'].forEach((ic, i) => { const b = btn('of-tab' + (o.tab === i ? ' on' : ''), r2, icon(ic), () => { o.tab = i; h.sound('tab'); this.t = 0; }); b.style.height = '2.9rem'; });
    const f = w.players[w.teams[o.team].players[0]]?.faction || 'west', ids = [...new Set((o.tab === 0 ? cardsFor(f, 'inf') : o.tab === 1 ? cardsFor(f, 'veh') : [...cardsFor(f, 'base'), ...cardsFor(f, 'def')]).filter(k => o.tab === 0 ? SQUADS[k] : o.tab === 1 ? VEHICLES[k] : STRUCTURES[k] && !STRUCTURES[k].line && !STRUCTURES[k].under))], G = el('div', 'sbg', B); P.c = new Map(); for (const k of ids) { const b = btn('cd of-card' + (SQUADS[k] ? ' men' : ''), G, `<span class="im">${cardImage(k, f)}</span><span class="nm"></span><svg class="ol" viewBox="0 0 105 85" preserveAspectRatio="none"><path d="M1 1H93.8L104 11.4V84H1Z" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`, () => { h.sound('click'); if (o.kind === k && h.game.mode?.k === 'spawn') { h.mode(null); o.kind = null; } else { o.kind = k; put(); } this.t = 0; }); P.c.set(k, b); }
    const r3 = row(); r3.classList.add('eq'); /* number and experience stay in one line */ el('span', 'of-lab', r3, t('sand.number')); P.n = QTY.map(n => btn('of-btn', r3, String(n), () => { o.n = n; put(); h.sound('click'); })); el('span', 'mid', r3); el('span', 'of-lab', r3, t('sand.vet')); P.v = [0, 1, 2, 3].map(i => { const b = btn('of-btn', r3, icon('rank' + i), () => { o.vet = i; put(); h.sound('click'); }); h.tips.on(b, () => t('rank.' + i), { side: 'down' }); return b; });
    const r4 = row(); el('span', 'of-lab', r4, t('sand.orders')); P.o = ['attack', 'hold', 'stand'].map(v => { const b = btn('of-btn', r4, `<span>${t('sand.' + v)}</span>`, () => { if (o.team === h.team || this.led(o.team)) return; h.send({ c: 'stance2', v, team: o.team }); h.sound('confirm'); this.t = 0; }); h.tips.on(b, () => t(o.team === h.team ? 'sand.own.tip' : this.led(o.team) ? 'sand.led.tip' : `sand.${v}.tip`), { side: 'down' }); return [v, b]; });
    /* The names come last: only now it is certain how wide a card is, because a long list has a scroll bar. 9 = the margins of the name */
    const room = (G.firstChild?.clientWidth || 0) / uiFactor() - 9.4; for (const [k, b] of P.c) { const [nc, nh, nk = 1] = nameLines(cardName(k), !!SQUADS[k], room > 40 ? room : 73), n = b.querySelector('.nm'); n.className = 'nm' + nc; n.innerHTML = nh; if (nk < 1) n.style.setProperty('--fit', nk.toFixed(3)); if (SQUADS[k] && nh.includes('<br>')) b.classList.add('two'); }
  }
  // Does a general lead this side at the moment?
  led(team) { return !!this.h.game.session?.gens?.some(g => this.h.w.players[g.p]?.team === team); }
  // --- AI PANEL ------------------------------------------------------------------------------------------------------------
  staff() {
    const h = this.h, g = h.game, w = h.w, S = g.session, P = this.P; P.L = []; for (const Q of w.players) {
      if (Q.i === h.me || Q.out) continue; const i = Q.i, o = { i, g: () => S?.gens?.find(q => q.p === i) || this.rest.get(i) }, r = el('div', 'sba', this.box), G = o.g(); sty(r, '--pc', TINT[Q.team] || '#ccc'); el('div', 'n', r, `<i></i>${esc(Q.name)}<em>${t('side.' + Q.faction)}${G ? ', ' + esc(has('gen.' + G.style) ? t('gen.' + G.style) : STYLES[G.style]?.name || G.style) : ''}</em>`); o.pl = el('div', 'pl', r); const q = el('div', 'sbr', r);
      o.s = btn('of-btn', q, `<span>${t('sand.thinks2')}</span>\u2002<b></b>`, () => { h.sound('click'); this.t = 0; if (!S) return; S.gens ||= []; const at = S.gens.findIndex(q => q.p === i); const team = w.players[i].team; if (at >= 0) { this.rest.set(i, S.gens.splice(at, 1)[0]); h.send({ c: 'stance2', v: 'stand', team }); } else { h.send({ c: 'stance2', v: 'none', team }); if (this.rest.has(i)) { S.gens.push(this.rest.get(i)); this.rest.delete(i); } else S.gens.push(new General(w, i, { style: 'random', level: 100, seed: w.tick + i, land: S.gens[0]?.G })); } }); el('span', 'mid', q); el('span', 'of-lab', q, t('sand.level')); o.lv = LEVEL.map(n => btn('of-btn', q, n + '%', () => { const G = o.g(); if (!G) return; G.level = n; G.S = skill(n); h.sound('click'); this.t = 0; })); P.L.push(o);
    } if (!P.L.length) el('p', 'of-body', this.box, t('sand.alone'));
  }
}
