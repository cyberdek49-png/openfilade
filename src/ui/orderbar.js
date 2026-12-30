// Bottom centre, only when squads are selected or a tool needs it:
//   ORDER BAR    first row: what can be thrown or fired, with what is left of it. Second row ASSAULT: the twelve drills. A click on a drill sets it and asks for the target.
//   PLAN CHIP    above the bar while a squad assaults: the drill (AUTO shows which one the squad has picked) and what it is doing right now. The picked drill has a pale frame in the row.
//                From w.drills?.status?.(squad) -> { drill, picked, step, n } when the simulation offers it (texts 'step.<id>'), otherwise read off the state of the squad (planOf).
//   TRENCH BAR   while a trench is drawn: pattern, type, facing, undo and what the line costs. Changes the mode object of modes.js directly. Fades while the stroke is being drawn, only the choice stays bright.
//   STRIPS       jets: missiles or gun run; direct fire: gun, loading, why it cannot fire; pulling down: how many are marked, what comes back.
// Vehicles have their orders on their card (selection.js).
import { addCss, uiFactor } from './style.js';
import { el, txt, htm, cls, sty, show, btn, pct } from './dom.js';
import { icon, drillIcon, patternIcon } from './icons.js';
import { t, has, num, clock, nameOfKind, nameOfWeapon, orderName } from './text.js';
import { TRENCH, SHAPES } from '../sim/earth.js';
import { STRUCTURES } from '../sim/data/units.js';
import { WEAPONS } from '../sim/data/weapons.js';
import { numbers } from './facts.js';

