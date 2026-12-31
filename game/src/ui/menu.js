// The start screen and the page behind SINGLE PLAYER. Behind both runs the game (backdrop.js).
// Places are given in shares of the window, so the picture is the same on every screen: word mark x 4.5 .. 30 %, y 14 .. 21 %, entries from y 34 % on in steps of 5.2 %.
import { h, when, entry, html } from './kit.js';
import { t } from './text.js';
import { LOGO, LOGO_W, LOGO_H } from './logo-path.js';
import { newSetup, rulesText, LESSONS } from './modes-def.js';
import { sketch } from './sketches.js';
import { settings } from './settings.js';
import { KEEP, canWar, warOf } from './online/war.js';
import { armyName, seasonName, span } from './online/parts.js';

// The word mark: heavy hull letters with one firing slit cut through the whole line. Enfilade means fire along a line: every few seconds a tracer flies through the slit.
export function logo(cls = '') {
  const y = LOGO_H * .352, sl = 34, id = 'of' + Math.random().toString(36).slice(2, 8); const e = h('div.of-logo' + (cls ? '.' + cls : ''), { role: 'img', 'aria-label': 'OpenFilade' });
  e.innerHTML = `<svg viewBox="0 0 ${LOGO_W} ${LOGO_H}" aria-hidden="true"><defs><mask id="${id}"><rect width="${LOGO_W}" height="${LOGO_H}" fill="#fff"/><rect x="-20" y="${y}" width="${LOGO_W + 40}" height="${sl}" fill="#000"/></mask><linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="#ffb347" stop-opacity="0"/><stop offset=".8" stop-color="#ffb347"/><stop offset="1" stop-color="#fff3d6"/></linearGradient></defs><g mask="url(#${id})">${LOGO.map(([, , d]) => `<path d="${d}"/>`).join('')}</g><rect class="tracer" x="0" y="${y + sl / 2 - 7}" width="620" height="14" rx="7" fill="url(#${id}g)"/></svg>`; return e;
}
export const LOGO_CSS = `.of-logo .tracer{opacity:0;animation:tracer 9s 1.6s linear infinite}@keyframes tracer{0%{opacity:0;transform:translateX(-700px)}.4%{opacity:1}5%{opacity:1;transform:translateX(${LOGO_W + 100}px)}5.400%,100%{opacity:0;transform:translateX(${LOGO_W + 700}px)}}`;


