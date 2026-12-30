// For everybody who gives no orders: spectators, replays, players who are out. Instead of the build cards the right column compares the sides and says whose eyes the picture shows.
//   COMPARISON   two sides: numbers left and right, between them a line that is split where the balance stands. More sides: one row each.
//   SEEN BY      EVERYBODY (no fog) or one side: fog, units and map are then exactly what that side knows. It sets game.team; nothing else changes, game.me stays. Keys Alt+1 = everybody, Alt+2 = first side, Alt+3 = second side ...
//   A player who has given up while friends of his fight on gets only the view of his own side and no numbers of the enemy: he may be talking to them.
//   RECORDING    only for replays: place and length, a line to click on (forward: the battle runs ahead; back: it is set up again from a kept state), and a warning when the battle no longer matches its fingerprints (net/replay.js).
// The words here know no "we": Hud.sideName(team) and Hud.teamColor(team) give name and colour of a side.
import { addCss } from './style.js';
import { el, txt, cls, sty, show, btn, pct, esc } from './dom.js';
import { icon } from './icons.js';
import { perMin } from './topbar.js';
import { t, num, clock, addText } from './text.js';

addText({
  'watch.eyes': 'Seen by', 'watch.all': 'Everybody', 'watch.all.tip': 'No fog: the whole battlefield is open.', 'watch.one.tip': 'Fog, units and map as {side} knows them.',
  'watch.others': 'The others', 'watch.men': 'Men', 'watch.veh': 'Vehicles', 'watch.supply': 'Supply', 'watch.income': 'Per minute', 'watch.bases': 'Bases', 'watch.lost': 'Men lost', 'watch.vlost': 'Vehicles lost',
  'watch.lead': '{a} leads {x} : {y}', 'watch.leadB': '{a} leads {x} : {y}, {b} bleeds', 'watch.every': '{a} holds every flag', 'watch.everyB': '{a} holds every flag, {b} bleeds', 'watch.round': 'Round {n} of {of}',
  'watch.take': '{a} is taking it', 'watch.flag': '{a} takes flag {f}', 'watch.loses': '{a} loses {name}', 'watch.taken': '{a} captures {name}', 'watch.strike': '{a} calls in {name}', 'watch.won': 'Round {n} goes to {a}', 'watch.silo': '{a}: missile silo', 'watch.siloReady': '{a}: missile ready', 'watch.now': 'Now you see what {side} sees', 'watch.nowAll': 'Now you see everything', 'watch.own': 'Your side fights on, so you see only what it sees.', 'watch.log': 'Events',
  'watch.tape': 'Recording', 'watch.tape.tip': 'Click the line to go to that moment. Forward, the battle runs ahead; back, it is set up again.', 'watch.ahead': 'Running ahead', 'watch.end': 'The recording ends here', 'watch.differs': 'Since {n} this battle differs from the recorded one. The recording was probably made with other rules.',
});