const CSS = `
.ob-w{display:flex;flex-direction:column;align-items:flex-start;gap:.9rem}
.ob{width:68.8rem;padding:.82rem .75rem .8rem;animation:h-in .16s}.h-narrow .ob{width:58.4rem}
.ob-1{display:flex;gap:1rem}.h-narrow .ob-1{gap:.7rem}
.ob-1 .of-btn{flex:1 1 0;height:2.9rem;min-height:0;padding:0 .8rem!important;gap:.7rem;color:#efefeb;border-radius:.45rem!important;font-size:max(1.16rem,10px)!important;letter-spacing:.1em!important}.ob-1 .of-btn .ic{width:1.9rem;height:1.9rem}
.ob-1 .n{font-size:1.5rem;font-weight:450;letter-spacing:0;color:#a9abae;margin-left:.25rem}.ob-1 .of-btn.on .n{color:#c9a468}.ob-1 .of-btn.off .n{color:var(--off)}.ob-1.many{gap:.6rem}.ob-1.many .of-btn{gap:.6rem;letter-spacing:.07em!important;padding:0 .7rem!important}.ob-1.many .n{margin-left:0}
.ob-2{display:flex;align-items:center;gap:.65rem;margin-top:1rem}.ob-2.aim>.cap{color:var(--act)!important}.ob-2>.cap{flex:1 1 0;min-width:0;padding-left:.25rem;font-size:max(1.03rem,9.2px);font-weight:600;letter-spacing:.13em;text-transform:uppercase;color:#d2d0c8}.h-narrow .ob-2{gap:.45rem}.h-narrow .ob-2>.cap{letter-spacing:.08em}.h-tiny .ob-2>.cap{letter-spacing:.02em;padding-left:0}.h-tiny .dt .dr-a{letter-spacing:-.03em!important}
.dt{position:relative;flex:none;width:4.3rem;height:3.4rem;display:grid!important;place-items:center;border:1px solid rgba(222,222,212,.15)!important;border-radius:.5rem!important;background:rgba(0,0,0,.2)!important}.hud .dt{color:#efefeb}.h-narrow .dt{width:3.75rem;height:3.2rem}
.dt .ic.dr{width:3.5rem;height:3rem}.h-narrow .dt .ic.dr{width:3.1rem;height:2.66rem}.dt .dr-a{font-size:var(--t1);font-weight:600;letter-spacing:.03em;text-transform:uppercase}.h-narrow .dt .dr-a{letter-spacing:.02em}.h-fine .dt .dr-a{letter-spacing:-.01em}
.dt:hover{border-color:rgba(236,236,228,.6)!important;background:rgba(66,65,60,.45)!important}.dt.on{border-color:var(--act)!important;box-shadow:inset 0 0 0 .5px var(--act);color:var(--act);background:rgba(60,48,29,.5)!important}.dt.pk{border-color:#ffe7b8!important;box-shadow:inset 0 0 0 1px #ffe7b8,0 0 1rem rgba(255,224,168,.22);color:#c9a468;background:rgba(60,48,29,.36)!important}
/* plan */
.ob-s{display:flex;align-items:center;gap:1.3rem;height:2.7rem;padding:0 1.35rem 0 1.25rem;white-space:nowrap;text-transform:uppercase;background:rgba(14,13,11,.74)!important;animation:h-in .16s}.ob-s b{font-size:max(1.06rem,9.4px);font-weight:600;letter-spacing:.11em;color:var(--act)}.ob-s b i{font-style:normal;margin:0 .85em}.ob-s span{font-size:max(1.02rem,9.2px);font-weight:600;letter-spacing:.09em;color:#d2d3d1}/* the drill under the pointer: its name, when to use it, after a moment how it is done */.ob-s u:empty{display:none}.ob-s.say u{flex:0 1 auto;font-size:var(--t4);line-height:1.35;text-decoration:none;text-transform:none;color:#b4b6b8}.ob-s.say{align-items:baseline;gap:1.2rem;height:auto;max-width:100%;padding:.55rem 1.3rem;white-space:normal}.ob-s.say b{flex:none;line-height:1.7rem}.ob-s.say span{font-size:1.28rem;font-weight:500;line-height:1.35;letter-spacing:0;text-transform:none;color:#e6e6e2}
/* trench */
.tre{width:62rem;padding:.55rem .75rem .75rem;animation:h-in .16s}.h-narrow .tre{width:58.4rem}
.tr-p{display:flex;gap:.3rem}.tr-p button{position:relative;flex:1 1 auto;white-space:nowrap;display:grid!important;justify-items:center;gap:.5rem;padding:.7rem 0 .75rem!important;border-radius:.4rem!important;color:#94979c;font-size:var(--t2)!important;font-weight:600!important;letter-spacing:.09em!important;text-transform:uppercase}.tr-p .ic.pat{width:4.8rem;height:1.6rem}
.h-fine .tr-p button{letter-spacing:.03em!important}.h-fine .tr-p{gap:.1rem}.tr-p button:hover,.tr-t button:hover{color:#fff;background:rgba(120,118,108,.2)!important}.tr-p button.on{color:#fff}.tr-p button.on::after{content:"";position:absolute;left:18%;right:18%;bottom:.1rem;height:.2rem;background:#f1f1ee}.tr-p.no{opacity:.3;pointer-events:none}
.tr-t{display:flex;align-items:center;gap:.2rem;margin-top:.5rem;padding-top:.6rem;border-top:1px solid rgba(222,222,212,.14)}.tr-t button{display:flex!important;align-items:center;gap:.6rem;height:2.5rem;padding:0 .85rem!important;border-radius:.4rem!important;color:#94979c;font-size:var(--t2)!important;font-weight:600!important;letter-spacing:.09em!important;text-transform:uppercase;white-space:nowrap}.tr-t button.on{color:var(--act);background:var(--actbg)!important;box-shadow:inset 0 0 0 1px var(--act)}.tr-t .mid{flex:1}.tr-t .fc{color:#f4f4f1}.tr-t .fc .ic{width:1.6rem;height:1.6rem}.tr-t .ud.off{color:var(--off);pointer-events:none}.h-narrow .tr-t button{padding:0 .6rem!important;letter-spacing:.05em!important}.h-tiny .tr-t button{padding:0 .42rem!important;letter-spacing:.02em!important}
.tr-i{align-self:center;display:flex;align-items:center;gap:1.4rem;min-height:2.7rem;padding:.45rem 1.3rem;background:rgba(14,13,11,.8);border-radius:var(--r);font-size:1.3rem;line-height:1.35;color:#e0e0db;max-width:60rem}.tr-i b{font-weight:600;color:#fff}.tr-i .amb{color:var(--amb)}.tr-i .no{color:var(--no)}.tr-i em{font-style:normal;color:#a6a8ac}
.tre.dr{background:rgba(14,13,11,.22);pointer-events:none}.tre.dr::before{opacity:.3}.tre.dr button:not(.on),.tre.dr .tr-t{opacity:.32}.tre.dr button{pointer-events:none}
/* strips */
.md{display:flex;align-items:center;gap:1.2rem;min-height:4.4rem;padding:.7rem .8rem .7rem 1.4rem;animation:h-in .16s}.md h5{margin:0;font-size:1.3rem;font-weight:650;letter-spacing:.09em;text-transform:uppercase;white-space:nowrap}.md .ic{width:1.7rem;height:1.7rem}.md>.ic{color:var(--act)}.md p{margin:0;font-size:1.3rem;line-height:1.3;color:#c2c3c1;flex:0 1 auto;min-width:0}.md .ld{position:relative;width:11rem;height:.4rem;background:rgba(255,255,255,.16)}.md .ld b{position:absolute;inset:0 auto 0 0;background:#f4f4f1}.md .ld.rl b{background:var(--amb)}.md .st2{min-width:13rem;font-size:var(--t4);font-weight:600;letter-spacing:.07em;text-transform:uppercase;color:#a9d9b8;white-space:nowrap}.md .st2.no{color:var(--amb)}.md .of-btn{height:2.9rem}
`;
export const DRILLS = ['direct', 'auto', 'flank', 'pincer', 'line', 'smoke', 'trench', 'house', 'pillbox', 'creep', 'breach', 'spread'];
const LINES = ['zigzag', 'sawtooth', 'square', 'snake', 'bays', 'line', 'straight', 'ring'].filter(k => SHAPES.includes(k)), ROW = ['fire', 'comm', 'sap', 'pit', 'dugout', 'tank'], sum = (L, f) => { let n = 0; for (const q of L) for (const m of q.men) if (!m.state) n += f(m) || 0; return n; }, rounds = (m, k) => { let n = 0; for (const g of m.w || []) if (g.W.kind === k) n += g.mag + g.ammo; return n; };
// First row: [id, icon, what is left, text when there is none]. Engineers get their tools instead of the rocket they do not have.
const THROW = { smoke: L => sum(L, m => m.smokes), grenade: L => sum(L, m => m.nades), rocket: L => sum(L, m => rounds(m, 'rocket')), fire: L => sum(L, m => rounds(m, 'lob')), drone: L => sum(L, m => m.role === 'drone' ? m.drones : 0) };
const ICONS = { smoke: 'smoke', grenade: 'grenade', rocket: 'rocket', fire: 'shell', drone: 'drone', mines: 'mine', wire: 'link', dig: 'spade' };

