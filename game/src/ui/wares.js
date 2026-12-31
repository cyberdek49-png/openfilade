// What can be ordered in the building that is selected: a row each with how many there are or on their way, how many there may be, and the price, or the reason why not. Used by selection.js; w.training.wares(s) says which.
//   outpost: gunners, observer, medic, runners     headquarters, forward base: its lorries, ammo truck, digger     medic tent: stretcher men, ambulance
//   click = one, Shift = five, right click = the last one back. The line below a row belongs to the one that is on its way; the tooltip is the one of the card
import { addCss } from './style.js';
import { el, txt, cls, sty, show, btn, pct } from './dom.js';
import { icon, unitIcon } from './icons.js';
import { t, num, nameOfKind } from './text.js';
import { jobs } from './cards.js';
import { cardTip } from './tooltip.js';

const CSS = `
.wrs{margin:.1rem 0 .3rem;border-top:1px solid rgba(222,222,212,.16);padding-top:.45rem}
.wr{position:relative;display:grid!important;grid-template-columns:3.6rem minmax(0,1fr) auto minmax(6rem,auto);align-items:center;column-gap:1rem;width:100%;height:2.75rem;padding:0 .7rem 0 .8rem!important;border-radius:.3rem!important;text-align:left!important;font-size:1.35rem!important}
.wr::before{content:"";position:absolute;left:0;top:.3rem;bottom:.3rem;width:.24rem;background:#f4f4f1;opacity:0}.wr:hover{background:rgba(120,118,108,.24)!important}.wr:hover::before{opacity:1}
.wr .ic.tile{width:3.4rem;height:1.6rem;color:#eaeae6}.wr>.ic:not(.tile){width:1.7rem;height:1.7rem;margin:0 auto;color:#eaeae6}.wr .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#e8e8e4}
.wr .ct{display:flex;align-items:center;gap:.8rem;font-weight:600;color:#a6a8ac}.wr .ct b{min-width:3.4rem;text-align:right;font-weight:600}.wr .pp{display:flex;gap:.32rem}.wr .pp s{width:.72rem;height:.72rem;border:1px solid #8a8c90}.wr .pp s.f{background:#f4f4f1;border-color:#f4f4f1}.wr .pp s.c{background:var(--act);border-color:var(--act)}
.wr .pr{display:flex;align-items:center;justify-content:flex-end;gap:.4rem;font-weight:650;color:#f4f4f1;white-space:nowrap}.wr .pr .ic{width:1.3rem;height:1.3rem;color:#cfcfca}.wr .pr em{font-style:normal;font-weight:500;font-size:var(--t3);color:#8d8f94}
.wr.poor .pr{color:var(--amb)}.wr.no .nm,.wr.no .ic{color:#7d7f84!important}.wr.no .pr .ic,.wr.no .pr b{display:none}.wr:not(.no) .pr em{display:none}
.wr u{position:absolute;left:.8rem;right:.7rem;bottom:.12rem;height:.2rem;background:rgba(255,255,255,.14)}.wr u s{position:absolute;inset:0 auto 0 0;background:var(--act)}.wr.hit{background:rgba(222,220,208,.3)!important}
`;
export const wareKinds = (w, s) => w.training?.wares?.(s).map(o => o.kind) || [];

export class Wares {
  constructor(h, box, s) {
    addCss('wares', CSS, '.hud'); this.h = h; this.s = s; const L = h.w.training?.wares?.(s) || []; this.rows = []; if (!L.length) return; const B = el('div', 'wrs', box);
    for (const o of L) { const m = o.max > 0 && o.max < 9 ? o.max : 0, r = { kind: o.kind, o, S: null }, b = r.b = btn('wr', B, `${unitIcon(o.kind, s.side)}<span class="nm">${nameOfKind(o.kind)}</span><span class="ct"><span class="pp">${'<s></s>'.repeat(m)}</span><b></b></span><span class="pr"><b></b>${icon('supply')}<em></em></span><u><s></s></u>`, ev => this.use(r, ev?.shiftKey ? 5 : 1)); r.pp = [...b.querySelectorAll('.pp s')]; r.n = b.querySelector('.ct b'); r.p = b.querySelector('.pr b'); r.w = b.querySelector('.pr em'); r.u = b.querySelector('u'); r.l = r.u.firstChild; b.addEventListener('contextmenu', ev => { ev.preventDefault(); this.back(r); }); h.tips.on(b, () => cardTip(o.kind, h.faction, { ...r.S, use: r.S?.lock ? '' : t('card.keys') }), { side: 'right' }); this.rows.push(r); }
    this.set();
  }
  set() {
    if (!this.rows.length) return; const h = this.h, w = h.w, s = this.s, J = new Map(jobs({ str: [s], training: w.training }, s.pl).map(j => [j.kind, j])), army = h.topbar?.army ?? w.army(s.pl), W = w.training.wares(s);
    for (const r of this.rows) {
      const o = W.find(q => q.kind === r.kind) || r.o, j = J.get(r.kind), S = r.S = h.cards.state(r.kind, J, army), full = o.max > 0 && o.n >= o.max; if (full && !S.lock) { S.lock = true; S.why = t('card.limit'); } const no = !!(S.lock || S.stop); r.pp.forEach((e, i) => { cls(e, 'f', i < o.n - (j?.n || 0)); cls(e, 'c', i >= o.n - (j?.n || 0) && i < o.n); }); txt(r.n, o.max > 0 ? `${o.n} / ${o.max}` : String(o.n)); txt(r.p, S.cost ? num(S.cost) : t('card.free')); txt(r.w, no ? S.why || '' : ''); cls(r.b, 'no', no); cls(r.b, 'poor', !no && !!(S.short || S.menShort || S.full)); show(r.u, !!j); if (j) sty(r.l, 'width', pct(j.k));
    }
  }
  use(r, n) { const h = this.h, S = r.S; if (!S || S.why) { h.sound('deny'); if (S?.why) h.toast(S.why, 'no'); return; } h.send({ c: 'train', kind: r.kind, at: this.s.id, n }); h.sound('confirm'); cls(r.b, 'hit', true); setTimeout(() => cls(r.b, 'hit', false), 130); }
  back(r) { if (!this.s.q.some(e => e.kind === r.kind)) return; this.h.send({ c: 'cancel', id: this.s.id, kind: r.kind }); this.h.sound('sell'); }
}
