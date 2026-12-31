// Somebody comes into a battle that runs already and takes over the army of a general (sim/rules.js: the order `seat` with k 'new'). He himself gets a card: whom he follows, which side is his, what has been built, and the way to the headquarters. It goes with his first order or after forty seconds. Everybody else reads one line about it (feed.js).
//   led(i)    who led the men of player i last, as long as this page has seen it: the order itself puts the general away. '' = nobody
import { addCss } from './style.js';
import { el, txt, sty, show, btn, esc } from './dom.js';
import { t, num } from './text.js';
import { series } from './lang.js';

const LAST = 40, FRESH = 900, /* ticks: whoever needs a while until his picture stands still gets it */ CSS = `
.h-top>.rel{order:9}.rel{width:50rem;max-width:calc(100vw - 4rem);padding:1.05rem 1.2rem 1.1rem;background:rgba(12,11,10,.94)!important;animation:h-in .2s;pointer-events:auto}.rel h3{margin:0;font-size:1.6rem;font-weight:650;line-height:1.3;color:#f4f4f1}.rel p{display:flex;align-items:baseline;gap:.7rem;margin:.25rem 0 0;font-size:1.35rem;line-height:1.4;color:#c6c7c9}.rel p b{font-weight:650;color:#f4f4f1}.rel p i{align-self:center;width:.95rem;height:.95rem;flex:none;transform:rotate(45deg) scale(.8);background:var(--tc)}
.rel dl{display:grid;grid-template-columns:repeat(4,1fr);gap:1rem;margin:.95rem 0 1rem;padding:.8rem 0 .75rem;border:solid rgba(222,222,212,.16);border-width:1px 0}.rel dl div{min-width:0}.rel dd{margin:0;font-size:1.7rem;font-weight:550;line-height:1.1;color:#f4f4f1}.rel dt{margin-top:.3rem;font-size:var(--t1);font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:#a3a4a8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rel>div{display:flex;justify-content:flex-end;gap:.7rem}.rel .of-btn{height:2.8rem;padding:0 1.1rem!important}
`;
export class Relief {
  constructor(h) { addCss('relief', CSS, '.hud'); this.h = h; this.L = []; this.t = 0; this.on = false; this.done = false; this.el = null; }
  led(i) { return this.L[i] || ''; }
  // since when he leads these men, when somebody else has led them before: the roll of the battle knows it (sim/roll.js), and how many orders he has given since
  get mine() { const r = this.h.w.roll; return r?.row?.(this.h.me, r.last[this.h.me]) || [[], 0, 0]; }
  get came() { const [A] = this.mine; return A.length === 1 && A[0] > 0 ? A[0] : 0; }
  close() { this.done = true; this.on = false; if (this.el) { this.el.remove(); this.el = null; } }
  // Where he has to look first: his headquarters, else another base, else where most of his men are
  home() { const w = this.h.w, me = this.h.me, B = w.str.filter(s => s.pl === me && !s.gone && s.def.base), hq = B.find(s => s.def.id === 'hq') || B[0]; if (hq) return { k: hq.def.id === 'hq' ? 'hq' : 'base', x: hq.x, y: hq.y }; const q = w.squads.filter(q => q.pl === me && !q.gone && q.men.length).sort((a, b) => b.men.length - a.men.length)[0]; return q ? { k: 'men', x: q.x, y: q.y } : null; }
  build() {
    const h = this.h, w = h.w, P = h.P, g = this.led(P.i), mates = w.teams[P.team].players.filter(i => i !== P.i).map(i => w.players[i]).filter(q => !q.ai && !q.out && !q.away).map(q => q.name), home = this.home(), B = this.el = el('div', 'rel of-pan2 hit', h.top); this.n0 = this.mine[2];
    el('h3', '', B, g ? t('rel.from', { g: esc(g) }) : t('rel.yours')); const p = el('p', '', B, `<i></i><span><b>${esc(w.teams.length > 2 ? t('fac.' + P.faction) : h.sideName(P.team))}</b>${mates.length ? t('rel.sep') + t('rel.with', { n: series([...mates.slice(0, 3).map(esc), ...(mates.length > 3 ? [t('rel.more', { n: mates.length - 3 })] : [])]) }) : ''}</span>`); sty(p, '--tc', h.playerColor(P)); /* the colour his men and houses carry in the field */
    this.N = [['men', () => { let n = 0; for (const q of w.squads) if (q.pl === P.i && !q.gone) n += q.men.length; return n; }], ['veh', () => w.veh.filter(v => v.pl === P.i && !v.dead && !v.auto).length], ['bases', () => w.str.filter(s => s.pl === P.i && !s.gone && s.def.base).length], ['supply', () => Math.floor(P.supply)]].map(([k, f], i) => { if (!this.dl) this.dl = el('dl', '', B); const d = el('div', '', this.dl), dd = el('dd', '', d); el('dt', '', d, t('watch.' + k)); void i; return [dd, f]; }); this.dl = null;
    const d = el('div', '', B); btn('of-btn', d, t('rel.ok'), () => { h.sound('click'); this.close(); }); if (home) btn('of-btn', d, t('rel.go.' + home.k), () => { h.sound('confirm'); const q = this.home() || home; h.fly(q.x, q.y); this.close(); }); this.nums();
  }
  nums() { for (const [e, f] of this.N) txt(e, num(f())); }
  update(now) {
    if (now < this.t) return; this.t = now + .4; const h = this.h, w = h.w; w.players.forEach((P, i) => { if (P.ai?.general) this.L[i] = P.name || t('gen.' + P.ai.general); }); /* the name he has in the table of players */ if (this.done || !h.live || !h.P || w.over) { if (this.on) this.close(); return; }
    if (!this.on) { const c = this.came; if (!c || h.P.ai || h.P.away) return; if (w.tick - c > FRESH) { this.done = true; return; } this.on = true; this.end = now + LAST; h.sound('tab'); this.build(); return; }
    if (now > this.end || this.mine[2] > this.n0) { this.close(); return; } this.nums(); show(this.el, true);
  }
}