// What an assaulting squad is up to: { drill: chosen, picked: the one it uses, step: id of a text 'step.<id>', n: number for that text } or null
const ASSAULT = { assault: 1, clear: 1, secure: 1, breach: 1 };
export function planOf(w, q) {
  const r = w.drills?.status?.(q); if (r) return r; const o = q.order; if (!o || !ASSAULT[o.t]) return null; const drill = q.drill || 'auto', hot = w.tick - q.contact < 160, B = o.b >= 0 ? w.grid.buildings[o.b] : null, foe = o.id ? w.byId.get(o.id) : null; let picked = drill;
  if (drill === 'auto') picked = o.t === 'breach' ? 'breach' : B ? 'house' : foe?.isStr ? ['bunker', 'pillbox', 'mgnest', 'tower', 'outpost'].includes(foe.kind) ? 'pillbox' : 'direct' : foe?.inT || w.earth.depth(o.x, o.y) > .8 ? 'trench' : 'direct';
  let step = 'close', n = 0; if (B) { const inn = q.men.filter(m => m.mode === 1 && m.b === o.b && !m.state), near = q.men.filter(m => !m.state && Math.hypot(m.x - B.x, m.y - B.y) < Math.max(B.cw, B.cd) * 1.8 + 5).length; if (inn.length) { n = Math.max(...inn.map(m => m.fl)) + 1; step = hot ? 'floor' : 'search'; } else step = near * 2 > q.men.length ? 'stack' : q.phase === 2 ? 'door' : hot ? 'win' : 'close'; }
  else if (picked === 'trench') step = q.men.filter(m => m.inT).length * 2 > q.men.length ? 'along' : q.phase === 2 ? 'jump' : hot ? 'win' : 'close'; else step = q.phase === 2 ? 'rush' : q.phase === 1 || hot ? 'win' : 'close'; return { drill, picked, step, n };
}