export function titleScreen(sh) {
  const d = h('div.tt-d'), list = h('nav.tt-list', { 'aria-label': t('game') }), hint = t('menu.hint'), off = [];
  const fresh = !(sh.store.get('openfilade.lessons') || []).length; /* nobody has finished a lesson here yet */
  const item = (id, go, cls = '', text) => { const b = h('button.mi.f' + cls, { 'data-id': id, onclick: () => { sh.sound('ui_click'); go(); } }, h('span', text || t('menu.' + id))); b.text = () => t('menu.' + id + '.d'); return b; };
  list.append(...[['single'], ['multi'], ['library', { kind: 'replay' }], ['editor'], ['manual'], ['settings']].map(([id, arg]) => item(id, () => sh.open(id, arg))), h('div.tt-gap'), h('div.tt-two', item('credits', () => sh.open('credits'), '.sec')));
  // the war of all players: above everything else, with how it stands as soon as this player has been online before (until then nobody is asked for anything)
  if (canWar(sh)) { const w = item('war', () => sh.open('war'), '.war', t('on.war')), s = h('small', t('on.war.s')), new_ = h('i.mi-n', { hidden: true }); w.text = () => (V && (V.waiting || V.unheard) ? [V.waiting && t('on.p.unread', { n: V.waiting }), V.unheard && t('on.h.unread', { n: V.unheard })].filter(Boolean).join('. ') : t('on.war.d')); w.firstChild.append(new_); w.append(s); list.prepend(w); const V = sh.store.get('openfilade.online') || sh.store.get(KEEP)?.told?.card ? warOf(sh) : null; const say = () => { if (!V.known) return; const f = V.front, n = f.armies.map(a => a.sectors), top = Math.max(...n); s.textContent = f.day < 0 ? t('on.starts', { t: span(f.begins) }) : t(n.filter(k => k === top).length > 1 ? 'on.war.day' : 'on.war.lead', { m: seasonName(f.season), n: f.day + 1, d: f.days, a: armyName(n.indexOf(top)) }); }; /* what has been written to him, and what has been said in the hall while he was elsewhere */ const news = () => { const n = V.waiting + V.unheard; new_.hidden = !n; new_.textContent = String(Math.min(99, n)); }; if (V) { V.ready.then(() => { say(); news(); }); off.push(V.on(D => { if (D.has('front')) say(); if (D.has('lines') || D.has('post') || D.has('line')) news(); })); } }
  // only where the browser allows it: a page inside another page often may not
  if (document.fullscreenEnabled) { const f = item('full', () => settings.set('fullscreen', !settings.get('fullscreen')), '.sec'); off.push(settings.on('fullscreen', on => { f.firstChild.textContent = t(on ? 'menu.window' : 'menu.full'); })); list.lastChild.append(f); }
  // for somebody new the lessons stand above everything else; after the first one they are only on the page SINGLE PLAYER
  const les = fresh ? item('tutorial', () => sh.open('lessons'), '.new') : null; if (les) { les.append(h('small', t('menu.new'))); les.prepend(h('i')); list.prepend(les); }
  // the newest saved battle comes first, in the free step above the list, so nothing moves when it turns up late
  const look = async () => { const s = await sh.latest().catch(() => null), old = list.querySelector('[data-id=resume]'); if (!s) { old?.remove(); return; } if (old) return; const c = item('resume', async () => { const q = await sh.latest().catch(() => null); if (q) sh.resume(q); }, '.cont'); c.text = () => t('menu.resume.d', { name: s.name, when: when(s.date) }); if (les) { les.after(c); el.classList.add('more'); } else list.prepend(c); };
  d.textContent = hint; const mo = new MutationObserver(() => { const c = list.querySelector('.mi.cur'), s = c ? c.text() : hint; if (d.textContent !== s) d.textContent = s; }); mo.observe(list, { subtree: true, attributes: true, attributeFilter: ['class'] });
  const el = h('section.tt' + (les ? '.fresh' : '') + (canWar(sh) ? '.wars' : ''), h('div.tt-logo', logo()), h('div.tt-tag', t('tagline')), list, d, h('div.tt-foot', h('div', h('span', t('foot.1')), h('span', t('foot.2'))), h('span', t('version', { v: sh.version }))));
  return { el, shade: 'title', music: 'menu', show: look, dispose: () => { mo.disconnect(); off.forEach(f => f()); } };
}

// Frame of the pages that hang directly on the start screen: word mark, a small heading below it, at the foot a button, BACK and one grey sentence.
export function start(sh, { id, title, path, foot, back = '88vh', shade = 'page' }) { const hlp = h('div.hlp', { 'data-idle': '' }), el = h('section.tt.st.st-' + id, h('div.tt-logo', logo()), h('div.sp-h', path ? [h('span', path), h('i', '/')] : null, h('span', title)), h('div.st-foot', { style: { top: back } }, foot || null, h('button.mi.f.st-back', { onclick: () => sh.back() }, h('span', t('back'))), hlp)); return { el, hlp, shade }; }

// SINGLE PLAYER: every way to fight against the computer, in two columns. Beside them a card that shows in one drawing and a few sentences what the entry under the highlight is about.
const LEFT = ['tutorial', 'skirmish', 'front', 'defend', 'squads'], RIGHT = ['sd', 'sandbox', 'saves', 'bench'], SKETCH = { tutorial: 'orders', skirmish: 'flags', front: 'front', defend: 'defend', squads: 'squads', sd: 'sd', sandbox: 'sandbox', bench: 'view' };
export function singleScreen(sh) {
  const go = { tutorial: () => sh.open('lessons'), front: () => sh.open('campaign'), saves: () => sh.open('saves'), bench: () => sh.open('bench') }, E = id => entry({ id, title: t('menu.' + id), text: t('menu.' + id + '.s'), go: go[id] || (() => sh.open('maps', id)), first: id === 'skirmish' });
  const info = id => { const L = id === 'tutorial' ? LESSONS.map((l, i) => `${i + 1}. ${t('les.' + l)}`) : ['front', 'saves', 'bench'].includes(id) ? [1, 2, 3].map(n => t(`menu.${id}.${n}`)) : rulesText(newSetup(id, { seed: 1 })); return h('aside.sp-card', SKETCH[id] ? html(sketch(SKETCH[id])) : null, h('h2', t('menu.' + id)), h('ul', L.slice(0, 6).map(s => h('li', s)))); };
  const cols = h('div.sp-cols', h('div', LEFT.map(E)), h('div', RIGHT.map(E))), card = h('div.sp-side'), made = {}; let at = '';
  const mo = new MutationObserver(() => { const id = cols.querySelector('.ent.cur')?.dataset.id || ''; if (id === at) return; at = id; if (id) card.replaceChildren(made[id] ||= info(id)); card.classList.toggle('on', !!id); }); mo.observe(cols, { subtree: true, attributes: true, attributeFilter: ['class'] });
  const P = start(sh, { id: 'single', title: t('menu.single'), back: 'auto' }); P.el.append(h('div.sp-flow', cols, P.el.querySelector('.st-foot')), card);
  return { el: P.el, shade: 'page', title: t('menu.single'), dispose: () => mo.disconnect() };
}

