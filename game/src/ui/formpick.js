// How the squad walks: a button at the end of the first row of the order bar, a click opens the five formations above it. AUTO shows beside its name which one they have picked for the ground they are on (sim/forms.js: sq.form = chosen, sq.formed = in use on the march).
import { addCss } from './style.js';
import { el, cls, htm, show, btn } from './dom.js';
import { t } from './text.js';
import { FORMS } from '../sim/forms.js';
const CSS = `
.ob-1 .fo-b{flex:none!important;justify-content:center!important;width:7rem;padding:0 .3rem!important;gap:.3rem!important}.ob-1.many .fo-b,.h-narrow .ob-1 .fo-b{width:5.6rem}.fo-b .ic.fo{width:3rem!important;height:2.5rem!important}.fo-b b{font-size:max(1.02rem,9.2px);font-weight:600;letter-spacing:.05em}.fo-b.mv b,.ob-1.many .fo-b b,.h-narrow .ob-1 .fo-b b{display:none}.fo-b.mv .ic.fo{color:#e3bd7c}.fo-b.op{border-color:var(--act)!important}
.fo-p{align-self:flex-end;display:flex;gap:.4rem;padding:.55rem;animation:h-in .12s}.fo-p button{display:grid!important;justify-items:center;align-content:center;gap:.35rem;min-width:7.4rem;height:5.2rem;padding:.4rem .5rem!important;border:1px solid rgba(222,222,212,.15)!important;border-radius:.5rem!important;background:rgba(0,0,0,.2)!important;color:#efefeb;font-size:max(1.02rem,9.2px)!important;font-weight:600!important;letter-spacing:.07em!important;text-transform:uppercase;white-space:nowrap}
.fo-p button:hover{border-color:rgba(236,236,228,.6)!important;background:rgba(66,65,60,.45)!important}.fo-p button.on{border-color:var(--act)!important;box-shadow:inset 0 0 0 .5px var(--act);color:var(--act);background:rgba(60,48,29,.5)!important}.fo-p button.pk{border-color:#ffe7b8!important}.fo-p .ic.fo{width:3.5rem;height:3rem}
`;
const man = (x, y) => `M${x} ${y}l2.05 4.5h-4.1z`, AT = { column: [[14, 1.4], [14, 7.1], [14, 12.8], [14, 18.5]], staggered: [[10.6, 1.6], [17.4, 5.6], [10.6, 9.6], [17.4, 13.6], [10.6, 17.6]], wedge: [[14, 3.2], [9, 8.8], [19, 8.8], [4, 14.4], [24, 14.4]], line: [[3.4, 9], [8.7, 10.8], [14, 9], [19.3, 10.8], [24.6, 9]] }; // seen from above, they walk up
export const formIcon = k => `<svg viewBox="0 0 28 24" class="ic fo" aria-hidden="true"><path d="${(AT[k] || [[14, 2], [8, 8], [20, 8]]).map(p => man(...p)).join('')}" fill="currentColor"/>${AT[k] ? '' : '<path d="M4 19.4h20" stroke="currentColor" stroke-width="1.7" stroke-dasharray="3 2.2"/>'}</svg>`;
export const nextForm = k => FORMS[(Math.max(0, FORMS.indexOf(k || 'auto')) + 1) % FORMS.length];
export function sendForm(g, L, v) { g.send({ c: 'form', ids: L.map(q => q.id), v }); if (!g.net) for (const q of L) q.form = v; }

// bar = the order bar, row = where the button goes. set(squads) shows what they do
export function formButton(bar, row) {
  addCss('formpick', CSS, '.hud'); const h = bar.h; let P = null; const T = {}, L = () => bar.squads, close = () => { P?.remove(); P = null; removeEventListener('pointerdown', out, true); }, out = e => { if (P && !P.contains(e.target) && !b.contains(e.target)) close(); };
  const open = () => { P = el('div', 'fo-p of-pan hit', bar.el); bar.el.insertBefore(P, bar.P.bar); P.addEventListener('contextmenu', e => e.preventDefault()); for (const k of FORMS) { const c = T[k] = btn('', P, `${formIcon(k)}<span>${t('form.' + k)}</span>`, () => { h.sound('click'); sendForm(h.game, L(), k); close(); bar.t = 0; }); h.tips.on(c, () => `<p>${t('form.' + k + '.tip')}</p>`, { side: 'up' }); } addEventListener('pointerdown', out, true); bar.t = 0; };
  const b = btn('of-btn soft fo-b', row, `<i></i><b></b>`, () => { h.sound('click'); if (P) close(); else open(); }); h.tips.on(b, () => { const q = L()[0], k = q?.form || 'auto'; return `<p>${t('form.now', { name: t('form.' + k) })}${h.cap('form')}</p><p>${t('form.' + k + '.tip')}</p>`; }, { side: 'up', by: () => bar.above() });
  return { set(S) { const k = S[0]?.form || 'auto', same = S.every(q => (q.form || 'auto') === k), now = same && k === 'auto' ? S.find(q => q.formed)?.formed || '' : ''; htm(b.firstChild, formIcon(same ? now || k : 'auto')); htm(b.lastChild, same && k === 'auto' ? t('form.auto') : ''); show(b.lastChild, same && k === 'auto' && !now); cls(b, 'mv', !!now); cls(b, 'op', !!P); if (P) for (const f of FORMS) { cls(T[f], 'on', same && f === k); cls(T[f], 'pk', f === now); } } };
}