// Numbers in the tooltips of the first row, out of the weapon tables. Smoke hides for about 24 seconds (combat.js addSmoke)
const N = numbers(), REACH = { smoke: { n: WEAPONS.smoke.range, s: 24 }, grenade: { n: WEAPONS.frag.range }, rocket: { n: WEAPONS.at4.range, tf: N.tf, ts: N.ts, tr: N.tr }, fire: { m: WEAPONS.mortar.min, n: WEAPONS.mortar.range } };
export class OrderBar {
  constructor(h) { addCss('orderbar', CSS, '.hud'); this.h = h; this.el = el('div', 'ob-w', h.bottom); this.kind = ''; this.t = 0; this.ver = -1; this.P = {}; this.ro = globalThis.ResizeObserver ? new ResizeObserver(() => this.place()) : null; this.ro?.observe(this.el); }
  // Nothing in it depends on the size of the window, only its place: building it again would let it fade in once more at every step of a window that is being pulled
  layout() { this.card = null; this.t = 0; }
  dispose() { this.ro?.disconnect(); this.el.remove(); }
  // The bar stands in the middle of the window. When the card at the left, the chips or a long column at the right leave less room there, it moves over, and long texts break into two lines
  place() {
    const h = this.h; if (!this.kind || !h.cards?.box) return; const f = uiFactor(), W = h.W * f, r = this.el.getBoundingClientRect(), P = h.rightOff ? null : h.cards.box.getBoundingClientRect(), C = h.feed.chips.getBoundingClientRect(), L = this.card && !h.side ? 436 * f : Math.max(this.card ? 436 * f : 0, (C.width ? C.right : 0) + 10 * f), R = (P?.width && P.bottom > r.top - 8 * f ? P.left : W) - 8 * f, mid = W / 2 + (h.W < 1600 ? 22 * f : 0);
    sty(this.el, 'max-width', Math.round(R - L) + 'px'); sty(h.bottom, '--bx', Math.round(Math.min(Math.max(0, L - mid + r.width / 2), R - mid - r.width / 2)) + 'px');
  }
  what() { const g = this.h.game, m = g.mode; if (!this.h.live) return ''; if (m?.k === 'trench') return 'trench'; if (m?.k === 'strike' && m.jet) return 'jet'; if (m?.k === 'direct') return 'direct'; if (m?.k === 'pulldown') return 'pull'; const L = this.squads; return L.length ? 'orders' + this.row(L).join() : ''; }
  get squads() { const h = this.h, S = h.game.sel; return S?.active ? S.active.filter(e => e.isSquad && (S.mine ? S.mine(e) : e.pl === h.me)) : h.picked.filter(e => e.isSquad && e.pl === h.me); }
  row(L) { const eng = L.some(q => q.kind === 'engineer'), tube = L.some(q => q.men.some(m => m.w?.some(g => g.W.kind === 'lob'))), dr = L.some(q => q.men.some(m => m.role === 'drone')), rk = L.some(q => q.men.some(m => m.w?.some(g => g.W.kind === 'rocket'))); return ['smoke', 'grenade', rk || !eng && !tube && !dr ? 'rocket' : '', tube ? 'fire' : '', dr ? 'drone' : '', eng ? 'mines' : '', eng ? 'wire' : '', eng ? 'dig' : ''].filter(Boolean); }
  update(now) {
    const h = this.h, S = h.game.sel, k = this.what(); if (now < this.t && k === this.kind && S?.ver === this.ver) return; this.t = now + .1; this.ver = S?.ver; const c = !!h.root._c?.['has-card'], moved = k !== this.kind || c !== this.card; this.card = c; if (k !== this.kind) { this.kind = k; this.el.textContent = ''; this.P = {}; if (k) this['new_' + (k.startsWith('orders') ? 'orders' : k)](); } show(this.el, !!k); if (k) this['set_' + (k.startsWith('orders') ? 'orders' : k)](now); if (k && moved) this.place();
  }