const CSS = `
.wt{flex:none;width:100%;background:rgba(11,10,9,.94);padding:1.1rem 1.16rem 1.16rem;margin-top:1.3rem}.wt-h{display:grid;grid-template-columns:1fr 1fr;gap:1rem;padding-bottom:.85rem;margin-bottom:.35rem;border-bottom:1px solid rgba(222,222,212,.16)}
.wt-h>div{min-width:0}.wt-h>div+div{text-align:right}.wt-h b{display:flex;align-items:center;gap:.7rem;font-size:1.5rem;font-weight:650;letter-spacing:.08em;text-transform:uppercase;line-height:1.7rem;color:var(--tc)}.wt-h>div+div b{flex-direction:row-reverse}.wt-h b::before{content:"";width:.95rem;height:.95rem;flex:none;transform:rotate(45deg) scale(.8);background:var(--tc)}.wt-h span{display:block;margin-top:.35rem;font-size:var(--t4);color:#a6a8ac;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wt-r{display:grid;grid-template-columns:1fr auto 1fr;align-items:baseline;padding:.62rem 0 .5rem}.wt-r b{font-size:1.6rem;font-weight:550;line-height:1;color:#f4f4f1}.wt-r b:last-of-type{text-align:right}.wt-r span{font-size:var(--t1);font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#a3a4a8}.wt-r u{grid-column:1/4;position:relative;height:.24rem;margin-top:.55rem;background:var(--foe);overflow:hidden}.wt-r u s{position:absolute;inset:0 auto 0 0;background:var(--own);border-right:.2rem solid #0c0b0a}.wt-r.nil u{background:rgba(255,255,255,.14)}.wt-r.nil u s{display:none}
.wt table{width:100%;border-collapse:collapse;font-size:1.35rem}.wt th{padding:.1rem 0 .5rem;font-weight:600;color:#a3a4a8;text-align:right}.wt th .ic{width:1.6rem;height:1.6rem;margin-left:auto}.wt td{padding:.55rem 0;border-top:1px solid rgba(222,222,212,.1);text-align:right}.wt td:first-child{text-align:left;font-weight:600;color:var(--tc);max-width:12rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wt tr.out td{color:#6b6d72}
.wt-e{margin-top:.8rem;padding-top:.95rem;border-top:1px solid rgba(222,222,212,.16)}.wt-e>span{display:block;margin-bottom:.65rem;font-size:var(--t1);font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#a3a4a8}.wt-e>div{display:flex;flex-wrap:wrap;gap:.6rem}.wt-e .of-btn{flex:1 1 auto;height:2.8rem;padding:0 .9rem!important;gap:.6rem;justify-content:center}.wt-e .of-btn i{width:.9rem;height:.9rem;flex:none;transform:rotate(45deg) scale(.8);background:var(--tc)}
.wt-e p{margin:.75rem 0 0;font-size:1.25rem;line-height:1.45;color:#b9bbbe}
.wt-t{margin-top:.95rem;padding-top:.95rem;border-top:1px solid rgba(222,222,212,.16);display:grid;grid-template-columns:1fr auto;align-items:baseline}.wt-t span{font-size:var(--t1);font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#a3a4a8}.wt-t b{font-size:1.35rem;font-weight:550;color:#f4f4f1}.wt-t button{grid-column:1/3;position:relative;display:block;width:100%;height:2rem;margin-top:.2rem;padding:0;border:0;background:none;cursor:pointer}.wt-t button::before,.wt-t s{content:"";position:absolute;left:0;top:.8rem;height:.34rem;width:100%;background:rgba(255,255,255,.16)}.wt-t button:hover::before{background:rgba(255,255,255,.28)}.wt-t s{background:#e6e4dc}.wt-t s::after{content:"";position:absolute;right:-.15rem;top:-.4rem;width:.3rem;height:1.14rem;background:#fff}.wt-t p{grid-column:1/3;margin:.35rem 0 0;font-size:1.25rem;line-height:1.45;color:var(--amb)}
`;
// What is compared, in this order: [name, value of a side]
const ROWS = [
  ['men', (w, i) => { let n = 0; for (const s of w.sol) if (s.team === i && !s.state && !s.captive) n++; return n; }], ['veh', (w, i) => { let n = 0; for (const v of w.veh) if (v.team === i && !v.dead) n++; return n; }], ['bases', (w, i) => { let n = 0; for (const s of w.str) if (s.team === i && !s.gone && s.built >= 1 && s.def.base) n++; return n; }],
  ['supply', (w, i) => sum(w, i, P => P.supply)], ['income', (w, i) => sum(w, i, P => perMin(w, P.i))], ['lost', (w, i) => sum(w, i, P => P.stat.lost || 0)], ['vlost', (w, i) => sum(w, i, P => P.stat.vehLost || 0)],
], OPEN = ['lost', 'vlost'], /* what both sides may know of each other */ sum = (w, i, f) => Math.floor(w.teams[i].players.reduce((n, p) => n + f(w.players[p]), 0));