export const MENU_CSS = `
.mi-n{display:inline-block;vertical-align:.1em;margin:-.3em 0 -.3em .8em;font-style:normal;min-width:1.6em;padding:0 .5em;font:700 max(1.25rem,var(--fmin,1rem))/1.6em var(--sans,sans-serif);letter-spacing:0;text-align:center;border-radius:1em;background:var(--act,#e2b872);color:#1c150a}.mi-n[hidden]{display:none}
.tt{position:absolute;inset:0}.tt.in>*,.tt.out>*{animation:fade .16s}
.tt-logo{position:absolute;left:4.5vw;top:14.2vh;width:min(25.5vw,46vh)}.tt-logo svg{display:block;width:100%;height:auto;overflow:visible;fill:#eae7df}
.tt-tag{position:absolute;left:4.6vw;top:22.1vh;font-size:1.45rem;color:#a5a29a;letter-spacing:.01em}
.tt-list{position:absolute;left:4.1vw;top:31.5vh;width:min(26vw,47vh);min-width:34rem}
.mi{position:relative;display:flex!important;align-items:center;width:100%;height:5.2vh;min-height:3.2rem;padding:0 1vw 0 1.35vw!important;font:400 2.05rem/1 var(--block)!important;letter-spacing:.045em!important;text-transform:uppercase;color:#c9c5bb!important}
.mi::before{content:"";position:absolute;inset:.2vh 0;background:linear-gradient(90deg,rgba(255,255,255,.2),rgba(255,255,255,.11) 60%,rgba(255,255,255,.05));opacity:0}.mi::after{content:"";position:absolute;left:0;top:.2vh;bottom:.2vh;width:.35rem;background:#f2efe7;opacity:0}
.mi.cur{color:#fff!important}.mi.cur::before,.mi.cur::after{opacity:1}.mi>span{position:relative}
.mi.sec{height:4.3vh;min-height:2.7rem;font-size:1.6rem!important;color:#9d998f!important}.mi.sec.cur{color:#fff!important}.mi.cont{position:absolute!important;left:0;bottom:100%;color:var(--act)!important}
.tt-gap{height:2.2vh}.wars .tt-two{display:flex}.wars .tt-two .mi{width:auto;flex:none;padding-right:1.35vw!important}.wars .tt-two .mi+.mi{padding-left:.9vw!important}
.mi.war{flex-wrap:wrap;align-content:center;height:8.4vh;margin-bottom:.8vh;color:#f3efe6!important}.mi.war span{flex:0 0 100%}.mi.war small{position:relative;margin-top:.7rem;font:500 1.4rem/1.2 var(--sans);letter-spacing:.01em;text-transform:none;color:var(--act)}
.wars .tt-d{top:80.2vh}.wars.fresh .mi.war{height:5.2vh;margin:0}.wars.fresh .mi.war small{display:none}.wars.fresh .tt-d{top:80.6vh}.wars.fresh.more .tt-d{top:85.8vh}
.fresh .tt-list{top:26.8vh}.fresh .tt-d{top:79.6vh}.fresh.more .tt-d{top:84.8vh}.fresh .mi.cont{position:relative!important;bottom:auto}
.mi.new{display:flex!important;flex-wrap:wrap;align-content:center;height:8.4vh;margin-bottom:1vh;color:#fff!important}.mi.new i{position:absolute;left:.42vw;top:calc(50% - 1.55rem);width:.8rem;height:.8rem;border-radius:50%;background:var(--act);box-shadow:0 0 0 .3rem rgba(226,184,114,.2)}.mi.new span{flex:0 0 100%}.mi.new small{position:relative;margin-top:.7rem;font:500 1.4rem/1.2 var(--sans);letter-spacing:.01em;text-transform:none;color:#d8d3c6}
.tt-d{position:absolute;left:5.45vw;top:75.2vh;width:min(30vw,54vh);min-width:32rem;font-size:1.35rem;line-height:1.45;color:#98958d}
.tt-foot{position:absolute;left:4.6vw;right:2.6vw;bottom:3.6vh;display:flex;justify-content:space-between;align-items:flex-end;gap:4rem;font-size:1.2rem;line-height:2.6vh;color:#b4b0a6;text-shadow:0 1px 3px rgba(0,0,0,.7)}.tt-foot div span{display:block}
.ent{position:relative;display:block!important;width:100%;min-height:7.5vh;padding:1.05vh 1vw 1vh 1.05vw!important;text-align:left}.ent::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(255,255,255,.18),rgba(255,255,255,.1) 60%,rgba(255,255,255,.04));opacity:0}.ent::after{content:"";position:absolute;left:0;top:0;bottom:0;width:.35rem;background:#f2efe7;opacity:0}.ent.cur::before,.ent.cur::after{opacity:1}
.ent-t{position:relative;display:flex;align-items:center;gap:1.4rem}.ent-t b{flex:1;min-width:0;font:400 1.95rem/1.3 var(--block);letter-spacing:.045em;text-transform:uppercase;color:#d9d5cb}.ent-t i{font-style:normal;font-size:1.15rem;font-weight:600;letter-spacing:.09em;text-transform:uppercase;color:var(--act)}.ent-d{position:relative;display:block;margin-top:.35vh;padding-bottom:.9vh;border-bottom:1px solid rgba(255,255,255,.17);font-size:1.35rem;line-height:1.35;color:#a5a29a}.ent.cur b{color:#fff}.ent.cur .ent-d{color:#cfcbc1}.ent.on b{color:var(--act)}
.sp-h{position:absolute;left:5.35vw;top:25.6vh;display:flex;gap:.8rem;font-size:1.2rem;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#aaa69d}.sp-h i{font-style:normal;opacity:.8}
.sp-flow{position:absolute;left:4.3vw;right:4.5vw;top:29.8vh}.sp-flow .sp-cols{min-height:max(39.7vh,calc(22rem + 17.6vh))}.sp-flow .st-foot{position:relative;left:0;right:auto;margin-top:.6rem}
.sp-cols{width:52.5vw;display:grid;align-content:start;grid-template-columns:1fr 1fr;gap:0 3vw}
.st-foot{position:absolute;left:4.3vw;right:4.5vw;display:flex;align-items:center;gap:1.2rem;height:5.2vh}.st-foot .of-btn{min-width:19rem;min-height:4.6rem;justify-content:center;font-size:1.5rem!important;letter-spacing:.08em}.st-foot .mi{width:auto;min-width:12rem;flex:none;padding-left:1.05vw!important}.st-foot .hlp{max-width:60rem;margin-left:1rem}
.sp-side{position:absolute;left:62vw;right:4.5vw;top:29.8vh;opacity:0;transition:opacity .12s}.sp-side.on{opacity:1}
.sp-card{padding:2.2rem 2.4rem 2rem;background:rgba(11,11,12,.8);border:1px solid var(--line);border-radius:.6rem}.sp-card .ico{display:block}.sp-card svg{display:block;width:100%;height:auto;max-height:30vh;background:rgba(0,0,0,.28);border-radius:.4rem}.sp-card h2{margin:1.6rem 0 1rem;font:400 2rem/1.1 var(--block);letter-spacing:.03em}.sp-card ul{margin:0;padding:0;list-style:none}.sp-card li{position:relative;padding-left:1.6rem;margin-top:.7rem;font-size:1.35rem;line-height:1.42;color:var(--lab)}.sp-card li::before{content:"";position:absolute;left:0;top:.55em;width:.5rem;height:.5rem;background:#8d897f}

`;