  // --- orders and drills -----------------------------------------------------------------------------------------------------
  new_orders() {
    const h = this.h, P = this.P, L = this.squads, R = this.row(L), S = P.s = el('div', 'ob-s of-pan', this.el, '<b></b><span></span><u></u>'), B = P.bar = el('div', 'ob of-pan hit', this.el), A = el('div', 'ob-1' + (R.length > 3 ? ' many' : ''), B), D = P.row = el('div', 'ob-2', B, `<span class="cap of-cut">${orderName('assault')}</span>`); show(S, false); P.b = {}; P.d = {}; B.addEventListener('contextmenu', e => e.preventDefault());
    for (const id of R) { const b = btn('of-btn soft', A, `${icon(ICONS[id])}<span>${has('ord.' + id) ? orderName(id) : t('bar.' + id)}</span><span class="n"></span>`, () => { if (b._c?.off) { h.sound('deny'); h.toast(t('none.' + id), 'no'); return; } this.press(id); this.t = 0; }); P.b[id] = { b, n: b.lastChild }; h.tips.on(b, () => `<p>${t(b._c?.off ? 'none.' + id : 'bar.' + id + '.tip', REACH[id])}${h.cap(id)}</p>`, { side: 'up', by: () => this.above() }); }
    for (const id of DRILLS) { const b = btn('dt', D, id === 'auto' ? `<b class="dr-a">${t('drill.auto')}</b>` : drillIcon(id), () => this.pick(id)); P.d[id] = b; b.addEventListener('pointerenter', () => { this.over = id; this.overT = performance.now(); this.t = 0; }); } /* no tooltip: the line above says it, and a plate over the icon would only hide the row between them */
    D.addEventListener('pointerleave', () => { this.over = ''; this.t = 0; }); this.over = ''; if (this.until === undefined) this.until = h.hints === false ? 0 : performance.now() + 8000; /* the first time in a battle the chosen one says its name without being asked */
  }
  // Tooltips stay clear of the plan chip
  above() { return this.P.s && !this.P.s._c?.['of-hide'] ? this.P.s : this.P.bar || this.el; }
  press(id) { const h = this.h; if (id === 'mines' || id === 'wire') { h.sound('click'); h.mode(h.game.mode?.kind === id ? null : { card: id }); } else if (id === 'dig') { h.sound('click'); h.mode({ card: 't:fire', ...h.cards.shape }); } else h.give(id); }
  pick(id) { const h = this.h, L = this.squads, m = h.game.mode, on = L.every(q => (q.drill || 'auto') === id), aim = m?.k === 'order' && m.what === 'assault'; h.send({ c: 'drill', ids: L.map(q => q.id), v: id }); if (!h.game.net) for (const q of L) q.drill = id; h.sound('click'); h.mode(on && aim ? null : { k: 'order', o: 'assault' }); this.t = 0; }
  set_orders() {
    const h = this.h, w = h.w, P = this.P, L = this.squads, m = h.game.mode, aim = m?.k === 'order' ? m.what : ''; if (!L.length) return;
    for (const id in P.b) { const o = P.b[id], f = THROW[id], n = f ? f(L) : id === 'dig' ? null : w.cost(h.me, STRUCTURES[id].cost); txt(o.n, n === null ? '' : String(n)); cls(o.b, 'off', !!f && n <= 0); cls(o.b, 'on', aim === id || m?.kind === id); }
    cls(P.row, 'aim', aim === 'assault'); const d = L[0].drill || 'auto', same = L.every(q => (q.drill || 'auto') === d); let plan = null, job = ''; for (const q of L) if ((plan = planOf(w, q))) { job = q.order?.t || ''; break; } for (const id of DRILLS) { const b = P.d[id]; cls(b, 'on', same && d === id); cls(b, 'pk', !!plan && plan.drill === 'auto' && plan.picked === id); }
    /* the line above the row: the drill under the pointer, else what the squad is up to, else (the first time) the drill that is chosen */
    const say = this.over || (!plan && performance.now() < this.until ? d : ''); show(P.s, !!(say || plan)); cls(P.s, 'say', !!say); if (say) { htm(P.s.firstChild, t('drill.' + say)); txt(P.s.children[1], t('drill.' + say + '.when')); /* who rests on it also reads how it is done */ txt(P.s.children[2], this.over && performance.now() - this.overT > 1100 ? t('drill.' + say + '.tip') : ''); P.s.style.marginLeft = '0'; this.at = ''; }
    else if (plan) { if (plan.step === 'done' && plan.left) { plan.step = 'left'; plan.n = plan.left; } const own = job && job !== 'assault', auto = plan.drill === 'auto' && !own, c = htm(P.s.firstChild, auto ? `${t('drill.auto')}<i>&middot;</i>${t('drill.' + plan.picked)}` : own ? orderName(job) : t('drill.' + plan.picked)), /* only an assault leaves the way to the leader; CLEAR HOUSE, BLOW WALL and SECURE are what they are called */ s = t(has('step.' + plan.step) ? 'step.' + plan.step : 'step.close', { n: plan.n || 1 }), k = plan.picked + s; txt(P.s.children[1], s); if (c || this.at !== k) { this.at = k; const b = P.d[plan.picked] || P.d.auto, x = Math.min(b.offsetLeft + (b.offsetWidth - P.s.offsetWidth) / 2, P.bar.offsetWidth - P.s.offsetWidth); P.s.style.marginLeft = Math.max(0, x) + 'px'; } }
  }