export class Watch {
  constructor(h) { addCss('watch', CSS, '.hud'); this.h = h; this.el = el('div', 'wt of-pan2 hit', h.right); this.on = null; this.t = 0; show(this.el, false); }
  get bound() { const h = this.h, w = h.w, P = h.P; return !!P && !w.over && !h.game.replay && w.teams[P.team].players.some(i => i !== P.i && !w.players[i].out && !w.players[i].ai); }
  build() {
    const h = this.h, w = h.w, B = this.el, T = w.teams, name = i => T[i].players.map(p => esc(w.players[p].name)).join(', '); B.textContent = ''; this.eyes = []; this.R = null; this.tb = null; const tied = this.tied = this.bound;
    if (T.length === 2) { const H = el('div', 'wt-h', B, T.map((_, i) => `<div><b>${esc(h.sideName(i))}</b><span>${name(i)}</span></div>`).join('')); [...H.children].forEach((e, i) => sty(e, '--tc', h.teamColor(i))); this.R = ROWS.filter(q => !tied || OPEN.includes(q[0])).map(([k, f]) => { const r = el('div', 'wt-r', B, `<b></b><span>${t('watch.' + k)}</span><b></b><u><s></s></u>`), [a, , b, u] = r.children; return { r, a, b, s: u.firstChild, f }; }); }
    else this.tb = el('table', '', B);
    const E = el('div', 'wt-e', B, `<span>${t('watch.eyes')}</span><div></div>`).lastChild; for (let i = -1; i < T.length; i++) { const b = btn('of-btn', E, i < 0 ? t('watch.all') : `<i></i>${esc(h.sideName(i))}`, () => { h.sound('click'); this.pick(i); }); if (i >= 0) sty(b, '--tc', h.teamColor(i)); show(b, !tied || i === h.P.team); h.tips.on(b, () => (i < 0 ? t('watch.all.tip') : t('watch.one.tip', { side: h.sideName(i) })) + (i < 3 ? h.cap('tab' + (i + 2)) : ''), { side: 'left' }); this.eyes.push(b); } if (tied) el('p', '', E.parentElement, t('watch.own'));
    const S = h.game.session, len = h.game.replay && S?.ticks; this.tape = null; if (len) { const R = el('div', 'wt-t', B, `<span></span><b></b>`), [a, b] = R.children, line = btn('', R, '<s></s>', e => { const q = line.getBoundingClientRect(); h.sound('click'); h.game.ask('seek', Math.round(Math.max(0, Math.min(1, (e.clientX - q.left) / q.width)) * len)); }), bad = el('p', '', R); h.tips.on(line, () => t('watch.tape.tip'), { side: 'left' }); this.tape = { a, b, s: line.firstChild, bad, len, S }; }
    this.key = this.sig();
  }
  sig() { const w = this.h.w; return w.teams.length + '|' + w.players.map(P => P.name + P.faction).join() + this.h.palette + this.bound; }
  // Whose eyes: -1 = everybody's. Only the picture changes, orders stay impossible
  pick(i) {
    const h = this.h, g = h.game; if (!this.on || i >= h.w.teams.length) return false; if (i === h.sight) return true; if (this.bound && i !== h.P.team) { h.toast(t('watch.own'), 'no'); h.sound('deny'); return true; } g.sel?.clear?.(); g.team = i; if (g.view) g.view.fkey = -1; /* the fog is worked out again even while the battle stands still */ h.map.t = 0; h.map.ly.t = 0; this.t = 0; h.toast(i < 0 ? t('watch.nowAll') : t('watch.now', { side: h.sideName(i) }), 'ok'); return true;
  }
  update(now) {
    const h = this.h, on = h.watching; if (on !== this.on) { this.on = on; show(this.el, on); cls(h.root, 'h-watch', on); this.t = 0; if (on) h.cards.keys(0); } if (!on || h.rightOff || now < this.t) return; this.t = now + (this.tape ? .2 : .5); const w = h.w; if (this.key !== this.sig()) this.build(); if (this.tape) { const { a, b, s, bad, len, S } = this.tape, run = S.goal > w.tick; txt(a, t(run ? 'watch.ahead' : 'watch.tape')); txt(b, `${clock(w.tick / 20)} / ${clock(len / 20)}`); sty(s, 'width', pct(w.tick / len)); show(bad, !!S.other || !!S.bad); if (S.other) txt(bad, t('lib.other')); else if (S.bad) txt(bad, t('watch.differs', { n: clock(S.bad / 20) })); if (S.done && !w.over && !this.told) { this.told = 1; h.toast(t('watch.end'), 'ok'); } else if (!S.done) this.told = 0; } this.eyes.forEach((b, i) => cls(b, 'on', i - 1 === h.sight));
    if (this.R) for (const o of this.R) { const a = o.f(w, 0), b = o.f(w, 1), n = a + b; txt(o.a, num(a)); txt(o.b, num(b)); cls(o.r, 'nil', !n); sty(o.s, 'width', pct(n ? a / n : 0)); }
    else { const L = [['men', 'men'], ['veh', 't_veh'], ['supply', 'supply'], ['lost', 'loss']].map(([k, ic]) => [ROWS.find(r => r[0] === k)[1], ic, k]), s = `<tr><th></th>${L.map(q => `<th title="${t('watch.' + q[2])}">${icon(q[1])}</th>`).join('')}</tr>` + w.teams.map((T, i) => `<tr class="${T.out ? 'out' : ''}" style="--tc:${h.teamColor(i)}"><td>${esc(h.sideName(i))}</td>${L.map(q => `<td>${this.tied && i !== h.P.team && !OPEN.includes(q[2]) ? '\u2013' : num(q[0](w, i))}</td>`).join('')}</tr>`).join(''); if (s !== this.html) { this.html = s; this.tb.innerHTML = s; } }
  }
}