  // --- drawing a trench ------------------------------------------------------------------------------------------------------
  new_trench() {
    const h = this.h, P = this.P; P.i = el('div', 'tr-i', this.el); const B = P.bar = el('div', 'tre of-pan hit', this.el), A = P.pr = el('div', 'tr-p', B), T = el('div', 'tr-t', B); P.p = {}; P.t = {}; B.addEventListener('contextmenu', e => e.preventDefault()); const say = k => ({ on: () => { this.tip = k; this.t = 0; }, off: () => { this.tip = null; this.t = 0; } }), hov = (b, k) => { const s = say(k); b.addEventListener('pointerenter', s.on); b.addEventListener('pointerleave', s.off); };
    for (const id of LINES) { const b = P.p[id] = btn('', A, `${patternIcon(id)}<span>${t('shape.' + id)}</span>`, () => { const m = h.game.mode; m.shape = id; m.sig = ''; this.keep(m); }); hov(b, 'shape.' + id + '.tip'); } for (const id of ROW) { const b = P.t[id] = btn('', T, `<span>${t('ttype.' + id)}</span>`, () => { const m = h.game.mode; m.reset?.(); m.type = id; m.sig = ''; this.keep(m); }); hov(b, 'trench.' + id + '.tip'); }
    el('span', 'mid', T); P.f = btn('fc', T, `<span>${t('trench.facing')}</span>${icon('right')}`, () => { const m = h.game.mode; m.flip = !m.flip; m.sig = ''; this.keep(m); }); hov(P.f, 'trench.facing.tip'); P.u = btn('ud', T, `<span>${t('trench.undo')}</span>`, () => { h.game.mode.undo(); this.t = 0; }); hov(P.u, 'trench.undo.tip'); this.tip = null;
  }
  keep(m) { this.h.cards.shape = { shape: m.shape, flip: m.flip }; this.h.sound('click'); this.t = 0; }
  set_trench() {
    const h = this.h, w = h.w, P = this.P, m = h.game.mode, T = TRENCH[m.type], spot = m.spot; for (const id in P.p) cls(P.p[id], 'on', m.shape === id && !spot); for (const id in P.t) cls(P.t[id], 'on', m.type === id); cls(P.pr, 'no', !!spot); cls(P.bar, 'dr', !!m.drawing); const yaw = (h.game.cam?.yaw ?? 45) * Math.PI / 180, p = m.pts?.[0] || (m.p?.on ? [m.p.x, m.p.y] : [w.map.size / 2, w.map.size / 2]), f = m.r?.face ?? m.face?.(p[0], p[1]) ?? 0, sx = Math.cos(f) * Math.sin(yaw) - Math.sin(f) * Math.cos(yaw), sy = (Math.cos(f) * Math.cos(yaw) + Math.sin(f) * Math.sin(yaw)) * .577; sty(P.f.lastChild, 'transform', `rotate(${Math.round(Math.atan2(sy, sx) * 57.3)}deg)`);
    cls(P.u, 'off', !(m.pts?.length || (w.trench?.plans || []).some(q => q.pl === h.me && !q.str))); let s; if (this.tip) s = `<span>${t(this.tip)}</span>`; else if (m.r && (m.pts?.length || spot)) { const c = m.cost ? `<b class="${m.poor ? 'amb' : ''}">${num(m.cost)} ${t('hud.supply').toLowerCase()}</b>` : `<b>${t('card.free')}</b>`; s = m.why ? `<span class="no">${m.why}</span>` : `<b>${Math.round(m.len || 0)} m</b><span><em>${t('trench.digger')}</em> <b>${clock(m.time || 0)}</b></span><span><em>${t('trench.squad')}</em> <b>${clock(m.squadTime || m.time || 0)}</b></span>${T.men ? `<span><em>${t('trench.room')}</em> <b>${spot ? T.men : Math.max(1, Math.round((m.len || 0) / 3.6) * T.men)}</b></span>` : ''}${c}`; } else s = `<span>${t(spot ? 'trench.how1' : 'trench.how')}</span>`; htm(P.i, s);
  }

  // --- jets: which weapon ------------------------------------------------------------------------------------------------------
  new_jet() { const h = this.h, m = h.game.mode, B = el('div', 'md of-pan hit', this.el, `${icon('jet')}<h5>${nameOfKind(m.kind)}</h5>`); this.P.m = {}; for (const k of ['missiles', 'guns']) { const b = this.P.m[k] = btn('of-btn soft', B, `${icon(k === 'guns' ? 'ammo' : 'missile')}<span>${t('jet.' + k)}</span>`, () => { h.game.mode.how = k; h.game.mode.a = null; h.sound('click'); this.t = 0; }); h.tips.on(b, () => `<p>${t('jet.' + k + '.tip')}${h.cap('turn')}</p>`, { side: 'up' }); } }
  set_jet() { for (const k in this.P.m) cls(this.P.m[k], 'on', (this.h.game.mode.how || 'missiles') === k); }

  // --- the player is the gunner ----------------------------------------------------------------------------------------------------
  new_direct() { const h = this.h, B = el('div', 'md of-pan hit', this.el, `${icon('target')}<h5></h5><i class="ld"><b></b></i><span class="st2"></span><p>${t('direct.how')}</p>`), P = this.P; [, P.n, P.l, P.s] = B.children; btn('of-btn soft', B, `${t('direct.end')}<span class="of-key">${h.key$('fire') || 'Esc'}</span>`, () => { h.sound('click'); h.mode(null); }); }
  set_direct() {
    const h = this.h, L = h.picked.filter(v => v.isVeh && !v.dead), v = L.find(v => v.guns?.some(g => g.W.kind === 'shell' || g.W.kind === 'cannon')), g = v?.guns.find(g => g.W.kind === 'shell' || g.W.kind === 'cannon'), P = this.P; if (!g) return; const load = g.rl > 0 ? 1 - g.rl / (g.W.reload || 1) : 1, w = v.direct?.why, k = g.mag + g.ammo <= 0 ? 'ammo' : w || (g.rl > 0 ? 'load' : ''); txt(P.n, nameOfWeapon(g.W) + (L.length > 1 ? ' \u00d7' + L.length : '')); sty(P.l.firstChild, 'width', pct(load)); cls(P.l, 'rl', g.rl > 0); cls(P.s, 'no', !!k); txt(P.s, k ? t(has('nofire.' + k) ? 'nofire.' + k : 'why.' + k) : t('direct.ready'));
  }

  // --- pulling down ------------------------------------------------------------------------------------------------------------------
  new_pull() { const h = this.h, B = el('div', 'md of-pan hit', this.el, `${icon('pull')}<h5>${t('ord.pulldown')}</h5><p></p>`); this.P.t = B.lastChild; btn('of-btn soft', B, `${t('pull.end')}<span class="of-key">Esc</span>`, () => { h.sound('click'); h.mode(null); }); }
  set_pull() { const m = this.h.game.mode, n = m.marked?.size || 0; let r = 0; if (n && m.back) for (const id of m.marked) { const e = this.h.w.byId.get(id); if (e) r += m.back(e); } htm(this.P.t, n ? t('pull.marked', { n, r: num(r) }) : t('pull.how')); }
}
